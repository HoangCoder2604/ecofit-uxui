// Percent cooked weight / trimmed input weight. Keep trimming separate from cooking.
// See docs/AI-01.3.md for the source keys, scope and proxy assumptions.
module.exports=(find,refuse)=>{
  const external=(name,vnd100,url)=>({name,vnd100,...(url?{url}:{})});
  const meat='https://www.nongpro.com/san-pham/thit-thuy-hai-san-trung-3';
  const beans='https://www.nongpro.com/san-pham/cac-loai-hat-25/';
  const rows=[
    // output, input, yield %, basis, edible % (default: purchased as edible)
    ['20445','20444',298,'Bognár · gạo trắng hạt dài'],
    ['20037','20036',260,'Bognár · gạo lứt hạt dài'],
    ['20055','20054',319,'Gần đúng theo gạo hạt tròn Bognár'],
    ['20510','20409',260,'Bognár · mì trứng'],
    ['20121',external('Nui khô Moli Penne 500 g',12960,'https://cooponline.vn/f-nui-ong-moli-penne-n-20-500g--s250620490'),210,'Bognár · mì lúa mì không trứng'],
    ['11168','11167',100,'Giả định giữ khối lượng hạt, mua cả vỏ và lõi','sr28'],
    ['11367','11352',100,'Bognár · khoai tây luộc bỏ vỏ','sr28'],
    ['11510','11507',100,'Gần đúng theo khoai tây luộc Bognár','sr28'],
    ['11519','11518',100,'Gần đúng theo khoai tây luộc Bognár','sr28'],
    ['05064','05062',72,'Gần đúng theo ức gà nướng USDA AH102 mục 621'],
    ['05065','05062',71,'Gần đúng theo ức gà om USDA AH102 mục 615'],
    ['05098','05096',67,'Gần đúng theo đùi gà USDA AH102 mục 641'],
    ['05099','05096',73,'Gần đúng theo đùi gà om USDA AH102 mục 642'],
    ['10061','10060',75,'Giả định hao 25% khi quay'],
    ['10223','10060',70,'Giả định hao 30% khi nướng'],
    ['23565','23562',75,'Giả định hao 25% khi áp chảo'],
    ['10220',external('Thịt xay Thảo Mộc',16500,meat),75,'Giả định hao 25% khi nấu'],
    ['10089',external('Sườn heo Thảo Mộc',23500,meat),70,'Giả định bỏ 35% xương, hao 30% khi om',65],
    ['05103',external('Cánh gà Co.op Select 500 g',9900,'https://cooponline.vn/c/thit-hnr'),75,'Giả định bỏ 35% xương, hao 25% khi nướng',65],
    ['05028',external('Gan gà Ngọc Hà 500 g (hết hàng)',2500,'https://cooponline.vn/san-ha-brand.san-ha'),75,'Giả định hao 25% khi luộc',100,true],
    ['15009','15008',80,'Gần đúng theo phi lê cá Bognár, giả định mua phần thịt'],
    ['15237','15236',80,'Gần đúng theo phi lê cá Bognár'],
    ['15262','15261',80,'Gần đúng theo phi lê cá Bognár, giả định mua phần thịt'],
    ['15047',external('Cá thu cắt lát DanaviMart, chưa rõ loài',6800,'https://danavimart.vn/collections/thit-thuy-hai-san-cac-loai'),80,'Giả định bỏ 15% xương, nướng gần đúng theo phi lê cá Bognár',85],
    ['15151','15149',80,'Giả định bỏ 50% đầu, vỏ, hao 20% khi hấp',50],
    ['15176','15175',75,'Giả định bỏ 20% khi sơ chế, hao 25% khi chiên',80],
    ['01124','01123',100,'USDA SR28 · tính trọn quả cho 33 g lòng trắng trên 50 g trứng',66],
    ['01128','01123',87,'Gần đúng theo trứng chiên Bognár'],
    ['01129','01123',100,'Giả định giữ khối lượng trứng đã bỏ vỏ'],
    ['01132','01123',91,'Gần đúng theo trứng khuấy Bognár'],
    ['16081','16080',250,'Gần đúng theo đậu hạt khô Bognár'],
    ['16015',external('Đậu đen xanh lòng Huế Việt 300 g',18333,beans),250,'Gần đúng theo đậu hạt khô Bognár'],
    ['16033',external('Đậu đỏ thận khô 500 g',7000,'https://vinmart.co/500gr-dau-do-than-s8407248645.html'),250,'Bognár · đậu đỏ khô'],
    ['16057',external('Đậu gà Markal 500 g',26000,'https://www.nongpro.com/'),250,'Gần đúng theo đậu hạt khô Bognár'],
    ['16070',external('Đậu lăng xanh Markal 500 g',23800,'https://www.nongpro.com/'),273,'Bognár · đậu lăng khô'],
    ['16390','16087',95,'Giả định nhân đậu phộng hao 5% khi rang'],
    ['16129','16427',80,'Giả định hao ròng 20% khi chiên'],
    ['11986',external('Mồng tơi Túy Loan',2200,'https://htxrautuyloan.com/san-pham'),95,'Gần đúng theo cải bó xôi Bognár, giả định bỏ 20% cọng',80],
    ['11305','11304',89,'Bognár · đậu Hà Lan, mua hạt tách vỏ'],
    ['11261','11260',82,'Gần đúng theo nấm hầm Bognár'],
    ['11269','11238',82,'Gần đúng theo nấm hầm Bognár'],
    ['09206','09200',50,'Giả định ép được 50 g nước từ 100 g cam cả vỏ'],
  ];
  for(const [out,id,y,basis] of [
    ['11004','11003',95,'~cải bó xôi'],['11025','11024',92,'~bí'],
    ['11091','11090',111,'bông cải xanh'],['11110','11109',98,'bắp cải trắng'],
    ['11117','11116',95,'~cải bó xôi'],['11120','11119',98,'~bắp cải trắng'],
    ['11125','11124',94,'cà rốt'],['11219','11218',92,'~bí'],
    ['11221','11220',92,'~bí'],['11423','11422',92,'bí'],
    ['11458','11457',95,'cải bó xôi'],['11504','11503',95,'~cải bó xôi'],
    ['11594','11593',92,'~bí'],['11053','11052',93,'đậu cô ve'],
    ['11210','11209',92,'~bí'],['11283','11282',94,'~cà rốt'],
    ['11478','11477',92,'~bí'],['11530','11529',92,'~bí'],
  ]) rows.push([out,id,y,basis.startsWith('~')?'Gần đúng theo '+basis.slice(1)+' luộc Bognár':'Bognár · '+basis+' luộc','sr28']);

  for(const [id,input,yieldPct,reference,trim=100,outOfStock] of rows){
    const food=find(id);
    if(!food || food.parts || food.price) throw Error('Invalid conversion '+id);
    const ediblePct=trim==='sr28'?100-refuse.get(input):trim;
    const linked=typeof input==='string';
    const p=linked?find(input).price:null;
    const cost=linked?p.vnd*100/p.packageGrams:input.vnd100;
    const conversion={...(linked?{inputId:input}:{base:input}),ediblePct,yieldPct,reference};
    food.price={seller:'ecofit',kind:'estimate',vnd:Math.round(cost*10000/(ediblePct*yieldPct)),
      unit:'package',packageGrams:100,observed:null,checked:'2026-12-14',conversion};
    if(outOfStock) food.price.outOfStock=true;
  }
};
