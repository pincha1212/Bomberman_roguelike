import test from 'node:test';
import assert from 'node:assert/strict';
import { BIOME_MUSIC_PRESETS, getBiomeMusicPreset } from './audioController';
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
