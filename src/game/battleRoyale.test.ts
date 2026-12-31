import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BR_BOT_FOG_VISION_TILES,
  BR_CLASSIC_HEIGHT,
  BR_CLASSIC_WIDTH,
  BR_EVENT_ROTATION,
  BR_KILL_FEED_MAX,
  BR_KILL_FEED_TTL_MS,
  BR_STORM_PHASES,
  BR_TOTAL_PLAYERS,
  buildClassicBattleRoyaleArena,
  buildEliminationLoot,
  buildSupplyDropRewards,
  carveBattleRoyaleSpawns,
  computeBattleRoyaleStandings,
  computeSafeZoneCompass,
  getBattleRoyaleSpawnPoints,
  getBattleRoyaleStormDisplayPhase,
  getBrEventMeta,
  getNextSpectatorTargetId,
  getStormEscapeDirection,
  getStormPhaseProgressPct,
  getUpcomingSafeZoneRadius,
  initBattleRoyaleStorm,
  isBotSpottedInStealthBush,
  isPointOutsideSafeCircle,
  isTileInBotStormRisk,
  isTileOutsideSafeCircle,
  pickBotFlankTiles,
  pickNearbyAmbushBushTile,
  pickSafeArenaTile,
  pushKillFeedEntry,
  resolveBattleRoyaleSpawnPoints,
  resolveBattleRoyaleWinner,
  stepBattleRoyaleStorm,
  stepKillFeed,
  type BrKillFeedItem,
} from './battleRoyale';
import {
  getArenaPresetsForMode,
  isArenaPresetAllowedForMode,
  resolveArenaPresetGeneration,
} from './arenaMaps';
import { generateArcadeStage } from './dungeon';
import { generateStealthVegetationPatchProps } from './mapProps';
import { findNearestCallableRail } from './minecart';
import { getPlayerRosterBlueprint } from './modes';
import { createPetState, getPetEffectiveBonuses } from './pets';
import { TILE_SIZE, TileType, type RailSegment } from './types';

test('battleroyale roster creates 8 unique players (1 local + 7 bots)', () => {
  const roster = getPlayerRosterBlueprint({
    mode: 'battleroyale',
    p1CharacterId: 'classic',
    localP2Enabled: false,
    localP2CharacterId: 'ignis',
    otherCharacters: ['ignis', 'volt', 'titan'],
    characterName: (id) => id,
  });
  assert.equal(roster.length, BR_TOTAL_PLAYERS);
  assert.equal(roster.filter((s) => s.controlSlot === 'local1').length, 1);
  assert.equal(roster.filter((s) => s.controlSlot === 'ai').length, 7);

  const uniqueNames = new Set(roster.map((s) => s.name));
  assert.equal(uniqueNames.size, BR_TOTAL_PLAYERS);
  const uniqueIds = new Set(roster.map((s) => s.id));
  assert.equal(uniqueIds.size, BR_TOTAL_PLAYERS);
});

test('getBattleRoyaleSpawnPoints generates 8 symmetric perimeter points and carves adjacent blocks', () => {
  const w = 15;
  const h = 13;
  const spawns = getBattleRoyaleSpawnPoints(w, h);
  assert.equal(spawns.length, 8);
  const uniqueCoords = new Set(spawns.map((s) => `${s.x},${s.y}`));
  assert.equal(uniqueCoords.size, 8);

  const tiles: TileType[][] = Array.from({ length: h }, (_, y) =>
    Array.from({ length: w }, (_, x) =>
      x === 0 || y === 0 || x === w - 1 || y === h - 1 ? TileType.WALL : TileType.BLOCK
    )
  );
  carveBattleRoyaleSpawns(tiles, spawns);
  for (const sp of spawns) {
    assert.equal(tiles[sp.y][sp.x], TileType.EMPTY);
  }
});

test('stepBattleRoyaleStorm advances phases 0 -> 1 -> 2 -> 3 -> collapsed and triggers spiral collapse', () => {
  const storm = initBattleRoyaleStorm(15, 13);
  assert.equal(storm.phase, 0);
  assert.equal(storm.state, 'waiting');
  assert.equal(storm.collapseTriggered, false);

  // Wait out phase 0 -> enters phase 1 shrinking
  const r1 = stepBattleRoyaleStorm(storm, BR_STORM_PHASES[0].waitMs + 10, 8);
  assert.equal(storm.phase, 1);
  assert.equal(storm.state, 'shrinking');
  assert.equal(r1.startedShrinking, true);

  // Shrink phase 1 -> waiting
  stepBattleRoyaleStorm(storm, BR_STORM_PHASES[1].shrinkMs + 10, 6);
  assert.equal(storm.state, 'waiting');

  // Wait phase 1 -> phase 2 shrinking
  stepBattleRoyaleStorm(storm, BR_STORM_PHASES[1].waitMs + 10, 5);
  assert.equal(storm.phase, 2);
  assert.equal(storm.state, 'shrinking');

  // Shrink phase 2 -> waiting (with <= 2 alive accelerates timer to <= 8000ms)
  stepBattleRoyaleStorm(storm, BR_STORM_PHASES[2].shrinkMs + 10, 4);
  assert.equal(storm.state, 'waiting');
  stepBattleRoyaleStorm(storm, 100, 2);
  assert.ok(storm.timerMs <= 8000, `Expected accelerated timer <= 8000ms, got ${storm.timerMs}`);

  // Wait phase 2 -> phase 3 shrinking
  stepBattleRoyaleStorm(storm, storm.timerMs + 10, 2);
  assert.equal(storm.phase, 3);
  assert.equal(storm.state, 'shrinking');

  // Finish phase 3 shrinking -> triggers hybrid spiral collapse
  const finalStep = stepBattleRoyaleStorm(storm, BR_STORM_PHASES[3].shrinkMs + 10, 2);
  assert.equal(finalStep.triggeredCollapse, true);
  assert.equal(storm.collapseTriggered, true);
  assert.equal(storm.state, 'collapsed');
});

test('storm geometry helpers detect outside points/tiles and pick inward escape direction', () => {
  const storm = { centerGx: 7, centerGy: 6, currentRadiusTiles: 3 };
  assert.equal(isTileOutsideSafeCircle(storm, 7, 6), false);
  assert.equal(isTileOutsideSafeCircle(storm, 1, 1), true);
  assert.equal(isPointOutsideSafeCircle(storm, 7.5 * TILE_SIZE, 6.5 * TILE_SIZE), false);
  assert.equal(isPointOutsideSafeCircle(storm, 1.5 * TILE_SIZE, 1.5 * TILE_SIZE), true);

  const escape = getStormEscapeDirection(storm, 2, 6, () => true);
  assert.equal(escape, 'right');
});

test('supply drop rewards and elimination loot obey balance bounds', () => {
  const golden = buildSupplyDropRewards('golden_chest', () => 0.25);
  assert.equal(golden.grantsShield, true);
  assert.equal(golden.bonusAmmo, 3);
  assert.ok(golden.powerups.includes('SHIELD_UP'));

  const drop = buildSupplyDropRewards('airdrop', () => 0.5);
  assert.equal(drop.grantsShield, false);
  assert.equal(drop.bonusAmmo, 2);
  assert.equal(drop.powerups.length, 2);

  const minimalLoot = buildEliminationLoot(
    {
      maxBombs: 1,
      bombRange: 1,
      speed: 2.8,
      capabilities: [],
      bombStock: { classic: 99, pierce: 0, cryo: 0, cluster: 0, remote: 0 },
    },
    () => 0.1
  );
  assert.ok(minimalLoot.length >= 1);

  const richLoot = buildEliminationLoot({
    maxBombs: 4,
    bombRange: 4,
    speed: 4.0,
    capabilities: ['KICK', 'THROW'],
    bombStock: { classic: 99, pierce: 2, cryo: 1, cluster: 0, remote: 0 },
  });
  assert.ok(richLoot.length <= 3);
});

test('kill feed caps entries at max and expires entries over time', () => {
  const feed: BrKillFeedItem[] = [];
  let nextId = 1;
  for (let i = 0; i < 6; i++) {
    nextId = pushKillFeedEntry(feed, nextId, {
      attacker: `Bot${i}`,
      victim: `V${i}`,
      cause: 'bomb',
    });
  }
  assert.equal(feed.length, BR_KILL_FEED_MAX);
  assert.equal(feed[0].victim, 'V5');

  stepKillFeed(feed, BR_KILL_FEED_TTL_MS - 100);
  assert.equal(feed.length, BR_KILL_FEED_MAX);

  stepKillFeed(feed, 200);
  assert.equal(feed.length, 0);
});

test('standings sort strictly by survival order and resolve winner accurately', () => {
  const players = [
    { id: 'p1', name: 'P1', characterId: 'classic' as const, skinId: 'original' as const, team: 'none' as const, score: 500, kills: 2, deaths: 1, isDead: true, eliminationOrder: 2, eliminatedAtMs: 25000 },
    { id: 'p2', name: 'Kobra', characterId: 'ignis' as const, skinId: 'solar' as const, team: 'none' as const, score: 900, kills: 4, deaths: 0, isDead: false, eliminationOrder: undefined, eliminatedAtMs: undefined },
    { id: 'p3', name: 'Vex', characterId: 'volt' as const, skinId: 'neon' as const, team: 'none' as const, score: 300, kills: 1, deaths: 1, isDead: true, eliminationOrder: 1, eliminatedAtMs: 12000 },
  ];

  const standings = computeBattleRoyaleStandings(players, 40000);
  assert.deepEqual(standings.map((s) => s.id), ['p2', 'p1', 'p3']);
  assert.equal(standings[0].rank, 1);
  assert.equal(standings[1].rank, 2);
  assert.equal(standings[2].rank, 3);
  assert.equal(standings[1].survivedMs, 25000);

  const outcome = resolveBattleRoyaleWinner(players, 'p1', 40000);
  assert.equal(outcome.victory, false);
  assert.equal(outcome.winnerId, 'p2');
});

test('getNextSpectatorTargetId wraps across alive players and skips dead ones', () => {
  const players = [
    { id: 'p1', isDead: true },
    { id: 'p2', isDead: false },
    { id: 'p3', isDead: true },
    { id: 'p4', isDead: false },
  ];
  assert.equal(getNextSpectatorTargetId(players, 'p2', 1), 'p4');
  assert.equal(getNextSpectatorTargetId(players, 'p4', 1), 'p2');
  assert.equal(getNextSpectatorTargetId(players, 'p2', -1), 'p4');
  assert.equal(getNextSpectatorTargetId(players, 'p1', 1), 'p2');
  assert.equal(getNextSpectatorTargetId([{ id: 'p1', isDead: true }], 'p1', 1), null);
});

test('battleroyale arena presets resolve strictly to classic Bomberman layout', () => {
  const presets = getArenaPresetsForMode('battleroyale').map((p) => p.id);
  assert.deepEqual(presets, ['classic']);
  assert.equal(isArenaPresetAllowedForMode('classic', 'battleroyale'), true);
  assert.equal(isArenaPresetAllowedForMode('grand_wings', 'battleroyale'), false);
  assert.equal(isArenaPresetAllowedForMode('saved_custom', 'battleroyale'), false);

  for (let i = 0; i < 6; i++) {
    const resolved = resolveArenaPresetGeneration('auto', `br-seed-${i}`, 'battleroyale');
    assert.equal(resolved.connectedRooms, false);
    assert.equal(resolved.resolvedPresetId, 'classic');
  }
  const coerced = resolveArenaPresetGeneration('grand_wings', 'br-force-seed', 'battleroyale');
  assert.equal(coerced.connectedRooms, false);
  assert.equal(coerced.resolvedPresetId, 'classic');
});

test('buildClassicBattleRoyaleArena creates a 23x19 pure checkerboard map with 8 safe corridor spawns', () => {
  const arena = buildClassicBattleRoyaleArena({ seed: 'classic-br-test' });
  assert.equal(arena.width, BR_CLASSIC_WIDTH);
  assert.equal(arena.height, BR_CLASSIC_HEIGHT);
  assert.equal(arena.tiles.length, BR_CLASSIC_HEIGHT);
  assert.equal(arena.spawnPoints.length, BR_TOTAL_PLAYERS);

  let blockCount = 0;
  for (let y = 0; y < arena.height; y++) {
    for (let x = 0; x < arena.width; x++) {
      const t = arena.tiles[y][x];
      const onBorder = x === 0 || y === 0 || x === arena.width - 1 || y === arena.height - 1;
      const onPillar = x % 2 === 0 && y % 2 === 0;
      if (onBorder || onPillar) {
        assert.equal(t, TileType.WALL, `Expected WALL at (${x},${y})`);
      } else {
        assert.notEqual(t, TileType.WALL, `Unexpected interior WALL at (${x},${y})`);
        if (t === TileType.BLOCK) blockCount++;
      }
    }
  }
  assert.ok(blockCount > 60, `Expected substantial destructible blocks, got ${blockCount}`);

  const uniqueKeys = new Set<string>();
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;
  for (const sp of arena.spawnPoints) {
    assert.equal(sp.x % 2, 1, `Spawn x should be odd corridor: ${sp.x}`);
    assert.equal(sp.y % 2, 1, `Spawn y should be odd corridor: ${sp.y}`);
    assert.equal(arena.tiles[sp.y][sp.x], TileType.EMPTY, `Spawn (${sp.x},${sp.y}) must be EMPTY`);
    uniqueKeys.add(`${sp.x},${sp.y}`);

    const clearNeighbors = dirs
      .map(([dx, dy]) => ({ x: sp.x + dx, y: sp.y + dy }))
      .filter((pt) => arena.tiles[pt.y]?.[pt.x] === TileType.EMPTY);
    assert.ok(clearNeighbors.length >= 2, `Spawn (${sp.x},${sp.y}) needs at least 2 empty escape tiles`);
  }
  assert.equal(uniqueKeys.size, BR_TOTAL_PLAYERS);
});

test('resolveBattleRoyaleSpawnPoints finds 8 distinct walkable spaced spawns even when midpoints are blocked', () => {
  const w = 23;
  const h = 19;
  const tiles: TileType[][] = Array.from({ length: h }, (_, y) =>
    Array.from({ length: w }, (_, x) =>
      x === 0 || y === 0 || x === w - 1 || y === h - 1 ? TileType.WALL : TileType.EMPTY
    )
  );
  // Block perimeter midpoints with WALLs to force farthest-point placement for players 5-8
  tiles[1][Math.floor(w / 2)] = TileType.WALL;
  tiles[h - 2][Math.floor(w / 2)] = TileType.WALL;
  tiles[Math.floor(h / 2)][1] = TileType.WALL;
  tiles[Math.floor(h / 2)][w - 2] = TileType.WALL;

  const existing = [
    { x: 1, y: 1 },
    { x: w - 2, y: 1 },
    { x: 1, y: h - 2 },
    { x: w - 2, y: h - 2 },
  ];
  const spawns = resolveBattleRoyaleSpawnPoints({
    tiles,
    existingSpawns: existing,
    count: 8,
  });
  assert.equal(spawns.length, 8);
  const unique = new Set(spawns.map((s) => `${s.x},${s.y}`));
  assert.equal(unique.size, 8);
  for (const sp of spawns) {
    assert.equal(tiles[sp.y][sp.x], TileType.EMPTY);
  }
});

test('generateArcadeStage with playerCount=8 and connectedRooms builds a giant 33x33 square room board with 8 spawns and 90% tactical bush cover', () => {
  const compositions = ['central_hub', 'grand_wings', 'branching_loop', 'split_hazard', 'terraced'] as const;
  for (const comp of compositions) {
    const stage = generateArcadeStage({
      seed: `br-square-${comp}`,
      level: 1,
      isBoss: false,
      playerCount: 8,
      connectedRooms: true,
      roomComposition: comp,
      wallTheme: 'moss',
    });
    assert.equal(stage.width, 33, `${comp} should have width 33`);
    assert.equal(stage.height, 33, `${comp} should have height 33 (square)`);
    assert.equal(stage.spawnPoints.length, 8, `${comp} should have 8 spawns`);
    assert.equal(new Set(stage.spawnPoints.map((s) => `${s.x},${s.y}`)).size, 8);
    for (const sp of stage.spawnPoints) {
      assert.equal(stage.tiles[sp.y][sp.x], TileType.EMPTY);
      assert.equal(Boolean(stage.voidMask[sp.y]?.[sp.x]), false);
    }
  }

  const mossStage = generateArcadeStage({
    seed: 'br-bushes-90',
    level: 1,
    isBoss: false,
    playerCount: 8,
    connectedRooms: true,
    roomComposition: 'central_hub',
    wallTheme: 'moss',
  });
  const bushes = generateStealthVegetationPatchProps(
    {
      name: 'br-test',
      width: mossStage.width,
      height: mossStage.height,
      tiles: mossStage.tiles,
      floorTiles: mossStage.floorTiles,
      platformOverlays: mossStage.platformOverlays,
      voidMask: mossStage.voidMask,
      rails: [],
      customSpawns: mossStage.spawnPoints,
      wallTheme: 'moss',
      floorTheme: 'moss',
    },
    4242,
    {
      targetRatio: 0.9,
      maxCount: mossStage.width * mossStage.height,
      denseFill: true,
      allowCorridorsAndAllSurfaces: true,
      preferBushChance: 0.86,
      spawnClearRadius: 0,
    }
  );
  // Count valid empty dry non-spawn tiles
  let emptyTiles = 0;
  const spawnKeys = new Set(mossStage.spawnPoints.map((s) => `${s.x},${s.y}`));
  for (let gy = 1; gy < mossStage.height - 1; gy++) {
    for (let gx = 1; gx < mossStage.width - 1; gx++) {
      if (mossStage.tiles[gy][gx] !== TileType.EMPTY) continue;
      if (mossStage.voidMask[gy]?.[gx]) continue;
      if (spawnKeys.has(`${gx},${gy}`)) continue;
      emptyTiles++;
    }
  }
  const ratio = bushes.length / Math.max(1, emptyTiles);
  assert.ok(ratio >= 0.82, `Expected dense BR bush cover >= 82% of empty dry tiles, got ${(ratio * 100).toFixed(1)}%`);
  const bushCount = bushes.filter((p) => p.kind === 'bush').length;
  assert.ok(bushCount / bushes.length >= 0.7, 'Expected majority of stealth vegetation to be bushes');
});

test('battleroyale storm takes at least 180s to close and drops exclude grab/kick/throw', () => {
  const totalMs = BR_STORM_PHASES.reduce(
    (sum, p, idx) => sum + p.shrinkMs + (idx < BR_STORM_PHASES.length - 1 ? p.waitMs : 0),
    0
  );
  assert.ok(totalMs >= 180_000, `Expected storm total duration >= 180s, got ${totalMs / 1000}s`);

  const banned = new Set(['KICK', 'GRAB', 'THROW', 'HEALTH_UP']);
  for (let i = 0; i < 20; i++) {
    const r = buildSupplyDropRewards('airdrop', () => i / 20);
    for (const pid of r.powerups) {
      assert.equal(banned.has(pid), false, `Forbidden airdrop powerup in BR: ${pid}`);
    }
  }
  const elim = buildEliminationLoot({
    maxBombs: 3,
    bombRange: 3,
    speed: 3.8,
    capabilities: ['KICK', 'GRAB', 'THROW'],
    bombStock: { classic: 99, pierce: 2, cryo: 0, cluster: 0, remote: 0 },
  });
  for (const pid of elim) {
    assert.equal(banned.has(pid), false, `Forbidden elimination loot in BR: ${pid}`);
  }
});

test('BR transport-only mounts grant only speed when mounted and zero special abilities', () => {
  const pet = createPetState('crimson', 96, 96, 'right');
  pet.brTransportOnly = true;
  pet.level = 3;
  pet.mounted = true;
  pet.fleeing = false;

  const mounted = getPetEffectiveBonuses(pet);
  assert.equal(mounted.active, true);
  assert.equal(mounted.speedBonus, 0.45);
  assert.equal(mounted.maxBombsBonus, 0);
  assert.equal(mounted.bombRangeBonus, 0);
  assert.equal(mounted.visionTilesBonus, 0);
  assert.equal(mounted.grantsKick, false);
  assert.equal(mounted.magnetRadiusTiles, 0);
  assert.equal(mounted.alfaGuardOnBreak, false);

  pet.fleeing = true;
  pet.mounted = false;
  const fleeing = getPetEffectiveBonuses(pet);
  assert.equal(fleeing.active, false);
  assert.equal(fleeing.speedBonus, 0);
});

test('isTileInBotStormRisk flags shrinking storm edge proactively', () => {
  const storm = {
    centerGx: 10,
    centerGy: 10,
    phase: 1,
    state: 'shrinking' as const,
    currentRadiusTiles: 8,
    targetRadiusTiles: 4,
  };
  assert.equal(isTileInBotStormRisk(storm, 10, 10), false);
  assert.equal(isTileInBotStormRisk(storm, 16, 10), true);
  assert.equal(isTileInBotStormRisk({ ...storm, phase: 0, state: 'waiting' }, 1, 1), false);
});

test('findNearestCallableRail locates rails on or 1 tile adjacent to player or bot', () => {
  const rail: RailSegment = { gx: 5, gy: 5, kind: 'straight', connections: ['left', 'right'], elevation: 0 };
  const railMap = new Map<string, RailSegment>([['5,5', rail]]);

  const onRail = findNearestCallableRail({
    playerX: 5 * TILE_SIZE + 9,
    playerY: 5 * TILE_SIZE + 9,
    playerWidth: 30,
    playerHeight: 30,
    railMap,
  });
  assert.equal(onRail, rail);

  const adjacent = findNearestCallableRail({
    playerX: 4 * TILE_SIZE + 9,
    playerY: 5 * TILE_SIZE + 9,
    playerWidth: 30,
    playerHeight: 30,
    railMap,
  });
  assert.equal(adjacent, rail);

  const tooFar = findNearestCallableRail({
    playerX: 2 * TILE_SIZE + 9,
    playerY: 5 * TILE_SIZE + 9,
    playerWidth: 30,
    playerHeight: 30,
    railMap,
  });
  assert.equal(tooFar, null);
});

test('computeSafeZoneCompass points inward and flags storm vs safe edge accurately', () => {
  const storm = initBattleRoyaleStorm(33, 33);
  storm.currentRadiusTiles = 6;

  // Far left outside storm -> should point right (0 deg), insideSafe=false
  const outside = computeSafeZoneCompass(storm, 2.5 * TILE_SIZE, (storm.centerGy + 0.5) * TILE_SIZE);
  assert.equal(outside.insideSafe, false);
  assert.equal(outside.angleDeg, 0);
  assert.ok(outside.distanceTiles >= 7);

  // Inside near center
  const center = computeSafeZoneCompass(storm, (storm.centerGx + 0.5) * TILE_SIZE, (storm.centerGy + 0.5) * TILE_SIZE);
  assert.equal(center.insideSafe, true);
  assert.equal(center.nearEdge, false);
  assert.equal(center.distanceTiles, 0);

  // Near edge inside
  const edge = computeSafeZoneCompass(storm, (storm.centerGx - 4.5) * TILE_SIZE, (storm.centerGy + 0.5) * TILE_SIZE);
  assert.equal(edge.insideSafe, true);
  assert.equal(edge.nearEdge, true);
});

test('isBotSpottedInStealthBush hides still players inside bushes and honors dense_fog range', () => {
  assert.equal(
    isBotSpottedInStealthBush({
      observerGx: 5,
      observerGy: 5,
      targetGx: 8,
      targetGy: 5,
      targetInBush: true,
      targetRustling: false,
    }),
    false
  );
  assert.equal(
    isBotSpottedInStealthBush({
      observerGx: 5,
      observerGy: 5,
      targetGx: 6,
      targetGy: 5,
      targetInBush: true,
      targetRustling: false,
    }),
    true
  );
  assert.equal(
    isBotSpottedInStealthBush({
      observerGx: 5,
      observerGy: 5,
      targetGx: 9,
      targetGy: 5,
      targetInBush: true,
      targetRustling: true,
    }),
    true
  );
  assert.equal(
    isBotSpottedInStealthBush({
      observerGx: 5,
      observerGy: 5,
      targetGx: 11,
      targetGy: 5,
      targetInBush: false,
      targetRustling: false,
      botVisionRadiusTiles: BR_BOT_FOG_VISION_TILES,
    }),
    false
  );
});

test('tactical flank/ambush helpers prefer bushes and perpendicular lanes', () => {
  const bushKey = new Set(['12,9', '6,6']);
  const flanks = pickBotFlankTiles({
    botGx: 7,
    botGy: 10,
    hostileGx: 10,
    hostileGy: 10,
    isWalkable: (x, y) => x > 0 && y > 0 && x < 20 && y < 20,
    isBushAt: (x, y) => bushKey.has(`${x},${y}`),
  });
  assert.ok(flanks.length >= 1);
  assert.ok(flanks.every((p) => p.y !== 10), 'Flank offsets should step off the direct firing line');

  const ambush = pickNearbyAmbushBushTile({
    botGx: 5,
    botGy: 5,
    radius: 4,
    isWalkable: () => true,
    isBushAt: (x, y) => bushKey.has(`${x},${y}`),
  });
  assert.deepEqual(ambush, { x: 6, y: 6 });
});

test('BR event rotation includes dense_fog and supply_rain, and tactical_crate excludes banned powerups', () => {
  assert.ok(BR_EVENT_ROTATION.includes('dense_fog'));
  assert.ok(BR_EVENT_ROTATION.includes('supply_rain'));
  assert.ok(getBrEventMeta('dense_fog').durationMs >= 10_000);
  assert.ok(getBrEventMeta('supply_rain').durationMs >= 8_000);

  const banned = new Set(['KICK', 'GRAB', 'THROW', 'HEALTH_UP']);
  for (let i = 0; i < 15; i++) {
    const r = buildSupplyDropRewards('tactical_crate', () => i / 15);
    assert.ok(r.powerups.length >= 2);
    for (const pid of r.powerups) {
      assert.equal(banned.has(pid), false, `Forbidden tactical_crate powerup: ${pid}`);
    }
  }
});

test('BR storm preview radius, display phase numbering, and progress pct stay exact across all phases', () => {
  const storm = initBattleRoyaleStorm(33, 33, { x: 16, y: 16 });
  const initialPreview = getUpcomingSafeZoneRadius(storm);
  assert.ok(initialPreview !== null && initialPreview < storm.currentRadiusTiles);
  assert.deepEqual(getBattleRoyaleStormDisplayPhase(storm), {
    displayPhase: 1,
    maxPhases: 3,
    isWaitingNext: true,
  });
  assert.equal(getStormPhaseProgressPct(storm), 0);

  // Advance halfway through phase 0 wait
  stepBattleRoyaleStorm(storm, BR_STORM_PHASES[0].waitMs / 2, 8);
  assert.equal(getStormPhaseProgressPct(storm), 50);

  // Enter phase 1 shrinking
  stepBattleRoyaleStorm(storm, BR_STORM_PHASES[0].waitMs / 2 + 10, 8);
  assert.equal(storm.phase, 1);
  assert.equal(storm.state, 'shrinking');
  assert.deepEqual(getBattleRoyaleStormDisplayPhase(storm), {
    displayPhase: 1,
    maxPhases: 3,
    isWaitingNext: false,
  });
  assert.equal(getUpcomingSafeZoneRadius(storm), storm.targetRadiusTiles);

  // Finish phase 1 shrink -> waiting for phase 2
  stepBattleRoyaleStorm(storm, BR_STORM_PHASES[1].shrinkMs + 10, 8);
  assert.equal(storm.state, 'waiting');
  assert.deepEqual(getBattleRoyaleStormDisplayPhase(storm), {
    displayPhase: 2,
    maxPhases: 3,
    isWaitingNext: true,
  });
  const p2Preview = getUpcomingSafeZoneRadius(storm);
  assert.ok(p2Preview !== null && p2Preview < storm.currentRadiusTiles);

  // Enter phase 2 shrinking, finish, wait for 3, shrink 3, collapse
  stepBattleRoyaleStorm(storm, BR_STORM_PHASES[1].waitMs + 10, 8);
  assert.deepEqual(getBattleRoyaleStormDisplayPhase(storm), {
    displayPhase: 2,
    maxPhases: 3,
    isWaitingNext: false,
  });
  stepBattleRoyaleStorm(storm, BR_STORM_PHASES[2].shrinkMs + 10, 8);
  assert.deepEqual(getBattleRoyaleStormDisplayPhase(storm), {
    displayPhase: 3,
    maxPhases: 3,
    isWaitingNext: true,
  });
  stepBattleRoyaleStorm(storm, BR_STORM_PHASES[2].waitMs + 10, 8);
  assert.deepEqual(getBattleRoyaleStormDisplayPhase(storm), {
    displayPhase: 3,
    maxPhases: 3,
    isWaitingNext: false,
  });
  stepBattleRoyaleStorm(storm, BR_STORM_PHASES[3].shrinkMs + 10, 8);
  assert.equal(storm.state, 'collapsed');
  assert.equal(getUpcomingSafeZoneRadius(storm), null);
  assert.equal(getStormPhaseProgressPct(storm), 100);
});

test('pickSafeArenaTile excludes voidMask tiles for BR drops and meteors', () => {
  const tiles: TileType[][] = Array.from({ length: 7 }, (_, y) =>
    Array.from({ length: 7 }, (_, x) =>
      x === 0 || y === 0 || x === 6 || y === 6 ? TileType.WALL : TileType.EMPTY
    )
  );
  const voidMask: boolean[][] = Array.from({ length: 7 }, (_, y) =>
    Array.from({ length: 7 }, (_, x) => !(x === 3 && y === 3))
  );
  const storm = initBattleRoyaleStorm(7, 7, { x: 3, y: 3 });
  const picked = pickSafeArenaTile({ tiles, storm, voidMask, preferCenterBias: 0.9, rng: () => 0 });
  assert.deepEqual(picked, { x: 3, y: 3 });
});


