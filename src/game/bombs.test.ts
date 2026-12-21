import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BOMB_VARIANTS,
  CHAIN_DETONATION_DELAY_MS,
  addBombAmmo,
  computeBombExplosionCells,
  consumeBombAmmo,
  createInitialBombStock,
  cycleActiveBombVariant,
  findClusterScatterTiles,
  getChainCascadeDelayMs,
  getEffectiveBombRange,
  normalizeBombStock,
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
