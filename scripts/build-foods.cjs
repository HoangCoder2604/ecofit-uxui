// node scripts/build-foods.cjs <extracted SR28 directory>
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const rows = file => fs.readFileSync(path.join(process.argv[2], file+'.txt'),'latin1')
  .replaceAll('~','').trim().split(/\r?\n/).map(line=>line.split('^'));
const labels = new Map(rows('FOOD_DES').map(([id,,name])=>[id,name]));
const values = new Map();
const keys = {208:'calories',203:'proteinGrams',205:'carbsGrams',204:'fatGrams'};
for (const [id,code,value] of rows('NUT_DATA')) {
  if (!keys[code] || !value) continue;
  if (!values.has(id)) values.set(id,{});
  values.get(id)[keys[code]]=Number(value);
}
const foods=[];
const date='2026-12-13';
function group(category,state,items,flags='') {
  for (const item of items.split('|')) {
    const [id,name,tags=flags]=item.split(':');
    const nutrition=values.get(id);
    assert.ok(nutrition && Object.keys(nutrition).length===4,id);
    foods.push({id,name,category,state,grams:100,...nutrition,source:labels.get(id),
      allergens:tags?tags.split(','):[],price:null});
  }
}
group('Tinh bột','dry','20444:Gạo tẻ hạt dài|20036:Gạo lứt hạt dài|20054:Gạo nếp|20133:Bún gạo khô|16082:Miến đậu xanh khô|20409:Mì trứng khô:lúa mì,trứng|20061:Bột gạo|20038:Yến mạch:yến mạch');
group('Tinh bột','cooked','20445:Cơm trắng|20037:Cơm gạo lứt|20055:Cơm nếp|20134:Bún gạo chín|20510:Mì trứng luộc:lúa mì,trứng|18029:Bánh mì kiểu Pháp:lúa mì|18069:Bánh mì sandwich trắng:lúa mì|18075:Bánh mì nguyên cám:lúa mì|11168:Bắp ngọt luộc|11367:Khoai tây luộc bỏ vỏ|11510:Khoai lang luộc bỏ vỏ|11519:Khoai môn nấu chín');
group('Tinh bột','raw','11134:Sắn|11167:Bắp ngọt|11352:Khoai tây cả vỏ|11507:Khoai lang|11518:Khoai môn');
group('Thịt','raw','05062:Ức gà bỏ da|05057:Ức gà cả da|05096:Đùi gà bỏ da|05091:Đùi gà cả da|10005:Thịt ba chỉ heo|10060:Thăn heo nạc|23562:Bò xay 10% mỡ');
group('Thịt','cooked','05064:Ức gà nướng bỏ da|05065:Ức gà hầm bỏ da|05098:Đùi gà nướng bỏ da|05099:Đùi gà hầm bỏ da|10061:Thăn heo quay|10223:Thăn heo nướng|23565:Bò xay áp chảo');
group('Thủy sản','raw','15008:Cá chép|15236:Cá hồi Đại Tây Dương nuôi|15261:Cá rô phi|15149:Tôm:giáp xác|15175:Mực:nhuyễn thể','cá');
group('Thủy sản','cooked','15009:Cá chép nướng|15237:Cá hồi nuôi nướng|15262:Cá rô phi nướng|15121:Cá ngừ đóng hộp ngâm nước để ráo|15151:Tôm hấp:giáp xác|15176:Mực chiên:nhuyễn thể','cá');
group('Trứng','raw','01123:Trứng gà bỏ vỏ|01124:Lòng trắng trứng gà|01138:Trứng vịt bỏ vỏ|01140:Trứng cút bỏ vỏ','trứng');
group('Trứng','cooked','01128:Trứng ốp la|01129:Trứng gà luộc|01132:Trứng khuấy','trứng');
group('Sữa','ready','01211:Sữa bò nguyên kem|01116:Sữa chua nguyên kem không đường|01117:Sữa chua ít béo không đường|01095:Sữa đặc có đường|01009:Phô mai cheddar|01001:Bơ mặn','sữa');
group('Đậu và hạt','dry','16080:Đậu xanh khô|16108:Đậu nành khô:đậu nành|12006:Hạt chia|12023:Hạt mè:mè|12087:Hạt điều:hạt cây|16087:Đậu phộng:đậu phộng');
group('Đậu và hạt','cooked','16081:Đậu xanh luộc|16015:Đậu đen luộc|16033:Đậu đỏ thận luộc|16057:Đậu gà luộc|16070:Đậu lăng luộc|16390:Đậu phộng rang:đậu phộng|16129:Đậu hũ chiên:đậu nành');
group('Đậu và hạt','ready','16426:Đậu hũ cứng|16427:Đậu hũ thường|16120:Sữa đậu nành vị nguyên bản hoặc vani','đậu nành');
group('Rau củ','raw','11003:Rau dền|11024:Khổ qua|11043:Giá đỗ xanh|11052:Đậu cô ve|11090:Bông cải xanh|11109:Bắp cải|11116:Cải thìa|11119:Cải thảo|11124:Cà rốt|11135:Bông cải trắng|11143:Cần tây:cần tây|11149:Su su|11165:Ngò rí|11205:Dưa leo cả vỏ|11209:Cà tím|11215:Tỏi|11216:Gừng|11218:Bầu|11220:Mướp|11238:Nấm hương tươi|11250:Xà lách mỡ|11260:Nấm mỡ|11278:Đậu bắp|11282:Hành tây|11291:Hành lá|11304:Đậu Hà Lan|11333:Ớt chuông xanh|11422:Bí đỏ|11430:Củ cải trắng|11457:Cải bó xôi|11477:Bí ngòi|11503:Rau muống|11529:Cà chua|11593:Bí đao|11677:Hành tím|11821:Ớt chuông đỏ|11950:Nấm kim châm|11972:Sả|11987:Nấm bào ngư|02044:Húng quế');
group('Rau củ','cooked','11004:Rau dền luộc|11025:Khổ qua luộc|11091:Bông cải xanh luộc|11110:Bắp cải luộc|11117:Cải thìa luộc|11120:Cải thảo luộc|11125:Cà rốt luộc|11219:Bầu luộc|11221:Mướp luộc|11423:Bí đỏ luộc|11458:Cải bó xôi luộc|11504:Rau muống luộc|11594:Bí đao luộc|11986:Mồng tơi nấu chín');
group('Trái cây','raw','09003:Táo cả vỏ|09037:Quả bơ|09040:Chuối|09148:Kiwi xanh|09132:Nho|09139:Ổi|09144:Mít|09159:Chanh xanh|09164:Vải|09172:Nhãn|09176:Xoài|09200:Cam|09218:Quýt|09226:Đu đủ|09231:Chanh dây|09252:Lê|09266:Thơm (dứa)|09279:Mận|09295:Bưởi|09326:Dưa hấu|12104:Cơm dừa');
group('Gia vị','ready','02047:Muối|02030:Tiêu đen|19335:Đường cát|19296:Mật ong|06179:Nước mắm:cá|16123:Nước tương:đậu nành,lúa mì|04044:Dầu đậu nành:đậu nành|04053:Dầu ô liu|04582:Dầu cải');
group('Đồ uống','ready','14209:Cà phê đen pha nước|14278:Trà xanh pha không đường|12119:Nước dừa tươi|14411:Nước lọc');
group('Đồ uống','ready','09206:Nước cam ép');
group('Thịt','ready','07029:Giăm bông lát');
group('Rau củ','cooked','11305:Đậu Hà Lan luộc');
group('Rau củ','raw','11080:Củ dền|11233:Cải xoăn kale|11251:Xà lách romaine|11270:Cải bẹ xanh|11819:Ớt đỏ|11446:Rong biển tươi');
group('Rau củ','cooked','11261:Nấm mỡ luộc|11269:Nấm hương nấu chín|11989:Nấm rơm đóng hộp để ráo');
group('Thịt','cooked','10220:Thịt heo xay chín');
group('Gia vị','ready','04058:Dầu mè:mè|02043:Bột nghệ|02009:Bột ớt');
const sources = {
  hanh:'https://gapmon.com/quan/quan-chay-hanh-vegan-hai-ho/menu/',
  cuon203:'https://gapmon.com/quan/banh-cuon-nong-203-thanh-khe/menu/',
  sen:'https://gapmon.com/quan/bep-me-sen-2-thang-9/menu/',
  sr28: 'https://www.ars.usda.gov/ARSUserFiles/80400525/Data/SR/SR28/dnload/sr28asc.zip',
  tuyloan: 'https://htxrautuyloan.com/san-pham',
  daHuong:'https://gapmon.com/quan/com-da-huong-hoang-hoa-tham/menu/',
  bich:'https://gapmon.com/quan/mi-quang-bich-dang-dung/menu/',
  choux:'https://gapmon.com/quan/xoi-me-choux-nguyen-hoang/menu/',
  ly:'https://gapmon.com/quan/com-ga-9-ly-ngo-van-so/'
};
const menuCollections={
  hanh:'2026-10-27',cuon203:'2026-10-27',sen:'2026-10-04',daHuong:'2026-10-27',
  bich:'2026-10-27',choux:'2026-10-03',ly:'2026-10-27',
};
function quote(seller,vnd,unit='portion',packageGrams=null) {
  // Preserve the earlier v4 date for ga-xe until its price is rechecked.
  const observed=seller==='ly'?'2026-09-27':menuCollections[seller]??null;
  return {seller,vnd,unit,packageGrams,observed,checked:date};
}
const find=id=>foods.find(f=>f.id===id);
for(const [id,amount] of Object.entries({'11205':28,'11003':22,'11250':35,'11220':30,'11503':20,'11116':25,'11593':28,'11024':35})) {
  find(id).price=quote('tuyloan',amount*1000,'package',1000);
}
// Separate retail packs. These listings lack an observation date and need price checks.
for (const [id,grams,amount] of [
  ['11278',500,40],['11972',500,125],['11677',500,290],['11457',300,155],
  ['11209',500,95],['11251',500,155],['11233',500,195],['11270',500,95],
  ['11080',500,125],['11052',500,125],['11143',500,175],['11124',500,125],
]) find(id).price=quote('tuyloan',amount*1000,'package',grams);

// Recipe quantities are EcoFit estimates for edible ingredients, not vendor measurements.
function dish(id,name,recipe,seller,price) {
  const parts=recipe.split(' ').map(pair=>{
    const [id,g]=pair.split(':');
    assert.ok(find(id) && Number(g)>0,pair);
    return {id,grams:Number(g)};
  });
  const sum=fn=>parts.reduce((total,part)=>total+fn(part),0);
  const nutrients=Object.fromEntries(Object.values(keys).map(key=>[key,
    Math.round(sum(p=>find(p.id)[key]*p.grams/100)*100)/100]));
  foods.push({id,name,category:'Suất ăn',state:'portion',grams:sum(p=>p.grams),...nutrients,
    source:'EcoFit × SR28',parts,allergens:[...new Set(parts.flatMap(p=>find(p.id).allergens))],
    price:seller?quote(seller,price*1000):null});
}
dish('com-trung','Cơm chiên trứng','20445:200 01132:55 04044:6 11291:5 16123:5','daHuong',25);
dish('com-ga','Cơm gà lát','20445:200 05065:90 11205:40 06179:5','daHuong',40);
dish('com-duong-chau','Cơm chiên Dương Châu','20445:180 07029:30 15151:30 01132:45 11305:20 11125:20 04044:6 16123:5','daHuong',40);
dish('com-bo-cai','Cơm bò xào cải','20445:200 23565:80 11117:90 04044:6 16123:5','daHuong',50);
dish('com-ga-quay','Cơm thố gà quay','20445:200 05098:100 11205:40 16123:5','daHuong',60);
dish('op-la','Trứng ốp la (1 quả)','01128:46','daHuong',7);
dish('com-them','Cơm thêm phần nhỏ','20445:100','daHuong',6);
dish('ga-xe','Cơm gà xé trộn','20445:180 05065:85 11282:25 11109:35 06179:6 09159:5 19335:3','ly',55);
dish('mq-bo','Mì Quảng bò','20134:180 23565:80 16390:8 11250:30 04044:5 06179:8 14411:90','bich',45);
dish('mq-ga','Mì Quảng gà','20134:180 05099:85 16390:8 11250:30 04044:5 06179:8 14411:90','bich',45);
dish('mq-bo-trung','Mì Quảng bò trứng','20134:180 23565:70 01129:50 16390:8 11250:30 04044:5 06179:8 14411:90','bich',50);
dish('mq-ga-trung','Mì Quảng gà trứng','20134:180 05099:70 01129:50 16390:8 11250:30 04044:5 06179:8 14411:90','bich',50);
dish('mq-ga-bo','Mì Quảng bò gà','20134:180 23565:50 05099:50 16390:8 11250:30 04044:5 06179:8 14411:90','bich',60);
dish('com-hoi-an','Cơm gà Hội An','20445:180 05065:95 11282:25 11165:5 04044:6 06179:5','bich',50);
dish('xoi-me','Xôi trắng muối mè','20055:180 12023:10 16390:8 02047:1 19335:5','choux',27);
dish('xoi-ga','Xôi gà xé','20055:180 05065:80 11677:8 04044:5 16123:5','choux',53);
dish('xoi-thit','Xôi thịt nướng','20055:180 10223:85 11205:30 16123:6','choux',53);
dish('bm-ga','Bánh mì gà ổ lớn','18029:100 05065:70 11205:30 11165:4 16123:6','choux',30);
dish('bm-thit','Bánh mì thịt nướng','18029:85 10223:70 11205:30 11165:4 16123:6','choux',35);
dish('sua-dau','Sữa đậu nành (ly)','16120:220','bich',10);
dish('cam','Cam ép (ly)','09206:200','bich',20);
dish('chanh','Chanh tươi pha đường','09159:30 19335:15 14411:180','bich',20);
dish('chanh-day','Chanh dây pha đường','09231:40 19335:15 14411:170','bich',20);
dish('ca-phe-sua','Cà phê sữa đá','14209:70 01095:28 14411:60','choux',24);
dish('bac-xiu','Bạc xỉu','14209:30 01095:20 01211:100 14411:50','choux',29);
dish('com-dau','Cơm đậu hũ sốt cà','20445:180 16129:80 11529:70 11291:5 16123:6');
dish('com-ca','Cơm cá rô phi rau muống','20445:180 15262:90 11504:100 06179:5');
dish('bm-trung','Bánh mì trứng','18029:80 01128:46 11205:25 16123:5');
dish('bun-dau','Bún đậu hũ rau sống','20134:180 16129:80 11250:50 11205:50 16123:8');
dish('yen-mach','Yến mạch sữa chua chuối','20038:40 01116:100 09040:90');
// Ingredient weights model a serving, never the seller's official recipe.
dish('cuon-nho','Bánh cuốn nhỏ','20061:40 14411:90 10220:25 11269:10 11677:4 04044:3 06179:6','cuon203',15);
dish('cuon-lon','Bánh cuốn lớn','20061:60 14411:135 10220:40 11269:15 11677:6 04044:5 06179:9','cuon203',20);
dish('cuon-xiu','Bánh cuốn thịt xíu','20061:50 14411:115 10061:55 16123:6 19335:3 11043:25 06179:5','cuon203',20);
dish('banh-beo','Bánh bèo (một chén nhỏ)','20061:8 14411:18 15151:3 11291:1 04044:1 06179:2','cuon203',2);
dish('dau-xanh','Nước đậu xanh','16081:55 19335:10 14411:155','cuon203',7);
dish('dau-nanh-203','Nước đậu nành','16120:200','cuon203',7);
dish('com-cuon','Cơm cuộn rau củ chay','20445:150 11446:8 11125:20 11205:30 16426:40 04058:3 16123:5','hanh',15);
dish('com-chay','Cơm chiên Dương Châu chay','20445:190 11305:30 11125:30 16129:50 11269:15 04044:5 16123:6','hanh',26);
dish('mq-chay','Mì Quảng chay','20134:160 16129:45 11989:30 16390:8 11250:25 02043:1 16123:6 14411:100','hanh',22);
dish('cao-lau','Cao lầu chay','20134:165 16129:55 11043:40 11250:20 11269:20 16123:10 04044:4','hanh',22);
dish('banh-canh-chay','Bánh canh chay','20134:170 16426:50 11261:35 11125:25 16123:6 14411:200','hanh',22);
dish('bun-hue','Bún Huế chay','20134:160 16129:50 11989:30 11043:20 11972:4 11819:2 16123:8 14411:200','hanh',22);
dish('mien-chay','Miến chay','16082:55 16426:60 11269:30 11125:20 11117:35 16123:8 14411:250','hanh',22);
dish('banh-cuon-chay','Bánh cuốn chay','20061:55 14411:125 16426:50 11269:20 04044:4 11043:25 16123:8','hanh',22);
dish('bm-muoi-ot','Bánh mì muối ớt chay','18029:80 02047:1 02009:2 04044:5 16129:25 11205:25','hanh',22);
dish('com-bo-trung','Cơm bò trứng','20445:200 23565:75 01128:46 11205:35 16123:6','sen',55);
dish('com-ga-sa','Cơm gà xào sả ớt','20445:200 05099:95 11972:6 11819:3 04044:5 06179:6 11205:30','sen',50);
dish('com-ga-mam','Cơm đùi gà sốt mắm nhĩ','20445:200 05098:100 06179:8 19335:6 11215:4 11205:40','sen',50);
dish('com-xiu','Cơm thịt xíu ốp la','20445:200 10061:75 01128:46 16123:6 19335:4 11205:30','sen',55);

const drinks = new Set(['sua-dau','cam','chanh','chanh-day','ca-phe-sua','bac-xiu','dau-xanh','dau-nanh-203']);
const sides = new Set(['op-la','com-them','banh-beo']);
const originalCount=foods.length;
const updatedAt='2026-12-14';
require('./student-foods.cjs')({group,dish,drinks,sides});
// Pork and ham are proxies for the topping. Only the price is from the bakery.
dish('bm-cha-bong','Bánh mì chà bông dăm bông','18029:70 10061:20 07029:15 19335:3');
for (const food of foods) {
  food.role = !food.parts ? 'ingredient' : drinks.has(food.id) ? 'drink' : sides.has(food.id) ? 'side' : 'main';
  food.allergenStatus = 'unverified';
}
const refuse=new Map(rows('FOOD_DES').map(row=>[row[0],Number(row[8])]));
require('./prices-danang.cjs')(foods,sources,date,refuse);
// Keep the original ingredient, recipe and price review dates for the v5 rows.
for (const [index,food] of foods.entries()) {
  const p=food.price;
  const reviewed=index<originalCount?date:updatedAt;
  // The team re-read the seven historical menus on 14 Dec. Preserve both
  // the vendor's source check and observation date for the expiry policy.
  if(!p.product) p.checked=menuCollections[p.seller]||p.conversion||p.benchmark?'2026-12-14':reviewed;
  if(p.kind==='estimate' && food.parts){
    for(const part of food.parts){
      const checked=find(part.id).price.checked;
      if(checked>p.checked) p.checked=checked;
    }
  }
  const listed=p.kind!=='estimate';
  food.evidence={
    nutrition:food.parts?'recipe':'sr28',
    nutritionCheckedAt:reviewed,
    allergens:food.parts?'ingredients':'manual',
    price:listed?'listing':food.parts?'recipeCost':p.conversion?'conversion':p.benchmark?'benchmark':'assumption',
  };
  // A menu page reports a source check and a later collection. Neither
  // establishes the day on which the merchant changed the listed price.
  p.sourceCheckedAt=menuCollections[p.seller]?'2026-09-14':null;
  p.collectedAt=menuCollections[p.seller]??null;
}
const catalog={schemaVersion:1,version:11,region:'VN-DN',updatedAt,sources,foods};
const {isCatalog,reviewScope}=require('./load-typescript.cjs')('src/services/foodCatalog.ts');
for(const food of foods) food.allergenReview={scope:reviewScope(food),checkedAt:'2026-12-14'};
assert.ok(isCatalog(catalog),'Invalid catalog. Existing foods.json was not overwritten.');
fs.mkdirSync('src/data',{recursive:true});
fs.writeFileSync('src/data/foods.json',JSON.stringify(catalog,null,2)+'\n');
console.log({count:foods.length, priced:foods.filter(f=>f.price).length});
