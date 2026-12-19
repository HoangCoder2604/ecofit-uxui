const {Buffer}=require('node:buffer');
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

async function analyze({data,key,controller,reply,record,send,wait,reserve,providerTimeoutMs=VISION_LIMITS.providerTimeoutMs,totalTimeoutMs=VISION_LIMITS.totalTimeoutMs}){
  let budget;
  try{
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
      const code=await reserve();
      if(code)return reply(429,{code});
      sessionSignal.throwIfAborted();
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
    return reply(timedOut?504:502,{code:timedOut?'GEMINI_TIMEOUT':'GATEWAY_ERROR'});
  }
}
module.exports={analyze,VISION_LIMITS};
