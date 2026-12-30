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
  applyFloorThemeToMap,
  applyMapEditorCellAction,
  applyMapShapePreset,
  applyWallThemeToLayer,
  autoConnectCustomRails,
  connectAllMapPaths,
  paintFloorThemeCell,
  createDefaultCustomMap,
  createEmptyWallThemeGrid,
  createMapFromGameLevel,
  deleteLevelOverride,
  getCustomRailVisualMask,
  getGridLineCells,
  getOrthogonalGridLineCells,
  getMapSpawnPoints,
  hasVoidCutouts,
  isAnyStairsCell,
  isCellVoidBridged,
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
  expandSymmetricPoints,
  getRectCells,
  applyMapEditorFloodFill,
  clearAllDestructibleBlocks,
  generatePerimeterRailLoop,
  generateRandomRailNetwork,
  type MapStorage,
} from './mapEditor';
import { ORTHO_DIR_E, ORTHO_DIR_N, ORTHO_DIR_S, ORTHO_DIR_W, isWalkableCrossingKey } from '../engine/orthogonalAutotileAtlas';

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
  // Unsaved Level 1 populates varied single-arena autotile floor tiles (checking active interior spawn & center)
  const sp1 = getMapSpawnPoints(lvl1.tiles, lvl1.voidMask, lvl1.customSpawns)[0];
  assert.ok(lvl1.floorTiles[sp1.y][sp1.x] !== null);
  assert.ok(lvl1.floorTiles[Math.floor(lvl1.height / 2)][Math.floor(lvl1.width / 2)] !== null);

  lvl1.floorTiles[sp1.y][sp1.x] = 'grate_5';
  assert.equal(saveLevelOverride(1, lvl1, storage), true);
  const lvl5 = createMapFromGameLevel(5);
  const sp5 = getMapSpawnPoints(lvl5.tiles, lvl5.voidMask, lvl5.customSpawns)[0];
  lvl5.tiles[sp5.y][sp5.x + 1] = TileType.BLOCK;
  assert.equal(saveLevelOverride(5, lvl5, storage), true);

  assert.deepEqual(listSavedLevelOverrideNumbers(storage), [1, 5]);
  const loaded1 = loadLevelOverride(1, storage);
  assert.ok(loaded1);
  assert.equal(loaded1.floorTiles[sp1.y][sp1.x], 'grate_5');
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

test('legacy pathCliff_* sprites and elevationMap strip cleanly to a single-level map while wooden stairs persist', () => {
  const storage = memoryStorage();
  let map = createDefaultCustomMap(15, 13);
  for (let y = 1; y < 12; y++) {
    for (let x = 1; x < 14; x++) {
      map.tiles[y][x] = TileType.EMPTY;
    }
  }

  // Paint wooden stairs at (5, 4) -> recognized as wood stairs & stairs
  map = applyMapEditorCellAction(map, 5, 4, {
    mode: 'floor',
    selectedFloorKey: 'pathWoodStairs_0',
    preserveRailings: true,
  }).next!;
  assert.equal(isWoodStairsCell(map.floorTiles, map.platformOverlays, 5, 4), true);
  assert.equal(isAnyStairsCell(map.floorTiles, map.platformOverlays, 5, 4), true);

  // Paint decorative terrain border pathEdge_4 at (4, 4) and preserve border under cobble_0
  map = applyMapEditorCellAction(map, 4, 4, {
    mode: 'floor',
    selectedFloorKey: 'pathEdge_4',
    preserveRailings: true,
  }).next!;
  map = applyMapEditorCellAction(map, 4, 4, {
    mode: 'floor',
    selectedFloorKey: 'cobble_0',
    preserveRailings: true,
    isInitialClick: true,
  }).next!;
  // (4,4) auto-connects East (`pathEdge_r_2_0`) to the adjacent wooden stairs at (5,4)!
  assert.equal(map.floorTiles[4][4], 'cobble_0');
  assert.equal(map.platformOverlays?.[4]?.[4], 'pathEdge_r_2_0');

  // Legacy saved map with pathCliff_* and elevationMap loads cleanly with both stripped
  const legacyRaw = {
    ...map,
    floorTiles: map.floorTiles.map((row, y) => row.map((v, x) => (x === 3 && y === 3 ? 'pathCliff_0' : v))),
    platformOverlays: Array.from({ length: map.height }, (_, y) =>
      Array.from({ length: map.width }, (_, x) => (x === 3 && y === 4 ? 'pathCliff_4' : map.platformOverlays?.[y]?.[x] ?? null))
    ),
    elevationMap: Array.from({ length: map.height }, (_, y) =>
      Array.from({ length: map.width }, (_, x) => (x === 5 && y === 3 ? 2 : 0))
    ),
  };
  const normalized = normalizeCustomMapData(legacyRaw);
  assert.ok(normalized);
  assert.equal(normalized.floorTiles[3][3], null);
  assert.equal(normalized.platformOverlays?.[4]?.[3] ?? null, null);
  assert.equal(normalized.platformOverlays?.[4]?.[4], 'pathEdge_r_2_0');
  assert.equal('elevationMap' in normalized, false);

  assert.equal(saveCustomMap(normalized, storage), true);
  const loaded = loadSavedCustomMap(storage);
  assert.ok(loaded);
  assert.equal(isWoodStairsCell(loaded.floorTiles, loaded.platformOverlays, 5, 4), true);

  const resized = resizeCustomMap(loaded, 18, 16);
  assert.equal(resized.platformOverlays?.[4]?.[4], 'pathEdge_r_2_0');
  assert.equal(isWoodStairsCell(resized.floorTiles, resized.platformOverlays, 5, 4), true);
});

test('Patio piedra (pathPaving_*) preserves custom base floors in both painting orders', () => {
  let map = createDefaultCustomMap();
  // Paint custom non-road floor at (6, 4) and (7, 4)
  map = applyMapEditorCellAction(map, 6, 4, {
    mode: 'floor',
    selectedFloorKey: 'cobble_0',
    preserveRailings: true,
    isInitialClick: true,
  }).next!;
  map = applyMapEditorCellAction(map, 7, 4, {
    mode: 'floor',
    selectedFloorKey: 'cobble_0',
    preserveRailings: true,
    isInitialClick: true,
  }).next!;
  // Paint pathPaving_0 on top of cobble_0 -> cobble_0 stays underneath, paving goes to platformOverlays
  map = applyMapEditorCellAction(map, 6, 4, {
    mode: 'floor',
    selectedFloorKey: 'pathPaving_0',
    preserveRailings: true,
    isInitialClick: true,
  }).next!;
  assert.equal(map.floorTiles[4][6], 'cobble_0');
  assert.ok(map.platformOverlays?.[4]?.[6]?.startsWith('pathPaving_'));

  // Paint a second paving tile next to it -> both stay layered over cobble_0 and connect cleanly
  map = applyMapEditorCellAction(map, 7, 4, {
    mode: 'floor',
    selectedFloorKey: 'pathPaving_0',
    preserveRailings: true,
    isInitialClick: true,
  }).next!;
  assert.equal(map.floorTiles[4][7], 'cobble_0');
  assert.ok(map.platformOverlays?.[4]?.[7]?.startsWith('pathPaving_'));

  // Reverse order: place paving on empty cell (8, 4), then paint cobble_0 underneath with preserveRailings: true
  map = applyMapEditorCellAction(map, 8, 4, {
    mode: 'floor',
    selectedFloorKey: 'pathPaving_0',
    preserveRailings: true,
    isInitialClick: true,
  }).next!;
  assert.ok(map.floorTiles[4][8]?.startsWith('pathPaving_'));
  map = applyMapEditorCellAction(map, 8, 4, {
    mode: 'floor',
    selectedFloorKey: 'cobble_0',
    preserveRailings: true,
    isInitialClick: true,
  }).next!;
  assert.equal(map.floorTiles[4][8], 'cobble_0');
  assert.ok(map.platformOverlays?.[4]?.[8]?.startsWith('pathPaving_'));
});

test('Bordes terreno (pathEdge_0..5, pathEdge_8) preserve any underlying floor sprite and auto-connect across 4+ tiles', () => {
  let map = createDefaultCustomMap();
  // Ensure test rows are open (non-wall) floor cells
  for (let x = 2; x <= 9; x++) {
    for (let y = 3; y <= 7; y++) {
      map.tiles[y][x] = TileType.EMPTY;
    }
  }
  const baseCases = [
    { x: 2, base: 'cobble_0', expectedBase: 'cobble_0', edge: 'pathEdge_0', prefix: 'pathEdge_d_' },
    { x: 3, base: 'pathFill_4', expectedBase: 'pathFill_4', edge: 'pathEdge_2', prefix: 'pathEdge_s_' },
    { x: 4, base: 'pathWater_0', expectedBase: 'pathWater_iso', edge: 'pathEdge_4', prefix: 'pathEdge_r_' },
    { x: 5, base: 'pathFill_6', expectedBase: 'pathFill_6', edge: 'pathEdge_8', prefix: 'pathEdge_t_' },
  ] as const;
  for (const c of baseCases) {
    map = applyMapEditorCellAction(map, c.x, 3, {
      mode: 'floor',
      selectedFloorKey: c.base,
      preserveRailings: true,
      isInitialClick: true,
    }).next!;
    map = applyMapEditorCellAction(map, c.x, 3, {
      mode: 'floor',
      selectedFloorKey: c.edge,
      preserveRailings: true,
      isInitialClick: true,
    }).next!;
  }
  // Every custom floor stays intact underneath while all 4 adjacent borders cross-connect cleanly
  for (const c of baseCases) {
    assert.equal(map.floorTiles[3][c.x], c.expectedBase);
    assert.ok(
      map.platformOverlays?.[3]?.[c.x]?.startsWith(c.prefix),
      `Expected ${c.prefix}* at (${c.x},3), got ${map.platformOverlays?.[3]?.[c.x]}`
    );
  }
  // 2nd adjacent cell (3,3) connects E+W (mask 10) to neighbors (2,3) and (4,3)
  assert.equal(map.platformOverlays?.[3]?.[3], 'pathEdge_s_10_0');

  // Build a 2x2+ block (rows 6..7, cols 6..8 = 6 tiles) mixing rim, stone & terrace borders -> full corner masks resolved
  for (const [cx, cy, key] of [
    [6, 6, 'pathEdge_4'],
    [7, 6, 'pathEdge_4'],
    [8, 6, 'pathEdge_2'],
    [6, 7, 'pathEdge_4'],
    [7, 7, 'pathEdge_4'],
    [8, 7, 'pathEdge_8'],
  ] as const) {
    map = applyMapEditorCellAction(map, cx, cy, {
      mode: 'floor',
      selectedFloorKey: key,
      preserveRailings: true,
      isInitialClick: true,
    }).next!;
  }
  // Interior-top tile (7,6) has W,E,S + SW,SE corners -> cardMask = 2|4|8 = 14, cornerMask = SE|SW = 2|4 = 6
  assert.equal(map.floorTiles[6][7], 'pathEdge_r_14_6');
  // Bottom-right terrace tile (8,7) connects N & W + NW corner -> cardMask = 1|8 = 9, cornerMask = NW = 8
  assert.equal(map.floorTiles[7][8], 'pathEdge_t_9_8');
});

test('MapEditLayerScope isolates Solo Suelo, Solo Paredes, and Solo Bloques edits safely', () => {
  let map = createDefaultCustomMap(16, 16);
  // Seed interior cells: wall at (4,4), block at (5,4), empty at (6,4)
  map.tiles[4][4] = TileType.WALL;
  map.tiles[4][5] = TileType.BLOCK;
  map.tiles[4][6] = TileType.EMPTY;
  map.floorTiles[4][5] = 'cobble_0';

  // 1. Solo Suelo: rejects wall/block paint, allows painting floor even under walls/blocks, rotates floor not block
  const rejectWallInFloor = applyMapEditorCellAction(map, 6, 4, {
    editScope: 'floor',
    mode: 'paint',
    selectedTile: TileType.WALL,
  });
  assert.equal(rejectWallInFloor.next, null);
  assert.ok(rejectWallInFloor.notice);

  const floorUnderBlock = applyMapEditorCellAction(map, 5, 4, {
    editScope: 'floor',
    mode: 'floor',
    selectedFloorKey: 'water_0',
    preserveRailings: true,
    isInitialClick: true,
  });
  assert.ok(floorUnderBlock.next);
  assert.equal(floorUnderBlock.next.floorTiles[4][5], 'water_0');
  assert.equal(floorUnderBlock.next.tiles[4][5], TileType.BLOCK);
  map = floorUnderBlock.next;

  const rotateFloorUnderBlock = applyMapEditorCellAction(map, 5, 4, {
    editScope: 'floor',
    mode: 'rotate',
  });
  assert.ok(rotateFloorUnderBlock.next);
  assert.equal(rotateFloorUnderBlock.next.floorRotations[4][5], 1);
  assert.equal(rotateFloorUnderBlock.next.rotations[4][5], 0);
  map = rotateFloorUnderBlock.next;

  // 2. Solo Paredes: rejects floors and blocks, places themed wall on empty, re-themes perimeter wall,
  //    protects existing BLOCK, and erases ONLY interior WALLs (protecting perimeter and blocks)
  const rejectFloorInWall = applyMapEditorCellAction(map, 6, 4, {
    editScope: 'wall',
    mode: 'floor',
    selectedFloorKey: 'cobble_0',
  });
  assert.equal(rejectFloorInWall.next, null);

  const rejectBlockInWall = applyMapEditorCellAction(map, 6, 4, {
    editScope: 'wall',
    mode: 'paint',
    selectedTile: TileType.BLOCK,
  });
  assert.equal(rejectBlockInWall.next, null);

  const wallOnBlockBlocked = applyMapEditorCellAction(map, 5, 4, {
    editScope: 'wall',
    mode: 'paint',
    selectedTile: TileType.WALL,
    selectedWallTheme: 'ice',
  });
  assert.equal(wallOnBlockBlocked.next, null);
  assert.ok(wallOnBlockBlocked.notice);

  const placeIceWall = applyMapEditorCellAction(map, 6, 4, {
    editScope: 'wall',
    mode: 'paint',
    selectedTile: TileType.WALL,
    selectedWallTheme: 'ice',
  });
  assert.ok(placeIceWall.next);
  assert.equal(placeIceWall.next.tiles[4][6], TileType.WALL);
  assert.equal(placeIceWall.next.wallThemes?.[4]?.[6], 'ice');
  map = placeIceWall.next;

  // Re-theme outer perimeter wall (0,0) -> succeeds with new theme
  const rethemePerimeter = applyMapEditorCellAction(map, 0, 0, {
    editScope: 'wall',
    mode: 'paint',
    selectedTile: TileType.WALL,
    selectedWallTheme: 'volcanic',
  });
  assert.ok(rethemePerimeter.next);
  assert.equal(rethemePerimeter.next.tiles[0][0], TileType.WALL);
  assert.equal(rethemePerimeter.next.wallThemes?.[0]?.[0], 'volcanic');
  map = rethemePerimeter.next;

  // Erase on outer perimeter in Solo Paredes -> protected
  const erasePerimeterBlocked = applyMapEditorCellAction(map, 0, 0, {
    editScope: 'wall',
    mode: 'paint',
    selectedTile: TileType.EMPTY,
  });
  assert.equal(erasePerimeterBlocked.next, null);

  // Erase on BLOCK in Solo Paredes -> untouched
  const eraseBlockBlockedInWall = applyMapEditorCellAction(map, 5, 4, {
    editScope: 'wall',
    mode: 'paint',
    selectedTile: TileType.EMPTY,
  });
  assert.equal(eraseBlockBlockedInWall.next, null);
  assert.equal(map.tiles[4][5], TileType.BLOCK);

  // Erase interior WALL in Solo Paredes -> clears wall and its per-cell theme
  const eraseInteriorWall = applyMapEditorCellAction(map, 6, 4, {
    editScope: 'wall',
    mode: 'paint',
    selectedTile: TileType.EMPTY,
  });
  assert.ok(eraseInteriorWall.next);
  assert.equal(eraseInteriorWall.next.tiles[4][6], TileType.EMPTY);
  assert.equal(eraseInteriorWall.next.wallThemes?.[4]?.[6] ?? null, null);
  map = eraseInteriorWall.next;

  // 3. Solo Bloques: rejects floors & walls, refuses overwriting WALL, places themed BLOCK, erases ONLY BLOCKs
  const rejectWallInBlock = applyMapEditorCellAction(map, 6, 4, {
    editScope: 'block',
    mode: 'paint',
    selectedTile: TileType.WALL,
  });
  assert.equal(rejectWallInBlock.next, null);

  const blockOnWallBlocked = applyMapEditorCellAction(map, 4, 4, {
    editScope: 'block',
    mode: 'paint',
    selectedTile: TileType.BLOCK,
    selectedWallTheme: 'obsidian',
  });
  assert.equal(blockOnWallBlocked.next, null);

  const placeObsidianBlock = applyMapEditorCellAction(map, 6, 4, {
    editScope: 'block',
    mode: 'paint',
    selectedTile: TileType.BLOCK,
    selectedWallTheme: 'obsidian',
  });
  assert.ok(placeObsidianBlock.next);
  assert.equal(placeObsidianBlock.next.tiles[4][6], TileType.BLOCK);
  assert.equal(placeObsidianBlock.next.wallThemes?.[4]?.[6], 'obsidian');
  map = placeObsidianBlock.next;

  // Erase on WALL in Solo Bloques -> ignored
  const eraseWallIgnoredInBlock = applyMapEditorCellAction(map, 4, 4, {
    editScope: 'block',
    mode: 'paint',
    selectedTile: TileType.EMPTY,
  });
  assert.equal(eraseWallIgnoredInBlock.next, null);

  // Erase BLOCK in Solo Bloques -> cleared cleanly
  const eraseBlockOk = applyMapEditorCellAction(map, 6, 4, {
    editScope: 'block',
    mode: 'paint',
    selectedTile: TileType.EMPTY,
  });
  assert.ok(eraseBlockOk.next);
  assert.equal(eraseBlockOk.next.tiles[4][6], TileType.EMPTY);
  assert.equal(eraseBlockOk.next.wallThemes?.[4]?.[6] ?? null, null);
});

test('wallTheme, wallThemes, applyWallThemeToLayer, save/load and resize preserve per-cell biome walls and blocks', () => {
  const storage = memoryStorage();
  let map = createDefaultCustomMap(18, 16);
  map.wallTheme = 'stone';
  map.tiles[4][4] = TileType.WALL;
  map.tiles[5][5] = TileType.BLOCK;
  const wallThemes = createEmptyWallThemeGrid(18, 16);
  wallThemes[4][4] = 'coral';
  wallThemes[5][5] = 'sandstone';
  map.wallThemes = wallThemes;

  // applyWallThemeToLayer('wall', 'moss') updates WALLs without touching BLOCKs
  const mossWalls = applyWallThemeToLayer(map, 'wall', 'moss');
  assert.equal(mossWalls.wallThemes?.[4]?.[4], 'moss');
  assert.equal(mossWalls.wallThemes?.[0]?.[0], 'moss');
  assert.equal(mossWalls.wallThemes?.[5]?.[5], 'sandstone');

  // applyWallThemeToLayer('block', 'obsidian') updates BLOCKs without touching WALLs
  const obsidianBlocks = applyWallThemeToLayer(mossWalls, 'block', 'obsidian');
  assert.equal(obsidianBlocks.wallThemes?.[4]?.[4], 'moss');
  assert.equal(obsidianBlocks.wallThemes?.[5]?.[5], 'obsidian');

  // Persist & reload
  assert.equal(saveCustomMap(obsidianBlocks, storage), true);
  const loaded = loadSavedCustomMap(storage);
  assert.ok(loaded);
  assert.equal(loaded.wallTheme, 'stone');
  assert.equal(loaded.wallThemes?.[4]?.[4], 'moss');
  assert.equal(loaded.wallThemes?.[5]?.[5], 'obsidian');

  // Resize preserves interior cell biomes and strips invalid theme entries cleanly
  const resized = resizeCustomMap(loaded, 22, 20);
  assert.equal(resized.wallTheme, 'stone');
  assert.equal(resized.wallThemes?.[4]?.[4], 'moss');
  assert.equal(resized.wallThemes?.[5]?.[5], 'obsidian');

  // Invalid biome IDs in untrusted raw data are rejected safely during normalization
  assert.equal(
    normalizeCustomMapData({ ...loaded, wallTheme: 'plasma_invalid' }),
    null
  );
  assert.equal(
    normalizeCustomMapData({
      ...loaded,
      wallThemes: loaded.wallThemes?.map((row, y) => row.map((v, x) => (x === 4 && y === 4 ? 'bogus_theme' : v))),
    }),
    null
  );
});

test('createMapFromGameLevel mirrors campaign dimensions, carved shapes, biome walls, and playable spawns', () => {
  const dims = new Set<string>();
  for (let lv = 1; lv <= 8; lv += 1) {
    const editorMap = createMapFromGameLevel(lv);
    dims.add(`${editorMap.width}x${editorMap.height}`);
    assert.equal(editorMap.targetLevel, lv);
    assert.equal(isCustomMapPlayable(editorMap), true, `Level ${lv} snapshot must be playable in editor`);
    assert.ok(editorMap.floorTiles.some((row) => row.some((c) => c !== null)), `Level ${lv} has autotile floors`);
  }
  assert.ok(dims.size >= 3, `Expected varied campaign dimensions in createMapFromGameLevel, got ${[...dims]}`);
});

test('generateRandomMapLayers with shapeAndSize varies dimensions/voidMask cleanly and spawn placement rejects unbridged water/lava', () => {
  const base = createDefaultCustomMap(24, 20);
  const varied = generateRandomMapLayers(
    base,
    { floors: true, walls: true, blocks: true, shapeAndSize: true },
    'shape-size-seed-77',
    'mixed'
  );
  assert.equal(isCustomMapPlayable(varied), true);
  assert.ok(varied.width >= 19 && varied.height >= 17);

  // Moving J1 spawn onto unbridged water or lava is rejected; bridged water succeeds
  const pondMap = createDefaultCustomMap(16, 16);
  pondMap.tiles[4][4] = TileType.EMPTY;
  pondMap.tiles[4][5] = TileType.EMPTY;
  pondMap.floorTiles[4][4] = 'pathWater_0';
  pondMap.floorTiles[4][5] = 'pathLava_0';
  const rejectWater = applyMapEditorCellAction(pondMap, 4, 4, { mode: 'spawn1' });
  assert.equal(rejectWater.next, null);
  assert.ok(rejectWater.notice);

  const rejectLava = applyMapEditorCellAction(pondMap, 5, 4, { mode: 'spawn2' });
  assert.equal(rejectLava.next, null);
  assert.ok(rejectLava.notice);

  pondMap.platformOverlays = Array.from({ length: 16 }, () => Array.from({ length: 16 }, () => null));
  pondMap.platformOverlays[4][4] = 'pathBridge_0';
  const allowBridged = applyMapEditorCellAction(pondMap, 4, 4, { mode: 'spawn1' });
  assert.ok(allowBridged.next);
});

test('bulk editor helpers: symmetry, filled/hollow rect, flood fill, clear blocks, and perimeter rail loop', () => {
  // expandSymmetricPoints deduplicates center points and mirrors correctly across h, v, hv
  assert.deepEqual(expandSymmetricPoints(2, 3, 10, 10, 'none'), [{ x: 2, y: 3 }]);
  assert.deepEqual(expandSymmetricPoints(2, 3, 10, 10, 'h'), [
    { x: 2, y: 3 },
    { x: 7, y: 3 },
  ]);
  assert.deepEqual(expandSymmetricPoints(2, 3, 10, 10, 'v'), [
    { x: 2, y: 3 },
    { x: 2, y: 6 },
  ]);
  assert.equal(expandSymmetricPoints(2, 3, 10, 10, 'hv').length, 4);
  assert.equal(expandSymmetricPoints(5, 5, 11, 11, 'hv').length, 1);

  // getRectCells handles filled and hollow rectangles regardless of corner order
  const filled = getRectCells(4, 5, 2, 3, false);
  assert.equal(filled.length, 9);
  const hollow = getRectCells(4, 5, 2, 3, true);
  assert.equal(hollow.length, 8);
  assert.equal(hollow.some((p) => p.x === 3 && p.y === 4), false);

  // applyMapEditorFloodFill fills contiguous matching region respecting walls & symmetry
  let map = createDefaultCustomMap(16, 16);
  for (let y = 1; y < 15; y++) {
    for (let x = 1; x < 15; x++) {
      map.tiles[y][x] = TileType.EMPTY;
    }
  }
  // Box in a 3x3 room at x=4..6, y=4..6 with a wall ring at x=3..7, y=3..7
  for (let x = 3; x <= 7; x++) {
    map.tiles[3][x] = TileType.WALL;
    map.tiles[7][x] = TileType.WALL;
  }
  for (let y = 3; y <= 7; y++) {
    map.tiles[y][3] = TileType.WALL;
    map.tiles[y][7] = TileType.WALL;
  }
  const fillRes = applyMapEditorFloodFill(map, 5, 5, {
    mode: 'floor',
    selectedFloorKey: 'cobble_0',
    autoConnectOrtho: false,
  });
  assert.ok(fillRes.next);
  assert.equal(fillRes.count, 9);
  assert.equal(fillRes.next.floorTiles[5][5], 'cobble_0');
  assert.equal(fillRes.next.floorTiles[2][2], null);

  // clearAllDestructibleBlocks clears only BLOCK tiles and leaves WALLs & rails intact
  const withBlocks = fillRes.next;
  withBlocks.tiles[1][5] = TileType.BLOCK;
  withBlocks.tiles[2][5] = TileType.BLOCK;
  withBlocks.rails.push({ gx: 9, gy: 9, kind: 'straight', rotation: 0 });
  const cleared = clearAllDestructibleBlocks(withBlocks);
  assert.ok(cleared.next);
  assert.equal(cleared.removed, 2);
  assert.equal(cleared.next.tiles[1][5], TileType.EMPTY);
  assert.equal(cleared.next.tiles[3][3], TileType.WALL);
  assert.equal(cleared.next.rails.length, 1);
  assert.equal(clearAllDestructibleBlocks(cleared.next).next, null);

  // generatePerimeterRailLoop builds an auto-connected loop with 2 boost pads while skipping walls/hazards/spawns
  const openMap = createDefaultCustomMap(20, 18);
  for (let y = 1; y < openMap.height - 1; y++) {
    for (let x = 1; x < openMap.width - 1; x++) {
      openMap.tiles[y][x] = TileType.EMPTY;
    }
  }
  openMap.tiles[3][4] = TileType.WALL;
  openMap.floorTiles[3][5] = 'pathWater_0';
  const loopRes = generatePerimeterRailLoop(openMap);
  assert.ok(loopRes.next);
  assert.ok(loopRes.count >= 24);
  assert.equal(loopRes.next.rails.some((r) => r.gx === 4 && r.gy === 3), false);
  // Water crossings are valid when the generated rail has a walkable plank overlay.
  assert.equal(loopRes.next.rails.some((r) => r.gx === 5 && r.gy === 3), true);
  assert.equal(isWalkableCrossingKey(loopRes.next.platformOverlays?.[3]?.[5]), true);
  assert.equal(loopRes.next.rails.filter((r) => r.kind === 'boost').length, 2);
  assert.equal(isCustomMapPlayable(loopRes.next), true);
});

test('floor biome global apply, wall linking, per-cell brush, campaign 1-28 defaults, and resize preservation', () => {
  const base = createDefaultCustomMap(17, 15);
  base.floorTiles[4][4] = 'pathDirt_0';
  base.floorRotations[4][4] = 2;

  // Linked global change updates both floorTheme and wallTheme
  const linked = applyFloorThemeToMap(base, 'ice', { linkWalls: true });
  assert.equal(linked.floorTheme, 'ice');
  assert.equal(linked.wallTheme, 'ice');

  // Unlinked change updates only floorTheme
  const unlinked = applyFloorThemeToMap(linked, 'volcanic', { linkWalls: false });
  assert.equal(unlinked.floorTheme, 'volcanic');
  assert.equal(unlinked.wallTheme, 'ice');

  // Per-cell brush sets floorThemes[y][x] without altering underlying floorTiles or rotation
  const painted = applyMapEditorCellAction(unlinked, 4, 4, {
    mode: 'floorTheme',
    editScope: 'floor',
    selectedFloorTheme: 'coral',
  });
  assert.ok(painted.next);
  assert.equal(painted.next.floorThemes?.[4]?.[4], 'coral');
  assert.equal(painted.next.floorTiles[4][4], 'pathDirt_0');
  assert.equal(painted.next.floorRotations[4][4], 2);

  // Flood fill works for floorTheme zones
  const flooded = applyMapEditorFloodFill(painted.next, 5, 5, {
    mode: 'floorTheme',
    selectedFloorTheme: 'moss',
  });
  assert.ok(flooded.next);
  assert.equal(flooded.next.floorThemes?.[5]?.[5], 'moss');
  assert.equal(flooded.next.floorThemes?.[4]?.[4], 'coral');

  // Resize preserves floorTheme and floorThemes
  const resized = resizeCustomMap(flooded.next, 19, 17);
  assert.equal(resized.floorTheme, 'volcanic');
  assert.equal(resized.floorThemes?.[4]?.[4], 'coral');
  assert.equal(resized.floorThemes?.[5]?.[5], 'moss');

  // Erase cell restores null (compacts when all overrides are cleared)
  const erased = paintFloorThemeCell(painted.next, 4, 4, null);
  assert.equal(erased.floorThemes, undefined);

  // Clear overrides resets per-cell floorThemes while keeping selected global floorTheme
  const cleared = applyFloorThemeToMap(flooded.next, 'sandstone', { clearOverrides: true, linkWalls: true });
  assert.equal(cleared.floorTheme, 'sandstone');
  assert.equal(cleared.wallTheme, 'sandstone');
  assert.equal(cleared.floorThemes, undefined);

  // Validation accepts valid floorTheme/floorThemes and rejects invalid ones
  assert.ok(normalizeCustomMapData(flooded.next));
  assert.equal(normalizeCustomMapData({ ...flooded.next, floorTheme: 'invalid_biome' }), null);

  // Campaign 1-28 maps inherit their world biome floorTheme
  const lvl5 = createMapFromGameLevel(5);
  assert.equal(lvl5.wallTheme, 'ice');
  assert.equal(lvl5.floorTheme, 'ice');
  const lvl25 = createMapFromGameLevel(25);
  assert.equal(lvl25.wallTheme, 'sandstone');
  assert.equal(lvl25.floorTheme, 'sandstone');
});

test('getMapSpawnPoints rejects wall/block/hazard spawns even on rectangular maps and sanitizes customSpawns on resize/shape/trim', () => {
  const rect = createDefaultCustomMap(16, 14);
  // Force WALL and BLOCK onto top-left and top-right corners as well as invalid customSpawns
  rect.tiles[1][1] = TileType.WALL;
  rect.tiles[1][rect.width - 2] = TileType.BLOCK;
  rect.customSpawns = [
    { x: 1, y: 1 },
    { x: rect.width - 2, y: 1 },
    { x: 1, y: rect.height - 2 },
    { x: rect.width - 2, y: rect.height - 2 },
  ];

  const resolved = getMapSpawnPoints(rect.tiles, rect.voidMask, rect.customSpawns);
  for (const sp of resolved) {
    assert.equal(rect.tiles[sp.y][sp.x], TileType.EMPTY, `Resolved rect spawn (${sp.x},${sp.y}) must be EMPTY`);
  }

  // Also test rectangular map WITHOUT customSpawns when a corner is blocked
  const rectNoCustom = createDefaultCustomMap(16, 14);
  rectNoCustom.tiles[1][1] = TileType.WALL;
  rectNoCustom.tiles[1][rectNoCustom.width - 2] = TileType.BLOCK;
  const resolvedAuto = getMapSpawnPoints(rectNoCustom.tiles, rectNoCustom.voidMask);
  for (const sp of resolvedAuto) {
    assert.equal(rectNoCustom.tiles[sp.y][sp.x], TileType.EMPTY, `Auto rect spawn (${sp.x},${sp.y}) must be EMPTY`);
  }

  // Shrinking or changing shape invalidates out-of-bounds/void customSpawns cleanly instead of corrupting map data
  const big = createDefaultCustomMap(24, 20);
  big.customSpawns = [
    { x: 1, y: 1 },
    { x: 22, y: 1 },
    { x: 1, y: 18 },
    { x: 22, y: 18 },
  ];
  const shrunk = resizeCustomMap(big, 15, 13);
  assert.equal(shrunk.customSpawns, undefined);
  assert.ok(normalizeCustomMapData(shrunk), 'Resized map must normalize cleanly');

  const reshaped = applyMapShapePreset(big, 'diamond');
  assert.equal(reshaped.customSpawns, undefined);
  assert.ok(normalizeCustomMapData(reshaped), 'Reshaped map must normalize cleanly');
});

test('MapEditor paints, replaces, erases, and normalizes custom conveyors and boost/spikes/frost traps', () => {
  const base = createDefaultCustomMap(15, 13);
  base.tiles[5][5] = TileType.EMPTY;
  base.tiles[5][6] = TileType.EMPTY;
  base.tiles[5][7] = TileType.WALL;

  // Paint fast right-facing conveyor on (5,5)
  const r1 = applyMapEditorCellAction(base, 5, 5, {
    mode: 'conveyor',
    selectedConveyorDir: 'right',
    selectedConveyorSpeed: 176,
  });
  assert.ok(r1.next?.conveyors?.length === 1);
  assert.equal(r1.next.conveyors[0].dir, 'right');
  assert.equal(r1.next.conveyors[0].speedPxPerSec, 176);

  // Reject wall tile
  const wallRes = applyMapEditorCellAction(r1.next, 7, 5, {
    mode: 'trap',
    selectedTrapKind: 'boost',
  });
  assert.equal(wallRes.next, null);

  // Painting a boost trap on the same tile cleanly replaces the conveyor
  const r2 = applyMapEditorCellAction(r1.next, 5, 5, {
    mode: 'trap',
    selectedTrapKind: 'boost',
  });
  assert.ok(r2.next);
  assert.equal(r2.next.conveyors, undefined);
  assert.equal(r2.next.traps?.length, 1);
  assert.equal(r2.next.traps?.[0].kind, 'boost');

  // Add a normal conveyor on (6,5) and normalize
  const r3 = applyMapEditorCellAction(r2.next, 6, 5, {
    mode: 'conveyor',
    selectedConveyorDir: 'up',
    selectedConveyorSpeed: 112,
  });
  assert.ok(r3.next);
  const norm = normalizeCustomMapData(r3.next);
  assert.equal(norm?.conveyors?.length, 1);
  assert.equal(norm?.traps?.length, 1);

  // Erase mechanic on (5,5)
  const r4 = applyMapEditorCellAction(r3.next, 5, 5, { mode: 'eraseMechanic' });
  assert.ok(r4.next);
  assert.equal(r4.next.traps, undefined);
  assert.equal(r4.next.conveyors?.length, 1);
});

test('supports 13 silhouettes, large dimensions up to 200x200, multi-room balanced walls without dead ends, organic rails, and unified layers', () => {
  assert.equal(MAP_SHAPE_PRESETS.length, 13);

  // Large resize bounds up to 200x200
  const baseLarge = resizeCustomMap(createDefaultCustomMap(25, 21), 65, 45);
  assert.equal(baseLarge.width, 65);
  assert.equal(baseLarge.height, 45);

  const huge = resizeCustomMap(createDefaultCustomMap(25, 21), 120, 90);
  assert.equal(huge.width, 120);
  assert.equal(huge.height, 90);

  // Multi-room wall generation on 45x33 (4 rooms) & 65x45 (6 rooms) keeps zero dead ends & biconnected flow
  for (const [w, h, rooms] of [
    [45, 33, 4],
    [65, 45, 6],
  ] as const) {
    const startMap = createDefaultCustomMap(w, h);
    const walled = generateRandomWalls(startMap, 'mixed', `rooms-${w}x${h}-${rooms}`, { rooms });
    const spawns = getMapSpawnPoints(walled.tiles, walled.voidMask);
    const start = spawns[0];
    const reachable = getReachableNonWallTiles(walled.tiles, start);

    let openCount = 0;
    for (let y = 1; y < walled.height - 1; y += 1) {
      for (let x = 1; x < walled.width - 1; x += 1) {
        if (walled.tiles[y][x] === TileType.WALL) continue;
        openCount += 1;
        let exits = 0;
        if (walled.tiles[y][x + 1] !== TileType.WALL) exits += 1;
        if (walled.tiles[y][x - 1] !== TileType.WALL) exits += 1;
        if (walled.tiles[y + 1][x] !== TileType.WALL) exits += 1;
        if (walled.tiles[y - 1][x] !== TileType.WALL) exits += 1;
        assert.ok(exits >= 2, `rooms=${rooms} (${w}x${h}) dead end at (${x},${y})`);
      }
    }
    assert.equal(reachable.size, openCount);
    assert.equal(hasWalkableArticulationPoint(walled.tiles, start), false);
    assert.equal(isCustomMapPlayable(walled), true);
  }

  // Organic random rail network generates large branching paths with curves/forks & boosts, skipping walls/hazards/spawns
  const railMap = generateRandomMapLayers(
    createDefaultCustomMap(41, 31),
    { floors: true, walls: true, blocks: true, rails: true, decorate: true, rooms: 4, shapePreset: 'bastion' },
    'unified-bastion-seed',
    'mixed'
  );
  assert.equal(isCustomMapPlayable(railMap), true);
  assert.ok(railMap.rails.length >= 25, `Expected large organic rail network (>=25), got ${railMap.rails.length}`);
  assert.ok(railMap.rails.some((r) => r.kind === 'boost'), 'Expected boost pads in organic rail network');
  assert.ok(
    railMap.rails.some((r) => r.kind === 'curve' || r.kind === 'fork'),
    'Expected curves or forks in organic rail network'
  );
  for (const r of railMap.rails) {
    assert.equal(railMap.tiles[r.gy][r.gx], TileType.EMPTY);
    assert.equal(isMapSpawnSafeTile(r.gx, r.gy, railMap.tiles, railMap.voidMask, railMap.customSpawns), false);
  }
  assert.ok((railMap.props?.length ?? 0) > 0, 'Expected auto-decorations when decorate: true');

  const standaloneRails = generateRandomRailNetwork(createDefaultCustomMap(35, 27), 'rail-standalone-7');
  assert.ok(standaloneRails.rails.length >= 20);
  assert.equal(isCustomMapPlayable(standaloneRails), true);
});

test('generated maps block rails on walls/edges/closed barriers and keep terrace seams, liquid pools, and road ports clean', async () => {
  const {
    ORTHO_DIR_E,
    ORTHO_DIR_N,
    ORTHO_DIR_S,
    ORTHO_DIR_W,
    getOrthoTilePorts,
    isLavaSurfaceKey,
    isPreservableEdgeKey,
    isSeparatedByTerrainEdge,
    isWaterSurfaceKey,
  } = await import('../engine/orthogonalAutotileAtlas');

  const dirs = [
    [0, -1, ORTHO_DIR_N],
    [1, 0, ORTHO_DIR_E],
    [0, 1, ORTHO_DIR_S],
    [-1, 0, ORTHO_DIR_W],
  ] as const;

  for (const style of ['mixed', 'terrace_garden', 'oasis_bridges', 'ruins'] as const) {
    for (let s = 1; s <= 5; s++) {
      const base = createDefaultCustomMap(21, 17);
      const gen = generateRandomMapLayers(
        base,
        { walls: true, floors: true, blocks: true, rails: true, decorate: true },
        `guard-${s}`,
        style
      );
      const rec = connectAllMapPaths(gen);
      const railSet = new Set(gen.rails.map((r) => `${r.gx},${r.gy}`));

      for (const r of gen.rails) {
        assert.notEqual(gen.tiles[r.gy]?.[r.gx], TileType.WALL, `${style}/${s}: rail on wall (${r.gx},${r.gy})`);
        assert.equal(
          isPreservableEdgeKey(gen.platformOverlays?.[r.gy]?.[r.gx] ?? null),
          false,
          `${style}/${s}: rail on terrace edge (${r.gx},${r.gy})`
        );
        for (const [dx, dy, bit] of dirs) {
          const nx = r.gx + dx;
          const ny = r.gy + dy;
          if (!railSet.has(`${nx},${ny}`)) continue;
          assert.equal(
            isSeparatedByTerrainEdge(
              gen.floorTiles,
              gen.floorRotations,
              gen.platformOverlays,
              r.gx,
              r.gy,
              nx,
              ny,
              bit,
              gen.edgeStairs
            ),
            false,
            `${style}/${s}: rails cross closed barrier (${r.gx},${r.gy})->(${nx},${ny})`
          );
        }
      }

      for (let y = 1; y < gen.height - 1; y++) {
        for (let x = 1; x < gen.width - 1; x++) {
          assert.equal(rec.floorTiles[y][x], gen.floorTiles[y][x], `${style}/${s}: reconnect drift at (${x},${y})`);
          assert.equal(rec.floorRotations[y][x], gen.floorRotations[y][x], `${style}/${s}: rot drift at (${x},${y})`);
          if (gen.voidMask?.[y]?.[x] || gen.tiles[y][x] === TileType.WALL) continue;
          const fk = gen.floorTiles[y][x];
          const ok = gen.platformOverlays?.[y]?.[x] ?? null;
          const es = gen.edgeStairs?.[y]?.[x] ?? 0;

          if (ok && isPreservableEdgeKey(ok)) {
            const om = /_[a-z]_(\d+)_/.exec(ok)?.[1];
            const fm = /_w_(\d+)_/.exec(fk ?? '')?.[1];
            assert.notEqual(om, '0', `${style}/${s}: isolated 0-port edge box ${ok} at (${x},${y})`);
            if (om && fm) {
              assert.equal(Number(om) | es, Number(fm), `${style}/${s}: edge/floor mask mismatch ${ok}/${fk} es=${es} at (${x},${y})`);
            }
          }

          if (ok === null && (isWaterSurfaceKey(fk) || isLavaSurfaceKey(fk))) {
            const isWater = isWaterSurfaceKey(fk);
            const same = dirs.filter(([dx, dy]) =>
              isWater
                ? isWaterSurfaceKey(gen.floorTiles[y + dy]?.[x + dx])
                : isLavaSurfaceKey(gen.floorTiles[y + dy]?.[x + dx])
            ).length;
            assert.ok(same > 0, `${style}/${s}: isolated 1x1 liquid patch ${fk} at (${x},${y})`);
          }

          if (fk && !isWaterSurfaceKey(fk) && !isLavaSurfaceKey(fk) && !isPreservableEdgeKey(ok)) {
            const ports = getOrthoTilePorts(fk, gen.floorRotations[y][x] ?? 0);
            for (const [dx, dy, bit] of dirs) {
              if (!(ports & bit)) continue;
              const nx = x + dx;
              const ny = y + dy;
              if (gen.voidMask?.[ny]?.[nx] || gen.tiles[ny]?.[nx] === TileType.WALL) continue;
              assert.equal(
                isSeparatedByTerrainEdge(
                  gen.floorTiles,
                  gen.floorRotations,
                  gen.platformOverlays,
                  x,
                  y,
                  nx,
                  ny,
                  bit,
                  gen.edgeStairs
                ),
                false,
                `${style}/${s}: road port opens into closed barrier at (${x},${y})->(${nx},${ny})`
              );
            }
          }
        }
      }
    }
  }
});
