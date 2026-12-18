import type {MealEntry} from './nutritionService';
import {MEAL_TYPE_LABELS,type MealType} from './foodCalculations';

const mealTypes:MealType[]=['breakfast','lunch','dinner','snack'];
type HomeMeal=Pick<MealEntry,'dateKey'|'mealType'|'name'|'items'>;
/** Subscription order is the saved order. Flatten food items, not the meal's display title. */
export function summarizeHomeMeals(meals:readonly HomeMeal[],dateKey:string){
  return mealTypes.map(mealType=>{
    const names=meals.filter(m=>m.dateKey===dateKey&&m.mealType===mealType).flatMap(m=>
      m.items?.length?m.items.map(item=>item.name):[m.name]
    ).map(name=>name.trim()).filter(Boolean);
    const firstName=names[0]??'',additional=Math.max(0,names.length-1);
    const suffix=additional?`và ${additional} món khác`:'';
    return {mealType,label:MEAL_TYPE_LABELS[mealType],firstName,additional,suffix,
      summary:firstName?`${firstName}${suffix?' '+suffix:''}`:'Chưa thêm món'};
  });
}
