import { TILE_SIZE } from '../game/types';

export const ORTHO_TILESET_ASSET_PATH = 'assets/aistudio/1798037623314_c490dd8b.jpg';
export const ORTHO_TILESET_SHEET_WIDTH = 2048;
export const ORTHO_TILESET_SHEET_HEIGHT = 2048;
export const ORTHO_TILESET_VERSION = '10.26.0';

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
  | 'pathEdge';

export type OrthoAutotileFamily =
  | 'dirt'
  | 'cobble'
  | 'paving'
  | 'blend'
  | 'rail'
  | 'water'
  | 'bridge'
  | 'stairs';

export interface OrthoTileCategoryMeta {
  id: OrthoTileCategory;
  label: string;
  row: number;
  count: number;
  /** Non-null when this category supports 4-neighbor orthogonal auto-connection. */
  family: OrthoAutotileFamily | null;
}

export const ORTHO_TILE_CATEGORIES: readonly OrthoTileCategoryMeta[] = [
  { id: 'pathFill', label: 'Pasto y base', row: -1, count: 12, family: null },
  { id: 'pathDirt', label: 'Camino tierra', row: 0, count: 12, family: 'dirt' },
  { id: 'pathCobble', label: 'Adoquín vial', row: 1, count: 12, family: 'cobble' },
  { id: 'pathPaving', label: 'Patio piedra', row: 2, count: 12, family: 'paving' },
  { id: 'pathBlend', label: 'Unión tierra', row: 3, count: 9, family: 'blend' },
  { id: 'pathRail', label: 'Vías férreas', row: 4, count: 11, family: 'rail' },
  { id: 'pathBridge', label: 'Puentes / Esc.', row: 5, count: 11, family: 'bridge' },
  { id: 'pathWater', label: 'Canales agua', row: 6, count: 12, family: 'water' },
  { id: 'pathEdge', label: 'Bordes terreno', row: 7, count: 9, family: null },
] as const;

export type OrthoTileKey =
  | `pathFill_${number}`
  | `pathDirt_${number}`
  | `pathDirt_w_${number}_${number}`
  | `pathCobble_${number}`
  | `pathCobble_w_${number}_${number}`
  | `pathPaving_${number}`
  | `pathPaving_w_${number}_${number}`
  | `pathBlend_${number}`
  | `pathRail_${number}`
  | `pathBridge_${number}`
  | `pathBridge_m_${number}_${number}`
  | `pathStairs_m_${number}_${number}`
  | `pathWater_${number}`
  | `pathWater_w_${number}_${number}`
  | `pathEdge_${number}`;

export type WideOrthoFamily = 'dirt' | 'cobble' | 'paving' | 'water';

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
export const ORTHO_TILESET_COL_X = [
  50, 214, 377, 541, 705, 869, 1033, 1197, 1361, 1526, 1690, 1853,
] as const;

const ROW_TOP_Y: Record<Exclude<OrthoTileCategory, 'pathFill'>, number> = {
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
    x: 53,
    y: 307,
    w: 140,
    h: 36,
    compositeStrips: [
      { sx: 53, sy: 307, sw: 140, sh: 36, dx: 0, dy: 0, dw: 140, dh: 36 },
      { sx: 53, sy: 412, sw: 140, sh: 34, dx: 0, dy: 36, dw: 140, dh: 34 },
      { sx: 53, sy: 307, sw: 140, sh: 36, dx: 0, dy: 70, dw: 140, dh: 36 },
      { sx: 53, sy: 412, sw: 140, sh: 34, dx: 0, dy: 106, dw: 140, dh: 34 },
    ],
  },
  {
    col: 1,
    label: 'Pasto (adoquín)',
    x: 53,
    y: 528,
    w: 140,
    h: 35,
    compositeStrips: [
      { sx: 53, sy: 528, sw: 140, sh: 35, dx: 0, dy: 0, dw: 140, dh: 35 },
      { sx: 53, sy: 633, sw: 140, sh: 35, dx: 0, dy: 35, dw: 140, dh: 35 },
      { sx: 53, sy: 528, sw: 140, sh: 35, dx: 0, dy: 70, dw: 140, dh: 35 },
      { sx: 53, sy: 633, sw: 140, sh: 35, dx: 0, dy: 105, dw: 140, dh: 35 },
    ],
  },
  {
    col: 2,
    label: 'Pasto (ribera)',
    x: 53,
    y: 1634,
    w: 140,
    h: 24,
    compositeStrips: [
      { sx: 53, sy: 1634, sw: 140, sh: 24, dx: 0, dy: 0, dw: 140, dh: 24 },
      { sx: 53, sy: 1749, sw: 140, sh: 24, dx: 0, dy: 24, dw: 140, dh: 24 },
      { sx: 53, sy: 1634, sw: 140, sh: 24, dx: 0, dy: 48, dw: 140, dh: 24 },
      { sx: 53, sy: 1749, sw: 140, sh: 24, dx: 0, dy: 72, dw: 140, dh: 24 },
      { sx: 53, sy: 1634, sw: 140, sh: 24, dx: 0, dy: 96, dw: 140, dh: 24 },
      { sx: 53, sy: 1749, sw: 140, sh: 20, dx: 0, dy: 120, dw: 140, dh: 20 },
    ],
  },
  {
    col: 3,
    label: 'Pasto (denso)',
    x: 1962,
    y: 307,
    w: 33,
    h: 140,
    compositeStrips: [
      { sx: 1962, sy: 307, sw: 33, sh: 140, dx: 0, dy: 0, dw: 35, dh: 140 },
      { sx: 1962, sy: 307, sw: 33, sh: 140, dx: 35, dy: 0, dw: 35, dh: 140, flipX: true },
      { sx: 1962, sy: 307, sw: 33, sh: 140, dx: 70, dy: 0, dw: 35, dh: 140 },
      { sx: 1962, sy: 307, sw: 33, sh: 140, dx: 105, dy: 0, dw: 35, dh: 140, flipX: true },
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
];

export const ORTHO_CATEGORY_QUICK_FILLS: Partial<Record<OrthoTileCategory, readonly OrthoTileKey[]>> = {
  pathDirt: ['pathFill_0', 'pathFill_1', 'pathFill_3', 'pathFill_4', 'pathFill_5'],
  pathCobble: ['pathFill_1', 'pathFill_0', 'pathFill_3', 'pathFill_6', 'pathFill_7'],
  pathPaving: ['pathFill_0', 'pathFill_1', 'pathFill_8', 'pathFill_11'],
  pathBlend: ['pathFill_0', 'pathFill_4', 'pathFill_6', 'pathFill_7'],
  pathBridge: ['pathFill_0', 'pathFill_4', 'pathFill_6', 'pathFill_9', 'pathFill_10'],
  pathWater: ['pathFill_2', 'pathFill_0', 'pathFill_9', 'pathFill_10'],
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
  pathEdge: [
    'Acantilado A',
    'Acantilado B',
    'Foso piedra A',
    'Foso piedra B',
    'Borde patio A',
    'Borde patio B',
    'Peldaño sur',
    'Peldaño esquina',
    'Muro terraza',
  ],
};

function shouldAlphaKeyBg(category: OrthoTileCategory, col: number): boolean {
  if (category === 'pathRail' || category === 'pathBridge') return true;
  if (category === 'pathEdge' && (col === 4 || col === 5 || col === 6 || col === 7)) return true;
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
    const baseY = ROW_TOP_Y[cat.id];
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
  category: 'pathDirt' | 'pathCobble' | 'pathPaving' | 'pathWater';
  cardMask: number;
  cornerMask: number;
  label: string;
}

const WIDE_FAMILY_META: readonly {
  family: WideOrthoFamily;
  category: 'pathDirt' | 'pathCobble' | 'pathPaving' | 'pathWater';
  label: string;
  fillCol: number;
}[] = [
  { family: 'dirt', category: 'pathDirt', label: 'Tierra amplia', fillCol: 4 },
  { family: 'cobble', category: 'pathCobble', label: 'Adoquín amplio', fillCol: 6 },
  { family: 'paving', category: 'pathPaving', label: 'Patio amplio', fillCol: 8 },
  { family: 'water', category: 'pathWater', label: 'Agua amplia', fillCol: 9 },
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
        alphaKeyBg: false,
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

const BRIDGE_COMPOSITE_BY_KEY = new Map<string, BridgeCompositeSpec>(
  BRIDGE_ORTHO_TILE_SPECS.map((spec) => [spec.key, spec])
);

const STAIRS_COMPOSITE_BY_KEY = new Map<string, BridgeCompositeSpec>(
  STAIRS_ORTHO_TILE_SPECS.map((spec) => [spec.key, spec])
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

export function isWideOrthoFamily(
  family: OrthoAutotileFamily | null | undefined
): family is WideOrthoFamily {
  return family === 'dirt' || family === 'cobble' || family === 'paving' || family === 'water';
}

export function isPlatformFamily(
  family: OrthoAutotileFamily | null | undefined
): family is 'bridge' | 'stairs' {
  return family === 'bridge' || family === 'stairs';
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

export function isBridgeFloorKey(value: string | null | undefined): boolean {
  return (
    typeof value === 'string' &&
    (value.startsWith('pathBridge_') || value.startsWith('pathStairs_'))
  );
}

export function isOrthoTileKey(value: unknown): value is OrthoTileKey {
  return (
    typeof value === 'string' &&
    (REGION_BY_KEY.has(value) ||
      WIDE_TILE_BY_KEY.has(value) ||
      BRIDGE_COMPOSITE_BY_KEY.has(value) ||
      STAIRS_COMPOSITE_BY_KEY.has(value))
  );
}

export function getOrthoTileRegion(key: OrthoTileKey): OrthoTileRegion | undefined {
  return (
    REGION_BY_KEY.get(key) ??
    WIDE_REGION_BY_KEY.get(key) ??
    BRIDGE_COMPOSITE_REGION_BY_KEY.get(key) ??
    STAIRS_COMPOSITE_REGION_BY_KEY.get(key)
  );
}

export function getOrthoTileRegionsByCategory(category: OrthoTileCategory): readonly OrthoTileRegion[] {
  return REGIONS_BY_CATEGORY.get(category) ?? [];
}

export function getOrthoFamilyFromKey(key: string | null | undefined): OrthoAutotileFamily | null {
  if (!key) return null;
  if (key.startsWith('pathDirt_')) return 'dirt';
  if (key.startsWith('pathCobble_')) return 'cobble';
  if (key.startsWith('pathPaving_')) return 'paving';
  if (key.startsWith('pathBlend_')) return 'blend';
  if (key.startsWith('pathRail_')) return 'rail';
  if (isStairsFloorKey(key)) return 'stairs';
  if (key.startsWith('pathBridge_')) return 'bridge';
  if (key.startsWith('pathWater_')) return 'water';
  return null;
}

const ROAD_AUTOTILE_FAMILIES = new Set<OrthoAutotileFamily>(['dirt', 'cobble', 'paving', 'blend']);

export function areOrthoFamiliesCompatible(
  a: OrthoAutotileFamily | null | undefined,
  b: OrthoAutotileFamily | null | undefined
): boolean {
  if (!a || !b) return false;
  if (a === b) return true;
  if (isPlatformFamily(a) && isPlatformFamily(b)) return true;
  return ROAD_AUTOTILE_FAMILIES.has(a) && ROAD_AUTOTILE_FAMILIES.has(b);
}

export function isOrthoTransparentOverlay(key: string | null | undefined): boolean {
  if (!isOrthoTileKey(key)) return false;
  if (key.startsWith('pathBridge_') || key.startsWith('pathStairs_')) return true;
  return REGION_BY_KEY.get(key)?.alphaKeyBg ?? false;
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

const BASE_PORTS_BY_CATEGORY: Record<
  'pathDirt' | 'pathCobble' | 'pathPaving' | 'pathBlend' | 'pathRail' | 'pathWater' | 'pathBridge' | 'pathEdge',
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
    ORTHO_DIR_N | ORTHO_DIR_E | ORTHO_DIR_S | ORTHO_DIR_W,
    ORTHO_DIR_E | ORTHO_DIR_S,
    ORTHO_DIR_S | ORTHO_DIR_W,
    ORTHO_DIR_N | ORTHO_DIR_W,
    ORTHO_DIR_E | ORTHO_DIR_S | ORTHO_DIR_W,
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
    ORTHO_DIR_E,
    ORTHO_DIR_N,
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
    0,
    0,
    0,
    0,
    0,
    0,
    ORTHO_DIR_N | ORTHO_DIR_S,
    ORTHO_DIR_E | ORTHO_DIR_S,
    0,
  ],
};

export function getOrthoTilePorts(key: string | null | undefined, rotation = 0): number {
  if (!isOrthoTileKey(key)) return 0;
  const wide = WIDE_TILE_BY_KEY.get(key);
  if (wide) {
    return rotateOrthoMask(wide.cardMask, rotation);
  }
  const bridgeComp = BRIDGE_COMPOSITE_BY_KEY.get(key) ?? STAIRS_COMPOSITE_BY_KEY.get(key);
  if (bridgeComp) {
    return rotateOrthoMask(bridgeComp.cardMask, rotation);
  }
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

function isPavedBaseFloorKey(key: string): boolean {
  return (
    key.startsWith('cobble_') ||
    key.startsWith('fortress_') ||
    key.startsWith('wood_') ||
    key.startsWith('arrow_') ||
    key.startsWith('grate_')
  );
}

function isWaterSurfaceKey(key: string | null | undefined): boolean {
  if (!key) return false;
  return SOLID_WATER_FILL_KEYS.has(key) || key.startsWith('pathWater_') || key.startsWith('water_');
}

/**
 * Returns true when a non-autotile walkable surface (bridge, paved plaza, solid road fill,
 * or matching water tile) can accept an open connection from `family` along `dirFromNeighborToCell`.
 * Never connects onto grass (`pathFill_0..3`, `grass_*`) or `debris_*` unless bridging across a void gap.
 */
export function isWalkableSurfaceConnectableForFamily(
  family: OrthoAutotileFamily,
  neighborKey: string | null | undefined,
  neighborRotation = 0,
  dirFromNeighborToCell = 0
): boolean {
  if (!neighborKey) return false;
  if (neighborKey.startsWith('pathBridge_') || neighborKey.startsWith('pathStairs_')) {
    if (isPlatformFamily(family)) return true;
    if (!ROAD_AUTOTILE_FAMILIES.has(family) && family !== 'rail') return false;
    const bridgePorts = getOrthoTilePorts(neighborKey, neighborRotation);
    return dirFromNeighborToCell === 0 || (bridgePorts & dirFromNeighborToCell) !== 0;
  }
  if (ROAD_AUTOTILE_FAMILIES.has(family) || isPlatformFamily(family) || family === 'rail') {
    if (family === 'rail' && !neighborKey.startsWith('pathBridge_') && !neighborKey.startsWith('pathStairs_')) return false;
    return SOLID_ROAD_FILL_KEYS.has(neighborKey) || isPavedBaseFloorKey(neighborKey);
  }
  if (family === 'water') {
    return SOLID_WATER_FILL_KEYS.has(neighborKey) || neighborKey.startsWith('water_');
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
  if (roll < 4) return 'pathFill_0';
  if (roll < 7) return 'pathFill_1';
  if (roll < 9) return 'pathFill_2';
  return 'pathFill_3';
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
        // Isolated node (mask 0): clean horizontal dirt hub
        return { key: 'pathDirt_8', rotation: 0, mask };
    }
  }

  if (family === 'cobble') {
    const hKey: OrthoTileKey = alt === 0 ? 'pathCobble_9' : 'pathCobble_0';
    const vKey: OrthoTileKey = alt === 0 ? 'pathCobble_10' : alt === 1 ? 'pathCobble_11' : 'pathCobble_1';
    switch (mask) {
      case ORTHO_DIR_E | ORTHO_DIR_W:
      case ORTHO_DIR_E:
      case ORTHO_DIR_W:
        return { key: hKey, rotation: 0, mask };
      case ORTHO_DIR_N | ORTHO_DIR_S:
      case ORTHO_DIR_N:
      case ORTHO_DIR_S:
        return { key: vKey, rotation: 0, mask };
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
      case ORTHO_DIR_E | ORTHO_DIR_W:
      case ORTHO_DIR_E:
      case ORTHO_DIR_W:
        return { key: 'pathPaving_0', rotation: 0, mask };
      case ORTHO_DIR_N | ORTHO_DIR_S:
      case ORTHO_DIR_N:
      case ORTHO_DIR_S:
        return { key: 'pathPaving_1', rotation: 0, mask };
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
    const crossKey: OrthoTileKey = (hashCoord(gx, gy, 911) & 1) === 0 ? 'pathBlend_1' : 'pathBlend_8';
    switch (mask) {
      case ORTHO_DIR_E | ORTHO_DIR_W:
      case ORTHO_DIR_E:
      case ORTHO_DIR_W:
        return { key: 'pathBlend_0', rotation: 0, mask };
      case ORTHO_DIR_N | ORTHO_DIR_S:
      case ORTHO_DIR_N:
      case ORTHO_DIR_S:
        return { key: 'pathBlend_7', rotation: 0, mask };
      case ORTHO_DIR_E | ORTHO_DIR_S:
        return { key: 'pathBlend_2', rotation: 0, mask };
      case ORTHO_DIR_S | ORTHO_DIR_W:
        return { key: 'pathBlend_3', rotation: 0, mask };
      case ORTHO_DIR_N | ORTHO_DIR_W:
        return { key: 'pathBlend_4', rotation: 0, mask };
      case ORTHO_DIR_N | ORTHO_DIR_E:
        return { key: 'pathBlend_4', rotation: 1, mask };
      case ORTHO_DIR_N | ORTHO_DIR_E | ORTHO_DIR_W:
        return { key: 'pathBlend_5', rotation: 2, mask };
      case ORTHO_DIR_E | ORTHO_DIR_S | ORTHO_DIR_W:
        return { key: alt === 0 ? 'pathBlend_6' : 'pathBlend_5', rotation: 0, mask };
      case ORTHO_DIR_N | ORTHO_DIR_E | ORTHO_DIR_S:
        return { key: 'pathBlend_5', rotation: 3, mask };
      case ORTHO_DIR_N | ORTHO_DIR_S | ORTHO_DIR_W:
        return { key: 'pathBlend_5', rotation: 1, mask };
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
      case ORTHO_DIR_E:
        return { key: 'pathRail_9', rotation: 0, mask };
      case ORTHO_DIR_W:
        return { key: 'pathRail_9', rotation: 2, mask };
      case ORTHO_DIR_N:
        return { key: 'pathRail_10', rotation: 0, mask };
      case ORTHO_DIR_S:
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

  // Water channels & moats
  const hKey: OrthoTileKey = alt === 0 ? 'pathWater_9' : 'pathWater_0';
  const vKey: OrthoTileKey = alt === 0 ? 'pathWater_10' : alt === 1 ? 'pathWater_11' : 'pathWater_1';
  const crossKey: OrthoTileKey = (hashCoord(gx, gy, 997) & 1) === 0 ? 'pathWater_7' : 'pathWater_8';
  switch (mask) {
    case ORTHO_DIR_E | ORTHO_DIR_W:
    case ORTHO_DIR_E:
    case ORTHO_DIR_W:
      return { key: hKey, rotation: 0, mask };
    case ORTHO_DIR_N | ORTHO_DIR_S:
    case ORTHO_DIR_N:
    case ORTHO_DIR_S:
      return { key: vKey, rotation: 0, mask };
    case ORTHO_DIR_E | ORTHO_DIR_S:
      return { key: 'pathWater_2', rotation: 0, mask };
    case ORTHO_DIR_S | ORTHO_DIR_W:
      return { key: 'pathWater_3', rotation: 0, mask };
    case ORTHO_DIR_N | ORTHO_DIR_W:
      return { key: 'pathWater_4', rotation: 0, mask };
    case ORTHO_DIR_N | ORTHO_DIR_E:
      return { key: 'pathWater_4', rotation: 1, mask };
    case ORTHO_DIR_N | ORTHO_DIR_E | ORTHO_DIR_W:
      return { key: 'pathWater_5', rotation: 0, mask };
    case ORTHO_DIR_E | ORTHO_DIR_S | ORTHO_DIR_W:
      return { key: 'pathWater_6', rotation: 0, mask };
    case ORTHO_DIR_N | ORTHO_DIR_E | ORTHO_DIR_S:
      return { key: 'pathWater_6', rotation: 3, mask };
    case ORTHO_DIR_N | ORTHO_DIR_S | ORTHO_DIR_W:
      return { key: 'pathWater_6', rotation: 1, mask };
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
  if (cornerMask > 0 && isWideOrthoFamily(family)) {
    const category =
      family === 'dirt'
        ? 'pathDirt'
        : family === 'cobble'
          ? 'pathCobble'
          : family === 'paving'
            ? 'pathPaving'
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
  isBlockedCell?: (x: number, y: number) => boolean;
  preferredKey?: string | null;
  preferredRotation?: 0 | 1 | 2 | 3;
  /** When true, (gx, gy) keeps preferredKey + preferredRotation and neighbors adapt to its ports. */
  forceExactPiece?: boolean;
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

function resolveIsolatedOrExisting(
  family: OrthoAutotileFamily,
  gx: number,
  gy: number,
  preferredKey?: string | null,
  preferredRotation?: 0 | 1 | 2 | 3
): ResolvedOrthoTile {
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
  ny: number
): boolean {
  const height = floorTiles.length;
  const width = floorTiles[0]?.length ?? 0;
  if (nx < 0 || ny < 0 || nx >= width || ny >= height) return false;
  if (isBlockedCell?.(nx, ny)) return false;

  const nKey = floorTiles[ny]?.[nx];
  const nFamily = getOrthoFamilyFromKey(nKey);
  if (isPlatformFamily(nFamily)) return true;
  if (nFamily && (ROAD_AUTOTILE_FAMILIES.has(nFamily) || nFamily === 'rail')) return true;
  if (isWalkableSurfaceConnectableForFamily('bridge', nKey, floorRotations?.[ny]?.[nx] ?? 0, 0)) {
    return true;
  }

  // A bridge/stair over void automatically connects onto any active walkable non-water land shoreline
  const srcIsVoid = Boolean(voidMask?.[cy]?.[cx]);
  const nIsVoid = Boolean(voidMask?.[ny]?.[nx]);
  if (srcIsVoid && !nIsVoid) {
    return !isWaterSurfaceKey(nKey);
  }
  return false;
}

function doesBridgeDiagonalMerge(
  floorTiles: readonly (readonly (string | null)[])[],
  floorRotations: readonly (readonly number[])[] | undefined,
  voidMask: readonly (readonly boolean[])[] | undefined,
  isBlockedCell: ((x: number, y: number) => boolean) | undefined,
  cx: number,
  cy: number,
  dx: -1 | 1,
  dy: -1 | 1
): boolean {
  const tx = cx + dx;
  const ty = cy + dy;
  const height = floorTiles.length;
  const width = floorTiles[0]?.length ?? 0;
  if (tx < 0 || ty < 0 || tx >= width || ty >= height) return false;
  if (isBlockedCell?.(tx, ty)) return false;

  const dKey = floorTiles[ty]?.[tx];
  const dFamily = getOrthoFamilyFromKey(dKey);
  if (isPlatformFamily(dFamily)) return true;
  if (dFamily && ROAD_AUTOTILE_FAMILIES.has(dFamily)) return true;
  if (isWalkableSurfaceConnectableForFamily('bridge', dKey, floorRotations?.[ty]?.[tx] ?? 0, 0)) {
    return true;
  }

  const srcIsVoid = Boolean(voidMask?.[cy]?.[cx]);
  const tIsVoid = Boolean(voidMask?.[ty]?.[tx]);
  if (srcIsVoid && !tIsVoid) {
    return !isWaterSurfaceKey(dKey);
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
  cellFamily: 'bridge' | 'stairs' = 'bridge'
): ResolvedOrthoTile {
  if (
    preferredKey &&
    isOrthoStraightKey(preferredKey) &&
    getOrthoFamilyFromKey(preferredKey) === cellFamily &&
    !BRIDGE_COMPOSITE_BY_KEY.has(resolved.key) &&
    !STAIRS_COMPOSITE_BY_KEY.has(resolved.key) &&
    resolved.mask !== 0
  ) {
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
  if (gx < 0 || gy < 0 || gx >= width || gy >= height) return [];
  if (voidMask?.[gy]?.[gx] && !isPlatformFamily(family)) return [];

  const isBlockedCell = options?.isBlockedCell;
  const floorRotations = options?.floorRotations;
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
      if (x === gx && y === gy) return isPlatformFamily(family);
      return isBridgeFloorKey(floorTiles[y]?.[x]);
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
    if (!isValidActive(nx, ny)) return false;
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

    if (isPlatformFamily(srcFamily)) {
      return doesBridgeNeighborConnect(workingTiles, workingRotations, voidMask, isBlockedCell, cx, cy, nx, ny);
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
      return doesBridgeDiagonalMerge(workingTiles, workingRotations, voidMask, isBlockedCell, cx, cy, dx, dy);
    }
    if (!isWideOrthoFamily(srcFamily)) return false;
    const tx = cx + dx;
    const ty = cy + dy;
    if (!isValidActive(tx, ty)) return false;

    const reqPortX = dx > 0 ? ORTHO_DIR_W : ORTHO_DIR_E;
    const reqPortY = dy > 0 ? ORTHO_DIR_N : ORTHO_DIR_S;
    if (tx === gx && ty === gy && forcedCenterKey) {
      return (forcedCenterPorts & (reqPortX | reqPortY)) === (reqPortX | reqPortY);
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
    const cardMask = computeOrthoMask({
      north: doesNeighborConnect(cellFamily, cx, cy, cx, cy - 1, ORTHO_DIR_N),
      east: doesNeighborConnect(cellFamily, cx, cy, cx + 1, cy, ORTHO_DIR_E),
      south: doesNeighborConnect(cellFamily, cx, cy, cx, cy + 1, ORTHO_DIR_S),
      west: doesNeighborConnect(cellFamily, cx, cy, cx - 1, cy, ORTHO_DIR_W),
    });
    if (cardMask === 0) {
      if (!preserveIsolatedStraight || isOrthoStraightKey(preferredKey)) {
        return resolveIsolatedOrExisting(cellFamily, cx, cy, preferredKey, preferredRotation);
      }
      return resolveOrthoAutotile(cellFamily, 0, cx, cy);
    }
    const cornerMask = computeOrthoCornerMask(cardMask, {
      northEast:
        (cardMask & (ORTHO_DIR_N | ORTHO_DIR_E)) === (ORTHO_DIR_N | ORTHO_DIR_E) &&
        doesDiagonalMerge(cellFamily, cx, cy, 1, -1),
      southEast:
        (cardMask & (ORTHO_DIR_S | ORTHO_DIR_E)) === (ORTHO_DIR_S | ORTHO_DIR_E) &&
        doesDiagonalMerge(cellFamily, cx, cy, 1, 1),
      southWest:
        (cardMask & (ORTHO_DIR_S | ORTHO_DIR_W)) === (ORTHO_DIR_S | ORTHO_DIR_W) &&
        doesDiagonalMerge(cellFamily, cx, cy, -1, 1),
      northWest:
        (cardMask & (ORTHO_DIR_N | ORTHO_DIR_W)) === (ORTHO_DIR_N | ORTHO_DIR_W) &&
        doesDiagonalMerge(cellFamily, cx, cy, -1, -1),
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
  const treatCenterAsCleared = Boolean(options?.treatCenterAsCleared);

  const getCellKey = (x: number, y: number): string | null => {
    if (treatCenterAsCleared && x === gx && y === gy) return null;
    return floorTiles[y]?.[x] ?? null;
  };

  const isValidActive = (x: number, y: number): boolean => {
    if (x < 0 || y < 0 || x >= width || y >= height) return false;
    if (isBlockedCell?.(x, y)) return false;
    if (voidMask?.[y]?.[x]) {
      return isBridgeFloorKey(getCellKey(x, y));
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
        ny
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
        dy
      );
    }
    if (!isWideOrthoFamily(srcFamily)) return false;
    const tx = cx + dx;
    const ty = cy + dy;
    if (!isValidActive(tx, ty)) return false;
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
    const mask = computeOrthoMask({
      north: doesNeighborConnect(cellFamily, cx, cy, cx, cy - 1, ORTHO_DIR_N),
      east: doesNeighborConnect(cellFamily, cx, cy, cx + 1, cy, ORTHO_DIR_E),
      south: doesNeighborConnect(cellFamily, cx, cy, cx, cy + 1, ORTHO_DIR_S),
      west: doesNeighborConnect(cellFamily, cx, cy, cx - 1, cy, ORTHO_DIR_W),
    });
    const existingKey = getCellKey(cx, cy);
    const existingRot = normalizeTileRotation(floorRotations?.[cy]?.[cx]);
    if (mask === 0 && isOrthoStraightKey(existingKey)) {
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

  const workingTiles = floorTiles.map((row) => [...row]);
  const workingRotations = Array.from({ length: height }, (_, y) =>
    Array.from({ length: width }, (_, x) => normalizeTileRotation(rawRotations?.[y]?.[x]))
  );

  const isValidActive = (x: number, y: number): boolean => {
    if (x < 0 || y < 0 || x >= width || y >= height) return false;
    if (isBlockedCell?.(x, y)) return false;
    if (voidMask?.[y]?.[x]) {
      return isBridgeFloorKey(workingTiles[y]?.[x]);
    }
    return true;
  };

  const getCellFamily = (x: number, y: number): OrthoAutotileFamily | null => {
    if (!isValidActive(x, y)) return null;
    return getOrthoFamilyFromKey(workingTiles[y]?.[x]);
  };

  const doesNeighborConnect = (
    srcFamily: OrthoAutotileFamily,
    cx: number,
    cy: number,
    nx: number,
    ny: number,
    dirFromSrcToNeighbor: number
  ): boolean => {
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
        ny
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
        dy
      );
    }
    if (!isWideOrthoFamily(srcFamily)) return false;
    const tx = cx + dx;
    const ty = cy + dy;
    if (!isValidActive(tx, ty)) return false;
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

        const mask = computeOrthoMask({
          north: doesNeighborConnect(cellFamily, x, y, x, y - 1, ORTHO_DIR_N),
          east: doesNeighborConnect(cellFamily, x, y, x + 1, y, ORTHO_DIR_E),
          south: doesNeighborConnect(cellFamily, x, y, x, y + 1, ORTHO_DIR_S),
          west: doesNeighborConnect(cellFamily, x, y, x - 1, y, ORTHO_DIR_W),
        });
        const existingKey = workingTiles[y]?.[x];
        const existingRot = normalizeTileRotation(workingRotations[y]?.[x]);
        if (mask === 0 && isOrthoStraightKey(existingKey)) {
          const isolated = resolveIsolatedOrExisting(cellFamily, x, y, existingKey, existingRot);
          workingTiles[y][x] = isolated.key;
          workingRotations[y][x] = isolated.rotation;
          updates.push({ gx: x, gy: y, key: isolated.key, rotation: isolated.rotation });
        } else {
          const cornerMask = computeOrthoCornerMask(mask, {
            northEast:
              (mask & (ORTHO_DIR_N | ORTHO_DIR_E)) === (ORTHO_DIR_N | ORTHO_DIR_E) &&
              doesDiagonalMerge(cellFamily, x, y, 1, -1),
            southEast:
              (mask & (ORTHO_DIR_S | ORTHO_DIR_E)) === (ORTHO_DIR_S | ORTHO_DIR_E) &&
              doesDiagonalMerge(cellFamily, x, y, 1, 1),
            southWest:
              (mask & (ORTHO_DIR_S | ORTHO_DIR_W)) === (ORTHO_DIR_S | ORTHO_DIR_W) &&
              doesDiagonalMerge(cellFamily, x, y, -1, 1),
            northWest:
              (mask & (ORTHO_DIR_N | ORTHO_DIR_W)) === (ORTHO_DIR_N | ORTHO_DIR_W) &&
              doesDiagonalMerge(cellFamily, x, y, -1, -1),
          });
          const resolved = resolveOrthoBlobAutotile(cellFamily, mask, cornerMask, x, y);
          const finalResolved = isPlatformFamily(cellFamily)
            ? resolvePreferredStraightBridgeVariant(resolved, existingKey, existingRot, cellFamily)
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
 * Exact pixel-measured offsets (in 140x140 inner cell space) that bring curved rails
 * (`pathRail_2..4`) onto the exact center (69.5, 69.5) shared by `pathRail_0` and `pathRail_1`.
 */
const RAIL_CORNER_ALIGNMENT_OFFSET: Partial<Record<OrthoTileKey, { dx: number; dy: number }>> = {
  pathRail_2: { dx: 17, dy: 23 },
  pathRail_3: { dx: -19, dy: 23 },
  pathRail_4: { dx: -15, dy: -23 },
};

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
      const sx = Math.round(region.x * scaleX);
      const sy = Math.round(region.y * scaleY);
      const sw = Math.max(1, Math.round(region.w * scaleX));
      const sh = Math.max(1, Math.round(region.h * scaleY));
      const cleanSrc = makeCanvas(sw, sh, true);
      cleanSrc.ctx.imageSmoothingEnabled = false;
      cleanSrc.ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
      const stripMode =
        region.category === 'pathRail' || region.category === 'pathBridge' ? 'global' : 'flood';
      stripSheetBackground(cleanSrc.ctx, sw, sh, stripMode);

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
      const sx = Math.round(region.x * scaleX);
      const sy = Math.round(region.y * scaleY);
      const sw = Math.max(1, Math.round(region.w * scaleX));
      const sh = Math.max(1, Math.round(region.h * scaleY));
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'medium';
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, TILE_SIZE, TILE_SIZE);
    }
    spriteCache.set(region.key, canvas);
  }

  // Build C0-seamless interior 48x48 fill patches & 4-quadrant wide merged sprites
  // strictly from real baked tiles and real interior rectangles in this sheet.
  const HALF = TILE_SIZE / 2;
  const interiorFills = new Map<WideOrthoFamily, HTMLCanvasElement>();
  const rotatedCurveNE = new Map<WideOrthoFamily, HTMLCanvasElement>();

  for (const meta of WIDE_FAMILY_META) {
    const fillRegion = REGION_BY_KEY.get(`pathFill_${meta.fillCol}`);
    if (fillRegion) {
      const { canvas: fCanvas, ctx: fCtx } = makeCanvas(TILE_SIZE, TILE_SIZE);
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
    const vert = spriteCache.get(`${spec.category}_1` as OrthoTileKey);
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

  // Shared 4-quadrant composite builder for railed platforms (wooden bridges & stone stairs)
  // strictly from real baked pixels in this sheet: clean straight balustrades, rounded outer corners,
  // clean concave inner elbows, and seamless interior decks for 2x2, 3x3, and 4+ block wide platforms.
  const bakeRailedPlatformComposites = (
    specs: readonly BridgeCompositeSpec[],
    horiz: HTMLCanvasElement,
    vert: HTMLCanvasElement,
    deck: HTMLCanvasElement,
    opts?: { railThick?: number; outerCornerRadius?: number }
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
      ctx.imageSmoothingEnabled = false;
      const hasN = (spec.cardMask & ORTHO_DIR_N) !== 0;
      const hasE = (spec.cardMask & ORTHO_DIR_E) !== 0;
      const hasS = (spec.cardMask & ORTHO_DIR_S) !== 0;
      const hasW = (spec.cardMask & ORTHO_DIR_W) !== 0;
      const hasNE = (spec.cornerMask & ORTHO_CORNER_NE) !== 0;
      const hasSE = (spec.cornerMask & ORTHO_CORNER_SE) !== 0;
      const hasSW = (spec.cornerMask & ORTHO_CORNER_SW) !== 0;
      const hasNW = (spec.cornerMask & ORTHO_CORNER_NW) !== 0;

      // TL quadrant [0..HALF, 0..HALF]
      if (hasN && hasW && hasNW) {
        ctx.drawImage(deck, 0, 0, HALF, HALF, 0, 0, HALF, HALF);
      } else if (hasN && !hasW) {
        ctx.drawImage(cleanVStrip, vLeft, 0, railVLeft - vLeft, HALF, vLeft, 0, railVLeft - vLeft, HALF);
        ctx.drawImage(deck, railVLeft, 0, HALF - railVLeft, HALF, railVLeft, 0, HALF - railVLeft, HALF);
      } else if (!hasN && hasW) {
        ctx.drawImage(cleanHStrip, 0, hTop, HALF, railHTop - hTop, 0, hTop, HALF, railHTop - hTop);
        ctx.drawImage(deck, 0, railHTop, HALF, HALF - railHTop, 0, railHTop, HALF, HALF - railHTop);
      } else if (!hasN && !hasW) {
        ctx.drawImage(deck, railVLeft, railHTop, HALF - railVLeft, HALF - railHTop, railVLeft, railHTop, HALF - railVLeft, HALF - railHTop);
        ctx.drawImage(cleanHStrip, vLeft, hTop, HALF - vLeft, railHTop - hTop, vLeft, hTop, HALF - vLeft, railHTop - hTop);
        ctx.drawImage(cleanVStrip, vLeft, railHTop, railVLeft - vLeft, HALF - railHTop, vLeft, railHTop, railVLeft - vLeft, HALF - railHTop);
      } else {
        // Concave inner elbow (hasN && hasW && !hasNW): seamless L-balustrade miter
        ctx.drawImage(deck, 0, 0, HALF, HALF, 0, 0, HALF, HALF);
        ctx.clearRect(0, 0, vLeft, hTop);
        ctx.drawImage(cleanHStrip, 0, hTop, vLeft + 1, railHTop - hTop, 0, hTop, vLeft + 1, railHTop - hTop);
        ctx.drawImage(cleanVStrip, vLeft, 0, railVLeft - vLeft, hTop + 1, vLeft, 0, railVLeft - vLeft, hTop + 1);
        ctx.drawImage(cleanHStrip, vLeft + 1, hTop + 1, railVLeft - vLeft - 1, railHTop - hTop - 1, vLeft + 1, hTop + 1, railVLeft - vLeft - 1, railHTop - hTop - 1);
      }

      // TR quadrant [HALF..TILE_SIZE, 0..HALF]
      if (hasN && hasE && hasNE) {
        ctx.drawImage(deck, HALF, 0, HALF, HALF, HALF, 0, HALF, HALF);
      } else if (hasN && !hasE) {
        ctx.drawImage(deck, HALF, 0, railVRight - HALF, HALF, HALF, 0, railVRight - HALF, HALF);
        ctx.drawImage(cleanVStrip, railVRight, 0, vRight - railVRight, HALF, railVRight, 0, vRight - railVRight, HALF);
      } else if (!hasN && hasE) {
        ctx.drawImage(cleanHStrip, HALF, hTop, HALF, railHTop - hTop, HALF, hTop, HALF, railHTop - hTop);
        ctx.drawImage(deck, HALF, railHTop, HALF, HALF - railHTop, HALF, railHTop, HALF, HALF - railHTop);
      } else if (!hasN && !hasE) {
        ctx.drawImage(deck, HALF, railHTop, railVRight - HALF, HALF - railHTop, HALF, railHTop, railVRight - HALF, HALF - railHTop);
        ctx.drawImage(cleanHStrip, HALF, hTop, vRight - HALF, railHTop - hTop, HALF, hTop, vRight - HALF, railHTop - hTop);
        ctx.drawImage(cleanVStrip, railVRight, railHTop, vRight - railVRight, HALF - railHTop, railVRight, railHTop, vRight - railVRight, HALF - railHTop);
      } else {
        ctx.drawImage(deck, HALF, 0, HALF, HALF, HALF, 0, HALF, HALF);
        ctx.clearRect(vRight, 0, TILE_SIZE - vRight, hTop);
        ctx.drawImage(cleanHStrip, vRight - 1, hTop, TILE_SIZE - (vRight - 1), railHTop - hTop, vRight - 1, hTop, TILE_SIZE - (vRight - 1), railHTop - hTop);
        ctx.drawImage(cleanVStrip, railVRight, 0, vRight - railVRight, hTop + 1, railVRight, 0, vRight - railVRight, hTop + 1);
        ctx.drawImage(cleanHStrip, railVRight, hTop + 1, vRight - railVRight - 1, railHTop - hTop - 1, railVRight, hTop + 1, vRight - railVRight - 1, railHTop - hTop - 1);
      }

      // BR quadrant [HALF..TILE_SIZE, HALF..TILE_SIZE]
      if (hasS && hasE && hasSE) {
        ctx.drawImage(deck, HALF, HALF, HALF, HALF, HALF, HALF, HALF, HALF);
      } else if (hasS && !hasE) {
        ctx.drawImage(deck, HALF, HALF, railVRight - HALF, HALF, HALF, HALF, railVRight - HALF, HALF);
        ctx.drawImage(cleanVStrip, railVRight, HALF, vRight - railVRight, HALF, railVRight, HALF, vRight - railVRight, HALF);
      } else if (!hasS && hasE) {
        ctx.drawImage(deck, HALF, HALF, HALF, railHBot - HALF, HALF, HALF, HALF, railHBot - HALF);
        ctx.drawImage(cleanHStrip, HALF, railHBot, HALF, hBot - railHBot, HALF, railHBot, HALF, hBot - railHBot);
      } else if (!hasS && !hasE) {
        ctx.drawImage(deck, HALF, HALF, railVRight - HALF, railHBot - HALF, HALF, HALF, railVRight - HALF, railHBot - HALF);
        ctx.drawImage(cleanHStrip, HALF, railHBot, vRight - HALF, hBot - railHBot, HALF, railHBot, vRight - HALF, hBot - railHBot);
        ctx.drawImage(cleanVStrip, railVRight, HALF, vRight - railVRight, railHBot - HALF, railVRight, HALF, vRight - railVRight, railHBot - HALF);
      } else {
        ctx.drawImage(deck, HALF, HALF, HALF, HALF, HALF, HALF, HALF, HALF);
        ctx.clearRect(vRight, hBot, TILE_SIZE - vRight, TILE_SIZE - hBot);
        ctx.drawImage(cleanHStrip, vRight - 1, railHBot, TILE_SIZE - (vRight - 1), hBot - railHBot, vRight - 1, railHBot, TILE_SIZE - (vRight - 1), hBot - railHBot);
        ctx.drawImage(cleanVStrip, railVRight, hBot - 1, vRight - railVRight, TILE_SIZE - (hBot - 1), railVRight, hBot - 1, vRight - railVRight, TILE_SIZE - (hBot - 1));
        ctx.drawImage(cleanHStrip, railVRight, railHBot, vRight - railVRight - 1, hBot - railHBot - 1, railVRight, railHBot, vRight - railVRight - 1, hBot - railHBot - 1);
      }

      // BL quadrant [0..HALF, HALF..TILE_SIZE]
      if (hasS && hasW && hasSW) {
        ctx.drawImage(deck, 0, HALF, HALF, HALF, 0, HALF, HALF, HALF);
      } else if (hasS && !hasW) {
        ctx.drawImage(cleanVStrip, vLeft, HALF, railVLeft - vLeft, HALF, vLeft, HALF, railVLeft - vLeft, HALF);
        ctx.drawImage(deck, railVLeft, HALF, HALF - railVLeft, HALF, railVLeft, HALF, HALF - railVLeft, HALF);
      } else if (!hasS && hasW) {
        ctx.drawImage(deck, 0, HALF, HALF, railHBot - HALF, 0, HALF, HALF, railHBot - HALF);
        ctx.drawImage(cleanHStrip, 0, railHBot, HALF, hBot - railHBot, 0, railHBot, HALF, hBot - railHBot);
      } else if (!hasS && !hasW) {
        ctx.drawImage(deck, railVLeft, HALF, HALF - railVLeft, railHBot - HALF, railVLeft, HALF, HALF - railVLeft, railHBot - HALF);
        ctx.drawImage(cleanHStrip, vLeft, railHBot, HALF - vLeft, hBot - railHBot, vLeft, railHBot, HALF - vLeft, hBot - railHBot);
        ctx.drawImage(cleanVStrip, vLeft, HALF, railVLeft - vLeft, railHBot - HALF, vLeft, HALF, railVLeft - vLeft, railHBot - HALF);
      } else {
        ctx.drawImage(deck, 0, HALF, HALF, HALF, 0, HALF, HALF, HALF);
        ctx.clearRect(0, hBot, vLeft, TILE_SIZE - hBot);
        ctx.drawImage(cleanHStrip, 0, railHBot, vLeft + 1, hBot - railHBot, 0, railHBot, vLeft + 1, hBot - railHBot);
        ctx.drawImage(cleanVStrip, vLeft, hBot - 1, railVLeft - vLeft, TILE_SIZE - (hBot - 1), vLeft, hBot - 1, railVLeft - vLeft, TILE_SIZE - (hBot - 1));
        ctx.drawImage(cleanHStrip, vLeft + 1, railHBot, railVLeft - vLeft - 1, hBot - railHBot - 1, vLeft + 1, railHBot, railVLeft - vLeft - 1, hBot - railHBot - 1);
      }

      // Apply smooth pixel-art rounded outer corners on every convex outer corner
      if ((!hasN && !hasW) || (!hasN && !hasE) || (!hasS && !hasE) || (!hasS && !hasW)) {
        const outImg = ctx.getImageData(0, 0, TILE_SIZE, TILE_SIZE);
        if (!hasN && !hasW) applyRoundedOuterCorner(outImg, vLeft, hTop, false, false, outerRadius);
        if (!hasN && !hasE) applyRoundedOuterCorner(outImg, vRight, hTop, true, false, outerRadius);
        if (!hasS && !hasE) applyRoundedOuterCorner(outImg, vRight, hBot, true, true, outerRadius);
        if (!hasS && !hasW) applyRoundedOuterCorner(outImg, vLeft, hBot, false, true, outerRadius);
        ctx.putImageData(outImg, 0, 0);
      }

      spriteCache.set(spec.key, canvas);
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
    });
  }

  // Bake stone stair composites (H/V straights, rounded corners, T-junctions, 4-way crosses,
  // and 4+ block wide terraces) strictly from real `pathBridge_8` & `pathBridge_9`.
  const stairsVert = spriteCache.get('pathBridge_8');
  const stairsClean = spriteCache.get('pathBridge_9');
  if (stairsVert) {
    // Normalize vertical stone stairs balustrades (top/mid width matches cleanly without bottom flare)
    const { canvas: stairsVertUniform, ctx: svCtx } = makeCanvas(TILE_SIZE, TILE_SIZE, true);
    svCtx.imageSmoothingEnabled = false;
    svCtx.drawImage(stairsVert, 0, 4, TILE_SIZE, 22, 0, 0, TILE_SIZE, HALF);
    svCtx.drawImage(stairsVert, 0, 4, TILE_SIZE, 22, 0, HALF, TILE_SIZE, HALF);

    const { canvas: stairsHoriz, ctx: shCtx } = makeCanvas(TILE_SIZE, TILE_SIZE, true);
    shCtx.imageSmoothingEnabled = false;
    shCtx.translate(HALF, HALF);
    shCtx.rotate(Math.PI / 2);
    shCtx.drawImage(stairsVertUniform, -HALF, -HALF, TILE_SIZE, TILE_SIZE);

    // Seamless full-bleed stone tread deck from pure inner stone of pathBridge_9 (zero vertical or horizontal seams)
    const { canvas: stairsDeck, ctx: sdCtx } = makeCanvas(TILE_SIZE, TILE_SIZE);
    sdCtx.imageSmoothingEnabled = false;
    const srcTreads = stairsClean ?? stairsVert;
    const treadStripX = 16;
    const treadStripW = 16;
    for (const dy of [0, HALF]) {
      sdCtx.drawImage(srcTreads, treadStripX, 10, treadStripW, 24, 0, dy, 16, HALF);
      sdCtx.save();
      sdCtx.translate(32, dy);
      sdCtx.scale(-1, 1);
      sdCtx.drawImage(srcTreads, treadStripX, 10, treadStripW, 24, 0, 0, 16, HALF);
      sdCtx.restore();
      sdCtx.drawImage(srcTreads, treadStripX, 10, treadStripW, 24, 32, dy, 16, HALF);
    }

    bakeRailedPlatformComposites(STAIRS_ORTHO_TILE_SPECS, stairsHoriz, stairsVertUniform, stairsDeck, {
      railThick: 6,
      outerCornerRadius: 6,
    });
  }

  dataUrlCache.clear();
  atlasVersion += 1;
  for (const listener of versionListeners) {
    listener();
  }
}

export function ensureOrthoTilesetLoaded(): void {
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

export function getOrthoTileSprite(key: OrthoTileKey): HTMLCanvasElement | null {
  ensureOrthoTilesetLoaded();
  return spriteCache.get(key) ?? null;
}

export function getOrthoTileDataUrl(key: OrthoTileKey): string | null {
  ensureOrthoTilesetLoaded();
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

export function drawOrthoTileSprite2D(
  ctx: CanvasRenderingContext2D,
  key: OrthoTileKey,
  pxX: number,
  pyY: number,
  rotation = 0,
  size = TILE_SIZE
): boolean {
  const sprite = getOrthoTileSprite(key);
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
