import { TILE_SIZE, TileType, type WallThemeId } from '../game/types';
import { type FloorPixelRemapOptions } from '../game/floorBiomePalette';
import { bakeRemappedFloorCanvas } from './biomeFloorCanvas';
import {
  ORTHO_DIR_E,
  ORTHO_DIR_N,
  ORTHO_DIR_S,
  ORTHO_DIR_W,
  type OrthoTileKey,
  getOrthoFamilyFromKey,
  getOrthoTilePorts,
  getRawOrthoTileSprite,
  getOrthoTilesetVersion,
  isAnyStairsFloorKey,
  isBridgeFloorKey,
  isSeparatedByTerrainEdge,
  remapWaterCanvasToLava,
  subscribeOrthoTilesetLoaded,
} from './orthogonalAutotileAtlas';

export type TransitionRotation = 0 | 1 | 2 | 3;

export const TRANSITION_TILESET_VERSION = '3.0.0';

export type TransitionTileCategory = 'agua' | 'tierra' | 'piedra' | 'detalles';

export interface TransitionTileCategoryMeta {
  id: TransitionTileCategory;
  label: string;
}

export const TRANSITION_TILE_CATEGORIES: readonly TransitionTileCategoryMeta[] = [
  { id: 'agua', label: 'Agua y lava' },
  { id: 'tierra', label: 'Tierra y pasto' },
  { id: 'piedra', label: 'Piedra y losas' },
  { id: 'detalles', label: 'Detalles y ribera' },
] as const;

export type TransitionTileKey =
  | 'transWaterCap_n'
  | 'transWaterCap_e'
  | 'transWaterCap_s'
  | 'transWaterCap_w'
  | 'transWaterPond'
  | 'transLavaCap_n'
  | 'transLavaCap_e'
  | 'transLavaCap_s'
  | 'transLavaCap_w'
  | 'transLavaPond'
  | 'transGrassDirt_edge'
  | 'transGrassDirt_corner'
  | 'transDirtGrass_island'
  | 'transDirtPebbles'
  | 'transPavingDirt'
  | 'transCobblePaving'
  | 'transCobbleDirt'
  | 'transPavingCornerMoss'
  | 'transPavingGrassEdge'
  | 'transCobbleGrassEdge'
  | 'transCobbleMossWeather'
  | 'transWaterStoneBank'
  | 'transWaterCobbleBank'
  | 'transWaterDirtBank'
  | 'transLavaStoneBank'
  | 'transLavaCobbleBank'
  | 'transLavaDirtBank'
  | 'transMossCracks'
  | 'transLeavesPebbles'
  | 'transShallowPuddle';

export interface TransitionTileRegion {
  key: TransitionTileKey;
  category: TransitionTileCategory;
  row: number;
  col: number;
  label: string;
  /** When true, water pixels are remapped into molten lava using the shared lava palette. */
  isLavaRemap?: boolean;
  /** When true, blue water tones remain intact during biome floor palette remapping. */
  isWaterTile?: boolean;
}

function makeRegion(
  key: TransitionTileKey,
  category: TransitionTileCategory,
  row: number,
  col: number,
  label: string,
  extra: Partial<Pick<TransitionTileRegion, 'isLavaRemap' | 'isWaterTile'>> = {}
): TransitionTileRegion {
  return {
    key,
    category,
    row,
    col,
    label,
    ...extra,
  };
}

export const TERRAIN_TRANSITION_REGIONS: readonly TransitionTileRegion[] = [
  // Row 0: Rounded water & lava end-caps, ponds, and bank junctions
  makeRegion('transWaterCap_n', 'agua', 0, 0, 'Cabo agua N', { isWaterTile: true }),
  makeRegion('transWaterCap_e', 'agua', 0, 1, 'Cabo agua E', { isWaterTile: true }),
  makeRegion('transWaterCap_s', 'agua', 0, 2, 'Cabo agua S', { isWaterTile: true }),
  makeRegion('transWaterCap_w', 'agua', 0, 1, 'Cabo agua O', { isWaterTile: true }),
  makeRegion('transWaterPond', 'agua', 0, 3, 'Estanque natural', { isWaterTile: true }),
  makeRegion('transLavaCap_n', 'agua', 0, 0, 'Cabo lava N', { isLavaRemap: true }),
  makeRegion('transLavaCap_e', 'agua', 0, 1, 'Cabo lava E', { isLavaRemap: true }),
  makeRegion('transLavaCap_s', 'agua', 0, 2, 'Cabo lava S', { isLavaRemap: true }),
  makeRegion('transLavaCap_w', 'agua', 0, 1, 'Cabo lava O', { isLavaRemap: true }),
  makeRegion('transLavaPond', 'agua', 0, 3, 'Poza de lava', { isLavaRemap: true }),
  makeRegion('transWaterCobbleBank', 'agua', 3, 1, 'Ribera adoquín agua', { isWaterTile: true }),
  makeRegion('transWaterDirtBank', 'agua', 3, 2, 'Ribera tierra agua', { isWaterTile: true }),
  makeRegion('transLavaStoneBank', 'agua', 3, 0, 'Muelle losa lava', { isLavaRemap: true }),
  makeRegion('transLavaCobbleBank', 'agua', 3, 1, 'Ribera adoquín lava', { isLavaRemap: true }),
  makeRegion('transLavaDirtBank', 'agua', 3, 2, 'Ribera tierra lava', { isLavaRemap: true }),

  // Row 1: Organic grass <-> dirt transitions
  makeRegion('transGrassDirt_edge', 'tierra', 1, 0, 'Senda ondulada'),
  makeRegion('transGrassDirt_corner', 'tierra', 1, 1, 'Curva orgánica'),
  makeRegion('transDirtGrass_island', 'tierra', 1, 2, 'Islote de pasto'),
  makeRegion('transDirtPebbles', 'tierra', 1, 3, 'Pasto y guijarros'),

  // Row 2: Stone paving <-> cobble, dirt, moss & grass
  makeRegion('transPavingDirt', 'piedra', 2, 0, 'Losa a tierra'),
  makeRegion('transCobblePaving', 'piedra', 2, 1, 'Adoquín a losa'),
  makeRegion('transCobbleDirt', 'piedra', 2, 0, 'Adoquín a tierra'),
  makeRegion('transPavingCornerMoss', 'piedra', 2, 2, 'Cruce con musgo'),
  makeRegion('transPavingGrassEdge', 'piedra', 2, 3, 'Losa a pasto'),
  makeRegion('transCobbleGrassEdge', 'piedra', 2, 3, 'Adoquín a pasto'),

  // Row 3: Shorelines, cracked stone, weathered cobble, leaves & puddles
  makeRegion('transWaterStoneBank', 'detalles', 3, 0, 'Muelle a agua', { isWaterTile: true }),
  makeRegion('transCobbleMossWeather', 'detalles', 3, 1, 'Adoquín musgoso'),
  makeRegion('transMossCracks', 'detalles', 3, 1, 'Losa agrietada'),
  makeRegion('transLeavesPebbles', 'detalles', 3, 2, 'Hojas y piedras'),
  makeRegion('transShallowPuddle', 'detalles', 3, 3, 'Charco en tierra', { isWaterTile: true }),
] as const;

const REGION_BY_KEY = new Map<TransitionTileKey, TransitionTileRegion>(
  TERRAIN_TRANSITION_REGIONS.map((r) => [r.key, r])
);

const REGIONS_BY_CATEGORY = new Map<TransitionTileCategory, readonly TransitionTileRegion[]>(
  TRANSITION_TILE_CATEGORIES.map((cat) => [
    cat.id,
    TERRAIN_TRANSITION_REGIONS.filter((r) => r.category === cat.id),
  ])
);

export function isTransitionTileKey(value: unknown): value is TransitionTileKey {
  return typeof value === 'string' && REGION_BY_KEY.has(value as TransitionTileKey);
}

/**
 * Transitions that carry their own full grass margins matching 1-tile corridors/fills
 * (`transGrassDirt_edge`, `transGrassDirt_corner`, `transDirtPebbles`, caps/ponds).
 * All other seam/interior transitions are composite-masked into the base road/water corridor.
 */
export function isSelfContainedCorridorTransition(key: string | null | undefined): boolean {
  return (
    key === 'transGrassDirt_edge' ||
    key === 'transGrassDirt_corner' ||
    key === 'transDirtPebbles' ||
    key === 'transWaterCap_n' ||
    key === 'transWaterCap_e' ||
    key === 'transWaterCap_s' ||
    key === 'transWaterCap_w' ||
    key === 'transWaterPond' ||
    key === 'transLavaCap_n' ||
    key === 'transLavaCap_e' ||
    key === 'transLavaCap_s' ||
    key === 'transLavaCap_w' ||
    key === 'transLavaPond'
  );
}

export function isDirectionalBankTransition(key: string | null | undefined): boolean {
  return (
    key === 'transWaterStoneBank' ||
    key === 'transWaterCobbleBank' ||
    key === 'transWaterDirtBank' ||
    key === 'transLavaStoneBank' ||
    key === 'transLavaCobbleBank' ||
    key === 'transLavaDirtBank'
  );
}

/**
 * Transitions that can be composited as alpha-transparent overlays on top of the
 * preserved base autotile sprite so real stone bevels, joints, curves, and liquid ripples remain intact.
 */
export function isNonDestructiveOverlayTransition(key: string | null | undefined): boolean {
  return isTransitionTileKey(key) && !isSelfContainedCorridorTransition(key);
}

export function getTransitionTileRegion(key: TransitionTileKey): TransitionTileRegion | undefined {
  return REGION_BY_KEY.get(key);
}

export function getTransitionTileRegionsByCategory(
  category: TransitionTileCategory
): readonly TransitionTileRegion[] {
  return REGIONS_BY_CATEGORY.get(category) ?? [];
}

/**
 * Replaces composite 4-quadrant water/lava end-caps and isolated ponds with unified
 * real-pixel sprites baked from `1798037623314_c490dd8b.jpg`.
 */
export function resolveRealLiquidCapOverride(
  key: string | null | undefined
): { key: TransitionTileKey; rotation: TransitionRotation } | null {
  switch (key) {
    case 'pathWater_cap_n':
      return { key: 'transWaterCap_n', rotation: 0 };
    case 'pathWater_cap_e':
      return { key: 'transWaterCap_e', rotation: 0 };
    case 'pathWater_cap_s':
      return { key: 'transWaterCap_s', rotation: 0 };
    case 'pathWater_cap_w':
      return { key: 'transWaterCap_w', rotation: 0 };
    case 'pathWater_iso':
      return { key: 'transWaterPond', rotation: 0 };
    case 'pathLava_cap_n':
      return { key: 'transLavaCap_n', rotation: 0 };
    case 'pathLava_cap_e':
      return { key: 'transLavaCap_e', rotation: 0 };
    case 'pathLava_cap_s':
      return { key: 'transLavaCap_s', rotation: 0 };
    case 'pathLava_cap_w':
      return { key: 'transLavaCap_w', rotation: 0 };
    case 'pathLava_iso':
      return { key: 'transLavaPond', rotation: 0 };
    default:
      return null;
  }
}

export interface OrganicTransitionPick {
  key: TransitionTileKey;
  rotation: TransitionRotation;
}

function hashCell(x: number, y: number, seed = 0): number {
  let h = (x * 374761393 + y * 668265263 + seed * 1442695041) | 0;
  h = ((h ^ (h >>> 13)) * 1274126177) | 0;
  return (h ^ (h >>> 16)) >>> 0;
}

type TerrainSurfaceFamily = 'water' | 'lava' | 'dirt' | 'cobble' | 'paving' | 'blend';

/**
 * Resolves the effective terrain family for both autotile keys (`path*`) and solid fills /
 * legacy floor tileset keys (`pathFill_4..13`, `cobble_*`, `water_*`, `lava_*`, `dirt_*`).
 * Bare grass tiles (`pathFill_0..3`, `grass_*`) intentionally return `null`.
 */
function resolveTerrainFamily(key: string | null | undefined): TerrainSurfaceFamily | null {
  if (!key) return null;
  const orthoFam = getOrthoFamilyFromKey(key);
  if (
    orthoFam === 'water' ||
    orthoFam === 'lava' ||
    orthoFam === 'dirt' ||
    orthoFam === 'cobble' ||
    orthoFam === 'paving' ||
    orthoFam === 'blend'
  ) {
    return orthoFam;
  }
  if (key === 'pathFill_4' || key === 'pathFill_5' || key.startsWith('dirt_')) return 'dirt';
  if (key === 'pathFill_6' || key === 'pathFill_7' || key.startsWith('cobble_')) return 'cobble';
  if (key === 'pathFill_8' || key === 'pathFill_11') return 'paving';
  if (key === 'pathFill_9' || key === 'pathFill_10' || key.startsWith('water_')) return 'water';
  if (key === 'pathFill_12' || key === 'pathFill_13' || key.startsWith('lava_')) return 'lava';
  return null;
}

function isBareGrassTileKey(key: string | null | undefined): boolean {
  if (!key) return true;
  return (
    key === 'pathFill_0' ||
    key === 'pathFill_1' ||
    key === 'pathFill_2' ||
    key === 'pathFill_3' ||
    key.startsWith('grass_')
  );
}

/**
 * Pure deterministic selector that enriches floor corridors, junctions, and shorelines
 * using scale-matched ortho-derived transition sprites across every terrain family.
 *
 * Returns `null` whenever no exact matching transition exists (for example multi-family
 * junctions, rotated mismatches, caps/isolated hubs, or blend tiles) so tiles never receive
 * cut-off or mismatched seams.
 *
 * Respects walls, voids, bridge/stair railings, and raised `pathEdge_*` terrain curbs
 * unless opened by a crossing `edgeStairs` doorway so seams never bleed through thin barriers.
 */
export function pickOrganicTransitionForCell(params: {
  floorTiles: readonly (readonly (string | null)[])[] | undefined;
  floorRotations?: readonly (readonly number[])[] | undefined;
  platformOverlays?: readonly (readonly (string | null)[])[] | undefined;
  edgeStairs?: readonly (readonly (number | null)[])[] | undefined;
  tiles: readonly (readonly TileType[])[];
  voidMask?: readonly (readonly boolean[])[] | undefined;
  x: number;
  y: number;
  mapSalt?: number;
}): OrganicTransitionPick | null {
  const { floorTiles, floorRotations, platformOverlays, edgeStairs, tiles, voidMask, x, y, mapSalt = 0 } = params;
  if (!floorTiles) return null;
  if (voidMask?.[y]?.[x]) return null;
  if (tiles[y]?.[x] === TileType.WALL) return null;
  const selfOverlay = platformOverlays?.[y]?.[x] ?? null;
  if (selfOverlay && (isBridgeFloorKey(selfOverlay) || isAnyStairsFloorKey(selfOverlay))) {
    return null;
  }

  const baseKey = floorTiles[y]?.[x] ?? null;
  if (!baseKey) return null;
  if (baseKey.startsWith('trans') || baseKey.startsWith('debris_')) return null;

  const fam = resolveTerrainFamily(baseKey);
  if (fam === 'blend') return null;

  const h = hashCell(x, y, mapSalt);
  const pct = h % 100;
  const rot = ((h >>> 8) & 3) as TransitionRotation;
  const selfRot = ((Math.trunc(floorRotations?.[y]?.[x] ?? 0) % 4) + 4) % 4;
  const isChannelSelf = fam === 'water' || fam === 'lava';
  const isWideOrFill =
    baseKey.startsWith('pathFill_') ||
    baseKey.includes('_w_') ||
    getOrthoFamilyFromKey(baseKey) === null;
  const isCapOrIso = baseKey.includes('_cap_') || baseKey.endsWith('_iso');
  const selfPorts = isWideOrFill ? 15 : getOrthoTilePorts(baseKey, selfRot);

  const canCrossAt = (nx: number, ny: number, dirBit: number): boolean => {
    if (ny < 0 || ny >= tiles.length || nx < 0 || nx >= (tiles[0]?.length ?? 0)) return false;
    if (voidMask?.[ny]?.[nx]) return false;
    if (tiles[ny]?.[nx] === TileType.WALL) return false;
    return !isSeparatedByTerrainEdge(
      floorTiles,
      floorRotations,
      platformOverlays,
      x,
      y,
      nx,
      ny,
      dirBit,
      edgeStairs,
      { ignoreRailedPlatforms: isChannelSelf }
    );
  };
  const famAt = (nx: number, ny: number, dirBit: number): TerrainSurfaceFamily | null =>
    canCrossAt(nx, ny, dirBit) ? resolveTerrainFamily(floorTiles[ny]?.[nx]) : null;
  const isBareGrassAt = (nx: number, ny: number, dirBit: number): boolean =>
    canCrossAt(nx, ny, dirBit) && isBareGrassTileKey(floorTiles[ny]?.[nx]);
  const isStoneFam = (f: TerrainSurfaceFamily | null): boolean => f === 'paving' || f === 'cobble';
  const isDirtFam = (f: TerrainSurfaceFamily | null): boolean => f === 'dirt' || f === 'blend';

  const nFam = famAt(x, y - 1, ORTHO_DIR_N);
  const eFam = famAt(x + 1, y, ORTHO_DIR_E);
  const sFam = famAt(x, y + 1, ORTHO_DIR_S);
  const wFam = famAt(x - 1, y, ORTHO_DIR_W);

  // 1. Water & Lava channels / solid liquid fills bordering land -> exact 1-side dock bank on open liquid edges
  // (Closed canal shores on 1-tile channels already carry natural grass margins matching their caps.)
  if ((fam === 'water' || fam === 'lava') && !isCapOrIso) {
    const isLava = fam === 'lava';
    const checkStoneSide = (sideFam: TerrainSurfaceFamily | null, dirBit: number): TransitionTileKey | null => {
      if (!isWideOrFill && (selfPorts & dirBit) === 0) return null;
      if (sideFam === 'paving') return isLava ? 'transLavaStoneBank' : 'transWaterStoneBank';
      if (sideFam === 'cobble') return isLava ? 'transLavaCobbleBank' : 'transWaterCobbleBank';
      return null;
    };
    const stoneN = checkStoneSide(nFam, ORTHO_DIR_N);
    const stoneE = checkStoneSide(eFam, ORTHO_DIR_E);
    const stoneS = checkStoneSide(sFam, ORTHO_DIR_S);
    const stoneW = checkStoneSide(wFam, ORTHO_DIR_W);
    const stoneCount = (stoneN ? 1 : 0) + (stoneE ? 1 : 0) + (stoneS ? 1 : 0) + (stoneW ? 1 : 0);
    if (stoneCount === 1) {
      if (stoneN && (sFam === fam || (eFam === fam && wFam === fam))) return { key: stoneN, rotation: 0 };
      if (stoneE && (wFam === fam || (nFam === fam && sFam === fam))) return { key: stoneE, rotation: 1 };
      if (stoneS && (nFam === fam || (eFam === fam && wFam === fam))) return { key: stoneS, rotation: 2 };
      if (stoneW && (eFam === fam || (nFam === fam && sFam === fam))) return { key: stoneW, rotation: 3 };
    }
    if (stoneCount === 0 && isWideOrFill) {
      const dirtN = isDirtFam(nFam);
      const dirtE = isDirtFam(eFam);
      const dirtS = isDirtFam(sFam);
      const dirtW = isDirtFam(wFam);
      const dirtCount = (dirtN ? 1 : 0) + (dirtE ? 1 : 0) + (dirtS ? 1 : 0) + (dirtW ? 1 : 0);
      if (dirtCount === 1) {
        const dirtBank: TransitionTileKey = isLava ? 'transLavaDirtBank' : 'transWaterDirtBank';
        if (dirtN && (sFam === fam || (eFam === fam && wFam === fam))) return { key: dirtBank, rotation: 0 };
        if (dirtE && (wFam === fam || (nFam === fam && sFam === fam))) return { key: dirtBank, rotation: 1 };
        if (dirtS && (nFam === fam || (eFam === fam && wFam === fam))) return { key: dirtBank, rotation: 2 };
        if (dirtW && (eFam === fam || (nFam === fam && sFam === fam))) return { key: dirtBank, rotation: 3 };
      }
    }
    return null;
  }

  // 2. Paving transitions: exact single-side cobble<->paving / paving<->dirt, wide grass edges, oriented moss corners, cracks
  if (fam === 'paving' && !isCapOrIso) {
    const isCobble = [nFam === 'cobble', eFam === 'cobble', sFam === 'cobble', wFam === 'cobble'];
    const isDirt = [isDirtFam(nFam), isDirtFam(eFam), isDirtFam(sFam), isDirtFam(wFam)];
    const isPav = [nFam === 'paving', eFam === 'paving', sFam === 'paving', wFam === 'paving'];
    const cobbleCount = isCobble.filter(Boolean).length;
    const dirtCount = isDirt.filter(Boolean).length;
    const pavCount = isPav.filter(Boolean).length;
    const hasLiquidNeighbor = nFam === 'water' || nFam === 'lava' || eFam === 'water' || eFam === 'lava' || sFam === 'water' || sFam === 'lava' || wFam === 'water' || wFam === 'lava';

    // Only emit single-side seam when there is strictly ONE differing road neighbor and the port is open.
    // Multi-neighbor junctions return null so symmetric border blending in floorSpriteRegistry handles all sides cleanly.
    if (cobbleCount === 1 && dirtCount === 0 && !hasLiquidNeighbor) {
      if (isCobble[3] && (selfPorts & ORTHO_DIR_W) !== 0) return { key: 'transCobblePaving', rotation: 0 };
      if (isCobble[0] && (selfPorts & ORTHO_DIR_N) !== 0) return { key: 'transCobblePaving', rotation: 1 };
      if (isCobble[1] && (selfPorts & ORTHO_DIR_E) !== 0) return { key: 'transCobblePaving', rotation: 2 };
      if (isCobble[2] && (selfPorts & ORTHO_DIR_S) !== 0) return { key: 'transCobblePaving', rotation: 3 };
    }

    if (dirtCount === 1 && cobbleCount === 0 && !hasLiquidNeighbor) {
      if (isDirt[2] && (selfPorts & ORTHO_DIR_S) !== 0) return { key: 'transPavingDirt', rotation: 0 };
      if (isDirt[3] && (selfPorts & ORTHO_DIR_W) !== 0) return { key: 'transPavingDirt', rotation: 1 };
      if (isDirt[0] && (selfPorts & ORTHO_DIR_N) !== 0) return { key: 'transPavingDirt', rotation: 2 };
      if (isDirt[1] && (selfPorts & ORTHO_DIR_E) !== 0) return { key: 'transPavingDirt', rotation: 3 };
    }

    // Only soften a grass edge on wide/solid paving tiles where the outer side is genuinely bare grass.
    if (isWideOrFill && pavCount === 3 && cobbleCount === 0 && dirtCount === 0 && pct < 42) {
      if (!isPav[2] && isBareGrassAt(x, y + 1, ORTHO_DIR_S)) {
        return { key: 'transPavingGrassEdge', rotation: 0 };
      }
      if (!isPav[3] && isBareGrassAt(x - 1, y, ORTHO_DIR_W)) {
        return { key: 'transPavingGrassEdge', rotation: 1 };
      }
      if (!isPav[0] && isBareGrassAt(x, y - 1, ORTHO_DIR_N)) {
        return { key: 'transPavingGrassEdge', rotation: 2 };
      }
      if (!isPav[1] && isBareGrassAt(x + 1, y, ORTHO_DIR_E)) {
        return { key: 'transPavingGrassEdge', rotation: 3 };
      }
    }

    if (pavCount === 4) {
      // transPavingCornerMoss places moss at SW (rot=0); rotate CW: SW->0, NW->1, NE->2, SE->3
      const missingCorners: TransitionRotation[] = [];
      if (famAt(x - 1, y + 1, 0) !== 'paving') missingCorners.push(0);
      if (famAt(x - 1, y - 1, 0) !== 'paving') missingCorners.push(1);
      if (famAt(x + 1, y - 1, 0) !== 'paving') missingCorners.push(2);
      if (famAt(x + 1, y + 1, 0) !== 'paving') missingCorners.push(3);
      if (missingCorners.length > 0 && pct < 45) {
        const pickedCorner = missingCorners[(h >>> 8) % missingCorners.length];
        return { key: 'transPavingCornerMoss', rotation: pickedCorner };
      }
      if (pct < 18) return { key: 'transMossCracks', rotation: rot };
    }
    return null;
  }

  // 3. Cobble weathering (inter-terrain cobble<->dirt seams are blended symmetrically at the tile border)
  if (fam === 'cobble' && !isCapOrIso) {
    const allOpenLand =
      (isStoneFam(nFam) || isDirtFam(nFam)) &&
      (isStoneFam(eFam) || isDirtFam(eFam)) &&
      (isStoneFam(sFam) || isDirtFam(sFam)) &&
      (isStoneFam(wFam) || isDirtFam(wFam));
    if (allOpenLand && pct < 16) {
      return { key: 'transCobbleMossWeather', rotation: rot };
    }
    return null;
  }

  // 4. Dirt corridors & open dirt plazas (cross-terrain seams handled symmetrically on the shared border)
  if (fam === 'dirt' && !isCapOrIso) {
    const isWideInterior =
      nFam === 'dirt' && eFam === 'dirt' && sFam === 'dirt' && wFam === 'dirt';
    if (isWideInterior) {
      if (pct < 16) return { key: 'transLeavesPebbles', rotation: rot };
      if (pct < 26) return { key: 'transDirtGrass_island', rotation: rot };
      return null;
    }
    if (isWideOrFill) return null;

    // Straight dirt corridors: derive orientation from actual rotated ports (not raw tile key)
    if (
      selfPorts === (ORTHO_DIR_E | ORTHO_DIR_W) &&
      nFam === null &&
      sFam === null &&
      pct < 40
    ) {
      return { key: 'transGrassDirt_edge', rotation: (h & 1) === 0 ? 0 : 2 };
    }
    if (
      selfPorts === (ORTHO_DIR_N | ORTHO_DIR_S) &&
      eFam === null &&
      wFam === null &&
      pct < 40
    ) {
      return { key: 'transGrassDirt_edge', rotation: (h & 1) === 0 ? 1 : 3 };
    }

    // Sharp 2-way dirt corners: verify actual rotated ports match the two open neighbor directions
    if (pct < 44) {
      if (
        selfPorts === (ORTHO_DIR_E | ORTHO_DIR_S) &&
        isDirtFam(eFam) &&
        isDirtFam(sFam) &&
        nFam === null &&
        wFam === null
      ) {
        return { key: 'transGrassDirt_corner', rotation: 0 };
      }
      if (
        selfPorts === (ORTHO_DIR_S | ORTHO_DIR_W) &&
        isDirtFam(sFam) &&
        isDirtFam(wFam) &&
        nFam === null &&
        eFam === null
      ) {
        return { key: 'transGrassDirt_corner', rotation: 1 };
      }
      if (
        selfPorts === (ORTHO_DIR_N | ORTHO_DIR_W) &&
        isDirtFam(nFam) &&
        isDirtFam(wFam) &&
        eFam === null &&
        sFam === null
      ) {
        return { key: 'transGrassDirt_corner', rotation: 2 };
      }
      if (
        selfPorts === (ORTHO_DIR_N | ORTHO_DIR_E) &&
        isDirtFam(nFam) &&
        isDirtFam(eFam) &&
        wFam === null &&
        sFam === null
      ) {
        return { key: 'transGrassDirt_corner', rotation: 3 };
      }
    }
    return null;
  }

  // 5. Bare grass fills (`pathFill_0..3`) -> subtle organic pebbles/dirt flecks matching scale
  if (
    baseKey === 'pathFill_0' ||
    baseKey === 'pathFill_1' ||
    baseKey === 'pathFill_2' ||
    baseKey === 'pathFill_3'
  ) {
    if (pct < 18) return { key: 'transDirtPebbles', rotation: rot };
  }

  return null;
}

function rotatePortsCW(mask: number, rotation = 0): number {
  const turns = ((Math.trunc(rotation) % 4) + 4) % 4;
  let out = mask & 15;
  for (let i = 0; i < turns; i += 1) {
    let next = 0;
    if (out & 1) next |= 2;
    if (out & 2) next |= 4;
    if (out & 4) next |= 8;
    if (out & 8) next |= 1;
    out = next;
  }
  return out;
}

/**
 * Returns the directional connection bitmask (`1=N, 2=E, 4=S, 8=W`) that an adjacent
 * road/water/lava autotile should snap to when touching a painted transition tile.
 */
export function getTransitionConnectMaskForFamily(
  neighborFamily: 'water' | 'lava' | 'dirt' | 'cobble' | 'paving' | 'blend',
  key: string | null | undefined,
  rotation = 0
): number {
  if (!key) return 0;
  if (neighborFamily === 'water') {
    switch (key) {
      case 'transWaterCap_n':
        return rotatePortsCW(1, rotation);
      case 'transWaterCap_e':
        return rotatePortsCW(2, rotation);
      case 'transWaterCap_s':
        return rotatePortsCW(4, rotation);
      case 'transWaterCap_w':
        return rotatePortsCW(8, rotation);
      case 'transWaterStoneBank':
      case 'transWaterCobbleBank':
      case 'transWaterDirtBank':
        return rotatePortsCW(2 | 4 | 8, rotation);
      default:
        return 0;
    }
  }
  if (neighborFamily === 'lava') {
    switch (key) {
      case 'transLavaCap_n':
        return rotatePortsCW(1, rotation);
      case 'transLavaCap_e':
        return rotatePortsCW(2, rotation);
      case 'transLavaCap_s':
        return rotatePortsCW(4, rotation);
      case 'transLavaCap_w':
        return rotatePortsCW(8, rotation);
      case 'transLavaStoneBank':
      case 'transLavaCobbleBank':
      case 'transLavaDirtBank':
        return rotatePortsCW(2 | 4 | 8, rotation);
      default:
        return 0;
    }
  }
  // Road / land families (`dirt`, `cobble`, `paving`, `blend`)
  switch (key) {
    case 'transGrassDirt_edge':
      return rotatePortsCW(2 | 8, rotation);
    case 'transGrassDirt_corner':
      // Baked from pathDirt_2 (open E|S)
      return rotatePortsCW(2 | 4, rotation);
    case 'transDirtGrass_island':
    case 'transMossCracks':
    case 'transCobbleMossWeather':
    case 'transLeavesPebbles':
    case 'transShallowPuddle':
      return 15;
    case 'transPavingDirt':
    case 'transCobbleDirt':
      return neighborFamily === 'dirt'
        ? rotatePortsCW(4, rotation)
        : rotatePortsCW(1 | 2 | 8, rotation);
    case 'transCobblePaving':
      return neighborFamily === 'cobble'
        ? rotatePortsCW(8, rotation)
        : rotatePortsCW(1 | 2 | 4, rotation);
    case 'transPavingCornerMoss':
      return 15;
    case 'transPavingGrassEdge':
    case 'transCobbleGrassEdge':
      return rotatePortsCW(1 | 2 | 8, rotation);
    case 'transWaterStoneBank':
    case 'transWaterCobbleBank':
    case 'transWaterDirtBank':
    case 'transLavaStoneBank':
    case 'transLavaCobbleBank':
    case 'transLavaDirtBank':
      return rotatePortsCW(1, rotation);
    default:
      return 0;
  }
}

const spriteCache = new Map<TransitionTileKey, HTMLCanvasElement>();
const themedSpriteCache = new Map<string, HTMLCanvasElement>();
const overlaySpriteCache = new Map<TransitionTileKey, HTMLCanvasElement>();
const themedOverlaySpriteCache = new Map<string, HTMLCanvasElement>();
const dataUrlCache = new Map<TransitionTileKey, string>();
const themedDataUrlCache = new Map<string, string>();
let atlasVersion = 0;
let loaderInitialized = false;
const versionListeners = new Set<() => void>();

export function getTransitionTilesetVersion(): number {
  return atlasVersion;
}

export function subscribeTransitionTilesetLoaded(listener: () => void): () => void {
  versionListeners.add(listener);
  return () => {
    versionListeners.delete(listener);
  };
}

function makeCanvas(w: number, h: number): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) throw new Error('Unable to create 2D canvas context for terrainTransitionsAtlas');
  return { canvas, ctx };
}

function getRawSpritePixels(key: OrthoTileKey): Uint8ClampedArray | null {
  const sprite = getRawOrthoTileSprite(key);
  if (!sprite) return null;
  const ctx = sprite.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  return ctx.getImageData(0, 0, TILE_SIZE, TILE_SIZE).data;
}

function smoothAlpha(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / Math.max(0.0001, edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function waveOffset(coord: number, seed: number, amp = 3.2): number {
  return (
    Math.sin(coord * 0.42 + seed * 1.7) * (amp * 0.55) +
    Math.cos(coord * 0.91 - seed * 0.8) * (amp * 0.35) +
    Math.sin(coord * 1.63 + seed * 2.3) * (amp * 0.2)
  );
}

function blendPixelBuffers(
  base: Uint8ClampedArray,
  overlay: Uint8ClampedArray,
  maskFn: (x: number, y: number) => { alpha: number; rimShade?: number }
): HTMLCanvasElement {
  const { canvas, ctx } = makeCanvas(TILE_SIZE, TILE_SIZE);
  const out = ctx.createImageData(TILE_SIZE, TILE_SIZE);
  const od = out.data;

  for (let y = 0; y < TILE_SIZE; y += 1) {
    for (let x = 0; x < TILE_SIZE; x += 1) {
      const idx = (y * TILE_SIZE + x) * 4;
      const { alpha, rimShade = 1 } = maskFn(x, y);
      const t = Math.max(0, Math.min(1, alpha));
      const inv = 1 - t;
      const r = (base[idx] * inv + overlay[idx] * t) * rimShade;
      const g = (base[idx + 1] * inv + overlay[idx + 1] * t) * rimShade;
      const b = (base[idx + 2] * inv + overlay[idx + 2] * t) * rimShade;
      const a = Math.max(base[idx + 3], Math.round(overlay[idx + 3] * t));
      od[idx] = Math.max(0, Math.min(255, Math.round(r)));
      od[idx + 1] = Math.max(0, Math.min(255, Math.round(g)));
      od[idx + 2] = Math.max(0, Math.min(255, Math.round(b)));
      od[idx + 3] = a;
    }
  }
  ctx.putImageData(out, 0, 0);
  return canvas;
}

/**
 * Builds an alpha-transparent overlay canvas containing only the transition feature pixels
 * (and optional darkening rim shadow) so base autotiles retain their real bevels, joints, and ripples.
 */
function buildOverlayPixelBuffer(
  overlay: Uint8ClampedArray,
  maskFn: (x: number, y: number) => { alpha: number; rimShade?: number }
): HTMLCanvasElement {
  const { canvas, ctx } = makeCanvas(TILE_SIZE, TILE_SIZE);
  const out = ctx.createImageData(TILE_SIZE, TILE_SIZE);
  const od = out.data;

  for (let y = 0; y < TILE_SIZE; y += 1) {
    for (let x = 0; x < TILE_SIZE; x += 1) {
      const idx = (y * TILE_SIZE + x) * 4;
      const { alpha, rimShade = 1 } = maskFn(x, y);
      const t = Math.max(0, Math.min(1, alpha));
      const shadeStrength = Math.max(0, Math.min(1, 1 - rimShade));
      if (t <= 0.002 && shadeStrength <= 0.002) continue;

      if (t <= 0.002) {
        // Pure edge-shadow darkening rim over preserved base pixels
        od[idx] = 18;
        od[idx + 1] = 20;
        od[idx + 2] = 24;
        od[idx + 3] = Math.round(shadeStrength * 255);
      } else {
        const outA = Math.min(1, t + (1 - t) * shadeStrength);
        const shadeMix = outA > 0 ? (t * rimShade) / outA : 1;
        const ovSrcA = overlay[idx + 3] / 255;
        od[idx] = Math.max(0, Math.min(255, Math.round(overlay[idx] * shadeMix + 18 * (1 - t) * (shadeStrength / outA))));
        od[idx + 1] = Math.max(0, Math.min(255, Math.round(overlay[idx + 1] * shadeMix + 20 * (1 - t) * (shadeStrength / outA))));
        od[idx + 2] = Math.max(0, Math.min(255, Math.round(overlay[idx + 2] * shadeMix + 24 * (1 - t) * (shadeStrength / outA))));
        od[idx + 3] = Math.max(0, Math.min(255, Math.round(outA * ovSrcA * 255)));
      }
    }
  }
  ctx.putImageData(out, 0, 0);
  return canvas;
}

function cloneOrthoCanvas(key: OrthoTileKey): HTMLCanvasElement | null {
  const src = getRawOrthoTileSprite(key);
  if (!src) return null;
  const { canvas, ctx } = makeCanvas(TILE_SIZE, TILE_SIZE);
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(src, 0, 0, TILE_SIZE, TILE_SIZE);
  return canvas;
}

function bakeTransitionsFromOrthoAtlas(): void {
  const grass0 = getRawSpritePixels('pathFill_0');
  const grass1 = getRawSpritePixels('pathFill_1');
  const dirt0 = getRawSpritePixels('pathFill_4');
  const dirtLight = getRawSpritePixels('pathFill_5');
  const cobble0 = getRawSpritePixels('pathFill_6');
  const cobbleLight = getRawSpritePixels('pathFill_7');
  const paving0 = getRawSpritePixels('pathFill_8');
  const water0 = getRawSpritePixels('pathFill_9');
  const lava0 = getRawSpritePixels('pathFill_12');
  const dirtCorr = getRawSpritePixels('pathDirt_0');
  const dirtTurn = getRawSpritePixels('pathDirt_2');

  if (
    !grass0 ||
    !grass1 ||
    !dirt0 ||
    !dirtLight ||
    !cobble0 ||
    !cobbleLight ||
    !paving0 ||
    !water0 ||
    !lava0 ||
    !dirtCorr ||
    !dirtTurn
  ) {
    return;
  }

  const S = TILE_SIZE;
  const setSprite = (key: TransitionTileKey, canvas: HTMLCanvasElement | null) => {
    if (canvas) spriteCache.set(key, canvas);
  };
  const setPair = (
    key: TransitionTileKey,
    base: Uint8ClampedArray,
    overlay: Uint8ClampedArray,
    maskFn: (x: number, y: number) => { alpha: number; rimShade?: number }
  ) => {
    spriteCache.set(key, blendPixelBuffers(base, overlay, maskFn));
    overlaySpriteCache.set(key, buildOverlayPixelBuffer(overlay, maskFn));
  };

  // Water & Lava end-caps and ponds strictly from real ortho liquid cap/iso sprites
  setSprite('transWaterCap_n', cloneOrthoCanvas('pathWater_cap_n'));
  setSprite('transWaterCap_e', cloneOrthoCanvas('pathWater_cap_e'));
  setSprite('transWaterCap_s', cloneOrthoCanvas('pathWater_cap_s'));
  setSprite('transWaterCap_w', cloneOrthoCanvas('pathWater_cap_w'));
  setSprite('transWaterPond', cloneOrthoCanvas('pathWater_iso'));
  setSprite('transLavaCap_n', cloneOrthoCanvas('pathLava_cap_n'));
  setSprite('transLavaCap_e', cloneOrthoCanvas('pathLava_cap_e'));
  setSprite('transLavaCap_s', cloneOrthoCanvas('pathLava_cap_s'));
  setSprite('transLavaCap_w', cloneOrthoCanvas('pathLava_cap_w'));
  setSprite('transLavaPond', cloneOrthoCanvas('pathLava_iso'));

  // Organic grass <-> dirt transitions built directly from pathDirt & pathFill pixels
  setSprite(
    'transGrassDirt_edge',
    blendPixelBuffers(dirtCorr, grass0, (x, y) => {
      const wave = waveOffset(x, 11, 2.2);
      const topGrass = y < 10 + wave;
      const botGrass = y > S - 10 + waveOffset(x, 19, 2.2);
      return { alpha: topGrass || botGrass ? 0.92 : 0 };
    })
  );
  setSprite(
    'transGrassDirt_corner',
    blendPixelBuffers(dirtTurn, grass0, (x, y) => {
      // pathDirt_2 (E|S) has its outer grass corner at top-left (x < 22, y < 22); keep E and S road exits open
      const d = Math.hypot(x - 32, y - 32);
      const fringe = d > 27 + waveOffset(x + y, 3, 2.0) && x < 22 && y < 22;
      return { alpha: fringe ? 0.72 : 0 };
    })
  );
  setPair('transDirtGrass_island', dirt0, grass0, (x, y) => {
    const d = Math.hypot(x - 23.5, y - 23.5) + waveOffset(Math.atan2(y - 23.5, x - 23.5) * 14, 7, 2.6);
    const alpha = 1 - smoothAlpha(8, 13.5, d);
    const rim = d >= 11 && d <= 14.5 ? 0.9 : 1;
    return { alpha, rimShade: rim };
  });
  setSprite(
    'transDirtPebbles',
    blendPixelBuffers(grass0, dirtLight, (x, y) => {
      const spot1 = Math.hypot(x - 13, y - 14) + waveOffset(x + y, 5, 1.4);
      const spot2 = Math.hypot(x - 33, y - 30) + waveOffset(x - y, 9, 1.4);
      const spot3 = Math.hypot(x - 25, y - 18) + waveOffset(y, 13, 1.2);
      const a = Math.max(1 - smoothAlpha(2.2, 5.2, spot1), 1 - smoothAlpha(2.5, 5.8, spot2), 1 - smoothAlpha(1.8, 4.2, spot3));
      return { alpha: a };
    })
  );

  // Stone paving <-> dirt (crisp serrated 5px border so stones never smear)
  setPair('transPavingDirt', paving0, dirt0, (x, y) => {
    const startY = S - 5.5 + waveOffset(x, 21, 1.5);
    const t = y >= startY ? smoothAlpha(startY, S - 0.5, y) : 0;
    const dither = (((x * 3 + y * 5) & 3) + 0.5) / 4;
    const alpha = t > 0.65 ? 0.86 : t > 0.25 && dither < t * 1.15 ? 0.78 : 0;
    return { alpha };
  });

  // Cobble (left W) <-> Paving (right E) near West border
  setPair('transCobblePaving', paving0, cobble0, (x, y) => {
    const endX = 5.5 + waveOffset(y, 31, 1.5);
    const t = x <= endX ? 1 - smoothAlpha(0, endX, x) : 0;
    const dither = (((x * 3 + y * 5) & 3) + 0.5) / 4;
    const alpha = t > 0.65 ? 0.86 : t > 0.25 && dither < t * 1.15 ? 0.78 : 0;
    return { alpha };
  });

  // Cobble (top N) <-> Dirt (bottom S) near South border
  setPair('transCobbleDirt', cobble0, dirt0, (x, y) => {
    const startY = S - 5.5 + waveOffset(x, 41, 1.5);
    const t = y >= startY ? smoothAlpha(startY, S - 0.5, y) : 0;
    const dither = (((x * 3 + y * 5) & 3) + 0.5) / 4;
    const alpha = t > 0.65 ? 0.86 : t > 0.25 && dither < t * 1.15 ? 0.78 : 0;
    return { alpha };
  });

  // Paving corner moss & grass edge (SW corner at rot=0)
  setPair('transPavingCornerMoss', paving0, grass1, (x, y) => {
    const d = Math.hypot(x - 6, y - 41) + waveOffset(x - y, 17, 2.2);
    return { alpha: (1 - smoothAlpha(7, 13, d)) * 0.88 };
  });
  setPair('transPavingGrassEdge', paving0, grass1, (x, y) => {
    const seam = S - 11 + waveOffset(x, 29, 2.8);
    const alpha = smoothAlpha(seam - 2.0, seam + 2.2, y);
    const rim = Math.abs(y - seam) < 1.5 ? 0.88 : 1;
    return { alpha, rimShade: rim };
  });
  setPair('transCobbleGrassEdge', cobble0, grass1, (x, y) => {
    const seam = S - 11 + waveOffset(x, 37, 2.8);
    const alpha = smoothAlpha(seam - 2.0, seam + 2.2, y);
    const rim = Math.abs(y - seam) < 1.5 ? 0.88 : 1;
    return { alpha, rimShade: rim };
  });

  // Shoreline embankment builder (compact N dock/bank rim over water or lava matching slim autotile shore width)
  const setBankPair = (
    key: TransitionTileKey,
    dryPixels: Uint8ClampedArray,
    liquidPixels: Uint8ClampedArray,
    seed: number,
    isLava: boolean
  ) => {
    setPair(key, liquidPixels, dryPixels, (x, y) => {
      const bankLine = 5.5 + waveOffset(x, seed, 1.4);
      const alpha = 1 - smoothAlpha(bankLine - 1.1, bankLine + 1.2, y);
      const onRim = y >= bankLine - 1.1 && y <= bankLine + 1.8;
      const rim = onRim ? (isLava ? 0.76 : 0.82) : 1;
      return { alpha, rimShade: rim };
    });
  };

  setBankPair('transWaterStoneBank', paving0, water0, 51, false);
  setBankPair('transWaterCobbleBank', cobble0, water0, 53, false);
  setBankPair('transWaterDirtBank', dirt0, water0, 57, false);
  setBankPair('transLavaStoneBank', paving0, lava0, 61, true);
  setBankPair('transLavaCobbleBank', cobble0, lava0, 63, true);
  setBankPair('transLavaDirtBank', dirt0, lava0, 67, true);

  // Subtle surface weathering details matched strictly to ortho stone/cobble/dirt scale
  setPair('transCobbleMossWeather', cobble0, grass1, (x, y) => {
    const m1 = Math.hypot(x - 14, y - 18) + waveOffset(x, 71, 1.1);
    const m2 = Math.hypot(x - 34, y - 32) + waveOffset(y, 73, 1.1);
    const a = Math.max(1 - smoothAlpha(1.6, 3.8, m1), 1 - smoothAlpha(1.4, 3.4, m2)) * 0.72;
    return { alpha: a };
  });
  setPair('transMossCracks', paving0, grass1, (x, y) => {
    const m1 = Math.hypot(x - 24, y - 15) + waveOffset(x, 79, 0.9);
    const m2 = Math.hypot(x - 12, y - 35) + waveOffset(y, 83, 0.9);
    const a = Math.max(1 - smoothAlpha(1.4, 3.4, m1), 1 - smoothAlpha(1.4, 3.2, m2)) * 0.68;
    return { alpha: a };
  });
  setPair('transLeavesPebbles', dirt0, cobbleLight, (x, y) => {
    const p1 = Math.hypot(x - 16, y - 17);
    const p2 = Math.hypot(x - 31, y - 28);
    const p3 = Math.hypot(x - 21, y - 36);
    const a = Math.max(1 - smoothAlpha(1.6, 3.5, p1), 1 - smoothAlpha(1.8, 3.8, p2), 1 - smoothAlpha(1.3, 3.0, p3)) * 0.85;
    return { alpha: a };
  });
  setPair('transShallowPuddle', dirt0, water0, (x, y) => {
    const dx = (x - 24) / 1.18;
    const dy = (y - 24) / 0.88;
    const d = Math.hypot(dx, dy) + waveOffset(Math.atan2(dy, dx) * 12, 91, 2.1);
    const alpha = (1 - smoothAlpha(6.5, 10.5, d)) * 0.86;
    const rim = d >= 8.5 && d <= 11.5 ? 0.86 : 1;
    return { alpha, rimShade: rim };
  });

  dataUrlCache.clear();
  themedSpriteCache.clear();
  themedOverlaySpriteCache.clear();
  themedDataUrlCache.clear();
  atlasVersion += 1;
  for (const listener of versionListeners) {
    listener();
  }
}

function ensureTransitionTilesetLoaded(): void {
  if (typeof document === 'undefined') return;
  if (!loaderInitialized) {
    loaderInitialized = true;
    subscribeOrthoTilesetLoaded(() => {
      try {
        bakeTransitionsFromOrthoAtlas();
      } catch {
        // Gracefully ignore in non-DOM test environments
      }
    });
  }
  if (spriteCache.size === 0 && getOrthoTilesetVersion() > 0) {
    try {
      bakeTransitionsFromOrthoAtlas();
    } catch {
      // Ignore
    }
  }
}

function getRemapOptionsForTransitionKey(key: TransitionTileKey): FloorPixelRemapOptions {
  const region = REGION_BY_KEY.get(key);
  return {
    preserveLava: Boolean(region?.isLavaRemap),
    isWaterTile: Boolean(region?.isWaterTile),
    isWoodTile: false,
  };
}

function getTransitionTileSprite(
  key: TransitionTileKey,
  floorTheme: WallThemeId = 'stone'
): HTMLCanvasElement | null {
  ensureTransitionTilesetLoaded();
  const base = spriteCache.get(key) ?? null;
  if (!base || floorTheme === 'stone') return base;
  const cacheKey = `${floorTheme}|${key}`;
  const cached = themedSpriteCache.get(cacheKey);
  if (cached) return cached;
  const baked = bakeRemappedFloorCanvas(base, floorTheme, getRemapOptionsForTransitionKey(key));
  themedSpriteCache.set(cacheKey, baked);
  return baked;
}

export function getTransitionTileDataUrl(
  key: TransitionTileKey,
  floorTheme: WallThemeId = 'stone'
): string | null {
  const sprite = getTransitionTileSprite(key, floorTheme);
  if (!sprite) return null;
  if (floorTheme === 'stone') {
    const existing = dataUrlCache.get(key);
    if (existing) return existing;
    try {
      const url = sprite.toDataURL('image/png');
      dataUrlCache.set(key, url);
      return url;
    } catch {
      return null;
    }
  }
  const cacheKey = `${floorTheme}|${key}`;
  const existing = themedDataUrlCache.get(cacheKey);
  if (existing) return existing;
  try {
    const url = sprite.toDataURL('image/png');
    themedDataUrlCache.set(cacheKey, url);
    return url;
  } catch {
    return null;
  }
}

function getTransitionOverlaySprite(
  key: TransitionTileKey,
  floorTheme: WallThemeId = 'stone'
): HTMLCanvasElement | null {
  ensureTransitionTilesetLoaded();
  const base = overlaySpriteCache.get(key) ?? null;
  if (!base || floorTheme === 'stone') return base;
  const cacheKey = `${floorTheme}|${key}`;
  const cached = themedOverlaySpriteCache.get(cacheKey);
  if (cached) return cached;
  const baked = bakeRemappedFloorCanvas(base, floorTheme, getRemapOptionsForTransitionKey(key));
  themedOverlaySpriteCache.set(cacheKey, baked);
  return baked;
}

export function drawTransitionTileSprite2D(
  ctx: CanvasRenderingContext2D,
  key: TransitionTileKey,
  pxX: number,
  pyY: number,
  rotation = 0,
  size = TILE_SIZE,
  floorTheme: WallThemeId = 'stone'
): boolean {
  const sprite = getTransitionTileSprite(key, floorTheme);
  if (!sprite) return false;
  const turns = ((Math.trunc(rotation) % 4) + 4) % 4;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  if (turns === 0) {
    ctx.drawImage(sprite, Math.round(pxX), Math.round(pyY), size, size);
  } else {
    const cx = Math.round(pxX) + size / 2;
    const cy = Math.round(pyY) + size / 2;
    ctx.translate(cx, cy);
    ctx.rotate((turns * Math.PI) / 2);
    ctx.drawImage(sprite, -size / 2, -size / 2, size, size);
  }
  ctx.restore();
  return true;
}

/**
 * Draws only the alpha-transparent overlay patch/seam/embankment of a transition sprite
 * so underlying base autotile pixels remain preserved. Returns false when no overlay sprite exists.
 */
export function drawTransitionOverlaySprite2D(
  ctx: CanvasRenderingContext2D,
  key: TransitionTileKey,
  pxX: number,
  pyY: number,
  rotation = 0,
  size = TILE_SIZE,
  floorTheme: WallThemeId = 'stone'
): boolean {
  const sprite = getTransitionOverlaySprite(key, floorTheme);
  if (!sprite) return false;
  const turns = ((Math.trunc(rotation) % 4) + 4) % 4;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  if (turns === 0) {
    ctx.drawImage(sprite, Math.round(pxX), Math.round(pyY), size, size);
  } else {
    const cx = Math.round(pxX) + size / 2;
    const cy = Math.round(pyY) + size / 2;
    ctx.translate(cx, cy);
    ctx.rotate((turns * Math.PI) / 2);
    ctx.drawImage(sprite, -size / 2, -size / 2, size, size);
  }
  ctx.restore();
  return true;
}
