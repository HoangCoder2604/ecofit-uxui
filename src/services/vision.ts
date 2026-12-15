import groups from '../data/visionGroups.json';
import type {Food} from './foodCatalog';

export function visionOptions(value:unknown, foods:Food[]) {
  const {status,ranked}=(value??{}) as {status?:unknown;ranked?:unknown};
  if(!Array.isArray(ranked) || ranked.length>3 || new Set(ranked).size!==ranked.length ||
     ranked.some(key=>!groups.some(g=>g.key===key)) || (status==='match')!==(ranked.length>0))
    throw Error('Phản hồi ảnh không hợp lệ.');
  if(status==='unclear') throw Error('Ảnh chưa rõ. Chụp lại một món chính đủ sáng.');
  if(status==='outside') throw Error('Món này ngoài 12 nhóm thử nghiệm. Hãy tra cứu thủ công.');
  if(status==='nonfood') throw Error('Chưa thấy món ăn trong ảnh.');
  if(status!=='match') throw Error('Phản hồi ảnh không hợp lệ.');
  return ranked.map(key=>{
    const group=groups.find(g=>g.key===key)!;
    return {label:group.label,items:group.ids.flatMap(id=>foods.filter(f=>f.id===id && f.parts))};
  });
}

export async function recognize(data:string,pin:string,signal:AbortSignal) {
  if(!/^\d{8}$/.test(pin)) throw Error('Nhập đủ 8 số ghép nối.');
  if(!data || data.length>2000000) throw Error('Ảnh quá lớn hoặc không đọc được.');
  let response;
  try {
    response=await fetch('http://127.0.0.1:8791/recognize',{method:'POST',signal,
      headers:{Authorization:'Bearer '+pin,'Content-Type':'text/plain'},body:data});
  } catch {throw Error('Không kết nối được máy thử. Kiểm tra USB hoặc tra cứu thủ công.');}
  if(response.status===429) throw Error('Đã chạm giới hạn lượt gửi. Hãy thử lại sau.');
  if(response.status===401) throw Error('Mã chưa đúng. Kiểm tra 8 số trên máy thử rồi nhập lại.');
  if(response.status===403) throw Error('Phiên ghép nối đã hết hạn hoặc bị khóa. Khởi động lại máy chủ để lấy mã mới.');
  if(response.status===504) throw Error('Gemini phản hồi quá lâu. Kiểm tra mạng rồi thử lại.');
  if(response.status===503) throw Error('Gemini tạm thời chưa sẵn sàng. Hãy thử lại sau.');
  if(!response.ok) throw Error('Chưa nhận diện được. Thử lại sau hoặc tra cứu thủ công.');
  try {return await response.json();}
  catch {throw Error('Không đọc được kết quả. Hãy thử lại hoặc tra cứu thủ công.');}
}
