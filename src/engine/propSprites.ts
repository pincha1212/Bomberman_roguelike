import {
  MAP_PROPS_CATALOG,
  isSolidPropKind,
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
} from './spriteManifest';
import postLanternAnimUrl from '../assets/images/post_lantern_anim_strip_1798564468908.jpg';
import propsDestroyedSheetUrl from '../assets/images/props_destroyed_sheet_1798564470112.jpg';
import propsDestroyedBSheetUrl from '../assets/images/props_destroyed_b_1798566643351.jpg';
import propsDestroyedCSheetUrl from '../assets/images/props_destroyed_c_1798566643225.jpg';
import propsSheetEUrl from '../assets/images/props_sheet_e_1798582368667.jpg';
import propsSheetFUrl from '../assets/images/props_sheet_f_1798582372592.jpg';
import propsDestroyedDSheetUrl from '../assets/images/props_destroyed_d_1798582370342.jpg';
import propsDestroyedESheetUrl from '../assets/images/props_destroyed_e_1798582371066.jpg';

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

const SHEET_E_LAYOUT: readonly MapPropKind[] = [
  'coral_reef',
  'anemone_cluster',
  'sunken_amphora',
  'frozen_pine',
  'frost_pillar',
  'frozen_barrel',
  'desert_urn',
  'sand_obelisk',
  'desert_agave',
  'moss_totem',
];

const SHEET_F_LAYOUT: readonly MapPropKind[] = [
  'clover_patch',
  'hollow_log',
  'magma_crystal',
  'basalt_spire',
  'ash_cauldron',
  'void_crystal',
  'obsidian_obelisk',
  'arcane_brazier',
  'stone_statue',
  'weapon_rack',
];

type DestroyedSheetId = 'a' | 'b' | 'c' | 'd' | 'e';

// Maps each floor/low prop kind 1-to-1 to its own matching bomb-destroyed remnant (no cross-object repeats)
const DESTROYED_REF_BY_PROP: Partial<Record<MapPropKind, { sheet: DestroyedSheetId; slot: number }>> = {
  // Sheet A (original 5x2)
  barrel_deco: { sheet: 'a', slot: 0 },
  crate_small: { sheet: 'a', slot: 1 },
  lantern: { sheet: 'a', slot: 2 },
  brazier: { sheet: 'a', slot: 3 },
  pillar_broken: { sheet: 'a', slot: 4 },
  bush: { sheet: 'a', slot: 5 },
  flowers: { sheet: 'a', slot: 6 },
  stump: { sheet: 'a', slot: 7 },
  crystal: { sheet: 'a', slot: 8 },
  banner: { sheet: 'a', slot: 9 },

  // Sheet B (5x2)
  log: { sheet: 'b', slot: 0 },
  mine_sign: { sheet: 'b', slot: 1 },
  cactus: { sheet: 'b', slot: 2 },
  mushroom: { sheet: 'b', slot: 3 },
  bone_pile: { sheet: 'b', slot: 4 },
  coral_shell: { sheet: 'b', slot: 5 },
  sand_skull: { sheet: 'b', slot: 6 },
  snow_drift: { sheet: 'b', slot: 7 },
  ice_shard: { sheet: 'b', slot: 8 },
  lava_vent: { sheet: 'b', slot: 9 },

  // Sheet C (5x2)
  fern_cluster: { sheet: 'c', slot: 0 },
  reeds: { sheet: 'c', slot: 1 },
  lily_pad: { sheet: 'c', slot: 2 },
  charred_stump: { sheet: 'c', slot: 3 },
  cracked_slab: { sheet: 'c', slot: 4 },
  moss_rocks: { sheet: 'c', slot: 5 },
  cobble_rubble: { sheet: 'c', slot: 6 },
  rune_circle: { sheet: 'c', slot: 7 },
  flag_red: { sheet: 'c', slot: 8 },
  flag_blue: { sheet: 'c', slot: 9 },

  // Sheet D (5x2 — matches Sheet E 1-to-1)
  coral_reef: { sheet: 'd', slot: 0 },
  anemone_cluster: { sheet: 'd', slot: 1 },
  sunken_amphora: { sheet: 'd', slot: 2 },
  frozen_pine: { sheet: 'd', slot: 3 },
  frost_pillar: { sheet: 'd', slot: 4 },
  frozen_barrel: { sheet: 'd', slot: 5 },
  desert_urn: { sheet: 'd', slot: 6 },
  sand_obelisk: { sheet: 'd', slot: 7 },
  desert_agave: { sheet: 'd', slot: 8 },
  moss_totem: { sheet: 'd', slot: 9 },

  // Sheet E (5x2 — matches Sheet F 1-to-1)
  clover_patch: { sheet: 'e', slot: 0 },
  hollow_log: { sheet: 'e', slot: 1 },
  magma_crystal: { sheet: 'e', slot: 2 },
  basalt_spire: { sheet: 'e', slot: 3 },
  ash_cauldron: { sheet: 'e', slot: 4 },
  void_crystal: { sheet: 'e', slot: 5 },
  obsidian_obelisk: { sheet: 'e', slot: 6 },
  arcane_brazier: { sheet: 'e', slot: 7 },
  stone_statue: { sheet: 'e', slot: 8 },
  weapon_rack: { sheet: 'e', slot: 9 },
};

/** Proportional visual scale relative to 48px TILE_SIZE (keeps props true to character 30x30 hitbox; stealth plants are oversized for full ambush camouflage). */
const PROP_VISUAL_SCALE: Partial<Record<MapPropKind, number>> = {
  lantern: 0.92,
  pillar_broken: 0.78,
  brazier: 0.74,
  barrel_deco: 0.72,
  crate_small: 0.72,
  stump: 0.74,
  charred_stump: 0.74,
  cactus: 0.78,
  crystal: 0.74,
  ice_shard: 0.72,
  mine_sign: 0.76,
  banner: 0.82,
  flag_red: 0.8,
  flag_blue: 0.8,
  bush: 1.24,
  fern_cluster: 1.26,
  reeds: 1.28,
  flowers: 0.58,
  mushroom: 0.54,
  coral_shell: 0.56,
  bone_pile: 0.62,
  sand_skull: 0.56,
  snow_drift: 0.68,
  cobble_rubble: 0.66,
  moss_rocks: 0.68,
  lava_vent: 0.66,
  lily_pad: 0.52,
  log: 0.76,
  cracked_slab: 0.8,
  rune_circle: 0.82,
  // Sheet E
  coral_reef: 0.76,
  anemone_cluster: 0.66,
  sunken_amphora: 0.74,
  frozen_pine: 0.84,
  frost_pillar: 0.8,
  frozen_barrel: 0.74,
  desert_urn: 0.74,
  sand_obelisk: 0.8,
  desert_agave: 0.72,
  moss_totem: 0.78,
  // Sheet F
  clover_patch: 0.68,
  hollow_log: 0.76,
  magma_crystal: 0.76,
  basalt_spire: 0.78,
  ash_cauldron: 0.76,
  void_crystal: 0.76,
  obsidian_obelisk: 0.82,
  arcane_brazier: 0.78,
  stone_statue: 0.8,
  weapon_rack: 0.8,
};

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
  'anemone_cluster',
  'clover_patch',
  'hollow_log',
  'wall_shield',
  'wall_rune_crack',
  'wall_lava_grate',
  'moss_arch',
]);

const SHEET_COLS = 5;
const SHEET_ROWS = 2;
const PROP_BAKED_SIZE = 64;

const spriteCache = new Map<MapPropKind, HTMLCanvasElement>();
const destroyedSlotCache = new Map<string, HTMLCanvasElement>();
const scorchedSpriteCache = new Map<string, HTMLCanvasElement>();
const biomeFoliageCache = new Map<string, HTMLCanvasElement>();
const animFramesCache = new Map<MapPropKind, HTMLCanvasElement[]>();
const dataUrlCache = new Map<MapPropKind, string>();
const destroyedDataUrlCache = new Map<MapPropKind, string>();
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
  destroyedDataUrlCache.clear();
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
type InteriorMagentaMode = boolean | 'strict';

function stripMagentaChroma(
  data: Uint8ClampedArray,
  w: number,
  h: number,
  stripInteriorMagenta: InteriorMagentaMode = false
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

  if (stripInteriorMagenta === 'strict') {
    for (let p = 0; p < w * h; p++) {
      const idx = p * 4;
      if (data[idx + 3] === 0) continue;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];
      if (r >= 228 && b >= 228 && g <= 42 && Math.abs(r - b) <= 32) {
        data[idx + 3] = 0;
      }
    }
  } else if (stripInteriorMagenta) {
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
  stripInteriorMagenta: InteriorMagentaMode = false,
  skipKinds?: ReadonlySet<MapPropKind>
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
    if (skipKinds?.has(kind)) continue;
    const col = i % SHEET_COLS;
    const row = Math.floor(i / SHEET_COLS);
    const rx0 = Math.floor(col * cellW);
    const ry0 = Math.floor(row * cellH);
    const rx1 = Math.min(sw, Math.ceil((col + 1) * cellW));
    const ry1 = Math.min(sh, Math.ceil((row + 1) * cellH));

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

function bakeDestroyedSheet(
  img: HTMLImageElement,
  sheetId: DestroyedSheetId,
  stripInteriorMagenta: InteriorMagentaMode = true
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
  const insetX = Math.max(2, Math.round(cellW * 0.02));
  const insetY = Math.max(2, Math.round(cellH * 0.02));
  const data = imgData.data;

  for (let i = 0; i < SHEET_COLS * SHEET_ROWS; i++) {
    const col = i % SHEET_COLS;
    const row = Math.floor(i / SHEET_COLS);
    const rx0 = Math.floor(col * cellW) + insetX;
    const ry0 = Math.floor(row * cellH) + insetY;
    const rx1 = Math.min(sw, Math.ceil((col + 1) * cellW) - insetX);
    const ry1 = Math.min(sh, Math.ceil((row + 1) * cellH) - insetY);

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
    const dx = Math.round((PROP_BAKED_SIZE - dw) / 2);
    const dy = Math.round((PROP_BAKED_SIZE - dh) / 2);
    bCtx.drawImage(fullCanvas, minX, minY, bw, bh, dx, dy, dw, dh);
    destroyedSlotCache.set(`${sheetId}:${i}`, baked);
  }
  notifyListeners();
}

function bakeAnimatedRows(
  img: HTMLImageElement,
  cols: number,
  rows: number,
  stripInteriorMagenta: boolean,
  onRowReady: (rowIndex: number, frames: HTMLCanvasElement[]) => void,
  cellInsetRatio = 0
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
  const insetX = cellInsetRatio > 0 ? Math.max(1, Math.round(cellW * cellInsetRatio)) : 0;
  const insetY = cellInsetRatio > 0 ? Math.max(1, Math.round(cellH * cellInsetRatio)) : 0;
  const data = imgData.data;

  for (let r = 0; r < rows; r++) {
    let rowMinX = sw;
    let rowMinY = sh;
    let rowMaxX = 0;
    let rowMaxY = 0;
    const cellHasContent: boolean[] = [];

    for (let c = 0; c < cols; c++) {
      const rx0 = Math.floor(c * cellW);
      const ry0 = Math.floor(r * cellH);
      const sx0 = rx0 + insetX;
      const sy0 = ry0 + insetY;
      const sx1 = Math.min(sw, Math.ceil((c + 1) * cellW) - insetX);
      const sy1 = Math.min(sh, Math.ceil((r + 1) * cellH) - insetY);
      let minX = sx1;
      let minY = sy1;
      let maxX = sx0 - 1;
      let maxY = sy0 - 1;
      for (let y = sy0; y < sy1; y++) {
        for (let x = sx0; x < sx1; x++) {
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
  stripInteriorMagenta = false,
  cellInsetRatio = 0
): void {
  bakeAnimatedRows(
    img,
    cols,
    rows,
    stripInteriorMagenta,
    (r, frames) => {
      const kind = rowLayouts[r];
      if (!kind) return;
      animFramesCache.set(kind, frames);
      spriteCache.set(kind, frames[0]);
    },
    cellInsetRatio
  );
}

export function ensurePropSheetsLoaded(): void {
  if (loadStarted || typeof Image === 'undefined' || typeof document === 'undefined') return;
  loadStarted = true;

  const baseUrl = import.meta.env?.BASE_URL ?? '/';
  const skipStaticKinds = new Set<MapPropKind>(['lantern']);
  const specs: Array<{
    src: string;
    layout: readonly MapPropKind[];
    stripInterior?: InteriorMagentaMode;
    skipKinds?: ReadonlySet<MapPropKind>;
  }> = [
    { src: `${baseUrl}${PROPS_SHEET_A_PATH}`, layout: SHEET_A_LAYOUT },
    { src: `${baseUrl}${PROPS_SHEET_B_PATH}`, layout: SHEET_B_LAYOUT, skipKinds: skipStaticKinds },
    { src: `${baseUrl}${PROPS_SHEET_C_PATH}`, layout: SHEET_C_LAYOUT, stripInterior: true },
    { src: `${baseUrl}${PROPS_SHEET_D_PATH}`, layout: SHEET_D_LAYOUT, stripInterior: true },
    { src: propsSheetEUrl, layout: SHEET_E_LAYOUT, stripInterior: 'strict' },
    { src: propsSheetFUrl, layout: SHEET_F_LAYOUT, stripInterior: 'strict' },
  ];

  for (const spec of specs) {
    const img = new Image();
    const process = () => {
      try {
        bakeSheetIntoProps(img, spec.layout, spec.stripInterior ?? false, spec.skipKinds);
      } catch {
        // Ignore decode failure
      }
    };
    img.onload = process;
    img.src = spec.src;
    if (img.complete && img.naturalWidth > 0) {
      process();
    }
  }

  const animSpecs: Array<{
    src: string;
    rows: readonly (MapPropKind | null)[];
    cols: number;
    rowCount: number;
    stripInterior?: boolean;
    cellInsetRatio?: number;
  }> = [
    { src: `${baseUrl}${ANIM_BRAZIER_LAVA_PATH}`, rows: ['brazier', 'lava_vent'], cols: 4, rowCount: 2 },
    { src: postLanternAnimUrl, rows: ['lantern'], cols: 4, rowCount: 1, stripInterior: true, cellInsetRatio: 0.02 },
    { src: `${baseUrl}${ANIM_FLAGS_SHEET_PATH}`, rows: ['flag_red', 'flag_blue'], cols: 4, rowCount: 2 },
    { src: `${baseUrl}${ANIM_DECO_TORCHES_PATH}`, rows: ['wall_torch', 'crystal'], cols: 4, rowCount: 2, stripInterior: true },
  ];

  for (const spec of animSpecs) {
    const img = new Image();
    const process = () => {
      try {
        bakeAnimatedStrip(
          img,
          spec.rows,
          spec.cols,
          spec.rowCount,
          Boolean(spec.stripInterior),
          spec.cellInsetRatio ?? 0
        );
      } catch {
        // Ignore decode failure
      }
    };
    img.onload = process;
    img.src = spec.src;
    if (img.complete && img.naturalWidth > 0) {
      process();
    }
  }

  // Bomb-destroyed prop remnants sheets (5 x 5x2 = 50 unique 1-to-1 destroyed sprites)
  const destroyedSpecs: Array<{ id: DestroyedSheetId; url: string; stripInterior?: InteriorMagentaMode }> = [
    { id: 'a', url: propsDestroyedSheetUrl, stripInterior: true },
    { id: 'b', url: propsDestroyedBSheetUrl, stripInterior: true },
    { id: 'c', url: propsDestroyedCSheetUrl, stripInterior: true },
    { id: 'd', url: propsDestroyedDSheetUrl, stripInterior: 'strict' },
    { id: 'e', url: propsDestroyedESheetUrl, stripInterior: 'strict' },
  ];
  for (const ds of destroyedSpecs) {
    const destroyedImg = new Image();
    const processDestroyed = () => {
      try {
        bakeDestroyedSheet(destroyedImg, ds.id, ds.stripInterior ?? true);
      } catch {
        // Ignore decode failure
      }
    };
    destroyedImg.onload = processDestroyed;
    destroyedImg.src = ds.url;
    if (destroyedImg.complete && destroyedImg.naturalWidth > 0) {
      processDestroyed();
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

function getDestroyedPropSprite(kind: MapPropKind): HTMLCanvasElement | null {
  const ref = DESTROYED_REF_BY_PROP[kind];
  if (!ref) return null;
  return destroyedSlotCache.get(`${ref.sheet}:${ref.slot}`) ?? null;
}

const BIOME_FOLIAGE_TINT: Record<WallThemeId, { r: number; g: number; b: number; overlay: string; overlayAlpha: number } | null> = {
  moss: null,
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

export function getDestroyedPropDataUrl(kind: MapPropKind): string {
  ensurePropSheetsLoaded();
  const existing = destroyedDataUrlCache.get(kind);
  if (existing) return existing;
  const sprite = getDestroyedPropSprite(kind);
  if (!sprite) return '';
  try {
    const url = sprite.toDataURL('image/png');
    destroyedDataUrlCache.set(kind, url);
    return url;
  } catch {
    return '';
  }
}

const propGlowCache = new Map<string, HTMLCanvasElement>();

function getCachedPropGlowSprite(glowColor: string): HTMLCanvasElement | null {
  const cached = propGlowCache.get(glowColor);
  if (cached) return cached;
  if (typeof document === 'undefined') return null;
  try {
    const size = 128;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const gCtx = canvas.getContext('2d');
    if (!gCtx) return null;
    const half = size / 2;
    const grad = gCtx.createRadialGradient(half, half, 4, half, half, half);
    grad.addColorStop(0, `${glowColor}40`);
    grad.addColorStop(0.55, `${glowColor}16`);
    grad.addColorStop(1, `${glowColor}00`);
    gCtx.fillStyle = grad;
    gCtx.fillRect(0, 0, size, size);
    propGlowCache.set(glowColor, canvas);
    return canvas;
  } catch {
    return null;
  }
}

export interface DrawMapPropsOptions {
  runtimeStates?: ReadonlyMap<string, PropRuntimeState>;
  forceBlastPreview?: boolean;
  wallTheme?: WallThemeId;
  wallThemes?: readonly (readonly (WallThemeId | null)[])[];
  floorTheme?: WallThemeId;
  floorThemes?: readonly (readonly (WallThemeId | null)[])[];
  visBounds?: { minX: number; minY: number; maxX: number; maxY: number } | null;
}

function resolvePropRenderBiome(
  gx: number,
  gy: number,
  layer: 'ground' | 'low' | 'wall',
  options?: DrawMapPropsOptions
): WallThemeId | undefined {
  if (layer === 'wall') {
    return options?.wallThemes?.[gy]?.[gx] ?? options?.wallTheme;
  }
  return options?.floorThemes?.[gy]?.[gx] ?? options?.floorTheme ?? options?.wallTheme;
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
  const vb = options?.visBounds;

  ctx.save();
  ctx.imageSmoothingEnabled = false;

  for (let i = 0; i < props.length; i++) {
    const p = props[i];
    const wx = p.gx * TILE_SIZE;
    const wy = p.gy * TILE_SIZE;
    if (vb && (wx + TILE_SIZE < vb.minX || wx > vb.maxX || wy + TILE_SIZE < vb.minY || wy > vb.maxY)) {
      continue;
    }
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

    if (damageState === 'destroyed') {
      if (layer === 'wall') continue;
      const destroyedSprite = getDestroyedPropSprite(p.kind);
      if (!destroyedSprite) continue;
      const remSize = Math.round(TILE_SIZE * (isSolidPropKind(p.kind) ? 0.72 : 0.64));
      const rx = Math.round(wx + (TILE_SIZE - remSize) * 0.5);
      const ry = Math.round(wy + (TILE_SIZE - remSize) * 0.54);
      const flipRem = (p.variant ?? 0) % 2 === 1;
      ctx.save();
      ctx.globalAlpha = 0.9;
      if (flipRem) {
        ctx.translate(wx + TILE_SIZE * 0.5, ry + remSize * 0.5);
        ctx.scale(-1, 1);
        ctx.drawImage(destroyedSprite, -remSize * 0.5, -remSize * 0.5, remSize, remSize);
      } else {
        ctx.drawImage(destroyedSprite, rx, ry, remSize, remSize);
      }
      ctx.restore();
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

    // Cached atmospheric glow sprite (zero per-frame createRadialGradient allocations)
    if (def.glowColor && def.glowRadiusPx && !isExtinguished) {
      const glowCanvas = getCachedPropGlowSprite(def.glowColor);
      if (glowCanvas) {
        const pulse = 0.86 + 0.14 * Math.sin(animTimeMs * 0.005 + p.gx * 1.7 + p.gy * 2.3);
        const r = def.glowRadiusPx * pulse * (damageState === 'scorched' ? 0.65 : 1);
        const cx = wx + TILE_SIZE * 0.5;
        const cy = wy + (p.kind === 'lantern' ? TILE_SIZE * 0.28 : layer === 'wall' ? TILE_SIZE * 0.52 : TILE_SIZE * 0.48);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.drawImage(glowCanvas, cx - r, cy - r, r * 2, r * 2);
        ctx.restore();
      }
    }

    const defaultScale = layer === 'ground' ? 0.78 : layer === 'wall' ? 0.86 : 0.82;
    const scale = PROP_VISUAL_SCALE[p.kind] ?? defaultScale;
    const drawSize = Math.round(TILE_SIZE * scale);
    const drawX = Math.round(wx + (TILE_SIZE - drawSize) * 0.5);
    let drawY: number;
    if (layer === 'wall') {
      const yOffset = TOP_ANCHORED_PROPS.has(p.kind) ? 3 : 2;
      drawY = Math.round(wy + (TILE_SIZE - drawSize) * 0.5 + yOffset);
    } else if (CENTER_ANCHORED_PROPS.has(p.kind) || layer === 'ground') {
      drawY = Math.round(wy + (TILE_SIZE - drawSize) * 0.5);
    } else {
      // Standing low props (crates, barrels, lamp posts, braziers, pillars) anchor cleanly at bottom of tile
      drawY = Math.round(wy + TILE_SIZE - 4 - drawSize);
    }

    if (
      layer === 'low' &&
      (isSolidPropKind(p.kind) ||
        p.kind === 'stump' ||
        p.kind === 'cactus' ||
        p.kind === 'coral_reef' ||
        p.kind === 'desert_agave' ||
        p.kind === 'magma_crystal' ||
        p.kind === 'void_crystal')
    ) {
      const shadowRx = p.kind === 'lantern' ? drawSize * 0.22 : drawSize * 0.36;
      const shadowRy = drawSize * 0.12;
      ctx.save();
      ctx.fillStyle = 'rgba(8, 12, 20, 0.28)';
      ctx.beginPath();
      ctx.ellipse(wx + TILE_SIZE * 0.5, wy + TILE_SIZE - 5, shadowRx, shadowRy, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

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

    const cellBiome = resolvePropRenderBiome(p.gx, p.gy, layer, options);
    const biomeSprite = getBiomeFoliageSprite(p.kind, sprite, cellBiome);
    const activeSprite = damageState === 'scorched' ? getScorchedSprite(p.kind, biomeSprite, cellBiome) : biomeSprite;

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
        drawY - pivotY,
        drawSize,
        drawSize
      );
    } else {
      ctx.drawImage(activeSprite, drawX, drawY, drawSize, drawSize);
    }
    ctx.restore();

    if (st && st.flashTimerMs > 0) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = Math.min(0.55, st.flashTimerMs / 210);
      ctx.drawImage(activeSprite, drawX, drawY, drawSize, drawSize);
      ctx.restore();
    }
  }

  ctx.restore();
}

/**
 * Draws the front overlapping canopy pass for intact walkable stealth vegetation
 * (`bush`, `fern_cluster`, `reeds`) AFTER entities so depth reads naturally.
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
  const vb = options?.visBounds;
  const clipTopRatio = 0.06;

  ctx.save();
  ctx.imageSmoothingEnabled = false;

  for (let i = 0; i < props.length; i++) {
    const p = props[i];
    if (!isStealthVegetationKind(p.kind)) continue;
    const wx = p.gx * TILE_SIZE;
    const wy = p.gy * TILE_SIZE;
    if (vb && (wx + TILE_SIZE < vb.minX || wx > vb.maxX || wy + TILE_SIZE < vb.minY || wy > vb.maxY)) {
      continue;
    }
    if (accessibleMask && accessibleGridW > 0) {
      const idx = p.gy * accessibleGridW + p.gx;
      if (idx < 0 || idx >= accessibleMask.length || accessibleMask[idx] === 0) continue;
    }

    const st = runtimeStates?.get(`${p.gx},${p.gy}`);
    if (st && st.damageState === 'destroyed') continue;

    const baseSprite = spriteCache.get(p.kind);
    if (!baseSprite) continue;
    const cellBiome = resolvePropRenderBiome(p.gx, p.gy, 'low', options);
    const sprite = getBiomeFoliageSprite(p.kind, baseSprite, cellBiome);
    const activeSprite = st?.damageState === 'scorched' ? getScorchedSprite(p.kind, sprite, cellBiome) : sprite;

    const scale = PROP_VISUAL_SCALE[p.kind] ?? 1.24;
    const drawSize = Math.round(TILE_SIZE * scale);
    const drawY = Math.round(wy + TILE_SIZE + 2 - drawSize);
    const flipX = (p.variant ?? 0) % 2 === 1;

    // Empty stealth plants stay completely still and 100% opaque — ONLY occupied plants rustle!
    let rustleAngle = 0;
    let rustleShiftX = 0;
    const rustleAlpha = 1;
    if (st && st.rustleTimerMs > 0) {
      const progress = Math.min(1, st.rustleTimerMs / 380);
      const shake = Math.sin(progress * Math.PI * 5.2) * progress;
      rustleAngle = shake * 0.14 * st.rustleDir;
      rustleShiftX = shake * 2.8 * st.rustleDir;
    }

    const overhangX = Math.max(8, Math.ceil((drawSize - TILE_SIZE) * 0.5) + 4);
    const overhangTop = Math.max(8, drawSize - TILE_SIZE + 4);

    ctx.save();
    ctx.beginPath();
    ctx.rect(
      wx - overhangX,
      wy - overhangTop + TILE_SIZE * clipTopRatio,
      TILE_SIZE + overhangX * 2,
      drawSize + 8
    );
    ctx.clip();

    ctx.globalAlpha = rustleAlpha;
    const pivotY = wy + TILE_SIZE * 0.9;
    ctx.translate(wx + TILE_SIZE / 2 + rustleShiftX, pivotY);
    if (rustleAngle !== 0) ctx.rotate(rustleAngle);
    if (flipX) ctx.scale(-1, 1);
    ctx.drawImage(activeSprite, -drawSize / 2, drawY - pivotY, drawSize, drawSize);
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
  accessibleGridW = 0,
  wallTheme?: WallThemeId,
  floorTheme?: WallThemeId,
  floorThemes?: readonly (readonly (WallThemeId | null)[])[],
  wallThemes?: readonly (readonly (WallThemeId | null)[])[],
  visBounds?: { minX: number; minY: number; maxX: number; maxY: number } | null
): void {
  if (!attachments || attachments.length === 0) return;
  ensurePropSheetsLoaded();

  ctx.save();
  ctx.imageSmoothingEnabled = false;

  for (let i = 0; i < attachments.length; i++) {
    const att = attachments[i];
    const wx = att.gx * TILE_SIZE;
    const wy = att.gy * TILE_SIZE;
    if (visBounds && (wx + TILE_SIZE < visBounds.minX || wx > visBounds.maxX || wy + TILE_SIZE < visBounds.minY || wy > visBounds.maxY)) {
      continue;
    }
    if (accessibleMask && accessibleGridW > 0) {
      const idx = att.gy * accessibleGridW + att.gx;
      if (idx < 0 || idx >= accessibleMask.length || accessibleMask[idx] === 0) continue;
    }

    const animFrames = animFramesCache.get(att.kind);
    const frameMs = ANIM_FRAME_MS[att.kind];
    const baseSprite =
      animFrames && animFrames.length > 1 && frameMs
        ? animFrames[Math.floor((animTimeMs / frameMs + att.gx * 1.7 + att.gy * 2.9) % animFrames.length)]
        : spriteCache.get(att.kind);
    if (!baseSprite) continue;
    const cellBiome =
      att.slot === 'shore_water' || att.slot === 'shore_lava'
        ? (floorThemes?.[att.gy]?.[att.gx] ?? floorTheme ?? wallTheme)
        : (wallThemes?.[att.gy]?.[att.gx] ?? wallTheme);
    const sprite = getBiomeFoliageSprite(att.kind, baseSprite, cellBiome);

    if (att.slot === 'shore_water') {
      const bob = Math.sin(animTimeMs * 0.0028 + att.gx * 1.4 + att.gy * 2.1) * 1.2;
      const sz = 22;
      ctx.globalAlpha = 0.88;
      ctx.drawImage(sprite, wx + (TILE_SIZE - sz) / 2, wy + (TILE_SIZE - sz) / 2 + bob, sz, sz);
      ctx.globalAlpha = 1;
      continue;
    }

    if (att.slot === 'shore_lava') {
      const sz = 26;
      ctx.globalAlpha = 0.72 + 0.16 * Math.sin(animTimeMs * 0.004 + att.gx + att.gy);
      ctx.drawImage(sprite, wx + (TILE_SIZE - sz) / 2, wy + (TILE_SIZE - sz) / 2, sz, sz);
      ctx.globalAlpha = 1;
      continue;
    }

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

export function drawCombatDecals2D(
  _ctx: CanvasRenderingContext2D,
  _decals: readonly CombatDecal[] | undefined,
  _accessibleMask?: Uint8Array | null,
  _accessibleGridW = 0
): void {
  // Intentionally no-op: only real sprite assets are rendered on the arena floor.
}

export function drawAnimatedPropSprite2D(
  ctx: CanvasRenderingContext2D,
  kind: MapPropKind,
  cx: number,
  cy: number,
  size: number,
  animTimeMs: number,
  phaseOffset = 0
): boolean {
  ensurePropSheetsLoaded();
  const animFrames = animFramesCache.get(kind);
  const frameMs = ANIM_FRAME_MS[kind];
  const sprite =
    animFrames && animFrames.length > 0 && frameMs
      ? animFrames[Math.floor((animTimeMs / frameMs + phaseOffset) % animFrames.length)]
      : spriteCache.get(kind);
  if (!sprite) return false;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(sprite, cx - size / 2, cy - size / 2, size, size);
  ctx.restore();
  return true;
}

ensurePropSheetsLoaded();
