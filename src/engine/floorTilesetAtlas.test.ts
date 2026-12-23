import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  FLOOR_TILESET_ASSET_PATH,
  FLOOR_TILESET_REGIONS,
  FLOOR_TILESET_SHEET_HEIGHT,
  FLOOR_TILESET_SHEET_WIDTH,
  FLOOR_TILE_CATEGORIES,
  getFloorTileRegion,
  getFloorTileRegionsByCategory,
  isFloorTileKey,
  mapArenaSurfaceToFloorTileKey,
  pickFloorCobbleKey,
  pickFloorDirtKey,
  pickFloorFortressKey,
  pickFloorGrassKey,
  pickFloorScorchKey,
  pickFloorSlateKey,
  pickFloorWoodKey,
} from './floorTilesetAtlas';

test('floor tileset asset exists in public directory', () => {
  const absPath = path.resolve('public', FLOOR_TILESET_ASSET_PATH);
  assert.equal(fs.existsSync(absPath), true, `Missing asset: ${absPath}`);
});

test('defines 96 unique non-overlapping floor tiles across 8 categories', () => {
  assert.equal(FLOOR_TILE_CATEGORIES.length, 8);
  assert.equal(FLOOR_TILESET_REGIONS.length, 96);

  const seenKeys = new Set<string>();
  for (let i = 0; i < FLOOR_TILESET_REGIONS.length; i++) {
    const r = FLOOR_TILESET_REGIONS[i];
    assert.equal(seenKeys.has(r.key), false, `Duplicate key: ${r.key}`);
    seenKeys.add(r.key);
    assert.equal(isFloorTileKey(r.key), true);
    assert.ok(r.x >= 0 && r.y >= 0 && r.w >= 110 && r.h >= 110);
    assert.ok(r.x + r.w <= FLOOR_TILESET_SHEET_WIDTH, `${r.key} exceeds width`);
    assert.ok(r.y + r.h <= FLOOR_TILESET_SHEET_HEIGHT, `${r.key} exceeds height`);

    for (let j = i + 1; j < FLOOR_TILESET_REGIONS.length; j++) {
      const o = FLOOR_TILESET_REGIONS[j];
      const overlapX = r.x < o.x + o.w && r.x + r.w > o.x;
      const overlapY = r.y < o.y + o.h && r.y + r.h > o.y;
      assert.equal(overlapX && overlapY, false, `${r.key} overlaps ${o.key}`);
    }
  }

  for (const cat of FLOOR_TILE_CATEGORIES) {
    assert.equal(getFloorTileRegionsByCategory(cat.id).length, 12);
  }
  assert.equal(isFloorTileKey('invalid_tile'), false);
  assert.equal(getFloorTileRegion('arrow_3')?.label, 'Flecha este');
});

test('deterministic tile pickers always return valid keys from the atlas', () => {
  for (let i = 0; i < 30; i++) {
    assert.equal(isFloorTileKey(pickFloorGrassKey(i, i * 2)), true);
    assert.equal(isFloorTileKey(pickFloorDirtKey(i, i * 3)), true);
    assert.equal(isFloorTileKey(pickFloorCobbleKey(i, i * 5)), true);
    assert.equal(isFloorTileKey(pickFloorFortressKey(i, i * 7)), true);
    assert.equal(isFloorTileKey(pickFloorSlateKey(i, i * 11)), true);
    assert.equal(isFloorTileKey(pickFloorScorchKey(i, i * 13)), true);
    assert.equal(isFloorTileKey(pickFloorWoodKey(i, i * 17)), true);
    assert.equal(isFloorTileKey(mapArenaSurfaceToFloorTileKey('grass', i, i)), true);
    assert.equal(isFloorTileKey(mapArenaSurfaceToFloorTileKey('cobble', i, i)), true);
    assert.equal(isFloorTileKey(mapArenaSurfaceToFloorTileKey('slate', i, i)), true);
    assert.equal(isFloorTileKey(mapArenaSurfaceToFloorTileKey('limestone', i, i)), true);
    assert.equal(isFloorTileKey(mapArenaSurfaceToFloorTileKey('dirt', i, i)), true);
  }
});
