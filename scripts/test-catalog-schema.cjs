const {test}=require('node:test');
const assert=require('node:assert/strict');
const seed=require('../src/data/foods.json');
const {isCatalog,refreshCatalog,journalFood,priceDates}=require('../src/services/foodCatalog.ts');
const {applyPrices}=require('./load-typescript.cjs')('src/services/budget.ts');
const get=(catalog,id)=>catalog.foods.find(f=>f.id===id);

function legacy() {
  const c=structuredClone(seed);
  c.version=4;
  c.foods=c.foods.filter(f=>f.evidence.nutritionCheckedAt<='2026-12-13');
  delete c.schemaVersion;
  for(const f of c.foods) {
    delete f.evidence;
    delete f.allergenReview;
    delete f.price.product;
    delete f.price.packLabel;
    delete f.price.conversion;
    delete f.price.benchmark;
    delete f.price.outOfStock;
    delete f.price.sourceCheckedAt;
    delete f.price.collectedAt;
  }
  return c;
}

test('schema 1 distinguishes nutrition, price and allergen evidence across every row',()=>{
  assert.equal(seed.schemaVersion,1);
  assert.ok(isCatalog(seed));
  for(const f of seed.foods) {
    assert.equal(f.evidence.nutrition,f.parts?'recipe':'sr28');
    assert.equal(f.evidence.allergens,f.parts?'ingredients':'manual');
    assert.equal(f.allergenStatus,'unverified');
    assert.equal(f.evidence.price,f.price.kind==='estimate'?(f.parts?'recipeCost':f.price.conversion?'conversion':f.price.benchmark?'benchmark':'assumption'):'listing');
  }
});

test('v4 remains readable but cannot displace the new bundled catalog',async()=>{
  const old=legacy();
  assert.equal(old.foods.length,232);
  assert.ok(isCatalog(old));
  const storage={getItem:async()=>JSON.stringify(old),setItem:async()=>assert.fail('rollback')};
  const seen=[];
  assert.equal(await refreshCatalog(seed,storage,'key',c=>seen.push(c.version),async()=>old),'older');
  assert.deepEqual(seen,[seed.version]);
  let saved;
  storage.setItem=async(_,value)=>{saved=JSON.parse(value)};
  assert.equal(await refreshCatalog(old,storage,'key',()=>{},async()=>seed),'updated');
  assert.deepEqual(saved,seed);
});

test('unsupported schemas, stripped provenance and incoherent evidence are invalid',()=>{
  for(const change of [
    c=>delete c.schemaVersion, c=>c.schemaVersion=2,
    c=>delete c.foods[0].evidence, c=>c.foods[0].price=null,
    c=>c.foods[0].evidence.nutrition='recipe',
    c=>c.foods[0].evidence.nutritionCheckedAt='2026-02-29',
    c=>c.foods[0].evidence.nutritionCheckedAt='2099-01-01',
    c=>get(c,'com-trung').evidence.allergens='verified',
    c=>get(c,'com-trung').allergens.push('sữa'),
    c=>get(c,'com-dau').price.vnd++,
    c=>get(c,'com-dau').evidence.price='listing',
    c=>get(c,'20445').price.packageGrams=500,
    c=>get(c,'20445').price.sourceCheckedAt='2026-10-12',
    c=>get(c,'com-trung').price.collectedAt='2099-01-01',
    c=>get(c,'com-trung').price.sourceCheckedAt='2026-11-11',
    c=>delete get(c,'com-trung').price.collectedAt,
    c=>{const parts=get(c,'com-trung').parts;parts[0].grams--;parts.push({...parts[0],grams:1})},
  ]) {
    const c=structuredClone(seed);
    change(c);
    assert.equal(isCatalog(c),false,String(change));
  }
});

test('invalid online evidence cannot overwrite valid cached data',async()=>{
  const cached={...seed,version:seed.version+1};
  const next=structuredClone(cached);
  next.version++;
  delete next.foods[0].evidence;
  let current,writes=0;
  const store={getItem:async()=>JSON.stringify(cached),setItem:async()=>writes++};
  assert.equal(await refreshCatalog(seed,store,'key',c=>current=c,async()=>next),'invalid');
  assert.deepEqual(current,cached);
  assert.equal(writes,0);
});

test('nutrition and price dates remain independent of later releases and personal prices',()=>{
  const c={...seed,updatedAt:'2027-01-01'};
  const item=get(c,'ga-xe');
  assert.equal(journalFood(c,item).source.accessedAt,item.evidence.nutritionCheckedAt);
  assert.equal(item.price.observed,'2026-09-27');
  assert.match(priceDates(item),/2026-09-14.*2026-10-27.*2026-12-14/);
  assert.match(priceDates(get(c,'20444')),/Chưa rõ/);
  const edited=applyPrices(c,{'ga-xe:portion':30000});
  assert.equal(priceDates(get(edited,'ga-xe')),'');
  assert.equal(isCatalog(edited),false);
  assert.equal(get(c,'ga-xe').price.vnd,55000);
});
