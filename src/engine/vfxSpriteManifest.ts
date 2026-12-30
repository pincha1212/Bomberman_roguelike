import type { GridCellRect } from './spriteManifest';

export type VfxSheetId = 'smoke' | 'sparks' | 'rings';

export type VfxSpriteRole =
  | 'smoke_small'
  | 'smoke_billow'
  | 'smoke_swirl'
  | 'smoke_wisp'
  | 'flash_starburst'
  | 'spark_streak'
  | 'ember_diamond'
  | 'star_dizzy'
  | 'shockwave_ring'
  | 'debris_chunk'
  | 'debris_splinter'
  | 'bubble_ring';

export type VfxTintMode = 'shaded' | 'emissive';

export interface VfxSpriteSpec {
  sheet: VfxSheetId;
  cell: GridCellRect;
  tintMode: VfxTintMode;
  /** Keep sprite centered with square aspect ratio inside baked cell. */
  bakeSize: number;
  /** Extra inset ratio to exclude center cross divider lines. */
  insetRatio?: number;
}

export const VFX_SPRITE_CELL_MAP: Record<VfxSpriteRole, VfxSpriteSpec> = {
  smoke_small: { sheet: 'smoke', cell: { col: 0, row: 0 }, tintMode: 'shaded', bakeSize: 64, insetRatio: 0.03 },
  smoke_billow: { sheet: 'smoke', cell: { col: 1, row: 0 }, tintMode: 'shaded', bakeSize: 64, insetRatio: 0.03 },
  smoke_swirl: { sheet: 'smoke', cell: { col: 0, row: 1 }, tintMode: 'shaded', bakeSize: 64, insetRatio: 0.03 },
  smoke_wisp: { sheet: 'smoke', cell: { col: 1, row: 1 }, tintMode: 'shaded', bakeSize: 64, insetRatio: 0.03 },
  flash_starburst: { sheet: 'sparks', cell: { col: 0, row: 0 }, tintMode: 'emissive', bakeSize: 64, insetRatio: 0.03 },
  spark_streak: { sheet: 'sparks', cell: { col: 1, row: 0 }, tintMode: 'emissive', bakeSize: 64, insetRatio: 0.03 },
  ember_diamond: { sheet: 'sparks', cell: { col: 0, row: 1 }, tintMode: 'emissive', bakeSize: 64, insetRatio: 0.03 },
  star_dizzy: { sheet: 'sparks', cell: { col: 1, row: 1 }, tintMode: 'emissive', bakeSize: 64, insetRatio: 0.03 },
  shockwave_ring: { sheet: 'rings', cell: { col: 0, row: 0 }, tintMode: 'emissive', bakeSize: 64, insetRatio: 0.03 },
  debris_chunk: { sheet: 'rings', cell: { col: 1, row: 0 }, tintMode: 'shaded', bakeSize: 64, insetRatio: 0.03 },
  debris_splinter: { sheet: 'rings', cell: { col: 0, row: 1 }, tintMode: 'shaded', bakeSize: 64, insetRatio: 0.03 },
  bubble_ring: { sheet: 'rings', cell: { col: 1, row: 1 }, tintMode: 'emissive', bakeSize: 64, insetRatio: 0.03 },
};

export const VFX_SPRITE_ROLES: readonly VfxSpriteRole[] = Object.keys(VFX_SPRITE_CELL_MAP) as VfxSpriteRole[];

/** Ordered 4-frame dissipation strip baked from vfx_smoke_dust_sheet. */
export const SMOKE_SEQUENCE_ROLES: readonly VfxSpriteRole[] = [
  'smoke_small',
  'smoke_billow',
  'smoke_swirl',
  'smoke_wisp',
] as const;

/** Maps normalized lifetime progress [0..1] to the 4-frame smoke sprite sequence. */
export function resolveSmokeFrameIndex(progress: number): number {
  const clamped = Math.max(0, Math.min(0.999, progress));
  return Math.min(SMOKE_SEQUENCE_ROLES.length - 1, Math.floor(clamped * SMOKE_SEQUENCE_ROLES.length));
}

/** Parses #rgb, #rrggbb, or rgb(r,g,b) into 0..255 RGB components. */
export function parseVfxColor(color: string): [number, number, number] {
  const trimmed = color.trim();
  if (trimmed.startsWith('#')) {
    const hex = trimmed.slice(1);
    if (hex.length === 3) {
      const r = parseInt(hex[0] + hex[0], 16);
      const g = parseInt(hex[1] + hex[1], 16);
      const b = parseInt(hex[2] + hex[2], 16);
      if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
        return [r, g, b];
      }
    } else if (hex.length >= 6) {
      const r = parseInt(hex.slice(0, 2), 16);
      const g = parseInt(hex.slice(2, 4), 16);
      const b = parseInt(hex.slice(4, 6), 16);
      if (!Number.isNaN(r) && !Number.isNaN(g) && !Number.isNaN(b)) {
        return [r, g, b];
      }
    }
  }
  const rgbMatch = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i.exec(trimmed);
  if (rgbMatch) {
    return [
      Math.max(0, Math.min(255, Number(rgbMatch[1]))),
      Math.max(0, Math.min(255, Number(rgbMatch[2]))),
      Math.max(0, Math.min(255, Number(rgbMatch[3]))),
    ];
  }
  return [255, 255, 255];
}
