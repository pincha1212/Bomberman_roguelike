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

export function isPetTileWalkable(tiles: TileType[][], gx: number, gy: number): boolean {
  if (gy < 0 || gy >= tiles.length) return false;
  const row = tiles[gy];
  if (!row || gx < 0 || gx >= row.length) return false;
  return row[gx] === TileType.EMPTY;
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
}): GridPoint {
  const { tiles, ownerGx, ownerGy, ownerDir, lastWalkableTile } = params;

  const rear = getTileBehind(ownerGx, ownerGy, ownerDir);
  if (isPetTileWalkable(tiles, rear.x, rear.y)) {
    return rear;
  }

  if (lastWalkableTile) {
    const manhattan = Math.abs(lastWalkableTile.x - ownerGx) + Math.abs(lastWalkableTile.y - ownerGy);
    if (manhattan === 1 && isPetTileWalkable(tiles, lastWalkableTile.x, lastWalkableTile.y)) {
      return { x: lastWalkableTile.x, y: lastWalkableTile.y };
    }
  }

  const sideDirs: readonly Direction[] =
    ownerDir === 'up' || ownerDir === 'down' ? ['left', 'right'] : ['up', 'down'];
  for (const sDir of sideDirs) {
    const vec = DIR_DELTAS[sDir];
    const sideTile = { x: ownerGx + vec.x, y: ownerGy + vec.y };
    if (isPetTileWalkable(tiles, sideTile.x, sideTile.y)) {
      return sideTile;
    }
  }

  const frontVec = DIR_DELTAS[ownerDir];
  const frontTile = { x: ownerGx + frontVec.x, y: ownerGy + frontVec.y };
  if (isPetTileWalkable(tiles, frontTile.x, frontTile.y)) {
    return frontTile;
  }

  return { x: ownerGx, y: ownerGy };
}

/**
 * Shortest 4-way cardinal BFS step from the mount's current tile to targetTile,
 * strictly avoiding solid walls (WALL) and destructible blocks (BLOCK).
 */
export function findPetNextPathTile(
  tiles: TileType[][],
  startGx: number,
  startGy: number,
  targetGx: number,
  targetGy: number,
  preferAxis: 'x' | 'y' = 'x'
): GridPoint | null {
  if (startGx === targetGx && startGy === targetGy) return null;
  if (!isPetTileWalkable(tiles, targetGx, targetGy)) return null;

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
      if (!isPetTileWalkable(tiles, nx, ny)) continue;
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
  originGy: number
): GridPoint | null {
  if (isPetTileWalkable(tiles, originGx, originGy)) {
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
      if (isPetTileWalkable(tiles, nx, ny)) {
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
  const { pet, tiles, ownerX, ownerY, ownerWidth, ownerHeight, ownerDir, dtSec, lastOwnerTile } = params;
  const centerOffset = (TILE_SIZE - PET_BODY_SIZE) / 2;
  const collisionOpts = { canFly: false, bombs: [], insetPx: 2 };

  const ownerGx = Math.floor((ownerX + ownerWidth / 2) / TILE_SIZE);
  const ownerGy = Math.floor((ownerY + ownerHeight / 2) / TILE_SIZE);
  const targetTile = findPetRearTile({
    tiles,
    ownerGx,
    ownerGy,
    ownerDir,
    lastWalkableTile: lastOwnerTile,
  });

  const targetPx = targetTile.x * TILE_SIZE + centerOffset;
  const targetPy = targetTile.y * TILE_SIZE + centerOffset;

  // Guard against a mount ever getting stuck inside a solid wall or falling block
  let snappedFromWall = false;
  if (!canOccupyRect(tiles, pet.x, pet.y, PET_BODY_SIZE, PET_BODY_SIZE, collisionOpts)) {
    const safeTile = isPetTileWalkable(tiles, targetTile.x, targetTile.y)
      ? targetTile
      : findNearestWalkableTileAround(tiles, ownerGx, ownerGy);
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
    const nextTile = findPetNextPathTile(tiles, petGx, petGy, targetTile.x, targetTile.y, preferAxis);
    if (!nextTile) {
      pet.isMoving = false;
      pet.dir = ownerDir;
      return { targetTile, arrived: false, moved: snappedFromWall, axis: null, snappedFromWall };
    }

    const nextPx = nextTile.x * TILE_SIZE + centerOffset;
    const nextPy = nextTile.y * TILE_SIZE + centerOffset;

    if (nextTile.x !== petGx) {
      // Align vertically with corridor lane before stepping horizontally
      if (Math.abs(pet.y - nextPy) > 0.5) {
        moveDy = Math.sign(nextPy - pet.y);
        axisDelta = Math.abs(nextPy - pet.y);
      } else {
        moveDx = Math.sign(nextPx - pet.x);
        axisDelta = Math.abs(nextPx - pet.x);
      }
    } else {
      // Align horizontally with corridor lane before stepping vertically
      if (Math.abs(pet.x - nextPx) > 0.5) {
        moveDx = Math.sign(nextPx - pet.x);
        axisDelta = Math.abs(nextPx - pet.x);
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
  });

  const movedAxis: 'x' | 'y' = moveDx !== 0 ? 'x' : 'y';
  pet.x = moveRes.x;
  pet.y = moveRes.y;

  if (moveRes.moved) {
    pet.isMoving = true;
    pet.walkCycle += safeDt * (pet.status === 'injured' ? 8 : 11.5);
    pet.dir =
      moveDx !== 0
        ? moveDx > 0
          ? 'right'
          : 'left'
        : moveDy > 0
          ? 'down'
          : 'up';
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
