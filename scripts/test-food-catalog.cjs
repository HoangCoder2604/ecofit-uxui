const {test}=require('node:test');
const assert=require('node:assert/strict');
const seed=require('../src/data/foods.json');
const api=require('../src/services/foodCatalog.ts');
const {isCatalog,portion,searchFoods,refreshCatalog}=api;
const {initializeApp,deleteApp}=require('firebase/app');
const sdk=require('firebase/firestore');
const fs=require('node:fs');
const ts=require('typescript');
function cache(){
  const data=new Map();
  return {getItem:async k=>data.get(k),setItem:async(k,v)=>data.set(k,v)};
}
test('200 unique foods, 30 derived portions, 33 local references',()=>{
  assert.ok(isCatalog(seed));
  assert.equal(seed.foods.length,200);
  assert.equal(seed.foods.filter(f=>f.parts).length,30);
  assert.equal(seed.foods.filter(f=>f.price).length,33);
  assert.equal(searchFoods(seed,'uc ga nuong')[0].id,'05064');
  assert.equal(searchFoods(seed,'mi quang').length,5);
  assert.ok(searchFoods(seed,'dau hu').length);
});
test('raw and cooked are separate, 150 g cooked rice and half portion',()=>{
  const rice=seed.foods.find(f=>f.id==='20445');
  assert.equal(portion(rice,150).calories,195);
  assert.notEqual(rice.calories,seed.foods.find(f=>f.id==='20444').calories);
  const dish=seed.foods.find(f=>f.id==='com-trung');
  assert.equal(portion(dish,dish.grams/2).calories,Math.round(dish.calories*50)/100);
  for(const g of [0,-1,NaN,Infinity,10001]) assert.throws(()=>portion(rice,g));
});
test('reject duplicate ids, bad prices, unknown ingredients and inconsistent calories',()=>{
  for(const change of [c=>c.foods.push(c.foods[0]),c=>c.foods.find(f=>f.price).price.vnd=0,
    c=>c.foods.at(-1).parts[0].id='?',c=>c.foods.at(-1).calories++,
    c=>c.foods[0].grams=0,c=>c.foods[0].fatGrams=NaN,c=>c.region='other']){
    const data=structuredClone(seed);change(data);assert.equal(isCatalog(data),false);
  }
});
test('corrupt cache, offline, invalid snapshot and rollback keep last valid version',async()=>{
  const store=cache(),k='catalog';
  let active;
  const load=cb=>refreshCatalog(seed,store,k,c=>active=c,cb);
  await store.setItem(k,'bad json');
  await load();assert.equal(active,seed);
  assert.equal(await load(async()=>({...seed,version:2})),'updated');
  assert.equal(await load(async()=>{throw Error()}),'offline');
  assert.equal(active.version,2);
  assert.equal(await load(async()=>null),'invalid');
  assert.equal(await load(async()=>seed),'unchanged');
  assert.equal(active.version,2);
});

test('Firestore emulator: verified get only, update cache and never write from client',
  {skip:process.env.ECOFIT_CATALOG_TEST!=='1',timeout:30000},async t=>{
  const projectId='demo-ecofit-catalog';
  function client(name,verified){
    const app=initializeApp({projectId},name);
    const db=sdk.getFirestore(app);
    sdk.connectFirestoreEmulator(db,'127.0.0.1',18190,verified===undefined?{}:
      {mockUserToken:{sub:name,email_verified:verified}});
    t.after(()=>deleteApp(app));
    return db;
  }
  sdk.setLogLevel('silent');
  // The emulator's owner fixture seeds a test-only document via its loopback REST API.
  function encode(v){
    if(v===null)return {nullValue:null};
    if(typeof v==='number')return {doubleValue:v};
    if(typeof v==='string')return {stringValue:v};
    if(Array.isArray(v))return {arrayValue:{values:v.map(encode)}};
    return {mapValue:{fields:Object.fromEntries(Object.entries(v).map(([k,x])=>[k,encode(x)]))}};
  }
  const result=await fetch('http://127.0.0.1:18190/v1/projects/demo-ecofit-catalog/databases/(default)/documents/food_catalog/da-nang',
    {method:'PATCH',headers:{Authorization:'Bearer owner','Content-Type':'application/json'},
    body:JSON.stringify(encode({...seed,version:2}).mapValue)});
  assert.equal(result.status,200);
  const db=client('verified',true);
  const ref=db=>sdk.doc(db,'food_catalog','da-nang');
  const modules={'firebase/firestore':sdk,'@react-native-async-storage/async-storage':cache(),
    '../data/foods.json':seed,'./foodCatalog':api};
  const js=ts.transpile(fs.readFileSync('src/services/catalogStore.ts','utf8'),
    {module:ts.ModuleKind.CommonJS,esModuleInterop:true,target:ts.ScriptTarget.ES2022});
  const store={};
  require('node:vm').compileFunction(js,['exports','require'])(store,key=>modules[key]);
  const versions=[];
  assert.equal(await store.loadCatalog(c=>versions.push(c.version),db),'updated');
  assert.deepEqual(versions,[1,2]);
  assert.throws(()=>store.loadCatalog(()=>{},{app:{options:{projectId:'real'}}}));
  await store.loadCatalog(c=>versions.push(c.version));
  assert.equal(versions.at(-1),1);
  for(const other of [client('guest'),client('pending',false)])
    await assert.rejects(sdk.getDocFromServer(ref(other)),{code:'permission-denied'});
  await assert.rejects(sdk.getDocs(sdk.collection(db,'food_catalog')),{code:'permission-denied'});
  await assert.rejects(sdk.updateDoc(ref(db),{version:3}),{code:'permission-denied'});
});
