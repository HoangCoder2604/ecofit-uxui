import { calculateHealth, isHealthGoal, parseBirthday, type BiologicalSex, type HealthGoal } from './healthCalculations';

export type AllergyStatus = 'unspecified'|'none'|'avoid';
export type ProfileValues = {
  sex: BiologicalSex|null; birthDate:string|null; heightCm:number|null; weightKg:number|null;
  goal:HealthGoal|null; activityFactor:number|null; bodyFatMeasuredPercent:number|null;
  dailyBudgetVnd:number|null; allergyStatus:AllergyStatus; avoidedFoods:('peanut'|'milk')[]; setupComplete:boolean;
};
export const EMPTY_PROFILE: ProfileValues = {
  sex:null,birthDate:null,heightCm:null,weightKg:null,goal:null,activityFactor:null,
  bodyFatMeasuredPercent:null,dailyBudgetVnd:null,allergyStatus:'unspecified',avoidedFoods:[],setupComplete:false,
};
export function normalizeProfile(value: Partial<ProfileValues>): ProfileValues {
  return {...EMPTY_PROFILE,...value,
    goal:isHealthGoal(value.goal)?value.goal:null,
    dailyBudgetVnd:value.dailyBudgetVnd ?? null,
    allergyStatus:['none','avoid'].includes(value.allergyStatus ?? '')?value.allergyStatus!:'unspecified',
    avoidedFoods:Array.isArray(value.avoidedFoods)?[...new Set(value.avoidedFoods.filter(v=>v==='peanut'||v==='milk'))]:[],
  };
}
export function missingProfileFields(profile: ProfileValues): string[] {
  const missing:string[]=[];
  if (!isHealthGoal(profile.goal)) missing.push('mục tiêu');
  if (!profile.sex || !profile.birthDate || profile.heightCm==null || profile.weightKg==null ||
      !calculateHealth({sex:profile.sex,birthDate:profile.birthDate??'',heightCm:profile.heightCm??NaN,weightKg:profile.weightKg??NaN,goal:profile.goal??undefined,activityFactor:profile.activityFactor??undefined})) missing.push('hồ sơ cơ thể hợp lệ');
  if (profile.activityFactor==null) missing.push('mức vận động');
  if (profile.dailyBudgetVnd==null) missing.push('ngân sách');
  if (profile.allergyStatus==='unspecified' || (profile.allergyStatus==='avoid' && profile.avoidedFoods.length===0) ||
      (profile.allergyStatus==='none' && profile.avoidedFoods.length>0)) missing.push('lựa chọn dị ứng');
  return missing;
}
export function validateProfilePatch(values: Partial<ProfileValues>, existing: ProfileValues): Partial<ProfileValues> {
  const allowed=Object.keys(EMPTY_PROFILE);
  if (Object.keys(values).some(k=>!allowed.includes(k))) throw new Error('Trường hồ sơ không hợp lệ.');
  const p=normalizeProfile({...existing,...values});
  for(const [key,min,max] of [['heightCm',80,250],['weightKg',20,350],['activityFactor',1.2,2],['bodyFatMeasuredPercent',2,75],['dailyBudgetVnd',1000,10000000]] as const) {
    const n=p[key]; if(n!==null && (!Number.isFinite(n)||n<min||n>max)) throw new Error(`Giá trị ${key} không hợp lệ.`);
  }
  if(p.sex!==null && p.sex!=='male' && p.sex!=='female') throw new Error('Giới tính không hợp lệ.');
  if(p.goal!==null && !isHealthGoal(p.goal)) throw new Error('Mục tiêu không hợp lệ.');
  if(values.goal!==undefined && values.goal!==null && !isHealthGoal(values.goal)) throw new Error('Mục tiêu không hợp lệ.');
  if(p.birthDate!==null && !parseBirthday(p.birthDate)) throw new Error('Ngày sinh không hợp lệ.');
  if(values.allergyStatus!==undefined && !['unspecified','none','avoid'].includes(values.allergyStatus)) throw new Error('Lựa chọn dị ứng không hợp lệ.');
  if(values.avoidedFoods!==undefined && (!Array.isArray(values.avoidedFoods)||values.avoidedFoods.some(v=>v!=='peanut'&&v!=='milk'))) throw new Error('Thực phẩm tránh không hợp lệ.');
  if(p.allergyStatus!=='avoid' && p.avoidedFoods.length) throw new Error('Không thể chọn không dị ứng cùng thực phẩm tránh.');
  if(p.allergyStatus==='avoid' && !p.avoidedFoods.length) throw new Error('Hãy chọn thực phẩm cần tránh.');
  if(values.setupComplete!==undefined && typeof values.setupComplete!=='boolean') throw new Error('Trạng thái hồ sơ không hợp lệ.');
  if(p.setupComplete && missingProfileFields(p).length) throw new Error('Cần hoàn thiện: '+missingProfileFields(p).join(', ')+'.');
  return Object.fromEntries(Object.keys(values).map(key=>[key,p[key as keyof ProfileValues]])) as Partial<ProfileValues>;
}
export function profileToFields(profile: Partial<ProfileValues>|null): Record<string,string> {
  const p=normalizeProfile(profile??{});
  return {goal:p.goal??'',sex:p.sex??'',birthDate:p.birthDate??'',height:p.heightCm==null?'':String(p.heightCm),
    weight:p.weightKg==null?'':String(p.weightKg),bodyFat:p.bodyFatMeasuredPercent==null?'':String(p.bodyFatMeasuredPercent),
    activityFactor:p.activityFactor==null?'':String(p.activityFactor),dailyBudgetVnd:p.dailyBudgetVnd==null?'':String(p.dailyBudgetVnd),
    allergyStatus:p.allergyStatus,avoidedFoods:p.avoidedFoods.join(',')};
}
export function profileChoices(profile: Partial<ProfileValues>|null): Record<string,boolean> {
  const p=normalizeProfile(profile??{});
  return {'148:3579':p.activityFactor===1.2,'148:3595':p.activityFactor===1.375,'148:3610':p.activityFactor===1.55,
    '148:3711':p.dailyBudgetVnd===50000,'148:3726':p.dailyBudgetVnd===70000,'148:3741':p.dailyBudgetVnd===100000,
    '148:3772':p.allergyStatus==='none','148:3787':p.avoidedFoods.includes('peanut'),'148:3802':p.avoidedFoods.includes('milk')};
}
export function allergySelection(choices:Record<string,boolean>,id:string): {allergyStatus:AllergyStatus;avoidedFoods:('peanut'|'milk')[]} {
  if(id==='148:3772') return {allergyStatus:'none',avoidedFoods:[]};
  const avoidedFoods:('peanut'|'milk')[]=[];
  if(id==='148:3787'?!choices[id]:choices['148:3787']) avoidedFoods.push('peanut');
  if(id==='148:3802'?!choices[id]:choices['148:3802']) avoidedFoods.push('milk');
  return {allergyStatus:avoidedFoods.length?'avoid':'unspecified',avoidedFoods};
}

/** Fields are authoritative while editing; stale UI choice flags cannot override them. */
export function profileChoicesFromFields(fields:Record<string,string>):Record<string,boolean>{
  return profileChoices({activityFactor:fields.activityFactor?Number(fields.activityFactor):null,
    dailyBudgetVnd:fields.dailyBudgetVnd?Number(fields.dailyBudgetVnd):null,
    allergyStatus:fields.allergyStatus as AllergyStatus,
    avoidedFoods:(fields.avoidedFoods||'').split(',').filter(v=>v==='peanut'||v==='milk')});
}
