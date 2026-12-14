// Prices observed online on 14 December. Unit is the displayed pack or
// pricing basis, not necessarily the smallest amount the store sells.
const pages = [
  ['nongpro-mushroom','https://www.nongpro.com/san-pham/do-chay-9',[
    ['11260',65000,200,'Nấm mỡ Yoshi trắng loại nhỏ'],
    ['11238',40000,200,'Nấm hương tươi'],
    ['11987',85000,500,'Nấm sò tím',null,true],
  ]],
  ['beanmart-chicken','https://beanmart.vn/xuc-xich-uc-ga-ha-thanh-250g/',[
    ['07024',75000,250,'Xúc xích ức gà Hà Thành'],
  ]],
  ...[
    ['water','nước tinh khiết','14411',4200,500,'Nước tinh khiết Dasani','500 ml'],
    ['coconut','nước dừa','12119',18000,330,'Nước dừa tươi Cocofresh','330 ml'],
    ['coconut-milk','nước cốt dừa','12117',36200,400,'Nước cốt dừa Organic','400 ml'],
    ['soy-milk','đậu nành','16120',27500,1013,'Sữa đậu nành VNM','1.000 ml'],
  ].map(([key,query,...quote])=>['danavi-'+key,'https://danavimart.vn/search?type=product&q='+encodeURIComponent(query),[quote]]),
  ['nongpro-dry','https://www.nongpro.com/san-pham/do-kho-37/',[
    ['20133',25000,250,'Bún gạo Jimmy'],
  ]],
  ['nongpro-ready','https://www.nongpro.com/san-pham/san-pham-che-bien-5',[
    ['20134',15000,500,'Bún sạch Vạn Linh'],
  ]],
  ['nongpro-yogurt','https://www.nongpro.com/san-pham/sua-chua-32/',[
    ['01116',37000,500,'Sữa chua không đường Dalat Milk'],
  ]],
  ['nongpro-milk','https://www.nongpro.com/san-pham/sua-bo-31/',[
    ['01211',80000,1017,'Sữa nguyên kem Daioni Organic','1.000 ml'],
  ]],
  ['nongpro-eggs','https://www.nongpro.com/san-pham/trung-28/',[
    ['01123',5000,50,'Trứng gà ta','1 quả'],
    ['01138',5000,70,'Trứng vịt ta','1 quả'],
    ['01140',40000,270,'Trứng cút an toàn','30 quả'],
  ]],
  ['nongpro-seasoning','https://www.nongpro.com/san-pham/gia-vi-36/',[
    ['16098',72000,340,'Bơ đậu phộng mịn Golden Farm'],
    ['01001',119000,250,'Bơ mặn Anchor'],
    ['02030',27000,50,'Tiêu đen xay Vipep'],
    ['02047',25000,750,'Muối xay Sahu'],
    ['06179',60000,600,'Nước mắm Nam Ô Hương Làng Cổ','500 ml'],
    ['19296',195000,700,'Mật ong Hoa Cỏ Vihoney','500 ml'],
    ['04053',130000,225,'Dầu ô liu Borges Extra Virgin','250 ml'],
    ['04058',160000,453,'Dầu mè nguyên chất','500 ml'],
    ['04582',99000,908,'Dầu hạt cải Nhật','1.000 ml'],
  ]],
  ['beanmart-sprouts','https://beanmart.vn/gia-song-beanmart-200g/',[
    ['11043',15000,200,'Giá sống BeanMart'],
  ]],
  ['beanmart-enoki','https://beanmart.vn/nam-kim-cham-bac-au-200gr/',[
    ['11950',20000,200,'Nấm kim châm Bắc Âu'],
  ]],
  ['beanmart-pepper','https://beanmart.vn/ot-chuong/',[
    ['11821',125000,1000,'Ớt chuông (giá chung các màu)'],
  ]],
  ['beanmart-plum','https://beanmart.vn/man-xanh-my/',[
    ['09279',395000,1000,'Mận xanh Mỹ'],
  ]],
  ['danavi-condensed','https://danavimart.vn/products/sua-dac-ong-tho-trang-380gr',[
    ['01095',35500,380,'Sữa đặc Ông Thọ trắng'],
  ]],
  ['danavi-raisin','https://danavimart.vn/products/nho-kho-mix-chile-smile-nut-250g',[
    ['09298',79000,250,'Nho khô mix Chile Smile Nut'],
  ]],
  ['danavi-soy','https://danavimart.vn/collections/gia-vi?page=3',[
    ['16123',101000,160,'Nước tương Kikoman','150 ml'],
  ]],
  ['nongpro-fruit','https://www.nongpro.com/san-pham/trai-cay-22/',[
    ['09003',14000,100,'Táo Juliet hữu cơ'],
    ['09132',17000,100,'Nho đen không hạt'],
    ['09252',12500,100,'Lê Hàn Quốc'],
    ['09295',9000,100,'Bưởi da xanh Bến Tre'],
    ['09139',5500,100,'Ổi Nữ Hoàng'],
    ['09326',4000,100,'Dưa hấu không hạt'],
    ['09226',5500,100,'Đu đủ hữu cơ Acon'],
    ['09218',13500,100,'Quýt Úc'],
    ['09176',8900,100,'Xoài Chú Chín'],
    ['09316',225000,250,'Dâu Hàn Quốc',null,true],
    ['09144',6500,100,'Mít Thái cắt sẵn'],
    ['09172',7000,100,'Nhãn'],
    ['09040',4000,100,'Chuối Ngự',null,true],
    ['09200',47000,1000,'Cam sành Nam Phương'],
    ['09037',9000,100,'Bơ sáp loại lớn'],
  ]],
  ['nongpro-veg','https://www.nongpro.com/san-pham/rau-cu-qua-21/',[
    ['11167',4000,100,'Bắp ngọt/nếp hữu cơ'],
    ['11215',8000,100,'Tỏi Lý Sơn'],
    ['11216',6000,100,'Gừng'],
    ['11149',4000,100,'Su su'],
    ['11430',5000,100,'Củ cải trắng hữu cơ'],
  ]],
  ['nongpro-meat','https://www.nongpro.com/san-pham/thit-13/',[
    ['10005',21500,100,'Ba chỉ heo Thảo Mộc'],
    ['10060',19000,100,'Thăn heo Thảo Mộc'],
  ]],
  ['nongpro-grain','https://www.nongpro.com/san-pham/gao-ngu-coc-cac-loai-hat-12',[
    ['20061',95000,500,'Bột gạo hữu cơ xay ướt'],
    ['20038',95000,500,'Yến mạch cán mỏng hữu cơ Markal'],
    ['12061',117000,300,'Hạnh nhân'],
    ['12087',42000,100,'Hạt điều rang củi Hải Bình'],
  ]],
  ['nongpro-spice','https://www.nongpro.com/',[
    ['02009',69000,40,'Bột ớt Vinasamex'],
    ['02043',62000,50,'Bột nghệ Vinasamex'],
  ]],
  ['danavi-sugar','https://danavimart.vn/collections/gia-vi?page=2',[
    ['19335',30900,1000,'Đường sạch Cô Ba'],
  ]],
  ['danavi-tofu','https://danavimart.vn/products/tau-hu-lang-mo-500g',[
    ['16427',19500,500,'Tàu hũ Làng Mơ'],
  ]],
  ['danavi-chia','https://danavimart.vn/products/hat-chia-organic-smile-nuts-500g',[
    ['12006',115000,500,'Hạt chia Organic Smile Nuts'],
  ]],
  ['danavi-cheese','https://danavimart.vn/collections/thuc-pham-che-bien-tu-sua',[
    ['01026',105000,200,'Mozzarella Italian Emborg'],
  ]],
  ['danavi-fish','https://danavimart.vn/collections/thit-thuy-hai-san-cac-loai',[
    ['15236',173800,1000,'Cá hồi phi lê'],
  ]],
  ['anhquan','https://anhquanbakery.com/banh-mi-cha-bong-dam-bong',[
    ['bm-cha-bong',13000,null,'Bánh mì chà bông (dăm bông)'],
  ]],
];

module.exports = (foods,sources)=>{
  const observed='2026-12-14';
  for(const [seller,url,rows] of pages){
    if(Object.hasOwn(sources,seller)) throw Error('Duplicate source '+seller);
    sources[seller]=url;
    for(const [id,vnd,packageGrams,product,packLabel,outOfStock] of rows){
      const food=foods.find(f=>f.id===id);
      if(!food || food.price || Boolean(food.parts)!==(packageGrams===null))
        throw Error('Invalid or duplicate quote '+id);
      food.price={seller,product,vnd,packageGrams,unit:food.parts?'portion':'package',observed,checked:observed};
      if(packLabel) food.price.packLabel=packLabel;
      if(outOfStock) food.price.outOfStock=true;
    }
  }
};
