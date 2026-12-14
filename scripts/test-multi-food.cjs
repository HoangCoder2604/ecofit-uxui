const {it}=require('node:test');const assert=require('node:assert/strict');const React=require('react');const load=require('./load-typescript.cjs');
const calc=load('src/services/foodCalculations.ts');const drafts=load('src/services/mealDraft.ts');const catalog=load('src/services/foodCatalog.ts').FOOD_CATALOG;
const ingredient=(food,grams)=>({name:food.name,quantityGrams:grams,basis:{foodId:food.id,state:food.state,source:food.source,per100g:{...food.per100g}}});
const items=[ingredient(catalog[0],50),ingredient(catalog[1],150)];
it('sums all food nutrients before rounding, with one total mass',()=>{
  const total=calc.calculateMeal(items);
  for(const key of Object.keys(calc.NUTRIENT_LIMITS))assert.ok(Math.abs(total[key]-(catalog[0].per100g[key]*.5+catalog[1].per100g[key]*1.5))<1e-10);
  assert.equal(total.quantityGrams,200);assert.equal(total.calories,377.5);assert.notEqual(total.fatGrams,Math.round(total.fatGrams));
});
it('changing portions and removing a food recomputes instead of accumulating old totals',()=>{
  assert.equal(calc.calculateMeal([ingredient(catalog[0],100),items[1]]).calories,560);
  assert.equal(calc.calculateMeal([items[1]]).calories,195);
});
for(const invalid of [[],Array(calc.MAX_MEAL_ITEMS+1).fill(items[0]),[{...items[0],quantityGrams:0}],[{...items[0],quantityGrams:NaN}]])it('rejects empty, oversized or invalid ingredient lists '+JSON.stringify(invalid).slice(0,45),()=>assert.throws(()=>calc.calculateMeal(invalid)));
it('client rejects tampered meal totals, mass and simultaneous legacy basis',()=>{
  const meal=calc.buildMeal('Lunch','lunch',items);
  for(const patch of [{calories:0},{quantityGrams:1},{basis:items[0].basis}])assert.throws(()=>calc.validateMealInput({...meal,...patch}));
});
it('legacy single-food entries reopen as one ingredient; manual entries never invent ingredients',()=>{
  const one={name:'Saved rice',mealType:'lunch',...calc.calculatePortion(items[1].basis.per100g,150),quantityGrams:150,basis:items[1].basis};
  const restored=drafts.restoreIngredientDrafts(one,catalog);
  assert.equal(restored.length,1);assert.equal(restored[0].amount,'150');
  assert.equal(drafts.restoreIngredientDrafts({...one,basis:undefined},catalog).length,0);
});
it('editing uses saved snapshots even if the catalog changes or a food disappears',()=>{
  const meal=calc.buildMeal('Lunch','lunch',items);
  const changed=catalog.map(f=>({...f,per100g:{...f.per100g,calories:999}}));
  for(const source of [changed,[]])assert.equal(drafts.mealFromDrafts(meal.name,meal.mealType,drafts.restoreIngredientDrafts(meal,source)).calories,meal.calories);
});
it('food search accepts Vietnamese names without accents',()=>assert.ok(drafts.searchFoods(catalog,'com trang').some(f=>f.id===catalog[1].id)));

// Execute the real component and its event handlers with deterministic hook storage.
// Native hosts are inert strings; no Firebase, DOM or health data is mocked into the component.
function editor(initial) {
  const slots=[];let cursor=0;let tree;let saved;
  const hooks={...React,useState:init=>{const i=cursor++;if(!(i in slots))slots[i]=typeof init==='function'?init():init;return [slots[i],next=>{slots[i]=typeof next==='function'?next(slots[i]):next;}];},
    useRef:init=>{const i=cursor++;if(!(i in slots))slots[i]={current:init};return slots[i];}};
  const component=load('src/components/MealEditor.tsx',{'react':hooks,'react-native':{Platform:{OS:'web'},...Object.fromEntries(['KeyboardAvoidingView','Modal','Pressable','ScrollView','Text','TextInput','View'].map(n=>[n,n]))},
    './FoodPicker':{FoodPicker:'FoodPicker'},'../design/theme':{useTheme:()=>({colors:{text:'#fff',muted:'#aaa',input:'#111',surface:'#222',border:'#333',accent:'#afa',primary:'#afa',onAccent:'#111',scrim:'#000'}})}}).MealEditor;
  const render=()=>{cursor=0;tree=component({initial,busy:false,error:'',onSave:value=>{saved=value;},onClose:()=>{}});};
  const all=()=>{const out=[];const visit=n=>{if(Array.isArray(n))n.forEach(visit);else if(n&&typeof n==='object'&&n.props){out.push(n);visit(n.props.children);}};visit(tree);return out;};
  const find=label=>{const node=all().find(n=>n.props.accessibilityLabel===label);assert.ok(node,'Missing '+label);return node;};
  render();return {click:label=>{const n=find(label);assert.ok(!n.props.disabled,'Disabled '+label);n.props.onPress();render();},change:(label,value)=>{find(label).props.onChangeText(value);render();},
    disabled:label=>Boolean(find(label).props.disabled),saved:()=>saved,text:()=>all().filter(n=>n.type==='Text').map(n=>React.Children.toArray(n.props.children).filter(c=>typeof c==='string'||typeof c==='number').join('')).join('\n')};
}
it('real editor defaults to automatic totals, adds two foods and saves one meal',()=>{
  const ui=editor();assert.equal(ui.disabled('Lưu bữa ăn'),true);
  ui.click('Thêm '+catalog[0].name);ui.click('Thêm '+catalog[1].name);
  ui.change('Khẩu phần thực phẩm 1','50');ui.change('Khẩu phần thực phẩm 2','150');
  assert.match(ui.text(),/377,5 kcal/);ui.click('Lưu bữa ăn');
  assert.equal(ui.saved().items.length,2);assert.equal(ui.saved().calories,377.5);assert.equal(ui.saved().name,'Bữa sáng');
});
it('real editor converts servings and removing a row updates the total',()=>{
  const ui=editor();ui.click('Thêm '+catalog[0].name);ui.click('Thêm '+catalog[1].name);
  ui.click('Dùng phần thực phẩm 1');ui.change('Khẩu phần thực phẩm 1','1,5');ui.click('Lưu bữa ăn');
  assert.equal(ui.saved().items[0].quantityGrams,277.5);
  ui.click('Bỏ thực phẩm 1');ui.click('Lưu bữa ăn');assert.equal(ui.saved().items.length,1);assert.equal(ui.saved().calories,130);
});
it('real editor blocks invalid portions and never shows a partial total as the meal total',()=>{
  const ui=editor();ui.click('Thêm '+catalog[0].name);ui.click('Thêm '+catalog[1].name);ui.change('Khẩu phần thực phẩm 2','0');
  assert.equal(ui.disabled('Lưu bữa ăn'),true);assert.match(ui.text(),/Chưa tính được tổng/);
});
it('real editor preserves old manual entries without adding fictional food rows',()=>{
  const initial={name:'From label',mealType:'dinner',calories:400,proteinGrams:20,carbsGrams:50,fatGrams:10};
  const ui=editor(initial);ui.click('Lưu bữa ăn');assert.deepEqual(ui.saved(),initial);
});
it('real editor reopens all saved foods for editing',()=>{
  const ui=editor(calc.buildMeal('Lunch','lunch',items));ui.change('Khẩu phần thực phẩm 1','100');ui.click('Lưu bữa ăn');assert.equal(ui.saved().calories,560);
});

it('real editor enforces the supported food count and enables adding again after removal',()=>{
  const ui=editor();for(let i=0;i<calc.MAX_MEAL_ITEMS;i++)ui.click('Thêm '+catalog[0].name);
  assert.equal(ui.disabled('Thêm '+catalog[0].name),true);
  ui.click('Bỏ thực phẩm 1');assert.equal(ui.disabled('Thêm '+catalog[0].name),false);
  ui.click('Thêm '+catalog[0].name);ui.click('Lưu bữa ăn');assert.equal(ui.saved().items.length,calc.MAX_MEAL_ITEMS);
});

it('all 232 AI-01 foods become editable multi-food snapshots, including dry and prepared dishes',()=>{
  const source=require('../src/data/foods.json');const api=load('src/services/foodCatalog.ts');
  for(const f of source.foods){
    const food=api.journalFood(source,f);const draft=drafts.draftFromSelection({food,quantityGrams:f.grams},f.id);
    const meal=drafts.mealFromDrafts('Meal','lunch',[draft]);
    assert.ok(Math.abs(meal.calories-f.calories)<0.0001,f.id);
    const restored=drafts.restoreIngredientDrafts(meal,[]);
    if(food.servingGrams)assert.equal(restored[0].servingGrams,food.servingGrams,f.id);
  }
});
it('catalog picker appends to the current meal instead of replacing earlier foods',()=>{
  const slots=[];let cursor=0,tree,saved;
  const React=require('react');const hooks={...React,useState:init=>{const i=cursor++;if(!(i in slots))slots[i]=typeof init==='function'?init():init;return [slots[i],v=>{slots[i]=typeof v==='function'?v(slots[i]):v;}];},useRef:init=>{const i=cursor++;if(!(i in slots))slots[i]={current:init};return slots[i];}};
  const component=load('src/components/MealEditor.tsx',{'react':hooks,'react-native':{Platform:{OS:'web'},...Object.fromEntries(['KeyboardAvoidingView','Modal','Pressable','ScrollView','Text','TextInput','View'].map(n=>[n,n]))},'./FoodPicker':{FoodPicker:'FoodPicker'},'../design/theme':{useTheme:()=>({colors:{}})}}).MealEditor;
  const render=()=>{cursor=0;tree=component({busy:false,error:'',onSave:v=>saved=v,onClose:()=>{}});};
  const all=()=>{const result=[];const visit=n=>{if(Array.isArray(n))n.forEach(visit);else if(n?.props){result.push(n);visit(n.props.children);}};visit(tree);return result;};
  const click=label=>{all().find(n=>n.props.accessibilityLabel===label).props.onPress();render();};
  render();click('Thêm '+catalog[1].name);click('Tra cứu thực phẩm');
  const source=require('../src/data/foods.json');const food=load('src/services/foodCatalog.ts').journalFood(source,source.foods.find(f=>f.id==='com-trung'));
  all().find(n=>n.type==='FoodPicker').props.onPick({food,quantityGrams:food.servingGrams});render();click('Lưu bữa ăn');
  assert.equal(saved.items.length,2);assert.equal(saved.items[1].basis.foodId,'com-trung');assert.ok(saved.calories>130);
});
