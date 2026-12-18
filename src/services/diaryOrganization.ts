import type {MealEntry} from './nutritionService';
import {groupMealDiary,DIARY_MEAL_TYPES,mealContentFingerprint} from './mealDiaryModel';
import {buildMeal,validateMealInput,type MealType,type Food} from './foodCalculations';

export type OrganizedFood={key:string;mealType:MealType};
export function compareDiaryEntries(a:MealEntry,b:MealEntry){
  const x=a.sortOrder??Infinity,y=b.sortOrder??Infinity;
  return x-y||((a.createdAt as {seconds?:number})?.seconds??0)-((b.createdAt as {seconds?:number})?.seconds??0)||a.id.localeCompare(b.id);
}
export function organizationFoods(entries:readonly MealEntry[],dateKey:string){
  return groupMealDiary([...entries].sort(compareDiaryEntries),dateKey).flatMap(g=>g.rows.map(row=>({...row,mealType:g.mealType})));
}
export function initialOrganization(entries:readonly MealEntry[],dateKey:string):OrganizedFood[]{
  return organizationFoods(entries,dateKey).map(({key,mealType})=>({key,mealType}));
}
export function organizationFingerprint(entries:readonly MealEntry[]){
  return JSON.stringify([...entries].sort((a,b)=>a.id.localeCompare(b.id)).map(e=>[e.id,e.dateKey,e.sortOrder??null,mealContentFingerprint(e)]));
}
export function organizationPlan(entries:readonly MealEntry[],day:string,rows:readonly OrganizedFood[]){
  if(entries.some(e=>e.dateKey!==day)||entries.length>100)throw Error('Mỗi lần chỉnh sửa hỗ trợ tối đa 100 bản ghi trong cùng ngày.');
  const foods=new Map(organizationFoods(entries,day).map(row=>[row.key,row]));const seen=new Set<string>();
  if(rows.length>300)throw Error('Mỗi lần chỉnh sửa hỗ trợ tối đa 300 món.');
  return rows.map((row,index)=>{
    if(seen.has(row.key)||!DIARY_MEAL_TYPES.includes(row.mealType)||!foods.has(row.key))throw Error('Danh sách chỉnh sửa không hợp lệ.');
    seen.add(row.key);const food=foods.get(row.key)!;
    const item=food.itemIndex==null?null:food.entry.items![food.itemIndex];
    const input=item?buildMeal(item.name,row.mealType,[item]):validateMealInput({...food.entry,mealType:row.mealType});
    return {key:row.key,sourceId:food.entry.id,input,sortOrder:index};
  });
}
export function moveOrganizedFood(rows:readonly OrganizedFood[],key:string,mealType:MealType,beforeKey?:string){
  if(!DIARY_MEAL_TYPES.includes(mealType)||!rows.some(r=>r.key===key))return [...rows];
  if(beforeKey===key)return [...rows];
  const next=rows.filter(r=>r.key!==key).map(r=>({...r})),item={key,mealType};
  const before=beforeKey?next.findIndex(r=>r.key===beforeKey&&r.mealType===mealType):-1;
  if(before>=0)next.splice(before,0,item);else{
    const last=next.map(r=>r.mealType).lastIndexOf(mealType);
    if(last>=0)next.splice(last+1,0,item);else next.push(item);
  }
  return DIARY_MEAL_TYPES.flatMap(type=>next.filter(r=>r.mealType===type));
}
export type RecentMealFood={key:string;name:string;grams?:number;calories:number;food?:Food};
export function recentMealFoods(entries:readonly MealEntry[],today:string):RecentMealFood[]{
  const seen=new Set<string>(),result:RecentMealFood[]=[];
  const previous=entries.filter(e=>e.dateKey<today).sort((a,b)=>b.dateKey.localeCompare(a.dateKey)||
    ((b.createdAt as {seconds?:number})?.seconds??0)-((a.createdAt as {seconds?:number})?.seconds??0));
  for(const entry of previous){
    const foods=organizationFoods([entry],entry.dateKey);
    for(const row of foods){
      const basis=row.itemIndex==null?entry.basis:entry.items![row.itemIndex].basis;
      const key=basis?basis.foodId+':'+basis.state+':'+row.name:row.name;
      if(seen.has(key))continue;seen.add(key);
      result.push({key,name:row.name,grams:row.grams,calories:row.nutrients.calories,
        ...(basis?{food:{id:basis.foodId,name:row.name,state:basis.state,source:basis.source,per100g:basis.per100g,
          ...(basis.servingGrams?{servingGrams:basis.servingGrams}:{})}}:{})});
    }
  }
  return result;
}
