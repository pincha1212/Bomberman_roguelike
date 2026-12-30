import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildInfectionGreenArena,
  canPlaceBombInInfection,
  computeInfectionStandings,
  computeVegetationCoverage,
  createInfectionState,
  findBfsNextStepForInfection,
  findBfsToBreakableBlock,
  findNearestRustleAlert,
  getInfectedVegForwardTileBox,
  getInfectionSpawnPoints,
  INFECTION_CONTACT_RADIUS_TILES,
  INFECTION_INFECTED_SPEED,
  INFECTION_INFECTED_VEG_FORWARD_TILES,
  INFECTION_INFECTED_VISION_RANGE_TILES,
  INFECTION_BOMB_FUSE_MS,
  INFECTION_MAP_HEIGHT,
  INFECTION_MAP_WIDTH,
  INFECTION_SURVIVOR_SPEED,
  INFECTION_SURVIVOR_VISION_RANGE_TILES,
  INFECTION_VEG_MAX_COVERAGE_RATIO,
  isInfectionContactValid,
  isPointInInfectedForwardCone,
  pickInfectedBoxFromTiles,
  pickVegetationSpreadTiles,
  pushRustleAlert,
  resolveInfectionPhase,
  stepRustleAlerts,
} from './infection';
import { TILE_SIZE, TileType } from './types';
import { createPropRuntimeStates } from './mapProps';

test('infected moves noticeably faster with a shorter visor and cannot place bombs', () => {
  assert.ok(INFECTION_SURVIVOR_SPEED <= 2.0, `Expected slow survivor pace, got ${INFECTION_SURVIVOR_SPEED}`);
  assert.ok(
    INFECTION_INFECTED_SPEED > INFECTION_SURVIVOR_SPEED * 1.1 &&
      INFECTION_INFECTED_SPEED <= INFECTION_SURVIVOR_SPEED * 1.25,
    `Expected moderate infected speed advantage, got ${INFECTION_INFECTED_SPEED}`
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
