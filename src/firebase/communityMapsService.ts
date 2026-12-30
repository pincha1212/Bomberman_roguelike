import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  where,
  writeBatch,
  type QueryConstraint,
} from 'firebase/firestore';
import { auth, getDb } from './config';
import { handleFirestoreError, OperationType } from './firestoreErrors';
import type { CustomMapData } from '../game/mapEditor';
import {
  decodeCustomMapFromFirestore,
  encodeCustomMapForFirestore,
  type CommunityRecommendedMode,
  type FirestoreMapGeometry,
} from '../game/mapSerializer';

export const COMMUNITY_MAPS_COLLECTION = 'community_maps';

export type CommunityMapSort = 'recent' | 'popular' | 'mostPlayed';

export interface CommunityMapRecord {
  id: string;
  authorId: string;
  authorName: string;
  name: string;
  description: string;
  recommendedMode: CommunityRecommendedMode;
  isPublic: boolean;
  likesCount: number;
  playsCount: number;
  geometry: FirestoreMapGeometry;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface PublishCommunityMapInput {
  map: CustomMapData;
  name: string;
  description: string;
  recommendedMode: CommunityRecommendedMode;
  isPublic?: boolean;
}

function toMillis(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'string') {
    const ms = Date.parse(val);
    return Number.isFinite(ms) ? ms : 0;
  }
  return 0;
}

function mapDocToRecord(id: string, data: Record<string, unknown>): CommunityMapRecord | null {
  if (!data || !data.geometry || typeof data.geometry !== 'object') return null;
  return {
    id,
    authorId: typeof data.authorId === 'string' ? data.authorId : '',
    authorName: typeof data.authorName === 'string' ? data.authorName : 'Jugador',
    name: typeof data.name === 'string' ? data.name : 'Mapa sin nombre',
    description: typeof data.description === 'string' ? data.description : '',
    recommendedMode: (typeof data.recommendedMode === 'string'
      ? data.recommendedMode
      : 'any') as CommunityRecommendedMode,
    isPublic: Boolean(data.isPublic),
    likesCount: typeof data.likesCount === 'number' ? data.likesCount : 0,
    playsCount: typeof data.playsCount === 'number' ? data.playsCount : 0,
    geometry: data.geometry as FirestoreMapGeometry,
    createdAtMs: toMillis(data.createdAt),
    updatedAtMs: toMillis(data.updatedAt),
  };
}

export function hydrateCommunityMap(record: CommunityMapRecord): CustomMapData | null {
  return decodeCustomMapFromFirestore(record.geometry, record.name);
}

export async function publishCommunityMap(
  input: PublishCommunityMapInput
): Promise<CommunityMapRecord> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Debes iniciar sesión con Google para publicar un mapa.');
  }
  const cleanName = input.name.trim().slice(0, 32);
  if (!cleanName) {
    throw new Error('El mapa necesita un nombre.');
  }
  const cleanDesc = input.description.trim().slice(0, 180);
  const geometry = encodeCustomMapForFirestore({ ...input.map, name: cleanName });
  const db = await getDb();
  const mapRef = doc(collection(db, COMMUNITY_MAPS_COLLECTION));
  const path = `${COMMUNITY_MAPS_COLLECTION}/${mapRef.id}`;

  const payload = {
    authorId: user.uid,
    authorName: (user.displayName || user.email?.split('@')[0] || 'Bomber').slice(0, 48),
    name: cleanName,
    description: cleanDesc,
    recommendedMode: input.recommendedMode,
    isPublic: input.isPublic ?? true,
    likesCount: 0,
    playsCount: 0,
    geometry,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(mapRef, payload);
    const now = Date.now();
    return {
      id: mapRef.id,
      authorId: payload.authorId,
      authorName: payload.authorName,
      name: payload.name,
      description: payload.description,
      recommendedMode: payload.recommendedMode,
      isPublic: payload.isPublic,
      likesCount: 0,
      playsCount: 0,
      geometry,
      createdAtMs: now,
      updatedAtMs: now,
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function listCommunityMaps(options?: {
  modeFilter?: CommunityRecommendedMode | 'all';
  sort?: CommunityMapSort;
  maxResults?: number;
}): Promise<CommunityMapRecord[]> {
  const sort = options?.sort ?? 'recent';
  const maxResults = Math.max(1, Math.min(40, options?.maxResults ?? 24));
  const constraints: QueryConstraint[] = [where('isPublic', '==', true)];

  if (options?.modeFilter && options.modeFilter !== 'all') {
    constraints.push(where('recommendedMode', '==', options.modeFilter));
  }

  if (sort === 'popular') {
    constraints.push(orderBy('likesCount', 'desc'));
  } else if (sort === 'mostPlayed') {
    constraints.push(orderBy('playsCount', 'desc'));
  } else {
    constraints.push(orderBy('createdAt', 'desc'));
  }
  constraints.push(limit(maxResults));

  try {
    const db = await getDb();
    const snap = await getDocs(query(collection(db, COMMUNITY_MAPS_COLLECTION), ...constraints));
    const records: CommunityMapRecord[] = [];
    snap.forEach((docSnap) => {
      const rec = mapDocToRecord(docSnap.id, docSnap.data() as Record<string, unknown>);
      if (rec) records.push(rec);
    });
    return records;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, COMMUNITY_MAPS_COLLECTION);
  }
}

export async function listMyCommunityMaps(): Promise<CommunityMapRecord[]> {
  const user = auth.currentUser;
  if (!user) return [];

  try {
    const db = await getDb();
    const q = query(
      collection(db, COMMUNITY_MAPS_COLLECTION),
      where('authorId', '==', user.uid),
      limit(30)
    );
    const snap = await getDocs(q);
    const records: CommunityMapRecord[] = [];
    snap.forEach((docSnap) => {
      const rec = mapDocToRecord(docSnap.id, docSnap.data() as Record<string, unknown>);
      if (rec) records.push(rec);
    });
    records.sort((a, b) => b.createdAtMs - a.createdAtMs);
    return records;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, COMMUNITY_MAPS_COLLECTION);
  }
}

export async function deleteCommunityMap(mapId: string): Promise<void> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Debes iniciar sesión para eliminar tus mapas.');
  }
  const path = `${COMMUNITY_MAPS_COLLECTION}/${mapId}`;
  try {
    const db = await getDb();
    await deleteDoc(doc(db, COMMUNITY_MAPS_COLLECTION, mapId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function incrementCommunityMapPlays(mapId: string): Promise<void> {
  const user = auth.currentUser;
  if (!user) return; // Anonymous local play skips remote counter write cleanly
  const path = `${COMMUNITY_MAPS_COLLECTION}/${mapId}`;
  try {
    const db = await getDb();
    const batch = writeBatch(db);
    batch.update(doc(db, COMMUNITY_MAPS_COLLECTION, mapId), {
      playsCount: increment(1),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch {
    // Non-blocking counter telemetry; ignore silent failures when offline
  }
}

export async function toggleCommunityMapLike(
  mapId: string,
  currentlyLiked: boolean
): Promise<boolean> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Inicia sesión con Google para dar Me gusta.');
  }
  const db = await getDb();
  const mapRef = doc(db, COMMUNITY_MAPS_COLLECTION, mapId);
  const likeRef = doc(db, COMMUNITY_MAPS_COLLECTION, mapId, 'likes', user.uid);
  const path = `${COMMUNITY_MAPS_COLLECTION}/${mapId}`;

  try {
    const batch = writeBatch(db);
    if (currentlyLiked) {
      batch.delete(likeRef);
      batch.update(mapRef, {
        likesCount: increment(-1),
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(likeRef, {
        userId: user.uid,
        createdAt: serverTimestamp(),
      });
      batch.update(mapRef, {
        likesCount: increment(1),
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
    return !currentlyLiked;
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function fetchUserLikedMapIds(mapIds: readonly string[]): Promise<Set<string>> {
  const user = auth.currentUser;
  const liked = new Set<string>();
  if (!user || mapIds.length === 0) return liked;

  const db = await getDb();
  // Bounded parallel single-doc reads (max 24 maps per page)
  await Promise.all(
    mapIds.slice(0, 24).map(async (mapId) => {
      try {
        const snap = await getDoc(doc(db, COMMUNITY_MAPS_COLLECTION, mapId, 'likes', user.uid));
        if (snap.exists()) liked.add(mapId);
      } catch {
        // Ignore single-doc read errors silently so browsing never breaks
      }
    })
  );
  return liked;
}
