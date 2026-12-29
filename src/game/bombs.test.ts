import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BOMB_VARIANTS,
  CHAIN_DETONATION_DELAY_MS,
  addBombAmmo,
  computeBombExplosionCells,
  consumeBombAmmo,
  countPlayerOwnedBombs,
  createInitialBombStock,
  cycleActiveBombVariant,
  findClusterScatterTiles,
  getChainCascadeDelayMs,
  getChainSlowMoSpec,
  getEffectiveBombRange,
  isThermalShockBombPair,
  normalizeBombStock,
  resolveBombRangeWithBoost,
  resolveBombTrapSynergy,
  shouldTriggerChainOnBomb,
} from './bombs';
import { applyPowerupToPlayer } from './powerups';
import { BombEntity, TileType } from './types';

function makeOpenGrid(size = 9): TileType[][] {
  return Array.from({ length: size }, (_, y) =>
    Array.from({ length: size }, (__, x) =>
      x === 0 || y === 0 || x === size - 1 || y === size - 1 ? TileType.WALL : TileType.EMPTY
    )
  );
}

test('pierce bomb punches through first soft block and stops at second block or wall', () => {
  const grid = makeOpenGrid(9);
  grid[4][5] = TileType.BLOCK;
  grid[4][6] = TileType.BLOCK;
  grid[4][7] = TileType.EMPTY;

  const pierceCells = computeBombExplosionCells(grid, 4, 4, 3, 'pierce');
  const coords = new Set(pierceCells.map((c) => `${c.gx},${c.gy}`));

  assert.equal(coords.has('5,4'), true, 'Hits first soft block');
  assert.equal(coords.has('6,4'), true, 'Pierces through first block to hit second block');
  assert.equal(coords.has('7,4'), false, 'Stops after second block');

  // Solid wall always blocks even pierce explosions
  grid[3][4] = TileType.WALL;
  const wallCheck = computeBombExplosionCells(grid, 4, 4, 3, 'pierce');
  assert.equal(wallCheck.some((c) => c.gx === 4 && c.gy === 3), false);
});

test('cryo bomb forms a 3x3 frost nova while respecting solid walls', () => {
  const grid = makeOpenGrid(9);
  grid[3][3] = TileType.WALL;

  const cryoCells = computeBombExplosionCells(grid, 4, 4, 2, 'cryo');
  const coords = new Set(cryoCells.map((c) => `${c.gx},${c.gy}`));

  assert.equal(coords.has('4,4'), true);
  assert.equal(coords.has('5,5'), true, '3x3 diagonal corner covered');
  assert.equal(coords.has('3,5'), true, '3x3 diagonal corner covered');
  assert.equal(coords.has('3,3'), false, 'Solid wall blocks diagonal cryo tile');
  assert.equal(coords.has('6,4'), true, 'Short cardinal stub reaches step 2');
});

test('cluster bomb finds valid empty scatter tiles excluding center, obstacles, and active bombs', () => {
  const grid = makeOpenGrid(9);
  grid[4][6] = TileType.BLOCK;
  grid[2][4] = TileType.WALL;

  const existingBomb: BombEntity = {
    id: 'b_exist',
    owner: 'player',
    variant: 'classic',
    gx: 5,
    gy: 5,
    px: 5 * 48 + 24,
    py: 5 * 48 + 24,
    range: 1,
    timerMs: 1200,
    fuseTotalMs: 2400,
    state: 'IDLE',
    vx: 0,
    vy: 0,
    passThroughOwners: [],
  };

  const targets = findClusterScatterTiles(grid, 4, 4, [existingBomb], 4, () => 0.25);
  assert.equal(targets.length, 4);
  for (const pt of targets) {
    assert.equal(grid[pt.y][pt.x], TileType.EMPTY);
    assert.ok(pt.x !== 4 || pt.y !== 4);
    assert.ok(pt.x !== 5 || pt.y !== 5);
  }
});

test('chain reaction rules: cryo delays nearby fuses while explosive blasts trigger staggered chains', () => {
  const targetBomb: BombEntity = {
    id: 'b_target',
    owner: 'player',
    variant: 'remote',
    gx: 3,
    gy: 3,
    px: 3 * 48 + 24,
    py: 3 * 48 + 24,
    range: 2,
    timerMs: 9000,
    fuseTotalMs: 12000,
    state: 'IDLE',
    vx: 0,
    vy: 0,
    passThroughOwners: [],
  };

  assert.equal(shouldTriggerChainOnBomb('classic', targetBomb), 'detonate');
  assert.equal(shouldTriggerChainOnBomb('cryo', targetBomb), 'freeze');
  assert.equal(
    shouldTriggerChainOnBomb('classic', { ...targetBomb, state: 'CARRIED' }),
    'ignore'
  );
  assert.equal(getChainCascadeDelayMs(0), CHAIN_DETONATION_DELAY_MS);
  assert.ok(getChainCascadeDelayMs(4) < CHAIN_DETONATION_DELAY_MS);
  assert.ok(getChainCascadeDelayMs(10) >= 45);
});

test('bomb stock management, cycling, and BOMB_PACK powerup application', () => {
  const stock = createInitialBombStock();
  assert.equal(stock.classic, Number.POSITIVE_INFINITY);
  assert.equal(stock.pierce, 0, 'Matches user requirement: start with only classic bomb');
  assert.equal(stock.cryo, 0);
  assert.equal(stock.cluster, 0);
  assert.equal(stock.remote, 0);

  // Classic can be used infinitely, special variant cannot be consumed when 0
  assert.equal(consumeBombAmmo(stock, 'classic'), true);
  assert.equal(consumeBombAmmo(stock, 'pierce'), false);

  // Cycling with only classic stays on classic
  assert.equal(cycleActiveBombVariant(stock, 'classic', 1), 'classic');

  // Adding ammo via pickup selects and refills
  const player = {
    maxBombs: 1,
    bombRange: 1,
    speed: 2.8,
    health: 3,
    maxHealth: 3,
    hasShield: false,
    mount: null,
    capabilities: [],
    activeBombVariant: 'classic' as const,
    bombStock: normalizeBombStock({ pierce: 0, cryo: 0, cluster: 0, remote: 0 }),
  };
  applyPowerupToPlayer(player, 'BOMB_PACK_PIERCE');
  assert.equal(player.activeBombVariant, 'pierce');
  assert.equal(player.bombStock.pierce, 2);
  assert.equal(getEffectiveBombRange(2, 'pierce'), 3);
  assert.equal(BOMB_VARIANTS.remote.manualTrigger, true);

  addBombAmmo(stock, 'cluster', 20);
  assert.equal(stock.cluster, 12);
});

test('countPlayerOwnedBombs isolates P1 active and remote counts from bot allies and sub-munitions', () => {
  const bombs: BombEntity[] = [
    {
      id: 'b_p1_classic',
      owner: 'player',
      ownerPlayerId: 'p1',
      variant: 'classic',
      gx: 1,
      gy: 1,
      px: 72,
      py: 72,
      range: 1,
      timerMs: 2000,
      fuseTotalMs: 2400,
      state: 'IDLE',
      vx: 0,
      vy: 0,
      passThroughOwners: [],
    },
    {
      id: 'b_p1_remote_ground',
      owner: 'player',
      ownerPlayerId: 'p1',
      variant: 'remote',
      manualTrigger: true,
      gx: 2,
      gy: 1,
      px: 120,
      py: 72,
      range: 1,
      timerMs: 11000,
      fuseTotalMs: 12000,
      state: 'IDLE',
      vx: 0,
      vy: 0,
      passThroughOwners: [],
    },
    {
      id: 'b_p1_remote_carried',
      owner: 'player',
      ownerPlayerId: 'p1',
      variant: 'remote',
      manualTrigger: true,
      gx: 2,
      gy: 2,
      px: 120,
      py: 120,
      range: 1,
      timerMs: 11000,
      fuseTotalMs: 12000,
      state: 'CARRIED',
      vx: 0,
      vy: 0,
      passThroughOwners: [],
    },
    {
      id: 'b_p1_sub',
      owner: 'player',
      ownerPlayerId: 'p1',
      variant: 'cluster',
      isSubMunition: true,
      gx: 3,
      gy: 1,
      px: 168,
      py: 72,
      range: 1,
      timerMs: 900,
      fuseTotalMs: 1000,
      state: 'IDLE',
      vx: 0,
      vy: 0,
      passThroughOwners: [],
    },
    {
      id: 'b_bot_classic',
      owner: 'player',
      ownerPlayerId: 'p2',
      variant: 'classic',
      gx: 5,
      gy: 1,
      px: 264,
      py: 72,
      range: 1,
      timerMs: 2000,
      fuseTotalMs: 2400,
      state: 'IDLE',
      vx: 0,
      vy: 0,
      passThroughOwners: [],
    },
    {
      id: 'b_bot_remote',
      owner: 'player',
      ownerPlayerId: 'p3',
      variant: 'remote',
      manualTrigger: true,
      gx: 6,
      gy: 1,
      px: 312,
      py: 72,
      range: 1,
      timerMs: 11000,
      fuseTotalMs: 12000,
      state: 'IDLE',
      vx: 0,
      vy: 0,
      passThroughOwners: [],
    },
  ];

  const p1Counts = countPlayerOwnedBombs(bombs, 'p1');
  assert.deepEqual(p1Counts, { activeCount: 3, remoteCount: 1 });

  const p2Counts = countPlayerOwnedBombs(bombs, 'p2');
  assert.deepEqual(p2Counts, { activeCount: 1, remoteCount: 0 });

  const p3Counts = countPlayerOwnedBombs(bombs, 'p3');
  assert.deepEqual(p3Counts, { activeCount: 1, remoteCount: 1 });
});

test('elemental bomb synergies, geyser boost range, and chain slow-mo scaling work cleanly', () => {
  assert.equal(resolveBombRangeWithBoost(2, 'classic', false), 2);
  assert.equal(resolveBombRangeWithBoost(2, 'classic', true), 3);
  assert.equal(resolveBombRangeWithBoost(2, 'pierce', true), 4);

  assert.equal(resolveBombTrapSynergy('pierce', 'spikes'), 'overload_spikes');
  assert.equal(resolveBombTrapSynergy('cluster', 'spikes'), 'overload_spikes');
  assert.equal(resolveBombTrapSynergy('cryo', 'spikes'), 'freeze_spikes');
  assert.equal(resolveBombTrapSynergy('classic', 'spikes'), 'none');
  assert.equal(resolveBombTrapSynergy('classic', 'frost'), 'thermal_shock');
  assert.equal(resolveBombTrapSynergy('cryo', 'frost'), 'none');
  assert.equal(resolveBombTrapSynergy('classic', 'boost'), 'boost_blast');
  assert.equal(resolveBombTrapSynergy('cryo', 'snare_vines'), 'cryo_vines');
  assert.equal(resolveBombTrapSynergy('classic', 'snare_vines'), 'none');
  assert.equal(resolveBombTrapSynergy('cryo', 'ice_slide'), 'glacial_slide');
  assert.equal(resolveBombTrapSynergy('classic', 'ice_slide'), 'none');
  assert.equal(resolveBombTrapSynergy('pierce', 'magnet_field'), 'magnetic_overload');
  assert.equal(resolveBombTrapSynergy('cluster', 'magnet_field'), 'magnetic_overload');
  assert.equal(resolveBombTrapSynergy('classic', 'magnet_field'), 'none');
  assert.equal(resolveBombTrapSynergy('classic', 'fog_emitter'), 'fog_disperse');
  assert.equal(resolveBombTrapSynergy('cryo', 'fog_emitter'), 'none');
  assert.equal(resolveBombTrapSynergy('remote', 'turret'), 'turret_override');
  assert.equal(resolveBombTrapSynergy('classic', 'turret'), 'none');

  assert.equal(isThermalShockBombPair('classic', 'cryo'), true);
  assert.equal(isThermalShockBombPair('cryo', 'cryo'), false);
  assert.equal(isThermalShockBombPair('pierce', 'classic'), false);

  const d0 = getChainSlowMoSpec(0);
  assert.equal(d0.durationMs, 0);
  assert.equal(d0.timeScale, 1);
  const d1 = getChainSlowMoSpec(1);
  const d4 = getChainSlowMoSpec(4);
  assert.ok(d1.durationMs > 0 && d1.timeScale < 1 && d1.bonusScore > 0);
  assert.ok(d4.durationMs > d1.durationMs);
  assert.ok(d4.timeScale < d1.timeScale && d4.timeScale >= 0.46);
  assert.ok(d4.bonusScore > d1.bonusScore);
});

test('solidPropKeys halt classic bomb arms on hit and pierce bombs punch through 1 solid prop', () => {
  const grid = makeOpenGrid(9);
  const solidProps = new Set(['5,4', '6,4']);

  const classicCells = computeBombExplosionCells(grid, 4, 4, 3, 'classic', {
    solidPropKeys: solidProps,
  });
  const classicSet = new Set(classicCells.map((c) => `${c.gx},${c.gy}`));
  assert.equal(classicSet.has('5,4'), true, 'Hits first solid prop at (5,4)');
  assert.equal(classicSet.has('6,4'), false, 'Stops after hitting first solid prop');
  assert.equal(classicSet.has('7,4'), false);

  const pierceCells = computeBombExplosionCells(grid, 4, 4, 3, 'pierce', {
    solidPropKeys: solidProps,
  });
  const pierceSet = new Set(pierceCells.map((c) => `${c.gx},${c.gy}`));
  assert.equal(pierceSet.has('5,4'), true);
  assert.equal(pierceSet.has('6,4'), true, 'Pierce bomb punches through first solid prop to second');
  assert.equal(pierceSet.has('7,4'), false, 'Stops after second solid prop');
});


