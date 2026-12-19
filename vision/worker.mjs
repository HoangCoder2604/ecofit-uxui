import { DurableObject } from 'cloudflare:workers';
import { reserve } from './quota.cjs';
import { createFirebaseVerifier } from './firebase-auth.cjs';
import { handle } from './cloud-handler.mjs';

export class VisionQuota extends DurableObject {
  take() {
    return reserve(this.ctx.storage.kv);
  }
}

// Workers supports manual redirects. Reject them before forwarding credentials.
async function directFetch(url,options) {
  const response=await fetch(url,{...options,redirect:'manual'});
  if(response.status>=300&&response.status<400){
    await response.body?.cancel();
    throw Error('Unexpected upstream redirect');
  }
  return response;
}

const verifiers=new WeakMap();
export default {
  async fetch(request,env) {
    try {
      if(env.ECOFIT_ADULT_QA_FREE_TIER!=='yes'||!env.GEMINI_API_KEY) throw Error();
      if(!verifiers.has(env))verifiers.set(env,createFirebaseVerifier({
        fetchCertificates:directFetch,projectId:env.ECOFIT_FIREBASE_PROJECT_ID
      }));
      return await handle(request,{
        send:directFetch,key:env.GEMINI_API_KEY,verify:verifiers.get(env),
        reserve:()=>env.QUOTA.getByName('gemini-global').take()
      });
    }catch{
      return Response.json({code:'GATEWAY_CONFIGURATION'},{status:503,headers:{'Cache-Control':'no-store'}});
    }
  }
};
