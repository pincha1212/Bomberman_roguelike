import { canOccupyRect, movePlayerWithCornerAssist } from './rules';
import { Direction, GridPoint, PetState, TILE_SIZE, TileType } from './types';

export const PET_BODY_SIZE = 32;

const OPPOSITE_DIRECTION: Record<Direction, Direction> = {
  up: 'down',
  down: 'up',
  left: 'right',
  right: 'left',
};

const DIR_DELTAS: Record<Direction, GridPoint> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

const CARDINAL_DIRS_BY_AXIS: Record<'x' | 'y', readonly GridPoint[]> = {
  x: [
    { x: 1, y: 0 },
    { x: -1, y: 0 },
    { x: 0, y: 1 },
    { x: 0, y: -1 },
  ],
  y: [
    { x: 0, y: 1 },
    { x: 0, y: -1 },
    { x: 1, y: 0 },
    { x: -1, y: 0 },
  ],
};

export function getTileBehind(gx: number, gy: number, dir: Direction): GridPoint {
  const behind = DIR_DELTAS[OPPOSITE_DIRECTION[dir]];
  return { x: gx + behind.x, y: gy + behind.y };
}

export function isPetTileWalkable(
  tiles: TileType[][],
  gx: number,
  gy: number,
  solidPropKeys?: ReadonlySet<string>
): boolean {
  if (gy < 0 || gy >= tiles.length) return false;
  const row = tiles[gy];
  if (!row || gx < 0 || gx >= row.length) return false;
  if (row[gx] !== TileType.EMPTY) return false;
  if (solidPropKeys?.has(`${gx},${gy}`)) return false;
  return true;
}

/**
 * Resolves the target tile immediately behind the Bomberman so the mount stays
 * tightly paired with its owner without ever targeting a solid wall or block.
 */
export function findPetRearTile(params: {
  tiles: TileType[][];
  ownerGx: number;
  ownerGy: number;
  ownerDir: Direction;
  lastWalkableTile?: GridPoint | null;
  solidPropKeys?: ReadonlySet<string>;
}): GridPoint {
  const { tiles, ownerGx, ownerGy, ownerDir, lastWalkableTile, solidPropKeys } = params;

  const rear = getTileBehind(ownerGx, ownerGy, ownerDir);
  if (isPetTileWalkable(tiles, rear.x, rear.y, solidPropKeys)) {
    return rear;
  }

  if (lastWalkableTile) {
    const manhattan = Math.abs(lastWalkableTile.x - ownerGx) + Math.abs(lastWalkableTile.y - ownerGy);
    if (manhattan === 1 && isPetTileWalkable(tiles, lastWalkableTile.x, lastWalkableTile.y, solidPropKeys)) {
      return { x: lastWalkableTile.x, y: lastWalkableTile.y };
    }
  }

  const sideDirs: readonly Direction[] =
    ownerDir === 'up' || ownerDir === 'down' ? ['left', 'right'] : ['up', 'down'];
  for (const sDir of sideDirs) {
    const vec = DIR_DELTAS[sDir];
    const sideTile = { x: ownerGx + vec.x, y: ownerGy + vec.y };
    if (isPetTileWalkable(tiles, sideTile.x, sideTile.y, solidPropKeys)) {
      return sideTile;
    }
  }

  const frontVec = DIR_DELTAS[ownerDir];
  const frontTile = { x: ownerGx + frontVec.x, y: ownerGy + frontVec.y };
  if (isPetTileWalkable(tiles, frontTile.x, frontTile.y, solidPropKeys)) {
    return frontTile;
  }

  return { x: ownerGx, y: ownerGy };
}

/**
 * Shortest 4-way cardinal BFS step from the mount's current tile to targetTile,
 * strictly avoiding solid walls (WALL), destructible blocks (BLOCK), and solid props.
 */
export function findPetNextPathTile(
  tiles: TileType[][],
  startGx: number,
  startGy: number,
  targetGx: number,
  targetGy: number,
  preferAxis: 'x' | 'y' = 'x',
  solidPropKeys?: ReadonlySet<string>
): GridPoint | null {
  if (startGx === targetGx && startGy === targetGy) return null;
  if (!isPetTileWalkable(tiles, targetGx, targetGy, solidPropKeys)) return null;

  const height = tiles.length;
  const width = tiles[0]?.length ?? 0;
  if (width === 0 || height === 0) return null;

  const keyOf = (x: number, y: number): string => `${x},${y}`;
  const startKey = keyOf(startGx, startGy);
  const targetKey = keyOf(targetGx, targetGy);

  const queue: GridPoint[] = [{ x: startGx, y: startGy }];
  const parent = new Map<string, string | null>([[startKey, null]]);
  const neighbors = CARDINAL_DIRS_BY_AXIS[preferAxis];

  let head = 0;
  let found = false;
  while (head < queue.length) {
    const cur = queue[head++];
    const curKey = keyOf(cur.x, cur.y);
    if (curKey === targetKey) {
      found = true;
      break;
    }

    for (const d of neighbors) {
      const nx = cur.x + d.x;
      const ny = cur.y + d.y;
      if (!isPetTileWalkable(tiles, nx, ny, solidPropKeys)) continue;
      const nKey = keyOf(nx, ny);
      if (parent.has(nKey)) continue;
      parent.set(nKey, curKey);
      queue.push({ x: nx, y: ny });
    }
  }

  if (!found) return null;

  // Walk parent chain back to the immediate step after start
  let stepKey = targetKey;
  let prevKey = parent.get(stepKey) ?? null;
  while (prevKey !== null && prevKey !== startKey) {
    stepKey = prevKey;
    prevKey = parent.get(stepKey) ?? null;
  }

  const [sx, sy] = stepKey.split(',').map(Number);
  if (Number.isNaN(sx) || Number.isNaN(sy)) return null;
  return { x: sx, y: sy };
}

function findNearestWalkableTileAround(
  tiles: TileType[][],
  originGx: number,
  originGy: number,
  solidPropKeys?: ReadonlySet<string>
): GridPoint | null {
  if (isPetTileWalkable(tiles, originGx, originGy, solidPropKeys)) {
    return { x: originGx, y: originGy };
  }
  const seen = new Set<string>([`${originGx},${originGy}`]);
  const queue: GridPoint[] = [{ x: originGx, y: originGy }];
  const dirs = CARDINAL_DIRS_BY_AXIS.x;
  let head = 0;
  while (head < queue.length && head < 256) {
    const cur = queue[head++];
    for (const d of dirs) {
      const nx = cur.x + d.x;
      const ny = cur.y + d.y;
      if (ny < 0 || ny >= tiles.length || nx < 0 || nx >= (tiles[ny]?.length ?? 0)) continue;
      const k = `${nx},${ny}`;
      if (seen.has(k)) continue;
      seen.add(k);
      if (isPetTileWalkable(tiles, nx, ny, solidPropKeys)) {
        return { x: nx, y: ny };
      }
      queue.push({ x: nx, y: ny });
    }
  }
  return null;
}

export interface StepPetFollowParams {
  pet: PetState;
  tiles: TileType[][];
  ownerX: number;
  ownerY: number;
  ownerWidth: number;
  ownerHeight: number;
  ownerDir: Direction;
  ownerSpeedPxPerSec?: number;
  dtSec: number;
  lastOwnerTile?: GridPoint | null;
  solidPropKeys?: ReadonlySet<string>;
  dangerTiles?: ReadonlySet<string>;
}

export interface StepPetFollowResult {
  targetTile: GridPoint;
  arrived: boolean;
  moved: boolean;
  axis: 'x' | 'y' | null;
  snappedFromWall: boolean;
}

/**
 * Advances a dismounted or injured mount strictly vertically or horizontally
 * (never diagonally) toward the tile behind its owner while respecting solid walls
 * and destructible blocks via the shared collision resolver in rules.ts.
 */
export function stepPetFollowMovement(params: StepPetFollowParams): StepPetFollowResult {
  const { pet, tiles, ownerX, ownerY, ownerWidth, ownerHeight, ownerDir, dtSec, lastOwnerTile, solidPropKeys, dangerTiles } = params;
  const centerOffset = (TILE_SIZE - PET_BODY_SIZE) / 2;
  const collisionOpts = { canFly: false, bombs: [], insetPx: 2, solidPropKeys };

  const ownerGx = Math.floor((ownerX + ownerWidth / 2) / TILE_SIZE);
  const ownerGy = Math.floor((ownerY + ownerHeight / 2) / TILE_SIZE);
  let targetTile = findPetRearTile({
    tiles,
    ownerGx,
    ownerGy,
    ownerDir,
    lastWalkableTile: lastOwnerTile,
    solidPropKeys,
  });

  if (dangerTiles && dangerTiles.size > 0) {
    const rearKey = `${targetTile.x},${targetTile.y}`;
    const curGx = Math.floor((pet.x + PET_BODY_SIZE / 2) / TILE_SIZE);
    const curGy = Math.floor((pet.y + PET_BODY_SIZE / 2) / TILE_SIZE);
    const curKey = `${curGx},${curGy}`;
    if (dangerTiles.has(rearKey) || dangerTiles.has(curKey)) {
      const safeCompanionTile = findSafeCompanionTileAroundOwner({
        tiles,
        ownerGx,
        ownerGy,
        ownerDir,
        petGx: curGx,
        petGy: curGy,
        dangerTiles,
        solidPropKeys,
      });
      if (safeCompanionTile) {
        targetTile = safeCompanionTile;
      }
    }
  }

  const targetPx = targetTile.x * TILE_SIZE + centerOffset;
  const targetPy = targetTile.y * TILE_SIZE + centerOffset;

  // Guard against a mount ever getting stuck inside a solid wall, block, or prop
  let snappedFromWall = false;
  if (!canOccupyRect(tiles, pet.x, pet.y, PET_BODY_SIZE, PET_BODY_SIZE, collisionOpts)) {
    const safeTile = isPetTileWalkable(tiles, targetTile.x, targetTile.y, solidPropKeys)
      ? targetTile
      : findNearestWalkableTileAround(tiles, ownerGx, ownerGy, solidPropKeys);
    if (safeTile) {
      pet.x = safeTile.x * TILE_SIZE + centerOffset;
      pet.y = safeTile.y * TILE_SIZE + centerOffset;
      snappedFromWall = true;
    }
  }

  const dxToTarget = targetPx - pet.x;
  const dyToTarget = targetPy - pet.y;
  const distToTarget = Math.hypot(dxToTarget, dyToTarget);

  if (distToTarget <= 2.5) {
    pet.x = targetPx;
    pet.y = targetPy;
    pet.isMoving = false;
    pet.dir = ownerDir;
    return { targetTile, arrived: true, moved: snappedFromWall, axis: null, snappedFromWall };
  }

  const safeDt = Math.max(0, dtSec);
  const ownerSpeed = params.ownerSpeedPxPerSec ?? 165;
  const baseFollowSpeed =
    pet.status === 'injured'
      ? Math.max(135, ownerSpeed * 0.88)
      : Math.max(185, ownerSpeed * 1.08);
  const catchupMult = distToTarget > TILE_SIZE * 2.5 ? 1.35 : 1;
  const stepBudget = baseFollowSpeed * catchupMult * safeDt;

  const petGx = Math.floor((pet.x + PET_BODY_SIZE / 2) / TILE_SIZE);
  const petGy = Math.floor((pet.y + PET_BODY_SIZE / 2) / TILE_SIZE);

  let moveDx = 0;
  let moveDy = 0;
  let axisDelta = 0;
  let facingDirOverride: Direction | null = null;

  if (petGx === targetTile.x && petGy === targetTile.y) {
    if (Math.abs(dxToTarget) >= Math.abs(dyToTarget)) {
      moveDx = Math.sign(dxToTarget);
      axisDelta = Math.abs(dxToTarget);
    } else {
      moveDy = Math.sign(dyToTarget);
      axisDelta = Math.abs(dyToTarget);
    }
  } else {
    const preferAxis: 'x' | 'y' = pet.dir === 'up' || pet.dir === 'down' ? 'y' : 'x';
    const nextTile = findPetNextPathTile(tiles, petGx, petGy, targetTile.x, targetTile.y, preferAxis, solidPropKeys);
    if (!nextTile) {
      pet.isMoving = false;
      pet.dir = ownerDir;
      return { targetTile, arrived: false, moved: snappedFromWall, axis: null, snappedFromWall };
    }

    const nextPx = nextTile.x * TILE_SIZE + centerOffset;
    const nextPy = nextTile.y * TILE_SIZE + centerOffset;

    if (nextTile.x !== petGx) {
      const corridorDir: Direction = nextTile.x > petGx ? 'right' : 'left';
      // Align vertically with corridor lane before stepping horizontally
      if (Math.abs(pet.y - nextPy) > 0.5) {
        moveDy = Math.sign(nextPy - pet.y);
        axisDelta = Math.abs(nextPy - pet.y);
        // Ignore tiny <= 6px centering nudges so sprite facing stays locked on the corridor direction
        if (axisDelta <= 6) facingDirOverride = corridorDir;
      } else {
        moveDx = Math.sign(nextPx - pet.x);
        axisDelta = Math.abs(nextPx - pet.x);
      }
    } else {
      const corridorDir: Direction = nextTile.y > petGy ? 'down' : 'up';
      // Align horizontally with corridor lane before stepping vertically
      if (Math.abs(pet.x - nextPx) > 0.5) {
        moveDx = Math.sign(nextPx - pet.x);
        axisDelta = Math.abs(nextPx - pet.x);
        if (axisDelta <= 6) facingDirOverride = corridorDir;
      } else {
        moveDy = Math.sign(nextPy - pet.y);
        axisDelta = Math.abs(nextPy - pet.y);
      }
    }
  }

  const moveStepPx = Math.min(stepBudget, axisDelta);
  if (moveStepPx <= 0 || (moveDx === 0 && moveDy === 0)) {
    pet.isMoving = false;
    pet.dir = ownerDir;
    return { targetTile, arrived: false, moved: snappedFromWall, axis: null, snappedFromWall };
  }

  const moveRes = movePlayerWithCornerAssist({
    tiles,
    x: pet.x,
    y: pet.y,
    width: PET_BODY_SIZE,
    height: PET_BODY_SIZE,
    dx: moveDx,
    dy: moveDy,
    stepPx: moveStepPx,
    assistMarginPx: 0,
    bombs: [],
    ignoreBombIds: new Set<string>(),
    insetPx: 2,
    solidPropKeys,
  });

  const movedAxis: 'x' | 'y' = moveDx !== 0 ? 'x' : 'y';
  pet.x = moveRes.x;
  pet.y = moveRes.y;

  if (moveRes.moved) {
    pet.isMoving = true;
    pet.walkCycle += safeDt * (pet.status === 'injured' ? 8 : 11.5);
    pet.dir =
      facingDirOverride ??
      (moveDx !== 0
        ? moveDx > 0
          ? 'right'
          : 'left'
        : moveDy > 0
          ? 'down'
          : 'up');
  } else {
    pet.isMoving = false;
    pet.dir = ownerDir;
  }

  const arrivedAfter = Math.hypot(targetPx - pet.x, targetPy - pet.y) <= 2.5;
  if (arrivedAfter) {
    pet.x = targetPx;
    pet.y = targetPy;
    pet.isMoving = false;
    pet.dir = ownerDir;
  }

  return {
    targetTile,
    arrived: arrivedAfter,
    moved: moveRes.moved || snappedFromWall,
    axis: moveRes.moved ? movedAxis : null,
    snappedFromWall,
  };
}

function findSafeCompanionTileAroundOwner(params: {
  tiles: TileType[][];
  ownerGx: number;
  ownerGy: number;
  ownerDir: Direction;
  petGx: number;
  petGy: number;
  dangerTiles: ReadonlySet<string>;
  solidPropKeys?: ReadonlySet<string>;
}): GridPoint | null {
  const { tiles, ownerGx, ownerGy, ownerDir, petGx, petGy, dangerTiles, solidPropKeys } = params;
  const candidates: GridPoint[] = [
    getTileBehind(ownerGx, ownerGy, ownerDir),
    ...(ownerDir === 'up' || ownerDir === 'down'
      ? [
          { x: ownerGx - 1, y: ownerGy },
          { x: ownerGx + 1, y: ownerGy },
        ]
      : [
          { x: ownerGx, y: ownerGy - 1 },
          { x: ownerGx, y: ownerGy + 1 },
        ]),
    { x: ownerGx + DIR_DELTAS[ownerDir].x, y: ownerGy + DIR_DELTAS[ownerDir].y },
    { x: ownerGx, y: ownerGy },
  ];

  for (const c of candidates) {
    if (isPetTileWalkable(tiles, c.x, c.y, solidPropKeys) && !dangerTiles.has(`${c.x},${c.y}`)) {
      return c;
    }
  }

  // Fallback BFS from the pet's current tile to find the closest safe walkable tile within 4 steps
  return findNearestSafeMountTile(tiles, petGx, petGy, dangerTiles, solidPropKeys, undefined, 4);
}

export function findNearestSafeMountTile(
  tiles: TileType[][],
  startGx: number,
  startGy: number,
  dangerTiles: ReadonlySet<string>,
  solidPropKeys?: ReadonlySet<string>,
  blockedTileKeys?: ReadonlySet<string>,
  maxRadius = 5
): GridPoint | null {
  const startKey = `${startGx},${startGy}`;
  if (
    isPetTileWalkable(tiles, startGx, startGy, solidPropKeys) &&
    !dangerTiles.has(startKey) &&
    !blockedTileKeys?.has(startKey)
  ) {
    return { x: startGx, y: startGy };
  }

  const seen = new Set<string>([startKey]);
  const queue: Array<{ x: number; y: number; dist: number }> = [{ x: startGx, y: startGy, dist: 0 }];
  const dirs = CARDINAL_DIRS_BY_AXIS.x;
  let head = 0;

  while (head < queue.length) {
    const cur = queue[head++];
    if (cur.dist >= maxRadius) continue;
    for (const d of dirs) {
      const nx = cur.x + d.x;
      const ny = cur.y + d.y;
      const nKey = `${nx},${ny}`;
      if (seen.has(nKey)) continue;
      seen.add(nKey);
      if (!isPetTileWalkable(tiles, nx, ny, solidPropKeys)) continue;
      if (blockedTileKeys?.has(nKey)) continue;
      if (!dangerTiles.has(nKey)) {
        return { x: nx, y: ny };
      }
      queue.push({ x: nx, y: ny, dist: cur.dist + 1 });
    }
  }

  return null;
}

interface FreeRoamState {
  targetTile: GridPoint | null;
  pauseMs: number;
  lookMs: number;
  stepCounter: number;
}

const FREE_ROAM_MEMORY = new WeakMap<PetState, FreeRoamState>();
const ROAM_DIRECTIONS: readonly Direction[] = ['down', 'left', 'up', 'right'];

function hashRoamStep(mount: PetState, stepCounter: number): number {
  let h = (stepCounter + 17) * 2654435761;
  for (let i = 0; i < mount.variant.length; i++) {
    h ^= mount.variant.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function pickRoamTargetTile(
  mount: PetState,
  tiles: TileType[][],
  curGx: number,
  curGy: number,
  stepCounter: number,
  solidPropKeys?: ReadonlySet<string>,
  dangerTiles?: ReadonlySet<string>,
  blockedTileKeys?: ReadonlySet<string>
): GridPoint | null {
  const height = tiles.length;
  const width = tiles[0]?.length ?? 0;
  if (width === 0 || height === 0) return null;

  const h = hashRoamStep(mount, stepCounter);
  const candidates: GridPoint[] = [];
  for (let dy = -3; dy <= 3; dy++) {
    for (let dx = -3; dx <= 3; dx++) {
      const dist = Math.abs(dx) + Math.abs(dy);
      if (dist < 1 || dist > 4) continue;
      const gx = curGx + dx;
      const gy = curGy + dy;
      const key = `${gx},${gy}`;
      if (!isPetTileWalkable(tiles, gx, gy, solidPropKeys)) continue;
      if (dangerTiles?.has(key) || blockedTileKeys?.has(key)) continue;
      if (!findPetNextPathTile(tiles, curGx, curGy, gx, gy, 'x', solidPropKeys)) continue;
      candidates.push({ x: gx, y: gy });
    }
  }
  if (candidates.length === 0) return null;
  return candidates[h % candidates.length];
}

export interface StepFreeMountParams {
  mount: PetState;
  tiles: TileType[][];
  dtSec: number;
  solidPropKeys?: ReadonlySet<string>;
  dangerTiles?: ReadonlySet<string>;
  blockedTileKeys?: ReadonlySet<string>;
}

/**
 * Animates loose/released mounts with living free-roaming behavior: dodging nearby bombs,
 * gently exploring nearby walkable tiles in cardinal steps, and pausing to look around curiously.
 */
export function stepFreeMountMovement(params: StepFreeMountParams): { moved: boolean; dodgingDanger: boolean } {
  const { mount, tiles, dtSec, solidPropKeys, dangerTiles, blockedTileKeys } = params;
  const safeDt = Math.max(0, dtSec);
  const dtMs = safeDt * 1000;
  const centerOffset = (TILE_SIZE - PET_BODY_SIZE) / 2;

  let mem = FREE_ROAM_MEMORY.get(mount);
  if (!mem) {
    const initSeed = hashRoamStep(mount, 1);
    mem = {
      targetTile: null,
      pauseMs: 650 + (initSeed % 1100),
      lookMs: 900 + (initSeed % 1200),
      stepCounter: 0,
    };
    FREE_ROAM_MEMORY.set(mount, mem);
  }

  const curGx = Math.floor((mount.x + PET_BODY_SIZE / 2) / TILE_SIZE);
  const curGy = Math.floor((mount.y + PET_BODY_SIZE / 2) / TILE_SIZE);
  const curKey = `${curGx},${curGy}`;
  const inDanger = Boolean(dangerTiles?.has(curKey));
  mount.dangerAlert = inDanger;

  if (inDanger && dangerTiles) {
    const safeTile = findNearestSafeMountTile(tiles, curGx, curGy, dangerTiles, solidPropKeys, blockedTileKeys, 5);
    if (safeTile && (safeTile.x !== curGx || safeTile.y !== curGy)) {
      mem.targetTile = safeTile;
      mem.pauseMs = 0;
    }
  } else if (!mount.isFreeRoaming) {
    // Non-roaming stable mounts stay calm inside their stall unless threatened by a nearby bomb
    mount.isMoving = false;
    mem.lookMs -= dtMs;
    if (mem.lookMs <= 0) {
      mem.stepCounter += 1;
      const h = hashRoamStep(mount, mem.stepCounter);
      mount.dir = ROAM_DIRECTIONS[h % ROAM_DIRECTIONS.length];
      mem.lookMs = 1500 + (h % 2100);
      if (!mount.emote && h % 7 === 0) {
        mount.emote = 'curious';
        mount.emoteTimerMs = 1100;
      }
    }
    return { moved: false, dodgingDanger: false };
  }

  if (!mem.targetTile) {
    mem.pauseMs -= dtMs;
    mount.isMoving = false;
    mem.lookMs -= dtMs;
    if (mem.lookMs <= 0) {
      mem.stepCounter += 1;
      const h = hashRoamStep(mount, mem.stepCounter);
      mount.dir = ROAM_DIRECTIONS[h % ROAM_DIRECTIONS.length];
      mem.lookMs = 1100 + (h % 1400);
      if (!mount.emote && h % 6 === 0) {
        mount.emote = 'curious';
        mount.emoteTimerMs = 1100;
      }
    }
    if (mem.pauseMs <= 0) {
      mem.stepCounter += 1;
      mem.targetTile = pickRoamTargetTile(
        mount,
        tiles,
        curGx,
        curGy,
        mem.stepCounter,
        solidPropKeys,
        dangerTiles,
        blockedTileKeys
      );
      if (!mem.targetTile) {
        mem.pauseMs = 1200;
      }
    }
    if (!mem.targetTile) {
      return { moved: false, dodgingDanger: false };
    }
  }

  // Abort target if danger now threatens it (unless already fleeing into a safe tile)
  const targetKey = `${mem.targetTile.x},${mem.targetTile.y}`;
  if (!inDanger && (dangerTiles?.has(targetKey) || blockedTileKeys?.has(targetKey))) {
    mem.targetTile = null;
    mem.pauseMs = 500;
    mount.isMoving = false;
    return { moved: false, dodgingDanger: false };
  }

  const targetPx = mem.targetTile.x * TILE_SIZE + centerOffset;
  const targetPy = mem.targetTile.y * TILE_SIZE + centerOffset;
  const dxToTarget = targetPx - mount.x;
  const dyToTarget = targetPy - mount.y;

  if (Math.hypot(dxToTarget, dyToTarget) <= 2.5) {
    mount.x = targetPx;
    mount.y = targetPy;
    mount.isMoving = false;
    mem.targetTile = null;
    const h = hashRoamStep(mount, ++mem.stepCounter);
    mem.pauseMs = inDanger ? 250 : 1200 + (h % 1800);
    return { moved: false, dodgingDanger: inDanger };
  }

  let moveDx = 0;
  let moveDy = 0;
  let axisDelta = 0;
  let facingDirOverride: Direction | null = null;

  if (curGx === mem.targetTile.x && curGy === mem.targetTile.y) {
    if (Math.abs(dxToTarget) >= Math.abs(dyToTarget)) {
      moveDx = Math.sign(dxToTarget);
      axisDelta = Math.abs(dxToTarget);
    } else {
      moveDy = Math.sign(dyToTarget);
      axisDelta = Math.abs(dyToTarget);
    }
  } else {
    const preferAxis: 'x' | 'y' = mount.dir === 'up' || mount.dir === 'down' ? 'y' : 'x';
    const nextTile = findPetNextPathTile(
      tiles,
      curGx,
      curGy,
      mem.targetTile.x,
      mem.targetTile.y,
      preferAxis,
      solidPropKeys
    );
    if (!nextTile) {
      mem.targetTile = null;
      mem.pauseMs = 900;
      mount.isMoving = false;
      return { moved: false, dodgingDanger: false };
    }
    const nextPx = nextTile.x * TILE_SIZE + centerOffset;
    const nextPy = nextTile.y * TILE_SIZE + centerOffset;

    if (nextTile.x !== curGx) {
      const corridorDir: Direction = nextTile.x > curGx ? 'right' : 'left';
      if (Math.abs(mount.y - nextPy) > 0.5) {
        moveDy = Math.sign(nextPy - mount.y);
        axisDelta = Math.abs(nextPy - mount.y);
        if (axisDelta <= 6) facingDirOverride = corridorDir;
      } else {
        moveDx = Math.sign(nextPx - mount.x);
        axisDelta = Math.abs(nextPx - mount.x);
      }
    } else {
      const corridorDir: Direction = nextTile.y > curGy ? 'down' : 'up';
      if (Math.abs(mount.x - nextPx) > 0.5) {
        moveDx = Math.sign(nextPx - mount.x);
        axisDelta = Math.abs(nextPx - mount.x);
        if (axisDelta <= 6) facingDirOverride = corridorDir;
      } else {
        moveDy = Math.sign(nextPy - mount.y);
        axisDelta = Math.abs(nextPy - mount.y);
      }
    }
  }

  const roamSpeed = inDanger ? 175 : 96;
  const moveStepPx = Math.min(roamSpeed * safeDt, axisDelta);
  if (moveStepPx <= 0 || (moveDx === 0 && moveDy === 0)) {
    mount.isMoving = false;
    return { moved: false, dodgingDanger: inDanger };
  }

  const moveRes = movePlayerWithCornerAssist({
    tiles,
    x: mount.x,
    y: mount.y,
    width: PET_BODY_SIZE,
    height: PET_BODY_SIZE,
    dx: moveDx,
    dy: moveDy,
    stepPx: moveStepPx,
    assistMarginPx: 0,
    bombs: [],
    ignoreBombIds: new Set<string>(),
    insetPx: 2,
    solidPropKeys,
  });

  mount.x = moveRes.x;
  mount.y = moveRes.y;
  if (moveRes.moved) {
    mount.isMoving = true;
    mount.walkCycle += safeDt * (inDanger ? 12 : 7.5);
    mount.dir =
      facingDirOverride ??
      (moveDx !== 0
        ? moveDx > 0
          ? 'right'
          : 'left'
        : moveDy > 0
          ? 'down'
          : 'up');
  } else {
    mount.isMoving = false;
    mem.targetTile = null;
    mem.pauseMs = 700;
  }

  if (Math.hypot(targetPx - mount.x, targetPy - mount.y) <= 2.5) {
    mount.x = targetPx;
    mount.y = targetPy;
    mount.isMoving = false;
    mem.targetTile = null;
    const h = hashRoamStep(mount, ++mem.stepCounter);
    mem.pauseMs = inDanger ? 250 : 1200 + (h % 1800);
  }

  return { moved: moveRes.moved, dodgingDanger: inDanger };
}
