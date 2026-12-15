const load=require('./load-typescript.cjs');
const {test}=require('node:test');
const assert=require('node:assert/strict');
const seed=require('../src/data/foods.json');
const {formatPriceInput,readPriceRange,searchFoods}=require('../src/services/foodCatalog.ts');
const {applyPrices}=load('src/services/budget.ts');

test('format Vietnamese amounts while typing, pasting and clearing',()=>{
  for(const [value,result] of [['',''],['0','0'],['0030000','30.000'],['30.0000','300.000'],
    ['1.000.000 đ','1.000.000'],['50,000','50.000']]) assert.equal(formatPriceInput(value),result);
});
test('both bounds required, reversed rejected, equality accepted, clear restores search',()=>{
  for(const pair of [['0',''],['','20.000'],['60.000','40.000'],['1','9999999999999999999']]){
    assert.ok(readPriceRange(...pair).warning);
  }
  assert.deepEqual(readPriceRange('30.000','30.000').range,{min:30000,max:30000});
  assert.deepEqual(readPriceRange('',''),{});
  assert.equal(searchFoods(seed,'',readPriceRange('','').range).length,seed.foods.length);
});
test('range includes both endpoints and searches all roles with original pack prices',()=>{
  const all=searchFoods(seed,'',{min:0,max:99999999});
  assert.deepEqual(new Set(all.map(f=>f.role)),new Set(['main','drink','side','ingredient']));
  const hits=searchFoods(seed,'',{min:30000,max:50000});
  assert.equal(hits[0].price.vnd,30000);
  assert.equal(hits.at(-1).price.vnd,50000);
  assert.ok(hits.every((f,i)=>!i||hits[i-1].price.vnd<=f.price.vnd));
  assert.ok(searchFoods(seed,'mi quang',{min:45000,max:45000}).some(f=>f.id==='mq-ga'));
  assert.ok(!hits.some(f=>f.id==='20444'));
  assert.equal(searchFoods(seed,'gao te',{min:160000,max:160000})[0].price.packageGrams,5000);
  assert.equal(searchFoods(seed,'',{min:1,max:1}).length,0);
});
test('personal prices override originals, missing prices never match zero',()=>{
  const local=applyPrices(seed,{'com-trung:portion':51000});
  assert.ok(searchFoods(local,'com chien trung',{min:50000,max:52000}).some(f=>f.id==='com-trung'));
  const low=searchFoods(local,'com chien trung',{min:0,max:25000});
  assert.ok(!low.some(f=>f.id==='com-trung'));
  assert.ok(low.some(f=>f.id==='com-trung-dau'));
  const partial={...seed,foods:[{...seed.foods[0],price:null}]};
  assert.equal(searchFoods(partial,'',{min:0,max:10000}).length,0);
  assert.equal(searchFoods(partial,'').length,1);
});
