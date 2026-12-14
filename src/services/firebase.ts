/** Firebase client initialization for Expo Go (Android, iOS and web). */
import { getApp, getApps, initializeApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
};

// Fail clearly if the required Firebase .env entries are not present.
for (const [key, value] of Object.entries(firebaseConfig)) {
  if (!value) throw new Error(`Firebase config ${key} is missing. Check your root .env file.`);
}

// An optional named development instance isolates QA sessions from the normal Expo Go login.
const appName = __DEV__ ? process.env.EXPO_PUBLIC_FIREBASE_APP_NAME || '[DEFAULT]' : '[DEFAULT]';
export const app = getApps().some(a=>a.name===appName) ? getApp(appName) : initializeApp(firebaseConfig,appName);
export const db = getFirestore(app);
