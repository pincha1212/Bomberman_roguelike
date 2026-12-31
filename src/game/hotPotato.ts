import { BombEntity, Direction, MatchStanding, PlayerState, TILE_SIZE, TileType } from './types';

const DIR_VECTOR: Record<Direction, { dx: number; dy: number }> = {
  up: { dx: 0, dy: -1 },
  down: { dx: 0, dy: 1 },
  left: { dx: -1, dy: 0 },
  right: { dx: 1, dy: 0 },
};

export const HOT_POTATO_MAP_WIDTH = 19;
export const HOT_POTATO_MAP_HEIGHT = 15;
export const HOT_POTATO_STARTING_LIVES = 1;
export const HOT_POTATO_THROW_TILES = 4;
export const HOT_POTATO_BLAST_RANGE_TILES = 2;
export const HOT_POTATO_DEFAULT_FUSE_SEC = 22;
export const HOT_POTATO_HIT_RADIUS_PX = 28;
export const HOT_POTATO_RECOVER_RADIUS_PX = 30;
export const HOT_POTATO_LOCKOUT_MS = 240;
export const HOT_POTATO_RECOVER_COOLDOWN_MS = 220;
export const HOT_POTATO_ROUND_BREAK_MS = 1750;
export const HOT_POTATO_BASE_SPEED = 2.95;
export const HOT_POTATO_CARRIER_SPEED = 3.22;

export const HOT_POTATO_LIVES_OPTIONS = [1] as const;
export const HOT_POTATO_FUSE_OPTIONS = [12, 16, 22, 26, 30] as const;
export const HOT_POTATO_BLAST_RANGE_OPTIONS = [1, 2, 3, 4] as const;

export type HotPotatoConcreteMapId =
  | 'classic'
  | 'courtyard'
  | 'crossroads'
  | 'fortress'
  | 'chambers';
export type HotPotatoMapId = 'auto' | HotPotatoConcreteMapId;

export interface HotPotatoMapOption {
  id: HotPotatoMapId;
  label: string;
  desc: string;
}

export const HOT_POTATO_CONCRETE_MAPS: readonly HotPotatoConcreteMapId[] = [
  'classic',
  'courtyard',
  'crossroads',
  'fortress',
  'chambers',
] as const;

export const HOT_POTATO_MAP_OPTIONS: readonly HotPotatoMapOption[] = [
  { id: 'auto', label: 'Auto', desc: 'Alterna automáticamente entre los 5 mapas de arena.' },
  { id: 'classic', label: 'Clásico', desc: 'Cuadrícula tradicional de pilares alternados y pasillos de 1 casilla.' },
  { id: 'courtyard', label: 'Patio', desc: 'Centro abierto rodeado de pilares para persecuciones rápidas y cruces largos.' },
  { id: 'crossroads', label: 'Cruces', desc: 'Avenidas centrales amplias con muros de cobertura en las cuatro esquinas internas.' },
  { id: 'fortress', label: 'Fortaleza', desc: 'Anillo interior de piedra con cuatro accesos cardinales y pasillos externos.' },
  { id: 'chambers', label: 'Cámaras', desc: 'Tres salas conectadas por pasos estrechos ideales para acorralar rivales.' },
] as const;

export interface HotPotatoConfig {
  lives: number;
  fuseSec: number;
  blastRange: number;
  mapId: HotPotatoMapId;
}

export const DEFAULT_HOT_POTATO_CONFIG: HotPotatoConfig = {
  lives: HOT_POTATO_STARTING_LIVES,
  fuseSec: HOT_POTATO_DEFAULT_FUSE_SEC,
  blastRange: HOT_POTATO_BLAST_RANGE_TILES,
  mapId: 'auto',
};

const STORAGE_HOT_POTATO_CONFIG = 'bomberman_hot_potato_config_v3';

export function normalizeHotPotatoConfig(
  raw?: Partial<HotPotatoConfig> | null
): HotPotatoConfig {
  const rawFuse = Number(raw?.fuseSec);
  const rawRange = Number(raw?.blastRange);
  const rawMap = raw?.mapId;
  const validMap =
    rawMap && HOT_POTATO_MAP_OPTIONS.some((opt) => opt.id === rawMap)
      ? rawMap
      : DEFAULT_HOT_POTATO_CONFIG.mapId;

  return {
    lives: HOT_POTATO_STARTING_LIVES,
    fuseSec: Number.isFinite(rawFuse)
      ? Math.max(5, Math.min(30, Math.round(rawFuse)))
      : DEFAULT_HOT_POTATO_CONFIG.fuseSec,
    blastRange: Number.isFinite(rawRange)
      ? Math.max(1, Math.min(5, Math.round(rawRange)))
      : DEFAULT_HOT_POTATO_CONFIG.blastRange,
    mapId: validMap,
  };
}

export function loadSavedHotPotatoConfig(): HotPotatoConfig {
  try {
    const raw = localStorage.getItem(STORAGE_HOT_POTATO_CONFIG);
    if (!raw) return { ...DEFAULT_HOT_POTATO_CONFIG };
    const parsed = JSON.parse(raw) as Partial<HotPotatoConfig>;
    return normalizeHotPotatoConfig(parsed);
  } catch {
    return { ...DEFAULT_HOT_POTATO_CONFIG };
  }
}

export function saveHotPotatoConfig(cfg: HotPotatoConfig): void {
  try {
    const normalized = normalizeHotPotatoConfig(cfg);
    localStorage.setItem(STORAGE_HOT_POTATO_CONFIG, JSON.stringify(normalized));
  } catch {
    // Ignore storage quota/privacy errors gracefully
  }
}

export function getHotPotatoMapDef(mapId: HotPotatoMapId): HotPotatoMapOption {
  return HOT_POTATO_MAP_OPTIONS.find((m) => m.id === mapId) ?? HOT_POTATO_MAP_OPTIONS[0];
}

function hashSeed(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h >>> 0);
}

export function resolveHotPotatoMapId(
  mapId: HotPotatoMapId,
  seed: string
): HotPotatoConcreteMapId {
  if (mapId !== 'auto') return mapId;
  const idx = hashSeed(seed || 'hotpotato') % HOT_POTATO_CONCRETE_MAPS.length;
  return HOT_POTATO_CONCRETE_MAPS[idx] ?? 'classic';
}

export type HotPotatoPhase = 'playing' | 'round_break' | 'gameover';
export type HotPotatoBombStatus = 'carried' | 'thrown' | 'dropped';

export interface HotPotatoMatchState {
  round: number;
  phase: HotPotatoPhase;
  roundBreakMs: number;
  bombStatus: HotPotatoBombStatus;
  ownerId: string;
  lastThrowerId: string | null;
  fuseMs: number;
  fuseTotalMs: number;
  blastRange: number;
  mapId: HotPotatoConcreteMapId;
  throwLockoutMs: number;
  recoverCooldownMs: number;
  bombId: string | null;
  droppedGx: number;
  droppedGy: number;
  droppedPx: number;
  droppedPy: number;
  lastBlastOwnerId: string | null;
  lastBlastOwnerName: string | null;
  lastBlastEliminated: boolean;
  totalPasses: number;
  totalMisses: number;
  totalRecoveries: number;
}

export interface HotPotatoArenaData {
  width: number;
  height: number;
  tiles: TileType[][];
  spawnPoints: Array<{ x: number; y: number }>;
  mapId: HotPotatoConcreteMapId;
}

/**
 * Returns the constant round fuse in milliseconds from the configured duration.
 * Rounds NEVER shrink the fuse so difficulty stays fair and predictable.
 */
export function getHotPotatoRoundFuseMs(
  _round: number,
  fuseSec: number = HOT_POTATO_DEFAULT_FUSE_SEC
): number {
  const safeSec = Number.isFinite(fuseSec)
    ? Math.max(5, Math.min(30, Math.round(fuseSec)))
    : HOT_POTATO_DEFAULT_FUSE_SEC;
  return safeSec * 1000;
}

export function createInitialHotPotatoState(
  firstOwnerId: string,
  round = 1,
  config?: Partial<HotPotatoConfig> & { resolvedMapId?: HotPotatoConcreteMapId }
): HotPotatoMatchState {
  const normalized = normalizeHotPotatoConfig(config);
  const fuseTotalMs = getHotPotatoRoundFuseMs(round, normalized.fuseSec);
  const concreteMap =
    config?.resolvedMapId ??
    (normalized.mapId === 'auto' ? 'classic' : normalized.mapId);
  return {
    round,
    phase: 'playing',
    roundBreakMs: 0,
    bombStatus: 'carried',
    ownerId: firstOwnerId,
    lastThrowerId: null,
    fuseMs: fuseTotalMs,
    fuseTotalMs,
    blastRange: normalized.blastRange,
    mapId: concreteMap,
    throwLockoutMs: HOT_POTATO_LOCKOUT_MS,
    recoverCooldownMs: 0,
    bombId: null,
    droppedGx: Math.floor(HOT_POTATO_MAP_WIDTH / 2),
    droppedGy: Math.floor(HOT_POTATO_MAP_HEIGHT / 2),
    droppedPx: (Math.floor(HOT_POTATO_MAP_WIDTH / 2) + 0.5) * TILE_SIZE,
    droppedPy: (Math.floor(HOT_POTATO_MAP_HEIGHT / 2) + 0.5) * TILE_SIZE,
    lastBlastOwnerId: null,
    lastBlastOwnerName: null,
    lastBlastEliminated: false,
    totalPasses: 0,
    totalMisses: 0,
    totalRecoveries: 0,
  };
}

/**
 * Ensures a Hot Potato bomb cleanly sheds any stale flight/bounce/conveyor state
 * when assigned to a carrier (new round, transfer, or self-recovery).
 */
export function resetHotPotatoBombForCarriedState(
  bomb: BombEntity,
  owner: PlayerState,
  fuseMs: number,
  fuseTotalMs: number
): void {
  const ownerId = owner.id ?? 'p1';
  const px = owner.x + owner.width / 2;
  const py = owner.y + owner.height / 2;
  bomb.owner = 'player';
  bomb.ownerPlayerId = ownerId;
  bomb.ownerTeam = 'none';
  bomb.state = 'CARRIED';
  bomb.px = px;
  bomb.py = py;
  bomb.gx = Math.floor(px / TILE_SIZE);
  bomb.gy = Math.floor(py / TILE_SIZE);
  bomb.vx = 0;
  bomb.vy = 0;
  bomb.timerMs = fuseMs;
  bomb.fuseTotalMs = fuseTotalMs;
  bomb.passThroughOwners = [];
  bomb.startPx = undefined;
  bomb.startPy = undefined;
  bomb.targetGx = undefined;
  bomb.targetGy = undefined;
  bomb.throwDir = undefined;
  bomb.arcProgress = undefined;
  bomb.arcDurationMs = undefined;
  bomb.maxArcHeight = undefined;
  bomb.bounceTimerMs = 0;
  bomb.bounceDurationMs = undefined;
  bomb.conveyorCarryDir = null;
}

/**
 * Builds one of 5 classic Bomberman-proportioned 19x15 obstacle arenas
 * with zero destructible blocks and 4 guaranteed open, fully connected corner spawns.
 */
export function buildHotPotatoArena(
  seed: string,
  mapId: HotPotatoMapId = 'classic'
): HotPotatoArenaData {
  const width = HOT_POTATO_MAP_WIDTH;
  const height = HOT_POTATO_MAP_HEIGHT;
  const resolvedMap = resolveHotPotatoMapId(mapId, seed);
  const tiles: TileType[][] = Array.from({ length: height }, (_, y) =>
    Array.from({ length: width }, (_, x) =>
      x === 0 || y === 0 || x === width - 1 || y === height - 1
        ? TileType.WALL
        : TileType.EMPTY
    )
  );

  const setWall = (x: number, y: number) => {
    if (x > 0 && y > 0 && x < width - 1 && y < height - 1) {
      tiles[y][x] = TileType.WALL;
    }
  };

  if (resolvedMap === 'classic') {
    for (let y = 2; y < height - 1; y += 2) {
      for (let x = 2; x < width - 1; x += 2) {
        setWall(x, y);
      }
    }
  } else if (resolvedMap === 'courtyard') {
    // Classic perimeter pillars opening into a wider central dodge courtyard
    for (let y = 2; y < height - 1; y += 2) {
      for (let x = 2; x < width - 1; x += 2) {
        const inCenter = x >= 6 && x <= 12 && y >= 4 && y <= 10;
        if (!inCenter) setWall(x, y);
      }
    }
    // Four symmetrical inner bumper pillars around the courtyard corners
    setWall(7, 5);
    setWall(11, 5);
    setWall(7, 9);
    setWall(11, 9);
  } else if (resolvedMap === 'crossroads') {
    // Four classic pillar quadrants split by crisp horizontal & vertical avenues
    for (let y = 2; y < height - 1; y += 2) {
      for (let x = 2; x < width - 1; x += 2) {
        if (x === 8 || x === 10 || y === 6 || y === 8) continue;
        setWall(x, y);
      }
    }
    // L-shaped central cover corners framing the crossroads hub
    for (const [cx, cy] of [
      [7, 5],
      [11, 5],
      [7, 9],
      [11, 9],
    ] as const) {
      setWall(cx, cy);
    }
    setWall(6, 5);
    setWall(12, 5);
    setWall(6, 9);
    setWall(12, 9);
    setWall(9, 7);
  } else if (resolvedMap === 'fortress') {
    // Outer pillar ring for spawn safety
    for (let x = 2; x <= width - 3; x += 2) {
      setWall(x, 2);
      setWall(x, height - 3);
    }
    for (let y = 4; y <= height - 5; y += 2) {
      setWall(2, y);
      setWall(width - 3, y);
    }
    // Inner fortress walls with 4 cardinal gates (north/south/east/west)
    for (let x = 5; x <= 13; x++) {
      if (x === 9) continue;
      setWall(x, 4);
      setWall(x, 10);
    }
    for (let y = 5; y <= 9; y++) {
      if (y === 7) continue;
      setWall(5, y);
      setWall(13, y);
    }
    // Twin interior cover pillars inside the fortress
    setWall(7, 7);
    setWall(11, 7);
  } else if (resolvedMap === 'chambers') {
    // Two vertical chamber dividers with staggered top/mid/bottom doorways
    for (let y = 2; y <= height - 3; y++) {
      if (y === 3 || y === 7 || y === 11) continue;
      setWall(6, y);
      setWall(12, y);
    }
    // Outer chamber pillars
    for (const [x, y] of [
      [2, 2],
      [4, 2],
      [2, 6],
      [4, 6],
      [2, 8],
      [4, 8],
      [2, 12],
      [4, 12],
      [14, 2],
      [16, 2],
      [14, 6],
      [16, 6],
      [14, 8],
      [16, 8],
      [14, 12],
      [16, 12],
      // Center chamber cover pillars
      [8, 4],
      [10, 4],
      [9, 7],
      [8, 10],
      [10, 10],
    ] as const) {
      setWall(x, y);
    }
  }

  const spawnPoints = [
    { x: 1, y: 1 },
    { x: width - 2, y: 1 },
    { x: 1, y: height - 2 },
    { x: width - 2, y: height - 2 },
  ];

  // Guarantee all 4 corner spawns and their immediate exits remain walkable
  for (const sp of spawnPoints) {
    tiles[sp.y][sp.x] = TileType.EMPTY;
    const dx = sp.x === 1 ? 1 : -1;
    const dy = sp.y === 1 ? 1 : -1;
    tiles[sp.y][sp.x + dx] = TileType.EMPTY;
    tiles[sp.y + dy][sp.x] = TileType.EMPTY;
  }

  return { width, height, tiles, spawnPoints, mapId: resolvedMap };
}

export interface HotPotatoThrowTrajectory {
  pathTiles: Array<{ x: number; y: number }>;
  landingGx: number;
  landingGy: number;
  distanceTiles: number;
}

/**
 * Computes the straight cardinal throw path up to maxTiles (default 4),
 * stopping cleanly on the last walkable tile before any WALL.
 */
export function computeHotPotatoThrowTrajectory(
  tiles: TileType[][],
  originGx: number,
  originGy: number,
  dir: Direction,
  maxTiles = HOT_POTATO_THROW_TILES
): HotPotatoThrowTrajectory {
  const vec = DIR_VECTOR[dir];
  const pathTiles: Array<{ x: number; y: number }> = [];
  let lastGx = originGx;
  let lastGy = originGy;

  for (let step = 1; step <= maxTiles; step++) {
    const nx = originGx + vec.dx * step;
    const ny = originGy + vec.dy * step;
    const row = tiles[ny];
    if (!row || row[nx] !== TileType.EMPTY) break;
    pathTiles.push({ x: nx, y: ny });
    lastGx = nx;
    lastGy = ny;
  }

  return {
    pathTiles,
    landingGx: lastGx,
    landingGy: lastGy,
    distanceTiles: pathTiles.length,
  };
}

/**
 * Finds whether the flying Hot Potato directly strikes an alive rival.
 * Self-hits and dead/invulnerable targets are ignored.
 * No contact transfer happens outside of direct flight hits or landing blast range.
 */
export function findHotPotatoFlightHit(params: {
  bombPx: number;
  bombPy: number;
  ownerId: string;
  players: PlayerState[];
  hitRadiusPx?: number;
  landingTile?: { gx: number; gy: number } | null;
}): PlayerState | null {
  const radius = params.hitRadiusPx ?? HOT_POTATO_HIT_RADIUS_PX;
  let bestTarget: PlayerState | null = null;
  let bestDist = Number.POSITIVE_INFINITY;

  for (const p of params.players) {
    if (!p.id || p.id === params.ownerId) continue;
    if (p.isDead || p.isDowned || p.isInvincible || p.isJumping) continue;

    const cx = p.x + p.width / 2;
    const cy = p.y + p.height / 2;
    const dist = Math.hypot(cx - params.bombPx, cy - params.bombPy);

    const pgx = Math.floor(cx / TILE_SIZE);
    const pgy = Math.floor(cy / TILE_SIZE);
    const onLandingTile =
      Boolean(params.landingTile) &&
      pgx === params.landingTile!.gx &&
      pgy === params.landingTile!.gy;

    if (dist <= radius || onLandingTile) {
      if (dist < bestDist) {
        bestDist = dist;
        bestTarget = p;
      }
    }
  }

  return bestTarget;
}

/**
 * Computes the classic Bomberman `+` explosion cells extending up to `range`
 * tiles from (originGx, originGy), stopping cleanly at solid WALL tiles.
 */
export function computeHotPotatoBlastCells(
  tiles: TileType[][],
  originGx: number,
  originGy: number,
  range = HOT_POTATO_BLAST_RANGE_TILES
): Array<{ gx: number; gy: number; isCenter: boolean; dir?: Direction; isTip?: boolean }> {
  const safeRange = Math.max(0, Math.round(range));
  const cells: Array<{ gx: number; gy: number; isCenter: boolean; dir?: Direction; isTip?: boolean }> = [
    { gx: originGx, gy: originGy, isCenter: true },
  ];
  for (const dir of ['up', 'down', 'left', 'right'] as Direction[]) {
    const v = DIR_VECTOR[dir];
    for (let step = 1; step <= safeRange; step++) {
      const tx = originGx + v.dx * step;
      const ty = originGy + v.dy * step;
      if (tiles[ty]?.[tx] !== TileType.EMPTY) break;
      const nextWalkable =
        step < safeRange && tiles[ty + v.dy]?.[tx + v.dx] === TileType.EMPTY;
      cells.push({
        gx: tx,
        gy: ty,
        isCenter: false,
        dir,
        isTip: !nextWalkable,
      });
    }
  }
  return cells;
}

/**
 * Checks whether an alive rival is caught inside the Hot Potato's `+` explosion
 * range around (originGx, originGy). Stops cleanly at walls; ignores owner, dead,
 * downed, invincible, and jumping players.
 */
export function findHotPotatoBlastRangeHit(params: {
  tiles: TileType[][];
  originGx: number;
  originGy: number;
  ownerId: string;
  players: PlayerState[];
  range?: number;
}): { target: PlayerState; cells: Array<{ gx: number; gy: number; isCenter: boolean; dir?: Direction; isTip?: boolean }> } | null {
  const cells = computeHotPotatoBlastCells(
    params.tiles,
    params.originGx,
    params.originGy,
    params.range ?? HOT_POTATO_BLAST_RANGE_TILES
  );
  const cellSet = new Set(cells.map((c) => `${c.gx},${c.gy}`));
  const originPx = (params.originGx + 0.5) * TILE_SIZE;
  const originPy = (params.originGy + 0.5) * TILE_SIZE;

  let bestTarget: PlayerState | null = null;
  let bestDist = Number.POSITIVE_INFINITY;

  for (const p of params.players) {
    if (!p.id || p.id === params.ownerId) continue;
    if (p.isDead || p.isDowned || p.isInvincible || p.isJumping) continue;

    const cx = p.x + p.width / 2;
    const cy = p.y + p.height / 2;
    const pgx = Math.floor(cx / TILE_SIZE);
    const pgy = Math.floor(cy / TILE_SIZE);
    if (!cellSet.has(`${pgx},${pgy}`)) continue;

    const dist = Math.hypot(cx - originPx, cy - originPy);
    if (dist < bestDist) {
      bestDist = dist;
      bestTarget = p;
    }
  }

  return bestTarget ? { target: bestTarget, cells } : null;
}

/**
 * Only the current owner (thrower who missed) may pick up / grab a dropped Hot Potato.
 * Non-owners NEVER acquire the potato by walking over, grabbing, or touching it.
 * When `allowFacingTile` is enabled (manual GRAB action), matches Bomberman's real
 * adjacent-tile grab rule (`same tile` OR `1 tile directly in front`).
 */
export function canRecoverDroppedHotPotato(params: {
  state: HotPotatoMatchState;
  player: PlayerState;
  radiusPx?: number;
  allowFacingTile?: boolean;
}): boolean {
  const { state, player } = params;
  if (state.phase !== 'playing' || state.bombStatus !== 'dropped') return false;
  if (state.recoverCooldownMs > 0) return false;
  if (!player.id || player.id !== state.ownerId) return false;
  if (player.isDead || player.isDowned || player.isJumping) return false;

  const cx = player.x + player.width / 2;
  const cy = player.y + player.height / 2;
  const dist = Math.hypot(cx - state.droppedPx, cy - state.droppedPy);
  if (dist <= (params.radiusPx ?? HOT_POTATO_RECOVER_RADIUS_PX)) return true;

  if (params.allowFacingTile) {
    const pgx = Math.floor(cx / TILE_SIZE);
    const pgy = Math.floor(cy / TILE_SIZE);
    const facing = DIR_VECTOR[player.dir];
    if (
      (state.droppedGx === pgx && state.droppedGy === pgy) ||
      (state.droppedGx === pgx + facing.dx && state.droppedGy === pgy + facing.dy)
    ) {
      return true;
    }
  }
  return false;
}

/**
 * Transfers the Hot Potato cleanly to a valid new carrier:
 * - Guards against dead/downed/invalid/same-owner handoffs
 * - Clears `carryingBombId` on all other players so no phantom carrier remains
 * - Keeps `state.fuseMs` ticking continuously (only resets on a new round so every round ends)
 * - Strips active dash/ability energy from the new carrier; runners keep dash to escape
 * - Returns `true` when transfer succeeded, `false` if rejected safely
 */
export function applyHotPotatoTransfer(params: {
  state: HotPotatoMatchState;
  previousOwner: PlayerState | undefined;
  newOwner: PlayerState;
  allPlayers?: PlayerState[];
}): boolean {
  const { state, previousOwner, newOwner, allPlayers } = params;
  if (!newOwner.id || newOwner.isDead || newOwner.isDowned) return false;
  if (newOwner.id === state.ownerId) return false;

  const prevId = state.ownerId;
  if (allPlayers) {
    for (const pl of allPlayers) {
      if (pl.id !== newOwner.id) {
        pl.carryingBombId = null;
      }
    }
  }
  if (previousOwner && previousOwner.id !== newOwner.id) {
    previousOwner.hotPotatoPasses = (previousOwner.hotPotatoPasses ?? 0) + 1;
    previousOwner.score = (previousOwner.score ?? 0) + 100;
    previousOwner.carryingBombId = null;
    previousOwner.dashEnergy = previousOwner.maxDashEnergy;
  }

  const newPx = newOwner.x + newOwner.width / 2;
  const newPy = newOwner.y + newOwner.height / 2;
  state.lastThrowerId = prevId;
  state.ownerId = newOwner.id;
  state.bombStatus = 'carried';
  state.throwLockoutMs = HOT_POTATO_LOCKOUT_MS;
  state.recoverCooldownMs = 0;
  state.droppedPx = newPx;
  state.droppedPy = newPy;
  state.droppedGx = Math.floor(newPx / TILE_SIZE);
  state.droppedGy = Math.floor(newPy / TILE_SIZE);
  state.totalPasses += 1;
  newOwner.carryingBombId = state.bombId;
  newOwner.isDashing = false;
  newOwner.dashTimerMs = 0;
  newOwner.dashEnergy = 0;
  return true;
}

export function computeHotPotatoStandings(
  players: PlayerState[],
  elapsedMs: number
): MatchStanding[] {
  const sorted = [...players].sort((a, b) => {
    if (Boolean(a.isDead) !== Boolean(b.isDead)) return a.isDead ? 1 : -1;
    const livesDiff = (b.livesLeft ?? 0) - (a.livesLeft ?? 0);
    if (livesDiff !== 0) return livesDiff;
    const elimDiff = (b.eliminatedAtMs ?? elapsedMs) - (a.eliminatedAtMs ?? elapsedMs);
    if (elimDiff !== 0) return elimDiff;
    const koDiff = (b.kills ?? 0) - (a.kills ?? 0);
    if (koDiff !== 0) return koDiff;
    const passDiff = (b.hotPotatoPasses ?? 0) - (a.hotPotatoPasses ?? 0);
    if (passDiff !== 0) return passDiff;
    return (b.score ?? 0) - (a.score ?? 0);
  });

  return sorted.map((p, idx) => ({
    id: p.id ?? `p${idx + 1}`,
    name: p.name ?? `Jugador ${idx + 1}`,
    characterId: p.characterId ?? 'classic',
    skinId: p.skinId,
    team: p.team ?? 'none',
    score: Math.round(p.score ?? 0),
    kills: p.kills ?? 0,
    deaths: p.deaths ?? 0,
    rank: idx + 1,
    survivedMs: p.isDead ? (p.eliminatedAtMs ?? Math.round(elapsedMs)) : Math.round(elapsedMs),
    eliminated: Boolean(p.isDead),
    hotPotatoPasses: p.hotPotatoPasses ?? 0,
    hotPotatoMisses: p.hotPotatoMisses ?? 0,
    hotPotatoRecoveries: p.hotPotatoRecoveries ?? 0,
  }));
}

export function resolveHotPotatoOutcome(
  players: PlayerState[],
  elapsedMs: number,
  localP2Enabled: boolean
): {
  victory: boolean;
  bannerLabel: string;
  causeLabel: string;
} {
  const standings = computeHotPotatoStandings(players, elapsedMs);
  const top = standings[0];
  const aliveHumans = players.filter((p) => p.controlSlot !== 'ai' && !p.isDead);
  const winnerPlayer = players.find((p) => p.id === top?.id);
  const humanWon = Boolean(winnerPlayer && winnerPlayer.controlSlot !== 'ai');

  if (aliveHumans.length === 0 && !humanWon) {
    const p1Rank = standings.find((s) => s.id === 'p1')?.rank ?? players.length;
    return {
      victory: false,
      bannerLabel: top ? `¡${top.name.toUpperCase()} SOBREVIVIÓ!` : 'PAPA DETONADA',
      causeLabel: localP2Enabled
        ? `Ambos jugadores cayeron · Puesto #${p1Rank}`
        : `La papa explotó en tus manos · Puesto #${p1Rank} de ${players.length}`,
    };
  }

  return {
    victory: true,
    bannerLabel: `¡${(top?.name ?? 'CAMPEÓN').toUpperCase()} GANA!`,
    causeLabel: 'Último Bomberman en pie sin explotar',
  };
}

export interface HotPotatoBotDecision {
  moveDir: Direction | null;
  wantThrow: boolean;
  throwDir: Direction | null;
  wantDash: boolean;
}

const ALL_DIRS: Direction[] = ['up', 'down', 'left', 'right'];

function findBfsFirstStep(
  tiles: TileType[][],
  startGx: number,
  startGy: number,
  goalPred: (gx: number, gy: number) => boolean,
  blockedPlayerTiles?: Set<string>,
  avoidTiles?: Set<string>
): { firstDir: Direction | null; dist: number } {
  if (goalPred(startGx, startGy)) {
    return { firstDir: null, dist: 0 };
  }
  const height = tiles.length;
  const width = tiles[0]?.length ?? 0;
  const visited = new Set<string>([`${startGx},${startGy}`]);
  const queue: Array<{ gx: number; gy: number; firstDir: Direction; dist: number }> = [];

  for (const dir of ALL_DIRS) {
    const v = DIR_VECTOR[dir];
    const nx = startGx + v.dx;
    const ny = startGy + v.dy;
    const key = `${nx},${ny}`;
    if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
    if (tiles[ny]?.[nx] !== TileType.EMPTY) continue;
    if (blockedPlayerTiles?.has(key) && !goalPred(nx, ny)) continue;
    if (avoidTiles?.has(key) && !goalPred(nx, ny)) continue;
    visited.add(key);
    queue.push({ gx: nx, gy: ny, firstDir: dir, dist: 1 });
  }

  while (queue.length > 0) {
    const cur = queue.shift()!;
    if (goalPred(cur.gx, cur.gy)) {
      return { firstDir: cur.firstDir, dist: cur.dist };
    }
    for (const dir of ALL_DIRS) {
      const v = DIR_VECTOR[dir];
      const nx = cur.gx + v.dx;
      const ny = cur.gy + v.dy;
      const key = `${nx},${ny}`;
      if (visited.has(key)) continue;
      if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
      if (tiles[ny]?.[nx] !== TileType.EMPTY) continue;
      if (blockedPlayerTiles?.has(key) && !goalPred(nx, ny)) continue;
      visited.add(key);
      queue.push({ gx: nx, gy: ny, firstDir: cur.firstDir, dist: cur.dist + 1 });
    }
  }

  return { firstDir: null, dist: Number.POSITIVE_INFINITY };
}

function hasCardinalClearShot(
  tiles: TileType[][],
  fromGx: number,
  fromGy: number,
  toGx: number,
  toGy: number,
  maxTiles = HOT_POTATO_THROW_TILES
): Direction | null {
  if (fromGx === toGx && fromGy === toGy) return null;
  if (fromGx !== toGx && fromGy !== toGy) return null;

  let dir: Direction;
  let steps: number;
  if (fromGx === toGx) {
    dir = toGy < fromGy ? 'up' : 'down';
    steps = Math.abs(toGy - fromGy);
  } else {
    dir = toGx < fromGx ? 'left' : 'right';
    steps = Math.abs(toGx - fromGx);
  }
  if (steps > maxTiles) return null;

  const v = DIR_VECTOR[dir];
  for (let s = 1; s <= steps; s++) {
    const tx = fromGx + v.dx * s;
    const ty = fromGy + v.dy * s;
    if (tiles[ty]?.[tx] !== TileType.EMPTY) return null;
  }
  return dir;
}

export function decideHotPotatoBotAction(params: {
  bot: PlayerState;
  players: PlayerState[];
  tiles: TileType[][];
  state: HotPotatoMatchState;
  flyingBombPx?: { px: number; py: number; targetGx: number; targetGy: number } | null;
}): HotPotatoBotDecision {
  const { bot, players, tiles, state, flyingBombPx } = params;
  const botCx = bot.x + bot.width / 2;
  const botCy = bot.y + bot.height / 2;
  const gx = Math.floor(botCx / TILE_SIZE);
  const gy = Math.floor(botCy / TILE_SIZE);
  const botId = bot.id ?? 'bot';
  const blastRange = state.blastRange ?? HOT_POTATO_BLAST_RANGE_TILES;

  const rivals = players.filter(
    (p) => p.id && p.id !== botId && !p.isDead && !p.isDowned
  );
  if (rivals.length === 0) {
    return { moveDir: null, wantThrow: false, throwDir: null, wantDash: false };
  }

  const isOwner = state.ownerId === botId;

  // 1. If bot is carrying the potato: line up a direct throw, corner splash throw, or chase nearest rival
  if (isOwner && state.bombStatus === 'carried') {
    if (state.throwLockoutMs <= 0) {
      let bestShotDir: Direction | null = null;
      let bestShotDist = Number.POSITIVE_INFINITY;
      for (const r of rivals) {
        if (r.isInvincible) continue;
        const rcx = r.x + r.width / 2;
        const rcy = r.y + r.height / 2;
        const rgx = Math.floor(rcx / TILE_SIZE);
        const rgy = Math.floor(rcy / TILE_SIZE);
        const shotDir = hasCardinalClearShot(tiles, gx, gy, rgx, rgy, HOT_POTATO_THROW_TILES);
        if (!shotDir) continue;
        const aligned =
          shotDir === 'left' || shotDir === 'right'
            ? Math.abs(rcy - botCy) <= TILE_SIZE * 0.58
            : Math.abs(rcx - botCx) <= TILE_SIZE * 0.58;
        const dist = Math.abs(rgx - gx) + Math.abs(rgy - gy);
        if ((aligned || dist <= 2) && dist < bestShotDist) {
          bestShotDist = dist;
          bestShotDir = shotDir;
        }
      }
      if (bestShotDir) {
        return {
          moveDir: bestShotDir,
          wantThrow: true,
          throwDir: bestShotDir,
          wantDash: false,
        };
      }
      // Also allow tactical throws whose landing blast cross catches a rival around a corner
      for (const dir of ALL_DIRS) {
        const traj = computeHotPotatoThrowTrajectory(tiles, gx, gy, dir, HOT_POTATO_THROW_TILES);
        if (traj.distanceTiles === 0) continue;
        const splashHit = findHotPotatoBlastRangeHit({
          tiles,
          originGx: traj.landingGx,
          originGy: traj.landingGy,
          ownerId: botId,
          players,
          range: blastRange,
        });
        if (splashHit) {
          return {
            moveDir: dir,
            wantThrow: true,
            throwDir: dir,
            wantDash: false,
          };
        }
      }
    }

    const rivalGoals = new Set<string>();
    for (const r of rivals) {
      const rgx = Math.floor((r.x + r.width / 2) / TILE_SIZE);
      const rgy = Math.floor((r.y + r.height / 2) / TILE_SIZE);
      rivalGoals.add(`${rgx},${rgy}`);
    }
    const chase = findBfsFirstStep(tiles, gx, gy, (tx, ty) => rivalGoals.has(`${tx},${ty}`));
    return {
      moveDir: chase.firstDir,
      wantThrow: false,
      throwDir: null,
      wantDash: false,
    };
  }

  // 2. If a thrown potato shot is flying toward this bot: dodge laterally!
  if (flyingBombPx && !isOwner) {
    const dx = flyingBombPx.targetGx * TILE_SIZE + TILE_SIZE / 2 - flyingBombPx.px;
    const dy = flyingBombPx.targetGy * TILE_SIZE + TILE_SIZE / 2 - flyingBombPx.py;
    const horizontalShot = Math.abs(dx) >= Math.abs(dy);
    const dangerProximity =
      Math.hypot(botCx - flyingBombPx.px, botCy - flyingBombPx.py) <= TILE_SIZE * 3.4 ||
      Math.hypot(gx - flyingBombPx.targetGx, gy - flyingBombPx.targetGy) <= Math.max(1.5, blastRange * 0.85);

    if (dangerProximity) {
      const dodgeDirs: Direction[] = horizontalShot ? ['up', 'down'] : ['left', 'right'];
      let bestDodge: Direction | null = null;
      let bestScore = -1;
      for (const d of dodgeDirs) {
        const v = DIR_VECTOR[d];
        const nx = gx + v.dx;
        const ny = gy + v.dy;
        if (tiles[ny]?.[nx] !== TileType.EMPTY) continue;
        const sc = Math.hypot(nx - flyingBombPx.targetGx, ny - flyingBombPx.targetGy);
        if (sc > bestScore) {
          bestScore = sc;
          bestDodge = d;
        }
      }
      if (bestDodge) {
        return {
          moveDir: bestDodge,
          wantThrow: false,
          throwDir: null,
          wantDash: bot.dashEnergy >= bot.maxDashEnergy,
        };
      }
    }
  }

  // 3. Evade the current carrier & stay off their 4-tile cardinal throw lines
  const owner = players.find((p) => p.id === state.ownerId && !p.isDead);
  if (owner) {
    const ownerGx = Math.floor((owner.x + owner.width / 2) / TILE_SIZE);
    const ownerGy = Math.floor((owner.y + owner.height / 2) / TILE_SIZE);
    const dangerLines = new Set<string>();
    for (const dir of ALL_DIRS) {
      const traj = computeHotPotatoThrowTrajectory(tiles, ownerGx, ownerGy, dir, HOT_POTATO_THROW_TILES);
      for (const pt of traj.pathTiles) {
        dangerLines.add(`${pt.x},${pt.y}`);
      }
    }

    let bestDir: Direction | null = null;
    let bestSafety = -Infinity;
    const candidates: Array<Direction | null> = [...ALL_DIRS, null];
    for (const dir of candidates) {
      const nx = dir ? gx + DIR_VECTOR[dir].dx : gx;
      const ny = dir ? gy + DIR_VECTOR[dir].dy : gy;
      if (tiles[ny]?.[nx] !== TileType.EMPTY) continue;
      const occupied = rivals.some(
        (r) =>
          Math.floor((r.x + r.width / 2) / TILE_SIZE) === nx &&
          Math.floor((r.y + r.height / 2) / TILE_SIZE) === ny
      );
      if (dir && occupied) continue;
      const distFromOwner = Math.hypot(nx - ownerGx, ny - ownerGy);
      const inLinePenalty = dangerLines.has(`${nx},${ny}`) ? -4.5 : 0;
      const centerX = Math.floor((tiles[0]?.length ?? HOT_POTATO_MAP_WIDTH) / 2);
      const centerY = Math.floor(tiles.length / 2);
      const centerBonus = Math.hypot(nx - centerX, ny - centerY) < 5.5 ? 0.45 : 0;
      const jitter = dir === bot.dir ? 0.12 : 0;
      const safety = Math.min(6.5, distFromOwner) + inLinePenalty + centerBonus + jitter;
      if (safety > bestSafety) {
        bestSafety = safety;
        bestDir = dir;
      }
    }
    const currentlyInLine = dangerLines.has(`${gx},${gy}`);
    return {
      moveDir: bestDir,
      wantThrow: false,
      throwDir: null,
      wantDash:
        currentlyInLine &&
        bot.dashEnergy >= bot.maxDashEnergy &&
        Math.hypot(gx - ownerGx, gy - ownerGy) <= 3.5,
    };
  }

  return { moveDir: null, wantThrow: false, throwDir: null, wantDash: false };
}
