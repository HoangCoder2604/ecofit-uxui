// Prices observed online on 14 December. Unit is the displayed pack or
// pricing basis, not necessarily the smallest amount the store sells.
const pages = [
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
    ['09316',225000,250,'Dâu Hàn Quốc'],
    ['09144',6500,100,'Mít Thái cắt sẵn'],
    ['09172',7000,100,'Nhãn'],
    ['09040',4000,100,'Chuối Ngự'],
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
    for(const [id,vnd,packageGrams,product] of rows){
      const food=foods.find(f=>f.id===id);
      if(!food || food.price || Boolean(food.parts)!==(packageGrams===null))
        throw Error('Invalid or duplicate quote '+id);
      food.price={seller,product,vnd,packageGrams,unit:food.parts?'portion':'package',observed,checked:observed};
    }
  }
};
