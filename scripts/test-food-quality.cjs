const {test}=require('node:test');
const assert=require('node:assert/strict');
const seed=require('../src/data/foods.json');
const {audit,csv}=require('./audit-foods.cjs');
const {isCatalog,searchFoods}=require('../src/services/foodCatalog.ts');
const {applyPrices,reviewPrices,priceNotice}=require('./load-typescript.cjs')('src/services/budget.ts');
const today='2026-12-14';
const ids=(query,filter)=>searchFoods(seed,query,filter).map(f=>f.id);
const get=(c,id)=>c.foods.find(f=>f.id===id);

test('whole Vietnamese words, optional accents, unfinished last word and price order',()=>{
  for(const q of ['tra da','Trà đá','Trà đá'.normalize('NFD'),'  TRÀ - ĐÁ  ','da tra'])assert.deepEqual(ids(q),['tra-da']);
  assert.ok(!ids('cá').includes('ca-phe-sua'));
  assert.ok(ids('cá').includes('15008'));
  assert.ok(!ids('ga').includes('20444'));
  assert.ok(ids('mi q').includes('mq-ga'));
  assert.deepEqual(ids('mi quang ga',{min:45000,max:45000}),['mq-ga']);
  assert.deepEqual(ids('tra da',{min:0,max:7000}),[]);
  assert.equal(ids('').length,seed.foods.length);
  for(const f of seed.foods)assert.equal(ids(f.name)[0],f.id,f.name);
});

test('audit checks each row and distinguishes SR28 comparisons from 4-4-9 warnings',()=>{
  const a=audit(seed,today);
  assert.deepEqual(a.errors,[]);
  assert.equal(a.rows.length,351);
  assert.equal(a.summary.ingredients,203);
  assert.equal(a.summary.recipes,148);
  assert.equal(a.summary.sr28,false);
  assert.ok(a.warnings.some(w=>w.id==='19165'&&w.code==='energy-449'));
  const cocoa=get(seed,'19165');
  const sample={...seed,foods:[cocoa]};
  const refs=new Map([[cocoa.id,{...cocoa,factors:[1.83,8.37,1.33]}]]);
  const result=audit(sample,today,refs);
  assert.deepEqual(result.errors,[]);
  assert.equal(result.rows[0].specific,227.54);
  refs.get(cocoa.id).calories++;
  assert.ok(audit(sample,today,refs).errors.some(e=>e.code==='sr28-mismatch'));
  assert.throws(()=>audit(seed,'2026-02-30'));
  assert.equal(csv(a).split('\r\n').length,352);
});

test('invalid mass, portion, unit, price, missing fields and duplicate recipes are actionable',()=>{
  const c=structuredClone(seed);
  const rice=get(c,'20445'),dish=get(c,'com-dau');
  rice.proteinGrams=90;
  rice.price.packageGrams=0;
  dish.grams++;
  dish.price.vnd++;
  delete get(c,'02047').category;
  c.foods.push({...dish,parts:[...dish.parts].reverse()});
  const result=audit(c,today);
  for(const code of ['duplicate-id','missing-fields','macro-mass','price-unit','portion-mass','recipe-cost','recipe-macros']){
    assert.ok(result.errors.some(e=>e.code===code),code);
  }
  for(const code of ['same-name','same-recipe'])assert.ok(result.warnings.some(w=>w.code===code));
  for(const change of [f=>f.proteinGrams=99,f=>f.price.vnd=100000000,f=>f.price.outOfStock='true']){
    const bad=structuredClone(seed);
    change(get(bad,'09316'));
    assert.equal(isCatalog(bad),false);
  }
});

test('stock warning follows estimates only and disappears with a local replacement',()=>{
  const base=reviewPrices(seed,today);
  for(const id of ['09040','yen-mach','05062','05064','com-lut-ga']){
    assert.match(priceNotice(base.get(id)),/hết hàng/,id);
  }
  assert.equal(base.get('bm-cha-bong').stockWarning,undefined);
  const edited=applyPrices(seed,{'09040:100':5000,'05062:100':9500});
  const reviews=reviewPrices(edited,today);
  for(const id of ['09040','yen-mach','05062','05064','com-lut-ga'])assert.equal(priceNotice(reviews.get(id)),'',id);
  assert.equal(reviewPrices(seed,'2027-04-01').get('yen-mach').status,'expired');
});
