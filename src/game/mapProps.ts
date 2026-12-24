import { isAnyStairsFloorKey, isBridgeFloorKey, isHazardousFloorKey } from '../engine/orthogonalAutotileAtlas';
import type { CustomRailTile, GridPoint, TileType, WallThemeId } from './types';

export type MapPropKind =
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
  | 'coral_shell'
  | 'lantern'
  | 'brazier'
  | 'crystal'
  | 'lava_vent'
  | 'mine_sign'
  | 'barrel_deco'
  | 'crate_small'
  | 'flag_red'
  | 'flag_blue';

export type MapPropCategory = 'nature' | 'ruins' | 'light' | 'arena';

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
  layer: 'ground' | 'low';
  biomes: readonly WallThemeId[];
  glowColor?: string;
  glowRadiusPx?: number;
}

export const MAP_PROP_ORDER: readonly MapPropKind[] = [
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
] as const;

export const MAP_PROPS_CATALOG: Record<MapPropKind, MapPropDef> = {
  bush: {
    kind: 'bush',
    label: 'Arbusto',
    category: 'nature',
    layer: 'low',
    biomes: ['moss', 'stone'],
  },
  flowers: {
    kind: 'flowers',
    label: 'Flores',
    category: 'nature',
    layer: 'ground',
    biomes: ['moss', 'stone', 'coral'],
  },
  mushroom: {
    kind: 'mushroom',
    label: 'Hongo',
    category: 'nature',
    layer: 'ground',
    biomes: ['moss', 'obsidian'],
  },
  log: {
    kind: 'log',
    label: 'Tronco',
    category: 'nature',
    layer: 'ground',
    biomes: ['moss', 'stone'],
  },
  stump: {
    kind: 'stump',
    label: 'Tocón',
    category: 'nature',
    layer: 'low',
    biomes: ['moss', 'stone'],
  },
  cactus: {
    kind: 'cactus',
    label: 'Cactus',
    category: 'nature',
    layer: 'low',
    biomes: ['sandstone', 'volcanic'],
  },
  pillar_broken: {
    kind: 'pillar_broken',
    label: 'Pilar Roto',
    category: 'ruins',
    layer: 'low',
    biomes: ['stone', 'sandstone', 'obsidian'],
  },
  cracked_slab: {
    kind: 'cracked_slab',
    label: 'Losa Rota',
    category: 'ruins',
    layer: 'ground',
    biomes: ['stone', 'ice', 'obsidian', 'sandstone'],
  },
  banner: {
    kind: 'banner',
    label: 'Estandarte',
    category: 'ruins',
    layer: 'low',
    biomes: ['stone', 'obsidian', 'volcanic'],
  },
  bone_pile: {
    kind: 'bone_pile',
    label: 'Huesos',
    category: 'ruins',
    layer: 'ground',
    biomes: ['sandstone', 'volcanic', 'obsidian'],
  },
  coral_shell: {
    kind: 'coral_shell',
    label: 'Concha',
    category: 'ruins',
    layer: 'ground',
    biomes: ['coral', 'ice'],
  },
  lantern: {
    kind: 'lantern',
    label: 'Farol',
    category: 'light',
    layer: 'low',
    biomes: ['stone', 'moss', 'ice', 'sandstone'],
    glowColor: '#fbbf24',
    glowRadiusPx: 74,
  },
  brazier: {
    kind: 'brazier',
    label: 'Brasero',
    category: 'light',
    layer: 'low',
    biomes: ['volcanic', 'obsidian', 'stone', 'sandstone'],
    glowColor: '#fb923c',
    glowRadiusPx: 84,
  },
  crystal: {
    kind: 'crystal',
    label: 'Cristal',
    category: 'light',
    layer: 'low',
    biomes: ['ice', 'obsidian', 'coral'],
    glowColor: '#38bdf8',
    glowRadiusPx: 68,
  },
  lava_vent: {
    kind: 'lava_vent',
    label: 'Grieta Lava',
    category: 'light',
    layer: 'ground',
    biomes: ['volcanic', 'obsidian'],
    glowColor: '#f97316',
    glowRadiusPx: 58,
  },
  mine_sign: {
    kind: 'mine_sign',
    label: 'Señal Mina',
    category: 'arena',
    layer: 'low',
    biomes: ['stone', 'sandstone', 'volcanic', 'moss'],
  },
  barrel_deco: {
    kind: 'barrel_deco',
    label: 'Barril',
    category: 'arena',
    layer: 'low',
    biomes: ['stone', 'moss', 'coral', 'sandstone'],
  },
  crate_small: {
    kind: 'crate_small',
    label: 'Cajita',
    category: 'arena',
    layer: 'low',
    biomes: ['stone', 'sandstone', 'ice', 'moss'],
  },
  flag_red: {
    kind: 'flag_red',
    label: 'Bandera Roja',
    category: 'arena',
    layer: 'low',
    biomes: ['stone', 'moss', 'volcanic', 'sandstone', 'ice', 'coral', 'obsidian'],
  },
  flag_blue: {
    kind: 'flag_blue',
    label: 'Bandera Azul',
    category: 'arena',
    layer: 'low',
    biomes: ['stone', 'moss', 'volcanic', 'sandstone', 'ice', 'coral', 'obsidian'],
  },
};

export const MAP_PROP_CATEGORIES: ReadonlyArray<{ id: MapPropCategory | 'all'; label: string }> = [
  { id: 'all', label: 'Todos' },
  { id: 'nature', label: 'Natura' },
  { id: 'ruins', label: 'Ruinas' },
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

export const MAX_MAP_PROPS = 180;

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
    if (gx <= 0 || gy <= 0 || gx >= width - 1 || gy >= height - 1) continue;
    if (voidMask?.[gy]?.[gx]) continue;
    if (tiles && tiles[gy]?.[gx] !== 0) continue; // Only on EMPTY walkable tiles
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
}

/**
 * Generates atmospheric, non-blocking biome decorations on safe empty cells.
 * Never places props on walls, destructible blocks, abyss voids, rails, bridges,
 * stairs, hazards (water/lava), or inside spawn protection zones.
 */
export function autoDecorateMap(map: AutoDecorateInput, seed?: number): MapProp[] {
  const { width, height, tiles, floorTiles, platformOverlays, edgeStairs, voidMask, rails, customSpawns } = map;
  const biome: WallThemeId = map.wallTheme ?? 'stone';
  const rng = mulberry32(seed ?? hashStringSeed(`${map.name ?? 'map'}-${width}x${height}-${biome}-deco`));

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

  const biomeProps = MAP_PROP_ORDER.filter((k) => {
    if (k === 'flag_red' || k === 'flag_blue') return false;
    return MAP_PROPS_CATALOG[k].biomes.includes(biome);
  });
  const groundPool = biomeProps.filter((k) => MAP_PROPS_CATALOG[k].layer === 'ground');
  const lightPool = biomeProps.filter((k) => MAP_PROPS_CATALOG[k].category === 'light');
  const generalPool = biomeProps.filter((k) => MAP_PROPS_CATALOG[k].category !== 'light');

  const isWallAdj = (gx: number, gy: number): boolean => {
    const dirs = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];
    return dirs.some(([dx, dy]) => tiles[gy + dy]?.[gx + dx] === 1); // TileType.WALL
  };

  const candidates: Array<{ gx: number; gy: number; wallAdj: boolean; railAdj: boolean }> = [];
  for (let gy = 1; gy < height - 1; gy++) {
    for (let gx = 1; gx < width - 1; gx++) {
      if (voidMask[gy]?.[gx]) continue;
      if (tiles[gy]?.[gx] !== 0) continue; // EMPTY only
      if (railKeys.has(`${gx},${gy}`)) continue;
      if (isNearSpawn(gx, gy)) continue;
      const floorKey = floorTiles[gy]?.[gx] ?? null;
      const overlayKey = platformOverlays?.[gy]?.[gx] ?? null;
      if (isHazardousFloorKey(floorKey, overlayKey)) continue;
      if (isBridgeFloorKey(floorKey) || isBridgeFloorKey(overlayKey)) continue;
      if (isAnyStairsFloorKey(floorKey) || isAnyStairsFloorKey(overlayKey)) continue;
      if (edgeStairs?.[gy]?.[gx]) continue;

      const wallAdj = isWallAdj(gx, gy);
      const railAdj =
        railKeys.has(`${gx + 1},${gy}`) ||
        railKeys.has(`${gx - 1},${gy}`) ||
        railKeys.has(`${gx},${gy + 1}`) ||
        railKeys.has(`${gx},${gy - 1}`);
      candidates.push({ gx, gy, wallAdj, railAdj });
    }
  }

  // Deterministic Fisher-Yates shuffle favoring wall-adjacent corners for storytelling props
  for (let i = candidates.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = candidates[i];
    candidates[i] = candidates[j];
    candidates[j] = tmp;
  }

  const targetCount = Math.min(96, Math.max(8, Math.round(candidates.length * 0.11)));
  const props: MapProp[] = [];
  const used = new Set<string>();
  const lightPositions: GridPoint[] = [];

  const canPlaceLightAt = (gx: number, gy: number): boolean =>
    lightPositions.every((lp) => Math.abs(lp.x - gx) + Math.abs(lp.y - gy) >= 5);

  const pick = <T,>(arr: readonly T[]): T => arr[Math.floor(rng() * arr.length)];

  // Pass 1: Place subtle team flags near spawn borders in opposite corners (2v2 landmark cue)
  if (spawns.length >= 2) {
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

  // Pass 2: Wall-adjacent lights, mine signs next to rails, and rich ground accents
  for (const c of candidates) {
    if (props.length >= targetCount) break;
    const key = `${c.gx},${c.gy}`;
    if (used.has(key)) continue;

    let chosen: MapPropKind | null = null;
    if (c.railAdj && rng() < 0.28) {
      chosen = 'mine_sign';
    } else if (c.wallAdj && lightPool.length > 0 && canPlaceLightAt(c.gx, c.gy) && rng() < 0.34) {
      chosen = pick(lightPool);
      lightPositions.push({ x: c.gx, y: c.gy });
    } else if (c.wallAdj && generalPool.length > 0 && rng() < 0.72) {
      chosen = pick(generalPool);
    } else if (groundPool.length > 0 && rng() < 0.55) {
      chosen = pick(groundPool);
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

  return props;
}
