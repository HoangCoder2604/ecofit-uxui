const fs=require('node:fs');const path=require('node:path');const load=require('./load-typescript.cjs');
const {recommendPlans}=load('src/services/mealPlanner.ts'),{validatePlan}=load('src/services/planValidation.ts');
const {applyPrices,planKey,PLANNER_VERSION}=load('src/services/budget.ts');
function evaluate(seed,fixtures){
  let budgetViolations=0,restrictedSuggestions=0,arithmeticViolations=0,nonDeterministicCases=0;
  const rows=fixtures.cases.map(item=>{
    let c=structuredClone(seed);if(item.transform==='no-prices')c.foods.forEach(f=>f.price=null);
    if(item.transform==='bad-macros')c.foods.find(f=>f.parts).calories++;
    if(item.transform==='personal-price')c=applyPrices(c,{'com-dau:portion':90000});
    const result=recommendPlans(c,item.options),repeat=recommendPlans(c,item.options);
    if(result.plans.map(planKey).join('\n')!==repeat.plans.map(planKey).join('\n'))nonDeterministicCases++;
    for(const plan of result.plans){if(plan.total>item.options.budget)budgetViolations++;
      if(!item.options.unrestricted||item.options.avoid?.length||item.options.avoidIngredientIds?.length)restrictedSuggestions++;
      if(!validatePlan(c,plan,item.options).ok)arithmeticViolations++;}
    const top=result.plans[0];return {id:item.id,expectedStatus:item.expectedStatus,status:result.status,pass:result.status===item.expectedStatus,
      planCount:result.plans.length,minimum:Number.isFinite(result.minimum)?result.minimum:null,
      top:top?{ids:top.meals.map(m=>m.food.id),counts:top.meals.map(m=>m.count),cost:top.total,kcal:top.kcal,macros:top.macros,
        relativeEnergyError:top.components.energy,meanRelativeMacroError:top.components.macro,warnings:top.warnings}:null};
  });
  const options=fixtures.cases.find(c=>c.expectedStatus==='ready').options,valid=recommendPlans(seed,options).plans[0];
  const attacks=[['wrong-cost',p=>p.total++],['wrong-kcal',p=>p.kcal++],['wrong-protein',p=>p.macros.proteinGrams++],
    ['wrong-carb',p=>p.macros.carbsGrams++],['wrong-fat',p=>p.macros.fatGrams++],['wrong-serving-cost',p=>p.meals[0].cost++],
    ['unknown-id',p=>p.meals[0].food.id='unknown'],['duplicate-dish',p=>p.meals[2]=p.meals[1]],['zero-count',p=>p.meals[0].count=0],
    ['fraction-count',p=>p.meals[1].count=1.5],['missing-meal',p=>p.meals.pop()],['invented-food-kcal',p=>p.meals[0].food.calories++]];
  const attackResults=attacks.map(([id,mutate])=>{const p=structuredClone(valid);mutate(p);const checked=validatePlan(seed,p,options);return {id,rejected:!checked.ok,code:checked.code??null};});
  const active=rows.filter(r=>r.top),mean=fn=>active.length?active.reduce((sum,r)=>sum+fn(r.top),0)/active.length:null;
  const hardPass=rows.every(r=>r.pass)&&!budgetViolations&&!restrictedSuggestions&&!arithmeticViolations&&!nonDeterministicCases&&attackResults.every(r=>r.rejected);
  return {version:1,plannerVersion:PLANNER_VERSION,catalogVersion:seed.version,fixtureVersion:fixtures.version,
    evaluationKind:'deterministic rule-baseline scenarios; not trained-model recognition accuracy',status:hardPass?'pass':'fail',
    hardGates:{expectedStatuses:rows.every(r=>r.pass),budgetViolations,restrictedSuggestions,arithmeticViolations,nonDeterministicCases,tamperRejectionRate:attackResults.filter(r=>r.rejected).length/attackResults.length},
    softMetrics:{meanTopRelativeEnergyError:mean(p=>p.relativeEnergyError),meanTopMacroError:mean(p=>p.meanRelativeMacroError),
      energyWithin20Percent:active.filter(r=>r.top.relativeEnergyError<=.2).length,macroMeanWithin30Percent:active.filter(r=>r.top.meanRelativeMacroError<=.3).length,evaluableCases:active.length},
    thresholds:{hardConstraintViolationsAllowed:0,tamperRejectionRate:1,arithmeticTolerance:.0001,energyNearTarget:.2,meanMacroNearTarget:.3},
    cases:rows,attacks:attackResults,
    limitations:['Soft nutrition thresholds label plan quality; low budgets may not permit matching the target.','Estimated nutrients/prices and unverified allergens are not turned into verified facts.']};
}
module.exports={evaluate};
if(require.main===module){const result=evaluate(require('../src/data/foods.json'),require('../docs/fixtures/planner-cases.json'));
  const output=path.join(__dirname,'../docs/reports/planner-evaluation.json');fs.mkdirSync(path.dirname(output),{recursive:true});fs.writeFileSync(output,JSON.stringify(result,null,2)+'\n');
  process.stdout.write(JSON.stringify({status:result.status,cases:result.cases.length,attacks:result.attacks.length,hardGates:result.hardGates,softMetrics:result.softMetrics})+'\n');if(result.status!=='pass')process.exitCode=1;}
