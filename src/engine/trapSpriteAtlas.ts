import type { Direction, PressureTrapKind, PressureTrapPhase, WallThemeId } from '../game/types';
import type { FloorSurfaceClass } from '../game/mapProps';
import { getTrapRadiusTiles } from '../game/trapCatalog';
import { BIOME_BOARD_THEMES, getBiomeConnectedWallCanvas, getBoardSpriteVersion } from './boardSprites';
import { getCastleArchitectureSprite } from './castleArchitectureAtlas';

import terrainSheetUrl from '../assets/images/traps_sheet_terrain_1798520611765.jpg';
import hazardSheetUrl from '../assets/images/traps_sheet_hazard_1798520611913.jpg';
import fieldSheetUrl from '../assets/images/traps_sheet_field_1798520612907.jpg';
import portalSheetUrl from '../assets/images/traps_sheet_portal_1798520614071.jpg';
import activeSheetUrl from '../assets/images/traps_sheet_active_1798520613681.jpg';
import fxDoorsSheetUrl from '../assets/images/traps_fx_doors_1798520615302.jpg';
import trapsDestroyedSheetUrl from '../assets/images/traps_destroyed_sheet_1798564470278.jpg';
import trapsDestroyedBSheetUrl from '../assets/images/traps_destroyed_b_1798566645348.jpg';
import trapsTurretDirsSheetUrl from '../assets/images/traps_turret_dirs_sheet_1798564471070.jpg';
import roomDoorArchSheetUrl from '../assets/images/room_door_zenithal_1798569473330.jpg';

export type RealTrapSpriteKey =
  | 'crumble_floor'
  | 'crumble_broken'
  | 'push_plate'
  | 'ice_slide'
  | 'shock_tile'
  | 'gravity_well'
  | 'turntable'
  | 'magnet_field'
  | 'silence_field'
  | 'swap_portal'
  | 'rift_portal'
  | 'fog_emitter'
  | 'snare_vines'
  | 'snare_active'
  | 'turret'
  | 'turret_up'
  | 'turret_right'
  | 'turret_down'
  | 'turret_left'
  | 'decoy_clone'
  | 'turret_bolt'
  | 'room_door_wood'
  | 'door_arch_closed'
  | 'door_arch_open'
  | 'door_vert_closed'
  | 'door_vert_open'
  | 'destroyed_vines'
  | 'destroyed_turret'
  | 'destroyed_fog'
  | 'destroyed_plate'
  | 'destroyed_shock'
  | 'destroyed_magnet'
  | 'destroyed_silence'
  | 'destroyed_spikes';

export interface TrapTerrainContext {
  surfaceClass?: FloorSurfaceClass;
  floorTheme?: WallThemeId;
}

export interface TrapTerrainPalette {
  shadow: string;
  rim: string;
  wash: string;
}

export function getTrapTerrainPalette(ctx?: TrapTerrainContext): TrapTerrainPalette {
  const surface = ctx?.surfaceClass;
  const theme = ctx?.floorTheme;
  if (surface === 'grass') {
    return {
      shadow: 'rgba(12, 34, 16, 0.34)',
      rim: 'rgba(74, 128, 60, 0.45)',
      wash: 'rgba(34, 72, 30, 0.22)',
    };
  }
  if (surface === 'dirt') {
    return {
      shadow: 'rgba(42, 24, 12, 0.36)',
      rim: 'rgba(148, 104, 64, 0.44)',
      wash: 'rgba(92, 58, 30, 0.22)',
    };
  }
  if (surface === 'wood' || surface === 'bridge') {
    return {
      shadow: 'rgba(40, 22, 10, 0.38)',
      rim: 'rgba(156, 108, 62, 0.42)',
      wash: 'rgba(98, 60, 28, 0.2)',
    };
  }
  if (theme === 'ice') {
    return {
      shadow: 'rgba(14, 48, 72, 0.3)',
      rim: 'rgba(147, 197, 253, 0.46)',
      wash: 'rgba(56, 130, 184, 0.18)',
    };
  }
  if (theme === 'sandstone') {
    return {
      shadow: 'rgba(62, 40, 16, 0.32)',
      rim: 'rgba(217, 169, 98, 0.44)',
      wash: 'rgba(148, 102, 42, 0.18)',
    };
  }
  if (theme === 'volcanic' || theme === 'obsidian') {
    return {
      shadow: 'rgba(18, 10, 22, 0.42)',
      rim: 'rgba(104, 86, 122, 0.42)',
      wash: 'rgba(44, 30, 56, 0.22)',
    };
  }
  if (theme === 'coral') {
    return {
      shadow: 'rgba(12, 44, 48, 0.32)',
      rim: 'rgba(94, 180, 174, 0.42)',
      wash: 'rgba(20, 104, 100, 0.18)',
    };
  }
  return {
    shadow: 'rgba(15, 23, 42, 0.34)',
    rim: 'rgba(100, 116, 139, 0.4)',
    wash: 'rgba(51, 65, 85, 0.18)',
  };
}

type SheetId =
  | 'terrain'
  | 'hazard'
  | 'field'
  | 'portal'
  | 'active'
  | 'fx'
  | 'destroyed'
  | 'destroyedB'
  | 'turretDirs'
  | 'doorArch';

interface SpriteAtlasSlot {
  sheet: SheetId;
  col: 0 | 1;
  row: 0 | 1;
}

const SHEET_URLS: Record<SheetId, string> = {
  terrain: terrainSheetUrl,
  hazard: hazardSheetUrl,
  field: fieldSheetUrl,
  portal: portalSheetUrl,
  active: activeSheetUrl,
  fx: fxDoorsSheetUrl,
  destroyed: trapsDestroyedSheetUrl,
  destroyedB: trapsDestroyedBSheetUrl,
  turretDirs: trapsTurretDirsSheetUrl,
  doorArch: roomDoorArchSheetUrl,
};

const SPRITE_SLOTS: Record<RealTrapSpriteKey, SpriteAtlasSlot> = {
  crumble_floor: { sheet: 'terrain', col: 0, row: 0 },
  push_plate: { sheet: 'terrain', col: 1, row: 0 },
  ice_slide: { sheet: 'terrain', col: 0, row: 1 },

  shock_tile: { sheet: 'hazard', col: 0, row: 1 },

  gravity_well: { sheet: 'field', col: 0, row: 0 },
  turntable: { sheet: 'field', col: 1, row: 0 },
  magnet_field: { sheet: 'field', col: 0, row: 1 },
  silence_field: { sheet: 'field', col: 1, row: 1 },

  swap_portal: { sheet: 'portal', col: 0, row: 0 },
  rift_portal: { sheet: 'portal', col: 1, row: 0 },
  fog_emitter: { sheet: 'portal', col: 0, row: 1 },
  snare_vines: { sheet: 'portal', col: 1, row: 1 },

  turret: { sheet: 'active', col: 1, row: 0 },
  decoy_clone: { sheet: 'active', col: 0, row: 1 },

  turret_bolt: { sheet: 'fx', col: 0, row: 0 },
  room_door_wood: { sheet: 'fx', col: 1, row: 0 },
  door_arch_closed: { sheet: 'doorArch', col: 0, row: 0 },
  door_arch_open: { sheet: 'doorArch', col: 1, row: 0 },
  door_vert_closed: { sheet: 'doorArch', col: 0, row: 0 },
  door_vert_open: { sheet: 'doorArch', col: 1, row: 0 },
  crumble_broken: { sheet: 'fx', col: 0, row: 1 },
  snare_active: { sheet: 'fx', col: 1, row: 1 },

  destroyed_vines: { sheet: 'destroyed', col: 0, row: 0 },
  destroyed_turret: { sheet: 'destroyed', col: 1, row: 0 },
  destroyed_fog: { sheet: 'destroyed', col: 0, row: 1 },
  destroyed_plate: { sheet: 'destroyed', col: 1, row: 1 },
  destroyed_shock: { sheet: 'destroyedB', col: 0, row: 0 },
  destroyed_magnet: { sheet: 'destroyedB', col: 1, row: 0 },
  destroyed_silence: { sheet: 'destroyedB', col: 0, row: 1 },
  destroyed_spikes: { sheet: 'destroyedB', col: 1, row: 1 },

  turret_up: { sheet: 'turretDirs', col: 0, row: 0 },
  turret_right: { sheet: 'turretDirs', col: 1, row: 0 },
  turret_down: { sheet: 'turretDirs', col: 0, row: 1 },
  turret_left: { sheet: 'turretDirs', col: 1, row: 1 },
};

const STONE_BORDER_STRIP_KEYS = new Set<RealTrapSpriteKey>([
  'gravity_well',
  'turntable',
  'magnet_field',
  'silence_field',
  'swap_portal',
  'rift_portal',
  'fog_emitter',
  'snare_vines',
  'snare_active',
  'push_plate',
  'shock_tile',
]);

const TRAP_FOOTPRINT_SCALE: Partial<Record<PressureTrapKind, number>> = {
  turret: 0.72,
  fog_emitter: 0.72,
  push_plate: 0.76,
  shock_tile: 0.76,
  turntable: 0.78,
  gravity_well: 0.78,
  magnet_field: 0.78,
  silence_field: 0.78,
  swap_portal: 0.8,
  rift_portal: 0.8,
  snare_vines: 0.82,
  crumble_floor: 0.88,
  ice_slide: 0.88,
};

const GROUND_STEALTH_TRAP_KINDS = new Set<PressureTrapKind>([
  'crumble_floor',
  'snare_vines',
  'shock_tile',
  'push_plate',
]);

const sheetImages: Partial<Record<SheetId, HTMLImageElement>> = {};
const sheetLoading = new Set<SheetId>();
const slicedCache = new Map<RealTrapSpriteKey, HTMLCanvasElement>();
const themedDoorCache = new Map<string, HTMLCanvasElement>();

function ensureSheetLoaded(sheet: SheetId): HTMLImageElement | null {
  if (typeof Image === 'undefined' || typeof document === 'undefined') return null;
  const existing = sheetImages[sheet];
  if (existing && existing.complete && existing.naturalWidth > 0) return existing;
  if (!sheetLoading.has(sheet)) {
    sheetLoading.add(sheet);
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => {
      sheetImages[sheet] = img;
    };
    img.onerror = () => {
      sheetLoading.delete(sheet);
    };
    img.src = SHEET_URLS[sheet];
    sheetImages[sheet] = img;
  }
  return null;
}

function stripMagentaChroma(
  data: Uint8ClampedArray,
  w: number,
  h: number,
  stripInteriorMagenta = true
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

/**
 * Strips baked dark slate/cobblestone square borders from circular/organic trap quadrants
 * via a border-seeded flood fill outside the inner mechanism radius so the real terrain shows through.
 */
function stripBakedOuterStoneSquare(data: Uint8ClampedArray, w: number, h: number): void {
  const cx = w * 0.5;
  const cy = h * 0.5;
  const keepRadius = w * 0.34;
  const visited = new Uint8Array(w * h);
  const queue = new Int32Array(w * h);
  let head = 0;
  let tail = 0;

  const isOuterStonePixel = (x: number, y: number, idx: number): boolean => {
    if (data[idx + 3] === 0) return true;
    const dist = Math.hypot(x + 0.5 - cx, y + 0.5 - cy);
    if (dist <= keepRadius) return false;
    const r = data[idx];
    const g = data[idx + 1];
    const b = data[idx + 2];
    const maxC = Math.max(r, g, b);
    const minC = Math.min(r, g, b);
    const lum = r + g + b;
    // Near-black or desaturated dark stone/slate square tiles
    return lum <= 265 && maxC <= 96 && maxC - minC <= 36;
  };

  const pushIfStone = (x: number, y: number): void => {
    const p = y * w + x;
    if (visited[p]) return;
    if (isOuterStonePixel(x, y, p * 4)) {
      visited[p] = 1;
      queue[tail++] = p;
    }
  };

  for (let x = 0; x < w; x++) {
    pushIfStone(x, 0);
    pushIfStone(x, h - 1);
  }
  for (let y = 0; y < h; y++) {
    pushIfStone(0, y);
    pushIfStone(w - 1, y);
  }

  while (head < tail) {
    const p = queue[head++];
    data[p * 4 + 3] = 0;
    const x = p % w;
    const y = (p - x) / w;
    if (x > 0 && !visited[p - 1] && isOuterStonePixel(x - 1, y, (p - 1) * 4)) {
      visited[p - 1] = 1;
      queue[tail++] = p - 1;
    }
    if (x + 1 < w && !visited[p + 1] && isOuterStonePixel(x + 1, y, (p + 1) * 4)) {
      visited[p + 1] = 1;
      queue[tail++] = p + 1;
    }
    if (y > 0 && !visited[p - w] && isOuterStonePixel(x, y - 1, (p - w) * 4)) {
      visited[p - w] = 1;
      queue[tail++] = p - w;
    }
    if (y + 1 < h && !visited[p + w] && isOuterStonePixel(x, y + 1, (p + w) * 4)) {
      visited[p + w] = 1;
      queue[tail++] = p + w;
    }
  }
}

function trimOpaqueCanvas(
  source: HTMLCanvasElement,
  options: { horizontalCropInsetRatio?: number; addSideOutline?: boolean } = {}
): HTMLCanvasElement {
  const ctx = source.getContext('2d', { willReadFrequently: true });
  if (!ctx) return source;
  const w = source.width;
  const h = source.height;
  const data = ctx.getImageData(0, 0, w, h).data;

  let minX = w;
  let minY = h;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < h; y++) {
    const row = y * w;
    for (let x = 0; x < w; x++) {
      if (data[((row + x) << 2) + 3] > 20) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX <= minX || maxY <= minY) return source;

  const spanW = maxX - minX + 1;
  if (options.horizontalCropInsetRatio && options.horizontalCropInsetRatio > 0) {
    const inset = Math.round(spanW * options.horizontalCropInsetRatio);
    minX = Math.min(maxX - 8, minX + inset);
    maxX = Math.max(minX + 8, maxX - inset);
  }

  const tw = maxX - minX + 1;
  const th = maxY - minY + 1;
  const out = document.createElement('canvas');
  out.width = tw;
  out.height = th;
  const octx = out.getContext('2d');
  if (!octx) return source;
  octx.imageSmoothingEnabled = false;
  octx.drawImage(source, minX, minY, tw, th, 0, 0, tw, th);

  if (options.addSideOutline) {
    const oData = octx.getImageData(0, 0, tw, th);
    const od = oData.data;
    const borderPx = Math.max(1, Math.round(tw * 0.025));
    for (let y = 0; y < th; y++) {
      for (let b = 0; b < borderPx; b++) {
        const li = (y * tw + b) << 2;
        if (od[li + 3] > 24) {
          od[li] = 11;
          od[li + 1] = 16;
          od[li + 2] = 32;
        }
        const ri = (y * tw + (tw - 1 - b)) << 2;
        if (od[ri + 3] > 24) {
          od[ri] = 11;
          od[ri + 1] = 16;
          od[ri + 2] = 32;
        }
      }
    }
    octx.putImageData(oData, 0, 0);
  }

  return out;
}

function findOpaqueBoundsInRegion(
  data: Uint8ClampedArray,
  w: number,
  h: number,
  x0: number,
  y0: number,
  x1: number,
  y1: number
): { minX: number; minY: number; maxX: number; maxY: number } | null {
  const sx0 = Math.max(0, Math.floor(x0));
  const sy0 = Math.max(0, Math.floor(y0));
  const sx1 = Math.min(w - 1, Math.floor(x1));
  const sy1 = Math.min(h - 1, Math.floor(y1));
  let minX = sx1 + 1;
  let minY = sy1 + 1;
  let maxX = -1;
  let maxY = -1;
  for (let y = sy0; y <= sy1; y++) {
    const row = y * w;
    for (let x = sx0; x <= sx1; x++) {
      if (data[((row + x) << 2) + 3] > 24) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX <= minX || maxY <= minY) return null;
  return { minX, minY, maxX, maxY };
}

/**
 * Builds a pure 90-degree zenithal top-down symmetrical doorway (closed or open)
 * directly from the real chroma-keyed pixels of room_door_zenithal_*.jpg so the
 * wooden door bar and open leaves sit dead-center between flat stone jamb caps
 * and rotate 90° seamlessly without 3/4 tilt or front-face distortion.
 */
function buildZenithalDoorFromSheet(img: HTMLImageElement, isOpen: boolean): HTMLCanvasElement | null {
  const w = img.naturalWidth;
  const h = img.naturalHeight;
  if (!w || !h) return null;

  const src = document.createElement('canvas');
  src.width = w;
  src.height = h;
  const sctx = src.getContext('2d', { willReadFrequently: true });
  if (!sctx) return null;
  sctx.imageSmoothingEnabled = false;
  sctx.drawImage(img, 0, 0, w, h);

  let data: Uint8ClampedArray;
  try {
    const imgData = sctx.getImageData(0, 0, w, h);
    data = imgData.data;
    stripMagentaChroma(data, w, h, true);
    sctx.putImageData(imgData, 0, 0);
  } catch {
    return null;
  }

  const halfW = w * 0.5;
  const outSize = 144;
  const jambW = 24;
  const out = document.createElement('canvas');
  out.width = outSize;
  out.height = outSize;
  const octx = out.getContext('2d');
  if (!octx) return null;
  octx.imageSmoothingEnabled = false;

  // Center wooden door bar (closed) or swung-back thin wooden leaves (open) only;
  // stone jamb frames are stamped directly from the live wall biome sprite in getThemedDoorSprite.

  if (!isOpen) {
    // Closed pure top-down oak double-door bar extracted from left half center gap
    const barBounds = findOpaqueBoundsInRegion(data, w, h, halfW * 0.25, h * 0.15, halfW * 0.75, h * 0.6);
    if (barBounds) {
      const bw = barBounds.maxX - barBounds.minX + 1;
      const bh = barBounds.maxY - barBounds.minY + 1;
      const dstW = outSize - jambW * 2;
      const dstH = Math.max(28, Math.min(44, Math.round((bh / bw) * dstW * 1.15)));
      const dstY = Math.round((outSize - dstH) * 0.5);
      octx.drawImage(src, barBounds.minX, barBounds.minY, bw, bh, jambW, dstY, dstW, dstH);
    }
  } else {
    // Open thin swung-back wooden door leaves extracted from right half inner edges
    const leftLeaf = findOpaqueBoundsInRegion(data, w, h, halfW + halfW * 0.25, h * 0.2, halfW + halfW * 0.34, h * 0.8);
    const rightLeaf = findOpaqueBoundsInRegion(data, w, h, halfW + halfW * 0.66, h * 0.2, halfW + halfW * 0.75, h * 0.8);
    const leafDstH = 92;
    const leafDstY = Math.round((outSize - leafDstH) * 0.5);

    if (leftLeaf) {
      const lw = leftLeaf.maxX - leftLeaf.minX + 1;
      const lh = leftLeaf.maxY - leftLeaf.minY + 1;
      const leafDstW = Math.max(10, Math.min(18, Math.round((lw / lh) * leafDstH * 1.2)));
      octx.drawImage(src, leftLeaf.minX, leftLeaf.minY, lw, lh, jambW, leafDstY, leafDstW, leafDstH);
    }
    if (rightLeaf) {
      const rw = rightLeaf.maxX - rightLeaf.minX + 1;
      const rh = rightLeaf.maxY - rightLeaf.minY + 1;
      const leafDstW = Math.max(10, Math.min(18, Math.round((rw / rh) * leafDstH * 1.2)));
      octx.drawImage(src, rightLeaf.minX, rightLeaf.minY, rw, rh, outSize - jambW - leafDstW, leafDstY, leafDstW, leafDstH);
    }
  }

  return out;
}

/**
 * Slices a quadrant or 2x1 panel with seam insets to remove divider lines and keys out
 * background pixels cleanly so sprites composite directly on any biome floor.
 */
function getSlicedSpriteCanvas(key: RealTrapSpriteKey): HTMLCanvasElement | null {
  const cached = slicedCache.get(key);
  if (cached) return cached;

  const slot = SPRITE_SLOTS[key];
  const img = ensureSheetLoaded(slot.sheet);
  if (!img) return null;

  if (slot.sheet === 'doorArch') {
    const built = buildZenithalDoorFromSheet(img, slot.col === 1);
    if (built) {
      slicedCache.set(key, built);
      return built;
    }
  }

  const w = img.naturalWidth;
  const h = img.naturalHeight;
  const halfW = Math.floor(w / 2);
  const halfH = Math.floor(h / 2);

  let sx: number;
  let sy: number;
  let sw: number;
  let sh: number;
  let outW = 96;
  let outH = 96;

  if (slot.sheet === 'doorArch') {
    // 2x1 symmetric top-down two-column doorway sheet (full height per column)
    const outerX = Math.max(2, Math.round(halfW * 0.01));
    const innerX = Math.max(2, Math.round(halfW * 0.015));
    const marginY = Math.max(2, Math.round(h * 0.02));
    sx = slot.col === 0 ? outerX : halfW + innerX;
    sy = marginY;
    sw = Math.max(8, halfW - outerX - innerX);
    sh = Math.max(8, h - marginY * 2);
    outW = 144;
    outH = 144;
  } else if (slot.sheet === 'destroyed' || slot.sheet === 'destroyedB') {
    const outerX = Math.max(2, Math.round(halfW * 0.015));
    const outerY = Math.max(2, Math.round(halfH * 0.015));
    const innerX = Math.max(4, Math.round(halfW * 0.045));
    const innerY = Math.max(4, Math.round(halfH * 0.045));
    sx = slot.col === 0 ? outerX : halfW + innerX;
    sy = slot.row === 0 ? outerY : halfH + innerY;
    sw = Math.max(8, halfW - outerX - innerX);
    sh = Math.max(8, halfH - outerY - innerY);
  } else if (slot.sheet === 'turretDirs') {
    const marginX = Math.max(2, Math.round(halfW * 0.02));
    const marginY = Math.max(2, Math.round(halfH * 0.02));
    sx = slot.col * halfW + marginX;
    sy = slot.row * halfH + marginY;
    sw = Math.max(8, halfW - marginX * 2);
    sh = Math.max(8, halfH - marginY * 2);
  } else {
    const marginX = Math.max(2, Math.round(halfW * 0.045));
    const marginY = Math.max(2, Math.round(halfH * 0.045));
    sx = slot.col * halfW + marginX;
    sy = slot.row * halfH + marginY;
    sw = Math.max(8, halfW - marginX * 2);
    sh = Math.max(8, halfH - marginY * 2);
  }

  let canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, outW, outH);

  try {
    const imgData = ctx.getImageData(0, 0, outW, outH);
    const data = imgData.data;

    if (
      slot.sheet === 'destroyed' ||
      slot.sheet === 'destroyedB' ||
      slot.sheet === 'turretDirs' ||
      slot.sheet === 'doorArch'
    ) {
      stripMagentaChroma(data, outW, outH, true);
    } else {
      const isSolidFloorTile =
        key === 'ice_slide' || key === 'crumble_floor' || key === 'crumble_broken' || key === 'room_door_wood';

      for (let i = 0; i < data.length; i += 4) {
        const r = data[i];
        const g = data[i + 1];
        const b = data[i + 2];
        const lum = r + g + b;
        const maxC = Math.max(r, g, b);
        const threshold = isSolidFloorTile ? 28 : 46;
        const softBand = isSolidFloorTile ? 44 : 74;
        if (lum <= threshold && maxC < 28) {
          data[i + 3] = 0;
        } else if (lum < softBand && maxC < 36) {
          const t = (lum - threshold) / (softBand - threshold);
          data[i + 3] = Math.round(255 * Math.max(0, Math.min(1, t)));
        }
      }

      if (STONE_BORDER_STRIP_KEYS.has(key)) {
        stripBakedOuterStoneSquare(data, outW, outH);
      } else if (key === 'ice_slide' || key === 'crumble_floor') {
        // Feather outer perimeter & softly round corners so terrain traps adhere naturally to any ground tile
        const featherBand = 8;
        for (let y = 0; y < outH; y++) {
          for (let x = 0; x < outW; x++) {
            const p = y * outW + x;
            const idx = p * 4;
            if (data[idx + 3] === 0) continue;
            const edgeDist = Math.min(x, outW - 1 - x, y, outH - 1 - y);
            const cornerDist = Math.hypot(
              Math.max(0, Math.abs(x + 0.5 - outW * 0.5) - outW * 0.34),
              Math.max(0, Math.abs(y + 0.5 - outH * 0.5) - outH * 0.34)
            );
            let mult = 1;
            if (edgeDist < featherBand) {
              mult = Math.min(mult, (edgeDist + 1) / (featherBand + 1));
            }
            if (cornerDist > outW * 0.1) {
              const t = Math.max(0, 1 - (cornerDist - outW * 0.1) / (outW * 0.08));
              mult = Math.min(mult, t);
            }
            if (mult < 1) {
              data[idx + 3] = Math.round(data[idx + 3] * mult);
            }
          }
        }
      }
    }

    ctx.putImageData(imgData, 0, 0);

    if (slot.sheet === 'doorArch') {
      canvas = trimOpaqueCanvas(canvas);
      // Shave outer wall-facing ink borders so columns meet adjacent walls with zero double vertical seam
      const trimSide = Math.max(2, Math.round(canvas.width * 0.02));
      if (canvas.width > trimSide * 2 + 12) {
        const inner = document.createElement('canvas');
        inner.width = canvas.width - trimSide * 2;
        inner.height = canvas.height;
        const ictx = inner.getContext('2d');
        if (ictx) {
          ictx.imageSmoothingEnabled = false;
          ictx.drawImage(canvas, trimSide, 0, inner.width, inner.height, 0, 0, inner.width, inner.height);
          canvas = inner;
        }
      }
    }
  } catch {
    // Canvas tainted or unavailable — keep drawn sprite
  }

  slicedCache.set(key, canvas);
  return canvas;
}

export function preloadAllTrapSprites(): void {
  const sheets: SheetId[] = [
    'terrain',
    'hazard',
    'field',
    'portal',
    'active',
    'fx',
    'destroyed',
    'destroyedB',
    'turretDirs',
    'doorArch',
  ];
  for (const s of sheets) ensureSheetLoaded(s);
}

function directionAngle(dir?: Direction): number {
  switch (dir) {
    case 'down':
      return Math.PI / 2;
    case 'left':
      return Math.PI;
    case 'up':
      return -Math.PI / 2;
    case 'right':
    default:
      return 0;
  }
}

function getDestroyedTrapSpriteKey(kind: PressureTrapKind): RealTrapSpriteKey {
  if (kind === 'snare_vines') return 'destroyed_vines';
  if (kind === 'turret') return 'destroyed_turret';
  if (kind === 'fog_emitter') return 'destroyed_fog';
  if (kind === 'shock_tile') return 'destroyed_shock';
  if (kind === 'magnet_field') return 'destroyed_magnet';
  if (kind === 'silence_field') return 'destroyed_silence';
  if (kind === 'spikes') return 'destroyed_spikes';
  return 'destroyed_plate';
}

export function drawRealTrapSprite2D(
  ctx: CanvasRenderingContext2D,
  kind: PressureTrapKind,
  px: number,
  py: number,
  size: number,
  opts: {
    phase: PressureTrapPhase;
    animTimeMs: number;
    dir?: Direction;
    destroyed?: boolean;
    activeState?: boolean;
    terrainContext?: TrapTerrainContext;
  }
): boolean {
  if (kind === 'boost' || kind === 'spikes' || kind === 'frost') return false;

  const cx = px + size * 0.5;
  const cy = py + size * 0.5;

  if (opts.destroyed) {
    if (kind === 'decoy_clone') return true;
    const destroyedKey = getDestroyedTrapSpriteKey(kind);
    const destroyedSprite = getSlicedSpriteCanvas(destroyedKey);
    if (!destroyedSprite) return true;
    const remnantSize = size * 0.76;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = 'rgba(15, 12, 10, 0.28)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + remnantSize * 0.12, remnantSize * 0.42, remnantSize * 0.26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 0.92;
    ctx.drawImage(destroyedSprite, cx - remnantSize * 0.5, cy - remnantSize * 0.5, remnantSize, remnantSize);
    ctx.restore();
    return true;
  }

  let spriteKey: RealTrapSpriteKey = kind;
  let usingDirectionalTurretSprite = false;
  if (kind === 'crumble_floor' && opts.phase === 'triggered') {
    spriteKey = 'crumble_broken';
  } else if (kind === 'snare_vines' && opts.phase === 'triggered') {
    spriteKey = 'snare_active';
  } else if (kind === 'turret') {
    const dirKey: RealTrapSpriteKey =
      opts.dir === 'up'
        ? 'turret_up'
        : opts.dir === 'down'
          ? 'turret_down'
          : opts.dir === 'left'
            ? 'turret_left'
            : 'turret_right';
    const dirSprite = getSlicedSpriteCanvas(dirKey);
    if (dirSprite) {
      spriteKey = dirKey;
      usingDirectionalTurretSprite = true;
    }
  }

  const sprite = getSlicedSpriteCanvas(spriteKey);
  if (!sprite) return false;

  const { phase, animTimeMs, dir, activeState, terrainContext } = opts;
  const footprintScale = TRAP_FOOTPRINT_SCALE[kind] ?? 0.78;
  const terrainPalette = getTrapTerrainPalette(terrainContext);
  const isGroundTrigger = GROUND_STEALTH_TRAP_KINDS.has(kind);

  ctx.save();
  ctx.imageSmoothingEnabled = false;

  // Terrain-matched recessed rim/shadow so trap hardware adheres naturally to grass/dirt/stone/ice/sand
  if (kind !== 'decoy_clone') {
    const rimRadius = size * footprintScale * 0.46;
    ctx.save();
    ctx.fillStyle = terrainPalette.shadow;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 1.5, rimRadius, rimRadius * 0.88, 0, 0, Math.PI * 2);
    ctx.fill();
    if (phase === 'armed' || phase === 'cooldown') {
      ctx.strokeStyle = terrainPalette.rim;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(cx, cy, rimRadius * 0.96, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Phase styling: subtle blend when armed, clear luminous telegraph when warning
  if (phase === 'cooldown') {
    ctx.globalAlpha = 0.45;
  } else if (kind === 'decoy_clone') {
    ctx.globalAlpha = 0.62 + 0.28 * Math.sin(animTimeMs * 0.014);
  } else if (phase === 'warning') {
    const flash = Math.sin(animTimeMs * 0.032) > -0.25;
    ctx.globalAlpha = flash ? 1 : 0.82;
  } else if (phase === 'armed') {
    ctx.globalAlpha = isGroundTrigger ? 0.84 : 0.92;
  }

  let rot = 0;
  let scale = 1;
  if (kind === 'push_plate') {
    rot = directionAngle(dir);
  } else if (kind === 'turret' && !usingDirectionalTurretSprite) {
    rot = directionAngle(dir);
  } else if (kind === 'turntable') {
    rot = phase === 'triggered' ? (animTimeMs * 0.01) % (Math.PI * 2) : (animTimeMs * 0.0014) % (Math.PI * 2);
  } else if (kind === 'swap_portal' || kind === 'rift_portal') {
    rot = Math.sin(animTimeMs * 0.003) * 0.14;
    scale = 1.02 + 0.05 * Math.sin(animTimeMs * 0.008);
  } else if (kind === 'gravity_well') {
    rot = ((activeState ? 1 : -1) * animTimeMs * (phase === 'triggered' ? 0.006 : 0.0015)) % (Math.PI * 2);
    scale = phase === 'triggered' ? 1.07 + 0.05 * Math.sin(animTimeMs * 0.012) : 0.98;
  } else if (phase === 'warning') {
    scale = 1.04 + 0.05 * Math.abs(Math.sin(animTimeMs * 0.025));
  } else if (phase === 'triggered') {
    scale = kind === 'shock_tile' ? 1.07 : 1.04;
  }

  ctx.translate(cx, cy);
  if (rot !== 0) ctx.rotate(rot);
  const drawSize = size * footprintScale * scale;
  ctx.drawImage(sprite, -drawSize * 0.5, -drawSize * 0.5, drawSize, drawSize);

  // Clear luminous arming glow when warning; subtle grounding wash when armed
  if (phase === 'warning') {
    ctx.rotate(-rot);
    const pulse = 0.55 + 0.45 * Math.sin(animTimeMs * 0.028);
    const glowR = size * footprintScale * 0.56;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = `rgba(253, 224, 71, ${(0.18 + 0.18 * pulse).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(0, 0, glowR, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = `rgba(254, 240, 138, ${(0.75 + 0.25 * pulse).toFixed(3)})`;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, 0, glowR * 0.94, 0, Math.PI * 2);
    ctx.stroke();
  } else if (phase === 'armed' && isGroundTrigger && kind !== 'crumble_floor') {
    ctx.rotate(-rot);
    ctx.fillStyle = terrainPalette.wash;
    ctx.beginPath();
    ctx.arc(0, 0, size * footprintScale * 0.44, 0, Math.PI * 2);
    ctx.fill();
  } else if (phase === 'triggered' && (kind === 'gravity_well' || kind === 'magnet_field' || kind === 'silence_field' || kind === 'fog_emitter')) {
    ctx.rotate(-rot);
    ctx.globalAlpha = 0.28 + 0.12 * Math.sin(animTimeMs * 0.008);
    ctx.strokeStyle =
      kind === 'gravity_well'
        ? activeState
          ? '#f472b6'
          : '#a855f7'
        : kind === 'magnet_field'
          ? '#818cf8'
          : kind === 'silence_field'
            ? '#e879f9'
            : '#cbd5e1';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    const radius = size * getTrapRadiusTiles(kind, 2.5);
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    if (kind === 'fog_emitter') {
      ctx.fillStyle = 'rgba(148,163,184,0.18)';
      ctx.fill();
    }
  }

  ctx.restore();
  return true;
}

export function drawTrapProjectileSprite2D(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  vx: number,
  vy: number,
  size = 22
): boolean {
  const sprite = getSlicedSpriteCanvas('turret_bolt');
  if (!sprite) return false;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(x, y);
  ctx.rotate(Math.atan2(vy, vx));
  ctx.drawImage(sprite, -size * 0.5, -size * 0.5, size, size);
  ctx.restore();
  return true;
}

function getThemedDoorSprite(
  key: 'door_arch_closed' | 'door_arch_open' | 'door_vert_closed' | 'door_vert_open',
  wallTheme: WallThemeId | 'castle' = 'stone'
): HTMLCanvasElement | null {
  const doorWood = getSlicedSpriteCanvas(key);
  if (!doorWood) return null;

  const isCastle = wallTheme === 'castle';
  const wallTex = isCastle
    ? getCastleArchitectureSprite('ashlarWall')
    : getBiomeConnectedWallCanvas(wallTheme);
  const versionTag = isCastle ? (wallTex ? 'c1' : 'c0') : `b${getBoardSpriteVersion()}_${wallTex ? '1' : '0'}`;
  const cacheKey = `${key}:${wallTheme}:${versionTag}`;
  const cached = themedDoorCache.get(cacheKey);
  if (cached) return cached;

  const outSize = doorWood.width;
  const jambW = Math.round(outSize * (24 / 144));
  const out = document.createElement('canvas');
  out.width = outSize;
  out.height = outSize;
  const ctx = out.getContext('2d');
  if (!ctx) return doorWood;
  ctx.imageSmoothingEnabled = false;

  // Stamp left & right door frame jambs DIRECTLY from the live wall sprite of this biome
  if (wallTex) {
    const texW = wallTex.width;
    const texH = wallTex.height;
    const sliceW = Math.max(4, Math.round(texW * (jambW / outSize)));
    // Use the inner wall edge texture (zero outer border) so the jamb shares the exact wall grain & color
    ctx.drawImage(wallTex, texW - sliceW, 0, sliceW, texH, 0, 0, jambW, outSize);
    ctx.drawImage(wallTex, 0, 0, sliceW, texH, outSize - jambW, 0, jambW, outSize);
  } else {
    const pal = BIOME_BOARD_THEMES[isCastle ? 'sandstone' : wallTheme];
    ctx.fillStyle = pal.wallTopA;
    ctx.fillRect(0, 0, jambW, outSize);
    ctx.fillRect(outSize - jambW, 0, jambW, outSize);
    ctx.fillStyle = pal.wallTopMortar;
    for (let y = 24; y < outSize; y += 36) {
      ctx.fillRect(0, y, jambW, 2);
      ctx.fillRect(outSize - jambW, y, jambW, 2);
    }
  }

  // Crisp inner doorway ink outline & subtle bevel separating wall-matched jamb from the open/wood passage
  const innerLine = Math.max(2, Math.round(outSize * 0.018));
  ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.fillRect(jambW - innerLine - 2, 0, 2, outSize);
  ctx.fillRect(outSize - jambW + innerLine, 0, 2, outSize);
  ctx.fillStyle = '#0b1020';
  ctx.fillRect(jambW - innerLine, 0, innerLine, outSize);
  ctx.fillRect(outSize - jambW, 0, innerLine, outSize);

  // Layer the real zenithal wooden door bar (closed) or swung-back open leaves right between the wall jambs
  ctx.drawImage(doorWood, 0, 0, outSize, outSize);

  themedDoorCache.set(cacheKey, out);
  return out;
}

export interface DrawRoomDoorOptions {
  orientation?: 'horizontal' | 'vertical';
  isOpen?: boolean;
  wallTheme?: WallThemeId | 'castle';
  pass?: 'base' | 'lintel';
}

export function drawRoomDoorSprite2D(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  size: number,
  opts: DrawRoomDoorOptions = {}
): boolean {
  const orientation = opts.orientation ?? 'horizontal';
  const isOpen = Boolean(opts.isOpen);
  const wallTheme = opts.wallTheme ?? 'stone';
  const pass = opts.pass ?? 'base';

  // Pure orthographic top-down doorway has no overhanging arch lintel crossing the passage
  if (pass === 'lintel') return false;

  const spriteKey = isOpen ? 'door_arch_open' : 'door_arch_closed';

  const sprite = getThemedDoorSprite(spriteKey, wallTheme) ?? getSlicedSpriteCanvas('room_door_wood');
  if (!sprite) return false;

  ctx.save();
  ctx.imageSmoothingEnabled = false;

  const drawSize = Math.round(size);

  const drawDoor = (ox: number, oy: number): void => {
    // Pure zenithal soft contact shadow strictly under closed thin door beam
    if (!isOpen) {
      const bandH = Math.round(drawSize * 0.34);
      const bandY = oy + Math.round((drawSize - bandH) * 0.5);
      ctx.fillStyle = 'rgba(4, 7, 15, 0.24)';
      ctx.fillRect(ox + 6, bandY + 2, drawSize - 12, bandH);
    }

    ctx.drawImage(sprite, ox, oy, drawSize, drawSize);
  };

  if (orientation === 'horizontal') {
    drawDoor(Math.round(px), Math.round(py));
  } else {
    // True 90-degree zenithal sprite rotates cleanly 90° without losing perspective or aesthetic symmetry
    ctx.translate(Math.round(px + size * 0.5), Math.round(py + size * 0.5));
    ctx.rotate(Math.PI * 0.5);
    const half = drawSize * 0.5;
    drawDoor(-half, -half);
  }

  ctx.restore();
  return true;
}
