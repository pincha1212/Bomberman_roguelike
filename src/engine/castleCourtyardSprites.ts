import {
  ArenaSurfaceId,
  CastleCourtyardLayout,
  ConveyorBelt,
  Direction,
  RailSegment,
  TILE_SIZE,
  TileType,
} from '../game/types';
import {
  getCastleArchitectureSprite,
  getCastleArchitectureVersion,
  pickCastleArchCliffKey,
} from './castleArchitectureAtlas';
import {
  GroundSurfaceKind,
  getCastleGroundSprite,
  getCastleGroundVersion,
  resolveCastleGroundTileLayers,
} from './castleGroundAtlas';
import {
  getCastleTilesetSprite,
  getCastleTilesetVersion,
  getGrassEdgeKeysForNeighbors,
  pickCastleCliffKey,
  pickCastleDestructibleKey,
  pickCastleGrassKey,
  pickCastlePillarKey,
  pickCastleSandstoneKey,
  pickCastleSlateKey,
} from './castleTilesetAtlas';

// Authentic pixel-art palette sampled directly from /public/assets/aistudio/image_4a1705c1.png
const P = {
  outline: '#1d1a14',
  voidBase: '#23201b',
  voidMid: '#2c2821',
  voidLine: '#161410',

  // Lush Courtyard Grass
  grassDeep: '#365027',
  grassDark: '#476932',
  grassMid: '#597f3f',
  grassLit: '#6d944c',
  grassTip: '#84ab5c',
  grassFlower: '#d7d09c',

  // Dirt / Sandy Earth Edges
  dirtDark: '#5d4a30',
  dirtMid: '#796240',
  dirtLit: '#947a52',
  dirtHi: '#ab9268',

  // Rounded Cobblestone Paths
  cobMortar: '#4d4638',
  cobDark: '#706852',
  cobMid: '#8a8166',
  cobLit: '#a3997c',
  cobHi: '#b9b092',

  // Wet Blue-Slate Dungeon Flagstones
  slateMortar: '#222c34',
  slateDeep: '#2e3c47',
  slateDark: '#3c4d5a',
  slateMid: '#4a5f6f',
  slateLit: '#5b7385',
  slateSheen: '#718fa3',
  puddleDeep: '#283947',
  puddleMid: '#3c5466',
  puddleGlint: '#8eb1c7',

  // Elevated Cream Limestone Terrace Keep
  limeMortar: '#6a5d42',
  limeShade: '#8e7e5c',
  limeDark: '#a7956f',
  limeMid: '#baa87e',
  limeLit: '#cbb98f',
  limeHi: '#ded0a8',
  limePeak: '#efe3be',

  // Craggy Retaining Rock Cliff
  cliffDeep: '#1d1a15',
  cliffDark: '#332e25',
  cliffMid: '#494235',
  cliffLit: '#615847',
  cliffHi: '#7b705c',

  // Outer Fortified Castle Masonry
  wallMortar: '#28231b',
  wallDark: '#474033',
  wallMid: '#5e5645',
  wallLit: '#756c57',
  wallBevel: '#8f856c',
  wallCap: '#a89f85',

  // Interior Sculpted Sandstone Pillars
  pilDark: '#59533f',
  pilMid: '#7c755a',
  pilLit: '#9a9375',
  pilCap: '#bdb694',
  pilHi: '#d4cca8',

  // Mossy Rune Obelisk
  runeDark: '#47513e',
  runeMid: '#616e54',
  runeLit: '#7b8a6b',
  runeCap: '#97a587',
  runeEtch: '#333b2d',

  // Dark Iron-Banded Track Pedestal
  darkPilDark: '#32373d',
  darkPilMid: '#4a5159',
  darkPilLit: '#656e78',
  darkPilCap: '#838d97',

  // Warm Oak Wood (Crates, Barrels, Bridges, Ladders, Sleepers)
  woodOut: '#24180f',
  woodDark: '#4a321b',
  woodMid: '#6d4b29',
  woodLit: '#8d6439',
  woodHi: '#ae804c',
  woodPeak: '#c99c66',

  // Red Reinforced Strongbox Crate
  redDark: '#5b1e18',
  redMid: '#822c23',
  redLit: '#ab3f32',
  redHi: '#c85848',

  // Iron & Metalwork (Gates, Grates, Hoops, Rails)
  ironOut: '#15171a',
  ironDark: '#2d3238',
  ironMid: '#485058',
  ironLit: '#6b757e',
  ironHi: '#9ea8b2',

  // Torch / Brazier / Window Glow
  fireDeep: '#7c2d12',
  fireDark: '#c2410c',
  fireMid: '#ea580c',
  fireLit: '#f59e0b',
  fireHi: '#fbbf24',
  fireCore: '#fef08a',

  // Wooden Arrow Conveyor Tiles
  arrowRim: '#4d351c',
  arrowBase: '#7c5730',
  arrowFace: '#986d3e',
  arrowHi: '#b58650',
  arrowGlyph: '#f2dfa3',
  arrowGlyphBright: '#fff5cc',
} as const;

const S = TILE_SIZE; // 48
const ART_UNIT = 2; // 24x24 true pixel-art grid baked onto 48x48

let castleSpriteVersion = 0;
export function getCastleSpriteVersion(): number {
  return (
    castleSpriteVersion +
    getCastleTilesetVersion() +
    getCastleGroundVersion() +
    getCastleArchitectureVersion()
  );
}

function hash(x: number, y: number, salt = 0): number {
  let h = (x * 374761393 + y * 668265263 + salt * 1442695041) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (h ^ (h >>> 16)) >>> 0;
}

function makeArtCanvas(): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const canvas = document.createElement('canvas');
  canvas.width = S;
  canvas.height = S;
  const ctx = canvas.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  return { canvas, ctx };
}

/** Draws a crisp snapped pixel-art rectangle on the 24x24 logical tile grid. */
function px(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string
): void {
  ctx.fillStyle = color;
  ctx.fillRect(x * ART_UNIT, y * ART_UNIT, w * ART_UNIT, h * ART_UNIT);
}

/** Draws a crisp pixel-art rectangle at arbitrary canvas pixels (no ART_UNIT scaling). */
function rawPx(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string
): void {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

// ---------------------------------------------------------------------------
// 1. Pre-baked Pixel-Art Surface Tiles (24x24 art pixels -> 48x48 crisp canvas)
// ---------------------------------------------------------------------------

const surfaceCache = new Map<string, HTMLCanvasElement>();

function bakeGrassVariant(v: number): HTMLCanvasElement {
  const { canvas, ctx } = makeArtCanvas();
  px(ctx, 0, 0, 24, 24, P.grassMid);

  // Smooth painterly turf clusters matching image_4a1705c1.png (avoiding noisy checkerboard speckles)
  const blobs: Array<[number, number, number, number, string]> =
    v % 2 === 0
      ? [
          [1, 2, 10, 7, P.grassLit],
          [3, 3, 6, 4, P.grassMid],
          [12, 11, 10, 8, P.grassDark],
          [14, 13, 6, 4, P.grassMid],
          [2, 15, 7, 6, P.grassLit],
        ]
      : [
          [2, 1, 9, 8, P.grassDark],
          [12, 3, 9, 7, P.grassLit],
          [5, 11, 11, 7, P.grassLit],
          [8, 13, 5, 3, P.grassTip],
          [14, 16, 8, 6, P.grassDark],
        ];
  for (const [bx, by, bw, bh, col] of blobs) {
    px(ctx, bx, by, bw, bh, col);
  }

  // Subtle dirt peek on worn variants (v === 3 or 4)
  if (v === 3) {
    px(ctx, 6, 9, 10, 6, P.dirtMid);
    px(ctx, 8, 8, 6, 8, P.dirtMid);
    px(ctx, 8, 10, 6, 4, P.dirtLit);
    px(ctx, 7, 14, 8, 1, P.dirtDark);
  } else if (v === 4) {
    px(ctx, 4, 5, 6, 5, P.grassDark);
    px(ctx, 14, 14, 6, 5, P.grassDark);
    px(ctx, 6, 6, 1, 1, P.grassFlower);
    px(ctx, 16, 16, 1, 1, P.cobMid);
  }

  // Crisp pixel-art grass blade tufts
  const tufts = [
    [4, 5], [15, 4], [9, 13], [18, 11], [5, 19], [16, 18],
  ];
  for (let i = 0; i < tufts.length; i++) {
    if (((hash(i, v, 53) % 3) === 0) || (v === 0 && i < 2)) {
      const [tx, ty] = tufts[i];
      px(ctx, tx, ty + 1, 3, 1, P.grassDeep);
      px(ctx, tx, ty, 1, 1, P.grassTip);
      px(ctx, tx + 1, ty - 1, 1, 2, P.grassLit);
      px(ctx, tx + 2, ty, 1, 1, P.grassTip);
    }
  }

  return canvas;
}

function bakeDirtVariant(v: number): HTMLCanvasElement {
  const { canvas, ctx } = makeArtCanvas();
  px(ctx, 0, 0, 24, 24, P.dirtMid);
  for (let y = 0; y < 24; y += 2) {
    for (let x = 0; x < 24; x += 2) {
      const r = hash(x, y, 200 + v * 11) % 10;
      if (r < 2) px(ctx, x, y, 2, 2, P.dirtDark);
      else if (r > 7) px(ctx, x, y, 2, 2, P.dirtLit);
    }
  }
  // Tiny worn path pebbles
  px(ctx, 4 + (v * 3) % 10, 6, 2, 1, P.cobMid);
  px(ctx, 14, 15 - (v % 4), 2, 2, P.cobDark);
  px(ctx, 14, 15 - (v % 4), 1, 1, P.cobLit);
  if (v === 0) {
    px(ctx, 8, 11, 5, 3, P.dirtHi);
  }
  return canvas;
}

function bakeCobbleVariant(v: number): HTMLCanvasElement {
  const { canvas, ctx } = makeArtCanvas();
  px(ctx, 0, 0, 24, 24, P.cobMortar);

  // Staggered rounded pixel-art cobblestones (exact match to image_4a1705c1.png central path)
  const stones: Array<[number, number, number, number]> =
    v % 2 === 0
      ? [
          [1, 1, 6, 4], [8, 1, 7, 4], [16, 1, 7, 4],
          [0, 6, 4, 5], [5, 6, 7, 5], [13, 6, 6, 5], [20, 6, 4, 5],
          [1, 12, 7, 4], [9, 12, 6, 4], [16, 12, 7, 4],
          [0, 17, 5, 6], [6, 17, 6, 6], [13, 17, 7, 6], [21, 17, 3, 6],
        ]
      : [
          [0, 1, 5, 5], [6, 1, 7, 5], [14, 1, 6, 5], [21, 1, 3, 5],
          [1, 7, 6, 4], [8, 7, 8, 4], [17, 7, 6, 4],
          [0, 12, 4, 5], [5, 12, 6, 5], [12, 12, 7, 5], [20, 12, 4, 5],
          [1, 18, 7, 5], [9, 18, 6, 5], [16, 18, 7, 5],
        ];

  for (let i = 0; i < stones.length; i++) {
    const [x, y, w, h] = stones[i];
    const sh = hash(x, y, 300 + v * 13 + i);
    const body = sh % 4 === 0 ? P.cobDark : sh % 4 === 3 ? P.cobLit : P.cobMid;
    px(ctx, x, y, w, h, body);
    // Chamfered top-left highlight & bottom shade
    px(ctx, x, y, Math.max(1, w - 1), 1, sh % 3 === 0 ? P.cobHi : P.cobLit);
    px(ctx, x, y + h - 1, w, 1, P.cobDark);
    if (w >= 4 && h >= 4) {
      // Round corners subtly via mortar dots
      px(ctx, x, y, 1, 1, P.cobMortar);
      px(ctx, x + w - 1, y + h - 1, 1, 1, P.cobMortar);
    }
    // Occasional grass moss tuft in mortar seam
    if (v === 2 && (i === 2 || i === 9)) {
      px(ctx, x - 1, y + h - 1, 2, 1, P.grassDark);
    }
  }
  return canvas;
}

function bakeSlateVariant(v: number): HTMLCanvasElement {
  const { canvas, ctx } = makeArtCanvas();
  // Clean 1px wet mortar grid (matching the muted steel-slate floor in image_4a1705c1.png)
  px(ctx, 0, 0, 24, 24, P.slateMortar);

  // 2x2 damp blue-slate dungeon flagstones with subtle 1px seams
  const quads: Array<[number, number, number, number]> = [
    [0, 0, 11, 11],
    [12, 0, 11, 11],
    [0, 12, 11, 11],
    [12, 12, 11, 11],
  ];
  for (let i = 0; i < quads.length; i++) {
    const [qx, qy, qw, qh] = quads[i];
    const sh = hash(qx, qy, 400 + v * 17 + i);
    const base = sh % 3 === 0 ? P.slateDark : P.slateMid;
    px(ctx, qx, qy, qw, qh, base);
    px(ctx, qx, qy, qw, 1, P.slateLit);
    px(ctx, qx, qy, 1, qh, P.slateLit);
    px(ctx, qx, qy + qh - 1, qw, 1, P.slateDeep);
    px(ctx, qx + qw - 1, qy, 1, qh, P.slateDeep);
    if (sh % 5 === 0) {
      px(ctx, qx + 3, qy + 4, 2, 1, P.slateMortar);
      px(ctx, qx + 4, qy + 5, 2, 1, P.slateMortar);
    }
    if (sh % 4 === 1) {
      px(ctx, qx + 2, qy + 2, 3, 1, P.slateSheen);
    }
  }

  // Variant 3: Iron floor drainage grate (signature detail from image_4a1705c1.png!)
  if (v === 3) {
    px(ctx, 6, 6, 12, 12, P.ironOut);
    px(ctx, 7, 7, 10, 10, P.ironDark);
    for (let bx = 8; bx <= 14; bx += 2) {
      px(ctx, bx, 8, 1, 8, P.ironLit);
      px(ctx, bx + 1, 8, 1, 8, '#0f1214');
    }
    px(ctx, 7, 7, 10, 1, P.ironMid);
    px(ctx, 7, 16, 10, 1, P.ironMid);
    px(ctx, 7, 11, 10, 1, P.ironDark);
    px(ctx, 7, 7, 1, 1, P.ironHi);
    px(ctx, 16, 7, 1, 1, P.ironHi);
    px(ctx, 7, 16, 1, 1, P.ironHi);
    px(ctx, 16, 16, 1, 1, P.ironHi);
  }
  // Variant 4: Glossy reflective water puddle
  else if (v === 4) {
    px(ctx, 4, 8, 14, 7, P.puddleDeep);
    px(ctx, 6, 6, 10, 11, P.puddleDeep);
    px(ctx, 5, 9, 12, 5, P.puddleMid);
    px(ctx, 7, 7, 8, 9, P.puddleMid);
    px(ctx, 7, 9, 4, 1, P.puddleGlint);
    px(ctx, 6, 10, 2, 1, P.puddleGlint);
    px(ctx, 13, 13, 3, 1, P.slateSheen);
  }
  // Variant 5: Pale carved square stone floor medallion (signature detail from image_4a1705c1.png!)
  else if (v === 5) {
    px(ctx, 5, 5, 14, 14, P.outline);
    px(ctx, 6, 6, 12, 12, P.pilCap);
    px(ctx, 7, 7, 10, 10, P.pilLit);
    px(ctx, 8, 8, 8, 8, P.pilMid);
    px(ctx, 10, 10, 4, 4, P.pilCap);
    px(ctx, 11, 11, 2, 2, P.pilDark);
    px(ctx, 6, 6, 12, 1, P.pilHi);
  }

  return canvas;
}

function bakeLimestoneVariant(v: number): HTMLCanvasElement {
  const { canvas, ctx } = makeArtCanvas();
  // Soft warm limestone mortar seams (1px wide, never heavy dark brown lines)
  px(ctx, 0, 0, 24, 24, P.limeShade);

  const slabs: Array<[number, number, number, number]> =
    v % 2 === 0
      ? [
          [0, 0, 11, 11], [12, 0, 11, 11],
          [0, 12, 11, 11], [12, 12, 11, 11],
        ]
      : [
          [0, 0, 14, 11], [15, 0, 8, 11],
          [0, 12, 8, 11], [9, 12, 14, 11],
        ];

  for (let i = 0; i < slabs.length; i++) {
    const [sx, sy, sw, sh] = slabs[i];
    const h = hash(sx, sy, 500 + v * 19 + i);
    const body = h % 3 === 0 ? P.limeMid : h % 3 === 1 ? P.limeLit : P.limeHi;
    px(ctx, sx, sy, sw, sh, body);
    px(ctx, sx, sy, sw, 1, P.limePeak);
    px(ctx, sx, sy, 1, sh, P.limePeak);
    px(ctx, sx, sy + sh - 1, sw, 1, P.limeDark);
    px(ctx, sx + sw - 1, sy, 1, sh, P.limeDark);
    if (h % 6 === 0 && sw >= 8) {
      px(ctx, sx + 3, sy + 4, 2, 1, P.limeShade);
      px(ctx, sx + 4, sy + 5, 1, 2, P.limeShade);
    }
  }
  if (v === 2) {
    px(ctx, 11, 11, 2, 1, P.grassDark);
    px(ctx, 11, 10, 1, 1, P.grassMid);
  }
  return canvas;
}

function getSurfaceTile(kind: ArenaSurfaceId | 'dirt', variant: number): HTMLCanvasElement {
  const k = `${kind}:${variant}`;
  let c = surfaceCache.get(k);
  if (!c) {
    if (kind === 'grass') c = bakeGrassVariant(variant);
    else if (kind === 'dirt') c = bakeDirtVariant(variant);
    else if (kind === 'cobble') c = bakeCobbleVariant(variant);
    else if (kind === 'slate') c = bakeSlateVariant(variant);
    else c = bakeLimestoneVariant(variant);
    surfaceCache.set(k, c);
  }
  return c;
}

function bakeCastleScorch(variant: number): HTMLCanvasElement {
  const { canvas, ctx } = makeArtCanvas();
  ctx.fillStyle = 'rgba(28, 22, 16, 0.52)';
  ctx.beginPath();
  ctx.ellipse(24, 25, 16, 13, variant === 0 ? 0.1 : -0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(18, 14, 11, 0.72)';
  ctx.beginPath();
  ctx.ellipse(24, 25, 9, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  px(ctx, 7, 10, 2, 1, P.dirtDark);
  px(ctx, 16, 9, 1, 2, P.outline);
  px(ctx, 15, 16, 2, 1, P.dirtDark);
  px(ctx, 8, 15, 1, 1, P.outline);
  return canvas;
}

const castleScorchCache: HTMLCanvasElement[] = [];

export function drawCastleScorchTile2D(
  ctx: CanvasRenderingContext2D,
  gx: number,
  gy: number,
  pxX: number,
  pyY: number
): void {
  const x = Math.round(pxX);
  const y = Math.round(pyY);
  const crackSprite = getCastleTilesetSprite('floorCrack');
  const rubbleSprite = getCastleTilesetSprite('stoneRubble');

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  if (crackSprite) {
    ctx.fillStyle = 'rgba(22, 18, 14, 0.36)';
    ctx.beginPath();
    ctx.ellipse(x + S / 2, y + S / 2 + 1, 17, 13, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.globalAlpha = 0.88;
    ctx.drawImage(crackSprite, x + 4, y + 10, 40, 28);
    if (rubbleSprite && (hash(gx, gy, 93) % 3) === 0) {
      ctx.globalAlpha = 0.92;
      ctx.drawImage(rubbleSprite, x + 10, y + 14, 28, 20);
    }
  } else {
    if (castleScorchCache.length === 0) {
      castleScorchCache.push(bakeCastleScorch(0), bakeCastleScorch(1));
    }
    const c = castleScorchCache[hash(gx, gy, 91) % 2];
    ctx.drawImage(c, x, y);
  }
  ctx.restore();
}

export function drawCastleVoidApron2D(
  ctx: CanvasRenderingContext2D,
  gx: number,
  gy: number,
  pxX: number,
  pyY: number
): void {
  const x = Math.round(pxX);
  const y = Math.round(pyY);
  ctx.fillStyle = P.voidBase;
  ctx.fillRect(x, y, S, S);
  const h = hash(gx, gy, 17);
  ctx.fillStyle = P.voidMid;
  ctx.fillRect(x + 2, y + 2, 20, 20);
  ctx.fillRect(x + 26, y + 26, 20, 20);
  if ((h & 3) === 0) {
    ctx.fillStyle = '#332f28';
    ctx.fillRect(x + 6, y + 6, 8, 4);
  }
  ctx.fillStyle = P.voidLine;
  ctx.fillRect(x, y + 23, S, 2);
  ctx.fillRect(x + 23, y, 2, S);
}

function getCourtyardGroundSurface(
  layout: CastleCourtyardLayout,
  gx: number,
  gy: number
): GroundSurfaceKind | undefined {
  const base = layout.surfaceTiles[gy]?.[gx];
  if (!base) return undefined;
  if (
    base === 'grass' &&
    gx >= 2 &&
    gx <= 9 &&
    gy >= 1 &&
    gy <= 3 &&
    (gx + gy <= 9 || (gy === 2 && gx <= 8))
  ) {
    return 'dirt';
  }
  return base;
}

/**
 * Draws a richly textured pixel-art courtyard floor tile using the dedicated ground
 * and autotiling sheet (`image_b0410e9d.png`), falling back seamlessly while loading.
 */
export function drawCastleFloorTile2D(
  ctx: CanvasRenderingContext2D,
  gx: number,
  gy: number,
  pxX: number,
  pyY: number,
  layout: CastleCourtyardLayout
): void {
  const h = hash(gx, gy, 773);
  const x = Math.round(pxX);
  const y = Math.round(pyY);
  const surface = getCourtyardGroundSurface(layout, gx, gy) ?? 'grass';

  const nSurf = getCourtyardGroundSurface(layout, gx, gy - 1);
  const sSurf = getCourtyardGroundSurface(layout, gx, gy + 1);
  const wSurf = getCourtyardGroundSurface(layout, gx - 1, gy);
  const eSurf = getCourtyardGroundSurface(layout, gx + 1, gy);

  ctx.save();
  ctx.imageSmoothingEnabled = false;

  const groundLayers = resolveCastleGroundTileLayers(surface, gx, gy, {
    north: nSurf,
    south: sSurf,
    west: wSurf,
    east: eSurf,
  });

  // Prefer the dedicated ground & autotiling sprite sheet (`image_b0410e9d.png`) once loaded
  const fullTransitionSprite = groundLayers.fullTransitionKey
    ? getCastleGroundSprite(groundLayers.fullTransitionKey)
    : null;
  const dedicatedBaseSprite = groundLayers.baseKey
    ? getCastleGroundSprite(groundLayers.baseKey)
    : null;

  // Legacy fallback from image_d12985ce.png only while dedicated ground sheet is still loading
  const grassFallback = surface === 'grass' ? getCastleTilesetSprite(pickCastleGrassKey(gx, gy)) : null;
  const slateFallback = surface === 'slate' ? getCastleTilesetSprite(pickCastleSlateKey(gx, gy)) : null;
  const sandFallback = surface === 'limestone' ? getCastleTilesetSprite(pickCastleSandstoneKey(gx, gy)) : null;

  const primaryGroundSprite =
    fullTransitionSprite ??
    dedicatedBaseSprite ??
    (surface === 'grass'
      ? grassFallback
      : surface === 'slate'
        ? slateFallback
        : surface === 'limestone'
          ? sandFallback
          : null);

  let drewDedicatedOverlays = false;
  if (primaryGroundSprite) {
    ctx.drawImage(primaryGroundSprite, x, y, S, S);
    for (const overlayKey of groundLayers.overlayKeys) {
      const overlaySprite = getCastleGroundSprite(overlayKey);
      if (overlaySprite) {
        ctx.drawImage(overlaySprite, x, y, S, S);
        drewDedicatedOverlays = true;
      }
    }
  } else {
    // Cobblestone courtyard paths (or procedural fallback while sheet loads)
    let tile: HTMLCanvasElement;
    if (surface === 'grass') {
      const roll = h % 12;
      const v = roll < 5 ? 0 : roll < 8 ? 1 : roll < 10 ? 2 : roll === 10 ? 4 : 3;
      tile = getSurfaceTile('grass', v);
    } else if (surface === 'dirt') {
      tile = getSurfaceTile('dirt', h % 3);
    } else if (surface === 'cobble') {
      tile = getSurfaceTile('cobble', h % 3);
    } else if (surface === 'slate') {
      const roll = h % 32;
      tile = getSurfaceTile('slate', roll % 3);
    } else {
      tile = getSurfaceTile('limestone', h % 3);
    }
    ctx.drawImage(tile, x, y);

    for (const overlayKey of groundLayers.overlayKeys) {
      const overlaySprite = getCastleGroundSprite(overlayKey);
      if (overlaySprite) {
        ctx.drawImage(overlaySprite, x, y, S, S);
        drewDedicatedOverlays = true;
      }
    }
  }

  // Surface-specific atmospheric props & decals (rubble, grass tufts, grates, puddles, cracks)
  if (surface === 'dirt') {
    const rubble = getCastleTilesetSprite('stoneRubble');
    if (rubble && (h % 4) === 0) {
      ctx.drawImage(rubble, x + 11, y + 15, 26, 18);
    }
  } else if (surface === 'grass') {
    const tuft = getCastleTilesetSprite('mossTuft');
    if (tuft && (h % 9) === 0) {
      ctx.drawImage(tuft, x + 13, y + 16, 22, 17);
    }
  } else if (surface === 'slate') {
    const isFixedGrate =
      (gx === 23 && gy === 3) ||
      (gx === 27 && gy === 2) ||
      (gx === 2 && gy === 2) ||
      (gx === 2 && gy === 23) ||
      (gx === 6 && gy === 22) ||
      (gx === 23 && gy === 22) ||
      (gx === 27 && gy === 23);
    const isFixedMedallion =
      (gx === 24 && gy === 5) ||
      (gx === 5 && gy === 19) ||
      (gx === 24 && gy === 19);
    const roll = h % 32;

    if (isFixedGrate) {
      const grate = getCastleTilesetSprite('ironGrate');
      if (grate) {
        ctx.drawImage(grate, x + 8, y + 8, 32, 32);
      }
    } else if (isFixedMedallion) {
      ctx.drawImage(getSurfaceTile('slate', 5), x, y);
    } else if (!fullTransitionSprite && roll < 2) {
      const puddle = getCastleTilesetSprite('puddle');
      if (puddle) {
        ctx.drawImage(puddle, x + 6, y + 13, 36, 21);
      }
    } else if (!fullTransitionSprite && (roll === 2 || roll === 3)) {
      const crack = getCastleTilesetSprite('floorCrack');
      if (crack) {
        ctx.globalAlpha = 0.8;
        ctx.drawImage(crack, x + 6, y + 11, 36, 24);
        ctx.globalAlpha = 1;
      }
    } else if (!fullTransitionSprite && roll === 4) {
      const tuft = getCastleTilesetSprite('mossTuft');
      if (tuft) {
        ctx.drawImage(tuft, x + 15, y + 17, 18, 14);
      }
    }
  } else if (surface === 'limestone') {
    if (!fullTransitionSprite) {
      const crack = getCastleTilesetSprite('floorCrack');
      if (crack && (h % 19) === 0) {
        ctx.globalAlpha = 0.42;
        ctx.drawImage(crack, x + 8, y + 12, 32, 22);
        ctx.globalAlpha = 1;
      }
    }
  } else if (surface === 'cobble') {
    const rubble = getCastleTilesetSprite('stoneRubble');
    if (rubble && (h % 17) === 0) {
      ctx.globalAlpha = 0.85;
      ctx.drawImage(rubble, x + 14, y + 18, 20, 14);
      ctx.globalAlpha = 1;
    }
  }

  // Fallback legacy edge transitions only when dedicated ground sheet has not loaded yet
  if (!fullTransitionSprite && !drewDedicatedOverlays && (surface === 'slate' || surface === 'cobble')) {
    const edgeKeys = getGrassEdgeKeysForNeighbors({
      north: nSurf === 'dirt' ? 'grass' : nSurf,
      south: sSurf === 'dirt' ? 'grass' : sSurf,
      west: wSurf === 'dirt' ? 'grass' : wSurf,
      east: eSurf === 'dirt' ? 'grass' : eSurf,
    });
    let drewRealEdge = false;
    for (const ek of edgeKeys) {
      const edgeSprite = getCastleTilesetSprite(ek);
      if (edgeSprite) {
        ctx.drawImage(edgeSprite, x, y, S, S);
        drewRealEdge = true;
      }
    }
    if (!drewRealEdge && surface === 'cobble') {
      if (nSurf === 'grass') {
        for (let i = 0; i < 6; i++) {
          if ((hash(gx + i, gy, 801) & 1) === 0) {
            rawPx(ctx, x + i * 8, y, 6, 4, P.grassDark);
            rawPx(ctx, x + i * 8 + 2, y + 2, 2, 3, P.grassMid);
          }
        }
      }
      if (sSurf === 'grass') {
        for (let i = 0; i < 6; i++) {
          if ((hash(gx + i, gy, 802) & 1) === 0) {
            rawPx(ctx, x + i * 8, y + S - 4, 6, 4, P.grassDark);
            rawPx(ctx, x + i * 8 + 2, y + S - 5, 2, 3, P.grassLit);
          }
        }
      }
    }
  }

  ctx.restore();
}

// ---------------------------------------------------------------------------
// 2. Pre-baked Pixel-Art Pillars & Fortified Castle Walls
// ---------------------------------------------------------------------------

const pillarCache: HTMLCanvasElement[] = [];

/** Variant 0: Cream sandstone square pillar matching image_4a1705c1.png */
function bakeCreamStonePillar(): HTMLCanvasElement {
  const { canvas, ctx } = makeArtCanvas();
  // Cast ground shadow south-east
  ctx.fillStyle = 'rgba(16, 14, 10, 0.42)';
  ctx.fillRect(10, 38, 32, 9);

  // Molded base plinth
  px(ctx, 4, 17, 16, 5, P.outline);
  px(ctx, 5, 18, 14, 3, P.pilDark);
  px(ctx, 5, 17, 14, 1, P.pilLit);
  // Subtle moss tuft on pillar foot
  px(ctx, 5, 20, 2, 1, P.grassDark);
  px(ctx, 17, 19, 2, 2, P.grassDark);

  // Fluted sandstone vertical shaft
  px(ctx, 5, 9, 14, 9, P.outline);
  px(ctx, 6, 9, 12, 8, P.pilMid);
  px(ctx, 6, 9, 2, 8, P.pilLit);
  px(ctx, 16, 9, 2, 8, P.pilDark);
  // Vertical carved flutes
  px(ctx, 9, 10, 1, 6, P.pilDark);
  px(ctx, 11, 10, 2, 6, P.pilLit);
  px(ctx, 14, 10, 1, 6, P.pilDark);
  // Dark neck groove directly beneath capstone
  px(ctx, 6, 9, 12, 1, P.pilDark);

  // Wide square molded top capstone
  px(ctx, 3, 2, 18, 8, P.outline);
  px(ctx, 4, 3, 16, 6, P.pilCap);
  px(ctx, 4, 3, 16, 1, P.pilHi);
  px(ctx, 4, 3, 1, 6, P.pilHi);
  px(ctx, 4, 8, 16, 1, P.pilMid);
  px(ctx, 19, 3, 1, 6, P.pilMid);
  // Recessed square inner crown detail
  px(ctx, 6, 4, 12, 3, P.pilMid);
  px(ctx, 7, 5, 10, 1, P.pilCap);
  // Moss corner accent on cap
  px(ctx, 4, 3, 2, 1, P.grassMid);
  px(ctx, 18, 7, 2, 1, P.grassDark);

  return canvas;
}

/** Variant 1: Weathered mossy rune obelisk / carved tombstone pillar */
function bakeRuneObeliskPillar(): HTMLCanvasElement {
  const { canvas, ctx } = makeArtCanvas();
  ctx.fillStyle = 'rgba(16, 14, 10, 0.42)';
  ctx.fillRect(10, 38, 30, 9);

  // Stepped mossy base
  px(ctx, 4, 18, 16, 4, P.outline);
  px(ctx, 5, 19, 14, 2, P.runeDark);
  px(ctx, 5, 18, 14, 1, P.runeMid);
  px(ctx, 4, 19, 3, 2, P.grassDark);
  px(ctx, 16, 20, 3, 1, P.grassMid);

  // Rounded-top upright stone stele
  px(ctx, 5, 3, 14, 16, P.outline);
  px(ctx, 6, 2, 12, 2, P.outline);
  px(ctx, 6, 4, 12, 14, P.runeMid);
  px(ctx, 7, 3, 10, 2, P.runeLit);
  px(ctx, 6, 4, 2, 14, P.runeLit);
  px(ctx, 16, 4, 2, 14, P.runeDark);
  px(ctx, 7, 3, 10, 1, P.runeCap);

  // Carved glowing-free arcane runes down the face
  px(ctx, 10, 6, 4, 1, P.runeEtch);
  px(ctx, 11, 7, 2, 2, P.runeEtch);
  px(ctx, 10, 10, 4, 1, P.runeEtch);
  px(ctx, 10, 12, 1, 2, P.runeEtch);
  px(ctx, 13, 12, 1, 2, P.runeEtch);
  px(ctx, 11, 14, 2, 1, P.runeEtch);

  // Overgrown moss cap
  px(ctx, 6, 2, 5, 2, P.grassDark);
  px(ctx, 7, 2, 3, 1, P.grassLit);
  px(ctx, 15, 5, 2, 3, P.grassDark);

  return canvas;
}

/** Variant 2: Dark iron-banded slate pedestal flanking minecart tracks */
function bakeDarkPedestalPillar(): HTMLCanvasElement {
  const { canvas, ctx } = makeArtCanvas();
  ctx.fillStyle = 'rgba(12, 14, 16, 0.45)';
  ctx.fillRect(10, 38, 32, 9);

  // Iron-rimmed base
  px(ctx, 4, 17, 16, 5, P.outline);
  px(ctx, 5, 18, 14, 3, P.darkPilDark);
  px(ctx, 5, 17, 14, 1, P.darkPilLit);

  // Dark chiseled shaft with iron collar band
  px(ctx, 5, 8, 14, 10, P.outline);
  px(ctx, 6, 8, 12, 9, P.darkPilMid);
  px(ctx, 6, 8, 2, 9, P.darkPilLit);
  px(ctx, 16, 8, 2, 9, P.darkPilDark);
  // Horizontal iron strap & rivets
  px(ctx, 5, 12, 14, 2, P.ironDark);
  px(ctx, 6, 12, 12, 1, P.ironLit);
  px(ctx, 7, 13, 1, 1, P.ironHi);
  px(ctx, 16, 13, 1, 1, P.ironHi);

  // Capstone
  px(ctx, 3, 2, 18, 7, P.outline);
  px(ctx, 4, 3, 16, 5, P.darkPilLit);
  px(ctx, 4, 3, 16, 1, P.darkPilCap);
  px(ctx, 4, 7, 16, 1, P.darkPilDark);
  // Center bronze/amber inset square
  px(ctx, 9, 4, 6, 2, P.ironDark);
  px(ctx, 10, 4, 4, 1, P.ironHi);

  return canvas;
}

function getPillarSprite(variant: number): HTMLCanvasElement {
  if (pillarCache.length === 0) {
    pillarCache.push(
      bakeCreamStonePillar(),
      bakeRuneObeliskPillar(),
      bakeDarkPedestalPillar()
    );
  }
  return pillarCache[variant % pillarCache.length];
}

// ---------------------------------------------------------------------------
// 3. Pre-baked Pixel-Art Destructible Props (Crates, Barrels, Red Strongbox, Moss Block)
// ---------------------------------------------------------------------------

const propCache: HTMLCanvasElement[] = [];

/** Variant 0: Warm oak cross-braced wooden crate */
function bakeWoodenCrate(): HTMLCanvasElement {
  const { canvas, ctx } = makeArtCanvas();
  // Ground shadow
  ctx.fillStyle = 'rgba(14, 12, 8, 0.42)';
  ctx.fillRect(8, 39, 34, 7);

  // Outer silhouette
  px(ctx, 3, 3, 18, 19, P.woodOut);
  // Top face (2.5D)
  px(ctx, 4, 4, 16, 6, P.woodHi);
  px(ctx, 4, 4, 16, 1, P.woodPeak);
  px(ctx, 4, 6, 16, 1, P.woodDark);
  px(ctx, 4, 8, 16, 1, P.woodDark);
  // Top outer plank frame
  px(ctx, 4, 4, 2, 6, P.woodLit);
  px(ctx, 18, 4, 2, 6, P.woodMid);

  // Front shaded face
  px(ctx, 4, 10, 16, 11, P.woodMid);
  px(ctx, 4, 10, 16, 1, P.woodDark);
  // Outer front frame
  px(ctx, 4, 10, 2, 11, P.woodLit);
  px(ctx, 18, 10, 2, 11, P.woodDark);
  px(ctx, 4, 19, 16, 2, P.woodDark);
  // Diagonal cross brace
  for (let i = 0; i < 8; i++) {
    px(ctx, 6 + i, 11 + i, 2, 2, P.woodLit);
    px(ctx, 16 - i, 11 + i, 2, 2, P.woodDark);
  }
  // Horizontal recessed planks
  px(ctx, 6, 14, 12, 1, P.woodDark);
  // Corner iron rivets
  px(ctx, 4, 10, 1, 1, P.ironHi);
  px(ctx, 19, 10, 1, 1, P.ironLit);
  px(ctx, 4, 20, 1, 1, P.ironLit);
  px(ctx, 19, 20, 1, 1, P.ironDark);
  return canvas;
}

/** Variant 1: Iron-hooped coopered wooden barrel */
function bakeWoodenBarrel(): HTMLCanvasElement {
  const { canvas, ctx } = makeArtCanvas();
  ctx.fillStyle = 'rgba(14, 12, 8, 0.44)';
  ctx.fillRect(10, 39, 28, 7);

  // Barrel rounded silhouette
  px(ctx, 6, 3, 12, 19, P.woodOut);
  px(ctx, 5, 5, 14, 15, P.woodOut);
  px(ctx, 4, 8, 16, 9, P.woodOut);

  // Oval wood lid (top)
  px(ctx, 7, 4, 10, 4, P.woodHi);
  px(ctx, 6, 5, 12, 2, P.woodHi);
  px(ctx, 7, 4, 10, 1, P.woodPeak);
  px(ctx, 8, 5, 8, 2, P.woodMid);
  px(ctx, 10, 5, 1, 2, P.woodDark);
  px(ctx, 13, 5, 1, 2, P.woodDark);

  // Curved vertical barrel staves
  px(ctx, 5, 8, 14, 11, P.woodMid);
  px(ctx, 6, 18, 12, 3, P.woodDark);
  px(ctx, 7, 8, 2, 11, P.woodLit);
  px(ctx, 10, 8, 2, 11, P.woodHi);
  px(ctx, 13, 8, 2, 11, P.woodLit);
  px(ctx, 16, 8, 2, 11, P.woodDark);
  // Stave seams
  px(ctx, 9, 8, 1, 12, P.woodDark);
  px(ctx, 12, 8, 1, 12, P.woodDark);
  px(ctx, 15, 8, 1, 12, P.woodDark);

  // Two dark forged iron hoops
  px(ctx, 4, 10, 16, 2, P.ironDark);
  px(ctx, 5, 10, 14, 1, P.ironLit);
  px(ctx, 8, 11, 1, 1, P.ironHi);
  px(ctx, 15, 11, 1, 1, P.ironHi);

  px(ctx, 5, 16, 14, 2, P.ironDark);
  px(ctx, 6, 16, 12, 1, P.ironLit);
  return canvas;
}

/** Variant 2: Red reinforced iron-banded strongbox crate */
function bakeRedStrongbox(): HTMLCanvasElement {
  const { canvas, ctx } = makeArtCanvas();
  ctx.fillStyle = 'rgba(14, 12, 8, 0.44)';
  ctx.fillRect(8, 39, 34, 7);

  px(ctx, 3, 3, 18, 19, P.outline);
  // Top crimson panel
  px(ctx, 4, 4, 16, 6, P.redLit);
  px(ctx, 4, 4, 16, 1, P.redHi);
  // Iron cross straps on top
  px(ctx, 4, 4, 16, 1, P.ironLit);
  px(ctx, 4, 9, 16, 1, P.ironDark);
  px(ctx, 4, 4, 2, 6, P.ironMid);
  px(ctx, 18, 4, 2, 6, P.ironDark);
  px(ctx, 11, 4, 2, 6, P.ironMid);

  // Front shaded crimson face
  px(ctx, 4, 10, 16, 11, P.redMid);
  px(ctx, 4, 18, 16, 3, P.redDark);
  // Vertical iron straps & rivets
  px(ctx, 4, 10, 2, 11, P.ironMid);
  px(ctx, 18, 10, 2, 11, P.ironDark);
  px(ctx, 4, 19, 16, 2, P.ironDark);
  px(ctx, 11, 10, 2, 11, P.ironMid);
  // Golden/brass lock clasp center
  px(ctx, 10, 13, 4, 4, P.outline);
  px(ctx, 11, 14, 2, 2, P.fireHi);
  px(ctx, 5, 11, 1, 1, P.ironHi);
  px(ctx, 18, 11, 1, 1, P.ironHi);
  return canvas;
}

/** Variant 3: Cracked mossy limestone masonry cube */
function bakeMossyStoneCube(): HTMLCanvasElement {
  const { canvas, ctx } = makeArtCanvas();
  ctx.fillStyle = 'rgba(14, 12, 8, 0.42)';
  ctx.fillRect(8, 39, 34, 7);

  px(ctx, 3, 3, 18, 19, P.outline);
  // Sunlit top face
  px(ctx, 4, 4, 16, 7, P.pilCap);
  px(ctx, 4, 4, 16, 1, P.pilHi);
  px(ctx, 4, 4, 1, 7, P.pilHi);
  // Front stone face
  px(ctx, 4, 11, 16, 10, P.pilMid);
  px(ctx, 4, 11, 16, 1, P.pilLit);
  px(ctx, 4, 19, 16, 2, P.pilDark);
  px(ctx, 18, 11, 2, 10, P.pilDark);

  // Masonry crack & split
  px(ctx, 9, 5, 2, 1, P.outline);
  px(ctx, 10, 6, 1, 2, P.outline);
  px(ctx, 11, 8, 2, 1, P.outline);
  px(ctx, 12, 12, 1, 4, P.outline);
  px(ctx, 13, 15, 2, 1, P.outline);

  // Lush pixel moss draped across top-left & foot
  px(ctx, 4, 4, 6, 3, P.grassDark);
  px(ctx, 5, 4, 4, 2, P.grassMid);
  px(ctx, 4, 5, 2, 1, P.grassLit);
  px(ctx, 4, 7, 3, 4, P.grassDark);
  px(ctx, 5, 8, 2, 2, P.grassMid);
  px(ctx, 14, 18, 5, 3, P.grassDark);
  px(ctx, 15, 19, 3, 1, P.grassMid);
  return canvas;
}

function getDestructiblePropSprite(gx: number, gy: number, mapSalt: number): HTMLCanvasElement {
  if (propCache.length === 0) {
    propCache.push(
      bakeWoodenCrate(),
      bakeWoodenBarrel(),
      bakeRedStrongbox(),
      bakeMossyStoneCube()
    );
  }
  const r = hash(gx, gy, mapSalt + 419) % 20;
  // Weighted mix matching image_4a1705c1.png: mostly oak crates, some barrels & mossy stone, rare red iron box
  const idx = r < 9 ? 0 : r < 14 ? 1 : r < 18 ? 3 : 2;
  return propCache[idx];
}

export function drawCastleBlockTile2D(
  ctx: CanvasRenderingContext2D,
  pxX: number,
  pyY: number,
  gx: number,
  gy: number,
  mapSalt = 0
): void {
  const x = Math.round(pxX);
  const y = Math.round(pyY);
  const blockKey = pickCastleDestructibleKey(gx, gy, mapSalt);
  const realSprite = getCastleTilesetSprite(blockKey);

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  if (realSprite) {
    ctx.fillStyle = 'rgba(14, 12, 8, 0.42)';
    ctx.fillRect(x + 8, y + 38, 32, 7);
    const drawH = 42;
    const drawW = Math.max(28, Math.min(38, Math.round((realSprite.width / realSprite.height) * drawH)));
    const drawX = x + Math.round((S - drawW) / 2);
    const drawY = y + S - 4 - drawH;
    ctx.drawImage(realSprite, drawX, drawY, drawW, drawH);
  } else {
    const sprite = getDestructiblePropSprite(gx, gy, mapSalt);
    ctx.drawImage(sprite, x, y);
  }
  ctx.restore();
}

export function getCastleDestructibleParticleColor(gx: number, gy: number, mapSalt = 0): string {
  const key = pickCastleDestructibleKey(gx, gy, mapSalt);
  if (key === 'brickBlock') return '#b85b3f';
  return P.woodLit;
}

// ---------------------------------------------------------------------------
// 4. Perimeter Fortified Castle Walls, Gates, Windows & Octagonal Corner Towers
// ---------------------------------------------------------------------------

function drawCastleMasonryWallTile(
  ctx: CanvasRenderingContext2D,
  gx: number,
  gy: number,
  x: number,
  y: number,
  gridW: number,
  gridH: number
): void {
  ctx.save();
  ctx.translate(x, y);
  const isCorner =
    (gx === 0 && gy === 0) ||
    (gx === gridW - 1 && gy === 0) ||
    (gx === 0 && gy === gridH - 1) ||
    (gx === gridW - 1 && gy === gridH - 1);

  if (isCorner) {
    // Octagonal crenelated corner bastion tower
    ctx.fillStyle = P.voidBase;
    ctx.fillRect(0, 0, S, S);
    px(ctx, 2, 0, 20, 24, P.wallMortar);
    px(ctx, 0, 2, 24, 20, P.wallMortar);
    px(ctx, 3, 2, 18, 18, P.wallMid);
    px(ctx, 2, 4, 20, 14, P.wallMid);
    // Top crenelations (merlons)
    px(ctx, 3, 1, 5, 3, P.wallCap);
    px(ctx, 10, 1, 4, 3, P.wallCap);
    px(ctx, 16, 1, 5, 3, P.wallCap);
    px(ctx, 1, 7, 3, 4, P.wallBevel);
    px(ctx, 20, 7, 3, 4, P.wallBevel);
    px(ctx, 3, 18, 5, 3, P.wallBevel);
    px(ctx, 16, 18, 5, 3, P.wallBevel);
    // Shaded inner stone deck
    px(ctx, 5, 5, 14, 12, P.wallDark);
    px(ctx, 6, 6, 12, 10, '#3a342a');
    // Outer stone front rim
    px(ctx, 4, 20, 16, 3, P.wallDark);
    px(ctx, 4, 22, 16, 1, P.outline);
    // Central brazier socket (live flickering flame drawn in animation pass!)
    px(ctx, 9, 9, 6, 6, P.ironOut);
    px(ctx, 10, 10, 4, 4, P.ironDark);
    px(ctx, 11, 11, 2, 2, P.fireMid);
    ctx.restore();
    return;
  }

  const h = hash(gx, gy, 71);
  // North castle rampart (with main arched portcullis, side iron gates, and glowing barred windows!)
  if (gy === 0) {
    // Top parapet stone walk
    px(ctx, 0, 0, 24, 9, P.wallMortar);
    px(ctx, 0, 1, 24, 7, P.wallLit);
    px(ctx, 0, 1, 24, 1, P.wallCap);
    // Alternating crenelation merlons
    if (gx % 2 === 0) {
      px(ctx, 2, 0, 20, 5, P.wallBevel);
      px(ctx, 2, 0, 20, 1, P.wallCap);
      px(ctx, 2, 4, 20, 1, P.wallDark);
    } else {
      px(ctx, 4, 2, 16, 4, P.wallMid);
      px(ctx, 0, 5, 24, 1, P.wallMortar);
    }

    // Front vertical castle masonry facade
    px(ctx, 0, 9, 24, 15, P.wallMid);
    px(ctx, 0, 9, 24, 1, P.wallBevel);
    // Staggered ashlar brick courses
    for (let by = 10; by < 23; by += 4) {
      px(ctx, 0, by, 24, 1, P.wallMortar);
      const off = ((by / 4) & 1) * 6;
      for (let bx = off; bx < 24; bx += 12) {
        px(ctx, bx, by, 1, 4, P.wallMortar);
        if (((bx + by + h) & 3) === 0) {
          px(ctx, bx + 1, by + 1, 10, 2, P.wallDark);
        }
      }
    }
    px(ctx, 0, 22, 24, 2, P.wallDark);
    px(ctx, 0, 23, 24, 1, P.outline);

    // Grand central arched iron portcullis gate (cols 14..15)
    if (gx === 14 || gx === 15) {
      const isLeft = gx === 14;
      px(ctx, isLeft ? 2 : 0, 7, 22, 17, P.wallDark);
      px(ctx, isLeft ? 4 : 0, 10, 20, 14, P.outline);
      // Iron portcullis bars
      px(ctx, isLeft ? 6 : 2, 12, isLeft ? 18 : 18, 11, '#12110f');
      for (let bx = (isLeft ? 8 : 2); bx < (isLeft ? 24 : 20); bx += 4) {
        px(ctx, bx, 12, 2, 11, P.ironMid);
        px(ctx, bx, 12, 1, 11, P.ironLit);
      }
      for (let by = 14; by <= 20; by += 3) {
        px(ctx, isLeft ? 6 : 0, by, 18, 1, P.ironMid);
      }
      // Stone arch keystone bevel
      px(ctx, isLeft ? 6 : 0, 8, 18, 3, P.wallBevel);
      px(ctx, isLeft ? 8 : 0, 9, 16, 1, P.wallCap);
    }
    // Side arched iron barred gates (cols 6..7 and 22..23)
    else if (gx === 6 || gx === 7 || gx === 22 || gx === 23) {
      const isLeft = gx === 6 || gx === 22;
      px(ctx, isLeft ? 4 : 0, 12, 20, 12, P.outline);
      px(ctx, isLeft ? 6 : 0, 14, 18, 10, '#141311');
      for (let bx = (isLeft ? 8 : 2); bx < (isLeft ? 24 : 18); bx += 4) {
        px(ctx, bx, 14, 2, 9, P.ironMid);
      }
      px(ctx, isLeft ? 6 : 0, 16, 18, 1, P.ironDark);
      px(ctx, isLeft ? 6 : 0, 19, 18, 1, P.ironDark);
      px(ctx, isLeft ? 4 : 0, 11, 20, 2, P.wallBevel);
    }
    // Glowing amber lattice windows (cols 3, 10, 19, 26)
    else if (gx === 3 || gx === 10 || gx === 19 || gx === 26) {
      px(ctx, 7, 12, 10, 9, P.outline);
      px(ctx, 8, 13, 8, 7, P.fireDark);
      px(ctx, 9, 14, 6, 5, P.fireHi);
      px(ctx, 10, 15, 4, 3, P.fireCore);
      // Iron window mullions
      px(ctx, 11, 13, 2, 7, P.outline);
      px(ctx, 8, 16, 8, 1, P.outline);
      px(ctx, 6, 20, 12, 2, P.wallCap);
    }
    ctx.restore();
    return;
  }

  // South crenelated castle parapet wall
  if (gy === gridH - 1) {
    px(ctx, 0, 0, 24, 24, P.wallDark);
    px(ctx, 0, 1, 24, 11, P.wallMid);
    px(ctx, 0, 1, 24, 2, P.wallCap);
    px(ctx, 0, 0, 24, 1, P.outline);
    for (let bx = 0; bx < 24; bx += 8) {
      px(ctx, bx, 2, 1, 10, P.wallMortar);
      px(ctx, bx + 2, 14, 5, 6, P.wallMid);
      px(ctx, bx + 2, 14, 5, 1, P.wallLit);
    }
    px(ctx, 0, 12, 24, 2, P.wallMortar);
    px(ctx, 0, 22, 24, 2, P.outline);
    // Occasional mossy stone patch
    if (h % 3 === 0) {
      px(ctx, 5, 4, 5, 3, P.grassDark);
      px(ctx, 6, 4, 3, 2, P.grassMid);
    }
    // Small buttress tower every 6 tiles
    if (gx === 6 || gx === 12 || gx === 17 || gx === 23) {
      px(ctx, 4, 0, 16, 20, P.wallMortar);
      px(ctx, 5, 1, 14, 16, P.wallLit);
      px(ctx, 5, 1, 14, 2, P.wallCap);
      px(ctx, 6, 5, 12, 8, P.wallMid);
    }
    ctx.restore();
    return;
  }

  // West / East perimeter stone walls with side bastions & crenelations
  const isWest = gx === 0;
  px(ctx, 0, 0, 24, 24, P.wallMid);
  px(ctx, isWest ? 18 : 0, 0, 6, 24, P.wallDark);
  px(ctx, isWest ? 22 : 0, 0, 2, 24, P.outline);
  px(ctx, isWest ? 16 : 6, 0, 2, 24, P.wallCap);
  for (let by = 0; by < 24; by += 6) {
    px(ctx, 0, by, 24, 1, P.wallMortar);
    if ((by / 6 + h) % 2 === 0) {
      px(ctx, isWest ? 3 : 11, by + 2, 9, 3, P.wallLit);
    }
  }
  // Mid-height side watchtower bastion (exact match to image_4a1705c1.png!)
  if (gy === 12 || gy === 13) {
    px(ctx, 1, 1, 22, 22, P.wallMortar);
    px(ctx, 2, 2, 20, 18, P.wallLit);
    px(ctx, 4, 4, 16, 14, P.wallDark);
    px(ctx, 2, 2, 20, 2, P.wallCap);
    px(ctx, isWest ? 19 : 2, 4, 3, 14, P.wallBevel);
  }
  // Occasional glowing wall window on perimeter side
  if (gy === 6 || gy === 19) {
    px(ctx, isWest ? 10 : 7, 8, 7, 9, P.outline);
    px(ctx, isWest ? 11 : 8, 9, 5, 7, P.fireMid);
    px(ctx, isWest ? 12 : 9, 10, 3, 5, P.fireHi);
    px(ctx, isWest ? 13 : 10, 11, 1, 3, P.fireCore);
  }
  ctx.restore();
}

export function drawCastleWallTile2D(
  ctx: CanvasRenderingContext2D,
  gx: number,
  gy: number,
  pxX: number,
  pyY: number,
  tiles: TileType[][] | undefined,
  layout: CastleCourtyardLayout
): void {
  const x = Math.round(pxX);
  const y = Math.round(pyY);
  const gridH = tiles?.length ?? layout.surfaceTiles.length;
  const gridW = tiles?.[0]?.length ?? layout.surfaceTiles[0]?.length ?? 30;
  const isPerimeter = gx === 0 || gy === 0 || gx === gridW - 1 || gy === gridH - 1;

  ctx.save();
  ctx.imageSmoothingEnabled = false;

  if (isPerimeter) {
    drawCastleMasonryWallTile(ctx, gx, gy, x, y, gridW, gridH);
    ctx.restore();
    return;
  }

  // Keep parapet low balustrade wall segments vs interior standalone stone pillars!
  const k = layout.keepBounds;
  const onKeepBorder =
    (gy === k.y || gy === k.y + k.height - 1) && gx >= k.x && gx < k.x + k.width ||
    (gx === k.x || gx === k.x + k.width - 1) && gy >= k.y && gy < k.y + k.height;

  if (onKeepBorder) {
    const isSouthEdge = gy === k.y + k.height - 1;
    const isNorthEdge = gy === k.y;
    const isKeepCorner =
      (gx === k.x || gx === k.x + k.width - 1) &&
      (gy === k.y || gy === k.y + k.height - 1);

    const railSprite = getCastleArchitectureSprite('balustradeRail');
    const ashlarSprite = getCastleArchitectureSprite('ashlarWall');

    if ((isNorthEdge || isSouthEdge) && railSprite) {
      ctx.fillStyle = 'rgba(18, 14, 10, 0.36)';
      ctx.fillRect(x, y + S - 6, S, 6);

      if (isSouthEdge) {
        ctx.drawImage(railSprite, x, y + 2, S, 24);
        if (ashlarSprite) {
          ctx.drawImage(ashlarSprite, x, y + 25, S, S - 25);
        } else {
          rawPx(ctx, x, y + 25, S, S - 25, P.wallDark);
        }
      } else {
        ctx.drawImage(railSprite, x, y + 8, S, 26);
        rawPx(ctx, x, y + 34, S, 7, P.limeLit);
        rawPx(ctx, x, y + 40, S, 3, P.limeShade);
      }

      if (isKeepCorner) {
        ctx.translate(x, y);
        px(ctx, 6, 2, 12, 17, P.outline);
        px(ctx, 7, 3, 10, 4, P.limePeak);
        px(ctx, 7, 7, 10, 10, P.limeMid);
        px(ctx, 7, 7, 2, 10, P.limeHi);
        px(ctx, 15, 7, 2, 10, P.limeShade);
      }
      ctx.restore();
      return;
    }

    ctx.translate(x, y);
    // Cream stone carved balustrade wall matching central keep
    ctx.fillStyle = 'rgba(18, 14, 10, 0.36)';
    ctx.fillRect(0, S - 6, S, 6);

    if (isNorthEdge || isSouthEdge) {
      // Horizontal balustrade rail + carved vertical balusters
      px(ctx, 0, 5, 24, 13, P.outline);
      px(ctx, 0, 6, 24, 3, P.limePeak);
      px(ctx, 0, 9, 24, 1, P.limeShade);
      px(ctx, 0, 10, 24, 5, P.limeMortar);
      // Balusters
      for (let bx = 2; bx < 24; bx += 5) {
        px(ctx, bx, 10, 3, 5, P.limeMid);
        px(ctx, bx, 10, 1, 5, P.limeHi);
      }
      // Base stone curb
      px(ctx, 0, 15, 24, 3, P.limeLit);
      px(ctx, 0, 17, 24, 1, P.limeShade);

      // Retaining stone masonry facade under the south edge!
      if (isSouthEdge) {
        px(ctx, 0, 18, 24, 6, P.wallDark);
        px(ctx, 0, 18, 24, 1, P.limeShade);
        px(ctx, 0, 21, 24, 1, P.outline);
        px(ctx, 6, 18, 1, 6, P.outline);
        px(ctx, 18, 18, 1, 6, P.outline);
        // Subtle moss drip
        if (hash(gx, gy, 33) % 2 === 0) {
          px(ctx, 4, 18, 4, 2, P.grassDark);
        }
      }

      // Corner carved stone newel post
      if (gx === k.x || gx === k.x + k.width - 1) {
        px(ctx, 6, 2, 12, 17, P.outline);
        px(ctx, 7, 3, 10, 4, P.limePeak);
        px(ctx, 7, 7, 10, 10, P.limeMid);
        px(ctx, 7, 7, 2, 10, P.limeHi);
        px(ctx, 15, 7, 2, 10, P.limeShade);
      }
    } else {
      // Vertical balustrade segment
      px(ctx, 5, 0, 14, 24, P.outline);
      px(ctx, 6, 0, 12, 24, P.limeMid);
      px(ctx, 6, 0, 3, 24, P.limePeak);
      px(ctx, 15, 0, 3, 24, P.limeShade);
      for (let by = 3; by < 24; by += 6) {
        px(ctx, 9, by, 6, 3, P.limeMortar);
        px(ctx, 10, by, 4, 2, P.limeDark);
      }
    }

    ctx.restore();
    return;
  }

  // Interior sculpted mossy stone pillars from Row 4 of image_d12985ce.png
  const pillarSprite = getCastleTilesetSprite(pickCastlePillarKey(gx, gy));
  if (pillarSprite) {
    ctx.fillStyle = 'rgba(14, 12, 10, 0.42)';
    ctx.fillRect(x + 11, y + 37, 28, 9);
    const drawH = 46;
    const drawW = 24;
    ctx.drawImage(pillarSprite, x + Math.round((S - drawW) / 2), y + 1, drawW, drawH);
    ctx.restore();
    return;
  }

  const h = hash(gx, gy, 607);
  const nearTrackRow = gy === 3 || gy === 5 || gy === 9 || gy === 21 || gy === 22;
  let variant = 0;
  if (nearTrackRow && gx >= 11 && gx <= 19) {
    variant = 2;
  } else if ((gx === 11 && gy === 8) || (gx === 11 && gy === 16) || h % 7 === 0) {
    variant = 1;
  }
  ctx.drawImage(getPillarSprite(variant), x, y);
  ctx.restore();
}

// ---------------------------------------------------------------------------
// 5. Castle Keep Cliffside Retaining Wall, Staircases, Ladders, Bridges, Tunnel & Live Torches
// ---------------------------------------------------------------------------

function drawCarvedStaircase(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  sw: number,
  sh: number,
  orientation: 'vertical' | 'horizontal',
  isSlate = false,
  stairRole: 'southWide' | 'westSide' | 'eastSide' | 'plain' = 'plain'
): void {
  if (orientation === 'vertical' && !isSlate && stairRole === 'southWide') {
    const wideStair = getCastleArchitectureSprite('stairWide') ?? getCastleTilesetSprite('stairSouth');
    if (wideStair) {
      ctx.drawImage(wideStair, sx - 2, sy - 6, sw + 4, sh + 6);
      return;
    }
  }

  if (orientation === 'horizontal' && !isSlate && (stairRole === 'westSide' || stairRole === 'eastSide')) {
    const sideStair = getCastleArchitectureSprite('stairSide');
    if (sideStair) {
      if (stairRole === 'eastSide') {
        ctx.save();
        ctx.translate(sx + sw, sy - 4);
        ctx.scale(-1, 1);
        ctx.drawImage(sideStair, 0, 0, sw, sh + 4);
        ctx.restore();
      } else {
        ctx.drawImage(sideStair, sx, sy - 4, sw, sh + 4);
      }
      return;
    }
  }

  const stepMain = isSlate ? P.slateMid : P.limeMid;
  const stepHi = isSlate ? P.slateLit : P.limePeak;
  const stepDark = isSlate ? P.slateMortar : P.limeMortar;
  const railMain = isSlate ? P.slateLit : P.limeLit;

  rawPx(ctx, sx, sy, sw, sh, P.outline);
  rawPx(ctx, sx + 2, sy + 2, sw - 4, sh - 4, stepMain);

  const steps = 6;
  if (orientation === 'vertical') {
    const treadH = (sh - 6) / steps;
    for (let i = 0; i < steps; i++) {
      const ty = Math.round(sy + 3 + i * treadH);
      rawPx(ctx, sx + 8, ty, sw - 16, Math.max(2, Math.floor(treadH) - 1), stepMain);
      rawPx(ctx, sx + 8, ty, sw - 16, 2, stepHi);
      rawPx(ctx, sx + 8, ty + Math.floor(treadH) - 2, sw - 16, 2, stepDark);
    }
    rawPx(ctx, sx + 2, sy + 2, 6, sh - 4, railMain);
    rawPx(ctx, sx + 2, sy + 2, 2, sh - 4, stepHi);
    rawPx(ctx, sx + sw - 8, sy + 2, 6, sh - 4, railMain);
    rawPx(ctx, sx + sw - 4, sy + 2, 2, sh - 4, stepDark);
  } else {
    const treadW = (sw - 6) / steps;
    for (let i = 0; i < steps; i++) {
      const tx = Math.round(sx + 3 + i * treadW);
      rawPx(ctx, tx, sy + 8, Math.max(2, Math.floor(treadW) - 1), sh - 16, stepMain);
      rawPx(ctx, tx, sy + 8, 2, sh - 16, stepHi);
      rawPx(ctx, tx + Math.floor(treadW) - 2, sy + 8, 2, sh - 16, stepDark);
    }
    rawPx(ctx, sx + 2, sy + 2, sw - 4, 6, railMain);
    rawPx(ctx, sx + 2, sy + 2, sw - 4, 2, stepHi);
    rawPx(ctx, sx + 2, sy + sh - 8, sw - 4, 6, railMain);
    rawPx(ctx, sx + 2, sy + sh - 4, sw - 4, 2, stepDark);
  }
}

function drawWoodenBridge(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number): void {
  const planks = getCastleArchitectureSprite('woodPlanks');
  if (planks) {
    rawPx(ctx, x - 2, y + 2, w + 4, h + 4, 'rgba(10, 9, 7, 0.52)');
    ctx.drawImage(planks, x, y, w, h);
    return;
  }

  rawPx(ctx, x - 2, y + 2, w + 4, h + 4, 'rgba(10, 9, 7, 0.55)');
  rawPx(ctx, x, y, w, h, P.woodOut);
  const plankCount = Math.max(4, Math.floor(h / 7));
  const ph = (h - 4) / plankCount;
  for (let i = 0; i < plankCount; i++) {
    const py = Math.round(y + 2 + i * ph);
    rawPx(ctx, x + 4, py, w - 8, Math.max(2, Math.floor(ph) - 1), i % 2 === 0 ? P.woodLit : P.woodMid);
    rawPx(ctx, x + 4, py, w - 8, 1, P.woodHi);
    rawPx(ctx, x + 6, py + 2, 2, 2, P.ironDark);
    rawPx(ctx, x + w - 8, py + 2, 2, 2, P.ironDark);
  }
  rawPx(ctx, x + 1, y + 1, 4, h - 2, P.woodDark);
  rawPx(ctx, x + 2, y + 1, 2, h - 2, P.woodHi);
  rawPx(ctx, x + w - 5, y + 1, 4, h - 2, P.woodDark);
  rawPx(ctx, x + w - 4, y + 1, 2, h - 2, P.woodHi);
}

function drawWoodenLadder(ctx: CanvasRenderingContext2D, x: number, y: number, h: number): void {
  const w = 22;
  rawPx(ctx, x + 2, y + 2, w, h, 'rgba(10, 9, 7, 0.42)');
  rawPx(ctx, x, y, 4, h, P.woodOut);
  rawPx(ctx, x + 1, y, 2, h, P.woodLit);
  rawPx(ctx, x + w - 4, y, 4, h, P.woodOut);
  rawPx(ctx, x + w - 3, y, 2, h, P.woodLit);
  for (let ry = y + 6; ry < y + h - 4; ry += 9) {
    rawPx(ctx, x + 2, ry, w - 4, 4, P.woodOut);
    rawPx(ctx, x + 2, ry + 1, w - 4, 2, P.woodHi);
  }
}

function drawCliffFaceBand(
  ctx: CanvasRenderingContext2D,
  startGx: number,
  endGx: number,
  cliffGy: number,
  ladderCols: readonly number[] = []
): void {
  const x0 = startGx * S;
  const w = (endGx - startGx + 1) * S;
  const ladderSet = new Set(ladderCols);
  const archCliffSample = getCastleArchitectureSprite('cliffFace0');
  const fallbackCliffSample = getCastleTilesetSprite('cliff0');

  if (archCliffSample || fallbackCliffSample) {
    const y = cliffGy * S - 24;
    const h = 46;
    for (let gx = startGx; gx <= endGx; gx++) {
      const isLadder = ladderSet.has(gx);
      const tileSprite = archCliffSample
        ? getCastleArchitectureSprite(isLadder ? 'cliffLadder' : pickCastleArchCliffKey(gx, cliffGy)) ?? archCliffSample
        : getCastleTilesetSprite(isLadder ? 'cliffLadder' : pickCastleCliffKey(gx, cliffGy)) ?? fallbackCliffSample!;
      ctx.drawImage(tileSprite, gx * S, y, S, h);
    }
    const grad = ctx.createLinearGradient(0, y + h - 4, 0, y + h + 10);
    grad.addColorStop(0, 'rgba(12, 16, 20, 0.48)');
    grad.addColorStop(1, 'rgba(12, 16, 20, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(x0, y + h - 4, w, 14);
    return;
  }

  const y = cliffGy * S - 12;
  const h = 24;
  rawPx(ctx, x0, y, w, h, P.cliffDeep);
  for (let x = x0; x < x0 + w; x += 12) {
    const ch = hash(x, cliffGy, 99);
    const facetW = 10 + (ch % 4);
    rawPx(ctx, x, y + 3, facetW, h - 6, ch % 2 === 0 ? P.cliffMid : P.cliffDark);
    rawPx(ctx, x + 2, y + 3, facetW - 4, 5, P.cliffLit);
    rawPx(ctx, x + 2, y + h - 5, facetW - 3, 2, P.cliffDeep);
    rawPx(ctx, x, y, facetW + 1, 4, ch % 3 === 0 ? P.grassDark : P.grassMid);
    rawPx(ctx, x + 2, y, Math.max(4, facetW - 4), 2, P.grassLit);
  }
  const grad = ctx.createLinearGradient(0, y + h, 0, y + h + 12);
  grad.addColorStop(0, 'rgba(12, 16, 20, 0.52)');
  grad.addColorStop(1, 'rgba(12, 16, 20, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(x0, y + h, w, 12);
}

/**
 * Pass 3a: Architectural castle courtyard decorations — carved stone staircases,
 * craggy cliff edge transitions, ladders, plank bridges, dark rail tunnel portal,
 * and flickering warm amber torches/braziers!
 */
export function drawCastleCourtyardDetails2D(
  ctx: CanvasRenderingContext2D,
  layout: CastleCourtyardLayout,
  animTimeMs: number
): void {
  const gridH = layout.surfaceTiles.length;
  const gridW = layout.surfaceTiles[0]?.length ?? 30;
  ctx.save();
  ctx.imageSmoothingEnabled = false;

  // 1. Seamless cliff retaining wall strips separating upper grass from lower blue-slate zones
  drawCliffFaceBand(ctx, 1, 10, 18, [2]);
  drawCliffFaceBand(ctx, 19, 28, 18, [24]);

  // Subtle upper-right step down from center cobble to wet slate
  drawCarvedStaircase(ctx, 17 * S - 6, 3 * S, 24, 48, 'horizontal', true);
  // Subtle lower-left step down from grass island to blue-slate
  drawCarvedStaircase(ctx, 11 * S - 4, 21 * S, 24, 48, 'horizontal', true);

  // Fallback ladders only when cliff tileset has not loaded yet
  if (!getCastleArchitectureSprite('cliffLadder') && !getCastleTilesetSprite('cliffLadder')) {
    drawWoodenLadder(ctx, 2 * S + 14, 18 * S - 10, 26);
    drawWoodenLadder(ctx, 24 * S + 12, 18 * S - 10, 26);
  }

  // Subtle wooden plank bridges on outer flanks
  drawWoodenBridge(ctx, 1 * S + 6, 11 * S, 36, 48);
  drawWoodenBridge(ctx, 28 * S + 6, 11 * S, 36, 48);

  // Dark arched minecart tunnel portal on lower-right cliff face
  const tx = 26 * S + 4;
  const ty = 18 * S - 16;
  rawPx(ctx, tx, ty, 40, 28, P.outline);
  rawPx(ctx, tx + 2, ty + 2, 36, 24, P.cliffMid);
  rawPx(ctx, tx + 6, ty + 6, 28, 22, '#0c0b09');
  rawPx(ctx, tx + 10, ty + 3, 20, 4, P.cliffHi);

  // 2. All 4 main carved limestone staircases opening into the central keep
  for (const stair of layout.staircases) {
    const isSouthKeepStair = stair.gy >= layout.keepBounds.y + layout.keepBounds.height - 1;
    const isWestKeepStair = stair.orientation === 'horizontal' && stair.gx < layout.keepBounds.x;
    const isEastKeepStair = stair.orientation === 'horizontal' && stair.gx >= layout.keepBounds.x + layout.keepBounds.width;
    const stairRole: 'southWide' | 'westSide' | 'eastSide' | 'plain' = isSouthKeepStair
      ? 'southWide'
      : isWestKeepStair
        ? 'westSide'
        : isEastKeepStair
          ? 'eastSide'
          : 'plain';
    drawCarvedStaircase(
      ctx,
      stair.gx * S,
      stair.gy * S,
      stair.width * S,
      stair.length * S,
      stair.orientation,
      false,
      stairRole
    );
  }

  // 3. Soft warm golden trim inside the elevated limestone keep rim
  const k = layout.keepBounds;
  ctx.strokeStyle = 'rgba(239, 227, 190, 0.32)';
  ctx.lineWidth = 2;
  ctx.strokeRect(k.x * S + 2, k.y * S + 2, k.width * S - 4, k.height * S - 4);

  // 4. Flickering wall torches along north/west/east walls + corner braziers!
  const wallTorches: Array<{ x: number; y: number; isBrazier?: boolean }> = [
    { x: 4.5 * S, y: 0.72 * S },
    { x: 8.5 * S, y: 0.72 * S },
    { x: 12.5 * S, y: 0.72 * S },
    { x: 17.5 * S, y: 0.72 * S },
    { x: 21.5 * S, y: 0.72 * S },
    { x: 25.5 * S, y: 0.72 * S },
    { x: 0.72 * S, y: 5.5 * S },
    { x: 0.72 * S, y: 10.5 * S },
    { x: 0.72 * S, y: 17.5 * S },
    { x: (gridW - 0.72) * S, y: 5.5 * S },
    { x: (gridW - 0.72) * S, y: 10.5 * S },
    { x: (gridW - 0.72) * S, y: 17.5 * S },
    { x: 0.5 * S, y: 0.5 * S, isBrazier: true },
    { x: (gridW - 0.5) * S, y: 0.5 * S, isBrazier: true },
    { x: 0.5 * S, y: (gridH - 0.5) * S, isBrazier: true },
    { x: (gridW - 0.5) * S, y: (gridH - 0.5) * S, isBrazier: true },
    { x: 0.78 * S, y: 15.5 * S, isBrazier: true },
    { x: (gridW - 0.78) * S, y: 15.5 * S, isBrazier: true },
    { x: (k.x + 0.5) * S, y: (k.y + 0.5) * S, isBrazier: false },
    { x: (k.x + k.width - 0.5) * S, y: (k.y + 0.5) * S, isBrazier: false },
    { x: (k.x + 0.5) * S, y: (k.y + k.height - 0.5) * S, isBrazier: false },
    { x: (k.x + k.width - 0.5) * S, y: (k.y + k.height - 0.5) * S, isBrazier: false },
  ];

  const torchSprite = getCastleTilesetSprite('wallTorch');

  for (let i = 0; i < wallTorches.length; i++) {
    const t = wallTorches[i];
    const flicker = 0.78 + 0.22 * Math.sin(animTimeMs * 0.011 + i * 2.3) + 0.08 * Math.sin(animTimeMs * 0.029 + i);
    const glowR = (t.isBrazier ? 38 : 28) * flicker;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const grad = ctx.createRadialGradient(t.x, t.y - 3, 2, t.x, t.y - 3, glowR);
    grad.addColorStop(0, `rgba(244, 154, 55, ${(0.36 * flicker).toFixed(3)})`);
    grad.addColorStop(0.5, `rgba(234, 88, 12, ${(0.15 * flicker).toFixed(3)})`);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(t.x, t.y - 3, glowR, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    if (!t.isBrazier && torchSprite) {
      const tw = 22;
      const th = 26;
      ctx.drawImage(torchSprite, Math.round(t.x - tw / 2), Math.round(t.y - th * 0.55), tw, th);
      // Subtle animated flame core pulse over the pixel-art sconce
      const pulseSize = flicker > 0.86 ? 4 : 3;
      rawPx(ctx, t.x - pulseSize / 2, t.y - 9, pulseSize, pulseSize, P.fireCore);
    } else {
      if (t.isBrazier) {
        rawPx(ctx, t.x - 6, t.y - 4, 12, 10, P.ironOut);
        rawPx(ctx, t.x - 4, t.y - 2, 8, 6, P.ironMid);
      } else {
        rawPx(ctx, t.x - 3, t.y - 1, 6, 9, P.woodOut);
        rawPx(ctx, t.x - 2, t.y, 4, 7, P.woodMid);
      }
      const flameH = Math.round((t.isBrazier ? 10 : 7) * (0.85 + 0.2 * flicker));
      rawPx(ctx, t.x - 4, t.y - flameH, 8, flameH, P.fireMid);
      rawPx(ctx, t.x - 3, t.y - flameH + 1, 6, Math.max(3, flameH - 2), P.fireHi);
      rawPx(ctx, t.x - 1, t.y - Math.max(3, flameH - 3), 3, Math.max(2, flameH - 4), P.fireCore);
    }
  }

  ctx.restore();
}

/**
 * Draws the carved ashlar retaining wall & masonry corner drop-face beneath an elevated
 * castle platform deck using sprites from image_b8373ac6.png.
 */
export function drawCastlePlatformElevation2D(
  ctx: CanvasRenderingContext2D,
  boardX: number,
  boardY: number,
  boardWorldWidth: number,
  boardWorldHeight: number,
  elevationPx: number
): void {
  const ashlarWall = getCastleArchitectureSprite('ashlarWall');
  const wallTopY = boardY + boardWorldHeight - 4;
  const wallH = Math.max(20, elevationPx + 12);

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = 'rgba(10, 9, 7, 0.56)';
  ctx.fillRect(boardX + 4, wallTopY + 4, boardWorldWidth - 4, wallH + 6);

  if (ashlarWall) {
    const tileW = S;
    const endX = boardX + boardWorldWidth;
    for (let x = boardX; x < endX; x += tileW) {
      const segW = Math.min(tileW, endX - x);
      ctx.drawImage(ashlarWall, x, wallTopY, segW, wallH);
    }
  } else {
    ctx.fillStyle = 'rgba(20, 17, 13, 0.95)';
    ctx.fillRect(boardX + 3, boardY + boardWorldHeight - 2, boardWorldWidth - 6, elevationPx);
    ctx.fillStyle = 'rgba(71, 64, 51, 0.9)';
    ctx.fillRect(boardX + 5, boardY + boardWorldHeight - 2, boardWorldWidth - 10, 4);
  }
  ctx.restore();
}

/**
 * Draws the sloped wooden ramp + oak deck bridge and stone ashlar support piers connecting
 * the castle courtyard to the elevated secondary platform.
 */
export function drawCastlePlatformBridge2D(
  ctx: CanvasRenderingContext2D,
  routeX: number,
  routeY: number,
  routeWidth: number,
  routeHeight: number,
  risePx: number,
  rampWidth: number
): boolean {
  const planks = getCastleArchitectureSprite('woodPlanks');
  const pier = getCastleArchitectureSprite('ashlarWall');
  if (!planks) return false;

  const deckY = routeY - risePx;
  ctx.save();
  ctx.imageSmoothingEnabled = false;

  // Cast shadow beneath bridge & support piers
  ctx.fillStyle = 'rgba(10, 9, 7, 0.58)';
  ctx.fillRect(routeX + 4, deckY + routeHeight - 2, routeWidth - 6, risePx + 14);
  for (let support = 1; support <= 2; support++) {
    const sx = routeX + support * TILE_SIZE - 8;
    const sw = 16;
    const sh = risePx + 14;
    if (pier) {
      ctx.drawImage(pier, sx, deckY + routeHeight - 4, sw, sh);
    } else {
      rawPx(ctx, sx, deckY + routeHeight - 2, sw, sh, P.wallDark);
    }
  }

  // Draw sloped western ramp segment climbing from Arena 1 up to the raised bridge deck
  const slices = 8;
  const sliceW = rampWidth / slices;
  for (let i = 0; i < slices; i++) {
    const t = (i + 0.5) / slices;
    const sliceY = routeY - risePx * t;
    ctx.save();
    ctx.translate(routeX + i * sliceW + sliceW / 2, sliceY + routeHeight / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.drawImage(planks, -routeHeight / 2 + 3, -sliceW / 2 - 1, routeHeight - 6, sliceW + 2);
    ctx.restore();
  }

  // Level bridge span connecting ramp to Arena 2 west gate
  const spanX = routeX + rampWidth;
  const spanW = routeWidth - rampWidth;
  ctx.save();
  ctx.translate(spanX + spanW / 2, deckY + routeHeight / 2);
  ctx.rotate(-Math.PI / 2);
  ctx.drawImage(planks, -routeHeight / 2 + 3, -spanW / 2, routeHeight - 6, spanW);
  ctx.restore();

  // Warm sandstone stone foot anchors at west ramp entrance matching woodRamp piece
  rawPx(ctx, routeX, routeY + 2, 7, 8, P.outline);
  rawPx(ctx, routeX + 1, routeY + 3, 5, 6, P.limeLit);
  rawPx(ctx, routeX, routeY + routeHeight - 10, 7, 8, P.outline);
  rawPx(ctx, routeX + 1, routeY + routeHeight - 9, 5, 6, P.limeLit);

  ctx.restore();
  return true;
}

// ---------------------------------------------------------------------------
// 6. Pixel-Art Wooden-Tie Iron Minecart Rails (matching image_4a1705c1.png!)
// ---------------------------------------------------------------------------

export function drawCastleRailSegment2D(
  ctx: CanvasRenderingContext2D,
  rail: RailSegment,
  animTimeMs: number
): void {
  const x = Math.round(rail.gx * S);
  const y = Math.round(rail.gy * S);
  const hasU = rail.connections.includes('up');
  const hasD = rail.connections.includes('down');
  const hasL = rail.connections.includes('left');
  const hasR = rail.connections.includes('right');

  ctx.save();
  ctx.imageSmoothingEnabled = false;

  // Soft track bed shadow
  ctx.fillStyle = 'rgba(20, 18, 12, 0.28)';
  if (hasL || hasR) ctx.fillRect(x, y + 10, S, 28);
  if (hasU || hasD) ctx.fillRect(x + 10, y, 28, S);

  if (rail.kind === 'straight' || rail.kind === 'boost') {
    const horiz = hasL || hasR;
    if (horiz) {
      // Wooden sleepers
      for (let tx = 3; tx < S; tx += 10) {
        rawPx(ctx, x + tx, y + 11, 5, 26, P.woodOut);
        rawPx(ctx, x + tx + 1, y + 12, 3, 24, P.woodMid);
        rawPx(ctx, x + tx + 1, y + 12, 3, 2, P.woodLit);
      }
      // Steel rails with olive-grey sheen
      rawPx(ctx, x, y + 13, S, 5, P.ironOut);
      rawPx(ctx, x, y + 14, S, 3, P.ironLit);
      rawPx(ctx, x, y + 14, S, 1, P.ironHi);

      rawPx(ctx, x, y + 30, S, 5, P.ironOut);
      rawPx(ctx, x, y + 31, S, 3, P.ironLit);
      rawPx(ctx, x, y + 31, S, 1, P.ironHi);
    } else {
      for (let ty = 3; ty < S; ty += 10) {
        rawPx(ctx, x + 11, y + ty, 26, 5, P.woodOut);
        rawPx(ctx, x + 12, y + ty + 1, 24, 3, P.woodMid);
        rawPx(ctx, x + 12, y + ty + 1, 2, 3, P.woodLit);
      }
      rawPx(ctx, x + 13, y, 5, S, P.ironOut);
      rawPx(ctx, x + 14, y, 3, S, P.ironLit);
      rawPx(ctx, x + 14, y, 1, S, P.ironHi);

      rawPx(ctx, x + 30, y, 5, S, P.ironOut);
      rawPx(ctx, x + 31, y, 3, S, P.ironLit);
      rawPx(ctx, x + 31, y, 1, S, P.ironHi);
    }
    if (rail.kind === 'boost') {
      const pulse = 0.55 + 0.45 * Math.sin(animTimeMs * 0.02);
      ctx.fillStyle = `rgba(251, 191, 36, ${(0.35 + 0.25 * pulse).toFixed(2)})`;
      ctx.fillRect(x + 12, y + 18, 24, 12);
    }
    ctx.restore();
    return;
  }

  if (rail.kind === 'curve') {
    ctx.translate(x + S / 2, y + S / 2);
    let rot = 0;
    if (hasR && hasD) rot = 0;
    else if (hasL && hasD) rot = Math.PI / 2;
    else if (hasL && hasU) rot = Math.PI;
    else if (hasR && hasU) rot = -Math.PI / 2;
    ctx.rotate(rot);

    // Diagonal oak sleepers
    for (const ang of [0.22, 0.78, 1.32]) {
      ctx.save();
      ctx.translate(24 - Math.cos(ang) * 24, 24 - Math.sin(ang) * 24);
      ctx.rotate(ang);
      rawPx(ctx, -3, -14, 6, 28, P.woodOut);
      rawPx(ctx, -2, -13, 4, 26, P.woodMid);
      ctx.restore();
    }
    // Twin curved iron rails
    for (const r of [33.5, 14.5]) {
      ctx.strokeStyle = P.ironOut;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(24, 24, r, Math.PI, Math.PI * 1.5);
      ctx.stroke();

      ctx.strokeStyle = P.ironLit;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(24, 24, r, Math.PI, Math.PI * 1.5);
      ctx.stroke();

      ctx.strokeStyle = P.ironHi;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(24, 24, r + 0.5, Math.PI, Math.PI * 1.5);
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  // Fork / T-junction / Cross / Ramp fallback styled in matching castle wood & iron
  for (let ty = 3; ty < S; ty += 10) {
    rawPx(ctx, x + 11, y + ty, 26, 5, P.woodOut);
    rawPx(ctx, x + 12, y + ty + 1, 24, 3, P.woodMid);
  }
  if (hasU || hasD) {
    rawPx(ctx, x + 13, y, 5, S, P.ironOut);
    rawPx(ctx, x + 14, y, 3, S, P.ironLit);
    rawPx(ctx, x + 30, y, 5, S, P.ironOut);
    rawPx(ctx, x + 31, y, 3, S, P.ironLit);
  }
  if (hasL || hasR) {
    const sx = hasL ? x : x + 18;
    const sw = hasL && hasR ? S : 30;
    rawPx(ctx, sx, y + 13, sw, 5, P.ironOut);
    rawPx(ctx, sx, y + 14, sw, 3, P.ironLit);
    rawPx(ctx, sx, y + 30, sw, 5, P.ironOut);
    rawPx(ctx, sx, y + 31, sw, 3, P.ironLit);
  }
  if (rail.kind === 'fork') {
    rawPx(ctx, x + 19, y + 19, 10, 10, P.ironOut);
    rawPx(ctx, x + 21, y + 21, 6, 6, P.fireHi);
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------
// 7. Carved Wooden Directional Arrow Tiles (exact match to ↑ → ← ↓ >> in image_4a1705c1.png!)
// ---------------------------------------------------------------------------

export function drawCastleArrowTile2D(
  ctx: CanvasRenderingContext2D,
  belt: ConveyorBelt,
  animTimeMs: number
): void {
  const x = Math.round(belt.gx * S);
  const y = Math.round(belt.gy * S);
  const cx = x + S / 2;
  const cy = y + S / 2;
  const angle =
    belt.dir === 'right'
      ? 0
      : belt.dir === 'down'
        ? Math.PI / 2
        : belt.dir === 'left'
          ? Math.PI
          : -Math.PI / 2;

  const pulse = Math.sin(animTimeMs * 0.008) > 0;

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(cx, cy);
  ctx.rotate(angle);

  // Subtle recessed ground shadow under wooden plank arrow tile
  ctx.fillStyle = 'rgba(18, 14, 9, 0.42)';
  ctx.fillRect(-19, -17, 40, 38);

  // Carved oak plank square tile
  rawPx(ctx, -20, -20, 40, 40, P.woodOut);
  rawPx(ctx, -18, -18, 36, 36, P.arrowBase);
  rawPx(ctx, -16, -16, 32, 32, P.arrowFace);
  // Top-left bevel highlight & bottom shadow
  rawPx(ctx, -18, -18, 36, 3, P.arrowHi);
  rawPx(ctx, -18, -18, 3, 36, P.arrowHi);
  rawPx(ctx, -18, 15, 36, 3, P.arrowRim);
  rawPx(ctx, 15, -18, 3, 36, P.arrowRim);

  // Subtle plank grain lines
  rawPx(ctx, -14, -6, 28, 2, 'rgba(77, 53, 28, 0.25)');
  rawPx(ctx, -14, 6, 28, 2, 'rgba(77, 53, 28, 0.25)');

  // Crisp pixel-art cream/gold directional arrow glyph (matching image_4a1705c1.png!)
  const shift = pulse ? 1 : -1;
  const gCol = pulse ? P.arrowGlyphBright : P.arrowGlyph;
  // Shadow underneath glyph
  rawPx(ctx, -9 + shift, -3, 14, 7, P.arrowRim);
  rawPx(ctx, 2 + shift, -9, 4, 20, P.arrowRim);
  // Lit arrow shaft & chevron head
  rawPx(ctx, -10 + shift, -4, 14, 6, gCol);
  rawPx(ctx, 1 + shift, -10, 4, 18, gCol);
  rawPx(ctx, 5 + shift, -7, 4, 12, gCol);
  rawPx(ctx, 9 + shift, -4, 4, 6, gCol);
  rawPx(ctx, 13 + shift, -2, 2, 2, gCol);

  ctx.restore();
}

// ---------------------------------------------------------------------------
// 8. Castle Wood & Iron Ramps, Elevated Viaducts & Pixel-Art Minecarts
// ---------------------------------------------------------------------------

export function drawCastleRampSegment2D(
  ctx: CanvasRenderingContext2D,
  pxX: number,
  pyY: number,
  rampDir: Direction,
  animTimeMs: number,
  hasAdjacentGap: boolean
): void {
  const isRight = rampDir === 'right';
  const cx = pxX + S / 2;

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = 'rgba(14, 11, 8, 0.42)';
  ctx.fillRect(pxX + 2, pyY + S - 7, S - 4, 6);

  // Sloped oak timber wedge with twin iron rails
  for (let tx = 4; tx < S - 4; tx += 8) {
    rawPx(ctx, pxX + tx, pyY + 11, 5, 26, P.woodOut);
    rawPx(ctx, pxX + tx + 1, pyY + 12, 3, 24, P.woodMid);
    rawPx(ctx, pxX + tx + 1, pyY + 12, 3, 2, P.woodLit);
  }
  rawPx(ctx, pxX, pyY + 13, S, 5, P.ironOut);
  rawPx(ctx, pxX, pyY + 14, S, 3, P.ironLit);
  rawPx(ctx, pxX, pyY + 14, S, 1, P.ironHi);

  rawPx(ctx, pxX, pyY + 30, S, 5, P.ironOut);
  rawPx(ctx, pxX, pyY + 31, S, 3, P.ironLit);
  rawPx(ctx, pxX, pyY + 31, S, 1, P.ironHi);

  // Timber wedge cheek markers showing launch elevation
  const riseStart = isRight ? 0 : 10;
  const riseEnd = isRight ? 10 : 0;
  ctx.fillStyle = P.woodDark;
  ctx.beginPath();
  ctx.moveTo(pxX + 2, pyY + S - 6);
  ctx.lineTo(pxX + 2, pyY + S - 8 - riseStart);
  ctx.lineTo(pxX + S - 2, pyY + S - 8 - riseEnd);
  ctx.lineTo(pxX + S - 2, pyY + S - 6);
  ctx.closePath();
  ctx.fill();

  const pulse = 0.55 + 0.45 * Math.sin(animTimeMs * 0.01);
  ctx.strokeStyle = `rgba(251, 191, 36, ${0.72 + 0.28 * pulse})`;
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const dirSign = isRight ? 1 : -1;
  for (let i = 0; i < 2; i++) {
    const off = ((animTimeMs * 0.02 + i * 10) % 18) - 8;
    const ax = cx + dirSign * (off - 2);
    const ay = pyY + 24;
    ctx.beginPath();
    ctx.moveTo(ax - dirSign * 4, ay - 4);
    ctx.lineTo(ax + dirSign * 2, ay);
    ctx.lineTo(ax - dirSign * 4, ay + 4);
    ctx.stroke();
  }

  if (hasAdjacentGap) {
    ctx.fillStyle = `rgba(251, 191, 36, ${0.42 + 0.22 * pulse})`;
    for (let k = 1; k <= 4; k++) {
      const t = k / 5;
      const gx = (isRight ? pxX + S : pxX) + dirSign * t * S;
      const gy = pyY + 12 - Math.sin(t * Math.PI) * 16;
      ctx.beginPath();
      ctx.arc(gx, gy, 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

export function drawCastleViaductSpan2D(
  ctx: CanvasRenderingContext2D,
  spanPxX: number,
  spanPxY: number,
  spanW: number,
  deckTopY: number,
  viaductLiftPx: number,
  tilesCount: number
): void {
  ctx.imageSmoothingEnabled = false;
  // Warm oak outer timber trestle legs
  for (const lx of [spanPxX + 3, spanPxX + spanW - 9]) {
    rawPx(ctx, lx, deckTopY + 34, 6, viaductLiftPx + 10, P.woodOut);
    rawPx(ctx, lx + 1, deckTopY + 34, 4, viaductLiftPx + 9, P.woodMid);
    rawPx(ctx, lx + 1, deckTopY + 34, 2, viaductLiftPx + 9, P.woodLit);
  }

  // Timber deck plank backing + wooden rail sleepers + dark iron tracks
  rawPx(ctx, spanPxX, deckTopY + 6, spanW, S - 12, P.woodOut);
  rawPx(ctx, spanPxX + 2, deckTopY + 8, spanW - 4, S - 16, P.woodDark);
  rawPx(ctx, spanPxX + 2, deckTopY + 8, spanW - 4, 3, P.woodLit);

  for (let i = 0; i < tilesCount; i++) {
    const tx = spanPxX + i * S;
    for (let sx = 4; sx < S; sx += 10) {
      rawPx(ctx, tx + sx, deckTopY + 11, 5, 26, P.woodOut);
      rawPx(ctx, tx + sx + 1, deckTopY + 12, 3, 24, P.woodMid);
      rawPx(ctx, tx + sx + 1, deckTopY + 12, 3, 2, P.woodHi);
    }
  }

  rawPx(ctx, spanPxX, deckTopY + 13, spanW, 5, P.ironOut);
  rawPx(ctx, spanPxX, deckTopY + 14, spanW, 3, P.ironLit);
  rawPx(ctx, spanPxX, deckTopY + 14, spanW, 1, P.ironHi);

  rawPx(ctx, spanPxX, deckTopY + 30, spanW, 5, P.ironOut);
  rawPx(ctx, spanPxX, deckTopY + 31, spanW, 3, P.ironLit);
  rawPx(ctx, spanPxX, deckTopY + 31, spanW, 1, P.ironHi);

  // Oak side curb rails + iron corner studs
  rawPx(ctx, spanPxX, deckTopY + 5, spanW, 3, P.woodOut);
  rawPx(ctx, spanPxX + 1, deckTopY + 6, spanW - 2, 1, P.woodHi);
  rawPx(ctx, spanPxX, deckTopY + S - 8, spanW, 3, P.woodOut);
  rawPx(ctx, spanPxX + 1, deckTopY + S - 7, spanW - 2, 1, P.woodMid);
  rawPx(ctx, spanPxX + 3, deckTopY + 5, 4, 3, P.fireLit);
  rawPx(ctx, spanPxX + spanW - 7, deckTopY + 5, 4, 3, P.fireLit);
}

export function drawCastleMinecart2D(
  ctx: CanvasRenderingContext2D,
  dir: Direction
): void {
  ctx.imageSmoothingEnabled = false;
  const horiz = dir === 'left' || dir === 'right';
  if (horiz) {
    // Oak-plank + forged-iron castle minecart (horizontal)
    rawPx(ctx, -18, -12, 36, 22, P.outline);
    rawPx(ctx, -16, -10, 32, 16, P.woodMid);
    rawPx(ctx, -16, -10, 32, 3, P.woodHi);
    rawPx(ctx, -14, -6, 28, 8, P.woodDark);
    // Plank vertical seams
    rawPx(ctx, -7, -9, 2, 14, P.woodOut);
    rawPx(ctx, 5, -9, 2, 14, P.woodOut);
    // Iron top rim & straps
    rawPx(ctx, -17, -11, 34, 3, P.ironDark);
    rawPx(ctx, -16, -11, 32, 1, P.ironHi);
    rawPx(ctx, -15, -9, 3, 14, P.ironMid);
    rawPx(ctx, 12, -9, 3, 14, P.ironMid);
    // Iron wheels
    for (const wx of [-11, 11]) {
      rawPx(ctx, wx - 4, 9, 8, 7, P.ironOut);
      rawPx(ctx, wx - 3, 10, 6, 5, P.ironLit);
      rawPx(ctx, wx - 1, 12, 2, 2, P.ironHi);
    }
  } else {
    // Oak-plank + forged-iron castle minecart (vertical)
    rawPx(ctx, -14, -15, 28, 28, P.outline);
    rawPx(ctx, -12, -13, 24, 24, P.woodMid);
    rawPx(ctx, -10, -11, 20, 18, P.woodDark);
    rawPx(ctx, -12, -13, 24, 3, P.woodHi);
    rawPx(ctx, -12, 8, 24, 3, P.ironDark);
    rawPx(ctx, -12, -13, 3, 24, P.ironMid);
    rawPx(ctx, 9, -13, 3, 24, P.ironMid);
    rawPx(ctx, -10, -4, 20, 2, P.woodOut);
    rawPx(ctx, -10, 2, 20, 2, P.woodOut);
  }
}
