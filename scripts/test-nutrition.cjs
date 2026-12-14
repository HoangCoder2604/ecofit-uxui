const {it} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');
const load = require('./load-typescript.cjs');
const food = load('src/services/foodCalculations.ts');
const catalog = load('src/services/foodCatalog.ts').FOOD_CATALOG;
const base = {calories:200,proteinGrams:10,carbsGrams:30,fatGrams:4};
const plain = value => JSON.parse(JSON.stringify(value));
for(const grams of [1,50,100,150,333.3]) it('portion scales every nutrient at '+grams+'g',()=>{
  const actual=food.calculatePortion(base,grams);
  for(const key of Object.keys(base)) assert.equal(actual[key],base[key]*grams/100);
});
for(const invalid of [0,-1,NaN,Infinity,10001]) it('rejects invalid quantity '+invalid,()=>assert.throws(()=>food.calculatePortion(base,invalid)));
it('servings need a known weight and preserve fractional portions',()=>{
  assert.equal(food.quantityInGrams(1.5,'serving',158),237);
  assert.throws(()=>food.quantityInGrams(1,'serving'));
});
for(const value of ['','2e2','-1','0x10','2,3,4','200g']) it('rejects malformed numeric input '+JSON.stringify(value),()=>assert.ok(Number.isNaN(food.parseNutritionNumber(value))));
it('accepts decimal comma',()=>assert.equal(food.parseNutritionNumber(' 12,5 '),12.5));
for(const entry of catalog) it('catalog validates source, state and serving: '+entry.id,()=>{
  food.validateFoodSource(entry.source);
  const nutrients=food.calculatePortion(entry.per100g,entry.servingGrams);
  assert.ok(nutrients.calories>0);
  assert.equal(food.validateMealInput({name:entry.name,mealType:'lunch',...nutrients,quantityGrams:entry.servingGrams,basis:{foodId:entry.id,state:entry.state,source:entry.source,per100g:entry.per100g}}).name,entry.name);
});
it('raw and cooked rice are distinct, not silently converted',()=>assert.notEqual(catalog[0].per100g.calories,catalog[1].per100g.calories));
it('rejects tampered computed calories',()=>{
  const f=catalog[1]; assert.throws(()=>food.validateMealInput({name:f.name,mealType:'lunch',...base,quantityGrams:100,basis:{foodId:f.id,state:f.state,source:f.source,per100g:f.per100g}}));
});
it('rejects invalid manual nutrients and blank names',()=>{
  assert.throws(()=>food.validateMealInput({name:' ',mealType:'lunch',...base}));
  assert.throws(()=>food.validateMealInput({name:'Food',mealType:'lunch',...base,fatGrams:NaN}));
});
it('meal update preserves saved date/creation time, removes obsolete basis and recomputes totals',async()=>{
  let saved;const old={name:'Old',mealType:'lunch',...base,dateKey:'2026-12-12',createdAt:{seconds:1},basis:{old:true}};
  const service=load('src/services/nutritionService.ts',{'./auth':{auth:{currentUser:{uid:'alice',emailVerified:true}}},'./firebase':{db:{}},'firebase/firestore':{
    doc:(_db,...parts)=>parts.join('/'),serverTimestamp:()=> 'server-time',
    runTransaction:async(_db,fn)=>fn({get:async()=>({exists:()=>true,data:()=>old}),set:(ref,value)=>{saved={ref,...value};}}),
  }});
  await service.updateMeal('meal1',{name:'New',mealType:'dinner',...food.calculatePortion(base,150),quantityGrams:150});
  assert.equal(saved.ref,'users/alice/meal_logs/meal1');assert.equal(saved.dateKey,old.dateKey);assert.equal(saved.createdAt.seconds,1);
  assert.equal(saved.updatedAt,'server-time');assert.equal(saved.basis,undefined);
  assert.equal(service.mealTotals([saved]).calories,300);
});
it('blocks unverified meal writes',async()=>{
  const service=load('src/services/nutritionService.ts',{'./auth':{auth:{currentUser:{uid:'alice',emailVerified:false}}},'./firebase':{db:{}},'firebase/firestore':{}});
  await assert.rejects(()=>service.updateMeal('meal1',{name:'Food',mealType:'lunch',...base}));
});
it('a scan mock opens an empty form without writing a fake meal',()=>{
  const source=ts.createSourceFile('App.tsx',fs.readFileSync(path.join(__dirname,'../App.tsx'),'utf8'),ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
  const frontend=source.statements.find(n=>ts.isFunctionDeclaration(n)&&n.name?.text==='Frontend');
  const declarations=frontend.body.statements.filter(ts.isVariableStatement).flatMap(n=>[...n.declarationList.declarations]);
  const press=declarations.find(n=>n.name.getText(source)==='press').initializer.getText(source);
  let opened=0,written=0;
  const context={module:{exports:null},profileLoading:false,cancelPending:()=>{},content:()=> 'Thêm vào nhật ký',nav:{},byId:new Map(),current:24,overlay:null,
    authUser:{uid:'alice',emailVerified:true},verified:true,showToast:()=>{},openMealEditor:()=>opened++,recordMeal:()=>written++};
  vm.runInNewContext(ts.transpileModule('module.exports='+press,{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,context);
  context.module.exports({id:'mock-button',name:'Button'});
  assert.equal(opened,1);assert.equal(written,0);
  assert.ok(!fs.readFileSync(path.join(__dirname,'../App.tsx'),'utf8').includes('recordMeal(true)'));
});

it('all 232 local catalog entries map to journal snapshots without premature rounding',()=>{
  const seed=require('../src/data/foods.json');
  const {journalFood}=load('src/services/foodCatalog.ts');
  assert.equal(seed.foods.length,232);
  for(const source of seed.foods){
    const f=journalFood(seed,source);
    const basis={foodId:f.id,state:f.state,source:f.source,per100g:f.per100g};
    for(const scale of [0.5,1,1.5]){
      const quantityGrams=source.grams*scale;
      const input=food.validateMealInput({name:f.name,mealType:'dinner',basis,quantityGrams,...food.calculatePortion(f.per100g,quantityGrams)});
      for(const key of Object.keys(base))assert.ok(Math.abs(input[key]-source[key]*scale)<0.0001,source.name);
    }
  }
});
