import { analyze } from './provider.cjs';
import { setTimeout as sleep } from 'node:timers/promises';

function reply(status,data={}){
  return Response.json(data,{status,headers:{'Cache-Control':'no-store'}});
}

export async function handle(request,{verify,key,reserve,send=fetch,wait=sleep}){
  const {headers}=request;
  const url=new URL(request.url);
  if(request.method!=='POST'||url.pathname!=='/recognize'||url.search||headers.has('origin'))return reply(404);
  const token=headers.get('authorization')?.match(/^Bearer ([^\s]{1,8192})$/)?.[1];
  if(!token)return reply(401,{code:'AUTH_REQUIRED'});
  try{await verify(token);}
  catch(error){
    const statuses={AUTH_INVALID_TOKEN:401,AUTH_TOKEN_EXPIRED:401,AUTH_UNAVAILABLE:503};
    const code=Object.hasOwn(statuses,error?.code)?error.code:'AUTH_INVALID_TOKEN';
    return reply(statuses[code],{code});
  }
  if(headers.get('content-type')!=='text/plain')return reply(415);
  if(Number(headers.get('content-length'))>2000000)return reply(413);
  if(!request.body)return reply(400);
  const decoder=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true});
  let size=0,data='';
  try{
    for await(const chunk of request.body){
      size+=chunk.length;
      if(size>2000000)return reply(413);
      data+=decoder.decode(chunk,{stream:true});
    }
    data+=decoder.decode();
  }catch{return reply(400);}
  const result=await analyze({data,key,controller:{signal:request.signal},reply,record:()=>{},send,wait,reserve});
  return result??reply(499);
}
