// Private, single-device QA only. Never expose this service on a public interface.
const http = require('node:http');
const {randomInt} = require('node:crypto');
const {setTimeout: sleep} = require('node:timers/promises');
const spec = require('./gemini-spec.json');
const schema = spec.config.responseJsonSchema.properties;
const url = 'https://generativelanguage.googleapis.com/v1beta/models/'+spec.model+':generateContent';

function parsePrediction(body) {
  const candidate=body.candidates?.[0];
  if(candidate?.finishReason!=='STOP') return null;
  const value=JSON.parse(candidate.content.parts.filter(p=>!p.thought).map(p=>p.text).join(''));
  const {status,ranked}=value;
  if(!schema.status.enum.includes(status) || !Array.isArray(ranked) ||
     ranked.length>3 || new Set(ranked).size!==ranked.length ||
     ranked.some(k=>!schema.ranked.items.enum.includes(k)) ||
     (status==='match')!==(ranked.length>0)) return null;
  return {status,ranked};
}

function createVisionServer({key,pin,send=fetch,wait=sleep,now=Date.now}) {
  if(!key || !/^\d{8}$/.test(pin)) throw Error('Missing private configuration');
  let busy=false, attempts=0, failures=0, start=now(), last=-Infinity;
  return http.createServer({requestTimeout:15000},async(req,res)=>{
    function reply(code,data={}) {
      res.writeHead(code,{'Content-Type':'application/json','Cache-Control':'no-store'});
      res.end(JSON.stringify(data));
    }
    if(req.method!=='POST'||req.url!=='/recognize'||req.headers.origin) return reply(404);
    if(failures>=8 || now()-start>=3600000) return reply(403);
    if(req.headers.authorization!=='Bearer '+pin){ failures++; return reply(401); }
    if(req.headers['content-type']!=='text/plain') return reply(415);
    if(busy || attempts>=30 || now()-last<5000) return reply(429);
    busy=true;
    const controller=new AbortController();
    res.on('close',()=>controller.abort());
    try {
      let data='';
      for await(const chunk of req){
        if(data.length+chunk.length>2000000) return reply(413);
        data+=chunk.toString('ascii');
      }
      const bytes=Buffer.from(data,'base64');
      if(bytes.length<32 || bytes.toString('base64')!==data ||
        bytes.readUIntBE(0,3)!==0xffd8ff || bytes.readUInt16BE(bytes.length-2)!==0xffd9) return reply(400);
      const body=JSON.stringify({contents:[{role:'user',parts:[{text:spec.prompt},
        {inlineData:{mimeType:'image/jpeg',data}}]}],generationConfig:spec.config});
      for(let i=0;i<3;i++){
        if(i) await wait(5000*i,undefined,{signal:controller.signal});
        if(controller.signal.aborted) return;
        if(attempts>=30) return reply(429);
        attempts++; last=now();
        let response;
        try {
          response=await send(url,{method:'POST',redirect:'error',body,
            headers:{'Content-Type':'application/json','x-goog-api-key':key},
            signal:AbortSignal.any([controller.signal,AbortSignal.timeout(18000)])});
        } catch {
          if(controller.signal.aborted) return;
          if(i<2) continue;
          return reply(504);
        }
        if(!response.ok){
          await response.body?.cancel();
          if(response.status===503 && i<2) continue;
          return reply(response.status===429?429:503);
        }
        const prediction=parsePrediction(await response.json());
        return prediction?reply(200,prediction):reply(502);
      }
    } catch { if(!res.destroyed) reply(502); }
    finally {busy=false;}
  });
}
if(require.main===module){
  if(process.env.ECOFIT_ADULT_QA_FREE_TIER!=='yes' || !process.env.GEMINI_API_KEY)
    throw Error('Cần xác nhận thử nội bộ 18+ với Free Tier và thiết lập GEMINI_API_KEY ở máy chủ.');
  const pin=String(randomInt(10000000,100000000));
  createVisionServer({key:process.env.GEMINI_API_KEY,pin}).listen(8791,'127.0.0.1',()=>{
    console.log('EcoFit QA · Mã ghép nối trong 60 phút · '+pin);
  });
}
module.exports={createVisionServer};
