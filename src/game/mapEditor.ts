import { mapArenaSurfaceToFloorTileKey } from '../engine/floorTilesetAtlas';
import { type AnyFloorTileKey, isAnyFloorTileKey } from '../engine/floorSpriteRegistry';
import {
  areOrthoFamiliesCompatible,
  buildEffectiveEdgeGrid,
  buildEffectivePlatformGrid,
  canPlaceBridgeOverSurface,
  canonicalizePlatformOverlayKey,
  computeOrthoAutotileUpdates,
  computeOrthoBoardReconnectUpdates,
  computeOrthoCornerMask,
  computeOrthoMask,
  computeOrthoNeighborsRefresh,
  getOrthoFamilyFromKey,
  isAnyStairsFloorKey,
  isBridgeFloorKey,
  isEdgeAutotileFamily,
  isHazardousFloorKey,
  isLavaSurfaceKey,
  isOrthoStraightKey,
  isPavingFloorKey,
  isPlatformFamily,
  isPreservableEdgeKey,
  isPreservableOverlayKey,
  isRailedPlatformKey,
  isSeparatedByTerrainEdge,
  isStoneBridgeOrStairKey,
  isWalkableCrossingKey,
  isWaterSurfaceKey,
  isWoodBridgeOrStairKey,
  isWoodStairsFloorKey,
  ORTHO_DIR_E,
  ORTHO_DIR_N,
  ORTHO_DIR_S,
  ORTHO_DIR_W,
  resolveOrthoAutotile,
  resolveOrthoBlobAutotile,
  WOOD_ON_LAVA_BRIDGE_NOTICE,
  type OrthoAutotileFamily,
  type OrthoTileKey,
} from '../engine/orthogonalAutotileAtlas';
import {
  generateArcadeStage,
  getReachableNonWallTiles,
  hasWalkableArticulationPoint,
} from './dungeon';
import {
  directionsToOrthoMask,
  ensureWaterRailsHaveWalkablePlanks,
  getEditorRailPorts,
} from './minecart';
import { isValidFloorBiomeId } from './floorBiomePalette';
import { isBossStage } from './rules';
import {
  TileType,
  type CustomRailTile,
  type Direction,
  type EditorRailKind,
  type GridPoint,
  type PressureTrapKind,
  type WallThemeId,
} from './types';

import {
  type ActivePressureTrapKind,
  isValidMageSpellKind,
  isValidPressureTrapKind,
  resolveMageSpellKind,
} from './trapCatalog';

export interface CustomConveyorTile {
  gx: number;
  gy: number;
  dir: Direction;
  speedPxPerSec?: number;
}

export interface CustomTrapTile {
  gx: number;
  gy: number;
  kind: PressureTrapKind;
  dir?: Direction;
  mageSpellKind?: ActivePressureTrapKind;
}
import {
  MAP_GENERATION_STYLES,
  MAP_SHAPE_PRESETS,
  createSeededRng,
  createShapeVoidMask,
  generateBiomeFloorLayers,
  generateBiomeWallThemes,
  generateStructuredBlocksGrid,
  getLandmarkCourtyardPillars,
  hashSeed,
  resolveZoneWallThemeForCell,
  type MapGenerationStyle,
  type MapGenerationStyleOption,
  type MapShapePreset,
  type MapShapePresetMeta,
} from './mapBiomeGenerator';
import {
  autoGenerateEdgeStairs,
  getEdgeClosedMask,
  sanitizeEdgeStairsGrid,
} from './terrainBarriers';
import {
  MAP_PROPS_CATALOG,
  MAX_MAP_PROPS,
  autoDecorateMap,
  isMapPropKind,
  sanitizeMapProps,
  type AutoDecorateLayerScope,
  type MapProp,
  type MapPropKind,
  type PropDensityLevel,
} from './mapProps';
import {
  STABLE_PROP_DEFS,
  applyStableConnectorPathsToFloors,
  autoOrientStableFences,
  buildSingleStableEstablishment,
  generateStableEstablishments,
  getAllStableReservedKeys,
  resolveStableLocalBiome,
  sanitizeStableProps,
  sanitizeStables,
  verifyStableAccessibility,
  type StableEstablishment,
  type StableEstablishmentKind,
  type StablePropKind,
  type StablePropPlacement,
} from './stables';
import { normalizeMatchRuleset, type MatchRulesetConfig } from './modes';
import {
  ROOM_COMPOSITION_OPTIONS,
  ROOM_CONNECTOR_OPTIONS,
  generateConnectedRoomsLayout,
  type RoomCompositionArchetype,
  type RoomConnectorKind,
} from './roomDungeonGenerator';

export {
  ROOM_COMPOSITION_OPTIONS,
  ROOM_CONNECTOR_OPTIONS,
  type RoomCompositionArchetype,
  type RoomConnectorKind,
};

export {
  MAP_GENERATION_STYLES,
  MAP_SHAPE_PRESETS,
  createShapeVoidMask,
  type MapGenerationStyle,
  type MapGenerationStyleOption,
  type MapShapePreset,
  type MapShapePresetMeta,
};

export type MapEditLayerScope = 'all' | 'floor' | 'wall' | 'block';

const VALID_WALL_THEMES = new Set<WallThemeId>([
  'stone',
  'ice',
  'volcanic',
  'moss',
  'coral',
  'obsidian',
  'sandstone',
]);

export function isWallThemeId(v: unknown): v is WallThemeId {
  return typeof v === 'string' && VALID_WALL_THEMES.has(v as WallThemeId);
}

export type ToolMode =
  | 'paint'
  | 'floor'
  | 'eraseFloor'
  | 'edgeStair'
  | 'void'
  | 'restoreVoid'
  | 'rotate'
  | 'rail'
  | 'eraseRail'
  | 'spawn1'
  | 'spawn2'
  | 'spawn3'
  | 'spawn4'
  | 'prop'
  | 'eraseProp'
  | 'stable'
  | 'eraseStable'
  | 'stableProp'
  | 'eraseStableProp'
  | 'conveyor'
  | 'trap'
  | 'eraseMechanic'
  | 'floorTheme'
  | 'eraseFloorTheme';

export const CUSTOM_MAP_WIDTH = 30;
export const CUSTOM_MAP_HEIGHT = 26;
export const MIN_CUSTOM_MAP_WIDTH = 13;
export const MIN_CUSTOM_MAP_HEIGHT = 13;
export const MAX_CUSTOM_MAP_WIDTH = 200;
export const MAX_CUSTOM_MAP_HEIGHT = 200;
export const MIN_EDITABLE_LEVEL = 1;
export const MAX_EDITABLE_LEVEL = 28;
export const EDITOR_LEVEL_SEED = 'campaign-editor-v1';

export const CUSTOM_MAP_STORAGE_KEY = 'bombermanCustomMapV3';
export const LEGACY_CUSTOM_MAP_V2_STORAGE_KEY = 'bombermanCustomMapV2';
export const LEGACY_CUSTOM_MAP_STORAGE_KEY = 'bombermanCustomMapV1';
export const LEVEL_OVERRIDES_STORAGE_KEY = 'bombermanLevelOverridesV1';

export type TileRotation = 0 | 1 | 2 | 3;

export interface CustomMapData {
  version: 3;
  name: string;
  width: number;
  height: number;
  tiles: TileType[][];
  rotations: TileRotation[][];
  floorTiles: (AnyFloorTileKey | null)[][];
  floorRotations: TileRotation[][];
  platformOverlays?: (OrthoTileKey | null)[][];
  edgeStairs?: (number | null)[][];
  voidMask: boolean[][];
  rails: CustomRailTile[];
  customSpawns?: GridPoint[];
  targetLevel?: number | null;
  wallTheme?: WallThemeId;
  wallThemes?: (WallThemeId | null)[][];
  floorTheme?: WallThemeId;
  floorThemes?: (WallThemeId | null)[][];
  props?: MapProp[];
  stables?: StableEstablishment[];
  stableProps?: StablePropPlacement[];
  includeStables?: boolean;
  conveyors?: CustomConveyorTile[];
  traps?: CustomTrapTile[];
  defaultRules?: MatchRulesetConfig;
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

export function createEmptyPlatformOverlayGrid(
  width: number,
  height: number
): (OrthoTileKey | null)[][] {
  return Array.from({ length: height }, () => Array.from({ length: width }, () => null));
}

function clonePlatformOverlayGrid(
  map: Pick<CustomMapData, 'width' | 'height' | 'platformOverlays'>
): (OrthoTileKey | null)[][] {
  if (!map.platformOverlays) {
    return createEmptyPlatformOverlayGrid(map.width, map.height);
  }
  return Array.from({ length: map.height }, (_, y) =>
    Array.from({ length: map.width }, (_, x) => map.platformOverlays?.[y]?.[x] ?? null)
  );
}

function compactPlatformOverlays(
  overlays: (OrthoTileKey | null)[][]
): (OrthoTileKey | null)[][] | undefined {
  return overlays.some((row) => row.some((cell) => cell !== null)) ? overlays : undefined;
}

export function createEmptyWallThemeGrid(
  width: number,
  height: number
): (WallThemeId | null)[][] {
  return Array.from({ length: height }, () => Array.from({ length: width }, () => null));
}

function cloneWallThemeGrid(
  map: Pick<CustomMapData, 'width' | 'height' | 'wallThemes'>
): (WallThemeId | null)[][] {
  if (!map.wallThemes) {
    return createEmptyWallThemeGrid(map.width, map.height);
  }
  return Array.from({ length: map.height }, (_, y) =>
    Array.from({ length: map.width }, (_, x) => map.wallThemes?.[y]?.[x] ?? null)
  );
}

function compactWallThemes(
  wallThemes: (WallThemeId | null)[][]
): (WallThemeId | null)[][] | undefined {
  return wallThemes.some((row) => row.some((cell) => cell !== null)) ? wallThemes : undefined;
}

export function applyWallThemeToLayer(
  map: CustomMapData,
  target: 'wall' | 'block' | 'both',
  theme: WallThemeId
): CustomMapData {
  const wallThemes = cloneWallThemeGrid(map);
  for (let y = 0; y < map.height; y += 1) {
    for (let x = 0; x < map.width; x += 1) {
      if (isVoidCell(map.voidMask, x, y)) continue;
      const t = map.tiles[y]?.[x];
      if (
        (target === 'wall' || target === 'both') && t === TileType.WALL ||
        (target === 'block' || target === 'both') && t === TileType.BLOCK
      ) {
        wallThemes[y][x] = theme;
      }
    }
  }
  return {
    ...map,
    ...(target === 'both' ? { wallTheme: theme } : {}),
    wallThemes: compactWallThemes(wallThemes),
  };
}

export function createEmptyFloorThemeGrid(
  width: number,
  height: number
): (WallThemeId | null)[][] {
  return Array.from({ length: height }, () => Array.from({ length: width }, () => null));
}

function cloneFloorThemeGrid(
  map: Pick<CustomMapData, 'width' | 'height' | 'floorThemes'>
): (WallThemeId | null)[][] {
  if (!map.floorThemes) {
    return createEmptyFloorThemeGrid(map.width, map.height);
  }
  return Array.from({ length: map.height }, (_, y) =>
    Array.from({ length: map.width }, (_, x) => map.floorThemes?.[y]?.[x] ?? null)
  );
}

function compactFloorThemes(
  floorThemes: (WallThemeId | null)[][]
): (WallThemeId | null)[][] | undefined {
  return floorThemes.some((row) => row.some((cell) => cell !== null)) ? floorThemes : undefined;
}

export function applyFloorThemeToMap(
  map: CustomMapData,
  theme: WallThemeId,
  options?: { clearOverrides?: boolean; linkWalls?: boolean }
): CustomMapData {
  const clearOverrides = options?.clearOverrides ?? false;
  const linkWalls = options?.linkWalls ?? false;
  return {
    ...map,
    floorTheme: theme,
    ...(clearOverrides ? { floorThemes: undefined } : {}),
    ...(linkWalls ? { wallTheme: theme } : {}),
  };
}

export function paintFloorThemeCell(
  map: CustomMapData,
  x: number,
  y: number,
  theme: WallThemeId | null
): CustomMapData {
  if (x < 0 || y < 0 || x >= map.width || y >= map.height) return map;
  if (isVoidCell(map.voidMask, x, y) && !isCellVoidBridged(map, x, y)) return map;
  const currentVal = map.floorThemes?.[y]?.[x] ?? null;
  if (currentVal === theme) return map;
  const floorThemes = cloneFloorThemeGrid(map);
  floorThemes[y][x] = theme;
  return {
    ...map,
    floorThemes: compactFloorThemes(floorThemes),
  };
}

export function isWoodStairsCell(
  floorTiles: readonly (readonly (string | null)[])[] | undefined,
  platformOverlays: readonly (readonly (string | null)[])[] | undefined,
  x: number,
  y: number
): boolean {
  return (
    isWoodStairsFloorKey(floorTiles?.[y]?.[x] ?? null) ||
    isWoodStairsFloorKey(platformOverlays?.[y]?.[x] ?? null)
  );
}

export function isAnyStairsCell(
  floorTiles: readonly (readonly (string | null)[])[] | undefined,
  platformOverlays: readonly (readonly (string | null)[])[] | undefined,
  x: number,
  y: number
): boolean {
  return (
    isAnyStairsFloorKey(floorTiles?.[y]?.[x] ?? null) ||
    isAnyStairsFloorKey(platformOverlays?.[y]?.[x] ?? null)
  );
}

export function isCellVoidBridged(
  map: Pick<CustomMapData, 'floorTiles' | 'platformOverlays'>,
  x: number,
  y: number
): boolean {
  return (
    isBridgeFloorKey(map.floorTiles?.[y]?.[x]) ||
    isBridgeFloorKey(map.platformOverlays?.[y]?.[x])
  );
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
  customSpawns?: GridPoint[],
  blockedKeys?: ReadonlySet<string>
): GridPoint[] {
  const height = tiles.length;
  const width = tiles[0]?.length ?? 0;
  const defaultCorners: GridPoint[] = [
    { x: 1, y: 1 },
    { x: Math.max(1, width - 2), y: 1 },
    { x: 1, y: Math.max(1, height - 2) },
    { x: Math.max(1, width - 2), y: Math.max(1, height - 2) },
  ];

  const isSpawnCellOpen = (x: number, y: number): boolean =>
    Number.isInteger(x) &&
    Number.isInteger(y) &&
    x > 0 &&
    y > 0 &&
    x < width - 1 &&
    y < height - 1 &&
    !isVoidCell(voidMask, x, y) &&
    tiles[y]?.[x] === TileType.EMPTY &&
    !blockedKeys?.has(`${x},${y}`);

  if (customSpawns && Array.isArray(customSpawns) && customSpawns.length === 4) {
    const valid = customSpawns.every((p) => p && isSpawnCellOpen(p.x, p.y));
    if (valid) return customSpawns;
  }

  if (width === 0 || height === 0) {
    return defaultCorners;
  }

  if (!hasVoidCutouts(voidMask) && defaultCorners.every((c) => isSpawnCellOpen(c.x, c.y))) {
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
    tiles[y][x] === TileType.EMPTY &&
    !blockedKeys?.has(`${x},${y}`);

  const isInteriorCandidate = (x: number, y: number) => isSpawnCellOpen(x, y);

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

    // Fallback: any active non-void, non-WALL interior cell if the user hasn't cleared blocks yet
    if (!best) {
      for (let y = 1; y < height - 1; y++) {
        for (let x = 1; x < width - 1; x++) {
          if (isVoidCell(voidMask, x, y) || tiles[y]?.[x] === TileType.WALL || blockedKeys?.has(`${x},${y}`)) continue;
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
  const platformOverlays = clonePlatformOverlayGrid(map);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (voidMask[y][x]) {
        rotations[y][x] = 0;
        floorTiles[y][x] = null;
        floorRotations[y][x] = 0;
        platformOverlays[y][x] = null;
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

  const wallThemes = cloneWallThemeGrid(map);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (tiles[y][x] !== TileType.WALL && tiles[y][x] !== TileType.BLOCK) {
        wallThemes[y][x] = null;
      }
    }
  }

  ensureSolidPerimeterWalls(tiles, voidMask, floorTiles, platformOverlays);
  const validCustomSpawns =
    map.customSpawns &&
    map.customSpawns.length === 4 &&
    map.customSpawns.every(
      (sp) =>
        sp.x > 0 &&
        sp.y > 0 &&
        sp.x < width - 1 &&
        sp.y < height - 1 &&
        !isVoidCell(voidMask, sp.x, sp.y) &&
        tiles[sp.y]?.[sp.x] === TileType.EMPTY
    )
      ? map.customSpawns
      : undefined;
  return {
    ...map,
    tiles,
    rotations,
    floorTiles,
    floorRotations,
    platformOverlays: compactPlatformOverlays(platformOverlays),
    voidMask,
    rails,
    customSpawns: validCustomSpawns,
    wallThemes: compactWallThemes(wallThemes),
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
  const platformOverlays = createEmptyPlatformOverlayGrid(width, height);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const sx = x + offsetX;
      const sy = y + offsetY;
      const cellVoid = isVoidCell(map.voidMask, sx, sy);
      const bridgeOnVoid = cellVoid && isCellVoidBridged(map, sx, sy);
      voidMask[y][x] = cellVoid;
      tiles[y][x] = cellVoid && !bridgeOnVoid ? TileType.WALL : (map.tiles[sy]?.[sx] ?? TileType.WALL);
      rotations[y][x] = cellVoid && !bridgeOnVoid ? 0 : (map.rotations[sy]?.[sx] ?? 0);
      floorTiles[y][x] = !cellVoid || bridgeOnVoid ? (map.floorTiles[sy]?.[sx] ?? null) : null;
      floorRotations[y][x] = !cellVoid || bridgeOnVoid ? (map.floorRotations[sy]?.[sx] ?? 0) : 0;
      platformOverlays[y][x] =
        !cellVoid || bridgeOnVoid ? (map.platformOverlays?.[sy]?.[sx] ?? null) : null;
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
        (!voidMask[r.gy]?.[r.gx] || isCellVoidBridged({ floorTiles, platformOverlays }, r.gx, r.gy)) &&
        tiles[r.gy]?.[r.gx] === TileType.EMPTY
    );

  const wallThemes = createEmptyWallThemeGrid(width, height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const sx = x + offsetX;
      const sy = y + offsetY;
      wallThemes[y][x] = map.wallThemes?.[sy]?.[sx] ?? null;
    }
  }

  const edgeStairsRaw: (number | null)[][] = Array.from({ length: height }, (_, y) =>
    Array.from({ length: width }, (_, x) => {
      const sx = x + offsetX;
      const sy = y + offsetY;
      return !voidMask[y][x] ? (map.edgeStairs?.[sy]?.[sx] ?? null) : null;
    })
  );
  const edgeStairs = sanitizeEdgeStairsGrid(
    edgeStairsRaw,
    floorTiles,
    floorRotations,
    compactPlatformOverlays(platformOverlays)
  );

  const shiftedCustomSpawns =
    map.customSpawns && map.customSpawns.length === 4
      ? map.customSpawns.map((sp) => ({ x: sp.x - offsetX, y: sp.y - offsetY }))
      : undefined;
  const validCustomSpawns =
    shiftedCustomSpawns &&
    shiftedCustomSpawns.every(
      (sp) =>
        sp.x > 0 &&
        sp.y > 0 &&
        sp.x < width - 1 &&
        sp.y < height - 1 &&
        !isVoidCell(voidMask, sp.x, sp.y) &&
        tiles[sp.y]?.[sp.x] === TileType.EMPTY
    )
      ? shiftedCustomSpawns
      : undefined;

  return {
    ...map,
    width,
    height,
    tiles,
    rotations,
    floorTiles,
    floorRotations,
    platformOverlays: compactPlatformOverlays(platformOverlays),
    ...(edgeStairs ? { edgeStairs } : {}),
    voidMask,
    rails,
    customSpawns: validCustomSpawns,
    wallThemes: compactWallThemes(wallThemes),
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
  floorTiles?: (AnyFloorTileKey | null)[][],
  platformOverlays?: (OrthoTileKey | null)[][]
): void {
  const height = tiles.length;
  const width = tiles[0]?.length ?? 0;
  const isBridged = (x: number, y: number) =>
    isBridgeFloorKey(floorTiles?.[y]?.[x]) || isBridgeFloorKey(platformOverlays?.[y]?.[x]);
  const isUnbridgedVoid = (x: number, y: number) =>
    isVoidCell(voidMask, x, y) && !isBridged(x, y);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (isVoidCell(voidMask, x, y)) {
        if (isBridged(x, y)) {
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
  floorTiles?: (AnyFloorTileKey | null)[][],
  platformOverlays?: (OrthoTileKey | null)[][]
): void {
  for (const p of getMapSpawnSafeTiles(tiles, voidMask, customSpawns)) {
    if (!isVoidCell(voidMask, p.x, p.y)) {
      tiles[p.y][p.x] = TileType.EMPTY;
      rotations[p.y][p.x] = 0;
    }
  }
  ensureSolidPerimeterWalls(tiles, voidMask, floorTiles, platformOverlays);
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
  const hasOverlays = Boolean(map.platformOverlays?.some((row) => row.some((cell) => cell !== null)));
  const platformOverlays = clonePlatformOverlayGrid(map);
  const isBlockedCell = (x: number, y: number) => map.tiles[y]?.[x] === TileType.WALL;

  if (hasOverlays) {
    let changed = false;
    const effectivePlatforms = buildEffectivePlatformGrid(floorTiles, platformOverlays);
    const platformUpdates = computeOrthoBoardReconnectUpdates(effectivePlatforms, map.voidMask, {
      floorRotations,
      isBlockedCell,
    });
    for (const u of platformUpdates) {
      if (platformOverlays[u.gy][u.gx] !== null) {
        if (isPreservableEdgeKey(platformOverlays[u.gy][u.gx])) continue;
        const canonical = canonicalizePlatformOverlayKey(u.key, u.rotation);
        if (canonical && platformOverlays[u.gy][u.gx] !== canonical) {
          platformOverlays[u.gy][u.gx] = canonical;
          changed = true;
        }
      } else if (isBridgeFloorKey(floorTiles[u.gy][u.gx])) {
        if (floorTiles[u.gy][u.gx] !== u.key || floorRotations[u.gy][u.gx] !== u.rotation) {
          floorTiles[u.gy][u.gx] = u.key;
          floorRotations[u.gy][u.gx] = u.rotation;
          changed = true;
        }
      }
    }

    const hasEdgeOverlays = platformOverlays.some((row) =>
      row.some((cell) => isPreservableEdgeKey(cell))
    );
    if (hasEdgeOverlays) {
      const effectiveEdges = buildEffectiveEdgeGrid(floorTiles, platformOverlays);
      const edgeUpdates = computeOrthoBoardReconnectUpdates(effectiveEdges, map.voidMask, {
        floorRotations,
        isBlockedCell,
      });
      for (const u of edgeUpdates) {
        if (isPreservableEdgeKey(platformOverlays[u.gy][u.gx])) {
          const canonical = canonicalizePlatformOverlayKey(u.key, u.rotation);
          if (canonical && platformOverlays[u.gy][u.gx] !== canonical) {
            platformOverlays[u.gy][u.gx] = canonical;
            changed = true;
          }
        } else if (isPreservableEdgeKey(floorTiles[u.gy][u.gx])) {
          if (floorTiles[u.gy][u.gx] !== u.key || floorRotations[u.gy][u.gx] !== u.rotation) {
            floorTiles[u.gy][u.gx] = u.key;
            floorRotations[u.gy][u.gx] = u.rotation;
            changed = true;
          }
        }
      }
    }

    const roadUpdates = computeOrthoBoardReconnectUpdates(floorTiles, map.voidMask, {
      floorRotations,
      platformOverlays,
      edgeStairs: map.edgeStairs,
      isBlockedCell,
    });
    for (const u of roadUpdates) {
      if (isBridgeFloorKey(floorTiles[u.gy][u.gx])) continue;
      if (isPreservableEdgeKey(floorTiles[u.gy][u.gx])) continue;
      if (floorTiles[u.gy][u.gx] === 'pathBlend_0' && u.key === 'pathBlend_0') continue;
      if (
        floorTiles[u.gy][u.gx] === 'pathBlend_7' &&
        u.key === 'pathBlend_7' &&
        floorRotations[u.gy][u.gx] % 2 === u.rotation % 2
      ) {
        continue;
      }
      if (floorTiles[u.gy][u.gx] !== u.key || floorRotations[u.gy][u.gx] !== u.rotation) {
        floorTiles[u.gy][u.gx] = u.key;
        floorRotations[u.gy][u.gx] = u.rotation;
        changed = true;
      }
    }
    if (!changed) return map;
    const compacted = compactPlatformOverlays(platformOverlays);
    const edgeStairs = sanitizeEdgeStairsGrid(
      map.edgeStairs,
      floorTiles,
      floorRotations,
      compacted
    );
    return {
      ...map,
      floorTiles,
      floorRotations,
      platformOverlays: compacted,
      ...(edgeStairs ? { edgeStairs } : { edgeStairs: undefined }),
    };
  }

  const updates = computeOrthoBoardReconnectUpdates(floorTiles, map.voidMask, {
    floorRotations,
    edgeStairs: map.edgeStairs,
    isBlockedCell,
  });

  let changed = false;
  for (const u of updates) {
    if (floorTiles[u.gy][u.gx] !== u.key || floorRotations[u.gy][u.gx] !== u.rotation) {
      floorTiles[u.gy][u.gx] = u.key;
      floorRotations[u.gy][u.gx] = u.rotation;
      changed = true;
    }
  }
  if (!changed) return map;
  const edgeStairs = sanitizeEdgeStairsGrid(
    map.edgeStairs,
    floorTiles,
    floorRotations,
    map.platformOverlays
  );
  return {
    ...map,
    floorTiles,
    floorRotations,
    ...(edgeStairs ? { edgeStairs } : { edgeStairs: undefined }),
  };
}

/**
 * Regenerates ONLY destructible blocks (`TileType.BLOCK`), leaving walls, floor sprites,
 * rails, void cutouts, and spawn safe zones untouched.
 */
export function generateRandomDestructibleBlocks(
  map: CustomMapData,
  seedInput?: string | number,
  style: MapGenerationStyle = 'mixed'
): CustomMapData {
  const width = map.width;
  const height = map.height;
  const voidMask = map.voidMask ? map.voidMask.map((row) => [...row]) : createEmptyVoidMask(width, height);
  const initialTiles = map.tiles.map((row) => [...row]);
  const rotations = map.rotations.map((row) => [...row]);

  ensureSolidPerimeterWalls(initialTiles, voidMask);

  const { spawnPoints, spawnSafeSet } = buildSpawnSafeSet(initialTiles, voidMask, map.customSpawns);
  const railCoords = new Set(map.rails.map((r) => `${r.gx},${r.gy}`));

  const tiles = generateStructuredBlocksGrid(
    initialTiles,
    voidMask,
    map.floorTiles,
    map.platformOverlays,
    spawnSafeSet,
    railCoords,
    seedInput
  );

  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      if (tiles[y][x] !== TileType.WALL) rotations[y][x] = 0;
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

  ensureSolidPerimeterWalls(tiles, voidMask, map.floorTiles, map.platformOverlays);

  const seed = hashSeed(seedInput);
  const wallThemes = cloneWallThemeGrid(map);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (tiles[y][x] === TileType.WALL) continue;
      if (tiles[y][x] === TileType.BLOCK && !isVoidCell(voidMask, x, y)) {
        if (style !== 'classic') {
          wallThemes[y][x] = resolveZoneWallThemeForCell(
            x,
            y,
            tiles,
            voidMask,
            map.floorTiles,
            map.platformOverlays,
            style,
            seed
          );
        } else if (!map.wallThemes) {
          wallThemes[y][x] = null;
        }
      } else {
        wallThemes[y][x] = null;
      }
    }
  }

  return {
    ...map,
    tiles,
    rotations,
    wallThemes: compactWallThemes(wallThemes),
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

export interface GenerateRandomWallsOptions {
  /** Desired architectural room count (`'auto'` scales cleanly with map area; `1` creates a single open hall). */
  rooms?: number | 'auto';
}

function resolveRoomGridCounts(
  width: number,
  height: number,
  requested: number | 'auto' | undefined
): { cols: number; rows: number } {
  const usableW = Math.max(1, width - 4);
  const usableH = Math.max(1, height - 4);
  const maxCols = Math.max(1, Math.floor(usableW / 8));
  const maxRows = Math.max(1, Math.floor(usableH / 8));

  let desired: number;
  if (requested === undefined || requested === 'auto') {
    const area = width * height;
    if (area < 480) return { cols: 1, rows: 1 };
    desired = Math.max(2, Math.min(12, Math.round(area / 360)));
  } else {
    desired = Math.max(1, Math.min(24, Math.floor(requested)));
  }
  if (desired <= 1 || (maxCols <= 1 && maxRows <= 1)) {
    return { cols: 1, rows: 1 };
  }

  let bestCols = 1;
  let bestRows = 1;
  let bestScore = Infinity;
  const targetRatio = width / Math.max(1, height);

  for (let c = 1; c <= maxCols; c += 1) {
    for (let r = 1; r <= maxRows; r += 1) {
      const total = c * r;
      if (total <= 1) continue;
      const roomDiff = Math.abs(total - desired);
      const cellRatio = (usableW / c) / Math.max(1, usableH / r);
      const ratioPenalty = Math.abs(Math.log(Math.max(0.25, cellRatio / Math.max(0.25, targetRatio)))) * 1.4;
      const score = roomDiff * 2.2 + ratioPenalty + (total > desired ? 0.35 : 0);
      if (score < bestScore) {
        bestScore = score;
        bestCols = c;
        bestRows = r;
      }
    }
  }
  return { cols: bestCols, rows: bestRows };
}

/**
 * Regenerates ONLY solid walls (`TileType.WALL`) using classic `(even, even)` pillars,
 * optional multi-room architectural dividers with wide doorways, and balanced acyclic pillar unions,
 * guaranteeing zero dead-ends (except unavoidable irregular void corners), zero 2x2 blobs, and biconnected flow.
 */
export function generateRandomWalls(
  map: CustomMapData,
  style: MapGenerationStyle = 'mixed',
  seedInput?: string | number,
  options?: GenerateRandomWallsOptions
): CustomMapData {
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

  ensureSolidPerimeterWalls(tiles, voidMask, map.floorTiles, map.platformOverlays);
  const { spawnPoints, spawnSafeSet } = buildSpawnSafeSet(tiles, voidMask, map.customSpawns);
  const wallSeed = hashSeed(seedInput);
  const rng = seedInput !== undefined ? createSeededRng(wallSeed ^ 0x9e3779b9) : Math.random;

  const isUnbridgedVoid = (x: number, y: number): boolean =>
    isVoidCell(voidMask, x, y) && !isCellVoidBridged(map, x, y);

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
      if (isCellVoidBridged(map, bx, by)) {
        reservedOpenKeys.add(`${bx},${by}`);
        reservedOpenKeys.add(`${bx + 1},${by}`);
        reservedOpenKeys.add(`${bx - 1},${by}`);
        reservedOpenKeys.add(`${bx},${by + 1}`);
        reservedOpenKeys.add(`${bx},${by - 1}`);
      }
    }
  }

  // Reserve open central courtyards/plazas scaled proportionally to arena dimensions
  const landmarkOpenPillars = hasVoidCutouts(voidMask)
    ? new Set<string>()
    : getLandmarkCourtyardPillars(width, height, style, wallSeed);
  for (const pKey of landmarkOpenPillars) {
    reservedOpenKeys.add(pKey);
  }

  // Compute multi-room divider coordinates (even coordinates for clean Bomberman alignment)
  const roomGrid = resolveRoomGridCounts(width, height, options?.rooms);
  const snapEvenInterior = (val: number, maxDim: number): number => {
    const clamped = Math.max(4, Math.min(maxDim - 5, Math.round(val)));
    return clamped % 2 === 0 ? clamped : clamped - 1;
  };

  const divXs: number[] = [];
  for (let c = 1; c < roomGrid.cols; c += 1) {
    const ex = snapEvenInterior((c / roomGrid.cols) * (width - 1), width);
    if (!divXs.includes(ex) && ex >= 4 && ex <= width - 5) divXs.push(ex);
  }
  const divYs: number[] = [];
  for (let r = 1; r < roomGrid.rows; r += 1) {
    const ey = snapEvenInterior((r / roomGrid.rows) * (height - 1), height);
    if (!divYs.includes(ey) && ey >= 4 && ey <= height - 5) divYs.push(ey);
  }

  // Carve wide doorways (>= 2 distinct openings per room edge) along room dividers
  const dividerBridgeKeys = new Set<string>();
  const xBands = [1, ...divXs, width - 2];
  const yBands = [1, ...divYs, height - 2];

  const markDoorwayEvenPillar = (px: number, py: number) => {
    reservedOpenKeys.add(`${px},${py}`);
    reservedOpenKeys.add(`${px + 1},${py}`);
    reservedOpenKeys.add(`${px - 1},${py}`);
    reservedOpenKeys.add(`${px},${py + 1}`);
    reservedOpenKeys.add(`${px},${py - 1}`);
  };

  for (const dx of divXs) {
    for (let bi = 0; bi < yBands.length - 1; bi += 1) {
      const yMin = yBands[bi] + 1;
      const yMax = yBands[bi + 1] - 1;
      const evenCandidates: number[] = [];
      for (let py = yMin + (yMin % 2); py <= yMax; py += 2) {
        if (py >= 2 && py <= height - 3 && !divYs.includes(py)) evenCandidates.push(py);
      }
      const doors = new Set<number>();
      if (evenCandidates.length > 0) {
        const idxA = Math.min(
          evenCandidates.length - 1,
          Math.max(0, Math.floor(evenCandidates.length * (0.28 + rng() * 0.14)))
        );
        const idxB = Math.min(
          evenCandidates.length - 1,
          Math.max(0, Math.floor(evenCandidates.length * (0.68 + rng() * 0.14)))
        );
        doors.add(evenCandidates[idxA]);
        if (evenCandidates.length >= 2) {
          doors.add(evenCandidates[idxB === idxA ? (idxA + 1) % evenCandidates.length : idxB]);
        }
        for (const doorY of doors) {
          markDoorwayEvenPillar(dx, doorY);
        }
      }
      for (let oy = Math.max(3, yMin); oy <= Math.min(height - 4, yMax); oy += 2) {
        if (reservedOpenKeys.has(`${dx},${oy}`)) continue;
        dividerBridgeKeys.add(`${dx},${oy}`);
      }
    }
  }

  for (const dy of divYs) {
    for (let bi = 0; bi < xBands.length - 1; bi += 1) {
      const xMin = xBands[bi] + 1;
      const xMax = xBands[bi + 1] - 1;
      const evenCandidates: number[] = [];
      for (let px = xMin + (xMin % 2); px <= xMax; px += 2) {
        if (px >= 2 && px <= width - 3 && !divXs.includes(px)) evenCandidates.push(px);
      }
      const doors = new Set<number>();
      if (evenCandidates.length > 0) {
        const idxA = Math.min(
          evenCandidates.length - 1,
          Math.max(0, Math.floor(evenCandidates.length * (0.28 + rng() * 0.14)))
        );
        const idxB = Math.min(
          evenCandidates.length - 1,
          Math.max(0, Math.floor(evenCandidates.length * (0.68 + rng() * 0.14)))
        );
        doors.add(evenCandidates[idxA]);
        if (evenCandidates.length >= 2) {
          doors.add(evenCandidates[idxB === idxA ? (idxA + 1) % evenCandidates.length : idxB]);
        }
        for (const doorX of doors) {
          markDoorwayEvenPillar(doorX, dy);
        }
      }
      for (let ox = Math.max(3, xMin); ox <= Math.min(width - 4, xMax); ox += 2) {
        if (reservedOpenKeys.has(`${ox},${dy}`)) continue;
        dividerBridgeKeys.add(`${ox},${dy}`);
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

  // 3. Add multi-room dividers + balanced acyclic wall unions between adjacent pillars,
  //    avoiding dead ends, 2x2 wall blobs, enclosed loops, and cut-vertices.
  const parent = new Map<string, string>();
  const compSize = new Map<string, number>();
  const BORDER_ROOT = '__BORDER__';
  parent.set(BORDER_ROOT, BORDER_ROOT);
  compSize.set(BORDER_ROOT, 1);

  for (const p of placedPillars) {
    if (tiles[p.y][p.x] !== TileType.WALL) continue;
    const k = `${p.x},${p.y}`;
    const touchesOuter =
      isBorderOrVoidWall(p.x - 1, p.y) ||
      isBorderOrVoidWall(p.x + 1, p.y) ||
      isBorderOrVoidWall(p.x, p.y - 1) ||
      isBorderOrVoidWall(p.x, p.y + 1);
    if (touchesOuter) {
      parent.set(k, BORDER_ROOT);
    } else {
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

  interface EditorBridgeCandidate {
    bx: number;
    by: number;
    ax: number;
    ay: number;
    cx: number;
    cy: number;
    horiz: boolean;
    isDivider: boolean;
  }

  const dividerCandidates: EditorBridgeCandidate[] = [];
  const regularCandidates: EditorBridgeCandidate[] = [];
  for (let y = 2; y < height - 2; y += 2) {
    for (let x = 2; x < width - 4; x += 2) {
      if (tiles[y][x] === TileType.WALL && tiles[y][x + 2] === TileType.WALL) {
        const isDiv = dividerBridgeKeys.has(`${x + 1},${y}`);
        const cand: EditorBridgeCandidate = {
          bx: x + 1,
          by: y,
          ax: x,
          ay: y,
          cx: x + 2,
          cy: y,
          horiz: true,
          isDivider: isDiv,
        };
        if (isDiv) dividerCandidates.push(cand);
        else regularCandidates.push(cand);
      }
    }
  }
  for (let y = 2; y < height - 4; y += 2) {
    for (let x = 2; x < width - 2; x += 2) {
      if (tiles[y][x] === TileType.WALL && tiles[y + 2][x] === TileType.WALL) {
        const isDiv = dividerBridgeKeys.has(`${x},${y + 1}`);
        const cand: EditorBridgeCandidate = {
          bx: x,
          by: y + 1,
          ax: x,
          ay: y,
          cx: x,
          cy: y + 2,
          horiz: false,
          isDivider: isDiv,
        };
        if (isDiv) dividerCandidates.push(cand);
        else regularCandidates.push(cand);
      }
    }
  }

  for (let i = regularCandidates.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = regularCandidates[i];
    regularCandidates[i] = regularCandidates[j];
    regularCandidates[j] = tmp;
  }

  const baseBiconnected = !hasWalkableArticulationPoint(tiles, startSpawn);
  const baseReachableCount = getReachableNonWallTiles(tiles, startSpawn).size;
  const pillarCount = parent.size - 1;
  const useLocalBiconnectCheck = width * height > 1600;
  const maxRegularSpan = Math.max(5, Math.min(9, Math.floor(Math.min(width, height) / 3)));
  const maxDividerSpan = Math.max(7, Math.min(13, Math.floor(Math.max(width, height) * 0.45)));
  const targetRegularUnions = Math.max(8, Math.round(pillarCount * (roomGrid.cols * roomGrid.rows > 1 ? 0.38 : 0.62)));
  const maxClusterPillars = Math.max(12, Math.round(pillarCount * (roomGrid.cols * roomGrid.rows > 1 ? 0.25 : 0.35)));

  // Balanced distribution across visual sectors/rooms
  const sectorCols = Math.max(2, roomGrid.cols);
  const sectorRows = Math.max(2, roomGrid.rows);
  const totalSectors = sectorCols * sectorRows;
  const maxPerSector = Math.max(6, Math.ceil((targetRegularUnions / totalSectors) * 1.45));
  const sectorCounts = new Int32Array(totalSectors);
  const acceptedBridges: Array<{ bx: number; by: number }> = [];

  const localNeighborsRemainConnected = (bx: number, by: number): boolean => {
    const walkStarts: Array<{ x: number; y: number }> = [];
    for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = bx + ox;
      const ny = by + oy;
      if (nx > 0 && ny > 0 && nx < width - 1 && ny < height - 1 && tiles[ny][nx] !== TileType.WALL) {
        walkStarts.push({ x: nx, y: ny });
      }
    }
    if (walkStarts.length <= 1) return true;
    const minX = Math.max(1, bx - 4);
    const maxX = Math.min(width - 2, bx + 4);
    const minY = Math.max(1, by - 4);
    const maxY = Math.min(height - 2, by + 4);
    const seen = new Set<string>();
    const q: Array<{ x: number; y: number }> = [walkStarts[0]];
    seen.add(`${walkStarts[0].x},${walkStarts[0].y}`);
    let reached = 1;
    const targetSet = new Set(walkStarts.map((p) => `${p.x},${p.y}`));
    while (q.length > 0 && reached < targetSet.size) {
      const cur = q.shift()!;
      for (const [ox, oy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = cur.x + ox;
        const ny = cur.y + oy;
        if (nx < minX || nx > maxX || ny < minY || ny > maxY) continue;
        if (tiles[ny][nx] === TileType.WALL) continue;
        const k = `${nx},${ny}`;
        if (seen.has(k)) continue;
        seen.add(k);
        if (targetSet.has(k)) reached += 1;
        q.push({ x: nx, y: ny });
      }
    }
    return reached === targetSet.size;
  };

  const tryPlaceBridge = (bridge: EditorBridgeCandidate): boolean => {
    const { bx, by, ax, ay, cx: px2, cy: py2, horiz, isDivider } = bridge;
    if (isBorderOrVoidWall(bx, by)) return false;
    if (reservedOpenKeys.has(`${bx},${by}`)) return false;
    if (tiles[by][bx] === TileType.WALL) return false;
    if (tiles[ay][ax] !== TileType.WALL || tiles[py2][px2] !== TileType.WALL) return false;

    const rootA = findRoot(`${ax},${ay}`);
    const rootB = findRoot(`${px2},${py2}`);
    if (rootA === rootB) return false; // Never close a wall loop that encloses a room

    const sizeA = compSize.get(rootA) ?? 1;
    const sizeB = compSize.get(rootB) ?? 1;
    if (!isDivider && sizeA + sizeB > maxClusterPillars) return false;

    const prevTile = tiles[by][bx];
    tiles[by][bx] = TileType.WALL;

    const maxSpan = isDivider ? maxDividerSpan : maxRegularSpan;
    if (
      getEditorWallAxisSpan(tiles, voidMask, bx, by, horiz ? 1 : 0, horiz ? 0 : 1) > maxSpan ||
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

    if (useLocalBiconnectCheck) {
      if (!localNeighborsRemainConnected(bx, by)) {
        tiles[by][bx] = prevTile;
        return false;
      }
    } else if (baseBiconnected) {
      if (hasWalkableArticulationPoint(tiles, startSpawn)) {
        tiles[by][bx] = prevTile;
        return false;
      }
    } else if (getReachableNonWallTiles(tiles, startSpawn).size < baseReachableCount) {
      tiles[by][bx] = prevTile;
      return false;
    }

    rotations[by][bx] = 0;
    const keptRoot = rootA === BORDER_ROOT ? BORDER_ROOT : rootA;
    const mergedRoot = keptRoot === rootA ? rootB : rootA;
    parent.set(mergedRoot, keptRoot);
    compSize.set(keptRoot, sizeA + sizeB);
    acceptedBridges.push({ bx, by });
    return true;
  };

  // Place room dividers first so room silhouettes read clearly
  for (const cand of dividerCandidates) {
    tryPlaceBridge(cand);
  }

  // Place balanced interior pillar clusters evenly across sectors/rooms
  let regularPlaced = 0;
  for (const cand of regularCandidates) {
    if (regularPlaced >= targetRegularUnions) break;
    const sc = Math.min(sectorCols - 1, Math.floor((cand.bx / width) * sectorCols));
    const sr = Math.min(sectorRows - 1, Math.floor((cand.by / height) * sectorRows));
    const sIdx = sr * sectorCols + sc;
    if (sectorCounts[sIdx] >= maxPerSector) continue;
    if (tryPlaceBridge(cand)) {
      regularPlaced += 1;
      sectorCounts[sIdx] += 1;
    }
  }

  // Final safety pass on large maps using fast local check: peel back any bridge that created a cut-vertex
  if (useLocalBiconnectCheck && baseBiconnected && hasWalkableArticulationPoint(tiles, startSpawn)) {
    for (let i = acceptedBridges.length - 1; i >= 0; i -= 1) {
      const b = acceptedBridges[i];
      tiles[b.by][b.bx] = TileType.EMPTY;
      if (!hasWalkableArticulationPoint(tiles, startSpawn)) break;
    }
  }

  ensureSolidPerimeterWalls(tiles, voidMask, map.floorTiles, map.platformOverlays);
  const rails = map.rails.filter((r) => tiles[r.gy]?.[r.gx] === TileType.EMPTY);

  const wallThemes = cloneWallThemeGrid(map);
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (tiles[y][x] === TileType.WALL && !isVoidCell(voidMask, x, y)) {
        if (style !== 'classic') {
          wallThemes[y][x] = resolveZoneWallThemeForCell(
            x,
            y,
            tiles,
            voidMask,
            map.floorTiles,
            map.platformOverlays,
            style,
            wallSeed
          );
        } else if (!map.wallThemes) {
          wallThemes[y][x] = null;
        }
      } else if (tiles[y][x] === TileType.EMPTY) {
        wallThemes[y][x] = null;
      }
    }
  }

  return {
    ...map,
    tiles,
    rotations,
    rails,
    wallThemes: compactWallThemes(wallThemes),
  };
}

/**
 * Regenerates ONLY the floor & connected path sprites (`floorTiles`, `floorRotations`),
 * matching current walls and void boundaries without modifying blocks or walls,
 * while preserving existing void bridges and snapping island paths onto them.
 */
export function generateRandomFloors(
  map: CustomMapData,
  seedInput?: string | number,
  style?: MapGenerationStyle
): CustomMapData {
  const voidMask = map.voidMask ? map.voidMask.map((row) => [...row]) : createEmptyVoidMask(map.width, map.height);
  const existingOverlays = clonePlatformOverlayGrid(map);

  // Keep uniform classic mode when a small numeric family index (0..3) is passed explicitly
  // without an explicit style, preserving backward-compatible single-family generation.
  const useClassicFamilySeed =
    style === undefined &&
    typeof seedInput === 'number' &&
    Number.isInteger(seedInput) &&
    seedInput >= 0 &&
    seedInput <= 3;

  const effectiveStyle: MapGenerationStyle =
    style ?? (useClassicFamilySeed ? 'classic' : 'mixed');

  let floorTiles: (AnyFloorTileKey | null)[][];
  let floorRotations: TileRotation[][];
  let platformOverlays: (OrthoTileKey | null)[][];
  let edgeStairs: (number | null)[][] | undefined;

  if (useClassicFamilySeed) {
    const families: OrthoAutotileFamily[] = ['dirt', 'cobble', 'paving', 'water'];
    const chosenFamily = families[seedInput] ?? 'dirt';
    const base = applyFloorStyleForGrid(map.tiles, voidMask, chosenFamily);
    floorTiles = base.floorTiles;
    floorRotations = base.floorRotations;
    platformOverlays = existingOverlays;
    edgeStairs = sanitizeEdgeStairsGrid(map.edgeStairs, floorTiles, floorRotations, platformOverlays);
  } else {
    const biome = generateBiomeFloorLayers(map.tiles, voidMask, effectiveStyle, seedInput);
    floorTiles = biome.floorTiles;
    floorRotations = biome.floorRotations;
    platformOverlays = biome.platformOverlays;
    edgeStairs = biome.edgeStairs;
  }

  let preservedVoidBridge = false;
  for (let y = 0; y < map.height; y++) {
    for (let x = 0; x < map.width; x++) {
      if (isVoidCell(voidMask, x, y) && isCellVoidBridged(map, x, y)) {
        floorTiles[y][x] = map.floorTiles[y]?.[x] ?? null;
        floorRotations[y][x] = map.floorRotations[y]?.[x] ?? 0;
        platformOverlays[y][x] = existingOverlays[y][x];
        preservedVoidBridge = true;
      }
    }
  }
  const compactedOverlays = compactPlatformOverlays(platformOverlays);
  const sanitizedStairs = sanitizeEdgeStairsGrid(edgeStairs, floorTiles, floorRotations, compactedOverlays);
  const updated: CustomMapData = {
    ...map,
    floorTiles,
    floorRotations,
    platformOverlays: compactedOverlays,
    ...(sanitizedStairs ? { edgeStairs: sanitizedStairs } : { edgeStairs: undefined }),
  };
  return preservedVoidBridge ? connectAllMapPaths(updated) : updated;
}

export interface RandomGenerationLayers {
  floors: boolean;
  walls: boolean;
  blocks: boolean;
  rails?: boolean;
  decorate?: boolean;
  shapeAndSize?: boolean;
  shapePreset?: MapShapePreset | 'auto';
  rooms?: number | 'auto';
  /** Generates isolated rooms suspended over void chasms connected by stone bridges or stairs. */
  connectedRooms?: boolean;
  /** Connector style when `connectedRooms` is active (`mixed`, `stone_bridge`, `stone_stairs`, `wood_stairs`). */
  connectorKind?: RoomConnectorKind;
  /** Spatial composition archetype when `connectedRooms` is active. */
  composition?: RoomCompositionArchetype;
}

/**
 * Regenerates any chosen combination of layers (`floors`, `walls`, `blocks`, `rails`, `decorate`,
 * `shapePreset`, `rooms`, `connectedRooms`, `connectorKind`, and optionally `shapeAndSize` to vary arena dimensions & silhouette):
 * - Unselected layers keep their existing tiles/floors intact.
 * - Generates coherent multi-zone districts with 47-tile autotile borders & stair connectors.
 * - When `connectedRooms` is active, carves separate rooms linked by stone bridges or stairs across void gaps.
 * - When `rails` is active, builds organic, large meandering minecart tracks with curves, forks & boost pads.
 */
export function generateRandomMapLayers(
  map: CustomMapData,
  layers: RandomGenerationLayers,
  seedInput?: string | number,
  style: MapGenerationStyle = 'mixed'
): CustomMapData {
  const hasExplicitShape = Boolean(layers.shapePreset && layers.shapePreset !== 'auto');
  if (
    !layers.floors &&
    !layers.walls &&
    !layers.blocks &&
    !layers.rails &&
    !layers.decorate &&
    !layers.shapeAndSize &&
    !layers.connectedRooms &&
    !hasExplicitShape
  ) {
    return map;
  }

  const effectiveSeed = seedInput ?? `${Date.now()}:${Math.floor(Math.random() * 1_000_000)}`;

  // Connected multi-room dungeon mode: distinct rooms linked via stone bridges or stairs over abyss void
  if (layers.connectedRooms) {
    const requestedRooms =
      typeof layers.rooms === 'number' && Number.isFinite(layers.rooms) && layers.rooms >= 2
        ? Math.min(12, Math.max(2, Math.round(layers.rooms)))
        : 4;
    const minW = requestedRooms >= 9 ? 35 : requestedRooms >= 6 ? 31 : 25;
    const minH = requestedRooms >= 9 ? 27 : requestedRooms >= 6 ? 25 : 21;
    const targetW = layers.shapeAndSize ? Math.max(minW, Math.min(41, 25 + (hashSeed(`${String(effectiveSeed)}|rw`) % 13))) : Math.max(minW, map.width);
    const targetH = layers.shapeAndSize ? Math.max(minH, Math.min(31, 21 + (hashSeed(`${String(effectiveSeed)}|rh`) % 9))) : Math.max(minH, map.height);

    const activeWallTheme: WallThemeId = map.wallTheme ?? 'stone';
    const layout = generateConnectedRoomsLayout({
      width: targetW,
      height: targetH,
      targetRooms: requestedRooms,
      connectorKind: layers.connectorKind ?? 'mixed',
      composition: layers.composition ?? 'auto',
      style,
      wallTheme: activeWallTheme,
      seed: effectiveSeed,
      includeBlocks: layers.blocks,
      addLoops: requestedRooms >= 4,
      allowBiomeHazards: true,
    });

    let roomMap: CustomMapData = {
      ...map,
      width: layout.width,
      height: layout.height,
      tiles: layout.tiles,
      rotations: layout.rotations,
      floorTiles: layout.floorTiles,
      floorRotations: layout.floorRotations,
      platformOverlays: compactPlatformOverlays(layout.platformOverlays),
      edgeStairs: undefined,
      voidMask: layout.voidMask,
      rails: [],
      customSpawns: layout.spawnPoints.length > 0 ? layout.spawnPoints : undefined,
      wallTheme: layout.wallTheme,
      wallThemes: undefined,
      props: undefined,
      conveyors: undefined,
      traps: undefined,
    };

    if (roomMap.includeStables !== false) {
      const roomBlockedCells: GridPoint[] = [];
      for (const room of layout.rooms) {
        for (const d of room.doorways) roomBlockedCells.push(d);
      }
      for (const corr of layout.corridors) {
        for (const c of corr.cells) roomBlockedCells.push(c);
      }
      roomMap = populateGeneratedMapStables(roomMap, `${String(effectiveSeed)}|stables`, roomBlockedCells);
    } else {
      roomMap = { ...roomMap, stables: undefined };
    }

    if (layers.decorate) {
      const blockedCells: GridPoint[] = [];
      for (const room of layout.rooms) {
        for (const d of room.doorways) blockedCells.push(d);
      }
      for (const corr of layout.corridors) {
        for (const c of corr.cells) blockedCells.push(c);
      }
      for (const sk of getAllStableReservedKeys(roomMap.stables ?? [])) {
        const [sx, sy] = sk.split(',').map(Number);
        if (Number.isFinite(sx) && Number.isFinite(sy)) blockedCells.push({ x: sx, y: sy });
      }
      roomMap = autoDecorateCustomMap(roomMap, hashSeed(`${String(effectiveSeed)}|deco`), {
        density: 'medium',
        layerScope: 'all',
        blockedCells,
      });
    }
    return roomMap;
  }
  let baseMap = map;

  if (layers.shapeAndSize) {
    const dimRng = hashSeed(`${String(effectiveSeed)}|dim`);
    const widthChoices = [23, 27, 31, 35, 41];
    const heightChoices = [19, 23, 27, 31];
    const targetW = widthChoices[dimRng % widthChoices.length] ?? map.width;
    const targetH = heightChoices[(dimRng >>> 4) % heightChoices.length] ?? map.height;
    const chosenShape =
      layers.shapePreset && layers.shapePreset !== 'auto'
        ? layers.shapePreset
        : (MAP_SHAPE_PRESETS[(dimRng >>> 8) % MAP_SHAPE_PRESETS.length]?.id ?? 'rect');
    baseMap = resizeCustomMap(baseMap, targetW, targetH);
    baseMap = applyMapShapePreset(baseMap, chosenShape);
  } else if (layers.shapePreset && layers.shapePreset !== 'auto') {
    baseMap = applyMapShapePreset(baseMap, layers.shapePreset);
  }

  const voidMask = baseMap.voidMask
    ? baseMap.voidMask.map((row) => [...row])
    : createEmptyVoidMask(baseMap.width, baseMap.height);

  let current: CustomMapData = {
    ...baseMap,
    tiles: baseMap.tiles.map((row) => [...row]),
    rotations: baseMap.rotations.map((row) => [...row]),
    floorTiles: baseMap.floorTiles.map((row) => [...row]),
    floorRotations: baseMap.floorRotations.map((row) => [...row]),
    platformOverlays: compactPlatformOverlays(clonePlatformOverlayGrid(baseMap)),
    voidMask,
    rails: layers.rails ? [] : baseMap.rails.map((r) => ({ ...r })),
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
    current = generateRandomWalls(current, style, seedInput, { rooms: layers.rooms ?? 'auto' });
  }

  // Generate floors BEFORE rails & blocks so tracks and blocks adapt directly to water/lava & terraces
  if (layers.floors) {
    current = generateRandomFloors(current, seedInput, style);
  } else if (layers.walls) {
    current = connectAllMapPaths(current);
  }

  if (layers.rails) {
    current = generateRandomRailNetwork(current, `${String(effectiveSeed)}|rails`);
  }

  if (layers.blocks) {
    current = generateRandomDestructibleBlocks(current, seedInput, style);
  }

  if (layers.walls && layers.floors) {
    const biomeWallMeta = generateBiomeWallThemes(
      current.tiles,
      current.voidMask,
      current.floorTiles,
      current.platformOverlays,
      style,
      seedInput
    );
    if (style === 'classic') {
      current = {
        ...current,
        wallTheme: biomeWallMeta.wallTheme,
        wallThemes: undefined,
      };
    } else if (biomeWallMeta.wallThemes) {
      const merged = biomeWallMeta.wallThemes.map((row, y) =>
        row.map((cellTheme, x) => {
          const t = current.tiles[y]?.[x];
          if (t === TileType.WALL) return cellTheme;
          if (t === TileType.BLOCK) {
            return layers.blocks ? cellTheme : (current.wallThemes?.[y]?.[x] ?? cellTheme);
          }
          return null;
        })
      );
      current = {
        ...current,
        wallTheme: biomeWallMeta.wallTheme,
        wallThemes: compactWallThemes(merged),
      };
    }
  }

  ensureSolidPerimeterWalls(current.tiles, current.voidMask, current.floorTiles, current.platformOverlays);
  const edgeStairs = layers.floors || layers.walls
    ? autoGenerateEdgeStairs(
        current.tiles,
        current.floorTiles,
        current.floorRotations,
        current.platformOverlays,
        current.voidMask,
        layers.floors ? current.edgeStairs : undefined
      )
    : sanitizeEdgeStairsGrid(
        current.edgeStairs,
        current.floorTiles,
        current.floorRotations,
        current.platformOverlays
      );

  const sanitizedRails = current.rails.filter((r) => {
    if (current.tiles[r.gy]?.[r.gx] === TileType.WALL) return false;
    if (isVoidCell(current.voidMask, r.gx, r.gy) && !isCellVoidBridged(current, r.gx, r.gy)) {
      return false;
    }
    return true;
  });

  current = {
    ...current,
    rails: sanitizedRails,
    ...(edgeStairs ? { edgeStairs } : { edgeStairs: undefined }),
  };
  if (layers.floors || layers.walls) {
    current = connectAllMapPaths(current);
  }

  const shouldRegenerateStables =
    layers.walls || layers.floors || layers.blocks || layers.rails || layers.shapeAndSize || hasExplicitShape;

  if (current.includeStables === false) {
    current = { ...current, stables: undefined };
  } else if (shouldRegenerateStables) {
    current = populateGeneratedMapStables(current, `${String(effectiveSeed)}|stables`, [], {
      allowBlocks: Boolean(layers.blocks),
      allowCarveWalls: Boolean(layers.walls && layers.blocks),
      applyPaths: Boolean(layers.floors),
    });
  } else if (current.stables && current.stables.length > 0) {
    const cleanedStables = sanitizeStables(
      current.stables,
      current.width,
      current.height,
      current.tiles,
      current.voidMask
    );
    current = { ...current, stables: cleanedStables };
  }

  if (layers.decorate) {
    const stableBlockedCells: GridPoint[] = [];
    for (const sk of getAllStableReservedKeys(current.stables ?? [])) {
      const [sx, sy] = sk.split(',').map(Number);
      if (Number.isFinite(sx) && Number.isFinite(sy)) stableBlockedCells.push({ x: sx, y: sy });
    }
    current = autoDecorateCustomMap(current, hashSeed(`${String(effectiveSeed)}|deco`), {
      blockedCells: stableBlockedCells.length > 0 ? stableBlockedCells : undefined,
    });
  } else if (current.props && current.props.length > 0) {
    const cleaned = sanitizeMapProps(
      current.props,
      current.width,
      current.height,
      current.tiles,
      current.voidMask
    );
    const stableReserved = getAllStableReservedKeys(current.stables ?? []);
    const filtered = cleaned?.filter((p) => !stableReserved.has(`${p.gx},${p.gy}`));
    current = {
      ...current,
      props: filtered && filtered.length > 0 ? filtered : undefined,
    };
  }

  return current;
}

function hasAdjacentVoidCell(
  voidMask: readonly (readonly boolean[])[],
  gx: number,
  gy: number
): boolean {
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      if (dx === 0 && dy === 0) continue;
      if (voidMask[gy + dy]?.[gx + dx]) return true;
    }
  }
  return false;
}

function populateGeneratedMapStables(
  map: CustomMapData,
  seed: string | number,
  extraBlockedCells: readonly GridPoint[] = [],
  opts: { allowBlocks?: boolean; allowCarveWalls?: boolean; applyPaths?: boolean } = {}
): CustomMapData {
  if (map.includeStables === false) {
    return { ...map, stables: undefined };
  }
  const { width, height } = map;
  if (width < 15 || height < 13) {
    return { ...map, stables: undefined };
  }

  const allowBlocks = opts.allowBlocks ?? true;
  const allowCarveWalls = opts.allowCarveWalls ?? true;
  const applyPaths = opts.applyPaths ?? true;

  const nextTiles = map.tiles.map((row) => [...row]);
  const nextWallThemes = map.wallThemes ? map.wallThemes.map((row) => [...row]) : null;
  const nextFloorTiles = map.floorTiles.map((row) => [...row]);
  const nextOverlays = clonePlatformOverlayGrid(map);
  const spawns = getMapSpawnPoints(nextTiles, map.voidMask, map.customSpawns);

  const clearCellToEmpty = (gx: number, gy: number) => {
    if (nextTiles[gy]?.[gx] === TileType.WALL || nextTiles[gy]?.[gx] === TileType.BLOCK) {
      nextTiles[gy][gx] = TileType.EMPTY;
      if (nextWallThemes?.[gy]) nextWallThemes[gy][gx] = null;
    }
  };

  const blockedCells: GridPoint[] = [...extraBlockedCells];
  for (const r of map.rails) blockedCells.push({ x: r.gx, y: r.gy });
  for (const c of map.conveyors ?? []) blockedCells.push({ x: c.gx, y: c.gy });
  for (const tr of map.traps ?? []) blockedCells.push({ x: tr.gx, y: tr.gy });
  for (const sp of map.stableProps ?? []) blockedCells.push({ x: sp.gx, y: sp.gy });

  const biome: WallThemeId = map.wallTheme ?? 'moss';
  const maxCount = width >= 24 && height >= 18 ? 2 : 1;

  let stables = generateStableEstablishments({
    width,
    height,
    tiles: nextTiles,
    voidMask: map.voidMask,
    floorTiles: nextFloorTiles,
    platformOverlays: nextOverlays,
    edgeStairs: map.edgeStairs,
    blockedCells,
    spawnPoints: spawns,
    seed,
    wallTheme: biome,
    wallThemes: nextWallThemes,
    floorThemes: map.floorThemes ?? null,
    maxCount,
    allowBlocks,
  });

  // Fallback for tight procedural wall layouts: carve interior WALL pillars (never borders, void-adjacent
  // perimeter walls, voids, hazards, rails, or spawns) in the single cleanest 7x6 / 6x5 alcove.
  if (stables.length === 0 && allowCarveWalls) {
    const blockedSet = new Set(blockedCells.map((p) => `${p.x},${p.y}`));
    const sizes: Array<{ w: number; h: number; size: 'large' | 'compact' }> = [
      { w: 7, h: 6, size: 'large' },
      { w: 6, h: 5, size: 'compact' },
    ];
    let best: { x: number; y: number; size: 'large' | 'compact'; score: number } | null = null;
    for (const s of sizes) {
      if (best) break;
      for (let cy = 2; cy <= height - s.h - 2; cy++) {
        for (let cx = 2; cx <= width - s.w - 2; cx++) {
          let invalid = false;
          let wallCount = 0;
          let edgeCount = 0;
          for (let ry = cy; ry < cy + s.h && !invalid; ry++) {
            for (let rx = cx; rx < cx + s.w; rx++) {
              if (map.voidMask[ry]?.[rx] || hasAdjacentVoidCell(map.voidMask, rx, ry)) {
                invalid = true;
                break;
              }
              if (blockedSet.has(`${rx},${ry}`)) {
                invalid = true;
                break;
              }
              const ok = nextOverlays[ry]?.[rx] ?? null;
              if (isHazardousFloorKey(nextFloorTiles[ry]?.[rx] ?? null, ok) || isRailedPlatformKey(ok)) {
                invalid = true;
                break;
              }
              if (spawns.some((sp) => Math.abs(sp.x - rx) + Math.abs(sp.y - ry) < 2)) {
                invalid = true;
                break;
              }
              if (nextTiles[ry]?.[rx] === TileType.WALL) wallCount += 1;
              if (isPreservableEdgeKey(ok)) edgeCount += 1;
            }
          }
          if (invalid) continue;
          // Ensure southern entrance row is non-void, not bordering void, and safe
          const apronY = cy + s.h;
          for (let rx = cx + 2; rx <= cx + s.w - 3; rx++) {
            const apronOk = nextOverlays[apronY]?.[rx] ?? null;
            if (
              map.voidMask[apronY]?.[rx] ||
              hasAdjacentVoidCell(map.voidMask, rx, apronY) ||
              blockedSet.has(`${rx},${apronY}`) ||
              isHazardousFloorKey(nextFloorTiles[apronY]?.[rx] ?? null, apronOk) ||
              isRailedPlatformKey(apronOk)
            ) {
              invalid = true;
              break;
            }
            if (isPreservableEdgeKey(apronOk)) edgeCount += 1;
          }
          if (invalid) continue;
          const score = edgeCount * 100 + wallCount;
          if (!best || score < best.score) {
            best = { x: cx, y: cy, size: s.size, score };
          }
        }
      }
    }
    if (best) {
      const bw = best.size === 'large' ? 7 : 6;
      const bh = best.size === 'large' ? 6 : 5;
      const localBiome = resolveStableLocalBiome(
        { x: best.x, y: best.y, width: bw, height: bh },
        nextWallThemes,
        map.floorThemes ?? null,
        biome
      );
      for (let ry = best.y; ry < best.y + bh; ry++) {
        for (let rx = best.x; rx < best.x + bw; rx++) {
          clearCellToEmpty(rx, ry);
        }
      }
      const apronY = best.y + bh;
      for (let rx = best.x + 2; rx <= best.x + bw - 3; rx++) {
        clearCellToEmpty(rx, apronY);
      }
      const roll = (hashSeed(`${String(seed)}|stableKind`) % 100) / 100;
      const isHarshBiome = localBiome === 'volcanic' || localBiome === 'obsidian' || localBiome === 'ice';
      const fallbackKind = roll < (isHarshBiome ? 0.75 : 0.5) ? 'abandoned_stable' : 'stable';
      const built = buildSingleStableEstablishment({
        kind: fallbackKind,
        x: best.x,
        y: best.y,
        size: best.size,
        biome: localBiome,
        width,
        height,
        tiles: nextTiles,
        voidMask: map.voidMask,
        floorTiles: nextFloorTiles,
        platformOverlays: nextOverlays,
        seed,
      });
      if (built && verifyStableAccessibility(built)) {
        stables = [built];
      }
    }
  }

  if (stables.length === 0) {
    return { ...map, stables: undefined };
  }

  // Clear destructible blocks inside generated stable footprints and immediate entrance aprons
  if (allowBlocks) {
    for (const est of stables) {
      for (let ry = est.y; ry < est.y + est.height; ry++) {
        for (let rx = est.x; rx < est.x + est.width; rx++) {
          if (nextTiles[ry]?.[rx] === TileType.BLOCK) {
            clearCellToEmpty(rx, ry);
          }
        }
      }
      for (const et of est.entranceTiles) {
        if (nextTiles[et.y + 1]?.[et.x] === TileType.BLOCK) {
          clearCellToEmpty(et.x, et.y + 1);
        }
      }
    }
  }

  if (applyPaths) {
    applyStableConnectorPathsToFloors({
      stables,
      floorTiles: nextFloorTiles,
      platformOverlays: nextOverlays,
      tiles: nextTiles,
      voidMask: map.voidMask,
    });
  }

  const nextOverlaysCompacted = compactPlatformOverlays(nextOverlays);
  const nextEdgeStairs = applyPaths
    ? autoGenerateEdgeStairs(
        nextTiles,
        nextFloorTiles,
        map.floorRotations,
        nextOverlaysCompacted,
        map.voidMask,
        sanitizeEdgeStairsGrid(map.edgeStairs, nextFloorTiles, map.floorRotations, nextOverlaysCompacted)
      )
    : map.edgeStairs;

  const reserved = getAllStableReservedKeys(stables);
  const nextProps = map.props?.filter((p) => !reserved.has(`${p.gx},${p.gy}`));

  const baseUpdated: CustomMapData = {
    ...map,
    tiles: nextTiles,
    ...(nextWallThemes ? { wallThemes: compactWallThemes(nextWallThemes) } : {}),
    floorTiles: nextFloorTiles,
    platformOverlays: nextOverlaysCompacted,
    ...(applyPaths ? { edgeStairs: nextEdgeStairs } : {}),
    props: nextProps && nextProps.length > 0 ? nextProps : undefined,
    stables,
  };
  return applyPaths ? connectAllMapPaths(baseUpdated) : baseUpdated;
}

export function generateRandomMapContent(
  map: CustomMapData,
  seedInput?: string | number,
  style: MapGenerationStyle = 'mixed'
): CustomMapData {
  return generateRandomMapLayers(map, { floors: true, walls: true, blocks: true }, seedInput, style);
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
  center?: GridPoint,
  isEdgeBlocked?: (ax: number, ay: number, bx: number, by: number, dirBit: number) => boolean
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
    const checkDir = (dx: number, dy: number, dir: Direction, bit: number) => {
      const nx = rail.gx + dx;
      const ny = rail.gy + dy;
      if (!byKey.has(`${nx},${ny}`)) return;
      if (isEdgeBlocked && isEdgeBlocked(rail.gx, rail.gy, nx, ny, bit)) return;
      dirs.push(dir);
    };
    checkDir(0, -1, 'up', ORTHO_DIR_N);
    checkDir(1, 0, 'right', ORTHO_DIR_E);
    checkDir(0, 1, 'down', ORTHO_DIR_S);
    checkDir(-1, 0, 'left', ORTHO_DIR_W);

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
 * varied dimensions, carved void silhouette, autotile floor layers, room connectors,
 * water/lava divider pockets, biome wall themes, and compatible minecart rails.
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
  const voidMask = generated.voidMask
    ? generated.voidMask.map((row) => [...row])
    : createEmptyVoidMask(width, height);

  const floorTiles: (AnyFloorTileKey | null)[][] = generated.floorTiles
    ? generated.floorTiles.map((row) => [...row])
    : Array.from({ length: height }, (_, gy) =>
        Array.from({ length: width }, (_, gx) => {
          const castleSurface = generated.castleLayout?.surfaceTiles[gy]?.[gx];
          if (castleSurface) {
            return mapArenaSurfaceToFloorTileKey(castleSurface, gx, gy);
          }
          return null;
        })
      );

  const floorRotations: TileRotation[][] = generated.floorRotations
    ? generated.floorRotations.map((row) => row.map((r) => ((r % 4 + 4) % 4) as TileRotation))
    : createEmptyRotationGrid(width, height);

  const platformOverlaysRaw: (OrthoTileKey | null)[][] = generated.platformOverlays
    ? generated.platformOverlays.map((row) => [...row])
    : createEmptyPlatformOverlayGrid(width, height);

  const rails: CustomRailTile[] = (generated.rails ?? [])
    .filter((r) => {
      if (
        r.gx <= 0 ||
        r.gy <= 0 ||
        r.gx >= width - 1 ||
        r.gy >= height - 1 ||
        isVoidCell(voidMask, r.gx, r.gy) ||
        tiles[r.gy]?.[r.gx] !== TileType.EMPTY
      ) {
        return false;
      }
      const fk = floorTiles[r.gy]?.[r.gx] ?? null;
      const ok = platformOverlaysRaw[r.gy]?.[r.gx] ?? null;
      return !(isLavaSurfaceKey(fk) && !isStoneBridgeOrStairKey(ok));
    })
    .map((r) => ({ ...r }));

  ensureWaterRailsHaveWalkablePlanks({
    rails,
    voidMask,
    floorTiles,
    platformOverlays: platformOverlaysRaw,
  });
  const platformOverlays = compactPlatformOverlays(platformOverlaysRaw);

  const wallThemes = generated.wallThemes
    ? compactWallThemes(generated.wallThemes.map((row) => [...row]))
    : undefined;

  const autoSpawns = getMapSpawnPoints(tiles, voidMask);
  const genSpawns = generated.spawnPoints;
  const customSpawns =
    genSpawns &&
    genSpawns.length === 4 &&
    genSpawns.some((sp, idx) => sp.x !== autoSpawns[idx]?.x || sp.y !== autoSpawns[idx]?.y)
      ? genSpawns.map((sp) => ({ x: sp.x, y: sp.y }))
      : undefined;

  clearSpawnAreas(tiles, rotations, voidMask, customSpawns, floorTiles, platformOverlays);
  ensureSolidPerimeterWalls(tiles, voidMask, floorTiles, platformOverlays);

  const edgeStairs = sanitizeEdgeStairsGrid(
    generated.edgeStairs,
    floorTiles,
    floorRotations,
    platformOverlays
  );

  const floorThemes = generated.floorThemes
    ? compactFloorThemes(generated.floorThemes.map((row) => [...row]))
    : undefined;
  const resolvedFloorTheme = generated.floorTheme ?? generated.wallTheme;

  return {
    version: 3,
    name: `Nivel ${level}`,
    width,
    height,
    tiles,
    rotations,
    floorTiles,
    floorRotations,
    ...(platformOverlays ? { platformOverlays } : {}),
    ...(edgeStairs ? { edgeStairs } : {}),
    voidMask,
    rails,
    ...(customSpawns ? { customSpawns } : {}),
    targetLevel: level,
    ...(generated.wallTheme ? { wallTheme: generated.wallTheme } : {}),
    ...(wallThemes ? { wallThemes } : {}),
    ...(resolvedFloorTheme ? { floorTheme: resolvedFloorTheme } : {}),
    ...(floorThemes ? { floorThemes } : {}),
    ...(generated.stables && generated.stables.length > 0 ? { stables: generated.stables } : {}),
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
  const platformOverlays = createEmptyPlatformOverlayGrid(width, height);
  const voidMask = createEmptyVoidMask(width, height);

  for (let y = 0; y < Math.min(value.height, height); y++) {
    for (let x = 0; x < Math.min(value.width, width); x++) {
      const wasVoid = isVoidCell(value.voidMask, x, y);
      const bridgeOnVoid = wasVoid && isCellVoidBridged(value, x, y);
      voidMask[y][x] = wasVoid;
      floorTiles[y][x] = !wasVoid || bridgeOnVoid ? (value.floorTiles?.[y]?.[x] ?? null) : null;
      floorRotations[y][x] = !wasVoid || bridgeOnVoid ? (value.floorRotations?.[y]?.[x] ?? 0) : 0;
      platformOverlays[y][x] =
        !wasVoid || bridgeOnVoid ? (value.platformOverlays?.[y]?.[x] ?? null) : null;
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
    clearSpawnAreas(tiles, rotations, voidMask, value.customSpawns, floorTiles, platformOverlays);
  }
  const spawnKeys = new Set(getMapSpawnSafeTiles(tiles, voidMask).map((p) => `${p.x},${p.y}`));
  const rails = value.rails
    .filter(
      (r) =>
        r.gx > 0 &&
        r.gy > 0 &&
        r.gx < width - 1 &&
        r.gy < height - 1 &&
        (!voidMask[r.gy]?.[r.gx] || isCellVoidBridged({ floorTiles, platformOverlays }, r.gx, r.gy)) &&
        tiles[r.gy]?.[r.gx] === TileType.EMPTY &&
        !spawnKeys.has(`${r.gx},${r.gy}`)
    )
    .map((r) => ({ ...r }));

  const wallThemes = createEmptyWallThemeGrid(width, height);
  for (let y = 0; y < Math.min(value.height, height); y++) {
    for (let x = 0; x < Math.min(value.width, width); x++) {
      wallThemes[y][x] = value.wallThemes?.[y]?.[x] ?? null;
    }
  }

  const compactedOverlays = compactPlatformOverlays(platformOverlays);
  const edgeStairsRaw: (number | null)[][] = Array.from({ length: height }, (_, y) =>
    Array.from({ length: width }, (_, x) =>
      !voidMask[y][x] ? (value.edgeStairs?.[y]?.[x] ?? null) : null
    )
  );
  const edgeStairs = sanitizeEdgeStairsGrid(
    edgeStairsRaw,
    floorTiles,
    floorRotations,
    compactedOverlays
  );

  const floorThemes = createEmptyFloorThemeGrid(width, height);
  for (let y = 0; y < Math.min(value.height, height); y++) {
    for (let x = 0; x < Math.min(value.width, width); x++) {
      floorThemes[y][x] = value.floorThemes?.[y]?.[x] ?? null;
    }
  }

  ensureSolidPerimeterWalls(tiles, voidMask, floorTiles, platformOverlays);
  const validCustomSpawns =
    value.customSpawns &&
    value.customSpawns.length === 4 &&
    value.customSpawns.every(
      (sp) =>
        sp.x > 0 &&
        sp.y > 0 &&
        sp.x < width - 1 &&
        sp.y < height - 1 &&
        !isVoidCell(voidMask, sp.x, sp.y) &&
        tiles[sp.y]?.[sp.x] === TileType.EMPTY
    )
      ? value.customSpawns
      : undefined;
  return {
    version: 3,
    name: value.name,
    width,
    height,
    tiles,
    rotations,
    floorTiles,
    floorRotations,
    platformOverlays: compactedOverlays,
    ...(edgeStairs ? { edgeStairs } : {}),
    voidMask,
    rails,
    customSpawns: validCustomSpawns,
    targetLevel: value.targetLevel ?? null,
    ...(value.wallTheme ? { wallTheme: value.wallTheme } : {}),
    wallThemes: compactWallThemes(wallThemes),
    ...(value.floorTheme ? { floorTheme: value.floorTheme } : {}),
    floorThemes: compactFloorThemes(floorThemes),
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
    platformOverlays?: unknown;
    edgeStairs?: unknown;
    voidMask?: unknown;
    rails?: unknown;
    targetLevel?: unknown;
    wallTheme?: unknown;
    wallThemes?: unknown;
    floorTheme?: unknown;
    floorThemes?: unknown;
    props?: unknown;
    defaultRules?: unknown;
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

  // Optional railing platform overlays (allows custom interior floors inside stone stairs & wooden bridges)
  const platformOverlays = createEmptyPlatformOverlayGrid(width, height);
  if (c.platformOverlays !== undefined) {
    if (!Array.isArray(c.platformOverlays) || c.platformOverlays.length !== height) return null;
    for (let y = 0; y < height; y++) {
      const row = c.platformOverlays[y];
      if (!Array.isArray(row) || row.length !== width) return null;
      for (let x = 0; x < width; x++) {
        const cell = row[x];
        if (cell === null || cell === undefined) {
          platformOverlays[y][x] = null;
        } else if (typeof cell === 'string' && cell.startsWith('pathCliff_')) {
          platformOverlays[y][x] = null;
        } else if (cell === 'pathBridge_6' || cell === 'pathBridge_7') {
          // Railing-free crossing planks must remain valid overlays above animated water.
          platformOverlays[y][x] = cell;
        } else if (isPreservableOverlayKey(cell)) {
          platformOverlays[y][x] = canonicalizePlatformOverlayKey(cell, 0);
        } else {
          return null;
        }
      }
    }
  }

  // Optional floor sprite layer (migrates cleanly as null for v1/v2; legacy pathCliff_* stripped to single-level)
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
        } else if (typeof cell === 'string' && cell.startsWith('pathCliff_')) {
          floorTiles[y][x] = null;
        } else if (isAnyFloorTileKey(cell)) {
          const voidBridged = isBridgeFloorKey(cell) || isBridgeFloorKey(platformOverlays[y][x]);
          floorTiles[y][x] = voidMask[y][x] && !voidBridged ? null : cell;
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
        const keepVoidBridge = voidMask[y][x] && isCellVoidBridged({ floorTiles, platformOverlays }, x, y);
        floorRotations[y][x] = voidMask[y][x] && !keepVoidBridge ? 0 : (rot as TileRotation);
      }
    }
  }

  // Unbridged abyss cells remain solid WALL; bridged void cells remain walkable unless BLOCK is placed on them.
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (!voidMask[y][x]) continue;
      if (isCellVoidBridged({ floorTiles, platformOverlays }, x, y)) {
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
    const isVoidBridgedCell = voidMask[gy]?.[gx] && isCellVoidBridged({ floorTiles, platformOverlays }, gx, gy);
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
  ensureWaterRailsHaveWalkablePlanks({
    rails,
    voidMask,
    floorTiles,
    platformOverlays,
  });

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

  let wallTheme: WallThemeId | undefined = undefined;
  if (c.wallTheme !== undefined) {
    if (isWallThemeId(c.wallTheme)) wallTheme = c.wallTheme;
    else return null;
  }

  let wallThemesGrid: (WallThemeId | null)[][] | undefined = undefined;
  if (c.wallThemes !== undefined) {
    if (!Array.isArray(c.wallThemes) || c.wallThemes.length !== height) return null;
    const parsedGrid = createEmptyWallThemeGrid(width, height);
    for (let y = 0; y < height; y++) {
      const row = c.wallThemes[y];
      if (!Array.isArray(row) || row.length !== width) return null;
      for (let x = 0; x < width; x++) {
        const cell = row[x];
        if (cell === null || cell === undefined) {
          parsedGrid[y][x] = null;
        } else if (isWallThemeId(cell)) {
          parsedGrid[y][x] = cell;
        } else {
          return null;
        }
      }
    }
    wallThemesGrid = compactWallThemes(parsedGrid);
  }

  let edgeStairs: (number | null)[][] | undefined = undefined;
  if (c.edgeStairs !== undefined) {
    if (!Array.isArray(c.edgeStairs) || c.edgeStairs.length !== height) return null;
    const rawEdgeStairs: (number | null)[][] = [];
    for (let y = 0; y < height; y++) {
      const row = c.edgeStairs[y];
      if (!Array.isArray(row) || row.length !== width) return null;
      const outRow: (number | null)[] = [];
      for (let x = 0; x < width; x++) {
        const cell = row[x];
        if (cell === null || cell === undefined || cell === 0) {
          outRow.push(null);
        } else if (typeof cell === 'number' && Number.isInteger(cell) && cell >= 0 && cell <= 15) {
          outRow.push(cell);
        } else {
          return null;
        }
      }
      rawEdgeStairs.push(outRow);
    }
    edgeStairs = sanitizeEdgeStairsGrid(
      rawEdgeStairs,
      floorTiles,
      floorRotations,
      compactPlatformOverlays(platformOverlays)
    );
  }

  let floorTheme: WallThemeId | undefined = undefined;
  if (c.floorTheme !== undefined) {
    if (isValidFloorBiomeId(c.floorTheme)) floorTheme = c.floorTheme;
    else return null;
  }

  let floorThemesGrid: (WallThemeId | null)[][] | undefined = undefined;
  if (c.floorThemes !== undefined) {
    if (!Array.isArray(c.floorThemes) || c.floorThemes.length !== height) return null;
    const parsedGrid = createEmptyFloorThemeGrid(width, height);
    for (let y = 0; y < height; y++) {
      const row = c.floorThemes[y];
      if (!Array.isArray(row) || row.length !== width) return null;
      for (let x = 0; x < width; x++) {
        const cell = row[x];
        if (cell === null || cell === undefined) {
          parsedGrid[y][x] = null;
        } else if (isValidFloorBiomeId(cell)) {
          parsedGrid[y][x] = cell;
        } else {
          return null;
        }
      }
    }
    floorThemesGrid = compactFloorThemes(parsedGrid);
  }

  const props = sanitizeMapProps((c as { props?: unknown }).props, width, height, tiles, voidMask);
  const stables = sanitizeStables((c as { stables?: unknown }).stables, width, height, tiles, voidMask);
  const stableProps = sanitizeStableProps(
    (c as { stableProps?: unknown }).stableProps,
    width,
    height,
    tiles,
    voidMask
  );
  const includeStables =
    (c as { includeStables?: unknown }).includeStables === false ? false : undefined;
  const rawConveyors = (c as { conveyors?: unknown }).conveyors;
  const conveyors: CustomConveyorTile[] = Array.isArray(rawConveyors)
    ? rawConveyors
        .filter((item): item is CustomConveyorTile => {
          if (!item || typeof item !== 'object') return false;
          const m = item as Record<string, unknown>;
          const gx = m.gx;
          const gy = m.gy;
          const dir = m.dir;
          return (
            typeof gx === 'number' &&
            typeof gy === 'number' &&
            Number.isInteger(gx) &&
            Number.isInteger(gy) &&
            gx > 0 &&
            gy > 0 &&
            gx < width - 1 &&
            gy < height - 1 &&
            (dir === 'up' || dir === 'down' || dir === 'left' || dir === 'right') &&
            tiles[gy]?.[gx] === TileType.EMPTY &&
            !voidMask[gy]?.[gx]
          );
        })
        .map((m) => ({
          gx: m.gx,
          gy: m.gy,
          dir: m.dir,
          ...(typeof m.speedPxPerSec === 'number' && Number.isFinite(m.speedPxPerSec)
            ? { speedPxPerSec: Math.max(60, Math.min(240, Math.round(m.speedPxPerSec))) }
            : {}),
        }))
    : [];
  const rawTraps = (c as { traps?: unknown }).traps;
  const traps: CustomTrapTile[] = Array.isArray(rawTraps)
    ? rawTraps
        .filter((item): item is CustomTrapTile => {
          if (!item || typeof item !== 'object') return false;
          const m = item as Record<string, unknown>;
          const gx = m.gx;
          const gy = m.gy;
          const kind = m.kind;
          return (
            typeof gx === 'number' &&
            typeof gy === 'number' &&
            Number.isInteger(gx) &&
            Number.isInteger(gy) &&
            gx > 0 &&
            gy > 0 &&
            gx < width - 1 &&
            gy < height - 1 &&
            isValidPressureTrapKind(kind) &&
            tiles[gy]?.[gx] === TileType.EMPTY &&
            !voidMask[gy]?.[gx]
          );
        })
        .map((m) => ({
          gx: m.gx,
          gy: m.gy,
          kind: m.kind,
          ...(m.dir === 'up' || m.dir === 'down' || m.dir === 'left' || m.dir === 'right'
            ? { dir: m.dir }
            : {}),
          ...(m.kind === 'spell_mage'
            ? {
                mageSpellKind: isValidMageSpellKind(m.mageSpellKind)
                  ? m.mageSpellKind
                  : resolveMageSpellKind(undefined),
              }
            : {}),
        }))
    : [];
  const defaultRules = normalizeMatchRuleset((c as { defaultRules?: unknown }).defaultRules);

  const name = typeof c.name === 'string' ? c.name.trim().slice(0, 32) : '';
  const compactedOverlays = compactPlatformOverlays(platformOverlays);
  return {
    version: 3,
    name: name || (targetLevel ? `Nivel ${targetLevel}` : 'Mi mapa'),
    width,
    height,
    tiles,
    rotations,
    floorTiles,
    floorRotations,
    ...(compactedOverlays ? { platformOverlays: compactedOverlays } : {}),
    ...(edgeStairs ? { edgeStairs } : {}),
    voidMask,
    rails,
    customSpawns,
    targetLevel,
    ...(wallTheme ? { wallTheme } : {}),
    ...(wallThemesGrid ? { wallThemes: wallThemesGrid } : {}),
    ...(floorTheme ? { floorTheme } : {}),
    ...(floorThemesGrid ? { floorThemes: floorThemesGrid } : {}),
    ...(props ? { props } : {}),
    ...(stables ? { stables } : {}),
    ...(stableProps ? { stableProps } : {}),
    ...(includeStables === false ? { includeStables: false } : {}),
    ...(conveyors.length > 0 ? { conveyors } : {}),
    ...(traps.length > 0 ? { traps } : {}),
    ...(defaultRules ? { defaultRules } : {}),
  };
}

export function isCustomMapPlayable(value: unknown): boolean {
  const map = normalizeCustomMapData(value);
  if (!map) return false;
  if (!map.customSpawns && !hasVoidCutouts(map.voidMask)) {
    return getSpawnSafeTiles(map.width, map.height).every(
      (p) =>
        map.tiles[p.y][p.x] === TileType.EMPTY &&
        !map.rails.some((r) => r.gx === p.x && r.gy === p.y) &&
        !isHazardousFloorKey(
          map.floorTiles?.[p.y]?.[p.x] ?? null,
          map.platformOverlays?.[p.y]?.[p.x] ?? null
        )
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
      !map.rails.some((r) => r.gx === p.x && r.gy === p.y) &&
      !isHazardousFloorKey(
        map.floorTiles?.[p.y]?.[p.x] ?? null,
        map.platformOverlays?.[p.y]?.[p.x] ?? null
      )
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

export interface MapEditorCellActionOptions {
  mode: ToolMode;
  editScope?: MapEditLayerScope;
  selectedTile?: TileType;
  selectedWallTheme?: WallThemeId;
  selectedRail?: EditorRailKind;
  selectedFloorKey?: AnyFloorTileKey;
  selectedFloorTheme?: WallThemeId;
  selectedPropKind?: MapPropKind;
  selectedPropBrushSize?: 1 | 3 | 5;
  selectedStableKind?: StableEstablishmentKind;
  selectedStablePropKind?: StablePropKind;
  selectedConveyorDir?: Direction;
  selectedConveyorSpeed?: number;
  selectedTrapKind?: PressureTrapKind;
  selectedMageSpellKind?: ActivePressureTrapKind;
  rotation?: TileRotation;
  autoConnectOrtho?: boolean;
  autoConnectRails?: boolean;
  preserveRailings?: boolean;
  isInitialClick?: boolean;
}

export function autoDecorateCustomMap(
  map: CustomMapData,
  seed?: number,
  options?: {
    density?: PropDensityLevel;
    layerScope?: AutoDecorateLayerScope;
    blockedCells?: readonly GridPoint[];
    includeTeamFlags?: boolean;
  }
): CustomMapData {
  const blockedCells: GridPoint[] = [...(options?.blockedCells ?? [])];
  if (map.conveyors) {
    for (const c of map.conveyors) blockedCells.push({ x: c.gx, y: c.gy });
  }
  if (map.traps) {
    for (const t of map.traps) blockedCells.push({ x: t.gx, y: t.gy });
  }
  const props = autoDecorateMap(map, seed, {
    density: options?.density,
    layerScope: options?.layerScope,
    existingProps: map.props,
    blockedCells,
    includeTeamFlags: options?.includeTeamFlags,
  });
  return {
    ...map,
    props: props.length > 0 ? props : undefined,
  };
}

export interface MapEditorCellActionResult {
  next: CustomMapData | null;
  notice?: string;
}

function applyPlatformAndRoadNeighborRefresh(
  floorTiles: (AnyFloorTileKey | null)[][],
  floorRotations: TileRotation[][],
  platformOverlays: (OrthoTileKey | null)[][],
  voidMask: boolean[][],
  isBlocked: (cx: number, cy: number) => boolean,
  cx: number,
  cy: number,
  edgeStairs?: (number | null)[][]
): boolean {
  let updated = false;
  const effectivePlatforms = buildEffectivePlatformGrid(floorTiles, platformOverlays);
  const platformUpdates = computeOrthoNeighborsRefresh(effectivePlatforms, cx, cy, voidMask, {
    floorRotations,
    edgeStairs,
    isBlockedCell: isBlocked,
  });
  for (const u of platformUpdates) {
    if (u.gx === cx && u.gy === cy) continue;
    if (platformOverlays[u.gy][u.gx] !== null) {
      const canonical = canonicalizePlatformOverlayKey(u.key, u.rotation);
      if (canonical && platformOverlays[u.gy][u.gx] !== canonical) {
        platformOverlays[u.gy][u.gx] = canonical;
        updated = true;
      }
    } else if (isBridgeFloorKey(floorTiles[u.gy][u.gx])) {
      if (floorTiles[u.gy][u.gx] !== u.key || floorRotations[u.gy][u.gx] !== u.rotation) {
        floorTiles[u.gy][u.gx] = u.key;
        floorRotations[u.gy][u.gx] = u.rotation;
        updated = true;
      }
    }
  }

  const roadUpdates = computeOrthoNeighborsRefresh(floorTiles, cx, cy, voidMask, {
    floorRotations,
    platformOverlays,
    edgeStairs,
    isBlockedCell: isBlocked,
  });
  for (const u of roadUpdates) {
    if (u.gx === cx && u.gy === cy) continue;
    if (isBridgeFloorKey(floorTiles[u.gy][u.gx])) continue;
    if (floorTiles[u.gy][u.gx] !== u.key || floorRotations[u.gy][u.gx] !== u.rotation) {
      floorTiles[u.gy][u.gx] = u.key;
      floorRotations[u.gy][u.gx] = u.rotation;
      updated = true;
    }
  }
  return updated;
}

function refreshRoadsAcrossEdgeBoundary(
  floorTiles: (AnyFloorTileKey | null)[][],
  floorRotations: TileRotation[][],
  platformOverlays: (OrthoTileKey | null)[][],
  voidMask: boolean[][],
  isBlocked: (cx: number, cy: number) => boolean,
  cx: number,
  cy: number,
  edgeStairs?: (number | null)[][]
): boolean {
  let updated = applyPlatformAndRoadNeighborRefresh(
    floorTiles,
    floorRotations,
    platformOverlays,
    voidMask,
    isBlocked,
    cx,
    cy,
    edgeStairs
  );
  const centerFloor = floorTiles[cy]?.[cx];
  const centerFam = getOrthoFamilyFromKey(centerFloor);
  if (centerFam && !isEdgeAutotileFamily(centerFam) && !isPlatformFamily(centerFam)) {
    const centerUpdates = computeOrthoAutotileUpdates(floorTiles, cx, cy, centerFam, voidMask, {
      floorRotations,
      platformOverlays,
      edgeStairs,
      isBlockedCell: isBlocked,
      preferredKey: centerFloor,
      preferredRotation: floorRotations[cy][cx],
    });
    for (const u of centerUpdates) {
      if (isBridgeFloorKey(floorTiles[u.gy][u.gx]) || isPreservableEdgeKey(floorTiles[u.gy][u.gx])) continue;
      if (floorTiles[u.gy][u.gx] !== u.key || floorRotations[u.gy][u.gx] !== u.rotation) {
        floorTiles[u.gy][u.gx] = u.key;
        floorRotations[u.gy][u.gx] = u.rotation;
        updated = true;
      }
    }
  }
  return updated;
}

export function applyMapEditorCellAction(
  current: CustomMapData,
  x: number,
  y: number,
  opts: MapEditorCellActionOptions
): MapEditorCellActionResult {
  if (x < 0 || y < 0 || x >= current.width || y >= current.height) {
    return { next: null };
  }

  const mode = opts.mode;
  const editScope: MapEditLayerScope = opts.editScope ?? 'all';
  const selectedTile = opts.selectedTile ?? TileType.BLOCK;
  const selectedWallTheme = opts.selectedWallTheme;
  const selectedRail = opts.selectedRail ?? 'straight';
  const selectedFloorKey: AnyFloorTileKey = opts.selectedFloorKey ?? 'pathDirt_0';
  const rotation: TileRotation = opts.rotation ?? 0;
  const autoConnectOrtho = opts.autoConnectOrtho ?? true;
  const autoConnectRails = opts.autoConnectRails ?? true;
  const preserveRailings = opts.preserveRailings ?? true;
  const isInitialClick = opts.isInitialClick ?? false;

  if (editScope === 'floor') {
    if (
      mode !== 'floor' &&
      mode !== 'eraseFloor' &&
      mode !== 'floorTheme' &&
      mode !== 'eraseFloorTheme' &&
      mode !== 'rotate' &&
      mode !== 'edgeStair'
    ) {
      return {
        next: null,
        notice: 'Modo Solo Suelo: las paredes y bloques destruibles están protegidos.',
      };
    }
  } else if (editScope === 'wall') {
    if (mode !== 'paint' && mode !== 'rotate') {
      return {
        next: null,
        notice: 'Modo Solo Paredes: el suelo y los bloques destruibles están protegidos.',
      };
    }
    if (mode === 'paint' && selectedTile === TileType.BLOCK) {
      return {
        next: null,
        notice: 'Modo Solo Paredes: cambiá a Solo Bloques para modificar bloques destruibles.',
      };
    }
    if (mode === 'rotate' && current.tiles[y][x] !== TileType.WALL) {
      return {
        next: null,
        notice: 'Modo Solo Paredes: solo podés rotar paredes sólidas.',
      };
    }
  } else if (editScope === 'block') {
    if (mode !== 'paint' && mode !== 'rotate') {
      return {
        next: null,
        notice: 'Modo Solo Bloques: el suelo y las paredes sólidas están protegidos.',
      };
    }
    if (mode === 'paint' && selectedTile === TileType.WALL) {
      return {
        next: null,
        notice: 'Modo Solo Bloques: cambiá a Solo Paredes para modificar muros sólidos.',
      };
    }
    if (mode === 'rotate' && current.tiles[y][x] !== TileType.BLOCK) {
      return {
        next: null,
        notice: 'Modo Solo Bloques: solo podés rotar bloques destruibles.',
      };
    }
  }

  const usesCutouts = hasVoidCutouts(current.voidMask);
  const cellIsVoid = isVoidCell(current.voidMask, x, y);
  const protectedSpawn =
    usesCutouts || Boolean(current.customSpawns)
      ? isMapSpawnSafeTile(x, y, current.tiles, current.voidMask, current.customSpawns)
      : isSpawnSafeTile(x, y, current.width, current.height);
  const existingRail = current.rails.find((r) => r.gx === x && r.gy === y);
  const isBlockedWall = (cx: number, cy: number) => current.tiles[cy]?.[cx] === TileType.WALL;

  if (mode === 'prop') {
    const kind = opts.selectedPropKind;
    if (!kind || !isMapPropKind(kind)) return { next: null };
    const def = MAP_PROPS_CATALOG[kind];
    const brushSize: 1 | 3 | 5 = opts.selectedPropBrushSize ?? 1;
    const radius = Math.floor(brushSize / 2);

    const canPlacePropAt = (cx: number, cy: number): boolean => {
      if (cx < 0 || cy < 0 || cx >= current.width || cy >= current.height) return false;
      if (current.voidMask[cy]?.[cx]) return false;
      const t = current.tiles[cy]?.[cx];
      if (def.wallMountable) {
        return t === TileType.WALL || t === TileType.EMPTY;
      }
      if (cx <= 0 || cy <= 0 || cx >= current.width - 1 || cy >= current.height - 1) return false;
      if (t !== TileType.EMPTY) return false;
      const fk = current.floorTiles[cy]?.[cx] ?? null;
      const ok = current.platformOverlays?.[cy]?.[cx] ?? null;
      if (isHazardousFloorKey(fk, ok)) {
        return Boolean(def.waterAllowed && isWaterSurfaceKey(fk) && !ok);
      }
      return true;
    };

    if (brushSize === 1) {
      if (!canPlacePropAt(x, y)) {
        return {
          next: null,
          notice: def.wallMountable
            ? 'Este adorno va sobre muros o casillas vacías (no en abismo).'
            : def.waterAllowed
              ? 'Este adorno va sobre agua o casillas transitables vacías.'
              : 'Las decoraciones solo van en casillas transitables vacías.',
        };
      }
      const prevProps = current.props ?? [];
      const existing = prevProps.find((p) => p.gx === x && p.gy === y);
      if (existing && existing.kind === kind) return { next: null };
      if (!existing && prevProps.length >= MAX_MAP_PROPS) {
        return { next: null, notice: `Límite máximo alcanzado (${MAX_MAP_PROPS} decoraciones).` };
      }
      const nextProps: MapProp[] = [
        ...prevProps.filter((p) => !(p.gx === x && p.gy === y)),
        { gx: x, gy: y, kind, variant: (x * 7 + y * 13) % 4 },
      ];
      return { next: { ...current, props: nextProps } };
    }

    // Scatter brush (3x3 or 5x5)
    const prevProps = current.props ?? [];
    const byKey = new Map<string, MapProp>();
    for (const p of prevProps) byKey.set(`${p.gx},${p.gy}`, p);
    const keepChance = brushSize === 3 ? 0.55 : 0.36;
    let changed = 0;

    for (let dy = -radius; dy <= radius; dy++) {
      for (let dx = -radius; dx <= radius; dx++) {
        const cx = x + dx;
        const cy = y + dy;
        if (!canPlacePropAt(cx, cy)) continue;
        // Skip spawn tiles when scattering non-wall props
        if (!def.wallMountable && isMapSpawnSafeTile(cx, cy, current.tiles, current.voidMask, current.customSpawns)) {
          continue;
        }
        const isCenter = dx === 0 && dy === 0;
        const h = (((cx * 374761393 + cy * 668265263 + kind.length * 1442695041) >>> 0) % 1000) / 1000;
        if (!isCenter && h > keepChance) continue;
        const key = `${cx},${cy}`;
        const existing = byKey.get(key);
        if (existing && existing.kind === kind) continue;
        if (!existing && byKey.size >= MAX_MAP_PROPS) break;
        byKey.set(key, { gx: cx, gy: cy, kind, variant: (cx * 7 + cy * 13) % 4 });
        changed += 1;
      }
    }

    if (changed === 0) return { next: null };
    return { next: { ...current, props: Array.from(byKey.values()) } };
  }

  if (mode === 'eraseProp') {
    const prevProps = current.props ?? [];
    const nextProps = prevProps.filter((p) => !(p.gx === x && p.gy === y));
    if (nextProps.length === prevProps.length) return { next: null };
    return { next: { ...current, props: nextProps.length > 0 ? nextProps : undefined } };
  }

  if (mode === 'stable') {
    if (current.includeStables === false) {
      return {
        next: null,
        notice: 'Activa "Incluir en mapa" en la sección Establos para colocar establos.',
      };
    }
    const stableKind: StableEstablishmentKind = opts.selectedStableKind ?? 'stable';
    const trySizes: Array<'large' | 'compact'> = ['large', 'compact'];
    const prevStables = current.stables ?? [];
    const biome: WallThemeId = current.wallTheme ?? 'moss';
    let built: StableEstablishment | null = null;
    for (const sz of trySizes) {
      const w = sz === 'compact' ? 6 : 7;
      const h = sz === 'compact' ? 5 : 6;
      const ox = Math.max(1, Math.min(current.width - w - 1, x - Math.floor(w / 2)));
      const oy = Math.max(1, Math.min(current.height - h - 1, y - Math.floor(h / 2)));
      if (ox <= 0 || oy <= 0 || ox + w >= current.width || oy + h >= current.height) continue;
      let blocked = false;
      for (let ry = oy; ry < oy + h && !blocked; ry++) {
        for (let rx = ox; rx < ox + w; rx++) {
          if (current.tiles[ry]?.[rx] === TileType.WALL || current.voidMask[ry]?.[rx]) {
            blocked = true;
            break;
          }
        }
      }
      if (blocked) continue;
      const overlapsStable = prevStables.some(
        (s) => ox < s.x + s.width && ox + w > s.x && oy < s.y + s.height && oy + h > s.y
      );
      if (overlapsStable) continue;
      const localBiome = resolveStableLocalBiome(
        { x: ox, y: oy, width: w, height: h },
        current.wallThemes ?? null,
        current.floorThemes ?? null,
        biome
      );
      built = buildSingleStableEstablishment({
        kind: stableKind,
        x: ox,
        y: oy,
        size: sz,
        biome: localBiome,
        width: current.width,
        height: current.height,
        tiles: current.tiles,
        voidMask: current.voidMask,
        floorTiles: current.floorTiles,
        platformOverlays: current.platformOverlays,
      });
      if (built) break;
    }
    if (!built) {
      return {
        next: null,
        notice: 'No hay espacio libre (min. 6x5 sin muros, vacío ni otro establo) para colocar el establo.',
      };
    }
    const nextTiles = current.tiles.map((row) => [...row]);
    const nextFloorTiles = current.floorTiles.map((row) => [...row]);
    const nextOverlays = clonePlatformOverlayGrid(current);
    for (let ry = built.y; ry < built.y + built.height; ry++) {
      for (let rx = built.x; rx < built.x + built.width; rx++) {
        if (nextTiles[ry]?.[rx] === TileType.BLOCK) nextTiles[ry][rx] = TileType.EMPTY;
      }
    }
    applyStableConnectorPathsToFloors({
      stables: [built],
      floorTiles: nextFloorTiles,
      platformOverlays: nextOverlays,
      tiles: nextTiles,
      voidMask: current.voidMask,
    });
    const nextEdgeStairs = sanitizeEdgeStairsGrid(
      current.edgeStairs,
      nextFloorTiles,
      current.floorRotations,
      nextOverlays
    );
    const reserved = new Set(built.reservedKeys);
    const nextProps = (current.props ?? []).filter((p) => !reserved.has(`${p.gx},${p.gy}`));
    return {
      next: {
        ...current,
        tiles: nextTiles,
        floorTiles: nextFloorTiles,
        platformOverlays: compactPlatformOverlays(nextOverlays),
        edgeStairs: nextEdgeStairs,
        props: nextProps.length > 0 ? nextProps : undefined,
        stables: [...prevStables, built],
      },
      notice:
        stableKind === 'stable'
          ? `Establo (${built.width}x${built.height}) colocado con monturas.`
          : `Establo abandonado (${built.width}x${built.height}) colocado.`,
    };
  }

  if (mode === 'eraseStable') {
    const prevStables = current.stables ?? [];
    const nextStables = prevStables.filter(
      (s) => !(x >= s.x && x < s.x + s.width && y >= s.y && y < s.y + s.height)
    );
    if (nextStables.length === prevStables.length) return { next: null };
    return {
      next: {
        ...current,
        stables: nextStables.length > 0 ? nextStables : undefined,
      },
      notice: 'Establo eliminado.',
    };
  }

  if (mode === 'stableProp') {
    if (current.includeStables === false) {
      return {
        next: null,
        notice: 'Activa "Incluir en mapa" en la sección Establos para colocar componentes.',
      };
    }
    const propKind: StablePropKind =
      opts.selectedStablePropKind && opts.selectedStablePropKind in STABLE_PROP_DEFS
        ? opts.selectedStablePropKind
        : 'fence_h';
    const def = STABLE_PROP_DEFS[propKind];
    if (cellIsVoid) {
      return { next: null, notice: 'No se pueden colocar piezas de establo sobre el vacío.' };
    }
    if (x <= 0 || y <= 0 || x >= current.width - 1 || y >= current.height - 1) {
      return { next: null, notice: 'No se pueden colocar piezas de establo en el borde exterior.' };
    }
    if (current.tiles[y]?.[x] === TileType.WALL || current.tiles[y]?.[x] === TileType.BLOCK) {
      return { next: null, notice: 'Coloca esta pieza sobre una casilla transitable vacía.' };
    }
    const prev = current.stableProps ?? [];
    const existing = prev.find(
      (p) => p.gx === x && p.gy === y && STABLE_PROP_DEFS[p.kind].layer === def.layer
    );
    if (existing && existing.kind === propKind) {
      return { next: null };
    }
    const rawNext: StablePropPlacement[] = [
      ...prev.filter((p) => !(p.gx === x && p.gy === y && STABLE_PROP_DEFS[p.kind].layer === def.layer)),
      { gx: x, gy: y, kind: propKind },
    ];
    const nextStableProps = autoOrientStableFences(rawNext, current.tiles);
    return {
      next: {
        ...current,
        stableProps: nextStableProps,
      },
    };
  }

  if (mode === 'eraseStableProp') {
    const prev = current.stableProps ?? [];
    const remaining = prev.filter((p) => !(p.gx === x && p.gy === y));
    if (remaining.length === prev.length) return { next: null };
    const nextStableProps = remaining.length > 0 ? autoOrientStableFences(remaining, current.tiles) : [];
    return {
      next: {
        ...current,
        stableProps: nextStableProps.length > 0 ? nextStableProps : undefined,
      },
      notice: 'Pieza de establo eliminada.',
    };
  }

  if (mode === 'conveyor') {
    if (x <= 0 || y <= 0 || x >= current.width - 1 || y >= current.height - 1) {
      return { next: null, notice: 'No se pueden colocar cintas en el borde exterior.' };
    }
    if (cellIsVoid || current.tiles[y][x] !== TileType.EMPTY) {
      return { next: null, notice: 'Las cintas solo van en casillas transitables vacías.' };
    }
    const dir: Direction =
      opts.selectedConveyorDir ?? (rotation === 0 ? 'up' : rotation === 1 ? 'right' : rotation === 2 ? 'down' : 'left');
    const speedPxPerSec =
      typeof opts.selectedConveyorSpeed === 'number' && Number.isFinite(opts.selectedConveyorSpeed)
        ? Math.max(60, Math.min(240, Math.round(opts.selectedConveyorSpeed)))
        : 112;
    const prevBelts = current.conveyors ?? [];
    const existing = prevBelts.find((b) => b.gx === x && b.gy === y);
    if (existing && existing.dir === dir && (existing.speedPxPerSec ?? 112) === speedPxPerSec) {
      return { next: null };
    }
    const nextBelts: CustomConveyorTile[] = [
      ...prevBelts.filter((b) => !(b.gx === x && b.gy === y)),
      { gx: x, gy: y, dir, speedPxPerSec },
    ];
    const nextTraps = (current.traps ?? []).filter((t) => !(t.gx === x && t.gy === y));
    return {
      next: {
        ...current,
        conveyors: nextBelts,
        traps: nextTraps.length > 0 ? nextTraps : undefined,
      },
    };
  }

  if (mode === 'trap') {
    if (x <= 0 || y <= 0 || x >= current.width - 1 || y >= current.height - 1) {
      return { next: null, notice: 'No se pueden colocar trampas o placas en el borde exterior.' };
    }
    if (cellIsVoid || current.tiles[y][x] !== TileType.EMPTY) {
      return { next: null, notice: 'Las placas y trampas solo van en casillas vacías.' };
    }
    const kind: PressureTrapKind = opts.selectedTrapKind ?? 'boost';
    const dir: Direction | undefined =
      kind === 'push_plate' || kind === 'turret'
        ? opts.selectedConveyorDir ?? (rotation === 0 ? 'up' : rotation === 1 ? 'right' : rotation === 2 ? 'down' : 'left')
        : undefined;
    const mageSpellKind: ActivePressureTrapKind | undefined =
      kind === 'spell_mage' ? resolveMageSpellKind(opts.selectedMageSpellKind) : undefined;
    const prevTraps = current.traps ?? [];
    const existing = prevTraps.find((t) => t.gx === x && t.gy === y);
    if (
      existing &&
      existing.kind === kind &&
      existing.dir === dir &&
      (existing.mageSpellKind ?? undefined) === mageSpellKind
    ) {
      return { next: null };
    }
    const nextTrap: CustomTrapTile = {
      gx: x,
      gy: y,
      kind,
      ...(dir ? { dir } : {}),
      ...(mageSpellKind ? { mageSpellKind } : {}),
    };
    const nextTraps: CustomTrapTile[] = [
      ...prevTraps.filter((t) => !(t.gx === x && t.gy === y)),
      nextTrap,
    ];
    const nextBelts = (current.conveyors ?? []).filter((b) => !(b.gx === x && b.gy === y));
    return {
      next: {
        ...current,
        traps: nextTraps,
        conveyors: nextBelts.length > 0 ? nextBelts : undefined,
      },
    };
  }

  if (mode === 'eraseMechanic') {
    const prevBelts = current.conveyors ?? [];
    const prevTraps = current.traps ?? [];
    const nextBelts = prevBelts.filter((b) => !(b.gx === x && b.gy === y));
    const nextTraps = prevTraps.filter((t) => !(t.gx === x && t.gy === y));
    if (nextBelts.length === prevBelts.length && nextTraps.length === prevTraps.length) {
      return { next: null };
    }
    return {
      next: {
        ...current,
        conveyors: nextBelts.length > 0 ? nextBelts : undefined,
        traps: nextTraps.length > 0 ? nextTraps : undefined,
      },
    };
  }

  if (mode === 'floorTheme') {
    const theme = opts.selectedFloorTheme ?? current.floorTheme ?? current.wallTheme ?? 'stone';
    const next = paintFloorThemeCell(current, x, y, theme);
    return { next: next === current ? null : next };
  }

  if (mode === 'eraseFloorTheme') {
    const next = paintFloorThemeCell(current, x, y, null);
    return { next: next === current ? null : next };
  }

  if (mode === 'void') {
    if (cellIsVoid) return { next: null };
    const voidMask = current.voidMask.map((row, ry) => (ry === y ? [...row] : row));
    const tiles = current.tiles.map((row, ry) => (ry === y ? [...row] : row));
    const rotations = current.rotations.map((row, ry) => (ry === y ? [...row] : row));
    const floorTiles = current.floorTiles.map((row) => [...row]);
    const floorRotations = current.floorRotations.map((row) => [...row]);
    const platformOverlays = clonePlatformOverlayGrid(current);
    const wallThemes = cloneWallThemeGrid(current);
    const floorThemes = cloneFloorThemeGrid(current);
    voidMask[y][x] = true;
    tiles[y][x] = TileType.WALL;
    rotations[y][x] = 0;
    floorTiles[y][x] = null;
    floorRotations[y][x] = 0;
    platformOverlays[y][x] = null;
    wallThemes[y][x] = null;
    floorThemes[y][x] = null;
    const rails = current.rails.filter((r) => r.gx !== x || r.gy !== y);
    if (autoConnectOrtho) {
      applyPlatformAndRoadNeighborRefresh(
        floorTiles,
        floorRotations,
        platformOverlays,
        voidMask,
        (cx, cy) => tiles[cy]?.[cx] === TileType.WALL,
        x,
        y
      );
    }
    return {
      next: {
        ...current,
        voidMask,
        tiles,
        rotations,
        floorTiles,
        floorRotations,
        platformOverlays: compactPlatformOverlays(platformOverlays),
        wallThemes: compactWallThemes(wallThemes),
        floorThemes: compactFloorThemes(floorThemes),
        rails,
      },
    };
  }

  if (mode === 'restoreVoid') {
    if (!cellIsVoid) return { next: null };
    const voidMask = current.voidMask.map((row, ry) => (ry === y ? [...row] : row));
    const tiles = current.tiles.map((row, ry) => (ry === y ? [...row] : row));
    const rotations = current.rotations.map((row, ry) => (ry === y ? [...row] : row));
    const border = x === 0 || y === 0 || x === current.width - 1 || y === current.height - 1;
    voidMask[y][x] = false;
    tiles[y][x] = border ? TileType.WALL : TileType.EMPTY;
    rotations[y][x] = 0;
    if (autoConnectOrtho) {
      const floorTiles = current.floorTiles.map((row) => [...row]);
      const floorRotations = current.floorRotations.map((row) => [...row]);
      const platformOverlays = clonePlatformOverlayGrid(current);
      if (
        applyPlatformAndRoadNeighborRefresh(
          floorTiles,
          floorRotations,
          platformOverlays,
          voidMask,
          (cx, cy) => tiles[cy]?.[cx] === TileType.WALL,
          x,
          y
        )
      ) {
        return {
          next: {
            ...current,
            voidMask,
            tiles,
            rotations,
            floorTiles,
            floorRotations,
            platformOverlays: compactPlatformOverlays(platformOverlays),
          },
        };
      }
    }
    return { next: { ...current, voidMask, tiles, rotations } };
  }

  const existingOverlay = current.platformOverlays?.[y]?.[x] ?? null;
  const existingFloor = current.floorTiles[y]?.[x] ?? null;
  const activeRailingKey: OrthoTileKey | null =
    existingOverlay ??
    (isPreservableOverlayKey(existingFloor)
      ? canonicalizePlatformOverlayKey(existingFloor, current.floorRotations[y]?.[x] ?? 0)
      : null);

  const cellHasBridgeOnVoid = cellIsVoid && isCellVoidBridged(current, x, y);
  const canCustomizeBridgedVoidFloor =
    mode === 'floor' &&
    cellHasBridgeOnVoid &&
    preserveRailings &&
    activeRailingKey !== null &&
    isRailedPlatformKey(activeRailingKey);
  const canPlaceBridgeOnVoid = mode === 'floor' && isBridgeFloorKey(selectedFloorKey);
  const canEditBridgeOnVoid =
    cellHasBridgeOnVoid &&
    (mode === 'eraseFloor' || mode === 'rotate' || mode === 'rail' || mode === 'eraseRail');

  if (cellIsVoid && !canPlaceBridgeOnVoid && !canCustomizeBridgedVoidFloor && !canEditBridgeOnVoid) {
    return {
      next: null,
      notice:
        'Usá RESTAURAR para recuperar esta casilla recortada o elegí un puente para cruzar el vacío.',
    };
  }

  if (mode === 'edgeStair') {
    if (isRailedPlatformKey(activeRailingKey)) {
      return {
        next: null,
        notice: 'Las barandas se abren solas al conectar otra pieza de madera o puente.',
      };
    }
    const closedMask = getEdgeClosedMask(
      existingFloor,
      current.floorRotations[y]?.[x] ?? 0,
      existingOverlay
    );
    if (closedMask === 0) {
      return {
        next: null,
        notice: 'Colocá primero un borde de terreno para añadir una escalera de cruce.',
      };
    }
    // rotation 0=N (bit 1), 1=E (bit 2), 2=S (bit 4), 3=W (bit 8)
    const preferredBit = 1 << (rotation & 3);
    const targetBit =
      (closedMask & preferredBit) !== 0
        ? preferredBit
        : ([1, 2, 4, 8].find((bit) => (closedMask & bit) !== 0) ?? 0);
    if (!targetBit) {
      return { next: null };
    }
    const nextEdgeStairs: (number | null)[][] = Array.from({ length: current.height }, (_, ry) =>
      Array.from({ length: current.width }, (_, rx) => current.edgeStairs?.[ry]?.[rx] ?? null)
    );
    const prevMask = (nextEdgeStairs[y][x] ?? 0) & closedMask;
    const toggledMask = prevMask ^ targetBit;
    nextEdgeStairs[y][x] = toggledMask > 0 ? toggledMask : null;
    const sanitized = sanitizeEdgeStairsGrid(
      nextEdgeStairs,
      current.floorTiles,
      current.floorRotations,
      current.platformOverlays
    );
    const sideLabel =
      targetBit === 1 ? 'Norte' : targetBit === 2 ? 'Este' : targetBit === 4 ? 'Sur' : 'Oeste';
    const added = (toggledMask & targetBit) !== 0;
    const floorTiles = current.floorTiles.map((row) => [...row]);
    const floorRotations = current.floorRotations.map((row) => [...row]);
    const platformOverlays = clonePlatformOverlayGrid(current);
    refreshRoadsAcrossEdgeBoundary(
      floorTiles,
      floorRotations,
      platformOverlays,
      current.voidMask,
      isBlockedWall,
      x,
      y,
      sanitized
    );

    return {
      next: {
        ...current,
        floorTiles,
        floorRotations,
        edgeStairs: sanitized,
      },
      notice: added
        ? `Escalera de cruce añadida en borde ${sideLabel}.`
        : `Escalera de cruce quitada del borde ${sideLabel}.`,
    };
  }

  if (mode === 'floor') {
    const targetRawFamily = getOrthoFamilyFromKey(selectedFloorKey);
    const targetFamily = autoConnectOrtho ? targetRawFamily : null;
    const paintingPlatform = isPlatformFamily(targetRawFamily);
    const paintingEdgeOrBorder = isPreservableOverlayKey(selectedFloorKey) && !isRailedPlatformKey(selectedFloorKey);
    const placingBridgeOnVoid =
      cellIsVoid && (isBridgeFloorKey(selectedFloorKey) || (preserveRailings && isRailedPlatformKey(activeRailingKey)));
    const isBlockedForFloor = placingBridgeOnVoid
      ? (cx: number, cy: number) => (cx === x && cy === y ? false : current.tiles[cy]?.[cx] === TileType.WALL)
      : isBlockedWall;

    // Enforce bridge material rule: wood burns on lava (both directions checked cleanly).
    if (paintingPlatform) {
      const check = canPlaceBridgeOverSurface(selectedFloorKey, existingFloor);
      if (!check.allowed) {
        return { next: null, notice: check.reason ?? WOOD_ON_LAVA_BRIDGE_NOTICE };
      }
      // Preserve animated water/lava river tile underneath when placing a valid bridge/stair overlay
      if (
        existingOverlay === null &&
        (isWaterSurfaceKey(existingFloor) || isLavaSurfaceKey(existingFloor)) &&
        !cellIsVoid
      ) {
        const floorTiles = current.floorTiles.map((row) => [...row]);
        const floorRotations = current.floorRotations.map((row) => [...row]);
        const platformOverlays = clonePlatformOverlayGrid(current);
        let chosenOverlay: OrthoTileKey = selectedFloorKey as OrthoTileKey;
        if (targetFamily) {
          const eff = buildEffectivePlatformGrid(floorTiles, platformOverlays);
          const isExplicitShape = !isOrthoStraightKey(selectedFloorKey);
          const updates = computeOrthoAutotileUpdates(
            eff,
            x,
            y,
            targetFamily,
            current.voidMask,
            {
              floorRotations,
              isBlockedCell: isBlockedForFloor,
              preferredKey: selectedFloorKey,
              preferredRotation: rotation,
              forceExactPiece: isExplicitShape,
            }
          );
          for (const u of updates) {
            if (u.gx === x && u.gy === y) {
              chosenOverlay = u.key;
              floorRotations[y][x] = u.rotation;
            } else if (
              platformOverlays[u.gy]?.[u.gx] &&
              getOrthoFamilyFromKey(platformOverlays[u.gy][u.gx]) === targetFamily
            ) {
              platformOverlays[u.gy][u.gx] = u.key;
            }
          }
        }
        platformOverlays[y][x] = chosenOverlay;
        return {
          next: {
            ...current,
            floorTiles,
            floorRotations,
            platformOverlays: compactPlatformOverlays(platformOverlays),
          },
        };
      }
    } else if (
      isLavaSurfaceKey(selectedFloorKey) &&
      (isWoodBridgeOrStairKey(activeRailingKey) || isWoodBridgeOrStairKey(existingOverlay) || isWoodBridgeOrStairKey(existingFloor))
    ) {
      return { next: null, notice: WOOD_ON_LAVA_BRIDGE_NOTICE };
    }

    // Case A: Painting a non-platform floor inside an existing railed structure or terrain border
    if (!paintingPlatform && !paintingEdgeOrBorder && preserveRailings && activeRailingKey !== null) {
      const floorTiles = current.floorTiles.map((row) => [...row]);
      const floorRotations = current.floorRotations.map((row) => [...row]);
      const platformOverlays = clonePlatformOverlayGrid(current);
      const overlayAddedOrChanged = platformOverlays[y][x] !== activeRailingKey;
      platformOverlays[y][x] = activeRailingKey;

      let floorChanged = false;
      if (targetFamily) {
        const isExplicitShape = !isOrthoStraightKey(selectedFloorKey);
        let updates = computeOrthoAutotileUpdates(
          current.floorTiles,
          x,
          y,
          targetFamily,
          current.voidMask,
          {
            floorRotations: current.floorRotations,
            platformOverlays,
            edgeStairs: current.edgeStairs,
            isBlockedCell: isBlockedForFloor,
            preferredKey: selectedFloorKey,
            preferredRotation: rotation,
            forceExactPiece: isExplicitShape,
          }
        );

        const isApplicableUpdate = (u: (typeof updates)[number]) =>
          (u.gx === x && u.gy === y) || !isBridgeFloorKey(current.floorTiles[u.gy]?.[u.gx]);
        const hasDiff = (cand: typeof updates) =>
          cand.some(
            (u) =>
              isApplicableUpdate(u) &&
              (floorTiles[u.gy][u.gx] !== u.key || floorRotations[u.gy][u.gx] !== u.rotation)
          );

        if (
          !hasDiff(updates) &&
          !isExplicitShape &&
          isInitialClick &&
          areOrthoFamiliesCompatible(getOrthoFamilyFromKey(existingFloor), targetFamily) &&
          (existingFloor !== selectedFloorKey || current.floorRotations[y][x] !== rotation)
        ) {
          updates = computeOrthoAutotileUpdates(
            current.floorTiles,
            x,
            y,
            targetFamily,
            current.voidMask,
            {
              floorRotations: current.floorRotations,
              platformOverlays,
              edgeStairs: current.edgeStairs,
              isBlockedCell: isBlockedForFloor,
              preferredKey: selectedFloorKey,
              preferredRotation: rotation,
              forceExactPiece: true,
            }
          );
        }

        for (const u of updates) {
          if (!isApplicableUpdate(u)) continue;
          if (floorTiles[u.gy][u.gx] !== u.key || floorRotations[u.gy][u.gx] !== u.rotation) {
            floorTiles[u.gy][u.gx] = u.key;
            floorRotations[u.gy][u.gx] = u.rotation;
            floorChanged = true;
          }
        }
      } else {
        if (floorTiles[y][x] !== selectedFloorKey || floorRotations[y][x] !== rotation) {
          floorTiles[y][x] = selectedFloorKey;
          floorRotations[y][x] = rotation;
          floorChanged = true;
        }
        if (autoConnectOrtho) {
          const roadUpdates = computeOrthoNeighborsRefresh(
            floorTiles,
            x,
            y,
            current.voidMask,
            { floorRotations, platformOverlays, edgeStairs: current.edgeStairs, isBlockedCell: isBlockedForFloor }
          );
          for (const u of roadUpdates) {
            if (isBridgeFloorKey(floorTiles[u.gy][u.gx])) continue;
            if (floorTiles[u.gy][u.gx] !== u.key || floorRotations[u.gy][u.gx] !== u.rotation) {
              floorTiles[u.gy][u.gx] = u.key;
              floorRotations[u.gy][u.gx] = u.rotation;
              floorChanged = true;
            }
          }
        }
      }

      const reopenedVoid = placingBridgeOnVoid && current.tiles[y][x] === TileType.WALL;
      if (!overlayAddedOrChanged && !floorChanged && !reopenedVoid) return { next: null };

      if (reopenedVoid) {
        const tiles = current.tiles.map((row, ry) => (ry === y ? [...row] : row));
        const rotations = current.rotations.map((row, ry) => (ry === y ? [...row] : row));
        tiles[y][x] = TileType.EMPTY;
        rotations[y][x] = 0;
        return {
          next: {
            ...current,
            tiles,
            rotations,
            floorTiles,
            floorRotations,
            platformOverlays: compactPlatformOverlays(platformOverlays),
          },
        };
      }

      return {
        next: {
          ...current,
          floorTiles,
          floorRotations,
          platformOverlays: compactPlatformOverlays(platformOverlays),
        },
      };
    }

    const isCustomNonRoadFloor = (key: string | null | undefined): boolean => {
      if (!key || isPreservableOverlayKey(key) || isPavingFloorKey(key)) return false;
      const fam = getOrthoFamilyFromKey(key);
      return fam !== 'dirt' && fam !== 'cobble' && fam !== 'blend';
    };
    const buildEffectivePavingGrid = (
      tilesGrid: readonly (readonly (string | null)[])[],
      overlaysGrid: readonly (readonly (OrthoTileKey | null)[])[]
    ): (string | null)[][] =>
      tilesGrid.map((row, ry) =>
        row.map((cell, rx) => {
          const ov = overlaysGrid[ry]?.[rx];
          return isPavingFloorKey(ov) ? ov! : cell;
        })
      );

    // Case B0: Painting Patio piedra (`pathPaving_*`) onto a custom non-road base floor preserves the floor underneath
    if (
      preserveRailings &&
      isPavingFloorKey(selectedFloorKey) &&
      existingOverlay === null &&
      isCustomNonRoadFloor(existingFloor)
    ) {
      const floorTiles = current.floorTiles.map((row) => [...row]);
      const floorRotations = current.floorRotations.map((row) => [...row]);
      const platformOverlays = clonePlatformOverlayGrid(current);
      let changed = false;

      if (targetFamily === 'paving') {
        const effectiveGrid = buildEffectivePavingGrid(floorTiles, platformOverlays);
        const isExplicitShape = !isOrthoStraightKey(selectedFloorKey);
        const updates = computeOrthoAutotileUpdates(
          effectiveGrid,
          x,
          y,
          targetFamily,
          current.voidMask,
          {
            floorRotations,
            platformOverlays,
            isBlockedCell: isBlockedForFloor,
            preferredKey: selectedFloorKey,
            preferredRotation: rotation,
            forceExactPiece: isExplicitShape,
          }
        );
        for (const u of updates) {
          if (u.gx === x && u.gy === y) {
            const canonical = canonicalizePlatformOverlayKey(u.key, u.rotation);
            if (canonical && platformOverlays[y][x] !== canonical) {
              platformOverlays[y][x] = canonical;
              changed = true;
            }
          } else if (
            isPavingFloorKey(platformOverlays[u.gy][u.gx]) ||
            (isPavingFloorKey(u.key) && isCustomNonRoadFloor(floorTiles[u.gy][u.gx]))
          ) {
            const canonical = canonicalizePlatformOverlayKey(u.key, u.rotation);
            if (canonical && platformOverlays[u.gy][u.gx] !== canonical) {
              platformOverlays[u.gy][u.gx] = canonical;
              changed = true;
            }
          } else if (floorTiles[u.gy][u.gx] !== u.key || floorRotations[u.gy][u.gx] !== u.rotation) {
            floorTiles[u.gy][u.gx] = u.key;
            floorRotations[u.gy][u.gx] = u.rotation;
            changed = true;
          }
        }
      } else {
        const canonical = canonicalizePlatformOverlayKey(selectedFloorKey, rotation);
        if (canonical && platformOverlays[y][x] !== canonical) {
          platformOverlays[y][x] = canonical;
          changed = true;
        }
      }

      if (!changed) return { next: null };
      return {
        next: {
          ...current,
          floorTiles,
          floorRotations,
          platformOverlays: compactPlatformOverlays(platformOverlays),
        },
      };
    }

    // Case B1: Painting Bordes terreno (`pathEdge_0..5`, `pathEdge_8`) onto any existing floor sprite
    // preserves the floor underneath and auto-connects with all neighboring borders across both layers.
    if (
      preserveRailings &&
      isPreservableEdgeKey(selectedFloorKey) &&
      existingOverlay === null &&
      existingFloor !== null &&
      !isPreservableEdgeKey(existingFloor)
    ) {
      const floorTiles = current.floorTiles.map((row) => [...row]);
      const floorRotations = current.floorRotations.map((row) => [...row]);
      const platformOverlays = clonePlatformOverlayGrid(current);
      let changed = false;

      if (targetFamily && isEdgeAutotileFamily(targetFamily)) {
        const effectiveGrid = buildEffectiveEdgeGrid(floorTiles, platformOverlays);
        const updates = computeOrthoAutotileUpdates(
          effectiveGrid,
          x,
          y,
          targetFamily,
          current.voidMask,
          {
            floorRotations,
            platformOverlays,
            edgeStairs: current.edgeStairs,
            isBlockedCell: isBlockedForFloor,
            preferredKey: selectedFloorKey,
            preferredRotation: rotation,
            forceExactPiece: false,
          }
        );
        for (const u of updates) {
          if (u.gx === x && u.gy === y) {
            const canonical = canonicalizePlatformOverlayKey(u.key, u.rotation);
            if (canonical && platformOverlays[y][x] !== canonical) {
              platformOverlays[y][x] = canonical;
              changed = true;
            }
          } else if (isPreservableEdgeKey(platformOverlays[u.gy][u.gx])) {
            const canonical = canonicalizePlatformOverlayKey(u.key, u.rotation);
            if (canonical && platformOverlays[u.gy][u.gx] !== canonical) {
              platformOverlays[u.gy][u.gx] = canonical;
              changed = true;
            }
          } else if (
            isPreservableEdgeKey(floorTiles[u.gy][u.gx]) &&
            (floorTiles[u.gy][u.gx] !== u.key || floorRotations[u.gy][u.gx] !== u.rotation)
          ) {
            floorTiles[u.gy][u.gx] = u.key;
            floorRotations[u.gy][u.gx] = u.rotation;
            changed = true;
          }
        }
      } else {
        const canonical = canonicalizePlatformOverlayKey(selectedFloorKey, rotation);
        if (canonical && platformOverlays[y][x] !== canonical) {
          platformOverlays[y][x] = canonical;
          changed = true;
        }
      }

      if (
        refreshRoadsAcrossEdgeBoundary(
          floorTiles,
          floorRotations,
          platformOverlays,
          current.voidMask,
          isBlockedForFloor,
          x,
          y,
          current.edgeStairs
        )
      ) {
        changed = true;
      }

      if (!changed) return { next: null };
      return {
        next: {
          ...current,
          floorTiles,
          floorRotations,
          platformOverlays: compactPlatformOverlays(platformOverlays),
        },
      };
    }

    // Case B: Painting a platform (bridge <-> stairs <-> woodStairs) or terrain border/paving onto an already-customized cell
    if ((paintingPlatform || paintingEdgeOrBorder) && preserveRailings && existingOverlay !== null) {
      const overlayFamily = getOrthoFamilyFromKey(existingOverlay);
      const swapOrDragPreserve =
        (paintingEdgeOrBorder ? existingOverlay !== selectedFloorKey : targetRawFamily !== overlayFamily) ||
        !isInitialClick;
      if (swapOrDragPreserve && targetRawFamily) {
        const floorTiles = current.floorTiles.map((row) => [...row]);
        const floorRotations = current.floorRotations.map((row) => [...row]);
        const platformOverlays = clonePlatformOverlayGrid(current);
        let changed = false;

        if (targetFamily) {
          const isEdgeTarget = isEdgeAutotileFamily(targetFamily);
          const effectiveGrid = isEdgeTarget
            ? buildEffectiveEdgeGrid(floorTiles, platformOverlays)
            : buildEffectivePlatformGrid(floorTiles, platformOverlays);
          const isExplicitShape = !isOrthoStraightKey(selectedFloorKey);
          const updates = computeOrthoAutotileUpdates(
            effectiveGrid,
            x,
            y,
            targetFamily,
            current.voidMask,
            {
              floorRotations,
              platformOverlays,
              edgeStairs: current.edgeStairs,
              isBlockedCell: isBlockedForFloor,
              preferredKey: selectedFloorKey,
              preferredRotation: rotation,
              forceExactPiece: isExplicitShape,
            }
          );
          for (const u of updates) {
            if (u.gx === x && u.gy === y) {
              const canonical = canonicalizePlatformOverlayKey(u.key, u.rotation);
              if (canonical && platformOverlays[y][x] !== canonical) {
                platformOverlays[y][x] = canonical;
                changed = true;
              }
            } else if (platformOverlays[u.gy][u.gx] !== null) {
              const canonical = canonicalizePlatformOverlayKey(u.key, u.rotation);
              if (canonical && platformOverlays[u.gy][u.gx] !== canonical) {
                platformOverlays[u.gy][u.gx] = canonical;
                changed = true;
              }
            } else if (floorTiles[u.gy][u.gx] !== u.key || floorRotations[u.gy][u.gx] !== u.rotation) {
              floorTiles[u.gy][u.gx] = u.key;
              floorRotations[u.gy][u.gx] = u.rotation;
              changed = true;
            }
          }
          if (
            isEdgeTarget &&
            refreshRoadsAcrossEdgeBoundary(
              floorTiles,
              floorRotations,
              platformOverlays,
              current.voidMask,
              isBlockedForFloor,
              x,
              y,
              current.edgeStairs
            )
          ) {
            changed = true;
          }
        } else {
          const canonical = canonicalizePlatformOverlayKey(selectedFloorKey, rotation);
          if (canonical && platformOverlays[y][x] !== canonical) {
            platformOverlays[y][x] = canonical;
            changed = true;
          }
        }

        if (!changed) return { next: null };
        return {
          next: {
            ...current,
            floorTiles,
            floorRotations,
            platformOverlays: compactPlatformOverlays(platformOverlays),
          },
        };
      }
      // Same platform family + single click on customized cell -> fall through to reset overlay back to plain platform!
    }

    // Case C: Standard painting (normal floors, non-customized platforms, single-click reset, or preserveRailings=false)
    const platformOverlaysBase = clonePlatformOverlayGrid(current);
    const clearedExistingOverlay = platformOverlaysBase[y][x] !== null;
    platformOverlaysBase[y][x] = null;

    if (targetFamily) {
      const isPlatformTarget = isPlatformFamily(targetFamily);
      const isPavingTarget = targetFamily === 'paving';
      const isEdgeTarget = isEdgeAutotileFamily(targetFamily);
      const sourceGrid = isPlatformTarget
        ? buildEffectivePlatformGrid(current.floorTiles, platformOverlaysBase)
        : isEdgeTarget
          ? buildEffectiveEdgeGrid(current.floorTiles, platformOverlaysBase)
          : isPavingTarget
            ? buildEffectivePavingGrid(current.floorTiles, platformOverlaysBase)
            : current.floorTiles;
      const isExplicitShape = !isOrthoStraightKey(selectedFloorKey);
      let updates = computeOrthoAutotileUpdates(
        sourceGrid,
        x,
        y,
        targetFamily,
        current.voidMask,
        {
          floorRotations: current.floorRotations,
          platformOverlays: isPlatformTarget ? undefined : platformOverlaysBase,
          edgeStairs: current.edgeStairs,
          isBlockedCell: isBlockedForFloor,
          preferredKey: selectedFloorKey,
          preferredRotation: rotation,
          forceExactPiece: isExplicitShape,
        }
      );

      const hasUpdateDiff = (cand: typeof updates) =>
        cand.some((u) => {
          if (u.gx === x && u.gy === y) {
            return (
              clearedExistingOverlay ||
              current.floorTiles[u.gy][u.gx] !== u.key ||
              current.floorRotations[u.gy][u.gx] !== u.rotation
            );
          }
          if (platformOverlaysBase[u.gy][u.gx] !== null) {
            const canonical = canonicalizePlatformOverlayKey(u.key, u.rotation);
            return Boolean(canonical && platformOverlaysBase[u.gy][u.gx] !== canonical);
          }
          return (
            current.floorTiles[u.gy][u.gx] !== u.key ||
            current.floorRotations[u.gy][u.gx] !== u.rotation
          );
        });

      let anyDiff =
        hasUpdateDiff(updates) || (placingBridgeOnVoid && current.tiles[y][x] === TileType.WALL);

      if (
        !anyDiff &&
        !isExplicitShape &&
        isInitialClick &&
        areOrthoFamiliesCompatible(getOrthoFamilyFromKey(current.floorTiles[y][x]), targetFamily) &&
        (current.floorTiles[y][x] !== selectedFloorKey || current.floorRotations[y][x] !== rotation)
      ) {
        updates = computeOrthoAutotileUpdates(
          sourceGrid,
          x,
          y,
          targetFamily,
          current.voidMask,
          {
            floorRotations: current.floorRotations,
            platformOverlays: isPlatformTarget ? undefined : platformOverlaysBase,
            edgeStairs: current.edgeStairs,
            isBlockedCell: isBlockedForFloor,
            preferredKey: selectedFloorKey,
            preferredRotation: rotation,
            forceExactPiece: true,
          }
        );
        anyDiff = hasUpdateDiff(updates);
      }

      if (!anyDiff || updates.length === 0) return { next: null };

      const floorTiles = current.floorTiles.map((row) => [...row]);
      const floorRotations = current.floorRotations.map((row) => [...row]);
      for (const u of updates) {
        if (u.gx === x && u.gy === y) {
          floorTiles[y][x] = u.key;
          floorRotations[y][x] = u.rotation;
          platformOverlaysBase[y][x] = null;
        } else if (platformOverlaysBase[u.gy][u.gx] !== null) {
          const canonical = canonicalizePlatformOverlayKey(u.key, u.rotation);
          if (canonical) platformOverlaysBase[u.gy][u.gx] = canonical;
        } else {
          floorTiles[u.gy][u.gx] = u.key;
          floorRotations[u.gy][u.gx] = u.rotation;
        }
      }

      if (clearedExistingOverlay && !isPlatformTarget) {
        applyPlatformAndRoadNeighborRefresh(
          floorTiles,
          floorRotations,
          platformOverlaysBase,
          current.voidMask,
          isBlockedForFloor,
          x,
          y,
          current.edgeStairs
        );
      } else if (isEdgeTarget) {
        refreshRoadsAcrossEdgeBoundary(
          floorTiles,
          floorRotations,
          platformOverlaysBase,
          current.voidMask,
          isBlockedForFloor,
          x,
          y,
          current.edgeStairs
        );
      }

      if (current.rails.length > 0) {
        ensureWaterRailsHaveWalkablePlanks({
          rails: current.rails,
          voidMask: current.voidMask,
          floorTiles,
          platformOverlays: platformOverlaysBase,
        });
      }
      const compactedOverlays = compactPlatformOverlays(platformOverlaysBase);
      if (placingBridgeOnVoid && current.tiles[y][x] === TileType.WALL) {
        const tiles = current.tiles.map((row, ry) => (ry === y ? [...row] : row));
        const rotations = current.rotations.map((row, ry) => (ry === y ? [...row] : row));
        tiles[y][x] = TileType.EMPTY;
        rotations[y][x] = 0;
        return {
          next: {
            ...current,
            tiles,
            rotations,
            floorTiles,
            floorRotations,
            platformOverlays: compactedOverlays,
          },
        };
      }
      return {
        next: {
          ...current,
          floorTiles,
          floorRotations,
          platformOverlays: compactedOverlays,
        },
      };
    }

    const floorTiles = current.floorTiles.map((row) => [...row]);
    const floorRotations = current.floorRotations.map((row) => [...row]);
    let changedCell = clearedExistingOverlay;
    if (floorTiles[y][x] !== selectedFloorKey || floorRotations[y][x] !== rotation) {
      floorTiles[y][x] = selectedFloorKey;
      floorRotations[y][x] = rotation;
      changedCell = true;
    }

    let neighborsUpdated = false;
    if (autoConnectOrtho) {
      neighborsUpdated = applyPlatformAndRoadNeighborRefresh(
        floorTiles,
        floorRotations,
        platformOverlaysBase,
        current.voidMask,
        isBlockedForFloor,
        x,
        y
      );
    }

    const waterPlanked =
      current.rails.length > 0 &&
      ensureWaterRailsHaveWalkablePlanks({
        rails: current.rails,
        voidMask: current.voidMask,
        floorTiles,
        platformOverlays: platformOverlaysBase,
      });

    const reopenedVoid = placingBridgeOnVoid && current.tiles[y][x] === TileType.WALL;
    if (!changedCell && !neighborsUpdated && !reopenedVoid && !waterPlanked) return { next: null };

    const compactedOverlays = compactPlatformOverlays(platformOverlaysBase);
    if (reopenedVoid) {
      const tiles = current.tiles.map((row, ry) => (ry === y ? [...row] : row));
      const rotations = current.rotations.map((row, ry) => (ry === y ? [...row] : row));
      tiles[y][x] = TileType.EMPTY;
      rotations[y][x] = 0;
      return {
        next: {
          ...current,
          tiles,
          rotations,
          floorTiles,
          floorRotations,
          platformOverlays: compactedOverlays,
        },
      };
    }
    return {
      next: {
        ...current,
        floorTiles,
        floorRotations,
        platformOverlays: compactedOverlays,
      },
    };
  }

  if (mode === 'eraseFloor') {
    const prevKey = current.floorTiles[y][x];
    const prevOverlay = current.platformOverlays?.[y]?.[x] ?? null;
    if (prevKey === null && prevOverlay === null) return { next: null };
    const floorTiles = current.floorTiles.map((row) => [...row]);
    const floorRotations = current.floorRotations.map((row) => [...row]);
    const platformOverlays = clonePlatformOverlayGrid(current);
    floorTiles[y][x] = null;
    floorRotations[y][x] = 0;
    platformOverlays[y][x] = null;

    let tiles = current.tiles;
    let rotations = current.rotations;
    let rails = current.rails;
    if (cellHasBridgeOnVoid) {
      tiles = current.tiles.map((row, ry) => (ry === y ? [...row] : row));
      rotations = current.rotations.map((row, ry) => (ry === y ? [...row] : row));
      tiles[y][x] = TileType.WALL;
      rotations[y][x] = 0;
      rails = current.rails.filter((r) => r.gx !== x || r.gy !== y);
      if (autoConnectRails && rails.length !== current.rails.length) {
        rails = autoConnectCustomRails(rails, { x, y });
      }
    }

    if (autoConnectOrtho) {
      applyPlatformAndRoadNeighborRefresh(
        floorTiles,
        floorRotations,
        platformOverlays,
        current.voidMask,
        (cx, cy) => tiles[cy]?.[cx] === TileType.WALL,
        x,
        y
      );
    }
    return {
      next: {
        ...current,
        tiles,
        rotations,
        floorTiles,
        floorRotations,
        platformOverlays: compactPlatformOverlays(platformOverlays),
        rails,
      },
    };
  }

  if (mode === 'rail') {
    if (protectedSpawn) {
      return { next: null, notice: 'Las zonas de aparición deben quedar libres.' };
    }
    if (current.tiles[y][x] !== TileType.EMPTY) {
      return { next: null, notice: 'Los rieles se colocan sobre suelo libre o puentes.' };
    }
    const fk = current.floorTiles[y]?.[x] ?? null;
    const ok = current.platformOverlays?.[y]?.[x] ?? null;
    if (isLavaSurfaceKey(fk) && !isStoneBridgeOrStairKey(ok)) {
      return { next: null, notice: 'Los rieles no van sobre lava sin puente de piedra.' };
    }
    if (
      !autoConnectRails &&
      existingRail &&
      existingRail.kind === selectedRail &&
      existingRail.rotation === rotation &&
      !(isWaterSurfaceKey(fk) && !isWalkableCrossingKey(ok))
    ) {
      return { next: null };
    }
    const nextRailsRaw = [
      ...current.rails.filter((r) => r.gx !== x || r.gy !== y),
      { gx: x, gy: y, kind: selectedRail, rotation },
    ];
    const nextRails = autoConnectRails
      ? autoConnectCustomRails(nextRailsRaw, { x, y })
      : nextRailsRaw;
    const platformOverlays = clonePlatformOverlayGrid(current);
    const convertedWater = ensureWaterRailsHaveWalkablePlanks({
      rails: nextRails,
      voidMask: current.voidMask,
      floorTiles: current.floorTiles,
      platformOverlays,
    });
    const unchanged =
      !convertedWater &&
      nextRails.length === current.rails.length &&
      nextRails.every((nr) => {
        const prev = current.rails.find((r) => r.gx === nr.gx && r.gy === nr.gy);
        return prev && prev.kind === nr.kind && prev.rotation === nr.rotation;
      });
    if (unchanged) return { next: null };
    return {
      next: {
        ...current,
        rails: nextRails,
        ...(convertedWater
          ? { platformOverlays: compactPlatformOverlays(platformOverlays) }
          : {}),
      },
      ...(convertedWater
        ? { notice: 'Riel sobre agua convertido automáticamente en paso transitable.' }
        : {}),
    };
  }

  if (mode === 'eraseRail') {
    if (!existingRail) return { next: null };
    const filtered = current.rails.filter((r) => r.gx !== x || r.gy !== y);
    const nextRails = autoConnectRails ? autoConnectCustomRails(filtered, { x, y }) : filtered;
    return {
      next: {
        ...current,
        rails: nextRails,
      },
    };
  }

  if (mode === 'rotate') {
    if (existingRail && editScope !== 'floor') {
      return {
        next: {
          ...current,
          rails: current.rails.map((r) =>
            r.gx === x && r.gy === y
              ? { ...r, rotation: ((r.rotation + 1) % 4) as TileRotation }
              : r
          ),
        },
      };
    }
    if (!cellHasBridgeOnVoid && current.tiles[y][x] !== TileType.EMPTY && editScope !== 'floor') {
      const rotations = current.rotations.map((row, ry) => (ry === y ? [...row] : row));
      rotations[y][x] = ((rotations[y][x] + 1) % 4) as TileRotation;
      return { next: { ...current, rotations } };
    }
    if (editScope === 'wall' || editScope === 'block') {
      return { next: null };
    }
    const floorKey = current.floorTiles[y][x];
    if (floorKey !== null) {
      const nextRot = ((current.floorRotations[y][x] + 1) % 4) as TileRotation;
      const floorRotations = current.floorRotations.map((row) => [...row]);
      const floorTiles = current.floorTiles.map((row) => [...row]);
      const platformOverlays = clonePlatformOverlayGrid(current);
      floorRotations[y][x] = nextRot;

      if (platformOverlays[y][x] !== null) {
        return { next: { ...current, floorRotations } };
      }

      const rotFamily = autoConnectOrtho ? getOrthoFamilyFromKey(floorKey) : null;
      if (rotFamily) {
        const isBlockedForRot = cellHasBridgeOnVoid
          ? (cx: number, cy: number) => (cx === x && cy === y ? false : current.tiles[cy]?.[cx] === TileType.WALL)
          : isBlockedWall;
        const isPlatformRot = isPlatformFamily(rotFamily);
        const updates = computeOrthoAutotileUpdates(
          isPlatformRot ? buildEffectivePlatformGrid(current.floorTiles, platformOverlays) : current.floorTiles,
          x,
          y,
          rotFamily,
          current.voidMask,
          {
            floorRotations: current.floorRotations,
            platformOverlays: isPlatformRot ? undefined : platformOverlays,
            isBlockedCell: isBlockedForRot,
            preferredKey: floorKey,
            preferredRotation: nextRot,
            forceExactPiece: true,
          }
        );
        for (const u of updates) {
          if ((u.gx !== x || u.gy !== y) && platformOverlays[u.gy][u.gx] !== null) {
            const canonical = canonicalizePlatformOverlayKey(u.key, u.rotation);
            if (canonical) platformOverlays[u.gy][u.gx] = canonical;
          } else {
            floorTiles[u.gy][u.gx] = u.key;
            floorRotations[u.gy][u.gx] = u.rotation;
          }
        }
        return {
          next: {
            ...current,
            floorTiles,
            floorRotations,
            platformOverlays: compactPlatformOverlays(platformOverlays),
          },
        };
      }
      return { next: { ...current, floorRotations } };
    }
    return { next: null };
  }

  if (mode === 'spawn1' || mode === 'spawn2' || mode === 'spawn3' || mode === 'spawn4') {
    if (cellIsVoid || current.tiles[y][x] === TileType.WALL) {
      return { next: null, notice: 'Los personajes no pueden reaparecer sobre muros sólidos o vacío.' };
    }
    if (
      isHazardousFloorKey(
        current.floorTiles?.[y]?.[x] ?? null,
        current.platformOverlays?.[y]?.[x] ?? null
      )
    ) {
      return {
        next: null,
        notice: 'Los personajes no pueden reaparecer sobre agua o lava sin puente.',
      };
    }
    const pIdx = mode === 'spawn1' ? 0 : mode === 'spawn2' ? 1 : mode === 'spawn3' ? 2 : 3;
    const spawns = [...getMapSpawnPoints(current.tiles, current.voidMask, current.customSpawns)];
    spawns[pIdx] = { x, y };
    let tiles = current.tiles;
    let rotations = current.rotations;
    let rails = current.rails;
    if (current.tiles[y][x] === TileType.BLOCK) {
      tiles = current.tiles.map((row, ry) => (ry === y ? [...row] : row));
      rotations = current.rotations.map((row, ry) => (ry === y ? [...row] : row));
      tiles[y][x] = TileType.EMPTY;
      rotations[y][x] = 0;
    }
    if (rails.some((r) => r.gx === x && r.gy === y)) {
      rails = rails.filter((r) => r.gx !== x || r.gy !== y);
    }
    return {
      next: {
        ...current,
        tiles,
        rotations,
        rails,
        customSpawns: spawns,
      },
      notice: `Posición de reaparición J${pIdx + 1} ajustada a (${x + 1}, ${y + 1}).`,
    };
  }

  // Paint block/wall/empty (respecting layer isolation scope & per-cell biome themes)
  const prevTile = current.tiles[y][x];
  const isOuterPerimeter = x === 0 || y === 0 || x === current.width - 1 || y === current.height - 1;

  if (editScope === 'wall') {
    if (selectedTile === TileType.WALL) {
      if (prevTile === TileType.BLOCK) {
        return {
          next: null,
          notice: 'Modo Solo Paredes: esa casilla tiene un bloque destruible protegido.',
        };
      }
      if (protectedSpawn) {
        return { next: null, notice: 'Mantené libres las zonas de aparición y sus pasillos.' };
      }
    } else if (selectedTile === TileType.EMPTY) {
      if (prevTile !== TileType.WALL) {
        return { next: null };
      }
      if (isOuterPerimeter) {
        return { next: null, notice: 'El muro exterior protege los límites del tablero.' };
      }
    }
  } else if (editScope === 'block') {
    if (selectedTile === TileType.BLOCK) {
      if (prevTile === TileType.WALL) {
        return {
          next: null,
          notice: 'Modo Solo Bloques: esa casilla tiene una pared sólida protegida.',
        };
      }
      if (protectedSpawn) {
        return { next: null, notice: 'Mantené libres las zonas de aparición y sus pasillos.' };
      }
    } else if (selectedTile === TileType.EMPTY) {
      if (prevTile !== TileType.BLOCK) {
        return { next: null };
      }
    }
  } else if (protectedSpawn && selectedTile !== TileType.EMPTY) {
    return { next: null, notice: 'Mantené libres las zonas de aparición y sus pasillos.' };
  }

  const targetWallTheme: WallThemeId | null =
    selectedTile === TileType.EMPTY ? null : (selectedWallTheme ?? current.wallThemes?.[y]?.[x] ?? null);
  const currentCellTheme = current.wallThemes?.[y]?.[x] ?? null;

  if (
    prevTile === selectedTile &&
    (selectedTile === TileType.EMPTY ||
      (current.rotations[y][x] === rotation && currentCellTheme === targetWallTheme))
  ) {
    return { next: null };
  }

  const tiles = current.tiles.map((row, ry) => (ry === y ? [...row] : row));
  const rotations = current.rotations.map((row, ry) => (ry === y ? [...row] : row));
  tiles[y][x] = selectedTile;
  rotations[y][x] = selectedTile === TileType.EMPTY ? 0 : rotation;

  const nextWallThemes = cloneWallThemeGrid(current);
  nextWallThemes[y][x] = targetWallTheme;
  const compactedWallThemes = compactWallThemes(nextWallThemes);

  const rails =
    selectedTile === TileType.EMPTY
      ? current.rails
      : current.rails.filter((r) => r.gx !== x || r.gy !== y);

  if (autoConnectOrtho && (prevTile === TileType.WALL || selectedTile === TileType.WALL)) {
    const floorTiles = current.floorTiles.map((row) => [...row]);
    const floorRotations = current.floorRotations.map((row) => [...row]);
    const platformOverlays = clonePlatformOverlayGrid(current);
    applyPlatformAndRoadNeighborRefresh(
      floorTiles,
      floorRotations,
      platformOverlays,
      current.voidMask,
      (cx, cy) => tiles[cy]?.[cx] === TileType.WALL,
      x,
      y
    );
    return {
      next: {
        ...current,
        tiles,
        rotations,
        rails,
        floorTiles,
        floorRotations,
        platformOverlays: compactPlatformOverlays(platformOverlays),
        wallThemes: compactedWallThemes,
      },
    };
  }

  return { next: { ...current, tiles, rotations, rails, wallThemes: compactedWallThemes } };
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

// ---------------------------------------------------------------------------
// Bulk Editing Tools: Symmetry, Rectangles, Lines, Flood Fill & Quick Macros
// ---------------------------------------------------------------------------

export type EditorDrawShape = 'brush' | 'fill' | 'rect' | 'line' | 'eyedropper';
export type EditorSymmetryMode = 'none' | 'h' | 'v' | 'hv';

export function expandSymmetricPoints(
  x: number,
  y: number,
  width: number,
  height: number,
  symmetry: EditorSymmetryMode
): GridPoint[] {
  const candidates: GridPoint[] = [{ x, y }];
  const mx = width - 1 - x;
  const my = height - 1 - y;
  if (symmetry === 'h' || symmetry === 'hv') candidates.push({ x: mx, y });
  if (symmetry === 'v' || symmetry === 'hv') candidates.push({ x, y: my });
  if (symmetry === 'hv') candidates.push({ x: mx, y: my });

  const seen = new Set<string>();
  const out: GridPoint[] = [];
  for (const pt of candidates) {
    if (pt.x < 0 || pt.y < 0 || pt.x >= width || pt.y >= height) continue;
    const key = `${pt.x},${pt.y}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(pt);
  }
  return out;
}

export function getRectCells(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  hollow = false
): GridPoint[] {
  const minX = Math.min(x0, x1);
  const maxX = Math.max(x0, x1);
  const minY = Math.min(y0, y1);
  const maxY = Math.max(y0, y1);
  const out: GridPoint[] = [];
  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      if (hollow && x !== minX && x !== maxX && y !== minY && y !== maxY) continue;
      out.push({ x, y });
    }
  }
  return out;
}

export interface BulkEditResult {
  next: CustomMapData | null;
  count: number;
  notice?: string;
}

export function applyMapEditorCellsBatch(
  current: CustomMapData,
  points: readonly GridPoint[],
  opts: MapEditorCellActionOptions
): BulkEditResult {
  let state = current;
  let changed = false;
  let count = 0;
  let notice: string | undefined;
  const seen = new Set<string>();

  for (const pt of points) {
    if (pt.x < 0 || pt.y < 0 || pt.x >= current.width || pt.y >= current.height) continue;
    const key = `${pt.x},${pt.y}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const res = applyMapEditorCellAction(state, pt.x, pt.y, {
      ...opts,
      isInitialClick: count === 0 && Boolean(opts.isInitialClick),
    });
    if (res.notice) notice = res.notice;
    if (res.next) {
      state = res.next;
      changed = true;
      count += 1;
    }
  }

  return { next: changed ? state : null, count, notice };
}

export function applyMapEditorFloodFill(
  current: CustomMapData,
  startX: number,
  startY: number,
  opts: MapEditorCellActionOptions,
  symmetry: EditorSymmetryMode = 'none'
): BulkEditResult {
  const { width, height } = current;
  if (startX < 0 || startY < 0 || startX >= width || startY >= height) {
    return { next: null, count: 0 };
  }

  const mode = opts.mode;
  const seeds = expandSymmetricPoints(startX, startY, width, height, symmetry);
  const visited = new Set<string>();
  const targets: GridPoint[] = [];

  const getSignature = (x: number, y: number): string => {
    const voided = isVoidCell(current.voidMask, x, y);
    if (mode === 'void') return voided ? 'V' : 'A';
    if (mode === 'restoreVoid') return voided ? 'V' : 'A';
    if (voided && !isCellVoidBridged(current, x, y)) return 'VOID_LOCKED';
    if (mode === 'paint') {
      return `T:${current.tiles[y][x]}`;
    }
    if (mode === 'rail' || mode === 'eraseRail') {
      const hasRail = current.rails.some((r) => r.gx === x && r.gy === y);
      return `R:${current.tiles[y][x]}:${hasRail ? 1 : 0}`;
    }
    if (mode === 'floor' || mode === 'eraseFloor') {
      const f = current.floorTiles[y]?.[x] ?? 'NONE';
      const ov = current.platformOverlays?.[y]?.[x] ?? 'NONE';
      return `F:${current.tiles[y][x]}:${f}:${ov}`;
    }
    if (mode === 'floorTheme' || mode === 'eraseFloorTheme') {
      const ft = current.floorThemes?.[y]?.[x] ?? 'GLOBAL';
      return `FT:${ft}`;
    }
    return `T:${current.tiles[y][x]}`;
  };

  for (const seed of seeds) {
    const sig = getSignature(seed.x, seed.y);
    if (sig === 'VOID_LOCKED' && mode !== 'restoreVoid') continue;
    const queue: GridPoint[] = [seed];
    const startKey = `${seed.x},${seed.y}`;
    if (visited.has(startKey)) continue;
    visited.add(startKey);

    while (queue.length > 0 && targets.length < width * height) {
      const cur = queue.shift()!;
      targets.push(cur);
      for (const [dx, dy] of [
        [0, -1],
        [1, 0],
        [0, 1],
        [-1, 0],
      ]) {
        const nx = cur.x + dx;
        const ny = cur.y + dy;
        if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
        const nk = `${nx},${ny}`;
        if (visited.has(nk)) continue;
        if (getSignature(nx, ny) !== sig) continue;
        visited.add(nk);
        queue.push({ x: nx, y: ny });
      }
    }
  }

  return applyMapEditorCellsBatch(current, targets, { ...opts, isInitialClick: false });
}

export function clearAllDestructibleBlocks(map: CustomMapData): {
  next: CustomMapData | null;
  removed: number;
} {
  let removed = 0;
  const tiles = map.tiles.map((row) =>
    row.map((t) => {
      if (t === TileType.BLOCK) {
        removed += 1;
        return TileType.EMPTY;
      }
      return t;
    })
  );
  if (removed === 0) return { next: null, removed: 0 };
  return { next: { ...map, tiles }, removed };
}

/**
 * Generates an organic, meandering, branching large minecart rail network scaled to map size
 * (similar in visual flow to water/lava channels), with curved bends, T-forks, and periodic boost pads.
 */
export function generateRandomRailNetwork(
  map: CustomMapData,
  seedInput?: string | number
): CustomMapData {
  const { width, height } = map;
  const seed = hashSeed(seedInput);
  const rng = seedInput !== undefined ? createSeededRng(seed ^ 0x4b1d5a29) : Math.random;
  const tiles = map.tiles.map((row) => [...row]);
  const spawnSafeKeys = new Set(
    getMapSpawnSafeTiles(tiles, map.voidMask, map.customSpawns).map((p) => `${p.x},${p.y}`)
  );

  const isEligible = (x: number, y: number): boolean => {
    if (x <= 1 || y <= 1 || x >= width - 2 || y >= height - 2) return false;
    if (isVoidCell(map.voidMask, x, y) && !isCellVoidBridged(map, x, y)) return false;
    if (tiles[y]?.[x] === TileType.WALL) return false;
    if (spawnSafeKeys.has(`${x},${y}`)) return false;
    const fk = map.floorTiles[y]?.[x] ?? null;
    const ok = map.platformOverlays?.[y]?.[x] ?? null;
    if (isPreservableEdgeKey(ok) || isPreservableEdgeKey(fk)) return false;
    if (isLavaSurfaceKey(fk) && !isStoneBridgeOrStairKey(ok)) {
      return false;
    }
    return true;
  };

  const isRailEdgeBlocked = (ax: number, ay: number, bx: number, by: number, dirBit: number): boolean =>
    tiles[ay]?.[ax] === TileType.WALL ||
    tiles[by]?.[bx] === TileType.WALL ||
    isSeparatedByTerrainEdge(
      map.floorTiles,
      map.floorRotations,
      map.platformOverlays,
      ax,
      ay,
      bx,
      by,
      dirBit,
      map.edgeStairs
    );

  const occupied = new Set<string>();
  const wouldForm2x2RailBlob = (x: number, y: number): boolean => {
    for (const [ox, oy] of [[-1, -1], [0, -1], [-1, 0], [0, 0]]) {
      let c = 0;
      for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]]) {
        const cx = x + ox + dx;
        const cy = y + oy + dy;
        if ((cx === x && cy === y) || occupied.has(`${cx},${cy}`)) c += 1;
      }
      if (c >= 4) return true;
    }
    return false;
  };

  const dirs: ReadonlyArray<{ dx: number; dy: number; bit: number }> = [
    { dx: 1, dy: 0, bit: ORTHO_DIR_E },
    { dx: 0, dy: 1, bit: ORTHO_DIR_S },
    { dx: -1, dy: 0, bit: ORTHO_DIR_W },
    { dx: 0, dy: -1, bit: ORTHO_DIR_N },
  ];

  const targetTiles = Math.max(
    18,
    Math.min(Math.floor(width * height * 0.16), Math.round((width + height) * 1.55))
  );
  const pathList: GridPoint[] = [];

  const pickStart = (nearBranch: boolean): { pt: GridPoint; dirIdx: number } | null => {
    if (nearBranch && pathList.length > 4) {
      for (let t = 0; t < 24; t += 1) {
        const anchor = pathList[Math.floor(rng() * pathList.length)];
        const dOrder = [0, 1, 2, 3].sort(() => rng() - 0.5);
        for (const d of dOrder) {
          const nx = anchor.x + dirs[d].dx;
          const ny = anchor.y + dirs[d].dy;
          const nx2 = anchor.x + dirs[d].dx * 2;
          const ny2 = anchor.y + dirs[d].dy * 2;
          if (
            !occupied.has(`${nx},${ny}`) &&
            isEligible(nx, ny) &&
            isEligible(nx2, ny2) &&
            !isRailEdgeBlocked(anchor.x, anchor.y, nx, ny, dirs[d].bit) &&
            !isRailEdgeBlocked(nx, ny, nx2, ny2, dirs[d].bit) &&
            !wouldForm2x2RailBlob(nx, ny)
          ) {
            return { pt: { x: nx, y: ny }, dirIdx: d };
          }
        }
      }
    }

    for (let t = 0; t < 160; t += 1) {
      const sx = 2 + Math.floor(rng() * Math.max(1, width - 4));
      const sy = 2 + Math.floor(rng() * Math.max(1, height - 4));
      if (!occupied.has(`${sx},${sy}`) && isEligible(sx, sy) && !wouldForm2x2RailBlob(sx, sy)) {
        return { pt: { x: sx, y: sy }, dirIdx: Math.floor(rng() * 4) };
      }
    }
    return null;
  };

  const trunkCount = Math.max(2, Math.min(5, Math.round((width + height) / 26)));
  const maxPerWalker = Math.max(10, Math.ceil((targetTiles * 1.1) / trunkCount));

  for (let w = 0; w < trunkCount && occupied.size < targetTiles; w += 1) {
    const start = pickStart(w > 0 && rng() < 0.72);
    if (!start) continue;

    let cx = start.pt.x;
    let cy = start.pt.y;
    let dirIdx = start.dirIdx;
    let straightRun = 1;
    occupied.add(`${cx},${cy}`);
    pathList.push({ x: cx, y: cy });
    tiles[cy][cx] = TileType.EMPTY;

    for (let step = 0; step < maxPerWalker && occupied.size < targetTiles; step += 1) {
      const leftIdx = (dirIdx + 3) % 4;
      const rightIdx = (dirIdx + 1) % 4;
      // Encourage smooth 2-5 cell runs before sweeping organic curves (like meandering channels)
      const turnBias = straightRun >= 4 ? 0.52 : straightRun >= 2 ? 0.28 : 0.08;
      const turnFirst = rng() < turnBias;
      const turnOrder = rng() < 0.5 ? [leftIdx, rightIdx] : [rightIdx, leftIdx];
      const candidates = turnFirst ? [...turnOrder, dirIdx] : [dirIdx, ...turnOrder];

      let stepped = false;
      for (const nextDir of candidates) {
        const nx = cx + dirs[nextDir].dx;
        const ny = cy + dirs[nextDir].dy;
        if (!isEligible(nx, ny)) continue;
        if (isRailEdgeBlocked(cx, cy, nx, ny, dirs[nextDir].bit)) continue;
        if (occupied.has(`${nx},${ny}`)) {
          // Allow occasional loop closure if separated by > 4 steps and no 2x2 blob
          if (step > 4 && !wouldForm2x2RailBlob(nx, ny) && rng() < 0.35) {
            stepped = false;
            break;
          }
          continue;
        }
        if (wouldForm2x2RailBlob(nx, ny)) continue;

        occupied.add(`${nx},${ny}`);
        pathList.push({ x: nx, y: ny });
        tiles[ny][nx] = TileType.EMPTY;
        straightRun = nextDir === dirIdx ? straightRun + 1 : 1;
        cx = nx;
        cy = ny;
        dirIdx = nextDir;
        stepped = true;
        break;
      }
      if (!stepped) break;
    }
  }

  if (pathList.length < 4) {
    return map;
  }

  const boostInterval = Math.max(9, Math.floor(pathList.length / Math.max(2, Math.min(8, Math.round(pathList.length / 12)))));
  const rawRails: CustomRailTile[] = pathList.map((pt, idx) => ({
    gx: pt.x,
    gy: pt.y,
    kind: idx > 2 && idx % boostInterval === 3 ? 'boost' : 'straight',
    rotation: 0,
  }));
  const rails = autoConnectCustomRails(rawRails, undefined, isRailEdgeBlocked);
  const platformOverlays = clonePlatformOverlayGrid(map);
  const bridgedWater = ensureWaterRailsHaveWalkablePlanks({
    rails,
    voidMask: map.voidMask,
    floorTiles: map.floorTiles,
    platformOverlays,
  });
  return {
    ...map,
    tiles,
    rails,
    ...(bridgedWater
      ? { platformOverlays: compactPlatformOverlays(platformOverlays) }
      : {}),
  };
}

export function generatePerimeterRailLoop(map: CustomMapData): BulkEditResult {
  const minX = 3;
  const maxX = map.width - 4 - (map.width % 2 === 0 ? 1 : 0);
  const minY = 3;
  const maxY = map.height - 4 - (map.height % 2 === 0 ? 1 : 0);
  if (maxX <= minX + 1 || maxY <= minY + 1) {
    return { next: null, count: 0, notice: 'El mapa es muy pequeño para un circuito perimetral.' };
  }

  const tiles = map.tiles.map((row) => [...row]);
  const coords: GridPoint[] = [];
  for (let x = minX; x <= maxX; x++) coords.push({ x, y: minY });
  for (let y = minY + 1; y <= maxY; y++) coords.push({ x: maxX, y });
  for (let x = maxX - 1; x >= minX; x--) coords.push({ x, y: maxY });
  for (let y = maxY - 1; y > minY; y--) coords.push({ x: minX, y });

  const railSet = new Set<string>();
  const added: CustomRailTile[] = [];
  const boostX = Math.floor((minX + maxX) / 2);
  let boostCount = 0;
  for (const pt of coords) {
    if (isVoidCell(map.voidMask, pt.x, pt.y) && !isCellVoidBridged(map, pt.x, pt.y)) continue;
    if (tiles[pt.y]?.[pt.x] === TileType.WALL) continue;
    const fk = map.floorTiles[pt.y]?.[pt.x] ?? null;
    const ok = map.platformOverlays?.[pt.y]?.[pt.x] ?? null;
    if (isPreservableEdgeKey(ok) || isPreservableEdgeKey(fk)) continue;
    if (isLavaSurfaceKey(fk) && !isStoneBridgeOrStairKey(ok)) continue;
    if (isMapSpawnSafeTile(pt.x, pt.y, tiles, map.voidMask, map.customSpawns)) continue;
    const key = `${pt.x},${pt.y}`;
    if (railSet.has(key)) continue;
    railSet.add(key);
    tiles[pt.y][pt.x] = TileType.EMPTY;
    const isBoost = (pt.y === minY || pt.y === maxY) && pt.x === boostX;
    if (isBoost) boostCount += 1;
    added.push({ gx: pt.x, gy: pt.y, kind: isBoost ? 'boost' : 'straight', rotation: 0 });
  }

  if (added.length < 4) {
    return {
      next: null,
      count: 0,
      notice: 'No se encontraron suficientes casillas libres para el circuito de rieles.',
    };
  }

  const kept = map.rails.filter((r) => !railSet.has(`${r.gx},${r.gy}`));
  const isLoopEdgeBlocked = (ax: number, ay: number, bx: number, by: number, dirBit: number): boolean =>
    tiles[ay]?.[ax] === TileType.WALL ||
    tiles[by]?.[bx] === TileType.WALL ||
    isSeparatedByTerrainEdge(
      map.floorTiles,
      map.floorRotations,
      map.platformOverlays,
      ax,
      ay,
      bx,
      by,
      dirBit,
      map.edgeStairs
    );
  const rails = autoConnectCustomRails([...kept, ...added], undefined, isLoopEdgeBlocked);
  const platformOverlays = clonePlatformOverlayGrid(map);
  const bridgedWater = ensureWaterRailsHaveWalkablePlanks({
    rails,
    voidMask: map.voidMask,
    floorTiles: map.floorTiles,
    platformOverlays,
  });
  return {
    next: {
      ...map,
      tiles,
      rails,
      ...(bridgedWater
        ? { platformOverlays: compactPlatformOverlays(platformOverlays) }
        : {}),
    },
    count: added.length,
    notice: `¡Circuito de rieles creado con ${added.length} vías y ${boostCount} impulsores!`,
  };
}

/**
 * Automatically populates crossing stairs across every contiguous raised terrain border
 * segment facing a walkable cell, preserving any stairs already placed by the user.
 */
export function autoGenerateMapEdgeStairs(map: CustomMapData): {
  next: CustomMapData | null;
  count: number;
  notice: string;
} {
  const nextGrid = autoGenerateEdgeStairs(
    map.tiles,
    map.floorTiles,
    map.floorRotations,
    map.platformOverlays,
    map.voidMask,
    map.edgeStairs
  );

  const countBits = (mask: number | null | undefined): number => {
    if (!mask) return 0;
    let c = 0;
    for (let b = 0; b < 4; b++) {
      if ((mask & (1 << b)) !== 0) c++;
    }
    return c;
  };

  let prevCount = 0;
  let nextCount = 0;
  let diff = false;
  for (let y = 0; y < map.height; y++) {
    for (let x = 0; x < map.width; x++) {
      const a = map.edgeStairs?.[y]?.[x] ?? null;
      const b = nextGrid?.[y]?.[x] ?? null;
      prevCount += countBits(a);
      nextCount += countBits(b);
      if (a !== b) diff = true;
    }
  }

  if (!diff) {
    return {
      next: null,
      count: nextCount,
      notice:
        nextCount === 0
          ? 'No se encontraron bordes de terreno con vecinos transitables para colocar escaleras.'
          : 'Todas las escaleras de cruce de borde ya están colocadas.',
    };
  }

  const added = Math.max(0, nextCount - prevCount);
  const next = connectAllMapPaths({
    ...map,
    ...(nextGrid ? { edgeStairs: nextGrid } : { edgeStairs: undefined }),
  });
  return {
    next,
    count: added,
    notice:
      added > 0
        ? `¡Se añadieron ${added} escalera${added === 1 ? '' : 's'} de cruce sobre bordes de terreno!`
        : `Escaleras de borde actualizadas (${nextCount} activas).`,
  };
}
