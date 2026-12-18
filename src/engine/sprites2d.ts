import { DESTRUCTIBLE_VARIANT_COUNT } from '../game/dungeon';
import {
  BaseArenaPalette,
  CLASSIC_ARENA_PALETTE,
  POWERUP_META,
  getWorldBiomeByTheme,
} from '../game/powerups';
import {
  BombEntity,
  BossEntity,
  BossTypeId,
  Direction,
  EnemyEntity,
  EnemyTypeId,
  ExplosionEntity,
  FloatingText,
  ItemPickup,
  PlayerState,
  PowerupId,
  TILE_SIZE,
  TileType,
  TrampolinePhase,
  WallThemeId,
} from '../game/types';

const publicAsset = (path: string): string => `${import.meta.env.BASE_URL}${path}`;

const OUTLINE = '#0b1020';
export const USER_GROUND_SPRITE_SRC = publicAsset('assets/aistudio/1796315751552_debb142e.jpg');
export const USER_WALL_SPRITE_SRC = publicAsset('assets/aistudio/1796405304578_eda2063d.jpg');
export const USER_ICE_WALL_SPRITE_SRC = publicAsset('assets/aistudio/1796495151862_83560901.jpg');
export const USER_VOLCANIC_WALL_SPRITE_SRC = publicAsset('assets/aistudio/1796496037907_8bdd9300.jpg');
export const USER_MOSS_WALL_SPRITE_SRC = publicAsset('assets/aistudio/1796496355720_705c3806.jpg');
export const USER_CORAL_WALL_SPRITE_SRC = publicAsset('assets/aistudio/1796496478761_78a2fe34.jpg');
export const DESTRUCTIBLES_ATLAS_SRC = publicAsset('assets/sprites/destructibles-96.png');
export { DESTRUCTIBLE_VARIANT_COUNT };

let terrainSpriteVersion = 0;
export function getTerrainSpriteVersion(): number {
  return terrainSpriteVersion;
}

let userGrassAtlasCanvas: HTMLCanvasElement | null = null;
const biomeGrassAtlasCache: Partial<Record<WallThemeId, HTMLCanvasElement>> = {};
let userDirtTileCanvas: HTMLCanvasElement | null = null;

function getBiomeGrassAtlas(wallTheme: WallThemeId = 'stone'): HTMLCanvasElement | null {
  if (!userGrassAtlasCanvas) return null;
  if (wallTheme === 'stone') return userGrassAtlasCanvas;
  const cached = biomeGrassAtlasCache[wallTheme];
  if (cached) return cached;

  const biome = getWorldBiomeByTheme(wallTheme);
  const w = userGrassAtlasCanvas.width;
  const h = userGrassAtlasCanvas.height;
  const out = document.createElement('canvas');
  out.width = w;
  out.height = h;
  const ctx = out.getContext('2d', { willReadFrequently: true });
  if (!ctx) return userGrassAtlasCanvas;

  ctx.drawImage(userGrassAtlasCanvas, 0, 0);
  if (biome.floorTintAlpha > 0) {
    const imgData = ctx.getImageData(0, 0, w, h);
    const d = imgData.data;

    // Parse biome tint hex (#rrggbb)
    const hex = biome.floorTintCss.startsWith('#') ? biome.floorTintCss.slice(1) : '';
    const tr = hex.length === 6 ? parseInt(hex.slice(0, 2), 16) : 140;
    const tg = hex.length === 6 ? parseInt(hex.slice(2, 4), 16) : 180;
    const tb = hex.length === 6 ? parseInt(hex.slice(4, 6), 16) : 200;
    const mix = biome.floorTintAlpha;

    for (let i = 0; i < d.length; i += 4) {
      const r = d[i];
      const g = d[i + 1];
      const b = d[i + 2];
      // Preserve micro-contrast luminance of the grass blades while shifting palette to biome
      const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      if (wallTheme === 'ice') {
        const targetR = tr * (0.45 + lum * 0.85);
        const targetG = tg * (0.52 + lum * 0.82);
        const targetB = tb * (0.62 + lum * 0.72);
        d[i] = Math.min(255, Math.round(r * (1 - mix * 1.45) + targetR * mix * 1.45));
        d[i + 1] = Math.min(255, Math.round(g * (1 - mix * 1.3) + targetG * mix * 1.3));
        d[i + 2] = Math.min(255, Math.round(b * (1 - mix * 1.65) + targetB * mix * 1.65));
      } else if (wallTheme === 'volcanic') {
        const targetR = tr * (0.55 + lum * 0.9);
        const targetG = tg * (0.4 + lum * 0.68);
        const targetB = tb * (0.38 + lum * 0.62);
        d[i] = Math.min(255, Math.round(r * (1 - mix * 1.2) + targetR * mix * 1.2));
        d[i + 1] = Math.min(255, Math.round(g * (1 - mix * 1.55) + targetG * mix * 1.55));
        d[i + 2] = Math.min(255, Math.round(b * (1 - mix * 1.35) + targetB * mix * 1.35));
      } else if (wallTheme === 'moss') {
        d[i] = Math.max(0, Math.round(r * 0.82 + tr * mix * 0.25));
        d[i + 1] = Math.min(255, Math.round(g * 0.94 + tg * mix * 0.2));
        d[i + 2] = Math.max(0, Math.round(b * 0.78 + tb * mix * 0.25));
      } else if (wallTheme === 'coral') {
        // Sun-warmed reef sand + sea-moss highlights
        const targetR = tr * (0.58 + lum * 0.78);
        const targetG = tg * (0.56 + lum * 0.76);
        const targetB = tb * (0.5 + lum * 0.7);
        d[i] = Math.min(255, Math.round(r * (1 - mix * 1.35) + targetR * mix * 1.35));
        d[i + 1] = Math.min(255, Math.round(g * (1 - mix * 1.15) + targetG * mix * 1.15));
        d[i + 2] = Math.min(255, Math.round(b * (1 - mix * 1.25) + targetB * mix * 1.25));
      }
    }
    ctx.putImageData(imgData, 0, 0);
  }

  biomeGrassAtlasCache[wallTheme] = out;
  return out;
}

const userGroundRawImage: HTMLImageElement | null =
  typeof Image !== 'undefined' ? new Image() : null;

function processGroundSpriteImage(): void {
  if (!userGroundRawImage) return;
  try {
    const W = userGroundRawImage.naturalWidth;
    const H = userGroundRawImage.naturalHeight;
    if (!W || !H) return;
    const sxScale = W / 2816;
    const syScale = H / 1536;

    // 1. Extract the solid interior of the Grass sprite (left half) into a seamless 2x2 atlas (192x192 -> 96x96 per tile)
    const grassSrcX = Math.round(248 * sxScale);
    const grassSrcY = Math.round(262 * syScale);
    const grassSrcW = Math.max(1, Math.round(912 * sxScale));
    const grassSrcH = Math.max(1, Math.round(912 * syScale));

    const grassAtlasSize = 192;
    const grassCanvas = document.createElement('canvas');
    grassCanvas.width = grassAtlasSize;
    grassCanvas.height = grassAtlasSize;
    const gctx = grassCanvas.getContext('2d', { willReadFrequently: true });
    if (gctx) {
      gctx.imageSmoothingEnabled = true;
      gctx.imageSmoothingQuality = 'high';
      gctx.drawImage(
        userGroundRawImage,
        grassSrcX,
        grassSrcY,
        grassSrcW,
        grassSrcH,
        0,
        0,
        grassAtlasSize,
        grassAtlasSize
      );

      // Blend a subtle vertical wrap margin so row 0 and row 1 tile seamlessly without horizontal seams
      const gImg = gctx.getImageData(0, 0, grassAtlasSize, grassAtlasSize);
      const gd = gImg.data;
      const orig = new Uint8ClampedArray(gd);
      const blendBand = 10;
      for (let y = 0; y < blendBand; y++) {
        const wBottom = 0.5 * (1 - y / blendBand);
        const topRow = y;
        const botRow = grassAtlasSize - 1 - y;
        for (let x = 0; x < grassAtlasSize; x++) {
          const topIdx = (topRow * grassAtlasSize + x) * 4;
          const botIdx = (botRow * grassAtlasSize + x) * 4;
          for (let c = 0; c < 3; c++) {
            const tv = orig[topIdx + c];
            const bv = orig[botIdx + c];
            gd[topIdx + c] = Math.round(tv * (1 - wBottom) + bv * wBottom);
            gd[botIdx + c] = Math.round(bv * (1 - wBottom) + tv * wBottom);
          }
        }
      }
      gctx.putImageData(gImg, 0, 0);
      userGrassAtlasCanvas = grassCanvas;
      for (const k of Object.keys(biomeGrassAtlasCache)) {
        delete biomeGrassAtlasCache[k as WallThemeId];
      }
    }

    // 2. Extract the Dirt sprite (right half) and flood-fill remove its dark-slate checkerboard background
    const dirtCropX = Math.round(1460 * sxScale);
    const dirtCropY = Math.round(150 * syScale);
    const dirtCropW = Math.max(1, Math.round(1240 * sxScale));
    const dirtCropH = Math.max(1, Math.round(1090 * syScale));

    const work = document.createElement('canvas');
    work.width = dirtCropW;
    work.height = dirtCropH;
    const wctx = work.getContext('2d', { willReadFrequently: true });
    if (wctx) {
      wctx.drawImage(
        userGroundRawImage,
        dirtCropX,
        dirtCropY,
        dirtCropW,
        dirtCropH,
        0,
        0,
        dirtCropW,
        dirtCropH
      );
      const imgData = wctx.getImageData(0, 0, dirtCropW, dirtCropH);
      const d = imgData.data;
      const total = dirtCropW * dirtCropH;
      const isBg = new Uint8Array(total);
      const queue = new Int32Array(total);
      let head = 0;
      let tail = 0;

      const isCheckerPixel = (pi: number): boolean => {
        const r = d[pi];
        const g = d[pi + 1];
        const b = d[pi + 2];
        return b - r >= 4 && b - g >= 3 && g >= r - 2 && r <= 72 && g <= 74 && b <= 90;
      };

      for (let x = 0; x < dirtCropW; x++) {
        const topIdx = x;
        if (!isBg[topIdx] && isCheckerPixel(topIdx << 2)) {
          isBg[topIdx] = 1;
          queue[tail++] = topIdx;
        }
        const botIdx = (dirtCropH - 1) * dirtCropW + x;
        if (!isBg[botIdx] && isCheckerPixel(botIdx << 2)) {
          isBg[botIdx] = 1;
          queue[tail++] = botIdx;
        }
      }
      for (let y = 0; y < dirtCropH; y++) {
        const leftIdx = y * dirtCropW;
        if (!isBg[leftIdx] && isCheckerPixel(leftIdx << 2)) {
          isBg[leftIdx] = 1;
          queue[tail++] = leftIdx;
        }
        const rightIdx = y * dirtCropW + (dirtCropW - 1);
        if (!isBg[rightIdx] && isCheckerPixel(rightIdx << 2)) {
          isBg[rightIdx] = 1;
          queue[tail++] = rightIdx;
        }
      }

      while (head < tail) {
        const idx = queue[head++];
        const x = idx % dirtCropW;
        const y = (idx - x) / dirtCropW;

        if (x > 0) {
          const ni = idx - 1;
          if (!isBg[ni] && isCheckerPixel(ni << 2)) {
            isBg[ni] = 1;
            queue[tail++] = ni;
          }
        }
        if (x + 1 < dirtCropW) {
          const ni = idx + 1;
          if (!isBg[ni] && isCheckerPixel(ni << 2)) {
            isBg[ni] = 1;
            queue[tail++] = ni;
          }
        }
        if (y > 0) {
          const ni = idx - dirtCropW;
          if (!isBg[ni] && isCheckerPixel(ni << 2)) {
            isBg[ni] = 1;
            queue[tail++] = ni;
          }
        }
        if (y + 1 < dirtCropH) {
          const ni = idx + dirtCropW;
          if (!isBg[ni] && isCheckerPixel(ni << 2)) {
            isBg[ni] = 1;
            queue[tail++] = ni;
          }
        }
      }

      let minX = dirtCropW;
      let minY = dirtCropH;
      let maxX = -1;
      let maxY = -1;
      for (let i = 0; i < total; i++) {
        if (isBg[i]) {
          d[(i << 2) + 3] = 0;
        }
      }

      // Soften 1px cool-slate checkerboard fringe on opaque edge pixels
      for (let y = 1; y < dirtCropH - 1; y++) {
        const rowOff = y * dirtCropW;
        for (let x = 1; x < dirtCropW - 1; x++) {
          const idx = rowOff + x;
          const pi = idx << 2;
          if (d[pi + 3] === 0) continue;
          const adjBg =
            d[((idx - 1) << 2) + 3] === 0 ||
            d[((idx + 1) << 2) + 3] === 0 ||
            d[((idx - dirtCropW) << 2) + 3] === 0 ||
            d[((idx + dirtCropW) << 2) + 3] === 0;
          if (adjBg) {
            const r = d[pi];
            const g = d[pi + 1];
            const b = d[pi + 2];
            if (b > r + 1 && r < 48 && g < 48 && b < 68) {
              d[pi + 3] = 0;
              continue;
            }
          }
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }

      wctx.putImageData(imgData, 0, 0);

      if (maxX > minX && maxY > minY) {
        const dirtOut = document.createElement('canvas');
        dirtOut.width = 104;
        dirtOut.height = 96;
        const dctx = dirtOut.getContext('2d');
        if (dctx) {
          dctx.imageSmoothingEnabled = true;
          dctx.imageSmoothingQuality = 'high';
          dctx.drawImage(
            work,
            minX,
            minY,
            maxX - minX + 1,
            maxY - minY + 1,
            0,
            0,
            dirtOut.width,
            dirtOut.height
          );
          userDirtTileCanvas = dirtOut;
        }
      }
    }

    terrainSpriteVersion += 1;
  } catch {
    // Ignored if canvas cross-origin or security restriction
  }
}

if (userGroundRawImage) {
  userGroundRawImage.onload = processGroundSpriteImage;
  userGroundRawImage.src = USER_GROUND_SPRITE_SRC;
  if (userGroundRawImage.complete && userGroundRawImage.naturalWidth > 0) {
    processGroundSpriteImage();
  }
}

const DESTRUCTIBLES_ATLAS: HTMLImageElement | null =
  typeof Image !== 'undefined' ? new Image() : null;
if (DESTRUCTIBLES_ATLAS) {
  DESTRUCTIBLES_ATLAS.onload = () => {
    terrainSpriteVersion += 1;
  };
  DESTRUCTIBLES_ATLAS.src = DESTRUCTIBLES_ATLAS_SRC;
}

export const USER_SPIDER_SPRITE_SRC = publicAsset('assets/aistudio/1796299434012_ee8db764.jpg');
export const USER_WINGED_ENEMY_SPRITE_SRC = publicAsset('assets/sprites/enemy_winged_wisp_1797548149247.jpg');
export const USER_BEETLE_SPRITE_SRC = publicAsset('assets/sprites/enemy_armored_beetle_1797548149819.jpg');
export const USER_DEATH_ECHO_ATLAS_48_SRC = publicAsset('assets/sprites/death-echo-walk-48.png');

export const USER_BOSS_SPIDER_SPRITE_SRC = publicAsset('assets/aistudio/1796302234855_0233e059.jpg');
export const USER_BOSS_ICE_SPRITE_SRC = publicAsset('assets/sprites/boss_ice_titan_1797548147408.jpg');
export const USER_BOSS_MAGMA_SPRITE_SRC = publicAsset('assets/sprites/boss_magma_lord_1797548147462.jpg');
export const USER_BOSS_MOSS_SPRITE_SRC = publicAsset('assets/sprites/boss_moss_guardian_1797548148789.jpg');
export const USER_BOSS_CORAL_SPRITE_SRC = publicAsset('assets/sprites/boss_coral_leviathan_1797548148985.jpg');

export const USER_TRAMPOLINE_SPRITE_SRC = publicAsset('assets/aistudio/1796307819501_bb44f598.jpg');

interface WallThemeStyle {
  outline: string;
  northHighlightA: string;
  northHighlightB: string;
  southShadow: string;
  westHighlight: string;
  eastShadow: string;
  cornerHighlight: string;
  cornerHighlightSoft: string;
  cornerShadow: string;
  cornerShadowDeep: string;
  fallbackFill: string;
}

const WALL_THEME_STYLES: Record<WallThemeId, WallThemeStyle> = {
  stone: {
    outline: '#141011',
    northHighlightA: 'rgba(130, 114, 102, 0.48)',
    northHighlightB: 'rgba(178, 160, 144, 0.32)',
    southShadow: 'rgba(16, 12, 13, 0.50)',
    westHighlight: 'rgba(114, 100, 90, 0.32)',
    eastShadow: 'rgba(16, 12, 13, 0.36)',
    cornerHighlight: 'rgba(128, 112, 100, 0.42)',
    cornerHighlightSoft: 'rgba(128, 112, 100, 0.35)',
    cornerShadow: 'rgba(16, 12, 13, 0.42)',
    cornerShadowDeep: 'rgba(16, 12, 13, 0.48)',
    fallbackFill: '#3c3430',
  },
  ice: {
    outline: '#0c2034',
    northHighlightA: 'rgba(176, 218, 238, 0.56)',
    northHighlightB: 'rgba(218, 242, 255, 0.44)',
    southShadow: 'rgba(10, 24, 42, 0.52)',
    westHighlight: 'rgba(140, 182, 208, 0.36)',
    eastShadow: 'rgba(10, 24, 42, 0.38)',
    cornerHighlight: 'rgba(176, 218, 238, 0.44)',
    cornerHighlightSoft: 'rgba(140, 182, 208, 0.34)',
    cornerShadow: 'rgba(10, 24, 42, 0.44)',
    cornerShadowDeep: 'rgba(10, 24, 42, 0.50)',
    fallbackFill: '#2f4f6b',
  },
  volcanic: {
    outline: '#191220',
    northHighlightA: 'rgba(128, 74, 68, 0.50)',
    northHighlightB: 'rgba(176, 108, 92, 0.34)',
    southShadow: 'rgba(18, 10, 22, 0.54)',
    westHighlight: 'rgba(110, 68, 66, 0.34)',
    eastShadow: 'rgba(18, 10, 22, 0.40)',
    cornerHighlight: 'rgba(128, 74, 68, 0.44)',
    cornerHighlightSoft: 'rgba(110, 68, 66, 0.34)',
    cornerShadow: 'rgba(18, 10, 22, 0.44)',
    cornerShadowDeep: 'rgba(18, 10, 22, 0.52)',
    fallbackFill: '#3a262c',
  },
  moss: {
    outline: '#191622',
    northHighlightA: 'rgba(92, 134, 62, 0.52)',
    northHighlightB: 'rgba(148, 184, 96, 0.36)',
    southShadow: 'rgba(18, 16, 28, 0.52)',
    westHighlight: 'rgba(116, 128, 92, 0.34)',
    eastShadow: 'rgba(18, 16, 28, 0.38)',
    cornerHighlight: 'rgba(92, 134, 62, 0.44)',
    cornerHighlightSoft: 'rgba(116, 128, 92, 0.34)',
    cornerShadow: 'rgba(18, 16, 28, 0.44)',
    cornerShadowDeep: 'rgba(18, 16, 28, 0.50)',
    fallbackFill: '#3b4534',
  },
  coral: {
    outline: '#1d243f',
    northHighlightA: 'rgba(218, 198, 122, 0.52)',
    northHighlightB: 'rgba(242, 232, 168, 0.38)',
    southShadow: 'rgba(22, 26, 48, 0.52)',
    westHighlight: 'rgba(176, 168, 112, 0.34)',
    eastShadow: 'rgba(22, 26, 48, 0.38)',
    cornerHighlight: 'rgba(218, 198, 122, 0.44)',
    cornerHighlightSoft: 'rgba(176, 168, 112, 0.34)',
    cornerShadow: 'rgba(22, 26, 48, 0.44)',
    cornerShadowDeep: 'rgba(22, 26, 48, 0.50)',
    fallbackFill: '#5c6852',
  },
};

interface WallSpriteAtlas {
  connectedVariants: HTMLCanvasElement[]; // Unified seamless brick base textures + crack/rock texturizer variants
  soloVariants: HTMLCanvasElement[];      // Full 1x1 stone/ice/volcanic/moss/coral brick pillar variants
}

const wallAtlases: Partial<Record<WallThemeId, WallSpriteAtlas>> = {};
const userWallRawImage: HTMLImageElement | null =
  typeof Image !== 'undefined' ? new Image() : null;
const userIceWallRawImage: HTMLImageElement | null =
  typeof Image !== 'undefined' ? new Image() : null;
const userVolcanicWallRawImage: HTMLImageElement | null =
  typeof Image !== 'undefined' ? new Image() : null;
const userMossWallRawImage: HTMLImageElement | null =
  typeof Image !== 'undefined' ? new Image() : null;
const userCoralWallRawImage: HTMLImageElement | null =
  typeof Image !== 'undefined' ? new Image() : null;

function extractWallPieceCanvas(
  img: HTMLImageElement,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  sxScale: number,
  syScale: number,
  trimTransparent = true
): HTMLCanvasElement | null {
  const sx = Math.max(0, Math.round(x0 * sxScale));
  const sy = Math.max(0, Math.round(y0 * syScale));
  const sw = Math.max(1, Math.min(img.naturalWidth - sx, Math.round((x1 - x0 + 1) * sxScale)));
  const sh = Math.max(1, Math.min(img.naturalHeight - sy, Math.round((y1 - y0 + 1) * syScale)));

  const work = document.createElement('canvas');
  work.width = sw;
  work.height = sh;
  const wctx = work.getContext('2d', { willReadFrequently: true });
  if (!wctx) return null;
  wctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);

  const imgData = wctx.getImageData(0, 0, sw, sh);
  const d = imgData.data;
  const total = sw * sh;
  const isBg = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  const isCheckerBg = (pi: number): boolean => {
    const r = d[pi];
    const g = d[pi + 1];
    const b = d[pi + 2];
    const maxDiff = Math.max(Math.abs(r - g), Math.abs(g - b), Math.abs(r - b));
    const minC = r < g ? (r < b ? r : b) : (g < b ? g : b);
    return maxDiff <= 14 && minC >= 115;
  };

  for (let x = 0; x < sw; x++) {
    const topIdx = x;
    if (!isBg[topIdx] && isCheckerBg(topIdx << 2)) {
      isBg[topIdx] = 1;
      queue[tail++] = topIdx;
    }
    const botIdx = (sh - 1) * sw + x;
    if (!isBg[botIdx] && isCheckerBg(botIdx << 2)) {
      isBg[botIdx] = 1;
      queue[tail++] = botIdx;
    }
  }
  for (let y = 0; y < sh; y++) {
    const leftIdx = y * sw;
    if (!isBg[leftIdx] && isCheckerBg(leftIdx << 2)) {
      isBg[leftIdx] = 1;
      queue[tail++] = leftIdx;
    }
    const rightIdx = y * sw + (sw - 1);
    if (!isBg[rightIdx] && isCheckerBg(rightIdx << 2)) {
      isBg[rightIdx] = 1;
      queue[tail++] = rightIdx;
    }
  }

  while (head < tail) {
    const idx = queue[head++];
    const x = idx % sw;
    const y = (idx - x) / sw;

    if (x > 0) {
      const ni = idx - 1;
      if (!isBg[ni] && isCheckerBg(ni << 2)) {
        isBg[ni] = 1;
        queue[tail++] = ni;
      }
    }
    if (x + 1 < sw) {
      const ni = idx + 1;
      if (!isBg[ni] && isCheckerBg(ni << 2)) {
        isBg[ni] = 1;
        queue[tail++] = ni;
      }
    }
    if (y > 0) {
      const ni = idx - sw;
      if (!isBg[ni] && isCheckerBg(ni << 2)) {
        isBg[ni] = 1;
        queue[tail++] = ni;
      }
    }
    if (y + 1 < sh) {
      const ni = idx + sw;
      if (!isBg[ni] && isCheckerBg(ni << 2)) {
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

  // Two-pass neutral-bright checkerboard fringe cleanup along outer stone outlines
  const toClear: number[] = [];
  for (let pass = 0; pass < 2; pass++) {
    toClear.length = 0;
    for (let y = 1; y < sh - 1; y++) {
      const rowOff = y * sw;
      for (let x = 1; x < sw - 1; x++) {
        const idx = rowOff + x;
        const pi = idx << 2;
        if (d[pi + 3] === 0) continue;
        const adjBg =
          d[((idx - 1) << 2) + 3] === 0 ||
          d[((idx + 1) << 2) + 3] === 0 ||
          d[((idx - sw) << 2) + 3] === 0 ||
          d[((idx + sw) << 2) + 3] === 0;
        if (!adjBg) continue;
        const r = d[pi];
        const g = d[pi + 1];
        const b = d[pi + 2];
        const maxDiff = Math.max(Math.abs(r - g), Math.abs(g - b), Math.abs(r - b));
        const minC = r < g ? (r < b ? r : b) : (g < b ? g : b);
        if (maxDiff <= 14 && minC >= 115) {
          toClear.push(idx);
        }
      }
    }
    for (let k = 0; k < toClear.length; k++) {
      d[(toClear[k] << 2) + 3] = 0;
    }
  }

  wctx.putImageData(imgData, 0, 0);

  if (!trimTransparent) {
    return work;
  }

  let minX = sw;
  let minY = sh;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < sh; y++) {
    const rowOff = y * sw;
    for (let x = 0; x < sw; x++) {
      if (d[((rowOff + x) << 2) + 3] > 0) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < minX || maxY < minY) return work;

  const tw = maxX - minX + 1;
  const th = maxY - minY + 1;
  const trimmed = document.createElement('canvas');
  trimmed.width = tw;
  trimmed.height = th;
  const tctx = trimmed.getContext('2d');
  if (!tctx) return work;
  tctx.drawImage(work, minX, minY, tw, th, 0, 0, tw, th);
  return trimmed;
}

function sliceCanvasRegion(
  src: HTMLCanvasElement,
  sx: number,
  sy: number,
  sw: number,
  sh: number
): HTMLCanvasElement {
  const cx = Math.max(0, Math.round(sx));
  const cy = Math.max(0, Math.round(sy));
  const cw = Math.max(1, Math.min(src.width - cx, Math.round(sw)));
  const ch = Math.max(1, Math.min(src.height - cy, Math.round(sh)));
  const out = document.createElement('canvas');
  out.width = cw;
  out.height = ch;
  const octx = out.getContext('2d');
  if (octx) {
    octx.drawImage(src, cx, cy, cw, ch, 0, 0, cw, ch);
  }
  return out;
}

function resizeCanvasUniform(
  src: HTMLCanvasElement,
  targetW: number,
  targetH: number
): HTMLCanvasElement {
  const out = document.createElement('canvas');
  out.width = targetW;
  out.height = targetH;
  const octx = out.getContext('2d');
  if (octx) {
    octx.imageSmoothingEnabled = true;
    octx.imageSmoothingQuality = 'high';
    octx.drawImage(src, 0, 0, src.width, src.height, 0, 0, targetW, targetH);
  }
  return out;
}

/**
 * Extracts the borderless stone surface from a tile (stripping outer outlines/bevels),
 * optionally blends a secondary stone/crack texturizer over it, and softens wrap margins
 * so adjacent connected wall tiles flow seamlessly without internal seams.
 */
function buildSeamlessWallTextureVariant(
  primary: HTMLCanvasElement,
  texturizer: HTMLCanvasElement | null,
  size: number,
  cropFrac: { left: number; top: number; right: number; bottom: number },
  texturizerAlpha = 0.24
): HTMLCanvasElement {
  const sx = Math.round(primary.width * cropFrac.left);
  const sy = Math.round(primary.height * cropFrac.top);
  const sw = Math.max(1, Math.round(primary.width * (1 - cropFrac.left - cropFrac.right)));
  const sh = Math.max(1, Math.round(primary.height * (1 - cropFrac.top - cropFrac.bottom)));

  const out = document.createElement('canvas');
  out.width = size;
  out.height = size;
  const ctx = out.getContext('2d', { willReadFrequently: true });
  if (!ctx) return primary;

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(primary, sx, sy, sw, sh, 0, 0, size, size);

  if (texturizer) {
    const tx = Math.round(texturizer.width * 0.14);
    const ty = Math.round(texturizer.height * 0.14);
    const tw = Math.max(1, Math.round(texturizer.width * 0.72));
    const th = Math.max(1, Math.round(texturizer.height * 0.72));
    ctx.save();
    ctx.globalAlpha = texturizerAlpha;
    ctx.drawImage(texturizer, tx, ty, tw, th, 0, 0, size, size);
    ctx.restore();
  }

  // Subtle 6px edge wrap blend so adjacent connected tiles match without visible seams
  const imgData = ctx.getImageData(0, 0, size, size);
  const d = imgData.data;
  const orig = new Uint8ClampedArray(d);
  const band = Math.min(8, Math.floor(size / 8));
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < band; x++) {
      const w = 0.42 * (1 - x / band);
      const lIdx = (y * size + x) * 4;
      const rIdx = (y * size + (size - 1 - x)) * 4;
      for (let c = 0; c < 3; c++) {
        d[lIdx + c] = Math.round(orig[lIdx + c] * (1 - w) + orig[rIdx + c] * w);
        d[rIdx + c] = Math.round(orig[rIdx + c] * (1 - w) + orig[lIdx + c] * w);
      }
    }
  }
  const mid = new Uint8ClampedArray(d);
  for (let y = 0; y < band; y++) {
    const w = 0.42 * (1 - y / band);
    const tRow = y * size;
    const bRow = (size - 1 - y) * size;
    for (let x = 0; x < size; x++) {
      const tIdx = (tRow + x) * 4;
      const bIdx = (bRow + x) * 4;
      for (let c = 0; c < 3; c++) {
        d[tIdx + c] = Math.round(mid[tIdx + c] * (1 - w) + mid[bIdx + c] * w);
        d[bIdx + c] = Math.round(mid[bIdx + c] * (1 - w) + mid[tIdx + c] * w);
      }
    }
  }
  ctx.putImageData(imgData, 0, 0);
  return out;
}

function buildWallAtlasFromImage(rawImage: HTMLImageElement): WallSpriteAtlas | null {
  const W = rawImage.naturalWidth;
  const H = rawImage.naturalHeight;
  if (!W || !H) return null;
  const sxScale = W / 2612;
  const syScale = H / 1632;

  const topLeftSq = extractWallPieceCanvas(rawImage, 75, 104, 374, 414, sxScale, syScale);
  const topRightSq = extractWallPieceCanvas(rawImage, 2249, 104, 2548, 414, sxScale, syScale);
  const horizStrip = extractWallPieceCanvas(rawImage, 457, 104, 1579, 414, sxScale, syScale, false);
  const vertStrip = extractWallPieceCanvas(rawImage, 1634, 104, 1853, 1145, sxScale, syScale, false);

  const stones = [
    extractWallPieceCanvas(rawImage, 75, 1254, 374, 1552, sxScale, syScale),
    extractWallPieceCanvas(rawImage, 479, 1240, 777, 1552, sxScale, syScale),
    extractWallPieceCanvas(rawImage, 948, 1240, 1236, 1552, sxScale, syScale),
    extractWallPieceCanvas(rawImage, 1380, 1240, 1673, 1552, sxScale, syScale),
    extractWallPieceCanvas(rawImage, 1847, 1240, 2143, 1552, sxScale, syScale),
    extractWallPieceCanvas(rawImage, 2250, 1254, 2548, 1552, sxScale, syScale),
  ].filter((c): c is HTMLCanvasElement => c !== null);

  if (!topLeftSq || !topRightSq || !horizStrip || !vertStrip || stones.length === 0) {
    return null;
  }

  const tileRes = 96;

  const horizSlices = [
    sliceCanvasRegion(horizStrip, 6 * sxScale, 6 * syScale, 282 * sxScale, 299 * syScale),
    sliceCanvasRegion(horizStrip, 280 * sxScale, 6 * syScale, 288 * sxScale, 299 * syScale),
    sliceCanvasRegion(horizStrip, 559 * sxScale, 6 * syScale, 288 * sxScale, 299 * syScale),
    sliceCanvasRegion(horizStrip, 836 * sxScale, 6 * syScale, 281 * sxScale, 299 * syScale),
  ];

  const vertMidSlice = sliceCanvasRegion(vertStrip, 6 * sxScale, 254 * syScale, 208 * sxScale, 288 * syScale);

  // Choose ONE consistent brick wall texture family for all connected walls
  // and use the remaining textures (stones[0..5], vertStrip, topSquares) as surface variants & texturizers
  const connectedVariants: HTMLCanvasElement[] = [
    buildSeamlessWallTextureVariant(
      horizSlices[1],
      stones[0],
      tileRes,
      { left: 0.04, top: 0.11, right: 0.04, bottom: 0.12 },
      0.24
    ),
    buildSeamlessWallTextureVariant(
      horizSlices[2],
      stones[1 % stones.length],
      tileRes,
      { left: 0.04, top: 0.11, right: 0.04, bottom: 0.12 },
      0.24
    ),
    buildSeamlessWallTextureVariant(
      horizSlices[0],
      stones[2 % stones.length],
      tileRes,
      { left: 0.11, top: 0.11, right: 0.04, bottom: 0.12 },
      0.26
    ),
    buildSeamlessWallTextureVariant(
      horizSlices[3],
      stones[3 % stones.length],
      tileRes,
      { left: 0.04, top: 0.11, right: 0.11, bottom: 0.12 },
      0.26
    ),
    buildSeamlessWallTextureVariant(
      topLeftSq,
      vertMidSlice,
      tileRes,
      { left: 0.10, top: 0.11, right: 0.10, bottom: 0.12 },
      0.28
    ),
    buildSeamlessWallTextureVariant(
      topRightSq,
      stones[4 % stones.length],
      tileRes,
      { left: 0.10, top: 0.11, right: 0.10, bottom: 0.12 },
      0.25
    ),
  ];

  const soloVariants: HTMLCanvasElement[] = [
    ...stones.map((s) => resizeCanvasUniform(s, tileRes, tileRes)),
    resizeCanvasUniform(topLeftSq, tileRes, tileRes),
    resizeCanvasUniform(topRightSq, tileRes, tileRes),
  ];

  return {
    connectedVariants,
    soloVariants,
  };
}

function processWallSpriteImage(theme: WallThemeId, rawImage: HTMLImageElement | null): void {
  if (!rawImage) return;
  try {
    const atlas = buildWallAtlasFromImage(rawImage);
    if (!atlas) return;
    wallAtlases[theme] = atlas;
    terrainSpriteVersion += 1;
  } catch {
    // Ignored if canvas cross-origin or security restriction
  }
}

if (userWallRawImage) {
  userWallRawImage.onload = () => processWallSpriteImage('stone', userWallRawImage);
  userWallRawImage.src = USER_WALL_SPRITE_SRC;
  if (userWallRawImage.complete && userWallRawImage.naturalWidth > 0) {
    processWallSpriteImage('stone', userWallRawImage);
  }
}

if (userIceWallRawImage) {
  userIceWallRawImage.onload = () => processWallSpriteImage('ice', userIceWallRawImage);
  userIceWallRawImage.src = USER_ICE_WALL_SPRITE_SRC;
  if (userIceWallRawImage.complete && userIceWallRawImage.naturalWidth > 0) {
    processWallSpriteImage('ice', userIceWallRawImage);
  }
}

if (userVolcanicWallRawImage) {
  userVolcanicWallRawImage.onload = () => processWallSpriteImage('volcanic', userVolcanicWallRawImage);
  userVolcanicWallRawImage.src = USER_VOLCANIC_WALL_SPRITE_SRC;
  if (userVolcanicWallRawImage.complete && userVolcanicWallRawImage.naturalWidth > 0) {
    processWallSpriteImage('volcanic', userVolcanicWallRawImage);
  }
}

if (userMossWallRawImage) {
  userMossWallRawImage.onload = () => processWallSpriteImage('moss', userMossWallRawImage);
  userMossWallRawImage.src = USER_MOSS_WALL_SPRITE_SRC;
  if (userMossWallRawImage.complete && userMossWallRawImage.naturalWidth > 0) {
    processWallSpriteImage('moss', userMossWallRawImage);
  }
}

if (userCoralWallRawImage) {
  userCoralWallRawImage.onload = () => processWallSpriteImage('coral', userCoralWallRawImage);
  userCoralWallRawImage.src = USER_CORAL_WALL_SPRITE_SRC;
  if (userCoralWallRawImage.complete && userCoralWallRawImage.naturalWidth > 0) {
    processWallSpriteImage('coral', userCoralWallRawImage);
  }
}

export function getDestructibleVariantIndex(_gx: number, _gy: number, mapSalt = 0): number {
  const normalized = Math.trunc(mapSalt) % DESTRUCTIBLE_VARIANT_COUNT;
  return normalized < 0 ? normalized + DESTRUCTIBLE_VARIANT_COUNT : normalized;
}

export function getDestructibleParticleColor(gx: number, gy: number, mapSalt = 0): string {
  const idx = getDestructibleVariantIndex(gx, gy, mapSalt);
  if (idx < 23) return '#b8793e';
  if (idx < 38) return '#d98a5b';
  if (idx < 44) return '#d6c3a5';
  if (idx === 50) return '#c86e4b';
  if (idx < 53) return '#8da27c';
  return '#5c9e49';
}

function drawDestructibleAtlasCell(
  ctx: CanvasRenderingContext2D,
  variantIndex: number,
  px: number,
  py: number,
  destW = TILE_SIZE,
  destH = TILE_SIZE,
  offsetX = 0,
  offsetY = 0
): boolean {
  if (DESTRUCTIBLES_ATLAS && DESTRUCTIBLES_ATLAS.complete && DESTRUCTIBLES_ATLAS.naturalWidth >= 768) {
    const col = variantIndex % 8;
    const row = Math.floor(variantIndex / 8);
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(
      DESTRUCTIBLES_ATLAS,
      col * 96,
      row * 96,
      96,
      96,
      Math.round(px + offsetX),
      Math.round(py + offsetY),
      destW,
      destH
    );
    ctx.restore();
    return true;
  }
  return false;
}


// Direct reference to the authored sprite sheet uploaded by the user:
// 4x4 grid (UP, DOWN, LEFT, RIGHT x 4 walk cycle animation frames).
export const USER_PLAYER_SPRITE_SRC = publicAsset('assets/aistudio/1796252942026_5d9efaf1.jpg');
export const USER_PLAYER_TRANSPARENT_SRC = publicAsset('assets/sprites/bomberman-user-sprite.png');
export const USER_PLAYER_ATLAS_48_SRC = publicAsset('assets/sprites/bomberman-walk-48.png');

let userPlayerSpriteCanvas: HTMLCanvasElement | null = null;
const userPlayerRawImage: HTMLImageElement | null =
  typeof Image !== 'undefined' ? new Image() : null;

if (userPlayerRawImage) {
  userPlayerRawImage.src = USER_PLAYER_SPRITE_SRC;
  userPlayerRawImage.onload = () => {
    try {
      const oc = document.createElement('canvas');
      oc.width = userPlayerRawImage.naturalWidth;
      oc.height = userPlayerRawImage.naturalHeight;
      const octx = oc.getContext('2d', { willReadFrequently: true });
      if (!octx) return;
      octx.drawImage(userPlayerRawImage, 0, 0);
      const imgData = octx.getImageData(0, 0, oc.width, oc.height);
      const d = imgData.data;
      // Chroma-key background slate around rgb(65, 68, 77) with distance threshold
      for (let i = 0; i < d.length; i += 4) {
        const dr = d[i] - 65;
        const dg = d[i + 1] - 68;
        const db = d[i + 2] - 77;
        if (dr * dr + dg * dg + db * db < 650) {
          d[i + 3] = 0;
        }
      }
      octx.putImageData(imgData, 0, 0);
      userPlayerSpriteCanvas = oc;
    } catch {
      // Ignored if canvas cross-origin or security restriction
    }
  };
}

const preprocessedSpriteSheet: HTMLImageElement | null =
  typeof Image !== 'undefined' ? new Image() : null;
if (preprocessedSpriteSheet) {
  preprocessedSpriteSheet.src = USER_PLAYER_TRANSPARENT_SRC;
}

const atlas48SpriteSheet: HTMLImageElement | null =
  typeof Image !== 'undefined' ? new Image() : null;
if (atlas48SpriteSheet) {
  atlas48SpriteSheet.src = USER_PLAYER_ATLAS_48_SRC;
}

interface MagentaKeyOptions {
  seedMinR?: number;
  seedMinB?: number;
  seedMaxG?: number;
  seedMinRG?: number;
  seedMinBG?: number;
  expandMinR?: number;
  expandMinB?: number;
  expandMaxG?: number;
  expandMinRG?: number;
  expandMinBG?: number;
  expandMaxRB?: number;
  fringeMaxRB?: number;
  fringePasses?: number;
}

function createMagentaKeyedCanvas(
  img: HTMLImageElement,
  opts: MagentaKeyOptions = {}
): HTMLCanvasElement | null {
  const W = img.naturalWidth;
  const H = img.naturalHeight;
  if (!W || !H) return null;
  const oc = document.createElement('canvas');
  oc.width = W;
  oc.height = H;
  const octx = oc.getContext('2d', { willReadFrequently: true });
  if (!octx) return null;
  octx.drawImage(img, 0, 0);
  return keyMagentaCanvas(oc, opts);
}

function keyMagentaCanvas(
  oc: HTMLCanvasElement,
  opts: MagentaKeyOptions = {}
): HTMLCanvasElement | null {
  const W = oc.width;
  const H = oc.height;
  if (!W || !H) return null;
  const octx = oc.getContext('2d', { willReadFrequently: true });
  if (!octx) return null;
  const imgData = octx.getImageData(0, 0, W, H);
  const d = imgData.data;
  const total = W * H;

  const seedMinR = opts.seedMinR ?? 210;
  const seedMinB = opts.seedMinB ?? 210;
  const seedMaxG = opts.seedMaxG ?? 50;
  const seedMinRG = opts.seedMinRG ?? 0;
  const seedMinBG = opts.seedMinBG ?? 0;

  const expandMinR = opts.expandMinR ?? 110;
  const expandMinB = opts.expandMinB ?? 110;
  const expandMaxG = opts.expandMaxG ?? 80;
  const expandMinRG = opts.expandMinRG ?? 65;
  const expandMinBG = opts.expandMinBG ?? 65;
  const expandMaxRB = opts.expandMaxRB ?? 70;
  const fringeMaxRB = opts.fringeMaxRB ?? 70;
  const fringePasses = opts.fringePasses ?? 2;

  // Flood-fill removal of neon magenta background & enclosed leg/ear gaps
  // while preserving interior pinkish/red sprite pixels.
  const isBg = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  for (let i = 0; i < total; i++) {
    const pi = i << 2;
    const r = d[pi];
    const g = d[pi + 1];
    const b = d[pi + 2];
    if (r >= seedMinR && b >= seedMinB && g <= seedMaxG && r - g >= seedMinRG && b - g >= seedMinBG) {
      isBg[i] = 1;
      queue[tail++] = i;
    }
  }

  const matchesExpand = (pi: number): boolean => {
    const r = d[pi];
    const g = d[pi + 1];
    const b = d[pi + 2];
    return (
      r > expandMinR &&
      b > expandMinB &&
      g < expandMaxG &&
      r - g > expandMinRG &&
      b - g > expandMinBG &&
      Math.abs(r - b) < expandMaxRB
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

  // Magenta fringe cleanup & edge despill on outline pixels touching transparency
  const toClear: number[] = [];
  for (let pass = 0; pass < fringePasses; pass++) {
    toClear.length = 0;
    for (let y = 0; y < H; y++) {
      const rowOff = y * W;
      for (let x = 0; x < W; x++) {
        const idx = rowOff + x;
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
        if (r > g + 35 && b > g + 30 && Math.abs(r - b) < fringeMaxRB && g < 100) {
          toClear.push(idx);
        } else if (b > r + 15 && b > g + 25 && r < 100) {
          d[pi] = Math.min(r, g + 8);
          d[pi + 2] = Math.min(b, g + 16);
        } else if (r > g + 20 && b > g + 20 && r < 150 && b < 150) {
          d[pi] = Math.min(r, g + 10);
          d[pi + 2] = Math.min(b, g + 14);
        }
      }
    }
    for (let k = 0; k < toClear.length; k++) {
      d[(toClear[k] << 2) + 3] = 0;
    }
  }

  octx.putImageData(imgData, 0, 0);
  return oc;
}

// Direct reference to the authored beast/pet sprite sheet uploaded by the user:
// 4x4 grid (DOWN, UP, LEFT, RIGHT x 4 walk cycle animation frames) on magenta background.
export const USER_BEAST_SPRITE_SRC = publicAsset('assets/aistudio/1796259845886_7d755031.jpg');

let userBeastSpriteCanvas: HTMLCanvasElement | null = null;
const userBeastRawImage: HTMLImageElement | null =
  typeof Image !== 'undefined' ? new Image() : null;

function processBeastSpriteImage(): void {
  if (!userBeastRawImage) return;
  try {
    userBeastSpriteCanvas = createMagentaKeyedCanvas(userBeastRawImage);
  } catch {
    // Ignored if canvas cross-origin or security restriction
  }
}

if (userBeastRawImage) {
  userBeastRawImage.onload = processBeastSpriteImage;
  userBeastRawImage.src = USER_BEAST_SPRITE_SRC;
  if (userBeastRawImage.complete && userBeastRawImage.naturalWidth > 0) {
    processBeastSpriteImage();
  }
}

// Direct reference to the authored mutant spider enemy sprite sheet uploaded by the user:
// 2048x2048 sheet (4 walk frames per row; Row 0 = DOWN, Row 2 = UP, Row 3 = RIGHT, Row 4 = LEFT)
// on neon magenta background.
let userSpiderSpriteCanvas: HTMLCanvasElement | null = null;
const userSpiderRawImage: HTMLImageElement | null =
  typeof Image !== 'undefined' ? new Image() : null;

function processSpiderSpriteImage(): void {
  if (!userSpiderRawImage) return;
  try {
    const keyed = createMagentaKeyedCanvas(userSpiderRawImage);
    if (!keyed) return;
    const W = keyed.width;
    const H = keyed.height;
    const sxScale = W / 2048;
    const syScale = H / 2048;

    // Mask out the 2px center overlap where Row 1's top abdomen tip touches Row 0's bottom edge
    const kctx = keyed.getContext('2d');
    if (kctx) {
      const clearY = Math.floor(458 * syScale);
      const clearH = Math.ceil(6 * syScale);
      const clearW = Math.round(192 * sxScale);
      const colW = W / 4;
      for (let col = 0; col < 4; col++) {
        kctx.clearRect(Math.round(col * colW + 160 * sxScale), clearY, clearW, clearH);
      }
    }

    // Repack the 4 directional rows (DOWN, UP, LEFT, RIGHT) into a clean 4x4 atlas
    const cellW = Math.round(512 * sxScale);
    const cellH = Math.round(440 * syScale);
    const bottomPad = Math.round(12 * syScale);
    const atlas = document.createElement('canvas');
    atlas.width = cellW * 4;
    atlas.height = cellH * 4;
    const actx = atlas.getContext('2d');
    if (!actx) {
      userSpiderSpriteCanvas = keyed;
      return;
    }

    const rowSlices: Array<{ sy: number; sh: number }> = [
      { sy: Math.round(50 * syScale), sh: Math.round(412 * syScale) },   // dstRow 0: DOWN (src row 0)
      { sy: Math.round(869 * syScale), sh: Math.round(340 * syScale) },  // dstRow 1: UP (src row 2)
      { sy: Math.round(1648 * syScale), sh: Math.round(350 * syScale) }, // dstRow 2: LEFT (src row 4)
      { sy: Math.round(1259 * syScale), sh: Math.round(349 * syScale) }, // dstRow 3: RIGHT (src row 3)
    ];

    for (let dstRow = 0; dstRow < 4; dstRow++) {
      const slice = rowSlices[dstRow];
      const dstY = dstRow * cellH + Math.max(0, cellH - bottomPad - slice.sh);
      for (let col = 0; col < 4; col++) {
        actx.drawImage(
          keyed,
          col * cellW,
          slice.sy,
          cellW,
          slice.sh,
          col * cellW,
          dstY,
          cellW,
          slice.sh
        );
      }
    }

    userSpiderSpriteCanvas = atlas;
  } catch {
    // Ignored if canvas cross-origin or security restriction
  }
}

if (userSpiderRawImage) {
  userSpiderRawImage.onload = processSpiderSpriteImage;
  userSpiderRawImage.src = USER_SPIDER_SPRITE_SRC;
  if (userSpiderRawImage.complete && userSpiderRawImage.naturalWidth > 0) {
    processSpiderSpriteImage();
  }
}

// Direct reference to the authored Mutant Mother Spider boss sprite sheet uploaded by the user:
// 2048x2048 sheet (2 rows x 4 frames) on neon magenta background.
// Row 0: [0] wide stance, [1] walk step, [2] claw slash A, [3] looming walk step
// Row 1: [4] poised stance, [5] horned rear-up roar/windup, [6] claw slash B, [7] poised stance
let userBossSpiderSpriteCanvas: HTMLCanvasElement | null = null;
const userBossSpiderRawImage: HTMLImageElement | null =
  typeof Image !== 'undefined' ? new Image() : null;

function processBossSpiderSpriteImage(): void {
  if (!userBossSpiderRawImage) return;
  try {
    const keyed = createMagentaKeyedCanvas(userBossSpiderRawImage, {
      seedMinR: 185,
      seedMinB: 140,
      seedMaxG: 80,
      seedMinRG: 115,
      seedMinBG: 75,
      expandMinR: 110,
      expandMinB: 95,
      expandMaxG: 95,
      expandMinRG: 55,
      expandMinBG: 45,
      expandMaxRB: 95,
      fringeMaxRB: 95,
      fringePasses: 3,
    });
    if (!keyed) return;
    const W = keyed.width;
    const H = keyed.height;
    const sxScale = W / 2048;
    const syScale = H / 2048;

    const dstCellSize = Math.round(560 * sxScale);
    const atlas = document.createElement('canvas');
    atlas.width = dstCellSize * 4;
    atlas.height = dstCellSize * 2;
    const actx = atlas.getContext('2d');
    if (!actx) {
      userBossSpiderSpriteCanvas = keyed;
      return;
    }

    // Per-frame source bounds & torso center X so every frame aligns cleanly on the body axis
    // and vertically shares the exact same carapace baseline.
    const rowsConfig: Array<{
      sy: number;
      sh: number;
      frames: Array<{ sx0: number; sx1: number; torsoCx: number }>;
    }> = [
      {
        sy: Math.round(115 * syScale),
        sh: Math.round(555 * syScale),
        frames: [
          { sx0: 0, sx1: Math.round(523 * sxScale), torsoCx: Math.round(270 * sxScale) },
          { sx0: Math.round(524 * sxScale), sx1: Math.round(1025 * sxScale), torsoCx: Math.round(777 * sxScale) },
          { sx0: Math.round(1025 * sxScale), sx1: Math.round(1526 * sxScale), torsoCx: Math.round(1273 * sxScale) },
          { sx0: Math.round(1526 * sxScale), sx1: W, torsoCx: Math.round(1779 * sxScale) },
        ],
      },
      {
        sy: Math.round(898 * syScale),
        sh: Math.round(555 * syScale),
        frames: [
          { sx0: 0, sx1: Math.round(517 * sxScale), torsoCx: Math.round(266 * sxScale) },
          { sx0: Math.round(517 * sxScale), sx1: Math.round(1022 * sxScale), torsoCx: Math.round(768 * sxScale) },
          { sx0: Math.round(1022 * sxScale), sx1: Math.round(1531 * sxScale), torsoCx: Math.round(1276 * sxScale) },
          { sx0: Math.round(1531 * sxScale), sx1: W, torsoCx: Math.round(1786 * sxScale) },
        ],
      },
    ];

    for (let r = 0; r < 2; r++) {
      const rowCfg = rowsConfig[r];
      for (let c = 0; c < 4; c++) {
        const f = rowCfg.frames[c];
        const sw = Math.max(1, f.sx1 - f.sx0);
        const torsoOffsetInSlice = f.torsoCx - f.sx0;
        const dstCellX = c * dstCellSize;
        const dstCellY = r * dstCellSize;
        const dstX = Math.round(dstCellX + dstCellSize / 2 - torsoOffsetInSlice);
        const dstY = Math.round(dstCellY + (dstCellSize - rowCfg.sh) / 2);

        actx.drawImage(
          keyed,
          f.sx0,
          rowCfg.sy,
          sw,
          rowCfg.sh,
          dstX,
          dstY,
          sw,
          rowCfg.sh
        );
      }
    }

    userBossSpiderSpriteCanvas = atlas;
  } catch {
    // Ignored if canvas cross-origin or security restriction
  }
}

if (userBossSpiderRawImage) {
  userBossSpiderRawImage.onload = processBossSpiderSpriteImage;
  userBossSpiderRawImage.src = USER_BOSS_SPIDER_SPRITE_SRC;
  if (userBossSpiderRawImage.complete && userBossSpiderRawImage.naturalWidth > 0) {
    processBossSpiderSpriteImage();
  }
}

function getOpaqueBounds(
  canvas: HTMLCanvasElement,
  sx: number,
  sy: number,
  sw: number,
  sh: number
): { minX: number; minY: number; maxX: number; maxY: number } | null {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  const cx = Math.max(0, Math.floor(sx));
  const cy = Math.max(0, Math.floor(sy));
  const cw = Math.max(1, Math.min(canvas.width - cx, Math.ceil(sw)));
  const ch = Math.max(1, Math.min(canvas.height - cy, Math.ceil(sh)));
  const d = ctx.getImageData(cx, cy, cw, ch).data;

  let minX = cw;
  let minY = ch;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < ch; y++) {
    const rowOff = y * cw;
    for (let x = 0; x < cw; x++) {
      if (d[((rowOff + x) << 2) + 3] > 24) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < minX || maxY < minY) return null;
  return {
    minX: cx + minX,
    minY: cy + minY,
    maxX: cx + maxX,
    maxY: cy + maxY,
  };
}

function buildNormalized4x4EnemyAtlas(
  rawImg: HTMLImageElement,
  verticalAlign: 'bottom' | 'center'
): HTMLCanvasElement | null {
  const keyed = createMagentaKeyedCanvas(rawImg, {
    seedMinR: 185,
    seedMinB: 150,
    seedMaxG: 80,
    expandMinR: 110,
    expandMinB: 100,
    expandMaxG: 90,
    expandMinRG: 55,
    expandMinBG: 50,
    expandMaxRB: 85,
    fringeMaxRB: 85,
    fringePasses: 2,
  });
  if (!keyed) return null;

  const srcCellW = keyed.width / 4;
  const srcCellH = keyed.height / 4;
  const dstCell = 160;
  const pad = 10;
  const maxDraw = dstCell - pad * 2;

  const atlas = document.createElement('canvas');
  atlas.width = dstCell * 4;
  atlas.height = dstCell * 4;
  const actx = atlas.getContext('2d');
  if (!actx) return keyed;
  actx.imageSmoothingEnabled = true;
  actx.imageSmoothingQuality = 'high';

  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      const bounds = getOpaqueBounds(
        keyed,
        c * srcCellW,
        r * srcCellH,
        srcCellW,
        srcCellH
      );
      if (!bounds) continue;
      const bw = bounds.maxX - bounds.minX + 1;
      const bh = bounds.maxY - bounds.minY + 1;
      const scale = Math.min(maxDraw / bw, maxDraw / bh);
      const dw = Math.max(1, Math.round(bw * scale));
      const dh = Math.max(1, Math.round(bh * scale));
      const dx = Math.round(c * dstCell + (dstCell - dw) / 2);
      const dy =
        verticalAlign === 'bottom'
          ? Math.round(r * dstCell + dstCell - pad - dh)
          : Math.round(r * dstCell + (dstCell - dh) / 2);

      actx.drawImage(keyed, bounds.minX, bounds.minY, bw, bh, dx, dy, dw, dh);
    }
  }
  return atlas;
}

let userWingedEnemyCanvas: HTMLCanvasElement | null = null;
let userBeetleEnemyCanvas: HTMLCanvasElement | null = null;
let userDeathEchoCanvas: HTMLCanvasElement | null = null;
const enemyBiomeAtlasCache = new Map<string, HTMLCanvasElement>();

const userWingedEnemyRawImage: HTMLImageElement | null =
  typeof Image !== 'undefined' ? new Image() : null;
if (userWingedEnemyRawImage) {
  const process = () => {
    try {
      userWingedEnemyCanvas = buildNormalized4x4EnemyAtlas(userWingedEnemyRawImage, 'center');
      enemyBiomeAtlasCache.clear();
    } catch {
      // Ignore canvas security restrictions
    }
  };
  userWingedEnemyRawImage.onload = process;
  userWingedEnemyRawImage.src = USER_WINGED_ENEMY_SPRITE_SRC;
  if (userWingedEnemyRawImage.complete && userWingedEnemyRawImage.naturalWidth > 0) {
    process();
  }
}

const userBeetleEnemyRawImage: HTMLImageElement | null =
  typeof Image !== 'undefined' ? new Image() : null;
if (userBeetleEnemyRawImage) {
  const process = () => {
    try {
      userBeetleEnemyCanvas = buildNormalized4x4EnemyAtlas(userBeetleEnemyRawImage, 'bottom');
      enemyBiomeAtlasCache.clear();
    } catch {
      // Ignore canvas security restrictions
    }
  };
  userBeetleEnemyRawImage.onload = process;
  userBeetleEnemyRawImage.src = USER_BEETLE_SPRITE_SRC;
  if (userBeetleEnemyRawImage.complete && userBeetleEnemyRawImage.naturalWidth > 0) {
    process();
  }
}

const userDeathEchoRawImage: HTMLImageElement | null =
  typeof Image !== 'undefined' ? new Image() : null;
if (userDeathEchoRawImage) {
  const process = () => {
    try {
      const c = document.createElement('canvas');
      c.width = userDeathEchoRawImage.naturalWidth || 192;
      c.height = userDeathEchoRawImage.naturalHeight || 192;
      const ctx = c.getContext('2d');
      if (ctx) {
        ctx.drawImage(userDeathEchoRawImage, 0, 0);
        userDeathEchoCanvas = c;
        enemyBiomeAtlasCache.clear();
      }
    } catch {
      // Ignore canvas security restrictions
    }
  };
  userDeathEchoRawImage.onload = process;
  userDeathEchoRawImage.src = USER_DEATH_ECHO_ATLAS_48_SRC;
  if (userDeathEchoRawImage.complete && userDeathEchoRawImage.naturalWidth > 0) {
    process();
  }
}

function getBiomeTintedEnemyAtlas(
  type: EnemyTypeId,
  theme: WallThemeId = 'stone'
): HTMLCanvasElement | null {
  const base =
    type === 'VOLADOR'
      ? userWingedEnemyCanvas
      : type === 'ESCARABAJO'
        ? userBeetleEnemyCanvas
        : type === 'DEATH_ECHO'
          ? userDeathEchoCanvas
          : userSpiderSpriteCanvas;
  if (!base) return null;

  if (type === 'ARANA') return base;
  if (type === 'VOLADOR' && theme === 'ice') return base;
  if (type === 'ESCARABAJO' && theme === 'stone') return base;

  const key = `${type}:${theme}`;
  const cached = enemyBiomeAtlasCache.get(key);
  if (cached) return cached;

  const out = document.createElement('canvas');
  out.width = base.width;
  out.height = base.height;
  const ctx = out.getContext('2d', { willReadFrequently: true });
  if (!ctx) return base;
  ctx.drawImage(base, 0, 0);
  const imgData = ctx.getImageData(0, 0, out.width, out.height);
  const d = imgData.data;

  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] === 0) continue;
    const r = d[i];
    const g = d[i + 1];
    const b = d[i + 2];

    if (type === 'DEATH_ECHO') {
      // Dark phantom shadow grading: keep dark outlines black/crimson, tint mid-light shell per biome
      if (theme === 'ice') {
        d[i] = Math.round(r * 0.35 + 14);
        d[i + 1] = Math.round(g * 0.72 + 28);
        d[i + 2] = Math.min(255, Math.round(b * 0.96 + 44));
      } else if (theme === 'volcanic') {
        d[i] = Math.min(255, Math.round(r * 0.88 + 38));
        d[i + 1] = Math.round(g * 0.28 + 10);
        d[i + 2] = Math.round(b * 0.32 + 16);
      } else if (theme === 'moss') {
        d[i] = Math.round(r * 0.42 + 18);
        d[i + 1] = Math.min(255, Math.round(g * 0.86 + 26));
        d[i + 2] = Math.round(b * 0.48 + 20);
      } else {
        // Dark obsidian/violet shade
        d[i] = Math.round(r * 0.56 + 20);
        d[i + 1] = Math.round(g * 0.34 + 12);
        d[i + 2] = Math.min(255, Math.round(b * 0.88 + 38));
      }
    } else if (type === 'VOLADOR') {
      if (theme === 'moss') {
        d[i] = Math.round(r * 0.65);
        d[i + 1] = Math.min(255, Math.round(b * 0.94 + g * 0.22));
        d[i + 2] = Math.round(g * 0.55);
      } else if (theme === 'coral') {
        d[i] = Math.min(255, Math.round(r * 0.95 + 32));
        d[i + 1] = Math.min(255, Math.round(g * 0.92 + 12));
        d[i + 2] = Math.round(b * 0.82);
      } else if (theme === 'volcanic') {
        d[i] = Math.min(255, Math.round(b * 0.96 + 28));
        d[i + 1] = Math.round(g * 0.66);
        d[i + 2] = Math.round(r * 0.42);
      } else {
        d[i] = Math.round(r * 0.85);
        d[i + 1] = Math.round(g * 0.95);
        d[i + 2] = Math.min(255, Math.round(b * 1.05));
      }
    } else if (type === 'ESCARABAJO') {
      if (theme === 'volcanic') {
        d[i] = Math.min(255, Math.round(r * 1.24 + 18));
        d[i + 1] = Math.round(g * 0.72);
        d[i + 2] = Math.round(b * 0.55);
      } else if (theme === 'moss') {
        d[i] = Math.round(r * 0.82);
        d[i + 1] = Math.min(255, Math.round(g * 1.12 + 14));
        d[i + 2] = Math.round(b * 0.65);
      } else if (theme === 'coral') {
        d[i] = Math.min(255, Math.round(r * 1.08 + 18));
        d[i + 1] = Math.min(255, Math.round(g * 0.98 + 10));
        d[i + 2] = Math.round(b * 0.92);
      } else if (theme === 'ice') {
        d[i] = Math.round(r * 0.78);
        d[i + 1] = Math.min(255, Math.round(g * 1.02 + 10));
        d[i + 2] = Math.min(255, Math.round(b * 1.2 + 20));
      }
    }
  }

  ctx.putImageData(imgData, 0, 0);
  enemyBiomeAtlasCache.set(key, out);
  return out;
}

const biomeBossCanvases: Partial<Record<BossTypeId, HTMLCanvasElement>> = {};

function findVerticalInkSegment(
  canvas: HTMLCanvasElement,
  sx0: number,
  sx1: number,
  yStart: number,
  yLimit: number
): { minX: number; minY: number; maxX: number; maxY: number } | null {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  const x0 = Math.max(0, Math.floor(sx0));
  const x1 = Math.min(canvas.width - 1, Math.ceil(sx1));
  const w = Math.max(1, x1 - x0 + 1);
  const y0 = Math.max(0, Math.floor(yStart));
  const y1 = Math.min(canvas.height - 1, Math.floor(yLimit));
  const h = Math.max(1, y1 - y0 + 1);
  const d = ctx.getImageData(x0, y0, w, h).data;

  const rowCounts = new Uint16Array(h);
  for (let y = 0; y < h; y++) {
    let count = 0;
    const rowOff = y * w;
    for (let x = 0; x < w; x++) {
      if (d[((rowOff + x) << 2) + 3] > 28) count++;
    }
    rowCounts[y] = count;
  }

  let segTop = -1;
  for (let y = 0; y < h; y++) {
    if (rowCounts[y] > 4) {
      segTop = y;
      break;
    }
  }
  if (segTop < 0) return null;

  const minSpriteH = Math.round(canvas.height * 0.16);
  const maxSpriteH = Math.round(canvas.height * 0.36);
  let segBot = Math.min(h - 1, segTop + maxSpriteH);

  // Stop at the clean gap row after the sprite body
  for (let y = segTop + minSpriteH; y < Math.min(h, segTop + maxSpriteH + 16); y++) {
    if (rowCounts[y] <= 3) {
      segBot = y - 1;
      break;
    }
  }

  // If no zero-ink gap was found in an unusually tall slice, split at minimum-ink waist
  if (segBot - segTop >= maxSpriteH - 2 && segTop + minSpriteH < h - 10) {
    let bestY = segBot;
    let bestInk = 0xffff;
    const searchEnd = Math.min(h - 1, segTop + maxSpriteH);
    for (let y = segTop + minSpriteH; y <= searchEnd; y++) {
      if (rowCounts[y] < bestInk) {
        bestInk = rowCounts[y];
        bestY = y;
      }
    }
    if (bestInk < w * 0.12) {
      segBot = bestY;
    }
  }

  return getOpaqueBounds(canvas, x0, y0 + segTop, w, Math.max(1, segBot - segTop + 1));
}

function buildNormalizedBoss4x2Atlas(
  bossType: Exclude<BossTypeId, 'BOSS_ARANA'>,
  rawImg: HTMLImageElement
): HTMLCanvasElement | null {
  const keyed = createMagentaKeyedCanvas(rawImg, {
    seedMinR: 185,
    seedMinB: 145,
    seedMaxG: 80,
    seedMinRG: 105,
    seedMinBG: 70,
    expandMinR: 110,
    expandMinB: 95,
    expandMaxG: 90,
    expandMinRG: 50,
    expandMinBG: 45,
    expandMaxRB: 90,
    fringeMaxRB: 90,
    fringePasses: 2,
  });
  if (!keyed) return null;

  const W = keyed.width;
  const H = keyed.height;
  const dstCell = 280;
  const pad = 16;
  const maxDraw = dstCell - pad * 2;

  const atlas = document.createElement('canvas');
  atlas.width = dstCell * 4;
  atlas.height = dstCell * 2;
  const actx = atlas.getContext('2d');
  if (!actx) return keyed;
  actx.imageSmoothingEnabled = true;
  actx.imageSmoothingQuality = 'high';

  const boxes: Array<{ minX: number; minY: number; maxX: number; maxY: number } | null> = [];

  if (bossType === 'BOSS_VOLCAN') {
    const colW = W / 4;
    const splitY = Math.round(H * 0.48);
    for (let c = 0; c < 4; c++) {
      boxes.push(getOpaqueBounds(keyed, c * colW, 0, colW, splitY));
    }
    for (let c = 0; c < 4; c++) {
      boxes.push(getOpaqueBounds(keyed, c * colW, splitY, colW, H - splitY));
    }
  } else if (bossType === 'BOSS_CORAL') {
    // Source is 4 rows x 2 cols; flatten [r*2 + c] -> 8 canonical frames matching selectBossSpiderFrame
    const colW = W / 2;
    const rowH = H / 4;
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 2; c++) {
        boxes.push(getOpaqueBounds(keyed, c * colW, r * rowH, colW, rowH));
      }
    }
  } else if (bossType === 'BOSS_MUSGO') {
    // Source is 4 rows x 4 cols; pick 8 canonical combat poses (idle, walk, sweep, stride, guard, roar, lunge, stride)
    const colW = W / 4;
    const rowH = H / 4;
    const picks: ReadonlyArray<[number, number]> = [
      [0, 0], [0, 1], [0, 2], [0, 3],
      [1, 0], [1, 1], [1, 2], [1, 3],
    ];
    for (const [r, c] of picks) {
      boxes.push(getOpaqueBounds(keyed, c * colW, r * rowH, colW, rowH));
    }
  } else if (bossType === 'BOSS_HIELO') {
    // Top row [0..3], then upper segment of lower zone [4..7]
    const colW = W / 4;
    const topCutoff = Math.round(H * 0.34);
    for (let c = 0; c < 4; c++) {
      boxes.push(getOpaqueBounds(keyed, c * colW, 0, colW, topCutoff));
    }
    for (let c = 0; c < 4; c++) {
      boxes.push(findVerticalInkSegment(keyed, c * colW, (c + 1) * colW - 1, topCutoff, H - 1));
    }
  }

  for (let i = 0; i < 8; i++) {
    const b = boxes[i];
    if (!b) continue;
    const bw = b.maxX - b.minX + 1;
    const bh = b.maxY - b.minY + 1;
    const scale = Math.min(maxDraw / bw, maxDraw / bh);
    const dw = Math.max(1, Math.round(bw * scale));
    const dh = Math.max(1, Math.round(bh * scale));
    const col = i % 4;
    const row = Math.floor(i / 4);
    const dx = Math.round(col * dstCell + (dstCell - dw) / 2);
    const dy = Math.round(row * dstCell + dstCell - pad - dh);
    actx.drawImage(keyed, b.minX, b.minY, bw, bh, dx, dy, dw, dh);
  }

  return atlas;
}

const BOSS_SHEET_SOURCES: ReadonlyArray<{
  bossType: Exclude<BossTypeId, 'BOSS_ARANA'>;
  src: string;
}> = [
  { bossType: 'BOSS_HIELO', src: USER_BOSS_ICE_SPRITE_SRC },
  { bossType: 'BOSS_VOLCAN', src: USER_BOSS_MAGMA_SPRITE_SRC },
  { bossType: 'BOSS_MUSGO', src: USER_BOSS_MOSS_SPRITE_SRC },
  { bossType: 'BOSS_CORAL', src: USER_BOSS_CORAL_SPRITE_SRC },
];

if (typeof Image !== 'undefined') {
  for (const entry of BOSS_SHEET_SOURCES) {
    const img = new Image();
    const process = () => {
      try {
        const atlas = buildNormalizedBoss4x2Atlas(entry.bossType, img);
        if (atlas) {
          biomeBossCanvases[entry.bossType] = atlas;
        }
      } catch {
        // Ignore cross-origin or decode error
      }
    };
    img.onload = process;
    img.src = entry.src;
    if (img.complete && img.naturalWidth > 0) {
      process();
    }
  }
}

// Direct reference to the authored 3-phase stone vent trampoline sprite sheet:
// [0] Normal (dormant basin), [1] Charging (glowing embers & wisps), [2] Launching (steam column eruption)
let userTrampolineSpriteCanvas: HTMLCanvasElement | null = null;
const userTrampolineRawImage: HTMLImageElement | null =
  typeof Image !== 'undefined' ? new Image() : null;

function processTrampolineSpriteImage(): void {
  if (!userTrampolineRawImage) return;
  try {
    const W = userTrampolineRawImage.naturalWidth;
    const H = userTrampolineRawImage.naturalHeight;
    if (!W || !H) return;

    const sxScale = W / 2816;
    const syScale = H / 1536;

    const cellW = Math.max(1, Math.round(500 * sxScale));
    const cellH = Math.max(1, Math.round(800 * syScale));
    const srcY = Math.round(310 * syScale);
    const basinCenters = [486, 1412.5, 2335];

    const atlas = document.createElement('canvas');
    atlas.width = cellW * 3;
    atlas.height = cellH;
    const actx = atlas.getContext('2d', { willReadFrequently: true });
    if (!actx) return;

    const cellCanvas = document.createElement('canvas');
    cellCanvas.width = cellW;
    cellCanvas.height = cellH;
    const cctx = cellCanvas.getContext('2d', { willReadFrequently: true });
    if (!cctx) return;

    const stoneTopLocalY = Math.round(525 * syScale);
    const total = cellW * cellH;
    const isBg = new Uint8Array(total);
    const queue = new Int32Array(total);

    for (let frame = 0; frame < 3; frame++) {
      const srcX = Math.max(0, Math.round((basinCenters[frame] - 250) * sxScale));
      cctx.clearRect(0, 0, cellW, cellH);
      cctx.drawImage(
        userTrampolineRawImage,
        srcX,
        srcY,
        cellW,
        cellH,
        0,
        0,
        cellW,
        cellH
      );

      const imgData = cctx.getImageData(0, 0, cellW, cellH);
      const d = imgData.data;
      const bgR = d[0];
      const bgG = d[1];
      const bgB = d[2];

      const isNeutralBg = (pi: number, tol: number, chroma: number): boolean => {
        const r = d[pi];
        const g = d[pi + 1];
        const b = d[pi + 2];
        const maxC = r > g ? (r > b ? r : b) : (g > b ? g : b);
        const minC = r < g ? (r < b ? r : b) : (g < b ? g : b);
        return (
          Math.abs(r - bgR) <= tol &&
          Math.abs(g - bgG) <= tol &&
          Math.abs(b - bgB) <= tol &&
          maxC - minC <= chroma
        );
      };

      isBg.fill(0);
      let head = 0;
      let tail = 0;

      // Seed flood-fill from cell edges
      for (let x = 0; x < cellW; x++) {
        const topIdx = x;
        if (!isBg[topIdx] && isNeutralBg(topIdx << 2, 10, 7)) {
          isBg[topIdx] = 1;
          queue[tail++] = topIdx;
        }
        const botIdx = (cellH - 1) * cellW + x;
        if (!isBg[botIdx] && isNeutralBg(botIdx << 2, 10, 7)) {
          isBg[botIdx] = 1;
          queue[tail++] = botIdx;
        }
      }
      for (let y = 0; y < cellH; y++) {
        const leftIdx = y * cellW;
        if (!isBg[leftIdx] && isNeutralBg(leftIdx << 2, 10, 7)) {
          isBg[leftIdx] = 1;
          queue[tail++] = leftIdx;
        }
        const rightIdx = y * cellW + (cellW - 1);
        if (!isBg[rightIdx] && isNeutralBg(rightIdx << 2, 10, 7)) {
          isBg[rightIdx] = 1;
          queue[tail++] = rightIdx;
        }
      }

      // Also seed enclosed gray gaps inside smoke curls above the stone basin
      for (let y = 0; y < stoneTopLocalY; y++) {
        const rowOff = y * cellW;
        for (let x = 0; x < cellW; x++) {
          const idx = rowOff + x;
          if (!isBg[idx] && isNeutralBg(idx << 2, 8, 5)) {
            isBg[idx] = 1;
            queue[tail++] = idx;
          }
        }
      }

      while (head < tail) {
        const idx = queue[head++];
        const x = idx % cellW;
        const y = (idx - x) / cellW;

        if (x > 0) {
          const ni = idx - 1;
          if (!isBg[ni] && isNeutralBg(ni << 2, 10, 7)) {
            isBg[ni] = 1;
            queue[tail++] = ni;
          }
        }
        if (x + 1 < cellW) {
          const ni = idx + 1;
          if (!isBg[ni] && isNeutralBg(ni << 2, 10, 7)) {
            isBg[ni] = 1;
            queue[tail++] = ni;
          }
        }
        if (y > 0) {
          const ni = idx - cellW;
          if (!isBg[ni] && isNeutralBg(ni << 2, 10, 7)) {
            isBg[ni] = 1;
            queue[tail++] = ni;
          }
        }
        if (y + 1 < cellH) {
          const ni = idx + cellW;
          if (!isBg[ni] && isNeutralBg(ni << 2, 10, 7)) {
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

      // Soften 1px gray fringe touching transparent regions so smoke wisps blend cleanly
      for (let y = 1; y < cellH - 1; y++) {
        const rowOff = y * cellW;
        for (let x = 1; x < cellW - 1; x++) {
          const idx = rowOff + x;
          const pi = idx << 2;
          if (d[pi + 3] === 0) continue;
          const adjBg =
            d[((idx - 1) << 2) + 3] === 0 ||
            d[((idx + 1) << 2) + 3] === 0 ||
            d[((idx - cellW) << 2) + 3] === 0 ||
            d[((idx + cellW) << 2) + 3] === 0;
          if (!adjBg) continue;

          const r = d[pi];
          const g = d[pi + 1];
          const b = d[pi + 2];
          const dist = Math.max(Math.abs(r - bgR), Math.abs(g - bgG), Math.abs(b - bgB));
          const maxC = r > g ? (r > b ? r : b) : (g > b ? g : b);
          const minC = r < g ? (r < b ? r : b) : (g < b ? g : b);
          const chroma = maxC - minC;
          if (dist <= 16 && chroma <= 12) {
            d[pi + 3] = Math.round((dist / 16) * 210);
          }
        }
      }

      cctx.putImageData(imgData, 0, 0);
      actx.drawImage(cellCanvas, frame * cellW, 0);
    }

    userTrampolineSpriteCanvas = atlas;
  } catch {
    // Ignored if canvas cross-origin or security restriction
  }
}

if (userTrampolineRawImage) {
  userTrampolineRawImage.onload = processTrampolineSpriteImage;
  userTrampolineRawImage.src = USER_TRAMPOLINE_SPRITE_SRC;
  if (userTrampolineRawImage.complete && userTrampolineRawImage.naturalWidth > 0) {
    processTrampolineSpriteImage();
  }
}

export const USER_BOMB_SPRITE_SRC = publicAsset('assets/aistudio/1796313637703_f5118bf1.jpg');

interface BombSpriteFrame {
  canvas: HTMLCanvasElement;
  anchorX: number;
  anchorY: number;
  diam: number;
  nozzleX?: number;
  nozzleY?: number;
}

interface BombSpriteAtlas {
  bodies: BombSpriteFrame[];
  fuses: BombSpriteFrame[];
  thrown: BombSpriteFrame[];
  sliding: BombSpriteFrame[];
}

let userBombAtlas: BombSpriteAtlas | null = null;
const userBombRawImage: HTMLImageElement | null =
  typeof Image !== 'undefined' ? new Image() : null;

function cropAndKeyBombCell(
  img: HTMLImageElement,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  sxScale: number,
  syScale: number
): HTMLCanvasElement | null {
  const sx = Math.round(x0 * sxScale);
  const sy = Math.round(y0 * syScale);
  const sw = Math.max(1, Math.round((x1 - x0 + 1) * sxScale));
  const sh = Math.max(1, Math.round((y1 - y0 + 1) * syScale));
  const cell = document.createElement('canvas');
  cell.width = sw;
  cell.height = sh;
  const cctx = cell.getContext('2d', { willReadFrequently: true });
  if (!cctx) return null;
  cctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
  return keyMagentaCanvas(cell, {
    seedMinR: 205,
    seedMinB: 205,
    seedMaxG: 55,
    expandMinR: 115,
    expandMinB: 115,
    expandMaxG: 80,
    expandMinRG: 60,
    expandMinBG: 60,
    expandMaxRB: 75,
    fringeMaxRB: 75,
    fringePasses: 2,
  });
}

function processBombSpriteImage(): void {
  if (!userBombRawImage) return;
  try {
    const W = userBombRawImage.naturalWidth;
    const H = userBombRawImage.naturalHeight;
    if (!W || !H) return;
    const sxScale = W / 2816;
    const syScale = H / 1536;

    // Exact interior cell bounds inside the 4x7 purple grid divider lines (2816x1536 reference)
    const cols: ReadonlyArray<[number, number]> = [
      [11, 397],
      [413, 796],
      [811, 1190],
      [1205, 1578],
      [1593, 1990],
      [2005, 2402],
      [2418, 2804],
    ];
    const rows: ReadonlyArray<[number, number]> = [
      [6, 376],
      [391, 760],
      [775, 1142],
      [1157, 1528],
    ];

    const extract = (
      r: number,
      c: number,
      anchorX: number,
      anchorY: number,
      diam: number,
      nozzleX?: number,
      nozzleY?: number
    ): BombSpriteFrame | null => {
      const [x0, x1] = cols[c];
      const [y0, y1] = rows[r];
      const canvas = cropAndKeyBombCell(userBombRawImage, x0, y0, x1, y1, sxScale, syScale);
      if (!canvas) return null;
      return {
        canvas,
        anchorX: anchorX * sxScale,
        anchorY: anchorY * syScale,
        diam: diam * sxScale,
        nozzleX: nozzleX !== undefined ? nozzleX * sxScale : undefined,
        nozzleY: nozzleY !== undefined ? nozzleY * syScale : undefined,
      };
    };

    // Row 0, Cols 0..1: Base bomb bodies (unlit spheres + top nozzle)
    const bodies = [
      extract(0, 0, 193.5, 198, 242, 193.5, 61),
      extract(0, 1, 191.5, 198, 242, 190.5, 61),
    ].filter((f): f is BombSpriteFrame => f !== null);

    // Row 0 (Cols 2..6) + Row 1 (Cols 1..6): 11 progressive fuse frames anchored at stem base
    const fuses = [
      extract(0, 2, 136.5, 297, 242),
      extract(0, 3, 144.0, 297, 242),
      extract(0, 4, 162.0, 297, 242),
      extract(0, 5, 162.5, 297, 242),
      extract(0, 6, 158.5, 297, 242),
      extract(1, 1, 158.5, 296, 242),
      extract(1, 2, 156.0, 294, 242),
      extract(1, 3, 157.0, 294, 242),
      extract(1, 4, 173.5, 294, 242),
      extract(1, 5, 171.5, 294, 242),
      extract(1, 6, 168.0, 294, 242),
    ].filter((f): f is BombSpriteFrame => f !== null);

    // Row 2 (Cols 1..6): 6 airborne THROWN frames with sweeping fire trail
    const thrown = [
      extract(2, 1, 132.5, 211, 144),
      extract(2, 2, 130.0, 181, 145),
      extract(2, 3, 130.5, 131, 144),
      extract(2, 4, 133.5, 141, 146),
      extract(2, 5, 255.5, 181, 146),
      extract(2, 6, 217.5, 181, 144),
    ].filter((f): f is BombSpriteFrame => f !== null);

    // Row 3 (Cols 1..6): SLIDING / rolling frames with ground dust & sparks
    const sliding = [
      extract(3, 1, 179.0, 238, 164),
      extract(3, 2, 197.0, 208, 175),
      extract(3, 3, 184.5, 208, 176),
      extract(3, 4, 221.0, 208, 169),
      extract(3, 5, 222.5, 208, 172),
      extract(3, 6, 217.5, 208, 168),
    ].filter((f): f is BombSpriteFrame => f !== null);

    if (bodies.length > 0 && fuses.length > 0) {
      userBombAtlas = { bodies, fuses, thrown, sliding };
    }
  } catch {
    // Ignored if canvas cross-origin or security restriction
  }
}

if (userBombRawImage) {
  userBombRawImage.onload = processBombSpriteImage;
  userBombRawImage.src = USER_BOMB_SPRITE_SRC;
  if (userBombRawImage.complete && userBombRawImage.naturalWidth > 0) {
    processBombSpriteImage();
  }
}

/**
 * Row mapping matching the uploaded Bomberman sprite sheet:
 * Row 0: Facing UP (back view)
 * Row 1: Facing DOWN (front view)
 * Row 2: Facing LEFT
 * Row 3: Facing RIGHT
 */
export function getPlayerSpriteRow(dir: Direction): number {
  switch (dir) {
    case 'up': return 0;
    case 'down': return 1;
    case 'left': return 2;
    case 'right': return 3;
  }
}

/**
 * Renders the exact Bomberman sprite provided by the user, preserving authentic
 * pixel-art proportions, walk cycle frames, and directional stances.
 */
export function drawAuthenticPlayerSprite(
  ctx: CanvasRenderingContext2D,
  cx: number,
  feetBaseY: number,
  dir: Direction,
  walkCycle: number,
  isMoving: boolean,
  alpha = 1,
  hitFlash = false
): void {
  const row = getPlayerSpriteRow(dir);
  const frame = isMoving ? (Math.floor(walkCycle * 1.3) % 4 + 4) % 4 : 0;

  // Authentic character sprite dimensions:
  // Tile size is 48; Bomberman is 38px wide by 50px tall (proportional to 336x438 source)
  const destW = 38;
  const destH = 50;
  const destX = Math.round(cx - destW / 2);
  const destY = Math.round(feetBaseY - destH);

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  if (alpha < 1) {
    ctx.globalAlpha = Math.max(0, Math.min(1, ctx.globalAlpha * alpha));
  }
  if (hitFlash) {
    ctx.filter = 'brightness(2.2) contrast(1.1)';
  }

  // Prefer the compact 4x4 atlas: its 48x48 cells avoid assumptions about
  // crop offsets in the original high-resolution upload.
  let drawn = false;
  // Both user-authored PNG exports are 192x192 (a 4x4 grid of 48px cells).
  // The transparent PNG was previously rejected because this branch incorrectly
  // expected the dimensions of the original 2400x1792 JPG.
  const compactSpriteSheet =
    atlas48SpriteSheet &&
    atlas48SpriteSheet.complete &&
    atlas48SpriteSheet.naturalWidth === 192 &&
    atlas48SpriteSheet.naturalHeight === 192
      ? atlas48SpriteSheet
      : preprocessedSpriteSheet &&
        preprocessedSpriteSheet.complete &&
        preprocessedSpriteSheet.naturalWidth === 192 &&
        preprocessedSpriteSheet.naturalHeight === 192
        ? preprocessedSpriteSheet
        : null;

  if (compactSpriteSheet) {
    const sourceX = frame * 48;
    const sourceY = row * 48;
    ctx.drawImage(
      compactSpriteSheet,
      sourceX, sourceY, 48, 48,
      Math.round(cx - 24), Math.round(feetBaseY - 48), 48, 48
    );
    drawn = true;
  }

  // High-resolution fallback for builds where the compact atlas is unavailable.
  const hiResSource: CanvasImageSource | null =
    userPlayerSpriteCanvas ??
    null;

  if (!drawn && hiResSource) {
    ctx.drawImage(
      hiResSource,
      frame * 600 + 132, row * 448 + 8, 336, 438,
      destX, destY, destW, destH
    );
    drawn = true;
  }

  if (
    !drawn &&
    userPlayerRawImage &&
    userPlayerRawImage.complete &&
    userPlayerRawImage.naturalWidth === 2400 &&
    userPlayerRawImage.naturalHeight === 1792
  ) {
    ctx.drawImage(
      userPlayerRawImage,
      frame * 600 + 132, row * 448 + 8, 336, 438,
      destX, destY, destW, destH
    );
    drawn = true;
  }

  // The authored sprite sheet is the only player appearance.
  // Do not silently replace it with the old geometric/vector rig while assets load
  // or when a path is broken: that made the game show a different character.
  // If the image is not ready yet, skip this frame and draw it on the next render.

  ctx.restore();
}


function tileHash(gx: number, gy: number, salt = 0): number {
  let h = (
    Math.imul(gx + 127, 73856093) ^
    Math.imul(gy + 311, 19349663) ^
    Math.imul(salt + 17, 83492791)
  ) >>> 0;
  h ^= h >>> 13;
  h = Math.imul(h, 1274126177);
  return (h ^ (h >>> 16)) >>> 0;
}

export function drawRoundedRect(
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

export function drawFloorTile2D(
  ctx: CanvasRenderingContext2D,
  gx: number,
  gy: number,
  px: number,
  py: number,
  pal: BaseArenaPalette = CLASSIC_ARENA_PALETTE,
  wallTheme: WallThemeId = 'stone'
): void {
  const floorAtlas = getBiomeGrassAtlas(wallTheme);
  if (floorAtlas) {
    const modX = ((gx % 4) + 4) % 4;
    const col = modX < 2 ? modX : 3 - modX;
    const flipX = modX >= 2;
    const row = ((gy % 2) + 2) % 2;

    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    if (flipX) {
      ctx.translate(Math.round(px) + TILE_SIZE, Math.round(py));
      ctx.scale(-1, 1);
      ctx.drawImage(floorAtlas, col * 96, row * 96, 96, 96, 0, 0, TILE_SIZE, TILE_SIZE);
    } else {
      ctx.drawImage(
        floorAtlas,
        col * 96,
        row * 96,
        96,
        96,
        Math.round(px),
        Math.round(py),
        TILE_SIZE,
        TILE_SIZE
      );
    }
    ctx.restore();
    return;
  }

  // Minimal solid base while the grass sprite decodes on the first frame
  ctx.fillStyle = getWorldBiomeByTheme(wallTheme).backdropColor || pal.floorA;
  ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
}

export function drawDirtTile2D(
  ctx: CanvasRenderingContext2D,
  gx: number,
  gy: number,
  px: number,
  py: number
): void {
  const destW = 58;
  const destH = 54;
  const cx = Math.round(px + TILE_SIZE / 2);
  const cy = Math.round(py + TILE_SIZE / 2);
  const flipX = (tileHash(gx, gy, 91) & 1) === 1;

  if (userDirtTileCanvas) {
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.translate(cx, cy);
    if (flipX) {
      ctx.scale(-1, 1);
    }
    ctx.drawImage(
      userDirtTileCanvas,
      0,
      0,
      userDirtTileCanvas.width,
      userDirtTileCanvas.height,
      -Math.round(destW / 2),
      -Math.round(destH / 2),
      destW,
      destH
    );
    ctx.restore();
    return;
  }

  // Minimal fallback while the dirt sprite decodes on the first frame
  ctx.save();
  ctx.fillStyle = '#5c4028';
  drawRoundedRect(ctx, px + 2, py + 2, TILE_SIZE - 4, TILE_SIZE - 4, 8);
  ctx.fill();
  ctx.restore();
}

function drawWallPieceCentered(
  ctx: CanvasRenderingContext2D,
  piece: HTMLCanvasElement,
  px: number,
  py: number,
  destW = TILE_SIZE,
  destH = TILE_SIZE,
  offsetX = 0,
  offsetY = 0
): void {
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(
    piece,
    0,
    0,
    piece.width,
    piece.height,
    Math.round(px + (TILE_SIZE - destW) / 2 + offsetX),
    Math.round(py + (TILE_SIZE - destH) / 2 + offsetY),
    Math.round(destW),
    Math.round(destH)
  );
  ctx.restore();
}

export function drawWallTile2D(
  ctx: CanvasRenderingContext2D,
  gx: number,
  gy: number,
  px: number,
  py: number,
  _pal: BaseArenaPalette = CLASSIC_ARENA_PALETTE,
  tiles?: TileType[][],
  wallTheme: WallThemeId = 'stone'
): void {
  const seed = tileHash(gx, gy, 71);
  const hasN = tiles ? tiles[gy - 1]?.[gx] === TileType.WALL : false;
  const hasE = tiles ? tiles[gy]?.[gx + 1] === TileType.WALL : false;
  const hasS = tiles ? tiles[gy + 1]?.[gx] === TileType.WALL : false;
  const hasW = tiles ? tiles[gy]?.[gx - 1] === TileType.WALL : false;
  const hasNE = tiles ? tiles[gy - 1]?.[gx + 1] === TileType.WALL : false;
  const hasSE = tiles ? tiles[gy + 1]?.[gx + 1] === TileType.WALL : false;
  const hasSW = tiles ? tiles[gy + 1]?.[gx - 1] === TileType.WALL : false;
  const hasNW = tiles ? tiles[gy - 1]?.[gx - 1] === TileType.WALL : false;
  const mask = (hasN ? 1 : 0) | (hasE ? 2 : 0) | (hasS ? 4 : 0) | (hasW ? 8 : 0);

  const cx = px + TILE_SIZE / 2;
  const atlas = wallAtlases[wallTheme];
  const style = WALL_THEME_STYLES[wallTheme];

  if (atlas) {
    // Ground contact shadow only beneath walls whose bottom edge borders open ground
    if (!hasS) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
      ctx.beginPath();
      ctx.ellipse(cx, py + TILE_SIZE - 2.5, 21, 5, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    if (mask === 0) {
      // Isolated 1x1 pillar — clean standalone stone/ice brick variants
      const piece = atlas.soloVariants[seed % atlas.soloVariants.length];
      drawWallPieceCentered(ctx, piece, px, py, TILE_SIZE, TILE_SIZE);
      return;
    }

    // Connected wall (straight runs, end-caps, L-corners, T-junctions, crosses, borders):
    // Draw ONE unified brick surface variant (no second wall underneath)
    const basePiece = atlas.connectedVariants[(seed + gx * 3 + gy * 5) % atlas.connectedVariants.length];
    drawWallPieceCentered(ctx, basePiece, px, py, TILE_SIZE, TILE_SIZE);

    // Draw outer pixel-art outline & directional 2.5D bevels strictly on exposed sides
    const x0 = Math.round(px);
    const y0 = Math.round(py);
    const s = TILE_SIZE;
    const b = 2;
    const outline = style.outline;

    if (!hasN) {
      const lx = hasW ? 0 : b;
      const rx = hasE ? 0 : b;
      ctx.fillStyle = style.northHighlightA;
      ctx.fillRect(x0 + lx, y0 + b, s - lx - rx, 3);
      ctx.fillStyle = style.northHighlightB;
      ctx.fillRect(x0 + lx, y0 + b, s - lx - rx, 1);
      ctx.fillStyle = outline;
      ctx.fillRect(x0, y0, s, b);
    }

    if (!hasS) {
      const lx = hasW ? 0 : b;
      const rx = hasE ? 0 : b;
      ctx.fillStyle = style.southShadow;
      ctx.fillRect(x0 + lx, y0 + s - b - 3, s - lx - rx, 3);
      ctx.fillStyle = outline;
      ctx.fillRect(x0, y0 + s - b, s, b);
    }

    if (!hasW) {
      const ty = hasN ? 0 : b;
      const by = hasS ? 0 : b;
      ctx.fillStyle = style.westHighlight;
      ctx.fillRect(x0 + b, y0 + ty, 2, s - ty - by);
      ctx.fillStyle = outline;
      ctx.fillRect(x0, y0, b, s);
    }

    if (!hasE) {
      const ty = hasN ? 0 : b;
      const by = hasS ? 0 : b;
      ctx.fillStyle = style.eastShadow;
      ctx.fillRect(x0 + s - b - 2, y0 + ty, 2, s - ty - by);
      ctx.fillStyle = outline;
      ctx.fillRect(x0 + s - b, y0, b, s);
    }

    // Mitered inner-corner bevels where two connected arms meet open diagonal floor
    if (hasN && hasW && !hasNW) {
      ctx.fillStyle = outline;
      ctx.fillRect(x0, y0, 3, 3);
      ctx.fillStyle = style.cornerHighlight;
      ctx.fillRect(x0 + 3, y0, 1, 3);
      ctx.fillRect(x0, y0 + 3, 4, 1);
    }
    if (hasN && hasE && !hasNE) {
      ctx.fillStyle = outline;
      ctx.fillRect(x0 + s - 3, y0, 3, 3);
      ctx.fillStyle = style.cornerShadow;
      ctx.fillRect(x0 + s - 4, y0, 1, 4);
      ctx.fillStyle = style.cornerHighlightSoft;
      ctx.fillRect(x0 + s - 3, y0 + 3, 3, 1);
    }
    if (hasS && hasW && !hasSW) {
      ctx.fillStyle = outline;
      ctx.fillRect(x0, y0 + s - 3, 3, 3);
      ctx.fillStyle = style.cornerShadow;
      ctx.fillRect(x0, y0 + s - 4, 4, 1);
      ctx.fillStyle = style.westHighlight;
      ctx.fillRect(x0 + 3, y0 + s - 3, 1, 3);
    }
    if (hasS && hasE && !hasSE) {
      ctx.fillStyle = outline;
      ctx.fillRect(x0 + s - 3, y0 + s - 3, 3, 3);
      ctx.fillStyle = style.cornerShadowDeep;
      ctx.fillRect(x0 + s - 4, y0 + s - 4, 4, 1);
      ctx.fillRect(x0 + s - 4, y0 + s - 3, 1, 3);
    }
    return;
  }

  // Minimal fallback while the sprite sheet decodes on the first frame
  ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
  ctx.beginPath();
  ctx.ellipse(cx, py + TILE_SIZE - 5, 18, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = style.fallbackFill;
  drawRoundedRect(ctx, px + 4, py + 4, TILE_SIZE - 8, TILE_SIZE - 8, 6);
  ctx.fill();
}

export function drawBlockTile2D(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  _pal: BaseArenaPalette = CLASSIC_ARENA_PALETTE,
  gx = 0,
  gy = 0,
  mapSalt = 0
): void {
  const s = TILE_SIZE;
  const cx = px + s / 2;
  const variant = getDestructibleVariantIndex(gx, gy, mapSalt);

  // Ground shadow proportioned to item category (vases/amphorae have a narrower footprint)
  const isVase = variant >= 23 && variant < 38;
  const shadowRx = isVase ? 14 : 18;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
  ctx.beginPath();
  ctx.ellipse(cx, py + s - 4.5, shadowRx, 5.2, 0, 0, Math.PI * 2);
  ctx.fill();

  if (drawDestructibleAtlasCell(ctx, variant, px, py, s, s, 0, -1)) {
    return;
  }

  // Minimal silhouette placeholder only while destructibles-96.png decodes on frame 0
  ctx.fillStyle = '#3b332b';
  drawRoundedRect(ctx, px + 7, py + 7, s - 14, s - 12, 6);
  ctx.fill();
}

export function drawPickup2D(ctx: CanvasRenderingContext2D, item: ItemPickup, timeMs: number): void {
  const meta = POWERUP_META[item.powerupId];
  const bob = Math.sin(timeMs * 0.0055 + item.bobPhase) * 2.5;
  const px = item.gx * TILE_SIZE;
  const py = item.gy * TILE_SIZE;
  const cx = px + TILE_SIZE / 2;
  const cy = py + TILE_SIZE / 2 + bob;

  ctx.save();
  // Ground shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
  ctx.beginPath();
  ctx.ellipse(cx, py + TILE_SIZE - 5, 16, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Spotted Beast Egg for the single beast mount
  if (item.powerupId === 'MOUNT_BEAST') {
    const spotColor = '#f59e0b';
    const spotShade = '#b45309';

    // Animated SB4 yellow energy crackles around the egg
    const sparkFlip = Math.floor(timeMs / 130) % 2 === 0;
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    for (const side of [-1, 1]) {
      const sx = cx + side * 19;
      const sy = cy + (sparkFlip ? -3 : 2);
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + side * 4.5, sy - 4);
      ctx.lineTo(sx + side * 2, sy + 2);
      ctx.lineTo(sx + side * 6, sy + 5);
      ctx.stroke();
    }

    // Oval Beast Egg shell
    ctx.fillStyle = OUTLINE;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 16.5, 13.5, 0, 0, Math.PI * 2);
    ctx.fill();

    const eggGrad = ctx.createRadialGradient(cx - 4, cy - 4, 2, cx, cy, 15);
    eggGrad.addColorStop(0, '#ffffff');
    eggGrad.addColorStop(0.7, '#f8fafc');
    eggGrad.addColorStop(1, '#cbd5e1');
    ctx.fillStyle = eggGrad;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 14.5, 11.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Characteristic SB4 Beast spots on egg
    ctx.fillStyle = spotColor;
    ctx.beginPath();
    ctx.ellipse(cx - 6.5, cy - 2.5, 4.2, 3.3, -0.35, 0, Math.PI * 2);
    ctx.ellipse(cx + 5.5, cy + 2.5, 4.6, 3.4, 0.3, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = spotShade;
    ctx.beginPath();
    ctx.ellipse(cx + 3.5, cy - 6, 2.8, 2.1, 0.2, 0, Math.PI * 2);
    ctx.ellipse(cx - 2, cy + 6.5, 3, 2, -0.1, 0, Math.PI * 2);
    ctx.fill();

    // Specular shine
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(cx - 5, cy - 6.5, 3.8, 1.8, -0.4, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
    return;
  }

  // Classic SB4 rounded square powerup badge with flashing gold frame
  const card = 38;
  const x0 = cx - card / 2;
  const y0 = cy - card / 2;
  const blinkFrame = Math.floor(timeMs / 180) % 2 === 0;

  ctx.fillStyle = OUTLINE;
  drawRoundedRect(ctx, x0 - 2, y0 - 2, card + 4, card + 4, 9);
  ctx.fill();

  ctx.fillStyle = blinkFrame ? '#facc15' : meta.color;
  drawRoundedRect(ctx, x0, y0, card, card, 7);
  ctx.fill();

  ctx.fillStyle = OUTLINE;
  drawRoundedRect(ctx, x0 + 3.5, y0 + 3.5, card - 7, card - 7, 5);
  ctx.fill();

  ctx.fillStyle = '#fefce8';
  drawRoundedRect(ctx, x0 + 5, y0 + 5, card - 10, card - 10, 4);
  ctx.fill();

  drawPickupGlyph2D(ctx, cx, cy, item.powerupId, meta.color);
  ctx.restore();
}

export const POWERUP_SPRITE_URLS: Partial<Record<PowerupId, string>> = {
  BOMB_UP: publicAsset('assets/sprites/powerup-bomb-up-96.png'),
  FIRE_UP: publicAsset('assets/sprites/powerup-fire-up-96.png'),
  SPEED_UP: publicAsset('assets/sprites/powerup-speed-up-96.png'),
  HEALTH_UP: publicAsset('assets/sprites/powerup-health-up-96.png'),
  SHIELD_UP: publicAsset('assets/sprites/powerup-shield-up-96.png'),
  GRAB: publicAsset('assets/sprites/powerup-grab-96.png'),
  THROW: publicAsset('assets/sprites/powerup-throw-96.png'),
  KICK: publicAsset('assets/sprites/powerup-kick-96.png'),
};

const powerupImages: Partial<Record<PowerupId, HTMLImageElement>> = {};
if (typeof Image !== 'undefined') {
  for (const [id, url] of Object.entries(POWERUP_SPRITE_URLS)) {
    const img = new Image();
    img.src = url;
    powerupImages[id as PowerupId] = img;
  }
}

function drawPickupGlyph2D(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  powerupId: PowerupId,
  color: string
): void {
  ctx.save();
  const spriteImg = powerupImages[powerupId];
  if (spriteImg && spriteImg.complete && spriteImg.naturalWidth > 0) {
    ctx.imageSmoothingEnabled = false;
    const size = 30;
    ctx.drawImage(spriteImg, Math.round(cx - size / 2), Math.round(cy - size / 2), size, size);
    ctx.restore();
    return;
  }

  switch (powerupId) {
    case 'BOMB_UP': {
      ctx.fillStyle = OUTLINE;
      ctx.beginPath();
      ctx.arc(cx, cy + 2, 9.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.arc(cx, cy + 2, 7.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(cx - 2.6, cy - 0.5, 2.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#f97316';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(cx + 3, cy - 6);
      ctx.quadraticCurveTo(cx + 7, cy - 11, cx + 10, cy - 9);
      ctx.stroke();
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(cx + 10, cy - 9, 2.5, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'FIRE_UP': {
      ctx.fillStyle = '#ea580c';
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 11);
      ctx.quadraticCurveTo(cx + 11, cy - 1, cx + 8, cy + 7);
      ctx.quadraticCurveTo(cx, cy + 12, cx - 8, cy + 7);
      ctx.quadraticCurveTo(cx - 11, cy - 1, cx, cy - 11);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 2.5, 4.5, 6.5, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'SPEED_UP': {
      ctx.fillStyle = '#2563eb';
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(cx - 7, cy - 9);
      ctx.lineTo(cx + 1, cy - 9);
      ctx.lineTo(cx + 2, cy);
      ctx.lineTo(cx + 10, cy + 2);
      ctx.lineTo(cx + 10, cy + 8);
      ctx.lineTo(cx - 8, cy + 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#facc15';
      ctx.fillRect(cx - 8, cy + 6, 18, 3);
      break;
    }
    case 'HEALTH_UP': {
      ctx.fillStyle = '#ef4444';
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(cx, cy + 9);
      ctx.bezierCurveTo(cx - 12, cy + 1, cx - 10, cy - 10, cx, cy - 4);
      ctx.bezierCurveTo(cx + 10, cy - 10, cx + 12, cy + 1, cx, cy + 9);
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'SHIELD_UP': {
      ctx.fillStyle = '#0284c7';
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 10);
      ctx.lineTo(cx + 9, cy - 6);
      ctx.quadraticCurveTo(cx + 9, cy + 4, cx, cy + 10);
      ctx.quadraticCurveTo(cx - 9, cy + 4, cx - 9, cy - 6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#bae6fd';
      ctx.beginPath();
      ctx.arc(cx - 2, cy - 2, 2.5, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'KICK': {
      ctx.fillStyle = '#f97316';
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(cx - 6, cy - 8);
      ctx.lineTo(cx + 2, cy - 8);
      ctx.lineTo(cx + 2, cy);
      ctx.lineTo(cx + 10, cy + 3);
      ctx.lineTo(cx + 10, cy + 9);
      ctx.lineTo(cx - 7, cy + 9);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      break;
    }
    case 'GRAB':
    case 'THROW': {
      ctx.fillStyle = powerupId === 'THROW' ? '#f59e0b' : '#38bdf8';
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(cx, cy + 1, 8.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(cx - 2, cy - 1, 3, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    default: {
      ctx.font = 'bold 13px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = OUTLINE;
      const tag = POWERUP_META[powerupId].shortTag;
      ctx.fillText(tag, cx + 1, cy + 1.5);
      ctx.fillStyle = color === '#fde047' || color === '#fef08a' ? '#b45309' : color;
      ctx.fillText(tag, cx, cy + 0.5);
      break;
    }
  }
  ctx.restore();
}

export function drawBomb2D(
  ctx: CanvasRenderingContext2D,
  bomb: BombEntity,
  player: PlayerState,
  timeMs: number
): void {
  let drawX = bomb.px;
  let drawY = bomb.py;
  let scale = 1;
  let liftY = 0;

  if (bomb.state === 'CARRIED') {
    if (player.carryingBombId === bomb.id) {
      drawX = player.x + player.width / 2;
      drawY = player.y - (player.mount ? 22 : 14);
      liftY = 16;
      scale = 0.88;
    }
  } else if (bomb.state === 'THROWN') {
    const arc = bomb.arcProgress ?? 0;
    const maxLift = bomb.maxArcHeight ?? 36;
    liftY = Math.sin(arc * Math.PI) * maxLift;
    scale = 1 + Math.sin(arc * Math.PI) * (maxLift > 36 ? 0.32 : 0.2);
  }

  const fuseRatio = Math.max(0, Math.min(1, bomb.timerMs / Math.max(1, bomb.fuseTotalMs)));

  ctx.save();
  // Grounded shadow
  if (bomb.state !== 'CARRIED') {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
    const maxLift = bomb.maxArcHeight ?? 36;
    const shScale = Math.max(0.35, 1 - liftY / Math.max(65, maxLift * 1.5));
    ctx.beginPath();
    ctx.ellipse(drawX, drawY + 17, 17 * shScale, 6 * shScale, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  let drawn = false;
  const targetSpherePx = 33 * scale;
  const centerY = drawY - liftY + 2;

  if (userBombAtlas) {
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    if (bomb.state === 'THROWN' && userBombAtlas.thrown.length > 0) {
      const arc = Math.max(0, Math.min(0.9999, bomb.arcProgress ?? 0));
      const frameIdx = Math.floor(arc * userBombAtlas.thrown.length);
      const frame = userBombAtlas.thrown[frameIdx];
      const s = targetSpherePx / frame.diam;
      const moveDx = ((bomb.targetGx ?? bomb.gx) + 0.5) * TILE_SIZE - (bomb.startPx ?? bomb.px);
      const flipX = moveDx > 4 ? -1 : 1;

      ctx.save();
      ctx.translate(drawX, centerY);
      ctx.scale(flipX, 1);
      ctx.drawImage(
        frame.canvas,
        -frame.anchorX * s,
        -frame.anchorY * s,
        frame.canvas.width * s,
        frame.canvas.height * s
      );
      ctx.restore();
      drawn = true;
    } else if (bomb.state === 'SLIDING' && userBombAtlas.sliding.length >= 2) {
      // Loop the 5 continuous ground-rolling & dust frames (R3C2..R3C6)
      const rollCount = userBombAtlas.sliding.length - 1;
      const frameIdx = 1 + (Math.floor(timeMs / 70) % rollCount);
      const frame = userBombAtlas.sliding[frameIdx];
      const s = targetSpherePx / frame.diam;
      const flipX = bomb.vx < -1 ? -1 : 1;

      ctx.save();
      ctx.translate(drawX, centerY);
      ctx.scale(flipX, 1);
      ctx.drawImage(
        frame.canvas,
        -frame.anchorX * s,
        -frame.anchorY * s,
        frame.canvas.width * s,
        frame.canvas.height * s
      );
      ctx.restore();
      drawn = true;
    } else {
      // IDLE, WARNING, or CARRIED: composite animated bomb body + progressive burning fuse
      const isCritical = fuseRatio < 0.3;
      const bodyIdx = isCritical
        ? Math.floor(timeMs / 75) % userBombAtlas.bodies.length
        : Math.floor(timeMs / 420) % 4 === 0 && userBombAtlas.bodies.length > 1
          ? 1
          : 0;
      const body = userBombAtlas.bodies[bodyIdx];
      const s = targetSpherePx / body.diam;

      // Subtle squash/stretch pulse as the fuse approaches detonation
      const pulseSpeed = isCritical ? 0.028 : 0.011;
      const pulseAmp = isCritical ? 0.065 : 0.022;
      const pulse = 1 + Math.sin(timeMs * pulseSpeed) * pulseAmp;
      const scaleX = pulse;
      const scaleY = 2 - pulse;

      // Pick fuse frame from the 11 progressive stages (long coiled spark -> short starburst)
      let fuseIdx = 0;
      const fuseMax = userBombAtlas.fuses.length - 1;
      if (fuseRatio > 0.76) {
        fuseIdx = Math.floor(timeMs / 95) % 2;
      } else if (fuseRatio > 0.58) {
        fuseIdx = 2 + (Math.floor(timeMs / 100) % 2);
      } else if (fuseRatio > 0.44) {
        fuseIdx = 3 + (Math.floor(timeMs / 90) % 2);
      } else if (fuseRatio >= 0.3) {
        fuseIdx = 5 + (Math.floor(timeMs / 80) % 3);
      } else {
        const starBase = Math.max(0, fuseMax - 2);
        fuseIdx = starBase + (Math.floor(timeMs / 55) % 3);
      }
      const fuse = userBombAtlas.fuses[Math.min(fuseMax, fuseIdx)];

      ctx.save();
      ctx.translate(drawX, centerY);
      ctx.scale(scaleX, scaleY);

      if (fuseRatio < 0.16 && Math.floor(timeMs / 70) % 2 === 0) {
        ctx.filter = 'brightness(1.22) sepia(0.45) saturate(2.4)';
      }

      // Draw bomb body centered on its sphere
      ctx.drawImage(
        body.canvas,
        -body.anchorX * s,
        -body.anchorY * s,
        body.canvas.width * s,
        body.canvas.height * s
      );
      ctx.filter = 'none';

      // Draw progressive fuse anchored into the bomb's top nozzle pit
      const fuseScale = s * 0.62;
      const nozzleRelX = ((body.nozzleX ?? body.anchorX) - body.anchorX) * s;
      const nozzleRelY = ((body.nozzleY ?? 61) - body.anchorY) * s;
      ctx.drawImage(
        fuse.canvas,
        nozzleRelX - fuse.anchorX * fuseScale,
        nozzleRelY - fuse.anchorY * fuseScale,
        fuse.canvas.width * fuseScale,
        fuse.canvas.height * fuseScale
      );

      ctx.restore();
      drawn = true;
    }
  }

  if (!drawn) {
    const urgencySpeed = fuseRatio < 0.35 ? 0.025 : 0.011;
    const pulse = 1 + Math.sin(timeMs * urgencySpeed) * (fuseRatio < 0.35 ? 0.11 : 0.05);
    const redFlash = fuseRatio < 0.25 && Math.floor(timeMs / 70) % 2 === 0;

    ctx.translate(drawX, drawY - liftY);
    ctx.scale(scale * pulse, scale * (2 - pulse * 0.94));

    ctx.fillStyle = OUTLINE;
    drawRoundedRect(ctx, -6.5, -22, 13, 8, 3);
    ctx.fill();
    ctx.fillStyle = '#94a3b8';
    drawRoundedRect(ctx, -4.5, -20.5, 9, 5, 2);
    ctx.fill();

    const mainBody = redFlash ? '#dc2626' : '#1e293b';
    const shadeBody = redFlash ? '#7f1d1d' : '#090d1a';
    ctx.fillStyle = OUTLINE;
    ctx.beginPath();
    ctx.arc(0, 0, 19.5, 0, Math.PI * 2);
    ctx.fill();

    const grad = ctx.createRadialGradient(-6, -7, 2, 0, 0, 18.5);
    grad.addColorStop(0, '#64748b');
    grad.addColorStop(0.45, mainBody);
    grad.addColorStop(1, shadeBody);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, 17.5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

export function drawExplosion2D(ctx: CanvasRenderingContext2D, exp: ExplosionEntity): void {
  const t = Math.max(0, Math.min(1, exp.timerMs / Math.max(1, exp.durationMs)));
  const outerColor = CLASSIC_ARENA_PALETTE.fireOuter;
  const midColor = CLASSIC_ARENA_PALETTE.fireMiddle;
  const coreColor = CLASSIC_ARENA_PALETTE.fireCore;
  const beamScale = 0.62 + 0.38 * Math.sin(t * Math.PI);

  ctx.save();
  for (const cell of exp.cells) {
    const px = cell.gx * TILE_SIZE;
    const py = cell.gy * TILE_SIZE;
    const cx = px + TILE_SIZE / 2;
    const cy = py + TILE_SIZE / 2;
    ctx.globalAlpha = Math.min(1, 0.35 + t * 0.75);

    if (cell.isCenter) {
      const r = 22 * beamScale;
      ctx.fillStyle = outerColor;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = midColor;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.72, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = coreColor;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.42, 0, Math.PI * 2);
      ctx.fill();
      continue;
    }

    const outerT = 36 * beamScale;
    const midT = 23 * beamScale;
    const coreT = 11 * beamScale;

    if (cell.dir === 'left' || cell.dir === 'right') {
      ctx.fillStyle = outerColor;
      drawRoundedRect(ctx, px - 2, cy - outerT / 2, TILE_SIZE + 4, outerT, outerT * 0.35);
      ctx.fill();

      ctx.fillStyle = midColor;
      drawRoundedRect(ctx, px - 2, cy - midT / 2, TILE_SIZE + 4, midT, midT * 0.35);
      ctx.fill();

      ctx.fillStyle = coreColor;
      drawRoundedRect(ctx, px - 1, cy - coreT / 2, TILE_SIZE + 2, coreT, coreT * 0.4);
      ctx.fill();
    } else if (cell.dir === 'up' || cell.dir === 'down') {
      ctx.fillStyle = outerColor;
      drawRoundedRect(ctx, cx - outerT / 2, py - 2, outerT, TILE_SIZE + 4, outerT * 0.35);
      ctx.fill();

      ctx.fillStyle = midColor;
      drawRoundedRect(ctx, cx - midT / 2, py - 2, midT, TILE_SIZE + 4, midT * 0.35);
      ctx.fill();

      ctx.fillStyle = coreColor;
      drawRoundedRect(ctx, cx - coreT / 2, py - 1, coreT, TILE_SIZE + 2, coreT * 0.4);
      ctx.fill();
    } else {
      ctx.fillStyle = outerColor;
      ctx.beginPath();
      ctx.arc(cx, cy, 17 * beamScale, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = midColor;
      ctx.beginPath();
      ctx.arc(cx, cy, 11.5 * beamScale, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = coreColor;
      ctx.beginPath();
      ctx.arc(cx, cy, 6 * beamScale, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

/**
 * Row mapping matching the uploaded Beast sprite sheet:
 * Row 0: Facing DOWN (front view)
 * Row 1: Facing UP (back view)
 * Row 2: Facing LEFT
 * Row 3: Facing RIGHT
 */
export function getBeastSpriteRow(dir: Direction): number {
  switch (dir) {
    case 'down': return 0;
    case 'up': return 1;
    case 'left': return 2;
    case 'right': return 3;
  }
}

/**
 * Renders the single authentic beast sprite provided by the user with its
 * magenta background keyed out, preserving directional rows and walk cycles.
 */
export function drawAuthenticBeastSprite(
  ctx: CanvasRenderingContext2D,
  cx: number,
  feetBaseY: number,
  dir: Direction,
  walkCycle: number,
  isMoving: boolean,
  alpha = 1,
  hitFlash = false
): void {
  if (!userBeastSpriteCanvas) return;

  const row = getBeastSpriteRow(dir);
  const frame = isMoving ? (Math.floor(walkCycle * 1.3) % 4 + 4) % 4 : 0;
  const cellW = userBeastSpriteCanvas.width / 4;
  const cellH = userBeastSpriteCanvas.height / 4;

  const destW = 54;
  const destH = 54;
  const destX = Math.round(cx - destW / 2);
  const destY = Math.round(feetBaseY - destH);

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  if (alpha < 1) {
    ctx.globalAlpha = Math.max(0, Math.min(1, ctx.globalAlpha * alpha));
  }
  if (hitFlash) {
    ctx.filter = 'brightness(2.2) contrast(1.1)';
  }

  ctx.drawImage(
    userBeastSpriteCanvas,
    frame * cellW,
    row * cellH,
    cellW,
    cellH,
    destX,
    destY,
    destW,
    destH
  );

  ctx.restore();
}

export function drawPlayer2D(ctx: CanvasRenderingContext2D, player: PlayerState, timeMs: number): void {
  if (player.isInvincible && !player.isDashing && !player.isJumping && Math.floor(timeMs / 75) % 2 === 1) {
    return;
  }

  // Smooth translucent dash/jump afterimages using the authentic sprites
  for (const ghost of player.dashGhostTrails) {
    const ghostAlpha = Math.max(0, (ghost.ttlMs / 240) * 0.45);
    const gCx = ghost.x + player.width / 2;
    const gCy = ghost.y + player.height / 2;
    if (player.mount) {
      if (ghost.dir === 'down') {
        drawAuthenticPlayerSprite(ctx, gCx, gCy + 2, ghost.dir, 0, false, ghostAlpha, false);
        drawAuthenticBeastSprite(ctx, gCx, gCy + 25, ghost.dir, 0, false, ghostAlpha, false);
      } else {
        drawAuthenticBeastSprite(ctx, gCx, gCy + 24, ghost.dir, 0, false, ghostAlpha, false);
        const riderShiftX = ghost.dir === 'left' ? 4 : ghost.dir === 'right' ? -4 : 0;
        drawAuthenticPlayerSprite(
          ctx,
          gCx + riderShiftX,
          gCy + (ghost.dir === 'up' ? 3 : 5),
          ghost.dir,
          0,
          false,
          ghostAlpha,
          false
        );
      }
    } else {
      drawAuthenticPlayerSprite(
        ctx,
        gCx,
        ghost.y + player.height + 2,
        ghost.dir,
        0,
        false,
        ghostAlpha,
        false
      );
    }
  }

  const cx = player.x + player.width / 2;
  const cy = player.y + player.height / 2;
  const jumpLiftPx = player.isJumping ? Math.sin(player.jumpProgress * Math.PI) * 34 : 0;
  const shadowScale = Math.max(0.45, 1 - jumpLiftPx / 62);

  ctx.save();
  // Grounded oval shadow under boots / Beast
  ctx.fillStyle = 'rgba(0, 0, 0, 0.44)';
  ctx.beginPath();
  ctx.ellipse(cx, player.y + player.height + 5, (player.mount ? 22 : 17) * shadowScale, 6 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();

  const effectiveCy = cy - jumpLiftPx;

  if (player.hasShield) {
    const pulse = 1 + Math.sin(timeMs * 0.008) * 0.06;
    ctx.strokeStyle = '#38bdf8';
    ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(cx, effectiveCy - (player.mount ? 6 : 4), (player.mount ? 32 : 27) * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  if (player.godMode) {
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(cx, effectiveCy - 2, 26, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.translate(cx, effectiveCy + 4);
  ctx.scale(player.squashX, player.squashY);
  ctx.translate(-cx, -(effectiveCy + 4));

  const isHit = player.hitFlashMs > 0 && Math.floor(timeMs / 45) % 2 === 0;

  if (player.mount) {
    const hopBob = player.isJumping
      ? -2
      : player.isMoving
        ? Math.abs(Math.cos(player.walkCycle)) * 2
        : 0;
    if (player.dir === 'down') {
      // Facing camera: draw rider slightly behind/above the beast's head so both faces are visible
      drawAuthenticPlayerSprite(
        ctx,
        cx,
        effectiveCy + 2 - hopBob,
        player.dir,
        player.walkCycle,
        player.isMoving,
        1,
        isHit
      );
      drawAuthenticBeastSprite(
        ctx,
        cx,
        effectiveCy + 25 - hopBob,
        player.dir,
        player.walkCycle,
        player.isMoving,
        1,
        isHit
      );
    } else {
      drawAuthenticBeastSprite(
        ctx,
        cx,
        effectiveCy + 24 - hopBob,
        player.dir,
        player.walkCycle,
        player.isMoving,
        1,
        isHit
      );
      const riderShiftX = player.dir === 'left' ? 4 : player.dir === 'right' ? -4 : 0;
      const riderFeetY = effectiveCy + (player.dir === 'up' ? 3 : 5) - hopBob;
      drawAuthenticPlayerSprite(
        ctx,
        cx + riderShiftX,
        riderFeetY,
        player.dir,
        player.walkCycle,
        player.isMoving,
        1,
        isHit
      );
    }
  } else {
    drawAuthenticPlayerSprite(
      ctx,
      cx,
      effectiveCy + 18,
      player.dir,
      player.walkCycle,
      player.isMoving,
      1,
      isHit
    );
  }

  ctx.restore();
}

/**
 * Full-tile (~46x54px), smooth, non-cubic Super Bomberman 4 hero sprite.
 */
function drawBombermanRig2D(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  dir: Direction,
  walkCycle: number,
  isMoving: boolean,
  armsUp: boolean,
  godGlow: boolean,
  helmetColor: string,
  tunicColor: string,
  helmetShade: string,
  accentColor: string
): void {
  const stride = isMoving ? Math.sin(walkCycle) * 4.5 : 0;
  const bob = isMoving ? Math.abs(Math.cos(walkCycle)) * 2.5 : 0;
  const baseY = cy - bob;

  ctx.save();
  if (godGlow) {
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(cx, baseY - 2, 26, 0, Math.PI * 2);
    ctx.stroke();
  }

  // 1. Boots (magenta/rose rounded SNES boots with sole shading)
  const bootY = baseY + 13;
  const leftBootY = bootY + stride * 0.65;
  const rightBootY = bootY - stride * 0.65;
  const leftBootX = dir === 'left' || dir === 'right' ? cx - 3 + stride * 0.6 : cx - 6.5;
  const rightBootX = dir === 'left' || dir === 'right' ? cx + 3 - stride * 0.6 : cx + 6.5;

  for (const [bx, by] of [
    [leftBootX, leftBootY],
    [rightBootX, rightBootY],
  ]) {
    ctx.fillStyle = OUTLINE;
    ctx.beginPath();
    ctx.ellipse(bx, by + 2.5, 6.8, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = accentColor;
    ctx.beginPath();
    ctx.ellipse(bx, by + 1.8, 5.1, 3.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fda4af';
    ctx.beginPath();
    ctx.ellipse(bx - 1, by + 0.5, 2.4, 1.2, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // 2. Rounded Cobalt Blue Tunic + Dark Belt + Gold Buckle
  const torsoY = baseY + 4;
  ctx.fillStyle = OUTLINE;
  ctx.beginPath();
  ctx.ellipse(cx, torsoY, 13.5, 11.5, 0, 0, Math.PI * 2);
  ctx.fill();

  const tunicGrad = ctx.createRadialGradient(cx - 3, torsoY - 4, 2, cx, torsoY, 13);
  tunicGrad.addColorStop(0, '#60a5fa');
  tunicGrad.addColorStop(0.55, tunicColor);
  tunicGrad.addColorStop(1, '#1e3a8a');
  ctx.fillStyle = tunicGrad;
  ctx.beginPath();
  ctx.ellipse(cx, torsoY, 11.5, 9.6, 0, 0, Math.PI * 2);
  ctx.fill();

  // Belt & gold buckle (front/side)
  ctx.fillStyle = OUTLINE;
  drawRoundedRect(ctx, cx - 11.5, torsoY + 2, 23, 4.2, 2);
  ctx.fill();
  if (dir !== 'up') {
    const buckleX = dir === 'left' ? cx - 6 : dir === 'right' ? cx + 6 : cx;
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.2;
    drawRoundedRect(ctx, buckleX - 3.2, torsoY + 1.5, 6.4, 5, 1.5);
    ctx.fill();
    ctx.stroke();
  }

  // 3. Arms & Round Magenta Gloves
  const armSwing = isMoving ? stride * 0.75 : 0;
  const drawGlove = (gx: number, gy: number) => {
    ctx.fillStyle = OUTLINE;
    ctx.beginPath();
    ctx.arc(gx, gy, 5.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = accentColor;
    ctx.beginPath();
    ctx.arc(gx, gy - 0.4, 4.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fecdd3';
    ctx.beginPath();
    ctx.arc(gx - 1.2, gy - 1.6, 1.6, 0, Math.PI * 2);
    ctx.fill();
  };

  if (armsUp) {
    drawGlove(cx - 14, baseY - 12);
    drawGlove(cx + 14, baseY - 12);
  } else if (dir === 'left' || dir === 'right') {
    const sideSign = dir === 'right' ? 1 : -1;
    drawGlove(cx + sideSign * 6 + armSwing * 0.8, torsoY + 3.5);
  } else {
    drawGlove(cx - 14.5, torsoY + 1 + armSwing * 0.65);
    drawGlove(cx + 14.5, torsoY + 1 - armSwing * 0.65);
  }

  // 4. Pink Antenna Bobble behind/above Helmet
  const antX = dir === 'left' ? cx + 2 : dir === 'right' ? cx - 2 : cx;
  const antY = baseY - 26;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(antX, baseY - 20);
  ctx.lineTo(antX, antY + 3);
  ctx.stroke();

  ctx.fillStyle = OUTLINE;
  ctx.beginPath();
  ctx.arc(antX, antY, 5.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = accentColor;
  ctx.beginPath();
  ctx.arc(antX, antY, 3.9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fecdd3';
  ctx.beginPath();
  ctx.arc(antX - 1.2, antY - 1.2, 1.4, 0, Math.PI * 2);
  ctx.fill();

  // 5. Large Round White SNES Bomberman Helmet
  const headY = baseY - 10.5;
  ctx.fillStyle = OUTLINE;
  ctx.beginPath();
  ctx.ellipse(cx, headY, 19, 15.5, 0, 0, Math.PI * 2);
  ctx.fill();

  const helmGrad = ctx.createRadialGradient(cx - 5, headY - 6, 3, cx, headY, 18.5);
  helmGrad.addColorStop(0, helmetColor);
  helmGrad.addColorStop(0.65, helmetColor);
  helmGrad.addColorStop(1, helmetShade);
  ctx.fillStyle = helmGrad;
  ctx.beginPath();
  ctx.ellipse(cx, headY, 17, 13.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Glossy white top highlight on helmet
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(cx - 5, headY - 8.5, 6.5, 2.8, -0.25, 0, Math.PI * 2);
  ctx.fill();

  // 6. Face Visor & Expressive Oval Eyes
  if (dir !== 'up') {
    const faceShiftX = dir === 'left' ? -5.5 : dir === 'right' ? 5.5 : 0;
    const faceRx = dir === 'left' || dir === 'right' ? 10.5 : 12.2;
    const faceRy = 8.2;
    const fx = cx + faceShiftX;
    const fy = headY + 1.5;

    ctx.fillStyle = OUTLINE;
    ctx.beginPath();
    ctx.ellipse(fx, fy, faceRx + 1.4, faceRy + 1.4, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#fde2c4';
    ctx.beginPath();
    ctx.ellipse(fx, fy, faceRx, faceRy, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(244, 63, 94, 0.24)';
    if (dir === 'down') {
      ctx.beginPath();
      ctx.ellipse(fx - 7.5, fy + 3.2, 2.4, 1.4, 0, 0, Math.PI * 2);
      ctx.ellipse(fx + 7.5, fy + 3.2, 2.4, 1.4, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    const eyeOffsets =
      dir === 'left'
        ? [-4.5, 1.5]
        : dir === 'right'
          ? [-1.5, 4.5]
          : [-4.5, 4.5];
    for (const ex of eyeOffsets) {
      ctx.fillStyle = OUTLINE;
      ctx.beginPath();
      ctx.ellipse(fx + ex, fy - 0.3, 2.2, 4.3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(fx + ex - 0.5, fy - 2.1, 0.95, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    ctx.strokeStyle = helmetShade;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, headY + 1, 13, 0.3, Math.PI - 0.3);
    ctx.stroke();
  }

  ctx.restore();
}

export function getSpiderSpriteRow(dir: Direction): number {
  switch (dir) {
    case 'down': return 0;
    case 'up': return 1;
    case 'left': return 2;
    case 'right': return 3;
  }
}

/**
 * Renders the authored mutant spider sprite uploaded by the user with its
 * magenta background keyed out, preserving directional rows and walk cycles.
 */
export function drawAuthenticSpiderSprite(
  ctx: CanvasRenderingContext2D,
  cx: number,
  feetBaseY: number,
  dir: Direction,
  frameIndex: number,
  alpha = 1,
  hitFlash = false
): void {
  if (!userSpiderSpriteCanvas) return;

  const row = getSpiderSpriteRow(dir);
  const frame = ((frameIndex % 4) + 4) % 4;
  const cellW = userSpiderSpriteCanvas.width / 4;
  const cellH = userSpiderSpriteCanvas.height / 4;

  const destW = 50;
  const destH = 43;
  const destX = Math.round(cx - destW / 2);
  const destY = Math.round(feetBaseY - destH);

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  if (alpha < 1) {
    ctx.globalAlpha = Math.max(0, Math.min(1, ctx.globalAlpha * alpha));
  }
  if (hitFlash) {
    ctx.filter = 'brightness(2.2) contrast(1.1)';
  }

  ctx.drawImage(
    userSpiderSpriteCanvas,
    frame * cellW,
    row * cellH,
    cellW,
    cellH,
    destX,
    destY,
    destW,
    destH
  );

  ctx.restore();
}

export function drawEnemy2D(
  ctx: CanvasRenderingContext2D,
  enemy: EnemyEntity,
  timeMs: number
): void {
  if (enemy.dying && enemy.koTimerMs <= 0) return;

  const cx = enemy.x + enemy.width / 2;
  const cy = enemy.y + enemy.height / 2;
  const theme = enemy.variantTheme ?? 'stone';

  ctx.save();
  if (enemy.dying) {
    const progress = Math.max(0, enemy.koTimerMs / 320);
    ctx.globalAlpha = progress;
    ctx.translate(cx, cy);
    ctx.scale(1.35 - progress * 0.35, progress);
    ctx.translate(-cx, -cy);
  }

  const isFlyer = enemy.type === 'VOLADOR';
  const hoverBob = isFlyer && !enemy.dying ? Math.sin(timeMs * 0.009 + cx * 0.05) * 4.5 : 0;
  const jumpLiftPx =
    enemy.isJumping && enemy.jumpProgress !== undefined
      ? Math.sin(enemy.jumpProgress * Math.PI) * 34
      : 0;
  const totalLift = jumpLiftPx + (isFlyer ? 8 + hoverBob : 0);
  const shadowScale = Math.max(0.45, 1 - totalLift / 68);

  ctx.fillStyle = isFlyer ? 'rgba(0, 0, 0, 0.30)' : 'rgba(0, 0, 0, 0.42)';
  ctx.beginPath();
  ctx.ellipse(
    cx,
    enemy.y + enemy.height + 5,
    (enemy.type === 'ESCARABAJO' ? 20 : 18) * shadowScale,
    5.8 * shadowScale,
    0,
    0,
    Math.PI * 2
  );
  ctx.fill();

  const isWalking = !enemy.dying && enemy.stunTimerMs <= 0 && !enemy.isJumping;
  const frameOffset = enemy.id.charCodeAt(enemy.id.length - 1) || 0;
  const frameRate = enemy.enraged ? 85 : enemy.type === 'VOLADOR' ? 95 : 135;
  const frame = isWalking || isFlyer ? (Math.floor(timeMs / frameRate) + frameOffset) % 4 : 0;
  const isHit = enemy.hitFlashMs > 0 && Math.floor(timeMs / 45) % 2 === 0;

  // Enraged aura ring for armored beetles surviving their first hit
  if (enemy.enraged && !enemy.dying) {
    const pulse = 0.5 + 0.5 * Math.sin(timeMs * 0.025);
    ctx.strokeStyle = `rgba(249, 115, 22, ${0.55 + pulse * 0.35})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(cx, enemy.y + enemy.height + 3, 21, 7, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  const feetBaseY = enemy.y + enemy.height + 6 - totalLift;
  if (enemy.type === 'ARANA') {
    drawAuthenticSpiderSprite(ctx, cx, feetBaseY, enemy.dir, frame, 1, isHit);
  } else {
    const atlas = getBiomeTintedEnemyAtlas(enemy.type, theme);
    if (atlas) {
      const row =
        enemy.type === 'DEATH_ECHO'
          ? getPlayerSpriteRow(enemy.dir)
          : getSpiderSpriteRow(enemy.dir);
      const cellW = atlas.width / 4;
      const cellH = atlas.height / 4;
      const destW = enemy.type === 'ESCARABAJO' ? 50 : enemy.type === 'VOLADOR' ? 48 : 44;
      const destH = enemy.type === 'ESCARABAJO' ? 50 : enemy.type === 'VOLADOR' ? 48 : 46;

      ctx.save();
      ctx.imageSmoothingEnabled = enemy.type !== 'DEATH_ECHO';
      if (enemy.type !== 'DEATH_ECHO') {
        ctx.imageSmoothingQuality = 'high';
      }
      if (isHit) {
        ctx.filter = 'brightness(2.2) contrast(1.1)';
      } else if (enemy.enraged) {
        ctx.filter = 'saturate(1.45) contrast(1.1)';
      }
      ctx.drawImage(
        atlas,
        frame * cellW,
        row * cellH,
        cellW,
        cellH,
        Math.round(cx - destW / 2),
        Math.round(feetBaseY - destH),
        destW,
        destH
      );
      ctx.restore();
    } else {
      drawAuthenticSpiderSprite(ctx, cx, feetBaseY, enemy.dir, frame, 1, isHit);
    }
  }

  if (enemy.stunTimerMs > 0) {
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.2;
    for (let s = 0; s < 3; s++) {
      const angle = timeMs * 0.012 + (s * Math.PI * 2) / 3;
      const sx = cx + Math.cos(angle) * 14;
      const sy = cy - 24 + Math.sin(angle) * 4;
      ctx.beginPath();
      ctx.arc(sx, sy, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  if (enemy.maxHp > 1 && !enemy.dying) {
    for (let h = 0; h < enemy.maxHp; h++) {
      const px = cx - enemy.maxHp * 4.5 + h * 9;
      ctx.fillStyle = OUTLINE;
      ctx.beginPath();
      ctx.arc(px + 3.5, cy - 27, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = h < enemy.hp ? '#fb7185' : '#1e293b';
      ctx.beginPath();
      ctx.arc(px + 3.5, cy - 27, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}

function selectBossSpiderFrame(boss: BossEntity, timeMs: number): number {
  if (boss.defeated) {
    return Math.floor(timeMs / 90) % 2 === 0 ? 5 : 2;
  }
  if (boss.aiState === 'windup') {
    return 5;
  }
  if (boss.aiState === 'lunge') {
    return Math.floor(timeMs / 75) % 2 === 0 ? 2 : 6;
  }
  if (boss.aiState === 'chase') {
    const chaseSeq = [1, 3, 6, 0, 7, 3];
    const idx = ((Math.floor(boss.walkCycle * 1.45) % chaseSeq.length) + chaseSeq.length) % chaseSeq.length;
    return chaseSeq[idx];
  }
  if (boss.aiState === 'stalk') {
    if (boss.isMoving) {
      const stalkSeq = [0, 1, 3, 4, 7];
      const idx = ((Math.floor(boss.walkCycle * 1.1) % stalkSeq.length) + stalkSeq.length) % stalkSeq.length;
      return stalkSeq[idx];
    }
    // Tense idle stare with occasional abrupt leg twitch
    return Math.floor(timeMs / 240) % 7 === 0 ? 1 : 0;
  }
  // Recover state
  return Math.floor(timeMs / 320) % 2 === 0 ? 4 : 7;
}

const BOSS_AURA_COLORS: Record<BossTypeId, [number, number, number]> = {
  BOSS_ARANA: [244, 63, 94],
  BOSS_HIELO: [56, 189, 248],
  BOSS_VOLCAN: [249, 115, 22],
  BOSS_MUSGO: [74, 222, 128],
  BOSS_CORAL: [45, 212, 191],
};

export function drawBoss2D(ctx: CanvasRenderingContext2D, boss: BossEntity, timeMs: number): void {
  if (boss.defeated && boss.koTimerMs <= 0) return;

  ctx.save();
  const cx = boss.x + boss.width / 2;
  const feetBaseY = boss.y + boss.height + 14;
  if (boss.defeated) {
    ctx.globalAlpha = Math.max(0, boss.koTimerMs / 600);
  }

  const [ar, ag, ab] = BOSS_AURA_COLORS[boss.bossType] ?? BOSS_AURA_COLORS.BOSS_ARANA;
  const isHunting = boss.aiState === 'chase' || boss.aiState === 'lunge' || boss.aiState === 'windup';
  const stepLift = boss.isMoving
    ? Math.abs(Math.sin(boss.stridePhase * Math.PI * 2)) * (boss.aiState === 'chase' ? 6.5 : 4.0)
    : 0;
  const idleBreath = !boss.isMoving && !boss.defeated ? Math.sin(timeMs * 0.009) * 0.035 : 0;

  // Frost pulse telegraph ring for Titán de Escarcha
  if (!boss.defeated && (boss.pendingFrostMs ?? 0) > 0) {
    const prog = 1 - Math.max(0, (boss.pendingFrostMs ?? 0) / 640);
    const radius = 36 + prog * 170;
    ctx.strokeStyle = `rgba(125, 211, 252, ${Math.max(0.15, 1 - prog)})`;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, feetBaseY - 20, radius, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Menacing biome aura shadow ring during windup / chase / lunge
  if (!boss.defeated && isHunting) {
    const pulse = 0.5 + 0.5 * Math.sin(timeMs * 0.025);
    ctx.fillStyle =
      boss.aiState === 'lunge'
        ? `rgba(${ar}, ${ag}, ${ab}, ${0.28 + pulse * 0.16})`
        : boss.aiState === 'windup'
          ? `rgba(${ar}, ${ag}, ${ab}, ${0.24 + pulse * 0.2})`
          : `rgba(${ar}, ${ag}, ${ab}, ${0.16 + pulse * 0.12})`;
    ctx.beginPath();
    ctx.ellipse(cx, feetBaseY - 4, 46 + pulse * 5, 16 + pulse * 2.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Heavy ground shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.54)';
  ctx.beginPath();
  ctx.ellipse(
    cx,
    feetBaseY - 4,
    Math.max(24, (38 - stepLift * 0.9) * boss.squashX),
    Math.max(8, 12 - stepLift * 0.35),
    0,
    0,
    Math.PI * 2
  );
  ctx.fill();

  const frameIdx = selectBossSpiderFrame(boss, timeMs);
  const col = frameIdx % 4;
  const row = Math.floor(frameIdx / 4);

  const isHit = boss.hitFlashMs > 0 && Math.floor(timeMs / 45) % 2 === 0;
  const hitJitterX = boss.hitFlashMs > 0 ? (Math.random() - 0.5) * 4 : 0;
  const windupTremorX = boss.aiState === 'windup' ? Math.sin(timeMs * 0.09) * 2.5 : 0;
  const moveTilt =
    boss.isMoving && !boss.defeated
      ? boss.dir === 'left'
        ? -0.075
        : boss.dir === 'right'
          ? 0.075
          : Math.sin(boss.stridePhase * Math.PI * 2) * 0.045
      : 0;
  const totalAngle = moveTilt + boss.twitchAngle + (boss.defeated ? Math.sin(timeMs * 0.06) * 0.14 : 0);

  const bossAtlas =
    boss.bossType === 'BOSS_ARANA'
      ? userBossSpiderSpriteCanvas
      : biomeBossCanvases[boss.bossType] ?? userBossSpiderSpriteCanvas;

  const destW = boss.bossType === 'BOSS_ARANA' ? 104 : 108;
  const destH = boss.bossType === 'BOSS_ARANA' ? 104 : 108;

  ctx.save();
  ctx.translate(cx + hitJitterX + windupTremorX, feetBaseY - stepLift);
  ctx.rotate(totalAngle);
  ctx.scale(boss.squashX * (1 + idleBreath), boss.squashY * (1 - idleBreath));

  if (bossAtlas) {
    const cellW = bossAtlas.width / 4;
    const cellH = bossAtlas.height / 2;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    if (isHit) {
      ctx.filter = 'brightness(2.2) contrast(1.15)';
    } else if (boss.phase === 3 && isHunting) {
      ctx.filter = 'contrast(1.12) saturate(1.18)';
    }

    ctx.drawImage(
      bossAtlas,
      col * cellW,
      row * cellH,
      cellW,
      cellH,
      Math.round(-destW / 2),
      Math.round(-destH + 10),
      destW,
      destH
    );
    ctx.filter = 'none';
  } else {
    ctx.fillStyle = isHit ? '#ffffff' : '#1e293b';
    ctx.beginPath();
    ctx.ellipse(0, -34, 30, 26, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Biome energy glow when hunting, winding up, or enraged
  if (!boss.defeated && (isHunting || boss.phase >= 2) && !isHit) {
    const eyeGlowAlpha = isHunting ? 0.34 + 0.2 * Math.sin(timeMs * 0.025) : 0.16;
    const eyeY = frameIdx === 5 ? -56 : -50;
    const eyeGrad = ctx.createRadialGradient(0, eyeY, 2, 0, eyeY, 20);
    eyeGrad.addColorStop(0, `rgba(${ar}, ${ag}, ${ab}, ${eyeGlowAlpha})`);
    eyeGrad.addColorStop(1, `rgba(${ar}, ${ag}, ${ab}, 0)`);
    ctx.fillStyle = eyeGrad;
    ctx.beginPath();
    ctx.arc(0, eyeY, 20, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
  ctx.restore();
}

export function drawFloaters2D(ctx: CanvasRenderingContext2D, floaters: FloatingText[]): void {
  ctx.save();
  ctx.font = 'bold 13px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const fl of floaters) {
    const alpha = Math.max(0, Math.min(1, fl.lifeMs / fl.maxLifeMs));
    ctx.globalAlpha = alpha;
    ctx.lineWidth = 3.5;
    ctx.strokeStyle = '#070a14';
    ctx.strokeText(fl.text, fl.x, fl.y);
    ctx.fillStyle = fl.color;
    ctx.fillText(fl.text, fl.x, fl.y);
  }
  ctx.restore();
}

export function drawTileAt(
  ctx: CanvasRenderingContext2D,
  tile: TileType,
  gx: number,
  gy: number,
  pal: BaseArenaPalette = CLASSIC_ARENA_PALETTE,
  tiles?: TileType[][],
  mapSalt = 0,
  isDirt = false,
  wallTheme: WallThemeId = 'stone'
): void {
  const px = gx * TILE_SIZE;
  const py = gy * TILE_SIZE;
  drawFloorTile2D(ctx, gx, gy, px, py, pal, wallTheme);
  if (isDirt && tile !== TileType.WALL) {
    drawDirtTile2D(ctx, gx, gy, px, py);
  }
  if (tile === TileType.WALL) {
    drawWallTile2D(ctx, gx, gy, px, py, pal, tiles, wallTheme);
  } else if (tile === TileType.BLOCK) {
    drawBlockTile2D(ctx, px, py, pal, gx, gy, mapSalt);
  }
}

export function drawTrampoline2D(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  phase: TrampolinePhase,
  _animTimeMs: number
): void {
  if (!userTrampolineSpriteCanvas) return;

  const frameIdx = phase === 'normal' ? 0 : phase === 'charging' ? 1 : 2;
  const cellW = userTrampolineSpriteCanvas.width / 3;
  const cellH = userTrampolineSpriteCanvas.height;

  // All 3 cells align on the exact same stone basin center & baseline (500x800 aspect)
  const destW = 54;
  const destH = Math.round(destW * (cellH / cellW));
  const destX = Math.round(px + TILE_SIZE / 2 - destW / 2);
  const destY = Math.round(py + 41 - destH * 0.975);

  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(
    userTrampolineSpriteCanvas,
    frameIdx * cellW,
    0,
    cellW,
    cellH,
    destX,
    destY,
    destW,
    destH
  );
  ctx.restore();
}
