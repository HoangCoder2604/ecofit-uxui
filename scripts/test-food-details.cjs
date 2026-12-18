const {test}=require('node:test'),assert=require('node:assert/strict'),React=require('react');
const load=require('./load-typescript.cjs'),calc=load('src/services/foodCalculations.ts'),diary=load('src/services/mealDiaryModel.ts');
const model=load('src/services/foodNutritionDetails.ts'),day='2026-12-18';
const basis={foodId:'rice',state:'cooked',source:{title:'QA saved source',url:'https://example.com/saved',accessedAt:'2026-12-17'},per100g:{calories:130,carbsGrams:28,proteinGrams:2.7,fatGrams:.3}};
const items=[{name:'Cơm',quantityGrams:150,basis},{name:'Món thứ hai',quantityGrams:250,basis}];
const entry={...calc.buildMeal('Bữa nhiều món','breakfast',items),id:'multi',dateKey:day};
const foods=()=>diary.groupMealDiary([entry],day)[0].rows;
test('Food detail uses the selected food portion and saved basis instead of whole-meal totals or current catalog',()=>{
 const rows=foods(),before=JSON.stringify(rows),a=model.foodNutritionDetails(rows[0]),b=model.foodNutritionDetails(rows[1]);
 assert.equal(a.name,'Cơm');assert.equal(a.grams,150);assert.equal(a.calories,195);assert.equal(b.calories,325);
 assert.equal(a.rows.find(r=>r.key==='calories').per100g,130);assert.deepEqual(a.source,basis.source);
 assert.equal(a.mealLabel,'Bữa sáng');assert.equal(a.state,'Đã nấu chín');assert.equal(JSON.stringify(rows),before);
});
test('Food detail preserves zero nutrients, hides missing/invalid data and never creates untracked micronutrients',()=>{
 const row={...foods()[0],nutrients:{calories:80,carbsGrams:20,fatGrams:0,proteinGrams:0}};
 const a=model.foodNutritionDetails(row);assert.equal(a.rows.length,4);assert.equal(a.rows.find(r=>r.key==='fatGrams').value,0);
 assert.deepEqual(a.macros.map(m=>m.percent),[100,0,0]);assert.ok(!JSON.stringify(a).includes('sodium'));
 const sparse=model.foodNutritionDetails({...row,nutrients:{calories:80,carbsGrams:20,fatGrams:NaN}});
 assert.deepEqual(sparse.rows.map(r=>r.key),['calories','carbsGrams']);assert.ok(sparse.macros.every(m=>m.percent==null));
});
test('Macro composition is energy-weighted, totals 100%, and keeps recorded kcal independent of 4/9/4 estimates',()=>{
 const a=model.foodNutritionDetails({...foods()[0],nutrients:{calories:222,carbsGrams:10,fatGrams:10,proteinGrams:10}});
 assert.equal(a.calories,222);assert.equal(a.macros.reduce((sum,m)=>sum+m.percent,0),100);
 assert.ok(a.macros[1].percent>a.macros[0].percent);assert.ok(Math.abs(a.macros[1].ratio-90/170)<1e-12);
 const zero=model.foodNutritionDetails({...foods()[0],nutrients:{calories:0,carbsGrams:0,fatGrams:0,proteinGrams:0}});
 assert.equal(zero.calories,0);assert.ok(zero.macros.every(m=>m.ratio==null&&m.percent==null));
});
test('Legacy/manual food details do not invent a gram amount, source or per-100g data',()=>{
 const manual={id:'manual',name:'Món ghi nhãn',mealType:'snack',dateKey:day,calories:123,carbsGrams:12,fatGrams:3,proteinGrams:8};
 const row=diary.groupMealDiary([manual],day)[3].rows[0],a=model.foodNutritionDetails(row);
 assert.equal(a.grams,null);assert.equal(a.hasBasis,false);assert.equal(a.source,null);assert.ok(a.rows.every(r=>r.per100g==null));assert.equal(a.calories,123);
 assert.notEqual(model.foodDetailIdentity(row),model.foodDetailIdentity({...row,nutrients:{...row.nutrients,calories:124}}));
});
function nodes(v,out=[]){if(Array.isArray(v))v.forEach(n=>nodes(n,out));else if(React.isValidElement(v)){out.push(v);nodes(v.props.children,out);}return out;}
function hooks(){let i=0;const slots=[];return{api:{...React,useState(initial){const j=i++;if(!(j in slots))slots[j]=initial;return[slots[j],v=>slots[j]=typeof v==='function'?v(slots[j]):v];},useRef(value){const j=i++;return slots[j]??(slots[j]={current:value});},useEffect(){}},render(fn){i=0;return fn();}};}
const native=Object.fromEntries(['View','Text','Pressable','ScrollView','Modal'].map(n=>[n,n]));
const theme={useTheme:()=>({colors:{},isDark:false})},safe={'react-native-safe-area-context':{useSafeAreaInsets:()=>({top:0,bottom:0})}};
test('Detail screen shows chart and nutrient table, adapts to 320px and opens only the saved HTTPS source',async()=>{
 const h=hooks(),links=[];let width=390,closed=0;
 const {FoodNutritionDetails}=load('src/components/FoodNutritionDetails.tsx',{react:h.api,'react-native':{...native,useWindowDimensions:()=>({width}),Linking:{openURL:async url=>links.push(url)}},
 ...safe,'../design/theme':theme,'react-native-svg':{__esModule:true,default:'Svg',Circle:'Circle'}});
 const render=food=>nodes(h.render(()=>FoodNutritionDetails({food,onClose:()=>closed++})));let ns=render(foods()[0]);
 assert.equal(ns.find(n=>n.props.testID==='food-detail-kcal').props.children,'195');assert.equal(ns.filter(n=>n.props.testID?.startsWith('food-detail-value-')).length,4);
 assert.equal(ns.filter(n=>n.props.testID?.startsWith('food-detail-arc-')).length,3);assert.equal(ns.find(n=>n.props.testID==='food-detail-summary').props.style.flexDirection,'row');
 width=320;ns=render(foods()[0]);assert.equal(ns.find(n=>n.props.testID==='food-detail-summary').props.style.flexDirection,'column');
 ns.find(n=>n.props.accessibilityLabel==='Xem nguồn dinh dưỡng').props.onPress();await new Promise(setImmediate);assert.deepEqual(links,[basis.source.url]);
 ns.find(n=>n.props.accessibilityLabel==='Đóng chi tiết dinh dưỡng').props.onPress();assert.equal(closed,1);
 ns=render(null);assert.ok(!ns.some(n=>n.props.testID==='food-detail-name'));assert.ok(ns.some(n=>n.props.accessibilityRole==='alert'));
});
test('Diary opens the specific food on tap, keeps viewing independent of write access, closes cleanly and hides stale selections',()=>{
 const h=hooks(),calls=[];
 const {MealDiaryScreen}=load('src/components/MealDiaryScreen.tsx',{react:h.api,'react-native':native,...safe,'../design/theme':theme,
 '../services/useMealDay':{useMealDay:()=>({entries:[],loaded:true,error:'',retry(){}})},'./DiaryDatePicker':{DiaryDatePicker:'DatePicker'},
 './MacroProgress':{DiaryNutritionProgress:'Nutrition'},'./CopyMealDayDialog':{CopyMealDayDialog:'Copy'},'./DiaryOrganizeScreen':{DiaryOrganizeScreen:'Organize'},
 './HomeMealJournal':{MealIcon:'Icon'},'./FoodNutritionDetails':{FoodNutritionDetails:'FoodDetail'}});
 const props={uid:'alice',today:day,todayEntries:[entry],todayLoaded:true,todayError:'',readOnly:true,busy:false,targets:null,targetKcal:2000,onAdd:()=>calls.push('write'),onOrganize:()=>calls.push('write')};
 const render=()=>nodes(h.render(()=>MealDiaryScreen(props)));let ns=render();const card=ns.find(n=>n.props.testID==='diary-food-multi:1');
 assert.equal(card.props.accessibilityRole,'button');assert.equal(card.props.disabled,false);card.props.onPress();ns=render();
 assert.equal(ns.find(n=>n.type==='FoodDetail').props.food.name,'Món thứ hai');assert.equal(ns.find(n=>n.type==='FoodDetail').props.food.nutrients.calories,325);
 ns.find(n=>n.type==='FoodDetail').props.onClose();assert.ok(!render().some(n=>n.type==='FoodDetail'));assert.equal(calls.length,0);
 ns=render();ns.find(n=>n.props.testID==='diary-food-multi:0').props.onPress();props.uid='bob';ns=render();assert.equal(ns.find(n=>n.type==='FoodDetail').props.food,null);
 props.uid='alice';props.todayEntries=[];ns=render();assert.equal(ns.find(n=>n.type==='FoodDetail').props.food,null);
});

test('Detail loading/error states do not claim deletion, and unsafe source URLs cannot be opened',()=>{
 const h=hooks();const {FoodNutritionDetails}=load('src/components/FoodNutritionDetails.tsx',{react:h.api,'react-native':{...native,useWindowDimensions:()=>({width:390}),Linking:{openURL:()=>assert.fail('Unsafe URL must never open')}},
  ...safe,'../design/theme':theme,'react-native-svg':{__esModule:true,default:'Svg',Circle:'Circle'}});
 let ns=nodes(h.render(()=>FoodNutritionDetails({food:null,onClose(){},loading:true})));
 assert.ok(ns.some(n=>n.props.children==='Đang tải dinh dưỡng của món ăn...'));assert.ok(!ns.some(n=>n.props.accessibilityRole==='alert'));
 ns=nodes(h.render(()=>FoodNutritionDetails({food:null,onClose(){},error:'Network'})));assert.ok(ns.some(n=>String(n.props.children).startsWith('Chưa tải được món ăn.')));
 const bad={...foods()[0],entry:{...entry,items:entry.items.map(item=>({...item,basis:{...item.basis,source:{...item.basis.source,url:'javascript:bad'}}}))}};
 ns=nodes(h.render(()=>FoodNutritionDetails({food:bad,onClose(){}})));assert.ok(!ns.some(n=>n.props.accessibilityLabel==='Xem nguồn dinh dưỡng'));
});
