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
// Editable assumptions, VND per 100 g of the specified food as prepared.
const assumptions = {
  // Student recipes, 14 Dec. Planning estimates per 100 g, not retail quotes.
  '07024':15000,'10089':25000,'05103':18000,'05028':10000,'11053':4500,
  '11210':4000,'11283':2500,'11478':3500,'11530':2500,'15047':26000,
  '15089':20000,'20121':3000,
  '12037':16000,'12117':8000,'19165':40000,
  '16082':16000,'20409':9000,
  '20445':1500,'20037':1700,'20055':2200,'20510':4500,
  '18029':6000,'18069':8000,'18075':12000,'11168':5000,'11367':5000,
  '11510':3500,'11519':2500,'11134':1500,
  '05062':9500,'05057':8500,'05096':11000,'05091':8500,
  '23562':25000,'05064':14000,'05065':13000,'05098':15500,
  '05099':14500,'10061':23000,'10223':22000,'23565':32000,
  '15008':8500,'15261':6500,'15009':14500,'15237':50000,
  '15262':14000,'15121':35000,'15151':19000,'15176':21000,
  '01123':7600,'01124':11500,'01138':7500,'01128':9500,
  '01129':8500,'01132':9500,'01117':8500,
  '01009':45000,
  '16108':5500,'16081':6500,'16015':3500,
  '16033':5500,'16057':12000,'16070':8500,'16390':11500,'16129':5500,
  '16426':4500,'16120':3500,
  '11238':18000,
  '11260':20000,'11304':8500,
  '11987':8000,'02044':7000,'11004':3500,'11025':3000,'11091':8500,
  '11110':2000,'11117':3000,'11120':2000,'11125':3500,'11219':2500,
  '11221':2200,'11423':3000,'11458':6500,'11504':3500,'11594':3500,'11986':4500,
  '09148':12500,
  '09164':6000,
  '09231':5000,
  '12104':5500,
  '04044':6500,'14209':5000,
  '14278':1000,'12119':5000,'14411':200,'09206':10000,'07029':25000,
  '11305':9500,'11446':16000,'11261':24000,'11269':22000,
  '11989':16000,'10220':17500,
};
module.exports = (foods,sources,date)=>{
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
  for(const food of foods){
    if(food.price) continue;
    const vnd=food.parts ? Math.ceil(food.parts.reduce((sum,p)=>{
      const price=find(p.id).price;
      return sum+price.vnd*p.grams/price.packageGrams;
    },0)/500)*500 : assumptions[food.id];
    if(!Number.isSafeInteger(vnd)||vnd<=0) throw Error('Missing price '+food.id);
    food.price={seller:'ecofit',kind:'estimate',vnd,unit:food.parts?'portion':'package',
      packageGrams:food.parts?null:100,observed:null,checked:date};
  }
};
