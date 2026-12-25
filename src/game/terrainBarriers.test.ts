import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ORTHO_DIR_E,
  ORTHO_DIR_N,
  ORTHO_DIR_S,
  ORTHO_DIR_W,
} from '../engine/orthogonalAutotileAtlas';
import {
  applyMapEditorCellAction,
  autoGenerateMapEdgeStairs,
  createDefaultCustomMap,
  normalizeCustomMapData,
} from './mapEditor';
import { movePlayerWithCornerAssist } from './rules';
import {
  autoGenerateEdgeStairs,
  buildTerrainBarrierGrid,
  getEdgeClosedMask,
  getTerrainEdgeBarrierSpec,
  getTileBarrierRects,
  sanitizeEdgeStairsGrid,
} from './terrainBarriers';
import { TILE_SIZE, TileType } from './types';

function emptyTiles(w: number, h: number): TileType[][] {
  return Array.from({ length: h }, (_, y) =>
    Array.from({ length: w }, (_, x) =>
      x === 0 || y === 0 || x === w - 1 || y === h - 1 ? TileType.WALL : TileType.EMPTY
    )
  );
}

test('railing platforms block only closed railing texture bands and keep center open', () => {
  // Horizontal wooden bridge (`pathBridge_0`, railThick = 7) opens E+W and closes N+S
  const woodSpec = getTerrainEdgeBarrierSpec('pathBridge_0', 0, null);
  assert.ok(woodSpec);
  assert.equal(woodSpec.kind, 'railing');
  assert.equal(woodSpec.closedMask, ORTHO_DIR_N | ORTHO_DIR_S);
  assert.deepEqual(woodSpec.thickness, { n: 7, e: 7, s: 7, w: 7 });
  assert.equal(woodSpec.elevationLiftPx, 0);

  const woodRects = getTileBarrierRects(2, 2, woodSpec);
  assert.equal(woodRects.length, 2);
  // Inner open channel = 48 - 7 - 7 = 34px (>= 32px player hitbox)
  const topRect = woodRects.find((r) => r.y === 2 * TILE_SIZE);
  const botRect = woodRects.find((r) => r.y === 2 * TILE_SIZE + TILE_SIZE - 7);
  assert.ok(topRect && botRect);
  assert.equal(botRect.y - (topRect.y + topRect.height), 34);

  // Railing-free plank decks have zero barriers
  assert.equal(getTerrainEdgeBarrierSpec('pathBridge_6', 0, null), null);
  assert.equal(getTerrainEdgeBarrierSpec('pathBridge_7', 0, null), null);

  // Stone balustrade (`pathStairs_m_5_0`, cardMask=5=N|S, railThick=6) closes E+W
  const stoneSpec = getTerrainEdgeBarrierSpec(null, 0, 'pathStairs_m_5_0');
  assert.ok(stoneSpec);
  assert.equal(stoneSpec.kind, 'railing');
  assert.equal(stoneSpec.closedMask, ORTHO_DIR_E | ORTHO_DIR_W);
  assert.deepEqual(stoneSpec.thickness, { n: 6, e: 6, s: 6, w: 6 });
});

test('terrain borders expose elevation lift and open only edges with crossing stairs', () => {
  const dirtSpec = getTerrainEdgeBarrierSpec('pathDirt_0', 0, 'pathEdge_d_0_0');
  assert.ok(dirtSpec);
  assert.equal(dirtSpec.kind, 'edge');
  assert.equal(dirtSpec.elevationLiftPx, 3);
  assert.equal(dirtSpec.closedMask, 15);
  assert.deepEqual(dirtSpec.thickness, { n: 8, e: 8, s: 8, w: 8 });

  const terraceSpec = getTerrainEdgeBarrierSpec('pathCobble_0', 0, 'pathEdge_t_15_15');
  assert.ok(terraceSpec);
  assert.equal(terraceSpec.kind, 'edge');
  assert.equal(terraceSpec.elevationLiftPx, 5);
  assert.equal(terraceSpec.closedMask, 0);

  // North + South closed on a horizontal stone edge (`cardMask=10=E|W`), South opened by stair
  const floors = [['pathEdge_s_10_0']];
  const rots = [[0]];
  const gridClosed = buildTerrainBarrierGrid(floors, rots);
  assert.equal(gridClosed.canCrossEdge(0, 0, 'up'), false);
  assert.equal(gridClosed.canCrossEdge(0, 0, 'down'), false);
  assert.equal(gridClosed.canCrossEdge(0, 0, 'left'), true);
  assert.equal(gridClosed.canCrossEdge(0, 0, 'right'), true);
  assert.equal(gridClosed.getElevationLiftPxAtPixel(24, 24), 3);

  const gridStaired = buildTerrainBarrierGrid(floors, rots, undefined, [[ORTHO_DIR_S]]);
  assert.equal(gridStaired.canCrossEdge(0, 0, 'up'), false);
  assert.equal(gridStaired.canCrossEdge(0, 0, 'down'), true);
  assert.equal(gridStaired.rectsByTile.get('0,0')?.length, 1);

  // Crossing stair mask on a railing tile MUST be ignored (railings adapt without stairs)
  const railGrid = buildTerrainBarrierGrid([['pathBridge_0']], [[0]], undefined, [[ORTHO_DIR_N]]);
  assert.equal(railGrid.canCrossEdge(0, 0, 'up'), false);
  assert.equal(railGrid.edgeStairs[0][0], null);
});

test('movePlayerWithCornerAssist stops 32px player at closed railing and curb but allows open center and stair crossing', () => {
  const tiles = emptyTiles(7, 7);
  // Tile (3, 3) is a horizontal wooden bridge (open E/W, closed N/S)
  const floorBridge: (string | null)[][] = Array.from({ length: 7 }, () =>
    Array.from({ length: 7 }, () => null)
  );
  const rots: number[][] = Array.from({ length: 7 }, () => Array.from({ length: 7 }, () => 0));
  floorBridge[3][3] = 'pathBridge_0';
  const bridgeGrid = buildTerrainBarrierGrid(floorBridge, rots);

  // Crossing horizontally through the center succeeds cleanly
  const startX = 2 * TILE_SIZE + 8;
  const startY = 3 * TILE_SIZE + 8; // centered vertically inside 48px lane (y+8..y+40)
  const hRes = movePlayerWithCornerAssist({
    tiles,
    x: startX,
    y: startY,
    width: 32,
    height: 32,
    dx: 1,
    dy: 0,
    stepPx: 48,
    assistMarginPx: 20,
    bombs: [],
    ignoreBombIds: new Set(),
    insetPx: 2,
    blockedRects: bridgeGrid.getNearbyBarrierRects(startX, startY, 32, 32, 60),
  });
  assert.equal(hRes.moved, true);
  assert.ok(hRes.x > startX + 30);

  // Crossing vertically onto the closed North railing stops right outside the 7px railing band
  const vStartX = 3 * TILE_SIZE + 8;
  const vStartY = 2 * TILE_SIZE + 8;
  const vRes = movePlayerWithCornerAssist({
    tiles,
    x: vStartX,
    y: vStartY,
    width: 32,
    height: 32,
    dx: 0,
    dy: 1,
    stepPx: 48,
    assistMarginPx: 20,
    bombs: [],
    ignoreBombIds: new Set(),
    insetPx: 2,
    blockedRects: bridgeGrid.getNearbyBarrierRects(vStartX, vStartY, 32, 32, 60),
  });
  // Must stop above tile 3's top edge (y + 32 <= 3 * TILE_SIZE)
  assert.ok(vRes.y + 32 <= 3 * TILE_SIZE + 0.01);

  // Now test a terrain border edge closed on South vs opened by a crossing stair
  const floorEdge: (string | null)[][] = Array.from({ length: 7 }, () =>
    Array.from({ length: 7 }, () => null)
  );
  floorEdge[3][3] = 'pathEdge_t_10_0'; // closed N & S
  const closedEdgeGrid = buildTerrainBarrierGrid(floorEdge, rots);
  const blockedSouth = movePlayerWithCornerAssist({
    tiles,
    x: 3 * TILE_SIZE + 8,
    y: 3 * TILE_SIZE + 8,
    width: 32,
    height: 32,
    dx: 0,
    dy: 1,
    stepPx: 48,
    assistMarginPx: 20,
    bombs: [],
    ignoreBombIds: new Set(),
    insetPx: 2,
    blockedRects: closedEdgeGrid.getNearbyBarrierRects(3 * TILE_SIZE + 8, 3 * TILE_SIZE + 8, 32, 32, 60),
  });
  // South terrace lip is 8px thick (y = 3*48 + 40), so player bottom stops at 3*48 + 40
  assert.ok(blockedSouth.y + 32 <= 3 * TILE_SIZE + 40 + 0.01);

  const stairsGrid: (number | null)[][] = Array.from({ length: 7 }, () =>
    Array.from({ length: 7 }, () => null)
  );
  stairsGrid[3][3] = ORTHO_DIR_S;
  const openEdgeGrid = buildTerrainBarrierGrid(floorEdge, rots, undefined, stairsGrid);
  const crossedSouth = movePlayerWithCornerAssist({
    tiles,
    x: 3 * TILE_SIZE + 8,
    y: 3 * TILE_SIZE + 8,
    width: 32,
    height: 32,
    dx: 0,
    dy: 1,
    stepPx: 48,
    assistMarginPx: 20,
    bombs: [],
    ignoreBombIds: new Set(),
    insetPx: 2,
    blockedRects: openEdgeGrid.getNearbyBarrierRects(3 * TILE_SIZE + 8, 3 * TILE_SIZE + 8, 32, 32, 60),
  });
  assert.ok(crossedSouth.y > 3 * TILE_SIZE + 40);
});

test('autoGenerateEdgeStairs centers stairs on runs, spaces long runs, and skips walls/hazards/railings', () => {
  const tiles = emptyTiles(12, 8);
  const floors: (string | null)[][] = Array.from({ length: 8 }, () =>
    Array.from({ length: 12 }, () => null)
  );
  const rots: number[][] = Array.from({ length: 8 }, () => Array.from({ length: 12 }, () => 0));

  // Long run of 8 horizontal stone border tiles along row 3 (x = 2..9), closed N & S
  for (let x = 2; x <= 9; x++) {
    floors[3][x] = 'pathEdge_s_10_0';
  }
  // Block North of x=2..9 with walls so only South side gets crossing stairs
  for (let x = 2; x <= 9; x++) {
    tiles[2][x] = TileType.WALL;
  }
  // Put water hazard south of x=5 so it cannot receive a stair
  floors[4][5] = 'pathWater_0';
  // Put a railing facing closed North south of x=8
  floors[4][8] = 'pathBridge_0';

  const generated = autoGenerateEdgeStairs(tiles, floors, rots);
  assert.ok(generated);
  for (let x = 2; x <= 9; x++) {
    assert.equal((generated[3][x] ?? 0) & ORTHO_DIR_N, 0, 'North faces wall so no North stair');
  }
  // Water and closed railing neighbors must never get stairs
  assert.equal((generated[3][5] ?? 0) & ORTHO_DIR_S, 0);
  assert.equal((generated[3][8] ?? 0) & ORTHO_DIR_S, 0);
  // Segment x=2..4 (len 3) gets centered stair at x=3
  assert.equal((generated[3][3] ?? 0) & ORTHO_DIR_S, ORTHO_DIR_S);
  // Segment x=6..7 (len 2) gets stair at x=7
  assert.equal((generated[3][7] ?? 0) & ORTHO_DIR_S, ORTHO_DIR_S);

  // sanitizeEdgeStairsGrid removes stale stair bits on tiles that lose borders
  floors[3][3] = null;
  const sanitized = sanitizeEdgeStairsGrid(generated, floors, rots);
  assert.equal(sanitized?.[3][3] ?? null, null);
});

test('MapEditor edgeStair mode toggles stairs on terrain borders, rejects railings, and persists cleanly', () => {
  const map = createDefaultCustomMap();
  // Ensure clean interior cells
  map.tiles[6][6] = TileType.EMPTY;
  map.tiles[6][7] = TileType.EMPTY;
  map.floorTiles[6][6] = 'pathEdge_t_10_0'; // closed N+S
  map.floorTiles[6][7] = 'pathBridge_0'; // railing

  // Clicking railing with edgeStair must reject with helpful Spanish notice
  const railReject = applyMapEditorCellAction(map, 7, 6, {
    mode: 'edgeStair',
    rotation: 0,
  });
  assert.equal(railReject.next, null);
  assert.ok(railReject.notice?.toLowerCase().includes('baranda'));

  // Clicking closed North edge on terrain border adds ORTHO_DIR_N
  const addRes = applyMapEditorCellAction(map, 6, 6, {
    mode: 'edgeStair',
    rotation: 0,
  });
  assert.ok(addRes.next);
  assert.equal(addRes.next.edgeStairs?.[6]?.[6], ORTHO_DIR_N);

  // Round-trips through normalizeCustomMapData
  const normalized = normalizeCustomMapData(JSON.parse(JSON.stringify(addRes.next)));
  assert.ok(normalized);
  assert.equal(normalized.edgeStairs?.[6]?.[6], ORTHO_DIR_N);

  // Clicking same edge again toggles it off
  const removeRes = applyMapEditorCellAction(addRes.next, 6, 6, {
    mode: 'edgeStair',
    rotation: 0,
  });
  assert.ok(removeRes.next);
  assert.equal(removeRes.next.edgeStairs?.[6]?.[6] ?? null, null);

  // autoGenerateMapEdgeStairs fills open border edges cleanly
  const autoRes = autoGenerateMapEdgeStairs(map);
  assert.ok(autoRes.next);
  assert.ok(autoRes.count >= 1);
  assert.ok(getEdgeClosedMask(map.floorTiles[6][6], 0, null) !== 0);
});

test('autoGenerateEdgeStairs ignores flanking wall pillars to skip outer corners and never double-stacks stairs', () => {
  const tiles = emptyTiles(13, 13);
  // Checkerboard (even, even) WALL pillars outside a 5x5 plateau x=3..7, y=3..7
  for (let y = 2; y < 12; y += 2) {
    for (let x = 2; x < 12; x += 2) {
      if (x >= 3 && x <= 7 && y >= 3 && y <= 7) continue;
      tiles[y][x] = TileType.WALL;
    }
  }

  const floors: (string | null)[][] = Array.from({ length: 13 }, () =>
    Array.from({ length: 13 }, () => 'pathFill_0')
  );
  const overlays: (string | null)[][] = Array.from({ length: 13 }, () =>
    Array.from({ length: 13 }, () => null)
  );
  const rots: number[][] = Array.from({ length: 13 }, () => Array.from({ length: 13 }, () => 0));

  // Paint 5x5 edgeDirt rectangle at (3..7, 3..7)
  for (let y = 3; y <= 7; y += 1) {
    for (let x = 3; x <= 7; x += 1) {
      let card = 0;
      if (y > 3) card |= ORTHO_DIR_N;
      if (x < 7) card |= ORTHO_DIR_E;
      if (y < 7) card |= ORTHO_DIR_S;
      if (x > 3) card |= ORTHO_DIR_W;
      let corners = 0;
      if (x < 7 && y > 3) corners |= 1; // NE
      if (x < 7 && y < 7) corners |= 2; // SE
      if (x > 3 && y < 7) corners |= 4; // SW
      if (x > 3 && y > 3) corners |= 8; // NW
      overlays[y][x] = `pathEdge_d_${card}_${corners}`;
    }
  }

  const stairs = autoGenerateEdgeStairs(tiles, floors, rots, overlays);
  assert.ok(stairs);

  const coords: Array<{ x: number; y: number; mask: number }> = [];
  for (let y = 3; y <= 7; y += 1) {
    for (let x = 3; x <= 7; x += 1) {
      const mask = stairs[y]?.[x] ?? 0;
      if (mask === 0) continue;
      // Never double-stack two perpendicular stairs on the same tile
      assert.equal(mask & (mask - 1), 0, `Tile (${x},${y}) must have at most 1 stair direction, got mask=${mask}`);
      // Outer corner tiles of the 5x5 rectangle must not get stairs when straight segments exist
      const isCorner = (x === 3 || x === 7) && (y === 3 || y === 7);
      assert.equal(isCorner, false, `Outer corner (${x},${y}) should not receive a stair`);
      coords.push({ x, y, mask });
    }
  }

  assert.ok(coords.length >= 2 && coords.length <= 6, `Expected 2..6 spaced stairs on 5x5 plateau, got ${coords.length}`);
  for (let i = 0; i < coords.length; i += 1) {
    for (let j = i + 1; j < coords.length; j += 1) {
      const dist = Math.abs(coords[i].x - coords[j].x) + Math.abs(coords[i].y - coords[j].y);
      assert.ok(dist >= 3, `Stairs (${coords[i].x},${coords[i].y}) and (${coords[j].x},${coords[j].y}) are too close (${dist})`);
    }
  }
});

test('30x30 player glides smoothly into edgeDirt, asymmetric edgeTerrace, and bridge corridors without wedging', () => {
  const tiles = emptyTiles(9, 7);
  const floors: (string | null)[][] = Array.from({ length: 7 }, () =>
    Array.from({ length: 9 }, () => null)
  );
  const rots: number[][] = Array.from({ length: 7 }, () => Array.from({ length: 9 }, () => 0));

  // Corridor row y=3: (2,3) entry -> (3,3) edgeDirt (n=8,s=8) -> (4,3) asymmetric edgeTerrace (n=6,s=8) -> (5,3) bridge (n=7,s=7)
  floors[3][3] = 'pathEdge_d_10_0';
  floors[3][4] = 'pathEdge_t_10_0';
  floors[3][5] = 'pathBridge_0';
  const grid = buildTerrainBarrierGrid(floors, rots);

  // Start slightly off-center (+4px down) in open tile (2,3) and walk right through all three constrained corridors
  let px = 2 * TILE_SIZE + 9;
  let py = 3 * TILE_SIZE + 13;
  for (let step = 0; step < 30; step++) {
    const res = movePlayerWithCornerAssist({
      tiles,
      x: px,
      y: py,
      width: 30,
      height: 30,
      dx: 1,
      dy: 0,
      stepPx: 6,
      assistMarginPx: 20,
      bombs: [],
      ignoreBombIds: new Set(),
      insetPx: 2,
      barrierInsetPx: 1.5,
      blockedRects: grid.getNearbyBarrierRects(px, py, 30, 30, 18),
    });
    assert.equal(res.moved, true, `Player stalled on step ${step} at x=${px.toFixed(1)}, y=${py.toFixed(1)}`);
    px = res.x;
    py = res.y;
  }
  assert.ok(px >= 5 * TILE_SIZE + 20, `Expected player to cross through bridge at x>=260, got ${px}`);
});


