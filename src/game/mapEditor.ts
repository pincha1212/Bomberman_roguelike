import { mapArenaSurfaceToFloorTileKey } from '../engine/floorTilesetAtlas';
import { type AnyFloorTileKey, isAnyFloorTileKey } from '../engine/floorSpriteRegistry';
import { computeOrthoMask, resolveOrthoAutotile } from '../engine/orthogonalAutotileAtlas';
import { generateArcadeStage } from './dungeon';
import { generateMinecartTrackNetwork } from './minecart';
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
  voidMask?: boolean[][]
): GridPoint[] {
  const height = tiles.length;
  const width = tiles[0]?.length ?? 0;
  const defaultCorners: GridPoint[] = [
    { x: 1, y: 1 },
    { x: Math.max(1, width - 2), y: 1 },
    { x: 1, y: Math.max(1, height - 2) },
    { x: Math.max(1, width - 2), y: Math.max(1, height - 2) },
  ];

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
  voidMask?: boolean[][]
): GridPoint[] {
  const height = tiles.length;
  const width = tiles[0]?.length ?? 0;
  if (!hasVoidCutouts(voidMask)) {
    return getSpawnSafeTiles(width, height);
  }
  const spawns = getMapSpawnPoints(tiles, voidMask);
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
  voidMask?: boolean[][]
): boolean {
  return getMapSpawnSafeTiles(tiles, voidMask).some((p) => p.x === x && p.y === y);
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
      voidMask[y][x] = isVoidCell(map.voidMask, sx, sy);
      tiles[y][x] = voidMask[y][x] ? TileType.WALL : (map.tiles[sy]?.[sx] ?? TileType.WALL);
      rotations[y][x] = voidMask[y][x] ? 0 : (map.rotations[sy]?.[sx] ?? 0);
      floorTiles[y][x] = voidMask[y][x] ? null : (map.floorTiles[sy]?.[sx] ?? null);
      floorRotations[y][x] = voidMask[y][x] ? 0 : (map.floorRotations[sy]?.[sx] ?? 0);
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
        !voidMask[r.gy]?.[r.gx] &&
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

function clearSpawnAreas(tiles: TileType[][], rotations: TileRotation[][]): void {
  const height = tiles.length;
  const width = tiles[0]?.length ?? 0;
  for (const p of getSpawnSafeTiles(width, height)) {
    tiles[p.y][p.x] = TileType.EMPTY;
    rotations[p.y][p.x] = 0;
  }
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
      voidMask[y][x] = wasVoid;
      floorTiles[y][x] = wasVoid ? null : (value.floorTiles?.[y]?.[x] ?? null);
      floorRotations[y][x] = wasVoid ? 0 : (value.floorRotations?.[y]?.[x] ?? 0);
      if (wasVoid) {
        tiles[y][x] = TileType.WALL;
        continue;
      }
      if (x === 0 || y === 0 || x === width - 1 || y === height - 1) continue;
      let tile = value.tiles[y][x];
      if (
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
    clearSpawnAreas(tiles, rotations);
  }
  const spawnKeys = new Set(getMapSpawnSafeTiles(tiles, voidMask).map((p) => `${p.x},${p.y}`));
  const rails = value.rails
    .filter(
      (r) =>
        r.gx > 0 &&
        r.gy > 0 &&
        r.gx < width - 1 &&
        r.gy < height - 1 &&
        !voidMask[r.gy]?.[r.gx] &&
        tiles[r.gy]?.[r.gx] === TileType.EMPTY &&
        !spawnKeys.has(`${r.gx},${r.gy}`)
    )
    .map((r) => ({ ...r }));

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
        if (row[x]) {
          // Ensure cut-out abyss cells are always solid underneath for all collision rules
          tiles[y][x] = TileType.WALL;
          rotations[y][x] = 0;
        }
      }
    }
  }

  // Optional floor sprite layer (migrates cleanly as null for v1/v2)
  const floorTiles = createEmptyFloorGrid(width, height);
  if (c.floorTiles !== undefined) {
    if (!Array.isArray(c.floorTiles) || c.floorTiles.length !== height) return null;
    for (let y = 0; y < height; y++) {
      const row = c.floorTiles[y];
      if (!Array.isArray(row) || row.length !== width) return null;
      for (let x = 0; x < width; x++) {
        const cell = row[x];
        if (voidMask[y][x] || cell === null || cell === undefined) {
          floorTiles[y][x] = null;
        } else if (isAnyFloorTileKey(cell)) {
          floorTiles[y][x] = cell;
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
        floorRotations[y][x] = voidMask[y][x] ? 0 : (rot as TileRotation);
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
    if (
      !Number.isInteger(r.gx) ||
      !Number.isInteger(r.gy) ||
      (r.gx as number) <= 0 ||
      (r.gy as number) <= 0 ||
      (r.gx as number) >= width - 1 ||
      (r.gy as number) >= height - 1 ||
      !isEditorRailKind(r.kind) ||
      !Number.isInteger(r.rotation) ||
      (r.rotation as number) < 0 ||
      (r.rotation as number) > 3 ||
      voidMask[r.gy as number]?.[r.gx as number] ||
      tiles[r.gy as number]?.[r.gx as number] !== TileType.EMPTY ||
      (spawnSafeKeys
        ? spawnSafeKeys.has(`${r.gx},${r.gy}`)
        : isSpawnSafeTile(r.gx as number, r.gy as number, width, height)) ||
      rails.some((q) => q.gx === r.gx && q.gy === r.gy)
    ) {
      return null;
    }
    rails.push({
      gx: r.gx as number,
      gy: r.gy as number,
      kind: r.kind,
      rotation: r.rotation as TileRotation,
    });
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
    targetLevel,
  };
}

export function isCustomMapPlayable(value: unknown): boolean {
  const map = normalizeCustomMapData(value);
  if (!map) return false;
  if (!hasVoidCutouts(map.voidMask)) {
    return getSpawnSafeTiles(map.width, map.height).every(
      (p) =>
        map.tiles[p.y][p.x] === TileType.EMPTY &&
        !map.rails.some((r) => r.gx === p.x && r.gy === p.y)
    );
  }
  const spawns = getMapSpawnPoints(map.tiles, map.voidMask);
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
