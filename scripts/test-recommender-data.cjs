const {test}=require('node:test');const assert=require('node:assert/strict');
const {prepare,sheet}=require('./prepare-recommender.cjs');const catalog=require('../src/data/foods.json');
test('MODEL dataset is reproducible, complete and never leaks a profile across splits',()=>{
  const data=prepare(catalog);assert.deepEqual(data,prepare(catalog));assert.equal(data.groups.length,36);assert.equal(data.rows.length,648);
  const groups=new Map(data.groups.map(g=>[g.groupId,g.split]));const scenarios=new Map();
  assert.equal(new Set(data.rows.map(r=>r.rowId)).size,648);
  for(const r of data.rows){assert.equal(r.split,groups.get(r.groupId));assert.equal(r.features.length,9);assert.ok(r.features.every(Number.isFinite));
    assert.equal(r.features[0],r.kcal/r.mealTargetKcal);assert.equal(r.features[4],r.priceVnd/r.mealBudgetVnd);
    assert.equal(r.features[6],+r.buyOnly);assert.equal(r.features[7],+(r.mealType==='breakfast'));assert.equal(r.features[8],+(r.mealType==='lunch'));
    if(r.buyOnly)assert.notEqual(catalog.foods.find(f=>f.id===r.foodId).price.seller,'ecofit');
    scenarios.set(r.scenarioId,(scenarios.get(r.scenarioId)??0)+1);assert.ok(!Object.hasOwn(r,'rating'));
  }
  assert.equal(scenarios.size,108);assert.ok([...scenarios.values()].every(n=>n===6));
  assert.deepEqual(['train','validation','test'].map(s=>data.rows.filter(r=>r.split===s).length),[432,108,108]);
});
test('MODEL CSV preserves Vietnamese text and leaves every reviewer field blank',()=>{
  const line=sheet(prepare(catalog).rows.slice(0,1));assert.ok(line.startsWith('\ufeff'));assert.ok(line.endsWith(',"","","","",""\r\n'));
  assert.match(line,/rating_0_4/);assert.equal(line.split('\r\n').length,3);
});
