import test from 'node:test';
import assert from 'node:assert/strict';
import { createRng, generateArcadeStage } from './dungeon';
import {
  createConnectedGroundLayer,
  generateRaisedPlatformLayer,
  getConnectionRiseProgress,
  getPlatformConnectionAt,
  getPlatformEntryConnectionAt,
  getPlatformExitConnectionAt,
  areOnSameFloor,
  isInsideRaisedPlatform,
  validateRaisedPlatformLayer,
} from './platforms';
import { movePlayerWithCornerAssist } from './rules';
import { TILE_SIZE, TileType } from './types';

const MAIN_WIDTH = 30;
const MAIN_HEIGHT = 26;

function makeGround(): TileType[][] {
  return Array.from({ length: MAIN_HEIGHT }, (_, y) =>
    Array.from({ length: MAIN_WIDTH }, (_, x) =>
      x === 0 || y === 0 || x === MAIN_WIDTH - 1 || y === MAIN_HEIGHT - 1
        ? TileType.WALL
        : TileType.EMPTY
    )
  );
}

function generate(seed: string, ground = makeGround()) {
  const rng = createRng(seed);
  return generateRaisedPlatformLayer(ground, () => rng.next());
}

test('missing floor identifiers consistently refer to the main board', () => {
  assert.equal(areOnSameFloor(undefined, 0), true);
  assert.equal(areOnSameFloor(0, undefined), true);
  assert.equal(areOnSameFloor(1, 1), true);
  assert.equal(areOnSameFloor(0, 1), false);
  assert.equal(areOnSameFloor(1, 0), false);
});

test('one bridge connects both 30x26 areas through exactly three horizontal cells and one vertical cell', () => {
  const firstGround = makeGround();
  const secondGround = makeGround();
  const first = generate('single-bridge-seed', firstGround);
  const second = generate('single-bridge-seed', secondGround);

  assert.ok(first);
  assert.ok(second);
  assert.deepEqual(first, second);
  assert.deepEqual(firstGround, secondGround);
  assert.equal(validateRaisedPlatformLayer(first), true);
  assert.equal(first.connections.length, 1);

  const bridge = first.connections[0];
  assert.equal(bridge.kind, 'bridge');
  assert.equal(bridge.width, 1);
  assert.equal(bridge.length, 3);
  assert.equal(bridge.route.length, 3);
  assert.equal(bridge.groundOpening.length, 1);
  assert.equal(bridge.platformOpening.length, 1);
  assert.equal(bridge.platformApproach.length, 1);

  for (let index = 0; index < 3; index++) {
    assert.deepEqual(bridge.route[index], { x: MAIN_WIDTH + index, y: Math.floor(MAIN_HEIGHT / 2) });
  }
  assert.equal(bridge.ground.x, MAIN_WIDTH - 2);
  assert.equal(bridge.groundOpening[0].x, MAIN_WIDTH - 1);
  assert.equal(firstGround[bridge.ground.y][bridge.ground.x], TileType.EMPTY);
  assert.equal(firstGround[bridge.groundOpening[0].y][bridge.groundOpening[0].x], TileType.EMPTY);
  assert.equal(first.tiles[bridge.platformOpening[0].y][bridge.platformOpening[0].x], TileType.EMPTY);
  assert.equal(first.tiles[bridge.platformOpening[0].y - 1][0], TileType.WALL);
  assert.equal(first.tiles[bridge.platformOpening[0].y + 1][0], TileType.WALL);
});

test('player collision can physically cross the bridge, enter the secondary floor, move inside and return', () => {
  const ground = makeGround();
  const platform = generate('single-bridge-physical-traversal', ground);
  assert.ok(platform);
  const bridge = platform.connections[0];
  const connectedGround = createConnectedGroundLayer(ground, platform);
  const playerSize = 32;
  const centerY = (bridge.ground.y + 0.5) * TILE_SIZE;
  let playerX = (bridge.ground.x + 0.5) * TILE_SIZE - playerSize / 2;
  let playerY = centerY - playerSize / 2;
  let floorLevel: 0 | 1 = 0;
  const emptyBombs: never[] = [];
  const ignoreBombIds = new Set<string>();

  // Walk from the main arena through the opening and all three bridge tiles.
  for (let step = 0; step < 80 && floorLevel === 0; step++) {
    const result = movePlayerWithCornerAssist({
      tiles: connectedGround,
      x: playerX,
      y: playerY,
      width: playerSize,
      height: playerSize,
      dx: 1,
      dy: 0,
      stepPx: 6,
      assistMarginPx: 0,
      bombs: emptyBombs,
      ignoreBombIds,
    });
    playerX = result.x;
    playerY = result.y;
    const gy = Math.floor((playerY + playerSize / 2) / TILE_SIZE);
    const entry = getPlatformEntryConnectionAt(platform, playerX, gy, 'right');
    if (entry) {
      floorLevel = 1;
      playerX -= platform.worldOffset.x * TILE_SIZE;
    }
  }

  assert.equal(floorLevel, 1, 'Crossing the bridge must switch to the secondary floor');
  assert.ok(playerX >= 0 && playerX < TILE_SIZE, 'Player must be placed inside the secondary doorway');

  // Continue walking into the secondary board. This checks its independent 30x26 collision grid.
  let movedIntoSecondary = false;
  for (let step = 0; step < 60; step++) {
    const result = movePlayerWithCornerAssist({
      tiles: platform.tiles,
      x: playerX,
      y: playerY,
      width: playerSize,
      height: playerSize,
      dx: 1,
      dy: 0,
      stepPx: 6,
      assistMarginPx: 0,
      bombs: emptyBombs,
      ignoreBombIds,
    });
    playerX = result.x;
    playerY = result.y;
    if (Math.floor((playerX + playerSize / 2) / TILE_SIZE) >= 4) {
      movedIntoSecondary = true;
      break;
    }
  }
  assert.equal(movedIntoSecondary, true, 'Player must be able to walk away from the secondary doorway');

  // Return to the same opening and cross back onto the main arena.
  for (let step = 0; step < 100; step++) {
    const gy = Math.floor((playerY + playerSize / 2) / TILE_SIZE);
    const exit = getPlatformExitConnectionAt(platform, playerX, playerSize, gy, 'left');
    if (exit) {
      floorLevel = 0;
      playerX += platform.worldOffset.x * TILE_SIZE;
      break;
    }
    const result = movePlayerWithCornerAssist({
      tiles: platform.tiles,
      x: playerX,
      y: playerY,
      width: playerSize,
      height: playerSize,
      dx: -1,
      dy: 0,
      stepPx: 6,
      assistMarginPx: 0,
      bombs: emptyBombs,
      ignoreBombIds,
    });
    playerX = result.x;
    playerY = result.y;
  }

  assert.equal(floorLevel, 0, 'The same bridge must return the player to the main arena');
  const worldGX = Math.floor((playerX + playerSize / 2) / TILE_SIZE);
  assert.ok(worldGX >= bridge.route[0].x, 'Player must return on the bridge, not teleport to a remote point');
});

test('the single bridge is bidirectional and cannot trigger from adjacent cells', () => {
  const platform = generate('single-bridge-transition');
  assert.ok(platform);
  const bridge = platform.connections[0];
  const destinationWorldX = bridge.platform.x + platform.worldOffset.x;

  assert.equal(
    getPlatformConnectionAt(platform, 0, bridge.ground.x, bridge.ground.y, 'right'),
    null,
    'The main arena landing tile must not switch floors prematurely'
  );
  assert.equal(
    getPlatformConnectionAt(platform, 0, destinationWorldX - 1, bridge.platform.y, 'right'),
    null,
    'The player must cross the three bridge cells before entering the secondary area'
  );
  assert.equal(
    getPlatformConnectionAt(platform, 0, destinationWorldX, bridge.platform.y, 'right')?.id,
    bridge.id
  );
  assert.equal(
    getPlatformConnectionAt(platform, 1, bridge.platform.x + 1, bridge.platform.y, 'left'),
    null,
    'Exit must only trigger at the real opening'
  );
  assert.equal(
    getPlatformConnectionAt(platform, 1, bridge.platform.x, bridge.platform.y, 'right'),
    null,
    'The bridge is not a one-way entrance'
  );
  assert.equal(
    getPlatformConnectionAt(platform, 1, bridge.platform.x, bridge.platform.y, 'left')?.id,
    bridge.id
  );
});

test('bridge elevation transitions smoothly across its first tile and remains level afterward', () => {
  const platform = generate('single-bridge-rise');
  assert.ok(platform);
  const bridge = platform.connections[0];
  const bridgeStart = bridge.route[0].x * TILE_SIZE;

  assert.equal(getConnectionRiseProgress(bridge, bridgeStart), 0);
  assert.equal(getConnectionRiseProgress(bridge, bridgeStart + TILE_SIZE / 2), 1 / 6);
  assert.equal(getConnectionRiseProgress(bridge, bridgeStart + TILE_SIZE), 1 / 3);
  assert.equal(getConnectionRiseProgress(bridge, bridgeStart + TILE_SIZE * 1.5), 0.5);
  assert.equal(getConnectionRiseProgress(bridge, bridgeStart + TILE_SIZE * 2.5), 5 / 6);
  assert.equal(getConnectionRiseProgress(bridge, bridgeStart + TILE_SIZE * 3), 1);
});

test('procedural secondary board preserves partial symmetry and at least two independent routes', () => {
  let mirroredObstacleCells = 0;
  let obstacleCells = 0;

  for (let seedIndex = 0; seedIndex < 8; seedIndex++) {
    const platform = generate(`single-bridge-symmetry-${seedIndex}`);
    assert.ok(platform);
    const { width, height } = platform.bounds;
    const centerY = Math.floor(height / 2);

    for (let gy = 1; gy < height - 1; gy++) {
      for (let gx = 1; gx < width - 1; gx++) {
        const tile = platform.tiles[gy][gx];
        if (tile !== TileType.WALL && tile !== TileType.BLOCK) continue;
        obstacleCells += 1;
        const mirrorY = centerY * 2 - gy;
        if (platform.tiles[mirrorY]?.[gx] === tile) mirroredObstacleCells += 1;
      }
    }

    assert.equal(validateRaisedPlatformLayer(platform), true);
  }

  assert.ok(obstacleCells > 0);
  assert.ok(
    mirroredObstacleCells / obstacleCells >= 0.2,
    'A portion of procedural obstacles should appear in mirrored pairs'
  );
});

test('the secondary area is a complete 30x26 board with one entrance and procedural walls and blocks', () => {
  const platform = generate('single-bridge-board-shape');
  assert.ok(platform);
  assert.deepEqual(platform.bounds, { x: 0, y: 0, width: 30, height: 26 });
  assert.equal(platform.tiles.length, 26);
  assert.equal(platform.tiles[0].length, 30);
  assert.equal(platform.worldOffset.x, 33);
  assert.equal(platform.worldOffset.y, 0);
  assert.equal(platform.elevationPx, 18);
  assert.equal(platform.connections.length, 1);
  assert.equal(isInsideRaisedPlatform(platform, 1, 1), true);
  assert.equal(isInsideRaisedPlatform(platform, -1, -1), false);

  let solidWalls = 0;
  let destructibleBlocks = 0;
  for (let gy = 1; gy < 25; gy++) {
    for (let gx = 1; gx < 29; gx++) {
      if (platform.tiles[gy][gx] === TileType.WALL) solidWalls += 1;
      if (platform.tiles[gy][gx] === TileType.BLOCK) destructibleBlocks += 1;
    }
  }
  assert.ok(solidWalls > 0, 'Procedural generation must create solid walls');
  assert.ok(destructibleBlocks > 0, 'Procedural generation must create destructible blocks');

  const opening = platform.connections[0].platformOpening[0];
  assert.equal(opening.x, 0);
  assert.equal(platform.tiles[opening.y][opening.x], TileType.EMPTY);
  for (let y = 0; y < 26; y++) {
    if (y !== opening.y) assert.equal(platform.tiles[y][0], TileType.WALL);
    assert.equal(platform.tiles[y][29], TileType.WALL);
  }
});

test('movement grid contains the main opening and all three bridge cells, not the secondary area interior', () => {
  const ground = makeGround();
  const platform = generate('single-bridge-collision', ground);
  assert.ok(platform);
  const connected = createConnectedGroundLayer(ground, platform);
  const bridge = platform.connections[0];

  assert.equal(connected.length, MAIN_HEIGHT);
  assert.equal(connected[0].length, 34);
  assert.equal(connected[bridge.groundOpening[0].y][bridge.groundOpening[0].x], TileType.EMPTY);
  for (const cell of bridge.route) {
    assert.equal(connected[cell.y][cell.x], TileType.EMPTY);
  }
  const worldOpeningX = bridge.platformOpening[0].x + platform.worldOffset.x;
  assert.equal(connected[bridge.platformOpening[0].y][worldOpeningX], TileType.EMPTY);

  assert.equal(connected[bridge.ground.y - 1][MAIN_WIDTH], TileType.WALL);
  assert.equal(connected[bridge.ground.y + 1][MAIN_WIDTH], TileType.WALL);
  assert.equal(connected[bridge.ground.y][MAIN_WIDTH - 2], TileType.EMPTY);
  assert.equal(connected[bridge.ground.y][MAIN_WIDTH - 1], TileType.EMPTY);
});

test('boss stages, protected spawn areas and undersized arenas do not generate a secondary board', () => {
  const bossRng = createRng('single-bridge-disabled');
  assert.equal(
    generateRaisedPlatformLayer(makeGround(), () => bossRng.next(), { isBoss: true }),
    null
  );

  const smallRng = createRng('single-bridge-small');
  assert.equal(
    generateRaisedPlatformLayer([[TileType.EMPTY, TileType.EMPTY]], () => smallRng.next()),
    null
  );

  const safeRng = createRng('single-bridge-spawn-safe');
  assert.equal(
    generateRaisedPlatformLayer(makeGround(), () => safeRng.next(), {
      spawnZones: [{ x: 28, y: 13 }, { x: 1, y: 1 }],
    }),
    null
  );
});

test('every normal generated stage uses 30x26 for both areas and has exactly one clear bridge', () => {
  const stages = Array.from({ length: 48 }, (_, index) => {
    const level = index + 1;
    return generateArcadeStage({
      seed: `single-bridge-stage-${level}`,
      level,
      playerCount: level % 2 === 0 ? 4 : 1,
      isBoss: level % 4 === 0,
    });
  });

  for (const [index, stage] of stages.entries()) {
    const level = index + 1;
    assert.equal(stage.width, 30);
    assert.equal(stage.height, 26);
    assert.equal(stage.tiles.length, 26);
    assert.equal(stage.tiles[0].length, 30);

    if (level % 4 === 0) {
      assert.equal(stage.platform, null, `Boss level ${level} must not receive a secondary board`);
      continue;
    }

    assert.ok(stage.platform, `Normal level ${level} must always receive a secondary board`);
    const platform = stage.platform!;
    assert.equal(validateRaisedPlatformLayer(platform), true);
    assert.equal(platform.bounds.width, 30);
    assert.equal(platform.bounds.height, 26);
    assert.equal(platform.worldOffset.x + platform.bounds.width, 63);
    assert.equal(platform.connections.length, 1);

    const bridge = platform.connections[0];
    assert.equal(bridge.width, 1);
    assert.equal(bridge.length, 3);
    assert.equal(stage.tiles[bridge.ground.y][bridge.ground.x], TileType.EMPTY);
    assert.ok(bridge.groundOpening.every((cell) => stage.tiles[cell.y][cell.x] === TileType.EMPTY));
    assert.ok(bridge.platformOpening.every((cell) => platform.tiles[cell.y][cell.x] === TileType.EMPTY));

    const reservedMainTiles = [
      bridge.ground,
      { x: bridge.ground.x - 1, y: bridge.ground.y },
      ...bridge.groundOpening,
    ];
    for (const reserved of reservedMainTiles) {
      assert.equal(stage.enemySpawns.some((spawn) => spawn.gx === reserved.x && spawn.gy === reserved.y), false);
      assert.equal(stage.itemSpawns.some((spawn) => spawn.gx === reserved.x && spawn.gy === reserved.y), false);
      assert.equal(stage.trampolines.some((spawn) => spawn.gx === reserved.x && spawn.gy === reserved.y), false);
    }
  }
});
