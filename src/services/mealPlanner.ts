import type {Catalog} from './foodCatalog';
import {planKey,suggest,type PlanOptions} from './budget';
import {validatePlan,type CheckedPlan} from './planValidation';
export function recommendPlans(c:Catalog,o:PlanOptions){
  if(!o)return {plans:[] as CheckedPlan[],minimum:Infinity,status:'invalid-input',message:'Thiếu thông tin để tạo thực đơn.',rejected:{}};
  const raw=suggest(c,o),plans:CheckedPlan[]=[],rejected:Record<string,number>={};
  if(o.target===0)return {...raw,plans,status:'missing-target',message:'Hoàn thiện hồ sơ để có mục tiêu năng lượng.',rejected};
  for(const proposal of raw.plans){const checked=validatePlan(c,proposal,o);if(checked.ok)plans.push(checked.plan);else rejected[checked.code]=(rejected[checked.code]??0)+1;}
  plans.sort((a,b)=>a.score-b.score||a.total-b.total||planKey(a).localeCompare(planKey(b)));
  const status=plans.length?'ready':raw.plans.length?'rejected-plans':raw.reason;
  const messages:Record<string,string>={
    'invalid-input':'Kiểm tra ngân sách, mục tiêu và ngày dữ liệu.',
    'invalid-catalog':'Kho thực phẩm chưa hợp lệ. Hãy mở lại để tải dữ liệu.',
    'restrictions-unverified':'Chưa có đủ bằng chứng thành phần phù hợp với hạn chế thực phẩm của bạn.',
    'no-eligible-foods':'Chưa đủ món chính có giá hợp lệ để ghép ba bữa.',
    'insufficient-budget':'Ngân sách chưa đủ cho ba bữa theo giá hiện có.',
    'rejected-plans':'Kết quả không vượt qua bước kiểm tra dinh dưỡng và giá. Hãy thử lại.',
  };
  return {...raw,plans,status,message:messages[status]??'',rejected};
}
