const {test}=require('node:test');
const assert=require('node:assert/strict');
const seed=require('../src/data/foods.json');
const nextVersion=seed.version+1;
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
test('351 unique foods, 148 derived portions, 181 listings and 170 estimates',()=>{
  assert.ok(isCatalog(seed));
  assert.equal(seed.foods.length,351);
  assert.equal(seed.foods.filter(f=>f.parts).length,148);
  assert.equal(seed.foods.filter(f=>f.price && !f.price.kind).length,181);
  assert.equal(seed.foods.filter(f=>f.price?.kind==='estimate').length,170);
  assert.equal(searchFoods(seed,'uc ga nuong')[0].id,'05064');
  assert.equal(searchFoods(seed,'mi quang').length,6);
  assert.ok(searchFoods(seed,'dau hu').length);
});
test('student catalog covers 351 distinct foods with traceable additions and no repeated recipes',()=>{
  const all=seed.foods;
  assert.deepEqual(['ingredient','main','side','drink'].map(role=>all.filter(f=>f.role===role).length),[203,103,25,20]);
  assert.equal(new Set(all.map(f=>f.name.trim().toLowerCase())).size,all.length);
  const recipes=all.filter(f=>f.parts);
  const signature=f=>f.parts.map(p=>p.id+':'+p.grams).sort().join('|');
  assert.equal(new Set(recipes.map(signature)).size,recipes.length);
  const added=all.filter(f=>f.evidence.nutritionCheckedAt==='2026-12-14');
  assert.equal(added.length,119);
  assert.equal(added.filter(f=>f.evidence.price==='listing').length,34);
  for(const f of added){
    assert.equal(f.allergenStatus,'unverified');
    if(!f.parts){
      assert.ok(added.some(r=>r.parts?.some(p=>p.id===f.id)),f.name);
    } else {
      assert.ok(f.parts.length<=6,f.name);
      if(f.evidence.price==='listing'){
        if(f.price.seller==='anhquan'){
          assert.equal(seed.sources.anhquan,'https://anhquanbakery.com/banh-mi-cha-bong-dam-bong');
          assert.equal(f.price.vnd,13000);
        }else{
          assert.ok(seed.sources[f.price.seller].startsWith('https://gapmon.com/'));
          assert.equal(f.price.observed,f.price.collectedAt);
        }
      }else assert.equal(f.evidence.price,'recipeCost');
    }
  }
});
test('student lookup finds accents, retains allergen warnings and respects serving prices',()=>{
  const find=id=>seed.foods.find(f=>f.id===id);
  assert.ok(searchFoods(seed,'com suon non',{min:55000,max:55000}).some(f=>f.id==='com-suon-rim'));
  assert.equal(api.restrictionStatus(find('bm-chuoi'),['đậu phộng']),'excluded');
  assert.equal(api.restrictionStatus(find('nui-pho-mai'),['sữa']),'excluded');
  assert.equal(api.restrictionStatus(find('nui-pho-mai'),['lúa mì']),'excluded');
  assert.equal(api.restrictionStatus(find('com-ca-moi'),['cá']),'excluded');
  assert.equal(api.restrictionStatus(find('tra-da'),['sữa']),'unverified');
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
  assert.equal(await load(async()=>({...seed,version:nextVersion})),'updated');
  assert.equal(await load(async()=>{throw Error()}),'offline');
  assert.equal(active.version,nextVersion);
  assert.equal(await load(async()=>null),'invalid');
  assert.equal(await load(async()=>seed),'older');
  assert.equal(active.version,nextVersion);
});

test('a delayed remote snapshot cannot downgrade another reader and equal versions must agree',async()=>{
  const storage=cache(),key='shared';
  let release;
  const older=new Promise(resolve=>release=resolve);
  const slow=refreshCatalog(seed,storage,key,()=>{},()=>older);
  const newData={...seed,version:seed.version+2};
  assert.equal(await refreshCatalog(seed,storage,key,()=>{},async()=>newData),'updated');
  release({...seed,version:seed.version+1});
  assert.equal(await slow,'older');
  assert.deepEqual(JSON.parse(await storage.getItem(key)),newData);
  assert.equal(await refreshCatalog(seed,storage,key,()=>{},async()=>({...newData,foods:[...newData.foods].reverse()})),'conflict');
  const reordered=Object.fromEntries(Object.entries(newData).reverse());
  assert.equal(await refreshCatalog(seed,storage,key,()=>{},async()=>reordered),'unchanged');
  const broken={...cache(),setItem:async()=>{throw Error('disk full')}};
  assert.equal(await refreshCatalog(seed,broken,key,()=>{},async()=>newData),'cache-error');
});

test('Firestore emulator: verified get only, update cache and never write from client',
  {skip:process.env.ECOFIT_CATALOG_TEST!=='1',timeout:30000},async t=>{
  const port=Number(process.env.FIRESTORE_EMULATOR_HOST?.split(':')[1]||process.env.ECOFIT_CATALOG_PORT||18190);
  const projectId=process.env.FIRESTORE_EMULATOR_HOST?'demo-ecofit':'demo-ecofit-catalog';
  function client(name,verified){
    const app=initializeApp({projectId},name);
    const db=sdk.getFirestore(app);
    sdk.connectFirestoreEmulator(db,'127.0.0.1',port,verified===undefined?{}:
      {mockUserToken:{sub:name,email_verified:verified}});
    t.after(()=>deleteApp(app));
    return db;
  }
  sdk.setLogLevel('silent');
  // The emulator's owner fixture seeds a test-only document via its loopback REST API.
  function encode(v){
    if(v===null)return {nullValue:null};
    if(typeof v==='boolean')return {booleanValue:v};
    if(typeof v==='number')return {doubleValue:v};
    if(typeof v==='string')return {stringValue:v};
    if(Array.isArray(v))return {arrayValue:{values:v.map(encode)}};
    return {mapValue:{fields:Object.fromEntries(Object.entries(v).map(([k,x])=>[k,encode(x)]))}};
  }
  const result=await fetch('http://127.0.0.1:'+port+'/v1/projects/'+projectId+'/databases/(default)/documents/food_catalog/da-nang',
    {method:'PATCH',headers:{Authorization:'Bearer owner','Content-Type':'application/json'},
    body:JSON.stringify(encode({...seed,version:nextVersion}).mapValue)});
  assert.equal(result.status,200);
  const db=client('verified',true);
  const ref=db=>sdk.doc(db,'food_catalog','da-nang');
  const auth={currentUser:{emailVerified:false}};
  const prod={app:{options:{projectId:'ecofit-4abc2'}}};
  const modules={'./firebase':{db:prod},'./auth':{auth},'firebase/firestore':{...sdk,doc:(client,...args)=>sdk.doc(client===prod?db:client,...args)},'@react-native-async-storage/async-storage':cache(),
    '../data/foods.json':seed,'./foodCatalog':api};
  const js=ts.transpile(fs.readFileSync('src/services/catalogStore.ts','utf8'),
    {module:ts.ModuleKind.CommonJS,esModuleInterop:true,target:ts.ScriptTarget.ES2022});
  const store={};
  require('node:vm').compileFunction(js,['exports','require'])(store,key=>modules[key]);
  const versions=[];
  assert.equal(await store.loadCatalog(c=>versions.push(c.version),db),'updated');
  const snapshot=await sdk.getDocFromServer(ref(db));
  assert.equal(snapshot.data().foods.find(f=>f.id==='09040').price.outOfStock,true);
  assert.deepEqual(versions,[seed.version,nextVersion]);
  assert.throws(()=>store.loadCatalog(()=>{},{app:{options:{projectId:'real'}}}));
  await store.loadCatalog(c=>versions.push(c.version));
  assert.equal(versions.at(-1),seed.version);
  auth.currentUser.emailVerified=true;
  assert.equal(await store.loadCatalog(c=>versions.push(c.version)),'updated');
  assert.equal(versions.at(-1),nextVersion);
  await sdk.disableNetwork(db);
  assert.equal(await store.loadCatalog(c=>versions.push(c.version)),'offline');
  assert.equal(versions.at(-1),nextVersion);
  await sdk.enableNetwork(db);
  for(const other of [client('guest'),client('pending',false)])
    await assert.rejects(sdk.getDocFromServer(ref(other)),{code:'permission-denied'});
  await assert.rejects(sdk.getDocs(sdk.collection(db,'food_catalog')),{code:'permission-denied'});
  await assert.rejects(sdk.updateDoc(ref(db),{version:4}),{code:'permission-denied'});
});

test('only whole main courses with dated or labelled prices pass a per-meal budget',()=>{
  for(const [cap,count] of [[20000,24],[25000,39],[30000,46]]){
    const matches=searchFoods(seed,'',cap);
    assert.equal(matches.length,count);
    assert.ok(matches.every((f,i)=>f.role==='main' && f.price.unit==='portion' &&
      f.price.vnd<=cap && (!i || matches[i-1].price.vnd<=f.price.vnd)));
  }
  assert.equal(searchFoods(seed,'',8499).length,0);
  assert.equal(searchFoods(seed,'mi quang',22000)[0].id,'mq-chay');
  for(const id of ['com-them','banh-beo','dau-xanh','11205']){
    assert.equal(api.isBudgetMeal(seed.foods.find(f=>f.id===id),30000),false);
  }
});
test('allergy and ingredient flags never treat missing evidence as safe',()=>{
  const find=id=>seed.foods.find(f=>f.id===id);
  assert.equal(api.restrictionStatus(find('mq-chay'),['đậu phộng']),'excluded');
  assert.equal(api.restrictionStatus(find('com-cuon'),['mè']),'excluded');
  assert.equal(api.restrictionStatus(find('ca-phe-sua'),['sữa']),'excluded');
  assert.equal(api.restrictionStatus(find('cuon-nho'),[],['10220']),'excluded');
  assert.equal(api.restrictionStatus(find('cuon-nho'),['sữa']),'unverified');
  assert.equal(api.restrictionStatus(find('cuon-nho'),[]),'unrestricted');
  assert.ok(seed.foods.every(f=>api.restrictionStatus(f,['đậu phộng'])!=='unrestricted'));
});
test('remote data must retain ingredient flags, known roles and uncertainty',()=>{
  for(const patch of [{allergens:[]},{role:'ingredient'},{role:'invalid'},{allergenStatus:'safe'}]){
    const next=structuredClone(seed);
    Object.assign(next.foods.find(f=>f.id==='mq-chay'),patch);
    assert.equal(isCatalog(next),false);
  }
});
