import assert from 'node:assert/strict';
import test from 'node:test';
import { TileType } from '../game/types';
import {
  isHazardousFloorKey,
  isLavaSurfaceKey,
  isWaterSurfaceKey,
} from './orthogonalAutotileAtlas';
import {
  TERRAIN_TRANSITION_REGIONS,
  TRANSITION_TILE_CATEGORIES,
  getTransitionTileRegionsByCategory,
  isTransitionTileKey,
  pickOrganicTransitionForCell,
  resolveRealLiquidCapOverride,
} from './terrainTransitionsAtlas';

test('TERRAIN_TRANSITION_REGIONS defines 30 unique transition sprites across 4 categories', () => {
  assert.equal(TRANSITION_TILE_CATEGORIES.length, 4);
  assert.equal(TERRAIN_TRANSITION_REGIONS.length, 30);
  const seen = new Set<string>();
  for (const r of TERRAIN_TRANSITION_REGIONS) {
    assert.ok(!seen.has(r.key), `Duplicate transition key: ${r.key}`);
    seen.add(r.key);
    assert.equal(isTransitionTileKey(r.key), true);
    assert.ok(r.label.trim().length > 0, `Missing label for ${r.key}`);
  }
  const catTotal = TRANSITION_TILE_CATEGORIES.reduce(
    (sum, cat) => sum + getTransitionTileRegionsByCategory(cat.id).length,
    0
  );
  assert.equal(catTotal, 30);
});

test('liquid cap overrides and hazard checks recognize transWater* and transLava* transition keys', () => {
  for (const dir of ['n', 'e', 's', 'w'] as const) {
    const wCap = resolveRealLiquidCapOverride(`pathWater_cap_${dir}`);
    assert.ok(wCap && isWaterSurfaceKey(wCap.key));
    assert.equal(isHazardousFloorKey(wCap.key, null), true);
    assert.equal(isHazardousFloorKey(wCap.key, 'pathBridge_0'), false);

    const lCap = resolveRealLiquidCapOverride(`pathLava_cap_${dir}`);
    assert.ok(lCap && isLavaSurfaceKey(lCap.key));
    assert.equal(isHazardousFloorKey(lCap.key, null), true);
    assert.equal(isHazardousFloorKey(lCap.key, 'pathBridge_0'), false);
  }
  const wPond = resolveRealLiquidCapOverride('pathWater_iso');
  assert.equal(wPond?.key, 'transWaterPond');
  assert.equal(isWaterSurfaceKey('transWaterPond'), true);

  const lPond = resolveRealLiquidCapOverride('pathLava_iso');
  assert.equal(lPond?.key, 'transLavaPond');
  assert.equal(isLavaSurfaceKey('transLavaPond'), true);
});

test('pickOrganicTransitionForCell skips walls, voids, overlays, and manual transitions while orienting stone/water/dirt seams', () => {
  const empty3x3 = () => [
    [TileType.EMPTY, TileType.EMPTY, TileType.EMPTY],
    [TileType.EMPTY, TileType.EMPTY, TileType.EMPTY],
    [TileType.EMPTY, TileType.EMPTY, TileType.EMPTY],
  ];

  // Water bordered by stone paving on North and water on South -> transWaterStoneBank rot 0
  const waterBankFloors = [
    ['pathDirt_0', 'pathPaving_0', 'pathDirt_0'],
    ['pathDirt_0', 'pathWater_1', 'pathDirt_0'],
    ['pathDirt_0', 'pathWater_1', 'pathDirt_0'],
  ];
  const waterPick = pickOrganicTransitionForCell({
    floorTiles: waterBankFloors,
    tiles: empty3x3(),
    x: 1,
    y: 1,
  });
  assert.deepEqual(waterPick, { key: 'transWaterStoneBank', rotation: 0 });

  // Skip when overlay is present (bridge/stairs/edge)
  const overlayPick = pickOrganicTransitionForCell({
    floorTiles: waterBankFloors,
    platformOverlays: [
      [null, null, null],
      [null, 'pathBridge_0', null],
      [null, null, null],
    ],
    tiles: empty3x3(),
    x: 1,
    y: 1,
  });
  assert.equal(overlayPick, null);

  // Skip manual trans* or debris_* tiles
  const manualPick = pickOrganicTransitionForCell({
    floorTiles: [
      ['pathDirt_0', 'pathDirt_0', 'pathDirt_0'],
      ['pathDirt_0', 'transLeavesPebbles', 'pathDirt_0'],
      ['pathDirt_0', 'pathDirt_0', 'pathDirt_0'],
    ],
    tiles: empty3x3(),
    x: 1,
    y: 1,
  });
  assert.equal(manualPick, null);

  // Skip walls and voids
  assert.equal(
    pickOrganicTransitionForCell({
      floorTiles: waterBankFloors,
      tiles: [
        [TileType.EMPTY, TileType.EMPTY, TileType.EMPTY],
        [TileType.EMPTY, TileType.WALL, TileType.EMPTY],
        [TileType.EMPTY, TileType.EMPTY, TileType.EMPTY],
      ],
      x: 1,
      y: 1,
    }),
    null
  );
  assert.equal(
    pickOrganicTransitionForCell({
      floorTiles: waterBankFloors,
      tiles: empty3x3(),
      voidMask: [
        [false, false, false],
        [false, true, false],
        [false, false, false],
      ],
      x: 1,
      y: 1,
    }),
    null
  );

  // Deterministic across repeated calls and emits valid rotated cobble<->paving & dirt<->paving seams
  let sawCobblePaving = false;
  let sawPavingDirt = false;
  for (let salt = 0; salt < 40; salt++) {
    const cp = pickOrganicTransitionForCell({
      floorTiles: [
        ['pathFill_0', 'pathPaving_1', 'pathFill_0'],
        ['pathCobble_0', 'pathPaving_6', 'pathPaving_0'],
        ['pathFill_0', 'pathPaving_1', 'pathFill_0'],
      ],
      tiles: empty3x3(),
      x: 1,
      y: 1,
      mapSalt: salt,
    });
    if (cp) {
      assert.deepEqual(cp, { key: 'transCobblePaving', rotation: 0 });
      sawCobblePaving = true;
    }
    const pd = pickOrganicTransitionForCell({
      floorTiles: [
        ['pathFill_0', 'pathPaving_1', 'pathFill_0'],
        ['pathPaving_0', 'pathPaving_6', 'pathPaving_0'],
        ['pathFill_0', 'pathDirt_1', 'pathFill_0'],
      ],
      tiles: empty3x3(),
      x: 1,
      y: 1,
      mapSalt: salt,
    });
    if (pd) {
      assert.deepEqual(pd, { key: 'transPavingDirt', rotation: 0 });
      sawPavingDirt = true;
    }
  }
  assert.equal(sawCobblePaving, true, 'Expected transCobblePaving seam on cobble<->paving border');
  assert.equal(sawPavingDirt, true, 'Expected transPavingDirt seam on paving<->dirt border');
});

test('computeOrthoBoardReconnectUpdates connects adjacent pathWater and pathDirt tiles to painted transition caps and edges', async () => {
  const { computeOrthoBoardReconnectUpdates } = await import('./orthogonalAutotileAtlas');
  const grid = [
    ['pathFill_0', 'pathFill_0', 'pathFill_0'],
    ['pathFill_0', 'pathWater_0', 'pathFill_0'],
    ['pathFill_0', 'transWaterCap_n', 'pathFill_0'],
    ['pathDirt_1', 'transGrassDirt_edge', 'pathDirt_1'],
  ];
  const updates = computeOrthoBoardReconnectUpdates(grid);
  const waterNorth = updates.find((u) => u.gx === 1 && u.gy === 1);
  const dirtWest = updates.find((u) => u.gx === 0 && u.gy === 3);
  const dirtEast = updates.find((u) => u.gx === 2 && u.gy === 3);
  assert.equal(waterNorth?.key, 'pathWater_cap_s', 'Water north of transWaterCap_n should open South toward it');
  assert.equal(dirtWest?.key, 'pathDirt_10', 'Dirt west of horizontal transGrassDirt_edge should open East toward it');
  assert.equal(dirtEast?.key, 'pathDirt_11', 'Dirt east of horizontal transGrassDirt_edge should open West toward it');
});

test('pickOrganicTransitionForCell stops at closed terrain borders, connects via edgeStairs, bridges road/liquid banks, and avoids mud patches', async () => {
  const { ORTHO_DIR_E } = await import('./orthogonalAutotileAtlas');
  const empty3x3 = [
    [TileType.EMPTY, TileType.EMPTY, TileType.EMPTY],
    [TileType.EMPTY, TileType.EMPTY, TileType.EMPTY],
    [TileType.EMPTY, TileType.EMPTY, TileType.EMPTY],
  ];

  // Paving at (1,1) next to cobble inside a closed border at (0,1) must NOT emit transCobblePaving
  const pickBlockedByClosedTerrace = pickOrganicTransitionForCell({
    floorTiles: [
      ['pathFill_0', 'pathPaving_1', 'pathFill_0'],
      ['pathCobble_0', 'pathPaving_6', 'pathPaving_0'],
      ['pathFill_0', 'pathPaving_1', 'pathFill_0'],
    ],
    platformOverlays: [
      [null, null, null],
      ['pathEdge_t_0_0', null, null],
      [null, null, null],
    ],
    tiles: empty3x3,
    x: 1,
    y: 1,
  });
  assert.equal(pickBlockedByClosedTerrace, null);

  // Opening edgeStairs East at (0,1) restores smooth transCobblePaving seam through the doorway
  const pickAcrossStairDoorway = pickOrganicTransitionForCell({
    floorTiles: [
      ['pathFill_0', 'pathPaving_1', 'pathFill_0'],
      ['pathCobble_0', 'pathPaving_6', 'pathPaving_0'],
      ['pathFill_0', 'pathPaving_1', 'pathFill_0'],
    ],
    platformOverlays: [
      [null, null, null],
      ['pathEdge_t_0_0', null, null],
      [null, null, null],
    ],
    edgeStairs: [
      [null, null, null],
      [ORTHO_DIR_E, null, null],
      [null, null, null],
    ],
    tiles: empty3x3,
    x: 1,
    y: 1,
  });
  assert.deepEqual(pickAcrossStairDoorway, { key: 'transCobblePaving', rotation: 0 });

  // Water bordering cobble / dirt and lava bordering stone / cobble / dirt emit matching banks
  const cobbleBank = pickOrganicTransitionForCell({
    floorTiles: [
      ['pathFill_0', 'pathCobble_0', 'pathFill_0'],
      ['pathFill_0', 'pathWater_1', 'pathFill_0'],
      ['pathFill_0', 'pathWater_1', 'pathFill_0'],
    ],
    tiles: empty3x3,
    x: 1,
    y: 1,
  });
  assert.deepEqual(cobbleBank, { key: 'transWaterCobbleBank', rotation: 0 });

  const lavaStoneBank = pickOrganicTransitionForCell({
    floorTiles: [
      ['pathFill_0', 'pathPaving_0', 'pathFill_0'],
      ['pathFill_0', 'pathLava_1', 'pathFill_0'],
      ['pathFill_0', 'pathLava_1', 'pathFill_0'],
    ],
    tiles: empty3x3,
    x: 1,
    y: 1,
  });
  assert.deepEqual(lavaStoneBank, { key: 'transLavaStoneBank', rotation: 0 });

  // Interior cobble cells never emit clashing legacy mud/debris squares (`cobble_9`, `debris_0`)
  for (let salt = 0; salt < 100; salt += 1) {
    const cobblePick = pickOrganicTransitionForCell({
      floorTiles: [
        ['pathCobble_0', 'pathCobble_0', 'pathCobble_0'],
        ['pathCobble_0', 'pathCobble_6', 'pathCobble_0'],
        ['pathCobble_0', 'pathCobble_0', 'pathCobble_0'],
      ],
      tiles: empty3x3,
      x: 1,
      y: 1,
      mapSalt: salt,
    });
    if (cobblePick) {
      assert.equal(cobblePick.key, 'transCobbleMossWeather');
    }
  }
});

test('adjacent roads and canals stop at closed terrain borders and connect only via edgeStairs or open railings', async () => {
  const {
    ORTHO_DIR_E,
    ORTHO_DIR_S,
    ORTHO_DIR_W,
    computeOrthoAutotileUpdates,
    computeOrthoBoardReconnectUpdates,
    getOrthoTilePorts,
  } = await import('./orthogonalAutotileAtlas');

  const floorTiles = [
    ['pathFill_0', 'pathFill_0', 'pathFill_0', 'pathFill_0'],
    ['pathDirt_0', 'pathDirt_0', 'pathDirt_0', 'pathDirt_0'],
    ['pathFill_0', 'pathFill_0', 'pathFill_0', 'pathFill_0'],
  ];
  const platformOverlays = [
    [null, null, null, null],
    [null, null, 'pathEdge_t_2_0', 'pathEdge_t_8_0'],
    [null, null, null, null],
  ];

  // Closed West curb at (2,1) with no edgeStairs blocks East<->West connection between (1,1) and (2,1)
  const blockedUpdates = computeOrthoBoardReconnectUpdates(floorTiles, undefined, {
    platformOverlays,
  });
  const blocked11 = blockedUpdates.find((u) => u.gx === 1 && u.gy === 1);
  const blocked21 = blockedUpdates.find((u) => u.gx === 2 && u.gy === 1);
  assert.ok(blocked11 && blocked21);
  assert.equal(getOrthoTilePorts(blocked11.key, blocked11.rotation) & ORTHO_DIR_E, 0, 'Outside dirt at (1,1) caps cleanly at closed border');
  assert.equal(getOrthoTilePorts(blocked21.key, blocked21.rotation) & ORTHO_DIR_W, 0, 'Terrace dirt at (2,1) caps cleanly inside closed West curb');

  // Opening edgeStairs West on (2,1) connects (1,1) <-> (2,1) through the stair doorway
  const stairUpdates = computeOrthoBoardReconnectUpdates(floorTiles, undefined, {
    platformOverlays,
    edgeStairs: [
      [null, null, null, null],
      [null, null, ORTHO_DIR_W, null],
      [null, null, null, null],
    ],
  });
  const stair11 = stairUpdates.find((u) => u.gx === 1 && u.gy === 1);
  const stair21 = stairUpdates.find((u) => u.gx === 2 && u.gy === 1);
  assert.ok(stair11 && stair21);
  assert.equal(getOrthoTilePorts(stair11.key, stair11.rotation) & ORTHO_DIR_E, ORTHO_DIR_E, 'Outside dirt at (1,1) connects East through edgeStairs');
  assert.equal(getOrthoTilePorts(stair21.key, stair21.rotation) & ORTHO_DIR_W, ORTHO_DIR_W, 'Terrace dirt at (2,1) connects West through edgeStairs');

  // Closed curb stops water too, while vertical pathBridge_0 (N|S railings closed E|W) lets water flow underneath
  const waterFloors = [
    ['pathFill_0', 'pathFill_0', 'pathFill_0'],
    ['pathWater_0', 'pathWater_0', 'pathWater_0'],
    ['pathFill_0', 'pathFill_0', 'pathFill_0'],
  ];
  const closedWaterOverlays = [
    [null, null, null],
    [null, null, 'pathEdge_t_2_0'],
    [null, null, null],
  ];
  const blockedWater = computeOrthoAutotileUpdates(waterFloors, 1, 1, 'water', undefined, {
    platformOverlays: closedWaterOverlays,
  });
  const waterBlockedCenter = blockedWater.find((u) => u.gx === 1 && u.gy === 1);
  assert.ok(waterBlockedCenter);
  assert.equal(getOrthoTilePorts(waterBlockedCenter.key, waterBlockedCenter.rotation) & ORTHO_DIR_E, 0, 'Water stops at closed terrain border');

  const bridgeWater = computeOrthoAutotileUpdates(waterFloors, 1, 1, 'water', undefined, {
    platformOverlays: [
      [null, null, null],
      [null, 'pathBridge_0', null],
      [null, null, null],
    ],
  });
  const waterUnderBridge = bridgeWater.find((u) => u.gx === 1 && u.gy === 1);
  assert.ok(waterUnderBridge);
  assert.equal(getOrthoTilePorts(waterUnderBridge.key, waterUnderBridge.rotation) & (ORTHO_DIR_E | ORTHO_DIR_W), ORTHO_DIR_E | ORTHO_DIR_W, 'Water flows underneath perpendicular bridge railings');

  // Dry dirt stops at closed railing of vertical pathWoodStairs_0 (E|W closed) and connects at open North entrance
  const stairRoadFloors = [
    ['pathFill_0', 'pathDirt_0', 'pathFill_0'],
    ['pathDirt_0', 'pathWoodStairs_0', 'pathFill_0'],
    ['pathFill_0', 'pathDirt_0', 'pathFill_0'],
  ];
  const stairRoadUpdates = computeOrthoBoardReconnectUpdates(stairRoadFloors);
  const northEntrance = stairRoadUpdates.find((u) => u.gx === 1 && u.gy === 0);
  const westRailing = stairRoadUpdates.find((u) => u.gx === 0 && u.gy === 1);
  assert.ok(northEntrance && westRailing);
  assert.equal(getOrthoTilePorts(northEntrance.key, northEntrance.rotation) & ORTHO_DIR_S, ORTHO_DIR_S, 'North dirt connects South into open pathWoodStairs_0');
  assert.equal(getOrthoTilePorts(westRailing.key, westRailing.rotation) & ORTHO_DIR_E, 0, 'West dirt caps cleanly at closed pathWoodStairs_0 railing');
});

test('getSeamlessTerrainCacheKey respects closed terrain borders and opens seams only through edgeStairs', async () => {
  const { ORTHO_DIR_S } = await import('./orthogonalAutotileAtlas');
  const { getLogicalTerrainSurface, getSeamlessTerrainCacheKey } = await import('./floorSpriteRegistry');
  const tiles = [
    [TileType.EMPTY, TileType.EMPTY, TileType.EMPTY],
    [TileType.EMPTY, TileType.EMPTY, TileType.EMPTY],
    [TileType.EMPTY, TileType.EMPTY, TileType.EMPTY],
  ];
  const floorTiles = [
    ['pathFill_0', 'pathPaving_0', 'pathFill_0'],
    ['pathDirt_0', 'pathCobble_6', 'pathPaving_0'],
    ['pathFill_0', 'pathFill_0', 'pathFill_0'],
  ];
  const platformOverlays = [
    [null, 'pathEdge_t_2_0', null],
    [null, null, null],
    [null, null, null],
  ];

  // Underlying logical surface at (1,0) remains paving while closed curb suppresses cross-edge blending
  assert.equal(getLogicalTerrainSurface(floorTiles, platformOverlays, tiles, undefined, 1, 0), 'paving');
  // Bridges do block surface bleeding
  assert.equal(
    getLogicalTerrainSurface(
      floorTiles,
      [
        [null, 'pathBridge_0', null],
        [null, null, null],
        [null, null, null],
      ],
      tiles,
      undefined,
      1,
      0
    ),
    null
  );

  // Without edgeStairs, North cN stays '-' while open East still reports paving:stone
  const blockedNorthKey = getSeamlessTerrainCacheKey({
    floorTiles,
    platformOverlays,
    tiles,
    x: 1,
    y: 1,
    floorTheme: 'stone',
  });
  assert.ok(blockedNorthKey && blockedNorthKey.includes('|-,' + 'paving:stone,-,dirt:stone|'));

  // With edgeStairs opening South on (1,0), North cN opens and blends paving:stone across the stair
  const stairNorthKey = getSeamlessTerrainCacheKey({
    floorTiles,
    platformOverlays,
    edgeStairs: [
      [null, ORTHO_DIR_S, null],
      [null, null, null],
      [null, null, null],
    ],
    tiles,
    x: 1,
    y: 1,
    floorTheme: 'stone',
  });
  assert.ok(stairNorthKey && stairNorthKey.includes('|paving:stone,paving:stone,-,dirt:stone|'));

  // Cross-biome border between identical cobble tiles emits a biome-transition cache key
  const crossBiomeKey = getSeamlessTerrainCacheKey({
    floorTiles: [
      ['pathCobble_0', 'pathCobble_0', 'pathCobble_0'],
      ['pathCobble_0', 'pathCobble_6', 'pathCobble_0'],
      ['pathCobble_0', 'pathCobble_0', 'pathCobble_0'],
    ],
    floorThemes: [
      ['stone', 'ice', 'stone'],
      ['stone', 'stone', 'stone'],
      ['stone', 'stone', 'stone'],
    ],
    tiles,
    x: 1,
    y: 1,
    floorTheme: 'stone',
  });
  assert.ok(crossBiomeKey && crossBiomeKey.includes('cobble:ice'));
});

test('1-tile horizontal canal keeps grassy shores and dirt/cobble tiles do not emit duplicate inverted border seams', async () => {
  const { pickOrthoGrassKey } = await import('./orthogonalAutotileAtlas');
  const { getSeamlessTerrainCacheKey } = await import('./floorSpriteRegistry');
  const empty3x3 = [
    [TileType.EMPTY, TileType.EMPTY, TileType.EMPTY],
    [TileType.EMPTY, TileType.EMPTY, TileType.EMPTY],
    [TileType.EMPTY, TileType.EMPTY, TileType.EMPTY],
  ];

  // 1-tile horizontal canal (pathWater_0 open E|W) bordered by dirt on South shore
  // must NOT emit transWaterDirtBank (keeps grassy shore consistent with adjacent water caps)
  const hCanalPick = pickOrganicTransitionForCell({
    floorTiles: [
      ['pathFill_0', 'pathFill_0', 'pathFill_0'],
      ['pathWater_cap_w', 'pathWater_0', 'pathWater_cap_e'],
      ['pathDirt_0', 'pathDirt_0', 'pathDirt_0'],
    ],
    tiles: empty3x3,
    x: 1,
    y: 1,
  });
  assert.equal(hCanalPick, null);

  // Also 1-tile horizontal canal touching paving on its closed South grass shore must NOT slap a bank cliff
  const hCanalClosedPavingPick = pickOrganicTransitionForCell({
    floorTiles: [
      ['pathFill_0', 'pathFill_0', 'pathFill_0'],
      ['pathWater_cap_w', 'pathWater_0', 'pathWater_cap_e'],
      ['pathPaving_0', 'pathPaving_0', 'pathPaving_0'],
    ],
    tiles: empty3x3,
    x: 1,
    y: 1,
  });
  assert.equal(hCanalClosedPavingPick, null);

  // Dirt/cobble tiles adjacent to paving/dirt must NOT emit duplicate inverted transPavingDirt / transCobbleDirt
  for (let salt = 0; salt < 20; salt++) {
    const dirtNextToPaving = pickOrganicTransitionForCell({
      floorTiles: [
        ['pathFill_0', 'pathPaving_0', 'pathFill_0'],
        ['pathDirt_0', 'pathDirt_0', 'pathDirt_0'],
        ['pathFill_0', 'pathFill_0', 'pathFill_0'],
      ],
      tiles: empty3x3,
      x: 1,
      y: 1,
      mapSalt: salt,
    });
    assert.notEqual(dirtNextToPaving?.key, 'transPavingDirt');
    assert.notEqual(dirtNextToPaving?.key, 'transCobbleDirt');

    const cobbleNextToDirt = pickOrganicTransitionForCell({
      floorTiles: [
        ['pathFill_0', 'pathDirt_0', 'pathFill_0'],
        ['pathCobble_0', 'pathCobble_0', 'pathCobble_0'],
        ['pathFill_0', 'pathFill_0', 'pathFill_0'],
      ],
      tiles: empty3x3,
      x: 1,
      y: 1,
      mapSalt: salt,
    });
    assert.notEqual(cobbleNextToDirt?.key, 'transCobbleDirt');
  }

  // Harmonized ortho grass filler only picks between pathFill_0 and pathFill_1
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      const k = pickOrthoGrassKey(x, y);
      assert.ok(k === 'pathFill_0' || k === 'pathFill_1', `Unexpected ortho grass fill key: ${k}`);
    }
  }

  // Solid dirt fill touching grass (`pathFill_0`) or water emits grass-shore blending tag cleanly
  const solidFillNextToGrassKey = getSeamlessTerrainCacheKey({
    floorTiles: [
      ['pathFill_0', 'pathWater_0', 'pathFill_0'],
      ['pathFill_0', 'pathFill_4', 'pathFill_0'],
      ['pathFill_0', 'pathFill_4', 'pathFill_0'],
    ],
    tiles: empty3x3,
    x: 1,
    y: 1,
    floorTheme: 'stone',
  });
  assert.ok(solidFillNextToGrassKey && solidFillNextToGrassKey.includes('grass:stone'));
});

test('all 30 transition keys, all 8 floorTileset categories, and ortho keys round-trip through Firestore v3, BMB1:, and JSON', async () => {
  const { createDefaultCustomMap } = await import('../game/mapEditor');
  const {
    decodeCustomMapFromFirestore,
    decodeMapShareCode,
    encodeCustomMapForFirestore,
    encodeMapShareCode,
    exportMapToJson,
    importMapFromJson,
  } = await import('../game/mapSerializer');
  const { FLOOR_TILE_CATEGORIES, getFloorTileRegionsByCategory } = await import('./floorTilesetAtlas');
  type AnyFloorTileKey = import('./floorSpriteRegistry').AnyFloorTileKey;

  assert.equal(FLOOR_TILE_CATEGORIES.length, 8);
  const sampleFloorKeys = FLOOR_TILE_CATEGORIES.flatMap((cat) => {
    const regions = getFloorTileRegionsByCategory(cat.id);
    assert.ok(regions.length > 0, `Expected regions for category ${cat.id}`);
    return regions.map((r) => r.key);
  });
  const transitionKeys = TERRAIN_TRANSITION_REGIONS.map((r) => r.key);
  const orthoSamples: AnyFloorTileKey[] = ['pathFill_0', 'pathDirt_0', 'pathCobble_0', 'pathPaving_0', 'pathWater_0', 'pathLava_0'];
  const allKeys: AnyFloorTileKey[] = [...transitionKeys, ...sampleFloorKeys, ...orthoSamples];

  const base = createDefaultCustomMap(15, 13);
  const cols = base.width;
  let idx = 0;
  for (let y = 1; y < base.height - 1 && idx < allKeys.length; y += 1) {
    for (let x = 1; x < cols - 1 && idx < allKeys.length; x += 1) {
      base.floorTiles[y][x] = allKeys[idx];
      idx += 1;
    }
  }
  assert.equal(idx, allKeys.length, 'Expected test map to fit every transition, floor, and ortho key');

  const fsPayload = encodeCustomMapForFirestore(base);
  const fromFs = decodeCustomMapFromFirestore(fsPayload);
  assert.ok(fromFs, 'Firestore v3 decode failed for transition/floor/ortho keys');

  const shareCode = encodeMapShareCode(base);
  assert.ok(shareCode.startsWith('BMB1:'));
  const fromShare = decodeMapShareCode(shareCode);
  assert.ok(fromShare, 'BMB1 share code decode failed for transition/floor/ortho keys');

  const jsonRaw = exportMapToJson(base);
  const fromJson = importMapFromJson(jsonRaw);
  assert.ok(fromJson, 'JSON round-trip failed for transition/floor/ortho keys');

  let verifyIdx = 0;
  for (let y = 1; y < base.height - 1 && verifyIdx < allKeys.length; y += 1) {
    for (let x = 1; x < cols - 1 && verifyIdx < allKeys.length; x += 1) {
      const expected = allKeys[verifyIdx];
      assert.equal(fromFs.floorTiles[y][x], expected);
      assert.equal(fromShare.floorTiles[y][x], expected);
      assert.equal(fromJson.floorTiles[y][x], expected);
      verifyIdx += 1;
    }
  }
});

test('transGrassDirt_corner aligns its open E|S ports and rotations across all four dirt road corners', async () => {
  const { getTransitionConnectMaskForFamily } = await import('./terrainTransitionsAtlas');
  const { ORTHO_DIR_N, ORTHO_DIR_E, ORTHO_DIR_S, ORTHO_DIR_W } = await import('./orthogonalAutotileAtlas');
  const empty3x3 = [
    [TileType.EMPTY, TileType.EMPTY, TileType.EMPTY],
    [TileType.EMPTY, TileType.EMPTY, TileType.EMPTY],
    [TileType.EMPTY, TileType.EMPTY, TileType.EMPTY],
  ];

  const cases: Array<{
    grid: string[][];
    rotations?: number[][];
    expectedRot: number;
    expectedPorts: number;
    label: string;
  }> = [
    {
      label: 'E|S (pathDirt_2)',
      grid: [
        ['pathFill_0', 'pathFill_0', 'pathFill_0'],
        ['pathFill_0', 'pathDirt_2', 'pathDirt_0'],
        ['pathFill_0', 'pathDirt_1', 'pathFill_0'],
      ],
      expectedRot: 0,
      expectedPorts: ORTHO_DIR_E | ORTHO_DIR_S,
    },
    {
      label: 'S|W (pathDirt_3)',
      grid: [
        ['pathFill_0', 'pathFill_0', 'pathFill_0'],
        ['pathDirt_0', 'pathDirt_3', 'pathFill_0'],
        ['pathFill_0', 'pathDirt_1', 'pathFill_0'],
      ],
      expectedRot: 1,
      expectedPorts: ORTHO_DIR_S | ORTHO_DIR_W,
    },
    {
      label: 'N|W (pathDirt_4)',
      grid: [
        ['pathFill_0', 'pathDirt_1', 'pathFill_0'],
        ['pathDirt_0', 'pathDirt_4', 'pathFill_0'],
        ['pathFill_0', 'pathFill_0', 'pathFill_0'],
      ],
      expectedRot: 2,
      expectedPorts: ORTHO_DIR_N | ORTHO_DIR_W,
    },
    {
      label: 'N|E (pathDirt_4@r1)',
      grid: [
        ['pathFill_0', 'pathDirt_1', 'pathFill_0'],
        ['pathFill_0', 'pathDirt_4', 'pathDirt_0'],
        ['pathFill_0', 'pathFill_0', 'pathFill_0'],
      ],
      rotations: [
        [0, 0, 0],
        [0, 1, 0],
        [0, 0, 0],
      ],
      expectedRot: 3,
      expectedPorts: ORTHO_DIR_N | ORTHO_DIR_E,
    },
  ];

  for (const c of cases) {
    assert.equal(
      getTransitionConnectMaskForFamily('dirt', 'transGrassDirt_corner', c.expectedRot),
      c.expectedPorts,
      `Connect mask mismatch for ${c.label}`
    );
    let sawCorner = false;
    for (let salt = 0; salt < 40; salt++) {
      const pick = pickOrganicTransitionForCell({
        floorTiles: c.grid,
        floorRotations: c.rotations,
        tiles: empty3x3,
        x: 1,
        y: 1,
        mapSalt: salt,
      });
      if (pick?.key === 'transGrassDirt_corner') {
        assert.equal(pick.rotation, c.expectedRot, `Rotation mismatch for ${c.label}`);
        sawCorner = true;
      }
    }
    assert.equal(sawCorner, true, `Expected transGrassDirt_corner for ${c.label}`);
  }
});

test('transition audit v3: respects tile rotations, solid pathFill neighbors, single-neighbor seams, oriented moss, and pathBlend_0 preservation', async () => {
  const { computeOrthoBoardReconnectUpdates, computeOrthoNeighborsRefresh } = await import('./orthogonalAutotileAtlas');
  const { getSeamlessTerrainCacheKey } = await import('./floorSpriteRegistry');
  const { generateBiomeFloorLayers } = await import('../game/mapBiomeGenerator');
  const { createDefaultCustomMap, applyMapShapePreset } = await import('../game/mapEditor');

  const empty3x3 = [
    [TileType.EMPTY, TileType.EMPTY, TileType.EMPTY],
    [TileType.EMPTY, TileType.EMPTY, TileType.EMPTY],
    [TileType.EMPTY, TileType.EMPTY, TileType.EMPTY],
  ];

  // 1. Rotated pathDirt_0@1 (vertical N|S) emits vertical transGrassDirt_edge (rot 1 or 3), never horizontal (0/2)
  let sawVertEdge = false;
  for (let salt = 0; salt < 40; salt++) {
    const pick = pickOrganicTransitionForCell({
      floorTiles: [
        ['pathFill_0', 'pathDirt_1', 'pathFill_0'],
        ['pathFill_0', 'pathDirt_0', 'pathFill_0'],
        ['pathFill_0', 'pathDirt_1', 'pathFill_0'],
      ],
      floorRotations: [
        [0, 0, 0],
        [0, 1, 0],
        [0, 0, 0],
      ],
      tiles: empty3x3,
      x: 1,
      y: 1,
      mapSalt: salt,
    });
    if (pick) {
      assert.equal(pick.key, 'transGrassDirt_edge');
      assert.ok(pick.rotation === 1 || pick.rotation === 3, `Expected vertical edge rot 1/3, got ${pick.rotation}`);
      sawVertEdge = true;
    }
  }
  assert.equal(sawVertEdge, true);

  // 2. Unrotated pathDirt_4@0 (ports N|W) with N|E neighbors returns null (no mismatched cut corner)
  for (let salt = 0; salt < 40; salt++) {
    const mismatch = pickOrganicTransitionForCell({
      floorTiles: [
        ['pathFill_0', 'pathDirt_1', 'pathFill_0'],
        ['pathFill_0', 'pathDirt_4', 'pathDirt_0'],
        ['pathFill_0', 'pathFill_0', 'pathFill_0'],
      ],
      tiles: empty3x3,
      x: 1,
      y: 1,
      mapSalt: salt,
    });
    assert.equal(mismatch, null);
  }

  // 3. Multi-different-neighbor paving cell (cobble W + dirt S) returns null instead of single-side seam
  for (let salt = 0; salt < 40; salt++) {
    const multi = pickOrganicTransitionForCell({
      floorTiles: [
        ['pathFill_0', 'pathPaving_1', 'pathFill_0'],
        ['pathCobble_0', 'pathPaving_6', 'pathPaving_0'],
        ['pathFill_0', 'pathDirt_1', 'pathFill_0'],
      ],
      tiles: empty3x3,
      x: 1,
      y: 1,
      mapSalt: salt,
    });
    assert.equal(multi, null);
  }

  // 4. Solid pathFill_4 (dirt) on South of wide paving blocks transPavingGrassEdge and supports liquid banks on pathFill_9
  for (let salt = 0; salt < 40; salt++) {
    const pavingNextToFillDirt = pickOrganicTransitionForCell({
      floorTiles: [
        ['pathFill_8', 'pathFill_8', 'pathFill_8'],
        ['pathFill_8', 'pathFill_8', 'pathFill_8'],
        ['pathFill_8', 'pathFill_4', 'pathFill_8'],
      ],
      tiles: empty3x3,
      x: 1,
      y: 1,
      mapSalt: salt,
    });
    assert.notEqual(pavingNextToFillDirt?.key, 'transPavingGrassEdge');
  }

  const waterFillBank = pickOrganicTransitionForCell({
    floorTiles: [
      ['pathFill_0', 'pathFill_8', 'pathFill_0'],
      ['pathFill_9', 'pathFill_9', 'pathFill_9'],
      ['pathFill_9', 'pathFill_9', 'pathFill_9'],
    ],
    tiles: empty3x3,
    x: 1,
    y: 1,
  });
  assert.deepEqual(waterFillBank, { key: 'transWaterStoneBank', rotation: 0 });

  // 5. Narrow T-junction pathPaving_5/6 never receives a deep grass-bite transPavingGrassEdge notch
  for (let salt = 0; salt < 40; salt++) {
    const tj = pickOrganicTransitionForCell({
      floorTiles: [
        ['pathFill_0', 'pathPaving_1', 'pathFill_0'],
        ['pathPaving_0', 'pathPaving_5', 'pathPaving_0'],
        ['pathFill_0', 'pathFill_0', 'pathFill_0'],
      ],
      tiles: empty3x3,
      x: 1,
      y: 1,
      mapSalt: salt,
    });
    assert.equal(tj, null);
  }

  // 6. Oriented transPavingCornerMoss points straight at the sole missing diagonal corner (NE -> rot 2)
  let sawMoss = false;
  for (let salt = 0; salt < 40; salt++) {
    const moss = pickOrganicTransitionForCell({
      floorTiles: [
        ['pathFill_8', 'pathFill_8', 'pathFill_0'],
        ['pathFill_8', 'pathFill_8', 'pathFill_8'],
        ['pathFill_8', 'pathFill_8', 'pathFill_8'],
      ],
      tiles: empty3x3,
      x: 1,
      y: 1,
      mapSalt: salt,
    });
    if (moss?.key === 'transPavingCornerMoss') {
      assert.equal(moss.rotation, 2, 'Expected NE missing corner moss at rotation 2');
      sawMoss = true;
    }
  }
  assert.equal(sawMoss, true);

  // 7. pathBlend_0 rotation is preserved in both reconnect and neighbor refresh passes
  const blendGrid = [
    ['pathFill_0', 'pathDirt_1', 'pathFill_0'],
    ['pathFill_0', 'pathBlend_0', 'pathFill_0'],
    ['pathFill_0', 'pathCobble_1', 'pathFill_0'],
  ];
  const blendRots = [
    [0, 0, 0],
    [0, 1, 0],
    [0, 0, 0],
  ];
  const reconnectBlend = computeOrthoBoardReconnectUpdates(blendGrid, undefined, { floorRotations: blendRots });
  const blendCenter = reconnectBlend.find((u) => u.gx === 1 && u.gy === 1);
  assert.deepEqual(blendCenter && { key: blendCenter.key, rotation: blendCenter.rotation }, {
    key: 'pathBlend_0',
    rotation: 1,
  });

  const refreshBlend = computeOrthoNeighborsRefresh(blendGrid, 1, 0, undefined, { floorRotations: blendRots });
  const refreshCenter = refreshBlend.find((u) => u.gx === 1 && u.gy === 1);
  assert.deepEqual(refreshCenter && { key: refreshCenter.key, rotation: refreshCenter.rotation }, {
    key: 'pathBlend_0',
    rotation: 1,
  });

  // Side-aware cache key sees cobble on East side of pathBlend_0@0 and dirt on West side
  const cobbleEastOfBlend = getSeamlessTerrainCacheKey({
    floorTiles: [['pathDirt_0', 'pathBlend_0', 'pathCobble_0']],
    floorRotations: [[0, 0, 0]],
    tiles: [[TileType.EMPTY, TileType.EMPTY, TileType.EMPTY]],
    x: 2,
    y: 0,
    floorTheme: 'stone',
  });
  assert.ok(cobbleEastOfBlend && cobbleEastOfBlend.includes('|-,-,-,-|'), `Expected seamless cobble side next to pathBlend_0@0, got ${cobbleEastOfBlend}`);

  // 8. generateBiomeFloorLayers output matches computeOrthoBoardReconnectUpdates with 0 diffs
  for (const style of ['mixed', 'classic', 'terrace_garden', 'oasis_bridges', 'ruins'] as const) {
    const arena = applyMapShapePreset(createDefaultCustomMap(23, 19), 'cross');
    const layers = generateBiomeFloorLayers(arena.tiles, arena.voidMask, style, `parity-${style}-cross`, {
      hazardKind: 'mixed',
    });
    const updates = computeOrthoBoardReconnectUpdates(layers.floorTiles, arena.voidMask, {
      isBlockedCell: (x, y) => arena.tiles[y]?.[x] === TileType.WALL,
      floorRotations: layers.floorRotations,
      platformOverlays: layers.platformOverlays,
      edgeStairs: layers.edgeStairs,
    });
    for (const u of updates) {
      assert.equal(
        layers.floorTiles[u.gy][u.gx],
        u.key,
        `Key drift in ${style} at (${u.gx},${u.gy}): ${layers.floorTiles[u.gy][u.gx]} !== ${u.key}`
      );
      assert.equal(
        ((layers.floorRotations[u.gy][u.gx] ?? 0) % 4 + 4) % 4,
        u.rotation,
        `Rot drift in ${style} at (${u.gx},${u.gy})`
      );
    }
  }
});




