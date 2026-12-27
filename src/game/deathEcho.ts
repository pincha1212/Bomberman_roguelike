import type {
  BombStockMap,
  BombVariantId,
  CapabilityId,
  CharacterId,
  CharacterSkinId,
  GameModeId,
} from './types';

export const DEATH_ECHO_STORAGE_KEY = 'bomberman_death_echo_v1';

export interface DeathEchoSnapshot {
  level: number;
  gx: number;
  gy: number;
  characterId: CharacterId;
  skinId: CharacterSkinId;
  maxBombs: number;
  bombRange: number;
  speed: number;
  maxHealth: number;
  hasShield: boolean;
  visionLevel: number;
  capabilities: CapabilityId[];
  bombStock: Partial<BombStockMap>;
  createdAt: number;
}

export interface PlayerEchoStatTarget {
  characterId?: CharacterId;
  skinId?: CharacterSkinId;
  maxBombs: number;
  bombRange: number;
  speed: number;
  health: number;
  maxHealth: number;
  hasShield: boolean;
  visionLevel: number;
  capabilities: CapabilityId[];
  bombStock?: Partial<BombStockMap>;
}

export interface DeathEchoCombatStats {
  hp: number;
  speed: number;
  bombRange: number;
  maxBombs: number;
}

export interface RestoreEchoStatsResult {
  restoredItems: string[];
  restoredCount: number;
}

function clampInt(val: unknown, min: number, max: number, fallback: number): number {
  const n = typeof val === 'number' && Number.isFinite(val) ? Math.round(val) : fallback;
  return Math.max(min, Math.min(max, n));
}

function clampNum(val: unknown, min: number, max: number, fallback: number): number {
  const n = typeof val === 'number' && Number.isFinite(val) ? val : fallback;
  return Math.max(min, Math.min(max, n));
}

const VALID_CAPABILITIES = new Set<CapabilityId>(['KICK', 'GRAB', 'THROW']);

export function isAdventureDeathEchoMode(mode: GameModeId): boolean {
  return mode === 'roguelike' || mode === 'coop';
}

export function shouldSpawnDeathEchoOnLevel(
  snapshot: DeathEchoSnapshot | null,
  mode: GameModeId,
  level: number
): boolean {
  if (!isAdventureDeathEchoMode(mode)) return false;
  if (!snapshot) return false;
  return snapshot.level === level;
}

export function sanitizeDeathEchoSnapshot(raw: unknown): DeathEchoSnapshot | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const level = clampInt(r.level, 1, 999, 0);
  if (level < 1) return null;

  const bombStock: Partial<BombStockMap> = {};
  if (r.bombStock && typeof r.bombStock === 'object') {
    for (const [k, v] of Object.entries(r.bombStock as Record<string, unknown>)) {
      if (typeof v === 'number' && Number.isFinite(v) && v > 0) {
        bombStock[k as BombVariantId] = Math.min(99, Math.round(v));
      }
    }
  }

  const capabilities: CapabilityId[] = Array.isArray(r.capabilities)
    ? Array.from(
        new Set(
          r.capabilities.filter(
            (cap): cap is CapabilityId => typeof cap === 'string' && VALID_CAPABILITIES.has(cap as CapabilityId)
          )
        )
      )
    : [];

  return {
    level,
    gx: clampInt(r.gx, 1, 64, 5),
    gy: clampInt(r.gy, 1, 64, 5),
    characterId:
      r.characterId === 'classic' ||
      r.characterId === 'ignis' ||
      r.characterId === 'volt' ||
      r.characterId === 'titan'
        ? r.characterId
        : 'classic',
    skinId:
      r.skinId === 'original' ||
      r.skinId === 'solar' ||
      r.skinId === 'neon' ||
      r.skinId === 'shadow' ||
      r.skinId === 'emerald'
        ? r.skinId
        : 'original',
    maxBombs: clampInt(r.maxBombs, 1, 10, 1),
    bombRange: clampInt(r.bombRange, 1, 10, 2),
    speed: +clampNum(r.speed, 0.7, 3.0, 1.0).toFixed(2),
    maxHealth: clampInt(r.maxHealth, 1, 10, 3),
    hasShield: Boolean(r.hasShield),
    visionLevel: clampInt(r.visionLevel, 0, 6, 0),
    capabilities,
    bombStock,
    createdAt: typeof r.createdAt === 'number' && Number.isFinite(r.createdAt) ? r.createdAt : Date.now(),
  };
}

export function buildDeathEchoSnapshotFromPlayer(
  player: PlayerEchoStatTarget,
  level: number,
  gx: number,
  gy: number,
  skinId: CharacterSkinId = 'original',
  now = Date.now()
): DeathEchoSnapshot {
  const stockCopy: Partial<BombStockMap> = {};
  if (player.bombStock) {
    for (const [k, v] of Object.entries(player.bombStock)) {
      if (typeof v === 'number' && Number.isFinite(v) && v > 0) {
        stockCopy[k as BombVariantId] = Math.min(99, Math.round(v));
      }
    }
  }
  const caps = Array.from(new Set(player.capabilities.filter((c) => VALID_CAPABILITIES.has(c))));
  return {
    level: clampInt(level, 1, 999, 1),
    gx: clampInt(gx, 1, 64, 5),
    gy: clampInt(gy, 1, 64, 5),
    characterId: player.characterId ?? 'classic',
    skinId: player.skinId ?? skinId,
    maxBombs: clampInt(player.maxBombs, 1, 10, 1),
    bombRange: clampInt(player.bombRange, 1, 10, 2),
    speed: +clampNum(player.speed, 0.7, 3.0, 1.0).toFixed(2),
    maxHealth: clampInt(player.maxHealth, 1, 10, 3),
    hasShield: Boolean(player.hasShield),
    visionLevel: clampInt(player.visionLevel, 0, 6, 0),
    capabilities: caps,
    bombStock: stockCopy,
    createdAt: now,
  };
}

export function loadDeathEchoSnapshot(storage?: Pick<Storage, 'getItem'> | null): DeathEchoSnapshot | null {
  try {
    const store = storage ?? (typeof localStorage !== 'undefined' ? localStorage : null);
    if (!store) return null;
    const raw = store.getItem(DEATH_ECHO_STORAGE_KEY);
    if (!raw) return null;
    return sanitizeDeathEchoSnapshot(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function saveDeathEchoSnapshot(
  snapshot: DeathEchoSnapshot,
  storage?: Pick<Storage, 'setItem'> | null
): boolean {
  try {
    const store = storage ?? (typeof localStorage !== 'undefined' ? localStorage : null);
    if (!store) return false;
    store.setItem(DEATH_ECHO_STORAGE_KEY, JSON.stringify(snapshot));
    return true;
  } catch {
    return false;
  }
}

export function clearDeathEchoSnapshot(storage?: Pick<Storage, 'removeItem'> | null): void {
  try {
    const store = storage ?? (typeof localStorage !== 'undefined' ? localStorage : null);
    if (!store) return;
    store.removeItem(DEATH_ECHO_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

export function computeDeathEchoCombatStats(
  snapshot: DeathEchoSnapshot,
  isCoop = false
): DeathEchoCombatStats {
  const baseHp = Math.max(
    3,
    Math.min(10, snapshot.maxHealth + (snapshot.hasShield ? 1 : 0) + Math.floor((snapshot.level - 1) / 5))
  );
  const hp = isCoop ? Math.round(baseHp * 1.25) : baseHp;
  const speed = +clampNum(snapshot.speed * 0.88, 0.82, 1.55, 0.94).toFixed(2);
  const bombRange = Math.max(1, Math.min(6, snapshot.bombRange));
  const maxBombs = Math.max(1, Math.min(5, snapshot.maxBombs));
  return { hp, speed, bombRange, maxBombs };
}

const CAPABILITY_LABELS: Record<CapabilityId, string> = {
  KICK: 'Patada',
  GRAB: 'Agarre',
  THROW: 'Lanzamiento',
};

/**
 * Restores lost player stats and items from a defeated Death Echo without ever downgrading
 * stats that are already higher than the saved snapshot.
 */
export function mergeRestoredPlayerStats(
  target: PlayerEchoStatTarget,
  snapshot: DeathEchoSnapshot
): RestoreEchoStatsResult {
  const restoredItems: string[] = [];

  if (snapshot.maxBombs > target.maxBombs) {
    target.maxBombs = snapshot.maxBombs;
    restoredItems.push(`Bombas ${snapshot.maxBombs}`);
  }
  if (snapshot.bombRange > target.bombRange) {
    target.bombRange = snapshot.bombRange;
    restoredItems.push(`Fuego ${snapshot.bombRange}`);
  }
  if (snapshot.speed > target.speed) {
    target.speed = +snapshot.speed.toFixed(2);
    restoredItems.push('Velocidad');
  }
  if (snapshot.maxHealth > target.maxHealth) {
    target.maxHealth = snapshot.maxHealth;
    restoredItems.push(`Vida máx. ${snapshot.maxHealth}`);
  }
  if (target.health < target.maxHealth) {
    target.health = Math.min(target.maxHealth, Math.max(target.health + 1, Math.ceil(snapshot.maxHealth * 0.6)));
  }
  if (snapshot.hasShield && !target.hasShield) {
    target.hasShield = true;
    restoredItems.push('Escudo');
  }
  if (snapshot.visionLevel > target.visionLevel) {
    target.visionLevel = snapshot.visionLevel;
    restoredItems.push(`Visión ${snapshot.visionLevel}`);
  }
  for (const cap of snapshot.capabilities) {
    if (!target.capabilities.includes(cap)) {
      target.capabilities.push(cap);
      restoredItems.push(CAPABILITY_LABELS[cap]);
    }
  }
  if (snapshot.bombStock) {
    if (!target.bombStock) target.bombStock = {};
    let ammoRestored = 0;
    for (const [k, qty] of Object.entries(snapshot.bombStock)) {
      if (!qty || qty <= 0) continue;
      const vid = k as BombVariantId;
      const prev = target.bombStock[vid] ?? 0;
      if (qty > prev) {
        target.bombStock[vid] = qty;
        ammoRestored += qty - prev;
      }
    }
    if (ammoRestored > 0) {
      restoredItems.push(`Bombas esp. +${ammoRestored}`);
    }
  }

  return {
    restoredItems,
    restoredCount: restoredItems.length,
  };
}
