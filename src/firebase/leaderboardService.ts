import {
  collection,
  doc,
  getDoc,
  setDoc,
  query,
  orderBy,
  limit,
  getDocs,
  onSnapshot
} from 'firebase/firestore';
import { getDb, auth } from './config';
import { handleFirestoreError, OperationType } from './firestoreErrors';

export interface LeaderboardEntry {
  userId: string;
  displayName: string;
  photoURL?: string;
  score: number;
  depth: number;
  runTimeFormatted?: string;
  kills: number;
  coins?: number;
  relicsCount?: number;
  causeOfDeath?: string;
  createdAt: string;
}

export interface RunSubmissionPayload {
  score: number;
  depth: number;
  runTimeFormatted: string;
  kills: number;
  coins: number;
  relicsCount: number;
  causeOfDeath: string;
}

export async function submitRunToLeaderboard(payload: RunSubmissionPayload): Promise<boolean> {
  const currentUser = auth.currentUser;
  if (!currentUser) {
    // If not logged in, we cannot write to protected Firestore rules
    return false;
  }

  const db = await getDb();
  const userId = currentUser.uid;
  const leaderboardRef = doc(db, 'leaderboard', userId);
  const now = new Date().toISOString();
  const displayName = (currentUser.displayName || (currentUser.isAnonymous ? 'Bomber Anónimo' : 'Jugador')).slice(0, 40);

  try {
    let existing: LeaderboardEntry | null = null;
    try {
      const existingSnap = await getDoc(leaderboardRef);
      if (existingSnap.exists()) {
        existing = existingSnap.data() as LeaderboardEntry;
      }
    } catch (_) {}

    if (!existing || payload.score >= (existing.score || 0)) {
      const entry: LeaderboardEntry = {
        userId,
        displayName,
        photoURL: currentUser.photoURL || '',
        score: Math.max(0, Math.floor(payload.score)),
        depth: Math.max(1, Math.floor(payload.depth)),
        runTimeFormatted: payload.runTimeFormatted || '00:00',
        kills: Math.max(0, Math.floor(payload.kills)),
        coins: Math.max(0, Math.floor(payload.coins)),
        relicsCount: Math.max(0, Math.floor(payload.relicsCount)),
        causeOfDeath: payload.causeOfDeath.slice(0, 50) || 'Partida finalizada',
        createdAt: now
      };
      await setDoc(leaderboardRef, entry);
    }

    // Also update user profile with total stats
    const userRef = doc(db, 'users', userId);
    let existingUser: Record<string, any> = {};
    try {
      const userSnap = await getDoc(userRef);
      if (userSnap.exists()) {
        existingUser = userSnap.data();
      }
    } catch (_) {}

    await setDoc(userRef, {
      userId,
      displayName,
      photoURL: currentUser.photoURL || '',
      bestScore: Math.max(existingUser.bestScore || 0, payload.score),
      bestDepth: Math.max(existingUser.bestDepth || 1, payload.depth),
      totalRuns: (existingUser.totalRuns || 0) + 1,
      totalKills: (existingUser.totalKills || 0) + payload.kills,
      updatedAt: now
    }, { merge: true });

    return true;
  } catch (error) {
    if (error instanceof Error) {
      if (error.message.includes('permission') || error.message.includes('insufficient')) {
        handleFirestoreError(error, OperationType.WRITE, 'leaderboard');
      }
      if (error.message.includes('offline') || error.message.includes('Failed to get document')) {
        return false;
      }
    }
    console.warn('Leaderboard submission did not complete:', error);
    return false;
  }
}

export async function fetchTopLeaderboard(maxLimit = 20): Promise<LeaderboardEntry[]> {
  try {
    const db = await getDb();
    const q = query(
      collection(db, 'leaderboard'),
      orderBy('score', 'desc'),
      limit(maxLimit)
    );
    const snap = await getDocs(q);
    const entries: LeaderboardEntry[] = [];
    snap.forEach((d) => {
      entries.push(d.data() as LeaderboardEntry);
    });
    return entries;
  } catch (error) {
    if (error instanceof Error) {
      if (error.message.includes('permission') || error.message.includes('insufficient')) {
        handleFirestoreError(error, OperationType.LIST, 'leaderboard');
      }
      if (error.message.includes('offline') || error.message.includes('Failed to get document')) {
        return [];
      }
    }
    return [];
  }
}

export function subscribeToTopLeaderboard(
  callback: (entries: LeaderboardEntry[]) => void,
  maxLimit = 20
) {
  let cancelled = false;
  let unsubscribeSnapshot: (() => void) | null = null;

  getDb()
    .then((db) => {
      if (cancelled) return;
      const q = query(
        collection(db, 'leaderboard'),
        orderBy('score', 'desc'),
        limit(maxLimit)
      );
      unsubscribeSnapshot = onSnapshot(
        q,
        (snap) => {
          const entries: LeaderboardEntry[] = [];
          snap.forEach((d) => {
            entries.push(d.data() as LeaderboardEntry);
          });
          callback(entries);
        },
        (error) => {
          if (error instanceof Error && (error.message.includes('permission') || error.message.includes('insufficient'))) {
            handleFirestoreError(error, OperationType.LIST, 'leaderboard');
          }
          console.warn('Leaderboard realtime subscription error:', error);
        }
      );
    })
    .catch((error) => {
      console.warn('Leaderboard init error:', error);
    });

  return () => {
    cancelled = true;
    if (unsubscribeSnapshot) {
      unsubscribeSnapshot();
      unsubscribeSnapshot = null;
    }
  };
}
