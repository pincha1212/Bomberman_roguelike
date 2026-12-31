import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BIOME_MUSIC_PRESETS,
  computeSpatialAudioParams,
  getBiomeMusicPreset,
} from './audioController';
import type { WallThemeId } from '../game/types';

const ALL_THEMES: WallThemeId[] = [
  'stone',
  'ice',
  'volcanic',
  'moss',
  'coral',
  'obsidian',
  'sandstone',
];

test('BIOME_MUSIC_PRESETS covers all 7 biomes with distinct playable chiptune specs', () => {
  const seenTempos = new Set<number>();
  const seenLeads = new Set<string>();

  for (const theme of ALL_THEMES) {
    const preset = BIOME_MUSIC_PRESETS[theme];
    assert.ok(preset, `Missing preset for ${theme}`);
    assert.ok(preset.tempo >= 100 && preset.tempo <= 170, `Invalid tempo for ${theme}`);
    assert.ok(preset.bassNotes.length >= 16, `Expected bass loop for ${theme}`);
    assert.ok(preset.leadMelody.length >= 16, `Expected lead loop for ${theme}`);
    assert.ok(preset.bassGain > 0 && preset.leadGain > 0);
    seenTempos.add(preset.tempo);
    seenLeads.add(preset.leadMelody.join(','));
  }

  assert.equal(seenLeads.size, ALL_THEMES.length, 'Each biome should have its own distinct melody');
  assert.ok(seenTempos.size >= 6, 'Biomes should vary rhythm/tempo');
  assert.equal(getBiomeMusicPreset('volcanic').tempo, 142);
  assert.equal(getBiomeMusicPreset('ice').leadWave, 'triangle');
});

test('computeSpatialAudioParams gates out-of-viewport sources and attenuates by proximity', () => {
  const bounds = { minX: 100, minY: 100, maxX: 700, maxY: 500 };

  const centered = computeSpatialAudioParams({
    sourceX: 400,
    sourceY: 300,
    listenerX: 400,
    listenerY: 300,
    viewportBounds: bounds,
    maxRadiusPx: 420,
  });
  assert.equal(centered.audible, true);
  assert.equal(centered.gainScale, 1);
  assert.equal(centered.pan, 0);

  const midRight = computeSpatialAudioParams({
    sourceX: 580,
    sourceY: 300,
    listenerX: 400,
    listenerY: 300,
    viewportBounds: bounds,
    maxRadiusPx: 420,
  });
  assert.equal(midRight.audible, true);
  assert.ok(midRight.gainScale < 0.7 && midRight.gainScale > 0.25);
  assert.ok(midRight.pan > 0.35 && midRight.pan <= 0.82);

  const left = computeSpatialAudioParams({
    sourceX: 220,
    sourceY: 300,
    listenerX: 400,
    listenerY: 300,
    viewportBounds: bounds,
    maxRadiusPx: 420,
  });
  assert.equal(left.audible, true);
  assert.ok(left.pan < -0.35);

  const offScreen = computeSpatialAudioParams({
    sourceX: 760,
    sourceY: 300,
    listenerX: 400,
    listenerY: 300,
    viewportBounds: bounds,
    maxRadiusPx: 900,
  });
  assert.equal(offScreen.audible, false);
  assert.equal(offScreen.gainScale, 0);
});
