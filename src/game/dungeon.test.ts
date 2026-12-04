import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DESTRUCTIBLE_VARIANT_COUNT,
  generateArcadeStage,
  getReachableNonWallTiles,
  selectLevelDestructibleVariant,
} from './dungeon';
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

    // Every enemy spawns at Manhattan distance >= 5 from playerSpawn and is reachable
    for (const enemy of map.enemySpawns) {
      assert.equal(enemy.type, 'ARANA', 'All spawned enemies must use the single spider model');
      const dist = Math.abs(enemy.gx - 1) + Math.abs(enemy.gy - 1);
      assert.ok(dist >= 5, `Enemy at (${enemy.gx},${enemy.gy}) too close to spawn (${dist})`);
      assert.equal(
        reachable.has(`${enemy.gx},${enemy.gy}`),
        true,
        `Enemy at level ${level} must be reachable from spawn`
      );
    }

    // Every level pre-seeds MOUNT_BEAST inside a destructible block
    const mountSpawn = map.itemSpawns.find((it) => it.powerupId === 'MOUNT_BEAST');
    assert.ok(mountSpawn, `Level ${level} must pre-seed MOUNT_BEAST`);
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
