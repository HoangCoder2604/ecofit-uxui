import {journalFood,type Catalog} from './foodCatalog';
import {buildMeal,type MealType,type Nutrients} from './foodCalculations';
import {eligibleMeal,isBreakfast,isPlannerCatalog,optionIssue,rankPlan,reviewPrices,type Meal,type Plan,type PlanOptions} from './budget';
const keys=['calories','proteinGrams','carbsGrams','fatGrams'] as const;
const fail=(code:string,message:string)=>({ok:false as const,code,message});
const close=(a:unknown,b:number)=>typeof a==='number'&&Number.isFinite(a)&&Math.abs(a-b)<=0.0001;
export type CheckedPlan=Plan&{validation:{catalogVersion:number;date:string};warnings:string[]};
/** Never use generated food nutrients/prices as arithmetic inputs: resolve IDs against the current catalog. */
export function validatePlan(c:Catalog,value:unknown,o:PlanOptions):{ok:true;plan:CheckedPlan}|ReturnType<typeof fail>{
  if(optionIssue(o))return fail('constraints','Hồ sơ, hạn chế hoặc ngân sách chưa hợp lệ.');
  if(o.target<=0)return fail('missing-target','Hoàn thiện hồ sơ để có mục tiêu năng lượng.');
  if(!isPlannerCatalog(c)||c.updatedAt>o.today)return fail('invalid-catalog','Kho thực phẩm chưa hợp lệ.');
  const p=value as Partial<Plan>;
  if(!p||!Array.isArray(p.meals)||p.meals.length!==3)return fail('meal-count','Thực đơn phải có đúng ba bữa.');
  const reviews=reviewPrices(c,o.today);
  const foods=new Map(c.foods.map(f=>[f.id,f])),seen=new Set<string>();
  const totals:Nutrients={calories:0,proteinGrams:0,carbsGrams:0,fatGrams:0};const meals:Meal[]=[];
  for(const [index,raw] of p.meals.entries()){
    const f=raw&&foods.get(raw.food?.id);
    if(!f||seen.has(f.id)||!Number.isSafeInteger(raw.count)||raw.count<1||raw.count>2||
      (index===0?(raw.count!==1||!isBreakfast(f)):isBreakfast(f)))return fail('meal-invalid','Món, bữa hoặc số suất chưa hợp lệ.');
    if(!eligibleMeal(f,o,reviews))return fail('food-ineligible','Món vi phạm hạn chế, thiếu giá hoặc giá đã hết hạn.');
    seen.add(f.id);const cost=f.price!.vnd*raw.count;
    if(!close(raw.cost,cost))return fail('cost-mismatch','Giá món không khớp dữ liệu hiện tại.');
    for(const key of keys)if(Object.hasOwn(raw.food,key)&&!close(raw.food[key],f[key]))return fail('food-mismatch','Dinh dưỡng món đã thay đổi.');
    try{
      const reference=journalFood(c,f),{id:foodId,name,servingLabel,...basis}=reference;
      const portion=buildMeal(f.name,(['breakfast','lunch','dinner'] as MealType[])[index],[{name:f.name,quantityGrams:f.grams*raw.count,basis:{foodId,...basis}}]);
      for(const key of keys)totals[key]+=portion[key];
    }catch{return fail('portion-invalid','Khẩu phần không hợp lệ.');}
    meals.push({food:f,count:raw.count,cost});
  }
  const total=meals.reduce((sum,m)=>sum+m.cost,0);
  if(total>o.budget)return fail('over-budget','Thực đơn vượt ngân sách.');
  if(!close(p.total,total)||!close(p.kcal,totals.calories)||!p.macros||
    !(['proteinGrams','carbsGrams','fatGrams'] as const).every(k=>close(p.macros![k],totals[k])))return fail('total-mismatch','Tổng dinh dưỡng hoặc giá không khớp bộ tính.');
  const {calories:kcal,...macros}=totals,ranking=rankPlan(meals,o),warnings:string[]=[];
  if(ranking.components.energy>.2)warnings.push('Năng lượng lệch quá 20% mục tiêu.');
  if(ranking.components.macro>.3)warnings.push('Macro trung bình lệch quá 30% mục tiêu.');
  return {ok:true,plan:{meals,total,kcal,macros,...ranking,warnings,validation:{catalogVersion:c.version,date:o.today}}};
}
