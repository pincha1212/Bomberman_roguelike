import {
  BombEntity,
  BombStockMap,
  BombVariantId,
  Direction,
  ExplosionCell,
  GridPoint,
  PowerupId,
  PressureTrapKind,
  TileType,
} from './types';

export const BOMB_VARIANT_ORDER: readonly BombVariantId[] = [
  'classic',
  'pierce',
  'cryo',
  'cluster',
  'remote',
] as const;

export const CHAIN_DETONATION_DELAY_MS = 65;

export interface BombVariantSpec {
  id: BombVariantId;
  name: string;
  shortName: string;
  hotkey: string;
  fuseMs: number;
  explosionDurationMs: number;
  rangeBonus: number;
  damage: number;
  pierceBlocks: number;
  cryoNova: boolean;
  cryoFreezeMs: number;
  cryoFuseExtendMs: number;
  clusterCount: number;
  manualTrigger: boolean;
  accentColor: string;
  collarColor: string;
  outerFire: string;
  midFire: string;
  coreFire: string;
  particleColor: string;
  role: string;
  desc: string;
}

export const BOMB_VARIANTS: Record<BombVariantId, BombVariantSpec> = {
  classic: {
    id: 'classic',
    name: 'Clásica Mk-II',
    shortName: 'CLÁSICA',
    hotkey: '1',
    fuseMs: 2400,
    explosionDurationMs: 380,
    rangeBonus: 0,
    damage: 1,
    pierceBlocks: 0,
    cryoNova: false,
    cryoFreezeMs: 0,
    cryoFuseExtendMs: 0,
    clusterCount: 0,
    manualTrigger: false,
    accentColor: '#fbbf24',
    collarColor: '#f59e0b',
    outerFire: '#f97316',
    midFire: '#facc15',
    coreFire: '#fffbeb',
    particleColor: '#fb923c',
    role: 'Equilibrada',
    desc: 'Mecha rápida de 2.4s con cadena escalonada y telegrafía clara.',
  },
  pierce: {
    id: 'pierce',
    name: 'Perforante Taladro',
    shortName: 'PERFORA',
    hotkey: '2',
    fuseMs: 2200,
    explosionDurationMs: 410,
    rangeBonus: 1,
    damage: 2,
    pierceBlocks: 1,
    cryoNova: false,
    cryoFreezeMs: 0,
    cryoFuseExtendMs: 0,
    clusterCount: 0,
    manualTrigger: false,
    accentColor: '#fb7185',
    collarColor: '#e11d48',
    outerFire: '#e11d48',
    midFire: '#fb923c',
    coreFire: '#ffe4e6',
    particleColor: '#f43f5e',
    role: 'Asedio / Blindados',
    desc: 'Atraviesa 1 bloque blando por brazo, +1 alcance y 2 de daño a blindados/jefes.',
  },
  cryo: {
    id: 'cryo',
    name: 'Criogénica Escarcha',
    shortName: 'CRIO',
    hotkey: '3',
    fuseMs: 2100,
    explosionDurationMs: 430,
    rangeBonus: 0,
    damage: 1,
    pierceBlocks: 0,
    cryoNova: true,
    cryoFreezeMs: 2600,
    cryoFuseExtendMs: 1400,
    clusterCount: 0,
    manualTrigger: false,
    accentColor: '#38bdf8',
    collarColor: '#0284c7',
    outerFire: '#0284c7',
    midFire: '#67e8f9',
    coreFire: '#f0f9ff',
    particleColor: '#7dd3fc',
    role: 'Control de Área',
    desc: 'Nova 3x3 que congela enemigos y retrasa mechas cercanas (+1.4s).',
  },
  cluster: {
    id: 'cluster',
    name: 'Racimo Fragmentación',
    shortName: 'RACIMO',
    hotkey: '4',
    fuseMs: 2300,
    explosionDurationMs: 400,
    rangeBonus: 0,
    damage: 1,
    pierceBlocks: 0,
    cryoNova: false,
    cryoFreezeMs: 0,
    cryoFuseExtendMs: 0,
    clusterCount: 4,
    manualTrigger: false,
    accentColor: '#f59e0b',
    collarColor: '#d97706',
    outerFire: '#ea580c',
    midFire: '#fde047',
    coreFire: '#ffffff',
    particleColor: '#facc15',
    role: 'Supresión / Barrido',
    desc: 'Libera hasta 4 sub-bombas rápidas alrededor tras detonar.',
  },
  remote: {
    id: 'remote',
    name: 'Remota C4 Táctica',
    shortName: 'REMOTA',
    hotkey: '5',
    fuseMs: 12000,
    explosionDurationMs: 390,
    rangeBonus: 0,
    damage: 1,
    pierceBlocks: 0,
    cryoNova: false,
    cryoFreezeMs: 0,
    cryoFuseExtendMs: 0,
    clusterCount: 0,
    manualTrigger: true,
    accentColor: '#34d399',
    collarColor: '#059669',
    outerFire: '#10b981',
    midFire: '#6ee7b7',
    coreFire: '#ecfdf5',
    particleColor: '#34d399',
    role: 'Trampa / Precisión',
    desc: 'Espera tu señal [R / F] para detonar en el instante exacto.',
  },
};

export function createInitialBombStock(): BombStockMap {
  return {
    classic: Number.POSITIVE_INFINITY,
    pierce: 0,
    cryo: 0,
    cluster: 0,
    remote: 0,
  };
}

export function normalizeBombStock(raw?: Partial<Record<BombVariantId, number>> | null): BombStockMap {
  const base = createInitialBombStock();
  if (!raw) return base;
  for (const id of BOMB_VARIANT_ORDER) {
    if (id === 'classic') {
      base.classic = Number.POSITIVE_INFINITY;
      continue;
    }
    const val = raw[id];
    if (typeof val === 'number' && Number.isFinite(val)) {
      base[id] = Math.max(0, Math.min(99, Math.floor(val)));
    }
  }
  return base;
}

export function getBombAmmoCount(stock: BombStockMap, variant: BombVariantId): number {
  if (variant === 'classic') return Number.POSITIVE_INFINITY;
  return Math.max(0, stock[variant] ?? 0);
}

export function hasBombAmmo(stock: BombStockMap, variant: BombVariantId): boolean {
  return variant === 'classic' || getBombAmmoCount(stock, variant) > 0;
}

export function consumeBombAmmo(stock: BombStockMap, variant: BombVariantId): boolean {
  if (variant === 'classic') return true;
  const current = stock[variant] ?? 0;
  if (current <= 0) return false;
  stock[variant] = current - 1;
  return true;
}

export function addBombAmmo(stock: BombStockMap, variant: BombVariantId, amount: number): number {
  if (variant === 'classic') return Number.POSITIVE_INFINITY;
  const next = Math.min(12, Math.max(0, (stock[variant] ?? 0) + Math.max(0, Math.floor(amount))));
  stock[variant] = next;
  return next;
}

export function cycleActiveBombVariant(
  stock: BombStockMap,
  current: BombVariantId,
  step = 1
): BombVariantId {
  const idx = BOMB_VARIANT_ORDER.indexOf(current);
  const start = idx >= 0 ? idx : 0;
  const len = BOMB_VARIANT_ORDER.length;
  for (let offset = 1; offset <= len; offset++) {
    const candIdx = (((start + offset * step) % len) + len) % len;
    const candidate = BOMB_VARIANT_ORDER[candIdx];
    if (hasBombAmmo(stock, candidate)) {
      return candidate;
    }
  }
  return 'classic';
}

export function powerupIdToBombPack(powerupId: PowerupId): { variant: BombVariantId; amount: number } | null {
  switch (powerupId) {
    case 'BOMB_PACK_PIERCE':
      return { variant: 'pierce', amount: 2 };
    case 'BOMB_PACK_CRYO':
      return { variant: 'cryo', amount: 2 };
    case 'BOMB_PACK_CLUSTER':
      return { variant: 'cluster', amount: 2 };
    case 'BOMB_PACK_REMOTE':
      return { variant: 'remote', amount: 2 };
    default:
      return null;
  }
}

export function getEffectiveBombRange(baseRange: number, variant: BombVariantId): number {
  const spec = BOMB_VARIANTS[variant] ?? BOMB_VARIANTS.classic;
  return Math.max(1, baseRange + spec.rangeBonus);
}

export function resolveBombRangeWithBoost(
  baseRange: number,
  variant: BombVariantId,
  geyserBoosted = false
): number {
  return getEffectiveBombRange(baseRange, variant) + (geyserBoosted ? 1 : 0);
}

export type BombTrapSynergy =
  | 'overload_spikes'
  | 'freeze_spikes'
  | 'thermal_shock'
  | 'boost_blast'
  | 'cryo_vines'
  | 'glacial_slide'
  | 'magnetic_overload'
  | 'fog_disperse'
  | 'turret_override'
  | 'none';

/**
 * Pure elemental interaction matrix between detonating bomb variants and floor pressure traps.
 */
export function resolveBombTrapSynergy(
  bombVariant: BombVariantId,
  trapKind: PressureTrapKind
): BombTrapSynergy {
  if (trapKind === 'spikes') {
    if (bombVariant === 'cryo') return 'freeze_spikes';
    if (bombVariant === 'pierce' || bombVariant === 'cluster') return 'overload_spikes';
    return 'none';
  }
  if (trapKind === 'frost') {
    return bombVariant === 'cryo' ? 'none' : 'thermal_shock';
  }
  if (trapKind === 'boost') {
    return 'boost_blast';
  }
  if (trapKind === 'snare_vines' && bombVariant === 'cryo') {
    return 'cryo_vines';
  }
  if (trapKind === 'ice_slide' && bombVariant === 'cryo') {
    return 'glacial_slide';
  }
  if (trapKind === 'magnet_field' && (bombVariant === 'pierce' || bombVariant === 'cluster')) {
    return 'magnetic_overload';
  }
  if (trapKind === 'fog_emitter' && bombVariant !== 'cryo') {
    return 'fog_disperse';
  }
  if (trapKind === 'turret' && bombVariant === 'remote') {
    return 'turret_override';
  }
  return 'none';
}

export interface ChainSlowMoSpec {
  timeScale: number;
  durationMs: number;
  hitstopMs: number;
  bonusScore: number;
}

/**
 * Micro slow-mo and escalating bonus spec for staggered chain detonations.
 */
export function getChainSlowMoSpec(chainDepth: number): ChainSlowMoSpec {
  const depth = Math.max(0, Math.floor(chainDepth));
  if (depth <= 0) {
    return { timeScale: 1, durationMs: 0, hitstopMs: 0, bonusScore: 0 };
  }
  const clamped = Math.min(6, depth);
  const timeScale = Math.max(0.46, 0.72 - (clamped - 1) * 0.05);
  const durationMs = Math.min(260, 110 + (clamped - 1) * 28);
  const hitstopMs = Math.min(58, 32 + (clamped - 1) * 5);
  const bonusScore = clamped * 45;
  return { timeScale, durationMs, hitstopMs, bonusScore };
}

export function isThermalShockBombPair(
  detonatingVariant: BombVariantId,
  otherBombVariant: BombVariantId
): boolean {
  return detonatingVariant !== 'cryo' && otherBombVariant === 'cryo';
}

export function computeBombExplosionCells(
  tiles: TileType[][],
  originGx: number,
  originGy: number,
  range: number,
  variant: BombVariantId = 'classic',
  options: { solidPropKeys?: ReadonlySet<string> } = {}
): ExplosionCell[] {
  const height = tiles.length;
  const width = tiles[0]?.length ?? 0;
  const spec = BOMB_VARIANTS[variant] ?? BOMB_VARIANTS.classic;
  const solidPropKeys = options.solidPropKeys;
  const cells: ExplosionCell[] = [{ gx: originGx, gy: originGy, isCenter: true }];
  const seen = new Set<string>([`${originGx},${originGy}`]);

  const pushCell = (cell: ExplosionCell) => {
    const k = `${cell.gx},${cell.gy}`;
    if (seen.has(k)) return;
    seen.add(k);
    cells.push(cell);
  };

  if (spec.cryoNova) {
    // 3x3 Cryo Nova around center (stops at solid WALL, hits soft BLOCKs/solid props on perimeter)
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (dx === 0 && dy === 0) continue;
        const gx = originGx + dx;
        const gy = originGy + dy;
        if (gx < 0 || gy < 0 || gx >= width || gy >= height) continue;
        if (tiles[gy][gx] === TileType.WALL) continue;
        const dir: Direction | undefined =
          dx === 0 ? (dy < 0 ? 'up' : 'down') : dy === 0 ? (dx < 0 ? 'left' : 'right') : undefined;
        pushCell({ gx, gy, isCenter: false, dir, isTip: Math.abs(dx) + Math.abs(dy) === 1 && range <= 1 });
      }
    }
  }

  const cardinalDirs: Array<{ dx: number; dy: number; dir: Direction }> = [
    { dx: 0, dy: -1, dir: 'up' },
    { dx: 0, dy: 1, dir: 'down' },
    { dx: -1, dy: 0, dir: 'left' },
    { dx: 1, dy: 0, dir: 'right' },
  ];

  const effectiveCardinalRange = spec.cryoNova ? Math.min(2, Math.max(1, range)) : Math.max(1, range);

  for (const { dx, dy, dir } of cardinalDirs) {
    let blocksPierced = 0;
    const armCells: ExplosionCell[] = [];
    for (let step = 1; step <= effectiveCardinalRange; step++) {
      const gx = originGx + dx * step;
      const gy = originGy + dy * step;
      if (gx < 0 || gy < 0 || gx >= width || gy >= height) break;
      const tile = tiles[gy][gx];
      if (tile === TileType.WALL) break;

      const cell: ExplosionCell = { gx, gy, isCenter: false, dir, isTip: false };
      armCells.push(cell);

      const isSolidProp = Boolean(solidPropKeys?.has(`${gx},${gy}`));
      if (tile === TileType.BLOCK || isSolidProp) {
        if (blocksPierced < spec.pierceBlocks) {
          blocksPierced += 1;
          continue;
        }
        break;
      }
    }
    if (armCells.length > 0) {
      armCells[armCells.length - 1].isTip = true;
      for (const c of armCells) {
        pushCell(c);
      }
    }
  }

  return cells;
}

export function findClusterScatterTiles(
  tiles: TileType[][],
  originGx: number,
  originGy: number,
  bombs: BombEntity[],
  count = 4,
  rng: () => number = Math.random,
  solidPropKeys?: ReadonlySet<string>
): GridPoint[] {
  const height = tiles.length;
  const width = tiles[0]?.length ?? 0;
  if (width === 0 || height === 0 || count <= 0) return [];

  const occupied = new Set<string>();
  occupied.add(`${originGx},${originGy}`);
  for (const b of bombs) {
    if (b.state !== 'CARRIED') {
      occupied.add(`${b.gx},${b.gy}`);
      if (b.targetGx !== undefined && b.targetGy !== undefined) {
        occupied.add(`${b.targetGx},${b.targetGy}`);
      }
    }
  }

  const offsets: Array<[number, number]> = [
    [2, 0], [-2, 0], [0, 2], [0, -2],
    [1, 1], [-1, 1], [1, -1], [-1, -1],
    [2, 1], [-2, 1], [2, -1], [-2, -1],
    [1, 2], [-1, 2], [1, -2], [-1, -2],
    [1, 0], [-1, 0], [0, 1], [0, -1],
  ];

  // Lightly shuffle within ring tiers so cluster patterns feel lively while staying crisp
  const primary: GridPoint[] = [];
  const fallback: GridPoint[] = [];
  for (const [ox, oy] of offsets) {
    const gx = originGx + ox;
    const gy = originGy + oy;
    if (gx <= 0 || gy <= 0 || gx >= width - 1 || gy >= height - 1) continue;
    if (tiles[gy]?.[gx] !== TileType.EMPTY) continue;
    if (occupied.has(`${gx},${gy}`) || solidPropKeys?.has(`${gx},${gy}`)) continue;
    const dist = Math.abs(ox) + Math.abs(oy);
    if (dist === 2 || dist === 3) {
      primary.push({ x: gx, y: gy });
    } else {
      fallback.push({ x: gx, y: gy });
    }
  }

  const shuffle = (arr: GridPoint[]) => {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
  };
  shuffle(primary);
  shuffle(fallback);

  const combined = [...primary, ...fallback];
  return combined.slice(0, count);
}

export function shouldTriggerChainOnBomb(
  detonatingVariant: BombVariantId,
  otherBomb: BombEntity
): 'detonate' | 'freeze' | 'ignore' {
  if (otherBomb.state === 'CARRIED' || otherBomb.state === 'THROWN') {
    return 'ignore';
  }
  if (detonatingVariant === 'cryo') {
    return 'freeze';
  }
  return 'detonate';
}

export function getChainCascadeDelayMs(chainDepth: number): number {
  return Math.max(45, CHAIN_DETONATION_DELAY_MS - Math.min(20, chainDepth * 4));
}

export function countPlayerOwnedBombs(
  bombs: ReadonlyArray<Pick<BombEntity, 'owner' | 'ownerPlayerId' | 'isSubMunition' | 'manualTrigger' | 'state'>>,
  playerId: string
): { activeCount: number; remoteCount: number } {
  let activeCount = 0;
  let remoteCount = 0;
  for (let i = 0; i < bombs.length; i++) {
    const b = bombs[i];
    if (b.owner !== 'player') continue;
    if ((b.ownerPlayerId ?? 'p1') !== playerId) continue;
    if (!b.isSubMunition) {
      activeCount += 1;
    }
    if (b.manualTrigger && b.state !== 'CARRIED') {
      remoteCount += 1;
    }
  }
  return { activeCount, remoteCount };
}

