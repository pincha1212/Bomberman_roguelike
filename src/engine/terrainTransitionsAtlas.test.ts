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
  TRANSITION_TILESET_HEIGHT,
  TRANSITION_TILESET_WIDTH,
  TRANSITION_TILE_CATEGORIES,
  getTransitionTileRegionsByCategory,
  isTransitionTileKey,
  pickOrganicTransitionForCell,
  resolveRealLiquidCapOverride,
} from './terrainTransitionsAtlas';

test('TERRAIN_TRANSITION_REGIONS defines 22 unique in-bounds real transition sprites across 4 categories', () => {
  assert.equal(TRANSITION_TILE_CATEGORIES.length, 4);
  assert.equal(TERRAIN_TRANSITION_REGIONS.length, 22);
  const seen = new Set<string>();
  for (const r of TERRAIN_TRANSITION_REGIONS) {
    assert.ok(!seen.has(r.key), `Duplicate transition key: ${r.key}`);
    seen.add(r.key);
    assert.equal(isTransitionTileKey(r.key), true);
    assert.ok(r.label.trim().length > 0, `Missing label for ${r.key}`);
    assert.ok(r.x >= 0 && r.y >= 0 && r.w > 0 && r.h > 0, `Invalid rect for ${r.key}`);
    assert.ok(
      r.x + r.w <= TRANSITION_TILESET_WIDTH && r.y + r.h <= TRANSITION_TILESET_HEIGHT,
      `Out-of-bounds rect for ${r.key}`
    );
  }
  const catTotal = TRANSITION_TILE_CATEGORIES.reduce(
    (sum, cat) => sum + getTransitionTileRegionsByCategory(cat.id).length,
    0
  );
  assert.equal(catTotal, 22);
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

test('pickOrganicTransitionForCell skips cross-terrace neighbors and classifies corridor-contained transitions accurately', async () => {
  const { isSelfContainedCorridorTransition } = await import('./terrainTransitionsAtlas');
  assert.equal(isSelfContainedCorridorTransition('transGrassDirt_edge'), true);
  assert.equal(isSelfContainedCorridorTransition('transGrassDirt_corner'), true);
  assert.equal(isSelfContainedCorridorTransition('transDirtPebbles'), true);
  assert.equal(isSelfContainedCorridorTransition('transWaterCap_n'), true);
  assert.equal(isSelfContainedCorridorTransition('transCobblePaving'), false);
  assert.equal(isSelfContainedCorridorTransition('transPavingDirt'), false);
  assert.equal(isSelfContainedCorridorTransition('transWaterStoneBank'), false);
  assert.equal(isSelfContainedCorridorTransition('transMossCracks'), false);

  const empty3x3 = [
    [TileType.EMPTY, TileType.EMPTY, TileType.EMPTY],
    [TileType.EMPTY, TileType.EMPTY, TileType.EMPTY],
    [TileType.EMPTY, TileType.EMPTY, TileType.EMPTY],
  ];

  // Lower paving at (1,1) touching cobble ONLY inside a raised terrace at (0,1) must NOT emit transCobblePaving across the curb
  const pickAcrossTerrace = pickOrganicTransitionForCell({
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
  assert.notEqual(pickAcrossTerrace?.key, 'transCobblePaving');
});

test('adjacent roads or canals separated by a terrace or terrain border do not connect across the curb', async () => {
  const {
    ORTHO_DIR_E,
    ORTHO_DIR_W,
    computeOrthoAutotileUpdates,
    computeOrthoBoardReconnectUpdates,
    computeOrthoNeighborsRefresh,
    getOrthoTilePorts,
  } = await import('./orthogonalAutotileAtlas');

  // Row y=1: left (0,1) & (1,1) are outside dirt; right (2,1) & (3,1) sit inside an edgeTerrace plateau with dirt floor.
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

  const reconnectUpdates = computeOrthoBoardReconnectUpdates(floorTiles, undefined, {
    platformOverlays,
  });
  const tile11 = reconnectUpdates.find((u) => u.gx === 1 && u.gy === 1);
  const tile21 = reconnectUpdates.find((u) => u.gx === 2 && u.gy === 1);
  assert.ok(tile11 && tile21);
  assert.equal(getOrthoTilePorts(tile11.key, tile11.rotation) & ORTHO_DIR_E, 0, 'Outside dirt at (1,1) must not open East into terrace');
  assert.equal(getOrthoTilePorts(tile11.key, tile11.rotation) & ORTHO_DIR_W, ORTHO_DIR_W, 'Outside dirt at (1,1) stays connected West');
  assert.equal(getOrthoTilePorts(tile21.key, tile21.rotation) & ORTHO_DIR_W, 0, 'Terrace dirt at (2,1) must not open West across terrace curb');
  assert.equal(getOrthoTilePorts(tile21.key, tile21.rotation) & ORTHO_DIR_E, ORTHO_DIR_E, 'Terrace dirt at (2,1) stays connected East inside plateau');

  // Painting water at (1,1) next to terrace water at (2,1) keeps both canals separated across the terrace curb
  const waterFloors = [
    ['pathFill_0', 'pathFill_0', 'pathFill_0'],
    ['pathWater_0', 'pathWater_0', 'pathWater_0'],
    ['pathFill_0', 'pathFill_0', 'pathFill_0'],
  ];
  const waterOverlays = [
    [null, null, null],
    [null, null, 'pathEdge_8'],
    [null, null, null],
  ];
  const placeWater = computeOrthoAutotileUpdates(waterFloors, 1, 1, 'water', undefined, {
    platformOverlays: waterOverlays,
  });
  const waterCenter = placeWater.find((u) => u.gx === 1 && u.gy === 1);
  assert.ok(waterCenter);
  assert.equal(getOrthoTilePorts(waterCenter.key, waterCenter.rotation) & ORTHO_DIR_E, 0, 'Water at (1,1) must not connect into raised edge at (2,1)');

  // Refreshing neighbors around an edge border respects edgeStairs when explicitly opened
  const stairReconnect = computeOrthoNeighborsRefresh(floorTiles, 2, 1, undefined, {
    platformOverlays,
    edgeStairs: [
      [0, 0, 0, 0],
      [0, 0, ORTHO_DIR_W, 0],
      [0, 0, 0, 0],
    ],
  });
  const tile11WithStair = stairReconnect.find((u) => u.gx === 1 && u.gy === 1);
  assert.ok(tile11WithStair);
  assert.equal(
    getOrthoTilePorts(tile11WithStair.key, tile11WithStair.rotation) & ORTHO_DIR_E,
    ORTHO_DIR_E,
    'Explicit edgeStairs West opening at (2,1) should allow road connection across that doorway'
  );
});


