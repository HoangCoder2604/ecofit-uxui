const {test}=require('node:test'),assert=require('node:assert/strict'),{once}=require('node:events');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {createFirebaseVerifier,GatewayAuthError,CERTIFICATES_URL}=require('../vision/firebase-auth.cjs');
const {firebaseProjectId}=require('../vision/config.cjs'),{createVisionServer}=require('../vision/server.cjs');
const load=require('./load-typescript.cjs'),groups=require('../src/data/visionGroups.json');
const projectId='demo-ecofit',now=Date.now(),seconds=Math.floor(now/1000);
const keys=import('jose').then(async api=>({...await api.generateKeyPair('RS256'),api}));
async function sign(extra={},header={}){const {privateKey,api}=await keys;return new api.SignJWT({sub:'alice',user_id:'alice',aud:projectId,
 iss:'https://securetoken.google.com/'+projectId,iat:seconds-10,auth_time:seconds-60,exp:seconds+3600,email:'alice@example.test',email_verified:true,
 firebase:{sign_in_provider:'password'},...extra}).setProtectedHeader({alg:'RS256',kid:'key-a',...header}).sign(privateKey);}
async function verifier(options={}){
 const {publicKey}=await keys;let calls=0,clock=now,failure=false,currentKeys={'key-a':'public-certificate-a'};
 const verify=createFirebaseVerifier({projectId,now:()=>clock,importCertificate:async()=>publicKey,
 fetchCertificates:async(url,init)=>{assert.equal(url,CERTIFICATES_URL);assert.equal(init.redirect,'error');calls++;if(failure)throw Error('private upstream details');
  return Response.json(currentKeys,{headers:{'cache-control':'public, max-age=60'}});},...options});
 return{verify,calls:()=>calls,setTime:t=>clock=t,fail:v=>failure=v,setKeys:k=>currentKeys=k};
}
test('Firebase verifier accepts an actual signed RS256 token and caches Google public certificates',async()=>{
 const f=await verifier(),token=await sign();assert.deepEqual(await f.verify(token),{uid:'alice'});await f.verify(token);assert.equal(f.calls(),1);
 f.setTime(now+61000);assert.deepEqual(await f.verify(token),{uid:'alice'});assert.equal(f.calls(),2);
});
test('Firebase verifier collapses concurrent certificate requests and supports key rotation with cooldown',async()=>{
 const f=await verifier(),a=await sign();await Promise.all(Array.from({length:8},()=>f.verify(a)));assert.equal(f.calls(),1);
 const b=await sign({}, {kid:'key-b'});await assert.rejects(f.verify(b),e=>e.code==='AUTH_INVALID_TOKEN');assert.equal(f.calls(),1);
 f.setKeys({'key-b':'public-certificate-b'});f.setTime(now+31000);assert.deepEqual(await f.verify(b),{uid:'alice'});assert.equal(f.calls(),2);
});
for(const [label,extra,code]of [
 ['expired',{exp:seconds-1},'AUTH_TOKEN_EXPIRED'],['wrong project',{aud:'another-project'},'AUTH_INVALID_TOKEN'],
 ['wrong issuer',{iss:'https://securetoken.google.com/another-project'},'AUTH_INVALID_TOKEN'],
 ['audience array',{aud:[projectId]},'AUTH_INVALID_TOKEN'],['future issue',{iat:seconds+60},'AUTH_INVALID_TOKEN'],
 ['future auth time',{auth_time:seconds+60},'AUTH_INVALID_TOKEN'],['auth after issue',{auth_time:seconds-5},'AUTH_INVALID_TOKEN'],
 ['missing auth time',{auth_time:undefined},'AUTH_INVALID_TOKEN'],['missing expiry',{exp:undefined},'AUTH_INVALID_TOKEN'],
 ['empty UID',{sub:''},'AUTH_INVALID_TOKEN'],['oversized UID',{sub:'a'.repeat(129),user_id:'a'.repeat(129)},'AUTH_INVALID_TOKEN'],
 ['mismatched UID',{user_id:'bob'},'AUTH_INVALID_TOKEN'],
 ['missing provider',{firebase:{}},'AUTH_INVALID_TOKEN'],['anonymous',{firebase:{sign_in_provider:'anonymous'}},'AUTH_INVALID_TOKEN']
])test('Firebase verifier rejects '+label,async()=>{const f=await verifier();await assert.rejects(f.verify(await sign(extra)),e=>e.code===code);});
test('Firebase verifier rejects tampered signatures, missing key IDs, unsigned tokens and HMAC confusion',async()=>{
 const f=await verifier(),token=await sign(),parts=token.split('.');parts[1]=Buffer.from(JSON.stringify({sub:'attacker',email_verified:true})).toString('base64url');
 for(const bad of [parts.join('.'),'12345678','eyJhbGciOiJub25lIn0.e30.','not-a-token',await sign({}, {kid:undefined})])
  await assert.rejects(f.verify(bad),e=>e.code==='AUTH_INVALID_TOKEN');
 const {api}=await keys;const hmac=await new api.SignJWT({sub:'alice'}).setProtectedHeader({alg:'HS256',kid:'key-a'}).sign(new Uint8Array(32));
 await assert.rejects(f.verify(hmac),e=>e.code==='AUTH_INVALID_TOKEN');
});
test('Expired certificate cache fails closed on network failure and can recover without a restart',async()=>{
 const f=await verifier(),token=await sign();await f.verify(token);f.setTime(now+61000);f.fail(true);
 await assert.rejects(f.verify(token),e=>e.code==='AUTH_UNAVAILABLE'&&e.status===503);
 f.fail(false);assert.deepEqual(await f.verify(token),{uid:'alice'});
});
test('Gateway project config matches dotenv priority, supports explicit override and never needs a service account',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'ecofit-auth-'));
 try{
  fs.writeFileSync(path.join(dir,'.env'),'EXPO_PUBLIC_FIREBASE_PROJECT_ID= demo-ecofit\n');
  fs.writeFileSync(path.join(dir,'.env.local'),'EXPO_PUBLIC_FIREBASE_PROJECT_ID="another-project"\n');
  assert.equal(firebaseProjectId({env:{},root:dir}),'another-project');
  assert.equal(firebaseProjectId({env:{ECOFIT_FIREBASE_PROJECT_ID:projectId},root:dir}),projectId);
  assert.throws(()=>firebaseProjectId({env:{ECOFIT_FIREBASE_PROJECT_ID:'invalid project'},root:dir}),/project ID/);
  assert.throws(()=>createFirebaseVerifier({projectId:''}),/project ID/);
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
const jpeg=Buffer.concat([Buffer.from([255,216,255]),Buffer.alloc(50),Buffer.from([255,217])]).toString('base64');
const prediction={status:'match',ranked:['banh_mi']};
const output=()=>Response.json({candidates:[{finishReason:'STOP',content:{parts:[{text:JSON.stringify(prediction)}]}}]});
async function serverFixture(t,options={}){
 const f=await verifier(),calls=[],logs=[];const server=createVisionServer({key:'server-only-fixture-key',projectId,verifyIdentity:f.verify,
  log:e=>logs.push(e),send:async(url,options)=>{calls.push({url,options});return output();},...options});
 server.listen(0,'127.0.0.1');await once(server,'listening');t.after(()=>{server.closeAllConnections();server.close();});
 const url='http://127.0.0.1:'+server.address().port+'/recognize';
 return{url,calls,logs,post:token=>fetch(url,{method:'POST',body:jpeg,headers:{'Content-Type':'text/plain',Authorization:'Bearer '+token}})};
}
test('Gateway refuses invalid/anonymous/old PIN tokens before Gemini and does not lock all users after eight failures',async t=>{
 const f=await serverFixture(t);for(let i=0;i<9;i++)assert.equal((await f.post('12345678')).status,401);
 assert.equal((await f.post(await sign({firebase:{sign_in_provider:'anonymous'}}))).status,401);assert.equal(f.calls.length,0);
 const token=await sign();assert.equal((await f.post(token)).status,200);assert.equal(f.calls.length,1);
 const request=JSON.stringify(f.calls[0]);assert.ok(!request.includes(token));assert.equal(f.calls[0].options.headers['x-goog-api-key'],'server-only-fixture-key');
 const logs=JSON.stringify(f.logs);for(const secret of [token,jpeg,'server-only-fixture-key','alice'])assert.ok(!logs.includes(secret));
});
test('Gateway shares a rolling minute across accounts without per-user limits',async t=>{
 let clock=now;const f=await serverFixture(t,{now:()=>clock,verifyIdentity:async token=>({uid:token})});
 for(let i=0;i<12;i++)assert.equal((await f.post('alice')).status,200);
 const limited=await f.post('bob');assert.equal(limited.status,429);assert.equal((await limited.json()).code,'REQUEST_RATE_LIMIT');
 clock+=60000;assert.equal((await f.post('bob')).status,200);
});
function client(user){const auth={currentUser:user};return{auth,...load('src/services/vision.ts',{'./auth':{auth},'../data/visionGroups.json':groups})};}
test('End-to-end client -> gateway verifies RSA token, refreshes an expired token once, then sends one image to Gemini',async t=>{
 const f=await serverFixture(t),old=global.fetch,nativeFetch=global.fetch,expired=await sign({exp:seconds-1}),valid=await sign(),refreshes=[],headers=[];
 const user={uid:'alice',emailVerified:true,isAnonymous:false,getIdToken:async force=>{refreshes.push(force);return force?valid:expired;}},api=client(user);
 global.fetch=async(url,options)=>{assert.equal(url,'http://127.0.0.1:8791/recognize');headers.push(options.headers);return nativeFetch(f.url,options);};
 try{assert.deepEqual(await api.recognize(jpeg,'alice',new AbortController().signal),prediction);assert.deepEqual(refreshes,[false,true]);assert.equal(headers.length,2);assert.equal(f.calls.length,1);}
 finally{global.fetch=old;}
});
test('Client blocks signed-out, anonymous or changed accounts before sending a photo',async()=>{
 const old=global.fetch;let sends=0;global.fetch=async()=>{sends++;return Response.json(prediction);};
 try{
  for(const user of [null,{uid:'alice',emailVerified:true,isAnonymous:true},{uid:'bob',emailVerified:true}]){
   const api=client(user);await assert.rejects(api.recognize(jpeg,'alice',new AbortController().signal));
  }
  assert.equal(sends,0);
 }finally{global.fetch=old;}
});
test('Client discards a late token or response after logout/account switch, including another login with the same UID',async()=>{
 const old=global.fetch;let sends=0,resolve;global.fetch=async()=>{sends++;return Response.json(prediction);};
 try{
  const user={uid:'alice',emailVerified:true,getIdToken:()=>new Promise(r=>resolve=r)},api=client(user);
  const request=api.recognize(jpeg,'alice',new AbortController().signal);api.auth.currentUser={...user};resolve('token');await assert.rejects(request,/đã thay đổi/);assert.equal(sends,0);
  const second=client({uid:'alice',emailVerified:true,getIdToken:async()=> 'token'});
  global.fetch=async()=>{second.auth.currentUser=null;return Response.json(prediction);};await assert.rejects(second.recognize(jpeg,'alice',new AbortController().signal),/đã thay đổi/);
 }finally{global.fetch=old;}
});
test('Client bounds auth retries, respects abort, and does not refresh for Gemini quota or key failures',async()=>{
 const old=global.fetch,refreshes=[];const api=client({uid:'alice',emailVerified:true,getIdToken:async force=>{refreshes.push(force);return 'token';}});
 try{
  let calls=0;global.fetch=async()=>{calls++;return Response.json({code:'AUTH_INVALID_TOKEN'},{status:401});};
  await assert.rejects(api.recognize(jpeg,'alice',new AbortController().signal),/không được/);assert.equal(calls,2);assert.deepEqual(refreshes,[false,true]);
  refreshes.length=0;global.fetch=async()=>Response.json({code:'GEMINI_QUOTA'},{status:429});await assert.rejects(api.recognize(jpeg,'alice',new AbortController().signal),/hạn mức/);assert.deepEqual(refreshes,[false]);
  const abort=new AbortController();abort.abort();calls=0;global.fetch=async()=>{calls++;};await assert.rejects(api.recognize(jpeg,'alice',abort.signal),/hủy/);assert.equal(calls,0);
 }finally{global.fetch=old;}
});

test('Unverified account can scan with its original token and no allowlist',async t=>{
 const f=await serverFixture(t),old=global.fetch,token=await sign({email_verified:false,email:'new@example.test'}),refreshes=[];
 const api=client({uid:'alice',emailVerified:false,getIdToken:async force=>{refreshes.push(force);return token;}});
 global.fetch=(url,options)=>old(f.url,options);
 try{assert.deepEqual(await api.recognize(jpeg,'alice',new AbortController().signal),prediction);assert.deepEqual(refreshes,[false]);assert.equal(f.calls.length,1);}
 finally{global.fetch=old;}
});
test('Private QA sandbox requires a real signed-in account and forwards its UID instead of a fabricated UID',()=>{
 const React=require('react');let user=null;
 function mount(){let cursor=0;const slots=[];const react={...React,useEffect(){},useState(initial){const i=cursor++;if(!(i in slots))slots[i]=initial;return[slots[i],v=>slots[i]=v];}};
  const auth={currentUser:user};const api=load('src/components/VisionSandbox.tsx',{react,'react-native':Object.fromEntries(['Pressable','Text','TextInput','View'].map(n=>[n,n])),
   './MealEditor':{MealEditor:'Editor'},'../services/auth':{auth},'../services/authService':{observeAuth(){},loginUser:async()=>{},logoutUser:async()=>{}}});
  function nodes(v,out=[]){if(Array.isArray(v))v.forEach(x=>nodes(x,out));else if(v?.props){out.push(v);nodes(v.props.children,out);}return out;}
  return()=>{cursor=0;return nodes(api.VisionSandbox());};
 }
 let render=mount(),ns=render();assert.ok(ns.some(n=>n.props.accessibilityLabel==='Email tài khoản thử'));assert.ok(!ns.some(n=>n.type==='Editor'));
 user={uid:'tester',emailVerified:false};render=mount();ns=render();
 ns.find(n=>n.type==='Pressable'&&n.props.children.props.children==='Thử thêm bữa ăn').props.onPress();ns=render();assert.equal(ns.find(n=>n.type==='Editor').props.uid,'tester');
});

test('Cancelling while token verification is pending never forwards the photo or leaves the gateway busy',async t=>{
 let entered,rejectVerification,calls=0;const started=new Promise(r=>entered=r);
 const f=await serverFixture(t,{verifyIdentity:async()=>{if(++calls===1){entered();return new Promise((r,j)=>rejectVerification=j);}return{uid:'alice'};}});
 const abort=new AbortController();const request=fetch(f.url,{method:'POST',body:jpeg,signal:abort.signal,headers:{Authorization:'Bearer delayed-token','Content-Type':'text/plain'}});
 await started;abort.abort();await assert.rejects(request);rejectVerification(new GatewayAuthError('AUTH_UNAVAILABLE',503));
 await new Promise(setImmediate);assert.equal(f.calls.length,0);assert.equal((await f.post('valid-next-token')).status,200);assert.equal(f.calls.length,1);
});

test('Existing and new Firebase users require no pre-registration',async()=>{
 const f=await verifier();
 for(const verified of [true,false]){
   const uid=verified?'existing':'new';
   const token=await sign({email:uid+'@example.test',email_verified:verified,sub:uid,user_id:uid});
   assert.deepEqual(await f.verify(token),{uid});
 }
});
test('Cloud URL must match the QA Worker before retrieving a token',async()=>{
 const env=process.env,previous=env.EXPO_PUBLIC_VISION_GATEWAY_URL,old=global.fetch;
 let tokens=0;
 const api=client({uid:'alice',emailVerified:true,getIdToken:async()=>{tokens++;return 'test';}});
 const target='https://ecofit-vision-qa.example.workers.dev';
 try{
   global.fetch=async(url,init)=>{
     assert.equal(url,target+'/recognize');assert.equal(init.redirect,'error');
     return Response.json(prediction);
   };
   for(const url of ['http://example.test',target+'.example.com',target+'/other']){
     env.EXPO_PUBLIC_VISION_GATEWAY_URL=url;
     await assert.rejects(api.recognize(jpeg,'alice',new AbortController().signal),/Địa chỉ/);
   }
   assert.equal(tokens,0);
   env.EXPO_PUBLIC_VISION_GATEWAY_URL=target;
   assert.deepEqual(await api.recognize(jpeg,'alice',new AbortController().signal),prediction);
   assert.equal(tokens,1);
 }finally{
   global.fetch=old;
   if(previous===undefined)delete env.EXPO_PUBLIC_VISION_GATEWAY_URL;else env.EXPO_PUBLIC_VISION_GATEWAY_URL=previous;
 }
});

test('Worker accepts signed Firebase accounts regardless of verification and blocks anonymous sessions before billing',async()=>{
 const {handle}=await import('../vision/cloud-handler.mjs');
 const {verify}=await verifier();
 let charged=0;
 const options={verify,key:'fixture',reserve:async()=>{charged++;return null;},
   send:async()=>Response.json({candidates:[{finishReason:'STOP',content:{parts:[{text:JSON.stringify(prediction)}]}}]})};
 for(const [uid,verified,provider,status] of [['old',true,'password',200],['new',false,'password',200],['guest',false,'anonymous',401]]){
   const token=await sign({sub:uid,user_id:uid,email:uid+'@example.test',email_verified:verified,firebase:{sign_in_provider:provider}});
   const response=await handle(new Request('https://example.test/recognize',{
     method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'text/plain'},body:jpeg
   }),options);
   assert.equal(response.status,status);
   if(status===200)assert.deepEqual(await response.json(),prediction);
 }
 assert.equal(charged,2);
});
