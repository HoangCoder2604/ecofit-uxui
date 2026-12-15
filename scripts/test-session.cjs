const {test}=require('node:test');
const assert=require('node:assert/strict');
const ts=require('typescript');
const vm=require('node:vm');
const load=require('./load-typescript.cjs');
const src=ts.createSourceFile('App.tsx',require('fs').readFileSync('App.tsx','utf8'),ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
const body=src.statements.find(n=>n.name?.text==='Frontend').body;
const effects=body.statements.filter(ts.isExpressionStatement).map(n=>n.getText(src));
const compile=pattern=>ts.transpile(effects.find(s=>s.includes(pattern)),{target:ts.ScriptTarget.ES2022});
const observe=compile('observeAuth('),profile=compile("setProfileStatus('loading')");
const user={uid:'u1',emailVerified:true,email:'example@example.org'};
const tick=()=>new Promise(setImmediate);
function boot(account,read) {
  const state={History:[9],fields:{}};
  const ctx={...load('src/services/sessionState.ts'),...load('src/services/profileModel.ts'),
    loaded:true,profileStatus:'idle',profileSaveRequest:{current:null},journalWriteRequest:{current:null},sessionUid:{current:null},pending:{current:null},scrollPositions:{current:{}},
    setTimeout,clearTimeout,profileRetry:0,useEffect:f=>f(),observeAuth:f=>{state.change=f;f(account)},
    ensureUserProfile:async()=>{},getUserProfile:async()=>({uid:account.uid,...await read()}),patch:v=>Object.assign(state,v),
    ...load('src/services/profileCache.ts'),NetInfo:{fetch:async()=>({isConnected:true})},
    deviceProfile:{save:async()=>{},read:async()=>null,clear:async()=>{}},
    clearAccount:()=>{state.fields={};state.choices={};}};
  for(const name of new Set((observe+profile).match(/\bset[A-Z]\w+/g))){
    if(name==='setTimeout')continue;
    const key=name.slice(3);
    ctx[name]=value=>{state[key]=typeof value==='function'?value(state[key]):value;};
  }
  vm.runInNewContext(observe,ctx);
  ctx.authUser=state.AuthUser;ctx.verified=state.Verified;
  vm.runInNewContext(profile,ctx);
  return state;
}
for(const complete of [true,false])test('restore verified session, setupComplete='+complete,async()=>{
  const state=boot(user,async()=>({setupComplete:complete,weightKg:64,name:'An'}));
  await tick();
  assert.equal(state.ProfileStatus,'ready');
  assert.equal(state.History[0],complete?1:13);
  assert.equal(state.fields.weight,'64');
  assert.equal(state.DisplayName,'An');
  state.change(null);
  assert.equal(state.History[0],9);
  assert.equal(state.fields.weight,undefined);
  assert.equal(state.SuggestedMeal,null);
});
test('guest and unverified session do not restore a private screen',()=>{
  const guest=boot(null);
  assert.equal(guest.AuthReady,true);
  assert.equal(guest.History[0],9);
  const pending=boot({...user,emailVerified:false});
  assert.equal(pending.VerificationOpen,true);
  assert.equal(pending.History[0],9);
  assert.equal(pending.Verified,false);
});
test('offline profile shows retry instead of onboarding',async()=>{
  const state=boot(user,async()=>{throw Error('offline')});
  await tick();
  assert.equal(state.ProfileStatus,'error');
  assert.equal(state.History[0],9);
});
test('ignore a stale profile response after logout',async()=>{
  let finish;
  const state=boot(user,()=>new Promise(resolve=>{finish=resolve}));
  await tick();
  state.change(null);
  finish({name:'Old',setupComplete:true});
  await tick();
  assert.equal(state.History[0],9);
  assert.equal(state.DisplayName,'');
  assert.equal(state.ProfileStatus,'idle');
});
