const {test}=require('node:test');const assert=require('node:assert/strict');const load=require('./load-typescript.cjs');
const seed=require('../src/data/foods.json');const fixtures=require('../docs/fixtures/planner-cases.json');
const budget=load('src/services/budget.ts'),{recommendPlans}=load('src/services/mealPlanner.ts'),{validatePlan}=load('src/services/planValidation.ts');
const calc=load('src/services/foodCalculations.ts'),catalog=load('src/services/foodCatalog.ts');const health=load('src/services/healthCalculations.ts');
const options={budget:70000,target:2000,unrestricted:true,buyOnly:false,today:'2026-12-15'};
for(const item of fixtures.cases)test('AI scenario: '+item.id,()=>{
  let c=structuredClone(seed);if(item.transform==='no-prices')c.foods.forEach(f=>f.price=null);
  if(item.transform==='bad-macros')c.foods.find(f=>f.parts).calories++;
  if(item.transform==='personal-price')c=budget.applyPrices(c,{'com-dau:portion':90000});
  const result=recommendPlans(c,item.options);assert.equal(result.status,item.expectedStatus);
  if(item.expectedStatus==='ready')assert.ok(result.plans.length);else assert.equal(result.plans.length,0);
  for(const plan of result.plans){assert.ok(plan.total<=item.options.budget);assert.equal(plan.meals.length,3);assert.equal(new Set(plan.meals.map(m=>m.food.id)).size,3);assert.ok(validatePlan(c,plan,item.options).ok);}
});
test('AI-03: macro-aware score uses the common macro targets, and economy weights make price explicit',()=>{
  const plan=recommendPlans(seed,options).plans[0],targets=health.calculateMacroTargets(options.target);
  const macro=(['proteinGrams','carbsGrams','fatGrams'].reduce((sum,k)=>sum+Math.abs(plan.macros[k]-targets[k])/targets[k],0))/3;
  assert.ok(Math.abs(plan.components.macro-macro)<1e-12);
  const w=budget.SCORE_WEIGHTS.balanced;
  assert.ok(Math.abs(plan.score-(plan.components.energy*w.energy+macro*w.macro+plan.components.cost*w.cost+plan.components.variety*w.variety))<1e-12);
  const economical=recommendPlans(seed,{...options,preference:'economy'}).plans[0];assert.ok(economical.total<=plan.total);
});
test('AI-03: ranking is deterministic even if the catalog order changes',()=>{
  const reverse={...seed,foods:[...seed.foods].reverse()};
  assert.deepEqual(recommendPlans(seed,options).plans.map(budget.planKey),recommendPlans(reverse,options).plans.map(budget.planKey));
});
test('AI-04: plan totals match the actual journal portion calculator without early rounding',()=>{
  for(const plan of recommendPlans(seed,options).plans){const totals={calories:0,proteinGrams:0,carbsGrams:0,fatGrams:0};
    for(const m of plan.meals){const f=catalog.journalFood(seed,m.food),part=calc.calculatePortion(f.per100g,m.food.grams*m.count);for(const k in totals)totals[k]+=part[k];}
    assert.ok(Math.abs(plan.kcal-totals.calories)<1e-10);for(const k in plan.macros)assert.ok(Math.abs(plan.macros[k]-totals[k])<1e-10);
  }
});
for(const [name,mutate] of [['price',p=>p.total++],['kcal',p=>p.kcal++],['protein',p=>p.macros.proteinGrams++],['carb',p=>p.macros.carbsGrams++],['fat',p=>p.macros.fatGrams++],
 ['food-kcal',p=>p.meals[0].food.calories++],['serving',p=>p.meals[0].count=0],['fraction',p=>p.meals[1].count=1.5],['missing-food',p=>p.meals[0].food.id='unknown'],
 ['duplicate-food',p=>p.meals[2]=p.meals[1]],['missing-macro',p=>delete p.macros],['NaN',p=>p.kcal=NaN]])test('AI-04 rejects generated mismatch: '+name,()=>{
  const p=structuredClone(recommendPlans(seed,options).plans[0]);mutate(p);assert.equal(validatePlan(seed,p,options).ok,false);
});
test('AI-04: latest personal prices and restrictions are checked again before selecting a meal',()=>{
  const plan=recommendPlans(seed,options).plans[0],changed=budget.applyPrices(seed,{[budget.priceKey(plan.meals[0].food)]:90000});
  assert.equal(validatePlan(changed,plan,options).ok,false);assert.equal(validatePlan(seed,plan,{...options,unrestricted:false}).ok,false);
  assert.equal(validatePlan(seed,plan,{...options,today:'2027-04-01'}).ok,false);
});
test('AI-04: returned foods and score are rebound to canonical data, not generated metadata',()=>{
  const plan=structuredClone(recommendPlans(seed,options).plans[0]);plan.score=-999;plan.meals[0].food.name='Invented name';plan.meals[0].food.source='fake';
  const result=validatePlan(seed,plan,options);assert.equal(result.ok,true);assert.ok(result.plan.score>=0);assert.notEqual(result.plan.meals[0].food.name,'Invented name');
});
test('AI-04: unknown input shapes and unsavable source snapshots never escape the guard',()=>{
  for(const value of [undefined,null,{},[],{meals:[null,null,null]}])assert.equal(validatePlan(seed,value,options).ok,false);
  const c=structuredClone(seed);c.sources.sr28='https:// bad';const plan=recommendPlans(seed,options).plans[0];assert.equal(validatePlan(c,plan,options).ok,false);
});
test('AI-03/04: large target gaps are visible warnings, not claims of meeting the target',()=>{
  const result=recommendPlans(seed,{...options,budget:31000,target:4000});assert.equal(result.status,'ready');assert.ok(result.plans[0].warnings.length);assert.ok(result.plans[0].components.energy>.2);
});
test('AI-05 report enforces zero hard violations, deterministic output and all tamper rejections',()=>{
  const report=require('./evaluate-meal-planner.cjs').evaluate(seed,fixtures);assert.equal(report.status,'pass');assert.equal(report.hardGates.tamperRejectionRate,1);assert.equal(report.hardGates.budgetViolations,0);assert.equal(report.hardGates.restrictedSuggestions,0);
});
