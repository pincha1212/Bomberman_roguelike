import { ArenaSurfaceId, TILE_SIZE } from '../game/types';
import { keySlateSideFromEdgeOverlayRgba } from './castleTilesetAtlas';

export const CASTLE_GROUND_SHEET_WIDTH = 1344;
export const CASTLE_GROUND_SHEET_HEIGHT = 756;
export const CASTLE_GROUND_ASSET_PATH = 'assets/aistudio/image_b0410e9d.png';

export type CastleGroundRegionKey =
  // Row 1: Lush courtyard grass (4) + warm sandstone pavers (4)
  | 'grass0'
  | 'grass1'
  | 'grass2'
  | 'grass3'
  | 'sandstone0'
  | 'sandstone1'
  | 'sandstone2'
  | 'sandstone3'
  // Row 2: Wet blue-slate flagstones (4) + packed dirt/earth (2)
  | 'slate0'
  | 'slate1'
  | 'slate2'
  | 'slate3'
  | 'dirt0'
  | 'dirt1'
  // Row 3: Autotiling terrain transitions (Grass-to-Slate x4, Grass-to-Sandstone x4)
  | 'slateGrassN'
  | 'slateGrassS'
  | 'slateGrassW'
  | 'slateGrassE'
  | 'sandGrassNW'
  | 'sandGrassNE'
  | 'sandGrassSW'
  | 'sandGrassE';

export type CastleGroundSpriteKey =
  | CastleGroundRegionKey
  // Derived horizontal mirrors of Row 3 sandstone transitions
  | 'sandGrassSE'
  | 'sandGrassW'
  // Alpha-keyed grass overhang edge overlays for multi-neighbor / dirt / cobble transitions
  | 'overlayGrassN'
  | 'overlayGrassS'
  | 'overlayGrassW'
  | 'overlayGrassE';

export interface CastleGroundRegion {
  key: CastleGroundRegionKey;
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * Exact pixel-verified ground & autotiling regions from `/public/assets/aistudio/image_b0410e9d.png` (1344x756).
 * Every tile applies a 2px inner inset from the swatch edge so dark anti-aliased fringes never tile as seams.
 */
export const CASTLE_GROUND_REGIONS: readonly CastleGroundRegion[] = [
  // Row 1: Grass (4) & Sandstone pavers (4)
  { key: 'grass0', x: 43, y: 85, w: 133, h: 134 },
  { key: 'grass1', x: 202, y: 85, w: 133, h: 134 },
  { key: 'grass2', x: 361, y: 85, w: 133, h: 134 },
  { key: 'grass3', x: 519, y: 85, w: 134, h: 134 },
  { key: 'sandstone0', x: 691, y: 85, w: 134, h: 134 },
  { key: 'sandstone1', x: 850, y: 85, w: 133, h: 134 },
  { key: 'sandstone2', x: 1009, y: 85, w: 134, h: 134 },
  { key: 'sandstone3', x: 1167, y: 85, w: 134, h: 134 },

  // Row 2: Blue-slate dungeon flagstones (4) & Dirt/earth (2)
  { key: 'slate0', x: 43, y: 312, w: 133, h: 132 },
  { key: 'slate1', x: 202, y: 312, w: 132, h: 132 },
  { key: 'slate2', x: 361, y: 312, w: 132, h: 132 },
  { key: 'slate3', x: 520, y: 312, w: 132, h: 132 },
  { key: 'dirt0', x: 692, y: 312, w: 132, h: 132 },
  { key: 'dirt1', x: 851, y: 312, w: 132, h: 132 },

  // Row 3: Grass-to-Slate cardinal edges (4) & Grass-to-Sandstone transitions (4)
  { key: 'slateGrassN', x: 43, y: 537, w: 133, h: 134 },
  { key: 'slateGrassS', x: 201, y: 537, w: 134, h: 134 },
  { key: 'slateGrassW', x: 361, y: 537, w: 132, h: 134 },
  { key: 'slateGrassE', x: 520, y: 537, w: 133, h: 134 },
  { key: 'sandGrassNW', x: 691, y: 537, w: 134, h: 134 },
  { key: 'sandGrassNE', x: 850, y: 537, w: 133, h: 134 },
  { key: 'sandGrassSW', x: 1009, y: 537, w: 134, h: 134 },
  { key: 'sandGrassE', x: 1167, y: 537, w: 134, h: 134 },
] as const;

export type GroundSurfaceKind = ArenaSurfaceId | 'dirt';

export interface GroundNeighborSurfaces {
  north?: GroundSurfaceKind;
  south?: GroundSurfaceKind;
  west?: GroundSurfaceKind;
  east?: GroundSurfaceKind;
}

export interface ResolvedGroundTileLayers {
  baseKey: CastleGroundSpriteKey | null;
  fullTransitionKey: CastleGroundSpriteKey | null;
  overlayKeys: CastleGroundSpriteKey[];
}

function groundTileHash(gx: number, gy: number, salt = 0): number {
  let h = (gx * 374761393 + gy * 668265263 + salt * 1442695041) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (h ^ (h >>> 16)) >>> 0;
}

export function pickGroundGrassKey(gx: number, gy: number): CastleGroundRegionKey {
  const keys: readonly CastleGroundRegionKey[] = ['grass0', 'grass1', 'grass2', 'grass3'];
  return keys[groundTileHash(gx, gy, 101) % keys.length];
}

export function pickGroundSandstoneKey(gx: number, gy: number): CastleGroundRegionKey {
  const keys: readonly CastleGroundRegionKey[] = ['sandstone0', 'sandstone1', 'sandstone2', 'sandstone3'];
  return keys[groundTileHash(gx, gy, 303) % keys.length];
}

export function pickGroundSlateKey(gx: number, gy: number): CastleGroundRegionKey {
  const keys: readonly CastleGroundRegionKey[] = ['slate0', 'slate1', 'slate2', 'slate3'];
  return keys[groundTileHash(gx, gy, 202) % keys.length];
}

export function pickGroundDirtKey(gx: number, gy: number): CastleGroundRegionKey {
  return (groundTileHash(gx, gy, 509) & 1) === 0 ? 'dirt0' : 'dirt1';
}

/**
 * Pure autotiling resolver mapping surface type + 4-cardinal grass neighbors to either an
 * unmodified full transition tile from `image_b0410e9d.png` (for exact single-edge or corner
 * transitions) or a base floor tile + alpha-keyed grass overhang overlays (for multi-edge paths).
 */
export function resolveCastleGroundTileLayers(
  surface: GroundSurfaceKind,
  gx: number,
  gy: number,
  neighbors: GroundNeighborSurfaces
): ResolvedGroundTileLayers {
  const nGrass = neighbors.north === 'grass';
  const sGrass = neighbors.south === 'grass';
  const wGrass = neighbors.west === 'grass';
  const eGrass = neighbors.east === 'grass';
  const grassMask =
    (nGrass ? 1 : 0) |
    (eGrass ? 2 : 0) |
    (sGrass ? 4 : 0) |
    (wGrass ? 8 : 0);

  if (surface === 'grass') {
    return {
      baseKey: pickGroundGrassKey(gx, gy),
      fullTransitionKey: null,
      overlayKeys: [],
    };
  }

  if (surface === 'dirt') {
    const overlays: CastleGroundSpriteKey[] = [];
    if (nGrass) overlays.push('overlayGrassN');
    if (sGrass) overlays.push('overlayGrassS');
    if (wGrass) overlays.push('overlayGrassW');
    if (eGrass) overlays.push('overlayGrassE');
    return {
      baseKey: pickGroundDirtKey(gx, gy),
      fullTransitionKey: null,
      overlayKeys: overlays,
    };
  }

  if (surface === 'slate') {
    // Exact full artist-painted Grass-to-Slate tiles for single cardinal borders
    if (grassMask === 1) {
      return { baseKey: pickGroundSlateKey(gx, gy), fullTransitionKey: 'slateGrassN', overlayKeys: [] };
    }
    if (grassMask === 4) {
      return { baseKey: pickGroundSlateKey(gx, gy), fullTransitionKey: 'slateGrassS', overlayKeys: [] };
    }
    if (grassMask === 8) {
      return { baseKey: pickGroundSlateKey(gx, gy), fullTransitionKey: 'slateGrassW', overlayKeys: [] };
    }
    if (grassMask === 2) {
      return { baseKey: pickGroundSlateKey(gx, gy), fullTransitionKey: 'slateGrassE', overlayKeys: [] };
    }
    const overlays: CastleGroundSpriteKey[] = [];
    if (nGrass) overlays.push('overlayGrassN');
    if (sGrass) overlays.push('overlayGrassS');
    if (wGrass) overlays.push('overlayGrassW');
    if (eGrass) overlays.push('overlayGrassE');
    return {
      baseKey: pickGroundSlateKey(gx, gy),
      fullTransitionKey: null,
      overlayKeys: overlays,
    };
  }

  if (surface === 'limestone') {
    // Exact full Grass-to-Sandstone tiles (plus clean horizontal mirrors for W and SE)
    if (grassMask === (1 | 8)) {
      return { baseKey: pickGroundSandstoneKey(gx, gy), fullTransitionKey: 'sandGrassNW', overlayKeys: [] };
    }
    if (grassMask === (1 | 2)) {
      return { baseKey: pickGroundSandstoneKey(gx, gy), fullTransitionKey: 'sandGrassNE', overlayKeys: [] };
    }
    if (grassMask === (4 | 8)) {
      return { baseKey: pickGroundSandstoneKey(gx, gy), fullTransitionKey: 'sandGrassSW', overlayKeys: [] };
    }
    if (grassMask === (4 | 2)) {
      return { baseKey: pickGroundSandstoneKey(gx, gy), fullTransitionKey: 'sandGrassSE', overlayKeys: [] };
    }
    if (grassMask === 2) {
      return { baseKey: pickGroundSandstoneKey(gx, gy), fullTransitionKey: 'sandGrassE', overlayKeys: [] };
    }
    if (grassMask === 8) {
      return { baseKey: pickGroundSandstoneKey(gx, gy), fullTransitionKey: 'sandGrassW', overlayKeys: [] };
    }

    const overlays: CastleGroundSpriteKey[] = [];
    if (nGrass) overlays.push('overlayGrassN');
    if (sGrass) overlays.push('overlayGrassS');
    if (wGrass) overlays.push('overlayGrassW');
    if (eGrass) overlays.push('overlayGrassE');
    return {
      baseKey: pickGroundSandstoneKey(gx, gy),
      fullTransitionKey: null,
      overlayKeys: overlays,
    };
  }

  // Cobblestone keeps its procedural rounded cobble floor base and borrows crisp grass overhang edges
  const overlays: CastleGroundSpriteKey[] = [];
  if (nGrass) overlays.push('overlayGrassN');
  if (sGrass) overlays.push('overlayGrassS');
  if (wGrass) overlays.push('overlayGrassW');
  if (eGrass) overlays.push('overlayGrassE');
  return {
    baseKey: null,
    fullTransitionKey: null,
    overlayKeys: overlays,
  };
}

// ---------------------------------------------------------------------------
// Browser Atlas Loader & Pre-baked Ground Sprite Cache
// ---------------------------------------------------------------------------

const groundSpriteCache = new Map<CastleGroundSpriteKey, HTMLCanvasElement>();
let groundAtlasVersion = 0;
let groundLoaderInitialized = false;

export function getCastleGroundVersion(): number {
  return groundAtlasVersion;
}

function makeCanvas(w: number, h: number): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.imageSmoothingEnabled = false;
  return { canvas, ctx };
}

function flipHorizontalCanvas(src: HTMLCanvasElement): HTMLCanvasElement {
  const { canvas, ctx } = makeCanvas(src.width, src.height);
  ctx.translate(src.width, 0);
  ctx.scale(-1, 1);
  ctx.drawImage(src, 0, 0);
  return canvas;
}

function createGrassOverlayFromSlateTransition(
  src: HTMLCanvasElement,
  slateSide: 'top' | 'bottom' | 'left' | 'right'
): HTMLCanvasElement {
  const { canvas, ctx } = makeCanvas(src.width, src.height);
  ctx.drawImage(src, 0, 0);
  const imgData = ctx.getImageData(0, 0, src.width, src.height);
  keySlateSideFromEdgeOverlayRgba(imgData.data, src.width, src.height, slateSide);
  ctx.putImageData(imgData, 0, 0);
  return canvas;
}

function bakeGroundAtlasFromImage(img: HTMLImageElement): void {
  const natW = img.naturalWidth;
  const natH = img.naturalHeight;
  if (!natW || !natH) return;

  const scaleX = natW / CASTLE_GROUND_SHEET_WIDTH;
  const scaleY = natH / CASTLE_GROUND_SHEET_HEIGHT;

  for (const region of CASTLE_GROUND_REGIONS) {
    const sx = Math.round(region.x * scaleX);
    const sy = Math.round(region.y * scaleY);
    const sw = Math.max(1, Math.round(region.w * scaleX));
    const sh = Math.max(1, Math.round(region.h * scaleY));

    const { canvas, ctx } = makeCanvas(TILE_SIZE, TILE_SIZE);
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, TILE_SIZE, TILE_SIZE);
    groundSpriteCache.set(region.key, canvas);
  }

  const sandSW = groundSpriteCache.get('sandGrassSW');
  if (sandSW) {
    groundSpriteCache.set('sandGrassSE', flipHorizontalCanvas(sandSW));
  }
  const sandE = groundSpriteCache.get('sandGrassE');
  if (sandE) {
    groundSpriteCache.set('sandGrassW', flipHorizontalCanvas(sandE));
  }

  const slateN = groundSpriteCache.get('slateGrassN');
  const slateS = groundSpriteCache.get('slateGrassS');
  const slateW = groundSpriteCache.get('slateGrassW');
  const slateE = groundSpriteCache.get('slateGrassE');
  if (slateN) groundSpriteCache.set('overlayGrassN', createGrassOverlayFromSlateTransition(slateN, 'bottom'));
  if (slateS) groundSpriteCache.set('overlayGrassS', createGrassOverlayFromSlateTransition(slateS, 'top'));
  if (slateW) groundSpriteCache.set('overlayGrassW', createGrassOverlayFromSlateTransition(slateW, 'right'));
  if (slateE) groundSpriteCache.set('overlayGrassE', createGrassOverlayFromSlateTransition(slateE, 'left'));

  groundAtlasVersion += 1;
}

export function ensureCastleGroundLoaded(): void {
  if (groundLoaderInitialized) return;
  if (typeof Image === 'undefined' || typeof document === 'undefined') return;
  groundLoaderInitialized = true;

  const img = new Image();
  img.onload = () => {
    try {
      bakeGroundAtlasFromImage(img);
    } catch {
      // Ignore canvas decode issues; procedural fallback remains active
    }
  };
  img.src = `${import.meta.env.BASE_URL}${CASTLE_GROUND_ASSET_PATH}`;
  if (img.complete && img.naturalWidth > 0) {
    try {
      bakeGroundAtlasFromImage(img);
    } catch {
      // Ignore
    }
  }
}

export function getCastleGroundSprite(key: CastleGroundSpriteKey): HTMLCanvasElement | null {
  ensureCastleGroundLoaded();
  return groundSpriteCache.get(key) ?? null;
}

// Eager preload in browser environments
ensureCastleGroundLoaded();
