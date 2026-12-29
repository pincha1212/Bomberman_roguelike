import { TileType } from './types';

export type RoomDoorOrientation = 'horizontal' | 'vertical';

function isSolidWall(
  tiles: readonly (readonly TileType[])[],
  gx: number,
  gy: number,
  voidMask?: readonly (readonly boolean[])[]
): boolean {
  if (gy < 0 || gy >= tiles.length) return false;
  const row = tiles[gy];
  if (!row || gx < 0 || gx >= row.length) return false;
  if (voidMask?.[gy]?.[gx]) return false;
  return row[gx] === TileType.WALL;
}

function isWalkablePassageCell(
  tiles: readonly (readonly TileType[])[],
  gx: number,
  gy: number,
  voidMask?: readonly (readonly boolean[])[]
): boolean {
  if (gy < 0 || gy >= tiles.length) return false;
  const row = tiles[gy];
  if (!row || gx < 0 || gx >= row.length) return false;
  if (voidMask?.[gy]?.[gx]) return false;
  return row[gx] !== TileType.WALL;
}

/**
 * Returns true when (gx, gy) sits in a 1-tile opening of an actual wall segment
 * (length >= 2 or L-corner on at least one side), rather than between two isolated 1x1 pillars.
 */
export function isRealWallDoorway(
  tiles: readonly (readonly TileType[])[],
  gx: number,
  gy: number,
  voidMask?: readonly (readonly boolean[])[]
): boolean {
  if (gy <= 0 || gy >= tiles.length - 1) return false;
  const width = tiles[gy]?.length ?? 0;
  if (gx <= 0 || gx >= width - 1) return false;
  if (voidMask?.[gy]?.[gx]) return false;
  if (tiles[gy][gx] === TileType.WALL) return false;

  const wallLR =
    isSolidWall(tiles, gx - 1, gy, voidMask) &&
    isSolidWall(tiles, gx + 1, gy, voidMask);
  const openUD =
    isWalkablePassageCell(tiles, gx, gy - 1, voidMask) &&
    isWalkablePassageCell(tiles, gx, gy + 1, voidMask);

  if (wallLR && openUD) {
    const wallContinuesLR =
      isSolidWall(tiles, gx - 2, gy, voidMask) ||
      isSolidWall(tiles, gx + 2, gy, voidMask) ||
      isSolidWall(tiles, gx - 1, gy - 1, voidMask) ||
      isSolidWall(tiles, gx - 1, gy + 1, voidMask) ||
      isSolidWall(tiles, gx + 1, gy - 1, voidMask) ||
      isSolidWall(tiles, gx + 1, gy + 1, voidMask);
    if (wallContinuesLR) return true;
  }

  const wallUD =
    isSolidWall(tiles, gx, gy - 1, voidMask) &&
    isSolidWall(tiles, gx, gy + 1, voidMask);
  const openLR =
    isWalkablePassageCell(tiles, gx - 1, gy, voidMask) &&
    isWalkablePassageCell(tiles, gx + 1, gy, voidMask);

  if (wallUD && openLR) {
    const wallContinuesUD =
      isSolidWall(tiles, gx, gy - 2, voidMask) ||
      isSolidWall(tiles, gx, gy + 2, voidMask) ||
      isSolidWall(tiles, gx - 1, gy - 1, voidMask) ||
      isSolidWall(tiles, gx + 1, gy - 1, voidMask) ||
      isSolidWall(tiles, gx - 1, gy + 1, voidMask) ||
      isSolidWall(tiles, gx + 1, gy + 1, voidMask);
    if (wallContinuesUD) return true;
  }

  return false;
}

export function resolveRoomDoorOrientation(
  tiles: readonly (readonly TileType[])[],
  gx: number,
  gy: number
): RoomDoorOrientation {
  const wallLR =
    tiles[gy]?.[gx - 1] === TileType.WALL &&
    tiles[gy]?.[gx + 1] === TileType.WALL;
  const wallUD =
    tiles[gy - 1]?.[gx] === TileType.WALL &&
    tiles[gy + 1]?.[gx] === TileType.WALL;
  if (wallLR && !wallUD) return 'horizontal';
  if (wallUD && !wallLR) return 'vertical';
  return wallLR ? 'horizontal' : 'vertical';
}
