const { test } = require('node:test');
const assert = require('node:assert/strict');
const ts = require('typescript');
const vm = require('node:vm');
const src = ts.createSourceFile('App.tsx', require('fs').readFileSync('App.tsx','utf8'), ts.ScriptTarget.Latest, true);
const body = src.statements.find(n => n.name?.text === 'Frontend').body;
const functions = body.statements.filter(ts.isVariableStatement)
  .flatMap(n => [...n.declarationList.declarations])
  .filter(d => ['press','recordMeal','openMealEditor'].includes(d.name.text))
  .map(d => 'const ' + d.getText(src) + ';').join('\n');
const js = ts.transpile(functions, {target:ts.ScriptTarget.ES2022});

const load=require('./load-typescript.cjs');
const calc=load('src/services/foodCalculations.ts');
const catalog=load('src/services/foodCatalog.ts');
const seed=require('../src/data/foods.json');
const editorCode=ts.transpileModule(require('fs').readFileSync('src/components/MealEditor.tsx','utf8'),{
  compilerOptions:{jsx:ts.JsxEmit.React,module:ts.ModuleKind.CommonJS,esModuleInterop:true,target:ts.ScriptTarget.ES2022}
}).outputText;

// Run the actual editor and its handlers with lightweight React Native controls.
function mountEditor(props){
  const hooks=[];
  let pos=0;
  const react={
    useState(initial){
      const i=pos++;
      if(i>=hooks.length)hooks.push(typeof initial==='function'?initial():initial);
      return [hooks[i],v=>{hooks[i]=typeof v==='function'?v(hooks[i]):v;}];
    },
    useRef(initial){const i=pos++;if(i>=hooks.length)hooks.push({current:initial});return hooks[i];},
    createElement:(type,props,...children)=>({type,...props,children}),
  };
  const modules={'react':react,'react-native':new Proxy({Platform:{OS:'android'}},{get:(o,k)=>o[k]??k}),
    '../design/theme':{useTheme:()=>({colors:{}})},'./FoodPicker':{FoodPicker:'FoodPicker'},
    '../services/mealDraft':load('src/services/mealDraft.ts'),'../services/foodCalculations':calc,'../services/foodCatalog':catalog};
  const exports={};
  vm.compileFunction(editorCode,['exports','require'])(exports,k=>modules[k]);
  function nodes(){
    pos=0;
    const result=[];
    function visit(n){
      if(Array.isArray(n))return n.forEach(visit);
      if(!n||typeof n!=='object')return;
      result.push(n);visit(n.children);
    }
    visit(exports.MealEditor(props));
    return result;
  }
  return {
    find:type=>nodes().find(n=>n.type===type),
    inputs:()=>nodes().filter(n=>n.type==='TextInput'),
    field:label=>nodes().find(n=>n.type==='TextInput'&&n.accessibilityLabel===label),
    press:label=>nodes().find(n=>n.type==='Pressable'&&(n.accessibilityLabel===label||n.children[0]?.children?.includes(label))).onPress(),
  };
}
function frontend(current){
  const writes=[];
  const ctx={localDateKey:()=> '2026-12-17',mealEditorDate:'2026-12-17',setMealEditorDate:v=>ctx.mealEditorDate=v,setNewMealType:v=>ctx.initialMealType=v,setHistoryWriteError:v=>ctx.historyError=v,current,profileLoading:false,nav:{},byId:new Map(),overlay:null,verified:true,
    authUser:{emailVerified:true,uid:'owner'},journalWriteRequest:{current:null},sessionUid:{current:'owner'},journalBusy:false,readOnly:false,
    cancelPending(){},content:()=>current===21?'Thêm món ăn':'Thêm vào nhật ký',
    setJournalError:v=>ctx.error=v,setSuggestedMeal:v=>ctx.suggestion=v,setJournalListOpen(){},
    setMealEditor:v=>ctx.open=v,setEditingMeal:v=>ctx.editingMeal=v,setJournalBusy:v=>ctx.journalBusy=v,
    showToast(){},selectedMeal:null,writtenDates:[],addMeal:async(m,uid,date)=>{writes.push(m);ctx.writtenDates.push(date);},writes};
  vm.runInNewContext(js,ctx);
  ctx.run=code=>vm.runInNewContext(code,ctx);
  ctx.mount=()=>mountEditor({initial:ctx.editingMeal,suggestion:ctx.suggestion,initialMealType:ctx.initialMealType,dateKey:ctx.mealEditorDate,
    onSave:input=>{ctx.input=input;ctx.done=ctx.run('recordMeal(input)');}});
  return ctx;
}
for(const screen of [21,22,24])test('Screen '+screen+' requires explicit entry and save',async()=>{
  const ctx=frontend(screen);
  ctx.suggestion={food:{name:'stale'}};
  ctx.run('press({})');
  assert.ok(ctx.open);
  assert.equal(ctx.suggestion,null);
  const editor=ctx.mount();
  assert.ok(editor.inputs().every(n=>n.value===''));
  editor.press('Lưu bữa ăn');
  assert.equal(ctx.writes.length,0);
  editor.press('Nhập tổng từ nhãn');
  [['Tên bữa ăn','Bún'],['Khối lượng cả bữa','150'],['Năng lượng (kcal)','-320'],['Protein (g)','20'],['Carb (g)','45'],['Fat (g)','6,5']].forEach(([label,value])=>editor.field(label).onChangeText(value));
  editor.press('Lưu bữa ăn');
  assert.equal(ctx.writes.length,0);
  editor.field('Năng lượng (kcal)').onChangeText('320');
  editor.press('Lưu bữa ăn');
  await ctx.done;
  assert.equal(ctx.writes.length,1);
  assert.equal(ctx.writes[0].name,'Bún');
  assert.equal(ctx.writes[0].quantityGrams,150);
  assert.equal(ctx.writes[0].fatGrams,6.5);
  assert.deepEqual(ctx.writtenDates,['2026-12-17']);
});
test('editing history preserves the record and keeps the form open on denial',async()=>{
  const ctx=frontend(21);
  ctx.entry={id:'old',name:'Bún',mealType:'lunch',calories:320,proteinGrams:15,carbsGrams:45,fatGrams:9};
  ctx.updateMeal=async()=>{throw {code:'permission-denied'};};
  ctx.run('openMealEditor(entry)');
  const editor=ctx.mount();
  assert.equal(editor.field('Năng lượng (kcal)').value,'320');
  editor.field('Năng lượng (kcal)').onChangeText('400');
  editor.press('Lưu bữa ăn');await ctx.done;
  assert.match(ctx.error,/quyền/);
  assert.ok(ctx.open);
  assert.equal(editor.field('Năng lượng (kcal)').value,'400');
  ctx.updateMeal=async(id,input,uid)=>{ctx.saved={uid,id,calories:input.calories};};
  editor.press('Lưu bữa ăn');await ctx.done;
  assert.deepEqual(ctx.saved,{uid:'owner',id:'old',calories:400});
  assert.equal(ctx.open,false);
});
test('budget dish, picker, gram and serving edits use the same source snapshot',()=>{
  const dish=seed.foods.find(f=>f.id==='com-trung');
  const food=catalog.journalFood(seed,dish);
  let saved;
  const editor=mountEditor({suggestion:{food,quantityGrams:food.servingGrams*2,mealType:'lunch'},onSave:v=>saved=v});
  editor.press('Dùng phần thực phẩm 1');
  assert.equal(editor.field('Khẩu phần thực phẩm 1').value,'2');
  editor.field('Khẩu phần thực phẩm 1').onChangeText('0,5');
  editor.press('Lưu bữa ăn');
  assert.equal(saved.mealType,'lunch');
  assert.equal(saved.quantityGrams,dish.grams/2);
  assert.ok(Math.abs(saved.calories-dish.calories/2)<0.0001);
  const edit=mountEditor({initial:saved,onSave:v=>saved=v});
  edit.press('Dùng phần thực phẩm 1');
  assert.equal(edit.field('Khẩu phần thực phẩm 1').value,'0.5');
  edit.press('Tra cứu thực phẩm');
  edit.find('FoodPicker').onPick({food:catalog.journalFood(seed,seed.foods.find(f=>f.id==='20445')),quantityGrams:150});
  edit.press('Lưu bữa ăn');
  assert.ok(Math.abs(saved.calories-(dish.calories/2+195))<0.0001);
  assert.deepEqual(saved.items.map(item=>item.basis.foodId),[dish.id,'20445']);
  const legacyFood=catalog.journalFood(seed,seed.foods.find(f=>f.id==='20445'));
  const legacy={name:legacyFood.name,mealType:'lunch',quantityGrams:150,basis:{foodId:legacyFood.id,state:legacyFood.state,source:legacyFood.source,per100g:legacyFood.per100g},...calc.calculatePortion(legacyFood.per100g,150)};
  const manual=mountEditor({initial:legacy,onSave:v=>saved=v});
  manual.press('Nhập tổng từ nhãn');manual.press('Lưu bữa ăn');
  assert.equal(saved.basis,undefined);assert.equal(saved.calories,195);
});
