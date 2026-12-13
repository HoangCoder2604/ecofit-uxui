/** Daily meal journal stored per verified Firebase user. */
import { addDoc, collection, deleteDoc, doc, onSnapshot, query, where, serverTimestamp, runTransaction, type Unsubscribe } from "firebase/firestore";
import { auth } from "./auth";
import { db } from "./firebase";

import { validateMealInput, type MealInput } from './foodCalculations';
export type { MealInput, MealType } from './foodCalculations';
export type MealEntry = MealInput & { id: string; dateKey: string; createdAt?: unknown };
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
export async function addMeal(input: MealInput, expectedUid?:string): Promise<string> {
  const uid = verifiedUid(expectedUid);
  const values = validateMealInput(input);
  const created = await addDoc(collection(db, "users", uid, "meal_logs"), {
    ...values,
    dateKey: localDateKey(), createdAt: serverTimestamp(),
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
    transaction.set(ref, {...values,dateKey:old.dateKey,createdAt:old.createdAt,updatedAt:serverTimestamp()});
  });
}
export async function deleteMeal(id: string): Promise<void> {
  await deleteDoc(doc(db, "users", verifiedUid(), "meal_logs", id));
}
export function subscribeMeals(uid: string, dateKey: string, onData: (items: MealEntry[]) => void, onError: (error: Error) => void): Unsubscribe {
  if (verifiedUid() !== uid) throw new Error("Không được đọc nhật ký người khác.");
  const q = query(collection(db, "users", uid, "meal_logs"), where("dateKey", "==", dateKey));
  return onSnapshot(q, snapshot => {
    const rows = snapshot.docs.map(d => ({ ...(d.data() as Omit<MealEntry, "id">), id: d.id }));
    rows.sort((a,b) => (a.createdAt as any)?.seconds - (b.createdAt as any)?.seconds || 0);
    onData(rows);
  }, onError);
}
export function mealTotals(items: MealEntry[]): MealTotals {
  return items.reduce((total, meal) => ({
    calories: total.calories + meal.calories,
    proteinGrams: total.proteinGrams + meal.proteinGrams,
    carbsGrams: total.carbsGrams + meal.carbsGrams,
    fatGrams: total.fatGrams + meal.fatGrams,
    count: total.count + 1,
  }), { calories: 0, proteinGrams: 0, carbsGrams: 0, fatGrams: 0, count: 0 });
}
