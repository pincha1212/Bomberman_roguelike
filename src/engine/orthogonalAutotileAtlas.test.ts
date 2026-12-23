import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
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
  WIDE_ORTHO_TILE_SPECS,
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
  isOrthoStraightKey,
  isOrthoTileKey,
  isOrthoTransparentOverlay,
  pickOrthoCobbleKey,
  pickOrthoDirtKey,
  pickOrthoGrassKey,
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

test('defines 100 unique tiles across 9 categories (88 non-overlapping connectors + 12 real fills)', () => {
  assert.equal(ORTHO_TILE_CATEGORIES.length, 9);
  assert.equal(ORTHO_TILESET_REGIONS.length, 100);

  const seenKeys = new Set<string>();
  const directConnectors = ORTHO_TILESET_REGIONS.filter((r) => r.category !== 'pathFill');
  assert.equal(directConnectors.length, 88);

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

  for (let i = 0; i < directConnectors.length; i++) {
    const r = directConnectors[i];
    assert.equal(r.w, 140);
    assert.equal(r.h, 140);
    for (let j = i + 1; j < directConnectors.length; j++) {
      const o = directConnectors[j];
      const overlapX = r.x < o.x + o.w && r.x + r.w > o.x;
      const overlapY = r.y < o.y + o.h && r.y + r.h > o.y;
      assert.equal(overlapX && overlapY, false, `${r.key} overlaps ${o.key}`);
    }
  }

  for (const cat of ORTHO_TILE_CATEGORIES) {
    assert.equal(getOrthoTileRegionsByCategory(cat.id).length, cat.count);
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
  }

  assert.equal(isOrthoTileKey('pathUnknown_0'), false);
  assert.equal(getOrthoTileRegion('pathFill_0')?.label, 'Pasto (tierra)');
  assert.equal(getOrthoTileRegion('pathDirt_0')?.label, 'Tierra recto H');
  assert.equal(isOrthoTransparentOverlay('pathRail_0'), true);
  assert.equal(isOrthoTransparentOverlay('pathBridge_2'), true);
  assert.equal(isOrthoTransparentOverlay('pathDirt_0'), false);
  assert.equal(isOrthoTransparentOverlay('pathFill_0'), false);
  assert.equal(isOrthoTransparentOverlay('pathWater_0'), false);
});

test('resolves all 16 orthogonal bitmasks cleanly for every autotile family', () => {
  const families: OrthoAutotileFamily[] = ['dirt', 'cobble', 'paving', 'blend', 'rail', 'water'];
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
  // Blend 4-way cross must never emit pathBlend_7 (which is vertical N|S)
  for (let i = 0; i < 12; i++) {
    const resolved = resolveOrthoAutotile('blend', ORTHO_DIR_N | ORTHO_DIR_E | ORTHO_DIR_S | ORTHO_DIR_W, i, i + 1);
    assert.ok(resolved.key === 'pathBlend_1' || resolved.key === 'pathBlend_8', `Unexpected blend 4-way key: ${resolved.key}`);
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
  assert.ok(center.key === 'pathBlend_1' || center.key === 'pathBlend_8');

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
  // Base tileset invariant remains 100 while wide specs cover all 31 valid (card, corners) x 4 wide families
  assert.equal(ORTHO_TILESET_REGIONS.length, 100);
  assert.equal(WIDE_ORTHO_TILE_SPECS.length, 31 * 4);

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

