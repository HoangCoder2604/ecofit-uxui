const {it}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');const ts=require('typescript');const vm=require('node:vm');
const load=require('./load-typescript.cjs');const model=load('src/services/profileModel.ts');const session=load('src/services/sessionState.ts');
const file=ts.createSourceFile('App.tsx',fs.readFileSync(path.join(__dirname,'../App.tsx'),'utf8'),ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
const frontend=file.statements.find(n=>ts.isFunctionDeclaration(n)&&n.name?.text==='Frontend');
const effect=frontend.body.statements.filter(ts.isExpressionStatement).map(n=>n.expression).filter(ts.isCallExpression)
  .find(n=>n.expression.getText(file)==='useEffect' && n.arguments[0].getText(file).includes("setProfileStatus('loading')")).arguments[0];
const compiled=ts.transpileModule('module.exports='+effect.getText(file),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
const tick=()=>new Promise(resolve=>setImmediate(resolve));
function runProfileEffect(read,sessionUid={current:'alice'}) {
  const events={patches:[],status:[],error:[],history:[9]};
  const context={module:{exports:null},loaded:true,verified:true,authUser:{uid:'alice',displayName:'Alice'},sessionUid,
    ensureUserProfile:async()=>{},getUserProfile:read,setTimeout,clearTimeout,
    ...session,...model,patch:value=>events.patches.push(value),setProfileStatus:value=>events.status.push(value),
    setProfileError:value=>events.error.push(value),setDisplayName:()=>{},setHistory:fn=>{events.history=fn(events.history);}};
  vm.runInNewContext(compiled,context);const cleanup=context.module.exports();return {events,cleanup};
}
it('actual profile-loading effect discards late responses after switching accounts',async()=>{
  let resolve;const promise=new Promise(r=>resolve=r);const uid={current:'alice'};
  const task=runProfileEffect(()=>promise,uid);await tick();uid.current='bob';
  resolve({...model.EMPTY_PROFILE,name:'Alice'});await tick();await tick();task.cleanup();
  assert.equal(task.events.patches.length,0);assert.ok(!task.events.status.includes('ready'));
});
it('actual profile-loading effect shows failure and a subsequent retry restores selections',async()=>{
  const failed=runProfileEffect(async()=>{throw Object.assign(new Error('offline'),{code:'unavailable'});});
  await tick();await tick();failed.cleanup();assert.ok(failed.events.status.includes('error'));assert.match(failed.events.error.at(-1),/kết nối/);
  const retried=runProfileEffect(async()=>({...model.EMPTY_PROFILE,name:'Alice',goal:'gain_weight',dailyBudgetVnd:70000,allergyStatus:'avoid',avoidedFoods:['milk']}));
  await tick();await tick();retried.cleanup();
  assert.ok(retried.events.status.includes('ready'));assert.equal(retried.events.patches[0].fields.goal,'gain_weight');
  assert.equal(retried.events.patches[0].choices['148:3802'],true);assert.equal(retried.events.history.at(-1),13);
});
