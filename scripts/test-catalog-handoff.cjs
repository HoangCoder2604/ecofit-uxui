const {test}=require('node:test');
const assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const load=require('./load-typescript.cjs');
const {audit}=require('./audit-foods.cjs');
const {journalFood,restrictionStatus,searchFoods,allergenLabels}=load('src/services/foodCatalog.ts');
const {draftFromSelection,mealFromDrafts,restoreIngredientDrafts}=load('src/services/mealDraft.ts');
const {suggest,reviewPrices,usablePrice}=load('src/services/budget.ts');
const catalog=require('../src/data/foods.json');
const {foods,updatedAt:today}=catalog;
const fields=['calories','proteinGrams','carbsGrams','fatGrams'];
const counts=select=>Object.fromEntries(Object.entries(Object.groupBy(foods,select)).map(([k,v])=>[k,v.length]));

test('AI-01 release matches the reviewed catalog and passes the offline audit',t=>{
  const result=audit(catalog,today);
  assert.deepEqual(result.errors,[]);
  const hash=createHash('sha256').update(JSON.stringify(catalog)).digest('hex');
  t.diagnostic(JSON.stringify({...result.summary,hash}));
  assert.equal(catalog.version,11);
  assert.equal(hash,'57ba2f0cd1af797d937c3bc4d26891ac9928d6d4c935b201a8b0fbff667c4162');
  assert.deepEqual(counts(f=>f.role),{ingredient:203,main:103,side:25,drink:20});
  assert.deepEqual(counts(f=>f.evidence.price),{listing:181,benchmark:33,conversion:60,recipeCost:77});
});

function journalEntry(f,count=1,type='lunch'){
  const food=journalFood(catalog,f);
  const draft=draftFromSelection({food,quantityGrams:f.grams*count},f.id);
  const meal=mealFromDrafts(f.name,type,[draft]);
  const saved=JSON.parse(JSON.stringify(meal));
  const restored=restoreIngredientDrafts(saved,[]);
  assert.deepEqual(mealFromDrafts(f.name,type,restored),meal,f.id);
  assert.equal(meal.quantityGrams,f.grams*count,f.id);
  assert.equal(meal.items[0].basis.foodId,f.id);
  assert.equal(meal.items[0].basis.source.accessedAt,f.evidence.nutritionCheckedAt);
  for(const key of fields) assert.ok(Math.abs(meal[key]-f[key]*count)<1e-6,f.id+' '+key);
  return meal;
}

test('every displayed price and name can find the food and its journal snapshot survives reopening',()=>{
  for(const f of foods){
    const range={min:f.price.vnd,max:f.price.vnd};
    assert.ok(searchFoods(catalog,f.name,range).some(row=>row.id===f.id),f.id);
    journalEntry(f);
  }
});

test('every recipe excludes its ingredients and declared allergens, with unknowns kept unverified',()=>{
  for(const f of foods){
    for(const {id} of f.parts??[f]) assert.equal(restrictionStatus(f,[],[id]),'excluded',f.id);
    for(const label of allergenLabels){
      assert.equal(restrictionStatus(f,[label]),f.allergens.includes(label)?'excluded':'unverified',f.id);
    }
  }
});

for(const buyOnly of [false,true]) test('three meals reconcile to journal totals, buyOnly='+buyOnly,t=>{
  const options={today,buyOnly,unrestricted:true,budget:70000,target:1740};
  const reviews=reviewPrices(catalog,today);
  const [plan]=suggest(catalog,options).plans;
  assert.ok(plan && plan.meals.length===3);
  const types=['breakfast','lunch','dinner'];
  let cost=0,kcal=0;
  for(const [index,{food,count}] of plan.meals.entries()){
    assert.equal(food.role,'main');
    assert.equal(food.price.unit,'portion');
    assert.ok(usablePrice(reviews.get(food.id)));
    if(buyOnly) assert.notEqual(food.price.seller,'ecofit');
    cost+=food.price.vnd*count;
    kcal+=journalEntry(food,count,types[index]).calories;
  }
  assert.equal(cost,plan.total);
  assert.ok(cost<=options.budget);
  assert.ok(Math.abs(kcal-plan.kcal)<1e-6);
  t.diagnostic(JSON.stringify({cost,kcal,meals:plan.meals.map(({food,count})=>[food.id,count])}));
});
