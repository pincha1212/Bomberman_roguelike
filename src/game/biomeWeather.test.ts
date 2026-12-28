import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BIOME_WEATHER_CONFIGS,
  getBiomeWeatherConfig,
  getBiomeWeatherParticleCount,
  sampleBiomeWeatherParticle,
} from './biomeWeather';
import { VALID_WALL_THEMES } from './floorBiomePalette';

test('biomeWeather covers all 7 biomes with active particle budgets in all quality modes', () => {
  assert.ok(getBiomeWeatherParticleCount('low') > 0);
  assert.ok(getBiomeWeatherParticleCount('medium') > getBiomeWeatherParticleCount('low'));
  assert.ok(getBiomeWeatherParticleCount('high') > getBiomeWeatherParticleCount('medium'));

  for (const biome of VALID_WALL_THEMES) {
    const cfg = getBiomeWeatherConfig(biome);
    assert.ok(cfg);
    assert.equal(cfg, BIOME_WEATHER_CONFIGS[biome]);
    assert.ok(cfg.baseAlpha > 0 && cfg.baseAlpha <= 1);
    assert.ok(cfg.sizePx > 0);
  }
});

test('sampleBiomeWeatherParticle moves deterministically within wrapped viewport bounds', () => {
  const ice = getBiomeWeatherConfig('ice');
  const p0 = sampleBiomeWeatherParticle(3, 0, 800, 600, ice);
  const p1 = sampleBiomeWeatherParticle(3, 1200, 800, 600, ice);
  assert.notEqual(p0.y, p1.y, 'Snowflakes should drift vertically over time');
  assert.ok(p1.x >= -24 && p1.x <= 824);
  assert.ok(p1.y >= -24 && p1.y <= 624);
  assert.ok(p1.alpha > 0 && p1.alpha <= 1);

  const lava = getBiomeWeatherConfig('volcanic');
  assert.ok(lava.vy < 0, 'Volcanic embers should rise upward');
});
