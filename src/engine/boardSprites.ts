import tableroBlockStoneUrl from '../assets/images/tablero_block_stone_1797874893918.jpg';
import tableroBlockIceUrl from '../assets/images/tablero_block_ice_1797874895284.jpg';
import tableroBlockVolcanicUrl from '../assets/images/tablero_block_volcanic_1797874894189.jpg';
import tableroBlockMossUrl from '../assets/images/tablero_block_moss_1797874896643.jpg';
import tableroBlockCoralUrl from '../assets/images/tablero_block_coral_1797874896007.jpg';
import tableroJumpPadStripUrl from '../assets/images/tablero_jump_pad_strip_1797874897448.jpg';
import { getWorldBiomeByTheme } from '../game/powerups';
import { ArenaSurfaceId, CastleCourtyardLayout, TILE_SIZE, TileType, TrampolinePhase, WallThemeId } from '../game/types';

const OUTLINE = '#0b1020';
const TEX_RES = 96; // 2x TILE_SIZE (48px) internal bake resolution for razor-sharp action zoom

let boardSpriteVersion = 0;
const boardSpriteListeners = new Set<() => void>();

export function getBoardSpriteVersion(): number {
  return boardSpriteVersion;
}

export function subscribeBoardSpritesLoaded(listener: () => void): () => void {
  boardSpriteListeners.add(listener);
  return () => {
    boardSpriteListeners.delete(listener);
  };
}

function bumpBoardSpriteVersion(): void {
  boardSpriteVersion += 1;
  for (const listener of boardSpriteListeners) {
    try {
      listener();
    } catch {
      // Ignore subscriber errors
    }
  }
}

export const WALL_THEME_IDS: readonly WallThemeId[] = [
  'stone',
  'ice',
  'volcanic',
  'moss',
  'coral',
  'obsidian',
  'sandstone',
] as const;

export interface WallThemeMeta {
  readonly id: WallThemeId;
  readonly label: string;
  readonly accentHex: string;
}

export const WALL_THEME_META: readonly WallThemeMeta[] = [
  { id: 'stone', label: 'Piedra', accentHex: '#94a3b8' },
  { id: 'ice', label: 'Hielo', accentHex: '#7dd3fc' },
  { id: 'volcanic', label: 'Volcán', accentHex: '#fb923c' },
  { id: 'moss', label: 'Musgo', accentHex: '#4ade80' },
  { id: 'coral', label: 'Coral', accentHex: '#2dd4bf' },
  { id: 'obsidian', label: 'Obsidiana', accentHex: '#c084fc' },
  { id: 'sandstone', label: 'Arena', accentHex: '#fbbf24' },
] as const;

export interface BiomeWallSpriteAtlas {
  connectedVariants: HTMLCanvasElement[];
  soloVariants: HTMLCanvasElement[];
  southFaceVariants?: HTMLCanvasElement[];
}

const biomeWallAtlases: Partial<Record<WallThemeId, BiomeWallSpriteAtlas>> = {};

export function registerBiomeWallAtlas(
  theme: WallThemeId,
  atlas: BiomeWallSpriteAtlas
): void {
  biomeWallAtlases[theme] = atlas;
  bumpBoardSpriteVersion();
}

function tileHash(gx: number, gy: number, salt = 0): number {
  let h = (gx * 374761393 + gy * 668265263 + salt * 1442695041) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (h ^ (h >>> 16)) >>> 0;
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

// ---------------------------------------------------------------------------
// 1. Chroma-Keying & Pre-Baking for New Generated Pixel-Art Assets
// ---------------------------------------------------------------------------

function keyMagentaAndTrim(
  img: HTMLImageElement,
  trim = true
): HTMLCanvasElement | null {
  const W = img.naturalWidth;
  const H = img.naturalHeight;
  if (!W || !H) return null;

  const oc = document.createElement('canvas');
  oc.width = W;
  oc.height = H;
  const ctx = oc.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(img, 0, 0);

  const imgData = ctx.getImageData(0, 0, W, H);
  const d = imgData.data;
  const total = W * H;

  const isBg = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  // Seed flood-fill from strong magenta background pixels
  for (let i = 0; i < total; i++) {
    const pi = i << 2;
    const r = d[pi];
    const g = d[pi + 1];
    const b = d[pi + 2];
    if (r >= 195 && b >= 195 && g <= 75 && r - g >= 95 && b - g >= 95) {
      isBg[i] = 1;
      queue[tail++] = i;
    }
  }

  const matchesExpand = (pi: number): boolean => {
    const r = d[pi];
    const g = d[pi + 1];
    const b = d[pi + 2];
    return (
      r > 110 &&
      b > 110 &&
      g < 95 &&
      r - g > 50 &&
      b - g > 50 &&
      Math.abs(r - b) < 82
    );
  };

  while (head < tail) {
    const idx = queue[head++];
    const x = idx % W;
    const y = (idx - x) / W;

    if (x > 0) {
      const ni = idx - 1;
      if (!isBg[ni] && matchesExpand(ni << 2)) {
        isBg[ni] = 1;
        queue[tail++] = ni;
      }
    }
    if (x + 1 < W) {
      const ni = idx + 1;
      if (!isBg[ni] && matchesExpand(ni << 2)) {
        isBg[ni] = 1;
        queue[tail++] = ni;
      }
    }
    if (y > 0) {
      const ni = idx - W;
      if (!isBg[ni] && matchesExpand(ni << 2)) {
        isBg[ni] = 1;
        queue[tail++] = ni;
      }
    }
    if (y + 1 < H) {
      const ni = idx + W;
      if (!isBg[ni] && matchesExpand(ni << 2)) {
        isBg[ni] = 1;
        queue[tail++] = ni;
      }
    }
  }

  for (let i = 0; i < total; i++) {
    if (isBg[i]) {
      d[(i << 2) + 3] = 0;
    }
  }

  // Two-pass magenta edge despill & anti-fringe cleanup
  const toClear: number[] = [];
  for (let pass = 0; pass < 2; pass++) {
    toClear.length = 0;
    for (let y = 0; y < H; y++) {
      const row = y * W;
      for (let x = 0; x < W; x++) {
        const idx = row + x;
        const pi = idx << 2;
        if (d[pi + 3] === 0) continue;
        const adjBg =
          (x > 0 && d[((idx - 1) << 2) + 3] === 0) ||
          (x + 1 < W && d[((idx + 1) << 2) + 3] === 0) ||
          (y > 0 && d[((idx - W) << 2) + 3] === 0) ||
          (y + 1 < H && d[((idx + W) << 2) + 3] === 0);
        if (!adjBg) continue;
        const r = d[pi];
        const g = d[pi + 1];
        const b = d[pi + 2];
        if (r > g + 34 && b > g + 30 && Math.abs(r - b) < 80 && g < 105) {
          toClear.push(idx);
        } else if (r > g + 18 && b > g + 18 && r < 165 && b < 165) {
          d[pi] = Math.min(r, g + 10);
          d[pi + 2] = Math.min(b, g + 12);
        }
      }
    }
    for (let k = 0; k < toClear.length; k++) {
      d[(toClear[k] << 2) + 3] = 0;
    }
  }

  ctx.putImageData(imgData, 0, 0);
  if (!trim) return oc;

  let minX = W;
  let minY = H;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < H; y++) {
    const row = y * W;
    for (let x = 0; x < W; x++) {
      if (d[((row + x) << 2) + 3] > 20) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX <= minX || maxY <= minY) return oc;

  const tw = maxX - minX + 1;
  const th = maxY - minY + 1;
  const out = document.createElement('canvas');
  out.width = tw;
  out.height = th;
  const octx = out.getContext('2d');
  if (octx) {
    octx.drawImage(oc, minX, minY, tw, th, 0, 0, tw, th);
  }
  return out;
}

function bakeScaledSquareSprite(src: HTMLCanvasElement, size = TEX_RES, padding = 4): HTMLCanvasElement {
  const out = document.createElement('canvas');
  out.width = size;
  out.height = size;
  const ctx = out.getContext('2d');
  if (!ctx) return src;
  const avail = size - padding * 2;
  const scale = Math.min(avail / src.width, avail / src.height);
  const dw = Math.round(src.width * scale);
  const dh = Math.round(src.height * scale);
  const dx = Math.round((size - dw) / 2);
  const dy = Math.round(size - padding - dh); // Anchor bottom cleanly on tile floor
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(src, 0, 0, src.width, src.height, dx, dy, dw, dh);
  return out;
}

// ---------------------------------------------------------------------------
// 2. Modern Biome Destructible Blocks (5 Hero Sprites + Sub-Variants)
// ---------------------------------------------------------------------------

const DESTRUCTIBLE_HERO_URLS: Record<WallThemeId, string> = {
  stone: tableroBlockStoneUrl,
  ice: tableroBlockIceUrl,
  volcanic: tableroBlockVolcanicUrl,
  moss: tableroBlockMossUrl,
  coral: tableroBlockCoralUrl,
  obsidian: tableroBlockVolcanicUrl,
  sandstone: tableroBlockStoneUrl,
};

const bakedDestructibleVariants: Partial<Record<WallThemeId, HTMLCanvasElement[]>> = {};

function recolorCrateCanvas(
  base96: HTMLCanvasElement,
  theme: WallThemeId
): HTMLCanvasElement {
  if (theme !== 'obsidian' && theme !== 'sandstone') return base96;
  const out = document.createElement('canvas');
  out.width = base96.width;
  out.height = base96.height;
  const ctx = out.getContext('2d', { willReadFrequently: true });
  if (!ctx) return base96;
  ctx.drawImage(base96, 0, 0);
  const imgData = ctx.getImageData(0, 0, out.width, out.height);
  const d = imgData.data;

  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] === 0) continue;
    const r = d[i];
    const g = d[i + 1];
    const b = d[i + 2];
    if (theme === 'obsidian') {
      // Shift volcanic orange/amber embers into luminous purple/violet arcane fissures + dark basalt
      const isEmber = r > g + 22 && r > b + 28;
      if (isEmber) {
        d[i] = Math.min(255, Math.round(r * 0.78 + 42));
        d[i + 1] = Math.round(g * 0.52);
        d[i + 2] = Math.min(255, Math.round(r * 0.96 + 48));
      } else {
        d[i] = Math.round(r * 0.76 + 10);
        d[i + 1] = Math.round(g * 0.64 + 4);
        d[i + 2] = Math.min(255, Math.round(b * 0.95 + 26));
      }
    } else {
      // Warm golden sandstone desert tint preserving crisp stone contrast
      const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      d[i] = Math.min(255, Math.round(r * 0.58 + 118 * (0.42 + lum * 0.72)));
      d[i + 1] = Math.min(255, Math.round(g * 0.56 + 88 * (0.4 + lum * 0.68)));
      d[i + 2] = Math.max(0, Math.round(b * 0.48 + 38 * (0.35 + lum * 0.52)));
    }
  }
  ctx.putImageData(imgData, 0, 0);
  return out;
}

function buildDestructibleSubVariants(
  base96: HTMLCanvasElement,
  theme: WallThemeId
): HTMLCanvasElement[] {
  const sourceBase = recolorCrateCanvas(base96, theme);
  // Variant 0: Crisp primary hero crate (with subtle warm basalt rim lift on volcanic/obsidian/sandstone)
  const v0 = document.createElement('canvas');
  v0.width = TEX_RES;
  v0.height = TEX_RES;
  const c0 = v0.getContext('2d');
  if (c0) {
    c0.drawImage(sourceBase, 0, 0);
    if (theme === 'volcanic' || theme === 'obsidian' || theme === 'sandstone') {
      c0.save();
      c0.globalCompositeOperation = 'source-atop';
      const rim = c0.createLinearGradient(0, 0, 0, TEX_RES);
      rim.addColorStop(
        0,
        theme === 'obsidian'
          ? 'rgba(192, 132, 252, 0.24)'
          : theme === 'sandstone'
            ? 'rgba(253, 224, 71, 0.22)'
            : 'rgba(251, 146, 60, 0.24)'
      );
      rim.addColorStop(
        0.55,
        theme === 'obsidian'
          ? 'rgba(126, 34, 206, 0.10)'
          : theme === 'sandstone'
            ? 'rgba(217, 119, 6, 0.08)'
            : 'rgba(234, 88, 12, 0.08)'
      );
      rim.addColorStop(1, 'rgba(0, 0, 0, 0)');
      c0.fillStyle = rim;
      c0.fillRect(0, 0, TEX_RES, TEX_RES);
      c0.restore();
    }
  }

  // Variant 1: Weathered / battle-worn crate with subtle diagonal brace & crack accent
  const v1 = document.createElement('canvas');
  v1.width = TEX_RES;
  v1.height = TEX_RES;
  const c1 = v1.getContext('2d');
  if (c1) {
    c1.drawImage(v0, 0, 0);
    c1.save();
    c1.globalCompositeOperation = 'source-atop';
    c1.fillStyle =
      theme === 'ice'
        ? 'rgba(186, 230, 253, 0.16)'
        : theme === 'volcanic'
          ? 'rgba(251, 146, 60, 0.14)'
          : theme === 'moss'
            ? 'rgba(74, 222, 128, 0.14)'
            : theme === 'coral'
              ? 'rgba(45, 212, 191, 0.14)'
              : 'rgba(180, 83, 9, 0.14)';
    c1.fillRect(0, 0, TEX_RES, TEX_RES);
    c1.restore();
    // Subtle dark hairline crack on top face for tactical texture variety
    c1.strokeStyle = 'rgba(11, 16, 32, 0.55)';
    c1.lineWidth = 2;
    c1.lineCap = 'round';
    c1.beginPath();
    c1.moveTo(32, 26);
    c1.lineTo(42, 34);
    c1.lineTo(38, 44);
    c1.stroke();
  }

  // Variant 2: Reinforced iron/rune-banded crate (slightly warmer/cooler rim highlight)
  const v2 = document.createElement('canvas');
  v2.width = TEX_RES;
  v2.height = TEX_RES;
  const c2 = v2.getContext('2d');
  if (c2) {
    c2.drawImage(v0, 0, 0);
    c2.save();
    c2.globalCompositeOperation = 'source-atop';
    c2.fillStyle = 'rgba(15, 23, 42, 0.12)';
    c2.fillRect(0, TEX_RES * 0.55, TEX_RES, TEX_RES * 0.45);
    c2.restore();
    // Small glowing core/rivet pip on top center
    const pipColor =
      theme === 'ice'
        ? '#e0f2fe'
        : theme === 'volcanic'
          ? '#fde047'
          : theme === 'moss'
            ? '#86efac'
            : theme === 'coral'
              ? '#99f6e4'
              : '#fde68a';
    c2.fillStyle = OUTLINE;
    c2.beginPath();
    c2.arc(48, 30, 5, 0, Math.PI * 2);
    c2.fill();
    c2.fillStyle = pipColor;
    c2.beginPath();
    c2.arc(48, 30, 3, 0, Math.PI * 2);
    c2.fill();
  }

  return [v0, v1, v2];
}

if (typeof Image !== 'undefined') {
  for (const theme of Object.keys(DESTRUCTIBLE_HERO_URLS) as WallThemeId[]) {
    const img = new Image();
    const process = () => {
      try {
        const trimmed = keyMagentaAndTrim(img, true);
        if (!trimmed) return;
        const pad = theme === 'ice' || theme === 'volcanic' || theme === 'coral' ? 2 : 4;
        const baked = bakeScaledSquareSprite(trimmed, TEX_RES, pad);
        bakedDestructibleVariants[theme] = buildDestructibleSubVariants(baked, theme);
        bumpBoardSpriteVersion();
      } catch {
        // Ignore cross-origin or canvas errors
      }
    };
    img.onload = process;
    img.src = DESTRUCTIBLE_HERO_URLS[theme];
    if (img.complete && img.naturalWidth > 0) {
      process();
    }
  }
}

// ---------------------------------------------------------------------------
// 3. Modern Animated Arcane Jump Pad / Geyser (3-Frame Sheet)
// ---------------------------------------------------------------------------

interface JumpPadFrame {
  canvas: HTMLCanvasElement;
  baseFootRatio: number;
}

let jumpPadFrames: JumpPadFrame[] | null = null;

function processJumpPadStrip(img: HTMLImageElement): void {
  try {
    const keyed = keyMagentaAndTrim(img, false);
    if (!keyed) return;
    const W = keyed.width;
    const H = keyed.height;
    const ctx = keyed.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;

    const imgData = ctx.getImageData(0, 0, W, H);
    const d = imgData.data;

    // Detect 3 horizontal contiguous column spans
    const colActive = new Uint8Array(W);
    for (let x = 0; x < W; x++) {
      for (let y = 0; y < H; y++) {
        if (d[((y * W + x) << 2) + 3] > 24) {
          colActive[x] = 1;
          break;
        }
      }
    }

    const spans: Array<{ x0: number; x1: number }> = [];
    let inSpan = false;
    let spanStart = 0;
    for (let x = 0; x < W; x++) {
      if (colActive[x] && !inSpan) {
        inSpan = true;
        spanStart = x;
      } else if (!colActive[x] && inSpan) {
        if (x - spanStart > W * 0.08) {
          spans.push({ x0: spanStart, x1: x - 1 });
        }
        inSpan = false;
      }
    }
    if (inSpan && W - spanStart > W * 0.08) {
      spans.push({ x0: spanStart, x1: W - 1 });
    }

    // Fallback to uniform thirds if spans merged
    const frameBoxes =
      spans.length === 3
        ? spans
        : [
            { x0: 0, x1: Math.floor(W / 3) - 1 },
            { x0: Math.floor(W / 3), x1: Math.floor((W * 2) / 3) - 1 },
            { x0: Math.floor((W * 2) / 3), x1: W - 1 },
          ];

    // Find common stone plinth bottom Y across all 3 frames so they align identically on the floor
    let commonMaxY = 0;
    const boxMetrics = frameBoxes.map((b) => {
      let minX = b.x1;
      let maxX = b.x0;
      let minY = H;
      let maxY = 0;
      for (let y = 0; y < H; y++) {
        for (let x = b.x0; x <= b.x1; x++) {
          if (d[((y * W + x) << 2) + 3] > 24) {
            if (x < minX) minX = x;
            if (x > maxX) maxX = x;
            if (y < minY) minY = y;
            if (y > maxY) maxY = y;
          }
        }
      }
      if (maxY > commonMaxY) commonMaxY = maxY;
      return { minX, maxX, minY, maxY };
    });

    const frames: JumpPadFrame[] = [];
    // Compute common plinth width from frame 0 so launching plume doesn't shrink the base
    const baseW = Math.max(24, boxMetrics[0].maxX - boxMetrics[0].minX + 1);
    const padPx = 4;

    for (let i = 0; i < 3; i++) {
      const m = boxMetrics[i];
      const cw = Math.max(baseW, m.maxX - m.minX + 1) + padPx * 2;
      const topY = Math.max(0, m.minY - padPx);
      const botY = Math.min(H - 1, commonMaxY + padPx);
      const ch = Math.max(24, botY - topY + 1);

      const fc = document.createElement('canvas');
      fc.width = cw;
      fc.height = ch;
      const fctx = fc.getContext('2d');
      if (fctx) {
        const srcW = m.maxX - m.minX + 1;
        const srcH = m.maxY - m.minY + 1;
        const dstX = Math.round((cw - srcW) / 2);
        const dstY = m.minY - topY;
        fctx.drawImage(keyed, m.minX, m.minY, srcW, srcH, dstX, dstY, srcW, srcH);
      }
      frames.push({
        canvas: fc,
        baseFootRatio: (commonMaxY - topY) / ch,
      });
    }

    jumpPadFrames = frames;
    bumpBoardSpriteVersion();
  } catch {
    // Ignore errors
  }
}

if (typeof Image !== 'undefined') {
  const jpImg = new Image();
  jpImg.onload = () => processJumpPadStrip(jpImg);
  jpImg.src = tableroJumpPadStripUrl;
  if (jpImg.complete && jpImg.naturalWidth > 0) {
    processJumpPadStrip(jpImg);
  }
}

// ---------------------------------------------------------------------------
// 4. Biome Architectural Palettes & Procedural 2x Pixel-Art Tile Synthesis
// ---------------------------------------------------------------------------

export interface BiomeBoardTheme {
  // Floor
  floorLightA: string;
  floorLightB: string;
  floorDarkA: string;
  floorDarkB: string;
  floorSeam: string;
  floorHighlight: string;
  floorAccentA: string;
  floorAccentB: string;
  // Outer Void Apron
  voidBase: string;
  voidTile: string;
  voidLine: string;
  // 2.5D Indestructible Wall
  wallTopA: string;
  wallTopB: string;
  wallTopBevel: string;
  wallTopMortar: string;
  wallFrontA: string;
  wallFrontB: string;
  wallFrontMortar: string;
  wallLipHighlight: string;
  wallAccent: string;
  wallBeaconGlow: string;
  wallBeaconCore: string;
  // Scorched Dirt / Blast Crater
  scorchOuter: string;
  scorchInner: string;
  scorchSpeck: string;
  // Debris particles
  debrisColors: readonly [string, string, string];
}

export const BIOME_BOARD_THEMES: Record<WallThemeId, BiomeBoardTheme> = {
  stone: {
    floorLightA: '#3b8744',
    floorLightB: '#357b3e',
    floorDarkA: '#31733a',
    floorDarkB: '#2c6835',
    floorSeam: '#24572c',
    floorHighlight: '#67b868',
    floorAccentA: '#82958b', // tiny slate pebbles
    floorAccentB: '#fde047', // rare micro clover-flower dot
    voidBase: '#13261b',
    voidTile: '#162b1f',
    voidLine: '#0d1b13',
    wallTopA: '#8b9cb5',
    wallTopB: '#7486a1',
    wallTopBevel: '#cbd5e1',
    wallTopMortar: '#475569',
    wallFrontA: '#4e5f78',
    wallFrontB: '#3b4a61',
    wallFrontMortar: '#263244',
    wallLipHighlight: '#94a3b8',
    wallAccent: '#fbbf24',
    wallBeaconGlow: 'rgba(251, 191, 36, 0.42)',
    wallBeaconCore: '#fde68a',
    scorchOuter: 'rgba(42, 34, 26, 0.72)',
    scorchInner: 'rgba(22, 18, 16, 0.85)',
    scorchSpeck: '#78573b',
    debrisColors: ['#d97706', '#f59e0b', '#92400e'],
  },
  ice: {
    floorLightA: '#9fd0ee',
    floorLightB: '#93c5e6',
    floorDarkA: '#84b7db',
    floorDarkB: '#79add2',
    floorSeam: '#5a8eb8',
    floorHighlight: '#e0f2fe',
    floorAccentA: '#ffffff',
    floorAccentB: '#38bdf8',
    voidBase: '#0b1c2e',
    voidTile: '#0e2338',
    voidLine: '#071422',
    wallTopA: '#60b6eb',
    wallTopB: '#489cd4',
    wallTopBevel: '#e0f2fe',
    wallTopMortar: '#256fa3',
    wallFrontA: '#296599',
    wallFrontB: '#1c4b75',
    wallFrontMortar: '#123354',
    wallLipHighlight: '#bae6fd',
    wallAccent: '#7dd3fc',
    wallBeaconGlow: 'rgba(56, 189, 248, 0.48)',
    wallBeaconCore: '#e0f2fe',
    scorchOuter: 'rgba(23, 55, 84, 0.65)',
    scorchInner: 'rgba(12, 34, 58, 0.78)',
    scorchSpeck: '#7dd3fc',
    debrisColors: ['#38bdf8', '#bae6fd', '#0284c7'],
  },
  volcanic: {
    floorLightA: '#3b2c31',
    floorLightB: '#35262b',
    floorDarkA: '#2e2126',
    floorDarkB: '#281d21',
    floorSeam: '#1b1216',
    floorHighlight: '#634b52',
    floorAccentA: '#785a58',
    floorAccentB: '#ea580c',
    voidBase: '#170b0d',
    voidTile: '#1d0e11',
    voidLine: '#0f0608',
    wallTopA: '#5f4e56',
    wallTopB: '#4b3b43',
    wallTopBevel: '#9b838a',
    wallTopMortar: '#281e24',
    wallFrontA: '#33252c',
    wallFrontB: '#24191f',
    wallFrontMortar: '#150d12',
    wallLipHighlight: '#fb923c',
    wallAccent: '#f97316',
    wallBeaconGlow: 'rgba(249, 115, 22, 0.5)',
    wallBeaconCore: '#fed7aa',
    scorchOuter: 'rgba(20, 12, 12, 0.76)',
    scorchInner: 'rgba(10, 6, 8, 0.90)',
    scorchSpeck: '#c2410c',
    debrisColors: ['#f97316', '#fb923c', '#57534e'],
  },
  moss: {
    floorLightA: '#4d6f4b',
    floorLightB: '#456644',
    floorDarkA: '#3e5c3e',
    floorDarkB: '#375438',
    floorSeam: '#263d28',
    floorHighlight: '#7ba86a',
    floorAccentA: '#22c55e',
    floorAccentB: '#eab308',
    voidBase: '#0d1f14',
    voidTile: '#102518',
    voidLine: '#08140d',
    wallTopA: '#7c8a71',
    wallTopB: '#66745b',
    wallTopBevel: '#b8c4a6',
    wallTopMortar: '#3d4736',
    wallFrontA: '#45513c',
    wallFrontB: '#333d2c',
    wallFrontMortar: '#21291c',
    wallLipHighlight: '#4ade80',
    wallAccent: '#22c55e',
    wallBeaconGlow: 'rgba(74, 222, 128, 0.44)',
    wallBeaconCore: '#bbf7d0',
    scorchOuter: 'rgba(34, 28, 22, 0.72)',
    scorchInner: 'rgba(18, 15, 12, 0.85)',
    scorchSpeck: '#4ade80',
    debrisColors: ['#4ade80', '#d97706', '#65a30d'],
  },
  coral: {
    floorLightA: '#cab47b',
    floorLightB: '#bfa970',
    floorDarkA: '#b59f67',
    floorDarkB: '#aa945e',
    floorSeam: '#877246',
    floorHighlight: '#ede0b4',
    floorAccentA: '#2dd4bf',
    floorAccentB: '#fda4af',
    voidBase: '#0b222c',
    voidTile: '#0e2935',
    voidLine: '#07171f',
    wallTopA: '#e0cb99',
    wallTopB: '#cbb47e',
    wallTopBevel: '#fef3c7',
    wallTopMortar: '#85714c',
    wallFrontA: '#8e7c56',
    wallFrontB: '#6e5f40',
    wallFrontMortar: '#4b402a',
    wallLipHighlight: '#5eead4',
    wallAccent: '#2dd4bf',
    wallBeaconGlow: 'rgba(45, 212, 191, 0.46)',
    wallBeaconCore: '#ccfbf1',
    scorchOuter: 'rgba(45, 38, 28, 0.68)',
    scorchInner: 'rgba(24, 20, 16, 0.82)',
    scorchSpeck: '#5eead4',
    debrisColors: ['#2dd4bf', '#fb7185', '#eab308'],
  },
  obsidian: {
    floorLightA: '#2b1e3b',
    floorLightB: '#251a33',
    floorDarkA: '#1f162c',
    floorDarkB: '#1a1226',
    floorSeam: '#120b1b',
    floorHighlight: '#5b3b82',
    floorAccentA: '#a855f7',
    floorAccentB: '#e879f9',
    voidBase: '#120a1f',
    voidTile: '#180e29',
    voidLine: '#0b0614',
    wallTopA: '#4c3266',
    wallTopB: '#3b2452',
    wallTopBevel: '#c084fc',
    wallTopMortar: '#231433',
    wallFrontA: '#2b193d',
    wallFrontB: '#1e102c',
    wallFrontMortar: '#12091c',
    wallLipHighlight: '#d8b4fe',
    wallAccent: '#c084fc',
    wallBeaconGlow: 'rgba(192, 132, 252, 0.5)',
    wallBeaconCore: '#f3e8ff',
    scorchOuter: 'rgba(20, 10, 32, 0.78)',
    scorchInner: 'rgba(10, 4, 18, 0.92)',
    scorchSpeck: '#a855f7',
    debrisColors: ['#c084fc', '#7e22ce', '#e879f9'],
  },
  sandstone: {
    floorLightA: '#d4a65a',
    floorLightB: '#c89b50',
    floorDarkA: '#ba8e44',
    floorDarkB: '#ad823c',
    floorSeam: '#7c5c26',
    floorHighlight: '#f5d999',
    floorAccentA: '#fde047',
    floorAccentB: '#b45309',
    voidBase: '#21180b',
    voidTile: '#2a1f0f',
    voidLine: '#140e06',
    wallTopA: '#e0b86b',
    wallTopB: '#cca354',
    wallTopBevel: '#fef08a',
    wallTopMortar: '#85652c',
    wallFrontA: '#997434',
    wallFrontB: '#7a5a24',
    wallFrontMortar: '#4d3815',
    wallLipHighlight: '#fde047',
    wallAccent: '#facc15',
    wallBeaconGlow: 'rgba(250, 204, 21, 0.46)',
    wallBeaconCore: '#fef9c3',
    scorchOuter: 'rgba(54, 34, 16, 0.72)',
    scorchInner: 'rgba(28, 18, 8, 0.86)',
    scorchSpeck: '#f59e0b',
    debrisColors: ['#facc15', '#d97706', '#92400e'],
  },
};

// Floor tile cache: [theme][parity 0|1][variant 0..3]
const floorCache: Partial<Record<WallThemeId, HTMLCanvasElement[][]>> = {};
const voidApronCache: Partial<Record<WallThemeId, HTMLCanvasElement>> = {};
const scorchCache: Partial<Record<WallThemeId, HTMLCanvasElement[]>> = {};

function buildFloorVariantCanvas(
  theme: WallThemeId,
  parity: 0 | 1,
  variant: number
): HTMLCanvasElement {
  const pal = BIOME_BOARD_THEMES[theme];
  const c = document.createElement('canvas');
  c.width = TEX_RES;
  c.height = TEX_RES;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const baseA = parity === 0 ? pal.floorLightA : pal.floorDarkA;
  const baseB = parity === 0 ? pal.floorLightB : pal.floorDarkB;

  // Base fill
  ctx.fillStyle = baseA;
  ctx.fillRect(0, 0, TEX_RES, TEX_RES);

  // Subtle 2x2 sub-stone / turf patch variation for tactile surface without high-frequency noise
  ctx.fillStyle = baseB;
  if (theme === 'ice' || theme === 'volcanic' || theme === 'moss') {
    // Crisp architectural flagstones
    ctx.fillRect(4, 4, 42, 42);
    ctx.fillRect(50, 50, 42, 42);
    ctx.fillStyle = pal.floorSeam;
    ctx.fillRect(0, 46, TEX_RES, 2);
    ctx.fillRect(46, 0, 2, TEX_RES);
    ctx.fillRect(0, TEX_RES - 2, TEX_RES, 2);
    ctx.fillRect(TEX_RES - 2, 0, 2, TEX_RES);
    ctx.fillStyle = pal.floorHighlight;
    ctx.globalAlpha = 0.28;
    ctx.fillRect(4, 4, 40, 2);
    ctx.fillRect(4, 4, 2, 40);
    ctx.fillRect(50, 50, 40, 2);
    ctx.fillRect(50, 50, 2, 40);
    ctx.fillRect(50, 2, 42, 2);
    ctx.fillRect(2, 50, 42, 2);
    ctx.globalAlpha = 1;
  } else if (theme === 'coral') {
    // Reef sand ripples + occasional inlaid tidal stone
    ctx.fillRect(0, 24, TEX_RES, 18);
    ctx.fillRect(0, 68, TEX_RES, 16);
    ctx.fillStyle = pal.floorHighlight;
    ctx.globalAlpha = 0.22;
    ctx.fillRect(8, 22, 34, 3);
    ctx.fillRect(52, 66, 36, 3);
    ctx.globalAlpha = 1;
    if (variant === 1 || variant === 3) {
      ctx.fillStyle = 'rgba(45, 212, 191, 0.18)';
      drawRoundedRectPath(ctx, 18, 18, 60, 60, 10);
      ctx.fill();
      ctx.strokeStyle = 'rgba(13, 148, 136, 0.28)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  } else {
    // Stone biome: Lush manicured courtyard turf with crisp pixel grass blades & subtle stone inlay
    ctx.fillRect(0, 0, 48, 48);
    ctx.fillRect(48, 48, 48, 48);
    // Subtle checkerboard edge framing so bomb distances read instantly
    ctx.fillStyle = pal.floorSeam;
    ctx.globalAlpha = 0.34;
    ctx.fillRect(0, TEX_RES - 2, TEX_RES, 2);
    ctx.fillRect(TEX_RES - 2, 0, 2, TEX_RES);
    ctx.globalAlpha = 1;

    // Clean pixel-art grass blade clusters (low contrast so sprites pop)
    ctx.fillStyle = pal.floorHighlight;
    ctx.globalAlpha = 0.36;
    const tuftPositions = [
      [14, 18],
      [64, 22],
      [26, 68],
      [72, 74],
    ];
    for (let i = 0; i < tuftPositions.length; i++) {
      if (((variant + i) & 1) === 0) {
        const [tx, ty] = tuftPositions[i];
        ctx.fillRect(tx, ty, 3, 6);
        ctx.fillRect(tx + 4, ty - 2, 3, 8);
        ctx.fillRect(tx + 8, ty + 1, 3, 5);
      }
    }
    ctx.globalAlpha = 1;
  }

  // Sparse, low-contrast deterministic micro-decorations per variant
  const h = tileHash(variant, parity, theme.charCodeAt(0));
  if (variant === 0) {
    // Tiny paired pebbles / crystal specks
    ctx.fillStyle = pal.floorAccentA;
    ctx.globalAlpha = 0.45;
    ctx.fillRect(20 + (h % 14), 28, 4, 3);
    ctx.fillRect(62, 60 + (h % 10), 3, 3);
    ctx.globalAlpha = 1;
  } else if (variant === 2) {
    // Biome signature micro-accent (clover dot / frost glint / warm ember crack / moss tuft / shell)
    if (theme === 'volcanic') {
      ctx.strokeStyle = pal.floorAccentB;
      ctx.globalAlpha = 0.38;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(24, 30);
      ctx.lineTo(36, 38);
      ctx.lineTo(44, 34);
      ctx.stroke();
      ctx.globalAlpha = 1;
    } else if (theme === 'moss') {
      ctx.fillStyle = pal.floorAccentA;
      ctx.globalAlpha = 0.42;
      ctx.fillRect(16, 16, 10, 6);
      ctx.fillRect(20, 12, 6, 4);
      ctx.fillRect(66, 68, 10, 6);
      ctx.globalAlpha = 1;
    } else if (theme === 'ice') {
      ctx.fillStyle = pal.floorAccentA;
      ctx.globalAlpha = 0.65;
      ctx.fillRect(22, 22, 6, 2);
      ctx.fillRect(24, 20, 2, 6);
      ctx.fillRect(68, 66, 4, 2);
      ctx.globalAlpha = 1;
    } else if (theme === 'coral') {
      ctx.fillStyle = pal.floorAccentB;
      ctx.globalAlpha = 0.65;
      ctx.fillRect(64, 26, 5, 4);
      ctx.fillStyle = '#fff1f2';
      ctx.fillRect(65, 27, 2, 2);
      ctx.globalAlpha = 1;
    } else {
      ctx.fillStyle = pal.floorAccentB;
      ctx.globalAlpha = 0.62;
      ctx.fillRect(66, 24, 3, 3);
      ctx.fillRect(24, 70, 3, 3);
      ctx.globalAlpha = 1;
    }
  } else if (variant === 3 && theme === 'moss') {
    ctx.fillStyle = pal.floorAccentB;
    ctx.globalAlpha = 0.45;
    ctx.fillRect(54, 24, 4, 3);
    ctx.fillRect(28, 64, 3, 4);
    ctx.globalAlpha = 1;
  }

  return c;
}

function getFloorVariants(theme: WallThemeId, parity: 0 | 1): HTMLCanvasElement[] {
  let themeSet = floorCache[theme];
  if (!themeSet) {
    themeSet = [
      [0, 1, 2, 3].map((v) => buildFloorVariantCanvas(theme, 0, v)),
      [0, 1, 2, 3].map((v) => buildFloorVariantCanvas(theme, 1, v)),
    ];
    floorCache[theme] = themeSet;
  }
  return themeSet[parity];
}

function getVoidApronCanvas(theme: WallThemeId): HTMLCanvasElement {
  const existing = voidApronCache[theme];
  if (existing) return existing;
  const pal = BIOME_BOARD_THEMES[theme];
  const c = document.createElement('canvas');
  c.width = TEX_RES;
  c.height = TEX_RES;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = pal.voidBase;
    ctx.fillRect(0, 0, TEX_RES, TEX_RES);
    ctx.fillStyle = pal.voidTile;
    ctx.fillRect(4, 4, 42, 42);
    ctx.fillRect(50, 50, 42, 42);
    ctx.fillStyle = pal.voidLine;
    ctx.fillRect(0, 46, TEX_RES, 2);
    ctx.fillRect(46, 0, 2, TEX_RES);
    ctx.fillRect(0, TEX_RES - 2, TEX_RES, 2);
    ctx.fillRect(TEX_RES - 2, 0, 2, TEX_RES);
  }
  voidApronCache[theme] = c;
  return c;
}

function getScorchVariants(theme: WallThemeId): HTMLCanvasElement[] {
  const existing = scorchCache[theme];
  if (existing) return existing;
  const pal = BIOME_BOARD_THEMES[theme];
  const variants: HTMLCanvasElement[] = [];

  for (let v = 0; v < 2; v++) {
    const c = document.createElement('canvas');
    c.width = TEX_RES;
    c.height = TEX_RES;
    const ctx = c.getContext('2d');
    if (ctx) {
      const cx = TEX_RES / 2;
      const cy = TEX_RES / 2;
      // Soft ragged outer soot halo
      ctx.fillStyle = pal.scorchOuter;
      ctx.beginPath();
      ctx.ellipse(cx, cy + 2, 34, 28, v === 0 ? 0.12 : -0.14, 0, Math.PI * 2);
      ctx.fill();

      // Inner blast crater ring
      ctx.fillStyle = pal.scorchInner;
      ctx.beginPath();
      ctx.ellipse(cx, cy + 2, 20, 16, v === 0 ? -0.1 : 0.1, 0, Math.PI * 2);
      ctx.fill();

      // Radial pixel crack lines & debris specks
      ctx.strokeStyle = pal.scorchInner;
      ctx.lineWidth = 3;
      ctx.lineCap = 'round';
      const rays = v === 0 ? [0.4, 2.1, 3.8, 5.2] : [0.9, 2.6, 4.3, 5.8];
      for (const ang of rays) {
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(ang) * 14, cy + Math.sin(ang) * 11);
        ctx.lineTo(cx + Math.cos(ang) * 32, cy + Math.sin(ang) * 26);
        ctx.stroke();
      }

      ctx.fillStyle = pal.scorchSpeck;
      ctx.globalAlpha = 0.68;
      ctx.fillRect(24, 34, 4, 3);
      ctx.fillRect(66, 30, 4, 4);
      ctx.fillRect(58, 66, 5, 3);
      ctx.fillRect(30, 62, 3, 4);
      ctx.globalAlpha = 1;
    }
    variants.push(c);
  }
  scorchCache[theme] = variants;
  return variants;
}

export function drawModernFloorTile2D(
  ctx: CanvasRenderingContext2D,
  gx: number,
  gy: number,
  px: number,
  py: number,
  wallTheme: WallThemeId = 'stone',
  gridW = 15,
  gridH = 15
): void {
  const isOutsideArena = gx < 0 || gy < 0 || gx >= gridW || gy >= gridH;
  if (isOutsideArena) {
    const apron = getVoidApronCanvas(wallTheme);
    ctx.drawImage(apron, 0, 0, TEX_RES, TEX_RES, Math.round(px), Math.round(py), TILE_SIZE, TILE_SIZE);
    return;
  }

  const parity = (((gx + gy) & 1) as 0 | 1);
  const variants = getFloorVariants(wallTheme, parity);
  const h = tileHash(gx, gy, 17);
  // 55% base variant 0, 45% subtle varied tiles so floor looks rich but clean
  const vIdx = (h % 10) < 5 ? 0 : 1 + (h % (variants.length - 1));
  const tileCanvas = variants[vIdx];

  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(tileCanvas, 0, 0, TEX_RES, TEX_RES, Math.round(px), Math.round(py), TILE_SIZE, TILE_SIZE);
  ctx.restore();
}

export function drawArenaSurfaceTile2D(
  ctx: CanvasRenderingContext2D,
  gx: number,
  gy: number,
  px: number,
  py: number,
  surface: ArenaSurfaceId
): void {
  const h = tileHash(gx, gy, 773);
  ctx.save();

  if (surface === 'grass') {
    ctx.fillStyle = 'rgba(58, 100, 54, 0.38)';
    ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
    ctx.fillStyle = 'rgba(145, 170, 100, 0.34)';
    for (let i = 0; i < 5; i++) {
      const sx = px + 5 + ((h >>> (i * 3)) % 37);
      const sy = py + 6 + ((h >>> (i * 4 + 2)) % 34);
      ctx.fillRect(sx, sy, 2 + (i % 2), 2);
    }
    ctx.fillStyle = 'rgba(30, 63, 38, 0.22)';
    ctx.fillRect(px + (h % 31) + 7, py + ((h >>> 9) % 29) + 8, 3, 2);
  } else if (surface === 'slate') {
    ctx.fillStyle = 'rgba(36, 61, 82, 0.43)';
    ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
    ctx.strokeStyle = 'rgba(13, 27, 39, 0.42)';
    ctx.lineWidth = 1.5;
    const seamX = px + 18 + (h % 9);
    const seamY = py + 17 + ((h >>> 5) % 10);
    ctx.beginPath();
    ctx.moveTo(seamX, py + 3);
    ctx.lineTo(seamX, py + TILE_SIZE - 3);
    ctx.moveTo(px + 3, seamY);
    ctx.lineTo(px + TILE_SIZE - 3, seamY);
    ctx.stroke();
    ctx.fillStyle = 'rgba(153, 174, 181, 0.2)';
    ctx.fillRect(px + 5, py + 5, 8, 2);
  } else if (surface === 'cobble') {
    ctx.fillStyle = 'rgba(151, 125, 87, 0.36)';
    ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
    ctx.strokeStyle = 'rgba(67, 55, 42, 0.34)';
    ctx.lineWidth = 1.4;
    const offset = h % 12;
    ctx.beginPath();
    ctx.moveTo(px + 4, py + 19 + offset);
    ctx.lineTo(px + TILE_SIZE - 4, py + 19 + offset);
    ctx.moveTo(px + 23 + (h % 7), py + 4);
    ctx.lineTo(px + 23 + (h % 7), py + TILE_SIZE - 4);
    ctx.stroke();
    ctx.fillStyle = 'rgba(224, 201, 157, 0.22)';
    ctx.fillRect(px + 7, py + 7, 10, 2);
  } else {
    ctx.fillStyle = 'rgba(208, 188, 145, 0.42)';
    ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
    ctx.strokeStyle = 'rgba(89, 76, 57, 0.3)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(px + 3, py + 25 + (h % 7));
    ctx.lineTo(px + TILE_SIZE - 3, py + 25 + (h % 7));
    ctx.moveTo(px + 26 + (h % 6), py + 3);
    ctx.lineTo(px + 26 + (h % 6), py + TILE_SIZE - 3);
    ctx.stroke();
    ctx.fillStyle = 'rgba(246, 231, 193, 0.2)';
    ctx.fillRect(px + 5, py + 5, 13, 2);
  }

  ctx.restore();
}

export function drawCastleCourtyardDecorations2D(
  ctx: CanvasRenderingContext2D,
  layout: CastleCourtyardLayout
): void {
  const keep = layout.keepBounds;
  const x = keep.x * TILE_SIZE;
  const y = keep.y * TILE_SIZE;
  const w = keep.width * TILE_SIZE;
  const h = keep.height * TILE_SIZE;

  ctx.save();
  ctx.fillStyle = 'rgba(12, 18, 24, 0.42)';
  ctx.fillRect(x + 5, y + h - 3, w - 10, 12);
  ctx.fillRect(x + w - 3, y + 7, 10, h - 12);
  ctx.strokeStyle = 'rgba(226, 211, 174, 0.66)';
  ctx.lineWidth = 3;
  ctx.strokeRect(x + 3, y + 3, w - 6, h - 6);

  for (const stair of layout.staircases) {
    const sx = stair.gx * TILE_SIZE;
    const sy = stair.gy * TILE_SIZE;
    const sw = stair.width * TILE_SIZE;
    const sh = stair.length * TILE_SIZE;

    ctx.fillStyle = 'rgba(31, 35, 36, 0.45)';
    ctx.fillRect(sx + 2, sy + 4, sw - 4, sh - 5);
    ctx.strokeStyle = '#b7a783';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let i = 1; i <= 6; i++) {
      if (stair.orientation === 'vertical') {
        const lineY = sy + (sh * i) / 7;
        ctx.moveTo(sx + 3, lineY);
        ctx.lineTo(sx + sw - 3, lineY);
      } else {
        const lineX = sx + (sw * i) / 7;
        ctx.moveTo(lineX, sy + 3);
        ctx.lineTo(lineX, sy + sh - 3);
      }
    }
    ctx.stroke();
    ctx.strokeStyle = 'rgba(54, 48, 39, 0.7)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(sx + 2, sy + 3, sw - 4, sh - 6);
  }

  for (const torch of layout.torchPositions) {
    const cx = (torch.x + 0.5) * TILE_SIZE;
    const cy = (torch.y + 0.5) * TILE_SIZE;
    ctx.fillStyle = 'rgba(251, 191, 36, 0.16)';
    ctx.beginPath();
    ctx.arc(cx, cy, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#b77932';
    ctx.fillRect(cx - 2, cy - 5, 4, 10);
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(cx - 2, cy - 9, 4, 4);
  }

  ctx.restore();
}

export function drawModernDirtTile2D(
  ctx: CanvasRenderingContext2D,
  gx: number,
  gy: number,
  px: number,
  py: number,
  wallTheme: WallThemeId = 'stone'
): void {
  const variants = getScorchVariants(wallTheme);
  const idx = tileHash(gx, gy, 91) % variants.length;
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(variants[idx], 0, 0, TEX_RES, TEX_RES, Math.round(px), Math.round(py), TILE_SIZE, TILE_SIZE);
  ctx.restore();
}

/**
 * Draws soft directional drop shadows & ambient occlusion cast by solid walls and
 * destructible blocks onto open floor tiles beneath/beside them.
 */
export function drawFloorContactOcclusion2D(
  ctx: CanvasRenderingContext2D,
  gx: number,
  gy: number,
  px: number,
  py: number,
  tiles: TileType[][]
): void {
  const selfTile = tiles[gy]?.[gx];
  if (selfTile === TileType.WALL || selfTile === TileType.BLOCK) return;

  const north = tiles[gy - 1]?.[gx];
  const west = tiles[gy]?.[gx - 1];
  const east = tiles[gy]?.[gx + 1];

  const wallNorth = north === TileType.WALL;
  const blockNorth = north === TileType.BLOCK;
  if (wallNorth || blockNorth) {
    const depth = wallNorth ? 13 : 8;
    const alpha = wallNorth ? 0.48 : 0.34;
    const grad = ctx.createLinearGradient(px, py, px, py + depth);
    grad.addColorStop(0, `rgba(4, 7, 15, ${alpha})`);
    grad.addColorStop(1, 'rgba(4, 7, 15, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(px, py, TILE_SIZE, depth);
  }

  const wallWest = west === TileType.WALL;
  const blockWest = west === TileType.BLOCK;
  if (wallWest || blockWest) {
    const width = wallWest ? 7 : 4;
    const alpha = wallWest ? 0.26 : 0.16;
    const grad = ctx.createLinearGradient(px, py, px + width, py);
    grad.addColorStop(0, `rgba(4, 7, 15, ${alpha})`);
    grad.addColorStop(1, 'rgba(4, 7, 15, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(px, py, width, TILE_SIZE);
  }

  const wallEast = east === TileType.WALL;
  const blockEast = east === TileType.BLOCK;
  if (wallEast || blockEast) {
    const width = wallEast ? 6 : 4;
    const alpha = wallEast ? 0.22 : 0.14;
    const grad = ctx.createLinearGradient(px + TILE_SIZE, py, px + TILE_SIZE - width, py);
    grad.addColorStop(0, `rgba(4, 7, 15, ${alpha})`);
    grad.addColorStop(1, 'rgba(4, 7, 15, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(px + TILE_SIZE - width, py, width, TILE_SIZE);
  }
}

/**
 * Draws a subtle carved arena emblem in the center of Boss stages so boss fights feel monumental.
 */
export function drawBossArenaCenterMedallion2D(
  ctx: CanvasRenderingContext2D,
  gridW: number,
  gridH: number,
  wallTheme: WallThemeId
): void {
  const cx = (gridW / 2) * TILE_SIZE;
  const cy = (gridH / 2) * TILE_SIZE;
  const pal = BIOME_BOARD_THEMES[wallTheme];

  ctx.save();
  ctx.globalAlpha = 0.26;
  ctx.strokeStyle = pal.wallTopBevel;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, TILE_SIZE * 1.45, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = pal.wallAccent;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx, cy, TILE_SIZE * 1.05, 0, Math.PI * 2);
  ctx.stroke();

  // Four cardinal stone inlay ticks
  for (let i = 0; i < 4; i++) {
    const ang = (Math.PI / 2) * i;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(ang) * TILE_SIZE * 0.85, cy + Math.sin(ang) * TILE_SIZE * 0.85);
    ctx.lineTo(cx + Math.cos(ang) * TILE_SIZE * 1.6, cy + Math.sin(ang) * TILE_SIZE * 1.6);
    ctx.stroke();
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------
// 5. Modern 2.5D Indestructible Walls, Perimeter Battlements & Corner Bastions
// ---------------------------------------------------------------------------

function drawBrickMasonryTexture(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  pal: BiomeBoardTheme,
  seed: number,
  isFrontFace: boolean
): void {
  ctx.fillStyle = isFrontFace ? pal.wallFrontA : pal.wallTopA;
  ctx.fillRect(x, y, w, h);

  // Checker stone block variation
  ctx.fillStyle = isFrontFace ? pal.wallFrontB : pal.wallTopB;
  if (isFrontFace) {
    ctx.fillRect(x, y + Math.floor(h / 2), Math.floor(w / 2), Math.ceil(h / 2));
    ctx.fillRect(x + Math.floor(w / 2), y, Math.ceil(w / 2), Math.floor(h / 2));
  } else {
    if ((seed & 1) === 0) {
      ctx.fillRect(x + 4, y + 4, Math.floor(w * 0.45), Math.floor(h * 0.42));
      ctx.fillRect(x + Math.floor(w * 0.52), y + Math.floor(h * 0.52), Math.floor(w * 0.42), Math.floor(h * 0.4));
    } else {
      ctx.fillRect(x + Math.floor(w * 0.48), y + 4, Math.floor(w * 0.46), Math.floor(h * 0.44));
      ctx.fillRect(x + 4, y + Math.floor(h * 0.5), Math.floor(w * 0.44), Math.floor(h * 0.42));
    }
  }

  // Crisp chiseled mortar courses
  ctx.fillStyle = isFrontFace ? pal.wallFrontMortar : pal.wallTopMortar;
  if (isFrontFace) {
    ctx.fillRect(x, y + Math.floor(h * 0.48), w, 2);
    ctx.fillRect(x + Math.floor(w * 0.48), y, 2, Math.floor(h * 0.48));
    ctx.fillRect(x + Math.floor(w * 0.22), y + Math.floor(h * 0.48), 2, Math.ceil(h * 0.52));
    ctx.fillRect(x + Math.floor(w * 0.78), y + Math.floor(h * 0.48), 2, Math.ceil(h * 0.52));
  } else {
    const midY = y + Math.floor(h * 0.5);
    const midX = x + Math.floor(w * 0.5);
    ctx.fillRect(x + 2, midY, w - 4, 1.5);
    ctx.fillRect(midX, y + 2, 1.5, midY - y - 2);
    ctx.fillRect(x + Math.floor(w * 0.28), midY, 1.5, y + h - midY - 2);
  }
}

function drawBiomeWallOrnament(
  ctx: CanvasRenderingContext2D,
  theme: WallThemeId,
  x: number,
  y: number,
  s: number,
  capH: number,
  hasS: boolean,
  seed: number
): void {
  const pal = BIOME_BOARD_THEMES[theme];
  const pat = seed % 4;
  if (theme === 'ice') {
    // Crisp crystalline frost sheen & irregular icicle tips along exposed south lip
    if (pat !== 3) {
      ctx.fillStyle = pal.wallTopBevel;
      ctx.globalAlpha = 0.48;
      if (pat === 0) {
        ctx.fillRect(x + 8, y + 7, 10, 2);
        ctx.fillRect(x + 8, y + 7, 2, 7);
      } else if (pat === 1) {
        ctx.fillRect(x + s - 18, y + 9, 9, 2);
      } else {
        ctx.fillRect(x + 14, y + Math.max(8, capH - 12), 8, 2);
      }
      ctx.globalAlpha = 1;
    }
    if (!hasS && pat !== 2) {
      ctx.fillStyle = '#bae6fd';
      ctx.fillRect(x + 10 + pat * 3, y + capH, 3, 5);
      ctx.fillRect(x + 28, y + capH, 2, 6);
      if (pat === 0) ctx.fillRect(x + 37, y + capH, 3, 4);
    }
  } else if (theme === 'volcanic') {
    // Sparse organic glowing magma fissures (only on some basalt blocks so beams don't look stamped)
    ctx.fillStyle = pal.wallAccent;
    ctx.globalAlpha = 0.56;
    if (pat === 0) {
      ctx.fillRect(x + 11, y + 11, 8, 2);
      ctx.fillRect(x + 18, y + 12, 5, 2);
    } else if (pat === 1) {
      ctx.fillRect(x + 24, y + 8, 2, 7);
      ctx.fillRect(x + 25, y + 14, 6, 2);
    } else if (pat === 2) {
      ctx.fillStyle = '#ea580c';
      ctx.fillRect(x + 16, y + Math.max(8, capH - 10), 4, 3);
    }
    ctx.globalAlpha = 1;
  } else if (theme === 'moss') {
    // Organic emerald moss tufts & occasional hanging vine on south face
    if (pat !== 3) {
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(x + 8 + pat * 4, y + 3, 12, 4);
      ctx.fillStyle = '#4ade80';
      ctx.fillRect(x + 10 + pat * 4, y + 4, 6, 2);
    }
    if (!hasS && (pat === 0 || pat === 2)) {
      ctx.fillStyle = '#16a34a';
      ctx.fillRect(x + 12 + pat * 5, y + capH - 1, 3, 7);
      ctx.fillRect(x + 33 - pat * 2, y + capH - 1, 2, 8);
    }
  } else if (theme === 'coral') {
    // Teal sea-anemone accent & occasional pearl-pink shell speck
    if (pat === 0 || pat === 2) {
      ctx.fillStyle = pal.wallAccent;
      ctx.fillRect(x + 10 + pat * 4, y + 7, 6, 4);
      ctx.fillStyle = '#5eead4';
      ctx.fillRect(x + 11 + pat * 4, y + 8, 3, 2);
    }
    if (pat === 1 || pat === 3) {
      ctx.fillStyle = '#fda4af';
      ctx.fillRect(x + 30, y + 10, 4, 3);
    }
  }
}

export function drawModernWallTile2D(
  ctx: CanvasRenderingContext2D,
  gx: number,
  gy: number,
  px: number,
  py: number,
  tiles?: TileType[][],
  wallTheme: WallThemeId = 'stone'
): void {
  const s = TILE_SIZE;
  const x0 = Math.round(px);
  const y0 = Math.round(py);
  const seed = tileHash(gx, gy, 71);
  const pal = BIOME_BOARD_THEMES[wallTheme];

  const gridH = tiles?.length ?? 15;
  const gridW = tiles?.[0]?.length ?? 15;
  const isPerimeter = Boolean(tiles && (gx === 0 || gy === 0 || gx === gridW - 1 || gy === gridH - 1));
  const isCornerBastion = Boolean(
    tiles &&
      ((gx === 0 && gy === 0) ||
        (gx === gridW - 1 && gy === 0) ||
        (gx === 0 && gy === gridH - 1) ||
        (gx === gridW - 1 && gy === gridH - 1))
  );

  const hasN = tiles ? tiles[gy - 1]?.[gx] === TileType.WALL : false;
  const hasE = tiles ? tiles[gy]?.[gx + 1] === TileType.WALL : false;
  const hasS = tiles ? tiles[gy + 1]?.[gx] === TileType.WALL : false;
  const hasW = tiles ? tiles[gy]?.[gx - 1] === TileType.WALL : false;
  const hasNE = tiles ? tiles[gy - 1]?.[gx + 1] === TileType.WALL : false;
  const hasSE = tiles ? tiles[gy + 1]?.[gx + 1] === TileType.WALL : false;
  const hasSW = tiles ? tiles[gy + 1]?.[gx - 1] === TileType.WALL : false;
  const hasNW = tiles ? tiles[gy - 1]?.[gx - 1] === TileType.WALL : false;
  const mask = (hasN ? 1 : 0) | (hasE ? 2 : 0) | (hasS ? 4 : 0) | (hasW ? 8 : 0);

  // 2.5D vertical split: top cap + shaded south wall facade when bottom borders open ground
  const frontFaceH = !hasS ? 14 : 0;
  const capH = s - frontFaceH;

  // Ground contact shadow beneath exposed south faces
  if (!hasS) {
    ctx.fillStyle = 'rgba(4, 7, 15, 0.36)';
    ctx.fillRect(x0 + (hasW ? 0 : 2), y0 + s - 1, s - (hasW ? 0 : 2) - (hasE ? 0 : 2), 5);
  }

  const atlas = biomeWallAtlases[wallTheme];
  const hasRealAtlas = Boolean(
    atlas && atlas.connectedVariants.length > 0 && atlas.soloVariants.length > 0
  );

  // 1. Isolated 1x1 Classic Bomberman Pillar (Real spritesheet pillar when decoded, procedural fallback otherwise)
  if (mask === 0) {
    if (hasRealAtlas && atlas) {
      const solo = atlas.soloVariants[seed % atlas.soloVariants.length];
      ctx.save();
      ctx.fillStyle = 'rgba(4, 7, 15, 0.40)';
      ctx.beginPath();
      ctx.ellipse(x0 + s / 2, y0 + s - 2, s * 0.44, 4.8, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(solo, 0, 0, solo.width, solo.height, x0, y0, s, s);
      ctx.restore();
      return;
    }

    // Top cap
    drawBrickMasonryTexture(ctx, x0 + 2, y0 + 2, s - 4, capH - 2, pal, seed, false);
    // Shaded 2.5D front face
    drawBrickMasonryTexture(ctx, x0 + 2, y0 + capH, s - 4, frontFaceH - 2, pal, seed + 1, true);

    // Sculpted raised square medallion on pillar top cap
    ctx.fillStyle = pal.wallTopMortar;
    ctx.fillRect(x0 + 9, y0 + 7, s - 18, capH - 14);
    ctx.fillStyle = pal.wallTopA;
    ctx.fillRect(x0 + 11, y0 + 9, s - 22, capH - 18);
    // Top-left crisp beveled highlight on medallion
    ctx.fillStyle = pal.wallTopBevel;
    ctx.fillRect(x0 + 11, y0 + 9, s - 22, 2);
    ctx.fillRect(x0 + 11, y0 + 9, 2, capH - 18);
    // Corner rivets / biome accent dots
    ctx.fillStyle = pal.wallAccent;
    ctx.globalAlpha = 0.72;
    ctx.fillRect(x0 + 13, y0 + 11, 2, 2);
    ctx.fillRect(x0 + s - 15, y0 + 11, 2, 2);
    ctx.globalAlpha = 1;

    // Beveled lip separating top cap from front face
    ctx.fillStyle = pal.wallLipHighlight;
    ctx.fillRect(x0 + 2, y0 + capH - 2, s - 4, 2);
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(x0 + 2, y0 + capH, s - 4, 1.5);

    // Outer perimeter bevels
    ctx.fillStyle = pal.wallTopBevel;
    ctx.fillRect(x0 + 2, y0 + 2, s - 4, 2);
    ctx.fillRect(x0 + 2, y0 + 2, 2, capH - 4);

    drawBiomeWallOrnament(ctx, wallTheme, x0, y0, s, capH, false, seed);

    // Crisp #0b1020 2px outer outline
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(x0, y0, s, 2);
    ctx.fillRect(x0, y0 + s - 2, s, 2);
    ctx.fillRect(x0, y0, 2, s);
    ctx.fillRect(x0 + s - 2, y0, 2, s);
    return;
  }

  // 2. Connected Wall / Perimeter Battlement / Corner Bastion
  if (hasRealAtlas && atlas) {
    const tex = atlas.connectedVariants[seed % atlas.connectedVariants.length];
    const capSrcH = Math.max(1, Math.round(tex.height * (capH / s)));
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(tex, 0, 0, tex.width, capSrcH, x0, y0, s, capH);

    if (!hasS) {
      const southArr = atlas.southFaceVariants;
      const southTex = southArr && southArr.length > 0 ? southArr[seed % southArr.length] : null;
      if (southTex) {
        ctx.drawImage(southTex, 0, 0, southTex.width, southTex.height, x0, y0 + capH, s, frontFaceH);
        ctx.fillStyle = 'rgba(6, 10, 20, 0.24)';
        ctx.fillRect(x0, y0 + capH, s, frontFaceH);
      } else {
        const southSrcY = Math.max(0, tex.height - Math.round(tex.height * (frontFaceH / s)));
        ctx.drawImage(
          tex,
          0,
          southSrcY,
          tex.width,
          tex.height - southSrcY,
          x0,
          y0 + capH,
          s,
          frontFaceH
        );
        ctx.fillStyle = 'rgba(6, 10, 20, 0.38)';
        ctx.fillRect(x0, y0 + capH, s, frontFaceH);
      }
      ctx.fillStyle = pal.wallLipHighlight;
      ctx.globalAlpha = 0.65;
      ctx.fillRect(x0, y0 + capH - 2, s, 2);
      ctx.globalAlpha = 1;
      ctx.fillStyle = OUTLINE;
      ctx.fillRect(x0, y0 + capH, s, 1.5);
    }
    ctx.restore();
  } else {
    drawBrickMasonryTexture(ctx, x0, y0, s, capH, pal, seed, false);
    if (!hasS) {
      drawBrickMasonryTexture(ctx, x0, y0 + capH, s, frontFaceH, pal, seed + 3, true);
      ctx.fillStyle = pal.wallLipHighlight;
      ctx.fillRect(x0, y0 + capH - 2, s, 2);
      ctx.fillStyle = OUTLINE;
      ctx.fillRect(x0, y0 + capH, s, 1.5);
    }
  }

  // Perimeter parapet accent trim
  if (isPerimeter && !isCornerBastion) {
    ctx.fillStyle = pal.wallTopMortar;
    if (gy === 0 || gy === gridH - 1) {
      ctx.fillRect(x0 + 6, y0 + 8, s - 12, 3);
      ctx.fillStyle = pal.wallTopBevel;
      ctx.globalAlpha = 0.5;
      ctx.fillRect(x0 + 6, y0 + 6, s - 12, 2);
      ctx.globalAlpha = 1;
    } else {
      ctx.fillRect(x0 + 8, y0 + 6, 3, capH - 10);
      ctx.fillStyle = pal.wallTopBevel;
      ctx.globalAlpha = 0.5;
      ctx.fillRect(x0 + 6, y0 + 6, 2, capH - 10);
      ctx.globalAlpha = 1;
    }
  }

  // Corner Bastion pedestal plate (live animated sconce beacon is drawn over it in renderer)
  if (isCornerBastion) {
    ctx.fillStyle = pal.wallFrontB;
    drawRoundedRectPath(ctx, x0 + 8, y0 + 6, s - 16, capH - 10, 6);
    ctx.fill();
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = pal.wallTopBevel;
    drawRoundedRectPath(ctx, x0 + 12, y0 + 10, s - 24, capH - 18, 4);
    ctx.fill();
    ctx.fillStyle = pal.wallAccent;
    ctx.beginPath();
    ctx.arc(x0 + s / 2, y0 + capH / 2 + 1, 6, 0, Math.PI * 2);
    ctx.fill();
  } else if (!hasRealAtlas) {
    drawBiomeWallOrnament(ctx, wallTheme, x0, y0, s, capH, hasS, seed);
  }

  // Outer silhouettes & directional 2.5D bevels strictly on exposed edges
  const b = 2;
  if (!hasN) {
    const lx = hasW ? 0 : b;
    const rx = hasE ? 0 : b;
    ctx.fillStyle = pal.wallTopBevel;
    ctx.fillRect(x0 + lx, y0 + b, s - lx - rx, 2.5);
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(x0, y0, s, b);
  }
  if (!hasS) {
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(x0, y0 + s - b, s, b);
  }
  if (!hasW) {
    const ty = hasN ? 0 : b;
    const by = hasS ? 0 : b;
    ctx.fillStyle = pal.wallTopBevel;
    ctx.globalAlpha = 0.65;
    ctx.fillRect(x0 + b, y0 + ty, 2, capH - ty - (hasS ? 0 : 1));
    ctx.globalAlpha = 1;
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(x0, y0, b, s);
  }
  if (!hasE) {
    ctx.fillStyle = pal.wallFrontB;
    ctx.globalAlpha = 0.55;
    ctx.fillRect(x0 + s - b - 2, y0 + (hasN ? 0 : b), 2, s - (hasN ? 0 : b) - (hasS ? 0 : b));
    ctx.globalAlpha = 1;
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(x0 + s - b, y0, b, s);
  }

  // Mitered inner diagonal corners where two connected wall arms meet open floor
  if (hasN && hasW && !hasNW) {
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(x0, y0, 3, 3);
    ctx.fillStyle = pal.wallTopBevel;
    ctx.fillRect(x0 + 3, y0, 1.5, 3);
    ctx.fillRect(x0, y0 + 3, 4, 1.5);
  }
  if (hasN && hasE && !hasNE) {
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(x0 + s - 3, y0, 3, 3);
    ctx.fillStyle = pal.wallFrontB;
    ctx.fillRect(x0 + s - 4.5, y0, 1.5, 4);
  }
  if (hasS && hasW && !hasSW) {
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(x0, y0 + s - 3, 3, 3);
    ctx.fillStyle = pal.wallTopBevel;
    ctx.globalAlpha = 0.65;
    ctx.fillRect(x0 + 3, y0 + s - 3, 1.5, 3);
    ctx.globalAlpha = 1;
  }
  if (hasS && hasE && !hasSE) {
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(x0 + s - 3, y0 + s - 3, 3, 3);
    ctx.fillStyle = pal.wallFrontB;
    ctx.fillRect(x0 + s - 4.5, y0 + s - 4, 4.5, 1.5);
  }
}

/**
 * Renders animated glowing corner sconces on the 4 corner bastions (called in live render loop).
 */
export function drawCornerBeaconGlows2D(
  ctx: CanvasRenderingContext2D,
  gridW: number,
  gridH: number,
  wallTheme: WallThemeId,
  animTimeMs: number
): void {
  const pal = BIOME_BOARD_THEMES[wallTheme];
  const corners = [
    { gx: 0, gy: 0 },
    { gx: gridW - 1, gy: 0 },
    { gx: 0, gy: gridH - 1 },
    { gx: gridW - 1, gy: gridH - 1 },
  ];

  ctx.save();
  for (let i = 0; i < corners.length; i++) {
    const c = corners[i];
    const cx = c.gx * TILE_SIZE + TILE_SIZE / 2;
    const cy = c.gy * TILE_SIZE + (TILE_SIZE - 14) / 2 + 1;
    const pulse = 0.78 + 0.22 * Math.sin(animTimeMs * 0.005 + i * 1.4);

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const r = 18 * pulse;
    const grad = ctx.createRadialGradient(cx, cy, 1, cx, cy, r);
    grad.addColorStop(0, pal.wallBeaconGlow);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = pal.wallBeaconCore;
    ctx.globalAlpha = 0.85 * pulse;
    ctx.beginPath();
    ctx.arc(cx, cy, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------
// 6. Modern Destructible Blocks & Biome Debris Colors
// ---------------------------------------------------------------------------

export function drawModernBlockTile2D(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  gx = 0,
  gy = 0,
  mapSalt = 0,
  wallTheme: WallThemeId = 'stone'
): void {
  const s = TILE_SIZE;
  const cx = px + s / 2;

  // Ground contact shadow
  ctx.fillStyle = 'rgba(4, 7, 15, 0.38)';
  ctx.beginPath();
  ctx.ellipse(cx, py + s - 4, 18.5, 5.4, 0, 0, Math.PI * 2);
  ctx.fill();

  const variants = bakedDestructibleVariants[wallTheme];
  if (variants && variants.length > 0) {
    const roll = tileHash(gx, gy, mapSalt) % 20;
    const vIdx = roll < 13 ? 0 : roll < 17 ? 1 : Math.min(2, variants.length - 1);
    const sprite = variants[vIdx];
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(
      sprite,
      0,
      0,
      sprite.width,
      sprite.height,
      Math.round(px),
      Math.round(py - 1),
      s,
      s
    );
    ctx.restore();
    return;
  }

  // Crisp 2.5D fallback while hero crate sprite decodes
  const pal = BIOME_BOARD_THEMES[wallTheme];
  ctx.fillStyle = OUTLINE;
  drawRoundedRectPath(ctx, px + 5, py + 4, s - 10, s - 8, 6);
  ctx.fill();
  ctx.fillStyle = pal.debrisColors[0];
  drawRoundedRectPath(ctx, px + 7, py + 6, s - 14, s - 18, 4);
  ctx.fill();
  ctx.fillStyle = pal.debrisColors[2];
  drawRoundedRectPath(ctx, px + 7, py + s - 14, s - 14, 8, 3);
  ctx.fill();
}

export function getModernDestructibleParticleColor(
  gx: number,
  gy: number,
  mapSalt = 0,
  wallTheme: WallThemeId = 'stone'
): string {
  const colors = BIOME_BOARD_THEMES[wallTheme].debrisColors;
  return colors[tileHash(gx, gy, mapSalt) % colors.length];
}

// ---------------------------------------------------------------------------
// 7. Modern Animated Arcane Jump Pad / Geyser
// ---------------------------------------------------------------------------

export function drawModernTrampoline2D(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  phase: TrampolinePhase,
  animTimeMs: number
): void {
  const cx = px + TILE_SIZE / 2;
  const cy = py + TILE_SIZE / 2 + 2;

  // Ambient arcane floor glow
  const isCharging = phase === 'charging';
  const isLaunching = phase === 'launching';
  const pulse = 0.5 + 0.5 * Math.sin(animTimeMs * (isCharging ? 0.022 : 0.006));

  ctx.save();
  ctx.fillStyle = 'rgba(4, 7, 15, 0.36)';
  ctx.beginPath();
  ctx.ellipse(cx, py + TILE_SIZE - 5, 19, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  if (jumpPadFrames && jumpPadFrames.length === 3) {
    const idx = phase === 'normal' ? 0 : isCharging ? 1 : 2;
    const frame = jumpPadFrames[idx];
    const destW = 46;
    const destH = Math.round(destW * (frame.canvas.height / frame.canvas.width));
    const destX = Math.round(cx - destW / 2);
    const destY = Math.round(py + 42 - destH * frame.baseFootRatio);

    // Subtle pulsing ground rune ring under the pad
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const glowR = isLaunching ? 28 : isCharging ? 23 + pulse * 4 : 18 + pulse * 2;
    const grad = ctx.createRadialGradient(cx, cy, 2, cx, cy, glowR);
    grad.addColorStop(0, isLaunching ? 'rgba(103, 232, 249, 0.45)' : isCharging ? 'rgba(56, 189, 248, 0.36)' : 'rgba(45, 212, 191, 0.22)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, glowR, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(frame.canvas, 0, 0, frame.canvas.width, frame.canvas.height, destX, destY, destW, destH);
    ctx.restore();
    return;
  }

  // Crisp vector fallback while sheet decodes
  ctx.fillStyle = OUTLINE;
  ctx.beginPath();
  ctx.ellipse(cx, cy, 18, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#64748b';
  ctx.beginPath();
  ctx.ellipse(cx, cy - 1, 15, 9.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = isLaunching ? '#67e8f9' : isCharging ? '#38bdf8' : '#2dd4bf';
  ctx.beginPath();
  ctx.ellipse(cx, cy - 1, 9, 5.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

const biomePreviewUrlCache = new Map<WallThemeId, { version: number; dataUrl: string }>();

/**
 * Generates an authentic 96x96 miniature diorama sprite (wall + floor + destructible crate)
 * directly from the active biome board sprite pipeline for use inside the Pizza Biome Selector.
 */
export function getBiomeSpritePreviewDataUrl(theme: WallThemeId): string | null {
  if (typeof document === 'undefined') return null;
  const cached = biomePreviewUrlCache.get(theme);
  if (cached && cached.version === boardSpriteVersion) {
    return cached.dataUrl;
  }

  try {
    const oc = document.createElement('canvas');
    oc.width = TILE_SIZE * 2;
    oc.height = TILE_SIZE * 2;
    const ctx = oc.getContext('2d');
    if (!ctx) return null;

    const miniTiles: TileType[][] = [
      [TileType.WALL, TileType.EMPTY],
      [TileType.BLOCK, TileType.EMPTY],
    ];

    // Base floor across all 4 quadrants
    for (let y = 0; y < 2; y++) {
      for (let x = 0; x < 2; x++) {
        drawModernFloorTile2D(ctx, x + 2, y + 2, x * TILE_SIZE, y * TILE_SIZE, theme, 15, 15);
      }
    }

    // Wall pillar top-left + destructible hero crate bottom-left + ambient occlusion
    drawModernWallTile2D(ctx, 0, 0, 0, 0, miniTiles, theme);
    drawFloorContactOcclusion2D(ctx, 1, 0, TILE_SIZE, 0, miniTiles);
    drawModernBlockTile2D(ctx, 0, TILE_SIZE, 2, 3, 7, theme);

    // Mini steel minecart rail segment bottom-right to match the Minecarts Update theme
    const rx = TILE_SIZE;
    const ry = TILE_SIZE;
    for (let ty = 6; ty <= 38; ty += 10) {
      ctx.fillStyle = OUTLINE;
      ctx.fillRect(rx + 8, ry + ty - 2, 32, 5);
      ctx.fillStyle = '#78350f';
      ctx.fillRect(rx + 9, ry + ty - 1, 30, 3);
    }
    ctx.fillStyle = '#475569';
    ctx.fillRect(rx + 12, ry, 5, TILE_SIZE);
    ctx.fillRect(rx + 31, ry, 5, TILE_SIZE);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(rx + 13, ry, 2, TILE_SIZE);
    ctx.fillRect(rx + 32, ry, 2, TILE_SIZE);

    const dataUrl = oc.toDataURL('image/png');
    biomePreviewUrlCache.set(theme, { version: boardSpriteVersion, dataUrl });
    return dataUrl;
  } catch {
    return null;
  }
}

const biomeWallPreviewUrlCache = new Map<WallThemeId, { version: number; dataUrl: string }>();
const biomeBlockPreviewUrlCache = new Map<WallThemeId, { version: number; dataUrl: string }>();

export function getBiomeWallPreviewDataUrl(theme: WallThemeId): string | null {
  if (typeof document === 'undefined') return null;
  const cached = biomeWallPreviewUrlCache.get(theme);
  if (cached && cached.version === boardSpriteVersion) {
    return cached.dataUrl;
  }
  try {
    const oc = document.createElement('canvas');
    oc.width = TILE_SIZE;
    oc.height = TILE_SIZE;
    const ctx = oc.getContext('2d');
    if (!ctx) return null;
    const soloGrid: TileType[][] = [
      [TileType.EMPTY, TileType.EMPTY, TileType.EMPTY],
      [TileType.EMPTY, TileType.WALL, TileType.EMPTY],
      [TileType.EMPTY, TileType.EMPTY, TileType.EMPTY],
    ];
    drawModernWallTile2D(ctx, 1, 1, 0, 0, soloGrid, theme);
    const dataUrl = oc.toDataURL('image/png');
    biomeWallPreviewUrlCache.set(theme, { version: boardSpriteVersion, dataUrl });
    return dataUrl;
  } catch {
    return null;
  }
}

export function getBiomeBlockPreviewDataUrl(theme: WallThemeId): string | null {
  if (typeof document === 'undefined') return null;
  const cached = biomeBlockPreviewUrlCache.get(theme);
  if (cached && cached.version === boardSpriteVersion) {
    return cached.dataUrl;
  }
  try {
    const oc = document.createElement('canvas');
    oc.width = TILE_SIZE;
    oc.height = TILE_SIZE;
    const ctx = oc.getContext('2d');
    if (!ctx) return null;
    drawModernBlockTile2D(ctx, 0, 0, 1, 1, 0, theme);
    const dataUrl = oc.toDataURL('image/png');
    biomeBlockPreviewUrlCache.set(theme, { version: boardSpriteVersion, dataUrl });
    return dataUrl;
  } catch {
    return null;
  }
}

