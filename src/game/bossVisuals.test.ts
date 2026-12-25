import assert from 'node:assert/strict';
import test from 'node:test';
import type { BossTypeId } from './types';
import { computeBossPhasePulse, getBossPhaseVisualProfile } from './bossVisuals';

const ALL_BOSSES: readonly BossTypeId[] = [
  'BOSS_ARANA',
  'BOSS_HIELO',
  'BOSS_VOLCAN',
  'BOSS_MUSGO',
  'BOSS_CORAL',
  'BOSS_OBSIDIANA',
  'BOSS_ARENA',
];

test('boss phase visual rhythm escalates smoothly from phase 1 to phase 3 for all 7 bosses', () => {
  for (const bossType of ALL_BOSSES) {
    const p1 = getBossPhaseVisualProfile(bossType, 1, true);
    const p2 = getBossPhaseVisualProfile(bossType, 2, true);
    const p3 = getBossPhaseVisualProfile(bossType, 3, true);

    assert.ok(p2.pulseFreq > p1.pulseFreq, `${bossType}: p2 pulse faster than p1`);
    assert.ok(p3.pulseFreq > p2.pulseFreq, `${bossType}: p3 pulse faster than p2`);
    assert.ok(p2.breathAmp > p1.breathAmp, `${bossType}: p2 breath larger than p1`);
    assert.ok(p3.breathAmp > p2.breathAmp, `${bossType}: p3 breath larger than p2`);
    assert.equal(p1.showOuterRing, false);
    assert.equal(p3.showOuterRing, true);
    assert.equal(p1.spriteFilter, '');
    assert.ok(p2.spriteFilter.length > 0);
    assert.ok(p3.spriteFilter.length > 0);

    // Aura shifts color across phases while remaining valid RGB bytes
    assert.notDeepEqual(p1.auraRgb, p3.auraRgb, `${bossType}: aura tint shifts by phase 3`);
    for (const ch of [...p1.auraRgb, ...p2.auraRgb, ...p3.auraRgb]) {
      assert.ok(Number.isInteger(ch) && ch >= 0 && ch <= 255);
    }

    const pulse = computeBossPhasePulse(1234, p3);
    assert.ok(pulse >= 0 && pulse <= 1);
  }
});
