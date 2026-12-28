import {
  isAnyStairsFloorKey,
  isBridgeFloorKey,
  isHazardousFloorKey,
  isLavaSurfaceKey,
  isWaterSurfaceKey,
} from '../engine/orthogonalAutotileAtlas';
import type { CustomRailTile, Direction, GridPoint, TileType, WallThemeId } from './types';

export type MapPropKind =
  // Sheet A (original 10)
  | 'bush'
  | 'flowers'
  | 'mushroom'
  | 'log'
  | 'stump'
  | 'cactus'
  | 'pillar_broken'
  | 'cracked_slab'
  | 'banner'
  | 'bone_pile'
  // Sheet B (original 10)
  | 'coral_shell'
  | 'lantern'
  | 'brazier'
  | 'crystal'
  | 'lava_vent'
  | 'mine_sign'
  | 'barrel_deco'
  | 'crate_small'
  | 'flag_red'
  | 'flag_blue'
  // Sheet C (Decoration Update — 10 new floor & shoreline props)
  | 'fern_cluster'
  | 'lily_pad'
  | 'reeds'
  | 'ice_shard'
  | 'snow_drift'
  | 'sand_skull'
  | 'rune_circle'
  | 'moss_rocks'
  | 'cobble_rubble'
  | 'charred_stump'
  // Sheet D (Decoration Update — 10 new wall-mounted & corner props)
  | 'wall_vine'
  | 'wall_torch'
  | 'wall_shield'
  | 'wall_rune_crack'
  | 'wall_icicle'
  | 'wall_lava_grate'
  | 'corner_cobweb'
  | 'wall_banner_royal'
  | 'wall_chain'
  | 'moss_arch';

export type MapPropCategory = 'nature' | 'ruins' | 'light' | 'arena' | 'walls' | 'shores';

export type PropBlastReaction =
  | 'burn'
  | 'shatter'
  | 'splinter'
  | 'scorch'
  | 'extinguish'
  | 'none';

export type PropDamageState = 'intact' | 'scorched' | 'destroyed';

export type CombatDecalKind =
  | 'scorch'
  | 'ash'
  | 'splinters'
  | 'shards'
  | 'frost_puddle'
  | 'slag_crack'
  | 'splash';

export type PropDensityLevel = 'low' | 'medium' | 'high' | 'dense';

export type AutoDecorateLayerScope = 'all' | 'ground' | 'walls' | 'lights';

export interface MapProp {
  gx: number;
  gy: number;
  kind: MapPropKind;
  variant?: number;
}

export interface MapPropDef {
  kind: MapPropKind;
  label: string;
  category: MapPropCategory;
  layer: 'ground' | 'low' | 'wall';
  biomes: readonly WallThemeId[];
  glowColor?: string;
  glowRadiusPx?: number;
  blastReaction: PropBlastReaction;
  decalOnBlast?: CombatDecalKind;
  rustles?: boolean;
  /** Walkable tall foliage that partially camouflages entities, rustles on movement, and clears on blast. */
  stealth?: boolean;
  /** Allows placement on solid wall faces (south-exposed walls or corners) in addition to empty floors. */
  wallMountable?: boolean;
  /** Allows placement on water tiles (e.g., lily pads). */
  waterAllowed?: boolean;
}

export interface PropRuntimeState {
  gx: number;
  gy: number;
  kind: MapPropKind;
  damageState: PropDamageState;
  rustleTimerMs: number;
  rustleDir: 1 | -1;
  flashTimerMs: number;
  extinguishTimerMs: number;
}

export interface CombatDecal {
  x: number;
  y: number;
  gx: number;
  gy: number;
  kind: CombatDecalKind;
  angle: number;
  scale: number;
  alpha: number;
  seed: number;
}

export interface PropBurstEvent {
  gx: number;
  gy: number;
  x: number;
  y: number;
  kind: MapPropKind;
  reaction: PropBlastReaction;
  color: string;
  secondaryColor: string;
}

export interface ContextualWallAttachment {
  gx: number;
  gy: number;
  kind: MapPropKind;
  slot: 'south_face' | 'corner_nw' | 'corner_ne' | 'shore_water' | 'shore_lava';
  variant: number;
}

export const PROP_DENSITY_OPTIONS: ReadonlyArray<{
  id: PropDensityLevel;
  label: string;
  ratio: number;
}> = [
  { id: 'low', label: 'Baja', ratio: 0.08 },
  { id: 'medium', label: 'Media', ratio: 0.14 },
  { id: 'high', label: 'Alta', ratio: 0.21 },
  { id: 'dense', label: 'Densa', ratio: 0.29 },
] as const;

export const MAX_MAP_PROPS = 260;
export const MAX_COMBAT_DECALS = 96;

export const MAP_PROP_ORDER: readonly MapPropKind[] = [
  // Original 20
  'bush',
  'flowers',
  'mushroom',
  'log',
  'stump',
  'cactus',
  'pillar_broken',
  'cracked_slab',
  'banner',
  'bone_pile',
  'coral_shell',
  'lantern',
  'brazier',
  'crystal',
  'lava_vent',
  'mine_sign',
  'barrel_deco',
  'crate_small',
  'flag_red',
  'flag_blue',
  // Sheet C (10 new floor/shore props)
  'fern_cluster',
  'lily_pad',
  'reeds',
  'ice_shard',
  'snow_drift',
  'sand_skull',
  'rune_circle',
  'moss_rocks',
  'cobble_rubble',
  'charred_stump',
  // Sheet D (10 new wall/corner props)
  'wall_vine',
  'wall_torch',
  'wall_shield',
  'wall_rune_crack',
  'wall_icicle',
  'wall_lava_grate',
  'corner_cobweb',
  'wall_banner_royal',
  'wall_chain',
  'moss_arch',
] as const;

export const MAP_PROPS_CATALOG: Record<MapPropKind, MapPropDef> = {
  bush: {
    kind: 'bush',
    label: 'Arbusto',
    category: 'nature',
    layer: 'low',
    biomes: ['moss', 'stone', 'coral', 'ice', 'sandstone', 'obsidian', 'volcanic'],
    blastReaction: 'burn',
    decalOnBlast: 'ash',
    rustles: true,
    stealth: true,
  },
  flowers: {
    kind: 'flowers',
    label: 'Flores',
    category: 'nature',
    layer: 'ground',
    biomes: ['moss', 'stone', 'coral'],
    blastReaction: 'burn',
    decalOnBlast: 'ash',
    rustles: true,
  },
  mushroom: {
    kind: 'mushroom',
    label: 'Hongo',
    category: 'nature',
    layer: 'ground',
    biomes: ['moss', 'obsidian'],
    blastReaction: 'burn',
    decalOnBlast: 'ash',
    rustles: true,
  },
  log: {
    kind: 'log',
    label: 'Tronco',
    category: 'nature',
    layer: 'ground',
    biomes: ['moss', 'stone'],
    blastReaction: 'splinter',
    decalOnBlast: 'splinters',
  },
  stump: {
    kind: 'stump',
    label: 'Tocón',
    category: 'nature',
    layer: 'low',
    biomes: ['moss', 'stone'],
    blastReaction: 'scorch',
    decalOnBlast: 'ash',
  },
  cactus: {
    kind: 'cactus',
    label: 'Cactus',
    category: 'nature',
    layer: 'low',
    biomes: ['sandstone', 'volcanic'],
    blastReaction: 'splinter',
    decalOnBlast: 'splinters',
    rustles: true,
  },
  pillar_broken: {
    kind: 'pillar_broken',
    label: 'Pilar Roto',
    category: 'ruins',
    layer: 'low',
    biomes: ['stone', 'sandstone', 'obsidian'],
    blastReaction: 'scorch',
    decalOnBlast: 'scorch',
  },
  cracked_slab: {
    kind: 'cracked_slab',
    label: 'Losa Rota',
    category: 'ruins',
    layer: 'ground',
    biomes: ['stone', 'ice', 'obsidian', 'sandstone'],
    blastReaction: 'scorch',
    decalOnBlast: 'scorch',
  },
  banner: {
    kind: 'banner',
    label: 'Estandarte',
    category: 'ruins',
    layer: 'low',
    biomes: ['stone', 'obsidian', 'volcanic'],
    blastReaction: 'burn',
    decalOnBlast: 'ash',
    rustles: true,
  },
  bone_pile: {
    kind: 'bone_pile',
    label: 'Huesos',
    category: 'ruins',
    layer: 'ground',
    biomes: ['sandstone', 'volcanic', 'obsidian'],
    blastReaction: 'shatter',
    decalOnBlast: 'scorch',
  },
  coral_shell: {
    kind: 'coral_shell',
    label: 'Concha',
    category: 'shores',
    layer: 'ground',
    biomes: ['coral', 'ice'],
    blastReaction: 'shatter',
    decalOnBlast: 'shards',
  },
  lantern: {
    kind: 'lantern',
    label: 'Farol',
    category: 'light',
    layer: 'low',
    biomes: ['stone', 'moss', 'ice', 'sandstone'],
    glowColor: '#fbbf24',
    glowRadiusPx: 82,
    blastReaction: 'extinguish',
    decalOnBlast: 'scorch',
    rustles: true,
  },
  brazier: {
    kind: 'brazier',
    label: 'Brasero',
    category: 'light',
    layer: 'low',
    biomes: ['volcanic', 'obsidian', 'stone', 'sandstone'],
    glowColor: '#fb923c',
    glowRadiusPx: 92,
    blastReaction: 'scorch',
    decalOnBlast: 'slag_crack',
  },
  crystal: {
    kind: 'crystal',
    label: 'Cristal',
    category: 'light',
    layer: 'low',
    biomes: ['ice', 'obsidian', 'coral'],
    glowColor: '#38bdf8',
    glowRadiusPx: 78,
    blastReaction: 'shatter',
    decalOnBlast: 'shards',
  },
  lava_vent: {
    kind: 'lava_vent',
    label: 'Grieta Lava',
    category: 'light',
    layer: 'ground',
    biomes: ['volcanic', 'obsidian'],
    glowColor: '#f97316',
    glowRadiusPx: 66,
    blastReaction: 'scorch',
    decalOnBlast: 'slag_crack',
  },
  mine_sign: {
    kind: 'mine_sign',
    label: 'Señal Mina',
    category: 'arena',
    layer: 'low',
    biomes: ['stone', 'sandstone', 'volcanic', 'moss'],
    blastReaction: 'splinter',
    decalOnBlast: 'splinters',
    rustles: true,
  },
  barrel_deco: {
    kind: 'barrel_deco',
    label: 'Barril',
    category: 'arena',
    layer: 'low',
    biomes: ['stone', 'moss', 'coral', 'sandstone'],
    blastReaction: 'splinter',
    decalOnBlast: 'splinters',
  },
  crate_small: {
    kind: 'crate_small',
    label: 'Cajita',
    category: 'arena',
    layer: 'low',
    biomes: ['stone', 'sandstone', 'ice', 'moss'],
    blastReaction: 'splinter',
    decalOnBlast: 'splinters',
  },
  flag_red: {
    kind: 'flag_red',
    label: 'Bandera Roja',
    category: 'arena',
    layer: 'low',
    biomes: ['stone', 'moss', 'volcanic', 'sandstone', 'ice', 'coral', 'obsidian'],
    blastReaction: 'burn',
    decalOnBlast: 'ash',
    rustles: true,
  },
  flag_blue: {
    kind: 'flag_blue',
    label: 'Bandera Azul',
    category: 'arena',
    layer: 'low',
    biomes: ['stone', 'moss', 'volcanic', 'sandstone', 'ice', 'coral', 'obsidian'],
    blastReaction: 'burn',
    decalOnBlast: 'ash',
    rustles: true,
  },
  // === Sheet C: New Floor, Nature & Shoreline Props ===
  fern_cluster: {
    kind: 'fern_cluster',
    label: 'Helecho',
    category: 'nature',
    layer: 'low',
    biomes: ['moss', 'stone', 'coral', 'ice', 'sandstone', 'obsidian', 'volcanic'],
    blastReaction: 'burn',
    decalOnBlast: 'ash',
    rustles: true,
    stealth: true,
  },
  lily_pad: {
    kind: 'lily_pad',
    label: 'Nenúfar',
    category: 'shores',
    layer: 'ground',
    biomes: ['moss', 'coral', 'stone'],
    blastReaction: 'burn',
    decalOnBlast: 'splash',
    rustles: true,
    waterAllowed: true,
  },
  reeds: {
    kind: 'reeds',
    label: 'Juncos',
    category: 'shores',
    layer: 'low',
    biomes: ['moss', 'coral', 'stone', 'sandstone', 'ice', 'obsidian', 'volcanic'],
    blastReaction: 'burn',
    decalOnBlast: 'ash',
    rustles: true,
    stealth: true,
  },
  ice_shard: {
    kind: 'ice_shard',
    label: 'Esquirla Hielo',
    category: 'shores',
    layer: 'low',
    biomes: ['ice', 'coral'],
    glowColor: '#7dd3fc',
    glowRadiusPx: 62,
    blastReaction: 'shatter',
    decalOnBlast: 'frost_puddle',
  },
  snow_drift: {
    kind: 'snow_drift',
    label: 'Nieve',
    category: 'nature',
    layer: 'ground',
    biomes: ['ice'],
    blastReaction: 'shatter',
    decalOnBlast: 'frost_puddle',
    rustles: true,
  },
  sand_skull: {
    kind: 'sand_skull',
    label: 'Cráneo Arena',
    category: 'ruins',
    layer: 'ground',
    biomes: ['sandstone', 'volcanic'],
    blastReaction: 'shatter',
    decalOnBlast: 'scorch',
  },
  rune_circle: {
    kind: 'rune_circle',
    label: 'Runa Suelo',
    category: 'ruins',
    layer: 'ground',
    biomes: ['obsidian', 'stone', 'ice'],
    glowColor: '#38bdf8',
    glowRadiusPx: 64,
    blastReaction: 'scorch',
    decalOnBlast: 'scorch',
  },
  moss_rocks: {
    kind: 'moss_rocks',
    label: 'Rocas Musgo',
    category: 'shores',
    layer: 'ground',
    biomes: ['moss', 'stone', 'coral'],
    blastReaction: 'scorch',
    decalOnBlast: 'scorch',
  },
  cobble_rubble: {
    kind: 'cobble_rubble',
    label: 'Escombro',
    category: 'ruins',
    layer: 'ground',
    biomes: ['stone', 'sandstone', 'volcanic', 'obsidian'],
    blastReaction: 'scorch',
    decalOnBlast: 'scorch',
  },
  charred_stump: {
    kind: 'charred_stump',
    label: 'Tocón Quemado',
    category: 'nature',
    layer: 'low',
    biomes: ['volcanic', 'obsidian', 'stone'],
    glowColor: '#f97316',
    glowRadiusPx: 44,
    blastReaction: 'scorch',
    decalOnBlast: 'ash',
  },
  // === Sheet D: Wall-Mounted, Corner & Architectural Props ===
  wall_vine: {
    kind: 'wall_vine',
    label: 'Enredadera',
    category: 'walls',
    layer: 'wall',
    biomes: ['moss', 'stone', 'coral'],
    blastReaction: 'burn',
    decalOnBlast: 'ash',
    rustles: true,
    wallMountable: true,
  },
  wall_torch: {
    kind: 'wall_torch',
    label: 'Antorcha Arcana',
    category: 'light',
    layer: 'wall',
    biomes: ['stone', 'obsidian', 'ice', 'moss', 'coral'],
    glowColor: '#2dd4bf',
    glowRadiusPx: 88,
    blastReaction: 'extinguish',
    decalOnBlast: 'scorch',
    wallMountable: true,
  },
  wall_shield: {
    kind: 'wall_shield',
    label: 'Escudo Muro',
    category: 'walls',
    layer: 'wall',
    biomes: ['stone', 'sandstone', 'obsidian'],
    blastReaction: 'scorch',
    decalOnBlast: 'scorch',
    wallMountable: true,
  },
  wall_rune_crack: {
    kind: 'wall_rune_crack',
    label: 'Grieta Rúnica',
    category: 'walls',
    layer: 'wall',
    biomes: ['obsidian', 'ice', 'stone'],
    glowColor: '#a855f7',
    glowRadiusPx: 62,
    blastReaction: 'scorch',
    decalOnBlast: 'scorch',
    wallMountable: true,
  },
  wall_icicle: {
    kind: 'wall_icicle',
    label: 'Estalactitas',
    category: 'walls',
    layer: 'wall',
    biomes: ['ice', 'coral'],
    glowColor: '#bae6fd',
    glowRadiusPx: 44,
    blastReaction: 'shatter',
    decalOnBlast: 'frost_puddle',
    wallMountable: true,
  },
  wall_lava_grate: {
    kind: 'wall_lava_grate',
    label: 'Rejilla Magma',
    category: 'walls',
    layer: 'wall',
    biomes: ['volcanic', 'obsidian'],
    glowColor: '#f97316',
    glowRadiusPx: 72,
    blastReaction: 'scorch',
    decalOnBlast: 'slag_crack',
    wallMountable: true,
  },
  corner_cobweb: {
    kind: 'corner_cobweb',
    label: 'Telaraña',
    category: 'walls',
    layer: 'wall',
    biomes: ['stone', 'obsidian', 'moss', 'sandstone', 'volcanic'],
    blastReaction: 'burn',
    decalOnBlast: 'ash',
    rustles: true,
    wallMountable: true,
  },
  wall_banner_royal: {
    kind: 'wall_banner_royal',
    label: 'Tapiz Real',
    category: 'walls',
    layer: 'wall',
    biomes: ['stone', 'obsidian', 'sandstone', 'volcanic'],
    blastReaction: 'burn',
    decalOnBlast: 'ash',
    rustles: true,
    wallMountable: true,
  },
  wall_chain: {
    kind: 'wall_chain',
    label: 'Cadena',
    category: 'walls',
    layer: 'wall',
    biomes: ['obsidian', 'volcanic', 'stone', 'ice'],
    blastReaction: 'scorch',
    decalOnBlast: 'scorch',
    rustles: true,
    wallMountable: true,
  },
  moss_arch: {
    kind: 'moss_arch',
    label: 'Arco Musgo',
    category: 'walls',
    layer: 'wall',
    biomes: ['moss', 'stone', 'coral'],
    blastReaction: 'scorch',
    decalOnBlast: 'scorch',
    wallMountable: true,
  },
};

export const MAP_PROP_CATEGORIES: ReadonlyArray<{ id: MapPropCategory | 'all'; label: string }> = [
  { id: 'all', label: 'Todos' },
  { id: 'nature', label: 'Natura' },
  { id: 'ruins', label: 'Ruinas' },
  { id: 'shores', label: 'Orillas' },
  { id: 'walls', label: 'Muros' },
  { id: 'light', label: 'Luz' },
  { id: 'arena', label: 'Arena' },
] as const;

const VALID_PROP_SET = new Set<string>(MAP_PROP_ORDER);

export function isMapPropKind(v: unknown): v is MapPropKind {
  return typeof v === 'string' && VALID_PROP_SET.has(v);
}

export function getMapPropDef(kind: MapPropKind): MapPropDef {
  return MAP_PROPS_CATALOG[kind];
}

export const STEALTH_VEGETATION_KINDS: readonly MapPropKind[] = ['bush', 'fern_cluster', 'reeds'] as const;

export function isStealthVegetationKind(kind: MapPropKind | undefined | null): boolean {
  if (!kind) return false;
  return Boolean(MAP_PROPS_CATALOG[kind]?.stealth);
}

export function getStealthVegetationKindsForBiome(biome: WallThemeId): MapPropKind[] {
  switch (biome) {
    case 'moss':
      return ['bush', 'fern_cluster', 'reeds'];
    case 'coral':
      return ['reeds', 'fern_cluster', 'bush'];
    case 'sandstone':
      return ['bush', 'reeds', 'fern_cluster'];
    case 'ice':
      return ['bush', 'fern_cluster', 'reeds'];
    case 'volcanic':
      return ['bush', 'fern_cluster', 'reeds'];
    case 'obsidian':
      return ['fern_cluster', 'bush', 'reeds'];
    case 'stone':
    default:
      return ['bush', 'fern_cluster', 'reeds'];
  }
}

export function getStealthVegetationStateAt(
  states: ReadonlyMap<string, PropRuntimeState> | undefined | null,
  gx: number,
  gy: number
): PropRuntimeState | null {
  if (!states) return null;
  const st = states.get(`${gx},${gy}`);
  if (!st || st.damageState === 'destroyed') return null;
  return isStealthVegetationKind(st.kind) ? st : null;
}

export function isCellInStealthVegetation(
  states: ReadonlyMap<string, PropRuntimeState> | undefined | null,
  gx: number,
  gy: number
): boolean {
  return getStealthVegetationStateAt(states, gx, gy) !== null;
}

export function getBiomeStealthDecalKind(biome: WallThemeId): CombatDecalKind {
  if (biome === 'ice') return 'frost_puddle';
  return 'ash';
}

export function getBiomeFoliageBurstColors(biome: WallThemeId): { color: string; secondary: string } {
  switch (biome) {
    case 'ice':
      return { color: '#93c5fd', secondary: '#e0f2fe' };
    case 'volcanic':
      return { color: '#ea580c', secondary: '#44403c' };
    case 'obsidian':
      return { color: '#a855f7', secondary: '#312e81' };
    case 'sandstone':
      return { color: '#ca8a04', secondary: '#78716c' };
    case 'coral':
      return { color: '#2dd4bf', secondary: '#0f766e' };
    case 'stone':
      return { color: '#84cc16', secondary: '#57534e' };
    case 'moss':
    default:
      return { color: '#4ade80', secondary: '#166534' };
  }
}

export function getBurstColorsForProp(kind: MapPropKind): { color: string; secondary: string } {
  const def = MAP_PROPS_CATALOG[kind];
  switch (def.blastReaction) {
    case 'burn':
      return { color: '#fb923c', secondary: '#57534e' };
    case 'splinter':
      return { color: '#b45309', secondary: '#78350f' };
    case 'shatter':
      if (kind === 'ice_shard' || kind === 'wall_icicle' || kind === 'crystal') {
        return { color: '#7dd3fc', secondary: '#e0f2fe' };
      }
      return { color: '#cbd5e1', secondary: '#94a3b8' };
    case 'extinguish':
      return { color: def.glowColor ?? '#fbbf24', secondary: '#64748b' };
    case 'scorch':
      return { color: '#78716c', secondary: '#292524' };
    default:
      return { color: '#cbd5e1', secondary: '#64748b' };
  }
}

export function sanitizeMapProps(
  props: unknown,
  width: number,
  height: number,
  tiles?: readonly (readonly TileType[])[],
  voidMask?: readonly (readonly boolean[])[]
): MapProp[] | undefined {
  if (!Array.isArray(props)) return undefined;
  const seen = new Set<string>();
  const out: MapProp[] = [];
  for (const item of props) {
    if (out.length >= MAX_MAP_PROPS) break;
    if (!item || typeof item !== 'object') continue;
    const raw = item as { gx?: unknown; gy?: unknown; kind?: unknown; variant?: unknown };
    if (!Number.isInteger(raw.gx) || !Number.isInteger(raw.gy) || !isMapPropKind(raw.kind)) continue;
    const gx = raw.gx as number;
    const gy = raw.gy as number;
    const def = MAP_PROPS_CATALOG[raw.kind];
    if (def.wallMountable) {
      if (gx < 0 || gy < 0 || gx >= width || gy >= height) continue;
    } else {
      if (gx <= 0 || gy <= 0 || gx >= width - 1 || gy >= height - 1) continue;
    }
    if (voidMask?.[gy]?.[gx]) continue;
    if (tiles) {
      const tile = tiles[gy]?.[gx];
      if (def.wallMountable) {
        if (tile !== 1 && tile !== 0) continue; // WALL face or empty anchor
      } else if (tile !== 0) {
        continue; // EMPTY walkable tiles only
      }
    }
    const key = `${gx},${gy}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const variant =
      typeof raw.variant === 'number' && Number.isInteger(raw.variant) && raw.variant >= 0 && raw.variant <= 3
        ? raw.variant
        : 0;
    out.push({ gx, gy, kind: raw.kind, variant });
  }
  return out.length > 0 ? out : undefined;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashStringSeed(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export interface AutoDecorateInput {
  name?: string;
  width: number;
  height: number;
  tiles: readonly (readonly TileType[])[];
  floorTiles: readonly (readonly (string | null)[])[];
  platformOverlays?: readonly (readonly (string | null)[])[];
  edgeStairs?: readonly (readonly (number | null)[])[];
  voidMask: readonly (readonly boolean[])[];
  rails: readonly CustomRailTile[];
  customSpawns?: readonly GridPoint[];
  wallTheme?: WallThemeId;
  wallThemes?: readonly (readonly (WallThemeId | null)[])[];
}

export interface AutoDecorateOptions {
  density?: PropDensityLevel;
  layerScope?: AutoDecorateLayerScope;
  existingProps?: readonly MapProp[];
  /** Optional list of doorway/corridor cells that stealth vegetation must keep clear. */
  blockedCells?: readonly GridPoint[];
}

function getDensityRatio(density: PropDensityLevel | undefined): number {
  return PROP_DENSITY_OPTIONS.find((o) => o.id === density)?.ratio ?? 0.14;
}

/**
 * Generates organic walkable stealth-vegetation clusters on dry empty tiles.
 * Mirrors destructible-block placement rules (avoids spawns, doorways, bridges,
 * stairs, water/lava, rails, and abyss voids) so every biome gets interactive cover.
 */
export function generateStealthVegetationPatchProps(
  map: AutoDecorateInput,
  seed?: number,
  options?: {
    existingUsed?: Set<string>;
    blockedCells?: readonly GridPoint[];
    targetRatio?: number;
    maxCount?: number;
  }
): MapProp[] {
  const { width, height, tiles, floorTiles, platformOverlays, edgeStairs, voidMask, rails, customSpawns } = map;
  const biome: WallThemeId = map.wallTheme ?? 'stone';
  const rng = mulberry32(seed ?? hashStringSeed(`${map.name ?? 'map'}-${width}x${height}-${biome}-stealth-v1`));
  const pool = getStealthVegetationKindsForBiome(biome);
  const railKeys = new Set(rails.map((r) => `${r.gx},${r.gy}`));
  const blocked = new Set((options?.blockedCells ?? []).map((p) => `${p.x},${p.y}`));
  const used = options?.existingUsed ? new Set(options.existingUsed) : new Set<string>();
  const spawns: GridPoint[] =
    customSpawns && customSpawns.length > 0
      ? [...customSpawns]
      : [
          { x: 1, y: 1 },
          { x: width - 2, y: 1 },
          { x: 1, y: height - 2 },
          { x: width - 2, y: height - 2 },
        ];

  const isNearSpawn = (gx: number, gy: number): boolean =>
    spawns.some((sp) => Math.abs(sp.x - gx) + Math.abs(sp.y - gy) <= 2);

  const isValidStealthCell = (gx: number, gy: number): boolean => {
    if (gx <= 0 || gy <= 0 || gx >= width - 1 || gy >= height - 1) return false;
    if (voidMask[gy]?.[gx]) return false;
    if (tiles[gy]?.[gx] !== 0) return false;
    const key = `${gx},${gy}`;
    if (used.has(key) || blocked.has(key) || railKeys.has(key)) return false;
    if (isNearSpawn(gx, gy)) return false;
    const floorKey = floorTiles[gy]?.[gx] ?? null;
    const overlayKey = platformOverlays?.[gy]?.[gx] ?? null;
    if (isBridgeFloorKey(floorKey) || isBridgeFloorKey(overlayKey)) return false;
    if (isAnyStairsFloorKey(floorKey) || isAnyStairsFloorKey(overlayKey)) return false;
    if (edgeStairs?.[gy]?.[gx]) return false;
    if (isHazardousFloorKey(floorKey, overlayKey)) return false;
    // Never clog narrow 1-tile bridge entrances or tight chokepoints
    const adjBridge = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ].some(([dx, dy]) => {
      const ok = platformOverlays?.[gy + dy]?.[gx + dx] ?? null;
      const fk = floorTiles[gy + dy]?.[gx + dx] ?? null;
      return isBridgeFloorKey(ok) || isBridgeFloorKey(fk) || isAnyStairsFloorKey(ok);
    });
    if (adjBridge) return false;
    return true;
  };

  const candidates: GridPoint[] = [];
  for (let gy = 1; gy < height - 1; gy++) {
    for (let gx = 1; gx < width - 1; gx++) {
      if (isValidStealthCell(gx, gy)) candidates.push({ x: gx, y: gy });
    }
  }
  if (candidates.length === 0) return [];

  for (let i = candidates.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = candidates[i];
    candidates[i] = candidates[j];
    candidates[j] = tmp;
  }

  const targetRatio = options?.targetRatio ?? 0.085;
  const maxAllowed = options?.maxCount ?? MAX_MAP_PROPS;
  const targetCount = Math.min(maxAllowed, Math.max(2, Math.round(candidates.length * targetRatio)));
  const out: MapProp[] = [];

  for (const seedCell of candidates) {
    if (out.length >= targetCount) break;
    const sk = `${seedCell.x},${seedCell.y}`;
    if (used.has(sk)) continue;

    // Grow a small organic 2–4 tile foliage patch
    const patchSize = 2 + Math.floor(rng() * 3);
    const kind = pool[Math.floor(rng() * pool.length)];
    const queue: GridPoint[] = [seedCell];
    let placedInPatch = 0;

    while (queue.length > 0 && placedInPatch < patchSize && out.length < targetCount) {
      const curr = queue.shift()!;
      const ck = `${curr.x},${curr.y}`;
      if (used.has(ck) || !isValidStealthCell(curr.x, curr.y)) continue;
      used.add(ck);
      out.push({
        gx: curr.x,
        gy: curr.y,
        kind: placedInPatch === 0 || rng() < 0.72 ? kind : pool[Math.floor(rng() * pool.length)],
        variant: Math.floor(rng() * 4),
      });
      placedInPatch += 1;

      const dirs = [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ];
      for (let i = dirs.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        const tmp = dirs[i];
        dirs[i] = dirs[j];
        dirs[j] = tmp;
      }
      for (const [dx, dy] of dirs) {
        const nx = curr.x + dx;
        const ny = curr.y + dy;
        if (!used.has(`${nx},${ny}`) && isValidStealthCell(nx, ny)) {
          queue.push({ x: nx, y: ny });
        }
      }
    }
  }

  return out;
}

/**
 * Generates atmospheric, non-blocking biome decorations on safe empty cells,
 * shoreline edges, water lilypads, and south-facing walls.
 * Never places walkable props on walls, destructible blocks, abyss voids, rails, bridges,
 * stairs, unbridged water/lava (except lily_pad on water), or inside spawn protection zones.
 */
export function autoDecorateMap(
  map: AutoDecorateInput,
  seed?: number,
  options: AutoDecorateOptions = {}
): MapProp[] {
  const { width, height, tiles, floorTiles, platformOverlays, edgeStairs, voidMask, rails, customSpawns } = map;
  const biome: WallThemeId = map.wallTheme ?? 'stone';
  const densityRatio = getDensityRatio(options.density);
  const scope: AutoDecorateLayerScope = options.layerScope ?? 'all';
  const rng = mulberry32(seed ?? hashStringSeed(`${map.name ?? 'map'}-${width}x${height}-${biome}-deco-v2`));

  const railKeys = new Set(rails.map((r) => `${r.gx},${r.gy}`));
  const spawns: GridPoint[] =
    customSpawns && customSpawns.length > 0
      ? [...customSpawns]
      : [
          { x: 1, y: 1 },
          { x: width - 2, y: 1 },
          { x: 1, y: height - 2 },
          { x: width - 2, y: height - 2 },
        ];

  const isNearSpawn = (gx: number, gy: number): boolean =>
    spawns.some((sp) => Math.abs(sp.x - gx) + Math.abs(sp.y - gy) <= 2);

  // Preserve props from untouched layers when doing a scoped auto-decorate pass
  const props: MapProp[] = [];
  const used = new Set<string>();
  if (scope !== 'all' && options.existingProps) {
    for (const p of options.existingProps) {
      const def = MAP_PROPS_CATALOG[p.kind];
      const matchesScope =
        (scope === 'ground' && (def.layer === 'ground' || (def.layer === 'low' && def.category !== 'light'))) ||
        (scope === 'walls' && def.layer === 'wall') ||
        (scope === 'lights' && def.category === 'light');
      if (!matchesScope) {
        props.push({ ...p });
        used.add(`${p.gx},${p.gy}`);
      }
    }
  }

  const biomeProps = MAP_PROP_ORDER.filter((k) => {
    if (k === 'flag_red' || k === 'flag_blue') return false;
    return MAP_PROPS_CATALOG[k].biomes.includes(biome);
  });
  const groundPool = biomeProps.filter((k) => MAP_PROPS_CATALOG[k].layer === 'ground' && !MAP_PROPS_CATALOG[k].waterAllowed);
  const lightFloorPool = biomeProps.filter((k) => MAP_PROPS_CATALOG[k].category === 'light' && MAP_PROPS_CATALOG[k].layer !== 'wall');
  const shorePool = biomeProps.filter((k) => MAP_PROPS_CATALOG[k].category === 'shores' && !MAP_PROPS_CATALOG[k].waterAllowed);
  const generalPool = biomeProps.filter(
    (k) => MAP_PROPS_CATALOG[k].category !== 'light' && MAP_PROPS_CATALOG[k].layer !== 'wall' && !MAP_PROPS_CATALOG[k].waterAllowed
  );
  const wallPool = biomeProps.filter((k) => MAP_PROPS_CATALOG[k].layer === 'wall' && MAP_PROPS_CATALOG[k].category !== 'light');
  const wallLightPool = biomeProps.filter((k) => MAP_PROPS_CATALOG[k].layer === 'wall' && MAP_PROPS_CATALOG[k].category === 'light');

  const isWallAdj = (gx: number, gy: number): boolean =>
    tiles[gy - 1]?.[gx] === 1 ||
    tiles[gy + 1]?.[gx] === 1 ||
    tiles[gy]?.[gx - 1] === 1 ||
    tiles[gy]?.[gx + 1] === 1;

  const isWaterAdj = (gx: number, gy: number): boolean => {
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const fk = floorTiles[gy + dy]?.[gx + dx] ?? null;
      const ok = platformOverlays?.[gy + dy]?.[gx + dx] ?? null;
      if (isWaterSurfaceKey(fk) && !isBridgeFloorKey(ok) && !isAnyStairsFloorKey(ok)) return true;
    }
    return false;
  };

  const pick = <T,>(arr: readonly T[]): T => arr[Math.floor(rng() * arr.length)];
  const lightPositions: GridPoint[] = props
    .filter((p) => MAP_PROPS_CATALOG[p.kind].category === 'light')
    .map((p) => ({ x: p.gx, y: p.gy }));

  const canPlaceLightAt = (gx: number, gy: number): boolean =>
    lightPositions.every((lp) => Math.abs(lp.x - gx) + Math.abs(lp.y - gy) >= 4);

  // Pass 1: Place subtle team flags near spawn borders when generating all/ground layers
  if ((scope === 'all' || scope === 'ground') && spawns.length >= 2) {
    const flagPairs: Array<{ sp: GridPoint; kind: MapPropKind }> = [
      { sp: spawns[0], kind: 'flag_blue' },
      { sp: spawns[1], kind: 'flag_red' },
    ];
    for (const fp of flagPairs) {
      const dx = fp.sp.x < width / 2 ? 1 : -1;
      const dy = fp.sp.y < height / 2 ? 1 : -1;
      const candidatesFlag = [
        { x: fp.sp.x + dx * 2, y: fp.sp.y + dy },
        { x: fp.sp.x + dx, y: fp.sp.y + dy * 2 },
        { x: fp.sp.x + dx * 3, y: fp.sp.y },
      ];
      for (const cf of candidatesFlag) {
        if (cf.x <= 0 || cf.y <= 0 || cf.x >= width - 1 || cf.y >= height - 1) continue;
        if (voidMask[cf.y]?.[cf.x] || tiles[cf.y]?.[cf.x] !== 0 || railKeys.has(`${cf.x},${cf.y}`)) continue;
        const fk = floorTiles[cf.y]?.[cf.x] ?? null;
        const ok = platformOverlays?.[cf.y]?.[cf.x] ?? null;
        if (isHazardousFloorKey(fk, ok) || isBridgeFloorKey(fk) || isBridgeFloorKey(ok)) continue;
        const key = `${cf.x},${cf.y}`;
        if (used.has(key)) continue;
        used.add(key);
        props.push({ gx: cf.x, gy: cf.y, kind: fp.kind, variant: 0 });
        break;
      }
    }
  }

  // Pass 2: Wall-mounted ornaments on south-facing walls (only when scope is 'all' | 'walls' | 'lights')
  if (scope === 'all' || scope === 'walls' || scope === 'lights') {
    const wallCandidates: Array<{ gx: number; gy: number; isCorner: boolean }> = [];
    for (let gy = 0; gy < height - 1; gy++) {
      for (let gx = 1; gx < width - 1; gx++) {
        if (voidMask[gy]?.[gx] || tiles[gy]?.[gx] !== 1) continue;
        if (tiles[gy + 1]?.[gx] !== 0 || voidMask[gy + 1]?.[gx]) continue;
        const isCorner = tiles[gy]?.[gx - 1] === 1 && tiles[gy]?.[gx + 1] === 1 && (tiles[gy + 1]?.[gx - 1] === 1 || tiles[gy + 1]?.[gx + 1] === 1);
        wallCandidates.push({ gx, gy, isCorner });
      }
    }
    for (let i = wallCandidates.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = wallCandidates[i];
      wallCandidates[i] = wallCandidates[j];
      wallCandidates[j] = tmp;
    }

    const wallTarget = Math.min(
      Math.max(4, Math.round(wallCandidates.length * Math.min(0.45, densityRatio * 1.8))),
      MAX_MAP_PROPS - props.length
    );
    let wallPlaced = 0;
    for (const wc of wallCandidates) {
      if (wallPlaced >= wallTarget || props.length >= MAX_MAP_PROPS) break;
      const key = `${wc.gx},${wc.gy}`;
      if (used.has(key)) continue;

      let chosen: MapPropKind | null = null;
      if ((scope === 'all' || scope === 'lights') && wallLightPool.length > 0 && canPlaceLightAt(wc.gx, wc.gy) && rng() < (scope === 'lights' ? 0.55 : 0.25)) {
        chosen = pick(wallLightPool);
        lightPositions.push({ x: wc.gx, y: wc.gy });
      } else if ((scope === 'all' || scope === 'walls') && wc.isCorner && MAP_PROPS_CATALOG.corner_cobweb.biomes.includes(biome) && rng() < 0.45) {
        chosen = 'corner_cobweb';
      } else if ((scope === 'all' || scope === 'walls') && wallPool.length > 0 && rng() < 0.65) {
        chosen = pick(wallPool);
      }
      if (!chosen) continue;
      used.add(key);
      props.push({ gx: wc.gx, gy: wc.gy, kind: chosen, variant: Math.floor(rng() * 4) });
      wallPlaced += 1;
    }
  }

  // Pass 3: Empty walkable floor candidates, shoreline tufts, & optional water lilypads
  if (scope === 'all' || scope === 'ground' || scope === 'lights') {
    const candidates: Array<{
      gx: number;
      gy: number;
      wallAdj: boolean;
      railAdj: boolean;
      waterAdj: boolean;
      isWaterTile: boolean;
    }> = [];
    for (let gy = 1; gy < height - 1; gy++) {
      for (let gx = 1; gx < width - 1; gx++) {
        if (voidMask[gy]?.[gx]) continue;
        if (tiles[gy]?.[gx] !== 0) continue; // EMPTY only
        if (railKeys.has(`${gx},${gy}`)) continue;
        if (isNearSpawn(gx, gy)) continue;
        const floorKey = floorTiles[gy]?.[gx] ?? null;
        const overlayKey = platformOverlays?.[gy]?.[gx] ?? null;
        if (isBridgeFloorKey(floorKey) || isBridgeFloorKey(overlayKey)) continue;
        if (isAnyStairsFloorKey(floorKey) || isAnyStairsFloorKey(overlayKey)) continue;
        if (edgeStairs?.[gy]?.[gx]) continue;

        const isHazard = isHazardousFloorKey(floorKey, overlayKey);
        const isWater = isHazard && isWaterSurfaceKey(floorKey);
        if (isHazard && !isWater) continue; // Never place props inside lava

        candidates.push({
          gx,
          gy,
          wallAdj: isWallAdj(gx, gy),
          railAdj:
            railKeys.has(`${gx + 1},${gy}`) ||
            railKeys.has(`${gx - 1},${gy}`) ||
            railKeys.has(`${gx},${gy + 1}`) ||
            railKeys.has(`${gx},${gy - 1}`),
          waterAdj: !isHazard && isWaterAdj(gx, gy),
          isWaterTile: isWater,
        });
      }
    }

    for (let i = candidates.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = candidates[i];
      candidates[i] = candidates[j];
      candidates[j] = tmp;
    }

    const landCount = candidates.filter((c) => !c.isWaterTile).length;
    const targetFloor = Math.min(
      MAX_MAP_PROPS,
      props.length + Math.max(6, Math.round(landCount * densityRatio))
    );

    for (const c of candidates) {
      if (props.length >= targetFloor || props.length >= MAX_MAP_PROPS) break;
      const key = `${c.gx},${c.gy}`;
      if (used.has(key)) continue;

      if (c.isWaterTile) {
        if (scope !== 'lights' && (biome === 'moss' || biome === 'coral' || biome === 'stone') && rng() < 0.25) {
          used.add(key);
          props.push({ gx: c.gx, gy: c.gy, kind: 'lily_pad', variant: Math.floor(rng() * 4) });
        }
        continue;
      }

      let chosen: MapPropKind | null = null;
      if (scope === 'lights') {
        if (lightFloorPool.length > 0 && canPlaceLightAt(c.gx, c.gy) && rng() < (c.wallAdj ? 0.5 : 0.2)) {
          chosen = pick(lightFloorPool);
          lightPositions.push({ x: c.gx, y: c.gy });
        }
      } else if (c.waterAdj && shorePool.length > 0 && rng() < 0.62) {
        chosen = pick(shorePool);
      } else if (c.railAdj && rng() < 0.28) {
        chosen = 'mine_sign';
      } else if (c.wallAdj && scope === 'all' && lightFloorPool.length > 0 && canPlaceLightAt(c.gx, c.gy) && rng() < 0.34) {
        chosen = pick(lightFloorPool);
        lightPositions.push({ x: c.gx, y: c.gy });
      } else if (c.wallAdj && generalPool.length > 0 && rng() < 0.72) {
        chosen = pick(generalPool);
      } else if (groundPool.length > 0 && rng() < 0.62) {
        chosen = pick(groundPool);
      } else if (generalPool.length > 0 && densityRatio >= 0.2 && rng() < 0.38) {
        chosen = pick(generalPool);
      }

      if (!chosen) continue;
      used.add(key);
      props.push({
        gx: c.gx,
        gy: c.gy,
        kind: chosen,
        variant: Math.floor(rng() * 4),
      });
    }

    // Pass 4: Guarantee organic stealth-vegetation patches faithful to the active biome
    if (scope !== 'lights' && props.length < MAX_MAP_PROPS) {
      const stealthRatio = Math.max(0.06, Math.min(0.14, densityRatio * 0.65));
      const existingStealth = props.filter((p) => isStealthVegetationKind(p.kind)).length;
      const desiredExtra = Math.max(0, Math.round(landCount * stealthRatio) - existingStealth);
      if (desiredExtra > 0) {
        const patchProps = generateStealthVegetationPatchProps(map, (seed ?? hashStringSeed(`${map.name ?? 'map'}-${biome}`)) + 911, {
          existingUsed: used,
          blockedCells: options.blockedCells,
          targetRatio: stealthRatio,
          maxCount: Math.min(desiredExtra, MAX_MAP_PROPS - props.length),
        });
        for (const pp of patchProps) {
          const pk = `${pp.gx},${pp.gy}`;
          if (!used.has(pk) && props.length < MAX_MAP_PROPS) {
            used.add(pk);
            props.push(pp);
          }
        }
      }
    }
  }

  return props;
}

// ===========================================================================
// Contextual Automatic Attachments (zero storage cost — derived from geometry)
// ===========================================================================

function cellHash(gx: number, gy: number, salt = 0): number {
  let h = (gx * 374761393 + gy * 668265263 + salt * 1442695041) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/**
 * Derives subtle, non-blocking pixel-art attachments for south-facing walls,
 * inner wall corners, and water/lava shorelines straight from map geometry.
 * Automatically enriches both newly generated and legacy Community Maps.
 */
export function computeContextualWallDecorations(input: {
  tiles: readonly (readonly TileType[])[];
  voidMask?: readonly (readonly boolean[])[];
  floorTiles?: readonly (readonly (string | null)[])[];
  platformOverlays?: readonly (readonly (string | null)[])[];
  wallTheme?: WallThemeId;
  wallThemes?: readonly (readonly (WallThemeId | null)[])[];
  existingProps?: readonly MapProp[];
}): ContextualWallAttachment[] {
  const { tiles, voidMask, floorTiles, platformOverlays, wallTheme = 'stone', wallThemes, existingProps } = input;
  const height = tiles.length;
  const width = tiles[0]?.length ?? 0;
  const occupied = new Set<string>();
  if (existingProps) {
    for (const p of existingProps) occupied.add(`${p.gx},${p.gy}`);
  }

  const out: ContextualWallAttachment[] = [];
  for (let gy = 0; gy < height; gy++) {
    for (let gx = 0; gx < width; gx++) {
      if (voidMask?.[gy]?.[gx]) continue;
      const t = tiles[gy]?.[gx];
      const theme: WallThemeId = wallThemes?.[gy]?.[gx] ?? wallTheme;
      const h = cellHash(gx, gy, 73);

      // South-exposed solid wall faces
      if (t === 1 && gy + 1 < height && tiles[gy + 1]?.[gx] === 0 && !voidMask?.[gy + 1]?.[gx]) {
        if (occupied.has(`${gx},${gy}`)) continue;
        const leftWall = tiles[gy + 1]?.[gx - 1] === 1 && !voidMask?.[gy + 1]?.[gx - 1];
        const rightWall = tiles[gy + 1]?.[gx + 1] === 1 && !voidMask?.[gy + 1]?.[gx + 1];

        if ((leftWall || rightWall) && h < 0.28) {
          out.push({
            gx,
            gy,
            kind: theme === 'moss' || theme === 'coral' ? 'wall_vine' : theme === 'ice' ? 'wall_icicle' : 'corner_cobweb',
            slot: leftWall ? 'corner_nw' : 'corner_ne',
            variant: Math.floor(h * 100) % 4,
          });
          continue;
        }

        if (h < 0.14) {
          let kind: MapPropKind = 'wall_vine';
          if (theme === 'ice') kind = h < 0.08 ? 'wall_icicle' : 'wall_rune_crack';
          else if (theme === 'volcanic') kind = h < 0.07 ? 'wall_lava_grate' : 'wall_chain';
          else if (theme === 'obsidian') kind = h < 0.06 ? 'wall_rune_crack' : h < 0.1 ? 'wall_chain' : 'wall_banner_royal';
          else if (theme === 'sandstone') kind = h < 0.07 ? 'wall_shield' : 'wall_banner_royal';
          else if (theme === 'coral') kind = h < 0.08 ? 'wall_vine' : 'wall_icicle';
          else if (theme === 'moss') kind = h < 0.09 ? 'wall_vine' : 'moss_arch';
          else kind = h < 0.05 ? 'wall_vine' : h < 0.09 ? 'wall_shield' : 'wall_chain';

          out.push({
            gx,
            gy,
            kind,
            slot: 'south_face',
            variant: Math.floor(h * 97) % 4,
          });
        }
        continue;
      }

      // Subtle shoreline decals on unbridged water/lava edges touching open land
      if (t === 0 && floorTiles) {
        const fk = floorTiles[gy]?.[gx] ?? null;
        const ok = platformOverlays?.[gy]?.[gx] ?? null;
        if (!isHazardousFloorKey(fk, ok)) continue;
        if (occupied.has(`${gx},${gy}`)) continue;
        const touchesLand =
          (tiles[gy - 1]?.[gx] === 0 && !isHazardousFloorKey(floorTiles[gy - 1]?.[gx], platformOverlays?.[gy - 1]?.[gx])) ||
          (tiles[gy + 1]?.[gx] === 0 && !isHazardousFloorKey(floorTiles[gy + 1]?.[gx], platformOverlays?.[gy + 1]?.[gx])) ||
          (tiles[gy]?.[gx - 1] === 0 && !isHazardousFloorKey(floorTiles[gy]?.[gx - 1], platformOverlays?.[gy]?.[gx - 1])) ||
          (tiles[gy]?.[gx + 1] === 0 && !isHazardousFloorKey(floorTiles[gy]?.[gx + 1], platformOverlays?.[gy]?.[gx + 1]));
        if (!touchesLand) continue;
        if (isWaterSurfaceKey(fk) && h < 0.22 && (theme === 'moss' || theme === 'coral' || theme === 'stone')) {
          out.push({ gx, gy, kind: 'lily_pad', slot: 'shore_water', variant: Math.floor(h * 53) % 4 });
        } else if (isLavaSurfaceKey(fk) && h < 0.2) {
          out.push({ gx, gy, kind: 'lava_vent', slot: 'shore_lava', variant: Math.floor(h * 41) % 4 });
        }
      }
    }
  }

  return out;
}

// ===========================================================================
// Reactive Prop State Machine (Blast Reactions & Step Rustling — Zero Blocking)
// ===========================================================================

export function createPropRuntimeStates(props: readonly MapProp[]): Map<string, PropRuntimeState> {
  const map = new Map<string, PropRuntimeState>();
  for (const p of props) {
    map.set(`${p.gx},${p.gy}`, {
      gx: p.gx,
      gy: p.gy,
      kind: p.kind,
      damageState: 'intact',
      rustleTimerMs: 0,
      rustleDir: (p.gx + p.gy) % 2 === 0 ? 1 : -1,
      flashTimerMs: 0,
      extinguishTimerMs: 0,
    });
  }
  return map;
}

export function rustlePropsNearEntity(
  states: Map<string, PropRuntimeState>,
  gx: number,
  gy: number,
  dir: Direction
): void {
  const state = states.get(`${gx},${gy}`);
  if (!state || state.damageState === 'destroyed') return;
  const def = MAP_PROPS_CATALOG[state.kind];
  if (!def?.rustles) return;
  const retriggerThreshold = def.stealth ? 210 : 180;
  if (state.rustleTimerMs > retriggerThreshold) return;
  state.rustleTimerMs = def.stealth ? 380 : 340;
  state.rustleDir = dir === 'left' ? -1 : 1;
}

export function tickPropRuntimeStates(states: Map<string, PropRuntimeState>, dtMs: number): void {
  if (dtMs <= 0 || states.size === 0) return;
  for (const st of states.values()) {
    if (st.rustleTimerMs > 0) st.rustleTimerMs = Math.max(0, st.rustleTimerMs - dtMs);
    if (st.flashTimerMs > 0) st.flashTimerMs = Math.max(0, st.flashTimerMs - dtMs);
    if (st.extinguishTimerMs > 0) st.extinguishTimerMs = Math.max(0, st.extinguishTimerMs - dtMs);
  }
}

export function pushCombatDecal(ring: CombatDecal[], decal: CombatDecal, maxCount = MAX_COMBAT_DECALS): void {
  ring.push(decal);
  if (ring.length > maxCount) {
    ring.splice(0, ring.length - maxCount);
  }
}

export function reactPropsToBlast(
  states: Map<string, PropRuntimeState>,
  blastCells: ReadonlyArray<{ gx: number; gy: number }>,
  tileSize = 48,
  biome?: WallThemeId
): { decals: CombatDecal[]; bursts: PropBurstEvent[] } {
  const decals: CombatDecal[] = [];
  const bursts: PropBurstEvent[] = [];

  for (const cell of blastCells) {
    const key = `${cell.gx},${cell.gy}`;
    const st = states.get(key);
    const seed = cellHash(cell.gx, cell.gy, Math.floor(Math.random() * 997));

    if (!st) {
      // Bare floors stay clean — no dark holes or scorch craters left by explosions
      continue;
    }

    const def = MAP_PROPS_CATALOG[st.kind];
    if (!def || def.blastReaction === 'none') continue;

    const colors = def.stealth && biome ? getBiomeFoliageBurstColors(biome) : getBurstColorsForProp(st.kind);
    const wasIntact = st.damageState === 'intact';
    st.flashTimerMs = 190;
    st.rustleTimerMs = 420;
    st.rustleDir = seed > 0.5 ? 1 : -1;

    if (def.stealth) {
      // Stealth vegetation clears completely on first explosion to expose concealed units & open sightlines
      st.damageState = 'destroyed';
    } else if (def.blastReaction === 'extinguish') {
      st.damageState = 'scorched';
      st.extinguishTimerMs = 6500;
    } else if (def.blastReaction === 'burn' || def.blastReaction === 'splinter' || def.blastReaction === 'shatter') {
      st.damageState = wasIntact ? 'scorched' : 'destroyed';
      // Fragile organic & wooden props shatter/burn cleanly on first direct hit
      if (st.kind === 'flowers' || st.kind === 'crate_small' || st.kind === 'barrel_deco' || st.kind === 'ice_shard' || st.kind === 'snow_drift' || st.kind === 'corner_cobweb') {
        st.damageState = 'destroyed';
      }
    } else if (def.blastReaction === 'scorch') {
      st.damageState = 'scorched';
    }

    if (wasIntact) {
      bursts.push({
        gx: cell.gx,
        gy: cell.gy,
        x: (cell.gx + 0.5) * tileSize,
        y: (cell.gy + 0.5) * tileSize,
        kind: st.kind,
        reaction: def.blastReaction,
        color: colors.color,
        secondaryColor: colors.secondary,
      });
    }

    const decalKind = def.stealth && biome ? getBiomeStealthDecalKind(biome) : def.decalOnBlast;
    if (decalKind && decalKind !== 'scorch' && decalKind !== 'slag_crack') {
      decals.push({
        x: (cell.gx + 0.5) * tileSize,
        y: (cell.gy + 0.5) * tileSize,
        gx: cell.gx,
        gy: cell.gy,
        kind: decalKind,
        angle: seed * Math.PI * 2,
        scale: 0.9 + seed * 0.35,
        alpha: 0.52,
        seed,
      });
    }
  }

  return { decals, bursts };
}
