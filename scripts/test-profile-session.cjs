const {it}=require('node:test');const assert=require('node:assert/strict');
const load=require('./load-typescript.cjs');
const model=load('src/services/profileModel.ts');const session=load('src/services/sessionState.ts');
const local=load('src/state/localState.ts');const progress=load('src/services/progressModel.ts');
const full={...model.EMPTY_PROFILE,sex:'male',birthDate:'2000-01-01',heightCm:175,weightKg:70,goal:'maintain',activityFactor:1.55,dailyBudgetVnd:70000,allergyStatus:'none',avoidedFoods:[]};
const plain=x=>JSON.parse(JSON.stringify(x));
it('complete profiles require budget, activity and explicit allergy acknowledgement',()=>{
  assert.equal(model.missingProfileFields(full).length,0);
  for(const patch of [{dailyBudgetVnd:null},{activityFactor:null},{allergyStatus:'unspecified'},{goal:null},{heightCm:0}]) {
    assert.throws(()=>model.validateProfilePatch({...patch,setupComplete:true},full));
  }
});
it('partial setup can save without claiming completion',()=>assert.equal(model.validateProfilePatch({dailyBudgetVnd:50000},model.EMPTY_PROFILE).dailyBudgetVnd,50000));
it('no allergy excludes all avoided foods',()=>{
  const selected=model.allergySelection({'148:3787':true,'148:3802':true},'148:3772');
  assert.deepEqual(plain(selected),{allergyStatus:'none',avoidedFoods:[]});
  assert.throws(()=>model.validateProfilePatch({allergyStatus:'none',avoidedFoods:['peanut']},full));
});
it('allergy toggles retain other exclusions and clear the no-allergy choice',()=>{
  const selected=model.allergySelection({'148:3772':true,'148:3787':true},'148:3802');
  assert.deepEqual(plain(selected),{allergyStatus:'avoid',avoidedFoods:['peanut','milk']});
  const choices=model.profileChoices({...full,...selected});assert.equal(choices['148:3772'],false);
});
it('switching to an empty profile clears all personal fields and choices',()=>{
  const fields=model.profileToFields(null);for(const key of ['goal','sex','birthDate','height','weight','bodyFat','activityFactor','dailyBudgetVnd','avoidedFoods'])assert.equal(fields[key],'');
  assert.ok(Object.values(model.profileChoices(null)).every(value=>!value));
});
for(const patch of [{heightCm:Infinity},{weightKg:19},{dailyBudgetVnd:-1},{activityFactor:2.1},{birthDate:'2026-02-30'},{goal:'bad'},{avoidedFoods:['unknown']},{uid:'other'}]) {
  it('rejects invalid profile patch '+JSON.stringify(patch),()=>assert.throws(()=>model.validateProfilePatch(patch,full)));
}
it('local storage serializes appearance only; legacy health/auth/demo values do not survive migration',()=>{
  const legacy={appearance:'light',fields:{password:'secret',goal:'lose_weight',weight:'99'},choices:{private:true},setupComplete:true};
  assert.deepEqual(plain(local.persistedPreferences(local.storedAppearance(legacy))),{version:2,appearance:'light'});
});
it('late profile results from an old account or cancelled request are discarded',()=>{
  assert.equal(session.isCurrentSession('alice','bob',true),false);assert.equal(session.isCurrentSession('alice','alice',false),false);
  assert.equal(session.isCurrentSession('alice','alice',true),true);
});
it('protected deep links cannot be public screens',()=>{
  for(const number of [1,5,12,13,21,61,96])assert.equal(session.isPublicScreen(number),false);
  for(const number of [6,9,10,11])assert.equal(session.isPublicScreen(number),true);
});
it('network and permissions produce retryable, visible profile errors',()=>{
  assert.match(session.profileLoadMessage({code:'unavailable'}),/kết nối/);assert.match(session.profileLoadMessage({code:'permission-denied'}),/quyền/);
});
it('measurement day follows Vietnam midnight rather than host timezone',()=>{
  assert.equal(progress.measurementForProfile(full,new Date('2026-12-12T17:01:00Z')).dateKey,'2026-12-13');
  assert.equal(progress.measurementForProfile(full,new Date('2026-12-12T16:59:00Z')).dateKey,'2026-12-12');
});
it('weight series uses saved values, sorts by date and rejects bad measurements',()=>{
  const rows=progress.weightSeries([{dateKey:'2026-12-13',weightKg:70},{dateKey:'2026-12-12',weightKg:71},{dateKey:'2026-02-30',weightKg:60},{dateKey:'2026-12-11',weightKg:NaN}]);
  assert.deepEqual(plain(rows.map(x=>x.weightKg)),[71,70]);assert.equal(progress.weightSeries([]).length,0);
});
it('profile writes atomically update the same-day measurement without replacing its creation timestamp',async()=>{
  const written=[];const profile={...full,setupComplete:true,createdAt:'original'};
  const service=load('src/services/authService.ts',{'./auth':{auth:{currentUser:{uid:'alice',emailVerified:true}}},'./firebase':{db:{}},'firebase/auth':{},'firebase/firestore':{
    doc:(_db,...parts)=>parts.join('/'),serverTimestamp:()=> 'server-time',
    runTransaction:async(_db,fn)=>fn({get:async ref=>({exists:()=>true,data:()=>ref.endsWith('/alice')?profile:{createdAt:'first-measurement'}}),
      update:(ref,value)=>written.push({ref,value}),set:(ref,value)=>written.push({ref,value})}),
  }});
  await service.saveHealthProfile('alice',{weightKg:69.5});
  assert.equal(written.length,2);assert.equal(written[0].value.weightKg,69.5);
  assert.equal(written[1].value.createdAt,'first-measurement');assert.equal(written[1].value.weightKg,69.5);
  assert.match(written[1].ref,/users\/alice\/measurements\/\d{4}-\d{2}-\d{2}$/);
});
it('a valid measurement that makes weight loss unsuitable is saved and reopens setup',async()=>{
  const written=[];const profile={...full,goal:'lose_weight',setupComplete:true};
  const service=load('src/services/authService.ts',{'./auth':{auth:{currentUser:{uid:'alice',emailVerified:true}}},'./firebase':{db:{}},'firebase/auth':{},'firebase/firestore':{
    doc:(_db,...parts)=>parts.join('/'),serverTimestamp:()=> 'server-time',
    runTransaction:async(_db,fn)=>fn({get:async ref=>({exists:()=>true,data:()=>ref.endsWith('/alice')?profile:{createdAt:'first'}}),
      update:(ref,value)=>written.push({ref,value}),set:(ref,value)=>written.push({ref,value})}),
  }});
  await service.saveHealthProfile('alice',{weightKg:50});
  assert.equal(written[0].value.weightKg,50);assert.equal(written[0].value.setupComplete,false);
  assert.equal(written[1].value.weightKg,50);
});
