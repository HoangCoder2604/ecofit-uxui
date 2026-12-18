const {test}=require('node:test'),assert=require('node:assert/strict'),{randomUUID}=require('node:crypto');
const {initializeApp,deleteApp}=require('firebase/app'),sdk=require('firebase/firestore'),load=require('./load-typescript.cjs');
const emulator=process.env.ECOFIT_TEST_EMULATOR==='1';
async function context(t){
 const app=initializeApp({projectId:'demo-ecofit'},randomUUID());t.after(()=>deleteApp(app));const db=sdk.getFirestore(app),uid='organize-'+randomUUID();
 const [host,port]=process.env.FIRESTORE_EMULATOR_HOST.split(':');sdk.connectFirestoreEmulator(db,host,Number(port),{mockUserToken:{sub:uid,email_verified:true}});
 const auth={currentUser:{uid,emailVerified:true}},journal=load('src/services/nutritionService.ts',{'./auth':{auth},'./firebase':{db}}),model=load('src/services/diaryOrganization.ts');
 const calc=load('src/services/foodCalculations.ts'),food=load('src/services/foodCatalog.ts').FOOD_CATALOG[1],dates=load('src/services/vietnamDate.ts');
 const today=journal.localDateKey(),day=dates.shiftVietnamDateKey(today,-1),future=dates.shiftVietnamDateKey(today,1);
 const basis={foodId:food.id,state:food.state,per100g:food.per100g,source:food.source};
 const items=[{name:'Cơm 100g',quantityGrams:100,basis},{name:'Cơm 50g',quantityGrams:50,basis},{name:'Cơm 70g',quantityGrams:70,basis}];
 const first=sdk.doc(db,'users',uid,'meal_logs','multi'),second=sdk.doc(db,'users',uid,'meal_logs','manual');
 await sdk.setDoc(first,{name:'Bữa gốc',mealType:'breakfast',items,dateKey:day,createdAt:sdk.serverTimestamp()});
 await sdk.setDoc(second,{name:'Sữa nhập nhãn',mealType:'lunch',calories:100,carbsGrams:10,proteinGrams:5,fatGrams:4,dateKey:day,createdAt:sdk.serverTimestamp()});
 const list=async()=> (await sdk.getDocsFromServer(sdk.query(sdk.collection(db,'users',uid,'meal_logs'),sdk.where('dateKey','==',day)))).docs.map(d=>journal.mealEntryFromData(d.id,d.data()));
 return{app,db,uid,auth,journal,model,calc,dates,today,day,future,first,second,list};
}
test('Organization integration: split one food, delete one, retain all others/macros/date, persist order, retry without duplicates',
 {skip:!emulator,timeout:60000},async t=>{
 const c=await context(t),base=await c.list(),oldTime=base.find(e=>e.id==='multi').createdAt;
 let draft=c.model.initialOrganization(base,c.day);draft=c.model.moveOrganizedFood(draft,'multi:0','lunch','manual');draft=draft.filter(r=>r.key!=='multi:1');
 await c.journal.saveDiaryOrganization(c.day,c.uid,base,draft,'integration_op1');
 let saved=await c.list();assert.equal(saved.length,3);assert.ok(saved.every(e=>e.dateKey===c.day&&Number.isInteger(e.sortOrder)));
 const grouped=load('src/services/mealDiaryModel.ts').groupMealDiary(saved,c.day);
 assert.deepEqual(grouped[0].rows.map(r=>r.name),['Cơm 70g']);assert.deepEqual(grouped[1].rows.map(r=>r.name),['Cơm 100g','Sữa nhập nhãn']);
 assert.ok(Math.abs(c.journal.mealTotals(saved).calories-(c.journal.mealTotals(base).calories-65))<1e-8);
 assert.equal(saved.find(e=>e.id==='multi').createdAt.isEqual(oldTime),true);
 await c.journal.saveDiaryOrganization(c.day,c.uid,base,draft,'integration_op1');assert.equal((await c.list()).length,3);
 const reused=saved.find(e=>e.id==='multi');await c.journal.updateMeal(reused.id,{...reused,name:'Cơm đổi tên'},c.uid);assert.equal((await c.list()).find(e=>e.id===reused.id).sortOrder,reused.sortOrder);
 saved=await c.list();await c.journal.copyMealDay(c.day,c.future,c.uid,'copy_order_1',saved);
 const copied=(await sdk.getDocsFromServer(sdk.query(sdk.collection(c.db,'users',c.uid,'meal_logs'),sdk.where('dateKey','==',c.future)))).docs.map(d=>c.journal.mealEntryFromData(d.id,d.data()));
 assert.deepEqual(load('src/services/mealDiaryModel.ts').groupMealDiary(copied,c.future)[1].rows.map(r=>r.name),['Cơm 100g','Sữa nhập nhãn']);
});
test('Organization integration rejects a stale day, tampered food list or changed account without partial changes',
 {skip:!emulator,timeout:60000},async t=>{
 const c=await context(t),base=await c.list(),draft=c.model.initialOrganization(base,c.day).filter(r=>r.key!=='multi:0');
 await sdk.updateDoc(c.second,{name:'Đã đổi từ thiết bị khác',updatedAt:sdk.serverTimestamp()});
 await assert.rejects(c.journal.saveDiaryOrganization(c.day,c.uid,base,draft,'integration_op2'),/đã thay đổi/);
 let saved=await c.list();assert.equal(saved.length,2);assert.equal(saved.find(e=>e.id==='multi').items.length,3);
 await assert.rejects(c.journal.saveDiaryOrganization(c.day,c.uid,saved,[{key:'forged',mealType:'dinner'}],'integration_op3'),/không hợp lệ/);
 c.auth.currentUser={uid:'other',emailVerified:true};await assert.rejects(c.journal.saveDiaryOrganization(c.day,c.uid,saved,draft,'integration_op4'),/Phiên/);
 assert.equal((await c.list()).length,2);
});
test('Rules allow validated sortOrder but reject negative, fractional, oversized and string values',
 {skip:!emulator,timeout:60000},async t=>{
 const c=await context(t);await sdk.updateDoc(c.second,{sortOrder:3,updatedAt:sdk.serverTimestamp()});
 for(const order of [-1,.5,10001,'3'])await assert.rejects(sdk.updateDoc(c.second,{sortOrder:order,updatedAt:sdk.serverTimestamp()}),e=>e.code==='permission-denied');
 assert.equal((await sdk.getDocFromServer(c.second)).data().sortOrder,3);
});
