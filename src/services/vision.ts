import {auth} from './auth';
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

export async function recognize(data:string,expectedUid:string,signal:AbortSignal) {
  if(!data||data.length>2000000)throw Error('Ảnh quá lớn hoặc không đọc được.');
  const gateway=process.env.EXPO_PUBLIC_VISION_GATEWAY_URL?.trim();
  if(gateway&&!/^https:\/\/ecofit-vision-qa\.[a-z0-9-]+\.workers\.dev$/.test(gateway))
    throw Error('Địa chỉ máy chủ nhận diện không hợp lệ.');
  const endpoint=(gateway||'http://127.0.0.1:8791')+'/recognize';
  const user=auth.currentUser;
  if(!user||user.isAnonymous)throw Error('Hãy đăng nhập bằng tài khoản EcoFit để nhận diện món ăn.');
  const current=()=>{
    if(signal.aborted)throw Error('Đã hủy nhận diện.');
    if(auth.currentUser!==user||user.uid!==expectedUid||user.isAnonymous)throw Error('Phiên đăng nhập đã thay đổi. Hãy mở lại chức năng nhận diện.');
  };
  current();
  const messages:Record<string,string>={
    AUTH_REQUIRED:'Chưa xác thực được tài khoản với máy chủ. Hãy đăng nhập lại.',
    AUTH_INVALID_TOKEN:'Phiên đăng nhập không được máy chủ chấp nhận. Hãy đăng nhập lại hoặc kiểm tra cấu hình project.',
    AUTH_TOKEN_EXPIRED:'Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại để tiếp tục.',
    AUTH_UNAVAILABLE:'Máy chủ chưa xác minh được tài khoản với Firebase. Hãy thử lại sau.',
    AUTH_RATE_LIMIT:'Đang có quá nhiều yêu cầu xác thực. Chờ một phút rồi thử lại.',
    GEMINI_REQUEST_REJECTED:'Gemini từ chối yêu cầu. Kiểm tra API key và cấu hình model ở máy chủ.',
    GEMINI_KEY_INVALID:'Gemini API key không hợp lệ. Liên hệ người quản lý bản thử nghiệm.',
    GEMINI_BILLING_REQUIRED:'Project đang bị chặn vì điều kiện thanh toán. Kiểm tra đúng project Free Tier.',
    GEMINI_ACCESS_DENIED:'API key hoặc project chưa có quyền gọi Gemini. Kiểm tra quyền và hạn chế của key.',
    GEMINI_MODEL_UNAVAILABLE:'Model nhận diện chưa khả dụng. Kiểm tra cấu hình model và project.',
    GEMINI_QUOTA:'Gemini đã hết hạn mức hoặc đang giới hạn tốc độ. Chờ rồi thử lại hoặc tra cứu thủ công.',
    DAILY_LIMIT:'Đã hết lượt nhận diện hôm nay. Bạn có thể tra cứu thủ công.',
    REQUEST_RATE_LIMIT:'Đang có yêu cầu xử lý hoặc gửi quá nhanh. Chờ một phút rồi thử lại.',
    GATEWAY_CONFIGURATION:'Cấu hình gateway không hợp lệ. Kiểm tra lại API key ở máy chủ.',
    GATEWAY_NETWORK:gateway?'Máy chủ chưa kết nối được với Gemini. Hãy thử lại hoặc tra cứu thủ công.':'Máy tính không gửi được yêu cầu đến Gemini. Xem log gateway và kiểm tra mạng máy tính.',
    GEMINI_TIMEOUT:'Gemini chưa trả xong trong thời gian chờ. Xem log gateway; thử lại hoặc tra cứu thủ công.',
    GEMINI_RESPONSE_INVALID:'Gemini trả kết quả không đúng định dạng. Thử ảnh khác hoặc tra cứu thủ công.',
  };
  for(let attempt=0;attempt<2;attempt++){
    current();let token:string;
    try{token=await user.getIdToken(attempt===1);}
    catch{current();throw Error('Không lấy được phiên đăng nhập. Kiểm tra mạng hoặc đăng nhập lại.');}
    current();if(!token)throw Error('Không lấy được phiên đăng nhập. Hãy đăng nhập lại.');
    let response:Response;
    try{
      response=await fetch(endpoint,{redirect:'error',method:'POST',signal,
        headers:{Authorization:'Bearer '+token,'Content-Type':'text/plain'},body:data});
    }catch{current();throw Error(gateway?'Không kết nối được máy chủ nhận diện. Hãy kiểm tra mạng.':'Không kết nối được máy thử. Kiểm tra USB hoặc tra cứu thủ công.');}
    current();let value:unknown;
    try{value=await response.json();}
    catch{if(response.ok)throw Error('Không đọc được kết quả. Hãy thử lại hoặc tra cứu thủ công.');}
    current();
    const code=(value as {code?:string}|undefined)?.code;
    if(attempt===0&&response.status===401)continue;
    if(!response.ok){
      if(code&&Object.hasOwn(messages,code))throw Error(messages[code]);
      if(response.status===401||response.status===403)throw Error('Không xác thực được tài khoản với gateway. Hãy đăng nhập lại và kiểm tra máy chủ.');
      if(response.status===429)throw Error('Đã chạm giới hạn lượt gửi. Hãy thử lại sau.');
      if(response.status===504)throw Error('Gemini phản hồi quá lâu. Xem log gateway rồi thử lại.');
      if(response.status===503)throw Error('Dịch vụ nhận diện tạm thời chưa sẵn sàng. Hãy thử lại sau.');
      throw Error('Chưa nhận diện được. Thử lại sau hoặc tra cứu thủ công.');
    }
    return value;
  }
  throw Error('Không xác thực được phiên đăng nhập. Hãy đăng nhập lại.');
}
