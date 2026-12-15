const {test}=require('node:test');
const assert=require('node:assert/strict');
const seed=require('../src/data/foods.json');
const {isCatalog,allergenDetails,restrictionStatus,refreshCatalog,allergenLabels}=require('../src/services/foodCatalog.ts');
const {applyPrices,suggest}=require('./load-typescript.cjs')('src/services/budget.ts');
const get=(id,c=seed)=>c.foods.find(f=>f.id===id);

test('all warnings trace to actual components, including multiple ingredients per group',()=>{
  const seen=new Set();
  for(const f of seed.foods){
    const {warnings,checkedAt,scope}=allergenDetails(f,seed);
    assert.equal(checkedAt,'2026-12-14');
    assert.equal(f.allergenStatus,'unverified');
    if(f.parts) assert.equal(scope,f.price.kind==='estimate'?'recipe':'menu');
    const inputs=f.parts?f.parts.map(p=>get(p.id)):[f];
    assert.deepEqual(new Set(warnings.map(w=>w.label)),new Set(inputs.flatMap(i=>i.allergens)));
    for(const w of warnings){
      seen.add(w.label);
      assert.deepEqual(new Set(w.ingredients),new Set(inputs.filter(i=>i.allergens.includes(w.label)).map(i=>i.name)));
      assert.equal(restrictionStatus(f,[w.label]),'excluded');
    }
  }
  assert.deepEqual(seen,new Set(allergenLabels));
  const dish=allergenDetails(get('com-trung'),seed);
  assert.deepEqual(new Set(dish.warnings.find(w=>w.label==='đậu nành').ingredients),new Set(['Nước tương','Dầu đậu nành']));
  assert.ok(dish.check.includes('Nước tương'));
  assert.deepEqual(allergenDetails(get('mq-ga'),seed).warnings.find(w=>w.label==='cá').ingredients,['Nước mắm']);
});

test('no tag or a personal price never constitutes allergy clearance',()=>{
  const edited=applyPrices(seed,{'tra-da:portion':1000,'07029:100':32000,'bm-cha-bong:portion':16000});
  const tea=get('tra-da',edited);
  assert.equal(restrictionStatus(tea,['sữa']),'unverified');
  assert.equal(allergenDetails(tea,edited).scope,'menu');
  assert.deepEqual(allergenDetails(get('bm-cha-bong',edited),edited),allergenDetails(get('bm-cha-bong'),seed));
  assert.ok(allergenDetails(get('bm-cha-bong',edited),edited).check.includes('Giăm bông lát'));
  assert.equal(suggest(edited,{today:'2026-12-14',unrestricted:false,budget:100000,target:1800,buyOnly:false}).plans.length,0);
});

test('v9 remains readable, v10 requires coherent scope, review date and minimum ingredient warnings',async()=>{
  const old=structuredClone(seed);
  old.version=9;
  for(const f of old.foods) delete f.allergenReview;
  assert.ok(isCatalog(old));
  assert.equal(allergenDetails(get('mq-ga',old),old).checkedAt,undefined);
  for(const change of [
    f=>delete f.allergenReview,
    f=>f.allergenReview.checkedAt='2026-02-29',
    f=>f.allergenReview.checkedAt='2026-12-15',
    f=>f.allergenReview.checkedAt='2026-12-12',
    f=>f.allergenReview.scope='ingredient',
    f=>f.allergenStatus='verified',
  ]){
    const bad=structuredClone(seed);
    change(get('mq-ga',bad));
    assert.equal(isCatalog(bad),false);
  }
  const next=structuredClone(seed);
  next.version++;
  for(const f of next.foods) f.allergens=f.allergens.filter(a=>a!=='cá');
  assert.equal(isCatalog(next),false);
  const storage={getItem:async()=>null,setItem:async()=>assert.fail('invalid data cached')};
  assert.equal(await refreshCatalog(seed,storage,'key',c=>assert.equal(c.version,seed.version),async()=>next),'invalid');
});
