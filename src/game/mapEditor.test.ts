import test from 'node:test';
import assert from 'node:assert/strict';
import { TileType } from './types';
import {
  CUSTOM_MAP_STORAGE_KEY,
  LEGACY_CUSTOM_MAP_STORAGE_KEY,
  LEGACY_CUSTOM_MAP_V2_STORAGE_KEY,
  MAP_SHAPE_PRESETS,
  applyMapShapePreset,
  createDefaultCustomMap,
  createMapFromGameLevel,
  deleteLevelOverride,
  getGridLineCells,
  getMapSpawnPoints,
  hasVoidCutouts,
  isCustomMapPlayable,
  listSavedLevelOverrideNumbers,
  loadLevelOverride,
  loadSavedCustomMap,
  normalizeCustomMapData,
  resizeCustomMap,
  saveCustomMap,
  saveLevelOverride,
  trimMapToActiveBounds,
  type MapStorage,
} from './mapEditor';

function memoryStorage(initial: Record<string, string> = {}): MapStorage {
  const values = new Map(Object.entries(initial));
  return {
    getItem: (k) => values.get(k) ?? null,
    setItem: (k, v) => {
      values.set(k, v);
    },
    removeItem: (k) => {
      values.delete(k);
    },
  };
}

test('default map dimensions, safe starts, empty rail & floor sprite layers', () => {
  const map = createDefaultCustomMap();
  assert.equal(map.version, 3);
  assert.equal(map.width, 30);
  assert.equal(map.height, 26);
  assert.equal(map.rails.length, 0);
  assert.equal(map.floorTiles.length, 26);
  assert.equal(map.floorTiles[0].length, 30);
  assert.equal(map.floorTiles[5][5], null);
  assert.equal(map.floorRotations[5][5], 0);
  assert.equal(map.tiles[1][1], TileType.EMPTY);
  assert.equal(map.tiles[1][2], TileType.EMPTY);
  assert.equal(map.tiles[2][1], TileType.EMPTY);
  assert.equal(isCustomMapPlayable(map), true);
});

test('accepts square, wide and tall maps between supported dimensions', () => {
  const wide = createDefaultCustomMap(42, 18);
  const tall = createDefaultCustomMap(18, 42);
  const square = createDefaultCustomMap(20, 20);
  assert.equal(normalizeCustomMapData(wide)?.width, 42);
  assert.equal(normalizeCustomMapData(tall)?.height, 42);
  assert.equal(normalizeCustomMapData(square)?.width, 20);
  assert.equal(normalizeCustomMapData({ ...wide, width: 12 }), null);
  assert.equal(normalizeCustomMapData({ ...wide, height: 51 }), null);
});

test('rejects invalid terrain, rotation, floor sprites and track pieces', () => {
  const map = createDefaultCustomMap();
  assert.ok(normalizeCustomMapData(map));
  assert.equal(normalizeCustomMapData({ ...map, tiles: [] }), null);
  const badTile = createDefaultCustomMap();
  badTile.tiles[5][5] = 99 as TileType;
  assert.equal(normalizeCustomMapData(badTile), null);
  const badRotation = createDefaultCustomMap();
  badRotation.rotations[5][5] = 4 as 0 | 1 | 2 | 3;
  assert.equal(normalizeCustomMapData(badRotation), null);
  const badFloor = createDefaultCustomMap();
  badFloor.floorTiles[3][3] = 'bogus_floor_sprite' as never;
  assert.equal(normalizeCustomMapData(badFloor), null);
  const badFloorRot = createDefaultCustomMap();
  badFloorRot.floorRotations[3][3] = 5 as 0 | 1 | 2 | 3;
  assert.equal(normalizeCustomMapData(badFloorRot), null);
  const badRail = createDefaultCustomMap();
  badRail.rails.push({ gx: 5, gy: 5, kind: 'ramp' as never, rotation: 0 });
  assert.equal(normalizeCustomMapData(badRail), null);
  const wallRail = createDefaultCustomMap();
  wallRail.rails.push({ gx: 0, gy: 5, kind: 'straight', rotation: 0 });
  assert.equal(normalizeCustomMapData(wallRail), null);
});

test('terrain, rotation, floor sprites and rails persist together', () => {
  const storage = memoryStorage();
  const map = createDefaultCustomMap();
  map.name = 'Fortaleza';
  map.tiles[5][5] = TileType.BLOCK;
  map.rotations[5][5] = 3;
  map.floorTiles[4][4] = 'arrow_3';
  map.floorRotations[4][4] = 2;
  map.rails.push({ gx: 7, gy: 7, kind: 'curve', rotation: 2 });
  assert.equal(saveCustomMap(map, storage), true);
  assert.ok(storage.getItem(CUSTOM_MAP_STORAGE_KEY));
  const loaded = loadSavedCustomMap(storage);
  assert.ok(loaded);
  assert.equal(loaded.name, 'Fortaleza');
  assert.equal(loaded.tiles[5][5], TileType.BLOCK);
  assert.equal(loaded.rotations[5][5], 3);
  assert.equal(loaded.floorTiles[4][4], 'arrow_3');
  assert.equal(loaded.floorRotations[4][4], 2);
  assert.deepEqual(loaded.rails, [{ gx: 7, gy: 7, kind: 'curve', rotation: 2 }]);
});

test('legacy V1 and V2 maps migrate to V3 without losing terrain or rails', () => {
  const original = createDefaultCustomMap();
  const { rails: _rails, floorTiles: _ft, floorRotations: _fr, targetLevel: _tl, ...v1Fields } = original;
  const storageV1 = memoryStorage({
    [LEGACY_CUSTOM_MAP_STORAGE_KEY]: JSON.stringify({ ...v1Fields, version: 1 }),
  });
  const loadedV1 = loadSavedCustomMap(storageV1);
  assert.ok(loadedV1);
  assert.equal(loadedV1.version, 3);
  assert.deepEqual(loadedV1.rails, []);
  assert.equal(loadedV1.floorTiles[2][2], null);

  const v2Map = {
    ...v1Fields,
    version: 2,
    rails: [{ gx: 7, gy: 7, kind: 'straight', rotation: 1 }],
  };
  const storageV2 = memoryStorage({
    [LEGACY_CUSTOM_MAP_V2_STORAGE_KEY]: JSON.stringify(v2Map),
  });
  const loadedV2 = loadSavedCustomMap(storageV2);
  assert.ok(loadedV2);
  assert.equal(loadedV2.version, 3);
  assert.equal(loadedV2.rails.length, 1);
  assert.equal(loadedV2.floorTiles[2][2], null);
});

test('resizing preserves content, floor sprites, clips rails and clears new spawn routes', () => {
  const map = createDefaultCustomMap();
  map.tiles[8][8] = TileType.BLOCK;
  map.floorTiles[6][6] = 'water_0';
  map.floorRotations[6][6] = 1;
  map.rails.push(
    { gx: 9, gy: 9, kind: 'straight', rotation: 1 },
    { gx: 27, gy: 23, kind: 'boost', rotation: 1 }
  );
  const small = resizeCustomMap(map, 20, 18);
  assert.equal(small.width, 20);
  assert.equal(small.height, 18);
  assert.equal(small.tiles[8][8], TileType.BLOCK);
  assert.equal(small.floorTiles[6][6], 'water_0');
  assert.equal(small.floorRotations[6][6], 1);
  assert.equal(small.rails.length, 1);
  assert.equal(small.rails[0].gx, 9);
  assert.equal(isCustomMapPlayable(small), true);
  const large = resizeCustomMap(small, 36, 32);
  assert.equal(large.width, 36);
  assert.equal(large.height, 32);
  assert.equal(large.tiles[8][8], TileType.BLOCK);
  assert.equal(large.floorTiles[6][6], 'water_0');
  assert.equal(large.tiles[17][19], TileType.EMPTY);
});

test('level overrides save, list, load, reset and createMapFromGameLevel populates real layouts', () => {
  const storage = memoryStorage();
  const lvl1 = createMapFromGameLevel(1);
  assert.equal(lvl1.targetLevel, 1);
  assert.equal(lvl1.name, 'Nivel 1');
  assert.equal(isCustomMapPlayable(lvl1), true);
  // Castle courtyard level 1 pre-populates floor tiles from the 16x16 sheet
  assert.ok(lvl1.floorTiles[1][1] !== null);
  assert.ok(lvl1.floorTiles[12][15] !== null);

  lvl1.floorTiles[3][3] = 'grate_5';
  assert.equal(saveLevelOverride(1, lvl1, storage), true);
  const lvl5 = createMapFromGameLevel(5);
  lvl5.tiles[7][7] = TileType.BLOCK;
  assert.equal(saveLevelOverride(5, lvl5, storage), true);

  assert.deepEqual(listSavedLevelOverrideNumbers(storage), [1, 5]);
  const loaded1 = loadLevelOverride(1, storage);
  assert.ok(loaded1);
  assert.equal(loaded1.floorTiles[3][3], 'grate_5');
  assert.equal(loaded1.targetLevel, 1);

  assert.equal(deleteLevelOverride(1, storage), true);
  assert.equal(loadLevelOverride(1, storage), null);
  assert.deepEqual(listSavedLevelOverrideNumbers(storage), [5]);
});

test('all four player spawn corridors are protected', () => {
  const map = createDefaultCustomMap();
  map.tiles[1][2] = TileType.WALL;
  assert.equal(isCustomMapPlayable(map), false);
  const other = createDefaultCustomMap();
  other.tiles[1][other.width - 2] = TileType.BLOCK;
  assert.equal(isCustomMapPlayable(other), false);
});

test('all 8 shape presets produce playable carved maps with valid interior spawns', () => {
  const base = createDefaultCustomMap(26, 22);
  for (const preset of MAP_SHAPE_PRESETS) {
    const shaped = applyMapShapePreset(base, preset.id);
    assert.equal(hasVoidCutouts(shaped.voidMask), preset.id !== 'rect', `shape ${preset.id}`);
    assert.equal(isCustomMapPlayable(shaped), true, `playable ${preset.id}`);
    const spawns = getMapSpawnPoints(shaped.tiles, shaped.voidMask);
    assert.equal(spawns.length, 4, `4 spawns for ${preset.id}`);
    for (const sp of spawns) {
      assert.equal(shaped.voidMask[sp.y][sp.x], false, `spawn not in void for ${preset.id}`);
      assert.equal(shaped.tiles[sp.y][sp.x], TileType.EMPTY, `spawn open for ${preset.id}`);
    }
    // Every cut-out void cell must stay solid underneath and clear its floor sprite
    for (let y = 0; y < shaped.height; y++) {
      for (let x = 0; x < shaped.width; x++) {
        if (shaped.voidMask[y][x]) {
          assert.equal(shaped.tiles[y][x], TileType.WALL);
          assert.equal(shaped.floorTiles[y][x], null);
        }
      }
    }
  }
});

test('void cutouts persist across save/load/resize and trimMapToActiveBounds crops outer void rows', () => {
  const storage = memoryStorage();
  const map = createDefaultCustomMap(24, 20);
  map.floorTiles[1][1] = 'water_0';
  // Cut away rightmost 4 columns and bottom 3 rows
  for (let y = 0; y < map.height; y++) {
    for (let x = map.width - 4; x < map.width; x++) {
      map.voidMask[y][x] = true;
      map.tiles[y][x] = TileType.WALL;
    }
  }
  for (let y = map.height - 3; y < map.height; y++) {
    for (let x = 0; x < map.width; x++) {
      map.voidMask[y][x] = true;
      map.tiles[y][x] = TileType.WALL;
    }
  }

  assert.equal(saveCustomMap(map, storage), true);
  const loaded = loadSavedCustomMap(storage);
  assert.ok(loaded);
  assert.equal(loaded.voidMask[0][map.width - 1], true);
  assert.equal(loaded.floorTiles[0][map.width - 1], null);

  const trimmed = trimMapToActiveBounds(loaded);
  assert.equal(trimmed.width, 20);
  assert.equal(trimmed.height, 17);
  assert.equal(trimmed.floorTiles[1][1], 'water_0');
  assert.equal(hasVoidCutouts(trimmed.voidMask), false);
});

test('getGridLineCells produces continuous gapless lines for fast drags', () => {
  assert.deepEqual(getGridLineCells(2, 3, 2, 3), [{ x: 2, y: 3 }]);
  const horiz = getGridLineCells(1, 4, 5, 4);
  assert.equal(horiz.length, 5);
  assert.deepEqual(horiz, [
    { x: 1, y: 4 },
    { x: 2, y: 4 },
    { x: 3, y: 4 },
    { x: 4, y: 4 },
    { x: 5, y: 4 },
  ]);
  const diag = getGridLineCells(8, 2, 4, 6);
  assert.equal(diag.length, 5);
  assert.deepEqual(diag[0], { x: 8, y: 2 });
  assert.deepEqual(diag[diag.length - 1], { x: 4, y: 6 });
  for (let i = 1; i < diag.length; i++) {
    assert.ok(Math.abs(diag[i].x - diag[i - 1].x) <= 1);
    assert.ok(Math.abs(diag[i].y - diag[i - 1].y) <= 1);
  }
});

test('custom maps preserve both base floor tiles and orthogonal autotile keys', () => {
  const map = createDefaultCustomMap(16, 16);
  map.floorTiles[2][2] = 'grass_0';
  map.floorTiles[2][3] = 'pathDirt_0';
  map.floorTiles[2][4] = 'pathCobble_3';
  map.floorTiles[3][4] = 'pathWater_5';
  map.floorTiles[4][4] = 'pathRail_2';
  map.floorTiles[5][4] = 'pathBridge_1';
  map.floorRotations[2][4] = 2;

  const store = new Map<string, string>();
  const storage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      store.set(k, v);
    },
  };
  assert.equal(saveCustomMap(map, storage), true);
  const loaded = loadSavedCustomMap(storage);
  assert.ok(loaded);
  assert.equal(loaded.floorTiles[2][2], 'grass_0');
  assert.equal(loaded.floorTiles[2][3], 'pathDirt_0');
  assert.equal(loaded.floorTiles[2][4], 'pathCobble_3');
  assert.equal(loaded.floorRotations[2][4], 2);
  assert.equal(loaded.floorTiles[3][4], 'pathWater_5');
  assert.equal(loaded.floorTiles[4][4], 'pathRail_2');
  assert.equal(loaded.floorTiles[5][4], 'pathBridge_1');
});

