import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MAP_PROP_ORDER,
  MAP_PROPS_CATALOG,
  autoDecorateMap,
  isMapPropKind,
  sanitizeMapProps,
} from './mapProps';
import { TileType } from './types';

function makeSimpleArena(width = 15, height = 13) {
  const tiles = Array.from({ length: height }, (_, y) =>
    Array.from({ length: width }, (_, x) => {
      if (x === 0 || y === 0 || x === width - 1 || y === height - 1) return TileType.WALL;
      if (x % 2 === 0 && y % 2 === 0) return TileType.WALL;
      return TileType.EMPTY;
    })
  );
  const floorTiles = Array.from({ length: height }, () =>
    Array.from({ length: width }, () => null as string | null)
  );
  const voidMask = Array.from({ length: height }, () =>
    Array.from({ length: width }, () => false)
  );
  // Carve one void cell and one lava hazard cell to verify auto-decorate skips them
  voidMask[5][5] = true;
  tiles[5][5] = TileType.WALL;
  floorTiles[3][5] = 'lava_0';
  const rails = [{ gx: 7, gy: 5, kind: 'straight' as const, rotation: 0 as const }];
  return {
    name: 'Test Arena',
    width,
    height,
    tiles,
    floorTiles,
    voidMask,
    rails,
    wallTheme: 'moss' as const,
  };
}

test('MAP_PROPS_CATALOG exposes exactly 20 valid biome props', () => {
  assert.equal(MAP_PROP_ORDER.length, 20);
  for (const kind of MAP_PROP_ORDER) {
    assert.equal(isMapPropKind(kind), true);
    assert.ok(MAP_PROPS_CATALOG[kind].label.length > 0);
    assert.ok(MAP_PROPS_CATALOG[kind].biomes.length > 0);
  }
  assert.equal(isMapPropKind('invalid_prop'), false);
});

test('autoDecorateMap never places props on walls, voids, hazards, rails, or spawns', () => {
  const arena = makeSimpleArena();
  const props = autoDecorateMap(arena, 42);
  assert.ok(props.length >= 6, `Expected at least 6 props, got ${props.length}`);

  const spawns = [
    { x: 1, y: 1 },
    { x: arena.width - 2, y: 1 },
    { x: 1, y: arena.height - 2 },
    { x: arena.width - 2, y: arena.height - 2 },
  ];

  const seen = new Set<string>();
  for (const p of props) {
    const key = `${p.gx},${p.gy}`;
    assert.equal(seen.has(key), false, `Duplicate prop at ${key}`);
    seen.add(key);
    assert.equal(arena.voidMask[p.gy][p.gx], false);
    assert.equal(arena.tiles[p.gy][p.gx], TileType.EMPTY);
    assert.notEqual(arena.floorTiles[p.gy][p.gx], 'lava_0');
    assert.equal(
      arena.rails.some((r) => r.gx === p.gx && r.gy === p.gy),
      false
    );
    assert.equal(
      spawns.some((sp) => sp.x === p.gx && sp.y === p.gy),
      false
    );
  }
});

test('autoDecorateMap is deterministic for the same seed', () => {
  const arena = makeSimpleArena();
  assert.deepEqual(autoDecorateMap(arena, 999), autoDecorateMap(arena, 999));
});

test('sanitizeMapProps strips out-of-bounds, duplicates, and props on walls', () => {
  const arena = makeSimpleArena();
  const sanitized = sanitizeMapProps(
    [
      { gx: 0, gy: 0, kind: 'bush' },
      { gx: 2, gy: 2, kind: 'lantern' }, // WALL
      { gx: 5, gy: 5, kind: 'crystal' }, // VOID
      { gx: 3, gy: 3, kind: 'bush' },
      { gx: 3, gy: 3, kind: 'flowers' }, // duplicate coord
      { gx: 4, gy: 3, kind: 'not_real' },
    ],
    arena.width,
    arena.height,
    arena.tiles,
    arena.voidMask
  );
  assert.deepEqual(sanitized, [{ gx: 3, gy: 3, kind: 'bush', variant: 0 }]);
});
