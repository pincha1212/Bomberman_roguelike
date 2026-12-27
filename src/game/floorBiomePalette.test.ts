import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BIOME_FLOOR_PALETTES,
  VALID_WALL_THEMES,
  createEmptyFloorThemeGrid,
  isValidFloorBiomeId,
  remapFloorPixel,
  resolveEffectiveFloorTheme,
} from './floorBiomePalette';

test('floorBiomePalette validates all 7 biomes and resolves overrides cleanly', () => {
  assert.equal(VALID_WALL_THEMES.length, 7);
  for (const biome of VALID_WALL_THEMES) {
    assert.equal(isValidFloorBiomeId(biome), true);
    assert.ok(BIOME_FLOOR_PALETTES[biome]);
  }
  assert.equal(isValidFloorBiomeId('lava_land'), false);
  assert.equal(isValidFloorBiomeId(null), false);

  assert.equal(
    resolveEffectiveFloorTheme({ cellFloorTheme: 'ice', mapFloorTheme: 'moss', wallTheme: 'stone' }),
    'ice'
  );
  assert.equal(
    resolveEffectiveFloorTheme({ cellFloorTheme: null, mapFloorTheme: 'moss', wallTheme: 'stone' }),
    'moss'
  );
  assert.equal(
    resolveEffectiveFloorTheme({ cellFloorTheme: null, mapFloorTheme: null, wallTheme: 'coral' }),
    'coral'
  );
  assert.equal(resolveEffectiveFloorTheme('obsidian'), 'obsidian');
  assert.equal(resolveEffectiveFloorTheme(undefined), 'stone');

  const grid = createEmptyFloorThemeGrid(4, 3);
  assert.equal(grid.length, 3);
  assert.equal(grid[0].length, 4);
  assert.equal(grid[2][3], null);
});

test('remapFloorPixel preserves stone identity, transparency, dark outlines, and molten lava', () => {
  assert.deepEqual(remapFloorPixel(120, 140, 100, 255, 'stone'), [120, 140, 100, 255]);
  assert.deepEqual(remapFloorPixel(120, 140, 100, 0, 'ice'), [120, 140, 100, 0]);
  assert.deepEqual(remapFloorPixel(8, 8, 8, 255, 'obsidian'), [8, 8, 8, 255]);

  // Fiery molten lava stays untouched even in volcanic/ice/obsidian biomes
  assert.deepEqual(
    remapFloorPixel(245, 110, 20, 255, 'ice', { preserveLava: true }),
    [245, 110, 20, 255]
  );
  assert.deepEqual(
    remapFloorPixel(250, 195, 40, 255, 'obsidian', { preserveLava: true }),
    [250, 195, 40, 255]
  );
});

test('remapFloorPixel shifts grass/stone distinctly per biome while preserving luminance contrast', () => {
  const darkStone = remapFloorPixel(70, 72, 76, 255, 'sandstone');
  const lightStone = remapFloorPixel(165, 168, 174, 255, 'sandstone');
  assert.ok(lightStone[0] > darkStone[0], 'Light stone should remain brighter than dark stone');
  assert.ok(lightStone[0] > lightStone[2], 'Sandstone stone should shift warm ochre');

  const iceGrass = remapFloorPixel(92, 148, 64, 255, 'ice');
  assert.ok(iceGrass[2] > iceGrass[0], 'Ice biome grass should shift cool glacial blue');

  const volcanicGrass = remapFloorPixel(92, 148, 64, 255, 'volcanic');
  assert.ok(volcanicGrass[0] > volcanicGrass[2], 'Volcanic biome grass should shift warm dark ash');

  const obsidianStone = remapFloorPixel(130, 134, 140, 255, 'obsidian');
  assert.ok(obsidianStone[2] >= obsidianStone[1], 'Obsidian stone should shift cool violet-indigo');

  const woodBridge = remapFloorPixel(154, 102, 54, 255, 'ice', { isWoodTile: true });
  assert.ok(woodBridge[0] >= woodBridge[2], 'Wooden planks should stay warm wood even in ice biome');

  // Shoreline grass/mud around a water tile must remap to biome ground ramps, NOT blue water
  const waterBankGrassSand = remapFloorPixel(92, 148, 64, 255, 'sandstone', { isWaterTile: true });
  assert.ok(
    waterBankGrassSand[0] > waterBankGrassSand[2],
    'Sandstone water bank grass should become warm sand, not blue water'
  );
  const waterBankGrassVolc = remapFloorPixel(92, 148, 64, 255, 'volcanic', { isWaterTile: true });
  assert.ok(
    waterBankGrassVolc[0] > waterBankGrassVolc[2],
    'Volcanic water bank grass should become dark ash, not blue water'
  );
  const waterCoreSand = remapFloorPixel(66, 134, 186, 255, 'sandstone', { isWaterTile: true });
  assert.ok(
    waterCoreSand[2] > waterCoreSand[0],
    'Actual water pixels inside the channel must stay water blue/cyan'
  );
});
