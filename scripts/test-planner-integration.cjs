const {test}=require('node:test');const assert=require('node:assert/strict');const {randomUUID}=require('node:crypto');
const {initializeApp,deleteApp}=require('firebase/app');const sdk=require('firebase/firestore');const load=require('./load-typescript.cjs');
test('AI-03/04 integration: checked three-meal plan -> explicit journal confirmations -> restored daily totals',
 {skip:process.env.ECOFIT_TEST_EMULATOR!=='1',timeout:30000},async t=>{
  const app=initializeApp({projectId:'demo-ecofit'},randomUUID());t.after(()=>deleteApp(app));const db=sdk.getFirestore(app),uid='planner-'+randomUUID();
  const [host,port]=process.env.FIRESTORE_EMULATOR_HOST.split(':');sdk.connectFirestoreEmulator(db,host,Number(port),{mockUserToken:{sub:uid,email_verified:true}});
  const auth={currentUser:{uid,emailVerified:true}},overrides={'./auth':{auth},'./firebase':{db}};
  const journal=load('src/services/nutritionService.ts',overrides),food=load('src/services/foodCatalog.ts'),draft=load('src/services/mealDraft.ts');
  const {recommendPlans}=load('src/services/mealPlanner.ts'),{validatePlan}=load('src/services/planValidation.ts'),catalog=require('../src/data/foods.json');
  const options={budget:70000,target:2000,unrestricted:true,buyOnly:false,today:journal.localDateKey()},plan=recommendPlans(catalog,options).plans[0];assert.ok(plan);
  const empty=await sdk.getDocs(sdk.collection(db,'users',uid,'meal_logs'));assert.equal(empty.size,0); // Generation alone never writes.
  const checked=validatePlan(catalog,plan,options);assert.equal(checked.ok,true);
  const stored=[];
  for(const [i,m] of checked.plan.meals.entries()){
    const selection={food:food.journalFood(catalog,m.food),quantityGrams:m.food.grams*m.count};
    const input=draft.mealFromDrafts(m.food.name,['breakfast','lunch','dinner'][i],[draft.draftFromSelection(selection,'confirmed')]);
    stored.push(await journal.addMeal(input,uid));
  }
  const rows=(await sdk.getDocsFromServer(sdk.collection(db,'users',uid,'meal_logs'))).docs.map(d=>journal.mealEntryFromData(d.id,d.data()));
  const totals=journal.mealTotals(rows);assert.equal(totals.count,3);assert.ok(Math.abs(totals.calories-plan.kcal)<.0001);
  for(const k of ['proteinGrams','carbsGrams','fatGrams'])assert.ok(Math.abs(totals[k]-plan.macros[k])<.0001);
  assert.ok(rows.every(row=>row.items.length===1&&row.dateKey===options.today));
  for(const id of stored)await journal.deleteMeal(id,uid);
 });
