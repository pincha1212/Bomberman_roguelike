import {
  MAP_PROPS_CATALOG,
  isStealthVegetationKind,
  type CombatDecal,
  type ContextualWallAttachment,
  type MapProp,
  type MapPropKind,
  type PropRuntimeState,
} from '../game/mapProps';
import { TILE_SIZE, type WallThemeId } from '../game/types';
import {
  ANIM_BRAZIER_LAVA_PATH,
  ANIM_FLAGS_SHEET_PATH,
  ANIM_LANTERN_STRIP_PATH,
} from './spriteManifest';

export const PROPS_SHEET_A_PATH = 'assets/sprites/props_sheet_a.jpg';
export const PROPS_SHEET_B_PATH = 'assets/sprites/props_sheet_b.jpg';
export const PROPS_SHEET_C_PATH = 'assets/sprites/props_sheet_c.jpg';
export const PROPS_SHEET_D_PATH = 'assets/sprites/props_sheet_d.jpg';
export const ANIM_DECO_TORCHES_PATH = 'assets/sprites/anim_deco_torches.jpg';
export const ANIM_DECO_WATER_LAVA_PATH = 'assets/sprites/anim_deco_water_lava.jpg';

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

const SHEET_C_LAYOUT: readonly MapPropKind[] = [
  'fern_cluster',
  'lily_pad',
  'reeds',
  'ice_shard',
  'snow_drift',
  'sand_skull',
  'rune_circle',
  'moss_rocks',
  'cobble_rubble',
  'charred_stump',
];

const SHEET_D_LAYOUT: readonly MapPropKind[] = [
  'wall_vine',
  'wall_torch',
  'wall_shield',
  'wall_rune_crack',
  'wall_icicle',
  'wall_lava_grate',
  'corner_cobweb',
  'wall_banner_royal',
  'wall_chain',
  'moss_arch',
];

const TOP_ANCHORED_PROPS = new Set<MapPropKind>([
  'wall_vine',
  'wall_icicle',
  'corner_cobweb',
  'wall_banner_royal',
  'wall_chain',
]);

const CENTER_ANCHORED_PROPS = new Set<MapPropKind>([
  'rune_circle',
  'lily_pad',
  'moss_rocks',
  'cobble_rubble',
  'wall_shield',
  'wall_rune_crack',
  'wall_lava_grate',
  'moss_arch',
]);

const SHEET_COLS = 5;
const SHEET_ROWS = 2;
const PROP_BAKED_SIZE = 64;

const spriteCache = new Map<MapPropKind, HTMLCanvasElement>();
const scorchedSpriteCache = new Map<string, HTMLCanvasElement>();
const biomeFoliageCache = new Map<string, HTMLCanvasElement>();
const animFramesCache = new Map<MapPropKind, HTMLCanvasElement[]>();
const dataUrlCache = new Map<MapPropKind, string>();
let waterRippleFrames: HTMLCanvasElement[] = [];
let lavaBubbleFrames: HTMLCanvasElement[] = [];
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
  wall_torch: 125,
  crystal: 220,
};

function notifyListeners(): void {
  propSpriteVersion += 1;
  dataUrlCache.clear();
  scorchedSpriteCache.clear();
  biomeFoliageCache.clear();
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

export function getWaterRippleFrames(): readonly HTMLCanvasElement[] {
  ensurePropSheetsLoaded();
  return waterRippleFrames;
}

export function getLavaBubbleFrames(): readonly HTMLCanvasElement[] {
  ensurePropSheetsLoaded();
  return lavaBubbleFrames;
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
 * border-seeded flood fill + optional enclosed-hole removal + fringe suppression.
 */
function stripMagentaChroma(
  data: Uint8ClampedArray,
  w: number,
  h: number,
  stripInteriorMagenta = false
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

  // Optional pass to remove pure #FF00FF trapped inside closed rings/vines/rubble gaps.
  // Conservative green ceiling keeps soft pink lotus petals & lavender runes untouched.
  if (stripInteriorMagenta) {
    for (let p = 0; p < w * h; p++) {
      const idx = p * 4;
      if (data[idx + 3] === 0) continue;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];
      if (r >= 195 && b >= 195 && g <= 72 && r - g >= 118 && b - g >= 118 && Math.abs(r - b) <= 70) {
        data[idx + 3] = 0;
      }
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

function bakeSheetIntoProps(
  img: HTMLImageElement,
  layout: readonly MapPropKind[],
  stripInteriorMagenta = false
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
  stripMagentaChroma(imgData.data, sw, sh, stripInteriorMagenta);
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
    const pad = kind === 'corner_cobweb' || kind === 'wall_vine' || kind === 'wall_icicle' ? 1 : 4;
    const scale = Math.min((PROP_BAKED_SIZE - pad * 2) / bw, (PROP_BAKED_SIZE - pad * 2) / bh);
    const dw = Math.max(1, Math.round(bw * scale));
    const dh = Math.max(1, Math.round(bh * scale));

    const baked = document.createElement('canvas');
    baked.width = PROP_BAKED_SIZE;
    baked.height = PROP_BAKED_SIZE;
    const bCtx = baked.getContext('2d');
    if (!bCtx) continue;
    bCtx.imageSmoothingEnabled = false;

    const dx = kind === 'corner_cobweb'
      ? Math.round(PROP_BAKED_SIZE - pad - dw)
      : Math.round((PROP_BAKED_SIZE - dw) / 2);
    let dy: number;
    if (TOP_ANCHORED_PROPS.has(kind)) {
      dy = pad;
    } else if (CENTER_ANCHORED_PROPS.has(kind)) {
      dy = Math.round((PROP_BAKED_SIZE - dh) / 2);
    } else {
      dy = Math.round(PROP_BAKED_SIZE - pad - dh);
    }

    bCtx.drawImage(fullCanvas, minX, minY, bw, bh, dx, dy, dw, dh);
    spriteCache.set(kind, baked);
  }
  notifyListeners();
}

function bakeAnimatedRows(
  img: HTMLImageElement,
  cols: number,
  rows: number,
  stripInteriorMagenta: boolean,
  onRowReady: (rowIndex: number, frames: HTMLCanvasElement[]) => void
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
  stripMagentaChroma(imgData.data, sw, sh, stripInteriorMagenta);
  fCtx.putImageData(imgData, 0, 0);

  const cellW = sw / cols;
  const cellH = sh / rows;
  const data = imgData.data;

  for (let r = 0; r < rows; r++) {
    // Shared row bounding box keeps multi-frame flames/flags/ripples solidly anchored without jitter
    let rowMinX = sw;
    let rowMinY = sh;
    let rowMaxX = 0;
    let rowMaxY = 0;
    const cellHasContent: boolean[] = [];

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
        cellHasContent.push(false);
        continue;
      }
      cellHasContent.push(true);
      const localMinX = minX - rx0;
      const localMinY = minY - ry0;
      const localMaxX = maxX - rx0;
      const localMaxY = maxY - ry0;
      if (localMinX < rowMinX) rowMinX = localMinX;
      if (localMinY < rowMinY) rowMinY = localMinY;
      if (localMaxX > rowMaxX) rowMaxX = localMaxX;
      if (localMaxY > rowMaxY) rowMaxY = localMaxY;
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
      if (!cellHasContent[c]) continue;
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
      onRowReady(r, frames);
    }
  }
  notifyListeners();
}

function bakeAnimatedStrip(
  img: HTMLImageElement,
  rowLayouts: readonly (MapPropKind | null)[],
  cols: number,
  rows: number,
  stripInteriorMagenta = false
): void {
  bakeAnimatedRows(img, cols, rows, stripInteriorMagenta, (r, frames) => {
    const kind = rowLayouts[r];
    if (!kind) return;
    animFramesCache.set(kind, frames);
    spriteCache.set(kind, frames[0]);
  });
}

export function ensurePropSheetsLoaded(): void {
  if (loadStarted || typeof Image === 'undefined' || typeof document === 'undefined') return;
  loadStarted = true;

  const baseUrl = import.meta.env?.BASE_URL ?? '/';
  const specs: Array<{ path: string; layout: readonly MapPropKind[]; stripInterior?: boolean }> = [
    { path: PROPS_SHEET_A_PATH, layout: SHEET_A_LAYOUT },
    { path: PROPS_SHEET_B_PATH, layout: SHEET_B_LAYOUT },
    { path: PROPS_SHEET_C_PATH, layout: SHEET_C_LAYOUT, stripInterior: true },
    { path: PROPS_SHEET_D_PATH, layout: SHEET_D_LAYOUT, stripInterior: true },
  ];

  for (const spec of specs) {
    const img = new Image();
    const process = () => {
      try {
        bakeSheetIntoProps(img, spec.layout, Boolean(spec.stripInterior));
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
    stripInterior?: boolean;
  }> = [
    { path: ANIM_BRAZIER_LAVA_PATH, rows: ['brazier', 'lava_vent'], cols: 4, rowCount: 2 },
    { path: ANIM_LANTERN_STRIP_PATH, rows: ['lantern'], cols: 4, rowCount: 1 },
    { path: ANIM_FLAGS_SHEET_PATH, rows: ['flag_red', 'flag_blue'], cols: 4, rowCount: 2 },
    { path: ANIM_DECO_TORCHES_PATH, rows: ['wall_torch', 'crystal'], cols: 4, rowCount: 2, stripInterior: true },
  ];

  for (const spec of animSpecs) {
    const img = new Image();
    const process = () => {
      try {
        bakeAnimatedStrip(img, spec.rows, spec.cols, spec.rowCount, Boolean(spec.stripInterior));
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

  // Animated water ripple rings (row 0) & lava basalt bubble rings (row 1)
  const wlImg = new Image();
  const processWL = () => {
    try {
      bakeAnimatedRows(wlImg, 4, 2, true, (r, frames) => {
        if (r === 0) waterRippleFrames = frames;
        else if (r === 1) lavaBubbleFrames = frames;
      });
    } catch {
      // Ignore decode failure
    }
  };
  wlImg.onload = processWL;
  wlImg.src = `${baseUrl}${ANIM_DECO_WATER_LAVA_PATH}`;
  if (wlImg.complete && wlImg.naturalWidth > 0) {
    processWL();
  }
}

export function getPropSprite(kind: MapPropKind, wallTheme?: WallThemeId): HTMLCanvasElement {
  ensurePropSheetsLoaded();
  const existing = spriteCache.get(kind);
  if (existing) {
    return wallTheme ? getBiomeFoliageSprite(kind, existing, wallTheme) : existing;
  }

  if (!emptyFallbackCanvas) {
    emptyFallbackCanvas = document.createElement('canvas');
    emptyFallbackCanvas.width = PROP_BAKED_SIZE;
    emptyFallbackCanvas.height = PROP_BAKED_SIZE;
  }
  return emptyFallbackCanvas;
}

const BIOME_FOLIAGE_TINT: Record<WallThemeId, { r: number; g: number; b: number; overlay: string; overlayAlpha: number } | null> = {
  moss: null, // Native emerald foliage matches moss biome directly
  stone: { r: 0.86, g: 0.94, b: 0.82, overlay: '#475569', overlayAlpha: 0.16 },
  ice: { r: 0.72, g: 0.92, b: 1.18, overlay: '#bae6fd', overlayAlpha: 0.34 },
  sandstone: { r: 1.12, g: 0.95, b: 0.62, overlay: '#d97706', overlayAlpha: 0.24 },
  coral: { r: 0.62, g: 1.02, b: 1.08, overlay: '#14b8a6', overlayAlpha: 0.26 },
  obsidian: { r: 0.72, g: 0.58, b: 1.08, overlay: '#312e81', overlayAlpha: 0.34 },
  volcanic: { r: 1.16, g: 0.66, b: 0.44, overlay: '#7c2d12', overlayAlpha: 0.36 },
};

function getBiomeFoliageSprite(
  kind: MapPropKind,
  source: HTMLCanvasElement,
  wallTheme?: WallThemeId
): HTMLCanvasElement {
  if (!wallTheme || !isStealthVegetationKind(kind)) return source;
  const spec = BIOME_FOLIAGE_TINT[wallTheme];
  if (!spec) return source;
  const cacheKey = `${kind}|${wallTheme}`;
  const cached = biomeFoliageCache.get(cacheKey);
  if (cached) return cached;
  try {
    const out = document.createElement('canvas');
    out.width = source.width;
    out.height = source.height;
    const oCtx = out.getContext('2d');
    if (!oCtx) return source;
    oCtx.imageSmoothingEnabled = false;
    oCtx.drawImage(source, 0, 0);
    const img = oCtx.getImageData(0, 0, out.width, out.height);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] === 0) continue;
      d[i] = Math.max(0, Math.min(255, Math.round(d[i] * spec.r)));
      d[i + 1] = Math.max(0, Math.min(255, Math.round(d[i + 1] * spec.g)));
      d[i + 2] = Math.max(0, Math.min(255, Math.round(d[i + 2] * spec.b)));
    }
    oCtx.putImageData(img, 0, 0);
    oCtx.globalCompositeOperation = 'source-atop';
    oCtx.fillStyle = spec.overlay;
    oCtx.globalAlpha = spec.overlayAlpha;
    oCtx.fillRect(0, 0, out.width, out.height);
    oCtx.globalAlpha = 1;
    oCtx.globalCompositeOperation = 'source-over';
    biomeFoliageCache.set(cacheKey, out);
    return out;
  } catch {
    return source;
  }
}

function getScorchedSprite(
  kind: MapPropKind,
  source: HTMLCanvasElement,
  wallTheme?: WallThemeId
): HTMLCanvasElement {
  const cacheKey = `${kind}|${wallTheme ?? 'base'}`;
  const cached = scorchedSpriteCache.get(cacheKey);
  if (cached) return cached;
  try {
    const out = document.createElement('canvas');
    out.width = source.width;
    out.height = source.height;
    const oCtx = out.getContext('2d');
    if (!oCtx) return source;
    oCtx.imageSmoothingEnabled = false;
    oCtx.drawImage(source, 0, 0);
    // Tint opaque pixels with warm soot/char once on offscreen canvas (zero per-frame CPU filter)
    oCtx.globalCompositeOperation = 'source-atop';
    oCtx.fillStyle = 'rgba(28, 22, 18, 0.56)';
    oCtx.fillRect(0, 0, out.width, out.height);
    oCtx.globalCompositeOperation = 'source-over';
    scorchedSpriteCache.set(cacheKey, out);
    return out;
  } catch {
    return source;
  }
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

function drawDestroyedRemnant(
  ctx: CanvasRenderingContext2D,
  wx: number,
  wy: number,
  kind: MapPropKind
): void {
  const def = MAP_PROPS_CATALOG[kind];
  if (!def) return;
  const cx = wx + TILE_SIZE * 0.5;
  const cy = wy + TILE_SIZE * 0.56;

  if (def.blastReaction === 'shatter') {
    const col = kind === 'ice_shard' || kind === 'wall_icicle' || kind === 'crystal' ? '#bae6fd' : '#cbd5e1';
    ctx.fillStyle = col;
    ctx.fillRect(cx - 8, cy + 1, 4, 3);
    ctx.fillRect(cx + 3, cy - 2, 5, 3);
    ctx.fillRect(cx - 2, cy + 5, 3, 2);
  } else if (def.blastReaction === 'splinter') {
    ctx.fillStyle = '#78350f';
    ctx.fillRect(cx - 9, cy + 2, 8, 2);
    ctx.fillRect(cx + 1, cy - 1, 7, 2);
    ctx.fillStyle = '#92400e';
    ctx.fillRect(cx - 4, cy + 5, 6, 2);
  } else {
    ctx.fillStyle = 'rgba(28, 25, 23, 0.72)';
    ctx.fillRect(cx - 8, cy + 2, 16, 4);
    ctx.fillStyle = 'rgba(87, 83, 78, 0.6)';
    ctx.fillRect(cx - 5, cy, 9, 3);
  }
}

export interface DrawMapPropsOptions {
  runtimeStates?: ReadonlyMap<string, PropRuntimeState>;
  forceBlastPreview?: boolean;
  wallTheme?: WallThemeId;
}

export function drawMapProps2D(
  ctx: CanvasRenderingContext2D,
  props: readonly MapProp[] | undefined,
  layer: 'ground' | 'low' | 'wall',
  animTimeMs: number,
  accessibleMask?: Uint8Array | null,
  accessibleGridW = 0,
  options?: DrawMapPropsOptions
): void {
  if (!props || props.length === 0) return;
  ensurePropSheetsLoaded();

  const runtimeStates = options?.runtimeStates;
  const forceBlastPreview = Boolean(options?.forceBlastPreview);
  const wallTheme = options?.wallTheme;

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

    const st = runtimeStates?.get(`${p.gx},${p.gy}`);
    const previewHash = (p.gx * 31 + p.gy * 17) % 10;
    const damageState = forceBlastPreview
      ? (def.blastReaction === 'burn' || def.blastReaction === 'splinter'
          ? (previewHash < 4 ? 'destroyed' : 'scorched')
          : 'scorched')
      : (st?.damageState ?? 'intact');

    const wx = p.gx * TILE_SIZE;
    const wy = p.gy * TILE_SIZE;

    if (damageState === 'destroyed') {
      drawDestroyedRemnant(ctx, wx, wy, p.kind);
      continue;
    }

    const animFrames = animFramesCache.get(p.kind);
    const frameMs = ANIM_FRAME_MS[p.kind];
    const isExtinguished = Boolean(st && st.extinguishTimerMs > 0);
    const sprite =
      !isExtinguished && animFrames && animFrames.length > 1 && frameMs
        ? animFrames[Math.floor((animTimeMs / frameMs + p.gx * 1.7 + p.gy * 2.9) % animFrames.length)]
        : spriteCache.get(p.kind);
    if (!sprite) continue;

    // Subtle warm/cool atmospheric glow for light props (dimmed when temporarily blown out)
    if (def.glowColor && def.glowRadiusPx && !isExtinguished) {
      const pulse = 0.86 + 0.14 * Math.sin(animTimeMs * 0.005 + p.gx * 1.7 + p.gy * 2.3);
      const r = def.glowRadiusPx * pulse * (damageState === 'scorched' ? 0.65 : 1);
      const cx = wx + TILE_SIZE * 0.5;
      const cy = wy + (layer === 'wall' ? TILE_SIZE * 0.52 : TILE_SIZE * 0.48);
      const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, r);
      grad.addColorStop(0, `${def.glowColor}40`);
      grad.addColorStop(0.55, `${def.glowColor}16`);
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
    } else if (layer === 'wall' && p.kind !== 'wall_rune_crack' && p.kind !== 'corner_cobweb') {
      ctx.fillStyle = 'rgba(2, 6, 23, 0.22)';
      ctx.fillRect(wx + 8, wy + 8, TILE_SIZE - 16, TILE_SIZE - 12);
    }

    const pad = layer === 'ground' ? 2 : layer === 'wall' ? 3 : -1;
    const drawSize = TILE_SIZE - pad * 2;
    const flipX =
      (p.variant ?? 0) % 2 === 1 &&
      p.kind !== 'mine_sign' &&
      p.kind !== 'flag_red' &&
      p.kind !== 'flag_blue' &&
      p.kind !== 'wall_torch' &&
      p.kind !== 'wall_lava_grate';

    let ambientSway = 0;
    if (p.kind === 'banner' || p.kind === 'wall_banner_royal') {
      ambientSway = Math.sin(animTimeMs * 0.006 + p.gx * 0.9) * 1.1;
    } else if (p.kind === 'wall_vine' || p.kind === 'wall_chain') {
      ambientSway = Math.sin(animTimeMs * 0.004 + p.gx * 1.3 + p.gy) * 0.85;
    }

    let rustleAngle = 0;
    if (st && st.rustleTimerMs > 0) {
      const progress = st.rustleTimerMs / 340;
      rustleAngle = Math.sin(progress * Math.PI * 3.5) * 0.16 * Math.min(1, progress) * st.rustleDir;
    }

    const yOffset = layer === 'wall' ? (TOP_ANCHORED_PROPS.has(p.kind) ? 3 : 2) : 0;
    const biomeSprite = getBiomeFoliageSprite(p.kind, sprite, wallTheme);
    const activeSprite = damageState === 'scorched' ? getScorchedSprite(p.kind, biomeSprite, wallTheme) : biomeSprite;

    ctx.save();
    if (flipX || ambientSway !== 0 || rustleAngle !== 0) {
      const pivotY = TOP_ANCHORED_PROPS.has(p.kind)
        ? wy + 4
        : wy + TILE_SIZE * 0.85;
      ctx.translate(wx + TILE_SIZE / 2 + ambientSway * 0.35, pivotY);
      if (rustleAngle !== 0) ctx.rotate(rustleAngle);
      if (flipX) ctx.scale(-1, 1);
      ctx.drawImage(
        activeSprite,
        -drawSize / 2,
        wy + pad + yOffset - pivotY,
        drawSize,
        drawSize
      );
    } else {
      ctx.drawImage(activeSprite, wx + pad, wy + pad + yOffset, drawSize, drawSize);
    }
    ctx.restore();

    // Brief warm white blast flash when hit
    if (st && st.flashTimerMs > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = Math.min(0.65, st.flashTimerMs / 190);
      ctx.fillStyle = '#fef3c7';
      ctx.fillRect(wx + 8, wy + 8, TILE_SIZE - 16, TILE_SIZE - 16);
      ctx.restore();
    }

    // Subtle glowing ember speck on freshly scorched burnable props
    if (damageState === 'scorched' && (def.blastReaction === 'burn' || def.blastReaction === 'extinguish')) {
      const emberPulse = 0.45 + 0.55 * Math.sin(animTimeMs * 0.012 + p.gx * 3.1 + p.gy * 1.7);
      ctx.fillStyle = `rgba(251, 146, 60, ${(emberPulse * 0.78).toFixed(3)})`;
      ctx.fillRect(wx + TILE_SIZE * 0.48, wy + TILE_SIZE * 0.52, 2, 2);
      if (emberPulse > 0.6) {
        ctx.fillStyle = 'rgba(254, 240, 138, 0.7)';
        ctx.fillRect(wx + TILE_SIZE * 0.55, wy + TILE_SIZE * 0.46, 2, 2);
      }
    }
  }

  ctx.restore();
}

/**
 * Draws the front overlapping canopy pass for intact walkable stealth vegetation
 * (`bush`, `fern_cluster`, `reeds`) AFTER entities so depth reads naturally:
 * - Clipped strictly to the lower ~64% of the tile so standard enemies keep their head/eyes peeking out.
 * - Giant bosses tower visibly above the foliage completely unobstructed.
 * - Rustles and parts smoothly whenever any player, enemy, or boss moves inside.
 */
export function drawStealthCanopy2D(
  ctx: CanvasRenderingContext2D,
  props: readonly MapProp[] | undefined,
  animTimeMs: number,
  accessibleMask?: Uint8Array | null,
  accessibleGridW = 0,
  options?: DrawMapPropsOptions
): void {
  if (!props || props.length === 0) return;
  ensurePropSheetsLoaded();

  const runtimeStates = options?.runtimeStates;
  const wallTheme = options?.wallTheme;
  const pad = -1;
  const drawSize = TILE_SIZE - pad * 2;
  // Cover lower ~64% of the tile so top ~36% of players/enemies stays peeking above the foliage
  const clipTopRatio = 0.36;

  ctx.save();
  ctx.imageSmoothingEnabled = false;

  for (let i = 0; i < props.length; i++) {
    const p = props[i];
    if (!isStealthVegetationKind(p.kind)) continue;
    if (accessibleMask && accessibleGridW > 0) {
      const idx = p.gy * accessibleGridW + p.gx;
      if (idx < 0 || idx >= accessibleMask.length || accessibleMask[idx] === 0) continue;
    }

    const st = runtimeStates?.get(`${p.gx},${p.gy}`);
    if (st && st.damageState === 'destroyed') continue;

    const baseSprite = spriteCache.get(p.kind);
    if (!baseSprite) continue;
    const sprite = getBiomeFoliageSprite(p.kind, baseSprite, wallTheme);
    const activeSprite = st?.damageState === 'scorched' ? getScorchedSprite(p.kind, sprite, wallTheme) : sprite;

    const wx = p.gx * TILE_SIZE;
    const wy = p.gy * TILE_SIZE;
    const flipX = (p.variant ?? 0) % 2 === 1;

    // Gentle living breeze + sharper telltale tremor when an entity moves inside
    const breeze = Math.sin(animTimeMs * 0.0028 + p.gx * 1.3 + p.gy * 0.9) * 0.7;
    let rustleAngle = 0;
    let rustleShiftX = breeze;
    let rustleAlpha = 0.92;
    if (st && st.rustleTimerMs > 0) {
      const progress = Math.min(1, st.rustleTimerMs / 380);
      const shake = Math.sin(progress * Math.PI * 5.2) * progress;
      rustleAngle = shake * 0.14 * st.rustleDir;
      rustleShiftX += shake * 2.6 * st.rustleDir;
      rustleAlpha = 0.98;
    }

    ctx.save();
    ctx.beginPath();
    ctx.rect(wx - 4, wy + TILE_SIZE * clipTopRatio, TILE_SIZE + 8, TILE_SIZE * (1 - clipTopRatio) + 4);
    ctx.clip();

    ctx.globalAlpha = rustleAlpha;
    const pivotY = wy + TILE_SIZE * 0.88;
    ctx.translate(wx + TILE_SIZE / 2 + rustleShiftX, pivotY);
    if (rustleAngle !== 0) ctx.rotate(rustleAngle);
    if (flipX) ctx.scale(-1, 1);
    ctx.drawImage(activeSprite, -drawSize / 2, wy + pad - pivotY, drawSize, drawSize);
    ctx.restore();
  }

  ctx.restore();
}

/**
 * Renders derived contextual pixel-art attachments on south-facing walls, inner corners,
 * and unbridged water/lava edges (zero storage cost for legacy & newly generated maps).
 */
export function drawContextualWallDecorations2D(
  ctx: CanvasRenderingContext2D,
  attachments: readonly ContextualWallAttachment[] | undefined,
  animTimeMs: number,
  accessibleMask?: Uint8Array | null,
  accessibleGridW = 0
): void {
  if (!attachments || attachments.length === 0) return;
  ensurePropSheetsLoaded();

  ctx.save();
  ctx.imageSmoothingEnabled = false;

  for (let i = 0; i < attachments.length; i++) {
    const att = attachments[i];
    if (accessibleMask && accessibleGridW > 0) {
      const idx = att.gy * accessibleGridW + att.gx;
      if (idx < 0 || idx >= accessibleMask.length || accessibleMask[idx] === 0) continue;
    }

    const animFrames = animFramesCache.get(att.kind);
    const frameMs = ANIM_FRAME_MS[att.kind];
    const sprite =
      animFrames && animFrames.length > 1 && frameMs
        ? animFrames[Math.floor((animTimeMs / frameMs + att.gx * 1.7 + att.gy * 2.9) % animFrames.length)]
        : spriteCache.get(att.kind);
    if (!sprite) continue;

    const wx = att.gx * TILE_SIZE;
    const wy = att.gy * TILE_SIZE;

    if (att.slot === 'shore_water') {
      const bob = Math.sin(animTimeMs * 0.0028 + att.gx * 1.4 + att.gy * 2.1) * 1.6;
      const sz = 26;
      ctx.globalAlpha = 0.88;
      ctx.drawImage(sprite, wx + (TILE_SIZE - sz) / 2, wy + (TILE_SIZE - sz) / 2 + bob, sz, sz);
      ctx.globalAlpha = 1;
      continue;
    }

    if (att.slot === 'shore_lava') {
      const sz = 28;
      ctx.globalAlpha = 0.72 + 0.16 * Math.sin(animTimeMs * 0.004 + att.gx + att.gy);
      ctx.drawImage(sprite, wx + (TILE_SIZE - sz) / 2, wy + (TILE_SIZE - sz) / 2, sz, sz);
      ctx.globalAlpha = 1;
      continue;
    }

    // Wall-face & inner-corner attachments
    const flipX = att.slot === 'corner_nw' || (att.slot === 'south_face' && att.variant % 2 === 1 && att.kind !== 'wall_lava_grate');
    const pad = att.kind === 'corner_cobweb' ? 4 : 6;
    const sz = TILE_SIZE - pad * 2;
    const yOff = att.kind === 'wall_vine' || att.kind === 'wall_icicle' ? 10 : 4;

    ctx.save();
    ctx.globalAlpha = att.kind === 'corner_cobweb' ? 0.82 : 0.92;
    if (flipX) {
      ctx.translate(wx + TILE_SIZE / 2, wy + TILE_SIZE / 2 + yOff);
      ctx.scale(-1, 1);
      ctx.drawImage(sprite, -sz / 2, -sz / 2, sz, sz);
    } else {
      ctx.drawImage(sprite, wx + pad, wy + pad + yOff, sz, sz);
    }
    ctx.restore();
  }

  ctx.restore();
}

/**
 * Renders persistent combat decals (scorch marks, ash, wood splinters, crystal shards,
 * frost puddles, slag cracks, water splashes) in crisp pixel-art style on the arena floor.
 */
export function drawCombatDecals2D(
  ctx: CanvasRenderingContext2D,
  decals: readonly CombatDecal[] | undefined,
  accessibleMask?: Uint8Array | null,
  accessibleGridW = 0
): void {
  if (!decals || decals.length === 0) return;

  ctx.save();
  for (let i = 0; i < decals.length; i++) {
    const d = decals[i];
    if (accessibleMask && accessibleGridW > 0) {
      const idx = d.gy * accessibleGridW + d.gx;
      if (idx < 0 || idx >= accessibleMask.length || accessibleMask[idx] === 0) continue;
    }

    ctx.save();
    ctx.translate(d.x, d.y);
    ctx.rotate(d.angle);
    ctx.scale(d.scale, d.scale);
    ctx.globalAlpha = d.alpha;

    switch (d.kind) {
      case 'scorch':
      case 'slag_crack': {
        // Explosions no longer leave dark crater holes on the arena floor
        break;
      }
      case 'ash': {
        ctx.fillStyle = 'rgba(120, 113, 108, 0.55)';
        ctx.fillRect(-7, -4, 14, 8);
        ctx.fillStyle = 'rgba(168, 162, 158, 0.45)';
        ctx.fillRect(-4, -2, 8, 4);
        ctx.fillRect(5, 3, 2, 2);
        break;
      }
      case 'splinters': {
        ctx.fillStyle = '#78350f';
        ctx.fillRect(-10, -4, 9, 2);
        ctx.fillRect(2, -7, 8, 2);
        ctx.fillRect(-4, 5, 10, 2);
        ctx.fillStyle = '#b45309';
        ctx.fillRect(-2, -1, 7, 2);
        ctx.fillRect(4, 3, 5, 2);
        break;
      }
      case 'shards': {
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(-8, -5, 4, 3);
        ctx.fillRect(4, -3, 4, 3);
        ctx.fillRect(-2, 6, 3, 3);
        ctx.fillStyle = '#e0f2fe';
        ctx.fillRect(-6, -4, 2, 2);
        ctx.fillRect(5, 4, 3, 2);
        break;
      }
      case 'frost_puddle': {
        ctx.fillStyle = 'rgba(125, 211, 252, 0.55)';
        ctx.fillRect(-11, -7, 22, 14);
        ctx.fillRect(-7, -10, 14, 20);
        ctx.fillStyle = 'rgba(224, 242, 254, 0.72)';
        ctx.fillRect(-6, -4, 5, 3);
        ctx.fillRect(2, 2, 4, 2);
        break;
      }
      case 'splash': {
        ctx.fillStyle = 'rgba(186, 230, 253, 0.65)';
        ctx.fillRect(-10, -1, 20, 2);
        ctx.fillRect(-1, -10, 2, 20);
        ctx.fillRect(-7, -7, 3, 3);
        ctx.fillRect(5, 4, 3, 3);
        break;
      }
    }

    ctx.restore();
  }
  ctx.restore();
}

// Kick off eager preload in browser environments
ensurePropSheetsLoaded();
