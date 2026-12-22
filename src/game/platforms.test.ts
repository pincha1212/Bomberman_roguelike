import test from 'node:test';
import assert from 'node:assert/strict';
import { createRng, generateArcadeStage } from './dungeon';
import {
  generateRaisedPlatformLayer,
  getPlatformConnectionAt,
  isInsideRaisedPlatform,
  validateRaisedPlatformLayer,
} from './platforms';
import { TileType } from './types';

function makeGround(): TileType[][] {
  return Array.from({ length: 15 }, (_, y) =>
    Array.from({ length: 15 }, (_, x) =>
      x === 0 || y === 0 || x === 14 || y === 14 ? TileType.WALL : TileType.EMPTY
    )
  );
}

function generate(seed: string, ground = makeGround()) {
  const rng = createRng(seed);
  return generateRaisedPlatformLayer(ground, () => rng.next());
}

test('raised platform generation is deterministic and keeps two connected access points', () => {
  const firstGround = makeGround();
  const secondGround = makeGround();
  const first = generate('platform-seed', firstGround);
  const second = generate('platform-seed', secondGround);

  assert.ok(first);
  assert.ok(second);
  assert.deepEqual(first, second);
  assert.deepEqual(firstGround, secondGround);
  assert.equal(validateRaisedPlatformLayer(first), true);
  assert.equal(first.connections.length, 2);
  assert.deepEqual(
    new Set(first.connections.map((connection) => connection.kind)),
    new Set(['stairs', 'bridge'])
  );
  for (const connection of first.connections) {
    assert.equal(firstGround[connection.ground.y][connection.ground.x], TileType.EMPTY);
    assert.equal(first.tiles[connection.platform.y][connection.platform.x], TileType.EMPTY);
  }
});

test('raised platform transitions are directional and stay on their access pair', () => {
  const platform = generate('platform-transition');
  assert.ok(platform);
  const stairs = platform.connections.find((connection) => connection.kind === 'stairs')!;
  const reverse = stairs.direction === 'right' ? 'left' : stairs.direction === 'left' ? 'right' : stairs.direction === 'up' ? 'down' : 'up';

  assert.equal(
    getPlatformConnectionAt(platform, 0, stairs.ground.x, stairs.ground.y, stairs.direction)?.id,
    stairs.id
  );
  assert.equal(
    getPlatformConnectionAt(platform, 1, stairs.platform.x, stairs.platform.y, stairs.direction),
    null
  );
  assert.equal(
    getPlatformConnectionAt(platform, 1, stairs.platform.x, stairs.platform.y, reverse)?.id,
    stairs.id
  );
});

test('platform footprint and upper-level solid/destructible tiles are explicit', () => {
  const platform = generate('platform-walls');
  assert.ok(platform);
  const { x, y } = platform.bounds;
  assert.equal(isInsideRaisedPlatform(platform, x + 2, y + 2), true);
  assert.equal(isInsideRaisedPlatform(platform, 1, 1), false);
  assert.deepEqual(platform.bounds, { x, y, width: 7, height: 7 });
  assert.equal(platform.tiles[y + 2][x + 2], TileType.WALL);
  assert.equal(platform.tiles[y + 1][x + 5], TileType.BLOCK);
  assert.equal(platform.tiles[y + 4][x + 2], TileType.BLOCK);
  assert.equal(platform.tiles[y + 3][x + 3], TileType.EMPTY);
  assert.equal(platform.tiles[y + 4][x + 3], TileType.EMPTY);
  for (const connection of platform.connections) {
    assert.equal(platform.tiles[connection.ground.y][connection.ground.x], TileType.EMPTY);
    assert.equal(platform.tiles[connection.platform.y][connection.platform.x], TileType.EMPTY);
  }
});

test('boss stages, spawn safety zones and undersized maps do not generate a raised platform', () => {
  const bossRng = createRng('platform-disabled');
  assert.equal(
    generateRaisedPlatformLayer(makeGround(), () => bossRng.next(), { isBoss: true }),
    null
  );
  const smallRng = createRng('platform-small');
  assert.equal(
    generateRaisedPlatformLayer([[TileType.EMPTY, TileType.EMPTY]], () => smallRng.next()),
    null
  );
  const safeRng = createRng('platform-spawn-safe');
  assert.equal(
    generateRaisedPlatformLayer(makeGround(), () => safeRng.next(), {
      spawnZones: [{ x: 13, y: 5 }, { x: 13, y: 9 }],
    }),
    null
  );
});

test('every normal generated stage has a visible raised board and two protected entrances', () => {
  const stages = Array.from({ length: 48 }, (_, index) => {
    const level = index + 1;
    return generateArcadeStage({
      seed: `raised-platform-stage-${level}`,
      level,
      playerCount: level % 2 === 0 ? 4 : 1,
      isBoss: level % 4 === 0,
    });
  });

  for (const [index, stage] of stages.entries()) {
    const level = index + 1;
    if (level % 4 === 0) {
      assert.equal(stage.platform, null, `Boss level ${level} must not receive a raised board`);
      continue;
    }

    assert.ok(stage.platform, `Normal level ${level} must always receive a raised board`);
    const platform = stage.platform!;
    assert.equal(validateRaisedPlatformLayer(platform), true);
    assert.equal(platform.bounds.width, 7);
    assert.equal(platform.bounds.height, 7);
    assert.ok(
      platform.worldOffset.x + platform.bounds.x >= stage.width + 2,
      'The secondary board must sit outside the main board with a visible two-tile gap'
    );
    assert.equal(platform.worldOffset.y, 0);

    for (const connection of platform.connections) {
      assert.equal(connection.ground.x, stage.width - 2);
      assert.equal(connection.ground.y, connection.platform.y);
      assert.equal(stage.tiles[connection.ground.y][connection.ground.x], TileType.EMPTY);
      assert.equal(stage.tiles[connection.ground.y][connection.ground.x - 1], TileType.EMPTY);
      assert.equal(platform.tiles[connection.platform.y][connection.platform.x], TileType.EMPTY);
      assert.equal(
        stage.enemySpawns.some((spawn) => spawn.gx === connection.ground.x && spawn.gy === connection.ground.y),
        false
      );
      assert.equal(
        stage.itemSpawns.some((spawn) => spawn.gx === connection.ground.x && spawn.gy === connection.ground.y),
        false
      );
      assert.equal(
        stage.trampolines.some((spawn) => spawn.gx === connection.ground.x && spawn.gy === connection.ground.y),
        false
      );
    }
  }
});
