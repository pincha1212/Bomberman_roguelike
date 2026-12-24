import { TILE_SIZE } from '../game/types';
import {
  type FloorTileKey,
  drawFloorSpriteTile2D,
  getFloorTileDataUrl,
  getFloorTileRegion,
  getFloorTilesetVersion,
  isFloorTileKey,
  subscribeFloorTilesetLoaded,
} from './floorTilesetAtlas';
import {
  type OrthoTileKey,
  drawOrthoTileSprite2D,
  getOrthoTileDataUrl,
  getOrthoTileRailingFrame,
  getOrthoTileRegion,
  getOrthoTileSprite,
  getOrthoTilesetVersion,
  isCliffFloorKey,
  isOrthoTileKey,
  isOrthoTransparentOverlay,
  subscribeOrthoTilesetLoaded,
} from './orthogonalAutotileAtlas';

export type AnyFloorTileKey = FloorTileKey | OrthoTileKey;

export function isAnyFloorTileKey(value: unknown): value is AnyFloorTileKey {
  return isFloorTileKey(value) || isOrthoTileKey(value);
}

export function getAnyFloorTileLabel(key: AnyFloorTileKey): string {
  if (isOrthoTileKey(key)) {
    return getOrthoTileRegion(key)?.label ?? key;
  }
  return getFloorTileRegion(key)?.label ?? key;
}

export function getAnyFloorTileDataUrl(key: AnyFloorTileKey): string | null {
  if (isOrthoTileKey(key)) {
    return getOrthoTileDataUrl(key);
  }
  return getFloorTileDataUrl(key);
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
  size = TILE_SIZE
): boolean {
  if (isOrthoTileKey(key)) {
    return drawOrthoTileSprite2D(ctx, key, pxX, pyY, rotation, size);
  }
  return drawFloorSpriteTile2D(ctx, key, pxX, pyY, rotation, size);
}

let railedScratchCanvas: HTMLCanvasElement | null = null;
let railedScratchCtx: CanvasRenderingContext2D | null = null;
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
  size = TILE_SIZE
): boolean {
  if (!baseFloorKey) {
    return drawOrthoTileSprite2D(ctx, railingKey, pxX, pyY, railingRot, size);
  }
  const railingSprite = getOrthoTileSprite(railingKey);
  const railingFrame = getOrthoTileRailingFrame(railingKey);
  if (!railingSprite || !railingFrame || typeof document === 'undefined') {
    const drewFloor = drawAnyFloorSpriteTile2D(ctx, baseFloorKey, pxX, pyY, baseFloorRot, size);
    const drewRail = drawOrthoTileSprite2D(ctx, railingKey, pxX, pyY, railingRot, size);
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
  const isTerraceRimOverlay =
    railingKey === 'pathEdge_4' ||
    railingKey === 'pathEdge_5' ||
    railingKey === 'pathCliff_6' ||
    railingKey === 'pathCliff_7';

  const isWoodStairsOnCliff =
    (baseFloorKey && typeof baseFloorKey === 'string' && baseFloorKey.startsWith('pathWoodStairs_')) &&
    (isCliffFloorKey(railingKey) || railingKey.startsWith('pathCliff_') || railingKey.startsWith('pathEdge_'));

  sCtx.globalCompositeOperation = 'source-over';
  if (isWoodStairsOnCliff) {
    drawOrthoTileSprite2D(sCtx, 'pathCliff_2' as OrthoTileKey, 0, 0, railingRot, TILE_SIZE);
    sCtx.globalCompositeOperation = 'source-over';
    drawOrthoTileSprite2D(sCtx, 'pathEdge_7' as OrthoTileKey, 0, 0, railingRot, TILE_SIZE);
  } else if (isTerraceRimOverlay) {
    drawAnyFloorSpriteTile2D(sCtx, baseFloorKey, 0, 0, baseFloorRot, TILE_SIZE);
    drawCanvasRotatedAtOrigin(sCtx, railingFrame, railingRot, TILE_SIZE);
  } else {
    drawCanvasRotatedAtOrigin(sCtx, railingSprite, railingRot, TILE_SIZE);
    sCtx.globalCompositeOperation = isTransparentFloorOverlayKey(baseFloorKey)
      ? 'source-atop'
      : 'source-in';
    drawAnyFloorSpriteTile2D(sCtx, baseFloorKey, 0, 0, baseFloorRot, TILE_SIZE);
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
  railingRot = 0
): string | null {
  if (!baseFloorKey) return getOrthoTileDataUrl(railingKey);
  if (typeof document === 'undefined') return null;
  const ver = getCombinedFloorTilesetVersion();
  if (ver <= 0) return null;
  if (cachedRailedUrlVersion !== ver) {
    railedDataUrlCache.clear();
    cachedRailedUrlVersion = ver;
  }

  const bRot = ((Math.trunc(baseFloorRot) % 4) + 4) % 4;
  const rRot = ((Math.trunc(railingRot) % 4) + 4) % 4;
  const cacheKey = `${baseFloorKey}|${bRot}|${railingKey}|${rRot}`;
  const existing = railedDataUrlCache.get(cacheKey);
  if (existing) return existing;

  const railingSprite = getOrthoTileSprite(railingKey);
  const railingFrame = getOrthoTileRailingFrame(railingKey);
  if (!railingSprite || !railingFrame) return null;

  if (!railedExportCanvas) {
    railedExportCanvas = document.createElement('canvas');
    railedExportCanvas.width = TILE_SIZE;
    railedExportCanvas.height = TILE_SIZE;
    railedExportCtx = railedExportCanvas.getContext('2d');
  }
  if (!railedExportCtx) return null;

  railedExportCtx.clearRect(0, 0, TILE_SIZE, TILE_SIZE);
  drawRailedFloorComposite2D(railedExportCtx, baseFloorKey, bRot, railingKey, rRot, 0, 0, TILE_SIZE);
  try {
    const url = railedExportCanvas.toDataURL('image/png');
    railedDataUrlCache.set(cacheKey, url);
    return url;
  } catch {
    return null;
  }
}
