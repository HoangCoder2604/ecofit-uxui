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

for (const current of [21,22,24]) {
  test('Screen ' + current + ' requires explicit entry and save', async () => {
    const writes = [];
    const ctx = {
      current, nav:{}, byId:new Map(), overlay:null, verified:true,
      authUser:{emailVerified:true, uid:'test'}, journalBusy:false,
      cancelPending(){}, content:()=>current===21?'Thêm món ăn':'Thêm vào nhật ký',
      setJournalError(){}, setPickingFood(){}, setMealEditor:v=>ctx.open=v, setMealDraft:v=>ctx.mealDraft=v,
      setJournalBusy(){}, showToast(){}, addMeal:async m=>writes.push(m),
      mealDraft:{name:'stale'}, editingMeal:null, setEditingMeal:v=>ctx.editingMeal=v,
    };
    vm.runInNewContext(js + '\npress({});', ctx);
    assert.equal(ctx.open,true);
    assert.equal(ctx.mealDraft.name,'');
    assert.equal(ctx.mealDraft.calories,'');
    assert.equal(writes.length,0);
    await vm.runInNewContext('recordMeal()',ctx);
    assert.equal(writes.length,0);
    Object.assign(ctx.mealDraft,{name:'Bún',calories:'320',proteinGrams:'20',carbsGrams:'45',fatGrams:'6,5'});
    ctx.mealDraft.calories = '-320';
    await vm.runInNewContext('recordMeal()',ctx);
    assert.equal(writes.length,0);
    ctx.mealDraft.calories = '320';
    ctx.mealDraft.quantity = '150';
    await vm.runInNewContext('recordMeal()',ctx);
    assert.equal(writes.length,1);
    assert.equal(writes[0].name,'Bún');
    assert.equal(writes[0].quantityGrams,150);
    assert.equal(writes[0].fatGrams,6.5);
  });
}

test('editing history preserves the record and keeps the form open on denial', async () => {
  const entry = {id:'old', name:'Bún', mealType:'lunch', calories:320, proteinGrams:15, carbsGrams:45, fatGrams:9};
  const ctx = {
    authUser:{uid:'owner',emailVerified:true}, journalBusy:false,
    setJournalError:v=>ctx.error=v, setPickingFood(){}, setMealEditor:v=>ctx.open=v, setMealDraft:v=>ctx.mealDraft=v,
    setJournalBusy:v=>ctx.journalBusy=v, showToast(){}, setSelectedMeal(){},
    setEditingMeal:v=>ctx.editingMeal=v,
    updateMeal:async ()=>{throw {code:'permission-denied'};},
  };
  vm.runInNewContext(js,ctx);
  ctx.entry = entry;
  vm.runInNewContext('openMealEditor(entry)',ctx);
  assert.equal(ctx.mealDraft.calories,'320');
  ctx.mealDraft.calories='400';
  await vm.runInNewContext('recordMeal()',ctx);
  assert.match(ctx.error,/quyền/);
  assert.ok(ctx.open);
  assert.equal(ctx.mealDraft.calories,'400');
  ctx.updateMeal=async (uid,id,input)=>{ctx.saved={uid,id,calories:input.calories};};
  await vm.runInNewContext('recordMeal()',ctx);
  assert.deepEqual(ctx.saved,{uid:'owner',id:'old',calories:400});
  assert.equal(ctx.open,false);
});
