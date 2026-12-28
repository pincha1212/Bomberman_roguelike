import assert from 'node:assert/strict';
import test from 'node:test';
import {
  WOOD_ON_LAVA_BRIDGE_NOTICE,
  canPlaceBridgeOverSurface,
  isAnyStairsFloorKey,
  isBridgeFloorKey,
  isHazardousFloorKey,
  isLavaSurfaceKey,
  isStoneBridgeOrStairKey,
  isWaterSurfaceKey,
  isWoodBridgeOrStairKey,
} from '../engine/orthogonalAutotileAtlas';
import { generateArcadeStage } from './dungeon';
import {
  applyMapEditorCellAction,
  createDefaultCustomMap,
  generateRandomMapLayers,
  isCustomMapPlayable,
} from './mapEditor';
import {
  autoDecorateMap,
  createPropRuntimeStates,
  isStealthVegetationKind,
  reactPropsToBlast,
  rustlePropsNearEntity,
} from './mapProps';
import {
  ROOM_COMPOSITION_OPTIONS,
  generateConnectedRoomsLayout,
  type RoomCompositionArchetype,
  type RoomConnectorKind,
} from './roomDungeonGenerator';
import { TileType, type WallThemeId } from './types';

const ALL_BIOMES: readonly WallThemeId[] = [
  'stone',
  'ice',
  'volcanic',
  'moss',
  'coral',
  'obsidian',
  'sandstone',
];

function collectReachable(
  width: number,
  height: number,
  tiles: TileType[][],
  voidMask: boolean[][],
  floorTiles: (string | null)[][],
  platformOverlays: (string | null)[][],
  start: { x: number; y: number }
): Set<string> {
  const visited = new Set<string>();
  const queue = [start];
  visited.add(`${start.x},${start.y}`);
  while (queue.length > 0) {
    const cur = queue.shift()!;
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
      if (tiles[ny][nx] === TileType.WALL) continue;
      const fk = floorTiles[ny][nx] as never;
      const ok = platformOverlays[ny]?.[nx] as never;
      const isCrossed = isBridgeFloorKey(ok) || isAnyStairsFloorKey(ok) || isBridgeFloorKey(fk) || isAnyStairsFloorKey(fk);
      if (voidMask[ny][nx] && !isCrossed) continue;
      if (isHazardousFloorKey(fk, ok)) continue;
      const key = `${nx},${ny}`;
      if (visited.has(key)) continue;
      visited.add(key);
      queue.push({ x: nx, y: ny });
    }
  }
  return visited;
}

test('generateConnectedRoomsLayout is deterministic for identical seeds', () => {
  const a = generateConnectedRoomsLayout({
    width: 29,
    height: 23,
    targetRooms: 5,
    connectorKind: 'mixed',
    composition: 'central_hub',
    wallTheme: 'moss',
    seed: 'seed-alpha-123',
  });
  const b = generateConnectedRoomsLayout({
    width: 29,
    height: 23,
    targetRooms: 5,
    connectorKind: 'mixed',
    composition: 'central_hub',
    wallTheme: 'moss',
    seed: 'seed-alpha-123',
  });
  assert.equal(a.ascii, b.ascii);
  assert.deepEqual(a.rooms, b.rooms);
  assert.deepEqual(a.spawnPoints, b.spawnPoints);
  assert.deepEqual(a.floorTiles, b.floorTiles);
  assert.deepEqual(a.platformOverlays, b.platformOverlays);
  assert.equal(a.validation.valid, true);
});

test('all generated rooms are fully connected and BFS-validated for 2, 4, 6 and 9 rooms', () => {
  const cases = [
    { width: 25, height: 21, targetRooms: 2 },
    { width: 29, height: 23, targetRooms: 4 },
    { width: 33, height: 25, targetRooms: 6 },
    { width: 37, height: 29, targetRooms: 9 },
  ];

  for (const cfg of cases) {
    const res = generateConnectedRoomsLayout({
      ...cfg,
      connectorKind: 'stone_bridge',
      includeBlocks: true,
      seed: `conn-${cfg.targetRooms}`,
    });

    assert.ok(res.rooms.length >= 2, `expected >= 2 rooms for target ${cfg.targetRooms}`);
    assert.ok(res.corridors.length >= res.rooms.length - 1);
    assert.equal(
      res.validation.valid,
      true,
      `validation failed for ${cfg.targetRooms} rooms: ${JSON.stringify(res.validation)}`
    );

    const reachable = collectReachable(
      res.width,
      res.height,
      res.tiles,
      res.voidMask,
      res.floorTiles,
      res.platformOverlays,
      res.entrance
    );

    assert.ok(
      reachable.has(`${res.exit.x},${res.exit.y}`),
      `exit must be reachable from entrance (${cfg.targetRooms} rooms)`
    );

    for (const room of res.rooms) {
      const hasReachableFloor = (() => {
        for (let y = room.y + 1; y < room.y + room.h - 1; y++) {
          for (let x = room.x + 1; x < room.x + room.w - 1; x++) {
            if (reachable.has(`${x},${y}`)) return true;
          }
        }
        return false;
      })();
      assert.ok(hasReachableFloor, `room ${room.id} must be reachable (${cfg.targetRooms} rooms)`);
    }

    assert.notEqual(res.tiles[res.entrance.y][res.entrance.x], TileType.BLOCK);
    assert.notEqual(res.tiles[res.exit.y][res.exit.x], TileType.BLOCK);
    for (const sp of res.spawnPoints) {
      assert.notEqual(res.tiles[sp.y][sp.x], TileType.BLOCK);
      assert.notEqual(res.tiles[sp.y][sp.x], TileType.WALL);
    }
    for (const corridor of res.corridors) {
      for (const cell of corridor.cells) {
        assert.notEqual(res.tiles[cell.y][cell.x], TileType.BLOCK);
        assert.notEqual(res.tiles[cell.y][cell.x], TileType.WALL);
      }
    }
  }
});

test('all 5 composition archetypes and all 7 biomes generate valid connected rooms with uniform palette', () => {
  const archetypes = ROOM_COMPOSITION_OPTIONS.map((o) => o.id).filter(
    (id): id is Exclude<RoomCompositionArchetype, 'auto'> => id !== 'auto'
  );
  for (const composition of archetypes) {
    for (const biome of ALL_BIOMES) {
      const res = generateConnectedRoomsLayout({
        width: 31,
        height: 25,
        targetRooms: 5,
        composition,
        wallTheme: biome,
        connectorKind: 'mixed',
        includeBlocks: true,
        allowBiomeHazards: true,
        seed: `arch-${composition}-${biome}`,
      });
      assert.equal(res.wallTheme, biome);
      assert.equal(res.composition, composition);
      assert.equal(
        res.validation.valid,
        true,
        `validation failed for ${composition} / ${biome}: ${JSON.stringify(res.validation)}`
      );
      assert.equal(res.validation.woodOnLavaCells.length, 0);
      assert.ok(res.rooms.length >= 2);
      assert.ok(res.spawnPoints.length === 4);
    }
  }
});

test('wood bridges are strictly forbidden over lava while stone bridges cross lava and preserve animated liquid underneath', () => {
  // Pure predicate checks
  assert.equal(canPlaceBridgeOverSurface('pathWoodStairs_0', 'pathFill_12').allowed, false);
  assert.equal(canPlaceBridgeOverSurface('pathBridge_m_10_0', 'pathFill_13').allowed, false);
  assert.equal(canPlaceBridgeOverSurface('pathBridge_8', 'pathFill_12').allowed, true);
  assert.equal(canPlaceBridgeOverSurface('pathStairs_m_10_0', 'pathFill_13').allowed, true);
  assert.equal(canPlaceBridgeOverSurface('pathWoodStairs_0', 'pathFill_9').allowed, true);
  assert.equal(canPlaceBridgeOverSurface('pathBridge_8', 'pathFill_10').allowed, true);

  // Generator must override wood_stairs -> stone whenever crossing lava in volcanic/obsidian biomes
  for (const biome of ['volcanic', 'obsidian'] as const) {
    const res = generateConnectedRoomsLayout({
      width: 31,
      height: 25,
      targetRooms: 5,
      composition: 'split_hazard',
      wallTheme: biome,
      connectorKind: 'wood_stairs',
      allowBiomeHazards: true,
      seed: `lava-safety-${biome}`,
    });
    assert.equal(res.validation.woodOnLavaCells.length, 0);
    let lavaBridges = 0;
    for (let y = 0; y < res.height; y++) {
      for (let x = 0; x < res.width; x++) {
        const fk = res.floorTiles[y][x];
        const ok = res.platformOverlays[y][x];
        if (isLavaSurfaceKey(fk) && ok) {
          assert.equal(isWoodBridgeOrStairKey(ok), false, `wood crossing ${ok} leaked over lava`);
          assert.equal(isStoneBridgeOrStairKey(ok), true, `lava crossing ${ok} must be stone`);
          lavaBridges += 1;
        }
      }
    }
    assert.ok(lavaBridges >= 0);
  }

  // Manual Map Editor enforcement
  let map = createDefaultCustomMap();
  // Paint lava at (5,5)
  const lavaPaint = applyMapEditorCellAction(map, 5, 5, {
    mode: 'floor',
    selectedTile: TileType.WALL,
    rotation: 0,
    selectedFloorKey: 'pathFill_12',
  });
  assert.ok(lavaPaint.next);
  map = lavaPaint.next!;
  assert.equal(map.floorTiles[5][5], 'pathFill_12');

  // Attempt wood bridge over lava -> blocked with notice!
  const woodOnLava = applyMapEditorCellAction(map, 5, 5, {
    mode: 'floor',
    selectedTile: TileType.WALL,
    rotation: 0,
    selectedFloorKey: 'pathWoodStairs_0',
  });
  assert.equal(woodOnLava.next, null);
  assert.equal(woodOnLava.notice, WOOD_ON_LAVA_BRIDGE_NOTICE);

  // Place stone crossing over lava -> succeeds AND preserves lava in floorTiles!
  const stoneOnLava = applyMapEditorCellAction(map, 5, 5, {
    mode: 'floor',
    selectedTile: TileType.WALL,
    rotation: 0,
    selectedFloorKey: 'pathBridge_8',
  });
  assert.ok(stoneOnLava.next);
  assert.equal(stoneOnLava.next!.floorTiles[5][5], 'pathFill_12');
  assert.equal(stoneOnLava.next!.platformOverlays?.[5]?.[5], 'pathBridge_8');

  // Paint water at (6,5), then place wood bridge -> succeeds AND preserves water underneath!
  const waterPaint = applyMapEditorCellAction(stoneOnLava.next!, 6, 5, {
    mode: 'floor',
    selectedTile: TileType.WALL,
    rotation: 0,
    selectedFloorKey: 'pathFill_9',
  });
  assert.ok(waterPaint.next);
  const woodOnWater = applyMapEditorCellAction(waterPaint.next!, 6, 5, {
    mode: 'floor',
    selectedTile: TileType.WALL,
    rotation: 0,
    selectedFloorKey: 'pathWoodStairs_0',
  });
  assert.ok(woodOnWater.next);
  assert.equal(isWaterSurfaceKey(woodOnWater.next!.floorTiles[5][6]), true);
  assert.equal(woodOnWater.next!.platformOverlays?.[5]?.[6], 'pathWoodStairs_m_8_0');

  // Painting lava onto existing wood bridge at (6,5) -> blocked with notice!
  const lavaOnWood = applyMapEditorCellAction(woodOnWater.next!, 6, 5, {
    mode: 'floor',
    selectedTile: TileType.WALL,
    rotation: 0,
    selectedFloorKey: 'pathFill_13',
  });
  assert.equal(lavaOnWood.next, null);
  assert.equal(lavaOnWood.notice, WOOD_ON_LAVA_BRIDGE_NOTICE);
});

test('connectorKind emits valid stone or wood bridge/stair keys and keeps ascii markers', () => {
  const kinds: RoomConnectorKind[] = ['mixed', 'stone_bridge', 'stone_stairs', 'wood_stairs'];
  for (const kind of kinds) {
    const res = generateConnectedRoomsLayout({
      width: 29,
      height: 23,
      targetRooms: 4,
      connectorKind: kind,
      wallTheme: 'moss',
      seed: `kind-${kind}`,
    });
    assert.equal(res.validation.valid, true);
    assert.ok(res.ascii.includes('.'));
    assert.ok(res.ascii.includes('+'));
    assert.ok(res.ascii.includes('#'));
    assert.ok(res.ascii.includes('E'));
    assert.ok(res.ascii.includes('S'));
  }
});

test('generateRandomMapLayers keeps uniform biome wallTheme and passes isCustomMapPlayable', () => {
  const base = createDefaultCustomMap();
  const next = generateRandomMapLayers(
    { ...base, wallTheme: 'coral' },
    {
      floors: true,
      walls: true,
      blocks: true,
      rails: false,
      decorate: true,
      rooms: 5,
      connectedRooms: true,
      connectorKind: 'mixed',
      composition: 'branching_loop',
    },
    'editor-rooms-seed',
    'mixed'
  );

  assert.equal(next.wallTheme, 'coral');
  assert.equal(next.wallThemes, undefined, 'connectedRooms must apply a single uniform biome palette');
  assert.ok(next.width >= 25);
  assert.ok(next.height >= 21);
  assert.equal(next.customSpawns?.length, 4);
  assert.equal(isCustomMapPlayable(next), true);

  for (const roomCount of [2, 4, 6, 9]) {
    const map = generateRandomMapLayers(
      base,
      {
        floors: true,
        walls: true,
        blocks: true,
        rails: false,
        decorate: true,
        rooms: roomCount,
        connectedRooms: true,
        connectorKind: 'mixed',
      },
      `playable-${roomCount}`,
      'mixed'
    );
    assert.equal(map.customSpawns?.length, 4, `expected 4 spawns for ${roomCount} rooms`);
    assert.equal(isCustomMapPlayable(map), true, `connectedRooms map with ${roomCount} rooms must pass isCustomMapPlayable`);
  }
});

test('stealth vegetation generates across all 7 biomes, rustles on movement, and clears cleanly on blast without scorch holes', () => {
  for (const biome of ALL_BIOMES) {
    const layout = generateConnectedRoomsLayout({
      width: 29,
      height: 23,
      targetRooms: 4,
      wallTheme: biome,
      seed: `stealth-${biome}`,
      includeBlocks: true,
    });
    const props = autoDecorateMap(
      {
        width: layout.width,
        height: layout.height,
        tiles: layout.tiles,
        floorTiles: layout.floorTiles,
        platformOverlays: layout.platformOverlays,
        voidMask: layout.voidMask,
        rails: [],
        customSpawns: layout.spawnPoints,
        wallTheme: biome,
      },
      1234,
      { density: 'medium', layerScope: 'all' }
    );
    const stealthProps = props.filter((p) => isStealthVegetationKind(p.kind));
    assert.ok(stealthProps.length > 0, `expected stealth vegetation in biome ${biome}`);

    for (const sp of stealthProps) {
      assert.equal(layout.tiles[sp.gy][sp.gx], TileType.EMPTY, 'stealth vegetation must be on walkable EMPTY tiles');
      assert.equal(
        isHazardousFloorKey(layout.floorTiles[sp.gy][sp.gx], layout.platformOverlays[sp.gy][sp.gx]),
        false,
        'stealth vegetation must not spawn on unbridged water/lava'
      );
    }

    const states = createPropRuntimeStates(stealthProps.slice(0, 2));
    const target = stealthProps[0];
    rustlePropsNearEntity(states, target.gx, target.gy, 'left');
    assert.ok((states.get(`${target.gx},${target.gy}`)?.rustleTimerMs ?? 0) > 0, 'stealth prop must rustle on step');

    const reaction = reactPropsToBlast(states, [{ gx: target.gx, gy: target.gy }], 48, biome);
    assert.equal(states.get(`${target.gx},${target.gy}`)?.damageState, 'destroyed', 'blast must destroy stealth cover immediately');
    for (const d of reaction.decals) {
      assert.notEqual(d.kind, 'scorch');
      assert.notEqual(d.kind, 'slag_crack');
    }
  }
});

test('campaign generateArcadeStage supports connectedRooms mode with enemies, items, and uniform biome', () => {
  for (const level of [2, 6, 10, 14, 18, 22, 26]) {
    const stage = generateArcadeStage({
      seed: `camp-rooms-${level}`,
      level,
      playerCount: 4,
      connectedRooms: true,
    });
    assert.equal(stage.wallThemes, undefined);
    assert.ok(stage.spawnPoints && stage.spawnPoints.length === 4);
    assert.ok(stage.enemySpawns.length >= 4);
    assert.ok(stage.itemSpawns.length >= 1);
    assert.equal(stage.platform, null);
    assert.equal(stage.castleLayout, null);
  }
});
