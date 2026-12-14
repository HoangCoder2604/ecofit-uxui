import type {Catalog,Food} from './foodCatalog';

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
type Plan={meals:Meal[];total:number;kcal:number;score:number};
type Options={budget:number;target:number;unrestricted:boolean;buyOnly:boolean;today:string};
const morning=/^(bm-|xoi-|cuon-|yen-mach|banh-cuon)/;
const planLimit=20;
const comparePlans=(a:Plan,b:Plan)=>a.score-b.score||a.total-b.total;
export function suggest(c:Catalog,o:Options) {
  const plans:Plan[]=[];
  let minimum=Infinity;
  if(!o.unrestricted || !validPrice(o.budget)) return {plans,minimum};
  const day=Date.parse(o.today);
  const eligible=c.foods.filter(f=>{
    const p=f.price;
    if(f.role!=='main'||!f.parts||p?.unit!=='portion'||!validPrice(p.vnd)) return false;
    if(o.buyOnly && p.seller==='ecofit') return false;
    if(p.kind==='personal') return true;
    const stamp=p.kind==='estimate'?p.checked:p.observed;
    const age=stamp?day-Date.parse(stamp):NaN;
    return age>=0 && age<=90*86400000;
  });
  const breakfast=eligible.filter(f=>morning.test(f.id));
  const mains=eligible.filter(f=>!morning.test(f.id));
  const families=mains.map(f=>f.id.split('-')[0]);
  const major=mains.map(f=>new Set(f.parts!.filter(p=>p.grams>=40).map(p=>p.id)));
  // The lunch/dinner penalty is independent of breakfast. Compute it once per pair.
  const penalties=mains.map((b,i)=>mains.map((_,j)=>i<j && (families[i]===families[j] ||
    b.parts!.some(p=>p.grams>=40 && major[j].has(p.id))) ? 0.06 : 0));
  // Evaluate a unique trio once. Optionally add one paid serving to lunch or dinner.
  for(const a of breakfast) for(let i=0;i<mains.length;i++) for(let j=i+1;j<mains.length;j++){
    const b=mains[i],d=mains[j];
    const base=a.price!.vnd+b.price!.vnd+d.price!.vnd;
    minimum=Math.min(minimum,base);
    if(base>o.budget) continue;
    const penalty=penalties[i][j];
    let best:Plan|undefined;
    for(const extra of o.target>0?[null,b,d]:[null]){
      const total=base+(extra?.price?.vnd??0);
      if(total>o.budget) continue;
      const kcal=a.calories+b.calories+d.calories+(extra?.calories??0);
      const delta=o.target>0?Math.abs(kcal-o.target)/o.target:0;
      const score=delta+0.12*total/o.budget+penalty;
      // Later ties stay behind earlier trios, as in the original stable sort.
      if(plans.length===planLimit){
        const last=plans[planLimit-1];
        if(score>last.score || (score===last.score && total>=last.total)) continue;
      }
      if(!best||score<best.score){
        const meals=[a,b,d].map(food=>{
          const count=food===extra?2:1;
          return {food,count,cost:food.price!.vnd*count};
        });
        best={meals,total,kcal,score};
      }
    }
    if(best){
      let pos=plans.length;
      while(pos>0 && comparePlans(best,plans[pos-1])<0) pos--;
      plans.splice(pos,0,best);
      if(plans.length>planLimit) plans.pop();
    }
  }
  return {plans,minimum};
}
