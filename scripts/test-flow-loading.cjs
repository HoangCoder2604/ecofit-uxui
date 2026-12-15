const {test}=require('node:test');const assert=require('node:assert/strict');
const fs=require('node:fs');const ts=require('typescript');const vm=require('node:vm');
const load=require('./load-typescript.cjs');const {watchLoad,loadErrorMessage}=load('src/services/loadState.ts');
const tick=()=>new Promise(setImmediate);
function feeds(){const channels={};let stops=0;
  const source=name=>(uid,date,data,error)=>{channels[name]={uid,date,data,error};return()=>stops++;};
  const api=load('src/services/journalLoad.ts',{'./nutritionService':{subscribeMeals:source('meal')},'./waterService':{subscribeWater:source('water')}});
  return {channels,api,stops:()=>stops};
}
test('listener timeout becomes actionable error and disposes subscription once',async()=>{
  let stopped=0,problem;const done=new Promise(resolve=>{
    watchLoad(()=>()=>stopped++,()=>assert.fail('No data expected'),e=>{problem=e;resolve();},()=>true,5);
  });await done;assert.equal(stopped,1);assert.equal(problem.code,'deadline-exceeded');assert.match(loadErrorMessage(problem,'nhật ký'),/kết nối/);
});
test('terminal permission failure ignores late data and cleanup is idempotent',()=>{
  let emit,fail,stopped=0;const data=[],errors=[];
  const stop=watchLoad((d,e)=>{emit=d;fail=e;return()=>stopped++;},v=>data.push(v),e=>errors.push(e),()=>true);
  fail({code:'permission-denied'});emit([1]);fail(Error('late'));stop();
  assert.equal(data.length,0);assert.equal(errors.length,1);assert.equal(stopped,1);assert.match(loadErrorMessage(errors[0],'nhật ký'),/Rules/);
});
test('synchronous subscribe error is visible; retry uses a fresh listener and preserves live updates',()=>{
  let problem;watchLoad(()=>{throw Error('subscribe');},()=>{},e=>problem=e,()=>true);assert.equal(problem.message,'subscribe');
  let emit,stopCount=0;const rows=[];const stop=watchLoad(d=>{emit=d;return()=>stopCount++;},v=>rows.push(v),()=>{},()=>true);
  emit([]);emit([1]);assert.deepEqual(rows,[[],[1]]);stop();emit([2]);assert.equal(rows.length,2);assert.equal(stopCount,1);
});
test('journal never publishes partial totals and cleans both streams after a failure',()=>{
  const f=feeds(),rows=[],errors=[];
  const stop=f.api.watchJournalDay('alice','2026-12-14',v=>rows.push(v),e=>errors.push(e),()=>true);
  f.channels.meal.data([{calories:100}]);assert.equal(rows.length,0);
  f.channels.water.data([]);assert.equal(rows.length,1);assert.equal(rows[0].meals[0].calories,100);
  f.channels.water.error({code:'permission-denied'});f.channels.meal.data([{calories:200}]);
  assert.equal(rows.length,1);assert.equal(errors.length,1);assert.equal(f.stops(),2);stop();assert.equal(f.stops(),2);
});
test('journal discards callbacks from the previous account before React effect cleanup',()=>{
  const f=feeds(),rows=[];let uid='alice';
  f.api.watchJournalDay('alice','2026-12-14',v=>rows.push(v),()=>assert.fail(),()=>uid==='alice');
  f.channels.meal.data([]);uid='bob';f.channels.water.data([{amountMl:250}]);assert.equal(rows.length,0);assert.equal(f.stops(),2);
});
test('second subscribe throwing cannot leak first journal subscription',()=>{
  let stops=0,errors=0;
  const api=load('src/services/journalLoad.ts',{'./nutritionService':{subscribeMeals:()=>()=>stops++},'./waterService':{subscribeWater:()=>{throw Error('water');}}});
  api.watchJournalDay('alice','2026-12-14',()=>assert.fail(),()=>errors++,()=>true);assert.equal(stops,1);assert.equal(errors,1);
});
const file=ts.createSourceFile('App.tsx',fs.readFileSync('App.tsx','utf8'),ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
const frontend=file.statements.find(n=>n.name?.text==='Frontend');
const declarations=frontend.body.statements.filter(ts.isVariableStatement).flatMap(n=>[...n.declarationList.declarations]);
const effects=frontend.body.statements.filter(ts.isExpressionStatement).map(n=>n.expression).filter(ts.isCallExpression).filter(n=>n.expression.getText(file)==='useEffect');
function compile(expr,ctx){ctx.module={exports:null};vm.runInNewContext(ts.transpileModule('module.exports='+expr,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText,ctx);return ctx.module.exports;}
function daily(status='ready',readOnly=false){
  const f=feeds(),state={},ctx={readOnly,authUser:{uid:'alice',emailVerified:true},profileStatus:status,sessionUid:{current:'alice'},dateKey:'2026-12-14',loadErrorMessage,watchJournalDay:f.api.watchJournalDay};
  for(const name of ['Meals','WaterEntries','JournalLoaded','JournalReadError'])ctx['set'+name]=v=>state[name]=v;
  const expr=effects.find(e=>e.arguments[0].getText(file).includes('setMeals([]); setWaterEntries([]); setJournalLoaded(false)')).arguments[0].getText(file);
  const stop=compile(expr,ctx)();return {f,state,ctx,stop};
}
test('actual journal effect waits for profile, reports error without fake empty totals, and recovers on retry',()=>{
  const pending=daily('loading');assert.equal(Object.keys(pending.f.channels).length,0);
  const failed=daily();failed.f.channels.meal.error({code:'permission-denied'});
  assert.equal(failed.state.JournalLoaded,false);assert.match(failed.state.JournalReadError,/Rules/);assert.equal(failed.state.Meals.length,0);
  failed.stop();const retry=daily();retry.f.channels.meal.data([]);assert.equal(retry.state.JournalLoaded,false);
  retry.f.channels.water.data([]);assert.equal(retry.state.JournalLoaded,true);assert.equal(retry.state.JournalReadError,'');retry.stop();
});
test('actual history effect retries the selected old day and ignores closed-dialog responses',()=>{
  const expr=effects.find(e=>e.arguments[0].getText(file).includes('if (!journalListOpen ||')).arguments[0].getText(file);
  let data,error,unsubscribed=0;const state={};
  const ctx={readOnly:false,watchLoad,loadErrorMessage,journalListOpen:'meal',historyDateKey:'2026-12-13',authUser:{uid:'alice',emailVerified:true},sessionUid:{current:'alice'},
    subscribeMeals:(uid,date,d,e)=>{assert.equal(date,'2026-12-13');data=d;error=e;return()=>unsubscribed++;}};
  for(const name of ['HistoryMeals','HistoryWater','HistoryLoaded','HistoryError'])ctx['set'+name]=v=>state[name]=v;
  const effect=compile(expr,ctx);effect();error({code:'unavailable'});assert.match(state.HistoryError,/kết nối/);assert.equal(state.HistoryLoaded,true);
  const stop=effect();assert.equal(state.HistoryError,'');data([{id:'yesterday'}]);assert.equal(state.HistoryMeals[0].id,'yesterday');
  stop();data([{id:'late'}]);assert.equal(state.HistoryMeals[0].id,'yesterday');assert.equal(unsubscribed,2);
});
function profile(write){
  const ctx={readOnly:false,deviceProfile:{save:async()=>{}},authUser:{uid:'alice',emailVerified:true},sessionUid:{current:'alice'},profileSaveRequest:{current:null},profileStatus:'ready',profileLoading:false,verified:true,
    data:{fields:{goal:'maintain',sex:'male',birthDate:'2000-01-01',dailyBudgetVnd:'70000',allergyStatus:'none',avoidedFoods:''}},
    isHealthGoal:()=>true,measurement:Number,getMetrics:()=>({heightCm:175,weightKg:70,activityFactor:1.55}),
    saveHealthProfile:write,firebaseErrorMessage:e=>e.message,setGoalPickerOpen:()=>{},setVerificationOpen:()=>{},showToast:()=>{},patch:v=>ctx.savedPatch=v,
    setProfileLoading:v=>ctx.profileLoading=v,setProfileSaveError:v=>ctx.error=v,
    current:13,cancelPending:()=>{},content:()=> 'Lưu và tiếp tục',nav:{},byId:new Map(),overlay:null,go:n=>ctx.destination=n};
  const funcs=['saveHealth','press'].map(name=>'const '+declarations.find(d=>d.name.getText(file)===name).getText(file)+';').join('\n');
  ctx.module={exports:null};vm.runInNewContext(ts.transpileModule(funcs+'\nmodule.exports={saveHealth,press};',{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText,ctx);
  return {ctx,...ctx.module.exports};
}
test('actual profile step retains fields on failed save; retry advances only after successful write',async()=>{
  let fail=true,writes=0;const f=profile(async()=>{writes++;if(fail)throw Error('offline');});
  f.press({});await tick();assert.equal(f.ctx.destination,undefined);assert.equal(f.ctx.data.fields.goal,'maintain');assert.equal(f.ctx.error,'offline');assert.equal(f.ctx.profileLoading,false);
  fail=false;f.press({});await tick();assert.equal(f.ctx.destination,14);assert.equal(writes,2);assert.equal(f.ctx.error,'');
});
test('actual profile save rejects duplicate taps and late completion from old account',async()=>{
  let finish,writes=0;const f=profile(()=>{writes++;return new Promise(r=>finish=r);});
  const first=f.saveHealth(true);assert.equal(f.ctx.profileLoading,true);assert.equal(await f.saveHealth(true),false);assert.equal(writes,1);
  f.ctx.sessionUid.current='bob';f.ctx.profileSaveRequest.current=null;f.ctx.profileLoading=false;finish();assert.equal(await first,false);assert.equal(f.ctx.savedPatch,undefined);assert.equal(f.ctx.profileLoading,false);
});

test('offline cached profile opens no daily listeners and blocks profile changes',async()=>{
  const day=daily('ready',true);
  assert.equal(Object.keys(day.f.channels).length,0);
  assert.equal(day.state.JournalLoaded,false);
  let writes=0;
  const f=profile(async()=>writes++);
  f.ctx.readOnly=true;
  assert.equal(await f.saveHealth(true),false);
  assert.equal(writes,0);
  assert.equal(f.ctx.profileSaveRequest.current,null);
});
