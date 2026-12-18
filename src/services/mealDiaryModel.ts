import type {MealEntry} from './nutritionService';
import {calculatePortion,MEAL_TYPE_LABELS,validateMealInput,type MealType,type Nutrients} from './foodCalculations';
import {shiftVietnamDateKey} from './vietnamDate';

export const DIARY_MEAL_TYPES:MealType[]=['breakfast','lunch','dinner','snack'];
export const zeroNutrients=():Nutrients=>({calories:0,carbsGrams:0,fatGrams:0,proteinGrams:0});
export function assertMealDate(key:string){shiftVietnamDateKey(key,0);return key;}
export function assertWritableMealDate(key:string,today:string){
  assertMealDate(key);assertMealDate(today);
  if(key<today)throw Error('Không thêm món vào ngày đã qua. Hãy sao chép sang hôm nay hoặc ngày tương lai.');
  return key;
}
export type DiaryFood={key:string;entry:MealEntry;itemIndex:number|null;name:string;grams?:number;nutrients:Nutrients};
export function groupMealDiary(entries:readonly MealEntry[],dateKey:string){
  return DIARY_MEAL_TYPES.map(mealType=>{
    const rows:DiaryFood[]=[...entries].sort((a,b)=>(a.sortOrder??Infinity)-(b.sortOrder??Infinity)||0).filter(e=>e.dateKey===dateKey&&e.mealType===mealType).flatMap<DiaryFood>(entry=>entry.items?.length
      ?entry.items.map((item,itemIndex)=>({key:entry.id+':'+itemIndex,entry,itemIndex,name:item.name,grams:item.quantityGrams,
        nutrients:calculatePortion(item.basis.per100g,item.quantityGrams)}))
      :[{key:entry.id,entry,itemIndex:null,name:entry.name,grams:entry.quantityGrams,
        nutrients:{calories:entry.calories,carbsGrams:entry.carbsGrams,fatGrams:entry.fatGrams,proteinGrams:entry.proteinGrams}}]);
    const totals=zeroNutrients();for(const row of rows)for(const key of Object.keys(totals) as (keyof Nutrients)[])totals[key]+=row.nutrients[key];
    return {mealType,label:MEAL_TYPE_LABELS[mealType],rows,totals};
  });
}
export function diaryTotals(groups:ReturnType<typeof groupMealDiary>){
  const total=zeroNutrients();for(const group of groups)for(const key of Object.keys(total) as (keyof Nutrients)[])total[key]+=group.totals[key];return total;
}
export function progressRatio(value:number,target:number|null|undefined){
  return target!=null&&Number.isFinite(target)&&target>0&&Number.isFinite(value)?Math.max(0,Math.min(1,value/target)):0;
}
export const formatDiaryNumber=(value:number)=>value.toLocaleString('vi-VN',{maximumFractionDigits:1});
export function monthGrid(dateKey:string){
  assertMealDate(dateKey);const first=dateKey.slice(0,7)+'-01';
  const weekday=(new Date(first+'T12:00:00Z').getUTCDay()+6)%7;
  return Array.from({length:42},(_,i)=>shiftVietnamDateKey(first,i-weekday));
}
export function shiftCalendarMonth(dateKey:string,offset:number){
  assertMealDate(dateKey);const date=new Date(dateKey.slice(0,7)+'-01T12:00:00Z');date.setUTCMonth(date.getUTCMonth()+offset);return date.toISOString().slice(0,10);
}
export function mealCopyContent(entry:MealEntry){return validateMealInput(entry);}
function stable(value:unknown):unknown{
  if(Array.isArray(value))return value.map(stable);
  if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>[k,stable(v)]));
  return value;
}
export function mealContentFingerprint(entry:MealEntry){return JSON.stringify(stable(mealCopyContent(entry)));}
export function mealDayFingerprint(entries:readonly MealEntry[]){
  return JSON.stringify([...entries].sort((a,b)=>a.id.localeCompare(b.id)).map(e=>[e.id,mealContentFingerprint(e)]));
}
