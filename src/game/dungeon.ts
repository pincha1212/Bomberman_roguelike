import { carveSafeSpawnCorners, getCornerSpawnPoints } from './modes';
import { getReservedRailCorridorKeys } from './minecart';
import { petVariantToPowerupId, pickPetEggVariantForLevel } from './pets';
import { getWorldBiomeForLevel } from './powerups';
import { generateRaisedPlatformLayer, getRaisedPlatformGroundAccessTiles } from './platforms';
import { isBossStage, isMiniBossStage, isOutsidePlayerSpawnSafetyZones } from './rules';
import {
  ArenaSurfaceId,
  CastleCourtyardLayout,
  EnemyTypeId,
  GeneratedMapData,
  GridPoint,
  PowerupId,
  TileType,
  WallThemeId,
} from './types';

const UINT32_MAX_PLUS_ONE = 4294967296;
export const DESTRUCTIBLE_VARIANT_COUNT = 57;
export const ARCADE_STAGE_WIDTH = 30;
export const ARCADE_STAGE_HEIGHT = 26;
export const WALL_THEMES: readonly WallThemeId[] = [
  'stone',
  'ice',
  'volcanic',
  'moss',
  'coral',
  'obsidian',
  'sandstone',
] as const;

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

export function getEmptyConnectedComponents(tiles: TileType[][]): {
  componentId: number[][];
  sizes: number[];
} {
  const height = tiles.length;
  const width = tiles[0]?.length ?? 0;
  const componentId = Array.from({ length: height }, () => Array(width).fill(-1));
  const sizes: number[] = [];
  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (tiles[y][x] !== TileType.EMPTY || componentId[y][x] !== -1) continue;
      const cid = sizes.length;
      const queue: GridPoint[] = [{ x, y }];
      componentId[y][x] = cid;
      let size = 0;

      while (queue.length > 0) {
        const curr = queue.shift()!;
        size += 1;
        for (const [dx, dy] of dirs) {
          const nx = curr.x + dx;
          const ny = curr.y + dy;
          if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
          if (tiles[ny][nx] !== TileType.EMPTY || componentId[ny][nx] !== -1) continue;
          componentId[ny][nx] = cid;
          queue.push({ x: nx, y: ny });
        }
      }
      sizes.push(size);
    }
  }

  return { componentId, sizes };
}

function countNonWallNeighbors(tiles: TileType[][], x: number, y: number): number {
  const height = tiles.length;
  const width = tiles[0]?.length ?? 0;
  let count = 0;
  if (x + 1 < width && tiles[y][x + 1] !== TileType.WALL) count += 1;
  if (x - 1 >= 0 && tiles[y][x - 1] !== TileType.WALL) count += 1;
  if (y + 1 < height && tiles[y + 1][x] !== TileType.WALL) count += 1;
  if (y - 1 >= 0 && tiles[y - 1][x] !== TileType.WALL) count += 1;
  return count;
}

function countEmptyNeighbors(tiles: TileType[][], x: number, y: number): number {
  const height = tiles.length;
  const width = tiles[0]?.length ?? 0;
  let count = 0;
  if (x + 1 < width && tiles[y][x + 1] === TileType.EMPTY) count += 1;
  if (x - 1 >= 0 && tiles[y][x - 1] === TileType.EMPTY) count += 1;
  if (y + 1 < height && tiles[y + 1][x] === TileType.EMPTY) count += 1;
  if (y - 1 >= 0 && tiles[y - 1][x] === TileType.EMPTY) count += 1;
  return count;
}

function has2x2InteriorWall(tiles: TileType[][]): boolean {
  const height = tiles.length;
  const width = tiles[0]?.length ?? 0;
  for (let y = 1; y < height - 2; y++) {
    for (let x = 1; x < width - 2; x++) {
      if (
        tiles[y][x] === TileType.WALL &&
        tiles[y][x + 1] === TileType.WALL &&
        tiles[y + 1][x] === TileType.WALL &&
        tiles[y + 1][x + 1] === TileType.WALL
      ) {
        return true;
      }
    }
  }
  return false;
}

/**
 * Checks using Tarjan's algorithm whether the walkable (non-WALL) graph of the arena
 * is 100% connected AND biconnected (zero articulation points / cut-vertices).
 * Because a biconnected grid has no cut-vertices or bridge edges, it guarantees:
 *  - Zero unreachable pockets
 *  - Zero dead-ends of any length
 *  - Zero single-tile chokepoints that could trap a player behind one bomb
 */
export function hasWalkableArticulationPoint(tiles: TileType[][], start: GridPoint): boolean {
  const height = tiles.length;
  const width = tiles[0]?.length ?? 0;
  if (height === 0 || width === 0 || tiles[start.y]?.[start.x] === TileType.WALL) {
    return true;
  }

  let totalWalkable = 0;
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      if (tiles[y][x] !== TileType.WALL) totalWalkable += 1;
    }
  }

  const totalCells = width * height;
  const disc = new Int32Array(totalCells);
  const low = new Int32Array(totalCells);
  const parent = new Int32Array(totalCells).fill(-1);
  let timer = 0;
  let visitedCount = 0;
  let foundArticulation = false;

  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];

  const dfs = (ux: number, uy: number): void => {
    if (foundArticulation) return;
    const u = uy * width + ux;
    timer += 1;
    disc[u] = timer;
    low[u] = timer;
    visitedCount += 1;
    let children = 0;

    for (const [dx, dy] of dirs) {
      const vx = ux + dx;
      const vy = uy + dy;
      if (vx <= 0 || vy <= 0 || vx >= width - 1 || vy >= height - 1) continue;
      if (tiles[vy][vx] === TileType.WALL) continue;

      const v = vy * width + vx;
      if (disc[v] === 0) {
        children += 1;
        parent[v] = u;
        dfs(vx, vy);
        if (foundArticulation) return;
        low[u] = Math.min(low[u], low[v]);

        if (parent[u] === -1 && children > 1) {
          foundArticulation = true;
          return;
        }
        if (parent[u] !== -1 && low[v] >= disc[u]) {
          foundArticulation = true;
          return;
        }
      } else if (v !== parent[u]) {
        low[u] = Math.min(low[u], disc[v]);
      }
    }
  };

  dfs(start.x, start.y);
  return foundArticulation || visitedCount !== totalWalkable;
}

function getWallAxisSpan(tiles: TileType[][], x: number, y: number, dx: number, dy: number): number {
  const height = tiles.length;
  const width = tiles[0]?.length ?? 0;
  let span = 1;
  for (let sign = -1; sign <= 1; sign += 2) {
    let cx = x + dx * sign;
    let cy = y + dy * sign;
    while (cx > 0 && cy > 0 && cx < width - 1 && cy < height - 1 && tiles[cy][cx] === TileType.WALL) {
      span += 1;
      cx += dx * sign;
      cy += dy * sign;
    }
  }
  return span;
}

interface PillarBridgeCandidate {
  bx: number;
  by: number;
  ax: number;
  ay: number;
  cx: number;
  cy: number;
  horiz: boolean;
}

function shuffleInPlace<T>(items: T[], rng: SeededRng): void {
  for (let i = items.length - 1; i > 0; i--) {
    const j = rng.int(0, i);
    const tmp = items[i];
    items[i] = items[j];
    items[j] = tmp;
  }
}

/**
 * Generates a classic Bomberman (even, even) pillar lattice and joins a curated random
 * subset of adjacent pillars into wall segments, L-corners, T-junctions, and occasional crosses.
 * Enforces acyclic wall clusters, span <= 5 tiles, >= 2 exits per walkable tile,
 * and full biconnectivity (zero dead-ends, zero sealed pockets, zero choke traps).
 */
export function buildBombermanPillarUnions(params: {
  tiles: TileType[][];
  playerSpawn: GridPoint;
  rng: SeededRng;
  isBoss: boolean;
  reservedOpenKeys?: ReadonlySet<string>;
}): void {
  const { tiles, playerSpawn, rng, isBoss, reservedOpenKeys } = params;
  const height = tiles.length;
  const width = tiles[0]?.length ?? 0;
  const cx = Math.floor(width / 2);
  const cy = Math.floor(height / 2);

  const isBossArenaCell = (x: number, y: number): boolean =>
    isBoss && Math.abs(x - cx) <= 3 && Math.abs(y - cy) <= 3;

  // 1. Place the classic Bomberman (even, even) stone pillar lattice
  for (let y = 2; y < height - 2; y += 2) {
    for (let x = 2; x < width - 2; x += 2) {
      if (isBossArenaCell(x, y) || reservedOpenKeys?.has(key(x, y))) continue;
      tiles[y][x] = TileType.WALL;
    }
  }

  // Disjoint Set over pillar grid coordinates so wall components stay an acyclic forest
  const parent = new Map<string, string>();
  const compSize = new Map<string, number>();
  for (let y = 2; y < height - 2; y += 2) {
    for (let x = 2; x < width - 2; x += 2) {
      if (tiles[y][x] !== TileType.WALL) continue;
      const k = key(x, y);
      parent.set(k, k);
      compSize.set(k, 1);
    }
  }

  const findRoot = (k: string): string => {
    let curr = k;
    while (parent.get(curr) !== curr) {
      curr = parent.get(curr)!;
    }
    let walk = k;
    while (walk !== curr) {
      const next = parent.get(walk)!;
      parent.set(walk, curr);
      walk = next;
    }
    return curr;
  };

  const maxClusterPillars = isBoss ? 3 : 5;
  const maxStraightSpan = 5; // At most 3 pillars + 2 bridges in a straight line

  const tryPlaceBridge = (bridge: PillarBridgeCandidate): boolean => {
    const { bx, by, ax, ay, cx: px2, cy: py2, horiz } = bridge;
    if (bx <= 1 || by <= 1 || bx >= width - 2 || by >= height - 2) return false;
    if (reservedOpenKeys?.has(key(bx, by))) return false;
    if (tiles[by][bx] !== TileType.EMPTY) return false;
    if (tiles[ay][ax] !== TileType.WALL || tiles[py2][px2] !== TileType.WALL) return false;

    const rootA = findRoot(key(ax, ay));
    const rootB = findRoot(key(px2, py2));
    if (rootA === rootB) return false; // Would close a wall cycle and enclose a pocket

    const sizeA = compSize.get(rootA) ?? 1;
    const sizeB = compSize.get(rootB) ?? 1;
    if (sizeA + sizeB > maxClusterPillars) return false;

    // Tentatively place bridge and validate straight span, >=2 neighbors, and biconnectivity
    tiles[by][bx] = TileType.WALL;

    const span = getWallAxisSpan(tiles, bx, by, horiz ? 1 : 0, horiz ? 0 : 1);
    if (span > maxStraightSpan) {
      tiles[by][bx] = TileType.EMPTY;
      return false;
    }

    // Fast check on the two adjacent walkable (odd, odd) tiles
    const adjOffsets = horiz ? [[0, -1], [0, 1]] : [[-1, 0], [1, 0]];
    for (const [ox, oy] of adjOffsets) {
      const nx = bx + ox;
      const ny = by + oy;
      if (nx > 0 && ny > 0 && nx < width - 1 && ny < height - 1 && tiles[ny][nx] !== TileType.WALL) {
        if (countNonWallNeighbors(tiles, nx, ny) < 2) {
          tiles[by][bx] = TileType.EMPTY;
          return false;
        }
      }
    }

    if (has2x2InteriorWall(tiles) || hasWalkableArticulationPoint(tiles, playerSpawn)) {
      tiles[by][bx] = TileType.EMPTY;
      return false;
    }

    // Commit union
    parent.set(rootB, rootA);
    compSize.set(rootA, sizeA + sizeB);
    return true;
  };

  let unionsPlaced = 0;

  // 2. On normal stages, often seed 1 compact T or Cross hub so multi-way junctions appear naturally
  if (!isBoss && rng.next() < 0.72) {
    const hubCenters: GridPoint[] = [];
    for (let y = 4; y <= height - 5; y += 2) {
      for (let x = 4; x <= width - 5; x += 2) {
        hubCenters.push({ x, y });
      }
    }
    shuffleInPlace(hubCenters, rng);
    const hub = hubCenters[0];
    if (hub) {
      const armBridges: PillarBridgeCandidate[] = [
        { bx: hub.x + 1, by: hub.y, ax: hub.x, ay: hub.y, cx: hub.x + 2, cy: hub.y, horiz: true },
        { bx: hub.x - 1, by: hub.y, ax: hub.x - 2, ay: hub.y, cx: hub.x, cy: hub.y, horiz: true },
        { bx: hub.x, by: hub.y + 1, ax: hub.x, ay: hub.y, cx: hub.x, cy: hub.y + 2, horiz: false },
        { bx: hub.x, by: hub.y - 1, ax: hub.x, ay: hub.y - 2, cx: hub.x, cy: hub.y, horiz: false },
      ];
      shuffleInPlace(armBridges, rng);
      const wantArms = rng.next() < 0.45 ? 4 : 3; // 4 arms = Cross (+), 3 arms = T-junction
      for (let a = 0; a < wantArms; a++) {
        if (tryPlaceBridge(armBridges[a])) {
          unionsPlaced += 1;
        }
      }
    }
  }

  // 3. Collect all candidate horizontal & vertical bridges between adjacent pillars
  const candidates: PillarBridgeCandidate[] = [];
  for (let y = 2; y < height - 2; y += 2) {
    for (let x = 2; x < width - 4; x += 2) {
      if (tiles[y][x] === TileType.WALL && tiles[y][x + 2] === TileType.WALL) {
        candidates.push({ bx: x + 1, by: y, ax: x, ay: y, cx: x + 2, cy: y, horiz: true });
      }
    }
  }
  for (let y = 2; y < height - 4; y += 2) {
    for (let x = 2; x < width - 2; x += 2) {
      if (tiles[y][x] === TileType.WALL && tiles[y + 2][x] === TileType.WALL) {
        candidates.push({ bx: x, by: y + 1, ax: x, ay: y, cx: x, cy: y + 2, horiz: false });
      }
    }
  }

  shuffleInPlace(candidates, rng);

  // Target a tasteful number of unions ("en unos casos las paredes") so classic pillars still dominate
  const targetUnions = isBoss ? rng.int(2, 4) : rng.int(6, 11);

  // Pass A: Prefer spreading unions across distinct quadrants before clustering more
  const quadrantCounts = [0, 0, 0, 0];
  const getQuadrant = (x: number, y: number): number =>
    (x >= cx ? 1 : 0) + (y >= cy ? 2 : 0);

  for (const cand of candidates) {
    if (unionsPlaced >= targetUnions) break;
    const q = getQuadrant(cand.bx, cand.by);
    if (!isBoss && quadrantCounts[q] >= 3 && rng.next() < 0.65) continue;
    if (tryPlaceBridge(cand)) {
      unionsPlaced += 1;
      quadrantCounts[q] += 1;
    }
  }

  // Pass B: Top up if quadrant throttling left room below target
  for (const cand of candidates) {
    if (unionsPlaced >= targetUnions) break;
    if (tryPlaceBridge(cand)) {
      unionsPlaced += 1;
    }
  }
}

export function selectLevelDestructibleVariant(
  seed: string,
  level: number,
  variantCount = DESTRUCTIBLE_VARIANT_COUNT
): number {
  const safeLevel = Math.max(1, Math.floor(level));
  if (variantCount !== DESTRUCTIBLE_VARIANT_COUNT) {
    const safeCount = Math.max(1, Math.floor(variantCount));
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

  let prevVariant = -1;
  let chosen = 0;

  for (let lv = 1; lv <= safeLevel; lv++) {
    const pool = getWorldBiomeForLevel(lv).destructiblePool;
    const h = hashSeed(`${seed}|level:${lv}|destructibles`);
    let candidate = pool[h % pool.length];
    if (pool.length > 1 && candidate === prevVariant) {
      const idx = pool.indexOf(candidate);
      const nextIdx = (Math.max(0, idx) + 1 + ((h >>> 8) % (pool.length - 1))) % pool.length;
      candidate = pool[nextIdx];
    }
    prevVariant = candidate;
    chosen = candidate;
  }

  return chosen;
}

export function selectLevelWallTheme(_seed: string, level: number): WallThemeId {
  return getWorldBiomeForLevel(level).wallTheme;
}


function createCastleCourtyardLayout(level: number, width: number, height: number): CastleCourtyardLayout {
  const surfaceTiles: ArenaSurfaceId[][] = Array.from({ length: height }, () =>
    Array.from({ length: width }, () => 'grass' as ArenaSurfaceId)
  );
  const paintRect = (x: number, y: number, w: number, h: number, surface: ArenaSurfaceId): void => {
    for (let gy = Math.max(0, y); gy < Math.min(height, y + h); gy++) {
      for (let gx = Math.max(0, x); gx < Math.min(width, x + w); gx++) {
        surfaceTiles[gy][gx] = surface;
      }
    }
  };

  // Match the exact spatial zones of the pixel-art castle dungeon reference:
  // Upper-right wet blue-slate dungeon floor
  paintRect(17, 1, width - 18, 7, 'slate');
  // Lower-left and lower-right wet blue-slate dungeon floors below the cliff drop-off
  paintRect(1, 18, 11, height - 19, 'slate');
  paintRect(19, 18, width - 20, height - 19, 'slate');

  // Winding cobblestone courtyard paths leading from the main gates to the keep
  paintRect(13, 1, 4, height - 2, 'cobble');
  paintRect(1, 12, width - 2, 2, 'cobble');
  // Cobble cross-lane behind the north keep & south grass island
  paintRect(4, 3, 10, 1, 'cobble');
  paintRect(13, 18, 4, 7, 'cobble');

  // Slight organic grass borders along the lower-center island
  paintRect(12, 18, 1, height - 19, 'grass');
  paintRect(17, 18, 2, height - 19, 'grass');

  // Central elevated cream limestone keep (matches keepBounds test invariant)
  const keepBounds = { x: 9, y: 8, width: 12, height: 10 };
  paintRect(keepBounds.x, keepBounds.y, keepBounds.width, keepBounds.height, 'limestone');

  return {
    variant: level,
    surfaceTiles,
    keepBounds,
    staircases: [
      { gx: 14, gy: 6, orientation: 'vertical', width: 2, length: 2 },
      { gx: 14, gy: 18, orientation: 'vertical', width: 2, length: 2 },
      { gx: 7, gy: 12, orientation: 'horizontal', width: 2, length: 2 },
      { gx: 21, gy: 12, orientation: 'horizontal', width: 2, length: 2 },
    ],
    torchPositions: [
      { x: 8, y: 7 }, { x: 21, y: 7 }, { x: 8, y: 18 }, { x: 21, y: 18 },
      { x: 14, y: 5 }, { x: 15, y: 20 },
    ],
  };
}

function buildCastleCourtyardWalls(params: {
  tiles: TileType[][];
  layout: CastleCourtyardLayout;
  reservedRailKeys: ReadonlySet<string>;
  reservedOpenKeys: ReadonlySet<string>;
  safeKeys: ReadonlySet<string>;
}): void {
  const { tiles, layout, reservedRailKeys, reservedOpenKeys, safeKeys } = params;
  const { x, y, width, height } = layout.keepBounds;
  const putWall = (gx: number, gy: number): void => {
    const k = key(gx, gy);
    if (gx <= 0 || gy <= 0 || gy >= tiles.length - 1 || gx >= (tiles[0]?.length ?? 0) - 1) return;
    if (reservedRailKeys.has(k) || reservedOpenKeys.has(k) || safeKeys.has(k)) return;
    tiles[gy][gx] = TileType.WALL;
  };

  const northDoors = new Set([key(x + 5, y), key(x + 6, y)]);
  const southDoors = new Set([key(x + 5, y + height - 1), key(x + 6, y + height - 1)]);
  const westDoors = new Set([key(x, y + 4), key(x, y + 5)]);
  const eastDoors = new Set([key(x + width - 1, y + 4), key(x + width - 1, y + 5)]);

  for (let gx = x; gx < x + width; gx++) {
    if (!northDoors.has(key(gx, y))) putWall(gx, y);
    if (!southDoors.has(key(gx, y + height - 1))) putWall(gx, y + height - 1);
  }
  for (let gy = y + 1; gy < y + height - 1; gy++) {
    if (!westDoors.has(key(x, gy))) putWall(x, gy);
    if (!eastDoors.has(key(x + width - 1, gy))) putWall(x + width - 1, gy);
  }

  for (const point of [
    { x: x + 2, y: y + 2 },
    { x: x + width - 3, y: y + 2 },
    { x: x + 2, y: y + height - 3 },
    { x: x + width - 3, y: y + height - 3 },
  ]) putWall(point.x, point.y);

  const outerPillars = [
    { x: 6, y: 8 }, { x: 7, y: 10 }, { x: 22, y: 8 }, { x: 23, y: 10 },
    { x: 6, y: 16 }, { x: 7, y: 17 }, { x: 22, y: 16 }, { x: 23, y: 17 },
  ];
  for (const point of outerPillars) putWall(point.x, point.y);

  if (layout.variant >= 2) {
    for (const point of [
      { x: 5, y: 12 }, { x: 24, y: 13 }, { x: 11, y: 6 }, { x: 18, y: 20 },
    ]) putWall(point.x, point.y);
  }
  if (layout.variant >= 3) {
    for (const point of [
      { x: 12, y: 10 }, { x: 17, y: 10 }, { x: 12, y: 15 },
      { x: 17, y: 15 }, { x: 5, y: 18 }, { x: 24, y: 7 },
    ]) putWall(point.x, point.y);
  }
}

function reserveCastleStairs(layout: CastleCourtyardLayout, reservedOpenKeys: Set<string>): void {
  for (const stair of layout.staircases) {
    for (let dy = 0; dy < stair.length; dy++) {
      for (let dx = 0; dx < stair.width; dx++) {
        reservedOpenKeys.add(key(stair.gx + dx, stair.gy + dy));
      }
    }
  }
  const { x, y, width, height } = layout.keepBounds;
  for (const point of [
    { x: x + 5, y }, { x: x + 6, y },
    { x: x + 5, y: y + height - 1 }, { x: x + 6, y: y + height - 1 },
    { x, y: y + 4 }, { x, y: y + 5 },
    { x: x + width - 1, y: y + 4 }, { x: x + width - 1, y: y + 5 },
    ...layout.torchPositions,
  ]) reservedOpenKeys.add(key(point.x, point.y));
}

export function generateArcadeStage(params: {
  seed: string;
  level: number;
  isBoss?: boolean;
  playerCount?: number;
}): GeneratedMapData {
  const { seed, level } = params;
  const isBoss = params.isBoss ?? isBossStage(level);
  const playerCount = Math.max(1, Math.min(4, Math.floor(params.playerCount ?? 1)));
  const rng = createRng(`${seed}|level:${level}|${isBoss ? 'boss' : 'stage'}`);
  const biome = getWorldBiomeForLevel(level);
  const destructibleVariant = selectLevelDestructibleVariant(seed, level);
  const wallTheme = biome.wallTheme;

  const width = ARCADE_STAGE_WIDTH;
  const height = ARCADE_STAGE_HEIGHT;
  const cornerSpawns = getCornerSpawnPoints(width, height).slice(0, playerCount);
  const playerSpawn: GridPoint = cornerSpawns[0] ?? { x: 1, y: 1 };
  const castleLayout = !isBoss && level >= 1 && level <= 3
    ? createCastleCourtyardLayout(level, width, height)
    : null;

  const safeKeys = new Set<string>();
  for (const sp of cornerSpawns) {
    const dx = sp.x <= 2 ? 1 : -1;
    const dy = sp.y <= 2 ? 1 : -1;
    safeKeys.add(key(sp.x, sp.y));
    safeKeys.add(key(sp.x + dx, sp.y));
    safeKeys.add(key(sp.x, sp.y + dy));
    safeKeys.add(key(sp.x + dx * 2, sp.y));
    safeKeys.add(key(sp.x, sp.y + dy * 2));
    safeKeys.add(key(sp.x + dx, sp.y + dy));
  }

  const tiles: TileType[][] = Array.from({ length: height }, (_, y) =>
    Array.from({ length: width }, (__, x) =>
      x === 0 || y === 0 || x === width - 1 || y === height - 1 ? TileType.WALL : TileType.EMPTY
    )
  );

  const reservedRailKeys = getReservedRailCorridorKeys(width, height, isBoss);
  const platformAccessKeys = (isBoss ? [] : getRaisedPlatformGroundAccessTiles(width, height)).flatMap((point) => [
    key(point.x, point.y),
    key(point.x - 1, point.y),
  ]);
  // Rail corridors and the single bridge access must stay open. Player safe
  // zones are reserved from random blocks below, not from the classic pillar lattice.
  const reservedOpenKeys = new Set([...reservedRailKeys, ...platformAccessKeys]);
  if (castleLayout) reserveCastleStairs(castleLayout, reservedOpenKeys);

  if (castleLayout) {
    buildCastleCourtyardWalls({
      tiles,
      layout: castleLayout,
      reservedRailKeys,
      reservedOpenKeys,
      safeKeys,
    });
  } else {
    buildBombermanPillarUnions({
      tiles,
      playerSpawn,
      rng,
      isBoss,
      reservedOpenKeys,
    });
  }

  if (playerCount > 1) {
    carveSafeSpawnCorners(tiles, playerCount);
  }

  // Generate the upper board before random blocks and entity spawns.
  // Its ground-side entrances are reserved so they can never be blocked later.
  const platform = generateRaisedPlatformLayer(tiles, () => rng.next(), {
    reservedTileKeys: reservedRailKeys,
    spawnZones: cornerSpawns,
    isBoss,
  });
  if (platform) {
    for (const connection of platform.connections) {
      for (const cell of [connection.ground, ...connection.groundOpening]) {
        reservedOpenKeys.add(key(cell.x, cell.y));
      }
    }
  }

  const reachable = getReachableNonWallTiles(tiles, playerSpawn);
  const openCandidates: GridPoint[] = [];
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      if (tiles[y][x] !== TileType.EMPTY) continue;
      if (!reachable.has(key(x, y))) continue;
      if (safeKeys.has(key(x, y))) continue;
      if (reservedOpenKeys.has(key(x, y))) continue;
      openCandidates.push({ x, y });
    }
  }

  const baseDensity = isBoss
    ? 0.18
    : castleLayout
      ? Math.min(0.28, 0.14 + (level - 1) * 0.045)
      : Math.min(0.48, 0.34 + ((level - 1) % 4) * 0.03);

  for (const pt of openCandidates) {
    if (isBoss && Math.abs(pt.x - Math.floor(width / 2)) <= 2 && Math.abs(pt.y - Math.floor(height / 2)) <= 2) {
      continue;
    }
    if (rng.next() < baseDensity) {
      tiles[pt.y][pt.x] = TileType.BLOCK;
    }
  }

  const baseCount = isBoss ? 1 : Math.min(8, Math.max(3, 3 + Math.floor(level * 0.45)));
  const minEmptyComponentSize = 8;

  const isFarFromAllSpawns = (pt: GridPoint): boolean =>
    isOutsidePlayerSpawnSafetyZones(pt.x, pt.y, cornerSpawns);

  const findQualifiedEnemySpawns = (): GridPoint[] => {
    const { componentId, sizes } = getEmptyConnectedComponents(tiles);
    return openCandidates.filter((pt) => {
      if (tiles[pt.y][pt.x] !== TileType.EMPTY) return false;
      if (!isFarFromAllSpawns(pt)) return false;
      const cid = componentId[pt.y][pt.x];
      if (cid < 0 || sizes[cid] < minEmptyComponentSize) return false;
      return countEmptyNeighbors(tiles, pt.x, pt.y) >= 2;
    });
  };

  // Ensure enemies NEVER spawn boxed-in or isolated in small pockets by opening blocks if needed
  let enemyCandidates = findQualifiedEnemySpawns();
  let safetyUnblock = 0;
  while (enemyCandidates.length < baseCount + 4 && safetyUnblock < 40) {
    safetyUnblock += 1;
    const { componentId, sizes } = getEmptyConnectedComponents(tiles);
    let bestCid = 0;
    let bestSize = -1;
    for (let c = 0; c < sizes.length; c++) {
      if (sizes[c] > bestSize) {
        bestSize = sizes[c];
        bestCid = c;
      }
    }

    const expandBlocks = openCandidates.filter((pt) => {
      if (tiles[pt.y][pt.x] !== TileType.BLOCK) return false;
      const adjMain =
        (pt.x + 1 < width && componentId[pt.y][pt.x + 1] === bestCid) ||
        (pt.x - 1 >= 0 && componentId[pt.y][pt.x - 1] === bestCid) ||
        (pt.y + 1 < height && componentId[pt.y + 1][pt.x] === bestCid) ||
        (pt.y - 1 >= 0 && componentId[pt.y - 1][pt.x] === bestCid);
      return adjMain;
    });

    const fallbackBlocks = openCandidates.filter((pt) => tiles[pt.y][pt.x] === TileType.BLOCK);
    const chosenBlock = rng.pick(expandBlocks.length > 0 ? expandBlocks : fallbackBlocks);
    if (!chosenBlock) break;
    tiles[chosenBlock.y][chosenBlock.x] = TileType.EMPTY;
    enemyCandidates = findQualifiedEnemySpawns();
  }

  // Final fallback relaxing >=2 neighbor requirement only if map is extraordinarily tight, while still enforcing component >= 8
  if (enemyCandidates.length < baseCount) {
    const { componentId, sizes } = getEmptyConnectedComponents(tiles);
    enemyCandidates = openCandidates.filter((pt) => {
      if (tiles[pt.y][pt.x] !== TileType.EMPTY) return false;
      if (!isFarFromAllSpawns(pt)) return false;
      const cid = componentId[pt.y][pt.x];
      return cid >= 0 && sizes[cid] >= minEmptyComponentSize;
    });
  }

  const enemySpawns: Array<{ gx: number; gy: number; type: EnemyTypeId }> = [];
  const pool = [...enemyCandidates];
  const roster = biome.enemyRoster;
  const isMiniBoss = !isBoss && isMiniBossStage(level);

  if (isMiniBoss && pool.length > 0) {
    // Prefer placing the mini-boss at least 6 radial tiles from every active player corner.
    let bestPoolIdx = pool.findIndex((pt) =>
      cornerSpawns.every((sp) => Math.hypot(pt.x - sp.x, pt.y - sp.y) >= 6)
    );
    if (bestPoolIdx < 0) {
      bestPoolIdx = rng.int(0, pool.length - 1);
    }
    const miniCell = pool.splice(bestPoolIdx, 1)[0];
    enemySpawns.push({ gx: miniCell.x, gy: miniCell.y, type: 'DEATH_ECHO' });
  }

  for (let i = enemySpawns.length; i < baseCount && pool.length > 0; i++) {
    const idx = rng.int(0, pool.length - 1);
    const cell = pool.splice(idx, 1)[0];
    const roll = rng.next();
    let type: EnemyTypeId = roster[0] ?? 'ARANA';
    if (!isBoss && roster.length > 1) {
      if (i === (isMiniBoss ? 1 : 0)) {
        type = roster[Math.min(1, roster.length - 1)];
      } else {
        const pickedIdx = Math.min(roster.length - 1, Math.floor(roll * roster.length));
        type = roster[pickedIdx];
      }
    }
    enemySpawns.push({ gx: cell.x, gy: cell.y, type });
  }

  // Pre-seed 1 Variant Pet Egg + 1 VISOR +1 + 1 classic upgrade hidden in destructible blocks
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
      const stagePetVariant = pickPetEggVariantForLevel(seed, level);
      itemSpawns.push({
        gx: mountCell.x,
        gy: mountCell.y,
        powerupId: petVariantToPowerupId(stagePetVariant),
      });
    }

    const otherBlocks = blockCells.filter((b) => !mountCell || b.x !== mountCell.x || b.y !== mountCell.y);
    const nearVisionBlocks = otherBlocks.filter(
      (b) => Math.abs(b.x - playerSpawn.x) + Math.abs(b.y - playerSpawn.y) <= 7
    );
    const visionCell = rng.pick(nearVisionBlocks.length > 0 ? nearVisionBlocks : otherBlocks);
    if (visionCell) {
      itemSpawns.push({
        gx: visionCell.x,
        gy: visionCell.y,
        powerupId: 'VISION_UP',
      });
    }

    const remainingBlocks = otherBlocks.filter((b) => !visionCell || b.x !== visionCell.x || b.y !== visionCell.y);
    const classicCell = rng.pick(remainingBlocks);
    if (classicCell) {
      const stagePowerPool: PowerupId[] = ['BOMB_UP', 'FIRE_UP', 'SPEED_UP', 'KICK', 'GRAB', 'VISION_UP'];
      itemSpawns.push({
        gx: classicCell.x,
        gy: classicCell.y,
        powerupId: rng.pick(stagePowerPool) ?? 'BOMB_UP',
      });
    }

    const packBlocks = remainingBlocks.filter((b) => !classicCell || b.x !== classicCell.x || b.y !== classicCell.y);
    const packCell = rng.pick(packBlocks);
    if (packCell) {
      const bombPackPool: PowerupId[] = [
        'BOMB_PACK_PIERCE',
        'BOMB_PACK_CRYO',
        'BOMB_PACK_CLUSTER',
        'BOMB_PACK_REMOTE',
      ];
      itemSpawns.push({
        gx: packCell.x,
        gy: packCell.y,
        powerupId: rng.pick(bombPackPool) ?? 'BOMB_PACK_PIERCE',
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
    return cornerSpawns.every((sp) => Math.abs(pt.x - sp.x) + Math.abs(pt.y - sp.y) >= 3);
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
    worldIndex: biome.worldIndex,
    worldName: biome.name,
    bossType: biome.bossType,
    destructibleVariant,
    wallTheme,
    tiles,
    castleLayout,
    platform,
    playerSpawn,
    enemySpawns,
    itemSpawns,
    trampolines: trampolineSpawns,
  };
}
