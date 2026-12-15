const {test}=require('node:test');const assert=require('node:assert/strict');const {randomUUID}=require('node:crypto');
const {initializeApp,deleteApp}=require('firebase/app');const store=require('firebase/firestore');
const load=require('./load-typescript.cjs');
test('integration: new profile -> saved goal -> multi-food journal -> restore -> edit/delete with Rules',
  {skip:process.env.ECOFIT_TEST_EMULATOR!=='1',timeout:30000},async t=>{
    const uid='flow-'+randomUUID(),email=uid+'@example.test';
    function client(){
      const app=initializeApp({projectId:'demo-ecofit'},randomUUID());const db=store.getFirestore(app);
      const [host,port]=process.env.FIRESTORE_EMULATOR_HOST.split(':');
      store.connectFirestoreEmulator(db,host,Number(port),{mockUserToken:{sub:uid,email,email_verified:true}});
      t.after(()=>deleteApp(app));return db;
    }
    const db=client();const auth={currentUser:{uid,email,emailVerified:true,displayName:'Flow test'}};
    function services(db){
      const overrides={'./auth':{auth},'./firebase':{db}};
      const profile=load('src/services/authService.ts',overrides);
      const meal=load('src/services/nutritionService.ts',overrides),water=load('src/services/waterService.ts',overrides);
      const journal=load('src/services/journalLoad.ts',{'./nutritionService':meal,'./waterService':water});
      return {profile,meal,water,journal};
    }
    const api=services(db);const health=load('src/services/healthCalculations.ts');
    await api.profile.ensureUserProfile(auth.currentUser);
    assert.equal((await api.profile.getUserProfile(uid)).setupComplete,false);
    await assert.rejects(api.profile.saveHealthProfile(uid,{setupComplete:true}));
    await api.profile.saveHealthProfile(uid,{sex:'male',birthDate:'2000-01-01',heightCm:175,weightKg:70,goal:'maintain',activityFactor:1.55,
      dailyBudgetVnd:70000,allergyStatus:'none',avoidedFoods:[],setupComplete:true});
    const maintained=await api.profile.getUserProfile(uid),before=health.calculateHealth(maintained);assert.equal(maintained.setupComplete,true);
    await api.profile.saveHealthProfile(uid,{goal:'lose_weight'});
    const selected=await api.profile.getUserProfile(uid),after=health.calculateHealth(selected);
    assert.equal(selected.goal,'lose_weight');assert.equal(after.bmrKcal,before.bmrKcal);assert.equal(after.tdeeKcal,before.tdeeKcal);assert.ok(after.targetKcal<before.targetKcal);
    const food=load('src/services/foodCalculations.ts'),catalog=load('src/services/foodCatalog.ts').FOOD_CATALOG;
    const items=catalog.map((f,i)=>({name:f.name,quantityGrams:100+i*50,basis:{foodId:f.id,state:f.state,source:f.source,per100g:f.per100g}}));
    const input=food.buildMeal('Flow meal','lunch',items);const id=await api.meal.addMeal(input,uid);await api.water.addWater(250);
    const stored=(await store.getDocFromServer(store.doc(db,'users',uid,'meal_logs',id))).data();
    const day=api.meal.localDateKey();assert.equal(stored.dateKey,day);
    async function read(services,calories){return new Promise((resolve,reject)=>{
      let stop=()=>{};const timer=setTimeout(()=>{stop();reject(Error('Journal did not settle'));},7000);
      stop=services.journal.watchJournalDay(uid,day,data=>{
        if(Math.abs(services.meal.mealTotals(data.meals).calories-calories)<0.0001){clearTimeout(timer);stop();resolve(data);}
      },e=>{clearTimeout(timer);stop();reject(e);},()=>true);
    });}
    const restored=services(client());assert.equal((await restored.profile.getUserProfile(uid)).goal,'lose_weight');
    let data=await read(restored,input.calories);assert.equal(data.meals[0].items.length,2);assert.equal(restored.water.totalWater(data.water),250);
    const updated=food.buildMeal('Flow edited','lunch',[{...items[0],quantityGrams:200}]);await restored.meal.updateMeal(id,updated,uid);
    data=await read(restored,updated.calories);assert.equal(data.meals[0].name,'Flow edited');assert.equal(data.meals[0].dateKey,stored.dateKey);
    assert.ok(data.meals[0].createdAt.isEqual(stored.createdAt));
    await restored.meal.deleteMeal(id);data=await read(restored,0);assert.equal(data.meals.length,0);assert.equal(data.water.length,1);
  });

test('QA network: offline empty cache times out, reconnect confirms empty, disconnect reports error and retry restores water',
 {skip:process.env.ECOFIT_TEST_EMULATOR!=='1',timeout:25000},async t=>{
  const app=initializeApp({projectId:'demo-ecofit'},randomUUID());t.after(()=>deleteApp(app));
  const db=store.getFirestore(app),uid='network-'+randomUUID();const [host,port]=process.env.FIRESTORE_EMULATOR_HOST.split(':');
  store.connectFirestoreEmulator(db,host,Number(port),{mockUserToken:{sub:uid,email_verified:true}});
  const api=load('src/services/waterService.ts',{'./auth':{auth:{currentUser:{uid,emailVerified:true}}},'./firebase':{db}});
  const {watchLoad}=load('src/services/loadState.ts');const {vietnamDateKey}=load('src/services/vietnamDate.ts');const day=vietnamDateKey();
  await store.disableNetwork(db);let delivered=0;
  const offlineError=await new Promise(resolve=>watchLoad((data,error)=>api.subscribeWater(uid,day,data,error),()=>delivered++,resolve,()=>true,150));
  assert.equal(offlineError.code,'deadline-exceeded');assert.equal(delivered,0);
  await store.enableNetwork(db);
  let stop=()=>{},onDisconnect;const disconnected=new Promise(resolve=>onDisconnect=resolve);
  const first=await new Promise((resolve,reject)=>{
    stop=watchLoad((data,error)=>api.subscribeWater(uid,day,data,error),resolve,e=>{onDisconnect(e);},()=>true,5000);
  });assert.equal(first.length,0);
  await store.disableNetwork(db);const error=await disconnected;assert.equal(error.code,'unavailable');stop();
  await store.enableNetwork(db);const id=await api.addWater(250,uid);
  const restored=await new Promise((resolve,reject)=>{
    let end=()=>{};end=watchLoad((data,error)=>api.subscribeWater(uid,day,data,error),rows=>{if(rows.some(r=>r.id===id)){end();resolve(rows);}},reject,()=>true,5000);
  });assert.equal(api.totalWater(restored),250);await api.deleteWater(id,uid);
 });
