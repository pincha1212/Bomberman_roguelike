import { MAP_PROPS_CATALOG, type MapProp, type MapPropKind } from '../game/mapProps';
import { TILE_SIZE } from '../game/types';
import {
  ANIM_BRAZIER_LAVA_PATH,
  ANIM_FLAGS_SHEET_PATH,
  ANIM_LANTERN_STRIP_PATH,
} from './spriteManifest';

export const PROPS_SHEET_A_PATH = 'assets/sprites/props_sheet_a.jpg';
export const PROPS_SHEET_B_PATH = 'assets/sprites/props_sheet_b.jpg';

const SHEET_A_LAYOUT: readonly MapPropKind[] = [
  'bush',
  'flowers',
  'mushroom',
  'log',
  'stump',
  'cactus',
  'pillar_broken',
  'cracked_slab',
  'banner',
  'bone_pile',
];

const SHEET_B_LAYOUT: readonly MapPropKind[] = [
  'coral_shell',
  'lantern',
  'brazier',
  'crystal',
  'lava_vent',
  'mine_sign',
  'barrel_deco',
  'crate_small',
  'flag_red',
  'flag_blue',
];

const SHEET_COLS = 5;
const SHEET_ROWS = 2;
const PROP_BAKED_SIZE = 64;

const spriteCache = new Map<MapPropKind, HTMLCanvasElement>();
const animFramesCache = new Map<MapPropKind, HTMLCanvasElement[]>();
const dataUrlCache = new Map<MapPropKind, string>();
let emptyFallbackCanvas: HTMLCanvasElement | null = null;
let loadStarted = false;
let propSpriteVersion = 0;
const listeners = new Set<() => void>();

const ANIM_FRAME_MS: Partial<Record<MapPropKind, number>> = {
  brazier: 120,
  lava_vent: 175,
  lantern: 165,
  flag_red: 135,
  flag_blue: 135,
};

function notifyListeners(): void {
  propSpriteVersion += 1;
  dataUrlCache.clear();
  for (const fn of listeners) {
    try {
      fn();
    } catch {
      // Ignore subscriber errors
    }
  }
}

export function getPropSpriteVersion(): number {
  return propSpriteVersion;
}

export function subscribePropSpritesReady(listener: () => void): () => void {
  ensurePropSheetsLoaded();
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * Strips solid pure magenta (#FF00FF) chroma background from a pixel buffer via
 * border-seeded flood fill + 1-pass soft fringe suppression.
 */
function stripMagentaChroma(
  data: Uint8ClampedArray,
  w: number,
  h: number
): void {
  const visited = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let head = 0;
  let tail = 0;

  const isSeedMagenta = (idx: number): boolean => {
    const r = data[idx];
    const g = data[idx + 1];
    const b = data[idx + 2];
    return r >= 175 && b >= 175 && g <= 95 && r - g >= 95 && b - g >= 95;
  };

  const isExpandMagenta = (idx: number): boolean => {
    const r = data[idx];
    const g = data[idx + 1];
    const b = data[idx + 2];
    return r >= 115 && b >= 115 && g <= 115 && r - g >= 48 && b - g >= 48 && Math.abs(r - b) <= 95;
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

  // Light magenta fringe despill on pixels touching cleared background
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const p = y * w + x;
      const idx = p * 4;
      if (data[idx + 3] === 0) continue;
      const touchesZero =
        data[(p - 1) * 4 + 3] === 0 ||
        data[(p + 1) * 4 + 3] === 0 ||
        data[(p - w) * 4 + 3] === 0 ||
        data[(p + w) * 4 + 3] === 0;
      if (!touchesZero) continue;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];
      if (r > g + 35 && b > g + 35 && Math.abs(r - b) <= 95) {
        data[idx + 3] = 0;
      } else if (r > g + 18 && b > g + 18) {
        data[idx] = Math.min(r, g + 16);
        data[idx + 2] = Math.min(b, g + 16);
      }
    }
  }
}

function bakeSheetIntoProps(img: HTMLImageElement, layout: readonly MapPropKind[]): void {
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
  stripMagentaChroma(imgData.data, sw, sh);
  fCtx.putImageData(imgData, 0, 0);

  const cellW = sw / SHEET_COLS;
  const cellH = sh / SHEET_ROWS;
  const data = imgData.data;

  for (let i = 0; i < layout.length; i++) {
    const kind = layout[i];
    const col = i % SHEET_COLS;
    const row = Math.floor(i / SHEET_COLS);
    const rx0 = Math.floor(col * cellW);
    const ry0 = Math.floor(row * cellH);
    const rx1 = Math.min(sw, Math.ceil((col + 1) * cellW));
    const ry1 = Math.min(sh, Math.ceil((row + 1) * cellH));

    // Tight opaque bounding box per cell
    let minX = rx1;
    let minY = ry1;
    let maxX = rx0 - 1;
    let maxY = ry0 - 1;
    for (let y = ry0; y < ry1; y++) {
      for (let x = rx0; x < rx1; x++) {
        if (data[(y * sw + x) * 4 + 3] >= 24) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    if (maxX < minX || maxY < minY) continue;

    const bw = maxX - minX + 1;
    const bh = maxY - minY + 1;
    const pad = 4;
    const scale = Math.min((PROP_BAKED_SIZE - pad * 2) / bw, (PROP_BAKED_SIZE - pad * 2) / bh);
    const dw = Math.max(1, Math.round(bw * scale));
    const dh = Math.max(1, Math.round(bh * scale));

    const baked = document.createElement('canvas');
    baked.width = PROP_BAKED_SIZE;
    baked.height = PROP_BAKED_SIZE;
    const bCtx = baked.getContext('2d');
    if (!bCtx) continue;
    bCtx.imageSmoothingEnabled = false;
    bCtx.drawImage(
      fullCanvas,
      minX,
      minY,
      bw,
      bh,
      Math.round((PROP_BAKED_SIZE - dw) / 2),
      // Anchor bottom-aligned slightly so props sit solidly on the arena floor
      Math.round(PROP_BAKED_SIZE - pad - dh),
      dw,
      dh
    );

    spriteCache.set(kind, baked);
  }
  notifyListeners();
}

function bakeAnimatedStrip(
  img: HTMLImageElement,
  rowLayouts: readonly (MapPropKind | null)[],
  cols: number,
  rows: number
): void {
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
  stripMagentaChroma(imgData.data, sw, sh);
  fCtx.putImageData(imgData, 0, 0);

  const cellW = sw / cols;
  const cellH = sh / rows;
  const data = imgData.data;

  for (let r = 0; r < rows; r++) {
    const kind = rowLayouts[r];
    if (!kind) continue;

    // Shared row bounding box keeps multi-frame flames/flags solidly anchored without jitter
    let rowMinX = sw;
    let rowMinY = sh;
    let rowMaxX = 0;
    let rowMaxY = 0;
    const cellBounds: Array<{ minX: number; minY: number; maxX: number; maxY: number } | null> = [];
    for (let c = 0; c < cols; c++) {
      const rx0 = Math.floor(c * cellW);
      const ry0 = Math.floor(r * cellH);
      const rx1 = Math.min(sw, Math.ceil((c + 1) * cellW));
      const ry1 = Math.min(sh, Math.ceil((r + 1) * cellH));
      let minX = rx1;
      let minY = ry1;
      let maxX = rx0 - 1;
      let maxY = ry0 - 1;
      for (let y = ry0; y < ry1; y++) {
        for (let x = rx0; x < rx1; x++) {
          if (data[(y * sw + x) * 4 + 3] >= 24) {
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
          }
        }
      }
      if (maxX < minX || maxY < minY) {
        cellBounds.push(null);
        continue;
      }
      const localMinX = minX - rx0;
      const localMinY = minY - ry0;
      const localMaxX = maxX - rx0;
      const localMaxY = maxY - ry0;
      if (localMinX < rowMinX) rowMinX = localMinX;
      if (localMinY < rowMinY) rowMinY = localMinY;
      if (localMaxX > rowMaxX) rowMaxX = localMaxX;
      if (localMaxY > rowMaxY) rowMaxY = localMaxY;
      cellBounds.push({ minX, minY, maxX, maxY });
    }

    const boxW = Math.max(1, rowMaxX - rowMinX + 1);
    const boxH = Math.max(1, rowMaxY - rowMinY + 1);
    const pad = 4;
    const scale = Math.min((PROP_BAKED_SIZE - pad * 2) / boxW, (PROP_BAKED_SIZE - pad * 2) / boxH);
    const dw = Math.max(1, Math.round(boxW * scale));
    const dh = Math.max(1, Math.round(boxH * scale));
    const dx = Math.round((PROP_BAKED_SIZE - dw) / 2);
    const dy = Math.round(PROP_BAKED_SIZE - pad - dh);

    const frames: HTMLCanvasElement[] = [];
    for (let c = 0; c < cols; c++) {
      if (!cellBounds[c]) continue;
      const rx0 = Math.floor(c * cellW);
      const ry0 = Math.floor(r * cellH);
      const baked = document.createElement('canvas');
      baked.width = PROP_BAKED_SIZE;
      baked.height = PROP_BAKED_SIZE;
      const bCtx = baked.getContext('2d');
      if (!bCtx) continue;
      bCtx.imageSmoothingEnabled = false;
      bCtx.drawImage(fullCanvas, rx0 + rowMinX, ry0 + rowMinY, boxW, boxH, dx, dy, dw, dh);
      frames.push(baked);
    }

    if (frames.length > 0) {
      animFramesCache.set(kind, frames);
      spriteCache.set(kind, frames[0]);
    }
  }
  notifyListeners();
}

export function ensurePropSheetsLoaded(): void {
  if (loadStarted || typeof Image === 'undefined' || typeof document === 'undefined') return;
  loadStarted = true;

  const baseUrl = import.meta.env?.BASE_URL ?? '/';
  const specs: Array<{ path: string; layout: readonly MapPropKind[] }> = [
    { path: PROPS_SHEET_A_PATH, layout: SHEET_A_LAYOUT },
    { path: PROPS_SHEET_B_PATH, layout: SHEET_B_LAYOUT },
  ];

  for (const spec of specs) {
    const img = new Image();
    const process = () => {
      try {
        bakeSheetIntoProps(img, spec.layout);
      } catch {
        // Ignore decode failure
      }
    };
    img.onload = process;
    img.src = `${baseUrl}${spec.path}`;
    if (img.complete && img.naturalWidth > 0) {
      process();
    }
  }

  const animSpecs: Array<{
    path: string;
    rows: readonly (MapPropKind | null)[];
    cols: number;
    rowCount: number;
  }> = [
    { path: ANIM_BRAZIER_LAVA_PATH, rows: ['brazier', 'lava_vent'], cols: 4, rowCount: 2 },
    { path: ANIM_LANTERN_STRIP_PATH, rows: ['lantern'], cols: 4, rowCount: 1 },
    { path: ANIM_FLAGS_SHEET_PATH, rows: ['flag_red', 'flag_blue'], cols: 4, rowCount: 2 },
  ];

  for (const spec of animSpecs) {
    const img = new Image();
    const process = () => {
      try {
        bakeAnimatedStrip(img, spec.rows, spec.cols, spec.rowCount);
      } catch {
        // Ignore decode failure
      }
    };
    img.onload = process;
    img.src = `${baseUrl}${spec.path}`;
    if (img.complete && img.naturalWidth > 0) {
      process();
    }
  }
}

export function getPropSprite(kind: MapPropKind): HTMLCanvasElement {
  ensurePropSheetsLoaded();
  const existing = spriteCache.get(kind);
  if (existing) return existing;

  if (!emptyFallbackCanvas) {
    emptyFallbackCanvas = document.createElement('canvas');
    emptyFallbackCanvas.width = PROP_BAKED_SIZE;
    emptyFallbackCanvas.height = PROP_BAKED_SIZE;
  }
  return emptyFallbackCanvas;
}

export function getPropDataUrl(kind: MapPropKind): string {
  ensurePropSheetsLoaded();
  const existing = dataUrlCache.get(kind);
  if (existing) return existing;
  const sprite = spriteCache.get(kind);
  if (!sprite) return '';
  try {
    const url = sprite.toDataURL('image/png');
    dataUrlCache.set(kind, url);
    return url;
  } catch {
    return '';
  }
}

export function drawMapProps2D(
  ctx: CanvasRenderingContext2D,
  props: readonly MapProp[] | undefined,
  layer: 'ground' | 'low',
  animTimeMs: number,
  accessibleMask?: Uint8Array | null,
  accessibleGridW = 0
): void {
  if (!props || props.length === 0) return;
  ensurePropSheetsLoaded();

  ctx.save();
  ctx.imageSmoothingEnabled = false;

  for (let i = 0; i < props.length; i++) {
    const p = props[i];
    if (accessibleMask && accessibleGridW > 0) {
      const idx = p.gy * accessibleGridW + p.gx;
      if (idx < 0 || idx >= accessibleMask.length || accessibleMask[idx] === 0) continue;
    }
    const def = MAP_PROPS_CATALOG[p.kind];
    if (!def || def.layer !== layer) continue;

    const animFrames = animFramesCache.get(p.kind);
    const frameMs = ANIM_FRAME_MS[p.kind];
    const sprite =
      animFrames && animFrames.length > 1 && frameMs
        ? animFrames[Math.floor((animTimeMs / frameMs + p.gx * 1.7 + p.gy * 2.9) % animFrames.length)]
        : spriteCache.get(p.kind);
    if (!sprite) continue;
    const wx = p.gx * TILE_SIZE;
    const wy = p.gy * TILE_SIZE;

    // Subtle warm/cool atmospheric glow for light props
    if (def.glowColor && def.glowRadiusPx) {
      const pulse = 0.86 + 0.14 * Math.sin(animTimeMs * 0.005 + p.gx * 1.7 + p.gy * 2.3);
      const r = def.glowRadiusPx * pulse;
      const cx = wx + TILE_SIZE * 0.5;
      const cy = wy + TILE_SIZE * 0.48;
      const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, r);
      grad.addColorStop(0, `${def.glowColor}3c`);
      grad.addColorStop(0.55, `${def.glowColor}14`);
      grad.addColorStop(1, `${def.glowColor}00`);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Grounded contact shadow beneath standing props (subtle composition pass)
    if (layer === 'low') {
      ctx.fillStyle = 'rgba(2, 6, 23, 0.28)';
      ctx.beginPath();
      ctx.ellipse(wx + TILE_SIZE * 0.5, wy + TILE_SIZE - 5, 14, 5, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    const pad = layer === 'ground' ? 2 : -1;
    const drawSize = TILE_SIZE - pad * 2;
    const flipX =
      (p.variant ?? 0) % 2 === 1 &&
      p.kind !== 'mine_sign' &&
      p.kind !== 'flag_red' &&
      p.kind !== 'flag_blue';
    const sway =
      p.kind === 'banner'
        ? Math.sin(animTimeMs * 0.006 + p.gx * 0.9) * 1.1
        : 0;

    if (flipX || sway !== 0) {
      ctx.save();
      ctx.translate(wx + TILE_SIZE / 2 + sway * 0.35, wy + TILE_SIZE / 2);
      if (flipX) ctx.scale(-1, 1);
      ctx.drawImage(sprite, -drawSize / 2, -drawSize / 2, drawSize, drawSize);
      ctx.restore();
    } else {
      ctx.drawImage(sprite, wx + pad, wy + pad, drawSize, drawSize);
    }
  }

  ctx.restore();
}

// Kick off eager preload in browser environments
ensurePropSheetsLoaded();
