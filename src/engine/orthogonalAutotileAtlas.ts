import { TILE_SIZE, type WallThemeId } from '../game/types';
import { type FloorPixelRemapOptions } from '../game/floorBiomePalette';
import { bakeRemappedFloorCanvas } from './biomeFloorCanvas';
import { getTransitionConnectMaskForFamily } from './terrainTransitionsAtlas';

export const ORTHO_TILESET_ASSET_PATH = 'assets/aistudio/1798037623314_c490dd8b.jpg';
export const ORTHO_TILESET_SHEET_WIDTH = 2048;
export const ORTHO_TILESET_SHEET_HEIGHT = 2048;
const ORTHO_TILESET_VERSION = '10.26.0';

// 4-way orthogonal neighbor bitmask flags (strictly horizontal & vertical)
export const ORTHO_DIR_N = 1;
export const ORTHO_DIR_E = 2;
export const ORTHO_DIR_S = 4;
export const ORTHO_DIR_W = 8;

// 4 diagonal corner merge flags (only valid when both adjacent orthogonal neighbors are open)
export const ORTHO_CORNER_NE = 1;
export const ORTHO_CORNER_SE = 2;
export const ORTHO_CORNER_SW = 4;
export const ORTHO_CORNER_NW = 8;

export type OrthoTileCategory =
  | 'pathFill'
  | 'pathDirt'
  | 'pathCobble'
  | 'pathPaving'
  | 'pathBlend'
  | 'pathRail'
  | 'pathBridge'
  | 'pathWater'
  | 'pathLava'
  | 'pathEdge';

export type OrthoAutotileFamily =
  | 'dirt'
  | 'cobble'
  | 'paving'
  | 'blend'
  | 'rail'
  | 'water'
  | 'lava'
  | 'bridge'
  | 'stairs'
  | 'woodStairs'
  | 'edgeDirt'
  | 'edgeStone'
  | 'edgeRim'
  | 'edgeTerrace';

export type EdgeAutotileFamily = 'edgeDirt' | 'edgeStone' | 'edgeRim' | 'edgeTerrace';

export interface OrthoTileCategoryMeta {
  id: OrthoTileCategory;
  label: string;
  row: number;
  count: number;
  /** Non-null when this category supports 4-neighbor orthogonal auto-connection. */
  family: OrthoAutotileFamily | null;
}

export const ORTHO_TILE_CATEGORIES: readonly OrthoTileCategoryMeta[] = [
  { id: 'pathFill', label: 'Pasto y base', row: -1, count: 14, family: null },
  { id: 'pathDirt', label: 'Camino tierra', row: 0, count: 12, family: 'dirt' },
  { id: 'pathCobble', label: 'Adoquín vial', row: 1, count: 12, family: 'cobble' },
  { id: 'pathPaving', label: 'Patio piedra', row: 2, count: 12, family: 'paving' },
  { id: 'pathBlend', label: 'Unión tierra', row: 3, count: 9, family: 'blend' },
  { id: 'pathRail', label: 'Vías férreas', row: 4, count: 11, family: 'rail' },
  { id: 'pathBridge', label: 'Puentes / Esc.', row: 5, count: 11, family: 'bridge' },
  { id: 'pathWater', label: 'Canales agua', row: 6, count: 12, family: 'water' },
  { id: 'pathLava', label: 'Canales lava', row: 8, count: 12, family: 'lava' },
  { id: 'pathEdge', label: 'Bordes terreno', row: 7, count: 9, family: null },
] as const;

export type OrthoTileKey =
  | `pathFill_${number}`
  | `pathDirt_${number}`
  | `pathDirt_w_${number}_${number}`
  | 'pathDirt_iso'
  | `pathCobble_${number}`
  | `pathCobble_w_${number}_${number}`
  | `pathCobble_cap_${'n' | 'e' | 's' | 'w'}`
  | 'pathCobble_iso'
  | `pathPaving_${number}`
  | `pathPaving_w_${number}_${number}`
  | `pathPaving_cap_${'n' | 'e' | 's' | 'w'}`
  | 'pathPaving_iso'
  | `pathBlend_${number}`
  | `pathBlend_w_${number}_${number}`
  | `pathBlend_cap_${'n' | 'e' | 's' | 'w'}`
  | 'pathBlend_iso'
  | `pathRail_${number}`
  | `pathBridge_${number}`
  | `pathBridge_m_${number}_${number}`
  | `pathStairs_m_${number}_${number}`
  | `pathWoodStairs_${number}`
  | `pathWoodStairs_m_${number}_${number}`
  | `pathWater_${number}`
  | `pathWater_w_${number}_${number}`
  | `pathWater_cap_${'n' | 'e' | 's' | 'w'}`
  | 'pathWater_iso'
  | `pathLava_${number}`
  | `pathLava_w_${number}_${number}`
  | `pathLava_cap_${'n' | 'e' | 's' | 'w'}`
  | 'pathLava_iso'
  | `pathEdge_${number}`
  | `pathEdge_d_${number}_${number}`
  | `pathEdge_s_${number}_${number}`
  | `pathEdge_r_${number}_${number}`
  | `pathEdge_t_${number}_${number}`;

export type WideOrthoFamily = 'dirt' | 'cobble' | 'paving' | 'blend' | 'water' | 'lava';

export interface OrthoCompositeStrip {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
  dx: number;
  dy: number;
  dw: number;
  dh: number;
  flipX?: boolean;
}

export interface OrthoTileRegion {
  key: OrthoTileKey;
  category: OrthoTileCategory;
  row: number;
  col: number;
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
  /** When true, dark blue-grey sheet background pixels are keyed to transparent alpha. */
  alphaKeyBg: boolean;
  /** Optional list of pure source strips from the same sheet used to assemble full non-path fills. */
  compositeStrips?: readonly OrthoCompositeStrip[];
}

/**
 * Exact pixel-verified column X origins on `1798037623314_c490dd8b.jpg` (2048x2048).
 * Outer slot starts at these X coordinates; a 3px inner inset removes the sheet's dark frame border.
 */
const ORTHO_TILESET_COL_X = [
  50, 214, 377, 541, 705, 869, 1033, 1197, 1361, 1526, 1690, 1853,
] as const;

const ROW_TOP_Y: Record<Exclude<OrthoTileCategory, 'pathFill' | 'pathLava'>, number> = {
  pathDirt: 304,
  pathCobble: 525,
  pathPaving: 746,
  pathBlend: 967,
  pathRail: 1188,
  pathBridge: 1409,
  pathWater: 1631,
  pathEdge: 1851,
};

const FRAME_INSET = 3;
const TILE_OUTER_SIZE = 146;
const TILE_INNER_SIZE = TILE_OUTER_SIZE - FRAME_INSET * 2; // 140

/**
 * Pure non-path fill tiles assembled strictly from real pixels inside `1798037623314_c490dd8b.jpg`
 * (grass border strips and pure interior centers of 4-way crosses / straights), guaranteeing exact
 * palette & pixel-scale continuity alongside every orthogonal path connector.
 */
const PATH_FILL_SPECS: readonly {
  col: number;
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
  compositeStrips?: readonly OrthoCompositeStrip[];
}[] = [
  {
    col: 0,
    label: 'Pasto (tierra)',
    x: 55,
    y: 309,
    w: 136,
    h: 34,
    compositeStrips: [
      { sx: 55, sy: 309, sw: 136, sh: 34, dx: 0, dy: 0, dw: 140, dh: 35 },
      { sx: 55, sy: 412, sw: 136, sh: 32, dx: 0, dy: 35, dw: 140, dh: 35 },
      { sx: 55, sy: 309, sw: 136, sh: 34, dx: 0, dy: 70, dw: 140, dh: 35 },
      { sx: 55, sy: 412, sw: 136, sh: 32, dx: 0, dy: 105, dw: 140, dh: 35 },
    ],
  },
  {
    col: 1,
    label: 'Pasto (adoquín)',
    x: 55,
    y: 530,
    w: 136,
    h: 33,
    compositeStrips: [
      { sx: 55, sy: 530, sw: 136, sh: 33, dx: 0, dy: 0, dw: 140, dh: 35 },
      { sx: 55, sy: 633, sw: 136, sh: 33, dx: 0, dy: 35, dw: 140, dh: 35 },
      { sx: 55, sy: 530, sw: 136, sh: 33, dx: 0, dy: 70, dw: 140, dh: 35 },
      { sx: 55, sy: 633, sw: 136, sh: 33, dx: 0, dy: 105, dw: 140, dh: 35 },
    ],
  },
  {
    col: 2,
    label: 'Pasto (ribera)',
    x: 55,
    y: 1636,
    w: 136,
    h: 22,
    compositeStrips: [
      { sx: 55, sy: 1636, sw: 136, sh: 22, dx: 0, dy: 0, dw: 140, dh: 24 },
      { sx: 55, sy: 1749, sw: 136, sh: 22, dx: 0, dy: 24, dw: 140, dh: 24 },
      { sx: 55, sy: 1636, sw: 136, sh: 22, dx: 0, dy: 48, dw: 140, dh: 24 },
      { sx: 55, sy: 1749, sw: 136, sh: 22, dx: 0, dy: 72, dw: 140, dh: 24 },
      { sx: 55, sy: 1636, sw: 136, sh: 22, dx: 0, dy: 96, dw: 140, dh: 24 },
      { sx: 55, sy: 1749, sw: 136, sh: 20, dx: 0, dy: 120, dw: 140, dh: 20 },
    ],
  },
  {
    col: 3,
    label: 'Pasto (denso)',
    x: 1962,
    y: 309,
    w: 31,
    h: 135,
    compositeStrips: [
      { sx: 1962, sy: 309, sw: 31, sh: 135, dx: 0, dy: 0, dw: 35, dh: 140 },
      { sx: 1962, sy: 309, sw: 31, sh: 135, dx: 35, dy: 0, dw: 35, dh: 140, flipX: true },
      { sx: 1962, sy: 309, sw: 31, sh: 135, dx: 70, dy: 0, dw: 35, dh: 140 },
      { sx: 1962, sy: 309, sw: 31, sh: 135, dx: 105, dy: 0, dw: 35, dh: 140, flipX: true },
    ],
  },
  { col: 4, label: 'Tierra sólida', x: 1407, y: 350, w: 54, h: 54 },
  { col: 5, label: 'Tierra suave', x: 97, y: 361, w: 52, h: 34 },
  { col: 6, label: 'Adoquín sólido', x: 1403, y: 567, w: 62, h: 62 },
  { col: 7, label: 'Adoquín claro', x: 94, y: 574, w: 58, h: 48 },
  { col: 8, label: 'Patio sólido', x: 1398, y: 783, w: 72, h: 72 },
  { col: 9, label: 'Agua sólida', x: 1404, y: 1674, w: 60, h: 60 },
  { col: 10, label: 'Agua calma', x: 94, y: 1687, w: 58, h: 34 },
  { col: 11, label: 'Piedra terraza', x: 1396, y: 1872, w: 76, h: 62 },
  { col: 12, label: 'Lava sólida', x: 1404, y: 1674, w: 60, h: 60 },
  { col: 13, label: 'Lava calma', x: 94, y: 1687, w: 58, h: 34 },
];

export const ORTHO_CATEGORY_QUICK_FILLS: Partial<Record<OrthoTileCategory, readonly OrthoTileKey[]>> = {
  pathDirt: ['pathFill_0', 'pathFill_1', 'pathFill_3', 'pathFill_4', 'pathFill_5'],
  pathCobble: ['pathFill_1', 'pathFill_0', 'pathFill_3', 'pathFill_6', 'pathFill_7'],
  pathPaving: ['pathFill_0', 'pathFill_1', 'pathFill_8', 'pathFill_11'],
  pathBlend: ['pathFill_0', 'pathFill_4', 'pathFill_6', 'pathFill_7'],
  pathBridge: ['pathFill_0', 'pathFill_4', 'pathFill_6', 'pathFill_9', 'pathFill_10', 'pathFill_12'],
  pathWater: ['pathFill_2', 'pathFill_0', 'pathFill_9', 'pathFill_10'],
  pathLava: ['pathFill_4', 'pathFill_11', 'pathFill_12', 'pathFill_13'],
  pathEdge: ['pathFill_0', 'pathFill_1', 'pathFill_11', 'pathFill_8'],
};

const CATEGORY_LABELS: Record<OrthoTileCategory, readonly string[]> = {
  pathFill: PATH_FILL_SPECS.map((s) => s.label),
  pathDirt: [
    'Tierra recto H',
    'Tierra recto V',
    'Tierra curva SE',
    'Tierra curva SO',
    'Tierra curva NO',
    'Tierra T norte',
    'Tierra T sur',
    'Tierra cruce A',
    'Tierra cruce B',
    'Tierra fin norte',
    'Tierra fin este',
    'Tierra fin oeste',
  ],
  pathCobble: [
    'Adoquín recto H',
    'Adoquín recto V',
    'Adoquín curva SE',
    'Adoquín curva SO',
    'Adoquín curva NO',
    'Adoquín T norte',
    'Adoquín T sur',
    'Adoquín cruce A',
    'Adoquín cruce B',
    'Adoquín recto H B',
    'Adoquín recto V B',
    'Adoquín recto V C',
  ],
  pathPaving: [
    'Patio recto H',
    'Patio recto V',
    'Patio curva SE',
    'Patio curva SO',
    'Patio curva NO',
    'Patio T norte',
    'Patio T sur',
    'Patio cruce A',
    'Patio cruce B',
    'Patio canal H',
    'Patio canal V A',
    'Patio canal V B',
  ],
  pathBlend: [
    'Unión tierra H',
    'Unión cruce A',
    'Unión curva SE',
    'Unión curva SO',
    'Unión curva NO',
    'Unión T piedra A',
    'Unión T piedra B',
    'Unión recta V',
    'Unión cruce B',
  ],
  pathRail: [
    'Vía recta H',
    'Vía recta V',
    'Vía curva SE',
    'Vía curva SO',
    'Vía curva NO',
    'Vía desvío N',
    'Vía desvío S',
    'Vía cruce X',
    'Vía cruce +',
    'Vía tope H',
    'Vía tope V',
  ],
  pathBridge: [
    'Puente baranda H',
    'Puente baranda V',
    'Puente doble A',
    'Puente doble B',
    'Pasarela corta V',
    'Pasarela larga V',
    'Tablas H',
    'Tablas V',
    'Escalera piedra A',
    'Escalera piedra B',
    'Escalera lateral',
  ],
  pathWater: [
    'Canal recto H',
    'Canal recto V',
    'Canal curva SE',
    'Canal curva SO',
    'Canal curva NO',
    'Canal T norte',
    'Canal T sur',
    'Canal cruce A',
    'Canal cruce B',
    'Canal recto H B',
    'Canal recto V B',
    'Canal recto V C',
  ],
  pathLava: [
    'Lava recto H',
    'Lava recto V',
    'Lava curva SE',
    'Lava curva SO',
    'Lava curva NO',
    'Lava T norte',
    'Lava T sur',
    'Lava cruce A',
    'Lava cruce B',
    'Lava recto H B',
    'Lava recto V B',
    'Lava recto V C',
  ],
  pathEdge: [
    'Borde pasto A',
    'Borde pasto B',
    'Borde piedra A',
    'Borde piedra B',
    'Borde patio A',
    'Borde patio B',
    'Peldaño sur',
    'Peldaño esquina',
    'Losa terraza',
  ],
};

function shouldAlphaKeyBg(category: OrthoTileCategory, col: number): boolean {
  if (category === 'pathRail' || category === 'pathBridge' || category === 'pathPaving') return true;
  if (category === 'pathEdge' && col <= 7) return true;
  return false;
}

export const ORTHO_TILESET_REGIONS: readonly OrthoTileRegion[] = ORTHO_TILE_CATEGORIES.flatMap(
  (cat) => {
    if (cat.id === 'pathFill') {
      return PATH_FILL_SPECS.map((spec) => ({
        key: `pathFill_${spec.col}` as OrthoTileKey,
        category: 'pathFill',
        row: -1,
        col: spec.col,
        label: spec.label,
        x: spec.x,
        y: spec.y,
        w: spec.w,
        h: spec.h,
        alphaKeyBg: false,
        compositeStrips: spec.compositeStrips,
      }));
    }
    const baseY = cat.id === 'pathLava' ? ROW_TOP_Y.pathWater : ROW_TOP_Y[cat.id];
    const labels = CATEGORY_LABELS[cat.id];
    const regions: OrthoTileRegion[] = [];
    for (let col = 0; col < cat.count; col++) {
      const colX = ORTHO_TILESET_COL_X[col];
      regions.push({
        key: `${cat.id}_${col}` as OrthoTileKey,
        category: cat.id,
        row: cat.row,
        col,
        label: labels[col] ?? `${cat.label} ${col + 1}`,
        x: colX + FRAME_INSET,
        y: baseY + FRAME_INSET,
        w: TILE_INNER_SIZE,
        h: TILE_INNER_SIZE,
        alphaKeyBg: shouldAlphaKeyBg(cat.id, col),
      });
    }
    return regions;
  }
);

const REGION_BY_KEY = new Map<string, OrthoTileRegion>(
  ORTHO_TILESET_REGIONS.map((region) => [region.key, region])
);

const REGIONS_BY_CATEGORY = new Map<OrthoTileCategory, readonly OrthoTileRegion[]>(
  ORTHO_TILE_CATEGORIES.map((cat) => [
    cat.id,
    ORTHO_TILESET_REGIONS.filter((region) => region.category === cat.id),
  ])
);

export interface WideOrthoTileSpec {
  key: OrthoTileKey;
  family: WideOrthoFamily;
  category: 'pathDirt' | 'pathCobble' | 'pathPaving' | 'pathBlend' | 'pathWater' | 'pathLava';
  cardMask: number;
  cornerMask: number;
  label: string;
}

const WIDE_FAMILY_META: readonly {
  family: WideOrthoFamily;
  category: 'pathDirt' | 'pathCobble' | 'pathPaving' | 'pathBlend' | 'pathWater' | 'pathLava';
  label: string;
  fillCol: number;
}[] = [
  { family: 'dirt', category: 'pathDirt', label: 'Tierra amplia', fillCol: 4 },
  { family: 'cobble', category: 'pathCobble', label: 'Adoquín amplio', fillCol: 6 },
  { family: 'paving', category: 'pathPaving', label: 'Patio amplio', fillCol: 8 },
  { family: 'blend', category: 'pathBlend', label: 'Unión amplia', fillCol: 4 },
  { family: 'water', category: 'pathWater', label: 'Agua amplia', fillCol: 9 },
  { family: 'lava', category: 'pathLava', label: 'Lava amplia', fillCol: 12 },
];

export function sanitizeOrthoCornerMask(cardMask: number, cornerMask: number): number {
  const c = cardMask & 15;
  let k = cornerMask & 15;
  if ((c & (ORTHO_DIR_N | ORTHO_DIR_E)) !== (ORTHO_DIR_N | ORTHO_DIR_E)) k &= ~ORTHO_CORNER_NE;
  if ((c & (ORTHO_DIR_S | ORTHO_DIR_E)) !== (ORTHO_DIR_S | ORTHO_DIR_E)) k &= ~ORTHO_CORNER_SE;
  if ((c & (ORTHO_DIR_S | ORTHO_DIR_W)) !== (ORTHO_DIR_S | ORTHO_DIR_W)) k &= ~ORTHO_CORNER_SW;
  if ((c & (ORTHO_DIR_N | ORTHO_DIR_W)) !== (ORTHO_DIR_N | ORTHO_DIR_W)) k &= ~ORTHO_CORNER_NW;
  return k;
}

export const WIDE_ORTHO_TILE_SPECS: readonly WideOrthoTileSpec[] = WIDE_FAMILY_META.flatMap((meta) => {
  const specs: WideOrthoTileSpec[] = [];
  for (let cardMask = 0; cardMask < 16; cardMask++) {
    for (let cornerMask = 1; cornerMask < 16; cornerMask++) {
      if (sanitizeOrthoCornerMask(cardMask, cornerMask) !== cornerMask) continue;
      specs.push({
        key: `${meta.category}_w_${cardMask}_${cornerMask}` as OrthoTileKey,
        family: meta.family,
        category: meta.category,
        cardMask,
        cornerMask,
        label: meta.label,
      });
    }
  }
  return specs;
});

const WIDE_TILE_BY_KEY = new Map<string, WideOrthoTileSpec>(
  WIDE_ORTHO_TILE_SPECS.map((spec) => [spec.key, spec])
);

const WIDE_REGION_BY_KEY = new Map<string, OrthoTileRegion>(
  WIDE_ORTHO_TILE_SPECS.map((spec) => {
    const baseFill = REGION_BY_KEY.get(
      `pathFill_${WIDE_FAMILY_META.find((m) => m.family === spec.family)!.fillCol}`
    )!;
    return [
      spec.key,
      {
        key: spec.key,
        category: spec.category,
        row: baseFill.row,
        col: baseFill.col,
        label: spec.label,
        x: baseFill.x,
        y: baseFill.y,
        w: baseFill.w,
        h: baseFill.h,
        alphaKeyBg: spec.category === 'pathPaving',
      },
    ];
  })
);

export interface ChannelCapSpec {
  key: OrthoTileKey;
  family: 'water' | 'lava';
  category: 'pathWater' | 'pathLava';
  cardMask: number;
  label: string;
}

const CHANNEL_CAP_SPECS: readonly ChannelCapSpec[] = (['water', 'lava'] as const).flatMap(
  (family) => {
    const category: 'pathWater' | 'pathLava' = family === 'lava' ? 'pathLava' : 'pathWater';
    const baseLabel = family === 'lava' ? 'Lava' : 'Agua';
    return [
      { key: `${category}_cap_n` as OrthoTileKey, family, category, cardMask: ORTHO_DIR_N, label: `${baseLabel} extremo N` },
      { key: `${category}_cap_e` as OrthoTileKey, family, category, cardMask: ORTHO_DIR_E, label: `${baseLabel} extremo E` },
      { key: `${category}_cap_s` as OrthoTileKey, family, category, cardMask: ORTHO_DIR_S, label: `${baseLabel} extremo S` },
      { key: `${category}_cap_w` as OrthoTileKey, family, category, cardMask: ORTHO_DIR_W, label: `${baseLabel} extremo O` },
      { key: `${category}_iso` as OrthoTileKey, family, category, cardMask: 0, label: `${baseLabel} poza` },
    ];
  }
);

const CHANNEL_CAP_BY_KEY = new Map<string, ChannelCapSpec>(
  CHANNEL_CAP_SPECS.map((spec) => [spec.key, spec])
);

const CHANNEL_CAP_REGION_BY_KEY = new Map<string, OrthoTileRegion>(
  CHANNEL_CAP_SPECS.map((spec) => {
    const baseTile = REGION_BY_KEY.get(`${spec.category}_2`)!;
    return [
      spec.key,
      {
        key: spec.key,
        category: spec.category,
        row: baseTile.row,
        col: baseTile.col,
        label: spec.label,
        x: baseTile.x,
        y: baseTile.y,
        w: baseTile.w,
        h: baseTile.h,
        alphaKeyBg: false,
      },
    ];
  })
);

export interface RoadCapSpec {
  key: OrthoTileKey;
  family: 'dirt' | 'cobble' | 'paving' | 'blend';
  category: 'pathDirt' | 'pathCobble' | 'pathPaving' | 'pathBlend';
  cardMask: number;
  label: string;
}

export const ROAD_CAP_SPECS: readonly RoadCapSpec[] = [
  { key: 'pathDirt_iso', family: 'dirt', category: 'pathDirt', cardMask: 0, label: 'Tierra nodo' },
  ...(['cobble', 'paving', 'blend'] as const).flatMap((family) => {
    const category: 'pathCobble' | 'pathPaving' | 'pathBlend' =
      family === 'cobble' ? 'pathCobble' : family === 'paving' ? 'pathPaving' : 'pathBlend';
    const baseLabel =
      family === 'cobble' ? 'Adoquín' : family === 'paving' ? 'Patio' : 'Unión';
    return [
      { key: `${category}_cap_n` as OrthoTileKey, family, category, cardMask: ORTHO_DIR_N, label: `${baseLabel} extremo N` },
      { key: `${category}_cap_e` as OrthoTileKey, family, category, cardMask: ORTHO_DIR_E, label: `${baseLabel} extremo E` },
      { key: `${category}_cap_s` as OrthoTileKey, family, category, cardMask: ORTHO_DIR_S, label: `${baseLabel} extremo S` },
      { key: `${category}_cap_w` as OrthoTileKey, family, category, cardMask: ORTHO_DIR_W, label: `${baseLabel} extremo O` },
      { key: `${category}_iso` as OrthoTileKey, family, category, cardMask: 0, label: `${baseLabel} nodo` },
    ];
  }),
];

const ROAD_CAP_BY_KEY = new Map<string, RoadCapSpec>(
  ROAD_CAP_SPECS.map((spec) => [spec.key, spec])
);

const ROAD_CAP_REGION_BY_KEY = new Map<string, OrthoTileRegion>(
  ROAD_CAP_SPECS.map((spec) => {
    const baseTile = REGION_BY_KEY.get(`${spec.category}_2`)!;
    return [
      spec.key,
      {
        key: spec.key,
        category: spec.category,
        row: baseTile.row,
        col: baseTile.col,
        label: spec.label,
        x: baseTile.x,
        y: baseTile.y,
        w: baseTile.w,
        h: baseTile.h,
        alphaKeyBg: spec.category === 'pathPaving',
      },
    ];
  })
);

export interface BridgeCompositeSpec {
  key: OrthoTileKey;
  cardMask: number;
  cornerMask: number;
  label: string;
}

function isBridgeCompositeNeeded(cardMask: number, cornerMask: number): boolean {
  if (cornerMask > 0) return true;
  const hasVert = (cardMask & (ORTHO_DIR_N | ORTHO_DIR_S)) !== 0;
  const hasHoriz = (cardMask & (ORTHO_DIR_E | ORTHO_DIR_W)) !== 0;
  return hasVert && hasHoriz;
}

export const BRIDGE_ORTHO_TILE_SPECS: readonly BridgeCompositeSpec[] = (() => {
  const specs: BridgeCompositeSpec[] = [];
  for (let cardMask = 0; cardMask < 16; cardMask++) {
    for (let cornerMask = 0; cornerMask < 16; cornerMask++) {
      if (sanitizeOrthoCornerMask(cardMask, cornerMask) !== cornerMask) continue;
      if (!isBridgeCompositeNeeded(cardMask, cornerMask)) continue;
      specs.push({
        key: `pathBridge_m_${cardMask}_${cornerMask}` as OrthoTileKey,
        cardMask,
        cornerMask,
        label: 'Puente conectado',
      });
    }
  }
  return specs;
})();

function isStairsCompositeNeeded(_cardMask: number, _cornerMask: number): boolean {
  return true;
}

export type StairsCompositeFloorRole = 'vert' | 'horiz' | 'flat';

export function getStairsCompositeFloorRole(
  cardMask: number,
  cornerMask: number
): StairsCompositeFloorRole {
  const c = cardMask & 15;
  const k = sanitizeOrthoCornerMask(c, cornerMask);
  if (k > 0) return 'flat';
  const hasVert = (c & (ORTHO_DIR_N | ORTHO_DIR_S)) !== 0;
  const hasHoriz = (c & (ORTHO_DIR_E | ORTHO_DIR_W)) !== 0;
  if (hasVert && hasHoriz) return 'flat';
  if (hasHoriz) return 'horiz';
  return 'vert';
}

export const STAIRS_ORTHO_TILE_SPECS: readonly BridgeCompositeSpec[] = (() => {
  const specs: BridgeCompositeSpec[] = [];
  for (let cardMask = 0; cardMask < 16; cardMask++) {
    for (let cornerMask = 0; cornerMask < 16; cornerMask++) {
      if (sanitizeOrthoCornerMask(cardMask, cornerMask) !== cornerMask) continue;
      if (!isStairsCompositeNeeded(cardMask, cornerMask)) continue;
      specs.push({
        key: `pathStairs_m_${cardMask}_${cornerMask}` as OrthoTileKey,
        cardMask,
        cornerMask,
        label: 'Escalera conectada',
      });
    }
  }
  return specs;
})();

const WOOD_STAIRS_ORTHO_TILE_SPECS: readonly BridgeCompositeSpec[] = (() => {
  const specs: BridgeCompositeSpec[] = [];
  for (let cardMask = 0; cardMask < 16; cardMask++) {
    for (let cornerMask = 0; cornerMask < 16; cornerMask++) {
      if (sanitizeOrthoCornerMask(cardMask, cornerMask) !== cornerMask) continue;
      specs.push({
        key: `pathWoodStairs_m_${cardMask}_${cornerMask}` as OrthoTileKey,
        cardMask,
        cornerMask,
        label: 'Escalera madera conectada',
      });
    }
  }
  return specs;
})();

const BRIDGE_COMPOSITE_BY_KEY = new Map<string, BridgeCompositeSpec>(
  BRIDGE_ORTHO_TILE_SPECS.map((spec) => [spec.key, spec])
);

const STAIRS_COMPOSITE_BY_KEY = new Map<string, BridgeCompositeSpec>(
  STAIRS_ORTHO_TILE_SPECS.map((spec) => [spec.key, spec])
);

const WOOD_STAIRS_COMPOSITE_BY_KEY = new Map<string, BridgeCompositeSpec>(
  WOOD_STAIRS_ORTHO_TILE_SPECS.map((spec) => [spec.key, spec])
);

const BRIDGE_COMPOSITE_REGION_BY_KEY = new Map<string, OrthoTileRegion>(
  BRIDGE_ORTHO_TILE_SPECS.map((spec) => {
    const baseBridge = REGION_BY_KEY.get('pathBridge_0')!;
    return [
      spec.key,
      {
        key: spec.key,
        category: 'pathBridge',
        row: baseBridge.row,
        col: baseBridge.col,
        label: spec.label,
        x: baseBridge.x,
        y: baseBridge.y,
        w: baseBridge.w,
        h: baseBridge.h,
        alphaKeyBg: true,
      },
    ];
  })
);

const STAIRS_COMPOSITE_REGION_BY_KEY = new Map<string, OrthoTileRegion>(
  STAIRS_ORTHO_TILE_SPECS.map((spec) => {
    const baseStairs = REGION_BY_KEY.get('pathBridge_8')!;
    return [
      spec.key,
      {
        key: spec.key,
        category: 'pathBridge',
        row: baseStairs.row,
        col: baseStairs.col,
        label: spec.label,
        x: baseStairs.x,
        y: baseStairs.y,
        w: baseStairs.w,
        h: baseStairs.h,
        alphaKeyBg: true,
      },
    ];
  })
);

const WOOD_STAIRS_BASE_REGIONS: readonly OrthoTileRegion[] = (() => {
  const baseBridgeV = REGION_BY_KEY.get('pathBridge_1')!;
  const baseBridgeH = REGION_BY_KEY.get('pathBridge_0')!;
  return [
    {
      key: 'pathWoodStairs_0' as OrthoTileKey,
      category: 'pathBridge',
      row: baseBridgeV.row,
      col: 11,
      label: 'Escalera madera V',
      x: baseBridgeV.x,
      y: baseBridgeV.y,
      w: baseBridgeV.w,
      h: baseBridgeV.h,
      alphaKeyBg: true,
    },
    {
      key: 'pathWoodStairs_1' as OrthoTileKey,
      category: 'pathBridge',
      row: baseBridgeH.row,
      col: 12,
      label: 'Escalera madera H',
      x: baseBridgeH.x,
      y: baseBridgeH.y,
      w: baseBridgeH.w,
      h: baseBridgeH.h,
      alphaKeyBg: true,
    },
  ];
})();

const WOOD_STAIRS_BASE_REGION_BY_KEY = new Map<string, OrthoTileRegion>(
  WOOD_STAIRS_BASE_REGIONS.map((region) => [region.key, region])
);

const WOOD_STAIRS_COMPOSITE_REGION_BY_KEY = new Map<string, OrthoTileRegion>(
  WOOD_STAIRS_ORTHO_TILE_SPECS.map((spec) => {
    const baseBridge = REGION_BY_KEY.get('pathBridge_1')!;
    return [
      spec.key,
      {
        key: spec.key,
        category: 'pathBridge',
        row: baseBridge.row,
        col: 11,
        label: spec.label,
        x: baseBridge.x,
        y: baseBridge.y,
        w: baseBridge.w,
        h: baseBridge.h,
        alphaKeyBg: true,
      },
    ];
  })
);

export interface EdgeCompositeSpec {
  key: OrthoTileKey;
  family: EdgeAutotileFamily;
  prefix: 'd' | 's' | 'r' | 't';
  cardMask: number;
  cornerMask: number;
  label: string;
}

const EDGE_FAMILY_META: readonly {
  family: EdgeAutotileFamily;
  prefix: 'd' | 's' | 'r' | 't';
  baseCol: number;
  label: string;
  alphaKeyBg: boolean;
}[] = [
  { family: 'edgeDirt', prefix: 'd', baseCol: 0, label: 'Borde pasto', alphaKeyBg: true },
  { family: 'edgeStone', prefix: 's', baseCol: 2, label: 'Borde piedra', alphaKeyBg: true },
  { family: 'edgeRim', prefix: 'r', baseCol: 4, label: 'Borde patio', alphaKeyBg: true },
  { family: 'edgeTerrace', prefix: 't', baseCol: 8, label: 'Losa terraza', alphaKeyBg: false },
];

export const EDGE_ORTHO_TILE_SPECS: readonly EdgeCompositeSpec[] = EDGE_FAMILY_META.flatMap((meta) => {
  const specs: EdgeCompositeSpec[] = [];
  for (let cardMask = 0; cardMask < 16; cardMask++) {
    for (let cornerMask = 0; cornerMask < 16; cornerMask++) {
      if (sanitizeOrthoCornerMask(cardMask, cornerMask) !== cornerMask) continue;
      specs.push({
        key: `pathEdge_${meta.prefix}_${cardMask}_${cornerMask}` as OrthoTileKey,
        family: meta.family,
        prefix: meta.prefix,
        cardMask,
        cornerMask,
        label: meta.label,
      });
    }
  }
  return specs;
});

const EDGE_COMPOSITE_BY_KEY = new Map<string, EdgeCompositeSpec>(
  EDGE_ORTHO_TILE_SPECS.map((spec) => [spec.key, spec])
);

const EDGE_COMPOSITE_REGION_BY_KEY = new Map<string, OrthoTileRegion>(
  EDGE_ORTHO_TILE_SPECS.map((spec) => {
    const meta = EDGE_FAMILY_META.find((m) => m.family === spec.family)!;
    const baseRegion = REGION_BY_KEY.get(`pathEdge_${meta.baseCol}`)!;
    return [
      spec.key,
      {
        key: spec.key,
        category: 'pathEdge',
        row: baseRegion.row,
        col: meta.baseCol,
        label: spec.label,
        x: baseRegion.x,
        y: baseRegion.y,
        w: baseRegion.w,
        h: baseRegion.h,
        alphaKeyBg: meta.alphaKeyBg,
      },
    ];
  })
);

export function isEdgeAutotileFamily(
  family: OrthoAutotileFamily | null | undefined
): family is EdgeAutotileFamily {
  return (
    family === 'edgeDirt' ||
    family === 'edgeStone' ||
    family === 'edgeRim' ||
    family === 'edgeTerrace'
  );
}

function isWideOrthoFamily(
  family: OrthoAutotileFamily | null | undefined
): family is WideOrthoFamily {
  return (
    family === 'dirt' ||
    family === 'cobble' ||
    family === 'paving' ||
    family === 'blend' ||
    family === 'water' ||
    family === 'lava'
  );
}

export function isPlatformFamily(
  family: OrthoAutotileFamily | null | undefined
): family is 'bridge' | 'stairs' | 'woodStairs' {
  return family === 'bridge' || family === 'stairs' || family === 'woodStairs';
}

export function isWoodStairsFloorKey(value: string | null | undefined): boolean {
  return typeof value === 'string' && value.startsWith('pathWoodStairs_');
}

export function isStairsFloorKey(value: string | null | undefined): boolean {
  if (typeof value !== 'string') return false;
  return (
    value === 'pathBridge_8' ||
    value === 'pathBridge_9' ||
    value === 'pathBridge_10' ||
    value === 'pathEdge_6' ||
    value === 'pathEdge_7' ||
    value.startsWith('pathStairs_')
  );
}

export function isAnyStairsFloorKey(value: string | null | undefined): boolean {
  return isStairsFloorKey(value) || isWoodStairsFloorKey(value);
}

/**
 * Returns true for flat terrain border sprites whose outer border can be preserved inside
 * `platformOverlays` when painting a custom interior floor.
 */
export function isPreservableEdgeKey(value: string | null | undefined): boolean {
  if (typeof value !== 'string') return false;
  if (value.startsWith('pathEdge_')) {
    return value !== 'pathEdge_6' && value !== 'pathEdge_7';
  }
  return false;
}

export function isBridgeFloorKey(value: string | null | undefined): boolean {
  return (
    typeof value === 'string' &&
    (value.startsWith('pathBridge_') ||
      value.startsWith('pathStairs_') ||
      value.startsWith('pathWoodStairs_'))
  );
}

export function isRailedPlatformKey(value: string | null | undefined): boolean {
  if (typeof value !== 'string') return false;
  if (value === 'pathBridge_6' || value === 'pathBridge_7') return false;
  return isBridgeFloorKey(value);
}

export function isPavingFloorKey(value: string | null | undefined): boolean {
  return typeof value === 'string' && value.startsWith('pathPaving_');
}

export function isPreservableOverlayKey(value: string | null | undefined): boolean {
  return isRailedPlatformKey(value) || isPreservableEdgeKey(value) || isPavingFloorKey(value);
}

export function isOrthoTileKey(value: unknown): value is OrthoTileKey {
  return (
    typeof value === 'string' &&
    (REGION_BY_KEY.has(value) ||
      WIDE_TILE_BY_KEY.has(value) ||
      CHANNEL_CAP_BY_KEY.has(value) ||
      ROAD_CAP_BY_KEY.has(value) ||
      BRIDGE_COMPOSITE_BY_KEY.has(value) ||
      STAIRS_COMPOSITE_BY_KEY.has(value) ||
      WOOD_STAIRS_BASE_REGION_BY_KEY.has(value) ||
      WOOD_STAIRS_COMPOSITE_BY_KEY.has(value) ||
      EDGE_COMPOSITE_BY_KEY.has(value))
  );
}

export function getOrthoTileRegion(key: OrthoTileKey): OrthoTileRegion | undefined {
  return (
    REGION_BY_KEY.get(key) ??
    WIDE_REGION_BY_KEY.get(key) ??
    CHANNEL_CAP_REGION_BY_KEY.get(key) ??
    ROAD_CAP_REGION_BY_KEY.get(key) ??
    BRIDGE_COMPOSITE_REGION_BY_KEY.get(key) ??
    STAIRS_COMPOSITE_REGION_BY_KEY.get(key) ??
    WOOD_STAIRS_BASE_REGION_BY_KEY.get(key) ??
    WOOD_STAIRS_COMPOSITE_REGION_BY_KEY.get(key) ??
    EDGE_COMPOSITE_REGION_BY_KEY.get(key)
  );
}

export function getOrthoTileRegionsByCategory(category: OrthoTileCategory): readonly OrthoTileRegion[] {
  const base = REGIONS_BY_CATEGORY.get(category) ?? [];
  if (category === 'pathBridge') {
    return [...base, ...WOOD_STAIRS_BASE_REGIONS];
  }
  return base;
}

export function getOrthoFamilyFromKey(key: string | null | undefined): OrthoAutotileFamily | null {
  if (!key) return null;
  if (key.startsWith('pathDirt_')) return 'dirt';
  if (key.startsWith('pathCobble_')) return 'cobble';
  if (key.startsWith('pathPaving_')) return 'paving';
  if (key.startsWith('pathBlend_')) return 'blend';
  if (key.startsWith('pathRail_')) return 'rail';
  if (isWoodStairsFloorKey(key)) return 'woodStairs';
  if (isStairsFloorKey(key)) return 'stairs';
  if (key.startsWith('pathBridge_')) return 'bridge';
  if (key.startsWith('pathWater_')) return 'water';
  if (key.startsWith('pathLava_')) return 'lava';
  if (key === 'pathEdge_0' || key === 'pathEdge_1' || key.startsWith('pathEdge_d_')) return 'edgeDirt';
  if (key === 'pathEdge_2' || key === 'pathEdge_3' || key.startsWith('pathEdge_s_')) return 'edgeStone';
  if (key === 'pathEdge_4' || key === 'pathEdge_5' || key.startsWith('pathEdge_r_')) return 'edgeRim';
  if (key === 'pathEdge_8' || key.startsWith('pathEdge_t_')) return 'edgeTerrace';
  return null;
}

const ROAD_AUTOTILE_FAMILIES = new Set<OrthoAutotileFamily>(['dirt', 'cobble', 'paving', 'blend']);
const EDGE_AUTOTILE_FAMILIES = new Set<OrthoAutotileFamily>([
  'edgeDirt',
  'edgeStone',
  'edgeRim',
  'edgeTerrace',
]);

export function areOrthoFamiliesCompatible(
  a: OrthoAutotileFamily | null | undefined,
  b: OrthoAutotileFamily | null | undefined
): boolean {
  if (!a || !b) return false;
  if (a === b) return true;
  if (isPlatformFamily(a) && isPlatformFamily(b)) return true;
  if (EDGE_AUTOTILE_FAMILIES.has(a) && EDGE_AUTOTILE_FAMILIES.has(b)) return true;
  if (EDGE_AUTOTILE_FAMILIES.has(a) && (b === 'stairs' || b === 'woodStairs' || b === 'bridge')) {
    return true;
  }
  if (EDGE_AUTOTILE_FAMILIES.has(b) && (a === 'stairs' || a === 'woodStairs' || a === 'bridge')) {
    return true;
  }
  return ROAD_AUTOTILE_FAMILIES.has(a) && ROAD_AUTOTILE_FAMILIES.has(b);
}

export function isOrthoTransparentOverlay(key: string | null | undefined): boolean {
  if (!isOrthoTileKey(key)) return false;
  if (
    key.startsWith('pathBridge_') ||
    key.startsWith('pathStairs_') ||
    key.startsWith('pathWoodStairs_') ||
    key.startsWith('pathPaving_')
  ) {
    return true;
  }
  return getOrthoTileRegion(key)?.alphaKeyBg ?? false;
}

export function rotateOrthoMask(mask: number, rotation = 0): number {
  const turns = ((Math.trunc(rotation) % 4) + 4) % 4;
  let m = mask & 15;
  for (let i = 0; i < turns; i++) {
    m =
      (m & ORTHO_DIR_N ? ORTHO_DIR_E : 0) |
      (m & ORTHO_DIR_E ? ORTHO_DIR_S : 0) |
      (m & ORTHO_DIR_S ? ORTHO_DIR_W : 0) |
      (m & ORTHO_DIR_W ? ORTHO_DIR_N : 0);
  }
  return m;
}

function rotateOrthoCornerMask(cornerMask: number, rotation = 0): number {
  const turns = ((Math.trunc(rotation) % 4) + 4) % 4;
  let c = cornerMask & 15;
  for (let i = 0; i < turns; i++) {
    c =
      (c & ORTHO_CORNER_NE ? ORTHO_CORNER_SE : 0) |
      (c & ORTHO_CORNER_SE ? ORTHO_CORNER_SW : 0) |
      (c & ORTHO_CORNER_SW ? ORTHO_CORNER_NW : 0) |
      (c & ORTHO_CORNER_NW ? ORTHO_CORNER_NE : 0);
  }
  return c;
}

/**
 * Normalizes any wooden bridge or stone stairs key + rotation into a canonical rotation-0
 * railing overlay key suitable for storing in `platformOverlays`.
 * Returns null for railing-free plank tiles (`pathBridge_6`/`pathBridge_7`) or non-platforms.
 */
export function canonicalizePlatformOverlayKey(
  key: string | null | undefined,
  rotation = 0
): OrthoTileKey | null {
  if (!key || !isPreservableOverlayKey(key)) return null;
  if (isPreservableEdgeKey(key) && isOrthoTileKey(key)) {
    const turns = ((Math.trunc(rotation) % 4) + 4) % 4;
    if (turns === 0) return key;
    const edgeComp = EDGE_COMPOSITE_BY_KEY.get(key);
    if (edgeComp) {
      const rotCard = rotateOrthoMask(edgeComp.cardMask, turns);
      const rotCorner = sanitizeOrthoCornerMask(rotCard, rotateOrthoCornerMask(edgeComp.cornerMask, turns));
      return `pathEdge_${edgeComp.prefix}_${rotCard}_${rotCorner}` as OrthoTileKey;
    }
    return key;
  }
  if (isPavingFloorKey(key) && isOrthoTileKey(key)) {
    const turns = ((Math.trunc(rotation) % 4) + 4) % 4;
    if (turns === 0) return key;
    if (key === 'pathPaving_9') return turns % 2 === 1 ? 'pathPaving_10' : key;
    if (key === 'pathPaving_10' || key === 'pathPaving_11') {
      return turns % 2 === 1 ? 'pathPaving_9' : key;
    }
    const wideSpec = WIDE_TILE_BY_KEY.get(key);
    const rawCard = wideSpec ? wideSpec.cardMask : getOrthoTilePorts(key, 0);
    const rawCorner = wideSpec ? wideSpec.cornerMask : 0;
    const rotCard = rotateOrthoMask(rawCard, turns);
    const rotCorner = sanitizeOrthoCornerMask(rotCard, rotateOrthoCornerMask(rawCorner, turns));
    return resolveOrthoBlobAutotile('paving', rotCard, rotCorner, 0, 0).key;
  }
  const turns = ((Math.trunc(rotation) % 4) + 4) % 4;
  const family = getOrthoFamilyFromKey(key);
  if (!isPlatformFamily(family)) return null;

  const existingComp =
    BRIDGE_COMPOSITE_BY_KEY.get(key) ??
    STAIRS_COMPOSITE_BY_KEY.get(key) ??
    WOOD_STAIRS_COMPOSITE_BY_KEY.get(key);
  const rawCard = existingComp ? existingComp.cardMask : getOrthoTilePorts(key, 0);
  const rawCorner = existingComp ? existingComp.cornerMask : 0;
  const rotCard = rotateOrthoMask(rawCard, turns);
  const rotCorner = sanitizeOrthoCornerMask(rotCard, rotateOrthoCornerMask(rawCorner, turns));

  if (family === 'stairs') {
    const compKey = `pathStairs_m_${rotCard}_${rotCorner}` as OrthoTileKey;
    if (STAIRS_COMPOSITE_BY_KEY.has(compKey)) return compKey;
    return `pathStairs_m_${rotCard}_0` as OrthoTileKey;
  }
  if (family === 'woodStairs') {
    const compKey = `pathWoodStairs_m_${rotCard}_${rotCorner}` as OrthoTileKey;
    if (WOOD_STAIRS_COMPOSITE_BY_KEY.has(compKey)) return compKey;
    return `pathWoodStairs_m_${rotCard}_0` as OrthoTileKey;
  }

  if (turns === 0 && isOrthoTileKey(key)) {
    return key;
  }
  return resolveOrthoBlobAutotile('bridge', rotCard, rotCorner, 0, 0).key;
}

const BASE_PORTS_BY_CATEGORY: Record<
  'pathDirt' | 'pathCobble' | 'pathPaving' | 'pathBlend' | 'pathRail' | 'pathWater' | 'pathLava' | 'pathBridge' | 'pathEdge',
  readonly number[]
> = {
  pathDirt: [
    ORTHO_DIR_E | ORTHO_DIR_W,
    ORTHO_DIR_N | ORTHO_DIR_S,
    ORTHO_DIR_E | ORTHO_DIR_S,
    ORTHO_DIR_S | ORTHO_DIR_W,
    ORTHO_DIR_N | ORTHO_DIR_W,
    ORTHO_DIR_N | ORTHO_DIR_E | ORTHO_DIR_W,
    ORTHO_DIR_E | ORTHO_DIR_S | ORTHO_DIR_W,
    ORTHO_DIR_N | ORTHO_DIR_E | ORTHO_DIR_S | ORTHO_DIR_W,
    ORTHO_DIR_N | ORTHO_DIR_E | ORTHO_DIR_S | ORTHO_DIR_W,
    ORTHO_DIR_N,
    ORTHO_DIR_E,
    ORTHO_DIR_W,
  ],
  pathCobble: [
    ORTHO_DIR_E | ORTHO_DIR_W,
    ORTHO_DIR_N | ORTHO_DIR_S,
    ORTHO_DIR_E | ORTHO_DIR_S,
    ORTHO_DIR_S | ORTHO_DIR_W,
    ORTHO_DIR_N | ORTHO_DIR_W,
    ORTHO_DIR_N | ORTHO_DIR_E | ORTHO_DIR_W,
    ORTHO_DIR_E | ORTHO_DIR_S | ORTHO_DIR_W,
    ORTHO_DIR_N | ORTHO_DIR_E | ORTHO_DIR_S | ORTHO_DIR_W,
    ORTHO_DIR_N | ORTHO_DIR_E | ORTHO_DIR_S | ORTHO_DIR_W,
    ORTHO_DIR_E | ORTHO_DIR_W,
    ORTHO_DIR_N | ORTHO_DIR_S,
    ORTHO_DIR_N | ORTHO_DIR_S,
  ],
  pathPaving: [
    ORTHO_DIR_E | ORTHO_DIR_W,
    ORTHO_DIR_N | ORTHO_DIR_S,
    ORTHO_DIR_E | ORTHO_DIR_S,
    ORTHO_DIR_S | ORTHO_DIR_W,
    ORTHO_DIR_N | ORTHO_DIR_W,
    ORTHO_DIR_N | ORTHO_DIR_E | ORTHO_DIR_W,
    ORTHO_DIR_E | ORTHO_DIR_S | ORTHO_DIR_W,
    ORTHO_DIR_N | ORTHO_DIR_E | ORTHO_DIR_S | ORTHO_DIR_W,
    ORTHO_DIR_N | ORTHO_DIR_E | ORTHO_DIR_S | ORTHO_DIR_W,
    ORTHO_DIR_E | ORTHO_DIR_W,
    ORTHO_DIR_N | ORTHO_DIR_S,
    ORTHO_DIR_N | ORTHO_DIR_S,
  ],
  pathBlend: [
    ORTHO_DIR_E | ORTHO_DIR_W,
    ORTHO_DIR_N | ORTHO_DIR_S,
    ORTHO_DIR_E | ORTHO_DIR_S,
    ORTHO_DIR_S | ORTHO_DIR_W,
    ORTHO_DIR_N | ORTHO_DIR_W,
    ORTHO_DIR_N | ORTHO_DIR_E | ORTHO_DIR_W,
    ORTHO_DIR_E | ORTHO_DIR_S | ORTHO_DIR_W,
    ORTHO_DIR_N | ORTHO_DIR_S,
    ORTHO_DIR_N | ORTHO_DIR_E | ORTHO_DIR_S | ORTHO_DIR_W,
  ],
  pathRail: [
    ORTHO_DIR_E | ORTHO_DIR_W,
    ORTHO_DIR_N | ORTHO_DIR_S,
    ORTHO_DIR_E | ORTHO_DIR_S,
    ORTHO_DIR_S | ORTHO_DIR_W,
    ORTHO_DIR_N | ORTHO_DIR_W,
    ORTHO_DIR_N | ORTHO_DIR_E | ORTHO_DIR_W,
    ORTHO_DIR_E | ORTHO_DIR_S | ORTHO_DIR_W,
    ORTHO_DIR_N | ORTHO_DIR_E | ORTHO_DIR_S | ORTHO_DIR_W,
    ORTHO_DIR_N | ORTHO_DIR_E | ORTHO_DIR_S | ORTHO_DIR_W,
    ORTHO_DIR_W,
    ORTHO_DIR_S,
  ],
  pathWater: [
    ORTHO_DIR_E | ORTHO_DIR_W,
    ORTHO_DIR_N | ORTHO_DIR_S,
    ORTHO_DIR_E | ORTHO_DIR_S,
    ORTHO_DIR_S | ORTHO_DIR_W,
    ORTHO_DIR_N | ORTHO_DIR_W,
    ORTHO_DIR_N | ORTHO_DIR_E | ORTHO_DIR_W,
    ORTHO_DIR_E | ORTHO_DIR_S | ORTHO_DIR_W,
    ORTHO_DIR_N | ORTHO_DIR_E | ORTHO_DIR_S | ORTHO_DIR_W,
    ORTHO_DIR_N | ORTHO_DIR_E | ORTHO_DIR_S | ORTHO_DIR_W,
    ORTHO_DIR_E | ORTHO_DIR_W,
    ORTHO_DIR_N | ORTHO_DIR_S,
    ORTHO_DIR_N | ORTHO_DIR_S,
  ],
  pathLava: [
    ORTHO_DIR_E | ORTHO_DIR_W,
    ORTHO_DIR_N | ORTHO_DIR_S,
    ORTHO_DIR_E | ORTHO_DIR_S,
    ORTHO_DIR_S | ORTHO_DIR_W,
    ORTHO_DIR_N | ORTHO_DIR_W,
    ORTHO_DIR_N | ORTHO_DIR_E | ORTHO_DIR_W,
    ORTHO_DIR_E | ORTHO_DIR_S | ORTHO_DIR_W,
    ORTHO_DIR_N | ORTHO_DIR_E | ORTHO_DIR_S | ORTHO_DIR_W,
    ORTHO_DIR_N | ORTHO_DIR_E | ORTHO_DIR_S | ORTHO_DIR_W,
    ORTHO_DIR_E | ORTHO_DIR_W,
    ORTHO_DIR_N | ORTHO_DIR_S,
    ORTHO_DIR_N | ORTHO_DIR_S,
  ],
  pathBridge: [
    ORTHO_DIR_E | ORTHO_DIR_W,
    ORTHO_DIR_N | ORTHO_DIR_S,
    ORTHO_DIR_E | ORTHO_DIR_W,
    ORTHO_DIR_E | ORTHO_DIR_W,
    ORTHO_DIR_N | ORTHO_DIR_S,
    ORTHO_DIR_N | ORTHO_DIR_S,
    ORTHO_DIR_E | ORTHO_DIR_W,
    ORTHO_DIR_N | ORTHO_DIR_S,
    ORTHO_DIR_N | ORTHO_DIR_S,
    ORTHO_DIR_N | ORTHO_DIR_S,
    ORTHO_DIR_E | ORTHO_DIR_W,
  ],
  pathEdge: [
    ORTHO_DIR_E | ORTHO_DIR_W,
    ORTHO_DIR_E | ORTHO_DIR_W,
    ORTHO_DIR_E | ORTHO_DIR_W,
    ORTHO_DIR_E | ORTHO_DIR_W,
    ORTHO_DIR_E | ORTHO_DIR_W,
    ORTHO_DIR_E | ORTHO_DIR_W,
    ORTHO_DIR_N | ORTHO_DIR_S,
    ORTHO_DIR_E | ORTHO_DIR_S,
    ORTHO_DIR_E | ORTHO_DIR_W,
  ],
};

export function getOrthoTilePorts(key: string | null | undefined, rotation = 0): number {
  if (!isOrthoTileKey(key)) return 0;
  const wide = WIDE_TILE_BY_KEY.get(key);
  if (wide) {
    return rotateOrthoMask(wide.cardMask, rotation);
  }
  const channelCap = CHANNEL_CAP_BY_KEY.get(key);
  if (channelCap) {
    return rotateOrthoMask(channelCap.cardMask, rotation);
  }
  const roadCap = ROAD_CAP_BY_KEY.get(key);
  if (roadCap) {
    return rotateOrthoMask(roadCap.cardMask, rotation);
  }
  const edgeComp = EDGE_COMPOSITE_BY_KEY.get(key);
  if (edgeComp) {
    return rotateOrthoMask(edgeComp.cardMask, rotation);
  }
  const bridgeComp =
    BRIDGE_COMPOSITE_BY_KEY.get(key) ??
    STAIRS_COMPOSITE_BY_KEY.get(key) ??
    WOOD_STAIRS_COMPOSITE_BY_KEY.get(key);
  if (bridgeComp) {
    return rotateOrthoMask(bridgeComp.cardMask, rotation);
  }
  if (key === 'pathWoodStairs_0') return rotateOrthoMask(ORTHO_DIR_N | ORTHO_DIR_S, rotation);
  if (key === 'pathWoodStairs_1') return rotateOrthoMask(ORTHO_DIR_E | ORTHO_DIR_W, rotation);
  const region = REGION_BY_KEY.get(key);
  if (!region) return 0;
  const table = BASE_PORTS_BY_CATEGORY[region.category as keyof typeof BASE_PORTS_BY_CATEGORY];
  if (!table) return 0;
  const basePorts = table[region.col] ?? 0;
  return rotateOrthoMask(basePorts, rotation);
}

/**
 * Returns true when `key` is a basic straight road/channel/rail segment (`E|W` or `N|S`),
 * as opposed to an explicit curve, T-junction, 4-way cross, or dead-end cap.
 */
export function isOrthoStraightKey(key: string | null | undefined): boolean {
  if (!getOrthoFamilyFromKey(key)) return false;
  const ports = getOrthoTilePorts(key, 0);
  return ports === (ORTHO_DIR_E | ORTHO_DIR_W) || ports === (ORTHO_DIR_N | ORTHO_DIR_S);
}

const SOLID_ROAD_FILL_KEYS = new Set<string>([
  'pathFill_4',
  'pathFill_5',
  'pathFill_6',
  'pathFill_7',
  'pathFill_8',
  'pathFill_11',
]);

const SOLID_WATER_FILL_KEYS = new Set<string>(['pathFill_9', 'pathFill_10']);
const SOLID_LAVA_FILL_KEYS = new Set<string>(['pathFill_12', 'pathFill_13']);

function isPavedBaseFloorKey(key: string): boolean {
  return (
    key.startsWith('cobble_') ||
    key.startsWith('fortress_') ||
    key.startsWith('wood_') ||
    key.startsWith('arrow_') ||
    key.startsWith('grate_')
  );
}

export function isWalkableCrossingKey(value: string | null | undefined): boolean {
  if (typeof value !== 'string') return false;
  return isBridgeFloorKey(value) || value.startsWith('wood_');
}

export function isWaterSurfaceKey(key: string | null | undefined): boolean {
  if (!key) return false;
  return (
    SOLID_WATER_FILL_KEYS.has(key) ||
    key.startsWith('pathWater_') ||
    key.startsWith('water_') ||
    key.startsWith('transWater')
  );
}

export function isLavaSurfaceKey(key: string | null | undefined): boolean {
  if (!key) return false;
  return (
    SOLID_LAVA_FILL_KEYS.has(key) ||
    key.startsWith('pathLava_') ||
    key.startsWith('lava_') ||
    key.startsWith('transLava')
  );
}

/**
 * Water and lava floor tiles are impassable by default for ground entities, bombs, and landings,
 * UNLESS overridden by a walkable bridge, stairs, or wood plank overlay on the same cell.
 */
export function isHazardousFloorKey(
  floorKey: string | null | undefined,
  overlayKey?: string | null | undefined
): boolean {
  if (isWalkableCrossingKey(overlayKey) || isWalkableCrossingKey(floorKey)) return false;
  return isWaterSurfaceKey(floorKey) || isLavaSurfaceKey(floorKey);
}

export type BridgeMaterial = 'stone' | 'wood';

export const WOOD_ON_LAVA_BRIDGE_NOTICE =
  'Los puentes de madera se queman sobre la lava; usá puente o escalera de piedra.';

/**
 * Classifies a bridge, plank, or stair key by its real atlas material:
 * - `stone`: `pathBridge_8..10`, `pathStairs_*`, `pathPaving_*` (fireproof — safe on lava & water)
 * - `wood`: `pathBridge_0..7`, `pathBridge_m_*`, `pathWoodStairs_*`, `wood_*` (burns on lava!)
 */
function getBridgeMaterial(key: string | null | undefined): BridgeMaterial | null {
  if (typeof key !== 'string') return null;
  if (
    key === 'pathBridge_8' ||
    key === 'pathBridge_9' ||
    key === 'pathBridge_10' ||
    key.startsWith('pathStairs_')
  ) {
    return 'stone';
  }
  if (
    key.startsWith('pathBridge_') ||
    key.startsWith('pathWoodStairs_') ||
    key.startsWith('wood_')
  ) {
    return 'wood';
  }
  return null;
}

export function isWoodBridgeOrStairKey(key: string | null | undefined): boolean {
  return getBridgeMaterial(key) === 'wood';
}

export function isStoneBridgeOrStairKey(key: string | null | undefined): boolean {
  return getBridgeMaterial(key) === 'stone';
}

/**
 * Single source of truth for bridge placement over any terrain surface.
 * - Over lava (`pathLava_*`, `pathFill_12`, `pathFill_13`, `lava_*`): ONLY `stone` crossings are allowed.
 * - Over water (`pathWater_*`, `pathFill_9`, `pathFill_10`, `water_*`): both `stone` and `wood` are allowed.
 * - Over void, dry floor, or terrace: both `stone` and `wood` are allowed.
 */
export function canPlaceBridgeOverSurface(
  bridgeKey: string | null | undefined,
  surfaceFloorKey: string | null | undefined
): { allowed: boolean; reason?: string } {
  if (!bridgeKey) return { allowed: true };
  const mat = getBridgeMaterial(bridgeKey);
  if (mat === 'wood' && isLavaSurfaceKey(surfaceFloorKey)) {
    return { allowed: false, reason: WOOD_ON_LAVA_BRIDGE_NOTICE };
  }
  return { allowed: true };
}

function isImpassableOrthoCategory(category: OrthoTileCategory): boolean {
  return category === 'pathWater' || category === 'pathLava';
}

/**
 * Returns true when a non-autotile walkable surface (bridge, paved plaza, solid road fill,
 * or matching water/lava tile) can accept an open connection from `family` along `dirFromNeighborToCell`.
 * Never connects onto grass (`pathFill_0..3`, `grass_*`) or `debris_*` unless bridging across a void gap.
 */
function isWalkableSurfaceConnectableForFamily(
  family: OrthoAutotileFamily,
  neighborKey: string | null | undefined,
  neighborRotation = 0,
  dirFromNeighborToCell = 0
): boolean {
  if (!neighborKey) return false;
  if (
    neighborKey.startsWith('pathBridge_') ||
    neighborKey.startsWith('pathStairs_') ||
    neighborKey.startsWith('pathWoodStairs_')
  ) {
    if (isPlatformFamily(family)) return true;
    if (!ROAD_AUTOTILE_FAMILIES.has(family) && family !== 'rail') return false;
    const bridgePorts = getOrthoTilePorts(neighborKey, neighborRotation);
    return dirFromNeighborToCell === 0 || (bridgePorts & dirFromNeighborToCell) !== 0;
  }
  if (ROAD_AUTOTILE_FAMILIES.has(family) || isPlatformFamily(family) || family === 'rail') {
    if (
      family === 'rail' &&
      !neighborKey.startsWith('pathBridge_') &&
      !neighborKey.startsWith('pathStairs_') &&
      !neighborKey.startsWith('pathWoodStairs_')
    ) {
      return false;
    }
    if (ROAD_AUTOTILE_FAMILIES.has(family) && neighborKey.startsWith('trans')) {
      const ports = getTransitionConnectMaskForFamily(
        family as 'dirt' | 'cobble' | 'paving' | 'blend',
        neighborKey,
        neighborRotation
      );
      return dirFromNeighborToCell === 0 ? ports !== 0 : (ports & dirFromNeighborToCell) !== 0;
    }
    return SOLID_ROAD_FILL_KEYS.has(neighborKey) || isPavedBaseFloorKey(neighborKey);
  }
  if (family === 'water') {
    if (neighborKey.startsWith('transWater')) {
      const ports = getTransitionConnectMaskForFamily('water', neighborKey, neighborRotation);
      return dirFromNeighborToCell === 0 ? ports !== 0 : (ports & dirFromNeighborToCell) !== 0;
    }
    return SOLID_WATER_FILL_KEYS.has(neighborKey) || neighborKey.startsWith('water_');
  }
  if (family === 'lava') {
    if (neighborKey.startsWith('transLava')) {
      const ports = getTransitionConnectMaskForFamily('lava', neighborKey, neighborRotation);
      return dirFromNeighborToCell === 0 ? ports !== 0 : (ports & dirFromNeighborToCell) !== 0;
    }
    return SOLID_LAVA_FILL_KEYS.has(neighborKey) || neighborKey.startsWith('lava_');
  }
  return false;
}

export function computeOrthoMask(neighbors: {
  north: boolean;
  east: boolean;
  south: boolean;
  west: boolean;
}): number {
  return (
    (neighbors.north ? ORTHO_DIR_N : 0) |
    (neighbors.east ? ORTHO_DIR_E : 0) |
    (neighbors.south ? ORTHO_DIR_S : 0) |
    (neighbors.west ? ORTHO_DIR_W : 0)
  );
}

export function computeOrthoCornerMask(
  cardMask: number,
  diagonals: {
    northEast: boolean;
    southEast: boolean;
    southWest: boolean;
    northWest: boolean;
  }
): number {
  const raw =
    (diagonals.northEast ? ORTHO_CORNER_NE : 0) |
    (diagonals.southEast ? ORTHO_CORNER_SE : 0) |
    (diagonals.southWest ? ORTHO_CORNER_SW : 0) |
    (diagonals.northWest ? ORTHO_CORNER_NW : 0);
  return sanitizeOrthoCornerMask(cardMask, raw);
}

export interface ResolvedOrthoTile {
  key: OrthoTileKey;
  /** Quarter-turns clockwise (0=0°, 1=90°, 2=180°, 3=270°). */
  rotation: 0 | 1 | 2 | 3;
  mask: number;
}

function hashCoord(gx: number, gy: number, salt = 0): number {
  let h = (gx * 374761393 + gy * 668265263 + salt * 1442695041) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (h ^ (h >>> 16)) >>> 0;
}

export function pickOrthoGrassKey(gx: number, gy: number): OrthoTileKey {
  const roll = hashCoord(gx, gy, 313) % 10;
  return roll < 6 ? 'pathFill_0' : 'pathFill_1';
}

export function pickOrthoDirtKey(gx: number, gy: number): OrthoTileKey {
  return (hashCoord(gx, gy, 419) & 1) === 0 ? 'pathFill_4' : 'pathFill_5';
}

export function pickOrthoCobbleKey(gx: number, gy: number): OrthoTileKey {
  return (hashCoord(gx, gy, 521) & 1) === 0 ? 'pathFill_6' : 'pathFill_7';
}

export function pickOrthoPavingKey(): OrthoTileKey {
  return 'pathFill_8';
}

export function pickOrthoWaterKey(gx: number, gy: number): OrthoTileKey {
  return (hashCoord(gx, gy, 617) & 1) === 0 ? 'pathFill_9' : 'pathFill_10';
}

export function pickOrthoLavaKey(gx: number, gy: number): OrthoTileKey {
  return (hashCoord(gx, gy, 631) & 1) === 0 ? 'pathFill_12' : 'pathFill_13';
}

/**
 * Pure 4-way orthogonal autotile solver (N=1, E=2, S=4, W=8 — strictly horizontal & vertical).
 * Maps every one of the 16 possible neighbor masks to a verified sprite key + clockwise rotation.
 */
export function resolveOrthoAutotile(
  family: OrthoAutotileFamily,
  maskInput: number,
  gx = 0,
  gy = 0
): ResolvedOrthoTile {
  const mask = maskInput & 15;
  const alt = hashCoord(gx, gy, 709) % 3;

  if (family === 'dirt') {
    switch (mask) {
      case ORTHO_DIR_E | ORTHO_DIR_W:
        return { key: 'pathDirt_0', rotation: 0, mask };
      case ORTHO_DIR_N | ORTHO_DIR_S:
        return { key: 'pathDirt_1', rotation: 0, mask };
      case ORTHO_DIR_E | ORTHO_DIR_S:
        return { key: 'pathDirt_2', rotation: 0, mask };
      case ORTHO_DIR_S | ORTHO_DIR_W:
        return { key: 'pathDirt_3', rotation: 0, mask };
      case ORTHO_DIR_N | ORTHO_DIR_W:
        return { key: 'pathDirt_4', rotation: 0, mask };
      case ORTHO_DIR_N | ORTHO_DIR_E:
        // Rotate corner NW (N|W) 90° CW -> N|E
        return { key: 'pathDirt_4', rotation: 1, mask };
      case ORTHO_DIR_N | ORTHO_DIR_E | ORTHO_DIR_W:
        return { key: 'pathDirt_5', rotation: 0, mask };
      case ORTHO_DIR_E | ORTHO_DIR_S | ORTHO_DIR_W:
        return { key: 'pathDirt_6', rotation: 0, mask };
      case ORTHO_DIR_N | ORTHO_DIR_E | ORTHO_DIR_S:
        // Rotate T (N|E|W) 90° CW -> closed edge on W, opens N|E|S
        return { key: 'pathDirt_5', rotation: 1, mask };
      case ORTHO_DIR_N | ORTHO_DIR_S | ORTHO_DIR_W:
        // Rotate T (E|S|W) 90° CW -> closed edge on E, opens N|S|W
        return { key: 'pathDirt_6', rotation: 1, mask };
      case ORTHO_DIR_N | ORTHO_DIR_E | ORTHO_DIR_S | ORTHO_DIR_W:
        return { key: (hashCoord(gx, gy, 733) & 1) === 0 ? 'pathDirt_7' : 'pathDirt_8', rotation: 0, mask };
      case ORTHO_DIR_N:
        return { key: 'pathDirt_9', rotation: 0, mask };
      case ORTHO_DIR_S:
        // Rotate cap N 180° -> S
        return { key: 'pathDirt_9', rotation: 2, mask };
      case ORTHO_DIR_E:
        return { key: 'pathDirt_10', rotation: 0, mask };
      case ORTHO_DIR_W:
        return { key: 'pathDirt_11', rotation: 0, mask };
      default:
        // Isolated node (mask 0): clean closed dirt hub (ports = 0)
        return { key: 'pathDirt_iso', rotation: 0, mask };
    }
  }

  if (family === 'cobble') {
    const hKey: OrthoTileKey = alt === 0 ? 'pathCobble_9' : 'pathCobble_0';
    const vKey: OrthoTileKey = alt === 0 ? 'pathCobble_10' : alt === 1 ? 'pathCobble_11' : 'pathCobble_1';
    switch (mask) {
      case 0:
        return { key: 'pathCobble_iso', rotation: 0, mask };
      case ORTHO_DIR_E | ORTHO_DIR_W:
        return { key: hKey, rotation: 0, mask };
      case ORTHO_DIR_E:
        return { key: 'pathCobble_cap_e', rotation: 0, mask };
      case ORTHO_DIR_W:
        return { key: 'pathCobble_cap_w', rotation: 0, mask };
      case ORTHO_DIR_N | ORTHO_DIR_S:
        return { key: vKey, rotation: 0, mask };
      case ORTHO_DIR_N:
        return { key: 'pathCobble_cap_n', rotation: 0, mask };
      case ORTHO_DIR_S:
        return { key: 'pathCobble_cap_s', rotation: 0, mask };
      case ORTHO_DIR_E | ORTHO_DIR_S:
        return { key: 'pathCobble_2', rotation: 0, mask };
      case ORTHO_DIR_S | ORTHO_DIR_W:
        return { key: 'pathCobble_3', rotation: 0, mask };
      case ORTHO_DIR_N | ORTHO_DIR_W:
        return { key: 'pathCobble_4', rotation: 0, mask };
      case ORTHO_DIR_N | ORTHO_DIR_E:
        return { key: 'pathCobble_4', rotation: 1, mask };
      case ORTHO_DIR_N | ORTHO_DIR_E | ORTHO_DIR_W:
        return { key: 'pathCobble_5', rotation: 0, mask };
      case ORTHO_DIR_E | ORTHO_DIR_S | ORTHO_DIR_W:
        return { key: 'pathCobble_6', rotation: 0, mask };
      case ORTHO_DIR_N | ORTHO_DIR_E | ORTHO_DIR_S:
        return { key: 'pathCobble_5', rotation: 1, mask };
      case ORTHO_DIR_N | ORTHO_DIR_S | ORTHO_DIR_W:
        return { key: 'pathCobble_6', rotation: 1, mask };
      case ORTHO_DIR_N | ORTHO_DIR_E | ORTHO_DIR_S | ORTHO_DIR_W:
      default:
        return { key: (hashCoord(gx, gy, 761) & 1) === 0 ? 'pathCobble_7' : 'pathCobble_8', rotation: 0, mask };
    }
  }

  if (family === 'paving') {
    const crossKey: OrthoTileKey = (hashCoord(gx, gy, 881) & 1) === 0 ? 'pathPaving_7' : 'pathPaving_8';
    switch (mask) {
      case 0:
        return { key: 'pathPaving_iso', rotation: 0, mask };
      case ORTHO_DIR_E | ORTHO_DIR_W:
        return { key: 'pathPaving_0', rotation: 0, mask };
      case ORTHO_DIR_E:
        return { key: 'pathPaving_cap_e', rotation: 0, mask };
      case ORTHO_DIR_W:
        return { key: 'pathPaving_cap_w', rotation: 0, mask };
      case ORTHO_DIR_N | ORTHO_DIR_S:
        return { key: 'pathPaving_1', rotation: 0, mask };
      case ORTHO_DIR_N:
        return { key: 'pathPaving_cap_n', rotation: 0, mask };
      case ORTHO_DIR_S:
        return { key: 'pathPaving_cap_s', rotation: 0, mask };
      case ORTHO_DIR_E | ORTHO_DIR_S:
        return { key: 'pathPaving_2', rotation: 0, mask };
      case ORTHO_DIR_S | ORTHO_DIR_W:
        return { key: 'pathPaving_3', rotation: 0, mask };
      case ORTHO_DIR_N | ORTHO_DIR_W:
        return { key: 'pathPaving_4', rotation: 0, mask };
      case ORTHO_DIR_N | ORTHO_DIR_E:
        return { key: 'pathPaving_4', rotation: 1, mask };
      case ORTHO_DIR_N | ORTHO_DIR_E | ORTHO_DIR_W:
        return { key: 'pathPaving_5', rotation: 0, mask };
      case ORTHO_DIR_E | ORTHO_DIR_S | ORTHO_DIR_W:
        return { key: 'pathPaving_6', rotation: 0, mask };
      case ORTHO_DIR_N | ORTHO_DIR_E | ORTHO_DIR_S:
        return { key: 'pathPaving_6', rotation: 3, mask };
      case ORTHO_DIR_N | ORTHO_DIR_S | ORTHO_DIR_W:
        return { key: 'pathPaving_6', rotation: 1, mask };
      case ORTHO_DIR_N | ORTHO_DIR_E | ORTHO_DIR_S | ORTHO_DIR_W:
      default:
        return { key: crossKey, rotation: 0, mask };
    }
  }

  if (family === 'blend') {
    const crossKey: OrthoTileKey = 'pathBlend_8';
    switch (mask) {
      case 0:
        return { key: 'pathBlend_iso', rotation: 0, mask };
      case ORTHO_DIR_E | ORTHO_DIR_W:
        return { key: 'pathBlend_0', rotation: 0, mask };
      case ORTHO_DIR_E:
        return { key: 'pathBlend_cap_e', rotation: 0, mask };
      case ORTHO_DIR_W:
        return { key: 'pathBlend_cap_w', rotation: 0, mask };
      case ORTHO_DIR_N | ORTHO_DIR_S:
        return { key: (hashCoord(gx, gy, 911) & 1) === 0 ? 'pathBlend_7' : 'pathBlend_1', rotation: 0, mask };
      case ORTHO_DIR_N:
        return { key: 'pathBlend_cap_n', rotation: 0, mask };
      case ORTHO_DIR_S:
        return { key: 'pathBlend_cap_s', rotation: 0, mask };
      case ORTHO_DIR_E | ORTHO_DIR_S:
        return { key: 'pathBlend_2', rotation: 0, mask };
      case ORTHO_DIR_S | ORTHO_DIR_W:
        return { key: 'pathBlend_3', rotation: 0, mask };
      case ORTHO_DIR_N | ORTHO_DIR_W:
        return { key: 'pathBlend_4', rotation: 0, mask };
      case ORTHO_DIR_N | ORTHO_DIR_E:
        return { key: 'pathBlend_4', rotation: 1, mask };
      case ORTHO_DIR_N | ORTHO_DIR_E | ORTHO_DIR_W:
        return { key: 'pathBlend_5', rotation: 0, mask };
      case ORTHO_DIR_E | ORTHO_DIR_S | ORTHO_DIR_W:
        return alt === 0
          ? { key: 'pathBlend_6', rotation: 0, mask }
          : { key: 'pathBlend_5', rotation: 2, mask };
      case ORTHO_DIR_N | ORTHO_DIR_E | ORTHO_DIR_S:
        return { key: 'pathBlend_5', rotation: 1, mask };
      case ORTHO_DIR_N | ORTHO_DIR_S | ORTHO_DIR_W:
        return { key: 'pathBlend_5', rotation: 3, mask };
      case ORTHO_DIR_N | ORTHO_DIR_E | ORTHO_DIR_S | ORTHO_DIR_W:
      default:
        return { key: crossKey, rotation: 0, mask };
    }
  }

  if (family === 'rail') {
    const crossKey: OrthoTileKey = (hashCoord(gx, gy, 947) & 1) === 0 ? 'pathRail_8' : 'pathRail_7';
    switch (mask) {
      case ORTHO_DIR_E | ORTHO_DIR_W:
        return { key: 'pathRail_0', rotation: 0, mask };
      case ORTHO_DIR_N | ORTHO_DIR_S:
        return { key: 'pathRail_1', rotation: 0, mask };
      case ORTHO_DIR_E | ORTHO_DIR_S:
        return { key: 'pathRail_2', rotation: 0, mask };
      case ORTHO_DIR_S | ORTHO_DIR_W:
        return { key: 'pathRail_3', rotation: 0, mask };
      case ORTHO_DIR_N | ORTHO_DIR_W:
        return { key: 'pathRail_4', rotation: 0, mask };
      case ORTHO_DIR_N | ORTHO_DIR_E:
        return { key: 'pathRail_4', rotation: 1, mask };
      case ORTHO_DIR_E | ORTHO_DIR_S | ORTHO_DIR_W:
        return { key: 'pathRail_6', rotation: 0, mask };
      case ORTHO_DIR_N | ORTHO_DIR_S | ORTHO_DIR_W:
        return { key: 'pathRail_6', rotation: 1, mask };
      case ORTHO_DIR_N | ORTHO_DIR_E | ORTHO_DIR_W:
        return { key: alt === 0 ? 'pathRail_5' : 'pathRail_6', rotation: alt === 0 ? 0 : 2, mask };
      case ORTHO_DIR_N | ORTHO_DIR_E | ORTHO_DIR_S:
        return { key: 'pathRail_6', rotation: 3, mask };
      case ORTHO_DIR_W:
        return { key: 'pathRail_9', rotation: 0, mask };
      case ORTHO_DIR_E:
        return { key: 'pathRail_9', rotation: 2, mask };
      case ORTHO_DIR_S:
        return { key: 'pathRail_10', rotation: 0, mask };
      case ORTHO_DIR_N:
        return { key: 'pathRail_10', rotation: 2, mask };
      case ORTHO_DIR_N | ORTHO_DIR_E | ORTHO_DIR_S | ORTHO_DIR_W:
      default:
        return { key: crossKey, rotation: 0, mask };
    }
  }

  if (family === 'bridge') {
    switch (mask) {
      case ORTHO_DIR_E | ORTHO_DIR_W:
      case ORTHO_DIR_E:
      case ORTHO_DIR_W:
        return { key: 'pathBridge_0', rotation: 0, mask };
      case ORTHO_DIR_N | ORTHO_DIR_S:
      case ORTHO_DIR_N:
      case ORTHO_DIR_S:
        return { key: 'pathBridge_1', rotation: 0, mask };
      case 0:
        return { key: 'pathBridge_0', rotation: 0, mask };
      default: {
        const compKey = `pathBridge_m_${mask}_0` as OrthoTileKey;
        if (BRIDGE_COMPOSITE_BY_KEY.has(compKey)) {
          return { key: compKey, rotation: 0, mask };
        }
        return { key: 'pathBridge_0', rotation: 0, mask };
      }
    }
  }

  if (family === 'stairs') {
    const compKey = `pathStairs_m_${mask}_0` as OrthoTileKey;
    if (STAIRS_COMPOSITE_BY_KEY.has(compKey)) {
      return { key: compKey, rotation: 0, mask };
    }
    return { key: 'pathBridge_8', rotation: 0, mask };
  }

  if (family === 'woodStairs') {
    const compKey = `pathWoodStairs_m_${mask}_0` as OrthoTileKey;
    if (WOOD_STAIRS_COMPOSITE_BY_KEY.has(compKey)) {
      return { key: compKey, rotation: 0, mask };
    }
    return { key: 'pathWoodStairs_0', rotation: 0, mask };
  }

  if (isEdgeAutotileFamily(family)) {
    const prefix = EDGE_FAMILY_META.find((m) => m.family === family)!.prefix;
    const compKey = `pathEdge_${prefix}_${mask}_0` as OrthoTileKey;
    if (EDGE_COMPOSITE_BY_KEY.has(compKey)) {
      return { key: compKey, rotation: 0, mask };
    }
    return { key: `pathEdge_${EDGE_FAMILY_META.find((m) => m.family === family)!.baseCol}` as OrthoTileKey, rotation: 0, mask };
  }

  // Water and Lava channels / moats share identical orthogonal autotile topology
  const channelCat = family === 'lava' ? 'pathLava' : 'pathWater';
  const hKey: OrthoTileKey = (alt === 0 ? `${channelCat}_9` : `${channelCat}_0`) as OrthoTileKey;
  const vKey: OrthoTileKey = (
    alt === 0 ? `${channelCat}_10` : alt === 1 ? `${channelCat}_11` : `${channelCat}_1`
  ) as OrthoTileKey;
  const crossKey: OrthoTileKey = (
    (hashCoord(gx, gy, 997) & 1) === 0 ? `${channelCat}_7` : `${channelCat}_8`
  ) as OrthoTileKey;
  switch (mask) {
    case 0:
      return { key: `${channelCat}_iso` as OrthoTileKey, rotation: 0, mask };
    case ORTHO_DIR_E | ORTHO_DIR_W:
      return { key: hKey, rotation: 0, mask };
    case ORTHO_DIR_E:
      return { key: `${channelCat}_cap_e` as OrthoTileKey, rotation: 0, mask };
    case ORTHO_DIR_W:
      return { key: `${channelCat}_cap_w` as OrthoTileKey, rotation: 0, mask };
    case ORTHO_DIR_N | ORTHO_DIR_S:
      return { key: vKey, rotation: 0, mask };
    case ORTHO_DIR_N:
      return { key: `${channelCat}_cap_n` as OrthoTileKey, rotation: 0, mask };
    case ORTHO_DIR_S:
      return { key: `${channelCat}_cap_s` as OrthoTileKey, rotation: 0, mask };
    case ORTHO_DIR_E | ORTHO_DIR_S:
      return { key: `${channelCat}_2` as OrthoTileKey, rotation: 0, mask };
    case ORTHO_DIR_S | ORTHO_DIR_W:
      return { key: `${channelCat}_3` as OrthoTileKey, rotation: 0, mask };
    case ORTHO_DIR_N | ORTHO_DIR_W:
      return { key: `${channelCat}_4` as OrthoTileKey, rotation: 0, mask };
    case ORTHO_DIR_N | ORTHO_DIR_E:
      return { key: `${channelCat}_4` as OrthoTileKey, rotation: 1, mask };
    case ORTHO_DIR_N | ORTHO_DIR_E | ORTHO_DIR_W:
      return { key: `${channelCat}_5` as OrthoTileKey, rotation: 0, mask };
    case ORTHO_DIR_E | ORTHO_DIR_S | ORTHO_DIR_W:
      return { key: `${channelCat}_6` as OrthoTileKey, rotation: 0, mask };
    case ORTHO_DIR_N | ORTHO_DIR_E | ORTHO_DIR_S:
      return { key: `${channelCat}_6` as OrthoTileKey, rotation: 3, mask };
    case ORTHO_DIR_N | ORTHO_DIR_S | ORTHO_DIR_W:
      return { key: `${channelCat}_6` as OrthoTileKey, rotation: 1, mask };
    case ORTHO_DIR_N | ORTHO_DIR_E | ORTHO_DIR_S | ORTHO_DIR_W:
    default:
      return { key: crossKey, rotation: 0, mask };
  }
}

export function resolveOrthoBlobAutotile(
  family: OrthoAutotileFamily,
  cardMaskInput: number,
  cornerMaskInput: number,
  gx = 0,
  gy = 0
): ResolvedOrthoTile {
  const cardMask = cardMaskInput & 15;
  const cornerMask = sanitizeOrthoCornerMask(cardMask, cornerMaskInput);
  if (family === 'bridge') {
    if (isBridgeCompositeNeeded(cardMask, cornerMask)) {
      const compKey = `pathBridge_m_${cardMask}_${cornerMask}` as OrthoTileKey;
      if (BRIDGE_COMPOSITE_BY_KEY.has(compKey)) {
        return { key: compKey, rotation: 0, mask: cardMask };
      }
    }
    return resolveOrthoAutotile('bridge', cardMask, gx, gy);
  }
  if (family === 'stairs') {
    if (isStairsCompositeNeeded(cardMask, cornerMask)) {
      const compKey = `pathStairs_m_${cardMask}_${cornerMask}` as OrthoTileKey;
      if (STAIRS_COMPOSITE_BY_KEY.has(compKey)) {
        return { key: compKey, rotation: 0, mask: cardMask };
      }
    }
    return resolveOrthoAutotile('stairs', cardMask, gx, gy);
  }
  if (family === 'woodStairs') {
    const compKey = `pathWoodStairs_m_${cardMask}_${cornerMask}` as OrthoTileKey;
    if (WOOD_STAIRS_COMPOSITE_BY_KEY.has(compKey)) {
      return { key: compKey, rotation: 0, mask: cardMask };
    }
    return resolveOrthoAutotile('woodStairs', cardMask, gx, gy);
  }
  if (isEdgeAutotileFamily(family)) {
    const prefix = EDGE_FAMILY_META.find((m) => m.family === family)!.prefix;
    const compKey = `pathEdge_${prefix}_${cardMask}_${cornerMask}` as OrthoTileKey;
    if (EDGE_COMPOSITE_BY_KEY.has(compKey)) {
      return { key: compKey, rotation: 0, mask: cardMask };
    }
    return resolveOrthoAutotile(family, cardMask, gx, gy);
  }
  if (cornerMask > 0 && isWideOrthoFamily(family)) {
    const category =
      family === 'dirt'
        ? 'pathDirt'
        : family === 'cobble'
          ? 'pathCobble'
          : family === 'paving'
            ? 'pathPaving'
            : family === 'blend'
              ? 'pathBlend'
              : family === 'lava'
                ? 'pathLava'
                : 'pathWater';
    const wideKey = `${category}_w_${cardMask}_${cornerMask}` as OrthoTileKey;
    if (WIDE_TILE_BY_KEY.has(wideKey)) {
      return { key: wideKey, rotation: 0, mask: cardMask };
    }
  }
  return resolveOrthoAutotile(family, cardMask, gx, gy);
}

export interface OrthoTileUpdate {
  gx: number;
  gy: number;
  key: OrthoTileKey;
  rotation: 0 | 1 | 2 | 3;
}

export interface ComputeOrthoUpdatesOptions {
  floorRotations?: readonly (readonly number[])[];
  platformOverlays?: readonly (readonly (string | null)[])[];
  edgeStairs?: readonly (readonly (number | null)[])[];
  isBlockedCell?: (x: number, y: number) => boolean;
  preferredKey?: string | null;
  preferredRotation?: 0 | 1 | 2 | 3;
  /** When true, (gx, gy) keeps preferredKey + preferredRotation and neighbors adapt to its ports. */
  forceExactPiece?: boolean;
}

function getTerrainEdgeOverlayAt(
  floorTiles: readonly (readonly (string | null)[])[],
  platformOverlays: readonly (readonly (string | null)[])[] | undefined,
  x: number,
  y: number
): string | null {
  const ov = platformOverlays?.[y]?.[x];
  if (isPreservableEdgeKey(ov)) return ov!;
  const fl = floorTiles[y]?.[x];
  if (isPreservableEdgeKey(fl)) return fl!;
  return null;
}

function hasConnectingPlatformAcrossEdge(
  floorTiles: readonly (readonly (string | null)[])[],
  rotations: readonly (readonly number[])[] | undefined,
  platformOverlays: readonly (readonly (string | null)[])[] | undefined,
  edgeStairs: readonly (readonly (number | null)[])[] | undefined,
  cx: number,
  cy: number,
  nx: number,
  ny: number,
  dirFromCtoN: number
): boolean {
  if (dirFromCtoN !== 0 && ((edgeStairs?.[cy]?.[cx] ?? 0) & dirFromCtoN) !== 0) {
    return true;
  }
  const oppDir = dirFromCtoN === 0 ? 0 : oppositeOrthoDir(dirFromCtoN);
  if (oppDir !== 0 && ((edgeStairs?.[ny]?.[nx] ?? 0) & oppDir) !== 0) {
    return true;
  }
  const checkPlatformCell = (px: number, py: number, reqPort: number): boolean => {
    const ov = platformOverlays?.[py]?.[px];
    const fl = floorTiles[py]?.[px];
    const key =
      ov && isPlatformFamily(getOrthoFamilyFromKey(ov))
        ? ov
        : fl && isPlatformFamily(getOrthoFamilyFromKey(fl))
          ? fl
          : null;
    if (!key) return false;
    if (reqPort === 0) return true;
    const rot = ov && ov === key ? 0 : normalizeTileRotation(rotations?.[py]?.[px]);
    return (getOrthoTilePorts(key, rot) & reqPort) !== 0;
  };
  return checkPlatformCell(cx, cy, dirFromCtoN) || checkPlatformCell(nx, ny, oppDir);
}

export interface TerrainEdgeSeparationOptions {
  ignoreRailedPlatforms?: boolean;
}

export function getThinBarrierClosedMaskAt(
  floorTiles: readonly (readonly (string | null)[])[],
  rotations: readonly (readonly number[])[] | undefined,
  platformOverlays: readonly (readonly (string | null)[])[] | undefined,
  edgeStairs: readonly (readonly (number | null)[])[] | undefined,
  x: number,
  y: number,
  ignoreRailedPlatforms = false
): number {
  const ov = platformOverlays?.[y]?.[x];
  if (isRailedPlatformKey(ov)) {
    if (ignoreRailedPlatforms) return 0;
    return (~(getOrthoTilePorts(ov, 0) & 15)) & 15;
  }
  if (isPreservableEdgeKey(ov)) {
    const rawClosed = (~(getOrthoTilePorts(ov, 0) & 15)) & 15;
    const stairOpen = (edgeStairs?.[y]?.[x] ?? 0) & 15;
    return rawClosed & ~stairOpen;
  }
  const fl = floorTiles[y]?.[x];
  if (isRailedPlatformKey(fl)) {
    if (ignoreRailedPlatforms) return 0;
    const rot = normalizeTileRotation(rotations?.[y]?.[x]);
    return (~(getOrthoTilePorts(fl, rot) & 15)) & 15;
  }
  if (isPreservableEdgeKey(fl)) {
    const rot = normalizeTileRotation(rotations?.[y]?.[x]);
    const rawClosed = (~(getOrthoTilePorts(fl, rot) & 15)) & 15;
    const stairOpen = (edgeStairs?.[y]?.[x] ?? 0) & 15;
    return rawClosed & ~stairOpen;
  }
  return 0;
}

/**
 * Returns true when cells `(cx, cy)` and `(nx, ny)` are separated by an impassable thin barrier
 * (`pathEdge_*` terrain curb without an `edgeStairs` doorway, or a closed railing on
 * `pathBridge_*` / `pathStairs_*` / `pathWoodStairs_*`).
 * When `dirFromCtoN === 0`, tests all 4 interior cardinal edges of the 2x2 corner square.
 */
export function isSeparatedByTerrainEdge(
  floorTiles: readonly (readonly (string | null)[])[],
  rotations: readonly (readonly number[])[] | undefined,
  platformOverlays: readonly (readonly (string | null)[])[] | undefined,
  cx: number,
  cy: number,
  nx: number,
  ny: number,
  dirFromCtoN: number,
  edgeStairs?: readonly (readonly (number | null)[])[],
  options?: TerrainEdgeSeparationOptions
): boolean {
  const ignoreRailed = Boolean(options?.ignoreRailedPlatforms);
  const isCardinalBlocked = (ax: number, ay: number, bx: number, by: number, bit: number): boolean => {
    const opp = oppositeOrthoDir(bit);
    const closedA = getThinBarrierClosedMaskAt(
      floorTiles,
      rotations,
      platformOverlays,
      edgeStairs,
      ax,
      ay,
      ignoreRailed
    );
    if ((closedA & bit) !== 0) return true;
    const closedB = getThinBarrierClosedMaskAt(
      floorTiles,
      rotations,
      platformOverlays,
      edgeStairs,
      bx,
      by,
      ignoreRailed
    );
    return (closedB & opp) !== 0;
  };

  if (dirFromCtoN !== 0) {
    return isCardinalBlocked(cx, cy, nx, ny, dirFromCtoN);
  }

  const dx = Math.sign(nx - cx);
  const dy = Math.sign(ny - cy);
  if (dx === 0 || dy === 0) return false;
  const dirX = dx > 0 ? ORTHO_DIR_E : ORTHO_DIR_W;
  const dirY = dy > 0 ? ORTHO_DIR_S : ORTHO_DIR_N;
  return (
    isCardinalBlocked(cx, cy, nx, cy, dirX) ||
    isCardinalBlocked(cx, cy, cx, ny, dirY) ||
    isCardinalBlocked(nx, cy, nx, ny, dirY) ||
    isCardinalBlocked(cx, ny, nx, ny, dirX)
  );
}

/**
 * Combines `floorTiles` with any separate `platformOverlays` so platform autotiling
 * continues to see customized railed cells (e.g. cobble inside stone stairs) as connected platforms.
 */
export function buildEffectivePlatformGrid(
  floorTiles: readonly (readonly (string | null)[])[],
  platformOverlays?: readonly (readonly (string | null)[])[]
): (string | null)[][] {
  return floorTiles.map((row, y) =>
    row.map((cell, x) => {
      const overlay = platformOverlays?.[y]?.[x];
      return isRailedPlatformKey(overlay) ? overlay! : cell;
    })
  );
}

/**
 * Combines `floorTiles` with any separate `pathEdge_*` overlays inside `platformOverlays`
 * so all terrain border families see and connect to each other across both layers.
 */
export function buildEffectiveEdgeGrid(
  floorTiles: readonly (readonly (string | null)[])[],
  platformOverlays?: readonly (readonly (string | null)[])[]
): (string | null)[][] {
  return floorTiles.map((row, y) =>
    row.map((cell, x) => {
      const overlay = platformOverlays?.[y]?.[x];
      return isPreservableEdgeKey(overlay) || isRailedPlatformKey(overlay) ? overlay! : cell;
    })
  );
}

function isInteriorWallEmbeddedInEdges(
  tilesGrid: readonly (readonly (string | null)[])[],
  voidMask: readonly (readonly boolean[])[] | undefined,
  isBlockedCell: ((x: number, y: number) => boolean) | undefined,
  wx: number,
  wy: number
): boolean {
  const height = tilesGrid.length;
  const width = tilesGrid[0]?.length ?? 0;
  if (wx < 0 || wy < 0 || wx >= width || wy >= height) return false;
  if (voidMask?.[wy]?.[wx]) return false;
  if (!isBlockedCell?.(wx, wy)) return false;

  const isAdjEdge = (nx: number, ny: number): boolean => {
    if (nx < 0 || ny < 0 || nx >= width || ny >= height) return false;
    if (voidMask?.[ny]?.[nx] || isBlockedCell?.(nx, ny)) return false;
    const nf = getOrthoFamilyFromKey(tilesGrid[ny]?.[nx]);
    return Boolean(nf && isEdgeAutotileFamily(nf));
  };

  const hasN = isAdjEdge(wx, wy - 1);
  const hasE = isAdjEdge(wx + 1, wy);
  const hasS = isAdjEdge(wx, wy + 1);
  const hasW = isAdjEdge(wx - 1, wy);
  const adjEdgeCount = (hasN ? 1 : 0) + (hasE ? 1 : 0) + (hasS ? 1 : 0) + (hasW ? 1 : 0);

  return adjEdgeCount >= 3 || (hasN && hasS) || (hasE && hasW);
}

function oppositeOrthoDir(dir: number): number {
  if (dir === ORTHO_DIR_N) return ORTHO_DIR_S;
  if (dir === ORTHO_DIR_E) return ORTHO_DIR_W;
  if (dir === ORTHO_DIR_S) return ORTHO_DIR_N;
  if (dir === ORTHO_DIR_W) return ORTHO_DIR_E;
  return 0;
}

function normalizeTileRotation(rot: number | undefined): 0 | 1 | 2 | 3 {
  return (((Math.trunc(rot ?? 0) % 4) + 4) % 4) as 0 | 1 | 2 | 3;
}

function isChannelAutotileFamily(family: OrthoAutotileFamily | null | undefined): boolean {
  return family === 'water' || family === 'lava';
}

function isRoadAutotileFamily(family: OrthoAutotileFamily | null | undefined): boolean {
  return Boolean(family && ROAD_AUTOTILE_FAMILIES.has(family));
}

export function applyRoadBoundaryFlush(
  rawCardMask: number,
  cx: number,
  cy: number,
  width: number,
  height: number,
  isBlockedCell?: (x: number, y: number) => boolean,
  selfClosedMask = 0
): number {
  if (
    rawCardMask !== ORTHO_DIR_N &&
    rawCardMask !== ORTHO_DIR_E &&
    rawCardMask !== ORTHO_DIR_S &&
    rawCardMask !== ORTHO_DIR_W
  ) {
    return rawCardMask;
  }
  const isWallNeighbor = (nx: number, ny: number): boolean =>
    nx >= 0 && ny >= 0 && nx < width && ny < height && Boolean(isBlockedCell?.(nx, ny));
  let mask = rawCardMask;
  if (rawCardMask === ORTHO_DIR_N && !(selfClosedMask & ORTHO_DIR_S) && isWallNeighbor(cx, cy + 1)) mask |= ORTHO_DIR_S;
  else if (rawCardMask === ORTHO_DIR_S && !(selfClosedMask & ORTHO_DIR_N) && isWallNeighbor(cx, cy - 1)) mask |= ORTHO_DIR_N;
  else if (rawCardMask === ORTHO_DIR_E && !(selfClosedMask & ORTHO_DIR_W) && isWallNeighbor(cx - 1, cy)) mask |= ORTHO_DIR_W;
  else if (rawCardMask === ORTHO_DIR_W && !(selfClosedMask & ORTHO_DIR_E) && isWallNeighbor(cx + 1, cy)) mask |= ORTHO_DIR_E;
  return mask;
}

export function isOutOfBoundsOrBlocked(
  x: number,
  y: number,
  width: number,
  height: number,
  isBlockedCell?: (x: number, y: number) => boolean
): boolean {
  if (x < 0 || y < 0 || x >= width || y >= height) return true;
  return Boolean(isBlockedCell?.(x, y));
}

export function applyChannelBoundaryFlush(
  rawCardMask: number,
  cx: number,
  cy: number,
  width: number,
  height: number,
  isBlockedCell?: (x: number, y: number) => boolean,
  selfClosedMask = 0
): number {
  let mask = rawCardMask;
  const hasRealNeighbor = rawCardMask !== 0;
  const checkEdge = (nx: number, ny: number, bit: number) => {
    if ((selfClosedMask & bit) !== 0) return;
    const outOfBounds = nx < 0 || ny < 0 || nx >= width || ny >= height;
    if (outOfBounds || (hasRealNeighbor && isBlockedCell?.(nx, ny))) {
      mask |= bit;
    }
  };
  checkEdge(cx, cy - 1, ORTHO_DIR_N);
  checkEdge(cx + 1, cy, ORTHO_DIR_E);
  checkEdge(cx, cy + 1, ORTHO_DIR_S);
  checkEdge(cx - 1, cy, ORTHO_DIR_W);
  return mask;
}

function resolveIsolatedOrExisting(
  family: OrthoAutotileFamily,
  gx: number,
  gy: number,
  preferredKey?: string | null,
  preferredRotation?: 0 | 1 | 2 | 3
): ResolvedOrthoTile {
  if (isChannelAutotileFamily(family)) {
    return resolveOrthoAutotile(family, 0, gx, gy);
  }
  if (
    preferredKey &&
    isOrthoTileKey(preferredKey) &&
    getOrthoFamilyFromKey(preferredKey) === family
  ) {
    return {
      key: preferredKey,
      rotation: normalizeTileRotation(preferredRotation),
      mask: 0,
    };
  }
  return resolveOrthoAutotile(family, 0, gx, gy);
}

const SURROUNDING_8_OFFSETS: readonly { dx: number; dy: number }[] = [
  { dx: 0, dy: -1 },
  { dx: 1, dy: -1 },
  { dx: 1, dy: 0 },
  { dx: 1, dy: 1 },
  { dx: 0, dy: 1 },
  { dx: -1, dy: 1 },
  { dx: -1, dy: 0 },
  { dx: -1, dy: -1 },
];

function doesBridgeNeighborConnect(
  floorTiles: readonly (readonly (string | null)[])[],
  floorRotations: readonly (readonly number[])[] | undefined,
  voidMask: readonly (readonly boolean[])[] | undefined,
  isBlockedCell: ((x: number, y: number) => boolean) | undefined,
  cx: number,
  cy: number,
  nx: number,
  ny: number,
  dirFromSrcToNeighbor = 0,
  platformOverlays?: readonly (readonly (string | null)[])[],
  edgeStairs?: readonly (readonly (number | null)[])[],
  honorOwnClosedRailing = false
): boolean {
  const height = floorTiles.length;
  const width = floorTiles[0]?.length ?? 0;
  if (nx < 0 || ny < 0 || nx >= width || ny >= height) return false;
  if (isBlockedCell?.(nx, ny)) return false;

  // Never cross a closed pathEdge_* terrain curb on the neighbor side unless an edgeStairs doorway opens it
  if (dirFromSrcToNeighbor !== 0) {
    const opp = oppositeOrthoDir(dirFromSrcToNeighbor);
    const nOverlay = platformOverlays?.[ny]?.[nx];
    const nFloor = floorTiles[ny]?.[nx];
    if (isPreservableEdgeKey(nOverlay) || isPreservableEdgeKey(nFloor)) {
      const nClosed = getThinBarrierClosedMaskAt(
        floorTiles,
        floorRotations,
        platformOverlays,
        edgeStairs,
        nx,
        ny,
        false
      );
      if ((nClosed & opp) !== 0) return false;
    }
  }

  const nKey = floorTiles[ny]?.[nx];
  const nFamily = getOrthoFamilyFromKey(nKey);
  if (isPlatformFamily(nFamily)) return true;

  // Existing railed bridges/stairs must not rip open their closed railings to join adjacent roads or rails
  const blockedByOwnRailing = (): boolean => {
    if (!honorOwnClosedRailing || dirFromSrcToNeighbor === 0) return false;
    const srcClosed = getThinBarrierClosedMaskAt(
      floorTiles,
      floorRotations,
      platformOverlays,
      edgeStairs,
      cx,
      cy,
      false
    );
    return (srcClosed & dirFromSrcToNeighbor) !== 0;
  };

  if (nFamily && (ROAD_AUTOTILE_FAMILIES.has(nFamily) || nFamily === 'rail')) {
    if (blockedByOwnRailing()) return false;
    return true;
  }

  // A bridge/stair over void automatically connects onto any active walkable non-water/non-lava land shoreline
  const srcIsVoid = Boolean(voidMask?.[cy]?.[cx]);
  const nIsVoid = Boolean(voidMask?.[ny]?.[nx]);
  if (srcIsVoid && !nIsVoid) {
    if (blockedByOwnRailing()) return false;
    return !isWaterSurfaceKey(nKey) && !isLavaSurfaceKey(nKey);
  }
  return false;
}

function doesBridgeDiagonalMerge(
  floorTiles: readonly (readonly (string | null)[])[],
  floorRotations: readonly (readonly number[])[] | undefined,
  _voidMask: readonly (readonly boolean[])[] | undefined,
  isBlockedCell: ((x: number, y: number) => boolean) | undefined,
  cx: number,
  cy: number,
  dx: -1 | 1,
  dy: -1 | 1,
  platformOverlays?: readonly (readonly (string | null)[])[],
  edgeStairs?: readonly (readonly (number | null)[])[],
  honorOwnClosedRailing = false
): boolean {
  const tx = cx + dx;
  const ty = cy + dy;
  const height = floorTiles.length;
  const width = floorTiles[0]?.length ?? 0;
  if (tx < 0 || ty < 0 || tx >= width || ty >= height) return false;
  if (isBlockedCell?.(tx, ty)) return false;

  const dKey = floorTiles[ty]?.[tx];
  const dFamily = getOrthoFamilyFromKey(dKey);
  if (isPlatformFamily(dFamily)) {
    const tOverlay = platformOverlays?.[ty]?.[tx];
    if (isPreservableEdgeKey(tOverlay) || isPreservableEdgeKey(dKey)) {
      if (
        isSeparatedByTerrainEdge(
          floorTiles,
          floorRotations,
          platformOverlays,
          cx,
          cy,
          tx,
          ty,
          0,
          edgeStairs,
          { ignoreRailedPlatforms: true }
        )
      ) {
        return false;
      }
    }
    return true;
  }
  if (dFamily && ROAD_AUTOTILE_FAMILIES.has(dFamily)) {
    if (
      honorOwnClosedRailing &&
      isSeparatedByTerrainEdge(
        floorTiles,
        floorRotations,
        platformOverlays,
        cx,
        cy,
        tx,
        ty,
        0,
        edgeStairs,
        { ignoreRailedPlatforms: false }
      )
    ) {
      return false;
    }
    return true;
  }
  return false;
}

function canNeighborAffectRoadRefresh(srcFamily: OrthoAutotileFamily, neighborFamily: OrthoAutotileFamily | null): boolean {
  if (!neighborFamily) return false;
  if (areOrthoFamiliesCompatible(srcFamily, neighborFamily)) return true;
  if (isPlatformFamily(srcFamily)) return ROAD_AUTOTILE_FAMILIES.has(neighborFamily) || neighborFamily === 'rail';
  if (isPlatformFamily(neighborFamily)) return ROAD_AUTOTILE_FAMILIES.has(srcFamily) || srcFamily === 'rail';
  return false;
}

function resolvePreferredStraightBridgeVariant(
  resolved: ResolvedOrthoTile,
  preferredKey: string | null | undefined,
  preferredRotation: 0 | 1 | 2 | 3,
  cellFamily: 'bridge' | 'stairs' | 'woodStairs' = 'bridge'
): ResolvedOrthoTile {
  if (!preferredKey || getOrthoFamilyFromKey(preferredKey) !== cellFamily || resolved.mask === 0) {
    return resolved;
  }

  const isStairsComp =
    (cellFamily === 'stairs' && STAIRS_COMPOSITE_BY_KEY.has(resolved.key)) ||
    (cellFamily === 'woodStairs' && WOOD_STAIRS_COMPOSITE_BY_KEY.has(resolved.key));
  const compPrefix = cellFamily === 'woodStairs' ? 'pathWoodStairs_m_' : 'pathStairs_m_';

  if (isStairsComp) {
    const stairRole = getStairsCompositeFloorRole(resolved.mask, 0);
    if (stairRole === 'flat') return resolved;

    const rawPorts = getOrthoTilePorts(preferredKey, 0);
    if (
      rawPorts !== 0 &&
      rawPorts !== (ORTHO_DIR_N | ORTHO_DIR_S) &&
      rawPorts !== (ORTHO_DIR_E | ORTHO_DIR_W) &&
      rawPorts !== ORTHO_DIR_N &&
      rawPorts !== ORTHO_DIR_E &&
      rawPorts !== ORTHO_DIR_S &&
      rawPorts !== ORTHO_DIR_W
    ) {
      return resolved;
    }

    const baseAxis =
      rawPorts === 0 || (rawPorts & (ORTHO_DIR_N | ORTHO_DIR_S)) !== 0 ? 'vert' : 'horiz';
    const prefAxis =
      baseAxis === 'vert'
        ? preferredRotation % 2 === 0
          ? 'vert'
          : 'horiz'
        : preferredRotation % 2 === 0
          ? 'horiz'
          : 'vert';
    if (prefAxis !== stairRole) return resolved;

    const wantsFlipped =
      baseAxis === 'vert'
        ? preferredRotation === 2 || preferredRotation === 3
        : preferredRotation === 2 || preferredRotation === 1;
    if (!wantsFlipped) return resolved;

    if (resolved.mask === (ORTHO_DIR_N | ORTHO_DIR_S)) {
      return { key: resolved.key, rotation: 2, mask: resolved.mask };
    }
    if (resolved.mask === ORTHO_DIR_N) {
      return { key: `${compPrefix}${ORTHO_DIR_S}_0` as OrthoTileKey, rotation: 2, mask: resolved.mask };
    }
    if (resolved.mask === ORTHO_DIR_S) {
      return { key: `${compPrefix}${ORTHO_DIR_N}_0` as OrthoTileKey, rotation: 2, mask: resolved.mask };
    }
    if (resolved.mask === (ORTHO_DIR_E | ORTHO_DIR_W)) {
      return { key: resolved.key, rotation: 2, mask: resolved.mask };
    }
    if (resolved.mask === ORTHO_DIR_E) {
      return { key: `${compPrefix}${ORTHO_DIR_W}_0` as OrthoTileKey, rotation: 2, mask: resolved.mask };
    }
    if (resolved.mask === ORTHO_DIR_W) {
      return { key: `${compPrefix}${ORTHO_DIR_E}_0` as OrthoTileKey, rotation: 2, mask: resolved.mask };
    }
    return resolved;
  }

  if (isOrthoStraightKey(preferredKey) && !BRIDGE_COMPOSITE_BY_KEY.has(resolved.key)) {
    const prefPorts = getOrthoTilePorts(preferredKey, preferredRotation);
    const resolvedPorts = getOrthoTilePorts(resolved.key, resolved.rotation);
    const prefVert = (prefPorts & (ORTHO_DIR_N | ORTHO_DIR_S)) !== 0 && (prefPorts & (ORTHO_DIR_E | ORTHO_DIR_W)) === 0;
    const resVert = (resolvedPorts & (ORTHO_DIR_N | ORTHO_DIR_S)) !== 0 && (resolvedPorts & (ORTHO_DIR_E | ORTHO_DIR_W)) === 0;
    const prefHoriz = (prefPorts & (ORTHO_DIR_E | ORTHO_DIR_W)) !== 0 && (prefPorts & (ORTHO_DIR_N | ORTHO_DIR_S)) === 0;
    const resHoriz = (resolvedPorts & (ORTHO_DIR_E | ORTHO_DIR_W)) !== 0 && (resolvedPorts & (ORTHO_DIR_N | ORTHO_DIR_S)) === 0;
    if ((prefVert && resVert) || (prefHoriz && resHoriz)) {
      return { key: preferredKey as OrthoTileKey, rotation: preferredRotation, mask: resolved.mask };
    }
  }
  return resolved;
}

function resolvePreferredBlendVariant(
  resolved: ResolvedOrthoTile,
  preferredKey: string | null | undefined,
  preferredRotation: 0 | 1 | 2 | 3,
  family: OrthoAutotileFamily,
  cardMask: number,
  cornerMask: number
): ResolvedOrthoTile {
  if (family !== 'blend' || preferredKey !== 'pathBlend_0' || cornerMask !== 0) {
    return resolved;
  }
  const rot = normalizeTileRotation(preferredRotation);
  const prefPorts = getOrthoTilePorts('pathBlend_0', rot);
  if (prefPorts === (cardMask & 15)) {
    return { key: 'pathBlend_0', rotation: rot, mask: cardMask & 15 };
  }
  return resolved;
}

/**
 * Pure helper used by the Map Editor when auto-connecting orthogonal paths:
 * computes the updated tile keys & rotations for (gx, gy) and its 8 surrounding neighbors.
 * - Adjacent 2x2 / wider compatible roads, bridges, and water canals merge corners seamlessly into wide paths.
 * - Bridges (`pathBridge_*`) can also be placed across void abyss cells, auto-orient between land shores,
 *   merge with adjacent bridges into L/T/cross/wide decks, and open/join neighboring roads & rails.
 * - Solid walls (`isBlockedCell`) and unbridged void (`voidMask`) never act as open neighbors.
 * - When `forceExactPiece` is true, `(gx, gy)` honors `preferredKey` + `preferredRotation` and compatible
 *   neighbors automatically open/close to match its exact N/E/S/W ports.
 * - Isolated cells (`mask === 0`) preserve the user's chosen straight orientation/rotation.
 */
export function computeOrthoAutotileUpdates(
  floorTiles: readonly (readonly (string | null)[])[],
  gx: number,
  gy: number,
  family: OrthoAutotileFamily,
  voidMask?: readonly (readonly boolean[])[],
  options?: ComputeOrthoUpdatesOptions
): OrthoTileUpdate[] {
  const height = floorTiles.length;
  const width = floorTiles[0]?.length ?? 0;
  const isVoidBridgedAt = (x: number, y: number): boolean =>
    isBridgeFloorKey(floorTiles[y]?.[x]) || isBridgeFloorKey(options?.platformOverlays?.[y]?.[x]);
  if (gx < 0 || gy < 0 || gx >= width || gy >= height) return [];
  if (voidMask?.[gy]?.[gx] && !isPlatformFamily(family) && !isVoidBridgedAt(gx, gy)) return [];

  const isBlockedCell = options?.isBlockedCell;
  const floorRotations = options?.floorRotations;
  const platformOverlays = options?.platformOverlays;
  const hasForcedCenter =
    Boolean(options?.forceExactPiece) &&
    Boolean(options?.preferredKey) &&
    isOrthoTileKey(options?.preferredKey);
  const forcedCenterKey = hasForcedCenter ? (options!.preferredKey as OrthoTileKey) : null;
  const forcedCenterRot = normalizeTileRotation(options?.preferredRotation);
  const forcedCenterPorts = forcedCenterKey
    ? getOrthoTilePorts(forcedCenterKey, forcedCenterRot)
    : 0;

  const isValidActive = (x: number, y: number): boolean => {
    if (x < 0 || y < 0 || x >= width || y >= height) return false;
    if (isBlockedCell?.(x, y)) return false;
    if (voidMask?.[y]?.[x]) {
      if (x === gx && y === gy) return isPlatformFamily(family) || isVoidBridgedAt(x, y);
      return isBridgeFloorKey(floorTiles[y]?.[x]) || isBridgeFloorKey(platformOverlays?.[y]?.[x]);
    }
    return true;
  };

  const getCellFamily = (x: number, y: number): OrthoAutotileFamily | null => {
    if (!isValidActive(x, y)) return null;
    if (x === gx && y === gy) return family;
    return getOrthoFamilyFromKey(floorTiles[y]?.[x]);
  };

  let resolvedCenterKey: OrthoTileKey | null = forcedCenterKey;
  let resolvedCenterRot: 0 | 1 | 2 | 3 = forcedCenterRot;
  let workingTiles: readonly (readonly (string | null)[])[] = floorTiles;
  let workingRotations: readonly (readonly number[])[] | undefined = floorRotations;
  const syncWorkingCenter = () => {
    if (!resolvedCenterKey) return;
    workingTiles = floorTiles.map((row, ry) =>
      ry === gy ? row.map((v, rx) => (rx === gx ? resolvedCenterKey : v)) : row
    );
    if (floorRotations) {
      workingRotations = floorRotations.map((row, ry) =>
        ry === gy ? row.map((v, rx) => (rx === gx ? resolvedCenterRot : v)) : row
      );
    }
  };
  if (forcedCenterKey) {
    syncWorkingCenter();
  }

  const doesNeighborConnect = (
    srcFamily: OrthoAutotileFamily,
    cx: number,
    cy: number,
    nx: number,
    ny: number,
    dirFromSrcToNeighbor: number
  ): boolean => {
    if (isEdgeAutotileFamily(srcFamily)) {
      if (isInteriorWallEmbeddedInEdges(workingTiles, voidMask, isBlockedCell, nx, ny)) {
        return true;
      }
      if (!isValidActive(nx, ny)) return false;
      const nFamily = getCellFamily(nx, ny);
      return Boolean(nFamily && areOrthoFamiliesCompatible(srcFamily, nFamily));
    }
    if (!isValidActive(nx, ny)) return false;
    if (isPlatformFamily(srcFamily)) {
      return doesBridgeNeighborConnect(
        workingTiles,
        workingRotations,
        voidMask,
        isBlockedCell,
        cx,
        cy,
        nx,
        ny,
        dirFromSrcToNeighbor,
        platformOverlays,
        options?.edgeStairs,
        !(cx === gx && cy === gy)
      );
    }
    const isChannel = isChannelAutotileFamily(srcFamily);
    if (
      isSeparatedByTerrainEdge(
        workingTiles,
        workingRotations,
        platformOverlays,
        cx,
        cy,
        nx,
        ny,
        dirFromSrcToNeighbor,
        options?.edgeStairs,
        { ignoreRailedPlatforms: isChannel }
      )
    ) {
      return false;
    }
    if (nx === gx && ny === gy) {
      if (forcedCenterKey) {
        const portOnCenterFacingNeighbor = oppositeOrthoDir(dirFromSrcToNeighbor);
        return (forcedCenterPorts & portOnCenterFacingNeighbor) !== 0;
      }
      if (isPlatformFamily(family) && !isPlatformFamily(srcFamily) && resolvedCenterKey) {
        const bridgePorts = getOrthoTilePorts(resolvedCenterKey, resolvedCenterRot);
        return (bridgePorts & oppositeOrthoDir(dirFromSrcToNeighbor)) !== 0;
      }
    }

    const nOverlay = platformOverlays?.[ny]?.[nx];
    if (!isChannel && nOverlay && isPlatformFamily(getOrthoFamilyFromKey(nOverlay))) {
      return isWalkableSurfaceConnectableForFamily(
        srcFamily,
        nOverlay,
        0,
        oppositeOrthoDir(dirFromSrcToNeighbor)
      );
    }

    const nFamily = getCellFamily(nx, ny);
    if (nFamily) {
      if (isPlatformFamily(nFamily)) {
        const nKey = workingTiles[ny]?.[nx];
        const nRot = workingRotations?.[ny]?.[nx] ?? 0;
        return isWalkableSurfaceConnectableForFamily(
          srcFamily,
          nKey,
          nRot,
          oppositeOrthoDir(dirFromSrcToNeighbor)
        );
      }
      return areOrthoFamiliesCompatible(srcFamily, nFamily);
    }
    const nKey = workingTiles[ny]?.[nx];
    const nRot = workingRotations?.[ny]?.[nx] ?? 0;
    return isWalkableSurfaceConnectableForFamily(
      srcFamily,
      nKey,
      nRot,
      oppositeOrthoDir(dirFromSrcToNeighbor)
    );
  };

  const doesDiagonalMerge = (
    srcFamily: OrthoAutotileFamily,
    cx: number,
    cy: number,
    dx: -1 | 1,
    dy: -1 | 1
  ): boolean => {
    if (isPlatformFamily(srcFamily)) {
      return doesBridgeDiagonalMerge(
        workingTiles,
        workingRotations,
        voidMask,
        isBlockedCell,
        cx,
        cy,
        dx,
        dy,
        platformOverlays,
        options?.edgeStairs,
        !(cx === gx && cy === gy)
      );
    }
    if (isEdgeAutotileFamily(srcFamily)) {
      const tx = cx + dx;
      const ty = cy + dy;
      if (isInteriorWallEmbeddedInEdges(workingTiles, voidMask, isBlockedCell, tx, ty)) {
        return true;
      }
      if (!isValidActive(tx, ty)) return false;
      const dFamily = getCellFamily(tx, ty);
      return Boolean(dFamily && areOrthoFamiliesCompatible(srcFamily, dFamily));
    }
    if (!isWideOrthoFamily(srcFamily)) return false;
    const tx = cx + dx;
    const ty = cy + dy;
    if (!isValidActive(tx, ty)) return false;
    const isChannel = isChannelAutotileFamily(srcFamily);
    if (
      isSeparatedByTerrainEdge(
        workingTiles,
        workingRotations,
        platformOverlays,
        cx,
        cy,
        tx,
        ty,
        0,
        options?.edgeStairs,
        { ignoreRailedPlatforms: isChannel }
      )
    ) {
      return false;
    }

    const reqPortX = dx > 0 ? ORTHO_DIR_W : ORTHO_DIR_E;
    const reqPortY = dy > 0 ? ORTHO_DIR_N : ORTHO_DIR_S;
    if (tx === gx && ty === gy && forcedCenterKey) {
      return (forcedCenterPorts & (reqPortX | reqPortY)) === (reqPortX | reqPortY);
    }
    if (!isChannel && isBridgeFloorKey(platformOverlays?.[ty]?.[tx])) {
      return false;
    }

    const dFamily = getCellFamily(tx, ty);
    if (dFamily) {
      return isWideOrthoFamily(dFamily) && areOrthoFamiliesCompatible(srcFamily, dFamily);
    }
    const dKey = floorTiles[ty]?.[tx];
    if (!dKey || isBridgeFloorKey(dKey)) return false;
    return isWalkableSurfaceConnectableForFamily(srcFamily, dKey, floorRotations?.[ty]?.[tx] ?? 0, 0);
  };

  const resolveCell = (
    cellFamily: OrthoAutotileFamily,
    cx: number,
    cy: number,
    preferredKey?: string | null,
    preferredRotation?: 0 | 1 | 2 | 3,
    preserveIsolatedStraight = false
  ): ResolvedOrthoTile => {
    const rawCardMask = computeOrthoMask({
      north: doesNeighborConnect(cellFamily, cx, cy, cx, cy - 1, ORTHO_DIR_N),
      east: doesNeighborConnect(cellFamily, cx, cy, cx + 1, cy, ORTHO_DIR_E),
      south: doesNeighborConnect(cellFamily, cx, cy, cx, cy + 1, ORTHO_DIR_S),
      west: doesNeighborConnect(cellFamily, cx, cy, cx - 1, cy, ORTHO_DIR_W),
    });
    const isChannel = isChannelAutotileFamily(cellFamily);
    const selfClosedMask = getThinBarrierClosedMaskAt(
      workingTiles,
      workingRotations,
      platformOverlays,
      options?.edgeStairs,
      cx,
      cy,
      isChannel
    );
    const cardMask = isChannel
      ? applyChannelBoundaryFlush(rawCardMask, cx, cy, width, height, isBlockedCell, selfClosedMask)
      : isRoadAutotileFamily(cellFamily)
        ? applyRoadBoundaryFlush(rawCardMask, cx, cy, width, height, isBlockedCell, selfClosedMask)
        : rawCardMask;
    if (cardMask === 0) {
      if (!preserveIsolatedStraight || isOrthoStraightKey(preferredKey)) {
        return resolveIsolatedOrExisting(cellFamily, cx, cy, preferredKey, preferredRotation);
      }
      return resolveOrthoAutotile(cellFamily, 0, cx, cy);
    }
    const diagMerge = (dx: -1 | 1, dy: -1 | 1): boolean => {
      if (
        isChannel &&
        rawCardMask !== 0 &&
        !(selfClosedMask & (dx > 0 ? ORTHO_DIR_E : ORTHO_DIR_W)) &&
        !(selfClosedMask & (dy > 0 ? ORTHO_DIR_S : ORTHO_DIR_N)) &&
        isOutOfBoundsOrBlocked(cx + dx, cy + dy, width, height, isBlockedCell)
      ) {
        return true;
      }
      return doesDiagonalMerge(cellFamily, cx, cy, dx, dy);
    };
    const cornerMask = computeOrthoCornerMask(cardMask, {
      northEast:
        (cardMask & (ORTHO_DIR_N | ORTHO_DIR_E)) === (ORTHO_DIR_N | ORTHO_DIR_E) &&
        diagMerge(1, -1),
      southEast:
        (cardMask & (ORTHO_DIR_S | ORTHO_DIR_E)) === (ORTHO_DIR_S | ORTHO_DIR_E) &&
        diagMerge(1, 1),
      southWest:
        (cardMask & (ORTHO_DIR_S | ORTHO_DIR_W)) === (ORTHO_DIR_S | ORTHO_DIR_W) &&
        diagMerge(-1, 1),
      northWest:
        (cardMask & (ORTHO_DIR_N | ORTHO_DIR_W)) === (ORTHO_DIR_N | ORTHO_DIR_W) &&
        diagMerge(-1, -1),
    });
    const resolved = resolveOrthoBlobAutotile(cellFamily, cardMask, cornerMask, cx, cy);
    if (isPlatformFamily(cellFamily)) {
      return resolvePreferredStraightBridgeVariant(
        resolved,
        preferredKey,
        normalizeTileRotation(preferredRotation),
        cellFamily
      );
    }
    if (cellFamily === 'blend') {
      return resolvePreferredBlendVariant(
        resolved,
        preferredKey,
        normalizeTileRotation(preferredRotation),
        cellFamily,
        cardMask,
        cornerMask
      );
    }
    return resolved;
  };

  const updates: OrthoTileUpdate[] = [];

  if (forcedCenterKey) {
    updates.push({ gx, gy, key: forcedCenterKey, rotation: forcedCenterRot });
  } else {
    const centerResolved = resolveCell(
      family,
      gx,
      gy,
      options?.preferredKey,
      options?.preferredRotation,
      false
    );
    resolvedCenterKey = centerResolved.key;
    resolvedCenterRot = centerResolved.rotation;
    syncWorkingCenter();
    updates.push({ gx, gy, key: centerResolved.key, rotation: centerResolved.rotation });
  }

  for (const offset of SURROUNDING_8_OFFSETS) {
    const cx = gx + offset.dx;
    const cy = gy + offset.dy;
    if (!isValidActive(cx, cy)) continue;
    const cellFamily = getCellFamily(cx, cy);
    if (!canNeighborAffectRoadRefresh(family, cellFamily) || !cellFamily) continue;
    const existingKey = floorTiles[cy]?.[cx];
    const existingRot = normalizeTileRotation(floorRotations?.[cy]?.[cx]);
    const resolved = resolveCell(cellFamily, cx, cy, existingKey, existingRot, true);
    if (
      offset.dx !== 0 &&
      offset.dy !== 0 &&
      resolved.key === existingKey &&
      resolved.rotation === existingRot
    ) {
      continue;
    }
    updates.push({ gx: cx, gy: cy, key: resolved.key, rotation: resolved.rotation });
  }

  return updates;
}

export interface ComputeOrthoNeighborsOptions {
  floorRotations?: readonly (readonly number[])[];
  platformOverlays?: readonly (readonly (string | null)[])[];
  edgeStairs?: readonly (readonly (number | null)[])[];
  isBlockedCell?: (x: number, y: number) => boolean;
  /** Treat (gx, gy) as cleared/empty even before floorTiles is mutated. */
  treatCenterAsCleared?: boolean;
}

/**
 * Recomputes the 8 surrounding autotile neighbors around `(gx, gy)` using the current state
 * of `(gx, gy)` (whether it became grass, a bridge, a paved plaza, a solid wall, or cleared).
 */
export function computeOrthoNeighborsRefresh(
  floorTiles: readonly (readonly (string | null)[])[],
  gx: number,
  gy: number,
  voidMask?: readonly (readonly boolean[])[],
  options?: ComputeOrthoNeighborsOptions
): OrthoTileUpdate[] {
  const height = floorTiles.length;
  const width = floorTiles[0]?.length ?? 0;
  if (gx < 0 || gy < 0 || gx >= width || gy >= height) return [];

  const isBlockedCell = options?.isBlockedCell;
  const floorRotations = options?.floorRotations;
  const platformOverlays = options?.platformOverlays;
  const treatCenterAsCleared = Boolean(options?.treatCenterAsCleared);

  const getCellKey = (x: number, y: number): string | null => {
    if (treatCenterAsCleared && x === gx && y === gy) return null;
    return floorTiles[y]?.[x] ?? null;
  };

  const isValidActive = (x: number, y: number): boolean => {
    if (x < 0 || y < 0 || x >= width || y >= height) return false;
    if (isBlockedCell?.(x, y)) return false;
    if (voidMask?.[y]?.[x]) {
      if (isBridgeFloorKey(getCellKey(x, y))) return true;
      return !(treatCenterAsCleared && x === gx && y === gy) && isBridgeFloorKey(platformOverlays?.[y]?.[x]);
    }
    return true;
  };

  const getCellFamily = (x: number, y: number): OrthoAutotileFamily | null => {
    if (!isValidActive(x, y)) return null;
    return getOrthoFamilyFromKey(getCellKey(x, y));
  };

  const effectiveFloorView = treatCenterAsCleared
    ? floorTiles.map((row, ry) => (ry === gy ? row.map((v, rx) => (rx === gx ? null : v)) : row))
    : floorTiles;

  const doesNeighborConnect = (
    srcFamily: OrthoAutotileFamily,
    cx: number,
    cy: number,
    nx: number,
    ny: number,
    dirFromSrcToNeighbor: number
  ): boolean => {
    if (isEdgeAutotileFamily(srcFamily)) {
      if (isInteriorWallEmbeddedInEdges(effectiveFloorView, voidMask, isBlockedCell, nx, ny)) {
        return true;
      }
      if (!isValidActive(nx, ny)) return false;
      const nFamily = getCellFamily(nx, ny);
      return Boolean(nFamily && areOrthoFamiliesCompatible(srcFamily, nFamily));
    }
    if (!isValidActive(nx, ny)) return false;
    if (isPlatformFamily(srcFamily)) {
      return doesBridgeNeighborConnect(
        effectiveFloorView,
        floorRotations,
        voidMask,
        isBlockedCell,
        cx,
        cy,
        nx,
        ny,
        dirFromSrcToNeighbor,
        platformOverlays,
        options?.edgeStairs,
        true
      );
    }
    const isChannel = isChannelAutotileFamily(srcFamily);
    if (
      isSeparatedByTerrainEdge(
        effectiveFloorView,
        floorRotations,
        platformOverlays,
        cx,
        cy,
        nx,
        ny,
        dirFromSrcToNeighbor,
        options?.edgeStairs,
        { ignoreRailedPlatforms: isChannel }
      )
    ) {
      return false;
    }
    const nOverlay = platformOverlays?.[ny]?.[nx];
    if (!isChannel && nOverlay && isPlatformFamily(getOrthoFamilyFromKey(nOverlay))) {
      return isWalkableSurfaceConnectableForFamily(
        srcFamily,
        nOverlay,
        0,
        oppositeOrthoDir(dirFromSrcToNeighbor)
      );
    }
    const nFamily = getCellFamily(nx, ny);
    if (nFamily) {
      if (isPlatformFamily(nFamily)) {
        const nKey = getCellKey(nx, ny);
        const nRot = floorRotations?.[ny]?.[nx] ?? 0;
        return isWalkableSurfaceConnectableForFamily(
          srcFamily,
          nKey,
          nRot,
          oppositeOrthoDir(dirFromSrcToNeighbor)
        );
      }
      return areOrthoFamiliesCompatible(srcFamily, nFamily);
    }
    const nKey = getCellKey(nx, ny);
    const nRot = floorRotations?.[ny]?.[nx] ?? 0;
    return isWalkableSurfaceConnectableForFamily(
      srcFamily,
      nKey,
      nRot,
      oppositeOrthoDir(dirFromSrcToNeighbor)
    );
  };

  const doesDiagonalMerge = (
    srcFamily: OrthoAutotileFamily,
    cx: number,
    cy: number,
    dx: -1 | 1,
    dy: -1 | 1
  ): boolean => {
    if (isPlatformFamily(srcFamily)) {
      return doesBridgeDiagonalMerge(
        effectiveFloorView,
        floorRotations,
        voidMask,
        isBlockedCell,
        cx,
        cy,
        dx,
        dy,
        platformOverlays,
        options?.edgeStairs,
        true
      );
    }
    if (isEdgeAutotileFamily(srcFamily)) {
      const tx = cx + dx;
      const ty = cy + dy;
      if (isInteriorWallEmbeddedInEdges(effectiveFloorView, voidMask, isBlockedCell, tx, ty)) {
        return true;
      }
      if (!isValidActive(tx, ty)) return false;
      const dFamily = getCellFamily(tx, ty);
      return Boolean(dFamily && areOrthoFamiliesCompatible(srcFamily, dFamily));
    }
    if (!isWideOrthoFamily(srcFamily)) return false;
    const tx = cx + dx;
    const ty = cy + dy;
    if (!isValidActive(tx, ty)) return false;
    const isChannel = isChannelAutotileFamily(srcFamily);
    if (
      isSeparatedByTerrainEdge(
        effectiveFloorView,
        floorRotations,
        platformOverlays,
        cx,
        cy,
        tx,
        ty,
        0,
        options?.edgeStairs,
        { ignoreRailedPlatforms: isChannel }
      )
    ) {
      return false;
    }
    if (!isChannel && isBridgeFloorKey(platformOverlays?.[ty]?.[tx])) {
      return false;
    }
    const dFamily = getCellFamily(tx, ty);
    if (dFamily) {
      return isWideOrthoFamily(dFamily) && areOrthoFamiliesCompatible(srcFamily, dFamily);
    }
    const dKey = getCellKey(tx, ty);
    if (!dKey || isBridgeFloorKey(dKey)) return false;
    return isWalkableSurfaceConnectableForFamily(srcFamily, dKey, floorRotations?.[ty]?.[tx] ?? 0, 0);
  };

  const updates: OrthoTileUpdate[] = [];
  for (const offset of SURROUNDING_8_OFFSETS) {
    const cx = gx + offset.dx;
    const cy = gy + offset.dy;
    if (!isValidActive(cx, cy)) continue;
    const cellFamily = getCellFamily(cx, cy);
    if (!cellFamily) continue;
    const rawMask = computeOrthoMask({
      north: doesNeighborConnect(cellFamily, cx, cy, cx, cy - 1, ORTHO_DIR_N),
      east: doesNeighborConnect(cellFamily, cx, cy, cx + 1, cy, ORTHO_DIR_E),
      south: doesNeighborConnect(cellFamily, cx, cy, cx, cy + 1, ORTHO_DIR_S),
      west: doesNeighborConnect(cellFamily, cx, cy, cx - 1, cy, ORTHO_DIR_W),
    });
    const isChannel = isChannelAutotileFamily(cellFamily);
    const selfClosedMask = getThinBarrierClosedMaskAt(
      effectiveFloorView,
      floorRotations,
      platformOverlays,
      options?.edgeStairs,
      cx,
      cy,
      isChannel
    );
    const mask = isChannel
      ? applyChannelBoundaryFlush(rawMask, cx, cy, width, height, isBlockedCell, selfClosedMask)
      : isRoadAutotileFamily(cellFamily)
        ? applyRoadBoundaryFlush(rawMask, cx, cy, width, height, isBlockedCell, selfClosedMask)
        : rawMask;
    const existingKey = getCellKey(cx, cy);
    const existingRot = normalizeTileRotation(floorRotations?.[cy]?.[cx]);
    if (mask === 0 && (isChannel || isOrthoStraightKey(existingKey))) {
      const isolated = resolveIsolatedOrExisting(cellFamily, cx, cy, existingKey, existingRot);
      updates.push({ gx: cx, gy: cy, key: isolated.key, rotation: isolated.rotation });
    } else {
      const cornerMask = computeOrthoCornerMask(mask, {
        northEast:
          (mask & (ORTHO_DIR_N | ORTHO_DIR_E)) === (ORTHO_DIR_N | ORTHO_DIR_E) &&
          doesDiagonalMerge(cellFamily, cx, cy, 1, -1),
        southEast:
          (mask & (ORTHO_DIR_S | ORTHO_DIR_E)) === (ORTHO_DIR_S | ORTHO_DIR_E) &&
          doesDiagonalMerge(cellFamily, cx, cy, 1, 1),
        southWest:
          (mask & (ORTHO_DIR_S | ORTHO_DIR_W)) === (ORTHO_DIR_S | ORTHO_DIR_W) &&
          doesDiagonalMerge(cellFamily, cx, cy, -1, 1),
        northWest:
          (mask & (ORTHO_DIR_N | ORTHO_DIR_W)) === (ORTHO_DIR_N | ORTHO_DIR_W) &&
          doesDiagonalMerge(cellFamily, cx, cy, -1, -1),
      });
      const resolved = resolveOrthoBlobAutotile(cellFamily, mask, cornerMask, cx, cy);
      const finalResolved = isPlatformFamily(cellFamily)
        ? resolvePreferredStraightBridgeVariant(resolved, existingKey, existingRot, cellFamily)
        : cellFamily === 'blend'
          ? resolvePreferredBlendVariant(resolved, existingKey, existingRot, cellFamily, mask, cornerMask)
          : resolved;
      updates.push({ gx: cx, gy: cy, key: finalResolved.key, rotation: finalResolved.rotation });
    }
  }
  return updates;
}

/**
 * Recomputes the 8 surrounding neighbors around (gx, gy) after clearing a floor sprite
 * or overwriting it with a non-autotile tile (grass/fill), so adjacent junctions cap cleanly.
 */
export function computeOrthoNeighborRefreshAfterClear(
  floorTiles: readonly (readonly (string | null)[])[],
  gx: number,
  gy: number,
  voidMask?: readonly (readonly boolean[])[],
  options?: Omit<ComputeOrthoNeighborsOptions, 'treatCenterAsCleared'>
): OrthoTileUpdate[] {
  return computeOrthoNeighborsRefresh(floorTiles, gx, gy, voidMask, {
    ...options,
    treatCenterAsCleared: true,
  });
}

export interface ComputeOrthoReconnectOptions {
  floorRotations?: readonly (readonly number[])[];
  platformOverlays?: readonly (readonly (string | null)[])[];
  edgeStairs?: readonly (readonly (number | null)[])[];
  isBlockedCell?: (x: number, y: number) => boolean;
}

/**
 * Re-evaluates every autotile cell across the entire floor grid, resolving all
 * straight segments, corners, T-junctions, 4-way crossings, void/land bridges, and merged 2x2+
 * wide plazas automatically while preserving isolated orientations.
 */
export function computeOrthoBoardReconnectUpdates(
  floorTiles: readonly (readonly (string | null)[])[],
  voidMask?: readonly (readonly boolean[])[],
  isBlockedOrOptions?: ((x: number, y: number) => boolean) | ComputeOrthoReconnectOptions
): OrthoTileUpdate[] {
  const height = floorTiles.length;
  const width = floorTiles[0]?.length ?? 0;
  const isBlockedCell =
    typeof isBlockedOrOptions === 'function'
      ? isBlockedOrOptions
      : isBlockedOrOptions?.isBlockedCell;
  const rawRotations =
    typeof isBlockedOrOptions === 'function' ? undefined : isBlockedOrOptions?.floorRotations;
  const platformOverlays =
    typeof isBlockedOrOptions === 'function' ? undefined : isBlockedOrOptions?.platformOverlays;
  const edgeStairs =
    typeof isBlockedOrOptions === 'function' ? undefined : isBlockedOrOptions?.edgeStairs;

  const workingTiles = floorTiles.map((row) => [...row]);
  const workingRotations = Array.from({ length: height }, (_, y) =>
    Array.from({ length: width }, (_, x) => normalizeTileRotation(rawRotations?.[y]?.[x]))
  );

  const isValidActive = (x: number, y: number): boolean => {
    if (x < 0 || y < 0 || x >= width || y >= height) return false;
    if (isBlockedCell?.(x, y)) return false;
    if (voidMask?.[y]?.[x]) {
      return isBridgeFloorKey(workingTiles[y]?.[x]) || isBridgeFloorKey(platformOverlays?.[y]?.[x]);
    }
    return true;
  };

  const getCellFamily = (x: number, y: number): OrthoAutotileFamily | null => {
    if (!isValidActive(x, y)) return null;
    return getOrthoFamilyFromKey(workingTiles[y]?.[x]);
  };

  const effectiveOverlayEdgeGrid = platformOverlays
    ? buildEffectiveEdgeGrid(workingTiles, platformOverlays)
    : workingTiles;

  const doesNeighborConnect = (
    srcFamily: OrthoAutotileFamily,
    cx: number,
    cy: number,
    nx: number,
    ny: number,
    dirFromSrcToNeighbor: number
  ): boolean => {
    if (isEdgeAutotileFamily(srcFamily)) {
      if (isInteriorWallEmbeddedInEdges(workingTiles, voidMask, isBlockedCell, nx, ny)) {
        return true;
      }
      if (!isValidActive(nx, ny)) return false;
      const nFamily = getCellFamily(nx, ny);
      return Boolean(nFamily && areOrthoFamiliesCompatible(srcFamily, nFamily));
    }
    if (
      isWideOrthoFamily(srcFamily) &&
      isPreservableEdgeKey(platformOverlays?.[cy]?.[cx]) &&
      !isSeparatedByTerrainEdge(
        workingTiles,
        workingRotations,
        platformOverlays,
        cx,
        cy,
        nx,
        ny,
        dirFromSrcToNeighbor,
        edgeStairs
      ) &&
      isInteriorWallEmbeddedInEdges(effectiveOverlayEdgeGrid, voidMask, isBlockedCell, nx, ny)
    ) {
      return true;
    }
    if (!isValidActive(nx, ny)) return false;
    if (isPlatformFamily(srcFamily)) {
      return doesBridgeNeighborConnect(
        workingTiles,
        workingRotations,
        voidMask,
        isBlockedCell,
        cx,
        cy,
        nx,
        ny,
        dirFromSrcToNeighbor,
        platformOverlays,
        edgeStairs,
        true
      );
    }
    const isChannel = isChannelAutotileFamily(srcFamily);
    if (
      isSeparatedByTerrainEdge(
        workingTiles,
        workingRotations,
        platformOverlays,
        cx,
        cy,
        nx,
        ny,
        dirFromSrcToNeighbor,
        edgeStairs,
        { ignoreRailedPlatforms: isChannel }
      )
    ) {
      return false;
    }
    const nOverlay = platformOverlays?.[ny]?.[nx];
    if (!isChannel && nOverlay && isPlatformFamily(getOrthoFamilyFromKey(nOverlay))) {
      return isWalkableSurfaceConnectableForFamily(
        srcFamily,
        nOverlay,
        0,
        oppositeOrthoDir(dirFromSrcToNeighbor)
      );
    }
    const nFamily = getCellFamily(nx, ny);
    if (nFamily) {
      if (isPlatformFamily(nFamily)) {
        const nKey = workingTiles[ny]?.[nx];
        const nRot = workingRotations[ny]?.[nx] ?? 0;
        return isWalkableSurfaceConnectableForFamily(
          srcFamily,
          nKey,
          nRot,
          oppositeOrthoDir(dirFromSrcToNeighbor)
        );
      }
      return areOrthoFamiliesCompatible(srcFamily, nFamily);
    }
    const nKey = workingTiles[ny]?.[nx];
    const nRot = workingRotations[ny]?.[nx] ?? 0;
    return isWalkableSurfaceConnectableForFamily(
      srcFamily,
      nKey,
      nRot,
      oppositeOrthoDir(dirFromSrcToNeighbor)
    );
  };

  const doesDiagonalMerge = (
    srcFamily: OrthoAutotileFamily,
    cx: number,
    cy: number,
    dx: -1 | 1,
    dy: -1 | 1
  ): boolean => {
    if (isPlatformFamily(srcFamily)) {
      return doesBridgeDiagonalMerge(
        workingTiles,
        workingRotations,
        voidMask,
        isBlockedCell,
        cx,
        cy,
        dx,
        dy,
        platformOverlays,
        edgeStairs,
        true
      );
    }
    if (isEdgeAutotileFamily(srcFamily)) {
      const tx = cx + dx;
      const ty = cy + dy;
      if (isInteriorWallEmbeddedInEdges(workingTiles, voidMask, isBlockedCell, tx, ty)) {
        return true;
      }
      if (!isValidActive(tx, ty)) return false;
      const dFamily = getCellFamily(tx, ty);
      return Boolean(dFamily && areOrthoFamiliesCompatible(srcFamily, dFamily));
    }
    if (!isWideOrthoFamily(srcFamily)) return false;
    const tx = cx + dx;
    const ty = cy + dy;
    const isChannel = isChannelAutotileFamily(srcFamily);
    if (
      isPreservableEdgeKey(platformOverlays?.[cy]?.[cx]) &&
      !isSeparatedByTerrainEdge(
        workingTiles,
        workingRotations,
        platformOverlays,
        cx,
        cy,
        tx,
        ty,
        0,
        edgeStairs,
        { ignoreRailedPlatforms: isChannel }
      ) &&
      isInteriorWallEmbeddedInEdges(effectiveOverlayEdgeGrid, voidMask, isBlockedCell, tx, ty)
    ) {
      return true;
    }
    if (!isValidActive(tx, ty)) return false;
    if (
      isSeparatedByTerrainEdge(
        workingTiles,
        workingRotations,
        platformOverlays,
        cx,
        cy,
        tx,
        ty,
        0,
        edgeStairs,
        { ignoreRailedPlatforms: isChannel }
      )
    ) {
      return false;
    }
    if (!isChannel && isBridgeFloorKey(platformOverlays?.[ty]?.[tx])) {
      return false;
    }
    const dFamily = getCellFamily(tx, ty);
    if (dFamily) {
      return isWideOrthoFamily(dFamily) && areOrthoFamiliesCompatible(srcFamily, dFamily);
    }
    const dKey = workingTiles[ty]?.[tx];
    if (!dKey || isBridgeFloorKey(dKey)) return false;
    return isWalkableSurfaceConnectableForFamily(srcFamily, dKey, workingRotations[ty]?.[tx] ?? 0, 0);
  };

  const updates: OrthoTileUpdate[] = [];
  const resolvePass = (onlyPlatforms: boolean) => {
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const cellFamily = getCellFamily(x, y);
        if (!cellFamily) continue;
        if (onlyPlatforms && !isPlatformFamily(cellFamily)) continue;
        if (!onlyPlatforms && isPlatformFamily(cellFamily)) continue;

        const rawMask = computeOrthoMask({
          north: doesNeighborConnect(cellFamily, x, y, x, y - 1, ORTHO_DIR_N),
          east: doesNeighborConnect(cellFamily, x, y, x + 1, y, ORTHO_DIR_E),
          south: doesNeighborConnect(cellFamily, x, y, x, y + 1, ORTHO_DIR_S),
          west: doesNeighborConnect(cellFamily, x, y, x - 1, y, ORTHO_DIR_W),
        });
        const isChannel = isChannelAutotileFamily(cellFamily);
        const selfClosedMask = getThinBarrierClosedMaskAt(
          workingTiles,
          workingRotations,
          platformOverlays,
          edgeStairs,
          x,
          y,
          isChannel
        );
        const mask = isChannel
          ? applyChannelBoundaryFlush(rawMask, x, y, width, height, isBlockedCell, selfClosedMask)
          : isRoadAutotileFamily(cellFamily)
            ? applyRoadBoundaryFlush(rawMask, x, y, width, height, isBlockedCell, selfClosedMask)
            : rawMask;
        const existingKey = workingTiles[y]?.[x];
        const existingRot = normalizeTileRotation(workingRotations[y]?.[x]);
        if (mask === 0 && (isChannel || isOrthoStraightKey(existingKey))) {
          const existingPorts = getOrthoTilePorts(existingKey, existingRot);
          const neighborBlockedMask =
            !isChannel && isRoadAutotileFamily(cellFamily)
              ? computeOrthoMask({
                  north:
                    y > 0 &&
                    isSeparatedByTerrainEdge(workingTiles, workingRotations, platformOverlays, x, y, x, y - 1, ORTHO_DIR_N, edgeStairs),
                  east:
                    x + 1 < width &&
                    isSeparatedByTerrainEdge(workingTiles, workingRotations, platformOverlays, x, y, x + 1, y, ORTHO_DIR_E, edgeStairs),
                  south:
                    y + 1 < height &&
                    isSeparatedByTerrainEdge(workingTiles, workingRotations, platformOverlays, x, y, x, y + 1, ORTHO_DIR_S, edgeStairs),
                  west:
                    x > 0 &&
                    isSeparatedByTerrainEdge(workingTiles, workingRotations, platformOverlays, x, y, x - 1, y, ORTHO_DIR_W, edgeStairs),
                })
              : 0;
          if (!isChannel && (existingPorts & neighborBlockedMask) !== 0) {
            let capMask = 0;
            if (cellFamily === 'dirt') {
              const openPref = existingPorts & ~neighborBlockedMask;
              if (openPref & ORTHO_DIR_W) capMask = ORTHO_DIR_W;
              else if (openPref & ORTHO_DIR_E) capMask = ORTHO_DIR_E;
              else if (openPref & ORTHO_DIR_N) capMask = ORTHO_DIR_N;
              else if (openPref & ORTHO_DIR_S) capMask = ORTHO_DIR_S;
              else if (!(neighborBlockedMask & ORTHO_DIR_W)) capMask = ORTHO_DIR_W;
              else if (!(neighborBlockedMask & ORTHO_DIR_E)) capMask = ORTHO_DIR_E;
              else if (!(neighborBlockedMask & ORTHO_DIR_N)) capMask = ORTHO_DIR_N;
              else if (!(neighborBlockedMask & ORTHO_DIR_S)) capMask = ORTHO_DIR_S;
            }
            const capped = resolveOrthoAutotile(cellFamily, capMask, x, y);
            workingTiles[y][x] = capped.key;
            workingRotations[y][x] = capped.rotation;
            updates.push({ gx: x, gy: y, key: capped.key, rotation: capped.rotation });
          } else {
            const isolated = resolveIsolatedOrExisting(cellFamily, x, y, existingKey, existingRot);
            workingTiles[y][x] = isolated.key;
            workingRotations[y][x] = isolated.rotation;
            updates.push({ gx: x, gy: y, key: isolated.key, rotation: isolated.rotation });
          }
        } else {
          const diagMerge = (dx: -1 | 1, dy: -1 | 1): boolean => {
            if (
              isChannel &&
              rawMask !== 0 &&
              !(selfClosedMask & (dx > 0 ? ORTHO_DIR_E : ORTHO_DIR_W)) &&
              !(selfClosedMask & (dy > 0 ? ORTHO_DIR_S : ORTHO_DIR_N)) &&
              isOutOfBoundsOrBlocked(x + dx, y + dy, width, height, isBlockedCell)
            ) {
              return true;
            }
            return doesDiagonalMerge(cellFamily, x, y, dx, dy);
          };
          const cornerMask = computeOrthoCornerMask(mask, {
            northEast:
              (mask & (ORTHO_DIR_N | ORTHO_DIR_E)) === (ORTHO_DIR_N | ORTHO_DIR_E) &&
              diagMerge(1, -1),
            southEast:
              (mask & (ORTHO_DIR_S | ORTHO_DIR_E)) === (ORTHO_DIR_S | ORTHO_DIR_E) &&
              diagMerge(1, 1),
            southWest:
              (mask & (ORTHO_DIR_S | ORTHO_DIR_W)) === (ORTHO_DIR_S | ORTHO_DIR_W) &&
              diagMerge(-1, 1),
            northWest:
              (mask & (ORTHO_DIR_N | ORTHO_DIR_W)) === (ORTHO_DIR_N | ORTHO_DIR_W) &&
              diagMerge(-1, -1),
          });
          const resolved = resolveOrthoBlobAutotile(cellFamily, mask, cornerMask, x, y);
          const finalResolved = isPlatformFamily(cellFamily)
            ? resolvePreferredStraightBridgeVariant(resolved, existingKey, existingRot, cellFamily)
            : cellFamily === 'blend'
              ? resolvePreferredBlendVariant(resolved, existingKey, existingRot, cellFamily, mask, cornerMask)
              : resolved;
          workingTiles[y][x] = finalResolved.key;
          workingRotations[y][x] = finalResolved.rotation;
          updates.push({ gx: x, gy: y, key: finalResolved.key, rotation: finalResolved.rotation });
        }
      }
    }
  };

  // Pass 1 resolves all bridges & stairs so their open entrance ports update before Pass 2 snaps roads/rails to them.
  resolvePass(true);
  resolvePass(false);
  return updates;
}

// ---------------------------------------------------------------------------
// Browser Atlas Loader & Pre-baked Sprite Cache (48x48 crisp nearest-neighbor)
// ---------------------------------------------------------------------------

const spriteCache = new Map<OrthoTileKey, HTMLCanvasElement>();
const railingFrameCache = new Map<OrthoTileKey, HTMLCanvasElement>();
const dataUrlCache = new Map<OrthoTileKey, string>();
let atlasVersion = 0;
let loaderInitialized = false;
const versionListeners = new Set<() => void>();

export function getOrthoTilesetVersion(): number {
  return atlasVersion;
}

export function subscribeOrthoTilesetLoaded(listener: () => void): () => void {
  versionListeners.add(listener);
  return () => {
    versionListeners.delete(listener);
  };
}

function makeCanvas(
  w: number,
  h: number,
  readFrequently = false
): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', readFrequently ? { willReadFrequently: true } : undefined)!;
  ctx.imageSmoothingEnabled = false;
  return { canvas, ctx };
}

function isCoolSlateBgPixel(r: number, g: number, b: number, borderRing = false): boolean {
  const maxC = Math.max(r, g, b);
  const minC = Math.min(r, g, b);
  const sat = maxC - minC;
  // Cool blue-slate backdrop (~rgb(29,39,48)) & lighter slate sub-grid lines (~rgb(49..70, 58..82, 68..92))
  const isCoolSlate =
    b >= r + 6 &&
    b >= g + 1 &&
    r <= (borderRing ? 82 : 76) &&
    g <= (borderRing ? 92 : 86) &&
    b <= (borderRing ? 102 : 96) &&
    sat <= 36;
  const dr = r - 30;
  const dg = g - 40;
  const db = b - 49;
  const distSq = dr * dr + dg * dg + db * db;
  const nearBase = distSq < (borderRing ? 30 * 30 : 25 * 25) && b >= r - 2 && b >= g - 4;
  return isCoolSlate || nearBase;
}

/**
 * Strips the dark blue-grey sheet background AND lighter slate grid lines at full 140x140
 * source resolution (before scaling to 48x48), preventing any dark border bleed on resize.
 */
function stripSheetBackground(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  mode: 'global' | 'flood'
): void {
  const imgData = ctx.getImageData(0, 0, w, h);
  const d = imgData.data;
  const total = w * h;
  const cleared = new Uint8Array(total);

  if (mode === 'global') {
    for (let y = 0; y < h; y++) {
      const ring = y < 2 || y >= h - 2;
      for (let x = 0; x < w; x++) {
        const idx = y * w + x;
        const pi = idx << 2;
        const borderRing = ring || x < 2 || x >= w - 2;
        if (isCoolSlateBgPixel(d[pi], d[pi + 1], d[pi + 2], borderRing)) {
          cleared[idx] = 1;
        }
      }
    }
  } else {
    const queue = new Int32Array(total);
    let head = 0;
    let tail = 0;
    const trySeed = (idx: number, borderRing: boolean) => {
      if (cleared[idx]) return;
      const pi = idx << 2;
      if (isCoolSlateBgPixel(d[pi], d[pi + 1], d[pi + 2], borderRing)) {
        cleared[idx] = 1;
        queue[tail++] = idx;
      }
    };
    for (let x = 0; x < w; x++) {
      trySeed(x, true);
      trySeed((h - 1) * w + x, true);
    }
    for (let y = 0; y < h; y++) {
      trySeed(y * w, true);
      trySeed(y * w + (w - 1), true);
    }
    while (head < tail) {
      const idx = queue[head++];
      const x = idx % w;
      const y = (idx - x) / w;
      if (x > 0) trySeed(idx - 1, false);
      if (x + 1 < w) trySeed(idx + 1, false);
      if (y > 0) trySeed(idx - w, false);
      if (y + 1 < h) trySeed(idx + w, false);
    }
  }

  for (let i = 0; i < total; i++) {
    if (cleared[i]) {
      const pi = i << 2;
      d[pi] = 0;
      d[pi + 1] = 0;
      d[pi + 2] = 0;
      d[pi + 3] = 0;
    }
  }

  // 1px de-fringe pass clearing residual anti-aliased cool-slate pixels touching transparency
  const fringeClear: number[] = [];
  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      const idx = row + x;
      const pi = idx << 2;
      if (d[pi + 3] === 0) continue;
      const touchesTransparent =
        (x > 0 && d[((idx - 1) << 2) + 3] === 0) ||
        (x + 1 < w && d[((idx + 1) << 2) + 3] === 0) ||
        (y > 0 && d[((idx - w) << 2) + 3] === 0) ||
        (y + 1 < h && d[((idx + w) << 2) + 3] === 0);
      if (!touchesTransparent) continue;
      const r = d[pi];
      const g = d[pi + 1];
      const b = d[pi + 2];
      const sat = Math.max(r, g, b) - Math.min(r, g, b);
      if (r <= 82 && g <= 92 && b <= 104 && b >= r + 4 && b >= g && sat <= 36) {
        fringeClear.push(idx);
      }
    }
  }
  for (const idx of fringeClear) {
    const pi = idx << 2;
    d[pi] = 0;
    d[pi + 1] = 0;
    d[pi + 2] = 0;
    d[pi + 3] = 0;
  }

  ctx.putImageData(imgData, 0, 0);
}

/**
 * Pixel-verified green grass background detector for Row 2 (`pathPaving_0..11`).
 * Real stone slabs and curbs in this sheet have max(g - r) <= 1, while grass and grass
 * tufts have strongly dominant green (g >= r + 10 && g >= b + 14).
 */
function isGrassBgPixel(r: number, g: number, b: number): boolean {
  return g >= r + 10 && g >= b + 14 && g >= 62;
}

/**
 * Strips baked green grass background (via 4-border flood-fill + olive de-fringe + 1px green despill)
 * from `pathPaving_*` at full 140x140 source resolution so real stone slabs and raised curbs sit
 * transparently over any underlying floor texture. For hollow curbs (cols 9..11), also clears the
 * interior dark cool-slate sheet gap.
 */
function stripGrassAndSlateBg(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  stripSlate: boolean
): void {
  const imgData = ctx.getImageData(0, 0, w, h);
  const d = imgData.data;
  const total = w * h;
  const cleared = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const trySeed = (idx: number, borderRing: boolean) => {
    if (cleared[idx]) return;
    const pi = idx << 2;
    const r = d[pi];
    const g = d[pi + 1];
    const b = d[pi + 2];
    if (isGrassBgPixel(r, g, b) || (stripSlate && isCoolSlateBgPixel(r, g, b, borderRing))) {
      cleared[idx] = 1;
      queue[tail++] = idx;
    }
  };

  for (let x = 0; x < w; x++) {
    trySeed(x, true);
    trySeed((h - 1) * w + x, true);
  }
  for (let y = 0; y < h; y++) {
    trySeed(y * w, true);
    trySeed(y * w + (w - 1), true);
  }

  if (stripSlate) {
    for (let y = 0; y < h; y++) {
      const ring = y < 2 || y >= h - 2;
      for (let x = 0; x < w; x++) {
        const idx = y * w + x;
        if (cleared[idx]) continue;
        const pi = idx << 2;
        if (isCoolSlateBgPixel(d[pi], d[pi + 1], d[pi + 2], ring || x < 2 || x >= w - 2)) {
          cleared[idx] = 1;
          queue[tail++] = idx;
        }
      }
    }
  }

  while (head < tail) {
    const idx = queue[head++];
    const x = idx % w;
    const y = (idx - x) / w;
    if (x > 0) trySeed(idx - 1, false);
    if (x + 1 < w) trySeed(idx + 1, false);
    if (y > 0) trySeed(idx - w, false);
    if (y + 1 < h) trySeed(idx + w, false);
  }

  for (let i = 0; i < total; i++) {
    if (cleared[i]) {
      const pi = i << 2;
      d[pi] = 0;
      d[pi + 1] = 0;
      d[pi + 2] = 0;
      d[pi + 3] = 0;
    }
  }

  // Two tight de-fringe passes clear anti-aliased olive grass halo & cool-slate bleed touching transparency
  for (let pass = 0; pass < 2; pass++) {
    const fringeClear: number[] = [];
    for (let y = 0; y < h; y++) {
      const row = y * w;
      for (let x = 0; x < w; x++) {
        const idx = row + x;
        const pi = idx << 2;
        if (d[pi + 3] === 0) continue;
        const touchesTransparent =
          (x > 0 && d[((idx - 1) << 2) + 3] === 0) ||
          (x + 1 < w && d[((idx + 1) << 2) + 3] === 0) ||
          (y > 0 && d[((idx - w) << 2) + 3] === 0) ||
          (y + 1 < h && d[((idx + w) << 2) + 3] === 0);
        if (!touchesTransparent) continue;
        const r = d[pi];
        const g = d[pi + 1];
        const b = d[pi + 2];
        const isOliveFringe = g >= r + 4 && g >= b + 6 && g > 55;
        const sat = Math.max(r, g, b) - Math.min(r, g, b);
        const isSlateFringe =
          stripSlate && r <= 82 && g <= 92 && b <= 104 && b >= r + 4 && b >= g && sat <= 36;
        if (isOliveFringe || isSlateFringe) {
          fringeClear.push(idx);
        }
      }
    }
    for (const idx of fringeClear) {
      const pi = idx << 2;
      d[pi] = 0;
      d[pi + 1] = 0;
      d[pi + 2] = 0;
      d[pi + 3] = 0;
    }
  }

  // Neutralize faint residual JPEG green spill on the 1px outer stone curb outline
  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      const idx = row + x;
      const pi = idx << 2;
      if (d[pi + 3] === 0) continue;
      const touchesTransparent =
        (x > 0 && d[((idx - 1) << 2) + 3] === 0) ||
        (x + 1 < w && d[((idx + 1) << 2) + 3] === 0) ||
        (y > 0 && d[((idx - w) << 2) + 3] === 0) ||
        (y + 1 < h && d[((idx + w) << 2) + 3] === 0);
      if (!touchesTransparent) continue;
      const r = d[pi];
      const g = d[pi + 1];
      const b = d[pi + 2];
      if (g > r + 1 && g > b + 2) {
        d[pi + 1] = Math.max(r, b);
      }
    }
  }

  ctx.putImageData(imgData, 0, 0);
}

/**
 * Exact pixel-measured offsets (in 140x140 inner cell space) that bring curved rails
 * (`pathRail_2..4`) onto the exact center (69.5, 69.5) shared by `pathRail_0` and `pathRail_1`.
 */
const RAIL_CORNER_ALIGNMENT_OFFSET: Partial<Record<OrthoTileKey, { dx: number; dy: number }>> = {
  pathRail_2: { dx: 17, dy: 23 },
  pathRail_3: { dx: -19, dy: 23 },
  pathRail_4: { dx: -15, dy: -23 },
};

export function remapWaterCanvasToLava(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const imgData = ctx.getImageData(0, 0, w, h);
  const d = imgData.data;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] === 0) continue;
    const r = d[i];
    const g = d[i + 1];
    const b = d[i + 2];
    const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;

    if (b >= r + 4 && b >= g - 3) {
      // Water / wave pixels from the real water tileset -> glowing molten magma palette
      const t = Math.max(0, Math.min(1, lum));
      if (t < 0.36) {
        const k = t / 0.36;
        d[i] = Math.round(78 + k * 96);
        d[i + 1] = Math.round(12 + k * 28);
        d[i + 2] = Math.round(8 + k * 6);
      } else if (t < 0.64) {
        const k = (t - 0.36) / 0.28;
        d[i] = Math.round(174 + k * 75);
        d[i + 1] = Math.round(40 + k * 92);
        d[i + 2] = Math.round(14 + k * 14);
      } else {
        const k = (t - 0.64) / 0.36;
        d[i] = Math.min(255, Math.round(249 + k * 6));
        d[i + 1] = Math.min(255, Math.round(132 + k * 110));
        d[i + 2] = Math.round(28 + k * 96);
      }
    } else if (g >= r + 8 && g >= b + 10) {
      // Grass shore around canal -> dark charred volcanic basalt rim
      d[i] = Math.min(255, Math.round(34 + lum * 88));
      d[i + 1] = Math.min(255, Math.round(27 + lum * 70));
      d[i + 2] = Math.min(255, Math.round(30 + lum * 72));
    } else {
      // Earthy mud shoreline -> scorched obsidian stone bank
      d[i] = Math.min(255, Math.round(r * 0.72 + 18));
      d[i + 1] = Math.min(255, Math.round(g * 0.54 + 12));
      d[i + 2] = Math.min(255, Math.round(b * 0.52 + 12));
    }
  }
  ctx.putImageData(imgData, 0, 0);
}

function bakeOrthoAtlasFromImage(img: HTMLImageElement): void {
  const natW = img.naturalWidth;
  const natH = img.naturalHeight;
  if (!natW || !natH) return;

  const scaleX = natW / ORTHO_TILESET_SHEET_WIDTH;
  const scaleY = natH / ORTHO_TILESET_SHEET_HEIGHT;

  for (const region of ORTHO_TILESET_REGIONS) {
    const { canvas, ctx } = makeCanvas(TILE_SIZE, TILE_SIZE, true);
    if (region.compositeStrips && region.compositeStrips.length > 0) {
      const work = makeCanvas(TILE_INNER_SIZE, TILE_INNER_SIZE);
      work.ctx.imageSmoothingEnabled = false;
      for (const s of region.compositeStrips) {
        const sx = Math.round(s.sx * scaleX);
        const sy = Math.round(s.sy * scaleY);
        const sw = Math.max(1, Math.round(s.sw * scaleX));
        const sh = Math.max(1, Math.round(s.sh * scaleY));
        if (s.flipX) {
          work.ctx.save();
          work.ctx.translate(s.dx + s.dw, s.dy);
          work.ctx.scale(-1, 1);
          work.ctx.drawImage(img, sx, sy, sw, sh, 0, 0, s.dw, s.dh);
          work.ctx.restore();
        } else {
          work.ctx.drawImage(img, sx, sy, sw, sh, s.dx, s.dy, s.dw, s.dh);
        }
      }
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'medium';
      ctx.drawImage(work.canvas, 0, 0, TILE_INNER_SIZE, TILE_INNER_SIZE, 0, 0, TILE_SIZE, TILE_SIZE);
    } else if (region.alphaKeyBg) {
      const sheetTrim = region.category === 'pathPaving' ? 2 : 0;
      const sx = Math.round((region.x + sheetTrim) * scaleX);
      const sy = Math.round((region.y + sheetTrim) * scaleY);
      const sw = Math.max(1, Math.round((region.w - sheetTrim * 2) * scaleX));
      const sh = Math.max(1, Math.round((region.h - sheetTrim * 2) * scaleY));
      const cleanSrc = makeCanvas(sw, sh, true);
      cleanSrc.ctx.imageSmoothingEnabled = false;
      cleanSrc.ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
      if (region.category === 'pathPaving') {
        stripGrassAndSlateBg(cleanSrc.ctx, sw, sh, region.col >= 9);
      } else if (region.category === 'pathEdge' && region.col <= 5) {
        stripGrassAndSlateBg(cleanSrc.ctx, sw, sh, region.col === 4 || region.col === 5);
      } else if (region.category === 'pathEdge' && region.col === 7) {
        // Real cutout pocket lives exclusively in the lower-left corner of col 7 (`Peldaño esquina`);
        // restrict clearing there so dark cool-grey mortar seams on the right/top stay 100% solid.
        const imgData = cleanSrc.ctx.getImageData(0, 0, sw, sh);
        const d = imgData.data;
        const maxPocketX = Math.round(sw * 0.36);
        const minPocketY = Math.round(sh * 0.44);
        const cleared = new Uint8Array(sw * sh);
        const queue = new Int32Array(sw * sh);
        let head = 0;
        let tail = 0;
        const seed = (x: number, y: number) => {
          if (x < 0 || x >= maxPocketX || y < minPocketY || y >= sh) return;
          const idx = y * sw + x;
          if (cleared[idx]) return;
          const pi = idx << 2;
          if (isCoolSlateBgPixel(d[pi], d[pi + 1], d[pi + 2], y >= sh - 2 || x < 2)) {
            cleared[idx] = 1;
            queue[tail++] = idx;
          }
        };
        for (let x = 0; x < maxPocketX; x++) seed(x, sh - 1);
        for (let y = minPocketY; y < sh; y++) seed(0, y);
        while (head < tail) {
          const idx = queue[head++];
          const x = idx % sw;
          const y = (idx - x) / sw;
          seed(x - 1, y);
          seed(x + 1, y);
          seed(x, y - 1);
          seed(x, y + 1);
        }
        for (let i = 0; i < sw * sh; i++) {
          if (cleared[i]) {
            const pi = i << 2;
            d[pi] = 0;
            d[pi + 1] = 0;
            d[pi + 2] = 0;
            d[pi + 3] = 0;
          }
        }
        cleanSrc.ctx.putImageData(imgData, 0, 0);
      } else {
        const stripMode =
          region.category === 'pathRail' || region.category === 'pathBridge' ? 'global' : 'flood';
        stripSheetBackground(cleanSrc.ctx, sw, sh, stripMode);
      }

      const align = RAIL_CORNER_ALIGNMENT_OFFSET[region.key];
      let downscaleSrc = cleanSrc.canvas;
      if (align) {
        const aligned = makeCanvas(sw, sh);
        aligned.ctx.imageSmoothingEnabled = false;
        aligned.ctx.drawImage(cleanSrc.canvas, align.dx, align.dy);
        downscaleSrc = aligned.canvas;
      }

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'medium';
      ctx.drawImage(downscaleSrc, 0, 0, sw, sh, 0, 0, TILE_SIZE, TILE_SIZE);

      // Snap weak semi-transparent fringe after downscaling so transparent silhouettes stay razor-clean
      const scaledData = ctx.getImageData(0, 0, TILE_SIZE, TILE_SIZE);
      const sd = scaledData.data;
      for (let i = 0; i < sd.length; i += 4) {
        if (sd[i + 3] < 64) {
          sd[i] = 0;
          sd[i + 1] = 0;
          sd[i + 2] = 0;
          sd[i + 3] = 0;
        }
      }
      ctx.putImageData(scaledData, 0, 0);
    } else {
      // Measured directly on 1798037623314_c490dd8b.jpg: full-bleed terrain rows carry a 1-2px
      // dark/ringing JPEG border fringe inside FRAME_INSET=3; trim 2 real px symmetrically per side.
      const sheetTrim =
        region.category === 'pathDirt' ||
        region.category === 'pathCobble' ||
        region.category === 'pathBlend' ||
        region.category === 'pathWater' ||
        region.category === 'pathLava'
          ? 2
          : 0;
      const sx = Math.round((region.x + sheetTrim) * scaleX);
      const sy = Math.round((region.y + sheetTrim) * scaleY);
      const sw = Math.max(1, Math.round((region.w - sheetTrim * 2) * scaleX));
      const sh = Math.max(1, Math.round((region.h - sheetTrim * 2) * scaleY));
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'medium';
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, TILE_SIZE, TILE_SIZE);
    }
    if (region.category === 'pathLava' || region.key === 'pathFill_12' || region.key === 'pathFill_13') {
      remapWaterCanvasToLava(ctx, TILE_SIZE, TILE_SIZE);
    }
    spriteCache.set(region.key, canvas);
  }

  // Harmonize green grass tones across pathFill_1..3, pathCobble_0..11, and pathWater_0..11
  // against pathFill_0 meadow grass chromaticity while preserving texture blades & shading.
  const refGrass = spriteCache.get('pathFill_0');
  if (refGrass) {
    const refData = refGrass.getContext('2d')?.getImageData(0, 0, TILE_SIZE, TILE_SIZE).data;
    if (refData) {
      let sumR = 0;
      let sumG = 0;
      let sumB = 0;
      let count = 0;
      for (let i = 0; i < refData.length; i += 4) {
        if (refData[i + 3] < 200) continue;
        const r = refData[i];
        const g = refData[i + 1];
        const b = refData[i + 2];
        if (g > r + 6 && g > b + 12 && r < 155) {
          sumR += r;
          sumG += g;
          sumB += b;
          count += 1;
        }
      }
      if (count > 0) {
        const refR = sumR / count;
        const refG = sumG / count;
        const refB = sumB / count;
        const refLum = Math.max(1, 0.299 * refR + 0.587 * refG + 0.114 * refB);
        const harmonizeKeys: OrthoTileKey[] = ['pathFill_1', 'pathFill_2', 'pathFill_3'];
        for (let i = 0; i < 12; i += 1) {
          harmonizeKeys.push(`pathCobble_${i}` as OrthoTileKey);
          harmonizeKeys.push(`pathWater_${i}` as OrthoTileKey);
        }
        for (const hKey of harmonizeKeys) {
          const sp = spriteCache.get(hKey);
          const sCtx = sp?.getContext('2d');
          if (!sp || !sCtx) continue;
          const imgD = sCtx.getImageData(0, 0, TILE_SIZE, TILE_SIZE);
          const d = imgD.data;
          let gSumR = 0;
          let gSumG = 0;
          let gSumB = 0;
          let gCount = 0;
          for (let i = 0; i < d.length; i += 4) {
            if (d[i + 3] < 200) continue;
            const r = d[i];
            const g = d[i + 1];
            const b = d[i + 2];
            if (g > r + 6 && g > b + 12 && r < 155) {
              gSumR += r;
              gSumG += g;
              gSumB += b;
              gCount += 1;
            }
          }
          if (gCount < 24) continue;
          const avgR = gSumR / gCount;
          const avgG = gSumG / gCount;
          const avgB = gSumB / gCount;
          const shiftR = (refR - avgR) * 0.78;
          const shiftG = (refG - avgG) * 0.78;
          const shiftB = (refB - avgB) * 0.78;
          const avgLum = Math.max(1, 0.299 * avgR + 0.587 * avgG + 0.114 * avgB);
          const lumGain = 1 + (refLum / avgLum - 1) * 0.55;
          for (let i = 0; i < d.length; i += 4) {
            if (d[i + 3] < 64) continue;
            const r = d[i];
            const g = d[i + 1];
            const b = d[i + 2];
            if (g > r + 4 && g > b + 8 && r < 155) {
              d[i] = Math.max(0, Math.min(255, Math.round(r * lumGain + shiftR)));
              d[i + 1] = Math.max(0, Math.min(255, Math.round(g * lumGain + shiftG)));
              d[i + 2] = Math.max(0, Math.min(255, Math.round(b * lumGain + shiftB)));
            }
          }
          sCtx.putImageData(imgD, 0, 0);
        }
      }
    }
  }

  // Build C0-seamless interior 48x48 fill patches & 4-quadrant wide merged sprites
  // strictly from real baked tiles and real interior rectangles in this sheet.
  const HALF = TILE_SIZE / 2;
  const interiorFills = new Map<WideOrthoFamily, HTMLCanvasElement>();
  const rotatedCurveNE = new Map<WideOrthoFamily, HTMLCanvasElement>();

  for (const meta of WIDE_FAMILY_META) {
    const fillRegion = REGION_BY_KEY.get(`pathFill_${meta.fillCol}`);
    if (fillRegion) {
      const { canvas: fCanvas, ctx: fCtx } = makeCanvas(TILE_SIZE, TILE_SIZE, true);
      const sx = Math.round(fillRegion.x * scaleX);
      const sy = Math.round(fillRegion.y * scaleY);
      const sw = Math.max(1, Math.round(fillRegion.w * scaleX));
      const sh = Math.max(1, Math.round(fillRegion.h * scaleY));
      fCtx.imageSmoothingEnabled = true;
      fCtx.imageSmoothingQuality = 'medium';
      // TL: normal
      fCtx.drawImage(img, sx, sy, sw, sh, 0, 0, HALF, HALF);
      // TR: flipX
      fCtx.save();
      fCtx.translate(TILE_SIZE, 0);
      fCtx.scale(-1, 1);
      fCtx.drawImage(img, sx, sy, sw, sh, 0, 0, HALF, HALF);
      fCtx.restore();
      // BL: flipY
      fCtx.save();
      fCtx.translate(0, TILE_SIZE);
      fCtx.scale(1, -1);
      fCtx.drawImage(img, sx, sy, sw, sh, 0, 0, HALF, HALF);
      fCtx.restore();
      // BR: flipX + flipY
      fCtx.save();
      fCtx.translate(TILE_SIZE, TILE_SIZE);
      fCtx.scale(-1, -1);
      fCtx.drawImage(img, sx, sy, sw, sh, 0, 0, HALF, HALF);
      fCtx.restore();
      if (meta.family === 'lava') {
        remapWaterCanvasToLava(fCtx, TILE_SIZE, TILE_SIZE);
      }
      interiorFills.set(meta.family, fCanvas);
    }

    const curveNW = spriteCache.get(`${meta.category}_4` as OrthoTileKey);
    if (curveNW) {
      const { canvas: neCanvas, ctx: neCtx } = makeCanvas(TILE_SIZE, TILE_SIZE);
      neCtx.imageSmoothingEnabled = false;
      neCtx.translate(HALF, HALF);
      neCtx.rotate(Math.PI / 2);
      neCtx.drawImage(curveNW, -HALF, -HALF, TILE_SIZE, TILE_SIZE);
      rotatedCurveNE.set(meta.family, neCanvas);
    }
  }

  for (const spec of WIDE_ORTHO_TILE_SPECS) {
    const horiz = spriteCache.get(`${spec.category}_0` as OrthoTileKey);
    const vert = spriteCache.get(
      (spec.category === 'pathBlend' ? 'pathBlend_7' : `${spec.category}_1`) as OrthoTileKey
    );
    const curveSE = spriteCache.get(`${spec.category}_2` as OrthoTileKey);
    const curveSW = spriteCache.get(`${spec.category}_3` as OrthoTileKey);
    const curveNW = spriteCache.get(`${spec.category}_4` as OrthoTileKey);
    const curveNE = rotatedCurveNE.get(spec.family);
    const cross = spriteCache.get(`${spec.category}_8` as OrthoTileKey);
    const fillTile = interiorFills.get(spec.family);
    if (!horiz || !vert || !curveSE || !curveSW || !curveNW || !curveNE || !cross || !fillTile) {
      continue;
    }

    const { canvas, ctx } = makeCanvas(TILE_SIZE, TILE_SIZE);
    ctx.imageSmoothingEnabled = false;
    const hasN = (spec.cardMask & ORTHO_DIR_N) !== 0;
    const hasE = (spec.cardMask & ORTHO_DIR_E) !== 0;
    const hasS = (spec.cardMask & ORTHO_DIR_S) !== 0;
    const hasW = (spec.cardMask & ORTHO_DIR_W) !== 0;
    const hasNE = (spec.cornerMask & ORTHO_CORNER_NE) !== 0;
    const hasSE = (spec.cornerMask & ORTHO_CORNER_SE) !== 0;
    const hasSW = (spec.cornerMask & ORTHO_CORNER_SW) !== 0;
    const hasNW = (spec.cornerMask & ORTHO_CORNER_NW) !== 0;

    // TL (NW quadrant)
    const srcTL =
      !hasN && !hasW ? curveSE : hasN && !hasW ? vert : !hasN && hasW ? horiz : hasNW ? fillTile : cross;
    ctx.drawImage(srcTL, 0, 0, HALF, HALF, 0, 0, HALF, HALF);

    // TR (NE quadrant)
    const srcTR =
      !hasN && !hasE ? curveSW : hasN && !hasE ? vert : !hasN && hasE ? horiz : hasNE ? fillTile : cross;
    ctx.drawImage(srcTR, HALF, 0, HALF, HALF, HALF, 0, HALF, HALF);

    // BR (SE quadrant)
    const srcBR =
      !hasS && !hasE ? curveNW : hasS && !hasE ? vert : !hasS && hasE ? horiz : hasSE ? fillTile : cross;
    ctx.drawImage(srcBR, HALF, HALF, HALF, HALF, HALF, HALF, HALF, HALF);

    // BL (SW quadrant)
    const srcBL =
      !hasS && !hasW ? curveNE : hasS && !hasW ? vert : !hasS && hasW ? horiz : hasSW ? fillTile : cross;
    ctx.drawImage(srcBL, 0, HALF, HALF, HALF, 0, HALF, HALF, HALF);

    spriteCache.set(spec.key, canvas);
  }

  // Bake real 4-quadrant pixel-composited dead-end caps and isolated nodes for channels AND roads
  // strictly from existing straight and curve tiles in the atlas (zero procedural blobs/shapes).
  let blendCurveNE: HTMLCanvasElement | undefined;
  const blendCurveNW = spriteCache.get('pathBlend_4');
  if (blendCurveNW) {
    const { canvas: neCanvas, ctx: neCtx } = makeCanvas(TILE_SIZE, TILE_SIZE);
    neCtx.imageSmoothingEnabled = false;
    neCtx.translate(HALF, HALF);
    neCtx.rotate(Math.PI / 2);
    neCtx.drawImage(blendCurveNW, -HALF, -HALF, TILE_SIZE, TILE_SIZE);
    blendCurveNE = neCanvas;
  }

  for (const spec of [...CHANNEL_CAP_SPECS, ...ROAD_CAP_SPECS]) {
    const horiz = spriteCache.get(`${spec.category}_0` as OrthoTileKey);
    const vert = spriteCache.get(
      (spec.category === 'pathBlend' ? 'pathBlend_7' : `${spec.category}_1`) as OrthoTileKey
    );
    const curveSE = spriteCache.get(`${spec.category}_2` as OrthoTileKey);
    const curveSW = spriteCache.get(`${spec.category}_3` as OrthoTileKey);
    const curveNW = spriteCache.get(`${spec.category}_4` as OrthoTileKey);
    const curveNE =
      spec.family === 'blend'
        ? blendCurveNE
        : rotatedCurveNE.get(spec.family as WideOrthoFamily);
    if (!horiz || !vert || !curveSE || !curveSW || !curveNW || !curveNE) {
      continue;
    }

    // Isolated dirt node uses the real painted rounded cap halves of pathDirt_9 (no diagonal curve seams)
    if (spec.key === 'pathDirt_iso') {
      const capN = spriteCache.get('pathDirt_9');
      if (capN) {
        const { canvas, ctx } = makeCanvas(TILE_SIZE, TILE_SIZE);
        ctx.imageSmoothingEnabled = false;
        // Top half: bottom rounded cap of pathDirt_9 rotated 180° (smooth closed north end)
        ctx.save();
        ctx.translate(TILE_SIZE, TILE_SIZE);
        ctx.rotate(Math.PI);
        ctx.drawImage(capN, 0, HALF, TILE_SIZE, HALF, 0, HALF, TILE_SIZE, HALF);
        ctx.restore();
        // Bottom half: bottom rounded cap of pathDirt_9 (smooth closed south end)
        ctx.drawImage(capN, 0, HALF, TILE_SIZE, HALF, 0, HALF, TILE_SIZE, HALF);
        spriteCache.set(spec.key, canvas);
        continue;
      }
    }

    const { canvas, ctx } = makeCanvas(TILE_SIZE, TILE_SIZE);
    ctx.imageSmoothingEnabled = false;
    const hasN = (spec.cardMask & ORTHO_DIR_N) !== 0;
    const hasE = (spec.cardMask & ORTHO_DIR_E) !== 0;
    const hasS = (spec.cardMask & ORTHO_DIR_S) !== 0;
    const hasW = (spec.cardMask & ORTHO_DIR_W) !== 0;

    // TL (NW quadrant)
    const srcTL = !hasN && !hasW ? curveSE : hasN && !hasW ? vert : horiz;
    ctx.drawImage(srcTL, 0, 0, HALF, HALF, 0, 0, HALF, HALF);
    // TR (NE quadrant)
    const srcTR = !hasN && !hasE ? curveSW : hasN && !hasE ? vert : horiz;
    ctx.drawImage(srcTR, HALF, 0, HALF, HALF, HALF, 0, HALF, HALF);
    // BR (SE quadrant)
    const srcBR = !hasS && !hasE ? curveNW : hasS && !hasE ? vert : horiz;
    ctx.drawImage(srcBR, HALF, HALF, HALF, HALF, HALF, HALF, HALF, HALF);
    // BL (SW quadrant)
    const srcBL = !hasS && !hasW ? curveNE : hasS && !hasW ? vert : horiz;
    ctx.drawImage(srcBL, 0, HALF, HALF, HALF, 0, HALF, HALF, HALF);

    spriteCache.set(spec.key, canvas);
  }

  // Shared 4-quadrant composite builder for railed platforms (wooden bridges & stone stairs)
  // strictly from real baked pixels in this sheet: clean straight balustrades, rounded outer corners,
  // clean concave inner elbows, and seamless interior decks for 2x2, 3x3, and 4+ block wide platforms.
  const bakeRailedPlatformComposites = (
    specs: readonly BridgeCompositeSpec[],
    horiz: HTMLCanvasElement,
    vert: HTMLCanvasElement,
    deck: HTMLCanvasElement,
    opts?: {
      railThick?: number;
      outerCornerRadius?: number;
      resolveSpecDeck?: (spec: BridgeCompositeSpec) => HTMLCanvasElement;
      extraStraightFrames?: Array<{ key: OrthoTileKey; mode: 'horiz' | 'vert'; source?: HTMLCanvasElement }>;
    }
  ) => {
    const hData = horiz.getContext('2d')!.getImageData(0, 0, TILE_SIZE, TILE_SIZE).data;
    const vData = vert.getContext('2d')!.getImageData(0, 0, TILE_SIZE, TILE_SIZE).data;

    let hTop = 4;
    for (let y = 0; y < HALF; y++) {
      if (hData[(y * TILE_SIZE + HALF) * 4 + 3] >= 64) {
        hTop = y;
        break;
      }
    }
    let hBot = TILE_SIZE - 4;
    for (let y = TILE_SIZE - 1; y >= HALF; y--) {
      if (hData[(y * TILE_SIZE + HALF) * 4 + 3] >= 64) {
        hBot = y + 1;
        break;
      }
    }
    let vLeft = 6;
    for (let x = 0; x < HALF; x++) {
      if (vData[(HALF * TILE_SIZE + x) * 4 + 3] >= 64) {
        vLeft = x;
        break;
      }
    }
    let vRight = TILE_SIZE - 6;
    for (let x = TILE_SIZE - 1; x >= HALF; x--) {
      if (vData[(HALF * TILE_SIZE + x) * 4 + 3] >= 64) {
        vRight = x + 1;
        break;
      }
    }

    const railThick = opts?.railThick ?? 7;
    const outerRadius = opts?.outerCornerRadius ?? 5;
    const railHTop = Math.min(HALF - 2, hTop + railThick);
    const railHBot = Math.max(HALF + 2, hBot - railThick);
    const railVLeft = Math.min(HALF - 2, vLeft + railThick);
    const railVRight = Math.max(HALF + 2, vRight - railThick);

    // Sample real rim + highlight pixels from the straight center of horiz's top balustrade
    const samplePixel = (y: number, x: number): [number, number, number, number] => {
      const i = (Math.max(0, Math.min(TILE_SIZE - 1, y)) * TILE_SIZE + Math.max(0, Math.min(TILE_SIZE - 1, x))) * 4;
      return [hData[i], hData[i + 1], hData[i + 2], hData[i + 3]];
    };
    const rimPx = samplePixel(hTop, HALF);
    const midPx = samplePixel(Math.min(hTop + 2, railHTop - 1), HALF);

    // Build uniform clean horizontal/vertical rail strip tiles (avoiding protruding end-posts)
    const { canvas: cleanHStrip, ctx: chCtx } = makeCanvas(TILE_SIZE, TILE_SIZE);
    chCtx.imageSmoothingEnabled = false;
    chCtx.drawImage(horiz, 14, hTop, 20, hBot - hTop, 0, hTop, TILE_SIZE, hBot - hTop);

    const { canvas: cleanVStrip, ctx: cvCtx } = makeCanvas(TILE_SIZE, TILE_SIZE);
    cvCtx.imageSmoothingEnabled = false;
    cvCtx.drawImage(vert, vLeft, 14, vRight - vLeft, 20, vLeft, 0, vRight - vLeft, TILE_SIZE);

    const applyRoundedOuterCorner = (
      imgData: ImageData,
      leftEdge: number,
      topEdge: number,
      isRight: boolean,
      isBottom: boolean,
      radius: number
    ) => {
      const d = imgData.data;
      const cx = isRight ? leftEdge - radius - 1 : leftEdge + radius;
      const cy = isBottom ? topEdge - radius - 1 : topEdge + radius;
      const xStart = isRight ? Math.max(0, leftEdge - radius - 1) : Math.max(0, leftEdge);
      const xEnd = isRight ? Math.min(TILE_SIZE, leftEdge + 2) : Math.min(TILE_SIZE, leftEdge + radius + 1);
      const yStart = isBottom ? Math.max(0, topEdge - radius - 1) : Math.max(0, topEdge);
      const yEnd = isBottom ? Math.min(TILE_SIZE, topEdge + 2) : Math.min(TILE_SIZE, topEdge + radius + 1);

      for (let y = yStart; y < yEnd; y++) {
        const dy = isBottom ? y - cy : cy - y;
        if (dy < 0) continue;
        for (let x = xStart; x < xEnd; x++) {
          const dx = isRight ? x - cx : cx - x;
          if (dx < 0) continue;
          const dist = Math.hypot(dx, dy);
          const pi = (y * TILE_SIZE + x) * 4;
          if (dist > radius + 0.35) {
            d[pi] = 0;
            d[pi + 1] = 0;
            d[pi + 2] = 0;
            d[pi + 3] = 0;
          } else if (dist > radius - 0.85) {
            d[pi] = rimPx[0];
            d[pi + 1] = rimPx[1];
            d[pi + 2] = rimPx[2];
            d[pi + 3] = 255;
          } else if (dist > radius - 1.85 && d[pi + 3] < 200) {
            d[pi] = midPx[0];
            d[pi + 1] = midPx[1];
            d[pi + 2] = midPx[2];
            d[pi + 3] = 255;
          }
        }
      }
    };

    for (const spec of specs) {
      const { canvas, ctx } = makeCanvas(TILE_SIZE, TILE_SIZE, true);
      const { canvas: frameCanvas, ctx: fCtx } = makeCanvas(TILE_SIZE, TILE_SIZE, true);
      ctx.imageSmoothingEnabled = false;
      fCtx.imageSmoothingEnabled = false;
      const floorDeck = opts?.resolveSpecDeck ? opts.resolveSpecDeck(spec) : deck;
      const hasN = (spec.cardMask & ORTHO_DIR_N) !== 0;
      const hasE = (spec.cardMask & ORTHO_DIR_E) !== 0;
      const hasS = (spec.cardMask & ORTHO_DIR_S) !== 0;
      const hasW = (spec.cardMask & ORTHO_DIR_W) !== 0;
      const hasNE = (spec.cornerMask & ORTHO_CORNER_NE) !== 0;
      const hasSE = (spec.cornerMask & ORTHO_CORNER_SE) !== 0;
      const hasSW = (spec.cornerMask & ORTHO_CORNER_SW) !== 0;
      const hasNW = (spec.cornerMask & ORTHO_CORNER_NW) !== 0;

      const drawRail = (
        src: HTMLCanvasElement,
        sx: number,
        sy: number,
        sw: number,
        sh: number,
        dx: number,
        dy: number,
        dw: number,
        dh: number
      ) => {
        ctx.drawImage(src, sx, sy, sw, sh, dx, dy, dw, dh);
        fCtx.drawImage(src, sx, sy, sw, sh, dx, dy, dw, dh);
      };

      // TL quadrant [0..HALF, 0..HALF]
      if (hasN && hasW && hasNW) {
        ctx.drawImage(floorDeck, 0, 0, HALF, HALF, 0, 0, HALF, HALF);
      } else if (hasN && !hasW) {
        drawRail(cleanVStrip, vLeft, 0, railVLeft - vLeft, HALF, vLeft, 0, railVLeft - vLeft, HALF);
        ctx.drawImage(floorDeck, railVLeft, 0, HALF - railVLeft, HALF, railVLeft, 0, HALF - railVLeft, HALF);
      } else if (!hasN && hasW) {
        drawRail(cleanHStrip, 0, hTop, HALF, railHTop - hTop, 0, hTop, HALF, railHTop - hTop);
        ctx.drawImage(floorDeck, 0, railHTop, HALF, HALF - railHTop, 0, railHTop, HALF, HALF - railHTop);
      } else if (!hasN && !hasW) {
        ctx.drawImage(floorDeck, railVLeft, railHTop, HALF - railVLeft, HALF - railHTop, railVLeft, railHTop, HALF - railVLeft, HALF - railHTop);
        drawRail(cleanHStrip, vLeft, hTop, HALF - vLeft, railHTop - hTop, vLeft, hTop, HALF - vLeft, railHTop - hTop);
        drawRail(cleanVStrip, vLeft, railHTop, railVLeft - vLeft, HALF - railHTop, vLeft, railHTop, railVLeft - vLeft, HALF - railHTop);
      } else {
        // Concave inner elbow (hasN && hasW && !hasNW): seamless L-balustrade miter
        ctx.drawImage(floorDeck, 0, 0, HALF, HALF, 0, 0, HALF, HALF);
        ctx.clearRect(0, 0, vLeft, hTop);
        drawRail(cleanHStrip, 0, hTop, vLeft + 1, railHTop - hTop, 0, hTop, vLeft + 1, railHTop - hTop);
        drawRail(cleanVStrip, vLeft, 0, railVLeft - vLeft, hTop + 1, vLeft, 0, railVLeft - vLeft, hTop + 1);
        drawRail(cleanHStrip, vLeft + 1, hTop + 1, railVLeft - vLeft - 1, railHTop - hTop - 1, vLeft + 1, hTop + 1, railVLeft - vLeft - 1, railHTop - hTop - 1);
      }

      // TR quadrant [HALF..TILE_SIZE, 0..HALF]
      if (hasN && hasE && hasNE) {
        ctx.drawImage(floorDeck, HALF, 0, HALF, HALF, HALF, 0, HALF, HALF);
      } else if (hasN && !hasE) {
        ctx.drawImage(floorDeck, HALF, 0, railVRight - HALF, HALF, HALF, 0, railVRight - HALF, HALF);
        drawRail(cleanVStrip, railVRight, 0, vRight - railVRight, HALF, railVRight, 0, vRight - railVRight, HALF);
      } else if (!hasN && hasE) {
        drawRail(cleanHStrip, HALF, hTop, HALF, railHTop - hTop, HALF, hTop, HALF, railHTop - hTop);
        ctx.drawImage(floorDeck, HALF, railHTop, HALF, HALF - railHTop, HALF, railHTop, HALF, HALF - railHTop);
      } else if (!hasN && !hasE) {
        ctx.drawImage(floorDeck, HALF, railHTop, railVRight - HALF, HALF - railHTop, HALF, railHTop, railVRight - HALF, HALF - railHTop);
        drawRail(cleanHStrip, HALF, hTop, vRight - HALF, railHTop - hTop, HALF, hTop, vRight - HALF, railHTop - hTop);
        drawRail(cleanVStrip, railVRight, railHTop, vRight - railVRight, HALF - railHTop, railVRight, railHTop, vRight - railVRight, HALF - railHTop);
      } else {
        ctx.drawImage(floorDeck, HALF, 0, HALF, HALF, HALF, 0, HALF, HALF);
        ctx.clearRect(vRight, 0, TILE_SIZE - vRight, hTop);
        drawRail(cleanHStrip, vRight - 1, hTop, TILE_SIZE - (vRight - 1), railHTop - hTop, vRight - 1, hTop, TILE_SIZE - (vRight - 1), railHTop - hTop);
        drawRail(cleanVStrip, railVRight, 0, vRight - railVRight, hTop + 1, railVRight, 0, vRight - railVRight, hTop + 1);
        drawRail(cleanHStrip, railVRight, hTop + 1, vRight - railVRight - 1, railHTop - hTop - 1, railVRight, hTop + 1, vRight - railVRight - 1, railHTop - hTop - 1);
      }

      // BR quadrant [HALF..TILE_SIZE, HALF..TILE_SIZE]
      if (hasS && hasE && hasSE) {
        ctx.drawImage(floorDeck, HALF, HALF, HALF, HALF, HALF, HALF, HALF, HALF);
      } else if (hasS && !hasE) {
        ctx.drawImage(floorDeck, HALF, HALF, railVRight - HALF, HALF, HALF, HALF, railVRight - HALF, HALF);
        drawRail(cleanVStrip, railVRight, HALF, vRight - railVRight, HALF, railVRight, HALF, vRight - railVRight, HALF);
      } else if (!hasS && hasE) {
        ctx.drawImage(floorDeck, HALF, HALF, HALF, railHBot - HALF, HALF, HALF, HALF, railHBot - HALF);
        drawRail(cleanHStrip, HALF, railHBot, HALF, hBot - railHBot, HALF, railHBot, HALF, hBot - railHBot);
      } else if (!hasS && !hasE) {
        ctx.drawImage(floorDeck, HALF, HALF, railVRight - HALF, railHBot - HALF, HALF, HALF, railVRight - HALF, railHBot - HALF);
        drawRail(cleanHStrip, HALF, railHBot, vRight - HALF, hBot - railHBot, HALF, railHBot, vRight - HALF, hBot - railHBot);
        drawRail(cleanVStrip, railVRight, HALF, vRight - railVRight, railHBot - HALF, railVRight, HALF, vRight - railVRight, railHBot - HALF);
      } else {
        ctx.drawImage(floorDeck, HALF, HALF, HALF, HALF, HALF, HALF, HALF, HALF);
        ctx.clearRect(vRight, hBot, TILE_SIZE - vRight, TILE_SIZE - hBot);
        drawRail(cleanHStrip, vRight - 1, railHBot, TILE_SIZE - (vRight - 1), hBot - railHBot, vRight - 1, railHBot, TILE_SIZE - (vRight - 1), hBot - railHBot);
        drawRail(cleanVStrip, railVRight, hBot - 1, vRight - railVRight, TILE_SIZE - (hBot - 1), railVRight, hBot - 1, vRight - railVRight, TILE_SIZE - (hBot - 1));
        drawRail(cleanHStrip, railVRight, railHBot, vRight - railVRight - 1, hBot - railHBot - 1, railVRight, railHBot, vRight - railVRight - 1, hBot - railHBot - 1);
      }

      // BL quadrant [0..HALF, HALF..TILE_SIZE]
      if (hasS && hasW && hasSW) {
        ctx.drawImage(floorDeck, 0, HALF, HALF, HALF, 0, HALF, HALF, HALF);
      } else if (hasS && !hasW) {
        drawRail(cleanVStrip, vLeft, HALF, railVLeft - vLeft, HALF, vLeft, HALF, railVLeft - vLeft, HALF);
        ctx.drawImage(floorDeck, railVLeft, HALF, HALF - railVLeft, HALF, railVLeft, HALF, HALF - railVLeft, HALF);
      } else if (!hasS && hasW) {
        ctx.drawImage(floorDeck, 0, HALF, HALF, railHBot - HALF, 0, HALF, HALF, railHBot - HALF);
        drawRail(cleanHStrip, 0, railHBot, HALF, hBot - railHBot, 0, railHBot, HALF, hBot - railHBot);
      } else if (!hasS && !hasW) {
        ctx.drawImage(floorDeck, railVLeft, HALF, HALF - railVLeft, railHBot - HALF, railVLeft, HALF, HALF - railVLeft, railHBot - HALF);
        drawRail(cleanHStrip, vLeft, railHBot, HALF - vLeft, hBot - railHBot, vLeft, railHBot, HALF - vLeft, hBot - railHBot);
        drawRail(cleanVStrip, vLeft, HALF, railVLeft - vLeft, railHBot - HALF, vLeft, HALF, railVLeft - vLeft, railHBot - HALF);
      } else {
        ctx.drawImage(floorDeck, 0, HALF, HALF, HALF, 0, HALF, HALF, HALF);
        ctx.clearRect(0, hBot, vLeft, TILE_SIZE - hBot);
        drawRail(cleanHStrip, 0, railHBot, vLeft + 1, hBot - railHBot, 0, railHBot, vLeft + 1, hBot - railHBot);
        drawRail(cleanVStrip, vLeft, hBot - 1, railVLeft - vLeft, TILE_SIZE - (hBot - 1), vLeft, hBot - 1, railVLeft - vLeft, TILE_SIZE - (hBot - 1));
        drawRail(cleanHStrip, vLeft + 1, railHBot, railVLeft - vLeft - 1, hBot - railHBot - 1, vLeft + 1, railHBot, railVLeft - vLeft - 1, hBot - railHBot - 1);
      }

      // Apply smooth pixel-art rounded outer corners on every convex outer corner
      if ((!hasN && !hasW) || (!hasN && !hasE) || (!hasS && !hasE) || (!hasS && !hasW)) {
        const outImg = ctx.getImageData(0, 0, TILE_SIZE, TILE_SIZE);
        const frameImg = fCtx.getImageData(0, 0, TILE_SIZE, TILE_SIZE);
        if (!hasN && !hasW) {
          applyRoundedOuterCorner(outImg, vLeft, hTop, false, false, outerRadius);
          applyRoundedOuterCorner(frameImg, vLeft, hTop, false, false, outerRadius);
        }
        if (!hasN && !hasE) {
          applyRoundedOuterCorner(outImg, vRight, hTop, true, false, outerRadius);
          applyRoundedOuterCorner(frameImg, vRight, hTop, true, false, outerRadius);
        }
        if (!hasS && !hasE) {
          applyRoundedOuterCorner(outImg, vRight, hBot, true, true, outerRadius);
          applyRoundedOuterCorner(frameImg, vRight, hBot, true, true, outerRadius);
        }
        if (!hasS && !hasW) {
          applyRoundedOuterCorner(outImg, vLeft, hBot, false, true, outerRadius);
          applyRoundedOuterCorner(frameImg, vLeft, hBot, false, true, outerRadius);
        }
        ctx.putImageData(outImg, 0, 0);
        fCtx.putImageData(frameImg, 0, 0);
      }

      spriteCache.set(spec.key, canvas);
      railingFrameCache.set(spec.key, frameCanvas);
    }

    if (opts?.extraStraightFrames) {
      for (const extra of opts.extraStraightFrames) {
        const src = extra.source ?? spriteCache.get(extra.key);
        if (!src) continue;
        const { canvas: frameCanvas, ctx: fCtx } = makeCanvas(TILE_SIZE, TILE_SIZE);
        fCtx.imageSmoothingEnabled = false;
        if (extra.mode === 'horiz') {
          fCtx.drawImage(src, 0, 0, TILE_SIZE, railHTop, 0, 0, TILE_SIZE, railHTop);
          fCtx.drawImage(src, 0, railHBot, TILE_SIZE, TILE_SIZE - railHBot, 0, railHBot, TILE_SIZE, TILE_SIZE - railHBot);
        } else {
          fCtx.drawImage(src, 0, 0, railVLeft, TILE_SIZE, 0, 0, railVLeft, TILE_SIZE);
          fCtx.drawImage(src, railVRight, 0, TILE_SIZE - railVRight, TILE_SIZE, railVRight, 0, TILE_SIZE - railVRight, TILE_SIZE);
        }
        railingFrameCache.set(extra.key, frameCanvas);
      }
    }
  };

  // Bake wooden bridge composites (L-turns, T-junctions, 4-way crosses, and 4+ block wide decks)
  // using the real railing-free plank deck (`pathBridge_6`) when present.
  const bridgeHoriz = spriteCache.get('pathBridge_0');
  const bridgeVert = spriteCache.get('pathBridge_1');
  const bridgePlanksH = spriteCache.get('pathBridge_6');
  if (bridgeHoriz && bridgeVert) {
    const { canvas: bridgeDeck, ctx: deckCtx } = makeCanvas(TILE_SIZE, TILE_SIZE);
    deckCtx.imageSmoothingEnabled = false;
    if (bridgePlanksH) {
      // Sample the clean inner railing-free planks of pathBridge_6 (real sheet tile)
      const pData = bridgePlanksH.getContext('2d')!.getImageData(0, 0, TILE_SIZE, TILE_SIZE).data;
      let pt = 10;
      for (let y = 0; y < HALF; y++) {
        if (pData[(y * TILE_SIZE + HALF) * 4 + 3] >= 128) {
          pt = y + 3;
          break;
        }
      }
      let pb = TILE_SIZE - 10;
      for (let y = TILE_SIZE - 1; y >= HALF; y--) {
        if (pData[(y * TILE_SIZE + HALF) * 4 + 3] >= 128) {
          pb = y - 2;
          break;
        }
      }
      const srcH = Math.max(12, pb - pt);
      deckCtx.drawImage(bridgePlanksH, 2, pt, TILE_SIZE - 4, srcH, 0, 0, TILE_SIZE, TILE_SIZE);
    } else {
      deckCtx.drawImage(bridgeHoriz, 2, 12, TILE_SIZE - 4, TILE_SIZE - 24, 0, 0, TILE_SIZE, TILE_SIZE);
    }
    bakeRailedPlatformComposites(BRIDGE_ORTHO_TILE_SPECS, bridgeHoriz, bridgeVert, bridgeDeck, {
      railThick: 7,
      outerCornerRadius: 5,
      extraStraightFrames: [
        { key: 'pathBridge_0', mode: 'horiz' },
        { key: 'pathBridge_2', mode: 'horiz' },
        { key: 'pathBridge_3', mode: 'horiz' },
        { key: 'pathBridge_1', mode: 'vert' },
        { key: 'pathBridge_4', mode: 'vert' },
        { key: 'pathBridge_5', mode: 'vert' },
      ],
    });
  }

  // Bake stone stair composites strictly from real `pathBridge_8`, `pathBridge_9`, and `pathBridge_10`:
  // - Vertical straights/caps (`N`, `S`, `N|S`) keep crisp horizontal treads (`===`).
  // - Horizontal straights/caps (`E`, `W`, `E|W`) use rotated vertical treads (`|||`).
  // - ALL L/T/+ intersections and 2x2+/4+ platforms use a flat smooth stone landing (NO stair steps).
  const stairsVert = spriteCache.get('pathBridge_8');
  const stairsRegion8 = REGION_BY_KEY.get('pathBridge_8');
  const stairsRegion9 = REGION_BY_KEY.get('pathBridge_9');
  const stairsRegion10 = REGION_BY_KEY.get('pathBridge_10');
  if (stairsVert) {
    // 4-step exact integer stair period from `pathBridge_9` (y=24..96 -> 4 full 12px steps at 48x48,
    // uniform straight stone balustrades without flat top band or bottom post flare).
    const { canvas: stairsVertUniform, ctx: svCtx } = makeCanvas(TILE_SIZE, TILE_SIZE, true);
    if (stairsRegion9) {
      const sx = Math.round(stairsRegion9.x * scaleX);
      const sy = Math.round((stairsRegion9.y + 24) * scaleY);
      const sw = Math.max(1, Math.round(stairsRegion9.w * scaleX));
      const sh = Math.max(1, Math.round(72 * scaleY));
      const clean9 = makeCanvas(sw, sh, true);
      clean9.ctx.imageSmoothingEnabled = false;
      clean9.ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
      stripSheetBackground(clean9.ctx, sw, sh, 'global');
      svCtx.imageSmoothingEnabled = true;
      svCtx.imageSmoothingQuality = 'medium';
      svCtx.drawImage(clean9.canvas, 0, 0, sw, sh, 0, 0, TILE_SIZE, TILE_SIZE);
      const sd = svCtx.getImageData(0, 0, TILE_SIZE, TILE_SIZE);
      for (let i = 0; i < sd.data.length; i += 4) {
        if (sd.data[i + 3] < 64) {
          sd.data[i] = 0;
          sd.data[i + 1] = 0;
          sd.data[i + 2] = 0;
          sd.data[i + 3] = 0;
        }
      }
      svCtx.putImageData(sd, 0, 0);
    } else {
      svCtx.imageSmoothingEnabled = false;
      svCtx.drawImage(stairsVert, 0, 10, TILE_SIZE, 24, 0, 0, TILE_SIZE, HALF);
      svCtx.drawImage(stairsVert, 0, 10, TILE_SIZE, 24, 0, HALF, TILE_SIZE, HALF);
    }

    // Horizontal stone stairs (`stairsHoriz`): 90° CW rotation so treads run vertically (`|||`).
    const { canvas: stairsHoriz, ctx: shCtx } = makeCanvas(TILE_SIZE, TILE_SIZE, true);
    shCtx.imageSmoothingEnabled = false;
    shCtx.translate(HALF, HALF);
    shCtx.rotate(Math.PI / 2);
    shCtx.drawImage(stairsVertUniform, -HALF, -HALF, TILE_SIZE, TILE_SIZE);

    // Flat smooth stone landing (`stairsFlatDeck`) for all L/T/+ intersections & 2x2+/4+ terraces,
    // sampled strictly from real flat stone of `pathBridge_8` top landing (or `pathBridge_10`).
    const { canvas: stairsFlatDeck, ctx: sfdCtx } = makeCanvas(TILE_SIZE, TILE_SIZE);
    sfdCtx.imageSmoothingEnabled = true;
    sfdCtx.imageSmoothingQuality = 'medium';
    if (stairsRegion8) {
      const fx = Math.round((stairsRegion8.x + 44) * scaleX);
      const fy = Math.round((stairsRegion8.y + 4) * scaleY);
      const fw = Math.max(1, Math.round(20 * scaleX));
      const fh = Math.max(1, Math.round(14 * scaleY));
      sfdCtx.drawImage(img, fx, fy, fw, fh, 0, 0, HALF, HALF);
      sfdCtx.save();
      sfdCtx.translate(TILE_SIZE, 0);
      sfdCtx.scale(-1, 1);
      sfdCtx.drawImage(img, fx, fy, fw, fh, 0, 0, HALF, HALF);
      sfdCtx.restore();
      sfdCtx.save();
      sfdCtx.translate(0, TILE_SIZE);
      sfdCtx.scale(1, -1);
      sfdCtx.drawImage(img, fx, fy, fw, fh, 0, 0, HALF, HALF);
      sfdCtx.restore();
      sfdCtx.save();
      sfdCtx.translate(TILE_SIZE, TILE_SIZE);
      sfdCtx.scale(-1, -1);
      sfdCtx.drawImage(img, fx, fy, fw, fh, 0, 0, HALF, HALF);
      sfdCtx.restore();
    } else if (stairsRegion10) {
      const fx = Math.round((stairsRegion10.x + 11) * scaleX);
      const fy = Math.round((stairsRegion10.y + 46) * scaleY);
      const fw = Math.max(1, Math.round(22 * scaleX));
      const fh = Math.max(1, Math.round(22 * scaleY));
      sfdCtx.drawImage(img, fx, fy, fw, fh, 0, 0, HALF, HALF);
      sfdCtx.save();
      sfdCtx.translate(TILE_SIZE, 0);
      sfdCtx.scale(-1, 1);
      sfdCtx.drawImage(img, fx, fy, fw, fh, 0, 0, HALF, HALF);
      sfdCtx.restore();
      sfdCtx.save();
      sfdCtx.translate(0, TILE_SIZE);
      sfdCtx.scale(1, -1);
      sfdCtx.drawImage(img, fx, fy, fw, fh, 0, 0, HALF, HALF);
      sfdCtx.restore();
      sfdCtx.save();
      sfdCtx.translate(TILE_SIZE, TILE_SIZE);
      sfdCtx.scale(-1, -1);
      sfdCtx.drawImage(img, fx, fy, fw, fh, 0, 0, HALF, HALF);
      sfdCtx.restore();
    } else {
      sfdCtx.drawImage(stairsVert, 15, 2, 18, 6, 0, 0, TILE_SIZE, TILE_SIZE);
    }

    bakeRailedPlatformComposites(STAIRS_ORTHO_TILE_SPECS, stairsHoriz, stairsVertUniform, stairsFlatDeck, {
      railThick: 6,
      outerCornerRadius: 6,
      resolveSpecDeck: (spec) => {
        const role = getStairsCompositeFloorRole(spec.cardMask, spec.cornerMask);
        if (role === 'horiz') return stairsHoriz;
        if (role === 'vert') return stairsVertUniform;
        return stairsFlatDeck;
      },
      extraStraightFrames: [
        { key: 'pathBridge_8', mode: 'vert', source: stairsVertUniform },
        { key: 'pathBridge_9', mode: 'vert', source: stairsVertUniform },
        { key: 'pathBridge_10', mode: 'vert', source: stairsVertUniform },
      ],
    });
  }

  // Bake Bomberman-exclusive wooden stairs strictly from real `pathBridge_1` / `pathBridge_0` wooden planks
  // and balustrade rails, adding crisp step riser shading for unmistakable stair depth.
  const woodBridgeH = spriteCache.get('pathBridge_0');
  const woodBridgeV = spriteCache.get('pathBridge_1');
  const woodPlanksH = spriteCache.get('pathBridge_6');
  const woodPlanksV = spriteCache.get('pathBridge_7');
  if (woodBridgeH && woodBridgeV) {
    const buildWoodStairsTile = (dir: 'vert' | 'horiz'): HTMLCanvasElement => {
      const { canvas, ctx } = makeCanvas(TILE_SIZE, TILE_SIZE, true);
      ctx.imageSmoothingEnabled = false;
      const base = dir === 'vert' ? woodBridgeV : woodBridgeH;
      ctx.drawImage(base, 0, 0, TILE_SIZE, TILE_SIZE);

      // Step riser shading strictly inside the inner walkway between the real wooden rails
      const data = ctx.getImageData(0, 0, TILE_SIZE, TILE_SIZE);
      const d = data.data;
      const railMargin = 8;
      const stepCount = 4;
      const stepSpan = TILE_SIZE / stepCount;
      for (let y = 0; y < TILE_SIZE; y++) {
        for (let x = 0; x < TILE_SIZE; x++) {
          const inside =
            dir === 'vert'
              ? x >= railMargin && x < TILE_SIZE - railMargin
              : y >= railMargin && y < TILE_SIZE - railMargin;
          if (!inside) continue;
          const idx = (y * TILE_SIZE + x) * 4;
          if (d[idx + 3] < 64) continue;
          const coord = dir === 'vert' ? y : x;
          const posInStep = coord % stepSpan;
          // Crisp dark riser lip + warm wooden tread edge matching real stone stair rhythm
          if (posInStep < 2) {
            d[idx] = Math.max(0, Math.round(d[idx] * 0.42));
            d[idx + 1] = Math.max(0, Math.round(d[idx + 1] * 0.36));
            d[idx + 2] = Math.max(0, Math.round(d[idx + 2] * 0.32));
          } else if (posInStep < 4) {
            d[idx] = Math.min(255, Math.round(d[idx] * 1.18 + 10));
            d[idx + 1] = Math.min(255, Math.round(d[idx + 1] * 1.14 + 6));
            d[idx + 2] = Math.min(255, Math.round(d[idx + 2] * 1.05));
          } else if (posInStep >= stepSpan - 2) {
            d[idx] = Math.max(0, Math.round(d[idx] * 0.72));
            d[idx + 1] = Math.max(0, Math.round(d[idx + 1] * 0.68));
            d[idx + 2] = Math.max(0, Math.round(d[idx + 2] * 0.62));
          }
        }
      }
      ctx.putImageData(data, 0, 0);
      return canvas;
    };

    const woodStairsVert = buildWoodStairsTile('vert');
    const woodStairsHoriz = buildWoodStairsTile('horiz');
    spriteCache.set('pathWoodStairs_0' as OrthoTileKey, woodStairsVert);
    spriteCache.set('pathWoodStairs_1' as OrthoTileKey, woodStairsHoriz);

    const { canvas: woodFlatDeck, ctx: wfdCtx } = makeCanvas(TILE_SIZE, TILE_SIZE);
    wfdCtx.imageSmoothingEnabled = false;
    if (woodPlanksH) {
      wfdCtx.drawImage(woodPlanksH, 2, 10, TILE_SIZE - 4, TILE_SIZE - 20, 0, 0, TILE_SIZE, TILE_SIZE);
    } else if (woodPlanksV) {
      wfdCtx.drawImage(woodPlanksV, 10, 2, TILE_SIZE - 20, TILE_SIZE - 4, 0, 0, TILE_SIZE, TILE_SIZE);
    } else {
      wfdCtx.drawImage(woodBridgeH, 2, 12, TILE_SIZE - 4, TILE_SIZE - 24, 0, 0, TILE_SIZE, TILE_SIZE);
    }

    bakeRailedPlatformComposites(WOOD_STAIRS_ORTHO_TILE_SPECS, woodStairsHoriz, woodStairsVert, woodFlatDeck, {
      railThick: 7,
      outerCornerRadius: 5,
      resolveSpecDeck: (spec) => {
        const role = getStairsCompositeFloorRole(spec.cardMask, spec.cornerMask);
        if (role === 'horiz') return woodStairsHoriz;
        if (role === 'vert') return woodStairsVert;
        return woodFlatDeck;
      },
      extraStraightFrames: [
        { key: 'pathWoodStairs_0' as OrthoTileKey, mode: 'vert', source: woodStairsVert },
        { key: 'pathWoodStairs_1' as OrthoTileKey, mode: 'horiz', source: woodStairsHoriz },
      ],
    });
  }

  // Bake clean transparent border frames for all preservable `pathEdge_*` sprites so painting
  // any floor sprite (before OR after the border) layers seamlessly with zero baked grass/slate.
  const edgeTransparentKeys: readonly OrthoTileKey[] = [
    'pathEdge_0',
    'pathEdge_1',
    'pathEdge_2',
    'pathEdge_3',
    'pathEdge_4',
    'pathEdge_5',
  ];
  for (const key of edgeTransparentKeys) {
    const src = spriteCache.get(key);
    if (!src) continue;
    const { canvas: frame, ctx: fCtx } = makeCanvas(TILE_SIZE, TILE_SIZE, true);
    fCtx.imageSmoothingEnabled = false;
    fCtx.drawImage(src, 0, 0, TILE_SIZE, TILE_SIZE);
    railingFrameCache.set(key, frame);
  }
  const edgeTerraceSrc = spriteCache.get('pathEdge_8');
  if (edgeTerraceSrc) {
    const { canvas: frame, ctx: fCtx } = makeCanvas(TILE_SIZE, TILE_SIZE, true);
    fCtx.imageSmoothingEnabled = false;
    // Pixel-measured curb outline starts at y=26 on 48x48 baked tile
    const faceStartY = 26;
    fCtx.drawImage(
      edgeTerraceSrc,
      0,
      faceStartY,
      TILE_SIZE,
      TILE_SIZE - faceStartY,
      0,
      faceStartY,
      TILE_SIZE,
      TILE_SIZE - faceStartY
    );
    railingFrameCache.set('pathEdge_8', frame);
  }

  // Bake all 47-tile blob composites for every Bordes terreno family (`edgeDirt`, `edgeStone`,
  // `edgeRim`, `edgeTerrace`) strictly from real pixels in pathEdge_0, pathEdge_2, pathEdge_4, pathEdge_8.
  const rimSrc = spriteCache.get('pathEdge_4');
  const stoneSrc = spriteCache.get('pathEdge_2');
  const stoneRightSrc = spriteCache.get('pathEdge_3');
  const dirtSrc = spriteCache.get('pathEdge_0');
  const dirtRightSrc = spriteCache.get('pathEdge_1');
  const terraceSrc = spriteCache.get('pathEdge_8');

  const makeMirroredPatch = (
    src: HTMLCanvasElement,
    sx: number,
    sy: number,
    sw: number,
    sh: number
  ): HTMLCanvasElement => {
    const { canvas: p, ctx: pCtx } = makeCanvas(TILE_SIZE, TILE_SIZE);
    pCtx.imageSmoothingEnabled = false;
    pCtx.drawImage(src, sx, sy, sw, sh, 0, 0, HALF, HALF);
    pCtx.save();
    pCtx.translate(TILE_SIZE, 0);
    pCtx.scale(-1, 1);
    pCtx.drawImage(src, sx, sy, sw, sh, 0, 0, HALF, HALF);
    pCtx.restore();
    pCtx.save();
    pCtx.translate(0, TILE_SIZE);
    pCtx.scale(1, -1);
    pCtx.drawImage(src, sx, sy, sw, sh, 0, 0, HALF, HALF);
    pCtx.restore();
    pCtx.save();
    pCtx.translate(TILE_SIZE, TILE_SIZE);
    pCtx.scale(-1, -1);
    pCtx.drawImage(src, sx, sy, sw, sh, 0, 0, HALF, HALF);
    pCtx.restore();
    return p;
  };

  /**
   * Build a truly seamless TILE_SIZE x TILE_SIZE texture strictly from a real
   * horizontal pixel strip (wide real stones/boulders, no butterfly symmetry).
   */
  const makeSeamlessFromStrip = (
    strip: HTMLCanvasElement,
    bandH: number,
    xOffsets: readonly number[]
  ): HTMLCanvasElement => {
    const sw = strip.width;
    const { canvas: raw, ctx: rCtx } = makeCanvas(TILE_SIZE, TILE_SIZE);
    rCtx.imageSmoothingEnabled = false;
    for (let y = 0, i = 0; y < TILE_SIZE; y += bandH, i += 1) {
      const ox = ((xOffsets[i % xOffsets.length] % sw) + sw) % sw;
      const drawH = Math.min(bandH, TILE_SIZE - y);
      // Tile horizontally across the row
      let dx = -ox;
      while (dx < TILE_SIZE) {
        rCtx.drawImage(strip, 0, 0, sw, drawH, dx, y, sw, drawH);
        dx += sw;
      }
    }
    // Make periodic in X and Y with a gentle offset cross-fade so edges wrap invisibly
    const rawData = rCtx.getImageData(0, 0, TILE_SIZE, TILE_SIZE).data;
    const out = rCtx.createImageData(TILE_SIZE, TILE_SIZE);
    const outD = out.data;
    const edgeFade = 5;
    for (let y = 0; y < TILE_SIZE; y += 1) {
      const wy = Math.min(1, y / edgeFade, (TILE_SIZE - 1 - y) / edgeFade);
      const sy = (y + HALF) % TILE_SIZE;
      for (let x = 0; x < TILE_SIZE; x += 1) {
        const wx = Math.min(1, x / edgeFade, (TILE_SIZE - 1 - x) / edgeFade);
        const w = Math.min(wx, wy);
        const sx = (x + HALF) % TILE_SIZE;
        const i1 = (y * TILE_SIZE + x) * 4;
        const i2 = (sy * TILE_SIZE + sx) * 4;
        // Favor the primary real pixel everywhere except a 5px wrap border
        const inv = 1 - w;
        outD[i1] = Math.round(rawData[i1] * w + rawData[i2] * inv);
        outD[i1 + 1] = Math.round(rawData[i1 + 1] * w + rawData[i2 + 1] * inv);
        outD[i1 + 2] = Math.round(rawData[i1 + 2] * w + rawData[i2 + 2] * inv);
        outD[i1 + 3] = 255;
      }
    }
    rCtx.putImageData(out, 0, 0);
    return raw;
  };

  if (rimSrc && stoneSrc && dirtSrc && terraceSrc) {
    // Pixel-measured pure horizontal curb strip from pathEdge_4 (y=31..36, 6px tall)
    const RIM_T = 6;
    const { canvas: rimHStrip, ctx: rhCtx } = makeCanvas(TILE_SIZE, RIM_T, true);
    rhCtx.imageSmoothingEnabled = false;
    rhCtx.drawImage(rimSrc, 22, 31, 18, RIM_T, 0, 0, TILE_SIZE, RIM_T);

    // Pixel-measured pure vertical curb strip from pathEdge_4 (x=13..17, 5px -> 6px)
    const { canvas: rimVStrip, ctx: rvCtx } = makeCanvas(RIM_T, TILE_SIZE, true);
    rvCtx.imageSmoothingEnabled = false;
    rvCtx.drawImage(rimSrc, 13, 8, 5, 18, 0, 0, RIM_T, TILE_SIZE);

    // Pure real 6x6 stone corner cap from pathEdge_4's bottom-left rounded curb corner
    const { canvas: rimCornerCap, ctx: rcCtx } = makeCanvas(RIM_T, RIM_T, true);
    rcCtx.imageSmoothingEnabled = false;
    rcCtx.drawImage(rimSrc, 13, 31, RIM_T, RIM_T, 0, 0, RIM_T, RIM_T);

    // Real full-width cobblestone band joined straight from pathEdge_2 (left half) + pathEdge_3 (right half)
    const cobbleBandH = 18;
    const cobbleLeftW = 29;
    const cobbleRightW = stoneRightSrc ? 28 : 0;
    const { canvas: cobbleBand, ctx: cbCtx } = makeCanvas(cobbleLeftW + cobbleRightW, cobbleBandH);
    cbCtx.imageSmoothingEnabled = false;
    cbCtx.drawImage(stoneSrc, 19, 20, cobbleLeftW, cobbleBandH, 0, 0, cobbleLeftW, cobbleBandH);
    if (stoneRightSrc) {
      cbCtx.drawImage(stoneRightSrc, 0, 20, cobbleRightW, cobbleBandH, cobbleLeftW, 0, cobbleRightW, cobbleBandH);
    }
    const cobbleFill = makeSeamlessFromStrip(cobbleBand, 16, [0, 23, 11]);

    // Real full-width rocky dirt band joined straight from pathEdge_0 + pathEdge_1 (mid-tone boulders y=25..39)
    const dirtBandH = 14;
    const dirtPairW = dirtRightSrc ? TILE_SIZE * 2 : TILE_SIZE;
    const { canvas: dirtBand, ctx: dbandCtx } = makeCanvas(dirtPairW, dirtBandH);
    dbandCtx.imageSmoothingEnabled = false;
    dbandCtx.drawImage(dirtSrc, 0, 25, TILE_SIZE, dirtBandH, 0, 0, TILE_SIZE, dirtBandH);
    if (dirtRightSrc) {
      dbandCtx.drawImage(dirtRightSrc, 0, 25, TILE_SIZE, dirtBandH, TILE_SIZE, 0, TILE_SIZE, dirtBandH);
    }
    const dirtFill = makeSeamlessFromStrip(dirtBand, 12, [0, 31, 17, 53]);

    const terraceFill = makeMirroredPatch(terraceSrc, 4, 2, 22, 20);

    // Real dirt edge strips (top ragged rocky lip & bottom dark boulder outline without flat void bar)
    const DIRT_EDGE_T = 8;
    const { canvas: dirtTopStrip, ctx: dtCtx } = makeCanvas(TILE_SIZE, DIRT_EDGE_T, true);
    dtCtx.imageSmoothingEnabled = false;
    dtCtx.drawImage(dirtSrc, 0, 20, TILE_SIZE, DIRT_EDGE_T, 0, 0, TILE_SIZE, DIRT_EDGE_T);
    const { canvas: dirtBotStrip, ctx: dbCtx } = makeCanvas(TILE_SIZE, DIRT_EDGE_T, true);
    dbCtx.imageSmoothingEnabled = false;
    dbCtx.drawImage(dirtSrc, 0, 36, TILE_SIZE, DIRT_EDGE_T, 0, 0, TILE_SIZE, DIRT_EDGE_T);

    // Real terrace south curb + dark brick wall face from pathEdge_8 (y=26..47, 22px tall)
    const TERRACE_FACE_H = TILE_SIZE - 26;
    const { canvas: terraceSouthFace, ctx: tfCtx } = makeCanvas(TILE_SIZE, TERRACE_FACE_H, true);
    tfCtx.imageSmoothingEnabled = false;
    tfCtx.drawImage(terraceSrc, 0, 26, TILE_SIZE, TERRACE_FACE_H, 0, 0, TILE_SIZE, TERRACE_FACE_H);

    const drawCornerBlock = (
      ctx: CanvasRenderingContext2D,
      cx: number,
      cy: number,
      flipX: boolean,
      flipY: boolean
    ) => {
      ctx.save();
      ctx.translate(cx + (flipX ? RIM_T : 0), cy + (flipY ? RIM_T : 0));
      ctx.scale(flipX ? -1 : 1, flipY ? -1 : 1);
      ctx.drawImage(rimCornerCap, 0, 0, RIM_T, RIM_T);
      ctx.restore();
    };

    const drawRimOverlay = (ctx: CanvasRenderingContext2D, cardMask: number, cornerMask: number) => {
      const hasN = (cardMask & ORTHO_DIR_N) !== 0;
      const hasE = (cardMask & ORTHO_DIR_E) !== 0;
      const hasS = (cardMask & ORTHO_DIR_S) !== 0;
      const hasW = (cardMask & ORTHO_DIR_W) !== 0;
      const hasNE = (cornerMask & ORTHO_CORNER_NE) !== 0;
      const hasSE = (cornerMask & ORTHO_CORNER_SE) !== 0;
      const hasSW = (cornerMask & ORTHO_CORNER_SW) !== 0;
      const hasNW = (cornerMask & ORTHO_CORNER_NW) !== 0;

      if (!hasN) ctx.drawImage(rimHStrip, 0, 0, TILE_SIZE, RIM_T);
      if (!hasS) ctx.drawImage(rimHStrip, 0, TILE_SIZE - RIM_T, TILE_SIZE, RIM_T);
      if (!hasW) ctx.drawImage(rimVStrip, 0, 0, RIM_T, TILE_SIZE);
      if (!hasE) ctx.drawImage(rimVStrip, TILE_SIZE - RIM_T, 0, RIM_T, TILE_SIZE);

      // Clean rounded outer corners (clear sharp pixel corner and stamp real corner cap)
      if (!hasN && !hasW) {
        ctx.clearRect(0, 0, RIM_T, RIM_T);
        drawCornerBlock(ctx, 0, 0, false, true);
      }
      if (!hasN && !hasE) {
        ctx.clearRect(TILE_SIZE - RIM_T, 0, RIM_T, RIM_T);
        drawCornerBlock(ctx, TILE_SIZE - RIM_T, 0, true, true);
      }
      if (!hasS && !hasW) {
        ctx.clearRect(0, TILE_SIZE - RIM_T, RIM_T, RIM_T);
        drawCornerBlock(ctx, 0, TILE_SIZE - RIM_T, false, false);
      }
      if (!hasS && !hasE) {
        ctx.clearRect(TILE_SIZE - RIM_T, TILE_SIZE - RIM_T, RIM_T, RIM_T);
        drawCornerBlock(ctx, TILE_SIZE - RIM_T, TILE_SIZE - RIM_T, true, false);
      }

      // Concave inner elbow caps for 2x2, 3x3, and 4+ wide L/T/+/courtyard cutouts
      if (hasN && hasW && !hasNW) drawCornerBlock(ctx, 0, 0, true, false);
      if (hasN && hasE && !hasNE) drawCornerBlock(ctx, TILE_SIZE - RIM_T, 0, false, false);
      if (hasS && hasW && !hasSW) drawCornerBlock(ctx, 0, TILE_SIZE - RIM_T, true, true);
      if (hasS && hasE && !hasSE) drawCornerBlock(ctx, TILE_SIZE - RIM_T, TILE_SIZE - RIM_T, false, true);
    };

    const trimRoundedOuterMask = (ctx: CanvasRenderingContext2D, cardMask: number) => {
      const hasN = (cardMask & ORTHO_DIR_N) !== 0;
      const hasE = (cardMask & ORTHO_DIR_E) !== 0;
      const hasS = (cardMask & ORTHO_DIR_S) !== 0;
      const hasW = (cardMask & ORTHO_DIR_W) !== 0;
      if (!hasN && !hasW) ctx.clearRect(0, 0, 2, 2);
      if (!hasN && !hasE) ctx.clearRect(TILE_SIZE - 2, 0, 2, 2);
      if (!hasS && !hasW) ctx.clearRect(0, TILE_SIZE - 2, 2, 2);
      if (!hasS && !hasE) ctx.clearRect(TILE_SIZE - 2, TILE_SIZE - 2, 2, 2);
    };

    const drawDirtEdgeOverlay = (ctx: CanvasRenderingContext2D, hasN: boolean, hasE: boolean, hasS: boolean, hasW: boolean) => {
      if (!hasN) ctx.drawImage(dirtTopStrip, 0, 0, TILE_SIZE, DIRT_EDGE_T);
      if (!hasS) ctx.drawImage(dirtBotStrip, 0, TILE_SIZE - DIRT_EDGE_T, TILE_SIZE, DIRT_EDGE_T);
      if (!hasW) {
        ctx.save();
        ctx.translate(DIRT_EDGE_T, 0);
        ctx.rotate(Math.PI / 2);
        ctx.drawImage(dirtTopStrip, 0, 0, TILE_SIZE, DIRT_EDGE_T);
        ctx.restore();
      }
      if (!hasE) {
        ctx.save();
        ctx.translate(TILE_SIZE - DIRT_EDGE_T, TILE_SIZE);
        ctx.rotate(-Math.PI / 2);
        ctx.drawImage(dirtTopStrip, 0, 0, TILE_SIZE, DIRT_EDGE_T);
        ctx.restore();
      }
    };

    for (const spec of EDGE_ORTHO_TILE_SPECS) {
      const { canvas, ctx } = makeCanvas(TILE_SIZE, TILE_SIZE, true);
      ctx.imageSmoothingEnabled = false;
      const hasN = (spec.cardMask & ORTHO_DIR_N) !== 0;
      const hasE = (spec.cardMask & ORTHO_DIR_E) !== 0;
      const hasS = (spec.cardMask & ORTHO_DIR_S) !== 0;
      const hasW = (spec.cardMask & ORTHO_DIR_W) !== 0;

      if (spec.family === 'edgeRim') {
        drawRimOverlay(ctx, spec.cardMask, spec.cornerMask);
        spriteCache.set(spec.key, canvas);
        railingFrameCache.set(spec.key, canvas);
      } else if (spec.family === 'edgeStone') {
        ctx.drawImage(cobbleFill, 0, 0, TILE_SIZE, TILE_SIZE);
        drawRimOverlay(ctx, spec.cardMask, spec.cornerMask);
        trimRoundedOuterMask(ctx, spec.cardMask);
        spriteCache.set(spec.key, canvas);

        // Transparent overlay frame keeps raised stone curb crisp over any custom interior floor
        const { canvas: frame, ctx: fCtx } = makeCanvas(TILE_SIZE, TILE_SIZE, true);
        fCtx.imageSmoothingEnabled = false;
        drawRimOverlay(fCtx, spec.cardMask, spec.cornerMask);
        railingFrameCache.set(spec.key, frame);
      } else if (spec.family === 'edgeDirt') {
        ctx.drawImage(dirtFill, 0, 0, TILE_SIZE, TILE_SIZE);
        drawDirtEdgeOverlay(ctx, hasN, hasE, hasS, hasW);
        trimRoundedOuterMask(ctx, spec.cardMask);
        spriteCache.set(spec.key, canvas);

        // Transparent overlay frame keeps only exposed outer dirt edges so custom floor fills inside
        const { canvas: frame, ctx: fCtx } = makeCanvas(TILE_SIZE, TILE_SIZE, true);
        fCtx.imageSmoothingEnabled = false;
        drawDirtEdgeOverlay(fCtx, hasN, hasE, hasS, hasW);
        railingFrameCache.set(spec.key, frame);
      } else {
        // edgeTerrace
        ctx.drawImage(terraceFill, 0, 0, TILE_SIZE, TILE_SIZE);
        if (!hasS) ctx.drawImage(terraceSouthFace, 0, 26, TILE_SIZE, TERRACE_FACE_H);
        const rimMask = spec.cardMask | ORTHO_DIR_S;
        const rimCorners = sanitizeOrthoCornerMask(rimMask, spec.cornerMask);
        drawRimOverlay(ctx, rimMask, rimCorners);
        spriteCache.set(spec.key, canvas);

        // Transparent overlay frame exposes the custom floor on top deck while framing edges
        const { canvas: frame, ctx: fCtx } = makeCanvas(TILE_SIZE, TILE_SIZE, true);
        fCtx.imageSmoothingEnabled = false;
        if (!hasS) fCtx.drawImage(terraceSouthFace, 0, 26, TILE_SIZE, TERRACE_FACE_H);
        drawRimOverlay(fCtx, rimMask, rimCorners);
        railingFrameCache.set(spec.key, frame);
      }
    }
  }

  dataUrlCache.clear();
  themedSpriteCache.clear();
  themedRailingFrameCache.clear();
  themedDataUrlCache.clear();
  atlasVersion += 1;
  for (const listener of versionListeners) {
    listener();
  }
}

function ensureOrthoTilesetLoaded(): void {
  if (loaderInitialized) return;
  if (typeof Image === 'undefined' || typeof document === 'undefined') return;
  loaderInitialized = true;

  const img = new Image();
  img.onload = () => {
    try {
      bakeOrthoAtlasFromImage(img);
    } catch {
      // Procedural / base floor fallback stays active if decoding fails
    }
  };
  img.src = `${import.meta.env.BASE_URL}${ORTHO_TILESET_ASSET_PATH}`;
  if (img.complete && img.naturalWidth > 0) {
    try {
      bakeOrthoAtlasFromImage(img);
    } catch {
      // Ignore
    }
  }
}

const themedSpriteCache = new Map<string, HTMLCanvasElement>();
const themedRailingFrameCache = new Map<string, HTMLCanvasElement>();
const themedDataUrlCache = new Map<string, string>();

function getRemapOptionsForOrthoKey(key: OrthoTileKey): FloorPixelRemapOptions | null {
  if (key.startsWith('pathRail_')) {
    return null;
  }
  const isWaterTile = key.startsWith('pathWater_') || key === 'pathFill_9' || key === 'pathFill_10';
  const preserveLava = key.startsWith('pathLava_') || key === 'pathFill_12' || key === 'pathFill_13';
  const isWoodTile =
    (key.startsWith('pathBridge_') &&
      key !== 'pathBridge_8' &&
      key !== 'pathBridge_9' &&
      key !== 'pathBridge_10') ||
    key.startsWith('pathWoodStairs_') ||
    key === 'pathEdge_0' ||
    key === 'pathEdge_1';
  return {
    preserveLava,
    isWaterTile,
    isWoodTile,
  };
}

export function getRawOrthoTileSprite(key: OrthoTileKey): HTMLCanvasElement | null {
  ensureOrthoTilesetLoaded();
  return spriteCache.get(key) ?? null;
}

export function getOrthoTileSprite(
  key: OrthoTileKey,
  floorTheme: WallThemeId = 'stone'
): HTMLCanvasElement | null {
  ensureOrthoTilesetLoaded();
  const base = spriteCache.get(key) ?? null;
  if (!base || floorTheme === 'stone') return base;
  const remapOpts = getRemapOptionsForOrthoKey(key);
  if (!remapOpts) return base;
  const cacheKey = `${floorTheme}|${key}`;
  const cached = themedSpriteCache.get(cacheKey);
  if (cached) return cached;
  const baked = bakeRemappedFloorCanvas(base, floorTheme, remapOpts);
  themedSpriteCache.set(cacheKey, baked);
  return baked;
}

export function getOrthoTileRailingFrame(
  key: OrthoTileKey,
  floorTheme: WallThemeId = 'stone'
): HTMLCanvasElement | null {
  ensureOrthoTilesetLoaded();
  const base = railingFrameCache.get(key) ?? null;
  if (!base || floorTheme === 'stone') return base;
  const remapOpts = getRemapOptionsForOrthoKey(key);
  if (!remapOpts) return base;
  const cacheKey = `${floorTheme}|${key}`;
  const cached = themedRailingFrameCache.get(cacheKey);
  if (cached) return cached;
  const baked = bakeRemappedFloorCanvas(base, floorTheme, remapOpts);
  themedRailingFrameCache.set(cacheKey, baked);
  return baked;
}

export function getOrthoTileDataUrl(
  key: OrthoTileKey,
  floorTheme: WallThemeId = 'stone'
): string | null {
  ensureOrthoTilesetLoaded();
  if (floorTheme === 'stone') {
    const cached = dataUrlCache.get(key);
    if (cached) return cached;
    const canvas = spriteCache.get(key);
    if (!canvas) return null;
    try {
      const url = canvas.toDataURL('image/png');
      dataUrlCache.set(key, url);
      return url;
    } catch {
      return null;
    }
  }
  const cacheKey = `${floorTheme}|${key}`;
  const cachedThemed = themedDataUrlCache.get(cacheKey);
  if (cachedThemed) return cachedThemed;
  const canvas = getOrthoTileSprite(key, floorTheme);
  if (!canvas) return null;
  try {
    const url = canvas.toDataURL('image/png');
    themedDataUrlCache.set(cacheKey, url);
    return url;
  } catch {
    return null;
  }
}

export function drawOrthoTileSprite2D(
  ctx: CanvasRenderingContext2D,
  key: OrthoTileKey,
  pxX: number,
  pyY: number,
  rotation = 0,
  size = TILE_SIZE,
  floorTheme: WallThemeId = 'stone'
): boolean {
  const sprite = getOrthoTileSprite(key, floorTheme);
  if (!sprite) return false;
  const turns = ((Math.trunc(rotation) % 4) + 4) % 4;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  if (turns === 0) {
    ctx.drawImage(sprite, Math.round(pxX), Math.round(pyY), size, size);
  } else {
    ctx.translate(Math.round(pxX) + size / 2, Math.round(pyY) + size / 2);
    ctx.rotate((turns * Math.PI) / 2);
    ctx.drawImage(sprite, -size / 2, -size / 2, size, size);
  }
  ctx.restore();
  return true;
}

// Kick off eager preload in browser environments
ensureOrthoTilesetLoaded();
