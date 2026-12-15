// AI-01.2 • quantities are estimates of edible grams in one serving.
// Menu quotes in thousands of VND refer to the dish, not the estimated recipe.
module.exports = function addStudentFoods({group,dish,drinks,sides}) {
  group('Thịt','ready','07024:Xúc xích gà');
  group('Thịt','cooked','10089:Sườn heo om bỏ xương|05103:Cánh gà nướng cả da bỏ xương|05028:Gan gà luộc');
  group('Rau củ','cooked','11053:Đậu cô ve luộc|11210:Cà tím luộc|11283:Hành tây luộc|11478:Bí ngòi luộc|11530:Cà chua nấu chín');
  group('Thủy sản','cooked','15047:Cá thu Đại Tây Dương nướng','cá');
  group('Thủy sản','ready','15089:Cá mòi sốt cà đóng hộp để ráo','cá');
  group('Tinh bột','cooked','20121:Nui lúa mì luộc','lúa mì');
  group('Sữa','ready','01026:Phô mai mozzarella','sữa');
  group('Trái cây','dry','09298:Nho khô không hạt');
  group('Trái cây','raw','09316:Dâu tây');
  group('Đậu và hạt','ready','12037:Nhân hạt hướng dương rang|12061:Hạnh nhân:hạt cây|16098:Bơ đậu phộng:đậu phộng');
  group('Gia vị','ready','12117:Nước cốt dừa');
  group('Gia vị','dry','19165:Bột ca cao không đường');

  // Da Nang menus. Use the same source keys and observation dates as the existing quotes.
  dish('com-suon-rim','Cơm sườn non rim ốp la','20445:240 10089:90 01128:50 19335:6 06179:6 11205:45','sen',55);
  dish('com-ga-ngu-vi','Cơm đùi gà ngũ vị','20445:230 05098:130 16123:8 19335:6 11215:4 11205:50','sen',50);
  dish('com-ga-mam-toi','Cơm gà ta sốt mắm tỏi','20445:240 05099:130 06179:10 11215:8 19335:8 04044:8','sen',70);
  dish('com-dui-xoi-mo','Cơm đùi gà xối mỡ','20445:240 05098:140 04044:14 11205:50 16123:8','daHuong',62);
  dish('com-canh-xoi-mo','Cơm cánh gà xối mỡ','20445:230 05103:115 04044:10 11205:45 16123:8','daHuong',60);
  dish('com-xa-xiu','Cơm xá xíu','20445:240 10061:110 16123:8 19335:8 11205:45 11291:5','daHuong',40);
  dish('com-tho-bo','Cơm thố bò','20445:250 23565:100 11283:50 11117:65 04044:7 16123:8','daHuong',60);
  dish('com-tho-bo-ga','Cơm thố bò gà','20445:250 23565:60 05064:75 11117:60 04044:7 16123:8','daHuong',60);
  dish('mi-xao-bo','Mì xào mềm bò','20510:250 23565:100 11117:90 11283:35 04044:12 16123:8','daHuong',60);
  dish('mien-tron-cay','Miến trộn cay chay','16082:80 14411:110 16129:80 11125:60 16123:10 02009:2','hanh',32);
  dish('xoi-xiu-mai','Xôi xíu mại','20055:250 10220:100 11530:55 11291:8 16123:8 04044:5','choux',52);
  dish('xoi-xa-xiu','Xôi xá xíu','20055:240 10061:100 16123:8 19335:8 11677:10 04044:6','choux',48);
  dish('xoi-ngu-vi','Xôi gà ngũ vị','20055:240 05098:115 16123:8 19335:6 11215:5 04044:6','choux',52);
  dish('xoi-gan','Xôi gan rim','20055:225 05028:80 11677:10 04044:7 06179:6 19335:5','choux',45);
  dish('bm-xiu-mai','Bánh mì xíu mại','18029:100 10220:85 11530:55 11205:30 11291:5 16123:6','choux',35);
  dish('bm-xa-xiu','Bánh mì xá xíu','18029:100 10061:80 11205:35 16123:6 19335:5 11165:4','choux',35);

  // Breakfasts for a student kitchen. All unquoted dishes use ingredient costs.
  dish('xoi-dau-xanh','Xôi đậu xanh cốt dừa','20055:220 16081:90 12117:35 12023:8 19335:10');
  dish('xoi-dau-den','Xôi đậu đen dừa nạo','20055:210 16015:90 12104:25 16390:15 19335:8');
  dish('xoi-bap','Xôi bắp đậu phộng','20055:190 11168:110 16390:25 12104:20 19335:8');
  dish('xoi-trung','Xôi trứng xúc xích','20055:210 01128:50 07024:60 11205:40 16123:6');
  dish('bm-ca-moi','Bánh mì cá mòi sốt cà','18029:95 15089:75 11530:50 11205:35 11165:4');
  dish('bm-trung-pho-mai','Bánh mì trứng phô mai','18029:95 01132:90 01009:20 11529:40 11250:20');
  dish('bm-chuoi','Sandwich chuối bơ đậu phộng','18075:90 09040:110 16098:30');
  dish('bm-ca-ngu','Sandwich cá ngừ trứng luộc','18069:90 15121:65 01129:50 11205:50 11250:20');
  dish('yen-mach-tao','Yến mạch táo nho khô','20038:65 01211:180 09003:100 09298:20 12061:15');
  dish('yen-mach-bi','Cháo yến mạch bí đỏ thịt băm','20038:65 11423:100 10220:50 14411:200 11291:5 06179:4');
  dish('yen-mach-cacao','Yến mạch ca cao chuối','20038:65 09040:120 19165:8 01211:160 16098:20');
  dish('yen-mach-xoai','Yến mạch xoài hạt chia','20038:60 09176:120 01116:120 12006:10 12037:15');

  // Rice plates, including low-cost canteen-style combinations.
  dish('com-trung-ca','Cơm trứng xào cà chua','20445:250 01132:100 11530:100 04044:6 11291:5 06179:5');
  dish('com-trung-dau','Cơm đậu hũ chiên trứng luộc','20445:250 16129:90 01129:50 11205:60 16123:8');
  dish('com-trung-luoc','Cơm trứng luộc rau muống','20445:250 01129:100 11504:100 06179:8 09159:8');
  dish('com-trung-xuc-xich','Cơm xúc xích ốp la','20445:250 07024:65 01128:50 11205:60 16123:8');
  dish('com-thit-kho','Cơm thịt kho trứng','20445:240 10061:80 01129:50 12119:40 06179:8 19335:6');
  dish('com-suon','Cơm sườn rim dưa leo','20445:240 10089:90 06179:6 19335:6 11205:70');
  dish('com-bam-bi','Cơm thịt băm bí đỏ','20445:240 10220:65 11423:110 11291:5 06179:7 04044:6');
  dish('com-ca-tim','Cơm cà tím thịt băm','20445:250 11210:130 10220:60 16123:8 04044:8 11215:4');
  dish('com-dau-thit','Cơm đậu hũ sốt thịt băm','20445:240 16427:110 10220:50 11530:75 06179:5 04044:5');
  dish('com-dau-nam','Cơm đậu hũ kho nấm','20445:250 16426:140 11261:60 16123:10 04044:7 11291:5');
  dish('com-dau-me','Cơm đậu hũ áp chảo sốt mè','20445:260 16426:140 12023:12 04044:8 16123:8 11110:90');
  dish('com-lac','Cơm muối đậu phộng và rau luộc','20445:260 16390:40 12023:8 02047:1 11110:120');
  dish('com-ca-moi','Cơm cá mòi sốt cà','20445:250 15089:75 11530:75 11205:60 11291:5');
  dish('com-ca-ngu','Cơm cá ngừ trộn rong biển','20445:240 15121:75 11446:30 11205:60 04058:7 16123:8');
  dish('com-ca-thu','Cơm cá thu sốt cà','20445:250 15047:90 11530:90 06179:6 04044:5 11291:5');
  dish('com-ga-bap','Cơm gà xé bắp cải','20445:250 05065:90 11109:90 09159:10 06179:7 16390:15');
  dish('com-lut-ga','Cơm gạo lứt ức gà bông cải','20037:240 05064:110 11091:100 04053:7 02030:1');
  dish('com-lut-dau','Cơm gạo lứt đậu đỏ và bí ngòi','20037:240 16033:120 11478:100 12037:20 16123:8');
  dish('com-rang-bap','Cơm rang bắp xúc xích','20445:230 11168:70 07024:55 01132:50 04044:8 16123:6');
  dish('com-rang-tom','Cơm rang tôm đậu cô ve','20445:240 15151:70 11053:70 01132:50 04044:8 06179:6');
  dish('com-chien-thom','Cơm chiên thơm hạt điều','20445:220 09266:80 12087:25 11305:50 04044:10 16123:7');
  dish('com-bo-dau','Cơm bò xào đậu cô ve','20445:245 23565:70 11053:110 11215:5 04044:8 16123:7');

  // Noodles and soups. Quantities for dried vermicelli are dry weights.
  dish('bun-thit','Bún thịt nướng đậu phộng','20134:240 10223:80 11205:55 16390:20 06179:8 19335:6');
  dish('bun-ga','Bún gà xé trộn chua ngọt','20134:240 05065:85 11109:75 09159:12 06179:8 19335:8');
  dish('bun-ca','Bún cá rô phi nấu thơm','20134:220 15262:90 09266:60 11530:75 14411:220 06179:8');
  dish('bun-dau-ca','Bún đậu hũ cà chua','20134:230 16129:90 11530:90 14411:200 16123:8 11291:5');
  dish('mi-trung-cai','Mì trứng xào cải thìa','20510:240 01132:85 11117:100 04044:8 16123:8');
  dish('mi-ga-nam','Mì gà nấm hương','20510:220 05099:80 11269:45 11120:70 14411:220 06179:6');
  dish('mi-dau-phong','Mì trộn sốt đậu phộng','20510:240 16098:30 11205:60 16123:8 09159:10 11819:2');
  dish('mien-ga','Miến gà rau cải','16082:75 05099:90 11117:80 14411:300 11291:5 06179:7');
  dish('mien-trung','Miến xào trứng giá đỗ','16082:80 01132:100 11043:80 04044:10 16123:8 14411:110');
  dish('nui-bo','Nui xào bò sốt cà','20121:250 23565:70 11530:100 11283:40 04044:7 02047:1');
  dish('nui-trung','Nui chiên trứng','20121:220 01132:100 04044:10 11291:6 16123:8');
  dish('nui-pho-mai','Nui xúc xích phô mai','20121:230 07024:60 01026:35 11530:80');
  dish('nui-ga','Nui gà cà rốt','20121:220 05065:85 11125:80 14411:220 06179:6');
  dish('chao-thit','Cháo thịt băm trứng','20445:180 10220:60 01129:50 14411:240 11291:6 06179:6');

  function side(id,...args) { sides.add(id); dish(id,...args); }
  function drink(id,...args) { drinks.add(id); dish(id,...args); }
  side('them-ga','Gà lát thêm','05065:100','daHuong',34);
  side('them-suon','Sườn thêm','10089:90','daHuong',32);
  side('them-xiu','Xá xíu thêm','10061:85 16123:5 19335:5','daHuong',30);
  side('them-rang','Cơm chiên thêm','20445:160 04044:6 11291:5 16123:5','sen',15);
  side('bap-bo','Bắp xào bơ','11168:160 01001:12 11291:8','hanh',22);
  side('goi-du-du','Gỏi đu đủ chay','09226:140 11124:30 16390:15 09159:10 19335:8 16123:5','hanh',22);
  side('khoai-me','Khoai lang chấm muối mè','11510:160 12023:10 02047:1');
  side('trung-tieu','Trứng luộc muối tiêu','01129:50 02047:1 02030:1');
  side('dau-hanh','Đậu hũ chiên mỡ hành','16129:80 11291:10 04044:5 16123:6');
  side('rau-toi','Rau muống xào tỏi','11504:130 11215:6 04044:6 02047:1');
  side('canh-bi','Canh bí đao thịt băm','11594:100 10220:30 14411:160 06179:4 11291:4');
  side('canh-ca-dau','Canh cà chua đậu hũ','11530:70 16427:60 14411:160 11291:5 02047:1');
  side('canh-rau-den','Canh rau dền tôm','11004:90 15151:30 14411:160 06179:4');
  side('canh-bau','Canh bầu nấu trứng','11219:90 01132:45 14411:155 06179:4');
  side('salad-traicay','Salad táo và nho khô','09003:110 09298:15 01116:60 12037:12');
  side('sua-chua-mit','Sữa chua mít','01116:100 09144:70 12104:10');
  side('sua-chua-dau','Sữa chua dâu tây','01117:100 09316:70 19296:6');
  side('sua-chua-chuoi','Sữa chua chuối hạnh nhân','01116:100 09040:85 12061:12');
  side('che-dau-den','Chè đậu đen nước cốt dừa','16015:100 12117:30 19335:15 14411:100');
  side('che-dau-xanh','Chè đậu xanh hạt chia','16081:100 12006:8 19335:12 14411:120');
  side('che-bap','Chè bắp dừa nạo','11168:120 12104:15 12117:25 19335:12 14411:90');
  side('hat-rang','Hạt điều và hạt hướng dương','12087:18 12037:15');

  drink('chanh-day-xay','Chanh dây xay đá','09231:60 19335:20 14411:200','daHuong',15);
  drink('ca-phe-den','Cà phê đen Sài Gòn','14209:80 19335:12 14411:80','choux',20);
  drink('ca-phe-dau','Cà phê sữa đậu nành','14209:55 16120:150 14411:60','choux',25);
  drink('tra-da','Trà đá','14278:200 14411:100','choux',7.5);
  drink('sinh-to-chuoi','Sinh tố chuối sữa','09040:120 01211:150 14411:60');
  drink('sinh-to-bo','Sinh tố bơ sữa đặc','09037:100 01095:25 01211:90 14411:85');
  drink('sinh-to-xoai','Sinh tố xoài sữa chua','09176:125 01116:100 14411:75');
  drink('sinh-to-dau','Sinh tố dâu tây','09316:100 01211:130 19296:10 14411:60');
  drink('dua-hau-xay','Dưa hấu xay với chanh','09326:230 09159:8 14411:60');
  drink('tra-chanh','Trà chanh mật ong','14278:180 09159:18 19296:15 14411:80');
  drink('cacao-sua','Ca cao sữa nóng','19165:10 01211:200 19335:10');
  drink('dua-chia','Nước dừa hạt chia','12119:250 12006:10');
};
