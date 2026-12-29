import assert from 'node:assert/strict';
import test from 'node:test';
import { isRealWallDoorway, resolveRoomDoorOrientation } from './roomDoors';
import { TileType } from './types';

function makeGrid(rows: string[]): TileType[][] {
  return rows.map((row) =>
    row.split('').map((ch) => {
      if (ch === '#') return TileType.WALL;
      if (ch === 'B') return TileType.BLOCK;
      return TileType.EMPTY;
    })
  );
}

test('isRealWallDoorway accepts continuous horizontal wall doorways (closed or open)', () => {
  const roomTiles = makeGrid([
    '.......',
    '.......',
    '##B###.',
    '.......',
    '.......',
  ]);
  assert.equal(isRealWallDoorway(roomTiles, 2, 2), true);
  assert.equal(resolveRoomDoorOrientation(roomTiles, 2, 2), 'horizontal');

  // When blasted open to EMPTY, it remains a valid doorway archway
  roomTiles[2][2] = TileType.EMPTY;
  assert.equal(isRealWallDoorway(roomTiles, 2, 2), true);
  assert.equal(resolveRoomDoorOrientation(roomTiles, 2, 2), 'horizontal');
});

test('isRealWallDoorway accepts continuous vertical wall doorways and L-corners', () => {
  const vertTiles = makeGrid([
    '..#..',
    '..#..',
    '..B..',
    '..#..',
    '.....',
  ]);
  assert.equal(isRealWallDoorway(vertTiles, 2, 2), true);
  assert.equal(resolveRoomDoorOrientation(vertTiles, 2, 2), 'vertical');

  const cornerTiles = makeGrid([
    '.###.',
    '.#.#.',
    '.#B#.',
    '.....',
    '.....',
  ]);
  assert.equal(isRealWallDoorway(cornerTiles, 2, 2), true);
  assert.equal(resolveRoomDoorOrientation(cornerTiles, 2, 2), 'horizontal');
});

test('isRealWallDoorway rejects openings between two isolated 1x1 pillars', () => {
  const checkerboard = makeGrid([
    '.....',
    '.#.#.',
    '.....',
    '.#B#.',
    '.....',
  ]);
  assert.equal(isRealWallDoorway(checkerboard, 2, 3), false);

  const verticalPillars = makeGrid([
    '.....',
    '..#..',
    '..B..',
    '..#..',
    '.....',
  ]);
  assert.equal(isRealWallDoorway(verticalPillars, 2, 2), false);
});

test('isRealWallDoorway respects voidMask cutouts', () => {
  const tiles = makeGrid([
    '.......',
    '.......',
    '##B###.',
    '.......',
    '.......',
  ]);
  const voidMask = tiles.map((row) => row.map(() => false));
  voidMask[1][2] = true;
  assert.equal(isRealWallDoorway(tiles, 2, 2, voidMask), false);
});
