import { type WallThemeId } from './types';

export const VALID_WALL_THEMES: readonly WallThemeId[] = [
  'stone',
  'ice',
  'volcanic',
  'moss',
  'coral',
  'obsidian',
  'sandstone',
];

export function isValidFloorBiomeId(id: unknown): id is WallThemeId {
  return typeof id === 'string' && (VALID_WALL_THEMES as readonly string[]).includes(id);
}

export interface FloorPixelRemapOptions {
  preserveLava?: boolean;
  isWaterTile?: boolean;
  isWoodTile?: boolean;
  themeId?: WallThemeId;
  hueShift?: number;
  saturationMult?: number;
  lightnessMult?: number;
  tintColor?: string;
  tintAlpha?: number;
}

export interface HslRamp {
  /** Target hue in degrees [0, 360) */
  h: number;
  /** Target saturation multiplier or absolute target [0, 1] */
  s: number;
  /** Lightness scale applied to original luminance (preserves shading & cracks) */
  lScale: number;
  /** Lightness bias added after scaling */
  lBias: number;
}

export interface BiomeFloorPaletteConfig {
  id: WallThemeId;
  name: string;
  hueShift: number;
  saturationMult: number;
  lightnessMult: number;
  tintColor: string;
  tintAlpha: number;
  thumbGrassHex: string;
  thumbDirtHex: string;
  thumbFloorHex: string;
  thumbFloorAltHex: string;
  /** Per-material ramps used for real per-pixel biome remapping. */
  stoneRamp: HslRamp;
  dirtRamp: HslRamp;
  grassRamp: HslRamp;
  waterRamp: HslRamp;
  woodRamp: { hShift: number; sMult: number; lScale: number; lBias: number };
}

export const BIOME_FLOOR_PALETTES: Record<WallThemeId, BiomeFloorPaletteConfig> = {
  stone: {
    id: 'stone',
    name: 'Piedra Antigua',
    hueShift: 0,
    saturationMult: 1.0,
    lightnessMult: 1.0,
    tintColor: '#808080',
    tintAlpha: 0.0,
    thumbGrassHex: '#5c8d3e',
    thumbDirtHex: '#9a7b56',
    thumbFloorHex: '#7d8590',
    thumbFloorAltHex: '#6c7480',
    stoneRamp: { h: 215, s: 0.08, lScale: 1.0, lBias: 0 },
    dirtRamp: { h: 32, s: 0.34, lScale: 1.0, lBias: 0 },
    grassRamp: { h: 95, s: 0.44, lScale: 1.0, lBias: 0 },
    waterRamp: { h: 204, s: 0.72, lScale: 1.0, lBias: 0 },
    woodRamp: { hShift: 0, sMult: 1.0, lScale: 1.0, lBias: 0 },
  },
  ice: {
    id: 'ice',
    name: 'Hielo Glacial',
    hueShift: 198,
    saturationMult: 1.15,
    lightnessMult: 1.16,
    tintColor: '#99e6ff',
    tintAlpha: 0.18,
    thumbGrassHex: '#cfe9f7',
    thumbDirtHex: '#7ea5be',
    thumbFloorHex: '#9bc2d9',
    thumbFloorAltHex: '#84aec9',
    stoneRamp: { h: 204, s: 0.34, lScale: 1.08, lBias: 0.08 },
    dirtRamp: { h: 206, s: 0.32, lScale: 1.02, lBias: 0.05 },
    grassRamp: { h: 198, s: 0.46, lScale: 1.14, lBias: 0.22 },
    waterRamp: { h: 194, s: 0.78, lScale: 1.08, lBias: 0.04 },
    woodRamp: { hShift: 8, sMult: 0.62, lScale: 1.04, lBias: 0.04 },
  },
  volcanic: {
    id: 'volcanic',
    name: 'Magma Volcánico',
    hueShift: 14,
    saturationMult: 1.1,
    lightnessMult: 0.82,
    tintColor: '#d9532f',
    tintAlpha: 0.18,
    thumbGrassHex: '#5c4036',
    thumbDirtHex: '#6b3828',
    thumbFloorHex: '#463f42',
    thumbFloorAltHex: '#383135',
    stoneRamp: { h: 12, s: 0.18, lScale: 0.72, lBias: -0.04 },
    dirtRamp: { h: 16, s: 0.38, lScale: 0.78, lBias: -0.02 },
    grassRamp: { h: 14, s: 0.26, lScale: 0.72, lBias: -0.06 },
    waterRamp: { h: 192, s: 0.48, lScale: 0.78, lBias: -0.06 },
    woodRamp: { hShift: -8, sMult: 0.82, lScale: 0.88, lBias: -0.04 },
  },
  moss: {
    id: 'moss',
    name: 'Musgo Silvestre',
    hueShift: 112,
    saturationMult: 1.18,
    lightnessMult: 0.96,
    tintColor: '#48a856',
    tintAlpha: 0.16,
    thumbGrassHex: '#3d8b46',
    thumbDirtHex: '#6b5539',
    thumbFloorHex: '#5f7359',
    thumbFloorAltHex: '#50644a',
    stoneRamp: { h: 116, s: 0.22, lScale: 0.92, lBias: -0.02 },
    dirtRamp: { h: 36, s: 0.42, lScale: 0.86, lBias: -0.04 },
    grassRamp: { h: 118, s: 0.56, lScale: 0.94, lBias: -0.02 },
    waterRamp: { h: 178, s: 0.62, lScale: 0.94, lBias: -0.02 },
    woodRamp: { hShift: 4, sMult: 0.96, lScale: 0.94, lBias: -0.02 },
  },
  coral: {
    id: 'coral',
    name: 'Arrecife Coralino',
    hueShift: 172,
    saturationMult: 1.12,
    lightnessMult: 1.06,
    tintColor: '#5eead4',
    tintAlpha: 0.14,
    thumbGrassHex: '#56b4a7',
    thumbDirtHex: '#d4b48c',
    thumbFloorHex: '#92babd',
    thumbFloorAltHex: '#7da8ac',
    stoneRamp: { h: 184, s: 0.26, lScale: 1.04, lBias: 0.04 },
    dirtRamp: { h: 38, s: 0.46, lScale: 1.1, lBias: 0.08 },
    grassRamp: { h: 168, s: 0.48, lScale: 1.04, lBias: 0.04 },
    waterRamp: { h: 186, s: 0.82, lScale: 1.1, lBias: 0.04 },
    woodRamp: { hShift: 6, sMult: 0.78, lScale: 1.06, lBias: 0.04 },
  },
  obsidian: {
    id: 'obsidian',
    name: 'Obsidiana Oscura',
    hueShift: 266,
    saturationMult: 0.95,
    lightnessMult: 0.72,
    tintColor: '#6d28d9',
    tintAlpha: 0.18,
    thumbGrassHex: '#46355e',
    thumbDirtHex: '#3c2e4f',
    thumbFloorHex: '#322d44',
    thumbFloorAltHex: '#272238',
    stoneRamp: { h: 256, s: 0.28, lScale: 0.68, lBias: -0.05 },
    dirtRamp: { h: 274, s: 0.26, lScale: 0.68, lBias: -0.05 },
    grassRamp: { h: 268, s: 0.34, lScale: 0.68, lBias: -0.04 },
    waterRamp: { h: 226, s: 0.62, lScale: 0.78, lBias: -0.06 },
    woodRamp: { hShift: -12, sMult: 0.58, lScale: 0.82, lBias: -0.04 },
  },
  sandstone: {
    id: 'sandstone',
    name: 'Dunas de Arena',
    hueShift: 36,
    saturationMult: 1.15,
    lightnessMult: 1.06,
    tintColor: '#eab308',
    tintAlpha: 0.14,
    thumbGrassHex: '#c8a85c',
    thumbDirtHex: '#b98948',
    thumbFloorHex: '#c9b07a',
    thumbFloorAltHex: '#b59a64',
    stoneRamp: { h: 38, s: 0.42, lScale: 1.04, lBias: 0.05 },
    dirtRamp: { h: 33, s: 0.52, lScale: 1.05, lBias: 0.04 },
    grassRamp: { h: 46, s: 0.48, lScale: 1.12, lBias: 0.08 },
    waterRamp: { h: 194, s: 0.68, lScale: 1.02, lBias: 0.02 },
    woodRamp: { hShift: 2, sMult: 0.94, lScale: 1.02, lBias: 0.02 },
  },
};

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) * 0.5;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
  else if (max === gn) h = (bn - rn) / d + 2;
  else h = (rn - gn) / d + 4;
  return [h * 60, s, l];
}

function hueToRgb(p: number, q: number, t: number): number {
  let tt = t;
  if (tt < 0) tt += 1;
  if (tt > 1) tt -= 1;
  if (tt < 1 / 6) return p + (q - p) * 6 * tt;
  if (tt < 1 / 2) return q;
  if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
  return p;
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const hn = (((h % 360) + 360) % 360) / 360;
  if (s <= 0.0001) {
    const v = Math.round(clamp01(l) * 255);
    return [v, v, v];
  }
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  return [
    Math.round(clamp01(hueToRgb(p, q, hn + 1 / 3)) * 255),
    Math.round(clamp01(hueToRgb(p, q, hn)) * 255),
    Math.round(clamp01(hueToRgb(p, q, hn - 1 / 3)) * 255),
  ];
}

function lerpHue(from: number, to: number, t: number): number {
  let diff = ((to - from + 540) % 360) - 180;
  return (((from + diff * t) % 360) + 360) % 360;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  if (edge1 <= edge0) return x >= edge1 ? 1 : 0;
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

/**
 * Pure per-pixel biome remapper that preserves shading, mortar cracks,
 * luminance variation, water depth gradients, wood grain, and molten lava
 * while smoothly blending across hue/saturation bands so transition seams
 * never speckle across any biome.
 */
export function remapFloorPixel(
  r: number,
  g: number,
  b: number,
  a: number,
  themeId: WallThemeId,
  options: FloorPixelRemapOptions = {}
): [number, number, number, number] {
  if (a === 0 || themeId === 'stone') return [r, g, b, a];
  const pal = BIOME_FLOOR_PALETTES[themeId];
  if (!pal) return [r, g, b, a];

  const [h, s, l] = rgbToHsl(r, g, b);

  // Preserve deep black pixel outlines and bright specular foam/highlights crisp.
  if (l < 0.06 || l > 0.94) return [r, g, b, a];

  // Preserve fiery molten lava pixels untouched across all biomes.
  if (options.preserveLava && s > 0.25 && (h <= 55 || h >= 335)) {
    return [r, g, b, a];
  }

  // Keep wood planks recognizable as wood with subtle biome weathering.
  if (options.isWoodTile) {
    const outH = (h + pal.woodRamp.hShift + 360) % 360;
    const outS = clamp01(s * pal.woodRamp.sMult);
    const outL = clamp01(l * pal.woodRamp.lScale + pal.woodRamp.lBias);
    const [nr, ng, nb] = hslToRgb(outH, outS, outL);
    return [nr, ng, nb, a];
  }

  // Harmonize water depth gradients while keeping shoreline grass/mud banks mapped to their own biome ramps.
  const isBlueWater = s > 0.14 && h >= 165 && h <= 250;
  if (isBlueWater) {
    if (l > 0.84 && s < 0.35) return [r, g, b, a];
    const ramp = pal.waterRamp;
    const outH = lerpHue(h, ramp.h, 0.72);
    const outS = clamp01(s * 0.45 + ramp.s * 0.55);
    const outL = clamp01(l * ramp.lScale + ramp.lBias);
    const [nr, ng, nb] = hslToRgb(outH, outS, outL);
    return [nr, ng, nb, a];
  }

  // Smoothly weight grass, dirt, and stone ramps instead of hard threshold cliffs
  // so mossy pebbles and warm cobbles stay cohesive in ice, coral, obsidian, and volcanic biomes.
  const grassHueW = smoothstep(52, 68, h) * (1 - smoothstep(152, 170, h));
  const wGrass = smoothstep(0.11, 0.24, s) * grassHueW;

  const dirtHueW = smoothstep(10, 20, h) * (1 - smoothstep(46, 62, h));
  const wDirt = smoothstep(0.15, 0.28, s) * dirtHueW * (1 - wGrass);

  const wStone = Math.max(0, 1 - wGrass - wDirt);

  // Combine weighted targets smoothly using circular hue blending
  const baseHue =
    wStone >= wGrass && wStone >= wDirt
      ? pal.stoneRamp.h
      : wDirt >= wGrass
        ? pal.dirtRamp.h
        : pal.grassRamp.h;

  let targetH = baseHue;
  const gShare = wGrass;
  const dShare = wDirt;
  if (gShare > 0.001 && pal.grassRamp.h !== baseHue) {
    targetH = lerpHue(targetH, pal.grassRamp.h, gShare);
  }
  if (dShare > 0.001 && pal.dirtRamp.h !== baseHue) {
    targetH = lerpHue(targetH, pal.dirtRamp.h, dShare);
  }
  if (wStone > 0.001 && pal.stoneRamp.h !== baseHue) {
    targetH = lerpHue(targetH, pal.stoneRamp.h, wStone * 0.85);
  }

  const targetS =
    pal.stoneRamp.s * wStone + pal.dirtRamp.s * wDirt + pal.grassRamp.s * wGrass;
  const targetLScale =
    pal.stoneRamp.lScale * wStone + pal.dirtRamp.lScale * wDirt + pal.grassRamp.lScale * wGrass;
  const targetLBias =
    pal.stoneRamp.lBias * wStone + pal.dirtRamp.lBias * wDirt + pal.grassRamp.lBias * wGrass;
  const blend = 0.86 * wStone + 0.88 * wDirt + 0.92 * wGrass;

  const outH = lerpHue(h, targetH, blend);
  const satBlend = s < 0.12 ? targetS : s * 0.32 + targetS * 0.68;
  const outS = clamp01(satBlend);
  const outL = clamp01(l * targetLScale + targetLBias);
  const [nr, ng, nb] = hslToRgb(outH, outS, outL);
  return [nr, ng, nb, a];
}

export function resolveEffectiveFloorTheme(
  input?:
    | WallThemeId
    | undefined
    | {
        cellFloorTheme?: WallThemeId | null;
        mapFloorTheme?: WallThemeId | null;
        wallTheme?: WallThemeId;
      }
): WallThemeId {
  if (!input) return 'stone';
  if (typeof input === 'string') {
    if (isValidFloorBiomeId(input)) return input;
    return 'stone';
  }
  const { cellFloorTheme, mapFloorTheme, wallTheme } = input;
  if (cellFloorTheme && isValidFloorBiomeId(cellFloorTheme)) {
    return cellFloorTheme;
  }
  if (mapFloorTheme && isValidFloorBiomeId(mapFloorTheme)) {
    return mapFloorTheme;
  }
  if (wallTheme && isValidFloorBiomeId(wallTheme)) {
    return wallTheme;
  }
  return 'stone';
}

export function createEmptyFloorThemeGrid(width: number, height: number): (WallThemeId | null)[][] {
  const grid: (WallThemeId | null)[][] = [];
  for (let y = 0; y < height; y++) {
    const row: (WallThemeId | null)[] = [];
    for (let x = 0; x < width; x++) {
      row.push(null);
    }
    grid.push(row);
  }
  return grid;
}
