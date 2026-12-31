import {
  FENCE_DIR_E,
  FENCE_DIR_N,
  FENCE_DIR_S,
  FENCE_DIR_W,
  STABLE_PROP_DEFS,
  isBrokenStablePropKind,
  isFenceConnectablePropKind,
  isFencePropKind,
  isGatePostPropKind,
  resolveFenceConnectionMask,
  resolveLocalBiomeAt,
  resolveStableLocalBiome,
  type StableEstablishment,
  type StablePropKind,
  type StablePropRuntimeState,
} from '../game/stables';
import { TILE_SIZE, type TileType, type WallThemeId } from '../game/types';
import { isTileMaskAccessible } from '../game/vision';
import stablesIntactSheetUrl from '../assets/images/stables_intact_sheet_1798589606041.jpg';
import stablesAbandonedSheetUrl from '../assets/images/stables_abandoned_ortho_1798590058150.jpg';
import stablesFenceIntactUrl from '../assets/images/stables_fence_autotile_intact_1798638021063.jpg';
import stablesFenceAbandonedUrl from '../assets/images/stables_fence_autotile_abandoned_1798638023355.jpg';
import stablesLanternFenceUrl from '../assets/images/stables_lantern_fence_cenital_1798638026810.jpg';
import { drawMapProps2D } from './propSprites';

interface CropRectNorm {
  x: number;
  y: number;
  w: number;
  h: number;
}

const INTACT_CROPS: Partial<Record<StablePropKind, CropRectNorm>> = {
  fence_h: { x: 0.005, y: 0.02, w: 0.245, h: 0.28 },
  fence_v: { x: 0.26, y: 0.01, w: 0.095, h: 0.37 },
  water_trough: { x: 0.385, y: 0.05, w: 0.205, h: 0.25 },
  feed_trough: { x: 0.598, y: 0.05, w: 0.202, h: 0.26 },
  hay_bale: { x: 0.808, y: 0.02, w: 0.185, h: 0.27 },
  tool_rack: { x: 0.005, y: 0.61, w: 0.23, h: 0.36 },
  gate_post: { x: 0.242, y: 0.52, w: 0.15, h: 0.45 },
  saddle_stand: { x: 0.405, y: 0.65, w: 0.19, h: 0.32 },
  straw_bedding: { x: 0.805, y: 0.66, w: 0.188, h: 0.31 },
};

const ABANDONED_CROPS: Partial<Record<StablePropKind, CropRectNorm>> = {
  fence_h_broken: { x: 0.005, y: 0.02, w: 0.245, h: 0.28 },
  fence_v_broken: { x: 0.26, y: 0.01, w: 0.095, h: 0.37 },
  water_trough_dry: { x: 0.385, y: 0.05, w: 0.205, h: 0.25 },
  feed_trough_broken: { x: 0.598, y: 0.05, w: 0.202, h: 0.26 },
  hay_bale_rotten: { x: 0.808, y: 0.02, w: 0.185, h: 0.27 },
  tool_rack_abandoned: { x: 0.005, y: 0.61, w: 0.23, h: 0.36 },
  gate_post_broken: { x: 0.242, y: 0.52, w: 0.15, h: 0.45 },
  saddle_stand_broken: { x: 0.405, y: 0.65, w: 0.19, h: 0.32 },
  straw_bedding_rotten: { x: 0.805, y: 0.66, w: 0.188, h: 0.31 },
};

const BAKED_CACHE = new Map<StablePropKind, HTMLCanvasElement>();
const BIOME_CACHE = new Map<string, HTMLCanvasElement>();
const DATA_URL_CACHE = new Map<string, string>();
const FENCE_AUTOTILE_BASE = new Map<string, HTMLCanvasElement>();
const FENCE_AUTOTILE_BIOME = new Map<string, HTMLCanvasElement>();
const FENCE_AUTOTILE_URLS = new Map<string, string>();
const GATE_LANTERN_BASE = new Map<string, HTMLCanvasElement>();
const GATE_LANTERN_BIOME = new Map<string, HTMLCanvasElement>();
const GATE_LANTERN_URLS = new Map<string, string>();

const AUTOTILE_TILE_PX = 64;

interface CenitalFenceKit {
  post: HTMLCanvasElement;
  armN: HTMLCanvasElement;
  armS: HTMLCanvasElement;
  armW: HTMLCanvasElement;
  armE: HTMLCanvasElement;
}

interface CenitalLanternKit {
  front: HTMLCanvasElement;
  sideLeft: HTMLCanvasElement;
  sideRight: HTMLCanvasElement;
}

const FENCE_KITS: { intact?: CenitalFenceKit; abandoned?: CenitalFenceKit } = {};
const LANTERN_KITS: { intact?: CenitalLanternKit; abandoned?: CenitalLanternKit } = {};

let loadStarted = false;
let stableSpriteVersion = 0;
const listeners = new Set<() => void>();

interface StableBiomeTintSpec {
  r: number;
  g: number;
  b: number;
  overlay: string;
  overlayAlpha: number;
}

const STABLE_BIOME_TINT: Record<WallThemeId, StableBiomeTintSpec> = {
  moss: { r: 1.0, g: 1.0, b: 0.96, overlay: '#4ade80', overlayAlpha: 0.04 },
  stone: { r: 0.84, g: 0.86, b: 0.9, overlay: '#94a3b8', overlayAlpha: 0.22 },
  sandstone: { r: 1.12, g: 0.97, b: 0.72, overlay: '#f59e0b', overlayAlpha: 0.2 },
  ice: { r: 0.76, g: 0.96, b: 1.22, overlay: '#bae6fd', overlayAlpha: 0.34 },
  coral: { r: 0.86, g: 0.98, b: 1.02, overlay: '#22d3ee', overlayAlpha: 0.22 },
  volcanic: { r: 0.74, g: 0.56, b: 0.5, overlay: '#ea580c', overlayAlpha: 0.24 },
  obsidian: { r: 0.66, g: 0.6, b: 0.84, overlay: '#6366f1', overlayAlpha: 0.32 },
};

function notifyListeners(): void {
  stableSpriteVersion += 1;
  BIOME_CACHE.clear();
  DATA_URL_CACHE.clear();
  FENCE_AUTOTILE_BIOME.clear();
  FENCE_AUTOTILE_URLS.clear();
  GATE_LANTERN_BIOME.clear();
  GATE_LANTERN_URLS.clear();
  for (const fn of listeners) {
    try {
      fn();
    } catch {
      // Ignore subscriber errors
    }
  }
}

export function getStableSpriteVersion(): number {
  return stableSpriteVersion;
}

export function subscribeStableSpritesReady(listener: () => void): () => void {
  ensureStableSpritesLoaded();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function stripMagentaChromaStrict(data: Uint8ClampedArray, w: number, h: number): void {
  const visited = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let head = 0;
  let tail = 0;

  const isSeedMagenta = (idx: number): boolean => {
    const r = data[idx];
    const g = data[idx + 1];
    const b = data[idx + 2];
    return r >= 170 && b >= 170 && g <= 95 && r - g >= 90 && b - g >= 90;
  };

  const isExpandMagenta = (idx: number): boolean => {
    const r = data[idx];
    const g = data[idx + 1];
    const b = data[idx + 2];
    return r >= 110 && b >= 110 && g <= 115 && r - g >= 45 && b - g >= 45 && Math.abs(r - b) <= 95;
  };

  const pushIfSeed = (x: number, y: number): void => {
    const p = y * w + x;
    if (visited[p]) return;
    if (isSeedMagenta(p * 4)) {
      visited[p] = 1;
      queue[tail++] = p;
    }
  };

  for (let x = 0; x < w; x++) {
    pushIfSeed(x, 0);
    pushIfSeed(x, h - 1);
  }
  for (let y = 0; y < h; y++) {
    pushIfSeed(0, y);
    pushIfSeed(w - 1, y);
  }

  while (head < tail) {
    const p = queue[head++];
    data[p * 4 + 3] = 0;
    const x = p % w;
    const y = (p - x) / w;
    if (x > 0 && !visited[p - 1] && isExpandMagenta((p - 1) * 4)) {
      visited[p - 1] = 1;
      queue[tail++] = p - 1;
    }
    if (x + 1 < w && !visited[p + 1] && isExpandMagenta((p + 1) * 4)) {
      visited[p + 1] = 1;
      queue[tail++] = p + 1;
    }
    if (y > 0 && !visited[p - w] && isExpandMagenta((p - w) * 4)) {
      visited[p - w] = 1;
      queue[tail++] = p - w;
    }
    if (y + 1 < h && !visited[p + w] && isExpandMagenta((p + w) * 4)) {
      visited[p + w] = 1;
      queue[tail++] = p + w;
    }
  }

  // Strict interior chroma hole removal (fence rail gaps, broken roofs, tool racks, wagon wheel spokes)
  for (let p = 0; p < w * h; p++) {
    const idx = p * 4;
    if (data[idx + 3] === 0) continue;
    const r = data[idx];
    const g = data[idx + 1];
    const b = data[idx + 2];
    if (r >= 200 && b >= 200 && g <= 65 && Math.abs(r - b) <= 45) {
      data[idx + 3] = 0;
    } else if (r >= 150 && b >= 150 && g <= 80 && r - g >= 85 && b - g >= 85 && Math.abs(r - b) <= 50) {
      data[idx + 3] = 0;
    }
  }

  // Fringe suppression for pixels bordering transparency
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const p = y * w + x;
      const idx = p * 4;
      if (data[idx + 3] === 0) continue;
      const adjTransparent =
        data[(p - 1) * 4 + 3] === 0 ||
        data[(p + 1) * 4 + 3] === 0 ||
        data[(p - w) * 4 + 3] === 0 ||
        data[(p + w) * 4 + 3] === 0;
      if (!adjTransparent) continue;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];
      if (r > g + 30 && b > g + 30 && Math.abs(r - b) <= 75) {
        data[idx] = g;
        data[idx + 2] = g;
        data[idx + 3] = Math.round(data[idx + 3] * 0.35);
      }
    }
  }
}

function bakeCropRect(
  fullCanvas: HTMLCanvasElement,
  fullData: Uint8ClampedArray,
  sw: number,
  sh: number,
  rect: CropRectNorm,
  maxDim: number
): HTMLCanvasElement | null {
  const sx0 = Math.max(0, Math.floor(rect.x * sw));
  const sy0 = Math.max(0, Math.floor(rect.y * sh));
  const sx1 = Math.min(sw, Math.ceil((rect.x + rect.w) * sw));
  const sy1 = Math.min(sh, Math.ceil((rect.y + rect.h) * sh));

  let minX = sx1;
  let minY = sy1;
  let maxX = sx0 - 1;
  let maxY = sy0 - 1;
  for (let y = sy0; y < sy1; y++) {
    for (let x = sx0; x < sx1; x++) {
      if (fullData[(y * sw + x) * 4 + 3] >= 24) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < minX || maxY < minY) return null;

  const bw = maxX - minX + 1;
  const bh = maxY - minY + 1;
  const scale = Math.min(1, maxDim / Math.max(bw, bh));
  const outW = Math.max(1, Math.round(bw * scale));
  const outH = Math.max(1, Math.round(bh * scale));
  const baked = document.createElement('canvas');
  baked.width = outW;
  baked.height = outH;
  const bCtx = baked.getContext('2d');
  if (!bCtx) return null;
  bCtx.imageSmoothingEnabled = false;
  bCtx.drawImage(fullCanvas, minX, minY, bw, bh, 0, 0, outW, outH);
  return baked;
}

function bakeSheet(img: HTMLImageElement, crops: Partial<Record<StablePropKind, CropRectNorm>>): void {
  const sw = img.naturalWidth;
  const sh = img.naturalHeight;
  if (sw <= 0 || sh <= 0) return;

  const fullCanvas = document.createElement('canvas');
  fullCanvas.width = sw;
  fullCanvas.height = sh;
  const fCtx = fullCanvas.getContext('2d');
  if (!fCtx) return;

  fCtx.imageSmoothingEnabled = false;
  fCtx.drawImage(img, 0, 0);
  const imgData = fCtx.getImageData(0, 0, sw, sh);
  stripMagentaChromaStrict(imgData.data, sw, sh);
  fCtx.putImageData(imgData, 0, 0);

  for (const [kind, rect] of Object.entries(crops) as Array<[StablePropKind, CropRectNorm]>) {
    const baked = bakeCropRect(fullCanvas, imgData.data, sw, sh, rect, 96);
    if (baked) BAKED_CACHE.set(kind, baked);
  }
  notifyListeners();
}

function createCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] | null {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.imageSmoothingEnabled = false;
  return [c, ctx];
}

function cropOpaqueCanvas(
  srcCanvas: HTMLCanvasElement,
  srcData: Uint8ClampedArray,
  sw: number,
  sh: number,
  rect: CropRectNorm
): HTMLCanvasElement | null {
  const sx0 = Math.max(0, Math.floor(rect.x * sw));
  const sy0 = Math.max(0, Math.floor(rect.y * sh));
  const sx1 = Math.min(sw, Math.ceil((rect.x + rect.w) * sw));
  const sy1 = Math.min(sh, Math.ceil((rect.y + rect.h) * sh));
  let minX = sx1;
  let minY = sy1;
  let maxX = sx0 - 1;
  let maxY = sy0 - 1;
  for (let y = sy0; y < sy1; y++) {
    for (let x = sx0; x < sx1; x++) {
      if (srcData[(y * sw + x) * 4 + 3] >= 24) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < minX || maxY < minY) return null;
  const bw = maxX - minX + 1;
  const bh = maxY - minY + 1;
  const pair = createCanvas(bw, bh);
  if (!pair) return null;
  pair[1].drawImage(srcCanvas, minX, minY, bw, bh, 0, 0, bw, bh);
  return pair[0];
}

function sliceCanvas(src: HTMLCanvasElement, x: number, y: number, w: number, h: number): HTMLCanvasElement | null {
  const sx = Math.max(0, Math.floor(x));
  const sy = Math.max(0, Math.floor(y));
  const sw = Math.min(src.width - sx, Math.max(1, Math.round(w)));
  const sh = Math.min(src.height - sy, Math.max(1, Math.round(h)));
  if (sw <= 0 || sh <= 0) return null;
  const pair = createCanvas(sw, sh);
  if (!pair) return null;
  pair[1].drawImage(src, sx, sy, sw, sh, 0, 0, sw, sh);
  return pair[0];
}

function mirrorHorizontal(src: HTMLCanvasElement): HTMLCanvasElement | null {
  const pair = createCanvas(src.width, src.height);
  if (!pair) return null;
  const [c, ctx] = pair;
  ctx.translate(c.width, 0);
  ctx.scale(-1, 1);
  ctx.drawImage(src, 0, 0);
  return c;
}

function extractHorizontalArms(horiz: HTMLCanvasElement): { armW: HTMLCanvasElement; armE: HTMLCanvasElement } | null {
  const ctx = horiz.getContext('2d');
  if (!ctx) return null;
  const w = horiz.width;
  const h = horiz.height;
  const data = ctx.getImageData(0, 0, w, h).data;
  const colHeights = new Int32Array(w);
  let maxH = 0;
  for (let x = 0; x < w; x++) {
    let minY = h;
    let maxY = -1;
    for (let y = 0; y < h; y++) {
      if (data[(y * w + x) * 4 + 3] >= 24) {
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
    const span = maxY >= minY ? maxY - minY + 1 : 0;
    colHeights[x] = span;
    if (span > maxH) maxH = span;
  }
  // Locate the central post region (columns noticeably taller than the horizontal beam)
  const postThreshold = Math.max(1, Math.floor(maxH * 0.78));
  let postL = Math.floor(w * 0.35);
  let postR = Math.ceil(w * 0.65);
  let found = false;
  for (let x = Math.floor(w * 0.2); x < Math.ceil(w * 0.8); x++) {
    if (colHeights[x] >= postThreshold) {
      if (!found) {
        postL = x;
        found = true;
      }
      postR = x;
    }
  }
  const armW = sliceCanvas(horiz, 0, 0, Math.max(1, postL - 2), h);
  const armE = sliceCanvas(horiz, Math.min(w - 1, postR + 3), 0, Math.max(1, w - (postR + 3)), h);
  if (!armW || !armE) return null;
  // Tight-crop vertical alpha bounds of each arm so beams center cleanly
  return {
    armW: trimCanvasAlpha(armW) ?? armW,
    armE: trimCanvasAlpha(armE) ?? armE,
  };
}

function extractVerticalArms(vert: HTMLCanvasElement): { armN: HTMLCanvasElement; armS: HTMLCanvasElement } | null {
  const ctx = vert.getContext('2d');
  if (!ctx) return null;
  const w = vert.width;
  const h = vert.height;
  const data = ctx.getImageData(0, 0, w, h).data;
  const rowWidths = new Int32Array(h);
  let maxW = 0;
  for (let y = 0; y < h; y++) {
    let minX = w;
    let maxX = -1;
    for (let x = 0; x < w; x++) {
      if (data[(y * w + x) * 4 + 3] >= 24) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
      }
    }
    const span = maxX >= minX ? maxX - minX + 1 : 0;
    rowWidths[y] = span;
    if (span > maxW) maxW = span;
  }
  const postThreshold = Math.max(1, Math.floor(maxW * 0.78));
  let postT = Math.floor(h * 0.35);
  let postB = Math.ceil(h * 0.65);
  let found = false;
  for (let y = Math.floor(h * 0.2); y < Math.ceil(h * 0.8); y++) {
    if (rowWidths[y] >= postThreshold) {
      if (!found) {
        postT = y;
        found = true;
      }
      postB = y;
    }
  }
  const armN = sliceCanvas(vert, 0, 0, w, Math.max(1, postT - 2));
  const armS = sliceCanvas(vert, 0, Math.min(h - 1, postB + 3), w, Math.max(1, h - (postB + 3)));
  if (!armN || !armS) return null;
  return {
    armN: trimCanvasAlpha(armN) ?? armN,
    armS: trimCanvasAlpha(armS) ?? armS,
  };
}

function trimCanvasAlpha(src: HTMLCanvasElement): HTMLCanvasElement | null {
  const ctx = src.getContext('2d');
  if (!ctx) return null;
  const w = src.width;
  const h = src.height;
  const data = ctx.getImageData(0, 0, w, h).data;
  let minX = w;
  let minY = h;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (data[(y * w + x) * 4 + 3] >= 24) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < minX || maxY < minY) return null;
  return sliceCanvas(src, minX, minY, maxX - minX + 1, maxY - minY + 1);
}

function bakeFenceAutotileSheet(img: HTMLImageElement, style: 'intact' | 'abandoned'): void {
  const sw = img.naturalWidth;
  const sh = img.naturalHeight;
  if (sw <= 0 || sh <= 0) return;

  const fullPair = createCanvas(sw, sh);
  if (!fullPair) return;
  const [fullCanvas, fCtx] = fullPair;
  fCtx.drawImage(img, 0, 0);
  const imgData = fCtx.getImageData(0, 0, sw, sh);
  stripMagentaChromaStrict(imgData.data, sw, sh);
  fCtx.putImageData(imgData, 0, 0);

  // Row 1 holds the 4 canonical cenital pieces: Col 0 = post, Col 1 = horizontal E+W, Col 2 = vertical N+S
  const postCell = style === 'intact' ? { x: 0.01, y: 0.02, w: 0.21, h: 0.46 } : { x: 0.01, y: 0.02, w: 0.20, h: 0.46 };
  const horizCell = style === 'intact' ? { x: 0.22, y: 0.02, w: 0.30, h: 0.46 } : { x: 0.20, y: 0.02, w: 0.36, h: 0.46 };
  const vertCell = style === 'intact' ? { x: 0.52, y: 0.0, w: 0.21, h: 0.50 } : { x: 0.56, y: 0.0, w: 0.20, h: 0.49 };

  const post = cropOpaqueCanvas(fullCanvas, imgData.data, sw, sh, postCell);
  const horiz = cropOpaqueCanvas(fullCanvas, imgData.data, sw, sh, horizCell);
  const vert = cropOpaqueCanvas(fullCanvas, imgData.data, sw, sh, vertCell);
  if (!post || !horiz || !vert) return;

  const hArms = extractHorizontalArms(horiz);
  const vArms = extractVerticalArms(vert);
  if (!hArms || !vArms) return;

  FENCE_KITS[style] = {
    post,
    armN: vArms.armN,
    armS: vArms.armS,
    armW: hArms.armW,
    armE: hArms.armE,
  };
  // Rebuild cached autotiles & lantern composites for this style
  rebuildFenceComposites(style);
  notifyListeners();
}

function extractFrontLantern(postWithLantern: HTMLCanvasElement): HTMLCanvasElement | null {
  const ctx = postWithLantern.getContext('2d');
  if (!ctx) return null;
  const w = postWithLantern.width;
  const h = postWithLantern.height;
  const srcData = ctx.getImageData(0, 0, w, h);
  const pair = createCanvas(w, h);
  if (!pair) return null;
  const [out, oCtx] = pair;
  const outImg = oCtx.createImageData(w, h);
  const sd = srcData.data;
  const od = outImg.data;
  const hookStartY = Math.floor(h * 0.33);
  const domeStartY = Math.floor(h * 0.55);
  const hookMinX = Math.floor(w * 0.33);
  const hookMaxX = Math.ceil(w * 0.67);

  for (let y = hookStartY; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (y < domeStartY && (x < hookMinX || x > hookMaxX)) continue;
      const idx = (y * w + x) * 4;
      if (sd[idx + 3] < 24) continue;
      od[idx] = sd[idx];
      od[idx + 1] = sd[idx + 1];
      od[idx + 2] = sd[idx + 2];
      od[idx + 3] = sd[idx + 3];
    }
  }
  oCtx.putImageData(outImg, 0, 0);
  return trimCanvasAlpha(out);
}

function extractSideLantern(
  vertWithLantern: HTMLCanvasElement,
  side: 'left' | 'right'
): HTMLCanvasElement | null {
  const ctx = vertWithLantern.getContext('2d');
  if (!ctx) return null;
  const w = vertWithLantern.width;
  const h = vertWithLantern.height;
  const data = ctx.getImageData(0, 0, w, h).data;
  // Find the continuous vertical wooden beam column spanning near top and bottom
  const topY = Math.floor(h * 0.08);
  const botY = Math.floor(h * 0.92);
  let beamL = w;
  let beamR = -1;
  for (let x = 0; x < w; x++) {
    let topOpaque = false;
    let botOpaque = false;
    for (let y = 0; y <= topY; y++) {
      if (data[(y * w + x) * 4 + 3] >= 24) topOpaque = true;
    }
    for (let y = botY; y < h; y++) {
      if (data[(y * w + x) * 4 + 3] >= 24) botOpaque = true;
    }
    if (topOpaque && botOpaque) {
      if (x < beamL) beamL = x;
      if (x > beamR) beamR = x;
    }
  }
  if (beamR < beamL) return null;
  // Include a few pixels inside the post border so the iron bracket joins solidly onto the wood post
  const raw =
    side === 'left'
      ? sliceCanvas(vertWithLantern, 0, Math.floor(h * 0.2), Math.max(1, beamL + 3), Math.ceil(h * 0.65))
      : sliceCanvas(
          vertWithLantern,
          Math.max(0, beamR - 3),
          Math.floor(h * 0.2),
          Math.max(1, w - (beamR - 3)),
          Math.ceil(h * 0.65)
        );
  if (!raw) return null;
  return trimCanvasAlpha(raw);
}

function bakeLanternFenceSheet(img: HTMLImageElement): void {
  const sw = img.naturalWidth;
  const sh = img.naturalHeight;
  if (sw <= 0 || sh <= 0) return;

  const fullPair = createCanvas(sw, sh);
  if (!fullPair) return;
  const [fullCanvas, fCtx] = fullPair;
  fCtx.drawImage(img, 0, 0);
  const imgData = fCtx.getImageData(0, 0, sw, sh);
  stripMagentaChromaStrict(imgData.data, sw, sh);
  fCtx.putImageData(imgData, 0, 0);

  // Strict inner inset per cell avoids the sheet's thin grid divider lines
  const intactIso = cropOpaqueCanvas(fullCanvas, imgData.data, sw, sh, { x: 0.02, y: 0.02, w: 0.21, h: 0.45 });
  const intactVert = cropOpaqueCanvas(fullCanvas, imgData.data, sw, sh, { x: 0.77, y: 0.015, w: 0.21, h: 0.465 });
  const abanIso = cropOpaqueCanvas(fullCanvas, imgData.data, sw, sh, { x: 0.02, y: 0.525, w: 0.21, h: 0.45 });
  const abanVert = cropOpaqueCanvas(fullCanvas, imgData.data, sw, sh, { x: 0.77, y: 0.52, w: 0.21, h: 0.465 });

  if (intactIso && intactVert) {
    const front = extractFrontLantern(intactIso);
    const sideLeft = extractSideLantern(intactVert, 'left');
    const sideRight = sideLeft ? mirrorHorizontal(sideLeft) : null;
    if (front && sideLeft && sideRight) {
      LANTERN_KITS.intact = { front, sideLeft, sideRight };
    }
  }
  if (abanIso && abanVert) {
    const front = extractFrontLantern(abanIso);
    const sideRight = extractSideLantern(abanVert, 'right');
    const sideLeft = sideRight ? mirrorHorizontal(sideRight) : null;
    if (front && sideLeft && sideRight) {
      LANTERN_KITS.abandoned = { front, sideLeft, sideRight };
    }
  }
  rebuildFenceComposites('intact');
  rebuildFenceComposites('abandoned');
  notifyListeners();
}

function buildFenceAutotileCanvas(style: 'intact' | 'abandoned', mask: number): HTMLCanvasElement | null {
  const kit = FENCE_KITS[style];
  if (!kit) return null;
  const pair = createCanvas(AUTOTILE_TILE_PX, AUTOTILE_TILE_PX);
  if (!pair) return null;
  const [canvas, ctx] = pair;
  const S = AUTOTILE_TILE_PX;
  const beamThick = 18;
  const beamMin = Math.round((S - beamThick) / 2); // 23
  const postW = 24;
  const postH = 24;
  const postX = Math.round((S - postW) / 2); // 20
  const postY = Math.round((S - postH) / 2); // 20

  const hasN = (mask & FENCE_DIR_N) !== 0;
  const hasE = (mask & FENCE_DIR_E) !== 0;
  const hasS = (mask & FENCE_DIR_S) !== 0;
  const hasW = (mask & FENCE_DIR_W) !== 0;

  // Draw real cenital beam arms flush to tile edges with 3px overlap behind the central post cap
  if (hasN) ctx.drawImage(kit.armN, beamMin, 0, beamThick, postY + 3);
  if (hasS) ctx.drawImage(kit.armS, beamMin, postY + postH - 3, beamThick, S - (postY + postH - 3));
  if (hasW) ctx.drawImage(kit.armW, 0, beamMin, postX + 3, beamThick);
  if (hasE) ctx.drawImage(kit.armE, postX + postW - 3, beamMin, S - (postX + postW - 3), beamThick);

  // Draw the real square wooden post cap centered on top (slight south rim when not continuing south)
  const postDrawH = hasS ? postH : Math.min(S - postY, Math.round(postH * 1.18));
  ctx.drawImage(kit.post, postX, postY, postW, postDrawH);
  return canvas;
}

function buildGateLanternCanvas(style: 'intact' | 'abandoned', mask: number): HTMLCanvasElement | null {
  const fence = buildFenceAutotileCanvas(style, mask);
  if (!fence) return null;
  const lKit = LANTERN_KITS[style];
  if (!lKit) return fence;

  const pair = createCanvas(AUTOTILE_TILE_PX, AUTOTILE_TILE_PX);
  if (!pair) return null;
  const [canvas, ctx] = pair;
  ctx.drawImage(fence, 0, 0);

  const hasS = (mask & FENCE_DIR_S) !== 0;
  const hasW = (mask & FENCE_DIR_W) !== 0;
  const hasE = (mask & FENCE_DIR_E) !== 0;
  const S = AUTOTILE_TILE_PX;

  // Mount lantern directly onto the fence post using the clearest open side so it never blocks beams
  if (hasS && !hasW) {
    // Side bracket attached firmly to west face of vertical/east-corner post
    const lSprite = lKit.sideLeft;
    const targetH = 30;
    const targetW = Math.round((lSprite.width / Math.max(1, lSprite.height)) * targetH);
    const dx = Math.max(0, 23 - targetW);
    const dy = Math.round((S - targetH) / 2 + 2);
    ctx.drawImage(lSprite, dx, dy, targetW, targetH);
  } else if (hasS && !hasE) {
    // Side bracket attached firmly to east face of west-corner post
    const lSprite = lKit.sideRight;
    const targetH = 30;
    const targetW = Math.round((lSprite.width / Math.max(1, lSprite.height)) * targetH);
    const dx = Math.min(S - targetW, 41);
    const dy = Math.round((S - targetH) / 2 + 2);
    ctx.drawImage(lSprite, dx, dy, targetW, targetH);
  } else {
    // Front/south hanging lantern mounted directly onto the central wooden post face
    const lSprite = lKit.front;
    const targetW = 24;
    const targetH = Math.round((lSprite.height / Math.max(1, lSprite.width)) * targetW);
    const dx = Math.round((S - targetW) / 2);
    const dy = Math.min(S - targetH, 30);
    ctx.drawImage(lSprite, dx, dy, targetW, targetH);
  }
  return canvas;
}

function rebuildFenceComposites(style: 'intact' | 'abandoned'): void {
  const prefix = style === 'abandoned' ? '1' : '0';
  for (let mask = 0; mask < 16; mask++) {
    const k = `${prefix}|${mask}`;
    const fc = buildFenceAutotileCanvas(style, mask);
    if (fc) FENCE_AUTOTILE_BASE.set(k, fc);
    const gc = buildGateLanternCanvas(style, mask);
    if (gc) GATE_LANTERN_BASE.set(k, gc);
  }
}

export function ensureStableSpritesLoaded(): void {
  if (loadStarted || typeof Image === 'undefined' || typeof document === 'undefined') return;
  loadStarted = true;

  const propSpecs: Array<{ src: string; crops: Partial<Record<StablePropKind, CropRectNorm>> }> = [
    { src: stablesIntactSheetUrl, crops: INTACT_CROPS },
    { src: stablesAbandonedSheetUrl, crops: ABANDONED_CROPS },
  ];

  for (const spec of propSpecs) {
    const img = new Image();
    const process = () => {
      try {
        bakeSheet(img, spec.crops);
      } catch {
        // Ignore decode failure
      }
    };
    img.onload = process;
    img.src = spec.src;
    if (img.complete && img.naturalWidth > 0) process();
  }

  const fenceSpecs: Array<{ src: string; style: 'intact' | 'abandoned' }> = [
    { src: stablesFenceIntactUrl, style: 'intact' },
    { src: stablesFenceAbandonedUrl, style: 'abandoned' },
  ];
  for (const spec of fenceSpecs) {
    const img = new Image();
    const process = () => {
      try {
        bakeFenceAutotileSheet(img, spec.style);
      } catch {
        // Ignore decode failure
      }
    };
    img.onload = process;
    img.src = spec.src;
    if (img.complete && img.naturalWidth > 0) process();
  }

  const lanternImg = new Image();
  const processLantern = () => {
    try {
      bakeLanternFenceSheet(lanternImg);
    } catch {
      // Ignore decode failure
    }
  };
  lanternImg.onload = processLantern;
  lanternImg.src = stablesLanternFenceUrl;
  if (lanternImg.complete && lanternImg.naturalWidth > 0) processLantern();
}

export function getStablePropSprite(kind: StablePropKind, wallTheme?: WallThemeId): HTMLCanvasElement | null {
  ensureStableSpritesLoaded();
  if (isFencePropKind(kind)) {
    const broken = isBrokenStablePropKind(kind);
    const mask = kind === 'fence_v' || kind === 'fence_v_broken' ? FENCE_DIR_N | FENCE_DIR_S : FENCE_DIR_E | FENCE_DIR_W;
    const auto = getFenceAutotileSprite(mask, broken, wallTheme);
    if (auto) return auto;
  }
  if (isGatePostPropKind(kind)) {
    const broken = isBrokenStablePropKind(kind);
    const auto = getGatePostLanternSprite(0, broken, wallTheme);
    if (auto) return auto;
  }
  const base = BAKED_CACHE.get(kind);
  if (!base) return null;
  if (!wallTheme || wallTheme === 'moss') return base;
  return getBiomeStableSprite(kind, base, wallTheme);
}

function applyBiomeTintToCanvas(
  cache: Map<string, HTMLCanvasElement>,
  cacheKey: string,
  source: HTMLCanvasElement,
  wallTheme: WallThemeId | undefined,
  opts: { preserveWater?: boolean; preserveLanternGlow?: boolean }
): HTMLCanvasElement {
  if (!wallTheme || wallTheme === 'moss') return source;
  const spec = STABLE_BIOME_TINT[wallTheme];
  if (!spec) return source;
  const cached = cache.get(cacheKey);
  if (cached) return cached;
  try {
    const pair = createCanvas(source.width, source.height);
    if (!pair) return source;
    const [out, oCtx] = pair;
    oCtx.drawImage(source, 0, 0);
    const img = oCtx.getImageData(0, 0, out.width, out.height);
    const d = img.data;
    const ovR = parseInt(spec.overlay.slice(1, 3), 16) || 0;
    const ovG = parseInt(spec.overlay.slice(3, 5), 16) || 0;
    const ovB = parseInt(spec.overlay.slice(5, 7), 16) || 0;
    const oa = spec.overlayAlpha;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] === 0) continue;
      const r = d[i];
      const g = d[i + 1];
      const b = d[i + 2];
      // Preserve crisp dark pixel outlines, clean blue water in troughs, and warm lantern flames
      if (r + g + b < 95) continue;
      if (opts.preserveWater && b > r + 28 && b > g - 15) continue;
      if (opts.preserveLanternGlow && r > 175 && g > 105 && b < 128) continue;
      const tr = Math.max(0, Math.min(255, Math.round(r * spec.r)));
      const tg = Math.max(0, Math.min(255, Math.round(g * spec.g)));
      const tb = Math.max(0, Math.min(255, Math.round(b * spec.b)));
      d[i] = Math.round(tr * (1 - oa) + ovR * oa);
      d[i + 1] = Math.round(tg * (1 - oa) + ovG * oa);
      d[i + 2] = Math.round(tb * (1 - oa) + ovB * oa);
    }
    oCtx.putImageData(img, 0, 0);
    cache.set(cacheKey, out);
    return out;
  } catch {
    return source;
  }
}

function getBiomeStableSprite(
  kind: StablePropKind,
  source: HTMLCanvasElement,
  wallTheme?: WallThemeId
): HTMLCanvasElement {
  return applyBiomeTintToCanvas(BIOME_CACHE, `${kind}|${wallTheme ?? 'moss'}`, source, wallTheme, {
    preserveWater: kind === 'water_trough',
    preserveLanternGlow: kind === 'gate_post',
  });
}

function getFenceAutotileSprite(mask: number, broken: boolean, wallTheme?: WallThemeId): HTMLCanvasElement | null {
  ensureStableSpritesLoaded();
  const safeMask = mask & 15;
  const key = `${broken ? '1' : '0'}|${safeMask}`;
  const base = FENCE_AUTOTILE_BASE.get(key);
  if (!base) return null;
  return applyBiomeTintToCanvas(FENCE_AUTOTILE_BIOME, `${key}|${wallTheme ?? 'moss'}`, base, wallTheme, {});
}

function getGatePostLanternSprite(mask: number, broken: boolean, wallTheme?: WallThemeId): HTMLCanvasElement | null {
  ensureStableSpritesLoaded();
  const safeMask = mask & 15;
  const key = `${broken ? '1' : '0'}|${safeMask}`;
  const base = GATE_LANTERN_BASE.get(key);
  if (!base) return null;
  return applyBiomeTintToCanvas(GATE_LANTERN_BIOME, `${key}|${wallTheme ?? 'moss'}`, base, wallTheme, {
    preserveLanternGlow: !broken,
  });
}

export function getFenceAutotileDataUrl(mask: number, broken: boolean, wallTheme?: WallThemeId): string {
  const safeMask = mask & 15;
  const key = `${broken ? '1' : '0'}|${safeMask}|${wallTheme ?? 'moss'}`;
  const cached = FENCE_AUTOTILE_URLS.get(key);
  if (cached) return cached;
  const sprite = getFenceAutotileSprite(safeMask, broken, wallTheme);
  if (!sprite) return '';
  try {
    const url = sprite.toDataURL('image/png');
    FENCE_AUTOTILE_URLS.set(key, url);
    return url;
  } catch {
    return '';
  }
}

export function getGatePostLanternDataUrl(mask: number, broken: boolean, wallTheme?: WallThemeId): string {
  const safeMask = mask & 15;
  const key = `${broken ? '1' : '0'}|${safeMask}|${wallTheme ?? 'moss'}`;
  const cached = GATE_LANTERN_URLS.get(key);
  if (cached) return cached;
  const sprite = getGatePostLanternSprite(safeMask, broken, wallTheme);
  if (!sprite) return '';
  try {
    const url = sprite.toDataURL('image/png');
    GATE_LANTERN_URLS.set(key, url);
    return url;
  } catch {
    return '';
  }
}

export function getStablePropDataUrl(kind: StablePropKind, wallTheme?: WallThemeId): string {
  const key = `${kind}|${wallTheme ?? 'moss'}`;
  const cached = DATA_URL_CACHE.get(key);
  if (cached) return cached;
  const sprite = getStablePropSprite(kind, wallTheme);
  if (!sprite) return '';
  try {
    const url = sprite.toDataURL('image/png');
    DATA_URL_CACHE.set(key, url);
    return url;
  } catch {
    return '';
  }
}

const PROP_SCALE_BY_KIND: Record<
  StablePropKind,
  { wTiles: number; hTiles: number; anchorBottom?: boolean; fillBox?: boolean }
> = {
  fence_h: { wTiles: 1.14, hTiles: 0.96, anchorBottom: true },
  fence_v: { wTiles: 0.56, hTiles: 1.18, anchorBottom: true },
  water_trough: { wTiles: 1.06, hTiles: 0.88, anchorBottom: true },
  feed_trough: { wTiles: 1.06, hTiles: 0.88, anchorBottom: true },
  hay_bale: { wTiles: 0.98, hTiles: 0.98, anchorBottom: true },
  tool_rack: { wTiles: 1.04, hTiles: 1.06, anchorBottom: true },
  gate_post: { wTiles: 0.88, hTiles: 1.24, anchorBottom: true },
  saddle_stand: { wTiles: 1.02, hTiles: 1.0, anchorBottom: true },
  straw_bedding: { wTiles: 1.12, hTiles: 1.12, anchorBottom: false, fillBox: true },

  fence_h_broken: { wTiles: 1.14, hTiles: 0.96, anchorBottom: true },
  fence_v_broken: { wTiles: 0.58, hTiles: 1.18, anchorBottom: true },
  water_trough_dry: { wTiles: 1.06, hTiles: 0.88, anchorBottom: true },
  feed_trough_broken: { wTiles: 1.06, hTiles: 0.9, anchorBottom: true },
  hay_bale_rotten: { wTiles: 0.98, hTiles: 0.98, anchorBottom: true },
  tool_rack_abandoned: { wTiles: 1.04, hTiles: 1.06, anchorBottom: true },
  gate_post_broken: { wTiles: 0.88, hTiles: 1.24, anchorBottom: true },
  saddle_stand_broken: { wTiles: 1.02, hTiles: 1.0, anchorBottom: true },
  straw_bedding_rotten: { wTiles: 1.12, hTiles: 1.12, anchorBottom: false, fillBox: true },
};

function fitAspectSize(
  sprite: HTMLCanvasElement,
  boxW: number,
  boxH: number,
  fillBox = false
): { dw: number; dh: number } {
  if (fillBox || sprite.width <= 0 || sprite.height <= 0) {
    return { dw: boxW, dh: boxH };
  }
  const scale = Math.min(boxW / sprite.width, boxH / sprite.height);
  return {
    dw: sprite.width * scale,
    dh: sprite.height * scale,
  };
}

/**
 * Renders one layer ('ground' | 'low') of all stable establishments strictly using
 * baked real pixel-art sprites, naturally connecting fences, gate-post lanterns, and walls.
 */
export function drawStablesLayer2D(
  ctx: CanvasRenderingContext2D,
  stables: readonly StableEstablishment[],
  layer: 'ground' | 'low',
  options?: {
    runtimeStates?: ReadonlyMap<string, StablePropRuntimeState>;
    entityPositions?: readonly { x: number; y: number }[];
    animTimeMs?: number;
    wallTheme?: WallThemeId;
    wallThemes?: readonly (readonly (WallThemeId | null)[])[] | null;
    floorTheme?: WallThemeId;
    floorThemes?: readonly (readonly (WallThemeId | null)[])[] | null;
    accessMask?: Uint8Array | null;
    gridW?: number;
    tiles?: readonly (readonly TileType[])[];
    visBounds?: { minX: number; minY: number; maxX: number; maxY: number } | null;
  }
): void {
  if (stables.length === 0) return;
  ensureStableSpritesLoaded();

  const runtimeStates = options?.runtimeStates;
  const animTimeMs = options?.animTimeMs ?? 0;
  const accessMask = options?.accessMask ?? null;
  const gridW = options?.gridW ?? 0;
  const gridH = accessMask && gridW > 0 ? Math.floor(accessMask.length / gridW) : 0;
  const tiles = options?.tiles;
  const wallThemes = options?.wallThemes ?? null;
  const floorThemes = options?.floorThemes ?? null;
  const vb = options?.visBounds ?? null;

  const isTileVisible = (gx: number, gy: number): boolean => {
    if (vb) {
      const wx = gx * TILE_SIZE;
      const wy = gy * TILE_SIZE;
      if (wx + TILE_SIZE < vb.minX || wx > vb.maxX || wy + TILE_SIZE < vb.minY || wy > vb.maxY) {
        return false;
      }
    }
    return isTileMaskAccessible(accessMask, gridW, gridH, gx, gy);
  };

  ctx.save();
  ctx.imageSmoothingEnabled = false;

  // Build unified lookup of live connectable fence/gate-post tiles across ALL stables so adjacent pieces join seamlessly
  const connectableKeys = new Set<string>();
  if (layer === 'low') {
    for (const est of stables) {
      for (const p of est.props) {
        if (STABLE_PROP_DEFS[p.kind].layer !== 'low') continue;
        const rt = runtimeStates?.get(`${p.gx},${p.gy}`);
        if (rt?.damageState === 'destroyed') continue;
        const activeKind = rt ? rt.kind : p.kind;
        if (isFenceConnectablePropKind(activeKind)) {
          connectableKeys.add(`${p.gx},${p.gy}`);
        }
      }
    }
  }
  const hasConnectableAt = (gx: number, gy: number) => connectableKeys.has(`${gx},${gy}`);

  const drawFittedPropAt = (
    kind: StablePropKind,
    gx: number,
    gy: number,
    propTheme?: WallThemeId,
    shiftX = 0,
    shiftY = 0
  ) => {
    const raw = BAKED_CACHE.get(kind);
    if (!raw) return;
    const sprite = getBiomeStableSprite(kind, raw, propTheme);
    const spec = PROP_SCALE_BY_KIND[kind];
    const { dw, dh } = fitAspectSize(sprite, spec.wTiles * TILE_SIZE, spec.hTiles * TILE_SIZE, spec.fillBox);
    const dx = gx * TILE_SIZE + (TILE_SIZE - dw) / 2 + shiftX;
    const dy = (spec.anchorBottom ? (gy + 1) * TILE_SIZE - dh + 2 : gy * TILE_SIZE + (TILE_SIZE - dh) / 2) + shiftY;
    ctx.drawImage(sprite, dx, dy, dw, dh);
  };

  for (const est of stables) {
    const isSyntheticManual = est.id === 'manual_stable_props';
    const estTheme = isSyntheticManual
      ? (options?.wallTheme ?? 'moss')
      : resolveStableLocalBiome(est, wallThemes, floorThemes, options?.wallTheme);
    const resolvePropTheme = (gx: number, gy: number): WallThemeId =>
      isSyntheticManual
        ? resolveLocalBiomeAt(gx, gy, wallThemes, floorThemes, options?.wallTheme)
        : estTheme;

    // 1. Ground straw bedding & biome-compatible abandoned floor flora
    if (layer === 'ground') {
      for (const p of est.props) {
        if (STABLE_PROP_DEFS[p.kind].layer !== 'ground') continue;
        if (!isTileVisible(p.gx, p.gy)) continue;
        drawFittedPropAt(p.kind, p.gx, p.gy, resolvePropTheme(p.gx, p.gy));
      }
      if (est.biomeProps.length > 0) {
        const bpArr = est.biomeProps.map((bp) => ({ gx: bp.gx, gy: bp.gy, kind: bp.kind, variant: 0 }));
        const propOpts = {
          wallTheme: estTheme,
          wallThemes,
          floorTheme: estTheme,
          floorThemes,
          visBounds: vb,
        };
        drawMapProps2D(ctx, bpArr, 'ground', animTimeMs, accessMask, gridW, propOpts);
      }
      continue;
    }

    // 2. Standing naturally-connected fences, gate-post lanterns, troughs, hay bales, tool racks, saddle stands & low flora
    for (const p of est.props) {
      if (STABLE_PROP_DEFS[p.kind].layer !== 'low') continue;
      if (!isTileVisible(p.gx, p.gy)) continue;
      const key = `${p.gx},${p.gy}`;
      const rt = runtimeStates?.get(key);
      if (rt?.damageState === 'destroyed') continue;
      const activeKind = rt ? rt.kind : p.kind;
      const propTheme = resolvePropTheme(p.gx, p.gy);

      if (isFencePropKind(activeKind) || isGatePostPropKind(activeKind)) {
        const mask = resolveFenceConnectionMask(p.gx, p.gy, hasConnectableAt, tiles);
        const broken = isBrokenStablePropKind(activeKind);
        const cenital = isGatePostPropKind(activeKind)
          ? getGatePostLanternSprite(mask, broken, propTheme)
          : getFenceAutotileSprite(mask, broken, propTheme);
        if (cenital) {
          ctx.drawImage(cenital, p.gx * TILE_SIZE, p.gy * TILE_SIZE, TILE_SIZE, TILE_SIZE);
          continue;
        }
        drawFittedPropAt(activeKind, p.gx, p.gy, propTheme);
        continue;
      }

      drawFittedPropAt(activeKind, p.gx, p.gy, propTheme);
    }
    if (est.biomeProps.length > 0) {
      const bpArr = est.biomeProps.map((bp) => ({ gx: bp.gx, gy: bp.gy, kind: bp.kind, variant: 0 }));
      const propOpts = {
        wallTheme: estTheme,
        wallThemes,
        floorTheme: estTheme,
        floorThemes,
        visBounds: vb,
      };
      drawMapProps2D(ctx, bpArr, 'low', animTimeMs, accessMask, gridW, propOpts);
    }
  }

  ctx.restore();
}
