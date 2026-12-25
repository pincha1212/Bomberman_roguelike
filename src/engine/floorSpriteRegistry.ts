import { TILE_SIZE, type WallThemeId } from '../game/types';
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
  isHazardousFloorKey,
  isLavaSurfaceKey,
  isOrthoTileKey,
  isOrthoTransparentOverlay,
  isPreservableEdgeKey,
  isWalkableCrossingKey,
  isWaterSurfaceKey,
  subscribeOrthoTilesetLoaded,
} from './orthogonalAutotileAtlas';

export type AnyFloorTileKey = FloorTileKey | OrthoTileKey;

export {
  isHazardousFloorKey,
  isLavaSurfaceKey,
  isWalkableCrossingKey,
  isWaterSurfaceKey,
};

export function isAnyFloorTileKey(value: unknown): value is AnyFloorTileKey {
  return isFloorTileKey(value) || isOrthoTileKey(value);
}

export function getAnyFloorTileLabel(key: AnyFloorTileKey): string {
  if (isOrthoTileKey(key)) {
    return getOrthoTileRegion(key)?.label ?? key;
  }
  return getFloorTileRegion(key)?.label ?? key;
}

export function getAnyFloorTileDataUrl(
  key: AnyFloorTileKey,
  floorTheme: WallThemeId = 'stone'
): string | null {
  if (isOrthoTileKey(key)) {
    return getOrthoTileDataUrl(key, floorTheme);
  }
  return getFloorTileDataUrl(key, floorTheme);
}

export function getCombinedFloorTilesetVersion(): number {
  return getFloorTilesetVersion() + getOrthoTilesetVersion() * 1000;
}

export function subscribeAnyFloorTilesetLoaded(listener: () => void): () => void {
  const unsubFloor = subscribeFloorTilesetLoaded(listener);
  const unsubOrtho = subscribeOrthoTilesetLoaded(listener);
  return () => {
    unsubFloor();
    unsubOrtho();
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
  if (isOrthoTileKey(key)) {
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
  floorTheme: WallThemeId = 'stone'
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
    drawAnyFloorSpriteTile2D(sCtx, baseFloorKey, 0, 0, baseFloorRot, TILE_SIZE, floorTheme);
    drawCanvasRotatedAtOrigin(sCtx, railingFrame, railingRot, TILE_SIZE);
  } else {
    drawCanvasRotatedAtOrigin(sCtx, railingSprite, railingRot, TILE_SIZE);
    sCtx.globalCompositeOperation = isTransparentFloorOverlayKey(baseFloorKey)
      ? 'source-atop'
      : 'source-in';
    drawAnyFloorSpriteTile2D(sCtx, baseFloorKey, 0, 0, baseFloorRot, TILE_SIZE, floorTheme);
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
  floorTheme: WallThemeId = 'stone'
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
  const cacheKey = `${floorTheme}|${baseFloorKey}|${bRot}|${railingKey}|${rRot}`;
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
    floorTheme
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
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    // Grounded outer shadow cheeks so steps read cleanly raised above the border lip
    ctx.fillStyle = 'rgba(2, 6, 23, 0.58)';
    ctx.fillRect(Math.round(x - 1.5), Math.round(y), Math.round(w + 3), Math.round(h + 1));
    ctx.drawImage(src, sx, sy, sw, sh, Math.round(x), Math.round(y), Math.round(w), Math.round(h));
    // Crisp side stringer lips + subtle stone/wood contrast outline
    ctx.strokeStyle = isWood ? 'rgba(69, 34, 15, 0.92)' : 'rgba(15, 23, 42, 0.85)';
    ctx.lineWidth = Math.max(1, Math.round(size / 36));
    ctx.strokeRect(Math.round(x) + 0.5, Math.round(y) + 0.5, Math.round(w) - 1, Math.round(h) - 1);
    ctx.fillStyle = isWood ? 'rgba(253, 230, 138, 0.24)' : 'rgba(241, 245, 249, 0.22)';
    ctx.fillRect(Math.round(x + 1), Math.round(y + 1), Math.max(1, Math.round(w - 2)), Math.max(1, Math.round(size / 24)));
    ctx.restore();
  };

  const drawHorizontalRamp = (x: number, y: number, w: number, h: number) => {
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = 'rgba(2, 6, 23, 0.58)';
    ctx.fillRect(Math.round(x), Math.round(y - 1.5), Math.round(w + 1), Math.round(h + 3));
    if (isWood && horizSrc) {
      // Real horizontal wood stairs already have vertical step treads across X
      ctx.drawImage(horizSrc, 2, 9, TILE_SIZE - 4, TILE_SIZE - 18, Math.round(x), Math.round(y), Math.round(w), Math.round(h));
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
    ctx.strokeStyle = isWood ? 'rgba(69, 34, 15, 0.92)' : 'rgba(15, 23, 42, 0.85)';
    ctx.lineWidth = Math.max(1, Math.round(size / 36));
    ctx.strokeRect(Math.round(x) + 0.5, Math.round(y) + 0.5, Math.round(w) - 1, Math.round(h) - 1);
    ctx.fillStyle = isWood ? 'rgba(253, 230, 138, 0.24)' : 'rgba(241, 245, 249, 0.22)';
    ctx.fillRect(Math.round(x + 1), Math.round(y + 1), Math.max(1, Math.round(size / 24)), Math.max(1, Math.round(h - 2)));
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


