import { TILE_SIZE, TileType, type WallThemeId } from '../game/types';
import { type FloorPixelRemapOptions } from '../game/floorBiomePalette';
import { bakeRemappedFloorCanvas } from './biomeFloorCanvas';
import {
  getOrthoFamilyFromKey,
  remapWaterCanvasToLava,
} from './orthogonalAutotileAtlas';

export type TransitionRotation = 0 | 1 | 2 | 3;

export const TRANSITION_TILESET_ASSET_PATH = 'assets/sprites/terrain_transitions_sheet.jpg';
export const TRANSITION_TILESET_WIDTH = 1024;
export const TRANSITION_TILESET_HEIGHT = 1024;
export const TRANSITION_TILESET_VERSION = '1.0.0';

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
  | 'transPavingCornerMoss'
  | 'transPavingGrassEdge'
  | 'transWaterStoneBank'
  | 'transMossCracks'
  | 'transLeavesPebbles'
  | 'transShallowPuddle';

export interface TransitionTileRegion {
  key: TransitionTileKey;
  category: TransitionTileCategory;
  row: number;
  col: number;
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
  /** Optional 90° clockwise turn applied when baking derived keys (e.g. W end-cap from E). */
  bakeRotation?: TransitionRotation;
  /** When true, water pixels are remapped into molten lava using the shared lava palette. */
  isLavaRemap?: boolean;
  /** When true, blue water tones remain intact during biome floor palette remapping. */
  isWaterTile?: boolean;
}

/**
 * Exact pixel-verified 4x4 cell inner bounds measured directly on
 * `public/assets/sprites/terrain_transitions_sheet.jpg` (1024x1024).
 * Inset slightly deeper inside each slot to eliminate every dark frame & JPEG edge halo.
 */
const COLS: readonly { x: number; w: number }[] = [
  { x: 32, w: 215 },
  { x: 281, w: 214 },
  { x: 529, w: 214 },
  { x: 777, w: 216 },
];

const ROWS: readonly { y: number; h: number }[] = [
  { y: 32, h: 215 },
  { y: 280, h: 216 },
  { y: 529, h: 219 },
  { y: 782, h: 212 },
];

function makeRegion(
  key: TransitionTileKey,
  category: TransitionTileCategory,
  row: number,
  col: number,
  label: string,
  extra: Partial<Pick<TransitionTileRegion, 'bakeRotation' | 'isLavaRemap' | 'isWaterTile'>> = {}
): TransitionTileRegion {
  return {
    key,
    category,
    row,
    col,
    label,
    x: COLS[col].x,
    y: ROWS[row].y,
    w: COLS[col].w,
    h: ROWS[row].h,
    ...extra,
  };
}

export const TERRAIN_TRANSITION_REGIONS: readonly TransitionTileRegion[] = [
  // Row 0: Real rounded water end-caps + natural pond (and matching lava remaps)
  makeRegion('transWaterCap_n', 'agua', 0, 0, 'Cabo agua N', { isWaterTile: true }),
  makeRegion('transWaterCap_e', 'agua', 0, 1, 'Cabo agua E', { isWaterTile: true }),
  makeRegion('transWaterCap_s', 'agua', 0, 2, 'Cabo agua S', { isWaterTile: true }),
  makeRegion('transWaterCap_w', 'agua', 0, 1, 'Cabo agua O', { isWaterTile: true, bakeRotation: 2 }),
  makeRegion('transWaterPond', 'agua', 0, 3, 'Estanque natural', { isWaterTile: true }),
  makeRegion('transLavaCap_n', 'agua', 0, 0, 'Cabo lava N', { isLavaRemap: true }),
  makeRegion('transLavaCap_e', 'agua', 0, 1, 'Cabo lava E', { isLavaRemap: true }),
  makeRegion('transLavaCap_s', 'agua', 0, 2, 'Cabo lava S', { isLavaRemap: true }),
  makeRegion('transLavaCap_w', 'agua', 0, 1, 'Cabo lava O', { isLavaRemap: true, bakeRotation: 2 }),
  makeRegion('transLavaPond', 'agua', 0, 3, 'Poza de lava', { isLavaRemap: true }),

  // Row 1: Organic grass <-> dirt transitions
  makeRegion('transGrassDirt_edge', 'tierra', 1, 0, 'Senda ondulada'),
  makeRegion('transGrassDirt_corner', 'tierra', 1, 1, 'Curva orgánica'),
  makeRegion('transDirtGrass_island', 'tierra', 1, 2, 'Islote de pasto'),
  makeRegion('transDirtPebbles', 'tierra', 1, 3, 'Pasto y guijarros'),

  // Row 2: Stone paving <-> dirt, cobble, moss & grass
  makeRegion('transPavingDirt', 'piedra', 2, 0, 'Losa a tierra'),
  makeRegion('transCobblePaving', 'piedra', 2, 1, 'Adoquín a losa'),
  makeRegion('transPavingCornerMoss', 'piedra', 2, 2, 'Cruce con musgo'),
  makeRegion('transPavingGrassEdge', 'piedra', 2, 3, 'Losa a pasto'),

  // Row 3: Shoreline, cracked stone, leaves & puddle details
  makeRegion('transWaterStoneBank', 'detalles', 3, 0, 'Muelle a agua', { isWaterTile: true }),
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

export function getTransitionTileRegion(key: TransitionTileKey): TransitionTileRegion | undefined {
  return REGION_BY_KEY.get(key);
}

export function getTransitionTileRegionsByCategory(
  category: TransitionTileCategory
): readonly TransitionTileRegion[] {
  return REGIONS_BY_CATEGORY.get(category) ?? [];
}

/**
 * Replaces composite 4-quadrant water/lava end-caps and isolated ponds with real
 * hand-drawn sprites from `terrain_transitions_sheet.jpg` when available.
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
  key: TransitionTileKey | 'debris_0' | 'debris_5' | 'debris_6' | 'debris_7' | 'cobble_9' | 'grass_1' | 'grass_2' | 'grass_10' | 'grass_11';
  rotation: TransitionRotation;
}

function hashCell(x: number, y: number, seed = 0): number {
  let h = (x * 374761393 + y * 668265263 + seed * 1442695041) | 0;
  h = ((h ^ (h >>> 13)) * 1274126177) | 0;
  return (h ^ (h >>> 16)) >>> 0;
}

/**
 * Pure deterministic selector that enriches straight/repetitive floor tiles with
 * matching real pixel-art transition sprites (dirt<->grass, paving<->dirt,
 * cobble<->paving, stone<->water bank, moss cracks, leaves, pebbles, puddles).
 *
 * Strictly skips walls, voids, cells under platform overlays (bridges/stairs/edges),
 * and any cell already painted manually with a `trans*` or `debris_*` sprite.
 */
export function pickOrganicTransitionForCell(params: {
  floorTiles: readonly (readonly (string | null)[])[] | undefined;
  platformOverlays?: readonly (readonly (string | null)[])[] | undefined;
  tiles: readonly (readonly TileType[])[];
  voidMask?: readonly (readonly boolean[])[] | undefined;
  x: number;
  y: number;
  mapSalt?: number;
}): OrganicTransitionPick | null {
  const { floorTiles, platformOverlays, tiles, voidMask, x, y, mapSalt = 0 } = params;
  if (!floorTiles) return null;
  if (voidMask?.[y]?.[x]) return null;
  if (tiles[y]?.[x] === TileType.WALL) return null;
  if (platformOverlays?.[y]?.[x]) return null;

  const baseKey = floorTiles[y]?.[x] ?? null;
  if (!baseKey) return null;
  if (baseKey.startsWith('trans') || baseKey.startsWith('debris_')) return null;

  const fam = getOrthoFamilyFromKey(baseKey);
  const h = hashCell(x, y, mapSalt);
  const pct = h % 100;
  const rot = ((h >>> 8) & 3) as TransitionRotation;

  const hasTerrainEdgeAt = (nx: number, ny: number): boolean => {
    const ov = platformOverlays?.[ny]?.[nx];
    if (ov && (ov.startsWith('pathEdge_') || ov.startsWith('pathBridge_') || ov.startsWith('pathStairs_') || ov.startsWith('pathWoodStairs_'))) {
      return ov.startsWith('pathEdge_');
    }
    const fl = floorTiles[ny]?.[nx];
    return Boolean(fl && fl.startsWith('pathEdge_'));
  };

  const openAt = (nx: number, ny: number): boolean => {
    if (ny < 0 || ny >= tiles.length || nx < 0 || nx >= (tiles[0]?.length ?? 0)) return false;
    if (voidMask?.[ny]?.[nx]) return false;
    if (tiles[ny]?.[nx] === TileType.WALL) return false;
    // Neighbors raised inside a terrace/terrain border must never leak transitions across the curb
    if (hasTerrainEdgeAt(nx, ny)) return false;
    return true;
  };
  const famAt = (nx: number, ny: number) =>
    openAt(nx, ny) ? getOrthoFamilyFromKey(floorTiles[ny]?.[nx]) : null;
  const isStoneFam = (f: ReturnType<typeof getOrthoFamilyFromKey>): boolean =>
    f === 'paving' || f === 'cobble';

  const nFam = famAt(x, y - 1);
  const eFam = famAt(x + 1, y);
  const sFam = famAt(x, y + 1);
  const wFam = famAt(x - 1, y);

  // 1. Water channel bordering stone paving/cobble on exactly one side -> real stone moat curb
  if (fam === 'water' && !baseKey.includes('_cap_') && baseKey !== 'pathWater_iso') {
    const stoneN = isStoneFam(nFam);
    const stoneE = isStoneFam(eFam);
    const stoneS = isStoneFam(sFam);
    const stoneW = isStoneFam(wFam);
    const count = (stoneN ? 1 : 0) + (stoneE ? 1 : 0) + (stoneS ? 1 : 0) + (stoneW ? 1 : 0);
    if (count === 1) {
      if (stoneN && (sFam === 'water' || (eFam === 'water' && wFam === 'water'))) {
        return { key: 'transWaterStoneBank', rotation: 0 };
      }
      if (stoneE && (wFam === 'water' || (nFam === 'water' && sFam === 'water'))) {
        return { key: 'transWaterStoneBank', rotation: 1 };
      }
      if (stoneS && (nFam === 'water' || (eFam === 'water' && wFam === 'water'))) {
        return { key: 'transWaterStoneBank', rotation: 2 };
      }
      if (stoneW && (eFam === 'water' || (nFam === 'water' && sFam === 'water'))) {
        return { key: 'transWaterStoneBank', rotation: 3 };
      }
    }
    return null;
  }

  // 2. Paving transitions: cobble<->paving, paving<->dirt, moss corners, grass edge, cracks
  if (fam === 'paving' && !baseKey.includes('_cap_') && baseKey !== 'pathPaving_iso') {
    const isCobble = [nFam === 'cobble', eFam === 'cobble', sFam === 'cobble', wFam === 'cobble'];
    const isDirt = [
      nFam === 'dirt' || nFam === 'blend',
      eFam === 'dirt' || eFam === 'blend',
      sFam === 'dirt' || sFam === 'blend',
      wFam === 'dirt' || wFam === 'blend',
    ];
    const isPav = [nFam === 'paving', eFam === 'paving', sFam === 'paving', wFam === 'paving'];
    const cobbleCount = isCobble.filter(Boolean).length;
    const dirtCount = isDirt.filter(Boolean).length;
    const pavCount = isPav.filter(Boolean).length;

    // Direct cobble <-> paving seam on 1 cardinal side (sprite has cobble LEFT / W, paving RIGHT / E)
    if (cobbleCount === 1 && dirtCount === 0) {
      if (isCobble[3]) return { key: 'transCobblePaving', rotation: 0 };
      if (isCobble[0]) return { key: 'transCobblePaving', rotation: 1 };
      if (isCobble[1]) return { key: 'transCobblePaving', rotation: 2 };
      if (isCobble[2]) return { key: 'transCobblePaving', rotation: 3 };
    }

    // Paving meeting dirt/blend on 1 cardinal side (sprite has paving TOP, dirt BOTTOM / S)
    if (dirtCount === 1 && cobbleCount === 0) {
      if (isDirt[2]) return { key: 'transPavingDirt', rotation: 0 };
      if (isDirt[3]) return { key: 'transPavingDirt', rotation: 1 };
      if (isDirt[0]) return { key: 'transPavingDirt', rotation: 2 };
      if (isDirt[1]) return { key: 'transPavingDirt', rotation: 3 };
    }

    // Mixed corner bordering both cobble & dirt -> soften primary cobble junction
    if (cobbleCount >= 1) {
      if (isCobble[3]) return { key: 'transCobblePaving', rotation: 0 };
      if (isCobble[0]) return { key: 'transCobblePaving', rotation: 1 };
      if (isCobble[1]) return { key: 'transCobblePaving', rotation: 2 };
      if (isCobble[2]) return { key: 'transCobblePaving', rotation: 3 };
    }

    // 3-way paving edge facing open grass (sprite has paving N/E/W, grass S)
    if (pavCount === 3 && cobbleCount === 0 && dirtCount === 0) {
      if (openAt(x, y + 1) && !isPav[2] && sFam === null && pct < 48) {
        return { key: 'transPavingGrassEdge', rotation: 0 };
      }
      if (openAt(x - 1, y) && !isPav[3] && wFam === null && pct < 48) {
        return { key: 'transPavingGrassEdge', rotation: 1 };
      }
      if (openAt(x, y - 1) && !isPav[0] && nFam === null && pct < 48) {
        return { key: 'transPavingGrassEdge', rotation: 2 };
      }
      if (openAt(x + 1, y) && !isPav[1] && eFam === null && pct < 48) {
        return { key: 'transPavingGrassEdge', rotation: 3 };
      }
    }

    // 4-way paving interior or cross
    if (pavCount === 4) {
      const hasMissingCorner =
        famAt(x + 1, y - 1) !== 'paving' ||
        famAt(x + 1, y + 1) !== 'paving' ||
        famAt(x - 1, y + 1) !== 'paving' ||
        famAt(x - 1, y - 1) !== 'paving';
      if (hasMissingCorner && pct < 50) {
        return { key: 'transPavingCornerMoss', rotation: 0 };
      }
      if (pct < 24) return { key: 'transMossCracks', rotation: rot };
      if (pct < 32) return { key: 'debris_5', rotation: rot };
      if (pct < 38) return { key: 'debris_6', rotation: rot };
      if (pct < 44) return { key: 'debris_7', rotation: rot };
    }
    return null;
  }

  // 3. Cobble natural weathering (mossy cobble & stone-moss transitions from existing floor sheet)
  if (fam === 'cobble' && !baseKey.includes('_cap_') && baseKey !== 'pathCobble_iso') {
    const allOpenLand =
      (nFam === 'cobble' || nFam === 'dirt' || nFam === 'blend' || nFam === 'paving') &&
      (eFam === 'cobble' || eFam === 'dirt' || eFam === 'blend' || eFam === 'paving') &&
      (sFam === 'cobble' || sFam === 'dirt' || sFam === 'blend' || sFam === 'paving') &&
      (wFam === 'cobble' || wFam === 'dirt' || wFam === 'blend' || wFam === 'paving');
    if (allOpenLand) {
      if (pct < 22) return { key: 'cobble_9', rotation: rot };
      if (pct < 34) return { key: 'debris_0', rotation: rot };
    }
    return null;
  }

  // 4. Dirt corridors & open dirt plazas
  if (fam === 'dirt') {
    // If direct dirt <-> paving happens in a custom map, bridge smoothly on the dirt side
    if (nFam === 'paving' || eFam === 'paving' || sFam === 'paving' || wFam === 'paving') {
      if (nFam === 'paving' && sFam !== 'paving') return { key: 'transPavingDirt', rotation: 0 };
      if (eFam === 'paving' && wFam !== 'paving') return { key: 'transPavingDirt', rotation: 1 };
      if (sFam === 'paving' && nFam !== 'paving') return { key: 'transPavingDirt', rotation: 2 };
      if (wFam === 'paving' && eFam !== 'paving') return { key: 'transPavingDirt', rotation: 3 };
    }
    const isWideInterior =
      nFam === 'dirt' && eFam === 'dirt' && sFam === 'dirt' && wFam === 'dirt';
    if (isWideInterior) {
      if (pct < 16) return { key: 'transLeavesPebbles', rotation: rot };
      if (pct < 26) return { key: 'transDirtGrass_island', rotation: rot };
      if (pct < 33) return { key: 'transShallowPuddle', rotation: rot };
      return null;
    }
    // Break up repetitive straight 1-tile dirt corridors with wavy organic edge sprite
    if (baseKey === 'pathDirt_0' && pct < 44) {
      return { key: 'transGrassDirt_edge', rotation: (h & 1) === 0 ? 0 : 2 };
    }
    if (baseKey === 'pathDirt_1' && pct < 44) {
      return { key: 'transGrassDirt_edge', rotation: (h & 1) === 0 ? 1 : 3 };
    }
    // Break up mechanical 1-tile dirt corners (sprite curve connects W <-> N)
    const isSharpCorner =
      baseKey === 'pathDirt_2' || baseKey === 'pathDirt_3' || baseKey === 'pathDirt_4';
    if (isSharpCorner && pct < 48) {
      if ((nFam === 'dirt' || nFam === 'blend') && (wFam === 'dirt' || wFam === 'blend') && eFam === null && sFam === null) {
        return { key: 'transGrassDirt_corner', rotation: 0 };
      }
      if ((nFam === 'dirt' || nFam === 'blend') && (eFam === 'dirt' || eFam === 'blend') && wFam === null && sFam === null) {
        return { key: 'transGrassDirt_corner', rotation: 1 };
      }
      if ((eFam === 'dirt' || eFam === 'blend') && (sFam === 'dirt' || sFam === 'blend') && nFam === null && wFam === null) {
        return { key: 'transGrassDirt_corner', rotation: 2 };
      }
      if ((sFam === 'dirt' || sFam === 'blend') && (wFam === 'dirt' || wFam === 'blend') && nFam === null && eFam === null) {
        return { key: 'transGrassDirt_corner', rotation: 3 };
      }
    }
    return null;
  }

  // 5. Bare grass fills (`pathFill_0..3`) -> wildflowers, pebbles, sprouts & tall grass
  if (
    baseKey === 'pathFill_0' ||
    baseKey === 'pathFill_1' ||
    baseKey === 'pathFill_2' ||
    baseKey === 'pathFill_3'
  ) {
    if (pct < 24) return { key: 'transDirtPebbles', rotation: rot };
    if (pct < 38) return { key: 'grass_10', rotation: rot };
    if (pct < 48) return { key: 'grass_11', rotation: rot };
    if (pct < 56) return { key: 'grass_2', rotation: rot };
    if (pct < 64) return { key: 'grass_1', rotation: rot };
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
      default:
        return 0;
    }
  }
  // Road / land families (`dirt`, `cobble`, `paving`, `blend`)
  switch (key) {
    case 'transGrassDirt_edge':
      return rotatePortsCW(2 | 8, rotation);
    case 'transGrassDirt_corner':
      return rotatePortsCW(1 | 8, rotation);
    case 'transDirtGrass_island':
    case 'transMossCracks':
    case 'transLeavesPebbles':
    case 'transShallowPuddle':
      return 15;
    case 'transPavingDirt':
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
      return rotatePortsCW(1 | 2 | 8, rotation);
    case 'transWaterStoneBank':
      return neighborFamily === 'paving' || neighborFamily === 'cobble'
        ? rotatePortsCW(1, rotation)
        : 0;
    default:
      return 0;
  }
}

const spriteCache = new Map<TransitionTileKey, HTMLCanvasElement>();
const themedSpriteCache = new Map<string, HTMLCanvasElement>();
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
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Unable to create 2D canvas context for terrainTransitionsAtlas');
  return { canvas, ctx };
}

function harmonizeTransitionCanvasPalette(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  region: TransitionTileRegion
): void {
  const imgData = ctx.getImageData(0, 0, w, h);
  const d = imgData.data;
  const clamp = (v: number) => (v < 0 ? 0 : v > 255 ? 255 : Math.round(v));
  const tunePavingStone = region.key === 'transPavingDirt';

  for (let i = 0; i < d.length; i += 4) {
    const a = d[i + 3];
    if (a === 0) continue;
    const r = d[i];
    const g = d[i + 1];
    const b = d[i + 2];

    if (!region.isLavaRemap && region.isWaterTile && b > r + 16 && b >= g - 4) {
      // Harmonize deeper navy water in transition sheet ([60,122,163]) to primary channel sky-blue ([106,167,198])
      const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      const strength = Math.max(0.15, Math.min(1, (lum - 0.18) / 0.45));
      d[i] = clamp(r + (106 - r) * 0.46 * strength);
      d[i + 1] = clamp(g + (167 - g) * 0.46 * strength);
      d[i + 2] = clamp(b + (198 - b) * 0.38 * strength);
      continue;
    }

    if (g > r + 10 && g > b + 16 && r < 145) {
      // Harmonize brighter lime grass ([114,154,67]) toward main path olive grass ([113,147,70])
      d[i] = clamp(r * 0.99);
      d[i + 1] = clamp(g * 0.955);
      d[i + 2] = clamp(b * 1.045);
      continue;
    }

    if (r > g + 12 && g > b + 20 && r > 140) {
      // Harmonize warm orange dirt ([192,153,96]) toward main path sandy dirt ([175,144,90])
      d[i] = clamp(r * 0.912);
      d[i + 1] = clamp(g * 0.941);
      d[i + 2] = clamp(b * 0.938);
      continue;
    }

    if (tunePavingStone && Math.abs(r - g) <= 12 && g - b <= 24 && r > 125) {
      // Align bright paving edge ([154,151,134]) cleanly to main path paving ([138,134,122])
      d[i] = clamp(r * 0.9);
      d[i + 1] = clamp(g * 0.89);
      d[i + 2] = clamp(b * 0.91);
    }
  }

  ctx.putImageData(imgData, 0, 0);
}

function bakeTransitionsFromImage(img: HTMLImageElement): void {
  const natW = img.naturalWidth;
  const natH = img.naturalHeight;
  if (!natW || !natH) return;

  const scaleX = natW / TRANSITION_TILESET_WIDTH;
  const scaleY = natH / TRANSITION_TILESET_HEIGHT;

  for (const region of TERRAIN_TRANSITION_REGIONS) {
    const sx = Math.round(region.x * scaleX);
    const sy = Math.round(region.y * scaleY);
    const sw = Math.max(1, Math.round(region.w * scaleX));
    const sh = Math.max(1, Math.round(region.h * scaleY));

    const { canvas, ctx } = makeCanvas(TILE_SIZE, TILE_SIZE);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'medium';

    const turns = region.bakeRotation ?? 0;
    if (turns === 0) {
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, TILE_SIZE, TILE_SIZE);
    } else {
      ctx.save();
      ctx.translate(TILE_SIZE / 2, TILE_SIZE / 2);
      ctx.rotate((turns * Math.PI) / 2);
      ctx.drawImage(img, sx, sy, sw, sh, -TILE_SIZE / 2, -TILE_SIZE / 2, TILE_SIZE, TILE_SIZE);
      ctx.restore();
    }

    if (region.isLavaRemap) {
      remapWaterCanvasToLava(ctx, TILE_SIZE, TILE_SIZE);
    } else {
      harmonizeTransitionCanvasPalette(ctx, TILE_SIZE, TILE_SIZE, region);
    }

    spriteCache.set(region.key, canvas);
  }

  dataUrlCache.clear();
  themedSpriteCache.clear();
  themedDataUrlCache.clear();
  atlasVersion += 1;
  for (const listener of versionListeners) {
    listener();
  }
}

export function ensureTransitionTilesetLoaded(): void {
  if (loaderInitialized) return;
  if (typeof Image === 'undefined' || typeof document === 'undefined') return;
  loaderInitialized = true;

  const img = new Image();
  img.onload = () => {
    try {
      bakeTransitionsFromImage(img);
    } catch {
      // Gracefully keep composite fallbacks if decoding fails
    }
  };
  img.src = `${import.meta.env.BASE_URL}${TRANSITION_TILESET_ASSET_PATH}`;
  if (img.complete && img.naturalWidth > 0) {
    try {
      bakeTransitionsFromImage(img);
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

export function getTransitionTileSprite(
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
