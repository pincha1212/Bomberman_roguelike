import { ArenaSurfaceId, TILE_SIZE, type WallThemeId } from '../game/types';
import { type FloorPixelRemapOptions } from '../game/floorBiomePalette';
import { bakeRemappedFloorCanvas } from './biomeFloorCanvas';

export const FLOOR_TILESET_ASSET_PATH = 'assets/aistudio/1798033580803_74388c60.jpg';
export const FLOOR_TILESET_SHEET_WIDTH = 2048;
export const FLOOR_TILESET_SHEET_HEIGHT = 2048;
export const FLOOR_TILESET_VERSION = '10.22.0';

export type FloorTileCategory =
  | 'grass'
  | 'cobble'
  | 'fortress'
  | 'water'
  | 'wood'
  | 'arrow'
  | 'grate'
  | 'debris';

export interface FloorTileCategoryMeta {
  id: FloorTileCategory;
  label: string;
  row: number;
  count: number;
}

export const FLOOR_TILE_CATEGORIES: readonly FloorTileCategoryMeta[] = [
  { id: 'grass', label: 'Pasto y tierra', row: 0, count: 12 },
  { id: 'cobble', label: 'Adoquín', row: 1, count: 12 },
  { id: 'fortress', label: 'Fortaleza', row: 2, count: 12 },
  { id: 'water', label: 'Agua y foso', row: 3, count: 12 },
  { id: 'wood', label: 'Madera', row: 4, count: 12 },
  { id: 'arrow', label: 'Flechas', row: 5, count: 12 },
  { id: 'grate', label: 'Rejillas', row: 6, count: 12 },
  { id: 'debris', label: 'Detalles', row: 7, count: 12 },
] as const;

export type FloorTileKey =
  | `grass_${number}`
  | `cobble_${number}`
  | `fortress_${number}`
  | `water_${number}`
  | `wood_${number}`
  | `arrow_${number}`
  | `grate_${number}`
  | `debris_${number}`;

export interface FloorTileRegion {
  key: FloorTileKey;
  category: FloorTileCategory;
  row: number;
  col: number;
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * Exact pixel-verified column X origins on `1798033580803_74388c60.jpg` (2048x2048).
 */
export const FLOOR_TILESET_COL_X = [
  50, 214, 378, 543, 708, 872, 1038, 1202, 1367, 1533, 1697, 1862,
] as const;

const ROW_METRICS: Record<FloorTileCategory, { row: number; y: number; h: number; w: number; dx: number }> = {
  grass: { row: 0, y: 318, h: 134, w: 132, dx: 2 },
  cobble: { row: 1, y: 544, h: 133, w: 132, dx: 2 },
  fortress: { row: 2, y: 770, h: 133, w: 132, dx: 2 },
  water: { row: 3, y: 996, h: 132, w: 132, dx: 2 },
  wood: { row: 4, y: 1222, h: 132, w: 132, dx: 2 },
  arrow: { row: 5, y: 1448, h: 117, w: 120, dx: 8 },
  grate: { row: 6, y: 1662, h: 119, w: 130, dx: 3 },
  debris: { row: 7, y: 1877, h: 124, w: 132, dx: 2 },
};

const CATEGORY_LABELS: Record<FloorTileCategory, readonly string[]> = {
  grass: [
    'Pasto denso',
    'Pasto claro',
    'Pasto alto',
    'Pasto y tierra',
    'Tierra oscura',
    'Barro',
    'Borde norte',
    'Sendero recto',
    'Cruce claro',
    'Cruce arena',
    'Hojas sobre pasto',
    'Brote silvestre',
  ],
  cobble: [
    'Adoquín gris',
    'Adoquín pulido',
    'Ladrillo vial',
    'Piedra suave',
    'Guijarros',
    'Grava fina',
    'Adoquín tupido',
    'Calzada',
    'Lajas sueltas',
    'Adoquín musgoso',
    'Tierra y rocas',
    'Sendero pétreo',
  ],
  fortress: [
    'Losa 4x',
    'Losa fina',
    'Marco claro',
    'Losa central',
    'Sillar gris',
    'Marco doble',
    'Losa partida',
    'Losa lisa',
    'Mampostería A',
    'Mampostería B',
    'Losa rombo',
    'Losa agrietada',
  ],
  water: [
    'Agua profunda',
    'Agua serena',
    'Charca musgosa',
    'Charca densa',
    'Puddle claro',
    'Puddle doble',
    'Losa inundada',
    'Fondo azulado',
    'Esquina agua',
    'Borde foso A',
    'Borde foso B',
    'Esquina foso',
  ],
  wood: [
    'Tablones',
    'Pasarela',
    'Valla plana',
    'Listones',
    'Duelas finas',
    'Tablas vert.',
    'Puente roto A',
    'Puente roto B',
    'Pasarela rota',
    'Tabla dañada',
    'Tarima',
    'Tarima cerrada',
  ],
  arrow: [
    'Flecha norte',
    'Flecha sur',
    'Flecha oeste',
    'Flecha este',
    'Doble este A',
    'Doble este B',
    'Diagonal NE A',
    'Diagonal NE B',
    'Diagonal SO',
    'Diagonal NO',
    'Flecha llena',
    'Tope este',
  ],
  grate: [
    'Rejilla fina',
    'Rejilla clara',
    'Rejilla marco',
    'Malla hierro',
    'Rejilla horiz.',
    'Desagüe oval',
    'Desagüe red.',
    'Pozo oscuro',
    'Trampilla A',
    'Trampilla B',
    'Escotilla A',
    'Escotilla B',
  ],
  debris: [
    'Musgo y piedra',
    'Tierra musgosa',
    'Gravilla',
    'Rocas',
    'Hojas secas',
    'Losa y hojas',
    'Grieta verde',
    'Grieta musgo',
    'Grieta rota',
    'Losa con charco',
    'Suelo cubierto',
    'Esquina roca',
  ],
};

export const FLOOR_TILESET_REGIONS: readonly FloorTileRegion[] = FLOOR_TILE_CATEGORIES.flatMap(
  (cat) => {
    const m = ROW_METRICS[cat.id];
    const labels = CATEGORY_LABELS[cat.id];
    return FLOOR_TILESET_COL_X.map((colX, col) => ({
      key: `${cat.id}_${col}` as FloorTileKey,
      category: cat.id,
      row: m.row,
      col,
      label: labels[col] ?? `${cat.label} ${col + 1}`,
      x: colX + m.dx,
      y: m.y,
      w: m.w,
      h: m.h,
    }));
  }
);

const REGION_BY_KEY = new Map<string, FloorTileRegion>(
  FLOOR_TILESET_REGIONS.map((region) => [region.key, region])
);

const REGIONS_BY_CATEGORY = new Map<FloorTileCategory, readonly FloorTileRegion[]>(
  FLOOR_TILE_CATEGORIES.map((cat) => [
    cat.id,
    FLOOR_TILESET_REGIONS.filter((region) => region.category === cat.id),
  ])
);

export function isFloorTileKey(value: unknown): value is FloorTileKey {
  return typeof value === 'string' && REGION_BY_KEY.has(value);
}

export function getFloorTileRegion(key: FloorTileKey): FloorTileRegion | undefined {
  return REGION_BY_KEY.get(key);
}

export function getFloorTileRegionsByCategory(category: FloorTileCategory): readonly FloorTileRegion[] {
  return REGIONS_BY_CATEGORY.get(category) ?? [];
}

function hashTile(gx: number, gy: number, salt = 0): number {
  let h = (gx * 374761393 + gy * 668265263 + salt * 1442695041) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (h ^ (h >>> 16)) >>> 0;
}

export function pickFloorGrassKey(gx: number, gy: number): FloorTileKey {
  const roll = hashTile(gx, gy, 101) % 12;
  if (roll < 4) return 'grass_0';
  if (roll < 7) return 'grass_1';
  if (roll < 9) return 'grass_2';
  if (roll === 9) return 'grass_10';
  if (roll === 10) return 'grass_11';
  return 'grass_0';
}

export function pickFloorDirtKey(gx: number, gy: number): FloorTileKey {
  const roll = hashTile(gx, gy, 211) % 6;
  if (roll < 2) return 'grass_4';
  if (roll < 4) return 'grass_5';
  if (roll === 4) return 'grass_3';
  return 'cobble_10';
}

export function pickFloorCobbleKey(gx: number, gy: number): FloorTileKey {
  const roll = hashTile(gx, gy, 307) % 12;
  if (roll < 4) return 'cobble_0';
  if (roll < 7) return 'cobble_1';
  if (roll < 9) return 'cobble_6';
  if (roll === 9) return 'cobble_2';
  if (roll === 10) return 'cobble_7';
  return 'cobble_3';
}

export function pickFloorFortressKey(gx: number, gy: number): FloorTileKey {
  const roll = hashTile(gx, gy, 409) % 12;
  if (roll < 4) return 'fortress_0';
  if (roll < 7) return 'fortress_1';
  if (roll < 9) return 'fortress_6';
  if (roll === 9) return 'fortress_7';
  if (roll === 10) return 'fortress_2';
  return 'fortress_3';
}

export function pickFloorSlateKey(gx: number, gy: number): FloorTileKey {
  const roll = hashTile(gx, gy, 503) % 16;
  if (roll < 5) return 'fortress_4';
  if (roll < 9) return 'fortress_5';
  if (roll < 12) return 'fortress_8';
  if (roll < 14) return 'fortress_9';
  if (roll === 14) return 'fortress_10';
  return 'fortress_11';
}

export function pickFloorScorchKey(gx: number, gy: number): FloorTileKey {
  const roll = hashTile(gx, gy, 613) % 3;
  if (roll === 0) return 'debris_8';
  if (roll === 1) return 'debris_2';
  return 'debris_6';
}

export function pickFloorWoodKey(gx: number, gy: number): FloorTileKey {
  return (hashTile(gx, gy, 701) & 1) === 0 ? 'wood_0' : 'wood_3';
}

export function mapArenaSurfaceToFloorTileKey(
  surface: ArenaSurfaceId | 'dirt',
  gx: number,
  gy: number
): FloorTileKey {
  if (surface === 'grass') return pickFloorGrassKey(gx, gy);
  if (surface === 'dirt') return pickFloorDirtKey(gx, gy);
  if (surface === 'cobble') return pickFloorCobbleKey(gx, gy);
  if (surface === 'slate') return pickFloorSlateKey(gx, gy);
  return pickFloorFortressKey(gx, gy);
}

// ---------------------------------------------------------------------------
// Browser Atlas Loader & Pre-baked Sprite Cache (48x48 crisp nearest-neighbor)
// ---------------------------------------------------------------------------

const spriteCache = new Map<FloorTileKey, HTMLCanvasElement>();
const dataUrlCache = new Map<FloorTileKey, string>();
const themedSpriteCache = new Map<string, HTMLCanvasElement>();
const themedDataUrlCache = new Map<string, string>();
let atlasVersion = 0;
let loaderInitialized = false;
const versionListeners = new Set<() => void>();

export function getFloorTilesetVersion(): number {
  return atlasVersion;
}

export function subscribeFloorTilesetLoaded(listener: () => void): () => void {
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

function bakeFloorAtlasFromImage(img: HTMLImageElement): void {
  const natW = img.naturalWidth;
  const natH = img.naturalHeight;
  if (!natW || !natH) return;

  const scaleX = natW / FLOOR_TILESET_SHEET_WIDTH;
  const scaleY = natH / FLOOR_TILESET_SHEET_HEIGHT;

  for (const region of FLOOR_TILESET_REGIONS) {
    const sx = Math.round(region.x * scaleX);
    const sy = Math.round(region.y * scaleY);
    const sw = Math.max(1, Math.round(region.w * scaleX));
    const sh = Math.max(1, Math.round(region.h * scaleY));

    const { canvas, ctx } = makeCanvas(TILE_SIZE, TILE_SIZE);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'medium';
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, TILE_SIZE, TILE_SIZE);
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

export function ensureFloorTilesetLoaded(): void {
  if (loaderInitialized) return;
  if (typeof Image === 'undefined' || typeof document === 'undefined') return;
  loaderInitialized = true;

  const img = new Image();
  img.onload = () => {
    try {
      bakeFloorAtlasFromImage(img);
    } catch {
      // Procedural fallback remains active if decoding fails
    }
  };
  img.src = `${import.meta.env.BASE_URL}${FLOOR_TILESET_ASSET_PATH}`;
  if (img.complete && img.naturalWidth > 0) {
    try {
      bakeFloorAtlasFromImage(img);
    } catch {
      // Ignore
    }
  }
}

function getRemapOptionsForFloorKey(key: FloorTileKey): FloorPixelRemapOptions {
  return {
    preserveLava: false,
    isWaterTile: key.startsWith('water_'),
    isWoodTile: key.startsWith('wood_'),
  };
}

export function getFloorTileSprite(
  key: FloorTileKey,
  floorTheme: WallThemeId = 'stone'
): HTMLCanvasElement | null {
  ensureFloorTilesetLoaded();
  const base = spriteCache.get(key) ?? null;
  if (!base || floorTheme === 'stone') return base;
  const cacheKey = `${floorTheme}|${key}`;
  const cached = themedSpriteCache.get(cacheKey);
  if (cached) return cached;
  const baked = bakeRemappedFloorCanvas(base, floorTheme, getRemapOptionsForFloorKey(key));
  themedSpriteCache.set(cacheKey, baked);
  return baked;
}

export function getFloorTileDataUrl(
  key: FloorTileKey,
  floorTheme: WallThemeId = 'stone'
): string | null {
  ensureFloorTilesetLoaded();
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
  const canvas = getFloorTileSprite(key, floorTheme);
  if (!canvas) return null;
  try {
    const url = canvas.toDataURL('image/png');
    themedDataUrlCache.set(cacheKey, url);
    return url;
  } catch {
    return null;
  }
}

export function drawFloorSpriteTile2D(
  ctx: CanvasRenderingContext2D,
  key: FloorTileKey,
  pxX: number,
  pyY: number,
  rotation = 0,
  size = TILE_SIZE,
  floorTheme: WallThemeId = 'stone'
): boolean {
  const sprite = getFloorTileSprite(key, floorTheme);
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
ensureFloorTilesetLoaded();
