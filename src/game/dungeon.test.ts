import test from 'node:test';
import assert from 'node:assert/strict';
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
import { getWorldBiomeForLevel } from './powerups';
import { getCornerSpawnPoints } from './modes';
import { isMiniBossStage } from './rules';
import { TileType } from './types';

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
  assert.deepEqual(a.enemySpawns, b.enemySpawns);
  assert.deepEqual(a.itemSpawns, b.itemSpawns);
  assert.equal(a.destructibleVariant, b.destructibleVariant);
});

test('player always spawns at (1,1) with >=2 open escape tiles and pre-seeded Beast Mount eggs', () => {
  for (let level = 1; level <= 12; level++) {
    const isBoss = level % 4 === 0;
    const map = generateArcadeStage({
      seed: `verify-${level}`,
      level,
      isBoss,
    });

    assert.equal(map.playerSpawn.x, 1);
    assert.equal(map.playerSpawn.y, 1);
    assert.equal(map.tiles[1][1], TileType.EMPTY);
    assert.equal(map.tiles[1][2], TileType.EMPTY);
    assert.equal(map.tiles[2][1], TileType.EMPTY);

    const reachable = getReachableNonWallTiles(map.tiles, map.playerSpawn);
    assert.ok(reachable.size >= 15, `Stage ${level} should have walkable tiles`);

    // Every enemy spawns at least 4 radial tiles from playerSpawn, belongs to the world roster (or DEATH_ECHO mini-boss on level % 4 === 3), and is reachable
    const levelBiome = getWorldBiomeForLevel(level);
    const miniBossCount = map.enemySpawns.filter((e) => e.type === 'DEATH_ECHO').length;
    assert.equal(
      miniBossCount,
      isMiniBossStage(level) ? 1 : 0,
      `Level ${level} mini-boss count mismatch`
    );
    for (const enemy of map.enemySpawns) {
      if (enemy.type !== 'DEATH_ECHO') {
        assert.equal(
          levelBiome.enemyRoster.includes(enemy.type),
          true,
          `Enemy ${enemy.type} at level ${level} must belong to biome roster (${levelBiome.wallTheme})`
        );
      }
      const dist = Math.hypot(enemy.gx - 1, enemy.gy - 1);
      assert.ok(dist >= 4, `Enemy at (${enemy.gx},${enemy.gy}) too close to spawn (${dist})`);
      assert.equal(
        reachable.has(`${enemy.gx},${enemy.gy}`),
        true,
        `Enemy at level ${level} must be reachable from spawn`
      );
    }

    // Every level pre-seeds a variant pet egg inside a destructible block
    const petEggIds = new Set(['PET_EGG_AMBER', 'PET_EGG_CRIMSON', 'PET_EGG_CYAN', 'PET_EGG_EMERALD']);
    const mountSpawn = map.itemSpawns.find((it) => petEggIds.has(it.powerupId));
    assert.ok(mountSpawn, `Level ${level} must pre-seed a variant pet egg`);
    assert.equal(map.tiles[mountSpawn.gy][mountSpawn.gx], TileType.BLOCK);

    // Every trampoline spawns strictly on an open EMPTY floor tile (no blocks or walls)
    assert.ok(map.trampolines.length >= 2, `Level ${level} should generate trampolines`);
    const enemyCoords = new Set(map.enemySpawns.map((e) => `${e.gx},${e.gy}`));
    for (const tr of map.trampolines) {
      assert.equal(
        map.tiles[tr.gy][tr.gx],
        TileType.EMPTY,
        `Trampoline at (${tr.gx},${tr.gy}) must be on EMPTY floor tile`
      );
      assert.equal(enemyCoords.has(`${tr.gx},${tr.gy}`), false);
      const dist = Math.abs(tr.gx - map.playerSpawn.x) + Math.abs(tr.gy - map.playerSpawn.y);
      assert.ok(dist >= 3, `Trampoline must respect player spawn safe zone`);
    }
  }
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

test('random mazes vary wall layouts, stay 100% connected, and never enclose enemies', () => {
  const wallSignatures = new Set<string>();
  const wallMasksSeen = new Set<number>();

  for (let i = 0; i < 40; i++) {
    const level = (i % 12) + 1;
    const isBoss = level % 4 === 0;
    const map = generateArcadeStage({
      seed: `maze-audit-${i}`,
      level,
      isBoss,
    });

    // 1. All non-wall tiles form a single connected component (no sealed rooms)
    const reachable = getReachableNonWallTiles(map.tiles, map.playerSpawn);
    let nonWallCount = 0;
    let wallSig = '';

    for (let y = 0; y < map.height; y++) {
      for (let x = 0; x < map.width; x++) {
        if (map.tiles[y][x] !== TileType.WALL) {
          nonWallCount += 1;
        } else {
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
      nonWallCount,
      `Stage ${i} (level ${level}) has enclosed non-wall pocket (${reachable.size} vs ${nonWallCount})`
    );
    if (!isBoss) {
      wallSignatures.add(wallSig);
    }

    // 2. Every enemy spawns in an open EMPTY connected component of >= 8 tiles (never boxed in)
    const { componentId, sizes } = getEmptyConnectedComponents(map.tiles);
    assert.ok(map.enemySpawns.length >= (isBoss ? 1 : 3), `Stage ${i} must spawn enemies`);
    for (const enemy of map.enemySpawns) {
      assert.equal(map.tiles[enemy.gy][enemy.gx], TileType.EMPTY);
      const cid = componentId[enemy.gy][enemy.gx];
      assert.ok(cid >= 0, 'Enemy must belong to a valid EMPTY component');
      assert.ok(
        sizes[cid] >= 8,
        `Enemy at (${enemy.gx},${enemy.gy}) on stage ${i} enclosed in small pocket of size ${sizes[cid]}`
      );
    }
  }

  assert.ok(wallSignatures.size >= 8, 'Procedural stages after the authored opening should still vary their wall topologies');
  assert.ok(wallMasksSeen.size >= 10, 'Random mazes should exercise varied wall neighbor shapes (corners, runs, junctions, pillars)');
});

test('levels 1-3 use the castle courtyard with four open stairways and distinct surface zones', () => {
  for (let level = 1; level <= 3; level++) {
    const stage = generateArcadeStage({ seed: `castle-courtyard-${level}`, level });
    const layout = stage.castleLayout;
    assert.ok(layout, `Level ${level} should use the authored courtyard`);
    assert.equal(layout.variant, level);
    assert.equal(layout.surfaceTiles.length, stage.height);
    assert.equal(layout.surfaceTiles[0].length, stage.width);
    assert.equal(layout.staircases.length, 4);
    assert.deepEqual(layout.keepBounds, { x: 9, y: 8, width: 12, height: 10 });

    const reachable = getReachableNonWallTiles(stage.tiles, stage.playerSpawn);
    for (const stair of layout.staircases) {
      for (let dy = 0; dy < stair.length; dy++) {
        for (let dx = 0; dx < stair.width; dx++) {
          const gx = stair.gx + dx;
          const gy = stair.gy + dy;
          assert.equal(stage.tiles[gy]?.[gx], TileType.EMPTY);
          assert.equal(reachable.has(`${gx},${gy}`), true);
        }
      }
    }

    const surfaces = new Set(layout.surfaceTiles.flat());
    for (const surface of ['grass', 'cobble', 'slate', 'limestone'] as const) {
      assert.equal(surfaces.has(surface), true, `Level ${level} should include ${surface}`);
    }
    assert.equal(hasWalkableArticulationPoint(stage.tiles, stage.playerSpawn), false,
      `Level ${level} should preserve multiple routes around the keep`);
  }
});

test('classic Bomberman pillar lattice includes sensible random wall unions with zero dead-ends or 2x2 wall blobs', () => {
  for (let i = 0; i < 30; i++) {
    const level = (i % 8) + 1;
    const isBoss = level % 4 === 0;
    const map = generateArcadeStage({
      seed: `pillar-unions-${i}`,
      level,
      isBoss,
    });

    const cx = Math.floor(map.width / 2);
    const cy = Math.floor(map.height / 2);

    // 1. The main arena remains biconnected. The single bridge door is
    // intentionally a one-connection boundary, so close that door only in
    // this internal-maze check; its real opening is validated separately.
    const mainArenaForConnectivity = map.tiles.map((row) => [...row]);
    for (const connection of map.platform?.connections ?? []) {
      for (const opening of connection.groundOpening) {
        mainArenaForConnectivity[opening.y][opening.x] = TileType.WALL;
      }
    }
    assert.equal(
      hasWalkableArticulationPoint(mainArenaForConnectivity, map.playerSpawn),
      false,
      `Stage ${i} (level ${level}) main arena must be biconnected internally`
    );

    // The first three levels use an authored castle courtyard rather than the classic pillar lattice.
    if (map.castleLayout) continue;

    let unionCount = 0;
    for (let y = 1; y < map.height - 1; y++) {
      for (let x = 1; x < map.width - 1; x++) {
        const tile = map.tiles[y][x];
        const evenX = x % 2 === 0;
        const evenY = y % 2 === 0;

        // Perimeter ring (x=1, x=13, y=1, y=13) and (odd, odd) tiles must never be WALL
        if (x === 1 || y === 1 || x === map.width - 2 || y === map.height - 2 || (!evenX && !evenY)) {
          assert.notEqual(tile, TileType.WALL, `Corridor tile (${x},${y}) on stage ${i} must not be WALL`);
        }

        // Classic pillar lattice leaves a two-cell escape margin on the right and bottom
        // so even-sized 30x26 arenas retain a biconnected walkable graph.
        if (evenX && evenY && x < map.width - 2 && y < map.height - 2) {
          const inBossCenter = isBoss && Math.abs(x - cx) <= 3 && Math.abs(y - cy) <= 3;
          if (inBossCenter) {
            assert.notEqual(tile, TileType.WALL, `Boss arena center (${x},${y}) must remain open`);
          } else {
            assert.equal(tile, TileType.WALL, `Classic pillar (${x},${y}) on stage ${i} must be WALL`);
          }
        }

        // Count wall union bridges placed between adjacent pillars
        if (evenX !== evenY && tile === TileType.WALL) {
          unionCount += 1;
        }

        // No 2x2 interior wall blobs
        if (x < map.width - 2 && y < map.height - 2) {
          const is2x2 =
            map.tiles[y][x] === TileType.WALL &&
            map.tiles[y][x + 1] === TileType.WALL &&
            map.tiles[y + 1][x] === TileType.WALL &&
            map.tiles[y + 1][x + 1] === TileType.WALL;
          assert.equal(is2x2, false, `Unexpected 2x2 interior wall at (${x},${y})`);
        }
      }
    }

    if (isBoss) {
      assert.ok(unionCount >= 1 && unionCount <= 4, `Boss stage ${i} should have 1-4 outer-ring wall unions (got ${unionCount})`);
    } else {
      assert.ok(unionCount >= 4 && unionCount <= 12, `Normal stage ${i} should have 4-12 pillar unions (got ${unionCount})`);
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


test('four-player stages preserve safe starting corners and keep enemies and trampolines away from them', () => {
  for (let level = 1; level <= 12; level++) {
    const map = generateArcadeStage({
      seed: `four-corners-${level}`,
      level,
      isBoss: level % 4 === 0,
      playerCount: 4,
    });
    const corners = getCornerSpawnPoints(map.width, map.height);
    const reachable = getReachableNonWallTiles(map.tiles, map.playerSpawn);

    for (const corner of corners) {
      assert.equal(map.tiles[corner.y][corner.x], TileType.EMPTY, `Corner ${corner.x},${corner.y} must be open`);
      assert.equal(reachable.has(`${corner.x},${corner.y}`), true, `Corner ${corner.x},${corner.y} must connect to the arena`);
      const exits = [
        { x: corner.x - 1, y: corner.y },
        { x: corner.x + 1, y: corner.y },
        { x: corner.x, y: corner.y - 1 },
        { x: corner.x, y: corner.y + 1 },
      ].filter((pt) => map.tiles[pt.y]?.[pt.x] === TileType.EMPTY);
      assert.ok(exits.length >= 2, `Corner ${corner.x},${corner.y} must have at least two open exits`);
    }

    for (const enemy of map.enemySpawns) {
      for (const corner of corners) {
        const distance = Math.hypot(enemy.gx - corner.x, enemy.gy - corner.y);
        assert.ok(distance >= 4, `Enemy at ${enemy.gx},${enemy.gy} is too close to corner ${corner.x},${corner.y}`);
      }
    }

    for (const trampoline of map.trampolines) {
      for (const corner of corners) {
        const distance = Math.abs(trampoline.gx - corner.x) + Math.abs(trampoline.gy - corner.y);
        assert.ok(distance >= 3, `Trampoline at ${trampoline.gx},${trampoline.gy} is too close to corner ${corner.x},${corner.y}`);
      }
    }
  }
});
