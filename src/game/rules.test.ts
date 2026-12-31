import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ENEMY_BASE_STATS,
  buildCollapseRingTiles,
  canBossOccupyRect,
  canBossWalkDirect,
  canOccupyRect,
  chooseEnemyDirection,
  computeExplosionCells,
  doesRectOverlapTile,
  findBossPathNextStep,
  findMountJumpLandingTile,
  findReachableBossStalkTile,
  findTrampolineLandingTile,
  findGeyserBombRandomLandingTile,
  getBossPhase,
  getEnemyBiomeProfile,
  getPlayerSpawnSafetyZoneBlockedTiles,
  findSafeEntitySpawnTile,
  findBotBreachBlockTarget,
  findBotPathDirection,
  findBotSmartExpansionBlock,
  findNearestReachableBlockTarget,
  scoreBotBlockBlastValue,
  isBossOverWall,
  moveBossSmoothly,
  movePlayerWithCornerAssist,
  shouldBotRetreat,
  getBotReachableDistanceMap,
  findBotSearchTile,
  findBotSupportTile,
  findBestRescueApproachTile,
  getBotPersonalityForPlayerIndex,
  getBotRescueScoreBonus,
  getBotTargetPriority,
  shouldBotCommitToRescue,
  shouldBotHoldForRescue,
  BOT_REVIVE_HOLD_DISTANCE,
  isSafeEntitySpawnTile,
  isOutsidePlayerSpawnSafetyZones,
  initMapCollapse,
  isBossStage,
  isMiniBossStage,
  pickEnemyBehavior,
  resolvePlayablePlayerSpawns,
} from './rules';
import { WORLD_BIOMES, activateCapability, getWorldBiomeForLevel } from './powerups';
import { BotPersonalityId, BombEntity, EnemyEntity, TILE_SIZE, TileType } from './types';

function getOverlapAreaForTest(x: number, y: number, width: number, height: number, rect: { x: number; y: number; width: number; height: number }): number {
  return Math.max(0, Math.min(x + width, rect.x + rect.width) - Math.max(x, rect.x)) *
    Math.max(0, Math.min(y + height, rect.y + rect.height) - Math.max(y, rect.y));
}

function makeOpenGrid(size = 9): TileType[][] {
  return Array.from({ length: size }, (_, y) =>
    Array.from({ length: size }, (__, x) =>
      x === 0 || y === 0 || x === size - 1 || y === size - 1 ? TileType.WALL : TileType.EMPTY
    )
  );
}

test('classic explosion stops at first destructible block and solid walls', () => {
  const grid = makeOpenGrid(9);
  grid[4][5] = TileType.BLOCK;
  grid[4][6] = TileType.BLOCK;
  grid[3][4] = TileType.WALL;

  const cells = computeExplosionCells(grid, 4, 4, 3);
  const coords = new Set(cells.map((c) => `${c.gx},${c.gy}`));

  assert.equal(coords.has('4,4'), true);
  assert.equal(coords.has('5,4'), true); // hits first block
  assert.equal(coords.has('6,4'), false); // stopped after first block
  assert.equal(coords.has('4,3'), false); // blocked by wall
  assert.equal(coords.has('4,5'), true);
  assert.equal(coords.has('4,6'), true);
  assert.equal(coords.has('4,7'), true);
});

test('findMountJumpLandingTile leaps over bombs and soft blocks while stopping before solid walls', () => {
  const grid = makeOpenGrid(11);
  grid[3][4] = TileType.BLOCK;
  const bombAtTile3: BombEntity = {
    id: 'b_jump',
    owner: 'player',
    gx: 3,
    gy: 3,
    px: 3 * 48 + 24,
    py: 3 * 48 + 24,
    range: 2,
    timerMs: 2000,
    fuseTotalMs: 2400,
    state: 'IDLE',
    vx: 0,
    vy: 0,
    passThroughOwners: [],
  };

  // Starting at (2,3) facing right: step 1 has bomb (3,3), step 2 has block (4,3), step 3 is open (5,3)!
  const leapOverBoth = findMountJumpLandingTile(grid, [bombAtTile3], 2, 3, 1, 0, 3);
  assert.deepEqual(leapOverBoth, { x: 5, y: 3 });

  // Starting at (2,3) facing right with open (4,3) prefers crisp 2-tile tactical jump
  grid[3][4] = TileType.EMPTY;
  const standardLeap = findMountJumpLandingTile(grid, [bombAtTile3], 2, 3, 1, 0, 3);
  assert.deepEqual(standardLeap, { x: 4, y: 3 });

  // Wall immediately ahead blocks jump across solid wall
  grid[3][3] = TileType.WALL;
  const wallBlocked = findMountJumpLandingTile(grid, [], 2, 3, 1, 0, 3);
  assert.deepEqual(wallBlocked, { x: 2, y: 3 });

  // Trampoline landing finds perpendicular open tile instead of trapping on wall
  const trampolineFallback = findTrampolineLandingTile(grid, [], 2, 3, 1, 0, 3);
  assert.notDeepEqual(trampolineFallback, { x: 2, y: 3 });
  assert.equal(grid[trampolineFallback.y][trampolineFallback.x], TileType.EMPTY);
});

test('capability progression requires GRAB before THROW and prevents duplicates', () => {
  const r1 = activateCapability([], 'THROW');
  assert.equal(r1.added, false);

  const r2 = activateCapability([], 'GRAB');
  assert.equal(r2.added, true);
  assert.deepEqual(r2.next, ['GRAB']);

  const r3 = activateCapability(r2.next, 'THROW');
  assert.equal(r3.added, true);
  assert.deepEqual(r3.next, ['GRAB', 'THROW']);

  const r4 = activateCapability(r3.next, 'GRAB');
  assert.equal(r4.added, false);
});

test('map collapse preserves central 5x5 safe zone and respects boss grace period', () => {
  const normalCollapse = initMapCollapse(false);
  const bossCollapse = initMapCollapse(true);
  assert.equal(normalCollapse.timeToCollapseMs, 105000);
  assert.equal(bossCollapse.timeToCollapseMs, 135000);

  const grid = makeOpenGrid(15);
  const centerX = 7;
  const centerY = 7;

  for (let ring = 1; ring <= 6; ring++) {
    const tiles = buildCollapseRingTiles(grid, ring);
    for (const t of tiles) {
      const inSafeCenter = Math.abs(t.x - centerX) <= 2 && Math.abs(t.y - centerY) <= 2;
      assert.equal(inSafeCenter, false, `Ring ${ring} invaded central 5x5 safe zone at (${t.x},${t.y})`);
    }
  }
});

test('stages guarantee BOSS every 4th level and distinct enemy AI behaviors', () => {
  assert.equal(isBossStage(1), false);
  assert.equal(isBossStage(4), true);
  assert.equal(isBossStage(8), true);

  assert.equal(isMiniBossStage(1), false);
  assert.equal(isMiniBossStage(3), true);
  assert.equal(isMiniBossStage(4), false);
  assert.equal(isMiniBossStage(7), true);

  assert.equal(getBossPhase(100, 100), 1);
  assert.equal(getBossPhase(60, 100), 2);
  assert.equal(getBossPhase(30, 100), 3);

  assert.equal(pickEnemyBehavior(3, 0.1), 'aggressive');
  assert.equal(pickEnemyBehavior(1, 0.2), 'chaser');
  assert.equal(pickEnemyBehavior(1, 0.6), 'patroller');
  assert.equal(pickEnemyBehavior(1, 0.9), 'evasive');

  const grid = makeOpenGrid(9);
  const evasive: EnemyEntity = {
    id: 'e1',
    type: 'ARANA',
    behavior: 'evasive',
    name: 'Araña',
    x: 4 * 48,
    y: 4 * 48,
    width: 34,
    height: 34,
    dir: 'right',
    speed: 1,
    hp: 1,
    maxHp: 1,
    canFly: false,
    turnCommitMs: 0,
    hitFlashMs: 0,
    stunTimerMs: 0,
    koTimerMs: 0,
    dying: false,
    recentTiles: [],
    walkCycle: 0,
  };
  const dir = chooseEnemyDirection(evasive, grid, [], { x: 6, y: 4 }, () => 0);
  assert.notEqual(dir, 'right');

  // Unseen player (targetTile = null): blind patrol still selects a valid non-wall corridor direction
  const blindDir = chooseEnemyDirection(
    { ...evasive, behavior: 'chaser', dir: 'up' },
    grid,
    [],
    null,
    () => 0.25
  );
  assert.ok(['up', 'down', 'left', 'right'].includes(blindDir));
});

test('findGeyserBombRandomLandingTile launches bomb strictly onto open grass/dirt floor free of obstacles', () => {
  const grid = makeOpenGrid(9);
  // Fill some tiles with destructible blocks and solid walls
  grid[2][2] = TileType.BLOCK;
  grid[2][3] = TileType.BLOCK;
  grid[3][2] = TileType.WALL;
  grid[4][4] = TileType.BLOCK;
  grid[5][5] = TileType.WALL;

  const geyserOrigin = { gx: 1, gy: 1 };
  const otherGeyser = { gx: 3, gy: 3 };
  const existingBomb: BombEntity = {
    id: 'b_existing',
    owner: 'player',
    gx: 4,
    gy: 1,
    px: 4 * 48 + 24,
    py: 1 * 48 + 24,
    range: 2,
    timerMs: 2000,
    fuseTotalMs: 2400,
    state: 'IDLE',
    vx: 0,
    vy: 0,
    passThroughOwners: [],
  };

  for (let seed = 0; seed < 60; seed++) {
    const pseudoRng = () => ((seed * 9301 + 49297) % 233280) / 233280;
    const landing = findGeyserBombRandomLandingTile(
      grid,
      [existingBomb],
      [geyserOrigin, otherGeyser],
      [],
      geyserOrigin.gx,
      geyserOrigin.gy,
      pseudoRng
    );

    assert.ok(landing !== null, 'Landing tile must be found in open arena');
    assert.equal(grid[landing.y][landing.x], TileType.EMPTY, 'Landing tile must be empty grass/dirt floor');
    assert.notEqual(grid[landing.y][landing.x], TileType.BLOCK, 'Landing tile must NOT be a destructible block');
    assert.notEqual(grid[landing.y][landing.x], TileType.WALL, 'Landing tile must NOT be a wall');
    assert.ok(landing.x !== otherGeyser.gx || landing.y !== otherGeyser.gy, 'Must not land on another geyser');
    assert.ok(landing.x !== geyserOrigin.gx || landing.y !== geyserOrigin.gy, 'Must not land on origin geyser');
    assert.ok(landing.x !== existingBomb.gx || landing.y !== existingBomb.gy, 'Must not land on existing bomb');
  }
});


test('findGeyserBombRandomLandingTile launches bomb strictly onto open grass/dirt floor free of obstacles', () => {
  const grid = makeOpenGrid(9);
  // Fill some tiles with destructible blocks and solid walls
  grid[2][2] = TileType.BLOCK;
  grid[2][3] = TileType.BLOCK;
  grid[3][2] = TileType.WALL;
  grid[4][4] = TileType.BLOCK;
  grid[5][5] = TileType.WALL;

  const geyserOrigin = { gx: 1, gy: 1 };
  const otherGeyser = { gx: 3, gy: 3 };
  const existingBomb: BombEntity = {
    id: 'b_existing',
    owner: 'player',
    gx: 4,
    gy: 1,
    px: 4 * 48 + 24,
    py: 1 * 48 + 24,
    range: 2,
    timerMs: 2000,
    fuseTotalMs: 2400,
    state: 'IDLE',
    vx: 0,
    vy: 0,
    passThroughOwners: [],
  };

  for (let seed = 0; seed < 60; seed++) {
    const pseudoRng = () => ((seed * 9301 + 49297) % 233280) / 233280;
    const landing = findGeyserBombRandomLandingTile(
      grid,
      [existingBomb],
      [geyserOrigin, otherGeyser],
      [],
      geyserOrigin.gx,
      geyserOrigin.gy,
      pseudoRng
    );

    assert.ok(landing !== null, 'Landing tile must be found in open arena');
    assert.equal(grid[landing.y][landing.x], TileType.EMPTY, 'Landing tile must be empty grass/dirt floor');
    assert.notEqual(grid[landing.y][landing.x], TileType.BLOCK, 'Landing tile must NOT be a destructible block');
    assert.notEqual(grid[landing.y][landing.x], TileType.WALL, 'Landing tile must NOT be a wall');
    assert.ok(landing.x !== otherGeyser.gx || landing.y !== otherGeyser.gy, 'Must not land on another geyser');
    assert.ok(landing.x !== geyserOrigin.gx || landing.y !== geyserOrigin.gy, 'Must not land on origin geyser');
    assert.ok(landing.x !== existingBomb.gx || landing.y !== existingBomb.gy, 'Must not land on existing bomb');
  }
});

test('world biomes cycle in progressive 4-level order with distinct bosses and enemy archetypes', () => {
  assert.equal(WORLD_BIOMES.length, 7);
  assert.equal(getWorldBiomeForLevel(1).wallTheme, 'stone');
  assert.equal(getWorldBiomeForLevel(4).bossType, 'BOSS_ARANA');
  assert.equal(getWorldBiomeForLevel(5).wallTheme, 'ice');
  assert.equal(getWorldBiomeForLevel(8).bossType, 'BOSS_HIELO');
  assert.equal(getWorldBiomeForLevel(9).wallTheme, 'volcanic');
  assert.equal(getWorldBiomeForLevel(12).bossType, 'BOSS_VOLCAN');
  assert.equal(getWorldBiomeForLevel(13).wallTheme, 'moss');
  assert.equal(getWorldBiomeForLevel(16).bossType, 'BOSS_MUSGO');
  assert.equal(getWorldBiomeForLevel(17).wallTheme, 'coral');
  assert.equal(getWorldBiomeForLevel(20).bossType, 'BOSS_CORAL');
  assert.equal(getWorldBiomeForLevel(21).wallTheme, 'obsidian');
  assert.equal(getWorldBiomeForLevel(24).bossType, 'BOSS_OBSIDIANA');
  assert.equal(getWorldBiomeForLevel(25).wallTheme, 'sandstone');
  assert.equal(getWorldBiomeForLevel(28).bossType, 'BOSS_ARENA');
  assert.equal(getWorldBiomeForLevel(29).wallTheme, 'stone');

  assert.equal(ENEMY_BASE_STATS.VOLADOR.canFly, true);
  assert.equal(ENEMY_BASE_STATS.ESCARABAJO.hp, 2);
  assert.equal(ENEMY_BASE_STATS.DEATH_ECHO.hp, 4);
  assert.equal(getEnemyBiomeProfile('ESCARABAJO', 'coral').name, 'Cangrejo Coralino');
  assert.equal(getEnemyBiomeProfile('VOLADOR', 'moss').name, 'Espora Alada');
  assert.equal(getEnemyBiomeProfile('VOLADOR', 'obsidian').name, 'Espectro Sombrío');
  assert.equal(getEnemyBiomeProfile('ARANA', 'sandstone').name, 'Escorpión de Duna');
});


test('safe spawn search avoids bombs and occupied tiles', () => {
  const grid = makeOpenGrid(9);
  const bomb: BombEntity = {
    id: 'spawn_blocker',
    owner: 'player',
    gx: 4,
    gy: 4,
    px: 4.5 * 48,
    py: 4.5 * 48,
    range: 2,
    timerMs: 1800,
    fuseTotalMs: 2400,
    state: 'IDLE',
    vx: 0,
    vy: 0,
    passThroughOwners: [],
  };
  const blocked = new Set(['3,4']);
  const spawn = findSafeEntitySpawnTile(grid, { x: 4, y: 4 }, 30, 30, {
    bombs: [bomb],
    blockedTiles: blocked,
  });

  assert.ok(spawn);
  assert.notDeepEqual(spawn, { x: 4, y: 4 });
  assert.notDeepEqual(spawn, { x: 3, y: 4 });
  assert.equal(isSafeEntitySpawnTile(grid, spawn!.x, spawn!.y, 30, 30, { bombs: [bomb], blockedTiles: blocked }), true);
});

test('player spawn protection uses a four-tile radial distance from every starting position', () => {
  const zones = [{ x: 4, y: 4 }, { x: 10, y: 10 }];

  assert.equal(isOutsidePlayerSpawnSafetyZones(7, 4, zones), false);
  assert.equal(isOutsidePlayerSpawnSafetyZones(6, 6, zones), false);
  assert.equal(isOutsidePlayerSpawnSafetyZones(8, 4, zones), true);
  assert.equal(isOutsidePlayerSpawnSafetyZones(7, 7, zones), true);
});

test('protected spawn tiles block the radial zone and remain blocked after spawn relocation', () => {
  const grid = makeOpenGrid(11);
  const zones = [{ x: 5, y: 5 }];
  const blockedTiles = getPlayerSpawnSafetyZoneBlockedTiles(zones, 11, 11);

  assert.equal(blockedTiles.has('7,5'), true);
  assert.equal(blockedTiles.has('6,6'), true);
  assert.equal(blockedTiles.has('9,5'), false);

  const relocated = findSafeEntitySpawnTile(grid, { x: 5, y: 5 }, 30, 30, { blockedTiles });
  assert.ok(relocated);
  assert.equal(isOutsidePlayerSpawnSafetyZones(relocated!.x, relocated!.y, zones), true);
  assert.ok(Math.hypot(relocated!.x - 5, relocated!.y - 5) >= 4);
});

test('safe spawn validation rejects sealed tiles with no usable exit', () => {
  const grid = makeOpenGrid(9);
  grid[3][4] = TileType.WALL;
  grid[5][4] = TileType.WALL;
  grid[4][3] = TileType.WALL;
  grid[4][5] = TileType.WALL;

  assert.equal(isSafeEntitySpawnTile(grid, 4, 4, 30, 30), false);
  const spawn = findSafeEntitySpawnTile(grid, { x: 4, y: 4 }, 30, 30);
  assert.ok(spawn);
  assert.notDeepEqual(spawn, { x: 4, y: 4 });
});

test('safe spawn search returns null when every open tile is sealed', () => {
  const grid = makeOpenGrid(5);
  grid[1][2] = TileType.WALL;
  grid[3][2] = TileType.WALL;
  grid[2][1] = TileType.WALL;
  grid[2][3] = TileType.WALL;

  assert.equal(findSafeEntitySpawnTile(grid, { x: 2, y: 2 }, 30, 30), null);
});


test('bot personality rotation assigns four distinct counterbalancing roles', () => {
  const roles: BotPersonalityId[] = [0, 1, 2, 3].map((index) => getBotPersonalityForPlayerIndex(index));
  assert.deepEqual(roles, ['guardian', 'hunter', 'tactician', 'opportunist']);
  assert.equal(new Set(roles).size, 4);
  assert.equal(getBotPersonalityForPlayerIndex(4), 'guardian');
  assert.equal(getBotTargetPriority('guardian', 'rescue') < getBotTargetPriority('guardian', 'hostile'), true);
  assert.equal(getBotTargetPriority('hunter', 'hostile') < getBotTargetPriority('hunter', 'item'), true);
  assert.equal(getBotTargetPriority('opportunist', 'item') < getBotTargetPriority('opportunist', 'hostile'), true);
});

test('bot pathfinding routes around blocked tiles instead of reversing in place', () => {
  const grid = makeOpenGrid(9);
  grid[4][3] = TileType.BLOCK;
  const direction = findBotPathDirection(
    { x: 2, y: 4 },
    { x: 4, y: 4 },
    9,
    9,
    (x, y) => grid[y]?.[x] === TileType.EMPTY,
    { personality: 'tactician' }
  );
  assert.notEqual(direction, null);
  assert.notEqual(direction, 'right');
});

test('bot route distances follow reachable corridors and reject dangerous tiles', () => {
  const grid = makeOpenGrid(7);
  for (let y = 1; y <= 4; y++) grid[y][3] = TileType.WALL;

  const distances = getBotReachableDistanceMap(
    { x: 1, y: 3 },
    7,
    7,
    (x, y) => grid[y]?.[x] === TileType.EMPTY,
    new Set(['2,3'])
  );

  assert.equal(distances.get('5,3'), 8);
  assert.equal(distances.has('2,3'), false);
  assert.equal(distances.has('4,2'), true);

  for (let y = 1; y <= 5; y++) grid[y][3] = TileType.WALL;
  const disconnected = getBotReachableDistanceMap(
    { x: 1, y: 3 },
    7,
    7,
    (x, y) => grid[y]?.[x] === TileType.EMPTY
  );
  assert.equal(disconnected.has('5,3'), false);
});

test('bot support routing selects a reachable flank beside the human teammate', () => {
  const grid = makeOpenGrid(9);
  const target = findBotSupportTile(
    { x: 2, y: 4 },
    { x: 4, y: 4 },
    9,
    9,
    (x, y) => grid[y]?.[x] === TileType.EMPTY
  );

  assert.deepEqual(target, { x: 3, y: 4 });
});

test('bot already on a valid support flank keeps that position instead of circling the teammate', () => {
  const grid = makeOpenGrid(9);
  const target = findBotSupportTile(
    { x: 3, y: 4 },
    { x: 4, y: 4 },
    9,
    9,
    (x, y) => grid[y]?.[x] === TileType.EMPTY
  );

  assert.deepEqual(target, { x: 3, y: 4 });
});

test('bot support routing avoids occupied, dangerous, and repeatedly visited flank tiles', () => {
  const grid = makeOpenGrid(9);
  const target = findBotSupportTile(
    { x: 2, y: 4 },
    { x: 4, y: 4 },
    9,
    9,
    (x, y) => grid[y]?.[x] === TileType.EMPTY,
    {
      blockedTiles: new Set(['4,3']),
      reservedTiles: new Set(['3,4']),
      recentTiles: ['4,5', '4,5'],
    }
  );

  assert.ok(target);
  assert.notEqual(`${target!.x},${target!.y}`, '4,3');
  assert.notEqual(`${target!.x},${target!.y}`, '3,4');
  assert.notDeepEqual(target, { x: 4, y: 5 });
  assert.ok(Math.abs(target!.x - 4) + Math.abs(target!.y - 4) <= 2);
});

test('bot pathfinding avoids recently visited tiles to break side-to-side loops', () => {
  const grid = makeOpenGrid(9);
  const direction = findBotPathDirection(
    { x: 2, y: 4 },
    { x: 6, y: 4 },
    9,
    9,
    (x, y) => grid[y]?.[x] === TileType.EMPTY,
    { personality: 'hunter', recentTiles: ['3,4'] }
  );
  assert.notEqual(direction, 'right');
  assert.ok(direction === 'up' || direction === 'down');
});

test('bot escape routing exits a blast zone through a safe tile', () => {
  const grid = makeOpenGrid(9);
  const direction = findBotPathDirection(
    { x: 4, y: 4 },
    { x: 4, y: 4 },
    9,
    9,
    (x, y) => grid[y]?.[x] === TileType.EMPTY,
    {
      personality: 'guardian',
      dangerTiles: new Set(['4,4', '5,4']),
      allowDanger: true,
      seekSafeTile: true,
    }
  );
  assert.ok(direction !== null);
  assert.notEqual(direction, 'right');
});


test('bot escape routing can cross the blast radius to reach a distant safe tile', () => {
  const grid = makeOpenGrid(9);
  const danger = new Set([
    '4,4',
    '4,3',
    '4,5',
    '3,4',
    '5,4',
    '4,2',
    '4,6',
    '2,4',
    '6,4',
  ]);
  const direction = findBotPathDirection(
    { x: 4, y: 4 },
    { x: 4, y: 4 },
    9,
    9,
    (x, y) => (x !== 4 || y !== 4) && grid[y]?.[x] === TileType.EMPTY,
    {
      personality: 'tactician',
      dangerTiles: danger,
      allowDanger: true,
      seekSafeTile: true,
    }
  );
  assert.ok(direction !== null);
  assert.notEqual(direction, 'up');
});


test('bot search selects a distant unexplored reachable tile and avoids reserved or dangerous tiles', () => {
  const grid = makeOpenGrid(9);
  const target = findBotSearchTile(
    { x: 2, y: 2 },
    9,
    9,
    (x, y) => grid[y]?.[x] === TileType.EMPTY,
    {
      visitedTiles: ['2,2', '3,2', '3,3', '4,3'],
      reservedTiles: new Set(['7,7']),
      blockedTiles: new Set(['7,6']),
    }
  );

  assert.ok(target);
  assert.notEqual(`${target!.x},${target!.y}`, '7,7');
  assert.notEqual(`${target!.x},${target!.y}`, '7,6');
  assert.ok(!['2,2', '3,2', '3,3', '4,3'].includes(`${target!.x},${target!.y}`));
  const distances = getBotReachableDistanceMap(
    { x: 2, y: 2 },
    9,
    9,
    (x, y) => grid[y]?.[x] === TileType.EMPTY,
    new Set(['7,6'])
  );
  assert.ok((distances.get(`${target!.x},${target!.y}`) ?? 0) >= 7);
});

test('bot search returns no destination when every reachable tile has already been explored', () => {
  const grid = makeOpenGrid(5);
  const visited = ['2,2', '1,1', '2,1', '3,1', '1,2', '3,2', '1,3', '2,3', '3,3'];
  const target = findBotSearchTile(
    { x: 2, y: 2 },
    5,
    5,
    (x, y) => grid[y]?.[x] === TileType.EMPTY,
    { visitedTiles: visited }
  );

  assert.equal(target, null);
});

test('bot search honors blockedTiles even when precomputed reachableDistances includes them', () => {
  const grid = makeOpenGrid(7);
  const precomputed = getBotReachableDistanceMap(
    { x: 1, y: 1 },
    7,
    7,
    (x, y) => grid[y]?.[x] === TileType.EMPTY
  );
  const target = findBotSearchTile(
    { x: 1, y: 1 },
    7,
    7,
    (x, y) => grid[y]?.[x] === TileType.EMPTY,
    {
      reachableDistances: precomputed,
      blockedTiles: new Set(['5,5']),
      preferredCenter: { x: 3, y: 3 },
      seedOffset: 2,
    }
  );
  assert.ok(target);
  assert.notDeepEqual(target, { x: 5, y: 5 });
});

test('scoreBotBlockBlastValue favors multi-crate inward blasts over isolated corner blocks', () => {
  const grid = makeOpenGrid(11);
  // Single outer crate at (2,1) reachable from (1,1)
  grid[1][2] = TileType.BLOCK;
  // Cluster of 3 crates around (4,4) reachable from (3,4) with bombRange=2
  grid[3][3] = TileType.BLOCK;
  grid[4][4] = TileType.BLOCK;
  grid[5][3] = TileType.BLOCK;

  const canStep = (x: number, y: number) => grid[y]?.[x] === TileType.EMPTY;
  const cornerScore = scoreBotBlockBlastValue({
    approachX: 1,
    approachY: 1,
    botGx: 1,
    botGy: 1,
    tiles: grid,
    bombRange: 2,
    preferredCenter: { x: 5, y: 5 },
    powerNeed: 0.7,
    canStep,
  });
  const clusterScore = scoreBotBlockBlastValue({
    approachX: 3,
    approachY: 4,
    botGx: 1,
    botGy: 1,
    tiles: grid,
    bombRange: 2,
    preferredCenter: { x: 5, y: 5 },
    powerNeed: 0.7,
    canStep,
  });
  assert.ok(clusterScore > cornerScore + 8, `Expected clusterScore (${clusterScore}) >> cornerScore (${cornerScore})`);

  const distances = getBotReachableDistanceMap({ x: 1, y: 1 }, 11, 11, canStep);
  const chosen = findBotSmartExpansionBlock(distances, grid, { x: 1, y: 1 }, {
    canStep,
    preferredCenter: { x: 5, y: 5 },
    bombRange: 2,
    powerNeed: 0.7,
  });
  assert.ok(chosen);
  assert.deepEqual(chosen!.approach, { x: 3, y: 4 });
});


test('bot movement stops at enemy bodies instead of passing through them', () => {
  const grid = makeOpenGrid(9);
  const enemyRect = { x: 4 * 48 + 7, y: 4 * 48 + 7, width: 34, height: 34 };
  const result = movePlayerWithCornerAssist({
    tiles: grid,
    x: 2 * 48 + 8,
    y: 4 * 48 + 8,
    width: 32,
    height: 32,
    dx: 1,
    dy: 0,
    stepPx: 120,
    assistMarginPx: 0,
    bombs: [],
    ignoreBombIds: new Set(),
    blockedRects: [enemyRect],
  });
  assert.equal(getOverlapAreaForTest(result.x, result.y, 32, 32, enemyRect), 0);
  assert.ok(result.x < enemyRect.x);
});

test('bot movement can escape an overlap caused by an enemy moving into its position', () => {
  const grid = makeOpenGrid(9);
  const enemyRect = { x: 4 * 48 + 7, y: 4 * 48 + 7, width: 34, height: 34 };
  const startX = enemyRect.x - 18;
  const result = movePlayerWithCornerAssist({
    tiles: grid,
    x: startX,
    y: 4 * 48 + 8,
    width: 32,
    height: 32,
    dx: -1,
    dy: 0,
    stepPx: 30,
    assistMarginPx: 0,
    bombs: [],
    ignoreBombIds: new Set(),
    blockedRects: [enemyRect],
  });
  assert.ok(result.x < startX);
  assert.ok(getOverlapAreaForTest(result.x, result.y, 32, 32, enemyRect) <
    getOverlapAreaForTest(startX, 4 * 48 + 8, 32, 32, enemyRect));
});

test('bots retreat sooner at low health and under pressure, regardless of personality', () => {
  const roles: BotPersonalityId[] = ['guardian', 'hunter', 'tactician', 'opportunist'];
  for (const personality of roles) {
    assert.equal(shouldBotRetreat({
      healthRatio: 0.35,
      nearestThreatDistance: 2,
      nearbyThreatCount: 1,
      personality,
    }), true, `${personality} should retreat before health becomes critical`);
  }
  assert.equal(shouldBotRetreat({
    healthRatio: 1,
    nearestThreatDistance: 4,
    nearbyThreatCount: 1,
    personality: 'hunter',
  }), false);
  assert.equal(shouldBotRetreat({
    healthRatio: 0.7,
    nearestThreatDistance: 0,
    nearbyThreatCount: 1,
    personality: 'hunter',
  }), true);
  assert.equal(shouldBotRetreat({
    healthRatio: 0.55,
    nearestThreatDistance: 3,
    nearbyThreatCount: 3,
    personality: 'opportunist',
  }), true);
});

test('non-walkable water/lava blockedTileKeys halt grounded movement & landings while flyers can cross them', () => {
  const grid = makeOpenGrid(9);
  const hazardKeys = new Set(['3,4', '4,4']);

  // Grounded player moving right from tile (2,4) stops cleanly before hazard tile (3,4)
  const groundedMove = movePlayerWithCornerAssist({
    tiles: grid,
    x: 2 * 48 + 8,
    y: 4 * 48 + 8,
    width: 32,
    height: 32,
    dx: 1,
    dy: 0,
    stepPx: 140,
    assistMarginPx: 8,
    bombs: [],
    ignoreBombIds: new Set(),
    blockedTileKeys: hazardKeys,
  });
  const groundedTileX = Math.floor((groundedMove.x + 16) / 48);
  assert.ok(groundedTileX < 3, `Grounded player must stop before hazard tile x=3, stopped at x=${groundedTileX}`);

  // Flying entity (canFly: true) crosses over hazard tiles freely when blockedTileKeys is omitted
  const flyerMove = movePlayerWithCornerAssist({
    tiles: grid,
    x: 2 * 48 + 8,
    y: 4 * 48 + 8,
    width: 32,
    height: 32,
    dx: 1,
    dy: 0,
    stepPx: 100,
    assistMarginPx: 0,
    bombs: [],
    ignoreBombIds: new Set(),
  });
  assert.ok(flyerMove.x > 3 * 48, 'Flying entity can cross water/lava hazard channel');

  // Grounded mount jump skips over unbridged water/lava (3,4)-(4,4) and lands safely on (5,4)
  const jumpLanding = findMountJumpLandingTile(grid, [], 2, 4, 1, 0, 3, hazardKeys);
  assert.deepEqual(jumpLanding, { x: 5, y: 4 });

  // Trampoline & geyser landings also skip blockedTileKeys
  const trampolineLanding = findTrampolineLandingTile(grid, [], 2, 4, 1, 0, 2, hazardKeys);
  assert.equal(hazardKeys.has(`${trampolineLanding.x},${trampolineLanding.y}`), false);

  for (let i = 0; i < 20; i++) {
    const geyserLand = findGeyserBombRandomLandingTile(
      grid,
      [],
      [{ gx: 2, gy: 4 }],
      [],
      2,
      4,
      () => (i * 0.049) % 1,
      hazardKeys
    );
    assert.ok(geyserLand);
    assert.equal(hazardKeys.has(`${geyserLand!.x},${geyserLand!.y}`), false);
  }

  assert.equal(isSafeEntitySpawnTile(grid, 3, 4, 30, 30, { blockedTiles: hazardKeys }), false);
});

test('bot pathfinding and reachability respect closed terrain edge barriers', () => {
  const grid = makeOpenGrid(7);
  // Closed curb between column x=2 and x=3 except at row y=5 (doorway stair opening)
  const canCrossEdge = (fx: number, fy: number, dir: 'up' | 'down' | 'left' | 'right'): boolean => {
    const crossesCurbRight = fx === 2 && dir === 'right';
    const crossesCurbLeft = fx === 3 && dir === 'left';
    if ((crossesCurbRight || crossesCurbLeft) && fy !== 5) return false;
    return true;
  };

  const distances = getBotReachableDistanceMap(
    { x: 1, y: 2 },
    7,
    7,
    (x, y) => grid[y]?.[x] === TileType.EMPTY,
    new Set(),
    canCrossEdge
  );
  // Direct distance from (1,2) to (4,2) would be 3, but detour through stair at y=5 adds 6 -> 9
  assert.equal(distances.get('4,2'), 9);

  const dir = findBotPathDirection(
    { x: 2, y: 2 },
    { x: 3, y: 2 },
    7,
    7,
    (x, y) => grid[y]?.[x] === TileType.EMPTY,
    { canCrossEdge }
  );
  assert.equal(dir, 'down', 'Bot must walk down toward the open stair instead of pushing into the closed curb');
});

test('findBotBreachBlockTarget picks the destructible block closest to an unreachable objective', () => {
  const grid = makeOpenGrid(9);
  // Place a full wall of BLOCKs at x=4 separating left half from right half
  for (let y = 1; y <= 7; y++) grid[y][4] = TileType.BLOCK;

  const reachable = getBotReachableDistanceMap(
    { x: 2, y: 4 },
    9,
    9,
    (x, y) => grid[y]?.[x] === TileType.EMPTY
  );
  const breach = findBotBreachBlockTarget(reachable, grid, [{ x: 7, y: 6 }]);
  assert.ok(breach, 'Expected a breach block candidate');
  assert.equal(breach.block.x, 4);
  assert.equal(breach.block.y, 6, 'Should pick block row aligned with unreachable target at y=6');
  assert.deepEqual(breach.approach, { x: 3, y: 6 });
});

test('findNearestReachableBlockTarget reaches blocks across cleared corridors and avoids reserved approaches', () => {
  const grid = makeOpenGrid(13);
  // Bot stands at (1,1); nearest blocks are 7 tiles away at (8,1) and (9,1)
  grid[1][8] = TileType.BLOCK;
  grid[2][7] = TileType.BLOCK;

  const reachable = getBotReachableDistanceMap(
    { x: 1, y: 1 },
    13,
    13,
    (x, y) => grid[y]?.[x] === TileType.EMPTY
  );
  const firstPick = findNearestReachableBlockTarget(reachable, grid);
  assert.ok(firstPick, 'Expected nearest reachable block across open corridor');
  assert.deepEqual(firstPick.approach, { x: 7, y: 1 });
  assert.deepEqual(firstPick.block, { x: 8, y: 1 });

  // When (7,1) is reserved by another allied bot, prefer the alternate unreserved approach (6,2)
  const secondPick = findNearestReachableBlockTarget(reachable, grid, {
    reservedTiles: new Set(['7,1']),
  });
  assert.ok(secondPick);
  assert.notDeepEqual(secondPick.approach, { x: 7, y: 1 });
});

test('hunter and tactician prioritize nearby items over generic blocks and bots can escape 1-exit corners', () => {
  assert.equal(getBotTargetPriority('hunter', 'item') < getBotTargetPriority('hunter', 'block'), true);
  assert.equal(getBotTargetPriority('tactician', 'item') < getBotTargetPriority('tactician', 'block'), true);

  // 1-exit corner pocket: (1,1)-(2,1)-(3,1) with BLOCK at (4,1) and WALLs enclosing top/bottom/left
  const cornerGrid = makeOpenGrid(7);
  cornerGrid[2][1] = TileType.WALL;
  cornerGrid[2][2] = TileType.WALL;
  cornerGrid[2][3] = TileType.WALL;
  cornerGrid[1][4] = TileType.BLOCK;

  // Standing at (3,1) next to BLOCK (4,1) with bomb range 2 covering (3,1),(2,1),(1,1)?
  // Wait: if range=1, blast hits (3,1),(2,1), leaving (1,1) safe along the single exit left!
  const escapeDir = findBotPathDirection(
    { x: 3, y: 1 },
    { x: 3, y: 1 },
    7,
    7,
    (x, y) => (x !== 3 || y !== 1) && cornerGrid[y]?.[x] === TileType.EMPTY,
    {
      personality: 'tactician',
      dangerTiles: new Set(['3,1', '2,1']),
      allowDanger: true,
      seekSafeTile: true,
    }
  );
  assert.equal(escapeDir, 'left', 'Tactician must find the verified 1-exit safe escape route out of a corner');
});

test('resolvePlayablePlayerSpawns relocates spawns off walls, blocks, hazards, and boxed-in corners', () => {
  const grid = makeOpenGrid(9);
  // Preferred spawn #0 lands on a WALL (e.g. stale coordinate mismatch), #1 on a BLOCK,
  // #2 on a hazardous tile, and #3 inside a 0-exit walled pocket at (7,7)
  grid[2][2] = TileType.WALL;
  grid[1][7] = TileType.BLOCK;
  grid[7][6] = TileType.WALL;
  grid[6][7] = TileType.WALL;

  const resolved = resolvePlayablePlayerSpawns({
    tiles: grid,
    preferredSpawns: [
      { x: 2, y: 2 },
      { x: 7, y: 1 },
      { x: 1, y: 7 },
      { x: 7, y: 7 },
    ],
    playerCount: 4,
    blockedKeys: new Set(['1,7']),
  });

  assert.equal(resolved.length, 4);
  const seen = new Set<string>();
  for (const sp of resolved) {
    assert.equal(grid[sp.y][sp.x], TileType.EMPTY, `Spawn (${sp.x},${sp.y}) must be EMPTY`);
    assert.equal(sp.x === 1 && sp.y === 7, false, 'Spawn must avoid hazardous tile (1,7)');
    assert.equal(sp.x === 7 && sp.y === 7, false, 'Spawn must avoid 0-exit pocket (7,7)');
    const k = `${sp.x},${sp.y}`;
    assert.equal(seen.has(k), false, 'All 4 player spawns must occupy distinct tiles');
    seen.add(k);
  }
});

test('findBossPathNextStep routes cleanly around WALL pillars, prefers open corridors, and traverses BLOCKs when needed', () => {
  const grid = makeOpenGrid(9);
  // Wall pillar barrier at x=4 with 1-tile open gap at y=2 and 1-tile BLOCK-filled corridor at y=5
  for (let y = 1; y <= 7; y++) {
    if (y !== 2 && y !== 5) grid[y][4] = TileType.WALL;
  }
  grid[5][4] = TileType.BLOCK;

  // From (3,5) to (5,5): smashing through 1 BLOCK at (4,5) costs 1 + 1.45 = 2.45 (< detouring via y=2 which costs 7)
  const smashStep = findBossPathNextStep(grid, { x: 3, y: 5 }, { x: 5, y: 5 });
  assert.ok(smashStep);
  assert.equal(smashStep.dir, 'right');
  assert.deepEqual(smashStep.nextTile, { x: 4, y: 5 });

  // From (2,2) to (4,1): stepping through BLOCK at (3,2) costs 1.45 + 1 + 1 = 3.45,
  // whereas turning up through open lane (2,1)->(3,1)->(4,1) costs 3.0 -> boss prefers clean open lane!
  const corridorGrid = makeOpenGrid(9);
  corridorGrid[2][3] = TileType.BLOCK;
  const openPreferStep = findBossPathNextStep(corridorGrid, { x: 2, y: 2 }, { x: 4, y: 1 });
  assert.ok(openPreferStep);
  assert.equal(openPreferStep.dir, 'up', 'Boss should choose clean open lane (cost 3) over smashing BLOCK corner (cost 3.45)');

  // findReachableBossStalkTile picks reachable corridor destinations even across BLOCKs
  const stalk = findReachableBossStalkTile(grid, { x: 2, y: 5 }, { minManhattanDist: 3, rng: () => 0.5 });
  assert.notEqual(grid[stalk.y][stalk.x], TileType.WALL);
});

test('32x32 boss glides cleanly through 1-tile corridors between WALL pillars and ignores BLOCK obstacles', () => {
  const grid = makeOpenGrid(9);
  // 1-tile vertical corridor at x=4 bounded by WALL pillars on x=3 and x=5, with destructible BLOCK inside (4,3)
  for (let y = 2; y <= 5; y++) {
    grid[y][3] = TileType.WALL;
    grid[y][5] = TileType.WALL;
  }
  grid[3][4] = TileType.BLOCK;

  // Start slightly misaligned (+7px right of corridor center) below the 1-tile pillar entrance and move UP
  let bx = 4 * TILE_SIZE + 15;
  let by = 6 * TILE_SIZE + 8;
  for (let step = 0; step < 35; step++) {
    const res = movePlayerWithCornerAssist({
      tiles: grid,
      x: bx,
      y: by,
      width: 32,
      height: 32,
      dx: 0,
      dy: -1,
      stepPx: 6,
      assistMarginPx: 24,
      bombs: [],
      ignoreBombIds: new Set(),
      insetPx: 2,
      ignoreBlocks: true,
      barrierInsetPx: 2,
    });
    assert.equal(res.moved, true, `32x32 boss jammed in 1-tile corridor at step ${step}`);
    bx = res.x;
    by = res.y;
  }
  assert.ok(by <= 2 * TILE_SIZE + 16, `Expected boss to pass completely through 1-tile corridor past BLOCK, got y=${by}`);
});

test('all bot personalities prioritize teammate rescue above hostile, item, and block objectives', () => {
  for (const role of ['guardian', 'hunter', 'tactician', 'opportunist'] as BotPersonalityId[]) {
    assert.equal(getBotTargetPriority(role, 'rescue'), 0, `${role} should assign priority 0 to rescue`);
    assert.equal(getBotTargetPriority(role, 'rescue') < getBotTargetPriority(role, 'hostile'), true, `${role}: rescue before hostile`);
    assert.equal(getBotTargetPriority(role, 'rescue') < getBotTargetPriority(role, 'item'), true, `${role}: rescue before item`);
    assert.equal(getBotTargetPriority(role, 'rescue') < getBotTargetPriority(role, 'block'), true, `${role}: rescue before block`);
  }
});

test('bot rescue helpers favor in-progress revives, pick safe adjacent tiles, and split only when multiple allies are downed', () => {
  const freshBonus = getBotRescueScoreBonus({
    personality: 'hunter',
    reviveProgressMs: 0,
    alreadyTargetedByOtherRescuer: false,
    totalDownedAllies: 1,
  });
  const halfDoneBonus = getBotRescueScoreBonus({
    personality: 'hunter',
    reviveProgressMs: 750,
    alreadyTargetedByOtherRescuer: false,
    totalDownedAllies: 1,
  });
  const guardianBonus = getBotRescueScoreBonus({
    personality: 'guardian',
    reviveProgressMs: 0,
    alreadyTargetedByOtherRescuer: false,
    totalDownedAllies: 1,
  });
  assert.equal(halfDoneBonus > freshBonus, true);
  assert.equal(guardianBonus > freshBonus, true);

  // Single downed ally: never penalize a second rescuer from stepping in.
  const soleAllyTargeted = getBotRescueScoreBonus({
    personality: 'tactician',
    reviveProgressMs: 0,
    alreadyTargetedByOtherRescuer: true,
    totalDownedAllies: 1,
  });
  assert.equal(soleAllyTargeted, 0);

  // Multiple downed allies: softly split bots so they cover both teammates.
  const multiAllyTargeted = getBotRescueScoreBonus({
    personality: 'tactician',
    reviveProgressMs: 0,
    alreadyTargetedByOtherRescuer: true,
    totalDownedAllies: 2,
  });
  assert.equal(multiAllyTargeted < 0, true);

  // If the downed ally's exact tile is threatened, choose a safe cardinal adjacent tile inside revive range.
  const grid = makeOpenGrid(7);
  const reachable = getBotReachableDistanceMap(
    { x: 1, y: 3 },
    7,
    7,
    (x, y) => grid[y]?.[x] === TileType.EMPTY,
    new Set(['3,3'])
  );
  const approach = findBestRescueApproachTile({ x: 3, y: 3 }, reachable, new Set(['3,3']), 7, 7);
  assert.ok(approach, 'Expected a safe adjacent rescue approach tile');
  assert.deepEqual(approach.approach, { x: 2, y: 3 });

  // Commit/hold rules: always dodge bomb danger, hold cleanly inside revive radius when safe.
  assert.equal(
    shouldBotCommitToRescue({
      inDanger: true,
      healthRatio: 1,
      nearestThreatDistance: 5,
      reviveProgressMs: 900,
      personality: 'guardian',
    }),
    false
  );
  assert.equal(
    shouldBotCommitToRescue({
      inDanger: false,
      healthRatio: 0.2,
      nearestThreatDistance: 1,
      reviveProgressMs: 500,
      personality: 'hunter',
    }),
    true
  );
  assert.equal(
    shouldBotCommitToRescue({
      inDanger: false,
      healthRatio: 0.2,
      nearestThreatDistance: 1,
      reviveProgressMs: 0,
      personality: 'hunter',
    }),
    false
  );
  assert.equal(
    shouldBotHoldForRescue({
      distanceToAllyPx: BOT_REVIVE_HOLD_DISTANCE - 1,
      inDanger: false,
      canCommit: true,
    }),
    true
  );
  assert.equal(
    shouldBotHoldForRescue({
      distanceToAllyPx: BOT_REVIVE_HOLD_DISTANCE - 1,
      inDanger: true,
      canCommit: false,
    }),
    false
  );
});

test('moveBossSmoothly glides through interior WALLs diagonally without snagging while staying inside outer borders and outside void cutouts', () => {
  const grid = makeOpenGrid(9);
  // Solid interior wall line separating left and right halves completely
  for (let y = 1; y <= 7; y++) {
    grid[y][4] = TileType.WALL;
  }

  let bx = 2 * TILE_SIZE + 8;
  let by = 2 * TILE_SIZE + 8;
  let sawOverWall = false;

  for (let step = 0; step < 30; step++) {
    const res = moveBossSmoothly({
      tiles: grid,
      x: bx,
      y: by,
      width: 32,
      height: 32,
      moveVecX: 1,
      moveVecY: 0.75,
      stepPx: 10,
    });
    assert.equal(res.moved, true, `Boss must move smoothly through interior wall at step ${step}`);
    if (res.isOverWall) sawOverWall = true;
    bx = res.x;
    by = res.y;
  }

  assert.equal(sawOverWall, true, 'Boss should overlap interior WALL while phasing across it');
  assert.ok(bx > 5 * TILE_SIZE, `Boss should cross interior wall to right half, got x=${bx}`);
  assert.equal(isBossOverWall(grid, 4 * TILE_SIZE + 8, 4 * TILE_SIZE + 8, 32, 32), true);

  // Outer perimeter containment + diagonal slide along outer wall
  const edgeRes = moveBossSmoothly({
    tiles: grid,
    x: 1 * TILE_SIZE + 2,
    y: 2 * TILE_SIZE + 8,
    width: 32,
    height: 32,
    moveVecX: -1,
    moveVecY: 1,
    stepPx: 12,
  });
  assert.equal(edgeRes.moved, true, 'Boss must slide smoothly along outer arena wall rather than freezing');
  assert.ok(edgeRes.x >= TILE_SIZE - 2, 'Boss cannot exit past left outer border wall');
  assert.ok(edgeRes.y > 2 * TILE_SIZE + 8, 'Boss slides down along outer border wall');

  // Void cutout containment on shaped maps
  const voidMask = Array.from({ length: 9 }, () => Array.from({ length: 9 }, () => false));
  voidMask[4][4] = true;
  voidMask[4][5] = true;
  assert.equal(
    canBossOccupyRect(grid, 4 * TILE_SIZE + 8, 4 * TILE_SIZE + 8, 32, 32, { voidMask }),
    false,
    'Boss must not enter carved void cutout'
  );
  assert.equal(
    canBossWalkDirect(grid, 2 * TILE_SIZE + 8, 4 * TILE_SIZE + 8, 32, 32, 6.5 * TILE_SIZE, 4.5 * TILE_SIZE, voidMask),
    false,
    'Direct line across void cutout must be rejected'
  );
  assert.equal(
    canBossWalkDirect(grid, 2 * TILE_SIZE + 8, 2 * TILE_SIZE + 8, 32, 32, 6.5 * TILE_SIZE, 2.5 * TILE_SIZE, voidMask),
    true,
    'Direct line straight through interior wall with no void cutout must succeed'
  );
});

test('findBossPathNextStep with allowWalls cuts through interior walls, routes around voidMask, and biases stalk near player', () => {
  const grid = makeOpenGrid(9);
  for (let y = 1; y <= 7; y++) {
    grid[y][4] = TileType.WALL;
  }

  // With allowWalls=true, boss finds a path right through the solid interior wall at x=4
  const wallCut = findBossPathNextStep(grid, { x: 2, y: 4 }, { x: 6, y: 4 }, {
    allowWalls: true,
    wallStepCost: 1.25,
  });
  assert.ok(wallCut, 'Boss should path straight across interior wall when allowWalls is true');
  assert.equal(wallCut.dir, 'right');

  // With voidMask gap in the middle, boss paths cleanly around the void cutout with a steerTile
  const voidMask = Array.from({ length: 9 }, () => Array.from({ length: 9 }, () => false));
  for (let y = 2; y <= 6; y++) voidMask[y][4] = true;
  const aroundVoid = findBossPathNextStep(grid, { x: 2, y: 4 }, { x: 6, y: 4 }, {
    allowWalls: true,
    voidMask,
  });
  assert.ok(aroundVoid, 'Boss should route cleanly around carved void barrier');
  assert.ok(aroundVoid.dir === 'up' || aroundVoid.dir === 'down');
  assert.ok(aroundVoid.steerTile);

  // Stalk target with preferNear biases within corridor ambush proximity
  const stalk = findReachableBossStalkTile(grid, { x: 1, y: 1 }, {
    allowWalls: true,
    preferNear: { x: 6, y: 6 },
    rng: () => 0.1,
  });
  const distToPlayer = Math.abs(stalk.x - 6) + Math.abs(stalk.y - 6);
  assert.ok(distToPlayer >= 2 && distToPlayer <= 8, `Expected stalk near player, got dist=${distToPlayer}`);
});

test('overlapping an opponent bomb allows clean exit while blocking re-entry once clear', () => {
  const grid = makeOpenGrid(7);
  const bomb: BombEntity = {
    id: 'enemy_bomb_1',
    owner: 'player',
    ownerPlayerId: 'p2',
    gx: 3,
    gy: 3,
    px: 3 * TILE_SIZE + 24,
    py: 3 * TILE_SIZE + 24,
    range: 2,
    timerMs: 2200,
    fuseTotalMs: 2400,
    state: 'IDLE',
    vx: 0,
    vy: 0,
    passThroughOwners: [],
  };

  // Player p1 is partially overlapping bomb tile (3,3) even though p2 placed it (p1 not initially in passThroughOwners)
  let px = 3 * TILE_SIZE + 14;
  const py = 3 * TILE_SIZE + 9;
  const width = 30;
  const height = 30;
  const inset = 2;

  const overlapsBomb = (x: number, y: number): boolean => {
    const bx = bomb.gx * TILE_SIZE;
    const by = bomb.gy * TILE_SIZE;
    return (
      x + inset < bx + TILE_SIZE &&
      x + width - inset >= bx &&
      y + inset < by + TILE_SIZE &&
      y + height - inset >= by
    );
  };

  assert.equal(overlapsBomb(px, py), true);

  // Without ignoreBombIds, p1 would be completely immobilized inside the bomb tile:
  const trappedStep = movePlayerWithCornerAssist({
    tiles: grid,
    x: px,
    y: py,
    width,
    height,
    dx: 1,
    dy: 0,
    stepPx: 6,
    assistMarginPx: 20,
    bombs: [bomb],
    ignoreBombIds: new Set<string>(),
  });
  assert.equal(trappedStep.x, px);
  assert.equal(trappedStep.moved, false);

  // With overlap pass-through active while overlapping, p1 escapes cleanly until clear of tile (3,3):
  for (let step = 0; step < 12; step++) {
    const ignoreBombIds = overlapsBomb(px, py) ? new Set([bomb.id]) : new Set<string>();
    const moved = movePlayerWithCornerAssist({
      tiles: grid,
      x: px,
      y: py,
      width,
      height,
      dx: 1,
      dy: 0,
      stepPx: 6,
      assistMarginPx: 20,
      bombs: [bomb],
      ignoreBombIds,
    });
    px = moved.x;
    if (!overlapsBomb(px, py)) break;
  }

  assert.equal(overlapsBomb(px, py), false, 'Player should walk completely clear of an overlapping bomb');

  // Once clear, walking left back into the bomb tile is blocked cleanly:
  const reEntry = movePlayerWithCornerAssist({
    tiles: grid,
    x: px,
    y: py,
    width,
    height,
    dx: -1,
    dy: 0,
    stepPx: 6,
    assistMarginPx: 20,
    bombs: [bomb],
    ignoreBombIds: new Set<string>(),
  });
  assert.equal(overlapsBomb(reEntry.x, reEntry.y), false, 'Player must not walk back into a bomb after exiting');
});

test('doesRectOverlapTile keeps escape paths open while inside bomb tile and makes bomb a wall upon full exit', () => {
  const grid: TileType[][] = Array.from({ length: 7 }, (_, y) =>
    Array.from({ length: 7 }, (_, x) =>
      x === 0 || y === 0 || x === 6 || y === 6 ? TileType.WALL : TileType.EMPTY
    )
  );
  const bomb: BombEntity = {
    id: 'b_exit_rule',
    owner: 'player',
    ownerPlayerId: 'p1',
    gx: 3,
    gy: 3,
    px: 3 * TILE_SIZE + 24,
    py: 3 * TILE_SIZE + 24,
    range: 2,
    timerMs: 2200,
    fuseTotalMs: 2400,
    state: 'IDLE',
    vx: 0,
    vy: 0,
    passThroughOwners: ['p1'],
  };
  const width = 30;
  const height = 30;
  const inset = 2;

  // Partially exiting right (still 3px overlapping tile (3,3)): free to turn back left or go up/down
  const partialX = 4 * TILE_SIZE - inset - 3;
  const partialY = 3 * TILE_SIZE + 9;
  assert.equal(doesRectOverlapTile(partialX, partialY, width, height, 3, 3, inset), true);

  const ignoreWhileInside = new Set([bomb.id]);
  const reverseStep = movePlayerWithCornerAssist({
    tiles: grid,
    x: partialX,
    y: partialY,
    width,
    height,
    dx: -1,
    dy: 0,
    stepPx: 6,
    assistMarginPx: 20,
    bombs: [bomb],
    ignoreBombIds: ignoreWhileInside,
  });
  assert.equal(reverseStep.moved, true);
  assert.ok(reverseStep.x < partialX, 'While still inside bomb tile, player can flee back across it');

  const turnUpStep = movePlayerWithCornerAssist({
    tiles: grid,
    x: partialX,
    y: partialY,
    width,
    height,
    dx: 0,
    dy: -1,
    stepPx: 6,
    assistMarginPx: 20,
    bombs: [bomb],
    ignoreBombIds: ignoreWhileInside,
  });
  assert.equal(turnUpStep.moved, true);
  assert.ok(turnUpStep.y < partialY, 'While still inside bomb tile, player can turn up freely');

  // Completely exited tile (3,3) into (4,3): bomb now acts as a solid wall
  const exitedX = 4 * TILE_SIZE - inset;
  assert.equal(doesRectOverlapTile(exitedX, partialY, width, height, 3, 3, inset), false);

  const blockedLeft = movePlayerWithCornerAssist({
    tiles: grid,
    x: exitedX,
    y: partialY,
    width,
    height,
    dx: -1,
    dy: 0,
    stepPx: 6,
    assistMarginPx: 20,
    bombs: [bomb],
    ignoreBombIds: new Set<string>(),
  });
  assert.equal(blockedLeft.moved, false);
  assert.equal(blockedLeft.x, exitedX);
  assert.equal(blockedLeft.hitBomb?.id, bomb.id);

  // Adjacent open directions (up/down/right) remain unobstructed after full exit
  const fleeUpAfterExit = movePlayerWithCornerAssist({
    tiles: grid,
    x: exitedX,
    y: partialY,
    width,
    height,
    dx: 0,
    dy: -1,
    stepPx: 6,
    assistMarginPx: 20,
    bombs: [bomb],
    ignoreBombIds: new Set<string>(),
  });
  assert.equal(fleeUpAfterExit.moved, true);
  assert.ok(fleeUpAfterExit.y < partialY);
});

test('solidPropKeys block grounded movement and spawns while flyers pass over them', () => {
  const grid = makeOpenGrid(9);
  const solidProps = new Set(['4,4']);

  const groundedMove = movePlayerWithCornerAssist({
    tiles: grid,
    x: 2 * TILE_SIZE + 9,
    y: 4 * TILE_SIZE + 9,
    width: 30,
    height: 30,
    dx: 1,
    dy: 0,
    stepPx: 140,
    assistMarginPx: 6,
    bombs: [],
    ignoreBombIds: new Set(),
    solidPropKeys: solidProps,
  });
  assert.ok(groundedMove.x + 30 <= 4 * TILE_SIZE + 2, 'Grounded entity cannot enter solid prop tile (4,4)');

  assert.equal(
    canOccupyRect(grid, 4 * TILE_SIZE + 9, 4 * TILE_SIZE + 9, 30, 30, {
      canFly: false,
      solidPropKeys: solidProps,
    }),
    false
  );
  assert.equal(
    canOccupyRect(grid, 4 * TILE_SIZE + 9, 4 * TILE_SIZE + 9, 30, 30, {
      canFly: true,
      solidPropKeys: solidProps,
    }),
    true,
    'Flying entity passes overhead solid prop tile'
  );
});
