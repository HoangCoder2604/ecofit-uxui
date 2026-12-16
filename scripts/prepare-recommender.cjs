const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const load=require('./load-typescript.cjs');
const {eligibleMeal,isBreakfast,reviewPrices}=load('src/services/budget.ts');
const {calculateMacroTargets}=load('src/services/healthCalculations.ts');
const FEATURES=['energy_ratio','protein_ratio','carbs_ratio','fat_ratio','cost_ratio','economy','buy_only','breakfast','lunch'];
const hash=v=>crypto.createHash('sha256').update(typeof v==='string'?v:JSON.stringify(v)).digest('hex');
const csv=v=>'"'+String(v??'').replaceAll('"','""')+'"';
function prepare(c){
  const groups=[],rows=[];let n=0;
  for(const budget of [50000,70000,100000])for(const target of [1800,2200,2600])for(const preference of ['balanced','economy'])for(const buyOnly of [false,true]){
    const groupId='profile-'+String(++n).padStart(2,'0');
    groups.push({groupId,budget,target,preference,buyOnly});
  }
  const shuffled=[...groups].sort((a,b)=>hash(a.groupId).localeCompare(hash(b.groupId)));
  const splits=new Map(shuffled.map((g,i)=>[g.groupId,i<24?'train':i<30?'validation':'test']));
  for(const g of groups){
    const options={...g,today:c.updatedAt,unrestricted:true};
    const reviews=reviewPrices(c,options.today);
    const eligible=c.foods.filter(f=>eligibleMeal(f,options,reviews)&&f.price.vnd<=g.budget);
    const macros=calculateMacroTargets(g.target);
    for(const [mealType,share] of [['breakfast',.25],['lunch',.375],['dinner',.375]]){
      // Sample candidates without assigning labels or using baseline scores to select winners.
      const scenarioId=g.groupId+'-'+mealType;
      const candidates=eligible.filter(f=>isBreakfast(f)===(mealType==='breakfast')).sort((a,b)=>hash(scenarioId+a.id).localeCompare(hash(scenarioId+b.id))).slice(0,6);
      if(candidates.length!==6)throw Error('Not enough eligible candidates for '+scenarioId);
      for(const f of candidates){
        const features=[f.calories/(g.target*share),f.proteinGrams/(macros.proteinGrams*share),f.carbsGrams/(macros.carbsGrams*share),f.fatGrams/(macros.fatGrams*share),f.price.vnd/(g.budget*share),+(g.preference==='economy'),+g.buyOnly,+(mealType==='breakfast'),+(mealType==='lunch')];
        rows.push({rowId:scenarioId+'__'+f.id,groupId:g.groupId,scenarioId,split:splits.get(g.groupId),foodId:f.id,foodName:f.name,
          mealType,portionGrams:f.grams,kcal:f.calories,proteinGrams:f.proteinGrams,carbsGrams:f.carbsGrams,fatGrams:f.fatGrams,
          priceVnd:f.price.vnd,priceKind:f.price.kind??'listing',dailyBudgetVnd:g.budget,targetKcal:g.target,mealShare:share,
          mealBudgetVnd:g.budget*share,mealTargetKcal:g.target*share,mealProteinGrams:macros.proteinGrams*share,
          mealCarbsGrams:macros.carbsGrams*share,mealFatGrams:macros.fatGrams*share,preference:g.preference,buyOnly:g.buyOnly,features});
      }
    }
  }
  return {schemaVersion:1,datasetVersion:'meal-ranker-v1',catalogVersion:c.version,catalogHash:hash(c),seed:'ecofit-model-01-v1',
    contextSource:'synthetic scenarios; not real users',labelSource:'pending human review; no generated ratings',
    featureNames:FEATURES,groups:groups.map(g=>({...g,split:splits.get(g.groupId)})),rows};
}
const FIELDS=['row_id','scenario_id','split','meal_type','food_name','portion_g','kcal','protein_g','carbs_g','fat_g','price_vnd','price_kind','daily_budget_vnd','daily_target_kcal','meal_budget_vnd','meal_target_kcal','meal_protein_g','meal_carbs_g','meal_fat_g','preference','buy_only','rating_0_4','reviewer','reviewed_at','label_source','note'];
function sheet(rows){return '\ufeff'+[FIELDS,...rows.map(r=>[r.rowId,r.scenarioId,r.split,r.mealType,r.foodName,r.portionGrams,r.kcal,r.proteinGrams,r.carbsGrams,r.fatGrams,r.priceVnd,r.priceKind,r.dailyBudgetVnd,r.targetKcal,r.mealBudgetVnd,r.mealTargetKcal,r.mealProteinGrams,r.mealCarbsGrams,r.mealFatGrams,r.preference,r.buyOnly,'','','','',''])].map(r=>r.map(csv).join(',')).join('\r\n')+'\r\n';}
function write(root,c){
  const data=prepare(c),dir=path.join(root,'model/recommender/data');fs.mkdirSync(dir,{recursive:true});
  const frozen=path.join(dir,'candidates.json');
  if(fs.existsSync(frozen))throw Error('Dataset already exists. Do not overwrite reviewed rows; version a new dataset explicitly.');
  fs.writeFileSync(frozen,JSON.stringify(data,null,2)+'\n');
  for(const split of ['train','validation','test'])fs.writeFileSync(path.join(dir,split+'-ratings.csv'),sheet(data.rows.filter(r=>r.split===split)));
  return {groups:data.groups.length,scenarios:new Set(data.rows.map(r=>r.scenarioId)).size,rows:data.rows.length,
    splitRows:Object.fromEntries(['train','validation','test'].map(s=>[s,data.rows.filter(r=>r.split===s).length])),trainedModel:false};
}
if(require.main===module)console.log(JSON.stringify(write(path.resolve(__dirname,'..'),require('../src/data/foods.json')),null,2));
module.exports={prepare,sheet,write,FEATURES};
