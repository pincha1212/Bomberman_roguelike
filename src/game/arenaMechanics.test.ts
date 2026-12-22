import test from 'node:test';
import assert from 'node:assert/strict';
import {
  TRAP_COOLDOWN_MS,
  TRAP_TRIGGERED_MS,
  TRAP_WARNING_MS,
  findConveyorAtTile,
  findTrapAtTile,
  generateArenaMechanics,
  stepConveyorPushBomb,
  stepPressureTrap,
} from './arenaMechanics';
import { BombEntity, ConveyorBelt, PressureTrap, TILE_SIZE, TileType } from './types';

function makeOpenArena(size = 11): TileType[][] {
  return Array.from({ length: size }, (_, y) =>
    Array.from({ length: size }, (__, x) =>
      x === 0 || y === 0 || x === size - 1 || y === size - 1 ? TileType.WALL : TileType.EMPTY
    )
  );
}

function makeBomb(id: string, gx: number, gy: number): BombEntity {
  return {
    id,
    owner: 'player',
    gx,
    gy,
    px: gx * TILE_SIZE + TILE_SIZE / 2,
    py: gy * TILE_SIZE + TILE_SIZE / 2,
    range: 2,
    timerMs: 2500,
    fuseTotalMs: 2500,
    state: 'IDLE',
    vx: 0,
    vy: 0,
    passThroughOwners: [],
  };
}

test('conveyors and traps at matching coordinates remain isolated by board', () => {
  const conveyors: ConveyorBelt[] = [
    { id: 'main-belt', floorLevel: 0, gx: 4, gy: 5, dir: 'right', speedPxPerSec: 100 },
    { id: 'upper-belt', floorLevel: 1, gx: 4, gy: 5, dir: 'left', speedPxPerSec: 100 },
  ];
  const traps: PressureTrap[] = [
    { id: 'main-trap', floorLevel: 0, gx: 7, gy: 6, kind: 'spikes', phase: 'armed', timerMs: 0 },
    { id: 'upper-trap', floorLevel: 1, gx: 7, gy: 6, kind: 'frost', phase: 'armed', timerMs: 0 },
  ];

  assert.equal(findConveyorAtTile(conveyors, 4, 5, 0)?.id, 'main-belt');
  assert.equal(findConveyorAtTile(conveyors, 4, 5, 1)?.id, 'upper-belt');
  assert.equal(findTrapAtTile(traps, 7, 6, 0)?.id, 'main-trap');
  assert.equal(findTrapAtTile(traps, 7, 6, 1)?.id, 'upper-trap');
});

test('generateArenaMechanics is deterministic and avoids spawns, walls, and trampolines', () => {
  const tiles = makeOpenArena(13);
  const trampolines = [{ x: 6, y: 6 }];
  const spawnPoints = [{ x: 1, y: 1 }];

  const a = generateArenaMechanics({
    seed: 'mech-seed-1',
    level: 3,
    width: 13,
    height: 13,
    tiles,
    trampolines,
    spawnPoints,
  });
  const b = generateArenaMechanics({
    seed: 'mech-seed-1',
    level: 3,
    width: 13,
    height: 13,
    tiles,
    trampolines,
    spawnPoints,
  });

  assert.deepEqual(
    a.conveyors.map(({ id, gx, gy, dir }) => ({ id, gx, gy, dir })),
    b.conveyors.map(({ id, gx, gy, dir }) => ({ id, gx, gy, dir }))
  );
  assert.deepEqual(
    a.traps.map(({ id, gx, gy, kind }) => ({ id, gx, gy, kind })),
    b.traps.map(({ id, gx, gy, kind }) => ({ id, gx, gy, kind }))
  );
  assert.ok(a.conveyors.length >= 2);
  assert.ok(a.traps.length >= 2);

  for (const belt of a.conveyors) {
    assert.equal(tiles[belt.gy][belt.gx], TileType.EMPTY);
    assert.ok(!(belt.gx === 6 && belt.gy === 6));
    assert.ok(Math.abs(belt.gx - 1) + Math.abs(belt.gy - 1) >= 3);
  }
  for (const trap of a.traps) {
    assert.equal(tiles[trap.gy][trap.gx], TileType.EMPTY);
    assert.ok(!(trap.gx === 6 && trap.gy === 6));
    assert.ok(Math.abs(trap.gx - 1) + Math.abs(trap.gy - 1) >= 3);
  }
});

test('generateArenaMechanics avoids reserved connector landings', () => {
  const tiles = makeOpenArena(15);
  const seed = 'connector-landing-reservation';
  const baseline = generateArenaMechanics({
    seed,
    level: 4,
    width: 15,
    height: 15,
    tiles,
    trampolines: [],
    spawnPoints: [{ x: 1, y: 1 }],
  });
  assert.ok(baseline.conveyors.length > 0 || baseline.traps.length > 0);

  const reserved = baseline.conveyors.length > 0
    ? { x: baseline.conveyors[0].gx, y: baseline.conveyors[0].gy }
    : { x: baseline.traps[0].gx, y: baseline.traps[0].gy };
  const constrained = generateArenaMechanics({
    seed,
    level: 4,
    width: 15,
    height: 15,
    tiles,
    trampolines: [],
    spawnPoints: [{ x: 1, y: 1 }],
    blockedTiles: [reserved],
  });

  assert.equal(
    constrained.conveyors.some((belt) => belt.gx === reserved.x && belt.gy === reserved.y),
    false
  );
  assert.equal(
    constrained.traps.some((trap) => trap.gx === reserved.x && trap.gy === reserved.y),
    false
  );
});

test('stepConveyorPushBomb pushes IDLE bombs along chained belts and stops at walls or other bombs', () => {
  const tiles = makeOpenArena(9);
  tiles[3][5] = TileType.WALL;
  const conveyors: ConveyorBelt[] = [
    { id: 'c1', gx: 2, gy: 3, dir: 'right', speedPxPerSec: 120 },
    { id: 'c2', gx: 3, gy: 3, dir: 'right', speedPxPerSec: 120 },
    { id: 'c3', gx: 4, gy: 3, dir: 'right', speedPxPerSec: 120 },
  ];

  const bomb = makeBomb('b1', 2, 3);
  // Advance across belt c1 -> c2 -> c3 -> wall at (5,3)
  for (let i = 0; i < 30; i++) {
    const res = stepConveyorPushBomb({
      bomb,
      conveyors,
      tiles,
      otherBombs: [],
      dtSec: 0.05,
    });
    bomb.px = res.px;
    bomb.py = res.py;
    bomb.gx = res.gx;
    bomb.gy = res.gy;
  }
  assert.equal(bomb.gx, 4);
  assert.equal(bomb.px, 4 * TILE_SIZE + TILE_SIZE / 2);

  // Stops before another bomb occupying the next tile
  const bomb2 = makeBomb('b2', 2, 3);
  const blocker = makeBomb('blocker', 3, 3);
  for (let i = 0; i < 15; i++) {
    const res = stepConveyorPushBomb({
      bomb: bomb2,
      conveyors,
      tiles,
      otherBombs: [blocker],
      dtSec: 0.05,
    });
    bomb2.px = res.px;
    bomb2.py = res.py;
    bomb2.gx = res.gx;
    bomb2.gy = res.gy;
  }
  assert.equal(bomb2.gx, 2);
});

test('stepPressureTrap transitions armed -> warning -> triggered -> cooldown -> armed', () => {
  const trap: PressureTrap = {
    id: 't1',
    gx: 4,
    gy: 4,
    kind: 'spikes',
    phase: 'armed',
    timerMs: 0,
    hitEntityIds: new Set<string>(),
  };

  assert.equal(stepPressureTrap(trap, false, 100).enteredWarning, false);
  assert.equal(trap.phase, 'armed');

  const warn = stepPressureTrap(trap, true, 16);
  assert.equal(warn.enteredWarning, true);
  assert.equal(trap.phase, 'warning');
  assert.equal(trap.timerMs, TRAP_WARNING_MS);

  const trig = stepPressureTrap(trap, false, TRAP_WARNING_MS);
  assert.equal(trig.triggeredNow, true);
  assert.equal(trap.phase, 'triggered');
  assert.equal(trap.timerMs, TRAP_TRIGGERED_MS);

  stepPressureTrap(trap, false, TRAP_TRIGGERED_MS);
  assert.equal(trap.phase, 'cooldown');
  assert.equal(trap.timerMs, TRAP_COOLDOWN_MS);

  const ready = stepPressureTrap(trap, false, TRAP_COOLDOWN_MS);
  assert.equal(ready.cooledDown, true);
  assert.equal(trap.phase, 'armed');
});
