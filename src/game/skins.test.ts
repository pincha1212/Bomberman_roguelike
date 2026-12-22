import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CHARACTER_SKINS,
  CHARACTER_SKIN_ORDER,
  getEffectiveHeroColors,
  getSkinDef,
  isValidSkinId,
} from './skins';

test('CHARACTER_SKIN_ORDER covers all defined alternate palettes', () => {
  assert.equal(CHARACTER_SKIN_ORDER.length, 5);
  for (const id of CHARACTER_SKIN_ORDER) {
    const def = CHARACTER_SKINS[id];
    assert.ok(def, `Missing skin definition for ${id}`);
    assert.equal(isValidSkinId(id), true);
    assert.ok(def.label.length > 0);
    assert.ok(def.canvasFilter.length > 0);
  }
  assert.equal(isValidSkinId('nonexistent'), false);
  assert.equal(isValidSkinId(null), false);
});

test('getEffectiveHeroColors keeps original palette and overrides ring/glow/filter on alternate skins', () => {
  const original = getEffectiveHeroColors('classic', 'original');
  assert.equal(original.canvasFilter, 'none');
  assert.equal(original.ring, '#60a5fa');
  assert.equal(original.glow, '#38bdf8');

  const neon = getEffectiveHeroColors('ignis', 'neon');
  assert.equal(neon.ring, CHARACTER_SKINS.neon.ringOverride);
  assert.equal(neon.glow, CHARACTER_SKINS.neon.glowOverride);
  assert.notEqual(neon.canvasFilter, 'none');

  const fallback = getSkinDef(undefined);
  assert.equal(fallback.id, 'original');
});
