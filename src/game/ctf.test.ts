import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CTF_CLASSES,
  CTF_CLASS_ORDER,
  CTF_CONCRETE_LAYOUT_IDS,
  CTF_FLAG_AUTO_RETURN_MS,
  CTF_MAP_HEIGHT,
  CTF_MAP_LAYOUTS,
  CTF_MAP_WIDTH,
  applyCtfClassLoadout,
  createInitialCtfState,
  dropPlayerCarriedFlag,
  generateCtfMap,
  getCtfBaseLayout,
  getPlayerCarriedFlagTeam,
  pickSquadBotCtfClasses,
  resolveCtfBotDirective,
  resolveCtfMapLayout,
  resolveCtfWinner,
  stepCtfMatchState,
} from './ctf';
import { getGameModeDef, getPlayerRosterBlueprint, resolveMatchSessionPolicy } from './modes';
import { TileType } from './types';

function makePlayer(overrides: Partial<{
  id: string;
  name: string;
  team: 'alpha' | 'beta';
  ctfClassId: 'runner' | 'artillery' | 'sapper' | 'sentinel' | 'tactician';
  gx: number;
  gy: number;
  isDead: boolean;
  isDowned: boolean;
}>) {
  const tileSize = 48;
  const gx = overrides.gx ?? 2;
  const gy = overrides.gy ?? 7;
  return {
    id: overrides.id ?? 'p1',
    name: overrides.name ?? 'Bomber',
    team: overrides.team ?? 'alpha',
    ctfClassId: overrides.ctfClassId ?? 'tactician',
    x: gx * tileSize + 8,
    y: gy * tileSize + 8,
    width: 32,
    height: 32,
    isDead: overrides.isDead ?? false,
    isDowned: overrides.isDowned ?? false,
  };
}

test('generateCtfMap creates an elongated 29x15 strictly symmetric arena with zero pickups or traps', () => {
  const map = generateCtfMap({ seed: 'ctf-test-seed', wallTheme: 'ice' });
  assert.equal(map.width, CTF_MAP_WIDTH);
  assert.equal(map.height, CTF_MAP_HEIGHT);
  assert.ok(map.width > map.height, 'CTF map should be horizontally elongated');
  assert.equal(map.enemySpawns.length, 0);
  assert.equal(map.itemSpawns.length, 0);
  assert.equal(map.trampolines.length, 0);
  assert.equal(map.rails.length, 0);
  assert.equal(map.spawnPoints.length, 8);

  for (let y = 0; y < map.height; y++) {
    for (let x = 0; x < map.width; x++) {
      assert.equal(
        map.tiles[y][x],
        map.tiles[y][map.width - 1 - x],
        `Horizontal mirror mismatch at (${x},${y})`
      );
      assert.equal(
        map.tiles[y][x],
        map.tiles[map.height - 1 - y][x],
        `Vertical mirror mismatch at (${x},${y})`
      );
    }
  }

  const bases = getCtfBaseLayout(map.width, map.height);
  for (const pt of [...bases.alphaSpawns, ...bases.betaSpawns, bases.alphaBase, bases.betaBase]) {
    assert.equal(map.tiles[pt.y][pt.x], TileType.EMPTY);
  }

  // Verify BFS reachability between Alpha base and Beta base (ignoring destructible blocks)
  const visited = new Set<string>();
  const queue = [bases.alphaBase];
  visited.add(`${bases.alphaBase.x},${bases.alphaBase.y}`);
  let reachedBeta = false;
  while (queue.length > 0) {
    const cur = queue.shift()!;
    if (cur.x === bases.betaBase.x && cur.y === bases.betaBase.y) {
      reachedBeta = true;
      break;
    }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      const key = `${nx},${ny}`;
      if (nx < 0 || ny < 0 || nx >= map.width || ny >= map.height) continue;
      if (visited.has(key) || map.tiles[ny][nx] === TileType.WALL) continue;
      visited.add(key);
      queue.push({ x: nx, y: ny });
    }
  }
  assert.equal(reachedBeta, true);
});

test('generateCtfMap generates 5 distinct strictly symmetric tactical layouts plus deterministic auto rotation', () => {
  const layoutIdsSeen = new Set<string>();
  const wallFingerprints = new Set<string>();

  for (const layoutId of CTF_CONCRETE_LAYOUT_IDS) {
    const map = generateCtfMap({ seed: 'varied-ctf-seed', wallTheme: 'moss', layoutId });
    const def = CTF_MAP_LAYOUTS[layoutId];
    assert.equal(map.ctfLayout.id, layoutId);
    assert.equal(map.width, def.width);
    assert.equal(map.height, def.height);
    assert.ok(map.width > map.height, `${layoutId} must be horizontally elongated`);
    assert.equal(map.enemySpawns.length, 0);
    assert.equal(map.itemSpawns.length, 0);
    assert.equal(map.trampolines.length, 0);
    assert.equal(map.rails.length, 0);

    for (let y = 0; y < map.height; y++) {
      for (let x = 0; x < map.width; x++) {
        assert.equal(map.tiles[y][x], map.tiles[y][map.width - 1 - x], `${layoutId} H-symmetry at (${x},${y})`);
        assert.equal(map.tiles[y][x], map.tiles[map.height - 1 - y][x], `${layoutId} V-symmetry at (${x},${y})`);
      }
    }

    for (const pt of [...map.ctfBases.alphaSpawns, ...map.ctfBases.betaSpawns, map.ctfBases.alphaBase, map.ctfBases.betaBase]) {
      assert.equal(map.tiles[pt.y][pt.x], TileType.EMPTY, `${layoutId} spawn/base (${pt.x},${pt.y}) must be open`);
    }

    // Verify BFS reachability between Alpha and Beta flag pedestals
    const visited = new Set<string>([`${map.ctfBases.alphaBase.x},${map.ctfBases.alphaBase.y}`]);
    const queue = [map.ctfBases.alphaBase];
    let connected = false;
    while (queue.length > 0) {
      const cur = queue.shift()!;
      if (cur.x === map.ctfBases.betaBase.x && cur.y === map.ctfBases.betaBase.y) {
        connected = true;
        break;
      }
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = cur.x + dx;
        const ny = cur.y + dy;
        const key = `${nx},${ny}`;
        if (nx < 0 || ny < 0 || nx >= map.width || ny >= map.height) continue;
        if (visited.has(key) || map.tiles[ny][nx] === TileType.WALL) continue;
        visited.add(key);
        queue.push({ x: nx, y: ny });
      }
    }
    assert.equal(connected, true, `${layoutId} must keep bases reachable`);

    const fp = `${map.width}x${map.height}:${map.tiles.map((r) => r.map((t) => (t === TileType.WALL ? '#' : '.')).join('')).join('/')}`;
    wallFingerprints.add(fp);
  }

  assert.equal(wallFingerprints.size, CTF_CONCRETE_LAYOUT_IDS.length, 'Every CTF map layout must have a distinct tactical wall geometry');

  for (let i = 0; i < 20; i++) {
    layoutIdsSeen.add(resolveCtfMapLayout('auto', `auto-seed-${i}`).id);
  }
  assert.ok(layoutIdsSeen.size >= 3, 'Auto CTF layout selection should rotate across multiple strategic maps');
});

test('CTF_CLASSES exposes 5 balanced 1-heart classes with explicit pros, cons, and squad distribution', () => {
  assert.equal(CTF_CLASS_ORDER.length, 5);
  for (const id of CTF_CLASS_ORDER) {
    const def = CTF_CLASSES[id];
    assert.ok(def.pros.length > 0);
    assert.ok(def.cons.length > 0);
    assert.ok(def.speed > 0);
    assert.ok(def.maxBombs >= 1);
    assert.ok(def.bombRange >= 2);
    assert.equal(def.maxHealth, 1);
    assert.equal(def.startsWithShield, false);
  }

  const squad = pickSquadBotCtfClasses('runner');
  assert.equal(squad.alphaBotClasses.length, 3);
  assert.equal(squad.betaBotClasses.length, 4);
  assert.ok(!squad.alphaBotClasses.includes('runner'));

  const dummyPlayer = {
    speed: 1,
    maxBombs: 1,
    bombRange: 1,
    health: 3,
    maxHealth: 3,
    hasShield: true,
    visionLevel: 0,
    capabilities: [] as ('KICK' | 'GRAB' | 'THROW')[],
    ctfClassId: undefined as 'sentinel' | undefined,
    activeBombVariant: 'remote' as 'classic' | 'pierce' | 'cryo' | 'cluster' | 'remote',
  };
  applyCtfClassLoadout(dummyPlayer, 'sentinel');
  assert.equal(dummyPlayer.ctfClassId, 'sentinel');
  assert.equal(dummyPlayer.hasShield, false);
  assert.equal(dummyPlayer.maxHealth, 1);
  assert.equal(dummyPlayer.health, 1);
  assert.equal(dummyPlayer.maxBombs, 2);
  assert.equal(dummyPlayer.bombRange, 3);
  assert.equal(dummyPlayer.activeBombVariant, 'classic');
  assert.deepEqual(dummyPlayer.capabilities, ['KICK', 'GRAB', 'THROW']);
});

test('stepCtfMatchState handles steal, immediate base deposit, carrier death drop, touch return, and auto return', () => {
  const bases = getCtfBaseLayout();
  const state = createInitialCtfState(bases, 2);

  const p1 = makePlayer({ id: 'p1', team: 'alpha', gx: bases.betaBase.x, gy: bases.betaBase.y });
  const p5 = makePlayer({ id: 'p5', team: 'beta', gx: 10, gy: 7 });

  // p1 steals beta flag
  let tick = stepCtfMatchState(state, [p1, p5], 16);
  assert.equal(state.flags.beta.status, 'carried');
  assert.equal(getPlayerCarriedFlagTeam(state, 'p1'), 'beta');
  assert.equal(tick.events[0]?.kind, 'pickup');

  // Even while alpha flag is carried by p5, p1 reaching alpha base scores cleanly without stalemate
  p5.x = bases.alphaBase.x * 48 + 8;
  p5.y = bases.alphaBase.y * 48 + 8;
  tick = stepCtfMatchState(state, [p1, p5], 16);
  assert.equal(state.flags.alpha.status, 'carried');

  // Touching the outer edge of own base pad also deposits the carried enemy flag
  p1.x = bases.alphaBase.x * 48 + 8 + 20;
  p1.y = bases.alphaBase.y * 48 + 8;
  tick = stepCtfMatchState(state, [p1, p5], 16);
  assert.equal(state.captures.alpha, 1);
  assert.equal(state.flags.beta.status, 'at_base');
  assert.equal(tick.winnerTeam, null);

  // p5 drops alpha flag -> alpha teammate touches it -> alpha flag returns
  p5.x = 12 * 48 + 8;
  p5.y = 7 * 48 + 8;
  const dropped = dropPlayerCarriedFlag(state, p5);
  assert.equal(dropped?.status, 'dropped');
  assert.equal(state.flags.alpha.gx, 12);

  const p2 = makePlayer({ id: 'p2', team: 'alpha', gx: 12, gy: 7 });
  tick = stepCtfMatchState(state, [p2, p1, p5], 16);
  assert.equal(state.flags.alpha.status, 'at_base');
  assert.equal(tick.events[0]?.kind, 'return');

  // Second capture reaches targetCaptures=2 and wins for alpha
  p1.x = bases.betaBase.x * 48 + 8;
  p1.y = bases.betaBase.y * 48 + 8;
  stepCtfMatchState(state, [p1, p2, p5], 16);
  p1.x = bases.alphaBase.x * 48 + 8;
  p1.y = bases.alphaBase.y * 48 + 8;
  tick = stepCtfMatchState(state, [p1, p2, p5], 16);
  assert.equal(state.captures.alpha, 2);
  assert.equal(tick.winnerTeam, 'alpha');

  // Auto-return timer restores dropped flag after 15 seconds
  const autoState = createInitialCtfState(bases, 3);
  autoState.flags.beta.status = 'dropped';
  autoState.flags.beta.gx = 14;
  autoState.flags.beta.gy = 7;
  autoState.flags.beta.droppedTimerMs = CTF_FLAG_AUTO_RETURN_MS;
  const autoTick = stepCtfMatchState(autoState, [], CTF_FLAG_AUTO_RETURN_MS + 10);
  assert.equal(autoState.flags.beta.status, 'at_base');
  assert.equal(autoTick.events[0]?.kind, 'auto_return');
});

test('resolveCtfBotDirective assigns carrier, intercept, recovery, escort, defender, and attacker roles', () => {
  const bases = getCtfBaseLayout();
  const state = createInitialCtfState(bases, 3);

  const p1 = makePlayer({ id: 'p1', team: 'alpha', ctfClassId: 'runner', gx: 4, gy: 7 });
  const p2 = makePlayer({ id: 'p2', team: 'alpha', ctfClassId: 'sentinel', gx: 3, gy: 7 });
  const p3 = makePlayer({ id: 'p3', team: 'alpha', ctfClassId: 'artillery', gx: 15, gy: 7 });
  const p4 = makePlayer({ id: 'p4', team: 'alpha', ctfClassId: 'sapper', gx: 18, gy: 3 });
  const p5 = makePlayer({ id: 'p5', team: 'beta', ctfClassId: 'runner', gx: 20, gy: 7 });
  const all = [p1, p2, p3, p4, p5];

  // Baseline: sentinel guards base, attackers push enemy flag
  const defDir = resolveCtfBotDirective({ bot: p2, allPlayers: all, ctfState: state });
  assert.equal(defDir?.role, 'defend');
  const atkDir = resolveCtfBotDirective({ bot: p4, allPlayers: all, ctfState: state });
  assert.equal(atkDir?.role, 'attack');

  // Ally p1 carries enemy flag -> p1 sprints home, closest ally escorts
  state.flags.beta.status = 'carried';
  state.flags.beta.carrierPlayerId = 'p1';
  state.flags.beta.gx = 4;
  state.flags.beta.gy = 7;
  const carrierDir = resolveCtfBotDirective({ bot: p1, allPlayers: all, ctfState: state });
  assert.equal(carrierDir?.role, 'carrier');
  assert.deepEqual(carrierDir?.targetTile, bases.alphaBase);

  const escortDir = resolveCtfBotDirective({ bot: p2, allPlayers: all, ctfState: state });
  assert.equal(escortDir?.role, 'escort');

  // Own flag stolen by enemy -> closest teammates intercept
  state.flags.alpha.status = 'carried';
  state.flags.alpha.carrierPlayerId = 'p5';
  state.flags.alpha.gx = 20;
  state.flags.alpha.gy = 7;
  const interceptDir = resolveCtfBotDirective({ bot: p3, allPlayers: all, ctfState: state });
  assert.equal(interceptDir?.role, 'intercept_carrier');

  // Own flag dropped -> closest teammate recovers
  state.flags.alpha.status = 'dropped';
  state.flags.alpha.carrierPlayerId = null;
  state.flags.alpha.gx = 17;
  state.flags.alpha.gy = 7;
  const returnDir = resolveCtfBotDirective({ bot: p3, allPlayers: all, ctfState: state });
  assert.equal(returnDir?.role, 'return_own_flag');
});

test('resolveCtfBotDirective coordinates vanguard escort, pursuer peel, defender screen, and multi-lane attack flanks', () => {
  const bases = getCtfBaseLayout();
  const state = createInitialCtfState(bases, 3);

  const p1 = makePlayer({ id: 'p1', team: 'alpha', ctfClassId: 'runner', gx: 10, gy: 7 });
  const p2 = makePlayer({ id: 'p2', team: 'alpha', ctfClassId: 'sentinel', gx: 3, gy: 7 });
  const p3 = makePlayer({ id: 'p3', team: 'alpha', ctfClassId: 'artillery', gx: 11, gy: 7 });
  const p4 = makePlayer({ id: 'p4', team: 'alpha', ctfClassId: 'sapper', gx: 13, gy: 7 });
  const pursuer = makePlayer({ id: 'p6', team: 'beta', ctfClassId: 'runner', gx: 14, gy: 7 });

  // Multi-lane attack spread when pushing distant enemy base
  const atkA = resolveCtfBotDirective({ bot: p3, allPlayers: [p1, p2, p3, p4, pursuer], ctfState: state });
  const atkB = resolveCtfBotDirective({ bot: p4, allPlayers: [p1, p2, p3, p4, pursuer], ctfState: state });
  assert.equal(atkA?.role, 'attack');
  assert.equal(atkB?.role, 'attack');
  assert.notEqual(atkA?.targetTile.y, atkB?.targetTile.y, 'Attackers should spread across distinct vertical lanes');

  // Carrier heading home with pursuer behind -> vanguard clears ahead, wingman intercepts pursuer, sentinel screens
  state.flags.beta.status = 'carried';
  state.flags.beta.carrierPlayerId = 'p1';
  state.flags.beta.gx = 10;
  state.flags.beta.gy = 7;

  const vanguardDir = resolveCtfBotDirective({ bot: p3, allPlayers: [p1, p2, p3, p4, pursuer], ctfState: state });
  assert.equal(vanguardDir?.role, 'escort');
  assert.equal(vanguardDir?.targetTile.x, 8);

  const wingmanDir = resolveCtfBotDirective({ bot: p4, allPlayers: [p1, p2, p3, p4, pursuer], ctfState: state });
  assert.equal(wingmanDir?.role, 'escort');
  assert.deepEqual(wingmanDir?.targetTile, { x: 14, y: 7 });

  const screenDir = resolveCtfBotDirective({ bot: p2, allPlayers: [p1, p2, p3, p4, pursuer], ctfState: state });
  assert.equal(screenDir?.role, 'defend');
  assert.equal(screenDir?.targetTile.x, bases.alphaBase.x + 4);
});

test('modes contract for ctf4v4 configures 4v4 infinite-respawn policy and 8-slot blueprint', () => {
  const def = getGameModeDef('ctf4v4');
  assert.equal(def.maxPlayers, 8);
  assert.equal(def.hasTeams, true);
  assert.equal(def.friendlyFire, false);
  assert.equal(def.sharedPowerups, false);

  const policy = resolveMatchSessionPolicy({ gameMode: 'ctf4v4', isCustomMap: false, isEditorTest: false });
  assert.equal(policy.sessionKind, 'ctf');
  assert.equal(policy.endsOnElimination, false);
  assert.equal(policy.endsOnObjectiveClear, false);

  const roster = getPlayerRosterBlueprint({
    mode: 'ctf4v4',
    p1CharacterId: 'classic',
    localP2Enabled: false,
    localP2CharacterId: 'ignis',
    otherCharacters: ['ignis', 'volt', 'titan'],
    characterName: (id) => id,
  });
  assert.equal(roster.length, 8);
  assert.equal(roster.filter((s) => s.team === 'alpha').length, 4);
  assert.equal(roster.filter((s) => s.team === 'beta').length, 4);
  assert.equal(roster[0].controlSlot, 'local1');

  const outcome = resolveCtfWinner(createInitialCtfState(getCtfBaseLayout(), 3), [
    { team: 'alpha', kills: 5, score: 500 },
    { team: 'beta', kills: 2, score: 200 },
  ], true);
  assert.equal(outcome.winner, 'alpha');
  assert.equal(outcome.victory, true);
});
