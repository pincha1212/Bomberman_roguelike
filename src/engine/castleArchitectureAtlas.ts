import { keyDarkGrayBackgroundRgba } from './castleTilesetAtlas';

export const CASTLE_ARCH_SHEET_WIDTH = 1344;
export const CASTLE_ARCH_SHEET_HEIGHT = 756;
export const CASTLE_ARCH_ASSET_PATH = 'assets/aistudio/image_b8373ac6.png';

export type CastleArchKey =
  | 'cliffFace0'
  | 'cliffFace1'
  | 'cliffFace2'
  | 'platformCornerL'
  | 'platformCornerR'
  | 'platformCornerWallL'
  | 'platformCornerWallR'
  | 'balustradeRail'
  | 'ashlarWall'
  | 'balustradeFull'
  | 'stairWide'
  | 'stairNarrow'
  | 'stairSide'
  | 'woodRamp'
  | 'woodPlanks'
  | 'cliffLadder';

export type ArchExtractionMode = 'keyBgAndTrim' | 'keyVerticalBand' | 'opaqueSlice';

export interface CastleArchRegion {
  key: CastleArchKey;
  x: number;
  y: number;
  w: number;
  h: number;
  mode: ArchExtractionMode;
  /** True for cropped architectural sub-slices derived from one of the 11 main pieces. */
  isSubSlice?: boolean;
}

/**
 * Exact pixel-verified architectural sprite regions from `/public/assets/aistudio/image_b8373ac6.png` (1344x756).
 * Includes the 11 primary pieces plus cropped tiling sub-slices (balustrades, ashlar platform walls,
 * cliff rock ledges, masonry corner skirts, and pure oak ramp planking).
 */
export const CASTLE_ARCH_REGIONS: readonly CastleArchRegion[] = [
  // Row 1: Rock cliffs (terrace lip + mossy rock wall), platform corners, balustrade + ashlar wall
  { key: 'cliffFace0', x: 60, y: 165, w: 172, h: 170, mode: 'keyVerticalBand' },
  { key: 'cliffFace1', x: 271, y: 165, w: 172, h: 170, mode: 'keyVerticalBand' },
  { key: 'cliffFace2', x: 481, y: 165, w: 172, h: 171, mode: 'keyVerticalBand' },
  { key: 'platformCornerL', x: 691, y: 83, w: 173, h: 255, mode: 'keyBgAndTrim' },
  { key: 'platformCornerR', x: 901, y: 83, w: 171, h: 255, mode: 'keyBgAndTrim' },
  { key: 'platformCornerWallL', x: 691, y: 196, w: 173, h: 142, mode: 'keyBgAndTrim', isSubSlice: true },
  { key: 'platformCornerWallR', x: 901, y: 196, w: 171, h: 142, mode: 'keyBgAndTrim', isSubSlice: true },
  { key: 'balustradeFull', x: 1112, y: 108, w: 171, h: 229, mode: 'keyVerticalBand' },
  { key: 'balustradeRail', x: 1112, y: 108, w: 171, h: 82, mode: 'keyVerticalBand', isSubSlice: true },
  { key: 'ashlarWall', x: 1112, y: 189, w: 171, h: 148, mode: 'opaqueSlice', isSubSlice: true },

  // Row 2: Wide stairs, narrow stairs, side stairs, wood ramp + planks, and iron-framed cliff ladder
  { key: 'stairWide', x: 63, y: 415, w: 251, h: 267, mode: 'keyBgAndTrim' },
  { key: 'stairNarrow', x: 377, y: 419, w: 150, h: 259, mode: 'keyBgAndTrim' },
  { key: 'stairSide', x: 584, y: 419, w: 237, h: 259, mode: 'keyBgAndTrim' },
  { key: 'woodRamp', x: 880, y: 419, w: 193, h: 261, mode: 'keyBgAndTrim' },
  { key: 'woodPlanks', x: 929, y: 562, w: 94, h: 108, mode: 'opaqueSlice', isSubSlice: true },
  { key: 'cliffLadder', x: 1112, y: 454, w: 171, h: 185, mode: 'keyVerticalBand' },
] as const;

function archHash(gx: number, gy: number, salt = 0): number {
  let h = (gx * 374761393 + gy * 668265263 + salt * 1442695041) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (h ^ (h >>> 16)) >>> 0;
}

export function pickCastleArchCliffKey(gx: number, gy: number): 'cliffFace0' | 'cliffFace1' | 'cliffFace2' {
  const keys: readonly ('cliffFace0' | 'cliffFace1' | 'cliffFace2')[] = [
    'cliffFace0',
    'cliffFace1',
    'cliffFace2',
  ];
  return keys[archHash(gx, gy, 709) % keys.length];
}

// ---------------------------------------------------------------------------
// Browser Atlas Loader & Pre-baked Architectural Sprite Cache
// ---------------------------------------------------------------------------

const archSpriteCache = new Map<CastleArchKey, HTMLCanvasElement>();
let archAtlasVersion = 0;
let archLoaderInitialized = false;

export function getCastleArchitectureVersion(): number {
  return archAtlasVersion;
}

function makeCanvas(w: number, h: number): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.imageSmoothingEnabled = false;
  return { canvas, ctx };
}

function extractArchRegionCanvas(
  img: HTMLImageElement,
  region: CastleArchRegion,
  scaleX: number,
  scaleY: number,
  sampledBgRgb: readonly [number, number, number]
): HTMLCanvasElement {
  const sx = Math.round(region.x * scaleX);
  const sy = Math.round(region.y * scaleY);
  const sw = Math.max(1, Math.round(region.w * scaleX));
  const sh = Math.max(1, Math.round(region.h * scaleY));

  const { canvas, ctx } = makeCanvas(sw, sh);
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);

  if (region.mode === 'opaqueSlice') {
    return canvas;
  }

  const imgData = ctx.getImageData(0, 0, sw, sh);
  const isVerticalBand = region.mode === 'keyVerticalBand';
  const bounds = keyDarkGrayBackgroundRgba(imgData.data, sw, sh, {
    bgRgb: sampledBgRgb,
    tolerance: 12,
    seedHorizontalEdges: !isVerticalBand,
  });
  ctx.putImageData(imgData, 0, 0);

  if (!bounds) {
    return canvas;
  }

  if (isVerticalBand) {
    // Preserve exact full tile width so adjacent cliff & balustrade strips butt seamlessly
    const th = bounds.maxY - bounds.minY + 1;
    const trimmed = makeCanvas(sw, th);
    trimmed.ctx.drawImage(canvas, 0, bounds.minY, sw, th, 0, 0, sw, th);
    return trimmed.canvas;
  }

  const tw = bounds.maxX - bounds.minX + 1;
  const th = bounds.maxY - bounds.minY + 1;
  const out = makeCanvas(tw, th);
  out.ctx.drawImage(canvas, bounds.minX, bounds.minY, tw, th, 0, 0, tw, th);
  return out.canvas;
}

function bakeArchAtlasFromImage(img: HTMLImageElement): void {
  const natW = img.naturalWidth;
  const natH = img.naturalHeight;
  if (!natW || !natH) return;

  const scaleX = natW / CASTLE_ARCH_SHEET_WIDTH;
  const scaleY = natH / CASTLE_ARCH_SHEET_HEIGHT;

  const probe = makeCanvas(4, 4);
  probe.ctx.drawImage(img, 0, 0, 4, 4, 0, 0, 4, 4);
  const pData = probe.ctx.getImageData(0, 0, 1, 1).data;
  const bgRgb: readonly [number, number, number] = [pData[0], pData[1], pData[2]];

  for (const region of CASTLE_ARCH_REGIONS) {
    const baked = extractArchRegionCanvas(img, region, scaleX, scaleY, bgRgb);
    archSpriteCache.set(region.key, baked);
  }
  archAtlasVersion += 1;
}

export function ensureCastleArchitectureLoaded(): void {
  if (archLoaderInitialized) return;
  if (typeof Image === 'undefined' || typeof document === 'undefined') return;
  archLoaderInitialized = true;

  const img = new Image();
  img.onload = () => {
    try {
      bakeArchAtlasFromImage(img);
    } catch {
      // Ignore canvas decode issues; fallback artwork remains active
    }
  };
  img.src = `${import.meta.env.BASE_URL}${CASTLE_ARCH_ASSET_PATH}`;
  if (img.complete && img.naturalWidth > 0) {
    try {
      bakeArchAtlasFromImage(img);
    } catch {
      // Ignore
    }
  }
}

export function getCastleArchitectureSprite(key: CastleArchKey): HTMLCanvasElement | null {
  ensureCastleArchitectureLoaded();
  return archSpriteCache.get(key) ?? null;
}

// Kick off eager preload in browser environments
ensureCastleArchitectureLoaded();
