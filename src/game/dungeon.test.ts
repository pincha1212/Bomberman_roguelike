import test from 'node:test';
import assert from 'node:assert/strict';
import { isHazardousFloorKey } from '../engine/floorSpriteRegistry';
import { isAnyStairsFloorKey, isBridgeFloorKey } from '../engine/orthogonalAutotileAtlas';
import {
  DESTRUCTIBLE_VARIANT_COUNT,
  WALL_THEMES,
  generateArcadeStage,
  getEmptyConnectedComponents,
  getReachableNonWallTiles,
  hasWalkableArticulationPoint,
  selectLevelDestructibleVariant,
  selectLevelWallTheme,
} from './dungeon';
import { getWorldBiomeByTheme, getWorldBiomeForLevel, resolveStageBiomeConfig } from './powerups';
import { isMiniBossStage } from './rules';
import { TileType } from './types';

function buildHazardBlockedKeys(map: ReturnType<typeof generateArcadeStage>): Set<string> {
  const blocked = new Set<string>();
  for (let y = 0; y < map.height; y++) {
    for (let x = 0; x < map.width; x++) {
      if (map.voidMask?.[y]?.[x]) continue;
      const floorKey = map.floorTiles?.[y]?.[x] ?? null;
      const overlayKey = map.platformOverlays?.[y]?.[x] ?? null;
      if (isHazardousFloorKey(floorKey, overlayKey)) {
        blocked.add(`${x},${y}`);
      }
    }
  }
  return blocked;
}

test('deterministic stage generation produces identical layouts for same seed', () => {
  const a = generateArcadeStage({
    seed: 'arcade-42',
    level: 1,
    isBoss: false,
  });
  const b = generateArcadeStage({
    seed: 'arcade-42',
    level: 1,
    isBoss: false,
  });

  assert.deepEqual(a.tiles, b.tiles);
  assert.deepEqual(a.voidMask, b.voidMask);
  assert.deepEqual(a.floorTiles, b.floorTiles);
  assert.deepEqual(a.platformOverlays, b.platformOverlays);
  assert.deepEqual(a.wallThemes, b.wallThemes);
  assert.deepEqual(a.enemySpawns, b.enemySpawns);
  assert.deepEqual(a.itemSpawns, b.itemSpawns);
  assert.equal(a.destructibleVariant, b.destructibleVariant);
});

test('single-arena campaign levels eliminate twin boards and vary sizes, carved shapes, stairs, and hazards', () => {
  const sizes = new Set<string>();
  const shapes = new Set<string>();
  let stagesWithHazards = 0;
  let stagesWithConnectors = 0;

  for (let level = 1; level <= 12; level++) {
    const isBoss = level % 4 === 0;
    const map = generateArcadeStage({
      seed: `verify-${level}`,
      level,
      isBoss,
      playerCount: 4,
    });

    assert.equal(map.platform, null, `Level ${level} must NOT generate a secondary twin board`);
    assert.equal(map.castleLayout, null, `Level ${level} must NOT use legacy castleLayout`);
    assert.ok(map.floorTiles && map.floorTiles.length === map.height, `Level ${level} must populate autotile floors`);
    assert.ok(map.spawnPoints && map.spawnPoints.length === 4, `Level ${level} must provide 4 shape-aware spawns`);

    sizes.add(`${map.width}x${map.height}`);
    if (map.shape) shapes.add(map.shape);

    const hazardKeys = buildHazardBlockedKeys(map);
    if (hazardKeys.size > 0) stagesWithHazards += 1;

    // Every corner spawn must be EMPTY, non-hazard, non-void, with >=2 walkable exits
    const spawns = map.spawnPoints!;
    for (const sp of spawns) {
      assert.equal(map.voidMask?.[sp.y]?.[sp.x] ?? false, false, `Spawn (${sp.x},${sp.y}) cannot be in void`);
      assert.equal(map.tiles[sp.y][sp.x], TileType.EMPTY, `Spawn (${sp.x},${sp.y}) must be EMPTY`);
      assert.equal(hazardKeys.has(`${sp.x},${sp.y}`), false, `Spawn (${sp.x},${sp.y}) cannot be water/lava`);
      const exits = [
        { x: sp.x - 1, y: sp.y },
        { x: sp.x + 1, y: sp.y },
        { x: sp.x, y: sp.y - 1 },
        { x: sp.x, y: sp.y + 1 },
      ].filter(
        (pt) =>
          map.tiles[pt.y]?.[pt.x] === TileType.EMPTY &&
          !hazardKeys.has(`${pt.x},${pt.y}`) &&
          !(map.voidMask?.[pt.y]?.[pt.x] ?? false)
      );
      assert.ok(exits.length >= 2, `Level ${level} spawn (${sp.x},${sp.y}) must have >=2 walkable exits`);
    }

    const reachable = getReachableNonWallTiles(map.tiles, map.playerSpawn, hazardKeys);
    assert.ok(reachable.size >= 40, `Stage ${level} should have generous walkable area`);
    for (const sp of spawns) {
      assert.equal(reachable.has(`${sp.x},${sp.y}`), true, `Level ${level} spawn (${sp.x},${sp.y}) must connect`);
    }

    // Count stairs/bridge connectors & verify none carry blocks or walls
    let connectorCount = 0;
    for (let y = 1; y < map.height - 1; y++) {
      for (let x = 1; x < map.width - 1; x++) {
        const floor = map.floorTiles?.[y]?.[x] ?? null;
        const overlay = map.platformOverlays?.[y]?.[x] ?? null;
        if (isAnyStairsFloorKey(floor) || isAnyStairsFloorKey(overlay) || isBridgeFloorKey(floor) || isBridgeFloorKey(overlay)) {
          connectorCount += 1;
          assert.equal(map.tiles[y][x], TileType.EMPTY, `Connector at (${x},${y}) on level ${level} must stay EMPTY`);
        }
        // Check no destructible block spawns directly inside unbridged water/lava
        if (hazardKeys.has(`${x},${y}`)) {
          assert.equal(map.tiles[y][x], TileType.EMPTY, `Water/lava at (${x},${y}) must remain free of blocks`);
        }
      }
    }
    if (connectorCount > 0) stagesWithConnectors += 1;

    // Verify water/lava pockets are small divider islands (not whole-map floods)
    if (hazardKeys.size > 0) {
      const seenHaz = new Set<string>();
      for (const hk of hazardKeys) {
        if (seenHaz.has(hk)) continue;
        const [hx, hy] = hk.split(',').map(Number);
        const q = [{ x: hx, y: hy }];
        seenHaz.add(hk);
        let pocketSize = 0;
        while (q.length > 0) {
          const cur = q.shift()!;
          pocketSize += 1;
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const nk = `${cur.x + dx},${cur.y + dy}`;
            if (hazardKeys.has(nk) && !seenHaz.has(nk)) {
              seenHaz.add(nk);
              q.push({ x: cur.x + dx, y: cur.y + dy });
            }
          }
        }
        assert.ok(pocketSize >= 2 && pocketSize <= 6, `Level ${level} hazard pocket size ${pocketSize} should be a compact divider (2-6 tiles)`);
      }
    }

    // Every enemy spawns safely outside spawn safety zones, on non-hazard tiles, in the world roster
    const levelBiome = getWorldBiomeForLevel(level);
    const miniBossCount = map.enemySpawns.filter((e) => e.type === 'DEATH_ECHO').length;
    assert.equal(
      miniBossCount,
      0,
      `Level ${level} must not spawn a random DEATH_ECHO without a player death snapshot`
    );
    for (const enemy of map.enemySpawns) {
      assert.equal(hazardKeys.has(`${enemy.gx},${enemy.gy}`), false, `Enemy at level ${level} cannot spawn in water/lava`);
      if (enemy.type !== 'DEATH_ECHO') {
        assert.equal(
          levelBiome.enemyRoster.includes(enemy.type),
          true,
          `Enemy ${enemy.type} at level ${level} must belong to biome roster (${levelBiome.wallTheme})`
        );
      }
      for (const sp of spawns) {
        const dist = Math.hypot(enemy.gx - sp.x, enemy.gy - sp.y);
        assert.ok(dist >= 4, `Enemy at (${enemy.gx},${enemy.gy}) too close to spawn (${sp.x},${sp.y}) (${dist})`);
      }
      assert.equal(
        reachable.has(`${enemy.gx},${enemy.gy}`),
        true,
        `Enemy at level ${level} must be reachable from spawn`
      );
    }

    // Every level pre-seeds a variant pet egg inside a destructible block on safe land
    const petEggIds = new Set(['PET_EGG_AMBER', 'PET_EGG_CRIMSON', 'PET_EGG_CYAN', 'PET_EGG_EMERALD']);
    const mountSpawn = map.itemSpawns.find((it) => petEggIds.has(it.powerupId));
    assert.ok(mountSpawn, `Level ${level} must pre-seed a variant pet egg`);
    assert.equal(map.tiles[mountSpawn.gy][mountSpawn.gx], TileType.BLOCK);
    assert.equal(hazardKeys.has(`${mountSpawn.gx},${mountSpawn.gy}`), false);

    // Every trampoline spawns strictly on open, walkable non-hazard EMPTY floor
    assert.ok(map.trampolines.length >= 2, `Level ${level} should generate trampolines`);
    const enemyCoords = new Set(map.enemySpawns.map((e) => `${e.gx},${e.gy}`));
    for (const tr of map.trampolines) {
      assert.equal(map.tiles[tr.gy][tr.gx], TileType.EMPTY);
      assert.equal(hazardKeys.has(`${tr.gx},${tr.gy}`), false);
      assert.equal(enemyCoords.has(`${tr.gx},${tr.gy}`), false);
      for (const sp of spawns) {
        const dist = Math.abs(tr.gx - sp.x) + Math.abs(tr.gy - sp.y);
        assert.ok(dist >= 3, `Trampoline must respect spawn (${sp.x},${sp.y}) safe zone`);
      }
    }
  }

  assert.ok(sizes.size >= 4, `Expected varied map dimensions across campaign, got ${[...sizes]}`);
  assert.ok(shapes.size >= 4, `Expected varied carved map shapes across campaign, got ${[...shapes]}`);
  assert.ok(stagesWithHazards >= 4, `Expected water/lava divider pockets across stages, got ${stagesWithHazards}`);
  assert.ok(stagesWithConnectors >= 4, `Expected stairs/bridge room connectors across stages, got ${stagesWithConnectors}`);
});

test('each level selects a single valid destructible sprite variant while preserving random block placement', () => {
  const chosenAcrossLevels = new Set<number>();
  let prevVariant = -1;

  for (let level = 1; level <= 15; level++) {
    const map = generateArcadeStage({
      seed: 'single-destructible-run',
      level,
    });

    assert.equal(Number.isInteger(map.destructibleVariant), true);
    assert.ok(
      map.destructibleVariant >= 0 && map.destructibleVariant < DESTRUCTIBLE_VARIANT_COUNT,
      `destructibleVariant ${map.destructibleVariant} out of range`
    );
    assert.notEqual(
      map.destructibleVariant,
      prevVariant,
      `Level ${level} should not repeat level ${level - 1} destructible sprite`
    );
    assert.equal(
      map.destructibleVariant,
      selectLevelDestructibleVariant('single-destructible-run', level)
    );

    prevVariant = map.destructibleVariant;
    chosenAcrossLevels.add(map.destructibleVariant);

    let blockCount = 0;
    for (let y = 0; y < map.height; y++) {
      for (let x = 0; x < map.width; x++) {
        if (map.tiles[y][x] === TileType.BLOCK) {
          blockCount += 1;
        }
      }
    }
    assert.ok(blockCount > 0, `Level ${level} should distribute destructible blocks across the arena`);
  }

  assert.ok(chosenAcrossLevels.size > 1, 'Different levels should use different single destructible sprites');
});

test('random mazes vary wall layouts, stay 100% biconnected around hazards/voids, and never enclose enemies', () => {
  const wallSignatures = new Set<string>();
  const wallMasksSeen = new Set<number>();

  for (let i = 0; i < 36; i++) {
    const level = (i % 12) + 1;
    const isBoss = level % 4 === 0;
    const map = generateArcadeStage({
      seed: `maze-audit-${i}`,
      level,
      isBoss,
    });
    const hazardKeys = buildHazardBlockedKeys(map);

    // 1. All walkable (non-wall, non-hazard) tiles form a single biconnected component
    const reachable = getReachableNonWallTiles(map.tiles, map.playerSpawn, hazardKeys);
    let walkableCount = 0;
    let wallSig = '';

    for (let y = 0; y < map.height; y++) {
      for (let x = 0; x < map.width; x++) {
        if (map.tiles[y][x] !== TileType.WALL) {
          if (!hazardKeys.has(`${x},${y}`)) walkableCount += 1;
        } else if (!(map.voidMask?.[y]?.[x] ?? false)) {
          wallSig += `${x},${y};`;
          const mask =
            (map.tiles[y - 1]?.[x] === TileType.WALL ? 1 : 0) |
            (map.tiles[y]?.[x + 1] === TileType.WALL ? 2 : 0) |
            (map.tiles[y + 1]?.[x] === TileType.WALL ? 4 : 0) |
            (map.tiles[y]?.[x - 1] === TileType.WALL ? 8 : 0);
          wallMasksSeen.add(mask);
        }
      }
    }

    assert.equal(
      reachable.size,
      walkableCount,
      `Stage ${i} (level ${level}) has enclosed walkable pocket (${reachable.size} vs ${walkableCount})`
    );
    assert.equal(
      hasWalkableArticulationPoint(map.tiles, map.playerSpawn, hazardKeys),
      false,
      `Stage ${i} (level ${level}) must remain biconnected around all walls and water/lava dividers`
    );

    if (!isBoss) {
      wallSignatures.add(wallSig);
    }

    // 2. Every enemy spawns in an open EMPTY walkable component of >= 8 tiles
    const { componentId, sizes } = getEmptyConnectedComponents(map.tiles, hazardKeys);
    assert.ok(map.enemySpawns.length >= (isBoss ? 1 : 3), `Stage ${i} must spawn enemies`);
    for (const enemy of map.enemySpawns) {
      assert.equal(map.tiles[enemy.gy][enemy.gx], TileType.EMPTY);
      assert.equal(hazardKeys.has(`${enemy.gx},${enemy.gy}`), false);
      const cid = componentId[enemy.gy][enemy.gx];
      assert.ok(cid >= 0, 'Enemy must belong to a valid EMPTY component');
      assert.ok(
        sizes[cid] >= 8,
        `Enemy at (${enemy.gx},${enemy.gy}) on stage ${i} enclosed in small pocket of size ${sizes[cid]}`
      );
    }
  }

  assert.ok(wallSignatures.size >= 8, 'Procedural stages should vary their wall topologies');
  assert.ok(wallMasksSeen.size >= 10, 'Random mazes should exercise varied wall neighbor shapes');
});

test('interior walls never create dead ends or uncarved 2x2 blobs while sealing every void cutout', () => {
  for (let i = 0; i < 24; i++) {
    const level = (i % 12) + 1;
    const map = generateArcadeStage({
      seed: `topology-${i}`,
      level,
    });
    const hazardKeys = buildHazardBlockedKeys(map);

    for (let y = 1; y < map.height - 1; y++) {
      for (let x = 1; x < map.width - 1; x++) {
        if (map.voidMask?.[y]?.[x]) {
          assert.equal(map.tiles[y][x], TileType.WALL, `Void cell (${x},${y}) must remain WALL`);
          continue;
        }
        const touchesVoid =
          map.voidMask?.[y - 1]?.[x] ||
          map.voidMask?.[y + 1]?.[x] ||
          map.voidMask?.[y]?.[x - 1] ||
          map.voidMask?.[y]?.[x + 1];
        if (touchesVoid) {
          assert.equal(map.tiles[y][x], TileType.WALL, `Void perimeter (${x},${y}) must stay sealed`);
          continue;
        }

        if (map.tiles[y][x] !== TileType.WALL && !hazardKeys.has(`${x},${y}`)) {
          let exits = 0;
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const nx = x + dx;
            const ny = y + dy;
            if (map.tiles[ny]?.[nx] !== TileType.WALL && !hazardKeys.has(`${nx},${ny}`)) {
              exits += 1;
            }
          }
          assert.ok(exits >= 2, `Level ${level} stage ${i} dead-end walkable tile (${exits} exits) at (${x},${y})`);
        }

        if (
          x < map.width - 2 &&
          y < map.height - 2 &&
          !(map.voidMask?.[y]?.[x] || map.voidMask?.[y]?.[x + 1] || map.voidMask?.[y + 1]?.[x] || map.voidMask?.[y + 1]?.[x + 1])
        ) {
          const is2x2 =
            map.tiles[y][x] === TileType.WALL &&
            map.tiles[y][x + 1] === TileType.WALL &&
            map.tiles[y + 1][x] === TileType.WALL &&
            map.tiles[y + 1][x + 1] === TileType.WALL;
          assert.equal(is2x2, false, `Unexpected 2x2 interior wall at (${x},${y}) on level ${level}`);
        }
      }
    }
  }
});

test('each level selects its progressive world biome theme in fixed 4-stage order across levels 1-28', () => {
  const seenThemes = new Set<string>();
  const expectedByLevelRange = (level: number) => {
    const idx = Math.floor((level - 1) / 4) % WALL_THEMES.length;
    return WALL_THEMES[idx];
  };

  for (let level = 1; level <= 28; level++) {
    const seed = `world-progression-${level}`;
    const mapA = generateArcadeStage({ seed, level });
    const mapB = generateArcadeStage({ seed, level });
    const biome = getWorldBiomeForLevel(level);

    assert.equal(WALL_THEMES.includes(mapA.wallTheme), true);
    assert.equal(mapA.wallTheme, mapB.wallTheme);
    assert.equal(mapA.wallTheme, selectLevelWallTheme(seed, level));
    assert.equal(mapA.wallTheme, expectedByLevelRange(level));
    assert.equal(mapA.worldIndex, biome.worldIndex);
    assert.equal(mapA.bossType, biome.bossType);
    assert.equal(
      biome.destructiblePool.includes(mapA.destructibleVariant),
      true,
      `Level ${level} destructibleVariant ${mapA.destructibleVariant} must come from ${biome.wallTheme} pool`
    );
    seenThemes.add(mapA.wallTheme);
  }

  for (const theme of WALL_THEMES) {
    assert.equal(seenThemes.has(theme), true, `Expected ${theme} wall theme across progressive worlds`);
  }
});

test('adventure and co-op share identical biome identity and never mix foreign wallThemes across levels 1-28', () => {
  for (let level = 1; level <= 28; level++) {
    const seed = `coop-parity-${level}`;
    const connectedRooms = level % 4 === 2 || level % 4 === 3;
    const solo = generateArcadeStage({ seed, level, playerCount: 1, connectedRooms });
    const coop = generateArcadeStage({ seed, level, playerCount: 4, connectedRooms });
    const expectedBiome = getWorldBiomeForLevel(level);

    assert.equal(solo.wallTheme, expectedBiome.wallTheme);
    assert.equal(coop.wallTheme, solo.wallTheme);
    assert.equal(coop.worldIndex, solo.worldIndex);
    assert.equal(coop.bossType, solo.bossType);
    assert.equal(coop.destructibleVariant, solo.destructibleVariant);
    assert.equal(solo.floorTheme, expectedBiome.wallTheme);
    assert.equal(coop.floorTheme, expectedBiome.wallTheme);

    for (const stage of [solo, coop]) {
      if (!stage.wallThemes) continue;
      for (let y = 0; y < stage.height; y++) {
        for (let x = 0; x < stage.width; x++) {
          const cellTheme = stage.wallThemes[y]?.[x];
          if (cellTheme !== null && cellTheme !== undefined) {
            assert.equal(
              cellTheme,
              stage.wallTheme,
              `Foreign biome "${cellTheme}" leaked into level ${level} (${stage.wallTheme}) at (${x},${y})`
            );
          }
        }
      }
    }
  }
});

test('resolveStageBiomeConfig and selectLevelDestructibleVariant respect session kind and explicit themes', () => {
  // Adventure ignores arena and custom overrides
  const adv = resolveStageBiomeConfig({
    sessionKind: 'adventure',
    level: 9,
    arenaWallTheme: 'ice',
    customMapWallTheme: 'coral',
  });
  assert.equal(adv.biome.wallTheme, 'volcanic');
  assert.equal(adv.usedFallback, false);

  // Custom map keeps its own biome even when level would be stone (Lv 1)
  const custom = resolveStageBiomeConfig({
    sessionKind: 'custom_map',
    level: 1,
    customMapWallTheme: 'obsidian',
    arenaWallTheme: 'moss',
  });
  assert.equal(custom.biome.wallTheme, 'obsidian');
  assert.equal(custom.usedFallback, false);

  // Missing custom map biome flags fallback transparently
  const customMissing = resolveStageBiomeConfig({
    sessionKind: 'editor_test',
    level: 5,
    customMapWallTheme: null,
  });
  assert.equal(customMissing.biome.wallTheme, 'ice');
  assert.equal(customMissing.usedFallback, true);

  // PvP / Survival honor arena choice
  const pvp = resolveStageBiomeConfig({
    sessionKind: 'pvp',
    level: 1,
    arenaWallTheme: 'sandstone',
  });
  assert.equal(pvp.biome.wallTheme, 'sandstone');
  assert.equal(pvp.usedFallback, false);

  // Explicit destructible variant stays inside the requested biome pool
  const explicitTheme = 'coral';
  const variant = selectLevelDestructibleVariant('override-seed', 1, DESTRUCTIBLE_VARIANT_COUNT, explicitTheme);
  assert.equal(getWorldBiomeByTheme(explicitTheme).destructiblePool.includes(variant), true);
});

