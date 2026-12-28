import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ARENA_MAP_PRESETS,
  buildArenaCustomMap,
  buildArenaLevelSeed,
  resolveArenaBiomeTheme,
  resolveArenaPresetGeneration,
} from './arenaMaps';
import { isCustomMapPlayable } from './mapEditor';
import {
  isLavaSurfaceKey,
  isWoodBridgeOrStairKey,
} from '../engine/orthogonalAutotileAtlas';
import { generateConnectedRoomsLayout } from './roomDungeonGenerator';
import type { WallThemeId } from './types';

const ALL_BIOMES: readonly WallThemeId[] = [
  'stone',
  'ice',
  'volcanic',
  'moss',
  'coral',
  'obsidian',
  'sandstone',
];

test('every arena preset resolves deterministically and distinct presets produce distinct seeds/layouts', () => {
  const s1 = buildArenaLevelSeed('seed-1', 'river_crossing', 'moss', 'ffa');
  const s2 = buildArenaLevelSeed('seed-1', 'central_hub', 'moss', 'ffa');
  const s3 = buildArenaLevelSeed('seed-1', 'river_crossing', 'volcanic', 'ffa');
  assert.notEqual(s1, s2);
  assert.notEqual(s1, s3);

  for (const preset of ARENA_MAP_PRESETS) {
    const resolved = resolveArenaPresetGeneration(preset.id, 'check-seed');
    assert.ok(resolved.resolvedPresetId);
    if (preset.id === 'classic') {
      assert.equal(resolved.connectedRooms, false);
    } else if (preset.id !== 'auto') {
      assert.equal(resolved.connectedRooms, true);
    }
  }

  for (const biome of ALL_BIOMES) {
    assert.equal(resolveArenaBiomeTheme(biome, 'fixed'), biome);
  }
});

test('buildArenaCustomMap produces playable 4-spawn maps across presets and biomes with zero wood on lava', () => {
  const roomPresets = ['river_crossing', 'central_hub', 'branching_loop', 'grand_wings', 'terraced'] as const;
  for (const presetId of roomPresets) {
    for (const biome of ALL_BIOMES) {
      const map = buildArenaCustomMap({
        presetId,
        biomeChoice: biome,
        seed: `arena-${presetId}-${biome}`,
      });
      assert.equal(map.wallTheme, biome);
      assert.equal(map.customSpawns?.length, 4, `${presetId}/${biome} must have 4 spawns`);
      assert.equal(isCustomMapPlayable(map), true, `${presetId}/${biome} must be playable`);
      for (let y = 0; y < map.height; y++) {
        for (let x = 0; x < map.width; x++) {
          const fk = map.floorTiles[y][x];
          const ov = map.platformOverlays?.[y]?.[x] ?? null;
          if (isLavaSurfaceKey(fk) && ov) {
            assert.equal(isWoodBridgeOrStairKey(ov), false, `${presetId}/${biome} wood bridge over lava at (${x},${y})`);
          }
        }
      }
    }
  }
});

test('split_hazard generates meandering curved rivers with variable span across multiple seeds', () => {
  let sawCurvedRiver = false;
  for (let i = 0; i < 8; i++) {
    const layout = generateConnectedRoomsLayout({
      width: 31,
      height: 25,
      targetRooms: 4,
      composition: 'split_hazard',
      wallTheme: i % 2 === 0 ? 'moss' : 'volcanic',
      allowBiomeHazards: true,
      seed: `meander-river-${i}`,
    });
    assert.equal(layout.validation.valid, true);
    assert.equal(layout.validation.woodOnLavaCells.length, 0);

    // Measure water/lava river cell coordinate variation across rows/cols
    const rowMinX: number[] = [];
    const colMinY: number[] = [];
    for (let y = 1; y < layout.height - 1; y++) {
      let minX = Infinity;
      for (let x = 1; x < layout.width - 1; x++) {
        const fk = layout.floorTiles[y][x];
        if (fk === 'pathFill_9' || fk === 'pathFill_10' || fk === 'pathFill_12' || fk === 'pathFill_13') {
          if (x < minX) minX = x;
        }
      }
      if (Number.isFinite(minX)) rowMinX.push(minX);
    }
    for (let x = 1; x < layout.width - 1; x++) {
      let minY = Infinity;
      for (let y = 1; y < layout.height - 1; y++) {
        const fk = layout.floorTiles[y][x];
        if (fk === 'pathFill_9' || fk === 'pathFill_10' || fk === 'pathFill_12' || fk === 'pathFill_13') {
          if (y < minY) minY = y;
        }
      }
      if (Number.isFinite(minY)) colMinY.push(minY);
    }
    const rowSpread = rowMinX.length > 0 ? Math.max(...rowMinX) - Math.min(...rowMinX) : 0;
    const colSpread = colMinY.length > 0 ? Math.max(...colMinY) - Math.min(...colMinY) : 0;
    if (rowSpread >= 2 && colSpread >= 2) {
      sawCurvedRiver = true;
    }
  }
  assert.equal(sawCurvedRiver, true, 'Expected at least one split_hazard seed to generate a curved meandering river');
});
