import type { Direction, PressureTrapKind, PressureTrapPhase } from '../game/types';
import { getTrapRadiusTiles } from '../game/trapCatalog';

import terrainSheetUrl from '../assets/images/traps_sheet_terrain_1798520611765.jpg';
import hazardSheetUrl from '../assets/images/traps_sheet_hazard_1798520611913.jpg';
import fieldSheetUrl from '../assets/images/traps_sheet_field_1798520612907.jpg';
import portalSheetUrl from '../assets/images/traps_sheet_portal_1798520614071.jpg';
import activeSheetUrl from '../assets/images/traps_sheet_active_1798520613681.jpg';
import fxDoorsSheetUrl from '../assets/images/traps_fx_doors_1798520615302.jpg';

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
  | 'decoy_clone'
  | 'turret_bolt'
  | 'room_door_wood';

type SheetId = 'terrain' | 'hazard' | 'field' | 'portal' | 'active' | 'fx';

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
  crumble_broken: { sheet: 'fx', col: 0, row: 1 },
  snare_active: { sheet: 'fx', col: 1, row: 1 },
};

const sheetImages: Partial<Record<SheetId, HTMLImageElement>> = {};
const sheetLoading = new Set<SheetId>();
const slicedCache = new Map<RealTrapSpriteKey, HTMLCanvasElement>();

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

/**
 * Slices a 2x2 quadrant with a 4% seam inset to remove divider lines and keys out
 * near-black pixels cleanly so sprites composite directly on any biome floor.
 */
function getSlicedSpriteCanvas(key: RealTrapSpriteKey): HTMLCanvasElement | null {
  const cached = slicedCache.get(key);
  if (cached) return cached;

  const slot = SPRITE_SLOTS[key];
  const img = ensureSheetLoaded(slot.sheet);
  if (!img) return null;

  const w = img.naturalWidth;
  const h = img.naturalHeight;
  const halfW = Math.floor(w / 2);
  const halfH = Math.floor(h / 2);
  const marginX = Math.max(2, Math.round(halfW * 0.045));
  const marginY = Math.max(2, Math.round(halfH * 0.045));

  const sx = slot.col * halfW + marginX;
  const sy = slot.row * halfH + marginY;
  const sw = Math.max(8, halfW - marginX * 2);
  const sh = Math.max(8, halfH - marginY * 2);

  const outSize = 96;
  const canvas = document.createElement('canvas');
  canvas.width = outSize;
  canvas.height = outSize;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, outSize, outSize);

  try {
    const imgData = ctx.getImageData(0, 0, outSize, outSize);
    const data = imgData.data;
    const isSolidFloorTile =
      key === 'ice_slide' || key === 'crumble_floor' || key === 'crumble_broken' || key === 'room_door_wood';

    for (let i = 0; i < data.length; i += 4) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];
      const lum = r + g + b;
      const maxC = Math.max(r, g, b);
      // Key out solid black sheet background (be gentler on solid floor tiles)
      const threshold = isSolidFloorTile ? 26 : 44;
      const softBand = isSolidFloorTile ? 42 : 70;
      if (lum <= threshold && maxC < 26) {
        data[i + 3] = 0;
      } else if (lum < softBand && maxC < 34) {
        const t = (lum - threshold) / (softBand - threshold);
        data[i + 3] = Math.round(255 * Math.max(0, Math.min(1, t)));
      }
    }
    ctx.putImageData(imgData, 0, 0);
  } catch {
    // Canvas tainted or unavailable — keep drawn sprite
  }

  slicedCache.set(key, canvas);
  return canvas;
}

export function preloadAllTrapSprites(): void {
  const sheets: SheetId[] = ['terrain', 'hazard', 'field', 'portal', 'active', 'fx'];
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
  }
): boolean {
  if (kind === 'boost' || kind === 'spikes' || kind === 'frost') return false;
  if (opts.destroyed) return true;

  let spriteKey: RealTrapSpriteKey = kind;
  if (kind === 'crumble_floor' && opts.phase === 'triggered') {
    spriteKey = 'crumble_broken';
  } else if (kind === 'snare_vines' && opts.phase === 'triggered') {
    spriteKey = 'snare_active';
  }

  const sprite = getSlicedSpriteCanvas(spriteKey);
  if (!sprite) return false;

  const { phase, animTimeMs, dir, activeState } = opts;
  const cx = px + size * 0.5;
  const cy = py + size * 0.5;

  ctx.save();
  ctx.imageSmoothingEnabled = false;

  // Telegraph & phase styling without replacing the pixel-art sprite
  if (phase === 'cooldown') {
    ctx.globalAlpha = 0.45;
  } else if (kind === 'decoy_clone') {
    ctx.globalAlpha = 0.62 + 0.28 * Math.sin(animTimeMs * 0.014);
  } else if (phase === 'warning') {
    const flash = Math.sin(animTimeMs * 0.035) > 0;
    ctx.globalAlpha = flash ? 1 : 0.72;
  }

  // Subtle ambient rotation / scale animation for active/field traps
  let rot = 0;
  let scale = 1;
  if (kind === 'push_plate' || kind === 'turret') {
    rot = directionAngle(dir);
  } else if (kind === 'turntable') {
    rot = phase === 'triggered' ? (animTimeMs * 0.01) % (Math.PI * 2) : (animTimeMs * 0.0014) % (Math.PI * 2);
  } else if (kind === 'swap_portal' || kind === 'rift_portal') {
    rot = Math.sin(animTimeMs * 0.003) * 0.14;
    scale = 1.02 + 0.06 * Math.sin(animTimeMs * 0.008);
  } else if (kind === 'gravity_well') {
    rot = ((activeState ? 1 : -1) * animTimeMs * (phase === 'triggered' ? 0.006 : 0.0015)) % (Math.PI * 2);
    scale = phase === 'triggered' ? 1.08 + 0.05 * Math.sin(animTimeMs * 0.012) : 0.98;
  } else if (phase === 'warning') {
    scale = 1.03 + 0.06 * Math.abs(Math.sin(animTimeMs * 0.025));
  } else if (phase === 'triggered') {
    scale = kind === 'shock_tile' ? 1.08 : 1.04;
  }

  ctx.translate(cx, cy);
  if (rot !== 0) ctx.rotate(rot);
  const drawSize = size * scale;
  ctx.drawImage(sprite, -drawSize * 0.5, -drawSize * 0.5, drawSize, drawSize);

  // Subtle warning/active glow ring using thin crisp stroke (zero shadowBlur)
  if (phase === 'warning') {
    ctx.rotate(-rot);
    ctx.strokeStyle = 'rgba(253,224,71,0.88)';
    ctx.lineWidth = 2;
    ctx.strokeRect(-size * 0.46, -size * 0.46, size * 0.92, size * 0.92);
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

export function drawRoomDoorSprite2D(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  size: number
): boolean {
  const sprite = getSlicedSpriteCanvas('room_door_wood');
  if (!sprite) return false;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(sprite, px, py, size, size);
  ctx.restore();
  return true;
}
