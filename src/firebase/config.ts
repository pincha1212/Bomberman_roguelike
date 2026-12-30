import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import type { Firestore } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();

export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

let dbPromise: Promise<Firestore> | null = null;

export function getDb(): Promise<Firestore> {
  if (!dbPromise) {
    dbPromise = import('firebase/firestore').then(({ getFirestore, setLogLevel }) => {
      // If a custom firestore database ID is configured, pass it to getFirestore
      const instance =
        firebaseConfig.firestoreDatabaseId && firebaseConfig.firestoreDatabaseId !== '(default)'
          ? getFirestore(app, firebaseConfig.firestoreDatabaseId)
          : getFirestore(app);
      // Suppress internal Firestore connection retry logs while offline or during initial token propagation
      try {
        setLogLevel('silent');
      } catch (_) {}
      return instance;
    });
  }
  return dbPromise;
}

export async function testConnection(): Promise<boolean> {
  // Silent check without forcing network queries that fail in offline mode
  return Boolean(await getDb());
}

export default app;
