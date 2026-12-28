import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  type OrthoTileKey,
  ORTHO_CATEGORY_QUICK_FILLS,
  ORTHO_CORNER_NE,
  ORTHO_CORNER_NW,
  ORTHO_CORNER_SE,
  ORTHO_CORNER_SW,
  ORTHO_DIR_E,
  ORTHO_DIR_N,
  ORTHO_DIR_S,
  ORTHO_DIR_W,
  ORTHO_TILESET_ASSET_PATH,
  ORTHO_TILESET_REGIONS,
  ORTHO_TILESET_SHEET_HEIGHT,
  ORTHO_TILESET_SHEET_WIDTH,
  ORTHO_TILE_CATEGORIES,
  BRIDGE_ORTHO_TILE_SPECS,
  EDGE_ORTHO_TILE_SPECS,
  ROAD_CAP_SPECS,
  STAIRS_ORTHO_TILE_SPECS,
  WIDE_ORTHO_TILE_SPECS,
  areOrthoFamiliesCompatible,
  buildEffectivePlatformGrid,
  canonicalizePlatformOverlayKey,
  computeOrthoAutotileUpdates,
  computeOrthoBoardReconnectUpdates,
  computeOrthoCornerMask,
  computeOrthoMask,
  computeOrthoNeighborRefreshAfterClear,
  computeOrthoNeighborsRefresh,
  getOrthoFamilyFromKey,
  getOrthoTilePorts,
  getOrthoTileRegion,
  getOrthoTileRegionsByCategory,
  getStairsCompositeFloorRole,
  isAnyStairsFloorKey,
  isEdgeAutotileFamily,
  isPreservableEdgeKey,
  isPreservableOverlayKey,
  isWoodStairsFloorKey,
  isBridgeFloorKey,
  isHazardousFloorKey,
  isWaterSurfaceKey,
  isLavaSurfaceKey,
  isWalkableCrossingKey,
  isOrthoStraightKey,
  isOrthoTileKey,
  isOrthoTransparentOverlay,
  isRailedPlatformKey,
  isStairsFloorKey,
  pickOrthoCobbleKey,
  pickOrthoDirtKey,
  pickOrthoGrassKey,
  pickOrthoLavaKey,
  pickOrthoPavingKey,
  pickOrthoWaterKey,
  resolveOrthoAutotile,
  resolveOrthoBlobAutotile,
  rotateOrthoMask,
  sanitizeOrthoCornerMask,
  type OrthoAutotileFamily,
} from './orthogonalAutotileAtlas';

test('orthogonal autotile asset exists in public directory', () => {
  const absPath = path.resolve('public', ORTHO_TILESET_ASSET_PATH);
  assert.equal(fs.existsSync(absPath), true, `Missing asset: ${absPath}`);
});

test('defines 114 unique tiles across 10 categories (100 non-overlapping/recolored connectors + 14 fills)', () => {
  assert.equal(ORTHO_TILE_CATEGORIES.length, 10);
  assert.equal(ORTHO_TILESET_REGIONS.length, 114);

  const seenKeys = new Set<string>();
  const directConnectors = ORTHO_TILESET_REGIONS.filter((r) => r.category !== 'pathFill');
  assert.equal(directConnectors.length, 100);

  for (const r of ORTHO_TILESET_REGIONS) {
    assert.equal(seenKeys.has(r.key), false, `Duplicate key: ${r.key}`);
    seenKeys.add(r.key);
    assert.equal(isOrthoTileKey(r.key), true);
    assert.ok(r.x >= 0 && r.y >= 0 && r.w > 0 && r.h > 0);
    assert.ok(r.x + r.w <= ORTHO_TILESET_SHEET_WIDTH, `${r.key} exceeds width`);
    assert.ok(r.y + r.h <= ORTHO_TILESET_SHEET_HEIGHT, `${r.key} exceeds height`);
    if (r.compositeStrips) {
      for (const s of r.compositeStrips) {
        assert.ok(s.sx >= 0 && s.sy >= 0 && s.sw > 0 && s.sh > 0);
        assert.ok(s.sx + s.sw <= ORTHO_TILESET_SHEET_WIDTH, `${r.key} strip exceeds width`);
        assert.ok(s.sy + s.sh <= ORTHO_TILESET_SHEET_HEIGHT, `${r.key} strip exceeds height`);
      }
    }
  }

  const physicalConnectors = directConnectors.filter((r) => r.category !== 'pathLava');
  for (let i = 0; i < physicalConnectors.length; i++) {
    const r = physicalConnectors[i];
    assert.equal(r.w, 140);
    assert.equal(r.h, 140);
    for (let j = i + 1; j < physicalConnectors.length; j++) {
      const o = physicalConnectors[j];
      const overlapX = r.x < o.x + o.w && r.x + r.w > o.x;
      const overlapY = r.y < o.y + o.h && r.y + r.h > o.y;
      assert.equal(overlapX && overlapY, false, `${r.key} overlaps ${o.key}`);
    }
  }

  for (const cat of ORTHO_TILE_CATEGORIES) {
    const expected = cat.id === 'pathBridge' ? cat.count + 2 : cat.count;
    assert.equal(getOrthoTileRegionsByCategory(cat.id).length, expected);
  }
  for (const quickKeys of Object.values(ORTHO_CATEGORY_QUICK_FILLS)) {
    for (const key of quickKeys ?? []) {
      assert.equal(isOrthoTileKey(key), true, `Invalid quick fill key: ${key}`);
    }
  }
  for (let i = 0; i < 20; i++) {
    assert.equal(isOrthoTileKey(pickOrthoGrassKey(i, i * 2)), true);
    assert.equal(isOrthoTileKey(pickOrthoDirtKey(i, i * 3)), true);
    assert.equal(isOrthoTileKey(pickOrthoCobbleKey(i, i * 5)), true);
    assert.equal(isOrthoTileKey(pickOrthoPavingKey()), true);
    assert.equal(isOrthoTileKey(pickOrthoWaterKey(i, i * 7)), true);
    assert.equal(isOrthoTileKey(pickOrthoLavaKey(i, i * 11)), true);
  }

  assert.equal(isOrthoTileKey('pathUnknown_0'), false);
  assert.equal(getOrthoTileRegion('pathFill_0')?.label, 'Pasto (tierra)');
  assert.equal(getOrthoTileRegion('pathDirt_0')?.label, 'Tierra recto H');
  assert.equal(isOrthoTransparentOverlay('pathRail_0'), true);
  assert.equal(isOrthoTransparentOverlay('pathBridge_2'), true);
  assert.equal(isOrthoTransparentOverlay('pathPaving_0'), true);
  assert.equal(isOrthoTransparentOverlay('pathPaving_9'), true);
  assert.equal(isOrthoTransparentOverlay('pathPaving_w_15_1'), true);
  assert.equal(isOrthoTransparentOverlay('pathDirt_0'), false);
  assert.equal(isOrthoTransparentOverlay('pathFill_0'), false);
  assert.equal(isOrthoTransparentOverlay('pathWater_0'), false);
  assert.equal(isOrthoTransparentOverlay('pathLava_0'), false);
});

test('resolves all 16 orthogonal bitmasks cleanly for every autotile family', () => {
  const families: OrthoAutotileFamily[] = ['dirt', 'cobble', 'paving', 'blend', 'rail', 'water', 'lava'];
  for (const family of families) {
    for (let mask = 0; mask < 16; mask++) {
      const resolved = resolveOrthoAutotile(family, mask, 3, 5);
      assert.equal(isOrthoTileKey(resolved.key), true, `${family} mask=${mask} invalid key ${resolved.key}`);
      assert.equal(resolved.mask, mask);
      assert.ok([0, 1, 2, 3].includes(resolved.rotation));
      assert.equal(getOrthoFamilyFromKey(resolved.key), family);
    }
  }

  // Exact cardinal sanity checks for dirt paths (including all 4 dead-end caps)
  assert.deepEqual(resolveOrthoAutotile('dirt', ORTHO_DIR_E | ORTHO_DIR_W), {
    key: 'pathDirt_0',
    rotation: 0,
    mask: ORTHO_DIR_E | ORTHO_DIR_W,
  });
  assert.deepEqual(resolveOrthoAutotile('dirt', ORTHO_DIR_N | ORTHO_DIR_S), {
    key: 'pathDirt_1',
    rotation: 0,
    mask: ORTHO_DIR_N | ORTHO_DIR_S,
  });
  assert.deepEqual(resolveOrthoAutotile('dirt', ORTHO_DIR_N | ORTHO_DIR_E), {
    key: 'pathDirt_4',
    rotation: 1,
    mask: ORTHO_DIR_N | ORTHO_DIR_E,
  });
  assert.deepEqual(resolveOrthoAutotile('dirt', ORTHO_DIR_S), {
    key: 'pathDirt_9',
    rotation: 2,
    mask: ORTHO_DIR_S,
  });
  assert.equal(
    computeOrthoMask({ north: true, east: false, south: true, west: true }),
    ORTHO_DIR_N | ORTHO_DIR_S | ORTHO_DIR_W
  );
});

test('computeOrthoAutotileUpdates updates painted cell and orthogonal neighbors into exact corners/T-junctions', () => {
  const grid: (string | null)[][] = [
    [null, null, null, null],
    [null, 'pathDirt_10', 'pathDirt_11', null],
    [null, null, null, null],
  ];

  // Connect below (2, 1) -> (2, 2): (2,1) becomes corner S|W, (2,2) becomes dead-end cap N
  const updates = computeOrthoAutotileUpdates(grid, 2, 2, 'dirt');
  const byCoord = new Map(updates.map((u) => [`${u.gx},${u.gy}`, u]));

  assert.equal(byCoord.get('2,2')?.key, 'pathDirt_9'); // cap opening N
  assert.equal(byCoord.get('2,2')?.rotation, 0);
  assert.equal(byCoord.get('2,1')?.key, 'pathDirt_3'); // corner S|W
  assert.equal(byCoord.get('2,1')?.rotation, 0);
  assert.equal(byCoord.has('1,1'), false); // non-neighbor untouched
});

test('4-way intersections resolve cleanly for blend, rail, mixed road families, and full-board reconnect', () => {
  // Blend 4-way cross must always emit pathBlend_8 (pathBlend_1 is vertical N|S)
  for (let i = 0; i < 12; i++) {
    const resolved = resolveOrthoAutotile('blend', ORTHO_DIR_N | ORTHO_DIR_E | ORTHO_DIR_S | ORTHO_DIR_W, i, i + 1);
    assert.equal(resolved.key, 'pathBlend_8', `Unexpected blend 4-way key: ${resolved.key}`);
  }

  // Rail 4-way cross emits pathRail_7 or pathRail_8
  const railCross = resolveOrthoAutotile('rail', ORTHO_DIR_N | ORTHO_DIR_E | ORTHO_DIR_S | ORTHO_DIR_W, 2, 2);
  assert.ok(railCross.key === 'pathRail_7' || railCross.key === 'pathRail_8');

  // Mixed road families (cobble N/S + dirt E/W) meet at a 4-way intersection
  const grid: (string | null)[][] = [
    [null, 'pathCobble_1', null],
    ['pathDirt_0', null, 'pathDirt_0'],
    [null, 'pathCobble_1', null],
  ];
  const updates = computeOrthoAutotileUpdates(grid, 1, 1, 'blend');
  const center = updates.find((u) => u.gx === 1 && u.gy === 1);
  assert.ok(center);
  assert.equal(center.key, 'pathBlend_8');

  // Refresh after clearing center caps orthogonal neighbors cleanly
  const clearedGrid: (string | null)[][] = [
    [null, 'pathDirt_1', null],
    ['pathDirt_0', null, 'pathDirt_0'],
    [null, 'pathDirt_1', null],
  ];
  const refreshed = computeOrthoNeighborRefreshAfterClear(clearedGrid, 1, 1);
  assert.equal(refreshed.length, 4);

  // Full board reconnect converts isolated pieces into 4-way crossing
  const brokenBoard: (string | null)[][] = [
    [null, 'pathDirt_0', null],
    ['pathDirt_1', 'pathDirt_0', 'pathDirt_1'],
    [null, 'pathDirt_0', null],
  ];
  const reconnected = computeOrthoBoardReconnectUpdates(brokenBoard);
  const cross = reconnected.find((u) => u.gx === 1 && u.gy === 1);
  assert.ok(cross && (cross.key === 'pathDirt_7' || cross.key === 'pathDirt_8'));
});

test('smart & permissive autotile rules: exact pieces, port sync, isolated orientation, bridges, plazas, and walls', () => {
  // 1. Port helpers & straight classification
  assert.equal(rotateOrthoMask(ORTHO_DIR_N | ORTHO_DIR_E, 1), ORTHO_DIR_E | ORTHO_DIR_S);
  assert.equal(getOrthoTilePorts('pathDirt_2', 0), ORTHO_DIR_E | ORTHO_DIR_S);
  assert.equal(getOrthoTilePorts('pathDirt_2', 1), ORTHO_DIR_S | ORTHO_DIR_W);
  assert.equal(isOrthoStraightKey('pathDirt_0'), true);
  assert.equal(isOrthoStraightKey('pathDirt_1'), true);
  assert.equal(isOrthoStraightKey('pathBlend_7'), true);
  assert.equal(isOrthoStraightKey('pathDirt_7'), false);
  assert.equal(isOrthoStraightKey('pathDirt_2'), false);
  assert.equal(isOrthoStraightKey('pathFill_0'), false);

  // 2. Isolated placement (mask === 0) preserves user's selected straight sprite & rotation
  const emptyGrid: (string | null)[][] = [
    [null, null, null],
    [null, null, null],
    [null, null, null],
  ];
  const isolatedVert = computeOrthoAutotileUpdates(emptyGrid, 1, 1, 'dirt', undefined, {
    preferredKey: 'pathDirt_1',
    preferredRotation: 0,
  });
  assert.deepEqual(isolatedVert, [{ gx: 1, gy: 1, key: 'pathDirt_1', rotation: 0 }]);

  // 3. Permissive forceExactPiece: places exact 4-way cross or curve even with incomplete neighbors
  //    and syncs orthogonal neighbors' ports (opens toward open ports, closes toward closed edges)
  const tGrid: (string | null)[][] = [
    [null, 'pathDirt_1', null],
    ['pathDirt_0', 'pathDirt_7', 'pathDirt_0'],
    [null, 'pathDirt_1', null],
  ];
  // Force center (1, 1) to horizontal straight pathDirt_0 -> N and S neighbors close their S/N arms cleanly
  const reshapeUpdates = computeOrthoAutotileUpdates(tGrid, 1, 1, 'dirt', undefined, {
    preferredKey: 'pathDirt_0',
    preferredRotation: 0,
    forceExactPiece: true,
  });
  const reshapeMap = new Map(reshapeUpdates.map((u) => [`${u.gx},${u.gy}`, u]));
  assert.equal(reshapeMap.get('1,1')?.key, 'pathDirt_0');
  assert.equal(reshapeMap.get('1,1')?.rotation, 0);
  // East & West remain connected (still horizontal), while North & South close into vertical straight stubs (not crosses)
  assert.equal(reshapeMap.get('1,0')?.key, 'pathDirt_1');
  assert.equal(reshapeMap.get('1,2')?.key, 'pathDirt_1');

  // Force center (1, 1) to an explicit 4-way cross even on an empty cell, and open adjacent roads
  const crossForceGrid: (string | null)[][] = [
    [null, null, null],
    ['pathDirt_0', null, null],
    [null, 'pathDirt_1', null],
  ];
  const crossForced = computeOrthoAutotileUpdates(crossForceGrid, 1, 1, 'dirt', undefined, {
    preferredKey: 'pathDirt_7',
    preferredRotation: 0,
    forceExactPiece: true,
  });
  const forcedCenter = crossForced.find((u) => u.gx === 1 && u.gy === 1);
  assert.deepEqual(forcedCenter, { gx: 1, gy: 1, key: 'pathDirt_7', rotation: 0 });

  // 4. Bridges, plazas, grass, and solid wall blocking
  // Cell (1, 1) has: North = horizontal bridge (side railing -> NO connect), East = horizontal bridge (entrance -> CONNECT),
  // South = solid cobble plaza (pathFill_6 -> CONNECT), West = solid wall (isBlockedCell -> NO connect)
  const mixedEnvGrid: (string | null)[][] = [
    ['pathFill_0', 'pathBridge_0', 'pathFill_0'],
    ['pathFill_4', null, 'pathBridge_0'],
    ['pathFill_0', 'pathFill_6', 'pathFill_0'],
  ];
  const envUpdates = computeOrthoAutotileUpdates(mixedEnvGrid, 1, 1, 'dirt', undefined, {
    isBlockedCell: (x, y) => x === 0 && y === 1,
  });
  const centerEnv = envUpdates.find((u) => u.gx === 1 && u.gy === 1);
  // Only East (bridge entrance) and South (cobble plaza) connect -> curve SE (pathDirt_2)
  assert.deepEqual(centerEnv, { gx: 1, gy: 1, key: 'pathDirt_2', rotation: 0 });

  // Refreshing neighbors after placing a solid wall next to a road caps/stops the road cleanly
  const wallRefreshGrid: (string | null)[][] = [
    [null, null, null],
    ['pathDirt_0', 'pathDirt_0', 'pathDirt_0'],
    [null, null, null],
  ];
  const afterWall = computeOrthoNeighborsRefresh(wallRefreshGrid, 1, 1, undefined, {
    isBlockedCell: (x, y) => x === 1 && y === 1,
  });
  assert.equal(afterWall.find((u) => u.gx === 0 && u.gy === 1)?.key, 'pathDirt_0');
});

test('wide 47-tile corner merging turns adjacent 2x2 and 3x3 paths into one larger unified path', () => {
  // Base tileset invariant covers 114 base regions (single-level, no pathCliff) while wide specs cover all 31 valid (card, corners) x 6 wide families
  assert.equal(ORTHO_TILESET_REGIONS.length, 114);
  assert.equal(WIDE_ORTHO_TILE_SPECS.length, 31 * 6);

  for (const spec of WIDE_ORTHO_TILE_SPECS) {
    assert.equal(isOrthoTileKey(spec.key), true);
    assert.equal(getOrthoFamilyFromKey(spec.key), spec.family);
    assert.equal(getOrthoTileRegion(spec.key)?.label, spec.label);
    assert.equal(getOrthoTilePorts(spec.key, 0), spec.cardMask);
    assert.equal(isOrthoStraightKey(spec.key), false);
    assert.equal(sanitizeOrthoCornerMask(spec.cardMask, spec.cornerMask), spec.cornerMask);
  }

  // Completing a 2x2 square at (2, 2) updates ALL 4 cells—including diagonal (1, 1)—into merged wide corners
  const almost2x2: (string | null)[][] = [
    [null, null, null, null],
    [null, 'pathDirt_2', 'pathDirt_3', null],
    [null, 'pathDirt_4', null, null],
    [null, null, null, null],
  ];
  almost2x2[2][1] = 'pathDirt_4';
  const updates2x2 = computeOrthoAutotileUpdates(almost2x2, 2, 2, 'dirt');
  const map2x2 = new Map(updates2x2.map((u) => [`${u.gx},${u.gy}`, u]));

  assert.equal(map2x2.get('1,1')?.key, `pathDirt_w_${ORTHO_DIR_E | ORTHO_DIR_S}_${ORTHO_CORNER_SE}`);
  assert.equal(map2x2.get('2,1')?.key, `pathDirt_w_${ORTHO_DIR_S | ORTHO_DIR_W}_${ORTHO_CORNER_SW}`);
  assert.equal(map2x2.get('1,2')?.key, `pathDirt_w_${ORTHO_DIR_N | ORTHO_DIR_E}_${ORTHO_CORNER_NE}`);
  assert.equal(map2x2.get('2,2')?.key, `pathDirt_w_${ORTHO_DIR_N | ORTHO_DIR_W}_${ORTHO_CORNER_NW}`);

  // Erasing (2, 2) un-merges diagonal (1, 1) back to 1-wide curveSE (pathDirt_2)
  const completed2x2: (string | null)[][] = almost2x2.map((row) => [...row]);
  for (const u of updates2x2) completed2x2[u.gy][u.gx] = u.key;
  const unmerged = computeOrthoNeighborRefreshAfterClear(completed2x2, 2, 2);
  const unmergedMap = new Map(unmerged.map((u) => [`${u.gx},${u.gy}`, u]));
  assert.equal(unmergedMap.get('1,1')?.key, 'pathDirt_2');

  // A 3x3 cobble plaza resolves interior center to full open w_15_15 while rails stay 1-tile-wide
  const grid3x3: (string | null)[][] = [
    ['pathCobble_0', 'pathCobble_0', 'pathCobble_0'],
    ['pathCobble_0', 'pathCobble_0', 'pathCobble_0'],
    ['pathCobble_0', 'pathCobble_0', 'pathCobble_0'],
  ];
  const reconnect3x3 = computeOrthoBoardReconnectUpdates(grid3x3);
  const map3x3 = new Map(reconnect3x3.map((u) => [`${u.gx},${u.gy}`, u]));
  assert.equal(map3x3.get('1,1')?.key, 'pathCobble_w_15_15');
  assert.equal(map3x3.get('1,0')?.key, `pathCobble_w_${ORTHO_DIR_E | ORTHO_DIR_S | ORTHO_DIR_W}_${ORTHO_CORNER_SE | ORTHO_CORNER_SW}`);

  // Corner mask drops diagonal bit if wall/pillar blocks one orthogonal neighbor; rails never widen
  const blockedCorner = computeOrthoCornerMask(ORTHO_DIR_N | ORTHO_DIR_W, {
    northEast: true,
    southEast: true,
    southWest: true,
    northWest: true,
  });
  assert.equal(blockedCorner, ORTHO_CORNER_NW);
  assert.equal(resolveOrthoBlobAutotile('rail', 15, 15, 1, 1).key.includes('_w_'), false);
});

test('bridges and stairs support H/V, all 4 corners, T/cross, and 4+ block wide autotiling without stairs turning into wood', () => {
  assert.ok(BRIDGE_ORTHO_TILE_SPECS.length >= 28);
  assert.ok(STAIRS_ORTHO_TILE_SPECS.length >= 28);
  assert.equal(getOrthoFamilyFromKey('pathBridge_0'), 'bridge');
  assert.equal(getOrthoFamilyFromKey('pathBridge_8'), 'stairs');
  assert.equal(getOrthoFamilyFromKey('pathBridge_9'), 'stairs');
  assert.equal(getOrthoFamilyFromKey('pathEdge_6'), 'stairs');
  assert.equal(getOrthoFamilyFromKey('pathEdge_7'), 'stairs');
  assert.equal(isStairsFloorKey('pathBridge_8'), true);
  assert.equal(isStairsFloorKey('pathBridge_0'), false);
  assert.equal(isBridgeFloorKey('pathStairs_m_15_15'), true);
  assert.equal(isOrthoStraightKey('pathBridge_8'), true);
  assert.equal(isOrthoStraightKey('pathEdge_6'), true);
  assert.equal(isOrthoStraightKey('pathEdge_7'), false);

  // Every cardinal bitmask resolves validly within its own family
  for (const family of ['bridge', 'stairs'] as const) {
    for (let mask = 0; mask < 16; mask++) {
      const resolved = resolveOrthoAutotile(family, mask, 2, 3);
      assert.equal(isOrthoTileKey(resolved.key), true, `${family} mask=${mask} -> ${resolved.key}`);
      assert.equal(getOrthoFamilyFromKey(resolved.key), family);
      assert.equal(resolved.mask, mask);
    }
  }

  // Horizontal & vertical straights plus L-corner for stairs stay in 'stairs' family
  assert.equal(
    resolveOrthoAutotile('stairs', ORTHO_DIR_N | ORTHO_DIR_S).key,
    `pathStairs_m_${ORTHO_DIR_N | ORTHO_DIR_S}_0`
  );
  assert.equal(
    resolveOrthoAutotile('stairs', ORTHO_DIR_E | ORTHO_DIR_W).key,
    `pathStairs_m_${ORTHO_DIR_E | ORTHO_DIR_W}_0`
  );
  assert.equal(
    resolveOrthoAutotile('stairs', ORTHO_DIR_E | ORTHO_DIR_S).key,
    `pathStairs_m_${ORTHO_DIR_E | ORTHO_DIR_S}_0`
  );

  // 4x4 wide bridge cluster resolves center interiors to full deck m_15_15 and outer corners to m_card_corner
  const bridge4x4: (string | null)[][] = Array.from({ length: 4 }, () =>
    Array.from({ length: 4 }, () => 'pathBridge_0')
  );
  const bUpdates = computeOrthoBoardReconnectUpdates(bridge4x4);
  const bMap = new Map(bUpdates.map((u) => [`${u.gx},${u.gy}`, u]));
  assert.equal(bMap.get('1,1')?.key, 'pathBridge_m_15_15');
  assert.equal(bMap.get('2,2')?.key, 'pathBridge_m_15_15');
  assert.equal(bMap.get('0,0')?.key, `pathBridge_m_${ORTHO_DIR_E | ORTHO_DIR_S}_${ORTHO_CORNER_SE}`);
  assert.equal(bMap.get('3,3')?.key, `pathBridge_m_${ORTHO_DIR_N | ORTHO_DIR_W}_${ORTHO_CORNER_NW}`);
  assert.equal(bMap.get('1,0')?.key, `pathBridge_m_${ORTHO_DIR_E | ORTHO_DIR_S | ORTHO_DIR_W}_${ORTHO_CORNER_SE | ORTHO_CORNER_SW}`);

  // 4x4 wide stone stairs cluster stays strictly in pathStairs_m_* (never replaced with wooden pathBridge_0)
  const stairs4x4: (string | null)[][] = Array.from({ length: 4 }, () =>
    Array.from({ length: 4 }, () => 'pathBridge_8')
  );
  const sUpdates = computeOrthoBoardReconnectUpdates(stairs4x4);
  const sMap = new Map(sUpdates.map((u) => [`${u.gx},${u.gy}`, u]));
  assert.equal(sMap.get('1,1')?.key, 'pathStairs_m_15_15');
  assert.equal(sMap.get('0,0')?.key, `pathStairs_m_${ORTHO_DIR_E | ORTHO_DIR_S}_${ORTHO_CORNER_SE}`);
  assert.equal(sMap.get('3,3')?.key, `pathStairs_m_${ORTHO_DIR_N | ORTHO_DIR_W}_${ORTHO_CORNER_NW}`);

  // Live tile-by-tile placement of stone stairs updates orthogonal & diagonal neighbors immediately (2x2 merge)
  const liveStairs: (string | null)[][] = [
    ['pathStairs_m_6_0', 'pathStairs_m_12_0'],
    ['pathStairs_m_3_0', null],
  ];
  const liveUpdates = computeOrthoAutotileUpdates(liveStairs, 1, 1, 'stairs');
  const liveMap = new Map(liveUpdates.map((u) => [`${u.gx},${u.gy}`, u]));
  assert.equal(liveMap.get('1,1')?.key, `pathStairs_m_${ORTHO_DIR_N | ORTHO_DIR_W}_${ORTHO_CORNER_NW}`);
  assert.equal(liveMap.get('0,0')?.key, `pathStairs_m_${ORTHO_DIR_E | ORTHO_DIR_S}_${ORTHO_CORNER_SE}`);
  assert.equal(liveMap.get('1,0')?.key, `pathStairs_m_${ORTHO_DIR_S | ORTHO_DIR_W}_${ORTHO_CORNER_SW}`);
  assert.equal(liveMap.get('0,1')?.key, `pathStairs_m_${ORTHO_DIR_N | ORTHO_DIR_E}_${ORTHO_CORNER_NE}`);

  // Bridge <-> stairs cross-connection works cleanly along shared edge
  const mixedGrid: (string | null)[][] = [
    [null, null, null, null],
    ['pathBridge_0', 'pathBridge_0', 'pathBridge_8', 'pathBridge_8'],
    [null, null, null, null],
  ];
  const mUpdates = computeOrthoBoardReconnectUpdates(mixedGrid);
  const mMap = new Map(mUpdates.map((u) => [`${u.gx},${u.gy}`, u]));
  assert.equal(mMap.get('1,1')?.key, 'pathBridge_0');
  assert.equal(mMap.get('2,1')?.key, `pathStairs_m_${ORTHO_DIR_E | ORTHO_DIR_W}_0`);
  assert.equal(getOrthoFamilyFromKey(mMap.get('2,1')?.key), 'stairs');

  // Stone stairs placed directly over void connect cleanly to neighboring stairs/bridges AND refresh neighbors
  const voidStairsGrid: (string | null)[][] = [
    [null, null, null],
    ['pathBridge_0', null, 'pathBridge_8'],
    [null, null, null],
  ];
  const voidMask: boolean[][] = [
    [false, true, false],
    [false, true, false],
    [false, true, false],
  ];
  const voidStairUpdates = computeOrthoAutotileUpdates(voidStairsGrid, 1, 1, 'stairs', voidMask);
  const voidCenter = voidStairUpdates.find((u) => u.gx === 1 && u.gy === 1);
  assert.equal(voidCenter?.key, `pathStairs_m_${ORTHO_DIR_E | ORTHO_DIR_W}_0`);
  const voidRight = voidStairUpdates.find((u) => u.gx === 2 && u.gy === 1);
  assert.equal(voidRight?.key, `pathStairs_m_${ORTHO_DIR_W}_0`);

  // Rail corners, end-caps, and T-junctions match real spritesheet openings
  assert.equal(getOrthoTilePorts('pathRail_4', 0), ORTHO_DIR_N | ORTHO_DIR_W);
  assert.equal(getOrthoTilePorts('pathRail_9', 0), ORTHO_DIR_W);
  assert.equal(getOrthoTilePorts('pathRail_10', 0), ORTHO_DIR_S);
  for (let dirMask = 1; dirMask < 16; dirMask++) {
    const r = resolveOrthoAutotile('rail', dirMask, 1, 2);
    assert.equal(getOrthoTilePorts(r.key, r.rotation), dirMask, `rail mask=${dirMask} (${r.key} rot=${r.rotation})`);
  }
  assert.equal(getOrthoTilePorts('pathRail_5', 0), ORTHO_DIR_N | ORTHO_DIR_E | ORTHO_DIR_W);
  assert.equal(getOrthoTilePorts('pathRail_6', 0), ORTHO_DIR_E | ORTHO_DIR_S | ORTHO_DIR_W);
  for (let i = 0; i < 6; i++) {
    const tSouth = resolveOrthoAutotile('rail', ORTHO_DIR_E | ORTHO_DIR_S | ORTHO_DIR_W, i, 2);
    assert.equal(getOrthoTilePorts(tSouth.key, tSouth.rotation), ORTHO_DIR_E | ORTHO_DIR_S | ORTHO_DIR_W);
    const tNorth = resolveOrthoAutotile('rail', ORTHO_DIR_N | ORTHO_DIR_E | ORTHO_DIR_W, i, 2);
    assert.equal(getOrthoTilePorts(tNorth.key, tNorth.rotation), ORTHO_DIR_N | ORTHO_DIR_E | ORTHO_DIR_W);
  }
});

test('stone stairs orient treads along corridor axis, flatten all L/T/+/wide intersections, and preserve directional flips', () => {
  // Straight corridors & caps orient treads along their axis
  assert.equal(getStairsCompositeFloorRole(0, 0), 'vert');
  assert.equal(getStairsCompositeFloorRole(ORTHO_DIR_N, 0), 'vert');
  assert.equal(getStairsCompositeFloorRole(ORTHO_DIR_S, 0), 'vert');
  assert.equal(getStairsCompositeFloorRole(ORTHO_DIR_N | ORTHO_DIR_S, 0), 'vert');
  assert.equal(getStairsCompositeFloorRole(ORTHO_DIR_E, 0), 'horiz');
  assert.equal(getStairsCompositeFloorRole(ORTHO_DIR_W, 0), 'horiz');
  assert.equal(getStairsCompositeFloorRole(ORTHO_DIR_E | ORTHO_DIR_W, 0), 'horiz');

  // Every L-corner, T-junction, +-cross, and 2x2+/4+ wide hub renders a flat smooth stone landing (no steps)
  for (const intersectionMask of [
    ORTHO_DIR_N | ORTHO_DIR_E,
    ORTHO_DIR_E | ORTHO_DIR_S,
    ORTHO_DIR_S | ORTHO_DIR_W,
    ORTHO_DIR_N | ORTHO_DIR_W,
    ORTHO_DIR_N | ORTHO_DIR_E | ORTHO_DIR_W,
    ORTHO_DIR_E | ORTHO_DIR_S | ORTHO_DIR_W,
    ORTHO_DIR_N | ORTHO_DIR_E | ORTHO_DIR_S,
    ORTHO_DIR_N | ORTHO_DIR_S | ORTHO_DIR_W,
    ORTHO_DIR_N | ORTHO_DIR_E | ORTHO_DIR_S | ORTHO_DIR_W,
  ]) {
    assert.equal(getStairsCompositeFloorRole(intersectionMask, 0), 'flat');
  }
  assert.equal(getStairsCompositeFloorRole(ORTHO_DIR_E | ORTHO_DIR_S, ORTHO_CORNER_SE), 'flat');
  assert.equal(getStairsCompositeFloorRole(15, 15), 'flat');

  // Placing vertical stairs rotated 180° (facing South) or horizontal stairs rotated 270° (facing West)
  // preserves the reversed tread orientation while keeping exact N/E/S/W ports intact.
  const southLine: (string | null)[][] = [
    [null, 'pathBridge_8', null],
    [null, null, null],
    [null, 'pathBridge_8', null],
  ];
  const southUpdates = computeOrthoAutotileUpdates(southLine, 1, 1, 'stairs', undefined, {
    preferredKey: 'pathBridge_8',
    preferredRotation: 2,
  });
  const southCenter = southUpdates.find((u) => u.gx === 1 && u.gy === 1);
  assert.deepEqual(southCenter, {
    gx: 1,
    gy: 1,
    key: `pathStairs_m_${ORTHO_DIR_N | ORTHO_DIR_S}_0`,
    rotation: 2,
  });
  assert.equal(getOrthoTilePorts(southCenter!.key, southCenter!.rotation), ORTHO_DIR_N | ORTHO_DIR_S);

  const westLine: (string | null)[][] = [
    [null, null, null],
    ['pathBridge_8', null, 'pathBridge_8'],
    [null, null, null],
  ];
  const westUpdates = computeOrthoAutotileUpdates(westLine, 1, 1, 'stairs', undefined, {
    preferredKey: 'pathBridge_8',
    preferredRotation: 3,
  });
  const westCenter = westUpdates.find((u) => u.gx === 1 && u.gy === 1);
  assert.deepEqual(westCenter, {
    gx: 1,
    gy: 1,
    key: `pathStairs_m_${ORTHO_DIR_E | ORTHO_DIR_W}_0`,
    rotation: 2,
  });
  assert.equal(getOrthoTilePorts(westCenter!.key, westCenter!.rotation), ORTHO_DIR_E | ORTHO_DIR_W);

  // Extending a flipped cap (m_4_0 @ rot=2, opening N while facing South) keeps flip on N|S
  const capExtend: (string | null)[][] = [
    [null, null, null],
    [null, `pathStairs_m_${ORTHO_DIR_S}_0`, null],
    [null, 'pathBridge_8', null],
  ];
  const capRot = [
    [0, 0, 0],
    [0, 2, 0],
    [0, 0, 0],
  ];
  const extendUpdates = computeOrthoAutotileUpdates(capExtend, 1, 0, 'stairs', undefined, {
    floorRotations: capRot,
    preferredKey: 'pathBridge_8',
    preferredRotation: 2,
  });
  const refreshedCap = extendUpdates.find((u) => u.gx === 1 && u.gy === 1);
  assert.deepEqual(refreshedCap, {
    gx: 1,
    gy: 1,
    key: `pathStairs_m_${ORTHO_DIR_N | ORTHO_DIR_S}_0`,
    rotation: 2,
  });
});

test('railed platform canonicalization, effective platform grid, and courtyard balustrade preservation', () => {
  assert.equal(isRailedPlatformKey('pathBridge_0'), true);
  assert.equal(isRailedPlatformKey('pathBridge_8'), true);
  assert.equal(isRailedPlatformKey('pathStairs_m_14_0'), true);
  assert.equal(isRailedPlatformKey('pathBridge_6'), false);
  assert.equal(isRailedPlatformKey('pathBridge_7'), false);
  assert.equal(isRailedPlatformKey('cobble_0' as string), false);

  assert.equal(canonicalizePlatformOverlayKey('pathBridge_0', 1), 'pathBridge_1');
  assert.equal(canonicalizePlatformOverlayKey('pathBridge_8', 0), `pathStairs_m_${ORTHO_DIR_N | ORTHO_DIR_S}_0`);
  assert.equal(canonicalizePlatformOverlayKey('pathBridge_8', 1), `pathStairs_m_${ORTHO_DIR_E | ORTHO_DIR_W}_0`);
  assert.equal(
    canonicalizePlatformOverlayKey(`pathStairs_m_${ORTHO_DIR_E | ORTHO_DIR_S}_0`, 1),
    `pathStairs_m_${ORTHO_DIR_S | ORTHO_DIR_W}_0`
  );
  assert.equal(canonicalizePlatformOverlayKey('pathBridge_6', 0), null);

  // Courtyard floors surrounding a stone stair must NOT strip its balustrades (regression against courtyard opening rails)
  const courtyardGrid: (string | null)[][] = [
    ['cobble_0', 'pathBridge_8', 'cobble_0'],
    ['cobble_0', null, 'cobble_0'],
    ['cobble_0', 'pathBridge_8', 'cobble_0'],
  ];
  const stairsOnCourtyard = computeOrthoAutotileUpdates(courtyardGrid, 1, 1, 'stairs');
  const stairCenter = stairsOnCourtyard.find((u) => u.gx === 1 && u.gy === 1);
  assert.equal(stairCenter?.key, `pathStairs_m_${ORTHO_DIR_N | ORTHO_DIR_S}_0`);

  // buildEffectivePlatformGrid lets adjacent platforms auto-connect to customized cells stored in platformOverlays
  const floorGrid: (string | null)[][] = [
    [null, null, null],
    ['cobble_0', null, null],
    [null, null, null],
  ];
  const overlayGrid: (string | null)[][] = [
    [null, null, null],
    ['pathStairs_m_10_0', null, null],
    [null, null, null],
  ];
  const effective = buildEffectivePlatformGrid(floorGrid, overlayGrid);
  assert.equal(effective[1][0], 'pathStairs_m_10_0');
  const extUpdates = computeOrthoAutotileUpdates(effective, 1, 1, 'stairs');
  const updatedOverlayNeighbor = extUpdates.find((u) => u.gx === 0 && u.gy === 1);
  assert.equal(updatedOverlayNeighbor?.key, `pathStairs_m_${ORTHO_DIR_E}_0`);

  // Road autotiling over void recognizes platformOverlays as bridged void cells
  const voidRoadFloor: (string | null)[][] = [
    [null, null, null],
    ['cobble_0', null, 'pathDirt_0'],
    [null, null, null],
  ];
  const voidRoadOverlay: (string | null)[][] = [
    [null, null, null],
    ['pathBridge_0', null, null],
    [null, null, null],
  ];
  const vMask = [
    [false, false, false],
    [true, false, false],
    [false, false, false],
  ];
  const roadUpdates = computeOrthoAutotileUpdates(voidRoadFloor, 1, 1, 'dirt', vMask, {
    platformOverlays: voidRoadOverlay,
  });
  const roadCenter = roadUpdates.find((u) => u.gx === 1 && u.gy === 1);
  assert.equal(roadCenter?.key, 'pathDirt_0');
});

test('single-level bordes terreno and Bomberman-exclusive escaleras madera (pathWoodStairs) with pathCliff removed', () => {
  // Precipicios category is completely removed for a single-level game
  const cliffCat = ORTHO_TILE_CATEGORIES.find((c) => (c.id as string) === 'pathCliff');
  assert.equal(cliffCat, undefined);

  // Decorative terrain borders remain preservable overlays when painting custom interior floors
  for (const col of [0, 1, 2, 3, 4, 5, 8]) {
    assert.equal(isPreservableEdgeKey(`pathEdge_${col}`), true);
    assert.equal(isPreservableOverlayKey(`pathEdge_${col}`), true);
  }
  for (const col of [0, 1, 2, 3, 4, 5, 6, 7]) {
    assert.equal(getOrthoTileRegion(`pathEdge_${col}` as OrthoTileKey)?.alphaKeyBg, true);
    assert.equal(isOrthoTransparentOverlay(`pathEdge_${col}`), true);
  }
  assert.equal(isPreservableEdgeKey('pathEdge_6'), false);
  assert.equal(isPreservableEdgeKey('pathEdge_7'), false);
  assert.equal(getOrthoTileRegion('pathEdge_8')?.alphaKeyBg, false);

  // Wooden stairs live in Puentes / Esc., canonicalize cleanly, and autotile in all 4 directions
  const bridgeRegions = getOrthoTileRegionsByCategory('pathBridge');
  assert.ok(bridgeRegions.some((r) => r.key === 'pathWoodStairs_0'));
  assert.ok(bridgeRegions.some((r) => r.key === 'pathWoodStairs_1'));
  assert.equal(isWoodStairsFloorKey('pathWoodStairs_0'), true);
  assert.equal(isAnyStairsFloorKey('pathWoodStairs_0'), true);
  assert.equal(isAnyStairsFloorKey('pathBridge_8'), true);
  assert.equal(getOrthoFamilyFromKey('pathWoodStairs_0'), 'woodStairs');
  assert.equal(canonicalizePlatformOverlayKey('pathWoodStairs_0', 1), `pathWoodStairs_m_${ORTHO_DIR_E | ORTHO_DIR_W}_0`);

  // Patio piedra (pathPaving_*) is transparent, preservable over custom floors, and canonicalizes rotations
  assert.equal(isPreservableOverlayKey('pathPaving_0'), true);
  assert.equal(isPreservableOverlayKey('pathPaving_9'), true);
  assert.equal(getOrthoTileRegion('pathPaving_0')?.alphaKeyBg, true);
  assert.equal(getOrthoTileRegion('pathPaving_w_15_1')?.alphaKeyBg, true);
  assert.equal(canonicalizePlatformOverlayKey('pathPaving_0', 1), 'pathPaving_1');
  assert.equal(canonicalizePlatformOverlayKey('pathPaving_9', 1), 'pathPaving_10');

  // All 4 Bordes terreno families have full 47-tile blob specs (188 total) & cross-border compatibility
  assert.equal(EDGE_ORTHO_TILE_SPECS.length, 47 * 4);
  const edgeFamilies: OrthoAutotileFamily[] = ['edgeDirt', 'edgeStone', 'edgeRim', 'edgeTerrace'];
  for (const a of edgeFamilies) {
    assert.equal(isEdgeAutotileFamily(a), true);
    assert.equal(areOrthoFamiliesCompatible(a, 'stairs'), true);
    for (const b of edgeFamilies) {
      assert.equal(areOrthoFamiliesCompatible(a, b), true);
    }
  }
  assert.equal(getOrthoFamilyFromKey('pathEdge_0'), 'edgeDirt');
  assert.equal(getOrthoFamilyFromKey('pathEdge_2'), 'edgeStone');
  assert.equal(getOrthoFamilyFromKey('pathEdge_4'), 'edgeRim');
  assert.equal(getOrthoFamilyFromKey('pathEdge_8'), 'edgeTerrace');
  assert.equal(canonicalizePlatformOverlayKey(`pathEdge_r_${ORTHO_DIR_N | ORTHO_DIR_E}_0`, 1), `pathEdge_r_${ORTHO_DIR_E | ORTHO_DIR_S}_0`);
});

test('water & lava tiles are non-walkable hazards unless crossed by a bridge or staircase overlay', () => {
  for (const waterKey of ['water_0', 'pathWater_0', 'pathWater_w_15_15', 'pathFill_9', 'pathFill_10']) {
    assert.equal(isWaterSurfaceKey(waterKey), true);
    assert.equal(isLavaSurfaceKey(waterKey), false);
    assert.equal(isHazardousFloorKey(waterKey, null), true);
    assert.equal(isHazardousFloorKey(waterKey, 'pathBridge_0'), false);
    assert.equal(isHazardousFloorKey(waterKey, 'pathStairs_m_10_0'), false);
    assert.equal(isHazardousFloorKey(waterKey, 'pathWoodStairs_0'), false);
  }
  for (const lavaKey of ['pathLava_0', 'pathLava_w_15_15', 'pathFill_12', 'pathFill_13']) {
    assert.equal(isLavaSurfaceKey(lavaKey), true);
    assert.equal(isWaterSurfaceKey(lavaKey), false);
    assert.equal(isHazardousFloorKey(lavaKey, null), true);
    assert.equal(isHazardousFloorKey(lavaKey, 'pathBridge_0'), false);
    assert.equal(isHazardousFloorKey(lavaKey, 'pathWoodStairs_1'), false);
  }
  // Ribera grass (pathFill_2) & terra grass (pathFill_0) remain safe walkable terrain
  assert.equal(isHazardousFloorKey('pathFill_2', null), false);
  assert.equal(isHazardousFloorKey('pathFill_0', null), false);
  assert.equal(isWalkableCrossingKey('pathBridge_0'), true);
  assert.equal(isWalkableCrossingKey('pathWoodStairs_0'), true);
  assert.equal(isWalkableCrossingKey('wood_2'), true);
});

test('edge* plateaus merge smoothly around embedded WALL blocks instead of wrapping borders around walls', () => {
  // 3x3 edgeDirt plateau surrounding an embedded WALL at center (1, 1)
  const grid: (string | null)[][] = [
    ['pathEdge_0', 'pathEdge_0', 'pathEdge_0'],
    ['pathEdge_0', 'pathFill_0', 'pathEdge_0'],
    ['pathEdge_0', 'pathEdge_0', 'pathEdge_0'],
  ];
  const isBlockedCell = (x: number, y: number) => x === 1 && y === 1;
  const updates = computeOrthoBoardReconnectUpdates(grid, undefined, { isBlockedCell });
  const map = new Map(updates.map((u) => [`${u.gx},${u.gy}`, u]));

  // Top center (1, 0) borders embedded wall (1, 1) on S, plus E and W edge tiles -> S opens (card = E|S|W = 14)
  assert.equal(map.get('1,0')?.key, `pathEdge_d_${ORTHO_DIR_E | ORTHO_DIR_S | ORTHO_DIR_W}_${ORTHO_CORNER_SE | ORTHO_CORNER_SW}`);
  // Corner (0, 0) opens E, S, and SE toward embedded wall (1, 1) -> card = E|S = 6, corner = SE = 2
  assert.equal(map.get('0,0')?.key, `pathEdge_d_${ORTHO_DIR_E | ORTHO_DIR_S}_${ORTHO_CORNER_SE}`);
  // Left center (0, 1) opens N, E, S + NE, SE corners -> card = N|E|S = 7, corner = NE|SE = 3
  assert.equal(map.get('0,1')?.key, `pathEdge_d_${ORTHO_DIR_N | ORTHO_DIR_E | ORTHO_DIR_S}_${ORTHO_CORNER_NE | ORTHO_CORNER_SE}`);
});

test('water and lava channels resolve all 16 orthogonal masks, real end caps, isolated pools, wall/edge flush, and wide diagonals', () => {
  for (const family of ['water', 'lava'] as OrthoAutotileFamily[]) {
    const prefix = family === 'lava' ? 'pathLava' : 'pathWater';
    for (let mask = 0; mask < 16; mask++) {
      const resolved = resolveOrthoAutotile(family, mask, 2, 2);
      assert.equal(isOrthoTileKey(resolved.key), true, `Family ${family} mask=${mask} key=${resolved.key}`);
      assert.equal(getOrthoFamilyFromKey(resolved.key), family);
      assert.equal(resolved.mask, mask);
      if (family === 'water') {
        assert.equal(isWaterSurfaceKey(resolved.key), true);
        assert.equal(isLavaSurfaceKey(resolved.key), false);
      } else {
        assert.equal(isLavaSurfaceKey(resolved.key), true);
        assert.equal(isWaterSurfaceKey(resolved.key), false);
      }
      assert.equal(isHazardousFloorKey(resolved.key, null), true);
      assert.equal(isHazardousFloorKey(resolved.key, 'pathBridge_0'), false);
    }

    // Isolated pool uses dedicated closed pond sprite (never 4-way cross or straight tile)
    assert.deepEqual(resolveOrthoAutotile(family, 0, 1, 1), { key: `${prefix}_iso`, rotation: 0, mask: 0 });
    // Real dead-end caps use dedicated closed rounded caps oriented toward their single neighbor
    assert.deepEqual(resolveOrthoAutotile(family, ORTHO_DIR_N, 1, 1), { key: `${prefix}_cap_n`, rotation: 0, mask: ORTHO_DIR_N });
    assert.deepEqual(resolveOrthoAutotile(family, ORTHO_DIR_E, 1, 1), { key: `${prefix}_cap_e`, rotation: 0, mask: ORTHO_DIR_E });
    assert.deepEqual(resolveOrthoAutotile(family, ORTHO_DIR_S, 1, 1), { key: `${prefix}_cap_s`, rotation: 0, mask: ORTHO_DIR_S });
    assert.deepEqual(resolveOrthoAutotile(family, ORTHO_DIR_W, 1, 1), { key: `${prefix}_cap_w`, rotation: 0, mask: ORTHO_DIR_W });

    // Port queries on caps and isolated pool match true open edges
    assert.equal(getOrthoTilePorts(`${prefix}_iso`, 0), 0);
    assert.equal(getOrthoTilePorts(`${prefix}_cap_n`, 0), ORTHO_DIR_N);
    assert.equal(getOrthoTilePorts(`${prefix}_cap_e`, 0), ORTHO_DIR_E);
    assert.equal(getOrthoTilePorts(`${prefix}_cap_s`, 0), ORTHO_DIR_S);
    assert.equal(getOrthoTilePorts(`${prefix}_cap_w`, 0), ORTHO_DIR_W);

    // 1. Straight channel in open floor gets two real rounded caps
    const openStraight: (string | null)[][] = [
      [null, null, null, null, null],
      [null, `${prefix}_0`, `${prefix}_0`, `${prefix}_0`, null],
      [null, null, null, null, null],
    ];
    const openUpdates = computeOrthoBoardReconnectUpdates(openStraight);
    const openMap = new Map(openUpdates.map((u) => [`${u.gx},${u.gy}`, u]));
    assert.equal(openMap.get('1,1')?.key, `${prefix}_cap_e`);
    assert.ok(openMap.get('2,1')?.key === `${prefix}_0` || openMap.get('2,1')?.key === `${prefix}_9`);
    assert.equal(openMap.get('3,1')?.key, `${prefix}_cap_w`);

    // 2. Single isolated interior cell next to a wall stays a closed pool
    const loneNextToWall: (string | null)[][] = [
      ['pathFill_0', 'pathFill_0', 'pathFill_0'],
      ['pathFill_0', `${prefix}_0`, 'pathFill_0'],
      ['pathFill_0', 'pathFill_0', 'pathFill_0'],
    ];
    const loneUpdates = computeOrthoBoardReconnectUpdates(loneNextToWall, undefined, {
      isBlockedCell: (x, y) => x === 0 && y === 1,
    });
    assert.equal(loneUpdates.find((u) => u.gx === 1 && u.gy === 1)?.key, `${prefix}_iso`);

    // 3. Channel hitting a wall on the left stays flush (E|W straight) while open right end gets cap_w
    const wallHitGrid: (string | null)[][] = [
      ['pathFill_0', 'pathFill_0', 'pathFill_0', 'pathFill_0', 'pathFill_0'],
      ['pathFill_0', `${prefix}_0`, `${prefix}_0`, `${prefix}_0`, 'pathFill_0'],
      ['pathFill_0', 'pathFill_0', 'pathFill_0', 'pathFill_0', 'pathFill_0'],
    ];
    const wallHitUpdates = computeOrthoBoardReconnectUpdates(wallHitGrid, undefined, {
      isBlockedCell: (x, y) => x === 0 && y === 1,
    });
    const wallHitMap = new Map(wallHitUpdates.map((u) => [`${u.gx},${u.gy}`, u]));
    assert.ok(wallHitMap.get('1,1')?.key === `${prefix}_0` || wallHitMap.get('1,1')?.key === `${prefix}_9`);
    assert.equal(wallHitMap.get('3,1')?.key, `${prefix}_cap_w`);

    // 4. Channel reaching the left map edge stays open flush off the border
    const edgeHitGrid: (string | null)[][] = [
      ['pathFill_0', 'pathFill_0', 'pathFill_0', 'pathFill_0'],
      [`${prefix}_0`, `${prefix}_0`, `${prefix}_0`, 'pathFill_0'],
      ['pathFill_0', 'pathFill_0', 'pathFill_0', 'pathFill_0'],
    ];
    const edgeHitUpdates = computeOrthoBoardReconnectUpdates(edgeHitGrid);
    const edgeHitMap = new Map(edgeHitUpdates.map((u) => [`${u.gx},${u.gy}`, u]));
    assert.ok(edgeHitMap.get('0,1')?.key === `${prefix}_0` || edgeHitMap.get('0,1')?.key === `${prefix}_9`);
    assert.equal(edgeHitMap.get('2,1')?.key, `${prefix}_cap_w`);

    // 5. Diagonal 2x2 pool merges cleanly using wide blob specs
    const wideGrid: (string | null)[][] = [
      ['pathFill_0', 'pathFill_0', 'pathFill_0', 'pathFill_0'],
      ['pathFill_0', `${prefix}_0`, `${prefix}_0`, 'pathFill_0'],
      ['pathFill_0', `${prefix}_0`, `${prefix}_0`, 'pathFill_0'],
      ['pathFill_0', 'pathFill_0', 'pathFill_0', 'pathFill_0'],
    ];
    const wideUpdates = computeOrthoBoardReconnectUpdates(wideGrid);
    const wideMap = new Map(wideUpdates.map((u) => [`${u.gx},${u.gy}`, u]));
    assert.equal(wideMap.get('1,1')?.key, `${prefix}_w_${ORTHO_DIR_E | ORTHO_DIR_S}_${ORTHO_CORNER_SE}`);
    assert.equal(wideMap.get('2,1')?.key, `${prefix}_w_${ORTHO_DIR_W | ORTHO_DIR_S}_${ORTHO_CORNER_SW}`);
    assert.equal(wideMap.get('1,2')?.key, `${prefix}_w_${ORTHO_DIR_N | ORTHO_DIR_E}_${ORTHO_CORNER_NE}`);
    assert.equal(wideMap.get('2,2')?.key, `${prefix}_w_${ORTHO_DIR_N | ORTHO_DIR_W}_${ORTHO_CORNER_NW}`);
  }
});

test('cobble, paving, and blend roads resolve dedicated closed dead-end caps, isolated nodes, and flush wall terminations', () => {
  assert.equal(ROAD_CAP_SPECS.length, 16);
  for (const spec of ROAD_CAP_SPECS) {
    assert.equal(isOrthoTileKey(spec.key), true);
    assert.equal(getOrthoFamilyFromKey(spec.key), spec.family);
    assert.equal(getOrthoTilePorts(spec.key, 0), spec.cardMask);
    assert.equal(getOrthoTileRegion(spec.key)?.alphaKeyBg, spec.category === 'pathPaving');
  }

  for (const family of ['cobble', 'paving', 'blend'] as const) {
    const prefix = family === 'cobble' ? 'pathCobble' : family === 'paving' ? 'pathPaving' : 'pathBlend';
    assert.deepEqual(resolveOrthoAutotile(family, 0, 1, 1), { key: `${prefix}_iso`, rotation: 0, mask: 0 });
    assert.deepEqual(resolveOrthoAutotile(family, ORTHO_DIR_N, 1, 1), { key: `${prefix}_cap_n`, rotation: 0, mask: ORTHO_DIR_N });
    assert.deepEqual(resolveOrthoAutotile(family, ORTHO_DIR_E, 1, 1), { key: `${prefix}_cap_e`, rotation: 0, mask: ORTHO_DIR_E });
    assert.deepEqual(resolveOrthoAutotile(family, ORTHO_DIR_S, 1, 1), { key: `${prefix}_cap_s`, rotation: 0, mask: ORTHO_DIR_S });
    assert.deepEqual(resolveOrthoAutotile(family, ORTHO_DIR_W, 1, 1), { key: `${prefix}_cap_w`, rotation: 0, mask: ORTHO_DIR_W });

    // Open-ground road ends with real closed dead-end caps
    const openRoad: (string | null)[][] = [
      [null, null, null, null, null],
      [null, `${prefix}_0`, `${prefix}_0`, `${prefix}_0`, null],
      [null, null, null, null, null],
    ];
    const openUpdates = computeOrthoBoardReconnectUpdates(openRoad);
    const openMap = new Map(openUpdates.map((u) => [`${u.gx},${u.gy}`, u]));
    assert.equal(openMap.get('1,1')?.key, `${prefix}_cap_e`);
    assert.equal(openMap.get('3,1')?.key, `${prefix}_cap_w`);

    // Road running head-on into an in-bounds solid wall flushes straight into the wall face (no pinched grass gap)
    const wallRoad: (string | null)[][] = [
      [null, null, null, null, null],
      [null, `${prefix}_0`, `${prefix}_0`, `${prefix}_0`, null],
      [null, null, null, null, null],
    ];
    const wallUpdates = computeOrthoBoardReconnectUpdates(wallRoad, undefined, {
      isBlockedCell: (x, y) => x === 0 && y === 1,
    });
    const wallMap = new Map(wallUpdates.map((u) => [`${u.gx},${u.gy}`, u]));
    const leftPorts = getOrthoTilePorts(wallMap.get('1,1')!.key, wallMap.get('1,1')!.rotation);
    assert.equal(leftPorts, ORTHO_DIR_E | ORTHO_DIR_W);
    assert.equal(wallMap.get('3,1')?.key, `${prefix}_cap_w`);
  }
});

test('all 16 cardinal masks preserve exact rotated port parity across dirt, cobble, paving, and blend (including pathDirt_iso and pathBlend_w_*)', () => {
  for (const family of ['dirt', 'cobble', 'paving', 'blend'] as const) {
    for (let mask = 0; mask < 16; mask++) {
      for (let gx = 0; gx < 6; gx++) {
        const resolved = resolveOrthoAutotile(family, mask, gx, 1);
        assert.equal(
          getOrthoTilePorts(resolved.key, resolved.rotation),
          mask,
          `Port mismatch for ${family} mask=${mask} -> ${resolved.key}@r${resolved.rotation}`
        );
      }
    }
  }

  // Isolated dirt resolves to dedicated closed pathDirt_iso (ports = 0)
  assert.deepEqual(resolveOrthoAutotile('dirt', 0, 1, 1), {
    key: 'pathDirt_iso',
    rotation: 0,
    mask: 0,
  });

  // Blend 1 and 5 match real tilesheet orientations
  assert.equal(getOrthoTilePorts('pathBlend_1', 0), ORTHO_DIR_N | ORTHO_DIR_S);
  assert.equal(getOrthoTilePorts('pathBlend_5', 0), ORTHO_DIR_N | ORTHO_DIR_E | ORTHO_DIR_W);

  // Mixed 2x2 blend plaza merges into wide corner composites without notches
  const blend2x2: (string | null)[][] = [
    [null, null, null, null],
    [null, 'pathBlend_0', 'pathBlend_0', null],
    [null, 'pathBlend_0', 'pathBlend_0', null],
    [null, null, null, null],
  ];
  const blendMap = new Map(
    computeOrthoBoardReconnectUpdates(blend2x2).map((u) => [`${u.gx},${u.gy}`, u])
  );
  assert.equal(blendMap.get('1,1')?.key, `pathBlend_w_${ORTHO_DIR_E | ORTHO_DIR_S}_${ORTHO_CORNER_SE}`);
  assert.equal(blendMap.get('2,1')?.key, `pathBlend_w_${ORTHO_DIR_W | ORTHO_DIR_S}_${ORTHO_CORNER_SW}`);
  assert.equal(blendMap.get('1,2')?.key, `pathBlend_w_${ORTHO_DIR_N | ORTHO_DIR_E}_${ORTHO_CORNER_NE}`);
  assert.equal(blendMap.get('2,2')?.key, `pathBlend_w_${ORTHO_DIR_N | ORTHO_DIR_W}_${ORTHO_CORNER_NW}`);
});





