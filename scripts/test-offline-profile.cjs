const {test}=require('node:test');
const assert=require('node:assert/strict');
const load=require('./load-typescript.cjs');
const {createProfileCache,restoreProfile}=load('src/services/profileCache.ts');
const {EMPTY_PROFILE}=load('src/services/profileModel.ts');
const alice={...EMPTY_PROFILE,uid:'alice',name:'An',dailyBudgetVnd:70000,allergyStatus:'avoid',avoidedFoods:['milk']};
const offline=()=>{throw Object.assign(Error('offline'),{code:'unavailable'});};
const current=()=>true;
function setup(){
  let raw=null;
  const store={read:async()=>raw,write:async v=>{raw=v;},clear:async()=>{raw=null;}};
  return {store,cache:createProfileCache(store)};
}
test('a verified session can cold-start offline after one successful sync without persisting extra fields',async()=>{
  const {cache,store}=setup();
  const sync=await restoreProfile('alice',async()=>({...alice,email:'user@example.org',password:'secret',createdAt:1}),cache,current,false);
  assert.equal(sync.cached,false);
  assert.doesNotMatch(await store.read(),/email|secret|createdAt/);
  const reopened=createProfileCache(store);
  const result=await restoreProfile('alice',async()=>assert.fail('network'),reopened,current,true);
  assert.equal(result.cached,true);
  assert.deepEqual(result.profile,alice);
  assert.equal(await reopened.read('bob'),null);
  await assert.rejects(restoreProfile('bob',offline,reopened,current,true),{code:'unavailable'});
  const newer={...alice,dailyBudgetVnd:100000};
  await restoreProfile('alice',async()=>newer,reopened,current,false);
  assert.deepEqual(await reopened.read('alice'),newer);
});
test('malformed, incomplete and inconsistent local data fail closed',async()=>{
  const {store,cache}=setup();
  for(const v of ['bad',JSON.stringify({version:1,value:{uid:'alice'}}),
    JSON.stringify({version:1,value:{...alice,setupComplete:true}}),
    JSON.stringify({version:1,value:{...alice,allergyStatus:'none'}})]){
    await store.write(v);
    await assert.rejects(restoreProfile('alice',offline,cache,current,false),{code:'unavailable'});
  }
});
test('timeout may restore a valid copy but permission errors, revoked sessions and deleted documents cannot',async()=>{
  const {cache}=setup();
  await cache.save(alice);
  assert.equal((await restoreProfile('alice',()=>new Promise(()=>{}),cache,current,false,5)).cached,true);
  for(const code of ['permission-denied','unauthenticated','unknown',null]){
    await cache.save(alice);
    await assert.rejects(restoreProfile('alice',async()=>{if(code)throw Object.assign(Error(),{code});return null;},cache,current,false));
    assert.equal(await cache.read('alice'),null);
  }
});
test('late reads and queued writes cannot repopulate a cache after sign-out',async()=>{
  const {cache}=setup();
  let resolve,active=true;
  const task=restoreProfile('alice',()=>new Promise(r=>resolve=r),cache,()=>active,false);
  active=false;
  resolve(alice);
  assert.equal(await task,null);
  assert.equal(await cache.read('alice'),null);
  await Promise.all([cache.save(alice),cache.clear()]);
  assert.equal(await cache.read('alice'),null);
});
test('a storage failure never replaces a successful server response with a login error',async()=>{
  const fail=async()=>{throw Error('Locked device');};
  const cache=createProfileCache({read:fail,write:fail,clear:fail});
  assert.equal((await restoreProfile('alice',async()=>alice,cache,current,false)).cached,false);
  await assert.rejects(restoreProfile('alice',offline,cache,current,false));
});
