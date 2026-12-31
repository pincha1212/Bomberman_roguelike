import test from 'node:test';
import assert from 'node:assert/strict';
import {
  castVisionRay,
  computeAccessibleTileMask,
  computeAmbientHaloPolygon,
  computeCircularSightAlpha,
  computeEntityPriorityAlpha,
  computePlayerVisibilityAlpha,
  computeVisionConePolygon,
  directionToAngle,
  getEnemyVisionProfile,
  getPlayerVisionProfile,
  hasLineOfSight,
  isPointInVisionCone,
  isRectMaskAccessible,
  isRectVisibleInCone,
  isTileMaskAccessible,
  MAX_PLAYER_VISION_LEVEL,
  stepAngleToward,
  stepVisibilityAlpha,
} from './vision';
import { computeBombLocalLight } from './lighting';
import { BombEntity, TILE_SIZE, TileType } from './types';

function makeOpenGrid(size = 11): TileType[][] {
  return Array.from({ length: size }, (_, y) =>
    Array.from({ length: size }, (__, x) =>
      x === 0 || y === 0 || x === size - 1 || y === size - 1 ? TileType.WALL : TileType.EMPTY
    )
  );
}

test('player vision profile provides circular 360-degree aura that expands radius with VISION_UP levels', () => {
  const base = getPlayerVisionProfile(0);
  const lv1 = getPlayerVisionProfile(1);
  const lv2 = getPlayerVisionProfile(2);
  const maxLv = getPlayerVisionProfile(MAX_PLAYER_VISION_LEVEL);

  assert.equal(base.level, 0);
  assert.equal(base.halfAngleDeg, 180, 'Player vision should be circular (360°)');
  assert.ok(base.softCircleRadiusPx >= base.ambientRadiusPx);
  assert.ok(lv1.rangeTiles > base.rangeTiles, 'Level 1 should extend circular vision radius');
  assert.ok(lv1.softCircleRadiusPx > base.softCircleRadiusPx, 'Level 1 should widen diffused circle');
  assert.ok(lv2.rangeTiles > lv1.rangeTiles);
  assert.ok(lv2.softCircleRadiusPx > lv1.softCircleRadiusPx);
  assert.ok(maxLv.rangeTiles > lv2.rangeTiles);
  assert.ok(maxLv.softCircleRadiusPx > lv2.softCircleRadiusPx);

  // Clamping works safely beyond bounds
  assert.equal(getPlayerVisionProfile(-3).level, 0);
  assert.equal(getPlayerVisionProfile(99).level, MAX_PLAYER_VISION_LEVEL);
});

test('solid walls and destructible blocks cut directional cone rays and raycasts', () => {
  const grid = makeOpenGrid(11);
  const originX = 2.5 * TILE_SIZE;
  const originY = 5.5 * TILE_SIZE;

  // Clear corridor initially
  const targetX = 6.5 * TILE_SIZE;
  const targetY = 5.5 * TILE_SIZE;
  assert.equal(hasLineOfSight(grid, originX, originY, targetX, targetY), true);

  // Destructible block at (4,5) cuts vision
  grid[5][4] = TileType.BLOCK;
  assert.equal(hasLineOfSight(grid, originX, originY, targetX, targetY), false);
  const blockRay = castVisionRay(grid, originX, originY, 0, 8 * TILE_SIZE, 0);
  assert.equal(blockRay.hitWall, true);
  assert.ok(blockRay.dist <= 1.5 * TILE_SIZE + 1);

  // Solid wall at (4,5) also cuts vision
  grid[5][4] = TileType.WALL;
  assert.equal(hasLineOfSight(grid, originX, originY, targetX, targetY), false);
  const wallRay = castVisionRay(grid, originX, originY, 0, 8 * TILE_SIZE, 0);
  assert.equal(wallRay.hitWall, true);
  assert.ok(wallRay.dist <= 1.5 * TILE_SIZE + 1);
});

test('directional cone helper checks angular range and obstacle occlusion', () => {
  const grid = makeOpenGrid(13);
  const originX = 4.5 * TILE_SIZE;
  const originY = 6.5 * TILE_SIZE;
  const facingRight = directionToAngle('right');
  const base = getPlayerVisionProfile(0);

  // Target straight ahead within 3 tiles: visible
  assert.equal(
    isPointInVisionCone(
      grid,
      originX,
      originY,
      facingRight,
      base.halfAngleRad,
      base.rangePx,
      base.ambientRadiusPx,
      7.5 * TILE_SIZE,
      6.5 * TILE_SIZE
    ),
    true
  );

  // Target behind player within circular radius (2 tiles): visible because visor is circular
  assert.equal(
    isPointInVisionCone(
      grid,
      originX,
      originY,
      facingRight,
      base.halfAngleRad,
      base.rangePx,
      base.ambientRadiusPx,
      2.5 * TILE_SIZE,
      6.5 * TILE_SIZE
    ),
    true
  );

  // The directional cone helper still blocks obstacle-occluded targets; this is used by enemy AI sensing.
  grid[6][3] = TileType.BLOCK;
  assert.equal(
    isPointInVisionCone(
      grid,
      originX,
      originY,
      facingRight,
      base.halfAngleRad,
      base.rangePx,
      base.ambientRadiusPx,
      2.5 * TILE_SIZE,
      6.5 * TILE_SIZE
    ),
    false
  );

  // Target at 4.5 tiles ahead: visible at base circular range (4.8 tiles) and at upgraded Lv2.
  const upgraded = getPlayerVisionProfile(2);
  assert.equal(
    isPointInVisionCone(
      grid,
      originX,
      originY,
      facingRight,
      base.halfAngleRad,
      base.rangePx,
      base.ambientRadiusPx,
      originX + 4.5 * TILE_SIZE,
      originY
    ),
    true
  );
  assert.equal(
    isPointInVisionCone(
      grid,
      originX,
      originY,
      facingRight,
      upgraded.halfAngleRad,
      upgraded.rangePx,
      upgraded.ambientRadiusPx,
      originX + 4.5 * TILE_SIZE,
      originY
    ),
    true
  );
});

test('vision polygon & ambient halo never penetrate behind walls or blocks', () => {
  const grid = makeOpenGrid(11);
  grid[5][4] = TileType.BLOCK;
  const originX = 3.5 * TILE_SIZE;
  const originY = 5.5 * TILE_SIZE;
  const base = getPlayerVisionProfile(0);

  const poly = computeVisionConePolygon(
    grid,
    originX,
    originY,
    directionToAngle('right'),
    base.halfAngleRad,
    base.rangePx,
    14,
    36
  );
  assert.ok(poly.length >= 10);

  // Rays directly along y = 5.5*TILE_SIZE must stop inside tile x=4 (x < 5*TILE_SIZE), never reaching tile x=5
  for (const pt of poly) {
    if (Math.abs(pt.y - originY) < 6 && pt.x > originX) {
      assert.ok(pt.x < 4.5 * TILE_SIZE, `Ray should stop in front half of blocking tile, got x=${pt.x}`);
    }
  }

  // Close column at x=4 to verify no ray in the full ambient halo leaks past an adjacent wall column
  for (let y = 0; y < 11; y++) {
    grid[y][4] = TileType.WALL;
  }
  const halo = computeAmbientHaloPolygon(grid, originX, originY, base.ambientRadiusPx, 10, 24);
  assert.equal(halo.length, 24);
  for (const pt of halo) {
    if (pt.x > originX) {
      assert.ok(pt.x < 4.5 * TILE_SIZE, 'Ambient halo must also be clipped by adjacent blocks and walls');
    }
  }
});

test('enemy vision profile & rect visibility check detect player only inside unobstructed cone', () => {
  const grid = makeOpenGrid(11);
  const enemyVis = getEnemyVisionProfile({ type: 'ARANA', enraged: false, isMiniBoss: false });
  const ex = 5.5 * TILE_SIZE;
  const ey = 5.5 * TILE_SIZE;

  // Player rect 2 tiles behind enemy facing right -> NOT visible to enemy
  assert.equal(
    isRectVisibleInCone(
      grid,
      ex,
      ey,
      directionToAngle('right'),
      enemyVis.halfAngleRad,
      enemyVis.rangePx,
      enemyVis.ambientRadiusPx,
      3 * TILE_SIZE + 8,
      5 * TILE_SIZE + 8,
      32,
      32
    ),
    false
  );

  // Player rect 2 tiles ahead of enemy -> visible to enemy
  assert.equal(
    isRectVisibleInCone(
      grid,
      ex,
      ey,
      directionToAngle('right'),
      enemyVis.halfAngleRad,
      enemyVis.rangePx,
      enemyVis.ambientRadiusPx,
      7 * TILE_SIZE + 8,
      5 * TILE_SIZE + 8,
      32,
      32
    ),
    true
  );

  // Destructible block between enemy and player -> NOT visible to enemy
  grid[5][6] = TileType.BLOCK;
  assert.equal(
    isRectVisibleInCone(
      grid,
      ex,
      ey,
      directionToAngle('right'),
      enemyVis.halfAngleRad,
      enemyVis.rangePx,
      enemyVis.ambientRadiusPx,
      7 * TILE_SIZE + 8,
      5 * TILE_SIZE + 8,
      32,
      32
    ),
    false
  );

  // Shortest-arc angle interpolation wraps cleanly across PI/-PI
  const stepped = stepAngleToward(Math.PI - 0.1, -Math.PI + 0.1, 0.3);
  assert.ok(Math.abs(stepped - (-Math.PI + 0.1)) < 0.001);
});

test('directional cone helper respects range and wall occlusion for target rectangles', () => {
  const grid = makeOpenGrid(13);
  const px = 2.5 * TILE_SIZE;
  const py = 6.5 * TILE_SIZE;
  const base = getPlayerVisionProfile(0);
  const pAngle = directionToAngle('right');

  // Pickup 2 tiles away in clear sight -> visible
  assert.equal(
    isRectVisibleInCone(
      grid,
      px,
      py,
      pAngle,
      base.halfAngleRad,
      base.rangePx,
      base.ambientRadiusPx,
      4 * TILE_SIZE + 8,
      6 * TILE_SIZE + 8,
      TILE_SIZE - 16,
      TILE_SIZE - 16
    ),
    true
  );

  // Bomb 6 tiles away (outside base circular visor) -> hidden
  assert.equal(
    isRectVisibleInCone(
      grid,
      px,
      py,
      pAngle,
      base.halfAngleRad,
      base.rangePx,
      base.ambientRadiusPx,
      8.5 * TILE_SIZE - 14,
      6.5 * TILE_SIZE - 14,
      28,
      28
    ),
    false
  );

  // Pickup/bomb 2 tiles away behind a destructible block -> hidden
  grid[6][3] = TileType.BLOCK;
  assert.equal(
    isRectVisibleInCone(
      grid,
      px,
      py,
      pAngle,
      base.halfAngleRad,
      base.rangePx,
      base.ambientRadiusPx,
      4 * TILE_SIZE + 8,
      6 * TILE_SIZE + 8,
      TILE_SIZE - 16,
      TILE_SIZE - 16
    ),
    false
  );
  assert.equal(
    isRectVisibleInCone(
      grid,
      px,
      py,
      pAngle,
      base.halfAngleRad,
      base.rangePx,
      base.ambientRadiusPx,
      4.5 * TILE_SIZE - 14,
      6.5 * TILE_SIZE - 14,
      28,
      28
    ),
    false
  );
});

test('circular sight ignores walls and temporal fade eases entities out beyond the visor', () => {
  const grid = makeOpenGrid(15);
  const px = 2.5 * TILE_SIZE;
  const py = 7.5 * TILE_SIZE;
  const base = getPlayerVisionProfile(0);
  const fullR = base.rangePx; // Full circular vision radius from the player profile (4.8 tiles at base level)
  const fadeR = base.softCircleRadiusPx + 72; // Gradual fade beyond the core visor radius

  // Inside full radius (2 tiles away) -> alpha = 1
  assert.equal(
    computeCircularSightAlpha(grid, px, py, fullR, fadeR, 4 * TILE_SIZE + 8, 7 * TILE_SIZE + 8, 32, 32),
    1
  );

  // In outer fade zone (~5.6 tiles away -> ~270 px, midpoint between 212 and 332) -> 0 < alpha < 1
  const midAlpha = computeCircularSightAlpha(
    grid,
    px,
    py,
    fullR,
    fadeR,
    8.1 * TILE_SIZE - 16,
    7.5 * TILE_SIZE - 16,
    32,
    32
  );
  assert.ok(midAlpha > 0.1 && midAlpha < 0.9, `Expected gradual alpha in outer steps, got ${midAlpha}`);

  // Beyond outer fade radius (8 tiles away) -> 0
  assert.equal(
    computeCircularSightAlpha(grid, px, py, fullR, fadeR, 10.5 * TILE_SIZE + 8, 7 * TILE_SIZE + 8, 32, 32),
    0
  );

  // A destructible block does not occlude the circular visual field.
  grid[7][4] = TileType.BLOCK;
  assert.equal(
    computeCircularSightAlpha(grid, px, py, fullR, fadeR, 8.1 * TILE_SIZE - 16, 7.5 * TILE_SIZE - 16, 32, 32),
    midAlpha
  );

  const afterShortStep = stepVisibilityAlpha(1, 0, 0.2);
  assert.ok(afterShortStep > 0.3 && afterShortStep < 1, 'Entity should linger softly before reaching floor');
  const afterLongStep = stepVisibilityAlpha(afterShortStep, 0, 0.6);
  assert.equal(afterLongStep, 0, 'Entity should finish fading out after ~0.8s out of sight');
});

test('opposing Bomberman remain fully visible around the full 360-degree core and fade only outside it', () => {
  const grid = makeOpenGrid(19);
  const profile = getPlayerVisionProfile(0);
  const originX = 9.5 * TILE_SIZE;
  const originY = 9.5 * TILE_SIZE;
  const observers = [
    { x: originX, y: originY, fullRadiusPx: profile.rangePx, fadeRadiusPx: profile.softCircleRadiusPx + 72 },
  ];

  // Behind the observer and behind a wall, but still inside the circular 4.8-tile core.
  grid[9][7] = TileType.WALL;
  const behindCenterX = originX - 4.5 * TILE_SIZE;
  const behindAlpha = computePlayerVisibilityAlpha({
    tiles: grid,
    observers,
    rx: behindCenterX - 16,
    ry: originY - 16,
    rw: 32,
    rh: 32,
  });
  assert.equal(behindAlpha, 1, 'A character inside the 360-degree core must remain fully visible behind the observer');

  // Outside the core, but inside the soft outer radius: fade instead of abruptly disappearing.
  const outerCenterX = originX + 6 * TILE_SIZE;
  const outerAlpha = computePlayerVisibilityAlpha({
    tiles: grid,
    observers,
    rx: outerCenterX - 16,
    ry: originY - 16,
    rw: 32,
    rh: 32,
  });
  assert.ok(outerAlpha > 0 && outerAlpha < 1, `Expected gradual outer fade, got ${outerAlpha}`);
});

test('Bomberman sprites remain visible through walls while inside the 360-degree visor', () => {
  const grid = makeOpenGrid(15);
  grid[7][5] = TileType.WALL;
  const base = getPlayerVisionProfile(0);
  const observers = [
    { x: 2.5 * TILE_SIZE, y: 7.5 * TILE_SIZE, fullRadiusPx: base.rangePx, fadeRadiusPx: base.softCircleRadiusPx + 72 },
  ];

  const visibleBomberAlpha = computePlayerVisibilityAlpha({
    tiles: grid,
    observers,
    rx: 4 * TILE_SIZE + 8,
    ry: 7 * TILE_SIZE + 8,
    rw: 32,
    rh: 32,
  });
  assert.equal(visibleBomberAlpha, 1, 'Bomberman directly inside the visor must be fully visible');

  const hiddenBehindWallAlpha = computePlayerVisibilityAlpha({
    tiles: grid,
    observers,
    rx: 6 * TILE_SIZE + 8,
    ry: 7 * TILE_SIZE + 8,
    rw: 32,
    rh: 32,
  });
  assert.equal(hiddenBehindWallAlpha, 1, 'A wall must not block character visibility inside the circular visor');

  const outsideVisionAlpha = computePlayerVisibilityAlpha({
    tiles: grid,
    observers,
    rx: 11 * TILE_SIZE + 8,
    ry: 7 * TILE_SIZE + 8,
    rw: 32,
    rh: 32,
  });
  assert.equal(outsideVisionAlpha, 0, 'A Bomberman outside the visor radius must remain hidden');
});

test('priority visibility keeps bombs, enemies, and revealed items visible behind pillars or at long distance', () => {
  const grid = makeOpenGrid(15);
  grid[7][5] = TileType.WALL; // Pillar directly between observer and far side

  const base = getPlayerVisionProfile(0);
  const observers = [
    { x: 2.5 * TILE_SIZE, y: 7.5 * TILE_SIZE, fullRadiusPx: base.rangePx, fadeRadiusPx: base.softCircleRadiusPx + 72 },
  ];

  // Bomb far away behind a wall never drops below critical floor (0.76)
  const bombAlpha = computeEntityPriorityAlpha({
    tiles: grid,
    observers,
    lights: [],
    priority: 'critical',
    rx: 10 * TILE_SIZE + 10,
    ry: 7 * TILE_SIZE + 10,
    rw: 28,
    rh: 28,
  });
  assert.ok(bombAlpha >= 0.76, `Expected critical bomb floor >= 0.76, got ${bombAlpha}`);

  // Enemy behind a pillar keeps silhouette floor instead of vanishing to 0
  const enemyBehindPillarAlpha = computeEntityPriorityAlpha({
    tiles: grid,
    observers,
    lights: [],
    priority: 'high',
    rx: 6 * TILE_SIZE + 8,
    ry: 7 * TILE_SIZE + 8,
    rw: 32,
    rh: 32,
  });
  assert.equal(enemyBehindPillarAlpha, 1, 'An enemy inside the full circular visor must remain visible behind a pillar');
  const enemyOuterFadeAlpha = computeEntityPriorityAlpha({
    tiles: grid,
    observers,
    lights: [],
    priority: 'high',
    rx: 8.1 * TILE_SIZE - 16,
    ry: 7.5 * TILE_SIZE - 16,
    rw: 32,
    rh: 32,
  });
  assert.ok(
    enemyOuterFadeAlpha > 0 && enemyOuterFadeAlpha < 1,
    `An enemy beyond the full visor radius should gradually fade, got ${enemyOuterFadeAlpha}`
  );

  // Dynamic light from a nearby bomb boosts visibility of an enemy next to it
  const bomb: BombEntity = {
    id: 'b1',
    gx: 10,
    gy: 7,
    px: 10.5 * TILE_SIZE,
    py: 7.5 * TILE_SIZE,
    vx: 0,
    vy: 0,
    fuseTotalMs: 2200,
    timerMs: 500,
    owner: 'player',
    variant: 'classic',
    range: 2,
    passThroughOwners: [],
    state: 'IDLE',
  };
  const bombLight = computeBombLocalLight(bomb, 1000);
  const illuminatedEnemyAlpha = computeEntityPriorityAlpha({
    tiles: grid,
    observers,
    lights: [bombLight],
    priority: 'high',
    rx: 10 * TILE_SIZE + 8,
    ry: 7 * TILE_SIZE + 8,
    rw: 32,
    rh: 32,
  });
  assert.ok(illuminatedEnemyAlpha >= 0.85, `Expected bomb light to strongly reveal nearby enemy, got ${illuminatedEnemyAlpha}`);
});

test('computeAccessibleTileMask seals corridors behind blocks until blown open and prevents diagonal leaks', () => {
  const grid = makeOpenGrid(9);
  // Seal column x=4 completely with destructible blocks from y=1 to y=7
  for (let y = 1; y <= 7; y++) {
    grid[y][4] = TileType.BLOCK;
  }

  const observer = [{ x: 1.5 * TILE_SIZE, y: 1.5 * TILE_SIZE }];
  const initial = computeAccessibleTileMask(grid, observer);

  // Left wing open tiles are 2, sealing wall/block border at x=4 is 1
  assert.equal(initial.mask[1 * 9 + 1], 2);
  assert.equal(initial.mask[7 * 9 + 3], 2);
  assert.equal(initial.mask[4 * 9 + 4], 1);
  // Right sealed wing and far border walls remain completely inaccessible (0)
  assert.equal(initial.mask[4 * 9 + 5], 0);
  assert.equal(initial.mask[4 * 9 + 6], 0);
  assert.equal(initial.mask[4 * 9 + 8], 0);
  assert.equal(isTileMaskAccessible(initial.mask, 9, 9, 6, 4), false);
  assert.equal(
    isRectMaskAccessible(initial.mask, 9, 9, 6 * TILE_SIZE + 8, 4 * TILE_SIZE + 8, 32, 32),
    false
  );

  // Destroying one block at (4,4) unlocks the right corridor immediately
  grid[4][4] = TileType.EMPTY;
  const unlocked = computeAccessibleTileMask(grid, observer);
  assert.equal(unlocked.mask[4 * 9 + 4], 2);
  assert.equal(unlocked.mask[4 * 9 + 6], 2);
  assert.equal(unlocked.mask[4 * 9 + 8], 1);
  assert.equal(isTileMaskAccessible(unlocked.mask, 9, 9, 6, 4), true);
  assert.equal(
    isRectMaskAccessible(unlocked.mask, 9, 9, 6 * TILE_SIZE + 8, 4 * TILE_SIZE + 8, 32, 32),
    true
  );

  // Diagonal blocks at (2,1) and (1,2) seal (1,1) from an observer at (2,2) without diagonal EMPTY leak
  const diagGrid = makeOpenGrid(5);
  diagGrid[1][2] = TileType.BLOCK;
  diagGrid[2][1] = TileType.BLOCK;
  diagGrid[3][2] = TileType.WALL;
  diagGrid[2][3] = TileType.WALL;
  const diag = computeAccessibleTileMask(diagGrid, [{ x: 2.5 * TILE_SIZE, y: 2.5 * TILE_SIZE }]);
  assert.equal(diag.mask[2 * 5 + 2], 2);
  assert.equal(diag.mask[1 * 5 + 2], 1);
  assert.equal(diag.mask[2 * 5 + 1], 1);
  assert.equal(diag.mask[1 * 5 + 1], 0, 'Diagonal EMPTY room behind two touching blocks must stay inaccessible (0)');
});

test('computePlayerVisibilityAlpha with occludeWalls rectBox never sees through walls, blocks, or solid props', () => {
  const grid = makeOpenGrid(11);
  const ox = 2.5 * TILE_SIZE;
  const oy = 5.5 * TILE_SIZE;

  const baseBox = {
    x: 2 * TILE_SIZE,
    y: 5 * TILE_SIZE,
    width: 4 * TILE_SIZE,
    height: TILE_SIZE,
    featherPx: 6,
    occludeWalls: true,
  };

  // Clear corridor -> target at (4,5) is fully visible
  assert.equal(
    computePlayerVisibilityAlpha({
      tiles: grid,
      observers: [{ x: ox, y: oy, fullRadiusPx: 144, fadeRadiusPx: 144, rectBox: baseBox }],
      rx: 4 * TILE_SIZE + 8,
      ry: 5 * TILE_SIZE + 8,
      rw: 32,
      rh: 32,
    }),
    1
  );

  // Destructible block at (3,5) -> target behind it at (4,5) is completely hidden (0)
  grid[5][3] = TileType.BLOCK;
  assert.equal(
    computePlayerVisibilityAlpha({
      tiles: grid,
      observers: [{ x: ox, y: oy, fullRadiusPx: 144, fadeRadiusPx: 144, rectBox: baseBox }],
      rx: 4 * TILE_SIZE + 8,
      ry: 5 * TILE_SIZE + 8,
      rw: 32,
      rh: 32,
    }),
    0
  );

  // Solid prop at (3,5) -> target behind it at (4,5) is completely hidden (0)
  grid[5][3] = TileType.EMPTY;
  assert.equal(
    computePlayerVisibilityAlpha({
      tiles: grid,
      observers: [
        {
          x: ox,
          y: oy,
          fullRadiusPx: 144,
          fadeRadiusPx: 144,
          rectBox: { ...baseBox, solidPropKeys: new Set(['3,5']) },
        },
      ],
      rx: 4 * TILE_SIZE + 8,
      ry: 5 * TILE_SIZE + 8,
      rw: 32,
      rh: 32,
    }),
    0
  );
});



