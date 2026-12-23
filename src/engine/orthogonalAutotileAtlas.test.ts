import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  ORTHO_CATEGORY_QUICK_FILLS,
  ORTHO_DIR_E,
  ORTHO_DIR_N,
  ORTHO_DIR_S,
  ORTHO_DIR_W,
  ORTHO_TILESET_ASSET_PATH,
  ORTHO_TILESET_REGIONS,
  ORTHO_TILESET_SHEET_HEIGHT,
  ORTHO_TILESET_SHEET_WIDTH,
  ORTHO_TILE_CATEGORIES,
  computeOrthoAutotileUpdates,
  computeOrthoMask,
  getOrthoFamilyFromKey,
  getOrthoTileRegion,
  getOrthoTileRegionsByCategory,
  isOrthoTileKey,
  isOrthoTransparentOverlay,
  pickOrthoCobbleKey,
  pickOrthoDirtKey,
  pickOrthoGrassKey,
  pickOrthoPavingKey,
  pickOrthoWaterKey,
  resolveOrthoAutotile,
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
  const families: OrthoAutotileFamily[] = ['dirt', 'cobble', 'paving', 'blend', 'water'];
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
