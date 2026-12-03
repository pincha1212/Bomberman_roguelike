import { CLASSIC_ARENA_PALETTE, MOUNT_DEFS, POWERUP_META, BaseArenaPalette } from '../game/powerups';
import {
  BombEntity,
  BossEntity,
  Direction,
  EnemyEntity,
  ExplosionEntity,
  FloatingText,
  ItemPickup,
  MountId,
  PlayerState,
  PowerupId,
  TILE_SIZE,
  TileType,
} from '../game/types';

const publicAsset = (path: string): string => `${import.meta.env.BASE_URL}${path.replace(/^\\/+/, '')}`;

const OUTLINE = '#0b1020';
const TERRAIN_ATLAS: HTMLImageElement | null =
  typeof Image !== 'undefined' ? new Image() : null;
if (TERRAIN_ATLAS) {
  TERRAIN_ATLAS.src = publicAsset('assets/sprites/terrain-atlas-48.svg');
}

function drawTerrainAtlasTile(
  ctx: CanvasRenderingContext2D,
  index: number,
  px: number,
  py: number
): boolean {
  if (!TERRAIN_ATLAS || !TERRAIN_ATLAS.complete || TERRAIN_ATLAS.naturalWidth < 192) {
    return false;
  }
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(TERRAIN_ATLAS, index * 48, 0, 48, 48, Math.round(px), Math.round(py), 48, 48);
  ctx.restore();
  return true;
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
  pal: BaseArenaPalette = CLASSIC_ARENA_PALETTE
): void {

  if (drawTerrainAtlasTile(ctx, 0, px, py)) return;

  const seed = tileHash(gx, gy, 1);

  // Natural meadow base: no more strong checkerboard seams.
  ctx.fillStyle = (seed & 1) === 0 ? pal.floorA : pal.floorB;
  ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);

  // Deterministic grass and soil variation; generated once in the terrain cache.
  for (let i = 0; i < 3; i++) {
    const h = tileHash(gx, gy, i + 11);
    const patchX = px + 4 + (h % 39);
    const patchY = py + 4 + ((h >>> 8) % 39);
    ctx.fillStyle = (h & 1) === 0
      ? 'rgba(10, 48, 22, 0.16)'
      : 'rgba(177, 218, 123, 0.13)';
    ctx.fillRect(patchX, patchY, 2 + (h % 3), 1 + ((h >>> 5) % 3));
  }

  // Small, pixel-like grass tufts.
  if (seed % 3 !== 0) {
    const tx = px + 7 + ((seed >>> 4) % 30);
    const ty = py + 7 + ((seed >>> 10) % 30);
    ctx.fillStyle = 'rgba(17, 67, 31, 0.72)';
    ctx.fillRect(tx, ty + 3, 7, 2);
    ctx.fillRect(tx + 2, ty, 2, 5);
    ctx.fillRect(tx + 5, ty + 1, 2, 4);
    ctx.fillStyle = 'rgba(138, 190, 86, 0.72)';
    ctx.fillRect(tx + 2, ty + 1, 1, 3);
    ctx.fillRect(tx + 5, ty + 2, 1, 2);
  }

  // Rare pebble or flower details keep the ground from looking tiled.
  if (seed % 13 === 0) {
    const sx = px + 9 + ((seed >>> 6) % 24);
    const sy = py + 10 + ((seed >>> 12) % 23);
    ctx.fillStyle = 'rgba(18, 54, 29, 0.55)';
    ctx.fillRect(sx, sy, 4, 2);
    ctx.fillStyle = 'rgba(183, 190, 139, 0.7)';
    ctx.fillRect(sx + 1, sy - 1, 2, 2);
  } else if (seed % 31 === 0) {
    const fx = px + 12 + ((seed >>> 7) % 20);
    const fy = py + 12 + ((seed >>> 13) % 20);
    ctx.fillStyle = '#f4df9b';
    ctx.fillRect(fx, fy, 2, 2);
    ctx.fillStyle = '#f6f0ce';
    ctx.fillRect(fx - 1, fy + 1, 1, 1);
    ctx.fillRect(fx + 2, fy + 1, 1, 1);
  }

  ctx.fillStyle = 'rgba(7, 35, 16, 0.08)';
  ctx.fillRect(px, py + TILE_SIZE - 1, TILE_SIZE, 1);
  ctx.fillRect(px + TILE_SIZE - 1, py, 1, TILE_SIZE);
}

export function drawWallTile2D(
  ctx: CanvasRenderingContext2D,
  gx: number,
  gy: number,
  px: number,
  py: number,
  _pal: BaseArenaPalette = CLASSIC_ARENA_PALETTE
): void {

  const wallSeed = tileHash(gx, gy, 71);
  if (drawTerrainAtlasTile(ctx, wallSeed % 7 === 0 ? 2 : 1, px, py)) return;

  const seed = tileHash(gx, gy, 71);
  const cx = px + TILE_SIZE / 2;
  const cy = py + TILE_SIZE / 2;

  // Impassable cells become environmental objects: weathered boulders and stumps.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.30)';
  ctx.beginPath();
  ctx.ellipse(cx, py + TILE_SIZE - 5, 19, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  if (seed % 6 === 0) {
    const rx = 17 + (seed % 3);
    const ry = 14 + ((seed >>> 4) % 3);

    ctx.fillStyle = '#39291d';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 3, rx + 2, ry + 2, -0.04, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#74502f';
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, -0.04, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#bd9458';
    ctx.beginPath();
    ctx.ellipse(cx - 1, cy - 2, rx - 2, ry - 2, -0.04, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#805b36';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(cx - 1, cy - 2, rx - 6, ry - 5, -0.04, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(231, 194, 126, 0.82)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.ellipse(cx - 2, cy - 3, rx - 10, ry - 8, -0.04, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#3b2b20';
    ctx.beginPath();
    ctx.ellipse(cx + 1, cy - 1, 6.2, 4.8, 0.08, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(244, 215, 160, 0.75)';
    ctx.fillRect(cx - 10, cy - 10, 4, 2);
    ctx.fillRect(cx + 5, cy + 7, 3, 2);
    return;
  }

  const points = 10;
  ctx.beginPath();
  for (let i = 0; i < points; i++) {
    const angle = (Math.PI * 2 * i) / points - Math.PI / 2;
    const h = tileHash(gx, gy, i + 90);
    const radius = 16.5 * (0.78 + (h % 100) / 420);
    const x = cx + Math.cos(angle) * radius * 1.08;
    const y = cy + Math.sin(angle) * radius * 0.88;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();

  const rockGradient = ctx.createLinearGradient(px + 5, py + 3, px + 41, py + 44);
  rockGradient.addColorStop(0, '#b0b8a7');
  rockGradient.addColorStop(0.34, '#778b83');
  rockGradient.addColorStop(0.72, '#536b68');
  rockGradient.addColorStop(1, '#344b4a');
  ctx.fillStyle = rockGradient;
  ctx.fill();
  ctx.strokeStyle = '#263b3b';
  ctx.lineWidth = 3;
  ctx.stroke();

  ctx.fillStyle = 'rgba(207, 216, 190, 0.58)';
  ctx.beginPath();
  ctx.moveTo(cx - 12, cy - 11);
  ctx.lineTo(cx - 3, cy - 16);
  ctx.lineTo(cx + 5, cy - 11);
  ctx.lineTo(cx - 2, cy - 5);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = 'rgba(31, 54, 52, 0.42)';
  ctx.beginPath();
  ctx.moveTo(cx + 5, cy - 1);
  ctx.lineTo(cx + 15, cy - 7);
  ctx.lineTo(cx + 12, cy + 9);
  ctx.lineTo(cx + 2, cy + 12);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = 'rgba(224, 228, 204, 0.55)';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(cx - 11, cy - 9);
  ctx.lineTo(cx - 6, cy - 4);
  ctx.lineTo(cx - 8, cy + 1);
  ctx.stroke();

  ctx.fillStyle = 'rgba(20, 42, 39, 0.55)';
  ctx.fillRect(cx + 8, cy + 8, 4, 2);
  ctx.fillRect(cx - 14, cy + 5, 3, 2);
}

export function drawBlockTile2D(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  _pal: BaseArenaPalette = CLASSIC_ARENA_PALETTE
): void {

  if (drawTerrainAtlasTile(ctx, 3, px, py)) return;

  const s = TILE_SIZE;
  const cx = px + s / 2;
  const cy = py + s / 2;

  // Destructible wooden crate with visible boards, grain and metal nails.
  ctx.fillStyle = 'rgba(0, 0, 0, 0.32)';
  ctx.beginPath();
  ctx.ellipse(cx, py + s - 4, 19, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#352319';
  drawRoundedRect(ctx, px + 3, py + 3, s - 6, s - 7, 5);
  ctx.fill();

  ctx.fillStyle = '#87512b';
  drawRoundedRect(ctx, px + 5, py + 5, s - 10, s - 13, 4);
  ctx.fill();

  for (let i = 0; i < 3; i++) {
    const boardY = py + 7 + i * 10;
    ctx.fillStyle = i === 0 ? '#b8793e' : i === 1 ? '#a46835' : '#93582d';
    drawRoundedRect(ctx, px + 7, boardY, s - 14, 8, 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(47, 28, 17, 0.52)';
    ctx.fillRect(px + 9, boardY + 7, s - 18, 1);
  }

  ctx.fillStyle = '#d2a064';
  ctx.fillRect(px + 8, py + 8, 4, s - 17);
  ctx.fillRect(px + s - 12, py + 8, 4, s - 17);
  ctx.fillStyle = '#57351f';
  ctx.fillRect(cx - 1, py + 8, 2, s - 17);

  ctx.strokeStyle = 'rgba(61, 35, 20, 0.58)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(px + 14, py + 13);
  ctx.lineTo(px + 22, py + 15);
  ctx.moveTo(px + 15, py + 24);
  ctx.lineTo(px + 26, py + 22);
  ctx.moveTo(px + 18, py + 33);
  ctx.lineTo(px + 29, py + 31);
  ctx.stroke();

  ctx.fillStyle = '#e7c18a';
  for (const [nx, ny] of [
    [px + 9, py + 9],
    [px + s - 9, py + 9],
    [px + 9, py + s - 10],
    [px + s - 9, py + s - 10],
  ]) {
    ctx.fillRect(nx - 1, ny - 1, 3, 3);
    ctx.fillStyle = '#5b3a24';
    ctx.fillRect(nx, ny, 1, 1);
    ctx.fillStyle = '#e7c18a';
  }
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

  // Super Bomberman 4 spotted Beast Eggs for mounts!
  if (item.powerupId === 'MOUNT_DINO' || item.powerupId === 'MOUNT_LOUIE') {
    const isDino = item.powerupId === 'MOUNT_DINO';
    const spotColor = isDino ? '#22c55e' : '#ec4899';
    const spotShade = isDino ? '#15803d' : '#be185d';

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

function drawPickupGlyph2D(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  powerupId: PowerupId,
  color: string
): void {
  ctx.save();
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
    liftY = Math.sin(arc * Math.PI) * 36;
    scale = 1 + Math.sin(arc * Math.PI) * 0.2;
  }

  const fuseRatio = Math.max(0, Math.min(1, bomb.timerMs / Math.max(1, bomb.fuseTotalMs)));
  const urgencySpeed = fuseRatio < 0.35 ? 0.025 : 0.011;
  const pulse = 1 + Math.sin(timeMs * urgencySpeed) * (fuseRatio < 0.35 ? 0.11 : 0.05);
  const redFlash = fuseRatio < 0.25 && Math.floor(timeMs / 70) % 2 === 0;

  ctx.save();
  // Grounded elliptical shadow
  if (bomb.state !== 'CARRIED') {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
    const shScale = Math.max(0.45, 1 - liftY / 70);
    ctx.beginPath();
    ctx.ellipse(drawX, drawY + 17, 17 * shScale, 6 * shScale, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.translate(drawX, drawY - liftY);
  ctx.scale(scale * pulse, scale * (2 - pulse * 0.94));

  // Brass fuse collar
  ctx.fillStyle = OUTLINE;
  drawRoundedRect(ctx, -6.5, -22, 13, 8, 3);
  ctx.fill();
  ctx.fillStyle = '#94a3b8';
  drawRoundedRect(ctx, -4.5, -20.5, 9, 5, 2);
  ctx.fill();

  // Plump glossy spherical SB4 iron bomb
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

  // Crisp glossy specular shine
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.ellipse(-6.5, -7, 5, 3, -0.5, 0, Math.PI * 2);
  ctx.fill();

  // Braided curved fuse + animated starburst spark
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 4.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(2, -21);
  ctx.quadraticCurveTo(8, -28, 13, -24);
  ctx.stroke();

  ctx.strokeStyle = '#fde68a';
  ctx.lineWidth = 2.2;
  ctx.stroke();

  const sparkRadius = Math.floor(timeMs / 80) % 2 === 0 ? 5.5 : 4;
  ctx.fillStyle = '#ef4444';
  ctx.beginPath();
  ctx.arc(13.5, -24, sparkRadius + 1.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fef08a';
  ctx.beginPath();
  ctx.arc(13.5, -24, sparkRadius * 0.7, 0, Math.PI * 2);
  ctx.fill();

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
 * Renders the Super Bomberman 4 Beast Mounts (Dino Verde Triceratops & Bestia Rosa Louie)
 * smoothly beneath Bomberman with animated stride, tail wag, and jump posture.
 */
function drawMountBeast2D(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  dir: Direction,
  walkCycle: number,
  isMoving: boolean,
  isJumping: boolean,
  mountId: MountId
): void {
  const def = MOUNT_DEFS[mountId];
  const stride = isMoving ? Math.sin(walkCycle) * 4.5 : 0;
  const hopBob = isJumping ? -2 : isMoving ? Math.abs(Math.cos(walkCycle)) * 2.5 : 0;
  const by = cy + 6 - hopBob;
  const facing = dir === 'left' ? -1 : dir === 'right' ? 1 : 0;

  ctx.save();
  if (mountId === 'dino') {
    // --- DINO VERDE (SB4 Green Spiky Triceratops with Magenta Dorsal Plates & Cream Horns/Frill) ---
    // Tail pointing opposite facing direction
    const tailDir = facing !== 0 ? -facing : dir === 'up' ? 1 : -1;
    if (dir !== 'down') {
      ctx.fillStyle = OUTLINE;
      ctx.beginPath();
      ctx.moveTo(cx + tailDir * 10, by + 2);
      ctx.quadraticCurveTo(cx + tailDir * 25, by + 1, cx + tailDir * 24, by + 10);
      ctx.quadraticCurveTo(cx + tailDir * 14, by + 11, cx + tailDir * 8, by + 8);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = def.bodyColor;
      ctx.beginPath();
      ctx.moveTo(cx + tailDir * 10, by + 3.5);
      ctx.quadraticCurveTo(cx + tailDir * 22, by + 2.5, cx + tailDir * 21.5, by + 8.5);
      ctx.quadraticCurveTo(cx + tailDir * 14, by + 9.5, cx + tailDir * 9, by + 7);
      ctx.closePath();
      ctx.fill();
    }

    // Chunky clawed dino feet
    const footSpread = facing !== 0 ? 9 : 11;
    for (const [fx, fy] of [
      [cx - footSpread, by + 12 + stride * 0.55],
      [cx + footSpread, by + 12 - stride * 0.55],
    ]) {
      ctx.fillStyle = OUTLINE;
      ctx.beginPath();
      ctx.ellipse(fx, fy, 7.5, 5.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = def.shadeColor;
      ctx.beginPath();
      ctx.ellipse(fx, fy - 0.6, 5.6, 3.6, 0, 0, Math.PI * 2);
      ctx.fill();
      // Cream claws
      ctx.fillStyle = '#fef9c3';
      ctx.beginPath();
      ctx.arc(fx + (facing >= 0 ? 3.2 : -3.2), fy + 1.2, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Plump armored Triceratops torso
    ctx.fillStyle = OUTLINE;
    ctx.beginPath();
    ctx.ellipse(cx, by + 3, 21.5, 13.5, 0, 0, Math.PI * 2);
    ctx.fill();

    const bodyGrad = ctx.createRadialGradient(cx - 4, by - 2, 3, cx, by + 3, 20);
    bodyGrad.addColorStop(0, '#86efac');
    bodyGrad.addColorStop(0.55, def.bodyColor);
    bodyGrad.addColorStop(1, def.shadeColor);
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.ellipse(cx, by + 3, 19.5, 11.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Cream segmented belly plate
    ctx.fillStyle = def.bellyColor;
    ctx.beginPath();
    ctx.ellipse(cx + facing * 3, by + 8, 12, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Magenta dorsal spine crest plates along back
    for (const dx of [-8, -1, 6]) {
      ctx.fillStyle = OUTLINE;
      ctx.beginPath();
      ctx.moveTo(cx + dx - 3.5, by - 7);
      ctx.lineTo(cx + dx, by - 14.5);
      ctx.lineTo(cx + dx + 3.5, by - 7);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = def.accentColor;
      ctx.beginPath();
      ctx.moveTo(cx + dx - 2.2, by - 7.5);
      ctx.lineTo(cx + dx, by - 12.5);
      ctx.lineTo(cx + dx + 2.2, by - 7.5);
      ctx.closePath();
      ctx.fill();
    }

    // Triceratops head, frill & twin cream horns
    const headX = cx + facing * 13;
    const headY = dir === 'down' ? by + 4 : dir === 'up' ? by - 6 : by - 1;
    // Frill
    ctx.fillStyle = OUTLINE;
    ctx.beginPath();
    ctx.ellipse(headX - facing * 4, headY - 2, 11, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = def.accentColor;
    ctx.beginPath();
    ctx.ellipse(headX - facing * 4, headY - 2, 8.8, 7.8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Snout
    ctx.fillStyle = OUTLINE;
    ctx.beginPath();
    ctx.ellipse(headX + facing * 2, headY + 1, 10.5, 8.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = def.bodyColor;
    ctx.beginPath();
    ctx.ellipse(headX + facing * 2, headY + 1, 8.6, 6.8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Cream horns (brow + nose)
    if (dir !== 'up') {
      const hDir = facing === 0 ? 0 : facing;
      ctx.fillStyle = OUTLINE;
      ctx.beginPath();
      ctx.moveTo(headX + hDir * 5, headY - 3);
      ctx.lineTo(headX + hDir * 12, headY - 11);
      ctx.lineTo(headX + hDir * 9, headY - 1);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fef9c3';
      ctx.beginPath();
      ctx.moveTo(headX + hDir * 5.8, headY - 3.2);
      ctx.lineTo(headX + hDir * 10.8, headY - 9.2);
      ctx.lineTo(headX + hDir * 8.4, headY - 1.8);
      ctx.closePath();
      ctx.fill();

      // Expressive Dino eye
      const eyeX = headX + facing * 3;
      const eyeY = headY - 1.5;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(eyeX, eyeY, 2.8, 3.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = OUTLINE;
      ctx.beginPath();
      ctx.arc(eyeX + facing * 0.7, eyeY, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    // --- BESTIA ROSA / LOUIE (SB4 Pink Kangaroo Mount with Long Ears & Springy Hind Feet) ---
    // Big springy Kangaroo tail
    const tailSide = facing !== 0 ? -facing : -1;
    if (dir !== 'down') {
      ctx.fillStyle = OUTLINE;
      ctx.beginPath();
      ctx.moveTo(cx + tailSide * 9, by + 5);
      ctx.quadraticCurveTo(cx + tailSide * 26, by + 9, cx + tailSide * 24, by - 2);
      ctx.quadraticCurveTo(cx + tailSide * 17, by + 1, cx + tailSide * 8, by + 1);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = def.bodyColor;
      ctx.beginPath();
      ctx.moveTo(cx + tailSide * 9, by + 4.5);
      ctx.quadraticCurveTo(cx + tailSide * 23, by + 7, cx + tailSide * 21.5, by - 0.5);
      ctx.quadraticCurveTo(cx + tailSide * 16, by + 2, cx + tailSide * 9, by + 2);
      ctx.closePath();
      ctx.fill();
    }

    // Long springy kangaroo hind feet
    const footSpread = facing !== 0 ? 8 : 11;
    for (const [fx, fy] of [
      [cx - footSpread, by + 12 + stride * 0.65],
      [cx + footSpread, by + 12 - stride * 0.65],
    ]) {
      ctx.fillStyle = OUTLINE;
      ctx.beginPath();
      ctx.ellipse(fx + facing * 3, fy, 9.5, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fef3c7';
      ctx.beginPath();
      ctx.ellipse(fx + facing * 3, fy - 0.5, 7.5, 3.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Plump Pink Louie Torso
    ctx.fillStyle = OUTLINE;
    ctx.beginPath();
    ctx.ellipse(cx, by + 2, 19.5, 13.5, 0, 0, Math.PI * 2);
    ctx.fill();

    const louieGrad = ctx.createRadialGradient(cx - 4, by - 3, 3, cx, by + 2, 19);
    louieGrad.addColorStop(0, '#f9a8d4');
    louieGrad.addColorStop(0.55, def.bodyColor);
    louieGrad.addColorStop(1, def.shadeColor);
    ctx.fillStyle = louieGrad;
    ctx.beginPath();
    ctx.ellipse(cx, by + 2, 17.5, 11.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Soft cream belly pouch
    ctx.fillStyle = def.bellyColor;
    ctx.beginPath();
    ctx.ellipse(cx + facing * 3, by + 6, 10.5, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();

    // Kangaroo head + muzzle + tall floppy ears
    const headX = cx + facing * 11;
    const headY = dir === 'down' ? by + 3 : dir === 'up' ? by - 7 : by - 2;
    const earSwing = isMoving ? Math.sin(walkCycle) * 2.5 : 0;

    // Long tall ears
    for (const earOffset of [-3.5, 3.5]) {
      const ex = headX + earOffset * (facing === 0 ? 1.4 : 0.6);
      ctx.fillStyle = OUTLINE;
      ctx.beginPath();
      ctx.ellipse(ex - facing * 2, headY - 12 + earSwing * 0.4, 4.2, 9.5, -facing * 0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = def.bodyColor;
      ctx.beginPath();
      ctx.ellipse(ex - facing * 2, headY - 12 + earSwing * 0.4, 2.7, 7.6, -facing * 0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fbcfe8';
      ctx.beginPath();
      ctx.ellipse(ex - facing * 2, headY - 11 + earSwing * 0.4, 1.3, 4.8, -facing * 0.25, 0, Math.PI * 2);
      ctx.fill();
    }

    // Round head & cream muzzle
    ctx.fillStyle = OUTLINE;
    ctx.beginPath();
    ctx.ellipse(headX, headY, 9.5, 8.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = def.bodyColor;
    ctx.beginPath();
    ctx.ellipse(headX, headY, 7.8, 6.6, 0, 0, Math.PI * 2);
    ctx.fill();

    if (dir !== 'up') {
      ctx.fillStyle = def.bellyColor;
      ctx.beginPath();
      ctx.ellipse(headX + facing * 3.5, headY + 2, 5.2, 3.8, 0, 0, Math.PI * 2);
      ctx.fill();

      // Cute pink/dark nose
      ctx.fillStyle = def.shadeColor;
      ctx.beginPath();
      ctx.arc(headX + facing * 5.8, headY + 0.5, 1.8, 0, Math.PI * 2);
      ctx.fill();

      // Expressive Louie eyes
      const eyeX = headX + facing * 2.2;
      const eyeY = headY - 2;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(eyeX, eyeY, 2.6, 3.1, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = OUTLINE;
      ctx.beginPath();
      ctx.arc(eyeX + facing * 0.6, eyeY, 1.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

export function drawPlayer2D(ctx: CanvasRenderingContext2D, player: PlayerState, timeMs: number): void {
  if (player.isInvincible && !player.isDashing && !player.isJumping && Math.floor(timeMs / 75) % 2 === 1) {
    return;
  }

  // Smooth translucent dash/jump afterimages using the authentic sprite
  for (const ghost of player.dashGhostTrails) {
    const ghostAlpha = Math.max(0, (ghost.ttlMs / 240) * 0.45);
    drawAuthenticPlayerSprite(
      ctx,
      ghost.x + player.width / 2,
      ghost.y + player.height + 2,
      ghost.dir,
      0,
      false,
      ghostAlpha,
      false
    );
  }

  const cx = player.x + player.width / 2;
  const cy = player.y + player.height / 2;
  const jumpLiftPx = player.isJumping ? Math.sin(player.jumpProgress * Math.PI) * 34 : 0;
  const shadowScale = Math.max(0.45, 1 - jumpLiftPx / 62);

  ctx.save();
  // Grounded oval shadow under boots / Beast
  ctx.fillStyle = 'rgba(0, 0, 0, 0.44)';
  ctx.beginPath();
  ctx.ellipse(cx, player.y + player.height + 5, (player.mount ? 21 : 17) * shadowScale, 6 * shadowScale, 0, 0, Math.PI * 2);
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

  if (player.mount) {
    drawMountBeast2D(
      ctx,
      cx,
      effectiveCy,
      player.dir,
      player.walkCycle,
      player.isMoving,
      player.isJumping,
      player.mount
    );
  }

  // When riding a Beast, Bomberman sits higher in the saddle
  const feetY = player.mount ? effectiveCy + 6 : effectiveCy + 18;
  const isHit = player.hitFlashMs > 0 && Math.floor(timeMs / 45) % 2 === 0;

  drawAuthenticPlayerSprite(
    ctx,
    cx,
    feetY,
    player.dir,
    player.walkCycle,
    player.isMoving,
    1,
    isHit
  );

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

export function drawEnemy2D(
  ctx: CanvasRenderingContext2D,
  enemy: EnemyEntity,
  timeMs: number
): void {
  if (enemy.dying && enemy.koTimerMs <= 0) return;

  const cx = enemy.x + enemy.width / 2;
  const cy = enemy.y + enemy.height / 2;
  const hover = enemy.canFly
    ? Math.sin(timeMs * 0.0085 + cx * 0.05) * 4.5
    : Math.abs(Math.sin(timeMs * 0.011 + cx * 0.04)) * 2.5;
  const stride = Math.sin(timeMs * 0.012 + cy * 0.04) * 3.2;

  ctx.save();
  if (enemy.dying) {
    const k = Math.max(0, enemy.koTimerMs / 320);
    ctx.globalAlpha = k;
    ctx.translate(cx, cy);
    ctx.scale(1.35 - k * 0.35, k);
    ctx.translate(-cx, -cy);
  }

  // Full-tile ground shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
  ctx.beginPath();
  ctx.ellipse(cx, enemy.y + enemy.height + 5, 19, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  const body = enemy.hitFlashMs > 0 ? '#ffffff' : enemy.bodyColor;
  const shade = enemy.hitFlashMs > 0 ? '#fecdd3' : enemy.shadeColor;
  const accent = enemy.hitFlashMs > 0 ? '#fef08a' : enemy.accentColor;

  const shiftX = enemy.dir === 'left' ? -3.5 : enemy.dir === 'right' ? 3.5 : 0;
  const shiftY = enemy.dir === 'up' ? -2 : enemy.dir === 'down' ? 1.5 : 0;
  const ey = cy - 3 - hover;

  if (enemy.type === 'VOLADOR') {
    const flap = Math.sin(timeMs * 0.018 + cx * 0.1) * 7;

    for (const side of [-1, 1]) {
      ctx.fillStyle = OUTLINE;
      ctx.beginPath();
      ctx.moveTo(cx + side * 8, ey - 2);
      ctx.quadraticCurveTo(cx + side * 26, ey - 18 - flap, cx + side * 23, ey + 6 - flap * 0.4);
      ctx.quadraticCurveTo(cx + side * 15, ey + 8, cx + side * 8, ey + 5);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.moveTo(cx + side * 9, ey - 1);
      ctx.quadraticCurveTo(cx + side * 23, ey - 14 - flap, cx + side * 20, ey + 4 - flap * 0.4);
      ctx.quadraticCurveTo(cx + side * 14, ey + 6, cx + side * 9, ey + 4);
      ctx.closePath();
      ctx.fill();
    }

    ctx.fillStyle = OUTLINE;
    ctx.beginPath();
    ctx.ellipse(cx, ey, 17, 15.5, 0, 0, Math.PI * 2);
    ctx.fill();

    const grad = ctx.createRadialGradient(cx - 4, ey - 5, 2, cx, ey, 16);
    grad.addColorStop(0, body);
    grad.addColorStop(0.7, body);
    grad.addColorStop(1, shade);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(cx, ey, 15, 13.5, 0, 0, Math.PI * 2);
    ctx.fill();

    for (const side of [-1, 1]) {
      ctx.fillStyle = OUTLINE;
      ctx.beginPath();
      ctx.moveTo(cx + side * 6, ey - 12);
      ctx.lineTo(cx + side * 12, ey - 22);
      ctx.lineTo(cx + side * 2, ey - 14);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.moveTo(cx + side * 6, ey - 12.5);
      ctx.lineTo(cx + side * 10.5, ey - 19.5);
      ctx.lineTo(cx + side * 3.5, ey - 14);
      ctx.closePath();
      ctx.fill();
    }
  } else if (enemy.type === 'ESPECIAL') {
    for (const [bx, by] of [
      [cx - 8, ey + 15 + stride * 0.5],
      [cx + 8, ey + 15 - stride * 0.5],
    ]) {
      ctx.fillStyle = OUTLINE;
      ctx.beginPath();
      ctx.ellipse(bx, by, 7, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.ellipse(bx, by - 0.6, 5.2, 3.4, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    for (const side of [-1, 1]) {
      ctx.fillStyle = OUTLINE;
      ctx.beginPath();
      ctx.moveTo(cx + side * 10, ey - 13);
      ctx.quadraticCurveTo(cx + side * 21, ey - 24, cx + side * 16, ey - 6);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.moveTo(cx + side * 10.5, ey - 13);
      ctx.quadraticCurveTo(cx + side * 18.5, ey - 21, cx + side * 14.5, ey - 8);
      ctx.closePath();
      ctx.fill();
    }

    ctx.fillStyle = OUTLINE;
    ctx.beginPath();
    ctx.ellipse(cx, ey, 21.5, 19, 0, 0, Math.PI * 2);
    ctx.fill();

    const grad = ctx.createRadialGradient(cx - 5, ey - 6, 3, cx, ey, 20);
    grad.addColorStop(0, body);
    grad.addColorStop(0.68, body);
    grad.addColorStop(1, shade);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(cx, ey, 19.5, 17, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.ellipse(cx + shiftX * 0.5, ey + 8, 9, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = OUTLINE;
    drawRoundedRect(ctx, cx - 13 + shiftX * 0.7, ey - 7.5 + shiftY, 26, 10, 5);
    ctx.fill();
  } else {
    for (const [bx, by] of [
      [cx - 7.5, ey + 14 + stride * 0.55],
      [cx + 7.5, ey + 14 - stride * 0.55],
    ]) {
      ctx.fillStyle = OUTLINE;
      ctx.beginPath();
      ctx.ellipse(bx, by, 6.5, 4.8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = shade;
      ctx.beginPath();
      ctx.ellipse(bx, by - 0.5, 4.8, 3.2, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = OUTLINE;
    ctx.beginPath();
    ctx.moveTo(cx - 4, ey - 16);
    ctx.lineTo(cx, ey - 24);
    ctx.lineTo(cx + 5, ey - 16);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.moveTo(cx - 2.5, ey - 16);
    ctx.lineTo(cx, ey - 21.5);
    ctx.lineTo(cx + 3, ey - 16);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = OUTLINE;
    ctx.beginPath();
    ctx.ellipse(cx, ey, 19.5, 17.5, 0, 0, Math.PI * 2);
    ctx.fill();

    const grad = ctx.createRadialGradient(cx - 5, ey - 6, 3, cx, ey, 18.5);
    grad.addColorStop(0, body);
    grad.addColorStop(0.68, body);
    grad.addColorStop(1, shade);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(cx, ey, 17.5, 15.5, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.beginPath();
    ctx.ellipse(cx + shiftX * 0.4, ey + 6.5, 10, 6, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.beginPath();
  ctx.ellipse(cx - 6, ey - 9, 5.5, 2.4, -0.35, 0, Math.PI * 2);
  ctx.fill();

  if (enemy.type === 'ESPECIAL') {
    for (const side of [-1, 1]) {
      const ex = cx + side * 5.8 + shiftX * 0.7;
      const eyeY = ey - 2.5 + shiftY;
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.ellipse(ex, eyeY, 3.4, 2.6, side * -0.25, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fef08a';
      ctx.beginPath();
      ctx.arc(ex + shiftX * 0.25, eyeY, 1.3, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    for (const side of [-1, 1]) {
      const ex = cx + side * 6 + shiftX * 0.85;
      const eyeY = ey - 2 + shiftY;
      ctx.fillStyle = OUTLINE;
      ctx.beginPath();
      ctx.ellipse(ex, eyeY, 4.6, 5.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(ex, eyeY, 3.6, 4.3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = OUTLINE;
      ctx.beginPath();
      ctx.ellipse(ex + shiftX * 0.35, eyeY + shiftY * 0.25, 1.9, 2.6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ex - 0.8, eyeY - 1.5, 0.9, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  if (enemy.stunTimerMs > 0) {
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 1.2;
    for (let s = 0; s < 3; s++) {
      const a = timeMs * 0.012 + (s * Math.PI * 2) / 3;
      const sx = cx + Math.cos(a) * 14;
      const sy = ey - 19 + Math.sin(a) * 4;
      ctx.beginPath();
      ctx.arc(sx, sy, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
  }

  if (enemy.maxHp > 1 && !enemy.dying) {
    for (let h = 0; h < enemy.maxHp; h++) {
      const px0 = cx - enemy.maxHp * 4.5 + h * 9;
      ctx.fillStyle = OUTLINE;
      ctx.beginPath();
      ctx.arc(px0 + 3.5, ey - 24, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = h < enemy.hp ? '#fb7185' : '#1e293b';
      ctx.beginPath();
      ctx.arc(px0 + 3.5, ey - 24, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}

export function drawBoss2D(ctx: CanvasRenderingContext2D, boss: BossEntity, timeMs: number): void {
  if (boss.defeated && boss.koTimerMs <= 0) return;

  ctx.save();
  if (boss.pendingAttack && boss.telegraphCells.length > 0 && !boss.defeated) {
    const flash = Math.floor(timeMs / 95) % 2 === 0;
    for (const c of boss.telegraphCells) {
      const tx = c.x * TILE_SIZE;
      const ty = c.y * TILE_SIZE;
      ctx.fillStyle = flash ? 'rgba(244, 63, 94, 0.55)' : 'rgba(225, 29, 72, 0.28)';
      drawRoundedRect(ctx, tx + 3, ty + 3, TILE_SIZE - 6, TILE_SIZE - 6, 8);
      ctx.fill();
      ctx.strokeStyle = '#fb7185';
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }
  }

  const cx = boss.x + boss.width / 2;
  const cy = boss.y + boss.height / 2;
  if (boss.defeated) {
    ctx.globalAlpha = Math.max(0, boss.koTimerMs / 600);
  }

  const bounce = Math.sin(timeMs * 0.008) * 3.5;
  const phaseColor = boss.phase === 3 ? '#f43f5e' : boss.phase === 2 ? '#f97316' : '#facc15';
  const body = boss.hitFlashMs > 0 ? '#ffffff' : CLASSIC_ARENA_PALETTE.wallBase;
  const highlight = boss.hitFlashMs > 0 ? '#ffffff' : CLASSIC_ARENA_PALETTE.wallHighlight;
  const shade = boss.hitFlashMs > 0 ? '#fecdd3' : CLASSIC_ARENA_PALETTE.wallShadow;
  const by = cy - 4 - bounce;

  ctx.fillStyle = 'rgba(0, 0, 0, 0.48)';
  ctx.beginPath();
  ctx.ellipse(cx, boss.y + boss.height + 6, 36, 10, 0, 0, Math.PI * 2);
  ctx.fill();

  for (const bx of [cx - 17, cx + 17]) {
    ctx.fillStyle = OUTLINE;
    ctx.beginPath();
    ctx.ellipse(bx, by + 31, 12, 7.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = phaseColor;
    ctx.beginPath();
    ctx.ellipse(bx, by + 30, 9.5, 5.5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  for (const side of [-1, 1]) {
    ctx.fillStyle = OUTLINE;
    ctx.beginPath();
    ctx.moveTo(cx + side * 14, by - 24);
    ctx.quadraticCurveTo(cx + side * 38, by - 46, cx + side * 31, by - 12);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = phaseColor;
    ctx.beginPath();
    ctx.moveTo(cx + side * 16, by - 24);
    ctx.quadraticCurveTo(cx + side * 33, by - 40, cx + side * 27, by - 14);
    ctx.closePath();
    ctx.fill();
  }

  for (const sx of [cx - 28, cx + 28]) {
    ctx.fillStyle = OUTLINE;
    ctx.beginPath();
    ctx.arc(sx, by - 2, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = shade;
    ctx.beginPath();
    ctx.arc(sx, by - 3, 10.5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = OUTLINE;
  ctx.beginPath();
  ctx.ellipse(cx, by, 33, 30, 0, 0, Math.PI * 2);
  ctx.fill();

  const bGrad = ctx.createRadialGradient(cx - 8, by - 10, 4, cx, by, 32);
  bGrad.addColorStop(0, highlight);
  bGrad.addColorStop(0.55, body);
  bGrad.addColorStop(1, shade);
  ctx.fillStyle = bGrad;
  ctx.beginPath();
  ctx.ellipse(cx, by, 30, 27, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = OUTLINE;
  drawRoundedRect(ctx, cx - 22, by - 13, 44, 15, 7);
  ctx.fill();

  for (const side of [-1, 1]) {
    ctx.fillStyle = phaseColor;
    ctx.beginPath();
    ctx.ellipse(cx + side * 10, by - 5.5, 5.5, 3.8, side * -0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(cx + side * 10, by - 5.5, 2, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = OUTLINE;
  ctx.beginPath();
  ctx.arc(cx, by + 13, 8.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = phaseColor;
  ctx.beginPath();
  ctx.arc(cx, by + 13, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(cx - 2, by + 11, 2, 0, Math.PI * 2);
  ctx.fill();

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
  pal: BaseArenaPalette = CLASSIC_ARENA_PALETTE
): void {
  const px = gx * TILE_SIZE;
  const py = gy * TILE_SIZE;
  drawFloorTile2D(ctx, gx, gy, px, py, pal);
  if (tile === TileType.WALL) {
    drawWallTile2D(ctx, gx, gy, px, py, pal);
  } else if (tile === TileType.BLOCK) {
    drawBlockTile2D(ctx, px, py, pal);
  }
}
