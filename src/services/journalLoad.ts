import {subscribeMeals,type MealEntry} from './nutritionService';
import {subscribeWater,type WaterEntry} from './waterService';
import {watchLoad} from './loadState';
export type DailyJournal={meals:MealEntry[];water:WaterEntry[]};
/** Publish totals only when both collections have delivered a result for the same user/day. */
export function watchJournalDay(uid:string,date:string,onData:(day:DailyJournal)=>void,
  onError:(error:unknown)=>void,isCurrent:()=>boolean){
  return watchLoad<DailyJournal>((data,error)=>{
    let meals:MealEntry[]|undefined,water:WaterEntry[]|undefined;
    const stops:(()=>void)[]=[];
    const emit=()=>{if(meals!==undefined&&water!==undefined)data({meals,water});};
    try{
      stops.push(subscribeMeals(uid,date,rows=>{meals=rows;emit();},error));
      stops.push(subscribeWater(uid,date,rows=>{water=rows;emit();},error));
    }catch(error){stops.forEach(stop=>stop());throw error;}
    return ()=>stops.forEach(stop=>stop());
  },onData,onError,isCurrent);
}
