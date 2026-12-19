const {test}=require('node:test'),assert=require('node:assert/strict'),React=require('react');
const load=require('./load-typescript.cjs'),model=load('src/services/diaryOrganization.ts'),calc=load('src/services/foodCalculations.ts');
const today='2026-12-18',past='2026-12-17';
const basis={foodId:'rice',state:'cooked',source:{title:'QA snapshot',url:'https://example.com/food',accessedAt:past},per100g:{calories:130,carbsGrams:28,proteinGrams:2.7,fatGrams:.3}};
const ingredient=(name,quantityGrams)=>({name,quantityGrams,basis});
const input=calc.buildMeal('Bữa sáng','breakfast',[ingredient('Cơm',100),ingredient('Cơm thêm',50),ingredient('Món còn lại',70)]);
const entry={...input,id:'source',dateKey:past,createdAt:{seconds:10}};
test('Organization flattens multi-food records and moves/deletes individual foods without changing snapshots or nutrients',()=>{
 const before=JSON.stringify(entry),rows=model.initialOrganization([entry],past);assert.equal(rows.length,3);
 const moved=model.moveOrganizedFood(rows,'source:0','lunch');const keep=moved.filter(r=>r.key!=='source:1');
 const plans=model.organizationPlan([entry],past,keep);assert.deepEqual(plans.map(p=>p.input.mealType),['breakfast','lunch']);
 assert.deepEqual(plans.map(p=>p.input.items[0].quantityGrams),[70,100]);assert.equal(plans.reduce((sum,p)=>sum+p.input.calories,0),221);
 assert.deepEqual(plans[1].input.items[0].basis,basis);assert.equal(JSON.stringify(entry),before);
});
test('Organization allows only original food keys, valid types and removals; cannot add or duplicate foods',()=>{
 assert.throws(()=>model.organizationPlan([entry],past,[{key:'forged',mealType:'lunch'}]),/không hợp lệ/);
 assert.throws(()=>model.organizationPlan([entry],past,[{key:'source:0',mealType:'lunch'},{key:'source:0',mealType:'snack'}]),/không hợp lệ/);
 assert.throws(()=>model.organizationPlan([entry],past,[{key:'source:0',mealType:'fake'}]),/không hợp lệ/);
 assert.throws(()=>model.organizationPlan([entry],today,[]),/cùng ngày/);assert.deepEqual(model.organizationPlan([entry],past,[]),[]);
});
test('Reordering can insert before a target food, append to empty meals and preserves caller input',()=>{
 const rows=model.initialOrganization([entry],past),before=JSON.stringify(rows);
 assert.deepEqual(model.moveOrganizedFood(rows,'source:2','breakfast','source:0').map(r=>r.key),['source:2','source:0','source:1']);
 const moved=model.moveOrganizedFood(rows,'source:0','snack');assert.equal(moved.at(-1).mealType,'snack');assert.equal(JSON.stringify(rows),before);
 assert.deepEqual(model.moveOrganizedFood(rows,'source:0','breakfast','source:0'),rows);
});
test('Stored order sorts ahead of newly appended meals and stale detection includes order',()=>{
 const a={...entry,id:'a',sortOrder:2},b={...entry,id:'b',sortOrder:0},c={...entry,id:'c'};
 assert.deepEqual([c,a,b].sort(model.compareDiaryEntries).map(e=>e.id),['b','a','c']);
 assert.notEqual(model.organizationFingerprint([a]),model.organizationFingerprint([{...a,sortOrder:3}]));
 assert.equal(model.organizationFingerprint([a,b]),model.organizationFingerprint([b,a]));
});
test('Recent foods exclude today/future, deduplicate using latest portion and retain exact nutrition basis',()=>{
 const recent={...entry,id:'new',dateKey:'2026-12-16',items:[ingredient('Cơm',180)],...calc.calculateMeal([ingredient('Cơm',180)])};
 const older={...entry,dateKey:'2026-12-15'};
 const foods=model.recentMealFoods([older,recent,{...entry,id:'today',dateKey:today},{...entry,id:'future',dateKey:'2026-12-19'}],today);
 assert.equal(foods.find(f=>f.name==='Cơm').grams,180);assert.deepEqual(foods.find(f=>f.name==='Cơm').food.per100g,basis.per100g);
 assert.equal(foods.length,3);
 const manual={id:'legacy',dateKey:past,name:'Món nhập tổng',mealType:'snack',calories:100,proteinGrams:5,carbsGrams:10,fatGrams:4};
 assert.equal(model.recentMealFoods([manual],today)[0].food,undefined);
});
function hooks(){let cursor=0;const slots=[];return{api:{...React,useRef(initial){const i=cursor++;return slots[i]??(slots[i]={current:initial});},useState(initial){const i=cursor++;if(!(i in slots))slots[i]=typeof initial==='function'?initial():initial;return[slots[i],v=>{slots[i]=typeof v==='function'?v(slots[i]):v;}];}},render(fn){cursor=0;return fn();}};}
function nodes(v,out=[]){if(Array.isArray(v))v.forEach(n=>nodes(n,out));else if(React.isValidElement(v)){out.push(v);nodes(v.props.children,out);}return out;}
const native=Object.fromEntries(['Modal','KeyboardAvoidingView','Pressable','ScrollView','Text','TextInput','View'].map(n=>[n,n]));
native.Platform={OS:'android'};native.PanResponder={create:handlers=>({panHandlers:handlers})};
const theme={useTheme:()=>({colors:{}})},safe={useSafeAreaInsets:()=>({top:0,bottom:0})};
const food={id:basis.foodId,name:'Cơm',state:basis.state,source:basis.source,per100g:basis.per100g};
function addHarness(){
 const h=hooks(),saved=[],closed=[];
 const api=load('src/components/AddMealScreen.tsx',{react:h.api,'react-native':native,'../design/theme':theme,'react-native-safe-area-context':safe,
 './FoodPicker':{FoodPicker:'Picker',Vision:'Vision'},'../services/useRecentMeals':{useRecentMeals:()=>({loaded:true,error:'',foods:[{key:'rice',name:'Cơm',grams:100,calories:130,food}],retry(){}})}});
 const props={uid:'alice',today,dateKey:today,initialMealType:'breakfast',busy:false,readOnly:false,error:'',onSave:v=>saved.push(v),onClose:()=>closed.push(true)};
 const render=()=>nodes(h.render(()=>api.AddMealScreen(props)));return{render,saved,closed,props};
}
test('Add screen has dropdown instead of four meal buttons, opens portion before adding, and writes only on final save',()=>{
 const h=addHarness();let ns=h.render();assert.equal(ns.filter(n=>n.props.accessibilityRole==='menuitem').length,0);
 ns.find(n=>n.props.accessibilityLabel==='Chọn bữa ăn').props.onPress();ns=h.render();
 const choices=ns.filter(n=>n.props.accessibilityRole==='menuitem');assert.equal(choices.length,4);choices[2].props.onPress();
 ns=h.render();ns.find(n=>n.props.accessibilityLabel==='Chọn khẩu phần Cơm').props.onPress();ns=h.render();
 ns.find(n=>n.props.accessibilityLabel==='Khẩu phần món đã ăn (g)').props.onChangeText('180');ns=h.render();
 ns.find(n=>n.props.accessibilityLabel==='Đưa vào bữa').props.onPress();ns=h.render();assert.equal(h.saved.length,0);
 ns.find(n=>n.props.accessibilityLabel==='Lưu bữa ăn').props.onPress();assert.equal(h.saved.length,1);assert.equal(h.saved[0].mealType,'dinner');assert.equal(h.saved[0].items[0].quantityGrams,180);
});
test('Search bar delegates to real FoodPicker search and AI tab routes camera/library, without premature writes',()=>{
 const h=addHarness();let ns=h.render();ns.find(n=>n.props.accessibilityLabel==='Tìm món ăn').props.onChangeText('com');ns=h.render();
 assert.equal(ns.find(n=>n.type==='Picker').props.searchQuery,'com');assert.equal(ns.find(n=>n.type==='Picker').props.embedded,true);
 ns.find(n=>n.type==='Picker').props.onPick({food,quantityGrams:120});ns=h.render();assert.equal(h.saved.length,0);
 const ai=ns.filter(n=>n.props.accessibilityRole==='tab')[1];ai.props.onPress();ns=h.render();ns.find(n=>n.props.accessibilityLabel==='Chụp món').props.onPress();ns=h.render();assert.equal(ns.find(n=>n.type==='Vision').props.initial,'camera');
 ns.find(n=>n.type==='Vision').props.onClose();ns=h.render();ns.find(n=>n.props.accessibilityLabel==='Chọn ảnh').props.onPress();ns=h.render();assert.equal(ns.find(n=>n.type==='Vision').props.initial,'library');
});
test('My foods and recipes open the corresponding V3 tool without saving a meal',()=>{
 const h=addHarness(),opened=[];
 for(const [index,label,route] of [[2,'Mở món của tôi','v3_food_custom'],[3,'Mở công thức','v3_recipe_list']]){
   h.props.onOpenV3=undefined;
   h.render().filter(n=>n.props.accessibilityRole==='tab')[index].props.onPress();
   assert.ok(h.render().some(n=>n.props.children==='Quản lý trên thiết bị'));
   assert.ok(!h.render().some(n=>n.props.children===label));
   h.props.onOpenV3=value=>opened.push(value);
   h.render().find(n=>n.props.children?.props?.children===label).props.onPress();
   assert.equal(opened.pop(),route);
   assert.equal(h.saved.length,0);
 }
});
function organizeHarness(onSave=async()=>{}){
 const h=hooks();const api=load('src/components/DiaryOrganizeScreen.tsx',{react:h.api,'react-native':native,'../design/theme':theme,'react-native-safe-area-context':safe});
 let closes=0;const props={dateKey:past,entries:[entry],readOnly:false,busy:false,onSave,onClose:()=>closes++};
 return{render:()=>nodes(h.render(()=>api.DiaryOrganizeScreen(props))),closes:()=>closes};
}
test('Organization stages individual delete, undo and transfer without exposing nutrient inputs',async()=>{
 const saves=[],h=organizeHarness(async(...a)=>saves.push(a));let ns=h.render();assert.equal(ns.filter(n=>n.type==='TextInput').length,0);
 ns.find(n=>n.props.accessibilityLabel==='Chọn món Cơm').props.onPress();ns=h.render();ns.find(n=>n.props.accessibilityLabel==='Xóa các món đã chọn').props.onPress();ns=h.render();
 assert.equal(ns.filter(n=>String(n.props.testID).startsWith('organize-food-')).length,2);assert.equal(saves.length,0);
 ns.find(n=>n.props.accessibilityLabel==='Hoàn tác chỉnh sửa').props.onPress();ns=h.render();assert.equal(ns.filter(n=>String(n.props.testID).startsWith('organize-food-')).length,3);
 ns.find(n=>n.props.accessibilityLabel==='Chuyển món Cơm').props.onPress();ns=h.render();
 const lunch=ns.find(n=>n.type==='Pressable'&&nodes(n).some(child=>child.props.children==='Bữa trưa')&&!n.props.accessibilityRole?.includes('checkbox'));lunch.props.onPress();ns=h.render();assert.equal(saves.length,0);
 ns.find(n=>n.props.accessibilityLabel==='Lưu chỉnh sửa nhật ký').props.onPress();await new Promise(setImmediate);assert.equal(saves.length,1);assert.equal(saves[0][2].find(r=>r.key==='source:0').mealType,'lunch');assert.equal(h.closes(),1);
});
test('Drag handle can drop a food into an empty meal; cancel discards without a write',()=>{
 let writes=0;const h=organizeHarness(async()=>writes++);let ns=h.render();
 ns.find(n=>n.props.testID==='organize-breakfast').props.onLayout({nativeEvent:{layout:{y:0,height:200}}});
 ns.find(n=>n.props.testID==='organize-lunch').props.onLayout({nativeEvent:{layout:{y:210,height:120}}});
 const handle=ns.find(n=>typeof n.type==='function'&&n.type.name==='DragHandle');handle.props.onStart(90);handle.props.onDrop(250);ns=h.render();
 const lunch=ns.find(n=>n.props.testID==='organize-lunch');assert.equal(nodes(lunch).filter(n=>String(n.props.testID).startsWith('organize-food-')).length,1);
 ns.find(n=>n.props.accessibilityLabel==='Hủy chỉnh sửa nhật ký').props.onPress();assert.equal(writes,0);assert.equal(h.closes(),1);
});
test('Organization guards repeated Xong and keeps draft open on a failed save for retry',async()=>{
 let reject,resolve;const calls=[],h=organizeHarness((...args)=>{calls.push(args);return new Promise((r,j)=>{resolve=r;reject=j;});});
 let ns=h.render();ns.find(n=>n.props.accessibilityLabel==='Chọn món Cơm').props.onPress();ns=h.render();ns.find(n=>n.props.accessibilityLabel==='Xóa các món đã chọn').props.onPress();ns=h.render();
 const save=ns.find(n=>n.props.accessibilityLabel==='Lưu chỉnh sửa nhật ký');save.props.onPress();save.props.onPress();assert.equal(calls.length,1);
 reject(Error('Offline'));await new Promise(setImmediate);ns=h.render();assert.equal(h.closes(),0);assert.ok(ns.some(n=>n.props.children==='Offline'));
 ns.find(n=>n.props.accessibilityLabel==='Lưu chỉnh sửa nhật ký').props.onPress();assert.equal(calls.length,2);assert.equal(calls[0][3],calls[1][3]);resolve();await new Promise(setImmediate);assert.equal(h.closes(),1);
});
