import modernBombSpriteUrl from '../assets/images/modern_bomb_sprite_1797873312758.jpg';
import specialBombsSheetUrl from '../assets/images/special_bombs_sheet_1797940203848.jpg';
import missingPickupsSheetUrl from '../assets/images/missing_pickups_sheet_1797940204139.jpg';
import explosionFxSheetUrl from '../assets/images/explosion_fx_sheet_1797940205252.jpg';
import charIgnisWalkUrl from '../assets/images/char_ignis_walk_1797940206138.jpg';
import charVoltWalkUrl from '../assets/images/char_volt_walk_1797940206800.jpg';
import charTitanWalkUrl from '../assets/images/char_titan_walk_1797940206949.jpg';
import charClassicActionsUrl from '../assets/images/char_classic_actions_1797943340977.jpg';
import charClassicExtraUrl from '../assets/images/char_classic_extra_1797943368615.jpg';
import charIgnisActionsUrl from '../assets/images/char_ignis_actions_1797943342937.jpg';
import charIgnisExtraUrl from '../assets/images/char_ignis_extra_1797943368413.jpg';
import charVoltActionsUrl from '../assets/images/char_volt_actions_1797943343908.jpg';
import charVoltExtraUrl from '../assets/images/char_volt_extra_1797943369217.jpg';
import charTitanActionsUrl from '../assets/images/char_titan_actions_1797943344573.jpg';
import charTitanExtraUrl from '../assets/images/char_titan_extra_1797943370171.jpg';
import charClassicDeathUrl from '../assets/images/char_classic_death_1798556400993.jpg';
import charIgnisDeathUrl from '../assets/images/char_ignis_death_v2_1798556427486.jpg';
import charVoltDeathUrl from '../assets/images/char_volt_death_v2_1798556431415.jpg';
import charTitanDeathUrl from '../assets/images/char_titan_death_v2_1798556428389.jpg';
import zombieInfectedWalkUrl from '../assets/images/zombie_infected_walk_1798667245105.jpg';
import zombieInfectedDownUrl from '../assets/images/zombie_infected_down_1798667243562.jpg';
import { INFECTION_KNOCKDOWN_DURATION_MS } from '../game/infection';
import { drawCastleArrowTile2D } from './castleCourtyardSprites';
import {
  drawRealTrapSprite2D,
  drawTrapCooldownBadge2D,
  getTrapTerrainPalette,
  type TrapTerrainContext,
} from './trapSpriteAtlas';
import {
  drawVfxEmberSprite,
  drawVfxFlashSprite,
  drawVfxRingSprite,
  drawVfxSmokeSprite,
  drawVfxStarSprite,
} from './vfxSpriteAtlas';
import { getTrapMetaSafe, resolveMageSpellKind } from '../game/trapCatalog';
import { computeBossPhasePulse, getBossPhaseVisualProfile } from '../game/bossVisuals';
import { SKULL_CURSE_META } from '../game/classicMechanics';
import {
  BOSS_DEFEAT_DURATION_MS,
  ENEMY_DEFEAT_DURATION_MS,
  PET_HURT_DEFEAT_MS,
  PLAYER_DEFEAT_DURATION_MS,
  computeBeastAnimFrame,
  computeDefeatPose,
  computeMountTransitionPose,
  computePlayerDeathSequence,
  computeWallBumpPose,
  type DefeatPoseFrame,
  type PlayerDeathSequencePose,
} from '../game/entityAnims';
import {
  AVATAR_BUST_HEIGHT,
  AVATAR_BUST_WIDTH,
  ActionCellSelector,
  ActionSourceSheetKey,
  BOMB_VARIANT_SPRITE_SPECS,
  CHARACTER_ACTION_SOURCE_MAP,
  CHARACTER_ATLAS_SPECS,
  CHARACTER_DEATH_POSE_FRAMES,
  CHARACTER_DEATH_SOURCE_MAP,
  CharacterDeathPoseFrame,
  EGGS_AND_MOUNT_SHEET_PATH,
  EXPLOSION_SPRITE_CELL_MAP,
  ExplosionSpriteRole,
  MISSING_PICKUP_CELL_MAP,
  PixelBounds,
  TRAPS_CONVEYOR_SHEET_PATH,
  computeCharacterBustCropRect,
  computeInsetQuadRect,
  extractHorizontalBlobBounds,
  findLargestOpaqueComponentBounds,
  getMountedRiderLayout,
  pickEvenlySpacedItems,
  resolvePlayerSpritePose,
} from './spriteManifest';
import { BOMB_VARIANTS, computeBombExplosionCells, getEffectiveBombRange } from '../game/bombs';
import { getCharacterDef } from '../game/characters';
import { DESTRUCTIBLE_VARIANT_COUNT } from '../game/dungeon';
import { PET_VARIANTS, powerupIdToPetVariant } from '../game/pets';
import { BOSS_CONFIG } from '../game/rules';
import {
  BaseArenaPalette,
  CLASSIC_ARENA_PALETTE,
  POWERUP_META,
  getWorldBiomeByTheme,
} from '../game/powerups';
import { getEffectiveHeroColors } from '../game/skins';
import {
  BombEntity,
  BombVariantId,
  BossEntity,
  BossTypeId,
  CharacterId,
  ConveyorBelt,
  Direction,
  EnemyEntity,
  EnemyTypeId,
  ExplosionEntity,
  FloatingText,
  ItemPickup,
  PetState,
  PetVariantId,
  PlayerState,
  PowerupId,
  PressureTrap,
  SonarPing,
  TILE_SIZE,
  TileType,
  TrampolinePhase,
  WallThemeId,
} from '../game/types';

const publicAsset = (path: string): string => `${import.meta.env.BASE_URL}${path}`;

const OUTLINE = '#0b1020';
export const USER_WALL_SPRITE_SRC = publicAsset('assets/aistudio/1796405304578_eda2063d.jpg');
export const USER_ICE_WALL_SPRITE_SRC = publicAsset('assets/aistudio/1796495151862_83560901.jpg');
export const USER_VOLCANIC_WALL_SPRITE_SRC = publicAsset('assets/aistudio/1796496037907_8bdd9300.jpg');
export const USER_MOSS_WALL_SPRITE_SRC = publicAsset('assets/aistudio/1796496355720_705c3806.jpg');
export const USER_CORAL_WALL_SPRITE_SRC = publicAsset('assets/aistudio/1796496478761_78a2fe34.jpg');
import {
  drawModernBlockTile2D,
  drawModernFloorTile2D,
  drawModernTrampoline2D,
  drawModernWallTile2D,
  getBoardSpriteVersion,
  getModernDestructibleParticleColor,
  registerBiomeWallAtlas,
} from './boardSprites';
export { DESTRUCTIBLE_VARIANT_COUNT };

export function getTerrainSpriteVersion(): number {
  return getBoardSpriteVersion();
}

export const USER_SPIDER_SPRITE_SRC = publicAsset('assets/sprites/spider_walk_v10_10.jpg');
export const USER_WINGED_ENEMY_SPRITE_SRC = publicAsset('assets/sprites/flyer_flap_v10_10.jpg');
export const USER_BEETLE_SPRITE_SRC = publicAsset('assets/sprites/beetle_walk_v10_10.jpg');

export const USER_BOSS_SPIDER_SPRITE_SRC = publicAsset('assets/sprites/boss_spider_v10_10.jpg');
export const USER_BOSS_ICE_SPRITE_SRC = publicAsset('assets/sprites/boss_ice_titan_1797548147408.jpg');
export const USER_BOSS_MAGMA_SPRITE_SRC = publicAsset('assets/sprites/boss_magma_lord_1797548147462.jpg');
export const USER_BOSS_MOSS_SPRITE_SRC = publicAsset('assets/sprites/boss_moss_guardian_1797548148789.jpg');
export const USER_BOSS_CORAL_SPRITE_SRC = publicAsset('assets/sprites/boss_coral_leviathan_1797548148985.jpg');
export const USER_BOSS_OBSIDIAN_SPRITE_SRC = publicAsset('assets/sprites/boss_obsidian_colossus.jpg');
export const USER_BOSS_SAND_SPRITE_SRC = publicAsset('assets/sprites/boss_sand_colossus.jpg');
export const USER_EGGS_AND_MOUNT_SHEET_SRC = publicAsset(EGGS_AND_MOUNT_SHEET_PATH);
export const USER_TRAPS_CONVEYOR_SHEET_SRC = publicAsset(TRAPS_CONVEYOR_SHEET_PATH);

interface WallSpriteAtlas {
  connectedVariants: HTMLCanvasElement[]; // Unified seamless brick base textures + crack/rock texturizer variants
  soloVariants: HTMLCanvasElement[];      // Full 1x1 stone/ice/volcanic/moss/coral brick pillar variants
  southFaceVariants: HTMLCanvasElement[]; // Exposed 2.5D south lip & bottom masonry/icicles/vines band
}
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

  // Choose ONE consistent brick wall masonry family for all connected walls from horizSlices[0..3]
  // (avoid mixing corner-shadowed topLeftSq/topRightSq or dark bottom rims into interior connected runs)
  const connectedVariants: HTMLCanvasElement[] = [
    buildSeamlessWallTextureVariant(
      horizSlices[1],
      stones[0],
      tileRes,
      { left: 0.04, top: 0.06, right: 0.04, bottom: 0.28 },
      0.14
    ),
    buildSeamlessWallTextureVariant(
      horizSlices[2],
      stones[1 % stones.length],
      tileRes,
      { left: 0.04, top: 0.06, right: 0.04, bottom: 0.28 },
      0.14
    ),
    buildSeamlessWallTextureVariant(
      horizSlices[0],
      horizSlices[2],
      tileRes,
      { left: 0.1, top: 0.06, right: 0.04, bottom: 0.28 },
      0.16
    ),
    buildSeamlessWallTextureVariant(
      horizSlices[3],
      horizSlices[1],
      tileRes,
      { left: 0.04, top: 0.06, right: 0.1, bottom: 0.28 },
      0.16
    ),
  ];

  const soloVariants: HTMLCanvasElement[] = [
    ...stones.map((s) => resizeCanvasUniform(s, tileRes, tileRes)),
    resizeCanvasUniform(topLeftSq, tileRes, tileRes),
    resizeCanvasUniform(topRightSq, tileRes, tileRes),
  ];

  const southFaceVariants: HTMLCanvasElement[] = horizSlices.map((slice) => {
    const sy = Math.round(slice.height * 0.62);
    const sh = Math.max(1, slice.height - sy);
    const cropped = sliceCanvasRegion(slice, 0, sy, slice.width, sh);
    return resizeCanvasUniform(cropped, tileRes, 32);
  });

  return {
    connectedVariants,
    soloVariants,
    southFaceVariants,
  };
}

function tintCanvasWithFilter(source: HTMLCanvasElement, filter: string): HTMLCanvasElement {
  const out = document.createElement('canvas');
  out.width = source.width;
  out.height = source.height;
  const ctx = out.getContext('2d');
  if (ctx) {
    ctx.filter = filter;
    ctx.drawImage(source, 0, 0);
    ctx.filter = 'none';
  }
  return out;
}

function buildTintedWallAtlas(base: WallSpriteAtlas, filter: string): WallSpriteAtlas {
  return {
    connectedVariants: base.connectedVariants.map((c) => tintCanvasWithFilter(c, filter)),
    soloVariants: base.soloVariants.map((c) => tintCanvasWithFilter(c, filter)),
    southFaceVariants: base.southFaceVariants.map((c) => tintCanvasWithFilter(c, filter)),
  };
}

function processWallSpriteImage(theme: WallThemeId, rawImage: HTMLImageElement | null): void {
  if (!rawImage) return;
  try {
    const atlas = buildWallAtlasFromImage(rawImage);
    if (!atlas) return;
    registerBiomeWallAtlas(theme, atlas);
    if (theme === 'volcanic') {
      const obsidianAtlas = buildTintedWallAtlas(
        atlas,
        'hue-rotate(248deg) saturate(1.45) brightness(0.86) contrast(1.2)'
      );
      registerBiomeWallAtlas('obsidian', obsidianAtlas);
    } else if (theme === 'stone') {
      const sandstoneAtlas = buildTintedWallAtlas(
        atlas,
        'sepia(0.85) saturate(1.65) hue-rotate(-6deg) brightness(1.08)'
      );
      registerBiomeWallAtlas('sandstone', sandstoneAtlas);
    }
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

export function getDestructibleParticleColor(
  gx: number,
  gy: number,
  mapSalt = 0,
  wallTheme: WallThemeId = 'stone'
): string {
  return getModernDestructibleParticleColor(gx, gy, mapSalt, wallTheme);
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
  preprocessedSpriteSheet.onload = () => rebuildDeathEchoPhantomAtlas();
  preprocessedSpriteSheet.src = USER_PLAYER_TRANSPARENT_SRC;
}

const atlas48SpriteSheet: HTMLImageElement | null =
  typeof Image !== 'undefined' ? new Image() : null;
if (atlas48SpriteSheet) {
  atlas48SpriteSheet.onload = () => rebuildDeathEchoPhantomAtlas();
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
export const USER_PET_CRIMSON_SRC = publicAsset('assets/sprites/pet_crimson_drake.jpg');
export const USER_PET_CYAN_SRC = publicAsset('assets/sprites/pet_cyan_fox.jpg');
export const USER_PET_EMERALD_SRC = publicAsset('assets/sprites/pet_emerald_dino.jpg');

let userBeastSpriteCanvas: HTMLCanvasElement | null = null;
const beastVariantCanvasCache: Partial<Record<PetVariantId, HTMLCanvasElement>> = {};
const userBeastRawImage: HTMLImageElement | null =
  typeof Image !== 'undefined' ? new Image() : null;

interface PetCellPick {
  srcRow: number;
  srcCol: number;
  flipX?: boolean;
}

/**
 * Slices a 4x4 generated pet spritesheet into a clean normalized 4x4 directional atlas:
 * row 0 = DOWN, row 1 = UP, row 2 = LEFT, row 3 = RIGHT.
 * Trims a small cell inset so any thin divider lines never leak into sprites.
 */
function buildNormalizedPet4x4Atlas(
  img: HTMLImageElement,
  rowPicks: readonly (readonly PetCellPick[])[],
  insetRatio = 0.03
): HTMLCanvasElement | null {
  const sw = img.naturalWidth;
  const sh = img.naturalHeight;
  if (sw <= 0 || sh <= 0) return null;

  const keyed = createMagentaKeyedCanvas(img, {
    seedMinR: 185,
    seedMinB: 185,
    seedMaxG: 95,
    expandMinR: 115,
    expandMinB: 115,
    expandMaxG: 110,
    expandMinRG: 48,
    expandMinBG: 48,
    expandMaxRB: 95,
    fringeMaxRB: 95,
    fringePasses: 2,
  });
  if (!keyed) return null;

  const cols = 4;
  const rows = 4;
  const cellW = keyed.width / cols;
  const cellH = keyed.height / rows;
  const dstCell = 64;
  const atlas = document.createElement('canvas');
  atlas.width = dstCell * cols;
  atlas.height = dstCell * rows;
  const aCtx = atlas.getContext('2d');
  if (!aCtx) return null;
  aCtx.imageSmoothingEnabled = false;

  const padX = Math.max(0, Math.round(cellW * insetRatio));
  const padY = Math.max(0, Math.round(cellH * insetRatio));

  for (let dr = 0; dr < rows; dr++) {
    const picks = rowPicks[dr];
    if (!picks) continue;
    const frameBounds: Array<{ pick: PetCellPick; bounds: PixelBounds; ry: number; bw: number; bh: number } | null> = [];
    let maxRowBw = 1;
    let maxRowBh = 1;
    let maxRelBottom = 0;

    for (let dc = 0; dc < cols; dc++) {
      const pick = picks[dc] ?? picks[0];
      const rx = pick.srcCol * cellW + padX;
      const ry = pick.srcRow * cellH + padY;
      const rw = Math.max(1, cellW - padX * 2);
      const rh = Math.max(1, cellH - padY * 2);
      const bounds = getOpaqueBounds(keyed, rx, ry, rw, rh);
      if (!bounds) {
        frameBounds.push(null);
        continue;
      }
      const bw = bounds.maxX - bounds.minX + 1;
      const bh = bounds.maxY - bounds.minY + 1;
      if (bw > maxRowBw) maxRowBw = bw;
      if (bh > maxRowBh) maxRowBh = bh;
      const relBottom = bounds.maxY - ry;
      if (relBottom > maxRelBottom) maxRelBottom = relBottom;
      frameBounds.push({ pick, bounds, ry, bw, bh });
    }

    const pad = 2;
    // Share a consistent scale across all 4 frames in the same directional row so stride silhouettes never warp size
    const rowScale = Math.min((dstCell - pad * 2) / maxRowBw, (dstCell - pad * 2) / maxRowBh);

    for (let dc = 0; dc < cols; dc++) {
      const fb = frameBounds[dc];
      if (!fb) continue;
      const { pick, bounds, ry, bw, bh } = fb;
      const dw = Math.max(1, Math.round(bw * rowScale));
      const dh = Math.max(1, Math.round(bh * rowScale));
      const relBottom = bounds.maxY - ry;
      // Preserve gentle natural paw lift between stride frames without allowing sheet misalignment jitter
      const pawLiftPx = Math.min(3, Math.max(0, Math.round((maxRelBottom - relBottom) * rowScale)));
      const ox = dc * dstCell + Math.round((dstCell - dw) / 2);
      const oy = dr * dstCell + Math.round(dstCell - pad - dh - pawLiftPx);

      if (pick.flipX) {
        aCtx.save();
        aCtx.translate(dc * dstCell + dstCell / 2, oy + dh / 2);
        aCtx.scale(-1, 1);
        aCtx.drawImage(keyed, bounds.minX, bounds.minY, bw, bh, -dw / 2, -dh / 2, dw, dh);
        aCtx.restore();
      } else {
        aCtx.drawImage(keyed, bounds.minX, bounds.minY, bw, bh, ox, oy, dw, dh);
      }
    }
  }
  return atlas;
}

function getVariantBeastCanvas(variant: PetVariantId): HTMLCanvasElement | null {
  if (variant === 'amber') return userBeastSpriteCanvas;
  return beastVariantCanvasCache[variant] ?? userBeastSpriteCanvas;
}

function processBeastSpriteImage(): void {
  if (!userBeastRawImage) return;
  try {
    const amberRows: readonly (readonly PetCellPick[])[] = [
      [0, 1, 2, 3].map((c) => ({ srcRow: 0, srcCol: c })),
      [0, 1, 2, 3].map((c) => ({ srcRow: 1, srcCol: c })),
      [0, 1, 2, 3].map((c) => ({ srcRow: 2, srcCol: c })),
      [0, 1, 2, 3].map((c) => ({ srcRow: 3, srcCol: c })),
    ];
    userBeastSpriteCanvas =
      buildNormalizedPet4x4Atlas(userBeastRawImage, amberRows, 0.025) ??
      createMagentaKeyedCanvas(userBeastRawImage);
    notifySpriteSheetsReady();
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

if (typeof Image !== 'undefined') {
  const uniquePetSpecs: ReadonlyArray<{
    variant: Exclude<PetVariantId, 'amber'>;
    src: string;
    insetRatio: number;
    rowPicks: readonly (readonly PetCellPick[])[];
  }> = [
    {
      variant: 'crimson',
      src: USER_PET_CRIMSON_SRC,
      insetRatio: 0.045,
      rowPicks: [
        [0, 1, 2, 3].map((c) => ({ srcRow: 0, srcCol: c })),
        [0, 1, 2, 3].map((c) => ({ srcRow: 1, srcCol: c })),
        [
          { srcRow: 2, srcCol: 1, flipX: true },
          { srcRow: 3, srcCol: 1, flipX: true },
          { srcRow: 3, srcCol: 2, flipX: true },
          { srcRow: 3, srcCol: 3, flipX: true },
        ],
        [
          { srcRow: 2, srcCol: 1 },
          { srcRow: 3, srcCol: 1 },
          { srcRow: 3, srcCol: 2 },
          { srcRow: 3, srcCol: 3 },
        ],
      ],
    },
    {
      variant: 'cyan',
      src: USER_PET_CYAN_SRC,
      insetRatio: 0.025,
      rowPicks: [
        [0, 1, 2, 3].map((c) => ({ srcRow: 0, srcCol: c })),
        [0, 1, 2, 3].map((c) => ({ srcRow: 1, srcCol: c })),
        [
          { srcRow: 2, srcCol: 1, flipX: true },
          { srcRow: 2, srcCol: 2, flipX: true },
          { srcRow: 2, srcCol: 3, flipX: true },
          { srcRow: 3, srcCol: 1, flipX: true },
        ],
        [
          { srcRow: 2, srcCol: 1 },
          { srcRow: 2, srcCol: 2 },
          { srcRow: 2, srcCol: 3 },
          { srcRow: 3, srcCol: 1 },
        ],
      ],
    },
    {
      variant: 'emerald',
      src: USER_PET_EMERALD_SRC,
      insetRatio: 0.025,
      rowPicks: [
        [0, 1, 2, 3].map((c) => ({ srcRow: 0, srcCol: c })),
        [0, 1, 2, 3].map((c) => ({ srcRow: 1, srcCol: c })),
        [0, 1, 2, 3].map((c) => ({ srcRow: 3, srcCol: c })),
        [0, 1, 2, 3].map((c) => ({ srcRow: 2, srcCol: c })),
      ],
    },
  ];

  for (const spec of uniquePetSpecs) {
    const img = new Image();
    const process = () => {
      try {
        const atlas = buildNormalizedPet4x4Atlas(img, spec.rowPicks, spec.insetRatio);
        if (atlas) {
          beastVariantCanvasCache[spec.variant] = atlas;
          notifySpriteSheetsReady();
        }
      } catch {
        // Ignore decode failure
      }
    };
    img.onload = process;
    img.src = spec.src;
    if (img.complete && img.naturalWidth > 0) {
      process();
    }
  }
}

// Authoring row map: DOWN=0, UP=1, LEFT=2 (mirrored from right-facing stride row 2), RIGHT=3 (row 2)
let userSpiderSpriteCanvas: HTMLCanvasElement | null = null;
const userSpiderRawImage: HTMLImageElement | null =
  typeof Image !== 'undefined' ? new Image() : null;

const SPIDER_ROW_MAP: ReadonlyArray<{ srcRow: number; flipX?: boolean }> = [
  { srcRow: 0 },
  { srcRow: 1 },
  { srcRow: 2, flipX: true },
  { srcRow: 2 },
];

function processSpiderSpriteImage(): void {
  if (!userSpiderRawImage) return;
  try {
    userSpiderSpriteCanvas = buildNormalized4x4EnemyAtlas(userSpiderRawImage, 'center', SPIDER_ROW_MAP);
    enemyBiomeAtlasCache.clear();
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

// Authoring 4x2 combat pose atlas for Mutant Mother Spider boss (boss_spider_v10_10.jpg, 1376x768 4x3 grid):
// Row 0: [0] wide stance, [1] stepped walk stride, [2] asymmetric left claw slash, [3] mirrored right claw slash
// Row 1: [4] poised stance, [5] giant horned rear-up roar, [6] forward crouch lunge, [7] low crouch recover
let userBossSpiderSpriteCanvas: HTMLCanvasElement | null = null;
const userBossSpiderRawImage: HTMLImageElement | null =
  typeof Image !== 'undefined' ? new Image() : null;

function cropBossSpiderBox(
  img: HTMLImageElement,
  sx: number,
  sy: number,
  sw: number,
  sh: number
): HTMLCanvasElement | null {
  const cw = Math.max(1, Math.round(sw));
  const ch = Math.max(1, Math.round(sh));
  const temp = document.createElement('canvas');
  temp.width = cw;
  temp.height = ch;
  const tctx = temp.getContext('2d', { willReadFrequently: true });
  if (!tctx) return null;
  tctx.drawImage(img, Math.round(sx), Math.round(sy), cw, ch, 0, 0, cw, ch);
  return keyMagentaCanvas(temp, {
    seedMinR: 185,
    seedMinB: 145,
    seedMaxG: 80,
    seedMinRG: 105,
    seedMinBG: 70,
    expandMinR: 105,
    expandMinB: 95,
    expandMaxG: 90,
    expandMinRG: 50,
    expandMinBG: 45,
    expandMaxRB: 90,
    fringeMaxRB: 90,
    fringePasses: 3,
  });
}

function processBossSpiderSpriteImage(): void {
  if (!userBossSpiderRawImage) return;
  try {
    const W = userBossSpiderRawImage.naturalWidth;
    const H = userBossSpiderRawImage.naturalHeight;
    if (!W || !H) return;

    const colW = W / 4;
    const mx = Math.max(6, Math.round(W * 0.008));
    const my = Math.max(6, Math.round(H * 0.012));
    const yRow1 = Math.round(H * 0.333);
    const yRow2 = Math.round(H * 0.666);

    const frameSpecs: ReadonlyArray<{ x0: number; y0: number; x1: number; y1: number; flipX?: boolean }> = [
      { x0: mx, y0: my, x1: colW - mx, y1: yRow1 - my }, // [0] wide stance (Col 0 Top)
      { x0: mx, y0: yRow1 + my, x1: colW - mx, y1: yRow2 - my }, // [1] walk stride (Col 0 Mid)
      { x0: colW * 2 + mx, y0: yRow2 + my, x1: colW * 3 - mx, y1: H - my }, // [2] left claw slash (Col 2 Bot)
      { x0: colW * 2 + mx, y0: yRow2 + my, x1: colW * 3 - mx, y1: H - my, flipX: true }, // [3] right claw slash
      { x0: colW * 3 + mx, y0: my, x1: W - mx, y1: yRow1 - my }, // [4] poised stance (Col 3 Top)
      { x0: colW + mx, y0: Math.round(H * 0.54), x1: colW * 2 - mx, y1: H - my }, // [5] horned rear-up roar (Col 1 Bot)
      { x0: mx, y0: yRow2 + my, x1: colW - mx, y1: H - my }, // [6] forward crouch lunge (Col 0 Bot)
      { x0: colW * 3 + mx, y0: yRow2 + my, x1: W - mx, y1: H - my }, // [7] low crouch recover (Col 3 Bot)
    ];

    const dstCell = 280;
    const pad = 16;
    const maxDraw = dstCell - pad * 2;
    const atlas = document.createElement('canvas');
    atlas.width = dstCell * 4;
    atlas.height = dstCell * 2;
    const actx = atlas.getContext('2d');
    if (!actx) return;
    actx.imageSmoothingEnabled = true;
    actx.imageSmoothingQuality = 'high';

    for (let i = 0; i < frameSpecs.length; i++) {
      const spec = frameSpecs[i];
      const cell = cropBossSpiderBox(
        userBossSpiderRawImage,
        spec.x0,
        spec.y0,
        spec.x1 - spec.x0,
        spec.y1 - spec.y0
      );
      if (!cell) continue;
      const bounds = getOpaqueBounds(cell, 0, 0, cell.width, cell.height);
      if (!bounds) continue;
      const bw = bounds.maxX - bounds.minX + 1;
      const bh = bounds.maxY - bounds.minY + 1;
      const scale = Math.min(maxDraw / bw, maxDraw / bh);
      const dw = Math.max(1, Math.round(bw * scale));
      const dh = Math.max(1, Math.round(bh * scale));
      const col = i % 4;
      const row = Math.floor(i / 4);
      const dx = Math.round(col * dstCell + (dstCell - dw) / 2);
      const dy = Math.round(row * dstCell + dstCell - pad - dh);

      if (spec.flipX) {
        actx.save();
        actx.translate(dx + dw, dy);
        actx.scale(-1, 1);
        actx.drawImage(cell, bounds.minX, bounds.minY, bw, bh, 0, 0, dw, dh);
        actx.restore();
      } else {
        actx.drawImage(cell, bounds.minX, bounds.minY, bw, bh, dx, dy, dw, dh);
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

const DEFAULT_4X4_ROW_MAP: ReadonlyArray<{ srcRow: number; flipX?: boolean }> = [
  { srcRow: 0 },
  { srcRow: 1 },
  { srcRow: 2 },
  { srcRow: 3 },
];

const SIDE_LEFT_MIRRORED_ROW_MAP: ReadonlyArray<{ srcRow: number; flipX?: boolean }> = [
  { srcRow: 0 },
  { srcRow: 1 },
  { srcRow: 2 },
  { srcRow: 2, flipX: true },
];

function buildNormalized4x4EnemyAtlas(
  rawImg: HTMLImageElement,
  verticalAlign: 'bottom' | 'center',
  rowMap: ReadonlyArray<{ srcRow: number; flipX?: boolean }> = DEFAULT_4X4_ROW_MAP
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

  for (let dstRow = 0; dstRow < 4; dstRow++) {
    const mapCfg = rowMap[dstRow] ?? { srcRow: dstRow };
    for (let c = 0; c < 4; c++) {
      const bounds = getOpaqueBounds(
        keyed,
        c * srcCellW,
        mapCfg.srcRow * srcCellH,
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
          ? Math.round(dstRow * dstCell + dstCell - pad - dh)
          : Math.round(dstRow * dstCell + (dstCell - dh) / 2);

      if (mapCfg.flipX) {
        actx.save();
        actx.translate(dx + dw, dy);
        actx.scale(-1, 1);
        actx.drawImage(keyed, bounds.minX, bounds.minY, bw, bh, 0, 0, dw, dh);
        actx.restore();
      } else {
        actx.drawImage(keyed, bounds.minX, bounds.minY, bw, bh, dx, dy, dw, dh);
      }
    }
  }
  return atlas;
}

let userWingedEnemyCanvas: HTMLCanvasElement | null = null;
let userBeetleEnemyCanvas: HTMLCanvasElement | null = null;
let userDeathEchoCanvas: HTMLCanvasElement | null = null;
const enemyBiomeAtlasCache = new Map<string, HTMLCanvasElement>();

const characterCompactAtlasCache = new Map<string, HTMLCanvasElement>();

function parseHexColorRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const n = parseInt(full, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function getCharacterRemappedAtlas(
  baseSource: HTMLImageElement,
  characterId: CharacterId
): CanvasImageSource {
  if (characterId === 'classic') return baseSource;
  const cached = characterCompactAtlasCache.get(characterId);
  if (cached) return cached;

  try {
    const w = baseSource.naturalWidth || 192;
    const h = baseSource.naturalHeight || 192;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return baseSource;

    ctx.drawImage(baseSource, 0, 0, w, h);
    const imgData = ctx.getImageData(0, 0, w, h);
    const d = imgData.data;

    const charDef = getCharacterDef(characterId);
    const [hR, hG, hB] = parseHexColorRgb(charDef.palette.helmet);
    const [hsR, hsG, hsB] = parseHexColorRgb(charDef.palette.helmetShade);
    const [sR, sG, sB] = parseHexColorRgb(charDef.palette.suit);
    const [ssR, ssG, ssB] = parseHexColorRgb(charDef.palette.suitShade);
    const [aR, aG, aB] = parseHexColorRgb(charDef.palette.accent);

    for (let i = 0; i < d.length; i += 4) {
      const a = d[i + 3];
      if (a < 20) continue;
      const r = d[i];
      const g = d[i + 1];
      const b = d[i + 2];
      const maxC = Math.max(r, g, b);
      const minC = Math.min(r, g, b);
      const sat = maxC - minC;

      // Preserve crisp black ink outlines and eyes
      if (maxC < 70) continue;

      // Preserve warm face skin tones (peach/beige: r high, g mid, b lower)
      const isSkin = r > 175 && g > 125 && g < 215 && b < 175 && r - b > 36 && r - g < 75;
      if (isSkin) continue;

      // Blue suit / boots -> character suit palette
      if (b > r + 18 && b > g + 6 && sat > 22) {
        const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
        const bright = lum > 0.42;
        d[i] = Math.min(255, Math.round((bright ? sR : ssR) * (0.72 + lum * 0.55)));
        d[i + 1] = Math.min(255, Math.round((bright ? sG : ssG) * (0.72 + lum * 0.55)));
        d[i + 2] = Math.min(255, Math.round((bright ? sB : ssB) * (0.72 + lum * 0.55)));
        continue;
      }

      // Red / magenta pom-pom & belt buckle -> character accent palette
      if (r > b + 24 && r > g + 28 && sat > 36) {
        const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
        d[i] = Math.min(255, Math.round(aR * (0.75 + lum * 0.5)));
        d[i + 1] = Math.min(255, Math.round(aG * (0.75 + lum * 0.5)));
        d[i + 2] = Math.min(255, Math.round(aB * (0.75 + lum * 0.5)));
        continue;
      }

      // White / silver helmet & gloves -> character helmet armor tint
      if (maxC >= 168 && sat <= 46) {
        const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
        const isLit = lum >= 0.78;
        const tR = isLit ? hR : hsR;
        const tG = isLit ? hG : hsG;
        const tB = isLit ? hB : hsB;
        d[i] = Math.min(255, Math.round(r * 0.25 + tR * 0.75));
        d[i + 1] = Math.min(255, Math.round(g * 0.25 + tG * 0.75));
        d[i + 2] = Math.min(255, Math.round(b * 0.25 + tB * 0.75));
      }
    }

    ctx.putImageData(imgData, 0, 0);
    characterCompactAtlasCache.set(characterId, canvas);
    return canvas;
  } catch {
    return baseSource;
  }
}

function rebuildDeathEchoPhantomAtlas(): void {
  characterCompactAtlasCache.clear();
  try {
    const source =
      atlas48SpriteSheet && atlas48SpriteSheet.complete && atlas48SpriteSheet.naturalWidth >= 192
        ? atlas48SpriteSheet
        : preprocessedSpriteSheet && preprocessedSpriteSheet.complete && preprocessedSpriteSheet.naturalWidth >= 192
          ? preprocessedSpriteSheet
          : null;
    if (!source) return;

    const w = source.naturalWidth || 192;
    const h = source.naturalHeight || 192;
    const out = document.createElement('canvas');
    out.width = w;
    out.height = h;
    const ctx = out.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;

    ctx.drawImage(source, 0, 0, w, h);
    const imgData = ctx.getImageData(0, 0, w, h);
    const d = imgData.data;

    for (let i = 0; i < d.length; i += 4) {
      const a = d[i + 3];
      if (a < 16) {
        d[i + 3] = 0;
        continue;
      }
      const r = d[i];
      const g = d[i + 1];
      const b = d[i + 2];
      const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;

      // Translucent cyan spectral shading while preserving sharp retro ink outlines
      if (lum < 0.22) {
        d[i] = 10;
        d[i + 1] = 48;
        d[i + 2] = 86;
        d[i + 3] = Math.round(a * 0.92);
      } else {
        d[i] = Math.min(255, Math.round(70 + lum * 120));
        d[i + 1] = Math.min(255, Math.round(195 + lum * 60));
        d[i + 2] = 255;
        d[i + 3] = Math.round(a * 0.82);
      }
    }

    ctx.putImageData(imgData, 0, 0);
    userDeathEchoCanvas = out;
    enemyBiomeAtlasCache.clear();
    notifySpriteSheetsReady();
  } catch {
    // Ignore canvas security restrictions
  }
}

rebuildDeathEchoPhantomAtlas();

const userWingedEnemyRawImage: HTMLImageElement | null =
  typeof Image !== 'undefined' ? new Image() : null;
if (userWingedEnemyRawImage) {
  const process = () => {
    try {
      userWingedEnemyCanvas = buildNormalized4x4EnemyAtlas(
        userWingedEnemyRawImage,
        'center',
        SIDE_LEFT_MIRRORED_ROW_MAP
      );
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
      userBeetleEnemyCanvas = buildNormalized4x4EnemyAtlas(
        userBeetleEnemyRawImage,
        'bottom',
        SIDE_LEFT_MIRRORED_ROW_MAP
      );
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

function getBiomeTintedEnemyAtlas(
  type: EnemyTypeId,
  theme: WallThemeId = 'stone'
): HTMLCanvasElement | null {
  if (type === 'DEATH_ECHO') {
    if (!userDeathEchoCanvas) {
      rebuildDeathEchoPhantomAtlas();
    }
    return userDeathEchoCanvas;
  }

  const base =
    type === 'VOLADOR'
      ? userWingedEnemyCanvas
      : type === 'ESCARABAJO'
        ? userBeetleEnemyCanvas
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

    if (type === 'VOLADOR') {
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
  { bossType: 'BOSS_OBSIDIANA', src: USER_BOSS_OBSIDIAN_SPRITE_SRC },
  { bossType: 'BOSS_ARENA', src: USER_BOSS_SAND_SPRITE_SRC },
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

export const USER_BOMB_SPRITE_SRC = modernBombSpriteUrl;

interface ModernBombSpriteCache {
  canvas: HTMLCanvasElement;
  cropX: number;
  cropY: number;
  cropW: number;
  cropH: number;
  sphereCenterX: number;
  sphereCenterY: number;
  sphereRadius: number;
  sparkTipX: number;
  sparkTipY: number;
  hasSpark: boolean;
}

const spriteSheetListeners = new Set<() => void>();
let spriteSheetsVersion = 0;

function notifySpriteSheetsReady(): void {
  spriteSheetsVersion++;
  for (const listener of spriteSheetListeners) {
    listener();
  }
}

export function getSpriteSheetsVersion(): number {
  return spriteSheetsVersion;
}

export function subscribeSpriteSheetsReady(cb: () => void): () => void {
  spriteSheetListeners.add(cb);
  return () => {
    spriteSheetListeners.delete(cb);
  };
}

let modernBombCache: ModernBombSpriteCache | null = null;
const bombVariantCaches: Partial<Record<BombVariantId, ModernBombSpriteCache>> = {};
const bombVariantDataUrls: Partial<Record<BombVariantId, string>> = {};
const modernBombRawImage: HTMLImageElement | null =
  typeof Image !== 'undefined' ? new Image() : null;

const missingPickupCanvases: Partial<Record<PowerupId, HTMLCanvasElement>> = {};
const spikeTrapSprites: Record<'idle' | 'warning' | 'triggered' | 'cooldown', HTMLCanvasElement | null> = {
  idle: null,
  warning: null,
  triggered: null,
  cooldown: null,
};
const frostTrapSprites: Record<'idle' | 'warning' | 'triggered' | 'cooldown', HTMLCanvasElement | null> = {
  idle: null,
  warning: null,
  triggered: null,
  cooldown: null,
};
let conveyorBeltSprite: HTMLCanvasElement | null = null;
const missingPickupDataUrls: Partial<Record<PowerupId, string>> = {};

const explosionBaseCanvases: Partial<Record<ExplosionSpriteRole, HTMLCanvasElement>> = {};
const explosionTintedCache = new Map<string, HTMLCanvasElement>();

const dedicatedCharacterAtlases: Partial<Record<CharacterId, HTMLCanvasElement>> = {};
const characterAvatarDataUrls: Partial<Record<CharacterId, string>> = {};

function extractAlphaChannel(canvas: HTMLCanvasElement): {
  alpha: Uint8Array;
  width: number;
  height: number;
} | null {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  const width = canvas.width;
  const height = canvas.height;
  const data = ctx.getImageData(0, 0, width, height).data;
  const alpha = new Uint8Array(width * height);
  for (let i = 0; i < alpha.length; i++) {
    alpha[i] = data[(i << 2) + 3];
  }
  return { alpha, width, height };
}

function bakeBombSpriteFromCanvas(
  source: HTMLCanvasElement,
  sx: number,
  sy: number,
  sw: number,
  sh: number,
  variant: BombVariantId
): ModernBombSpriteCache | null {
  const bounds = getOpaqueBounds(source, sx, sy, sw, sh);
  if (!bounds) return null;
  const cropW = bounds.maxX - bounds.minX + 1;
  const cropH = bounds.maxY - bounds.minY + 1;
  const maxDim = Math.max(cropW, cropH);
  const bakeScale = 96 / maxDim;
  const bakedW = Math.max(1, Math.round(cropW * bakeScale));
  const bakedH = Math.max(1, Math.round(cropH * bakeScale));

  const baked = document.createElement('canvas');
  baked.width = bakedW;
  baked.height = bakedH;
  const bctx = baked.getContext('2d');
  if (!bctx) return null;
  bctx.imageSmoothingEnabled = false;
  bctx.drawImage(source, bounds.minX, bounds.minY, cropW, cropH, 0, 0, bakedW, bakedH);

  const spec = BOMB_VARIANT_SPRITE_SPECS[variant];
  return {
    canvas: baked,
    cropX: 0,
    cropY: 0,
    cropW: bakedW,
    cropH: bakedH,
    sphereCenterX: bakedW * spec.sphereCenterRatioX,
    sphereCenterY: bakedH * spec.sphereCenterRatioY,
    sphereRadius: bakedW * spec.sphereRadiusRatio,
    sparkTipX: bakedW * spec.sparkTipRatioX,
    sparkTipY: bakedH * spec.sparkTipRatioY,
    hasSpark: spec.hasSpark,
  };
}

function processBombSpriteImage(): void {
  if (!modernBombRawImage) return;
  try {
    const W = modernBombRawImage.naturalWidth;
    const H = modernBombRawImage.naturalHeight;
    if (!W || !H) return;

    const keyed = createMagentaKeyedCanvas(modernBombRawImage, {
      seedMinR: 200,
      seedMinB: 200,
      seedMaxG: 65,
      expandMinR: 115,
      expandMinB: 115,
      expandMaxG: 85,
      expandMinRG: 55,
      expandMinBG: 55,
      expandMaxRB: 78,
      fringeMaxRB: 78,
      fringePasses: 2,
    });
    if (!keyed) return;

    const cache = bakeBombSpriteFromCanvas(keyed, 0, 0, W, H, 'classic');
    if (!cache) return;
    modernBombCache = cache;
    bombVariantCaches.classic = cache;
    bombVariantDataUrls.classic = cache.canvas.toDataURL('image/png');
    notifySpriteSheetsReady();
  } catch {
    // Ignored if canvas cross-origin or security restriction
  }
}

if (modernBombRawImage) {
  modernBombRawImage.onload = processBombSpriteImage;
  modernBombRawImage.src = USER_BOMB_SPRITE_SRC;
  if (modernBombRawImage.complete && modernBombRawImage.naturalWidth > 0) {
    processBombSpriteImage();
  }
}

const specialBombsRawImage: HTMLImageElement | null =
  typeof Image !== 'undefined' ? new Image() : null;
if (specialBombsRawImage) {
  const processSpecialBombs = () => {
    try {
      const keyed = createMagentaKeyedCanvas(specialBombsRawImage, {
        seedMinR: 195,
        seedMinB: 195,
        seedMaxG: 75,
        expandMinR: 115,
        expandMinB: 115,
        expandMaxG: 90,
        expandMinRG: 50,
        expandMinBG: 50,
        expandMaxRB: 82,
        fringeMaxRB: 82,
        fringePasses: 2,
      });
      if (!keyed) return;

      const variants: BombVariantId[] = ['pierce', 'cryo', 'cluster', 'remote'];
      for (const variant of variants) {
        const spec = BOMB_VARIANT_SPRITE_SPECS[variant];
        if (!spec.cell) continue;
        const rect = computeInsetQuadRect(keyed.width, keyed.height, spec.cell.col, spec.cell.row, 0.015);
        const cache = bakeBombSpriteFromCanvas(keyed, rect.x, rect.y, rect.w, rect.h, variant);
        if (cache) {
          bombVariantCaches[variant] = cache;
          bombVariantDataUrls[variant] = cache.canvas.toDataURL('image/png');
        }
      }
      notifySpriteSheetsReady();
    } catch {
      // Ignored if canvas cross-origin or security restriction
    }
  };
  specialBombsRawImage.onload = processSpecialBombs;
  specialBombsRawImage.src = specialBombsSheetUrl;
  if (specialBombsRawImage.complete && specialBombsRawImage.naturalWidth > 0) {
    processSpecialBombs();
  }
}

const missingPickupsRawImage: HTMLImageElement | null =
  typeof Image !== 'undefined' ? new Image() : null;
if (missingPickupsRawImage) {
  const processMissingPickups = () => {
    try {
      const keyed = createMagentaKeyedCanvas(missingPickupsRawImage, {
        seedMinR: 195,
        seedMinB: 195,
        seedMaxG: 75,
        expandMinR: 115,
        expandMinB: 115,
        expandMaxG: 90,
        expandMinRG: 50,
        expandMinBG: 50,
        expandMaxRB: 82,
        fringeMaxRB: 82,
        fringePasses: 2,
      });
      if (!keyed) return;

      const alphaBuf = extractAlphaChannel(keyed);
      if (!alphaBuf) return;

      const cellW = keyed.width / 4;
      const cellH = keyed.height / 2;

      for (const [rawId, cell] of Object.entries(MISSING_PICKUP_CELL_MAP)) {
        if (!cell) continue;
        const id = rawId as PowerupId;
        const rx = cell.col * cellW;
        const ry = cell.row * cellH;
        // Connected-component extraction cleanly drops the white-outlined text captions below each icon.
        const bounds =
          findLargestOpaqueComponentBounds(
            alphaBuf.alpha,
            alphaBuf.width,
            alphaBuf.height,
            24,
            rx,
            ry,
            cellW,
            cellH
          ) ?? getOpaqueBounds(keyed, rx, ry, cellW, cellH * 0.78);
        if (!bounds) continue;

        const bw = bounds.maxX - bounds.minX + 1;
        const bh = bounds.maxY - bounds.minY + 1;
        const dstSize = 96;
        const pad = 4;
        const scale = Math.min((dstSize - pad * 2) / bw, (dstSize - pad * 2) / bh);
        const dw = Math.max(1, Math.round(bw * scale));
        const dh = Math.max(1, Math.round(bh * scale));

        const baked = document.createElement('canvas');
        baked.width = dstSize;
        baked.height = dstSize;
        const bctx = baked.getContext('2d');
        if (!bctx) continue;
        bctx.imageSmoothingEnabled = false;
        bctx.drawImage(
          keyed,
          bounds.minX,
          bounds.minY,
          bw,
          bh,
          Math.round((dstSize - dw) / 2),
          Math.round((dstSize - dh) / 2),
          dw,
          dh
        );

        missingPickupCanvases[id] = baked;
        missingPickupDataUrls[id] = baked.toDataURL('image/png');
      }
      notifySpriteSheetsReady();
    } catch {
      // Ignored if canvas cross-origin or security restriction
    }
  };
  missingPickupsRawImage.onload = processMissingPickups;
  missingPickupsRawImage.src = missingPickupsSheetUrl;
  if (missingPickupsRawImage.complete && missingPickupsRawImage.naturalWidth > 0) {
    processMissingPickups();
  }

  // Dedicated authentic mount saddle + 4 pet eggs icon sheet (overrides shared atlas4x2 eggs/mount)
  const eggsMountIds: readonly PowerupId[] = [
    'MOUNT_BEAST',
    'PET_EGG_AMBER',
    'PET_EGG_CRIMSON',
    'PET_EGG_CYAN',
    'PET_EGG_EMERALD',
  ];
  const eggsMountRawImage = new Image();
  const processEggsAndMount = () => {
    try {
      const keyed = createMagentaKeyedCanvas(eggsMountRawImage, {
        seedMinR: 185,
        seedMinB: 185,
        seedMaxG: 95,
        expandMinR: 115,
        expandMinB: 115,
        expandMaxG: 115,
        expandMinRG: 45,
        expandMinBG: 45,
        expandMaxRB: 95,
        fringeMaxRB: 95,
        fringePasses: 2,
      });
      if (!keyed) return;
      const cellW = keyed.width / eggsMountIds.length;
      const cellH = keyed.height;
      for (let i = 0; i < eggsMountIds.length; i++) {
        const id = eggsMountIds[i];
        const rx = i * cellW;
        const bounds = getOpaqueBounds(keyed, rx, 0, cellW, cellH);
        if (!bounds) continue;
        const bw = bounds.maxX - bounds.minX + 1;
        const bh = bounds.maxY - bounds.minY + 1;
        const dstSize = 96;
        const pad = 6;
        const scale = Math.min((dstSize - pad * 2) / bw, (dstSize - pad * 2) / bh);
        const dw = Math.max(1, Math.round(bw * scale));
        const dh = Math.max(1, Math.round(bh * scale));
        const baked = document.createElement('canvas');
        baked.width = dstSize;
        baked.height = dstSize;
        const bctx = baked.getContext('2d');
        if (!bctx) continue;
        bctx.imageSmoothingEnabled = false;
        bctx.drawImage(
          keyed,
          bounds.minX,
          bounds.minY,
          bw,
          bh,
          Math.round((dstSize - dw) / 2),
          Math.round((dstSize - dh) / 2),
          dw,
          dh
        );
        missingPickupCanvases[id] = baked;
        missingPickupDataUrls[id] = baked.toDataURL('image/png');
      }
      notifySpriteSheetsReady();
    } catch {
      // Ignore decode error
    }
  };
  eggsMountRawImage.onload = processEggsAndMount;
  eggsMountRawImage.src = USER_EGGS_AND_MOUNT_SHEET_SRC;
  if (eggsMountRawImage.complete && eggsMountRawImage.naturalWidth > 0) {
    processEggsAndMount();
  }

  // Dedicated authentic interactive traps & conveyor belt spritesheet (4 cols x 2 rows)
  const trapsSheetRawImage = new Image();
  const processTrapsConveyorSheet = () => {
    try {
      const keyed = createMagentaKeyedCanvas(trapsSheetRawImage, {
        seedMinR: 185,
        seedMinB: 185,
        seedMaxG: 95,
        expandMinR: 115,
        expandMinB: 115,
        expandMaxG: 110,
        expandMinRG: 48,
        expandMinBG: 48,
        expandMaxRB: 95,
        fringeMaxRB: 95,
        fringePasses: 2,
      });
      if (!keyed) return;
      const cols = 4;
      const rows = 2;
      const cellW = keyed.width / cols;
      const cellH = keyed.height / rows;
      const sliceCell = (col: number, row: number, dstSize = 64): HTMLCanvasElement | null => {
        const rx = col * cellW;
        const ry = row * cellH;
        const bounds = getOpaqueBounds(keyed, rx, ry, cellW, cellH);
        if (!bounds) return null;
        const bw = bounds.maxX - bounds.minX + 1;
        const bh = bounds.maxY - bounds.minY + 1;
        const baked = document.createElement('canvas');
        baked.width = dstSize;
        baked.height = dstSize;
        const bctx = baked.getContext('2d');
        if (!bctx) return null;
        bctx.imageSmoothingEnabled = false;
        const pad = 2;
        const scale = Math.min((dstSize - pad * 2) / bw, (dstSize - pad * 2) / bh);
        const dw = Math.max(1, Math.round(bw * scale));
        const dh = Math.max(1, Math.round(bh * scale));
        bctx.drawImage(
          keyed,
          bounds.minX,
          bounds.minY,
          bw,
          bh,
          Math.round((dstSize - dw) / 2),
          Math.round((dstSize - dh) / 2),
          dw,
          dh
        );
        return baked;
      };
      spikeTrapSprites.idle = sliceCell(0, 0);
      spikeTrapSprites.warning = sliceCell(1, 0);
      spikeTrapSprites.triggered = sliceCell(2, 0);
      spikeTrapSprites.cooldown = sliceCell(3, 0);
      frostTrapSprites.idle = sliceCell(0, 1);
      frostTrapSprites.warning = sliceCell(1, 1);
      frostTrapSprites.triggered = sliceCell(2, 1);
      frostTrapSprites.cooldown = sliceCell(0, 1);
      conveyorBeltSprite = sliceCell(3, 1);
      notifySpriteSheetsReady();
    } catch {
      // Ignore decode error
    }
  };
  trapsSheetRawImage.onload = processTrapsConveyorSheet;
  trapsSheetRawImage.src = USER_TRAPS_CONVEYOR_SHEET_SRC;
  if (trapsSheetRawImage.complete && trapsSheetRawImage.naturalWidth > 0) {
    processTrapsConveyorSheet();
  }
}

const explosionFxRawImage: HTMLImageElement | null =
  typeof Image !== 'undefined' ? new Image() : null;
if (explosionFxRawImage) {
  const processExplosionFx = () => {
    try {
      const keyed = createMagentaKeyedCanvas(explosionFxRawImage, {
        seedMinR: 195,
        seedMinB: 195,
        seedMaxG: 75,
        expandMinR: 115,
        expandMinB: 115,
        expandMaxG: 90,
        expandMinRG: 50,
        expandMinBG: 50,
        expandMaxRB: 82,
        fringeMaxRB: 82,
        fringePasses: 2,
      });
      if (!keyed) return;

      for (const [rawRole, cell] of Object.entries(EXPLOSION_SPRITE_CELL_MAP)) {
        const role = rawRole as ExplosionSpriteRole;
        const rect = computeInsetQuadRect(keyed.width, keyed.height, cell.col, cell.row, 0.02);
        const dstSize = 96;
        const baked = document.createElement('canvas');
        baked.width = dstSize;
        baked.height = dstSize;
        const bctx = baked.getContext('2d');
        if (!bctx) continue;
        bctx.imageSmoothingEnabled = false;
        bctx.drawImage(keyed, rect.x, rect.y, rect.w, rect.h, 0, 0, dstSize, dstSize);
        explosionBaseCanvases[role] = baked;
      }
      explosionTintedCache.clear();
      notifySpriteSheetsReady();
    } catch {
      // Ignored if canvas cross-origin or security restriction
    }
  };
  explosionFxRawImage.onload = processExplosionFx;
  explosionFxRawImage.src = explosionFxSheetUrl;
  if (explosionFxRawImage.complete && explosionFxRawImage.naturalWidth > 0) {
    processExplosionFx();
  }
}

function getExplosionVariantSprite(
  role: ExplosionSpriteRole,
  variant: BombVariantId
): HTMLCanvasElement | null {
  const effectiveRole: ExplosionSpriteRole =
    variant === 'cryo' && role === 'center' ? 'cryoNova' : role;
  const base = explosionBaseCanvases[effectiveRole];
  if (!base) return null;
  if (variant === 'classic' || variant === 'cluster' || effectiveRole === 'cryoNova') {
    return base;
  }

  const key = `${effectiveRole}:${variant}`;
  const cached = explosionTintedCache.get(key);
  if (cached) return cached;

  try {
    const out = document.createElement('canvas');
    out.width = base.width;
    out.height = base.height;
    const ctx = out.getContext('2d', { willReadFrequently: true });
    if (!ctx) return base;
    ctx.drawImage(base, 0, 0);
    const imgData = ctx.getImageData(0, 0, out.width, out.height);
    const d = imgData.data;

    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] < 16) continue;
      const r = d[i];
      const g = d[i + 1];
      const b = d[i + 2];
      const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;

      if (variant === 'cryo') {
        d[i] = Math.min(255, Math.round(lum > 0.85 ? 245 : 35 + lum * 155));
        d[i + 1] = Math.min(255, Math.round(135 + lum * 120));
        d[i + 2] = 255;
      } else if (variant === 'pierce') {
        d[i] = Math.min(255, Math.round(150 + lum * 105));
        d[i + 1] = Math.min(255, Math.round(lum > 0.82 ? 235 : g * 0.42));
        d[i + 2] = Math.min(255, Math.round(lum > 0.82 ? 240 : 48 + lum * 55));
      } else if (variant === 'remote') {
        d[i] = Math.min(255, Math.round(lum > 0.82 ? 225 : 22 + lum * 78));
        d[i + 1] = Math.min(255, Math.round(115 + lum * 140));
        d[i + 2] = Math.min(255, Math.round(lum > 0.82 ? 225 : 70 + lum * 95));
      }
    }

    ctx.putImageData(imgData, 0, 0);
    explosionTintedCache.set(key, out);
    return out;
  } catch {
    return base;
  }
}

interface DedicatedCharacterBuildResult {
  atlas: HTMLCanvasElement;
  keyed: HTMLCanvasElement;
  frontFrameBounds: PixelBounds | null;
}

function buildDedicatedCharacterAtlas(
  rawImg: HTMLImageElement,
  characterId: CharacterId
): DedicatedCharacterBuildResult | null {
  const spec = CHARACTER_ATLAS_SPECS[characterId];
  const keyed = createMagentaKeyedCanvas(rawImg, {
    seedMinR: 195,
    seedMinB: 195,
    seedMaxG: 75,
    expandMinR: 115,
    expandMinB: 115,
    expandMaxG: 90,
    expandMinRG: 50,
    expandMinBG: 50,
    expandMaxRB: 82,
    fringeMaxRB: 82,
    fringePasses: 2,
  });
  if (!keyed) return null;

  const alphaBuf = extractAlphaChannel(keyed);
  if (!alphaBuf) return null;

  const dstCell = 48;
  const padBottom = 1;
  const maxDrawW = dstCell - 4;
  const maxDrawH = dstCell - 2;
  const out = document.createElement('canvas');
  out.width = dstCell * 4;
  out.height = dstCell * 4;
  const actx = out.getContext('2d');
  if (!actx) return null;
  actx.imageSmoothingEnabled = false;

  const drawFrame = (
    dstCol: number,
    dstRow: number,
    bounds: { minX: number; minY: number; maxX: number; maxY: number },
    flipX = false
  ) => {
    const bw = bounds.maxX - bounds.minX + 1;
    const bh = bounds.maxY - bounds.minY + 1;
    const scale = Math.min(maxDrawW / bw, maxDrawH / bh);
    const dw = Math.max(1, Math.round(bw * scale));
    const dh = Math.max(1, Math.round(bh * scale));
    const dx = Math.round(dstCol * dstCell + (dstCell - dw) / 2);
    const dy = Math.round(dstRow * dstCell + dstCell - padBottom - dh);

    if (flipX) {
      actx.save();
      actx.translate(dx + dw, dy);
      actx.scale(-1, 1);
      actx.drawImage(keyed, bounds.minX, bounds.minY, bw, bh, 0, 0, dw, dh);
      actx.restore();
    } else {
      actx.drawImage(keyed, bounds.minX, bounds.minY, bw, bh, dx, dy, dw, dh);
    }
  };

  const rowH = keyed.height / 4;
  let frontFrameBounds: PixelBounds | null = null;
  if (spec.layout === 'rowBlobsMirrorRight') {
    const rowBlobs: Array<Array<{ minX: number; minY: number; maxX: number; maxY: number }>> = [];
    for (let r = 0; r < 4; r++) {
      const y0 = Math.floor(r * rowH);
      const y1 = Math.ceil((r + 1) * rowH);
      const blobs = extractHorizontalBlobBounds(
        alphaBuf.alpha,
        alphaBuf.width,
        alphaBuf.height,
        24,
        y0,
        y1,
        Math.round(keyed.width * 0.05),
        Math.round(rowH * 0.45)
      );
      rowBlobs.push(blobs);
    }

    const upFrames = pickEvenlySpacedItems(rowBlobs[0], 4);
    const downFrames = pickEvenlySpacedItems(rowBlobs[1], 4);
    const rightFrames = pickEvenlySpacedItems(rowBlobs[3], 4);
    frontFrameBounds = downFrames[0] ?? null;

    for (let c = 0; c < 4; c++) {
      if (upFrames[c]) drawFrame(c, 0, upFrames[c]);
      if (downFrames[c]) drawFrame(c, 1, downFrames[c]);
      if (rightFrames[c]) {
        // Row 3 holds 4 clean right-facing frames; mirror for consistent left-facing stride.
        drawFrame(c, 2, rightFrames[c], true);
        drawFrame(c, 3, rightFrames[c], false);
      }
    }
  } else {
    const srcCellW = keyed.width / 4;
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        const bounds = getOpaqueBounds(keyed, c * srcCellW, r * rowH, srcCellW, rowH);
        if (bounds) {
          if (r === 1 && c === 0) frontFrameBounds = bounds;
          drawFrame(c, r, bounds);
        }
      }
    }
  }

  return { atlas: out, keyed, frontFrameBounds };
}

function bakeCharacterAvatarDataUrl(
  keyedSource: HTMLCanvasElement,
  frontFrameBounds: PixelBounds | null,
  characterId: CharacterId
): string | null {
  if (!frontFrameBounds) return null;
  try {
    const bustRatio = characterId === 'volt' ? 0.69 : 0.67;
    const crop = computeCharacterBustCropRect(frontFrameBounds, bustRatio);
    const out = document.createElement('canvas');
    out.width = AVATAR_BUST_WIDTH;
    out.height = AVATAR_BUST_HEIGHT;
    const ctx = out.getContext('2d');
    if (!ctx) return null;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(
      keyedSource,
      crop.x,
      crop.y,
      crop.w,
      crop.h,
      0,
      0,
      AVATAR_BUST_WIDTH,
      AVATAR_BUST_HEIGHT
    );
    return out.toDataURL('image/png');
  } catch {
    return null;
  }
}

const CHARACTER_SHEET_URLS: Partial<Record<CharacterId, string>> = {
  ignis: charIgnisWalkUrl,
  volt: charVoltWalkUrl,
  titan: charTitanWalkUrl,
};

if (typeof Image !== 'undefined') {
  for (const [rawId, url] of Object.entries(CHARACTER_SHEET_URLS)) {
    if (!url) continue;
    const charId = rawId as CharacterId;
    const img = new Image();
    const processChar = () => {
      try {
        const built = buildDedicatedCharacterAtlas(img, charId);
        if (!built) return;
        dedicatedCharacterAtlases[charId] = built.atlas;
        const avatarUrl = bakeCharacterAvatarDataUrl(built.keyed, built.frontFrameBounds, charId);
        if (avatarUrl) {
          characterAvatarDataUrls[charId] = avatarUrl;
        }
        characterCompactAtlasCache.delete(charId);
        notifySpriteSheetsReady();
      } catch {
        // Ignored if canvas cross-origin or security restriction
      }
    };
    img.onload = processChar;
    img.src = url;
    if (img.complete && img.naturalWidth > 0) {
      processChar();
    }
  }
}

// ============================================================================
// Character Action Atlases (v10.18.0): SEATED (mounted), GRAB/HOLD, KICK, THROW
// ============================================================================

interface BakedCharacterActionPoses {
  seated: Partial<Record<Direction, HTMLCanvasElement>>;
  grab: Partial<Record<Direction, HTMLCanvasElement>>;
  kick: { left?: HTMLCanvasElement; right?: HTMLCanvasElement };
  throwWindup: { left?: HTMLCanvasElement; right?: HTMLCanvasElement };
  throwRelease: { left?: HTMLCanvasElement; right?: HTMLCanvasElement };
}

const characterActionPoseCache: Partial<Record<CharacterId, BakedCharacterActionPoses>> = {};

const CHARACTER_ACTION_URLS: Record<CharacterId, Record<ActionSourceSheetKey, string>> = {
  classic: { actions: charClassicActionsUrl, extra: charClassicExtraUrl },
  ignis: { actions: charIgnisActionsUrl, extra: charIgnisExtraUrl },
  volt: { actions: charVoltActionsUrl, extra: charVoltExtraUrl },
  titan: { actions: charTitanActionsUrl, extra: charTitanExtraUrl },
};

function extractActionCellCanvas(
  keyed: HTMLCanvasElement,
  alphaBuf: { alpha: Uint8Array; width: number; height: number },
  rowBlobsCache: Map<number, PixelBounds[]>,
  selector: ActionCellSelector,
  dstSize = 48,
  padBottom = 1
): HTMLCanvasElement | null {
  let bounds: PixelBounds | null = null;
  if (selector.mode === 'grid4x4') {
    const cellW = keyed.width / 4;
    const cellH = keyed.height / 4;
    bounds = getOpaqueBounds(keyed, selector.col * cellW, selector.row * cellH, cellW, cellH);
  } else {
    let blobs = rowBlobsCache.get(selector.row);
    if (!blobs) {
      const rowH = keyed.height / 4;
      const y0 = Math.floor(selector.row * rowH);
      const y1 = Math.ceil((selector.row + 1) * rowH);
      blobs = extractHorizontalBlobBounds(
        alphaBuf.alpha,
        alphaBuf.width,
        alphaBuf.height,
        24,
        y0,
        y1,
        Math.round(keyed.width * 0.05),
        Math.round(rowH * 0.42)
      );
      rowBlobsCache.set(selector.row, blobs);
    }
    bounds = blobs[selector.blobIndex] ?? blobs[Math.min(blobs.length - 1, selector.blobIndex)] ?? null;
  }
  if (!bounds) return null;

  const bw = bounds.maxX - bounds.minX + 1;
  const bh = bounds.maxY - bounds.minY + 1;
  const maxDrawW = dstSize - 2;
  const maxDrawH = dstSize - 2;
  const scale = Math.min(maxDrawW / bw, maxDrawH / bh);
  const dw = Math.max(1, Math.round(bw * scale));
  const dh = Math.max(1, Math.round(bh * scale));
  const dx = Math.round((dstSize - dw) / 2);
  const dy = Math.round(dstSize - padBottom - dh);

  const out = document.createElement('canvas');
  out.width = dstSize;
  out.height = dstSize;
  const ctx = out.getContext('2d');
  if (!ctx) return null;
  ctx.imageSmoothingEnabled = false;

  if (selector.flipX) {
    ctx.save();
    ctx.translate(dx + dw, dy);
    ctx.scale(-1, 1);
    ctx.drawImage(keyed, bounds.minX, bounds.minY, bw, bh, 0, 0, dw, dh);
    ctx.restore();
  } else {
    ctx.drawImage(keyed, bounds.minX, bounds.minY, bw, bh, dx, dy, dw, dh);
  }
  return out;
}

function buildCharacterActionPoses(
  characterId: CharacterId,
  sheets: Partial<Record<ActionSourceSheetKey, HTMLImageElement>>
): void {
  const spec = CHARACTER_ACTION_SOURCE_MAP[characterId];
  const keyedSheets: Partial<Record<ActionSourceSheetKey, HTMLCanvasElement>> = {};
  const alphaBufs: Partial<Record<ActionSourceSheetKey, { alpha: Uint8Array; width: number; height: number }>> = {};
  const blobCaches: Partial<Record<ActionSourceSheetKey, Map<number, PixelBounds[]>>> = {};

  for (const key of ['actions', 'extra'] as const) {
    const img = sheets[key];
    if (!img || !img.complete || img.naturalWidth <= 0) continue;
    const keyed = createMagentaKeyedCanvas(img, {
      seedMinR: 195,
      seedMinB: 195,
      seedMaxG: 75,
      expandMinR: 115,
      expandMinB: 115,
      expandMaxG: 90,
      expandMinRG: 50,
      expandMinBG: 50,
      expandMaxRB: 82,
      fringeMaxRB: 82,
      fringePasses: 2,
    });
    if (!keyed) continue;
    const alpha = extractAlphaChannel(keyed);
    if (!alpha) continue;
    keyedSheets[key] = keyed;
    alphaBufs[key] = alpha;
    blobCaches[key] = new Map<number, PixelBounds[]>();
  }

  const pick = (selector: ActionCellSelector): HTMLCanvasElement | undefined => {
    const keyed = keyedSheets[selector.sheet];
    const alphaBuf = alphaBufs[selector.sheet];
    const cache = blobCaches[selector.sheet];
    if (!keyed || !alphaBuf || !cache) return undefined;
    return extractActionCellCanvas(keyed, alphaBuf, cache, selector, 48, 1) ?? undefined;
  };

  const prev = characterActionPoseCache[characterId] ?? {
    seated: {},
    grab: {},
    kick: {},
    throwWindup: {},
    throwRelease: {},
  };

  const merged: BakedCharacterActionPoses = {
    seated: {
      up: pick(spec.seated.up) ?? prev.seated.up,
      down: pick(spec.seated.down) ?? prev.seated.down,
      left: pick(spec.seated.left) ?? prev.seated.left,
      right: pick(spec.seated.right) ?? prev.seated.right,
    },
    grab: {
      up: pick(spec.grab.up) ?? prev.grab.up,
      down: pick(spec.grab.down) ?? prev.grab.down,
      left: pick(spec.grab.left) ?? prev.grab.left,
      right: pick(spec.grab.right) ?? prev.grab.right,
    },
    kick: {
      left: pick(spec.kick.left) ?? prev.kick.left,
      right: pick(spec.kick.right) ?? prev.kick.right,
    },
    throwWindup: {
      left: pick(spec.throwWindup.left) ?? prev.throwWindup.left,
      right: pick(spec.throwWindup.right) ?? prev.throwWindup.right,
    },
    throwRelease: {
      left: pick(spec.throwRelease.left) ?? prev.throwRelease.left,
      right: pick(spec.throwRelease.right) ?? prev.throwRelease.right,
    },
  };

  characterActionPoseCache[characterId] = merged;
  notifySpriteSheetsReady();
}

if (typeof Image !== 'undefined') {
  for (const rawId of Object.keys(CHARACTER_ACTION_URLS)) {
    const charId = rawId as CharacterId;
    const urls = CHARACTER_ACTION_URLS[charId];
    const imgs: Partial<Record<ActionSourceSheetKey, HTMLImageElement>> = {};
    for (const key of ['actions', 'extra'] as const) {
      const img = new Image();
      imgs[key] = img;
      img.onload = () => {
        try {
          buildCharacterActionPoses(charId, imgs);
        } catch {
          // Ignored if canvas cross-origin or security restriction
        }
      };
      img.src = urls[key];
      if (img.complete && img.naturalWidth > 0) {
        try {
          buildCharacterActionPoses(charId, imgs);
        } catch {
          // ignore
        }
      }
    }
  }
}

export function getCharacterActionPoseSprite(
  characterId: CharacterId,
  pose: 'seated' | 'grab' | 'kick' | 'throwWindup' | 'throwRelease',
  dir: Direction
): HTMLCanvasElement | null {
  const entry = characterActionPoseCache[characterId];
  if (!entry) return null;
  if (pose === 'seated') return entry.seated[dir] ?? null;
  if (pose === 'grab') return entry.grab[dir] ?? null;
  if (dir === 'left' || dir === 'right') {
    if (pose === 'kick') return entry.kick[dir] ?? null;
    if (pose === 'throwWindup') return entry.throwWindup[dir] ?? null;
    if (pose === 'throwRelease') return entry.throwRelease[dir] ?? null;
  }
  return null;
}

// ============================================================================
// Character Death Atlases: classic 4-frame Super Bomberman KO sequence
// (shock -> slump -> koFlat -> ghost) for all 4 Bombermans + Death Echo
// ============================================================================

type BakedCharacterDeathPoses = Partial<Record<CharacterDeathPoseFrame, HTMLCanvasElement>>;

const characterDeathPoseCache: Partial<Record<CharacterId, BakedCharacterDeathPoses>> = {};
let deathEchoDeathPoseCache: BakedCharacterDeathPoses | null = null;

const CHARACTER_DEATH_URLS: Record<CharacterId, string> = {
  classic: charClassicDeathUrl,
  ignis: charIgnisDeathUrl,
  volt: charVoltDeathUrl,
  titan: charTitanDeathUrl,
};

function tintCanvasSpectralCyan(src: HTMLCanvasElement): HTMLCanvasElement | null {
  const out = document.createElement('canvas');
  out.width = src.width;
  out.height = src.height;
  const ctx = out.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(src, 0, 0);
  const imgData = ctx.getImageData(0, 0, out.width, out.height);
  const d = imgData.data;
  for (let i = 0; i < d.length; i += 4) {
    const a = d[i + 3];
    if (a < 16) {
      d[i + 3] = 0;
      continue;
    }
    const lum = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255;
    if (lum < 0.22) {
      d[i] = 10;
      d[i + 1] = 48;
      d[i + 2] = 86;
      d[i + 3] = Math.round(a * 0.92);
    } else {
      d[i] = Math.min(255, Math.round(70 + lum * 120));
      d[i + 1] = Math.min(255, Math.round(195 + lum * 60));
      d[i + 2] = 255;
      d[i + 3] = Math.round(a * 0.85);
    }
  }
  ctx.putImageData(imgData, 0, 0);
  return out;
}

function buildCharacterDeathPoses(characterId: CharacterId, img: HTMLImageElement): void {
  if (!img.complete || img.naturalWidth <= 0) return;
  const spec = CHARACTER_DEATH_SOURCE_MAP[characterId];
  const keyed = createMagentaKeyedCanvas(img, {
    seedMinR: 190,
    seedMinB: 190,
    seedMaxG: 78,
    expandMinR: 112,
    expandMinB: 112,
    expandMaxG: 92,
    expandMinRG: 48,
    expandMinBG: 48,
    expandMaxRB: 85,
    fringeMaxRB: 85,
    fringePasses: 2,
  });
  if (!keyed) return;

  const halfW = keyed.width / 2;
  const halfH = keyed.height / 2;
  const dstSize = 72;
  const pad = 2;
  const maxDraw = dstSize - pad * 2;
  const baked: BakedCharacterDeathPoses = {};

  for (const frameName of CHARACTER_DEATH_POSE_FRAMES) {
    const cell = spec.frames[frameName];
    const rx = cell.col * halfW;
    const ry = cell.row * halfH;
    const bounds = getOpaqueBounds(keyed, rx, ry, halfW, halfH);
    if (!bounds) continue;
    const bw = bounds.maxX - bounds.minX + 1;
    const bh = bounds.maxY - bounds.minY + 1;
    const scale = Math.min(maxDraw / bw, maxDraw / bh);
    const dw = Math.max(1, Math.round(bw * scale));
    const dh = Math.max(1, Math.round(bh * scale));
    const dx = Math.round((dstSize - dw) / 2);
    const dy = frameName === 'ghost' ? Math.round((dstSize - dh) / 2) : Math.round(dstSize - pad - dh);

    const out = document.createElement('canvas');
    out.width = dstSize;
    out.height = dstSize;
    const ctx = out.getContext('2d');
    if (!ctx) continue;
    ctx.imageSmoothingEnabled = !spec.pixelArt;
    if (!spec.pixelArt) {
      ctx.imageSmoothingQuality = 'high';
    }
    ctx.drawImage(keyed, bounds.minX, bounds.minY, bw, bh, dx, dy, dw, dh);
    baked[frameName] = out;
  }

  characterDeathPoseCache[characterId] = baked;
  if (characterId === 'classic') {
    const spectral: BakedCharacterDeathPoses = {};
    for (const frameName of CHARACTER_DEATH_POSE_FRAMES) {
      const frame = baked[frameName];
      if (!frame) continue;
      const tinted = tintCanvasSpectralCyan(frame);
      if (tinted) spectral[frameName] = tinted;
    }
    deathEchoDeathPoseCache = spectral;
  }
  notifySpriteSheetsReady();
}

if (typeof Image !== 'undefined') {
  for (const rawId of Object.keys(CHARACTER_DEATH_URLS)) {
    const charId = rawId as CharacterId;
    const img = new Image();
    img.onload = () => {
      try {
        buildCharacterDeathPoses(charId, img);
      } catch {
        // Ignored if canvas cross-origin or security restriction
      }
    };
    img.src = CHARACTER_DEATH_URLS[charId];
    if (img.complete && img.naturalWidth > 0) {
      try {
        buildCharacterDeathPoses(charId, img);
      } catch {
        // ignore
      }
    }
  }
}

export function getCharacterDeathPoseSprite(
  characterId: CharacterId,
  frame: CharacterDeathPoseFrame,
  isSpectralEcho = false
): HTMLCanvasElement | null {
  if (isSpectralEcho && deathEchoDeathPoseCache?.[frame]) {
    return deathEchoDeathPoseCache[frame] ?? null;
  }
  return characterDeathPoseCache[characterId]?.[frame] ?? characterDeathPoseCache.classic?.[frame] ?? null;
}

type ZombieWalkFrameMap = Record<Direction, HTMLCanvasElement[]>;
type ZombieDownFrameKey = 'reel' | 'slump' | 'flat' | 'rise';
type ZombieDownFrameMap = Partial<Record<ZombieDownFrameKey, HTMLCanvasElement>>;

let zombieWalkCache: ZombieWalkFrameMap | null = null;
let zombieDownCache: ZombieDownFrameMap | null = null;

function buildZombieWalkCache(img: HTMLImageElement): void {
  if (!img.complete || img.naturalWidth <= 0) return;
  const keyed = createMagentaKeyedCanvas(img, {
    seedMinR: 185,
    seedMinB: 185,
    seedMaxG: 85,
    expandMinR: 110,
    expandMinB: 110,
    expandMaxG: 95,
    expandMinRG: 45,
    expandMinBG: 45,
    expandMaxRB: 88,
    fringeMaxRB: 88,
    fringePasses: 2,
  });
  if (!keyed) return;
  const cellW = keyed.width / 4;
  const cellH = keyed.height / 4;
  const dstSize = 68;
  const pad = 2;
  const maxDraw = dstSize - pad * 2;
  // Exact row layout matching char_ignis_walk reference: 0=up, 1=down, 2=left, 3=right
  const rowDirs: readonly Direction[] = ['up', 'down', 'left', 'right'];
  const next: ZombieWalkFrameMap = { up: [], down: [], left: [], right: [] };
  for (let row = 0; row < 4; row++) {
    const dir = rowDirs[row];
    for (let col = 0; col < 4; col++) {
      const bounds = getOpaqueBounds(keyed, col * cellW, row * cellH, cellW, cellH);
      if (!bounds) continue;
      const bw = bounds.maxX - bounds.minX + 1;
      const bh = bounds.maxY - bounds.minY + 1;
      const scale = Math.min(maxDraw / bw, maxDraw / bh);
      const dw = Math.max(1, Math.round(bw * scale));
      const dh = Math.max(1, Math.round(bh * scale));
      const dx = Math.round((dstSize - dw) / 2);
      const dy = Math.round(dstSize - pad - dh);
      const out = document.createElement('canvas');
      out.width = dstSize;
      out.height = dstSize;
      const ctx = out.getContext('2d');
      if (!ctx) continue;
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(keyed, bounds.minX, bounds.minY, bw, bh, dx, dy, dw, dh);
      next[dir].push(out);
    }
  }
  zombieWalkCache = next;
  notifySpriteSheetsReady();
}

function buildZombieDownCache(img: HTMLImageElement): void {
  if (!img.complete || img.naturalWidth <= 0) return;
  const keyed = createMagentaKeyedCanvas(img, {
    seedMinR: 185,
    seedMinB: 185,
    seedMaxG: 85,
    expandMinR: 110,
    expandMinB: 110,
    expandMaxG: 95,
    expandMinRG: 45,
    expandMinBG: 45,
    expandMaxRB: 88,
    fringeMaxRB: 88,
    fringePasses: 2,
  });
  if (!keyed) return;
  const halfW = keyed.width / 2;
  const halfH = keyed.height / 2;
  const dstSize = 72;
  const pad = 2;
  const maxDraw = dstSize - pad * 2;
  const cells: ReadonlyArray<{ key: ZombieDownFrameKey; col: number; row: number }> = [
    { key: 'reel', col: 0, row: 0 },
    { key: 'slump', col: 1, row: 0 },
    { key: 'flat', col: 0, row: 1 },
    { key: 'rise', col: 1, row: 1 },
  ];
  const next: ZombieDownFrameMap = {};
  for (const c of cells) {
    const bounds = getOpaqueBounds(keyed, c.col * halfW, c.row * halfH, halfW, halfH);
    if (!bounds) continue;
    const bw = bounds.maxX - bounds.minX + 1;
    const bh = bounds.maxY - bounds.minY + 1;
    const scale = Math.min(maxDraw / bw, maxDraw / bh);
    const dw = Math.max(1, Math.round(bw * scale));
    const dh = Math.max(1, Math.round(bh * scale));
    const dx = Math.round((dstSize - dw) / 2);
    const dy = Math.round(dstSize - pad - dh);
    const out = document.createElement('canvas');
    out.width = dstSize;
    out.height = dstSize;
    const ctx = out.getContext('2d');
    if (!ctx) continue;
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(keyed, bounds.minX, bounds.minY, bw, bh, dx, dy, dw, dh);
    next[c.key] = out;
  }
  zombieDownCache = next;
  notifySpriteSheetsReady();
}

if (typeof Image !== 'undefined') {
  const zWalk = new Image();
  zWalk.onload = () => {
    try {
      buildZombieWalkCache(zWalk);
    } catch {
      // ignore
    }
  };
  zWalk.src = zombieInfectedWalkUrl;
  if (zWalk.complete && zWalk.naturalWidth > 0) {
    try {
      buildZombieWalkCache(zWalk);
    } catch {
      // ignore
    }
  }

  const zDown = new Image();
  zDown.onload = () => {
    try {
      buildZombieDownCache(zDown);
    } catch {
      // ignore
    }
  };
  zDown.src = zombieInfectedDownUrl;
  if (zDown.complete && zDown.naturalWidth > 0) {
    try {
      buildZombieDownCache(zDown);
    } catch {
      // ignore
    }
  }
}

export function getZombieInfectedWalkSprite(dir: Direction, walkCycle: number, isMoving: boolean): HTMLCanvasElement | null {
  const frames = zombieWalkCache?.[dir];
  if (!frames || frames.length === 0) return null;
  if (!isMoving) return frames[1] ?? frames[0] ?? null;
  const idx = Math.floor(Math.abs(walkCycle) * 1.45) % frames.length;
  return frames[idx] ?? frames[0] ?? null;
}

export function getZombieInfectedDownSprite(progress: number): HTMLCanvasElement | null {
  if (!zombieDownCache) return null;
  const p = Math.max(0, Math.min(1, progress));
  if (p < 0.16) return zombieDownCache.reel ?? zombieDownCache.flat ?? null;
  if (p < 0.56) return zombieDownCache.flat ?? zombieDownCache.slump ?? null;
  if (p < 0.80) return zombieDownCache.slump ?? zombieDownCache.flat ?? null;
  return zombieDownCache.rise ?? zombieDownCache.slump ?? null;
}

function drawCharacterDeathEffects2D(
  ctx: CanvasRenderingContext2D,
  cx: number,
  feetY: number,
  charId: CharacterId,
  seq: PlayerDeathSequencePose,
  timeMs: number,
  accentColor: string,
  scale = 1
): void {
  ctx.save();

  // Expanding dust/impact shockwave ring on slump & koFlat landing
  if (seq.showDustRing && seq.dustRingProgress > 0 && seq.dustRingProgress < 1) {
    const rp = seq.dustRingProgress;
    ctx.strokeStyle = accentColor;
    ctx.globalAlpha = (1 - rp) * 0.68;
    ctx.lineWidth = Math.max(1.2, 3.2 * (1 - rp) * scale);
    ctx.beginPath();
    ctx.ellipse(cx, feetY - 2 * scale, (11 + rp * 30) * scale, (4 + rp * 9) * scale, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Character-signature micro-effects
  if (charId === 'volt' && (seq.bodyFrame === 'shock' || seq.bodyFrame === 'slump') && seq.bodyAlpha > 0.2) {
    // Crisp cyan electric short-circuit arcs
    ctx.strokeStyle = '#67e8f9';
    ctx.lineWidth = 2 * scale;
    ctx.globalAlpha = 0.85 * seq.bodyAlpha;
    for (let i = 0; i < 3; i++) {
      const ang = Math.floor(timeMs / 48) * 1.9 + i * 2.1;
      const r0 = 14 * scale;
      const r1 = (24 + (i % 2) * 6) * scale;
      const x0 = cx + Math.cos(ang) * r0;
      const y0 = feetY - 24 * scale + Math.sin(ang) * r0 * 0.7;
      const xm = cx + Math.cos(ang + 0.18) * ((r0 + r1) * 0.5);
      const ym = feetY - 24 * scale + Math.sin(ang - 0.15) * ((r0 + r1) * 0.4);
      const x1 = cx + Math.cos(ang) * r1;
      const y1 = feetY - 24 * scale + Math.sin(ang) * r1 * 0.7;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(xm, ym);
      ctx.lineTo(x1, y1);
      ctx.stroke();
    }
  } else if (charId === 'ignis' && seq.bodyAlpha > 0.2 && seq.bodyFrame !== 'shock') {
    // Warm rising ember sparks
    const rise = (timeMs * 0.055) % 26;
    for (let i = 0; i < 3; i++) {
      const off = (rise + i * 8.5) % 26;
      const ex = cx + Math.sin(timeMs * 0.014 + i * 2.4) * 10 * scale;
      const ey = feetY - 12 * scale - off * scale;
      ctx.fillStyle = i % 2 === 0 ? '#fde047' : '#fb923c';
      ctx.globalAlpha = Math.max(0, (1 - off / 26) * 0.85 * seq.bodyAlpha);
      ctx.beginPath();
      ctx.arc(ex, ey, Math.max(1.3, (3 - (off / 26) * 1.8) * scale), 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (charId === 'titan' && (seq.bodyFrame === 'shock' || seq.showDustRing)) {
    // Golden armor glint diamonds on heavy impact
    ctx.fillStyle = '#fde047';
    ctx.globalAlpha = Math.max(0.25, seq.bodyAlpha * 0.9);
    for (let i = 0; i < 4; i++) {
      const ang = i * (Math.PI / 2) + 0.45 + seq.dustRingProgress * 0.6;
      const dist = (18 + seq.dustRingProgress * 18) * scale;
      const sx = cx + Math.cos(ang) * dist;
      const sy = feetY - 20 * scale + Math.sin(ang) * dist * 0.5;
      const r = 3.2 * scale * (1 - seq.dustRingProgress * 0.55);
      ctx.beginPath();
      ctx.moveTo(sx, sy - r * 1.4);
      ctx.lineTo(sx + r, sy);
      ctx.lineTo(sx, sy + r * 1.4);
      ctx.lineTo(sx - r, sy);
      ctx.closePath();
      ctx.fill();
    }
  }

  // Cartoon white smoke puff burst behind the rising spirit
  if (seq.showSmokePuff && seq.smokePuffProgress > 0 && seq.smokePuffProgress < 1) {
    const sp = seq.smokePuffProgress;
    const smokeColor = charId === 'ignis' ? '#cbd5e1' : charId === 'volt' ? '#a5f3fc' : '#f8fafc';
    ctx.fillStyle = smokeColor;
    for (let i = 0; i < 4; i++) {
      const ang = i * ((Math.PI * 2) / 4) + 0.35;
      const spread = sp * 16 * scale;
      const px = cx + Math.cos(ang) * spread;
      const py = feetY - 12 * scale - sp * 14 * scale + Math.sin(ang) * spread * 0.45;
      const pr = Math.max(1.5, (11 - sp * 5.5) * scale);
      ctx.globalAlpha = Math.max(0, (1 - sp) * 0.72);
      ctx.beginPath();
      ctx.arc(px, py, pr, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Orbiting dizzy stars above knocked-out Bomberman
  if (seq.showDizzyStars) {
    const starAlpha = Math.max(0.25, seq.bodyAlpha);
    ctx.globalAlpha = starAlpha;
    for (let i = 0; i < 3; i++) {
      const ang = timeMs * 0.011 + (i * Math.PI * 2) / 3;
      const sx = cx + Math.cos(ang) * 16 * scale;
      const sy = feetY - (seq.bodyFrame === 'koFlat' ? 28 : 42) * scale + Math.sin(ang) * 4.2 * scale;
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.arc(sx, sy, 3.6 * scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = i === 0 ? '#fde047' : '#fef08a';
      ctx.beginPath();
      ctx.arc(sx, sy, 2.3 * scale, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}

function drawCharacterDeathSequence2D(
  ctx: CanvasRenderingContext2D,
  cx: number,
  feetY: number,
  charId: CharacterId,
  seq: PlayerDeathSequencePose,
  timeMs: number,
  skinFilter: string,
  accentColor: string,
  isSpectralEcho = false,
  scale = 1
): boolean {
  const bodySprite = getCharacterDeathPoseSprite(charId, seq.bodyFrame, isSpectralEcho);
  if (!bodySprite) return false;

  const spec = CHARACTER_DEATH_SOURCE_MAP[isSpectralEcho ? 'classic' : charId];
  const drawSize = (seq.bodyFrame === 'koFlat' ? 56 : 54) * scale;

  ctx.save();
  // Ground shadow under KO body
  ctx.fillStyle = `rgba(0, 0, 0, ${(0.38 * seq.bodyAlpha).toFixed(3)})`;
  ctx.beginPath();
  ctx.ellipse(
    cx + seq.bodyOffsetX * scale,
    feetY - 1 * scale,
    (seq.bodyFrame === 'koFlat' ? 21 : 17) * scale,
    6 * scale,
    0,
    0,
    Math.PI * 2
  );
  ctx.fill();

  // Body sprite (shock -> slump -> koFlat)
  if (seq.bodyAlpha > 0.01) {
    ctx.save();
    ctx.globalAlpha *= seq.bodyAlpha;
    ctx.translate(cx + seq.bodyOffsetX * scale, feetY + seq.bodyOffsetY * scale);
    ctx.rotate(seq.bodyRotRad);
    ctx.scale(seq.bodyScaleX, seq.bodyScaleY);
    ctx.imageSmoothingEnabled = !spec.pixelArt;
    if (!spec.pixelArt) {
      ctx.imageSmoothingQuality = 'high';
    }
    if (seq.flashWhite) {
      ctx.filter = 'brightness(2.3) contrast(1.1)';
    } else if (!isSpectralEcho && skinFilter !== 'none') {
      ctx.filter = skinFilter;
    }
    ctx.drawImage(bodySprite, -drawSize / 2, -drawSize + 3 * scale, drawSize, drawSize);
    ctx.restore();
  }

  // Signature FX, smoke puffs, dust ring, dizzy stars
  drawCharacterDeathEffects2D(ctx, cx, feetY, isSpectralEcho ? 'classic' : charId, seq, timeMs, accentColor, scale);

  // Rising ghostly soul frame
  if (seq.ghostAlpha > 0.01) {
    const ghostSprite = getCharacterDeathPoseSprite(charId, 'ghost', isSpectralEcho);
    if (ghostSprite) {
      const ghostSize = 44 * seq.ghostScale * scale;
      ctx.save();
      ctx.globalAlpha *= seq.ghostAlpha;
      ctx.imageSmoothingEnabled = !spec.pixelArt;
      if (!spec.pixelArt) {
        ctx.imageSmoothingQuality = 'high';
      }
      if (!isSpectralEcho && skinFilter !== 'none') {
        ctx.filter = skinFilter;
      }
      ctx.drawImage(
        ghostSprite,
        cx + seq.ghostOffsetX * scale - ghostSize / 2,
        feetY - 30 * scale + seq.ghostOffsetY * scale - ghostSize / 2,
        ghostSize,
        ghostSize
      );
      ctx.restore();
    }
  }

  ctx.restore();
  return true;
}

export function getPickupSpriteDataUrl(powerupId: PowerupId): string | null {
  return missingPickupDataUrls[powerupId] ?? null;
}

export function getCharacterAvatarDataUrl(characterId: CharacterId): string | null {
  return characterAvatarDataUrls[characterId] ?? null;
}

export function getBombVariantDataUrl(variant: BombVariantId): string | null {
  return bombVariantDataUrls[variant] ?? null;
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
  hitFlash = false,
  characterId: CharacterId = 'classic'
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

  // Prefer dedicated 4x4 character sprite atlases (Ignis, Volt, Titan) when baked,
  // falling back to the compact classic 48px atlas (with palette remap if needed).
  let drawn = false;
  const dedicatedAtlas = characterId !== 'classic' ? dedicatedCharacterAtlases[characterId] ?? null : null;
  if (dedicatedAtlas) {
    ctx.drawImage(
      dedicatedAtlas,
      frame * 48, row * 48, 48, 48,
      Math.round(cx - 24), Math.round(feetBaseY - 48), 48, 48
    );
    drawn = true;
  }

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

  if (!drawn && compactSpriteSheet) {
    const sourceAtlas = getCharacterRemappedAtlas(compactSpriteSheet, characterId);
    const sourceX = frame * 48;
    const sourceY = row * 48;
    ctx.drawImage(
      sourceAtlas,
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

  // Resilient fallback: if sprite sheet assets are still loading or unavailable,
  // immediately render the Bomberman rig with the character's unique palette so no entity is ever invisible.
  if (!drawn) {
    const charDef = getCharacterDef(characterId);
    drawBombermanRig2D(
      ctx,
      cx,
      feetBaseY - 24,
      dir,
      walkCycle,
      isMoving,
      false,
      false,
      charDef.palette.helmet,
      charDef.palette.suit,
      charDef.palette.helmetShade,
      charDef.palette.accent
    );
    drawn = true;
  }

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
  _pal: BaseArenaPalette = CLASSIC_ARENA_PALETTE,
  wallTheme: WallThemeId = 'stone',
  gridW = 15,
  gridH = 15
): void {
  drawModernFloorTile2D(ctx, gx, gy, px, py, wallTheme, gridW, gridH);
}

export function drawWallTile2D(
  ctx: CanvasRenderingContext2D,
  gx: number,
  gy: number,
  px: number,
  py: number,
  _pal: BaseArenaPalette = CLASSIC_ARENA_PALETTE,
  tiles?: TileType[][],
  wallTheme: WallThemeId = 'stone',
  roomDoors?: ReadonlySet<string>
): void {
  drawModernWallTile2D(ctx, gx, gy, px, py, tiles, wallTheme, roomDoors);
}

export function drawBlockTile2D(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  _pal: BaseArenaPalette = CLASSIC_ARENA_PALETTE,
  gx = 0,
  gy = 0,
  mapSalt = 0,
  wallTheme: WallThemeId = 'stone'
): void {
  drawModernBlockTile2D(ctx, px, py, gx, gy, mapSalt, wallTheme);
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

  // Spotted Pet Egg for any of the 4 Louie pet variants (or legacy MOUNT_BEAST)
  const eggVariant = powerupIdToPetVariant(item.powerupId);
  if (eggVariant) {
    const def = PET_VARIANTS[eggVariant];
    const spotColor = def.bodyColor;
    const spotShade = def.shadeColor;

    // Animated energy crackles around the egg matching the variant color
    const sparkFlip = Math.floor(timeMs / 130) % 2 === 0;
    ctx.strokeStyle = def.accentColor;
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

    // Real pixel-art spotted egg sprite (with procedural fallback while decoding)
    const eggCanvas = missingPickupCanvases[item.powerupId];
    if (eggCanvas) {
      ctx.imageSmoothingEnabled = false;
      const size = 34;
      ctx.drawImage(eggCanvas, Math.round(cx - size / 2), Math.round(cy - size / 2), size, size);
      ctx.restore();
      return;
    }

    // Oval Pet Egg shell fallback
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

    // Characteristic spotted markings colored by variant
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

export function drawCurePickup2D(ctx: CanvasRenderingContext2D, item: ItemPickup, timeMs: number): void {
  const bob = Math.sin(timeMs * 0.006 + item.bobPhase) * 3;
  const px = item.gx * TILE_SIZE;
  const py = item.gy * TILE_SIZE;
  const cx = px + TILE_SIZE / 2;
  const cy = py + TILE_SIZE / 2 + bob;
  const pulse = 0.5 + 0.5 * Math.sin(timeMs * 0.008);

  ctx.save();
  // Ground shadow & pulsing cyan beacon ring
  ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
  ctx.beginPath();
  ctx.ellipse(cx, py + TILE_SIZE - 5, 16, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = `rgba(34, 211, 238, ${(0.45 + pulse * 0.45).toFixed(3)})`;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.arc(cx, cy, 19 + pulse * 3.5, 0, Math.PI * 2);
  ctx.stroke();

  // Outer card frame
  const card = 36;
  const x0 = cx - card / 2;
  const y0 = cy - card / 2;
  ctx.fillStyle = OUTLINE;
  drawRoundedRect(ctx, x0 - 2, y0 - 2, card + 4, card + 4, 10);
  ctx.fill();

  const frameGrad = ctx.createLinearGradient(x0, y0, x0 + card, y0 + card);
  frameGrad.addColorStop(0, '#22d3ee');
  frameGrad.addColorStop(1, '#10b981');
  ctx.fillStyle = frameGrad;
  drawRoundedRect(ctx, x0, y0, card, card, 8);
  ctx.fill();

  ctx.fillStyle = '#06202a';
  drawRoundedRect(ctx, x0 + 3.5, y0 + 3.5, card - 7, card - 7, 6);
  ctx.fill();

  // Glowing antidote vial & medical cross inside
  const vialGrad = ctx.createLinearGradient(cx, cy - 11, cx, cy + 11);
  vialGrad.addColorStop(0, '#a5f3fc');
  vialGrad.addColorStop(0.55, '#22d3ee');
  vialGrad.addColorStop(1, '#10b981');
  ctx.fillStyle = vialGrad;
  drawRoundedRect(ctx, cx - 7, cy - 8, 14, 17, 5);
  ctx.fill();

  // Vial neck & metallic cap
  ctx.fillStyle = '#e2e8f0';
  drawRoundedRect(ctx, cx - 4.5, cy - 12, 9, 4.5, 2);
  ctx.fill();

  // Crisp white medical cross
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(cx - 1.8, cy - 4.5, 3.6, 10);
  ctx.fillRect(cx - 4.8, cy - 1.5, 9.6, 3.6);

  // Specular sparkle
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath();
  ctx.arc(cx - 3.5, cy - 5, 1.5, 0, Math.PI * 2);
  ctx.fill();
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
  VISION_UP: publicAsset('assets/sprites/powerup-vision-up-96.png'),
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
  const bakedAtlasCanvas = missingPickupCanvases[powerupId];
  if (bakedAtlasCanvas) {
    ctx.imageSmoothingEnabled = false;
    const size = 30;
    ctx.drawImage(bakedAtlasCanvas, Math.round(cx - size / 2), Math.round(cy - size / 2), size, size);
    ctx.restore();
    return;
  }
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
    case 'VISION_UP': {
      ctx.fillStyle = '#06b6d4';
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(cx, cy - 1, 10, 6.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#34d399';
      ctx.beginPath();
      ctx.arc(cx, cy - 1, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#facc15';
      ctx.fillRect(cx - 6, cy + 7, 3, 4);
      ctx.fillRect(cx - 1.5, cy + 7, 3, 4);
      ctx.fillRect(cx + 3, cy + 7, 3, 4);
      break;
    }
    case 'BOMB_PACK_PIERCE':
    case 'BOMB_PACK_CRYO':
    case 'BOMB_PACK_CLUSTER':
    case 'BOMB_PACK_REMOTE': {
      ctx.fillStyle = OUTLINE;
      ctx.beginPath();
      ctx.arc(cx, cy + 2, 9.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.arc(cx, cy + 2, 7.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(cx, cy + 2, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(cx - 2.4, cy - 0.8, 1.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(cx - 3.5, cy - 8, 7, 3);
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

export function drawBombTelegraph2D(
  ctx: CanvasRenderingContext2D,
  bomb: BombEntity,
  tiles: TileType[][],
  timeMs: number,
  solidPropKeys?: ReadonlySet<string>
): void {
  if (bomb.state === 'CARRIED' || bomb.state === 'THROWN') return;
  const variant: BombVariantId = bomb.variant ?? 'classic';
  const spec = BOMB_VARIANTS[variant] ?? BOMB_VARIANTS.classic;
  const fuseRatio = Math.max(0, Math.min(1, bomb.timerMs / Math.max(1, bomb.fuseTotalMs)));
  const isCritical = bomb.isSubMunition || (!bomb.manualTrigger && fuseRatio <= 0.36);
  if (!isCritical) return;

  const effectiveRange =
    bomb.owner === 'player' && !bomb.isSubMunition
      ? getEffectiveBombRange(bomb.range, variant)
      : bomb.range;
  const cells = computeBombExplosionCells(tiles, bomb.gx, bomb.gy, effectiveRange, variant, {
    solidPropKeys,
  });

  const urgency = bomb.isSubMunition ? 0.8 : Math.min(1, (0.36 - fuseRatio) / 0.36);
  const pulse = 0.5 + 0.5 * Math.sin(timeMs * (0.018 + urgency * 0.018));
  const fillAlpha = 0.08 + urgency * 0.14 + pulse * 0.09;
  const strokeAlpha = 0.34 + pulse * 0.42;

  ctx.save();
  const baseAlpha = ctx.globalAlpha;
  for (const c of cells) {
    const x0 = c.gx * TILE_SIZE + 4;
    const y0 = c.gy * TILE_SIZE + 4;
    const size = TILE_SIZE - 8;

    ctx.fillStyle = spec.outerFire;
    ctx.globalAlpha = baseAlpha * fillAlpha;
    drawRoundedRect(ctx, x0, y0, size, size, 6);
    ctx.fill();

    // Crisp corner brackets so tiles stay readable underneath
    ctx.strokeStyle = spec.midFire;
    ctx.globalAlpha = baseAlpha * strokeAlpha;
    ctx.lineWidth = 2;
    const b = 8;
    ctx.beginPath();
    ctx.moveTo(x0, y0 + b);
    ctx.lineTo(x0, y0);
    ctx.lineTo(x0 + b, y0);
    ctx.moveTo(x0 + size - b, y0);
    ctx.lineTo(x0 + size, y0);
    ctx.lineTo(x0 + size, y0 + b);
    ctx.moveTo(x0, y0 + size - b);
    ctx.lineTo(x0, y0 + size);
    ctx.lineTo(x0 + b, y0 + size);
    ctx.moveTo(x0 + size - b, y0 + size);
    ctx.lineTo(x0 + size, y0 + size);
    ctx.lineTo(x0 + size, y0 + size - b);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawBomb2D(
  ctx: CanvasRenderingContext2D,
  bomb: BombEntity,
  player: PlayerState,
  timeMs: number
): void {
  const BOMB_VISUAL_SCALE = 0.74;
  const variant: BombVariantId = bomb.variant ?? 'classic';
  const spec = BOMB_VARIANTS[variant] ?? BOMB_VARIANTS.classic;
  const subScale = bomb.isSubMunition ? 0.64 : 1;

  let drawX = bomb.px;
  let drawY = bomb.py;
  let scale = subScale;
  let liftY = 0;

  if (bomb.state === 'CARRIED') {
    if (player.carryingBombId === bomb.id) {
      const carryBob = player.isMoving ? Math.abs(Math.cos(player.walkCycle)) * 2.2 : 0;
      const grabHoist =
        player.actionAnim?.kind === 'grab' && player.actionAnim.durationMs > 0
          ? Math.sin(
              Math.max(0, Math.min(1, 1 - player.actionAnim.timerMs / player.actionAnim.durationMs)) * Math.PI
            ) * 4
          : 0;
      const activeMountedPet = player.pet && player.pet.status === 'healthy' && player.pet.mounted ? player.pet : null;
      const isMountedCarry = Boolean(activeMountedPet || player.mount);
      const petVariant: PetVariantId = activeMountedPet ? activeMountedPet.variant : 'amber';
      const layout = isMountedCarry
        ? getMountedRiderLayout(player.dir, player.isMoving, player.walkCycle, petVariant)
        : null;
      const jumpLiftPx = player.isJumping ? Math.sin(player.jumpProgress * Math.PI) * 34 : 0;
      drawX = player.x + player.width / 2 + (layout ? layout.riderOffsetX * 0.7 : 0);
      drawY =
        player.y +
        player.height / 2 -
        jumpLiftPx +
        (layout ? layout.carriedBombOffsetY - 1 : -33) -
        carryBob -
        grabHoist;
      liftY = 0;
      scale = 0.88 * subScale;
    }
  } else if (bomb.state === 'THROWN') {
    const arc = Math.max(0, Math.min(1, bomb.arcProgress ?? 0));
    const maxLift = bomb.maxArcHeight ?? 36;
    // True parabolic ballistic curve: crisp launch up, gentle hang at apex, snappy drop
    const parabola = 4 * arc * (1 - arc);
    liftY = parabola * maxLift;
    scale = subScale * (1 + parabola * (maxLift > 40 ? 0.3 : 0.2));
  } else if (bomb.state === 'IDLE' && (bomb.bounceTimerMs ?? 0) > 0) {
    const bDur = Math.max(1, bomb.bounceDurationMs ?? 240);
    const bProg = Math.max(0, Math.min(1, 1 - (bomb.bounceTimerMs ?? 0) / bDur));
    // Two-tap damped landing hop so bombs feel weighted when they touch the ground
    const hop = bProg < 0.65
      ? Math.sin((bProg / 0.65) * Math.PI) * 10
      : Math.sin(((bProg - 0.65) / 0.35) * Math.PI) * 3.5;
    liftY = hop;
    scale = subScale * (1 + (hop / 36) * 0.08);
  }

  const fuseRatio = Math.max(0, Math.min(1, bomb.timerMs / Math.max(1, bomb.fuseTotalMs)));
  const isHotPotato = Boolean(bomb.isHotPotato);
  const isCritical = !bomb.manualTrigger && (bomb.isSubMunition || fuseRatio < 0.35);

  ctx.save();
  // Grounded elliptical shadow
  if (bomb.state !== 'CARRIED') {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.44)';
    const maxLift = bomb.maxArcHeight ?? 36;
    const shScale = Math.max(0.32, 1 - liftY / Math.max(65, maxLift * 1.5)) * subScale * BOMB_VISUAL_SCALE;
    ctx.beginPath();
    ctx.ellipse(drawX, drawY + 17 * BOMB_VISUAL_SCALE * subScale, 17 * shScale, 6 * shScale, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const centerY = drawY - liftY + 1;

  // Variant ground aura under the bomb for instant tactical identification
  if (variant !== 'classic' || isCritical || isHotPotato) {
    const auraPulse = 0.78 + 0.22 * Math.sin(timeMs * (isCritical ? 0.024 : isHotPotato ? 0.014 : 0.008));
    const auraR = (isHotPotato ? 26 : 21) * BOMB_VISUAL_SCALE * scale * auraPulse;
    const grad = ctx.createRadialGradient(drawX, centerY + 2, 1.5, drawX, centerY + 2, auraR);
    grad.addColorStop(
      0,
      isHotPotato
        ? isCritical
          ? 'rgba(239, 68, 68, 0.65)'
          : 'rgba(249, 115, 22, 0.56)'
        : variant === 'classic'
          ? 'rgba(249, 115, 22, 0.38)'
          : `${spec.accentColor}55`
    );
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(drawX, centerY + 2, auraR, 0, Math.PI * 2);
    ctx.fill();
  }

  if (isHotPotato) {
    const spin = timeMs * (isCritical ? 0.018 : 0.009);
    const ringR = 20.5 * BOMB_VISUAL_SCALE * scale + Math.sin(timeMs * (isCritical ? 0.032 : 0.015)) * 1.4;
    ctx.strokeStyle = isCritical ? 'rgba(254, 202, 202, 0.95)' : 'rgba(253, 186, 116, 0.92)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(drawX, centerY, ringR, spin, spin + Math.PI * 0.85);
    ctx.stroke();
    ctx.strokeStyle = isCritical ? 'rgba(239, 68, 68, 0.95)' : 'rgba(249, 115, 22, 0.92)';
    ctx.beginPath();
    ctx.arc(drawX, centerY, ringR, spin + Math.PI, spin + Math.PI * 1.85);
    ctx.stroke();
  }

  // Subtle lightweight energy ring for geyser-supercharged (+1 range) or chain-triggered bombs
  if (bomb.geyserBoosted) {
    const spin = timeMs * 0.007;
    const ringR = 21.5 * BOMB_VISUAL_SCALE * scale + Math.sin(timeMs * 0.015) * (1.2 * BOMB_VISUAL_SCALE);
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.92)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(drawX, centerY, ringR, spin, spin + Math.PI * 0.9);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.92)';
    ctx.beginPath();
    ctx.arc(drawX, centerY, ringR, spin + Math.PI, spin + Math.PI * 1.65);
    ctx.stroke();
  }
  if (bomb.chainTriggered) {
    const pulseR = 23.5 * BOMB_VISUAL_SCALE * scale + Math.sin(timeMs * 0.04) * (1.8 * BOMB_VISUAL_SCALE);
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.88)';
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.arc(drawX, centerY, pulseR, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (bomb.isRubber && (bomb.rubberBouncesLeft ?? 0) > 0) {
    const spin = timeMs * 0.008;
    const rubberR = 19.2 * BOMB_VISUAL_SCALE * scale + Math.sin(timeMs * 0.02) * (0.9 * BOMB_VISUAL_SCALE);
    ctx.strokeStyle = 'rgba(232, 121, 249, 0.92)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(drawX, centerY, rubberR, spin, spin + Math.PI * 0.65);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(drawX, centerY, rubberR, spin + Math.PI, spin + Math.PI * 1.65);
    ctx.stroke();
  }

  const pulseSpeed = isCritical ? 0.028 : isHotPotato ? 0.016 : bomb.manualTrigger ? 0.007 : 0.011;
  const pulseAmp = isCritical ? 0.095 : isHotPotato ? 0.055 : 0.032;
  const pulse = 1 + Math.sin(timeMs * pulseSpeed) * pulseAmp;
  const scaleX = scale * BOMB_VISUAL_SCALE * pulse;
  const scaleY = scale * BOMB_VISUAL_SCALE * (2 - pulse);

  let rotAngle = 0;
  if (bomb.state === 'SLIDING') {
    const dirSign = bomb.vx < 0 || bomb.vy < 0 ? -1 : 1;
    rotAngle = ((timeMs * 0.012) % (Math.PI * 2)) * dirSign;
  } else if (bomb.state === 'THROWN') {
    const arc = Math.max(0, Math.min(1, bomb.arcProgress ?? 0));
    const dirSign = bomb.throwDir === 'left' || bomb.throwDir === 'up' ? -1 : 1;
    rotAngle = arc * Math.PI * 2 * dirSign;
  } else if (bomb.state === 'IDLE' && (bomb.bounceTimerMs ?? 0) > 0) {
    const bDur = Math.max(1, bomb.bounceDurationMs ?? 240);
    const bProg = Math.max(0, Math.min(1, 1 - (bomb.bounceTimerMs ?? 0) / bDur));
    rotAngle = Math.sin(bProg * Math.PI * 2) * (1 - bProg) * 0.18;
  }

  const targetRadiusPx = 15.5;
  let sparkWorldX = drawX + 13 * scaleX;
  let sparkWorldY = centerY - 18 * scaleY;

  ctx.save();
  ctx.translate(drawX, centerY);
  if (rotAngle !== 0) {
    ctx.rotate(rotAngle);
  }
  ctx.scale(scaleX, scaleY);

  const bombCache = bombVariantCaches[variant] ?? modernBombCache;
  const usingDedicatedVariantSprite = Boolean(bombVariantCaches[variant]);

  if (bombCache) {
    const s = targetRadiusPx / bombCache.sphereRadius;
    const drawW = bombCache.cropW * s;
    const drawH = bombCache.cropH * s;
    const offX = -(bombCache.sphereCenterX - bombCache.cropX) * s;
    const offY = -(bombCache.sphereCenterY - bombCache.cropY) * s;

    ctx.imageSmoothingEnabled = variant === 'classic';
    if (variant === 'classic') {
      ctx.imageSmoothingQuality = 'high';
    }
    ctx.drawImage(
      bombCache.canvas,
      bombCache.cropX,
      bombCache.cropY,
      bombCache.cropW,
      bombCache.cropH,
      offX,
      offY,
      drawW,
      drawH
    );

    const relSparkX = (bombCache.sparkTipX - bombCache.sphereCenterX) * s;
    const relSparkY = (bombCache.sparkTipY - bombCache.sphereCenterY) * s;
    const cosR = Math.cos(rotAngle);
    const sinR = Math.sin(rotAngle);
    sparkWorldX = drawX + (relSparkX * scaleX * cosR - relSparkY * scaleY * sinR);
    sparkWorldY = centerY + (relSparkX * scaleX * sinR + relSparkY * scaleY * cosR);
  } else {
    // Crisp vector fallback matching the new bomb proportions
    ctx.fillStyle = OUTLINE;
    drawRoundedRect(ctx, -6.5, -21, 13, 8, 3);
    ctx.fill();
    ctx.fillStyle = '#f59e0b';
    drawRoundedRect(ctx, -4.5, -19.5, 9, 5, 2);
    ctx.fill();

    ctx.fillStyle = OUTLINE;
    ctx.beginPath();
    ctx.arc(0, 0, 17, 0, Math.PI * 2);
    ctx.fill();

    const grad = ctx.createRadialGradient(-5, -6, 2, 0, 0, 15.5);
    grad.addColorStop(0, '#64748b');
    grad.addColorStop(0.45, '#1e293b');
    grad.addColorStop(1, '#090d1a');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, 15, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#bae6fd';
    ctx.beginPath();
    ctx.ellipse(-5.5, -5.5, 3.6, 2.2, -0.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Fallback tactical hardware overlays only while dedicated variant sprite sheet is still loading
  if (!usingDedicatedVariantSprite) {
    if (variant === 'pierce') {
      ctx.fillStyle = '#e11d48';
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 1.4;
      drawRoundedRect(ctx, -8.5, -15, 17, 5, 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#ffe4e6';
      ctx.beginPath();
      ctx.moveTo(0, -3.5);
      ctx.lineTo(5, 2);
      ctx.lineTo(0, 7.5);
      ctx.lineTo(-5, 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (variant === 'cryo') {
      ctx.fillStyle = '#38bdf8';
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 1.4;
      drawRoundedRect(ctx, -8.5, -15, 17, 5, 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#e0f2fe';
      ctx.beginPath();
      ctx.moveTo(0, -4);
      ctx.lineTo(4.2, 2);
      ctx.lineTo(0, 8);
      ctx.lineTo(-4.2, 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (variant === 'cluster') {
      ctx.fillStyle = '#f59e0b';
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 1.3;
      drawRoundedRect(ctx, -12, 0.5, 24, 5.5, 2.5);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#0b1020';
      ctx.fillRect(-7, 2, 3, 2.5);
      ctx.fillRect(-1.5, 2, 3, 2.5);
      ctx.fillRect(4, 2, 3, 2.5);
    } else if (variant === 'remote') {
      const blinkOn = Math.floor(timeMs / 220) % 2 === 0;
      ctx.fillStyle = '#059669';
      ctx.strokeStyle = OUTLINE;
      ctx.lineWidth = 1.4;
      drawRoundedRect(ctx, -9, -15.5, 18, 5.5, 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = blinkOn ? '#6ee7b7' : '#10b981';
      ctx.beginPath();
      ctx.arc(0, 3, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  } else if (variant === 'remote' && Math.floor(timeMs / 220) % 2 === 0) {
    // Subtle pulsing LED glow synced to the real remote bomb center beacon
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = 'rgba(110, 231, 183, 0.48)';
    ctx.beginPath();
    ctx.arc(0, 2.5, 5.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Hot detonation core flash overlay when fuse < 26%
  if (!bomb.manualTrigger && fuseRatio < 0.26 && Math.floor(timeMs / 65) % 2 === 0) {
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = variant === 'cryo' ? 'rgba(103, 232, 249, 0.42)' : 'rgba(249, 115, 22, 0.42)';
    ctx.beginPath();
    ctx.arc(0, 0, 15, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
  }

  ctx.restore();

  // Animated dynamic sparks & fuse glow at fuse tip (not for manual remote waiting unless sliding)
  if (!bomb.manualTrigger) {
    const sparkFreq = isCritical ? 0.032 : 0.016;
    const sparkSize = (isCritical ? 4.8 : 3.4) * subScale * BOMB_VISUAL_SCALE * (0.82 + 0.25 * Math.sin(timeMs * sparkFreq));
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const drewOuterFlash = drawVfxFlashSprite(
      ctx,
      sparkWorldX,
      sparkWorldY,
      sparkSize * 4.4,
      spec.outerFire,
      0.92,
      timeMs * 0.008
    );
    const drewCoreFlash = drawVfxFlashSprite(
      ctx,
      sparkWorldX,
      sparkWorldY,
      sparkSize * 2.5,
      '#fffbeb',
      0.98,
      -timeMs * 0.014
    );
    if (!drewOuterFlash || !drewCoreFlash) {
      ctx.fillStyle = spec.outerFire;
      ctx.beginPath();
      ctx.arc(sparkWorldX, sparkWorldY, sparkSize * 1.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fffbeb';
      ctx.beginPath();
      ctx.arc(sparkWorldX, sparkWorldY, sparkSize * 0.65, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3 orbiting micro-sparks
    const microSize = 2.4 * BOMB_VISUAL_SCALE;
    for (let sIdx = 0; sIdx < 3; sIdx++) {
      const ang = timeMs * 0.015 + sIdx * ((Math.PI * 2) / 3);
      const dist = (4.2 + Math.sin(timeMs * 0.024 + sIdx) * 2.2) * subScale * BOMB_VISUAL_SCALE;
      const sx = sparkWorldX + Math.cos(ang) * dist;
      const sy = sparkWorldY + Math.sin(ang) * dist;
      const sc = sIdx === 0 ? '#ffffff' : spec.midFire;
      if (!drawVfxEmberSprite(ctx, sx, sy, microSize * 3.1, sc, 0.95, ang)) {
        ctx.fillStyle = sc;
        ctx.fillRect(sx - microSize * 0.5, sy - microSize * 0.5, microSize, microSize);
      }
    }
    ctx.restore();
  } else {
    // Remote bomb tactical sonar ping ring
    const ringPhase = (timeMs % 1100) / 1100;
    const pingRadius = (10 + ringPhase * 15) * BOMB_VISUAL_SCALE;
    const pingAlpha = ctx.globalAlpha * (1 - ringPhase) * 0.72;
    ctx.save();
    if (!drawVfxRingSprite(ctx, drawX, centerY, pingRadius, '#34d399', pingAlpha)) {
      ctx.strokeStyle = '#34d399';
      ctx.globalAlpha *= (1 - ringPhase) * 0.55;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(drawX, centerY, pingRadius, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  ctx.restore();
}

export function drawExplosion2D(ctx: CanvasRenderingContext2D, exp: ExplosionEntity): void {
  const t = Math.max(0, Math.min(1, exp.timerMs / Math.max(1, exp.durationMs)));
  const progress = 1 - t;
  const variant: BombVariantId = exp.variant ?? 'classic';
  const spec = BOMB_VARIANTS[variant] ?? BOMB_VARIANTS.classic;
  const outerColor = spec.outerFire;
  const midColor = spec.midFire;
  const coreColor = spec.coreFire;
  const beamScale = Math.sin(Math.min(1, progress * 1.15) * Math.PI * 0.88) * 0.44 + 0.58 * t;

  ctx.save();
  const baseAlpha = ctx.globalAlpha;

  // Stage 1: Initial expanding additive shockwave ring sprite from origin
  if (progress < 0.52 && exp.originPx !== undefined && exp.originPy !== undefined) {
    const ringP = progress / 0.52;
    const radius = 16 + ringP * 58;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    if (!drawVfxRingSprite(ctx, exp.originPx, exp.originPy, radius, midColor, baseAlpha * (1 - ringP) * 0.72)) {
      ctx.strokeStyle = midColor;
      ctx.globalAlpha = baseAlpha * (1 - ringP) * 0.58;
      ctx.lineWidth = Math.max(1.5, 5.5 * (1 - ringP));
      ctx.beginPath();
      ctx.arc(exp.originPx, exp.originPy, radius, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  const centerSprite = getExplosionVariantSprite('center', variant);
  const beamSprite = getExplosionVariantSprite('beam', variant);
  const tipSprite = getExplosionVariantSprite('tip', variant);
  const cryoNovaSprite = getExplosionVariantSprite('cryoNova', 'cryo');

  for (const cell of exp.cells) {
    const px = cell.gx * TILE_SIZE;
    const py = cell.gy * TILE_SIZE;
    const cx = px + TILE_SIZE / 2;
    const cy = py + TILE_SIZE / 2;
    ctx.globalAlpha = baseAlpha * Math.min(1, 0.25 + t * 0.85);

    if (cell.isCenter) {
      const r = 24 * beamScale;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      if (!drawVfxFlashSprite(ctx, cx, cy, r * 3.1, outerColor, baseAlpha * Math.min(0.55, t * 0.65), progress * 0.55)) {
        ctx.globalAlpha = baseAlpha * Math.min(0.45, t * 0.55);
        ctx.fillStyle = outerColor;
        ctx.beginPath();
        ctx.arc(cx, cy, r * 1.28, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      if (centerSprite) {
        const size = Math.max(24, Math.round(TILE_SIZE * (0.94 + beamScale * 0.28)));
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(centerSprite, Math.round(cx - size / 2), Math.round(cy - size / 2), size, size);
      } else {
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
      }
      continue;
    }

    const outerT = 38 * beamScale;
    const midT = 24 * beamScale;
    const coreT = 11.5 * beamScale;

    if (cell.dir === 'left' || cell.dir === 'right' || cell.dir === 'up' || cell.dir === 'down') {
      const tileSprite = cell.isTip ? tipSprite : beamSprite;
      if (tileSprite) {
        const angle =
          cell.dir === 'right' ? 0 : cell.dir === 'down' ? Math.PI / 2 : cell.dir === 'left' ? Math.PI : -Math.PI / 2;
        const thickness = Math.max(20, Math.round(TILE_SIZE * Math.min(1.08, 0.72 + beamScale * 0.34)));
        ctx.save();
        ctx.translate(cx, cy);
        if (angle !== 0) ctx.rotate(angle);
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(tileSprite, -TILE_SIZE / 2 - 2, -thickness / 2, TILE_SIZE + 4, thickness);
        ctx.restore();
      } else if (cell.dir === 'left' || cell.dir === 'right') {
        const tipTrim = cell.isTip ? 4 : 0;
        const drawX = cell.dir === 'left' ? px + tipTrim : px - 2;
        const drawW = TILE_SIZE + 4 - tipTrim;
        const rRad = cell.isTip ? outerT * 0.48 : outerT * 0.26;
        ctx.fillStyle = outerColor;
        drawRoundedRect(ctx, drawX, cy - outerT / 2, drawW, outerT, rRad);
        ctx.fill();

        ctx.fillStyle = midColor;
        drawRoundedRect(ctx, drawX + 1, cy - midT / 2, Math.max(4, drawW - 2), midT, midT * 0.4);
        ctx.fill();

        ctx.fillStyle = coreColor;
        drawRoundedRect(ctx, drawX + 2, cy - coreT / 2, Math.max(4, drawW - 4), coreT, coreT * 0.45);
        ctx.fill();
      } else {
        const tipTrim = cell.isTip ? 4 : 0;
        const drawY = cell.dir === 'up' ? py + tipTrim : py - 2;
        const drawH = TILE_SIZE + 4 - tipTrim;
        const rRad = cell.isTip ? outerT * 0.48 : outerT * 0.26;
        ctx.fillStyle = outerColor;
        drawRoundedRect(ctx, cx - outerT / 2, drawY, outerT, drawH, rRad);
        ctx.fill();

        ctx.fillStyle = midColor;
        drawRoundedRect(ctx, cx - midT / 2, drawY + 1, midT, Math.max(4, drawH - 2), midT * 0.4);
        ctx.fill();

        ctx.fillStyle = coreColor;
        drawRoundedRect(ctx, cx - coreT / 2, drawY + 2, coreT, Math.max(4, drawH - 4), coreT * 0.45);
        ctx.fill();
      }
    } else if (cryoNovaSprite && variant === 'cryo') {
      const size = Math.max(20, Math.round(TILE_SIZE * (0.78 + beamScale * 0.25)));
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(cryoNovaSprite, Math.round(cx - size / 2), Math.round(cy - size / 2), size, size);
    } else if (centerSprite) {
      const size = Math.max(20, Math.round(TILE_SIZE * (0.74 + beamScale * 0.24)));
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(centerSprite, Math.round(cx - size / 2), Math.round(cy - size / 2), size, size);
    } else {
      // Diagonal cryo nova / secondary splash tiles fallback
      ctx.fillStyle = outerColor;
      ctx.beginPath();
      ctx.arc(cx, cy, 18.5 * beamScale, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = midColor;
      ctx.beginPath();
      ctx.arc(cx, cy, 12 * beamScale, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = coreColor;
      ctx.beginPath();
      ctx.arc(cx, cy, 6.2 * beamScale, 0, Math.PI * 2);
      ctx.fill();
    }

    // Stage 4: Subtle cooling smoke puff sprite in final 28% of explosion
    if (progress > 0.72) {
      const smokeProg = (progress - 0.72) / 0.28;
      const sx = cx + Math.sin(cx + progress * 8) * 3;
      const sy = cy - (progress - 0.72) * 18;
      const smokeTint = variant === 'cryo' ? '#e0f2fe' : '#475569';
      if (!drawVfxSmokeSprite(ctx, sx, sy, 28 + smokeProg * 14, smokeProg, smokeTint, baseAlpha * (1 - t) * 0.52)) {
        const smokeA = (1 - t) * 0.28;
        ctx.fillStyle = variant === 'cryo' ? 'rgba(224, 242, 254, 0.4)' : 'rgba(51, 65, 85, 0.5)';
        ctx.globalAlpha = baseAlpha * smokeA;
        ctx.beginPath();
        ctx.arc(sx, sy, 12, 0, Math.PI * 2);
        ctx.fill();
      }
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
 * Renders the authentic horned companion sprite provided by the user with its
 * magenta background keyed out, supporting palette variants, scale, and animations.
 */
function drawDefeatOverlay2D(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  pose: DefeatPoseFrame,
  timeMs: number,
  accentColor: string,
  scale = 1
): void {
  ctx.save();
  // Ground dust / shockwave ring sprite (perspective-flattened, zero shadowBlur)
  if (pose.showDustRing && pose.dustRingProgress > 0 && pose.dustRingProgress < 1) {
    const rp = pose.dustRingProgress;
    const rx = (10 + rp * 28) * scale;
    if (!drawVfxRingSprite(ctx, cx, cy + 14 * scale, rx, accentColor, (1 - rp) * 0.78, 0.34)) {
      ctx.strokeStyle = accentColor;
      ctx.globalAlpha = (1 - rp) * 0.65;
      ctx.lineWidth = Math.max(1.2, 3.2 * (1 - rp) * scale);
      ctx.beginPath();
      ctx.ellipse(cx, cy + 14 * scale, rx, (4 + rp * 9) * scale, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  // Crisp pixel-style X X knockout eyes
  if (pose.showXEyes && pose.alpha > 0.15) {
    const ex = 5.5 * scale;
    const arm = 3 * scale;
    const ey = cy - 6 * scale;
    ctx.globalAlpha = Math.min(1, pose.alpha * 1.1);
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = Math.max(2.2, 3.2 * scale);
    ctx.lineCap = 'round';
    for (const side of [-1, 1]) {
      const px = cx + side * ex;
      ctx.beginPath();
      ctx.moveTo(px - arm, ey - arm);
      ctx.lineTo(px + arm, ey + arm);
      ctx.moveTo(px + arm, ey - arm);
      ctx.lineTo(px - arm, ey + arm);
      ctx.stroke();
    }
    ctx.strokeStyle = '#fef2f2';
    ctx.lineWidth = Math.max(1.2, 1.6 * scale);
    for (const side of [-1, 1]) {
      const px = cx + side * ex;
      ctx.beginPath();
      ctx.moveTo(px - arm, ey - arm);
      ctx.lineTo(px + arm, ey + arm);
      ctx.moveTo(px + arm, ey - arm);
      ctx.lineTo(px - arm, ey + arm);
      ctx.stroke();
    }
  }

  // Orbiting dizzy star sprites
  if (pose.showDizzyStars) {
    const starAlpha = Math.max(0.25, pose.alpha);
    for (let i = 0; i < 3; i++) {
      const ang = timeMs * 0.011 + (i * Math.PI * 2) / 3;
      const sx = cx + Math.cos(ang) * 15 * scale;
      const sy = cy - 20 * scale + Math.sin(ang) * 4.5 * scale;
      const starColor = i === 0 ? '#fde047' : '#fef08a';
      if (!drawVfxStarSprite(ctx, sx, sy, 12.5 * scale, starColor, starAlpha, Math.sin(ang) * 0.35)) {
        ctx.globalAlpha = starAlpha;
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(sx, sy, 3.8 * scale, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = starColor;
        ctx.beginPath();
        ctx.arc(sx, sy, 2.5 * scale, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // Subtle rising spirit/smoke wisp sprites on final fadeout
  if (pose.showGhostRise) {
    const rise = (timeMs * 0.04) % 24;
    for (let i = 0; i < 3; i++) {
      const off = (rise + i * 8) % 24;
      const prog = off / 24;
      const wx = cx + Math.sin(timeMs * 0.01 + i * 2.1) * 7 * scale;
      const wy = cy - 6 * scale - off * scale;
      const r = (5.5 - prog * 3) * scale;
      if (!drawVfxSmokeSprite(ctx, wx, wy, Math.max(10, r * 3.1), prog, accentColor, Math.max(0, (1 - prog) * 0.68))) {
        ctx.fillStyle = accentColor;
        ctx.globalAlpha = Math.max(0, (1 - prog) * 0.52);
        ctx.beginPath();
        ctx.arc(wx, wy, Math.max(1.5, r), 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  ctx.restore();
}

function getVariantAnimSeedOffset(variant: PetVariantId): number {
  switch (variant) {
    case 'amber':
      return 350;
    case 'crimson':
      return 1150;
    case 'cyan':
      return 2050;
    case 'emerald':
      return 2950;
  }
}

export function drawAuthenticBeastSprite(
  ctx: CanvasRenderingContext2D,
  cx: number,
  feetBaseY: number,
  dir: Direction,
  walkCycle: number,
  isMoving: boolean,
  alpha = 1,
  hitFlash = false,
  variant: PetVariantId = 'amber',
  scale = 1,
  animOpts?: {
    isDashing?: boolean;
    isJumping?: boolean;
    isInjured?: boolean;
    dangerAlert?: boolean;
    isHappy?: boolean;
    isReleasing?: boolean;
    seedOffset?: number;
    timeMs?: number;
    extraOffsetY?: number;
    extraScaleX?: number;
    extraScaleY?: number;
    extraRotRad?: number;
  }
): void {
  const sheet = getVariantBeastCanvas(variant);
  if (!sheet) return;

  const anim = computeBeastAnimFrame({
    dir,
    walkCycle,
    isMoving,
    isDashing: animOpts?.isDashing,
    isJumping: animOpts?.isJumping,
    isInjured: animOpts?.isInjured,
    dangerAlert: animOpts?.dangerAlert,
    isHappy: animOpts?.isHappy,
    isReleasing: animOpts?.isReleasing,
    seedOffset: animOpts?.seedOffset,
    timeMs: animOpts?.timeMs ?? 0,
  });

  const row = getBeastSpriteRow(dir);
  const frame = anim.frameIndex;
  const cellW = sheet.width / 4;
  const cellH = sheet.height / 4;

  const destW = Math.round(54 * scale);
  const destH = Math.round(54 * scale);
  const sx = anim.scaleX * (animOpts?.extraScaleX ?? 1);
  const sy = anim.scaleY * (animOpts?.extraScaleY ?? 1);
  const rot = anim.rotRad + (animOpts?.extraRotRad ?? 0);
  const totalOffsetY = anim.offsetY + (animOpts?.extraOffsetY ?? 0);

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  if (alpha < 1) {
    ctx.globalAlpha = Math.max(0, Math.min(1, ctx.globalAlpha * alpha));
  }
  if (hitFlash) {
    ctx.filter = 'brightness(2.2) contrast(1.1)';
  } else if (animOpts?.isInjured) {
    ctx.filter = 'saturate(0.55) brightness(0.92)';
  }

  ctx.translate(cx, feetBaseY + totalOffsetY);
  if (rot !== 0) {
    ctx.rotate(rot);
  }
  ctx.scale(sx, sy);

  ctx.drawImage(
    sheet,
    frame * cellW,
    row * cellH,
    cellW,
    cellH,
    Math.round(-destW / 2),
    Math.round(-destH),
    destW,
    destH
  );

  ctx.restore();
}

function drawPetDangerAlertBadge(ctx: CanvasRenderingContext2D, cx: number, topY: number, timeMs: number): void {
  const bounce = Math.sin(timeMs * 0.018) * 2.5;
  const y = topY + bounce;
  ctx.save();
  ctx.fillStyle = '#0b1020';
  ctx.beginPath();
  ctx.arc(cx, y, 8.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.arc(cx, y, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#7f1d1d';
  ctx.font = 'bold 11px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('!', cx, y + 0.5);
  ctx.restore();
}

function drawPetLevelCrown(ctx: CanvasRenderingContext2D, cx: number, topY: number, color: string, timeMs: number): void {
  const pulse = 0.85 + Math.sin(timeMs * 0.008) * 0.15;
  ctx.save();
  ctx.globalAlpha = pulse;
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(cx, topY, 11, 4, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function drawPetEmoteBubble2D(
  ctx: CanvasRenderingContext2D,
  cx: number,
  topY: number,
  emote: NonNullable<PetState['emote']>,
  timeMs: number,
  accentColor: string
): void {
  const bob = Math.sin(timeMs * 0.014) * 2.2;
  const y = topY + bob;
  ctx.save();
  if (emote === 'happy') {
    // Crisp heart + mini sparkle
    ctx.fillStyle = '#0b1020';
    ctx.beginPath();
    ctx.arc(cx, y, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fb7185';
    ctx.beginPath();
    ctx.arc(cx - 2.2, y - 1.2, 2.3, 0, Math.PI * 2);
    ctx.arc(cx + 2.2, y - 1.2, 2.3, 0, Math.PI * 2);
    ctx.moveTo(cx - 4.3, y - 0.5);
    ctx.lineTo(cx, y + 4);
    ctx.lineTo(cx + 4.3, y - 0.5);
    ctx.fill();
  } else if (emote === 'free') {
    // Wind sparkles celebrating freedom
    for (let i = 0; i < 3; i++) {
      const phase = ((timeMs * 0.004 + i * 0.33) % 1);
      const sx = cx + Math.sin(i * 2.2 + phase * 4) * 9;
      const sy = y - phase * 10;
      ctx.globalAlpha = Math.max(0, 1 - phase);
      ctx.fillStyle = i === 1 ? '#fde047' : accentColor;
      ctx.fillRect(Math.round(sx - 1.5), Math.round(sy - 1.5), 3, 3);
    }
  } else if (emote === 'curious') {
    ctx.fillStyle = '#0b1020';
    ctx.beginPath();
    ctx.arc(cx, y, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 10px monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('?', cx, y + 0.5);
  }
  ctx.restore();
}

export function drawReleaseHoldRing2D(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  pct: number,
  accentColor: string
): void {
  const clamped = Math.max(0, Math.min(1, pct));
  if (clamped <= 0.01) return;
  ctx.save();
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.85)';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.arc(cx, cy, 24, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = clamped >= 0.82 ? '#fb7185' : accentColor;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.arc(cx, cy, 24, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * clamped);
  ctx.stroke();
  ctx.restore();
}

export function drawCompanionPet2D(
  ctx: CanvasRenderingContext2D,
  pet: PetState,
  timeMs: number,
  releaseHoldPct = 0
): void {
  const def = PET_VARIANTS[pet.variant];
  const isInjured = pet.status === 'injured';
  const blinkHidden = isInjured && pet.invincibleTimerMs > 0 && Math.floor(timeMs / 80) % 2 === 1;
  if (blinkHidden) return;

  const cx = pet.x + 16;
  const feetY = pet.y + 34;
  const seedOffset = getVariantAnimSeedOffset(pet.variant);
  const idleBob = pet.isMoving ? Math.abs(Math.cos(pet.walkCycle)) * 2.2 : Math.sin((timeMs + seedOffset) * 0.006) * 1.1;
  const scale = isInjured ? 0.78 : 0.9;
  const alpha = isInjured ? 0.82 : 1;
  const isHit = pet.hitFlashMs > 0 && Math.floor(timeMs / 45) % 2 === 0;
  const hasActiveEmote = Boolean(pet.emote && (pet.emoteTimerMs ?? 0) > 0 && !isInjured);
  const isHappy = Boolean(hasActiveEmote && (pet.emote === 'happy' || pet.emote === 'free'));
  const isReleasing = releaseHoldPct > 0.02;

  ctx.save();
  // Grounded oval shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.38)';
  ctx.beginPath();
  ctx.ellipse(cx, feetY + 2, isInjured ? 14 : 17, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Subtle inviting ring beneath free-roaming mounts ready to claim
  if (pet.isFreeRoaming && !isInjured && !pet.brTransportOnly) {
    const roamPulse = 0.22 + 0.12 * Math.sin((timeMs + seedOffset) * 0.007);
    ctx.strokeStyle = def.accentColor;
    ctx.globalAlpha = roamPulse;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(cx, feetY + 1, 18, 6, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  // Variant energy ring when ability recently fired or Lv.3 Alfa
  if (pet.abilityFlashMs > 0 || (pet.level >= 3 && !isInjured)) {
    const auraAlpha = pet.abilityFlashMs > 0 ? Math.min(0.65, pet.abilityFlashMs / 280) : 0.25;
    ctx.strokeStyle = def.bodyColor;
    ctx.globalAlpha = auraAlpha;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, feetY - 18, 22, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }

  const injuredPose = isInjured
    ? computeDefeatPose(
        'pet',
        pet.hurtDefeatMs !== undefined
          ? Math.max(0, Math.min(1, 1 - pet.hurtDefeatMs / PET_HURT_DEFEAT_MS))
          : 1,
        { petVariant: pet.variant, timeMs }
      )
    : null;

  drawAuthenticBeastSprite(
    ctx,
    cx + (injuredPose?.offsetX ?? 0),
    feetY - idleBob + (injuredPose?.offsetY ?? 0),
    pet.dir,
    pet.walkCycle,
    pet.isMoving && !isInjured,
    injuredPose ? injuredPose.alpha : alpha,
    isHit || Boolean(injuredPose?.flashWhite),
    pet.variant,
    scale,
    {
      isInjured,
      dangerAlert: Boolean(pet.dangerAlert && !isInjured),
      isHappy,
      isReleasing,
      seedOffset,
      timeMs,
      extraScaleX: injuredPose?.scaleX ?? 1,
      extraScaleY: injuredPose?.scaleY ?? 1,
      extraRotRad: injuredPose ? injuredPose.rotRad * 0.5 : 0,
    }
  );

  // Knockout expression overlay when companion is injured/recovering (dizzy stars sit cleanly below bar)
  if (injuredPose) {
    drawDefeatOverlay2D(
      ctx,
      cx + injuredPose.offsetX,
      feetY - 12 + injuredPose.offsetY,
      { ...injuredPose, showXEyes: false },
      timeMs,
      def.bodyColor,
      0.72
    );
  }

  // Lv.3 Alfa crown halo
  if (pet.level >= 3 && !isInjured) {
    drawPetLevelCrown(ctx, cx, feetY - 52, def.accentColor, timeMs);
  }

  // Injured recovery bar & status cue (lifted above dizzy stars for crisp separation)
  if (isInjured) {
    const pct = Math.max(0, Math.min(1, 1 - pet.recoveryTimerMs / Math.max(1, pet.recoveryDurationMs)));
    const barW = 28;
    const barX = cx - barW / 2;
    const barY = feetY - 52;
    ctx.fillStyle = 'rgba(11, 16, 32, 0.9)';
    ctx.fillRect(barX - 1, barY - 1, barW + 2, 6);
    ctx.fillStyle = '#fb7185';
    ctx.fillRect(barX, barY, Math.round(barW * pct), 4);
    ctx.strokeStyle = '#fda4af';
    ctx.lineWidth = 1;
    ctx.strokeRect(barX - 1, barY - 1, barW + 2, 6);
  }

  // Fleeing BR transport mount life / HP bar
  if (pet.brTransportOnly && pet.fleeing && pet.maxHp && pet.hp !== undefined) {
    const hpPct = Math.max(0, Math.min(1, pet.hp / Math.max(1, pet.maxHp)));
    const barW = 28;
    const barX = cx - barW / 2;
    const barY = feetY - 52;
    ctx.fillStyle = 'rgba(11, 16, 32, 0.9)';
    ctx.fillRect(barX - 1, barY - 1, barW + 2, 6);
    ctx.fillStyle = hpPct > 0.5 ? '#34d399' : '#fbbf24';
    ctx.fillRect(barX, barY, Math.round(barW * hpPct), 4);
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1;
    ctx.strokeRect(barX - 1, barY - 1, barW + 2, 6);
  }

  // Danger alert exclamation if nearby hot bomb threatens
  if (pet.dangerAlert) {
    drawPetDangerAlertBadge(ctx, cx + 12, feetY - 44, timeMs);
  } else if (hasActiveEmote && pet.emote && pet.emote !== 'alert') {
    drawPetEmoteBubble2D(ctx, cx, feetY - 48, pet.emote, timeMs, def.accentColor);
  }

  if (releaseHoldPct > 0.02) {
    drawReleaseHoldRing2D(ctx, cx, feetY - 18, releaseHoldPct, def.accentColor);
  }

  ctx.restore();
}

export function drawSonarPings2D(ctx: CanvasRenderingContext2D, pings: SonarPing[]): void {
  if (!pings.length) return;
  ctx.save();
  for (const ping of pings) {
    const prog = 1 - Math.max(0, ping.lifeMs / Math.max(1, ping.maxLifeMs));
    const r = Math.max(8, ping.radiusPx * prog);
    const alpha = Math.max(0, 1 - prog) * 0.78;
    const drewOuter = drawVfxRingSprite(ctx, ping.x, ping.y, r, ping.color, alpha);
    const drewInner = drawVfxRingSprite(ctx, ping.x, ping.y, Math.max(4, r * 0.86), ping.color, alpha * 0.36);
    if (!drewOuter || !drewInner) {
      ctx.strokeStyle = ping.color;
      ctx.globalAlpha = alpha;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(ping.x, ping.y, r, 0, Math.PI * 2);
      ctx.stroke();

      ctx.globalAlpha = alpha * 0.25;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(ping.x, ping.y, Math.max(4, r * 0.88), 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawCharacterCrestOverlay(
  ctx: CanvasRenderingContext2D,
  characterId: CharacterId,
  cx: number,
  headTopY: number,
  dir: Direction,
  timeMs: number
): void {
  const charDef = getCharacterDef(characterId);
  // Dedicated character sprite sheets already include each hero's flame, visor, or crown in pixel art.
  if (characterId === 'classic' || dedicatedCharacterAtlases[characterId]) return;

  ctx.save();
  if (charDef.crestStyle === 'flame') {
    const flicker = Math.sin(timeMs * 0.015) * 1.5;
    ctx.fillStyle = charDef.palette.glow;
    ctx.beginPath();
    ctx.moveTo(cx, headTopY - 8 - flicker);
    ctx.lineTo(cx + 5, headTopY + 1);
    ctx.lineTo(cx, headTopY + 3);
    ctx.lineTo(cx - 5, headTopY + 1);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(cx, headTopY - 2, 2.2, 0, Math.PI * 2);
    ctx.fill();
  } else if (charDef.crestStyle === 'visor') {
    if (dir !== 'up') {
      const scanX = dir === 'left' ? -5 : dir === 'right' ? 5 : 0;
      ctx.fillStyle = 'rgba(34, 211, 238, 0.85)';
      ctx.strokeStyle = '#083344';
      ctx.lineWidth = 1;
      drawRoundedRect(ctx, cx - 8 + scanX * 0.5, headTopY + 11, 16, 4.5, 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.fillStyle = '#a5f3fc';
    ctx.beginPath();
    ctx.arc(cx, headTopY - 2, 2.6, 0, Math.PI * 2);
    ctx.fill();
  } else if (charDef.crestStyle === 'crown') {
    ctx.fillStyle = charDef.palette.helmet;
    ctx.strokeStyle = '#451a03';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(cx - 7, headTopY + 2);
    ctx.lineTo(cx - 7, headTopY - 5);
    ctx.lineTo(cx - 3, headTopY - 1);
    ctx.lineTo(cx, headTopY - 7);
    ctx.lineTo(cx + 3, headTopY - 1);
    ctx.lineTo(cx + 7, headTopY - 5);
    ctx.lineTo(cx + 7, headTopY + 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function drawBeastSaddleOverlay(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  dir: Direction,
  petAccentColor: string,
  layout: ReturnType<typeof getMountedRiderLayout>,
  hopBob: number
): void {
  // On front-facing mounts, the rider sits behind the beast's head/shoulders so
  // drawing a saddle ellipse in front would occlude the mount's face or eyes.
  if (layout.riderBehindBeast || dir === 'down') return;

  const sx = cx + layout.saddleAnchorX;
  const sy = cy + layout.saddleAnchorY - hopBob;

  ctx.save();
  // Soft contact shadow grounding the seated rider onto the mount's back/shell
  ctx.fillStyle = 'rgba(11, 16, 32, 0.42)';
  ctx.beginPath();
  ctx.ellipse(sx, sy + 1.5, layout.saddleWidth * 0.56, layout.saddleHeight * 0.52, 0, 0, Math.PI * 2);
  ctx.fill();

  // Compact stitched saddle rim
  ctx.fillStyle = '#5b3416';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.ellipse(sx, sy, layout.saddleWidth * 0.44, layout.saddleHeight * 0.42, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Subtle variant-colored trim stripe
  ctx.fillStyle = petAccentColor;
  ctx.globalAlpha = 0.85;
  ctx.fillRect(
    Math.round(sx - layout.saddleWidth * 0.22),
    Math.round(sy - 1),
    Math.round(layout.saddleWidth * 0.44),
    2
  );
  ctx.restore();
}

function drawActionMotionFx2D(
  ctx: CanvasRenderingContext2D,
  mode: 'kick' | 'throwRelease' | 'grab',
  cx: number,
  cy: number,
  dir: Direction,
  progress: number,
  accentColor: string
): void {
  if (progress <= 0 || progress >= 1) return;
  const fade = Math.max(0, 1 - progress);
  const dx = dir === 'left' ? -1 : dir === 'right' ? 1 : 0;
  const dy = dir === 'up' ? -1 : dir === 'down' ? 1 : 0;

  ctx.save();
  if (mode === 'kick') {
    // Crisp arcade kick swoosh arc radiating outward in the kick direction
    const reach = 14 + progress * 14;
    const baseAngle = Math.atan2(dy, dx);
    ctx.strokeStyle = '#f8fafc';
    ctx.globalAlpha = fade * 0.88;
    ctx.lineWidth = 3.2 * fade + 0.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(cx + dx * 4, cy + 4 + dy * 4, reach, baseAngle - 0.78, baseAngle + 0.78);
    ctx.stroke();

    ctx.strokeStyle = accentColor;
    ctx.globalAlpha = fade * 0.7;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx + dx * 4, cy + 4 + dy * 4, reach - 4, baseAngle - 0.62, baseAngle + 0.62);
    ctx.stroke();
  } else if (mode === 'throwRelease') {
    // Overhand throwing motion arc trail
    const reach = 16 + progress * 18;
    const baseAngle = Math.atan2(dy - 0.25, dx);
    ctx.strokeStyle = '#fde68a';
    ctx.globalAlpha = fade * 0.85;
    ctx.lineWidth = 3 * fade + 0.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(cx + dx * 6, cy - 10 + dy * 3, reach, baseAngle - 0.95, baseAngle + 0.45);
    ctx.stroke();
  } else if (mode === 'grab' && progress < 0.9) {
    // Quick hoist glint lines around hands when grabbing a bomb overhead
    ctx.strokeStyle = '#7dd3fc';
    ctx.globalAlpha = fade * 0.68;
    ctx.lineWidth = 2;
    const liftY = cy - 22 - progress * 8;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(cx + side * 12, liftY + 6);
      ctx.lineTo(cx + side * 16, liftY - 2);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawCharacterPoseCanvas(
  ctx: CanvasRenderingContext2D,
  sprite: HTMLCanvasElement,
  cx: number,
  feetBaseY: number,
  scale = 1,
  alpha = 1,
  hitFlash = false,
  tiltRad = 0,
  clipRegion?: 'lower' | 'upper'
): void {
  const dw = Math.round(48 * scale);
  const dh = Math.round(48 * scale);
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  if (alpha < 1) {
    ctx.globalAlpha = Math.max(0, Math.min(1, ctx.globalAlpha * alpha));
  }
  if (hitFlash) {
    ctx.filter = 'brightness(2.2) contrast(1.1)';
  }
  if (tiltRad !== 0) {
    const pivotY = feetBaseY - dh * 0.35;
    ctx.translate(cx, pivotY);
    ctx.rotate(tiltRad);
    ctx.translate(-cx, -pivotY);
  }
  const dx = Math.round(cx - dw / 2);
  const dy = Math.round(feetBaseY - dh);
  if (clipRegion === 'lower') {
    const cutY = Math.round(dy + dh * 0.56);
    ctx.beginPath();
    ctx.rect(dx - 2, cutY, dw + 4, dh - (cutY - dy) + 2);
    ctx.clip();
  } else if (clipRegion === 'upper') {
    const cutH = Math.round(dh * 0.68);
    ctx.beginPath();
    ctx.rect(dx - 2, dy - 2, dw + 4, cutH + 2);
    ctx.clip();
  }
  ctx.drawImage(sprite, 0, 0, sprite.width, sprite.height, dx, dy, dw, dh);
  ctx.restore();
}

function drawPlayerActionOrWalkSprite(
  ctx: CanvasRenderingContext2D,
  cx: number,
  feetBaseY: number,
  dir: Direction,
  walkCycle: number,
  isMoving: boolean,
  alpha: number,
  hitFlash: boolean,
  characterId: CharacterId,
  pose: ReturnType<typeof resolvePlayerSpritePose>,
  scale = 1,
  tiltRad = 0
): void {
  // 1. Seated riding pose (mounted idle/moving)
  if (pose.mode === 'seated') {
    const seatedSprite = getCharacterActionPoseSprite(characterId, 'seated', pose.actionDir);
    if (seatedSprite) {
      drawCharacterPoseCanvas(ctx, seatedSprite, cx, feetBaseY, scale, alpha, hitFlash, tiltRad);
      return;
    }
    // Fallback if sheet still decoding: crop lower legs so rider doesn't show swinging standing feet
    ctx.save();
    ctx.beginPath();
    ctx.rect(cx - 28, feetBaseY - 56, 56, 44);
    ctx.clip();
    drawAuthenticPlayerSprite(ctx, cx, feetBaseY + 6, dir, 0, false, alpha, hitFlash, characterId);
    ctx.restore();
    return;
  }

  // 2. Transient actions (grab/hold, kick, throw)
  if (pose.mode !== 'walk') {
    const actionSprite = getCharacterActionPoseSprite(characterId, pose.mode, pose.actionDir);

    // Slight dynamic tilt for up/down kicks & throws or animated grab hoist bounce
    let extraTilt = tiltRad;
    let extraLiftY = 0;
    if (pose.mode === 'kick') {
      const kickPulse = Math.sin(pose.progress * Math.PI);
      if (pose.actionDir === 'left') extraTilt += 0.08 * kickPulse;
      else if (pose.actionDir === 'right') extraTilt -= 0.08 * kickPulse;
      else extraTilt += 0.06 * kickPulse;
      extraLiftY = kickPulse * 2;
    } else if (pose.mode === 'throwWindup') {
      const sign = pose.actionDir === 'left' ? 1 : -1;
      extraTilt += sign * 0.1 * pose.progress;
    } else if (pose.mode === 'throwRelease') {
      const sign = pose.actionDir === 'left' ? -1 : 1;
      extraTilt += sign * 0.14 * (1 - pose.progress * 0.5);
      extraLiftY = Math.sin(pose.progress * Math.PI) * 2;
    } else if (pose.mode === 'grab') {
      if (pose.progress < 1) {
        extraLiftY = Math.sin(pose.progress * Math.PI) * 4;
      } else if (isMoving) {
        extraLiftY = Math.abs(Math.cos(walkCycle)) * 2.2;
      }
    }

    // Draw the full intact action sprite cleanly without slicing across the waist
    if (actionSprite) {
      drawCharacterPoseCanvas(
        ctx,
        actionSprite,
        cx,
        feetBaseY - extraLiftY,
        scale,
        alpha,
        hitFlash,
        extraTilt
      );
      return;
    }

    // Directional fallback for up/down kick & throw (re-uses walk/grab sprites with expressive lean/bounce)
    if (pose.mode === 'kick' || pose.mode === 'throwRelease' || pose.mode === 'throwWindup') {
      const grabFallback = getCharacterActionPoseSprite(characterId, 'grab', pose.actionDir);
      if (pose.mode === 'throwWindup' && grabFallback) {
        drawCharacterPoseCanvas(
          ctx,
          grabFallback,
          cx,
          feetBaseY - extraLiftY,
          scale,
          alpha,
          hitFlash,
          extraTilt
        );
        return;
      }
      ctx.save();
      const pivotY = feetBaseY - 18;
      if (extraTilt !== 0) {
        ctx.translate(cx, pivotY);
        ctx.rotate(extraTilt);
        ctx.translate(-cx, -pivotY);
      }
      drawAuthenticPlayerSprite(
        ctx,
        cx,
        feetBaseY - extraLiftY,
        pose.actionDir,
        pose.mode === 'kick' ? 1.6 : 0.8,
        true,
        alpha,
        hitFlash,
        characterId
      );
      ctx.restore();
      return;
    }
  }

  // 3. Default walk/idle cycle
  drawAuthenticPlayerSprite(ctx, cx, feetBaseY, dir, walkCycle, isMoving, alpha, hitFlash, characterId);
}

function drawMountedHeroAndBeast2D(
  ctx: CanvasRenderingContext2D,
  params: {
    cx: number;
    effectiveCy: number;
    dir: Direction;
    walkCycle: number;
    isMoving: boolean;
    isJumping: boolean;
    isDashing: boolean;
    alpha: number;
    isHit: boolean;
    charId: CharacterId;
    skinFilter: string;
    petVariant: PetVariantId;
    petAccentColor: string;
    pose: ReturnType<typeof resolvePlayerSpritePose>;
    timeMs: number;
    isGhost?: boolean;
    mountTransition?: PlayerState['mountTransition'];
    riderBumpRotRad?: number;
    dangerAlert?: boolean;
    isHappy?: boolean;
    isReleasing?: boolean;
  }
): void {
  const {
    cx,
    effectiveCy,
    dir,
    walkCycle,
    isMoving,
    isJumping,
    isDashing,
    alpha,
    isHit,
    charId,
    skinFilter,
    petVariant,
    petAccentColor,
    pose,
    timeMs,
    isGhost = false,
    mountTransition = null,
    riderBumpRotRad = 0,
    dangerAlert = false,
    isHappy = false,
    isReleasing = false,
  } = params;
  const layout = getMountedRiderLayout(dir, isMoving, walkCycle, petVariant);
  const transitionPose = !isGhost && mountTransition ? computeMountTransitionPose(mountTransition) : null;
  const idleBreath = Math.sin(timeMs * 0.0048);
  const idleSway = Math.sin(timeMs * 0.0024 + 0.8);
  const hopBob = isGhost
    ? 0
    : isJumping
      ? -2
      : isMoving
        ? Math.abs(Math.cos(walkCycle * (isDashing ? 1.25 : 1.05))) * (isDashing ? 3.2 : 2.5)
        : (idleBreath * 0.5 + 0.5) * 1.5;
  const riderLagBob = isGhost
    ? 0
    : isJumping
      ? -2
      : isMoving
        ? Math.abs(Math.cos(walkCycle - 0.35)) * 2.2
        : (Math.sin(timeMs * 0.0048 - 0.5) * 0.5 + 0.5) * 1.35;
  const idleRiderSway = !isMoving && !isGhost ? idleSway * 0.022 : 0;

  const riderX = cx + layout.riderOffsetX + (transitionPose?.heroOffsetX ?? 0);
  const riderFeetY =
    effectiveCy +
    layout.riderFeetOffsetY -
    riderLagBob +
    (transitionPose ? transitionPose.heroOffsetY - transitionPose.heroLiftPx : 0);

  // Dynamic gallop / dash aura rim under the mount
  if (!isGhost && (isMoving || isDashing)) {
    const pulse = 0.55 + 0.45 * Math.sin(timeMs * 0.02);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = petAccentColor;
    ctx.globalAlpha = (isDashing ? 0.55 : 0.24) * pulse;
    ctx.lineWidth = isDashing ? 2.4 : 1.5;
    ctx.beginPath();
    ctx.ellipse(cx, effectiveCy + layout.beastOffsetY - 2, isDashing ? 25 : 21, 7, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Crisp landing dust puff when vaulting onto/off the saddle
  if (transitionPose?.showDustPuff) {
    const dp = Math.max(0, Math.min(1, (transitionPose.progress - 0.65) / 0.35));
    ctx.save();
    ctx.strokeStyle = petAccentColor;
    ctx.globalAlpha = (1 - dp) * 0.7;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(cx, effectiveCy + layout.beastOffsetY - 2, 16 + dp * 18, 5 + dp * 5, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  const drawRiderLayer = () => {
    ctx.save();
    if (transitionPose && (transitionPose.heroScaleX !== 1 || transitionPose.heroScaleY !== 1)) {
      ctx.translate(riderX, riderFeetY);
      ctx.scale(transitionPose.heroScaleX, transitionPose.heroScaleY);
      ctx.translate(-riderX, -riderFeetY);
    }
    if (skinFilter !== 'none') {
      ctx.filter = skinFilter;
    }
    const effectivePose =
      transitionPose?.useVaultPose && pose.mode === 'seated'
        ? { mode: 'grab' as const, progress: transitionPose.progress, actionDir: dir, useSeatedLowerHalf: false }
        : pose;
    drawPlayerActionOrWalkSprite(
      ctx,
      riderX,
      riderFeetY,
      dir,
      walkCycle,
      isMoving,
      alpha,
      isHit,
      charId,
      effectivePose,
      layout.riderScale,
      layout.gallopLeanRad + idleRiderSway + (transitionPose?.heroRotRad ?? 0) + riderBumpRotRad
    );
    if (!isGhost) {
      drawCharacterCrestOverlay(ctx, charId, riderX, riderFeetY - 40, dir, timeMs);
    }
    ctx.restore();
  };

  const drawBeastLayer = () => {
    drawAuthenticBeastSprite(
      ctx,
      cx,
      effectiveCy + layout.beastOffsetY - hopBob,
      dir,
      walkCycle,
      isMoving,
      alpha,
      isHit,
      petVariant,
      1,
      {
        isDashing,
        isJumping,
        dangerAlert,
        isHappy,
        isReleasing,
        seedOffset: getVariantAnimSeedOffset(petVariant),
        timeMs,
        extraOffsetY: transitionPose?.beastOffsetY ?? 0,
        extraScaleX: transitionPose?.beastScaleX ?? 1,
        extraScaleY: transitionPose?.beastScaleY ?? 1,
      }
    );
  };

  if (transitionPose && transitionPose.heroLiftPx > 8) {
    // Mid-vault: beast stays below, vaulting hero arcs cleanly above it
    drawBeastLayer();
    drawRiderLayer();
  } else if (layout.riderBehindBeast) {
    // Front-facing view: Rider sits behind the beast's head/shoulders/chest
    drawRiderLayer();
    drawBeastLayer();
  } else {
    // Side & back views: Beast draws first, saddle anchors rider, Rider sits on top
    drawBeastLayer();
    if (!isGhost) {
      drawBeastSaddleOverlay(ctx, cx, effectiveCy, dir, petAccentColor, layout, hopBob);
    }
    drawRiderLayer();
  }
}

export function drawPlayer2D(
  ctx: CanvasRenderingContext2D,
  player: PlayerState,
  timeMs: number,
  showMultiBadge = false,
  releaseHoldPct = 0
): void {
  if (player.isDead && !player.isDowned) {
    const defeatRemaining = player.defeatTimerMs ?? 0;
    if (defeatRemaining <= 0) return;
    const totalMs = player.defeatDurationMs ?? PLAYER_DEFEAT_DURATION_MS;
    const prog = Math.max(0, Math.min(1, 1 - defeatRemaining / Math.max(1, totalMs)));
    const charId: CharacterId = player.characterId ?? 'classic';
    const skinColors = getEffectiveHeroColors(charId, player.skinId);
    const dcx = player.x + player.width / 2;
    const dFeetY = player.y + player.height + 6;
    const seq = computePlayerDeathSequence(prog, timeMs);

    if (
      drawCharacterDeathSequence2D(
        ctx,
        dcx,
        dFeetY,
        charId,
        seq,
        timeMs,
        skinColors.canvasFilter,
        skinColors.glow,
        false,
        1
      )
    ) {
      return;
    }

    // Fallback before death sheet finishes loading
    const defeatPose = computeDefeatPose('player', prog, { timeMs });
    const dcy = player.y + player.height / 2;

    ctx.save();
    ctx.fillStyle = `rgba(0, 0, 0, ${(0.38 * defeatPose.alpha).toFixed(3)})`;
    ctx.beginPath();
    ctx.ellipse(dcx + defeatPose.offsetX, player.y + player.height + 5, 18, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.globalAlpha = defeatPose.alpha;
    ctx.translate(dcx + defeatPose.offsetX, dcy + 4 + defeatPose.offsetY);
    ctx.rotate(defeatPose.rotRad);
    ctx.scale(defeatPose.scaleX, defeatPose.scaleY);
    if (skinColors.canvasFilter !== 'none') {
      ctx.filter = skinColors.canvasFilter;
    }
    drawAuthenticPlayerSprite(
      ctx,
      0,
      14,
      player.dir,
      0,
      false,
      1,
      defeatPose.flashWhite,
      charId
    );
    ctx.restore();

    drawDefeatOverlay2D(
      ctx,
      dcx + defeatPose.offsetX,
      dcy + defeatPose.offsetY,
      { ...defeatPose, showXEyes: player.dir === 'down' && defeatPose.collapseRatio < 0.25 },
      timeMs,
      skinColors.glow,
      1
    );
    ctx.restore();
    return;
  }
  if (player.isInvincible && !player.isDashing && !player.isJumping && !player.isDowned && Math.floor(timeMs / 75) % 2 === 1) {
    return;
  }

  const charId: CharacterId = player.characterId ?? 'classic';
  const skinColors = getEffectiveHeroColors(charId, player.skinId);
  const skinFilter = skinColors.canvasFilter;
  const activeMountedPet = player.pet && player.pet.status === 'healthy' && player.pet.mounted ? player.pet : null;
  const isMounted = Boolean(activeMountedPet || player.mount);
  const petVariant: PetVariantId = activeMountedPet ? activeMountedPet.variant : 'amber';
  const petDef = PET_VARIANTS[petVariant];
  const activePose = resolvePlayerSpritePose({
    dir: player.dir,
    isMounted,
    carryingBomb: Boolean(player.carryingBombId),
    actionAnim: player.actionAnim,
  });

  // Smooth translucent dash/jump afterimages using the authentic sprites (seated when mounted!)
  for (const ghost of player.dashGhostTrails) {
    const ghostAlpha = Math.max(0, (ghost.ttlMs / 240) * 0.45);
    const gCx = ghost.x + player.width / 2;
    const gCy = ghost.y + player.height / 2;
    if (isMounted) {
      const seatedGhostPose = resolvePlayerSpritePose({
        dir: ghost.dir,
        isMounted: true,
        carryingBomb: false,
        actionAnim: null,
      });
      drawMountedHeroAndBeast2D(ctx, {
        cx: gCx,
        effectiveCy: gCy,
        dir: ghost.dir,
        walkCycle: 0,
        isMoving: false,
        isJumping: false,
        isDashing: false,
        alpha: ghostAlpha,
        isHit: false,
        charId,
        skinFilter,
        petVariant,
        petAccentColor: petDef.accentColor,
        pose: seatedGhostPose,
        timeMs,
        isGhost: true,
      });
    } else {
      if (skinFilter !== 'none') {
        ctx.save();
        ctx.filter = skinFilter;
      }
      drawAuthenticPlayerSprite(
        ctx,
        gCx,
        ghost.y + player.height + 2,
        ghost.dir,
        0,
        false,
        ghostAlpha,
        false,
        charId
      );
      if (skinFilter !== 'none') {
        ctx.restore();
      }
    }
  }

  const cx = player.x + player.width / 2;
  const cy = player.y + player.height / 2;
  const jumpLiftPx = player.isJumping ? Math.sin(player.jumpProgress * Math.PI) * 34 : 0;
  const shadowScale = Math.max(0.45, 1 - jumpLiftPx / 62);

  ctx.save();
  if (player.isDowned) {
    ctx.globalAlpha = 0.58 + 0.18 * Math.sin(timeMs * 0.01);
  }

  // Grounded oval shadow under boots / Beast
  ctx.fillStyle = 'rgba(0, 0, 0, 0.44)';
  ctx.beginPath();
  ctx.ellipse(cx, player.y + player.height + 5, (isMounted ? 22 : 17) * shadowScale, 6 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();

  // Distinct character/skin/team ring on floor in multiplayer, non-classic heroes, or alternate skins
  const hasCustomSkin = Boolean(player.skinId && player.skinId !== 'original');
  if (showMultiBadge || charId !== 'classic' || hasCustomSkin) {
    const ringColor =
      player.team === 'alpha'
        ? '#38bdf8'
        : player.team === 'beta'
          ? '#fb7185'
          : skinColors.ring;
    ctx.strokeStyle = ringColor;
    ctx.lineWidth = showMultiBadge ? 2.2 : hasCustomSkin ? 2 : 1.5;
    ctx.globalAlpha = showMultiBadge ? 0.78 : hasCustomSkin ? 0.62 : 0.42;
    ctx.beginPath();
    ctx.ellipse(cx, player.y + player.height + 4, isMounted ? 23 : 18, 7, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = player.isDowned ? 0.65 : 1;
  }

  // Subtle lightweight pulsing arc around boots when overdrive/boost buff is active
  const hasOverdrive = Boolean(player.tempBuffs?.some((b) => b.id === 'overdrive'));
  if (hasOverdrive && !player.isDowned) {
    const pulse = 0.55 + 0.35 * Math.sin(timeMs * 0.018);
    ctx.strokeStyle = `rgba(52, 211, 153, ${pulse.toFixed(3)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(
      cx,
      player.y + player.height + 4,
      (isMounted ? 25 : 20) + Math.sin(timeMs * 0.012) * 1.6,
      8.5,
      0,
      0,
      Math.PI * 2
    );
    ctx.stroke();
  }

  // Skull curse pulsing floor halo (zero shadowBlur)
  const activeCurse = player.skullCurse;
  if (activeCurse && !player.isDowned) {
    const curseMeta = SKULL_CURSE_META[activeCurse.id];
    const pulse = 0.55 + 0.4 * Math.sin(timeMs * 0.026);
    const spin = timeMs * 0.006;
    ctx.strokeStyle = curseMeta.color;
    ctx.globalAlpha = pulse;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(
      cx,
      player.y + player.height + 4,
      (isMounted ? 26 : 21) + Math.sin(timeMs * 0.018) * 1.8,
      9,
      0,
      spin,
      spin + Math.PI * 1.55
    );
    ctx.stroke();
    ctx.globalAlpha = player.isDowned ? 0.65 : 1;
  }

  // Revive progress arc when downed in Co-op
  if (player.isDowned) {
    const progress = Math.max(0, Math.min(1, (player.reviveProgressMs ?? 0) / 1500));
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.arc(cx, cy + 4, 22, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.max(0.08, progress));
    ctx.stroke();
  }

  const effectiveCy = cy - jumpLiftPx;

  if (player.hasShield) {
    const pulse = 1 + Math.sin(timeMs * 0.008) * 0.06;
    ctx.strokeStyle = '#38bdf8';
    ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(cx, effectiveCy - (isMounted ? 6 : 4), (isMounted ? 32 : 27) * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  if (activeCurse && !player.isDowned) {
    const curseMeta = SKULL_CURSE_META[activeCurse.id];
    const tagY = effectiveCy - (isMounted ? 42 : 34) + Math.sin(timeMs * 0.015) * 1.5;
    ctx.save();
    ctx.font = 'bold 9px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const label = `☠ ${curseMeta.shortTag}`;
    const tw = Math.ceil(ctx.measureText(label).width) + 8;
    ctx.fillStyle = 'rgba(15, 10, 28, 0.88)';
    ctx.strokeStyle = curseMeta.color;
    ctx.lineWidth = 1.4;
    drawRoundedRect(ctx, cx - tw / 2, tagY - 7, tw, 14, 4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = curseMeta.color;
    ctx.fillText(label, cx, tagY + 0.5);
    ctx.restore();
  }

  // Battle Royale transport mount ride-stamina bar above rider
  if (activeMountedPet && activeMountedPet.brTransportOnly && activeMountedPet.maxStaminaMs) {
    const pct = Math.max(0, Math.min(1, (activeMountedPet.staminaMs ?? 0) / Math.max(1, activeMountedPet.maxStaminaMs)));
    const barW = 30;
    const barX = cx - barW / 2;
    const barY = effectiveCy - 34;
    ctx.save();
    ctx.fillStyle = 'rgba(11, 16, 32, 0.85)';
    ctx.fillRect(barX - 1, barY - 1, barW + 2, 5);
    ctx.fillStyle = pct > 0.5 ? '#34d399' : pct > 0.25 ? '#fbbf24' : '#f43f5e';
    ctx.fillRect(barX, barY, Math.round(barW * pct), 3);
    ctx.restore();
  }

  if (player.isDashing) {
    const dashPulse = 0.72 + 0.28 * Math.sin(timeMs * 0.04);
    ctx.save();
    ctx.strokeStyle = skinColors.glow;
    ctx.fillStyle = `${skinColors.glow}26`;
    ctx.lineWidth = 2.1;
    ctx.globalAlpha = 0.78 * dashPulse;
    ctx.beginPath();
    ctx.ellipse(cx, effectiveCy + 6, isMounted ? 26 : 21, isMounted ? 14 : 11, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  if (player.godMode) {
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(cx, effectiveCy - 2, 26, 0, Math.PI * 2);
    ctx.stroke();
  }

  const bumpPose =
    !player.isDead && !player.isDowned && player.wallBump
      ? computeWallBumpPose(player.wallBump)
      : null;

  ctx.save();
  const isWalkingNatural = player.isMoving && !isMounted && !player.isDead && !player.isDowned && !(player.knockdownTimerMs ?? 0);
  const walkBobY = isWalkingNatural
    ? Math.abs(Math.sin(player.walkCycle * 1.3)) * (player.isDashing ? 2.8 : 2.1)
    : 0;
  const idleBreath = !player.isMoving && !isMounted && !player.isDead && !player.isDowned && !(player.knockdownTimerMs ?? 0)
    ? Math.sin(timeMs * 0.0045 + cx * 0.03) * 0.014
    : 0;
  const strideLeanRad =
    player.isDashing && !isMounted
      ? player.dir === 'right'
        ? 0.15
        : player.dir === 'left'
          ? -0.15
          : 0
      : isWalkingNatural
        ? player.dir === 'right'
          ? 0.055 + Math.sin(player.walkCycle * 1.3) * 0.025
          : player.dir === 'left'
            ? -0.055 + Math.sin(player.walkCycle * 1.3) * 0.025
            : Math.sin(player.walkCycle * 1.3) * 0.035
        : 0;
  ctx.translate(cx, effectiveCy + 4 - walkBobY);
  if (strideLeanRad !== 0) {
    ctx.rotate(strideLeanRad);
  }
  ctx.scale(player.squashX + idleBreath, player.squashY - idleBreath);
  ctx.translate(-cx, -(effectiveCy + 4));

  if (bumpPose) {
    const bumpPivotY = effectiveCy + 13;
    ctx.translate(cx + bumpPose.offsetX, bumpPivotY + bumpPose.offsetY);
    if (bumpPose.rotRad !== 0) {
      ctx.rotate(bumpPose.rotRad);
    }
    ctx.scale(bumpPose.scaleX, bumpPose.scaleY);
    ctx.translate(-cx, -bumpPivotY);
  }

  const isHit = player.hitFlashMs > 0 && Math.floor(timeMs / 45) % 2 === 0;

  if (isMounted) {
    const layout = getMountedRiderLayout(player.dir, player.isMoving, player.walkCycle, petVariant);
    const riderX = cx + layout.riderOffsetX;
    const riderFeetY = effectiveCy + layout.riderFeetOffsetY;

    const mountedEmoteActive = Boolean(
      activeMountedPet?.emote && (activeMountedPet.emoteTimerMs ?? 0) > 0
    );
    const mountedHappy = Boolean(
      mountedEmoteActive &&
        (activeMountedPet?.emote === 'happy' || activeMountedPet?.emote === 'free')
    );

    drawMountedHeroAndBeast2D(ctx, {
      cx,
      effectiveCy,
      dir: player.dir,
      walkCycle: player.walkCycle,
      isMoving: player.isMoving,
      isJumping: Boolean(player.isJumping),
      isDashing: Boolean(player.isDashing),
      alpha: 1,
      isHit,
      charId,
      skinFilter,
      petVariant,
      petAccentColor: petDef.accentColor,
      pose: activePose,
      timeMs,
      mountTransition: player.mountTransition,
      riderBumpRotRad: bumpPose?.riderExtraRotRad ?? 0,
      dangerAlert: Boolean(activeMountedPet?.dangerAlert),
      isHappy: mountedHappy,
      isReleasing: releaseHoldPct > 0.02,
    });

    if (activePose.mode === 'kick' || activePose.mode === 'throwRelease' || activePose.mode === 'grab') {
      drawActionMotionFx2D(
        ctx,
        activePose.mode,
        riderX,
        riderFeetY - 12,
        activePose.actionDir,
        activePose.progress,
        skinColors.glow
      );
    }

    if (activeMountedPet && activeMountedPet.level >= 3) {
      drawPetLevelCrown(ctx, cx, effectiveCy + layout.riderFeetOffsetY - 44, petDef.accentColor, timeMs);
    }
    if (activeMountedPet?.dangerAlert) {
      drawPetDangerAlertBadge(ctx, cx + 16, effectiveCy - 28, timeMs);
    } else if (mountedEmoteActive && activeMountedPet?.emote && activeMountedPet.emote !== 'alert') {
      drawPetEmoteBubble2D(
        ctx,
        cx + 14,
        effectiveCy - 34,
        activeMountedPet.emote,
        timeMs,
        petDef.accentColor
      );
    }
    if (releaseHoldPct > 0.02) {
      drawReleaseHoldRing2D(ctx, cx, effectiveCy - 2, releaseHoldPct, petDef.accentColor);
    }
  } else {
    const dismountPose =
      player.mountTransition?.kind === 'dismount'
        ? computeMountTransitionPose(player.mountTransition)
        : null;
    const downedTilt = player.isDowned ? -0.42 : 0;
    const heroDrawX = cx + (dismountPose?.heroOffsetX ?? 0);
    const heroDrawFeetY =
      effectiveCy +
      18 +
      (player.isDowned ? 5 : 0) +
      (dismountPose ? dismountPose.heroOffsetY - dismountPose.heroLiftPx : 0);

    if (dismountPose?.showDustPuff) {
      const dp = Math.max(0, Math.min(1, (dismountPose.progress - 0.68) / 0.32));
      ctx.save();
      ctx.strokeStyle = '#e2e8f0';
      ctx.globalAlpha = (1 - dp) * 0.65;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(heroDrawX, effectiveCy + 18, 10 + dp * 14, 3 + dp * 4, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    const knockdownLeft = player.knockdownTimerMs ?? 0;
    if (player.isInfected) {
      const zSize = 52;
      if (knockdownLeft > 0) {
        const kdProg = Math.max(0, Math.min(1, 1 - knockdownLeft / Math.max(1, INFECTION_KNOCKDOWN_DURATION_MS)));
        const zDownSprite = getZombieInfectedDownSprite(kdProg);
        if (zDownSprite) {
          const breath = Math.sin(timeMs * 0.005);
          ctx.save();
          ctx.translate(heroDrawX, heroDrawFeetY + 2);
          ctx.scale(1 + breath * 0.025, 1 - breath * 0.03);
          ctx.imageSmoothingEnabled = false;
          ctx.drawImage(zDownSprite, -56 / 2, -56 + 4, 56, 56);
          ctx.restore();
        }
      } else {
        const zWalkSprite = getZombieInfectedWalkSprite(player.dir, player.walkCycle, player.isMoving);
        if (zWalkSprite) {
          const bobY = player.isMoving ? Math.abs(Math.sin(player.walkCycle * 1.15)) * 2.2 : Math.sin(timeMs * 0.004) * 0.9;
          ctx.save();
          ctx.translate(heroDrawX, heroDrawFeetY - bobY);
          ctx.imageSmoothingEnabled = false;
          ctx.drawImage(zWalkSprite, -zSize / 2, -zSize + 3, zSize, zSize);
          ctx.restore();
        } else {
          drawPlayerActionOrWalkSprite(ctx, heroDrawX, heroDrawFeetY, player.dir, player.walkCycle, player.isMoving, 1, isHit, charId, activePose, 1, 0);
        }
      }
    } else if (knockdownLeft > 0) {
      const kdProg = Math.max(0, Math.min(1, 1 - knockdownLeft / Math.max(1, INFECTION_KNOCKDOWN_DURATION_MS)));
      const kdFrame: CharacterDeathPoseFrame =
        kdProg < 0.18 ? 'shock' : kdProg < 0.62 ? 'koFlat' : 'slump';
      const kdSprite =
        getCharacterDeathPoseSprite(charId, kdFrame) ??
        getCharacterDeathPoseSprite(charId, 'slump');
      if (kdSprite) {
        const spec = CHARACTER_DEATH_SOURCE_MAP[charId];
        const breath = Math.sin(timeMs * 0.005);
        const dSize = 56;
        ctx.save();
        ctx.translate(heroDrawX, heroDrawFeetY + 2);
        ctx.scale(1 + breath * 0.03, 1 - breath * 0.035);
        ctx.imageSmoothingEnabled = !spec.pixelArt;
        if (!spec.pixelArt) ctx.imageSmoothingQuality = 'high';
        if (skinFilter !== 'none') ctx.filter = skinFilter;
        ctx.drawImage(kdSprite, -dSize / 2, -dSize + 4, dSize, dSize);
        ctx.restore();
      }
    } else {
    const downedSlumpSprite = player.isDowned ? getCharacterDeathPoseSprite(charId, 'slump') : null;
    if (downedSlumpSprite) {
      const breath = Math.sin(timeMs * 0.006);
      const spec = CHARACTER_DEATH_SOURCE_MAP[charId];
      const dSize = 54;
      ctx.save();
      ctx.translate(heroDrawX, heroDrawFeetY - 2);
      ctx.scale(1 + breath * 0.035, 1 - breath * 0.04);
      ctx.imageSmoothingEnabled = !spec.pixelArt;
      if (!spec.pixelArt) {
        ctx.imageSmoothingQuality = 'high';
      }
      if (skinFilter !== 'none') {
        ctx.filter = skinFilter;
      }
      ctx.drawImage(downedSlumpSprite, -dSize / 2, -dSize + 3, dSize, dSize);
      ctx.restore();
    } else {
      ctx.save();
      if (dismountPose && (dismountPose.heroScaleX !== 1 || dismountPose.heroScaleY !== 1)) {
        ctx.translate(heroDrawX, heroDrawFeetY);
        ctx.scale(dismountPose.heroScaleX, dismountPose.heroScaleY);
        ctx.translate(-heroDrawX, -heroDrawFeetY);
      }
      if (skinFilter !== 'none') {
        ctx.filter = skinFilter;
      }
      const dismountActionPose =
        dismountPose?.useVaultPose && activePose.mode === 'walk'
          ? { mode: 'grab' as const, progress: dismountPose.progress, actionDir: player.dir, useSeatedLowerHalf: false }
          : activePose;
      drawPlayerActionOrWalkSprite(
        ctx,
        heroDrawX,
        heroDrawFeetY,
        player.dir,
        player.walkCycle,
        player.isMoving,
        1,
        isHit,
        charId,
        dismountActionPose,
        1,
        downedTilt + (dismountPose?.heroRotRad ?? 0)
      );
      drawCharacterCrestOverlay(ctx, charId, heroDrawX, heroDrawFeetY - 42, player.dir, timeMs);
      ctx.restore();
    }
    }

    if (player.isDowned) {
      drawDefeatOverlay2D(
        ctx,
        heroDrawX,
        effectiveCy + 2,
        {
          offsetX: 0,
          offsetY: 0,
          rotRad: downedTilt,
          scaleX: 1,
          scaleY: 1,
          alpha: 0.9,
          flashWhite: false,
          showDizzyStars: true,
          showXEyes: false,
          showGhostRise: false,
          showDustRing: false,
          dustRingProgress: 0,
          collapseRatio: 0.6,
        },
        timeMs,
        '#34d399',
        0.9
      );
    }

    if (activePose.mode === 'kick' || activePose.mode === 'throwRelease' || activePose.mode === 'grab') {
      drawActionMotionFx2D(
        ctx,
        activePose.mode,
        heroDrawX,
        heroDrawFeetY - 14,
        activePose.actionDir,
        activePose.progress,
        skinColors.glow
      );
    }
  }
  ctx.restore();

  // Compact overhead tag for multi-bomber modes (no rounded pills)
  if (showMultiBadge) {
    const tag = player.controlSlot === 'local2' ? 'J2' : player.controlSlot === 'ai' ? 'BOT' : 'J1';
    const tagColor =
      player.team === 'alpha'
        ? '#7dd3fc'
        : player.team === 'beta'
          ? '#fda4af'
          : skinColors.glow;
    ctx.font = 'bold 10px monospace';
    ctx.textAlign = 'center';
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(2, 6, 23, 0.9)';
    const labelY = effectiveCy - (isMounted ? 48 : 34);
    ctx.strokeText(player.isDowned ? 'CAÍDO' : tag, cx, labelY);
    ctx.fillStyle = player.isDowned ? '#34d399' : tagColor;
    ctx.fillText(player.isDowned ? 'CAÍDO' : tag, cx, labelY);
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

function drawDeathEchoGlowingEyes(
  ctx: CanvasRenderingContext2D,
  cx: number,
  feetBaseY: number,
  dir: Direction,
  timeMs: number
): void {
  if (dir === 'up') return;
  const pulse = 0.7 + 0.3 * Math.sin(timeMs * 0.016);
  const eyeY = feetBaseY - 29;
  const offsets =
    dir === 'left'
      ? [-9, -3]
      : dir === 'right'
        ? [3, 9]
        : [-4.5, 4.5];

  ctx.save();
  for (const ox of offsets) {
    const ex = cx + ox;
    const glow = ctx.createRadialGradient(ex, eyeY, 0.5, ex, eyeY, 6.5);
    glow.addColorStop(0, `rgba(224, 242, 254, ${0.95 * pulse})`);
    glow.addColorStop(0.5, `rgba(34, 211, 238, ${0.65 * pulse})`);
    glow.addColorStop(1, 'rgba(34, 211, 238, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(ex, eyeY, 6.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#e0f2fe';
    ctx.fillRect(Math.round(ex - 1.2), Math.round(eyeY - 2), 2.4, 4);
  }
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
  const isGhost = enemy.type === 'DEATH_ECHO';

  // Use spectral Bomberman 4-frame death sprite sheet when Death Echo is defeated
  if (isGhost && enemy.dying) {
    const prog = Math.max(0, Math.min(1, 1 - enemy.koTimerMs / ENEMY_DEFEAT_DURATION_MS));
    const seq = computePlayerDeathSequence(prog, timeMs);
    if (
      drawCharacterDeathSequence2D(
        ctx,
        cx,
        enemy.y + enemy.height + 6,
        'classic',
        seq,
        timeMs,
        'none',
        '#22d3ee',
        true,
        1
      )
    ) {
      return;
    }
  }

  // Render translucent cyan phantom trails behind Death Echo
  if (isGhost && !enemy.dying && enemy.ghostTrails && enemy.ghostTrails.length > 0) {
    const ghostAtlas = getBiomeTintedEnemyAtlas('DEATH_ECHO', theme);
    if (ghostAtlas) {
      const cellW = ghostAtlas.width / 4;
      const cellH = ghostAtlas.height / 4;
      for (const tr of enemy.ghostTrails) {
        const gAlpha = Math.max(0, (tr.ttlMs / 260) * 0.36);
        const gCx = tr.x + enemy.width / 2;
        const gFeetY = tr.y + enemy.height + 6;
        const gRow = getPlayerSpriteRow(tr.dir);
        ctx.save();
        ctx.imageSmoothingEnabled = false;
        ctx.globalAlpha = gAlpha;
        ctx.drawImage(
          ghostAtlas,
          0,
          gRow * cellH,
          cellW,
          cellH,
          Math.round(gCx - 24),
          Math.round(gFeetY - 48),
          48,
          48
        );
        ctx.restore();
      }
    }
  }

  ctx.save();
  const enemyDefeatPose = enemy.dying
    ? computeDefeatPose('enemy', Math.max(0, Math.min(1, 1 - enemy.koTimerMs / ENEMY_DEFEAT_DURATION_MS)), {
        enemyType: enemy.type,
        timeMs,
      })
    : null;
  if (enemyDefeatPose) {
    ctx.globalAlpha = enemyDefeatPose.alpha;
    ctx.translate(cx + enemyDefeatPose.offsetX, cy + enemyDefeatPose.offsetY);
    ctx.rotate(enemyDefeatPose.rotRad);
    ctx.scale(enemyDefeatPose.scaleX, enemyDefeatPose.scaleY);
    ctx.translate(-cx, -cy);
  }

  const isFlyer = enemy.type === 'VOLADOR';
  const isWalking = !enemy.dying && enemy.stunTimerMs <= 0 && !enemy.isJumping;
  const frame = isWalking || isFlyer
    ? ((Math.floor(enemy.walkCycle) % 4) + 4) % 4
    : 0;
  const stepBob = !isFlyer && !enemy.dying && isWalking && frame % 2 === 1 ? 2.5 : 0;
  const hoverBob = isFlyer && !enemy.dying ? Math.sin(timeMs * 0.009 + cx * 0.05) * 4.5 : 0;
  const spectralFloat = isGhost && !enemy.dying ? 2 + Math.sin(timeMs * 0.008) * 2.2 : 0;
  const jumpLiftPx =
    enemy.isJumping && enemy.jumpProgress !== undefined
      ? Math.sin(enemy.jumpProgress * Math.PI) * 34
      : 0;
  const totalLift = jumpLiftPx + (isFlyer ? 8 + hoverBob : stepBob + spectralFloat);
  const shadowScale = Math.max(0.45, 1 - totalLift / 68);

  // Ground shadow (or spectral cyan aura ring under Death Echo)
  if (isGhost && !enemy.dying) {
    const auraPulse = 0.5 + 0.5 * Math.sin(timeMs * 0.014);
    ctx.fillStyle = `rgba(34, 211, 238, ${0.18 + auraPulse * 0.14})`;
    ctx.beginPath();
    ctx.ellipse(cx, enemy.y + enemy.height + 4, 21 + auraPulse * 2, 7.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = isFlyer ? 'rgba(0, 0, 0, 0.30)' : isGhost ? 'rgba(8, 47, 73, 0.42)' : 'rgba(0, 0, 0, 0.42)';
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
  const walkLean =
    !isFlyer && !enemy.dying && isWalking
      ? Math.sin(enemy.walkCycle * Math.PI * 0.5) * 0.045
      : 0;

  if (enemy.type === 'ARANA') {
    ctx.save();
    if (walkLean !== 0) {
      ctx.translate(cx, feetBaseY);
      ctx.rotate(walkLean);
      ctx.translate(-cx, -feetBaseY);
    }
    drawAuthenticSpiderSprite(ctx, cx, feetBaseY, enemy.dir, frame, 1, isHit);
    ctx.restore();
  } else {
    const atlas = getBiomeTintedEnemyAtlas(enemy.type, theme);
    if (atlas) {
      const row = isGhost ? getPlayerSpriteRow(enemy.dir) : getSpiderSpriteRow(enemy.dir);
      const cellW = atlas.width / 4;
      const cellH = atlas.height / 4;
      const destW = enemy.type === 'ESCARABAJO' ? 50 : enemy.type === 'VOLADOR' ? 48 : 48;
      const destH = enemy.type === 'ESCARABAJO' ? 50 : enemy.type === 'VOLADOR' ? 48 : 48;

      ctx.save();
      if (walkLean !== 0 && !isGhost) {
        ctx.translate(cx, feetBaseY);
        ctx.rotate(walkLean);
        ctx.translate(-cx, -feetBaseY);
      }
      if (isGhost) {
        ctx.globalAlpha *= 0.88 + Math.sin(timeMs * 0.01) * 0.06;
      }
      ctx.imageSmoothingEnabled = !isGhost;
      if (!isGhost) {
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
      if (isGhost && !enemy.dying && !isHit) {
        drawDeathEchoGlowingEyes(ctx, cx, feetBaseY, enemy.dir, timeMs);
      }
      ctx.restore();
    } else if (isGhost) {
      drawAuthenticPlayerSprite(ctx, cx, feetBaseY, enemy.dir, enemy.walkCycle, true, 0.65, isHit);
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

  if (!enemy.isMiniBoss && enemy.maxHp > 1 && !enemy.dying) {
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

  if (enemyDefeatPose) {
    const defeatColor =
      enemy.type === 'DEATH_ECHO'
        ? '#22d3ee'
        : enemy.type === 'VOLADOR'
          ? '#a78bfa'
          : enemy.type === 'ESCARABAJO'
            ? '#fb923c'
            : '#fb7185';
    drawDefeatOverlay2D(
      ctx,
      cx + enemyDefeatPose.offsetX,
      cy + enemyDefeatPose.offsetY,
      { ...enemyDefeatPose, showXEyes: false },
      timeMs,
      defeatColor,
      0.92
    );
  }
}

function selectBossSpiderFrame(boss: BossEntity, timeMs: number): number {
  if (boss.defeated) {
    return Math.floor(timeMs / 90) % 2 === 0 ? 5 : 2;
  }
  if (boss.aiState === 'windup') {
    return 5;
  }
  if (boss.aiState === 'lunge') {
    return Math.floor(timeMs / 85) % 2 === 0 ? 2 : 3;
  }
  if (boss.aiState === 'chase') {
    const chaseSeq = [1, 6, 4, 2, 3, 6];
    const idx = ((Math.floor(boss.walkCycle * 1.45) % chaseSeq.length) + chaseSeq.length) % chaseSeq.length;
    return chaseSeq[idx];
  }
  if (boss.aiState === 'stalk') {
    if (boss.isMoving) {
      const stalkSeq = [0, 1, 4, 6];
      const idx = ((Math.floor(boss.walkCycle * 1.1) % stalkSeq.length) + stalkSeq.length) % stalkSeq.length;
      return stalkSeq[idx];
    }
    // Tense idle stare with occasional abrupt leg twitch
    return Math.floor(timeMs / 240) % 7 === 0 ? 1 : 0;
  }
  // Recover state
  return Math.floor(timeMs / 280) % 2 === 0 ? 4 : 7;
}

const BOSS_AURA_COLORS: Record<BossTypeId, [number, number, number]> = {
  BOSS_ARANA: [244, 63, 94],
  BOSS_HIELO: [56, 189, 248],
  BOSS_VOLCAN: [249, 115, 22],
  BOSS_MUSGO: [74, 222, 128],
  BOSS_CORAL: [45, 212, 191],
  BOSS_OBSIDIANA: [192, 132, 252],
  BOSS_ARENA: [250, 204, 21],
};

export function drawBoss2D(ctx: CanvasRenderingContext2D, boss: BossEntity, timeMs: number): void {
  if (boss.defeated && boss.koTimerMs <= 0) return;

  ctx.save();
  const cx = boss.x + boss.width / 2;
  const cy = boss.y + boss.height / 2;
  const feetBaseY = cy + 42;
  const bossDefeatPose = boss.defeated
    ? computeDefeatPose('boss', Math.max(0, Math.min(1, 1 - boss.koTimerMs / BOSS_DEFEAT_DURATION_MS)), { timeMs })
    : null;
  if (bossDefeatPose) {
    ctx.globalAlpha = bossDefeatPose.alpha;
  }

  const isHunting = boss.aiState === 'chase' || boss.aiState === 'lunge' || boss.aiState === 'windup';
  const phaseVisual = getBossPhaseVisualProfile(boss.bossType, boss.phase, isHunting);
  const [ar, ag, ab] = phaseVisual.auraRgb;
  const phasePulse = computeBossPhasePulse(timeMs, phaseVisual);
  const stepLift = boss.isMoving
    ? Math.abs(Math.sin(boss.stridePhase * Math.PI * 2)) * (boss.aiState === 'chase' ? 6.5 : 4.0)
    : 0;
  const idleBreath =
    !boss.isMoving && !boss.defeated
      ? Math.sin(timeMs * (phaseVisual.pulseFreq * 0.5)) * phaseVisual.breathAmp
      : 0;

  // Frost pulse telegraph ring for Titán de Escarcha
  if (!boss.defeated && (boss.pendingFrostMs ?? 0) > 0) {
    const maxFrost = (boss.pendingFrostMs ?? 0) > 640 ? 2200 : 640;
    const prog = 1 - Math.max(0, Math.min(1, (boss.pendingFrostMs ?? 0) / maxFrost));
    const radius = Math.max(4, 36 + prog * 170);
    ctx.strokeStyle = `rgba(125, 211, 252, ${Math.max(0.15, 1 - prog)})`;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, feetBaseY - 20, radius, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Telegraph ground reticle & converging shock ring when boss rears up in windup
  if (!boss.defeated && boss.aiState === 'windup') {
    const maxWindup = Math.max(1, BOSS_CONFIG.windupDurationMs[boss.phase] ?? 650);
    const windupProg = 1 - Math.max(0, Math.min(1, boss.aiStateTimerMs / maxWindup));
    const convergeRadius = 64 - windupProg * 28;
    ctx.strokeStyle = `rgba(${ar}, ${ag}, ${ab}, ${(0.34 + windupProg * 0.52).toFixed(3)})`;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(cx, feetBaseY - 4, convergeRadius, convergeRadius * 0.36, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Inner cross-fang ticks
    for (let t = 0; t < 4; t++) {
      const ang = (Math.PI / 4) + (t * Math.PI) / 2 + windupProg * 0.5;
      const rx = cx + Math.cos(ang) * (convergeRadius + 6);
      const ry = feetBaseY - 4 + Math.sin(ang) * (convergeRadius * 0.36 + 3);
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(cx + Math.cos(ang) * (convergeRadius - 7), feetBaseY - 4 + Math.sin(ang) * (convergeRadius * 0.36 - 3));
      ctx.stroke();
    }
  }

  // High-speed directional dash streaks behind boss during lunge / chase
  if (!boss.defeated && (boss.aiState === 'lunge' || boss.aiState === 'chase') && boss.isMoving) {
    const moveVec =
      boss.aiState === 'lunge'
        ? { x: boss.lungeDirX, y: boss.lungeDirY }
        : boss.dir === 'right'
          ? { x: 1, y: 0 }
          : boss.dir === 'left'
            ? { x: -1, y: 0 }
            : boss.dir === 'up'
              ? { x: 0, y: -1 }
              : { x: 0, y: 1 };
    const streakLen = boss.aiState === 'lunge' ? 42 : 22;
    const streakAlpha = boss.aiState === 'lunge' ? 0.52 : 0.24;
    ctx.strokeStyle = `rgba(${ar}, ${ag}, ${ab}, ${streakAlpha})`;
    ctx.lineWidth = boss.aiState === 'lunge' ? 3.2 : 2.0;
    for (let s = -1; s <= 1; s++) {
      const perpX = -moveVec.y * s * 14;
      const perpY = moveVec.x * s * 10;
      const sx = cx + perpX - moveVec.x * 16;
      const sy = cy + 6 + perpY - moveVec.y * 16;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx - moveVec.x * streakLen, sy - moveVec.y * streakLen);
      ctx.stroke();
    }
  }

  // Subtle biome phase aura shadow ring (intensifies in rhythm & tint across Phases 1 -> 2 -> 3)
  if (!boss.defeated && phaseVisual.ringAlphaBase > 0) {
    const ringAlpha =
      boss.aiState === 'lunge'
        ? phaseVisual.ringAlphaBase + 0.14 + phasePulse * 0.16
        : boss.aiState === 'windup'
          ? phaseVisual.ringAlphaBase + 0.08 + phasePulse * 0.2
          : phaseVisual.ringAlphaBase + phasePulse * 0.12;
    ctx.fillStyle = `rgba(${ar}, ${ag}, ${ab}, ${Math.min(0.58, ringAlpha)})`;
    ctx.beginPath();
    ctx.ellipse(
      cx,
      feetBaseY - 4,
      46 + phasePulse * (4 + boss.phase * 1.5),
      16 + phasePulse * 2.5,
      0,
      0,
      Math.PI * 2
    );
    ctx.fill();

    // Subtle outer resonance ring exclusively in enraged Phase 3 or during lunge
    if (phaseVisual.showOuterRing || boss.aiState === 'lunge') {
      ctx.strokeStyle = `rgba(${ar}, ${ag}, ${ab}, ${(0.22 + phasePulse * 0.26).toFixed(3)})`;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(
        cx,
        feetBaseY - 4,
        54 + phasePulse * 9,
        19 + phasePulse * 3.5,
        0,
        0,
        Math.PI * 2
      );
      ctx.stroke();
    }
  }

  const isPhasingWall = Boolean(boss.isPhasingWall && !boss.defeated);
  if (isPhasingWall) {
    ctx.globalAlpha = 0.72 + 0.1 * Math.sin(timeMs * 0.014);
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

  if (isPhasingWall) {
    ctx.strokeStyle = `rgba(${ar}, ${ag}, ${ab}, ${(0.46 + 0.22 * Math.sin(timeMs * 0.016)).toFixed(3)})`;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 4, 34 + Math.sin(timeMs * 0.016) * 4, 24, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  const frameIdx = selectBossSpiderFrame(boss, timeMs);
  const col = frameIdx % 4;
  const row = Math.floor(frameIdx / 4);

  const isHit = (boss.hitFlashMs > 0 && Math.floor(timeMs / 45) % 2 === 0) || Boolean(bossDefeatPose?.flashWhite);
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
  const totalAngle = moveTilt + boss.twitchAngle + (bossDefeatPose?.rotRad ?? 0);

  const bossAtlas =
    boss.bossType === 'BOSS_ARANA'
      ? userBossSpiderSpriteCanvas
      : biomeBossCanvases[boss.bossType] ?? userBossSpiderSpriteCanvas;

  const destW = boss.bossType === 'BOSS_ARANA' ? 104 : 108;
  const destH = boss.bossType === 'BOSS_ARANA' ? 104 : 108;

  ctx.save();
  ctx.translate(
    cx + hitJitterX + windupTremorX + (bossDefeatPose?.offsetX ?? 0),
    feetBaseY - stepLift + (bossDefeatPose?.offsetY ?? 0)
  );
  ctx.rotate(totalAngle);
  ctx.scale(
    boss.squashX * (1 + idleBreath) * (bossDefeatPose?.scaleX ?? 1),
    boss.squashY * (1 - idleBreath) * (bossDefeatPose?.scaleY ?? 1)
  );

  if (bossAtlas) {
    const cellW = bossAtlas.width / 4;
    const cellH = bossAtlas.height / 2;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    if (isHit) {
      ctx.filter = 'brightness(2.2) contrast(1.15)';
    } else if (phaseVisual.spriteFilter) {
      ctx.filter = phaseVisual.spriteFilter;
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
    const eyeGlowAlpha = isHunting
      ? 0.28 + boss.phase * 0.04 + 0.18 * phasePulse
      : 0.14 + (boss.phase - 1) * 0.08 * phasePulse;
    const eyeY = frameIdx === 5 ? -56 : -50;
    const eyeGrad = ctx.createRadialGradient(0, eyeY, 2, 0, eyeY, 20 + boss.phase * 2);
    eyeGrad.addColorStop(0, `rgba(${ar}, ${ag}, ${ab}, ${eyeGlowAlpha})`);
    eyeGrad.addColorStop(1, `rgba(${ar}, ${ag}, ${ab}, 0)`);
    ctx.fillStyle = eyeGrad;
    ctx.beginPath();
    ctx.arc(0, eyeY, 20 + boss.phase * 2, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();

  if (bossDefeatPose) {
    const collapseDrop = bossDefeatPose.collapseRatio * 18;
    drawDefeatOverlay2D(
      ctx,
      cx + bossDefeatPose.offsetX,
      cy - 4 + collapseDrop + bossDefeatPose.offsetY * 0.45,
      { ...bossDefeatPose, showXEyes: bossDefeatPose.collapseRatio < 0.55 },
      timeMs,
      `rgb(${ar}, ${ag}, ${ab})`,
      1.45
    );
  }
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

export function drawTrampoline2D(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  phase: TrampolinePhase,
  animTimeMs: number
): void {
  drawModernTrampoline2D(ctx, px, py, phase, animTimeMs);
}

export function drawConveyorBelt2D(
  ctx: CanvasRenderingContext2D,
  belt: ConveyorBelt,
  animTimeMs: number,
  castleTheme = false
): void {
  if (castleTheme) {
    drawCastleArrowTile2D(ctx, belt, animTimeMs);
    return;
  }
  const px = belt.gx * TILE_SIZE;
  const py = belt.gy * TILE_SIZE;
  const cx = px + TILE_SIZE / 2;
  const cy = py + TILE_SIZE / 2;
  const angle =
    belt.dir === 'right'
      ? 0
      : belt.dir === 'down'
        ? Math.PI / 2
        : belt.dir === 'left'
          ? Math.PI
          : -Math.PI / 2;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.imageSmoothingEnabled = false;

  if (conveyorBeltSprite) {
    ctx.drawImage(conveyorBeltSprite, -TILE_SIZE / 2, -TILE_SIZE / 2, TILE_SIZE, TILE_SIZE);
  } else {
    // Fallback industrial track base
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-22, -16, 44, 32);
    ctx.fillStyle = '#334155';
    ctx.fillRect(-20, -12, 40, 24);
  }

  // Animated tread slats & glowing directional chevrons moving at exact belt speed
  const scrollPx = ((animTimeMs * (belt.speedPxPerSec / 1000)) % 14 + 14) % 14;
  ctx.save();
  ctx.beginPath();
  ctx.rect(-20, -11, 40, 22);
  ctx.clip();

  // Rolling tread bars
  ctx.fillStyle = 'rgba(15, 23, 42, 0.32)';
  for (let x = scrollPx - 28; x <= 26; x += 14) {
    ctx.fillRect(x, -11, 2.5, 22);
  }

  // Glowing golden chevrons pointing strictly in belt flow direction
  ctx.globalCompositeOperation = 'lighter';
  const pulse = 0.72 + 0.28 * Math.sin(animTimeMs * 0.009 + belt.gx * 0.7 + belt.gy * 0.5);
  ctx.strokeStyle = `rgba(253, 224, 71, ${(0.52 * pulse).toFixed(3)})`;
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (let x = scrollPx - 24; x <= 28; x += 14) {
    ctx.beginPath();
    ctx.moveTo(x - 4, -6.5);
    ctx.lineTo(x + 2.5, 0);
    ctx.lineTo(x - 4, 6.5);
    ctx.stroke();
  }

  // Subtle amber edge guide glow
  ctx.fillStyle = `rgba(251, 146, 60, ${(0.22 * pulse).toFixed(3)})`;
  ctx.fillRect(14, -10, 6, 20);
  ctx.restore();

  // Spinning side roller glints along top & bottom track rails
  const glintShift = ((animTimeMs * 0.06) % 12 + 12) % 12;
  ctx.fillStyle = 'rgba(226, 232, 240, 0.5)';
  for (let rx = -18 + glintShift; rx <= 18; rx += 12) {
    ctx.fillRect(rx - 1, -15, 2, 2);
    ctx.fillRect(rx - 1, 13, 2, 2);
  }

  ctx.restore();
}

export function drawPressureTrap2D(
  ctx: CanvasRenderingContext2D,
  trap: PressureTrap,
  animTimeMs: number,
  terrainContext?: TrapTerrainContext
): void {
  const px =
    trap.kind === 'spell_mage' && typeof trap.x === 'number'
      ? trap.x - TILE_SIZE * 0.5
      : trap.gx * TILE_SIZE;
  const py =
    trap.kind === 'spell_mage' && typeof trap.y === 'number'
      ? trap.y - TILE_SIZE * 0.5
      : trap.gy * TILE_SIZE;
  const trapMeta = getTrapMetaSafe(trap.kind);
  const cooldownMs = trapMeta?.cooldownMs ?? 0;

  if (
    trap.destroyed ||
    (trap.kind !== 'boost' && trap.kind !== 'spikes' && trap.kind !== 'frost')
  ) {
    const resolvedMageSpell =
      trap.kind === 'spell_mage' ? resolveMageSpellKind(trap.mageSpellKind) : undefined;
    const spellColor =
      resolvedMageSpell ? getTrapMetaSafe(resolvedMageSpell)?.color : undefined;
    const skipRemains =
      trap.kind === 'spell_mage' && Boolean(trap.destroyed && (trap.mageDeathTimerMs ?? 0) > 0);
    drawRealTrapSprite2D(ctx, trap.kind, px, py, TILE_SIZE, {
      phase: trap.phase,
      animTimeMs,
      dir: trap.dir,
      destroyed: trap.destroyed,
      activeState: trap.activeState,
      terrainContext,
      timerMs: trap.timerMs,
      cooldownMs,
      spellColor,
      spellKind: resolvedMageSpell,
      skipRemains,
    });
    return;
  }

  const terrainPalette = getTrapTerrainPalette(terrainContext);
  const cx = px + TILE_SIZE / 2;
  const cy = py + TILE_SIZE / 2;

  if (trap.kind === 'boost') {
    const pad = 6;
    const plateSize = TILE_SIZE - pad * 2;
    ctx.save();
    if (trap.phase === 'cooldown') {
      ctx.globalAlpha *= 0.94;
    } else if (trap.phase === 'armed') {
      ctx.globalAlpha *= 0.92;
    }

    // Terrain-matched recessed bevel under proportional 36px plate
    ctx.fillStyle = terrainPalette.shadow;
    ctx.fillRect(px + pad - 1, py + pad - 1, plateSize + 2, plateSize + 2);
    ctx.fillStyle = trap.phase === 'cooldown' ? '#121926' : '#182234';
    ctx.fillRect(px + pad, py + pad, plateSize, plateSize);
    ctx.strokeStyle =
      trap.phase === 'triggered'
        ? '#fde047'
        : trap.phase === 'warning'
          ? '#a7f3d0'
          : trap.phase === 'cooldown'
            ? '#64748b'
            : terrainPalette.rim;
    ctx.lineWidth = trap.phase === 'triggered' || trap.phase === 'warning' ? 2.2 : 1.6;
    ctx.strokeRect(px + pad, py + pad, plateSize, plateSize);

    const phaseRate = trap.phase === 'warning' ? 0.024 : trap.phase === 'triggered' ? 0.04 : 0.006;
    const shift = trap.phase === 'cooldown' ? 0 : Math.sin(animTimeMs * phaseRate) * 1.4;
    const arrowColor =
      trap.phase === 'triggered'
        ? '#fde047'
        : trap.phase === 'warning'
          ? '#a7f3d0'
          : trap.phase === 'cooldown'
            ? '#64748b'
            : '#34d399';
    ctx.strokeStyle = arrowColor;
    ctx.lineWidth = 2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let i = 0; i < 4; i++) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate((i * Math.PI) / 2);
      const yTip = -12.2 - shift;
      ctx.beginPath();
      ctx.moveTo(-4, yTip + 3.8);
      ctx.lineTo(0, yTip);
      ctx.lineTo(4, yTip + 3.8);
      ctx.stroke();
      ctx.restore();
    }

    ctx.strokeStyle = arrowColor;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(cx, cy, trap.phase === 'triggered' ? 6 : 4.8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = arrowColor;
    ctx.beginPath();
    ctx.arc(cx, cy, trap.phase === 'triggered' ? 3.4 : 2.2, 0, Math.PI * 2);
    ctx.fill();

    if (trap.phase === 'warning') {
      const pulse = 0.55 + 0.45 * Math.sin(animTimeMs * 0.028);
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = `rgba(110, 231, 183, ${(0.18 + 0.16 * pulse).toFixed(3)})`;
      ctx.fillRect(px + pad, py + pad, plateSize, plateSize);
    } else if (trap.phase === 'cooldown') {
      drawTrapCooldownBadge2D(ctx, cx, cy, TILE_SIZE, trap.timerMs, cooldownMs || 2200, animTimeMs, '#34d399');
    }
    ctx.restore();
    return;
  }

  const isFrost = trap.kind === 'frost';
  const sprites = isFrost ? frostTrapSprites : spikeTrapSprites;
  const phaseKey =
    trap.phase === 'warning'
      ? 'warning'
      : trap.phase === 'triggered'
        ? 'triggered'
        : trap.phase === 'cooldown'
          ? 'cooldown'
          : 'idle';
  const sprite = sprites[phaseKey] ?? sprites.idle;
  if (!sprite) return;

  const pad = 5;
  const drawSize = TILE_SIZE - pad * 2;
  ctx.save();
  ctx.imageSmoothingEnabled = false;

  // Terrain-matched recessed bevel so trap plates sit flush inside any floor
  ctx.fillStyle = terrainPalette.shadow;
  ctx.fillRect(px + pad - 1, py + pad - 1, drawSize + 2, drawSize + 2);

  if (trap.phase === 'cooldown') {
    ctx.globalAlpha = 0.94;
    if ('filter' in ctx) {
      ctx.filter = 'grayscale(0.7) brightness(0.72)';
    }
  } else if (trap.phase === 'armed') {
    ctx.globalAlpha = 0.92;
  }
  ctx.drawImage(sprite, px + pad, py + pad, drawSize, drawSize);
  if (trap.phase === 'cooldown' && 'filter' in ctx) {
    ctx.filter = 'none';
  }

  if (trap.phase === 'armed') {
    ctx.strokeStyle = terrainPalette.rim;
    ctx.lineWidth = 1.4;
    ctx.strokeRect(px + pad, py + pad, drawSize, drawSize);
    ctx.fillStyle = terrainPalette.wash;
    ctx.fillRect(px + pad, py + pad, drawSize, drawSize);
  } else if (trap.phase === 'cooldown') {
    ctx.strokeStyle = 'rgba(100, 116, 139, 0.72)';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(px + pad, py + pad, drawSize, drawSize);
    drawTrapCooldownBadge2D(
      ctx,
      cx,
      cy,
      TILE_SIZE,
      trap.timerMs,
      cooldownMs || 2400,
      animTimeMs,
      isFrost ? '#38bdf8' : '#fb7185'
    );
  } else if (trap.phase === 'warning') {
    const pulse = 0.55 + 0.45 * Math.sin(animTimeMs * 0.028);
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = isFrost
      ? `rgba(125, 211, 252, ${(0.22 + 0.22 * pulse).toFixed(3)})`
      : `rgba(253, 224, 71, ${(0.22 + 0.22 * pulse).toFixed(3)})`;
    ctx.fillRect(px + pad, py + pad, drawSize, drawSize);
    ctx.globalCompositeOperation = 'source-over';
    ctx.strokeStyle = isFrost
      ? `rgba(186, 230, 253, ${(0.8 + 0.2 * pulse).toFixed(3)})`
      : `rgba(254, 240, 138, ${(0.8 + 0.2 * pulse).toFixed(3)})`;
    ctx.lineWidth = 2.2;
    ctx.strokeRect(px + pad - 1, py + pad - 1, drawSize + 2, drawSize + 2);
  }
  ctx.restore();
}

export function drawBossTelegraphZone2D(
  ctx: CanvasRenderingContext2D,
  zone: import('../game/bossTelegraphs').BossTelegraphZone,
  animTimeMs: number
): void {
  const progress = Math.max(0, Math.min(1, zone.elapsedMs / Math.max(1, zone.durationMs)));
  const urgent = progress > 0.7;
  const flash = urgent ? 0.55 + 0.45 * Math.sin(animTimeMs * 0.045) : 0.75 + 0.25 * Math.sin(animTimeMs * 0.018);
  const fillAlpha = 0.14 + progress * 0.26 * flash;
  const strokeAlpha = 0.45 + progress * 0.5;
  const pad = 3;
  const size = TILE_SIZE - pad * 2;
  const innerHalf = Math.max(3, (1 - progress) * (TILE_SIZE * 0.4));

  ctx.save();
  ctx.fillStyle = zone.color;
  ctx.strokeStyle = zone.color;
  ctx.lineWidth = urgent ? 2.4 : 1.6;

  for (let i = 0; i < zone.cells.length; i++) {
    const cell = zone.cells[i];
    const px = cell.x * TILE_SIZE;
    const py = cell.y * TILE_SIZE;
    const cx = px + TILE_SIZE / 2;
    const cy = py + TILE_SIZE / 2;

    ctx.globalAlpha = fillAlpha;
    ctx.fillRect(px + pad, py + pad, size, size);

    ctx.globalAlpha = strokeAlpha;
    ctx.strokeRect(px + pad, py + pad, size, size);

    // Shrinking center diamond timing cue shows exact detonation instant
    ctx.globalAlpha = 0.35 + progress * 0.6;
    ctx.beginPath();
    ctx.moveTo(cx, cy - innerHalf);
    ctx.lineTo(cx + innerHalf, cy);
    ctx.lineTo(cx, cy + innerHalf);
    ctx.lineTo(cx - innerHalf, cy);
    ctx.closePath();
    ctx.stroke();

    if (urgent) {
      ctx.globalAlpha = 0.75 * flash;
      ctx.fillRect(cx - 2.5, cy - 2.5, 5, 5);
    }
  }
  ctx.restore();
}

export function drawSkullPickup2D(
  ctx: CanvasRenderingContext2D,
  item: ItemPickup,
  timeMs: number
): void {
  const bob = Math.sin(timeMs * 0.0055 + item.bobPhase) * 2.5;
  const px = item.gx * TILE_SIZE;
  const py = item.gy * TILE_SIZE;
  const cx = px + TILE_SIZE / 2;
  const cy = py + TILE_SIZE / 2 + bob;
  const curseId = item.curseId ?? 'diarrhea';
  const accent = SKULL_CURSE_META[curseId].color;
  const blinkFrame = Math.floor(timeMs / 170) % 2 === 0;

  ctx.save();
  // Ground shadow matching classic powerup card
  ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
  ctx.beginPath();
  ctx.ellipse(cx, py + TILE_SIZE - 5, 16, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Rounded-square Bomberman card matching powerup card footprint (38x38)
  const card = 38;
  const x0 = cx - card / 2;
  const y0 = cy - card / 2;

  ctx.fillStyle = OUTLINE;
  drawRoundedRect(ctx, x0 - 2, y0 - 2, card + 4, card + 4, 9);
  ctx.fill();

  ctx.fillStyle = blinkFrame ? accent : '#a3e635';
  drawRoundedRect(ctx, x0, y0, card, card, 7);
  ctx.fill();

  ctx.fillStyle = OUTLINE;
  drawRoundedRect(ctx, x0 + 3.5, y0 + 3.5, card - 7, card - 7, 5);
  ctx.fill();

  // Dark cursed interior tinted per curse variant
  const interiorMap: Record<typeof curseId, string> = {
    diarrhea: '#2e1042',
    fast: '#3b0c2e',
    reverse: '#1a2e08',
    short_range: '#3b1908',
  };
  ctx.fillStyle = interiorMap[curseId] ?? '#221036';
  drawRoundedRect(ctx, x0 + 5, y0 + 5, card - 10, card - 10, 4);
  ctx.fill();

  // Corner hazard pips inside the card
  ctx.fillStyle = accent;
  ctx.fillRect(x0 + 7, y0 + 7, 2.5, 2.5);
  ctx.fillRect(x0 + card - 9.5, y0 + 7, 2.5, 2.5);
  ctx.fillRect(x0 + 7, y0 + card - 9.5, 2.5, 2.5);
  ctx.fillRect(x0 + card - 9.5, y0 + card - 9.5, 2.5, 2.5);

  // Crisp classic skull emblem centered in the square card
  const sy = cy - 1;
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(cx, sy - 1.5, 9.2, Math.PI * 0.8, Math.PI * 2.2, false);
  ctx.lineTo(cx + 6.4, sy + 7.5);
  ctx.lineTo(cx - 6.4, sy + 7.5);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.arc(cx, sy - 1.5, 7.6, Math.PI * 0.82, Math.PI * 2.18, false);
  ctx.lineTo(cx + 5, sy + 6.2);
  ctx.lineTo(cx - 5, sy + 6.2);
  ctx.closePath();
  ctx.fill();

  // Jaw teeth notches
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.moveTo(cx - 2, sy + 3.6);
  ctx.lineTo(cx - 2, sy + 6.4);
  ctx.moveTo(cx + 2, sy + 3.6);
  ctx.lineTo(cx + 2, sy + 6.4);
  ctx.stroke();

  // Expressive glowing eyes colored by curse
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.ellipse(cx - 3, sy - 1.3, 2.2, 2.5, -0.15, 0, Math.PI * 2);
  ctx.ellipse(cx + 3, sy - 1.3, 2.2, 2.5, 0.15, 0, Math.PI * 2);
  ctx.fill();

  // Nose
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.moveTo(cx, sy + 0.5);
  ctx.lineTo(cx - 1.4, sy + 2.8);
  ctx.lineTo(cx + 1.4, sy + 2.8);
  ctx.closePath();
  ctx.fill();

  // Distinct per-curse badge motif in top-right / bottom-right corner so each skull card is unique
  ctx.strokeStyle = accent;
  ctx.fillStyle = accent;
  ctx.lineWidth = 1.6;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (curseId === 'fast') {
    // Lightning bolt motif (turbo curse)
    ctx.beginPath();
    ctx.moveTo(x0 + card - 8, y0 + 6.5);
    ctx.lineTo(x0 + card - 12, y0 + 11.5);
    ctx.lineTo(x0 + card - 9, y0 + 11.5);
    ctx.lineTo(x0 + card - 12.5, y0 + 16);
    ctx.stroke();
  } else if (curseId === 'reverse') {
    // Twin flip arrows (reverse controls)
    ctx.beginPath();
    ctx.moveTo(x0 + 7.5, y0 + card - 8.5);
    ctx.lineTo(x0 + 14.5, y0 + card - 8.5);
    ctx.lineTo(x0 + 12, y0 + card - 11);
    ctx.moveTo(x0 + card - 7.5, y0 + 9);
    ctx.lineTo(x0 + card - 14.5, y0 + 9);
    ctx.lineTo(x0 + card - 12, y0 + 11.5);
    ctx.stroke();
  } else if (curseId === 'short_range') {
    // Crossed miniature range indicator (1-tile range)
    ctx.beginPath();
    ctx.moveTo(x0 + card - 13, y0 + 8);
    ctx.lineTo(x0 + card - 7.5, y0 + 13.5);
    ctx.moveTo(x0 + card - 7.5, y0 + 8);
    ctx.lineTo(x0 + card - 13, y0 + 13.5);
    ctx.stroke();
  } else {
    // Diarrhea curse: bubbling mini bomb dots
    ctx.beginPath();
    ctx.arc(x0 + card - 10, y0 + 10.5, 2.6, 0, Math.PI * 2);
    ctx.arc(x0 + 10, y0 + card - 10, 2.1, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

/**
 * Renders a friendly decoy_clone as an unmistakable stitched burlap ragdoll
 * ("muñeco de trapo") so the owner and allies immediately recognize and ignore it,
 * while enemies still see the disguised bomberman via drawPlayer2D.
 */
export function drawRagdollDecoy2D(
  ctx: CanvasRenderingContext2D,
  cx: number,
  feetBaseY: number,
  dir: Direction,
  walkCycle: number,
  isMoving: boolean,
  animTimeMs: number,
  teamColor = '#c084fc'
): void {
  const swing = isMoving ? Math.sin(walkCycle) : 0;
  const bob = isMoving ? Math.abs(Math.sin(walkCycle)) * 2.5 : Math.sin(animTimeMs * 0.005) * 0.8;
  const tilt = isMoving ? Math.sin(walkCycle) * 0.14 : Math.sin(animTimeMs * 0.003) * 0.04;
  const facingSide = dir === 'left' ? -1 : dir === 'right' ? 1 : 0;
  const facingBack = dir === 'up';

  ctx.save();
  // Soft ground shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
  ctx.beginPath();
  ctx.ellipse(cx, feetBaseY + 2, 13, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.translate(cx, feetBaseY - 12 - bob);
  ctx.rotate(tilt);

  // Floppy burlap legs
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.strokeStyle = '#9c7b52';
  ctx.beginPath();
  ctx.moveTo(-4, 5);
  ctx.lineTo(-5 + swing * 4, 13);
  ctx.moveTo(4, 5);
  ctx.lineTo(5 - swing * 4, 13);
  ctx.stroke();

  // Stitched burlap torso
  ctx.fillStyle = '#c8a97e';
  ctx.strokeStyle = '#5c4028';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.roundRect(-9, -6, 18, 15, 5);
  ctx.fill();
  ctx.stroke();

  // Cloth patch & cross-stitch on belly
  ctx.fillStyle = '#a88255';
  ctx.fillRect(-5, -1, 6, 6);
  ctx.strokeStyle = '#4a321e';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(-5, 0.5);
  ctx.lineTo(-3, 0.5);
  ctx.moveTo(0, 2);
  ctx.lineTo(2, 2);
  ctx.moveTo(-1, -4);
  ctx.lineTo(-1, 6);
  ctx.stroke();

  // Team-colored ribbon scarf so allies know whose ragdoll it is
  ctx.fillStyle = teamColor;
  ctx.fillRect(-9.5, -7, 19, 3.6);
  ctx.beginPath();
  ctx.moveTo(5, -4);
  ctx.lineTo(9.5, 2 + swing * 1.6);
  ctx.lineTo(6, 3 + swing * 1.6);
  ctx.closePath();
  ctx.fill();

  // Floppy stitched arms
  ctx.strokeStyle = '#b49266';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-9, -3);
  ctx.lineTo(-14 - swing * 1.5, 2 + swing * 3.5);
  ctx.moveTo(9, -3);
  ctx.lineTo(14 + swing * 1.5, 2 - swing * 3.5);
  ctx.stroke();

  // Round sackcloth head
  const hx = facingSide * 1.5;
  ctx.fillStyle = '#d6bc96';
  ctx.strokeStyle = '#5c4028';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(hx, -15, 10.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Tuft of straw/yarn sticking out of top knot
  ctx.strokeStyle = '#eab308';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(hx - 1, -25);
  ctx.lineTo(hx - 5, -29.5);
  ctx.moveTo(hx, -25.5);
  ctx.lineTo(hx + 1, -30.5);
  ctx.moveTo(hx + 1, -25);
  ctx.lineTo(hx + 5.5, -28.5);
  ctx.stroke();

  if (facingBack) {
    // Seam down back of sack head
    ctx.strokeStyle = '#5c4028';
    ctx.lineWidth = 1.3;
    ctx.setLineDash([2.5, 2]);
    ctx.beginPath();
    ctx.moveTo(hx, -24);
    ctx.lineTo(hx, -6);
    ctx.stroke();
    ctx.setLineDash([]);
  } else {
    // Crooked button eyes (X left, O right) + stitched smile
    const ex = hx + facingSide * 2.5;
    ctx.strokeStyle = '#3b2412';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(ex - 5.5, -18);
    ctx.lineTo(ex - 2, -14.5);
    ctx.moveTo(ex - 2, -18);
    ctx.lineTo(ex - 5.5, -14.5);
    ctx.stroke();

    ctx.fillStyle = '#1e1b18';
    ctx.beginPath();
    ctx.arc(ex + 4, -16.2, 2.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(ex + 3.2, -17.2, 1.2, 1.2);

    // Wobbly stitched mouth
    ctx.strokeStyle = '#4a321e';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.moveTo(ex - 4, -10.5);
    ctx.quadraticCurveTo(ex, -8.5, ex + 4.5, -11);
    ctx.moveTo(ex - 2, -11.5);
    ctx.lineTo(ex - 2, -8.8);
    ctx.moveTo(ex + 1.5, -11.2);
    ctx.lineTo(ex + 1.5, -8.6);
    ctx.stroke();
  }

  ctx.restore();

  // Crisp allied-only label overhead
  ctx.save();
  ctx.font = 'bold 10px monospace';
  ctx.textAlign = 'center';
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(2, 6, 23, 0.9)';
  const labelY = feetBaseY - 46 - bob;
  ctx.strokeText('CLON', cx, labelY);
  ctx.fillStyle = teamColor;
  ctx.fillText('CLON', cx, labelY);
  ctx.restore();
}



