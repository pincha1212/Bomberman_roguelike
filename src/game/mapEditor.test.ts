import test from 'node:test';
import assert from 'node:assert/strict';
import { TileType } from './types';
import {
  CUSTOM_MAP_STORAGE_KEY, createDefaultCustomMap, isCustomMapPlayable,
  loadSavedCustomMap, normalizeCustomMapData, saveCustomMap, type MapStorage,
} from './mapEditor';

function memoryStorage(): MapStorage {
  const values = new Map<string, string>();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => { values.set(key, value); },
  };
}

test('default editor map has valid dimensions and a clear player escape route', () => {
  const map = createDefaultCustomMap();
  assert.equal(map.width, 30);
  assert.equal(map.height, 26);
  assert.equal(map.tiles[1][1], TileType.EMPTY);
  assert.equal(map.tiles[1][2], TileType.EMPTY);
  assert.equal(map.tiles[2][1], TileType.EMPTY);
  assert.equal(isCustomMapPlayable(map), true);
});

test('invalid grid data, tile types and rotations are rejected', () => {
  const map = createDefaultCustomMap();
  assert.ok(normalizeCustomMapData(map));
  assert.equal(normalizeCustomMapData({ ...map, tiles: [] }), null);
  const invalidTile = createDefaultCustomMap();
  invalidTile.tiles[5][5] = 99 as TileType;
  assert.equal(normalizeCustomMapData(invalidTile), null);
  const invalidRotation = createDefaultCustomMap();
  invalidRotation.rotations[5][5] = 4 as 0 | 1 | 2 | 3;
  assert.equal(normalizeCustomMapData(invalidRotation), null);
});

test('map content and rotation survive storage round-trip', () => {
  const storage = memoryStorage();
  const map = createDefaultCustomMap();
  map.name = 'Fortaleza';
  map.tiles[5][5] = TileType.BLOCK;
  map.rotations[5][5] = 3;
  assert.equal(saveCustomMap(map, storage), true);
  assert.ok(storage.getItem(CUSTOM_MAP_STORAGE_KEY));
  const loaded = loadSavedCustomMap(storage);
  assert.ok(loaded);
  assert.equal(loaded.name, 'Fortaleza');
  assert.equal(loaded.tiles[5][5], TileType.BLOCK);
  assert.equal(loaded.rotations[5][5], 3);
});

test('player spawn corridor cannot be blocked before testing a map', () => {
  const map = createDefaultCustomMap();
  map.tiles[1][2] = TileType.WALL;
  assert.equal(isCustomMapPlayable(map), false);
});
