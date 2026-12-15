import {EMPTY_PROFILE,validateProfilePatch,type ProfileValues} from './profileModel';

export type LocalProfile=ProfileValues & {uid:string;name:string};
type Storage={read:()=>Promise<string|null>;write:(value:string)=>Promise<void>;clear:()=>Promise<void>};
const fields=Object.keys(EMPTY_PROFILE) as (keyof ProfileValues)[];
const networkFailure=(err:unknown)=>['unavailable','deadline-exceeded','auth/network-request-failed']
  .includes((err as {code?:string})?.code??'');

// Only persist the validated fields used by profileToFields. Never persist
// credentials, email, Firestore timestamps or unrelated document fields.
function select(value:LocalProfile,uid:string):LocalProfile {
  if(!value || value.uid!==uid || !uid || typeof value.name!=='string' ||
     fields.some(k=>value[k]===undefined)) throw Error('Invalid profile cache');
  const values=Object.fromEntries(fields.map(k=>[k,value[k]]));
  return {...EMPTY_PROFILE,...validateProfilePatch(values,EMPTY_PROFILE),uid,name:value.name};
}

export function createProfileCache(store:Storage){
  // Serialize writes, account changes and sign-out deletion.
  let pending=Promise.resolve();
  const enqueue=(op:()=>Promise<void>)=>pending=pending.then(op).catch(()=>{});
  const clear=()=>enqueue(store.clear);
  const save=(profile:LocalProfile)=>enqueue(async()=>{
    try {
      const value=select(profile,profile.uid);
      await store.write(JSON.stringify({version:1,value}));
    } catch {await store.clear();}
  });
  const read=async(uid:string)=>{
    await pending;
    try {
      const raw=await store.read();
      if(!raw)return null;
      const parsed=JSON.parse(raw);
      if(parsed.version!==1) return null;
      return select(parsed.value,uid);
    } catch {return null;}
  };
  return {clear,save,read};
}

export async function restoreProfile(uid:string,readServer:()=>Promise<LocalProfile|null>,
  cache:ReturnType<typeof createProfileCache>,current:()=>boolean,offline:boolean,timeoutMs=15000){
  let timer:ReturnType<typeof setTimeout>|undefined;
  try{
    const unavailable=()=>Object.assign(new Error('Offline'),{code:'unavailable'});
    if(!current())return null;
    if(offline)throw unavailable();
    const profile=await Promise.race([readServer(),new Promise<never>((_,reject)=>{
      timer=setTimeout(()=>reject(unavailable()),timeoutMs);
    })]);
    if(!current())return null;
    if(!profile || profile.uid!==uid)throw Error('Profile missing');
    await cache.save(profile);
    return {profile,cached:false};
  }catch(err){
    if(!current())return null;
    if(!networkFailure(err)){
      await cache.clear();
      throw err;
    }
    const profile=await cache.read(uid);
    if(!profile)throw err;
    return current()?{profile,cached:true}:null;
  }finally{clearTimeout(timer);}
}
