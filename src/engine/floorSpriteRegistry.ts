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
  getOrthoTileRegion,
  getOrthoTilesetVersion,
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
