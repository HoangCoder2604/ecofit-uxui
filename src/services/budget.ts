import type {Catalog,Food} from './foodCatalog';

export type Prices=Record<string,number>;
export const priceKey=(f:Food)=>f.id+':'+(f.price?.packageGrams??'portion');
export const money=(n:number)=>n.toLocaleString('vi-VN')+' đ';
export const validPrice=(n:number)=>Number.isSafeInteger(n)&&n>0&&n<=99999999;
export const vendors:Record<string,string>={
  hanh:'Hạnh Vegan',cuon203:'Bánh Cuốn Nóng 203',sen:'Bếp Mẹ Sen',
  daHuong:'Cơm Dạ Hương',bich:'Mì Quảng Bích',ly:'Cơm Gà 9 Ly',
  choux:'Xôi Mẹ Choux',tuyloan:'HTX Túy Loan',anhquan:'Anh Quân Bakery',
};
export function sourceLabel(f:Food){
  const p=f.price;
  if(!p) return 'Chưa có giá';
  if(p.kind==='personal') return 'Giá của bạn';
  if(p.conversion) return 'Quy đổi · ước tính';
  if(p.benchmark) return 'Tham chiếu · ước tính';
  if(p.kind==='estimate') return f.parts?'Tự nấu · ước tính':'EcoFit ước tính';
  if(p.seller.startsWith('nongpro-')) return 'NongPro';
  if(p.seller.startsWith('beanmart-')) return 'BeanMart';
  return p.seller.startsWith('danavi-')?'DanaviMart':vendors[p.seller]??p.seller;
}

export function priceUnit(f:Food) {
  const p=f.price;
  if(!p) return '';
  if(p.unit==='portion') return 'suất';
  return p.packLabel ? p.packLabel+' (≈ '+p.packageGrams+' g)' : p.packageGrams+' g';
}

export function conversionNote(f:Food,c:Catalog){
  const b=f.price?.benchmark;
  if(b && f.price?.kind==='estimate') return 'Tham chiếu '+b.name+' · '+money(b.vnd)+
    ' cho khoảng '+b.grams+' g dùng được. '+b.note+'. Giá tại Đà Nẵng có thể khác.';
  const x=f.price?.conversion;
  if(!x || f.price?.kind!=='estimate') return '';
  const input=c.foods.find(item=>item.id===x.inputId);
  const name=input?.name??x.base?.name;
  const grams=1000000/(x.ediblePct*x.yieldPct);
  const label=input?sourceLabel(input):x.base?.url?'giá tham khảo':'giá giả định';
  return '100 g thành phẩm cần khoảng '+grams.toLocaleString('vi-VN',{maximumFractionDigits:1})+
    ' g '+name+' ('+label+'). Phần dùng được '+x.ediblePct+'%, khối lượng sau chế biến bằng '+
    x.yieldPct+'% so với phần này. '+x.reference+'. Chưa tính phụ liệu và nhiên liệu.';
}

export const priceWindowDays=90;
type Review={status:'personal'|'current'|'review'|'expired'|'missing'|'future';stamp?:string;stockWarning?:boolean};
const dayMs=86400000;
const validDay=(day:string)=>/^\d{4}-\d{2}-\d{2}$/.test(day) && Number.isFinite(Date.parse(day))
  && new Date(day).toISOString().slice(0,10)===day;
export const usablePrice=(r:Review)=>['current','personal','review'].includes(r.status);

// The 90-day window uses the observation for menus and the team's check
// for estimates or undated retail packs. Never silently refresh a recipe
// when a single ingredient changes. Its oldest non-personal input governs.
export function reviewPrices(c:Catalog,today:string) {
  const result=new Map<string,Review>();
  const now=validDay(today)?Date.parse(today):NaN;
  function inspect(f:Food):Review {
    const p=f.price;
    if(!p || !validPrice(p.vnd) || !Number.isFinite(now)) return {status:'missing'};
    if(p.kind==='personal') return {status:'personal'};
    const stamp=p.kind==='estimate'?p.checked:p.observed??(p.unit==='package'?p.checked:null);
    if(!stamp || !validDay(stamp)) return {status:'missing'};
    const age=(now-Date.parse(stamp))/dayMs;
    if(age<0) return {status:'future',stamp};
    if(age>priceWindowDays) return {status:'expired',stamp};
    const olderSource=p.sourceCheckedAt && now-Date.parse(p.sourceCheckedAt)>priceWindowDays*dayMs;
    return {status:olderSource?'review':'current',stamp,stockWarning:p.outOfStock};
  }
  for(const f of c.foods) result.set(f.id,inspect(f));
  // Catalog validation restricts conversions to one level, before recipes.
  for(const f of c.foods){
    const id=f.price?.conversion?.inputId;
    if(!id || f.price?.kind!=='estimate') continue;
    const own=result.get(f.id)!;
    if(!usablePrice(own)) continue;
    const input=result.get(id);
    if(!input || !usablePrice(input)) result.set(f.id,input??{status:'missing'});
    else if(input.status!=='personal') result.set(f.id,{
      status:input.status==='review'?'review':own.status,
      stockWarning:input.stockWarning,
      stamp:input.stamp && input.stamp < own.stamp! ? input.stamp : own.stamp,
    });
  }
  for(const f of c.foods){
    if(!f.parts || f.price?.kind!=='estimate') continue;
    let review=result.get(f.id)!;
    if(!usablePrice(review)) continue;
    for(const part of f.parts){
      const input=result.get(part.id);
      if(!input || !usablePrice(input)){review=input??{status:'missing'};break;}
      if(input.status==='review') review={...review,status:'review'};
      if(input.stockWarning) review={...review,stockWarning:true};
      if(input.stamp && input.stamp<review.stamp!) review={...review,stamp:input.stamp};
    }
    result.set(f.id,review);
  }
  return result;
}

export function priceNotice(review:Review) {
  if(review.stockWarning) return 'Nguồn tham khảo báo hết hàng khi tra giá. Hãy kiểm tra lại nơi bán hoặc nhập giá của bạn.';
  switch(review.status){
    case 'expired':return 'Giá quá '+priceWindowDays+' ngày ('+review.stamp+'). Hãy cập nhật giá để dùng cho gợi ý.';
    case 'future':return 'Ngày giá ở tương lai. Đã loại khỏi gợi ý.';
    case 'missing':return 'Thiếu giá hoặc ngày tham khảo. Đã loại khỏi gợi ý.';
    case 'review':return 'Nguồn kiểm tra giá hơn '+priceWindowDays+' ngày trước. Hãy hỏi lại nơi bán.';
    default:return '';
  }
}

export function applyPrices(c:Catalog,prices:Prices):Catalog {
  const foods=c.foods.map(f=>{
    const vnd=prices[priceKey(f)];
    return f.price && validPrice(vnd) ? {...f,price:{...f.price,vnd,kind:'personal' as const}} : f;
  });
  const ingredients=new Map(foods.map(f=>[f.id,f]));
  for(const [i,f] of foods.entries()){
    const x=f.price?.conversion;
    if(!x?.inputId || f.price?.kind!=='estimate') continue;
    const p=ingredients.get(x.inputId)?.price;
    const cost=p?.packageGrams?p.vnd*100/p.packageGrams:NaN;
    const vnd=Math.round(cost*10000/(x.ediblePct*x.yieldPct));
    foods[i]={...f,price:validPrice(vnd)?{...f.price,vnd}:null};
    ingredients.set(f.id,foods[i]);
  }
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
  const reviews=reviewPrices(c,o.today);
  const eligible=c.foods.filter(f=>{
    const p=f.price;
    if(f.role!=='main'||!f.parts||p?.unit!=='portion'||!validPrice(p.vnd)) return false;
    if(o.buyOnly && p.seller==='ecofit') return false;
    return usablePrice(reviews.get(f.id)!);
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
