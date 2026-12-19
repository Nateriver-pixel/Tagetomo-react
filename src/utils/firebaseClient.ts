import { initializeApp, getApps, getApp } from "firebase/app";
import { getAuth, GoogleAuthProvider, signInWithPopup, signInWithEmailAndPassword, signOut } from "firebase/auth";
import { getFirestore, doc, getDoc, setDoc, collection, getDocs, query, orderBy, limit } from "firebase/firestore";
import type { AppState } from "../types/schemas";

const apiKey = import.meta.env.VITE_FIREBASE_API_KEY;
const authDomain = import.meta.env.VITE_FIREBASE_AUTH_DOMAIN;
const projectId = import.meta.env.VITE_FIREBASE_PROJECT_ID;
const storageBucket = import.meta.env.VITE_FIREBASE_STORAGE_BUCKET;
const messagingSenderId = import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID;
const appId = import.meta.env.VITE_FIREBASE_APP_ID;

export const isFirebaseConfigured: boolean = Boolean(apiKey && authDomain && projectId && appId);

const app = isFirebaseConfigured
  ? getApps().length > 0
    ? getApp()
    : initializeApp({
        apiKey,
        authDomain,
        projectId,
        storageBucket,
        messagingSenderId,
        appId,
      })
  : null;

const auth = app ? getAuth(app) : null;
const db = app ? getFirestore(app) : null;
const googleProvider = new GoogleAuthProvider();

export interface RankingEntry {
  rank: number;
  uid: string;
  nickname: string;
  score: number;
  updatedAt?: number;
}

export interface FirebaseUser {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
}

export async function loginWithGoogle(): Promise<FirebaseUser> {
  if (!auth) {
    throw new Error("Firebaseが設定されていません。環境変数（VITE_FIREBASE_*）を確認してください。");
  }
  const cred = await signInWithPopup(auth, googleProvider);
  const u = cred.user;
  return {
    uid: u.uid,
    email: u.email,
    displayName: u.displayName,
    photoURL: u.photoURL,
  };
}

export async function loginWithEmail(email: string, pass: string): Promise<FirebaseUser> {
  if (!auth) {
    throw new Error("Firebaseが設定されていません。");
  }
  const cred = await signInWithEmailAndPassword(auth, email, pass);
  const u = cred.user;
  return {
    uid: u.uid,
    email: u.email,
    displayName: u.displayName ?? email.split("@")[0],
    photoURL: u.photoURL,
  };
}

export async function logoutFirebase(): Promise<void> {
  if (!auth) return;
  await signOut(auth);
}

export async function syncStateToCloud(uid: string, state: Partial<AppState>): Promise<boolean> {
  if (!db) return false;
  await setDoc(doc(db, "users", uid), { ...state, updatedAt: Date.now() }, { merge: true });
  return true;
}

export async function fetchStateFromCloud(uid: string): Promise<Partial<AppState> | null> {
  if (!db) return null;
  const snap = await getDoc(doc(db, "users", uid));
  if (!snap.exists()) return null;
  return snap.data() as Partial<AppState>;
}

export async function fetchRankings(type: "weekly" | "total" | "sa"): Promise<RankingEntry[]> {
  if (!db) return [];
  const field = type === "weekly" ? "weeklyScore" : type === "sa" ? "saBestScore" : "totalScore";
  const q = query(collection(db, "rankings"), orderBy(field, "desc"), limit(50));
  const snap = await getDocs(q);
  return snap.docs.map((d, i) => {
    const data = d.data();
    return {
      rank: i + 1,
      uid: d.id,
      nickname: (data.nickname as string) || "名無し",
      score: Number(data[field] ?? 0),
      updatedAt: data.updatedAt as number | undefined,
    };
  });
}

export async function saveWordAiCacheToCloud(docId: string, data: Record<string, unknown>): Promise<boolean> {
  if (!db) return false;
  try {
    await setDoc(doc(db, "word_ai_cache", docId), { ...data, updatedAt: Date.now() }, { merge: true });
    return true;
  } catch (err) {
    console.warn("Firestore word_ai_cache write error:", err);
    return false;
  }
}

export async function getWordAiCacheFromCloud(docId: string): Promise<Record<string, unknown> | null> {
  if (!db) return null;
  try {
    const snap = await getDoc(doc(db, "word_ai_cache", docId));
    if (snap.exists()) {
      return snap.data() as Record<string, unknown>;
    }
  } catch (err) {
    console.warn("Firestore word_ai_cache read error:", err);
  }
  return null;
}
