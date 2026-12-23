import { TILE_SIZE } from '../game/types';

export const ORTHO_TILESET_ASSET_PATH = 'assets/aistudio/1798037623314_c490dd8b.jpg';
export const ORTHO_TILESET_SHEET_WIDTH = 2048;
export const ORTHO_TILESET_SHEET_HEIGHT = 2048;
export const ORTHO_TILESET_VERSION = '10.26.0';

// 4-way orthogonal neighbor bitmask flags (strictly horizontal & vertical, zero diagonals)
export const ORTHO_DIR_N = 1;
export const ORTHO_DIR_E = 2;
export const ORTHO_DIR_S = 4;
export const ORTHO_DIR_W = 8;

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

export type OrthoAutotileFamily = 'dirt' | 'cobble' | 'paving' | 'blend' | 'water';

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
  { id: 'pathRail', label: 'Vías férreas', row: 4, count: 11, family: null },
  { id: 'pathBridge', label: 'Puentes / Esc.', row: 5, count: 11, family: null },
  { id: 'pathWater', label: 'Canales agua', row: 6, count: 12, family: 'water' },
  { id: 'pathEdge', label: 'Bordes terreno', row: 7, count: 9, family: null },
] as const;

export type OrthoTileKey =
  | `pathFill_${number}`
  | `pathDirt_${number}`
  | `pathCobble_${number}`
  | `pathPaving_${number}`
  | `pathBlend_${number}`
  | `pathRail_${number}`
  | `pathBridge_${number}`
  | `pathWater_${number}`
  | `pathEdge_${number}`;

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
    'Unión cruce B',
    'Unión tierra 4',
  ],
  pathRail: [
    'Vía recta H',
    'Vía recta V',
    'Vía curva SE',
    'Vía curva SO',
    'Vía curva NO',
    'Vía desvío H',
    'Vía desvío Y',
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
  if (category === 'pathPaving' && col >= 9) return true;
  if (category === 'pathEdge' && (col === 4 || col === 5)) return true;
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

export function isOrthoTileKey(value: unknown): value is OrthoTileKey {
  return typeof value === 'string' && REGION_BY_KEY.has(value);
}

export function getOrthoTileRegion(key: OrthoTileKey): OrthoTileRegion | undefined {
  return REGION_BY_KEY.get(key);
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
  if (key.startsWith('pathWater_')) return 'water';
  return null;
}

export function isOrthoTransparentOverlay(key: string | null | undefined): boolean {
  if (!isOrthoTileKey(key)) return false;
  return REGION_BY_KEY.get(key)?.alphaKeyBg ?? false;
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
    const crossKey: OrthoTileKey = (hashCoord(gx, gy, 911) & 1) === 0 ? 'pathBlend_1' : 'pathBlend_7';
    switch (mask) {
      case ORTHO_DIR_E | ORTHO_DIR_W:
      case ORTHO_DIR_E:
      case ORTHO_DIR_W:
        return { key: 'pathBlend_0', rotation: 0, mask };
      case ORTHO_DIR_N | ORTHO_DIR_S:
      case ORTHO_DIR_N:
      case ORTHO_DIR_S:
        return { key: 'pathBlend_0', rotation: 1, mask };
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
        return { key: crossKey, rotation: 0, mask };
      default:
        return { key: 'pathBlend_8', rotation: 0, mask };
    }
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

/**
 * Pure helper used by the Map Editor when auto-connecting orthogonal paths:
 * computes the updated tile keys & rotations for (gx, gy) and its 4 orthogonal neighbors.
 */
export function computeOrthoAutotileUpdates(
  floorTiles: readonly (readonly (string | null)[])[],
  gx: number,
  gy: number,
  family: OrthoAutotileFamily
): Array<{ gx: number; gy: number; key: OrthoTileKey; rotation: 0 | 1 | 2 | 3 }> {
  const height = floorTiles.length;
  const width = floorTiles[0]?.length ?? 0;
  if (gx < 0 || gy < 0 || gx >= width || gy >= height) return [];

  const getCellFamily = (x: number, y: number): OrthoAutotileFamily | null => {
    if (x === gx && y === gy) return family;
    if (x < 0 || y < 0 || x >= width || y >= height) return null;
    return getOrthoFamilyFromKey(floorTiles[y]?.[x]);
  };

  const candidates: Array<{ x: number; y: number }> = [
    { x: gx, y: gy },
    { x: gx, y: gy - 1 },
    { x: gx + 1, y: gy },
    { x: gx, y: gy + 1 },
    { x: gx - 1, y: gy },
  ];

  const updates: Array<{ gx: number; gy: number; key: OrthoTileKey; rotation: 0 | 1 | 2 | 3 }> = [];
  for (const c of candidates) {
    if (c.x < 0 || c.y < 0 || c.x >= width || c.y >= height) continue;
    const cellFamily = getCellFamily(c.x, c.y);
    if (!cellFamily || cellFamily !== family) continue;
    const mask = computeOrthoMask({
      north: getCellFamily(c.x, c.y - 1) === family,
      east: getCellFamily(c.x + 1, c.y) === family,
      south: getCellFamily(c.x, c.y + 1) === family,
      west: getCellFamily(c.x - 1, c.y) === family,
    });
    const resolved = resolveOrthoAutotile(family, mask, c.x, c.y);
    updates.push({ gx: c.x, gy: c.y, key: resolved.key, rotation: resolved.rotation });
  }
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

function makeCanvas(w: number, h: number): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  return { canvas, ctx };
}

/**
 * Strips the dark blue-grey background grid (~rgb(29,39,48) with grid lines ~rgb(42,52,62))
 * from open-edge connector tiles (rails, bridges, stairs, courtyard channels).
 */
function stripSheetBackground(ctx: CanvasRenderingContext2D, w: number, h: number): void {
  const imgData = ctx.getImageData(0, 0, w, h);
  const d = imgData.data;
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i];
    const g = d[i + 1];
    const b = d[i + 2];
    const dr = r - 30;
    const dg = g - 40;
    const db = b - 49;
    const distSq = dr * dr + dg * dg + db * db;
    // Matches the dark blue-slate grid backdrop & its faint lighter gridlines
    if (distSq < 22 * 22 && b >= r - 2 && b >= g - 4 && r < 68 && g < 76 && b < 86) {
      d[i + 3] = 0;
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
    const { canvas, ctx } = makeCanvas(TILE_SIZE, TILE_SIZE);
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
    } else {
      const sx = Math.round(region.x * scaleX);
      const sy = Math.round(region.y * scaleY);
      const sw = Math.max(1, Math.round(region.w * scaleX));
      const sh = Math.max(1, Math.round(region.h * scaleY));
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'medium';
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, TILE_SIZE, TILE_SIZE);
    }
    if (region.alphaKeyBg) {
      stripSheetBackground(ctx, TILE_SIZE, TILE_SIZE);
    }
    spriteCache.set(region.key, canvas);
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
