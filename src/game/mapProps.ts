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
  | 'moss_arch'
  // Sheet E (Biome Enrichment — 10 new coral/ice/sandstone/moss props)
  | 'coral_reef'
  | 'anemone_cluster'
  | 'sunken_amphora'
  | 'frozen_pine'
  | 'frost_pillar'
  | 'frozen_barrel'
  | 'desert_urn'
  | 'sand_obelisk'
  | 'desert_agave'
  | 'moss_totem'
  // Sheet F (Biome Enrichment — 10 new moss/volcanic/obsidian/stone props)
  | 'clover_patch'
  | 'hollow_log'
  | 'magma_crystal'
  | 'basalt_spire'
  | 'ash_cauldron'
  | 'void_crystal'
  | 'obsidian_obelisk'
  | 'arcane_brazier'
  | 'stone_statue'
  | 'weapon_rack';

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
  /** Blocks entity/bomb movement and stops explosion arms like a destructible block until destroyed. */
  solid?: boolean;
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
  // Sheet E (10 new coral/ice/sandstone/moss props)
  'coral_reef',
  'anemone_cluster',
  'sunken_amphora',
  'frozen_pine',
  'frost_pillar',
  'frozen_barrel',
  'desert_urn',
  'sand_obelisk',
  'desert_agave',
  'moss_totem',
  // Sheet F (10 new moss/volcanic/obsidian/stone props)
  'clover_patch',
  'hollow_log',
  'magma_crystal',
  'basalt_spire',
  'ash_cauldron',
  'void_crystal',
  'obsidian_obelisk',
  'arcane_brazier',
  'stone_statue',
  'weapon_rack',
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
    biomes: ['moss', 'stone'],
    blastReaction: 'burn',
    decalOnBlast: 'ash',
    rustles: true,
  },
  mushroom: {
    kind: 'mushroom',
    label: 'Hongo',
    category: 'nature',
    layer: 'ground',
    biomes: ['moss', 'stone', 'obsidian'],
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
    biomes: ['sandstone'],
    blastReaction: 'splinter',
    decalOnBlast: 'splinters',
    rustles: true,
  },
  pillar_broken: {
    kind: 'pillar_broken',
    label: 'Pilar Roto',
    category: 'ruins',
    layer: 'low',
    biomes: ['stone', 'sandstone', 'obsidian', 'moss'],
    blastReaction: 'shatter',
    decalOnBlast: 'scorch',
    solid: true,
  },
  cracked_slab: {
    kind: 'cracked_slab',
    label: 'Losa Rota',
    category: 'ruins',
    layer: 'ground',
    biomes: ['stone', 'ice', 'obsidian', 'sandstone', 'moss', 'volcanic'],
    blastReaction: 'scorch',
    decalOnBlast: 'scorch',
  },
  banner: {
    kind: 'banner',
    label: 'Estandarte',
    category: 'ruins',
    layer: 'low',
    biomes: ['stone', 'obsidian', 'volcanic', 'sandstone'],
    blastReaction: 'burn',
    decalOnBlast: 'ash',
    rustles: true,
  },
  bone_pile: {
    kind: 'bone_pile',
    label: 'Huesos',
    category: 'ruins',
    layer: 'ground',
    biomes: ['sandstone', 'volcanic', 'obsidian', 'stone', 'ice'],
    blastReaction: 'shatter',
    decalOnBlast: 'scorch',
  },
  coral_shell: {
    kind: 'coral_shell',
    label: 'Concha',
    category: 'shores',
    layer: 'ground',
    biomes: ['coral'],
    blastReaction: 'shatter',
    decalOnBlast: 'shards',
  },
  lantern: {
    kind: 'lantern',
    label: 'Farol',
    category: 'light',
    layer: 'low',
    biomes: ['stone', 'moss', 'ice', 'sandstone', 'obsidian'],
    glowColor: '#fbbf24',
    glowRadiusPx: 74,
    blastReaction: 'extinguish',
    decalOnBlast: 'scorch',
    rustles: true,
    solid: true,
  },
  brazier: {
    kind: 'brazier',
    label: 'Brasero',
    category: 'light',
    layer: 'low',
    biomes: ['volcanic', 'obsidian', 'stone', 'sandstone'],
    glowColor: '#fb923c',
    glowRadiusPx: 86,
    blastReaction: 'shatter',
    decalOnBlast: 'slag_crack',
    solid: true,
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
    biomes: ['stone', 'sandstone', 'volcanic'],
    blastReaction: 'splinter',
    decalOnBlast: 'splinters',
    rustles: true,
  },
  barrel_deco: {
    kind: 'barrel_deco',
    label: 'Barril',
    category: 'arena',
    layer: 'low',
    biomes: ['stone', 'moss', 'coral', 'sandstone', 'ice'],
    blastReaction: 'splinter',
    decalOnBlast: 'splinters',
    solid: true,
  },
  crate_small: {
    kind: 'crate_small',
    label: 'Cajita',
    category: 'arena',
    layer: 'low',
    biomes: ['stone', 'sandstone', 'ice', 'moss', 'coral', 'volcanic'],
    blastReaction: 'splinter',
    decalOnBlast: 'splinters',
    solid: true,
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
  // === Sheet C: Floor, Nature & Shoreline Props ===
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
    biomes: ['ice'],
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
    biomes: ['sandstone', 'coral'],
    blastReaction: 'shatter',
    decalOnBlast: 'scorch',
  },
  rune_circle: {
    kind: 'rune_circle',
    label: 'Runa Suelo',
    category: 'ruins',
    layer: 'ground',
    biomes: ['obsidian', 'stone', 'ice', 'sandstone'],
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
    biomes: ['moss', 'stone'],
    blastReaction: 'scorch',
    decalOnBlast: 'scorch',
  },
  cobble_rubble: {
    kind: 'cobble_rubble',
    label: 'Escombro',
    category: 'ruins',
    layer: 'ground',
    biomes: ['stone', 'sandstone', 'volcanic', 'obsidian', 'moss'],
    blastReaction: 'scorch',
    decalOnBlast: 'scorch',
  },
  charred_stump: {
    kind: 'charred_stump',
    label: 'Tocón Quemado',
    category: 'nature',
    layer: 'low',
    biomes: ['volcanic', 'obsidian'],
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
    biomes: ['stone', 'obsidian', 'ice', 'moss', 'coral', 'sandstone'],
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
    biomes: ['ice'],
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
    biomes: ['stone', 'obsidian', 'moss', 'sandstone', 'volcanic', 'ice'],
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
    biomes: ['moss', 'stone'],
    blastReaction: 'scorch',
    decalOnBlast: 'scorch',
    wallMountable: true,
  },
  // === Sheet E: Biome Enrichment (Coral, Ice, Sandstone, Moss) ===
  coral_reef: {
    kind: 'coral_reef',
    label: 'Arrecife Coral',
    category: 'shores',
    layer: 'low',
    biomes: ['coral'],
    blastReaction: 'shatter',
    decalOnBlast: 'shards',
  },
  anemone_cluster: {
    kind: 'anemone_cluster',
    label: 'Anémonas',
    category: 'nature',
    layer: 'ground',
    biomes: ['coral'],
    glowColor: '#2dd4bf',
    glowRadiusPx: 54,
    blastReaction: 'burn',
    decalOnBlast: 'ash',
    rustles: true,
  },
  sunken_amphora: {
    kind: 'sunken_amphora',
    label: 'Ánfora Hundida',
    category: 'arena',
    layer: 'low',
    biomes: ['coral'],
    blastReaction: 'shatter',
    decalOnBlast: 'shards',
    solid: true,
  },
  frozen_pine: {
    kind: 'frozen_pine',
    label: 'Pino Nevado',
    category: 'nature',
    layer: 'low',
    biomes: ['ice'],
    blastReaction: 'splinter',
    decalOnBlast: 'splinters',
    rustles: true,
    solid: true,
  },
  frost_pillar: {
    kind: 'frost_pillar',
    label: 'Pilar Glacial',
    category: 'ruins',
    layer: 'low',
    biomes: ['ice'],
    glowColor: '#7dd3fc',
    glowRadiusPx: 62,
    blastReaction: 'shatter',
    decalOnBlast: 'frost_puddle',
    solid: true,
  },
  frozen_barrel: {
    kind: 'frozen_barrel',
    label: 'Barril Helado',
    category: 'arena',
    layer: 'low',
    biomes: ['ice'],
    blastReaction: 'splinter',
    decalOnBlast: 'splinters',
    solid: true,
  },
  desert_urn: {
    kind: 'desert_urn',
    label: 'Urna Arena',
    category: 'arena',
    layer: 'low',
    biomes: ['sandstone'],
    blastReaction: 'shatter',
    decalOnBlast: 'shards',
    solid: true,
  },
  sand_obelisk: {
    kind: 'sand_obelisk',
    label: 'Obelisco Solar',
    category: 'ruins',
    layer: 'low',
    biomes: ['sandstone'],
    blastReaction: 'shatter',
    decalOnBlast: 'scorch',
    solid: true,
  },
  desert_agave: {
    kind: 'desert_agave',
    label: 'Agave Desierto',
    category: 'nature',
    layer: 'low',
    biomes: ['sandstone'],
    blastReaction: 'burn',
    decalOnBlast: 'ash',
    rustles: true,
  },
  moss_totem: {
    kind: 'moss_totem',
    label: 'Tótem Musgo',
    category: 'ruins',
    layer: 'low',
    biomes: ['moss'],
    glowColor: '#4ade80',
    glowRadiusPx: 58,
    blastReaction: 'shatter',
    decalOnBlast: 'scorch',
    solid: true,
  },
  // === Sheet F: Biome Enrichment (Moss, Volcanic, Obsidian, Stone) ===
  clover_patch: {
    kind: 'clover_patch',
    label: 'Tréboles',
    category: 'nature',
    layer: 'ground',
    biomes: ['moss', 'stone'],
    blastReaction: 'burn',
    decalOnBlast: 'ash',
    rustles: true,
  },
  hollow_log: {
    kind: 'hollow_log',
    label: 'Tronco Hueco',
    category: 'nature',
    layer: 'ground',
    biomes: ['moss', 'stone'],
    blastReaction: 'splinter',
    decalOnBlast: 'splinters',
  },
  magma_crystal: {
    kind: 'magma_crystal',
    label: 'Cristal Magma',
    category: 'light',
    layer: 'low',
    biomes: ['volcanic'],
    glowColor: '#fb923c',
    glowRadiusPx: 74,
    blastReaction: 'shatter',
    decalOnBlast: 'slag_crack',
  },
  basalt_spire: {
    kind: 'basalt_spire',
    label: 'Roca Basalto',
    category: 'ruins',
    layer: 'low',
    biomes: ['volcanic'],
    glowColor: '#f97316',
    glowRadiusPx: 52,
    blastReaction: 'shatter',
    decalOnBlast: 'slag_crack',
    solid: true,
  },
  ash_cauldron: {
    kind: 'ash_cauldron',
    label: 'Caldero Magma',
    category: 'light',
    layer: 'low',
    biomes: ['volcanic'],
    glowColor: '#fb923c',
    glowRadiusPx: 78,
    blastReaction: 'shatter',
    decalOnBlast: 'slag_crack',
    solid: true,
  },
  void_crystal: {
    kind: 'void_crystal',
    label: 'Cristal Vacío',
    category: 'light',
    layer: 'low',
    biomes: ['obsidian'],
    glowColor: '#c084fc',
    glowRadiusPx: 78,
    blastReaction: 'shatter',
    decalOnBlast: 'shards',
  },
  obsidian_obelisk: {
    kind: 'obsidian_obelisk',
    label: 'Obelisco Oscuro',
    category: 'ruins',
    layer: 'low',
    biomes: ['obsidian'],
    glowColor: '#a855f7',
    glowRadiusPx: 66,
    blastReaction: 'shatter',
    decalOnBlast: 'shards',
    solid: true,
  },
  arcane_brazier: {
    kind: 'arcane_brazier',
    label: 'Brasero Arcano',
    category: 'light',
    layer: 'low',
    biomes: ['obsidian'],
    glowColor: '#c084fc',
    glowRadiusPx: 82,
    blastReaction: 'shatter',
    decalOnBlast: 'slag_crack',
    solid: true,
  },
  stone_statue: {
    kind: 'stone_statue',
    label: 'Gárgola Piedra',
    category: 'ruins',
    layer: 'low',
    biomes: ['stone'],
    blastReaction: 'shatter',
    decalOnBlast: 'scorch',
    solid: true,
  },
  weapon_rack: {
    kind: 'weapon_rack',
    label: 'Armero',
    category: 'arena',
    layer: 'low',
    biomes: ['stone'],
    blastReaction: 'splinter',
    decalOnBlast: 'splinters',
    solid: true,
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

export const SOLID_PROP_KINDS: readonly MapPropKind[] = [
  'crate_small',
  'barrel_deco',
  'lantern',
  'brazier',
  'pillar_broken',
  'sunken_amphora',
  'frozen_pine',
  'frost_pillar',
  'frozen_barrel',
  'desert_urn',
  'sand_obelisk',
  'moss_totem',
  'basalt_spire',
  'ash_cauldron',
  'obsidian_obelisk',
  'arcane_brazier',
  'stone_statue',
  'weapon_rack',
] as const;

export function isSolidPropKind(kind: MapPropKind | undefined | null): boolean {
  if (!kind) return false;
  return Boolean(MAP_PROPS_CATALOG[kind]?.solid);
}

export function getSolidPropBlockedKeys(
  states: ReadonlyMap<string, PropRuntimeState> | undefined | null
): Set<string> {
  const blocked = new Set<string>();
  if (!states || states.size === 0) return blocked;
  for (const [key, st] of states) {
    if (st.damageState !== 'destroyed' && isSolidPropKind(st.kind)) {
      blocked.add(key);
    }
  }
  return blocked;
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
      if (kind === 'anemone_cluster') return { color: '#2dd4bf', secondary: '#fb7185' };
      return { color: '#fb923c', secondary: '#57534e' };
    case 'splinter':
      if (kind === 'frozen_pine' || kind === 'frozen_barrel') {
        return { color: '#bae6fd', secondary: '#78350f' };
      }
      return { color: '#b45309', secondary: '#78350f' };
    case 'shatter':
      if (kind === 'ice_shard' || kind === 'wall_icicle' || kind === 'crystal' || kind === 'frost_pillar') {
        return { color: '#7dd3fc', secondary: '#e0f2fe' };
      }
      if (kind === 'void_crystal' || kind === 'obsidian_obelisk' || kind === 'arcane_brazier') {
        return { color: '#c084fc', secondary: '#4c1d95' };
      }
      if (kind === 'magma_crystal' || kind === 'basalt_spire' || kind === 'ash_cauldron') {
        return { color: '#fb923c', secondary: '#44403c' };
      }
      if (kind === 'coral_reef' || kind === 'coral_shell' || kind === 'sunken_amphora') {
        return { color: '#fb7185', secondary: '#f59e0b' };
      }
      if (kind === 'desert_urn' || kind === 'sand_obelisk') {
        return { color: '#facc15', secondary: '#b45309' };
      }
      if (kind === 'moss_totem') {
        return { color: '#4ade80', secondary: '#57534e' };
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

export interface BiomeDecorationProfile {
  /** Multiplier applied to base PROP_DENSITY_OPTIONS ratio to preserve distinct biome breathing room. */
  densityScale: number;
  /** Minimum Manhattan spacing between architectural wall ornaments/lights. */
  wallLightSpacing: number;
  wallOrnamentSpacing: number;
  /** Minimum Manhattan spacing between standing floor lights. */
  floorLightSpacing: number;
  /** Allows lily_pad placement on water shores. */
  allowLilyPad: boolean;
  /** Allows lava_vent placement near lava shores. */
  allowLavaVent: boolean;
  /** Maximum fraction of land cells occupied by non-stealth props to preserve open sightlines. */
  maxLandFillRatio: number;
  /** Preferred flora/organic ground clusters (grass/dirt/default surfaces). */
  floraGround: readonly MapPropKind[];
  /** Preferred ruin/stone ground details (cobble/terrace/wall-adjacent zones). */
  ruinGround: readonly MapPropKind[];
  /** Preferred shoreline land accents (adjacent to water). */
  shoreWaterLand: readonly MapPropKind[];
  /** Preferred volcanic/magma edge accents (adjacent to lava). */
  shoreLavaLand: readonly MapPropKind[];
  /** Standing ruin/nature props that should anchor next to walls or corners. */
  wallAnchoredProps: readonly MapPropKind[];
  /** Supply/arena clusters (paired barrel + crate) anchored to corners/walls. */
  supplyProps: readonly MapPropKind[];
  /** Standing floor lights spaced across alcoves/walls. */
  floorLights: readonly MapPropKind[];
  /** Wall-mounted ornaments for south-exposed walls. */
  wallOrnaments: readonly MapPropKind[];
  /** Wall-mounted lights for rhythmic illumination. */
  wallLights: readonly MapPropKind[];
  /** Wall inner-corner accents. */
  cornerProps: readonly MapPropKind[];
}

export const BIOME_DECORATION_PROFILES: Record<WallThemeId, BiomeDecorationProfile> = {
  moss: {
    densityScale: 1.18,
    wallLightSpacing: 5,
    wallOrnamentSpacing: 2,
    floorLightSpacing: 6,
    allowLilyPad: true,
    allowLavaVent: false,
    maxLandFillRatio: 0.24,
    floraGround: ['flowers', 'clover_patch', 'mushroom', 'hollow_log', 'log'],
    ruinGround: ['moss_rocks', 'cracked_slab', 'cobble_rubble'],
    shoreWaterLand: ['moss_rocks', 'clover_patch', 'flowers'],
    shoreLavaLand: [],
    wallAnchoredProps: ['moss_totem', 'pillar_broken', 'stump'],
    supplyProps: ['barrel_deco', 'crate_small'],
    floorLights: ['lantern', 'moss_totem'],
    wallOrnaments: ['wall_vine', 'moss_arch'],
    wallLights: ['wall_torch'],
    cornerProps: ['wall_vine', 'corner_cobweb'],
  },
  stone: {
    densityScale: 1.0,
    wallLightSpacing: 5,
    wallOrnamentSpacing: 3,
    floorLightSpacing: 6,
    allowLilyPad: true,
    allowLavaVent: false,
    maxLandFillRatio: 0.2,
    floraGround: ['flowers', 'clover_patch', 'mushroom', 'hollow_log', 'log'],
    ruinGround: ['cracked_slab', 'cobble_rubble', 'rune_circle', 'moss_rocks'],
    shoreWaterLand: ['moss_rocks'],
    shoreLavaLand: [],
    wallAnchoredProps: ['stone_statue', 'weapon_rack', 'pillar_broken', 'banner', 'stump'],
    supplyProps: ['barrel_deco', 'crate_small', 'weapon_rack'],
    floorLights: ['lantern', 'brazier'],
    wallOrnaments: ['wall_shield', 'wall_banner_royal', 'wall_chain', 'wall_vine', 'moss_arch'],
    wallLights: ['wall_torch', 'wall_rune_crack'],
    cornerProps: ['corner_cobweb', 'wall_vine'],
  },
  coral: {
    densityScale: 1.1,
    wallLightSpacing: 5,
    wallOrnamentSpacing: 2,
    floorLightSpacing: 6,
    allowLilyPad: true,
    allowLavaVent: false,
    maxLandFillRatio: 0.22,
    floraGround: ['anemone_cluster', 'coral_shell', 'coral_reef'],
    ruinGround: ['coral_reef', 'coral_shell', 'sand_skull'],
    shoreWaterLand: ['coral_shell', 'anemone_cluster', 'coral_reef'],
    shoreLavaLand: [],
    wallAnchoredProps: ['coral_reef', 'sunken_amphora'],
    supplyProps: ['sunken_amphora', 'barrel_deco', 'crate_small'],
    floorLights: ['anemone_cluster', 'crystal'],
    wallOrnaments: ['wall_vine'],
    wallLights: ['wall_torch'],
    cornerProps: ['wall_vine'],
  },
  ice: {
    densityScale: 0.88,
    wallLightSpacing: 5,
    wallOrnamentSpacing: 3,
    floorLightSpacing: 6,
    allowLilyPad: false,
    allowLavaVent: false,
    maxLandFillRatio: 0.18,
    floraGround: ['snow_drift', 'frozen_pine'],
    ruinGround: ['cracked_slab', 'rune_circle', 'bone_pile', 'ice_shard'],
    shoreWaterLand: ['ice_shard', 'snow_drift'],
    shoreLavaLand: [],
    wallAnchoredProps: ['frost_pillar', 'frozen_pine', 'ice_shard'],
    supplyProps: ['frozen_barrel', 'barrel_deco', 'crate_small'],
    floorLights: ['crystal', 'frost_pillar', 'lantern'],
    wallOrnaments: ['wall_icicle', 'wall_chain'],
    wallLights: ['wall_torch', 'wall_rune_crack'],
    cornerProps: ['wall_icicle', 'corner_cobweb'],
  },
  sandstone: {
    densityScale: 0.84,
    wallLightSpacing: 6,
    wallOrnamentSpacing: 3,
    floorLightSpacing: 6,
    allowLilyPad: false,
    allowLavaVent: false,
    maxLandFillRatio: 0.17,
    floraGround: ['desert_agave', 'cactus', 'sand_skull', 'bone_pile'],
    ruinGround: ['cracked_slab', 'cobble_rubble', 'rune_circle', 'sand_skull'],
    shoreWaterLand: [],
    shoreLavaLand: [],
    wallAnchoredProps: ['sand_obelisk', 'pillar_broken', 'cactus', 'banner'],
    supplyProps: ['desert_urn', 'barrel_deco', 'crate_small'],
    floorLights: ['brazier', 'lantern'],
    wallOrnaments: ['wall_shield', 'wall_banner_royal'],
    wallLights: ['wall_torch'],
    cornerProps: ['corner_cobweb'],
  },
  obsidian: {
    densityScale: 0.92,
    wallLightSpacing: 5,
    wallOrnamentSpacing: 3,
    floorLightSpacing: 6,
    allowLilyPad: false,
    allowLavaVent: true,
    maxLandFillRatio: 0.19,
    floraGround: ['mushroom', 'void_crystal'],
    ruinGround: ['rune_circle', 'cracked_slab', 'cobble_rubble', 'bone_pile'],
    shoreWaterLand: [],
    shoreLavaLand: ['lava_vent', 'charred_stump'],
    wallAnchoredProps: ['obsidian_obelisk', 'pillar_broken', 'banner', 'charred_stump'],
    supplyProps: [],
    floorLights: ['void_crystal', 'arcane_brazier', 'crystal', 'brazier', 'lantern'],
    wallOrnaments: ['wall_chain', 'wall_banner_royal', 'wall_shield'],
    wallLights: ['wall_rune_crack', 'wall_torch', 'wall_lava_grate'],
    cornerProps: ['corner_cobweb'],
  },
  volcanic: {
    densityScale: 0.9,
    wallLightSpacing: 5,
    wallOrnamentSpacing: 3,
    floorLightSpacing: 6,
    allowLilyPad: false,
    allowLavaVent: true,
    maxLandFillRatio: 0.19,
    floraGround: ['magma_crystal', 'bone_pile'],
    ruinGround: ['cobble_rubble', 'cracked_slab', 'bone_pile', 'lava_vent'],
    shoreWaterLand: [],
    shoreLavaLand: ['lava_vent', 'charred_stump', 'magma_crystal'],
    wallAnchoredProps: ['basalt_spire', 'charred_stump', 'banner'],
    supplyProps: ['crate_small'],
    floorLights: ['ash_cauldron', 'brazier', 'magma_crystal'],
    wallOrnaments: ['wall_chain', 'wall_banner_royal'],
    wallLights: ['wall_lava_grate'],
    cornerProps: ['corner_cobweb'],
  },
};

export type FloorSurfaceClass =
  | 'water'
  | 'lava'
  | 'bridge'
  | 'stairs'
  | 'grass'
  | 'dirt'
  | 'wood'
  | 'cobble'
  | 'terrace'
  | 'default';

export function classifyFloorSurface(
  floorKey: string | null | undefined,
  overlayKey?: string | null
): FloorSurfaceClass {
  if (isBridgeFloorKey(floorKey) || isBridgeFloorKey(overlayKey)) return 'bridge';
  if (isAnyStairsFloorKey(floorKey) || isAnyStairsFloorKey(overlayKey)) return 'stairs';
  if (isHazardousFloorKey(floorKey, overlayKey)) {
    if (isWaterSurfaceKey(floorKey)) return 'water';
    if (isLavaSurfaceKey(floorKey)) return 'lava';
  }
  if (!floorKey) return 'default';
  if (
    floorKey.includes('pathGrass') ||
    floorKey.startsWith('grass_') ||
    floorKey.startsWith('pathFill_0') ||
    (floorKey.startsWith('pathFill_1') &&
      !floorKey.startsWith('pathFill_10') &&
      !floorKey.startsWith('pathFill_11') &&
      !floorKey.startsWith('pathFill_12') &&
      !floorKey.startsWith('pathFill_13')) ||
    floorKey.startsWith('pathFill_2') ||
    floorKey.startsWith('pathFill_3')
  ) {
    return 'grass';
  }
  if (
    floorKey.includes('pathDirt') ||
    floorKey.includes('pathBlend') ||
    floorKey.startsWith('pathFill_4') ||
    floorKey.startsWith('pathFill_5')
  ) {
    return 'dirt';
  }
  if (floorKey.includes('pathWood')) return 'wood';
  if (floorKey.startsWith('pathFill_11')) return 'terrace';
  if (
    floorKey.includes('pathStone') ||
    floorKey.includes('pathCobble') ||
    floorKey.includes('pathPaving') ||
    floorKey.includes('cobble') ||
    floorKey.startsWith('pathFill_6') ||
    floorKey.startsWith('pathFill_7') ||
    floorKey.startsWith('pathFill_8')
  ) {
    return 'cobble';
  }
  return 'default';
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
  floorTheme?: WallThemeId | null;
  floorThemes?: readonly (readonly (WallThemeId | null)[])[];
}

export interface AutoDecorateOptions {
  density?: PropDensityLevel;
  layerScope?: AutoDecorateLayerScope;
  existingProps?: readonly MapProp[];
  /** Optional list of doorway/corridor/mechanism cells that decorations must keep clear. */
  blockedCells?: readonly GridPoint[];
  /** Only place team flags (`flag_blue`/`flag_red`) when explicitly enabled (e.g. PvP modes). */
  includeTeamFlags?: boolean;
}

function getDensityRatio(density: PropDensityLevel | undefined): number {
  return PROP_DENSITY_OPTIONS.find((o) => o.id === density)?.ratio ?? 0.14;
}

const CARDINAL_DIRS: readonly [number, number][] = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

function resolveCellWallTheme(map: AutoDecorateInput, gx: number, gy: number): WallThemeId {
  return map.wallThemes?.[gy]?.[gx] ?? map.wallTheme ?? 'stone';
}

function inferLocalZoneThemeFromWallsOrHazards(
  map: Pick<AutoDecorateInput, 'wallThemes' | 'floorTiles' | 'platformOverlays'>,
  gx: number,
  gy: number
): WallThemeId | null {
  if (!map.wallThemes) return null;
  const counts = new Map<WallThemeId, number>();
  for (let dy = -2; dy <= 2; dy++) {
    for (let dx = -2; dx <= 2; dx++) {
      const dist = Math.abs(dx) + Math.abs(dy);
      if (dist === 0 || dist > 3) continue;
      const wt = map.wallThemes[gy + dy]?.[gx + dx];
      if (wt) {
        const w = dist === 1 ? 3 : dist === 2 ? 2 : 1;
        counts.set(wt, (counts.get(wt) ?? 0) + w);
      }
    }
  }
  if (counts.size === 0) return null;
  let best: WallThemeId | null = null;
  let bestScore = -1;
  for (const [theme, score] of counts) {
    if (score > bestScore) {
      bestScore = score;
      best = theme;
    }
  }
  return best;
}

function resolveCellFloorTheme(map: AutoDecorateInput, gx: number, gy: number): WallThemeId {
  const explicitCell = map.floorThemes?.[gy]?.[gx];
  if (explicitCell) return explicitCell;
  if (map.floorTheme) return map.floorTheme;
  const inferredZone = inferLocalZoneThemeFromWallsOrHazards(map, gx, gy);
  if (inferredZone) return inferredZone;
  return resolveCellWallTheme(map, gx, gy);
}

function isCellImpassableForThreshold(
  tiles: readonly (readonly TileType[])[],
  voidMask: readonly (readonly boolean[])[] | undefined,
  gx: number,
  gy: number
): boolean {
  if (gy < 0 || gx < 0 || gy >= tiles.length || gx >= (tiles[0]?.length ?? 0)) return true;
  if (voidMask?.[gy]?.[gx]) return true;
  return tiles[gy]?.[gx] === 1;
}

function isThresholdAdjacent(
  floorTiles: readonly (readonly (string | null)[])[],
  platformOverlays: readonly (readonly (string | null)[])[] | undefined,
  edgeStairs: readonly (readonly (number | null)[])[] | undefined,
  gx: number,
  gy: number
): boolean {
  for (const [dx, dy] of CARDINAL_DIRS) {
    const nx = gx + dx;
    const ny = gy + dy;
    const fk = floorTiles[ny]?.[nx] ?? null;
    const ok = platformOverlays?.[ny]?.[nx] ?? null;
    if (isBridgeFloorKey(fk) || isBridgeFloorKey(ok) || isAnyStairsFloorKey(fk) || isAnyStairsFloorKey(ok)) {
      return true;
    }
    if (edgeStairs?.[ny]?.[nx]) return true;
  }
  return false;
}

function isNarrowBottleneck(
  tiles: readonly (readonly TileType[])[],
  voidMask: readonly (readonly boolean[])[] | undefined,
  gx: number,
  gy: number
): boolean {
  const n = isCellImpassableForThreshold(tiles, voidMask, gx, gy - 1);
  const s = isCellImpassableForThreshold(tiles, voidMask, gx, gy + 1);
  const w = isCellImpassableForThreshold(tiles, voidMask, gx - 1, gy);
  const e = isCellImpassableForThreshold(tiles, voidMask, gx + 1, gy);
  return (n && s && !w && !e) || (w && e && !n && !s);
}

function countOpenNeighbors(
  tiles: readonly (readonly TileType[])[],
  voidMask: readonly (readonly boolean[])[],
  floorTiles: readonly (readonly (string | null)[])[],
  platformOverlays: readonly (readonly (string | null)[])[] | undefined,
  gx: number,
  gy: number
): number {
  let open = 0;
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      if (dx === 0 && dy === 0) continue;
      const nx = gx + dx;
      const ny = gy + dy;
      if (voidMask[ny]?.[nx]) continue;
      if (tiles[ny]?.[nx] !== 0) continue;
      if (isHazardousFloorKey(floorTiles[ny]?.[nx] ?? null, platformOverlays?.[ny]?.[nx] ?? null)) continue;
      open += 1;
    }
  }
  return open;
}

function isWallAdjacent(tiles: readonly (readonly TileType[])[], gx: number, gy: number): boolean {
  for (const [dx, dy] of CARDINAL_DIRS) {
    if (tiles[gy + dy]?.[gx + dx] === 1) return true;
  }
  return false;
}

function isInnerFloorCorner(
  tiles: readonly (readonly TileType[])[],
  voidMask: readonly (readonly boolean[])[],
  gx: number,
  gy: number
): boolean {
  const n = isCellImpassableForThreshold(tiles, voidMask, gx, gy - 1);
  const s = isCellImpassableForThreshold(tiles, voidMask, gx, gy + 1);
  const w = isCellImpassableForThreshold(tiles, voidMask, gx - 1, gy);
  const e = isCellImpassableForThreshold(tiles, voidMask, gx + 1, gy);
  return (n && w) || (n && e) || (s && w) || (s && e);
}

function isWaterAdjacent(
  floorTiles: readonly (readonly (string | null)[])[],
  platformOverlays: readonly (readonly (string | null)[])[] | undefined,
  gx: number,
  gy: number
): boolean {
  for (const [dx, dy] of CARDINAL_DIRS) {
    const fk = floorTiles[gy + dy]?.[gx + dx] ?? null;
    const ok = platformOverlays?.[gy + dy]?.[gx + dx] ?? null;
    if (isWaterSurfaceKey(fk) && !isBridgeFloorKey(ok) && !isAnyStairsFloorKey(ok)) return true;
  }
  return false;
}

function isLavaAdjacent(
  floorTiles: readonly (readonly (string | null)[])[],
  platformOverlays: readonly (readonly (string | null)[])[] | undefined,
  gx: number,
  gy: number
): boolean {
  for (const [dx, dy] of CARDINAL_DIRS) {
    const fk = floorTiles[gy + dy]?.[gx + dx] ?? null;
    const ok = platformOverlays?.[gy + dy]?.[gx + dx] ?? null;
    if (isLavaSurfaceKey(fk) && !isBridgeFloorKey(ok) && !isAnyStairsFloorKey(ok)) return true;
  }
  return false;
}

function isAllowedInBiome(kind: MapPropKind, biome: WallThemeId): boolean {
  return MAP_PROPS_CATALOG[kind].biomes.includes(biome);
}

function pickFrom<T>(arr: readonly T[], rng: () => number): T {
  return arr[Math.floor(rng() * arr.length)];
}

function shuffleInPlace<T>(arr: T[], rng: () => number): void {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
}

/**
 * Generates organic walkable stealth-vegetation clusters on dry empty tiles.
 * Mirrors destructible-block placement rules (avoids spawns, doorways, bottlenecks,
 * bridges, stairs, water/lava, rails, and abyss voids) so every biome gets interactive cover.
 */
export function generateStealthVegetationPatchProps(
  map: AutoDecorateInput,
  seed?: number,
  options?: {
    existingUsed?: Set<string>;
    blockedCells?: readonly GridPoint[];
    targetRatio?: number;
    maxCount?: number;
    denseFill?: boolean;
    allowCorridorsAndAllSurfaces?: boolean;
    preferBushChance?: number;
    spawnClearRadius?: number;
  }
): MapProp[] {
  const { width, height, tiles, floorTiles, platformOverlays, edgeStairs, voidMask, rails, customSpawns } = map;
  const biome: WallThemeId = map.floorTheme ?? map.wallTheme ?? 'stone';
  const rng = mulberry32(seed ?? hashStringSeed(`${map.name ?? 'map'}-${width}x${height}-${biome}-stealth-v2`));
  const railKeys = new Set(rails.map((r) => `${r.gx},${r.gy}`));
  const blocked = new Set((options?.blockedCells ?? []).map((p) => `${p.x},${p.y}`));
  const used = options?.existingUsed ? new Set(options.existingUsed) : new Set<string>();
  const allowCorridors = Boolean(options?.allowCorridorsAndAllSurfaces);
  const spawnClearRadius = options?.spawnClearRadius ?? 2;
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
    spawns.some((sp) => Math.abs(sp.x - gx) + Math.abs(sp.y - gy) <= spawnClearRadius);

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
    if (!allowCorridors) {
      if (isThresholdAdjacent(floorTiles, platformOverlays, edgeStairs, gx, gy)) return false;
      if (isNarrowBottleneck(tiles, voidMask, gx, gy)) return false;
    }
    return true;
  };

  const candidates: Array<{ x: number; y: number; weight: number }> = [];
  for (let gy = 1; gy < height - 1; gy++) {
    for (let gx = 1; gx < width - 1; gx++) {
      if (!isValidStealthCell(gx, gy)) continue;
      const surface = classifyFloorSurface(floorTiles[gy]?.[gx], platformOverlays?.[gy]?.[gx]);
      const nearWater = isWaterAdjacent(floorTiles, platformOverlays, gx, gy);
      const nearWall = isWallAdjacent(tiles, gx, gy);
      let weight = 1;
      if (!allowCorridors) {
        if (surface === 'grass' || surface === 'dirt') weight += 2.2;
        if (nearWater) weight += 1.6;
        if (nearWall) weight += 1.1;
        if (surface === 'cobble' || surface === 'wood') weight *= 0.35;
      }
      candidates.push({ x: gx, y: gy, weight });
    }
  }
  if (candidates.length === 0) return [];

  const targetRatio = options?.targetRatio ?? 0.085;
  const maxAllowed = options?.maxCount ?? MAX_MAP_PROPS;
  const targetCount = Math.min(maxAllowed, Math.max(2, Math.round(candidates.length * targetRatio)));
  const out: MapProp[] = [];
  const preferBushChance = options?.preferBushChance ?? 0;

  if (options?.denseFill) {
    const shuffled = [...candidates];
    shuffleInPlace(shuffled, rng);
    for (let i = 0; i < shuffled.length && out.length < targetCount; i++) {
      const cell = shuffled[i];
      const ck = `${cell.x},${cell.y}`;
      if (used.has(ck)) continue;
      const cellBiome = resolveCellFloorTheme(map, cell.x, cell.y);
      const pool = getStealthVegetationKindsForBiome(cellBiome);
      const nearWater = isWaterAdjacent(floorTiles, platformOverlays, cell.x, cell.y);
      let kind: MapPropKind;
      if (nearWater && pool.includes('reeds') && rng() < 0.35) {
        kind = 'reeds';
      } else if (preferBushChance > 0 && rng() < preferBushChance) {
        kind = 'bush';
      } else {
        kind = pool[Math.floor(rng() * pool.length)];
      }
      used.add(ck);
      out.push({
        gx: cell.x,
        gy: cell.y,
        kind,
        variant: Math.floor(rng() * 4),
      });
    }
    return out;
  }

  const weightedOrder = candidates
    .map((c) => ({ x: c.x, y: c.y, score: Math.pow(Math.max(1e-6, rng()), 1 / Math.max(0.2, c.weight)) }))
    .sort((a, b) => b.score - a.score);

  for (const seedCell of weightedOrder) {
    if (out.length >= targetCount) break;
    const sk = `${seedCell.x},${seedCell.y}`;
    if (used.has(sk)) continue;

    const cellBiome = resolveCellFloorTheme(map, seedCell.x, seedCell.y);
    const pool = getStealthVegetationKindsForBiome(cellBiome);
    const nearWater = isWaterAdjacent(floorTiles, platformOverlays, seedCell.x, seedCell.y);
    const patchSize = 2 + Math.floor(rng() * 3);
    const primaryKind: MapPropKind =
      nearWater && pool.includes('reeds') && rng() < 0.7 ? 'reeds' : pool[Math.floor(rng() * pool.length)];
    const queue: GridPoint[] = [{ x: seedCell.x, y: seedCell.y }];
    let placedInPatch = 0;

    while (queue.length > 0 && placedInPatch < patchSize && out.length < targetCount) {
      const curr = queue.shift()!;
      const ck = `${curr.x},${curr.y}`;
      if (used.has(ck) || !isValidStealthCell(curr.x, curr.y)) continue;
      const currBiome = resolveCellFloorTheme(map, curr.x, curr.y);
      if (currBiome !== cellBiome) continue;
      used.add(ck);
      out.push({
        gx: curr.x,
        gy: curr.y,
        kind: placedInPatch === 0 || rng() < 0.72 ? primaryKind : pool[Math.floor(rng() * pool.length)],
        variant: Math.floor(rng() * 4),
      });
      placedInPatch += 1;

      const dirs: Array<[number, number]> = [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ];
      shuffleInPlace(dirs, rng);
      for (const [dx, dy] of dirs) {
        const nx = curr.x + dx;
        const ny = curr.y + dy;
        if (!used.has(`${nx},${ny}`) && isValidStealthCell(nx, ny) && resolveCellFloorTheme(map, nx, ny) === cellBiome) {
          queue.push({ x: nx, y: ny });
        }
      }
    }
  }

  return out;
}

/**
 * Generates coherent, context-aware, non-blocking biome decorations using:
 * - Per-biome density & aesthetic profiles (`BIOME_DECORATION_PROFILES`)
 * - Per-cell biome resolution (`wallThemes` / `floorThemes`)
 * - Terrain surface classification (grass/dirt/cobble/wood/water/lava)
 * - Asymmetric organic clusters (flora, ruins, supplies, shorelines) + open negative space
 * - Unified protection of spawns, blockedCells, bridges, stairs, thresholds, and 1-tile bottlenecks
 */
export function autoDecorateMap(
  map: AutoDecorateInput,
  seed?: number,
  options: AutoDecorateOptions = {}
): MapProp[] {
  const { width, height, tiles, floorTiles, platformOverlays, edgeStairs, voidMask, rails, customSpawns } = map;
  const wallBaseBiome: WallThemeId = map.wallTheme ?? 'stone';
  const floorBaseBiome: WallThemeId = map.floorTheme ?? wallBaseBiome;
  const wallBaseProfile = BIOME_DECORATION_PROFILES[wallBaseBiome];
  const floorBaseProfile = BIOME_DECORATION_PROFILES[floorBaseBiome];
  const densityRatio = getDensityRatio(options.density);
  const scope: AutoDecorateLayerScope = options.layerScope ?? 'all';
  const includeTeamFlags = Boolean(options.includeTeamFlags);
  const rng = mulberry32(seed ?? hashStringSeed(`${map.name ?? 'map'}-${width}x${height}-${wallBaseBiome}-${floorBaseBiome}-deco-v4`));

  const railKeys = new Set(rails.map((r) => `${r.gx},${r.gy}`));
  const blocked = new Set((options.blockedCells ?? []).map((p) => `${p.x},${p.y}`));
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

  const lightPositions: GridPoint[] = props
    .filter((p) => MAP_PROPS_CATALOG[p.kind].category === 'light')
    .map((p) => ({ x: p.gx, y: p.gy }));
  const wallOrnamentPositions: GridPoint[] = props
    .filter((p) => MAP_PROPS_CATALOG[p.kind].layer === 'wall' && MAP_PROPS_CATALOG[p.kind].category !== 'light')
    .map((p) => ({ x: p.gx, y: p.gy }));

  const solidPropKeys = new Set<string>();
  for (const p of props) {
    if (isSolidPropKind(p.kind)) solidPropKeys.add(`${p.gx},${p.gy}`);
  }

  const isLocalStepOpenForSolidCheck = (nx: number, ny: number): boolean => {
    if (nx <= 0 || ny <= 0 || nx >= width - 1 || ny >= height - 1) return false;
    if (voidMask[ny]?.[nx]) return false;
    if (tiles[ny]?.[nx] !== 0) return false;
    if (solidPropKeys.has(`${nx},${ny}`)) return false;
    if (isHazardousFloorKey(floorTiles[ny]?.[nx] ?? null, platformOverlays?.[ny]?.[nx] ?? null)) return false;
    return true;
  };

  // Ensures placing an impassable solid prop at (gx, gy) never pinches corridors or splits adjacent walkable neighbors
  const wouldSolidPropChokeLocalPath = (gx: number, gy: number): boolean => {
    const cardinalOpen = CARDINAL_DIRS
      .map(([dx, dy]) => ({ x: gx + dx, y: gy + dy }))
      .filter((pt) => isLocalStepOpenForSolidCheck(pt.x, pt.y));
    if (cardinalOpen.length < 2) return true;
    const start = cardinalOpen[0];
    const visited = new Set<string>([`${start.x},${start.y}`]);
    const queue: GridPoint[] = [start];
    while (queue.length > 0) {
      const cur = queue.shift()!;
      for (const [dx, dy] of CARDINAL_DIRS) {
        const nx = cur.x + dx;
        const ny = cur.y + dy;
        if (nx === gx && ny === gy) continue;
        if (Math.abs(nx - gx) > 1 || Math.abs(ny - gy) > 1) continue;
        const k = `${nx},${ny}`;
        if (visited.has(k) || !isLocalStepOpenForSolidCheck(nx, ny)) continue;
        visited.add(k);
        queue.push({ x: nx, y: ny });
      }
    }
    return !cardinalOpen.every((pt) => visited.has(`${pt.x},${pt.y}`));
  };

  const canPlaceAtSpacing = (list: readonly GridPoint[], gx: number, gy: number, minDist: number): boolean =>
    list.every((lp) => Math.abs(lp.x - gx) + Math.abs(lp.y - gy) >= minDist);

  const tryPlace = (gx: number, gy: number, kind: MapPropKind, variant?: number): boolean => {
    if (props.length >= MAX_MAP_PROPS) return false;
    const key = `${gx},${gy}`;
    if (used.has(key)) return false;
    if (isSolidPropKind(kind)) {
      if (blocked.has(key) || isNearSpawn(gx, gy) || wouldSolidPropChokeLocalPath(gx, gy)) {
        return false;
      }
    }
    used.add(key);
    if (isSolidPropKind(kind)) solidPropKeys.add(key);
    props.push({
      gx,
      gy,
      kind,
      variant: variant ?? Math.floor(rng() * 4),
    });
    if (MAP_PROPS_CATALOG[kind].category === 'light') {
      lightPositions.push({ x: gx, y: gy });
    } else if (MAP_PROPS_CATALOG[kind].layer === 'wall') {
      wallOrnamentPositions.push({ x: gx, y: gy });
    }
    return true;
  };

  // Pass 1: Optional team flags (strictly for PvP modes when explicitly enabled)
  if (includeTeamFlags && (scope === 'all' || scope === 'ground') && spawns.length >= 2) {
    const flagPairs: Array<{ sp: GridPoint; kind: MapPropKind }> = [
      { sp: spawns[0], kind: 'flag_blue' },
      { sp: spawns[1], kind: 'flag_red' },
    ];
    for (const fp of flagPairs) {
      const dx = fp.sp.x < width / 2 ? 1 : -1;
      const dy = fp.sp.y < height / 2 ? 1 : -1;
      const flagCandidates = [
        { x: fp.sp.x + dx * 2, y: fp.sp.y + dy * 2 },
        { x: fp.sp.x + dx * 2, y: fp.sp.y + dy },
        { x: fp.sp.x + dx, y: fp.sp.y + dy * 2 },
        { x: fp.sp.x + dx * 3, y: fp.sp.y + dy * 2 },
        { x: fp.sp.x + dx * 2, y: fp.sp.y + dy * 3 },
        { x: fp.sp.x + dx * 3, y: fp.sp.y },
      ];
      for (const cf of flagCandidates) {
        if (cf.x <= 0 || cf.y <= 0 || cf.x >= width - 1 || cf.y >= height - 1) continue;
        const key = `${cf.x},${cf.y}`;
        if (voidMask[cf.y]?.[cf.x] || tiles[cf.y]?.[cf.x] !== 0 || railKeys.has(key) || blocked.has(key)) continue;
        const surface = classifyFloorSurface(floorTiles[cf.y]?.[cf.x], platformOverlays?.[cf.y]?.[cf.x]);
        if (surface === 'water' || surface === 'lava' || surface === 'bridge' || surface === 'stairs') continue;
        if (isThresholdAdjacent(floorTiles, platformOverlays, edgeStairs, cf.x, cf.y)) continue;
        if (isNarrowBottleneck(tiles, voidMask, cf.x, cf.y)) continue;
        if (tryPlace(cf.x, cf.y, fp.kind, 0)) break;
      }
    }
  }

  // Pass 2: Rhythmic architectural wall-mounted ornaments & lights on south-exposed walls
  if (scope === 'all' || scope === 'walls' || scope === 'lights') {
    const wallCandidates: Array<{ gx: number; gy: number; isCorner: boolean; biome: WallThemeId }> = [];
    for (let gy = 0; gy < height - 1; gy++) {
      for (let gx = 1; gx < width - 1; gx++) {
        if (voidMask[gy]?.[gx] || tiles[gy]?.[gx] !== 1) continue;
        if (tiles[gy + 1]?.[gx] !== 0 || voidMask[gy + 1]?.[gx]) continue;
        const isCorner =
          tiles[gy]?.[gx - 1] === 1 &&
          tiles[gy]?.[gx + 1] === 1 &&
          (tiles[gy + 1]?.[gx - 1] === 1 || tiles[gy + 1]?.[gx + 1] === 1);
        wallCandidates.push({ gx, gy, isCorner, biome: resolveCellWallTheme(map, gx, gy) });
      }
    }

    // Inner-corner accents first so room corners feel structurally anchored
    if (scope === 'all' || scope === 'walls') {
      shuffleInPlace(wallCandidates, rng);
      for (const wc of wallCandidates) {
        if (!wc.isCorner || props.length >= MAX_MAP_PROPS) continue;
        const prof = BIOME_DECORATION_PROFILES[wc.biome];
        if (prof.cornerProps.length === 0 || rng() > 0.42) continue;
        const validCorners = prof.cornerProps.filter((k) => isAllowedInBiome(k, wc.biome));
        if (validCorners.length > 0) {
          tryPlace(wc.gx, wc.gy, pickFrom(validCorners, rng));
        }
      }
    }

    // Sort remaining walls spatially for clean rhythmic lighting & ornament spacing
    wallCandidates.sort((a, b) => (a.gy !== b.gy ? a.gy - b.gy : a.gx - b.gx));
    const wallTarget = Math.min(
      Math.max(3, Math.round(wallCandidates.length * Math.min(0.42, densityRatio * wallBaseProfile.densityScale * 1.55))),
      MAX_MAP_PROPS - props.length
    );
    let wallPlaced = 0;

    for (const wc of wallCandidates) {
      if (wallPlaced >= wallTarget || props.length >= MAX_MAP_PROPS) break;
      if (used.has(`${wc.gx},${wc.gy}`)) continue;
      const prof = BIOME_DECORATION_PROFILES[wc.biome];
      const belowIsBottleneck = isNarrowBottleneck(tiles, voidMask, wc.gx, wc.gy + 1);

      if ((scope === 'all' || scope === 'lights') && prof.wallLights.length > 0) {
        const validLights = prof.wallLights.filter((k) => isAllowedInBiome(k, wc.biome));
        if (
          validLights.length > 0 &&
          canPlaceAtSpacing(
            lightPositions,
            wc.gx,
            wc.gy,
            scope === 'lights' ? Math.max(3, prof.wallLightSpacing - 1) : prof.wallLightSpacing
          ) &&
          rng() < (scope === 'lights' ? 0.65 : belowIsBottleneck ? 0.16 : 0.34)
        ) {
          if (tryPlace(wc.gx, wc.gy, pickFrom(validLights, rng))) {
            wallPlaced += 1;
            continue;
          }
        }
      }

      if ((scope === 'all' || scope === 'walls') && !belowIsBottleneck && prof.wallOrnaments.length > 0) {
        const validOrnaments = prof.wallOrnaments.filter((k) => isAllowedInBiome(k, wc.biome));
        if (
          validOrnaments.length > 0 &&
          canPlaceAtSpacing(wallOrnamentPositions, wc.gx, wc.gy, prof.wallOrnamentSpacing) &&
          rng() < 0.48
        ) {
          if (tryPlace(wc.gx, wc.gy, pickFrom(validOrnaments, rng))) {
            wallPlaced += 1;
          }
        }
      }
    }
  }

  // Pass 3+: Contextual floor analysis, shorelines, asymmetric clusters, and negative-space preservation
  if (scope === 'all' || scope === 'ground' || scope === 'lights') {
    interface AnalyzedCell {
      gx: number;
      gy: number;
      biome: WallThemeId;
      surface: FloorSurfaceClass;
      wallAdj: boolean;
      innerCorner: boolean;
      waterAdj: boolean;
      lavaAdj: boolean;
      railAdj: boolean;
      openNeighbors: number;
      reserved: boolean;
    }

    const landCells: AnalyzedCell[] = [];
    const landMap = new Map<string, AnalyzedCell>();
    const waterShoreCells: AnalyzedCell[] = [];

    for (let gy = 1; gy < height - 1; gy++) {
      for (let gx = 1; gx < width - 1; gx++) {
        if (voidMask[gy]?.[gx]) continue;
        if (tiles[gy]?.[gx] !== 0) continue;
        const fk = floorTiles[gy]?.[gx] ?? null;
        const ok = platformOverlays?.[gy]?.[gx] ?? null;
        const surface = classifyFloorSurface(fk, ok);
        const key = `${gx},${gy}`;

        if (surface === 'water') {
          if (edgeStairs?.[gy]?.[gx] || blocked.has(key) || railKeys.has(key)) continue;
          const touchesDryLand = CARDINAL_DIRS.some(([dx, dy]) => {
            const nx = gx + dx;
            const ny = gy + dy;
            if (voidMask[ny]?.[nx] || tiles[ny]?.[nx] !== 0) return false;
            const s = classifyFloorSurface(floorTiles[ny]?.[nx], platformOverlays?.[ny]?.[nx]);
            return s !== 'water' && s !== 'lava';
          });
          if (touchesDryLand) {
            waterShoreCells.push({
              gx,
              gy,
              biome: resolveCellFloorTheme(map, gx, gy),
              surface,
              wallAdj: false,
              innerCorner: false,
              waterAdj: false,
              lavaAdj: false,
              railAdj: false,
              openNeighbors: 0,
              reserved: isThresholdAdjacent(floorTiles, platformOverlays, edgeStairs, gx, gy),
            });
          }
          continue;
        }

        if (surface === 'lava' || surface === 'bridge' || surface === 'stairs') continue;
        if (edgeStairs?.[gy]?.[gx]) continue;
        if (railKeys.has(key)) continue;

        const reserved =
          blocked.has(key) ||
          isNearSpawn(gx, gy) ||
          isThresholdAdjacent(floorTiles, platformOverlays, edgeStairs, gx, gy) ||
          isNarrowBottleneck(tiles, voidMask, gx, gy);

        const cell: AnalyzedCell = {
          gx,
          gy,
          biome: resolveCellFloorTheme(map, gx, gy),
          surface,
          wallAdj: isWallAdjacent(tiles, gx, gy),
          innerCorner: isInnerFloorCorner(tiles, voidMask, gx, gy),
          waterAdj: isWaterAdjacent(floorTiles, platformOverlays, gx, gy),
          lavaAdj: isLavaAdjacent(floorTiles, platformOverlays, gx, gy),
          railAdj: CARDINAL_DIRS.some(([dx, dy]) => railKeys.has(`${gx + dx},${gy + dy}`)),
          openNeighbors: countOpenNeighbors(tiles, voidMask, floorTiles, platformOverlays, gx, gy),
          reserved,
        };
        landCells.push(cell);
        landMap.set(key, cell);
      }
    }

    const freeLand = landCells.filter((c) => !c.reserved);
    const landCount = freeLand.length;
    const effectiveRatio = Math.min(floorBaseProfile.maxLandFillRatio, densityRatio * floorBaseProfile.densityScale);
    const nonStealthFloorBudget = Math.max(4, Math.round(landCount * effectiveRatio * 0.68));
    let floorPlaced = 0;

    // 3a. Water lily_pad accents on water shores (only in water-friendly biomes)
    if (scope !== 'lights' && waterShoreCells.length > 0) {
      shuffleInPlace(waterShoreCells, rng);
      for (const wc of waterShoreCells) {
        if (wc.reserved || props.length >= MAX_MAP_PROPS) continue;
        const prof = BIOME_DECORATION_PROFILES[wc.biome];
        if (!prof.allowLilyPad || !isAllowedInBiome('lily_pad', wc.biome)) continue;
        if (rng() < 0.24) {
          tryPlace(wc.gx, wc.gy, 'lily_pad');
        }
      }
    }

    // 3b. Standing floor lights anchored near walls/corners (never blocking open corridors)
    const lightCandidates = freeLand.filter((c) => c.wallAdj || c.innerCorner || c.openNeighbors >= 7);
    shuffleInPlace(lightCandidates, rng);
    lightCandidates.sort((a, b) => Number(b.innerCorner || b.wallAdj) - Number(a.innerCorner || a.wallAdj));

    if (scope === 'lights' || scope === 'all') {
      const lightTarget =
        scope === 'lights' ? Math.max(4, Math.round(landCount * 0.08)) : Math.max(2, Math.round(landCount * 0.03));
      let lightsPlaced = 0;
      for (const c of lightCandidates) {
        if (lightsPlaced >= lightTarget || props.length >= MAX_MAP_PROPS) break;
        if (used.has(`${c.gx},${c.gy}`)) continue;
        const prof = BIOME_DECORATION_PROFILES[c.biome];
        const validLights = prof.floorLights.filter((k) => isAllowedInBiome(k, c.biome));
        if (validLights.length === 0) continue;
        if (
          !canPlaceAtSpacing(
            lightPositions,
            c.gx,
            c.gy,
            scope === 'lights' ? Math.max(4, prof.floorLightSpacing - 1) : prof.floorLightSpacing
          )
        ) {
          continue;
        }
        if (scope === 'all' && !c.wallAdj && !c.innerCorner) continue;
        if (tryPlace(c.gx, c.gy, pickFrom(validLights, rng))) {
          lightsPlaced += 1;
          floorPlaced += 1;
        }
      }
    }

    if (scope !== 'lights') {
      // 3c. Land shoreline accents (water & lava edges, avoiding tight pinches between water, walls, and roads)
      const shoreCandidates = freeLand.filter((c) => {
        if (!c.waterAdj && !c.lavaAdj) return false;
        if (c.waterAdj && c.wallAdj && (c.surface === 'dirt' || c.surface === 'cobble')) return false;
        return true;
      });
      shoreCandidates.sort((a, b) => Number(a.wallAdj) - Number(b.wallAdj));
      shuffleInPlace(shoreCandidates, rng);
      for (const c of shoreCandidates) {
        if (floorPlaced >= nonStealthFloorBudget || props.length >= MAX_MAP_PROPS) break;
        if (used.has(`${c.gx},${c.gy}`)) continue;
        const prof = BIOME_DECORATION_PROFILES[c.biome];

        if (c.lavaAdj && prof.allowLavaVent && prof.shoreLavaLand.length > 0 && rng() < 0.42) {
          const valid = prof.shoreLavaLand.filter((k) => isAllowedInBiome(k, c.biome));
          if (valid.length > 0 && tryPlace(c.gx, c.gy, pickFrom(valid, rng))) {
            floorPlaced += 1;
            continue;
          }
        }
        if (c.waterAdj && prof.shoreWaterLand.length > 0 && rng() < 0.46) {
          const valid = prof.shoreWaterLand.filter((k) => isAllowedInBiome(k, c.biome));
          if (valid.length > 0) {
            const preferred = c.wallAdj || c.surface === 'dirt' || c.surface === 'cobble'
              ? valid.filter((k) => k !== 'moss_rocks')
              : valid;
            const pool = preferred.length > 0 ? preferred : (c.openNeighbors >= 5 ? valid : []);
            if (pool.length > 0 && tryPlace(c.gx, c.gy, pickFrom(pool, rng))) {
              floorPlaced += 1;
            }
          }
        }
      }

      // 3d. Sparse mine_sign markers at rail endpoints/junctions only in mine-compatible biomes
      if (rails.length > 0) {
        const railCandidates = freeLand.filter((c) => c.railAdj && isAllowedInBiome('mine_sign', c.biome));
        shuffleInPlace(railCandidates, rng);
        let signsPlaced = 0;
        for (const c of railCandidates) {
          if (signsPlaced >= 2 || floorPlaced >= nonStealthFloorBudget || props.length >= MAX_MAP_PROPS) break;
          if (used.has(`${c.gx},${c.gy}`)) continue;
          const adjRailCount = CARDINAL_DIRS.reduce((acc, [dx, dy]) => {
            if (!railKeys.has(`${c.gx + dx},${c.gy + dy}`)) return acc;
            const neighRails = CARDINAL_DIRS.filter(([rx, ry]) =>
              railKeys.has(`${c.gx + dx + rx},${c.gy + dy + ry}`)
            ).length;
            return acc + (neighRails === 1 || neighRails >= 3 ? 2 : 1);
          }, 0);
          if (adjRailCount >= 2 || rng() < 0.14) {
            if (tryPlace(c.gx, c.gy, 'mine_sign')) {
              signsPlaced += 1;
              floorPlaced += 1;
            }
          }
        }
      }

      // Helper to grow small asymmetric spatial clusters around a chosen seed cell
      const growCluster = (
        seedCell: AnalyzedCell,
        primaryKind: MapPropKind,
        secondaryPool: readonly MapPropKind[],
        maxSize: number,
        allowCell: (cell: AnalyzedCell) => boolean
      ): number => {
        let added = 0;
        const queue: AnalyzedCell[] = [seedCell];
        while (queue.length > 0 && added < maxSize && floorPlaced < nonStealthFloorBudget && props.length < MAX_MAP_PROPS) {
          const curr = queue.shift()!;
          const ck = `${curr.gx},${curr.gy}`;
          if (used.has(ck) || curr.reserved || curr.biome !== seedCell.biome || !allowCell(curr)) continue;
          const kind =
            added === 0 || secondaryPool.length === 0 || rng() < 0.55 ? primaryKind : pickFrom(secondaryPool, rng);
          if (!isAllowedInBiome(kind, curr.biome)) continue;
          if (!tryPlace(curr.gx, curr.gy, kind)) continue;
          added += 1;
          floorPlaced += 1;

          const dirs: Array<[number, number]> = [
            [1, 0],
            [-1, 0],
            [0, 1],
            [0, -1],
          ];
          shuffleInPlace(dirs, rng);
          for (const [dx, dy] of dirs) {
            const next = landMap.get(`${curr.gx + dx},${curr.gy + dy}`);
            if (next && !used.has(`${next.gx},${next.gy}`) && !next.reserved && next.biome === seedCell.biome && allowCell(next)) {
              queue.push(next);
            }
          }
        }
        return added;
      };

      // 3e. Supply/arena corner clusters (barrel + crate/urn/amphora anchored strictly to walls/inner corners)
      const supplySeeds = freeLand.filter((c) => c.innerCorner || (c.wallAdj && c.openNeighbors <= 5));
      shuffleInPlace(supplySeeds, rng);
      for (const sc of supplySeeds) {
        if (floorPlaced >= nonStealthFloorBudget || props.length >= MAX_MAP_PROPS) break;
        if (used.has(`${sc.gx},${sc.gy}`)) continue;
        const prof = BIOME_DECORATION_PROFILES[sc.biome];
        const validSupply = prof.supplyProps.filter((k) => isAllowedInBiome(k, sc.biome));
        if (validSupply.length === 0 || rng() > 0.34) continue;
        growCluster(sc, pickFrom(validSupply, rng), validSupply, 2, (cell) => cell.wallAdj || cell.innerCorner);
      }

      // 3f. Ruin clusters anchored near walls or cobble/terrace tiles
      const ruinSeeds = freeLand.filter((c) => c.wallAdj || c.surface === 'cobble' || c.surface === 'terrace');
      shuffleInPlace(ruinSeeds, rng);
      for (const rc of ruinSeeds) {
        if (floorPlaced >= nonStealthFloorBudget || props.length >= MAX_MAP_PROPS) break;
        if (used.has(`${rc.gx},${rc.gy}`)) continue;
        const prof = BIOME_DECORATION_PROFILES[rc.biome];
        const validAnchored = prof.wallAnchoredProps.filter((k) => isAllowedInBiome(k, rc.biome));
        const validRuinGround = prof.ruinGround.filter((k) => isAllowedInBiome(k, rc.biome));
        if (validRuinGround.length === 0 && validAnchored.length === 0) continue;
        if (rc.wallAdj && validAnchored.length > 0 && rng() < 0.36) {
          growCluster(rc, pickFrom(validAnchored, rng), validRuinGround, 2 + (rng() < 0.45 ? 1 : 0), (cell) =>
            cell.surface !== 'wood' &&
            (cell.wallAdj ||
              cell.surface === 'cobble' ||
              cell.surface === 'terrace' ||
              Math.abs(cell.gx - rc.gx) + Math.abs(cell.gy - rc.gy) <= 1)
          );
        } else if (validRuinGround.length > 0 && rng() < 0.28) {
          growCluster(rc, pickFrom(validRuinGround, rng), validRuinGround, 2 + (rng() < 0.4 ? 1 : 0), (cell) =>
            cell.surface !== 'wood' &&
            (cell.wallAdj || cell.surface === 'cobble' || cell.surface === 'terrace' || cell.surface === 'default' || cell.surface === 'dirt')
          );
        }
      }

      // 3g. Organic flora / ground detail clusters matching each cell's floor biome
      // Note: ice, coral, sandstone, volcanic & obsidian use cobble/terrace base sprites tinted as snow, sand, basalt, etc.
      const isMineralFloorBiome = (b: WallThemeId): boolean =>
        b === 'ice' || b === 'coral' || b === 'sandstone' || b === 'volcanic' || b === 'obsidian';
      const isFloraCompatibleCell = (c: AnalyzedCell): boolean =>
        c.surface === 'grass' ||
        c.surface === 'dirt' ||
        (c.surface === 'default' && (c.wallAdj || c.openNeighbors >= 6)) ||
        (isMineralFloorBiome(c.biome) &&
          (c.surface === 'cobble' || c.surface === 'terrace') &&
          (c.wallAdj || c.openNeighbors >= 6));

      const floraSeeds = freeLand.filter(isFloraCompatibleCell);
      shuffleInPlace(floraSeeds, rng);
      for (const fc of floraSeeds) {
        if (floorPlaced >= nonStealthFloorBudget || props.length >= MAX_MAP_PROPS) break;
        if (used.has(`${fc.gx},${fc.gy}`)) continue;
        const prof = BIOME_DECORATION_PROFILES[fc.biome];
        const validFlora = prof.floraGround.filter((k) => isAllowedInBiome(k, fc.biome));
        if (validFlora.length === 0 || rng() > 0.34) continue;
        growCluster(
          fc,
          pickFrom(validFlora, rng),
          validFlora,
          2 + Math.floor(rng() * 2),
          (cell) =>
            cell.surface === 'grass' ||
            cell.surface === 'dirt' ||
            cell.surface === 'default' ||
            (isMineralFloorBiome(cell.biome) && (cell.surface === 'cobble' || cell.surface === 'terrace'))
        );
      }

      // 3h. Guarantee organic stealth-vegetation patches faithful to each floor biome
      if (props.length < MAX_MAP_PROPS) {
        const stealthRatio = Math.max(0.055, Math.min(0.13, effectiveRatio * 0.62));
        const existingStealth = props.filter((p) => isStealthVegetationKind(p.kind)).length;
        const desiredExtra = Math.max(0, Math.round(landCount * stealthRatio) - existingStealth);
        if (desiredExtra > 0) {
          const patchProps = generateStealthVegetationPatchProps(
            map,
            (seed ?? hashStringSeed(`${map.name ?? 'map'}-${floorBaseBiome}`)) + 911,
            {
              existingUsed: used,
              blockedCells: options.blockedCells,
              targetRatio: stealthRatio,
              maxCount: Math.min(desiredExtra, MAX_MAP_PROPS - props.length),
            }
          );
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
 * Automatically enriches both newly generated and legacy Community Maps while
 * respecting biome coherence and bridge/stair thresholds.
 */
export function computeContextualWallDecorations(input: {
  tiles: readonly (readonly TileType[])[];
  voidMask?: readonly (readonly boolean[])[];
  floorTiles?: readonly (readonly (string | null)[])[];
  platformOverlays?: readonly (readonly (string | null)[])[];
  edgeStairs?: readonly (readonly (number | null)[])[];
  wallTheme?: WallThemeId;
  wallThemes?: readonly (readonly (WallThemeId | null)[])[];
  floorTheme?: WallThemeId | null;
  floorThemes?: readonly (readonly (WallThemeId | null)[])[];
  existingProps?: readonly MapProp[];
  blockedCells?: readonly GridPoint[];
}): ContextualWallAttachment[] {
  const {
    tiles,
    voidMask,
    floorTiles,
    platformOverlays,
    edgeStairs,
    wallTheme = 'stone',
    wallThemes,
    floorTheme,
    floorThemes,
    existingProps,
    blockedCells,
  } = input;
  const height = tiles.length;
  const width = tiles[0]?.length ?? 0;
  const occupied = new Set<string>();
  if (existingProps) {
    for (const p of existingProps) occupied.add(`${p.gx},${p.gy}`);
  }
  if (blockedCells) {
    for (const bp of blockedCells) occupied.add(`${bp.x},${bp.y}`);
  }

  const out: ContextualWallAttachment[] = [];
  for (let gy = 0; gy < height; gy++) {
    for (let gx = 0; gx < width; gx++) {
      if (voidMask?.[gy]?.[gx]) continue;
      const t = tiles[gy]?.[gx];
      const cellWallTheme: WallThemeId = wallThemes?.[gy]?.[gx] ?? wallTheme;
      const cellFloorTheme: WallThemeId =
        floorThemes?.[gy]?.[gx] ??
        floorTheme ??
        inferLocalZoneThemeFromWallsOrHazards({ wallThemes, floorTiles, platformOverlays }, gx, gy) ??
        cellWallTheme;
      const wallProf = BIOME_DECORATION_PROFILES[cellWallTheme];
      const floorProf = BIOME_DECORATION_PROFILES[cellFloorTheme];
      const h = cellHash(gx, gy, 73);

      // South-exposed solid wall faces
      if (t === 1 && gy + 1 < height && tiles[gy + 1]?.[gx] === 0 && !voidMask?.[gy + 1]?.[gx]) {
        if (occupied.has(`${gx},${gy}`)) continue;
        const leftWall = tiles[gy + 1]?.[gx - 1] === 1 && !voidMask?.[gy + 1]?.[gx - 1];
        const rightWall = tiles[gy + 1]?.[gx + 1] === 1 && !voidMask?.[gy + 1]?.[gx + 1];

        if ((leftWall || rightWall) && h < 0.24 && wallProf.cornerProps.length > 0) {
          const validCorners = wallProf.cornerProps.filter((k) => isAllowedInBiome(k, cellWallTheme));
          if (validCorners.length > 0) {
            out.push({
              gx,
              gy,
              kind: validCorners[Math.floor(h * 100) % validCorners.length],
              slot: leftWall ? 'corner_nw' : 'corner_ne',
              variant: Math.floor(h * 100) % 4,
            });
            continue;
          }
        }

        if (h < 0.13) {
          const validOrnaments = wallProf.wallOrnaments.filter((k) => isAllowedInBiome(k, cellWallTheme));
          if (validOrnaments.length > 0) {
            out.push({
              gx,
              gy,
              kind: validOrnaments[Math.floor(h * 97) % validOrnaments.length],
              slot: 'south_face',
              variant: Math.floor(h * 97) % 4,
            });
          }
        }
        continue;
      }

      // Subtle shoreline decals on unbridged water/lava edges touching open land (follows floor biome)
      if (t === 0 && floorTiles) {
        const fk = floorTiles[gy]?.[gx] ?? null;
        const ok = platformOverlays?.[gy]?.[gx] ?? null;
        if (!isHazardousFloorKey(fk, ok)) continue;
        if (occupied.has(`${gx},${gy}`)) continue;
        if (edgeStairs?.[gy]?.[gx]) continue;
        if (isThresholdAdjacent(floorTiles, platformOverlays, edgeStairs, gx, gy)) continue;

        const touchesLand = CARDINAL_DIRS.some(([dx, dy]) => {
          const nx = gx + dx;
          const ny = gy + dy;
          return tiles[ny]?.[nx] === 0 && !isHazardousFloorKey(floorTiles[ny]?.[nx], platformOverlays?.[ny]?.[nx]);
        });
        if (!touchesLand) continue;

        if (isWaterSurfaceKey(fk) && floorProf.allowLilyPad && isAllowedInBiome('lily_pad', cellFloorTheme) && h < 0.22) {
          out.push({ gx, gy, kind: 'lily_pad', slot: 'shore_water', variant: Math.floor(h * 53) % 4 });
        } else if (isLavaSurfaceKey(fk) && floorProf.allowLavaVent && isAllowedInBiome('lava_vent', cellFloorTheme) && h < 0.2) {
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
): boolean {
  const state = states.get(`${gx},${gy}`);
  if (!state || state.damageState === 'destroyed') return false;
  const def = MAP_PROPS_CATALOG[state.kind];
  if (!def?.rustles) return false;
  const retriggerThreshold = def.stealth ? 210 : 180;
  if (state.rustleTimerMs > retriggerThreshold) return false;
  state.rustleTimerMs = def.stealth ? 380 : 340;
  state.rustleDir = dir === 'left' ? -1 : 1;
  return true;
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
  biome?: WallThemeId,
  blastSeed?: number
): { decals: CombatDecal[]; bursts: PropBurstEvent[] } {
  const decals: CombatDecal[] = [];
  const bursts: PropBurstEvent[] = [];
  const baseSalt =
    blastSeed !== undefined
      ? blastSeed
      : blastCells.reduce((acc, c, idx) => (acc + c.gx * 31 + c.gy * 17 + idx * 7) | 0, 137);

  for (let i = 0; i < blastCells.length; i++) {
    const cell = blastCells[i];
    const key = `${cell.gx},${cell.gy}`;
    const st = states.get(key);
    const seed = cellHash(cell.gx, cell.gy, baseSalt + i * 19);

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
    } else if (def.solid) {
      // Solid destructible obstacles (crates, barrels, lamp posts, braziers, broken pillars) shatter on first direct blast
      st.damageState = 'destroyed';
      st.extinguishTimerMs = 0;
    } else if (def.blastReaction === 'extinguish') {
      st.damageState = 'scorched';
      st.extinguishTimerMs = 6500;
    } else if (def.blastReaction === 'burn' || def.blastReaction === 'splinter' || def.blastReaction === 'shatter') {
      st.damageState = wasIntact ? 'scorched' : 'destroyed';
      // Fragile organic & crystalline props shatter/burn cleanly on first direct hit
      if (
        st.kind === 'flowers' ||
        st.kind === 'clover_patch' ||
        st.kind === 'desert_agave' ||
        st.kind === 'anemone_cluster' ||
        st.kind === 'coral_reef' ||
        st.kind === 'ice_shard' ||
        st.kind === 'magma_crystal' ||
        st.kind === 'void_crystal' ||
        st.kind === 'snow_drift' ||
        st.kind === 'corner_cobweb'
      ) {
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
