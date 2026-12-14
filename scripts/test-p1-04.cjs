// Run against the local Firestore emulator with the proposed meal update rules.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const load=require('./load-typescript.cjs');
const {initializeApp,deleteApp} = require('firebase/app');
const store = require('firebase/firestore');
const {randomUUID} = require('node:crypto');
const uid = randomUUID();
const auth = {currentUser:{uid,emailVerified:true}};
const base = {name:'Bún',mealType:'lunch',calories:320,proteinGrams:15,carbsGrams:45,fatGrams:9};
function journal(db) {
  return load('src/services/nutritionService.ts',{'./firebase':{db},'./auth':{auth},'firebase/firestore':store});
}

test('reject invalid updates before Firestore', async () => {
  const api = journal(null);
  for(const change of [{name:' '},{name:'a'.repeat(121)},{mealType:'other'},{calories:NaN},
    {proteinGrams:-1},{fatGrams:Infinity},{carbsGrams:1501},{quantityGrams:10001}]) {
    await assert.rejects(api.updateMeal('meal',{...base,...change},uid),/không hợp lệ|Tên món|Lượng ăn tối đa/);
  }
  await assert.rejects(api.updateMeal('a/b/c',base,uid),/Mã bản ghi/);
  await assert.rejects(api.updateMeal('meal',base,'other'),/Phiên/);
});

test('meal journal CRUD, daily totals and Rules', {skip:process.env.ECOFIT_TEST_EMULATOR !== '1',timeout:30000}, async t=>{
  store.setLogLevel('silent');
  function client(sub,verified) {
    const app = initializeApp({projectId:'demo-ecofit'},randomUUID());
    const db = store.getFirestore(app);
    store.connectFirestoreEmulator(db,'127.0.0.1',Number(process.env.FIRESTORE_EMULATOR_HOST?.split(':')[1]||18187),{mockUserToken:{sub,email_verified:verified}});
    t.after(()=>deleteApp(app));
    return db;
  }
  const db = client(uid,true);
  const api = journal(db);
  const id = await api.addMeal({...base,quantityGrams:180});
  const ref = other=>store.doc(other,'users',uid,'meal_logs',id);
  const before = (await store.getDoc(ref(db))).data();
  // A subscription can emit its cached snapshot before the committed transaction arrives.
  const rows = (expected) => new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>{stop();reject(Error('Listener did not reach '+expected));},5000);
    const stop = api.subscribeMeals(uid,before.dateKey,items=>{
      if(api.mealTotals(items).calories===expected){clearTimeout(timer);stop();resolve(items);}
    },err=>{clearTimeout(timer);stop();reject(err);});
  });
  assert.equal(api.mealTotals(await rows(320)).calories,320);
  await api.updateMeal(id,{...base,quantityGrams:before.quantityGrams,name:'  Phở ',calories:410,dateKey:'1999-01-01',createdAt:0},uid);
  const committed=(await store.getDocFromServer(ref(db))).data();
  assert.equal(committed.name,'Phở');
  assert.equal(committed.calories,410);
  const [item] = await rows(410);
  assert.equal(item.name,'Phở');
  assert.equal(item.quantityGrams,180);
  assert.equal(item.dateKey,before.dateKey);
  assert.ok(item.createdAt.isEqual(before.createdAt));
  assert.equal(api.mealTotals([item]).calories,410);
  for(const [clientDb,patch] of [[client('other',true),base],[client(uid,false),base],
    [db,{createdAt:store.serverTimestamp()}],[db,{dateKey:'1999-01-01'}],[db,{calories:-1}],[db,{extra:1}]]) {
    await assert.rejects(store.updateDoc(ref(clientDb),{...patch,updatedAt:store.serverTimestamp()}),{code:'permission-denied'});
  }
  await api.deleteMeal(id);
  assert.equal(api.mealTotals(await rows(0)).count,0);
});
