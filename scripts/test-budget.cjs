const load=require('./load-typescript.cjs');
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {suggest,applyPrices,priceKey,validPrice}=load('src/services/budget.ts');
const {isCatalog}=require('../src/services/foodCatalog.ts');
const seed=require('../src/data/foods.json');
const get=(c,id)=>c.foods.find(f=>f.id===id);
const opts={today:'2026-12-14',unrestricted:true,budget:70000,buyOnly:false,target:1740};
const plan=(o={},c=seed)=>suggest(c,{...opts,...o});
test('catalog preserves listed prices, labels estimates and derives recipe costs',()=>{
  assert.ok(isCatalog(seed));
  assert.deepEqual(applyPrices(seed,{}),seed);
  assert.equal(get(seed,'20444').price.packageGrams,5000);
  assert.equal(get(seed,'20444').price.vnd,160000);
  for(const kind of ['personal','invalid',undefined]){
    const bad=structuredClone(seed);
    get(bad,'com-dau').price.kind=kind;
    assert.equal(isCatalog(bad),false);
  }
});
test('personal overrides follow pack size, recalculate recipes and never mutate the shared catalog',()=>{
  const id=priceKey(get(seed,'20445'));
  const edited=applyPrices(seed,{[id]:10000,'20444:1000':1});
  assert.equal(get(edited,'20444').price.vnd,160000);
  assert.equal(get(edited,'20445').price.kind,'personal');
  assert.ok(get(edited,'com-dau').price.vnd>get(seed,'com-dau').price.vnd);
  assert.equal(get(edited,'com-trung').price.vnd,25000);
  assert.equal(get(seed,'20445').price.vnd,1074);
  const expensive=applyPrices(seed,{'com-dau:portion':90000});
  assert.ok(plan({},expensive).plans.every(p=>p.meals.every(m=>m.food.id!=='com-dau')));
  for(const n of [0,-1,1.5,NaN,Infinity,100000000,'50000'])assert.equal(validPrice(n),false);
});
test('whole meals respect exact limits, variety and calories including paid extra servings',()=>{
  for(const buyOnly of [true,false]){
    const {minimum}=plan({buyOnly});
    assert.equal(minimum,buyOnly?50000:34000);
    assert.equal(plan({buyOnly,budget:minimum-1}).plans.length,0);
    for(const budget of [minimum,55000,70000,100000]){
      const {plans}=plan({budget,buyOnly});
      assert.ok(plans.length>0);
      for(const p of plans){
        assert.equal(p.meals.length,3);
        assert.equal(new Set(p.meals.map(m=>m.food.id)).size,3);
        assert.ok(p.total<=budget);
        assert.equal(p.total,p.meals.reduce((s,m)=>s+m.food.price.vnd*m.count,0));
        assert.ok(Math.abs(p.kcal-p.meals.reduce((s,m)=>s+m.food.calories*m.count,0))<0.001);
        assert.ok(p.meals.every(m=>m.food.role==='main'&&(!buyOnly||m.food.price.seller!=='ecofit')));
      }
    }
  }
});
test('student day options stay ranked, affordable and close to the sample energy target',()=>{
  for(const budget of [50000,70000,100000]){
    const {plans}=plan({target:2500,budget});
    assert.equal(plans.length,20);
    for(const [i,p] of plans.entries()){
      assert.ok(p.total<=budget);
      if(i) assert.ok(p.score>plans[i-1].score || (p.score===plans[i-1].score && p.total>=plans[i-1].total));
    }
    // Macro-aware ranking may select a different winner from the kcal-only baseline.
    // These sample budgets must still support energy within 10% and mean macro error within 30%.
    assert.ok(Math.abs(plans[0].kcal-2500)/2500<=.1);
    const targets={proteinGrams:156.25,carbsGrams:312.5,fatGrams:69.44444444444444};
    const macroError=Object.keys(targets).reduce((sum,k)=>sum+Math.abs(plans[0].macros[k]-targets[k])/targets[k],0)/3;
    assert.ok(macroError<=.3);
    // Keep the energy regression check with three pantry staples at their previous per-gram prices.
    const pantry=applyPrices(seed,{'16123:160':7200,'20134:500':10000,'06179:600':33000});
    const alternative=plan({target:2500,budget},pantry);
    assert.ok(Math.abs(alternative.plans[0].kcal-2500)<=(budget===50000?200:50));
  }
  const bought=plan({budget:50000,buyOnly:true}).plans[0];
  assert.equal(bought.total,50000);
  assert.equal(bought.meals[0].food.id,'bm-cha-bong');
  assert.ok(bought.kcal<opts.target);
});
test('price overrides propagate from a new ingredient to homemade dishes only',()=>{
  const changed=applyPrices(seed,{'20121:100':12000,'10089:100':50000});
  assert.ok(get(changed,'nui-trung').price.vnd>get(seed,'nui-trung').price.vnd);
  assert.equal(get(changed,'com-suon-rim').price.vnd,55000);
});
test('unknown restrictions, stale prices, future dates and incomplete data block recommendations',()=>{
  for(const o of [{unrestricted:false},{unrestricted:undefined},{budget:0},{today:'2027-04-01'},{today:'2025-01-01'}]){
    assert.equal(plan(o).plans.length,0);
  }
  const partial=structuredClone(seed);
  get(partial,'20445').price=null;
  assert.equal(get(applyPrices(partial,{}),'com-dau').price,null);
});
