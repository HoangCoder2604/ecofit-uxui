const {test}=require('node:test');
const assert=require('node:assert/strict');
const seed=require('../src/data/foods.json');
const {applyPrices,priceUnit,priceKey,reviewPrices,sourceLabel,suggest,usablePrice}=require('./load-typescript.cjs')('src/services/budget.ts');
const {isCatalog,searchFoods}=require('../src/services/foodCatalog.ts');
const get=(c,id)=>c.foods.find(f=>f.id===id);
const day='2026-12-14';
const options={today:day,budget:100000,buyOnly:false,target:2000,unrestricted:true};

test('all remaining ingredients have priced inputs, including cooked food and drained products',()=>{
  const conversions=seed.foods.filter(f=>f.evidence.price==='conversion');
  const benchmarks=seed.foods.filter(f=>f.evidence.price==='benchmark');
  assert.equal(conversions.length,60);
  assert.equal(benchmarks.length,33);
  assert.equal(conversions.filter(f=>f.state==='cooked').length,58);
  assert.equal(benchmarks.filter(f=>f.state==='cooked').length,5);
  assert.ok(!seed.foods.some(f=>f.evidence.price==='assumption'));
  for(const f of conversions){
    const x=f.price.conversion;
    const input=get(seed,x.inputId);
    assert.ok(x.base?.url?.startsWith('https://') || input?.price.benchmark || input?.price.product,f.id);
  }
  assert.equal(get(seed,'20445').price.vnd,Math.round(160000/50/2.98));
  assert.equal(get(seed,'11367').price.vnd,Math.round(40000/10/0.75));
  assert.equal(get(seed,'11989').price.vnd,23500);
  assert.equal(get(seed,'15089').price.vnd,Math.round(13500*100/93));
});

test('price changes flow from dry rice to cooked rice to recipes, with personal overrides taking priority',()=>{
  const changed=applyPrices(seed,{'20444:5000':320000});
  assert.equal(get(changed,'20445').price.vnd,2148);
  assert.ok(get(changed,'com-dau').price.vnd>get(seed,'com-dau').price.vnd);
  assert.equal(get(changed,'com-trung').price.vnd,25000);
  const fixed=applyPrices(seed,{'20444:5000':320000,'20445:100':900});
  assert.equal(get(fixed,'20445').price.vnd,900);
  const c=structuredClone(seed);
  get(c,'20444').price.observed='2026-08-01';
  for(const id of ['20445','com-dau']) assert.equal(reviewPrices(c,day).get(id).status,'expired');
  assert.equal(reviewPrices(applyPrices(c,{'20445:100':900}),day).get('com-dau').status,'current');
  get(c,'20444').price=null;
  assert.equal(get(applyPrices(c,{}),'com-dau').price,null);
  assert.equal(reviewPrices(c,day).get('com-dau').status,'missing');
});

test('reject invalid conversion factors, cycles, conflicting bases and inconsistent benchmark amounts',()=>{
  for(const mutate of [
    p=>p.conversion.yieldPct=0,p=>p.conversion.ediblePct=101,p=>p.conversion.inputId='20445',
    p=>p.conversion.inputId='missing',p=>p.conversion.base={},p=>p.vnd++,
    (_,b)=>b.benchmark.grams=0,(_,b)=>b.benchmark.url='http://invalid',(_,b)=>b.vnd++,
  ]){
    const c=structuredClone(seed);
    mutate(get(c,'20445').price,get(c,'18029').price);
    assert.equal(isCatalog(c),false,String(mutate));
  }
});

test('volume and count prices show the original pack and estimated SR28 mass',()=>{
  const packs=[
    ['01123','1 quả',50],['01138','1 quả',70],['14411','500 ml',500],
    ['12119','330 ml',330],['12117','400 ml',400],['16120','1.000 ml',1000*243/240],
    ['01140','30 quả',30*9],['01211','1.000 ml',1000*244/240],
    ['19296','500 ml',500*21/15],['06179','500 ml',500*18/15],
    ['16123','150 ml',150*16/15],['04053','250 ml',250*13.5/15],
    ['04582','1.000 ml',1000*218/240],['04058','500 ml',500*13.6/15],
  ];
  assert.equal(seed.foods.filter(f=>f.price.packLabel).length,packs.length);
  for(const [id,label,mass] of packs){
    const food=get(seed,id);
    assert.equal(priceUnit(food),label+' (≈ '+Math.round(mass)+' g)');
    assert.equal(priceKey(food),id+':'+Math.round(mass));
    assert.equal(get(applyPrices(seed,{[id+':100']:1}),id).price.vnd,food.price.vnd);
  }
  const invalid=structuredClone(seed);
  get(invalid,'06179').price.packLabel=' ';
  assert.equal(isCatalog(invalid),false);
});

test('direct quotes keep vendor, product, date and package size separate from nutritional mass',()=>{
  const quotes=seed.foods.filter(f=>f.price.product);
  assert.equal(quotes.length,111);
  for(const f of quotes){
    assert.ok(seed.sources[f.price.seller].startsWith('https://'));
    assert.equal(f.price.observed,day);
    assert.equal(f.price.checked,day);
    assert.equal(f.evidence.price,'listing');
    assert.ok(!sourceLabel(f).includes('-'));
  }
  const oats=get(seed,'20038');
  assert.equal(oats.grams,100);
  assert.equal(priceKey(oats),'20038:500');
  assert.equal(get(applyPrices(seed,{'20038:100':100}),'20038').price.vnd,95000);
  const changed=applyPrices(seed,{'20038:500':50000});
  assert.ok(get(changed,'yen-mach').price.vnd<get(seed,'yen-mach').price.vnd);
  const invalid=structuredClone(seed);
  get(invalid,'20038').price.product=' ';
  assert.equal(isCatalog(invalid),false);
});

test('90 days inclusive, future and invalid days rejected, older menu source still flagged',()=>{
  const check=date=>reviewPrices(seed,date).get('bm-cha-bong').status;
  assert.equal(check('2027-03-14'),'current');
  assert.equal(check('2027-03-15'),'expired');
  assert.equal(check('2026-12-13'),'future');
  assert.equal(check('2027-02-30'),'missing');
  const menu=reviewPrices(seed,day).get('com-trung');
  assert.equal(menu.status,'review');
  assert.equal(menu.stamp,'2026-10-27');
  assert.ok(usablePrice(menu));
  assert.equal(reviewPrices(seed,'2027-01-26').get('com-trung').status,'expired');
});

test('old or missing ingredient prices block a fresh recipe but a personal correction restores it',()=>{
  const c=structuredClone(seed);
  const rice=get(c,'20445');
  rice.price.checked='2026-08-01';
  const dated=reviewPrices(c,day);
  assert.equal(dated.get('com-dau').status,'expired');
  assert.equal(dated.get('com-trung').status,'review');
  assert.ok(suggest(c,options).plans.every(p=>p.meals.every(m=>usablePrice(dated.get(m.food.id)))));
  const revised=applyPrices(c,{[priceKey(rice)]:2000});
  assert.equal(reviewPrices(revised,day).get('com-dau').status,'current');
  rice.price=null;
  assert.equal(reviewPrices(c,day).get('com-dau').status,'missing');
});

test('expired prices stay searchable and a full set of personal menu prices can still form a day',()=>{
  const late={...options,budget:50000,buyOnly:true,today:'2027-04-01'};
  assert.equal(suggest(seed,late).plans.length,0);
  assert.ok(searchFoods(seed,'cao lau').some(f=>f.id==='cao-lau'));
  const updated=applyPrices(seed,{'bm-cha-bong:portion':13000,'com-cuon:portion':15000,'cao-lau:portion':22000});
  assert.equal(suggest(updated,late).plans[0].total,50000);
  assert.equal(suggest(updated,{...late,unrestricted:false}).plans.length,0);
});
