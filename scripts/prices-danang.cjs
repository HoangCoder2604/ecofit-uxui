// VND per listed pack. Rechecked against DanaviMart and HTX Tuy Loan on 14 Dec.
const products = {
  '20444':'Gạo ST21','20036':'Gạo lức thơm','20054':'Gạo nếp cái hoa vàng',
  '11352':'Khoai tây','11507':'Khoai lang Nhật','11518':'Khoai môn',
  '15149':'Tôm thẻ','15175':'Mực ống tươi','16080':'Đậu xanh có vỏ Huế Việt',
  '12023':'Mè đen PMT','16087':'Đậu phộng PMT','11090':'Su lơ xanh Đà Lạt',
  '11109':'Búp su trắng','11119':'Cải thảo','11135':'Su lơ trắng',
  '11165':'Ngò rí','11218':'Bầu non','11282':'Hành tây','11291':'Hành lá',
  '11333':'Ớt chuông xanh','11422':'Bí đỏ','11477':'Bí ngòi','11529':'Cà chua',
  '09159':'Chanh tươi không hạt','09266':'Thơm trái','11819':'Ớt đỏ',
  '11003':'Rau dền đỏ Túy Loan','11024':'Khổ qua Túy Loan OCOP','11052':'Đậu cove',
  '11116':'Cải thìa VietGAP Túy Loan','11124':'Cà rốt','11143':'Cần tây',
  '11205':'Dưa leo VietGAP Túy Loan','11209':'Cà tím','11220':'Mướp hương Túy Loan',
  '11250':'Xà lách mỡ Túy Loan','11278':'Đậu bắp','11457':'Bó xôi',
  '11503':'Rau muống nước Túy Loan','11593':'Bí đao chanh Túy Loan OCOP',
  '11677':'Hành tím','11972':'Sả','11080':'Củ dền','11233':'Cải xoăn kale',
  '11251':'Xà lách romaine','11270':'Rau cải bẹ',
};
const listings = {
  'rau-cu-qua': {'11218':14500,'11422':22000,'11477':13500,'11109':12000,'11529':15000,'11119':12500,'09159':12600},
  'rau-cu-qua?page=2': {'11291':9000,'11282':8400,'11507':25000,'11518':15800,'11352':40000,'11165':5200,'11333':12400,'11819':6900},
  'rau-cu-qua?page=3': {'11135':32500,'11090':62000,'09266':14500},
  'gao': {'16087':[40700,450],'16080':[45200,300],'20036':30200,'20054':37200,'20444':[160000,5000],'12023':[14900,100]},
  'thit-thuy-hai-san-cac-loai': {'15175':119700,'15149':52300},
};
module.exports = (foods,sources,date,refuse)=>{
  const find=id=>foods.find(f=>f.id===id);
  for(const [page,items] of Object.entries(listings)){
    const seller='danavi-'+page;
    sources[seller]='https://danavimart.vn/collections/'+page;
    for(const [id,value] of Object.entries(items)){
      const [vnd,packageGrams]=Array.isArray(value)?value:[value,1000];
      if(find(id).price) throw Error('Duplicate '+id);
      find(id).price={seller,vnd,unit:'package',packageGrams,observed:null,checked:date};
    }
  }
  for(const [id,product] of Object.entries(products)){
    const p=find(id).price;
    if(!p || !(p.seller.startsWith('danavi-') || p.seller==='tuyloan')) throw Error('Unexpected vendor '+id);
    Object.assign(p,{product,observed:'2026-12-14',checked:'2026-12-14'});
  }
  require('./quotes-danang.cjs')(foods,sources);
  require('./price-benchmarks.cjs')(find);
  require('./price-conversions.cjs')(find,refuse);
  for(const food of foods){
    if(food.price) continue;
    if(!food.parts) throw Error('Missing ingredient price '+food.id);
    const vnd=Math.ceil(food.parts.reduce((sum,p)=>{
      const price=find(p.id).price;
      return sum+price.vnd*p.grams/price.packageGrams;
    },0)/500)*500;
    if(!Number.isSafeInteger(vnd)||vnd<=0) throw Error('Missing price '+food.id);
    food.price={seller:'ecofit',kind:'estimate',vnd,unit:food.parts?'portion':'package',
      packageGrams:food.parts?null:100,observed:null,checked:date};
  }
};
