import rawScreens from './screens.json';
import {shiftVietnamDateKey} from '../services/vietnamDate';

export type Values=Record<string,string>;
export type Entry={id:string;values:Values;checked?:boolean;created:string};
export type LocalData={version:1;records:Record<string,Entry[]>;settings:Record<string,Values>};
export type Field={key:string;label:string;type:'text'|'long'|'number'|'date'|'time'|'choice';placeholder:string;options?:string[];min?:number;max?:number;default?:string;optional?:boolean};
export type Block=
 | {kind:'link';title:string;subtitle:string;to:string;primary?:boolean}
 | {kind:'info';title:string;text:string}
 | {kind:'metric';title:string;items:{label:string;key:string;sample:string}[]}
 | {kind:'special';view:string;title:string}
 | {kind:'records';title:string;collection:string;fields:string[];empty:string;add?:string;check?:boolean}
 | {kind:'form';collection:string;fields:Field[];submit:string;to:string;mode:'append'|'setting'|'upsert';unique?:string;derive?:string};
export type FormBlock=Extract<Block,{kind:'form'}>;
export type Screen={key:string;group:string;title:string;description:string;parent:string;blocks:Block[];implementation:string};
export const SCREENS=rawScreens as Screen[];
export const SCREEN_MAP=new Map(SCREENS.map(s=>[s.key,s]));
export const emptyData=():LocalData=>({version:1,records:{},settings:{}});
export const storeKey=(uid:string)=>'ecofit:v3:local:'+uid;
export const entries=(s:LocalData,k:string):Entry[]=>s.records[k]??[];
export const number=(s:string|number|undefined)=>{if(s===undefined||s==='')return NaN;return /^\d+(?:[.,]\d+)?$/.test(String(s).trim())?Number(String(s).trim().replace(',','.')):NaN;};
export const fmt=(v:number,digits=1)=>Number.isFinite(v)?v.toLocaleString('vi-VN',{maximumFractionDigits:digits}):'—';
export const money=(n:number)=>fmt(n,0)+' đ';
export const duration=(minutes:number)=>Number.isFinite(minutes)?`${Math.floor(minutes/60)} giờ ${Math.round(minutes%60)} phút`:'Chưa ghi';
export const rangeDays=(day:string,count:number,forward=false)=>Array.from({length:count},(_,i)=>shiftVietnamDateKey(day,forward?i:i-count+1));
export const isDay=(s:string)=>{try{return shiftVietnamDateKey(s,0)===s;}catch{return false;}};
export function sleepMinutes(bed:string,wake:string){const time=(s:string)=>{if(!/^([01]\d|2[0-3]):[0-5]\d$/.test(s))throw Error('Giờ phải theo HH:mm.');const [h,m]=s.split(':').map(Number);return h*60+m;};const a=time(bed),b=time(wake),d=(b-a+1440)%1440;if(!d)throw Error('Giờ ngủ và thức dậy không thể giống nhau.');return d;}
export function initialFields(block:FormBlock,today:string,data:LocalData):Values{const previous=block.mode==='setting'?data.settings[block.collection]??{}:{};return Object.fromEntries(block.fields.map(f=>[f.key,previous[f.key]??(f.default==='@today'?today:f.default??'')]));}
export function validateForm(block:FormBlock,input:Values,today:string):Values{
 const result:Values={};
 for(const f of block.fields){let v=(input[f.key]??'').trim();if(!v&&f.optional){result[f.key]='';continue;}if(!v)throw Error('Vui lòng nhập '+f.label.toLowerCase()+'.');
 if(v.length>(f.type==='long'?500:120))throw Error(f.label+' quá dài.');
 if(f.type==='number'){const n=number(v);if(!Number.isFinite(n)||n<(f.min??0)||n>(f.max??10000000))throw Error(f.label+` phải từ ${f.min??0} đến ${f.max??10000000}.`);if(['cost','days','minutes','sets','reps','ml'].includes(f.key)&&!Number.isInteger(n))throw Error(f.label+' phải là số nguyên.');v=String(n);}
 if(f.type==='date'&&!isDay(v))throw Error('Ngày không hợp lệ. Dùng YYYY-MM-DD.');
 if(f.type==='time'&&!/^([01]\d|2[0-3]):[0-5]\d$/.test(v))throw Error(f.label+' phải theo HH:mm.');
 if(f.type==='choice'&&!f.options?.includes(v))throw Error('Vui lòng chọn '+f.label.toLowerCase()+'.');
 result[f.key]=v;}
 if(['sleep','workouts','purchases','mealNotes','bodyMeasurements','progressNotes','sleepNotes','micros','waste'].includes(block.collection)&&result.date>today)throw Error('Không thể ghi nhật ký cho ngày tương lai.');
 if(block.derive==='sleep')result.duration=String(sleepMinutes(result.bed,result.wake));
 if(block.derive==='measurements'&&!['waist','hip','chest'].some(k=>result[k]))throw Error('Nhập ít nhất một số đo.');
 if(block.derive==='habit')result.days=String(Math.floor(number(result.days)));
 return result;
}
export function withEntry(data:LocalData,collection:string,values:Values,id:string,created:string,unique?:string):LocalData{
 const old=entries(data,collection);let list=unique?old.filter(e=>e.values[unique]!==values[unique]):old;
 if(list.length>=500)throw Error('Đã đạt 500 bản ghi. Hãy xuất hoặc xóa bớt dữ liệu trước khi thêm.');
 return {...data,records:{...data.records,[collection]:[{id,values:{...values},created},...list]}};
}
export function withSetting(data:LocalData,key:string,values:Values):LocalData{return {...data,settings:{...data.settings,[key]:{...values}}};}
export function withoutEntry(data:LocalData,key:string,id:string):LocalData{return {...data,records:{...data.records,[key]:entries(data,key).filter(e=>e.id!==id)}};}
export function toggleEntry(data:LocalData,key:string,id:string):LocalData{return {...data,records:{...data.records,[key]:entries(data,key).map(e=>e.id===id?{...e,checked:!e.checked}:e)}};}
export function readData(raw:string|null):LocalData{
 if(raw===null)return emptyData();const d=JSON.parse(raw) as LocalData;
 if(d?.version!==1||!d.records||Array.isArray(d.records)||!d.settings||Array.isArray(d.settings))throw Error('Dữ liệu mở rộng không đúng phiên bản.');
 const valueMap=(v:unknown)=>!!v&&typeof v==='object'&&!Array.isArray(v)&&Object.values(v).every(x=>typeof x==='string');
 if(!Object.values(d.records).every(r=>Array.isArray(r)&&r.length<=500&&r.every(e=>e&&typeof e.id==='string'&&typeof e.created==='string'&&valueMap(e.values)))||!Object.values(d.settings).every(valueMap))throw Error('Dữ liệu mở rộng không hợp lệ.');
 return d;
}
export function sumEntries(list:Entry[],key:string){return list.reduce((a,e)=>{const n=number(e.values[key]);return a+(Number.isFinite(n)?n:0);},0);}
export function daysEntries(list:Entry[],today:string,days:number){const start=shiftVietnamDateKey(today,1-days);return list.filter(e=>e.values.date>=start&&e.values.date<=today);}
export function habitActive(h:Entry,day:string){return isDay(h.values.start)&&Number.isInteger(number(h.values.days))&&number(h.values.days)>0&&day>=h.values.start&&day<shiftVietnamDateKey(h.values.start,number(h.values.days));}
export function habitChecked(data:LocalData,id:string,day:string){return entries(data,'habitChecks').some(e=>e.values.habit===id&&e.values.date===day);}
export function toggleHabit(data:LocalData,habit:Entry,day:string,id:string,created:string):LocalData{if(!habitActive(habit,day))throw Error('Ngày không thuộc lịch thói quen.');const old=entries(data,'habitChecks').find(e=>e.values.habit===habit.id&&e.values.date===day);return old?withoutEntry(data,'habitChecks',old.id):withEntry(data,'habitChecks',{habit:habit.id,date:day},id,created);}
export const EXERCISES=[
 {id:'walk',name:'Đi bộ',type:'Sức bền',steps:['Chọn tuyến đường bằng phẳng, giày phù hợp.','Bắt đầu với nhịp chậm, giữ hơi thở tự nhiên.','Giảm tốc độ dần trước khi dừng.'],note:'Tăng thời lượng từ từ theo khả năng.'},
 {id:'chair',name:'Đứng lên từ ghế',type:'Sức mạnh',steps:['Dùng ghế chắc chắn, đặt chân trên sàn.','Nghiêng thân nhẹ về trước rồi đứng lên.','Ngồi xuống chậm, kiểm soát động tác.'],note:'Có thể dùng tay hỗ trợ nếu cần.'},
 {id:'wall',name:'Chống đẩy tường',type:'Sức mạnh',steps:['Đứng đối diện tường, tay ngang vai.','Gập khuỷu tay và đưa thân về gần tường.','Đẩy nhẹ trở về vị trí đầu.'],note:'Giữ lưng và cổ ở vị trí thoải mái.'},
 {id:'shoulder',name:'Xoay vai nhẹ',type:'Linh hoạt',steps:['Đứng hoặc ngồi thẳng, thả lỏng vai.','Xoay vai từ từ theo vòng nhỏ.','Đổi chiều, không cố kéo quá mức.'],note:'Dừng nếu đau vai.'},
 {id:'calf',name:'Nhón gót có hỗ trợ',type:'Thăng bằng',steps:['Đứng cạnh vật hỗ trợ chắc chắn.','Nhấc gót từ từ và giữ thăng bằng.','Hạ gót chậm về sàn.'],note:'Giữ tay hỗ trợ nếu cần.'}
];
export const CHALLENGES=[{id:'walk',name:'Vận động nhẹ',description:'Dành một khoảng thời gian vận động phù hợp mỗi ngày.',days:7},{id:'water',name:'Nhớ uống nước',description:'Chủ động ghi nhận lượng nước theo nhu cầu của bạn.',days:7},{id:'meal',name:'Ghi nhật ký bữa ăn',description:'Ghi lại ít nhất một bữa ăn khi bạn thấy hữu ích.',days:7},{id:'sleep',name:'Chuẩn bị giờ ngủ',description:'Thực hiện một thói quen thư giãn trước khi ngủ.',days:7}];
