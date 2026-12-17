const {test}=require('node:test'),assert=require('node:assert/strict');
const load=require('./load-typescript.cjs');
function harness(){
 const slots=[],timers=new Map();let cursor=0,id=0,pending=[];
 const react={useRef(initial){const index=cursor++;return slots[index]??(slots[index]={current:initial});},
 useEffect(effect,deps){const index=cursor++,old=slots[index];if(!old||deps.some((v,i)=>!Object.is(v,old.deps[i]))){pending.push(()=>{old?.cleanup?.();slots[index]={deps,cleanup:effect()};});}}};
 const api=load('src/services/useAutoLoadRetry.ts',{'react':react});
 function zone(fn){const oldSet=global.setTimeout,oldClear=global.clearTimeout;
  global.setTimeout=(f,ms)=>{assert.equal(ms,1000);const key=++id;timers.set(key,f);return key;};global.clearTimeout=key=>timers.delete(key);
  try{return fn();}finally{global.setTimeout=oldSet;global.clearTimeout=oldClear;}}
 return {render(props){zone(()=>{cursor=0;pending=[];api.useAutoLoadRetry(props);pending.forEach(f=>f());});},
  fire(){zone(()=>{const jobs=[...timers.values()];timers.clear();jobs.forEach(f=>f());});},
  queued:()=>timers.size,capture:()=>[...timers.values()][0],unmount(){zone(()=>slots.forEach(s=>s?.cleanup?.()));}};
}
const input=(retry,extra={})=>({scope:'alice:2026-12-17',failed:true,succeeded:false,enabled:true,retry,...extra});
test('retry waits for failure, caps at two across loading transitions and resets after success',()=>{
 const h=harness();let calls=0;const retry=()=>calls++;
 h.render(input(retry,{failed:false}));assert.equal(h.queued(),0);
 for(let i=0;i<3;i++){h.render(input(retry));h.fire();h.render(input(retry,{failed:false}));}
 assert.equal(calls,2);h.render(input(retry,{failed:false,succeeded:true}));h.render(input(retry));h.fire();assert.equal(calls,3);
});
test('changing Vietnam date gives a fresh budget after the previous day exhausted retries',()=>{
 const h=harness();let calls=0;const retry=()=>calls++;
 for(let i=0;i<2;i++){h.render(input(retry));h.fire();h.render(input(retry,{failed:false}));}
 h.render(input(retry));assert.equal(h.queued(),0);h.render(input(retry,{scope:'alice:2026-12-18'}));h.fire();assert.equal(calls,3);
});
test('account switch cancels even a captured late timer and retries only the new account',()=>{
 const h=harness();const calls=[];h.render(input(()=>calls.push('alice')));const late=h.capture();
 h.render(input(()=>calls.push('bob'),{scope:'bob:2026-12-17'}));late();assert.deepEqual(calls,[]);h.fire();assert.deepEqual(calls,['bob']);
});
test('offline/logout/unmount cancels work and reconnect can schedule remaining retries',()=>{
 const h=harness();let calls=0;const retry=()=>calls++;
 h.render(input(retry));const late=h.capture();h.render(input(retry,{enabled:false}));late();assert.equal(calls,0);assert.equal(h.queued(),0);
 h.render(input(retry));h.fire();assert.equal(calls,1);h.render(input(retry,{failed:false}));h.render(input(retry));
 h.render(input(retry,{scope:'',enabled:false}));assert.equal(h.queued(),0);
 h.render(input(retry));const unmounted=h.capture();h.unmount();unmounted();assert.equal(calls,1);
});
test('ordinary rerenders do not postpone the timer and use the latest callback',()=>{
 const h=harness(),calls=[];h.render(input(()=>calls.push('old')));const timer=h.capture();h.render(input(()=>calls.push('new')));
 assert.equal(h.capture(),timer);h.fire();assert.deepEqual(calls,['new']);
});
test('App scopes journal retries to UID and date, and gates both resources while read-only',()=>{
 const fs=require('node:fs'),ts=require('typescript'),vm=require('node:vm');const source=ts.createSourceFile('App.tsx',fs.readFileSync('App.tsx','utf8'),ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
 const calls=[];function walk(n){if(ts.isCallExpression(n)&&n.expression.getText(source)==='useAutoLoadRetry')calls.push(n.arguments[0]);ts.forEachChild(n,walk);}walk(source);assert.equal(calls.length,2);
 const scopes=calls.map(n=>n.properties.find(p=>p.name?.getText(source)==='scope').initializer.getText(source));
 const enabled=calls.map(n=>n.properties.find(p=>p.name?.getText(source)==='enabled').initializer.getText(source));
 const evaluate=(expr,ctx)=>vm.runInNewContext(expr,ctx);
 assert.notEqual(evaluate(scopes[1],{authUser:{uid:'alice'},dateKey:'2026-12-17'}),evaluate(scopes[1],{authUser:{uid:'alice'},dateKey:'2026-12-18'}));
 for(const expr of enabled)assert.equal(evaluate(expr,{authUser:{emailVerified:true},readOnly:true,profileStatus:'ready'}),false);
});
test('actual saveHealth distinguishes the loss-goal guard from malformed profile input before any write',async()=>{
 const fs=require('node:fs'),ts=require('typescript'),vm=require('node:vm'),health=load('src/services/healthCalculations.ts');
 const file=ts.createSourceFile('App.tsx',fs.readFileSync('App.tsx','utf8'),ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
 const body=file.statements.find(n=>n.name?.text==='Frontend').body;
 const save=body.statements.filter(ts.isVariableStatement).flatMap(n=>[...n.declarationList.declarations]).find(n=>n.name.getText(file)==='saveHealth').initializer.getText(file);
 const code=ts.transpileModule('module.exports='+save,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 for(const [height,expected] of [['155',/ngưỡng an toàn/],['0',/Nhập giới tính/]]){
  const fields={goal:'lose_weight',sex:'female',birthDate:'2000-06-30',height,weight:'45',activityFactor:'1.2'},messages=[];
  const context={module:{exports:null},authUser:{uid:'alice',emailVerified:true},profileSaveRequest:{current:null},data:{fields,choices:{}},
   isHealthGoal:health.isHealthGoal,calculateHealth:health.calculateHealth,measurement:Number,showToast:s=>messages.push(s),
   getMetrics:()=>health.calculateHealth({sex:'female',birthDate:fields.birthDate,heightCm:Number(height),weightKg:45,activityFactor:1.2,goal:'lose_weight'}),
   saveHealthProfile:()=>assert.fail('Rejected input must never write')};
  vm.runInNewContext(code,context);assert.equal(await context.module.exports(),false);assert.match(messages[0],expected);
 }
});
