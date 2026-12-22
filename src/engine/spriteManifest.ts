import type {
  BombVariantId,
  BossTypeId,
  CharacterId,
  EnemyTypeId,
  PetVariantId,
  PowerupId,
} from '../game/types';

export interface PixelBounds {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
}

export interface GridCellRect {
  col: number;
  row: number;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export type ExplosionSpriteRole = 'center' | 'beam' | 'tip' | 'cryoNova';

export interface BombSpriteSpec {
  id: BombVariantId;
  sheet: 'classic' | 'special2x2';
  cell?: GridCellRect;
  /** Center of the bomb sphere as fraction of cropped sprite bounds. */
  sphereCenterRatioX: number;
  sphereCenterRatioY: number;
  /** Radius of the bomb sphere as fraction of cropped sprite width. */
  sphereRadiusRatio: number;
  /** Animated spark anchor relative to cropped sprite bounds. */
  sparkTipRatioX: number;
  sparkTipRatioY: number;
  hasSpark: boolean;
}

export type PowerupSpriteSource =
  | { kind: 'file'; assetPath: string }
  | { kind: 'atlas4x2'; cell: GridCellRect };

export interface CharacterAtlasSpec {
  id: CharacterId;
  layout: 'prebaked48' | 'grid4x4' | 'rowBlobsMirrorRight';
  /** Number of columns expected when layout === 'grid4x4'. */
  cols: number;
  rows: number;
  /** For 'rowBlobsMirrorRight', source row order is UP=0, DOWN=1, LEFT=2 (mirrored from RIGHT=3), RIGHT=3. */
  mirrorLeftFromRight?: boolean;
}

export const BOMB_VARIANT_SPRITE_SPECS: Record<BombVariantId, BombSpriteSpec> = {
  classic: {
    id: 'classic',
    sheet: 'classic',
    sphereCenterRatioX: 0.43,
    sphereCenterRatioY: 0.67,
    sphereRadiusRatio: 0.365,
    sparkTipRatioX: 0.87,
    sparkTipRatioY: 0.14,
    hasSpark: true,
  },
  pierce: {
    id: 'pierce',
    sheet: 'special2x2',
    cell: { col: 0, row: 0 },
    sphereCenterRatioX: 0.43,
    sphereCenterRatioY: 0.64,
    sphereRadiusRatio: 0.37,
    sparkTipRatioX: 0.84,
    sparkTipRatioY: 0.16,
    hasSpark: true,
  },
  cryo: {
    id: 'cryo',
    sheet: 'special2x2',
    cell: { col: 1, row: 0 },
    sphereCenterRatioX: 0.43,
    sphereCenterRatioY: 0.64,
    sphereRadiusRatio: 0.37,
    sparkTipRatioX: 0.85,
    sparkTipRatioY: 0.16,
    hasSpark: true,
  },
  cluster: {
    id: 'cluster',
    sheet: 'special2x2',
    cell: { col: 0, row: 1 },
    sphereCenterRatioX: 0.43,
    sphereCenterRatioY: 0.65,
    sphereRadiusRatio: 0.375,
    sparkTipRatioX: 0.84,
    sparkTipRatioY: 0.16,
    hasSpark: true,
  },
  remote: {
    id: 'remote',
    sheet: 'special2x2',
    cell: { col: 1, row: 1 },
    sphereCenterRatioX: 0.5,
    sphereCenterRatioY: 0.65,
    sphereRadiusRatio: 0.415,
    sparkTipRatioX: 0.5,
    sparkTipRatioY: 0.06,
    hasSpark: false,
  },
};

export const MISSING_PICKUP_CELL_MAP: Partial<Record<PowerupId, GridCellRect>> = {
  BOMB_PACK_PIERCE: { col: 0, row: 0 },
  BOMB_PACK_CRYO: { col: 1, row: 0 },
  BOMB_PACK_CLUSTER: { col: 2, row: 0 },
  BOMB_PACK_REMOTE: { col: 3, row: 0 },
  MOUNT_BEAST: { col: 0, row: 1 },
  PET_EGG_AMBER: { col: 0, row: 1 },
  PET_EGG_CRIMSON: { col: 1, row: 1 },
  PET_EGG_CYAN: { col: 2, row: 1 },
  PET_EGG_EMERALD: { col: 3, row: 1 },
};

export const POWERUP_SPRITE_SOURCE_MAP: Record<PowerupId, PowerupSpriteSource> = {
  BOMB_UP: { kind: 'file', assetPath: 'assets/sprites/powerup-bomb-up-96.png' },
  FIRE_UP: { kind: 'file', assetPath: 'assets/sprites/powerup-fire-up-96.png' },
  SPEED_UP: { kind: 'file', assetPath: 'assets/sprites/powerup-speed-up-96.png' },
  HEALTH_UP: { kind: 'file', assetPath: 'assets/sprites/powerup-health-up-96.png' },
  SHIELD_UP: { kind: 'file', assetPath: 'assets/sprites/powerup-shield-up-96.png' },
  GRAB: { kind: 'file', assetPath: 'assets/sprites/powerup-grab-96.png' },
  THROW: { kind: 'file', assetPath: 'assets/sprites/powerup-throw-96.png' },
  KICK: { kind: 'file', assetPath: 'assets/sprites/powerup-kick-96.png' },
  VISION_UP: { kind: 'file', assetPath: 'assets/sprites/powerup-vision-up-96.png' },
  BOMB_PACK_PIERCE: { kind: 'atlas4x2', cell: { col: 0, row: 0 } },
  BOMB_PACK_CRYO: { kind: 'atlas4x2', cell: { col: 1, row: 0 } },
  BOMB_PACK_CLUSTER: { kind: 'atlas4x2', cell: { col: 2, row: 0 } },
  BOMB_PACK_REMOTE: { kind: 'atlas4x2', cell: { col: 3, row: 0 } },
  MOUNT_BEAST: { kind: 'atlas4x2', cell: { col: 0, row: 1 } },
  PET_EGG_AMBER: { kind: 'atlas4x2', cell: { col: 0, row: 1 } },
  PET_EGG_CRIMSON: { kind: 'atlas4x2', cell: { col: 1, row: 1 } },
  PET_EGG_CYAN: { kind: 'atlas4x2', cell: { col: 2, row: 1 } },
  PET_EGG_EMERALD: { kind: 'atlas4x2', cell: { col: 3, row: 1 } },
};

export const EXPLOSION_SPRITE_CELL_MAP: Record<ExplosionSpriteRole, GridCellRect> = {
  center: { col: 0, row: 0 },
  beam: { col: 1, row: 0 },
  tip: { col: 0, row: 1 },
  cryoNova: { col: 1, row: 1 },
};

export const CHARACTER_ATLAS_SPECS: Record<CharacterId, CharacterAtlasSpec> = {
  classic: {
    id: 'classic',
    layout: 'prebaked48',
    cols: 4,
    rows: 4,
  },
  ignis: {
    id: 'ignis',
    layout: 'grid4x4',
    cols: 4,
    rows: 4,
  },
  volt: {
    id: 'volt',
    layout: 'rowBlobsMirrorRight',
    cols: 4,
    rows: 4,
    mirrorLeftFromRight: true,
  },
  titan: {
    id: 'titan',
    layout: 'grid4x4',
    cols: 4,
    rows: 4,
  },
};

export const PET_VARIANT_SPRITE_MAP: Record<PetVariantId, { baseSheet: string; paletteShift: boolean }> = {
  amber: { baseSheet: 'assets/aistudio/1796259845886_7d755031.jpg', paletteShift: false },
  crimson: { baseSheet: 'assets/aistudio/1796259845886_7d755031.jpg', paletteShift: true },
  cyan: { baseSheet: 'assets/aistudio/1796259845886_7d755031.jpg', paletteShift: true },
  emerald: { baseSheet: 'assets/aistudio/1796259845886_7d755031.jpg', paletteShift: true },
};

export const ENEMY_SPRITE_MAP: Record<EnemyTypeId, string> = {
  ARANA: 'assets/sprites/spider_walk_v10_10.jpg',
  ESCARABAJO: 'assets/sprites/beetle_walk_v10_10.jpg',
  VOLADOR: 'assets/sprites/flyer_flap_v10_10.jpg',
  DEATH_ECHO: 'assets/sprites/bomberman-walk-48.png',
};

export const BOSS_SPRITE_MAP: Record<BossTypeId, string> = {
  BOSS_ARANA: 'assets/sprites/boss_spider_v10_10.jpg',
  BOSS_HIELO: 'assets/sprites/boss_ice_titan_1797548147408.jpg',
  BOSS_VOLCAN: 'assets/sprites/boss_magma_lord_1797548147462.jpg',
  BOSS_MUSGO: 'assets/sprites/boss_moss_guardian_1797548148789.jpg',
  BOSS_CORAL: 'assets/sprites/boss_coral_leviathan_1797548148985.jpg',
};

/**
 * Computes a quadrant sub-rectangle in a 2x2 sheet while trimming an inset
 * margin from the center cross seam so black divider lines never leak into sprites.
 */
export function computeInsetQuadRect(
  width: number,
  height: number,
  col: number,
  row: number,
  insetRatio = 0.025
): Rect {
  const halfW = width / 2;
  const halfH = height / 2;
  const padX = Math.max(0, Math.ceil(width * insetRatio));
  const padY = Math.max(0, Math.ceil(height * insetRatio));

  const x = col === 0 ? 0 : Math.floor(halfW + padX);
  const y = row === 0 ? 0 : Math.floor(halfH + padY);
  const right = col === 0 ? Math.floor(halfW - padX) : width;
  const bottom = row === 0 ? Math.floor(halfH - padY) : height;

  return {
    x,
    y,
    w: Math.max(1, right - x),
    h: Math.max(1, bottom - y),
  };
}

/**
 * Finds the bounding box of the largest 4-connected opaque component inside a
 * sub-region of an alpha buffer. Used to cleanly extract pickup icons from
 * atlas cells that contain disconnected caption text underneath.
 */
export function findLargestOpaqueComponentBounds(
  alpha: Uint8Array,
  width: number,
  height: number,
  minAlpha: number,
  rx: number,
  ry: number,
  rw: number,
  rh: number
): PixelBounds | null {
  const x0 = Math.max(0, Math.floor(rx));
  const y0 = Math.max(0, Math.floor(ry));
  const x1 = Math.min(width, Math.ceil(rx + rw));
  const y1 = Math.min(height, Math.ceil(ry + rh));
  const regionW = x1 - x0;
  const regionH = y1 - y0;
  if (regionW <= 0 || regionH <= 0) return null;

  const total = regionW * regionH;
  const visited = new Uint8Array(total);
  const queue = new Int32Array(total);

  let bestArea = 0;
  let bestBounds: PixelBounds | null = null;

  for (let ly = 0; ly < regionH; ly++) {
    const gy = y0 + ly;
    const gRow = gy * width;
    const lRow = ly * regionW;
    for (let lx = 0; lx < regionW; lx++) {
      const li = lRow + lx;
      if (visited[li]) continue;
      if (alpha[gRow + x0 + lx] <= minAlpha) continue;

      let head = 0;
      let tail = 0;
      visited[li] = 1;
      queue[tail++] = li;

      let minX = lx;
      let maxX = lx;
      let minY = ly;
      let maxY = ly;

      while (head < tail) {
        const cur = queue[head++];
        const cx = cur % regionW;
        const cy = (cur - cx) / regionW;

        if (cx < minX) minX = cx;
        if (cx > maxX) maxX = cx;
        if (cy < minY) minY = cy;
        if (cy > maxY) maxY = cy;

        if (cx > 0) {
          const ni = cur - 1;
          if (!visited[ni] && alpha[(y0 + cy) * width + x0 + cx - 1] > minAlpha) {
            visited[ni] = 1;
            queue[tail++] = ni;
          }
        }
        if (cx + 1 < regionW) {
          const ni = cur + 1;
          if (!visited[ni] && alpha[(y0 + cy) * width + x0 + cx + 1] > minAlpha) {
            visited[ni] = 1;
            queue[tail++] = ni;
          }
        }
        if (cy > 0) {
          const ni = cur - regionW;
          if (!visited[ni] && alpha[(y0 + cy - 1) * width + x0 + cx] > minAlpha) {
            visited[ni] = 1;
            queue[tail++] = ni;
          }
        }
        if (cy + 1 < regionH) {
          const ni = cur + regionW;
          if (!visited[ni] && alpha[(y0 + cy + 1) * width + x0 + cx] > minAlpha) {
            visited[ni] = 1;
            queue[tail++] = ni;
          }
        }
      }

      if (tail > bestArea) {
        bestArea = tail;
        bestBounds = {
          minX: x0 + minX,
          minY: y0 + minY,
          maxX: x0 + maxX,
          maxY: y0 + maxY,
        };
      }
    }
  }

  return bestBounds;
}

/**
 * Extracts horizontal sprite blobs sorted left-to-right within a row band using
 * vertical column projection. Cleanly handles uneven multi-column character rows.
 */
export function extractHorizontalBlobBounds(
  alpha: Uint8Array,
  width: number,
  height: number,
  minAlpha: number,
  yStart: number,
  yEnd: number,
  minWidth = 24,
  minHeight = 24
): PixelBounds[] {
  const ys = Math.max(0, Math.floor(yStart));
  const ye = Math.min(height, Math.ceil(yEnd));
  if (ye <= ys) return [];

  const colHasOpaque = new Uint8Array(width);
  for (let y = ys; y < ye; y++) {
    const rowOff = y * width;
    for (let x = 0; x < width; x++) {
      if (alpha[rowOff + x] > minAlpha) {
        colHasOpaque[x] = 1;
      }
    }
  }

  const blobs: PixelBounds[] = [];
  let x = 0;
  while (x < width) {
    if (!colHasOpaque[x]) {
      x++;
      continue;
    }
    const startX = x;
    while (x < width && colHasOpaque[x]) x++;
    const endX = x - 1;
    if (endX - startX + 1 < minWidth) continue;

    let minY = ye;
    let maxY = -1;
    for (let yy = ys; yy < ye; yy++) {
      const rowOff = yy * width;
      for (let xx = startX; xx <= endX; xx++) {
        if (alpha[rowOff + xx] > minAlpha) {
          if (yy < minY) minY = yy;
          if (yy > maxY) maxY = yy;
        }
      }
    }

    if (maxY >= minY && maxY - minY + 1 >= minHeight) {
      blobs.push({ minX: startX, minY, maxX: endX, maxY });
    }
  }

  return blobs;
}

/**
 * Picks `count` evenly distributed items from an ordered array (used to normalize
 * 6-frame rows down to 4 walk frames without dropping stride balance).
 */
export function pickEvenlySpacedItems<T>(items: readonly T[], count: number): T[] {
  if (items.length <= count) return [...items];
  if (count <= 1) return [items[0]];
  const out: T[] = [];
  for (let i = 0; i < count; i++) {
    const idx = Math.round((i * (items.length - 1)) / (count - 1));
    out.push(items[idx]);
  }
  return out;
}

export const AVATAR_BUST_WIDTH = 80;
export const AVATAR_BUST_HEIGHT = 96;

/**
 * Computes a tight head-and-shoulders bust crop rectangle matching the 80x96
 * framing of `bomberman-avatar.png` (top crest through upper chest, legs cut off).
 */
export function computeCharacterBustCropRect(
  bounds: PixelBounds,
  bustHeightRatio = 0.66
): Rect {
  const fullW = Math.max(1, bounds.maxX - bounds.minX + 1);
  const fullH = Math.max(1, bounds.maxY - bounds.minY + 1);
  const aspect = AVATAR_BUST_WIDTH / AVATAR_BUST_HEIGHT;

  const h = Math.max(1, Math.round(fullH * bustHeightRatio));
  const w = Math.max(1, Math.round(h * aspect));
  const centerX = bounds.minX + fullW / 2;
  const x = Math.round(centerX - w / 2);
  const y = bounds.minY;

  return { x, y, w, h };
}

export interface SpriteCoverageSummary {
  bombs: number;
  powerups: number;
  characters: number;
  pets: number;
  enemies: number;
  bosses: number;
  explosions: number;
}

export function getSpriteCoverageSummary(): SpriteCoverageSummary {
  return {
    bombs: Object.keys(BOMB_VARIANT_SPRITE_SPECS).length,
    powerups: Object.keys(POWERUP_SPRITE_SOURCE_MAP).length,
    characters: Object.keys(CHARACTER_ATLAS_SPECS).length,
    pets: Object.keys(PET_VARIANT_SPRITE_MAP).length,
    enemies: Object.keys(ENEMY_SPRITE_MAP).length,
    bosses: Object.keys(BOSS_SPRITE_MAP).length,
    explosions: Object.keys(EXPLOSION_SPRITE_CELL_MAP).length,
  };
}
