import type {
  Direction,
  PressureTrapKind,
  PressureTrapPhase,
  SpellMageAnimState,
  WallThemeId,
} from '../game/types';
import type { FloorSurfaceClass } from '../game/mapProps';
import {
  getMageSpellPalette,
  getTrapRadiusTiles,
  resolveMageSpellKind,
  type MageSpellPalette,
} from '../game/trapCatalog';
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
import spellMageSheetUrl from '../assets/images/spell_mage_sheet_1798580453864.jpg';
import spellMageWalkUrl from '../assets/images/spell_mage_walk_4x4_1798584094434.jpg';
import spellMageActionsUrl from '../assets/images/spell_mage_actions_4x4_1798584095327.jpg';
import spellMageDeathUrl from '../assets/images/spell_mage_death_2x2_1798584095097.jpg';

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
  | 'destroyed_spikes'
  | 'spell_mage_idle'
  | 'spell_mage_cast'
  | 'spell_mage_cooldown'
  | 'destroyed_mage';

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
  | 'doorArch'
  | 'mage'
  | 'mageWalk'
  | 'mageActions'
  | 'mageDeath';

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
  mage: spellMageSheetUrl,
  mageWalk: spellMageWalkUrl,
  mageActions: spellMageActionsUrl,
  mageDeath: spellMageDeathUrl,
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

  spell_mage_idle: { sheet: 'mage', col: 0, row: 0 },
  spell_mage_cast: { sheet: 'mage', col: 1, row: 0 },
  spell_mage_cooldown: { sheet: 'mage', col: 0, row: 1 },
  destroyed_mage: { sheet: 'mage', col: 1, row: 1 },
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
  } else if (slot.sheet === 'destroyed' || slot.sheet === 'destroyedB' || slot.sheet === 'mage') {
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
      slot.sheet === 'doorArch' ||
      slot.sheet === 'mage'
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

    if (slot.sheet === 'mage') {
      canvas = trimOpaqueCanvas(canvas);
    } else if (slot.sheet === 'doorArch') {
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
    'mage',
    'mageWalk',
    'mageActions',
    'mageDeath',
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
  if (kind === 'spell_mage') return 'destroyed_mage';
  if (kind === 'snare_vines') return 'destroyed_vines';
  if (kind === 'turret') return 'destroyed_turret';
  if (kind === 'fog_emitter') return 'destroyed_fog';
  if (kind === 'shock_tile' || kind === 'swap_portal' || kind === 'rift_portal') return 'destroyed_shock';
  if (kind === 'magnet_field') return 'destroyed_magnet';
  if (kind === 'silence_field') return 'destroyed_silence';
  if (kind === 'spikes') return 'destroyed_spikes';
  if (kind === 'crumble_floor') return 'crumble_broken';
  return 'destroyed_plate';
}

/**
 * Draws a crisp recharging indicator (radial progress ring + mini clock/spark badge)
 * so traps in cooldown remain unmistakably visible and readable instead of fading out.
 */
export function drawTrapCooldownBadge2D(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  timerMs = 0,
  cooldownMs = 0,
  animTimeMs = 0,
  ringColor = '#38bdf8'
): void {
  const hasRatio = cooldownMs > 0 && timerMs >= 0;
  const progress = hasRatio ? Math.max(0, Math.min(1, 1 - timerMs / cooldownMs)) : 0;
  const pulse = 0.6 + 0.4 * Math.sin(animTimeMs * 0.01);

  ctx.save();
  // Perimeter recharge arc around the hardware so cooldown status reads at a glance
  const outerR = size * 0.36;
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.72)';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
  ctx.stroke();

  const arcSpan = hasRatio ? Math.max(0.18, progress) * Math.PI * 2 : Math.PI * 1.35;
  const startAngle = hasRatio ? -Math.PI * 0.5 : (animTimeMs * 0.003) % (Math.PI * 2);
  ctx.strokeStyle = progress > 0.82 ? '#fde047' : ringColor;
  ctx.lineWidth = 2.1;
  ctx.beginPath();
  ctx.arc(cx, cy, outerR, startAngle, startAngle + arcSpan);
  ctx.stroke();

  // Top-right mini clock badge
  const bx = cx + size * 0.27;
  const by = cy - size * 0.27;
  const br = 6.2;
  ctx.fillStyle = '#090f1d';
  ctx.strokeStyle = progress > 0.82 ? '#fde047' : `rgba(125, 211, 252, ${(0.72 + 0.28 * pulse).toFixed(2)})`;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(bx, by, br, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Mini clock hands inside badge
  ctx.strokeStyle = progress > 0.82 ? '#fde047' : '#e2e8f0';
  ctx.lineWidth = 1.3;
  ctx.lineCap = 'round';
  const handAngle = -Math.PI * 0.5 + progress * Math.PI * 2;
  ctx.beginPath();
  ctx.moveTo(bx, by);
  ctx.lineTo(bx, by - 3.3);
  ctx.moveTo(bx, by);
  ctx.lineTo(bx + Math.cos(handAngle) * 3.1, by + Math.sin(handAngle) * 3.1);
  ctx.stroke();
  ctx.restore();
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
    timerMs?: number;
    cooldownMs?: number;
    spellColor?: string;
    spellKind?: PressureTrapKind;
    skipRemains?: boolean;
  }
): boolean {
  const cx = px + size * 0.5;
  const cy = py + size * 0.5;

  if (opts.destroyed) {
    if (kind === 'decoy_clone') return true;
    if (kind === 'spell_mage' && opts.skipRemains) return true;
    const mageRemains =
      kind === 'spell_mage' ? getMageDeathFrame(3, opts.spellKind) : null;
    const destroyedSprite = mageRemains ?? getSlicedSpriteCanvas(getDestroyedTrapSpriteKey(kind));
    if (!destroyedSprite) return true;
    const remnantSize = size * 0.78;
    const aspect = destroyedSprite.width / Math.max(1, destroyedSprite.height);
    const rw = aspect >= 1 ? remnantSize : remnantSize * aspect;
    const rh = aspect >= 1 ? remnantSize / aspect : remnantSize;
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = 'rgba(15, 12, 10, 0.3)';
    ctx.beginPath();
    ctx.ellipse(cx, cy + rh * 0.14, rw * 0.44, rh * 0.28, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 0.94;
    ctx.drawImage(destroyedSprite, cx - rw * 0.5, cy - rh * 0.5, rw, rh);
    ctx.restore();
    return true;
  }

  // spell_mage renders entirely in the Y-sorted entity pass with a normal character shadow
  // (no dotted pedestal rune or cooldown giveaway on the floor).
  if (kind === 'spell_mage') {
    return true;
  }

  if (kind === 'boost' || kind === 'spikes' || kind === 'frost') return false;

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
      ctx.strokeStyle = phase === 'cooldown' ? 'rgba(100, 116, 139, 0.72)' : terrainPalette.rim;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(cx, cy, rimRadius * 0.96, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Phase styling: keep recharging traps clearly visible with dimmed palette + clock badge (never invisible)
  if (phase === 'cooldown') {
    ctx.globalAlpha = 0.95;
  } else if (kind === 'decoy_clone') {
    ctx.globalAlpha = 0.62 + 0.28 * Math.sin(animTimeMs * 0.014);
  } else if (phase === 'warning') {
    const flash = Math.sin(animTimeMs * 0.032) > -0.25;
    ctx.globalAlpha = flash ? 1 : 0.84;
  } else if (phase === 'armed') {
    ctx.globalAlpha = isGroundTrigger ? 0.9 : 0.96;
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

  ctx.save();
  ctx.translate(cx, cy);
  if (rot !== 0) ctx.rotate(rot);
  const drawSize = size * footprintScale * scale;
  if (phase === 'cooldown' && 'filter' in ctx) {
    ctx.filter = 'grayscale(0.75) brightness(0.68)';
  }
  ctx.drawImage(sprite, -drawSize * 0.5, -drawSize * 0.5, drawSize, drawSize);
  if (phase === 'cooldown') {
    if ('filter' in ctx) ctx.filter = 'none';
    ctx.fillStyle = 'rgba(15, 23, 42, 0.24)';
    ctx.beginPath();
    ctx.arc(0, 0, drawSize * 0.44, 0, Math.PI * 2);
    ctx.fill();
  }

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

  if (phase === 'cooldown') {
    drawTrapCooldownBadge2D(ctx, cx, cy, size, opts.timerMs ?? 0, opts.cooldownMs ?? 0, animTimeMs);
  }

  ctx.restore();
  return true;
}

interface RgbColor {
  r: number;
  g: number;
  b: number;
}

function parseHexRgb(hex: string): RgbColor {
  const clean = hex.replace('#', '');
  const full = clean.length === 3
    ? `${clean[0]}${clean[0]}${clean[1]}${clean[1]}${clean[2]}${clean[2]}`
    : clean;
  const num = parseInt(full, 16);
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

function lerpRgb(a: RgbColor, b: RgbColor, t: number): RgbColor {
  const k = Math.max(0, Math.min(1, t));
  return {
    r: Math.round(a.r + (b.r - a.r) * k),
    g: Math.round(a.g + (b.g - a.g) * k),
    b: Math.round(a.b + (b.b - a.b) * k),
  };
}

const mageBaseFrameCache = new Map<string, HTMLCanvasElement>();
const mageSkinFrameCache = new Map<string, HTMLCanvasElement>();

function recolorMageCanvas(source: HTMLCanvasElement, palette: MageSpellPalette): HTMLCanvasElement {
  const w = source.width;
  const h = source.height;
  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const octx = out.getContext('2d');
  if (!octx) return source;
  octx.imageSmoothingEnabled = false;
  octx.drawImage(source, 0, 0);

  const imgData = octx.getImageData(0, 0, w, h);
  const d = imgData.data;

  const robeDark = parseHexRgb(palette.robeDark);
  const robeMid = parseHexRgb(palette.robe);
  const robeLight = parseHexRgb(palette.robeLight);
  const trimDark = parseHexRgb(palette.trimDark);
  const trimMid = parseHexRgb(palette.trim);
  const eyesCol = parseHexRgb(palette.eyes);
  const orbMid = parseHexRgb(palette.orb);
  const orbLight = parseHexRgb(palette.orbLight);

  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 20) continue;
    const r = d[i];
    const g = d[i + 1];
    const b = d[i + 2];
    const maxC = Math.max(r, g, b);
    if (maxC <= 58) continue; // Keep crisp black outlines and dark hood cavity untouched

    // 1. Bright cyan-aqua magic orb on staff tip
    if (b >= 130 && g >= 115 && r <= 125 && b - r >= 45 && g - r >= 35) {
      const t = Math.max(0, Math.min(1, (r + g * 0.5 - 60) / 150));
      const c = lerpRgb(orbMid, orbLight, t);
      d[i] = c.r;
      d[i + 1] = c.g;
      d[i + 2] = c.b;
      continue;
    }

    // 2. Royal indigo-blue robe & pointed hat fabric (preserves wooden brown staff/boots & face skin)
    if (b > r + 14 && b > g + 20 && b >= 66) {
      const lum = (r * 0.25 + g * 0.25 + b * 0.5) / 255;
      const c =
        lum < 0.44
          ? lerpRgb(robeDark, robeMid, (lum - 0.16) / 0.28)
          : lerpRgb(robeMid, robeLight, (lum - 0.44) / 0.34);
      d[i] = c.r;
      d[i + 1] = c.g;
      d[i + 2] = c.b;
      continue;
    }

    // 3. Golden-yellow robe trim, hat band & glowing hood eyes (excludes peach skin b>110 & brown wood)
    if (r >= 180 && g >= 120 && b <= 105 && r - b >= 100 && g - b >= 45) {
      if (g >= 205 && r >= 235) {
        d[i] = eyesCol.r;
        d[i + 1] = eyesCol.g;
        d[i + 2] = eyesCol.b;
      } else {
        const t = Math.max(0, Math.min(1, (g - 120) / 90));
        const c = lerpRgb(trimDark, trimMid, t);
        d[i] = c.r;
        d[i + 1] = c.g;
        d[i + 2] = c.b;
      }
    }
  }

  octx.putImageData(imgData, 0, 0);
  return out;
}

function sliceMageGridCell(
  sheetId: 'mageWalk' | 'mageActions' | 'mageDeath',
  cols: number,
  rows: number,
  col: number,
  row: number,
  insetRatio = 0.015
): HTMLCanvasElement | null {
  const baseKey = `${sheetId}:${col}:${row}`;
  const cached = mageBaseFrameCache.get(baseKey);
  if (cached) return cached;

  const img = ensureSheetLoaded(sheetId);
  if (!img || !img.complete || img.naturalWidth === 0) return null;

  const cellW = img.naturalWidth / cols;
  const cellH = img.naturalHeight / rows;
  const padX = Math.ceil(img.naturalWidth * insetRatio);
  const padY = Math.ceil(img.naturalHeight * insetRatio);

  const sx = Math.max(0, Math.floor(col * cellW + (col > 0 ? padX : 0)));
  const sy = Math.max(0, Math.floor(row * cellH + (row > 0 ? padY : 0)));
  const sRight = Math.min(img.naturalWidth, Math.floor((col + 1) * cellW - (col < cols - 1 ? padX : 0)));
  const sBottom = Math.min(img.naturalHeight, Math.floor((row + 1) * cellH - (row < rows - 1 ? padY : 0)));
  const sw = Math.max(1, sRight - sx);
  const sh = Math.max(1, sBottom - sy);

  const temp = document.createElement('canvas');
  temp.width = sw;
  temp.height = sh;
  const tctx = temp.getContext('2d');
  if (!tctx) return null;
  tctx.imageSmoothingEnabled = false;
  tctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);

  const imgData = tctx.getImageData(0, 0, sw, sh);
  stripMagentaChroma(imgData.data, sw, sh, true);
  tctx.putImageData(imgData, 0, 0);

  // Strip stray divider lines if any remained at quadrant edges
  if (sheetId === 'mageDeath') {
    const dData = tctx.getImageData(0, 0, sw, sh);
    const dd = dData.data;
    for (let y = 0; y < sh; y++) {
      for (let x = 0; x < sw; x++) {
        const edgeDist = Math.min(x, y, sw - 1 - x, sh - 1 - y);
        if (edgeDist > 2) continue;
        const idx = (y * sw + x) * 4;
        if (dd[idx + 3] > 0 && dd[idx] > 230 && dd[idx + 1] > 230 && dd[idx + 2] > 230) {
          dd[idx + 3] = 0;
        }
      }
    }
    tctx.putImageData(dData, 0, 0);
  }

  const trimmed = trimOpaqueCanvas(temp);
  mageBaseFrameCache.set(baseKey, trimmed);
  return trimmed;
}

function getSkinnedMageCell(
  sheetId: 'mageWalk' | 'mageActions' | 'mageDeath',
  cols: number,
  rows: number,
  col: number,
  row: number,
  spellKind?: PressureTrapKind | null,
  insetRatio = 0.015
): HTMLCanvasElement | null {
  const resolvedKind = resolveMageSpellKind(spellKind);
  const skinKey = `${resolvedKind}:${sheetId}:${col}:${row}`;
  const cached = mageSkinFrameCache.get(skinKey);
  if (cached) return cached;

  const base = sliceMageGridCell(sheetId, cols, rows, col, row, insetRatio);
  if (!base) return null;

  const palette = getMageSpellPalette(resolvedKind);
  const recolored = recolorMageCanvas(base, palette);
  mageSkinFrameCache.set(skinKey, recolored);
  return recolored;
}

export function getMageDeathFrame(
  quadrantIndex: 0 | 1 | 2 | 3,
  spellKind?: PressureTrapKind | null
): HTMLCanvasElement | null {
  const col = quadrantIndex % 2;
  const row = Math.floor(quadrantIndex / 2);
  return getSkinnedMageCell('mageDeath', 2, 2, col, row, spellKind, 0.028);
}

/**
 * Resolves the exact inspected sprite frame + horizontal flip for the Bomberman-style spell mage:
 * - Walk sheet (4x4): Row 0=UP, Row 1=DOWN, Row 2=LEFT, Row 3=RIGHT
 * - Actions sheet (4x4):
 *   Row 0 (telegraph): col 0=UP, col 1=DOWN, col 2=RIGHT (mirror for LEFT)
 *   Row 1 (cast):      col 0=UP, col 1=DOWN, col 2=LEFT, col 3=RIGHT
 *   Row 2 (read book): col 0=UP, col 1=DOWN, col 2=RIGHT, col 3=LEFT
 *   Row 3 (reactions): col 0=startled hop, col 1=hit X X, col 2=dizzy stumble, col 3=sheepish book
 * - Death sheet (2x2): 0=airborne X X, 1=sitting X X, 2=flat smoking, 3=hat & broken staff
 */
function resolveMageFrame(
  animState: SpellMageAnimState,
  dir: Direction,
  walkCycle: number,
  deathProgress: number,
  recoilVariant: 0 | 1 | 2,
  spellKind?: PressureTrapKind | null
): { canvas: HTMLCanvasElement; flipX: boolean } | null {
  const dirToWalkRow = (d: Direction): number => {
    switch (d) {
      case 'up':
        return 0;
      case 'left':
        return 2;
      case 'right':
        return 3;
      case 'down':
      default:
        return 1;
    }
  };

  if (animState === 'dying') {
    const q: 0 | 1 | 2 = deathProgress < 0.34 ? 0 : deathProgress < 0.68 ? 1 : 2;
    const c = getMageDeathFrame(q, spellKind);
    return c ? { canvas: c, flipX: false } : null;
  }
  if (animState === 'dead') {
    const c = getMageDeathFrame(3, spellKind);
    return c ? { canvas: c, flipX: false } : null;
  }
  if (animState === 'telegraph') {
    const col = dir === 'up' ? 0 : dir === 'down' ? 1 : 2;
    const flipX = dir === 'left';
    const c = getSkinnedMageCell('mageActions', 4, 4, col, 0, spellKind);
    return c ? { canvas: c, flipX } : null;
  }
  if (animState === 'cast') {
    const col = dir === 'up' ? 0 : dir === 'down' ? 1 : dir === 'left' ? 2 : 3;
    const c = getSkinnedMageCell('mageActions', 4, 4, col, 1, spellKind);
    return c ? { canvas: c, flipX: false } : null;
  }
  if (animState === 'read') {
    const col = dir === 'up' ? 0 : dir === 'down' ? 1 : dir === 'right' ? 2 : 3;
    const c = getSkinnedMageCell('mageActions', 4, 4, col, 2, spellKind);
    return c ? { canvas: c, flipX: false } : null;
  }
  if (animState === 'recoil') {
    const c = getSkinnedMageCell('mageActions', 4, 4, recoilVariant, 3, spellKind);
    return c ? { canvas: c, flipX: dir === 'left' } : null;
  }
  if (animState === 'walk') {
    const row = dirToWalkRow(dir);
    const frameIdx = Math.abs(Math.floor(walkCycle * 1.4)) % 4;
    const c = getSkinnedMageCell('mageWalk', 4, 4, frameIdx, row, spellKind);
    return c ? { canvas: c, flipX: false } : null;
  }

  // Idle: calm standing frame matching current direction (sheepish book glance when facing down)
  if (dir === 'down') {
    const c = getSkinnedMageCell('mageWalk', 4, 4, 3, 1, spellKind);
    if (c) return { canvas: c, flipX: false };
  }
  const idleRow = dirToWalkRow(dir);
  const c = getSkinnedMageCell('mageWalk', 4, 4, 1, idleRow, spellKind);
  return c ? { canvas: c, flipX: false } : null;
}

/**
 * Draws the living Bomberman-style apprentice Mage character in the Y-sorted entity pass
 * with full 4-direction walk cycles, casting/telegraph/reading/recoil/death animations,
 * and spell-based palette skins — with NO cooldown circle and NO floating gem giveaway.
 */
export function drawSpellMageActor2D(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  size: number,
  opts: {
    phase: PressureTrapPhase;
    animTimeMs: number;
    spellKind?: PressureTrapKind;
    spellColor?: string;
    dir?: Direction;
    isMoving?: boolean;
    walkCycle?: number;
    animState?: SpellMageAnimState;
    deathProgress?: number;
    recoilVariant?: 0 | 1 | 2;
  }
): boolean {
  const dir: Direction = opts.dir ?? 'down';
  const walkCycle = opts.walkCycle ?? 0;
  const deathProgress = Math.max(0, Math.min(1, opts.deathProgress ?? 0));
  const resolvedState: SpellMageAnimState =
    opts.animState ??
    (opts.phase === 'warning'
      ? 'telegraph'
      : opts.phase === 'triggered'
        ? 'cast'
        : opts.isMoving
          ? 'walk'
          : opts.phase === 'cooldown'
            ? 'read'
            : 'idle');

  const resolvedFrame = resolveMageFrame(
    resolvedState,
    dir,
    walkCycle,
    deathProgress,
    opts.recoilVariant ?? 0,
    opts.spellKind
  );

  // Graceful fallback to legacy 2x2 sheet only while the new sheets are still decoding
  let sprite: HTMLCanvasElement | null = resolvedFrame?.canvas ?? null;
  let flipX = resolvedFrame?.flipX ?? false;
  if (!sprite) {
    const legacyKey: RealTrapSpriteKey =
      opts.phase === 'warning' || opts.phase === 'triggered'
        ? 'spell_mage_cast'
        : opts.phase === 'cooldown'
          ? 'spell_mage_cooldown'
          : 'spell_mage_idle';
    sprite = getSlicedSpriteCanvas(legacyKey) ?? getSlicedSpriteCanvas('spell_mage_idle');
    flipX = dir === 'left';
  }
  if (!sprite) return false;

  const cx = px + size * 0.5;
  const feetY = py + size * 0.88;
  const isCastOrTelegraph = resolvedState === 'telegraph' || resolvedState === 'cast';
  const targetH =
    resolvedState === 'dying'
      ? size * (deathProgress < 0.34 ? 1.08 : deathProgress < 0.68 ? 0.96 : 0.82)
      : resolvedState === 'dead'
        ? size * 0.68
        : isCastOrTelegraph
          ? size * 1.12
          : size * 1.06;

  const aspect = sprite.width / Math.max(1, sprite.height);
  const drawW = targetH * aspect;
  const drawH = targetH;

  let bob = 0;
  let scaleX = 1;
  let scaleY = 1;
  if (resolvedState === 'walk') {
    bob = -Math.abs(Math.sin(walkCycle * 1.4)) * 2.2;
  } else if (resolvedState === 'telegraph') {
    bob = -1.5 - Math.abs(Math.sin(opts.animTimeMs * 0.022)) * 2.4;
  } else if (resolvedState === 'cast') {
    bob = -2.2;
    scaleX = 1.05;
    scaleY = 0.96;
  } else if (resolvedState === 'read') {
    bob = Math.sin(opts.animTimeMs * 0.0045) * 0.8;
  } else if (resolvedState === 'recoil') {
    bob = -Math.abs(Math.sin(opts.animTimeMs * 0.032)) * 4.5;
    scaleX = 1.07;
    scaleY = 0.93;
  } else if (resolvedState === 'dying' && deathProgress < 0.34) {
    // Classic Bomberman airborne knockback hop
    bob = -Math.sin((deathProgress / 0.34) * Math.PI) * 14;
  } else if (resolvedState === 'idle') {
    bob = Math.sin(opts.animTimeMs * 0.004) * 1.0;
  }

  const spellPalette = getMageSpellPalette(opts.spellKind);
  const glowColor = opts.spellColor ?? spellPalette.orb;

  ctx.save();
  ctx.imageSmoothingEnabled = false;

  // Normal Bomberman character ground shadow (no dotted rune, no cooldown circle)
  ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
  ctx.beginPath();
  ctx.ellipse(
    cx,
    feetY,
    drawW * (resolvedState === 'dying' && deathProgress >= 0.68 ? 0.44 : 0.34),
    size * 0.12,
    0,
    0,
    Math.PI * 2
  );
  ctx.fill();

  // Subtle magic aura ONLY during active telegraph/cast (never during cooldown)
  if (isCastOrTelegraph) {
    const pulse = 0.55 + 0.45 * Math.sin(opts.animTimeMs * 0.032);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = glowColor;
    ctx.globalAlpha = 0.2 + 0.16 * pulse;
    ctx.beginPath();
    ctx.arc(cx, feetY - drawH * 0.56, size * 0.42, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.save();
  ctx.translate(cx, feetY + bob);
  ctx.scale(flipX ? -scaleX : scaleX, scaleY);
  if (resolvedState === 'dying' && deathProgress >= 0.34 && deathProgress < 0.68) {
    ctx.globalAlpha = 0.96;
  } else if (resolvedState === 'dying' && deathProgress >= 0.68) {
    ctx.globalAlpha = 0.92;
  }
  ctx.drawImage(sprite, -drawW * 0.5, -drawH, drawW, drawH);
  ctx.restore();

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
