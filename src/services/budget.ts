import {isCatalog,restrictionStatus,type Catalog,type Food} from './foodCatalog';
import {calculateMacroTargets,type MacroTargets} from './healthCalculations';

export type Prices=Record<string,number>;
export const priceKey=(f:Food)=>f.id+':'+(f.price?.packageGrams??'portion');
export const money=(n:number)=>n.toLocaleString('vi-VN')+' đ';
export const validPrice=(n:number)=>Number.isSafeInteger(n)&&n>0&&n<=99999999;
export const vendors:Record<string,string>={
  hanh:'Hạnh Vegan',cuon203:'Bánh Cuốn Nóng 203',sen:'Bếp Mẹ Sen',
  daHuong:'Cơm Dạ Hương',bich:'Mì Quảng Bích',ly:'Cơm Gà 9 Ly',
  choux:'Xôi Mẹ Choux',tuyloan:'HTX Túy Loan',
};
export function sourceLabel(f:Food){
  const p=f.price;
  if(!p) return 'Chưa có giá';
  if(p.kind==='personal') return 'Giá của bạn';
  if(p.kind==='estimate') return f.parts?'Tự nấu · ước tính':'EcoFit ước tính';
  return p.seller.startsWith('danavi-')?'DanaviMart':vendors[p.seller]??p.seller;
}

export function applyPrices(c:Catalog,prices:Prices):Catalog {
  const foods=c.foods.map(f=>{
    const vnd=prices[priceKey(f)];
    return f.price && validPrice(vnd) ? {...f,price:{...f.price,vnd,kind:'personal' as const}} : f;
  });
  const ingredients=new Map(foods.map(f=>[f.id,f]));
  for(const [i,f] of foods.entries()){
    if(f.price?.kind!=='estimate'||!f.parts) continue;
    let total=0;
    for(const part of f.parts){
      const p=ingredients.get(part.id)?.price;
      if(!p?.packageGrams){total=NaN;break;}
      total+=p.vnd*part.grams/p.packageGrams;
    }
    const vnd=Math.ceil(total/500)*500;
    foods[i]={...f,price:validPrice(vnd)?{...f.price,vnd}:null};
  }
  return {...c,foods};
}

export type Meal={food:Food;count:number;cost:number};
export type PlanPreference='balanced'|'economy';
export type PlanOptions={budget:number;target:number;unrestricted:boolean;buyOnly:boolean;today:string;
  preference?:PlanPreference;avoid?:string[];avoidIngredientIds?:string[]};
export type ScoreParts={energy:number;macro:number;cost:number;variety:number};
export type Plan={meals:Meal[];total:number;kcal:number;macros:MacroTargets;score:number;components:ScoreParts};
export const PLANNER_VERSION='baseline-2';
export const SCORE_WEIGHTS={balanced:{energy:.5,macro:.3,cost:.15,variety:.05},economy:{energy:.25,macro:.15,cost:.55,variety:.05}};
export const isBreakfast=(f:Food)=>/^(bm-|xoi-|cuon-|yen-mach|banh-cuon)/.test(f.id);
const macroKeys=['proteinGrams','carbsGrams','fatGrams'] as const;
export function validDay(value:string){return typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&
  Number.isFinite(Date.parse(value))&&new Date(value).toISOString().slice(0,10)===value;}
export function optionIssue(o:PlanOptions):string|null{
  if(!o||!validPrice(o.budget)||!validDay(o.today)||!Number.isFinite(o.target)||o.target<0||o.target>10000||
    typeof o.buyOnly!=='boolean'||(o.preference!==undefined&&!Object.hasOwn(SCORE_WEIGHTS,o.preference)))return 'invalid-input';
  if(o.unrestricted!==true||[o.avoid,o.avoidIngredientIds].some(v=>v!==undefined&&(!Array.isArray(v)||v.length>0)))return 'restrictions-unverified';
  return null;
}
/** Runtime prices can be personal; remote catalog validation deliberately excludes that local-only flag. */
export function isPlannerCatalog(value:unknown):value is Catalog{
  const c=value as Catalog;
  if(!c||!Array.isArray(c.foods))return false;
  return isCatalog({...c,foods:c.foods.map(f=>f?.price?.kind==='personal'
    ?{...f,price:{...f.price,kind:f.price.seller==='ecofit'?'estimate':undefined}}:f)});
}
export function eligibleMeal(f:Food,o:PlanOptions){
  const p=f.price;
  if(f.role!=='main'||!f.parts||p?.unit!=='portion'||!validPrice(p.vnd)||
    (o.buyOnly&&p.seller==='ecofit')||restrictionStatus(f,o.avoid??[],o.avoidIngredientIds??[])!=='unrestricted')return false;
  if(p.kind==='personal')return true;
  const stamp=p.kind==='estimate'?p.checked:p.observed;
  if(!stamp||!validDay(stamp))return false;
  const age=Date.parse(o.today)-Date.parse(stamp);
  return age>=0&&age<=90*86400000;
}
export function rankPlan(meals:Meal[],o:PlanOptions):Pick<Plan,'score'|'components'>{
  const kcal=meals.reduce((sum,m)=>sum+m.food.calories*m.count,0);
  const target=calculateMacroTargets(o.target);
  const energy=o.target>0?Math.abs(kcal-o.target)/o.target:0;
  const macro=target?macroKeys.reduce((sum,k)=>sum+Math.abs(meals.reduce((n,m)=>n+m.food[k]*m.count,0)-target[k])/target[k],0)/3:0;
  const cost=meals.reduce((sum,m)=>sum+m.cost,0)/o.budget;
  const [b,d]=meals.slice(1).map(m=>m.food);
  const variety=b&&d&&(b.parts?.some(x=>x.grams>=40&&d.parts?.some(y=>y.grams>=40&&y.id===x.id))||b.id.split('-')[0]===d.id.split('-')[0])?1:0;
  const components={energy,macro,cost,variety},weights=SCORE_WEIGHTS[o.preference??'balanced'];
  return {components,score:Object.keys(components).reduce((sum,k)=>sum+components[k as keyof ScoreParts]*weights[k as keyof ScoreParts],0)};
}
export const planKey=(p:Pick<Plan,'meals'>)=>p.meals.map(m=>m.food.id+':'+m.count).join('|');
export function suggest(c:Catalog,o:PlanOptions){
  const plans:Plan[]=[];let minimum=Infinity;
  const reason=optionIssue(o);
  if(reason)return {plans,minimum,reason,eligibleCount:0};
  if(!isPlannerCatalog(c)||c.updatedAt>o.today)return {plans,minimum,reason:'invalid-catalog',eligibleCount:0};
  const eligible=c.foods.filter(f=>eligibleMeal(f,o)).sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
  const breakfast=eligible.filter(isBreakfast),mains=eligible.filter(f=>!isBreakfast(f));
  for(const a of breakfast)for(let i=0;i<mains.length;i++)for(let j=i+1;j<mains.length;j++){
    const b=mains[i],d=mains[j],base=a.price!.vnd+b.price!.vnd+d.price!.vnd;
    minimum=Math.min(minimum,base);if(base>o.budget)continue;
    let best:Plan|undefined;
    for(const lunchCount of o.target>0?[1,2]:[1])for(const dinnerCount of o.target>0?[1,2]:[1]){
      const meals=[a,b,d].map((food,index)=>{const count=index===0?1:index===1?lunchCount:dinnerCount;return {food,count,cost:food.price!.vnd*count};});
      const total=meals.reduce((sum,m)=>sum+m.cost,0);if(total>o.budget)continue;
      const kcal=meals.reduce((sum,m)=>sum+m.food.calories*m.count,0);
      const macros=Object.fromEntries(macroKeys.map(k=>[k,meals.reduce((sum,m)=>sum+m.food[k]*m.count,0)])) as MacroTargets;
      const candidate={meals,total,kcal,macros,...rankPlan(meals,o)};
      if(!best||candidate.score<best.score)best=candidate;
    }
    if(best)plans.push(best);
  }
  plans.sort((a,b)=>a.score-b.score||a.total-b.total||planKey(a).localeCompare(planKey(b)));
  return {plans:plans.slice(0,20),minimum,eligibleCount:eligible.length,
    reason:plans.length?'ready':Number.isFinite(minimum)?'insufficient-budget':'no-eligible-foods'};
}
