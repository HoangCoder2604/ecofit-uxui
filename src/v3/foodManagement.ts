import type {Food as CatalogFood} from '../services/foodCatalog';
import {entries,number,isDay,readData,emptyData,validateForm,SCREENS,type Entry,type LocalData,type FormBlock} from './model';
export function price100(f:CatalogFood):number|null{
 const p=f.price;if(!p||p.outOfStock||!Number.isFinite(p.vnd)||p.vnd<0)return null;
 const g=p.unit==='portion'?f.grams:p.packageGrams;
 return typeof g==='number'&&Number.isFinite(g)&&g>0?p.vnd*100/g:null;
}
export function expiryRows(list:Entry[],today:string){return list.filter(r=>isDay(r.values.expiry||'')&&isDay(today)).map(r=>({id:r.id,name:r.values.name,expiry:r.values.expiry,days:Math.round((Date.parse(r.values.expiry)-Date.parse(today))/86400000)})).sort((a,b)=>a.days-b.days);}
const norm=(s:string)=>s.normalize('NFC').trim().replace(/\s+/g,' ').toLocaleLowerCase('vi');
export function pantryMatches(recipe:Entry,pantry:Entry[],today:string){
 try{const items:unknown=JSON.parse(recipe.values.items);if(!Array.isArray(items)||!items.length||items.length>6)return null;const required=new Map<string,{name:string;grams:number}>();
 for(const i of items){if(!i||typeof i.name!=='string'||!i.name.trim()||typeof i.quantityGrams!=='number'||!Number.isFinite(i.quantityGrams)||i.quantityGrams<=0)return null;const key=norm(i.name);required.set(key,{name:i.name,grams:(required.get(key)?.grams??0)+i.quantityGrams});}
 const available=new Map<string,number>();for(const row of pantry){const n=number(row.values.grams);if(!row.values.name||!Number.isFinite(n)||n<=0||!isDay(row.values.expiry||'')||row.values.expiry<today)continue;const key=norm(row.values.name);available.set(key,(available.get(key)??0)+n);}
 const missing=[...required].filter(([k,v])=>(available.get(k)??0)<v.grams).map(([,v])=>v.name);return {total:required.size,have:required.size-missing.length,missing};
 }catch{return null;}
}
export function microTotals(rows:Entry[],day:string){const totals=new Map<string,number>();for(const r of rows){const n=number(r.values.amount);if(r.values.date===day&&r.values.nutrient&&Number.isFinite(n)&&n>=0)totals.set(r.values.nutrient,(totals.get(r.values.nutrient)??0)+n);}return [...totals].map(([name,amount])=>({name,amount}));}
export const FOOD_COLLECTIONS=['pantry','micros','waste'] as const;
export type FoodRecords=Record<typeof FOOD_COLLECTIONS[number],Entry[]>;
export function foodRecords(data:LocalData):FoodRecords{return {pantry:entries(data,'pantry'),micros:entries(data,'micros'),waste:entries(data,'waste')};}
export function parseFoodRecords(raw:string):FoodRecords{
 if(raw.length>200000)throw Error('Bản sao vượt giới hạn.');const v:unknown=JSON.parse(raw);
 if(!v||typeof v!=='object'||Array.isArray(v)||Object.keys(v).length!==3||!FOOD_COLLECTIONS.every(k=>Object.prototype.hasOwnProperty.call(v,k)))throw Error('Bản sao không hợp lệ.');
 const data=readData(JSON.stringify({...emptyData(),records:v}));
 for(const k of FOOD_COLLECTIONS){const f=SCREENS.flatMap(s=>s.blocks).find((b):b is FormBlock=>b.kind==='form'&&b.collection===k);if(!f)throw Error('Thiếu định nghĩa bản ghi.');const ids=new Set<string>();for(const r of entries(data,k)){if(!r.id||r.id.length>120||ids.has(r.id)||!Number.isFinite(Date.parse(r.created)))throw Error('Bản ghi không hợp lệ.');ids.add(r.id);const parsed=validateForm(f,r.values,'9999-12-31');if(Object.keys(r.values).length!==Object.keys(parsed).length||Object.keys(parsed).some(key=>r.values[key]!==parsed[key]))throw Error('Giá trị bản ghi không hợp lệ.');}}
 return foodRecords(data);
}
export function replaceFoodRecords(data:LocalData,records:FoodRecords):LocalData{return {...data,records:{...data.records,...parseFoodRecords(JSON.stringify(records))}};}
