import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  HOT_POTATO_BASE_SPEED,
  HOT_POTATO_BLAST_RANGE_TILES,
  HOT_POTATO_CARRIER_SPEED,
  HOT_POTATO_MAP_HEIGHT,
  HOT_POTATO_MAP_WIDTH,
  HOT_POTATO_STARTING_LIVES,
  HOT_POTATO_THROW_TILES,
  applyHotPotatoTransfer,
  buildHotPotatoArena,
  canRecoverDroppedHotPotato,
  computeHotPotatoBlastCells,
  computeHotPotatoStandings,
  computeHotPotatoThrowTrajectory,
  createInitialHotPotatoState,
  decideHotPotatoBotAction,
  findHotPotatoBlastRangeHit,
  findHotPotatoFlightHit,
  getHotPotatoRoundFuseMs,
  resolveHotPotatoOutcome,
} from './hotPotato';
import { PlayerState, TILE_SIZE, TileType } from './types';

function makePlayer(overrides: Partial<PlayerState> & { id: string }): PlayerState {
  const gx = 1;
  const gy = 1;
  return {
    id: overrides.id,
    name: overrides.name ?? overrides.id.toUpperCase(),
    controlSlot: overrides.controlSlot ?? 'ai',
    characterId: overrides.characterId ?? 'classic',
    team: overrides.team ?? 'none',
    x: overrides.x ?? gx * TILE_SIZE,
    y: overrides.y ?? gy * TILE_SIZE,
    width: overrides.width ?? TILE_SIZE,
    height: overrides.height ?? TILE_SIZE,
    dir: overrides.dir ?? 'right',
    isMoving: false,
    walkCycle: 0,
    speed: 1.44,
    health: 1,
    maxHealth: 1,
    livesLeft: overrides.livesLeft ?? HOT_POTATO_STARTING_LIVES,
    maxLives: HOT_POTATO_STARTING_LIVES,
    score: overrides.score ?? 0,
    kills: overrides.kills ?? 0,
    deaths: overrides.deaths ?? 0,
    maxBombs: 0,
    activeBombs: 0,
    bombRange: 2,
    isDead: overrides.isDead ?? false,
    isDowned: overrides.isDowned ?? false,
    isInvincible: overrides.isInvincible ?? false,
    invincibleTimerMs: 0,
    isJumping: overrides.isJumping ?? false,
    jumpProgress: 0,
    jumpHeight: 0,
    hasKick: false,
    hasThrow: true,
    hasShield: false,
    carryingBombId: overrides.carryingBombId ?? null,
    dashEnergy: overrides.dashEnergy ?? 100,
    maxDashEnergy: overrides.maxDashEnergy ?? 100,
    isDashing: false,
    dashTimerMs: 0,
    dashCooldownMs: 0,
    hotPotatoPasses: overrides.hotPotatoPasses ?? 0,
    hotPotatoMisses: overrides.hotPotatoMisses ?? 0,
    hotPotatoRecoveries: overrides.hotPotatoRecoveries ?? 0,
    eliminatedAtMs: overrides.eliminatedAtMs,
  } as unknown as PlayerState;
}

describe('Papa Caliente (hotPotato)', () => {
  it('generates classic 19x15 Bomberman arenas with full alternating pillars, zero blocks, and connected corner spawns', () => {
    for (const seed of ['a', 'b', 'c', 'd', 'e', 'f']) {
      const arena = buildHotPotatoArena(seed);
      assert.equal(arena.width, HOT_POTATO_MAP_WIDTH);
      assert.equal(arena.height, HOT_POTATO_MAP_HEIGHT);
      assert.equal(arena.width, 19);
      assert.equal(arena.height, 15);
      assert.equal(arena.spawnPoints.length, 4);

      let interiorPillars = 0;
      for (let y = 0; y < arena.height; y++) {
        for (let x = 0; x < arena.width; x++) {
          assert.notEqual(arena.tiles[y][x], TileType.BLOCK, 'no destructible blocks allowed');
          if (x > 0 && y > 0 && x < arena.width - 1 && y < arena.height - 1) {
            if (x % 2 === 0 && y % 2 === 0) {
              assert.equal(arena.tiles[y][x], TileType.WALL, `expected classic pillar at (${x},${y})`);
              interiorPillars += 1;
            } else {
              assert.equal(arena.tiles[y][x], TileType.EMPTY, `expected open corridor at (${x},${y})`);
            }
          }
        }
      }
      assert.equal(interiorPillars, 48);

      for (const sp of arena.spawnPoints) {
        assert.equal(arena.tiles[sp.y][sp.x], TileType.EMPTY);
      }

      // BFS connectivity check from spawn 0 to every other spawn
      const start = arena.spawnPoints[0];
      const visited = new Set<string>([`${start.x},${start.y}`]);
      const queue: Array<{ x: number; y: number }> = [start];
      while (queue.length > 0) {
        const cur = queue.shift()!;
        for (const [dx, dy] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ]) {
          const nx = cur.x + dx;
          const ny = cur.y + dy;
          const key = `${nx},${ny}`;
          if (visited.has(key)) continue;
          if (arena.tiles[ny]?.[nx] !== TileType.EMPTY) continue;
          visited.add(key);
          queue.push({ x: nx, y: ny });
        }
      }

      for (const sp of arena.spawnPoints) {
        assert.ok(visited.has(`${sp.x},${sp.y}`), `spawn (${sp.x},${sp.y}) must be reachable`);
      }
    }
  });

  it('matches normal arcade Bomberman speed with slight carrier tension boost', () => {
    assert.ok(HOT_POTATO_BASE_SPEED >= 2.85, `Expected normal Bomberman speed, got ${HOT_POTATO_BASE_SPEED}`);
    assert.ok(HOT_POTATO_CARRIER_SPEED > HOT_POTATO_BASE_SPEED, 'Carrier should move slightly brisker than runners');
  });

  it('decreases fuse across rounds and clamps safely', () => {
    const f1 = getHotPotatoRoundFuseMs(1);
    const f2 = getHotPotatoRoundFuseMs(2);
    const f3 = getHotPotatoRoundFuseMs(3);
    const f4 = getHotPotatoRoundFuseMs(4);
    const f9 = getHotPotatoRoundFuseMs(9);
    assert.ok(f1 > f2 && f2 > f3 && f3 > f4);
    assert.equal(f4, f9);
  });

  it('computes cardinal throw trajectory up to 4 tiles and stops before walls', () => {
    const tiles = Array.from({ length: 7 }, (_, y) =>
      Array.from({ length: 9 }, (_, x) =>
        x === 0 || y === 0 || x === 8 || y === 6 ? TileType.WALL : TileType.EMPTY
      )
    );

    const open = computeHotPotatoThrowTrajectory(tiles, 1, 3, 'right', HOT_POTATO_THROW_TILES);
    assert.equal(open.distanceTiles, 4);
    assert.deepEqual(
      { x: open.landingGx, y: open.landingGy },
      { x: 5, y: 3 }
    );

    tiles[3][4] = TileType.WALL;
    const blocked = computeHotPotatoThrowTrajectory(tiles, 1, 3, 'right', HOT_POTATO_THROW_TILES);
    assert.equal(blocked.distanceTiles, 2);
    assert.deepEqual(
      { x: blocked.landingGx, y: blocked.landingGy },
      { x: 3, y: 3 }
    );
  });

  it('detects direct flight hits and ignores self, dead, invincible, and jumping players', () => {
    const owner = makePlayer({ id: 'p1', x: 1 * TILE_SIZE, y: 3 * TILE_SIZE });
    const dead = makePlayer({ id: 'p2', x: 3 * TILE_SIZE, y: 3 * TILE_SIZE, isDead: true });
    const invincible = makePlayer({ id: 'p3', x: 3 * TILE_SIZE, y: 3 * TILE_SIZE, isInvincible: true });
    const jumping = makePlayer({ id: 'p4', x: 3 * TILE_SIZE, y: 3 * TILE_SIZE, isJumping: true });
    const target = makePlayer({ id: 'p5', x: 3 * TILE_SIZE, y: 3 * TILE_SIZE });

    const bombPx = 3.5 * TILE_SIZE;
    const bombPy = 3.5 * TILE_SIZE;

    assert.equal(
      findHotPotatoFlightHit({
        bombPx,
        bombPy,
        ownerId: 'p1',
        players: [owner, dead, invincible, jumping],
      }),
      null
    );

    assert.equal(
      findHotPotatoFlightHit({
        bombPx,
        bombPy,
        ownerId: 'p1',
        players: [owner, dead, invincible, jumping, target],
      })?.id,
      'p5'
    );
  });

  it('allows only the current owner to recover or grab a dropped potato on the same or facing tile after cooldown', () => {
    const state = createInitialHotPotatoState('p1', 1);
    state.bombStatus = 'dropped';
    state.droppedGx = 4;
    state.droppedGy = 4;
    state.droppedPx = 4.5 * TILE_SIZE;
    state.droppedPy = 4.5 * TILE_SIZE;
    state.recoverCooldownMs = 0;

    const ownerAtDrop = makePlayer({ id: 'p1', x: 4 * TILE_SIZE, y: 4 * TILE_SIZE });
    const rivalAtDrop = makePlayer({ id: 'p2', x: 4 * TILE_SIZE, y: 4 * TILE_SIZE });

    assert.equal(canRecoverDroppedHotPotato({ state, player: rivalAtDrop }), false);
    assert.equal(canRecoverDroppedHotPotato({ state, player: ownerAtDrop }), true);

    const ownerFacingDrop = makePlayer({ id: 'p1', x: 3 * TILE_SIZE, y: 4 * TILE_SIZE, dir: 'right' });
    const ownerFacingAway = makePlayer({ id: 'p1', x: 3 * TILE_SIZE, y: 4 * TILE_SIZE, dir: 'left' });
    const rivalFacingDrop = makePlayer({ id: 'p2', x: 3 * TILE_SIZE, y: 4 * TILE_SIZE, dir: 'right' });

    assert.equal(canRecoverDroppedHotPotato({ state, player: ownerFacingDrop }), false);
    assert.equal(canRecoverDroppedHotPotato({ state, player: ownerFacingDrop, allowFacingTile: true }), true);
    assert.equal(canRecoverDroppedHotPotato({ state, player: ownerFacingAway, allowFacingTile: true }), false);
    assert.equal(canRecoverDroppedHotPotato({ state, player: rivalFacingDrop, allowFacingTile: true }), false);

    state.recoverCooldownMs = 100;
    assert.equal(canRecoverDroppedHotPotato({ state, player: ownerAtDrop }), false);
    assert.equal(canRecoverDroppedHotPotato({ state, player: ownerFacingDrop, allowFacingTile: true }), false);
  });

  it('computes classic + blast range cells stopping cleanly at walls and transfers to rivals inside the cross', () => {
    const tiles = Array.from({ length: 9 }, (_, y) =>
      Array.from({ length: 9 }, (_, x) =>
        x === 0 || y === 0 || x === 8 || y === 8 ? TileType.WALL : TileType.EMPTY
      )
    );

    const openCells = computeHotPotatoBlastCells(tiles, 4, 4, HOT_POTATO_BLAST_RANGE_TILES);
    assert.equal(openCells.length, 1 + HOT_POTATO_BLAST_RANGE_TILES * 4);
    assert.ok(openCells.some((c) => c.gx === 4 && c.gy === 2 && c.isTip));
    assert.ok(openCells.some((c) => c.gx === 6 && c.gy === 4 && c.isTip));

    // Place a solid pillar to block the east arm immediately
    tiles[4][5] = TileType.WALL;
    const blockedCells = computeHotPotatoBlastCells(tiles, 4, 4, HOT_POTATO_BLAST_RANGE_TILES);
    assert.ok(!blockedCells.some((c) => c.gx === 5 && c.gy === 4));
    assert.ok(!blockedCells.some((c) => c.gx === 6 && c.gy === 4));

    const owner = makePlayer({ id: 'p1', x: 1 * TILE_SIZE, y: 4 * TILE_SIZE });
    const rivalNorth = makePlayer({ id: 'p2', x: 4 * TILE_SIZE, y: 2 * TILE_SIZE });
    const rivalBlockedEast = makePlayer({ id: 'p3', x: 6 * TILE_SIZE, y: 4 * TILE_SIZE });
    const rivalInvincible = makePlayer({ id: 'p4', x: 4 * TILE_SIZE, y: 3 * TILE_SIZE, isInvincible: true });
    const rivalJumping = makePlayer({ id: 'p5', x: 3 * TILE_SIZE, y: 4 * TILE_SIZE, isJumping: true });
    const rivalDead = makePlayer({ id: 'p6', x: 4 * TILE_SIZE, y: 5 * TILE_SIZE, isDead: true });

    // Only blocked/self/inactive players -> null
    assert.equal(
      findHotPotatoBlastRangeHit({
        tiles,
        originGx: 4,
        originGy: 4,
        ownerId: 'p1',
        players: [owner, rivalBlockedEast, rivalInvincible, rivalJumping, rivalDead],
      }),
      null
    );

    // Off-axis rival inside the north arm of the + blast cross gets hit
    const hit = findHotPotatoBlastRangeHit({
      tiles,
      originGx: 4,
      originGy: 4,
      ownerId: 'p1',
      players: [owner, rivalNorth, rivalBlockedEast, rivalInvincible, rivalJumping, rivalDead],
    });
    assert.equal(hit?.target.id, 'p2');
    assert.ok(hit && hit.cells.length > 1);
  });

  it('transfers ownership and awards pass stats on direct hit', () => {
    const state = createInitialHotPotatoState('p1', 1);
    state.bombId = 'hp-bomb-1';
    state.bombStatus = 'thrown';
    const p1 = makePlayer({ id: 'p1', carryingBombId: 'hp-bomb-1', score: 0 });
    const p2 = makePlayer({ id: 'p2', carryingBombId: null, score: 0 });

    applyHotPotatoTransfer({ state, previousOwner: p1, newOwner: p2 });

    assert.equal(state.ownerId, 'p2');
    assert.equal(state.lastThrowerId, 'p1');
    assert.equal(state.bombStatus, 'carried');
    assert.equal(state.totalPasses, 1);
    assert.equal(p1.hotPotatoPasses, 1);
    assert.equal(p1.score, 100);
    assert.equal(p1.carryingBombId, null);
    assert.equal(p2.carryingBombId, 'hp-bomb-1');
  });

  it('bot carrier throws when aligned, owner recovers dropped potato, and rival dodges incoming flight', () => {
    const tiles = Array.from({ length: 9 }, (_, y) =>
      Array.from({ length: 11 }, (_, x) =>
        x === 0 || y === 0 || x === 10 || y === 8 ? TileType.WALL : TileType.EMPTY
      )
    );

    // 1. Aligned carrier throws directly at rival
    const carrierState = createInitialHotPotatoState('b1', 1);
    carrierState.throwLockoutMs = 0;
    const b1 = makePlayer({ id: 'b1', x: 2 * TILE_SIZE, y: 4 * TILE_SIZE });
    const p2 = makePlayer({ id: 'p2', x: 5 * TILE_SIZE, y: 4 * TILE_SIZE });
    const throwDecision = decideHotPotatoBotAction({
      bot: b1,
      players: [b1, p2],
      tiles,
      state: carrierState,
    });
    assert.equal(throwDecision.wantThrow, true);
    assert.equal(throwDecision.throwDir, 'right');

    // 2a. Owner of dropped potato detours around body-blocking rival p2 at (5,4)
    const droppedState = createInitialHotPotatoState('b1', 1);
    droppedState.bombStatus = 'dropped';
    droppedState.droppedGx = 6;
    droppedState.droppedGy = 4;
    droppedState.droppedPx = 6.5 * TILE_SIZE;
    droppedState.droppedPy = 4.5 * TILE_SIZE;
    const blockedRecover = decideHotPotatoBotAction({
      bot: b1,
      players: [b1, p2],
      tiles,
      state: droppedState,
    });
    assert.ok(blockedRecover.moveDir === 'up' || blockedRecover.moveDir === 'down');

    // 2b. Owner takes the direct horizontal line when rival is out of the corridor
    const p2Aside = makePlayer({ id: 'p2', x: 5 * TILE_SIZE, y: 2 * TILE_SIZE });
    const recoverDecision = decideHotPotatoBotAction({
      bot: b1,
      players: [b1, p2Aside],
      tiles,
      state: droppedState,
    });
    assert.equal(recoverDecision.moveDir, 'right');
    assert.equal(recoverDecision.wantThrow, false);

    // 3. Rival dodges laterally from incoming thrown potato
    const flyingState = createInitialHotPotatoState('b1', 1);
    flyingState.bombStatus = 'thrown';
    const dodgeDecision = decideHotPotatoBotAction({
      bot: p2,
      players: [b1, p2],
      tiles,
      state: flyingState,
      flyingBombPx: {
        px: 3.5 * TILE_SIZE,
        py: 4.5 * TILE_SIZE,
        targetGx: 5,
        targetGy: 4,
      },
    });
    assert.ok(dodgeDecision.moveDir === 'up' || dodgeDecision.moveDir === 'down');

    // 4. Carrying bot throws when landing tile's + blast range catches a rival around a pillar corner
    const cornerTiles = buildHotPotatoArena('corner-test').tiles;
    const cornerState = createInitialHotPotatoState('b1', 1);
    cornerState.throwLockoutMs = 0;
    // b1 at (1,3) throwing right lands at (5,3); rival at (5,1) is 2 tiles north inside the blast cross
    const b1Corner = makePlayer({ id: 'b1', x: 1 * TILE_SIZE, y: 3 * TILE_SIZE });
    const rivalCorner = makePlayer({ id: 'p2', x: 5 * TILE_SIZE, y: 1 * TILE_SIZE });
    const cornerThrow = decideHotPotatoBotAction({
      bot: b1Corner,
      players: [b1Corner, rivalCorner],
      tiles: cornerTiles,
      state: cornerState,
    });
    assert.equal(cornerThrow.wantThrow, true);
    assert.equal(cornerThrow.throwDir, 'right');
  });

  it('computes final standings and victory outcome accurately', () => {
    const p1 = makePlayer({
      id: 'p1',
      name: 'J1',
      controlSlot: 'local1',
      livesLeft: 2,
      kills: 2,
      hotPotatoPasses: 4,
      isDead: false,
    });
    const p2 = makePlayer({
      id: 'p2',
      name: 'Bot 2',
      controlSlot: 'ai',
      livesLeft: 0,
      isDead: true,
      eliminatedAtMs: 42000,
    });
    const p3 = makePlayer({
      id: 'p3',
      name: 'Bot 3',
      controlSlot: 'ai',
      livesLeft: 0,
      isDead: true,
      eliminatedAtMs: 18000,
    });

    const standings = computeHotPotatoStandings([p3, p2, p1], 60000);
    assert.deepEqual(
      standings.map((s) => s.id),
      ['p1', 'p2', 'p3']
    );
    assert.equal(standings[0].hotPotatoPasses, 4);

    const winOutcome = resolveHotPotatoOutcome([p1, p2, p3], 60000, false);
    assert.equal(winOutcome.victory, true);

    p1.isDead = true;
    p1.livesLeft = 0;
    p1.eliminatedAtMs = 50000;
    p2.isDead = false;
    p2.livesLeft = 1;
    const lossOutcome = resolveHotPotatoOutcome([p1, p2, p3], 60000, false);
    assert.equal(lossOutcome.victory, false);
  });
});
