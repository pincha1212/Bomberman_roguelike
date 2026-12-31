import {
  BombVariantId,
  BrEventKind,
  BrKillFeedSnapshot,
  CharacterId,
  CharacterSkinId,
  Direction,
  GridPoint,
  MatchStanding,
  PlayerState,
  PowerupId,
  TILE_SIZE,
  TileType,
} from './types';

export const BR_TOTAL_PLAYERS = 8;
export const BR_CLASSIC_WIDTH = 23;
export const BR_CLASSIC_HEIGHT = 19;
export const BR_START_COUNTDOWN_MS = 3000;
export const BR_STORM_TICK_INTERVAL_MS = 1400;
export const BR_KILL_FEED_TTL_MS = 4600;
export const BR_KILL_FEED_MAX = 4;
export const BR_AIRDROP_INTERVAL_MS = 34_000;
export const BR_AIRDROP_FALL_MS = 2400;
export const BR_EVENT_INTERVAL_MS = 42_000;
export const BR_FRENZY_DURATION_MS = 15_000;
export const BR_METEOR_EVENT_DURATION_MS = 12_000;
export const BR_METEOR_WARNING_MS = 1350;
export const BR_METEOR_INTERVAL_MS = 1900;
export const BR_MOUNT_MAX_RIDE_MS = 10_000;
export const BR_MOUNT_FLEE_LIFE_MS = 14_000;
export const BR_MOUNT_MAX_HP = 2;
export const BR_MOUNT_SPEED_BONUS = 0.45;
export const BR_BLOCK_DROP_CHANCE = 0.18;
export const BR_BOT_MINECART_COOLDOWN_MS = 4500;

export interface BrStormPhaseSpec {
  phase: number;
  waitMs: number;
  shrinkMs: number;
  radiusRatio: number; // fraction of initial arena half-diagonal
  damagePerTick: number;
  tickIntervalMs: number;
}

export const BR_STORM_PHASES: readonly BrStormPhaseSpec[] = [
  { phase: 0, waitMs: 38_000, shrinkMs: 0, radiusRatio: 1.05, damagePerTick: 0, tickIntervalMs: 1800 },
  { phase: 1, waitMs: 22_000, shrinkMs: 42_000, radiusRatio: 0.72, damagePerTick: 1, tickIntervalMs: 2600 },
  { phase: 2, waitMs: 20_000, shrinkMs: 38_000, radiusRatio: 0.46, damagePerTick: 1, tickIntervalMs: 1800 },
  { phase: 3, waitMs: 16_000, shrinkMs: 34_000, radiusRatio: 0.24, damagePerTick: 1, tickIntervalMs: 1200 },
] as const;

export interface BattleRoyaleStormState {
  phase: number; // 0..3 storm phases, 4 = hybrid spiral collapse active
  state: 'waiting' | 'shrinking' | 'collapsed';
  centerGx: number;
  centerGy: number;
  initialRadiusTiles: number;
  currentRadiusTiles: number;
  startRadiusTiles: number;
  targetRadiusTiles: number;
  timerMs: number;
  phaseDurationMs: number;
  damageTickMs: number;
  announcedPhase: number;
  collapseTriggered: boolean;
}

export interface BrSupplyDropEntity {
  id: string;
  gx: number;
  gy: number;
  kind: 'airdrop' | 'golden_chest' | 'tactical_crate';
  state: 'falling' | 'landed' | 'opened';
  fallProgress: number; // 0 -> 1
  fallDurationMs: number;
  lifeMs: number;
  pulsePhase: number;
  symbolPowerupId?: PowerupId;
  rewards?: {
    powerups: PowerupId[];
    bonusBombVariant: BombVariantId;
    bonusAmmo: number;
    grantsShield: boolean;
  };
}

export interface BrMeteorTelegraph {
  id: string;
  gx: number;
  gy: number;
  timerMs: number;
  durationMs: number;
  blastRange: number;
}

export interface ActiveBrEvent {
  kind: BrEventKind;
  label: string;
  detail: string;
  remainingMs: number;
  durationMs: number;
  color: string;
  meteorCooldownMs: number;
}

export interface BrKillFeedItem {
  id: number;
  attacker: string;
  victim: string;
  cause: 'bomb' | 'storm' | 'meteor' | 'collapse' | 'other';
  remainingMs: number;
  isLocalVictim?: boolean;
  isLocalAttacker?: boolean;
}

export interface BrSpectatorState {
  active: boolean;
  targetId: string | null;
  localRank: number;
  eliminatedBy: string;
}

export interface BrRuntimeState {
  active: boolean;
  startCountdownMs: number;
  storm: BattleRoyaleStormState;
  supplyDrops: BrSupplyDropEntity[];
  meteors: BrMeteorTelegraph[];
  activeEvent: ActiveBrEvent | null;
  nextAirdropMs: number;
  nextEventMs: number;
  eventCursor: number;
  killFeed: BrKillFeedItem[];
  nextKillFeedId: number;
  nextDropId: number;
  nextMeteorId: number;
  eliminationCounter: number;
  supplyDropsOpened: number;
  eventsSurvived: number;
  spectator: BrSpectatorState;
  pendingFrenzyApplied: boolean;
  lastStormAlertedSecond: number;
}

export function pickRandomSafeZoneCenter(
  tiles: readonly (readonly TileType[])[],
  rng: () => number = Math.random
): GridPoint {
  const h = tiles.length;
  const w = tiles[0]?.length ?? 0;
  const fallback = { x: Math.floor((w - 1) / 2), y: Math.floor((h - 1) / 2) };
  if (w < 8 || h < 8) return fallback;

  const minX = Math.max(3, Math.floor(w * 0.24));
  const maxX = Math.min(w - 4, Math.ceil(w * 0.76));
  const minY = Math.max(3, Math.floor(h * 0.24));
  const maxY = Math.min(h - 4, Math.ceil(h * 0.76));

  const openCandidates: GridPoint[] = [];
  const corridorCandidates: GridPoint[] = [];
  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      if (tiles[y]?.[x] === TileType.WALL) continue;
      if (x % 2 === 1 && y % 2 === 1) {
        corridorCandidates.push({ x, y });
      }
      if (tiles[y]?.[x] !== TileType.EMPTY) continue;
      let openNeighbors = 0;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          if (tiles[y + dy]?.[x + dx] === TileType.EMPTY) openNeighbors++;
        }
      }
      if (openNeighbors >= 5) {
        openCandidates.push({ x, y });
      }
    }
  }
  const pool = openCandidates.length > 0 ? openCandidates : corridorCandidates;
  if (pool.length === 0) return fallback;
  return pool[Math.floor(rng() * pool.length) % pool.length];
}

function hashClassicSeed(seed: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0 || 0x9e3779b9;
}

function createClassicSeededRng(seed: string): () => number {
  let state = hashClassicSeed(seed);
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), state | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Generates a pure classic Bomberman rectangular arena for Battle Royale:
 * - Solid outer perimeter WALL border
 * - Indestructible (even, even) pillar checkerboard inside
 * - 8 symmetric open corridor spawns (4 corners + 4 odd mid-edges)
 * - Destructible BLOCK crates filling corridors with safe L-shaped spawn exits
 */
export function buildClassicBattleRoyaleArena(params?: {
  width?: number;
  height?: number;
  seed?: string;
  blockDensity?: number;
}): {
  width: number;
  height: number;
  tiles: TileType[][];
  spawnPoints: GridPoint[];
} {
  const rawW = Math.max(15, Math.floor(params?.width ?? BR_CLASSIC_WIDTH));
  const rawH = Math.max(13, Math.floor(params?.height ?? BR_CLASSIC_HEIGHT));
  const width = rawW % 2 === 1 ? rawW : rawW + 1;
  const height = rawH % 2 === 1 ? rawH : rawH + 1;
  const blockDensity = Math.max(0.4, Math.min(0.82, params?.blockDensity ?? 0.68));
  const rng = createClassicSeededRng(params?.seed ?? 'br-classic');

  const tiles: TileType[][] = Array.from({ length: height }, (_, y) =>
    Array.from({ length: width }, (_, x) => {
      if (x === 0 || y === 0 || x === width - 1 || y === height - 1) return TileType.WALL;
      if (x % 2 === 0 && y % 2 === 0) return TileType.WALL;
      return TileType.EMPTY;
    })
  );

  // Choose odd mid-edge coordinates so all 8 symmetric spawns sit on clear corridor lanes
  const oddMid = (dim: number): number => {
    const m = Math.floor(dim / 2);
    return m % 2 === 1 ? m : Math.max(1, m - 1);
  };
  const midX = oddMid(width);
  const midY = oddMid(height);
  const right = width - 2;
  const bottom = height - 2;

  const spawnPoints: GridPoint[] = [
    { x: 1, y: 1 },
    { x: midX, y: 1 },
    { x: right, y: 1 },
    { x: right, y: midY },
    { x: right, y: bottom },
    { x: midX, y: bottom },
    { x: 1, y: bottom },
    { x: 1, y: midY },
  ];

  const safeKeys = new Set<string>();
  const markSafe = (x: number, y: number): void => {
    if (x > 0 && y > 0 && x < width - 1 && y < height - 1 && tiles[y][x] !== TileType.WALL) {
      safeKeys.add(`${x},${y}`);
    }
  };
  for (const sp of spawnPoints) {
    markSafe(sp.x, sp.y);
    markSafe(sp.x + 1, sp.y);
    markSafe(sp.x - 1, sp.y);
    markSafe(sp.x, sp.y + 1);
    markSafe(sp.x, sp.y - 1);
    // Guarantee an L-turn escape cell on corners so players can always step out of their first bomb blast
    const dx = sp.x === 1 ? 2 : sp.x === right ? -2 : 0;
    const dy = sp.y === 1 ? 2 : sp.y === bottom ? -2 : 0;
    if (dx !== 0) markSafe(sp.x + dx, sp.y);
    if (dy !== 0) markSafe(sp.x, sp.y + dy);
  }

  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      if (tiles[y][x] !== TileType.EMPTY) continue;
      if (safeKeys.has(`${x},${y}`)) continue;
      if (rng() < blockDensity) {
        tiles[y][x] = TileType.BLOCK;
      }
    }
  }

  return { width, height, tiles, spawnPoints };
}

export function initBattleRoyaleStorm(
  gridW: number,
  gridH: number,
  centerOverride?: GridPoint | null
): BattleRoyaleStormState {
  const cx = centerOverride ? centerOverride.x : (gridW - 1) / 2;
  const cy = centerOverride ? centerOverride.y : (gridH - 1) / 2;
  const maxCornerDist = Math.max(
    Math.hypot(cx, cy),
    Math.hypot(gridW - 1 - cx, cy),
    Math.hypot(cx, gridH - 1 - cy),
    Math.hypot(gridW - 1 - cx, gridH - 1 - cy)
  );
  const halfDiag = Math.max(Math.hypot(gridW / 2, gridH / 2), maxCornerDist * 0.92);
  const initialR = +(halfDiag * 1.05).toFixed(2);
  const phase0 = BR_STORM_PHASES[0];
  return {
    phase: 0,
    state: 'waiting',
    centerGx: cx,
    centerGy: cy,
    initialRadiusTiles: halfDiag,
    currentRadiusTiles: initialR,
    startRadiusTiles: initialR,
    targetRadiusTiles: initialR,
    timerMs: phase0.waitMs,
    phaseDurationMs: phase0.waitMs,
    damageTickMs: phase0.tickIntervalMs,
    announcedPhase: 0,
    collapseTriggered: false,
  };
}

export function createBattleRoyaleState(
  gridW: number,
  gridH: number,
  centerOverride?: GridPoint | null
): BrRuntimeState {
  return {
    active: true,
    startCountdownMs: BR_START_COUNTDOWN_MS,
    storm: initBattleRoyaleStorm(gridW, gridH, centerOverride),
    supplyDrops: [],
    meteors: [],
    activeEvent: null,
    nextAirdropMs: 22_000,
    nextEventMs: 34_000,
    eventCursor: 0,
    killFeed: [],
    nextKillFeedId: 1,
    nextDropId: 1,
    nextMeteorId: 1,
    eliminationCounter: 0,
    supplyDropsOpened: 0,
    eventsSurvived: 0,
    spectator: {
      active: false,
      targetId: null,
      localRank: BR_TOTAL_PLAYERS,
      eliminatedBy: '',
    },
    pendingFrenzyApplied: false,
    lastStormAlertedSecond: -1,
  };
}

export interface StormStepResult {
  enteredPhase: number | null;
  startedShrinking: boolean;
  triggeredCollapse: boolean;
  damageTick: boolean;
}

export function stepBattleRoyaleStorm(
  storm: BattleRoyaleStormState,
  dtMs: number,
  aliveCount: number
): StormStepResult {
  const result: StormStepResult = {
    enteredPhase: null,
    startedShrinking: false,
    triggeredCollapse: false,
    damageTick: false,
  };
  if (dtMs <= 0) return result;

  if (storm.state === 'collapsed') {
    storm.damageTickMs -= dtMs;
    if (storm.damageTickMs <= 0) {
      storm.damageTickMs = BR_STORM_PHASES[3].tickIntervalMs;
      result.damageTick = true;
    }
    return result;
  }

  // Accelerate into final hybrid spiral collapse if only 2 survivors remain after phase 2 starts
  if (aliveCount <= 2 && storm.phase >= 2 && storm.state === 'waiting' && storm.timerMs > 8000) {
    storm.timerMs = 8000;
  }

  const currentSpec = BR_STORM_PHASES[Math.min(storm.phase, BR_STORM_PHASES.length - 1)];
  if (storm.phase >= 1 && currentSpec.damagePerTick > 0) {
    storm.damageTickMs -= dtMs;
    if (storm.damageTickMs <= 0) {
      storm.damageTickMs = currentSpec.tickIntervalMs;
      result.damageTick = true;
    }
  }

  storm.timerMs -= dtMs;

  if (storm.state === 'shrinking') {
    const progress = Math.max(0, Math.min(1, 1 - storm.timerMs / Math.max(1, storm.phaseDurationMs)));
    storm.currentRadiusTiles =
      storm.startRadiusTiles + (storm.targetRadiusTiles - storm.startRadiusTiles) * progress;
  }

  if (storm.timerMs > 0) {
    return result;
  }

  if (storm.state === 'waiting') {
    const nextPhaseIndex = storm.phase + 1;
    if (nextPhaseIndex >= BR_STORM_PHASES.length) {
      storm.phase = BR_STORM_PHASES.length;
      storm.state = 'collapsed';
      storm.timerMs = 0;
      storm.phaseDurationMs = 1;
      storm.collapseTriggered = true;
      storm.damageTickMs = BR_STORM_PHASES[3].tickIntervalMs;
      result.enteredPhase = storm.phase;
      result.triggeredCollapse = true;
      return result;
    }
    const nextSpec = BR_STORM_PHASES[nextPhaseIndex];
    storm.phase = nextPhaseIndex;
    storm.state = 'shrinking';
    storm.startRadiusTiles = storm.currentRadiusTiles;
    storm.targetRadiusTiles = +(storm.initialRadiusTiles * nextSpec.radiusRatio).toFixed(2);
    storm.phaseDurationMs = nextSpec.shrinkMs;
    storm.timerMs = nextSpec.shrinkMs;
    storm.damageTickMs = Math.min(storm.damageTickMs, nextSpec.tickIntervalMs);
    storm.announcedPhase = nextPhaseIndex;
    result.enteredPhase = nextPhaseIndex;
    result.startedShrinking = true;
    return result;
  }

  // Finished shrinking -> settle at targetRadius and wait for next phase (or trigger collapse after phase 3)
  storm.currentRadiusTiles = storm.targetRadiusTiles;
  if (storm.phase >= BR_STORM_PHASES.length - 1) {
    storm.phase = BR_STORM_PHASES.length;
    storm.state = 'collapsed';
    storm.timerMs = 0;
    storm.phaseDurationMs = 1;
    storm.collapseTriggered = true;
    storm.damageTickMs = BR_STORM_PHASES[3].tickIntervalMs;
    result.enteredPhase = storm.phase;
    result.triggeredCollapse = true;
    return result;
  }

  const waitSpec = BR_STORM_PHASES[storm.phase];
  storm.state = 'waiting';
  storm.phaseDurationMs = waitSpec.waitMs;
  storm.timerMs = waitSpec.waitMs;
  return result;
}

/**
 * Returns the upcoming safe-zone radius in tiles so the canvas can preview the
 * next storm circle even during waiting phases (including phase 0).
 */
export function getUpcomingSafeZoneRadius(
  storm: Pick<
    BattleRoyaleStormState,
    'state' | 'phase' | 'initialRadiusTiles' | 'currentRadiusTiles' | 'targetRadiusTiles'
  >
): number | null {
  if (storm.state === 'collapsed') return null;
  if (storm.state === 'shrinking') {
    return storm.targetRadiusTiles < storm.currentRadiusTiles - 0.15 && storm.targetRadiusTiles > 0
      ? storm.targetRadiusTiles
      : null;
  }
  const nextIndex = storm.phase + 1;
  if (nextIndex >= BR_STORM_PHASES.length) return null;
  const nextRadius = +(storm.initialRadiusTiles * BR_STORM_PHASES[nextIndex].radiusRatio).toFixed(2);
  return nextRadius < storm.currentRadiusTiles - 0.15 && nextRadius > 0 ? nextRadius : null;
}

/**
 * Returns the 1-based storm phase index (1..maxPhases) matching the actual
 * storm spec without off-by-one shifts or repeated final phase numbers.
 */
export function getBattleRoyaleStormDisplayPhase(
  storm: Pick<BattleRoyaleStormState, 'phase' | 'state'>
): { displayPhase: number; maxPhases: number; isWaitingNext: boolean } {
  const maxPhases = BR_STORM_PHASES.length - 1;
  if (storm.state === 'collapsed') {
    return { displayPhase: maxPhases, maxPhases, isWaitingNext: false };
  }
  if (storm.state === 'waiting') {
    return {
      displayPhase: Math.min(storm.phase + 1, maxPhases),
      maxPhases,
      isWaitingNext: true,
    };
  }
  return {
    displayPhase: Math.max(1, Math.min(storm.phase, maxPhases)),
    maxPhases,
    isWaitingNext: false,
  };
}

/**
 * Returns 0..100 elapsed progress inside the current storm wait or shrink phase.
 */
export function getStormPhaseProgressPct(
  storm: Pick<BattleRoyaleStormState, 'state' | 'timerMs' | 'phaseDurationMs'>
): number {
  if (storm.state === 'collapsed') return 100;
  const dur = Math.max(1, storm.phaseDurationMs);
  const ratio = 1 - storm.timerMs / dur;
  return Math.max(0, Math.min(100, Math.round(ratio * 100)));
}

export function isPointOutsideSafeCircle(
  storm: Pick<BattleRoyaleStormState, 'centerGx' | 'centerGy' | 'currentRadiusTiles'>,
  worldPx: number,
  worldPy: number
): boolean {
  const gx = worldPx / TILE_SIZE - 0.5;
  const gy = worldPy / TILE_SIZE - 0.5;
  const dist = Math.hypot(gx - storm.centerGx, gy - storm.centerGy);
  return dist > storm.currentRadiusTiles;
}

export function isTileOutsideSafeCircle(
  storm: Pick<BattleRoyaleStormState, 'centerGx' | 'centerGy' | 'currentRadiusTiles'>,
  gx: number,
  gy: number
): boolean {
  const dist = Math.hypot(gx - storm.centerGx, gy - storm.centerGy);
  return dist > storm.currentRadiusTiles;
}

/**
 * Returns the effective safe radius bots should stay inside, accounting for
 * active storm shrinkage so AI moves inward proactively before taking toxic ticks.
 */
export function getBotStormSafeRadius(
  storm: Pick<BattleRoyaleStormState, 'state' | 'phase' | 'currentRadiusTiles' | 'targetRadiusTiles'>,
  marginTiles = 0.7
): number {
  if (storm.state === 'collapsed') {
    return Math.max(0.8, Math.min(storm.currentRadiusTiles, 2.2));
  }
  const activeTarget =
    storm.state === 'shrinking'
      ? Math.max(1.2, Math.min(storm.currentRadiusTiles, storm.targetRadiusTiles + 0.5))
      : storm.currentRadiusTiles;
  return Math.max(1.2, activeTarget - marginTiles);
}

export function isTileInBotStormRisk(
  storm: Pick<BattleRoyaleStormState, 'centerGx' | 'centerGy' | 'state' | 'phase' | 'currentRadiusTiles' | 'targetRadiusTiles'>,
  gx: number,
  gy: number,
  marginTiles = 0.7
): boolean {
  if (storm.phase === 0 && storm.state === 'waiting') {
    return false;
  }
  const safeR = getBotStormSafeRadius(storm, marginTiles);
  return Math.hypot(gx - storm.centerGx, gy - storm.centerGy) > safeR;
}

export function getStormEscapeDirection(
  storm: Pick<BattleRoyaleStormState, 'centerGx' | 'centerGy'>,
  gx: number,
  gy: number,
  canStepTo: (nx: number, ny: number) => boolean
): Direction | null {
  const candidates: Array<{ dir: Direction; dx: number; dy: number }> = [
    { dir: 'right', dx: 1, dy: 0 },
    { dir: 'left', dx: -1, dy: 0 },
    { dir: 'down', dx: 0, dy: 1 },
    { dir: 'up', dx: 0, dy: -1 },
  ];
  const curDist = Math.hypot(gx - storm.centerGx, gy - storm.centerGy);
  let bestDir: Direction | null = null;
  let bestDist = curDist;

  for (const c of candidates) {
    const nx = gx + c.dx;
    const ny = gy + c.dy;
    if (!canStepTo(nx, ny)) continue;
    const d = Math.hypot(nx - storm.centerGx, ny - storm.centerGy);
    if (d < bestDist) {
      bestDist = d;
      bestDir = c.dir;
    }
  }
  return bestDir;
}

/**
 * Generates 8 evenly spaced symmetric spawn points around the perimeter ring
 * of a compact Battle Royale arena.
 */
export function getBattleRoyaleSpawnPoints(width: number, height: number): GridPoint[] {
  const midX = Math.floor(width / 2);
  const midY = Math.floor(height / 2);
  const left = 1;
  const right = Math.max(2, width - 2);
  const top = 1;
  const bottom = Math.max(2, height - 2);

  return [
    { x: left, y: top },
    { x: midX, y: top },
    { x: right, y: top },
    { x: right, y: midY },
    { x: right, y: bottom },
    { x: midX, y: bottom },
    { x: left, y: bottom },
    { x: left, y: midY },
  ];
}

export function carveBattleRoyaleSpawns(
  tiles: TileType[][],
  spawnPoints: readonly GridPoint[],
  voidMask?: readonly (readonly boolean[])[],
  blockedKeys?: ReadonlySet<string>
): void {
  const h = tiles.length;
  const w = tiles[0]?.length ?? 0;
  for (const sp of spawnPoints) {
    if (
      sp.x > 0 &&
      sp.y > 0 &&
      sp.x < w - 1 &&
      sp.y < h - 1 &&
      !voidMask?.[sp.y]?.[sp.x] &&
      !blockedKeys?.has(`${sp.x},${sp.y}`) &&
      tiles[sp.y][sp.x] === TileType.BLOCK
    ) {
      tiles[sp.y][sp.x] = TileType.EMPTY;
    }
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (Math.abs(dx) + Math.abs(dy) !== 1) continue;
        const nx = sp.x + dx;
        const ny = sp.y + dy;
        if (
          nx > 0 &&
          ny > 0 &&
          nx < w - 1 &&
          ny < h - 1 &&
          !voidMask?.[ny]?.[nx] &&
          !blockedKeys?.has(`${nx},${ny}`)
        ) {
          if (tiles[ny][nx] === TileType.BLOCK) {
            tiles[ny][nx] = TileType.EMPTY;
          }
        }
      }
    }
  }
}

/**
 * Resolves `count` (default 8) distinct, walkable, non-void, non-hazard spawn points
 * across classic and large arenas. Preserves valid existing spawns (e.g. players 1-4),
 * tries perimeter midpoints for players 5-8, and fills any remaining slots with
 * deterministic farthest-point sampling so all 8 players are well spaced.
 */
export function resolveBattleRoyaleSpawnPoints(params: {
  tiles: readonly (readonly TileType[])[];
  voidMask?: readonly (readonly boolean[])[];
  blockedKeys?: ReadonlySet<string>;
  existingSpawns?: readonly GridPoint[];
  count?: number;
  canCrossEdge?: (fromX: number, fromY: number, dir: Direction) => boolean;
}): GridPoint[] {
  const { tiles, voidMask, blockedKeys, existingSpawns = [], canCrossEdge } = params;
  const count = Math.max(1, Math.floor(params.count ?? BR_TOTAL_PLAYERS));
  const h = tiles.length;
  const w = tiles[0]?.length ?? 0;
  if (w === 0 || h === 0) return getBattleRoyaleSpawnPoints(15, 13).slice(0, count);

  const keyOf = (x: number, y: number): string => `${x},${y}`;
  const isWalkable = (x: number, y: number): boolean =>
    x > 0 &&
    y > 0 &&
    x < w - 1 &&
    y < h - 1 &&
    !voidMask?.[y]?.[x] &&
    !blockedKeys?.has(keyOf(x, y)) &&
    tiles[y]?.[x] === TileType.EMPTY;

  const isSpawnableFloor = (x: number, y: number): boolean =>
    x > 0 &&
    y > 0 &&
    x < w - 1 &&
    y < h - 1 &&
    !voidMask?.[y]?.[x] &&
    !blockedKeys?.has(keyOf(x, y)) &&
    tiles[y]?.[x] !== TileType.WALL;

  const cardinalDirs: ReadonlyArray<{ dir: Direction; dx: number; dy: number }> = [
    { dir: 'right', dx: 1, dy: 0 },
    { dir: 'left', dx: -1, dy: 0 },
    { dir: 'down', dx: 0, dy: 1 },
    { dir: 'up', dx: 0, dy: -1 },
  ];

  const countOpenExits = (x: number, y: number): number => {
    let exits = 0;
    for (const c of cardinalDirs) {
      const nx = x + c.dx;
      const ny = y + c.dy;
      if (!isSpawnableFloor(nx, ny)) continue;
      if (canCrossEdge && !canCrossEdge(x, y, c.dir)) continue;
      exits += 1;
    }
    return exits;
  };

  const chosen: GridPoint[] = [];
  const used = new Set<string>();
  const tryAdd = (pt: GridPoint, requireEmpty = true): boolean => {
    const k = keyOf(pt.x, pt.y);
    if (used.has(k)) return false;
    if (requireEmpty ? !isWalkable(pt.x, pt.y) : !isSpawnableFloor(pt.x, pt.y)) return false;
    if (countOpenExits(pt.x, pt.y) < 1) return false;
    used.add(k);
    chosen.push({ x: pt.x, y: pt.y });
    return true;
  };

  // 1. Keep valid existing spawns first (typically the 4 corners / wing starts)
  for (const sp of existingSpawns) {
    if (chosen.length >= count) break;
    tryAdd(sp, true);
  }

  // 2. Try the 8 symmetric perimeter points (adds mid-edge spots for players 5-8)
  const perimeter = getBattleRoyaleSpawnPoints(w, h);
  for (const sp of perimeter) {
    if (chosen.length >= count) break;
    tryAdd(sp, true);
  }

  // 3. Farthest-point sampling across all walkable empty tiles for well-spaced spawns
  if (chosen.length < count) {
    const candidates: GridPoint[] = [];
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        if (!isWalkable(x, y) || used.has(keyOf(x, y))) continue;
        if (countOpenExits(x, y) >= 1) {
          candidates.push({ x, y });
        }
      }
    }

    while (chosen.length < count && candidates.length > 0) {
      let bestIdx = -1;
      let bestScore = -Infinity;
      for (let i = 0; i < candidates.length; i++) {
        const c = candidates[i];
        if (used.has(keyOf(c.x, c.y))) continue;
        let minDistSq = Infinity;
        for (const ex of chosen) {
          const d = (c.x - ex.x) * (c.x - ex.x) + (c.y - ex.y) * (c.y - ex.y);
          if (d < minDistSq) minDistSq = d;
        }
        if (chosen.length === 0) {
          minDistSq = (c.x - w / 2) * (c.x - w / 2) + (c.y - h / 2) * (c.y - h / 2);
        }
        const exitBonus = countOpenExits(c.x, c.y) >= 2 ? 0.5 : 0;
        const score = minDistSq + exitBonus;
        if (score > bestScore) {
          bestScore = score;
          bestIdx = i;
        }
      }
      if (bestIdx < 0) break;
      const picked = candidates[bestIdx];
      used.add(keyOf(picked.x, picked.y));
      chosen.push(picked);
    }
  }

  // 4. Extreme fallback: allow carving destructible BLOCK cells if the map had fewer than `count` open cells
  if (chosen.length < count) {
    for (const sp of perimeter) {
      if (chosen.length >= count) break;
      tryAdd(sp, false);
    }
    for (let y = 1; y < h - 1 && chosen.length < count; y++) {
      for (let x = 1; x < w - 1 && chosen.length < count; x++) {
        tryAdd({ x, y }, false);
      }
    }
  }

  return chosen;
}

export function pickSafeArenaTile(params: {
  tiles: TileType[][];
  storm: BattleRoyaleStormState;
  avoidKeys?: ReadonlySet<string>;
  voidMask?: readonly (readonly boolean[])[];
  preferCenterBias?: number; // 0..1
  rng?: () => number;
}): GridPoint | null {
  const { tiles, storm, avoidKeys, voidMask, preferCenterBias = 0.65, rng = Math.random } = params;
  const h = tiles.length;
  const w = tiles[0]?.length ?? 0;
  const maxR = Math.max(2.2, storm.currentRadiusTiles * preferCenterBias);
  const candidates: GridPoint[] = [];

  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      if (tiles[y][x] !== TileType.EMPTY) continue;
      if (voidMask?.[y]?.[x]) continue;
      if (avoidKeys?.has(`${x},${y}`)) continue;
      const dist = Math.hypot(x - storm.centerGx, y - storm.centerGy);
      if (dist <= maxR) {
        candidates.push({ x, y });
      }
    }
  }

  if (candidates.length === 0) {
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        if (tiles[y][x] === TileType.EMPTY && !voidMask?.[y]?.[x] && !avoidKeys?.has(`${x},${y}`)) {
          candidates.push({ x, y });
        }
      }
    }
  }
  if (candidates.length === 0) return null;
  const idx = Math.floor(Math.max(0, Math.min(0.9999, rng())) * candidates.length);
  return candidates[idx];
}

export const BR_DENSE_FOG_DURATION_MS = 14_000;
export const BR_BOT_STEALTH_DETECT_DIST = 1;
export const BR_BOT_RUSTLE_DETECT_DIST = 5;
export const BR_BOT_DEFAULT_VISION_TILES = 10;
export const BR_BOT_FOG_VISION_TILES = 4.2;

export const BR_EVENT_ROTATION: readonly BrEventKind[] = [
  'meteor_shower',
  'golden_chest',
  'dense_fog',
  'supply_rain',
  'bomb_frenzy',
] as const;

export function getBrEventMeta(kind: BrEventKind): {
  label: string;
  detail: string;
  durationMs: number;
  color: string;
} {
  switch (kind) {
    case 'meteor_shower':
      return {
        label: 'LLUVIA DE METEORITOS',
        detail: '¡Esquivá las marcas rojas en la arena!',
        durationMs: BR_METEOR_EVENT_DURATION_MS,
        color: '#fb923c',
      };
    case 'golden_chest':
      return {
        label: 'COFRE DORADO',
        detail: '¡Abrilo primero para escudo y bombas épicas!',
        durationMs: 22_000,
        color: '#fbbf24',
      };
    case 'bomb_frenzy':
      return {
        label: 'FURIA EXPLOSIVA',
        detail: '+Velocidad, +Bombas y +Alcance para todos',
        durationMs: BR_FRENZY_DURATION_MS,
        color: '#e879f9',
      };
    case 'dense_fog':
      return {
        label: 'NIEBLA TÁCTICA',
        detail: 'Visión reducida: ¡aprovechá los arbustos!',
        durationMs: BR_DENSE_FOG_DURATION_MS,
        color: '#67e8f9',
      };
    case 'supply_rain':
      return {
        label: 'LLUVIA DE CAJAS',
        detail: '¡Múltiples suministros caen en salas seguras!',
        durationMs: 12_000,
        color: '#34d399',
      };
  }
}

export function buildSupplyDropRewards(
  kind: 'airdrop' | 'golden_chest' | 'tactical_crate',
  rng: () => number = Math.random
): { powerups: PowerupId[]; bonusBombVariant: BombVariantId; bonusAmmo: number; grantsShield: boolean } {
  const specials: BombVariantId[] = ['pierce', 'cryo', 'cluster', 'remote'];
  const pickedVariant = specials[Math.floor(Math.max(0, Math.min(0.9999, rng())) * specials.length)];

  if (kind === 'golden_chest') {
    return {
      powerups: ['FIRE_UP', 'BOMB_UP', 'SPEED_UP', 'SHIELD_UP'],
      bonusBombVariant: pickedVariant,
      bonusAmmo: 3,
      grantsShield: true,
    };
  }

  if (kind === 'tactical_crate') {
    const tacticalSpecials: BombVariantId[] = ['cryo', 'remote', 'pierce'];
    const tVariant = tacticalSpecials[Math.floor(Math.max(0, Math.min(0.9999, rng())) * tacticalSpecials.length)];
    return {
      powerups: ['VISION_UP', 'SPEED_UP'],
      bonusBombVariant: tVariant,
      bonusAmmo: 2,
      grantsShield: rng() < 0.45,
    };
  }

  const pool: PowerupId[] = [
    'BOMB_UP',
    'FIRE_UP',
    'SPEED_UP',
    'VISION_UP',
    'SHIELD_UP',
  ];
  const p1 = pool[Math.floor(Math.max(0, Math.min(0.9999, rng())) * pool.length)];
  const p2 = pool[Math.floor(Math.max(0, Math.min(0.9999, rng())) * pool.length)];
  return {
    powerups: p1 === p2 ? [p1, 'FIRE_UP'] : [p1, p2],
    bonusBombVariant: pickedVariant,
    bonusAmmo: 2,
    grantsShield: false,
  };
}

export interface SafeZoneCompassInfo {
  angleDeg: number;
  distanceTiles: number;
  insideSafe: boolean;
  nearEdge: boolean;
}

/**
 * Computes a fair compass reading pointing strictly toward the safe zone center
 * without revealing rooms, rivals, or drops.
 */
export function computeSafeZoneCompass(
  storm: BattleRoyaleStormState,
  worldPxX: number,
  worldPxY: number
): SafeZoneCompassInfo {
  const gx = worldPxX / TILE_SIZE - 0.5;
  const gy = worldPxY / TILE_SIZE - 0.5;
  const dx = storm.centerGx - gx;
  const dy = storm.centerGy - gy;
  const distToCenter = Math.hypot(dx, dy);
  const insideSafe = distToCenter <= storm.currentRadiusTiles;
  const nearEdge = insideSafe && storm.currentRadiusTiles - distToCenter <= 2.6;
  const angleDeg = distToCenter < 0.25 ? 0 : Math.round((Math.atan2(dy, dx) * 180) / Math.PI);
  const distanceTiles = insideSafe
    ? Math.max(0, Math.round(distToCenter))
    : Math.max(1, Math.ceil(distToCenter - storm.currentRadiusTiles));
  return { angleDeg, distanceTiles, insideSafe, nearEdge };
}

/**
 * Real bush stealth rule for Battle Royale bots:
 * - Unconcealed targets are spotted within botVisionRadiusTiles (shrinks in dense_fog).
 * - Still targets inside an intact bush stay invisible unless the bot bumps right beside them (<= 1 tile).
 * - Moving/rustling targets inside a bush betray themselves at close-mid range (<= 5 tiles).
 */
export function isBotSpottedInStealthBush(params: {
  observerGx: number;
  observerGy: number;
  targetGx: number;
  targetGy: number;
  targetInBush: boolean;
  targetRustling: boolean;
  botVisionRadiusTiles?: number;
}): boolean {
  const {
    observerGx,
    observerGy,
    targetGx,
    targetGy,
    targetInBush,
    targetRustling,
    botVisionRadiusTiles = BR_BOT_DEFAULT_VISION_TILES,
  } = params;
  const manhattan = Math.abs(targetGx - observerGx) + Math.abs(targetGy - observerGy);
  const euclid = Math.hypot(targetGx - observerGx, targetGy - observerGy);
  if (!targetInBush) {
    return euclid <= botVisionRadiusTiles;
  }
  if (targetRustling) {
    return manhattan <= Math.min(BR_BOT_RUSTLE_DETECT_DIST, Math.ceil(botVisionRadiusTiles));
  }
  return manhattan <= BR_BOT_STEALTH_DETECT_DIST;
}

/**
 * Returns perpendicular flanking tiles around a visible hostile so Battle Royale
 * bots attack around corners & through bush cover instead of rushing straight down a lane.
 */
export function pickBotFlankTiles(params: {
  botGx: number;
  botGy: number;
  hostileGx: number;
  hostileGy: number;
  isWalkable: (gx: number, gy: number) => boolean;
  isBushAt?: (gx: number, gy: number) => boolean;
}): GridPoint[] {
  const { botGx, botGy, hostileGx, hostileGy, isWalkable, isBushAt } = params;
  const dx = hostileGx - botGx;
  const dy = hostileGy - botGy;
  const out: Array<{ pt: GridPoint; score: number }> = [];

  const offsets = [
    { x: hostileGx + 2, y: hostileGy + 1 },
    { x: hostileGx + 2, y: hostileGy - 1 },
    { x: hostileGx - 2, y: hostileGy + 1 },
    { x: hostileGx - 2, y: hostileGy - 1 },
    { x: hostileGx + 1, y: hostileGy + 2 },
    { x: hostileGx - 1, y: hostileGy + 2 },
    { x: hostileGx + 1, y: hostileGy - 2 },
    { x: hostileGx - 1, y: hostileGy - 2 },
  ];
  for (const pt of offsets) {
    if (!isWalkable(pt.x, pt.y)) continue;
    // Prefer perpendicular flanking offsets (not aligned straight with the bot)
    const alignedPenalty =
      (Math.abs(dx) >= Math.abs(dy) && pt.y === botGy) ||
      (Math.abs(dy) > Math.abs(dx) && pt.x === botGx)
        ? 4
        : 0;
    const distFromBot = Math.abs(pt.x - botGx) + Math.abs(pt.y - botGy);
    const bushBonus = isBushAt?.(pt.x, pt.y) ? -2.5 : 0;
    out.push({ pt, score: distFromBot + alignedPenalty + bushBonus });
  }
  out.sort((a, b) => a.score - b.score);
  return out.slice(0, 2).map((o) => o.pt);
}

/**
 * Picks a nearby intact stealth bush tile inside the safe zone so tactical bots can duck in & ambush.
 */
export function pickNearbyAmbushBushTile(params: {
  botGx: number;
  botGy: number;
  radius?: number;
  isWalkable: (gx: number, gy: number) => boolean;
  isBushAt: (gx: number, gy: number) => boolean;
  preferNear?: GridPoint | null;
}): GridPoint | null {
  const { botGx, botGy, radius = 4, isWalkable, isBushAt, preferNear } = params;
  let best: GridPoint | null = null;
  let bestScore = Infinity;
  for (let dy = -radius; dy <= radius; dy++) {
    for (let dx = -radius; dx <= radius; dx++) {
      const dist = Math.abs(dx) + Math.abs(dy);
      if (dist === 0 || dist > radius) continue;
      const nx = botGx + dx;
      const ny = botGy + dy;
      if (!isWalkable(nx, ny) || !isBushAt(nx, ny)) continue;
      const nearBonus = preferNear
        ? Math.abs(nx - preferNear.x) + Math.abs(ny - preferNear.y) * 0.45
        : 0;
      const score = dist + nearBonus * 0.35;
      if (score < bestScore) {
        bestScore = score;
        best = { x: nx, y: ny };
      }
    }
  }
  return best;
}

export function buildEliminationLoot(
  victim: Pick<PlayerState, 'maxBombs' | 'bombRange' | 'speed' | 'capabilities' | 'bombStock'>,
  rng: () => number = Math.random
): PowerupId[] {
  const drops: PowerupId[] = [];
  if (victim.maxBombs > 1) drops.push('BOMB_UP');
  if (victim.bombRange > 1) drops.push('FIRE_UP');
  if (victim.speed > 3.1) drops.push('SPEED_UP');
  if (victim.bombStock) {
    if (victim.bombStock.pierce > 0) drops.push('BOMB_PACK_PIERCE');
    else if (victim.bombStock.cryo > 0) drops.push('BOMB_PACK_CRYO');
    else if (victim.bombStock.cluster > 0) drops.push('BOMB_PACK_CLUSTER');
    else if (victim.bombStock.remote > 0) drops.push('BOMB_PACK_REMOTE');
  }
  if (drops.length === 0) {
    drops.push(rng() < 0.5 ? 'BOMB_UP' : 'FIRE_UP');
  }
  // Cap dropped items per KO so the tile ring stays clean and readable
  return drops.slice(0, 3);
}

export function pushKillFeedEntry(
  feed: BrKillFeedItem[],
  nextId: number,
  entry: Omit<BrKillFeedItem, 'id' | 'remainingMs'>
): number {
  feed.unshift({
    id: nextId,
    ...entry,
    remainingMs: BR_KILL_FEED_TTL_MS,
  });
  if (feed.length > BR_KILL_FEED_MAX) {
    feed.length = BR_KILL_FEED_MAX;
  }
  return nextId + 1;
}

export function stepKillFeed(feed: BrKillFeedItem[], dtMs: number): void {
  if (dtMs <= 0) return;
  for (let i = feed.length - 1; i >= 0; i--) {
    feed[i].remainingMs -= dtMs;
    if (feed[i].remainingMs <= 0) {
      feed.splice(i, 1);
    }
  }
}

export function toKillFeedSnapshot(feed: readonly BrKillFeedItem[]): BrKillFeedSnapshot[] {
  return feed.map((item) => ({
    id: item.id,
    attacker: item.attacker,
    victim: item.victim,
    cause: item.cause,
    remainingMs: Math.round(item.remainingMs),
    isLocalVictim: item.isLocalVictim,
    isLocalAttacker: item.isLocalAttacker,
  }));
}

export function computeBattleRoyaleStandings(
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
      | 'isDead'
      | 'eliminationOrder'
      | 'eliminatedAtMs'
    >
  >,
  matchElapsedMs: number
): MatchStanding[] {
  const sorted = [...players].sort((a, b) => {
    const aAlive = !a.isDead;
    const bAlive = !b.isDead;
    if (aAlive !== bAlive) return aAlive ? -1 : 1;

    // Higher eliminationOrder means survived longer
    const aElim = a.eliminationOrder ?? 0;
    const bElim = b.eliminationOrder ?? 0;
    if (aElim !== bElim) return bElim - aElim;

    const killDiff = (b.kills ?? 0) - (a.kills ?? 0);
    if (killDiff !== 0) return killDiff;
    return (b.score ?? 0) - (a.score ?? 0);
  });

  return sorted.map((p, idx) => ({
    id: p.id ?? `p${idx + 1}`,
    name: p.name ?? `Bomber ${idx + 1}`,
    characterId: (p.characterId ?? 'classic') as CharacterId,
    skinId: (p.skinId ?? 'original') as CharacterSkinId,
    team: p.team ?? 'none',
    score: Math.round(p.score ?? 0),
    kills: p.kills ?? 0,
    deaths: p.deaths ?? 0,
    rank: idx + 1,
    survivedMs: Math.round(p.isDead ? (p.eliminatedAtMs ?? matchElapsedMs) : matchElapsedMs),
    eliminated: Boolean(p.isDead),
  }));
}

export function resolveBattleRoyaleWinner(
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
      | 'isDead'
      | 'eliminationOrder'
      | 'eliminatedAtMs'
    >
  >,
  localPlayerId: string,
  matchElapsedMs: number
): { victory: boolean; causeLabel: string; bannerLabel: string; winnerId: string | null } {
  const standings = computeBattleRoyaleStandings(players, matchElapsedMs);
  const alive = players.filter((p) => !p.isDead);
  if (alive.length === 1) {
    const w = alive[0];
    const name = w.name ?? 'Bomber';
    return {
      victory: w.id === localPlayerId,
      causeLabel: `¡Último en pie: ${name}!`,
      bannerLabel: `¡VICTORIA ROYALE: ${name.toUpperCase()}!`,
      winnerId: w.id ?? null,
    };
  }
  const top = standings[0];
  if (alive.length === 0 && top) {
    return {
      victory: false,
      causeLabel: 'Doble eliminación final',
      bannerLabel: 'EMPATE EN LA TORMENTA',
      winnerId: null,
    };
  }
  return {
    victory: Boolean(top && top.id === localPlayerId),
    causeLabel: top ? `Ganador: ${top.name}` : 'Partida finalizada',
    bannerLabel: top ? `¡VICTORIA ROYALE: ${top.name.toUpperCase()}!` : 'PARTIDA FINALIZADA',
    winnerId: top?.id ?? null,
  };
}

export function getNextSpectatorTargetId(
  players: ReadonlyArray<Pick<PlayerState, 'id' | 'isDead'>>,
  currentTargetId: string | null,
  step: 1 | -1
): string | null {
  const alive = players.filter((p) => !p.isDead);
  if (alive.length === 0) return null;
  if (!currentTargetId) return alive[0].id ?? null;
  const idx = alive.findIndex((p) => p.id === currentTargetId);
  if (idx < 0) return alive[0].id ?? null;
  const nextIdx = (idx + step + alive.length) % alive.length;
  return alive[nextIdx].id ?? null;
}

export const BR_BOT_CALLSIGNS: readonly string[] = [
  'Kobra',
  'Vex',
  'Nova',
  'Sombra',
  'Rexo',
  'Boreal',
  'Chispa',
] as const;

export const BR_SKIN_POOL: readonly CharacterSkinId[] = [
  'solar',
  'neon',
  'shadow',
  'emerald',
  'original',
] as const;
