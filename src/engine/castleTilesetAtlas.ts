import { ArenaSurfaceId } from '../game/types';

export const CASTLE_TILESET_SHEET_WIDTH = 1344;
export const CASTLE_TILESET_SHEET_HEIGHT = 756;
export const CASTLE_TILESET_ASSET_PATH = 'assets/aistudio/image_d12985ce.png';

export type CastleTilesetKey =
  // Row 1: Ground tiles
  | 'grass0'
  | 'grass1'
  | 'grass2'
  | 'grass3'
  | 'slate0'
  | 'slate1'
  | 'sandstone0'
  | 'sandstone1'
  // Row 2: Autotiling transitions & terrace trims
  | 'edgeGrassTop'
  | 'edgeGrassBottom'
  | 'edgeGrassLeft'
  | 'edgeGrassRight'
  | 'cornerKeepTL'
  | 'cornerKeepTR'
  | 'sandstoneFrame'
  | 'sandstoneGrid'
  // Row 3: Elevation cliffs, south staircase & ladder
  | 'cliff0'
  | 'cliff1'
  | 'cliff2'
  | 'stairSouth'
  | 'cliffLadder'
  | 'cliffCornerR'
  // Row 4: Blocks & props
  | 'pillar0'
  | 'pillar1'
  | 'crate0'
  | 'crate1'
  | 'brickBlock'
  | 'barrel'
  // Row 5: Decorative decals
  | 'mossTuft'
  | 'stoneRubble'
  | 'puddle'
  | 'floorCrack'
  | 'wallTorch'
  | 'ironGrate';

export type ExtractionMode =
  | 'opaqueTile'
  | 'keyBgAndTrim'
  | 'keyCliffBand'
  | 'keyTorchGlow'
  | 'keySlateHalfTop'
  | 'keySlateHalfBottom'
  | 'keySlateHalfLeft'
  | 'keySlateHalfRight';

export interface CastleTilesetRegion {
  key: CastleTilesetKey;
  x: number;
  y: number;
  w: number;
  h: number;
  mode: ExtractionMode;
}

/**
 * Exact pixel-verified sprite regions in `/public/assets/aistudio/image_d12985ce.png` (1344x756).
 * Seamless floor tiles use a 2px inner inset so dark anti-aliased edge fringes never tile as seams.
 * Standalone blocks, cliffs, and decals include generous padding and are flood-fill keyed & trimmed.
 */
export const CASTLE_TILESET_REGIONS: readonly CastleTilesetRegion[] = [
  // Row 1: Ground variations (4px inner inset trims the 1-art-pixel swatch border for seamless tiling)
  { key: 'grass0', x: 123, y: 40, w: 108, h: 108, mode: 'opaqueTile' },
  { key: 'grass1', x: 264, y: 40, w: 109, h: 109, mode: 'opaqueTile' },
  { key: 'grass2', x: 406, y: 40, w: 108, h: 109, mode: 'opaqueTile' },
  { key: 'grass3', x: 547, y: 40, w: 108, h: 109, mode: 'opaqueTile' },
  { key: 'slate0', x: 691, y: 42, w: 104, h: 105, mode: 'opaqueTile' },
  { key: 'slate1', x: 832, y: 42, w: 104, h: 105, mode: 'opaqueTile' },
  // Interior sandstone pavers cropped strictly inside the 2x2 terrace curb trim
  { key: 'sandstone0', x: 991, y: 61, w: 88, h: 86, mode: 'opaqueTile' },
  { key: 'sandstone1', x: 1114, y: 61, w: 86, h: 86, mode: 'opaqueTile' },

  // Row 2: Autotiling grass-overhanging-stone edges & terrace corners
  { key: 'edgeGrassTop', x: 123, y: 182, w: 108, h: 107, mode: 'keySlateHalfBottom' },
  { key: 'edgeGrassBottom', x: 264, y: 183, w: 108, h: 107, mode: 'keySlateHalfTop' },
  { key: 'edgeGrassLeft', x: 405, y: 180, w: 108, h: 110, mode: 'keySlateHalfRight' },
  { key: 'edgeGrassRight', x: 548, y: 181, w: 108, h: 109, mode: 'keySlateHalfLeft' },
  { key: 'cornerKeepTL', x: 688, y: 181, w: 109, h: 109, mode: 'opaqueTile' },
  { key: 'cornerKeepTR', x: 830, y: 180, w: 109, h: 110, mode: 'opaqueTile' },
  { key: 'sandstoneFrame', x: 991, y: 182, w: 88, h: 87, mode: 'opaqueTile' },
  { key: 'sandstoneGrid', x: 1114, y: 182, w: 86, h: 87, mode: 'opaqueTile' },

  // Row 3: Elevation cliffs, south staircase & ladder
  { key: 'cliff0', x: 262, y: 317, w: 113, h: 118, mode: 'keyCliffBand' },
  { key: 'cliff1', x: 403, y: 317, w: 113, h: 118, mode: 'keyCliffBand' },
  { key: 'cliff2', x: 545, y: 317, w: 113, h: 118, mode: 'keyCliffBand' },
  { key: 'stairSouth', x: 682, y: 317, w: 121, h: 127, mode: 'keyBgAndTrim' },
  { key: 'cliffLadder', x: 827, y: 317, w: 113, h: 123, mode: 'keyCliffBand' },
  { key: 'cliffCornerR', x: 967, y: 317, w: 115, h: 118, mode: 'keyBgAndTrim' },

  // Row 4: Blocks & props
  { key: 'pillar0', x: 285, y: 458, w: 66, h: 122, mode: 'keyBgAndTrim' },
  { key: 'pillar1', x: 426, y: 458, w: 66, h: 122, mode: 'keyBgAndTrim' },
  { key: 'crate0', x: 564, y: 470, w: 74, h: 98, mode: 'keyBgAndTrim' },
  { key: 'crate1', x: 706, y: 476, w: 73, h: 90, mode: 'keyBgAndTrim' },
  { key: 'brickBlock', x: 849, y: 476, w: 71, h: 86, mode: 'keyBgAndTrim' },
  { key: 'barrel', x: 993, y: 473, w: 68, h: 94, mode: 'keyBgAndTrim' },

  // Row 5: Decorative decals
  { key: 'mossTuft', x: 292, y: 640, w: 54, h: 42, mode: 'keyBgAndTrim' },
  { key: 'stoneRubble', x: 414, y: 632, w: 89, h: 65, mode: 'keyBgAndTrim' },
  { key: 'puddle', x: 554, y: 640, w: 96, h: 53, mode: 'keyBgAndTrim' },
  { key: 'floorCrack', x: 686, y: 628, w: 112, h: 74, mode: 'keyBgAndTrim' },
  { key: 'wallTorch', x: 844, y: 609, w: 80, h: 89, mode: 'keyTorchGlow' },
  { key: 'ironGrate', x: 992, y: 631, w: 67, h: 63, mode: 'keyBgAndTrim' },
] as const;

export interface RgbaBounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

/**
 * Flood-fills away the `#242830` flat slate-gray backdrop from the perimeter of a
 * sliced sprite cell, leaving interior dark outlines, cracks, and puddles intact.
 */
export function keyDarkGrayBackgroundRgba(
  data: Uint8ClampedArray,
  w: number,
  h: number,
  options: {
    bgRgb?: readonly [number, number, number];
    tolerance?: number;
    seedHorizontalEdges?: boolean;
    softTorchHalo?: boolean;
  } = {}
): RgbaBounds | null {
  const [bgR, bgG, bgB] = options.bgRgb ?? [37, 40, 47];
  const tol = options.tolerance ?? 12;
  const total = w * h;
  if (total === 0) return null;

  const isBg = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const matchesBg = (pi: number): boolean => {
    const r = data[pi];
    const g = data[pi + 1];
    const b = data[pi + 2];
    const maxDiff = Math.max(Math.abs(r - bgR), Math.abs(g - bgG), Math.abs(b - bgB));
    return maxDiff <= tol;
  };

  const trySeed = (x: number, y: number): void => {
    const idx = y * w + x;
    if (isBg[idx]) return;
    if (matchesBg(idx << 2)) {
      isBg[idx] = 1;
      queue[tail++] = idx;
    }
  };

  for (let x = 0; x < w; x++) {
    trySeed(x, 0);
    trySeed(x, h - 1);
  }
  if (options.seedHorizontalEdges !== false) {
    for (let y = 0; y < h; y++) {
      trySeed(0, y);
      trySeed(w - 1, y);
    }
  }

  while (head < tail) {
    const idx = queue[head++];
    const x = idx % w;
    const y = (idx - x) / w;

    if (x > 0) {
      const ni = idx - 1;
      if (!isBg[ni] && matchesBg(ni << 2)) {
        isBg[ni] = 1;
        queue[tail++] = ni;
      }
    }
    if (x + 1 < w) {
      const ni = idx + 1;
      if (!isBg[ni] && matchesBg(ni << 2)) {
        isBg[ni] = 1;
        queue[tail++] = ni;
      }
    }
    if (y > 0) {
      const ni = idx - w;
      if (!isBg[ni] && matchesBg(ni << 2)) {
        isBg[ni] = 1;
        queue[tail++] = ni;
      }
    }
    if (y + 1 < h) {
      const ni = idx + w;
      if (!isBg[ni] && matchesBg(ni << 2)) {
        isBg[ni] = 1;
        queue[tail++] = ni;
      }
    }
  }

  for (let i = 0; i < total; i++) {
    const pi = i << 2;
    if (isBg[i]) {
      data[pi + 3] = 0;
    } else if (options.softTorchHalo) {
      const r = data[pi];
      const g = data[pi + 1];
      const b = data[pi + 2];
      // Faint neutral-gray glow pixels around the torch become soft translucent amber halo
      const luma = (r + g + b) / 3;
      const warmth = r - b;
      if (luma < 72 && warmth < 24) {
        const dist = Math.max(Math.abs(r - bgR), Math.abs(g - bgG), Math.abs(b - bgB));
        data[pi + 3] = Math.max(0, Math.min(255, Math.round(((dist - 8) / 28) * 180)));
      }
    }
  }

  // Clean 1px anti-aliased fringe adjacent to keyed background
  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      const idx = row + x;
      const pi = idx << 2;
      if (data[pi + 3] === 0) continue;
      const adjBg =
        (x > 0 && data[((idx - 1) << 2) + 3] === 0) ||
        (x + 1 < w && data[((idx + 1) << 2) + 3] === 0) ||
        (y > 0 && data[((idx - w) << 2) + 3] === 0) ||
        (y + 1 < h && data[((idx + w) << 2) + 3] === 0);
      if (!adjBg) continue;
      const dist = Math.max(
        Math.abs(data[pi] - bgR),
        Math.abs(data[pi + 1] - bgG),
        Math.abs(data[pi + 2] - bgB)
      );
      if (dist <= tol + 5) {
        data[pi + 3] = Math.min(data[pi + 3], 96);
      }
    }
  }

  let minX = w;
  let minY = h;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      if (data[((row + x) << 2) + 3] > 28) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }

  if (maxX < minX || maxY < minY) return null;
  return { minX, minY, maxX, maxY };
}

/**
 * Strips the blue-gray slate side from a Row 2 grass-overhang transition tile so the
 * organic grass fringe & cast shadow can be composited cleanly onto any corner or floor.
 */
export function keySlateSideFromEdgeOverlayRgba(
  data: Uint8ClampedArray,
  w: number,
  h: number,
  slateSide: 'top' | 'bottom' | 'left' | 'right'
): void {
  for (let y = 0; y < h; y++) {
    const ny = y / Math.max(1, h - 1);
    for (let x = 0; x < w; x++) {
      const nx = x / Math.max(1, w - 1);
      const pi = (y * w + x) << 2;
      const r = data[pi];
      const g = data[pi + 1];
      const b = data[pi + 2];

      const isBlueSlate = b > r + 4 && b >= g - 1;
      const isSlateMortar = Math.abs(b - r) <= 12 && r < 68 && g < 76 && b < 86 && !(g > r + 8);
      const isGreenMoss = g > r + 8 && g >= b + 4;

      let progressFromGrass = 0;
      if (slateSide === 'bottom') progressFromGrass = ny;
      else if (slateSide === 'top') progressFromGrass = 1 - ny;
      else if (slateSide === 'right') progressFromGrass = nx;
      else progressFromGrass = 1 - nx;

      // Far side (> 0.62) is pure slate; drop it unless it's a tiny moss detail near the fringe
      if (progressFromGrass > 0.62 && !isGreenMoss) {
        data[pi + 3] = 0;
      } else if (progressFromGrass > 0.34 && (isBlueSlate || isSlateMortar) && !isGreenMoss) {
        // Keep a thin dark drop-shadow rim right beneath the overhanging grass blades
        const keepShadow = progressFromGrass < 0.48 && r < 48 && g < 58;
        if (!keepShadow) {
          data[pi + 3] = 0;
        } else {
          data[pi + 3] = Math.round(255 * Math.max(0, 1 - (progressFromGrass - 0.34) / 0.14));
        }
      }
    }
  }
}

function tileHash(gx: number, gy: number, salt = 0): number {
  let h = (gx * 374761393 + gy * 668265263 + salt * 1442695041) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (h ^ (h >>> 16)) >>> 0;
}

export function pickCastleGrassKey(gx: number, gy: number): CastleTilesetKey {
  const keys: readonly CastleTilesetKey[] = ['grass0', 'grass1', 'grass2', 'grass3'];
  return keys[tileHash(gx, gy, 101) % keys.length];
}

export function pickCastleSlateKey(gx: number, gy: number): CastleTilesetKey {
  return (tileHash(gx, gy, 202) & 1) === 0 ? 'slate0' : 'slate1';
}

export function pickCastleSandstoneKey(gx: number, gy: number): CastleTilesetKey {
  const h = tileHash(gx, gy, 303) % 10;
  if (h < 5) return 'sandstone1';
  if (h < 8) return 'sandstone0';
  return 'sandstoneGrid';
}

export function pickCastleCliffKey(gx: number, gy: number): CastleTilesetKey {
  const keys: readonly CastleTilesetKey[] = ['cliff0', 'cliff1', 'cliff2'];
  return keys[tileHash(gx, gy, 404) % keys.length];
}

export function pickCastlePillarKey(gx: number, gy: number): CastleTilesetKey {
  return (tileHash(gx, gy, 505) & 1) === 0 ? 'pillar0' : 'pillar1';
}

export function pickCastleDestructibleKey(
  gx: number,
  gy: number,
  mapSalt = 0
): 'crate0' | 'crate1' | 'brickBlock' | 'barrel' {
  const roll = tileHash(gx, gy, mapSalt + 419) % 20;
  if (roll < 7) return 'crate0';
  if (roll < 12) return 'crate1';
  if (roll < 16) return 'barrel';
  return 'brickBlock';
}

export function getGrassEdgeKeysForNeighbors(neighbors: {
  north?: ArenaSurfaceId;
  south?: ArenaSurfaceId;
  west?: ArenaSurfaceId;
  east?: ArenaSurfaceId;
}): CastleTilesetKey[] {
  const overlays: CastleTilesetKey[] = [];
  if (neighbors.north === 'grass') overlays.push('edgeGrassTop');
  if (neighbors.south === 'grass') overlays.push('edgeGrassBottom');
  if (neighbors.west === 'grass') overlays.push('edgeGrassLeft');
  if (neighbors.east === 'grass') overlays.push('edgeGrassRight');
  return overlays;
}

// ---------------------------------------------------------------------------
// Browser Atlas Loader & Pre-baked Sprite Cache
// ---------------------------------------------------------------------------

const spriteCache = new Map<CastleTilesetKey, HTMLCanvasElement>();
let atlasVersion = 0;
let loaderInitialized = false;

export function getCastleTilesetVersion(): number {
  return atlasVersion;
}

function makeCanvas(w: number, h: number): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.imageSmoothingEnabled = false;
  return { canvas, ctx };
}

function extractRegionCanvas(
  img: HTMLImageElement,
  region: CastleTilesetRegion,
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

  if (region.mode === 'opaqueTile') {
    return canvas;
  }

  const imgData = ctx.getImageData(0, 0, sw, sh);
  const d = imgData.data;

  if (region.mode === 'keySlateHalfBottom') {
    keySlateSideFromEdgeOverlayRgba(d, sw, sh, 'bottom');
    ctx.putImageData(imgData, 0, 0);
    return canvas;
  }
  if (region.mode === 'keySlateHalfTop') {
    keySlateSideFromEdgeOverlayRgba(d, sw, sh, 'top');
    ctx.putImageData(imgData, 0, 0);
    return canvas;
  }
  if (region.mode === 'keySlateHalfRight') {
    keySlateSideFromEdgeOverlayRgba(d, sw, sh, 'right');
    ctx.putImageData(imgData, 0, 0);
    return canvas;
  }
  if (region.mode === 'keySlateHalfLeft') {
    keySlateSideFromEdgeOverlayRgba(d, sw, sh, 'left');
    ctx.putImageData(imgData, 0, 0);
    return canvas;
  }

  const isCliff = region.mode === 'keyCliffBand';
  const bounds = keyDarkGrayBackgroundRgba(d, sw, sh, {
    bgRgb: sampledBgRgb,
    tolerance: region.mode === 'keyTorchGlow' ? 10 : 12,
    seedHorizontalEdges: !isCliff,
    softTorchHalo: region.mode === 'keyTorchGlow',
  });
  ctx.putImageData(imgData, 0, 0);

  if (!bounds || isCliff) {
    // Keep horizontal cliff width exact so adjacent cliff segments tile seamlessly
    if (isCliff && bounds) {
      const th = bounds.maxY - bounds.minY + 1;
      const trimmed = makeCanvas(sw, th);
      trimmed.ctx.drawImage(canvas, 0, bounds.minY, sw, th, 0, 0, sw, th);
      return trimmed.canvas;
    }
    return canvas;
  }

  const tw = bounds.maxX - bounds.minX + 1;
  const th = bounds.maxY - bounds.minY + 1;
  const out = makeCanvas(tw, th);
  out.ctx.drawImage(canvas, bounds.minX, bounds.minY, tw, th, 0, 0, tw, th);
  return out.canvas;
}

function bakeAtlasFromImage(img: HTMLImageElement): void {
  const natW = img.naturalWidth;
  const natH = img.naturalHeight;
  if (!natW || !natH) return;

  const scaleX = natW / CASTLE_TILESET_SHEET_WIDTH;
  const scaleY = natH / CASTLE_TILESET_SHEET_HEIGHT;

  // Sample exact top-left corner background pixel from loaded sheet
  const probe = makeCanvas(4, 4);
  probe.ctx.drawImage(img, 0, 0, 4, 4, 0, 0, 4, 4);
  const pData = probe.ctx.getImageData(0, 0, 1, 1).data;
  const bgRgb: readonly [number, number, number] = [pData[0], pData[1], pData[2]];

  for (const region of CASTLE_TILESET_REGIONS) {
    const baked = extractRegionCanvas(img, region, scaleX, scaleY, bgRgb);
    spriteCache.set(region.key, baked);
  }
  atlasVersion += 1;
}

export function ensureCastleTilesetLoaded(): void {
  if (loaderInitialized) return;
  if (typeof Image === 'undefined' || typeof document === 'undefined') return;
  loaderInitialized = true;

  const img = new Image();
  img.onload = () => {
    try {
      bakeAtlasFromImage(img);
    } catch {
      // Ignore canvas security or decode issues; procedural fallback remains active
    }
  };
  img.src = `${import.meta.env.BASE_URL}${CASTLE_TILESET_ASSET_PATH}`;
  if (img.complete && img.naturalWidth > 0) {
    try {
      bakeAtlasFromImage(img);
    } catch {
      // Ignore
    }
  }
}

export function getCastleTilesetSprite(key: CastleTilesetKey): HTMLCanvasElement | null {
  ensureCastleTilesetLoaded();
  return spriteCache.get(key) ?? null;
}

// Kick off eager preload on module import in browser environments
ensureCastleTilesetLoaded();
