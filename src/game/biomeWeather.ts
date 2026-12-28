import type { QualityLevel, WallThemeId } from './types';

export type WeatherParticleStyle = 'dust' | 'snow' | 'ember' | 'firefly' | 'bubble' | 'arcane' | 'sand';

export interface BiomeWeatherConfig {
  style: WeatherParticleStyle;
  color: string;
  secondaryColor: string;
  /** Horizontal drift speed in px/sec */
  vx: number;
  /** Vertical drift speed in px/sec (negative rises) */
  vy: number;
  /** Subtle horizontal sway amplitude in px */
  swayAmp: number;
  swayFreq: number;
  baseAlpha: number;
  sizePx: number;
}

export const BIOME_WEATHER_CONFIGS: Record<WallThemeId, BiomeWeatherConfig> = {
  stone: {
    style: 'dust',
    color: '#cbd5e1',
    secondaryColor: '#fef3c7',
    vx: 10,
    vy: 8,
    swayAmp: 6,
    swayFreq: 0.0014,
    baseAlpha: 0.24,
    sizePx: 2,
  },
  ice: {
    style: 'snow',
    color: '#e0f2fe',
    secondaryColor: '#ffffff',
    vx: 14,
    vy: 28,
    swayAmp: 12,
    swayFreq: 0.0022,
    baseAlpha: 0.56,
    sizePx: 3,
  },
  volcanic: {
    style: 'ember',
    color: '#fb923c',
    secondaryColor: '#fde047',
    vx: -8,
    vy: -34,
    swayAmp: 10,
    swayFreq: 0.0031,
    baseAlpha: 0.62,
    sizePx: 2.5,
  },
  moss: {
    style: 'firefly',
    color: '#bef264',
    secondaryColor: '#fef08a',
    vx: 6,
    vy: -6,
    swayAmp: 16,
    swayFreq: 0.0019,
    baseAlpha: 0.54,
    sizePx: 2.5,
  },
  coral: {
    style: 'bubble',
    color: '#a5f3fc',
    secondaryColor: '#f0f9ff',
    vx: 5,
    vy: -22,
    swayAmp: 9,
    swayFreq: 0.0025,
    baseAlpha: 0.42,
    sizePx: 3.5,
  },
  obsidian: {
    style: 'arcane',
    color: '#c084fc',
    secondaryColor: '#f0abfc',
    vx: -6,
    vy: -16,
    swayAmp: 14,
    swayFreq: 0.0021,
    baseAlpha: 0.46,
    sizePx: 2.5,
  },
  sandstone: {
    style: 'sand',
    color: '#fde68a',
    secondaryColor: '#f59e0b',
    vx: 44,
    vy: 10,
    swayAmp: 6,
    swayFreq: 0.0017,
    baseAlpha: 0.34,
    sizePx: 2.5,
  },
};

export function getBiomeWeatherParticleCount(quality: QualityLevel): number {
  if (quality === 'low') return 18;
  if (quality === 'high') return 36;
  return 26;
}

export function getBiomeWeatherConfig(theme: WallThemeId | undefined): BiomeWeatherConfig {
  return (theme && BIOME_WEATHER_CONFIGS[theme]) || BIOME_WEATHER_CONFIGS.stone;
}

function wrapMod(value: number, period: number): number {
  const m = value % period;
  return m < 0 ? m + period : m;
}

/**
 * Pure deterministic ambient particle sampler with zero allocations.
 * Uses only particle index + elapsed ms + viewport bounds so performance is constant.
 */
export function sampleBiomeWeatherParticle(
  index: number,
  timeMs: number,
  width: number,
  height: number,
  config: BiomeWeatherConfig
): { x: number; y: number; alpha: number; size: number; altColor: boolean } {
  const seedA = ((index * 73856093) >>> 0) % 1000 / 1000;
  const seedB = ((index * 19349663) >>> 0) % 1000 / 1000;
  const speedScale = 0.72 + seedA * 0.58;
  const tSec = timeMs * 0.001;
  const pad = 24;
  const spanW = Math.max(1, width + pad * 2);
  const spanH = Math.max(1, height + pad * 2);

  const sway = Math.sin(timeMs * config.swayFreq + index * 2.13) * config.swayAmp;
  const x = wrapMod(seedA * spanW + tSec * config.vx * speedScale + sway, spanW) - pad;
  const y = wrapMod(seedB * spanH + tSec * config.vy * speedScale, spanH) - pad;
  const pulse =
    config.style === 'firefly' || config.style === 'arcane' || config.style === 'ember'
      ? 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(timeMs * 0.005 + index * 1.7))
      : 0.78 + 0.22 * Math.sin(timeMs * 0.002 + index);

  return {
    x,
    y,
    alpha: config.baseAlpha * pulse,
    size: config.sizePx * (0.8 + seedB * 0.45),
    altColor: index % 3 === 0,
  };
}
