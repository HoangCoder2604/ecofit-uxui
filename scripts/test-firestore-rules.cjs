const {before,after,it}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const path=require('node:path');
const {initializeTestEnvironment,assertSucceeds,assertFails}=require('@firebase/rules-unit-testing');
const {doc,setDoc,getDoc,updateDoc,deleteDoc,serverTimestamp,Timestamp,collection,getDocs,query,where}=require('firebase/firestore');
const load=require('./load-typescript.cjs');const food=load('src/services/foodCalculations.ts');const catalog=load('src/services/foodCatalog.ts').FOOD_CATALOG;
let env,alice,bob,unverified;
const nutrients={calories:200,proteinGrams:10,carbsGrams:30,fatGrams:4};
const meal=()=>({name:'Test meal',mealType:'lunch',...nutrients,dateKey:'2026-12-12',createdAt:serverTimestamp()});
const profile=(uid)=>({uid,name:uid,email:uid+'@example.test',sex:'male',birthDate:'2000-01-01',heightCm:175,weightKg:70,bodyFatMeasuredPercent:null,
  goal:'maintain',activityFactor:1.55,dailyBudgetVnd:70000,allergyStatus:'none',avoidedFoods:[],setupComplete:false,createdAt:serverTimestamp(),updatedAt:serverTimestamp()});
before(async()=>{
  if(!process.env.FIRESTORE_EMULATOR_HOST)throw new Error('Run npm run test:rules with the local emulator.');
  const [host,port]=process.env.FIRESTORE_EMULATOR_HOST.split(':');
  env=await initializeTestEnvironment({projectId:'demo-ecofit',firestore:{host,port:Number(port),rules:fs.readFileSync(path.join(__dirname,'../firestore.rules'),'utf8')}});
  await env.clearFirestore();
  alice=env.authenticatedContext('alice',{email:'alice@example.test',email_verified:true}).firestore();
  bob=env.authenticatedContext('bob',{email:'bob@example.test',email_verified:true}).firestore();
  unverified=env.authenticatedContext('alice',{email:'alice@example.test',email_verified:false}).firestore();
});
after(async()=>{if(env)await env.cleanup();});
it('profile create/read is owner-only and verified',async()=>{
  await assertSucceeds(setDoc(doc(alice,'users/alice'),profile('alice')));
  await assertSucceeds(getDoc(doc(alice,'users/alice')));
  await assertFails(getDoc(doc(bob,'users/alice')));
  await assertFails(getDoc(doc(unverified,'users/alice')));
  await assertFails(getDoc(doc(env.unauthenticatedContext().firestore(),'users/alice')));
});
it('incomplete profiles cannot claim setup complete',async()=>{
  await assertFails(updateDoc(doc(alice,'users/alice'),{dailyBudgetVnd:null,setupComplete:true,updatedAt:serverTimestamp()}));
  await assertSucceeds(updateDoc(doc(alice,'users/alice'),{setupComplete:true,updatedAt:serverTimestamp()}));
});
it('conflicting allergy selections and immutable identity changes are rejected',async()=>{
  await assertFails(updateDoc(doc(alice,'users/alice'),{avoidedFoods:['peanut'],allergyStatus:'none',updatedAt:serverTimestamp()}));
  await assertFails(updateDoc(doc(alice,'users/alice'),{uid:'bob',updatedAt:serverTimestamp()}));
  await assertFails(updateDoc(doc(alice,'users/alice'),{dailyBudgetVnd:-1,updatedAt:serverTimestamp()}));
});
it('meal service create/update uses actual Rules and keeps the historical date',async()=>{
  const service=load('src/services/nutritionService.ts',{'./auth':{auth:{currentUser:{uid:'alice',emailVerified:true}}},'./firebase':{db:alice}});
  await assertSucceeds(setDoc(doc(alice,'users/alice/meal_logs/edit'),meal()));
  const before=(await getDoc(doc(alice,'users/alice/meal_logs/edit'))).data();
  await assertSucceeds(service.updateMeal('edit',{name:'Edited',mealType:'dinner',...food.calculatePortion(nutrients,150),quantityGrams:150}));
  const saved=(await getDoc(doc(alice,'users/alice/meal_logs/edit'))).data();
  assert.equal(saved.dateKey,'2026-12-12');assert.equal(saved.createdAt.toMillis(),before.createdAt.toMillis());assert.equal(saved.calories,300);
  await assertFails(updateDoc(doc(bob,'users/alice/meal_logs/edit'),{name:'Stolen',updatedAt:serverTimestamp()}));
  await assertFails(deleteDoc(doc(bob,'users/alice/meal_logs/edit')));
  await assertFails(updateDoc(doc(unverified,'users/alice/meal_logs/edit'),{name:'No',updatedAt:serverTimestamp()}));
});
it('meal updates cannot change date or creation timestamp, inject fields or negative nutrients',async()=>{
  const ref=doc(alice,'users/alice/meal_logs/edit');
  for(const patch of [{dateKey:'2026-12-13'},{createdAt:Timestamp.fromMillis(1)},{calories:-1},{extra:true},{name:'   '},{quantityGrams:0}])await assertFails(updateDoc(ref,{...patch,updatedAt:serverTimestamp()}));
});
it('catalog portion snapshots validate server-side and reject tampered totals',async()=>{
  const f=catalog[1];const ref=doc(alice,'users/alice/meal_logs/portion');
  const input={...meal(),...food.calculatePortion(f.per100g,158),quantityGrams:158,basis:{foodId:f.id,state:f.state,source:f.source,per100g:f.per100g}};
  await assertSucceeds(setDoc(ref,input));
  await assertFails(updateDoc(ref,{calories:1,updatedAt:serverTimestamp()}));
  const totals=await getDocs(query(collection(alice,'users/alice/meal_logs'),where('dateKey','==','2026-12-12')));
  assert.equal(totals.size,2);
});
it('profile and daily measurements commit atomically; same-day edit keeps one record',async()=>{
  const service=load('src/services/authService.ts',{'./auth':{auth:{currentUser:{uid:'alice',emailVerified:true}}},'./firebase':{db:alice},'firebase/auth':{}});
  await assertSucceeds(service.saveHealthProfile('alice',{weightKg:69.5}));
  await assertSucceeds(service.saveHealthProfile('alice',{weightKg:69.2}));
  const rows=await getDocs(collection(alice,'users/alice/measurements'));
  assert.equal(rows.size,1);assert.equal(rows.docs[0].data().weightKg,69.2);
  assert.equal((await getDoc(doc(alice,'users/alice'))).data().weightKg,69.2);
  await assertFails(getDocs(collection(bob,'users/alice/measurements')));
  await assertFails(getDocs(collection(unverified,'users/alice/measurements')));
});
it('measurements cannot contradict the associated profile',async()=>{
  await assertFails(setDoc(doc(alice,'users/alice/measurements/2026-12-11'),{dateKey:'2026-12-11',weightKg:99,heightCm:175,bodyFatMeasuredPercent:null,createdAt:serverTimestamp(),updatedAt:serverTimestamp()}));
});
it('water journals remain owner-only with valid amounts',async()=>{
  const ref=doc(alice,'users/alice/water_logs/water1');
  await assertSucceeds(setDoc(ref,{amountMl:250,dateKey:'2026-12-13',createdAt:serverTimestamp()}));
  await assertFails(getDoc(doc(bob,'users/alice/water_logs/water1')));
  await assertFails(updateDoc(ref,{amountMl:500}));
});
it('goal, budget and allergy settings round-trip through the real profile service',async()=>{
  const service=load('src/services/authService.ts',{'./auth':{auth:{currentUser:{uid:'alice',emailVerified:true}}},'./firebase':{db:alice},'firebase/auth':{}});
  await assertSucceeds(service.saveHealthProfile('alice',{goal:'gain_weight',dailyBudgetVnd:50000,allergyStatus:'avoid',avoidedFoods:['milk']}));
  const restored=await service.getUserProfile('alice');
  assert.equal(restored.goal,'gain_weight');assert.equal(restored.dailyBudgetVnd,50000);
  assert.deepEqual(restored.avoidedFoods,['milk']);assert.equal(restored.allergyStatus,'avoid');assert.equal(restored.setupComplete,true);
});
it('measured body fat can be cleared without leaving a stale history value',async()=>{
  const service=load('src/services/authService.ts',{'./auth':{auth:{currentUser:{uid:'alice',emailVerified:true}}},'./firebase':{db:alice},'firebase/auth':{}});
  await assertSucceeds(service.saveHealthProfile('alice',{bodyFatMeasuredPercent:20}));
  await assertSucceeds(service.saveHealthProfile('alice',{bodyFatMeasuredPercent:null}));
  const rows=await getDocs(collection(alice,'users/alice/measurements'));
  assert.equal(rows.size,1);assert.equal(rows.docs[0].data().bodyFatMeasuredPercent,null);
  assert.equal((await service.getUserProfile('alice')).bodyFatMeasuredPercent,null);
});

it('verified users can only read the shared Da Nang record',async()=>{
  const ref=db=>doc(db,'food_catalog/da-nang');
  await assertSucceeds(getDoc(ref(alice)));
  await assertFails(getDoc(ref(unverified)));
  await assertFails(getDoc(doc(alice,'food_catalog/other')));
  await assertFails(getDocs(collection(alice,'food_catalog')));
  await assertFails(setDoc(ref(alice),{version:999}));
  await assertFails(deleteDoc(ref(alice)));
});
it('budget meals and ingredients pass the merged Rules for every catalog state',async()=>{
  const local=require('../src/data/foods.json');
  const {journalFood}=load('src/services/foodCatalog.ts');
  const service=load('src/services/nutritionService.ts',{'./auth':{auth:{currentUser:{uid:'alice',emailVerified:true}}},'./firebase':{db:alice}});
  for(const state of new Set(local.foods.map(f=>f.state))){
    const f=journalFood(local,local.foods.find(f=>f.state===state));
    const quantityGrams=(f.servingGrams??100)*1.5;
    const basis={foodId:f.id,state,source:f.source,per100g:f.per100g,...(f.servingGrams?{servingGrams:f.servingGrams}:{})};
    const input={name:f.name,mealType:'dinner',quantityGrams,basis,...food.calculatePortion(f.per100g,quantityGrams)};
    const id=await service.addMeal(input,'alice');
    const ref=doc(alice,'users/alice/meal_logs/'+id);
    await service.updateMeal(id,{...input,quantityGrams:125,...food.calculatePortion(f.per100g,125)},'alice');
    const saved=(await getDoc(ref)).data();
    assert.deepEqual(saved.basis,basis);
    assert.equal(saved.quantityGrams,125);
    await assertFails(updateDoc(ref,{'basis.servingGrams':0,updatedAt:serverTimestamp()}));
    await service.deleteMeal(id);
  }
});

it('preserves the live six-ingredient format and protects it from single-food edits',async()=>{
  const uid='alice',ref=doc(alice,'users/alice/meal_logs/multi');
  const f=catalog[1];
  const part={name:f.name,quantityGrams:50,basis:{foodId:f.id,state:f.state,source:f.source,per100g:f.per100g}};
  const items=Array(6).fill(part);
  await assertSucceeds(setDoc(ref,{name:'Mixed',mealType:'lunch',items,createdAt:serverTimestamp(),dateKey:'2026-12-14'}));
  await assertFails(updateDoc(ref,{items:[...items,part],updatedAt:serverTimestamp()}));
  await assertFails(getDoc(doc(bob,ref.path)));
  const journal=load('src/services/nutritionService.ts',{'./auth':{auth:{currentUser:{uid,emailVerified:true}}},'./firebase':{db:alice}});
  const row=await new Promise((resolve,reject)=>{
    const stop=journal.subscribeMeals(uid,'2026-12-14',rows=>{stop();resolve(rows.find(m=>m.id==='multi'));},reject);
  });
  assert.equal(row.calories,390);
  await assert.rejects(journal.updateMeal('multi',meal(),uid),/nhiều nguyên liệu/);
  assert.equal((await getDoc(ref)).data().items.length,6);
});

it('six prepared dishes with saved serving definitions can be created and edited as one meal',async()=>{
  const source=require('../src/data/foods.json');const {journalFood}=load('src/services/foodCatalog.ts');
  const f=journalFood(source,source.foods.find(f=>f.id==='com-trung'));
  const basis={foodId:f.id,state:f.state,source:f.source,per100g:f.per100g,servingGrams:f.servingGrams};
  const items=Array.from({length:6},()=>({name:f.name,quantityGrams:50,basis}));
  const service=load('src/services/nutritionService.ts',{'./auth':{auth:{currentUser:{uid:'alice',emailVerified:true}}},'./firebase':{db:alice}});
  const id=await service.addMeal(food.buildMeal('Six dishes','lunch',items),'alice');
  const ref=doc(alice,'users/alice/meal_logs',id);const original=(await getDoc(ref)).data();
  assert.equal(original.calories,undefined);assert.equal(original.items.length,6);
  const restored=service.mealEntryFromData(id,original);assert.ok(Math.abs(restored.calories-f.per100g.calories*3)<0.0001);
  await service.updateMeal(id,food.buildMeal('Edited dishes','lunch',items.slice(0,2)),'alice');
  const edited=(await getDoc(ref)).data();assert.equal(edited.items.length,2);assert.equal(edited.dateKey,original.dateKey);
  await assertFails(updateDoc(ref,{'calories':1,updatedAt:serverTimestamp()}));
  await assertFails(updateDoc(ref,{items:Array(7).fill(items[0]),updatedAt:serverTimestamp()}));
  await assertFails(updateDoc(ref,{items:[{...items[0],basis:{...basis,servingGrams:0}}],updatedAt:serverTimestamp()}));
  await service.deleteMeal(id);
});
