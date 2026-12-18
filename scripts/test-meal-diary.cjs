const {test}=require('node:test'),assert=require('node:assert/strict'),React=require('react');
const load=require('./load-typescript.cjs');
const model=load('src/services/mealDiaryModel.ts'),calc=load('src/services/foodCalculations.ts');
const today='2026-12-17',past='2026-12-16',future='2026-12-18';
const basis={foodId:'rice',state:'cooked',source:{title:'QA fixture',url:'https://example.com/food',accessedAt:today},per100g:{calories:130,carbsGrams:28,proteinGrams:2.7,fatGrams:.3}};
const item=(name,g)=>({name,quantityGrams:g,basis});
const row=(id,type='breakfast',dateKey=today,items)=>({id,name:id,mealType:type,dateKey,...(items?{items,...calc.calculateMeal(items)}:{calories:100,carbsGrams:10,proteinGrams:5,fatGrams:4})});
test('Diary merges saved records by meal type and shows every constituent food with exact portions',()=>{
 const rows=[row('a','breakfast',today,[item('Cơm',150),item('Cơm thêm',25)]),row('b'),row('s','snack'),row('old','lunch',past)];
 const before=JSON.stringify(rows),g=model.groupMealDiary(rows,today);
 assert.deepEqual(g.map(g=>g.rows.length),[3,0,0,1]);assert.deepEqual(g[0].rows.map(r=>r.name),['Cơm','Cơm thêm','b']);
 assert.equal(g[0].rows[0].grams,150);assert.equal(g[0].rows[0].nutrients.calories,195);assert.equal(g[0].rows[2].grams,undefined);
 assert.equal(g[0].totals.calories,327.5);assert.equal(model.diaryTotals(g).calories,427.5);assert.equal(JSON.stringify(rows),before);
});
test('Diary filters future entries from today and preserves totals with decimal gram portions',()=>{
 const rows=[row('a','dinner',future,[item('Cơm',123.4)])];assert.equal(model.diaryTotals(model.groupMealDiary(rows,today)).calories,0);
 assert.ok(Math.abs(model.diaryTotals(model.groupMealDiary(rows,future)).calories-160.42)<1e-9);
});
test('Calendar crosses month/year/leap boundaries and rejects malformed dates or past additions',()=>{
 assert.equal(model.shiftCalendarMonth('2026-12-31',1),'2027-01-01');assert.equal(model.monthGrid('2028-02-10')[0],'2028-01-31');
 assert.ok(model.monthGrid('2028-02-10').includes('2028-02-29'));assert.equal(model.monthGrid(today).length,42);
 for(const day of ['2026-02-29','2026-13-01','17/12/2026'])assert.throws(()=>model.assertMealDate(day));
 assert.throws(()=>model.assertWritableMealDate(past,today),/ngày đã qua/);assert.equal(model.assertWritableMealDate(future,today),future);
});
test('Progress clamps bars without hiding actual overshoot and copy fingerprints ignore metadata/order',()=>{
 assert.equal(model.progressRatio(120,100),1);assert.equal(model.progressRatio(-1,100),0);assert.equal(model.progressRatio(100,null),0);
 const a=row('a'),b=row('b');assert.equal(model.mealDayFingerprint([a,b]),model.mealDayFingerprint([{...b,createdAt:{seconds:42}},a]));
 assert.notEqual(model.mealDayFingerprint([a]),model.mealDayFingerprint([{...a,calories:101}]));
});
function service(){
 const rows=new Map(),auth={currentUser:{uid:'alice',emailVerified:true}},writes=[],options={};
 const snap=id=>({id,exists:()=>rows.has(id),data:()=>rows.get(id)});
 const sdk={collection:(...a)=>a.slice(1).join('/'),doc:(...a)=>({id:a.at(-1)}),where:(k,op,v)=>({k,v}),query:(ref,filter)=>filter,
 serverTimestamp:()=>({seconds:123}),addDoc:async(ref,data)=>{writes.push(data);return{id:'new'};},
 getDocsFromServer:async q=>{options.beforeRead?.();return{docs:[...rows].filter(([id,r])=>r.dateKey===q.v).map(([id])=>snap(id))};},
 runTransaction:async(db,fn)=>{options.beforeTransaction?.();const pending=[];const result=await fn({get:async ref=>snap(ref.id),set:(ref,data)=>pending.push([ref.id,data])});for(const [id,data]of pending)rows.set(id,data);return result;}};
 const api=load('src/services/nutritionService.ts',{'firebase/firestore':sdk,'./auth':{auth},'./firebase':{db:{}},'./vietnamDate':{...load('src/services/vietnamDate.ts'),vietnamDateKey:()=>today}});
 return{api,auth,rows,writes,options};
}
test('Meal service adds future dates, defaults to today and rejects past or changed-account writes',async()=>{
 const s=service(),input=calc.validateMealInput(row('a'));await s.api.addMeal(input,'alice',future);await s.api.addMeal(input,'alice');
 assert.deepEqual(s.writes.map(w=>w.dateKey),[future,today]);await assert.rejects(s.api.addMeal(input,'alice',past),/ngày đã qua/);
 await assert.rejects(s.api.addMeal(input,'bob',future),/Phiên/);assert.equal(s.writes.length,2);
});
test('Copy appends whole day atomically, preserves existing destination, and retries same operation once',async()=>{
 const s=service(),a=row('a','breakfast',past,[item('Cơm',150)]),b=row('b','snack',past),existing=row('existing','lunch',future);
 s.rows.set(a.id,a);s.rows.set(b.id,b);s.rows.set(existing.id,existing);
 assert.deepEqual(await s.api.copyMealDay(past,future,'alice','operation_1',[a,b]),{count:2,created:2});
 assert.deepEqual(await s.api.copyMealDay(past,future,'alice','operation_1',[a,b]),{count:2,created:0});
 assert.equal(s.rows.size,5);assert.equal(s.rows.get(existing.id),existing);
 const copied=[...s.rows].filter(([id])=>id.startsWith('copy-')).map(([id,data])=>s.api.mealEntryFromData(id,data));
 assert.deepEqual(copied.map(r=>r.mealType),['breakfast','snack']);assert.equal(model.diaryTotals(model.groupMealDiary(copied,future)).calories,295);
});
test('Copy rejects stale preview, invalid destinations, empty source and switched account without partial writes',async()=>{
 const s=service(),a=row('a','breakfast',past);s.rows.set(a.id,a);
 await assert.rejects(s.api.copyMealDay(past,future,'alice','operation_2',[{...a,calories:1}]),/đã thay đổi/);
 await assert.rejects(s.api.copyMealDay(past,past,'alice','operation_2',[a]),/ngày đã qua/);
 await assert.rejects(s.api.copyMealDay(today,future,'alice','operation_2',[]),/chưa có món/);
 s.options.beforeTransaction=()=>{s.auth.currentUser={uid:'bob',emailVerified:true};};
 await assert.rejects(s.api.copyMealDay(past,future,'alice','operation_2',[a]),/Phiên/);assert.equal(s.rows.size,1);
});
test('A changed copied destination is preserved and cannot be silently overwritten on retry',async()=>{
 const s=service(),a=row('a','breakfast',past);s.rows.set(a.id,a);await s.api.copyMealDay(past,future,'alice','operation_3',[a]);
 const id=[...s.rows.keys()].find(id=>id.startsWith('copy-'));s.rows.get(id).name='User edited';
 await assert.rejects(s.api.copyMealDay(past,future,'alice','operation_3',[a]),/có thay đổi/);assert.equal(s.rows.get(id).name,'User edited');assert.equal(s.rows.size,2);
});
function hooks(){let cursor=0,slots=[],effects=[];return{api:{...React,useState(initial){const i=cursor++;if(!(i in slots))slots[i]=typeof initial==='function'?initial():initial;return[slots[i],v=>{slots[i]=typeof v==='function'?v(slots[i]):v;}];},useRef(initial){const i=cursor++;return slots[i]??(slots[i]={current:initial});},useEffect(fn,deps){const i=cursor++,old=slots[i];if(!old||deps.some((d,j)=>!Object.is(d,old.deps[j])))effects.push(()=>{old?.cleanup?.();slots[i]={deps,cleanup:fn()};});}},render(fn,flush=true){cursor=0;effects=[];const r=fn();if(flush)effects.forEach(f=>f());return r;},unmount(){slots.forEach(s=>s?.cleanup?.());}};}
function nodes(value,out=[]){if(Array.isArray(value))value.forEach(n=>nodes(n,out));else if(React.isValidElement(value)){out.push(value);nodes(value.props.children,out);}return out;}
const native={Text:'Text',View:'View',Pressable:'Pressable',ScrollView:'ScrollView',Modal:'Modal'};
const theme={useTheme:()=>({colors:{}})};
test('Selected-day listener hides prior scope immediately, ignores late snapshots and cleans subscriptions',()=>{
 const h=hooks(),listeners=[],stops=[];
 const {useMealDay}=load('src/services/useMealDay.ts',{react:h.api,'./nutritionService':{subscribeMeals:(uid,date,ok,fail)=>{listeners.push({uid,date,ok,fail});return()=>stops.push(date);}}});
 const render=(uid,date,enabled=true,ro=false,flush=true)=>h.render(()=>useMealDay(uid,date,enabled,ro),flush);
 render('alice',past);listeners[0].ok([row('a','breakfast',past)]);assert.equal(render('alice',past).entries.length,1);
 assert.equal(render('alice',future,true,false,false).entries.length,0);listeners[0].ok([row('late','breakfast',past)]);
 render('bob',future);assert.ok(stops.includes(past));listeners[0].ok([row('late')]);listeners.at(-1).ok([row('bob','breakfast',future)]);
 assert.equal(render('bob',future).entries[0].id,'bob');h.unmount();
});
test('Selected-day offline/logout exposes actionable error and does not subscribe',()=>{
 const h=hooks();let subscriptions=0;const {useMealDay}=load('src/services/useMealDay.ts',{react:h.api,'./nutritionService':{subscribeMeals:()=>{subscriptions++;}}});
 h.render(()=>useMealDay(undefined,past,true,false));assert.match(h.render(()=>useMealDay(undefined,past,true,false)).error,/đăng nhập/);
 h.render(()=>useMealDay('alice',past,true,true));assert.match(h.render(()=>useMealDay('alice',past,true,true)).error,/kết nối/);assert.equal(subscriptions,0);h.unmount();
});
test('Diary renders four grouped cards, passes meal type/date to add and disables past additions',()=>{
 const h=hooks(),calls=[],entries=[row('a','breakfast',today,[item('Cơm',100),item('Cơm thêm',50)]),row('b')];
 const {MealDiaryScreen}=load('src/components/MealDiaryScreen.tsx',{react:h.api,'react-native':native,'../design/theme':theme,
 'react-native-safe-area-context':{useSafeAreaInsets:()=>({top:0,bottom:0})},'../services/useMealDay':{useMealDay:()=>({entries:[],loaded:true,error:'',retry:()=>{}})},
 './DiaryDatePicker':{DiaryDatePicker:'DatePicker'},'./MacroProgress':{DiaryNutritionProgress:'Progress'},'./CopyMealDayDialog':{CopyMealDayDialog:'Copy'},'./DiaryOrganizeScreen':{DiaryOrganizeScreen:'Organize'},'./FoodNutritionDetails':{FoodNutritionDetails:'FoodDetails'},'./HomeMealJournal':{MealIcon:'Icon'}});
 const props={uid:'alice',today,todayEntries:entries,todayLoaded:true,todayError:'',readOnly:false,busy:false,targets:null,targetKcal:2000,onAdd:(...a)=>calls.push(a),onEdit:e=>calls.push(e),onBack(){},onRetryToday(){}};
 const render=()=>nodes(h.render(()=>MealDiaryScreen(props)));let ns=render();assert.equal(ns.filter(n=>/^diary-meal-/.test(n.props.testID)).length,4);
 const breakfast=ns.find(n=>n.props.testID==='diary-meal-breakfast');assert.equal(nodes(breakfast).filter(n=>n.props.testID?.startsWith('diary-food-')).length,3);
 ns.find(n=>n.props.accessibilityLabel==='Thêm món cho Bữa sáng').props.onPress();assert.deepEqual(calls.pop(),['breakfast',today]);
 ns.find(n=>n.type==='DatePicker').props.onChange(past);ns=render();assert.ok(ns.filter(n=>n.props.accessibilityLabel?.startsWith('Thêm món')).every(n=>n.props.disabled));
 ns.find(n=>n.type==='DatePicker').props.onChange(future);ns=render();ns.find(n=>n.props.accessibilityLabel==='Thêm món cho Bữa phụ').props.onPress();assert.deepEqual(calls.pop(),['snack',future]);
});
test('Copy dialog previews whole source and guards duplicate confirmation with a stable retry operation',async()=>{
 const h=hooks(),calls=[];let resolve,reject;const entries=[row('a','breakfast',past)];
 const {CopyMealDayDialog}=load('src/components/CopyMealDayDialog.tsx',{react:h.api,'react-native':native,'../design/theme':theme,
 '../services/useMealDay':{useMealDay:()=>({entries,loaded:true,error:'',retry(){}})},'./DiaryDatePicker':{DiaryDatePicker:'DatePicker'}});
 const props={uid:'alice',today,selected:past,readOnly:false,onClose(){},onDone:day=>calls.push(day),onCopy:(...args)=>{calls.push(args);return new Promise((r,j)=>{resolve=r;reject=j;});}};
 const render=()=>nodes(h.render(()=>CopyMealDayDialog(props)));let ns=render(),button=ns.find(n=>n.props.accessibilityLabel==='Xác nhận sao chép bữa ăn');
 button.props.onPress();button.props.onPress();assert.equal(calls.length,1);assert.deepEqual(calls[0].slice(0,3),[past,today,entries]);const op=calls[0][3];
 reject(Error('Network failure'));await new Promise(setImmediate);ns=render();ns.find(n=>n.props.accessibilityLabel==='Xác nhận sao chép bữa ăn').props.onPress();assert.equal(calls[1][3],op);
 resolve();await new Promise(setImmediate);assert.equal(calls.at(-1),today);
});
test('Home macro card has three straight progress bars with actual grams and safe overshoot widths',()=>{
 const {HomeMacroProgress}=load('src/components/MacroProgress.tsx',{'react-native':native,'../design/theme':theme,'expo-linear-gradient':{LinearGradient:'Gradient'},'react-native-svg':{__esModule:true,default:'Svg',Circle:'Circle'}});
 function expand(v){if(React.isValidElement(v)&&typeof v.type==='function')return expand(v.type(v.props));if(Array.isArray(v))return v.map(expand);if(React.isValidElement(v))return React.cloneElement(v,{},expand(v.props.children));return v;}
 const ns=nodes(expand(HomeMacroProgress({loaded:true,totals:{calories:1000,carbsGrams:150,fatGrams:20,proteinGrams:50},targets:{carbsGrams:100,fatGrams:60,proteinGrams:120}})));
 assert.equal(ns.filter(n=>n.props.accessibilityRole==='progressbar').length,3);assert.equal(ns.find(n=>n.props.testID==='macro-progress-carbsGrams').props.style.width,'100%');
 assert.ok(ns.some(n=>n.props.children==='150g / 100g'));assert.equal(ns.filter(n=>n.type==='Svg').length,0);
});

test('Home kcal ring responds to additions, deletion and goal changes without a fixed graphic',()=>{
 const {HomeEnergyProgress}=load('src/components/MacroProgress.tsx',{'react-native':native,'../design/theme':theme,
 'expo-linear-gradient':{LinearGradient:'Gradient'},'react-native-svg':{__esModule:true,default:'Svg',Circle:'Circle'}});
 function ring(calories,targetKcal=2000,extra={}){return nodes(HomeEnergyProgress({calories,targetKcal,loaded:true,...extra}));}
 const full=2*Math.PI*58;
 for(const [calories,goal,percent,ratio]of [[0,2000,0,0],[500,2000,25,.25],[1000,2000,50,.5],[500,2000,25,.25],[500,1000,50,.5],[2500,2000,125,1]]){
  const ns=ring(calories,goal),arc=ns.find(n=>n.props.testID==='home-energy-arc');
  assert.equal(ns.find(n=>n.props.testID==='home-energy-percent').props.children,percent+'%');
  if(!ratio)assert.equal(arc,undefined);else assert.ok(Math.abs(arc.props.strokeDashoffset-full*(1-ratio))<1e-9);
  assert.equal(ns[0].props.accessibilityValue.now,Math.round(ratio*100));
 }
 for(const [goal,extra]of [[null,{}],[0,{}],[NaN,{}],[2000,{loaded:false}],[2000,{error:'Ngoại tuyến'}],[2000,{error:'Permission denied'}]]){
  const ns=ring(500,goal,extra);assert.equal(ns.find(n=>n.props.testID==='home-energy-percent').props.children,'—');
  assert.equal(ns.find(n=>n.props.testID==='home-energy-arc'),undefined);assert.ok(ns[0].props.accessibilityValue.text);
 }
});
