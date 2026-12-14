// Observed 14 Dec 2026. Not confirmed local offers. The denominator is the
// estimated usable output from the priced pack, not the nutritional serving.
module.exports=find=>{
  const coop='https://cooponline.vn/';
  const stock='Co.op Online hiển thị hết hàng';
  const poultry='c/thit-hnr';
  const rows=[
    ['16082','Miến đậu xanh Co.op Select 120 g',16500,120,'c/nui-mi-bun-banh-trang','Giá trước giảm'],
    ['20409','Mì trứng Safoco sợi nhỏ 500 g',31300,500,'safoco-brand.safoco','Giá trước giảm'],
    ['18029','Baguette Sara Simon 230 g',13000,230,'banh-baguette-dai-230g-ss990-f--s250513614',stock],
    ['18069','Sandwich lạt Otto 272 g',22000,272,'otto-brand.otto','Bánh thành phẩm tương tự'],
    ['18075','Sandwich đen nguyên cám 500 g',79000,500,'https://giambeo.com.vn/san-pham/banh-mi-sandwich-den-nguyen-cam-500g/','Giá trước giảm, chỉ giao miền Nam'],
    ['11134','Khoai mì 1 kg',26500,840,'khoai-mi--s250516069',stock+', trừ 16% vỏ theo SR28'],
    ['05062','Phi lê gà Co.op Select 500 g',50500,500,'phi-le-ga-cong-nghiep-coop-select-500g-jf--s250100831',stock+', giả định phi lê bỏ da'],
    ['05057','Ức có xương BH 500 g',34000,400,poultry,stock+', trừ 20% xương theo SR28'],
    ['05096','Má đùi gà Co.op Select 500 g',31000,300,poultry,'Giả định còn 60% sau lọc xương và da'],
    ['05091','Má đùi gà Co.op Select 500 g',31000,400,poultry,'Giả định còn 80% sau lọc xương'],
    ['23562','Bò xay BeanMart 1 kg',335000,1000,'https://beanmart.vn/thit-bo-xay/','Chưa rõ tỷ lệ mỡ của sản phẩm'],
    ['15008','Cá chép sông 1 kg',99500,500,'ca-chep-song-kg--s250515653',stock+', giả định thu 50% thịt'],
    ['15261','Phi lê rô phi 500 g',107000,500,'pham-nghia-brand.pham-nghia',stock],
    ['15121','Cá ngừ ngâm nước AYAM 150 g',49400,105,'c/ca-hop',stock+', giả định còn 70% sau để ráo'],
    ['01117','Sữa chua Emmi 1,5% 100 g',38000,100,'https://lsplace.com.vn/products/emmi-sua-chua-tu-nhien-it-beo','Sản phẩm nhập khẩu'],
    ['01009','Cheddar lạt Anchor 200 g',71500,200,'c/pho-mai','Giá tham khảo Co.op Online'],
    ['16108','Đậu nành 500 g',24200,500,'c/nep-dau','Giá tham khảo Co.op Online'],
    ['16426','Đậu hũ trắng BF990 300 g',15000,300,'dau-hu-trang-300g-bf990-f--s250517255',stock+', chưa rõ độ cứng'],
    ['11304','Đậu Hà Lan SG Food 500 g',52500,500,'sg-food-brand.sg-food','Tham chiếu hạt đông lạnh đã tách vỏ'],
    ['02044','Húng quế 100 g',14000,100,'rau-hung-que-goi-100g-f--s250515844',stock],
    ['09148','Kiwi xanh loại 1, 1 kg',149000,760,'kiwi-xanh-loai-1-kg--s250108097',stock+', trừ 24% vỏ theo SR28'],
    ['09164','Vải thiều 1 kg',60000,600,'https://www.giaca.nsvl.com.vn/Info.aspx?id=295202514163564','Giá đầu mùa Hà Nội, trừ 40% vỏ và hạt theo SR28'],
    ['09231','Chanh dây 1 kg',45900,520,'chanh-day--s250517792','Trừ 48% vỏ theo SR28'],
    ['12104','Cùi dừa Dũng Hà',86000,1000,'https://nongsandungha.com/thuc-pham/cui-dua/','Tạm lấy giá cao nhất cho lựa chọn 1 kg'],
    ['04044','Dầu đậu nành Meizan 1 lít',65800,908,'c/dau-an','Giá trước giảm, 218 g mỗi 240 ml theo SR28'],
    ['14209','Cà phê xay Trung Nguyên chữ S 500 g',84300,2500,'trung-nguyen-brand.trung-nguyen','Giá trước giảm, giả định 20 g bột pha 100 g cà phê đen'],
    ['14278','Trà xanh Phúc Long 25 túi',37900,5000,'tra-xanh-phuc-long-tui-loc-25-hop-50g--s250106392','Giả định 200 g nước trà mỗi túi 2 g'],
    ['07029','Dăm bông da bao 200 g',46200,200,'https://danavimart.vn/search?type=product&q=d%C4%83m%20b%C3%B4ng','Sản phẩm gần giống, khác loại giăm bông lát'],
    ['11446','Rong biển tươi 500 g',110000,500,'https://newfreshmart.com.vn/rong-bien-tuoi','Chưa xác nhận giống rong'],
    ['11989','Nấm rơm Tư Thao 425 g',47000,200,'https://kingmeat.vn/thuong-hieu-xuat-khau-tu-thao-2-1-70040988.html','Giá trước thuế, giả định quy cách A4 có 200 g cái, cần kiểm tra trên hũ'],
    ['15089','Cá mòi Hi Chef 155 g',13500,93,'https://aigroupfood.net/product/ca-moi-sot-ca-chua-hi-chef-hop-155g/','Ước lượng theo 60% cá trong thành phần, chưa cân sau khi ráo'],
    ['12037','Nhân hướng dương CVB 500 g',55000,475,'https://cvb.vn/product/nhan-hat-huong-duong/','Giá trước giảm, giả định hao 5% khi rang'],
    ['19165','Ca cao nguyên chất 100 g',26330,100,'https://shopee.vn/product/380939352/9912419927','Giá tham khảo trên sàn'],
  ];
  for(const [id,name,vnd,grams,path,note] of rows){
    const f=find(id);
    if(!f || f.price || f.parts) throw Error('Invalid benchmark '+id);
    const benchmark={name,vnd,grams,url:path.startsWith('https:')?path:coop+path,note};
    f.price={seller:'ecofit',kind:'estimate',vnd:Math.round(vnd*100/grams),unit:'package',
      packageGrams:100,observed:null,checked:'2026-12-14',benchmark};
    if(note.startsWith(stock)) f.price.outOfStock=true;
  }
};
