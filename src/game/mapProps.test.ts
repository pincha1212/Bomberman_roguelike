import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BIOME_DECORATION_PROFILES,
  MAP_PROP_ORDER,
  MAP_PROPS_CATALOG,
  MAX_COMBAT_DECALS,
  autoDecorateMap,
  computeContextualWallDecorations,
  createPropRuntimeStates,
  getSolidPropBlockedKeys,
  isMapPropKind,
  isSolidPropKind,
  pushCombatDecal,
  reactPropsToBlast,
  rustlePropsNearEntity,
  sanitizeMapProps,
  tickPropRuntimeStates,
  type CombatDecal,
} from './mapProps';
import { TileType } from './types';

function makeSimpleArena(width = 15, height = 13) {
  const tiles = Array.from({ length: height }, (_, y) =>
    Array.from({ length: width }, (_, x) => {
      if (x === 0 || y === 0 || x === width - 1 || y === height - 1) return TileType.WALL;
      if (x % 2 === 0 && y % 2 === 0) return TileType.WALL;
      return TileType.EMPTY;
    })
  );
  const floorTiles = Array.from({ length: height }, () =>
    Array.from({ length: width }, () => null as string | null)
  );
  const voidMask = Array.from({ length: height }, () =>
    Array.from({ length: width }, () => false)
  );
  // Carve one void cell, one lava cell, and one water cell to verify rules
  voidMask[5][5] = true;
  tiles[5][5] = TileType.WALL;
  floorTiles[3][5] = 'lava_0';
  floorTiles[7][7] = 'water_0';
  const rails = [{ gx: 7, gy: 5, kind: 'straight' as const, rotation: 0 as const }];
  return {
    name: 'Test Arena',
    width,
    height,
    tiles,
    floorTiles,
    voidMask,
    rails,
    wallTheme: 'moss' as const,
  };
}

test('MAP_PROPS_CATALOG exposes exactly 60 valid biome props with blast reactions and coherent profiles', () => {
  assert.equal(MAP_PROP_ORDER.length, 60);
  for (const kind of MAP_PROP_ORDER) {
    assert.equal(isMapPropKind(kind), true);
    const def = MAP_PROPS_CATALOG[kind];
    assert.ok(def.label.length > 0);
    assert.ok(def.biomes.length > 0);
    assert.ok(def.blastReaction);
  }
  assert.equal(isMapPropKind('invalid_prop'), false);

  const allBiomes = ['stone', 'ice', 'volcanic', 'moss', 'coral', 'obsidian', 'sandstone'] as const;
  for (const biome of allBiomes) {
    const prof = BIOME_DECORATION_PROFILES[biome];
    assert.ok(prof.floraGround.length >= 2, `${biome}: expected floraGround entries`);
    assert.ok(prof.ruinGround.length >= 3, `${biome}: expected ruinGround entries`);
    assert.ok(prof.wallAnchoredProps.length >= 2, `${biome}: expected wallAnchoredProps entries`);
    assert.ok(prof.floorLights.length >= 2, `${biome}: expected floorLights entries`);
    const referenced = [
      ...prof.floraGround,
      ...prof.ruinGround,
      ...prof.shoreWaterLand,
      ...prof.shoreLavaLand,
      ...prof.wallAnchoredProps,
      ...prof.supplyProps,
      ...prof.floorLights,
      ...prof.wallOrnaments,
      ...prof.wallLights,
      ...prof.cornerProps,
    ];
    for (const kind of referenced) {
      assert.equal(
        MAP_PROPS_CATALOG[kind].biomes.includes(biome),
        true,
        `${biome}: BIOME_DECORATION_PROFILES references ${kind} which does not include ${biome}`
      );
    }
  }
});

test('autoDecorateMap respects wallMountable, water lilypads, voids, lava, rails, and spawns', () => {
  const arena = makeSimpleArena();
  const props = autoDecorateMap(arena, 42, { density: 'medium', layerScope: 'all' });
  assert.ok(props.length >= 6, `Expected at least 6 props, got ${props.length}`);

  const spawns = [
    { x: 1, y: 1 },
    { x: arena.width - 2, y: 1 },
    { x: 1, y: arena.height - 2 },
    { x: arena.width - 2, y: arena.height - 2 },
  ];

  const seen = new Set<string>();
  for (const p of props) {
    const key = `${p.gx},${p.gy}`;
    assert.equal(seen.has(key), false, `Duplicate prop at ${key}`);
    seen.add(key);
    assert.equal(arena.voidMask[p.gy][p.gx], false);
    const def = MAP_PROPS_CATALOG[p.kind];
    if (def.wallMountable) {
      assert.ok(
        arena.tiles[p.gy][p.gx] === TileType.WALL || arena.tiles[p.gy][p.gx] === TileType.EMPTY
      );
    } else {
      assert.equal(arena.tiles[p.gy][p.gx], TileType.EMPTY);
      assert.notEqual(arena.floorTiles[p.gy][p.gx], 'lava_0');
      if (arena.floorTiles[p.gy][p.gx] === 'water_0') {
        assert.equal(def.waterAllowed, true);
      }
      assert.equal(
        arena.rails.some((r) => r.gx === p.gx && r.gy === p.gy),
        false
      );
      assert.equal(
        spawns.some((sp) => sp.x === p.gx && sp.y === p.gy),
        false
      );
    }
  }
});

test('autoDecorateMap scales with density and preserves untouched layers in scoped mode', () => {
  const arena = makeSimpleArena(19, 15);
  const low = autoDecorateMap(arena, 123, { density: 'low', layerScope: 'ground' });
  const dense = autoDecorateMap(arena, 123, { density: 'dense', layerScope: 'ground' });
  assert.ok(dense.length >= low.length, `Expected dense (${dense.length}) >= low (${low.length})`);

  const customWall = { gx: 2, gy: 0, kind: 'wall_shield' as const, variant: 0 };
  const groundOnly = autoDecorateMap(arena, 77, {
    density: 'medium',
    layerScope: 'ground',
    existingProps: [customWall],
  });
  assert.ok(groundOnly.some((p) => p.gx === 2 && p.gy === 0 && p.kind === 'wall_shield'));
});

test('autoDecorateMap is deterministic for the same seed', () => {
  const arena = makeSimpleArena();
  assert.deepEqual(autoDecorateMap(arena, 999), autoDecorateMap(arena, 999));
});

test('sanitizeMapProps allows wallMountable props on walls while blocking non-wall props on walls', () => {
  const arena = makeSimpleArena();
  const sanitized = sanitizeMapProps(
    [
      { gx: 0, gy: 0, kind: 'bush' }, // outer perimeter non-wall -> dropped
      { gx: 2, gy: 0, kind: 'wall_torch' }, // wallMountable on perimeter wall -> kept
      { gx: 2, gy: 2, kind: 'lantern' }, // non-wall on WALL -> dropped
      { gx: 2, gy: 2, kind: 'wall_vine' }, // wallMountable on WALL -> kept
      { gx: 5, gy: 5, kind: 'crystal' }, // VOID -> dropped
      { gx: 3, gy: 3, kind: 'bush' },
      { gx: 3, gy: 3, kind: 'flowers' }, // duplicate coord -> dropped
      { gx: 4, gy: 3, kind: 'not_real' }, // invalid -> dropped
    ],
    arena.width,
    arena.height,
    arena.tiles,
    arena.voidMask
  );
  assert.deepEqual(sanitized, [
    { gx: 2, gy: 0, kind: 'wall_torch', variant: 0 },
    { gx: 2, gy: 2, kind: 'wall_vine', variant: 0 },
    { gx: 3, gy: 3, kind: 'bush', variant: 0 },
  ]);
});

test('computeContextualWallDecorations attaches details only to valid south faces and shorelines', () => {
  const arena = makeSimpleArena();
  const attachments = computeContextualWallDecorations({
    tiles: arena.tiles,
    voidMask: arena.voidMask,
    floorTiles: arena.floorTiles,
    wallTheme: arena.wallTheme,
  });
  assert.ok(attachments.length > 0);
  for (const att of attachments) {
    assert.equal(arena.voidMask[att.gy][att.gx], false);
    if (att.slot === 'south_face' || att.slot === 'corner_nw' || att.slot === 'corner_ne') {
      assert.equal(arena.tiles[att.gy][att.gx], TileType.WALL);
      assert.equal(arena.tiles[att.gy + 1][att.gx], TileType.EMPTY);
    } else if (att.slot === 'shore_water') {
      assert.equal(att.kind, 'lily_pad');
    } else if (att.slot === 'shore_lava') {
      assert.equal(att.kind, 'lava_vent');
    }
  }
});

test('reactive prop state machine rustles, reacts to blasts, and caps decals ring buffer', () => {
  const states = createPropRuntimeStates([
    { gx: 2, gy: 3, kind: 'flowers', variant: 0 },
    { gx: 3, gy: 3, kind: 'bush', variant: 0 },
    { gx: 4, gy: 3, kind: 'crate_small', variant: 0 },
    { gx: 5, gy: 3, kind: 'lantern', variant: 0 },
  ]);

  // Stealth bushes use a longer rustle window than ordinary vegetation.
  rustlePropsNearEntity(states, 3, 3, 'left');
  rustlePropsNearEntity(states, 2, 3, 'right');
  assert.ok((states.get('3,3')?.rustleTimerMs ?? 0) > 0);
  assert.equal(states.get('3,3')?.rustleDir, -1);
  assert.equal(states.get('2,3')?.rustleDir, 1);

  tickPropRuntimeStates(states, 200);
  assert.equal(states.get('3,3')?.rustleTimerMs, 180);
  assert.equal(states.get('2,3')?.rustleTimerMs, 140);

  const reaction = reactPropsToBlast(
    states,
    [
      { gx: 3, gy: 3 },
      { gx: 4, gy: 3 },
      { gx: 5, gy: 3 },
      { gx: 6, gy: 3 },
    ],
    48
  );
  // Stealth vegetation and solid destructible props (crate_small, lantern, etc.) are destroyed by direct blasts.
  assert.equal(states.get('3,3')?.damageState, 'destroyed');
  assert.equal(states.get('4,3')?.damageState, 'destroyed');
  assert.equal(states.get('5,3')?.damageState, 'destroyed');
  assert.equal(states.get('5,3')?.extinguishTimerMs, 0);
  assert.equal(reaction.bursts.length, 3);
  assert.equal(reaction.decals.length, 2);
  assert.ok(reaction.decals.every((d) => d.kind !== 'scorch' && d.kind !== 'slag_crack'));

  // Ring buffer cap enforcement
  const ring: CombatDecal[] = [];
  for (let i = 0; i < MAX_COMBAT_DECALS + 15; i++) {
    pushCombatDecal(ring, {
      x: i,
      y: 0,
      gx: 1,
      gy: 1,
      kind: 'scorch',
      angle: 0,
      scale: 1,
      alpha: 0.5,
      seed: 0.5,
    });
  }
  assert.equal(ring.length, MAX_COMBAT_DECALS);
});

test('autoDecorateMap enforces biome coherence, threshold/bottleneck protection, blockedCells, and PvP flag toggle', () => {
  const allBiomes = ['stone', 'ice', 'volcanic', 'moss', 'coral', 'obsidian', 'sandstone'] as const;

  for (const biome of allBiomes) {
    const baseArena = makeSimpleArena(21, 15);
    const arena = { ...baseArena, wallTheme: biome };
    // Bridge + approach cells to verify threshold protection
    arena.floorTiles[7][9] = 'pathFill_9';
    const overlays = Array.from({ length: arena.height }, () =>
      Array.from({ length: arena.width }, () => null as string | null)
    );
    overlays[7][9] = 'platform_straight_h';
    // Narrow 1-tile vertical doorway bottleneck at (11, 6)
    arena.tiles[6][10] = TileType.WALL;
    arena.tiles[6][12] = TileType.WALL;
    arena.tiles[6][11] = TileType.EMPTY;

    const blocked = [{ x: 3, y: 5 }, { x: 9, y: 3 }];
    const input = {
      ...arena,
      platformOverlays: overlays,
    };

    const nonPvpProps = autoDecorateMap(input, 2026, {
      density: 'high',
      layerScope: 'all',
      blockedCells: blocked,
      includeTeamFlags: false,
    });

    assert.equal(
      nonPvpProps.some((p) => p.kind === 'flag_red' || p.kind === 'flag_blue'),
      false,
      `${biome}: team flags should not spawn when includeTeamFlags is false`
    );

    for (const p of nonPvpProps) {
      const def = MAP_PROPS_CATALOG[p.kind];
      assert.equal(
        def.biomes.includes(biome),
        true,
        `${biome}: prop ${p.kind} does not belong to biome`
      );
      if (biome === 'coral') assert.notEqual(p.kind, 'wall_icicle');
      if (biome === 'ice') assert.notEqual(p.kind, 'coral_shell');
      if (biome === 'volcanic') assert.notEqual(p.kind, 'cactus');
      if (biome === 'moss') assert.notEqual(p.kind, 'mine_sign');

      if (!def.wallMountable) {
        assert.equal(
          blocked.some((b) => b.x === p.gx && b.y === p.gy),
          false,
          `${biome}: prop ${p.kind} overlapped blockedCell (${p.gx},${p.gy})`
        );
        // Must stay clear of bridge entrance tiles
        assert.equal(
          Math.abs(p.gx - 9) + Math.abs(p.gy - 7) === 1,
          false,
          `${biome}: prop ${p.kind} blocked bridge entrance at (${p.gx},${p.gy})`
        );
        // Must stay clear of 1-tile bottleneck (11,6)
        assert.equal(
          p.gx === 11 && p.gy === 6,
          false,
          `${biome}: prop ${p.kind} blocked 1-tile bottleneck`
        );
      }
    }

    const attachments = computeContextualWallDecorations({
      tiles: arena.tiles,
      voidMask: arena.voidMask,
      floorTiles: arena.floorTiles,
      platformOverlays: overlays,
      wallTheme: biome,
      blockedCells: blocked,
    });
    for (const att of attachments) {
      if (biome === 'coral') assert.notEqual(att.kind, 'wall_icicle');
      if (biome !== 'volcanic' && biome !== 'obsidian') {
        assert.notEqual(att.kind, 'lava_vent', `${biome}: lava_vent must only attach in volcanic/obsidian`);
      }
    }
  }

  // PvP mode emits team flags
  const pvpArena = makeSimpleArena(19, 15);
  const pvpProps = autoDecorateMap(pvpArena, 777, { includeTeamFlags: true });
  assert.ok(pvpProps.some((p) => p.kind === 'flag_blue'));
  assert.ok(pvpProps.some((p) => p.kind === 'flag_red'));
});

test('autoDecorateMap respects per-cell wallThemes/floorThemes and reactPropsToBlast is deterministic', () => {
  const arena = makeSimpleArena(19, 15);
  const wallThemes = Array.from({ length: arena.height }, (_, y) =>
    Array.from({ length: arena.width }, (_, x) => (x < 9 ? 'ice' as const : 'volcanic' as const))
  );
  const floorThemes = Array.from({ length: arena.height }, (_, y) =>
    Array.from({ length: arena.width }, (_, x) => (x < 9 ? 'ice' as const : 'volcanic' as const))
  );

  const props = autoDecorateMap(
    { ...arena, wallTheme: 'stone', wallThemes, floorThemes },
    321,
    { density: 'high', layerScope: 'all' }
  );

  for (const p of props) {
    const expectedBiome = p.gx < 9 ? 'ice' : 'volcanic';
    const def = MAP_PROPS_CATALOG[p.kind];
    assert.equal(
      def.biomes.includes(expectedBiome),
      true,
      `Multi-biome prop ${p.kind} at (${p.gx},${p.gy}) violated cell biome ${expectedBiome}`
    );
  }

  // Determinism check for reactPropsToBlast
  const makeStates = () =>
    createPropRuntimeStates([
      { gx: 2, gy: 3, kind: 'bush', variant: 0 },
      { gx: 4, gy: 3, kind: 'crate_small', variant: 0 },
    ]);
  const r1 = reactPropsToBlast(makeStates(), [{ gx: 2, gy: 3 }, { gx: 4, gy: 3 }], 48, 'moss');
  const r2 = reactPropsToBlast(makeStates(), [{ gx: 2, gy: 3 }, { gx: 4, gy: 3 }], 48, 'moss');
  assert.deepEqual(r1, r2);
});

test('autoDecorateMap avoids wedging moss_rocks into tight wall-water-road pinch tiles', () => {
  const arena = makeSimpleArena(15, 11);
  arena.wallTheme = 'moss';
  // Water channel bordering row 5; wall immediately above at (6, 3); dirt road at (6, 4)
  arena.tiles[3][6] = TileType.WALL;
  arena.floorTiles[4][6] = 'pathDirt_0';
  arena.floorTiles[5][6] = 'pathWater_0';
  arena.floorTiles[5][7] = 'pathWater_0';
  arena.floorTiles[5][8] = 'pathWater_0';

  for (let seed = 1; seed <= 12; seed += 1) {
    const props = autoDecorateMap(arena, seed, { density: 'dense', layerScope: 'ground' });
    const pinchedRock = props.find((p) => p.gx === 6 && p.gy === 4 && p.kind === 'moss_rocks');
    assert.equal(pinchedRock, undefined, `seed=${seed}: moss_rocks wedged into water+wall+dirt pinch at (6,4)`);
  }
});

test('solid props block until destroyed by blast and autoDecorateMap protects 3x3 choke points', () => {
  for (const kind of ['crate_small', 'barrel_deco', 'lantern', 'brazier', 'pillar_broken'] as const) {
    assert.equal(isSolidPropKind(kind), true, `${kind} should be marked solid`);
  }
  assert.equal(isSolidPropKind('flowers'), false);
  assert.equal(isSolidPropKind('bush'), false);

  const states = createPropRuntimeStates([
    { gx: 2, gy: 2, kind: 'barrel_deco', variant: 0 },
    { gx: 3, gy: 2, kind: 'brazier', variant: 0 },
    { gx: 4, gy: 2, kind: 'pillar_broken', variant: 0 },
    { gx: 5, gy: 2, kind: 'flowers', variant: 0 },
  ]);
  const blockedBefore = getSolidPropBlockedKeys(states);
  assert.deepEqual([...blockedBefore].sort(), ['2,2', '3,2', '4,2']);

  reactPropsToBlast(states, [{ gx: 2, gy: 2 }, { gx: 3, gy: 2 }], 48, 'stone');
  const blockedAfter = getSolidPropBlockedKeys(states);
  assert.deepEqual([...blockedAfter], ['4,2']);

  // Single open tile next to another solid blocker cannot trap or seal a 1-tile corridor
  const arena = makeSimpleArena(13, 11);
  arena.tiles[3][5] = TileType.WALL;
  arena.tiles[3][7] = TileType.WALL;
  arena.tiles[4][6] = TileType.WALL;
  for (let seed = 1; seed <= 8; seed += 1) {
    const props = autoDecorateMap(arena, seed, { density: 'high', layerScope: 'ground' });
    const solidAtGate = props.find((p) => p.gx === 6 && p.gy === 3 && isSolidPropKind(p.kind));
    assert.equal(solidAtGate, undefined, `Solid prop should not seal corridor gate at (6,3)`);
  }

  // All 13 newly added solid biome props also mark solid and unblock upon blast destruction
  const newSolids = [
    'sunken_amphora',
    'frozen_pine',
    'frost_pillar',
    'frozen_barrel',
    'desert_urn',
    'sand_obelisk',
    'moss_totem',
    'basalt_spire',
    'ash_cauldron',
    'obsidian_obelisk',
    'arcane_brazier',
    'stone_statue',
    'weapon_rack',
  ] as const;
  for (const kind of newSolids) {
    assert.equal(isSolidPropKind(kind), true, `${kind} should be marked solid`);
  }
  const newStates = createPropRuntimeStates([
    { gx: 2, gy: 2, kind: 'frozen_pine', variant: 0 },
    { gx: 3, gy: 2, kind: 'sand_obelisk', variant: 0 },
    { gx: 4, gy: 2, kind: 'ash_cauldron', variant: 0 },
  ]);
  assert.equal(getSolidPropBlockedKeys(newStates).size, 3);
  reactPropsToBlast(newStates, [{ gx: 2, gy: 2 }, { gx: 3, gy: 2 }], 48, 'ice');
  assert.deepEqual([...getSolidPropBlockedKeys(newStates)], ['4,2']);
});

test('autoDecorateMap and contextual shorelines follow floorTheme and per-cell floorThemes independently of wallTheme', () => {
  const arena = makeSimpleArena(21, 15);
  // Dungeon-style cobble/terrace floor keys paired with a different floor biome
  for (let y = 1; y < arena.height - 1; y += 1) {
    for (let x = 1; x < arena.width - 1; x += 1) {
      if (arena.tiles[y][x] === TileType.EMPTY && !arena.floorTiles[y][x]) {
        arena.floorTiles[y][x] = x % 2 === 0 ? 'pathFill_7' : 'pathFill_11';
      }
    }
  }

  for (const floorBiome of ['coral', 'ice', 'sandstone', 'volcanic', 'obsidian'] as const) {
    const props = autoDecorateMap(
      { ...arena, wallTheme: 'stone', floorTheme: floorBiome },
      909,
      { density: 'high', layerScope: 'all' }
    );
    const groundAndLow = props.filter((p) => !MAP_PROPS_CATALOG[p.kind].wallMountable);
    assert.ok(groundAndLow.length >= 4, `${floorBiome}: expected floor props on cobble/terrace surface`);
    for (const p of groundAndLow) {
      assert.equal(
        MAP_PROPS_CATALOG[p.kind].biomes.includes(floorBiome),
        true,
        `${floorBiome}: floor prop ${p.kind} did not match floorTheme`
      );
    }
    const wallOnly = props.filter((p) => MAP_PROPS_CATALOG[p.kind].wallMountable);
    for (const p of wallOnly) {
      assert.equal(
        MAP_PROPS_CATALOG[p.kind].biomes.includes('stone'),
        true,
        `${floorBiome}: wall prop ${p.kind} did not match wallTheme=stone`
      );
    }
  }

  // Split floorThemes (left = coral, right = ice) under neutral stone walls
  const splitFloorThemes = Array.from({ length: arena.height }, () =>
    Array.from({ length: arena.width }, (_, x) => (x < 10 ? ('coral' as const) : ('ice' as const)))
  );
  const splitProps = autoDecorateMap(
    { ...arena, wallTheme: 'stone', floorTheme: 'stone', floorThemes: splitFloorThemes },
    515,
    { density: 'high', layerScope: 'all' }
  );
  for (const p of splitProps) {
    const def = MAP_PROPS_CATALOG[p.kind];
    if (def.wallMountable) continue;
    const expectedFloorBiome = p.gx < 10 ? 'coral' : 'ice';
    assert.equal(
      def.biomes.includes(expectedFloorBiome),
      true,
      `Split floor prop ${p.kind} at (${p.gx},${p.gy}) should belong to ${expectedFloorBiome}`
    );
  }

  // Contextual shoreline attachments should follow floorTheme (volcanic lava_vent + no moss lily_pad on ice)
  const shoreArena = makeSimpleArena(21, 15);
  for (let x = 1; x <= 18; x += 2) {
    shoreArena.floorTiles[3][x] = 'lava_0';
    shoreArena.floorTiles[7][x] = 'water_0';
  }
  const iceFloorCtx = computeContextualWallDecorations({
    tiles: shoreArena.tiles,
    voidMask: shoreArena.voidMask,
    floorTiles: shoreArena.floorTiles,
    wallTheme: 'moss',
    floorTheme: 'ice',
  });
  assert.equal(
    iceFloorCtx.some((a) => a.slot === 'shore_water'),
    false,
    'ice floorTheme should suppress lily_pad shore attachments even when wallTheme is moss'
  );
  const mossFloorCtx = computeContextualWallDecorations({
    tiles: shoreArena.tiles,
    voidMask: shoreArena.voidMask,
    floorTiles: shoreArena.floorTiles,
    wallTheme: 'ice',
    floorTheme: 'moss',
  });
  assert.ok(
    mossFloorCtx.some((a) => a.slot === 'shore_water' && a.kind === 'lily_pad'),
    'moss floorTheme should emit lily_pad shore attachments even when wallTheme is ice'
  );
  const volcanicFloorCtx = computeContextualWallDecorations({
    tiles: shoreArena.tiles,
    voidMask: shoreArena.voidMask,
    floorTiles: shoreArena.floorTiles,
    wallTheme: 'stone',
    floorTheme: 'volcanic',
  });
  assert.ok(
    volcanicFloorCtx.some((a) => a.slot === 'shore_lava' && a.kind === 'lava_vent'),
    'volcanic floorTheme should emit lava_vent shore attachments even when wallTheme is stone'
  );
});



