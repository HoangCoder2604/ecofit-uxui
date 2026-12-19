/** Firebase Authentication operations + Firestore user profile. */
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  sendEmailVerification,
  reload,
  getIdToken,
  type User,
} from 'firebase/auth';
import { doc, getDoc, getDocFromServer, runTransaction, serverTimestamp, setDoc, updateDoc, type Timestamp } from 'firebase/firestore';
import { auth } from './auth';
import { db } from './firebase';
import { EMPTY_PROFILE, normalizeProfile, missingProfileFields, validateProfilePatch, type ProfileValues } from './profileModel';
import { measurementForProfile } from './progressModel';

export type EcoFitUserProfile = ProfileValues & {
  uid:string;name:string;email:string;createdAt?:Timestamp;updatedAt?:Timestamp;
};

export async function registerUser(email: string, password: string, name: string): Promise<User> {
  const cleanEmail = email.trim().toLowerCase();
  const cleanName = name.trim();
  if (!cleanName) throw new Error('Vui lòng nhập họ tên.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
    throw new Error('Email không hợp lệ.');
  }
  if (password.length < 6) throw new Error('Mật khẩu phải có ít nhất 6 ký tự.');

  // Firebase Auth stores passwords; never store them in Firestore.
  const credential = await createUserWithEmailAndPassword(auth, cleanEmail, password);
  const user = credential.user;

  // Creating an account signs the user in temporarily.
  // Send verification first; Firestore profile is created ONLY after verified login.
  // Firestore Rules intentionally block profile reads/writes before verification.
  try {
    await updateProfile(user, { displayName: cleanName });
    await sendEmailVerification(user);
  } finally {
    await signOut(auth);
  }
  return user;
}

export async function ensureUserProfile(user: User, name?: string): Promise<void> {
  if (!user.emailVerified || auth.currentUser?.uid !== user.uid) throw new Error('Cần xác minh email.');
  const ref = doc(db, 'users', user.uid);
  const existing = await getDoc(ref);
  if (existing.exists()) return;
  await setDoc(ref, {
    uid: user.uid,
    name: (name ?? user.displayName ?? '').trim(),
    email: user.email ?? '',
    ...EMPTY_PROFILE,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

export async function loginUser(email: string, password: string, mode: 'full' | 'vision-only' = 'full'): Promise<User> {
  const credential = await signInWithEmailAndPassword(auth, email.trim().toLowerCase(), password);
  const user = credential.user;
  try {
    // Cached emailVerified may be stale after clicking the link on another device.
    await reload(user);
    if (!user.emailVerified && mode !== 'vision-only') {
      const error = new Error('Bạn phải xác minh email trong hộp thư trước khi đăng nhập.') as Error & { code: string };
      error.code = 'auth/email-not-verified';
      throw error;
    }
    await getIdToken(user, true);
    // Profile creation/loading is coordinated once by the authenticated UI session.
    return user;
  } catch (error) {
    // On a failed verification check, never leave an unverified session open.
    if (!user.emailVerified) await signOut(auth);
    throw error;
  }
}

export async function resendForCurrentAccount(user: User): Promise<void> {
  if (auth.currentUser !== user || user.emailVerified) throw Error('Phiên xác minh đã thay đổi.');
  await sendEmailVerification(user);
}

export async function resendVerificationWithCredentials(email: string, password: string): Promise<void> {
  const credential = await signInWithEmailAndPassword(auth, email.trim().toLowerCase(), password);
  try {
    await reload(credential.user);
    if (credential.user.emailVerified) {
      throw new Error('Email đã được xác minh. Bạn có thể đăng nhập.');
    }
    await sendEmailVerification(credential.user);
  } finally {
    await signOut(auth);
  }
}

export async function logoutUser(): Promise<void> {
  await signOut(auth);
}

export async function resetPassword(email: string): Promise<void> {
  await sendPasswordResetEmail(auth, email.trim().toLowerCase());
}

export function getCurrentUser(): User | null {
  return auth.currentUser;
}

export function observeAuth(callback: (user: User | null) => void): () => void {
  return onAuthStateChanged(auth, callback);
}

export async function getUserProfile(uid: string): Promise<EcoFitUserProfile | null> {
  const current = auth.currentUser;
  if (!current || current.uid !== uid) throw new Error('Không có quyền đọc hồ sơ này.');
  // A failed server read must show an actionable error, never silently apply an old profile.
  let timer:ReturnType<typeof setTimeout>|undefined;
  const snapshot = await Promise.race([
    getDocFromServer(doc(db,'users',uid)),
    new Promise<never>((_,reject)=>{timer=setTimeout(()=>reject(Object.assign(new Error('Profile load timeout'),{code:'deadline-exceeded'})),12000);}),
  ]).finally(()=>clearTimeout(timer));
  if (!snapshot.exists()) return null;
  const data=snapshot.data();
  const profile=normalizeProfile(data);
  return {...profile,uid:snapshot.id,name:typeof data.name==='string'?data.name:'',email:typeof data.email==='string'?data.email:'',
    setupComplete:profile.setupComplete && missingProfileFields(profile).length===0,createdAt:data.createdAt,updatedAt:data.updatedAt};
}

export async function sendVerificationEmail(): Promise<void> {
  const user = auth.currentUser;
  if (!user) throw new Error('Bạn chưa đăng nhập.');
  if (!user.emailVerified) await sendEmailVerification(user);
}

export async function refreshVerification(): Promise<boolean> {
  const user = auth.currentUser;
  if (!user) throw new Error('Bạn chưa đăng nhập.');
  await reload(user);
  if (user.emailVerified) {
    await getIdToken(user, true); // refresh email_verified claim for Firestore rules
    await ensureUserProfile(user);
  }
  return user.emailVerified;
}

export async function saveHealthProfile(uid:string,values:Partial<ProfileValues>){
  const user=auth.currentUser;
  if(!user || user.uid!==uid || !user.emailVerified)throw new Error('Cần xác minh email để lưu hồ sơ.');
  const profileRef=doc(db,'users',uid);
  return runTransaction(db,async tx=>{
    const snapshot=await tx.get(profileRef);
    if(!snapshot.exists())throw new Error('Chưa tải được hồ sơ. Hãy thử tải lại.');
    const existing=normalizeProfile(snapshot.data());
    const needsMigration=existing.setupComplete && missingProfileFields(existing).length>0;
    if(needsMigration)existing.setupComplete=false;
    // Record valid measurements even when they make the old goal unsuitable.
    // Reopen setup instead of keeping a completed profile with an unsafe target.
    const candidate=normalizeProfile({...existing,...values});
    const reopenSetup=existing.setupComplete && values.setupComplete===undefined && missingProfileFields(candidate).length>0;
    const valid=validateProfilePatch({...values,...(reopenSetup?{setupComplete:false}:{})},existing);
    const merged={...existing,...valid};
    const measurement=measurementForProfile(merged);
    const changed=['weightKg','heightCm','bodyFatMeasuredPercent'].some(key=>key in valid && valid[key as keyof ProfileValues]!==existing[key as keyof ProfileValues]);
    const record=measurement?doc(db,'users',uid,'measurements',measurement.dateKey):null;
    // Read before all writes. Save the profile and its daily measurement atomically.
    const touchesMeasurement=['weightKg','heightCm','bodyFatMeasuredPercent'].some(key=>key in valid);
    const oldMeasurement=record && touchesMeasurement ? await tx.get(record) : null;
    tx.update(profileRef,{...valid,...(needsMigration && values.setupComplete===undefined?{setupComplete:false}:{}),updatedAt:serverTimestamp()});
    if(record && measurement && touchesMeasurement && (changed || !oldMeasurement?.exists()))tx.set(record,{...measurement,createdAt:oldMeasurement?.exists()?oldMeasurement.data().createdAt:serverTimestamp(),updatedAt:serverTimestamp()});
    const name=snapshot.data().name;
    return {...merged,uid,name:typeof name==='string'?name:''};
  });
}

export async function changeDisplayName(uid: string, name: string): Promise<void> {
  const user = auth.currentUser;
  const clean = name.trim();
  if (!user || user.uid !== uid || !user.emailVerified) throw new Error('Cần xác minh email.');
  if (!clean || clean.length > 60) throw new Error('Tên cần từ 1 đến 60 ký tự.');
  await updateDoc(doc(db, 'users', uid), { name: clean, updatedAt: serverTimestamp() });
  await updateProfile(user, { displayName: clean });
}
