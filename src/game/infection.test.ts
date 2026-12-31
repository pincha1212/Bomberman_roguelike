import test from 'node:test';
import assert from 'node:assert/strict';
import {
  assessSurvivorDangerAndEscape,
  buildInfectionGreenArena,
  canPlaceBombInInfection,
  computeInfectedInterceptTile,
  computeInfectedVegForwardVisor,
  computeInfectionStandings,
  computeMultiThreatDistanceField,
  computeVegetationCoverage,
  createInfectionState,
  estimateApproximateRustleTarget,
  findBfsNextStepForInfection,
  findBfsToBreakableBlock,
  findInfectedVisibleTarget,
  findNearestRustleAlert,
  findPredictiveSafeFleeDirection,
  findSafeFleeDirectionForInfection,
  getInfectedVegForwardTileBox,
  getInfectionSpawnPoints,
  INFECTION_CONTACT_RADIUS_TILES,
  INFECTION_INFECTED_SPEED,
  INFECTION_INFECTED_VEG_FORWARD_TILES,
  INFECTION_INFECTED_VISION_RANGE_TILES,
  INFECTION_BOMB_FUSE_MS,
  INFECTION_MAP_HEIGHT,
  INFECTION_MAP_WIDTH,
  INFECTION_SURVIVOR_NEAR_HEAR_TILES,
  INFECTION_SURVIVOR_SPEED,
  INFECTION_SURVIVOR_VISION_RANGE_TILES,
  INFECTION_THREAT_MEMORY_MS,
  INFECTION_VEG_ALERT_INTERVAL_MS,
  INFECTION_VEG_MAX_COVERAGE_RATIO,
  isInfectionContactValid,
  isPointInInfectedForwardCone,
  pickCureBoxFromTiles,
  pickInfectedBoxFromTiles,
  pickVegetationSpreadTiles,
  pushRustleAlert,
  resolveInfectionPhase,
  selectInfectedExploreGoal,
  selectReachableInfectionGoal,
  shouldSurvivorHoldBushStealth,
  stepRustleAlerts,
  stepSurvivorVegetationAlert,
  type TrackedInfectedThreat,
  updateTrackedInfectedThreats,
} from './infection';
import { TILE_SIZE, TileType } from './types';
import { createPropRuntimeStates, getStealthVegetationStateAt } from './mapProps';

test('infected and survivors share equal pace with shorter visor and no bomb placement for infected', () => {
  assert.ok(INFECTION_SURVIVOR_SPEED <= 2.0, `Expected slow survivor pace, got ${INFECTION_SURVIVOR_SPEED}`);
  assert.equal(
    INFECTION_INFECTED_SPEED,
    INFECTION_SURVIVOR_SPEED,
    `Expected equal speed so infected cannot effortlessly outrun survivors, got ${INFECTION_INFECTED_SPEED} vs ${INFECTION_SURVIVOR_SPEED}`
  );
  assert.ok(INFECTION_BOMB_FUSE_MS >= 4200, `Expected long fuse >= 4200ms, got ${INFECTION_BOMB_FUSE_MS}`);
  assert.ok(INFECTION_MAP_WIDTH >= 27 && INFECTION_MAP_HEIGHT >= 21);
  assert.ok(INFECTION_INFECTED_VISION_RANGE_TILES < INFECTION_SURVIVOR_VISION_RANGE_TILES * 0.6);
  assert.equal(INFECTION_INFECTED_VEG_FORWARD_TILES, 3.0);
  assert.equal(canPlaceBombInInfection({ isInfected: true, knockdownTimerMs: 0, isDead: false }), false);
  assert.equal(canPlaceBombInInfection({ isInfected: false, knockdownTimerMs: 1200, isDead: false }), false);
  assert.equal(canPlaceBombInInfection({ isInfected: false, knockdownTimerMs: 0, isDead: false }), true);
});

test('infection phase transitions cleanly from searching_box to active to last survivor to complete', () => {
  assert.equal(resolveInfectionPhase({ infectionStarted: false, infectedCount: 0, totalCount: 8 }), 'searching_box');
  assert.equal(resolveInfectionPhase({ infectionStarted: true, infectedCount: 1, totalCount: 8 }), 'active');
  assert.equal(resolveInfectionPhase({ infectionStarted: true, infectedCount: 7, totalCount: 8 }), 'last_survivor');
  assert.equal(resolveInfectionPhase({ infectionStarted: true, infectedCount: 8, totalCount: 8 }), 'complete');
});

test('green arena builds 8 open spawns, a single hidden infected block, blocks, and initial walkable vegetation', () => {
  const arena = buildInfectionGreenArena('test-seed-1');
  assert.equal(arena.spawnPoints.length, 8);
  assert.equal(arena.tiles[arena.infectedBox.y][arena.infectedBox.x], TileType.BLOCK);
  const arenaOther = buildInfectionGreenArena('another-seed-99');
  assert.equal(arenaOther.tiles[arenaOther.infectedBox.y][arenaOther.infectedBox.x], TileType.BLOCK);
  for (const sp of arena.spawnPoints) {
    assert.equal(arena.tiles[sp.y][sp.x], TileType.EMPTY);
  }
  let blockCount = 0;
  for (const row of arena.tiles) {
    for (const t of row) if (t === TileType.BLOCK) blockCount++;
  }
  assert.ok(blockCount > 60, `Expected abundant destructible blocks, got ${blockCount}`);
  assert.ok(arena.initialProps.length >= 14, `Expected starting vegetation, got ${arena.initialProps.length}`);
  const propStates = createPropRuntimeStates(arena.initialProps);
  const initialCov = computeVegetationCoverage(arena.tiles, propStates);
  assert.ok(
    initialCov.ratio > 0.08 && initialCov.ratio < INFECTION_VEG_MAX_COVERAGE_RATIO - 0.1,
    `Expected sparse initial vegetation below max cap, got ${initialCov.ratio.toFixed(3)}`
  );
  for (const prop of arena.initialProps) {
    assert.equal(arena.tiles[prop.gy][prop.gx], TileType.EMPTY);
  }
});

test('vegetation spread respects the maximum coverage cap and never grows onto blocks or walls', () => {
  const arena = buildInfectionGreenArena('spread-seed', 15, 13);
  const propStates = createPropRuntimeStates(arena.initialProps);
  const blocked = new Set<string>();
  const picked = pickVegetationSpreadTiles({
    tiles: arena.tiles,
    propStates,
    blockedKeys: blocked,
    maxCoverageRatio: INFECTION_VEG_MAX_COVERAGE_RATIO,
    maxNewTiles: 500,
    rng: () => 0.4,
  });
  for (const p of picked) {
    assert.equal(arena.tiles[p.gy][p.gx], TileType.EMPTY);
    propStates.set(`${p.gx},${p.gy}`, {
      gx: p.gx,
      gy: p.gy,
      kind: p.kind,
      damageState: 'intact',
      rustleTimerMs: 0,
      rustleDir: 1,
      flashTimerMs: 0,
      extinguishTimerMs: 0,
    });
  }
  const after = computeVegetationCoverage(arena.tiles, propStates);
  assert.ok(
    after.ratio <= INFECTION_VEG_MAX_COVERAGE_RATIO + 0.001,
    `Expected ratio <= ${INFECTION_VEG_MAX_COVERAGE_RATIO}, got ${after.ratio}`
  );
});

test('contact contagion requires active non-knocked-down infected within contact radius', () => {
  const tileSize = 48;
  const infected = {
    x: 100,
    y: 100,
    width: 32,
    height: 32,
    isInfected: true,
    isDead: false,
    knockdownTimerMs: 0,
    invincibleTimerMs: 0,
  };
  const closeSurvivor = {
    x: 100 + tileSize * (INFECTION_CONTACT_RADIUS_TILES - 0.1),
    y: 100,
    width: 32,
    height: 32,
    isInfected: false,
    isDead: false,
    knockdownTimerMs: 0,
    isInvincible: false,
    invincibleTimerMs: 0,
  };
  assert.equal(isInfectionContactValid(infected, closeSurvivor, tileSize), true);
  assert.equal(
    isInfectionContactValid({ ...infected, knockdownTimerMs: 1000 }, closeSurvivor, tileSize),
    false
  );
  assert.equal(
    isInfectionContactValid(infected, { ...closeSurvivor, isInvincible: true, invincibleTimerMs: 500 }, tileSize),
    false
  );
  assert.equal(
    isInfectionContactValid(infected, { ...closeSurvivor, x: 400 }, tileSize),
    false
  );
});

test('rustle alerts decay over time and match nearest disturbance within hearing radius', () => {
  const state = createInfectionState(8);
  pushRustleAlert(state, 5, 5, 'p2');
  pushRustleAlert(state, 18, 15, 'p3');
  assert.equal(state.rustleAlerts.length, 2);

  const near = findNearestRustleAlert(state.rustleAlerts, 6, 6, 8);
  assert.equal(near?.sourcePlayerId, 'p2');

  const outOfRange = findNearestRustleAlert(state.rustleAlerts, 12, 12, 3);
  assert.equal(outOfRange, null);

  stepRustleAlerts(state.rustleAlerts, 4000);
  assert.equal(state.rustleAlerts.length, 0);
});

test('standings rank longest survivor first and preserve infection metrics', () => {
  const standings = computeInfectionStandings(
    [
      {
        id: 'p1',
        name: 'J1',
        characterId: 'classic',
        team: 'none',
        score: 0,
        kills: 0,
        deaths: 0,
        isInfected: true,
        infectedAtMs: 12000,
        infectionOrder: 1,
        knockdownsScored: 0,
        contagionsMade: 3,
      },
      {
        id: 'p2',
        name: 'Kobra',
        characterId: 'ignis',
        team: 'none',
        score: 0,
        kills: 0,
        deaths: 0,
        isInfected: true,
        infectedAtMs: 65000,
        infectionOrder: 8,
        knockdownsScored: 4,
        contagionsMade: 0,
      },
    ],
    65000
  );
  assert.equal(standings[0].id, 'p2');
  assert.equal(standings[0].rank, 1);
  assert.equal(standings[0].knockdownsScored, 4);
  assert.equal(standings[1].id, 'p1');
  assert.equal(standings[1].contagionsMade, 3);
});

test('BFS avoids intact blocks and finds valid corridor step around obstacles', () => {
  const tiles = [
    [1, 1, 1, 1, 1],
    [1, 0, 2, 0, 1],
    [1, 0, 0, 0, 1],
    [1, 1, 1, 1, 1],
  ] as TileType[][];
  const step = findBfsNextStepForInfection({
    tiles,
    startGx: 1,
    startGy: 1,
    goalGx: 3,
    goalGy: 1,
  });
  assert.equal(step, 'down');
});

test('8 spawn points are distinct and never sit on wall pillars', () => {
  const pts = getInfectionSpawnPoints();
  assert.equal(pts.length, 8);
  const unique = new Set(pts.map((p) => `${p.x},${p.y}`));
  assert.equal(unique.size, 8);
  for (const p of pts) {
    assert.ok(p.x % 2 === 1 && p.y % 2 === 1, `Spawn (${p.x},${p.y}) must sit on open corridor`);
  }
});

test('infected forward tile box in vegetation reveals own tile + 3 complete tiles ahead and never behind or sideways', () => {
  const maxPx = INFECTION_INFECTED_VEG_FORWARD_TILES * TILE_SIZE;
  const cx = 4.5 * TILE_SIZE;
  const cy = 4.5 * TILE_SIZE;
  const box = getInfectedVegForwardTileBox(cx, cy, 'right', TILE_SIZE, 3);
  assert.equal(box.minGx, 4);
  assert.equal(box.maxGx, 7);
  assert.equal(box.minGy, 4);
  assert.equal(box.maxGy, 4);
  assert.equal(box.width, 4 * TILE_SIZE);
  assert.equal(box.height, TILE_SIZE);

  // Ahead within 3 complete tiles -> visible
  assert.equal(
    isPointInInfectedForwardCone({
      originX: cx,
      originY: cy,
      dir: 'right',
      targetX: 7.4 * TILE_SIZE,
      targetY: cy,
      maxDistPx: maxPx,
    }),
    true
  );
  // Ahead beyond 3 tiles (4 tiles ahead) -> hidden
  assert.equal(
    isPointInInfectedForwardCone({
      originX: cx,
      originY: cy,
      dir: 'right',
      targetX: 8.2 * TILE_SIZE,
      targetY: cy,
      maxDistPx: maxPx,
    }),
    false
  );
  // Sideways (1 tile away) -> hidden
  assert.equal(
    isPointInInfectedForwardCone({
      originX: cx,
      originY: cy,
      dir: 'right',
      targetX: cx,
      targetY: cy + TILE_SIZE,
      maxDistPx: maxPx,
    }),
    false
  );
  // Behind (1 tile away) -> hidden
  assert.equal(
    isPointInInfectedForwardCone({
      originX: cx,
      originY: cy,
      dir: 'right',
      targetX: cx - TILE_SIZE,
      targetY: cy,
      maxDistPx: maxPx,
    }),
    false
  );
});

test('findBfsToBreakableBlock navigates toward safe block spots with verified escape routes', () => {
  const tiles = [
    [1, 1, 1, 1, 1, 1],
    [1, 0, 0, 0, 2, 1],
    [1, 0, 1, 0, 1, 1],
    [1, 0, 0, 0, 0, 1],
    [1, 1, 1, 1, 1, 1],
  ] as TileType[][];
  const plan = findBfsToBreakableBlock({
    tiles,
    startGx: 1,
    startGy: 3,
    bombRange: 2,
  });
  assert.ok(plan.nextDir !== null);
  assert.equal(plan.targetGx, 3);
  assert.equal(plan.targetGy, 1);

  const picked = pickInfectedBoxFromTiles(tiles, () => 0);
  assert.equal(picked.x, 4);
  assert.equal(picked.y, 1);
});

test('infected vegetation visor scales reach progressively by vegetation count (3+ -> 3, 2 -> 2, 1 -> 1)', () => {
  const tiles = Array.from({ length: 9 }, (_, gy) =>
    Array.from({ length: 11 }, (__, gx) =>
      gx === 0 || gy === 0 || gx === 10 || gy === 8 ? TileType.WALL : TileType.EMPTY
    )
  );
  const cx = 2.5 * TILE_SIZE;
  const cy = 4.5 * TILE_SIZE;

  // 1 vegetation tile (isolated bush at (2,4)) -> reach drops to 1 tile ahead
  const props1 = createPropRuntimeStates([{ gx: 2, gy: 4, kind: 'bush' }]);
  const visor1 = computeInfectedVegForwardVisor({
    originX: cx,
    originY: cy,
    dir: 'right',
    tiles,
    propStates: props1,
    tileSize: TILE_SIZE,
  });
  assert.equal(visor1.vegTilesInFov, 1);
  assert.equal(visor1.forwardTiles, 1);
  assert.equal(
    isPointInInfectedForwardCone({
      originX: cx,
      originY: cy,
      dir: 'right',
      targetX: 3.5 * TILE_SIZE,
      targetY: cy,
      maxDistPx: INFECTION_INFECTED_VEG_FORWARD_TILES * TILE_SIZE,
      tiles,
      propStates: props1,
    }),
    true
  );
  assert.equal(
    isPointInInfectedForwardCone({
      originX: cx,
      originY: cy,
      dir: 'right',
      targetX: 4.5 * TILE_SIZE,
      targetY: cy,
      maxDistPx: INFECTION_INFECTED_VEG_FORWARD_TILES * TILE_SIZE,
      tiles,
      propStates: props1,
    }),
    false
  );

  // 2 vegetation tiles -> reach drops to 2 tiles ahead
  const props2 = createPropRuntimeStates([
    { gx: 2, gy: 4, kind: 'bush' },
    { gx: 3, gy: 4, kind: 'fern_cluster' },
  ]);
  const visor2 = computeInfectedVegForwardVisor({
    originX: cx,
    originY: cy,
    dir: 'right',
    tiles,
    propStates: props2,
    tileSize: TILE_SIZE,
  });
  assert.equal(visor2.vegTilesInFov, 2);
  assert.equal(visor2.forwardTiles, 2);
  assert.equal(
    isPointInInfectedForwardCone({
      originX: cx,
      originY: cy,
      dir: 'right',
      targetX: 4.5 * TILE_SIZE,
      targetY: cy,
      maxDistPx: INFECTION_INFECTED_VEG_FORWARD_TILES * TILE_SIZE,
      tiles,
      propStates: props2,
    }),
    true
  );
  assert.equal(
    isPointInInfectedForwardCone({
      originX: cx,
      originY: cy,
      dir: 'right',
      targetX: 5.5 * TILE_SIZE,
      targetY: cy,
      maxDistPx: INFECTION_INFECTED_VEG_FORWARD_TILES * TILE_SIZE,
      tiles,
      propStates: props2,
    }),
    false
  );

  // 3 or more vegetation tiles -> keeps full 3-tile forward reach
  const props3 = createPropRuntimeStates([
    { gx: 2, gy: 4, kind: 'bush' },
    { gx: 3, gy: 4, kind: 'bush' },
    { gx: 4, gy: 4, kind: 'reeds' },
    { gx: 5, gy: 4, kind: 'bush' },
  ]);
  const visor3 = computeInfectedVegForwardVisor({
    originX: cx,
    originY: cy,
    dir: 'right',
    tiles,
    propStates: props3,
    tileSize: TILE_SIZE,
  });
  assert.equal(visor3.vegTilesInFov, 4);
  assert.equal(visor3.forwardTiles, 3);
  assert.equal(
    isPointInInfectedForwardCone({
      originX: cx,
      originY: cy,
      dir: 'right',
      targetX: 5.5 * TILE_SIZE,
      targetY: cy,
      maxDistPx: INFECTION_INFECTED_VEG_FORWARD_TILES * TILE_SIZE,
      tiles,
      propStates: props3,
    }),
    true
  );
});

test('infected vegetation visor never penetrates walls, destructible blocks, or solid props', () => {
  const tiles: TileType[][] = Array.from({ length: 9 }, (_, gy) =>
    Array.from({ length: 11 }, (__, gx) =>
      gx === 0 || gy === 0 || gx === 10 || gy === 8 ? TileType.WALL : TileType.EMPTY
    )
  );
  const props = createPropRuntimeStates([
    { gx: 2, gy: 4, kind: 'bush' },
    { gx: 3, gy: 4, kind: 'bush' },
    { gx: 4, gy: 4, kind: 'bush' },
    { gx: 5, gy: 4, kind: 'bush' },
  ]);
  const cx = 2.5 * TILE_SIZE;
  const cy = 4.5 * TILE_SIZE;

  // Wall at (4,4) stops forward strip at step 1 (gx=3)
  tiles[4][4] = TileType.WALL;
  const wallVisor = computeInfectedVegForwardVisor({
    originX: cx,
    originY: cy,
    dir: 'right',
    tiles,
    propStates: props,
    tileSize: TILE_SIZE,
  });
  assert.equal(wallVisor.blockedByObstacle, true);
  assert.equal(wallVisor.forwardTiles, 1);
  assert.equal(
    isPointInInfectedForwardCone({
      originX: cx,
      originY: cy,
      dir: 'right',
      targetX: 3.5 * TILE_SIZE,
      targetY: cy,
      maxDistPx: INFECTION_INFECTED_VEG_FORWARD_TILES * TILE_SIZE,
      tiles,
      propStates: props,
    }),
    true
  );
  assert.equal(
    isPointInInfectedForwardCone({
      originX: cx,
      originY: cy,
      dir: 'right',
      targetX: 5.5 * TILE_SIZE,
      targetY: cy,
      maxDistPx: INFECTION_INFECTED_VEG_FORWARD_TILES * TILE_SIZE,
      tiles,
      propStates: props,
    }),
    false
  );

  // Destructible block immediately in front at (3,4) clamps reach to 0 tiles ahead (own tile only)
  tiles[4][4] = TileType.EMPTY;
  tiles[4][3] = TileType.BLOCK;
  const adjacentBlockVisor = computeInfectedVegForwardVisor({
    originX: cx,
    originY: cy,
    dir: 'right',
    tiles,
    propStates: props,
    tileSize: TILE_SIZE,
  });
  assert.equal(adjacentBlockVisor.forwardTiles, 0);
  assert.equal(
    isPointInInfectedForwardCone({
      originX: cx,
      originY: cy,
      dir: 'right',
      targetX: 4.5 * TILE_SIZE,
      targetY: cy,
      maxDistPx: INFECTION_INFECTED_VEG_FORWARD_TILES * TILE_SIZE,
      tiles,
      propStates: props,
    }),
    false
  );

  // Solid prop at (3,4) also stops sight
  tiles[4][3] = TileType.EMPTY;
  const solidPropKeys = new Set<string>(['3,4']);
  const solidPropVisor = computeInfectedVegForwardVisor({
    originX: cx,
    originY: cy,
    dir: 'right',
    tiles,
    propStates: props,
    solidPropKeys,
    tileSize: TILE_SIZE,
  });
  assert.equal(solidPropVisor.forwardTiles, 0);
  assert.equal(
    isPointInInfectedForwardCone({
      originX: cx,
      originY: cy,
      dir: 'right',
      targetX: 4.5 * TILE_SIZE,
      targetY: cy,
      maxDistPx: INFECTION_INFECTED_VEG_FORWARD_TILES * TILE_SIZE,
      tiles,
      propStates: props,
      solidPropKeys,
    }),
    false
  );
});

test('selectInfectedExploreGoal leads infected out of vegetation into distinct reachable sectors', () => {
  const arena = buildInfectionGreenArena('explore-seed', 15, 13);
  const props = createPropRuntimeStates(arena.initialProps);
  const firstVeg = arena.initialProps[0];
  assert.ok(firstVeg, 'Expected at least one initial vegetation prop');

  const plan = selectInfectedExploreGoal({
    tiles: arena.tiles,
    startGx: firstVeg.gx,
    startGy: firstVeg.gy,
    propStates: props,
    rng: () => 0.25,
  });
  assert.ok(plan.nextDir !== null, 'Infected inside vegetation should pick a valid move out');
  assert.equal(arena.tiles[plan.goalGy]?.[plan.goalGx], TileType.EMPTY);
  assert.equal(
    getStealthVegetationStateAt(props, plan.goalGx, plan.goalGy),
    null,
    'Explore goal should prefer open non-vegetation tiles rather than camping in bushes'
  );
});

test('findBfsToBreakableBlock never emits escapeDir as nextDir when adjacent (prevents left-right cooldown oscillation)', () => {
  const tiles: TileType[][] = Array.from({ length: 7 }, (_, gy) =>
    Array.from({ length: 7 }, (_, gx) =>
      gx === 0 || gy === 0 || gx === 6 || gy === 6 ? TileType.WALL : TileType.EMPTY
    )
  );
  tiles[1][4] = TileType.BLOCK;
  const plan = findBfsToBreakableBlock({
    tiles,
    startGx: 3,
    startGy: 1,
    bombRange: 2,
  });
  assert.equal(plan.adjacentNow, true);
  assert.ok(plan.escapeDir !== null);
  assert.equal(plan.nextDir, null);
});

test('findBfsNextStepForInfection returns null instead of bouncing in a corner when goal is walled off', () => {
  const tiles: TileType[][] = Array.from({ length: 7 }, (_, gy) =>
    Array.from({ length: 7 }, (_, gx) =>
      gx === 0 || gy === 0 || gx === 6 || gy === 6 ? TileType.WALL : TileType.EMPTY
    )
  );
  // Pocket at (1,1), (2,1) walled off at (3,1) and (1,2),(2,2)
  tiles[1][3] = TileType.BLOCK;
  tiles[2][1] = TileType.BLOCK;
  tiles[2][2] = TileType.BLOCK;

  // Standing at (2,1) — already the closest reachable tile to (5,5) — must NOT bounce back to (1,1)
  const dirFromCorner = findBfsNextStepForInfection({
    tiles,
    startGx: 2,
    startGy: 1,
    goalGx: 5,
    goalGy: 5,
  });
  assert.equal(dirFromCorner, null);
});

test('selectReachableInfectionGoal only picks reachable tiles inside connected pocket', () => {
  const tiles: TileType[][] = Array.from({ length: 7 }, (_, gy) =>
    Array.from({ length: 7 }, (_, gx) =>
      gx === 0 || gy === 0 || gx === 6 || gy === 6 ? TileType.WALL : TileType.EMPTY
    )
  );
  tiles[1][4] = TileType.BLOCK;
  tiles[2][1] = TileType.BLOCK;
  tiles[2][2] = TileType.BLOCK;
  tiles[2][3] = TileType.BLOCK;

  const picked = selectReachableInfectionGoal({
    tiles,
    startGx: 1,
    startGy: 1,
    rng: () => 0.4,
  });
  assert.equal(picked.reachableCount, 2);
  assert.equal(picked.goalGy, 1);
  assert.ok(picked.goalGx >= 2 && picked.goalGx <= 3);
});

test('findInfectedVisibleTarget enforces solid wall occlusion both inside and outside vegetation', () => {
  const tiles: TileType[][] = Array.from({ length: 9 }, (_, gy) =>
    Array.from({ length: 9 }, (_, gx) =>
      gx === 0 || gy === 0 || gx === 8 || gy === 8 ? TileType.WALL : TileType.EMPTY
    )
  );
  // Wall/block between observer at (2,4) and survivor at (4,4)
  tiles[4][3] = TileType.WALL;
  const props = createPropRuntimeStates([
    { gx: 2, gy: 4, kind: 'bush', variant: 0 },
    { gx: 4, gy: 4, kind: 'bush', variant: 0 },
  ]);

  const observer = {
    x: 2 * TILE_SIZE + 8,
    y: 4 * TILE_SIZE + 8,
    width: 32,
    height: 32,
    dir: 'right' as const,
  };
  const hiddenBehindWall = {
    x: 4 * TILE_SIZE + 8,
    y: 4 * TILE_SIZE + 8,
    width: 32,
    height: 32,
    isInfected: false,
    isDead: false,
    isMoving: true,
  };
  const motionlessInBush = {
    x: 4 * TILE_SIZE + 8,
    y: 4 * TILE_SIZE + 8,
    width: 32,
    height: 32,
    isInfected: false,
    isDead: false,
    isMoving: false,
  };

  assert.equal(
    findInfectedVisibleTarget({
      observer,
      candidates: [hiddenBehindWall],
      inBush: false,
      tiles,
      propStates: props,
      tileSize: TILE_SIZE,
    }),
    null
  );
  assert.equal(
    findInfectedVisibleTarget({
      observer,
      candidates: [hiddenBehindWall],
      inBush: true,
      tiles,
      propStates: props,
      tileSize: TILE_SIZE,
    }),
    null
  );

  // Clear wall: outside bush, motionless survivor in bush at 2 tiles remains invisible
  tiles[4][3] = TileType.EMPTY;
  assert.equal(
    findInfectedVisibleTarget({
      observer,
      candidates: [motionlessInBush],
      inBush: false,
      tiles,
      propStates: props,
      tileSize: TILE_SIZE,
    }),
    null
  );
});

test('estimateApproximateRustleTarget picks a nearby approximate search tile rather than exact survivor tile', () => {
  const tiles: TileType[][] = Array.from({ length: 11 }, (_, gy) =>
    Array.from({ length: 11 }, (_, gx) =>
      gx === 0 || gy === 0 || gx === 10 || gy === 10 ? TileType.WALL : TileType.EMPTY
    )
  );
  const props = createPropRuntimeStates([
    { gx: 5, gy: 5, kind: 'bush', variant: 0 },
    { gx: 6, gy: 5, kind: 'bush', variant: 1 },
    { gx: 5, gy: 6, kind: 'fern_cluster', variant: 0 },
  ]);
  const state = createInfectionState(8);
  const alert = pushRustleAlert(state, 5, 5, 'p2')!;

  const approx = estimateApproximateRustleTarget({
    alerts: state.rustleAlerts,
    tiles,
    fromGx: 2,
    fromGy: 5,
    maxDistTiles: 6,
    propStates: props,
    rng: () => 0.3,
  });
  assert.ok(approx !== null);
  assert.equal(approx.sourceAlertId, alert.id);
  const offsetDist = Math.abs(approx.gx - alert.gx) + Math.abs(approx.gy - alert.gy);
  assert.ok(offsetDist >= 1 && offsetDist <= 2, `Expected 1-2 tile approximate zone, got offset ${offsetDist}`);
});

test('survivor bush stealth holds still unless exposed and BFS flee avoids dead-end corners', () => {
  assert.equal(
    shouldSurvivorHoldBushStealth({
      inBush: true,
      threatDistTiles: 2.8,
      threatHasDirectViewOnMe: false,
      isAware: true,
    }),
    true
  );
  assert.equal(
    shouldSurvivorHoldBushStealth({
      inBush: true,
      threatDistTiles: 1.9,
      threatHasDirectViewOnMe: true,
      isAware: true,
    }),
    false
  );

  // Dead-end right at (2,1), open corridor going down at (1,2)->(1,3)->(2,3)->(3,3)
  const tiles: TileType[][] = Array.from({ length: 7 }, (_, gy) =>
    Array.from({ length: 7 }, (_, gx) =>
      gx === 0 || gy === 0 || gx === 6 || gy === 6 ? TileType.WALL : TileType.EMPTY
    )
  );
  tiles[1][3] = TileType.WALL;
  tiles[2][2] = TileType.WALL;
  tiles[2][3] = TileType.WALL;
  const fleeDir = findSafeFleeDirectionForInfection({
    tiles,
    startGx: 1,
    startGy: 1,
    threatGx: 1,
    threatGy: 0,
  });
  assert.equal(fleeDir, 'down');
});

test('pickCureBoxFromTiles hides the Cure inside an existing destructible block excluding infectedBox, and cureCollector ranks #1', () => {
  const arena = buildInfectionGreenArena('cure-seed', 15, 13);
  const curePos = pickCureBoxFromTiles(arena.tiles, arena.infectedBox, () => 0.5);
  assert.ok(curePos !== null, 'Expected a valid destructible block for the hidden Cure');
  assert.equal(arena.tiles[curePos.y]?.[curePos.x], TileType.BLOCK);
  assert.ok(curePos.x !== arena.infectedBox.x || curePos.y !== arena.infectedBox.y);

  // Empty arena with zero blocks returns null (runtime falls back to open floor)
  const emptyTiles: TileType[][] = Array.from({ length: 5 }, (_, gy) =>
    Array.from({ length: 5 }, (_, gx) => (gx === 0 || gy === 0 || gx === 4 || gy === 4 ? TileType.WALL : TileType.EMPTY))
  );
  assert.equal(pickCureBoxFromTiles(emptyTiles, null), null);

  // Cure collector takes rank #1 ahead of other survivors
  const standings = computeInfectionStandings(
    [
      {
        id: 'p1',
        name: 'SurvivorA',
        characterId: 'classic',
        team: 'none',
        score: 400,
        kills: 0,
        deaths: 0,
        isInfected: false,
        knockdownsScored: 3,
        contagionsMade: 0,
      },
      {
        id: 'p2',
        name: 'HeroB',
        characterId: 'volt',
        team: 'none',
        score: 250,
        kills: 0,
        deaths: 0,
        isInfected: false,
        knockdownsScored: 1,
        contagionsMade: 0,
      },
      {
        id: 'p3',
        name: 'ZombieZero',
        characterId: 'titan',
        team: 'none',
        score: 300,
        kills: 2,
        deaths: 0,
        isInfected: true,
        infectedAtMs: 8000,
        infectionOrder: 1,
        knockdownsScored: 0,
        contagionsMade: 2,
      },
    ],
    45000,
    'p2'
  );
  assert.equal(standings[0].id, 'p2');
  assert.equal(standings[0].rank, 1);
  assert.equal(standings[2].id, 'p3');
});

test('vegetation alerts infected strictly every 3 seconds of movement and stays silent while stationary', () => {
  assert.equal(INFECTION_VEG_ALERT_INTERVAL_MS, 3000);
  const state = createInfectionState(8);

  // Stationary inside vegetation for 10 seconds -> zero alerts
  for (let i = 0; i < 20; i++) {
    const emitted = stepSurvivorVegetationAlert({
      state,
      playerId: 'p1',
      gx: 4,
      gy: 4,
      isMoving: false,
      isInfected: false,
      isDead: false,
      isKnockedDown: false,
      inVegetation: true,
      dtMs: 500,
    });
    assert.equal(emitted, false);
  }
  assert.equal(state.rustleAlerts.length, 0);

  // Moving inside vegetation accumulates: 2999ms -> no alert yet
  const before3s = stepSurvivorVegetationAlert({
    state,
    playerId: 'p1',
    gx: 4,
    gy: 4,
    isMoving: true,
    isInfected: false,
    isDead: false,
    isKnockedDown: false,
    inVegetation: true,
    dtMs: 2999,
  });
  assert.equal(before3s, false);
  assert.equal(state.rustleAlerts.length, 0);

  // Crossing 3000ms emits 1 alert
  const at3s = stepSurvivorVegetationAlert({
    state,
    playerId: 'p1',
    gx: 5,
    gy: 4,
    isMoving: true,
    isInfected: false,
    isDead: false,
    isKnockedDown: false,
    inVegetation: true,
    dtMs: 1,
  });
  assert.equal(at3s, true);
  assert.equal(state.rustleAlerts.length, 1);
  const firstAlertId = state.rustleAlerts[0].id;

  // Stopping immediately freezes timer (never fires even after 5s stationary)
  for (let i = 0; i < 10; i++) {
    assert.equal(
      stepSurvivorVegetationAlert({
        state,
        playerId: 'p1',
        gx: 5,
        gy: 4,
        isMoving: false,
        isInfected: false,
        isDead: false,
        isKnockedDown: false,
        inVegetation: true,
        dtMs: 500,
      }),
      false
    );
  }
  assert.equal(state.rustleAlerts[0].id, firstAlertId);

  // Resuming movement for another 3000ms emits second alert refresh
  const at6s = stepSurvivorVegetationAlert({
    state,
    playerId: 'p1',
    gx: 6,
    gy: 4,
    isMoving: true,
    isInfected: false,
    isDead: false,
    isKnockedDown: false,
    inVegetation: true,
    dtMs: 3000,
  });
  assert.equal(at6s, true);
  assert.ok(state.rustleAlerts[0].id > firstAlertId);
});

test('survivor threat tracker remembers and predicts infected forward path across pillar occlusion', () => {
  const tiles: TileType[][] = Array.from({ length: 9 }, (_, gy) =>
    Array.from({ length: 9 }, (_, gx) =>
      gx === 0 || gy === 0 || gx === 8 || gy === 8 ? TileType.WALL : TileType.EMPTY
    )
  );
  const tracker = new Map<string, TrackedInfectedThreat>();
  const observer = {
    id: 'surv1',
    x: 6 * TILE_SIZE + 8,
    y: 4 * TILE_SIZE + 8,
    width: 32,
    height: 32,
  };
  const zombie = {
    id: 'z1',
    x: 2 * TILE_SIZE + 8,
    y: 4 * TILE_SIZE + 8,
    width: 32,
    height: 32,
    dir: 'right' as const,
    isInfected: true,
    isDead: false,
    isMoving: true,
    knockdownTimerMs: 0,
  };

  // Clear LOS at t=1000 -> locked and predicted 1 tile ahead (3, 4)
  const seen = updateTrackedInfectedThreats({
    tracker,
    observer,
    players: [observer as never, zombie],
    tiles,
    elapsedMs: 1000,
    tileSize: TILE_SIZE,
  });
  assert.equal(seen.length, 1);
  assert.equal(seen[0].gx, 2);
  assert.equal(seen[0].gy, 4);
  assert.equal(seen[0].predGx, 3);
  assert.equal(seen[0].predGy, 4);

  // Occlude LOS behind wall at (4,4) at t=1800 -> still remembered and extrapolated forward up to 2 steps
  tiles[4][4] = TileType.WALL;
  const occluded = updateTrackedInfectedThreats({
    tracker,
    observer,
    players: [observer as never, zombie],
    tiles,
    elapsedMs: 1800,
    tileSize: TILE_SIZE,
  });
  assert.equal(occluded.length, 1);
  assert.ok(occluded[0].predGx >= 3);

  // Past memory timeout -> drops stale unverified threat
  const expired = updateTrackedInfectedThreats({
    tracker,
    observer,
    players: [observer as never, { ...zombie, x: 1 * TILE_SIZE + 8, y: 1 * TILE_SIZE + 8 }],
    tiles,
    elapsedMs: 1000 + INFECTION_THREAT_MEMORY_MS + 100,
    tileSize: TILE_SIZE,
  });
  assert.equal(expired.length, 0);

  // Nearby moving zombie around a corner within hearing range is still heard
  tiles[4][4] = TileType.EMPTY;
  tiles[3][5] = TileType.WALL;
  const nearCorner = updateTrackedInfectedThreats({
    tracker,
    observer,
    players: [
      observer as never,
      {
        ...zombie,
        x: (6 - Math.floor(INFECTION_SURVIVOR_NEAR_HEAR_TILES - 0.5)) * TILE_SIZE + 8,
        y: 3 * TILE_SIZE + 8,
      },
    ],
    tiles,
    elapsedMs: 6000,
    tileSize: TILE_SIZE,
  });
  assert.equal(nearCorner.length, 1);
});

test('predictive escape avoids interception choke points and initiates early flight before contact', () => {
  // Arena where going 'right' leads into an approaching/blocking zombie at (5,3) while 'down' opens safe space
  const tiles: TileType[][] = Array.from({ length: 9 }, (_, gy) =>
    Array.from({ length: 9 }, (_, gx) =>
      gx === 0 || gy === 0 || gx === 8 || gy === 8 ? TileType.WALL : TileType.EMPTY
    )
  );
  // Dead-end pocket if going 'up'
  tiles[1][2] = TileType.WALL;
  tiles[1][4] = TileType.WALL;

  const threats: TrackedInfectedThreat[] = [
    {
      infectedId: 'z1',
      x: 1.5 * TILE_SIZE,
      y: 3.5 * TILE_SIZE,
      gx: 1,
      gy: 3,
      predGx: 2,
      predGy: 3,
      vx: 1,
      vy: 0,
      dir: 'right',
      lastSeenAtMs: 1000,
      confidence: 1,
    },
    {
      infectedId: 'z2',
      x: 5.5 * TILE_SIZE,
      y: 3.5 * TILE_SIZE,
      gx: 5,
      gy: 3,
      predGx: 4,
      predGy: 3,
      vx: -1,
      vy: 0,
      dir: 'left',
      lastSeenAtMs: 1000,
      confidence: 1,
    },
  ];
  const distField = computeMultiThreatDistanceField({
    tiles,
    threats,
  });

  // Survivor at (3,3) is pinched horizontally by z1 (heading right) and z2 (heading left)
  const assess = assessSurvivorDangerAndEscape({
    tiles,
    startGx: 3,
    startGy: 3,
    threats,
    threatDistField: distField,
    inBush: false,
    isAware: true,
    threatHasDirectViewOnMe: true,
    nearestThreatDistTiles: 2.0,
  });
  assert.equal(assess.shouldFlee, true);

  const flee = findPredictiveSafeFleeDirection({
    tiles,
    startGx: 3,
    startGy: 3,
    threatDistField: distField,
    threats,
  });
  assert.equal(flee.dir, 'down', `Expected open multi-exit 'down' escape away from pinch, got ${flee.dir}`);
  assert.ok(flee.bestMargin >= 2);

  // Verify intercept tile anticipates moving target 1 tile ahead
  const intercept = computeInfectedInterceptTile({
    tiles,
    observerGx: 1,
    observerGy: 3,
    targetGx: 3,
    targetGy: 3,
    targetDir: 'down',
    targetMoving: true,
  });
  assert.deepEqual(intercept, { x: 3, y: 4 });
});


