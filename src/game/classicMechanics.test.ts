import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeLineBombPlacements,
  createSkullCurse,
  invertDirection,
  pickRandomSkullCurse,
  reflectRubberBombVelocity,
  SKULL_CURSE_ORDER,
  shouldExplosionBurnPickup,
  stepSkullCurse,
  stopOwnedSlidingBombs,
} from './classicMechanics';
import { TileType } from './types';

function makeArena(w = 13, h = 11): TileType[][] {
  return Array.from({ length: h }, (_, y) =>
    Array.from({ length: w }, (__, x) =>
      x === 0 || y === 0 || x === w - 1 || y === h - 1 ? TileType.WALL : TileType.EMPTY
    )
  );
}

test('skull curses pick validly, step timers, trigger auto-bomb diarrhea, and invert directions', () => {
  assert.equal(invertDirection('left'), 'right');
  assert.equal(invertDirection('right'), 'left');
  assert.equal(invertDirection('up'), 'down');
  assert.equal(invertDirection('down'), 'up');

  for (const r of [0, 0.25, 0.5, 0.75, 0.99]) {
    assert.ok(SKULL_CURSE_ORDER.includes(pickRandomSkullCurse(r)));
  }

  const c = createSkullCurse('diarrhea');
  const step1 = stepSkullCurse(c, 400);
  assert.equal(step1.triggerAutoBomb, true, 'Diarrhea triggers auto bomb cleanly');
  assert.ok(step1.next && step1.next.remainingMs < c.remainingMs);

  const expired = stepSkullCurse(step1.next, 20000);
  assert.equal(expired.next, null, 'Curse expires cleanly');
});

test('exposed skull pickups and powerups are destroyed by bombs when itemBurnEnabled is active', () => {
  assert.equal(shouldExplosionBurnPickup({ isSkull: true, burnImmuneMs: 0 }, true), true);
  assert.equal(shouldExplosionBurnPickup({ isSkull: false, burnImmuneMs: 0 }, true), true);
  assert.equal(shouldExplosionBurnPickup({ isSkull: true, burnImmuneMs: 400 }, true), false);
  assert.equal(shouldExplosionBurnPickup({ isSkull: true, burnImmuneMs: 0 }, false), false);
});

test('line bomb skips occupied cells and stops cleanly at solid walls', () => {
  const tiles = makeArena(13, 11);
  tiles[3][6] = TileType.WALL;
  const cells = computeLineBombPlacements({
    startGx: 2,
    startGy: 3,
    dir: 'right',
    maxCount: 4,
    tiles,
    occupiedBombKeys: new Set(['3,3']),
  });
  assert.deepEqual(cells, [
    { x: 2, y: 3 },
    { x: 4, y: 3 },
    { x: 5, y: 3 },
  ]);
});

test('rubber bomb reflects cleanly off walls and stopOwnedSlidingBombs halts owned bombs', () => {
  const b1 = reflectRubberBombVelocity(220, 0, 2);
  assert.equal(b1.bounced, true);
  assert.ok(b1.vx < 0);
  assert.equal(b1.bouncesLeft, 1);

  const exhausted = reflectRubberBombVelocity(220, 0, 0);
  assert.equal(exhausted.bounced, false);
  assert.equal(exhausted.vx, 0);

  const bombs = [
    { state: 'SLIDING', ownerPlayerId: 'p1', vx: 200, vy: 0, px: 100, py: 64, gx: 2, gy: 1 },
    { state: 'SLIDING', ownerPlayerId: 'p2', vx: 200, vy: 0, px: 100, py: 64, gx: 2, gy: 1 },
  ];
  const count = stopOwnedSlidingBombs(bombs, 'p1', 48);
  assert.equal(count, 1);
  assert.equal(bombs[0].state, 'IDLE');
  assert.equal(bombs[0].vx, 0);
  assert.equal(bombs[1].state, 'SLIDING', 'Must not stop another player bomb');
});
