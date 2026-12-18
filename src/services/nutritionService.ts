import {compareDiaryEntries,organizationFingerprint,organizationPlan,type OrganizedFood} from './diaryOrganization';
import {subscribeServerQuery} from './serverQuery';
/** Daily meal journal stored per verified Firebase user. */
import { addDoc, collection, deleteDoc, doc, query, where, serverTimestamp, runTransaction, getDocsFromServer, type Unsubscribe } from "firebase/firestore";
import { auth } from "./auth";
import { db } from "./firebase";

import {assertMealDate,assertWritableMealDate,mealDayFingerprint,mealContentFingerprint} from './mealDiaryModel';
import { calculateMeal, validateMealInput, type MealInput } from './foodCalculations';
export type { MealInput, MealType } from './foodCalculations';
export type MealEntry = MealInput & { id: string; dateKey: string; createdAt?: unknown; sortOrder?:number };
export type MealTotals = { calories: number; proteinGrams: number; carbsGrams: number; fatGrams: number; count: number };

import { vietnamDateKey } from "./vietnamDate";

/** Legacy name kept for App.tsx; always returns a Vietnam calendar date. */
export const localDateKey = vietnamDateKey;
function verifiedUid(expectedUid?:string): string {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) throw new Error("Bạn cần đăng nhập bằng email đã xác minh.");
  if(expectedUid!==undefined && user.uid!==expectedUid) throw new Error('Phiên đăng nhập đã thay đổi.');
  return user.uid;
}
function mealPayload(input:MealInput){return input.items?{name:input.name,mealType:input.mealType,items:input.items}:input;}
export function mealEntryFromData(id:string,data:Record<string,unknown>):MealEntry {
  return {...data,...(data.items!==undefined?calculateMeal(data.items as NonNullable<MealInput['items']>):{}),id} as MealEntry;
}
export async function addMeal(input: MealInput, expectedUid?:string, targetDateKey:string=localDateKey()): Promise<string> {
  const uid = verifiedUid(expectedUid);
  const values = validateMealInput(input);
  assertWritableMealDate(targetDateKey,localDateKey());
  const created = await addDoc(collection(db, "users", uid, "meal_logs"), {
    ...mealPayload(values),
    dateKey: targetDateKey, createdAt: serverTimestamp(),
  });
  return created.id;
}
export async function updateMeal(id: string, input: MealInput, expectedUid?:string): Promise<void> {
  const uid = verifiedUid(expectedUid);
  if (!id || id.includes('/')) throw new Error('Mã bản ghi không hợp lệ.');
  const values = validateMealInput(input);
  const ref = doc(db, 'users', uid, 'meal_logs', id);
  await runTransaction(db, async transaction => {
    const snapshot = await transaction.get(ref);
    if (!snapshot.exists()) throw new Error('Món ăn đã bị xóa. Hãy tải lại nhật ký.');
    verifiedUid(uid);
    const old = snapshot.data();
    if(Array.isArray(old.items) && !values.items)throw new Error('Bữa nhiều nguyên liệu cần được sửa theo từng nguyên liệu.');
    transaction.set(ref, {...mealPayload(values),dateKey:old.dateKey,createdAt:old.createdAt,...(old.sortOrder!=null?{sortOrder:old.sortOrder}:{}),updatedAt:serverTimestamp()});
  });
}
export async function deleteMeal(id: string, expectedUid?:string): Promise<void> {
  await deleteDoc(doc(db, "users", verifiedUid(expectedUid), "meal_logs", id));
}
export function subscribeMeals(uid: string, dateKey: string, onData: (items: MealEntry[]) => void, onError: (error: Error) => void): Unsubscribe {
  if (verifiedUid() !== uid) throw new Error("Không được đọc nhật ký người khác.");
  const q = query(collection(db, "users", uid, "meal_logs"), where("dateKey", "==", dateKey));
  return subscribeServerQuery(q, snapshot => {
    const rows: MealEntry[] = [];
    try {
      for(const doc of snapshot.docs) {
        const data=doc.data();
        rows.push(mealEntryFromData(doc.id,data));
      }
    } catch {
      onError(new Error('Dữ liệu thành phần bữa ăn không hợp lệ.'));
      return;
    }
    rows.sort(compareDiaryEntries);
    onData(rows);
  }, onError);
}
export function mealTotals(items: Pick<MealEntry, "calories"|"proteinGrams"|"carbsGrams"|"fatGrams">[]): MealTotals {
  return items.reduce<MealTotals>((total, meal) => ({
    calories: total.calories + meal.calories,
    proteinGrams: total.proteinGrams + meal.proteinGrams,
    carbsGrams: total.carbsGrams + meal.carbsGrams,
    fatGrams: total.fatGrams + meal.fatGrams,
    count: total.count + 1,
  }), { calories: 0, proteinGrams: 0, carbsGrams: 0, fatGrams: 0, count: 0 });
}


/** Atomic append with deterministic IDs per confirmation, making retries idempotent. */
export async function copyMealDay(sourceDate:string,targetDate:string,expectedUid:string,operationId:string,expectedRows:MealEntry[]){
  const uid=verifiedUid(expectedUid);
  assertMealDate(sourceDate);assertWritableMealDate(targetDate,localDateKey());
  if(sourceDate===targetDate)throw Error('Chọn ngày đích khác ngày nguồn.');
  if(!/^[A-Za-z0-9_-]{8,80}$/.test(operationId))throw Error('Phiên sao chép không hợp lệ. Hãy mở lại hộp sao chép.');
  const snapshot=await getDocsFromServer(query(collection(db,'users',uid,'meal_logs'),where('dateKey','==',sourceDate)));
  verifiedUid(uid);
  const rows=snapshot.docs.map(d=>mealEntryFromData(d.id,d.data())).sort(compareDiaryEntries);
  if(!rows.length)throw Error('Ngày nguồn chưa có món để sao chép.');
  if(rows.length>100)throw Error('Ngày nguồn có quá nhiều bữa; mỗi lần sao chép tối đa 100 bản ghi.');
  if(mealDayFingerprint(rows)!==mealDayFingerprint(expectedRows))throw Error('Ngày nguồn đã thay đổi. Hãy xem lại trước khi sao chép.');
  const plans=rows.map((entry,i)=>({entry,values:validateMealInput(entry),ref:doc(db,'users',uid,'meal_logs',`copy-${operationId}-${String(i).padStart(3,'0')}-${entry.id}`)}));
  return runTransaction(db,async transaction=>{
    const existing=await Promise.all(plans.map(p=>transaction.get(p.ref)));
    verifiedUid(uid);let created=0;
    for(const [i,plan] of plans.entries()){
      if(existing[i].exists()){
        const saved=mealEntryFromData(plan.ref.id,existing[i].data()!);
        if(saved.dateKey!==targetDate||mealContentFingerprint(saved)!==mealContentFingerprint(plan.entry))
          throw Error('Bữa đã sao chép có thay đổi. Kiểm tra ngày đích trước khi thử lại.');
      }else{
        transaction.set(plan.ref,{...mealPayload(plan.values),dateKey:targetDate,createdAt:serverTimestamp()});created++;
      }
    }
    return {count:plans.length,created};
  });
}

/** Only past days are eligible for the add-food history. */
export function subscribeRecentMeals(uid:string,today:string,onData:(rows:MealEntry[])=>void,onError:(e:Error)=>void):Unsubscribe{
  if(verifiedUid()!==uid)throw Error('Không được đọc nhật ký người khác.');assertMealDate(today);
  return subscribeServerQuery(query(collection(db,'users',uid,'meal_logs'),where('dateKey','<',today)),snapshot=>{
    try{onData(snapshot.docs.map(d=>mealEntryFromData(d.id,d.data())));}catch{onError(Error('Dữ liệu món đã ăn không hợp lệ.'));}
  },onError);
}
/** Snapshot-backed transaction: delete/move/reorder only, never accept edited nutrients from the UI. */
export async function saveDiaryOrganization(day:string,expectedUid:string,expectedRows:MealEntry[],rows:OrganizedFood[],operationId:string){
  const uid=verifiedUid(expectedUid);assertMealDate(day);
  if(!/^[A-Za-z0-9_-]{8,80}$/.test(operationId))throw Error('Phiên chỉnh sửa không hợp lệ.');
  const plans=organizationPlan(expectedRows,day,rows),used=new Set<string>();
  const outputs=plans.map((plan,index)=>{const reuse=!used.has(plan.sourceId);used.add(plan.sourceId);
    return {...plan,id:reuse?plan.sourceId:`org-${operationId}-${String(index).padStart(3,'0')}`};});
  const snapshot=await getDocsFromServer(query(collection(db,'users',uid,'meal_logs'),where('dateKey','==',day)));verifiedUid(uid);
  const current=snapshot.docs.map(d=>mealEntryFromData(d.id,d.data()));
  const matchesResult=(items:MealEntry[])=>items.length===outputs.length&&outputs.every(p=>{const saved=items.find(e=>e.id===p.id);
    return saved?.sortOrder===p.sortOrder&&saved.dateKey===day&&mealContentFingerprint(saved)===mealContentFingerprint(p.input as MealEntry);});
  if(matchesResult(current))return; // A prior confirmation may already have committed before a network failure.
  if(organizationFingerprint(current)!==organizationFingerprint(expectedRows))throw Error('Nhật ký đã thay đổi. Hãy mở lại màn chỉnh sửa để tải bản mới.');
  const originals=new Map(expectedRows.map(e=>[e.id,e])),allIds=[...new Set([...originals.keys(),...outputs.map(p=>p.id)])];
  await runTransaction(db,async transaction=>{
    const snapshots=await Promise.all(allIds.map(id=>transaction.get(doc(db,'users',uid,'meal_logs',id))));verifiedUid(uid);
    const saved=snapshots.filter(s=>s.exists()).map(s=>mealEntryFromData(s.id,s.data()!));
    if(matchesResult(saved))return;
    const originalSaved=saved.filter(e=>originals.has(e.id));
    if(organizationFingerprint(originalSaved)!==organizationFingerprint(expectedRows)||saved.some(e=>!originals.has(e.id)))
      throw Error('Nhật ký đã thay đổi. Hãy mở lại màn chỉnh sửa để tải bản mới.');
    const keep=new Set(outputs.map(p=>p.id));
    for(const id of originals.keys())if(!keep.has(id))transaction.delete(doc(db,'users',uid,'meal_logs',id));
    for(const plan of outputs){
      const original=originals.get(plan.id);
      transaction.set(doc(db,'users',uid,'meal_logs',plan.id),{...mealPayload(plan.input),dateKey:day,sortOrder:plan.sortOrder,
        createdAt:original?.createdAt??serverTimestamp(),updatedAt:serverTimestamp()});
    }
  });
}
