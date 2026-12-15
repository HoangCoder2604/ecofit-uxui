const fs=require('node:fs');const path=require('node:path');const load=require('./load-typescript.cjs');
const {isCatalog}=load('src/services/foodCatalog.ts');const {eligibleMeal,validDay,reviewPrices}=load('src/services/budget.ts');
function audit(c,date){
  if(!validDay(date))throw Error('Invalid audit date');
  const valid=isCatalog(c),prices=c.foods.filter(f=>f.price),recipes=c.foods.filter(f=>f.parts),index=new Map(c.foods.map(f=>[f.id,f]));
  let maxNutritionDifference=0;
  for(const f of recipes)for(const key of ['calories','proteinGrams','carbsGrams','fatGrams']){
    const computed=f.parts.reduce((sum,part)=>sum+(index.get(part.id)?.[key]??NaN)*part.grams/100,0);
    maxNutritionDifference=Math.max(maxNutritionDifference,Math.abs(computed-f[key]));
  }
  const opts={budget:100000,target:2000,unrestricted:true,buyOnly:false,today:date};
  const reviews=reviewPrices(c,date);
  return {version:1,asOf:date,catalogVersion:c.version,structurallyValid:valid,sourcesCheckedOnline:false,
    counts:{foods:c.foods.length,ingredients:c.foods.filter(f=>f.role==='ingredient').length,recipes:recipes.length,mainDishes:c.foods.filter(f=>f.role==='main').length,
      listedPrices:prices.filter(f=>!f.price.kind).length,estimatedPrices:prices.filter(f=>f.price.kind==='estimate').length,
      missingObservationDates:prices.filter(f=>!f.price.kind&&!f.price.observed).length,
      verifiedAllergenRecords:c.foods.filter(f=>f.allergenStatus==='verified').length,eligibleMainDishes:c.foods.filter(f=>eligibleMeal(f,opts,reviews)).length},
    maxNutritionDifference,
    priceDatesToVerify:prices.filter(f=>!f.price.kind&&!f.price.observed).map(f=>({id:f.id,name:f.name,seller:f.price.seller,checked:f.price.checked,sourceUrl:c.sources[f.price.seller]??null})),
    blockingForRestrictedPlans:['No complete verified allergen declarations: constrained recommendations remain blocked.'],
    limitations:['Source URLs and historical timestamps are retained; prices were not re-surveyed online in this run.',
      'Recipe nutrition and estimated prices remain estimates; internal consistency is not laboratory or vendor verification.']};
}
module.exports={audit};
if(require.main===module){const date=process.argv.find(v=>v.startsWith('--date='))?.slice(7)||load('src/services/vietnamDate.ts').vietnamDateKey();
  const report=audit(require('../src/data/foods.json'),date),out=path.join(__dirname,'../docs/reports/ai-catalog-audit.json');
  fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,JSON.stringify(report,null,2)+'\n');
  process.stdout.write(JSON.stringify(report)+'\n');if(!report.structurallyValid)process.exitCode=1;}
