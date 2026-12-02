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

  // Beast Mount pickups equip dino / louie
  applyPowerupToPlayer(player, 'MOUNT_DINO');
  assert.equal(player.mount, 'dino');
  applyPowerupToPlayer(player, 'MOUNT_LOUIE');
  assert.equal(player.mount, 'louie');
});

test('getEffectivePlayerStats triples bombs, range, and speed and enables bomb kicking while mounted', () => {
  const player = makeTestPlayer();

  const onFoot = getEffectivePlayerStats(player);
  assert.equal(onFoot.multiplier, 1);
  assert.equal(onFoot.maxBombs, 1);
  assert.equal(onFoot.bombRange, 2);
  assert.equal(onFoot.speed, 2.5);
  assert.equal(onFoot.canKick, false);

  applyPowerupToPlayer(player, 'MOUNT_DINO');
  const mountedDino = getEffectivePlayerStats(player);
  assert.equal(mountedDino.multiplier, 3);
  assert.equal(mountedDino.maxBombs, 3);
  assert.equal(mountedDino.bombRange, 6);
  assert.equal(mountedDino.speed, 7.5);
  assert.equal(mountedDino.canKick, true);

  applyPowerupToPlayer(player, 'MOUNT_LOUIE');
  const mountedLouie = getEffectivePlayerStats(player);
  assert.equal(mountedLouie.multiplier, 3);
  assert.equal(mountedLouie.maxBombs, 3);
  assert.equal(mountedLouie.bombRange, 6);
  assert.equal(mountedLouie.speed, 7.5);
  assert.equal(mountedLouie.canKick, true);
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

test('movePlayerWithCornerAssist enforces 4-way cardinal motion and glides smoothly at 3x mount speed', () => {
  const tiles = makeOpenGrid(9);
  tiles[2][2] = TileType.WALL;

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

  const glide = movePlayerWithCornerAssist({
    tiles,
    x: 1 * TILE_SIZE + 22,
    y: 1 * TILE_SIZE + 14,
    width: 32,
    height: 32,
    dx: 0,
    dy: 1,
    stepPx: 24,
    assistMarginPx: 22,
    bombs: [],
    ignoreBombIds: new Set<string>(),
  });
  assert.equal(glide.moved, true);
  assert.equal(glide.x < 1 * TILE_SIZE + 22, true);
});
