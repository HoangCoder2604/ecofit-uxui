// Private, single-device QA only. Never expose this service on a public interface.
const http=require('node:http');
const {createFirebaseVerifier}=require('./firebase-auth.cjs');
const {firebaseProjectId}=require('./config.cjs');
const {setTimeout:sleep}=require('node:timers/promises');
const {analyze,VISION_LIMITS}=require('./provider.cjs');
const {reserve}=require('./quota.cjs');
function createVisionServer({key,projectId,storage,verifyIdentity,send=fetch,wait=sleep,now=Date.now,log=()=>{},
  providerTimeoutMs=VISION_LIMITS.providerTimeoutMs,totalTimeoutMs=VISION_LIMITS.totalTimeoutMs}){
  key=typeof key==='string'?key.trim():'';
  if(!key||!/^[\x21-\x7e]+$/.test(key)||/["']/.test(key))
    throw Error('Dữ liệu API key không hợp lệ. Sao chép nguyên khóa rồi chọn C trong script để đọc clipboard.');
  const verify=verifyIdentity??createFirebaseVerifier({projectId,now});
  if(typeof verify!=='function')throw Error('Firebase verifier is required.');
  if(!Number.isFinite(providerTimeoutMs)||providerTimeoutMs<=0||!Number.isFinite(totalTimeoutMs)||totalTimeoutMs<=0)
    throw Error('Invalid gateway timeout configuration');
  let busy=false,sequence=0,authStart=now(),authRequests=0;
  let budget;
  storage??={get:()=>budget,put:(_,value)=>{budget=value;}};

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
      const allowed={AUTH_INVALID_TOKEN:401,AUTH_TOKEN_EXPIRED:401,AUTH_UNAVAILABLE:503};
      const code=Object.hasOwn(allowed,error?.code)?error.code:'AUTH_INVALID_TOKEN';return reply(allowed[code],{code});
    }
    if(!identity||typeof identity.uid!=='string'||!identity.uid.length||identity.uid.length>128)return reply(401,{code:'AUTH_INVALID_TOKEN'});
    if(req.destroyed||res.destroyed)return;
    if(req.headers['content-type']!=='text/plain')return reply(415);
    if(busy)return reply(429,{code:'REQUEST_RATE_LIMIT'});
    busy=true;
    const controller=new AbortController(),requestId=++sequence,started=now();
    // Logs deliberately contain no API key, ID token, UID, request body, filename, raw error message or image.
    const record=fields=>{try{log({event:'vision',requestId,...fields,elapsedMs:now()-started});}catch{}};
    res.on('close',()=>controller.abort());
    try{
      let data='';
      for await(const chunk of req){
        if(data.length+chunk.length>2000000)return reply(413);
        data+=chunk.toString('latin1');
      }
      await analyze({data,key,controller,reply,record,send,wait,reserve:()=>reserve(storage,now()),providerTimeoutMs,totalTimeoutMs});
    }catch{reply(502,{code:'GATEWAY_ERROR'});}
    finally{busy=false;}
  });
}
if(require.main===module){
  if(process.env.ECOFIT_ADULT_QA_FREE_TIER!=='yes'||!process.env.GEMINI_API_KEY)
    throw Error('Cần xác nhận thử nội bộ 18+ với Free Tier và thiết lập GEMINI_API_KEY ở máy chủ.');
  const projectId=firebaseProjectId();
  const fs=require('node:fs'),file=require('node:path').join(__dirname,'.qa-budget.json');
  const storage={
    get:()=>fs.existsSync(file)?JSON.parse(fs.readFileSync(file,'utf8')):undefined,
    put:(_,value)=>{fs.writeFileSync(file+'.tmp',JSON.stringify(value));fs.renameSync(file+'.tmp',file);}
  };
  createVisionServer({storage,key:process.env.GEMINI_API_KEY,projectId,log:event=>console.log(JSON.stringify(event))})
    .listen(8791,'127.0.0.1',()=>{
      console.log('EcoFit QA · Firebase Authentication · '+projectId+' · Không cần mã ghép nối');
      console.log('Gateway: mỗi lượt chờ tối đa 30 giây, tổng tối đa 65 giây; xem log status/outcome khi lỗi.');
    });
}
module.exports={createVisionServer,VISION_LIMITS};
