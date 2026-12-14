import { buildMeal, quantityInGrams, parseNutritionNumber, type Food, type MealIngredient, type MealInput, type MealType } from './foodCalculations';

export type IngredientDraft = {key:string;name:string;basis:MealIngredient['basis'];amount:string;unit:'g'|'serving';servingGrams?:number;servingLabel?:string};
export function draftFromFood(food:Food,key:string):IngredientDraft {
  return {key,name:food.name,basis:{foodId:food.id,state:food.state,source:food.source,per100g:food.per100g,...(food.servingGrams?{servingGrams:food.servingGrams}:{})},
    amount:'100',unit:'g',...(food.servingGrams?{servingGrams:food.servingGrams,servingLabel:food.servingLabel}:{})};
}
export function restoreIngredientDrafts(initial:MealInput|undefined,catalog:readonly Food[]):IngredientDraft[] {
  const items=initial?.items ?? (initial?.basis && initial.quantityGrams ? [{name:initial.name,quantityGrams:initial.quantityGrams,basis:initial.basis}] : []);
  return items.map((item,index)=>{
    const food=catalog.find(f=>f.id===item.basis.foodId);
    return {key:`saved-${index}`,name:item.name,basis:item.basis,amount:String(item.quantityGrams),unit:'g',
      ...((item.basis.servingGrams??food?.servingGrams)?{servingGrams:item.basis.servingGrams??food?.servingGrams,servingLabel:food?.servingLabel}:{})};
  });
}
export function ingredientFromDraft(draft:IngredientDraft):MealIngredient {
  return {name:draft.name,basis:draft.basis,quantityGrams:quantityInGrams(parseNutritionNumber(draft.amount),draft.unit,draft.servingGrams)};
}
export function mealFromDrafts(name:string,mealType:MealType,drafts:IngredientDraft[]):MealInput {
  return buildMeal(name,mealType,drafts.map(ingredientFromDraft));
}
export function searchFoods(catalog:readonly Food[],query:string):Food[] {
  const normalize=(text:string)=>text.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').replace(/Đ/g,'D').toLowerCase().trim();
  const needle=normalize(query);
  return catalog.filter(food=>normalize(food.name).includes(needle));
}

export function draftFromSelection(selection:{food:Food;quantityGrams:number},key:string):IngredientDraft {
  return {...draftFromFood(selection.food,key),amount:String(selection.quantityGrams),unit:'g'};
}
