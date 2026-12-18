const {test}=require('node:test'),assert=require('node:assert/strict'),{once}=require('node:events');
const {createVisionServer,VISION_LIMITS}=require('../vision/server.cjs');
const load=require('./load-typescript.cjs');
const {recognize}=load('src/services/vision.ts',{'./auth':{auth:{currentUser:{uid:'test-user',emailVerified:true,isAnonymous:false,getIdToken:async()=> 'test-token'}}},'../data/visionGroups.json':require('../src/data/visionGroups.json')});
const jpeg=Buffer.concat([Buffer.from([255,216,255]),Buffer.alloc(50),Buffer.from([255,217])]).toString('base64');
async function fixture(t,send,options={}){
 const events=[];const server=createVisionServer({key:'private-test-key',projectId:'demo-ecofit',verifyIdentity:async token=>{if(token!=='test-token')throw Object.assign(Error('denied'),{code:'AUTH_INVALID_TOKEN'});return{uid:'test-user'};},send,wait:async()=>{},log:e=>events.push(e),...options});
 server.listen(0,'127.0.0.1');await once(server,'listening');t.after(()=>{server.closeAllConnections();server.close();});
 return {events,post:()=>fetch('http://127.0.0.1:'+server.address().port+'/recognize',{method:'POST',body:jpeg,headers:{Authorization:'Bearer test-token','Content-Type':'text/plain'}})};
}
test('gateway validates pasted key whitespace/quotes without leaking it',()=>{
 assert.throws(()=>createVisionServer({key:'secret\nvalue',projectId:'demo-ecofit',verifyIdentity:async token=>{if(token!=='test-token')throw Object.assign(Error('denied'),{code:'AUTH_INVALID_TOKEN'});return{uid:'test-user'};}}),e=>!e.message.includes('secret'));
 assert.throws(()=>createVisionServer({key:'"private-key"',projectId:'demo-ecofit',verifyIdentity:async token=>{if(token!=='test-token')throw Object.assign(Error('denied'),{code:'AUTH_INVALID_TOKEN'});return{uid:'test-user'};}}),e=>!e.message.includes('private-key'));
 const server=createVisionServer({key:' private-test-key ',projectId:'demo-ecofit',verifyIdentity:async token=>{if(token!=='test-token')throw Object.assign(Error('denied'),{code:'AUTH_INVALID_TOKEN'});return{uid:'test-user'};}});server.close();
 assert.equal(VISION_LIMITS.providerTimeoutMs,30000);assert.ok(VISION_LIMITS.totalTimeoutMs<80000);
});
test('transport exceptions are network errors, not falsely labelled as Gemini timeouts; logs redact secrets',async t=>{
 let n=0;const f=await fixture(t,async()=>{n++;throw Object.assign(Error('private-test-key '+jpeg),{cause:{code:'ENOTFOUND'}});});
 const r=await f.post();assert.equal(r.status,502);assert.equal((await r.json()).code,'GATEWAY_NETWORK');assert.equal(n,3);
 const log=JSON.stringify(f.events);assert.match(log,/ENOTFOUND/);for(const secret of ['private-test-key','test-token',jpeg])assert.ok(!log.includes(secret));
});
for(const [status,code] of [[400,'GEMINI_REQUEST_REJECTED'],[401,'GEMINI_KEY_INVALID'],[402,'GEMINI_BILLING_REQUIRED'],[403,'GEMINI_ACCESS_DENIED'],[404,'GEMINI_MODEL_UNAVAILABLE'],[429,'GEMINI_QUOTA']]){
 test('permanent/quota provider HTTP '+status+' is classified without retries',async t=>{
  let n=0;const f=await fixture(t,async()=>{n++;return Response.json({error:{message:'must never echo private-test-key'}},{status});});
  const r=await f.post();assert.equal(r.status,status===429?429:502);assert.deepEqual(await r.json(),{code,providerStatus:status});assert.equal(n,1);
 });
}
test('total timeout bounds a response body that stalls after successful headers',async t=>{
 let calls=0;
 const f=await fixture(t,async(_url,{signal})=>{calls++;return {ok:true,status:200,json:()=>new Promise((resolve,reject)=>{
   if(signal.aborted)return reject(signal.reason);signal.addEventListener('abort',()=>reject(signal.reason),{once:true});
 })};},{providerTimeoutMs:500,totalTimeoutMs:70});
 const r=await f.post();assert.equal(r.status,504);assert.equal((await r.json()).code,'GEMINI_TIMEOUT');assert.equal(calls,1);
 assert.ok(f.events.some(e=>e.outcome==='timeout'));
});
test('malformed upstream JSON is rejected once instead of being retried as a network error',async t=>{
 let calls=0;const f=await fixture(t,async()=>{calls++;return new Response('not-json',{status:200});});
 const r=await f.post();assert.equal(r.status,502);assert.equal((await r.json()).code,'GEMINI_RESPONSE_INVALID');assert.equal(calls,1);
});
test('phone distinguishes key, quota, network and timeout errors and preserves legacy success',async()=>{
 const old=global.fetch;
 try{
  for(const [code,expected] of [['GEMINI_KEY_INVALID',/key không hợp lệ/],['GEMINI_QUOTA',/hạn mức/],['GATEWAY_NETWORK',/Máy tính/],['GEMINI_TIMEOUT',/thời gian chờ/]]){
   global.fetch=async()=>Response.json({code},{status:502});await assert.rejects(recognize('jpeg','test-user',new AbortController().signal),expected);
  }
  const value={status:'match',ranked:['banh_mi']};global.fetch=async()=>Response.json(value);assert.deepEqual(await recognize('jpeg','test-user',new AbortController().signal),value);
 }finally{global.fetch=old;}
});
