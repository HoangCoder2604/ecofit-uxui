const path=require('node:path'),fs=require('node:fs');const repo=path.resolve(__dirname,'..');
const load=require(path.join(repo,'scripts/load-typescript.cjs'));
const c=require(path.join(repo,'src/data/foods.json'));
const {eligibleMeal,isBreakfast,reviewPrices,rankPlan,planKey}=load('src/services/budget.ts');
const {recommendPlans}=load('src/services/mealPlanner.ts');
function inspect(o){
 const eligible=c.foods.filter(f=>eligibleMeal(f,o,reviewPrices(c,o.today))),breakfast=eligible.filter(isBreakfast),mains=eligible.filter(f=>!isBreakfast(f));
 let feasible=0,maxKcal=null,closest=null,minCost20=null,minCostExact=null;
 const make=(a,b,d,lc,dc)=>{const meals=[{food:a,count:1,cost:a.price.vnd},{food:b,count:lc,cost:b.price.vnd*lc},{food:d,count:dc,cost:d.price.vnd*dc}];return {meals,total:meals.reduce((s,m)=>s+m.cost,0),kcal:meals.reduce((s,m)=>s+m.food.calories*m.count,0),...rankPlan(meals,o)};};
 for(const a of breakfast)for(let i=0;i<mains.length;i++)for(let j=i+1;j<mains.length;j++)for(const lc of [1,2])for(const dc of [1,2]){
  const p=make(a,mains[i],mains[j],lc,dc);
  if(p.components.energy<=.2&&(!minCost20||p.total<minCost20.total||p.total===minCost20.total&&p.components.energy<minCost20.components.energy))minCost20=p;
  if(p.components.energy<=.05&&(!minCostExact||p.total<minCostExact.total||p.total===minCostExact.total&&p.components.energy<minCostExact.components.energy))minCostExact=p;
  if(p.total>o.budget)continue;feasible++;
  if(!maxKcal||p.kcal>maxKcal.kcal)maxKcal=p;
  if(!closest||p.components.energy<closest.components.energy||p.components.energy===closest.components.energy&&p.total<closest.total)closest=p;
 }
 const short=p=>p?{total:p.total,kcal:p.kcal,errorPercent:p.components.energy*100,score:p.score,meals:p.meals.map(m=>({id:m.food.id,name:m.food.name,count:m.count,grams:m.food.grams*m.count,cost:m.cost,kcal:m.food.calories*m.count}))}:null;
 return {options:o,eligible:eligible.length,breakfast:breakfast.length,mains:mains.length,feasiblePortionCombinations:feasible,selected:short(recommendPlans(c,o).plans[0]),maxKcal:short(maxKcal),closestKcal:short(closest),minimumCostWithin20Percent:short(minCost20),minimumCostWithin5Percent:short(minCostExact)};
}
function analyze(){
const rows=[];for(const [budget,buyOnly] of [[50000,true],[55000,true],[60000,true],[70000,true],[50000,false]])rows.push(inspect({budget,buyOnly,target:1800,today:'2026-12-17',unrestricted:true}));
const out={catalogVersion:c.version,method:'Independent exhaustive enumeration of all legal breakfast/main/main triples and 1/2 main servings, not only top 20 retained by production.',limitations:['Bounds apply only to current catalog/prices and fixed portion/meal constraints, not real-world affordability.','No invented food/price/nutrients or catalog changes.'],rows};
return out;
}
module.exports={analyze,inspect};
if(require.main===module){const result=analyze();fs.writeFileSync(path.join(repo,'docs/reports/planner-feasibility.json'),JSON.stringify(result,null,2)+'\n');console.log(JSON.stringify(result.rows.map(r=>({budget:r.options.budget,buyOnly:r.options.buyOnly,eligible:r.eligible,feasible:r.feasiblePortionCombinations,selected:r.selected?.kcal,maxKcal:r.maxKcal?.kcal,minimumWithin20:r.minimumCostWithin20Percent?.total})),null,2));}
