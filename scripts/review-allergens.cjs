// Read-only. Supply a new CSV path to export a review sheet for the team.
const fs=require('node:fs');
const catalog=require('../src/data/foods.json');
const {isCatalog,allergenDetails}=require('./load-typescript.cjs')('src/services/foodCatalog.ts');
if(!isCatalog(catalog))throw Error('Danh mục không hợp lệ');
const rows=[['Mã','Tên','Phạm vi','Ngày rà soát','Xác minh','Nhóm cần lưu ý','Căn cứ theo dữ liệu','Cần kiểm tra nhãn hoặc cách làm','Việc cần làm','Menu tham khảo']];
const counts={};
for(const f of catalog.foods){
  const {scope,checkedAt,warnings,check}=allergenDetails(f,catalog);
  const group=counts[scope]??={total:0,tagged:0};
  group.total++;
  if(warnings.length) group.tagged++;
  rows.push([f.id,f.name,scope,checkedAt,'Chưa xác minh',f.allergens.join(', ')||'Chưa ghi nhận',
    warnings.map(w=>w.label+' — '+w.ingredients.join(', ')).join(' | '),check.join(', '),
    scope==='menu'?'Hỏi quán về công thức, gia vị và tiếp xúc chéo':
      scope==='recipe'?'Kiểm tra công thức và chế biến thực tế':'Đối chiếu thành phần và nhãn gốc',
    scope==='menu'?catalog.sources[f.price.seller]:null]);
}
console.log(JSON.stringify({version:catalog.version,counts}));
if(process.argv[2]){
  const quote=v=>'"'+String(v??'').replaceAll('"','""')+'"';
  fs.writeFileSync(process.argv[2],'\uFEFF'+rows.map(row=>row.map(quote).join(',')).join('\r\n'),{flag:'wx'});
}
