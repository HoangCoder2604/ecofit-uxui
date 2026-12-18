const {test}=require('node:test'),assert=require('node:assert/strict'),{randomUUID}=require('node:crypto');
const {initializeApp,deleteApp}=require('firebase/app'),sdk=require('firebase/firestore'),load=require('./load-typescript.cjs');
test('Firestore diary: future add and append-copy retain destination, retry once, preserve date on edit and isolate today totals',
 {skip:process.env.ECOFIT_TEST_EMULATOR!=='1',timeout:30000},async t=>{
 const app=initializeApp({projectId:'demo-ecofit'},randomUUID());t.after(()=>deleteApp(app));const db=sdk.getFirestore(app),uid='diary-'+randomUUID();
 const [host,port]=process.env.FIRESTORE_EMULATOR_HOST.split(':');sdk.connectFirestoreEmulator(db,host,Number(port),{mockUserToken:{sub:uid,email_verified:true}});
 const journal=load('src/services/nutritionService.ts',{'./auth':{auth:{currentUser:{uid,emailVerified:true}}},'./firebase':{db}});
 const {shiftVietnamDateKey}=load('src/services/vietnamDate.ts'),model=load('src/services/mealDiaryModel.ts');
 const today=journal.localDateKey(),future=shiftVietnamDateKey(today,1),past=shiftVietnamDateKey(today,-1);
 const input={name:'Bữa thử',mealType:'breakfast',calories:200,carbsGrams:25,proteinGrams:10,fatGrams:6};
 const sourceId=await journal.addMeal(input,uid),targetId=await journal.addMeal({...input,name:'Có sẵn',mealType:'dinner'},uid,future);
 const list=async()=> (await sdk.getDocsFromServer(sdk.collection(db,'users',uid,'meal_logs'))).docs.map(d=>journal.mealEntryFromData(d.id,d.data()));
 let rows=await list(),source=rows.filter(r=>r.dateKey===today);
 assert.deepEqual(await journal.copyMealDay(today,future,uid,'integration_op',source),{count:1,created:1});
 assert.deepEqual(await journal.copyMealDay(today,future,uid,'integration_op',source),{count:1,created:0});
 rows=await list();assert.equal(rows.length,3);assert.equal(rows.find(r=>r.id===targetId).name,'Có sẵn');
 assert.equal(model.diaryTotals(model.groupMealDiary(rows,today)).calories,200);assert.equal(model.diaryTotals(model.groupMealDiary(rows,future)).calories,400);
 await assert.rejects(journal.addMeal(input,uid,past),/ngày đã qua/);
 await journal.updateMeal(targetId,{...input,name:'Đã sửa',mealType:'dinner'},uid);assert.equal((await list()).find(r=>r.id===targetId).dateKey,future);
 await journal.deleteMeal(sourceId,uid);assert.equal((await list()).length,2);
});
