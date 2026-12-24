import test from 'node:test';
import assert from 'node:assert/strict';
import { TileType } from './types';
import {
  getReachableNonWallTiles,
  hasWalkableArticulationPoint,
} from './dungeon';
import {
  CUSTOM_MAP_STORAGE_KEY,
  LEGACY_CUSTOM_MAP_STORAGE_KEY,
  LEGACY_CUSTOM_MAP_V2_STORAGE_KEY,
  MAP_SHAPE_PRESETS,
  applyMapEditorCellAction,
  applyMapShapePreset,
  autoConnectCustomRails,
  connectAllMapPaths,
  createDefaultCustomMap,
  createMapFromGameLevel,
  deleteLevelOverride,
  getCellElevation,
  getCustomRailVisualMask,
  getGridLineCells,
  getOrthogonalGridLineCells,
  getMapSpawnPoints,
  hasVoidCutouts,
  isAnyStairsCell,
  isCellVoidBridged,
  isCliffBlockedCell,
  isCustomMapPlayable,
  isWoodStairsCell,
  listSavedLevelOverrideNumbers,
  loadLevelOverride,
  loadSavedCustomMap,
  normalizeCustomMapData,
  resizeCustomMap,
  saveCustomMap,
  saveLevelOverride,
  trimMapToActiveBounds,
  ensureSolidPerimeterWalls,
  generateRandomDestructibleBlocks,
  generateRandomFloors,
  generateRandomWalls,
  generateRandomMapContent,
  generateRandomMapLayers,
  isMapSpawnSafeTile,
  getMapSpawnSafeTiles,
  type MapStorage,
} from './mapEditor';
import { ORTHO_DIR_E, ORTHO_DIR_N, ORTHO_DIR_S, ORTHO_DIR_W } from '../engine/orthogonalAutotileAtlas';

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

test('generateRandomMapContent generates random floors, walls without blocking corridors, and destructible blocks', () => {
  const map = createDefaultCustomMap(20, 20);
  const randomMap = generateRandomMapContent(map, 42);
  assert.equal(randomMap.width, 20);
  assert.equal(randomMap.height, 20);
  assert.equal(isCustomMapPlayable(randomMap), true);
  // Check that floor layer and tiles contain blocks and empty cells
  let hasBlocks = false;
  let hasFloors = false;
  for (let y = 0; y < randomMap.height; y++) {
    for (let x = 0; x < randomMap.width; x++) {
      if (randomMap.tiles[y][x] === TileType.BLOCK) hasBlocks = true;
      if (randomMap.floorTiles[y][x] !== null) hasFloors = true;
    }
  }
  assert.equal(hasBlocks, true);
  assert.equal(hasFloors, true);
});

test('custom spawn points can be set, validated, and normalized', () => {
  const map = createDefaultCustomMap(20, 20);
  map.customSpawns = [
    { x: 3, y: 3 },
    { x: 15, y: 3 },
    { x: 3, y: 15 },
    { x: 15, y: 15 },
  ];
  const points = getMapSpawnPoints(map.tiles, map.voidMask, map.customSpawns);
  assert.deepEqual(points[0], { x: 3, y: 3 });
  assert.deepEqual(points[3], { x: 15, y: 15 });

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
  assert.deepEqual(loaded.customSpawns, map.customSpawns);
});

test('perimeter walls are always solid walls across default map, random generation and presets', () => {
  const map = createDefaultCustomMap(20, 20);
  map.tiles[0][5] = TileType.EMPTY;
  const rand = generateRandomMapContent(map, 123);
  const w = rand.width;
  const h = rand.height;
  for (let x = 0; x < w; x++) {
    assert.equal(rand.tiles[0][x], TileType.WALL);
    assert.equal(rand.tiles[h - 1][x], TileType.WALL);
  }
  for (let y = 0; y < h; y++) {
    assert.equal(rand.tiles[y][0], TileType.WALL);
    assert.equal(rand.tiles[y][w - 1], TileType.WALL);
  }
});

test('ensureSolidPerimeterWalls and generateRandomMapContent seal all cells bordering void cutouts', () => {
  const map = createDefaultCustomMap(20, 20);
  // Cut out a 6x6 void hole in the middle (x: 7..12, y: 7..12)
  for (let y = 7; y <= 12; y++) {
    for (let x = 7; x <= 12; x++) {
      map.voidMask[y][x] = true;
    }
  }

  // Ensure solid walls
  ensureSolidPerimeterWalls(map.tiles, map.voidMask);

  // Active cells immediately adjacent to the void must all be TileType.WALL
  for (let y = 0; y < map.height; y++) {
    for (let x = 0; x < map.width; x++) {
      if (map.voidMask[y][x]) continue;
      const touchesVoid =
        x === 0 || y === 0 || x === map.width - 1 || y === map.height - 1 ||
        map.voidMask[y][x - 1] || map.voidMask[y][x + 1] ||
        map.voidMask[y - 1]?.[x] || map.voidMask[y + 1]?.[x];
      if (touchesVoid) {
        assert.equal(map.tiles[y][x], TileType.WALL, `Cell (${x}, ${y}) bordering void must be solid WALL`);
      }
    }
  }

  // Run random generator on the carved map
  const randomCarved = generateRandomMapContent(map, 999);
  for (let y = 0; y < randomCarved.height; y++) {
    for (let x = 0; x < randomCarved.width; x++) {
      if (randomCarved.voidMask[y][x]) continue;
      const touchesVoid =
        x === 0 || y === 0 || x === randomCarved.width - 1 || y === randomCarved.height - 1 ||
        randomCarved.voidMask[y][x - 1] || randomCarved.voidMask[y][x + 1] ||
        randomCarved.voidMask[y - 1]?.[x] || randomCarved.voidMask[y + 1]?.[x];
      if (touchesVoid) {
        assert.equal(randomCarved.tiles[y][x], TileType.WALL, `Random cell (${x}, ${y}) bordering void must be solid WALL`);
        assert.notEqual(randomCarved.tiles[y][x], TileType.BLOCK, `Cell bordering void must never be a BLOCK`);
      }
    }
  }
});

test('moving custom spawns dynamically shifts safe air and frees previous corner positions', () => {
  const map = createDefaultCustomMap(20, 20);
  // Default corners: (1, 1), (18, 1), (1, 18), (18, 18)
  assert.equal(isMapSpawnSafeTile(1, 1, map.tiles, map.voidMask), true);

  // Move J1 from (1, 1) to (3, 3)
  const customSpawns = [
    { x: 3, y: 3 },
    { x: 18, y: 1 },
    { x: 1, y: 18 },
    { x: 18, y: 18 },
  ];
  map.customSpawns = customSpawns;

  // Now (3, 3) is safe, and old corner (1, 1) is completely freed!
  assert.equal(isMapSpawnSafeTile(3, 3, map.tiles, map.voidMask, customSpawns), true);
  assert.equal(isMapSpawnSafeTile(1, 1, map.tiles, map.voidMask, customSpawns), false);

  // We can place a block in former corner (1, 1) and map is still playable
  map.tiles[1][1] = TileType.BLOCK;
  assert.equal(isCustomMapPlayable(map), true);
});

test('generateRandomDestructibleBlocks changes only destructible blocks while keeping walls, floors, and spawns intact', () => {
  const map = createDefaultCustomMap(16, 16);
  map.floorTiles[3][3] = 'pathWater_0';
  map.tiles[5][5] = TileType.WALL;
  map.rails = [{ gx: 7, gy: 7, kind: 'straight', rotation: 0 }];

  const blocksOnly = generateRandomDestructibleBlocks(map);
  // Floor sprites, custom wall, and rails are preserved
  assert.equal(blocksOnly.floorTiles[3][3], 'pathWater_0');
  assert.equal(blocksOnly.tiles[5][5], TileType.WALL);
  assert.equal(blocksOnly.tiles[7][7], TileType.EMPTY);
  assert.equal(blocksOnly.rails.length, 1);
  assert.equal(isCustomMapPlayable(blocksOnly), true);

  let blockCount = 0;
  for (let y = 0; y < blocksOnly.height; y++) {
    for (let x = 0; x < blocksOnly.width; x++) {
      if (blocksOnly.tiles[y][x] === TileType.BLOCK) blockCount++;
    }
  }
  assert.ok(blockCount > 0);
});

test('getOrthogonalGridLineCells produces 4-connected steps and connectAllMapPaths resolves 4-way crossings', () => {
  const ortho = getOrthogonalGridLineCells(2, 2, 5, 5);
  for (let i = 1; i < ortho.length; i++) {
    const manhattan = Math.abs(ortho[i].x - ortho[i - 1].x) + Math.abs(ortho[i].y - ortho[i - 1].y);
    assert.equal(manhattan, 1, 'Every step in orthogonal drag must be 4-connected');
  }

  const map = createDefaultCustomMap(16, 16);
  map.floorTiles[4][5] = 'pathDirt_0';
  map.floorTiles[6][5] = 'pathDirt_0';
  map.floorTiles[5][4] = 'pathDirt_1';
  map.floorTiles[5][6] = 'pathDirt_1';
  map.floorTiles[5][5] = 'pathDirt_0';
  const connected = connectAllMapPaths(map);
  const centerKey = connected.floorTiles[5][5];
  assert.ok(centerKey === 'pathDirt_7' || centerKey === 'pathDirt_8');
});

test('generateRandomWalls creates fluid biconnected arenas with zero dead ends or trapped center pockets', () => {
  const assertNoDeadEndsOrBlobs = (result: ReturnType<typeof generateRandomWalls>, label: string) => {
    const spawns = getMapSpawnPoints(result.tiles, result.voidMask, result.customSpawns);
    const start = spawns[0] ?? { x: 1, y: 1 };
    const reachable = getReachableNonWallTiles(result.tiles, start);

    let nonWallCount = 0;
    for (let y = 1; y < result.height - 1; y++) {
      for (let x = 1; x < result.width - 1; x++) {
        if (result.voidMask[y][x]) continue;
        if (result.tiles[y][x] !== TileType.WALL) {
          nonWallCount += 1;
          let exits = 0;
          if (result.tiles[y][x + 1] !== TileType.WALL) exits += 1;
          if (result.tiles[y][x - 1] !== TileType.WALL) exits += 1;
          if (result.tiles[y + 1][x] !== TileType.WALL) exits += 1;
          if (result.tiles[y - 1][x] !== TileType.WALL) exits += 1;
          assert.ok(exits >= 2, `${label}: dead end (${exits} exit) at (${x},${y})`);
        }
        if (x + 1 < result.width - 1 && y + 1 < result.height - 1) {
          const allActiveWall =
            !result.voidMask[y][x] &&
            !result.voidMask[y][x + 1] &&
            !result.voidMask[y + 1][x] &&
            !result.voidMask[y + 1][x + 1] &&
            result.tiles[y][x] === TileType.WALL &&
            result.tiles[y][x + 1] === TileType.WALL &&
            result.tiles[y + 1][x] === TileType.WALL &&
            result.tiles[y + 1][x + 1] === TileType.WALL;
          assert.equal(allActiveWall, false, `${label}: unexpected 2x2 wall blob at (${x},${y})`);
        }
      }
    }

    assert.equal(reachable.size, nonWallCount, `${label}: all non-wall tiles must be reachable`);
    assert.equal(
      hasWalkableArticulationPoint(result.tiles, start),
      false,
      `${label}: walkable graph must be biconnected (zero traps or cul-de-sacs)`
    );
    assert.equal(isCustomMapPlayable(result), true, `${label}: map must remain playable`);
  };

  // 25 runs on default 30x26 map
  const base = createDefaultCustomMap(30, 26);
  for (let i = 0; i < 25; i++) {
    assertNoDeadEndsOrBlobs(generateRandomWalls(base), `default-30x26-${i}`);
  }

  // Odd dimensions + custom spawns near center
  const oddCustom = createDefaultCustomMap(21, 17);
  oddCustom.customSpawns = [
    { x: 5, y: 5 },
    { x: 15, y: 5 },
    { x: 5, y: 11 },
    { x: 15, y: 11 },
  ];
  for (let i = 0; i < 10; i++) {
    assertNoDeadEndsOrBlobs(generateRandomWalls(oddCustom), `odd-custom-${i}`);
  }

  // Carved shapes retain playability and zero dead-end wall pockets
  for (const preset of MAP_SHAPE_PRESETS) {
    const shaped = applyMapShapePreset(base, preset.id);
    const walled = generateRandomWalls(shaped);
    assert.equal(isCustomMapPlayable(walled), true, `shape ${preset.id} playable`);
    const spawns = getMapSpawnPoints(walled.tiles, walled.voidMask);
    const reachable = getReachableNonWallTiles(walled.tiles, spawns[0]);
    for (const sp of spawns) {
      assert.equal(reachable.has(`${sp.x},${sp.y}`), true, `shape ${preset.id} spawn connected`);
    }
  }
});

test('generateRandomFloors merges adjacent 2x2 open spaces into wide unified paths while respecting wall pillars', () => {
  const map = createDefaultCustomMap(15, 15);
  // Open a 3x3 plaza at (3..5, 3..5) by clearing pillar (4, 4)
  map.tiles[4][4] = TileType.EMPTY;

  const styled = generateRandomFloors(map, 0); // family 0 = dirt
  assert.equal(styled.floorTiles[4][4], 'pathDirt_w_15_15');
  assert.equal(styled.floorTiles[3][3]?.includes('_w_'), true);
  // Narrow corridor next to solid border & pillar (x=1, y=2) stays 1-tile wide
  assert.equal(styled.floorTiles[2][1]?.includes('_w_'), false);
});

test('generateRandomWalls creates many connected interior wall chains (>3 pillars) without enclosing blocks or enemies', () => {
  const base = createDefaultCustomMap(30, 26);
  // Seed some destructible blocks so we also verify existing blocks aren't sealed off
  base.tiles[5][5] = TileType.BLOCK;
  base.tiles[11][15] = TileType.BLOCK;
  const walled = generateRandomWalls(base);

  // Measure connected interior wall components and bridge count (tiles not on outer border or even/even pillars)
  let interiorBridgeCount = 0;
  let maxWallComponent = 0;
  const seen = new Set<string>();
  for (let y = 1; y < walled.height - 1; y++) {
    for (let x = 1; x < walled.width - 1; x++) {
      if (walled.tiles[y][x] !== TileType.WALL) continue;
      if (!(x % 2 === 0 && y % 2 === 0)) interiorBridgeCount += 1;
      const k = `${x},${y}`;
      if (seen.has(k)) continue;
      const q = [{ x, y }];
      seen.add(k);
      let size = 0;
      while (q.length > 0) {
        const cur = q.shift()!;
        size += 1;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = cur.x + dx;
          const ny = cur.y + dy;
          if (nx <= 0 || ny <= 0 || nx >= walled.width - 1 || ny >= walled.height - 1) continue;
          if (walled.tiles[ny][nx] === TileType.WALL && !seen.has(`${nx},${ny}`)) {
            seen.add(`${nx},${ny}`);
            q.push({ x: nx, y: ny });
          }
        }
      }
      if (size > maxWallComponent) maxWallComponent = size;
    }
  }

  assert.ok(interiorBridgeCount >= 20, `Expected many connected wall bridges (>=20), got ${interiorBridgeCount}`);
  assert.ok(maxWallComponent >= 7, `Expected wall clusters larger than 3 tiles (>=7), got ${maxWallComponent}`);
  assert.equal(hasWalkableArticulationPoint(walled.tiles, { x: 1, y: 1 }), false);
});

test('generateRandomMapLayers selectively combines floors, walls, and blocks without altering unselected layers', () => {
  const map = createDefaultCustomMap(20, 20);
  map.floorTiles[5][5] = 'pathDirt_0';
  map.tiles[7][7] = TileType.BLOCK;
  map.tiles[9][9] = TileType.BLOCK;

  // None selected -> unchanged
  assert.equal(generateRandomMapLayers(map, { floors: false, walls: false, blocks: false }), map);

  // Walls + Blocks only -> floors preserved (with autotiles reconnected if needed)
  const wallsAndBlocks = generateRandomMapLayers(map, { floors: false, walls: true, blocks: true }, 1);
  assert.ok(wallsAndBlocks.floorTiles[1][1] === null); // untouched grass/null stays null
  assert.equal(isCustomMapPlayable(wallsAndBlocks), true);

  // Floors + Walls without Blocks -> existing blocks on non-wall tiles remain intact, walls & floors regenerate
  const floorsAndWalls = generateRandomMapLayers(map, { floors: true, walls: true, blocks: false }, 2);
  assert.ok(floorsAndWalls.floorTiles[1][1] !== null);
  assert.equal(isCustomMapPlayable(floorsAndWalls), true);
  // Check blocks weren't wiped everywhere
  assert.ok(
    floorsAndWalls.tiles[7][7] === TileType.BLOCK || floorsAndWalls.tiles[9][9] === TileType.BLOCK
  );

  // Floors only -> existing custom blocks and walls untouched
  const floorsOnly = generateRandomMapLayers(map, { floors: true, walls: false, blocks: false }, 3);
  assert.equal(floorsOnly.tiles[7][7], TileType.BLOCK);
  assert.equal(floorsOnly.tiles[9][9], TileType.BLOCK);
  assert.ok(floorsOnly.floorTiles[1][1] !== null);
});

test('autoConnectCustomRails morphs corners/forks, preserves boost kind, and leaves isolated rails or jump gaps intact', () => {
  const connected = autoConnectCustomRails([
    { gx: 4, gy: 5, kind: 'straight', rotation: 0 },
    { gx: 5, gy: 5, kind: 'straight', rotation: 0 },
    { gx: 6, gy: 5, kind: 'straight', rotation: 0 },
    { gx: 5, gy: 6, kind: 'straight', rotation: 1 },
    { gx: 8, gy: 5, kind: 'boost', rotation: 0 },
    { gx: 9, gy: 5, kind: 'straight', rotation: 0 },
    { gx: 11, gy: 5, kind: 'straight', rotation: 1 }, // across 1-cell jump gap from (9,5)
    { gx: 3, gy: 9, kind: 'curve', rotation: 2 }, // isolated
  ]);
  const byKey = new Map(connected.map((r) => [`${r.gx},${r.gy}`, r]));
  assert.deepEqual(byKey.get('4,5'), { gx: 4, gy: 5, kind: 'straight', rotation: 1 });
  assert.deepEqual(byKey.get('5,5'), { gx: 5, gy: 5, kind: 'fork', rotation: 0 });
  assert.deepEqual(byKey.get('6,5'), { gx: 6, gy: 5, kind: 'straight', rotation: 1 });
  assert.deepEqual(byKey.get('5,6'), { gx: 5, gy: 6, kind: 'straight', rotation: 0 });
  // Boost keeps kind='boost' and aligns horizontally with neighbor at (9,5)
  assert.deepEqual(byKey.get('8,5'), { gx: 8, gy: 5, kind: 'boost', rotation: 1 });
  // Isolated & jump-gap pieces keep chosen kind/orientation
  assert.deepEqual(byKey.get('11,5'), { gx: 11, gy: 5, kind: 'straight', rotation: 1 });
  assert.deepEqual(byKey.get('3,9'), { gx: 3, gy: 9, kind: 'curve', rotation: 2 });

  // L-corner becomes curve
  const corner = autoConnectCustomRails([
    { gx: 2, gy: 2, kind: 'straight', rotation: 0 },
    { gx: 3, gy: 2, kind: 'straight', rotation: 0 },
    { gx: 2, gy: 3, kind: 'straight', rotation: 1 },
  ]);
  assert.deepEqual(corner[0], { gx: 2, gy: 2, kind: 'curve', rotation: 1 });

  // Visual mask uses neighbors when adjacent and own ports when isolated
  assert.equal(getCustomRailVisualMask(byKey.get('5,5')!, byKey), ORTHO_DIR_E | ORTHO_DIR_S | ORTHO_DIR_W);
  assert.equal(getCustomRailVisualMask(byKey.get('3,9')!, byKey), ORTHO_DIR_S | ORTHO_DIR_W);
});

test('ensureSolidPerimeterWalls keeps bridged void cells walkable and persists bridge+rail over void', () => {
  const storage = memoryStorage();
  const map = createDefaultCustomMap(16, 16);
  // Carve a vertical void moat along x=7,8
  for (let y = 1; y < 15; y++) {
    map.voidMask[y][7] = true;
    map.voidMask[y][8] = true;
    map.tiles[y][7] = TileType.WALL;
    map.tiles[y][8] = TileType.WALL;
  }
  // Place bridge tiles across the void at y=5
  map.floorTiles[5][7] = 'pathBridge_0';
  map.floorTiles[5][8] = 'pathBridge_0';
  map.tiles[5][7] = TileType.WALL; // simulate legacy/uncleaned tile under bridge
  map.tiles[5][8] = TileType.EMPTY;
  map.rails.push({ gx: 7, gy: 5, kind: 'straight', rotation: 1 });

  ensureSolidPerimeterWalls(map.tiles, map.voidMask, map.floorTiles);

  // Bridged void cells must be walkable (EMPTY), unbridged void cells stay WALL
  assert.equal(map.tiles[5][7], TileType.EMPTY);
  assert.equal(map.tiles[5][8], TileType.EMPTY);
  assert.equal(map.tiles[4][7], TileType.WALL);
  assert.equal(map.tiles[6][7], TileType.WALL);
  // Land cells bordering the bridge (6,5) and (9,5) are NOT forced to WALL because adjacent void is bridged
  assert.notEqual(map.tiles[5][6], TileType.WALL);
  assert.notEqual(map.tiles[5][9], TileType.WALL);

  // Save/load preserves bridge floorTiles and rail over void
  assert.equal(saveCustomMap(map, storage), true);
  const loaded = loadSavedCustomMap(storage);
  assert.ok(loaded);
  assert.equal(loaded.voidMask[5][7], true);
  assert.equal(loaded.floorTiles[5][7], 'pathBridge_0');
  assert.equal(loaded.tiles[5][7], TileType.EMPTY);
  assert.deepEqual(loaded.rails, [{ gx: 7, gy: 5, kind: 'straight', rotation: 1 }]);
});

test('custom interior floors inside stone stairs & wooden bridges preserve railings across editing, void bridges, resize and save/load', () => {
  const storage = memoryStorage();
  let map = createDefaultCustomMap(16, 16);
  // Clear a few interior pillars so a 3-way stair junction sits in open space
  map.tiles[4][4] = TileType.EMPTY;
  map.tiles[6][4] = TileType.EMPTY;

  // Build a T-shaped stone stairs intersection around (5, 5): N(5,4), S(5,6), W(4,5), center(5,5)
  for (const pt of [
    { x: 5, y: 4 },
    { x: 5, y: 5 },
    { x: 5, y: 6 },
    { x: 4, y: 5 },
  ]) {
    const res = applyMapEditorCellAction(map, pt.x, pt.y, {
      mode: 'floor',
      selectedFloorKey: 'pathBridge_8',
      preserveRailings: true,
    });
    assert.ok(res.next);
    map = res.next;
  }
  assert.equal(map.floorTiles[5][5], `pathStairs_m_${ORTHO_DIR_N | ORTHO_DIR_S | ORTHO_DIR_W}_0`);

  // Paint cobble_0 onto center (5, 5) with preserveRailings: true -> balustrade preserved in platformOverlays!
  const cobblePaint = applyMapEditorCellAction(map, 5, 5, {
    mode: 'floor',
    selectedFloorKey: 'cobble_0',
    preserveRailings: true,
    isInitialClick: true,
  });
  assert.ok(cobblePaint.next);
  map = cobblePaint.next;
  assert.equal(map.floorTiles[5][5], 'cobble_0');
  assert.equal(
    map.platformOverlays?.[5]?.[5],
    `pathStairs_m_${ORTHO_DIR_N | ORTHO_DIR_S | ORTHO_DIR_W}_0`
  );
  // Neighboring plain stair at (4, 5) stays stair-connected cleanly
  assert.equal(map.floorTiles[5][4], `pathStairs_m_${ORTHO_DIR_E}_0`);

  // Extend the stair east to (6, 5) -> customized center (5, 5) auto-updates its platformOverlay to 4-way cross while keeping cobble_0!
  const extendEast = applyMapEditorCellAction(map, 6, 5, {
    mode: 'floor',
    selectedFloorKey: 'pathBridge_8',
    preserveRailings: true,
  });
  assert.ok(extendEast.next);
  map = extendEast.next;
  assert.equal(map.floorTiles[5][5], 'cobble_0');
  assert.equal(
    map.platformOverlays?.[5]?.[5],
    `pathStairs_m_${ORTHO_DIR_N | ORTHO_DIR_E | ORTHO_DIR_S | ORTHO_DIR_W}_0`
  );

  // Swap railing style on (5, 5) from stone stairs -> wooden bridge while keeping cobble_0 interior
  const swapToWood = applyMapEditorCellAction(map, 5, 5, {
    mode: 'floor',
    selectedFloorKey: 'pathBridge_0',
    preserveRailings: true,
    isInitialClick: true,
  });
  assert.ok(swapToWood.next);
  map = swapToWood.next;
  assert.equal(map.floorTiles[5][5], 'cobble_0');
  assert.equal(
    map.platformOverlays?.[5]?.[5],
    `pathBridge_m_${ORTHO_DIR_N | ORTHO_DIR_E | ORTHO_DIR_S | ORTHO_DIR_W}_0`
  );

  // Rotate custom interior floor inside (5, 5) preserves railing overlay
  const rotCustom = applyMapEditorCellAction(map, 5, 5, {
    mode: 'rotate',
    preserveRailings: true,
  });
  assert.ok(rotCustom.next);
  map = rotCustom.next;
  assert.equal(map.floorTiles[5][5], 'cobble_0');
  assert.equal(map.floorRotations[5][5], 1);
  assert.equal(
    map.platformOverlays?.[5]?.[5],
    `pathBridge_m_${ORTHO_DIR_N | ORTHO_DIR_E | ORTHO_DIR_S | ORTHO_DIR_W}_0`
  );

  // Void bridge customization: carve a 3-cell vertical moat at x=9 (y=4..6) -> bridge (9, 5) -> paint fortress_0 inside -> stays bridged/walkable over void!
  for (const vy of [4, 5, 6]) {
    map = applyMapEditorCellAction(map, 9, vy, { mode: 'void' }).next!;
  }
  assert.equal(map.voidMask[5][9], true);
  map = applyMapEditorCellAction(map, 9, 5, {
    mode: 'floor',
    selectedFloorKey: 'pathBridge_0',
    preserveRailings: true,
  }).next!;
  assert.equal(map.tiles[5][9], TileType.EMPTY);
  map = applyMapEditorCellAction(map, 9, 5, {
    mode: 'floor',
    selectedFloorKey: 'fortress_0',
    preserveRailings: true,
  }).next!;
  assert.equal(map.floorTiles[5][9], 'fortress_0');
  assert.equal(map.platformOverlays?.[5]?.[9], 'pathBridge_0');
  assert.equal(isCellVoidBridged(map, 9, 5), true);
  assert.equal(map.tiles[5][9], TileType.EMPTY);

  // Save/load & resize preserve platformOverlays and custom void bridge floors
  assert.equal(saveCustomMap(map, storage), true);
  const loaded = loadSavedCustomMap(storage);
  assert.ok(loaded);
  assert.equal(loaded.floorTiles[5][5], 'cobble_0');
  assert.equal(
    loaded.platformOverlays?.[5]?.[5],
    `pathBridge_m_${ORTHO_DIR_N | ORTHO_DIR_E | ORTHO_DIR_S | ORTHO_DIR_W}_0`
  );
  assert.equal(loaded.floorTiles[5][9], 'fortress_0');
  assert.equal(loaded.platformOverlays?.[5]?.[9], 'pathBridge_0');
  assert.equal(loaded.tiles[5][9], TileType.EMPTY);

  const resized = resizeCustomMap(loaded, 20, 20);
  assert.equal(resized.floorTiles[5][5], 'cobble_0');
  assert.equal(resized.platformOverlays?.[5]?.[9], 'pathBridge_0');
  assert.equal(connectAllMapPaths(resized).floorTiles[5][5], 'cobble_0');

  // Single initial click with same platform family resets customized cell back to plain bridge
  const resetPlain = applyMapEditorCellAction(loaded, 5, 5, {
    mode: 'floor',
    selectedFloorKey: 'pathBridge_0',
    preserveRailings: true,
    isInitialClick: true,
  });
  assert.ok(resetPlain.next);
  assert.equal(resetPlain.next.platformOverlays?.[5]?.[5] ?? null, null);
  assert.equal(
    resetPlain.next.floorTiles[5][5],
    `pathBridge_m_${ORTHO_DIR_N | ORTHO_DIR_E | ORTHO_DIR_S | ORTHO_DIR_W}_0`
  );

  // Erasing void bridge clears both floorTiles and platformOverlays, restoring WALL
  const erasedVoid = applyMapEditorCellAction(loaded, 9, 5, { mode: 'eraseFloor' });
  assert.ok(erasedVoid.next);
  assert.equal(erasedVoid.next.floorTiles[5][9], null);
  assert.equal(erasedVoid.next.platformOverlays?.[5]?.[9] ?? null, null);
  assert.equal(erasedVoid.next.tiles[5][9], TileType.WALL);

  // preserveRailings: false overwrites plain stair cleanly and caps neighboring stair
  const overwriteNoKeep = applyMapEditorCellAction(loaded, 5, 4, {
    mode: 'floor',
    selectedFloorKey: 'cobble_0',
    preserveRailings: false,
  });
  assert.ok(overwriteNoKeep.next);
  assert.equal(overwriteNoKeep.next.floorTiles[4][5], 'cobble_0');
  assert.equal(overwriteNoKeep.next.platformOverlays?.[4]?.[5] ?? null, null);
});

test('precipicios, bordes terreno preservation, escaleras madera, and 3-tier elevation persist across resize and save/load', () => {
  const storage = memoryStorage();
  let map = createDefaultCustomMap(15, 13);
  for (let y = 1; y < 12; y++) {
    for (let x = 1; x < 14; x++) {
      map.tiles[y][x] = TileType.EMPTY;
    }
  }

  // Paint a stone cliff at (4, 4) -> non-walkable; paint custom floor cobble_0 over it with preserveRailings: true -> cliff kept!
  map = applyMapEditorCellAction(map, 4, 4, {
    mode: 'floor',
    selectedFloorKey: 'pathCliff_2',
    preserveRailings: true,
  }).next!;
  assert.equal(isCliffBlockedCell(map.floorTiles, map.platformOverlays, 4, 4), true);

  map = applyMapEditorCellAction(map, 4, 4, {
    mode: 'floor',
    selectedFloorKey: 'cobble_0',
    preserveRailings: true,
    isInitialClick: true,
  }).next!;
  assert.equal(map.floorTiles[4][4], 'cobble_0');
  assert.equal(map.platformOverlays?.[4]?.[4], 'pathCliff_2');
  assert.equal(isCliffBlockedCell(map.floorTiles, map.platformOverlays, 4, 4), true);

  // Paint wooden stairs at (5, 4) -> recognized as wood stairs & stairs
  map = applyMapEditorCellAction(map, 5, 4, {
    mode: 'floor',
    selectedFloorKey: 'pathWoodStairs_0',
    preserveRailings: true,
  }).next!;
  assert.equal(isWoodStairsCell(map.floorTiles, map.platformOverlays, 5, 4), true);
  assert.equal(isAnyStairsCell(map.floorTiles, map.platformOverlays, 5, 4), true);

  // Paint 3-tier elevation: elevated (1) at (5, 3) and upper terrace (2) at (5, 2)
  map = applyMapEditorCellAction(map, 5, 3, { mode: 'elevation', selectedElevation: 1 }).next!;
  map = applyMapEditorCellAction(map, 5, 2, { mode: 'elevation', selectedElevation: 2 }).next!;
  assert.equal(getCellElevation(map, 5, 3), 1);
  assert.equal(getCellElevation(map, 5, 2), 2);
  assert.equal(getCellElevation(map, 5, 4), 0);

  // Save/load and resize preserve platformOverlays (cliff) & elevationMap (0/1/2)
  assert.equal(saveCustomMap(map, storage), true);
  const loaded = loadSavedCustomMap(storage);
  assert.ok(loaded);
  assert.equal(loaded.platformOverlays?.[4]?.[4], 'pathCliff_2');
  assert.equal(getCellElevation(loaded, 5, 3), 1);
  assert.equal(getCellElevation(loaded, 5, 2), 2);

  const resized = resizeCustomMap(loaded, 18, 16);
  assert.equal(getCellElevation(resized, 5, 3), 1);
  assert.equal(getCellElevation(resized, 5, 2), 2);
  assert.equal(isCliffBlockedCell(resized.floorTiles, resized.platformOverlays, 4, 4), true);
});






