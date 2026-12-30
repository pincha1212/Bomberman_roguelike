import {
  Direction,
  GridPoint,
  MatchStanding,
  PlayerState,
  TileType,
} from './types';
import {
  isStealthVegetationKind,
  type MapProp,
  type MapPropKind,
  type PropRuntimeState,
} from './mapProps';

export const INFECTION_TOTAL_PLAYERS = 8;
export const INFECTION_MAP_WIDTH = 29;
export const INFECTION_MAP_HEIGHT = 23;

export const INFECTION_SURVIVOR_SPEED = 1.75;
export const INFECTION_INFECTED_SPEED_MULT = 1.16;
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
export const INFECTION_CONTAGION_HEARING_TILES = 6.5;
export const INFECTION_AWARENESS_BROADCAST_TILES = 3.5;
export const INFECTION_INVESTIGATE_HOLD_MS = 3200;

export const INFECTION_VEG_INITIAL_COVERAGE_RATIO = 0.14;
export const INFECTION_VEG_MAX_COVERAGE_RATIO = 0.34;
export const INFECTION_VEG_SPREAD_INTERVAL_MS = 4200;
export const INFECTION_VEG_LATE_SPREAD_INTERVAL_MS = 7500;
export const INFECTION_VEG_SPREAD_BATCH_BASE = 2;

export const INFECTION_RUSTLE_ALERT_TTL_MS = 3800;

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

export interface InfectionMatchState {
  phase: InfectionPhaseId;
  totalPlayers: number;
  patientZeroId: string | null;
  patientZeroTimeMs: number | null;
  infectionOrderCounter: number;
  infectionStarted: boolean;
  infectedBoxGx: number;
  infectedBoxGy: number;
  awareOfInfectionIds: Set<string>;
  vegSpreadTimerMs: number;
  vegCoverageRatio: number;
  vegMaxCoverageRatio: number;
  vegCount: number;
  walkableCount: number;
  totalContagions: number;
  totalKnockdowns: number;
  rustleAlerts: InfectionRustleAlert[];
  nextAlertId: number;
  botInvestigateTargets: Map<
    string,
    { gx: number; gy: number; remainingMs: number }
  >;
  botBushHoldTimers: Map<string, number>;
  botMoveState: Map<string, InfectionBotMoveMemory>;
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
    awareOfInfectionIds: new Set<string>(),
    vegSpreadTimerMs: INFECTION_VEG_SPREAD_INTERVAL_MS,
    vegCoverageRatio: 0,
    vegMaxCoverageRatio: INFECTION_VEG_MAX_COVERAGE_RATIO,
    vegCount: 0,
    walkableCount: 0,
    totalContagions: 0,
    totalKnockdowns: 0,
    rustleAlerts: [],
    nextAlertId: 1,
    botInvestigateTargets: new Map(),
    botBushHoldTimers: new Map(),
    botMoveState: new Map(),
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
  // Refresh existing alert on the same or immediately adjacent tile to keep HUD clean
  const existing = state.rustleAlerts.find(
    (a) => Math.abs(a.gx - gx) <= 1 && Math.abs(a.gy - gy) <= 1 && a.sourcePlayerId === sourcePlayerId
  );
  if (existing) {
    existing.gx = gx;
    existing.gy = gy;
    existing.remainingMs = INFECTION_RUSTLE_ALERT_TTL_MS;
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
  elapsedMs: number
): MatchStanding[] {
  const sorted = [...players].sort((a, b) => {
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

export function findBfsNextStepForInfection(params: {
  tiles: readonly (readonly TileType[])[];
  startGx: number;
  startGy: number;
  goalGx: number;
  goalGy: number;
  blockedKeys?: ReadonlySet<string>;
  maxNodes?: number;
}): Direction | null {
  const {
    tiles,
    startGx,
    startGy,
    goalGx,
    goalGy,
    blockedKeys,
    maxNodes = 420,
  } = params;
  if (startGx === goalGx && startGy === goalGy) return null;
  const h = tiles.length;
  const w = tiles[0]?.length ?? 0;
  if (h === 0 || w === 0) return null;

  const visited = new Uint8Array(w * h);
  const startIdx = startGy * w + startGx;
  const goalIdx = goalGy * w + goalGx;
  visited[startIdx] = 1;

  const queue: Array<{ gx: number; gy: number; firstDir: Direction }> = [];
  const dirs: ReadonlyArray<{ dx: number; dy: number; dir: Direction }> = [
    { dx: 1, dy: 0, dir: 'right' },
    { dx: -1, dy: 0, dir: 'left' },
    { dx: 0, dy: 1, dir: 'down' },
    { dx: 0, dy: -1, dir: 'up' },
  ];

  for (const d of dirs) {
    const nx = startGx + d.dx;
    const ny = startGy + d.dy;
    if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
    if (tiles[ny]?.[nx] !== TileType.EMPTY) continue;
    if (blockedKeys?.has(`${nx},${ny}`)) continue;
    const idx = ny * w + nx;
    if (idx === goalIdx) return d.dir;
    visited[idx] = 1;
    queue.push({ gx: nx, gy: ny, firstDir: d.dir });
  }

  let head = 0;
  let bestNode: { gx: number; gy: number; firstDir: Direction; dist: number } | null = null;
  while (head < queue.length && head < maxNodes) {
    const cur = queue[head++];
    const dist = Math.abs(cur.gx - goalGx) + Math.abs(cur.gy - goalGy);
    if (!bestNode || dist < bestNode.dist) {
      bestNode = { ...cur, dist };
    }
    for (const d of dirs) {
      const nx = cur.gx + d.dx;
      const ny = cur.gy + d.dy;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      if (tiles[ny]?.[nx] !== TileType.EMPTY) continue;
      if (blockedKeys?.has(`${nx},${ny}`)) continue;
      const idx = ny * w + nx;
      if (visited[idx]) continue;
      if (idx === goalIdx) return cur.firstDir;
      visited[idx] = 1;
      queue.push({ gx: nx, gy: ny, firstDir: cur.firstDir });
    }
  }

  return bestNode ? bestNode.firstDir : null;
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

/**
 * Tile-aligned forward visor strip when an Infected observer is inside vegetation:
 * reveals the observer's full current tile plus `forwardTiles` (3) complete tiles ahead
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
  const forwardCount = Math.max(1, Math.round(forwardTiles));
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
 * Checks whether a target point falls within the Infected's tile-aligned forward strip
 * inside vegetation (own tile + 3 complete tiles ahead; never behind or sideways).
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
}): boolean {
  const {
    originX,
    originY,
    dir,
    targetX,
    targetY,
    maxDistPx,
    tileSize = 48,
  } = params;
  const forwardTiles = Math.max(1, Math.round(maxDistPx / tileSize));
  const box = getInfectedVegForwardTileBox(originX, originY, dir, tileSize, forwardTiles);
  return (
    targetX >= box.x &&
    targetX <= box.x + box.width &&
    targetY >= box.y &&
    targetY <= box.y + box.height
  );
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

  // Check if standing right next to a destructible block AND we have a safe escape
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
        nextDir: esc,
        targetGx: startGx,
        targetGy: startGy,
        adjacentNow: true,
        escapeDir: esc,
      };
    }
  }

  const visited = new Uint8Array(w * h);
  visited[startGy * w + startGx] = 1;
  const queue: Array<{ gx: number; gy: number; firstDir: Direction; dist: number }> = [];

  for (const d of dirs) {
    const nx = startGx + d.dx;
    const ny = startGy + d.dy;
    const key = `${nx},${ny}`;
    if (nx <= 0 || ny <= 0 || nx >= w - 1 || ny >= h - 1) continue;
    if (tiles[ny]?.[nx] !== TileType.EMPTY) continue;
    if (blockedKeys?.has(key) || dangerKeys?.has(key)) continue;
    visited[ny * w + nx] = 1;
    queue.push({ gx: nx, gy: ny, firstDir: d.dir, dist: 1 });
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
            ? Math.hypot(cur.gx - biasGx, cur.gy - biasGy) * 0.25
            : 0;
        const score = cur.dist + biasDist;
        if (!best || score < best.score) {
          best = { nextDir: cur.firstDir, gx: cur.gx, gy: cur.gy, score };
        }
        // Stop early once we have inspected nearby candidates
        if (cur.dist >= 3 && best) break;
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
      queue.push({ gx: nx, gy: ny, firstDir: cur.firstDir, dist: cur.dist + 1 });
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
