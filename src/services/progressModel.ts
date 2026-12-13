import { vietnamDateKey, shiftVietnamDateKey } from './vietnamDate';
export type Measurement = {dateKey:string;weightKg:number;heightCm:number|null;bodyFatMeasuredPercent:number|null;createdAt?:unknown;updatedAt?:unknown};
export function weightSeries(entries:Measurement[]):Measurement[] {
  return entries.filter(e=>{
    try{return shiftVietnamDateKey(e.dateKey,0)===e.dateKey && Number.isFinite(e.weightKg) && e.weightKg>=20 && e.weightKg<=350;}
    catch{return false;}
  }).sort((a,b)=>a.dateKey.localeCompare(b.dateKey));
}
export function measurementForProfile(profile:{weightKg:number|null;heightCm:number|null;bodyFatMeasuredPercent:number|null},date=new Date()):Measurement|null {
  if(profile.weightKg==null || !Number.isFinite(profile.weightKg) || profile.weightKg<20 || profile.weightKg>350)return null;
  return {dateKey:vietnamDateKey(date),weightKg:profile.weightKg,heightCm:profile.heightCm,bodyFatMeasuredPercent:profile.bodyFatMeasuredPercent};
}
