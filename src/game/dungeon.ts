import { isBossStage } from './rules';
import {
  EnemyTypeId,
  GeneratedMapData,
  GridPoint,
  PowerupId,
  TileType,
} from './types';

const UINT32_MAX_PLUS_ONE = 4294967296;
export const DESTRUCTIBLE_VARIANT_COUNT = 57;

export interface SeededRng {
  next(): number;
  int(min: number, max: number): number;
  pick<T>(items: readonly T[]): T | undefined;
}

export function hashSeed(input: string | number): number {
  let h = 2166136261 >>> 0;
  const text = String(input ?? '0');
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  h += h << 13;
  h ^= h >>> 7;
  h += h << 3;
  h ^= h >>> 17;
  h += h << 5;
  return h >>> 0;
}

export function createRng(seed: string | number): SeededRng {
  let state = hashSeed(seed) || 0x9e3779b9;
  return {
    next() {
      state = (state + 0x6d2b79f5) >>> 0;
      let t = state;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / UINT32_MAX_PLUS_ONE;
    },
    int(min: number, max: number): number {
      const lo = Math.ceil(Math.min(min, max));
      const hi = Math.floor(Math.max(min, max));
      return lo + Math.floor(this.next() * (hi - lo + 1));
    },
    pick<T>(items: readonly T[]): T | undefined {
      if (!items.length) return undefined;
      return items[this.int(0, items.length - 1)];
    },
  };
}

function key(x: number, y: number): string {
  return `${x},${y}`;
}

export function getReachableNonWallTiles(tiles: TileType[][], start: GridPoint): Set<string> {
  const height = tiles.length;
  const width = tiles[0]?.length ?? 0;
  const visited = new Set<string>([key(start.x, start.y)]);
  const queue: GridPoint[] = [start];
  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];

  while (queue.length > 0) {
    const curr = queue.shift()!;
    for (const [dx, dy] of dirs) {
      const nx = curr.x + dx;
      const ny = curr.y + dy;
      if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
      if (tiles[ny][nx] === TileType.WALL) continue;
      const k = key(nx, ny);
      if (visited.has(k)) continue;
      visited.add(k);
      queue.push({ x: nx, y: ny });
    }
  }
  return visited;
}

export function selectLevelDestructibleVariant(
  seed: string,
  level: number,
  variantCount = DESTRUCTIBLE_VARIANT_COUNT
): number {
  const safeCount = Math.max(1, Math.floor(variantCount));
  const safeLevel = Math.max(1, Math.floor(level));
  let prevVariant = -1;
  let chosen = 0;

  for (let lv = 1; lv <= safeLevel; lv++) {
    const h = hashSeed(`${seed}|level:${lv}|destructibles`);
    let candidate = h % safeCount;
    if (safeCount > 1 && candidate === prevVariant) {
      candidate = (candidate + 1 + ((h >>> 8) % (safeCount - 1))) % safeCount;
    }
    prevVariant = candidate;
    chosen = candidate;
  }

  return chosen;
}

export function generateArcadeStage(params: {
  seed: string;
  level: number;
  isBoss?: boolean;
}): GeneratedMapData {
  const { seed, level } = params;
  const isBoss = params.isBoss ?? isBossStage(level);
  const rng = createRng(`${seed}|level:${level}|${isBoss ? 'boss' : 'stage'}`);
  const destructibleVariant = selectLevelDestructibleVariant(seed, level);

  const width = 15;
  const height = 15;

  const tiles: TileType[][] = Array.from({ length: height }, (_, y) =>
    Array.from({ length: width }, (__, x) => {
      if (x === 0 || y === 0 || x === width - 1 || y === height - 1) {
        return TileType.WALL;
      }
      if (isBoss) {
        const cx = Math.floor(width / 2);
        const cy = Math.floor(height / 2);
        if (Math.abs(x - cx) <= 3 && Math.abs(y - cy) <= 3) {
          return TileType.EMPTY;
        }
        if (x % 2 === 0 && y % 2 === 0 && rng.next() < 0.72) {
          return TileType.WALL;
        }
        return TileType.EMPTY;
      }
      if (x % 2 === 0 && y % 2 === 0) {
        return TileType.WALL;
      }
      return TileType.EMPTY;
    })
  );

  const playerSpawn: GridPoint = { x: 1, y: 1 };

  const safeKeys = new Set<string>([
    key(1, 1),
    key(2, 1),
    key(1, 2),
    key(3, 1),
    key(1, 3),
    key(2, 2),
  ]);

  const reachable = getReachableNonWallTiles(tiles, playerSpawn);
  const openCandidates: GridPoint[] = [];
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      if (tiles[y][x] !== TileType.EMPTY) continue;
      if (!reachable.has(key(x, y))) continue;
      if (safeKeys.has(key(x, y))) continue;
      openCandidates.push({ x, y });
    }
  }

  const baseDensity = isBoss ? 0.18 : Math.min(0.54, 0.36 + ((level - 1) % 4) * 0.03);

  for (const pt of openCandidates) {
    if (isBoss && Math.abs(pt.x - Math.floor(width / 2)) <= 2 && Math.abs(pt.y - Math.floor(height / 2)) <= 2) {
      continue;
    }
    if (rng.next() < baseDensity) {
      tiles[pt.y][pt.x] = TileType.BLOCK;
    }
  }

  const enemyCandidates = openCandidates.filter((pt) => {
    if (tiles[pt.y][pt.x] !== TileType.EMPTY) return false;
    const dist = Math.abs(pt.x - playerSpawn.x) + Math.abs(pt.y - playerSpawn.y);
    return dist >= 5;
  });

  const baseCount = isBoss ? 1 : Math.min(8, Math.max(3, 3 + Math.floor(level * 0.45)));
  const enemySpawns: Array<{ gx: number; gy: number; type: EnemyTypeId }> = [];

  const pool = [...enemyCandidates];
  for (let i = 0; i < baseCount && pool.length > 0; i++) {
    const idx = rng.int(0, pool.length - 1);
    const cell = pool.splice(idx, 1)[0];
    rng.next(); // Preserve the seeded random sequence after removing enemy archetype rolls.
    enemySpawns.push({ gx: cell.x, gy: cell.y, type: 'ARANA' });
  }

  // Pre-seed 1 Beast Mount Egg + 1 classic upgrade hidden in destructible blocks
  const itemSpawns: Array<{ gx: number; gy: number; powerupId: PowerupId }> = [];
  const blockCells: GridPoint[] = [];
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      if (tiles[y][x] === TileType.BLOCK) blockCells.push({ x, y });
    }
  }

  if (blockCells.length > 0) {
    const nearBlocks = blockCells.filter(
      (b) => Math.abs(b.x - playerSpawn.x) + Math.abs(b.y - playerSpawn.y) <= 8
    );
    const mountCell = rng.pick(nearBlocks.length > 0 ? nearBlocks : blockCells);
    if (mountCell) {
      itemSpawns.push({
        gx: mountCell.x,
        gy: mountCell.y,
        powerupId: 'MOUNT_BEAST',
      });
    }

    const otherBlocks = blockCells.filter((b) => !mountCell || b.x !== mountCell.x || b.y !== mountCell.y);
    const classicCell = rng.pick(otherBlocks);
    if (classicCell) {
      const stagePowerPool: PowerupId[] = ['BOMB_UP', 'FIRE_UP', 'SPEED_UP', 'KICK', 'GRAB'];
      itemSpawns.push({
        gx: classicCell.x,
        gy: classicCell.y,
        powerupId: rng.pick(stagePowerPool) ?? 'BOMB_UP',
      });
    }
  }

  const enemyKeySet = new Set(enemySpawns.map((e) => key(e.gx, e.gy)));
  const bossCenterX = Math.floor(width / 2);
  const bossCenterY = Math.floor(height / 2);

  const trampolineSpawns: Array<{ gx: number; gy: number }> = [];
  const trampolineCandidates = openCandidates.filter((pt) => {
    if (tiles[pt.y][pt.x] !== TileType.EMPTY) return false;
    if (safeKeys.has(key(pt.x, pt.y))) return false;
    if (enemyKeySet.has(key(pt.x, pt.y))) return false;
    if (isBoss && Math.abs(pt.x - bossCenterX) <= 1 && Math.abs(pt.y - bossCenterY) <= 1) {
      return false;
    }
    const dist = Math.abs(pt.x - playerSpawn.x) + Math.abs(pt.y - playerSpawn.y);
    return dist >= 3;
  });

  const trampolineCount = isBoss ? 2 : Math.min(4, Math.max(2, 2 + Math.floor(level * 0.3)));
  const tPool = [...trampolineCandidates];
  for (let i = 0; i < trampolineCount && tPool.length > 0; i++) {
    const idx = rng.int(0, tPool.length - 1);
    const cell = tPool.splice(idx, 1)[0];
    trampolineSpawns.push({ gx: cell.x, gy: cell.y });
  }

  return {
    width,
    height,
    seed,
    destructibleVariant,
    tiles,
    playerSpawn,
    enemySpawns,
    itemSpawns,
    trampolines: trampolineSpawns,
  };
}
