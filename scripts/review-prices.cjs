// Read-only. Example: node scripts/review-prices.cjs 2026-12-14 --list
const load=require('./load-typescript.cjs');
const {reviewPrices,priceWindowDays,suggest}=load('src/services/budget.ts');
const {vietnamDateKey}=load('src/services/vietnamDate.ts');
const {isCatalog}=load('src/services/foodCatalog.ts');
const catalog=require('../src/data/foods.json');
const args=process.argv.slice(2);
const today=args.find(s=>!s.startsWith('--'))??vietnamDateKey();
if(!/^\d{4}-\d{2}-\d{2}$/.test(today) || !Number.isFinite(Date.parse(today)) ||
    new Date(today).toISOString().slice(0,10)!==today) throw Error('Ngày không hợp lệ, dùng YYYY-MM-DD');
if(!isCatalog(catalog)) throw Error('Danh mục không hợp lệ');
const reviews=reviewPrices(catalog,today);
const counts={},attention=[];
for(const food of catalog.foods){
  const {status,stamp}=reviews.get(food.id);
  counts[status]=(counts[status]??0)+1;
  const remaining=stamp?priceWindowDays-(Date.parse(today)-Date.parse(stamp))/86400000:null;
  if(status!=='current'||(remaining!==null&&remaining<=14)){
    attention.push({id:food.id,name:food.name,status,stamp,remaining,
      source:catalog.sources[food.price.seller]??food.price.seller});
  }
}
const minimum=buyOnly=>{
  const {minimum}=suggest(catalog,{today,buyOnly,budget:1,target:0,unrestricted:true});
  return Number.isFinite(minimum)?minimum:null;
};
console.log(JSON.stringify({today,version:catalog.version,counts,
  minimumVnd:{mixed:minimum(false),buyOnly:minimum(true)},
  attentionCount:attention.length,attention:args.includes('--list')?attention:undefined},null,2));
