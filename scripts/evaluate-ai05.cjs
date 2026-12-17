const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),os=require('node:os');
const repo=path.resolve(__dirname,'..');
const load=require(path.join(repo,'scripts/load-typescript.cjs'));
const seed=require(path.join(repo,'src/data/foods.json'));
const budget=load('src/services/budget.ts'),{recommendPlans}=load('src/services/mealPlanner.ts');
const {validatePlan}=load('src/services/planValidation.ts');
const {calculateMacroTargets}=load('src/services/healthCalculations.ts');
const scenarioFixture=require('../docs/fixtures/ai05-scenarios.json');
const scenarios=scenarioFixture.cases;
function snapshot(meals,o){const macros={proteinGrams:0,carbsGrams:0,fatGrams:0};let kcal=0,total=0;
 for(const m of meals){kcal+=m.food.calories*m.count;total+=m.cost;for(const k in macros)macros[k]+=m.food[k]*m.count;}
 const p={meals,total,kcal,macros,...budget.rankPlan(meals,o)};
 const checked=validatePlan(seed,p,o);if(!checked.ok)throw Error(checked.code);return checked.plan;
}
function baseline(o,random=false){
 const review=budget.reviewPrices(seed,o.today),foods=seed.foods.filter(f=>budget.eligibleMeal(f,o,review));
 const cmp=(a,b)=>a.price.vnd-b.price.vnd||a.id.localeCompare(b.id);
 const breakfast=foods.filter(budget.isBreakfast).sort(cmp),mains=foods.filter(f=>!budget.isBreakfast(f)).sort(cmp);
 if(!random)return snapshot([breakfast[0],...mains.slice(0,2)].map(food=>({food,count:1,cost:food.price.vnd})),o);
 let state=42;const rand=n=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state%n;};
 const plans=[];
 for(let trial=0;trial<10;trial++){
  let found=null;
  for(let i=0;i<1000;i++){
   const a=breakfast[rand(breakfast.length)],b=mains[rand(mains.length)],d=mains[rand(mains.length)];if(b.id===d.id)continue;
   const meals=[a,b,d].map((food,index)=>{const count=index===0?1:1+rand(2);return {food,count,cost:food.price.vnd*count};});
   if(meals.reduce((sum,m)=>sum+m.cost,0)>o.budget)continue;found=snapshot(meals,o);break;
  }
  plans.push(found??baseline(o));
 }
 return plans;
}
function evaluate(){
const rows=[],violations=[];
for(const sc of scenarios){const o={...sc,today:scenarioFixture.referenceDate},result=recommendPlans(seed,o);
 const row={id:sc.id,options:o,status:result.status,expectedStatus:sc.expectStatus,planCount:result.plans.length};
 if(result.plans[0]){
  const p=result.plans[0];row.top={cost:p.total,kcal:p.kcal,energy:p.components.energy,macro:p.components.macro,score:p.score,warnings:p.warnings,macroRelativeErrors:Object.fromEntries(Object.entries(calculateMacroTargets(o.target)).map(([key,target])=>[key,Math.abs(p.macros[key]-target)/target]))};
  for(const plan of result.plans){if(!validatePlan(seed,plan,o).ok)violations.push(sc.id);}
  const cheapest=baseline(o),random=baseline(o,true);
  row.cheapest={cost:cheapest.total,energy:cheapest.components.energy,macro:cheapest.components.macro,score:cheapest.score};
  const mean=fn=>random.reduce((sum,p)=>sum+fn(p),0)/random.length;
  row.seededRandom={cost:mean(p=>p.total),energy:mean(p=>p.components.energy),macro:mean(p=>p.components.macro),score:mean(p=>p.score)};
 }
 rows.push(row);
}
const active=rows.filter(r=>r.top),mean=(key,metric)=>active.reduce((sum,r)=>sum+r[key][metric],0)/active.length;
const metrics=Object.fromEntries(['top','cheapest','seededRandom'].map(k=>[k,{cases:active.length,meanEnergyError:mean(k,'energy'),meanMacroError:mean(k,'macro'),meanCost:mean(k,'cost'),meanScore:mean(k,'score')}]));
const benchmarkIds=scenarioFixture.benchmarkIds;
const subset=active.filter(r=>benchmarkIds.includes(r.id));
const fixtures=require(path.join(repo,'docs/fixtures/planner-cases.json'));
const fixtureReport=require(path.join(repo,'scripts/evaluate-meal-planner.cjs')).evaluate(seed,fixtures);
const report={measuredAt:new Date().toISOString(),catalogHash:require('node:crypto').createHash('sha256').update(JSON.stringify(seed)).digest('hex'),referenceDate:scenarioFixture.referenceDate,fixtureVersion:scenarioFixture.version,node:process.version,platform:process.platform,cpu:os.cpus()[0]?.model,catalogVersion:seed.version,
 scope:'Offline independent comparison on predefined SC-01..SC-17; same canonical catalog and validator. Not a learned-model accuracy test or new Gemini test.',
 statusesPassed:rows.filter(r=>r.status===r.expectedStatus).length,totalScenarios:rows.length,checkedPlanViolations:violations,
 metrics,meanTopMacroRelativeErrors:Object.fromEntries(['proteinGrams','carbsGrams','fatGrams'].map(key=>[key,active.reduce((sum,r)=>sum+r.top.macroRelativeErrors[key],0)/active.length])),benchmarkSubset:{ids:benchmarkIds,cases:subset.length,meanEnergyError:subset.reduce((s,r)=>s+r.top.energy,0)/subset.length},
 deterministicFixtureSuite:{cases:fixtureReport.cases.length,status:fixtureReport.status,hardGates:fixtureReport.hardGates,softMetrics:fixtureReport.softMetrics},
 baselineDefinitions:{cheapest:'One serving of cheapest eligible breakfast and two distinct cheapest mains.',seededRandom:'10 deterministic feasible draws per scenario; random 1/2 main servings, seed 42, up to 1000 attempts per draw then cheapest fallback. Not human preference evaluation.'},
 limitations:['Small synthetic scenario suites, no real-user preference study.','The 7 benchmark cases, 11 ready SC cases, and separate 17 fixture cases have different denominators.','Comparisons measure nutrition/cost tradeoffs under current fixed weights, not proof weights are optimal.'],rows};
return report;
}
module.exports={evaluate};
if(require.main===module){
 const report=evaluate();
 const out=process.argv[2]||path.join(repo,'docs/reports/ai05-evaluation.json');
 fs.writeFileSync(out,JSON.stringify(report,null,2)+'\n');
 console.log(JSON.stringify({statusesPassed:report.statusesPassed,total:report.totalScenarios,metrics:report.metrics,meanTopMacroRelativeErrors:report.meanTopMacroRelativeErrors,benchmarkSubset:report.benchmarkSubset,fixtureSuite:report.deterministicFixtureSuite},null,2));
 if(report.statusesPassed!==report.totalScenarios||report.checkedPlanViolations.length||report.deterministicFixtureSuite.status!=='pass')process.exitCode=1;
}
