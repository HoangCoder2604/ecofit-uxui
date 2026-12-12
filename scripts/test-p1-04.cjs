// Run against the local Firestore emulator with the proposed meal update rules.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
const vm = require('node:vm');
const {initializeApp,deleteApp} = require('firebase/app');
const store = require('firebase/firestore');
const {randomUUID} = require('node:crypto');
const uid = randomUUID();
const auth = {currentUser:{uid,emailVerified:true}};
const service = ts.transpile(fs.readFileSync('src/services/nutritionService.ts','utf8'),
  {module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022});
const base = {name:'Bún',mealType:'lunch',calories:320,proteinGrams:15,carbsGrams:45,fatGrams:9};
function journal(db) {
  const modules = {'./firebase':{db},'./auth':{auth},'firebase/firestore':store,
    './vietnamDate':require('../src/services/vietnamDate.ts')};
  const exports = {};
  vm.compileFunction(service,['exports','require'])(exports,key=>modules[key]);
  return exports;
}

test('reject invalid updates before Firestore', async () => {
  const api = journal(null);
  for(const change of [{name:' '},{name:'a'.repeat(121)},{mealType:'other'},{calories:NaN},
    {proteinGrams:-1},{fatGrams:Infinity},{carbsGrams:1501},{quantityGrams:10001}]) {
    await assert.rejects(api.updateMeal(uid,'meal',{...base,...change}),/không hợp lệ|Tên món/);
  }
  await assert.rejects(api.updateMeal(uid,'a/b/c',base),/Mã món/);
  await assert.rejects(api.updateMeal('other','meal',base),/Phiên/);
});

test('meal journal CRUD, daily totals and Rules', {skip:process.env.ECOFIT_TEST_EMULATOR !== '1',timeout:30000}, async t=>{
  store.setLogLevel('silent');
  function client(sub,verified) {
    const app = initializeApp({projectId:'demo-ecofit'},randomUUID());
    const db = store.getFirestore(app);
    store.connectFirestoreEmulator(db,'127.0.0.1',18187,{mockUserToken:{sub,email_verified:verified}});
    t.after(()=>deleteApp(app));
    return db;
  }
  const db = client(uid,true);
  const api = journal(db);
  const id = await api.addMeal({...base,quantityGrams:180});
  const ref = other=>store.doc(other,'users',uid,'meal_logs',id);
  const before = (await store.getDoc(ref(db))).data();
  const rows = () => new Promise((resolve,reject)=>{
    const stop = api.subscribeMeals(uid,before.dateKey,items=>{stop();resolve(items)},reject);
  });
  assert.equal(api.mealTotals(await rows()).calories,320);
  await api.updateMeal(uid,id,{...base,name:'  Phở ',calories:410,dateKey:'1999-01-01',createdAt:0});
  const [item] = await rows();
  assert.equal(item.name,'Phở');
  assert.equal(item.quantityGrams,180);
  assert.equal(item.dateKey,before.dateKey);
  assert.ok(item.createdAt.isEqual(before.createdAt));
  assert.equal(api.mealTotals([item]).calories,410);
  for(const [clientDb,patch] of [[client('other',true),base],[client(uid,false),base],
    [db,{createdAt:store.serverTimestamp()}],[db,{dateKey:'1999-01-01'}],[db,{calories:-1}],[db,{extra:1}]]) {
    await assert.rejects(store.updateDoc(ref(clientDb),patch),{code:'permission-denied'});
  }
  await api.deleteMeal(id);
  assert.equal(api.mealTotals(await rows()).count,0);
});
