import {
  Direction,
  GridPoint,
  MatchStanding,
  PlayerState,
  TileType,
} from './types';
import {
  getStealthVegetationStateAt,
  isSolidPropKind,
  isStealthVegetationKind,
  type MapProp,
  type MapPropKind,
  type PropRuntimeState,
} from './mapProps';
import { hasLineOfSight } from './vision';

export const INFECTION_TOTAL_PLAYERS = 8;
export const INFECTION_MAP_WIDTH = 29;
export const INFECTION_MAP_HEIGHT = 23;

export const INFECTION_SURVIVOR_SPEED = 1.75;
export const INFECTION_INFECTED_SPEED_MULT = 1.0;
export const INFECTION_INFECTED_SPEED = +(
  INFECTION_SURVIVOR_SPEED * INFECTION_INFECTED_SPEED_MULT
).toFixed(2);
export const INFECTION_SURVIVOR_BOMBS = 1;
export const INFECTION_SURVIVOR_RANGE = 2;
export const INFECTION_BOMB_FUSE_MS = 4600;

export const INFECTION_SURVIVOR_VISION_RANGE_TILES = 5.0;
export const INFECTION_SURVIVOR_VISION_SOFT_PX = 240;

export const INFECTION_INFECTED_VISION_RANGE_TILES = 2.6;
export const INFECTION_INFECTED_VISION_SOFT_PX = 125;
export const INFECTION_INFECTED_VEG_FORWARD_TILES = 3.0;
export const INFECTION_INFECTED_FORWARD_HALF_ANGLE_RAD = (48 * Math.PI) / 180;

export const INFECTION_KNOCKDOWN_DURATION_MS = 3200;
export const INFECTION_KNOCKDOWN_IMMUNE_MS = 1200;
export const INFECTION_TRANSFORM_IMMUNE_MS = 900;

export const INFECTION_CONTACT_RADIUS_TILES = 0.78;
export const INFECTION_BUSH_BUMP_REVEAL_TILES = 0.92;
export const INFECTION_HEARING_RADIUS_TILES = 4.8;
export const INFECTION_VEG_ALERT_INTERVAL_MS = 3000;
export const INFECTION_VEG_ALERT_HEARING_TILES = 36;
export const INFECTION_BOMB_SOUND_HEARING_TILES = 16;
export const INFECTION_BOMB_SOUND_TTL_MS = 4500;
export const INFECTION_CONTAGION_HEARING_TILES = 6.5;
export const INFECTION_AWARENESS_BROADCAST_TILES = 3.5;
export const INFECTION_INVESTIGATE_HOLD_MS = 4500;
export const INFECTION_THREAT_MEMORY_MS = 3800;
export const INFECTION_SURVIVOR_NEAR_HEAR_TILES = 3.2;
export const INFECTION_EARLY_FLEE_CORRIDOR_TILES = 5.5;

export const INFECTION_VEG_INITIAL_COVERAGE_RATIO = 0.14;
export const INFECTION_VEG_MAX_COVERAGE_RATIO = 0.34;
export const INFECTION_VEG_SPREAD_INTERVAL_MS = 4200;
export const INFECTION_VEG_LATE_SPREAD_INTERVAL_MS = 7500;
export const INFECTION_VEG_SPREAD_BATCH_BASE = 2;

export const INFECTION_RUSTLE_ALERT_TTL_MS = 2600;

export type InfectionPhaseId =
  | 'searching_box'
  | 'active'
  | 'last_survivor'
  | 'complete';

export type InfectionBotTask =
  | 'break_blocks'
  | 'explore_sector'
  | 'hide_in_bush'
  | 'flee_zombie'
  | 'collect_cure'
  | 'patrol';

export interface InfectionBotMoveMemory {
  dir: Direction | null;
  holdMs: number;
  bombCooldownMs: number;
  hideMs: number;
  task: InfectionBotTask;
  taskTimerMs: number;
  goalGx: number | null;
  goalGy: number | null;
  biasGx: number;
  biasGy: number;
}

export interface InfectionRustleAlert {
  id: number;
  gx: number;
  gy: number;
  remainingMs: number;
  maxLifeMs: number;
  sourcePlayerId: string;
}

export interface InfectionSoundAlert {
  id: number;
  gx: number;
  gy: number;
  remainingMs: number;
  sourcePlayerId?: string;
}

export interface TrackedInfectedThreat {
  infectedId: string;
  x: number;
  y: number;
  gx: number;
  gy: number;
  predGx: number;
  predGy: number;
  vx: number;
  vy: number;
  dir: Direction;
  lastSeenAtMs: number;
  confidence: number;
}

export interface InfectionMatchState {
  phase: InfectionPhaseId;
  totalPlayers: number;
  patientZeroId: string | null;
  patientZeroTimeMs: number | null;
  infectionOrderCounter: number;
  infectionStarted: boolean;
  infectedBoxGx: number;
  infectedBoxGy: number;
  cureBoxGx: number;
  cureBoxGy: number;
  cureHidden: boolean;
  cureRevealed: boolean;
  cureCollected: boolean;
  cureItemGx: number;
  cureItemGy: number;
  cureCollectorId: string | null;
  knownCureTile: GridPoint | null;
  awareOfInfectionIds: Set<string>;
  vegSpreadTimerMs: number;
  vegCoverageRatio: number;
  vegMaxCoverageRatio: number;
  vegCount: number;
  walkableCount: number;
  totalContagions: number;
  totalKnockdowns: number;
  rustleAlerts: InfectionRustleAlert[];
  soundAlerts: InfectionSoundAlert[];
  vegMoveAlertAccumMs: Map<string, number>;
  nextAlertId: number;
  botInvestigateTargets: Map<
    string,
    { gx: number; gy: number; remainingMs: number; sourceAlertId?: number; kind?: 'sight' | 'rustle' | 'sound' }
  >;
  botBushHoldTimers: Map<string, number>;
  botChasedPlayerIds: Map<string, string>;
  botChasedEnteredMs: Map<string, number>;
  botMoveState: Map<string, InfectionBotMoveMemory>;
  botTrackedThreats: Map<string, Map<string, TrackedInfectedThreat>>;
  botVisitedSectors: Map<string, Map<number, number>>;
  completeDelayMs: number;
}

export function createInfectionState(
  totalPlayers = INFECTION_TOTAL_PLAYERS
): InfectionMatchState {
  return {
    phase: 'searching_box',
    totalPlayers: Math.max(2, totalPlayers),
    patientZeroId: null,
    patientZeroTimeMs: null,
    infectionOrderCounter: 0,
    infectionStarted: false,
    infectedBoxGx: -1,
    infectedBoxGy: -1,
    cureBoxGx: -1,
    cureBoxGy: -1,
    cureHidden: false,
    cureRevealed: false,
    cureCollected: false,
    cureItemGx: -1,
    cureItemGy: -1,
    cureCollectorId: null,
    knownCureTile: null,
    awareOfInfectionIds: new Set<string>(),
    vegSpreadTimerMs: INFECTION_VEG_SPREAD_INTERVAL_MS,
    vegCoverageRatio: 0,
    vegMaxCoverageRatio: INFECTION_VEG_MAX_COVERAGE_RATIO,
    vegCount: 0,
    walkableCount: 0,
    totalContagions: 0,
    totalKnockdowns: 0,
    rustleAlerts: [],
    soundAlerts: [],
    vegMoveAlertAccumMs: new Map<string, number>(),
    nextAlertId: 1,
    botInvestigateTargets: new Map(),
    botBushHoldTimers: new Map(),
    botChasedPlayerIds: new Map(),
    botChasedEnteredMs: new Map(),
    botMoveState: new Map(),
    botTrackedThreats: new Map(),
    botVisitedSectors: new Map(),
    completeDelayMs: 0,
  };
}

export function resolveInfectionPhase(params: {
  infectionStarted: boolean;
  infectedCount: number;
  totalCount: number;
}): InfectionPhaseId {
  const { infectionStarted, infectedCount, totalCount } = params;
  if (totalCount <= 0) return 'searching_box';
  if (infectedCount >= totalCount) return 'complete';
  if (!infectionStarted || infectedCount === 0) return 'searching_box';
  if (totalCount - infectedCount === 1) return 'last_survivor';
  return 'active';
}

export function canPlaceBombInInfection(
  player: Pick<PlayerState, 'isInfected' | 'knockdownTimerMs' | 'isDead'>
): boolean {
  if (player.isDead) return false;
  if (player.isInfected) return false;
  if ((player.knockdownTimerMs ?? 0) > 0) return false;
  return true;
}

export function isInfectedEntityActive(
  player: Pick<
    PlayerState,
    'isInfected' | 'isDead' | 'knockdownTimerMs' | 'invincibleTimerMs'
  >
): boolean {
  return Boolean(
    player.isInfected &&
      !player.isDead &&
      (player.knockdownTimerMs ?? 0) <= 0
  );
}

export function isSurvivorEligibleForContagion(
  player: Pick<
    PlayerState,
    'isInfected' | 'isDead' | 'knockdownTimerMs' | 'isInvincible' | 'invincibleTimerMs'
  >
): boolean {
  if (player.isDead || player.isInfected) return false;
  if ((player.invincibleTimerMs ?? 0) > 0 && player.isInvincible) return false;
  return true;
}

export function isInfectionContactValid(
  attacker: Pick<
    PlayerState,
    'x' | 'y' | 'width' | 'height' | 'isInfected' | 'isDead' | 'knockdownTimerMs' | 'invincibleTimerMs'
  >,
  victim: Pick<
    PlayerState,
    'x' | 'y' | 'width' | 'height' | 'isInfected' | 'isDead' | 'knockdownTimerMs' | 'isInvincible' | 'invincibleTimerMs'
  >,
  tileSize: number
): boolean {
  if (!isInfectedEntityActive(attacker)) return false;
  if (!isSurvivorEligibleForContagion(victim)) return false;
  const ax = attacker.x + attacker.width * 0.5;
  const ay = attacker.y + attacker.height * 0.5;
  const vx = victim.x + victim.width * 0.5;
  const vy = victim.y + victim.height * 0.5;
  return Math.hypot(ax - vx, ay - vy) <= tileSize * INFECTION_CONTACT_RADIUS_TILES;
}

export function computeVegetationCoverage(
  tiles: readonly (readonly TileType[])[],
  propStates: ReadonlyMap<string, PropRuntimeState>
): { walkableCount: number; vegCount: number; ratio: number } {
  let walkableCount = 0;
  let vegCount = 0;
  const h = tiles.length;
  const w = tiles[0]?.length ?? 0;
  for (let gy = 0; gy < h; gy++) {
    const row = tiles[gy];
    if (!row) continue;
    for (let gx = 0; gx < w; gx++) {
      if (row[gx] !== TileType.EMPTY) continue;
      walkableCount += 1;
      const st = propStates.get(`${gx},${gy}`);
      if (st && st.damageState !== 'destroyed' && isStealthVegetationKind(st.kind)) {
        vegCount += 1;
      }
    }
  }
  return {
    walkableCount,
    vegCount,
    ratio: walkableCount > 0 ? vegCount / walkableCount : 0,
  };
}

export function pickVegetationSpreadTiles(params: {
  tiles: readonly (readonly TileType[])[];
  propStates: ReadonlyMap<string, PropRuntimeState>;
  blockedKeys: ReadonlySet<string>;
  maxCoverageRatio?: number;
  maxNewTiles?: number;
  rng?: () => number;
}): Array<{ gx: number; gy: number; kind: MapPropKind }> {
  const {
    tiles,
    propStates,
    blockedKeys,
    maxCoverageRatio = INFECTION_VEG_MAX_COVERAGE_RATIO,
    maxNewTiles = INFECTION_VEG_SPREAD_BATCH_BASE,
    rng = Math.random,
  } = params;

  const h = tiles.length;
  const w = tiles[0]?.length ?? 0;
  if (h === 0 || w === 0 || maxNewTiles <= 0) return [];

  const cov = computeVegetationCoverage(tiles, propStates);
  if (cov.walkableCount === 0 || cov.ratio >= maxCoverageRatio) return [];

  const maxAllowedTotal = Math.floor(cov.walkableCount * maxCoverageRatio);
  const budget = Math.min(maxNewTiles, Math.max(0, maxAllowedTotal - cov.vegCount));
  if (budget <= 0) return [];

  const candidateMap = new Map<string, { gx: number; gy: number; score: number }>();
  const dirs: ReadonlyArray<[number, number]> = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];

  for (const st of propStates.values()) {
    if (st.damageState === 'destroyed' || !isStealthVegetationKind(st.kind)) continue;
    for (const [dx, dy] of dirs) {
      const nx = st.gx + dx;
      const ny = st.gy + dy;
      if (nx <= 0 || ny <= 0 || nx >= w - 1 || ny >= h - 1) continue;
      if (tiles[ny]?.[nx] !== TileType.EMPTY) continue;
      const key = `${nx},${ny}`;
      if (blockedKeys.has(key)) continue;
      const existing = propStates.get(key);
      if (existing && existing.damageState !== 'destroyed' && isStealthVegetationKind(existing.kind)) {
        continue;
      }
      if (!candidateMap.has(key)) {
        candidateMap.set(key, { gx: nx, gy: ny, score: rng() });
      } else {
        // Slightly favor spots adjacent to multiple bushes for organic clustering
        const prev = candidateMap.get(key)!;
        prev.score = Math.min(prev.score, rng() * 0.85);
      }
    }
  }

  // Fallback: if all vegetation was blasted away, sprout a fresh seed patch
  if (candidateMap.size === 0) {
    for (let gy = 1; gy < h - 1; gy++) {
      for (let gx = 1; gx < w - 1; gx++) {
        if (tiles[gy]?.[gx] !== TileType.EMPTY) continue;
        const key = `${gx},${gy}`;
        if (blockedKeys.has(key)) continue;
        candidateMap.set(key, { gx, gy, score: rng() });
      }
    }
  }

  const ordered = Array.from(candidateMap.values()).sort((a, b) => a.score - b.score);
  const kinds: readonly MapPropKind[] = ['bush', 'bush', 'bush', 'fern_cluster', 'reeds'];
  return ordered.slice(0, budget).map((c) => ({
    gx: c.gx,
    gy: c.gy,
    kind: kinds[Math.floor(rng() * kinds.length)] ?? 'bush',
  }));
}

export function getVegetationSpreadIntervalMs(coverageRatio: number): number {
  if (coverageRatio >= INFECTION_VEG_MAX_COVERAGE_RATIO * 0.82) {
    return INFECTION_VEG_LATE_SPREAD_INTERVAL_MS;
  }
  return INFECTION_VEG_SPREAD_INTERVAL_MS;
}

export function pushRustleAlert(
  state: InfectionMatchState,
  gx: number,
  gy: number,
  sourcePlayerId: string
): InfectionRustleAlert | null {
  // Refresh existing alert for this player with a fresh id so infected bots re-lock onto new tile
  const existing = state.rustleAlerts.find(
    (a) => Math.abs(a.gx - gx) <= 1 && Math.abs(a.gy - gy) <= 1 && a.sourcePlayerId === sourcePlayerId
  );
  if (existing) {
    existing.id = state.nextAlertId++;
    existing.gx = gx;
    existing.gy = gy;
    existing.remainingMs = INFECTION_RUSTLE_ALERT_TTL_MS;
    existing.maxLifeMs = INFECTION_RUSTLE_ALERT_TTL_MS;
    return existing;
  }
  const alert: InfectionRustleAlert = {
    id: state.nextAlertId++,
    gx,
    gy,
    remainingMs: INFECTION_RUSTLE_ALERT_TTL_MS,
    maxLifeMs: INFECTION_RUSTLE_ALERT_TTL_MS,
    sourcePlayerId,
  };
  state.rustleAlerts.push(alert);
  if (state.rustleAlerts.length > 14) {
    state.rustleAlerts.shift();
  }
  return alert;
}

export function stepSurvivorVegetationAlert(params: {
  state: InfectionMatchState;
  playerId: string;
  gx: number;
  gy: number;
  isMoving: boolean;
  isInfected: boolean;
  isDead: boolean;
  isKnockedDown: boolean;
  inVegetation: boolean;
  dtMs: number;
}): boolean {
  const {
    state,
    playerId,
    gx,
    gy,
    isMoving,
    isInfected,
    isDead,
    isKnockedDown,
    inVegetation,
    dtMs,
  } = params;
  if (isInfected || isDead || isKnockedDown) {
    state.vegMoveAlertAccumMs.delete(playerId);
    return false;
  }
  if (!inVegetation) {
    const prev = state.vegMoveAlertAccumMs.get(playerId) ?? 0;
    if (prev > 0) {
      const decayed = Math.max(0, prev - Math.max(0, dtMs) * 0.8);
      if (decayed <= 0) state.vegMoveAlertAccumMs.delete(playerId);
      else state.vegMoveAlertAccumMs.set(playerId, decayed);
    }
    return false;
  }
  // Stationary survivors inside vegetation NEVER alert the infected
  if (!isMoving) {
    return false;
  }
  const next = (state.vegMoveAlertAccumMs.get(playerId) ?? 0) + Math.max(0, dtMs);
  if (next >= INFECTION_VEG_ALERT_INTERVAL_MS) {
    state.vegMoveAlertAccumMs.set(playerId, next - INFECTION_VEG_ALERT_INTERVAL_MS);
    pushRustleAlert(state, gx, gy, playerId);
    return true;
  }
  state.vegMoveAlertAccumMs.set(playerId, next);
  return false;
}

export function pushSoundAlert(
  state: InfectionMatchState,
  gx: number,
  gy: number,
  sourcePlayerId?: string
): InfectionSoundAlert {
  const existing = state.soundAlerts.find(
    (a) => Math.abs(a.gx - gx) <= 1 && Math.abs(a.gy - gy) <= 1
  );
  if (existing) {
    existing.id = state.nextAlertId++;
    existing.gx = gx;
    existing.gy = gy;
    existing.remainingMs = INFECTION_BOMB_SOUND_TTL_MS;
    existing.sourcePlayerId = sourcePlayerId;
    return existing;
  }
  const alert: InfectionSoundAlert = {
    id: state.nextAlertId++,
    gx,
    gy,
    remainingMs: INFECTION_BOMB_SOUND_TTL_MS,
    sourcePlayerId,
  };
  state.soundAlerts.push(alert);
  if (state.soundAlerts.length > 16) {
    state.soundAlerts.shift();
  }
  return alert;
}

export function stepSoundAlerts(alerts: InfectionSoundAlert[], dtMs: number): void {
  if (dtMs <= 0 || alerts.length === 0) return;
  for (let i = alerts.length - 1; i >= 0; i--) {
    alerts[i].remainingMs -= dtMs;
    if (alerts[i].remainingMs <= 0) {
      alerts.splice(i, 1);
    }
  }
}

export function findNearestSoundAlert(
  alerts: readonly InfectionSoundAlert[],
  fromGx: number,
  fromGy: number,
  maxDistTiles = INFECTION_BOMB_SOUND_HEARING_TILES
): InfectionSoundAlert | null {
  let best: InfectionSoundAlert | null = null;
  let bestDist = maxDistTiles;
  for (let i = 0; i < alerts.length; i++) {
    const a = alerts[i];
    const d = Math.hypot(a.gx - fromGx, a.gy - fromGy);
    if (d <= bestDist) {
      bestDist = d;
      best = a;
    }
  }
  return best;
}

export function stepRustleAlerts(
  alerts: InfectionRustleAlert[],
  dtMs: number
): void {
  if (dtMs <= 0 || alerts.length === 0) return;
  for (let i = alerts.length - 1; i >= 0; i--) {
    alerts[i].remainingMs -= dtMs;
    if (alerts[i].remainingMs <= 0) {
      alerts.splice(i, 1);
    }
  }
}

export function findNearestRustleAlert(
  alerts: readonly InfectionRustleAlert[],
  fromGx: number,
  fromGy: number,
  maxDistTiles = INFECTION_HEARING_RADIUS_TILES
): InfectionRustleAlert | null {
  let best: InfectionRustleAlert | null = null;
  let bestDist = maxDistTiles;
  for (let i = 0; i < alerts.length; i++) {
    const a = alerts[i];
    const d = Math.hypot(a.gx - fromGx, a.gy - fromGy);
    if (d <= bestDist) {
      bestDist = d;
      best = a;
    }
  }
  return best;
}

export function getInfectionSpawnPoints(
  width = INFECTION_MAP_WIDTH,
  height = INFECTION_MAP_HEIGHT
): GridPoint[] {
  const midX = Math.floor(width / 2);
  const midY = Math.floor(height / 2);
  // Keep all 8 spawn points on odd-odd open corridor tiles (never on even-even stone pillars)
  const odd = (v: number, max: number): number => {
    const clamped = Math.max(1, Math.min(max - 2, v));
    return clamped % 2 === 1 ? clamped : Math.max(1, clamped - 1);
  };
  return [
    { x: 1, y: 1 },
    { x: width - 2, y: 1 },
    { x: 1, y: height - 2 },
    { x: width - 2, y: height - 2 },
    { x: odd(midX, width), y: 1 },
    { x: odd(midX, width), y: height - 2 },
    { x: 1, y: odd(midY, height) },
    { x: width - 2, y: odd(midY, height) },
  ];
}

function hashSeed(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function pickInfectedBoxFromTiles(
  tiles: readonly (readonly TileType[])[],
  rng: () => number = Math.random
): GridPoint {
  const blocks: GridPoint[] = [];
  for (let gy = 1; gy < tiles.length - 1; gy++) {
    const row = tiles[gy];
    if (!row) continue;
    for (let gx = 1; gx < row.length - 1; gx++) {
      if (row[gx] === TileType.BLOCK) {
        blocks.push({ x: gx, y: gy });
      }
    }
  }
  if (blocks.length === 0) {
    return { x: Math.floor((tiles[0]?.length ?? 3) / 2), y: Math.floor(tiles.length / 2) };
  }
  return blocks[Math.floor(rng() * blocks.length)] ?? blocks[0];
}

export function pickCureBoxFromTiles(
  tiles: readonly (readonly TileType[])[],
  exclude?: GridPoint | null,
  rng: () => number = Math.random
): GridPoint | null {
  const blocks: GridPoint[] = [];
  for (let gy = 1; gy < tiles.length - 1; gy++) {
    const row = tiles[gy];
    if (!row) continue;
    for (let gx = 1; gx < row.length - 1; gx++) {
      if (row[gx] === TileType.BLOCK) {
        if (exclude && exclude.x === gx && exclude.y === gy) continue;
        blocks.push({ x: gx, y: gy });
      }
    }
  }
  if (blocks.length === 0) return null;
  return blocks[Math.floor(rng() * blocks.length)] ?? blocks[0];
}

/**
 * Builds a classic green-meadow Bomberman grid for 8-player Infection:
 * - Stone outer walls & classic checkerboard inner stone pillars
 * - Dense destructible blocks separating sectors
 * - Guaranteed clear 3-tile L-corridors for all 8 spawn points
 * - One hidden destructible infected box somewhere on the board (any zone)
 * - Organic starting patches of walkable stealth vegetation (bushes, ferns, reeds)
 */
export function buildInfectionGreenArena(
  seed: string,
  width = INFECTION_MAP_WIDTH,
  height = INFECTION_MAP_HEIGHT
): {
  tiles: TileType[][];
  spawnPoints: GridPoint[];
  infectedBox: GridPoint;
  initialProps: MapProp[];
} {
  const rng = mulberry32(hashSeed(`${seed}|infection-green-v2`));
  const spawnPoints = getInfectionSpawnPoints(width, height);

  const tiles: TileType[][] = Array.from({ length: height }, (_, gy) =>
    Array.from({ length: width }, (_, gx) => {
      if (gx === 0 || gy === 0 || gx === width - 1 || gy === height - 1) {
        return TileType.WALL;
      }
      if (gx % 2 === 0 && gy % 2 === 0) {
        return TileType.WALL;
      }
      return TileType.EMPTY;
    })
  );

  // Reserve clear 3-tile L-corridors around every spawn point
  const protectedEmpty = new Set<string>();
  const addSafe = (x: number, y: number): void => {
    if (x > 0 && y > 0 && x < width - 1 && y < height - 1) {
      if (tiles[y][x] !== TileType.WALL) protectedEmpty.add(`${x},${y}`);
    }
  };
  for (const sp of spawnPoints) {
    addSafe(sp.x, sp.y);
    const dx = sp.x <= 2 ? 1 : sp.x >= width - 3 ? -1 : 1;
    const dy = sp.y <= 2 ? 1 : sp.y >= height - 3 ? -1 : 1;
    addSafe(sp.x + dx, sp.y);
    addSafe(sp.x - dx, sp.y);
    addSafe(sp.x, sp.y + dy);
    addSafe(sp.x, sp.y - dy);
    addSafe(sp.x + dx * 2, sp.y);
    addSafe(sp.x, sp.y + dy * 2);
  }

  // Fill remaining interior corridor tiles with a rich density of destructible blocks (~60%)
  // leaving organic corridors and pockets where initial vegetation thrives.
  const openCorridorCells: GridPoint[] = [];
  for (let gy = 1; gy < height - 1; gy++) {
    for (let gx = 1; gx < width - 1; gx++) {
      if (tiles[gy][gx] !== TileType.EMPTY) continue;
      if (protectedEmpty.has(`${gx},${gy}`)) continue;
      const blockChance = 0.60;
      if (rng() < blockChance) {
        tiles[gy][gx] = TileType.BLOCK;
      } else {
        openCorridorCells.push({ x: gx, y: gy });
      }
    }
  }

  const infectedBox = pickInfectedBoxFromTiles(tiles, rng);

  // Place organic starting stealth vegetation patches ONLY on empty walkable tiles
  // (never directly on any spawn point)
  const usedProps = new Set<string>();
  for (const sp of spawnPoints) usedProps.add(`${sp.x},${sp.y}`);

  const candidateVeg: GridPoint[] = [];
  for (let gy = 1; gy < height - 1; gy++) {
    for (let gx = 1; gx < width - 1; gx++) {
      if (tiles[gy][gx] !== TileType.EMPTY) continue;
      const key = `${gx},${gy}`;
      if (usedProps.has(key)) continue;
      candidateVeg.push({ x: gx, y: gy });
    }
  }

  const vegKinds: readonly MapPropKind[] = ['bush', 'bush', 'bush', 'fern_cluster', 'reeds'];
  const targetVegCount = Math.max(
    18,
    Math.min(54, Math.round(candidateVeg.length * INFECTION_VEG_INITIAL_COVERAGE_RATIO))
  );
  const initialProps: MapProp[] = [];
  const addedKeys = new Set<string>();

  const tryAddVeg = (gx: number, gy: number): boolean => {
    const key = `${gx},${gy}`;
    if (addedKeys.has(key) || usedProps.has(key)) return false;
    if (gx <= 0 || gy <= 0 || gx >= width - 1 || gy >= height - 1) return false;
    if (tiles[gy]?.[gx] !== TileType.EMPTY) return false;
    addedKeys.add(key);
    initialProps.push({
      gx,
      gy,
      kind: vegKinds[Math.floor(rng() * vegKinds.length)] ?? 'bush',
      variant: Math.floor(rng() * 4),
    });
    return true;
  };

  // Seed 6–8 organic bush clusters across corridors and sectors
  const seedPool = [...openCorridorCells].sort(() => rng() - 0.5);
  const cardinal: ReadonlyArray<[number, number]> = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];
  for (const anchor of seedPool) {
    if (initialProps.length >= targetVegCount) break;
    if (!tryAddVeg(anchor.x, anchor.y)) continue;
    const clusterSize = 2 + Math.floor(rng() * 4);
    const frontier: GridPoint[] = [anchor];
    let grown = 1;
    while (frontier.length > 0 && grown < clusterSize && initialProps.length < targetVegCount) {
      const cur = frontier.shift()!;
      const shuffled = [...cardinal].sort(() => rng() - 0.5);
      for (const [dx, dy] of shuffled) {
        if (grown >= clusterSize || initialProps.length >= targetVegCount) break;
        const nx = cur.x + dx;
        const ny = cur.y + dy;
        if (tryAddVeg(nx, ny)) {
          grown += 1;
          frontier.push({ x: nx, y: ny });
        }
      }
    }
  }

  return {
    tiles,
    spawnPoints,
    infectedBox,
    initialProps,
  };
}

export function computeInfectionStandings(
  players: ReadonlyArray<
    Pick<
      PlayerState,
      | 'id'
      | 'name'
      | 'characterId'
      | 'skinId'
      | 'team'
      | 'score'
      | 'kills'
      | 'deaths'
      | 'isInfected'
      | 'infectedAtMs'
      | 'infectionOrder'
      | 'knockdownsScored'
      | 'contagionsMade'
    >
  >,
  elapsedMs: number,
  cureCollectorId?: string | null
): MatchStanding[] {
  const sorted = [...players].sort((a, b) => {
    // Cure collector ranks #1 when survivors cure the infection
    if (cureCollectorId) {
      const aCured = a.id === cureCollectorId;
      const bCured = b.id === cureCollectorId;
      if (aCured !== bCured) return aCured ? -1 : 1;
    }
    // Longest survivor ranks #1 (survivors still clean rank ahead of all infected)
    const aAlive = !a.isInfected;
    const bAlive = !b.isInfected;
    if (aAlive !== bAlive) return aAlive ? -1 : 1;

    const aTime = a.infectedAtMs ?? elapsedMs;
    const bTime = b.infectedAtMs ?? elapsedMs;
    if (Math.abs(bTime - aTime) > 10) return bTime - aTime;

    const aOrder = a.infectionOrder ?? 999;
    const bOrder = b.infectionOrder ?? 999;
    if (bOrder !== aOrder) return bOrder - aOrder;

    const kdDiff = (b.knockdownsScored ?? 0) - (a.knockdownsScored ?? 0);
    if (kdDiff !== 0) return kdDiff;
    return (b.contagionsMade ?? 0) - (a.contagionsMade ?? 0);
  });

  return sorted.map((p, idx) => ({
    id: p.id ?? `p${idx + 1}`,
    name: p.name ?? `Bomber ${idx + 1}`,
    characterId: (p.characterId ?? 'classic'),
    ...(p.skinId ? { skinId: p.skinId } : {}),
    team: p.team ?? 'none',
    score: Math.round(p.score ?? 0),
    kills: p.contagionsMade ?? p.kills ?? 0,
    deaths: p.deaths ?? 0,
    rank: idx + 1,
    survivedMs: Math.round(p.infectedAtMs ?? elapsedMs),
    eliminated: Boolean(p.isInfected),
    isInfected: Boolean(p.isInfected),
    infectionOrder: p.infectionOrder,
    knockdownsScored: p.knockdownsScored ?? 0,
    contagionsMade: p.contagionsMade ?? 0,
  }));
}

export function stepDirTowardTile(
  fromGx: number,
  fromGy: number,
  toGx: number,
  toGy: number
): Direction {
  const dx = toGx - fromGx;
  const dy = toGy - fromGy;
  if (Math.abs(dx) >= Math.abs(dy)) {
    return dx >= 0 ? 'right' : 'left';
  }
  return dy >= 0 ? 'down' : 'up';
}

const OPPOSITE_INFECTION_DIR: Record<Direction, Direction> = {
  right: 'left',
  left: 'right',
  down: 'up',
  up: 'down',
};

export function findBfsNextStepForInfection(params: {
  tiles: readonly (readonly TileType[])[];
  startGx: number;
  startGy: number;
  goalGx: number;
  goalGy: number;
  blockedKeys?: ReadonlySet<string>;
  maxNodes?: number;
  currentDirection?: Direction | null;
  recentTiles?: readonly string[];
  softPenaltyKeys?: ReadonlySet<string>;
  threatDistField?: Int16Array | null;
}): Direction | null {
  const {
    tiles,
    startGx,
    startGy,
    goalGx,
    goalGy,
    blockedKeys,
    maxNodes = 480,
    currentDirection = null,
    recentTiles = [],
    softPenaltyKeys,
    threatDistField = null,
  } = params;
  if (startGx === goalGx && startGy === goalGy) return null;
  const h = tiles.length;
  const w = tiles[0]?.length ?? 0;
  if (h === 0 || w === 0) return null;

  const recentCounts = new Map<string, number>();
  for (const key of recentTiles) {
    recentCounts.set(key, (recentCounts.get(key) ?? 0) + 1);
  }

  const dirs: ReadonlyArray<{ dx: number; dy: number; dir: Direction }> = [
    { dx: 1, dy: 0, dir: 'right' },
    { dx: -1, dy: 0, dir: 'left' },
    { dx: 0, dy: 1, dir: 'down' },
    { dx: 0, dy: -1, dir: 'up' },
  ];

  const threatPenaltyFor = (idx: number, stepCount: number): number => {
    if (!threatDistField) return 0;
    const tDist = threatDistField[idx];
    if (tDist < 0) return 0;
    if (tDist <= stepCount) return 24;
    if (tDist === stepCount + 1) return 8;
    if (tDist === stepCount + 2) return 2.5;
    return 0;
  };

  const startDist = Math.abs(startGx - goalGx) + Math.abs(startGy - goalGy);
  const goalIdx = goalGy * w + goalGx;
  const bestCost = new Float64Array(w * h);
  bestCost.fill(Infinity);
  const startIdx = startGy * w + startGx;
  bestCost[startIdx] = 0;

  const queue: Array<{ gx: number; gy: number; firstDir: Direction; cost: number; steps: number }> = [];
  let bestApproach: { gx: number; gy: number; firstDir: Direction; dist: number; cost: number } | null = null;

  for (const d of dirs) {
    const nx = startGx + d.dx;
    const ny = startGy + d.dy;
    if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
    if (tiles[ny]?.[nx] !== TileType.EMPTY) continue;
    const key = `${nx},${ny}`;
    if (blockedKeys?.has(key)) continue;
    const idx = ny * w + nx;
    const reversePenalty = currentDirection && d.dir === OPPOSITE_INFECTION_DIR[currentDirection] ? 0.65 : 0;
    const momentumBonus = currentDirection && d.dir === currentDirection ? -0.12 : 0;
    const recentPenalty = (recentCounts.get(key) ?? 0) * 2.4;
    const softPenalty = softPenaltyKeys?.has(key) ? 2.2 : 0;
    const trajPenalty = threatPenaltyFor(idx, 1);
    const stepCost = Math.max(0.2, 1 + reversePenalty + momentumBonus + recentPenalty + softPenalty + trajPenalty);
    bestCost[idx] = stepCost;
    queue.push({ gx: nx, gy: ny, firstDir: d.dir, cost: stepCost, steps: 1 });
  }

  let processed = 0;
  while (queue.length > 0 && processed < maxNodes) {
    let minIdx = 0;
    for (let i = 1; i < queue.length; i++) {
      if (queue[i].cost < queue[minIdx].cost) minIdx = i;
    }
    const cur = queue[minIdx];
    queue[minIdx] = queue[queue.length - 1];
    queue.pop();
    const curIdx = cur.gy * w + cur.gx;
    if (cur.cost > bestCost[curIdx]) continue;
    processed += 1;

    if (curIdx === goalIdx) {
      return cur.firstDir;
    }

    const dist = Math.abs(cur.gx - goalGx) + Math.abs(cur.gy - goalGy);
    if (
      dist < startDist &&
      (!bestApproach || dist < bestApproach.dist || (dist === bestApproach.dist && cur.cost < bestApproach.cost))
    ) {
      bestApproach = { ...cur, dist };
    }

    for (const d of dirs) {
      const nx = cur.gx + d.dx;
      const ny = cur.gy + d.dy;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      if (tiles[ny]?.[nx] !== TileType.EMPTY) continue;
      const key = `${nx},${ny}`;
      if (blockedKeys?.has(key)) continue;
      const idx = ny * w + nx;
      const recentPenalty = (recentCounts.get(key) ?? 0) * 1.6;
      const softPenalty = softPenaltyKeys?.has(key) ? 2.2 : 0;
      const trajPenalty = threatPenaltyFor(idx, cur.steps + 1);
      const nextCost = cur.cost + 1 + recentPenalty + softPenalty + trajPenalty;
      if (nextCost < bestCost[idx]) {
        bestCost[idx] = nextCost;
        queue.push({ gx: nx, gy: ny, firstDir: cur.firstDir, cost: nextCost, steps: cur.steps + 1 });
      }
    }
  }

  return bestApproach ? bestApproach.firstDir : null;
}

export interface InfectedForwardTileBox {
  x: number;
  y: number;
  width: number;
  height: number;
  minGx: number;
  maxGx: number;
  minGy: number;
  maxGy: number;
}

export interface InfectedVegForwardVisor {
  box: InfectedForwardTileBox;
  forwardTiles: number;
  vegTilesInFov: number;
  blockedByObstacle: boolean;
}

function isInfectedVisionObstacleTile(
  tiles: readonly (readonly TileType[])[] | undefined,
  gx: number,
  gy: number,
  propStates?: ReadonlyMap<string, PropRuntimeState> | null,
  solidPropKeys?: ReadonlySet<string> | null
): boolean {
  if (tiles && tiles.length > 0) {
    const h = tiles.length;
    const w = tiles[0]?.length ?? 0;
    if (gx < 0 || gy < 0 || gx >= w || gy >= h) return true;
    const t = tiles[gy]?.[gx];
    if (t === TileType.WALL || t === TileType.BLOCK) return true;
  }
  if (solidPropKeys?.has(`${gx},${gy}`)) return true;
  if (propStates) {
    const st = propStates.get(`${gx},${gy}`);
    if (st && st.damageState !== 'destroyed' && isSolidPropKind(st.kind)) return true;
  }
  return false;
}

/**
 * Tile-aligned forward visor strip when an Infected observer is inside vegetation:
 * reveals the observer's full current tile plus `forwardTiles` complete tiles ahead
 * at exact tile height/width — no cone or cramped self-circle.
 */
export function getInfectedVegForwardTileBox(
  originX: number,
  originY: number,
  dir: Direction,
  tileSize = 48,
  forwardTiles = INFECTION_INFECTED_VEG_FORWARD_TILES
): InfectedForwardTileBox {
  const gx = Math.floor(originX / tileSize);
  const gy = Math.floor(originY / tileSize);
  const forwardCount = Math.max(0, Math.round(forwardTiles));
  let minGx = gx;
  let maxGx = gx;
  let minGy = gy;
  let maxGy = gy;
  if (dir === 'right') {
    maxGx = gx + forwardCount;
  } else if (dir === 'left') {
    minGx = gx - forwardCount;
  } else if (dir === 'down') {
    maxGy = gy + forwardCount;
  } else {
    minGy = gy - forwardCount;
  }
  return {
    x: minGx * tileSize,
    y: minGy * tileSize,
    width: (maxGx - minGx + 1) * tileSize,
    height: (maxGy - minGy + 1) * tileSize,
    minGx,
    maxGx,
    minGy,
    maxGy,
  };
}

/**
 * Computes the Infected's unobstructed, progressive forward visor strip inside vegetation:
 * - Stops immediately before solid walls, destructible blocks, and solid props (never penetrates them).
 * - Scales forward reach progressively by vegetation tile count in the unobstructed FOV:
 *   - 3+ vegetation tiles -> 3 tiles ahead
 *   - 2 vegetation tiles  -> 2 tiles ahead
 *   - 1 vegetation tile   -> 1 tile ahead
 */
export function computeInfectedVegForwardVisor(params: {
  originX: number;
  originY: number;
  dir: Direction;
  tiles?: readonly (readonly TileType[])[];
  propStates?: ReadonlyMap<string, PropRuntimeState> | null;
  solidPropKeys?: ReadonlySet<string> | null;
  tileSize?: number;
  maxForwardTiles?: number;
}): InfectedVegForwardVisor {
  const {
    originX,
    originY,
    dir,
    tiles,
    propStates,
    solidPropKeys,
    tileSize = 48,
    maxForwardTiles = INFECTION_INFECTED_VEG_FORWARD_TILES,
  } = params;
  const maxForward = Math.max(0, Math.round(maxForwardTiles));
  const gx = Math.floor(originX / tileSize);
  const gy = Math.floor(originY / tileSize);
  const dx = dir === 'right' ? 1 : dir === 'left' ? -1 : 0;
  const dy = dir === 'down' ? 1 : dir === 'up' ? -1 : 0;

  let unobstructedAhead = 0;
  let blockedByObstacle = false;
  for (let step = 1; step <= maxForward; step++) {
    const tx = gx + dx * step;
    const ty = gy + dy * step;
    if (isInfectedVisionObstacleTile(tiles, tx, ty, propStates, solidPropKeys)) {
      blockedByObstacle = true;
      break;
    }
    unobstructedAhead = step;
  }

  let vegTilesInFov = 0;
  if (propStates) {
    for (let step = 0; step <= unobstructedAhead; step++) {
      const tx = gx + dx * step;
      const ty = gy + dy * step;
      if (getStealthVegetationStateAt(propStates, tx, ty)) {
        vegTilesInFov += 1;
      }
    }
  } else {
    vegTilesInFov = unobstructedAhead + 1;
  }

  const progressiveReach =
    !propStates || vegTilesInFov >= 3
      ? maxForward
      : vegTilesInFov === 2
        ? Math.min(2, maxForward)
        : Math.min(1, maxForward);
  const forwardTiles = Math.min(progressiveReach, unobstructedAhead);
  const box = getInfectedVegForwardTileBox(originX, originY, dir, tileSize, forwardTiles);

  return {
    box,
    forwardTiles,
    vegTilesInFov,
    blockedByObstacle,
  };
}

/**
 * Checks whether a target point falls within the Infected's unobstructed tile-aligned forward strip
 * inside vegetation (never behind, sideways, or past walls/solid obstacles).
 */
export function isPointInInfectedForwardCone(params: {
  originX: number;
  originY: number;
  dir: Direction;
  targetX: number;
  targetY: number;
  maxDistPx: number;
  halfAngleRad?: number;
  bodyOverlapPx?: number;
  tileSize?: number;
  tiles?: readonly (readonly TileType[])[];
  propStates?: ReadonlyMap<string, PropRuntimeState> | null;
  solidPropKeys?: ReadonlySet<string> | null;
}): boolean {
  const {
    originX,
    originY,
    dir,
    targetX,
    targetY,
    maxDistPx,
    tileSize = 48,
    tiles,
    propStates,
    solidPropKeys,
  } = params;
  const maxForwardTiles = Math.max(0, Math.round(maxDistPx / tileSize));
  const box =
    tiles || propStates || solidPropKeys
      ? computeInfectedVegForwardVisor({
          originX,
          originY,
          dir,
          tiles,
          propStates,
          solidPropKeys,
          tileSize,
          maxForwardTiles,
        }).box
      : getInfectedVegForwardTileBox(originX, originY, dir, tileSize, Math.max(1, maxForwardTiles));
  if (
    targetX < box.x ||
    targetX > box.x + box.width ||
    targetY < box.y ||
    targetY > box.y + box.height
  ) {
    return false;
  }
  if (tiles && tiles.length > 0) {
    return hasLineOfSight(tiles, originX, originY, targetX, targetY, solidPropKeys ?? undefined);
  }
  return true;
}

/**
 * Selects a reachable open-sector exploration goal for an Infected bot so it leaves
 * vegetation and patrols distinct sectors instead of camping inside bushes.
 */
export function selectInfectedExploreGoal(params: {
  tiles: readonly (readonly TileType[])[];
  startGx: number;
  startGy: number;
  propStates?: ReadonlyMap<string, PropRuntimeState> | null;
  blockedKeys?: ReadonlySet<string>;
  prevGoalGx?: number | null;
  prevGoalGy?: number | null;
  visitedSectors?: ReadonlyMap<number, number> | null;
  elapsedMs?: number;
  rng?: () => number;
  maxNodes?: number;
}): { goalGx: number; goalGy: number; nextDir: Direction | null } {
  const {
    tiles,
    startGx,
    startGy,
    propStates,
    blockedKeys,
    prevGoalGx = null,
    prevGoalGy = null,
    visitedSectors = null,
    elapsedMs = 0,
    rng = Math.random,
    maxNodes = 900,
  } = params;
  const h = tiles.length;
  const w = tiles[0]?.length ?? 0;
  if (h === 0 || w === 0) {
    return { goalGx: startGx, goalGy: startGy, nextDir: null };
  }

  const dirs: ReadonlyArray<{ dx: number; dy: number; dir: Direction }> = [
    { dx: 1, dy: 0, dir: 'right' },
    { dx: -1, dy: 0, dir: 'left' },
    { dx: 0, dy: 1, dir: 'down' },
    { dx: 0, dy: -1, dir: 'up' },
  ];

  const visited = new Uint8Array(w * h);
  if (startGx >= 0 && startGy >= 0 && startGx < w && startGy < h) {
    visited[startGy * w + startGx] = 1;
  }

  const queue: Array<{ gx: number; gy: number; firstDir: Direction; dist: number }> = [];
  for (const d of dirs) {
    const nx = startGx + d.dx;
    const ny = startGy + d.dy;
    if (nx <= 0 || ny <= 0 || nx >= w - 1 || ny >= h - 1) continue;
    if (tiles[ny]?.[nx] !== TileType.EMPTY) continue;
    if (blockedKeys?.has(`${nx},${ny}`)) continue;
    const idx = ny * w + nx;
    visited[idx] = 1;
    queue.push({ gx: nx, gy: ny, firstDir: d.dir, dist: 1 });
  }

  let head = 0;
  while (head < queue.length && queue.length < maxNodes) {
    const cur = queue[head++];
    for (const d of dirs) {
      const nx = cur.gx + d.dx;
      const ny = cur.gy + d.dy;
      if (nx <= 0 || ny <= 0 || nx >= w - 1 || ny >= h - 1) continue;
      if (tiles[ny]?.[nx] !== TileType.EMPTY) continue;
      if (blockedKeys?.has(`${nx},${ny}`)) continue;
      const idx = ny * w + nx;
      if (visited[idx]) continue;
      visited[idx] = 1;
      queue.push({ gx: nx, gy: ny, firstDir: cur.firstDir, dist: cur.dist + 1 });
    }
  }

  if (queue.length === 0) {
    return { goalGx: startGx, goalGy: startGy, nextDir: null };
  }

  const sectorOf = (gx: number, gy: number): number => {
    const sx = Math.min(2, Math.max(0, Math.floor((gx * 3) / Math.max(1, w))));
    const sy = Math.min(2, Math.max(0, Math.floor((gy * 3) / Math.max(1, h))));
    return sy * 3 + sx;
  };

  const startSector = sectorOf(startGx, startGy);
  const prevSector =
    typeof prevGoalGx === 'number' && typeof prevGoalGy === 'number'
      ? sectorOf(prevGoalGx, prevGoalGy)
      : -1;

  const nonVeg = queue.filter((c) => !getStealthVegetationStateAt(propStates, c.gx, c.gy));
  const poolBase = nonVeg.length > 0 ? nonVeg : queue;
  const distantDistinct = poolBase.filter(
    (c) =>
      c.dist >= 5 &&
      sectorOf(c.gx, c.gy) !== startSector &&
      sectorOf(c.gx, c.gy) !== prevSector
  );
  const distantAny = poolBase.filter((c) => c.dist >= 4);
  const pool =
    distantDistinct.length > 0
      ? distantDistinct
      : distantAny.length > 0
        ? distantAny
        : poolBase;

  if (visitedSectors && pool.length > 1) {
    // Prefer least-recently visited sectors and areas bordering intact blocks (where survivors mine for the cure)
    const scored = pool.map((c) => {
      const sec = sectorOf(c.gx, c.gy);
      const lastVisit = visitedSectors.get(sec) ?? -Infinity;
      const staleness = lastVisit === -Infinity ? 100000 : Math.max(0, elapsedMs - lastVisit);
      let adjBlocks = 0;
      for (const d of dirs) {
        if (tiles[c.gy + d.dy]?.[c.gx + d.dx] === TileType.BLOCK) adjBlocks += 1;
      }
      return {
        c,
        score: staleness + adjBlocks * 850 + rng() * 1400,
      };
    });
    scored.sort((a, b) => b.score - a.score);
    const topSlice = scored.slice(0, Math.max(1, Math.min(4, Math.ceil(scored.length * 0.2))));
    const chosen = topSlice[Math.floor(rng() * topSlice.length)]?.c ?? scored[0].c;
    return {
      goalGx: chosen.gx,
      goalGy: chosen.gy,
      nextDir: chosen.firstDir,
    };
  }

  const chosen = pool[Math.floor(rng() * pool.length)] ?? pool[0];
  return {
    goalGx: chosen.gx,
    goalGy: chosen.gy,
    nextDir: chosen.firstDir,
  };
}

/**
 * Selects a strictly REACHABLE walkable goal via BFS so bots never walk into a corner
 * chasing disconnected tiles on the opposite side of destructible blocks.
 */
export function selectReachableInfectionGoal(params: {
  tiles: readonly (readonly TileType[])[];
  startGx: number;
  startGy: number;
  propStates?: ReadonlyMap<string, PropRuntimeState> | null;
  blockedKeys?: ReadonlySet<string>;
  preferBush?: boolean;
  avoidBush?: boolean;
  prevGoalGx?: number | null;
  prevGoalGy?: number | null;
  threatGx?: number | null;
  threatGy?: number | null;
  rng?: () => number;
  maxNodes?: number;
}): { goalGx: number; goalGy: number; nextDir: Direction | null; reachableCount: number } {
  const {
    tiles,
    startGx,
    startGy,
    propStates,
    blockedKeys,
    preferBush = false,
    avoidBush = false,
    prevGoalGx = null,
    prevGoalGy = null,
    threatGx = null,
    threatGy = null,
    rng = Math.random,
    maxNodes = 700,
  } = params;
  const h = tiles.length;
  const w = tiles[0]?.length ?? 0;
  if (h === 0 || w === 0) {
    return { goalGx: startGx, goalGy: startGy, nextDir: null, reachableCount: 0 };
  }

  const dirs: ReadonlyArray<{ dx: number; dy: number; dir: Direction }> = [
    { dx: 1, dy: 0, dir: 'right' },
    { dx: -1, dy: 0, dir: 'left' },
    { dx: 0, dy: 1, dir: 'down' },
    { dx: 0, dy: -1, dir: 'up' },
  ];

  const visited = new Uint8Array(w * h);
  if (startGx >= 0 && startGy >= 0 && startGx < w && startGy < h) {
    visited[startGy * w + startGx] = 1;
  }

  const queue: Array<{ gx: number; gy: number; firstDir: Direction; dist: number; inBush: boolean }> = [];
  for (const d of dirs) {
    const nx = startGx + d.dx;
    const ny = startGy + d.dy;
    if (nx <= 0 || ny <= 0 || nx >= w - 1 || ny >= h - 1) continue;
    if (tiles[ny]?.[nx] !== TileType.EMPTY) continue;
    if (blockedKeys?.has(`${nx},${ny}`)) continue;
    visited[ny * w + nx] = 1;
    queue.push({
      gx: nx,
      gy: ny,
      firstDir: d.dir,
      dist: 1,
      inBush: Boolean(getStealthVegetationStateAt(propStates, nx, ny)),
    });
  }

  let head = 0;
  while (head < queue.length && queue.length < maxNodes) {
    const cur = queue[head++];
    for (const d of dirs) {
      const nx = cur.gx + d.dx;
      const ny = cur.gy + d.dy;
      if (nx <= 0 || ny <= 0 || nx >= w - 1 || ny >= h - 1) continue;
      if (tiles[ny]?.[nx] !== TileType.EMPTY) continue;
      if (blockedKeys?.has(`${nx},${ny}`)) continue;
      const idx = ny * w + nx;
      if (visited[idx]) continue;
      visited[idx] = 1;
      queue.push({
        gx: nx,
        gy: ny,
        firstDir: cur.firstDir,
        dist: cur.dist + 1,
        inBush: Boolean(getStealthVegetationStateAt(propStates, nx, ny)),
      });
    }
  }

  if (queue.length === 0) {
    return { goalGx: startGx, goalGy: startGy, nextDir: null, reachableCount: 0 };
  }

  const notPrev = (c: { gx: number; gy: number }) =>
    prevGoalGx === null || prevGoalGy === null || Math.abs(c.gx - prevGoalGx) + Math.abs(c.gy - prevGoalGy) >= 2;
  const safeFromThreat = (c: { gx: number; gy: number }) =>
    threatGx === null || threatGy === null || Math.hypot(c.gx - threatGx, c.gy - threatGy) >= 4.2;

  let pool = queue.filter((c) => c.dist >= 2 && notPrev(c) && safeFromThreat(c));
  if (preferBush) {
    const bushPool = pool.filter((c) => c.inBush && c.dist <= 12);
    if (bushPool.length > 0) {
      pool = bushPool;
    } else {
      const anyBush = queue.filter((c) => c.inBush && notPrev(c));
      if (anyBush.length > 0) pool = anyBush;
    }
  } else if (avoidBush) {
    const openPool = pool.filter((c) => !c.inBush && c.dist >= 3);
    if (openPool.length > 0) pool = openPool;
  } else {
    const distant = pool.filter((c) => c.dist >= 4);
    if (distant.length > 0) pool = distant;
  }

  if (pool.length === 0) {
    pool = queue.filter((c) => c.dist >= 2);
  }
  if (pool.length === 0) {
    pool = queue;
  }

  const chosen = pool[Math.floor(rng() * pool.length)] ?? pool[0];
  return {
    goalGx: chosen.gx,
    goalGy: chosen.gy,
    nextDir: chosen.firstDir,
    reachableCount: queue.length,
  };
}

/**
 * Pure line-of-sight target detection for an Infected observer.
 * - Inside vegetation: unobstructed progressive forward visor strip only (never through walls/blocks/solidProps).
 * - Outside vegetation: circular short visor WITH strict line-of-sight occlusion,
 *   never detecting motionless survivors hidden in bushes beyond bump range.
 */
export function findInfectedVisibleTarget<
  T extends Pick<PlayerState, 'x' | 'y' | 'width' | 'height' | 'isInfected' | 'isDead' | 'isMoving'>
>(params: {
  observer: Pick<PlayerState, 'x' | 'y' | 'width' | 'height' | 'dir'>;
  candidates: readonly T[];
  inBush: boolean;
  tiles: readonly (readonly TileType[])[];
  propStates?: ReadonlyMap<string, PropRuntimeState> | null;
  solidPropKeys?: ReadonlySet<string> | null;
  tileSize?: number;
}): { target: T; distTiles: number; gx: number; gy: number } | null {
  const {
    observer,
    candidates,
    inBush,
    tiles,
    propStates,
    solidPropKeys,
    tileSize = 48,
  } = params;
  const botCx = observer.x + observer.width * 0.5;
  const botCy = observer.y + observer.height * 0.5;
  let bestTarget: T | null = null;
  let bestDist = inBush ? Infinity : INFECTION_INFECTED_VISION_RANGE_TILES;
  let bestGx = 0;
  let bestGy = 0;

  for (const other of candidates) {
    if (other.isInfected || other.isDead) continue;
    const otherCx = other.x + other.width * 0.5;
    const otherCy = other.y + other.height * 0.5;
    const ox = Math.floor(otherCx / tileSize);
    const oy = Math.floor(otherCy / tileSize);
    const d = Math.hypot(otherCx - botCx, otherCy - botCy) / tileSize;

    if (inBush) {
      if (
        !isPointInInfectedForwardCone({
          originX: botCx,
          originY: botCy,
          dir: observer.dir,
          targetX: otherCx,
          targetY: otherCy,
          maxDistPx: INFECTION_INFECTED_VEG_FORWARD_TILES * tileSize,
          tiles,
          propStates,
          solidPropKeys,
          tileSize,
        })
      ) {
        continue;
      }
      if (d < bestDist) {
        bestDist = d;
        bestTarget = other;
        bestGx = ox;
        bestGy = oy;
      }
      continue;
    }

    const otherInBush = Boolean(getStealthVegetationStateAt(propStates, ox, oy));
    if (otherInBush && !other.isMoving && d > INFECTION_BUSH_BUMP_REVEAL_TILES) {
      continue;
    }
    if (d > bestDist) continue;
    if (!hasLineOfSight(tiles, botCx, botCy, otherCx, otherCy, solidPropKeys ?? undefined)) {
      continue;
    }
    bestDist = d;
    bestTarget = other;
    bestGx = ox;
    bestGy = oy;
  }

  return bestTarget ? { target: bestTarget, distTiles: bestDist, gx: bestGx, gy: bestGy } : null;
}

/**
 * Estimates an approximate search tile from vegetation rustle alerts without exposing
 * the survivor's exact tile coordinate—the infected measures a rough zone / movement
 * direction around swaying vegetation and sweeps from there using actual FOV.
 */
export function estimateApproximateRustleTarget(params: {
  alerts: readonly InfectionRustleAlert[];
  tiles: readonly (readonly TileType[])[];
  fromGx: number;
  fromGy: number;
  maxDistTiles: number;
  propStates?: ReadonlyMap<string, PropRuntimeState> | null;
  blockedKeys?: ReadonlySet<string>;
  rng?: () => number;
}): { gx: number; gy: number; sourceAlertId: number } | null {
  const {
    alerts,
    tiles,
    fromGx,
    fromGy,
    maxDistTiles,
    propStates,
    blockedKeys,
    rng = Math.random,
  } = params;
  const heard = findNearestRustleAlert(alerts, fromGx, fromGy, maxDistTiles);
  if (!heard) return null;

  const h = tiles.length;
  const w = tiles[0]?.length ?? 0;
  if (h === 0 || w === 0) {
    return { gx: heard.gx, gy: heard.gy, sourceAlertId: heard.id };
  }

  // Bias roughly toward the general sector/approach vector between observer and disturbance
  // with 1–2 tile spatial uncertainty rather than pinpointing the exact hiding tile.
  const driftX = Math.sign(heard.gx - fromGx);
  const driftY = Math.sign(heard.gy - fromGy);
  const candidates: Array<{ gx: number; gy: number; weight: number }> = [];

  for (let dy = -2; dy <= 2; dy++) {
    for (let dx = -2; dx <= 2; dx++) {
      const manhattan = Math.abs(dx) + Math.abs(dy);
      if (manhattan < 1 || manhattan > 2) continue;
      const nx = heard.gx + dx;
      const ny = heard.gy + dy;
      if (nx <= 0 || ny <= 0 || nx >= w - 1 || ny >= h - 1) continue;
      if (tiles[ny]?.[nx] !== TileType.EMPTY) continue;
      if (blockedKeys?.has(`${nx},${ny}`)) continue;
      const isVeg = Boolean(getStealthVegetationStateAt(propStates, nx, ny));
      const sameGeneralSide = dx === driftX || dy === driftY;
      const weight = (isVeg ? 2.2 : 1.0) + (sameGeneralSide ? 0.6 : 0);
      candidates.push({ gx: nx, gy: ny, weight });
    }
  }

  if (candidates.length === 0) {
    return { gx: heard.gx, gy: heard.gy, sourceAlertId: heard.id };
  }

  let totalWeight = 0;
  for (const c of candidates) totalWeight += c.weight;
  let roll = rng() * totalWeight;
  for (const c of candidates) {
    roll -= c.weight;
    if (roll <= 0) {
      return { gx: c.gx, gy: c.gy, sourceAlertId: heard.id };
    }
  }
  const last = candidates[candidates.length - 1];
  return { gx: last.gx, gy: last.gy, sourceAlertId: heard.id };
}

/**
 * Decides whether a survivor hiding in vegetation should stay frozen and silent
 * rather than moving, rustling bushes, or dropping a bomb that gives them away.
 */
export function shouldSurvivorHoldBushStealth(params: {
  inBush: boolean;
  threatDistTiles: number | null;
  threatHasDirectViewOnMe: boolean;
  isAware: boolean;
}): boolean {
  const { inBush, threatDistTiles, threatHasDirectViewOnMe, isAware } = params;
  if (!inBush) return false;
  if (threatDistTiles !== null) {
    if (threatDistTiles <= 1.35) return false;
    if (threatHasDirectViewOnMe && threatDistTiles <= 2.4) return false;
    return true;
  }
  return isAware;
}

/**
 * BFS flee planner for survivors so they escape into open corridors instead of
 * running greedily into 1-tile dead-end corners.
 */
export function findSafeFleeDirectionForInfection(params: {
  tiles: readonly (readonly TileType[])[];
  startGx: number;
  startGy: number;
  threatGx: number;
  threatGy: number;
  blockedKeys?: ReadonlySet<string>;
  dangerKeys?: ReadonlySet<string>;
  propStates?: ReadonlyMap<string, PropRuntimeState> | null;
  currentDirection?: Direction | null;
  maxDepth?: number;
}): Direction | null {
  const {
    tiles,
    startGx,
    startGy,
    threatGx,
    threatGy,
    blockedKeys,
    dangerKeys,
    propStates,
    currentDirection = null,
    maxDepth = 9,
  } = params;
  const h = tiles.length;
  const w = tiles[0]?.length ?? 0;
  if (h === 0 || w === 0) return null;

  const dirs: ReadonlyArray<{ dx: number; dy: number; dir: Direction }> = [
    { dx: 1, dy: 0, dir: 'right' },
    { dx: -1, dy: 0, dir: 'left' },
    { dx: 0, dy: 1, dir: 'down' },
    { dx: 0, dy: -1, dir: 'up' },
  ];

  const isPassable = (tx: number, ty: number): boolean => {
    if (tx <= 0 || ty <= 0 || tx >= w - 1 || ty >= h - 1) return false;
    if (tiles[ty]?.[tx] !== TileType.EMPTY) return false;
    const key = `${tx},${ty}`;
    if (blockedKeys?.has(key) || dangerKeys?.has(key)) return false;
    return true;
  };

  const countOpenExits = (tx: number, ty: number): number => {
    let exits = 0;
    for (const d of dirs) {
      if (isPassable(tx + d.dx, ty + d.dy)) exits += 1;
    }
    return exits;
  };

  const visited = new Uint8Array(w * h);
  visited[startGy * w + startGx] = 1;
  const queue: Array<{ gx: number; gy: number; firstDir: Direction; dist: number }> = [];

  for (const d of dirs) {
    const nx = startGx + d.dx;
    const ny = startGy + d.dy;
    if (!isPassable(nx, ny)) continue;
    visited[ny * w + nx] = 1;
    queue.push({ gx: nx, gy: ny, firstDir: d.dir, dist: 1 });
  }

  let head = 0;
  let bestDir: Direction | null = queue[0]?.firstDir ?? null;
  let bestScore = -Infinity;

  while (head < queue.length) {
    const cur = queue[head++];
    const threatDist = Math.hypot(cur.gx - threatGx, cur.gy - threatGy);
    const exits = countOpenExits(cur.gx, cur.gy);
    const deadEndPenalty = exits <= 1 ? -4.5 : exits >= 3 ? 1.4 : 0.4;
    // Slight preference to finish around cover only if far enough from the zombie
    const bushBonus =
      threatDist >= 3.2 && getStealthVegetationStateAt(propStates, cur.gx, cur.gy) ? 0.8 : 0;
    const momentumBonus = currentDirection && cur.firstDir === currentDirection ? 0.2 : 0;
    const score = threatDist * 2.2 + cur.dist * 0.25 + deadEndPenalty + bushBonus + momentumBonus;
    if (score > bestScore) {
      bestScore = score;
      bestDir = cur.firstDir;
    }
    if (cur.dist >= maxDepth) continue;
    for (const d of dirs) {
      const nx = cur.gx + d.dx;
      const ny = cur.gy + d.dy;
      if (!isPassable(nx, ny)) continue;
      const idx = ny * w + nx;
      if (visited[idx]) continue;
      visited[idx] = 1;
      queue.push({ gx: nx, gy: ny, firstDir: cur.firstDir, dist: cur.dist + 1 });
    }
  }

  return bestDir;
}

export function hasSafeBombEscapeFromTile(params: {
  tiles: readonly (readonly TileType[])[];
  startGx: number;
  startGy: number;
  bombRange: number;
  blockedKeys?: ReadonlySet<string>;
  dangerKeys?: ReadonlySet<string>;
}): Direction | null {
  const { tiles, startGx, startGy, bombRange, blockedKeys, dangerKeys } = params;
  const h = tiles.length;
  const w = tiles[0]?.length ?? 0;
  if (h === 0 || w === 0) return null;

  const dirs: ReadonlyArray<{ dx: number; dy: number; dir: Direction }> = [
    { dx: 1, dy: 0, dir: 'right' },
    { dx: -1, dy: 0, dir: 'left' },
    { dx: 0, dy: 1, dir: 'down' },
    { dx: 0, dy: -1, dir: 'up' },
  ];

  const simulated = new Set<string>(dangerKeys);
  simulated.add(`${startGx},${startGy}`);
  for (const d of dirs) {
    for (let step = 1; step <= bombRange; step++) {
      const tx = startGx + d.dx * step;
      const ty = startGy + d.dy * step;
      if (tx < 0 || ty < 0 || tx >= w || ty >= h) break;
      const t = tiles[ty]?.[tx];
      if (t === TileType.WALL) break;
      simulated.add(`${tx},${ty}`);
      if (t === TileType.BLOCK) break;
    }
  }

  const visited = new Set<string>([`${startGx},${startGy}`]);
  const q: Array<{ gx: number; gy: number; firstDir: Direction; dist: number }> = [];
  for (const d of dirs) {
    const nx = startGx + d.dx;
    const ny = startGy + d.dy;
    const key = `${nx},${ny}`;
    if (nx <= 0 || ny <= 0 || nx >= w - 1 || ny >= h - 1) continue;
    if (tiles[ny]?.[nx] !== TileType.EMPTY || blockedKeys?.has(key) || dangerKeys?.has(key)) continue;
    if (!simulated.has(key)) return d.dir;
    visited.add(key);
    q.push({ gx: nx, gy: ny, firstDir: d.dir, dist: 1 });
  }

  let head = 0;
  while (head < q.length && head < 64) {
    const cur = q[head++];
    if (cur.dist >= 5) continue;
    for (const d of dirs) {
      const nx = cur.gx + d.dx;
      const ny = cur.gy + d.dy;
      const key = `${nx},${ny}`;
      if (visited.has(key) || nx <= 0 || ny <= 0 || nx >= w - 1 || ny >= h - 1) continue;
      if (tiles[ny]?.[nx] !== TileType.EMPTY || blockedKeys?.has(key) || dangerKeys?.has(key)) continue;
      if (!simulated.has(key)) return cur.firstDir;
      visited.add(key);
      q.push({ gx: nx, gy: ny, firstDir: cur.firstDir, dist: cur.dist + 1 });
    }
  }
  return null;
}

export function findBfsToBreakableBlock(params: {
  tiles: readonly (readonly TileType[])[];
  startGx: number;
  startGy: number;
  bombRange: number;
  blockedKeys?: ReadonlySet<string>;
  dangerKeys?: ReadonlySet<string>;
  biasGx?: number;
  biasGy?: number;
  maxNodes?: number;
  currentDirection?: Direction | null;
  recentTiles?: readonly string[];
  threatDistField?: Int16Array | null;
}): {
  nextDir: Direction | null;
  targetGx: number | null;
  targetGy: number | null;
  adjacentNow: boolean;
  escapeDir: Direction | null;
} {
  const {
    tiles,
    startGx,
    startGy,
    bombRange,
    blockedKeys,
    dangerKeys,
    biasGx,
    biasGy,
    maxNodes = 260,
    currentDirection = null,
    recentTiles = [],
    threatDistField = null,
  } = params;
  const h = tiles.length;
  const w = tiles[0]?.length ?? 0;
  if (h === 0 || w === 0) {
    return { nextDir: null, targetGx: null, targetGy: null, adjacentNow: false, escapeDir: null };
  }

  const dirs: ReadonlyArray<{ dx: number; dy: number; dir: Direction }> = [
    { dx: 1, dy: 0, dir: 'right' },
    { dx: -1, dy: 0, dir: 'left' },
    { dx: 0, dy: 1, dir: 'down' },
    { dx: 0, dy: -1, dir: 'up' },
  ];

  const isNextToBlock = (gx: number, gy: number): boolean =>
    dirs.some((d) => tiles[gy + d.dy]?.[gx + d.dx] === TileType.BLOCK);

  const threatPenaltyFor = (idx: number, stepCount: number): number => {
    if (!threatDistField) return 0;
    const tDist = threatDistField[idx];
    if (tDist < 0) return 0;
    if (tDist <= stepCount) return 24;
    if (tDist === stepCount + 1) return 8;
    if (tDist === stepCount + 2) return 2.5;
    return 0;
  };

  // Check if standing right next to a destructible block AND we have a safe escape.
  // Never emit `escapeDir` as `nextDir` here: otherwise when bomb placement is on cooldown
  // the bot steps 1 tile away and immediately 1 tile back (left-right oscillation).
  if (isNextToBlock(startGx, startGy)) {
    const esc = hasSafeBombEscapeFromTile({
      tiles,
      startGx,
      startGy,
      bombRange,
      blockedKeys,
      dangerKeys,
    });
    if (esc) {
      return {
        nextDir: null,
        targetGx: startGx,
        targetGy: startGy,
        adjacentNow: true,
        escapeDir: esc,
      };
    }
  }

  const recentCounts = new Map<string, number>();
  for (const key of recentTiles) {
    recentCounts.set(key, (recentCounts.get(key) ?? 0) + 1);
  }

  const visited = new Uint8Array(w * h);
  visited[startGy * w + startGx] = 1;
  const queue: Array<{ gx: number; gy: number; firstDir: Direction; dist: number; cost: number }> = [];

  for (const d of dirs) {
    const nx = startGx + d.dx;
    const ny = startGy + d.dy;
    const key = `${nx},${ny}`;
    if (nx <= 0 || ny <= 0 || nx >= w - 1 || ny >= h - 1) continue;
    if (tiles[ny]?.[nx] !== TileType.EMPTY) continue;
    if (blockedKeys?.has(key) || dangerKeys?.has(key)) continue;
    visited[ny * w + nx] = 1;
    const reversePenalty = currentDirection && d.dir === OPPOSITE_INFECTION_DIR[currentDirection] ? 0.65 : 0;
    const recentPenalty = (recentCounts.get(key) ?? 0) * 1.8;
    const trajPenalty = threatPenaltyFor(ny * w + nx, 1);
    queue.push({
      gx: nx,
      gy: ny,
      firstDir: d.dir,
      dist: 1,
      cost: 1 + reversePenalty + recentPenalty + trajPenalty,
    });
  }

  let best: {
    nextDir: Direction;
    gx: number;
    gy: number;
    score: number;
  } | null = null;
  let head = 0;

  while (head < queue.length && head < maxNodes) {
    const cur = queue[head++];
    if (isNextToBlock(cur.gx, cur.gy)) {
      const esc = hasSafeBombEscapeFromTile({
        tiles,
        startGx: cur.gx,
        startGy: cur.gy,
        bombRange,
        blockedKeys,
        dangerKeys,
      });
      if (esc) {
        const biasDist =
          typeof biasGx === 'number' && typeof biasGy === 'number'
            ? Math.hypot(cur.gx - biasGx, cur.gy - biasGy) * 0.2
            : 0;
        const score = cur.cost + biasDist;
        if (!best || score < best.score) {
          best = { nextDir: cur.firstDir, gx: cur.gx, gy: cur.gy, score };
        }
        if (cur.dist >= 4 && best) break;
      }
    }

    for (const d of dirs) {
      const nx = cur.gx + d.dx;
      const ny = cur.gy + d.dy;
      if (nx <= 0 || ny <= 0 || nx >= w - 1 || ny >= h - 1) continue;
      if (tiles[ny]?.[nx] !== TileType.EMPTY) continue;
      const key = `${nx},${ny}`;
      if (blockedKeys?.has(key) || dangerKeys?.has(key)) continue;
      const idx = ny * w + nx;
      if (visited[idx]) continue;
      visited[idx] = 1;
      const recentPenalty = (recentCounts.get(key) ?? 0) * 1.4;
      const trajPenalty = threatPenaltyFor(idx, cur.dist + 1);
      queue.push({
        gx: nx,
        gy: ny,
        firstDir: cur.firstDir,
        dist: cur.dist + 1,
        cost: cur.cost + 1 + recentPenalty + trajPenalty,
      });
    }
  }

  if (best) {
    return {
      nextDir: best.nextDir,
      targetGx: best.gx,
      targetGy: best.gy,
      adjacentNow: false,
      escapeDir: null,
    };
  }
  return { nextDir: null, targetGx: null, targetGy: null, adjacentNow: false, escapeDir: null };
}

const DIR_TO_DELTA: Record<Direction, { dx: number; dy: number }> = {
  right: { dx: 1, dy: 0 },
  left: { dx: -1, dy: 0 },
  down: { dx: 0, dy: 1 },
  up: { dx: 0, dy: -1 },
};

/**
 * Predicts 1-2 tiles forward along an infected entity's heading over passable empty tiles
 * so survivors anticipate movement trajectories rather than reacting only to current tile.
 */
export function predictInfectedForwardTile(params: {
  tiles: readonly (readonly TileType[])[];
  gx: number;
  gy: number;
  dir: Direction;
  stepsAhead?: number;
  blockedKeys?: ReadonlySet<string>;
}): GridPoint {
  const { tiles, gx, gy, dir, stepsAhead = 1, blockedKeys } = params;
  const h = tiles.length;
  const w = tiles[0]?.length ?? 0;
  const dv = DIR_TO_DELTA[dir];
  let cx = gx;
  let cy = gy;
  for (let s = 0; s < stepsAhead; s++) {
    const nx = cx + dv.dx;
    const ny = cy + dv.dy;
    if (nx <= 0 || ny <= 0 || nx >= w - 1 || ny >= h - 1) break;
    if (tiles[ny]?.[nx] !== TileType.EMPTY) break;
    if (blockedKeys?.has(`${nx},${ny}`)) break;
    cx = nx;
    cy = ny;
  }
  return { x: cx, y: cy };
}

/**
 * Continuously updates a survivor's tracked infected threat map using:
 * - Direct survivor LOS within survivor vision range
 * - Close-range footstep hearing around corners/pillars (<= INFECTION_SURVIVOR_NEAR_HEAR_TILES)
 * - Allied survivor sight callouts within broadcast distance
 * - Short-term predictive dead-reckoning when an infected briefly ducks behind a pillar
 */
export function updateTrackedInfectedThreats(params: {
  tracker: Map<string, TrackedInfectedThreat>;
  observer: Pick<PlayerState, 'id' | 'x' | 'y' | 'width' | 'height'>;
  players: ReadonlyArray<
    Pick<PlayerState, 'id' | 'x' | 'y' | 'width' | 'height' | 'dir' | 'isInfected' | 'isDead' | 'isMoving' | 'knockdownTimerMs'>
  >;
  tiles: readonly (readonly TileType[])[];
  propStates?: ReadonlyMap<string, PropRuntimeState> | null;
  solidPropKeys?: ReadonlySet<string> | null;
  blockedKeys?: ReadonlySet<string>;
  elapsedMs: number;
  tileSize?: number;
}): TrackedInfectedThreat[] {
  const {
    tracker,
    observer,
    players,
    tiles,
    propStates,
    solidPropKeys,
    blockedKeys,
    elapsedMs,
    tileSize = 48,
  } = params;
  const obsCx = observer.x + observer.width * 0.5;
  const obsCy = observer.y + observer.height * 0.5;

  const activeInfectedById = new Map<string, (typeof players)[number]>();
  for (const p of players) {
    if (!p.isInfected || p.isDead || (p.knockdownTimerMs ?? 0) > 0) continue;
    activeInfectedById.set(p.id ?? 'inf', p);
  }

  // Remove stale or knocked-down/non-infected threats
  for (const [id, entry] of tracker.entries()) {
    if (!activeInfectedById.has(id) || elapsedMs - entry.lastSeenAtMs > INFECTION_THREAT_MEMORY_MS) {
      tracker.delete(id);
    }
  }

  // Collect nearby active allies for shared callouts
  const nearbyAllies: Array<(typeof players)[number]> = [];
  for (const p of players) {
    if (p.id === observer.id || p.isDead || p.isInfected) continue;
    const acx = p.x + p.width * 0.5;
    const acy = p.y + p.height * 0.5;
    if (Math.hypot(acx - obsCx, acy - obsCy) / tileSize <= 6.0) {
      nearbyAllies.push(p);
    }
  }

  for (const [infId, inf] of activeInfectedById.entries()) {
    const icx = inf.x + inf.width * 0.5;
    const icy = inf.y + inf.height * 0.5;
    const igx = Math.floor(icx / tileSize);
    const igy = Math.floor(icy / tileSize);
    const inBush = Boolean(getStealthVegetationStateAt(propStates, igx, igy));
    const dist = Math.hypot(icx - obsCx, icy - obsCy) / tileSize;

    const hiddenStationaryInBush = inBush && !inf.isMoving && dist > INFECTION_BUSH_BUMP_REVEAL_TILES;
    const directLos =
      !hiddenStationaryInBush &&
      dist <= INFECTION_SURVIVOR_VISION_RANGE_TILES &&
      (dist <= 1.2 || hasLineOfSight(tiles, obsCx, obsCy, icx, icy, solidPropKeys ?? undefined));
    const nearMovingHear =
      Boolean(inf.isMoving) && dist <= INFECTION_SURVIVOR_NEAR_HEAR_TILES;

    let allySaw = false;
    if (!directLos && !nearMovingHear && !hiddenStationaryInBush) {
      for (const ally of nearbyAllies) {
        const acx = ally.x + ally.width * 0.5;
        const acy = ally.y + ally.height * 0.5;
        const ad = Math.hypot(icx - acx, icy - acy) / tileSize;
        if (
          ad <= INFECTION_SURVIVOR_VISION_RANGE_TILES &&
          hasLineOfSight(tiles, acx, acy, icx, icy, solidPropKeys ?? undefined)
        ) {
          allySaw = true;
          break;
        }
      }
    }

    if (directLos || nearMovingHear || allySaw) {
      const dv = DIR_TO_DELTA[inf.dir];
      const pred = inf.isMoving
        ? predictInfectedForwardTile({
            tiles,
            gx: igx,
            gy: igy,
            dir: inf.dir,
            stepsAhead: 1,
            blockedKeys,
          })
        : { x: igx, y: igy };
      tracker.set(infId, {
        infectedId: infId,
        x: icx,
        y: icy,
        gx: igx,
        gy: igy,
        predGx: pred.x,
        predGy: pred.y,
        vx: inf.isMoving ? dv.dx : 0,
        vy: inf.isMoving ? dv.dy : 0,
        dir: inf.dir,
        lastSeenAtMs: elapsedMs,
        confidence: directLos ? 1.0 : 0.85,
      });
    } else {
      const prev = tracker.get(infId);
      if (prev) {
        const ageMs = Math.max(0, elapsedMs - prev.lastSeenAtMs);
        prev.confidence = Math.max(0.15, 1 - ageMs / INFECTION_THREAT_MEMORY_MS);
        const steps = prev.vx !== 0 || prev.vy !== 0 ? Math.min(2, 1 + Math.floor(ageMs / 650)) : 0;
        const pred = predictInfectedForwardTile({
          tiles,
          gx: prev.gx,
          gy: prev.gy,
          dir: prev.dir,
          stepsAhead: steps,
          blockedKeys,
        });
        prev.predGx = pred.x;
        prev.predGy = pred.y;
      }
    }
  }

  return Array.from(tracker.values());
}

/**
 * Computes minimum corridor step distance from ANY tracked infected threat
 * (seeding both their known tile and 1-tile predicted forward tile) across the grid.
 */
export function computeMultiThreatDistanceField(params: {
  tiles: readonly (readonly TileType[])[];
  threats: ReadonlyArray<{ gx: number; gy: number; predGx?: number; predGy?: number }>;
  blockedKeys?: ReadonlySet<string>;
  maxDist?: number;
}): Int16Array {
  const { tiles, threats, blockedKeys, maxDist = 16 } = params;
  const h = tiles.length;
  const w = tiles[0]?.length ?? 0;
  const distField = new Int16Array(w * h);
  distField.fill(-1);
  if (h === 0 || w === 0 || threats.length === 0) return distField;

  const dirs: ReadonlyArray<{ dx: number; dy: number }> = [
    { dx: 1, dy: 0 },
    { dx: -1, dy: 0 },
    { dx: 0, dy: 1 },
    { dx: 0, dy: -1 },
  ];

  const queue: Array<{ gx: number; gy: number; dist: number }> = [];
  const seed = (sx: number, sy: number, d0: number): void => {
    if (sx < 0 || sy < 0 || sx >= w || sy >= h) return;
    if (tiles[sy]?.[sx] !== TileType.EMPTY) return;
    const idx = sy * w + sx;
    if (distField[idx] === -1 || d0 < distField[idx]) {
      distField[idx] = d0;
      queue.push({ gx: sx, gy: sy, dist: d0 });
    }
  };

  for (const t of threats) {
    seed(t.gx, t.gy, 0);
    if (
      typeof t.predGx === 'number' &&
      typeof t.predGy === 'number' &&
      (t.predGx !== t.gx || t.predGy !== t.gy)
    ) {
      // Seed predicted forward position with cost 1 (anticipated in 1 step)
      seed(t.predGx, t.predGy, 1);
    }
  }

  let head = 0;
  while (head < queue.length) {
    const cur = queue[head++];
    if (cur.dist >= maxDist) continue;
    for (const d of dirs) {
      const nx = cur.gx + d.dx;
      const ny = cur.gy + d.dy;
      if (nx <= 0 || ny <= 0 || nx >= w - 1 || ny >= h - 1) continue;
      if (tiles[ny]?.[nx] !== TileType.EMPTY) continue;
      if (blockedKeys?.has(`${nx},${ny}`)) continue;
      const idx = ny * w + nx;
      const nextDist = cur.dist + 1;
      if (distField[idx] === -1 || nextDist < distField[idx]) {
        distField[idx] = nextDist;
        queue.push({ gx: nx, gy: ny, dist: nextDist });
      }
    }
  }

  return distField;
}

/**
 * Predictive multi-threat BFS escape planner:
 * - Tracks `minMarginAlongPath = min(threatDistField[tile] - myStep)` along every branch
 *   so survivors never walk through choke points where an infected can intercept them.
 * - Strongly rejects dead-end 1-exit traps and rewards multi-branch intersections.
 */
export function findPredictiveSafeFleeDirection(params: {
  tiles: readonly (readonly TileType[])[];
  startGx: number;
  startGy: number;
  threatDistField: Int16Array;
  threats: ReadonlyArray<{ gx: number; gy: number; predGx?: number; predGy?: number }>;
  blockedKeys?: ReadonlySet<string>;
  dangerKeys?: ReadonlySet<string>;
  propStates?: ReadonlyMap<string, PropRuntimeState> | null;
  currentDirection?: Direction | null;
  maxDepth?: number;
}): {
  dir: Direction | null;
  bestMargin: number;
  safeExitCount: number;
} {
  const {
    tiles,
    startGx,
    startGy,
    threatDistField,
    threats,
    blockedKeys,
    dangerKeys,
    propStates,
    currentDirection = null,
    maxDepth = 10,
  } = params;
  const h = tiles.length;
  const w = tiles[0]?.length ?? 0;
  if (h === 0 || w === 0 || threats.length === 0) {
    return { dir: null, bestMargin: 99, safeExitCount: 0 };
  }

  const dirs: ReadonlyArray<{ dx: number; dy: number; dir: Direction }> = [
    { dx: 1, dy: 0, dir: 'right' },
    { dx: -1, dy: 0, dir: 'left' },
    { dx: 0, dy: 1, dir: 'down' },
    { dx: 0, dy: -1, dir: 'up' },
  ];

  const isPassable = (tx: number, ty: number): boolean => {
    if (tx <= 0 || ty <= 0 || tx >= w - 1 || ty >= h - 1) return false;
    if (tiles[ty]?.[tx] !== TileType.EMPTY) return false;
    const key = `${tx},${ty}`;
    if (blockedKeys?.has(key) || dangerKeys?.has(key)) return false;
    return true;
  };

  const countOpenExits = (tx: number, ty: number): number => {
    let exits = 0;
    for (const d of dirs) {
      if (isPassable(tx + d.dx, ty + d.dy)) exits += 1;
    }
    return exits;
  };

  const minEuclidThreatDist = (tx: number, ty: number): number => {
    let best = Infinity;
    for (const t of threats) {
      const d1 = Math.hypot(tx - t.gx, ty - t.gy);
      if (d1 < best) best = d1;
      if (typeof t.predGx === 'number' && typeof t.predGy === 'number') {
        const d2 = Math.hypot(tx - t.predGx, ty - t.predGy);
        if (d2 < best) best = d2;
      }
    }
    return best;
  };

  const bestSeenMargin = new Int16Array(w * h);
  bestSeenMargin.fill(-32768);
  const queue: Array<{
    gx: number;
    gy: number;
    firstDir: Direction;
    dist: number;
    minMargin: number;
  }> = [];

  for (const d of dirs) {
    const nx = startGx + d.dx;
    const ny = startGy + d.dy;
    if (!isPassable(nx, ny)) continue;
    const idx = ny * w + nx;
    const td = threatDistField[idx] >= 0 ? threatDistField[idx] : 16;
    const margin = td - 1;
    bestSeenMargin[idx] = margin;
    queue.push({ gx: nx, gy: ny, firstDir: d.dir, dist: 1, minMargin: margin });
  }

  let head = 0;
  let bestDir: Direction | null = queue[0]?.firstDir ?? null;
  let bestScore = -Infinity;
  let bestMarginOut = -99;
  const safeFirstDirs = new Set<Direction>();

  while (head < queue.length) {
    const cur = queue[head++];
    const idx = cur.gy * w + cur.gx;
    if (cur.minMargin < bestSeenMargin[idx]) continue;

    const td = threatDistField[idx] >= 0 ? threatDistField[idx] : 16;
    const euclidDist = minEuclidThreatDist(cur.gx, cur.gy);
    const exits = countOpenExits(cur.gx, cur.gy);

    if (cur.minMargin >= 2 && exits >= 2) {
      safeFirstDirs.add(cur.firstDir);
    }

    const interceptPenalty = cur.minMargin <= 0 ? -600 + cur.minMargin * 100 : cur.minMargin === 1 ? -18 : 0;
    const deadEndPenalty = exits <= 1 ? -12 : exits >= 3 ? 3.2 : 0.8;
    const bushBonus =
      cur.minMargin >= 2 && euclidDist >= 4.0 && getStealthVegetationStateAt(propStates, cur.gx, cur.gy)
        ? 1.1
        : 0;
    const momentumBonus = currentDirection && cur.firstDir === currentDirection ? 0.25 : 0;

    const score =
      interceptPenalty +
      cur.minMargin * 3.5 +
      td * 1.4 +
      euclidDist * 0.65 +
      cur.dist * 0.35 +
      deadEndPenalty +
      bushBonus +
      momentumBonus;

    if (score > bestScore) {
      bestScore = score;
      bestDir = cur.firstDir;
      bestMarginOut = cur.minMargin;
    }

    if (cur.dist >= maxDepth) continue;
    for (const d of dirs) {
      const nx = cur.gx + d.dx;
      const ny = cur.gy + d.dy;
      if (!isPassable(nx, ny)) continue;
      const nIdx = ny * w + nx;
      const nTd = threatDistField[nIdx] >= 0 ? threatDistField[nIdx] : 16;
      const nextStep = cur.dist + 1;
      const nextMargin = Math.min(cur.minMargin, nTd - nextStep);
      if (nextMargin > bestSeenMargin[nIdx]) {
        bestSeenMargin[nIdx] = nextMargin;
        queue.push({
          gx: nx,
          gy: ny,
          firstDir: cur.firstDir,
          dist: nextStep,
          minMargin: nextMargin,
        });
      }
    }
  }

  return {
    dir: bestDir,
    bestMargin: bestMarginOut,
    safeExitCount: safeFirstDirs.size,
  };
}

/**
 * Evaluates whether a survivor should initiate an early predictive escape
 * based on tracked infected locations, predicted headings, and corridor choke margin.
 */
export function assessSurvivorDangerAndEscape(params: {
  tiles: readonly (readonly TileType[])[];
  startGx: number;
  startGy: number;
  threats: ReadonlyArray<TrackedInfectedThreat>;
  threatDistField: Int16Array;
  inBush: boolean;
  isAware: boolean;
  threatHasDirectViewOnMe: boolean;
  nearestThreatDistTiles: number | null;
}): { shouldFlee: boolean; shouldHoldStealth: boolean } {
  const {
    tiles,
    startGx,
    startGy,
    threats,
    threatDistField,
    inBush,
    isAware,
    threatHasDirectViewOnMe,
    nearestThreatDistTiles,
  } = params;
  const h = tiles.length;
  const w = tiles[0]?.length ?? 0;
  if (h === 0 || w === 0 || threats.length === 0) {
    return { shouldFlee: false, shouldHoldStealth: false };
  }

  const myThreatSteps = threatDistField[startGy * w + startGx];
  const threatNearCorridor = myThreatSteps >= 0 && myThreatSteps <= Math.ceil(INFECTION_EARLY_FLEE_CORRIDOR_TILES);

  // Check if a tracked threat is moving directly toward us or predicting onto/next to our tile
  let approachingOrIntercepting = false;
  for (const t of threats) {
    const dEuclid = Math.hypot(t.gx - startGx, t.gy - startGy);
    const dPred = Math.hypot(t.predGx - startGx, t.predGy - startGy);
    if (dPred < dEuclid - 0.1 || dPred <= 2.4 || dEuclid <= 4.2) {
      approachingOrIntercepting = true;
      break;
    }
  }

  if (inBush) {
    // Hold silent bush stealth ONLY if zombie is not about to bump/spot/predict onto us
    const predTooClose = threats.some(
      (t) => Math.hypot(t.predGx - startGx, t.predGy - startGy) <= 1.65
    );
    const bumpRisk = nearestThreatDistTiles !== null && nearestThreatDistTiles <= 1.35;
    const directSpot =
      threatHasDirectViewOnMe && nearestThreatDistTiles !== null && nearestThreatDistTiles <= 2.8;
    if (!bumpRisk && !directSpot && !predTooClose && isAware) {
      return { shouldFlee: false, shouldHoldStealth: true };
    }
    if (bumpRisk || directSpot || (predTooClose && myThreatSteps >= 0 && myThreatSteps <= 2)) {
      return { shouldFlee: true, shouldHoldStealth: false };
    }
  }

  // Outside bush: escape proactively whenever a zombie is within early flee corridor radius or closing in
  let openExits = 0;
  for (const dv of Object.values(DIR_TO_DELTA)) {
    if (tiles[startGy + dv.dy]?.[startGx + dv.dx] === TileType.EMPTY) openExits += 1;
  }
  const deadEndEarly = openExits <= 1 && myThreatSteps >= 0 && myThreatSteps <= 7;
  const shouldFlee =
    deadEndEarly ||
    (myThreatSteps >= 0 && myThreatSteps <= 4) ||
    (threatNearCorridor && approachingOrIntercepting);

  return { shouldFlee, shouldHoldStealth: false };
}

/**
 * Computes an intercept target 1 tile ahead of a moving survivor for Infected pursuit.
 */
export function computeInfectedInterceptTile(params: {
  tiles: readonly (readonly TileType[])[];
  observerGx: number;
  observerGy: number;
  targetGx: number;
  targetGy: number;
  targetDir: Direction;
  targetMoving: boolean;
  blockedKeys?: ReadonlySet<string>;
}): GridPoint {
  const { tiles, observerGx, observerGy, targetGx, targetGy, targetDir, targetMoving, blockedKeys } = params;
  if (!targetMoving || Math.abs(observerGx - targetGx) + Math.abs(observerGy - targetGy) <= 1) {
    return { x: targetGx, y: targetGy };
  }
  return predictInfectedForwardTile({
    tiles,
    gx: targetGx,
    gy: targetGy,
    dir: targetDir,
    stepsAhead: 1,
    blockedKeys,
  });
}

