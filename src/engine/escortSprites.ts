import escortCaravanHorizUrl from '../assets/images/escort_caravan_horiz_zenith_1798650563310.jpg';
import escortCaravanVertUrl from '../assets/images/escort_caravan_vert_zenith_1798650562304.jpg';
import escortPropsSheetUrl from '../assets/images/escort_props_sheet_1798649190815.jpg';
import escortRailGateUrl from '../assets/images/escort_rail_arch_overhead_1798651911969.jpg';
import escortKingRegaliaUrl from '../assets/images/escort_king_regalia_1798652832782.jpg';
import escortMinerHelmetUrl from '../assets/images/escort_miner_king_helmet_1798654195951.jpg';
import { ESCORT_CARAVAN_RADIUS_TILES, getEscortCaravanWearStage } from '../game/escort';
import {
  EscortCaravanState,
  EscortSwitchState,
  GridPoint,
  PlayerState,
  TILE_SIZE,
} from '../game/types';

interface EscortSpriteCache {
  caravanHoriz: Array<HTMLCanvasElement | null>; // 0..3 facing right
  caravanVertDownIntact: HTMLCanvasElement | null;
  caravanVertUpIntact: HTMLCanvasElement | null;
  caravanVertDownDamaged: HTMLCanvasElement | null;
  caravanVertUpDamaged: HTMLCanvasElement | null;
  switchLocked: HTMLCanvasElement | null;
  switchActive: HTMLCanvasElement | null;
  exitPortal: HTMLCanvasElement | null;
  kingCrown: HTMLCanvasElement | null;
  kingMinerHelmet: HTMLCanvasElement | null;
  kingCapeBlue: HTMLCanvasElement | null;
  kingCapeRed: HTMLCanvasElement | null;
  kingPauldrons: HTMLCanvasElement | null;
}

const spriteCache: EscortSpriteCache = {
  caravanHoriz: [null, null, null, null],
  caravanVertDownIntact: null,
  caravanVertUpIntact: null,
  caravanVertDownDamaged: null,
  caravanVertUpDamaged: null,
  switchLocked: null,
  switchActive: null,
  exitPortal: null,
  kingCrown: null,
  kingMinerHelmet: null,
  kingCapeBlue: null,
  kingCapeRed: null,
  kingPauldrons: null,
};

let spritesInitialized = false;

/**
 * Strips solid pure magenta (#FF00FF) chroma background using flood fill plus
 * 2-pass anti-spill border cleanup and tight bounding-box trimming, matching
 * the exact sprite pipeline used by minecartSprites.ts.
 */
function keyMagentaRegion(
  srcImg: HTMLImageElement,
  sx: number,
  sy: number,
  regW: number,
  regH: number
): HTMLCanvasElement | null {
  const halfW = Math.floor(regW);
  const halfH = Math.floor(regH);
  if (halfW <= 0 || halfH <= 0) return null;

  const oc = document.createElement('canvas');
  oc.width = halfW;
  oc.height = halfH;
  const ctx = oc.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  ctx.drawImage(srcImg, sx, sy, halfW, halfH, 0, 0, halfW, halfH);

  const imgData = ctx.getImageData(0, 0, halfW, halfH);
  const d = imgData.data;
  const total = halfW * halfH;
  const isBg = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  // Seed flood-fill from pure magenta pixels along outer border and bright chroma islands
  for (let i = 0; i < total; i++) {
    const pi = i << 2;
    const r = d[pi];
    const g = d[pi + 1];
    const b = d[pi + 2];
    if (r >= 185 && b >= 185 && g <= 85 && r - g >= 90 && b - g >= 90) {
      isBg[i] = 1;
      queue[tail++] = i;
    }
  }

  const matchesExpand = (pi: number): boolean => {
    const r = d[pi];
    const g = d[pi + 1];
    const b = d[pi + 2];
    return r > 108 && b > 108 && g < 98 && r - g > 44 && b - g > 44 && Math.abs(r - b) < 90;
  };

  while (head < tail) {
    const idx = queue[head++];
    const x = idx % halfW;
    const y = (idx - x) / halfW;
    if (x > 0) {
      const ni = idx - 1;
      if (!isBg[ni] && matchesExpand(ni << 2)) {
        isBg[ni] = 1;
        queue[tail++] = ni;
      }
    }
    if (x + 1 < halfW) {
      const ni = idx + 1;
      if (!isBg[ni] && matchesExpand(ni << 2)) {
        isBg[ni] = 1;
        queue[tail++] = ni;
      }
    }
    if (y > 0) {
      const ni = idx - halfW;
      if (!isBg[ni] && matchesExpand(ni << 2)) {
        isBg[ni] = 1;
        queue[tail++] = ni;
      }
    }
    if (y + 1 < halfH) {
      const ni = idx + halfW;
      if (!isBg[ni] && matchesExpand(ni << 2)) {
        isBg[ni] = 1;
        queue[tail++] = ni;
      }
    }
  }

  for (let i = 0; i < total; i++) {
    if (isBg[i]) d[(i << 2) + 3] = 0;
  }

  // Two-pass halo cleanup & purple spill desaturation along silhouette edge
  const toClear: number[] = [];
  for (let pass = 0; pass < 2; pass++) {
    toClear.length = 0;
    for (let y = 0; y < halfH; y++) {
      const rowOff = y * halfW;
      for (let x = 0; x < halfW; x++) {
        const idx = rowOff + x;
        const pi = idx << 2;
        if (d[pi + 3] === 0) continue;
        const adjBg =
          (x > 0 && d[((idx - 1) << 2) + 3] === 0) ||
          (x + 1 < halfW && d[((idx + 1) << 2) + 3] === 0) ||
          (y > 0 && d[((idx - halfW) << 2) + 3] === 0) ||
          (y + 1 < halfH && d[((idx + halfW) << 2) + 3] === 0);
        if (!adjBg) continue;
        const r = d[pi];
        const g = d[pi + 1];
        const b = d[pi + 2];
        if (r > g + 30 && b > g + 26 && Math.abs(r - b) < 88 && g < 115) {
          toClear.push(idx);
        } else if (r > g + 14 && b > g + 14 && r < 180 && b < 180) {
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

  // Tight trim
  let minX = halfW;
  let minY = halfH;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < halfH; y++) {
    const rowOff = y * halfW;
    for (let x = 0; x < halfW; x++) {
      if (d[((rowOff + x) << 2) + 3] > 24) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < minX || maxY < minY) return oc;

  const tw = maxX - minX + 1;
  const th = maxY - minY + 1;
  const trimmed = document.createElement('canvas');
  trimmed.width = tw;
  trimmed.height = th;
  const tCtx = trimmed.getContext('2d');
  if (!tCtx) return oc;
  tCtx.drawImage(oc, minX, minY, tw, th, 0, 0, tw, th);
  return trimmed;
}

function keyMagentaQuadrant(
  srcImg: HTMLImageElement,
  col: 0 | 1,
  row: 0 | 1
): HTMLCanvasElement | null {
  const halfW = Math.floor(srcImg.naturalWidth / 2);
  const halfH = Math.floor(srcImg.naturalHeight / 2);
  return keyMagentaRegion(srcImg, col * halfW, row * halfH, halfW, halfH);
}

function loadEscortSprites(): void {
  if (spritesInitialized || typeof Image === 'undefined' || typeof document === 'undefined') return;
  spritesInitialized = true;

  const horizImg = new Image();
  horizImg.onload = () => {
    spriteCache.caravanHoriz[0] = keyMagentaQuadrant(horizImg, 0, 0);
    spriteCache.caravanHoriz[1] = keyMagentaQuadrant(horizImg, 1, 0);
    spriteCache.caravanHoriz[2] = keyMagentaQuadrant(horizImg, 0, 1);
    spriteCache.caravanHoriz[3] = keyMagentaQuadrant(horizImg, 1, 1);
  };
  horizImg.src = escortCaravanHorizUrl;

  const vertImg = new Image();
  vertImg.onload = () => {
    spriteCache.caravanVertDownIntact = keyMagentaQuadrant(vertImg, 0, 0);
    spriteCache.caravanVertUpIntact = keyMagentaQuadrant(vertImg, 1, 0);
    spriteCache.caravanVertDownDamaged = keyMagentaQuadrant(vertImg, 0, 1);
    spriteCache.caravanVertUpDamaged = keyMagentaQuadrant(vertImg, 1, 1);
  };
  vertImg.src = escortCaravanVertUrl;

  const propsImg = new Image();
  propsImg.onload = () => {
    spriteCache.switchLocked = keyMagentaQuadrant(propsImg, 0, 0);
    spriteCache.switchActive = keyMagentaQuadrant(propsImg, 1, 0);
    if (!spriteCache.kingCrown) {
      spriteCache.kingCrown = keyMagentaQuadrant(propsImg, 1, 1);
    }
  };
  propsImg.src = escortPropsSheetUrl;

  const gateImg = new Image();
  gateImg.onload = () => {
    spriteCache.exitPortal = keyMagentaRegion(gateImg, 0, 0, gateImg.naturalWidth, gateImg.naturalHeight);
  };
  gateImg.src = escortRailGateUrl;

  const kingImg = new Image();
  kingImg.onload = () => {
    spriteCache.kingCrown = keyMagentaQuadrant(kingImg, 0, 0);
    spriteCache.kingCapeBlue = keyMagentaQuadrant(kingImg, 1, 0);
    spriteCache.kingCapeRed = keyMagentaQuadrant(kingImg, 0, 1);
    spriteCache.kingPauldrons = keyMagentaQuadrant(kingImg, 1, 1);
  };
  kingImg.src = escortKingRegaliaUrl;

  const minerHelmetImg = new Image();
  minerHelmetImg.onload = () => {
    spriteCache.kingMinerHelmet = keyMagentaRegion(
      minerHelmetImg,
      0,
      0,
      minerHelmetImg.naturalWidth,
      minerHelmetImg.naturalHeight
    );
  };
  minerHelmetImg.src = escortMinerHelmetUrl;
}

function drawFittedSprite(
  ctx: CanvasRenderingContext2D,
  sprite: HTMLCanvasElement,
  cx: number,
  cy: number,
  maxW: number,
  maxH: number,
  flipX = false
): { drawW: number; drawH: number } {
  const aspect = sprite.width / Math.max(1, sprite.height);
  let drawW = maxW;
  let drawH = drawW / aspect;
  if (drawH > maxH) {
    drawH = maxH;
    drawW = drawH * aspect;
  }
  ctx.save();
  ctx.translate(cx, cy);
  if (flipX) ctx.scale(-1, 1);
  ctx.drawImage(sprite, -drawW / 2, -drawH / 2, drawW, drawH);
  ctx.restore();
  return { drawW, drawH };
}

export function drawEscortExitPortal2D(
  ctx: CanvasRenderingContext2D,
  exitTile: GridPoint,
  animTimeMs: number
): void {
  loadEscortSprites();
  const cx = (exitTile.x + 0.5) * TILE_SIZE;
  const cy = (exitTile.y + 0.5) * TILE_SIZE;
  const pulse = 0.78 + 0.22 * Math.sin(animTimeMs * 0.006);

  ctx.save();
  // Subtle left-side track shadow & grounded contact shade beneath the railway gatehouse
  ctx.fillStyle = 'rgba(2, 6, 23, 0.44)';
  ctx.beginPath();
  ctx.roundRect(cx - 28, cy - 39, 76, 80, 8);
  ctx.fill();

  const sprite = spriteCache.exitPortal;
  if (sprite) {
    // Draw strictly grounded railway tunnel gatehouse slightly right of tile center so real rails lead into the dark left arch
    drawFittedSprite(ctx, sprite, cx + 10, cy, 86, 86);

    // Subtle pulsing emerald signal bloom on top of the gatehouse roof beacon
    const signalGrad = ctx.createRadialGradient(cx + 21, cy + 1, 2, cx + 21, cy + 1, 22);
    signalGrad.addColorStop(0, `rgba(52, 211, 153, ${0.42 * pulse})`);
    signalGrad.addColorStop(1, 'rgba(52, 211, 153, 0)');
    ctx.fillStyle = signalGrad;
    ctx.beginPath();
    ctx.arc(cx + 21, cy + 1, 22, 0, Math.PI * 2);
    ctx.fill();

    // Warm amber guide blooms over the north & south gate pier lanterns
    for (const ly of [-26, 26]) {
      const lampGrad = ctx.createRadialGradient(cx - 18, cy + ly, 1, cx - 18, cy + ly, 18);
      lampGrad.addColorStop(0, `rgba(251, 191, 36, ${0.38 * pulse})`);
      lampGrad.addColorStop(1, 'rgba(251, 191, 36, 0)');
      ctx.fillStyle = lampGrad;
      ctx.beginPath();
      ctx.arc(cx - 18, cy + ly, 18, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(cx - 16, cy - 30, 48, 60, 4);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

export function drawEscortSwitchPad2D(
  ctx: CanvasRenderingContext2D,
  sw: EscortSwitchState,
  route: GridPoint[],
  animTimeMs: number
): void {
  loadEscortSprites();
  const cx = (sw.gx + 0.5) * TILE_SIZE;
  const cy = (sw.gy + 0.5) * TILE_SIZE;
  const radiusPx = sw.radiusTiles * TILE_SIZE;
  const pulse = 0.68 + 0.32 * Math.sin(animTimeMs * 0.007);

  const color =
    sw.status === 'active'
      ? '#34d399'
      : sw.status === 'activating'
        ? '#fbbf24'
        : '#fb7185';
  const fill =
    sw.status === 'active'
      ? 'rgba(52, 211, 153, 0.14)'
      : sw.status === 'activating'
        ? 'rgba(251, 191, 36, 0.16)'
        : 'rgba(251, 113, 133, 0.13)';

  // Conduit cable connecting the switch box to the nearest rail lock tile
  if (route.length > 0) {
    let nearest = route[0];
    let bestD = Infinity;
    for (const pt of route) {
      const d = Math.hypot(pt.x - sw.gx, pt.y - sw.gy);
      if (d < bestD) {
        bestD = d;
        nearest = pt;
      }
    }
    ctx.save();
    ctx.strokeStyle = color;
    ctx.globalAlpha = sw.status === 'active' ? 0.65 : 0.35 + 0.22 * pulse;
    ctx.lineWidth = 2.8;
    ctx.setLineDash([7, 6]);
    ctx.lineDashOffset = sw.status === 'active' ? -animTimeMs * 0.04 : 0;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo((nearest.x + 0.5) * TILE_SIZE, cy);
    ctx.lineTo((nearest.x + 0.5) * TILE_SIZE, (nearest.y + 0.5) * TILE_SIZE);
    ctx.stroke();
    ctx.restore();
  }

  ctx.save();
  // Capture zone disk
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(cx, cy, radiusPx, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = color;
  ctx.lineWidth = 1.8;
  ctx.globalAlpha = 0.62 * pulse;
  ctx.setLineDash([6, 5]);
  ctx.beginPath();
  ctx.arc(cx, cy, radiusPx, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Progress arc
  if (sw.progress > 0) {
    ctx.globalAlpha = 0.95;
    ctx.strokeStyle = sw.status === 'active' ? '#6ee7b7' : '#fde047';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy, TILE_SIZE * 0.58, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, sw.progress));
    ctx.stroke();
  }

  // Contact shadow & crafted switch console sprite
  ctx.globalAlpha = 1;
  ctx.fillStyle = 'rgba(2, 6, 23, 0.45)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 12, 18, 7, 0, 0, Math.PI * 2);
  ctx.fill();

  const swSprite = sw.status === 'active' ? spriteCache.switchActive : spriteCache.switchLocked;
  if (swSprite) {
    drawFittedSprite(ctx, swSprite, cx, cy - 6, TILE_SIZE * 1.12, TILE_SIZE * 1.24);
  } else {
    ctx.fillStyle = '#1e293b';
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(cx - 12, cy - 11, 24, 22, 4);
    ctx.fill();
    ctx.stroke();
  }

  // Short crisp label beneath box
  const label =
    sw.status === 'active'
      ? 'ACTIVO'
      : sw.status === 'activating'
        ? `${Math.round(sw.progress * 100)}%`
        : 'PALANCA';
  ctx.font = '800 9px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'top';
  ctx.fillStyle = 'rgba(2, 6, 23, 0.85)';
  ctx.fillRect(cx - 24, cy + 16, 48, 12);
  ctx.fillStyle = color;
  ctx.fillText(label, cx, cy + 17.5);
  ctx.restore();
}

export function drawEscortCaravanAura2D(
  ctx: CanvasRenderingContext2D,
  caravan: EscortCaravanState,
  animTimeMs: number
): void {
  const radiusPx = ESCORT_CARAVAN_RADIUS_TILES * TILE_SIZE;
  const isContested = caravan.escortCount > 0 && caravan.defenderCount > 0;
  const isPushed = caravan.escortCount > 0 && caravan.defenderCount === 0 && !caravan.blockedByBlock;
  const isDefended = caravan.defenderCount > 0 && caravan.escortCount === 0;
  const pulse = 0.72 + 0.28 * Math.sin(animTimeMs * (caravan.blockedByBlock ? 0.012 : 0.005));

  const ringColor = caravan.blockedByBlock
    ? '#f97316'
    : isContested
      ? '#fbbf24'
      : isPushed
        ? '#38bdf8'
        : isDefended
          ? '#fb7185'
          : '#94a3b8';
  const fillColor = caravan.blockedByBlock
    ? 'rgba(249, 115, 22, 0.08)'
    : isContested
      ? 'rgba(251, 191, 36, 0.09)'
      : isPushed
        ? 'rgba(56, 189, 248, 0.09)'
        : isDefended
          ? 'rgba(251, 113, 133, 0.08)'
          : 'rgba(148, 163, 184, 0.05)';

  ctx.save();
  ctx.fillStyle = fillColor;
  ctx.beginPath();
  ctx.arc(caravan.x, caravan.y, radiusPx, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = ringColor;
  ctx.lineWidth = isPushed || isContested ? 2.2 : 1.5;
  ctx.globalAlpha = 0.52 * pulse;
  ctx.setLineDash([8, 6]);
  ctx.beginPath();
  ctx.arc(caravan.x, caravan.y, radiusPx, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

export function drawEscortCaravan2D(
  ctx: CanvasRenderingContext2D,
  caravan: EscortCaravanState,
  animTimeMs: number
): void {
  loadEscortSprites();
  const stage = getEscortCaravanWearStage(caravan.wearHits ?? 0);
  const cx = caravan.x;
  const cy = caravan.y;
  const isHorizontal = caravan.dir === 'left' || caravan.dir === 'right';
  const isStalled = (caravan.stallTimerMs ?? 0) > 0;
  const wobbleY = caravan.speedRatio > 0 ? Math.sin(animTimeMs * 0.018) * 1.0 : 0;
  const tilt = caravan.speedRatio > 0 ? Math.sin(animTimeMs * 0.01) * 0.012 : 0;

  // Pick the best near-zenithal crafted sprite matching orientation & battle wear stage
  let sprite: HTMLCanvasElement | null = null;
  let flipX = false;
  if (isHorizontal) {
    sprite = spriteCache.caravanHoriz[stage] ?? spriteCache.caravanHoriz[0];
    flipX = caravan.dir === 'left';
  } else if (caravan.dir === 'down') {
    sprite = stage >= 2 ? spriteCache.caravanVertDownDamaged : spriteCache.caravanVertDownIntact;
  } else {
    sprite = stage >= 2 ? spriteCache.caravanVertUpDamaged : spriteCache.caravanVertUpIntact;
  }

  ctx.save();
  ctx.translate(cx, cy + wobbleY);

  // Subtle stall/impact warning ring beneath the wagon when slowed by a Defender blast
  if (isStalled) {
    const sp = 0.65 + 0.35 * Math.sin(animTimeMs * 0.018);
    ctx.strokeStyle = `rgba(251, 146, 60, ${0.8 * sp})`;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(0, 2, isHorizontal ? 34 : 26, isHorizontal ? 24 : 33, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Tight near-zenithal ground contact shadow directly underneath wagon footprint
  ctx.fillStyle = 'rgba(2, 6, 23, 0.5)';
  ctx.beginPath();
  ctx.ellipse(0, 6, isHorizontal ? 28 : 20, isHorizontal ? 17 : 26, 0, 0, Math.PI * 2);
  ctx.fill();

  // Subtle golden headlamp bloom facing forward
  if (stage <= 2) {
    const gx = caravan.dir === 'right' ? 28 : caravan.dir === 'left' ? -28 : 0;
    const gy = caravan.dir === 'down' ? 26 : caravan.dir === 'up' ? -26 : 0;
    const lampGrad = ctx.createRadialGradient(gx, gy, 2, gx, gy, 24);
    lampGrad.addColorStop(0, 'rgba(253, 224, 71, 0.36)');
    lampGrad.addColorStop(1, 'rgba(253, 224, 71, 0)');
    ctx.fillStyle = lampGrad;
    ctx.beginPath();
    ctx.arc(gx, gy, 24, 0, Math.PI * 2);
    ctx.fill();
  }

  // Draw the near-zenithal armored wagon sprite matching solid collision footprint
  if (sprite) {
    ctx.save();
    ctx.rotate(tilt);
    if (caravan.hitFlashMs > 0) {
      ctx.filter = 'brightness(1.7) saturate(0.75)';
    } else if (isStalled && Math.floor(animTimeMs / 100) % 2 === 0) {
      ctx.globalAlpha = 0.92;
    }
    const maxW = isHorizontal ? 62 : 48;
    const maxH = isHorizontal ? 48 : 62;
    drawFittedSprite(ctx, sprite, 0, -1, maxW, maxH, flipX);
    ctx.restore();
  } else {
    ctx.fillStyle = '#92400e';
    ctx.strokeStyle = '#0b1020';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(isHorizontal ? -22 : -15, isHorizontal ? -15 : -22, isHorizontal ? 44 : 30, isHorizontal ? 30 : 44, 5);
    ctx.fill();
    ctx.stroke();
  }

  // Animated smoke & embers layered above the real sprite on higher wear stages (no HP bar!)
  if (stage >= 2 || isStalled) {
    const puffCount = stage === 3 ? 4 : isStalled ? 2 : 2;
    for (let i = 0; i < puffCount; i++) {
      const t = (animTimeMs * 0.0012 + i * (1 / puffCount)) % 1;
      const px = (i - (puffCount - 1) / 2) * 8 + Math.sin(t * 6 + i * 2) * 4;
      const py = -8 - t * 24;
      ctx.fillStyle = stage === 3
        ? `rgba(71, 85, 105, ${(1 - t) * 0.56})`
        : isStalled
          ? `rgba(251, 146, 60, ${(1 - t) * 0.38})`
          : `rgba(148, 163, 184, ${(1 - t) * 0.4})`;
      ctx.beginPath();
      ctx.arc(px, py, 3 + t * 6.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (stage === 3) {
    const flicker = 0.5 + 0.5 * Math.sin(animTimeMs * 0.025);
    ctx.fillStyle = flicker > 0.45 ? '#fb923c' : '#fde047';
    ctx.beginPath();
    ctx.arc(6 + Math.sin(animTimeMs * 0.028) * 6, -6 - flicker * 10, 2.4, 0, Math.PI * 2);
    ctx.arc(-8 + Math.cos(animTimeMs * 0.021) * 5, -4 - (1 - flicker) * 9, 2.1, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

/**
 * Classic Bomberman-style floor emblem, coronation light pillar (first 2.6s of Act V),
 * and fluttering team-colored royal cape drawn behind the Act V King.
 */
export function drawEscortKingBack2D(
  ctx: CanvasRenderingContext2D,
  player: PlayerState,
  team: 'alpha' | 'beta',
  actElapsedMs: number,
  animTimeMs: number
): void {
  loadEscortSprites();
  const cx = player.x + player.width * 0.5;
  const footY = player.y + player.height + 2;
  const pulse = 0.8 + 0.2 * Math.sin(animTimeMs * 0.007);
  const accent = team === 'beta' ? '#fb7185' : '#38bdf8';

  ctx.save();
  // Crisp classic royal gold ground medallion beneath the King for instant board legibility
  const aura = ctx.createRadialGradient(cx, footY - 3, 4, cx, footY - 3, 30);
  aura.addColorStop(0, `rgba(251, 191, 36, ${0.38 * pulse})`);
  aura.addColorStop(1, 'rgba(251, 191, 36, 0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.ellipse(cx, footY - 2, 30, 14, 0, 0, Math.PI * 2);
  ctx.fill();

  // Dark outer ring + gold inner ring for classic arcade readability
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 4.5;
  ctx.beginPath();
  ctx.ellipse(cx, footY - 1, 21.5, 9.5, 0, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.ellipse(cx, footY - 1, 21.5, 9.5, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Brief classic golden coronation pillar beam right as Act V starts
  if (actElapsedMs >= 0 && actElapsedMs < 2600) {
    const fade = Math.max(0, 1 - actElapsedMs / 2600);
    const beamW = 28 + (1 - fade) * 18;
    const beamGrad = ctx.createLinearGradient(cx, footY - 120, cx, footY);
    beamGrad.addColorStop(0, 'rgba(254, 240, 138, 0)');
    beamGrad.addColorStop(0.55, `rgba(251, 191, 36, ${0.34 * fade})`);
    beamGrad.addColorStop(1, `rgba(254, 240, 138, ${0.58 * fade})`);
    ctx.fillStyle = beamGrad;
    ctx.fillRect(cx - beamW / 2, footY - 120, beamW, 122);

    ctx.strokeStyle = `rgba(253, 224, 71, ${0.75 * fade})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(cx, footY - 1, 22 + (1 - fade) * 34, 10 + (1 - fade) * 14, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Trailing fluttering royal cape behind the King
  const cape = team === 'beta' ? spriteCache.kingCapeRed : spriteCache.kingCapeBlue;
  const sway = player.isMoving ? Math.sin(animTimeMs * 0.018) * 0.14 : Math.sin(animTimeMs * 0.005) * 0.04;
  const capeOffsetX = player.dir === 'left' ? 5 : player.dir === 'right' ? -5 : 0;
  const capeOffsetY = player.dir === 'up' ? 3 : 6;
  ctx.save();
  ctx.translate(cx + capeOffsetX, player.y + player.height * 0.56 + capeOffsetY);
  ctx.rotate(sway);
  if (cape) {
    drawFittedSprite(ctx, cape, 0, 0, 40, 34);
  } else {
    ctx.fillStyle = team === 'beta' ? '#b91c1c' : '#1d4ed8';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-12, -10);
    ctx.lineTo(12, -10);
    ctx.lineTo(16, 12);
    ctx.lineTo(-16, 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = accent;
    ctx.fillRect(-10, -10, 20, 4);
  }
  ctx.restore();
  ctx.restore();
}

export function drawEscortKingOverlay2D(
  ctx: CanvasRenderingContext2D,
  player: PlayerState,
  hp: number,
  maxHp: number,
  animTimeMs: number
): void {
  loadEscortSprites();
  const cx = player.x + player.width * 0.5;
  const bob = Math.sin(animTimeMs * 0.007) * 1.8;

  ctx.save();
  // Chunky classic golden shoulder pauldrons & collar framing the King's body
  const pauldrons = spriteCache.kingPauldrons;
  if (pauldrons) {
    drawFittedSprite(ctx, pauldrons, cx, player.y + player.height * 0.62, 42, 24);
  } else {
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(cx, player.y + player.height * 0.6, 15.5, Math.PI * 0.14, Math.PI * 0.86, false);
    ctx.stroke();
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(cx, player.y + player.height * 0.6, 15.5, Math.PI * 0.14, Math.PI * 0.86, false);
    ctx.stroke();
  }

  // Crafted royal yellow-gold Miner King Helmet worn squarely over the Bomberman head
  const helmetY = player.y + 4 + bob * 0.35;
  const helmetSprite = spriteCache.kingMinerHelmet;
  if (helmetSprite) {
    // Subtle warm headlamp light cone shining forward in the King's facing direction
    const dirAngle =
      player.dir === 'left'
        ? Math.PI
        : player.dir === 'up'
          ? -Math.PI / 2
          : player.dir === 'down'
            ? Math.PI / 2
            : 0;
    ctx.save();
    ctx.translate(cx, player.y + player.height * 0.4);
    ctx.rotate(dirAngle);
    const beam = ctx.createRadialGradient(14, 0, 2, 14, 0, 62);
    beam.addColorStop(0, 'rgba(254, 240, 138, 0.34)');
    beam.addColorStop(1, 'rgba(254, 240, 138, 0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(8, 0);
    ctx.arc(10, 0, 62, -0.38, 0.38);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    drawFittedSprite(ctx, helmetSprite, cx, helmetY, 37, 30, player.dir === 'left');
  } else {
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, helmetY, 13, Math.PI, 0, false);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(cx, helmetY - 2, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Classic crisp Bomberman HP hearts above the miner helmet with bold dark outline
  const heartCount = Math.max(1, maxHp);
  const gap = 11;
  const startX = cx - ((heartCount - 1) * gap) / 2;
  const heartY = player.y - 18 + bob * 0.4;
  ctx.font = '900 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 3;
  ctx.strokeStyle = '#0f172a';
  for (let i = 0; i < heartCount; i++) {
    const hx = startX + i * gap;
    ctx.strokeText('♥', hx, heartY);
    ctx.fillStyle = i < hp ? '#fbbf24' : '#334155';
    ctx.fillText('♥', hx, heartY);
  }
  ctx.restore();
}

export function drawEscortKingPointer2D(
  ctx: CanvasRenderingContext2D,
  observer: PlayerState,
  king: PlayerState,
  isAllyKing: boolean,
  animTimeMs: number
): void {
  const ox = observer.x + observer.width * 0.5;
  const oy = observer.y + observer.height * 0.5;
  const kx = king.x + king.width * 0.5;
  const ky = king.y + king.height * 0.5;
  const dist = Math.hypot(kx - ox, ky - oy);
  if (dist < TILE_SIZE * 4.8) return;

  const angle = Math.atan2(ky - oy, kx - ox);
  const orbitR = 40 + Math.sin(animTimeMs * 0.008) * 2.5;
  const px = ox + Math.cos(angle) * orbitR;
  const py = oy + Math.sin(angle) * orbitR;

  ctx.save();
  ctx.translate(px, py);
  ctx.rotate(angle);
  ctx.fillStyle = isAllyKing ? '#fbbf24' : '#fb7185';
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(9, 0);
  ctx.lineTo(-6, -6);
  ctx.lineTo(-3, 0);
  ctx.lineTo(-6, 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Tiny classic crown glyph floating upright beside the arrow for instant recognition
  ctx.save();
  ctx.font = '900 10px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 2.8;
  ctx.strokeStyle = '#0f172a';
  const gx = ox + Math.cos(angle) * (orbitR - 14);
  const gy = oy + Math.sin(angle) * (orbitR - 14);
  ctx.strokeText('♛', gx, gy);
  ctx.fillStyle = isAllyKing ? '#fde047' : '#fda4af';
  ctx.fillText('♛', gx, gy);
  ctx.restore();
}
