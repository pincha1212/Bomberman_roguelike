import test from 'node:test';
import assert from 'node:assert/strict';
import { createRng, generateArcadeStage } from './dungeon';
import {
  createConnectedGroundLayer,
  generateRaisedPlatformLayer,
  getConnectionRiseProgress,
  getPlatformConnectionAt,
  isInsideRaisedPlatform,
  validateRaisedPlatformLayer,
} from './platforms';
import { TILE_SIZE, TileType } from './types';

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

test('connector generation is deterministic and builds two 3x2 physical routes', () => {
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
    assert.equal(connection.width, 2);
    assert.equal(connection.length, 3);
    assert.equal(connection.groundOpening.length, 2);
    assert.equal(connection.route.length, 6);
    assert.equal(connection.platformOpening.length, 2);
    assert.equal(connection.platformApproach.length, 2);
    assert.equal(firstGround[connection.ground.y][connection.ground.x], TileType.EMPTY);
    assert.equal(firstGround[connection.ground.y + 1][connection.ground.x], TileType.EMPTY);

    for (const opening of connection.groundOpening) {
      assert.equal(firstGround[opening.y][opening.x], TileType.EMPTY);
    }
    for (const opening of connection.platformOpening) {
      assert.equal(first.tiles[opening.y][opening.x], TileType.EMPTY);
    }
    for (const cell of connection.route) {
      assert.ok(cell.x >= 15 && cell.x <= 17);
      assert.equal(cell.y === connection.ground.y || cell.y === connection.ground.y + 1, true);
    }
  }
});

test('entry and exit are triggered only at the real secondary-board opening', () => {
  const platform = generate('platform-transition');
  assert.ok(platform);
  const stairs = platform.connections.find((connection) => connection.kind === 'stairs')!;
  const destinationWorldX = stairs.platform.x + platform.worldOffset.x;

  assert.equal(
    getPlatformConnectionAt(platform, 0, stairs.ground.x, stairs.ground.y, 'right'),
    null,
    'Approaching the connector must not teleport the player'
  );
  assert.equal(
    getPlatformConnectionAt(platform, 0, destinationWorldX, stairs.platform.y, 'right')?.id,
    stairs.id
  );
  assert.equal(
    getPlatformConnectionAt(platform, 1, stairs.platform.x, stairs.platform.y, 'right'),
    null,
    'The player can only exit back through the west-facing door'
  );
  assert.equal(
    getPlatformConnectionAt(platform, 1, stairs.platform.x, stairs.platform.y, 'left')?.id,
    stairs.id
  );
});

test('bridge and staircase elevation increase toward the secondary board', () => {
  const platform = generate('platform-rise-profile');
  assert.ok(platform);
  const bridge = platform.connections.find((connection) => connection.kind === 'bridge')!;
  const stairs = platform.connections.find((connection) => connection.kind === 'stairs')!;

  const bridgeStart = bridge.route[0].x * TILE_SIZE;
  assert.equal(getConnectionRiseProgress(bridge, bridgeStart), 0);
  assert.equal(getConnectionRiseProgress(bridge, bridgeStart + TILE_SIZE / 2), 0.5);
  assert.equal(getConnectionRiseProgress(bridge, bridgeStart + TILE_SIZE), 1);

  const stairsStart = stairs.route[0].x * TILE_SIZE;
  assert.equal(getConnectionRiseProgress(stairs, stairsStart), 0);
  assert.equal(getConnectionRiseProgress(stairs, stairsStart + TILE_SIZE * 1.5), 0.5);
  assert.equal(getConnectionRiseProgress(stairs, stairsStart + TILE_SIZE * 3), 1);
});

test('procedural obstacles preserve partial horizontal symmetry without closing routes', () => {
  let mirroredObstacleCells = 0;
  let obstacleCells = 0;

  for (let seedIndex = 0; seedIndex < 12; seedIndex++) {
    const platform = generate(`platform-partial-symmetry-${seedIndex}`);
    assert.ok(platform);
    const { x, y, width, height } = platform.bounds;
    const centerY = y + Math.floor(height / 2);

    for (let gy = y + 1; gy < y + height - 1; gy++) {
      for (let gx = x + 1; gx < x + width - 1; gx++) {
        const tile = platform.tiles[gy][gx];
        if (tile !== TileType.WALL && tile !== TileType.BLOCK) continue;
        obstacleCells += 1;
        const mirrorY = centerY * 2 - gy;
        if (platform.tiles[mirrorY]?.[gx] === tile) mirroredObstacleCells += 1;
      }
    }
  }

  assert.ok(obstacleCells > 0);
  assert.ok(
    mirroredObstacleCells / obstacleCells >= 0.2,
    'At least a portion of procedural obstacles should appear in mirrored pairs'
  );
});

test('the secondary board has a 9x9 perimeter, two real doors and procedural obstacle types', () => {
  const platform = generate('platform-walls');
  assert.ok(platform);
  const { x, y } = platform.bounds;
  assert.equal(isInsideRaisedPlatform(platform, x + 2, y + 2), true);
  assert.equal(isInsideRaisedPlatform(platform, 1, 1), false);
  assert.deepEqual(platform.bounds, { x, y, width: 9, height: 9 });
  assert.equal(platform.elevationPx, 18);

  let solidWalls = 0;
  let destructibleBlocks = 0;
  for (let gy = y + 1; gy < y + 8; gy++) {
    for (let gx = x + 1; gx < x + 8; gx++) {
      if (platform.tiles[gy][gx] === TileType.WALL) solidWalls += 1;
      if (platform.tiles[gy][gx] === TileType.BLOCK) destructibleBlocks += 1;
    }
  }
  assert.ok(solidWalls > 0, 'Procedural generation must create solid walls');
  assert.ok(destructibleBlocks > 0, 'Procedural generation must create destructible blocks');

  for (const connection of platform.connections) {
    assert.ok(connection.platformOpening.every((cell) => platform.tiles[cell.y][cell.x] === TileType.EMPTY));
    assert.ok(connection.platformApproach.every((cell) => platform.tiles[cell.y][cell.x] === TileType.EMPTY));
  }
});

test('the movement grid contains the same open connector cells used by rendering', () => {
  const ground = makeGround();
  const platform = generate('platform-collision', ground);
  assert.ok(platform);
  const connected = createConnectedGroundLayer(ground, platform);

  assert.equal(connected.length, ground.length);
  assert.equal(connected[0].length, 19);
  for (const connection of platform.connections) {
    for (const opening of connection.groundOpening) {
      assert.equal(connected[opening.y][opening.x], TileType.EMPTY);
    }
    for (const cell of connection.route) {
      assert.equal(connected[cell.y][cell.x], TileType.EMPTY);
    }
    for (const opening of connection.platformOpening) {
      assert.equal(
        connected[opening.y][opening.x + platform.worldOffset.x],
        TileType.EMPTY
      );
    }
    assert.equal(connected[connection.ground.y - 1][15], TileType.WALL);
    assert.equal(connected[connection.ground.y][14], TileType.EMPTY);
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

test('every normal generated stage has a connected procedural board and two clear entries', () => {
  const stages = Array.from({ length: 48 }, (_, index) => {
    const level = index + 1;
    return generateArcadeStage({
      seed: `physical-platform-stage-${level}`,
      level,
      playerCount: level % 2 === 0 ? 4 : 1,
      isBoss: level % 4 === 0,
    });
  });

  for (const [index, stage] of stages.entries()) {
    const level = index + 1;
    if (level % 4 === 0) {
      assert.equal(stage.platform, null, `Boss level ${level} must not receive a secondary board`);
      continue;
    }

    assert.ok(stage.platform, `Normal level ${level} must always receive a secondary board`);
    assert.equal(stage.tiles.length, 15, 'The main arena height must remain unchanged');
    assert.equal(stage.tiles[0].length, 15, 'The main arena width must remain unchanged');
    const platform = stage.platform!;
    assert.equal(validateRaisedPlatformLayer(platform), true);
    assert.equal(platform.bounds.width, 9);
    assert.equal(platform.bounds.height, 9);
    assert.equal(platform.worldOffset.x + platform.bounds.x, stage.width + 3);

    for (const connection of platform.connections) {
      assert.equal(connection.ground.x, stage.width - 2);
      assert.equal(stage.tiles[connection.ground.y][connection.ground.x], TileType.EMPTY);
      assert.equal(stage.tiles[connection.ground.y + 1][connection.ground.x], TileType.EMPTY);
      assert.ok(connection.groundOpening.every((cell) => stage.tiles[cell.y][cell.x] === TileType.EMPTY));
      assert.ok(connection.platformOpening.every((cell) => platform.tiles[cell.y][cell.x] === TileType.EMPTY));

      for (const landing of [
        connection.ground,
        { x: connection.ground.x, y: connection.ground.y + 1 },
      ]) {
        assert.equal(stage.enemySpawns.some((spawn) => spawn.gx === landing.x && spawn.gy === landing.y), false);
        assert.equal(stage.itemSpawns.some((spawn) => spawn.gx === landing.x && spawn.gy === landing.y), false);
        assert.equal(stage.trampolines.some((spawn) => spawn.gx === landing.x && spawn.gy === landing.y), false);
      }
    }
  }
});
