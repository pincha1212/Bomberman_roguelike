import type {
  BombEntity,
  CharacterId,
  CharacterSkinId,
  Direction,
  FloorLevel,
  GridPoint,
  PlayerControlSlot,
  PressureTrap,
  PressureTrapKind,
  TeamId,
  TileType,
} from './types';
import { TILE_SIZE } from './types';

export type LegacyNonLethalTrapKind = 'frost' | 'boost' | 'spikes';

export type NewTacticalTrapKind =
  | 'crumble_floor'
  | 'push_plate'
  | 'shock_tile'
  | 'gravity_well'
  | 'turntable'
  | 'swap_portal'
  | 'ice_slide'
  | 'fog_emitter'
  | 'turret'
  | 'magnet_field'
  | 'snare_vines'
  | 'decoy_clone'
  | 'silence_field'
  | 'rift_portal'
  | 'spell_mage';

export type ActivePressureTrapKind = LegacyNonLethalTrapKind | NewTacticalTrapKind;

export const LEGACY_PRESSURE_TRAP_KINDS: readonly LegacyNonLethalTrapKind[] = [
  'boost',
  'frost',
  'spikes',
] as const;

export const NEW_TACTICAL_TRAP_KINDS: readonly NewTacticalTrapKind[] = [
  'crumble_floor',
  'push_plate',
  'shock_tile',
  'gravity_well',
  'turntable',
  'swap_portal',
  'ice_slide',
  'fog_emitter',
  'turret',
  'magnet_field',
  'snare_vines',
  'decoy_clone',
  'silence_field',
  'rift_portal',
  'spell_mage',
] as const;

export const ALL_PRESSURE_TRAP_KINDS: readonly ActivePressureTrapKind[] = [
  ...LEGACY_PRESSURE_TRAP_KINDS,
  ...NEW_TACTICAL_TRAP_KINDS,
] as const;

const VALID_TRAP_KIND_SET = new Set<string>(ALL_PRESSURE_TRAP_KINDS);

export const MAGE_SPELL_KINDS: readonly ActivePressureTrapKind[] = [
  'snare_vines',
  'frost',
  'shock_tile',
  'silence_field',
  'fog_emitter',
  'gravity_well',
  'crumble_floor',
  'rift_portal',
] as const;

export const DEFAULT_MAGE_SPELL_KIND: ActivePressureTrapKind = 'snare_vines';

export const MAGE_DEATH_ANIM_MS = 750;
export const MAGE_RECOIL_ANIM_MS = 280;

export interface MageSpellPalette {
  robeDark: string;
  robe: string;
  robeLight: string;
  trimDark: string;
  trim: string;
  eyes: string;
  orb: string;
  orbLight: string;
}

export const MAGE_SPELL_PALETTES: Record<string, MageSpellPalette> = {
  snare_vines: {
    robeDark: '#14502b',
    robe: '#228044',
    robeLight: '#4ade80',
    trimDark: '#759436',
    trim: '#b4d464',
    eyes: '#fef08a',
    orb: '#4ade80',
    orbLight: '#bbf7d0',
  },
  frost: {
    robeDark: '#1c4f82',
    robe: '#2f7ec4',
    robeLight: '#7dd3fc',
    trimDark: '#93c5fd',
    trim: '#e0f2fe',
    eyes: '#e0f2fe',
    orb: '#38bdf8',
    orbLight: '#f0f9ff',
  },
  shock_tile: {
    robeDark: '#152447',
    robe: '#243b6b',
    robeLight: '#466ab0',
    trimDark: '#ca8a04',
    trim: '#facc15',
    eyes: '#fef08a',
    orb: '#fde047',
    orbLight: '#fef9c3',
  },
  silence_field: {
    robeDark: '#39154f',
    robe: '#5b2578',
    robeLight: '#9333ea',
    trimDark: '#c026d3',
    trim: '#f0abfc',
    eyes: '#f5d0fe',
    orb: '#e879f9',
    orbLight: '#fdf4ff',
  },
  fog_emitter: {
    robeDark: '#283344',
    robe: '#475569',
    robeLight: '#7e8fa6',
    trimDark: '#64748b',
    trim: '#cbd5e1',
    eyes: '#e2e8f0',
    orb: '#cbd5e1',
    orbLight: '#f8fafc',
  },
  gravity_well: {
    robeDark: '#2e1065',
    robe: '#4c1d95',
    robeLight: '#7c3aed',
    trimDark: '#7e22ce',
    trim: '#c4b5fd',
    eyes: '#e9d5ff',
    orb: '#a855f7',
    orbLight: '#f3e8ff',
  },
  crumble_floor: {
    robeDark: '#542f12',
    robe: '#854d22',
    robeLight: '#b46e32',
    trimDark: '#b45309',
    trim: '#f5b841',
    eyes: '#fde68a',
    orb: '#f59e0b',
    orbLight: '#fef3c7',
  },
  rift_portal: {
    robeDark: '#0c0e28',
    robe: '#171a42',
    robeLight: '#313878',
    trimDark: '#0891b2',
    trim: '#22d3ee',
    eyes: '#67e8f9',
    orb: '#38bdf8',
    orbLight: '#cffafe',
  },
};

export function getMageSpellPalette(spellKind?: PressureTrapKind | null): MageSpellPalette {
  const resolved = resolveMageSpellKind(spellKind);
  return MAGE_SPELL_PALETTES[resolved] ?? MAGE_SPELL_PALETTES[DEFAULT_MAGE_SPELL_KIND];
}

export function computeMageCastDir(
  mageGx: number,
  mageGy: number,
  targetGx: number,
  targetGy: number
): Direction {
  const dx = targetGx - mageGx;
  const dy = targetGy - mageGy;
  if (Math.abs(dx) >= Math.abs(dy)) {
    return dx >= 0 ? 'right' : 'left';
  }
  return dy >= 0 ? 'down' : 'up';
}

/** Organic ±18% cooldown jitter so the apprentice mage never casts like a predictable metronome. */
export function computeMageVariableCooldownMs(
  baseCooldownMs: number,
  rng: () => number = Math.random
): number {
  const base = Math.max(800, baseCooldownMs);
  const jitterFactor = 0.82 + Math.max(0, Math.min(1, rng())) * 0.36;
  return Math.round(base * jitterFactor);
}

const MAGE_SPELL_KIND_SET = new Set<string>(MAGE_SPELL_KINDS);

export function isValidPressureTrapKind(value: unknown): value is ActivePressureTrapKind {
  return typeof value === 'string' && VALID_TRAP_KIND_SET.has(value);
}

export function isValidMageSpellKind(value: unknown): value is ActivePressureTrapKind {
  return typeof value === 'string' && MAGE_SPELL_KIND_SET.has(value);
}

export function resolveMageSpellKind(value: unknown): ActivePressureTrapKind {
  return isValidMageSpellKind(value) ? value : DEFAULT_MAGE_SPELL_KIND;
}

/** Board-only character traps (such as spell_mage) cannot be carried or deployed as player items. */
export function isDeployablePressureTrapKind(value: unknown): value is ActivePressureTrapKind {
  return isValidPressureTrapKind(value) && value !== 'spell_mage';
}

export function isTrapAlliedToMonsters(
  trap: Pick<PressureTrap, 'kind' | 'mageAlliedToMonsters'>
): boolean {
  return trap.kind === 'spell_mage' || Boolean(trap.mageAlliedToMonsters);
}

export function isNewTacticalTrapKind(value: PressureTrapKind): value is NewTacticalTrapKind {
  return value !== 'spikes' && value !== 'frost' && value !== 'boost';
}

export type TrapCategory = 'terrain' | 'control' | 'field' | 'portal' | 'active';

export interface TrapMeta {
  kind: PressureTrapKind;
  label: string;
  shortLabel: string;
  category: TrapCategory;
  color: string;
  badgeClass: string;
  telegraphMs: number;
  activeMs: number;
  cooldownMs: number;
  neutralizeForBot: boolean;
  destructibleByBomb: boolean;
  directional?: boolean;
  paired?: boolean;
  periodic?: boolean;
  /** Area-of-effect radius in tiles (shared by simulation and renderer). */
  radiusTiles?: number;
  counterplay: string;
}

export const TRAP_CATEGORY_LABELS: Record<TrapCategory, string> = {
  terrain: 'Terreno',
  control: 'Control',
  field: 'Campos',
  portal: 'Portales',
  active: 'Tácticas',
};

export const PRESSURE_TRAP_META: Record<ActivePressureTrapKind, TrapMeta> = {
  boost: {
    kind: 'boost',
    label: 'Placa de impulso',
    shortLabel: 'Impulso',
    category: 'terrain',
    color: '#34d399',
    badgeClass: 'border-emerald-300 bg-emerald-500/20 text-emerald-100',
    telegraphMs: 420,
    activeMs: 360,
    cooldownMs: 2200,
    neutralizeForBot: false,
    destructibleByBomb: true,
    counterplay: 'Aprovecha el impulso o destrúyela con una bomba.',
  },
  frost: {
    kind: 'frost',
    label: 'Baldosa de escarcha',
    shortLabel: 'Escarcha',
    category: 'terrain',
    color: '#38bdf8',
    badgeClass: 'border-sky-300 bg-sky-500/20 text-sky-100',
    telegraphMs: 550,
    activeMs: 380,
    cooldownMs: 2400,
    neutralizeForBot: false,
    destructibleByBomb: true,
    counterplay: 'Alarga mechas de bombas; una explosión la rompe.',
  },
  spikes: {
    kind: 'spikes',
    label: 'Pinchos retráctiles',
    shortLabel: 'Pinchos',
    category: 'control',
    color: '#fb7185',
    badgeClass: 'border-rose-300 bg-rose-500/20 text-rose-100',
    telegraphMs: 550,
    activeMs: 380,
    cooldownMs: 2400,
    neutralizeForBot: true,
    destructibleByBomb: true,
    counterplay: 'Tropieza sin matar y acelera mechas; una bomba los destruye.',
  },
  crumble_floor: {
    kind: 'crumble_floor',
    label: 'Suelo inestable',
    shortLabel: 'Grieta',
    category: 'control',
    color: '#b45309',
    badgeClass: 'border-amber-400 bg-amber-600/20 text-amber-100',
    telegraphMs: 900,
    activeMs: 1800,
    cooldownMs: 3800,
    neutralizeForBot: true,
    destructibleByBomb: true,
    counterplay: 'Agrieta el suelo y ralentiza al pisar; una explosión lo destruye.',
  },
  push_plate: {
    kind: 'push_plate',
    label: 'Placa de empuje',
    shortLabel: 'Empuje',
    category: 'terrain',
    color: '#22d3ee',
    badgeClass: 'border-cyan-300 bg-cyan-500/20 text-cyan-100',
    telegraphMs: 220,
    activeMs: 220,
    cooldownMs: 1100,
    neutralizeForBot: false,
    destructibleByBomb: true,
    directional: true,
    counterplay: 'Desplaza bombas y personajes; destrúyela con una bomba.',
  },
  shock_tile: {
    kind: 'shock_tile',
    label: 'Baldosa paralizante',
    shortLabel: 'Aturd.',
    category: 'control',
    color: '#facc15',
    badgeClass: 'border-yellow-300 bg-yellow-500/20 text-yellow-100',
    telegraphMs: 950,
    activeMs: 450,
    cooldownMs: 3600,
    neutralizeForBot: true,
    destructibleByBomb: true,
    periodic: true,
    counterplay: 'EMP breve: paraliza poco, silencia 2s y acelera bombas; una explosión la destruye.',
  },
  gravity_well: {
    kind: 'gravity_well',
    label: 'Campo gravitatorio',
    shortLabel: 'Gravedad',
    category: 'field',
    color: '#a855f7',
    badgeClass: 'border-purple-300 bg-purple-500/20 text-purple-100',
    telegraphMs: 550,
    activeMs: 2200,
    cooldownMs: 1800,
    neutralizeForBot: false,
    destructibleByBomb: true,
    periodic: true,
    radiusTiles: 2.5,
    counterplay: 'Alterna atracción y repulsión suave sin dañar; una bomba lo destruye.',
  },
  turntable: {
    kind: 'turntable',
    label: 'Plataforma giratoria',
    shortLabel: 'Giro',
    category: 'terrain',
    color: '#60a5fa',
    badgeClass: 'border-blue-300 bg-blue-500/20 text-blue-100',
    telegraphMs: 150,
    activeMs: 260,
    cooldownMs: 650,
    neutralizeForBot: false,
    destructibleByBomb: true,
    counterplay: 'Gira tu dirección o desvía bombas; una explosión la rompe.',
  },
  swap_portal: {
    kind: 'swap_portal',
    label: 'Portal de intercambio',
    shortLabel: 'Permuta',
    category: 'portal',
    color: '#2dd4bf',
    badgeClass: 'border-teal-300 bg-teal-500/20 text-teal-100',
    telegraphMs: 220,
    activeMs: 280,
    cooldownMs: 2800,
    neutralizeForBot: false,
    destructibleByBomb: true,
    paired: true,
    counterplay: 'Intercambia tu posición con el portal hermano; una bomba lo destruye.',
  },
  ice_slide: {
    kind: 'ice_slide',
    label: 'Suelo de hielo',
    shortLabel: 'Hielo',
    category: 'terrain',
    color: '#67e8f9',
    badgeClass: 'border-cyan-200 bg-cyan-400/20 text-cyan-100',
    telegraphMs: 0,
    activeMs: 150,
    cooldownMs: 80,
    neutralizeForBot: false,
    destructibleByBomb: true,
    counterplay: 'Te desliza hasta salir del hielo; una bomba derrite la placa.',
  },
  fog_emitter: {
    kind: 'fog_emitter',
    label: 'Emisor de niebla',
    shortLabel: 'Niebla',
    category: 'field',
    color: '#94a3b8',
    badgeClass: 'border-slate-300 bg-slate-500/25 text-slate-100',
    telegraphMs: 550,
    activeMs: 3600,
    cooldownMs: 3000,
    neutralizeForBot: false,
    destructibleByBomb: true,
    periodic: true,
    radiusTiles: 3.2,
    counterplay: 'Reduce visión local temporalmente; una explosión dispersa la niebla y lo destruye.',
  },
  turret: {
    kind: 'turret',
    label: 'Torreta aturdidora',
    shortLabel: 'Torreta',
    category: 'active',
    color: '#fb923c',
    badgeClass: 'border-orange-400 bg-orange-600/20 text-orange-100',
    telegraphMs: 1100,
    activeMs: 260,
    cooldownMs: 3000,
    neutralizeForBot: true,
    destructibleByBomb: true,
    directional: true,
    periodic: true,
    counterplay: 'Dispara pulso EMP; una explosión la destruye o bomba remota la desvía.',
  },
  magnet_field: {
    kind: 'magnet_field',
    label: 'Campo magnético',
    shortLabel: 'Imán',
    category: 'field',
    color: '#818cf8',
    badgeClass: 'border-indigo-300 bg-indigo-500/20 text-indigo-100',
    telegraphMs: 350,
    activeMs: 2400,
    cooldownMs: 1800,
    neutralizeForBot: false,
    destructibleByBomb: true,
    periodic: true,
    radiusTiles: 3.1,
    counterplay: 'Atrae bombas cercanas sin dañar; destrúyelo con una explosión.',
  },
  snare_vines: {
    kind: 'snare_vines',
    label: 'Enredaderas trampa',
    shortLabel: 'Raíces',
    category: 'control',
    color: '#4ade80',
    badgeClass: 'border-green-300 bg-green-600/20 text-green-100',
    telegraphMs: 650,
    activeMs: 900,
    cooldownMs: 3600,
    neutralizeForBot: true,
    destructibleByBomb: true,
    counterplay: 'Inmoviliza; dash o explosión las rompen al instante.',
  },
  decoy_clone: {
    kind: 'decoy_clone',
    label: 'Clon ilusorio',
    shortLabel: 'Clon',
    category: 'active',
    color: '#c084fc',
    badgeClass: 'border-fuchsia-300 bg-fuchsia-500/20 text-fuchsia-100',
    telegraphMs: 0,
    activeMs: 0,
    cooldownMs: 0,
    neutralizeForBot: false,
    destructibleByBomb: true,
    counterplay: 'Adopta la skin de un rival y deambula para engañar; se disipa al explotar.',
  },
  silence_field: {
    kind: 'silence_field',
    label: 'Campo silenciador',
    shortLabel: 'Silencio',
    category: 'field',
    color: '#e879f9',
    badgeClass: 'border-fuchsia-400 bg-fuchsia-600/20 text-fuchsia-100',
    telegraphMs: 400,
    activeMs: 2800,
    cooldownMs: 2400,
    neutralizeForBot: false,
    destructibleByBomb: true,
    periodic: true,
    radiusTiles: 2.4,
    counterplay: 'Anula habilidades especiales y dash dentro del radio; destrúyelo con una bomba.',
  },
  rift_portal: {
    kind: 'rift_portal',
    label: 'Grieta dimensional',
    shortLabel: 'Grieta D',
    category: 'portal',
    color: '#38bdf8',
    badgeClass: 'border-sky-400 bg-sky-600/25 text-sky-100',
    telegraphMs: 320,
    activeMs: 320,
    cooldownMs: 3800,
    neutralizeForBot: false,
    destructibleByBomb: true,
    counterplay: 'Teletransporta a un punto seguro; una explosión la cierra.',
  },
  spell_mage: {
    kind: 'spell_mage',
    label: 'Mago conjurador',
    shortLabel: 'Mago',
    category: 'active',
    color: '#a78bfa',
    badgeClass: 'border-violet-300 bg-violet-600/25 text-violet-100',
    telegraphMs: 950,
    activeMs: 420,
    cooldownMs: 4200,
    neutralizeForBot: false,
    destructibleByBomb: true,
    periodic: true,
    radiusTiles: 4,
    counterplay: 'Aliado de monstruos: conjura zonas de su hechizo al azar cerca. Puedes eliminarlo con una bomba.',
  },
};

export function getTrapMetaSafe(kind: PressureTrapKind): TrapMeta | null {
  return isValidPressureTrapKind(kind) ? PRESSURE_TRAP_META[kind] : null;
}

export function getTrapRadiusTiles(kind: PressureTrapKind, fallbackTiles = 2.5): number {
  const meta = getTrapMetaSafe(kind);
  return meta?.radiusTiles ?? fallbackTiles;
}

export function getTrapRadiusPx(kind: PressureTrapKind, fallbackTiles = 2.5): number {
  return getTrapRadiusTiles(kind, fallbackTiles) * TILE_SIZE;
}

export function getPeriodicTrapStartTimerMs(
  meta: TrapMeta | null,
  index: number,
  cycleOffsetMs?: number
): number {
  if (!meta?.periodic) return 0;
  const span = Math.max(400, meta.cooldownMs);
  if (typeof cycleOffsetMs === 'number' && Number.isFinite(cycleOffsetMs) && cycleOffsetMs >= 0) {
    return Math.round(cycleOffsetMs) % span;
  }
  return (Math.max(0, Math.floor(index)) * 650) % span;
}

export function resolveIceSlideBombDir(params: {
  gx: number;
  gy: number;
  tiles: readonly (readonly TileType[])[];
  preferredDir?: Direction | null;
  fallbackDir?: Direction | null;
}): Direction | null {
  const { gx, gy, tiles, preferredDir, fallbackDir } = params;
  const candidates: Direction[] = [];
  if (preferredDir) candidates.push(preferredDir);
  if (fallbackDir && !candidates.includes(fallbackDir)) candidates.push(fallbackDir);
  for (const d of ['right', 'left', 'down', 'up'] as const) {
    if (!candidates.includes(d)) candidates.push(d);
  }
  for (const d of candidates) {
    const dx = d === 'left' ? -1 : d === 'right' ? 1 : 0;
    const dy = d === 'up' ? -1 : d === 'down' ? 1 : 0;
    if (tiles[gy + dy]?.[gx + dx] === 0) return d;
  }
  return null;
}

export function resolveTurntableBombDir(params: {
  incomingDir?: Direction | null;
  trapDir?: Direction | null;
}): Direction {
  const base = params.incomingDir ?? params.trapDir ?? 'right';
  return resolveTurntableDir(base, 1);
}

export function getUnpairedSwapPortalCount(
  traps: readonly { kind: PressureTrapKind }[]
): number {
  let count = 0;
  for (const t of traps) {
    if (t.kind === 'swap_portal') count += 1;
  }
  return count % 2;
}

export function getTrapDangerSet(
  traps: readonly PressureTrap[],
  floorLevel: FloorLevel = 0,
  tiles?: readonly (readonly TileType[])[],
  shouldAvoidTrap?: (trap: PressureTrap) => boolean,
  solidPropKeys?: ReadonlySet<string>
): Set<string> {
  const out = new Set<string>();
  for (const t of traps) {
    if (t.destroyed || (t.floorLevel ?? 0) !== floorLevel) continue;
    if (shouldAvoidTrap && !shouldAvoidTrap(t)) continue;
    if (t.kind === 'spell_mage') {
      if (t.phase === 'warning' && t.magePendingTarget) {
        const tx = t.magePendingTarget.x;
        const ty = t.magePendingTarget.y;
        out.add(`${tx},${ty}`);
        const adj = [
          { x: tx + 1, y: ty },
          { x: tx - 1, y: ty },
          { x: tx, y: ty + 1 },
          { x: tx, y: ty - 1 },
        ];
        for (const nb of adj) {
          if (tiles && tiles[nb.y]?.[nb.x] !== 0) continue;
          if (solidPropKeys?.has(`${nb.x},${nb.y}`)) continue;
          out.add(`${nb.x},${nb.y}`);
        }
      }
      continue;
    }
    const meta = getTrapMetaSafe(t.kind);
    if (!meta?.neutralizeForBot) continue;
    if (t.kind === 'shock_tile' || t.kind === 'crumble_floor') {
      if (t.phase === 'warning' || t.phase === 'triggered') {
        out.add(`${t.gx},${t.gy}`);
      }
      continue;
    }
    if (t.kind === 'turret') {
      if (t.phase === 'warning' || t.phase === 'triggered') {
        out.add(`${t.gx},${t.gy}`);
        const d = t.dir ?? 'right';
        const dx = d === 'left' ? -1 : d === 'right' ? 1 : 0;
        const dy = d === 'up' ? -1 : d === 'down' ? 1 : 0;
        const maxSteps = tiles ? 8 : 3;
        for (let step = 1; step <= maxSteps; step++) {
          const tx = t.gx + dx * step;
          const ty = t.gy + dy * step;
          if (tiles && tiles[ty]?.[tx] !== 0) break;
          if (solidPropKeys?.has(`${tx},${ty}`)) break;
          out.add(`${tx},${ty}`);
        }
      }
      continue;
    }
    if (t.phase !== 'cooldown') {
      out.add(`${t.gx},${t.gy}`);
    }
  }
  return out;
}

export interface TrapProjectileLike {
  floorLevel?: FloorLevel;
  x: number;
  y: number;
  vx: number;
  vy: number;
  ownerTrapId: string;
  lifeMs: number;
}

/**
 * Projects active turret EMP bolts ahead along their flight line so bots dodge
 * projectiles even after the turret itself has entered cooldown.
 */
export function getTrapProjectileDangerSet(
  projectiles: readonly TrapProjectileLike[],
  floorLevel: FloorLevel = 0,
  tiles?: readonly (readonly TileType[])[],
  shouldAvoidProjectile?: (proj: TrapProjectileLike) => boolean,
  maxLookaheadTiles = 6,
  solidPropKeys?: ReadonlySet<string>
): Set<string> {
  const out = new Set<string>();
  for (const proj of projectiles) {
    if ((proj.floorLevel ?? 0) !== floorLevel || proj.lifeMs <= 0) continue;
    if (shouldAvoidProjectile && !shouldAvoidProjectile(proj)) continue;
    const gx = Math.floor(proj.x / TILE_SIZE);
    const gy = Math.floor(proj.y / TILE_SIZE);
    out.add(`${gx},${gy}`);

    const speed = Math.hypot(proj.vx, proj.vy);
    if (speed < 1) continue;
    const maxTravelTiles = Math.max(
      1,
      Math.min(maxLookaheadTiles, Math.ceil((speed * (proj.lifeMs / 1000)) / TILE_SIZE))
    );
    const stepX = (proj.vx / speed) * TILE_SIZE * 0.5;
    const stepY = (proj.vy / speed) * TILE_SIZE * 0.5;
    const maxHalfSteps = maxTravelTiles * 2;
    let cx = proj.x;
    let cy = proj.y;
    for (let s = 1; s <= maxHalfSteps; s++) {
      cx += stepX;
      cy += stepY;
      const tx = Math.floor(cx / TILE_SIZE);
      const ty = Math.floor(cy / TILE_SIZE);
      if (tiles && tiles[ty]?.[tx] !== 0) break;
      if (solidPropKeys?.has(`${tx},${ty}`)) break;
      out.add(`${tx},${ty}`);
    }
  }
  return out;
}

export interface BotDeployTrapInput {
  trapKind?: PressureTrapKind;
  charges: number;
  silenced: boolean;
  inDanger: boolean;
  spawnGraceActive: boolean;
  tileEmpty: boolean;
  tileOccupied: boolean;
  botGx: number;
  botGy: number;
  hostiles: ReadonlyArray<{ x: number; y: number }>;
  isRetreating?: boolean;
  isCtfCarrier?: boolean;
  currentDir: Direction;
  tiles?: readonly (readonly TileType[])[];
}

export function shouldBotDeployEquippedTrap(
  input: BotDeployTrapInput
): { deploy: boolean; dir?: Direction } {
  const {
    trapKind,
    charges,
    silenced,
    inDanger,
    spawnGraceActive,
    tileEmpty,
    tileOccupied,
    botGx,
    botGy,
    hostiles,
    isRetreating = false,
    isCtfCarrier = false,
    currentDir,
    tiles,
  } = input;
  if (
    charges <= 0 ||
    !trapKind ||
    !isDeployablePressureTrapKind(trapKind) ||
    silenced ||
    inDanger ||
    spawnGraceActive ||
    !tileEmpty ||
    tileOccupied ||
    hostiles.length === 0
  ) {
    return { deploy: false };
  }

  let nearest: { x: number; y: number } = hostiles[0];
  let nearestDist = Math.abs(nearest.x - botGx) + Math.abs(nearest.y - botGy);
  for (let i = 1; i < hostiles.length; i++) {
    const h = hostiles[i];
    const d = Math.abs(h.x - botGx) + Math.abs(h.y - botGy);
    if (d < nearestDist) {
      nearest = h;
      nearestDist = d;
    }
  }

  const dx = nearest.x - botGx;
  const dy = nearest.y - botGy;
  const faceNearestDir: Direction =
    Math.abs(dx) >= Math.abs(dy)
      ? dx >= 0 ? 'right' : 'left'
      : dy >= 0 ? 'down' : 'up';

  const hasClearLineToNearest = (() => {
    if (!tiles) return true;
    if (dx !== 0 && dy !== 0) return false;
    const stepX = dx === 0 ? 0 : dx > 0 ? 1 : -1;
    const stepY = dy === 0 ? 0 : dy > 0 ? 1 : -1;
    const steps = Math.abs(dx) + Math.abs(dy);
    for (let s = 1; s < steps; s++) {
      if (tiles[botGy + stepY * s]?.[botGx + stepX * s] !== 0) return false;
    }
    return steps >= 1 && steps <= 7;
  })();

  if (trapKind === 'turret') {
    const aligned = (dx === 0 || dy === 0) && nearestDist >= 2 && nearestDist <= 7 && hasClearLineToNearest;
    if (aligned || (nearestDist <= 4 && (isRetreating || isCtfCarrier))) {
      return { deploy: true, dir: faceNearestDir };
    }
    return { deploy: false };
  }

  if (trapKind === 'push_plate') {
    if (nearestDist <= 3 || (isRetreating && nearestDist <= 4)) {
      return { deploy: true, dir: faceNearestDir };
    }
    return { deploy: false };
  }

  if (trapKind === 'fog_emitter') {
    if ((isCtfCarrier || isRetreating) && nearestDist <= 5) {
      return { deploy: true, dir: currentDir };
    }
    if (nearestDist <= 3) {
      return { deploy: true, dir: currentDir };
    }
    return { deploy: false };
  }

  if (trapKind === 'decoy_clone' || trapKind === 'silence_field') {
    if (nearestDist <= 4 || (isRetreating && nearestDist <= 5)) {
      return { deploy: true, dir: faceNearestDir };
    }
    return { deploy: false };
  }

  if (
    trapKind === 'spikes' ||
    trapKind === 'snare_vines' ||
    trapKind === 'crumble_floor' ||
    trapKind === 'shock_tile'
  ) {
    if (nearestDist <= 3 || ((isRetreating || isCtfCarrier) && nearestDist <= 4)) {
      return { deploy: true, dir: faceNearestDir };
    }
    return { deploy: false };
  }

  // Terrain/field/portal tactical traps (boost, frost, gravity_well, magnet_field, etc.)
  if (nearestDist <= 4 || ((isRetreating || isCtfCarrier) && nearestDist <= 5)) {
    return { deploy: true, dir: faceNearestDir };
  }
  return { deploy: false };
}

export interface DecoyDisguiseCandidate {
  id?: string;
  characterId?: CharacterId;
  skinId?: CharacterSkinId;
  team?: TeamId;
  name?: string;
  controlSlot?: PlayerControlSlot;
  isDead?: boolean;
}

export interface DecoyDisguiseSpec {
  characterId: CharacterId;
  skinId: CharacterSkinId;
  team: TeamId;
  name?: string;
  controlSlot: PlayerControlSlot;
}

const ALL_DIRS: readonly Direction[] = ['up', 'down', 'left', 'right'];

/**
 * Picks a disguise for a decoy_clone from real enemy players so it looks like
 * an authentic rival bomberman to both players and bots.
 */
export function pickDecoyDisguise(params: {
  enemies: readonly DecoyDisguiseCandidate[];
  fallbackCharacters: readonly CharacterId[];
  fallbackSkins: readonly CharacterSkinId[];
  rng?: () => number;
}): DecoyDisguiseSpec {
  const { enemies, fallbackCharacters, fallbackSkins, rng = Math.random } = params;
  const pickIndex = (len: number) => Math.max(0, Math.min(len - 1, Math.floor(rng() * len)));
  const pool = enemies.filter((e) => !e.isDead);
  const effectivePool = pool.length > 0 ? pool : enemies;
  if (effectivePool.length > 0) {
    const donor = effectivePool[pickIndex(effectivePool.length)];
    return {
      characterId: donor.characterId ?? fallbackCharacters[0] ?? 'classic',
      skinId: donor.skinId ?? fallbackSkins[0] ?? 'original',
      team: donor.team ?? 'none',
      name: donor.name,
      controlSlot: donor.controlSlot ?? 'ai',
    };
  }
  return {
    characterId:
      fallbackCharacters.length > 0
        ? fallbackCharacters[pickIndex(fallbackCharacters.length)]
        : 'classic',
    skinId:
      fallbackSkins.length > 0
        ? fallbackSkins[pickIndex(fallbackSkins.length)]
        : 'original',
    team: 'none',
    controlSlot: 'ai',
  };
}

/**
 * Advances a roaming decoy_clone so it wanders aimlessly across walkable tiles
 * like a confused real bomberman while keeping gx/gy synchronized for AI/blasts.
 */
export function stepDecoyCloneMotion(params: {
  trap: PressureTrap;
  dtSec: number;
  dtMs: number;
  canStepTile: (gx: number, gy: number) => boolean;
  canCrossEdge?: (gx: number, gy: number, dir: Direction) => boolean;
  speedPxPerSec?: number;
  rng?: () => number;
}): void {
  const {
    trap,
    dtSec,
    dtMs,
    canStepTile,
    canCrossEdge,
    speedPxPerSec = 98,
    rng = Math.random,
  } = params;
  if (trap.kind !== 'decoy_clone' || trap.destroyed) return;

  const half = TILE_SIZE * 0.5;
  let cx = typeof trap.x === 'number' ? trap.x : (trap.gx + 0.5) * TILE_SIZE;
  let cy = typeof trap.y === 'number' ? trap.y : (trap.gy + 0.5) * TILE_SIZE;
  const gx = Math.floor(cx / TILE_SIZE);
  const gy = Math.floor(cy / TILE_SIZE);

  const canEnter = (dir: Direction): boolean => {
    const dx = dir === 'left' ? -1 : dir === 'right' ? 1 : 0;
    const dy = dir === 'up' ? -1 : dir === 'down' ? 1 : 0;
    if (canCrossEdge && !canCrossEdge(gx, gy, dir)) return false;
    return canStepTile(gx + dx, gy + dy);
  };

  let pauseMs = trap.decoyPauseMs ?? 0;
  let turnMs = (trap.decoyTurnMs ?? 0) - dtMs;
  let dir: Direction = trap.dir ?? ALL_DIRS[Math.floor(rng() * ALL_DIRS.length) % ALL_DIRS.length];

  if (pauseMs > 0) {
    pauseMs = Math.max(0, pauseMs - dtMs);
    trap.x = cx;
    trap.y = cy;
    trap.gx = gx;
    trap.gy = gy;
    trap.dir = dir;
    trap.decoyPauseMs = pauseMs;
    trap.decoyTurnMs = Math.max(0, turnMs);
    trap.decoyIsMoving = false;
    return;
  }

  const pickNextDir = (avoidDir?: Direction): Direction | null => {
    const valid = ALL_DIRS.filter((d) => canEnter(d));
    if (valid.length === 0) return null;
    const preferred = avoidDir && valid.length > 1 ? valid.filter((d) => d !== avoidDir) : valid;
    const idx = Math.max(0, Math.min(preferred.length - 1, Math.floor(rng() * preferred.length)));
    return preferred[idx];
  };

  if (turnMs <= 0) {
    // Occasionally hesitate briefly like a real player pausing to look around
    if (rng() < 0.2) {
      trap.decoyPauseMs = 180 + Math.floor(rng() * 320);
      trap.decoyTurnMs = 520 + Math.floor(rng() * 680);
      trap.decoyIsMoving = false;
      trap.x = cx;
      trap.y = cy;
      trap.gx = gx;
      trap.gy = gy;
      trap.dir = dir;
      return;
    }
    const next = pickNextDir(rng() < 0.72 ? dir : undefined);
    if (next) dir = next;
    turnMs = 420 + Math.floor(rng() * 780);
  }

  const dx = dir === 'left' ? -1 : dir === 'right' ? 1 : 0;
  const dy = dir === 'up' ? -1 : dir === 'down' ? 1 : 0;
  const step = speedPxPerSec * Math.max(0, dtSec);
  const tileCenterX = (gx + 0.5) * TILE_SIZE;
  const tileCenterY = (gy + 0.5) * TILE_SIZE;

  const willExitCenter =
    (dx > 0 && cx + step > tileCenterX) ||
    (dx < 0 && cx - step < tileCenterX) ||
    (dy > 0 && cy + step > tileCenterY) ||
    (dy < 0 && cy - step < tileCenterY);

  if (willExitCenter && !canEnter(dir)) {
    const fallback = pickNextDir(dir);
    if (!fallback) {
      trap.x = tileCenterX;
      trap.y = tileCenterY;
      trap.gx = gx;
      trap.gy = gy;
      trap.dir = dir;
      trap.decoyTurnMs = 350;
      trap.decoyPauseMs = 200;
      trap.decoyIsMoving = false;
      return;
    }
    dir = fallback;
    turnMs = 380 + Math.floor(rng() * 680);
    trap.x = tileCenterX;
    trap.y = tileCenterY;
    trap.gx = gx;
    trap.gy = gy;
    trap.dir = dir;
    trap.decoyTurnMs = turnMs;
    trap.decoyPauseMs = 0;
    trap.decoyIsMoving = false;
    return;
  }

  const ndx = dir === 'left' ? -1 : dir === 'right' ? 1 : 0;
  const ndy = dir === 'up' ? -1 : dir === 'down' ? 1 : 0;
  cx += ndx * step;
  cy += ndy * step;
  // Gently align perpendicular axis to lane center so the clone doesn't clip walls visually
  if (ndx !== 0) {
    cy += (tileCenterY - cy) * Math.min(1, dtSec * 12);
  } else if (ndy !== 0) {
    cx += (tileCenterX - cx) * Math.min(1, dtSec * 12);
  }

  const minPx = half;
  cx = Math.max(minPx, cx);
  cy = Math.max(minPx, cy);
  const nextGx = Math.floor(cx / TILE_SIZE);
  const nextGy = Math.floor(cy / TILE_SIZE);
  if (!canStepTile(nextGx, nextGy)) {
    cx = tileCenterX;
    cy = tileCenterY;
    trap.decoyIsMoving = false;
    trap.decoyTurnMs = 120;
  } else {
    trap.gx = nextGx;
    trap.gy = nextGy;
    trap.decoyIsMoving = true;
    trap.decoyWalkCycle = (trap.decoyWalkCycle ?? 0) + dtSec * 11;
  }

  trap.x = cx;
  trap.y = cy;
  trap.dir = dir;
  trap.decoyTurnMs = turnMs;
  trap.decoyPauseMs = 0;
}

/**
 * Advances a spell_mage trap as a calm wandering book-reader:
 * - Halts and raises its staff during warning/triggered casting phases.
 * - Gently strolls across open tiles and periodically pauses to read its spellbook while recharging/armed.
 */
export function stepSpellMageMotion(params: {
  trap: PressureTrap;
  dtSec: number;
  dtMs: number;
  canStepTile: (gx: number, gy: number) => boolean;
  canCrossEdge?: (gx: number, gy: number, dir: Direction) => boolean;
  speedPxPerSec?: number;
  rng?: () => number;
}): void {
  const {
    trap,
    dtSec,
    dtMs,
    canStepTile,
    canCrossEdge,
    speedPxPerSec = trap.phase === 'cooldown' ? 34 : 42,
    rng = Math.random,
  } = params;
  if (trap.kind !== 'spell_mage') return;

  if (trap.destroyed) {
    trap.decoyIsMoving = false;
    trap.mageAnimState = (trap.mageDeathTimerMs ?? 0) > 0 ? 'dying' : 'dead';
    return;
  }

  const half = TILE_SIZE * 0.5;
  let cx = typeof trap.x === 'number' ? trap.x : (trap.gx + 0.5) * TILE_SIZE;
  let cy = typeof trap.y === 'number' ? trap.y : (trap.gy + 0.5) * TILE_SIZE;
  const gx = Math.floor(cx / TILE_SIZE);
  const gy = Math.floor(cy / TILE_SIZE);

  // Stop walking while telegraphing or releasing a spell; orient toward cast target
  if (trap.phase === 'warning' || trap.phase === 'triggered') {
    trap.x = cx;
    trap.y = cy;
    trap.gx = gx;
    trap.gy = gy;
    if (trap.mageCastDir) trap.dir = trap.mageCastDir;
    trap.decoyIsMoving = false;
    trap.mageAnimState = trap.phase === 'warning' ? 'telegraph' : 'cast';
    return;
  }

  // Brief apprentice recoil / surprise hop right after casting a practice spell
  if (trap.mageAnimState === 'recoil' && (trap.mageAnimTimerMs ?? 0) > 0) {
    const nextTimer = Math.max(0, (trap.mageAnimTimerMs ?? 0) - dtMs);
    trap.mageAnimTimerMs = nextTimer;
    trap.x = cx;
    trap.y = cy;
    trap.gx = gx;
    trap.gy = gy;
    trap.decoyIsMoving = false;
    if (nextTimer <= 0) {
      trap.mageAnimState = 'read';
      trap.decoyPauseMs = Math.max(trap.decoyPauseMs ?? 0, 320);
    }
    return;
  }

  const canEnter = (dir: Direction): boolean => {
    const dx = dir === 'left' ? -1 : dir === 'right' ? 1 : 0;
    const dy = dir === 'up' ? -1 : dir === 'down' ? 1 : 0;
    if (canCrossEdge && !canCrossEdge(gx, gy, dir)) return false;
    return canStepTile(gx + dx, gy + dy);
  };

  let pauseMs = trap.decoyPauseMs ?? 0;
  let turnMs = (trap.decoyTurnMs ?? 0) - dtMs;
  let dir: Direction = trap.dir ?? ALL_DIRS[Math.floor(rng() * ALL_DIRS.length) % ALL_DIRS.length];

  if (pauseMs > 0) {
    pauseMs = Math.max(0, pauseMs - dtMs);
    trap.x = cx;
    trap.y = cy;
    trap.gx = gx;
    trap.gy = gy;
    trap.dir = dir;
    trap.decoyPauseMs = pauseMs;
    trap.decoyTurnMs = Math.max(0, turnMs);
    trap.decoyIsMoving = false;
    trap.mageAnimState = 'read';
    return;
  }

  const pickNextDir = (avoidDir?: Direction): Direction | null => {
    const valid = ALL_DIRS.filter((d) => canEnter(d));
    if (valid.length === 0) return null;
    const preferred = avoidDir && valid.length > 1 ? valid.filter((d) => d !== avoidDir) : valid;
    const idx = Math.max(0, Math.min(preferred.length - 1, Math.floor(rng() * preferred.length)));
    return preferred[idx];
  };

  if (turnMs <= 0) {
    // Pause occasionally to focus on reading the open spellbook while recharging
    const pauseChance = trap.phase === 'cooldown' ? 0.36 : 0.16;
    if (rng() < pauseChance) {
      trap.decoyPauseMs = trap.phase === 'cooldown' ? 420 + Math.floor(rng() * 520) : 220 + Math.floor(rng() * 260);
      trap.decoyTurnMs = 700 + Math.floor(rng() * 850);
      trap.decoyIsMoving = false;
      trap.mageAnimState = 'read';
      trap.x = cx;
      trap.y = cy;
      trap.gx = gx;
      trap.gy = gy;
      trap.dir = dir;
      return;
    }
    const next = pickNextDir(rng() < 0.65 ? dir : undefined);
    if (next) dir = next;
    turnMs = 650 + Math.floor(rng() * 950);
  }

  const dx = dir === 'left' ? -1 : dir === 'right' ? 1 : 0;
  const dy = dir === 'up' ? -1 : dir === 'down' ? 1 : 0;
  const step = speedPxPerSec * Math.max(0, dtSec);
  const tileCenterX = (gx + 0.5) * TILE_SIZE;
  const tileCenterY = (gy + 0.5) * TILE_SIZE;

  const willExitCenter =
    (dx > 0 && cx + step > tileCenterX) ||
    (dx < 0 && cx - step < tileCenterX) ||
    (dy > 0 && cy + step > tileCenterY) ||
    (dy < 0 && cy - step < tileCenterY);

  if (willExitCenter && !canEnter(dir)) {
    const fallback = pickNextDir(dir);
    if (!fallback) {
      trap.x = tileCenterX;
      trap.y = tileCenterY;
      trap.gx = gx;
      trap.gy = gy;
      trap.dir = dir;
      trap.decoyTurnMs = 420;
      trap.decoyPauseMs = 360;
      trap.decoyIsMoving = false;
      trap.mageAnimState = 'read';
      return;
    }
    dir = fallback;
    turnMs = 600 + Math.floor(rng() * 800);
    trap.x = tileCenterX;
    trap.y = tileCenterY;
    trap.gx = gx;
    trap.gy = gy;
    trap.dir = dir;
    trap.decoyTurnMs = turnMs;
    trap.decoyPauseMs = 0;
    trap.decoyIsMoving = false;
    trap.mageAnimState = 'idle';
    return;
  }

  cx += dx * step;
  cy += dy * step;
  if (dx !== 0) {
    cy += (tileCenterY - cy) * Math.min(1, dtSec * 10);
  } else if (dy !== 0) {
    cx += (tileCenterX - cx) * Math.min(1, dtSec * 10);
  }

  cx = Math.max(half, cx);
  cy = Math.max(half, cy);
  const nextGx = Math.floor(cx / TILE_SIZE);
  const nextGy = Math.floor(cy / TILE_SIZE);
  if (!canStepTile(nextGx, nextGy)) {
    cx = tileCenterX;
    cy = tileCenterY;
    trap.decoyIsMoving = false;
    trap.decoyTurnMs = 160;
    trap.mageAnimState = 'idle';
  } else {
    trap.gx = nextGx;
    trap.gy = nextGy;
    trap.decoyIsMoving = true;
    trap.decoyWalkCycle = (trap.decoyWalkCycle ?? 0) + dtSec * 6.5;
    trap.mageAnimState = 'walk';
  }

  trap.x = cx;
  trap.y = cy;
  trap.dir = dir;
  trap.decoyTurnMs = turnMs;
  trap.decoyPauseMs = 0;
}

export function rotateDirectionCW(dir: Direction): Direction {
  switch (dir) {
    case 'up':
      return 'right';
    case 'right':
      return 'down';
    case 'down':
      return 'left';
    case 'left':
    default:
      return 'up';
  }
}

export function resolveTurntableDir(dir: Direction, stepsCW = 1): Direction {
  let out = dir;
  const count = ((stepsCW % 4) + 4) % 4;
  for (let i = 0; i < count; i++) out = rotateDirectionCW(out);
  return out;
}

export function findPairedSwapPortal(
  traps: readonly PressureTrap[],
  portal: PressureTrap
): PressureTrap | null {
  if (portal.kind !== 'swap_portal') return null;
  const floor = (portal.floorLevel ?? 0) as FloorLevel;
  if (portal.linkedId) {
    const linked = traps.find(
      (t) =>
        t.id === portal.linkedId &&
        t.id !== portal.id &&
        t.kind === 'swap_portal' &&
        !t.destroyed &&
        (t.floorLevel ?? 0) === floor
    );
    if (linked) return linked;
  }
  return (
    traps.find(
      (t) =>
        t.id !== portal.id &&
        t.kind === 'swap_portal' &&
        !t.destroyed &&
        (t.floorLevel ?? 0) === floor
    ) ?? null
  );
}

export function pickRiftDestinationTile(params: {
  traps: readonly PressureTrap[];
  source: PressureTrap;
  tiles: readonly (readonly TileType[])[];
  dangerKeys?: ReadonlySet<string>;
  isTileSafeExtra?: (gx: number, gy: number) => boolean;
  rng?: () => number;
}): GridPoint | null {
  const { traps, source, tiles, dangerKeys, isTileSafeExtra, rng = Math.random } = params;
  const floor = (source.floorLevel ?? 0) as FloorLevel;
  const isSafeTile = (gx: number, gy: number) => {
    if (tiles[gy]?.[gx] !== 0) return false;
    if (dangerKeys?.has(`${gx},${gy}`)) return false;
    if (isTileSafeExtra && !isTileSafeExtra(gx, gy)) return false;
    return true;
  };
  const otherRifts = traps.filter(
    (t) =>
      t.id !== source.id &&
      t.kind === 'rift_portal' &&
      !t.destroyed &&
      (t.floorLevel ?? 0) === floor &&
      isSafeTile(t.gx, t.gy)
  );
  if (otherRifts.length > 0) {
    const pick = otherRifts[Math.floor(rng() * otherRifts.length) % otherRifts.length];
    return { x: pick.gx, y: pick.gy };
  }

  const h = tiles.length;
  const w = tiles[0]?.length ?? 0;
  const trapKeys = new Set(
    traps
      .filter((t) => !t.destroyed && (t.floorLevel ?? 0) === floor)
      .map((t) => `${t.gx},${t.gy}`)
  );
  const safe: GridPoint[] = [];
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      if (!isSafeTile(x, y)) continue;
      if (trapKeys.has(`${x},${y}`)) continue;
      const dist = Math.abs(x - source.gx) + Math.abs(y - source.gy);
      if (dist >= 3) safe.push({ x, y });
    }
  }
  if (safe.length === 0) return null;
  return safe[Math.floor(rng() * safe.length) % safe.length];
}

/**
 * Picks a random walkable tile near a spell_mage (strictly random, never aimed at players or monsters)
 * so the mage drops temporary nuisance zones for Bombermans to navigate or destroy.
 */
export function pickMageRandomCastTile(params: {
  mageGx: number;
  mageGy: number;
  tiles: readonly (readonly TileType[])[];
  isTileEligible?: (gx: number, gy: number) => boolean;
  minDistTiles?: number;
  maxDistTiles?: number;
  rng?: () => number;
}): GridPoint | null {
  const {
    mageGx,
    mageGy,
    tiles,
    isTileEligible,
    minDistTiles = 1,
    maxDistTiles = 4,
    rng = Math.random,
  } = params;
  const h = tiles.length;
  const w = tiles[0]?.length ?? 0;
  if (w < 3 || h < 3) return null;

  const minX = Math.max(1, mageGx - maxDistTiles);
  const maxX = Math.min(w - 2, mageGx + maxDistTiles);
  const minY = Math.max(1, mageGy - maxDistTiles);
  const maxY = Math.min(h - 2, mageGy + maxDistTiles);

  const candidates: GridPoint[] = [];
  for (let y = minY; y <= maxY; y++) {
    for (let x = minX; x <= maxX; x++) {
      if (x === mageGx && y === mageGy) continue;
      const cheb = Math.max(Math.abs(x - mageGx), Math.abs(y - mageGy));
      if (cheb < minDistTiles || cheb > maxDistTiles) continue;
      if (tiles[y]?.[x] !== 0) continue;
      if (isTileEligible && !isTileEligible(x, y)) continue;
      candidates.push({ x, y });
    }
  }
  if (candidates.length === 0) return null;
  return candidates[Math.floor(rng() * candidates.length) % candidates.length];
}

export function resolveGravityWellForce(params: {
  trap: PressureTrap;
  entityPx: number;
  entityPy: number;
  radiusPx?: number;
  strengthPxPerSec?: number;
}): { fx: number; fy: number; mode: 'pull' | 'push' | 'off' } {
  const {
    trap,
    entityPx,
    entityPy,
    radiusPx = getTrapRadiusPx('gravity_well', 2.5),
    strengthPxPerSec = 68,
  } = params;
  if (trap.kind !== 'gravity_well' || trap.destroyed || trap.phase !== 'triggered') {
    return { fx: 0, fy: 0, mode: 'off' };
  }
  const cx = (trap.gx + 0.5) * TILE_SIZE;
  const cy = (trap.gy + 0.5) * TILE_SIZE;
  const dx = cx - entityPx;
  const dy = cy - entityPy;
  const dist = Math.hypot(dx, dy);
  if (dist < 4 || dist > radiusPx) {
    return { fx: 0, fy: 0, mode: 'off' };
  }
  const mode: 'pull' | 'push' = trap.activeState ? 'push' : 'pull';
  const sign = mode === 'pull' ? 1 : -1;
  const falloff = 1 - dist / radiusPx;
  const mag = strengthPxPerSec * (0.45 + 0.55 * falloff);
  return {
    fx: (dx / dist) * mag * sign,
    fy: (dy / dist) * mag * sign,
    mode,
  };
}

export function resolveMagnetBombPull(params: {
  trap: PressureTrap;
  bomb: Pick<BombEntity, 'px' | 'py' | 'state' | 'floorLevel'>;
  radiusPx?: number;
  pullPxPerSec?: number;
}): { fx: number; fy: number; active: boolean } {
  const {
    trap,
    bomb,
    radiusPx = getTrapRadiusPx('magnet_field', 3.1),
    pullPxPerSec = 105,
  } = params;
  if (
    trap.kind !== 'magnet_field' ||
    trap.destroyed ||
    trap.phase !== 'triggered' ||
    bomb.state !== 'IDLE' ||
    (bomb.floorLevel ?? 0) !== (trap.floorLevel ?? 0)
  ) {
    return { fx: 0, fy: 0, active: false };
  }
  const cx = (trap.gx + 0.5) * TILE_SIZE;
  const cy = (trap.gy + 0.5) * TILE_SIZE;
  const dx = cx - bomb.px;
  const dy = cy - bomb.py;
  const dist = Math.hypot(dx, dy);
  if (dist < 5 || dist > radiusPx) return { fx: 0, fy: 0, active: false };
  return {
    fx: (dx / dist) * pullPxPerSec,
    fy: (dy / dist) * pullPxPerSec,
    active: true,
  };
}

export interface CardinalBombAttractionResult {
  px: number;
  py: number;
  gx: number;
  gy: number;
  dir: Direction | null;
  active: boolean;
}

/**
 * Moves an IDLE bomb strictly horizontally or vertically (never diagonally)
 * along the shortest clear orthogonal BFS path toward a trap's center tile
 * (or strictly cardinally away in push mode), aligning the perpendicular axis
 * to the tile lane center before turning corners so it never clips walls.
 */
export function resolveCardinalBombAttractionStep(params: {
  bomb: Pick<BombEntity, 'px' | 'py' | 'gx' | 'gy' | 'state' | 'floorLevel'>;
  trap: PressureTrap;
  mode: 'pull' | 'push';
  radiusPx: number;
  speedPxPerSec: number;
  dtSec: number;
  canStepTile: (gx: number, gy: number) => boolean;
  canCrossEdge?: (gx: number, gy: number, dir: Direction) => boolean;
  maxSearchDist?: number;
}): CardinalBombAttractionResult {
  const {
    bomb,
    trap,
    mode,
    radiusPx,
    speedPxPerSec,
    dtSec,
    canStepTile,
    canCrossEdge,
    maxSearchDist = 7,
  } = params;
  const noop: CardinalBombAttractionResult = {
    px: bomb.px,
    py: bomb.py,
    gx: bomb.gx,
    gy: bomb.gy,
    dir: null,
    active: false,
  };
  if (
    trap.destroyed ||
    trap.phase !== 'triggered' ||
    bomb.state !== 'IDLE' ||
    (bomb.floorLevel ?? 0) !== (trap.floorLevel ?? 0)
  ) {
    return noop;
  }

  const targetCx = (trap.gx + 0.5) * TILE_SIZE;
  const targetCy = (trap.gy + 0.5) * TILE_SIZE;
  const distToTrap = Math.hypot(targetCx - bomb.px, targetCy - bomb.py);
  if (distToTrap > radiusPx) return noop;

  const stepPx = Math.max(0, speedPxPerSec * dtSec);
  if (stepPx <= 0) return noop;

  const moveTowardCoord = (cur: number, target: number, maxStep: number): number => {
    const diff = target - cur;
    if (Math.abs(diff) <= maxStep) return target;
    return cur + Math.sign(diff) * maxStep;
  };

  // Already inside the trap's tile: pull orthogonally into the exact center.
  if (bomb.gx === trap.gx && bomb.gy === trap.gy && mode === 'pull') {
    const dx = targetCx - bomb.px;
    const dy = targetCy - bomb.py;
    if (Math.abs(dx) < 0.75 && Math.abs(dy) < 0.75) {
      return {
        px: targetCx,
        py: targetCy,
        gx: trap.gx,
        gy: trap.gy,
        dir: null,
        active: false,
      };
    }
    if (Math.abs(dx) >= Math.abs(dy)) {
      return {
        px: moveTowardCoord(bomb.px, targetCx, stepPx),
        py: bomb.py,
        gx: trap.gx,
        gy: trap.gy,
        dir: dx > 0 ? 'right' : 'left',
        active: true,
      };
    }
    return {
      px: bomb.px,
      py: moveTowardCoord(bomb.py, targetCy, stepPx),
      gx: trap.gx,
      gy: trap.gy,
      dir: dy > 0 ? 'down' : 'up',
      active: true,
    };
  }

  const dirs: ReadonlyArray<{ dir: Direction; dx: number; dy: number }> = [
    { dir: 'right', dx: 1, dy: 0 },
    { dir: 'left', dx: -1, dy: 0 },
    { dir: 'down', dx: 0, dy: 1 },
    { dir: 'up', dx: 0, dy: -1 },
  ];

  const canEnter = (fx: number, fy: number, d: Direction, dx: number, dy: number): boolean => {
    const nx = fx + dx;
    const ny = fy + dy;
    if (canCrossEdge && !canCrossEdge(fx, fy, d)) return false;
    return canStepTile(nx, ny);
  };

  let chosenDir: Direction | null = null;
  if (mode === 'pull') {
    // Bounded orthogonal BFS picks the shortest unobstructed cardinal route around walls/corners
    const startKey = `${bomb.gx},${bomb.gy}`;
    const goalKey = `${trap.gx},${trap.gy}`;
    const visited = new Set<string>([startKey]);
    const queue: Array<{ x: number; y: number; dist: number; firstDir: Direction | null }> = [
      { x: bomb.gx, y: bomb.gy, dist: 0, firstDir: null },
    ];
    while (queue.length > 0) {
      const cur = queue.shift()!;
      if (cur.dist >= maxSearchDist) continue;
      for (const opt of dirs) {
        const nx = cur.x + opt.dx;
        const ny = cur.y + opt.dy;
        const key = `${nx},${ny}`;
        if (visited.has(key)) continue;
        if (!canEnter(cur.x, cur.y, opt.dir, opt.dx, opt.dy)) continue;
        visited.add(key);
        const firstDir = cur.firstDir ?? opt.dir;
        if (key === goalKey) {
          chosenDir = firstDir;
          break;
        }
        queue.push({ x: nx, y: ny, dist: cur.dist + 1, firstDir });
      }
      if (chosenDir) break;
    }
  } else {
    // Push strictly along the dominant unobstructed cardinal axis away from the trap center
    const offX = bomb.px - targetCx;
    const offY = bomb.py - targetCy;
    const horizDir: Direction = offX >= 0 ? 'right' : 'left';
    const vertDir: Direction = offY >= 0 ? 'down' : 'up';
    const candidates: Direction[] =
      Math.abs(offX) >= Math.abs(offY) ? [horizDir, vertDir] : [vertDir, horizDir];
    for (const c of candidates) {
      const opt = dirs.find((d) => d.dir === c)!;
      if (canEnter(bomb.gx, bomb.gy, opt.dir, opt.dx, opt.dy)) {
        chosenDir = c;
        break;
      }
    }
  }

  if (!chosenDir) return noop;

  const laneCenterX = (bomb.gx + 0.5) * TILE_SIZE;
  const laneCenterY = (bomb.gy + 0.5) * TILE_SIZE;
  let px = bomb.px;
  let py = bomb.py;

  // Strictly center the perpendicular axis FIRST before travelling along chosenDir
  if (chosenDir === 'left' || chosenDir === 'right') {
    if (Math.abs(py - laneCenterY) > 1.5) {
      py = moveTowardCoord(py, laneCenterY, stepPx);
    } else {
      py = laneCenterY;
      px += (chosenDir === 'right' ? 1 : -1) * stepPx;
    }
  } else {
    if (Math.abs(px - laneCenterX) > 1.5) {
      px = moveTowardCoord(px, laneCenterX, stepPx);
    } else {
      px = laneCenterX;
      py += (chosenDir === 'down' ? 1 : -1) * stepPx;
    }
  }

  const nextGx = Math.floor(px / TILE_SIZE);
  const nextGy = Math.floor(py / TILE_SIZE);
  const changedTile = nextGx !== bomb.gx || nextGy !== bomb.gy;
  if (changedTile) {
    const dx = chosenDir === 'left' ? -1 : chosenDir === 'right' ? 1 : 0;
    const dy = chosenDir === 'up' ? -1 : chosenDir === 'down' ? 1 : 0;
    if (!canEnter(bomb.gx, bomb.gy, chosenDir, dx, dy)) {
      return {
        px: laneCenterX,
        py: laneCenterY,
        gx: bomb.gx,
        gy: bomb.gy,
        dir: chosenDir,
        active: false,
      };
    }
  }

  return {
    px,
    py,
    gx: nextGx,
    gy: nextGy,
    dir: chosenDir,
    active: true,
  };
}

export function isInsideSilenceField(
  traps: readonly PressureTrap[],
  px: number,
  py: number,
  floorLevel: FloorLevel = 0,
  radiusPx = getTrapRadiusPx('silence_field', 2.4)
): boolean {
  for (const t of traps) {
    if (t.destroyed || t.kind !== 'silence_field' || (t.floorLevel ?? 0) !== floorLevel) continue;
    if (t.phase !== 'triggered') continue;
    const cx = (t.gx + 0.5) * TILE_SIZE;
    const cy = (t.gy + 0.5) * TILE_SIZE;
    if (Math.hypot(px - cx, py - cy) <= radiusPx) return true;
  }
  return false;
}

export function isInsideLocalFogTrap(
  traps: readonly PressureTrap[],
  px: number,
  py: number,
  floorLevel: FloorLevel = 0,
  radiusPx = getTrapRadiusPx('fog_emitter', 3.2)
): boolean {
  for (const t of traps) {
    if (t.destroyed || t.kind !== 'fog_emitter' || (t.floorLevel ?? 0) !== floorLevel) continue;
    if (t.phase !== 'triggered') continue;
    const cx = (t.gx + 0.5) * TILE_SIZE;
    const cy = (t.gy + 0.5) * TILE_SIZE;
    if (Math.hypot(px - cx, py - cy) <= radiusPx) return true;
  }
  return false;
}

export function stepTrapProjectile(params: {
  x: number;
  y: number;
  vx: number;
  vy: number;
  lifeMs: number;
  dtSec: number;
  tiles: readonly (readonly TileType[])[];
  solidPropKeys?: ReadonlySet<string>;
}): { x: number; y: number; lifeMs: number; hitWall: boolean; expired: boolean } {
  const { x, y, vx, vy, lifeMs, dtSec, tiles, solidPropKeys } = params;
  const nx = x + vx * dtSec;
  const ny = y + vy * dtSec;
  const nextLife = lifeMs - dtSec * 1000;
  const gx = Math.floor(nx / TILE_SIZE);
  const gy = Math.floor(ny / TILE_SIZE);
  const h = tiles.length;
  const w = tiles[0]?.length ?? 0;
  const hitWall =
    gx <= 0 ||
    gy <= 0 ||
    gx >= w - 1 ||
    gy >= h - 1 ||
    tiles[gy]?.[gx] !== 0 ||
    Boolean(solidPropKeys?.has(`${gx},${gy}`));
  return { x: nx, y: ny, lifeMs: nextLife, hitWall, expired: nextLife <= 0 };
}

export function isEntityTrappedBySnare(snaredTimerMs?: number): boolean {
  return typeof snaredTimerMs === 'number' && snaredTimerMs > 0;
}

export function isEntitySilencedByTrap(silencedTimerMs?: number): boolean {
  return typeof silencedTimerMs === 'number' && silencedTimerMs > 0;
}
