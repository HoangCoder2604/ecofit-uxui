const {test}=require('node:test');const assert=require('node:assert/strict');const load=require('./load-typescript.cjs');
const seed=require('../src/data/foods.json');const b=load('src/services/budget.ts'),f=load('src/services/foodCatalog.ts');
const {recommendPlans}=load('src/services/mealPlanner.ts'),{validatePlan}=load('src/services/planValidation.ts');
const opts={budget:100000,target:2000,unrestricted:true,buyOnly:false,today:'2026-12-15'};
for(const kind of ['listing','recipeCost','benchmark','conversion'])test('v11 local '+kind+' price remains usable without weakening remote validation',()=>{
 const food=seed.foods.find(f=>f.evidence.price===kind);assert.ok(food);
 const local=b.applyPrices(seed,{[b.priceKey(food)]:food.price.vnd+1234});
 assert.equal(f.isCatalog(local),false);assert.equal(b.isPlannerCatalog(local),true);
 const result=recommendPlans(local,opts);assert.equal(result.status,'ready');assert.ok(result.plans.every(p=>validatePlan(local,p,opts).ok));
 const corrupt=structuredClone(local);corrupt.foods.find(f=>f.parts).calories+=10;assert.equal(b.isPlannerCatalog(corrupt),false);
 const provenance=structuredClone(local);delete provenance.foods.find(f=>f.id===food.id).evidence;assert.equal(b.isPlannerCatalog(provenance),false);
});
test('v11 ingredient overrides recalculate conversion then recipe prices and keep the source untouched',()=>{
 const converted=seed.foods.find(f=>f.price?.conversion?.inputId),input=seed.foods.find(f=>f.id===converted.price.conversion.inputId);
 const original=JSON.stringify(seed),local=b.applyPrices(seed,{[b.priceKey(input)]:input.price.vnd*2}),next=local.foods.find(f=>f.id===converted.id);
 assert.ok(Math.abs(next.price.vnd-converted.price.vnd*2)<=1);assert.equal(b.isPlannerCatalog(local),true);assert.equal(JSON.stringify(seed),original);
});
test('inherited expired ingredient prices are rejected again before a generated plan reaches the journal',()=>{
 const plan=recommendPlans(seed,opts).plans[0],changed=structuredClone(seed),recipe=plan.meals.find(m=>m.food.price.kind==='estimate');assert.ok(recipe);
 const input=changed.foods.find(f=>f.id===recipe.food.parts[0].id);input.price.checked='2026-01-01';input.price.observed=null;input.price.sourceCheckedAt=null;input.price.collectedAt=null;
 assert.equal(b.isPlannerCatalog(changed),true);assert.equal(b.usablePrice(b.reviewPrices(changed,opts.today).get(recipe.food.id)),false);
 assert.equal(validatePlan(changed,plan,opts).ok,false);
 assert.ok(recommendPlans(changed,opts).plans.every(p=>!p.meals.some(m=>m.food.id===recipe.food.id)));
});
test('planner keeps v11 price notices and top twenty deterministic results',()=>{
 const reviews=b.reviewPrices(seed,opts.today);assert.ok([...reviews.values()].some(r=>r.stockWarning));
 assert.match(b.priceNotice([...reviews.values()].find(r=>r.stockWarning)),/hết hàng/);
 const result=recommendPlans(seed,opts);assert.equal(result.plans.length,20);assert.equal(new Set(result.plans.map(b.planKey)).size,20);
});

test('catalog v11 explicit minimum budgets reflect the cheapest three distinct meals',()=>{
 // Independently checked published prices: xoi-dau-xanh 13k + com-lac 10k + com-dau 11k.
 // Buy only: bm-cha-bong 13k + com-cuon 15k + mq-chay 22k.
 for(const [buyOnly,ids,minimum] of [[false,['xoi-dau-xanh','com-lac','com-dau'],34000],[true,['bm-cha-bong','com-cuon','mq-chay'],50000]]){
 assert.equal(ids.reduce((sum,id)=>sum+seed.foods.find(f=>f.id===id).price.vnd,0),minimum);
 assert.equal(b.suggest(seed,{...opts,buyOnly,budget:minimum}).minimum,minimum);
 assert.equal(recommendPlans(seed,{...opts,buyOnly,budget:minimum-1}).status,'insufficient-budget');
 }
});
