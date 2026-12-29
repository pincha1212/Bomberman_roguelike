import test from 'node:test';
import assert from 'node:assert/strict';
import { applyPowerupToPlayer, getEffectivePlayerStats, PLAYER_CAPS } from './powerups';
import { findThrowLandingTile, movePlayerWithCornerAssist } from './rules';
import { BombEntity, CapabilityId, MountId, TILE_SIZE, TileType } from './types';

function makeOpenGrid(size = 9): TileType[][] {
  return Array.from({ length: size }, (_, y) =>
    Array.from({ length: size }, (__, x) =>
      x === 0 || y === 0 || x === size - 1 || y === size - 1 ? TileType.WALL : TileType.EMPTY
    )
  );
}

function makeTestPlayer() {
  return {
    maxBombs: 1,
    bombRange: 2,
    speed: 2.5,
    health: 2,
    maxHealth: 4,
    hasShield: false,
    mount: null as MountId | null,
    capabilities: [] as CapabilityId[],
  };
}

test('applyPowerupToPlayer handles classic powerups, caps, capabilities, and Beast Mounts', () => {
  const player = makeTestPlayer();

  applyPowerupToPlayer(player, 'BOMB_UP');
  assert.equal(player.maxBombs, 2);
  for (let i = 0; i < 10; i++) applyPowerupToPlayer(player, 'BOMB_UP');
  assert.equal(player.maxBombs, PLAYER_CAPS.maxBombs);

  applyPowerupToPlayer(player, 'FIRE_UP');
  assert.equal(player.bombRange, 3);
  for (let i = 0; i < 10; i++) applyPowerupToPlayer(player, 'FIRE_UP');
  assert.equal(player.bombRange, PLAYER_CAPS.maxRange);

  applyPowerupToPlayer(player, 'SPEED_UP');
  assert.equal(player.speed, 2.85);
  for (let i = 0; i < 20; i++) applyPowerupToPlayer(player, 'SPEED_UP');
  assert.equal(player.speed, PLAYER_CAPS.maxSpeed);

  applyPowerupToPlayer(player, 'HEALTH_UP');
  assert.equal(player.health, 3);
  applyPowerupToPlayer(player, 'HEALTH_UP');
  applyPowerupToPlayer(player, 'HEALTH_UP');
  assert.equal(player.health, player.maxHealth);

  applyPowerupToPlayer(player, 'SHIELD_UP');
  assert.equal(player.hasShield, true);

  applyPowerupToPlayer(player, 'KICK');
  assert.deepEqual(player.capabilities, ['KICK']);

  // Picking THROW before GRAB auto-grants GRAB first
  const msg = applyPowerupToPlayer(player, 'THROW');
  assert.match(msg, /AGARRE/i);
  assert.deepEqual(player.capabilities, ['KICK', 'GRAB']);

  applyPowerupToPlayer(player, 'THROW');
  assert.deepEqual(player.capabilities, ['KICK', 'GRAB', 'THROW']);

  // Picking GRAB again is idempotent
  applyPowerupToPlayer(player, 'GRAB');
  assert.deepEqual(player.capabilities, ['KICK', 'GRAB', 'THROW']);

  // Pet egg pickup hatches Louie Ámbar and sets mount sync
  applyPowerupToPlayer(player, 'PET_EGG_AMBER');
  assert.equal(player.mount, 'beast');

  // VISION_UP increments visionLevel up to PLAYER_CAPS.maxVision
  const visionPlayer = { ...makeTestPlayer(), visionLevel: 0 };
  applyPowerupToPlayer(visionPlayer, 'VISION_UP');
  assert.equal(visionPlayer.visionLevel, 1);
  for (let i = 0; i < 8; i++) applyPowerupToPlayer(visionPlayer, 'VISION_UP');
  assert.equal(visionPlayer.visionLevel, PLAYER_CAPS.maxVision);

  // HEALTH_UP recovers 1 lost life in single-hit life modes without exceeding maxLives
  const lifePlayer = { ...makeTestPlayer(), health: 1, maxHealth: 1, livesLeft: 1, maxLives: 3 };
  applyPowerupToPlayer(lifePlayer, 'HEALTH_UP');
  assert.equal(lifePlayer.livesLeft, 2);
  applyPowerupToPlayer(lifePlayer, 'HEALTH_UP');
  applyPowerupToPlayer(lifePlayer, 'HEALTH_UP');
  assert.equal(lifePlayer.livesLeft, 3);
});

test('getEffectivePlayerStats applies balanced pet variant bonuses and suspends them while injured', () => {
  const player = makeTestPlayer() as ReturnType<typeof makeTestPlayer> & {
    pet?: import('./types').PetState | null;
  };
  player.pet = null;

  const onFoot = getEffectivePlayerStats(player);
  assert.equal(onFoot.multiplier, 1);
  assert.equal(onFoot.maxBombs, 1);
  assert.equal(onFoot.bombRange, 2);
  assert.equal(onFoot.speed, 2.5);
  assert.equal(onFoot.canKick, false);

  applyPowerupToPlayer(player, 'PET_EGG_CRIMSON');
  const withCrimson = getEffectivePlayerStats(player);
  assert.equal(withCrimson.multiplier, 1);
  assert.equal(withCrimson.maxBombs, 2);
  assert.equal(withCrimson.bombRange, 3);
  assert.equal(withCrimson.speed, 2.65);
  assert.equal(withCrimson.canKick, true);

  applyPowerupToPlayer(player, 'PET_EGG_CYAN');
  const withCyan = getEffectivePlayerStats(player);
  assert.equal(withCyan.maxBombs, 1);
  assert.equal(withCyan.bombRange, 3);
  assert.equal(withCyan.visionTilesBonus, 1.2);
  assert.equal(withCyan.canKick, false);

  // When pet is injured, bonuses turn off and HEALTH_UP heals it back
  if (player.pet) {
    player.pet.status = 'injured';
    player.pet.mounted = false;
  }
  const whileInjured = getEffectivePlayerStats(player);
  assert.equal(whileInjured.bombRange, 2);
  assert.equal(whileInjured.visionTilesBonus, 0);

  applyPowerupToPlayer(player, 'HEALTH_UP');
  assert.equal(player.pet?.status, 'healthy');
  const afterHeal = getEffectivePlayerStats(player);
  assert.equal(afterHeal.visionTilesBonus, 1.2);
});

test('movePlayerWithCornerAssist detects adjacent IDLE bomb for KICK', () => {
  const tiles = makeOpenGrid(9);
  const bomb: BombEntity = {
    id: 'b1',
    owner: 'player',
    gx: 3,
    gy: 2,
    px: 3 * TILE_SIZE + 24,
    py: 2 * TILE_SIZE + 24,
    range: 2,
    timerMs: 2000,
    fuseTotalMs: 2500,
    state: 'IDLE',
    vx: 0,
    vy: 0,
    passThroughOwners: [],
  };

  const res = movePlayerWithCornerAssist({
    tiles,
    x: 2 * TILE_SIZE + 8,
    y: 2 * TILE_SIZE + 8,
    width: 32,
    height: 32,
    dx: 1,
    dy: 0,
    stepPx: 14,
    assistMarginPx: 14,
    bombs: [bomb],
    ignoreBombIds: new Set<string>(),
  });

  assert.equal(res.hitBomb?.id, 'b1');
  assert.equal(res.hitBombDir, 'right');
});

test('findThrowLandingTile skips obstacles and finds furthest valid landing tile', () => {
  const tiles = makeOpenGrid(11);
  tiles[3][5] = TileType.BLOCK;
  const landing = findThrowLandingTile(tiles, [], 3, 3, 1, 0, 4);
  assert.deepEqual(landing, { x: 7, y: 3 });

  const edgeLanding = findThrowLandingTile(tiles, [], 8, 3, 1, 0, 4);
  assert.deepEqual(edgeLanding, { x: 9, y: 3 });

  const cornerWallLanding = findThrowLandingTile(tiles, [], 1, 1, -1, 0, 4);
  assert.deepEqual(cornerWallLanding, { x: 1, y: 1 });
});

test('movePlayerWithCornerAssist enforces 4-way cardinal motion without diagonal tunneling', () => {
  const tiles = makeOpenGrid(9);

  const noDiag = movePlayerWithCornerAssist({
    tiles,
    x: 1 * TILE_SIZE + 8,
    y: 1 * TILE_SIZE + 8,
    width: 32,
    height: 32,
    dx: 1,
    dy: 1,
    stepPx: 18,
    assistMarginPx: 22,
    bombs: [],
    ignoreBombIds: new Set<string>(),
  });
  assert.equal(noDiag.moved, true);
  assert.equal(noDiag.x > 1 * TILE_SIZE + 8, true);
  assert.equal(noDiag.y, 1 * TILE_SIZE + 8);
});

test('movePlayerWithCornerAssist smoothly slides around pillar corners into open perpendicular corridors', () => {
  const tiles = makeOpenGrid(9);
  tiles[2][2] = TileType.WALL;
  tiles[2][4] = TileType.WALL;

  // Player flush with row 2 (1px clear of edge), clipping pillar (2,2) on the left while pressing DOWN toward open corridor (3,2)
  let px = 3 * TILE_SIZE - 14;
  let py = 2 * TILE_SIZE - 31;

  for (let tick = 0; tick < 5; tick++) {
    const stepRes = movePlayerWithCornerAssist({
      tiles,
      x: px,
      y: py,
      width: 32,
      height: 32,
      dx: 0,
      dy: 1,
      stepPx: 5,
      assistMarginPx: 20,
      bombs: [],
      ignoreBombIds: new Set<string>(),
      insetPx: 2,
    });
    assert.equal(stepRes.moved, true, `Tick ${tick} should glide smoothly around corner instead of snagging`);
    px = stepRes.x;
    py = stepRes.y;
  }

  // Player has rounded the corner into column 3 and moved down into row 2
  assert.ok(px >= 3 * TILE_SIZE - 2, `Expected player to clear pillar into column 3 (got px=${px})`);
  assert.ok(py > 2 * TILE_SIZE - 31, `Expected player to hook downward into corridor (got py=${py})`);

  // Pressing into a flat dead wall with no adjacent open corridor within assist margin still blocks cleanly
  const blockedTiles = makeOpenGrid(9);
  blockedTiles[2][1] = TileType.WALL;
  blockedTiles[2][2] = TileType.WALL;
  blockedTiles[2][3] = TileType.WALL;
  const wallRes = movePlayerWithCornerAssist({
    tiles: blockedTiles,
    x: 2 * TILE_SIZE + 8,
    y: 2 * TILE_SIZE - 31,
    width: 32,
    height: 32,
    dx: 0,
    dy: 1,
    stepPx: 6,
    assistMarginPx: 20,
    bombs: [],
    ignoreBombIds: new Set<string>(),
    insetPx: 2,
  });
  assert.equal(wallRes.moved, false);
  assert.equal(wallRes.x, 2 * TILE_SIZE + 8);
  assert.equal(wallRes.y, 2 * TILE_SIZE - 31);

  // Even when offset near the boundary of two solid wall tiles, player does not wiggle endlessly along a dead wall
  const offsetWallRes = movePlayerWithCornerAssist({
    tiles: blockedTiles,
    x: 3 * TILE_SIZE - 14,
    y: 2 * TILE_SIZE - 31,
    width: 32,
    height: 32,
    dx: 0,
    dy: 1,
    stepPx: 6,
    assistMarginPx: 20,
    bombs: [],
    ignoreBombIds: new Set<string>(),
    insetPx: 2,
  });
  assert.equal(offsetWallRes.moved, false);
});
