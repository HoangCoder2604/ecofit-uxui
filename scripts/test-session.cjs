const {test}=require('node:test');
const assert=require('node:assert/strict');
const ts=require('typescript');
const vm=require('node:vm');
const src=ts.createSourceFile('App.tsx',require('fs').readFileSync('App.tsx','utf8'),ts.ScriptTarget.Latest,true);
const body=src.statements.find(n=>n.name?.text==='Frontend').body;
const code=body.statements.filter(n=>n.name?.text==='enterAccount'||
  (ts.isExpressionStatement(n)&&n.getText(src).includes('observeAuth('))).map(n=>n.getText(src)).join('\n');
const js=ts.transpile(code,{target:ts.ScriptTarget.ES2022});
const user={uid:'u1',emailVerified:true,email:'example@example.org'};
function boot(account,load) {
  const state={};
  const ctx={loaded:true,activeUid:{current:null},sessionVersion:{current:0},
    useEffect:f=>f(),observeAuth:f=>{state.change=f;f(account)},getCurrentUser:()=>account,
    getUserProfile:load,patch:v=>Object.assign(state,v)};
  for(const key of ['Session','AuthUser','DisplayName','Verified','VerificationOpen','History',
      'Overlay','SelectedMeal','JournalListOpen','MealEditor','WaterEditor'])
    ctx['set'+key]=v=>state[key]=v;
  vm.runInNewContext(js,ctx);
  return state;
}
for(const complete of [true,false]) test('restore verified session, setupComplete='+complete,async()=>{
  const state=boot(user,async()=>({setupComplete:complete,weightKg:64,name:'An'}));
  await new Promise(setImmediate);
  assert.equal(state.Session,'ready');
  assert.equal(state.History[0],complete?1:13);
  assert.equal(state.fields.weight,'64');
  assert.equal(state.DisplayName,'An');
  state.change(null);
  assert.equal(state.History[0],9);
  assert.equal(state.fields.weight,undefined);
});
test('guest and unverified session do not restore a private screen',()=>{
  const guest=boot(null);
  assert.equal(guest.Session,'ready');
  assert.equal(guest.History,undefined);
  const pending=boot({...user,emailVerified:false});
  assert.equal(pending.VerificationOpen,true);
  assert.equal(pending.History[0],9);
});
test('offline profile shows retry instead of onboarding',async()=>{
  const state=boot(user,async()=>{throw Error('offline')});
  await new Promise(setImmediate);
  assert.equal(state.Session,'error');
  assert.equal(state.History,undefined);
});
test('ignore a stale profile response after logout',async()=>{
  let finish;
  const state=boot(user,()=>new Promise(resolve=>{finish=resolve}));
  state.change(null);
  finish({name:'Old',setupComplete:true});
  await new Promise(setImmediate);
  assert.equal(state.History[0],9);
  assert.equal(state.DisplayName,'');
});
