/** Firestore-backed workout sessions. Each record belongs to one verified account and Vietnam calendar day. */
import { addDoc, collection, deleteDoc, doc, onSnapshot, query, serverTimestamp, where, type Unsubscribe } from "firebase/firestore";
import { auth } from "./auth";
import { db } from "./firebase";
import { vietnamDateKey } from "./vietnamDate";

export type WorkoutSession = {
  id: string;
  name: string;
  durationMinutes: number;
  exerciseName: string;
  sets: number;
  reps: number;
  weightKg: number;
  notes: string;
  dateKey: string;
  createdAt?: unknown;
};
export type WorkoutDraft = Omit<WorkoutSession, "id" | "dateKey" | "createdAt">;

function verifiedUid(): string {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) throw new Error("Vui lòng đăng nhập và xác minh email trước khi ghi buổi tập.");
  return user.uid;
}
function validNumber(value: number, low: number, high: number, label: string): void {
  if (!Number.isFinite(value) || value < low || value > high) throw new Error(`${label} phải từ ${low} đến ${high}.`);
}
export async function addWorkout(input: WorkoutDraft): Promise<string> {
  const uid = verifiedUid();
  const name = input.name.trim();
  const exerciseName = input.exerciseName.trim();
  const notes = input.notes.trim();
  if (!name || name.length > 100) throw new Error("Tên buổi tập cần từ 1 đến 100 ký tự.");
  if (!exerciseName || exerciseName.length > 100) throw new Error("Vui lòng nhập tên bài tập.");
  if (notes.length > 500) throw new Error("Ghi chú không vượt quá 500 ký tự.");
  validNumber(input.durationMinutes, 1, 600, "Thời lượng");
  validNumber(input.sets, 1, 100, "Số hiệp");
  validNumber(input.reps, 0, 1000, "Số lần lặp");
  validNumber(input.weightKg, 0, 500, "Mức tạ");
  if (![input.durationMinutes, input.sets, input.reps].every(Number.isInteger)) {
    throw new Error("Thời lượng, số hiệp và số lần lặp phải là số nguyên.");
  }
  const saved = await addDoc(collection(db, "users", uid, "workout_sessions"), {
    name, exerciseName, durationMinutes: input.durationMinutes,
    sets: input.sets, reps: input.reps, weightKg: input.weightKg,
    notes, dateKey: vietnamDateKey(), createdAt: serverTimestamp(),
  });
  return saved.id;
}
export function subscribeWorkouts(uid: string, dateKey: string, onData: (entries: WorkoutSession[]) => void, onError: (error: Error) => void): Unsubscribe {
  if (verifiedUid() !== uid) throw new Error("Không được xem nhật ký của người khác.");
  return onSnapshot(query(collection(db, "users", uid, "workout_sessions"), where("dateKey", "==", dateKey)), snapshot => {
    const entries = snapshot.docs.map(d => ({ ...d.data(), id: d.id } as WorkoutSession));
    entries.sort((a,b) => ((b.createdAt as {seconds?:number})?.seconds ?? 0) - ((a.createdAt as {seconds?:number})?.seconds ?? 0));
    onData(entries);
  }, onError);
}
export async function deleteWorkout(id: string): Promise<void> {
  if (!id || id.includes("/")) throw new Error("Buổi tập không hợp lệ.");
  await deleteDoc(doc(db, "users", verifiedUid(), "workout_sessions", id));
}
export function workoutTotals(entries: WorkoutSession[]) {
  return {count:entries.length, minutes:entries.reduce((sum, item) => sum + item.durationMinutes, 0)};
}
