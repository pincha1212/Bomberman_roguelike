import minecartVehicleUrl from '../assets/images/minecart_vehicle_clean_4dir_1797955731810.jpg';
import { getCharacterDef } from '../game/characters';
import { getEffectiveHeroColors } from '../game/skins';
import {
  BombEntity,
  CharacterId,
  CharacterSkinId,
  Direction,
  EnemyEntity,
  MinecartEntity,
  PlayerState,
  RailSegment,
  TILE_SIZE,
} from '../game/types';
import { computeInsetQuadRect } from './spriteManifest';
import {
  drawCastleMinecart2D,
  drawCastleRailSegment2D,
  drawCastleRampSegment2D,
  drawCastleViaductSpan2D,
} from './castleCourtyardSprites';
import {
  ORTHO_DIR_E,
  ORTHO_DIR_W,
  drawOrthoTileSprite2D,
  getOrthoTilesetVersion,
} from './orthogonalAutotileAtlas';
import { resolveRailVisualTile } from '../game/minecart';
import { getCharacterActionPoseSprite } from './sprites2d';

const OUTLINE = '#0b1020';
const VIADUCT_LIFT_PX = 25;

let minecartSpriteVersion = 0;
export function getMinecartSpriteVersion(): number {
  return minecartSpriteVersion + getOrthoTilesetVersion();
}

function keyMagentaRegion(
  srcImg: HTMLImageElement,
  sx: number,
  sy: number,
  sw: number,
  sh: number,
  trim = true
): HTMLCanvasElement | null {
  if (!sw || !sh) return null;
  const oc = document.createElement('canvas');
  oc.width = sw;
  oc.height = sh;
  const ctx = oc.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(srcImg, sx, sy, sw, sh, 0, 0, sw, sh);

  const imgData = ctx.getImageData(0, 0, sw, sh);
  const d = imgData.data;
  const total = sw * sh;
  const isBg = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  for (let i = 0; i < total; i++) {
    const pi = i << 2;
    const r = d[pi];
    const g = d[pi + 1];
    const b = d[pi + 2];
    if (r >= 190 && b >= 190 && g <= 80 && r - g >= 90 && b - g >= 90) {
      isBg[i] = 1;
      queue[tail++] = i;
    }
  }

  const matchesExpand = (pi: number): boolean => {
    const r = d[pi];
    const g = d[pi + 1];
    const b = d[pi + 2];
    return r > 110 && b > 110 && g < 95 && r - g > 48 && b - g > 48 && Math.abs(r - b) < 85;
  };

  while (head < tail) {
    const idx = queue[head++];
    const x = idx % sw;
    const y = (idx - x) / sw;
    if (x > 0) {
      const ni = idx - 1;
      if (!isBg[ni] && matchesExpand(ni << 2)) {
        isBg[ni] = 1;
        queue[tail++] = ni;
      }
    }
    if (x + 1 < sw) {
      const ni = idx + 1;
      if (!isBg[ni] && matchesExpand(ni << 2)) {
        isBg[ni] = 1;
        queue[tail++] = ni;
      }
    }
    if (y > 0) {
      const ni = idx - sw;
      if (!isBg[ni] && matchesExpand(ni << 2)) {
        isBg[ni] = 1;
        queue[tail++] = ni;
      }
    }
    if (y + 1 < sh) {
      const ni = idx + sw;
      if (!isBg[ni] && matchesExpand(ni << 2)) {
        isBg[ni] = 1;
        queue[tail++] = ni;
      }
    }
  }

  for (let i = 0; i < total; i++) {
    if (isBg[i]) d[(i << 2) + 3] = 0;
  }

  const toClear: number[] = [];
  for (let pass = 0; pass < 2; pass++) {
    toClear.length = 0;
    for (let y = 0; y < sh; y++) {
      const row = y * sw;
      for (let x = 0; x < sw; x++) {
        const idx = row + x;
        const pi = idx << 2;
        if (d[pi + 3] === 0) continue;
        const adjBg =
          (x > 0 && d[((idx - 1) << 2) + 3] === 0) ||
          (x + 1 < sw && d[((idx + 1) << 2) + 3] === 0) ||
          (y > 0 && d[((idx - sw) << 2) + 3] === 0) ||
          (y + 1 < sh && d[((idx + sw) << 2) + 3] === 0);
        if (!adjBg) continue;
        const r = d[pi];
        const g = d[pi + 1];
        const b = d[pi + 2];
        if (r > g + 32 && b > g + 28 && Math.abs(r - b) < 84 && g < 110) {
          toClear.push(idx);
        } else if (r > g + 16 && b > g + 16 && r < 175 && b < 175) {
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

  let minX = sw;
  let minY = sh;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < sh; y++) {
    const row = y * sw;
    for (let x = 0; x < sw; x++) {
      if (d[((row + x) << 2) + 3] > 22) {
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
  if (octx) octx.drawImage(oc, minX, minY, tw, th, 0, 0, tw, th);
  return out;
}

const newRailSprites: Record<string, HTMLCanvasElement> = {};
const minecartVehicleSprites: Partial<Record<Direction, HTMLCanvasElement>> = {};

if (typeof Image !== 'undefined') {
  const vImg = new Image();
  const bakeVehicleSheet = () => {
    try {
      const W = vImg.naturalWidth;
      const H = vImg.naturalHeight;
      if (!W || !H) return;
      const hw = Math.floor(W / 2);
      const hh = Math.floor(H / 2);
      const down = keyMagentaRegion(vImg, 0, 0, hw, hh, true);
      const up = keyMagentaRegion(vImg, hw, 0, W - hw, hh, true);
      const left = keyMagentaRegion(vImg, 0, hh, hw, H - hh, true);
      const right = keyMagentaRegion(vImg, hw, hh, W - hw, H - hh, true);
      if (down) minecartVehicleSprites.down = down;
      if (up) minecartVehicleSprites.up = up;
      if (left) minecartVehicleSprites.left = left;
      if (right) minecartVehicleSprites.right = right;
      minecartSpriteVersion += 1;
    } catch {
      // Ignore
    }
  };
  vImg.onload = bakeVehicleSheet;
  vImg.src = minecartVehicleUrl;
  if (vImg.complete && vImg.naturalWidth > 0) bakeVehicleSheet();

  const rImg = new Image();
  const bakeRailSheet = () => {
    try {
      const W = rImg.naturalWidth;
      const H = rImg.naturalHeight;
      if (!W || !H) return;
      const cols = 4;
      const rows = 5;
      const cw = W / cols;
      const ch = H / rows;

      const cells: Array<{ key: string; col: number; row: number }> = [
        { key: 'horiz', col: 0, row: 0 },
        { key: 'vert', col: 1, row: 0 },
        { key: 'curveTL', col: 2, row: 0 },
        { key: 'curveTR', col: 3, row: 0 },
        { key: 'curveBL', col: 0, row: 1 },
        { key: 'curveBR', col: 1, row: 1 },
        { key: 'tLeft', col: 2, row: 1 },
        { key: 'tRight', col: 3, row: 1 },
        { key: 'tUp', col: 0, row: 2 },
        { key: 'tDown', col: 1, row: 2 },
        { key: 'cross', col: 2, row: 2 },
        { key: 'endN', col: 3, row: 2 },
        { key: 'endS', col: 0, row: 3 },
        { key: 'endW', col: 1, row: 3 },
        { key: 'endE', col: 2, row: 3 },
        { key: 'switch', col: 2, row: 4 },
      ];

      for (const c of cells) {
        const sx = Math.round(c.col * cw);
        const sy = Math.round(c.row * ch);
        const sw = Math.round(cw);
        const sh = Math.round(ch);
        const oc = document.createElement('canvas');
        oc.width = sw;
        oc.height = sh;
        const octx = oc.getContext('2d', { willReadFrequently: true });
        if (octx) {
          octx.drawImage(rImg, sx, sy, sw, sh, 0, 0, sw, sh);
          const imgData = octx.getImageData(0, 0, sw, sh);
          const d = imgData.data;
          for (let i = 0; i < d.length; i += 4) {
            const r = d[i];
            const g = d[i + 1];
            const b = d[i + 2];
            if (r >= 40 && r <= 68 && g >= 52 && g <= 80 && b >= 72 && b <= 102) {
              d[i + 3] = 0;
            }
          }
          octx.putImageData(imgData, 0, 0);
          newRailSprites[c.key] = oc;
        }
      }
      minecartSpriteVersion += 1;
    } catch {
      // Ignore
    }
  };
  rImg.onload = bakeRailSheet;
  rImg.src = `${import.meta.env.BASE_URL}assets/aistudio/image_1f71caf3-bb9b-4d45-a176-4e85940d7c04_7d412edd.jpg`;
  if (rImg.complete && rImg.naturalWidth > 0) bakeRailSheet();
}

function drawStraightRailVector(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  horiz: boolean
): void {
  const s = TILE_SIZE;
  const sprite = horiz ? newRailSprites['horiz'] : newRailSprites['vert'];
  if (sprite) {
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(sprite, 0, 0, sprite.width, sprite.height, px, py, s, s);
    ctx.restore();
    return;
  }

  // Fallback high-contrast pixel rail
  ctx.save();
  ctx.translate(px + s / 2, py + s / 2);
  if (horiz) ctx.rotate(Math.PI / 2);
  for (let ty = -18; ty <= 18; ty += 10) {
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(-16, ty - 3, 32, 6);
    ctx.fillStyle = '#78350f';
    ctx.fillRect(-15, ty - 2, 30, 4);
  }
  ctx.fillStyle = '#475569';
  ctx.fillRect(-12, -24, 5, 48);
  ctx.fillRect(7, -24, 5, 48);
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(-11, -24, 2, 48);
  ctx.fillRect(8, -24, 2, 48);
  ctx.restore();
}

function drawCurveRailVector(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  connections: readonly Direction[]
): void {
  const s = TILE_SIZE;
  const hasUp = connections.includes('up');
  const hasDown = connections.includes('down');
  const hasLeft = connections.includes('left');
  const hasRight = connections.includes('right');

  let curveKey = 'curveBL';
  if (hasLeft && hasUp) curveKey = 'curveTL';
  else if (hasRight && hasUp) curveKey = 'curveTR';
  else if (hasLeft && hasDown) curveKey = 'curveBL';
  else if (hasRight && hasDown) curveKey = 'curveBR';

  const sprite = newRailSprites[curveKey];
  if (sprite) {
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(sprite, 0, 0, sprite.width, sprite.height, px, py, s, s);
    ctx.restore();
    return;
  }

  // Crisp twin curved steel track rails + diagonal wood sleepers
  ctx.save();
  ctx.translate(px + s / 2, py + s / 2);

  let rot = 0;
  if (hasRight && hasDown) rot = 0;
  else if (hasLeft && hasDown) rot = Math.PI / 2;
  else if (hasLeft && hasUp) rot = Math.PI;
  else if (hasRight && hasUp) rot = -Math.PI / 2;
  ctx.rotate(rot);

  const angles = [0.22, 0.78, 1.32];
  for (const ang of angles) {
    ctx.save();
    const ox = 24 - Math.cos(ang) * 24;
    const oy = 24 - Math.sin(ang) * 24;
    ctx.translate(ox, oy);
    ctx.rotate(ang);
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(-4, -15, 8, 30);
    ctx.fillStyle = '#92400e';
    ctx.fillRect(-3, -14, 6, 28);
    ctx.restore();
  }

  const drawRailArc = (radius: number) => {
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(24, 24, radius, Math.PI, Math.PI * 1.5);
    ctx.stroke();

    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.arc(24, 24, radius, Math.PI, Math.PI * 1.5);
    ctx.stroke();

    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(24, 24, radius + 0.6, Math.PI, Math.PI * 1.5);
    ctx.stroke();
  };

  drawRailArc(33.5);
  drawRailArc(14.5);
  ctx.restore();
}

function drawRampSegment(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  rampDir: Direction,
  animTimeMs: number,
  hasAdjacentGap: boolean
): void {
  const s = TILE_SIZE;
  const isRight = rampDir === 'right';
  const cx = px + s / 2;

  // Ground wedge steel ramp deck
  ctx.save();
  ctx.fillStyle = 'rgba(4, 7, 15, 0.36)';
  ctx.fillRect(px + 2, py + s - 7, s - 4, 6);

  const sprite = newRailSprites['horiz'];
  if (sprite) {
    ctx.save();
    ctx.translate(cx, py + s / 2);
    if (!isRight) ctx.scale(-1, 1);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(sprite, 0, 0, sprite.width, sprite.height, -s / 2, -s / 2 - 4, s, s);
    ctx.restore();
  } else {
    ctx.fillStyle = OUTLINE;
    ctx.beginPath();
    if (isRight) {
      ctx.moveTo(px + 2, py + s - 6);
      ctx.lineTo(px + s - 2, py + 12);
      ctx.lineTo(px + s - 2, py + s - 6);
    } else {
      ctx.moveTo(px + s - 2, py + s - 6);
      ctx.lineTo(px + 2, py + 12);
      ctx.lineTo(px + 2, py + s - 6);
    }
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#475569';
    ctx.fill();
  }

  // Animated amber chevron launch indicator
  const pulse = 0.55 + 0.45 * Math.sin(animTimeMs * 0.01);
  ctx.strokeStyle = `rgba(251, 191, 36, ${0.7 + 0.3 * pulse})`;
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const dirSign = isRight ? 1 : -1;
  for (let i = 0; i < 2; i++) {
    const off = ((animTimeMs * 0.02 + i * 10) % 18) - 8;
    const ax = cx + dirSign * (off - 2);
    const ay = py + 23 - (off + 8) * 0.32;
    ctx.beginPath();
    ctx.moveTo(ax - dirSign * 4, ay - 4);
    ctx.lineTo(ax + dirSign * 2, ay);
    ctx.lineTo(ax - dirSign * 4, ay + 4);
    ctx.stroke();
  }

  // Subtle parabolic jump guide dots across the open gap tile
  if (hasAdjacentGap) {
    ctx.fillStyle = `rgba(253, 224, 71, ${0.42 + 0.25 * pulse})`;
    for (let k = 1; k <= 4; k++) {
      const t = k / 5;
      const gx = (isRight ? px + s : px) + dirSign * t * s;
      const gy = py + 10 - Math.sin(t * Math.PI) * 18;
      ctx.beginPath();
      ctx.arc(gx, gy, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawBoostRailOverlay(
  ctx: CanvasRenderingContext2D,
  px: number,
  py: number,
  horiz: boolean,
  animTimeMs: number
): void {
  ctx.save();
  const cx = px + TILE_SIZE / 2;
  const cy = py + TILE_SIZE / 2;
  const pulse = 0.6 + 0.4 * Math.sin(animTimeMs * 0.018);
  ctx.fillStyle = `rgba(251, 191, 36, ${(0.38 + 0.25 * pulse).toFixed(2)})`;
  if (horiz) {
    ctx.fillRect(px + 6, py + 15, TILE_SIZE - 12, 18);
    ctx.strokeStyle = `rgba(254, 249, 195, ${(0.8 + 0.2 * pulse).toFixed(2)})`;
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const ox of [-7, 5]) {
      const shift = ((animTimeMs * 0.018) % 8) - 4;
      const ax = cx + ox + shift;
      ctx.beginPath();
      ctx.moveTo(ax - 4, cy - 6);
      ctx.lineTo(ax + 3, cy);
      ctx.lineTo(ax - 4, cy + 6);
      ctx.stroke();
    }
  } else {
    ctx.fillRect(px + 15, py + 6, 18, TILE_SIZE - 12);
    ctx.strokeStyle = `rgba(254, 249, 195, ${(0.8 + 0.2 * pulse).toFixed(2)})`;
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const oy of [-7, 5]) {
      const shift = ((animTimeMs * 0.018) % 8) - 4;
      const ay = cy + oy + shift;
      ctx.beginPath();
      ctx.moveTo(cx - 6, ay - 4);
      ctx.lineTo(cx, ay + 3);
      ctx.lineTo(cx + 6, ay - 4);
      ctx.stroke();
    }
  }
  ctx.restore();
}

/**
 * Pass 3b: Renders ground rails, T-forks, launch ramps, AND pass-under floor markings
 * underneath elevated aerial viaduct spans so ground actors clearly see they can walk beneath.
 */
export function drawGroundRailPass2D(
  ctx: CanvasRenderingContext2D,
  rails: readonly RailSegment[],
  animTimeMs: number,
  castleTheme = false,
  accessibleMask?: Uint8Array | null,
  accessibleGridW = 0,
  visBounds?: { minX: number; minY: number; maxX: number; maxY: number } | null
): void {
  if (!rails.length) return;
  const railLookup = new Map<string, RailSegment>();
  for (const r of rails) railLookup.set(`${r.gx},${r.gy}`, r);

  for (const rail of rails) {
    const px = rail.gx * TILE_SIZE;
    const py = rail.gy * TILE_SIZE;
    if (visBounds && (px + TILE_SIZE < visBounds.minX || px > visBounds.maxX || py + TILE_SIZE < visBounds.minY || py > visBounds.maxY)) {
      continue;
    }
    if (accessibleMask && accessibleGridW > 0) {
      const idx = rail.gy * accessibleGridW + rail.gx;
      if (idx < 0 || idx >= accessibleMask.length || accessibleMask[idx] === 0) continue;
    }

    if (rail.kind === 'aerial') {
      // Ground pass-under lane shadow & subtle floor chevrons underneath elevated bridge
      ctx.save();
      ctx.fillStyle = castleTheme ? 'rgba(20, 16, 11, 0.36)' : 'rgba(7, 11, 22, 0.32)';
      ctx.fillRect(px, py + 4, TILE_SIZE, TILE_SIZE - 8);
      ctx.strokeStyle = castleTheme ? 'rgba(214, 180, 122, 0.32)' : 'rgba(148, 163, 184, 0.28)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(px + TILE_SIZE * 0.5, py + 6);
      ctx.lineTo(px + TILE_SIZE * 0.5, py + TILE_SIZE - 6);
      ctx.stroke();
      ctx.setLineDash([]);

      // Up/down pass-under lane arrow glyph on ground floor
      ctx.fillStyle = castleTheme ? 'rgba(242, 223, 163, 0.42)' : 'rgba(125, 211, 252, 0.34)';
      const cx = px + TILE_SIZE / 2;
      const cy = py + TILE_SIZE / 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 8);
      ctx.lineTo(cx - 5, cy - 2);
      ctx.lineTo(cx + 5, cy - 2);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(cx, cy + 8);
      ctx.lineTo(cx - 5, cy + 2);
      ctx.lineTo(cx + 5, cy + 2);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      continue;
    }

    if (rail.kind === 'straight' || rail.kind === 'boost' || rail.kind === 'curve' || rail.kind === 'fork') {
      const resolved = resolveRailVisualTile(rail);
      const drewReal = drawOrthoTileSprite2D(
        ctx,
        resolved.key,
        px,
        py,
        resolved.rotation,
        TILE_SIZE
      );
      if (drewReal) {
        if (rail.kind === 'boost') {
          const horiz = (resolved.mask & (ORTHO_DIR_E | ORTHO_DIR_W)) !== 0;
          drawBoostRailOverlay(ctx, px, py, horiz, animTimeMs);
        }
        continue;
      }

      if (castleTheme) {
        drawCastleRailSegment2D(ctx, rail, animTimeMs);
        continue;
      }

      if (rail.kind === 'straight' || rail.kind === 'boost') {
        const horiz = rail.connections.includes('left') || rail.connections.includes('right');
        drawStraightRailVector(ctx, px, py, horiz);
        if (rail.kind === 'boost') {
          drawBoostRailOverlay(ctx, px, py, horiz, animTimeMs);
        }
        continue;
      }

      if (rail.kind === 'curve') {
        drawCurveRailVector(ctx, px, py, rail.connections);
        continue;
      }

      const branchRight = rail.connections.includes('right');
      drawStraightRailVector(ctx, px, py, false);
      ctx.save();
      ctx.fillStyle = '#78350f';
      const bx0 = branchRight ? px + 22 : px;
      ctx.fillRect(bx0, py + 11, 26, 26);
      ctx.fillStyle = '#475569';
      ctx.fillRect(bx0, py + 12, 26, 5);
      ctx.fillRect(bx0, py + 31, 26, 5);
      ctx.fillStyle = '#e2e8f0';
      ctx.fillRect(bx0, py + 13, 26, 1.5);
      ctx.fillRect(bx0, py + 32, 26, 1.5);
      ctx.fillStyle = OUTLINE;
      ctx.beginPath();
      ctx.arc(px + 24, py + 24, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath();
      ctx.arc(px + 24, py + 24, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      continue;
    }

    if (rail.kind === 'ramp') {
      const dir = rail.rampDir ?? 'right';
      const dx = dir === 'right' ? 1 : -1;
      const hasGap = !railLookup.has(`${rail.gx + dx},${rail.gy}`);
      if (castleTheme) {
        drawCastleRampSegment2D(ctx, px, py, dir, animTimeMs, hasGap);
      } else {
        drawRampSegment(ctx, px, py, dir, animTimeMs, hasGap);
      }
    }
  }
}

/**
 * Pass 12b: Draws cohesive connected elevated steel (or castle timber) viaduct decks shifted upward
 * with outer-edge support legs (zero center obstruction) and auto-fades alpha
 * when any ground actor or bomb passes beneath the bridge.
 */
export function drawOverheadViaduct2D(
  ctx: CanvasRenderingContext2D,
  rails: readonly RailSegment[],
  groundActors: {
    players: readonly PlayerState[];
    enemies: readonly EnemyEntity[];
    bombs: readonly BombEntity[];
  },
  castleTheme = false,
  accessibleMask?: Uint8Array | null,
  accessibleGridW = 0,
  visBounds?: { minX: number; minY: number; maxX: number; maxY: number } | null
): void {
  const aerialRails = rails.filter((r) => {
    if (r.kind !== 'aerial') return false;
    if (accessibleMask && accessibleGridW > 0) {
      const idx = r.gy * accessibleGridW + r.gx;
      if (idx < 0 || idx >= accessibleMask.length || accessibleMask[idx] === 0) return false;
    }
    return true;
  });
  if (!aerialRails.length) return;

  // Group contiguous horizontal aerial tiles into unified bridge spans
  const byRow = new Map<number, RailSegment[]>();
  for (const r of aerialRails) {
    const row = byRow.get(r.gy) ?? [];
    row.push(r);
    byRow.set(r.gy, row);
  }

  const spans: Array<{ gy: number; tiles: RailSegment[] }> = [];
  for (const [gy, rowTiles] of byRow) {
    rowTiles.sort((a, b) => a.gx - b.gx);
    let current: RailSegment[] = [];
    for (const tile of rowTiles) {
      if (current.length === 0 || tile.gx === current[current.length - 1].gx + 1) {
        current.push(tile);
      } else {
        spans.push({ gy, tiles: current });
        current = [tile];
      }
    }
    if (current.length > 0) spans.push({ gy, tiles: current });
  }

  for (const span of spans) {
    const minGx = span.tiles[0].gx;
    const maxGx = span.tiles[span.tiles.length - 1].gx;
    const spanPxX = minGx * TILE_SIZE;
    const spanPxY = span.gy * TILE_SIZE;
    const spanW = (maxGx - minGx + 1) * TILE_SIZE;
    const deckTopY = spanPxY - VIADUCT_LIFT_PX;
    if (
      visBounds &&
      (spanPxX + spanW < visBounds.minX ||
        spanPxX > visBounds.maxX ||
        spanPxY + TILE_SIZE < visBounds.minY ||
        deckTopY > visBounds.maxY)
    ) {
      continue;
    }

    // Check if any ground-level actor/bomb is currently passing underneath this viaduct span
    let actorUnderneath = false;
    for (const p of groundActors.players) {
      if (p.isDead || p.ridingMinecartId) continue;
      const gx = Math.floor((p.x + p.width / 2) / TILE_SIZE);
      const gy = Math.floor((p.y + p.height / 2) / TILE_SIZE);
      if (gy === span.gy && gx >= minGx && gx <= maxGx) {
        actorUnderneath = true;
        break;
      }
    }
    if (!actorUnderneath) {
      for (const e of groundActors.enemies) {
        if (e.dying) continue;
        const gx = Math.floor((e.x + e.width / 2) / TILE_SIZE);
        const gy = Math.floor((e.y + e.height / 2) / TILE_SIZE);
        if (gy === span.gy && gx >= minGx && gx <= maxGx) {
          actorUnderneath = true;
          break;
        }
      }
    }
    if (!actorUnderneath) {
      for (const b of groundActors.bombs) {
        if (b.state === 'CARRIED') continue;
        if (b.gy === span.gy && b.gx >= minGx && b.gx <= maxGx) {
          actorUnderneath = true;
          break;
        }
      }
    }

    ctx.save();
    ctx.globalAlpha = actorUnderneath ? 0.68 : 0.96;

    if (castleTheme) {
      drawCastleViaductSpan2D(
        ctx,
        spanPxX,
        spanPxY,
        spanW,
        deckTopY,
        VIADUCT_LIFT_PX,
        span.tiles.length
      );
      ctx.restore();
      continue;
    }

    // 1. Slender outer steel support columns ONLY on the far left and far right ends
    //    so every tile underneath stays wide open for pass-under movement
    const legOffsets = [spanPxX + 3, spanPxX + spanW - 9];
    for (const lx of legOffsets) {
      ctx.fillStyle = OUTLINE;
      ctx.fillRect(lx, deckTopY + 34, 6, VIADUCT_LIFT_PX + 10);
      ctx.fillStyle = '#475569';
      ctx.fillRect(lx + 1, deckTopY + 34, 4, VIADUCT_LIFT_PX + 9);
      ctx.fillStyle = '#94a3b8';
      ctx.fillRect(lx + 1, deckTopY + 34, 1.5, VIADUCT_LIFT_PX + 9);
    }

    // 2. Unified steel truss bridge girder & elevated track deck
    const aerialSprite = newRailSprites['horiz'];
    if (aerialSprite) {
      ctx.imageSmoothingEnabled = false;
      for (const tile of span.tiles) {
        const tx = tile.gx * TILE_SIZE;
        ctx.drawImage(
          aerialSprite,
          0,
          0,
          aerialSprite.width,
          aerialSprite.height,
          tx,
          deckTopY,
          TILE_SIZE,
          TILE_SIZE
        );
      }
    } else {
      ctx.fillStyle = OUTLINE;
      ctx.fillRect(spanPxX, deckTopY + 4, spanW, TILE_SIZE - 8);
      ctx.fillStyle = '#334155';
      ctx.fillRect(spanPxX + 2, deckTopY + 6, spanW - 4, TILE_SIZE - 12);
      ctx.fillStyle = '#64748b';
      ctx.fillRect(spanPxX + 2, deckTopY + 8, spanW - 4, 5);
      ctx.fillRect(spanPxX + 2, deckTopY + TILE_SIZE - 13, spanW - 4, 5);
    }

    // Crisp riveted outer safety rail caps along top and bottom edge of the unified span
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(spanPxX, deckTopY + 3, spanW, 2);
    ctx.fillRect(spanPxX, deckTopY + TILE_SIZE - 5, spanW, 2);
    ctx.fillStyle = '#fbbf24';
    ctx.fillRect(spanPxX + 2, deckTopY + 4, 5, 2);
    ctx.fillRect(spanPxX + spanW - 7, deckTopY + 4, 5, 2);
    ctx.restore();
  }
}

let classicRiderAvatarImg: HTMLImageElement | null = null;
if (typeof Image !== 'undefined') {
  classicRiderAvatarImg = new Image();
  classicRiderAvatarImg.src = `${import.meta.env.BASE_URL}assets/sprites/bomberman-avatar.png`;
}

function drawCartRiderBust(
  ctx: CanvasRenderingContext2D,
  rider: PlayerState,
  cx: number,
  cy: number,
  dir: Direction
): void {
  const charId: CharacterId = rider.characterId ?? 'classic';
  const def = getCharacterDef(charId);
  const heroColors = getEffectiveHeroColors(charId, rider.skinId);
  const pal = def.palette;

  const seatedSprite = getCharacterActionPoseSprite(charId, 'seated', dir);
  if (seatedSprite) {
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    if (heroColors.canvasFilter && heroColors.canvasFilter !== 'none') {
      ctx.filter = heroColors.canvasFilter;
    }
    const drawSize = 36;
    const dx = Math.round(cx - drawSize / 2);
    const dy = Math.round(cy - 25);
    // Clip just below the upper torso so shoulders sit naturally tucked inside the minecart hull
    ctx.beginPath();
    ctx.rect(dx - 2, dy - 2, drawSize + 4, 29);
    ctx.clip();
    ctx.drawImage(seatedSprite, 0, 0, seatedSprite.width, seatedSprite.height, dx, dy, drawSize, drawSize);
    ctx.restore();
    return;
  }

  if (
    charId === 'classic' &&
    dir !== 'up' &&
    classicRiderAvatarImg &&
    classicRiderAvatarImg.complete &&
    classicRiderAvatarImg.naturalWidth > 0
  ) {
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    if (heroColors.canvasFilter && heroColors.canvasFilter !== 'none') {
      ctx.filter = heroColors.canvasFilter;
    }
    if (dir === 'left') {
      ctx.translate(cx, cy);
      ctx.scale(-1, 1);
      ctx.drawImage(classicRiderAvatarImg, -15, -24, 30, 32);
    } else {
      ctx.drawImage(classicRiderAvatarImg, Math.round(cx - 15), Math.round(cy - 24), 30, 32);
    }
    ctx.restore();
    return;
  }

  ctx.save();
  if (heroColors.canvasFilter && heroColors.canvasFilter !== 'none') {
    ctx.filter = heroColors.canvasFilter;
  }

  // Shoulders/suit seated inside cavity
  ctx.fillStyle = OUTLINE;
  ctx.beginPath();
  ctx.roundRect(cx - 10, cy - 3, 20, 11, 4);
  ctx.fill();
  ctx.fillStyle = pal.suit;
  ctx.beginPath();
  ctx.roundRect(cx - 8.5, cy - 1.5, 17, 9, 3);
  ctx.fill();

  // Helmet dome
  ctx.fillStyle = OUTLINE;
  ctx.beginPath();
  ctx.arc(cx, cy - 8, 9.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = pal.helmet;
  ctx.beginPath();
  ctx.arc(cx, cy - 8.5, 8, 0, Math.PI * 2);
  ctx.fill();

  // Visor face plate (hidden when facing away 'up')
  if (dir !== 'up') {
    const faceOffsetX = dir === 'left' ? -3 : dir === 'right' ? 3 : 0;
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.roundRect(cx + faceOffsetX - 5.5, cy - 10.5, 11, 6, 2.5);
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(cx + faceOffsetX - 3, cy - 9, 2, 3);
    ctx.fillRect(cx + faceOffsetX + 1, cy - 9, 2, 3);
  }

  // Top crest orb
  ctx.fillStyle = OUTLINE;
  ctx.beginPath();
  ctx.arc(cx, cy - 17, 3.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = pal.accent;
  ctx.beginPath();
  ctx.arc(cx, cy - 17, 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawMinecart2D(
  ctx: CanvasRenderingContext2D,
  cart: MinecartEntity,
  rider: PlayerState | null,
  animTimeMs: number,
  castleTheme = false
): void {
  if (cart.hp <= 0) return;

  // Compute parabolic airborne height lift + viaduct elevation lift
  let jumpLiftPx = 0;
  if (cart.isAirborne) {
    const t = cart.airProgress;
    jumpLiftPx = Math.sin(t * Math.PI) * cart.maxArcHeight;
    // Interpolate smoothly between start elevation and target elevation when crossing gap
    const startElevLift = cart.elevation * VIADUCT_LIFT_PX;
    const isLandingAerial = Math.abs(cart.airTargetPx / TILE_SIZE - 7) <= 1.2;
    const endElevLift = isLandingAerial ? VIADUCT_LIFT_PX : 0;
    jumpLiftPx += startElevLift * (1 - t) + endElevLift * t;
  } else if (cart.elevation === 1) {
    jumpLiftPx = VIADUCT_LIFT_PX;
  }

  const cx = cart.x + cart.width / 2;
  const baseCy = cart.y + cart.height / 2;
  const drawCy = baseCy - jumpLiftPx;

  // Ground shadow directly beneath cart (shrinks during jump arc)
  const shadowScale = Math.max(0.45, 1 - jumpLiftPx / 72);
  ctx.save();
  ctx.fillStyle = `rgba(4, 7, 15, ${(0.42 * shadowScale).toFixed(2)})`;
  ctx.beginPath();
  ctx.ellipse(cx, cart.y + cart.height - 2, 16 * shadowScale, 6 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // High-speed wind lines behind moving/airborne cart (golden turbo streaks at armor-break speed)
  if (cart.speedPxPerSec > 165 || cart.isAirborne) {
    const turbo = cart.speedPxPerSec >= 285;
    ctx.save();
    ctx.strokeStyle = turbo ? 'rgba(253, 224, 71, 0.85)' : 'rgba(224, 242, 254, 0.55)';
    ctx.lineWidth = turbo ? 2.8 : 2;
    ctx.lineCap = 'round';
    const vx = cart.dir === 'right' ? -1 : cart.dir === 'left' ? 1 : 0;
    const vy = cart.dir === 'down' ? -1 : cart.dir === 'up' ? 1 : 0;
    const count = turbo ? 5 : 3;
    for (let i = 0; i < count; i++) {
      const len = (turbo ? 16 : 10) + ((animTimeMs * (turbo ? 0.16 : 0.1) + i * 7) % (turbo ? 18 : 12));
      const spread = (i - (count - 1) / 2) * (turbo ? 6.5 : 9);
      const sx = cx + vx * (18 + i * 3.5) + (vy !== 0 ? spread : 0);
      const sy = drawCy + vy * (18 + i * 3.5) + (vx !== 0 ? spread * 0.8 : 0);
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(sx + vx * len, sy + vy * len);
      ctx.stroke();
    }
    if (turbo) {
      ctx.strokeStyle = 'rgba(251, 146, 60, 0.5)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(cx, drawCy, 19, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  ctx.save();
  ctx.translate(cx, drawCy);
  if (cart.pitchRad !== 0) {
    ctx.rotate(cart.pitchRad);
  }

  // Draw rider bust slightly tucked in BEFORE/OVER cart depending on view direction
  if (rider && cart.dir !== 'up') {
    drawCartRiderBust(ctx, rider, 0, -5, cart.dir);
  }

  const cartSprite = minecartVehicleSprites[cart.dir];
  const destMax = 38;
  if (castleTheme) {
    drawCastleMinecart2D(ctx, cart.dir);
  } else if (cartSprite) {
    const scale = destMax / Math.max(cartSprite.width, cartSprite.height);
    const dw = Math.round(cartSprite.width * scale);
    const dh = Math.round(cartSprite.height * scale);
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(cartSprite, 0, 0, cartSprite.width, cartSprite.height, -dw / 2, -dh / 2 + 1, dw, dh);
  } else {
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(-16, -12, 32, 22);
    ctx.fillStyle = '#64748b';
    ctx.fillRect(-14, -10, 28, 18);
  }

  if (rider && cart.dir === 'up') {
    drawCartRiderBust(ctx, rider, 0, -6, cart.dir);
  }

  // Hit flash tint & crisp metal collision sparks when damaged or ramming
  if (cart.hitFlashMs > 0) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.beginPath();
    ctx.roundRect(-17, -14, 34, 26, 5);
    ctx.fill();
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 2;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + animTimeMs * 0.015;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 14, Math.sin(a) * 12);
      ctx.lineTo(Math.cos(a) * 23, Math.sin(a) * 20);
      ctx.stroke();
    }
  } else if (!cart.isAirborne && cart.speedPxPerSec > 130) {
    // Subtle steel rail friction sparks from trailing wheel axle
    const sparkSign = cart.dir === 'right' ? -1 : cart.dir === 'left' ? 1 : 0;
    const sparkY = cart.dir === 'down' ? -1 : cart.dir === 'up' ? 1 : 0;
    const phase = (animTimeMs * 0.025) % 1;
    ctx.fillStyle = cart.speedPxPerSec >= 260 ? '#fef08a' : '#fbbf24';
    for (let i = 0; i < 3; i++) {
      const p = (phase + i * 0.33) % 1;
      const sx = sparkSign * (11 + p * 12) + (i - 1) * (sparkY !== 0 ? 7 : 3);
      const sy = sparkY * (10 + p * 10) + (sparkY === 0 ? 7 - p * 6 + (i % 2) * 3 : 0);
      ctx.globalAlpha = Math.max(0, 0.9 - p * 0.85);
      ctx.fillRect(Math.round(sx), Math.round(sy), 2.5, 2.5);
    }
    ctx.globalAlpha = 1;
  }

  // Animated steel wheel spokes when rolling in left/right profile
  if ((cart.dir === 'left' || cart.dir === 'right') && cart.speedPxPerSec > 8) {
    const wheelXs = [-9, 9];
    for (const wx of wheelXs) {
      ctx.save();
      ctx.translate(wx, 12.5);
      ctx.rotate(cart.dir === 'left' ? -cart.wheelSpin : cart.wheelSpin);
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.72)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-2.8, 0);
      ctx.lineTo(2.8, 0);
      ctx.moveTo(0, -2.8);
      ctx.lineTo(0, 2.8);
      ctx.stroke();
      ctx.restore();
    }
  }

  // Golden brake sparks under wheels when braking
  if (cart.isBraking) {
    ctx.fillStyle = '#fde047';
    for (let i = 0; i < 4; i++) {
      const a = (animTimeMs * 0.04 + i * 1.5) % Math.PI;
      const sx = Math.cos(a) * 14 * (cart.dir === 'left' ? 1 : -1);
      const sy = 13 - Math.sin(a) * 8;
      ctx.beginPath();
      ctx.arc(sx, sy, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();

  // Compact 3-pip metallic durability bar above cart when damaged
  if (cart.hp < cart.maxHp) {
    const barW = 28;
    const bx = Math.round(cx - barW / 2);
    const by = Math.round(drawCy - 28);
    ctx.save();
    ctx.fillStyle = OUTLINE;
    ctx.fillRect(bx - 1, by - 1, barW + 2, 6);
    const segW = Math.floor((barW - 2) / cart.maxHp);
    for (let i = 0; i < cart.maxHp; i++) {
      ctx.fillStyle = i < cart.hp ? (cart.hp === 1 ? '#f87171' : '#38bdf8') : '#1e293b';
      ctx.fillRect(bx + 1 + i * (segW + 1), by, segW - 1, 4);
    }
    ctx.restore();
  }
}
