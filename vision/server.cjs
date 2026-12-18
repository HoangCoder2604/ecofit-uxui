// Private, single-device QA only. Never expose this service on a public interface.
const http=require('node:http');
const {createFirebaseVerifier}=require('./firebase-auth.cjs');
const {firebaseProjectId}=require('./config.cjs');
const {setTimeout:sleep}=require('node:timers/promises');
const spec=require('./gemini-spec.json');
const schema=spec.config.responseJsonSchema.properties;
const url='https://generativelanguage.googleapis.com/v1beta/models/'+spec.model+':generateContent';
const VISION_LIMITS={providerTimeoutMs:30000,totalTimeoutMs:65000,maxAttempts:3};

function parsePrediction(body){
  const candidate=body.candidates?.[0];
  if(candidate?.finishReason!=='STOP')return null;
  const value=JSON.parse(candidate.content.parts.filter(p=>!p.thought).map(p=>p.text).join(''));
  const {status,ranked}=value;
  if(!schema.status.enum.includes(status)||!Array.isArray(ranked)||ranked.length>3||
    new Set(ranked).size!==ranked.length||ranked.some(k=>!schema.ranked.items.enum.includes(k))||
    (status==='match')!==(ranked.length>0))return null;
  return {status,ranked};
}

function createVisionServer({key,projectId,verifyIdentity,send=fetch,wait=sleep,now=Date.now,log=()=>{},
  providerTimeoutMs=VISION_LIMITS.providerTimeoutMs,totalTimeoutMs=VISION_LIMITS.totalTimeoutMs}){
  key=typeof key==='string'?key.trim():'';
  if(!key||!/^[\x21-\x7e]+$/.test(key)||/["']/.test(key))
    throw Error('Dữ liệu API key không hợp lệ. Sao chép nguyên khóa rồi chọn C trong script để đọc clipboard.');
  const verify=verifyIdentity??createFirebaseVerifier({projectId,now});
  if(typeof verify!=='function')throw Error('Firebase verifier is required.');
  if(!Number.isFinite(providerTimeoutMs)||providerTimeoutMs<=0||!Number.isFinite(totalTimeoutMs)||totalTimeoutMs<=0)
    throw Error('Invalid gateway timeout configuration');
  let busy=false,attempts=0,start=now(),sequence=0,authStart=now(),authRequests=0;
  const users=new Map();
  return http.createServer({requestTimeout:15000},async(req,res)=>{
    function reply(code,data={}){
      if(res.destroyed||res.writableEnded)return;
      res.writeHead(code,{'Content-Type':'application/json','Cache-Control':'no-store'});
      res.end(JSON.stringify(data));
    }
    if(req.method!=='POST'||req.url!=='/recognize'||req.headers.origin)return reply(404);
    const authorization=req.headers.authorization;
    if(typeof authorization!=='string'||!/^Bearer [^\s]{1,8192}$/.test(authorization))return reply(401,{code:'AUTH_REQUIRED'});
    if(now()-authStart>=60000){authStart=now();authRequests=0;}
    if(++authRequests>60)return reply(429,{code:'AUTH_RATE_LIMIT'});
    let identity;
    try{identity=await verify(authorization.slice(7));}
    catch(error){
      const allowed={AUTH_INVALID_TOKEN:401,AUTH_TOKEN_EXPIRED:401,AUTH_EMAIL_UNVERIFIED:403,AUTH_UNAVAILABLE:503};
      const code=Object.hasOwn(allowed,error?.code)?error.code:'AUTH_INVALID_TOKEN';return reply(allowed[code],{code});
    }
    if(!identity||typeof identity.uid!=='string'||!identity.uid.length||identity.uid.length>128)return reply(401,{code:'AUTH_INVALID_TOKEN'});
    if(req.destroyed||res.destroyed)return;
    if(req.headers['content-type']!=='text/plain')return reply(415);
    if(now()-start>=3600000){start=now();attempts=0;users.clear();}
    if(attempts>=30)return reply(429,{code:'SESSION_LIMIT'});
    let user=users.get(identity.uid);
    if(!user){if(users.size>=256)users.delete(users.keys().next().value);user={last:-Infinity,attempts:0};users.set(identity.uid,user);}
    if(user.attempts>=30)return reply(429,{code:'SESSION_LIMIT'});
    if(busy||now()-user.last<5000)return reply(429,{code:'REQUEST_RATE_LIMIT'});
    busy=true;
    const controller=new AbortController(),requestId=++sequence,started=now();let budget;
    // Logs deliberately contain no API key, ID token, UID, request body, filename, raw error message or image.
    const record=fields=>{try{log({event:'vision',requestId,...fields,elapsedMs:now()-started});}catch{}};
    res.on('close',()=>controller.abort());
    try{
      let data='';
      for await(const chunk of req){
        if(data.length+chunk.length>2000000)return reply(413);
        data+=chunk.toString('ascii');
      }
      const bytes=Buffer.from(data,'base64');
      if(bytes.length<32||bytes.toString('base64')!==data||bytes.readUIntBE(0,3)!==0xffd8ff||
        bytes.readUInt16BE(bytes.length-2)!==0xffd9)return reply(400);
      const body=JSON.stringify({contents:[{role:'user',parts:[{text:spec.prompt},
        {inlineData:{mimeType:'image/jpeg',data}}]}],generationConfig:spec.config});
      budget=AbortSignal.timeout(totalTimeoutMs);
      const sessionSignal=AbortSignal.any([controller.signal,budget]);
      for(let i=0;i<VISION_LIMITS.maxAttempts;i++){
        if(i)await wait(5000*i,undefined,{signal:sessionSignal});
        if(controller.signal.aborted)return;
        if(budget.aborted){record({outcome:'total_timeout'});return reply(504,{code:'GEMINI_TIMEOUT'});}
        if(attempts>=30)return reply(429,{code:'SESSION_LIMIT'});
        attempts++;user.attempts++;user.last=now();
        const timeout=AbortSignal.timeout(providerTimeoutMs);
        const signal=AbortSignal.any([sessionSignal,timeout]);
        record({attempt:i+1,outcome:'sending'});
        try{
          const response=await send(url,{method:'POST',redirect:'error',body,
            headers:{'Content-Type':'application/json','x-goog-api-key':key},signal});
          record({attempt:i+1,outcome:'headers',status:response.status});
          if(!response.ok){
            // Never echo upstream text: it may contain sensitive request details.
            await response.body?.cancel();
            if(response.status===503&&i<VISION_LIMITS.maxAttempts-1)continue;
            const codes={400:'GEMINI_REQUEST_REJECTED',401:'GEMINI_KEY_INVALID',402:'GEMINI_BILLING_REQUIRED',
              403:'GEMINI_ACCESS_DENIED',404:'GEMINI_MODEL_UNAVAILABLE',429:'GEMINI_QUOTA'};
            return reply(response.status===429?429:[400,401,402,403,404].includes(response.status)?502:503,
              {code:codes[response.status]??'GEMINI_UNAVAILABLE',providerStatus:response.status});
          }
          // The fetch signal remains active while reading JSON; a stalled body is bounded too.
          const payload=await response.json();
          let prediction;try{prediction=parsePrediction(payload);}catch{}
          record({attempt:i+1,outcome:prediction?'success':'invalid_response'});
          return prediction?reply(200,prediction):reply(502,{code:'GEMINI_RESPONSE_INVALID'});
        }catch(error){
          if(controller.signal.aborted){record({attempt:i+1,outcome:'cancelled'});return;}
          if(error?.name==='SyntaxError'){
            record({attempt:i+1,outcome:'invalid_response'});return reply(502,{code:'GEMINI_RESPONSE_INVALID'});
          }
          const timedOut=timeout.aborted||budget.aborted;
          const cause=error?.cause?.code;
          const causeCode=typeof cause==='string'&&/^[A-Z0-9_]{1,64}$/.test(cause)?cause:undefined;
          const invalidConfig=causeCode==='UND_ERR_INVALID_ARG'||error?.code==='ERR_INVALID_CHAR';
          record({attempt:i+1,outcome:timedOut?'timeout':invalidConfig?'configuration_error':'network_error',causeCode});
          if(invalidConfig)return reply(502,{code:'GATEWAY_CONFIGURATION'});
          if(budget.aborted||i===VISION_LIMITS.maxAttempts-1)
            return reply(timedOut?504:502,{code:timedOut?'GEMINI_TIMEOUT':'GATEWAY_NETWORK'});
        }
      }
    }catch{
      if(controller.signal.aborted)return;
      const timedOut=budget?.aborted;
      record({outcome:timedOut?'total_timeout':'gateway_error'});
      if(!res.destroyed)reply(timedOut?504:502,{code:timedOut?'GEMINI_TIMEOUT':'GATEWAY_ERROR'});
    }finally{busy=false;}
  });
}
if(require.main===module){
  if(process.env.ECOFIT_ADULT_QA_FREE_TIER!=='yes'||!process.env.GEMINI_API_KEY)
    throw Error('Cần xác nhận thử nội bộ 18+ với Free Tier và thiết lập GEMINI_API_KEY ở máy chủ.');
  const projectId=firebaseProjectId();
  createVisionServer({key:process.env.GEMINI_API_KEY,projectId,log:event=>console.log(JSON.stringify(event))})
    .listen(8791,'127.0.0.1',()=>{
      console.log('EcoFit QA · Firebase Authentication · '+projectId+' · Không cần mã ghép nối');
      console.log('Gateway: mỗi lượt chờ tối đa 30 giây, tổng tối đa 65 giây; xem log status/outcome khi lỗi.');
    });
}
module.exports={createVisionServer,VISION_LIMITS};
