import vfxSmokeDustSheetUrl from '../assets/images/vfx_smoke_dust_sheet_1798660449849.jpg';
import vfxSparksFlashesSheetUrl from '../assets/images/vfx_sparks_flashes_sheet_1798660449445.jpg';
import vfxRingsDebrisSheetUrl from '../assets/images/vfx_rings_debris_sheet_1798660449832.jpg';
import { computeInsetQuadRect } from './spriteManifest';
import {
  SMOKE_SEQUENCE_ROLES,
  VFX_SPRITE_CELL_MAP,
  VFX_SPRITE_ROLES,
  parseVfxColor,
  resolveSmokeFrameIndex,
  type VfxSheetId,
  type VfxSpriteRole,
  type VfxSpriteSpec,
  type VfxTintMode,
} from './vfxSpriteManifest';

export {
  SMOKE_SEQUENCE_ROLES,
  VFX_SPRITE_CELL_MAP,
  VFX_SPRITE_ROLES,
  parseVfxColor,
  resolveSmokeFrameIndex,
  type VfxSheetId,
  type VfxSpriteRole,
  type VfxSpriteSpec,
  type VfxTintMode,
};

const baseCanvases: Partial<Record<VfxSpriteRole, HTMLCanvasElement>> = {};
const tintedCache = new Map<string, HTMLCanvasElement>();
const MAX_TINTED_CACHE = 256;
let initStarted = false;
let readyCount = 0;

function keyMagentaSheet(img: HTMLImageElement): HTMLCanvasElement | null {
  const W = img.naturalWidth;
  const H = img.naturalHeight;
  if (!W || !H || typeof document === 'undefined') return null;

  const oc = document.createElement('canvas');
  oc.width = W;
  oc.height = H;
  const octx = oc.getContext('2d', { willReadFrequently: true });
  if (!octx) return null;
  octx.drawImage(img, 0, 0);

  const imgData = octx.getImageData(0, 0, W, H);
  const d = imgData.data;
  const total = W * H;

  // Seed flood-fill from ALL pure magenta pixels so hollow interiors (ring, bubble, swirl) key cleanly
  const isBg = new Uint8Array(total);
  const queue = new Int32Array(total);
  let head = 0;
  let tail = 0;

  for (let i = 0; i < total; i++) {
    const pi = i << 2;
    const r = d[pi];
    const g = d[pi + 1];
    const b = d[pi + 2];
    if (r >= 190 && b >= 190 && g <= 85 && r - g >= 95 && b - g >= 95) {
      isBg[i] = 1;
      queue[tail++] = i;
    }
  }

  const matchesExpand = (pi: number): boolean => {
    const r = d[pi];
    const g = d[pi + 1];
    const b = d[pi + 2];
    return r > 110 && b > 110 && g < 115 && r - g > 48 && b - g > 48 && Math.abs(r - b) < 92;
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

  // Two-pass magenta fringe cleanup & despill along borders touching transparency
  const toClear: number[] = [];
  for (let pass = 0; pass < 2; pass++) {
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
        if (r > g + 30 && b > g + 30 && Math.abs(r - b) < 88 && g < 120) {
          toClear.push(idx);
        } else if (r > g + 18 && b > g + 18 && r < 220 && b < 220) {
          // Neutralize subtle magenta halo on white/gray pixels
          const avg = Math.round((g + Math.min(r, b)) * 0.5);
          d[pi] = avg;
          d[pi + 2] = avg;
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

function cropAndCenterSprite(
  sheet: HTMLCanvasElement,
  rx: number,
  ry: number,
  rw: number,
  rh: number,
  bakeSize: number
): HTMLCanvasElement | null {
  const ctx = sheet.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;

  const cx = Math.max(0, Math.floor(rx));
  const cy = Math.max(0, Math.floor(ry));
  const cw = Math.max(1, Math.min(sheet.width - cx, Math.ceil(rw)));
  const ch = Math.max(1, Math.min(sheet.height - cy, Math.ceil(rh)));
  const d = ctx.getImageData(cx, cy, cw, ch).data;

  let minX = cw;
  let minY = ch;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < ch; y++) {
    const rowOff = y * cw;
    for (let x = 0; x < cw; x++) {
      if (d[((rowOff + x) << 2) + 3] > 20) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  if (maxX < minX || maxY < minY) return null;

  const bw = maxX - minX + 1;
  const bh = maxY - minY + 1;
  const pad = 2;
  const maxDraw = Math.max(1, bakeSize - pad * 2);
  const scale = Math.min(maxDraw / bw, maxDraw / bh);
  const dw = Math.max(1, Math.round(bw * scale));
  const dh = Math.max(1, Math.round(bh * scale));
  const dx = Math.round((bakeSize - dw) * 0.5);
  const dy = Math.round((bakeSize - dh) * 0.5);

  const out = document.createElement('canvas');
  out.width = bakeSize;
  out.height = bakeSize;
  const octx = out.getContext('2d');
  if (!octx) return null;
  octx.imageSmoothingEnabled = false;
  octx.drawImage(sheet, cx + minX, cy + minY, bw, bh, dx, dy, dw, dh);
  return out;
}

function bakeSheet(sheetId: VfxSheetId, img: HTMLImageElement): void {
  try {
    const keyed = keyMagentaSheet(img);
    if (!keyed) return;

    let bakedAny = false;
    for (const role of VFX_SPRITE_ROLES) {
      const spec = VFX_SPRITE_CELL_MAP[role];
      if (spec.sheet !== sheetId) continue;
      const rect = computeInsetQuadRect(
        keyed.width,
        keyed.height,
        spec.cell.col,
        spec.cell.row,
        spec.insetRatio ?? 0.03
      );
      const baked = cropAndCenterSprite(keyed, rect.x, rect.y, rect.w, rect.h, spec.bakeSize);
      if (baked) {
        baseCanvases[role] = baked;
        bakedAny = true;
      }
    }
    if (bakedAny) {
      readyCount += 1;
      tintedCache.clear();
    }
  } catch {
    // Ignore decode errors
  }
}

export function ensureVfxSpritesLoaded(): void {
  if (initStarted || typeof Image === 'undefined') return;
  initStarted = true;

  const sources: ReadonlyArray<{ id: VfxSheetId; url: string }> = [
    { id: 'smoke', url: vfxSmokeDustSheetUrl },
    { id: 'sparks', url: vfxSparksFlashesSheetUrl },
    { id: 'rings', url: vfxRingsDebrisSheetUrl },
  ];

  for (const src of sources) {
    const img = new Image();
    img.onload = () => bakeSheet(src.id, img);
    img.src = src.url;
    if (img.complete && img.naturalWidth > 0) {
      bakeSheet(src.id, img);
    }
  }
}

export function areVfxSpritesReady(): boolean {
  ensureVfxSpritesLoaded();
  return readyCount >= 3;
}

export function getVfxBaseSprite(role: VfxSpriteRole): HTMLCanvasElement | null {
  ensureVfxSpritesLoaded();
  return baseCanvases[role] ?? null;
}

export function getTintedVfxSprite(role: VfxSpriteRole, colorHex: string): HTMLCanvasElement | null {
  const base = getVfxBaseSprite(role);
  if (!base) return null;

  const normalized = colorHex.trim().toLowerCase();
  if (normalized === '#fff' || normalized === '#ffffff') {
    return base;
  }

  const key = `${role}|${normalized}`;
  const cached = tintedCache.get(key);
  if (cached) return cached;

  const spec = VFX_SPRITE_CELL_MAP[role];
  const [tr, tg, tb] = parseVfxColor(normalized);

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
      const lum = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255;

      if (spec.tintMode === 'emissive') {
        if (lum < 0.24) {
          // Crisp dark pixel outline tinted very subtly toward base hue
          d[i] = Math.round(d[i] * 0.65 + tr * 0.12);
          d[i + 1] = Math.round(d[i + 1] * 0.65 + tg * 0.12);
          d[i + 2] = Math.round(d[i + 2] * 0.65 + tb * 0.12);
        } else if (lum > 0.90) {
          // Hot white core with a soft hint of the tint color
          const hotMix = Math.min(0.75, (lum - 0.90) * 6.5);
          d[i] = Math.round(tr + (255 - tr) * hotMix);
          d[i + 1] = Math.round(tg + (255 - tg) * hotMix);
          d[i + 2] = Math.round(tb + (255 - tb) * hotMix);
        } else {
          // Midtone luminance drives saturation of target tint
          const shade = 0.58 + lum * 0.48;
          d[i] = Math.min(255, Math.round(tr * shade));
          d[i + 1] = Math.min(255, Math.round(tg * shade));
          d[i + 2] = Math.min(255, Math.round(tb * shade));
        }
      } else {
        // Shaded multiplicative tint preserves crisp dark outlines & soft pixel shading
        const mult = lum < 0.24 ? lum : Math.min(1, lum * 1.06);
        d[i] = Math.min(255, Math.round(tr * mult));
        d[i + 1] = Math.min(255, Math.round(tg * mult));
        d[i + 2] = Math.min(255, Math.round(tb * mult));
      }
    }

    ctx.putImageData(imgData, 0, 0);

    if (tintedCache.size >= MAX_TINTED_CACHE) {
      const oldestKey = tintedCache.keys().next().value;
      if (oldestKey !== undefined) {
        tintedCache.delete(oldestKey);
      }
    }
    tintedCache.set(key, out);
    return out;
  } catch {
    return base;
  }
}

export function drawVfxSmokeSprite(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  sizePx: number,
  progress: number,
  colorHex: string,
  alpha = 1
): boolean {
  const role = SMOKE_SEQUENCE_ROLES[resolveSmokeFrameIndex(progress)];
  const sprite = getTintedVfxSprite(role, colorHex);
  if (!sprite) return false;
  const s = Math.max(4, sizePx);
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.drawImage(sprite, Math.round(x - s * 0.5), Math.round(y - s * 0.5), Math.round(s), Math.round(s));
  ctx.restore();
  return true;
}

export function drawVfxRingSprite(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radiusPx: number,
  colorHex: string,
  alpha = 1,
  scaleY = 1,
  rotRad = 0
): boolean {
  const sprite = getTintedVfxSprite('shockwave_ring', colorHex);
  if (!sprite) return false;
  const diameter = Math.max(8, radiusPx * 2);
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.translate(x, y);
  if (rotRad !== 0) ctx.rotate(rotRad);
  if (scaleY !== 1) ctx.scale(1, scaleY);
  ctx.drawImage(sprite, -diameter * 0.5, -diameter * 0.5, diameter, diameter);
  ctx.restore();
  return true;
}

export function drawVfxSparkSprite(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  lengthPx: number,
  angleRad: number,
  colorHex: string,
  alpha = 1
): boolean {
  const sprite = getTintedVfxSprite('spark_streak', colorHex);
  if (!sprite) return false;
  const drawW = Math.max(8, lengthPx * 1.9);
  const drawH = Math.max(6, lengthPx * 1.15);
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.translate(x, y);
  ctx.rotate(angleRad);
  ctx.drawImage(sprite, -drawW * 0.65, -drawH * 0.5, drawW, drawH);
  ctx.restore();
  return true;
}

export function drawVfxEmberSprite(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  sizePx: number,
  colorHex: string,
  alpha = 1,
  rotRad = 0
): boolean {
  const sprite = getTintedVfxSprite('ember_diamond', colorHex);
  if (!sprite) return false;
  const s = Math.max(5, sizePx);
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.translate(x, y);
  if (rotRad !== 0) ctx.rotate(rotRad);
  ctx.drawImage(sprite, -s * 0.5, -s * 0.5, s, s);
  ctx.restore();
  return true;
}

export function drawVfxFlashSprite(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  sizePx: number,
  colorHex: string,
  alpha = 1,
  rotRad = 0
): boolean {
  const sprite = getTintedVfxSprite('flash_starburst', colorHex);
  if (!sprite) return false;
  const s = Math.max(6, sizePx);
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.translate(x, y);
  if (rotRad !== 0) ctx.rotate(rotRad);
  ctx.drawImage(sprite, -s * 0.5, -s * 0.5, s, s);
  ctx.restore();
  return true;
}

export function drawVfxStarSprite(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  sizePx: number,
  colorHex: string,
  alpha = 1,
  rotRad = 0
): boolean {
  const sprite = getTintedVfxSprite('star_dizzy', colorHex);
  if (!sprite) return false;
  const s = Math.max(6, sizePx);
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.translate(x, y);
  if (rotRad !== 0) ctx.rotate(rotRad);
  ctx.drawImage(sprite, -s * 0.5, -s * 0.5, s, s);
  ctx.restore();
  return true;
}

export function drawVfxDebrisSprite(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  sizePx: number,
  colorHex: string,
  alpha = 1,
  rotRad = 0,
  useSplinter = false
): boolean {
  const sprite = getTintedVfxSprite(useSplinter ? 'debris_splinter' : 'debris_chunk', colorHex);
  if (!sprite) return false;
  const s = Math.max(7, sizePx);
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.translate(x, y);
  if (rotRad !== 0) ctx.rotate(rotRad);
  ctx.drawImage(sprite, -s * 0.5, -s * 0.5, s, s);
  ctx.restore();
  return true;
}

export function drawVfxBubbleSprite(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  sizePx: number,
  colorHex: string,
  alpha = 1
): boolean {
  const sprite = getTintedVfxSprite('bubble_ring', colorHex);
  if (!sprite) return false;
  const s = Math.max(5, sizePx);
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.drawImage(sprite, Math.round(x - s * 0.5), Math.round(y - s * 0.5), Math.round(s), Math.round(s));
  ctx.restore();
  return true;
}

/**
 * Draws a crisp pixel-art burst particle (used for former 'square' burst pool entries).
 * Alternates between diamond motes and starburst flashes for cohesive arcade flair.
 */
export function drawVfxBurstSprite(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  sizePx: number,
  colorHex: string,
  alpha = 1,
  variantIndex = 0,
  rotRad = 0
): boolean {
  const role: VfxSpriteRole =
    variantIndex % 3 === 0 ? 'flash_starburst' : variantIndex % 3 === 1 ? 'ember_diamond' : 'star_dizzy';
  const sprite = getTintedVfxSprite(role, colorHex);
  if (!sprite) return false;
  const s = Math.max(6, sizePx);
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.translate(x, y);
  if (rotRad !== 0) ctx.rotate(rotRad);
  ctx.drawImage(sprite, -s * 0.5, -s * 0.5, s, s);
  ctx.restore();
  return true;
}

ensureVfxSpritesLoaded();
