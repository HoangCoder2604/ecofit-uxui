const CERTIFICATES_URL='https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';
class GatewayAuthError extends Error{
  constructor(code,status){super(code);this.code=code;this.status=status;}
}
function validProjectId(value){return typeof value==='string'&&/^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(value);}

/** Verify Firebase's signed ID tokens without storing private service-account credentials. */
function createFirebaseVerifier({projectId,fetchCertificates=fetch,now=Date.now,importCertificate}={}){
  if(!validProjectId(projectId))throw Error('Cần cấu hình đúng Firebase project ID của EcoFit cho gateway.');
  const jose=import('jose');let cache=new Map(),expires=0,lastFetch=-Infinity,inflight;
  async function refresh(){
    if(inflight)return inflight;
    inflight=(async()=>{
      try{
        const response=await fetchCertificates(CERTIFICATES_URL,{signal:AbortSignal.timeout(5000),redirect:'error'});
        if(!response.ok)throw Error('Certificates unavailable');
        const data=await response.json(),entries=Object.entries(data??{});
        if(!entries.length||entries.length>20)throw Error('Invalid certificates');
        const api=await jose,keys=new Map();
        for(const [kid,certificate]of entries){
          if(!/^[A-Za-z0-9_-]{1,128}$/.test(kid)||typeof certificate!=='string')throw Error('Invalid certificate');
          keys.set(kid,await (importCertificate??api.importX509)(certificate,'RS256'));
        }
        const seconds=Number(response.headers.get('cache-control')?.match(/(?:^|,)\s*max-age=(\d+)/i)?.[1]??300);
        cache=keys;lastFetch=now();expires=lastFetch+Math.min(seconds,86400)*1000;
      }catch{throw new GatewayAuthError('AUTH_UNAVAILABLE',503);}
    })();
    try{await inflight;}finally{inflight=undefined;}
  }
  async function resolveKey(header){
    if(header.alg!=='RS256'||typeof header.kid!=='string'||!/^[A-Za-z0-9_-]{1,128}$/.test(header.kid))
      throw new GatewayAuthError('AUTH_INVALID_TOKEN',401);
    if(now()>=expires||!cache.size)await refresh();
    else if(!cache.has(header.kid)&&now()-lastFetch>=30000)await refresh();
    const key=cache.get(header.kid);if(!key)throw new GatewayAuthError('AUTH_INVALID_TOKEN',401);return key;
  }
  return async token=>{
    if(typeof token!=='string'||token.length>8192||!/^[-\w]+\.[-\w]+\.[-\w]+$/.test(token))
      throw new GatewayAuthError('AUTH_INVALID_TOKEN',401);
    try{
      const {jwtVerify}=await jose,seconds=Math.floor(now()/1000);
      const {payload}=await jwtVerify(token,resolveKey,{algorithms:['RS256'],issuer:'https://securetoken.google.com/'+projectId,audience:projectId,
        requiredClaims:['exp','iat','auth_time','sub'],currentDate:new Date(now()),clockTolerance:0});
      if(payload.aud!==projectId||typeof payload.sub!=='string'||!payload.sub.length||payload.sub.length>128||
        !Number.isSafeInteger(payload.iat)||payload.iat>seconds||payload.iat<0||!Number.isSafeInteger(payload.auth_time)||
        payload.auth_time<0||payload.auth_time>seconds||payload.auth_time>payload.iat||!Number.isSafeInteger(payload.exp)||
        (payload.user_id!==undefined&&payload.user_id!==payload.sub))throw new GatewayAuthError('AUTH_INVALID_TOKEN',401);
      if(payload.email_verified!==true||typeof payload.email!=='string'||!payload.email.trim()||payload.firebase?.sign_in_provider==='anonymous')
        throw new GatewayAuthError('AUTH_EMAIL_UNVERIFIED',403);
      return {uid:payload.sub};
    }catch(error){
      if(error instanceof GatewayAuthError)throw error;
      throw new GatewayAuthError(error?.code==='ERR_JWT_EXPIRED'?'AUTH_TOKEN_EXPIRED':'AUTH_INVALID_TOKEN',401);
    }
  };
}
module.exports={createFirebaseVerifier,GatewayAuthError,validProjectId,CERTIFICATES_URL};
