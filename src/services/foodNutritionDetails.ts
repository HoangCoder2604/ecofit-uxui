import type {DiaryFood} from './mealDiaryModel';
import {MEAL_TYPE_LABELS,FOOD_STATE_LABELS} from './foodCalculations';

const fields=[
  {key:'calories',label:'Năng lượng',unit:'kcal'},
  {key:'carbsGrams',label:'Carbs',unit:'g'},
  {key:'fatGrams',label:'Fat',unit:'g'},
  {key:'proteinGrams',label:'Protein',unit:'g'},
] as const;
const macros=[{key:'carbsGrams',label:'Carbs',color:'#2dd4bf',factor:4},
  {key:'fatGrams',label:'Fat',color:'#d8a6ff',factor:9},
  {key:'proteinGrams',label:'Protein',color:'#ffc15c',factor:4}] as const;
const known=(value:unknown):value is number=>typeof value==='number'&&Number.isFinite(value)&&value>=0;

export function foodNutritionDetails(food:DiaryFood){
  const basis=food.itemIndex==null?food.entry.basis:food.entry.items?.[food.itemIndex]?.basis;
  const values=food.nutrients;
  const rows=fields.flatMap(field=>known(values[field.key])?[{...field,value:values[field.key],per100g:known(basis?.per100g[field.key])?basis!.per100g[field.key]:null}]:[]);
  const energy=macros.map(m=>known(values[m.key])?values[m.key]*m.factor:null);
  const total=energy.every(v=>v!=null)?energy.reduce<number>((sum,v)=>sum+(v??0),0):0;
  const ratios=energy.map(v=>Number.isFinite(total)&&total>0&&v!=null?v/total:null);
  const percentages=ratios.map(r=>r==null?null:Math.floor(r*100));
  if(Number.isFinite(total)&&total>0){
    const remainder=100-percentages.reduce<number>((sum,v)=>sum+(v??0),0);
    const order=ratios.map((r,index)=>({index,fraction:r!*100-percentages[index]!})).sort((a,b)=>b.fraction-a.fraction||a.index-b.index);
    for(let i=0;i<remainder;i++){const index=order[i].index;percentages[index]=(percentages[index]??0)+1;}
  }
  return {
    name:food.name,dateKey:food.entry.dateKey,mealLabel:MEAL_TYPE_LABELS[food.entry.mealType],
    grams:known(food.grams)&&food.grams>0?food.grams:null,
    calories:known(values.calories)?values.calories:null,
    macros:macros.map((m,index)=>({...m,value:known(values[m.key])?values[m.key]:null,ratio:ratios[index],percent:percentages[index]})),
    rows,hasBasis:!!basis,state:basis?FOOD_STATE_LABELS[basis.state]:null,
    source:basis?.source??null,
  };
}
/** Reject a stale selection instead of displaying another food after a reorder/account switch. */
export function foodDetailIdentity(food:DiaryFood){return JSON.stringify(foodNutritionDetails(food));}
