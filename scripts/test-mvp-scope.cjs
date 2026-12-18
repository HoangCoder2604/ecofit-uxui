const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');const ts=require('typescript');const vm=require('node:vm');
const screens=require('../src/design/screens.json');const navigation=require('../src/design/navigation.json');
const overlays=require('../src/design/overlays.json');
const load=require('./load-typescript.cjs');
const scope=load('src/design/mvpScope.ts',{'./screens.json':screens,'./navigation.json':navigation});
function nodes(root){return root?[root,...root.children.filter(c=>typeof c!=='string').flatMap(nodes)]:[];}
const visible=n=>nodes(scope.mvpTree(screens[n-1]));
const has=(n,id)=>visible(n).some(x=>x.id===id);
test('MVP keeps live journal, profile, progress and budget screens; blocks prototype routes and initial deep links',()=>{
  for(const n of [1,2,5,9,10,11,13,18,21,27,32,34,35,36,61,62,63,96,97])assert.equal(scope.isMvpScreen(n),true,String(n));
  for(const n of [3,4,12,22,23,24,25,26,28,29,30,31,33,37,38,39,40,41,47,52,65,66,67,68,69,70,71,72,73,74,75,76,77,78,79,80,81,85,86,89,90,91,92,93,94,95,98,99,100,NaN,1.5]){
    assert.equal(scope.isMvpScreen(n),false,String(n));assert.equal(scope.initialMvpScreen(n),6);
  }
  assert.equal(scope.initialMvpScreen(27),21);assert.equal(scope.initialMvpScreen(32),32);
});
test('MVP prunes mock cards, AI chat, workout tabs, device and reminder entry points',()=>{
  for(const n of screens.filter(s=>scope.isMvpScreen(s.number)).map(s=>s.number)){
    assert.ok(!visible(n).some(x=>x.name==='Tab / workout'||x.name?.includes('Context')||x.name==='Open / EcoFit AI'),String(n));
  }
  for(const [n,id] of [[1,'244:4561'],[1,'244:4562'],[1,'244:4540'],[1,'244:4554'],[1,'244:4570'],[2,'244:4626'],[2,'244:4637'],[21,'182:3342'],[96,'202:4035'],[96,'202:4049'],[97,'202:3883'],[97,'202:3837'],[97,'252:4724']])assert.equal(has(n,id),false,id);
});
test('MVP retains all working nutrition, budget, saved-meal and appearance actions',()=>{
  for(const [n,id] of [[1,'244:4489'],[1,'244:4547'],[2,'244:4616'],[2,'244:4655'],[2,'244:4658'],[16,'175:3342'],[20,'151:3492'],[21,'152:3490'],[21,'152:3494'],[21,'152:3498'],[21,'152:3511'],[27,'209:4178'],[35,'157:3581'],[36,'192:3418'],[97,'202:3823']])assert.equal(has(n,id),true,id);
});
test('MVP tree is a runtime projection; all 100 original design screens and their content remain unchanged',()=>{
  const before=JSON.stringify(screens);for(const s of screens)scope.mvpTree(s);
  assert.equal(screens.length,100);assert.equal(JSON.stringify(screens),before);
  assert.ok(nodes(screens[1].tree).some(x=>x.id==='244:4626'));
});
test('only functional information, validation and theme overlays remain reachable',()=>{
  for(const id of ['501:8397','501:8402','501:8407','501:8412','501:8417','501:8422','195:4419','202:3784'])assert.ok(scope.mvpTree(overlays.find(o=>o.id===id)));
  for(const id of ['195:3865','195:4292','111:105','111:5','211:4394','202:3897','238:4335'])assert.equal(scope.mvpTree(overlays.find(o=>o.id===id)),null);
});
const file=ts.createSourceFile('App.tsx',fs.readFileSync('App.tsx','utf8'),ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
const frontend=file.statements.find(n=>n.name?.text==='Frontend');
const declarations=frontend.body.statements.filter(ts.isVariableStatement).flatMap(n=>[...n.declarationList.declarations]);
function run(expr,context){const code=ts.transpileModule('module.exports='+expr,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText;context.module={exports:null};vm.runInNewContext(code,context);return context.module.exports;}
test('actual go handler refuses blocked routes without opening overlays or modifying navigation',()=>{
  const expr=declarations.find(n=>n.name.getText(file)==='go').initializer.arguments[0].getText(file);
  let history=[1],cancelled=0;
  const go=run(expr,{...scope,cancelPending:()=>cancelled++,setOverlay:()=>{},setEditor:()=>{},setHistory:f=>history=f(history),setTimer:()=>{},setTimerPaused:()=>{}});
  for(const n of [12,4,52,65,71,78,89,95,98])go(n);
  assert.deepEqual(history,[1]);assert.equal(cancelled,0);go(32);assert.equal(history.at(-1),32);
});
test('actual search and BMI buttons dispatch to real meal editor and explanatory information',()=>{
  const expr=declarations.find(n=>n.name.getText(file)==='press').initializer.getText(file);
  let edits=0,opened=null;
  for(const current of [2,62]){
    const press=run(expr,{current,profileLoading:false,overlay:null,nav:navigation,byId:new Map(screens.map(s=>[s.id,s])),cancelPending:()=>{},content:()=>'',openMealEditor:()=>edits++,setOverlay:id=>opened=id});
    press(nodes(screens[current-1].tree).find(n=>n.id===(current===2?'244:4616':'244:5071')));
  }
  assert.equal(edits,1);assert.equal(opened,'501:8422');
});
test('actual budget entry still opens the existing planner',()=>{
  const expr=declarations.find(n=>n.name.getText(file)==='press').initializer.getText(file);let destination=null;
  const press=run(expr,{current:2,profileLoading:false,overlay:null,nav:navigation,byId:new Map(screens.map(s=>[s.id,s])),cancelPending:()=>{},content:()=> 'Tạo thực đơn bằng AI',go:n=>destination=n});
  press(nodes(screens[1].tree).find(n=>n.id==='244:4655'));assert.equal(destination,32);
});

test('Nutrition hides the redundant budget shortcut and keeps the planner card last without mutating source screens',()=>{
 const source=JSON.stringify(screens[1]);const root=scope.mvpTree(screens[1]),all=nodes(root);
 for(const id of ['244:4620','244:4619'])assert.ok(!all.some(n=>n.id===id));
 const content=all.find(n=>n.id==='244:4595');assert.deepEqual(content.children.map(n=>n.id),['244:4616','244:4658','244:4652']);
 assert.ok(all.some(n=>n.id==='244:4655'));assert.equal(JSON.stringify(screens[1]),source);
});
