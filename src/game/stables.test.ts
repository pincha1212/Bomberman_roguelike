import test from 'node:test';
import assert from 'node:assert/strict';
import {
  FENCE_DIR_E,
  FENCE_DIR_N,
  FENCE_DIR_S,
  FENCE_DIR_W,
  STABLE_PROP_DEFS,
  STABLE_PROP_META,
  STABLE_PROP_ORDER,
  applyStableConnectorPathsToFloors,
  autoOrientStableFences,
  buildSingleStableEstablishment,
  createStablePropRuntimeStates,
  generateStableEstablishments,
  getAllStableReservedKeys,
  getSolidStablePropKeys,
  isAbandonedLootPropKind,
  reactStablePropsToBlast,
  resolveAutoFenceKind,
  resolveFenceConnectionMask,
  resolveStableLocalBiome,
  sanitizeStableProps,
  sanitizeStables,
  verifyStableAccessibility,
  type StablePropKind,
} from './stables';
import {
  applyMapEditorCellAction,
  createDefaultCustomMap,
  generateRandomMapLayers,
  normalizeCustomMapData,
} from './mapEditor';
import { MAP_PROPS_CATALOG } from './mapProps';
import { generateArcadeStage } from './dungeon';
import { TileType, type WallThemeId } from './types';
import type { AnyFloorTileKey } from '../engine/floorSpriteRegistry';
import { getOrthoFamilyFromKey, isEdgeAutotileFamily, type OrthoTileKey } from '../engine/orthogonalAutotileAtlas';

function makeOpenField(width = 28, height = 22) {
  const tiles = Array.from({ length: height }, (_, y) =>
    Array.from({ length: width }, (_, x) =>
      x === 0 || y === 0 || x === width - 1 || y === height - 1 ? TileType.WALL : TileType.EMPTY
    )
  );
  const voidMask = Array.from({ length: height }, () => Array.from({ length: width }, () => false));
  const floorTiles: (AnyFloorTileKey | null)[][] = Array.from({ length: height }, () =>
    Array.from({ length: width }, () => null as AnyFloorTileKey | null)
  );
  return { tiles, voidMask, floorTiles };
}

test('generateStableEstablishments deterministically builds intact & abandoned stables with wide doorways and stall mounts', () => {
  const field = makeOpenField(28, 22);
  const a = generateStableEstablishments({
    width: 28,
    height: 22,
    tiles: field.tiles,
    voidMask: field.voidMask,
    floorTiles: field.floorTiles,
    seed: 'rural-seed-1',
    wallTheme: 'moss',
    maxCount: 2,
  });
  const b = generateStableEstablishments({
    width: 28,
    height: 22,
    tiles: field.tiles,
    voidMask: field.voidMask,
    floorTiles: field.floorTiles,
    seed: 'rural-seed-1',
    wallTheme: 'moss',
    maxCount: 2,
  });

  assert.deepEqual(a, b);
  assert.equal(a.length, 2);

  const intact = a.find((e) => e.kind === 'stable');
  const abandoned = a.find((e) => e.kind === 'abandoned_stable');
  assert.ok(intact, 'Expected an intact stable establishment');
  assert.ok(abandoned, 'Expected an abandoned stable establishment');

  // Wide entrance & full internal accessibility (no closed boxes or blocked doorway lanes!)
  assert.ok(intact.entranceTiles.length >= 2);
  assert.ok(abandoned.entranceTiles.length >= 2);
  assert.equal(verifyStableAccessibility(intact), true);
  assert.equal(verifyStableAccessibility(abandoned), true);
  const intactSolid = new Set(
    intact.props.filter((p) => p.kind !== 'straw_bedding').map((p) => `${p.gx},${p.gy}`)
  );
  for (const et of intact.entranceTiles) {
    assert.equal(intactSolid.has(`${et.x},${et.y}`), false, `Entrance tile blocked at ${et.x},${et.y}`);
    assert.equal(intactSolid.has(`${et.x},${et.y - 1}`), false, `Tile straight inside entrance blocked at ${et.x},${et.y - 1}`);
  }
  const abandonedSolid = new Set(
    abandoned.props.filter((p) => p.kind !== 'straw_bedding_rotten').map((p) => `${p.gx},${p.gy}`)
  );
  for (const et of abandoned.entranceTiles) {
    assert.equal(abandonedSolid.has(`${et.x},${et.y}`), false, `Abandoned entrance tile blocked at ${et.x},${et.y}`);
    assert.equal(abandonedSolid.has(`${et.x},${et.y - 1}`), false, `Abandoned tile straight inside entrance blocked at ${et.x},${et.y - 1}`);
  }

  // Intact stable has all roofless rural elements (connected fences, troughs, hay, tools, bedding, lantern gate posts, mounts)
  const intactKinds = new Set(intact.props.map((p) => p.kind));
  assert.ok(intactKinds.has('fence_h'));
  assert.ok(intactKinds.has('fence_v'));
  assert.ok(intactKinds.has('water_trough'));
  assert.ok(intactKinds.has('feed_trough'));
  assert.ok(intactKinds.has('hay_bale'));
  assert.ok(intactKinds.has('tool_rack'));
  assert.ok(intactKinds.has('gate_post'));
  assert.ok(intactKinds.has('saddle_stand'));
  assert.ok(intactKinds.has('straw_bedding'));
  assert.ok(intact.mounts.length >= 1, 'Expected mounts assigned to stalls inside intact stable');
  assert.ok(intact.pathTiles.length >= 2, 'Expected connected exterior path tiles');

  // Abandoned stable has all roofless deteriorated elements (broken fences, dry trough, rotten hay, saddle stand, broken lanterns)
  const abandonedKinds = new Set(abandoned.props.map((p) => p.kind));
  assert.ok(abandonedKinds.has('fence_h_broken'));
  assert.ok(abandonedKinds.has('fence_v_broken'));
  assert.ok(abandonedKinds.has('water_trough_dry'));
  assert.ok(abandonedKinds.has('feed_trough_broken'));
  assert.ok(abandonedKinds.has('hay_bale_rotten'));
  assert.ok(abandonedKinds.has('tool_rack_abandoned'));
  assert.ok(abandonedKinds.has('saddle_stand_broken'));
  assert.ok(abandonedKinds.has('gate_post_broken'));
  assert.ok(abandonedKinds.has('straw_bedding_rotten'));
});

test('abandoned stables respect biome compatibility for invasive vegetation and never overlap hazards/spawns/each other', () => {
  const biomes: readonly WallThemeId[] = ['moss', 'stone', 'sandstone', 'ice', 'coral', 'volcanic', 'obsidian'];
  for (const biome of biomes) {
    const field = makeOpenField(28, 22);
    // Add water & lava patches right near center-west
    field.floorTiles[10][10] = 'pathWater_0';
    field.floorTiles[10][11] = 'pathWater_0';
    field.floorTiles[12][16] = 'pathLava_0';
    const spawns = [
      { x: 1, y: 1 },
      { x: 26, y: 1 },
      { x: 1, y: 20 },
      { x: 26, y: 20 },
    ];
    const stables = generateStableEstablishments({
      width: 28,
      height: 22,
      tiles: field.tiles,
      voidMask: field.voidMask,
      floorTiles: field.floorTiles,
      spawnPoints: spawns,
      seed: `biome-${biome}`,
      wallTheme: biome,
      maxCount: 2,
    });
    assert.ok(stables.length >= 1, `Expected at least 1 stable in biome ${biome}`);

    for (const est of stables) {
      for (const bp of est.biomeProps) {
        assert.equal(
          MAP_PROPS_CATALOG[bp.kind].biomes.includes(biome),
          true,
          `${biome}: invasive prop ${bp.kind} is incompatible with biome`
        );
      }
      for (let ry = est.y; ry < est.y + est.height; ry++) {
        for (let rx = est.x; rx < est.x + est.width; rx++) {
          assert.notEqual(field.floorTiles[ry][rx], 'pathWater_0');
          assert.notEqual(field.floorTiles[ry][rx], 'pathLava_0');
          for (const sp of spawns) {
            assert.ok(Math.abs(sp.x - rx) + Math.abs(sp.y - ry) >= 3);
          }
        }
      }
    }

    if (stables.length === 2) {
      const s0 = stables[0];
      const s1 = stables[1];
      const overlapX = s0.x < s1.x + s1.width && s0.x + s0.width > s1.x;
      const overlapY = s0.y < s1.y + s1.height && s0.y + s0.height > s1.y;
      assert.equal(overlapX && overlapY, false, `${biome}: stables overlapped each other`);
    }
  }
});

test('solid stable props transition intact -> damaged -> destroyed on bomb blast and release collision keys', () => {
  const field = makeOpenField(24, 18);
  const stables = generateStableEstablishments({
    width: 24,
    height: 18,
    tiles: field.tiles,
    voidMask: field.voidMask,
    seed: 'blast-stable',
    wallTheme: 'stone',
    maxCount: 1,
    preferredKind: 'stable',
  });
  assert.equal(stables.length, 1);
  const states = createStablePropRuntimeStates(stables);
  const fence = stables[0].props.find((p) => p.kind === 'fence_h');
  assert.ok(fence);
  const fk = `${fence.gx},${fence.gy}`;
  assert.equal(getSolidStablePropKeys(states).has(fk), true);

  // First blast swaps intact fence to broken fence sprite
  reactStablePropsToBlast(states, [{ gx: fence.gx, gy: fence.gy }]);
  assert.equal(states.get(fk)?.kind, 'fence_h_broken');
  assert.equal(states.get(fk)?.damageState, 'damaged');
  assert.equal(getSolidStablePropKeys(states).has(fk), true);

  // Second blast destroys broken fence and unblocks movement
  reactStablePropsToBlast(states, [{ gx: fence.gx, gy: fence.gy }]);
  assert.equal(states.get(fk)?.damageState, 'destroyed');
  assert.equal(getSolidStablePropKeys(states).has(fk), false);
});

test('applyStableConnectorPathsToFloors writes dirt autotile path keys without touching walls or water', () => {
  const field = makeOpenField(24, 18);
  const stables = generateStableEstablishments({
    width: 24,
    height: 18,
    tiles: field.tiles,
    voidMask: field.voidMask,
    floorTiles: field.floorTiles,
    seed: 'path-test',
    wallTheme: 'moss',
    maxCount: 1,
  });
  applyStableConnectorPathsToFloors({
    stables,
    floorTiles: field.floorTiles,
    tiles: field.tiles,
    voidMask: field.voidMask,
  });
  for (const pt of stables[0].pathTiles) {
    assert.ok(
      field.floorTiles[pt.y][pt.x]?.startsWith('pathDirt_'),
      `Expected pathDirt_* at connector tile (${pt.x},${pt.y}), got ${field.floorTiles[pt.y][pt.x]}`
    );
  }
});

test('generateArcadeStage integrates stables without overlapping blocks, enemies, items, rails, or trampolines', () => {
  const stage = generateArcadeStage({ seed: 'stable-stage-check', level: 1 });
  const stables = stage.stables ?? [];
  assert.equal(stables.length, 2, 'Expected both an intact and an abandoned stable on non-boss level 1');
  assert.ok(stables.some((e) => e.kind === 'stable'));
  assert.ok(stables.some((e) => e.kind === 'abandoned_stable'));
  const railKeys = new Set(stage.rails.map((r) => `${r.gx},${r.gy}`));
  for (const est of stables) {
    assert.equal(verifyStableAccessibility(est), true);
    for (const et of est.entranceTiles) {
      assert.equal(stage.tiles[et.y + 1]?.[et.x], TileType.EMPTY, `Entrance apron blocked at ${et.x},${et.y + 1}`);
      assert.equal(railKeys.has(`${et.x},${et.y + 1}`), false, `Rail crossed entrance apron at ${et.x},${et.y + 1}`);
    }
  }
  const reserved = getAllStableReservedKeys(stables);
  for (const k of reserved) {
    const [x, y] = k.split(',').map(Number);
    assert.notEqual(stage.tiles[y][x], TileType.WALL, `Wall overlapped stable at ${k}`);
    assert.notEqual(stage.tiles[y][x], TileType.BLOCK, `Block overlapped stable at ${k}`);
    assert.equal(railKeys.has(k), false, `Rail overlapped stable at ${k}`);
  }
  for (const e of stage.enemySpawns) {
    assert.equal(reserved.has(`${e.gx},${e.gy}`), false, `Enemy overlapped stable at (${e.gx},${e.gy})`);
  }
  for (const it of stage.itemSpawns) {
    assert.equal(reserved.has(`${it.gx},${it.gy}`), false, `Item overlapped stable at (${it.gx},${it.gy})`);
  }
  for (const tr of stage.trampolines) {
    assert.equal(reserved.has(`${tr.gx},${tr.gy}`), false, `Trampoline overlapped stable at (${tr.gx},${tr.gy})`);
  }
});

test('connectedRooms campaign stages generate stables when allowStables=true and skip when false', () => {
  const withStables = generateArcadeStage({
    seed: 'rooms-campaign-seed',
    level: 2,
    connectedRooms: true,
    allowStables: true,
  });
  const stables = withStables.stables ?? [];
  assert.ok(stables.length >= 1, 'Expected at least 1 stable in connected-room campaign stage');
  for (const est of stables) {
    assert.equal(verifyStableAccessibility(est), true);
  }
  const withoutStables = generateArcadeStage({
    seed: 'rooms-pvp-seed',
    level: 2,
    connectedRooms: true,
    allowStables: false,
  });
  assert.equal((withoutStables.stables ?? []).length, 0);
});

test('reactStablePropsToBlast reports destroyed abandoned loot props and sanitizeStables validates editor stables', () => {
  const field = makeOpenField(24, 18);
  const manual = buildSingleStableEstablishment({
    kind: 'abandoned_stable',
    x: 5,
    y: 5,
    biome: 'ice',
    width: 24,
    height: 18,
    tiles: field.tiles,
    voidMask: field.voidMask,
  });
  assert.ok(manual);
  const cleaned = sanitizeStables([manual], 24, 18, field.tiles, field.voidMask);
  assert.ok(cleaned && cleaned.length === 1);
  assert.equal(cleaned[0].kind, 'abandoned_stable');

  const states = createStablePropRuntimeStates(cleaned);
  const hay = cleaned[0].props.find((p) => p.kind === 'hay_bale_rotten');
  assert.ok(hay);
  const destroyed: Array<{ gx: number; gy: number; kind: StablePropKind }> = [];
  reactStablePropsToBlast(states, [{ gx: hay.gx, gy: hay.gy }], destroyed);
  assert.equal(destroyed.length, 1);
  assert.equal(isAbandonedLootPropKind(destroyed[0].kind), true);
});

test('all 18 roofless stable components have metadata, auto-connect fences/lanterns/walls, sanitize cleanly, and honor includeStables toggle', () => {
  assert.equal(STABLE_PROP_ORDER.length, 18);
  assert.equal(new Set(STABLE_PROP_ORDER).size, 18);
  let intactCount = 0;
  let abandonedCount = 0;
  for (const kind of STABLE_PROP_ORDER) {
    assert.ok(STABLE_PROP_DEFS[kind], `Missing def for ${kind}`);
    const meta = STABLE_PROP_META[kind];
    assert.ok(meta && meta.label.length > 0, `Missing meta label for ${kind}`);
    if (meta.group === 'intact') intactCount += 1;
    else abandonedCount += 1;
  }
  assert.equal(intactCount, 9);
  assert.equal(abandonedCount, 9);

  let map = createDefaultCustomMap();
  for (let y = 5; y <= 9; y++) {
    for (let x = 5; x <= 10; x++) {
      map.tiles[y][x] = TileType.EMPTY;
      map.voidMask[y][x] = false;
    }
  }
  // Wall cell to verify fences naturally anchor to WALL and reject placing props directly on WALL
  map.tiles[6][7] = TileType.WALL;

  // Place low prop on empty cell
  const r1 = applyMapEditorCellAction(map, 5, 5, { mode: 'stableProp', selectedStablePropKind: 'water_trough' });
  assert.ok(r1.next);
  map = r1.next;

  // Place ground prop on the same cell (different layer, both coexist)
  const r2 = applyMapEditorCellAction(map, 5, 5, { mode: 'stableProp', selectedStablePropKind: 'straw_bedding' });
  assert.ok(r2.next);
  map = r2.next;
  assert.equal(map.stableProps?.length, 2);

  // Reject placing any component directly on WALL
  const rBlocked = applyMapEditorCellAction(map, 7, 6, { mode: 'stableProp', selectedStablePropKind: 'hay_bale' });
  assert.equal(rBlocked.next, null);

  // Vertical fence auto-orientation: placing fence_h between gate_post lantern (N) and WALL (S) turns into fence_v
  const rPost = applyMapEditorCellAction(map, 7, 4, { mode: 'stableProp', selectedStablePropKind: 'gate_post' });
  assert.ok(rPost.next);
  map = rPost.next;
  const rFenceV = applyMapEditorCellAction(map, 7, 5, { mode: 'stableProp', selectedStablePropKind: 'fence_h' });
  assert.ok(rFenceV.next);
  map = rFenceV.next;
  assert.equal(
    map.stableProps?.find((p) => p.gx === 7 && p.gy === 5)?.kind,
    'fence_v',
    'Fence between north lantern post and south wall should auto-orient vertically'
  );

  // Verify neighbor bitmask detects both connectable props and solid WALL tiles
  const connSet = new Set(['7,4', '7,5']);
  const mask = resolveFenceConnectionMask(7, 5, (gx, gy) => connSet.has(`${gx},${gy}`), map.tiles);
  assert.equal(mask & FENCE_DIR_N, FENCE_DIR_N);
  assert.equal(mask & FENCE_DIR_S, FENCE_DIR_S);
  assert.equal(mask & FENCE_DIR_E, 0);
  assert.equal(mask & FENCE_DIR_W, 0);
  assert.equal(resolveAutoFenceKind('fence_h_broken', FENCE_DIR_N | FENCE_DIR_S), 'fence_v_broken');
  assert.equal(resolveAutoFenceKind('fence_v', FENCE_DIR_E | FENCE_DIR_W), 'fence_h');

  const oriented = autoOrientStableFences(
    [
      { gx: 2, gy: 2, kind: 'fence_v' },
      { gx: 3, gy: 2, kind: 'gate_post' },
    ]
  );
  assert.equal(oriented[0].kind, 'fence_h');

  // Sanitize drops legacy roof kinds, invalid kinds, border cells, wall cells, and duplicate layers
  const sanitized = sanitizeStableProps(
    [
      { gx: 5, gy: 5, kind: 'fence_h' },
      { gx: 5, gy: 5, kind: 'hay_bale_rotten' }, // overwrites same layer
      { gx: 7, gy: 6, kind: 'hay_bale' }, // on WALL -> dropped
      { gx: 0, gy: 0, kind: 'fence_h' }, // border -> dropped
      { gx: 6, gy: 6, kind: 'roof_awning' }, // legacy removed roof -> dropped
      { gx: 5, gy: 5, kind: 'roof_gable_damaged' }, // legacy removed roof -> dropped
      { gx: 5, gy: 5, kind: 'not_a_real_prop' }, // invalid kind -> dropped
    ],
    map.width,
    map.height,
    map.tiles,
    map.voidMask
  );
  assert.ok(sanitized);
  assert.equal(sanitized.length, 1);
  assert.equal(sanitized[0].kind, 'hay_bale_rotten');

  // Toggle includeStables OFF: saved pieces persist across normalizeCustomMapData, new placements blocked
  const disabledMap = { ...map, includeStables: false };
  const normalizedDisabled = normalizeCustomMapData(disabledMap);
  assert.ok(normalizedDisabled);
  assert.equal(normalizedDisabled.includeStables, false);
  assert.equal(normalizedDisabled.stableProps?.length, 4);

  const blockedWhenOff = applyMapEditorCellAction(normalizedDisabled, 6, 5, {
    mode: 'stableProp',
    selectedStablePropKind: 'fence_h',
  });
  assert.equal(blockedWhenOff.next, null);

  const normalizedEnabled = normalizeCustomMapData({ ...normalizedDisabled, includeStables: true });
  assert.ok(normalizedEnabled);
  assert.equal(normalizedEnabled.includeStables, undefined);
  assert.equal(normalizedEnabled.stableProps?.length, 4);
});

test('Map Editor generator builds complete roofless stables with autotiled dirt floor when includeStables is enabled', () => {
  const base = createDefaultCustomMap();
  const generatedOpen = generateRandomMapLayers(
    base,
    { floors: true, walls: true, blocks: true, rails: false, decorate: true },
    'editor-gen-stables-open',
    'mixed'
  );
  assert.ok((generatedOpen.stables ?? []).length >= 1, 'Expected generated open-field map to include complete stable(s)');
  for (const est of generatedOpen.stables!) {
    assert.equal(verifyStableAccessibility(est), true);
    for (let ry = est.y; ry < est.y + est.height; ry++) {
      for (let rx = est.x; rx < est.x + est.width; rx++) {
        assert.equal(generatedOpen.tiles[ry][rx], TileType.EMPTY, `Stable tile blocked at ${rx},${ry}`);
        assert.ok(
          generatedOpen.floorTiles[ry][rx]?.startsWith('pathDirt_'),
          `Expected dirt autotile floor inside stable at ${rx},${ry}, got ${generatedOpen.floorTiles[ry][rx]}`
        );
      }
    }
    const kinds = new Set(est.props.map((p) => p.kind));
    if (est.kind === 'stable') {
      assert.ok(kinds.has('fence_h'));
      assert.ok(kinds.has('fence_v'));
      assert.ok(kinds.has('gate_post'));
      assert.ok(kinds.has('hay_bale'));
      assert.ok(kinds.has('tool_rack'));
      assert.ok(kinds.has('water_trough'));
      assert.ok(kinds.has('feed_trough'));
      assert.ok(est.mounts.length >= 1);
    } else {
      assert.ok(kinds.has('fence_h_broken'));
      assert.ok(kinds.has('fence_v_broken'));
      assert.ok(kinds.has('gate_post_broken'));
      assert.ok(kinds.has('hay_bale_rotten'));
      assert.ok(kinds.has('tool_rack_abandoned'));
      assert.ok(kinds.has('water_trough_dry'));
      assert.ok(kinds.has('feed_trough_broken'));
    }
  }

  const generatedDisabled = generateRandomMapLayers(
    { ...base, includeStables: false },
    { floors: true, walls: true, blocks: true, rails: false, decorate: true },
    'editor-gen-stables-off',
    'mixed'
  );
  assert.equal((generatedDisabled.stables ?? []).length, 0);

  const generatedRooms = generateRandomMapLayers(
    base,
    { floors: true, walls: true, blocks: true, rails: false, decorate: true, connectedRooms: true, rooms: 4 },
    'editor-gen-stables-rooms',
    'mixed'
  );
  assert.ok((generatedRooms.stables ?? []).length >= 1, 'Expected generated connected-rooms map to include a complete stable');
  for (const est of generatedRooms.stables!) {
    assert.equal(verifyStableAccessibility(est), true);
  }
});

test('Map Editor generates both normal and abandoned stables and keeps terrain borders outside every stable footprint', () => {
  const base = createDefaultCustomMap();
  let intactMaps = 0;
  let abandonedMaps = 0;
  for (let i = 0; i < 16; i++) {
    const gen = generateRandomMapLayers(
      base,
      { floors: true, walls: true, blocks: true, rails: false, decorate: false },
      `mix-seed-${i}`,
      'mixed'
    );
    const stables = gen.stables ?? [];
    assert.ok(stables.length >= 1, `Expected stable in mix-seed-${i}`);
    if (stables.some((s) => s.kind === 'stable')) intactMaps += 1;
    if (stables.some((s) => s.kind === 'abandoned_stable')) abandonedMaps += 1;

    // Verify ZERO Bordes terreno overlays remain inside any generated stable footprint
    for (const est of stables) {
      for (let ry = est.y; ry < est.y + est.height; ry++) {
        for (let rx = est.x; rx < est.x + est.width; rx++) {
          const ok = gen.platformOverlays?.[ry]?.[rx] ?? null;
          const fam = ok ? getOrthoFamilyFromKey(ok) : null;
          assert.equal(
            Boolean(fam && isEdgeAutotileFamily(fam)),
            false,
            `Terrain border overlay ${ok} leaked inside stable at (${rx},${ry}) on mix-seed-${i}`
          );
        }
      }
    }
  }
  assert.ok(intactMaps >= 2, `Expected intact stables across 16 maps, got ${intactMaps}`);
  assert.ok(abandonedMaps >= 2, `Expected abandoned stables across 16 maps, got ${abandonedMaps}`);

  // Direct test: clearing edge overlays inside a stable removes interior edges and keeps exterior edges valid
  const field = makeOpenField(22, 16);
  const overlays: (OrthoTileKey | null)[][] = Array.from({ length: 16 }, () =>
    Array.from({ length: 22 }, () => null as OrthoTileKey | null)
  );
  for (let y = 3; y <= 12; y++) {
    for (let x = 4; x <= 14; x++) {
      overlays[y][x] = 'pathEdge_s_15_15';
    }
  }
  const manual = buildSingleStableEstablishment({
    kind: 'abandoned_stable',
    x: 6,
    y: 5,
    size: 'large',
    biome: 'stone',
    width: 22,
    height: 16,
    tiles: field.tiles,
    voidMask: field.voidMask,
    floorTiles: field.floorTiles,
    platformOverlays: overlays,
    seed: 'border-clear-test',
  });
  assert.ok(manual);
  applyStableConnectorPathsToFloors({
    stables: [manual],
    floorTiles: field.floorTiles,
    platformOverlays: overlays,
    tiles: field.tiles,
    voidMask: field.voidMask,
  });
  for (let ry = manual.y; ry < manual.y + manual.height; ry++) {
    for (let rx = manual.x; rx < manual.x + manual.width; rx++) {
      assert.equal(overlays[ry][rx], null, `Expected interior overlay cleared at (${rx},${ry})`);
    }
  }
  // Surviving exterior border cell right north of stable stays intact and re-resolved
  assert.ok(overlays[manual.y - 1][manual.x]?.startsWith('pathEdge_s_'));
  assert.notEqual(overlays[manual.y - 1][manual.x], 'pathEdge_s_15_15');
});

test('stables resolve and persist local biome in mixed-biome maps and stages never spawn pet eggs outside stables', () => {
  const field = makeOpenField(24, 18);
  const wallThemes: (WallThemeId | null)[][] = Array.from({ length: 18 }, (_, y) =>
    Array.from({ length: 24 }, (_, x) => (x < 12 ? 'ice' : 'volcanic'))
  );
  const estIce = resolveStableLocalBiome(
    { x: 3, y: 4, width: 7, height: 6 },
    wallThemes,
    null,
    'moss'
  );
  const estVolc = resolveStableLocalBiome(
    { x: 14, y: 4, width: 7, height: 6 },
    wallThemes,
    null,
    'moss'
  );
  assert.equal(estIce, 'ice');
  assert.equal(estVolc, 'volcanic');

  const generated = generateStableEstablishments({
    width: 24,
    height: 18,
    tiles: field.tiles,
    voidMask: field.voidMask,
    floorTiles: field.floorTiles,
    seed: 'mixed-biome-stables',
    wallTheme: 'moss',
    wallThemes,
    maxCount: 2,
  });
  assert.ok(generated.length >= 1);
  for (const est of generated) {
    assert.ok(est.biome === 'ice' || est.biome === 'volcanic', `Expected local biome, got ${est.biome}`);
    const cleaned = sanitizeStables([est], 24, 18, field.tiles, field.voidMask);
    assert.equal(cleaned?.[0]?.biome, est.biome);
  }

  // Open-field and connected-room campaign stages must never seed pet eggs inside regular blocks
  const petEggIds = new Set(['MOUNT_BEAST', 'PET_EGG_AMBER', 'PET_EGG_CRIMSON', 'PET_EGG_CYAN', 'PET_EGG_EMERALD']);
  for (const connectedRooms of [false, true]) {
    const stage = generateArcadeStage({
      seed: `no-outside-eggs-${connectedRooms}`,
      level: connectedRooms ? 2 : 1,
      connectedRooms,
      allowStables: true,
    });
    for (const it of stage.itemSpawns) {
      assert.equal(petEggIds.has(it.powerupId), false, `Found pet egg ${it.powerupId} outside stables`);
    }
  }
});

test('reachable roofless stable tiles receive accessMask=2 and stay visible via isTileMaskAccessible', async () => {
  const { TILE_SIZE } = await import('./types');
  const { computeAccessibleTileMask, isTileMaskAccessible } = await import('./vision');
  const field = makeOpenField(24, 18);
  const stables = generateStableEstablishments({
    width: 24,
    height: 18,
    tiles: field.tiles,
    voidMask: field.voidMask,
    floorTiles: field.floorTiles,
    seed: 'stable-visibility-mask',
    wallTheme: 'moss',
    maxCount: 1,
    preferredKind: 'stable',
  });
  assert.equal(stables.length, 1);
  const { mask } = computeAccessibleTileMask(
    field.tiles,
    [{ x: 2 * TILE_SIZE + 16, y: 2 * TILE_SIZE + 16 }],
    { voidMask: field.voidMask }
  );
  for (const prop of stables[0].props) {
    const idx = prop.gy * 24 + prop.gx;
    assert.equal(mask[idx], 2, `Expected open stable tile (${prop.gx},${prop.gy}) to have accessMask=2`);
    assert.equal(
      isTileMaskAccessible(mask, 24, 18, prop.gx, prop.gy),
      true,
      `Stable prop ${prop.kind} at (${prop.gx},${prop.gy}) must be visible in gameplay vision`
    );
  }
});



