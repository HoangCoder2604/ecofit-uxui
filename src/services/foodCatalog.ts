import type { Food as JournalFood } from './foodCalculations';

// Keep the original two USDA identifiers and serving definitions for existing journal entries.
// USDA SR28 (2015), NDB 20444 pp.331-333; NDB 20445 pp.334-336.
const url = 'https://www.ars.usda.gov/ARSUserFiles/80400535/Data/SR/SR28/reports/sr28fg20.pdf';
export const FOOD_CATALOG: readonly JournalFood[] = [
  {
    id:'usda-sr28-20444', name:'Gạo trắng hạt dài, khô', state:'raw',
    per100g:{calories:365,proteinGrams:7.13,carbsGrams:79.95,fatGrams:0.66},
    servingGrams:185,servingLabel:'1 cup gạo khô (USDA)',
    source:{title:'USDA SR28 • NDB 20444 • gạo sống, không tăng cường',url:url+'#page=331',accessedAt:'2026-12-13'},
  },
  {
    id:'usda-sr28-20445',name:'Cơm trắng hạt dài, không muối',state:'cooked',
    per100g:{calories:130,proteinGrams:2.69,carbsGrams:28.17,fatGrams:0.28},
    servingGrams:158,servingLabel:'1 cup cơm chín (USDA)',
    source:{title:'USDA SR28 • NDB 20445 • cơm chín, không muối',url:url+'#page=334',accessedAt:'2026-12-13'},
  },
];

export const states = {
  raw: 'Tươi / sống', cooked: 'Đã nấu', dry: 'Khô', ready: 'Dùng ngay', portion: 'Suất ước tính',
};
export type Macros = Record<'calories'|'proteinGrams'|'carbsGrams'|'fatGrams', number>;
export type Conversion = {
  inputId?:string;
  base?:{name:string; vnd100:number; url?:string};
  ediblePct:number; yieldPct:number; reference:string;
};
type Quote = {
  outOfStock?:true;
  benchmark?:{name:string; vnd:number; grams:number; url:string; note:string};
  conversion?:Conversion;
  packLabel?: string;
  product?: string;
  kind?: 'estimate'|'personal'; seller: string; vnd: number; observed: string|null; checked: string;
  unit: 'portion'|'package'; packageGrams: number|null;
  sourceCheckedAt?: string|null; collectedAt?: string|null;
};
// Describes the shared catalog, never a user's local price override.
export type FoodEvidence = {
  nutrition: 'sr28'|'recipe';
  nutritionCheckedAt: string;
  allergens: 'manual'|'ingredients';
  price: 'listing'|'assumption'|'recipeCost'|'conversion'|'benchmark';
};
export const roles = { main:'Món chính', side:'Món thêm', drink:'Đồ uống', ingredient:'Nguyên liệu' };
export const allergenLabels = ['trứng','sữa','đậu phộng','đậu nành','mè','lúa mì','cá','giáp xác',
  'nhuyễn thể','hạt cây','yến mạch','cần tây'] as const;
type AllergenLabel=typeof allergenLabels[number];
type ReviewScope='ingredient'|'label'|'recipe'|'menu';
// Independent minimums by USDA ingredient ID. A remote edit must not erase a
// warning even if the uploader removes it from every dependent dish as well.
const requiredLabels:Record<AllergenLabel,string>={
  'trứng':'20409 20510 01123 01124 01138 01140 01128 01129 01132',
  'sữa':'01211 01116 01117 01095 01009 01001 01026',
  'đậu phộng':'16087 16390 16098','đậu nành':'16108 16129 16426 16427 16120 16123 04044',
  'mè':'12023 04058','lúa mì':'20409 20510 18029 18069 18075 16123 20121',
  'cá':'15008 15236 15261 15009 15237 15262 15121 06179 15047 15089',
  'giáp xác':'15149 15151','nhuyễn thể':'15175 15176','hạt cây':'12087 12061',
  'yến mạch':'20038','cần tây':'11143',
};
const minimums=new Map<string,AllergenLabel[]>();
for(const label of allergenLabels) for(const id of requiredLabels[label].split(' ')){
  minimums.set(id,[...(minimums.get(id)??[]),label]);
}
// Products needing a separate package or recipe check, including foods with
// no currently tagged allergen. Price proxies do not establish ingredients.
const checkLabel=new Set((
  '20133 16082 20409 20038 20134 20510 18029 18069 18075 20121 07024 07029 '+
  '15121 15089 15176 01128 01132 01211 01116 01117 01095 01009 01001 01026 '+
  '16390 16129 16426 16427 16120 06179 16123 04044 04053 04582 04058 16098 '+
  '12037 12061 12087 12117 11989 09298 19165'
).split(' '));
export type Food = Macros & {
  evidence?: FoodEvidence;
  allergenReview?:{scope:ReviewScope;checkedAt:string};
  role:keyof typeof roles; allergenStatus:'unverified';
  id: string; name: string; category: string; state: keyof typeof states;
  grams: number; source: string; allergens: string[]; price: Quote|null;
  parts?: {id:string; grams:number}[];
};
export type Catalog = {
  schemaVersion?: 1;
  version: number; region:'VN-DN'; updatedAt:string; sources:Record<string,string>; foods:Food[];
};
const text = (v:unknown): v is string => typeof v === 'string' && !!v.trim();
const positive = (v:number) => Number.isFinite(v) && v>0 && v<=10000;
const date = (v:string) => text(v) && /^\d{4}-\d{2}-\d{2}$/.test(v) &&
  Number.isFinite(Date.parse(v)) && new Date(v).toISOString().slice(0,10)===v;
const metrics = ['calories','proteinGrams','carbsGrams','fatGrams'] as const;

export function reviewScope(f:Food):ReviewScope {
  if(f.parts) return f.evidence?.price==='listing'?'menu':'recipe';
  return checkLabel.has(f.id)?'label':'ingredient';
}

export function allergenDetails(food:Food,catalog:Catalog){
  const ingredients=food.parts
    ? catalog.foods.filter(f=>food.parts!.some(p=>p.id===f.id))
    : [food];
  const warnings=food.allergens.map(label=>({
    label,ingredients:ingredients.filter(f=>f.allergens.includes(label)).map(f=>f.name),
  }));
  const check=ingredients.filter(f=>reviewScope(f)==='label').map(f=>f.name);
  return {warnings,check,scope:reviewScope(food),checkedAt:food.allergenReview?.checkedAt};
}

function validEvidence(f:Food,updatedAt:string) {
  const e=f.evidence, p=f.price;
  if (!e || !p || !date(e.nutritionCheckedAt) || e.nutritionCheckedAt>updatedAt) return false;
  if (f.parts) {
    if (e.nutrition!=='recipe' || e.allergens!=='ingredients') return false;
  } else if (e.nutrition!=='sr28' || e.allergens!=='manual' || !/^\d{5}$/.test(f.id)) return false;
  const {sourceCheckedAt, collectedAt}=p;
  if (p.kind==='estimate') {
    const basis=f.parts?'recipeCost':p.conversion?'conversion':p.benchmark?'benchmark':'assumption';
    return e.price===basis && (f.parts || p.packageGrams===100)
      && sourceCheckedAt===null && collectedAt===null;
  }
  if (e.price!=='listing' || p.seller==='sr28') return false;
  if (collectedAt!==null && (!collectedAt || !date(collectedAt) || collectedAt>p.checked)) return false;
  return sourceCheckedAt===null || (!!sourceCheckedAt && date(sourceCheckedAt) && sourceCheckedAt<=(collectedAt??p.checked));
}

// Keep historical menu observations for the existing planner, but do not
// present them as confirmation by the vendor.
export function priceDates(food:Food) {
  const p=food.price;
  if (!p || p.kind) return '';
  return [
    p.sourceCheckedAt ? 'Nguồn kiểm tra '+p.sourceCheckedAt : 'Chưa rõ ngày nguồn kiểm tra',
    p.collectedAt && 'Thu thập '+p.collectedAt,
    'EcoFit rà soát '+p.checked,
  ].filter(Boolean).join(' · ');
}

export function isCatalog(value:unknown,personalPrices=false): value is Catalog {
  let c=value as Catalog;
  const personal=new Set<string>();
  // Local overrides retain source evidence; remote callers always use the strict default.
  if(personalPrices&&Array.isArray(c?.foods))c={...c,foods:c.foods.map(f=>{
    if(f?.price?.kind!=='personal')return f;
    personal.add(f.id);
    const kind=f.evidence?f.evidence.price==='listing'?undefined:'estimate':f.price.seller==='ecofit'?'estimate':undefined;
    return {...f,price:{...f.price,kind}};
  })};
  if (!c || c.region!=='VN-DN' || !Number.isSafeInteger(c.version) || c.version<2 ||
      (c.version>=5 ? c.schemaVersion!==1 : c.schemaVersion!==undefined) ||
      !date(c.updatedAt) || !c.sources || Array.isArray(c.sources) || !Object.hasOwn(c.sources,'sr28') ||
      !Object.values(c.sources).every(url=>text(url)&&url.startsWith('https://')) ||
      !Array.isArray(c.foods) || !c.foods.length) return false;
  const index=new Map<string, Food>();
  for(const f of c.foods) {
    if (!f || !text(f.id) || index.has(f.id) || !text(f.name) || !text(f.category) ||
        !text(f.source) || !text(f.state) || !Object.hasOwn(states,f.state) ||
        !positive(f.grams) || !Array.isArray(f.allergens) || !f.allergens.every(text) ||
        !metrics.every(k=>Number.isFinite(f[k]) && f[k]>=0 && f[k]<=f.grams*(k==='calories'?10:1))) return false;
    // Allow independent rounding of all three macronutrients to two decimals.
    if (f.proteinGrams+f.carbsGrams+f.fatGrams>f.grams+0.02) return false;
    if (!text(f.role) || !Object.hasOwn(roles,f.role) || (f.role==='ingredient')!==!f.parts ||
        f.allergenStatus!=='unverified' || f.allergens.some(a=>!allergenLabels.some(label=>label===a))) return false;
    if (f.state==='portion' ? !Array.isArray(f.parts)||!f.parts.length : f.grams!==100 || f.parts!==undefined) return false;
    const p=f.price;
    if(p?.benchmark!==undefined){
      const b=p.benchmark;
      if(!b || p.kind!=='estimate'||p.conversion!==undefined||f.parts||p.packageGrams!==100||
        !text(b.url)||!b.url.startsWith('https://')||!text(b.name)||!text(b.note)||
        !Number.isSafeInteger(b.vnd)||b.vnd<=0||!positive(b.grams)||
        (Math.round(b.vnd*100/b.grams)!==p.vnd && !personal.has(f.id))) return false;
    }
    if (p!==null && (!p || !text(p.seller) ||
        (p.outOfStock!==undefined && (p.outOfStock!==true || f.parts || !(p.product||p.benchmark||p.conversion?.base))) ||
        (p.packLabel!==undefined && (p.unit!=='package'||!p.product||!text(p.packLabel)||p.packLabel.length>25)) ||
        (p.product!==undefined && (!text(p.product) || p.product.length>120 || p.kind!==undefined || !p.observed)) ||
        (p.kind==='estimate'
          ? p.seller!=='ecofit'||p.observed!==null
          : p.kind!==undefined||p.seller==='ecofit'||!Object.hasOwn(c.sources,p.seller)) ||
        !Number.isSafeInteger(p.vnd) || p.vnd<=0 || p.vnd>99999999 || !date(p.checked) || p.checked>c.updatedAt ||
        (p.observed!==null && (!date(p.observed)||p.observed>p.checked)) ||
        (f.parts ? p.unit!=='portion'||p.packageGrams!==null :
          p.unit!=='package'||p.packageGrams===null||!positive(p.packageGrams)))) return false;
    if (c.schemaVersion===1 && (!validEvidence(f,c.updatedAt) ||
        new Set(f.allergens).size!==f.allergens.length || f.id!==f.id.trim())) return false;
    if(c.version>=10){
      const review=f.allergenReview;
      if(!review || review.scope!==reviewScope(f) || !date(review.checkedAt) ||
        review.checkedAt>c.updatedAt || review.checkedAt<f.evidence!.nutritionCheckedAt ||
        minimums.get(f.id)?.some(label=>!f.allergens.includes(label))) return false;
    }
    index.set(f.id,f);
  }
  for (const f of c.foods) {
    const conversion=f.price?.conversion;
    if(conversion!==undefined){
      if(!conversion || f.parts || f.price?.kind!=='estimate' || f.price.packageGrams!==100) return false;
      const {inputId,base,ediblePct,yieldPct,reference}=conversion;
      if(!text(reference)||reference.length>140||!positive(ediblePct)||ediblePct>100||
        !positive(yieldPct)||yieldPct>500) return false;
      let cost:number;
      if(inputId!==undefined){
        const input=index.get(inputId);
        if(base!==undefined || !input || input.parts || !input.price?.packageGrams || input.price.conversion) return false;
        cost=input.price.vnd*100/input.price.packageGrams;
      }else{
        if(!base || !text(base.name) || !Number.isSafeInteger(base.vnd100) || base.vnd100<=0 ||
          (base.url!==undefined && (!text(base.url)||!base.url.startsWith('https://')))) return false;
        cost=base.vnd100;
      }
      if(Math.round(cost*10000/(ediblePct*yieldPct))!==f.price.vnd && !personal.has(f.id)) return false;
    }
    if (!f.parts) continue;
    if (!f.parts.every(p=>p && positive(p.grams) && index.has(p.id) && !index.get(p.id)?.parts) ||
        f.parts.reduce((sum,p)=>sum+p.grams,0)!==f.grams) return false;
    for (const key of metrics) {
      const total=f.parts.reduce((sum,p)=>sum+index.get(p.id)![key]*p.grams/100,0);
      if (Math.abs(total-f[key])>0.00501) return false;
    }
    if (f.parts.some(p=>index.get(p.id)!.allergens.some(a=>!f.allergens.includes(a)))) return false;
    if (c.schemaVersion===1) {
      if (new Set(f.parts.map(p=>p.id)).size!==f.parts.length ||
          f.allergens.some(a=>!f.parts!.some(p=>index.get(p.id)!.allergens.includes(a)))) return false;
      if (f.evidence?.price==='recipeCost') {
        let cost=0;
        for (const part of f.parts) {
          const price=index.get(part.id)!.price;
          if (!price?.packageGrams) return false;
          cost+=price.vnd*part.grams/price.packageGrams;
        }
        if (Math.ceil(cost/500)*500!==f.price?.vnd && !personal.has(f.id)) return false;
      }
    }
  }
  return true;
}

export function portion(food:Food, grams:number):Macros {
  if (!positive(grams)) throw new RangeError('Khối lượng phải lớn hơn 0 và không quá 10.000 g.');
  const scale=(v:number)=>Math.round(v*grams/food.grams*100)/100;
  return {calories:scale(food.calories),proteinGrams:scale(food.proteinGrams),
    carbsGrams:scale(food.carbsGrams),fatGrams:scale(food.fatGrams)};
}

function words(s:string):string[] {
  return s.normalize('NFC').toLowerCase().match(/[a-z0-9à-öø-ÿăđĩũơưạ-ỹ]+/g)??[];
}
function fold(s:string) {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d');
}
// Only compare whole servings. Missing prices, bulk products and extras never count as meals.
export function isBudgetMeal(food:Food,limit:number) {
  return Number.isFinite(limit) && food.role==='main' && food.price?.unit==='portion' &&
    (food.price.observed!==null || !!food.price.kind) && food.price.vnd>0 && food.price.vnd<=limit;
}

// No restaurant in v2 has supplied a complete allergen declaration.
export function restrictionStatus(food:Food,avoid:string[],avoidIngredientIds:string[]=[]) {
  if (avoid.some(a=>food.allergens.includes(a)) ||
      avoidIngredientIds.some(id=>food.id===id || food.parts?.some(p=>p.id===id))) return 'excluded';
  if (avoid.length || avoidIngredientIds.length) return 'unverified';
  return 'unrestricted';
}

export type PriceRange={min:number;max:number};
export function formatPriceInput(value:string) {
  const digits=value.replace(/\D/g,'').replace(/^0+(?=\d)/,'');
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g,'.');
}

export function readPriceRange(low:string,high:string):{range?:PriceRange;warning?:string} {
  if(!low&&!high) return {};
  if(!low||!high) return {warning:low?'Nhập thêm giá tối đa.':'Nhập thêm giá tối thiểu.'};
  const min=Number(low.replace(/\./g,''));
  const max=Number(high.replace(/\./g,''));
  if(![min,max].every(v=>Number.isSafeInteger(v)&&v>=0)) return {warning:'Hãy nhập số tiền hợp lệ.'};
  if(min>max) return {warning:'Giá tối thiểu không được lớn hơn giá tối đa.'};
  return {range:{min,max}};
}

export function searchFoods(c:Catalog,query:string,filter?:number|PriceRange) {
  const tokens=words(query);
  const terms=tokens.map(word=>({word,accented:word!==fold(word)}));
  const hits:{food:Food;rank:number}[]=[];
  const partial:typeof hits=[];
  for(const f of c.foods){
    // Numeric callers still request a main-course cap. The picker compares displayed prices.
    if (typeof filter==='number') {
      if(!isBudgetMeal(f,filter)) continue;
    } else if(filter && (!f.price || f.price.vnd<filter.min || f.price.vnd>filter.max)) continue;
    if(!terms.length){hits.push({food:f,rank:0});continue;}
    const name=words(f.name);
    const all=name.concat(words(f.category+' '+states[f.state]));
    const plain=all.map(fold);
    // Complete words only, except the last word while typing. Keep accents
    // supplied by the user so that "cá" does not also return "cà".
    const match=terms.map(({word,accented},i)=>{
      const list=accented?all:plain;
      const exact=list.indexOf(word);
      if(exact>=0 || i!==terms.length-1) return exact;
      return list.findIndex(w=>w.startsWith(word));
    });
    if(match.includes(-1)) continue;
    const exactName=terms.length===name.length &&
      terms.every(({word,accented},i)=>word===(accented?name[i]:plain[i]));
    const last=terms[terms.length-1];
    const prefix=(last.accented?all:plain)[match[match.length-1]]!==last.word;
    const rank=exactName?0:match.some(i=>i>=name.length)?2:1;
    (prefix?partial:hits).push({food:f,rank});
  }
  return (hits.length?hits:partial).sort((a,b)=>(filter===undefined?0:a.food.price!.vnd-b.food.price!.vnd) ||
    a.rank-b.rank || Number(!!b.food.parts)-Number(!!a.food.parts)).map(hit=>hit.food);
}

type Storage = {getItem:(key:string)=>Promise<string|null>; setItem:(key:string,data:string)=>Promise<void>};
// Firestore may reorder map keys. Lists (including food order) are significant.
function sameContent(a:unknown,b:unknown):boolean {
  if(a===b)return true;
  if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false;
  const left=a as Record<string,unknown>,right=b as Record<string,unknown>;
  const keys=Object.keys(left);
  return keys.length===Object.keys(right).length &&
    keys.every(k=>Object.hasOwn(right,k)&&sameContent(left[k],right[k]));
}
const commits=new Map<string,Promise<void>>();
export async function refreshCatalog(seed:Catalog,storage:Storage,key:string,
  show:(data:Catalog)=>void,fetchRemote?:()=>Promise<unknown>) {
  let current=seed;
  show(seed);
  async function readSaved(){
    try{
      const saved=JSON.parse(await storage.getItem(key) || 'null');
      if (isCatalog(saved) && saved.version>current.version) {current=saved;show(current);}
    }catch { /* Local JSON remains available on first launch and cache corruption. */ }
  }
  await readSaved();
  if (!fetchRemote) return 'local';
  try {
    const next=await fetchRemote();
    if (!isCatalog(next)) return 'invalid';
    // Serialize only the commit so a slower request cannot overwrite a newer download.
    const commit=(commits.get(key)??Promise.resolve()).then(async()=>{
      await readSaved();
      if(next.version<current.version)return 'older' as const;
      if(next.version===current.version)return sameContent(current,next)?'unchanged' as const:'conflict' as const;
      try{await storage.setItem(key,JSON.stringify(next));}catch{return 'cache-error' as const;}
      show(next);
      return 'updated' as const;
    });
    const done=commit.then(()=>{},()=>{});
    commits.set(key,done);
    try{return await commit;}finally{if(commits.get(key)===done)commits.delete(key);}
  } catch {return 'offline';}
}

/** Convert a whole dish or 100 g ingredient to the journal's unrounded basis. */
export function journalFood(catalog:Catalog,f:Food):JournalFood {
  const per100g = {
    calories:f.calories*100/f.grams, proteinGrams:f.proteinGrams*100/f.grams,
    carbsGrams:f.carbsGrams*100/f.grams, fatGrams:f.fatGrams*100/f.grams,
  };
  const reference=FOOD_CATALOG.find(row=>row.id==='usda-sr28-'+f.id);
  return {
    id:f.id,name:f.name,state:f.state,per100g,
    servingGrams:f.parts?f.grams:reference?.servingGrams,
    servingLabel:f.parts?'1 suất ('+f.grams+' g)':reference?.servingLabel,
    source:{
      title:(f.parts?'EcoFit v'+catalog.version+' · '+f.name+' · công thức ước tính từ USDA SR28':
        'USDA SR28 · '+f.id+' · '+f.source).slice(0,200),
      url:catalog.sources.sr28,accessedAt:f.evidence?.nutritionCheckedAt??catalog.updatedAt,
    },
  };
}
