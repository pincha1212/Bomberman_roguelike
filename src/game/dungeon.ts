import { isHazardousFloorKey } from '../engine/floorSpriteRegistry';
import {
  computeOrthoBoardReconnectUpdates,
  isBridgeFloorKey,
  isLavaSurfaceKey,
  isPreservableEdgeKey,
  isWaterSurfaceKey,
} from '../engine/orthogonalAutotileAtlas';
import {
  ensureWaterRailsHaveWalkablePlanks,
  generateMinecartTrackNetwork,
  getReservedRailCorridorKeys,
} from './minecart';
import { getWorldBiomeByTheme, getWorldBiomeForLevel } from './powerups';
import {
  BOT_CARDINAL_STEPS,
  isBossStage,
  isOutsidePlayerSpawnSafetyZones,
  resolvePlayablePlayerSpawns,
} from './rules';
import {
  carveBattleRoyaleSpawns,
  resolveBattleRoyaleSpawnPoints,
} from './battleRoyale';
import {
  computeShapeAwareCornerSpawns,
  createShapeVoidMask,
  generateBiomeFloorLayers,
  generateBiomeWallThemes,
  generateStructuredBlocksGrid,
  getLandmarkCourtyardPillars,
  resolveCampaignStageBlueprint,
  sealVoidPerimeterWalls,
} from './mapBiomeGenerator';
import {
  generateConnectedRoomsLayout,
  type RoomCompositionArchetype,
} from './roomDungeonGenerator';
import {
  autoGenerateEdgeStairs,
  buildTerrainBarrierGrid,
  directionToOrthoBit,
} from './terrainBarriers';
import {
  applyStableConnectorPathsToFloors,
  buildSingleStableEstablishment,
  generateStableEstablishments,
  getAllStableReservedKeys,
  verifyStableAccessibility,
  type StableEstablishment,
} from './stables';
import {
  CustomRailTile,
  Direction,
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

export function getReachableNonWallTiles(
  tiles: TileType[][],
  start: GridPoint,
  blockedKeys?: ReadonlySet<string>,
  canCrossEdge?: (fromX: number, fromY: number, dir: Direction) => boolean
): Set<string> {
  const height = tiles.length;
  const width = tiles[0]?.length ?? 0;
  if (tiles[start.y]?.[start.x] === TileType.WALL || blockedKeys?.has(key(start.x, start.y))) {
    return new Set();
  }
  const visited = new Set<string>([key(start.x, start.y)]);
  const queue: GridPoint[] = [start];

  while (queue.length > 0) {
    const curr = queue.shift()!;
    for (const step of BOT_CARDINAL_STEPS) {
      const nx = curr.x + step.dx;
      const ny = curr.y + step.dy;
      if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
      if (tiles[ny][nx] === TileType.WALL) continue;
      const k = key(nx, ny);
      if (blockedKeys?.has(k) || visited.has(k)) continue;
      if (canCrossEdge && !canCrossEdge(curr.x, curr.y, step.dir)) continue;
      visited.add(k);
      queue.push({ x: nx, y: ny });
    }
  }
  return visited;
}

export function getEmptyConnectedComponents(
  tiles: TileType[][],
  blockedKeys?: ReadonlySet<string>
): {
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
      if (tiles[y][x] !== TileType.EMPTY || componentId[y][x] !== -1 || blockedKeys?.has(key(x, y))) continue;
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
          if (tiles[ny][nx] !== TileType.EMPTY || componentId[ny][nx] !== -1 || blockedKeys?.has(key(nx, ny))) continue;
          componentId[ny][nx] = cid;
          queue.push({ x: nx, y: ny });
        }
      }
      sizes.push(size);
    }
  }

  return { componentId, sizes };
}

function countNonWallNeighbors(
  tiles: TileType[][],
  x: number,
  y: number,
  blockedKeys?: ReadonlySet<string>
): number {
  const height = tiles.length;
  const width = tiles[0]?.length ?? 0;
  let count = 0;
  if (x + 1 < width && tiles[y][x + 1] !== TileType.WALL && !blockedKeys?.has(key(x + 1, y))) count += 1;
  if (x - 1 >= 0 && tiles[y][x - 1] !== TileType.WALL && !blockedKeys?.has(key(x - 1, y))) count += 1;
  if (y + 1 < height && tiles[y + 1][x] !== TileType.WALL && !blockedKeys?.has(key(x, y + 1))) count += 1;
  if (y - 1 >= 0 && tiles[y - 1][x] !== TileType.WALL && !blockedKeys?.has(key(x, y - 1))) count += 1;
  return count;
}

function countEmptyNeighbors(
  tiles: TileType[][],
  x: number,
  y: number,
  blockedKeys?: ReadonlySet<string>
): number {
  const height = tiles.length;
  const width = tiles[0]?.length ?? 0;
  let count = 0;
  if (x + 1 < width && tiles[y][x + 1] === TileType.EMPTY && !blockedKeys?.has(key(x + 1, y))) count += 1;
  if (x - 1 >= 0 && tiles[y][x - 1] === TileType.EMPTY && !blockedKeys?.has(key(x - 1, y))) count += 1;
  if (y + 1 < height && tiles[y + 1][x] === TileType.EMPTY && !blockedKeys?.has(key(x, y + 1))) count += 1;
  if (y - 1 >= 0 && tiles[y - 1][x] === TileType.EMPTY && !blockedKeys?.has(key(x, y - 1))) count += 1;
  return count;
}

function has2x2InteriorWall(tiles: TileType[][], voidMask?: readonly (readonly boolean[])[]): boolean {
  const height = tiles.length;
  const width = tiles[0]?.length ?? 0;
  for (let y = 1; y < height - 2; y++) {
    for (let x = 1; x < width - 2; x++) {
      if (
        voidMask &&
        (voidMask[y]?.[x] || voidMask[y]?.[x + 1] || voidMask[y + 1]?.[x] || voidMask[y + 1]?.[x + 1])
      ) {
        continue;
      }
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
 * Checks using Tarjan's algorithm whether the walkable (non-WALL & non-blocked) graph of the arena
 * is 100% connected AND biconnected (zero articulation points / cut-vertices).
 */
export function hasWalkableArticulationPoint(
  tiles: TileType[][],
  start: GridPoint,
  blockedKeys?: ReadonlySet<string>
): boolean {
  const height = tiles.length;
  const width = tiles[0]?.length ?? 0;
  if (
    height === 0 ||
    width === 0 ||
    tiles[start.y]?.[start.x] === TileType.WALL ||
    blockedKeys?.has(key(start.x, start.y))
  ) {
    return true;
  }

  let totalWalkable = 0;
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      if (tiles[y][x] !== TileType.WALL && !blockedKeys?.has(key(x, y))) {
        totalWalkable += 1;
      }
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
      if (tiles[vy][vx] === TileType.WALL || blockedKeys?.has(key(vx, vy))) continue;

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
 * Generates a classic Bomberman (even, even) pillar lattice (avoiding void cutouts and keeping
 * shaped silhouettes biconnected) and joins a curated random subset of adjacent pillars into wall segments.
 */
export function buildBombermanPillarUnions(params: {
  tiles: TileType[][];
  playerSpawn: GridPoint;
  rng: SeededRng;
  isBoss: boolean;
  reservedOpenKeys?: ReadonlySet<string>;
  voidMask?: readonly (readonly boolean[])[];
}): void {
  const { tiles, playerSpawn, rng, isBoss, reservedOpenKeys, voidMask } = params;
  const height = tiles.length;
  const width = tiles[0]?.length ?? 0;
  const cx = Math.floor(width / 2);
  const cy = Math.floor(height / 2);
  const hasCutouts = Boolean(voidMask?.some((r) => r.some(Boolean)));

  const isBossArenaCell = (x: number, y: number): boolean =>
    isBoss && Math.abs(x - cx) <= 3 && Math.abs(y - cy) <= 3;

  const isProtectedVoidPerimeter = (x: number, y: number): boolean =>
    Boolean(voidMask?.[y]?.[x]) ||
    x <= 0 ||
    y <= 0 ||
    x >= width - 1 ||
    y >= height - 1 ||
    Boolean(voidMask?.[y - 1]?.[x]) ||
    Boolean(voidMask?.[y + 1]?.[x]) ||
    Boolean(voidMask?.[y]?.[x - 1]) ||
    Boolean(voidMask?.[y]?.[x + 1]);

  // 1. Place the classic Bomberman (even, even) stone pillar lattice cleanly inside non-void interior
  const placedPillars: GridPoint[] = [];
  for (let y = 2; y < height - 2; y += 2) {
    for (let x = 2; x < width - 2; x += 2) {
      if (isBossArenaCell(x, y) || reservedOpenKeys?.has(key(x, y))) continue;
      if (tiles[y][x] !== TileType.EMPTY || isProtectedVoidPerimeter(x, y)) continue;
      tiles[y][x] = TileType.WALL;
      placedPillars.push({ x, y });
    }
  }

  // On non-rectangular void silhouettes, remove any pillar adjacent to stepped/diagonal void walls
  // that created a single-exit corner or articulation point.
  if (hasCutouts) {
    for (const p of placedPillars) {
      let causedDeadEnd = false;
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const nx = p.x + dx;
        const ny = p.y + dy;
        if (nx > 0 && ny > 0 && nx < width - 1 && ny < height - 1 && tiles[ny][nx] !== TileType.WALL) {
          if (countNonWallNeighbors(tiles, nx, ny) < 2) {
            causedDeadEnd = true;
            break;
          }
        }
      }
      if (causedDeadEnd) {
        tiles[p.y][p.x] = TileType.EMPTY;
      }
    }

    if (hasWalkableArticulationPoint(tiles, playerSpawn)) {
      for (const p of placedPillars) {
        if (tiles[p.y][p.x] !== TileType.WALL) continue;
        // Prefer clearing pillars closest to a void-perimeter wall first
        const nearVoidWall =
          isProtectedVoidPerimeter(p.x + 1, p.y) ||
          isProtectedVoidPerimeter(p.x - 1, p.y) ||
          isProtectedVoidPerimeter(p.x, p.y + 1) ||
          isProtectedVoidPerimeter(p.x, p.y - 1);
        if (!nearVoidWall) continue;
        tiles[p.y][p.x] = TileType.EMPTY;
        if (!hasWalkableArticulationPoint(tiles, playerSpawn)) break;
      }
    }
  }

  const parent = new Map<string, string>();
  const compSize = new Map<string, number>();
  for (let y = 2; y < height - 2; y += 2) {
    for (let x = 2; x < width - 2; x += 2) {
      if (tiles[y][x] !== TileType.WALL || isProtectedVoidPerimeter(x, y)) continue;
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
  const maxStraightSpan = 5;
  const baseBiconnected = !hasWalkableArticulationPoint(tiles, playerSpawn);
  const baseReachableCount = getReachableNonWallTiles(tiles, playerSpawn).size;

  const tryPlaceBridge = (bridge: PillarBridgeCandidate): boolean => {
    const { bx, by, ax, ay, cx: px2, cy: py2, horiz } = bridge;
    if (bx <= 1 || by <= 1 || bx >= width - 2 || by >= height - 2) return false;
    if (isProtectedVoidPerimeter(bx, by)) return false;
    if (reservedOpenKeys?.has(key(bx, by))) return false;
    if (tiles[by][bx] !== TileType.EMPTY) return false;
    if (tiles[ay][ax] !== TileType.WALL || tiles[py2][px2] !== TileType.WALL) return false;
    if (!parent.has(key(ax, ay)) || !parent.has(key(px2, py2))) return false;

    const rootA = findRoot(key(ax, ay));
    const rootB = findRoot(key(px2, py2));
    if (rootA === rootB) return false;

    const sizeA = compSize.get(rootA) ?? 1;
    const sizeB = compSize.get(rootB) ?? 1;
    if (sizeA + sizeB > maxClusterPillars) return false;

    tiles[by][bx] = TileType.WALL;

    const span = getWallAxisSpan(tiles, bx, by, horiz ? 1 : 0, horiz ? 0 : 1);
    if (span > maxStraightSpan) {
      tiles[by][bx] = TileType.EMPTY;
      return false;
    }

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

    if (has2x2InteriorWall(tiles, voidMask)) {
      tiles[by][bx] = TileType.EMPTY;
      return false;
    }
    if (baseBiconnected) {
      if (hasWalkableArticulationPoint(tiles, playerSpawn)) {
        tiles[by][bx] = TileType.EMPTY;
        return false;
      }
    } else if (getReachableNonWallTiles(tiles, playerSpawn).size < baseReachableCount) {
      tiles[by][bx] = TileType.EMPTY;
      return false;
    }

    parent.set(rootB, rootA);
    compSize.set(rootA, sizeA + sizeB);
    return true;
  };

  let unionsPlaced = 0;

  if (!isBoss && rng.next() < 0.72) {
    const hubCenters: GridPoint[] = [];
    for (let y = 4; y <= height - 5; y += 2) {
      for (let x = 4; x <= width - 5; x += 2) {
        if (parent.has(key(x, y))) {
          hubCenters.push({ x, y });
        }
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
      const wantArms = rng.next() < 0.45 ? 4 : 3;
      for (let a = 0; a < wantArms; a++) {
        if (tryPlaceBridge(armBridges[a])) {
          unionsPlaced += 1;
        }
      }
    }
  }

  const candidates: PillarBridgeCandidate[] = [];
  for (let y = 2; y < height - 2; y += 2) {
    for (let x = 2; x < width - 4; x += 2) {
      if (parent.has(key(x, y)) && parent.has(key(x + 2, y))) {
        candidates.push({ bx: x + 1, by: y, ax: x, ay: y, cx: x + 2, cy: y, horiz: true });
      }
    }
  }
  for (let y = 2; y < height - 4; y += 2) {
    for (let x = 2; x < width - 2; x += 2) {
      if (parent.has(key(x, y)) && parent.has(key(x, y + 2))) {
        candidates.push({ bx: x, by: y + 1, ax: x, ay: y, cx: x, cy: y + 2, horiz: false });
      }
    }
  }

  shuffleInPlace(candidates, rng);
  const targetUnions = isBoss ? rng.int(2, 4) : rng.int(5, 10);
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
  variantCount = DESTRUCTIBLE_VARIANT_COUNT,
  wallTheme?: WallThemeId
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
    const pool =
      lv === safeLevel && wallTheme
        ? getWorldBiomeByTheme(wallTheme).destructiblePool
        : getWorldBiomeForLevel(lv).destructiblePool;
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

function railConnectionsToEditorPiece(
  connections: readonly Direction[],
  kind: string
): { kind: 'straight' | 'curve' | 'fork' | 'boost'; rotation: 0 | 1 | 2 | 3 } | null {
  const has = (d: Direction) => connections.includes(d);
  const u = has('up');
  const d = has('down');
  const l = has('left');
  const r = has('right');
  const count = (u ? 1 : 0) + (d ? 1 : 0) + (l ? 1 : 0) + (r ? 1 : 0);

  if (count >= 3 || kind === 'fork') {
    if (d && l && r) return { kind: 'fork', rotation: 0 };
    if (u && d && l) return { kind: 'fork', rotation: 1 };
    if (u && l && r) return { kind: 'fork', rotation: 2 };
    return { kind: 'fork', rotation: 3 };
  }
  if ((u && r) || (r && d) || (d && l) || (l && u)) {
    if (u && r) return { kind: 'curve', rotation: 0 };
    if (r && d) return { kind: 'curve', rotation: 1 };
    if (d && l) return { kind: 'curve', rotation: 2 };
    return { kind: 'curve', rotation: 3 };
  }
  const editorKind = kind === 'boost' ? 'boost' : 'straight';
  if (l || r) return { kind: editorKind, rotation: 1 };
  return { kind: editorKind, rotation: 0 };
}

export function generateArcadeStage(params: {
  seed: string;
  level: number;
  isBoss?: boolean;
  playerCount?: number;
  connectedRooms?: boolean;
  roomComposition?: RoomCompositionArchetype;
  wallTheme?: WallThemeId;
  allowStables?: boolean;
}): GeneratedMapData {
  const { seed, level } = params;
  const isBoss = params.isBoss ?? isBossStage(level);
  const playerCount = Math.max(1, Math.min(8, Math.floor(params.playerCount ?? 1)));
  const isEightPlayerArena = playerCount >= 8;
  const allowStables = params.allowStables ?? (!isBoss && !isEightPlayerArena);
  const rng = createRng(`${seed}|level:${level}|${isBoss ? 'boss' : 'stage'}`);
  const biome = params.wallTheme ? getWorldBiomeByTheme(params.wallTheme) : getWorldBiomeForLevel(level);
  const wallTheme = biome.wallTheme;
  const destructibleVariant = selectLevelDestructibleVariant(
    seed,
    level,
    DESTRUCTIBLE_VARIANT_COUNT,
    wallTheme
  );

  if (params.connectedRooms) {
    const roomCount = isBoss
      ? 3
      : isEightPlayerArena
        ? 9
        : Math.min(7, Math.max(4, 4 + (hashSeed(`${seed}|rc:${level}`) % 3)));
    const targetW = isEightPlayerArena ? 33 : roomCount >= 6 ? 33 : 29;
    const targetH = isEightPlayerArena ? 33 : roomCount >= 6 ? 25 : 23;
    const layout = generateConnectedRoomsLayout({
      width: targetW,
      height: targetH,
      targetRooms: roomCount,
      connectorKind: 'mixed',
      composition: params.roomComposition ?? 'auto',
      wallTheme,
      seed: `${seed}|rooms:${level}`,
      includeBlocks: true,
      addLoops: true,
      isBoss,
      allowBiomeHazards: true,
    });

    const { tiles, voidMask, floorTiles, floorRotations, platformOverlays } = layout;
    const barrierGrid = buildTerrainBarrierGrid(floorTiles, floorRotations, platformOverlays);
    const collisionVoidMask = voidMask.map((row, y) =>
      row.map(
        (isV, x) =>
          Boolean(isV) &&
          !(isBridgeFloorKey(floorTiles[y]?.[x]) || isBridgeFloorKey(platformOverlays[y]?.[x]))
      )
    );

    const hazardBlockedKeys = new Set<string>();
    const corridorKeys = new Set<string>();
    for (const corr of layout.corridors) {
      for (const c of corr.cells) corridorKeys.add(key(c.x, c.y));
    }
    for (const rm of layout.rooms) {
      for (const d of rm.doorways) corridorKeys.add(key(d.x, d.y));
    }
    for (let y = 0; y < layout.height; y++) {
      for (let x = 0; x < layout.width; x++) {
        if (collisionVoidMask[y]?.[x]) {
          hazardBlockedKeys.add(key(x, y));
          continue;
        }
        if (isHazardousFloorKey(floorTiles[y]?.[x] ?? null, platformOverlays[y]?.[x] ?? null)) {
          hazardBlockedKeys.add(key(x, y));
        }
      }
    }

    const brSpawnBlockedKeys = new Set(hazardBlockedKeys);
    if (isEightPlayerArena) {
      for (let y = 0; y < layout.height; y++) {
        for (let x = 0; x < layout.width; x++) {
          if (voidMask[y]?.[x]) brSpawnBlockedKeys.add(key(x, y));
        }
      }
    }
    const allSpawns = isEightPlayerArena
      ? resolveBattleRoyaleSpawnPoints({
          tiles,
          voidMask,
          blockedKeys: brSpawnBlockedKeys,
          existingSpawns: layout.spawnPoints.filter((sp) => !voidMask[sp.y]?.[sp.x]),
          count: playerCount,
          canCrossEdge: barrierGrid.canCrossEdge,
        })
      : resolvePlayablePlayerSpawns({
          tiles,
          voidMask: collisionVoidMask,
          preferredSpawns: layout.spawnPoints.slice(0, 4),
          playerCount: 4,
          blockedKeys: hazardBlockedKeys,
          canCrossEdge: barrierGrid.canCrossEdge,
        });
    if (isEightPlayerArena) {
      carveBattleRoyaleSpawns(tiles, allSpawns, collisionVoidMask, hazardBlockedKeys);
    }
    const cornerSpawns = allSpawns.slice(0, playerCount);
    const playerSpawn: GridPoint = cornerSpawns[0] ?? layout.entrance;

    const reachable = getReachableNonWallTiles(
      tiles,
      playerSpawn,
      hazardBlockedKeys,
      barrierGrid.canCrossEdge
    );
    const safeKeys = new Set<string>();
    for (const sp of allSpawns) {
      safeKeys.add(key(sp.x, sp.y));
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        safeKeys.add(key(sp.x + dx, sp.y + dy));
      }
    }

    // Place campaign-only stables as discoverable wings off non-start rooms (sealed behind breakable blocks & fog-of-war)
    const roomStables: StableEstablishment[] = [];
    if (allowStables && !isBoss) {
      const wantKinds: Array<'stable' | 'abandoned_stable'> =
        wallTheme === 'volcanic' || wallTheme === 'obsidian' || wallTheme === 'ice'
          ? ['abandoned_stable', 'stable']
          : ['stable', 'abandoned_stable'];
      const candidateRooms = layout.rooms
        .filter((rm) => rm.role !== 'start')
        .sort((a, b) => b.w * b.h - a.w * a.h);
      const usedStableRects: Array<{ x: number; y: number; w: number; h: number }> = [];

      const isRectAllVoidFree = (rx0: number, ry0: number, rw: number, rh: number): boolean => {
        if (rx0 < 1 || ry0 < 1 || rx0 + rw > layout.width - 1 || ry0 + rh > layout.height - 1) return false;
        for (const u of usedStableRects) {
          if (rx0 < u.x + u.w + 1 && rx0 + rw + 1 > u.x && ry0 < u.y + u.h + 1 && ry0 + rh + 1 > u.y) {
            return false;
          }
        }
        for (let py = ry0; py < ry0 + rh; py++) {
          for (let px = rx0; px < rx0 + rw; px++) {
            if (!voidMask[py]?.[px]) return false;
          }
        }
        return true;
      };

      const tryPlaceInsideRoom = (
        kind: 'stable' | 'abandoned_stable',
        idx: number
      ): StableEstablishment | null => {
        for (const rm of candidateRooms) {
          const innerW = rm.w - 2;
          const innerH = rm.h - 2;
          const sizes: Array<{ sz: 'large' | 'compact'; w: number; h: number }> = [];
          if (innerW >= 7 && innerH >= 6) sizes.push({ sz: 'large', w: 7, h: 6 });
          if (innerW >= 6 && innerH >= 5) sizes.push({ sz: 'compact', w: 6, h: 5 });
          const doorSet = new Set(rm.doorways.map((d) => key(d.x, d.y)));
          for (const { sz, w, h } of sizes) {
            const ox = rm.x + 1 + Math.floor((innerW - w) / 2);
            const oy = rm.y + 1 + Math.floor((innerH - h) / 2);
            const overlapsUsed = usedStableRects.some(
              (u) => ox < u.x + u.w + 1 && ox + w + 1 > u.x && oy < u.y + u.h + 1 && oy + h + 1 > u.y
            );
            if (overlapsUsed) continue;
            let blocked = false;
            for (let ry = oy; ry < oy + h && !blocked; ry++) {
              for (let rx = ox; rx < ox + w; rx++) {
                if (
                  tiles[ry]?.[rx] === TileType.WALL ||
                  voidMask[ry]?.[rx] ||
                  corridorKeys.has(key(rx, ry)) ||
                  doorSet.has(key(rx, ry)) ||
                  isHazardousFloorKey(floorTiles[ry]?.[rx] ?? null, platformOverlays[ry]?.[rx] ?? null)
                ) {
                  blocked = true;
                  break;
                }
              }
            }
            if (blocked) continue;
            const built = buildSingleStableEstablishment({
              kind,
              x: ox,
              y: oy,
              size: sz,
              biome: wallTheme,
              width: layout.width,
              height: layout.height,
              tiles,
              voidMask,
              floorTiles,
              platformOverlays,
              seed: `${seed}|room-in-${kind}-${idx}-${level}`,
            });
            if (!built || !verifyStableAccessibility(built)) continue;
            // Verify room's doorways aren't sealed off by the stable's solid props
            const solidStable = new Set(
              built.props
                .filter((p) => p.kind !== 'straw_bedding' && p.kind !== 'straw_bedding_rotten')
                .map((p) => key(p.gx, p.gy))
            );
            let blocksDoor = false;
            for (const d of rm.doorways) {
              for (const [ddx, ddy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
                const nx = d.x + ddx;
                const ny = d.y + ddy;
                if (nx > rm.x && nx < rm.x + rm.w - 1 && ny > rm.y && ny < rm.y + rm.h - 1) {
                  if (solidStable.has(key(nx, ny))) {
                    blocksDoor = true;
                  }
                }
              }
            }
            if (blocksDoor) continue;
            // Clear any destructible blocks inside the stable footprint so it stays walkable
            for (let ry = oy; ry < oy + h; ry++) {
              for (let rx = ox; rx < ox + w; rx++) {
                if (tiles[ry]?.[rx] === TileType.BLOCK) tiles[ry][rx] = TileType.EMPTY;
              }
            }
            // Note: keep a breakable BLOCK right across the doorway entrance row if none exists? Better: leave open inside room,
            // since room doorways themselves are behind blocks & fog-of-war!
            usedStableRects.push({ x: ox, y: oy, w, h });
            return built;
          }
        }
        return null;
      };

      for (let idx = 0; idx < wantKinds.length; idx++) {
        const kind = wantKinds[idx];
        let placedEst: StableEstablishment | null = null;
        for (const rm of candidateRooms) {
          if (placedEst) break;
          const sizes: Array<{ sz: 'large' | 'compact'; w: number; h: number }> = [
            { sz: 'large', w: 7, h: 6 },
            { sz: 'compact', w: 6, h: 5 },
          ];
          for (const { sz, w, h } of sizes) {
            if (placedEst) break;
            const placements: Array<{
              ox: number;
              oy: number;
              doorCells: GridPoint[];
            }> = [
              {
                ox: Math.max(1, Math.min(layout.width - w - 1, rm.cx - Math.floor(w / 2))),
                oy: rm.y + rm.h + 1,
                doorCells: [
                  { x: Math.max(rm.x + 1, Math.min(rm.x + rm.w - 2, rm.cx)), y: rm.y + rm.h - 1 },
                  { x: Math.max(rm.x + 1, Math.min(rm.x + rm.w - 2, rm.cx)), y: rm.y + rm.h },
                ],
              },
              {
                ox: Math.max(1, Math.min(layout.width - w - 1, rm.cx - Math.floor(w / 2))),
                oy: rm.y - h - 1,
                doorCells: [
                  { x: Math.max(rm.x + 1, Math.min(rm.x + rm.w - 2, rm.cx)), y: rm.y - 1 },
                  { x: Math.max(rm.x + 1, Math.min(rm.x + rm.w - 2, rm.cx)), y: rm.y },
                ],
              },
              {
                ox: rm.x + rm.w + 1,
                oy: Math.max(1, Math.min(layout.height - h - 1, rm.cy - Math.floor(h / 2))),
                doorCells: [
                  { x: rm.x + rm.w - 1, y: rm.cy },
                  { x: rm.x + rm.w, y: rm.cy },
                ],
              },
              {
                ox: rm.x - w - 1,
                oy: Math.max(1, Math.min(layout.height - h - 1, rm.cy - Math.floor(h / 2))),
                doorCells: [
                  { x: rm.x, y: rm.cy },
                  { x: rm.x - 1, y: rm.cy },
                ],
              },
            ];
            for (const cand of placements) {
              if (!isRectAllVoidFree(cand.ox, cand.oy, w, h)) continue;
              const validDoors = cand.doorCells.every(
                (dc) => dc.x > 0 && dc.y > 0 && dc.x < layout.width - 1 && dc.y < layout.height - 1
              );
              if (!validDoors) continue;
              const isNorthWing = cand.oy + h + 1 === rm.y;
              const isSouthWing = cand.oy === rm.y + rm.h + 1;
              const isEastWing = cand.ox === rm.x + rm.w + 1;

              const apronBottom = Math.min(layout.height - 2, cand.oy + h);
              for (let ry = cand.oy; ry <= apronBottom; ry++) {
                for (let rx = cand.ox; rx < cand.ox + w; rx++) {
                  voidMask[ry][rx] = false;
                  collisionVoidMask[ry][rx] = false;
                  tiles[ry][rx] = TileType.EMPTY;
                  floorTiles[ry][rx] = 'pathDirt_15';
                  platformOverlays[ry][rx] = null;
                  hazardBlockedKeys.delete(key(rx, ry));
                }
              }
              // Seal doorway into the wing with a breakable BLOCK so players must explore and blast inside
              const sxTarget = cand.ox + Math.floor(w / 2);
              const syTarget = isNorthWing ? cand.oy + h : isSouthWing ? cand.oy : cand.oy + Math.floor(h / 2);
              let cxWalk = cand.doorCells[0].x;
              let cyWalk = cand.doorCells[0].y;
              for (let guard = 0; guard < 18; guard++) {
                voidMask[cyWalk][cxWalk] = false;
                collisionVoidMask[cyWalk][cxWalk] = false;
                floorTiles[cyWalk][cxWalk] = 'pathDirt_15';
                platformOverlays[cyWalk][cxWalk] = null;
                hazardBlockedKeys.delete(key(cxWalk, cyWalk));
                tiles[cyWalk][cxWalk] = guard === 1 ? TileType.BLOCK : TileType.EMPTY;
                if (cxWalk === sxTarget && cyWalk === syTarget) break;
                if (cyWalk !== syTarget) cyWalk += cyWalk < syTarget ? 1 : -1;
                else if (cxWalk !== sxTarget) cxWalk += cxWalk < sxTarget ? 1 : -1;
              }
              if (isSouthWing) {
                for (let rx = cand.ox; rx < cand.ox + w; rx++) {
                  if (cand.oy - 1 > 0) {
                    voidMask[cand.oy - 1][rx] = false;
                    collisionVoidMask[cand.oy - 1][rx] = false;
                    tiles[cand.oy - 1][rx] = TileType.EMPTY;
                    floorTiles[cand.oy - 1][rx] = 'pathDirt_15';
                  }
                }
              }
              if (!isNorthWing) {
                // Guarantee a clean side walkaround down to the south entrance apron
                const wrapX = isEastWing ? cand.ox - 1 : cand.ox + w < layout.width - 1 ? cand.ox + w : cand.ox - 1;
                if (wrapX >= 1 && wrapX < layout.width - 1) {
                  for (let ry = Math.max(1, cand.oy); ry <= apronBottom; ry++) {
                    voidMask[ry][wrapX] = false;
                    collisionVoidMask[ry][wrapX] = false;
                    tiles[ry][wrapX] = TileType.EMPTY;
                    floorTiles[ry][wrapX] = 'pathDirt_15';
                    platformOverlays[ry][wrapX] = null;
                    hazardBlockedKeys.delete(key(wrapX, ry));
                  }
                }
              }

              const built = buildSingleStableEstablishment({
                kind,
                x: cand.ox,
                y: cand.oy,
                size: sz,
                biome: wallTheme,
                width: layout.width,
                height: layout.height,
                tiles,
                voidMask,
                floorTiles,
                platformOverlays,
                seed: `${seed}|wing-${kind}-${idx}-${level}`,
              });
              if (built && verifyStableAccessibility(built)) {
                placedEst = built;
                usedStableRects.push({ x: cand.ox, y: cand.oy, w, h: h + 1 });
                break;
              }
            }
          }
        }
        if (!placedEst) {
          placedEst = tryPlaceInsideRoom(kind, idx);
        }
        if (placedEst) roomStables.push(placedEst);
      }

      if (roomStables.length > 0) {
        applyStableConnectorPathsToFloors({
          stables: roomStables,
          floorTiles,
          platformOverlays,
          tiles,
          voidMask,
        });
      }
    }
    const roomStableReserved = getAllStableReservedKeys(roomStables);

    const openCandidates: GridPoint[] = [];
    const blockCells: GridPoint[] = [];
    for (let y = 1; y < layout.height - 1; y++) {
      for (let x = 1; x < layout.width - 1; x++) {
        if (voidMask[y]?.[x]) continue;
        const k = key(x, y);
        if (roomStableReserved.has(k)) continue;
        if (tiles[y][x] === TileType.BLOCK && !hazardBlockedKeys.has(k)) {
          blockCells.push({ x, y });
        } else if (
          tiles[y][x] === TileType.EMPTY &&
          !hazardBlockedKeys.has(k) &&
          !corridorKeys.has(k) &&
          reachable.has(k)
        ) {
          openCandidates.push({ x, y });
        }
      }
    }

    const enemySpawns: Array<{ gx: number; gy: number; type: EnemyTypeId }> = [];
    const enemyPool = biome.enemyRoster;
    const desiredEnemies = isBoss ? 1 : Math.min(8, Math.max(4, 3 + Math.floor(level * 0.45)));
    const enemyCandidates = openCandidates.filter((pt) =>
      cornerSpawns.every((sp) => Math.hypot(pt.x - sp.x, pt.y - sp.y) >= 4.2) &&
      !safeKeys.has(key(pt.x, pt.y))
    );
    shuffleInPlace(enemyCandidates, rng);
    const chosenEnemyKeys = new Set<string>();
    for (const pt of enemyCandidates) {
      if (enemySpawns.length >= desiredEnemies) break;
      const k = key(pt.x, pt.y);
      if (chosenEnemyKeys.has(k)) continue;
      chosenEnemyKeys.add(k);
      enemySpawns.push({
        gx: pt.x,
        gy: pt.y,
        type: rng.pick(enemyPool) ?? enemyPool[0],
      });
    }

    const itemSpawns: Array<{ gx: number; gy: number; powerupId: PowerupId }> = [];
    if (blockCells.length > 0) {
      // Mounts and pet eggs are exclusive to stables — never pre-seed them inside regular blocks
      const visionCell = rng.pick(blockCells);
      if (visionCell) itemSpawns.push({ gx: visionCell.x, gy: visionCell.y, powerupId: 'VISION_UP' });
      const rest2 = blockCells.filter((b) => !visionCell || b.x !== visionCell.x || b.y !== visionCell.y);
      const powerCell = rng.pick(rest2);
      if (powerCell) {
        itemSpawns.push({
          gx: powerCell.x,
          gy: powerCell.y,
          powerupId: rng.pick(['BOMB_UP', 'FIRE_UP', 'SPEED_UP', 'KICK', 'GRAB'] as PowerupId[]) ?? 'BOMB_UP',
        });
      }
      const rest3 = rest2.filter((b) => !powerCell || b.x !== powerCell.x || b.y !== powerCell.y);
      const packCell = rng.pick(rest3);
      if (packCell) {
        itemSpawns.push({
          gx: packCell.x,
          gy: packCell.y,
          powerupId: rng.pick(['BOMB_PACK_PIERCE', 'BOMB_PACK_CRYO', 'BOMB_PACK_CLUSTER', 'BOMB_PACK_REMOTE'] as PowerupId[]) ?? 'BOMB_PACK_PIERCE',
        });
      }
    }

    const trampolineSpawns: Array<{ gx: number; gy: number }> = [];
    const tPool = openCandidates.filter(
      (pt) =>
        !safeKeys.has(key(pt.x, pt.y)) &&
        !chosenEnemyKeys.has(key(pt.x, pt.y)) &&
        cornerSpawns.every((sp) => Math.abs(pt.x - sp.x) + Math.abs(pt.y - sp.y) >= 3)
    );
    shuffleInPlace(tPool, rng);
    for (let i = 0; i < Math.min(3, tPool.length); i++) {
      trampolineSpawns.push({ gx: tPool[i].x, gy: tPool[i].y });
    }

    return {
      width: layout.width,
      height: layout.height,
      seed,
      worldIndex: biome.worldIndex,
      worldName: biome.name,
      bossType: biome.bossType,
      destructibleVariant,
      wallTheme,
      wallThemes: undefined,
      floorTheme: wallTheme,
      shape: 'rect',
      tiles,
      voidMask,
      floorTiles,
      floorRotations,
      platformOverlays,
      rails: [],
      spawnPoints: allSpawns,
      castleLayout: null,
      platform: null,
      playerSpawn,
      enemySpawns,
      itemSpawns,
      trampolines: trampolineSpawns,
      ...(roomStables.length > 0 ? { stables: roomStables } : {}),
    };
  }

  const blueprint = resolveCampaignStageBlueprint(seed, level, isBoss, wallTheme);
  const width = isEightPlayerArena ? Math.max(blueprint.width, 23) : blueprint.width;
  const height = isEightPlayerArena ? Math.max(blueprint.height, 19) : blueprint.height;
  const shape = isEightPlayerArena ? 'rect' : blueprint.shape;
  const { style, hazardKind } = blueprint;
  const voidMask = createShapeVoidMask(shape, width, height);

  const tiles: TileType[][] = Array.from({ length: height }, () =>
    Array.from({ length: width }, () => TileType.EMPTY)
  );
  sealVoidPerimeterWalls(tiles, voidMask);

  const baseCornerSpawns = computeShapeAwareCornerSpawns(tiles, voidMask);
  const allCornerSpawns = isEightPlayerArena
    ? resolveBattleRoyaleSpawnPoints({
        tiles,
        voidMask,
        existingSpawns: baseCornerSpawns,
        count: playerCount,
      })
    : baseCornerSpawns;
  const cornerSpawns = allCornerSpawns.slice(0, playerCount);
  const playerSpawn: GridPoint = cornerSpawns[0] ?? { x: 1, y: 1 };

  const safeKeys = new Set<string>();
  const isProtectedInterior = (x: number, y: number): boolean =>
    x > 0 &&
    y > 0 &&
    x < width - 1 &&
    y < height - 1 &&
    !voidMask[y]?.[x] &&
    tiles[y]?.[x] !== TileType.WALL;

  // Protect a clean L-corridor around all 4 shape spawns (1..4) for both gameplay & editor parity
  for (const sp of allCornerSpawns) {
    safeKeys.add(key(sp.x, sp.y));
    const dx = sp.x < width / 2 ? 1 : -1;
    const dy = sp.y < height / 2 ? 1 : -1;
    if (isProtectedInterior(sp.x + dx, sp.y)) safeKeys.add(key(sp.x + dx, sp.y));
    if (isProtectedInterior(sp.x - dx, sp.y)) safeKeys.add(key(sp.x - dx, sp.y));
    if (isProtectedInterior(sp.x, sp.y + dy)) safeKeys.add(key(sp.x, sp.y + dy));
    if (isProtectedInterior(sp.x, sp.y - dy)) safeKeys.add(key(sp.x, sp.y - dy));
    if (isProtectedInterior(sp.x + dx * 2, sp.y)) safeKeys.add(key(sp.x + dx * 2, sp.y));
    if (isProtectedInterior(sp.x, sp.y + dy * 2)) safeKeys.add(key(sp.x, sp.y + dy * 2));
  }

  // Only keep minecart corridors on rectangular/octagon layouts where void cutouts don't sever the ring
  const candidateRailKeys = shape === 'rect' ? getReservedRailCorridorKeys(width, height, isBoss) : new Set<string>();
  const landmarkOpenPillars = isBoss
    ? new Set<string>()
    : getLandmarkCourtyardPillars(width, height, style, hashSeed(`${seed}|pillars:${level}`));

  // Reserve open courtyards for rural stables & abandoned stables BEFORE pillar unions
  // so generated arcade stages naturally feature spacious, accessible stable clearings.
  const cxCenterPre = Math.floor(width / 2);
  const cyCenterPre = Math.floor(height / 2);
  const preStableBlocked: GridPoint[] = [];
  for (const rk of candidateRailKeys) {
    const [rx, ry] = rk.split(',').map(Number);
    if (Number.isFinite(rx) && Number.isFinite(ry)) preStableBlocked.push({ x: rx, y: ry });
  }
  if (isBoss) {
    for (let dy = -2; dy <= 2; dy++) {
      for (let dx = -2; dx <= 2; dx++) {
        preStableBlocked.push({ x: cxCenterPre + dx, y: cyCenterPre + dy });
      }
    }
  }
  const plannedStables: StableEstablishment[] =
    allowStables && !isBoss
      ? generateStableEstablishments({
          width,
          height,
          tiles,
          voidMask,
          blockedCells: preStableBlocked,
          spawnPoints: allCornerSpawns,
          seed: `${seed}|stables:${level}`,
          wallTheme,
          maxCount: 2,
          allowBlocks: false,
        })
      : [];
  const plannedStableKeys = getAllStableReservedKeys(plannedStables);
  for (const est of plannedStables) {
    for (const et of est.entranceTiles) {
      plannedStableKeys.add(key(et.x, et.y + 1));
    }
  }

  const reservedOpenKeys = new Set<string>([...candidateRailKeys, ...landmarkOpenPillars, ...plannedStableKeys]);

  buildBombermanPillarUnions({
    tiles,
    playerSpawn,
    rng,
    isBoss,
    reservedOpenKeys,
    voidMask,
  });

  // Guarantee all 4 spawn points + >= 2 cardinal exits stay cleanly EMPTY after pillar unions
  for (const sp of allCornerSpawns) {
    tiles[sp.y][sp.x] = TileType.EMPTY;
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const nx = sp.x + dx;
      const ny = sp.y + dy;
      if (nx > 0 && ny > 0 && nx < width - 1 && ny < height - 1 && !voidMask[ny]?.[nx]) {
        const touchesVoid =
          voidMask[ny - 1]?.[nx] || voidMask[ny + 1]?.[nx] || voidMask[ny]?.[nx - 1] || voidMask[ny]?.[nx + 1];
        if (!touchesVoid && safeKeys.has(key(nx, ny))) {
          tiles[ny][nx] = TileType.EMPTY;
        }
      }
    }
  }

  const validRails: CustomRailTile[] = [];
  const validRailKeySet = new Set<string>();
  if (shape === 'rect') {
    const trackNet = generateMinecartTrackNetwork({ width, height, isBoss, level });
    for (const r of trackNet.rails) {
      if (r.kind === 'ramp' || r.kind === 'aerial' || r.elevation !== 0) continue;
      if (r.gx <= 0 || r.gy <= 0 || r.gx >= width - 1 || r.gy >= height - 1) continue;
      if (voidMask[r.gy]?.[r.gx] || tiles[r.gy]?.[r.gx] !== TileType.EMPTY) continue;
      if (safeKeys.has(key(r.gx, r.gy)) || plannedStableKeys.has(key(r.gx, r.gy))) continue;
      if (validRailKeySet.has(key(r.gx, r.gy))) continue;
      const piece = railConnectionsToEditorPiece(r.connections, r.kind);
      if (piece) {
        validRails.push({ gx: r.gx, gy: r.gy, kind: piece.kind, rotation: piece.rotation });
        validRailKeySet.add(key(r.gx, r.gy));
      }
    }
  }

  // Generate unified autotile floors, bordures, room-connecting stairs, and small water/lava divider pockets
  const floorResult = generateBiomeFloorLayers(
    tiles,
    voidMask,
    style,
    `${seed}|floors:${level}`,
    {
      hazardKind,
      spawnSafePoints: allCornerSpawns,
      isBoss,
      railCoords: validRailKeySet,
      reservedFlatKeys: plannedStableKeys,
    }
  );
  const { floorTiles, floorRotations, platformOverlays } = floorResult;
  ensureWaterRailsHaveWalkablePlanks({
    rails: validRails,
    voidMask,
    floorTiles,
    platformOverlays,
  });

  // Validate planned stables against final walls, voids, rails, bridges, stairs & hazards.
  // Clear any non-bridge/non-stair minor hazard inside a planned courtyard back to dirt so the stable sits on dry rural ground.
  const cxCenter = Math.floor(width / 2);
  const cyCenter = Math.floor(height / 2);
  const stables: StableEstablishment[] = plannedStables
    .filter((est) => {
      for (let ry = est.y; ry < est.y + est.height; ry++) {
        for (let rx = est.x; rx < est.x + est.width; rx++) {
          if (tiles[ry]?.[rx] === TileType.WALL || voidMask[ry]?.[rx]) return false;
          if (validRailKeySet.has(key(rx, ry))) return false;
          const fk = floorTiles[ry]?.[rx] ?? null;
          const ok = platformOverlays[ry]?.[rx] ?? null;
          if (isBridgeFloorKey(ok) || isBridgeFloorKey(fk)) return false;
        }
      }
      for (const et of est.entranceTiles) {
        const ay = et.y + 1;
        if (ay >= height - 1) return false;
        if (tiles[ay]?.[et.x] === TileType.WALL || voidMask[ay]?.[et.x]) return false;
        if (validRailKeySet.has(key(et.x, ay))) return false;
        const afk = floorTiles[ay]?.[et.x] ?? null;
        const aok = platformOverlays[ay]?.[et.x] ?? null;
        if (isBridgeFloorKey(aok) || isBridgeFloorKey(afk)) return false;
      }
      return true;
    })
    .map((est) => {
      const prunedPath: GridPoint[] = [];
      for (const pt of est.pathTiles) {
        if (pt.x <= 0 || pt.y <= 0 || pt.x >= width - 1 || pt.y >= height - 1) break;
        if (tiles[pt.y]?.[pt.x] === TileType.WALL || voidMask[pt.y]?.[pt.x]) break;
        if (validRailKeySet.has(key(pt.x, pt.y))) break;
        const fk = floorTiles[pt.y]?.[pt.x] ?? null;
        const ok = platformOverlays[pt.y]?.[pt.x] ?? null;
        if (isBridgeFloorKey(ok) || isBridgeFloorKey(fk)) break;
        if (isHazardousFloorKey(fk, ok)) break;
        prunedPath.push(pt);
      }
      const nextReserved: string[] = [];
      for (let ry = est.y; ry < est.y + est.height; ry++) {
        for (let rx = est.x; rx < est.x + est.width; rx++) {
          nextReserved.push(key(rx, ry));
        }
      }
      for (const pt of prunedPath) nextReserved.push(key(pt.x, pt.y));
      return {
        ...est,
        pathTiles: prunedPath,
        reservedKeys: nextReserved,
      };
    });
  const stableReservedKeys = getAllStableReservedKeys(stables);
  if (stables.length > 0) {
    // Ensure dry dirt floor inside each verified stable clearing before applying connector paths
    for (const est of stables) {
      for (let ry = est.y; ry < est.y + est.height; ry++) {
        for (let rx = est.x; rx < est.x + est.width; rx++) {
          if (isHazardousFloorKey(floorTiles[ry]?.[rx], platformOverlays[ry]?.[rx])) {
            floorTiles[ry][rx] = 'pathDirt_15';
            platformOverlays[ry][rx] = null;
          }
        }
      }
      for (const et of est.entranceTiles) {
        if (et.y + 1 < height - 1 && isHazardousFloorKey(floorTiles[et.y + 1]?.[et.x], platformOverlays[et.y + 1]?.[et.x])) {
          floorTiles[et.y + 1][et.x] = 'pathDirt_15';
          platformOverlays[et.y + 1][et.x] = null;
        }
      }
    }
    applyStableConnectorPathsToFloors({
      stables,
      floorTiles,
      platformOverlays,
      tiles,
      voidMask,
    });
  }

  // Populate context-aware destructible crates (automatically avoids spawns, rails, rail gaps, stairs/bridges, water/lava, and stables!)
  const reservedRailAndGapKeys = new Set<string>([...candidateRailKeys, ...validRailKeySet, ...stableReservedKeys]);
  const blockedTilesGrid = generateStructuredBlocksGrid(
    tiles,
    voidMask,
    floorTiles,
    platformOverlays,
    safeKeys,
    reservedRailAndGapKeys,
    `${seed}|blocks:${level}`
  );
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      if (tiles[y][x] === TileType.WALL || voidMask[y]?.[x]) continue;
      if (isBoss && Math.abs(x - cxCenter) <= 2 && Math.abs(y - cyCenter) <= 2) {
        tiles[y][x] = TileType.EMPTY;
        continue;
      }
      if (stableReservedKeys.has(key(x, y))) {
        tiles[y][x] = TileType.EMPTY;
        continue;
      }
      tiles[y][x] = blockedTilesGrid[y][x];
    }
  }

  const wallThemeResult = generateBiomeWallThemes(
    tiles,
    voidMask,
    floorTiles,
    platformOverlays,
    style,
    `${seed}|walls:${level}`,
    wallTheme
  );

  // Build non-walkable hazard set (unbridged water & lava) so spawns/enemies/trampolines NEVER land on hazards
  const hazardBlockedKeys = new Set<string>();
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (voidMask[y]?.[x]) continue;
      if (isHazardousFloorKey(floorTiles[y]?.[x], platformOverlays[y]?.[x])) {
        hazardBlockedKeys.add(key(x, y));
      }
    }
  }

  const reachable = getReachableNonWallTiles(tiles, playerSpawn, hazardBlockedKeys);
  const openCandidates: GridPoint[] = [];
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      if (voidMask[y]?.[x] || tiles[y][x] !== TileType.EMPTY) continue;
      const k = key(x, y);
      if (!reachable.has(k) || safeKeys.has(k) || hazardBlockedKeys.has(k) || stableReservedKeys.has(k)) continue;
      openCandidates.push({ x, y });
    }
  }

  const baseCount = isBoss ? 1 : Math.min(8, Math.max(3, 3 + Math.floor(level * 0.45)));
  const minEmptyComponentSize = 8;

  const isFarFromAllSpawns = (pt: GridPoint): boolean =>
    isOutsidePlayerSpawnSafetyZones(pt.x, pt.y, cornerSpawns);

  const findQualifiedEnemySpawns = (): GridPoint[] => {
    const { componentId, sizes } = getEmptyConnectedComponents(tiles, hazardBlockedKeys);
    return openCandidates.filter((pt) => {
      if (tiles[pt.y][pt.x] !== TileType.EMPTY || hazardBlockedKeys.has(key(pt.x, pt.y))) return false;
      if (!isFarFromAllSpawns(pt)) return false;
      const cid = componentId[pt.y][pt.x];
      if (cid < 0 || sizes[cid] < minEmptyComponentSize) return false;
      return countEmptyNeighbors(tiles, pt.x, pt.y, hazardBlockedKeys) >= 2;
    });
  };

  let enemyCandidates = findQualifiedEnemySpawns();
  let safetyUnblock = 0;
  while (enemyCandidates.length < baseCount + 4 && safetyUnblock < 40) {
    safetyUnblock += 1;
    const { componentId, sizes } = getEmptyConnectedComponents(tiles, hazardBlockedKeys);
    let bestCid = 0;
    let bestSize = -1;
    for (let c = 0; c < sizes.length; c++) {
      if (sizes[c] > bestSize) {
        bestSize = sizes[c];
        bestCid = c;
      }
    }

    const expandBlocks: GridPoint[] = [];
    const fallbackBlocks: GridPoint[] = [];
    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        if (tiles[y][x] !== TileType.BLOCK || voidMask[y]?.[x] || hazardBlockedKeys.has(key(x, y))) continue;
        fallbackBlocks.push({ x, y });
        const adjMain =
          (x + 1 < width && componentId[y][x + 1] === bestCid) ||
          (x - 1 >= 0 && componentId[y][x - 1] === bestCid) ||
          (y + 1 < height && componentId[y + 1][x] === bestCid) ||
          (y - 1 >= 0 && componentId[y - 1][x] === bestCid);
        if (adjMain) expandBlocks.push({ x, y });
      }
    }

    const chosenBlock = rng.pick(expandBlocks.length > 0 ? expandBlocks : fallbackBlocks);
    if (!chosenBlock) break;
    tiles[chosenBlock.y][chosenBlock.x] = TileType.EMPTY;
    if (reachable.has(key(chosenBlock.x, chosenBlock.y)) && !safeKeys.has(key(chosenBlock.x, chosenBlock.y))) {
      openCandidates.push(chosenBlock);
    }
    enemyCandidates = findQualifiedEnemySpawns();
  }

  if (enemyCandidates.length < baseCount) {
    const { componentId, sizes } = getEmptyConnectedComponents(tiles, hazardBlockedKeys);
    enemyCandidates = openCandidates.filter((pt) => {
      if (tiles[pt.y][pt.x] !== TileType.EMPTY || hazardBlockedKeys.has(key(pt.x, pt.y))) return false;
      if (!isFarFromAllSpawns(pt)) return false;
      const cid = componentId[pt.y][pt.x];
      return cid >= 0 && sizes[cid] >= minEmptyComponentSize;
    });
  }

  const enemySpawns: Array<{ gx: number; gy: number; type: EnemyTypeId }> = [];
  const pool = [...enemyCandidates];
  const roster = biome.enemyRoster;

  for (let i = enemySpawns.length; i < baseCount && pool.length > 0; i++) {
    const idx = rng.int(0, pool.length - 1);
    const cell = pool.splice(idx, 1)[0];
    const roll = rng.next();
    let type: EnemyTypeId = roster[0] ?? 'ARANA';
    if (!isBoss && roster.length > 1) {
      if (i === 0) {
        type = roster[Math.min(1, roster.length - 1)];
      } else {
        const pickedIdx = Math.min(roster.length - 1, Math.floor(roll * roster.length));
        type = roster[pickedIdx];
      }
    }
    enemySpawns.push({ gx: cell.x, gy: cell.y, type });
  }

  // Ensure at least 4 destructible blocks exist so item pre-seeding always succeeds
  const blockCells: GridPoint[] = [];
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      if (tiles[y][x] === TileType.BLOCK && !voidMask[y]?.[x] && !hazardBlockedKeys.has(key(x, y))) {
        blockCells.push({ x, y });
      }
    }
  }
  const itemSpawns: Array<{ gx: number; gy: number; powerupId: PowerupId }> = [];
  if (blockCells.length > 0) {
    // Mounts and pet eggs are exclusive to stables — never pre-seed them inside regular blocks
    const nearVisionBlocks = blockCells.filter(
      (b) => Math.abs(b.x - playerSpawn.x) + Math.abs(b.y - playerSpawn.y) <= 7
    );
    const visionCell = rng.pick(nearVisionBlocks.length > 0 ? nearVisionBlocks : blockCells);
    if (visionCell) {
      itemSpawns.push({ gx: visionCell.x, gy: visionCell.y, powerupId: 'VISION_UP' });
    }

    const otherBlocks = blockCells.filter((b) => !visionCell || b.x !== visionCell.x || b.y !== visionCell.y);
    const bonusCell = rng.pick(otherBlocks);
    if (bonusCell) {
      const bonusPool: PowerupId[] = ['BOMB_UP', 'FIRE_UP', 'SPEED_UP', 'HEALTH_UP', 'SHIELD_UP'];
      itemSpawns.push({
        gx: bonusCell.x,
        gy: bonusCell.y,
        powerupId: rng.pick(bonusPool) ?? 'BOMB_UP',
      });
    }

    const remainingBlocks = otherBlocks.filter((b) => !bonusCell || b.x !== bonusCell.x || b.y !== bonusCell.y);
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
    const k = key(pt.x, pt.y);
    if (tiles[pt.y][pt.x] !== TileType.EMPTY || hazardBlockedKeys.has(k) || validRailKeySet.has(k)) return false;
    if (safeKeys.has(k) || enemyKeySet.has(k)) return false;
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

  // Auto-generate crossing stairs along contiguous raised terrain borders facing open walkable cells
  let edgeStairs = autoGenerateEdgeStairs(
    tiles,
    floorTiles,
    floorRotations,
    platformOverlays,
    voidMask,
    floorResult.edgeStairs
  );

  // Repair pass: verify every corner spawn is truly reachable from playerSpawn under real terrainBarriers & void rules
  const repairVoidMask = voidMask.map((row, y) =>
    row.map(
      (isV, x) =>
        Boolean(isV) &&
        !(isBridgeFloorKey(floorTiles[y]?.[x]) || isBridgeFloorKey(platformOverlays[y]?.[x]))
    )
  );
  const nonWalkableForRepair = new Set<string>(hazardBlockedKeys);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (repairVoidMask[y]?.[x]) nonWalkableForRepair.add(key(x, y));
    }
  }

  for (let pass = 0; pass < 24; pass++) {
    const barrierGrid = buildTerrainBarrierGrid(floorTiles, floorRotations, platformOverlays, edgeStairs);
    const reached = getReachableNonWallTiles(
      tiles,
      playerSpawn,
      nonWalkableForRepair,
      barrierGrid.canCrossEdge
    );
    const missingSpawns = allCornerSpawns.filter((sp) => !reached.has(key(sp.x, sp.y)));
    if (missingSpawns.length === 0) break;

    let repairedEdge = false;
    for (const cellKey of reached) {
      if (repairedEdge) break;
      const [cx, cy] = cellKey.split(',').map(Number);
      for (const step of BOT_CARDINAL_STEPS) {
        const nx = cx + step.dx;
        const ny = cy + step.dy;
        if (nx <= 0 || ny <= 0 || nx >= width - 1 || ny >= height - 1) continue;
        if (tiles[ny][nx] === TileType.WALL || nonWalkableForRepair.has(key(nx, ny))) continue;
        if (reached.has(key(nx, ny))) continue;
        if (barrierGrid.canCrossEdge(cx, cy, step.dir)) continue;

        const curSpec = barrierGrid.specs[cy]?.[cx] ?? null;
        const nextSpec = barrierGrid.specs[ny]?.[nx] ?? null;
        const bit = directionToOrthoBit(step.dir);
        const oppBit = directionToOrthoBit(
          step.dir === 'right' ? 'left' : step.dir === 'left' ? 'right' : step.dir === 'down' ? 'up' : 'down'
        );

        if (curSpec?.kind === 'edge' && (curSpec.closedMask & bit) !== 0) {
          if (!edgeStairs) {
            edgeStairs = Array.from({ length: height }, () => Array.from({ length: width }, () => null));
          }
          edgeStairs[cy][cx] = (edgeStairs[cy][cx] ?? 0) | bit;
          repairedEdge = true;
          break;
        }
        if (nextSpec?.kind === 'edge' && (nextSpec.closedMask & oppBit) !== 0) {
          if (!edgeStairs) {
            edgeStairs = Array.from({ length: height }, () => Array.from({ length: width }, () => null));
          }
          edgeStairs[ny][nx] = (edgeStairs[ny][nx] ?? 0) | oppBit;
          repairedEdge = true;
          break;
        }
        if (
          curSpec?.kind === 'railing' &&
          !voidMask[cy]?.[cx] &&
          !isWaterSurfaceKey(floorTiles[cy]?.[cx]) &&
          !isLavaSurfaceKey(floorTiles[cy]?.[cx])
        ) {
          platformOverlays[cy][cx] = null;
          repairedEdge = true;
          break;
        }
        if (
          nextSpec?.kind === 'railing' &&
          !voidMask[ny]?.[nx] &&
          !isWaterSurfaceKey(floorTiles[ny]?.[nx]) &&
          !isLavaSurfaceKey(floorTiles[ny]?.[nx])
        ) {
          platformOverlays[ny][nx] = null;
          repairedEdge = true;
          break;
        }
      }
    }

    if (!repairedEdge) {
      // Fallback: if an outer corner spawn is cut off by a pure non-barrier wall pocket, carve a doorway
      const target = missingSpawns[0];
      const dx = target.x < width / 2 ? 1 : -1;
      const dy = target.y < height / 2 ? 1 : -1;
      if (tiles[target.y]?.[target.x + dx] === TileType.WALL && target.x + dx > 0 && target.x + dx < width - 1) {
        tiles[target.y][target.x + dx] = TileType.EMPTY;
      } else if (tiles[target.y + dy]?.[target.x] === TileType.WALL && target.y + dy > 0 && target.y + dy < height - 1) {
        tiles[target.y + dy][target.x] = TileType.EMPTY;
      } else {
        break;
      }
    }
  }

  const reconnectUpdates = computeOrthoBoardReconnectUpdates(floorTiles, voidMask, {
    floorRotations,
    platformOverlays,
    edgeStairs,
    isBlockedCell: (x, y) => tiles[y]?.[x] === TileType.WALL,
  });
  for (const u of reconnectUpdates) {
    if (isBridgeFloorKey(floorTiles[u.gy][u.gx]) || isPreservableEdgeKey(floorTiles[u.gy][u.gx])) {
      continue;
    }
    if (floorTiles[u.gy][u.gx] === 'pathBlend_0' && u.key === 'pathBlend_0') continue;
    if (
      floorTiles[u.gy][u.gx] === 'pathBlend_7' &&
      u.key === 'pathBlend_7' &&
      floorRotations[u.gy][u.gx] % 2 === u.rotation % 2
    ) {
      continue;
    }
    floorTiles[u.gy][u.gx] = u.key;
    floorRotations[u.gy][u.gx] = u.rotation;
  }

  const finalBarrierGrid = buildTerrainBarrierGrid(floorTiles, floorRotations, platformOverlays, edgeStairs);
  const verifiedSpawns = isEightPlayerArena
    ? resolveBattleRoyaleSpawnPoints({
        tiles,
        voidMask: repairVoidMask,
        blockedKeys: nonWalkableForRepair,
        existingSpawns: allCornerSpawns,
        count: playerCount,
        canCrossEdge: finalBarrierGrid.canCrossEdge,
      })
    : resolvePlayablePlayerSpawns({
        tiles,
        voidMask: repairVoidMask,
        preferredSpawns: allCornerSpawns,
        playerCount: 4,
        blockedKeys: nonWalkableForRepair,
        canCrossEdge: finalBarrierGrid.canCrossEdge,
      });
  if (isEightPlayerArena) {
    carveBattleRoyaleSpawns(tiles, verifiedSpawns, repairVoidMask, nonWalkableForRepair);
  }
  const verifiedPlayerSpawn = verifiedSpawns[0] ?? playerSpawn;
  const finalReachable = getReachableNonWallTiles(
    tiles,
    verifiedPlayerSpawn,
    nonWalkableForRepair,
    finalBarrierGrid.canCrossEdge
  );
  const filteredEnemySpawns = enemySpawns.filter((e) => finalReachable.has(key(e.gx, e.gy)));
  const filteredTrampolineSpawns = trampolineSpawns.filter((t) => finalReachable.has(key(t.gx, t.gy)));

  // Filter any null wallThemes cells strictly to WALL / BLOCK
  const wallThemesGrid = wallThemeResult.wallThemes;

  return {
    width,
    height,
    seed,
    worldIndex: biome.worldIndex,
    worldName: biome.name,
    bossType: biome.bossType,
    destructibleVariant,
    wallTheme,
    wallThemes: wallThemesGrid,
    floorTheme: wallTheme,
    shape,
    tiles,
    voidMask,
    floorTiles,
    floorRotations,
    platformOverlays,
    ...(edgeStairs ? { edgeStairs } : {}),
    rails: validRails,
    ...(stables.length > 0 ? { stables } : {}),
    spawnPoints: verifiedSpawns,
    castleLayout: null,
    platform: null,
    playerSpawn: verifiedPlayerSpawn,
    enemySpawns: filteredEnemySpawns,
    itemSpawns,
    trampolines: filteredTrampolineSpawns,
  };
}
