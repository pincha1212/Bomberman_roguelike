import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeBossTelegraphCells,
  createBossTelegraphZone,
  getBossTelegraphSpec,
  stepBossTelegraphs,
} from './bossTelegraphs';
import { BossTypeId, TileType } from './types';

const ALL_BOSSES: BossTypeId[] = [
  'BOSS_ARANA',
  'BOSS_HIELO',
  'BOSS_VOLCAN',
  'BOSS_MUSGO',
  'BOSS_CORAL',
  'BOSS_OBSIDIANA',
  'BOSS_ARENA',
];

function makeArena(size = 13): TileType[][] {
  return Array.from({ length: size }, (_, y) =>
    Array.from({ length: size }, (__, x) =>
      x === 0 || y === 0 || x === size - 1 || y === size - 1 ? TileType.WALL : TileType.EMPTY
    )
  );
}

test('every biome boss produces a unique readable telegraph spec and valid ground cells', () => {
  const tiles = makeArena(13);
  tiles[6][9] = TileType.WALL;
  const seenKinds = new Set<string>();
  const seenColors = new Set<string>();

  for (const bossType of ALL_BOSSES) {
    const spec1 = getBossTelegraphSpec(bossType, 1);
    const spec3 = getBossTelegraphSpec(bossType, 3);
    assert.ok(spec3.durationMs < spec1.durationMs, `${bossType} phase 3 should telegraph faster`);
    assert.ok(spec3.cooldownMs < spec1.cooldownMs, `${bossType} phase 3 should cool down faster`);
    seenKinds.add(spec1.kind);
    seenColors.add(spec1.color);

    const cells = computeBossTelegraphCells({
      bossType,
      bossTile: { x: 4, y: 6 },
      targetTile: { x: 7, y: 6 },
      phase: 2,
      tiles,
    });
    assert.ok(cells.length >= 4, `${bossType} should telegraph multiple dodgeable tiles`);
    for (const c of cells) {
      assert.ok(c.x > 0 && c.y > 0 && c.x < 12 && c.y < 12, 'Inside arena bounds');
      assert.notEqual(tiles[c.y][c.x], TileType.WALL, 'Never telegraphs on solid WALL');
    }
    if (bossType === 'BOSS_OBSIDIANA') {
      assert.ok(
        cells.every((c) => c.x < 9),
        'BOSS_OBSIDIANA shadow lance must stop at solid WALL cover'
      );
    }
  }

  assert.equal(seenKinds.size, ALL_BOSSES.length, 'Every boss has its own attack pattern');
  assert.equal(seenColors.size, ALL_BOSSES.length, 'Every boss has its own floor telegraph color');
});

test('stepBossTelegraphs cleanly separates active and triggered zones', () => {
  const tiles = makeArena(11);
  const z = createBossTelegraphZone({
    id: 'tg_1',
    bossType: 'BOSS_ARANA',
    bossTile: { x: 3, y: 3 },
    targetTile: { x: 6, y: 6 },
    phase: 1,
    tiles,
  });
  assert.ok(z);

  const half = stepBossTelegraphs([z], 400);
  assert.equal(half.active.length, 1);
  assert.equal(half.triggered.length, 0);

  const done = stepBossTelegraphs(half.active, 1200);
  assert.equal(done.active.length, 0);
  assert.equal(done.triggered.length, 1);
  assert.equal(done.triggered[0].id, 'tg_1');
});
