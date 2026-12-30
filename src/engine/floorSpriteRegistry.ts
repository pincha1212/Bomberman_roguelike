import { TILE_SIZE, TileType, type WallThemeId } from '../game/types';
import { resolveEffectiveFloorTheme } from '../game/floorBiomePalette';
import {
  type FloorTileKey,
  drawFloorSpriteTile2D,
  getFloorTileDataUrl,
  getFloorTileRegion,
  getFloorTileSprite,
  getFloorTilesetVersion,
  isFloorTileKey,
  subscribeFloorTilesetLoaded,
} from './floorTilesetAtlas';
import {
  ORTHO_DIR_E,
  ORTHO_DIR_N,
  ORTHO_DIR_S,
  ORTHO_DIR_W,
  type OrthoAutotileFamily,
  type OrthoTileKey,
  drawOrthoTileSprite2D,
  getOrthoTileDataUrl,
  getOrthoTileRailingFrame,
  getOrthoTileRegion,
  getOrthoTileSprite,
  getOrthoTilesetVersion,
  isAnyStairsFloorKey,
  isBridgeFloorKey,
  isHazardousFloorKey,
  isLavaSurfaceKey,
  isOrthoTileKey,
  isOrthoTransparentOverlay,
  isPreservableEdgeKey,
  isSeparatedByTerrainEdge,
  isWalkableCrossingKey,
  isWaterSurfaceKey,
  pickOrthoGrassKey,
  subscribeOrthoTilesetLoaded,
} from './orthogonalAutotileAtlas';

import {
  type OrganicTransitionPick,
  type TransitionTileKey,
  drawTransitionOverlaySprite2D,
  drawTransitionTileSprite2D,
  getTransitionTileDataUrl,
  getTransitionTileRegion,
  getTransitionTilesetVersion,
  isDirectionalBankTransition,
  isNonDestructiveOverlayTransition,
  isSelfContainedCorridorTransition,
  isTransitionTileKey,
  resolveRealLiquidCapOverride,
  subscribeTransitionTilesetLoaded,
} from './terrainTransitionsAtlas';

export type AnyFloorTileKey = FloorTileKey | OrthoTileKey | TransitionTileKey;

export {
  isHazardousFloorKey,
  isLavaSurfaceKey,
  isWalkableCrossingKey,
  isWaterSurfaceKey,
};

export function isAnyFloorTileKey(value: unknown): value is AnyFloorTileKey {
  return isFloorTileKey(value) || isOrthoTileKey(value) || isTransitionTileKey(value);
}

export function getAnyFloorTileLabel(key: AnyFloorTileKey): string {
  if (isTransitionTileKey(key)) {
    return getTransitionTileRegion(key)?.label ?? key;
  }
  if (isOrthoTileKey(key)) {
    return getOrthoTileRegion(key)?.label ?? key;
  }
  return getFloorTileRegion(key)?.label ?? key;
}

export function getAnyFloorTileDataUrl(
  key: AnyFloorTileKey,
  floorTheme: WallThemeId = 'stone'
): string | null {
  if (isTransitionTileKey(key)) {
    return getTransitionTileDataUrl(key, floorTheme);
  }
  if (isOrthoTileKey(key)) {
    const capOverride = resolveRealLiquidCapOverride(key);
    if (capOverride) {
      const realCapUrl = getTransitionTileDataUrl(capOverride.key, floorTheme);
      if (realCapUrl) return realCapUrl;
    }
    return getOrthoTileDataUrl(key, floorTheme);
  }
  return getFloorTileDataUrl(key, floorTheme);
}

export function getCombinedFloorTilesetVersion(): number {
  return (
    getFloorTilesetVersion() +
    getOrthoTilesetVersion() * 1000 +
    getTransitionTilesetVersion() * 100000
  );
}

export function subscribeAnyFloorTilesetLoaded(listener: () => void): () => void {
  const unsubFloor = subscribeFloorTilesetLoaded(listener);
  const unsubOrtho = subscribeOrthoTilesetLoaded(listener);
  const unsubTrans = subscribeTransitionTilesetLoaded(listener);
  return () => {
    unsubFloor();
    unsubOrtho();
    unsubTrans();
  };
}

export function isTransparentFloorOverlayKey(key: AnyFloorTileKey | null | undefined): boolean {
  return isOrthoTransparentOverlay(key);
}

export function drawAnyFloorSpriteTile2D(
  ctx: CanvasRenderingContext2D,
  key: AnyFloorTileKey,
  pxX: number,
  pyY: number,
  rotation = 0,
  size = TILE_SIZE,
  floorTheme: WallThemeId = 'stone'
): boolean {
  if (isTransitionTileKey(key)) {
    return drawTransitionTileSprite2D(ctx, key, pxX, pyY, rotation, size, floorTheme);
  }
  if (isOrthoTileKey(key)) {
    const capOverride = resolveRealLiquidCapOverride(key);
    if (
      capOverride &&
      drawTransitionTileSprite2D(
        ctx,
        capOverride.key,
        pxX,
        pyY,
        (rotation + capOverride.rotation) & 3,
        size,
        floorTheme
      )
    ) {
      return true;
    }
    return drawOrthoTileSprite2D(ctx, key, pxX, pyY, rotation, size, floorTheme);
  }
  return drawFloorSpriteTile2D(ctx, key, pxX, pyY, rotation, size, floorTheme);
}

let railedScratchCanvas: HTMLCanvasElement | null = null;
let railedScratchCtx: CanvasRenderingContext2D | null = null;
let railedShadowCanvas: HTMLCanvasElement | null = null;
let railedShadowCtx: CanvasRenderingContext2D | null = null;
let railedExportCanvas: HTMLCanvasElement | null = null;
let railedExportCtx: CanvasRenderingContext2D | null = null;
let cachedRailedUrlVersion = -1;
const railedDataUrlCache = new Map<string, string>();

function drawCanvasRotatedAtOrigin(
  ctx: CanvasRenderingContext2D,
  src: HTMLCanvasElement,
  rotation: number,
  size: number
): void {
  const turns = ((Math.trunc(rotation) % 4) + 4) % 4;
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  if (turns === 0) {
    ctx.drawImage(src, 0, 0, size, size);
  } else {
    ctx.translate(size / 2, size / 2);
    ctx.rotate((turns * Math.PI) / 2);
    ctx.drawImage(src, -size / 2, -size / 2, size, size);
  }
  ctx.restore();
}

/**
 * Composites any custom walkable floor (`baseFloorKey`) inside the rounded balustrade silhouette
 * of a stone (`pathStairs_*`) or wooden (`pathBridge_*`) platform (`railingKey`), preserving
 * the outer rounded corners, concave inner elbows, and protective railings crisp on top.
 */
export function drawRailedFloorComposite2D(
  ctx: CanvasRenderingContext2D,
  baseFloorKey: AnyFloorTileKey | null | undefined,
  baseFloorRot: number,
  railingKey: OrthoTileKey,
  railingRot: number,
  pxX: number,
  pyY: number,
  size = TILE_SIZE,
  floorTheme: WallThemeId = 'stone',
  baseFloorCanvasOverride?: HTMLCanvasElement | null
): boolean {
  if (!baseFloorKey) {
    return drawOrthoTileSprite2D(ctx, railingKey, pxX, pyY, railingRot, size, floorTheme);
  }
  if (railingKey.startsWith('pathPaving_')) {
    const drewFloor = drawAnyFloorSpriteTile2D(
      ctx,
      baseFloorKey,
      pxX,
      pyY,
      baseFloorRot,
      size,
      floorTheme
    );
    const drewOverlay = drawOrthoTileSprite2D(
      ctx,
      railingKey,
      pxX,
      pyY,
      railingRot,
      size,
      floorTheme
    );
    return drewFloor || drewOverlay;
  }
  const railingSprite = getOrthoTileSprite(railingKey, floorTheme);
  const railingFrame = getOrthoTileRailingFrame(railingKey, floorTheme);
  if (!railingSprite || !railingFrame || typeof document === 'undefined') {
    const drewFloor = drawAnyFloorSpriteTile2D(
      ctx,
      baseFloorKey,
      pxX,
      pyY,
      baseFloorRot,
      size,
      floorTheme
    );
    const drewRail = drawOrthoTileSprite2D(
      ctx,
      railingKey,
      pxX,
      pyY,
      railingRot,
      size,
      floorTheme
    );
    return drewFloor || drewRail;
  }

  if (!railedScratchCanvas) {
    railedScratchCanvas = document.createElement('canvas');
    railedScratchCanvas.width = TILE_SIZE;
    railedScratchCanvas.height = TILE_SIZE;
    railedScratchCtx = railedScratchCanvas.getContext('2d');
  }
  if (!railedScratchCtx) return false;

  const sCtx = railedScratchCtx;
  sCtx.save();
  sCtx.setTransform(1, 0, 0, 1, 0, 0);
  sCtx.clearRect(0, 0, TILE_SIZE, TILE_SIZE);
  sCtx.imageSmoothingEnabled = false;
  const isTerraceRimOverlay = isPreservableEdgeKey(railingKey);
  const isFluidUnderlay =
    !isTerraceRimOverlay &&
    (isWaterSurfaceKey(baseFloorKey) || isLavaSurfaceKey(baseFloorKey));

  sCtx.globalCompositeOperation = 'source-over';
  if (isFluidUnderlay) {
    // Draw the full flowing water/lava canal underneath so it runs visibly along the sides of the bridge.
    drawAnyFloorSpriteTile2D(sCtx, baseFloorKey, 0, 0, baseFloorRot, TILE_SIZE, floorTheme);
    // Cast a subtle elevation shadow directly onto the water/lava beneath the bridge deck.
    if (!railedShadowCanvas) {
      railedShadowCanvas = document.createElement('canvas');
      railedShadowCanvas.width = TILE_SIZE;
      railedShadowCanvas.height = TILE_SIZE;
      railedShadowCtx = railedShadowCanvas.getContext('2d');
    }
    if (railedShadowCtx) {
      railedShadowCtx.save();
      railedShadowCtx.setTransform(1, 0, 0, 1, 0, 0);
      railedShadowCtx.clearRect(0, 0, TILE_SIZE, TILE_SIZE);
      railedShadowCtx.globalCompositeOperation = 'source-over';
      drawCanvasRotatedAtOrigin(railedShadowCtx, railingSprite, railingRot, TILE_SIZE);
      railedShadowCtx.globalCompositeOperation = 'source-in';
      railedShadowCtx.fillStyle = isLavaSurfaceKey(baseFloorKey)
        ? 'rgba(20, 6, 4, 0.56)'
        : 'rgba(2, 12, 28, 0.48)';
      railedShadowCtx.fillRect(0, 0, TILE_SIZE, TILE_SIZE);
      railedShadowCtx.restore();
      sCtx.drawImage(railedShadowCanvas, 0, 4);
    }
    // Draw the real wooden bridge / stone stair planks & railings intact on top.
    drawCanvasRotatedAtOrigin(sCtx, railingSprite, railingRot, TILE_SIZE);
  } else if (isTerraceRimOverlay) {
    if (baseFloorCanvasOverride) {
      sCtx.drawImage(baseFloorCanvasOverride, 0, 0, TILE_SIZE, TILE_SIZE);
    } else {
      drawAnyFloorSpriteTile2D(sCtx, baseFloorKey, 0, 0, baseFloorRot, TILE_SIZE, floorTheme);
    }
    drawCanvasRotatedAtOrigin(sCtx, railingFrame, railingRot, TILE_SIZE);
  } else {
    drawCanvasRotatedAtOrigin(sCtx, railingSprite, railingRot, TILE_SIZE);
    sCtx.globalCompositeOperation = isTransparentFloorOverlayKey(baseFloorKey)
      ? 'source-atop'
      : 'source-in';
    if (baseFloorCanvasOverride) {
      sCtx.drawImage(baseFloorCanvasOverride, 0, 0, TILE_SIZE, TILE_SIZE);
    } else {
      drawAnyFloorSpriteTile2D(sCtx, baseFloorKey, 0, 0, baseFloorRot, TILE_SIZE, floorTheme);
    }
    sCtx.globalCompositeOperation = 'source-over';
    drawCanvasRotatedAtOrigin(sCtx, railingFrame, railingRot, TILE_SIZE);
  }
  sCtx.restore();

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(
    railedScratchCanvas,
    0,
    0,
    TILE_SIZE,
    TILE_SIZE,
    Math.round(pxX),
    Math.round(pyY),
    size,
    size
  );
  ctx.restore();
  return true;
}

export function getRailedFloorDataUrl(
  baseFloorKey: AnyFloorTileKey | null | undefined,
  baseFloorRot: number,
  railingKey: OrthoTileKey,
  railingRot = 0,
  floorTheme: WallThemeId = 'stone',
  baseFloorCanvasOverride?: HTMLCanvasElement | null,
  overrideCacheTag?: string
): string | null {
  if (!baseFloorKey) return getOrthoTileDataUrl(railingKey, floorTheme);
  if (typeof document === 'undefined') return null;
  const ver = getCombinedFloorTilesetVersion();
  if (ver <= 0) return null;
  if (cachedRailedUrlVersion !== ver) {
    railedDataUrlCache.clear();
    cachedRailedUrlVersion = ver;
  }

  const bRot = ((Math.trunc(baseFloorRot) % 4) + 4) % 4;
  const rRot = ((Math.trunc(railingRot) % 4) + 4) % 4;
  const cacheKey = `${floorTheme}|${baseFloorKey}|${bRot}|${railingKey}|${rRot}|${overrideCacheTag ?? ''}`;
  const existing = railedDataUrlCache.get(cacheKey);
  if (existing) return existing;

  const isDirectOverlay = railingKey.startsWith('pathPaving_');
  const railingSprite = getOrthoTileSprite(railingKey, floorTheme);
  const railingFrame = getOrthoTileRailingFrame(railingKey, floorTheme);
  if (!railingSprite || (!isDirectOverlay && !railingFrame)) return null;

  if (!railedExportCanvas) {
    railedExportCanvas = document.createElement('canvas');
    railedExportCanvas.width = TILE_SIZE;
    railedExportCanvas.height = TILE_SIZE;
    railedExportCtx = railedExportCanvas.getContext('2d');
  }
  if (!railedExportCtx) return null;

  railedExportCtx.clearRect(0, 0, TILE_SIZE, TILE_SIZE);
  drawRailedFloorComposite2D(
    railedExportCtx,
    baseFloorKey,
    bRot,
    railingKey,
    rRot,
    0,
    0,
    TILE_SIZE,
    floorTheme,
    baseFloorCanvasOverride
  );
  try {
    const url = railedExportCanvas.toDataURL('image/png');
    railedDataUrlCache.set(cacheKey, url);
    return url;
  } catch {
    return null;
  }
}

let edgeStairExportCanvas: HTMLCanvasElement | null = null;
let edgeStairExportCtx: CanvasRenderingContext2D | null = null;
let cachedEdgeStairUrlVersion = -1;
const edgeStairDataUrlCache = new Map<string, string>();

/**
 * Draws a real cropped stair-tread ramp strictly from `pathBridge_8` (stone) or
 * `pathWoodStairs_0` / `pathWoodStairs_1` (wood) centered on top of each closed terrain-border
 * edge bit in `stairMask` (`1=N, 2=E, 4=S, 8=W`).
 *
 * For `edgeTerrace`, the South crossing ramp extends deeper (`24px` at `48px` tile size) so the
 * steps visibly climb the full raised brick drop-wall.
 */
export function drawEdgeStairsOverlay2D(
  ctx: CanvasRenderingContext2D,
  stairMask: number,
  edgeFamily: OrthoAutotileFamily | null,
  pxX: number,
  pyY: number,
  size = TILE_SIZE,
  floorTheme: WallThemeId = 'stone'
): boolean {
  const mask = stairMask & 15;
  if (mask === 0 || !edgeFamily) return false;

  const isWood = edgeFamily === 'edgeDirt';
  const isTerrace = edgeFamily === 'edgeTerrace';
  const vertSrc = isWood
    ? (getOrthoTileSprite('pathWoodStairs_0', floorTheme) ??
      getOrthoTileSprite('pathBridge_8', floorTheme))
    : getOrthoTileSprite('pathBridge_8', floorTheme);
  const horizSrc = isWood
    ? (getOrthoTileSprite('pathWoodStairs_1', floorTheme) ?? vertSrc)
    : vertSrc;
  if (!vertSrc && !horizSrc) return false;

  const drawVerticalRamp = (x: number, y: number, w: number, h: number) => {
    const src = vertSrc ?? horizSrc!;
    // Crop strictly from the inner walkway treads between the side railings
    const sx = 9;
    const sy = 2;
    const sw = TILE_SIZE - 18;
    const sh = TILE_SIZE - 4;
    const rx = Math.round(x);
    const ry = Math.round(y);
    const rw = Math.round(w);
    const rh = Math.round(h);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    // Crisp south drop shadow only (never darken under the stair treads like a hollow grate)
    ctx.fillStyle = 'rgba(4, 7, 15, 0.34)';
    ctx.fillRect(rx + 1, ry + rh, rw - 2, 2);
    // Solid sunlit stair riser backing so treads look carved and opaque
    ctx.fillStyle = isWood ? '#78492a' : '#64748b';
    ctx.fillRect(rx, ry, rw, rh);
    ctx.drawImage(src, sx, sy, sw, sh, rx, ry, rw, rh);
    // Crisp side stringer lips + subtle stone/wood contrast outline
    ctx.strokeStyle = isWood ? 'rgba(69, 34, 15, 0.92)' : 'rgba(15, 23, 42, 0.78)';
    ctx.lineWidth = Math.max(1, Math.round(size / 36));
    ctx.strokeRect(rx + 0.5, ry + 0.5, rw - 1, rh - 1);
    ctx.fillStyle = isWood ? 'rgba(253, 230, 138, 0.28)' : 'rgba(241, 245, 249, 0.28)';
    ctx.fillRect(rx + 1, ry + 1, Math.max(1, rw - 2), Math.max(1, Math.round(size / 24)));
    ctx.restore();
  };

  const drawHorizontalRamp = (x: number, y: number, w: number, h: number) => {
    const rx = Math.round(x);
    const ry = Math.round(y);
    const rw = Math.round(w);
    const rh = Math.round(h);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = 'rgba(4, 7, 15, 0.34)';
    ctx.fillRect(rx, ry + rh, rw, 2);
    ctx.fillStyle = isWood ? '#78492a' : '#64748b';
    ctx.fillRect(rx, ry, rw, rh);
    if (isWood && horizSrc) {
      // Real horizontal wood stairs already have vertical step treads across X
      ctx.drawImage(horizSrc, 2, 9, TILE_SIZE - 4, TILE_SIZE - 18, rx, ry, rw, rh);
    } else if (vertSrc) {
      // Rotate real stone stair treads 90° so risers run cleanly perpendicular to E/W crossing
      const cx = x + w / 2;
      const cy = y + h / 2;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(Math.PI / 2);
      ctx.drawImage(vertSrc, 9, 2, TILE_SIZE - 18, TILE_SIZE - 4, -h / 2, -w / 2, h, w);
      ctx.restore();
    }
    ctx.strokeStyle = isWood ? 'rgba(69, 34, 15, 0.92)' : 'rgba(15, 23, 42, 0.78)';
    ctx.lineWidth = Math.max(1, Math.round(size / 36));
    ctx.strokeRect(rx + 0.5, ry + 0.5, rw - 1, rh - 1);
    ctx.fillStyle = isWood ? 'rgba(253, 230, 138, 0.28)' : 'rgba(241, 245, 249, 0.28)';
    ctx.fillRect(rx + 1, ry + 1, Math.max(1, Math.round(size / 24)), Math.max(1, rh - 2));
    ctx.restore();
  };

  const span = Math.round(size * 0.56);
  const offset = Math.round((size - span) / 2);
  const depthStd = Math.round(size * 0.34);
  const depthTerraceS = Math.round(size * 0.5);

  if (mask & ORTHO_DIR_N) {
    drawVerticalRamp(pxX + offset, pyY, span, depthStd);
  }
  if (mask & ORTHO_DIR_S) {
    const depth = isTerrace ? depthTerraceS : depthStd;
    drawVerticalRamp(pxX + offset, pyY + size - depth, span, depth);
  }
  if (mask & ORTHO_DIR_W) {
    drawHorizontalRamp(pxX, pyY + offset, depthStd, span);
  }
  if (mask & ORTHO_DIR_E) {
    drawHorizontalRamp(pxX + size - depthStd, pyY + offset, depthStd, span);
  }

  return true;
}

export function getEdgeStairsOverlayDataUrl(
  stairMask: number,
  edgeFamily: OrthoAutotileFamily | null,
  floorTheme: WallThemeId = 'stone'
): string | null {
  const mask = stairMask & 15;
  if (mask === 0 || !edgeFamily || typeof document === 'undefined') return null;
  const ver = getCombinedFloorTilesetVersion();
  if (ver <= 0) return null;
  if (cachedEdgeStairUrlVersion !== ver) {
    edgeStairDataUrlCache.clear();
    cachedEdgeStairUrlVersion = ver;
  }

  const cacheKey = `${floorTheme}|${edgeFamily}|${mask}`;
  const existing = edgeStairDataUrlCache.get(cacheKey);
  if (existing) return existing;

  if (!edgeStairExportCanvas) {
    edgeStairExportCanvas = document.createElement('canvas');
    edgeStairExportCanvas.width = TILE_SIZE;
    edgeStairExportCanvas.height = TILE_SIZE;
    edgeStairExportCtx = edgeStairExportCanvas.getContext('2d');
  }
  if (!edgeStairExportCtx) return null;

  edgeStairExportCtx.clearRect(0, 0, TILE_SIZE, TILE_SIZE);
  const ok = drawEdgeStairsOverlay2D(
    edgeStairExportCtx,
    mask,
    edgeFamily,
    0,
    0,
    TILE_SIZE,
    floorTheme
  );
  if (!ok) return null;
  try {
    const url = edgeStairExportCanvas.toDataURL('image/png');
    edgeStairDataUrlCache.set(cacheKey, url);
    return url;
  } catch {
    return null;
  }
}

let swatchCanvas: HTMLCanvasElement | null = null;
let swatchCtx: CanvasRenderingContext2D | null = null;
let cachedSwatchVersion = -1;
const biomeFloorSwatchCache = new Map<WallThemeId, string>();

/**
 * Generates a split pixel-art preview swatch showing both the remapped natural ground
 * (`grass_0`) and stone/cobble (`cobble_0`) for a biome floor selector button.
 */
export function getBiomeFloorSwatchDataUrl(floorTheme: WallThemeId): string | null {
  if (typeof document === 'undefined') return null;
  const ver = getCombinedFloorTilesetVersion();
  if (ver <= 0) return null;
  if (cachedSwatchVersion !== ver) {
    biomeFloorSwatchCache.clear();
    cachedSwatchVersion = ver;
  }
  const cached = biomeFloorSwatchCache.get(floorTheme);
  if (cached) return cached;

  const grassSprite = getFloorTileSprite('grass_0', floorTheme);
  const cobbleSprite =
    getFloorTileSprite('cobble_0', floorTheme) ?? getOrthoTileSprite('pathCobble_0', floorTheme);
  if (!grassSprite || !cobbleSprite) return null;

  if (!swatchCanvas) {
    swatchCanvas = document.createElement('canvas');
    swatchCanvas.width = TILE_SIZE;
    swatchCanvas.height = TILE_SIZE;
    swatchCtx = swatchCanvas.getContext('2d');
  }
  if (!swatchCtx) return null;

  swatchCtx.clearRect(0, 0, TILE_SIZE, TILE_SIZE);
  swatchCtx.imageSmoothingEnabled = false;
  swatchCtx.drawImage(grassSprite, 0, 0, TILE_SIZE, TILE_SIZE);
  swatchCtx.save();
  swatchCtx.beginPath();
  swatchCtx.moveTo(TILE_SIZE, 0);
  swatchCtx.lineTo(TILE_SIZE, TILE_SIZE);
  swatchCtx.lineTo(0, TILE_SIZE);
  swatchCtx.closePath();
  swatchCtx.clip();
  swatchCtx.drawImage(cobbleSprite, 0, 0, TILE_SIZE, TILE_SIZE);
  swatchCtx.restore();

  swatchCtx.strokeStyle = 'rgba(15, 23, 42, 0.72)';
  swatchCtx.lineWidth = 2;
  swatchCtx.beginPath();
  swatchCtx.moveTo(TILE_SIZE, 0);
  swatchCtx.lineTo(0, TILE_SIZE);
  swatchCtx.stroke();

  try {
    const url = swatchCanvas.toDataURL('image/png');
    biomeFloorSwatchCache.set(floorTheme, url);
    return url;
  } catch {
    return null;
  }
}

let cachedFusedVersion = -1;
const fusedTransitionSpriteCache = new Map<string, HTMLCanvasElement>();
let fusedBaseScratch: HTMLCanvasElement | null = null;
let fusedBaseCtx: CanvasRenderingContext2D | null = null;
let fusedTransScratch: HTMLCanvasElement | null = null;
let fusedTransCtx: CanvasRenderingContext2D | null = null;

interface CanonicalSpriteProfile {
  /** 0 = surface (road/liquid), 1 = grass or 1px grass-rim outline, 2 = transparent bg */
  grassMask: Uint8Array;
  edgeN: Uint8Array;
  edgeE: Uint8Array;
  edgeS: Uint8Array;
  edgeW: Uint8Array;
  /** Bitmask 1=N,2=E,4=S,8=W when >= 25% of that border edge is grass */
  edgeHasGrassBits: number;
}

const canonicalProfileCache = new Map<string, CanonicalSpriteProfile>();
const seamNeighborPixelsCache = new Map<string, Uint8ClampedArray>();
let canonicalScratch: HTMLCanvasElement | null = null;
let canonicalCtx: CanvasRenderingContext2D | null = null;

function ensureFusedCachesCurrent(): void {
  const ver = getCombinedFloorTilesetVersion();
  if (cachedFusedVersion !== ver) {
    fusedTransitionSpriteCache.clear();
    seamlessTerrainCanvasCache.clear();
    seamlessTerrainDataUrlCache.clear();
    canonicalProfileCache.clear();
    seamNeighborPixelsCache.clear();
    cachedFusedVersion = ver;
  }
}

function isGrassBorderPixel(r: number, g: number, b: number): boolean {
  return g > r + 4 && g > b + 8 && r < 155;
}

function getCanonicalSpriteProfile(
  key: string | null | undefined,
  rot = 0
): CanonicalSpriteProfile | null {
  if (typeof document === 'undefined' || !key || !isAnyFloorTileKey(key)) return null;
  ensureFusedCachesCurrent();
  const rTurns = ((Math.trunc(rot) % 4) + 4) % 4;
  const cacheKey = `${key}|${rTurns}`;
  const cached = canonicalProfileCache.get(cacheKey);
  if (cached) return cached;

  if (!canonicalScratch) {
    canonicalScratch = document.createElement('canvas');
    canonicalScratch.width = TILE_SIZE;
    canonicalScratch.height = TILE_SIZE;
    canonicalCtx = canonicalScratch.getContext('2d', { willReadFrequently: true });
  }
  if (!canonicalCtx) return null;

  canonicalCtx.clearRect(0, 0, TILE_SIZE, TILE_SIZE);
  const ok = drawAnyFloorSpriteTile2D(canonicalCtx, key, 0, 0, rTurns, TILE_SIZE, 'stone');
  if (!ok) return null;

  const d = canonicalCtx.getImageData(0, 0, TILE_SIZE, TILE_SIZE).data;
  const rawGrass = new Uint8Array(TILE_SIZE * TILE_SIZE);
  const isTransparentTile = isTransparentFloorOverlayKey(key);

  for (let p = 0; p < TILE_SIZE * TILE_SIZE; p += 1) {
    const idx = p * 4;
    if (d[idx + 3] < 24) {
      rawGrass[p] = 2;
      continue;
    }
    if (isGrassBorderPixel(d[idx], d[idx + 1], d[idx + 2])) {
      rawGrass[p] = 1;
    }
  }

  // Dilate grass 1px onto adjacent olive/shadow rim pixels so transitions never clip grass outlines
  const grassMask = new Uint8Array(rawGrass);
  for (let y = 0; y < TILE_SIZE; y += 1) {
    for (let x = 0; x < TILE_SIZE; x += 1) {
      const p = y * TILE_SIZE + x;
      if (rawGrass[p] !== 0) continue;
      const idx = p * 4;
      const r = d[idx];
      const g = d[idx + 1];
      const b = d[idx + 2];
      // Only treat touching dark/olive transition pixels (not bright blue water or paving center) as rim
      const looksLikeGrassRim = g >= r - 2 && g >= b + 2 && r < 145;
      if (!looksLikeGrassRim && !isTransparentTile) continue;
      const adjGrass =
        (x > 0 && rawGrass[p - 1] !== 0) ||
        (x < TILE_SIZE - 1 && rawGrass[p + 1] !== 0) ||
        (y > 0 && rawGrass[p - TILE_SIZE] !== 0) ||
        (y < TILE_SIZE - 1 && rawGrass[p + TILE_SIZE] !== 0);
      if (adjGrass) {
        grassMask[p] = 1;
      }
    }
  }

  const edgeN = new Uint8Array(TILE_SIZE);
  const edgeE = new Uint8Array(TILE_SIZE);
  const edgeS = new Uint8Array(TILE_SIZE);
  const edgeW = new Uint8Array(TILE_SIZE);
  let countN = 0;
  let countE = 0;
  let countS = 0;
  let countW = 0;

  for (let i = 0; i < TILE_SIZE; i += 1) {
    const nVal = grassMask[i] !== 0 || grassMask[TILE_SIZE + i] !== 0 ? 1 : 0;
    const sVal =
      grassMask[(TILE_SIZE - 1) * TILE_SIZE + i] !== 0 ||
      grassMask[(TILE_SIZE - 2) * TILE_SIZE + i] !== 0
        ? 1
        : 0;
    const wVal = grassMask[i * TILE_SIZE] !== 0 || grassMask[i * TILE_SIZE + 1] !== 0 ? 1 : 0;
    const eVal =
      grassMask[i * TILE_SIZE + (TILE_SIZE - 1)] !== 0 ||
      grassMask[i * TILE_SIZE + (TILE_SIZE - 2)] !== 0
        ? 1
        : 0;
    edgeN[i] = nVal;
    edgeS[i] = sVal;
    edgeW[i] = wVal;
    edgeE[i] = eVal;
    countN += nVal;
    countE += eVal;
    countS += sVal;
    countW += wVal;
  }

  const threshold = Math.round(TILE_SIZE * 0.2);
  const edgeHasGrassBits =
    (countN >= threshold ? 1 : 0) |
    (countE >= threshold ? 2 : 0) |
    (countS >= threshold ? 4 : 0) |
    (countW >= threshold ? 8 : 0);

  const profile: CanonicalSpriteProfile = {
    grassMask,
    edgeN,
    edgeE,
    edgeS,
    edgeW,
    edgeHasGrassBits,
  };
  canonicalProfileCache.set(cacheKey, profile);
  return profile;
}

function inDirectionalDockHalf(x: number, y: number, rot: number, size: number): boolean {
  const t = Math.round(size * 0.28);
  const turns = ((Math.trunc(rot) % 4) + 4) % 4;
  if (turns === 0) return y < t;
  if (turns === 1) return x >= size - t;
  if (turns === 2) return y >= size - t;
  return x < t;
}

function getOrBuildFusedTransitionCanvas(
  baseKey: AnyFloorTileKey,
  baseRot: number,
  transKey: AnyFloorTileKey,
  transRot: number,
  floorTheme: WallThemeId
): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const ver = getCombinedFloorTilesetVersion();
  if (ver <= 0) return null;
  ensureFusedCachesCurrent();

  const bRot = ((Math.trunc(baseRot) % 4) + 4) % 4;
  const tRot = ((Math.trunc(transRot) % 4) + 4) % 4;
  const cacheKey = `${floorTheme}|${baseKey}|${bRot}|${transKey}|${tRot}`;
  const cached = fusedTransitionSpriteCache.get(cacheKey);
  if (cached) return cached;

  if (!fusedBaseScratch) {
    fusedBaseScratch = document.createElement('canvas');
    fusedBaseScratch.width = TILE_SIZE;
    fusedBaseScratch.height = TILE_SIZE;
    fusedBaseCtx = fusedBaseScratch.getContext('2d', { willReadFrequently: true });
  }
  if (!fusedTransScratch) {
    fusedTransScratch = document.createElement('canvas');
    fusedTransScratch.width = TILE_SIZE;
    fusedTransScratch.height = TILE_SIZE;
    fusedTransCtx = fusedTransScratch.getContext('2d', { willReadFrequently: true });
  }
  if (!fusedBaseCtx || !fusedTransCtx) return null;

  fusedBaseCtx.clearRect(0, 0, TILE_SIZE, TILE_SIZE);
  const drewBase = drawAnyFloorSpriteTile2D(
    fusedBaseCtx,
    baseKey,
    0,
    0,
    bRot,
    TILE_SIZE,
    floorTheme
  );
  if (!drewBase) return null;

  fusedTransCtx.clearRect(0, 0, TILE_SIZE, TILE_SIZE);
  const useOverlay = isTransitionTileKey(transKey) && isNonDestructiveOverlayTransition(transKey);
  const drewTrans = useOverlay
    ? drawTransitionOverlaySprite2D(
        fusedTransCtx,
        transKey,
        0,
        0,
        tRot,
        TILE_SIZE,
        floorTheme
      ) || drawAnyFloorSpriteTile2D(fusedTransCtx, transKey, 0, 0, tRot, TILE_SIZE, floorTheme)
    : drawAnyFloorSpriteTile2D(
        fusedTransCtx,
        transKey,
        0,
        0,
        tRot,
        TILE_SIZE,
        floorTheme
      );
  if (!drewTrans) return null;

  const out = document.createElement('canvas');
  out.width = TILE_SIZE;
  out.height = TILE_SIZE;
  const outCtx = out.getContext('2d');
  if (!outCtx) return null;
  outCtx.imageSmoothingEnabled = false;
  outCtx.drawImage(fusedBaseScratch, 0, 0);

  if (isSelfContainedCorridorTransition(transKey)) {
    outCtx.drawImage(fusedTransScratch, 0, 0);
    fusedTransitionSpriteCache.set(cacheKey, out);
    return out;
  }

  // Mask seam/interior transition strictly inside the base path's canonical non-grass corridor silhouette
  const baseImg = fusedBaseCtx.getImageData(0, 0, TILE_SIZE, TILE_SIZE);
  const transImg = fusedTransCtx.getImageData(0, 0, TILE_SIZE, TILE_SIZE);
  const bd = baseImg.data;
  const td = transImg.data;
  const isDockBank = isDirectionalBankTransition(transKey);
  const isWideLiquid = baseKey.startsWith('pathFill_') || baseKey.includes('_w_');
  const canonical = getCanonicalSpriteProfile(baseKey, bRot);
  const isSurfaceMask = new Uint8Array(TILE_SIZE * TILE_SIZE);

  for (let y = 0; y < TILE_SIZE; y += 1) {
    for (let x = 0; x < TILE_SIZE; x += 1) {
      const p = y * TILE_SIZE + x;
      const idx = p * 4;
      const a = bd[idx + 3];
      if (a < 24) continue;
      if (isDockBank && isWideLiquid && inDirectionalDockHalf(x, y, tRot, TILE_SIZE)) {
        isSurfaceMask[p] = 1;
        continue;
      }
      if (canonical ? canonical.grassMask[p] === 0 : !isGrassBorderPixel(bd[idx], bd[idx + 1], bd[idx + 2])) {
        isSurfaceMask[p] = 1;
      }
    }
  }

  for (let y = 0; y < TILE_SIZE; y += 1) {
    for (let x = 0; x < TILE_SIZE; x += 1) {
      const p = y * TILE_SIZE + x;
      const idx = p * 4;
      if (isSurfaceMask[p] === 0) {
        td[idx + 3] = 0;
        continue;
      }
      const touchesGrass =
        (x > 0 && isSurfaceMask[p - 1] === 0) ||
        (x < TILE_SIZE - 1 && isSurfaceMask[p + 1] === 0) ||
        (y > 0 && isSurfaceMask[p - TILE_SIZE] === 0) ||
        (y < TILE_SIZE - 1 && isSurfaceMask[p + TILE_SIZE] === 0);
      if (touchesGrass && !(isDockBank && isWideLiquid && inDirectionalDockHalf(x, y, tRot, TILE_SIZE))) {
        td[idx + 3] = Math.round(td[idx + 3] * 0.42);
      }
    }
  }

  fusedTransCtx.putImageData(transImg, 0, 0);
  outCtx.drawImage(fusedTransScratch, 0, 0);
  fusedTransitionSpriteCache.set(cacheKey, out);
  return out;
}

/**
 * Composites an organic transition sprite cleanly inside the base floor tile's real road/water
 * silhouette so 1-tile corridors, L-corners, T-junctions, and wide plazas never bulge into grass.
 */
function drawFusedTransitionOverBaseFloor2D(
  ctx: CanvasRenderingContext2D,
  baseKey: AnyFloorTileKey,
  baseRot: number,
  transKey: AnyFloorTileKey,
  transRot: number,
  pxX: number,
  pyY: number,
  size = TILE_SIZE,
  floorTheme: WallThemeId = 'stone'
): boolean {
  const fused = getOrBuildFusedTransitionCanvas(baseKey, baseRot, transKey, transRot, floorTheme);
  if (fused) {
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(fused, Math.round(pxX), Math.round(pyY), size, size);
    ctx.restore();
    return true;
  }
  const drewBase = drawAnyFloorSpriteTile2D(ctx, baseKey, pxX, pyY, baseRot, size, floorTheme);
  const drewTrans = drawAnyFloorSpriteTile2D(ctx, transKey, pxX, pyY, transRot, size, floorTheme);
  return drewBase || drewTrans;
}

export type LogicalTerrainSurface = 'grass' | 'dirt' | 'cobble' | 'paving' | 'water' | 'lava';

const seamlessTerrainCanvasCache = new Map<string, HTMLCanvasElement>();
const seamlessTerrainDataUrlCache = new Map<string, string>();
let seamlessBaseScratch: HTMLCanvasElement | null = null;
let seamlessBaseCtx: CanvasRenderingContext2D | null = null;

export function getLogicalTerrainSurface(
  floorTiles: readonly (readonly (string | null)[])[] | undefined,
  platformOverlays: readonly (readonly (string | null)[])[] | undefined,
  tiles: readonly (readonly TileType[])[],
  voidMask: readonly (readonly boolean[])[] | undefined,
  x: number,
  y: number
): LogicalTerrainSurface | null {
  if (y < 0 || y >= tiles.length || x < 0 || x >= (tiles[0]?.length ?? 0)) return null;
  if (voidMask?.[y]?.[x]) return null;
  if (tiles[y]?.[x] === TileType.WALL) return null;
  const ov = platformOverlays?.[y]?.[x] ?? null;
  // Bridges/stairs sit above floors; ignore `pathEdge_*` terrain borders so neighboring floors blend seamlessly
  if (ov && (isBridgeFloorKey(ov) || isAnyStairsFloorKey(ov))) return null;

  const key = floorTiles?.[y]?.[x] ?? null;
  if (!key) return 'grass';
  if (
    key === 'pathFill_0' ||
    key === 'pathFill_1' ||
    key === 'pathFill_2' ||
    key === 'pathFill_3' ||
    key.startsWith('grass_') ||
    key === 'transDirtPebbles'
  ) {
    return 'grass';
  }
  if (
    key.startsWith('pathWater_') ||
    key === 'pathFill_9' ||
    key === 'pathFill_10' ||
    key.startsWith('water_') ||
    key.startsWith('transWater')
  ) {
    return 'water';
  }
  if (
    key.startsWith('pathLava_') ||
    key === 'pathFill_12' ||
    key === 'pathFill_13' ||
    key.startsWith('lava_') ||
    key.startsWith('transLava')
  ) {
    return 'lava';
  }
  if (
    key.startsWith('pathPaving_') ||
    key === 'pathFill_8' ||
    key === 'pathFill_11' ||
    key === 'transMossCracks' ||
    key === 'transPavingCornerMoss' ||
    key === 'transPavingGrassEdge'
  ) {
    return 'paving';
  }
  if (
    key.startsWith('pathCobble_') ||
    key === 'pathFill_6' ||
    key === 'pathFill_7' ||
    key.startsWith('cobble_') ||
    key === 'transCobbleGrassEdge' ||
    key === 'transCobbleMossWeather'
  ) {
    return 'cobble';
  }
  if (
    key.startsWith('pathDirt_') ||
    key === 'pathFill_4' ||
    key === 'pathFill_5' ||
    key.startsWith('pathBlend_') ||
    key.startsWith('dirt_') ||
    key.startsWith('transGrassDirt') ||
    key === 'transDirtGrass_island' ||
    key === 'transLeavesPebbles' ||
    key === 'transShallowPuddle'
  ) {
    return 'dirt';
  }
  return null;
}

function rotateSingleOrthoDirCW(dirBit: number, rotation = 0): number {
  const turns = ((Math.trunc(rotation) % 4) + 4) % 4;
  let out = dirBit & 15;
  for (let i = 0; i < turns; i += 1) {
    if (out === ORTHO_DIR_N) out = ORTHO_DIR_E;
    else if (out === ORTHO_DIR_E) out = ORTHO_DIR_S;
    else if (out === ORTHO_DIR_S) out = ORTHO_DIR_W;
    else if (out === ORTHO_DIR_W) out = ORTHO_DIR_N;
  }
  return out;
}

/**
 * Side-aware surface lookup that respects `pathBlend_0` orientation:
 * at `rot=0`, `pathBlend_0` has dirt on West and cobble on East (rotated CW by `floorRotations`).
 */
function getLogicalTerrainSurfaceFacingSide(
  floorTiles: readonly (readonly (string | null)[])[] | undefined,
  floorRotations: readonly (readonly number[])[] | undefined,
  platformOverlays: readonly (readonly (string | null)[])[] | undefined,
  tiles: readonly (readonly TileType[])[],
  voidMask: readonly (readonly boolean[])[] | undefined,
  x: number,
  y: number,
  facingSideBit: number
): LogicalTerrainSurface | null {
  const baseSurf = getLogicalTerrainSurface(floorTiles, platformOverlays, tiles, voidMask, x, y);
  if (!baseSurf) return null;
  const key = floorTiles?.[y]?.[x] ?? null;
  if (key === 'pathBlend_0' && facingSideBit !== 0) {
    const rot = ((Math.trunc(floorRotations?.[y]?.[x] ?? 0) % 4) + 4) % 4;
    const dirtSide = rotateSingleOrthoDirCW(ORTHO_DIR_W, rot);
    const cobbleSide = rotateSingleOrthoDirCW(ORTHO_DIR_E, rot);
    if (facingSideBit === cobbleSide) return 'cobble';
    if (facingSideBit === dirtSide) return 'dirt';
  }
  return baseSurf;
}

function getSolidFillKeyForSurface(surface: LogicalTerrainSurface): OrthoTileKey {
  switch (surface) {
    case 'paving':
      return 'pathFill_8';
    case 'cobble':
      return 'pathFill_6';
    case 'dirt':
      return 'pathFill_4';
    case 'water':
      return 'pathFill_9';
    case 'lava':
      return 'pathFill_12';
    default:
      return 'pathFill_1';
  }
}

function isDryRoadSurface(surface: LogicalTerrainSurface | null): surface is 'dirt' | 'cobble' | 'paving' {
  return surface === 'dirt' || surface === 'cobble' || surface === 'paving';
}

function isSolidFillSpriteKey(key: string): boolean {
  return key.startsWith('pathFill_');
}

function smoothFeather(edge0: number, edge1: number, v: number): number {
  const t = Math.max(0, Math.min(1, (v - edge0) / Math.max(0.0001, edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function seamWave(coord: number, seed: number, amp = 2.6): number {
  return (
    Math.sin(coord * 0.45 + seed * 1.3) * (amp * 0.58) +
    Math.cos(coord * 0.92 - seed * 0.7) * (amp * 0.42)
  );
}

interface SeamNeighborSpec {
  surf: LogicalTerrainSurface;
  theme: WallThemeId;
  pixels: Uint8ClampedArray;
  isBank: boolean;
}

function resolveSeamNeighborPixels(
  surf: LogicalTerrainSurface,
  theme: WallThemeId,
  isBank: boolean
): SeamNeighborSpec | null {
  const cacheKey = `${surf}|${theme}`;
  let pixels = seamNeighborPixelsCache.get(cacheKey);
  if (!pixels) {
    const sprite = getOrthoTileSprite(getSolidFillKeyForSurface(surf), theme);
    if (!sprite) return null;
    const sCtx = sprite.getContext('2d', { willReadFrequently: true });
    if (!sCtx) return null;
    pixels = sCtx.getImageData(0, 0, TILE_SIZE, TILE_SIZE).data;
    seamNeighborPixelsCache.set(cacheKey, pixels);
  }
  return {
    surf,
    theme,
    pixels,
    isBank,
  };
}

export interface SeamlessTerrainCellParams {
  floorTiles: readonly (readonly (string | null)[])[] | undefined;
  floorRotations?: readonly (readonly number[])[] | undefined;
  floorThemes?: readonly (readonly (WallThemeId | null)[])[] | undefined;
  mapFloorTheme?: WallThemeId | null | undefined;
  wallTheme?: WallThemeId | undefined;
  platformOverlays?: readonly (readonly (string | null)[])[] | undefined;
  edgeStairs?: readonly (readonly (number | null)[])[] | undefined;
  tiles: readonly (readonly TileType[])[];
  voidMask?: readonly (readonly boolean[])[] | undefined;
  x: number;
  y: number;
  floorTheme: WallThemeId;
  organicPick?: OrganicTransitionPick | null;
}

function resolveNeighborTheme(params: SeamlessTerrainCellParams, nx: number, ny: number): WallThemeId {
  return resolveEffectiveFloorTheme({
    cellFloorTheme: params.floorThemes?.[ny]?.[nx] ?? null,
    mapFloorTheme: params.mapFloorTheme ?? null,
    wallTheme: params.wallTheme ?? 'stone',
  });
}

export function getSeamlessTerrainCacheKey(params: SeamlessTerrainCellParams): string | null {
  const { floorTiles, floorRotations, platformOverlays, edgeStairs, tiles, voidMask, x, y, floorTheme, organicPick } = params;
  const baseKey = floorTiles?.[y]?.[x] ?? null;
  if (!baseKey) return null;
  const baseRot = ((Math.trunc(floorRotations?.[y]?.[x] ?? 0) % 4) + 4) % 4;
  const selfSurf = getLogicalTerrainSurface(floorTiles, platformOverlays, tiles, voidMask, x, y);
  const pickTag = organicPick ? `${organicPick.key}:${organicPick.rotation}` : '-';
  if (!selfSurf) return `${floorTheme}|${baseKey}|${baseRot}|${pickTag}|none`;
  const ignoreRailed = selfSurf === 'water' || selfSurf === 'lava';

  const cardinalTag = (nx: number, ny: number, dirBit: number, oppEdgeBit: number): string => {
    if (
      floorTiles &&
      isSeparatedByTerrainEdge(floorTiles, floorRotations, platformOverlays, x, y, nx, ny, dirBit, edgeStairs, {
        ignoreRailedPlatforms: ignoreRailed,
      })
    ) {
      return '-';
    }
    const nSurf = getLogicalTerrainSurfaceFacingSide(
      floorTiles,
      floorRotations,
      platformOverlays,
      tiles,
      voidMask,
      nx,
      ny,
      oppEdgeBit
    );
    if (!nSurf) return '-';
    const nTheme = resolveNeighborTheme(params, nx, ny);
    const nKey = floorTiles?.[ny]?.[nx] ?? null;
    const nRot = floorRotations?.[ny]?.[nx] ?? 0;
    const nProfile = nKey ? getCanonicalSpriteProfile(nKey, nRot) : null;
    const nEdgeHasGrass = Boolean(nProfile && (nProfile.edgeHasGrassBits & oppEdgeBit) !== 0);

    if (nSurf === selfSurf && nTheme === floorTheme) {
      if (isDryRoadSurface(selfSurf) && nEdgeHasGrass && isSolidFillSpriteKey(baseKey)) {
        return `g:${nTheme}`;
      }
      return '-';
    }
    if (selfSurf === 'water' || selfSurf === 'lava') {
      if (isDryRoadSurface(nSurf)) return `${nSurf}:${nTheme}`;
      if (nSurf === selfSurf && nTheme !== floorTheme) return `${nSurf}:${nTheme}`;
      return '-';
    }
    if (isDryRoadSurface(selfSurf)) {
      if (isDryRoadSurface(nSurf)) {
        return `${nSurf}:${nTheme}${nEdgeHasGrass ? ':G' : ''}`;
      }
      if (nSurf === 'grass') {
        if (isSolidFillSpriteKey(baseKey)) return `grass:${nTheme}`;
        if (nTheme !== floorTheme) return `biomegrass:${nTheme}`;
      }
      if ((nSurf === 'water' || nSurf === 'lava') && (isSolidFillSpriteKey(baseKey) || nEdgeHasGrass)) {
        return nTheme !== floorTheme || isSolidFillSpriteKey(baseKey) ? `grass:${nTheme}` : '-';
      }
      return '-';
    }
    if (selfSurf === 'grass' && nTheme !== floorTheme) {
      return `grass:${nTheme}`;
    }
    return '-';
  };

  const cN = cardinalTag(x, y - 1, ORTHO_DIR_N, 4);
  const cE = cardinalTag(x + 1, y, ORTHO_DIR_E, 8);
  const cS = cardinalTag(x, y + 1, ORTHO_DIR_S, 1);
  const cW = cardinalTag(x - 1, y, ORTHO_DIR_W, 2);

  const cornerTag = (nx: number, ny: number, adjA: LogicalTerrainSurface | null, adjB: LogicalTerrainSurface | null): string => {
    if (!isDryRoadSurface(selfSurf) || !adjA || !adjB) return '-';
    if (
      floorTiles &&
      isSeparatedByTerrainEdge(floorTiles, floorRotations, platformOverlays, x, y, nx, ny, 0, edgeStairs, {
        ignoreRailedPlatforms: ignoreRailed,
      })
    ) {
      return '-';
    }
    const dSurf = getLogicalTerrainSurface(floorTiles, platformOverlays, tiles, voidMask, nx, ny);
    if (!isDryRoadSurface(dSurf) || (dSurf === selfSurf && resolveNeighborTheme(params, nx, ny) === floorTheme)) return '-';
    const dTheme = resolveNeighborTheme(params, nx, ny);
    return `${dSurf}:${dTheme}`;
  };

  const cardinalSurfIfPassable = (nx: number, ny: number, dirBit: number): LogicalTerrainSurface | null => {
    if (
      floorTiles &&
      isSeparatedByTerrainEdge(floorTiles, floorRotations, platformOverlays, x, y, nx, ny, dirBit, edgeStairs, {
        ignoreRailedPlatforms: ignoreRailed,
      })
    ) {
      return null;
    }
    return getLogicalTerrainSurfaceFacingSide(
      floorTiles,
      floorRotations,
      platformOverlays,
      tiles,
      voidMask,
      nx,
      ny,
      dirBit === ORTHO_DIR_N ? ORTHO_DIR_S : dirBit === ORTHO_DIR_E ? ORTHO_DIR_W : dirBit === ORTHO_DIR_S ? ORTHO_DIR_N : dirBit === ORTHO_DIR_W ? ORTHO_DIR_E : 0
    );
  };

  const nSurfRaw = cardinalSurfIfPassable(x, y - 1, ORTHO_DIR_N);
  const eSurfRaw = cardinalSurfIfPassable(x + 1, y, ORTHO_DIR_E);
  const sSurfRaw = cardinalSurfIfPassable(x, y + 1, ORTHO_DIR_S);
  const wSurfRaw = cardinalSurfIfPassable(x - 1, y, ORTHO_DIR_W);

  const dNE = cornerTag(x + 1, y - 1, nSurfRaw, eSurfRaw);
  const dSE = cornerTag(x + 1, y + 1, sSurfRaw, eSurfRaw);
  const dSW = cornerTag(x - 1, y + 1, sSurfRaw, wSurfRaw);
  const dNW = cornerTag(x - 1, y - 1, nSurfRaw, wSurfRaw);

  const parity =
    cN === '-' && cE === '-' && cS === '-' && cW === '-' && dNE === '-' && dSE === '-' && dSW === '-' && dNW === '-'
      ? 0
      : ((x * 7 + y * 13) & 3);
  const grassBackdropTag =
    isAnyFloorTileKey(baseKey) && isTransparentFloorOverlayKey(baseKey) ? `|gb:${pickOrthoGrassKey(x, y)}` : '';

  return `${floorTheme}|${baseKey}|${baseRot}|${pickTag}|${cN},${cE},${cS},${cW}|${dNE},${dSE},${dSW},${dNW}|${parity}${grassBackdropTag}`;
}

interface EdgeSeamConfig {
  roadSpec: SeamNeighborSpec | null;
  grassSpec: SeamNeighborSpec | null;
  nEdgeMask: Uint8Array | null;
  isBank: boolean;
}

/**
 * Builds or retrieves a cached 48×48 tile canvas with universal multi-neighbor seam blending
 * across all terrain types (`grass`, `dirt`, `cobble`, `paving`, `water`, `lava`) and biomes,
 * preserving green grass margins on 1-tile corridors while respecting `pathEdge_*` curbs
 * (opened only via `edgeStairs`) and closed platform railings.
 */
export function getSeamlessTerrainCanvas(params: SeamlessTerrainCellParams): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const ver = getCombinedFloorTilesetVersion();
  if (ver <= 0) return null;
  ensureFusedCachesCurrent();

  const { floorTiles, floorRotations, platformOverlays, edgeStairs, tiles, voidMask, x, y, floorTheme, organicPick } = params;
  const baseKey = floorTiles?.[y]?.[x] ?? null;
  if (!baseKey || !isAnyFloorTileKey(baseKey)) return null;
  const baseRot = ((Math.trunc(floorRotations?.[y]?.[x] ?? 0) % 4) + 4) % 4;

  const cacheKey = getSeamlessTerrainCacheKey(params);
  if (!cacheKey) return null;
  const cached = seamlessTerrainCanvasCache.get(cacheKey);
  if (cached) return cached;

  if (!seamlessBaseScratch) {
    seamlessBaseScratch = document.createElement('canvas');
    seamlessBaseScratch.width = TILE_SIZE;
    seamlessBaseScratch.height = TILE_SIZE;
    seamlessBaseCtx = seamlessBaseScratch.getContext('2d', { willReadFrequently: true });
  }
  if (!seamlessBaseCtx) return null;

  seamlessBaseCtx.clearRect(0, 0, TILE_SIZE, TILE_SIZE);
  // Pre-fill harmonized ortho meadow grass underneath transparent paving overlays
  // so paving corners participate cleanly in cross-biome grass blending.
  if (isTransparentFloorOverlayKey(baseKey) && !isBridgeFloorKey(baseKey)) {
    drawOrthoTileSprite2D(seamlessBaseCtx, pickOrthoGrassKey(x, y), 0, 0, 0, TILE_SIZE, floorTheme);
  }

  let drew = false;
  if (organicPick) {
    const fused = getOrBuildFusedTransitionCanvas(
      baseKey,
      baseRot,
      organicPick.key,
      organicPick.rotation,
      floorTheme
    );
    if (fused) {
      seamlessBaseCtx.drawImage(fused, 0, 0);
      drew = true;
    }
  }
  if (!drew) {
    drew = drawAnyFloorSpriteTile2D(seamlessBaseCtx, baseKey, 0, 0, baseRot, TILE_SIZE, floorTheme);
  }
  if (!drew) return null;

  const selfSurf = getLogicalTerrainSurface(floorTiles, platformOverlays, tiles, voidMask, x, y);
  if (!selfSurf) {
    const plain = document.createElement('canvas');
    plain.width = TILE_SIZE;
    plain.height = TILE_SIZE;
    plain.getContext('2d')?.drawImage(seamlessBaseScratch, 0, 0);
    seamlessTerrainCanvasCache.set(cacheKey, plain);
    return plain;
  }

  const selfProfile = getCanonicalSpriteProfile(baseKey, baseRot);
  const selfIsSolidFill = isSolidFillSpriteKey(baseKey);
  const ignoreRailed = selfSurf === 'water' || selfSurf === 'lava';

  const buildEdgeConfig = (
    nx: number,
    ny: number,
    dirBit: number,
    oppEdge: 'edgeN' | 'edgeE' | 'edgeS' | 'edgeW',
    oppEdgeBit: number
  ): EdgeSeamConfig | null => {
    if (
      floorTiles &&
      isSeparatedByTerrainEdge(floorTiles, floorRotations, platformOverlays, x, y, nx, ny, dirBit, edgeStairs, {
        ignoreRailedPlatforms: ignoreRailed,
      })
    ) {
      return null;
    }
    const nSurf = getLogicalTerrainSurfaceFacingSide(
      floorTiles,
      floorRotations,
      platformOverlays,
      tiles,
      voidMask,
      nx,
      ny,
      oppEdgeBit
    );
    if (!nSurf) return null;
    const nTheme = resolveNeighborTheme(params, nx, ny);
    const nKey = floorTiles?.[ny]?.[nx] ?? null;
    const nRot = floorRotations?.[ny]?.[nx] ?? 0;
    const nProfile = nKey ? getCanonicalSpriteProfile(nKey, nRot) : null;
    const nEdgeHasGrass = Boolean(nProfile && (nProfile.edgeHasGrassBits & oppEdgeBit) !== 0);
    const nEdgeMask = nProfile ? nProfile[oppEdge] : null;
    const grassSpec =
      nTheme !== floorTheme || nEdgeHasGrass || nSurf === 'grass'
        ? resolveSeamNeighborPixels('grass', nTheme, false)
        : null;

    if (nSurf === selfSurf && nTheme === floorTheme) {
      if (isDryRoadSurface(selfSurf) && selfIsSolidFill && nEdgeHasGrass && grassSpec) {
        return { roadSpec: null, grassSpec, nEdgeMask, isBank: false };
      }
      return null;
    }

    if (selfSurf === 'water' || selfSurf === 'lava') {
      if (isDryRoadSurface(nSurf)) {
        return {
          roadSpec: resolveSeamNeighborPixels(nSurf, nTheme, true),
          grassSpec,
          nEdgeMask,
          isBank: true,
        };
      }
      if (nSurf === selfSurf && nTheme !== floorTheme) {
        return {
          roadSpec: resolveSeamNeighborPixels(nSurf, nTheme, false),
          grassSpec,
          nEdgeMask,
          isBank: false,
        };
      }
      return null;
    }

    if (isDryRoadSurface(selfSurf)) {
      if (isDryRoadSurface(nSurf)) {
        return {
          roadSpec: resolveSeamNeighborPixels(nSurf, nTheme, false),
          grassSpec,
          nEdgeMask,
          isBank: false,
        };
      }
      if (nSurf === 'grass' && (selfIsSolidFill || nTheme !== floorTheme)) {
        return {
          roadSpec: null,
          grassSpec: grassSpec ?? resolveSeamNeighborPixels('grass', nTheme, false),
          nEdgeMask,
          isBank: false,
        };
      }
      if ((nSurf === 'water' || nSurf === 'lava') && (selfIsSolidFill || nEdgeHasGrass || nTheme !== floorTheme)) {
        return {
          roadSpec: null,
          grassSpec: grassSpec ?? resolveSeamNeighborPixels('grass', nTheme, false),
          nEdgeMask,
          isBank: false,
        };
      }
      return null;
    }

    if (selfSurf === 'grass' && nTheme !== floorTheme) {
      return {
        roadSpec: null,
        grassSpec: grassSpec ?? resolveSeamNeighborPixels('grass', nTheme, false),
        nEdgeMask,
        isBank: false,
      };
    }
    return null;
  };

  let cfgN = buildEdgeConfig(x, y - 1, ORTHO_DIR_N, 'edgeS', 4);
  let cfgE = buildEdgeConfig(x + 1, y, ORTHO_DIR_E, 'edgeW', 8);
  let cfgS = buildEdgeConfig(x, y + 1, ORTHO_DIR_S, 'edgeN', 1);
  let cfgW = buildEdgeConfig(x - 1, y, ORTHO_DIR_W, 'edgeE', 2);

  // If a dedicated single-side seam or bank transition was already composited cleanly,
  // avoid double-blending that covered road side when themes match while keeping grass seams active.
  const clearRoadSide = (cfg: EdgeSeamConfig | null): EdgeSeamConfig | null => {
    if (!cfg) return null;
    if (!cfg.grassSpec) return null;
    return { ...cfg, roadSpec: null, isBank: false };
  };

  const activeRoadCount =
    (cfgN?.roadSpec ? 1 : 0) +
    (cfgE?.roadSpec ? 1 : 0) +
    (cfgS?.roadSpec ? 1 : 0) +
    (cfgW?.roadSpec ? 1 : 0);
  if (organicPick && isDirectionalBankTransition(organicPick.key)) {
    const bankRot = organicPick.rotation & 3;
    if (bankRot === 0 && cfgN?.roadSpec && cfgN.roadSpec.theme === floorTheme) cfgN = clearRoadSide(cfgN);
    if (bankRot === 1 && cfgE?.roadSpec && cfgE.roadSpec.theme === floorTheme) cfgE = clearRoadSide(cfgE);
    if (bankRot === 2 && cfgS?.roadSpec && cfgS.roadSpec.theme === floorTheme) cfgS = clearRoadSide(cfgS);
    if (bankRot === 3 && cfgW?.roadSpec && cfgW.roadSpec.theme === floorTheme) cfgW = clearRoadSide(cfgW);
  } else if (
    organicPick &&
    activeRoadCount === 1 &&
    (organicPick.key === 'transCobblePaving' ||
      organicPick.key === 'transPavingDirt' ||
      organicPick.key === 'transCobbleDirt')
  ) {
    if (cfgN?.roadSpec && cfgN.roadSpec.theme === floorTheme) cfgN = clearRoadSide(cfgN);
    if (cfgE?.roadSpec && cfgE.roadSpec.theme === floorTheme) cfgE = clearRoadSide(cfgE);
    if (cfgS?.roadSpec && cfgS.roadSpec.theme === floorTheme) cfgS = clearRoadSide(cfgS);
    if (cfgW?.roadSpec && cfgW.roadSpec.theme === floorTheme) cfgW = clearRoadSide(cfgW);
  }

  const cardinalSurfIfPassable = (nx: number, ny: number, dirBit: number): LogicalTerrainSurface | null => {
    if (
      floorTiles &&
      isSeparatedByTerrainEdge(floorTiles, floorRotations, platformOverlays, x, y, nx, ny, dirBit, edgeStairs, {
        ignoreRailedPlatforms: ignoreRailed,
      })
    ) {
      return null;
    }
    return getLogicalTerrainSurfaceFacingSide(
      floorTiles,
      floorRotations,
      platformOverlays,
      tiles,
      voidMask,
      nx,
      ny,
      dirBit === ORTHO_DIR_N ? ORTHO_DIR_S : dirBit === ORTHO_DIR_E ? ORTHO_DIR_W : dirBit === ORTHO_DIR_S ? ORTHO_DIR_N : dirBit === ORTHO_DIR_W ? ORTHO_DIR_E : 0
    );
  };

  const nSurfRaw = cardinalSurfIfPassable(x, y - 1, ORTHO_DIR_N);
  const eSurfRaw = cardinalSurfIfPassable(x + 1, y, ORTHO_DIR_E);
  const sSurfRaw = cardinalSurfIfPassable(x, y + 1, ORTHO_DIR_S);
  const wSurfRaw = cardinalSurfIfPassable(x - 1, y, ORTHO_DIR_W);

  const pickCornerSpec = (
    nx: number,
    ny: number,
    adjA: LogicalTerrainSurface | null,
    adjB: LogicalTerrainSurface | null
  ): SeamNeighborSpec | null => {
    if (!isDryRoadSurface(selfSurf) || !adjA || !adjB) return null;
    if (
      floorTiles &&
      isSeparatedByTerrainEdge(floorTiles, floorRotations, platformOverlays, x, y, nx, ny, 0, edgeStairs, {
        ignoreRailedPlatforms: ignoreRailed,
      })
    ) {
      return null;
    }
    const dSurf = getLogicalTerrainSurface(floorTiles, platformOverlays, tiles, voidMask, nx, ny);
    if (!isDryRoadSurface(dSurf)) return null;
    const dTheme = resolveNeighborTheme(params, nx, ny);
    if (dSurf === selfSurf && dTheme === floorTheme) return null;
    return resolveSeamNeighborPixels(dSurf, dTheme, false);
  };

  const cNE = pickCornerSpec(x + 1, y - 1, nSurfRaw, eSurfRaw);
  const cSE = pickCornerSpec(x + 1, y + 1, sSurfRaw, eSurfRaw);
  const cSW = pickCornerSpec(x - 1, y + 1, sSurfRaw, wSurfRaw);
  const cNW = pickCornerSpec(x - 1, y - 1, nSurfRaw, wSurfRaw);

  const out = document.createElement('canvas');
  out.width = TILE_SIZE;
  out.height = TILE_SIZE;
  const outCtx = out.getContext('2d');
  if (!outCtx) return null;

  if (!cfgN && !cfgE && !cfgS && !cfgW && !cNE && !cSE && !cSW && !cNW) {
    outCtx.imageSmoothingEnabled = false;
    outCtx.drawImage(seamlessBaseScratch, 0, 0);
    seamlessTerrainCanvasCache.set(cacheKey, out);
    return out;
  }

  const baseImg = seamlessBaseCtx.getImageData(0, 0, TILE_SIZE, TILE_SIZE);
  const bd = baseImg.data;
  const seedN = (x * 19 + y * 31) & 15;
  const seedE = (x * 29 + y * 17) & 15;
  const seedS = (x * 13 + y * 37) & 15;
  const seedW = (x * 23 + y * 11) & 15;

  const evalEdgeBlend = (
    dist: number,
    parallelCoord: number,
    pxCoord: number,
    pyCoord: number,
    seed: number,
    isBank: boolean,
    isGrassOnRoad = false,
    bankScale = 1
  ): { w: number; rim: number } => {
    if (isBank) {
      const limit = (5.5 + seamWave(parallelCoord, seed, 1.3)) * bankScale;
      if (limit <= 0.8) return { w: 0, rim: 1 };
      const w = 1 - smoothFeather(limit - 1.1, limit + 1.1, dist);
      const rim = dist >= limit - 1.1 && dist <= limit + 1.6 ? 0.82 : 1;
      return { w, rim };
    }
    const reach = isGrassOnRoad ? 5.5 + seamWave(parallelCoord, seed, 1.5) : 4.5 + seamWave(parallelCoord, seed, 1.4);
    if (dist >= reach) return { w: 0, rim: 1 };
    const t = 1 - dist / reach;
    const dither = (((pxCoord * 3 + pyCoord * 5 + seed) & 3) + 0.5) / 4;
    if (isGrassOnRoad) {
      const w = t > 0.65 ? 0.84 : t > 0.28 && dither < t * 1.15 ? 0.72 : 0;
      return { w, rim: 1 };
    }
    // Crisp pixel-interlocking dither between road types instead of blurry alpha wash
    const w = t > 0.68 ? 0.86 : t > 0.26 && dither < t * 1.2 ? 0.78 : 0;
    return { w, rim: 1 };
  };

  for (let py = 0; py < TILE_SIZE; py += 1) {
    for (let px = 0; px < TILE_SIZE; px += 1) {
      const p = py * TILE_SIZE + px;
      const idx = p * 4;
      const baseA = bd[idx + 3];
      if (baseA < 24) continue;

      const isGrassPixel = selfProfile ? selfProfile.grassMask[p] !== 0 : false;
      let r = bd[idx];
      let g = bd[idx + 1];
      let b = bd[idx + 2];
      let rimMul = 1;

      const mixWith = (spec: SeamNeighborSpec, weight: number, rim: number) => {
        if (weight <= 0.002) {
          rimMul = Math.min(rimMul, rim);
          return;
        }
        const np = spec.pixels;
        const nr = np[idx];
        const ng = np[idx + 1];
        const nb = np[idx + 2];
        const w = Math.max(0, Math.min(1, weight));
        r = r * (1 - w) + nr * w;
        g = g * (1 - w) + ng * w;
        b = b * (1 - w) + nb * w;
        rimMul = Math.min(rimMul, rim);
      };

      const applySide = (
        cfg: EdgeSeamConfig | null,
        dist: number,
        parallelCoord: number,
        seed: number,
        selfBorderGrass: Uint8Array | null
      ) => {
        if (!cfg) return;
        const nColGrass = cfg.nEdgeMask ? cfg.nEdgeMask[parallelCoord] === 1 : false;

        if (isGrassPixel) {
          // Preserve green grass margin identity: only blend across different biome themes
          if (cfg.grassSpec && cfg.grassSpec.theme !== floorTheme) {
            const res = evalEdgeBlend(dist, parallelCoord, px, py, seed, false, false);
            mixWith(cfg.grassSpec, res.w, 1);
          }
          return;
        }

        if (cfg.isBank) {
          // Taper shoreline smoothly where water meets neighboring grass margins so corners never step flat
          if (selfBorderGrass && selfBorderGrass[parallelCoord] === 1) return;
          let nearGrass = 0;
          if (selfBorderGrass) {
            for (let off = 1; off <= 4; off++) {
              if (
                (parallelCoord - off >= 0 && selfBorderGrass[parallelCoord - off] === 1) ||
                (parallelCoord + off < TILE_SIZE && selfBorderGrass[parallelCoord + off] === 1)
              ) {
                nearGrass = Math.max(nearGrass, (5 - off) / 4);
                break;
              }
            }
          }
          const bankScale = 1 - nearGrass * 0.65;
          if (cfg.roadSpec) {
            const res = evalEdgeBlend(dist, parallelCoord, px, py, seed, true, false, bankScale);
            mixWith(cfg.roadSpec, res.w, res.rim);
          }
          return;
        }

        if (nColGrass) {
          if (cfg.grassSpec && (selfIsSolidFill || cfg.grassSpec.theme !== floorTheme)) {
            const res = evalEdgeBlend(dist, parallelCoord, px, py, seed, false, true);
            mixWith(cfg.grassSpec, res.w, 1);
          }
          return;
        }

        if (cfg.roadSpec) {
          const res = evalEdgeBlend(dist, parallelCoord, px, py, seed, false, false);
          mixWith(cfg.roadSpec, res.w, res.rim);
        } else if (cfg.grassSpec && (selfIsSolidFill || cfg.grassSpec.theme !== floorTheme)) {
          const res = evalEdgeBlend(dist, parallelCoord, px, py, seed, false, true);
          mixWith(cfg.grassSpec, res.w, 1);
        }
      };

      applySide(cfgN, py, px, seedN, selfProfile?.edgeN ?? null);
      applySide(cfgS, TILE_SIZE - 1 - py, px, seedS, selfProfile?.edgeS ?? null);
      applySide(cfgW, px, py, seedW, selfProfile?.edgeW ?? null);
      applySide(cfgE, TILE_SIZE - 1 - px, py, seedE, selfProfile?.edgeE ?? null);

      if (!isGrassPixel && isDryRoadSurface(selfSurf)) {
        const cornerDither = (((px * 3 + py * 5) & 3) + 0.5) / 4;
        if (cNW) {
          const d = Math.hypot(px, py);
          const ct = 1 - d / 5.5;
          if (ct > 0.25 && (ct > 0.65 || cornerDither < ct * 1.15)) mixWith(cNW, 0.78, 1);
        }
        if (cNE) {
          const d = Math.hypot(TILE_SIZE - 1 - px, py);
          const ct = 1 - d / 5.5;
          if (ct > 0.25 && (ct > 0.65 || cornerDither < ct * 1.15)) mixWith(cNE, 0.78, 1);
        }
        if (cSW) {
          const d = Math.hypot(px, TILE_SIZE - 1 - py);
          const ct = 1 - d / 5.5;
          if (ct > 0.25 && (ct > 0.65 || cornerDither < ct * 1.15)) mixWith(cSW, 0.78, 1);
        }
        if (cSE) {
          const d = Math.hypot(TILE_SIZE - 1 - px, TILE_SIZE - 1 - py);
          const ct = 1 - d / 5.5;
          if (ct > 0.25 && (ct > 0.65 || cornerDither < ct * 1.15)) mixWith(cSE, 0.78, 1);
        }
      }

      bd[idx] = Math.max(0, Math.min(255, Math.round(r * rimMul)));
      bd[idx + 1] = Math.max(0, Math.min(255, Math.round(g * rimMul)));
      bd[idx + 2] = Math.max(0, Math.min(255, Math.round(b * rimMul)));
    }
  }

  outCtx.putImageData(baseImg, 0, 0);
  seamlessTerrainCanvasCache.set(cacheKey, out);
  return out;
}

export function drawSeamlessTerrainCell2D(
  ctx: CanvasRenderingContext2D,
  params: SeamlessTerrainCellParams & { pxX: number; pyY: number; size?: number }
): boolean {
  const { pxX, pyY, size = TILE_SIZE } = params;
  const sprite = getSeamlessTerrainCanvas(params);
  if (sprite) {
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(sprite, Math.round(pxX), Math.round(pyY), size, size);
    ctx.restore();
    return true;
  }
  const baseKey = params.floorTiles?.[params.y]?.[params.x] ?? null;
  if (!baseKey || !isAnyFloorTileKey(baseKey)) return false;
  const baseRot = params.floorRotations?.[params.y]?.[params.x] ?? 0;
  if (params.organicPick) {
    return drawFusedTransitionOverBaseFloor2D(
      ctx,
      baseKey,
      baseRot,
      params.organicPick.key,
      params.organicPick.rotation,
      pxX,
      pyY,
      size,
      params.floorTheme
    );
  }
  return drawAnyFloorSpriteTile2D(ctx, baseKey, pxX, pyY, baseRot, size, params.floorTheme);
}

export function getSeamlessTerrainDataUrl(params: SeamlessTerrainCellParams): string | null {
  ensureFusedCachesCurrent();
  const cacheKey = getSeamlessTerrainCacheKey(params);
  if (!cacheKey) return null;
  const existing = seamlessTerrainDataUrlCache.get(cacheKey);
  if (existing) return existing;
  const sprite = getSeamlessTerrainCanvas(params);
  if (!sprite) return null;
  try {
    const url = sprite.toDataURL('image/png');
    seamlessTerrainDataUrlCache.set(cacheKey, url);
    return url;
  } catch {
    return null;
  }
}



