import { BOSS_STAGE_INTERVAL } from './powerups';
import {
  BombEntity,
  BotPersonalityId,
  CollapseBlock,
  Direction,
  EnemyBehaviorId,
  EnemyEntity,
  EnemyTypeId,
  ExplosionCell,
  GridPoint,
  MapCollapseState,
  TILE_SIZE,
  TileType,
  WallThemeId,
} from './types';

export type BotTargetKind = 'rescue' | 'hostile' | 'item' | 'block';

export interface BotPathOptions {
  dangerTiles?: ReadonlySet<string>;
  recentTiles?: readonly string[];
  currentDirection?: Direction;
  personality?: BotPersonalityId;
  allowDanger?: boolean;
  seekSafeTile?: boolean;
  /** Optional edge check (e.g. terrain curbs, railings, stairs) blocking movement between adjacent tiles. */
  canCrossEdge?: (fromX: number, fromY: number, direction: Direction) => boolean;
}

export const BOT_CARDINAL_STEPS: readonly { dx: number; dy: number; dir: Direction }[] = [
  { dx: 0, dy: -1, dir: 'up' },
  { dx: 0, dy: 1, dir: 'down' },
  { dx: -1, dy: 0, dir: 'left' },
  { dx: 1, dy: 0, dir: 'right' },
];

const BOT_PERSONALITY_ORDER: readonly BotPersonalityId[] = [
  'guardian',
  'hunter',
  'tactician',
  'opportunist',
];

const BOT_DIRECTION_ORDER: Record<BotPersonalityId, readonly Direction[]> = {
  guardian: ['up', 'left', 'right', 'down'],
  hunter: ['right', 'down', 'left', 'up'],
  tactician: ['left', 'up', 'down', 'right'],
  opportunist: ['down', 'right', 'up', 'left'],
};

const BOT_TARGET_PRIORITIES: Record<BotPersonalityId, Record<BotTargetKind, number>> = {
  guardian: { rescue: 0, item: 1, hostile: 2, block: 3 },
  hunter: { rescue: 0, hostile: 1, item: 2, block: 3 },
  tactician: { rescue: 0, hostile: 1, item: 2, block: 3 },
  opportunist: { rescue: 0, item: 1, hostile: 2, block: 3 },
};

export const BOT_REVIVE_HOLD_DISTANCE = TILE_SIZE * 1.02;
export const BOT_REVIVE_DURATION_MS = 1500;

const OPPOSITE_BOT_DIRECTION: Record<Direction, Direction> = {
  up: 'down',
  down: 'up',
  left: 'right',
  right: 'left',
};

export function getBotPersonalityForPlayerIndex(index: number): BotPersonalityId {
  const safeIndex = Math.abs(Math.floor(index)) % BOT_PERSONALITY_ORDER.length;
  return BOT_PERSONALITY_ORDER[safeIndex];
}

export function getBotTargetPriority(personality: BotPersonalityId, targetKind: BotTargetKind): number {
  return BOT_TARGET_PRIORITIES[personality][targetKind];
}

/**
 * Scores urgency bonuses for rescuing a downed teammate.
 * Partial revive progress is strongly favored so bots finish in-progress rescues,
 * and deduplication only splits bots when multiple teammates are downed.
 */
export function getBotRescueScoreBonus(params: {
  personality: BotPersonalityId;
  reviveProgressMs: number;
  alreadyTargetedByOtherRescuer: boolean;
  totalDownedAllies: number;
}): number {
  const personalityBonus = params.personality === 'guardian' ? 10 : 0;
  const progressRatio = Math.max(0, Math.min(1, params.reviveProgressMs / BOT_REVIVE_DURATION_MS));
  const progressBonus = progressRatio * 18;
  const splitPenalty =
    params.alreadyTargetedByOtherRescuer && params.totalDownedAllies > 1 ? 16 : 0;
  return personalityBonus + progressBonus - splitPenalty;
}

/**
 * Finds the nearest safe, reachable tile from which a bot can revive a downed ally.
 * Both the ally's exact tile and its 4 cardinal neighbors sit inside the 1.15-tile revive radius.
 */
export function findBestRescueApproachTile(
  allyTile: GridPoint,
  reachableDistances: ReadonlyMap<string, number>,
  dangerTiles: ReadonlySet<string>,
  gridWidth: number,
  gridHeight: number
): { approach: GridPoint; distance: number } | null {
  const candidates: GridPoint[] = [
    { x: allyTile.x, y: allyTile.y },
    ...BOT_CARDINAL_STEPS.map((step) => ({ x: allyTile.x + step.dx, y: allyTile.y + step.dy })),
  ];

  let best: { approach: GridPoint; distance: number } | null = null;
  for (let i = 0; i < candidates.length; i++) {
    const candidate = candidates[i];
    if (
      candidate.x < 0 ||
      candidate.y < 0 ||
      candidate.x >= gridWidth ||
      candidate.y >= gridHeight
    ) {
      continue;
    }
    const key = `${candidate.x},${candidate.y}`;
    if (dangerTiles.has(key)) continue;
    const distance = reachableDistances.get(key);
    if (distance === undefined || !Number.isFinite(distance)) continue;
    // Small preference for standing on the exact tile only when distances tie.
    const isBetter =
      !best ||
      distance < best.distance ||
      (distance === best.distance && i === 0);
    if (isBetter) {
      best = { approach: candidate, distance };
    }
  }
  return best;
}

/**
 * Determines whether a bot heading to or standing by a downed teammate should override
 * defensive retreat thresholds so it commits to completing the revive.
 */
export function shouldBotCommitToRescue(params: {
  inDanger: boolean;
  healthRatio: number;
  nearestThreatDistance: number;
  reviveProgressMs: number;
  personality: BotPersonalityId;
  hasShield?: boolean;
}): boolean {
  if (params.inDanger) return false;
  if (params.nearestThreatDistance <= 0) return false;
  if (params.reviveProgressMs > 0) return true;
  if (params.personality === 'guardian' || params.hasShield) return true;
  return !(params.nearestThreatDistance <= 1 && params.healthRatio <= 0.25);
}

/**
 * Returns true when a bot is safely inside the revive circle and should hold position
 * instead of jittering or drifting away before the revive finishes.
 */
export function shouldBotHoldForRescue(params: {
  distanceToAllyPx: number;
  inDanger: boolean;
  canCommit: boolean;
}): boolean {
  return !params.inDanger && params.canCommit && params.distanceToAllyPx <= BOT_REVIVE_HOLD_DISTANCE;
}

/**
 * Calculates shortest walkable distances from a bot to every reachable tile.
 * Dangerous tiles are excluded so objective selection cannot route through an
 * active blast or a bomb's predicted explosion.
 */
function parseGridKeyToIndex(key: string, gridWidth: number, gridHeight: number): number {
  const comma = key.indexOf(',');
  if (comma <= 0) return -1;
  const x = Number(key.slice(0, comma));
  const y = Number(key.slice(comma + 1));
  if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || y < 0 || x >= gridWidth || y >= gridHeight) {
    return -1;
  }
  return y * gridWidth + x;
}

export function getBotReachableDistanceMap(
  start: GridPoint,
  gridWidth: number,
  gridHeight: number,
  canStep: (x: number, y: number) => boolean,
  blockedTiles: ReadonlySet<string> = new Set<string>(),
  canCrossEdge?: (fromX: number, fromY: number, direction: Direction) => boolean
): Map<string, number> {
  const distances = new Map<string, number>();
  if (
    !Number.isInteger(start.x) ||
    !Number.isInteger(start.y) ||
    start.x < 0 ||
    start.y < 0 ||
    start.x >= gridWidth ||
    start.y >= gridHeight ||
    gridWidth <= 0 ||
    gridHeight <= 0
  ) {
    return distances;
  }

  const total = gridWidth * gridHeight;
  const distArr = new Int32Array(total);
  distArr.fill(-1);
  const blockedArr = blockedTiles.size > 0 ? new Uint8Array(total) : null;
  if (blockedArr) {
    for (const key of blockedTiles) {
      const idx = parseGridKeyToIndex(key, gridWidth, gridHeight);
      if (idx >= 0) blockedArr[idx] = 1;
    }
  }

  const queue = new Int32Array(total);
  const startIdx = start.y * gridWidth + start.x;
  let head = 0;
  let tail = 0;
  distArr[startIdx] = 0;
  queue[tail++] = startIdx;
  distances.set(`${start.x},${start.y}`, 0);

  while (head < tail) {
    const idx = queue[head++];
    const cx = idx % gridWidth;
    const cy = (idx - cx) / gridWidth;
    const nextDistance = distArr[idx] + 1;

    for (let s = 0; s < BOT_CARDINAL_STEPS.length; s++) {
      const step = BOT_CARDINAL_STEPS[s];
      const nx = cx + step.dx;
      const ny = cy + step.dy;
      if (nx < 0 || ny < 0 || nx >= gridWidth || ny >= gridHeight) continue;
      if (canCrossEdge && !canCrossEdge(cx, cy, step.dir)) continue;

      const nIdx = ny * gridWidth + nx;
      if (distArr[nIdx] !== -1) continue;
      if (blockedArr && blockedArr[nIdx] === 1) continue;
      if (!canStep(nx, ny)) continue;

      distArr[nIdx] = nextDistance;
      queue[tail++] = nIdx;
      distances.set(`${nx},${ny}`, nextDistance);
    }
  }

  return distances;
}

/**
 * Applies defensive thresholds consistently across bot personalities.
 * Contact is an emergency; low health and hostile pressure trigger earlier retreats.
 */
export function shouldBotRetreat(params: {
  healthRatio: number;
  nearestThreatDistance: number;
  nearbyThreatCount: number;
  personality: BotPersonalityId;
  hasShield?: boolean;
}): boolean {
  const healthThreshold: Record<BotPersonalityId, number> = {
    guardian: 0.72,
    tactician: 0.62,
    opportunist: 0.52,
    hunter: 0.42,
  };
  const distanceThreshold: Record<BotPersonalityId, number> = {
    guardian: 5,
    tactician: 4,
    opportunist: 3,
    hunter: 3,
  };
  const healthRatio = Math.max(0, Math.min(1, params.healthRatio));
  const distance = Math.max(0, params.nearestThreatDistance);
  const shieldFactor = params.hasShield ? 0.78 : 1;

  if (distance <= 0) return true;
  if (params.nearbyThreatCount >= 2 && distance <= 4 && healthRatio <= 0.62 * shieldFactor) {
    return true;
  }
  return healthRatio <= healthThreshold[params.personality] * shieldFactor &&
    distance <= distanceThreshold[params.personality];
}

export interface MovementBlockingRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

function getRectOverlapArea(
  x: number,
  y: number,
  width: number,
  height: number,
  blocker: MovementBlockingRect
): number {
  const overlapWidth = Math.max(0, Math.min(x + width, blocker.x + blocker.width) - Math.max(x, blocker.x));
  const overlapHeight = Math.max(0, Math.min(y + height, blocker.y + blocker.height) - Math.max(y, blocker.y));
  return overlapWidth * overlapHeight;
}

/**
 * Selects a distant, reachable tile the bot has not visited yet.
 * Search targets are waypoints: they make the bot sweep the traversable map
 * instead of waiting beside its teammate when no hostile is currently reachable.
 */
export function findBotSearchTile(
  start: GridPoint,
  gridWidth: number,
  gridHeight: number,
  canStep: (x: number, y: number) => boolean,
  options: {
    blockedTiles?: ReadonlySet<string>;
    reservedTiles?: ReadonlySet<string>;
    visitedTiles?: readonly string[];
    canCrossEdge?: (fromX: number, fromY: number, direction: Direction) => boolean;
    reachableDistances?: ReadonlyMap<string, number> | null;
    preferredCenter?: GridPoint;
    seedOffset?: number;
  } = {}
): GridPoint | null {
  const blockedTiles = options.blockedTiles ?? new Set<string>();
  const distances =
    options.reachableDistances ??
    getBotReachableDistanceMap(
      start,
      gridWidth,
      gridHeight,
      canStep,
      blockedTiles,
      options.canCrossEdge
    );
  const startKey = `${start.x},${start.y}`;
  const visitedTiles = new Set(options.visitedTiles ?? []);
  const reservedTiles = options.reservedTiles ?? new Set<string>();
  const center = options.preferredCenter;
  const seedOffset = options.seedOffset ?? 0;
  let bestTile: GridPoint | null = null;
  let bestScore = -Infinity;
  let bestHash = Infinity;

  for (const [key, distance] of distances) {
    if (
      key === startKey ||
      visitedTiles.has(key) ||
      reservedTiles.has(key) ||
      blockedTiles.has(key)
    ) {
      continue;
    }
    const [x, y] = key.split(',').map(Number);
    if (!canStep(x, y)) continue;

    // Prefer distant unexplored tiles so bots sweep the whole arena instead of orbiting spawn.
    // When a preferred center is supplied, lightly reward tiles nearer open center lanes,
    // and break ties deterministically per bot seed so bots naturally fan out across quadrants.
    let score = distance;
    if (center) {
      const distToCenter = Math.abs(x - center.x) + Math.abs(y - center.y);
      const startDistToCenter = Math.abs(start.x - center.x) + Math.abs(start.y - center.y);
      if (distToCenter < startDistToCenter) {
        score += Math.min(2.2, (startDistToCenter - distToCenter) * 0.22);
      }
      // Slight bonus for intersection/corridor tiles with 2+ open neighbors (avoid hugging dead ends)
      let openNeighbors = 0;
      for (const step of BOT_CARDINAL_STEPS) {
        const nx = x + step.dx;
        const ny = y + step.dy;
        if (nx > 0 && ny > 0 && nx < gridWidth - 1 && ny < gridHeight - 1 && canStep(nx, ny)) {
          openNeighbors++;
        }
      }
      if (openNeighbors >= 3) score += 0.9;
    }
    const tileHash = seedOffset
      ? ((Math.imul(x + 17, 374761393) ^ Math.imul(y + 31, 668265263) ^ Math.imul(seedOffset + 1, 1442695041)) >>> 0)
      : y * gridWidth + x;

    if (
      score > bestScore + 1e-6 ||
      (Math.abs(score - bestScore) <= 1e-6 && tileHash < bestHash)
    ) {
      bestScore = score;
      bestHash = tileHash;
      bestTile = { x, y };
    }
  }

  return bestTile;
}

/**
 * Scores the tactical value of placing a bomb at (approachX, approachY) to clear destructible blocks.
 * Rewards multi-crate hits in one blast, carving inward toward preferredCenter, and gear need;
 * mildly penalizes cramped 1-exit placements.
 */
export function scoreBotBlockBlastValue(params: {
  approachX: number;
  approachY: number;
  botGx: number;
  botGy: number;
  tiles: readonly (readonly TileType[])[];
  bombRange: number;
  preferredCenter?: GridPoint;
  powerNeed?: number;
  canStep?: (x: number, y: number) => boolean;
}): number {
  const { approachX, approachY, botGx, botGy, tiles, bombRange, preferredCenter, canStep } = params;
  const height = tiles.length;
  const width = tiles[0]?.length ?? 0;
  const powerNeed = Math.max(0, Math.min(1, params.powerNeed ?? 0.5));

  let blocksHit = 0;
  const maxStep = Math.max(1, Math.min(4, bombRange));
  for (const step of BOT_CARDINAL_STEPS) {
    for (let dist = 1; dist <= maxStep; dist++) {
      const tx = approachX + step.dx * dist;
      const ty = approachY + step.dy * dist;
      if (tx <= 0 || ty <= 0 || tx >= width - 1 || ty >= height - 1) break;
      const tile = tiles[ty]?.[tx];
      if (tile === TileType.WALL) break;
      if (tile === TileType.BLOCK) {
        blocksHit++;
        break;
      }
    }
  }
  if (blocksHit === 0) return -12;

  let bonus = (blocksHit - 1) * 7 + blocksHit * (2 + powerNeed * 4.5);

  if (preferredCenter) {
    const botDist = Math.abs(botGx - preferredCenter.x) + Math.abs(botGy - preferredCenter.y);
    const appDist = Math.abs(approachX - preferredCenter.x) + Math.abs(approachY - preferredCenter.y);
    if (appDist < botDist) {
      bonus += Math.min(9, (botDist - appDist) * 1.45);
    } else if (appDist > botDist + 1) {
      bonus -= Math.min(6, (appDist - botDist) * 0.9);
    }
  }

  if (canStep) {
    let exits = 0;
    for (const step of BOT_CARDINAL_STEPS) {
      const nx = approachX + step.dx;
      const ny = approachY + step.dy;
      if (nx > 0 && ny > 0 && nx < width - 1 && ny < height - 1 && canStep(nx, ny)) {
        exits++;
      }
    }
    if (exits <= 1) bonus -= 4.5;
  }

  // Well-geared bots prefer exploring for rivals/objectives over chewing isolated outer crates.
  if (powerNeed < 0.2 && blocksHit === 1) {
    bonus -= 6;
  }

  return bonus;
}

/**
 * Selects the highest-value reachable destructible block approach to expand outward across the arena,
 * prioritizing multi-crate blasts and inward progress toward preferredCenter instead of only nearest block.
 */
export function findBotSmartExpansionBlock(
  reachableDistances: ReadonlyMap<string, number>,
  tiles: readonly (readonly TileType[])[],
  botPos: GridPoint,
  options: {
    blockedTiles?: ReadonlySet<string>;
    reservedTiles?: ReadonlySet<string>;
    canCrossEdge?: (fromX: number, fromY: number, direction: Direction) => boolean;
    canStep?: (x: number, y: number) => boolean;
    preferredCenter?: GridPoint;
    bombRange?: number;
    powerNeed?: number;
  } = {}
): { approach: GridPoint; block: GridPoint } | null {
  if (reachableDistances.size === 0) return null;
  const height = tiles.length;
  const width = tiles[0]?.length ?? 0;
  const blockedTiles = options.blockedTiles ?? new Set<string>();
  const reservedTiles = options.reservedTiles ?? new Set<string>();
  const bombRange = options.bombRange ?? 1;

  let best: { approach: GridPoint; block: GridPoint } | null = null;
  let bestScore = Infinity;

  for (const [key, routeDist] of reachableDistances) {
    if (blockedTiles.has(key)) continue;
    const [ax, ay] = key.split(',').map(Number);
    const reservedPenalty = reservedTiles.has(key) ? 8 : 0;

    let adjacentBlock: GridPoint | null = null;
    for (const step of BOT_CARDINAL_STEPS) {
      const bx = ax + step.dx;
      const by = ay + step.dy;
      if (bx <= 0 || by <= 0 || bx >= width - 1 || by >= height - 1) continue;
      if (tiles[by]?.[bx] !== TileType.BLOCK) continue;
      if (options.canCrossEdge && !options.canCrossEdge(ax, ay, step.dir)) continue;
      adjacentBlock = { x: bx, y: by };
      break;
    }
    if (!adjacentBlock) continue;

    const valueBonus = scoreBotBlockBlastValue({
      approachX: ax,
      approachY: ay,
      botGx: botPos.x,
      botGy: botPos.y,
      tiles,
      bombRange,
      preferredCenter: options.preferredCenter,
      powerNeed: options.powerNeed,
      canStep: options.canStep,
    });
    const score = routeDist + reservedPenalty - valueBonus * 0.75;
    if (
      score < bestScore ||
      (score === bestScore &&
        best &&
        (adjacentBlock.y < best.block.y ||
          (adjacentBlock.y === best.block.y && adjacentBlock.x < best.block.x)))
    ) {
      bestScore = score;
      best = { approach: { x: ax, y: ay }, block: adjacentBlock };
    }
  }

  return best;
}

/**
 * When objectives exist in an unreachable pocket (behind destructible blocks or
 * closed terrain curbs), selects the best reachable tile next to a destructible
 * BLOCK that leads closest toward those unreachable goals.
 */
export function findBotBreachBlockTarget(
  reachableDistances: ReadonlyMap<string, number>,
  tiles: readonly (readonly TileType[])[],
  unreachableObjectives: readonly GridPoint[],
  options: {
    blockedTiles?: ReadonlySet<string>;
    canCrossEdge?: (fromX: number, fromY: number, direction: Direction) => boolean;
  } = {}
): { approach: GridPoint; block: GridPoint } | null {
  if (unreachableObjectives.length === 0 || reachableDistances.size === 0) return null;
  const height = tiles.length;
  const width = tiles[0]?.length ?? 0;
  const blockedTiles = options.blockedTiles ?? new Set<string>();

  let best: { approach: GridPoint; block: GridPoint } | null = null;
  let bestScore = Infinity;

  for (const [key, routeDist] of reachableDistances) {
    if (blockedTiles.has(key)) continue;
    const [ax, ay] = key.split(',').map(Number);
    for (const step of BOT_CARDINAL_STEPS) {
      const bx = ax + step.dx;
      const by = ay + step.dy;
      if (bx <= 0 || by <= 0 || bx >= width - 1 || by >= height - 1) continue;
      if (tiles[by]?.[bx] !== TileType.BLOCK) continue;
      if (options.canCrossEdge && !options.canCrossEdge(ax, ay, step.dir)) continue;

      let minGoalDist = Infinity;
      for (const goal of unreachableObjectives) {
        const d = Math.abs(bx - goal.x) + Math.abs(by - goal.y);
        if (d < minGoalDist) minGoalDist = d;
      }
      const score = routeDist + minGoalDist * 1.6;
      if (
        score < bestScore ||
        (score === bestScore &&
          best &&
          (by < best.block.y || (by === best.block.y && bx < best.block.x)))
      ) {
        bestScore = score;
        best = { approach: { x: ax, y: ay }, block: { x: bx, y: by } };
      }
    }
  }

  return best;
}

/**
 * Finds the nearest reachable safe tile adjacent to any destructible BLOCK across
 * the bot's connected corridor so bots never stall after clearing their local +/-5 zone.
 */
export function findNearestReachableBlockTarget(
  reachableDistances: ReadonlyMap<string, number>,
  tiles: readonly (readonly TileType[])[],
  options: {
    blockedTiles?: ReadonlySet<string>;
    reservedTiles?: ReadonlySet<string>;
    canCrossEdge?: (fromX: number, fromY: number, direction: Direction) => boolean;
  } = {}
): { approach: GridPoint; block: GridPoint } | null {
  if (reachableDistances.size === 0) return null;
  const height = tiles.length;
  const width = tiles[0]?.length ?? 0;
  const blockedTiles = options.blockedTiles ?? new Set<string>();
  const reservedTiles = options.reservedTiles ?? new Set<string>();

  let best: { approach: GridPoint; block: GridPoint } | null = null;
  let bestScore = Infinity;

  for (const [key, routeDist] of reachableDistances) {
    if (blockedTiles.has(key)) continue;
    const [ax, ay] = key.split(',').map(Number);
    const reservedPenalty = reservedTiles.has(key) ? 6 : 0;
    for (const step of BOT_CARDINAL_STEPS) {
      const bx = ax + step.dx;
      const by = ay + step.dy;
      if (bx <= 0 || by <= 0 || bx >= width - 1 || by >= height - 1) continue;
      if (tiles[by]?.[bx] !== TileType.BLOCK) continue;
      if (options.canCrossEdge && !options.canCrossEdge(ax, ay, step.dir)) continue;

      const score = routeDist + reservedPenalty;
      if (
        score < bestScore ||
        (score === bestScore &&
          best &&
          (by < best.block.y || (by === best.block.y && bx < best.block.x)))
      ) {
        bestScore = score;
        best = { approach: { x: ax, y: ay }, block: { x: bx, y: by } };
      }
    }
  }

  return best;
}

/**
 * Finds a reachable flank tile next to a human teammate.
 * Bots use this as a concrete support objective when no higher-priority task exists,
 * instead of wandering between arbitrary neighboring tiles.
 */
export function findBotSupportTile(
  start: GridPoint,
  teammate: GridPoint,
  gridWidth: number,
  gridHeight: number,
  canStep: (x: number, y: number) => boolean,
  options: {
    blockedTiles?: ReadonlySet<string>;
    reservedTiles?: ReadonlySet<string>;
    recentTiles?: readonly string[];
    canCrossEdge?: (fromX: number, fromY: number, direction: Direction) => boolean;
    reachableDistances?: ReadonlyMap<string, number> | null;
  } = {}
): GridPoint | null {
  const blockedTiles = options.blockedTiles ?? new Set<string>();
  const reservedTiles = options.reservedTiles ?? new Set<string>();
  const recentCounts = new Map<string, number>();
  for (const key of options.recentTiles ?? []) {
    recentCounts.set(key, (recentCounts.get(key) ?? 0) + 1);
  }

  const distances =
    options.reachableDistances ??
    getBotReachableDistanceMap(
      start,
      gridWidth,
      gridHeight,
      canStep,
      blockedTiles,
      options.canCrossEdge
    );
  const offsets: readonly GridPoint[] = [
    { x: -1, y: 0 },
    { x: 1, y: 0 },
    { x: 0, y: -1 },
    { x: 0, y: 1 },
    { x: -2, y: 0 },
    { x: 2, y: 0 },
    { x: 0, y: -2 },
    { x: 0, y: 2 },
    { x: -1, y: -1 },
    { x: -1, y: 1 },
    { x: 1, y: -1 },
    { x: 1, y: 1 },
  ];

  let bestTile: GridPoint | null = null;
  let bestScore = Infinity;
  for (let index = 0; index < offsets.length; index++) {
    const offset = offsets[index];
    const x = teammate.x + offset.x;
    const y = teammate.y + offset.y;
    if (x < 0 || y < 0 || x >= gridWidth || y >= gridHeight) continue;

    const key = `${x},${y}`;
    if (blockedTiles.has(key) || reservedTiles.has(key)) continue;
    if ((x !== start.x || y !== start.y) && !canStep(x, y)) continue;

    const routeDistance = distances.get(key);
    if (routeDistance === undefined) continue;

    const ringDistance = Math.abs(offset.x) + Math.abs(offset.y);
    const repeatPenalty = (recentCounts.get(key) ?? 0) * 3.5;
    const ringPenalty = ringDistance > 1 ? 4.5 : 0;
    const score = routeDistance + repeatPenalty + ringPenalty + index * 0.001;
    if (score < bestScore) {
      bestScore = score;
      bestTile = { x, y };
    }
  }

  return bestTile;
}

/**
 * Finds a low-risk route to a target (or to the nearest safe tile).
 * Recent tiles receive an extra cost so bots stop repeating short movement loops.
 */
export function findBotPathDirection(
  start: GridPoint,
  target: GridPoint,
  gridWidth: number,
  gridHeight: number,
  canStep: (x: number, y: number) => boolean,
  options: BotPathOptions = {}
): Direction | null {
  if (
    gridWidth <= 0 ||
    gridHeight <= 0 ||
    start.x < 0 ||
    start.y < 0 ||
    start.x >= gridWidth ||
    start.y >= gridHeight
  ) {
    return null;
  }
  const startIdx = start.y * gridWidth + start.x;
  const targetIdx = target.y * gridWidth + target.x;
  if (!options.seekSafeTile && startIdx === targetIdx) return null;

  const total = gridWidth * gridHeight;
  const dangerTiles = options.dangerTiles;
  const dangerArr = dangerTiles && dangerTiles.size > 0 ? new Uint8Array(total) : null;
  if (dangerArr && dangerTiles) {
    for (const key of dangerTiles) {
      const idx = parseGridKeyToIndex(key, gridWidth, gridHeight);
      if (idx >= 0) dangerArr[idx] = 1;
    }
  }

  const recentTiles = options.recentTiles;
  const recentArr = recentTiles && recentTiles.length > 0 ? new Float64Array(total) : null;
  if (recentArr && recentTiles) {
    for (let i = 0; i < recentTiles.length; i++) {
      const idx = parseGridKeyToIndex(recentTiles[i], gridWidth, gridHeight);
      if (idx >= 0) recentArr[idx] += 3.25;
    }
  }

  const personality = options.personality ?? 'hunter';
  const directionOrder = BOT_DIRECTION_ORDER[personality];
  const stepSpecs = directionOrder.map((direction, rank) => ({
    direction,
    dx: direction === 'left' ? -1 : direction === 'right' ? 1 : 0,
    dy: direction === 'up' ? -1 : direction === 'down' ? 1 : 0,
    tieBreak: rank * 0.012,
    reversePenalty:
      options.currentDirection && direction === OPPOSITE_BOT_DIRECTION[options.currentDirection]
        ? 0.45
        : 0,
    forwardBonus: direction === options.currentDirection ? -0.08 : 0,
  }));

  const bestCosts = new Float64Array(total);
  bestCosts.fill(Infinity);
  bestCosts[startIdx] = 0;

  interface HeapNode {
    x: number;
    y: number;
    idx: number;
    cost: number;
    firstDir: Direction | null;
  }
  const heap: HeapNode[] = [
    { x: start.x, y: start.y, idx: startIdx, cost: 0, firstDir: null },
  ];
  const pushHeap = (node: HeapNode): void => {
    let i = heap.length;
    heap.push(node);
    while (i > 0) {
      const parent = (i - 1) >> 1;
      if (heap[parent].cost <= node.cost) break;
      heap[i] = heap[parent];
      i = parent;
    }
    heap[i] = node;
  };
  const popHeap = (): HeapNode => {
    const top = heap[0];
    const last = heap.pop()!;
    if (heap.length > 0) {
      let i = 0;
      const len = heap.length;
      while (true) {
        const left = (i << 1) + 1;
        const right = left + 1;
        let smallest = i;
        if (left < len && heap[left].cost < last.cost) smallest = left;
        if (right < len && heap[right].cost < (smallest === i ? last.cost : heap[smallest].cost)) {
          smallest = right;
        }
        if (smallest === i) break;
        heap[i] = heap[smallest];
        i = smallest;
      }
      heap[i] = last;
    }
    return top;
  };

  let bestApproach: { score: number; firstDir: Direction | null } = {
    score: (Math.abs(start.x - target.x) + Math.abs(start.y - target.y)) * 4,
    firstDir: null,
  };

  while (heap.length > 0) {
    const current = popHeap();
    if (current.cost > bestCosts[current.idx]) continue;

    const currentDangerous = Boolean(dangerArr && dangerArr[current.idx] === 1);
    if (options.seekSafeTile && current.idx !== startIdx && !currentDangerous) {
      return current.firstDir;
    }
    if (!options.seekSafeTile && current.idx === targetIdx) {
      return current.firstDir;
    }

    const remaining = Math.abs(current.x - target.x) + Math.abs(current.y - target.y);
    const approachScore = remaining * 4 + current.cost;
    if (approachScore < bestApproach.score && current.firstDir) {
      bestApproach = { score: approachScore, firstDir: current.firstDir };
    }

    const isFirstStep = current.firstDir === null;
    for (let s = 0; s < stepSpecs.length; s++) {
      const spec = stepSpecs[s];
      const nx = current.x + spec.dx;
      const ny = current.y + spec.dy;
      if (nx < 0 || ny < 0 || nx >= gridWidth || ny >= gridHeight || !canStep(nx, ny)) continue;
      if (options.canCrossEdge && !options.canCrossEdge(current.x, current.y, spec.direction)) continue;

      const nextIdx = ny * gridWidth + nx;
      const isDangerous = Boolean(dangerArr && dangerArr[nextIdx] === 1);
      if (isDangerous && !options.allowDanger) continue;

      const stepCost =
        1 +
        (isDangerous ? 18 : 0) +
        (recentArr ? recentArr[nextIdx] : 0) +
        (isFirstStep ? spec.reversePenalty + spec.forwardBonus : 0) +
        spec.tieBreak;
      const nextCost = current.cost + stepCost;
      if (nextCost >= bestCosts[nextIdx]) continue;

      bestCosts[nextIdx] = nextCost;
      pushHeap({
        x: nx,
        y: ny,
        idx: nextIdx,
        cost: nextCost,
        firstDir: current.firstDir ?? spec.direction,
      });
    }
  }

  return bestApproach.firstDir;
}

export const ENEMY_BASE_STATS: Record<
  EnemyTypeId,
  { speed: number; canFly: boolean; hp: number; name: string; burstColor: string }
> = {
  ARANA: { speed: 0.8, canFly: false, hp: 1, name: 'Araña', burstColor: '#91a38a' },
  ESCARABAJO: { speed: 0.72, canFly: false, hp: 2, name: 'Escarabajo Blindado', burstColor: '#94a3b8' },
  VOLADOR: { speed: 0.88, canFly: true, hp: 1, name: 'Espectro Alado', burstColor: '#67e8f9' },
  DEATH_ECHO: { speed: 0.92, canFly: false, hp: 4, name: 'Death Echo', burstColor: '#22d3ee' },
};

const BIOME_ENEMY_META: Partial<Record<WallThemeId, Partial<Record<EnemyTypeId, { name: string; burstColor: string }>>>> = {
  stone: {
    ARANA: { name: 'Araña de Túnel', burstColor: '#91a38a' },
    ESCARABAJO: { name: 'Escarabajo Pétreo', burstColor: '#94a3b8' },
    DEATH_ECHO: { name: 'Death Echo', burstColor: '#22d3ee' },
  },
  ice: {
    VOLADOR: { name: 'Polilla Glacial', burstColor: '#7dd3fc' },
    DEATH_ECHO: { name: 'Death Echo Glacial', burstColor: '#67e8f9' },
  },
  volcanic: {
    ESCARABAJO: { name: 'Escarabajo Ígneo', burstColor: '#fb923c' },
    DEATH_ECHO: { name: 'Death Echo Ígneo', burstColor: '#22d3ee' },
  },
  moss: {
    VOLADOR: { name: 'Espora Alada', burstColor: '#86efac' },
    ESCARABAJO: { name: 'Escarabajo Musgoso', burstColor: '#4ade80' },
    DEATH_ECHO: { name: 'Death Echo Silvestre', burstColor: '#5eead4' },
  },
  coral: {
    VOLADOR: { name: 'Manta Abisal', burstColor: '#5eead4' },
    ESCARABAJO: { name: 'Cangrejo Coralino', burstColor: '#fb7185' },
  },
  obsidian: {
    VOLADOR: { name: 'Espectro Sombrío', burstColor: '#c084fc' },
    ESCARABAJO: { name: 'Escarabajo de Obsidiana', burstColor: '#a855f7' },
    DEATH_ECHO: { name: 'Death Echo Abisal', burstColor: '#e879f9' },
  },
  sandstone: {
    ARANA: { name: 'Escorpión de Duna', burstColor: '#facc15' },
    ESCARABAJO: { name: 'Escarabajo Dorado', burstColor: '#f59e0b' },
    DEATH_ECHO: { name: 'Death Echo Faraónico', burstColor: '#fde047' },
  },
};

export function getEnemyBiomeProfile(type: EnemyTypeId, theme: WallThemeId): { name: string; burstColor: string } {
  const override = BIOME_ENEMY_META[theme]?.[type];
  if (override) return override;
  const base = ENEMY_BASE_STATS[type];
  return { name: base.name, burstColor: base.burstColor };
}

export const ENEMY_BEHAVIOR_PARAMS: Record<
  EnemyBehaviorId,
  {
    turnCommitMs: number;
    speedMult: number;
    distanceWeight: number;
    sameDirBonus: number;
    reversePenalty: number;
    fleeRadius?: number;
  }
> = {
  chaser: { turnCommitMs: 220, speedMult: 0.96, distanceWeight: 2.85, sameDirBonus: 3.0, reversePenalty: 22 },
  patroller: { turnCommitMs: 320, speedMult: 0.9, distanceWeight: 1.25, sameDirBonus: 4.4, reversePenalty: 27 },
  evasive: { turnCommitMs: 190, speedMult: 0.95, distanceWeight: 1.4, sameDirBonus: 2.2, reversePenalty: 10, fleeRadius: 5 },
  aggressive: { turnCommitMs: 145, speedMult: 1.04, distanceWeight: 3.35, sameDirBonus: 1.8, reversePenalty: 8 },
};

export const BOSS_CONFIG = {
  phaseThresholds: { phase2: 0.66, phase3: 0.33 },
  phaseSpeedMult: { 1: 1.0, 2: 1.14, 3: 1.28 } as Record<1 | 2 | 3, number>,
  stalkDurationMs: { 1: [1650, 2450], 2: [1250, 1900], 3: [950, 1450] } as Record<1 | 2 | 3, [number, number]>,
  windupDurationMs: { 1: 460, 2: 380, 3: 310 } as Record<1 | 2 | 3, number>,
  chaseDurationMs: { 1: 2300, 2: 2650, 3: 3000 } as Record<1 | 2 | 3, number>,
  lungeDurationMs: 360,
  recoverDurationMs: { 1: 920, 2: 740, 3: 580 } as Record<1 | 2 | 3, number>,
  stalkSpeedMult: 0.74,
  chaseSpeedMult: { 1: 1.62, 2: 1.82, 3: 2.02 } as Record<1 | 2 | 3, number>,
  lungeSpeedMult: 2.65,
};

export function isBossStage(level: number): boolean {
  return level >= 1 && level % BOSS_STAGE_INTERVAL === 0;
}

export function isMiniBossStage(level: number): boolean {
  return level >= 3 && level % BOSS_STAGE_INTERVAL === 3;
}

export function getBossPhase(hp: number, maxHp: number): 1 | 2 | 3 {
  if (maxHp <= 0) return 1;
  const ratio = hp / maxHp;
  if (ratio <= BOSS_CONFIG.phaseThresholds.phase3) return 3;
  if (ratio <= BOSS_CONFIG.phaseThresholds.phase2) return 2;
  return 1;
}

export function pickEnemyBehavior(level: number, roll: number): EnemyBehaviorId {
  if (level >= 3 && roll < 0.18) return 'aggressive';
  if (roll < 0.48) return 'chaser';
  if (roll < 0.74) return 'patroller';
  return 'evasive';
}

export function computeExplosionCells(
  tiles: TileType[][],
  originGx: number,
  originGy: number,
  range: number,
  options: { solidPropKeys?: ReadonlySet<string> } = {}
): ExplosionCell[] {
  const height = tiles.length;
  const width = tiles[0]?.length ?? 0;
  const cells: ExplosionCell[] = [{ gx: originGx, gy: originGy, isCenter: true }];

  const cardinalDirs: Array<{ dx: number; dy: number; dir: Direction }> = [
    { dx: 0, dy: -1, dir: 'up' },
    { dx: 0, dy: 1, dir: 'down' },
    { dx: -1, dy: 0, dir: 'left' },
    { dx: 1, dy: 0, dir: 'right' },
  ];

  for (const { dx, dy, dir } of cardinalDirs) {
    for (let step = 1; step <= range; step++) {
      const gx = originGx + dx * step;
      const gy = originGy + dy * step;
      if (gx < 0 || gy < 0 || gx >= width || gy >= height) break;
      const tile = tiles[gy][gx];
      if (tile === TileType.WALL) break;

      cells.push({ gx, gy, isCenter: false, dir });

      if (tile === TileType.BLOCK || options.solidPropKeys?.has(`${gx},${gy}`)) {
        break;
      }
    }
  }

  return cells;
}

export function canOccupyTile(
  tiles: TileType[][],
  gx: number,
  gy: number,
  options: {
    canFly?: boolean;
    ignoreBlocks?: boolean;
    bombs?: BombEntity[];
    ignoreBombIds?: Set<string>;
    blockedTileKeys?: ReadonlySet<string>;
    solidPropKeys?: ReadonlySet<string>;
  } = {}
): boolean {
  const height = tiles.length;
  const width = tiles[0]?.length ?? 0;
  if (gx < 0 || gy < 0 || gx >= width || gy >= height) return false;
  const tile = tiles[gy][gx];
  if (tile === TileType.WALL) return false;
  const key = `${gx},${gy}`;
  if (!options.canFly && !options.ignoreBlocks && (tile === TileType.BLOCK || options.solidPropKeys?.has(key))) {
    return false;
  }
  if (options.blockedTileKeys?.has(key)) return false;
  if (!options.canFly && options.bombs) {
    const blockingBomb = options.bombs.find(
      (b) =>
        b.state !== 'CARRIED' &&
        b.state !== 'THROWN' &&
        b.gx === gx &&
        b.gy === gy &&
        !options.ignoreBombIds?.has(b.id)
    );
    if (blockingBomb) return false;
  }
  return true;
}

export function canOccupyRect(
  tiles: TileType[][],
  x: number,
  y: number,
  width: number,
  height: number,
  options: {
    canFly?: boolean;
    ignoreBlocks?: boolean;
    bombs?: BombEntity[];
    ignoreBombIds?: Set<string>;
    insetPx?: number;
    barrierInsetPx?: number;
    blockedTileKeys?: ReadonlySet<string>;
    solidPropKeys?: ReadonlySet<string>;
    blockedRects?: readonly MovementBlockingRect[];
  } = {}
): boolean {
  const inset = options.insetPx ?? 2;
  const corners = [
    { gx: Math.floor((x + inset) / TILE_SIZE), gy: Math.floor((y + inset) / TILE_SIZE) },
    { gx: Math.floor((x + width - inset) / TILE_SIZE), gy: Math.floor((y + inset) / TILE_SIZE) },
    { gx: Math.floor((x + inset) / TILE_SIZE), gy: Math.floor((y + height - inset) / TILE_SIZE) },
    { gx: Math.floor((x + width - inset) / TILE_SIZE), gy: Math.floor((y + height - inset) / TILE_SIZE) },
  ];
  if (!corners.every((c) => canOccupyTile(tiles, c.gx, c.gy, options))) return false;
  if (options.blockedRects && options.blockedRects.length > 0 && !options.canFly) {
    const bInset = Math.max(0, options.barrierInsetPx ?? 0);
    const bx = x + bInset;
    const by = y + bInset;
    const bw = Math.max(1, width - bInset * 2);
    const bh = Math.max(1, height - bInset * 2);
    for (const blocker of options.blockedRects) {
      if (getRectOverlapArea(bx, by, bw, bh, blocker) > 0) return false;
    }
  }
  return true;
}

/**
 * Returns true if any corner of the inset entity rectangle still overlaps tile (gx, gy),
 * matching the exact corner-grid bounds used by canOccupyRect.
 */
export function doesRectOverlapTile(
  x: number,
  y: number,
  width: number,
  height: number,
  gx: number,
  gy: number,
  insetPx = 2
): boolean {
  const minGx = Math.floor((x + insetPx) / TILE_SIZE);
  const maxGx = Math.floor((x + width - insetPx) / TILE_SIZE);
  const minGy = Math.floor((y + insetPx) / TILE_SIZE);
  const maxGy = Math.floor((y + height - insetPx) / TILE_SIZE);
  return gx >= minGx && gx <= maxGx && gy >= minGy && gy <= maxGy;
}

export interface EntitySpawnOptions {
  canFly?: boolean;
  bombs?: BombEntity[];
  blockedTiles?: ReadonlySet<string>;
  requireEscapeRoute?: boolean;
}

export const PLAYER_SPAWN_SAFE_RADIUS_TILES = 4;

/** True only when a candidate is at least the required radial distance from every level-start player position. */
export function isOutsidePlayerSpawnSafetyZones(
  gx: number,
  gy: number,
  spawnZones: readonly GridPoint[],
  minDistance = PLAYER_SPAWN_SAFE_RADIUS_TILES
): boolean {
  if (!Number.isFinite(gx) || !Number.isFinite(gy) || !Number.isFinite(minDistance)) return false;
  const radius = Math.max(0, minDistance);
  return spawnZones.every(
    (spawn) =>
      Number.isFinite(spawn.x) &&
      Number.isFinite(spawn.y) &&
      Math.hypot(gx - spawn.x, gy - spawn.y) >= radius
  );
}

/** Builds the immutable set of map tiles protected around the players' starting positions. */
export function getPlayerSpawnSafetyZoneBlockedTiles(
  spawnZones: readonly GridPoint[],
  gridWidth: number,
  gridHeight: number,
  minDistance = PLAYER_SPAWN_SAFE_RADIUS_TILES
): Set<string> {
  const blocked = new Set<string>();
  if (spawnZones.length === 0 || !Number.isFinite(minDistance) || minDistance <= 0) return blocked;

  for (let gy = 1; gy < gridHeight - 1; gy++) {
    for (let gx = 1; gx < gridWidth - 1; gx++) {
      if (!isOutsidePlayerSpawnSafetyZones(gx, gy, spawnZones, minDistance)) {
        blocked.add(`${gx},${gy}`);
      }
    }
  }
  return blocked;
}

/** True only when an entity can spawn on the tile and has a usable exit. */
export function isSafeEntitySpawnTile(
  tiles: TileType[][],
  gx: number,
  gy: number,
  width: number,
  height: number,
  options: EntitySpawnOptions = {}
): boolean {
  const gridHeight = tiles.length;
  const gridWidth = tiles[0]?.length ?? 0;
  if (gx <= 0 || gy <= 0 || gx >= gridWidth - 1 || gy >= gridHeight - 1) return false;
  if (tiles[gy]?.[gx] !== TileType.EMPTY) return false;

  const blockedTiles = options.blockedTiles;
  const tileKey = (x: number, y: number): string => `${x},${y}`;
  if (blockedTiles?.has(tileKey(gx, gy))) return false;

  const spawnX = gx * TILE_SIZE + (TILE_SIZE - width) / 2;
  const spawnY = gy * TILE_SIZE + (TILE_SIZE - height) / 2;
  const movementOptions = {
    canFly: options.canFly ?? false,
    bombs: options.bombs ?? [],
    blockedTileKeys: blockedTiles,
  };
  if (!canOccupyRect(tiles, spawnX, spawnY, width, height, movementOptions)) return false;
  if (options.requireEscapeRoute === false) return true;

  const exits = [
    { x: gx, y: gy - 1 },
    { x: gx, y: gy + 1 },
    { x: gx - 1, y: gy },
    { x: gx + 1, y: gy },
  ];
  return exits.some((exit) => {
    if (blockedTiles?.has(tileKey(exit.x, exit.y))) return false;
    return canOccupyRect(
      tiles,
      exit.x * TILE_SIZE + (TILE_SIZE - width) / 2,
      exit.y * TILE_SIZE + (TILE_SIZE - height) / 2,
      width,
      height,
      movementOptions
    );
  });
}

/** Finds the nearest valid spawn location, preferring the requested tile. */
export function findSafeEntitySpawnTile(
  tiles: TileType[][],
  preferred: GridPoint,
  width: number,
  height: number,
  options: EntitySpawnOptions = {}
): GridPoint | null {
  const candidates: GridPoint[] = [];
  for (let gy = 1; gy < tiles.length - 1; gy++) {
    for (let gx = 1; gx < (tiles[0]?.length ?? 0) - 1; gx++) {
      if (isSafeEntitySpawnTile(tiles, gx, gy, width, height, options)) {
        candidates.push({ x: gx, y: gy });
      }
    }
  }

  candidates.sort((a, b) => {
    const distA = Math.abs(a.x - preferred.x) + Math.abs(a.y - preferred.y);
    const distB = Math.abs(b.x - preferred.x) + Math.abs(b.y - preferred.y);
    return distA - distB || a.y - b.y || a.x - b.x;
  });
  return candidates[0] ?? null;
}

function resolveLaneOpenSpan(params: {
  axis: 'x' | 'y';
  lane: number;
  mainMin: number;
  mainMax: number;
  perpSize: number;
  barrierInsetPx: number;
  blockedRects: readonly MovementBlockingRect[];
}): { openStart: number; openEnd: number; center: number } {
  const { axis, lane, mainMin, mainMax, perpSize, barrierInsetPx, blockedRects } = params;
  let openStart = lane * TILE_SIZE;
  let openEnd = (lane + 1) * TILE_SIZE;

  for (const b of blockedRects) {
    const bMainMin = (axis === 'x' ? b.x : b.y) - barrierInsetPx;
    const bMainMax = (axis === 'x' ? b.x + b.width : b.y + b.height) + barrierInsetPx;
    if (bMainMax <= mainMin + 0.5 || bMainMin >= mainMax - 0.5) continue;

    const bPerpMin = (axis === 'x' ? b.y : b.x) - barrierInsetPx;
    const bPerpMax = (axis === 'x' ? b.y + b.height : b.x + b.width) + barrierInsetPx;
    if (bPerpMax <= openStart || bPerpMin >= openEnd) continue;

    if (bPerpMin <= openStart + 0.5 && bPerpMax > openStart) {
      openStart = Math.max(openStart, bPerpMax);
    } else if (bPerpMax >= openEnd - 0.5 && bPerpMin < openEnd) {
      openEnd = Math.min(openEnd, bPerpMin);
    } else if (bPerpMin - openStart >= openEnd - bPerpMax) {
      openEnd = Math.min(openEnd, bPerpMin);
    } else {
      openStart = Math.max(openStart, bPerpMax);
    }
  }

  const center =
    openEnd - openStart >= perpSize
      ? (openStart + openEnd) / 2
      : (lane + 0.5) * TILE_SIZE;
  return { openStart, openEnd, center };
}

function moveSingleSubStep(params: {
  tiles: TileType[][];
  x: number;
  y: number;
  width: number;
  height: number;
  dx: number;
  dy: number;
  stepPx: number;
  assistMarginPx: number;
  bombs: BombEntity[];
  ignoreBombIds: Set<string>;
  insetPx: number;
  ignoreBlocks?: boolean;
  barrierInsetPx?: number;
  blockedRects?: readonly MovementBlockingRect[];
  blockedTileKeys?: ReadonlySet<string>;
  solidPropKeys?: ReadonlySet<string>;
}): { x: number; y: number; moved: boolean; slidCorner: boolean; hitBomb: BombEntity | null; hitBombDir: Direction | null } {
  const {
    tiles,
    width,
    height,
    dx,
    dy,
    stepPx,
    assistMarginPx,
    bombs,
    ignoreBombIds,
    insetPx,
    ignoreBlocks,
    barrierInsetPx = 0,
    blockedTileKeys,
    solidPropKeys,
  } = params;
  const { x, y } = params;
  const blockedRects = params.blockedRects ?? [];
  const opts = { canFly: false, ignoreBlocks, bombs, ignoreBombIds, insetPx, barrierInsetPx, blockedTileKeys, solidPropKeys };
  const canOccupyPosition = (candidateX: number, candidateY: number): boolean => {
    if (!canOccupyRect(tiles, candidateX, candidateY, width, height, opts)) return false;
    const bx = candidateX + barrierInsetPx;
    const by = candidateY + barrierInsetPx;
    const bw = Math.max(1, width - barrierInsetPx * 2);
    const bh = Math.max(1, height - barrierInsetPx * 2);
    const curBx = x + barrierInsetPx;
    const curBy = y + barrierInsetPx;
    for (const blocker of blockedRects) {
      const nextOverlap = getRectOverlapArea(bx, by, bw, bh, blocker);
      if (nextOverlap <= 0) continue;
      const currentOverlap = getRectOverlapArea(curBx, curBy, bw, bh, blocker);
      // Allow movement only if it strictly reduces an existing overlap (e.g. an enemy walked into the entity).
      if (currentOverlap <= 0 || nextOverlap >= currentOverlap - 0.01) return false;
    }
    return true;
  };
  const axis: 'x' | 'y' = dx !== 0 ? 'x' : 'y';
  const delta = (axis === 'x' ? dx : dy) * stepPx;
  const nextX = axis === 'x' ? x + delta : x;
  const nextY = axis === 'y' ? y + delta : y;
  const mainMin = axis === 'x' ? Math.min(x, nextX) + barrierInsetPx : Math.min(y, nextY) + barrierInsetPx;
  const mainMax =
    axis === 'x'
      ? Math.max(x, nextX) + width - barrierInsetPx
      : Math.max(y, nextY) + height - barrierInsetPx;

  // Case A: Forward movement succeeds cleanly — gently center within the actual unobstructed corridor span
  if (canOccupyPosition(nextX, nextY)) {
    const margin = Math.max(0, assistMarginPx);
    if (margin > 0) {
      const softLimit = Math.min(margin, 9);
      const perpSize = axis === 'x' ? height : width;
      const curPerpCenter = axis === 'x' ? y + height / 2 : x + width / 2;
      const curLane = Math.floor(curPerpCenter / TILE_SIZE);
      const span = resolveLaneOpenSpan({
        axis,
        lane: curLane,
        mainMin,
        mainMax,
        perpSize,
        barrierInsetPx,
        blockedRects,
      });
      const error = span.center - curPerpCenter;
      if (Math.abs(error) > 0.45 && Math.abs(error) <= softLimit) {
        const correction =
          Math.abs(error) <= stepPx * 0.4
            ? error
            : Math.sign(error) * stepPx * 0.4;
        const centeredX = axis === 'x' ? nextX : x + correction;
        const centeredY = axis === 'x' ? y + correction : nextY;
        if (canOccupyPosition(centeredX, centeredY)) {
          return { x: centeredX, y: centeredY, moved: true, slidCorner: false, hitBomb: null, hitBombDir: null };
        }
      }
    }
    return { x: nextX, y: nextY, moved: true, slidCorner: false, hitBomb: null, hitBombDir: null };
  }

  // Case B: Clipped a tile corner, terrain curb, or bomb ahead. Detect direct IDLE bomb contact first for KICK.
  const leadEdgeX = axis === 'x' ? (delta > 0 ? nextX + width - insetPx : nextX + insetPx) : nextX + width / 2;
  const leadEdgeY = axis === 'y' ? (delta > 0 ? nextY + height - insetPx : nextY + insetPx) : nextY + height / 2;
  const leadGx = Math.floor(leadEdgeX / TILE_SIZE);
  const leadGy = Math.floor(leadEdgeY / TILE_SIZE);
  const curGx = Math.floor((x + width / 2) / TILE_SIZE);
  const curGy = Math.floor((y + height / 2) / TILE_SIZE);
  const frontGx = curGx + dx;
  const frontGy = curGy + dy;
  const hitBombDir: Direction = axis === 'x'
    ? (delta > 0 ? 'right' : 'left')
    : (delta > 0 ? 'down' : 'up');

  const curLaneCenterX = (curGx + 0.5) * TILE_SIZE;
  const curLaneCenterY = (curGy + 0.5) * TILE_SIZE;
  const alignedWithCurrentLane =
    axis === 'x'
      ? Math.abs(y + height / 2 - curLaneCenterY) <= 12
      : Math.abs(x + width / 2 - curLaneCenterX) <= 12;

  const frontBomb = !ignoreBlocks
    ? bombs.find(
        (b) =>
          b.state === 'IDLE' &&
          !ignoreBombIds.has(b.id) &&
          b.gx === frontGx &&
          b.gy === frontGy
      )
    : undefined;
  if (frontBomb && alignedWithCurrentLane) {
    return {
      x,
      y,
      moved: false,
      slidCorner: false,
      hitBomb: frontBomb,
      hitBombDir,
    };
  }

  // Smooth arcade corner-sliding: align perpendicular into any open tile/curb/railing corridor within margin
  const margin = Math.max(0, assistMarginPx);
  if (margin > 0) {
    const perpSize = axis === 'x' ? height : width;
    const maxCornerDist = margin + Math.max(0, (TILE_SIZE - perpSize) / 2);
    const curPerpPos = axis === 'x' ? y : x;
    const curPerpCenter = curPerpPos + perpSize / 2;
    const curLane = axis === 'x' ? curGy : curGx;

    const candidateTargets: Array<{ targetCenter: number; error: number }> = [];
    for (const lane of [curLane, curLane - 1, curLane + 1]) {
      const span = resolveLaneOpenSpan({
        axis,
        lane,
        mainMin,
        mainMax,
        perpSize,
        barrierInsetPx,
        blockedRects,
      });
      const tileCenter = (lane + 0.5) * TILE_SIZE;
      const centersToTry =
        Math.abs(span.center - tileCenter) > 0.5
          ? [span.center, tileCenter]
          : [span.center];
      if (span.openEnd - span.openStart >= perpSize) {
        const minValidCenter = span.openStart + perpSize / 2;
        const maxValidCenter = span.openEnd - perpSize / 2;
        const clampedCenter = Math.max(minValidCenter, Math.min(maxValidCenter, curPerpCenter));
        if (Math.abs(clampedCenter - span.center) > 0.5) {
          centersToTry.push(clampedCenter);
        }
      }
      for (const tc of centersToTry) {
        const err = tc - curPerpCenter;
        if (Math.abs(err) > 0.15 && Math.abs(err) <= maxCornerDist) {
          candidateTargets.push({ targetCenter: tc, error: err });
        }
      }
    }

    candidateTargets.sort((a, b) => Math.abs(a.error) - Math.abs(b.error));

    for (const cand of candidateTargets) {
      const alignedPerpPos = cand.targetCenter - perpSize / 2;
      const corridorOpen =
        axis === 'x'
          ? canOccupyPosition(nextX, alignedPerpPos)
          : canOccupyPosition(alignedPerpPos, nextY);
      if (!corridorOpen) continue;

      const slidPerp =
        Math.abs(cand.error) <= stepPx
          ? alignedPerpPos
          : curPerpPos + Math.sign(cand.error) * stepPx;
      const slidX = axis === 'x' ? x : slidPerp;
      const slidY = axis === 'x' ? slidPerp : y;

      if (!canOccupyPosition(slidX, slidY)) continue;

      const hookX = axis === 'x' ? nextX : slidX;
      const hookY = axis === 'x' ? slidY : nextY;
      if (canOccupyPosition(hookX, hookY)) {
        return { x: hookX, y: hookY, moved: true, slidCorner: true, hitBomb: null, hitBombDir: null };
      }

      return { x: slidX, y: slidY, moved: true, slidCorner: true, hitBomb: null, hitBombDir: null };
    }
  }

  const bumped = !ignoreBlocks
    ? bombs.find(
        (b) =>
          b.state === 'IDLE' &&
          !ignoreBombIds.has(b.id) &&
          ((b.gx === leadGx && b.gy === leadGy) || (b.gx === frontGx && b.gy === frontGy))
      )
    : undefined;

  return {
    x,
    y,
    moved: false,
    slidCorner: false,
    hitBomb: bumped ?? null,
    hitBombDir: bumped ? hitBombDir : null,
  };
}

export function movePlayerWithCornerAssist(params: {
  tiles: TileType[][];
  x: number;
  y: number;
  width: number;
  height: number;
  dx: number;
  dy: number;
  stepPx: number;
  assistMarginPx: number;
  bombs: BombEntity[];
  ignoreBombIds: Set<string>;
  insetPx?: number;
  ignoreBlocks?: boolean;
  barrierInsetPx?: number;
  blockedRects?: readonly MovementBlockingRect[];
  blockedTileKeys?: ReadonlySet<string>;
  solidPropKeys?: ReadonlySet<string>;
}): { x: number; y: number; moved: boolean; slidCorner?: boolean; hitBomb: BombEntity | null; hitBombDir: Direction | null } {
  const { tiles, width, height, stepPx, assistMarginPx, bombs, ignoreBombIds } = params;
  let { x, y, dx, dy } = params;

  // Strictly 4-way cardinal movement: never allow diagonal ("cruzado") motion
  if (Math.abs(dx) > 0 && Math.abs(dy) > 0) {
    if (Math.abs(dx) >= Math.abs(dy)) {
      dy = 0;
    } else {
      dx = 0;
    }
  }
  if (dx !== 0) dx = Math.sign(dx);
  if (dy !== 0) dy = Math.sign(dy);

  if ((dx === 0 && dy === 0) || stepPx <= 0) {
    return { x, y, moved: false, slidCorner: false, hitBomb: null, hitBombDir: null };
  }

  const insetPx = params.insetPx ?? 2;
  // Sub-step high speeds (e.g. 3x mount speed) in <=6px increments so corner-glide stays silky and never tunnels
  const subSteps = Math.max(1, Math.ceil(stepPx / 6));
  const subStepPx = stepPx / subSteps;

  let anyMoved = false;
  let anySlidCorner = false;
  let firstHitBomb: BombEntity | null = null;
  let firstHitBombDir: Direction | null = null;

  for (let i = 0; i < subSteps; i++) {
    const res = moveSingleSubStep({
      tiles,
      x,
      y,
      width,
      height,
      dx,
      dy,
      stepPx: subStepPx,
      assistMarginPx,
      bombs,
      ignoreBombIds,
      insetPx,
      ignoreBlocks: params.ignoreBlocks,
      barrierInsetPx: params.barrierInsetPx,
      blockedRects: params.blockedRects,
      blockedTileKeys: params.blockedTileKeys,
      solidPropKeys: params.solidPropKeys,
    });
    x = res.x;
    y = res.y;
    if (res.moved) anyMoved = true;
    if (res.slidCorner) anySlidCorner = true;
    if (res.hitBomb && !firstHitBomb) {
      firstHitBomb = res.hitBomb;
      firstHitBombDir = res.hitBombDir;
      break;
    }
    if (!res.moved) break;
  }

  return {
    x,
    y,
    moved: anyMoved,
    slidCorner: anySlidCorner,
    hitBomb: firstHitBomb,
    hitBombDir: firstHitBombDir,
  };
}

/**
/**
 * Checks whether a boss rectangle lies strictly within playable interior bounds
 * (never outside the outer perimeter frame or inside void cutouts), while freely
 * passing through interior TileType.WALL pillars, TileType.BLOCKs, bombs, and curbs.
 */
export function canBossOccupyRect(
  tiles: readonly (readonly TileType[])[],
  x: number,
  y: number,
  width: number,
  height: number,
  options: {
    insetPx?: number;
    voidMask?: readonly (readonly boolean[])[];
  } = {}
): boolean {
  const gridH = tiles.length;
  const gridW = tiles[0]?.length ?? 0;
  if (gridW < 3 || gridH < 3) return false;

  const inset = options.insetPx ?? 2;
  const voidMask = options.voidMask;
  const minX = x + inset;
  const maxX = x + width - inset;
  const minY = y + inset;
  const maxY = y + height - inset;

  const minGx = Math.floor(minX / TILE_SIZE);
  const maxGx = Math.floor(maxX / TILE_SIZE);
  const minGy = Math.floor(minY / TILE_SIZE);
  const maxGy = Math.floor(maxY / TILE_SIZE);

  if (minGx < 1 || minGy < 1 || maxGx > gridW - 2 || maxGy > gridH - 2) {
    return false;
  }

  if (voidMask) {
    for (let gy = minGy; gy <= maxGy; gy++) {
      const vRow = voidMask[gy];
      if (!vRow) continue;
      for (let gx = minGx; gx <= maxGx; gx++) {
        if (vRow[gx]) return false;
      }
    }
  }
  return true;
}

/**
 * Returns true if any interior part of the boss hitbox is currently overlapping a solid WALL tile.
 */
export function isBossOverWall(
  tiles: readonly (readonly TileType[])[],
  x: number,
  y: number,
  width: number,
  height: number,
  insetPx = 4
): boolean {
  const gridH = tiles.length;
  const gridW = tiles[0]?.length ?? 0;
  if (gridW === 0 || gridH === 0) return false;
  const minGx = Math.max(0, Math.floor((x + insetPx) / TILE_SIZE));
  const maxGx = Math.min(gridW - 1, Math.floor((x + width - insetPx) / TILE_SIZE));
  const minGy = Math.max(0, Math.floor((y + insetPx) / TILE_SIZE));
  const maxGy = Math.min(gridH - 1, Math.floor((y + height - insetPx) / TILE_SIZE));
  for (let gy = minGy; gy <= maxGy; gy++) {
    const row = tiles[gy];
    if (!row) continue;
    for (let gx = minGx; gx <= maxGx; gx++) {
      if (row[gx] === TileType.WALL) return true;
    }
  }
  return false;
}

/**
 * Sweeps from (x, y) to (targetCenterX - width/2, targetCenterY - height/2) to verify
 * a boss can glide directly across interior walls/corridors without crossing outer borders or void cutouts.
 */
export function canBossWalkDirect(
  tiles: readonly (readonly TileType[])[],
  x: number,
  y: number,
  width: number,
  height: number,
  targetCenterX: number,
  targetCenterY: number,
  voidMask?: readonly (readonly boolean[])[]
): boolean {
  const targetX = targetCenterX - width / 2;
  const targetY = targetCenterY - height / 2;
  const dx = targetX - x;
  const dy = targetY - y;
  const dist = Math.hypot(dx, dy);
  if (dist <= 1) {
    return canBossOccupyRect(tiles, targetX, targetY, width, height, { voidMask });
  }
  const stepSize = TILE_SIZE * 0.4;
  const steps = Math.max(1, Math.ceil(dist / stepSize));
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    if (!canBossOccupyRect(tiles, x + dx * t, y + dy * t, width, height, { voidMask })) {
      return false;
    }
  }
  return true;
}

/**
 * Moves a boss smoothly along any 2D vector (moveVecX, moveVecY), phasing cleanly through
 * interior walls/blocks/curbs while sliding smoothly along outer arena boundaries and void cutouts.
 */
export function moveBossSmoothly(params: {
  tiles: readonly (readonly TileType[])[];
  x: number;
  y: number;
  width: number;
  height: number;
  moveVecX: number;
  moveVecY: number;
  stepPx: number;
  voidMask?: readonly (readonly boolean[])[];
  insetPx?: number;
}): { x: number; y: number; moved: boolean; movedDist: number; isOverWall: boolean } {
  const { tiles, width, height, moveVecX, moveVecY, stepPx, voidMask, insetPx = 2 } = params;
  let { x, y } = params;
  const mag = Math.hypot(moveVecX, moveVecY);
  if (mag <= 1e-6 || stepPx <= 0) {
    return {
      x,
      y,
      moved: false,
      movedDist: 0,
      isOverWall: isBossOverWall(tiles, x, y, width, height),
    };
  }

  const vx = moveVecX / mag;
  const vy = moveVecY / mag;
  const startX = x;
  const startY = y;

  // Sub-step large moves (e.g. high-speed lunge) so corners never tunnel into void cutouts
  const maxSubStep = 8;
  const subSteps = Math.max(1, Math.ceil(stepPx / maxSubStep));
  const dtStep = stepPx / subSteps;

  for (let s = 0; s < subSteps; s++) {
    const nx = x + vx * dtStep;
    const ny = y + vy * dtStep;
    if (canBossOccupyRect(tiles, nx, ny, width, height, { insetPx, voidMask })) {
      x = nx;
      y = ny;
      continue;
    }

    let slid = false;
    // Slide along X or Y with full step magnitude when deflected by outer border or void boundary
    if (Math.abs(vx) > 0.05) {
      const slideX = x + Math.sign(vx) * dtStep;
      if (canBossOccupyRect(tiles, slideX, y, width, height, { insetPx, voidMask })) {
        x = slideX;
        slid = true;
      }
    }
    if (Math.abs(vy) > 0.05) {
      const slideY = y + Math.sign(vy) * dtStep;
      if (canBossOccupyRect(tiles, x, slideY, width, height, { insetPx, voidMask })) {
        y = slideY;
        slid = true;
      }
    }

    // If clamped completely off playable space (e.g., spawned/pushed near edge), clamp gently inside
    if (!slid && !canBossOccupyRect(tiles, x, y, width, height, { insetPx, voidMask })) {
      const gridH = tiles.length;
      const gridW = tiles[0]?.length ?? 0;
      const minBoundX = TILE_SIZE - insetPx + 1;
      const maxBoundX = Math.max(minBoundX, (gridW - 1) * TILE_SIZE - width + insetPx - 1);
      const minBoundY = TILE_SIZE - insetPx + 1;
      const maxBoundY = Math.max(minBoundY, (gridH - 1) * TILE_SIZE - height + insetPx - 1);
      x = Math.max(minBoundX, Math.min(maxBoundX, x));
      y = Math.max(minBoundY, Math.min(maxBoundY, y));
    }
  }

  const movedDist = Math.hypot(x - startX, y - startY);
  return {
    x,
    y,
    moved: movedDist > 0.05,
    movedDist,
    isOverWall: isBossOverWall(tiles, x, y, width, height),
  };
}

/**
 * Finds the next tile (plus optional smoothed lookahead steer target) along the shortest path for a boss.
 * When `allowWalls` is true, bosses can traverse interior TileType.WALL pillars seamlessly
 * (with mild `wallStepCost` so parallel open lanes feel natural while wall-cuts ambush the player),
 * while always staying inside outer arena bounds and outside void cutouts.
 */
export function findBossPathNextStep(
  tiles: readonly (readonly TileType[])[],
  start: GridPoint,
  goal: GridPoint,
  options: {
    blockedTileKeys?: ReadonlySet<string>;
    canCrossEdge?: (fromX: number, fromY: number, dir: Direction) => boolean;
    blockStepCost?: number;
    allowWalls?: boolean;
    wallStepCost?: number;
    hazardStepCost?: number;
    voidMask?: readonly (readonly boolean[])[];
  } = {}
): { nextTile: GridPoint; dir: Direction; cost: number; steerTile?: GridPoint } | null {
  const height = tiles.length;
  const width = tiles[0]?.length ?? 0;
  if (width === 0 || height === 0) return null;
  if (start.x === goal.x && start.y === goal.y) return null;

  const allowWalls = Boolean(options.allowWalls);
  const voidMask = options.voidMask;
  const inBounds = (x: number, y: number): boolean =>
    allowWalls
      ? x >= 1 && y >= 1 && x < width - 1 && y < height - 1 && !voidMask?.[y]?.[x]
      : x >= 0 && y >= 0 && x < width && y < height;

  if (!inBounds(start.x, start.y) || !inBounds(goal.x, goal.y)) return null;
  if (!allowWalls && tiles[goal.y]?.[goal.x] === TileType.WALL) return null;

  const blockCost = options.blockStepCost ?? (allowWalls ? 1.18 : 1.45);
  const wallCost = options.wallStepCost ?? 1.28;
  const hazardCost = options.hazardStepCost;
  const total = width * height;
  const dist = new Float64Array(total);
  dist.fill(Infinity);
  const parent = new Int32Array(total);
  parent.fill(-1);
  const visited = new Uint8Array(total);

  const startIdx = start.y * width + start.x;
  const goalIdx = goal.y * width + goal.x;
  dist[startIdx] = 0;

  // Binary min-heap for fast pathfinding even on large multi-room arenas
  const heap: number[] = [startIdx];
  const pushHeap = (idx: number): void => {
    heap.push(idx);
    let i = heap.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (dist[heap[p]] <= dist[heap[i]]) break;
      const tmp = heap[p];
      heap[p] = heap[i];
      heap[i] = tmp;
      i = p;
    }
  };
  const popHeap = (): number => {
    const top = heap[0];
    const last = heap.pop()!;
    if (heap.length > 0) {
      heap[0] = last;
      let i = 0;
      const n = heap.length;
      while (true) {
        const l = i * 2 + 1;
        const r = l + 1;
        let smallest = i;
        if (l < n && dist[heap[l]] < dist[heap[smallest]]) smallest = l;
        if (r < n && dist[heap[r]] < dist[heap[smallest]]) smallest = r;
        if (smallest === i) break;
        const tmp = heap[i];
        heap[i] = heap[smallest];
        heap[smallest] = tmp;
        i = smallest;
      }
    }
    return top;
  };

  while (heap.length > 0) {
    const currIdx = popHeap();
    if (visited[currIdx]) continue;
    visited[currIdx] = 1;
    if (currIdx === goalIdx) break;

    const bestDist = dist[currIdx];
    const cx = currIdx % width;
    const cy = Math.floor(currIdx / width);

    for (const step of BOT_CARDINAL_STEPS) {
      const nx = cx + step.dx;
      const ny = cy + step.dy;
      if (!inBounds(nx, ny)) continue;
      const tile = tiles[ny][nx];
      if (!allowWalls && tile === TileType.WALL) continue;
      const isHazard = Boolean(options.blockedTileKeys?.has(`${nx},${ny}`));
      if (isHazard && hazardCost === undefined) continue;
      if (!allowWalls && options.canCrossEdge && !options.canCrossEdge(cx, cy, step.dir)) continue;

      const nIdx = ny * width + nx;
      if (visited[nIdx]) continue;
      let stepCost = tile === TileType.WALL ? wallCost : tile === TileType.BLOCK ? blockCost : 1;
      if (isHazard && hazardCost !== undefined) {
        stepCost = Math.max(stepCost, hazardCost);
      }
      const nextCost = bestDist + stepCost;
      if (nextCost < dist[nIdx]) {
        dist[nIdx] = nextCost;
        parent[nIdx] = currIdx;
        pushHeap(nIdx);
      }
    }
  }

  if (!Number.isFinite(dist[goalIdx]) || parent[goalIdx] === -1) {
    return null;
  }

  // Reconstruct chain from start -> goal to support smooth diagonal lookahead steering
  const chain: number[] = [];
  let trace = goalIdx;
  while (trace !== -1 && trace !== startIdx) {
    chain.push(trace);
    trace = parent[trace];
  }
  if (chain.length === 0) return null;
  chain.reverse();

  const firstIdx = chain[0];
  const nx = firstIdx % width;
  const ny = Math.floor(firstIdx / width);
  const dx = nx - start.x;
  const dy = ny - start.y;
  const dir: Direction =
    dx > 0 ? 'right' : dx < 0 ? 'left' : dy > 0 ? 'down' : 'up';

  // Pick furthest lookahead tile along the shortest path reachable via direct void-safe line
  let steerIdx = firstIdx;
  if (allowWalls && chain.length > 1) {
    const startCenterX = (start.x + 0.5) * TILE_SIZE;
    const startCenterY = (start.y + 0.5) * TILE_SIZE;
    const limit = Math.min(chain.length - 1, 7);
    for (let k = limit; k >= 1; k--) {
      const cIdx = chain[k];
      const tx = cIdx % width;
      const ty = Math.floor(cIdx / width);
      if (
        canBossWalkDirect(
          tiles,
          startCenterX - 16,
          startCenterY - 16,
          32,
          32,
          (tx + 0.5) * TILE_SIZE,
          (ty + 0.5) * TILE_SIZE,
          voidMask
        )
      ) {
        steerIdx = cIdx;
        break;
      }
    }
  }

  return {
    nextTile: { x: nx, y: ny },
    dir,
    cost: dist[goalIdx],
    steerTile: { x: steerIdx % width, y: Math.floor(steerIdx / width) },
  };
}

/**
 * Picks a reachable stalk patrol tile for a boss.
 * When `allowWalls` is enabled, bosses can roam across the entire playable island (cutting across
 * interior walls) and optionally bias toward tiles near `preferNear` to maintain corridor pressure.
 */
export function findReachableBossStalkTile(
  tiles: readonly (readonly TileType[])[],
  start: GridPoint,
  options: {
    blockedTileKeys?: ReadonlySet<string>;
    canCrossEdge?: (fromX: number, fromY: number, dir: Direction) => boolean;
    minManhattanDist?: number;
    rng?: () => number;
    allowWalls?: boolean;
    voidMask?: readonly (readonly boolean[])[];
    preferNear?: GridPoint | null;
  } = {}
): GridPoint {
  const height = tiles.length;
  const width = tiles[0]?.length ?? 0;
  if (width === 0 || height === 0) return start;
  const rng = options.rng ?? Math.random;
  const minDist = options.minManhattanDist ?? 3;
  const allowWalls = Boolean(options.allowWalls);
  const voidMask = options.voidMask;

  const reachable = getBotReachableDistanceMap(
    start,
    width,
    height,
    (x, y) =>
      allowWalls
        ? x >= 1 && y >= 1 && x < width - 1 && y < height - 1 && !voidMask?.[y]?.[x]
        : tiles[y]?.[x] !== TileType.WALL,
    allowWalls ? undefined : options.blockedTileKeys,
    allowWalls ? undefined : options.canCrossEdge
  );

  const preferred: GridPoint[] = [];
  const nearPlayerPool: GridPoint[] = [];
  const fallback: GridPoint[] = [];
  const near = options.preferNear;
  for (const [key, d] of reachable.entries()) {
    if (d <= 0) continue;
    const comma = key.indexOf(',');
    const gx = Number(key.slice(0, comma));
    const gy = Number(key.slice(comma + 1));
    if (gx <= 0 || gy <= 0 || gx >= width - 1 || gy >= height - 1) continue;
    if (voidMask?.[gy]?.[gx]) continue;
    const isHazard = Boolean(options.blockedTileKeys?.has(key));
    if (!isHazard && d >= minDist && tiles[gy]?.[gx] === TileType.EMPTY) {
      const pt = { x: gx, y: gy };
      preferred.push(pt);
      if (near) {
        const distNear = Math.abs(gx - near.x) + Math.abs(gy - near.y);
        if (distNear >= 2 && distNear <= 8) {
          nearPlayerPool.push(pt);
        }
      }
    } else if (!isHazard && d >= 1 && tiles[gy]?.[gx] !== TileType.WALL) {
      fallback.push({ x: gx, y: gy });
    }
  }

  const pool =
    nearPlayerPool.length > 0 && rng() < 0.78
      ? nearPlayerPool
      : preferred.length > 0
        ? preferred
        : fallback;
  if (pool.length === 0) return start;
  return pool[Math.floor(rng() * pool.length)];
}

export function findMountJumpLandingTile(
  tiles: TileType[][],
  bombs: BombEntity[],
  startGx: number,
  startGy: number,
  dx: number,
  dy: number,
  maxDistance = 3,
  blockedTileKeys?: ReadonlySet<string>
): GridPoint {
  const height = tiles.length;
  const width = tiles[0]?.length ?? 0;
  let fallback: GridPoint = { x: startGx, y: startGy };
  let preferred: GridPoint | null = null;

  for (let step = 1; step <= maxDistance; step++) {
    const rawX = startGx + dx * step;
    const rawY = startGy + dy * step;
    if (rawX < 1 || rawY < 1 || rawX > width - 2 || rawY > height - 2) break;
    const tile = tiles[rawY]?.[rawX];
    if (tile === TileType.WALL) break;
    const hasBomb = bombs.some((b) => b.state !== 'CARRIED' && b.state !== 'THROWN' && b.gx === rawX && b.gy === rawY);
    const isHazard = blockedTileKeys?.has(`${rawX},${rawY}`) ?? false;
    if (tile !== TileType.BLOCK && !hasBomb && !isHazard) {
      if (step === 1) fallback = { x: rawX, y: rawY };
      if (step === 2) {
        preferred = { x: rawX, y: rawY };
        break;
      }
      if (!preferred && step === 3) {
        preferred = { x: rawX, y: rawY };
      }
    }
  }

  return preferred ?? fallback;
}

export function findTrampolineLandingTile(
  tiles: TileType[][],
  bombs: BombEntity[],
  startGx: number,
  startGy: number,
  dx: number,
  dy: number,
  maxDistance = 3,
  blockedTileKeys?: ReadonlySet<string>
): GridPoint {
  const primary = findMountJumpLandingTile(tiles, bombs, startGx, startGy, dx, dy, maxDistance, blockedTileKeys);
  if (primary.x !== startGx || primary.y !== startGy) {
    return primary;
  }

  // If the primary direction is immediately blocked by a wall or edge, check perpendicular then opposite directions
  const fallbacks: Array<{ dx: number; dy: number }> = [
    { dx: -dy, dy: dx },
    { dx: dy, dy: -dx },
    { dx: -dx, dy: -dy },
  ];
  for (const dir of fallbacks) {
    const candidate = findMountJumpLandingTile(tiles, bombs, startGx, startGy, dir.dx, dir.dy, maxDistance, blockedTileKeys);
    if (candidate.x !== startGx || candidate.y !== startGy) {
      return candidate;
    }
  }

  return { x: startGx, y: startGy };
}

export function findThrowLandingTile(
  tiles: TileType[][],
  bombs: BombEntity[],
  startGx: number,
  startGy: number,
  dx: number,
  dy: number,
  distance: number,
  blockedTileKeys?: ReadonlySet<string>
): GridPoint {
  const height = tiles.length;
  const width = tiles[0]?.length ?? 0;
  let tx = startGx;
  let ty = startGy;

  for (let step = 1; step <= distance; step++) {
    const rawX = startGx + dx * step;
    const rawY = startGy + dy * step;
    if (rawX < 1 || rawY < 1 || rawX > width - 2 || rawY > height - 2) break;
    const tile = tiles[rawY]?.[rawX];
    const hasBomb = bombs.some((b) => b.state !== 'CARRIED' && b.state !== 'THROWN' && b.gx === rawX && b.gy === rawY);
    const isHazard = blockedTileKeys?.has(`${rawX},${rawY}`) ?? false;
    if (tile !== TileType.WALL && tile !== TileType.BLOCK && !hasBomb && !isHazard) {
      tx = rawX;
      ty = rawY;
    }
  }
  return { x: tx, y: ty };
}

/**
 * Finds a random valid landing tile across the map for a bomb launched by a geyser.
 * - Must be an empty walkable floor tile (TileType.EMPTY & not blocked/hazard).
 * - Must NOT be a destructible block (TileType.BLOCK) or wall (TileType.WALL).
 * - Must NOT be occupied by another bomb or another geyser/trampoline.
 * - Must NOT be a collapsing block.
 * - Randomly chooses among available valid floor tiles, preferring distance >= 2 from geyser.
 */
export function findGeyserBombRandomLandingTile(
  tiles: TileType[][],
  bombs: BombEntity[],
  trampolines: Array<{ gx: number; gy: number }> = [],
  fallingBlocks: Array<{ gx: number; gy: number }> = [],
  excludeGx?: number,
  excludeGy?: number,
  rng: () => number = Math.random,
  blockedTileKeys?: ReadonlySet<string>
): GridPoint | null {
  const height = tiles.length;
  const width = tiles[0]?.length ?? 0;
  if (width === 0 || height === 0) return null;

  const trampSet = new Set(trampolines.map((t) => `${t.gx},${t.gy}`));
  const fallingSet = new Set(fallingBlocks.map((f) => `${f.gx},${f.gy}`));
  const bombSet = new Set<string>();
  for (const b of bombs) {
    if (b.state !== 'CARRIED') {
      bombSet.add(`${b.gx},${b.gy}`);
      if (b.targetGx !== undefined && b.targetGy !== undefined) {
        bombSet.add(`${b.targetGx},${b.targetGy}`);
      }
    }
  }

  const primaryCandidates: GridPoint[] = [];
  const secondaryCandidates: GridPoint[] = [];

  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      // Must be empty floor (walkable ground, never block, wall, water, or lava)
      if (tiles[y][x] !== TileType.EMPTY) continue;
      if (blockedTileKeys?.has(`${x},${y}`)) continue;
      // Do not land on the origin geyser itself
      if (excludeGx !== undefined && excludeGy !== undefined && x === excludeGx && y === excludeGy) continue;
      // Do not land on other geysers / vents
      if (trampSet.has(`${x},${y}`)) continue;
      // Do not land on existing or incoming bombs
      if (bombSet.has(`${x},${y}`)) continue;
      // Do not land on currently collapsing blocks
      if (fallingSet.has(`${x},${y}`)) continue;

      const dist =
        excludeGx !== undefined && excludeGy !== undefined
          ? Math.abs(x - excludeGx) + Math.abs(y - excludeGy)
          : 99;

      if (dist <= 5 && dist >= 1) {
        primaryCandidates.push({ x, y });
      } else if (dist <= 7) {
        secondaryCandidates.push({ x, y });
      }
    }
  }

  const pool = primaryCandidates.length > 0 ? primaryCandidates : secondaryCandidates;
  if (pool.length > 0) {
    const idx = Math.floor(rng() * pool.length);
    return pool[idx];
  }

  // Graceful fallback: any empty walkable floor tile within map boundaries
  const fallbackCandidates: GridPoint[] = [];
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      if (
        tiles[y][x] === TileType.EMPTY &&
        !blockedTileKeys?.has(`${x},${y}`) &&
        !(x === excludeGx && y === excludeGy)
      ) {
        fallbackCandidates.push({ x, y });
      }
    }
  }

  if (fallbackCandidates.length > 0) {
    const idx = Math.floor(rng() * fallbackCandidates.length);
    return fallbackCandidates[idx];
  }

  return null;
}

export function chooseEnemyDirection(
  enemy: EnemyEntity,
  tiles: TileType[][],
  bombs: BombEntity[],
  targetTile: GridPoint | null,
  rng: () => number = Math.random,
  options: {
    blockedTileKeys?: ReadonlySet<string>;
    solidPropKeys?: ReadonlySet<string>;
    canCrossEdge?: (gx: number, gy: number, dir: Direction) => boolean;
  } = {}
): Direction {
  const gx = Math.floor((enemy.x + enemy.width / 2) / TILE_SIZE);
  const gy = Math.floor((enemy.y + enemy.height / 2) / TILE_SIZE);

  const dirs: Array<{ dir: Direction; dx: number; dy: number }> = [
    { dir: 'up', dx: 0, dy: -1 },
    { dir: 'down', dx: 0, dy: 1 },
    { dir: 'left', dx: -1, dy: 0 },
    { dir: 'right', dx: 1, dy: 0 },
  ];

  const opposite: Record<Direction, Direction> = {
    up: 'down',
    down: 'up',
    left: 'right',
    right: 'left',
  };

  const valid = dirs.filter(
    (d) =>
      canOccupyTile(tiles, gx + d.dx, gy + d.dy, {
        canFly: enemy.canFly,
        bombs,
        blockedTileKeys: options.blockedTileKeys,
        solidPropKeys: options.solidPropKeys,
      }) &&
      (enemy.canFly || !options.canCrossEdge || options.canCrossEdge(gx, gy, d.dir))
  );
  if (valid.length === 0) return enemy.dir;
  if (valid.length === 1) return valid[0].dir;

  const params = ENEMY_BEHAVIOR_PARAMS[enemy.behavior];
  const hasTarget = targetTile !== null;
  const distToPlayer = hasTarget ? Math.abs(gx - targetTile.x) + Math.abs(gy - targetTile.y) : 99;
  const shouldFlee = hasTarget && enemy.behavior === 'evasive' && distToPlayer <= (params.fleeRadius ?? 5);

  let bestDir = valid[0].dir;
  let bestScore = -Infinity;

  for (const candidate of valid) {
    const nx = gx + candidate.dx;
    const ny = gy + candidate.dy;

    let score = rng() * (hasTarget ? 0.45 : 1.35);
    if (hasTarget) {
      const nextDist = Math.abs(nx - targetTile.x) + Math.abs(ny - targetTile.y);
      const deltaDist = distToPlayer - nextDist;
      if (shouldFlee) {
        score += -deltaDist * 3.2;
      } else {
        score += deltaDist * params.distanceWeight;
      }
    }

    if (candidate.dir === enemy.dir) score += hasTarget ? params.sameDirBonus : params.sameDirBonus * 0.85;
    if (candidate.dir === opposite[enemy.dir]) score -= params.reversePenalty;

    const tileKey = `${nx},${ny}`;
    if (enemy.recentTiles.includes(tileKey)) {
      score -= 2.2;
    }

    if (score > bestScore) {
      bestScore = score;
      bestDir = candidate.dir;
    }
  }

  return bestDir;
}

export function initMapCollapse(isBoss: boolean): MapCollapseState {
  return {
    active: false,
    elapsedMs: 0,
    timeToCollapseMs: isBoss ? 135000 : 105000,
    ringIndex: 1,
    ringIntervalMs: 20000,
    ringTimerMs: 0,
    pendingQueue: [],
    stepTimerMs: 0,
    fallingBlocks: [],
    announcedWarning: false,
  };
}

export function buildCollapseRingTiles(tiles: TileType[][], ringIndex: number): GridPoint[] {
  const height = tiles.length;
  const width = tiles[0]?.length ?? 0;
  const centerX = Math.floor(width / 2);
  const centerY = Math.floor(height / 2);

  const safeMinX = centerX - 2;
  const safeMaxX = centerX + 2;
  const safeMinY = centerY - 2;
  const safeMaxY = centerY + 2;

  const minX = ringIndex;
  const maxX = width - 1 - ringIndex;
  const minY = ringIndex;
  const maxY = height - 1 - ringIndex;

  if (minX >= safeMinX || minY >= safeMinY || maxX <= safeMaxX || maxY <= safeMaxY) {
    return [];
  }

  const ring: GridPoint[] = [];
  for (let x = minX; x <= maxX; x++) ring.push({ x, y: minY });
  for (let y = minY + 1; y <= maxY; y++) ring.push({ x: maxX, y });
  for (let x = maxX - 1; x >= minX; x--) ring.push({ x, y: maxY });
  for (let y = maxY - 1; y > minY; y--) ring.push({ x: minX, y });

  return ring.filter((t) => {
    if (t.x >= safeMinX && t.x <= safeMaxX && t.y >= safeMinY && t.y <= safeMaxY) return false;
    return tiles[t.y]?.[t.x] !== TileType.WALL;
  });
}

export function findSafeCenterTile(tiles: TileType[][], fallingBlocks: CollapseBlock[]): GridPoint {
  const height = tiles.length;
  const width = tiles[0]?.length ?? 0;
  const centerX = Math.floor(width / 2);
  const centerY = Math.floor(height / 2);

  const safeMinX = Math.max(1, centerX - 2);
  const safeMaxX = Math.min(width - 2, centerX + 2);
  const safeMinY = Math.max(1, centerY - 2);
  const safeMaxY = Math.min(height - 2, centerY + 2);

  let best: { x: number; y: number; score: number } | null = null;
  for (let y = safeMinY; y <= safeMaxY; y++) {
    for (let x = safeMinX; x <= safeMaxX; x++) {
      const cell = tiles[y]?.[x];
      if (cell === TileType.WALL) continue;
      if (fallingBlocks.some((b) => b.gx === x && b.gy === y)) continue;
      const dist = Math.hypot(centerX - x, centerY - y);
      const score = dist + (cell === TileType.BLOCK ? 2.5 : 0);
      if (!best || score < best.score) {
        best = { x, y, score };
      }
    }
  }

  return best ? { x: best.x, y: best.y } : { x: centerX, y: centerY };
}

export function resolvePlayablePlayerSpawns(params: {
  tiles: readonly (readonly TileType[])[];
  voidMask?: readonly (readonly boolean[])[];
  preferredSpawns: readonly GridPoint[];
  playerCount: number;
  blockedKeys?: ReadonlySet<string>;
  canCrossEdge?: (fromX: number, fromY: number, direction: Direction) => boolean;
}): GridPoint[] {
  const { tiles, voidMask, preferredSpawns, blockedKeys, canCrossEdge } = params;
  const count = Math.max(1, Math.floor(params.playerCount));
  const height = tiles.length;
  const width = tiles[0]?.length ?? 0;
  if (width === 0 || height === 0) {
    return Array.from({ length: count }, (_, idx) => preferredSpawns[idx] ?? { x: 1, y: 1 });
  }

  const keyOf = (x: number, y: number): string => `${x},${y}`;
  const isVoidAt = (x: number, y: number): boolean => Boolean(voidMask?.[y]?.[x]);
  const isWalkableEmpty = (x: number, y: number): boolean =>
    x > 0 &&
    y > 0 &&
    x < width - 1 &&
    y < height - 1 &&
    !isVoidAt(x, y) &&
    tiles[y]?.[x] === TileType.EMPTY &&
    !blockedKeys?.has(keyOf(x, y));

  const countWalkableExits = (x: number, y: number): number => {
    let exits = 0;
    for (const step of BOT_CARDINAL_STEPS) {
      const nx = x + step.dx;
      const ny = y + step.dy;
      if (!isWalkableEmpty(nx, ny)) continue;
      if (canCrossEdge && !canCrossEdge(x, y, step.dir)) continue;
      exits += 1;
    }
    return exits;
  };

  const fallbackCorners: GridPoint[] = [
    { x: 1, y: 1 },
    { x: Math.max(1, width - 2), y: 1 },
    { x: 1, y: Math.max(1, height - 2) },
    { x: Math.max(1, width - 2), y: Math.max(1, height - 2) },
  ];

  const chosen: GridPoint[] = [];
  const used = new Set<string>();

  for (let idx = 0; idx < count; idx++) {
    const preferred = preferredSpawns[idx] ?? fallbackCorners[idx % fallbackCorners.length];
    const prefKey = keyOf(preferred.x, preferred.y);

    if (
      isWalkableEmpty(preferred.x, preferred.y) &&
      countWalkableExits(preferred.x, preferred.y) >= 1 &&
      !used.has(prefKey)
    ) {
      chosen.push({ x: preferred.x, y: preferred.y });
      used.add(prefKey);
      continue;
    }

    let best: GridPoint | null = null;
    let bestScore = Infinity;

    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        if (!isWalkableEmpty(x, y)) continue;
        const exits = countWalkableExits(x, y);
        const k = keyOf(x, y);
        const alreadyUsed = used.has(k);
        const distSq = (x - preferred.x) * (x - preferred.x) + (y - preferred.y) * (y - preferred.y);
        const exitPenalty = exits >= 2 ? 0 : exits === 1 ? 60 : 800;
        const usedPenalty = alreadyUsed ? 10000 : 0;
        const score = distSq + exitPenalty + usedPenalty;
        if (score < bestScore) {
          bestScore = score;
          best = { x, y };
        }
      }
    }

    if (!best) {
      // Extreme map fallback: pick closest non-void non-WALL cell (e.g., BLOCK that caller can clear)
      for (let y = 1; y < height - 1; y++) {
        for (let x = 1; x < width - 1; x++) {
          if (isVoidAt(x, y) || tiles[y]?.[x] === TileType.WALL || blockedKeys?.has(keyOf(x, y))) {
            continue;
          }
          const k = keyOf(x, y);
          const distSq = (x - preferred.x) * (x - preferred.x) + (y - preferred.y) * (y - preferred.y);
          const score = distSq + (used.has(k) ? 10000 : 0);
          if (score < bestScore) {
            bestScore = score;
            best = { x, y };
          }
        }
      }
    }

    const resolved = best ?? preferred;
    chosen.push(resolved);
    used.add(keyOf(resolved.x, resolved.y));
  }

  return chosen;
}

export function formatRunDuration(ms: number): string {
  const safe = Math.max(0, Math.floor(ms / 1000));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
