import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DEFAULT_HOT_POTATO_CONFIG,
  HOT_POTATO_BASE_SPEED,
  HOT_POTATO_BLAST_RANGE_TILES,
  HOT_POTATO_CARRIER_SPEED,
  HOT_POTATO_CONCRETE_MAPS,
  HOT_POTATO_MAP_HEIGHT,
  HOT_POTATO_MAP_WIDTH,
  HOT_POTATO_STARTING_LIVES,
  HOT_POTATO_THROW_TILES,
  applyHotPotatoTransfer,
  buildHotPotatoArena,
  computeHotPotatoBlastCells,
  computeHotPotatoStandings,
  computeHotPotatoThrowTrajectory,
  createInitialHotPotatoState,
  decideHotPotatoBotAction,
  findHotPotatoBlastRangeHit,
  findHotPotatoFlightHit,
  getHotPotatoRoundFuseMs,
  normalizeHotPotatoConfig,
  resetHotPotatoBombForCarriedState,
  resolveHotPotatoMapId,
  resolveHotPotatoOutcome,
} from './hotPotato';
import { BombEntity, PlayerState, TILE_SIZE, TileType } from './types';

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
    speed: HOT_POTATO_BASE_SPEED,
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
  it('generates all 5 classic 19x15 obstacle arenas with zero blocks and full spawn connectivity', () => {
    for (const mapId of HOT_POTATO_CONCRETE_MAPS) {
      const arena = buildHotPotatoArena(`seed-${mapId}`, mapId);
      assert.equal(arena.mapId, mapId);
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
            if (arena.tiles[y][x] === TileType.WALL) interiorPillars += 1;
          }
        }
      }
      assert.ok(interiorPillars >= 12, `expected obstacle walls in ${mapId}, got ${interiorPillars}`);
      if (mapId === 'classic') {
        assert.equal(interiorPillars, 48);
      }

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
        assert.ok(visited.has(`${sp.x},${sp.y}`), `${mapId}: spawn (${sp.x},${sp.y}) must be reachable`);
      }
    }

    const picked = new Set(['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].map((s) => resolveHotPotatoMapId('auto', s)));
    assert.ok(picked.size >= 2, 'auto map selector should vary arenas across seeds');
  });

  it('normalizes configurable fuse, blast range, and map options while enforcing 1 life per bomber', () => {
    assert.equal(HOT_POTATO_STARTING_LIVES, 1);
    assert.equal(DEFAULT_HOT_POTATO_CONFIG.lives, 1);

    const fallback = normalizeHotPotatoConfig({
      lives: Number.NaN,
      fuseSec: -10,
      blastRange: 99,
      mapId: 'invalid' as unknown as 'classic',
    });
    assert.equal(fallback.lives, 1);
    assert.equal(fallback.fuseSec, 5);
    assert.equal(fallback.blastRange, 5);
    assert.equal(fallback.mapId, DEFAULT_HOT_POTATO_CONFIG.mapId);

    const custom = normalizeHotPotatoConfig({ lives: 3, fuseSec: 18, blastRange: 4, mapId: 'fortress' });
    assert.deepEqual(custom, { lives: 1, fuseSec: 18, blastRange: 4, mapId: 'fortress' });
  });

  it('keeps the configured 22s default fuse constant across every round instead of getting harder', () => {
    assert.equal(DEFAULT_HOT_POTATO_CONFIG.fuseSec, 22);
    const f1 = getHotPotatoRoundFuseMs(1, DEFAULT_HOT_POTATO_CONFIG.fuseSec);
    const f2 = getHotPotatoRoundFuseMs(2, DEFAULT_HOT_POTATO_CONFIG.fuseSec);
    const f3 = getHotPotatoRoundFuseMs(3, DEFAULT_HOT_POTATO_CONFIG.fuseSec);
    const f9 = getHotPotatoRoundFuseMs(9, DEFAULT_HOT_POTATO_CONFIG.fuseSec);
    assert.equal(f1, 22000);
    assert.equal(f1, f2);
    assert.equal(f2, f3);
    assert.equal(f3, f9);

    assert.equal(getHotPotatoRoundFuseMs(4, 16), 16000);
  });

  it('matches normal arcade Bomberman speed with slight carrier tension boost', () => {
    assert.ok(HOT_POTATO_BASE_SPEED >= 2.85);
    assert.ok(HOT_POTATO_CARRIER_SPEED > HOT_POTATO_BASE_SPEED);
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

  it('keeps fuse ticking across transfers, strips carrier dash, restores runner dash, and rejects invalid handoffs', () => {
    const state = createInitialHotPotatoState('p1', 1, { fuseSec: 18, blastRange: 3, mapId: 'classic' });
    state.bombId = 'hp-bomb-1';
    state.fuseMs = 950; // Nearly exploding!

    const p1 = makePlayer({ id: 'p1', carryingBombId: 'hp-bomb-1', score: 0, dashEnergy: 0 });
    const p2 = makePlayer({ id: 'p2', carryingBombId: null, score: 0, x: 5 * TILE_SIZE, y: 4 * TILE_SIZE, dashEnergy: 80 });
    p2.isDashing = true;
    p2.dashTimerMs = 120;
    const p3 = makePlayer({ id: 'p3', carryingBombId: 'stale-ghost-bomb' });
    const dead = makePlayer({ id: 'p4', isDead: true });

    // Reject self-transfer and dead-target transfer safely
    assert.equal(applyHotPotatoTransfer({ state, previousOwner: p1, newOwner: p1, allPlayers: [p1, p2, p3, dead] }), false);
    assert.equal(applyHotPotatoTransfer({ state, previousOwner: p1, newOwner: dead, allPlayers: [p1, p2, p3, dead] }), false);
    assert.equal(state.fuseMs, 950);
    assert.equal(state.totalPasses, 0);

    // Valid transfer keeps fuse ticking continuously, strips new carrier's dash, and restores previous owner's dash
    const ok = applyHotPotatoTransfer({
      state,
      previousOwner: p1,
      newOwner: p2,
      allPlayers: [p1, p2, p3, dead],
    });
    assert.equal(ok, true);
    assert.equal(state.ownerId, 'p2');
    assert.equal(state.lastThrowerId, 'p1');
    assert.equal(state.bombStatus, 'carried');
    assert.equal(state.fuseMs, 950);
    assert.equal(state.fuseTotalMs, 18000);
    assert.equal(state.totalPasses, 1);
    assert.equal(p1.hotPotatoPasses, 1);
    assert.equal(p1.score, 100);
    assert.equal(p1.carryingBombId, null);
    assert.equal(p1.dashEnergy, p1.maxDashEnergy);
    assert.equal(p2.isDashing, false);
    assert.equal(p2.dashTimerMs, 0);
    assert.equal(p2.dashEnergy, 0);
    assert.equal(p3.carryingBombId, null);
    assert.equal(p2.carryingBombId, 'hp-bomb-1');

    // Bomb sanitizer wipes all stale flight/bounce/conveyor residue
    const dirtyBomb = {
      id: 'hp-bomb-1',
      owner: 'player',
      ownerPlayerId: 'p1',
      ownerTeam: 'none',
      variant: 'classic',
      floorLevel: 0,
      gx: 1,
      gy: 1,
      px: 10,
      py: 10,
      range: 3,
      timerMs: 950,
      fuseTotalMs: 18000,
      state: 'THROWN',
      vx: 9,
      vy: -4,
      passThroughOwners: ['p1'],
      startPx: 40,
      startPy: 40,
      targetGx: 8,
      targetGy: 8,
      throwDir: 'right',
      arcProgress: 0.72,
      arcDurationMs: 280,
      maxArcHeight: 42,
      bounceTimerMs: 140,
      bounceDurationMs: 280,
      conveyorCarryDir: 'left',
      isHotPotato: true,
    } as BombEntity;
    resetHotPotatoBombForCarriedState(dirtyBomb, p2, state.fuseMs, state.fuseTotalMs);
    assert.equal(dirtyBomb.state, 'CARRIED');
    assert.equal(dirtyBomb.ownerPlayerId, 'p2');
    assert.equal(dirtyBomb.timerMs, 950);
    assert.equal(dirtyBomb.arcProgress, undefined);
    assert.equal(dirtyBomb.targetGx, undefined);
    assert.equal(dirtyBomb.throwDir, undefined);
    assert.equal(dirtyBomb.bounceTimerMs, 0);
    assert.equal(dirtyBomb.conveyorCarryDir, null);
    assert.equal(dirtyBomb.px, p2.x + p2.width / 2);
    assert.equal(dirtyBomb.py, p2.y + p2.height / 2);
  });

  it('bot carrier throws directly or by configured blast cross, and rival dodges incoming infinite throws', () => {
    const tiles = Array.from({ length: 9 }, (_, y) =>
      Array.from({ length: 11 }, (_, x) =>
        x === 0 || y === 0 || x === 10 || y === 8 ? TileType.WALL : TileType.EMPTY
      )
    );

    const carrierState = createInitialHotPotatoState('b1', 1, { blastRange: 2 });
    carrierState.throwLockoutMs = 0;
    carrierState.fuseMs = 1500;
    const b1 = makePlayer({ id: 'b1', x: 2 * TILE_SIZE, y: 4 * TILE_SIZE, dashEnergy: 100 });
    const p2 = makePlayer({ id: 'p2', x: 5 * TILE_SIZE, y: 4 * TILE_SIZE, dashEnergy: 100 });
    const throwDecision = decideHotPotatoBotAction({
      bot: b1,
      players: [b1, p2],
      tiles,
      state: carrierState,
    });
    assert.equal(throwDecision.wantThrow, true);
    assert.equal(throwDecision.throwDir, 'right');
    assert.equal(throwDecision.wantDash, false);

    // Rival dodges laterally with dash from any incoming shot even while carrier still holds the potato
    const flyingState = createInitialHotPotatoState('b1', 1, { blastRange: 2 });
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
    assert.equal(dodgeDecision.wantDash, true);

    // Carrying bot throws when landing tile's + blast range catches a rival around a pillar corner
    const cornerTiles = buildHotPotatoArena('corner-test', 'classic').tiles;
    const cornerState = createInitialHotPotatoState('b1', 1, { blastRange: 2 });
    cornerState.throwLockoutMs = 0;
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
