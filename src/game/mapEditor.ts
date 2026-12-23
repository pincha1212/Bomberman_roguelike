import { mapArenaSurfaceToFloorTileKey } from '../engine/floorTilesetAtlas';
import { type AnyFloorTileKey, isAnyFloorTileKey } from '../engine/floorSpriteRegistry';
import {
  computeOrthoBoardReconnectUpdates,
  computeOrthoCornerMask,
  computeOrthoMask,
  getOrthoFamilyFromKey,
  isBridgeFloorKey,
  resolveOrthoAutotile,
  resolveOrthoBlobAutotile,
  type OrthoAutotileFamily,
} from '../engine/orthogonalAutotileAtlas';
import {
  generateArcadeStage,
  getReachableNonWallTiles,
  hasWalkableArticulationPoint,
} from './dungeon';
import {
  directionsToOrthoMask,
  generateMinecartTrackNetwork,
  getEditorRailPorts,
} from './minecart';
import { isBossStage } from './rules';
import { TileType, type CustomRailTile, type Direction, type EditorRailKind, type GridPoint } from './types';

export const CUSTOM_MAP_WIDTH = 30;
export const CUSTOM_MAP_HEIGHT = 26;
export const MIN_CUSTOM_MAP_WIDTH = 13;
export const MIN_CUSTOM_MAP_HEIGHT = 13;
export const MAX_CUSTOM_MAP_WIDTH = 50;
export const MAX_CUSTOM_MAP_HEIGHT = 50;
export const MIN_EDITABLE_LEVEL = 1;
export const MAX_EDITABLE_LEVEL = 28;
export const EDITOR_LEVEL_SEED = 'campaign-editor-v1';

export const CUSTOM_MAP_STORAGE_KEY = 'bombermanCustomMapV3';
export const LEGACY_CUSTOM_MAP_V2_STORAGE_KEY = 'bombermanCustomMapV2';
export const LEGACY_CUSTOM_MAP_STORAGE_KEY = 'bombermanCustomMapV1';
export const LEVEL_OVERRIDES_STORAGE_KEY = 'bombermanLevelOverridesV1';

export type TileRotation = 0 | 1 | 2 | 3;

export type MapShapePreset =
  | 'rect'
  | 'cross'
  | 'octagon'
  | 'diamond'
  | 'lShape'
  | 'tShape'
  | 'uShape'
  | 'ring';

export interface MapShapePresetMeta {
  id: MapShapePreset;
  label: string;
}

export const MAP_SHAPE_PRESETS: readonly MapShapePresetMeta[] = [
  { id: 'rect', label: 'Rectángulo' },
  { id: 'cross', label: 'Cruz' },
  { id: 'octagon', label: 'Octógono' },
  { id: 'diamond', label: 'Rombo' },
  { id: 'lShape', label: 'Forma L' },
  { id: 'tShape', label: 'Forma T' },
  { id: 'uShape', label: 'Forma U' },
  { id: 'ring', label: 'Anillo' },
] as const;

export interface CustomMapData {
  version: 3;
  name: string;
  width: number;
  height: number;
  tiles: TileType[][];
  rotations: TileRotation[][];
  floorTiles: (AnyFloorTileKey | null)[][];
  floorRotations: TileRotation[][];
  voidMask: boolean[][];
  rails: CustomRailTile[];
  customSpawns?: GridPoint[];
  targetLevel?: number | null;
}

export interface MapStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem?(key: string): void;
}

function clampDimension(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(v)));
}

export function createEmptyFloorGrid(
  width: number,
  height: number,
  fill: AnyFloorTileKey | null = null
): (AnyFloorTileKey | null)[][] {
  return Array.from({ length: height }, () => Array.from({ length: width }, () => fill));
}

export function createEmptyRotationGrid(width: number, height: number): TileRotation[][] {
  return Array.from({ length: height }, () => Array.from({ length: width }, () => 0 as TileRotation));
}

export function createEmptyVoidMask(width: number, height: number): boolean[][] {
  return Array.from({ length: height }, () => Array.from({ length: width }, () => false));
}

export function hasVoidCutouts(voidMask?: boolean[][]): boolean {
  if (!voidMask) return false;
  for (let y = 0; y < voidMask.length; y++) {
    const row = voidMask[y];
    if (!row) continue;
    for (let x = 0; x < row.length; x++) {
      if (row[x]) return true;
    }
  }
  return false;
}

export function isVoidCell(voidMask: boolean[][] | undefined, x: number, y: number): boolean {
  return Boolean(voidMask?.[y]?.[x]);
}

/**
 * Computes every integer grid cell along the line from (x0, y0) to (x1, y1)
 * using Bresenham's algorithm so fast pointer drags never leave gaps.
 */
export function getGridLineCells(x0: number, y0: number, x1: number, y1: number): GridPoint[] {
  const cells: GridPoint[] = [];
  let cx = Math.trunc(x0);
  let cy = Math.trunc(y0);
  const tx = Math.trunc(x1);
  const ty = Math.trunc(y1);
  const dx = Math.abs(tx - cx);
  const dy = Math.abs(ty - cy);
  const sx = cx < tx ? 1 : -1;
  const sy = cy < ty ? 1 : -1;
  let err = dx - dy;

  for (;;) {
    cells.push({ x: cx, y: cy });
    if (cx === tx && cy === ty) break;
    const e2 = err * 2;
    if (e2 > -dy) {
      err -= dy;
      cx += sx;
    }
    if (e2 < dx) {
      err += dx;
      cy += sy;
    }
  }
  return cells;
}

/**
 * Computes a 4-connected orthogonal Manhattan path from (x0, y0) to (x1, y1)
 * so fast drags never jump diagonally across corner or 4-way intersection cells.
 */
export function getOrthogonalGridLineCells(x0: number, y0: number, x1: number, y1: number): GridPoint[] {
  const cells: GridPoint[] = [];
  let cx = Math.trunc(x0);
  let cy = Math.trunc(y0);
  const tx = Math.trunc(x1);
  const ty = Math.trunc(y1);
  const dx = Math.abs(tx - cx);
  const dy = Math.abs(ty - cy);
  const sx = cx < tx ? 1 : -1;
  const sy = cy < ty ? 1 : -1;
  let err = dx - dy;

  cells.push({ x: cx, y: cy });
  while (cx !== tx || cy !== ty) {
    const e2 = err * 2;
    if (e2 > -dy && cx !== tx) {
      err -= dy;
      cx += sx;
      cells.push({ x: cx, y: cy });
    }
    if (e2 < dx && cy !== ty) {
      err += dx;
      cy += sy;
      cells.push({ x: cx, y: cy });
    }
  }
  return cells;
}

export function getSpawnSafeTiles(width: number, height: number): Array<{ x: number; y: number }> {
  const corners = [
    { x: 1, y: 1, dx: 1, dy: 1 },
    { x: width - 2, y: 1, dx: -1, dy: 1 },
    { x: 1, y: height - 2, dx: 1, dy: -1 },
    { x: width - 2, y: height - 2, dx: -1, dy: -1 },
  ];
  const result: Array<{ x: number; y: number }> = [];
  for (const c of corners) {
    for (const p of [
      { x: c.x, y: c.y },
      { x: c.x + c.dx, y: c.y },
      { x: c.x, y: c.y + c.dy },
      { x: c.x + 2 * c.dx, y: c.y },
      { x: c.x, y: c.y + 2 * c.dy },
    ]) {
      if (p.x > 0 && p.y > 0 && p.x < width - 1 && p.y < height - 1) result.push(p);
    }
  }
  return result;
}

export function isSpawnSafeTile(x: number, y: number, width: number, height: number): boolean {
  return getSpawnSafeTiles(width, height).some((p) => p.x === x && p.y === y);
}

/**
 * Returns the 4 valid player spawn points for any rectangular OR carved non-rectangular map.
 * When no void cutouts exist, this matches the classic 4 corner spawns exactly.
 * When corners are cut out, each bomber spawns at the closest walkable active cell inside
 * the remaining silhouette so no player ever spawns trapped in the void.
 */
export function getMapSpawnPoints(
  tiles: TileType[][],
  voidMask?: boolean[][],
  customSpawns?: GridPoint[]
): GridPoint[] {
  const height = tiles.length;
  const width = tiles[0]?.length ?? 0;
  const defaultCorners: GridPoint[] = [
    { x: 1, y: 1 },
    { x: Math.max(1, width - 2), y: 1 },
    { x: 1, y: Math.max(1, height - 2) },
    { x: Math.max(1, width - 2), y: Math.max(1, height - 2) },
  ];

  if (customSpawns && Array.isArray(customSpawns) && customSpawns.length === 4) {
    const valid = customSpawns.every(
      (p) =>
        p &&
        Number.isInteger(p.x) &&
        Number.isInteger(p.y) &&
        p.x > 0 &&
        p.y > 0 &&
        p.x < width - 1 &&
        p.y < height - 1 &&
        !isVoidCell(voidMask, p.x, p.y) &&
        tiles[p.y]?.[p.x] !== TileType.WALL
    );
    if (valid) return customSpawns;
  }

  if (width === 0 || height === 0 || !hasVoidCutouts(voidMask)) {
    return defaultCorners;
  }

  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];

  const isOpenPlayable = (x: number, y: number) =>
    x >= 0 &&
    y >= 0 &&
    x < width &&
    y < height &&
    !isVoidCell(voidMask, x, y) &&
    tiles[y][x] === TileType.EMPTY;

  const isInteriorCandidate = (x: number, y: number) =>
    x > 0 &&
    y > 0 &&
    x < width - 1 &&
    y < height - 1 &&
    !isVoidCell(voidMask, x, y) &&
    tiles[y][x] === TileType.EMPTY;

  const used = new Set<string>();
  return defaultCorners.map((corner) => {
    if (isInteriorCandidate(corner.x, corner.y) && !used.has(`${corner.x},${corner.y}`)) {
      used.add(`${corner.x},${corner.y}`);
      return corner;
    }

    let best: GridPoint | null = null;
    let bestScore = Infinity;

    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        if (!isInteriorCandidate(x, y)) continue;
        const key = `${x},${y}`;
        if (used.has(key)) continue;

        const openNeighbors = dirs.reduce(
          (acc, [dx, dy]) => acc + (isOpenPlayable(x + dx, y + dy) ? 1 : 0),
          0
        );
        const distSq = (x - corner.x) * (x - corner.x) + (y - corner.y) * (y - corner.y);
        // Strongly prefer cells with at least 2 escape routes, but allow 1 if needed
        const penalty = openNeighbors >= 2 ? 0 : openNeighbors === 1 ? 40 : 400;
        const score = distSq + penalty;
        if (score < bestScore) {
          bestScore = score;
          best = { x, y };
        }
      }
    }

    // Fallback: any active non-void interior cell if the user hasn't cleared blocks yet
    if (!best) {
      for (let y = 1; y < height - 1; y++) {
        for (let x = 1; x < width - 1; x++) {
          if (isVoidCell(voidMask, x, y)) continue;
          const distSq = (x - corner.x) * (x - corner.x) + (y - corner.y) * (y - corner.y);
          if (distSq < bestScore && !used.has(`${x},${y}`)) {
            bestScore = distSq;
            best = { x, y };
          }
        }
      }
    }

    const chosen = best ?? corner;
    used.add(`${chosen.x},${chosen.y}`);
    return chosen;
  });
}

export function getMapSpawnSafeTiles(
  tiles: TileType[][],
  voidMask?: boolean[][],
  customSpawns?: GridPoint[]
): GridPoint[] {
  const height = tiles.length;
  const width = tiles[0]?.length ?? 0;
  if (!customSpawns && !hasVoidCutouts(voidMask)) {
    return getSpawnSafeTiles(width, height);
  }
  const spawns = getMapSpawnPoints(tiles, voidMask, customSpawns);
  const seen = new Set<string>();
  const result: GridPoint[] = [];
  const pushIfValid = (x: number, y: number) => {
    if (x <= 0 || y <= 0 || x >= width - 1 || y >= height - 1) return;
    if (isVoidCell(voidMask, x, y)) return;
    const key = `${x},${y}`;
    if (seen.has(key)) return;
    seen.add(key);
    result.push({ x, y });
  };

  for (const sp of spawns) {
    pushIfValid(sp.x, sp.y);
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const nx = sp.x + dx;
      const ny = sp.y + dy;
      if (!isVoidCell(voidMask, nx, ny) && tiles[ny]?.[nx] !== TileType.WALL) {
        pushIfValid(nx, ny);
      }
    }
  }
  return result;
}

export function isMapSpawnSafeTile(
  x: number,
  y: number,
  tiles: TileType[][],
  voidMask?: boolean[][],
  customSpawns?: GridPoint[]
): boolean {
  return getMapSpawnSafeTiles(tiles, voidMask, customSpawns).some((p) => p.x === x && p.y === y);
}

/**
 * Generates a boolean void cutout mask for any of the 8 supported map silhouettes.
 * `true` means the cell is cut away (empty abyss outside the playable map).
 */
export function createShapeVoidMask(
  shape: MapShapePreset,
  width: number,
  height: number
): boolean[][] {
  const mask = createEmptyVoidMask(width, height);
  if (shape === 'rect') return mask;

  const cx = (width - 1) / 2;
  const cy = (height - 1) / 2;
  const rx = Math.max(1, width / 2);
  const ry = Math.max(1, height / 2);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let outside = false;

      if (shape === 'cross') {
        const cutW = Math.max(3, Math.floor(width * 0.24));
        const cutH = Math.max(3, Math.floor(height * 0.24));
        const inLeft = x < cutW;
        const inRight = x >= width - cutW;
        const inTop = y < cutH;
        const inBottom = y >= height - cutH;
        outside = (inLeft || inRight) && (inTop || inBottom);
      } else if (shape === 'octagon') {
        const cut = Math.max(3, Math.floor(Math.min(width, height) * 0.24));
        const dTL = x + y;
        const dTR = width - 1 - x + y;
        const dBL = x + (height - 1 - y);
        const dBR = width - 1 - x + (height - 1 - y);
        outside = dTL < cut || dTR < cut || dBL < cut || dBR < cut;
      } else if (shape === 'diamond') {
        const normDist = Math.abs(x - cx) / rx + Math.abs(y - cy) / ry;
        outside = normDist > 1.03;
      } else if (shape === 'lShape') {
        const cutX = Math.floor(width * 0.48);
        const cutY = Math.floor(height * 0.48);
        outside = x >= cutX && y < cutY;
      } else if (shape === 'tShape') {
        const stemCutX = Math.max(3, Math.floor(width * 0.26));
        const topBarH = Math.max(6, Math.floor(height * 0.42));
        outside = y >= topBarH && (x < stemCutX || x >= width - stemCutX);
      } else if (shape === 'uShape') {
        const bayLeft = Math.floor(width * 0.28);
        const bayRight = Math.ceil(width * 0.72);
        const bayDepth = Math.floor(height * 0.56);
        outside = y < bayDepth && x >= bayLeft && x < bayRight;
      } else if (shape === 'ring') {
        const innerX = Math.floor(width * 0.34);
        const innerRight = Math.ceil(width * 0.66);
        const innerY = Math.floor(height * 0.34);
        const innerBottom = Math.ceil(height * 0.66);
        outside = x >= innerX && x < innerRight && y >= innerY && y < innerBottom;
      }

      mask[y][x] = outside;
    }
  }

  return mask;
}

/**
 * Applies a silhouette preset cleanly: cuts out void cells, wraps exposed edges in solid walls
 * so the carved map reads as a fortified island, removes rails in void/walls, and ensures
 * all 4 shape-aware spawn points are open and playable.
 */
export function applyMapShapePreset(
  map: CustomMapData,
  shape: MapShapePreset
): CustomMapData {
  const { width, height } = map;
  const voidMask = createShapeVoidMask(shape, width, height);
  const tiles = Array.from({ length: height }, (_, y) =>
    Array.from({ length: width }, (_, x) => {
      if (voidMask[y][x]) return TileType.WALL;
      const border = x === 0 || y === 0 || x === width - 1 || y === height - 1;
      if (border) return TileType.WALL;
      // If previously a void cell, reopen with classic grid pillars/floor so restored areas look great
      if (isVoidCell(map.voidMask, x, y)) {
        return x % 2 === 0 && y % 2 === 0 ? TileType.WALL : TileType.EMPTY;
      }
      return map.tiles[y][x];
    })
  );

  // Wrap every active cell touching a void cutout with a crisp solid perimeter wall
  if (shape !== 'rect') {
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        if (voidMask[y][x]) continue;
        const touchesVoid =
          isVoidCell(voidMask, x - 1, y) ||
          isVoidCell(voidMask, x + 1, y) ||
          isVoidCell(voidMask, x, y - 1) ||
          isVoidCell(voidMask, x, y + 1);
        if (touchesVoid) {
          tiles[y][x] = TileType.WALL;
        }
      }
    }
  }

  const rotations = map.rotations.map((row) => [...row]);
  const floorTiles = map.floorTiles.map((row) => [...row]);
  const floorRotations = map.floorRotations.map((row) => [...row]);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (voidMask[y][x]) {
        rotations[y][x] = 0;
        floorTiles[y][x] = null;
        floorRotations[y][x] = 0;
      }
    }
  }

  // Ensure each of the 4 closest interior non-void cells to corners is carved open for spawns
  if (shape === 'rect') {
    clearSpawnAreas(tiles, rotations);
  } else {
    const cornerTargets = [
      { x: 1, y: 1 },
      { x: width - 2, y: 1 },
      { x: 1, y: height - 2 },
      { x: width - 2, y: height - 2 },
    ];
    const isInteriorNonVoid = (x: number, y: number) =>
      x > 0 &&
      y > 0 &&
      x < width - 1 &&
      y < height - 1 &&
      !voidMask[y][x] &&
      !(
        isVoidCell(voidMask, x - 1, y) ||
        isVoidCell(voidMask, x + 1, y) ||
        isVoidCell(voidMask, x, y - 1) ||
        isVoidCell(voidMask, x, y + 1)
      );

    // Clear 4 safe spawn cells + immediate walkable neighbors
    const picked = new Set<string>();
    for (const target of cornerTargets) {
      let best: GridPoint | null = null;
      let bestDist = Infinity;
      for (let y = 1; y < height - 1; y++) {
        for (let x = 1; x < width - 1; x++) {
          if (!isInteriorNonVoid(x, y)) continue;
          const key = `${x},${y}`;
          if (picked.has(key)) continue;
          const d = (x - target.x) * (x - target.x) + (y - target.y) * (y - target.y);
          if (d < bestDist) {
            bestDist = d;
            best = { x, y };
          }
        }
      }
      if (best) {
        picked.add(`${best.x},${best.y}`);
        tiles[best.y][best.x] = TileType.EMPTY;
        rotations[best.y][best.x] = 0;
        for (const [dx, dy] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ]) {
          const nx = best.x + dx;
          const ny = best.y + dy;
          if (isInteriorNonVoid(nx, ny)) {
            tiles[ny][nx] = TileType.EMPTY;
            rotations[ny][nx] = 0;
          }
        }
      }
    }
  }

  const spawnKeys = new Set(
    getMapSpawnSafeTiles(tiles, voidMask).map((p) => `${p.x},${p.y}`)
  );
  const rails = map.rails
    .filter(
      (r) =>
        !isVoidCell(voidMask, r.gx, r.gy) &&
        tiles[r.gy]?.[r.gx] === TileType.EMPTY &&
        !spawnKeys.has(`${r.gx},${r.gy}`)
    )
    .map((r) => ({ ...r }));

  ensureSolidPerimeterWalls(tiles);
  return {
    ...map,
    tiles,
    rotations,
    floorTiles,
    floorRotations,
    voidMask,
    rails,
  };
}

/**
 * Crops away completely void outer rows and columns so the map bounds tightly wrap the
 * remaining carved silhouette (clamped to minimum supported dimensions 13x13).
 */
export function trimMapToActiveBounds(map: CustomMapData): CustomMapData {
  let minX = map.width;
  let minY = map.height;
  let maxX = -1;
  let maxY = -1;

  for (let y = 0; y < map.height; y++) {
    for (let x = 0; x < map.width; x++) {
      if (!isVoidCell(map.voidMask, x, y)) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < minX || maxY < minY) return map;

  const rawW = maxX - minX + 1;
  const rawH = maxY - minY + 1;
  const width = clampDimension(rawW, MIN_CUSTOM_MAP_WIDTH, MAX_CUSTOM_MAP_WIDTH);
  const height = clampDimension(rawH, MIN_CUSTOM_MAP_HEIGHT, MAX_CUSTOM_MAP_HEIGHT);
  const offsetX = Math.max(0, Math.min(minX, map.width - width));
  const offsetY = Math.max(0, Math.min(minY, map.height - height));

  if (offsetX === 0 && offsetY === 0 && width === map.width && height === map.height) {
    return map;
  }

  const voidMask = createEmptyVoidMask(width, height);
  const tiles = Array.from({ length: height }, () =>
    Array.from({ length: width }, () => TileType.WALL)
  );
  const rotations = createEmptyRotationGrid(width, height);
  const floorTiles = createEmptyFloorGrid(width, height);
  const floorRotations = createEmptyRotationGrid(width, height);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const sx = x + offsetX;
      const sy = y + offsetY;
      const cellVoid = isVoidCell(map.voidMask, sx, sy);
      const bridgeOnVoid = cellVoid && isBridgeFloorKey(map.floorTiles[sy]?.[sx]);
      voidMask[y][x] = cellVoid;
      tiles[y][x] = cellVoid && !bridgeOnVoid ? TileType.WALL : (map.tiles[sy]?.[sx] ?? TileType.WALL);
      rotations[y][x] = cellVoid && !bridgeOnVoid ? 0 : (map.rotations[sy]?.[sx] ?? 0);
      floorTiles[y][x] = !cellVoid || bridgeOnVoid ? (map.floorTiles[sy]?.[sx] ?? null) : null;
      floorRotations[y][x] = !cellVoid || bridgeOnVoid ? (map.floorRotations[sy]?.[sx] ?? 0) : 0;
    }
  }

  const rails = map.rails
    .map((r) => ({ ...r, gx: r.gx - offsetX, gy: r.gy - offsetY }))
    .filter(
      (r) =>
        r.gx > 0 &&
        r.gy > 0 &&
        r.gx < width - 1 &&
        r.gy < height - 1 &&
        (!voidMask[r.gy]?.[r.gx] || isBridgeFloorKey(floorTiles[r.gy]?.[r.gx])) &&
        tiles[r.gy]?.[r.gx] === TileType.EMPTY
    );

  return {
    ...map,
    width,
    height,
    tiles,
    rotations,
    floorTiles,
    floorRotations,
    voidMask,
    rails,
  };
}

function resolveStorage(storage?: MapStorage): MapStorage | null {
  if (storage) return storage;
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

export function ensureSolidPerimeterWalls(
  tiles: TileType[][],
  voidMask?: boolean[][],
  floorTiles?: (AnyFloorTileKey | null)[][]
): void {
  const height = tiles.length;
  const width = tiles[0]?.length ?? 0;
  const isUnbridgedVoid = (x: number, y: number) =>
    isVoidCell(voidMask, x, y) && !isBridgeFloorKey(floorTiles?.[y]?.[x]);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (isVoidCell(voidMask, x, y)) {
        if (isBridgeFloorKey(floorTiles?.[y]?.[x])) {
          if (tiles[y][x] === TileType.WALL) tiles[y][x] = TileType.EMPTY;
        } else {
          tiles[y][x] = TileType.WALL;
        }
        continue;
      }
      const isOuterBorder = x === 0 || y === 0 || x === width - 1 || y === height - 1;
      const touchesOpenVoid =
        isOuterBorder ||
        isUnbridgedVoid(x - 1, y) ||
        isUnbridgedVoid(x + 1, y) ||
        isUnbridgedVoid(x, y - 1) ||
        isUnbridgedVoid(x, y + 1);
      if (touchesOpenVoid) {
        tiles[y][x] = TileType.WALL;
      }
    }
  }
}

function clearSpawnAreas(
  tiles: TileType[][],
  rotations: TileRotation[][],
  voidMask?: boolean[][],
  customSpawns?: GridPoint[],
  floorTiles?: (AnyFloorTileKey | null)[][]
): void {
  for (const p of getMapSpawnSafeTiles(tiles, voidMask, customSpawns)) {
    if (!isVoidCell(voidMask, p.x, p.y)) {
      tiles[p.y][p.x] = TileType.EMPTY;
      rotations[p.y][p.x] = 0;
    }
  }
  ensureSolidPerimeterWalls(tiles, voidMask, floorTiles);
}

export function createDefaultCustomMap(
  requestedWidth = CUSTOM_MAP_WIDTH,
  requestedHeight = CUSTOM_MAP_HEIGHT
): CustomMapData {
  const width = clampDimension(requestedWidth, MIN_CUSTOM_MAP_WIDTH, MAX_CUSTOM_MAP_WIDTH);
  const height = clampDimension(requestedHeight, MIN_CUSTOM_MAP_HEIGHT, MAX_CUSTOM_MAP_HEIGHT);
  const tiles = Array.from({ length: height }, (_, y) =>
    Array.from({ length: width }, (_, x) => {
      const border = x === 0 || y === 0 || x === width - 1 || y === height - 1;
      const pillar = x % 2 === 0 && y % 2 === 0;
      return border || pillar ? TileType.WALL : TileType.EMPTY;
    })
  );
  ensureSolidPerimeterWalls(tiles);
  const rotations = createEmptyRotationGrid(width, height);
  const floorTiles = createEmptyFloorGrid(width, height);
  const floorRotations = createEmptyRotationGrid(width, height);
  const voidMask = createEmptyVoidMask(width, height);
  clearSpawnAreas(tiles, rotations);
  return {
    version: 3,
    name: 'Mi mapa',
    width,
    height,
    tiles,
    rotations,
    floorTiles,
    floorRotations,
    voidMask,
    rails: [],
    targetLevel: null,
  };
}

function buildSpawnSafeSet(
  tiles: TileType[][],
  voidMask: boolean[][],
  customSpawns?: GridPoint[]
): { spawnPoints: GridPoint[]; spawnSafeSet: Set<string> } {
  const height = tiles.length;
  const width = tiles[0]?.length ?? 0;
  const spawnPoints = getMapSpawnPoints(tiles, voidMask, customSpawns);
  const spawnSafeSet = new Set<string>();
  for (const sp of spawnPoints) {
    spawnSafeSet.add(`${sp.x},${sp.y}`);
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      spawnSafeSet.add(`${sp.x + dx},${sp.y + dy}`);
    }
  }
  if (!customSpawns) {
    for (const st of getSpawnSafeTiles(width, height)) {
      if (!isVoidCell(voidMask, st.x, st.y)) {
        spawnSafeSet.add(`${st.x},${st.y}`);
      }
    }
  }
  return { spawnPoints, spawnSafeSet };
}

function applyFloorStyleForGrid(
  tiles: TileType[][],
  voidMask: boolean[][],
  chosenFamily: OrthoAutotileFamily
): { floorTiles: (AnyFloorTileKey | null)[][]; floorRotations: TileRotation[][] } {
  const height = tiles.length;
  const width = tiles[0]?.length ?? 0;
  const floorTiles: (AnyFloorTileKey | null)[][] = createEmptyFloorGrid(width, height);
  const floorRotations = createEmptyRotationGrid(width, height);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (isVoidCell(voidMask, x, y)) continue;
      const cellTile = tiles[y][x];
      if (cellTile === TileType.WALL) {
        if (chosenFamily === 'dirt') {
          floorTiles[y][x] = (x + y) % 2 === 0 ? 'pathFill_0' : 'pathFill_4';
        } else if (chosenFamily === 'cobble') {
          floorTiles[y][x] = (x + y) % 2 === 0 ? 'pathFill_1' : 'pathFill_6';
        } else if (chosenFamily === 'paving') {
          floorTiles[y][x] = (x + y) % 2 === 0 ? 'pathFill_8' : 'pathFill_7';
        } else {
          floorTiles[y][x] = 'pathFill_2';
        }
        floorRotations[y][x] = 0;
      } else {
        const isOpenWalkable = (cx: number, cy: number): boolean =>
          cx >= 0 &&
          cy >= 0 &&
          cx < width &&
          cy < height &&
          !isVoidCell(voidMask, cx, cy) &&
          tiles[cy]?.[cx] !== TileType.WALL;
        const mask = computeOrthoMask({
          north: isOpenWalkable(x, y - 1),
          east: isOpenWalkable(x + 1, y),
          south: isOpenWalkable(x, y + 1),
          west: isOpenWalkable(x - 1, y),
        });
        const cornerMask = computeOrthoCornerMask(mask, {
          northEast: isOpenWalkable(x + 1, y - 1),
          southEast: isOpenWalkable(x + 1, y + 1),
          southWest: isOpenWalkable(x - 1, y + 1),
          northWest: isOpenWalkable(x - 1, y - 1),
        });
        const resolved = resolveOrthoBlobAutotile(chosenFamily, mask, cornerMask, x, y);
        floorTiles[y][x] = resolved.key;
        floorRotations[y][x] = resolved.rotation;
      }
    }
  }

  return { floorTiles, floorRotations };
}

/**
 * Connects all existing autotile paths (dirt, cobble, paving, blend, water, rail) across the board
 * so every intersection, T-junction, curve, and 4-way crossing resolves cleanly.
 */
export function connectAllMapPaths(map: CustomMapData): CustomMapData {
  const floorTiles = map.floorTiles.map((row) => [...row]);
  const floorRotations = map.floorRotations.map((row) => [...row]);
  const updates = computeOrthoBoardReconnectUpdates(floorTiles, map.voidMask, {
    floorRotations,
    isBlockedCell: (x, y) => map.tiles[y]?.[x] === TileType.WALL,
  });

  let changed = false;
  for (const u of updates) {
    if (floorTiles[u.gy][u.gx] !== u.key || floorRotations[u.gy][u.gx] !== u.rotation) {
      floorTiles[u.gy][u.gx] = u.key;
      floorRotations[u.gy][u.gx] = u.rotation;
      changed = true;
    }
  }
  return changed ? { ...map, floorTiles, floorRotations } : map;
}

/**
 * Regenerates ONLY destructible blocks (`TileType.BLOCK`), leaving walls, floor sprites,
 * rails, void cutouts, and spawn safe zones untouched.
 */
export function generateRandomDestructibleBlocks(map: CustomMapData): CustomMapData {
  const width = map.width;
  const height = map.height;
  const voidMask = map.voidMask ? map.voidMask.map((row) => [...row]) : createEmptyVoidMask(width, height);
  const tiles = map.tiles.map((row) => [...row]);
  const rotations = map.rotations.map((row) => [...row]);

  ensureSolidPerimeterWalls(tiles, voidMask);

  const { spawnPoints, spawnSafeSet } = buildSpawnSafeSet(tiles, voidMask, map.customSpawns);
  const railCoords = new Set(map.rails.map((r) => `${r.gx},${r.gy}`));

  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      if (isVoidCell(voidMask, x, y)) continue;
      if (tiles[y][x] === TileType.WALL) continue;
      const key = `${x},${y}`;
      if (spawnSafeSet.has(key) || railCoords.has(key)) {
        tiles[y][x] = TileType.EMPTY;
        rotations[y][x] = 0;
        continue;
      }
      tiles[y][x] = Math.random() < 0.48 ? TileType.BLOCK : TileType.EMPTY;
      rotations[y][x] = 0;
    }
  }

  for (const sp of spawnPoints) {
    tiles[sp.y][sp.x] = TileType.EMPTY;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = sp.x + dx;
      const ny = sp.y + dy;
      if (nx > 0 && ny > 0 && nx < width - 1 && ny < height - 1 && !isVoidCell(voidMask, nx, ny)) {
        if (tiles[ny][nx] === TileType.BLOCK) {
          tiles[ny][nx] = TileType.EMPTY;
        }
      }
    }
  }

  ensureSolidPerimeterWalls(tiles, voidMask, map.floorTiles);
  return {
    ...map,
    tiles,
    rotations,
  };
}

function countActiveNonWallNeighbors(tiles: TileType[][], x: number, y: number): number {
  const height = tiles.length;
  const width = tiles[0]?.length ?? 0;
  let count = 0;
  if (x + 1 < width && tiles[y][x + 1] !== TileType.WALL) count += 1;
  if (x - 1 >= 0 && tiles[y][x - 1] !== TileType.WALL) count += 1;
  if (y + 1 < height && tiles[y + 1][x] !== TileType.WALL) count += 1;
  if (y - 1 >= 0 && tiles[y - 1][x] !== TileType.WALL) count += 1;
  return count;
}

function createsActive2x2WallBlob(
  tiles: TileType[][],
  voidMask: boolean[][],
  wx: number,
  wy: number
): boolean {
  const height = tiles.length;
  const width = tiles[0]?.length ?? 0;
  for (let oy = -1; oy <= 0; oy++) {
    for (let ox = -1; ox <= 0; ox++) {
      const x0 = wx + ox;
      const y0 = wy + oy;
      if (x0 < 1 || y0 < 1 || x0 + 1 >= width - 1 || y0 + 1 >= height - 1) continue;
      if (
        !isVoidCell(voidMask, x0, y0) &&
        !isVoidCell(voidMask, x0 + 1, y0) &&
        !isVoidCell(voidMask, x0, y0 + 1) &&
        !isVoidCell(voidMask, x0 + 1, y0 + 1) &&
        tiles[y0][x0] === TileType.WALL &&
        tiles[y0][x0 + 1] === TileType.WALL &&
        tiles[y0 + 1][x0] === TileType.WALL &&
        tiles[y0 + 1][x0 + 1] === TileType.WALL
      ) {
        return true;
      }
    }
  }
  return false;
}

function getEditorWallAxisSpan(
  tiles: TileType[][],
  voidMask: boolean[][],
  x: number,
  y: number,
  dx: number,
  dy: number
): number {
  const height = tiles.length;
  const width = tiles[0]?.length ?? 0;
  let span = 1;
  for (let sign = -1; sign <= 1; sign += 2) {
    let cx = x + dx * sign;
    let cy = y + dy * sign;
    while (
      cx > 0 &&
      cy > 0 &&
      cx < width - 1 &&
      cy < height - 1 &&
      !isVoidCell(voidMask, cx, cy) &&
      tiles[cy][cx] === TileType.WALL
    ) {
      span += 1;
      cx += dx * sign;
      cy += dy * sign;
    }
  }
  return span;
}

/**
 * Regenerates ONLY solid walls (`TileType.WALL`) using classic `(even, even)` pillars
 * plus curated acyclic pillar unions verified by Tarjan biconnectivity (`hasWalkableArticulationPoint`),
 * guaranteeing zero dead-ends, zero sealed pockets, and fluid center lanes for Bomberman & enemies.
 */
export function generateRandomWalls(map: CustomMapData): CustomMapData {
  const width = map.width;
  const height = map.height;
  const voidMask = map.voidMask ? map.voidMask.map((row) => [...row]) : createEmptyVoidMask(width, height);
  const previousTiles = map.tiles;
  const tiles: TileType[][] = Array.from({ length: height }, (_, y) =>
    Array.from({ length: width }, (_, x) =>
      previousTiles[y]?.[x] === TileType.BLOCK ? TileType.BLOCK : TileType.EMPTY
    )
  );
  const rotations = map.rotations.map((row) => [...row]);

  ensureSolidPerimeterWalls(tiles, voidMask, map.floorTiles);
  const { spawnPoints, spawnSafeSet } = buildSpawnSafeSet(tiles, voidMask, map.customSpawns);

  const isUnbridgedVoid = (x: number, y: number): boolean =>
    isVoidCell(voidMask, x, y) && !isBridgeFloorKey(map.floorTiles[y]?.[x]);

  const isBorderOrVoidWall = (x: number, y: number): boolean =>
    x <= 0 ||
    y <= 0 ||
    x >= width - 1 ||
    y >= height - 1 ||
    isVoidCell(voidMask, x, y) ||
    isUnbridgedVoid(x - 1, y) ||
    isUnbridgedVoid(x + 1, y) ||
    isUnbridgedVoid(x, y - 1) ||
    isUnbridgedVoid(x, y + 1);

  for (const keyCoord of spawnSafeSet) {
    const [sxStr, syStr] = keyCoord.split(',');
    const sx = Number(sxStr);
    const sy = Number(syStr);
    if (Number.isInteger(sx) && Number.isInteger(sy) && !isBorderOrVoidWall(sx, sy)) {
      tiles[sy][sx] = TileType.EMPTY;
      rotations[sy][sx] = 0;
    }
  }

  const reservedOpenKeys = new Set<string>(spawnSafeSet);
  for (const r of map.rails) {
    reservedOpenKeys.add(`${r.gx},${r.gy}`);
  }
  for (let by = 0; by < height; by++) {
    for (let bx = 0; bx < width; bx++) {
      if (isBridgeFloorKey(map.floorTiles[by]?.[bx])) {
        reservedOpenKeys.add(`${bx},${by}`);
        reservedOpenKeys.add(`${bx + 1},${by}`);
        reservedOpenKeys.add(`${bx - 1},${by}`);
        reservedOpenKeys.add(`${bx},${by + 1}`);
        reservedOpenKeys.add(`${bx},${by - 1}`);
      }
    }
  }

  const touchesVoidPerimeter = (x: number, y: number): boolean =>
    isUnbridgedVoid(x - 2, y) ||
    isUnbridgedVoid(x + 2, y) ||
    isUnbridgedVoid(x, y - 2) ||
    isUnbridgedVoid(x, y + 2) ||
    isBorderOrVoidWall(x - 1, y) ||
    isBorderOrVoidWall(x + 1, y) ||
    isBorderOrVoidWall(x, y - 1) ||
    isBorderOrVoidWall(x, y + 1);

  // 1. Place the classic Bomberman (even, even) pillar lattice leaving a 2-tile outer ring
  //    on even dimensions so edges never pinch into dead ends.
  const placedPillars: Array<{ x: number; y: number }> = [];
  for (let y = 2; y < height - 2; y += 2) {
    for (let x = 2; x < width - 2; x += 2) {
      if (isBorderOrVoidWall(x, y)) continue;
      if (reservedOpenKeys.has(`${x},${y}`)) continue;
      // Avoid crowding carved void walls where a pillar would create a 1-tile pinch
      if (hasVoidCutouts(voidMask) && touchesVoidPerimeter(x, y)) continue;
      tiles[y][x] = TileType.WALL;
      rotations[y][x] = 0;
      placedPillars.push({ x, y });
    }
  }

  const startSpawn = spawnPoints[0] ?? { x: 1, y: 1 };
  let reachable = getReachableNonWallTiles(tiles, startSpawn);
  for (const sp of spawnPoints) {
    if (!reachable.has(`${sp.x},${sp.y}`)) {
      let cx = startSpawn.x;
      let cy = startSpawn.y;
      while (cx !== sp.x || cy !== sp.y) {
        if (cx < sp.x) cx++;
        else if (cx > sp.x) cx--;
        else if (cy < sp.y) cy++;
        else if (cy > sp.y) cy--;
        if (!isBorderOrVoidWall(cx, cy)) {
          tiles[cy][cx] = TileType.EMPTY;
          reservedOpenKeys.add(`${cx},${cy}`);
        }
      }
      reachable = getReachableNonWallTiles(tiles, startSpawn);
    }
  }

  // 2. On carved maps or custom spawns, prune any pillar that produces a dead-end (<2 exits)
  //    or a cut-vertex/chokepoint so the base graph is 100% biconnected before adding unions.
  const hasDeadEndTile = (): boolean => {
    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        if (tiles[y][x] !== TileType.WALL && countActiveNonWallNeighbors(tiles, x, y) < 2) {
          return true;
        }
      }
    }
    return false;
  };

  if (hasDeadEndTile() || hasWalkableArticulationPoint(tiles, startSpawn)) {
    for (const p of placedPillars) {
      if (tiles[p.y][p.x] !== TileType.WALL) continue;
      let nearLowExit = false;
      for (const [dx, dy] of [
        [1, 0], [-1, 0], [0, 1], [0, -1],
        [1, 1], [-1, 1], [1, -1], [-1, -1],
      ]) {
        const nx = p.x + dx;
        const ny = p.y + dy;
        if (
          nx > 0 &&
          ny > 0 &&
          nx < width - 1 &&
          ny < height - 1 &&
          tiles[ny][nx] !== TileType.WALL &&
          countActiveNonWallNeighbors(tiles, nx, ny) < 2
        ) {
          nearLowExit = true;
          break;
        }
      }
      if (nearLowExit) {
        tiles[p.y][p.x] = TileType.EMPTY;
        reservedOpenKeys.add(`${p.x},${p.y}`);
      }
    }
    if (hasWalkableArticulationPoint(tiles, startSpawn)) {
      for (const p of placedPillars) {
        if (tiles[p.y][p.x] !== TileType.WALL) continue;
        tiles[p.y][p.x] = TileType.EMPTY;
        if (!hasWalkableArticulationPoint(tiles, startSpawn)) {
          reservedOpenKeys.add(`${p.x},${p.y}`);
          break;
        }
        tiles[p.y][p.x] = TileType.WALL;
      }
    }
  }

  // 3. Add tasteful acyclic wall unions between adjacent pillars, avoiding dead ends,
  //    2x2 wall blobs, long center barriers, and cut-vertices.
  const centerX = Math.floor(width / 2);
  const centerY = Math.floor(height / 2);
  const parent = new Map<string, string>();
  const compSize = new Map<string, number>();
  for (const p of placedPillars) {
    if (tiles[p.y][p.x] !== TileType.WALL) continue;
    const k = `${p.x},${p.y}`;
    parent.set(k, k);
    compSize.set(k, 1);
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

  interface EditorBridgeCandidate {
    bx: number;
    by: number;
    ax: number;
    ay: number;
    cx: number;
    cy: number;
    horiz: boolean;
  }

  const candidates: EditorBridgeCandidate[] = [];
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

  for (let i = candidates.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = candidates[i];
    candidates[i] = candidates[j];
    candidates[j] = tmp;
  }

  const baseBiconnected = !hasWalkableArticulationPoint(tiles, startSpawn);
  const baseReachableCount = getReachableNonWallTiles(tiles, startSpawn).size;
  const pillarCount = parent.size;
  const maxStraightSpan = Math.max(5, Math.min(9, Math.floor(Math.min(width, height) / 3)));
  const targetUnions = Math.max(10, Math.round(pillarCount * 0.62));
  const maxClusterPillars = Math.max(12, Math.round(pillarCount * 0.35));
  const maxPerQuadrant = Math.max(8, Math.ceil(targetUnions * 0.45));
  const quadrantCounts = [0, 0, 0, 0];
  let unionsPlaced = 0;

  const tryPlaceBridge = (bridge: EditorBridgeCandidate): boolean => {
    const { bx, by, ax, ay, cx: px2, cy: py2, horiz } = bridge;
    if (isBorderOrVoidWall(bx, by)) return false;
    if (reservedOpenKeys.has(`${bx},${by}`)) return false;
    if (tiles[by][bx] === TileType.WALL) return false;
    if (tiles[ay][ax] !== TileType.WALL || tiles[py2][px2] !== TileType.WALL) return false;

    const rootA = findRoot(`${ax},${ay}`);
    const rootB = findRoot(`${px2},${py2}`);
    if (rootA === rootB) return false; // Never close a wall loop that encloses a room

    const sizeA = compSize.get(rootA) ?? 1;
    const sizeB = compSize.get(rootB) ?? 1;
    if (sizeA + sizeB > maxClusterPillars) return false;

    const prevTile = tiles[by][bx];
    tiles[by][bx] = TileType.WALL;

    if (
      getEditorWallAxisSpan(tiles, voidMask, bx, by, horiz ? 1 : 0, horiz ? 0 : 1) > maxStraightSpan ||
      createsActive2x2WallBlob(tiles, voidMask, bx, by)
    ) {
      tiles[by][bx] = prevTile;
      return false;
    }

    const adjOffsets = horiz ? [[0, -1], [0, 1]] : [[-1, 0], [1, 0]];
    for (const [ox, oy] of adjOffsets) {
      const nx = bx + ox;
      const ny = by + oy;
      if (nx > 0 && ny > 0 && nx < width - 1 && ny < height - 1 && tiles[ny][nx] !== TileType.WALL) {
        if (countActiveNonWallNeighbors(tiles, nx, ny) < 2) {
          tiles[by][bx] = prevTile;
          return false;
        }
      }
    }

    if (baseBiconnected) {
      if (hasWalkableArticulationPoint(tiles, startSpawn)) {
        tiles[by][bx] = prevTile;
        return false;
      }
    } else if (getReachableNonWallTiles(tiles, startSpawn).size < baseReachableCount) {
      tiles[by][bx] = prevTile;
      return false;
    }

    rotations[by][bx] = 0;
    parent.set(rootB, rootA);
    compSize.set(rootA, sizeA + sizeB);
    return true;
  };

  for (const cand of candidates) {
    if (unionsPlaced >= targetUnions) break;
    const q = (cand.bx >= centerX ? 1 : 0) + (cand.by >= centerY ? 2 : 0);
    if (quadrantCounts[q] >= maxPerQuadrant) continue;
    if (tryPlaceBridge(cand)) {
      unionsPlaced += 1;
      quadrantCounts[q] += 1;
    }
  }

  ensureSolidPerimeterWalls(tiles, voidMask, map.floorTiles);
  const rails = map.rails.filter((r) => tiles[r.gy]?.[r.gx] === TileType.EMPTY);
  return {
    ...map,
    tiles,
    rotations,
    rails,
  };
}

/**
 * Regenerates ONLY the floor & connected path sprites (`floorTiles`, `floorRotations`),
 * matching current walls and void boundaries without modifying blocks or walls,
 * while preserving existing void bridges and snapping island paths onto them.
 */
export function generateRandomFloors(map: CustomMapData, seedInput?: string | number): CustomMapData {
  const families: OrthoAutotileFamily[] = ['dirt', 'cobble', 'paving', 'water'];
  let chosenFamily: OrthoAutotileFamily;
  if (seedInput !== undefined) {
    const familyIdx = Math.abs(Number(seedInput)) % families.length;
    chosenFamily = families[familyIdx] ?? 'dirt';
  } else {
    // Pick a fresh family different from the most common current family when possible
    const counts = new Map<OrthoAutotileFamily, number>();
    for (const row of map.floorTiles) {
      for (const k of row) {
        const f = getOrthoFamilyFromKey(k);
        if (f && f !== 'bridge') counts.set(f, (counts.get(f) ?? 0) + 1);
      }
    }
    let dominant: OrthoAutotileFamily | null = null;
    let bestCount = 0;
    for (const [fam, count] of counts) {
      if (count > bestCount) {
        bestCount = count;
        dominant = fam;
      }
    }
    const candidates = dominant ? families.filter((f) => f !== dominant) : families;
    chosenFamily = candidates[Math.floor(Math.random() * candidates.length)] ?? 'dirt';
  }

  const voidMask = map.voidMask ? map.voidMask.map((row) => [...row]) : createEmptyVoidMask(map.width, map.height);
  const { floorTiles, floorRotations } = applyFloorStyleForGrid(map.tiles, voidMask, chosenFamily);
  let preservedVoidBridge = false;
  for (let y = 0; y < map.height; y++) {
    for (let x = 0; x < map.width; x++) {
      if (isVoidCell(voidMask, x, y) && isBridgeFloorKey(map.floorTiles[y]?.[x])) {
        floorTiles[y][x] = map.floorTiles[y][x];
        floorRotations[y][x] = map.floorRotations[y]?.[x] ?? 0;
        preservedVoidBridge = true;
      }
    }
  }
  const updated = {
    ...map,
    floorTiles,
    floorRotations,
  };
  return preservedVoidBridge ? connectAllMapPaths(updated) : updated;
}

export interface RandomGenerationLayers {
  floors: boolean;
  walls: boolean;
  blocks: boolean;
}

/**
 * Regenerates any chosen combination of layers (`floors`, `walls`, `blocks`) together:
 * - Unselected layers keep their existing tiles/floors intact.
 * - When `walls` regenerates without `floors`, existing autotile paths automatically reconnect around new walls.
 */
export function generateRandomMapLayers(
  map: CustomMapData,
  layers: RandomGenerationLayers,
  seedInput?: string | number
): CustomMapData {
  if (!layers.floors && !layers.walls && !layers.blocks) {
    return map;
  }

  const voidMask = map.voidMask
    ? map.voidMask.map((row) => [...row])
    : createEmptyVoidMask(map.width, map.height);

  let current: CustomMapData = {
    ...map,
    tiles: map.tiles.map((row) => [...row]),
    rotations: map.rotations.map((row) => [...row]),
    floorTiles: map.floorTiles.map((row) => [...row]),
    floorRotations: map.floorRotations.map((row) => [...row]),
    voidMask,
    rails: map.rails.map((r) => ({ ...r })),
  };

  if (layers.walls) {
    // If blocks will also be regenerated, clear stale blocks first so walls don't steer around discarded blocks
    if (layers.blocks) {
      current = {
        ...current,
        tiles: current.tiles.map((row) =>
          row.map((t) => (t === TileType.BLOCK ? TileType.EMPTY : t))
        ),
      };
    }
    current = generateRandomWalls(current);
  }

  if (layers.blocks) {
    current = generateRandomDestructibleBlocks(current);
  }

  if (layers.floors) {
    current = generateRandomFloors(current, seedInput);
  } else if (layers.walls) {
    // Adapt existing autotile roads & wide plazas cleanly around newly generated walls
    current = connectAllMapPaths(current);
  }

  ensureSolidPerimeterWalls(current.tiles, current.voidMask, current.floorTiles);
  return current;
}

export function generateRandomMapContent(map: CustomMapData, seedInput?: string | number): CustomMapData {
  return generateRandomMapLayers(map, { floors: true, walls: true, blocks: true }, seedInput);
}

function railDirectionsToEditorPiece(
  connections: readonly Direction[],
  kind: string
): { kind: EditorRailKind; rotation: TileRotation } | null {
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
  const editorKind: EditorRailKind = kind === 'boost' ? 'boost' : 'straight';
  if (l || r) return { kind: editorKind, rotation: 1 };
  return { kind: editorKind, rotation: 0 };
}

/**
 * Auto-connects custom minecart rails in `rails` so adjacent orthogonal tracks automatically
 * morph into straight segments, 90° curves, or T-forks while keeping boost pads and isolated
 * single pieces (or intentional 1-cell jump gaps) at their chosen kind/orientation.
 */
export function autoConnectCustomRails(
  rails: readonly CustomRailTile[],
  center?: GridPoint
): CustomRailTile[] {
  const byKey = new Map<string, CustomRailTile>();
  for (const r of rails) {
    byKey.set(`${r.gx},${r.gy}`, r);
  }
  const affectedKeys = new Set<string>();
  if (center) {
    for (const [dx, dy] of [
      [0, 0],
      [0, -1],
      [1, 0],
      [0, 1],
      [-1, 0],
    ]) {
      const k = `${center.x + dx},${center.y + dy}`;
      if (byKey.has(k)) affectedKeys.add(k);
    }
  } else {
    for (const k of byKey.keys()) affectedKeys.add(k);
  }

  return rails.map((rail) => {
    if (!affectedKeys.has(`${rail.gx},${rail.gy}`)) return rail;
    const dirs: Direction[] = [];
    if (byKey.has(`${rail.gx},${rail.gy - 1}`)) dirs.push('up');
    if (byKey.has(`${rail.gx + 1},${rail.gy}`)) dirs.push('right');
    if (byKey.has(`${rail.gx},${rail.gy + 1}`)) dirs.push('down');
    if (byKey.has(`${rail.gx - 1},${rail.gy}`)) dirs.push('left');

    if (dirs.length === 0) return rail;

    if (rail.kind === 'boost') {
      const hasH = dirs.includes('left') || dirs.includes('right');
      const hasV = dirs.includes('up') || dirs.includes('down');
      if (hasH && !hasV) return { ...rail, rotation: 1 };
      if (hasV && !hasH) return { ...rail, rotation: 0 };
      return rail;
    }

    const piece = railDirectionsToEditorPiece(dirs, rail.kind);
    if (!piece) return rail;
    if (piece.kind === rail.kind && piece.rotation === rail.rotation) return rail;
    return { ...rail, kind: piece.kind, rotation: piece.rotation };
  });
}

/**
 * Computes the orthogonal visual connection mask (`ORTHO_DIR_*`) for rendering a `CustomRailTile`
 * in the Map Editor using the exact same `pathRail_*` sprites used during gameplay.
 */
export function getCustomRailVisualMask(
  rail: CustomRailTile,
  railLookup: ReadonlyMap<string, CustomRailTile>
): number {
  const adjDirs: Direction[] = [];
  if (railLookup.has(`${rail.gx},${rail.gy - 1}`)) adjDirs.push('up');
  if (railLookup.has(`${rail.gx + 1},${rail.gy}`)) adjDirs.push('right');
  if (railLookup.has(`${rail.gx},${rail.gy + 1}`)) adjDirs.push('down');
  if (railLookup.has(`${rail.gx - 1},${rail.gy}`)) adjDirs.push('left');
  if (adjDirs.length > 0) {
    return directionsToOrthoMask(adjDirs);
  }
  return directionsToOrthoMask(getEditorRailPorts(rail));
}

/**
 * Generates an editable snapshot of an actual campaign level (1..28), including its
 * exact terrain, floor sprites mapped onto the 16x16 tileset, and compatible minecart rails.
 */
export function createMapFromGameLevel(
  requestedLevel: number,
  seed = EDITOR_LEVEL_SEED
): CustomMapData {
  const level = clampDimension(requestedLevel, MIN_EDITABLE_LEVEL, MAX_EDITABLE_LEVEL);
  const isBoss = isBossStage(level);
  const generated = generateArcadeStage({ seed, level, isBoss, playerCount: 4 });
  const { width, height } = generated;
  const tiles = generated.tiles.map((row) => [...row]);
  const rotations = createEmptyRotationGrid(width, height);
  clearSpawnAreas(tiles, rotations);
  const floorRotations = createEmptyRotationGrid(width, height);
  const voidMask = createEmptyVoidMask(width, height);
  const floorTiles: (AnyFloorTileKey | null)[][] = Array.from({ length: height }, (_, gy) =>
    Array.from({ length: width }, (_, gx) => {
      const castleSurface = generated.castleLayout?.surfaceTiles[gy]?.[gx];
      if (castleSurface) {
        const surfGrid = generated.castleLayout!.surfaceTiles;
        const nSurf = surfGrid[gy - 1]?.[gx];
        const sSurf = surfGrid[gy + 1]?.[gx];
        const wSurf = surfGrid[gy]?.[gx - 1];
        const eSurf = surfGrid[gy]?.[gx + 1];
        const touchesGrass =
          nSurf === 'grass' || sSurf === 'grass' || wSurf === 'grass' || eSurf === 'grass';
        if (touchesGrass && castleSurface === 'cobble') {
          const isPath = (s: string | undefined) => s === 'cobble' || s === 'limestone';
          const mask = computeOrthoMask({
            north: isPath(nSurf),
            east: isPath(eSurf),
            south: isPath(sSurf),
            west: isPath(wSurf),
          });
          const resolved = resolveOrthoAutotile('cobble', mask, gx, gy);
          floorRotations[gy][gx] = resolved.rotation;
          return resolved.key;
        }
        if (castleSurface === 'slate') {
          const isFixedGrate =
            (gx === 23 && gy === 3) ||
            (gx === 27 && gy === 2) ||
            (gx === 2 && gy === 2) ||
            (gx === 2 && gy === 23) ||
            (gx === 6 && gy === 22) ||
            (gx === 23 && gy === 22) ||
            (gx === 27 && gy === 23);
          const isFixedDrain =
            (gx === 24 && gy === 5) ||
            (gx === 5 && gy === 19) ||
            (gx === 24 && gy === 19);
          if (isFixedGrate) return (gx + gy) % 2 === 0 ? 'grate_1' : 'grate_4';
          if (isFixedDrain) return 'grate_6';
        }
        return mapArenaSurfaceToFloorTileKey(castleSurface, gx, gy);
      }
      return null;
    })
  );

  const trackNet = generateMinecartTrackNetwork({ width, height, isBoss, level });
  const rails: CustomRailTile[] = [];
  for (const r of trackNet.rails) {
    if (r.kind === 'ramp' || r.kind === 'aerial' || r.elevation !== 0) continue;
    if (r.gx <= 0 || r.gy <= 0 || r.gx >= width - 1 || r.gy >= height - 1) continue;
    if (tiles[r.gy]?.[r.gx] !== TileType.EMPTY) continue;
    if (isSpawnSafeTile(r.gx, r.gy, width, height)) continue;
    if (rails.some((existing) => existing.gx === r.gx && existing.gy === r.gy)) continue;
    const piece = railDirectionsToEditorPiece(r.connections, r.kind);
    if (piece) {
      rails.push({ gx: r.gx, gy: r.gy, kind: piece.kind, rotation: piece.rotation });
    }
  }

  return {
    version: 3,
    name: `Nivel ${level}`,
    width,
    height,
    tiles,
    rotations,
    floorTiles,
    floorRotations,
    voidMask,
    rails,
    targetLevel: level,
  };
}

export function resizeCustomMap(
  value: CustomMapData,
  requestedWidth: number,
  requestedHeight: number
): CustomMapData {
  const width = clampDimension(requestedWidth, MIN_CUSTOM_MAP_WIDTH, MAX_CUSTOM_MAP_WIDTH);
  const height = clampDimension(requestedHeight, MIN_CUSTOM_MAP_HEIGHT, MAX_CUSTOM_MAP_HEIGHT);
  const tiles: TileType[][] = Array.from({ length: height }, (_, y) =>
    Array.from({ length: width }, (_, x) =>
      x === 0 || y === 0 || x === width - 1 || y === height - 1 ? TileType.WALL : TileType.EMPTY
    )
  );
  const rotations = createEmptyRotationGrid(width, height);
  const floorTiles = createEmptyFloorGrid(width, height);
  const floorRotations = createEmptyRotationGrid(width, height);
  const voidMask = createEmptyVoidMask(width, height);

  for (let y = 0; y < Math.min(value.height, height); y++) {
    for (let x = 0; x < Math.min(value.width, width); x++) {
      const wasVoid = isVoidCell(value.voidMask, x, y);
      const bridgeOnVoid = wasVoid && isBridgeFloorKey(value.floorTiles?.[y]?.[x]);
      voidMask[y][x] = wasVoid;
      floorTiles[y][x] = !wasVoid || bridgeOnVoid ? (value.floorTiles?.[y]?.[x] ?? null) : null;
      floorRotations[y][x] = !wasVoid || bridgeOnVoid ? (value.floorRotations?.[y]?.[x] ?? 0) : 0;
      if (wasVoid && !bridgeOnVoid) {
        tiles[y][x] = TileType.WALL;
        continue;
      }
      if (!wasVoid && (x === 0 || y === 0 || x === width - 1 || y === height - 1)) continue;
      let tile = value.tiles[y][x];
      if (
        !wasVoid &&
        tile === TileType.WALL &&
        ((value.width < width && x === value.width - 1) ||
          (value.height < height && y === value.height - 1))
      ) {
        tile = TileType.EMPTY;
      }
      tiles[y][x] = tile;
      rotations[y][x] = value.rotations[y][x];
    }
  }
  if (!hasVoidCutouts(voidMask)) {
    clearSpawnAreas(tiles, rotations, voidMask, value.customSpawns, floorTiles);
  }
  const spawnKeys = new Set(getMapSpawnSafeTiles(tiles, voidMask).map((p) => `${p.x},${p.y}`));
  const rails = value.rails
    .filter(
      (r) =>
        r.gx > 0 &&
        r.gy > 0 &&
        r.gx < width - 1 &&
        r.gy < height - 1 &&
        (!voidMask[r.gy]?.[r.gx] || isBridgeFloorKey(floorTiles[r.gy]?.[r.gx])) &&
        tiles[r.gy]?.[r.gx] === TileType.EMPTY &&
        !spawnKeys.has(`${r.gx},${r.gy}`)
    )
    .map((r) => ({ ...r }));

  ensureSolidPerimeterWalls(tiles, voidMask, floorTiles);
  return {
    version: 3,
    name: value.name,
    width,
    height,
    tiles,
    rotations,
    floorTiles,
    floorRotations,
    voidMask,
    rails,
    customSpawns: value.customSpawns,
    targetLevel: value.targetLevel ?? null,
  };
}

function isEditorRailKind(v: unknown): v is EditorRailKind {
  return v === 'straight' || v === 'curve' || v === 'fork' || v === 'boost';
}

export function normalizeCustomMapData(value: unknown): CustomMapData | null {
  if (!value || typeof value !== 'object') return null;
  const c = value as {
    version?: number;
    name?: unknown;
    width?: number;
    height?: number;
    tiles?: unknown;
    rotations?: unknown;
    floorTiles?: unknown;
    floorRotations?: unknown;
    voidMask?: unknown;
    rails?: unknown;
    targetLevel?: unknown;
  };
  const isV1 = c.version === 1;
  const isV2 = c.version === 2;
  const isV3 = c.version === 3;
  const w = c.width;
  const h = c.height;

  if (
    (!isV1 && !isV2 && !isV3) ||
    !Number.isInteger(w) ||
    !Number.isInteger(h) ||
    (w as number) < MIN_CUSTOM_MAP_WIDTH ||
    (w as number) > MAX_CUSTOM_MAP_WIDTH ||
    (h as number) < MIN_CUSTOM_MAP_HEIGHT ||
    (h as number) > MAX_CUSTOM_MAP_HEIGHT ||
    (isV1 && (w !== CUSTOM_MAP_WIDTH || h !== CUSTOM_MAP_HEIGHT)) ||
    !Array.isArray(c.tiles) ||
    !Array.isArray(c.rotations) ||
    c.tiles.length !== h ||
    c.rotations.length !== h
  ) {
    return null;
  }

  const width = w as number;
  const height = h as number;
  const tiles: TileType[][] = [];
  const rotations: TileRotation[][] = [];

  for (let y = 0; y < height; y++) {
    const tr = c.tiles[y];
    const rr = c.rotations[y];
    if (!Array.isArray(tr) || !Array.isArray(rr) || tr.length !== width || rr.length !== width) {
      return null;
    }
    const t: TileType[] = [];
    const r: TileRotation[] = [];
    for (let x = 0; x < width; x++) {
      const tile = tr[x];
      const rotation = rr[x];
      if (tile !== TileType.EMPTY && tile !== TileType.WALL && tile !== TileType.BLOCK) return null;
      if (!Number.isInteger(rotation) || rotation < 0 || rotation > 3) return null;
      t.push(tile);
      r.push(rotation as TileRotation);
    }
    tiles.push(t);
    rotations.push(r);
  }

  // Optional cutout void mask (migrates cleanly as all false for older saved maps)
  const voidMask = createEmptyVoidMask(width, height);
  if (c.voidMask !== undefined) {
    if (!Array.isArray(c.voidMask) || c.voidMask.length !== height) return null;
    for (let y = 0; y < height; y++) {
      const row = c.voidMask[y];
      if (!Array.isArray(row) || row.length !== width) return null;
      for (let x = 0; x < width; x++) {
        if (typeof row[x] !== 'boolean') return null;
        voidMask[y][x] = row[x];
      }
    }
  }

  // Optional floor sprite layer (migrates cleanly as null for v1/v2; bridges stay allowed over void)
  const floorTiles = createEmptyFloorGrid(width, height);
  if (c.floorTiles !== undefined) {
    if (!Array.isArray(c.floorTiles) || c.floorTiles.length !== height) return null;
    for (let y = 0; y < height; y++) {
      const row = c.floorTiles[y];
      if (!Array.isArray(row) || row.length !== width) return null;
      for (let x = 0; x < width; x++) {
        const cell = row[x];
        if (cell === null || cell === undefined) {
          floorTiles[y][x] = null;
        } else if (isAnyFloorTileKey(cell)) {
          floorTiles[y][x] = voidMask[y][x] && !isBridgeFloorKey(cell) ? null : cell;
        } else {
          return null;
        }
      }
    }
  }

  const floorRotations = createEmptyRotationGrid(width, height);
  if (c.floorRotations !== undefined) {
    if (!Array.isArray(c.floorRotations) || c.floorRotations.length !== height) return null;
    for (let y = 0; y < height; y++) {
      const row = c.floorRotations[y];
      if (!Array.isArray(row) || row.length !== width) return null;
      for (let x = 0; x < width; x++) {
        const rot = row[x];
        if (!Number.isInteger(rot) || rot < 0 || rot > 3) return null;
        const keepVoidBridge = voidMask[y][x] && isBridgeFloorKey(floorTiles[y][x]);
        floorRotations[y][x] = voidMask[y][x] && !keepVoidBridge ? 0 : (rot as TileRotation);
      }
    }
  }

  // Unbridged abyss cells remain solid WALL; bridged void cells remain walkable unless BLOCK is placed on them.
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (!voidMask[y][x]) continue;
      if (isBridgeFloorKey(floorTiles[y][x])) {
        if (tiles[y][x] === TileType.WALL) {
          tiles[y][x] = TileType.EMPTY;
          rotations[y][x] = 0;
        }
      } else {
        tiles[y][x] = TileType.WALL;
        rotations[y][x] = 0;
      }
    }
  }

  const rawRails = isV1 ? [] : c.rails;
  if (rawRails !== undefined && !Array.isArray(rawRails)) return null;
  const usesCutouts = hasVoidCutouts(voidMask);
  const spawnSafeKeys = usesCutouts
    ? new Set(getMapSpawnSafeTiles(tiles, voidMask).map((p) => `${p.x},${p.y}`))
    : null;
  const rails: CustomRailTile[] = [];
  for (const item of Array.isArray(rawRails) ? rawRails : []) {
    if (!item || typeof item !== 'object') return null;
    const r = item as Partial<CustomRailTile>;
    const gx = r.gx as number;
    const gy = r.gy as number;
    const isVoidBridgedCell = voidMask[gy]?.[gx] && isBridgeFloorKey(floorTiles[gy]?.[gx]);
    if (
      !Number.isInteger(r.gx) ||
      !Number.isInteger(r.gy) ||
      gx <= 0 ||
      gy <= 0 ||
      gx >= width - 1 ||
      gy >= height - 1 ||
      !isEditorRailKind(r.kind) ||
      !Number.isInteger(r.rotation) ||
      (r.rotation as number) < 0 ||
      (r.rotation as number) > 3 ||
      (voidMask[gy]?.[gx] && !isVoidBridgedCell) ||
      tiles[gy]?.[gx] !== TileType.EMPTY ||
      (spawnSafeKeys
        ? spawnSafeKeys.has(`${gx},${gy}`)
        : isSpawnSafeTile(gx, gy, width, height)) ||
      rails.some((q) => q.gx === gx && q.gy === gy)
    ) {
      return null;
    }
    rails.push({
      gx,
      gy,
      kind: r.kind,
      rotation: r.rotation as TileRotation,
    });
  }

  let customSpawns: GridPoint[] | undefined = undefined;
  const rawSpawns = (c as { customSpawns?: unknown }).customSpawns;
  if (rawSpawns !== undefined) {
    if (!Array.isArray(rawSpawns) || rawSpawns.length !== 4) return null;
    const parsedSpawns: GridPoint[] = [];
    for (const item of rawSpawns) {
      if (!item || typeof item !== 'object') return null;
      const pt = item as { x?: unknown; y?: unknown };
      if (
        !Number.isInteger(pt.x) ||
        !Number.isInteger(pt.y) ||
        (pt.x as number) <= 0 ||
        (pt.y as number) <= 0 ||
        (pt.x as number) >= width - 1 ||
        (pt.y as number) >= height - 1 ||
        voidMask[pt.y as number]?.[pt.x as number] ||
        tiles[pt.y as number]?.[pt.x as number] !== TileType.EMPTY
      ) {
        return null;
      }
      parsedSpawns.push({ x: pt.x as number, y: pt.y as number });
    }
    customSpawns = parsedSpawns;
  }

  let targetLevel: number | null = null;
  if (
    typeof c.targetLevel === 'number' &&
    Number.isInteger(c.targetLevel) &&
    c.targetLevel >= MIN_EDITABLE_LEVEL &&
    c.targetLevel <= MAX_EDITABLE_LEVEL
  ) {
    targetLevel = c.targetLevel;
  }

  const name = typeof c.name === 'string' ? c.name.trim().slice(0, 32) : '';
  return {
    version: 3,
    name: name || (targetLevel ? `Nivel ${targetLevel}` : 'Mi mapa'),
    width,
    height,
    tiles,
    rotations,
    floorTiles,
    floorRotations,
    voidMask,
    rails,
    customSpawns,
    targetLevel,
  };
}

export function isCustomMapPlayable(value: unknown): boolean {
  const map = normalizeCustomMapData(value);
  if (!map) return false;
  if (!map.customSpawns && !hasVoidCutouts(map.voidMask)) {
    return getSpawnSafeTiles(map.width, map.height).every(
      (p) =>
        map.tiles[p.y][p.x] === TileType.EMPTY &&
        !map.rails.some((r) => r.gx === p.x && r.gy === p.y)
    );
  }
  const spawns = getMapSpawnPoints(map.tiles, map.voidMask, map.customSpawns);
  if (spawns.length < 4) return false;
  return spawns.every(
    (p) =>
      p.x > 0 &&
      p.y > 0 &&
      p.x < map.width - 1 &&
      p.y < map.height - 1 &&
      !isVoidCell(map.voidMask, p.x, p.y) &&
      map.tiles[p.y][p.x] === TileType.EMPTY &&
      !map.rails.some((r) => r.gx === p.x && r.gy === p.y)
  );
}

export function saveCustomMap(value: unknown, storage?: MapStorage): boolean {
  const map = normalizeCustomMapData(value);
  const target = resolveStorage(storage);
  if (!map || !target) return false;
  try {
    target.setItem(CUSTOM_MAP_STORAGE_KEY, JSON.stringify({ ...map, targetLevel: null }));
    return true;
  } catch {
    return false;
  }
}

export function loadSavedCustomMap(storage?: MapStorage): CustomMapData | null {
  const target = resolveStorage(storage);
  if (!target) return null;
  try {
    const current = target.getItem(CUSTOM_MAP_STORAGE_KEY);
    if (current) {
      const parsed = normalizeCustomMapData(JSON.parse(current) as unknown);
      if (parsed) return parsed;
    }
    const v2 = target.getItem(LEGACY_CUSTOM_MAP_V2_STORAGE_KEY);
    if (v2) {
      const migrated = normalizeCustomMapData(JSON.parse(v2) as unknown);
      if (migrated) {
        saveCustomMap(migrated, target);
        return migrated;
      }
    }
    const legacy = target.getItem(LEGACY_CUSTOM_MAP_STORAGE_KEY);
    if (!legacy) return null;
    const migrated = normalizeCustomMapData(JSON.parse(legacy) as unknown);
    if (migrated) saveCustomMap(migrated, target);
    return migrated;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Per-Level Campaign Overrides (Levels 1..28)
// ---------------------------------------------------------------------------

function readOverridesRecord(storage?: MapStorage): Record<string, unknown> {
  const target = resolveStorage(storage);
  if (!target) return {};
  try {
    const raw = target.getItem(LEVEL_OVERRIDES_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
}

export function listSavedLevelOverrideNumbers(storage?: MapStorage): number[] {
  const record = readOverridesRecord(storage);
  return Object.keys(record)
    .map((k) => Number(k))
    .filter((n) => Number.isInteger(n) && n >= MIN_EDITABLE_LEVEL && n <= MAX_EDITABLE_LEVEL)
    .sort((a, b) => a - b);
}

export function loadLevelOverride(level: number, storage?: MapStorage): CustomMapData | null {
  if (!Number.isInteger(level) || level < MIN_EDITABLE_LEVEL || level > MAX_EDITABLE_LEVEL) {
    return null;
  }
  const record = readOverridesRecord(storage);
  const raw = record[String(level)];
  if (!raw) return null;
  const parsed = normalizeCustomMapData(raw);
  return parsed ? { ...parsed, targetLevel: level } : null;
}

export function saveLevelOverride(
  level: number,
  value: unknown,
  storage?: MapStorage
): boolean {
  if (!Number.isInteger(level) || level < MIN_EDITABLE_LEVEL || level > MAX_EDITABLE_LEVEL) {
    return false;
  }
  const map = normalizeCustomMapData(value);
  const target = resolveStorage(storage);
  if (!map || !target) return false;
  try {
    const record = readOverridesRecord(target);
    record[String(level)] = { ...map, targetLevel: level };
    target.setItem(LEVEL_OVERRIDES_STORAGE_KEY, JSON.stringify(record));
    return true;
  } catch {
    return false;
  }
}

export function deleteLevelOverride(level: number, storage?: MapStorage): boolean {
  if (!Number.isInteger(level) || level < MIN_EDITABLE_LEVEL || level > MAX_EDITABLE_LEVEL) {
    return false;
  }
  const target = resolveStorage(storage);
  if (!target) return false;
  try {
    const record = readOverridesRecord(target);
    delete record[String(level)];
    if (Object.keys(record).length === 0 && target.removeItem) {
      target.removeItem(LEVEL_OVERRIDES_STORAGE_KEY);
    } else {
      target.setItem(LEVEL_OVERRIDES_STORAGE_KEY, JSON.stringify(record));
    }
    return true;
  } catch {
    return false;
  }
}
