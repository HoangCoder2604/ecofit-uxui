const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const ts=require('typescript');const vm=require('node:vm');
const load=require('./load-typescript.cjs');
const file=ts.createSourceFile('App.tsx',fs.readFileSync('App.tsx','utf8'),ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
const body=file.statements.find(n=>n.name?.text==='Frontend').body;
const declarations=body.statements.filter(ts.isVariableStatement).flatMap(n=>[...n.declarationList.declarations]);
const init=name=>declarations.find(d=>d.name.getText(file)===name).initializer;
function evaluate(expr,ctx){ctx.module={exports:null};vm.runInNewContext(ts.transpileModule('module.exports='+expr,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS}}).outputText,ctx);return ctx.module.exports;}
function writer(){let finish;const calls=[];const ctx={readOnly:false,authUser:{uid:'alice',emailVerified:true},sessionUid:{current:'alice'},journalBusy:false,journalWriteRequest:{current:null},editingMeal:null,selectedMeal:null,mealEditorDate:'2026-12-17',
  setJournalError:()=>{},setJournalBusy:()=>{},setMealEditor:()=>{},setEditingMeal:()=>{},setWaterEditor:()=>{},showToast:()=>{},
  addMeal:async(input,uid)=>{calls.push(['meal',uid]);await new Promise(r=>finish=r);},addWater:async(ml,uid)=>{calls.push(['water',uid]);await new Promise(r=>finish=r);}};
  return {ctx,calls,finish:()=>finish(),meal:evaluate(init('recordMeal').getText(file),ctx),water:evaluate(init('recordWater').getText(file),ctx)};
}
test('QA: rapid repeated meal taps from the same render create exactly one write',async()=>{
  const f=writer();const first=f.meal({name:'test'});const second=f.meal({name:'test'});
  assert.equal(f.calls.length,1);f.finish();await Promise.all([first,second]);
});
test('QA: meal and water share a synchronous write lock across stale render callbacks',async()=>{
  const f=writer();const pending=f.meal({name:'test'});const water=f.water(250);assert.equal(f.calls.length,1);f.finish();await Promise.all([pending,water]);
});
test('QA: profile radio choices follow fields even when old choices disagree',()=>{
  const choices=init('actions').properties.find(p=>p.name?.getText(file)==='choices').initializer.getText(file);
  const model=load('src/services/profileModel.ts');
  const actual=evaluate(choices,{...model,data:{appearance:'dark',fields:{activityFactor:'1.375',dailyBudgetVnd:'100000',allergyStatus:'avoid',avoidedFoods:'milk'},choices:{'148:3579':true,'148:3711':true,'148:3772':true}}});
  assert.equal(actual['148:3579'],false);assert.equal(actual['148:3595'],true);assert.equal(actual['148:3711'],false);assert.equal(actual['148:3741'],true);assert.equal(actual['148:3772'],false);assert.equal(actual['148:3802'],true);
});
for(const [fileName,fn,subject] of [['nutritionService','subscribeMeals','meal'],['waterService','subscribeWater','water'],['progressService','subscribeMeasurements','measurements']])test('QA: offline empty cache is not a confirmed empty '+subject+' journal',()=>{
  let delivered=0;const sdk={collection:()=>({}),query:()=>({}),where:()=>({}),orderBy:()=>({}),limit:()=>({}),onSnapshot:(...args)=>{const data=typeof args[1]==='function'?args[1]:args[2];data({metadata:{fromCache:true},docs:[],empty:true});return()=>{};}};
  const api=load('src/services/'+fileName+'.ts',{'./firebase':{db:{}},'./auth':{auth:{currentUser:{uid:'alice',emailVerified:true}}},'firebase/firestore':sdk});
  const callback=()=>delivered++;const stop=subject==='measurements'?api[fn]('alice',callback,()=>{}):api[fn]('alice','2026-12-14',callback,()=>{});
  stop();assert.equal(delivered,0);
});

test('QA: callbacks captured before account switch cannot write or change the new UI',async()=>{
  const f=writer();let updates=0;f.ctx.setJournalBusy=()=>updates++;f.ctx.setJournalError=()=>updates++;f.ctx.sessionUid.current='bob';
  await f.meal({name:'old'});await f.water(250);assert.equal(f.calls.length,0);assert.equal(updates,0);
});
test('QA: stale mutation completion cannot release a newer account write lock',async()=>{
  const f=writer();const pending=f.meal({name:'old'});const newer={};f.ctx.sessionUid.current='bob';f.ctx.journalWriteRequest.current=newer;
  f.finish();await pending;assert.equal(f.ctx.journalWriteRequest.current,newer);
});
test('QA: water add and both deletes reject a stale expected account before contacting Firestore',async()=>{
  const overrides={'./firebase':{db:{}},'./auth':{auth:{currentUser:{uid:'bob',emailVerified:true}}}};
  const meal=load('src/services/nutritionService.ts',overrides),water=load('src/services/waterService.ts',overrides);
  await assert.rejects(meal.deleteMeal('id','alice'),/Phiên/);await assert.rejects(water.deleteWater('id','alice'),/Phiên/);await assert.rejects(water.addWater(250,'alice'),/Phiên/);
});
test('QA: delete failure keeps the entry, displays a retryable error and releases its lock',async()=>{
  let error,deleted=0;const ctx={readOnly:false,authUser:{uid:'alice',emailVerified:true},sessionUid:{current:'alice'},journalWriteRequest:{current:null},setJournalBusy:()=>{},setHistoryWriteError:v=>error=v,deleteMeal:async(id,uid)=>{assert.equal(uid,'alice');deleted++;throw Error('denied');}};
  const remove=evaluate(init('removeJournalEntry').getText(file),ctx);await remove('meal','id');assert.match(error,/Không xóa/);assert.equal(deleted,1);assert.equal(ctx.journalWriteRequest.current,null);
});
test('QA: server queries ignore startup cache and pending local writes; disconnect becomes retryable',()=>{
  let emit,options;const rows=[],errors=[];
  const api=load('src/services/serverQuery.ts',{'firebase/firestore':{onSnapshot:(q,opts,data)=>{options=opts;emit=data;return()=>{};}}});
  api.subscribeServerQuery({},v=>rows.push(v),e=>errors.push(e));assert.equal(options.includeMetadataChanges,true);
  emit({metadata:{fromCache:true,hasPendingWrites:false},docs:[]});assert.equal(rows.length,0);
  emit({metadata:{fromCache:false,hasPendingWrites:true},docs:[]});assert.equal(rows.length,0);
  emit({metadata:{fromCache:false,hasPendingWrites:false},docs:[]});assert.equal(rows.length,1);
  emit({metadata:{fromCache:true,hasPendingWrites:false},docs:[]});assert.equal(errors[0].code,'unavailable');
  emit({metadata:{fromCache:false},docs:[]});assert.equal(rows.length,1);
});
test('QA: nested unselected radio never inherits an outer selected choice',()=>{
  const scope=load('src/design/mvpScope.ts',{'./screens.json':require('../src/design/screens.json'),'./navigation.json':require('../src/design/navigation.json')});
  const react={memo:f=>f,useState:v=>[v,()=>{}],createElement:(type,props,...children)=>({type,props:props||{},children})};
  const modules={'react':react,'react-native':{Animated:{View:'AnimatedView'},Platform:{OS:'android'},Pressable:'Pressable',ScrollView:'ScrollView',Text:'Text',TextInput:'TextInput',View:'View'},'expo-linear-gradient':{LinearGradient:'Gradient'},
    '../design/assets':{assets:{}},'./DesignImage':{DesignImage:'Image'},'./SplashMotion':{useNodeMotion:()=>null},'../design/motion-assets.json':{},'./DesignLabel':{DesignLabel:'Label'},
    '../design/mvpScope':scope,'../design/sceneState':load('src/design/sceneState.ts'),'../design/theme':{useTheme:()=>({isDark:false,colors:{}}),colorContext:()=> 'normal',themeStyle:s=>s}};
  const compiled=ts.transpileModule(fs.readFileSync('src/components/NativeScene.tsx','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,esModuleInterop:true,jsx:ts.JsxEmit.React}}).outputText;
  const exports={};vm.compileFunction(compiled,['exports','require'])(exports,id=>modules[id]);
  const node=(id,name,children=[])=>({id,name,tag:'button',style:{},children});
  const tree=node('outer','Choose / Outer',[node('inner','Choose / Inner',[node('radio','Radio')])]);
  let dots=0;function render(value){if(!value||typeof value!=='object')return;if(Array.isArray(value)){value.forEach(render);return;}if(typeof value.type==='function'){render(value.type({...value.props,children:value.children}));return;}
    if(value.props?.style?.width===10&&value.props?.style?.height===10)dots++;value.children?.forEach(render);}
  render(exports.NativeScene({screen:{number:13,id:'test',tree},actions:{choices:{outer:true,inner:false},inputBindings:{},inputRoots:{},fields:{},reminders:{},text:(n,t)=>t,scrollPositions:{},topInset:0,bottomInset:0}}));
  assert.equal(dots,0);
});
for(const verified of [true,false])test('QA auth: '+(verified?'verified login refreshes claims':'unverified login is rejected and signed out'),async()=>{
  const events=[],user={uid:'qa',emailVerified:verified};
  const api=load('src/services/authService.ts',{'./auth':{auth:{}},'./firebase':{db:{}},'firebase/auth':{
    signInWithEmailAndPassword:async(auth,email,password)=>{assert.equal(email,'qa@example.test');assert.equal(password,'test-pass');events.push('signin');return{user};},reload:async()=>events.push('reload'),getIdToken:async(u,force)=>{assert.equal(force,true);events.push('refresh');},signOut:async()=>events.push('signout')}});
  if(verified){assert.equal(await api.loginUser(' QA@example.test ','test-pass'),user);assert.deepEqual(events,['signin','reload','refresh']);}
  else{await assert.rejects(api.loginUser(' QA@example.test ','test-pass'),{code:'auth/email-not-verified'});assert.deepEqual(events,['signin','reload','signout']);}
});
test('QA auth: wrong password propagates failure and password reset uses normalized email',async()=>{
  let reset;const api=load('src/services/authService.ts',{'./auth':{auth:{}},'./firebase':{db:{}},'firebase/auth':{signInWithEmailAndPassword:async()=>{throw Object.assign(Error('invalid'),{code:'auth/invalid-credential'});},sendPasswordResetEmail:async(auth,email)=>reset=email}});
  await assert.rejects(api.loginUser('qa@example.test','bad'),{code:'auth/invalid-credential'});await api.resetPassword(' QA@example.test ');assert.equal(reset,'qa@example.test');
});
test('QA auth: register sends verification and clears its temporary session even when mail delivery fails',async()=>{
  const events=[];const api=load('src/services/authService.ts',{'./auth':{auth:{}},'./firebase':{db:{}},'firebase/auth':{
    createUserWithEmailAndPassword:async()=>({user:{uid:'qa'}}),updateProfile:async()=>events.push('name'),sendEmailVerification:async()=>{events.push('verification');throw Error('mail offline');},signOut:async()=>events.push('signout')}});
  await assert.rejects(api.registerUser('qa@example.test','test-pass','QA'),/mail offline/);assert.deepEqual(events,['name','verification','signout']);
});

test('QA: logout and re-login with the same UID cannot let an old save close a new form',async()=>{
  const f=writer();let closed=0;f.ctx.setMealEditor=()=>closed++;
  const pending=f.meal({name:'old'});f.ctx.journalWriteRequest.current={};f.finish();await pending;assert.equal(closed,0);
});

test('offline journal blocks meal, water and delete before acquiring a write lock',async()=>{
  const f=writer(), errors=[];
  Object.assign(f.ctx,{readOnly:true,setJournalError:m=>errors.push(m),setHistoryWriteError:m=>errors.push(m)});
  await f.meal({name:'test'});
  await f.water(250);
  const remove=evaluate(init('removeJournalEntry').getText(file),f.ctx);
  await remove('meal','id');
  await remove('water','id');
  assert.equal(errors.length,4);
  for(const error of errors)assert.match(error,/kết nối mạng/);
  assert.equal(f.calls.length,0);
  assert.equal(f.ctx.journalWriteRequest.current,null);
});

test('Vision-only login refreshes an unverified session without granting profile access',async()=>{
 const user={uid:'qa',emailVerified:false},auth={currentUser:user},events=[];
 const api=load('src/services/authService.ts',{'./auth':{auth},'./firebase':{db:{}},'firebase/auth':{
   signInWithEmailAndPassword:async()=>({user}),reload:async()=>events.push('reload'),
   getIdToken:async()=>events.push('refresh'),signOut:async()=>events.push('signout')}});
 assert.equal(await api.loginUser('qa@example.test','test-pass','vision-only'),user);
 assert.deepEqual(events,['reload','refresh']);
 await assert.rejects(api.ensureUserProfile(user),/xác minh email/);
});
