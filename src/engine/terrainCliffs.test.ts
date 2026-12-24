import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CLIFF_NEIGHBOR_BIT,
  analyzeCliffNeighbors,
  buildCliffGeometry,
  classifyCliffProfile,
  getCliffFaceDepthPx,
  resolveCliffMaterial,
  selectCliffTextureKey,
} from './terrainCliffs';

function grid(width: number, height: number, fill = 0): number[][] {
  return Array.from({ length: height }, () => Array.from({ length: width }, () => fill));
}

test('equal-height surfaces merge without internal cliff edges or corner outlines', () => {
  const elevations = grid(5, 5, 1);
  const geometry = buildCliffGeometry({ elevationMap: elevations, fallbackTheme: 'stone' });
  assert.equal(geometry.faces.length, 0);
  assert.equal(geometry.rims.length, 0);
  assert.equal(geometry.corners.length, 0);
});

test('a 3x3 plateau becomes continuous south and east face runs instead of per-cell walls', () => {
  const elevations = grid(5, 5, 0);
  for (let y = 1; y <= 3; y++) {
    for (let x = 1; x <= 3; x++) elevations[y][x] = 1;
  }

  const geometry = buildCliffGeometry({ elevationMap: elevations, fallbackTheme: 'stone' });
  const south = geometry.faces.filter((face) => face.direction === 'south');
  const east = geometry.faces.filter((face) => face.direction === 'east');

  assert.equal(south.length, 1);
  assert.deepEqual(
    { x: south[0].startX, y: south[0].startY, length: south[0].length, delta: south[0].delta },
    { x: 1, y: 3, length: 3, delta: 1 }
  );
  assert.equal(geometry.faces.filter((face) => face.direction === 'north').length, 1);
  assert.equal(geometry.faces.filter((face) => face.direction === 'west').length, 1);
  assert.equal(east.length, 1);
  assert.deepEqual(
    { x: east[0].startX, y: east[0].startY, length: east[0].length, delta: east[0].delta },
    { x: 3, y: 1, length: 3, delta: 1 }
  );
});

test('delta two creates a deeper face and a distinct cliff texture family', () => {
  const elevations = grid(3, 3, 0);
  elevations[1][1] = 2;
  const geometry = buildCliffGeometry({ elevationMap: elevations, fallbackTheme: 'stone' });
  const face = geometry.faces.find((candidate) => candidate.startX === 1 && candidate.startY === 1);
  assert.ok(face);
  assert.equal(face.delta, 2);
  assert.ok(getCliffFaceDepthPx(2, 48) > getCliffFaceDepthPx(1, 48));
  assert.notEqual(
    selectCliffTextureKey('earth', 1, 17),
    selectCliffTextureKey('earth', 2, 17)
  );
});

test('cardinal and diagonal neighbor bitmasks distinguish lower, equal, and higher cells', () => {
  const elevations = [
    [2, 0, 1],
    [1, 2, 2],
    [3, 3, 3],
  ];
  const masks = analyzeCliffNeighbors({ elevationMap: elevations }, 1, 1);

  assert.equal(masks.lowerMask & CLIFF_NEIGHBOR_BIT.north, CLIFF_NEIGHBOR_BIT.north);
  assert.equal(masks.sameMask & CLIFF_NEIGHBOR_BIT.east, CLIFF_NEIGHBOR_BIT.east);
  assert.equal(masks.higherMask & CLIFF_NEIGHBOR_BIT.south, CLIFF_NEIGHBOR_BIT.south);
  assert.equal(masks.lowerMask & CLIFF_NEIGHBOR_BIT.west, CLIFF_NEIGHBOR_BIT.west);
  assert.equal(masks.diagonalLowerMask & CLIFF_NEIGHBOR_BIT.northEast, CLIFF_NEIGHBOR_BIT.northEast);
  assert.equal(masks.diagonalSameMask & CLIFF_NEIGHBOR_BIT.northWest, CLIFF_NEIGHBOR_BIT.northWest);
  assert.equal(masks.diagonalHigherMask & CLIFF_NEIGHBOR_BIT.southWest, CLIFF_NEIGHBOR_BIT.southWest);
});

test('convex, concave, and diagonal saddle corners produce distinct connector patches', () => {
  const convex = buildCliffGeometry({ elevationMap: [[2, 0], [0, 0]] });
  const convexPatch = convex.corners.find((patch) => patch.x === 1 && patch.y === 1);
  assert.ok(convexPatch);
  assert.equal(convexPatch.kind, 'convex');
  assert.equal(convexPatch.quadrant, 'southEast');

  const concave = buildCliffGeometry({ elevationMap: [[0, 2], [2, 2]] });
  const concavePatch = concave.corners.find((patch) => patch.x === 1 && patch.y === 1);
  assert.ok(concavePatch);
  assert.equal(concavePatch.kind, 'concave');
  assert.equal(concavePatch.quadrant, 'northWest');

  const saddle = buildCliffGeometry({ elevationMap: [[2, 0], [0, 2]] });
  const saddlePatches = saddle.corners.filter((patch) => patch.x === 1 && patch.y === 1);
  assert.equal(saddlePatches.length, 2);
  assert.ok(saddlePatches.every((patch) => patch.kind === 'saddle'));
});

test('material changes split face runs and select different surface textures', () => {
  const elevations = [[1, 1], [0, 0]];
  const materials = [
    ['grass_0', 'cobble_0'],
    ['grass_0', 'cobble_0'],
  ];
  const geometry = buildCliffGeometry({ elevationMap: elevations, materialMap: materials });
  const southRuns = geometry.faces.filter((face) => face.direction === 'south');

  assert.equal(southRuns.length, 2);
  assert.notEqual(southRuns[0].material, southRuns[1].material);
  assert.equal(resolveCliffMaterial('wood_3'), 'wood');
  assert.equal(resolveCliffMaterial('water_2'), 'water');
  assert.equal(resolveCliffMaterial('pathCliff_0'), 'earth');
  assert.notEqual(
    selectCliffTextureKey('earth', 1, 4),
    selectCliffTextureKey('stone', 1, 4)
  );
});

test('void cells do not create false cliffs or corner geometry', () => {
  const elevations = grid(4, 4, 0);
  elevations[1][1] = 2;
  const voidMask = grid(4, 4, 0).map((row) => row.map(() => false));
  voidMask[1][2] = true;
  voidMask[2][1] = true;

  const geometry = buildCliffGeometry({ elevationMap: elevations, voidMask });
  assert.ok(geometry.faces.every((face) => face.lowElevation >= 0));
  assert.ok(geometry.rims.every((run) => run.delta > 0));
});


test('a height-3 fall has one top edge, continuous mid wall rows, and one bottom base', () => {
  assert.deepEqual(
    classifyCliffProfile([3, 2, 1, 0]),
    ['top_edge', 'mid_wall', 'mid_wall', 'bottom_base']
  );
});

test('equal intermediate rows stay inside the same rock wall and never restart grass edges', () => {
  assert.deepEqual(
    classifyCliffProfile([3, 2, 2, 1, 1, 0, 0]),
    ['top_edge', 'mid_wall', 'mid_wall', 'mid_wall', 'mid_wall', 'bottom_base', null]
  );
});

test('separate descending profiles create separate top edges only after the previous base', () => {
  assert.deepEqual(
    classifyCliffProfile([3, 1, 2, 0]),
    ['top_edge', 'bottom_base', 'top_edge', 'bottom_base']
  );
});

test('cliff stack geometry keeps a multi-row descent as one renderable wall stack', () => {
  const elevations = [
    [3, 3],
    [2, 2],
    [1, 1],
    [0, 0],
  ];
  const geometry = buildCliffGeometry({ elevationMap: elevations, fallbackTheme: 'stone' });
  const southStacks = geometry.stacks.filter((stack) => stack.direction === 'south');

  assert.equal(southStacks.length, 1);
  assert.equal(southStacks[0].spanLength, 2);
  assert.equal(southStacks[0].delta, 3);
  assert.equal(southStacks[0].roles[0], 'top_edge');
  assert.equal(southStacks[0].roles.at(-1), 'bottom_base');
  assert.equal(southStacks[0].roles.filter((role) => role === 'top_edge').length, 1);
});
