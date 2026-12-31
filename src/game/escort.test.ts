import assert from 'node:assert/strict';
import test from 'node:test';
import {
  applyDamageToEscortCaravan,
  applyEscortBombHitToHaystack,
  computeEscortWarScore,
  createEmptyEscortWarStat,
  createEscortCaravan,
  ESCORT_CARAVAN_MAX_HP,
  ESCORT_CARAVAN_STALL_MS,
  ESCORT_HAYSTACK_DESTROY_ANIM_MS,
  ESCORT_KING_MAX_HP,
  ESCORT_KING_SPEED,
  ESCORT_RAIL_ACT_TIME_MS,
  ESCORT_SWITCH_ACTIVATE_MS,
  generateEscortActMap,
  getEscortCaravanDamageStage,
  getEscortCaravanSolidRect,
  getEscortCaravanWearStage,
  getEscortHaystackBlockedKeySet,
  getEscortHaystackSolidRect,
  isTileBlockedByEscortHaystack,
  pickEscortRespawnTile,
  resolveEscortAct4Outcome,
  resolveEscortSquadDirectives,
  selectEscortKing,
  stepEscortCaravan,
  stepEscortCheckpointSwitch,
  stepEscortHaystacks,
  type EscortBotPlannerInput,
  type EscortWarStatEntry,
} from './escort';
import { CTF_CLASSES } from './ctf';
import { TILE_SIZE, TileType, type EscortActNumber, type PlayerState } from './types';

function makeActor(
  overrides: Partial<
    Pick<
      PlayerState,
      | 'id'
      | 'name'
      | 'team'
      | 'controlSlot'
      | 'ctfClassId'
      | 'x'
      | 'y'
      | 'width'
      | 'height'
      | 'isDead'
      | 'isDowned'
      | 'isEscortKing'
    >
  > & { gx?: number; gy?: number }
) {
  const gx = overrides.gx ?? 2;
  const gy = overrides.gy ?? 5;
  return {
    id: overrides.id ?? 'p1',
    name: overrides.name ?? 'Bot',
    team: overrides.team ?? 'alpha',
    controlSlot: overrides.controlSlot ?? 'ai',
    ctfClassId: overrides.ctfClassId ?? 'tactician',
    x: overrides.x ?? gx * TILE_SIZE + 8,
    y: overrides.y ?? gy * TILE_SIZE + 8,
    width: overrides.width ?? 28,
    height: overrides.height ?? 28,
    isDead: overrides.isDead ?? false,
    isDowned: overrides.isDowned ?? false,
    isEscortKing: overrides.isEscortKing ?? false,
  };
}

function makeFullSquad(
  actLayout: ReturnType<typeof generateEscortActMap>['escortLayout'],
  humanTeam: 'alpha' | 'beta' = 'alpha'
) {
  const alphas = actLayout.alphaSpawns.slice(0, 4).map((sp, i) =>
    makeActor({
      id: humanTeam === 'alpha' && i === 0 ? 'p1' : `a${i}`,
      name: humanTeam === 'alpha' && i === 0 ? 'J1' : `Esc${i}`,
      team: 'alpha',
      controlSlot: humanTeam === 'alpha' && i === 0 ? 'local1' : 'ai',
      gx: sp.x,
      gy: sp.y,
    })
  );
  const betas = actLayout.betaSpawns.slice(0, 4).map((sp, i) =>
    makeActor({
      id: humanTeam === 'beta' && i === 0 ? 'p1' : `b${i}`,
      name: humanTeam === 'beta' && i === 0 ? 'J1' : `Def${i}`,
      team: 'beta',
      controlSlot: humanTeam === 'beta' && i === 0 ? 'local1' : 'ai',
      gx: sp.x,
      gy: sp.y,
    })
  );
  return [...alphas, ...betas];
}

test('generateEscortActMap builds valid linked boards for all 5 acts', () => {
  const acts: EscortActNumber[] = [1, 2, 3, 4, 5];
  for (const act of acts) {
    const map = generateEscortActMap({ act, seed: `test-act-${act}` });
    assert.ok(map.tiles.length >= 11, `act ${act} height`);
    assert.ok(map.tiles[0].length >= 15, `act ${act} width`);
    assert.ok(map.escortLayout.alphaSpawns.length >= 4, `act ${act} alpha spawns`);
    assert.ok(map.escortLayout.betaSpawns.length >= 4, `act ${act} beta spawns`);

    // Every spawn & mage point must be non-wall
    assert.ok(map.escortLayout.mageSpawnPoints.length >= 4, `act ${act} should have >=4 mage spawns`);
    for (const sp of [
      ...map.escortLayout.alphaSpawns,
      ...map.escortLayout.betaSpawns,
      ...map.escortLayout.mageSpawnPoints,
    ]) {
      assert.notEqual(map.tiles[sp.y]?.[sp.x], TileType.WALL, `act ${act} spawn ${sp.x},${sp.y} inside wall`);
    }

    if (act <= 3) {
      assert.ok(map.escortLayout.route.length >= 10, `act ${act} rail route`);
      assert.ok(map.escortLayout.exitTile !== null, `act ${act} exit tile`);
      assert.ok((map.rails?.length ?? 0) >= map.escortLayout.route.length - 1, `act ${act} rail segments`);
      const exitTile = map.escortLayout.exitTile!;
      for (const bsp of map.escortLayout.betaSpawns) {
        const dist = Math.hypot(bsp.x - exitTile.x, bsp.y - exitTile.y);
        assert.ok(dist >= 4, `act ${act} defender spawn (${bsp.x},${bsp.y}) too close to exit (${exitTile.x},${exitTile.y})`);
      }
    } else {
      assert.equal(map.escortLayout.route.length, 0, `act ${act} should have no rail route`);
      assert.equal(map.escortLayout.exitTile, null, `act ${act} should have no exit tile`);
    }

    if (act === 2) {
      assert.ok(map.escortLayout.checkpointSwitch !== null, 'act 2 must include checkpointSwitch');
      assert.equal(map.escortLayout.checkpointSwitch?.status, 'locked');
      assert.ok(map.escortLayout.switchRailGateTile !== null, 'act 2 must include rail gate');
    }

    if (act === 3) {
      // Confirm bridge water & open top/bottom rear-infiltration corridors exist
      let waterCount = 0;
      for (const row of map.floorTiles ?? []) {
        for (const cell of row) {
          if (cell === 'pathFill_9') waterCount++;
        }
      }
      let bridgeCount = 0;
      for (const row of map.platformOverlays ?? []) {
        for (const cell of row) {
          if (cell?.startsWith('pathBridge')) bridgeCount++;
        }
      }
      assert.ok(waterCount > 0, 'act 3 should feature water canal');
      assert.ok(bridgeCount > 0, 'act 3 should feature bridge planks');
    }
  }
});

test('caravan advances when pushed, stops when contested/blocked/locked, and takes blast damage with stages', () => {
  const map = generateEscortActMap({ act: 2, seed: 'caravan-test' });
  const caravan = createEscortCaravan(map.escortLayout.route, ESCORT_CARAVAN_MAX_HP, ESCORT_CARAVAN_MAX_HP);
  const startX = caravan.x;

  // Clear route blocks for pure movement test
  for (const pt of map.escortLayout.route) {
    if (map.tiles[pt.y]?.[pt.x] === TileType.BLOCK) {
      map.tiles[pt.y][pt.x] = TileType.EMPTY;
    }
  }

  const escortAtCaravan = makeActor({ id: 'a0', team: 'alpha', gx: caravan.gx, gy: caravan.gy });
  const defenderAtCaravan = makeActor({ id: 'b0', team: 'beta', gx: caravan.gx, gy: caravan.gy });

  // Pushed uncontested -> advances
  stepEscortCaravan({
    caravan,
    route: map.escortLayout.route,
    tiles: map.tiles,
    players: [escortAtCaravan],
    checkpointSwitch: null,
    switchRailGateTile: null,
    dtMs: 400,
  });
  assert.ok(caravan.x > startX || caravan.progress > 0, 'caravan should advance when pushed by escort');
  assert.equal(caravan.speedRatio, 0.85);

  // Contested by defender -> halts
  const prevProgress = caravan.progress;
  stepEscortCaravan({
    caravan,
    route: map.escortLayout.route,
    tiles: map.tiles,
    players: [escortAtCaravan, defenderAtCaravan],
    checkpointSwitch: null,
    switchRailGateTile: null,
    dtMs: 400,
  });
  assert.equal(caravan.progress, prevProgress, 'caravan should stop when contested by defender');
  assert.equal(caravan.speedRatio, 0);

  // Blocked by destructible block immediately ahead on route
  const nextPt =
    map.escortLayout.route[Math.min(map.escortLayout.route.length - 1, Math.floor(caravan.routeIndex) + 1)];
  map.tiles[nextPt.y][nextPt.x] = TileType.BLOCK;
  stepEscortCaravan({
    caravan,
    route: map.escortLayout.route,
    tiles: map.tiles,
    players: [escortAtCaravan],
    checkpointSwitch: null,
    switchRailGateTile: null,
    dtMs: 400,
  });
  assert.equal(caravan.blockedByBlock, true, 'caravan should detect blocking destructible crate');
  map.tiles[nextPt.y][nextPt.x] = TileType.EMPTY;

  // Caravan is indestructible (infinite HP), accumulates visual wear stages, and stalls briefly when hit
  assert.equal(getEscortCaravanWearStage(0), 0);
  assert.equal(getEscortCaravanWearStage(2), 0);
  assert.equal(getEscortCaravanWearStage(3), 1);
  assert.equal(getEscortCaravanWearStage(7), 2);
  assert.equal(getEscortCaravanWearStage(12), 3);

  const hit1 = applyDamageToEscortCaravan(caravan, 1);
  assert.equal(hit1.hit, true);
  assert.equal(hit1.destroyed, false);
  assert.equal(caravan.hp, ESCORT_CARAVAN_MAX_HP);
  assert.equal(caravan.wearHits, 1);
  assert.ok((caravan.stallTimerMs ?? 0) >= ESCORT_CARAVAN_STALL_MS);

  // While invulnerable, immediate hit is ignored
  const hitBlocked = applyDamageToEscortCaravan(caravan, 1);
  assert.equal(hitBlocked.hit, false);

  // Massive hit still never destroys the caravan
  caravan.invulnMs = 0;
  const hitHeavy = applyDamageToEscortCaravan(caravan, 999);
  assert.equal(hitHeavy.hit, true);
  assert.equal(hitHeavy.destroyed, false);
  assert.equal(caravan.hp, ESCORT_CARAVAN_MAX_HP);
  assert.equal(getEscortCaravanWearStage(caravan.wearHits ?? 0), 3);

  // Rail acts provide enough time budget to battle through mages, barricades, and defenders
  assert.ok(ESCORT_RAIL_ACT_TIME_MS >= 140_000, `expected generous rail act time, got ${ESCORT_RAIL_ACT_TIME_MS}`);

  // While stalled, caravan advances slower than normal speedRatio (0.85) without freezing
  stepEscortCaravan({
    caravan,
    route: map.escortLayout.route,
    tiles: map.tiles,
    players: [escortAtCaravan],
    checkpointSwitch: null,
    switchRailGateTile: null,
    dtMs: 200,
  });
  assert.ok(caravan.speedRatio > 0.3 && caravan.speedRatio < 0.5, `expected stalled slow speed, got ${caravan.speedRatio}`);

  // Caravan continues advancing even if hp were ever forced to 0
  const savedHp = caravan.hp;
  caravan.hp = 0;
  caravan.stallTimerMs = 0;
  stepEscortCaravan({
    caravan,
    route: map.escortLayout.route,
    tiles: map.tiles,
    players: [escortAtCaravan],
    checkpointSwitch: null,
    switchRailGateTile: null,
    dtMs: 200,
  });
  assert.ok(caravan.speedRatio > 0.7, 'caravan must keep moving regardless of hp value');
  caravan.hp = savedHp;

  // Solid rect orientation & push-out against overlapping actor
  const hRect = getEscortCaravanSolidRect({ x: 200, y: 200, dir: 'right' });
  const vRect = getEscortCaravanSolidRect({ x: 200, y: 200, dir: 'down' });
  assert.ok(hRect.width > hRect.height);
  assert.ok(vRect.height > vRect.width);

  const overlapping = makeActor({
    id: 'a9',
    team: 'alpha',
    x: caravan.x - 10,
    y: caravan.y - 10,
  });
  stepEscortCaravan({
    caravan,
    route: map.escortLayout.route,
    tiles: map.tiles,
    players: [overlapping],
    checkpointSwitch: null,
    switchRailGateTile: null,
    dtMs: 100,
  });
  const cRect = getEscortCaravanSolidRect(caravan);
  const stillOverlaps =
    overlapping.x < cRect.x + cRect.width &&
    overlapping.x + overlapping.width > cRect.x &&
    overlapping.y < cRect.y + cRect.height &&
    overlapping.y + overlapping.height > cRect.y;
  assert.equal(stillOverlaps, false, 'overlapping player should be pushed outside solid caravan rect');

  // Legacy damage stage helper still behaves cleanly
  assert.equal(getEscortCaravanDamageStage(24, 24), 0);
  assert.equal(getEscortCaravanDamageStage(4, 24), 3);

  // Defender respawn selects from the bastions farthest from the caravan
  const nearCaravanSpawns = [
    { x: caravan.gx + 1, y: caravan.gy },
    { x: caravan.gx + 2, y: caravan.gy + 1 },
    { x: caravan.gx + 10, y: 2 },
    { x: caravan.gx + 9, y: 10 },
  ];
  const chosenBeta = pickEscortRespawnTile({
    team: 'beta',
    slotIdx: 0,
    baseSpawns: nearCaravanSpawns,
    caravan,
  });
  assert.ok(
    Math.hypot(chosenBeta.x - caravan.gx, chosenBeta.y - caravan.gy) >= 8,
    `expected defender respawn farthest from caravan, got (${chosenBeta.x},${chosenBeta.y})`
  );
});

test('Act II checkpoint switch progresses when uncontested and stalls when defender blocks', () => {
  const map = generateEscortActMap({ act: 2, seed: 'switch-test' });
  const sw = map.escortLayout.checkpointSwitch!;
  assert.equal(sw.status, 'locked');

  const escort = makeActor({ id: 'a1', team: 'alpha', gx: sw.gx, gy: sw.gy });
  const defender = makeActor({ id: 'b1', team: 'beta', gx: sw.gx, gy: sw.gy });

  // Halfway activation
  const r1 = stepEscortCheckpointSwitch({
    checkpointSwitch: sw,
    players: [escort],
    dtMs: ESCORT_SWITCH_ACTIVATE_MS * 0.5,
  });
  assert.equal(r1.justActivated, false);
  assert.equal(sw.status, 'activating');
  assert.ok(sw.progress > 0.45 && sw.progress < 0.6);

  // Defender contests -> progress does not advance
  const pBefore = sw.progress;
  stepEscortCheckpointSwitch({
    checkpointSwitch: sw,
    players: [escort, defender],
    dtMs: 1200,
  });
  assert.equal(sw.progress, pBefore);

  // Complete activation
  const r2 = stepEscortCheckpointSwitch({
    checkpointSwitch: sw,
    players: [escort],
    dtMs: ESCORT_SWITCH_ACTIVATE_MS * 0.6,
  });
  assert.equal(r2.justActivated, true);
  assert.equal(sw.status, 'active');
  assert.equal(sw.progress, 1);
});

test('selectEscortKing always crowns the top Defender (beta) as Rey Minero even if an Escolta has higher war score', () => {
  const players = [
    makeActor({ id: 'p1', name: 'J1', team: 'alpha' }),
    makeActor({ id: 'b1', name: 'Bastión', team: 'beta' }),
    makeActor({ id: 'b2', name: 'Viper', team: 'beta' }),
    makeActor({ id: 'a2', name: 'Muro', team: 'alpha' }),
  ];
  const warStats: Record<string, EscortWarStatEntry> = {
    p1: { ...createEmptyEscortWarStat(), kills: 20, objectiveSec: 50 },
    b1: { ...createEmptyEscortWarStat(), kills: 2, caravanDamageDealt: 1 },
    b2: { ...createEmptyEscortWarStat(), kills: 5, caravanDamageDealt: 4, act4SurvivalBonus: 1 },
    a2: { ...createEmptyEscortWarStat(), kills: 15, switchProgress: 1 },
  };
  assert.ok(computeEscortWarScore(warStats.p1) > computeEscortWarScore(warStats.b2));
  assert.ok(computeEscortWarScore(warStats.b2) > computeEscortWarScore(warStats.b1));
  const king = selectEscortKing(players, warStats);
  assert.equal(king.playerId, 'b2');
  assert.equal(king.team, 'beta');
  assert.equal(king.maxHp, ESCORT_KING_MAX_HP);
  assert.equal(king.hp, ESCORT_KING_MAX_HP);
});

test('resolveEscortAct4Outcome ends match if Defenders win and advances to Act V only when Defenders lose', () => {
  const players = [
    makeActor({ id: 'a0', team: 'alpha' }),
    makeActor({ id: 'b0', team: 'beta' }),
  ];
  const equalStats: Record<string, EscortWarStatEntry> = {
    a0: createEmptyEscortWarStat(),
    b0: createEmptyEscortWarStat(),
  };

  // Defenders win on kills -> match ends immediately (no Act V)
  const defWin = resolveEscortAct4Outcome({
    act4Scores: { alpha: 3, beta: 5 },
    players,
    warStats: equalStats,
  });
  assert.equal(defWin.winner, 'beta');
  assert.equal(defWin.advanceToAct5, false);

  // Escoltas win on kills (Defenders lose) -> advance to Act V (Rey Minero)
  const defLose = resolveEscortAct4Outcome({
    act4Scores: { alpha: 6, beta: 4 },
    players,
    warStats: equalStats,
  });
  assert.equal(defLose.winner, 'alpha');
  assert.equal(defLose.advanceToAct5, true);

  // Tied kills, Defenders ahead in war score -> Defenders win (no Act V)
  const tieDefWin = resolveEscortAct4Outcome({
    act4Scores: { alpha: 4, beta: 4 },
    players,
    warStats: {
      a0: { ...createEmptyEscortWarStat(), kills: 1 },
      b0: { ...createEmptyEscortWarStat(), kills: 4, caravanDamageDealt: 3 },
    },
  });
  assert.equal(tieDefWin.winner, 'beta');
  assert.equal(tieDefWin.advanceToAct5, false);
  assert.equal(tieDefWin.reason, 'war_score');

  // Tied kills & equal war score -> advance to Act V so the war resolves decisively
  const fullTie = resolveEscortAct4Outcome({
    act4Scores: { alpha: 4, beta: 4 },
    players,
    warStats: equalStats,
  });
  assert.equal(fullTie.advanceToAct5, true);
  assert.equal(fullTie.reason, 'tiebreaker');
});

test('Act I bot AI assigns distinct ambush & escort roles and yields when human pushes', () => {
  const map = generateEscortActMap({ act: 1, seed: 'ai-act1' });
  const caravan = createEscortCaravan(map.escortLayout.route, ESCORT_CARAVAN_MAX_HP, ESCORT_CARAVAN_MAX_HP);
  const players = makeFullSquad(map.escortLayout, 'alpha');

  // Put human player on caravan to trigger slot yielding
  players[0].x = caravan.x - 14;
  players[0].y = caravan.y - 14;

  const input: EscortBotPlannerInput = {
    act: 1,
    phase: 'playing',
    players,
    caravan,
    route: map.escortLayout.route,
    checkpointSwitch: null,
    king: null,
    tiles: map.tiles,
    mapWidth: map.tiles[0].length,
    mapHeight: map.tiles.length,
    actElapsedMs: 5000,
  };
  const directives = resolveEscortSquadDirectives(input);

  const alphaRoles = ['a1', 'a2', 'a3'].map((id) => directives.get(id)?.role);
  const betaRoles = ['b0', 'b1', 'b2', 'b3'].map((id) => directives.get(id)?.role);

  assert.ok(alphaRoles.includes('vanguard'), `expected vanguard in ${alphaRoles}`);
  assert.ok(alphaRoles.includes('caravan_escort'), `expected caravan_escort in ${alphaRoles}`);
  assert.ok(alphaRoles.includes('flanker'), `expected flanker in ${alphaRoles}`);
  assert.ok(betaRoles.includes('front_blocker'), `expected front_blocker in ${betaRoles}`);
  assert.ok(betaRoles.includes('ambusher'), `expected ambusher in ${betaRoles}`);
  assert.ok(betaRoles.includes('caravan_saboteur'), `expected caravan_saboteur in ${betaRoles}`);
});

test('Act II bot AI assigns switch activator/guards when locked, yields to human on switch, and shifts once active', () => {
  const map = generateEscortActMap({ act: 2, seed: 'ai-act2' });
  const caravan = createEscortCaravan(map.escortLayout.route, ESCORT_CARAVAN_MAX_HP, ESCORT_CARAVAN_MAX_HP);
  const sw = map.escortLayout.checkpointSwitch!;
  const players = makeFullSquad(map.escortLayout, 'alpha');

  // 1) Switch locked, human NOT at switch -> bots assign switch_activator + defenders assign chamber_defender
  const lockedDirs = resolveEscortSquadDirectives({
    act: 2,
    phase: 'playing',
    players,
    caravan,
    route: map.escortLayout.route,
    checkpointSwitch: sw,
    king: null,
    tiles: map.tiles,
    mapWidth: map.tiles[0].length,
    mapHeight: map.tiles.length,
    actElapsedMs: 4000,
  });
  const alphaLockedRoles = ['a1', 'a2', 'a3'].map((id) => lockedDirs.get(id)?.role);
  const betaLockedRoles = ['b0', 'b1', 'b2', 'b3'].map((id) => lockedDirs.get(id)?.role);
  assert.ok(alphaLockedRoles.includes('switch_activator'), `expected switch_activator in ${alphaLockedRoles}`);
  assert.ok(betaLockedRoles.includes('chamber_defender'), `expected chamber_defender in ${betaLockedRoles}`);
  assert.ok(betaLockedRoles.includes('interdictor'), `expected interdictor in ${betaLockedRoles}`);

  // 2) Switch activator dies -> another surviving bot takes over dynamically
  const activatorId = ['a1', 'a2', 'a3'].find((id) => lockedDirs.get(id)?.role === 'switch_activator')!;
  const withDeadActivator = players.map((p) => (p.id === activatorId ? { ...p, isDead: true } : p));
  const reassignedDirs = resolveEscortSquadDirectives({
    act: 2,
    phase: 'playing',
    players: withDeadActivator,
    caravan,
    route: map.escortLayout.route,
    checkpointSwitch: sw,
    king: null,
    tiles: map.tiles,
    mapWidth: map.tiles[0].length,
    mapHeight: map.tiles.length,
    actElapsedMs: 5000,
  });
  const aliveAlphaRoles = ['a1', 'a2', 'a3']
    .filter((id) => id !== activatorId)
    .map((id) => reassignedDirs.get(id)?.role);
  assert.ok(
    aliveAlphaRoles.includes('switch_activator'),
    `expected switch_activator reassigned dynamically in ${aliveAlphaRoles}`
  );

  // 3) Switch becomes active -> bots pivot back to push / block caravan roles
  sw.status = 'active';
  sw.progress = 1;
  const activeDirs = resolveEscortSquadDirectives({
    act: 2,
    phase: 'playing',
    players,
    caravan,
    route: map.escortLayout.route,
    checkpointSwitch: sw,
    king: null,
    tiles: map.tiles,
    mapWidth: map.tiles[0].length,
    mapHeight: map.tiles.length,
    actElapsedMs: 12000,
  });
  const alphaActiveRoles = ['a1', 'a2', 'a3'].map((id) => activeDirs.get(id)?.role);
  assert.ok(!alphaActiveRoles.includes('switch_activator'), 'should stop assigning switch_activator once active');
  assert.ok(alphaActiveRoles.includes('vanguard') || alphaActiveRoles.includes('caravan_escort'));
});

test('Act III bot AI sends a defender Rear Infiltrator behind the caravan and Escolta Rear Escort responds', () => {
  const map = generateEscortActMap({ act: 3, seed: 'ai-act3' });
  const caravan = createEscortCaravan(map.escortLayout.route, ESCORT_CARAVAN_MAX_HP, ESCORT_CARAVAN_MAX_HP);
  // Advance caravan partway across bridge
  const midIdx = Math.floor(map.escortLayout.route.length * 0.55);
  caravan.routeIndex = midIdx;
  caravan.gx = map.escortLayout.route[midIdx].x;
  caravan.gy = map.escortLayout.route[midIdx].y;
  caravan.x = (caravan.gx + 0.5) * TILE_SIZE;
  caravan.y = (caravan.gy + 0.5) * TILE_SIZE;

  const players = makeFullSquad(map.escortLayout, 'alpha');
  // Place b1 sneaking behind the caravan
  const b1 = players.find((p) => p.id === 'b1')!;
  b1.x = Math.max(TILE_SIZE, caravan.x - 3 * TILE_SIZE);
  b1.y = caravan.y;

  const dirs = resolveEscortSquadDirectives({
    act: 3,
    phase: 'playing',
    players,
    caravan,
    route: map.escortLayout.route,
    checkpointSwitch: null,
    king: null,
    tiles: map.tiles,
    mapWidth: map.tiles[0].length,
    mapHeight: map.tiles.length,
    actElapsedMs: 10000,
  });

  const alphaRoles = ['a1', 'a2', 'a3'].map((id) => dirs.get(id)?.role);
  const betaRoles = ['b0', 'b1', 'b2', 'b3'].map((id) => dirs.get(id)?.role);
  assert.ok(betaRoles.includes('rear_infiltrator'), `expected rear_infiltrator in ${betaRoles}`);
  assert.ok(betaRoles.includes('bridge_line'), `expected bridge_line in ${betaRoles}`);
  assert.ok(alphaRoles.includes('rear_escort'), `expected rear_escort in ${alphaRoles}`);
  assert.ok(alphaRoles.includes('breacher'), `expected breacher in ${alphaRoles}`);
});

test('Act IV and Act V bot AI focus on MVP war duels and King protection vs focused King hunters', () => {
  const map4 = generateEscortActMap({ act: 4, seed: 'ai-act4' });
  const players4 = makeFullSquad(map4.escortLayout, 'alpha');
  const dirs4 = resolveEscortSquadDirectives({
    act: 4,
    phase: 'playing',
    players: players4,
    caravan: null,
    route: [],
    checkpointSwitch: null,
    king: null,
    warStats: {
      b0: { ...createEmptyEscortWarStat(), kills: 8 },
    },
    tiles: map4.tiles,
    mapWidth: map4.tiles[0].length,
    mapHeight: map4.tiles.length,
    actElapsedMs: 15000,
  });
  const act4AlphaRoles = ['a1', 'a2', 'a3'].map((id) => dirs4.get(id)?.role);
  assert.ok(
    act4AlphaRoles.some((r) => r === 'mvp_hunter' || r === 'duelist' || r === 'pincer_flanker'),
    `unexpected Act IV roles: ${act4AlphaRoles}`
  );

  // Act V: bot a1 is crowned King
  const map5 = generateEscortActMap({ act: 5, seed: 'ai-act5' });
  const players5 = makeFullSquad(map5.escortLayout, 'beta');
  // Rebuild with human on beta so a1 is a bot King
  const king = {
    playerId: 'a1',
    playerName: 'Esc1',
    team: 'alpha' as const,
    hp: ESCORT_KING_MAX_HP,
    maxHp: ESCORT_KING_MAX_HP,
    alive: true,
  };
  const withKing = players5.map((p) => (p.id === 'a1' ? { ...p, isEscortKing: true, controlSlot: 'ai' as const } : p));
  const dirs5 = resolveEscortSquadDirectives({
    act: 5,
    phase: 'playing',
    players: withKing,
    caravan: null,
    route: [],
    checkpointSwitch: null,
    king,
    tiles: map5.tiles,
    mapWidth: map5.tiles[0].length,
    mapHeight: map5.tiles.length,
    actElapsedMs: 8000,
  });

  assert.equal(dirs5.get('a1')?.role, 'king_evasive');
  assert.equal(dirs5.get('a1')?.evadeMode, true);
  const guardRoles = ['a0', 'a2', 'a3']
    .map((id) => dirs5.get(id)?.role)
    .filter(Boolean);
  assert.ok(
    guardRoles.every((r) => r === 'royal_guard' || r === 'royal_interceptor'),
    `expected royal guards/interceptors, got ${guardRoles}`
  );
  const hunterDirs = ['b1', 'b2', 'b3'].map((id) => dirs5.get(id)).filter(Boolean);
  assert.ok(
    hunterDirs.every((d) => d?.prioritizeKingId === 'a1' && (d.role === 'king_hunter' || d.role === 'king_flanker')),
    `expected all defender bots focusing King a1`
  );
  // Revealed King picks an interior tile rather than hugging a map corner
  const kingTarget = dirs5.get('a1')?.targetTile;
  assert.ok(kingTarget, 'revealed King must have targetTile');
  assert.ok(
    kingTarget.x >= 3 &&
      kingTarget.x <= map5.tiles[0].length - 4 &&
      kingTarget.y >= 3 &&
      kingTarget.y <= map5.tiles.length - 4,
    `expected King target inside interior safe area, got (${kingTarget.x},${kingTarget.y})`
  );
});

test('Act V stays sealed by destructible crates and hides the Miner King until discovered', () => {
  const map5 = generateEscortActMap({ act: 5, seed: 'ambush-act5' });
  const w = map5.tiles[0].length;
  const h = map5.tiles.length;

  // Verify no open walkable path exists between alphaSpawns[0] and betaSpawns[0] without bombing crates
  const visited = new Set<string>();
  const q = [map5.escortLayout.alphaSpawns[0]];
  visited.add(`${q[0].x},${q[0].y}`);
  let reachedOtherSide = false;
  while (q.length > 0) {
    const cur = q.shift()!;
    if (cur.x === map5.escortLayout.betaSpawns[0].x && cur.y === map5.escortLayout.betaSpawns[0].y) {
      reachedOtherSide = true;
      break;
    }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      const key = `${nx},${ny}`;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h || visited.has(key)) continue;
      if (map5.tiles[ny][nx] !== TileType.EMPTY) continue;
      visited.add(key);
      q.push({ x: nx, y: ny });
    }
  }
  assert.equal(reachedOtherSide, false, 'Act V must remain sealed behind destructible crates');

  const players = makeFullSquad(map5.escortLayout, 'beta').map((p) =>
    p.id === 'a1' ? { ...p, isEscortKing: true, controlSlot: 'ai' as const } : p
  );
  const king = {
    playerId: 'a1',
    playerName: 'Minero',
    team: 'alpha' as const,
    hp: ESCORT_KING_MAX_HP,
    maxHp: ESCORT_KING_MAX_HP,
    alive: true,
  };
  const hiddenDirs = resolveEscortSquadDirectives({
    act: 5,
    phase: 'playing',
    players,
    caravan: null,
    route: [],
    checkpointSwitch: null,
    king,
    kingDiscovered: false,
    tiles: map5.tiles,
    mapWidth: w,
    mapHeight: h,
    actElapsedMs: 2500,
  });

  // King & royal subjects never bomb open crates while hidden
  for (const id of ['a0', 'a1', 'a2', 'a3']) {
    const d = hiddenDirs.get(id);
    if (d) {
      assert.equal(d.preferBombBlocks, false, `${id} must not open crates for attackers`);
    }
  }
  // Attackers do NOT know King id yet and actively breach crates
  for (const id of ['b1', 'b2', 'b3']) {
    const d = hiddenDirs.get(id);
    assert.ok(d, `expected directive for attacker ${id}`);
    assert.equal(d.prioritizeKingId, null, `attacker ${id} must not know King location before discovery`);
    assert.equal(d.preferBombBlocks, true, `attacker ${id} must breach crates while searching`);
  }
});

test('Act V arena is larger than Act IV and King speed matches Sentinels', () => {
  const map4 = generateEscortActMap({ act: 4, seed: 'size-act4' });
  const map5 = generateEscortActMap({ act: 5, seed: 'size-act5' });
  const w4 = map4.tiles[0].length;
  const h4 = map4.tiles.length;
  const w5 = map5.tiles[0].length;
  const h5 = map5.tiles.length;

  assert.ok(w5 >= 31 && h5 >= 19, `expected Act V board >= 31x19, got ${w5}x${h5}`);
  assert.ok(w5 > w4 && h5 > h4, `expected Act V (${w5}x${h5}) larger than Act IV (${w4}x${h4})`);
  assert.equal(ESCORT_KING_SPEED, CTF_CLASSES.sentinel.speed);
});

test('Act III generates two defender-protected straw haystack sectors blocking the rail route', () => {
  const map = generateEscortActMap({ act: 3, seed: 'haystack-layout' });
  const haystacks = map.escortLayout.haystacks;
  assert.equal(haystacks.length, 2, 'Act III must include exactly 2 haystack sectors');

  const [west, east] = haystacks;
  assert.equal(west.id, 'straw_west');
  assert.equal(east.id, 'straw_east');
  assert.ok(west.gx < east.gx, 'west haystack must sit before east haystack along the route');

  for (const hs of haystacks) {
    assert.equal(hs.status, 'intact');
    assert.equal(hs.blockedTiles.length, 3, `${hs.id} should block 3 vertical tiles across the gate`);
    const routeMatch = map.escortLayout.route.some((pt) => pt.x === hs.gx && pt.y === hs.gy);
    assert.equal(routeMatch, true, `${hs.id} center must sit directly on the rail route`);
    // Blocked tiles remain TileType.EMPTY in map.tiles and are enforced via solid prop keys
    for (const bt of hs.blockedTiles) {
      assert.equal(map.tiles[bt.y]?.[bt.x], TileType.EMPTY, `${hs.id} tile (${bt.x},${bt.y}) should stay EMPTY`);
      assert.equal(isTileBlockedByEscortHaystack(haystacks, bt.x, bt.y), true);
    }
    const solidRect = getEscortHaystackSolidRect(hs);
    assert.equal(solidRect.width, TILE_SIZE);
    assert.equal(solidRect.height, TILE_SIZE * 3);
  }
  assert.equal(getEscortHaystackBlockedKeySet(haystacks).size, 6);
});

test('Act III haystacks ignore defender bombs, ignite on escort hits, burn slower when defended, and collapse cleanly', () => {
  const map = generateEscortActMap({ act: 3, seed: 'haystack-combat' });
  const haystacks = map.escortLayout.haystacks;
  const west = haystacks[0];

  // Defender bomb cannot ignite or damage its own haystack
  const betaHit = applyEscortBombHitToHaystack(west, 'beta', 'b0');
  assert.equal(betaHit.hit, false);
  assert.equal(betaHit.ignoredDefender, true);
  assert.equal(west.status, 'intact');
  assert.equal(west.burnProgress, 0);

  // First escort bomb ignites haystack
  const alphaHit1 = applyEscortBombHitToHaystack(west, 'alpha', 'a0');
  assert.equal(alphaHit1.hit, true);
  assert.equal(alphaHit1.ignited, true);
  assert.equal(alphaHit1.startedDestroying, false);
  assert.equal(west.status, 'burning');
  assert.ok(west.burnProgress > 0.3 && west.burnProgress < 0.4);

  // Passive burn with NO defender near vs WITH defender standing in sector
  const burnBeforeClear = west.burnProgress;
  stepEscortHaystacks({ haystacks, players: [], dtMs: 1000 });
  const clearDelta = west.burnProgress - burnBeforeClear;
  assert.ok(clearDelta > 0.04, `expected uncontested burn delta > 0.04, got ${clearDelta}`);

  const defenderInside = makeActor({ id: 'b0', team: 'beta', gx: west.gx, gy: west.gy });
  const burnBeforeDefended = west.burnProgress;
  stepEscortHaystacks({ haystacks, players: [defenderInside], dtMs: 1000 });
  const defendedDelta = west.burnProgress - burnBeforeDefended;
  assert.equal(west.contestedByDefender, true);
  assert.ok(defendedDelta < clearDelta * 0.3, `expected defender to smother fire: ${defendedDelta} vs ${clearDelta}`);

  // Two more escort hits push burnProgress to 100% -> destroying
  applyEscortBombHitToHaystack(west, 'alpha', 'a0');
  const finalHit = applyEscortBombHitToHaystack(west, 'alpha', 'a0');
  assert.equal(finalHit.startedDestroying, true);
  assert.equal(west.status, 'destroying');

  // Partial collapse stays blocking
  stepEscortHaystacks({ haystacks, players: [], dtMs: ESCORT_HAYSTACK_DESTROY_ANIM_MS * 0.5 });
  assert.equal(west.status, 'destroying');
  assert.equal(isTileBlockedByEscortHaystack(haystacks, west.gx, west.gy), true);

  // Completing collapse destroys haystack & frees the route tiles
  const finish = stepEscortHaystacks({ haystacks, players: [], dtMs: ESCORT_HAYSTACK_DESTROY_ANIM_MS });
  assert.deepEqual(finish.newlyDestroyedIds, [west.id]);
  assert.equal(west.status, 'destroyed');
  assert.equal(isTileBlockedByEscortHaystack(haystacks, west.gx, west.gy), false);
});

test('Act III caravan halts at intact haystack, resumes when destroyed, and bots target surviving haystacks', () => {
  const map = generateEscortActMap({ act: 3, seed: 'haystack-caravan' });
  const haystacks = map.escortLayout.haystacks;
  const west = haystacks[0];
  const caravan = createEscortCaravan(map.escortLayout.route, ESCORT_CARAVAN_MAX_HP, ESCORT_CARAVAN_MAX_HP);

  // Position caravan directly before the west haystack
  const approachIdx = map.escortLayout.route.findIndex((pt) => pt.x === west.gx - 1 && pt.y === west.gy);
  assert.ok(approachIdx >= 0, 'route must include tile right before west haystack');
  caravan.routeIndex = approachIdx;
  caravan.gx = west.gx - 1;
  caravan.gy = west.gy;
  caravan.x = (caravan.gx + 0.5) * TILE_SIZE;
  caravan.y = (caravan.gy + 0.5) * TILE_SIZE;

  const escortPush = makeActor({ id: 'a0', team: 'alpha', gx: caravan.gx, gy: caravan.gy });
  const beforeProgress = caravan.progress;
  stepEscortCaravan({
    caravan,
    route: map.escortLayout.route,
    tiles: map.tiles,
    players: [escortPush],
    checkpointSwitch: null,
    switchRailGateTile: null,
    haystacks,
    dtMs: 400,
  });
  assert.equal(caravan.blockedByHaystack, true, 'caravan must halt at non-destroyed haystack');
  assert.equal(caravan.speedRatio, 0);
  assert.equal(caravan.progress, beforeProgress);

  // Destroy west haystack -> caravan can advance again
  west.status = 'destroyed';
  west.burnProgress = 1;
  west.hp = 0;
  stepEscortCaravan({
    caravan,
    route: map.escortLayout.route,
    tiles: map.tiles,
    players: [escortPush],
    checkpointSwitch: null,
    switchRailGateTile: null,
    haystacks,
    dtMs: 400,
  });
  assert.equal(Boolean(caravan.blockedByHaystack), false);
  assert.ok(caravan.speedRatio > 0.7, 'caravan should resume moving once haystack is cleared');

  // Bot directives should now focus on the remaining east haystack
  const east = haystacks[1];
  const players = makeFullSquad(map.escortLayout, 'alpha');
  const dirs = resolveEscortSquadDirectives({
    act: 3,
    phase: 'playing',
    players,
    caravan,
    route: map.escortLayout.route,
    checkpointSwitch: null,
    haystacks,
    king: null,
    tiles: map.tiles,
    mapWidth: map.tiles[0].length,
    mapHeight: map.tiles.length,
    actElapsedMs: 12000,
  });
  const alphaDirs = ['a1', 'a2', 'a3'].map((id) => dirs.get(id)).filter(Boolean);
  assert.ok(
    alphaDirs.some((d) => d?.objectiveBombTile?.x === east.gx && d?.objectiveBombTile?.y === east.gy),
    'alpha bots should target surviving east haystack with bombs'
  );
  const betaDirs = ['b0', 'b1', 'b2', 'b3'].map((id) => dirs.get(id)).filter(Boolean);
  assert.ok(
    betaDirs.some((d) => d?.role === 'bridge_line' || d?.role === 'artillery_support'),
    'beta defenders should assign sector protection roles'
  );
});
