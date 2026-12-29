import test from 'node:test';
import assert from 'node:assert/strict';
import {
  TRAP_COOLDOWN_MS,
  TRAP_TRIGGERED_MS,
  TRAP_WARNING_MS,
  findConveyorAtTile,
  findTrapAtTile,
  generateArenaMechanics,
  pickBoostTrapDirection,
  type ConveyorCarryState,
  stepConveyorCarryEntity,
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

test('stepConveyorPushBomb carries bombs past belt exit seam to exact center of adjacent open tile', () => {
  const tiles = makeOpenArena(9);
  const conveyors: ConveyorBelt[] = [
    { id: 'c1', gx: 2, gy: 3, dir: 'right', speedPxPerSec: 120 },
    { id: 'c2', gx: 3, gy: 3, dir: 'right', speedPxPerSec: 120 },
    { id: 'c3', gx: 4, gy: 3, dir: 'right', speedPxPerSec: 120 },
  ];

  const bomb = makeBomb('b_exit', 2, 3);
  bomb.conveyorCarryDir = null;
  let sawFinished = false;
  for (let i = 0; i < 40; i++) {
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
    bomb.conveyorCarryDir = res.carryDir;
    if (res.finishedExit) sawFinished = true;
  }

  assert.equal(sawFinished, true);
  assert.equal(bomb.gx, 5);
  assert.equal(bomb.gy, 3);
  assert.equal(bomb.px, 5 * TILE_SIZE + TILE_SIZE / 2);
  assert.equal(bomb.py, 3 * TILE_SIZE + TILE_SIZE / 2);
  assert.equal(bomb.conveyorCarryDir, null);

  // Freshly placed bomb resting right next to a belt exit (conveyorCarryDir = null) must not be pulled unexpectedly
  const manualBomb = makeBomb('b_manual', 5, 3);
  manualBomb.px = 5 * TILE_SIZE + 8;
  manualBomb.conveyorCarryDir = null;
  const stayed = stepConveyorPushBomb({
    bomb: manualBomb,
    conveyors,
    tiles,
    otherBombs: [],
    dtSec: 0.05,
  });
  assert.equal(stayed.moved, false);
  assert.equal(stayed.carryDir, null);
});

test('stepConveyorCarryEntity rides off belt cleanly to exact center of adjacent exit tile and respects opposite manual input', () => {
  const tiles = makeOpenArena(9);
  const conveyors: ConveyorBelt[] = [
    { id: 'c1', gx: 2, gy: 4, dir: 'right', speedPxPerSec: 120 },
    { id: 'c2', gx: 3, gy: 4, dir: 'right', speedPxPerSec: 120 },
  ];
  const width = 30;
  const height = 30;
  let x = 2 * TILE_SIZE + 9;
  let y = 4 * TILE_SIZE + 14; // intentionally slightly off-center vertically
  let carry: ConveyorCarryState | null = null;
  let finishedCount = 0;

  for (let i = 0; i < 60; i++) {
    const res = stepConveyorCarryEntity({
      x,
      y,
      width,
      height,
      floorLevel: 0,
      conveyors,
      tiles,
      dtSec: 0.04,
      carryState: carry,
      canOccupy: () => true,
    });
    x = res.x;
    y = res.y;
    carry = res.carryState;
    if (res.finishedExit) {
      finishedCount++;
      break;
    }
  }

  assert.equal(finishedCount, 1);
  assert.equal(Math.round((x + width / 2) * 100) / 100, 4 * TILE_SIZE + TILE_SIZE / 2);
  assert.equal(Math.round((y + height / 2) * 100) / 100, 4 * TILE_SIZE + TILE_SIZE / 2);
  assert.equal(carry, null);

  // Opposite manual input cancels carry-over cleanly
  const canceled = stepConveyorCarryEntity({
    x: 4 * TILE_SIZE + 2 - width / 2,
    y: 4 * TILE_SIZE + TILE_SIZE / 2 - height / 2,
    width,
    height,
    floorLevel: 0,
    conveyors,
    tiles,
    dtSec: 0.04,
    carryState: {
      dir: 'right',
      targetCx: 4 * TILE_SIZE + TILE_SIZE / 2,
      targetCy: 4 * TILE_SIZE + TILE_SIZE / 2,
      speedPxPerSec: 120,
      floorLevel: 0,
    },
    manualInputDir: { dx: -1, dy: 0 },
    canOccupy: () => true,
  });
  assert.equal(canceled.moved, false);
  assert.equal(canceled.carryState, null);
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

test('boost pressure traps spawn across levels and pickBoostTrapDirection targets enemies or open blocks', () => {
  const tiles = makeOpenArena(15);
  let sawBoost = false;
  for (let lvl = 1; lvl <= 8 && !sawBoost; lvl++) {
    const res = generateArenaMechanics({
      seed: `boost-check-${lvl}`,
      level: lvl,
      width: 15,
      height: 15,
      tiles,
      trampolines: [],
      spawnPoints: [{ x: 1, y: 1 }],
    });
    if (res.traps.some((t) => t.kind === 'boost')) {
      sawBoost = true;
    }
  }
  assert.equal(sawBoost, true, 'At least one boost trap should appear deterministically');

  const arena = makeOpenArena(9);
  arena[4][3] = TileType.WALL;
  // Enemy to the south at (4, 6) should outweigh empty lane to the east
  assert.equal(pickBoostTrapDirection(arena, 4, 4, 'right', [{ x: 4, y: 6 }]), 'down');

  // If surrounded by walls, returns null cleanly
  arena[3][4] = TileType.WALL;
  arena[5][4] = TileType.WALL;
  arena[4][5] = TileType.WALL;
  assert.equal(pickBoostTrapDirection(arena, 4, 4, 'right', []), null);
});

test('stepPressureTrap uses PRESSURE_TRAP_META timings for cataloged traps like boost', () => {
  const trap: PressureTrap = {
    id: 'boost-meta',
    gx: 4,
    gy: 4,
    kind: 'boost',
    phase: 'armed',
    timerMs: 0,
    hitEntityIds: new Set<string>(),
  };

  stepPressureTrap(trap, true, 16);
  assert.equal(trap.phase, 'warning');
  assert.equal(trap.timerMs, 420);

  stepPressureTrap(trap, false, 420);
  assert.equal(trap.phase, 'triggered');
  assert.equal(trap.timerMs, 360);

  stepPressureTrap(trap, false, 360);
  assert.equal(trap.phase, 'cooldown');
  assert.equal(trap.timerMs, 2200);

  stepPressureTrap(trap, false, 2200);
  assert.equal(trap.phase, 'armed');
});

