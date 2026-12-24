import { MAP_PROPS_CATALOG, type MapProp, type MapPropKind } from '../game/mapProps';
import { TILE_SIZE } from '../game/types';

const spriteCache = new Map<MapPropKind, HTMLCanvasElement>();
const dataUrlCache = new Map<MapPropKind, string>();

function px(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string): void {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

function drawPropBitmap(ctx: CanvasRenderingContext2D, kind: MapPropKind): void {
  // Drawn on a 24x24 virtual pixel grid scaled to 32x32 or 48x48 cleanly
  switch (kind) {
    case 'bush': {
      px(ctx, 4, 17, 16, 4, 'rgba(0,0,0,0.28)');
      px(ctx, 4, 11, 16, 8, '#14532d');
      px(ctx, 6, 8, 12, 10, '#166534');
      px(ctx, 5, 10, 6, 5, '#22c55e');
      px(ctx, 11, 7, 6, 6, '#4ade80');
      px(ctx, 13, 12, 5, 4, '#15803d');
      px(ctx, 8, 13, 2, 2, '#f43f5e');
      px(ctx, 15, 10, 2, 2, '#fb7185');
      break;
    }
    case 'flowers': {
      px(ctx, 4, 14, 4, 2, '#15803d');
      px(ctx, 14, 16, 5, 2, '#15803d');
      px(ctx, 9, 10, 3, 2, '#166534');
      px(ctx, 5, 12, 2, 2, '#facc15');
      px(ctx, 4, 11, 1, 1, '#fef08a');
      px(ctx, 15, 13, 3, 3, '#f472b6');
      px(ctx, 16, 14, 1, 1, '#fef08a');
      px(ctx, 10, 8, 2, 2, '#e0f2fe');
      px(ctx, 11, 8, 1, 1, '#38bdf8');
      px(ctx, 10, 17, 2, 2, '#fb923c');
      break;
    }
    case 'mushroom': {
      px(ctx, 5, 17, 13, 3, 'rgba(0,0,0,0.22)');
      px(ctx, 9, 13, 5, 6, '#e7e5e4');
      px(ctx, 10, 13, 2, 5, '#f5f5f4');
      px(ctx, 6, 8, 11, 6, '#dc2626');
      px(ctx, 8, 6, 7, 3, '#ef4444');
      px(ctx, 8, 9, 2, 2, '#fef2f2');
      px(ctx, 13, 8, 2, 2, '#fef2f2');
      px(ctx, 15, 14, 3, 4, '#d6d3d1');
      px(ctx, 14, 11, 5, 4, '#b91c1c');
      px(ctx, 16, 12, 1, 1, '#fee2e2');
      break;
    }
    case 'log': {
      px(ctx, 2, 15, 20, 4, 'rgba(0,0,0,0.25)');
      px(ctx, 3, 11, 18, 6, '#78350f');
      px(ctx, 3, 10, 18, 3, '#92400e');
      px(ctx, 4, 10, 14, 1, '#b45309');
      px(ctx, 19, 11, 3, 5, '#d6a56b');
      px(ctx, 20, 12, 1, 3, '#78350f');
      px(ctx, 7, 10, 3, 2, '#16a34a');
      px(ctx, 12, 11, 2, 2, '#15803d');
      break;
    }
    case 'stump': {
      px(ctx, 5, 17, 14, 4, 'rgba(0,0,0,0.28)');
      px(ctx, 6, 12, 12, 7, '#78350f');
      px(ctx, 5, 17, 3, 2, '#5c280b');
      px(ctx, 16, 17, 3, 2, '#5c280b');
      px(ctx, 7, 12, 2, 6, '#92400e');
      px(ctx, 6, 9, 12, 4, '#d6a56b');
      px(ctx, 8, 10, 8, 2, '#a16207');
      px(ctx, 10, 10, 4, 1, '#78350f');
      px(ctx, 15, 15, 2, 2, '#22c55e');
      break;
    }
    case 'cactus': {
      px(ctx, 7, 18, 10, 3, 'rgba(0,0,0,0.26)');
      px(ctx, 10, 4, 4, 15, '#15803d');
      px(ctx, 11, 4, 2, 15, '#22c55e');
      px(ctx, 6, 9, 4, 3, '#15803d');
      px(ctx, 6, 6, 3, 4, '#22c55e');
      px(ctx, 14, 11, 4, 3, '#15803d');
      px(ctx, 15, 7, 3, 5, '#16a34a');
      px(ctx, 11, 3, 2, 2, '#f472b6');
      break;
    }
    case 'pillar_broken': {
      px(ctx, 5, 18, 14, 3, 'rgba(0,0,0,0.3)');
      px(ctx, 6, 16, 12, 4, '#475569');
      px(ctx, 7, 7, 10, 10, '#64748b');
      px(ctx, 8, 8, 3, 8, '#94a3b8');
      px(ctx, 14, 8, 2, 8, '#334155');
      px(ctx, 7, 5, 4, 3, '#94a3b8');
      px(ctx, 11, 6, 5, 2, '#64748b');
      px(ctx, 15, 18, 3, 2, '#64748b');
      px(ctx, 4, 17, 2, 2, '#94a3b8');
      break;
    }
    case 'cracked_slab': {
      px(ctx, 3, 6, 18, 13, '#475569');
      px(ctx, 4, 7, 16, 11, '#64748b');
      px(ctx, 5, 8, 7, 4, '#94a3b8');
      px(ctx, 11, 7, 1, 5, '#1e293b');
      px(ctx, 10, 11, 4, 1, '#1e293b');
      px(ctx, 13, 12, 2, 5, '#1e293b');
      px(ctx, 5, 13, 4, 1, '#334155');
      break;
    }
    case 'banner': {
      px(ctx, 6, 19, 12, 2, 'rgba(0,0,0,0.28)');
      px(ctx, 11, 3, 2, 17, '#78350f');
      px(ctx, 7, 5, 10, 2, '#d97706');
      px(ctx, 8, 7, 8, 10, '#b91c1c');
      px(ctx, 9, 8, 6, 7, '#ef4444');
      px(ctx, 10, 10, 4, 3, '#facc15');
      px(ctx, 8, 16, 3, 2, '#991b1b');
      px(ctx, 13, 16, 3, 2, '#991b1b');
      break;
    }
    case 'bone_pile': {
      px(ctx, 5, 16, 14, 3, 'rgba(0,0,0,0.2)');
      px(ctx, 6, 13, 11, 2, '#e7e5e4');
      px(ctx, 5, 12, 2, 4, '#d6d3d1');
      px(ctx, 16, 12, 2, 4, '#d6d3d1');
      px(ctx, 10, 9, 6, 5, '#f5f5f4');
      px(ctx, 11, 11, 1, 2, '#1e293b');
      px(ctx, 14, 11, 1, 2, '#1e293b');
      px(ctx, 12, 13, 2, 1, '#a8a29e');
      break;
    }
    case 'coral_shell': {
      px(ctx, 6, 16, 12, 3, 'rgba(0,0,0,0.18)');
      px(ctx, 6, 10, 12, 7, '#fb7185');
      px(ctx, 8, 8, 8, 3, '#fda4af');
      px(ctx, 9, 10, 1, 6, '#e11d48');
      px(ctx, 12, 9, 1, 7, '#e11d48');
      px(ctx, 15, 10, 1, 6, '#e11d48');
      px(ctx, 9, 16, 6, 2, '#fde68a');
      break;
    }
    case 'lantern': {
      px(ctx, 7, 19, 10, 2, 'rgba(0,0,0,0.32)');
      px(ctx, 10, 16, 4, 4, '#334155');
      px(ctx, 11, 9, 2, 8, '#475569');
      px(ctx, 8, 5, 8, 6, '#1e293b');
      px(ctx, 9, 6, 6, 4, '#fbbf24');
      px(ctx, 10, 6, 4, 3, '#fef08a');
      px(ctx, 9, 4, 6, 2, '#334155');
      break;
    }
    case 'brazier': {
      px(ctx, 5, 18, 14, 3, 'rgba(0,0,0,0.35)');
      px(ctx, 7, 14, 10, 5, '#334155');
      px(ctx, 6, 11, 12, 4, '#1e293b');
      px(ctx, 7, 12, 10, 2, '#9a3412');
      px(ctx, 8, 7, 8, 6, '#f97316');
      px(ctx, 9, 5, 6, 6, '#fbbf24');
      px(ctx, 11, 6, 3, 4, '#fef08a');
      break;
    }
    case 'crystal': {
      px(ctx, 6, 18, 12, 3, 'rgba(0,0,0,0.28)');
      px(ctx, 9, 5, 6, 14, '#0284c7');
      px(ctx, 10, 4, 4, 14, '#38bdf8');
      px(ctx, 11, 6, 2, 9, '#e0f2fe');
      px(ctx, 5, 11, 5, 8, '#0369a1');
      px(ctx, 6, 12, 2, 6, '#7dd3fc');
      px(ctx, 14, 12, 4, 7, '#0ea5e9');
      px(ctx, 15, 13, 2, 4, '#bae6fd');
      break;
    }
    case 'lava_vent': {
      px(ctx, 3, 8, 18, 10, '#292524');
      px(ctx, 5, 9, 14, 8, '#44403c');
      px(ctx, 6, 11, 12, 4, '#ea580c');
      px(ctx, 8, 12, 8, 2, '#facc15');
      px(ctx, 10, 12, 4, 2, '#fef9c3');
      px(ctx, 5, 14, 3, 2, '#c2410c');
      break;
    }
    case 'mine_sign': {
      px(ctx, 7, 19, 10, 2, 'rgba(0,0,0,0.28)');
      px(ctx, 11, 10, 2, 10, '#78350f');
      px(ctx, 4, 5, 16, 7, '#92400e');
      px(ctx, 5, 6, 14, 5, '#d97706');
      px(ctx, 7, 8, 10, 1, '#fef08a');
      px(ctx, 14, 7, 3, 3, '#78350f');
      break;
    }
    case 'barrel_deco': {
      px(ctx, 6, 18, 12, 3, 'rgba(0,0,0,0.28)');
      px(ctx, 6, 6, 12, 13, '#92400e');
      px(ctx, 7, 7, 10, 11, '#b45309');
      px(ctx, 8, 7, 3, 11, '#d97706');
      px(ctx, 6, 8, 12, 2, '#334155');
      px(ctx, 6, 15, 12, 2, '#334155');
      px(ctx, 7, 5, 10, 2, '#78350f');
      break;
    }
    case 'crate_small': {
      px(ctx, 5, 18, 14, 3, 'rgba(0,0,0,0.28)');
      px(ctx, 6, 8, 12, 11, '#78350f');
      px(ctx, 7, 9, 10, 9, '#b45309');
      px(ctx, 8, 10, 8, 7, '#d97706');
      px(ctx, 8, 13, 8, 1, '#78350f');
      px(ctx, 11, 10, 2, 7, '#92400e');
      break;
    }
    case 'flag_red': {
      px(ctx, 7, 19, 8, 2, 'rgba(0,0,0,0.28)');
      px(ctx, 8, 3, 2, 17, '#e2e8f0');
      px(ctx, 10, 4, 10, 6, '#e11d48');
      px(ctx, 10, 5, 9, 4, '#fb7185');
      px(ctx, 17, 6, 4, 2, '#f43f5e');
      px(ctx, 7, 2, 4, 2, '#facc15');
      break;
    }
    case 'flag_blue': {
      px(ctx, 7, 19, 8, 2, 'rgba(0,0,0,0.28)');
      px(ctx, 8, 3, 2, 17, '#e2e8f0');
      px(ctx, 10, 4, 10, 6, '#0284c7');
      px(ctx, 10, 5, 9, 4, '#38bdf8');
      px(ctx, 17, 6, 4, 2, '#0ea5e9');
      px(ctx, 7, 2, 4, 2, '#facc15');
      break;
    }
  }
}

export function getPropSprite(kind: MapPropKind): HTMLCanvasElement {
  const existing = spriteCache.get(kind);
  if (existing) return existing;

  const canvas = document.createElement('canvas');
  canvas.width = 24;
  canvas.height = 24;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.imageSmoothingEnabled = false;
    drawPropBitmap(ctx, kind);
  }
  spriteCache.set(kind, canvas);
  return canvas;
}

export function getPropDataUrl(kind: MapPropKind): string {
  const existing = dataUrlCache.get(kind);
  if (existing) return existing;
  const sprite = getPropSprite(kind);
  const url = sprite.toDataURL('image/png');
  dataUrlCache.set(kind, url);
  return url;
}

export function drawMapProps2D(
  ctx: CanvasRenderingContext2D,
  props: readonly MapProp[] | undefined,
  layer: 'ground' | 'low',
  animTimeMs: number
): void {
  if (!props || props.length === 0) return;

  ctx.save();
  ctx.imageSmoothingEnabled = false;

  for (let i = 0; i < props.length; i++) {
    const p = props[i];
    const def = MAP_PROPS_CATALOG[p.kind];
    if (!def || def.layer !== layer) continue;

    const sprite = getPropSprite(p.kind);
    const wx = p.gx * TILE_SIZE;
    const wy = p.gy * TILE_SIZE;

    // Subtle warm/cool atmospheric glow for light props
    if (def.glowColor && def.glowRadiusPx) {
      const pulse = 0.85 + 0.15 * Math.sin(animTimeMs * 0.005 + p.gx * 1.7 + p.gy * 2.3);
      const r = def.glowRadiusPx * pulse;
      const cx = wx + TILE_SIZE * 0.5;
      const cy = wy + TILE_SIZE * 0.45;
      const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, r);
      grad.addColorStop(0, `${def.glowColor}42`);
      grad.addColorStop(0.55, `${def.glowColor}16`);
      grad.addColorStop(1, `${def.glowColor}00`);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    const pad = layer === 'ground' ? 2 : 0;
    const drawSize = TILE_SIZE - pad * 2;
    const flipX = (p.variant ?? 0) % 2 === 1 && p.kind !== 'mine_sign' && p.kind !== 'flag_red' && p.kind !== 'flag_blue';
    const sway =
      p.kind === 'flag_red' || p.kind === 'flag_blue' || p.kind === 'banner'
        ? Math.sin(animTimeMs * 0.006 + p.gx * 0.9) * 1.1
        : 0;

    if (flipX || sway !== 0) {
      ctx.save();
      ctx.translate(wx + TILE_SIZE / 2 + sway * 0.4, wy + TILE_SIZE / 2);
      if (flipX) ctx.scale(-1, 1);
      ctx.drawImage(sprite, -drawSize / 2, -drawSize / 2, drawSize, drawSize);
      ctx.restore();
    } else {
      ctx.drawImage(sprite, wx + pad, wy + pad, drawSize, drawSize);
    }
  }

  ctx.restore();
}
