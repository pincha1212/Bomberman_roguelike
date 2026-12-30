import type { MapPropKind } from './mapProps';
import { MAP_PROPS_CATALOG } from './mapProps';
import {
  areOrthoFamiliesCompatible,
  isAnyStairsFloorKey,
  isBridgeFloorKey,
  isEdgeAutotileFamily,
  isHazardousFloorKey,
  resolveOrthoBlobAutotile,
  ORTHO_DIR_N,
  ORTHO_DIR_E,
  ORTHO_DIR_S,
  ORTHO_DIR_W,
  computeOrthoCornerMask,
  getOrthoFamilyFromKey,
  type OrthoTileKey,
} from '../engine/orthogonalAutotileAtlas';
import type { AnyFloorTileKey } from '../engine/floorSpriteRegistry';
import {
  TileType,
  type Direction,
  type GridPoint,
  type PetVariantId,
  type PowerupId,
  type WallThemeId,
} from './types';

export type StableEstablishmentKind = 'stable' | 'abandoned_stable';

export type StablePropKind =
  // Intact stable sprites (9)
  | 'fence_h'
  | 'fence_v'
  | 'water_trough'
  | 'feed_trough'
  | 'hay_bale'
  | 'tool_rack'
  | 'gate_post'
  | 'saddle_stand'
  | 'straw_bedding'
  // Abandoned stable sprites (9)
  | 'fence_h_broken'
  | 'fence_v_broken'
  | 'water_trough_dry'
  | 'feed_trough_broken'
  | 'hay_bale_rotten'
  | 'tool_rack_abandoned'
  | 'gate_post_broken'
  | 'saddle_stand_broken'
  | 'straw_bedding_rotten';

export type StablePropLayer = 'ground' | 'low';

export interface StablePropDef {
  readonly kind: StablePropKind;
  readonly layer: StablePropLayer;
  readonly solid: boolean;
  readonly destructible: boolean;
  readonly destroyedRemnant?: StablePropKind;
}

export const STABLE_PROP_DEFS: Record<StablePropKind, StablePropDef> = {
  // Intact (9)
  fence_h: { kind: 'fence_h', layer: 'low', solid: true, destructible: true, destroyedRemnant: 'fence_h_broken' },
  fence_v: { kind: 'fence_v', layer: 'low', solid: true, destructible: true, destroyedRemnant: 'fence_v_broken' },
  water_trough: { kind: 'water_trough', layer: 'low', solid: true, destructible: true, destroyedRemnant: 'water_trough_dry' },
  feed_trough: { kind: 'feed_trough', layer: 'low', solid: true, destructible: true, destroyedRemnant: 'feed_trough_broken' },
  hay_bale: { kind: 'hay_bale', layer: 'low', solid: true, destructible: true, destroyedRemnant: 'hay_bale_rotten' },
  tool_rack: { kind: 'tool_rack', layer: 'low', solid: true, destructible: true, destroyedRemnant: 'tool_rack_abandoned' },
  gate_post: { kind: 'gate_post', layer: 'low', solid: true, destructible: true, destroyedRemnant: 'gate_post_broken' },
  saddle_stand: { kind: 'saddle_stand', layer: 'low', solid: true, destructible: true, destroyedRemnant: 'saddle_stand_broken' },
  straw_bedding: { kind: 'straw_bedding', layer: 'ground', solid: false, destructible: false },
  // Abandoned (9)
  fence_h_broken: { kind: 'fence_h_broken', layer: 'low', solid: true, destructible: true },
  fence_v_broken: { kind: 'fence_v_broken', layer: 'low', solid: true, destructible: true },
  water_trough_dry: { kind: 'water_trough_dry', layer: 'low', solid: true, destructible: true },
  feed_trough_broken: { kind: 'feed_trough_broken', layer: 'low', solid: true, destructible: true },
  hay_bale_rotten: { kind: 'hay_bale_rotten', layer: 'low', solid: true, destructible: true },
  tool_rack_abandoned: { kind: 'tool_rack_abandoned', layer: 'low', solid: true, destructible: true },
  gate_post_broken: { kind: 'gate_post_broken', layer: 'low', solid: true, destructible: true },
  saddle_stand_broken: { kind: 'saddle_stand_broken', layer: 'low', solid: true, destructible: true },
  straw_bedding_rotten: { kind: 'straw_bedding_rotten', layer: 'ground', solid: false, destructible: false },
};

export const STABLE_PROP_ORDER: readonly StablePropKind[] = [
  // Intact (9)
  'fence_h',
  'fence_v',
  'water_trough',
  'feed_trough',
  'hay_bale',
  'tool_rack',
  'gate_post',
  'saddle_stand',
  'straw_bedding',
  // Abandoned (9)
  'fence_h_broken',
  'fence_v_broken',
  'water_trough_dry',
  'feed_trough_broken',
  'hay_bale_rotten',
  'tool_rack_abandoned',
  'gate_post_broken',
  'saddle_stand_broken',
  'straw_bedding_rotten',
];

export const STABLE_PROP_META: Record<
  StablePropKind,
  { readonly label: string; readonly group: 'intact' | 'abandoned' }
> = {
  fence_h: { label: 'Cerca H', group: 'intact' },
  fence_v: { label: 'Cerca V', group: 'intact' },
  water_trough: { label: 'Bebedero', group: 'intact' },
  feed_trough: { label: 'Comedero', group: 'intact' },
  hay_bale: { label: 'Heno', group: 'intact' },
  tool_rack: { label: 'Herramientas', group: 'intact' },
  gate_post: { label: 'Farol puerta', group: 'intact' },
  saddle_stand: { label: 'Monturero', group: 'intact' },
  straw_bedding: { label: 'Paja suelo', group: 'intact' },
  fence_h_broken: { label: 'Cerca H rota', group: 'abandoned' },
  fence_v_broken: { label: 'Cerca V rota', group: 'abandoned' },
  water_trough_dry: { label: 'Bebedero seco', group: 'abandoned' },
  feed_trough_broken: { label: 'Comedero roto', group: 'abandoned' },
  hay_bale_rotten: { label: 'Heno podrido', group: 'abandoned' },
  tool_rack_abandoned: { label: 'Herram. vieja', group: 'abandoned' },
  gate_post_broken: { label: 'Farol roto', group: 'abandoned' },
  saddle_stand_broken: { label: 'Montur. roto', group: 'abandoned' },
  straw_bedding_rotten: { label: 'Paja sucia', group: 'abandoned' },
};

export const FENCE_DIR_N = 1;
export const FENCE_DIR_E = 2;
export const FENCE_DIR_S = 4;
export const FENCE_DIR_W = 8;

export function isFencePropKind(kind: StablePropKind): boolean {
  return (
    kind === 'fence_h' ||
    kind === 'fence_v' ||
    kind === 'fence_h_broken' ||
    kind === 'fence_v_broken'
  );
}

export function isGatePostPropKind(kind: StablePropKind): boolean {
  return kind === 'gate_post' || kind === 'gate_post_broken';
}

export function isFenceConnectablePropKind(kind: StablePropKind): boolean {
  return isFencePropKind(kind) || isGatePostPropKind(kind);
}

export function isBrokenStablePropKind(kind: StablePropKind): boolean {
  return (
    kind.endsWith('_broken') ||
    kind.endsWith('_dry') ||
    kind.endsWith('_rotten') ||
    kind.endsWith('_abandoned')
  );
}

/**
 * Computes the 4-bit orthogonal neighbor mask (N=1, E=2, S=4, W=8) connecting fences,
 * gate-post lanterns, and adjacent solid WALL tiles so corrals join naturally.
 */
export function resolveFenceConnectionMask(
  gx: number,
  gy: number,
  hasConnectablePropAt: (x: number, y: number) => boolean,
  tiles?: readonly (readonly TileType[])[]
): number {
  const connectsAt = (nx: number, ny: number): boolean => {
    if (hasConnectablePropAt(nx, ny)) return true;
    if (tiles && tiles[ny]?.[nx] === TileType.WALL) return true;
    return false;
  };
  let mask = 0;
  if (connectsAt(gx, gy - 1)) mask |= FENCE_DIR_N;
  if (connectsAt(gx + 1, gy)) mask |= FENCE_DIR_E;
  if (connectsAt(gx, gy + 1)) mask |= FENCE_DIR_S;
  if (connectsAt(gx - 1, gy)) mask |= FENCE_DIR_W;
  return mask;
}

/**
 * Auto-orients a horizontal/vertical fence sprite according to its cardinal neighbor mask.
 */
export function resolveAutoFenceKind(kind: StablePropKind, mask: number): StablePropKind {
  if (!isFencePropKind(kind)) return kind;
  const broken = isBrokenStablePropKind(kind);
  const hasH = (mask & (FENCE_DIR_E | FENCE_DIR_W)) !== 0;
  const hasV = (mask & (FENCE_DIR_N | FENCE_DIR_S)) !== 0;
  if (hasH && !hasV) return broken ? 'fence_h_broken' : 'fence_h';
  if (hasV && !hasH) return broken ? 'fence_v_broken' : 'fence_v';
  return kind;
}

/**
 * Re-orients every fence placement in `props` based on neighboring fences, gate-post lanterns,
 * and optional solid WALL tiles for natural autotile continuity.
 */
export function autoOrientStableFences(
  props: readonly StablePropPlacement[],
  tiles?: readonly (readonly TileType[])[]
): StablePropPlacement[] {
  const connectableKeys = new Set<string>();
  for (const p of props) {
    if (isFenceConnectablePropKind(p.kind)) connectableKeys.add(`${p.gx},${p.gy}`);
  }
  const hasAt = (x: number, y: number) => connectableKeys.has(`${x},${y}`);
  let changed = false;
  const out = props.map((p) => {
    if (!isFencePropKind(p.kind)) return p;
    const mask = resolveFenceConnectionMask(p.gx, p.gy, hasAt, tiles);
    const nextKind = resolveAutoFenceKind(p.kind, mask);
    if (nextKind !== p.kind) {
      changed = true;
      return { ...p, kind: nextKind };
    }
    return p;
  });
  return changed ? out : [...props];
}

export function isSolidStablePropKind(kind: StablePropKind): boolean {
  return STABLE_PROP_DEFS[kind].solid;
}

export interface StablePropPlacement {
  gx: number;
  gy: number;
  kind: StablePropKind;
  spanTilesX?: number;
  offsetYRatio?: number;
}

export interface StableBiomeDecorPlacement {
  gx: number;
  gy: number;
  kind: MapPropKind;
}

export interface StableMountPlacement {
  gx: number;
  gy: number;
  variant: PetVariantId;
  dir: Direction;
}

export interface StableEstablishment {
  id: string;
  kind: StableEstablishmentKind;
  /** Resolved local biome theme used for tinting, mounts, and invasive flora */
  biome?: WallThemeId;
  x: number;
  y: number;
  width: number;
  height: number;
  /** Walkable entrance tiles on the southern threshold connecting to exterior paths */
  entranceTiles: GridPoint[];
  /** Exterior dirt/cobble connector path tiles radiating out from entranceTiles */
  pathTiles: GridPoint[];
  /** Dedicated sprite props belonging to this establishment */
  props: StablePropPlacement[];
  /** Biome-compatible existing MapProp flora/rubble accents (especially for abandoned stables) */
  biomeProps: StableBiomeDecorPlacement[];
  /** Existing mounts distributed inside box stalls */
  mounts: StableMountPlacement[];
  /** All footprint cells (including entrance threshold) reserved from blocks/props/enemies/traps */
  reservedKeys: string[];
}

export interface StablePropRuntimeState {
  key: string;
  gx: number;
  gy: number;
  kind: StablePropKind;
  damageState: 'intact' | 'damaged' | 'destroyed';
  spanTilesX?: number;
  offsetYRatio?: number;
}

const MOUNT_VARIANTS_BY_BIOME: Record<WallThemeId, readonly PetVariantId[]> = {
  moss: ['amber', 'emerald', 'cyan', 'crimson'],
  stone: ['amber', 'crimson', 'cyan', 'emerald'],
  sandstone: ['amber', 'crimson'],
  ice: ['cyan', 'amber'],
  coral: ['cyan', 'emerald'],
  volcanic: ['crimson', 'amber'],
  obsidian: ['crimson', 'cyan'],
};

const ABANDONED_FLORA_BY_BIOME: Record<WallThemeId, readonly MapPropKind[]> = {
  moss: ['fern_cluster', 'clover_patch', 'bush', 'moss_rocks', 'cobble_rubble'],
  stone: ['fern_cluster', 'bush', 'moss_rocks', 'cobble_rubble', 'cracked_slab'],
  sandstone: ['desert_agave', 'cracked_slab', 'cobble_rubble', 'bone_pile'],
  ice: ['snow_drift', 'cracked_slab', 'cobble_rubble'],
  coral: ['reeds', 'coral_shell', 'cobble_rubble'],
  volcanic: ['charred_stump', 'cracked_slab', 'cobble_rubble', 'bone_pile'],
  obsidian: ['charred_stump', 'cracked_slab', 'cobble_rubble', 'bone_pile'],
};

const ABANDONED_RUBBLE_BY_BIOME: Record<WallThemeId, readonly MapPropKind[]> = {
  moss: ['cobble_rubble', 'cracked_slab', 'moss_rocks'],
  stone: ['cobble_rubble', 'cracked_slab', 'moss_rocks'],
  sandstone: ['cracked_slab', 'cobble_rubble', 'bone_pile'],
  ice: ['cracked_slab', 'cobble_rubble', 'snow_drift'],
  coral: ['cobble_rubble', 'coral_shell'],
  volcanic: ['cracked_slab', 'cobble_rubble', 'bone_pile'],
  obsidian: ['cracked_slab', 'cobble_rubble', 'bone_pile'],
};

const VALID_WALL_THEMES = new Set<WallThemeId>([
  'moss',
  'stone',
  'sandstone',
  'ice',
  'coral',
  'volcanic',
  'obsidian',
]);

/**
 * Resolves the dominant biome theme in a rectangular region plus a 2-tile outer wall/floor ring.
 */
export function resolveStableLocalBiome(
  est: Pick<StableEstablishment, 'x' | 'y' | 'width' | 'height' | 'biome'>,
  wallThemes?: readonly (readonly (WallThemeId | null)[])[] | null,
  floorThemes?: readonly (readonly (WallThemeId | null)[])[] | null,
  fallback?: WallThemeId
): WallThemeId {
  const counts = new Map<WallThemeId, number>();
  const addVote = (t: WallThemeId | null | undefined, weight: number) => {
    if (!t || !VALID_WALL_THEMES.has(t)) return;
    counts.set(t, (counts.get(t) ?? 0) + weight);
  };
  if (wallThemes || floorThemes) {
    const pad = 2;
    const x0 = Math.max(0, est.x - pad);
    const y0 = Math.max(0, est.y - pad);
    const maxY = (wallThemes?.length ?? floorThemes?.length ?? 0) - 1;
    const maxX = ((wallThemes?.[0]?.length ?? floorThemes?.[0]?.length ?? 0) || 1) - 1;
    const x1 = Math.min(maxX, est.x + est.width - 1 + pad);
    const y1 = Math.min(maxY, est.y + est.height - 1 + pad);
    for (let ry = y0; ry <= y1; ry++) {
      for (let rx = x0; rx <= x1; rx++) {
        const wt = wallThemes?.[ry]?.[rx] ?? null;
        const ft = floorThemes?.[ry]?.[rx] ?? null;
        if (wt) addVote(wt, 2);
        else if (ft) addVote(ft, 1);
      }
    }
  }
  let best: WallThemeId | null = null;
  let bestScore = 0;
  for (const [theme, score] of counts) {
    if (score > bestScore) {
      bestScore = score;
      best = theme;
    }
  }
  if (best) return best;
  if (est.biome && VALID_WALL_THEMES.has(est.biome)) return est.biome;
  return fallback && VALID_WALL_THEMES.has(fallback) ? fallback : 'moss';
}

export function resolveLocalBiomeAt(
  gx: number,
  gy: number,
  wallThemes?: readonly (readonly (WallThemeId | null)[])[] | null,
  floorThemes?: readonly (readonly (WallThemeId | null)[])[] | null,
  fallback?: WallThemeId
): WallThemeId {
  return resolveStableLocalBiome(
    { x: gx, y: gy, width: 1, height: 1 },
    wallThemes,
    floorThemes,
    fallback
  );
}

function createRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), s | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashStr(str: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function pickFrom<T>(arr: readonly T[], rng: () => number): T {
  return arr[Math.floor(rng() * arr.length) % arr.length];
}

function filterBiomeAllowed(kinds: readonly MapPropKind[], biome: WallThemeId): MapPropKind[] {
  return kinds.filter((k) => MAP_PROPS_CATALOG[k]?.biomes.includes(biome));
}

function isTileFreeForStable(params: {
  gx: number;
  gy: number;
  width: number;
  height: number;
  tiles: readonly (readonly TileType[])[];
  voidMask?: readonly (readonly boolean[])[];
  floorTiles?: readonly (readonly (AnyFloorTileKey | null)[])[];
  platformOverlays?: readonly (readonly (OrthoTileKey | null)[])[];
  edgeStairs?: readonly (readonly (number | null)[])[];
  blockedSet: ReadonlySet<string>;
  spawns: readonly GridPoint[];
  minSpawnDist: number;
  allowBlocks?: boolean;
}): boolean {
  const {
    gx,
    gy,
    width,
    height,
    tiles,
    voidMask,
    floorTiles,
    platformOverlays,
    edgeStairs,
    blockedSet,
    spawns,
    minSpawnDist,
    allowBlocks = false,
  } = params;
  if (gx <= 1 || gy <= 1 || gx >= width - 2 || gy >= height - 2) return false;
  if (voidMask?.[gy]?.[gx]) return false;
  const t = tiles[gy]?.[gx];
  if (t === TileType.WALL) return false;
  if (!allowBlocks && t === TileType.BLOCK) return false;
  const k = `${gx},${gy}`;
  if (blockedSet.has(k)) return false;
  if (edgeStairs?.[gy]?.[gx]) return false;
  const fk = floorTiles?.[gy]?.[gx] ?? null;
  const ok = platformOverlays?.[gy]?.[gx] ?? null;
  if (isHazardousFloorKey(fk, ok)) return false;
  if (isBridgeFloorKey(ok) || isAnyStairsFloorKey(ok)) return false;
  if (spawns.some((sp) => Math.abs(sp.x - gx) + Math.abs(sp.y - gy) < minSpawnDist)) return false;
  return true;
}

function canFootprintFit(params: {
  x: number;
  y: number;
  w: number;
  h: number;
  width: number;
  height: number;
  tiles: readonly (readonly TileType[])[];
  voidMask?: readonly (readonly boolean[])[];
  floorTiles?: readonly (readonly (AnyFloorTileKey | null)[])[];
  platformOverlays?: readonly (readonly (OrthoTileKey | null)[])[];
  edgeStairs?: readonly (readonly (number | null)[])[];
  blockedSet: ReadonlySet<string>;
  spawns: readonly GridPoint[];
  usedRects: readonly { x: number; y: number; w: number; h: number }[];
  minSpacing: number;
  allowBlocks?: boolean;
}): boolean {
  const { x, y, w, h, width, height, usedRects, minSpacing } = params;
  if (x <= 1 || y <= 1 || x + w >= width - 1 || y + h + 1 >= height - 1) return false;

  // Enforce clearance from existing establishments
  for (const r of usedRects) {
    const overlapX = x < r.x + r.w + minSpacing && x + w + minSpacing > r.x;
    const overlapY = y < r.y + r.h + minSpacing && y + h + minSpacing > r.y;
    if (overlapX && overlapY) return false;
  }

  // Every interior tile must be valid open terrain
  for (let ry = y; ry < y + h; ry++) {
    for (let rx = x; rx < x + w; rx++) {
      if (
        !isTileFreeForStable({
          gx: rx,
          gy: ry,
          width,
          height,
          tiles: params.tiles,
          voidMask: params.voidMask,
          floorTiles: params.floorTiles,
          platformOverlays: params.platformOverlays,
          edgeStairs: params.edgeStairs,
          blockedSet: params.blockedSet,
          spawns: params.spawns,
          minSpawnDist: 3,
          allowBlocks: params.allowBlocks,
        })
      ) {
        return false;
      }
    }
  }

  // Verify the southern entrance apron (1 row below doorway) is walkable and unblocked
  const apronStart = x + 2;
  const apronEnd = x + w - 3;
  const apronY = y + h;
  for (let rx = apronStart; rx <= apronEnd; rx++) {
    if (
      !isTileFreeForStable({
        gx: rx,
        gy: apronY,
        width,
        height,
        tiles: params.tiles,
        voidMask: params.voidMask,
        floorTiles: params.floorTiles,
        platformOverlays: params.platformOverlays,
        edgeStairs: params.edgeStairs,
        blockedSet: params.blockedSet,
        spawns: params.spawns,
        minSpawnDist: 2,
        allowBlocks: params.allowBlocks,
      })
    ) {
      return false;
    }
  }

  return true;
}

function buildConnectorPath(params: {
  entranceTiles: readonly GridPoint[];
  width: number;
  height: number;
  tiles: readonly (readonly TileType[])[];
  voidMask?: readonly (readonly boolean[])[];
  floorTiles?: readonly (readonly (AnyFloorTileKey | null)[])[];
  platformOverlays?: readonly (readonly (OrthoTileKey | null)[])[];
  maxSteps: number;
}): GridPoint[] {
  const { entranceTiles, width, height, tiles, voidMask, floorTiles, platformOverlays, maxSteps } = params;
  const out: GridPoint[] = [];
  const seen = new Set<string>();
  const add = (gx: number, gy: number) => {
    if (gx <= 0 || gy <= 0 || gx >= width - 1 || gy >= height - 1) return;
    if (voidMask?.[gy]?.[gx]) return;
    if (tiles[gy]?.[gx] === TileType.WALL) return;
    const fk = floorTiles?.[gy]?.[gx] ?? null;
    const ok = platformOverlays?.[gy]?.[gx] ?? null;
    if (isHazardousFloorKey(fk, ok)) return;
    const k = `${gx},${gy}`;
    if (seen.has(k)) return;
    seen.add(k);
    out.push({ x: gx, y: gy });
  };

  for (const et of entranceTiles) {
    // Immediate entrance threshold and up to maxSteps tiles south
    for (let step = 1; step <= maxSteps; step++) {
      const ny = et.y + step;
      if (ny >= height - 1) break;
      if (tiles[ny]?.[et.x] === TileType.WALL || voidMask?.[ny]?.[et.x]) break;
      const fk = floorTiles?.[ny]?.[et.x] ?? null;
      const ok = platformOverlays?.[ny]?.[et.x] ?? null;
      if (isHazardousFloorKey(fk, ok)) break;
      add(et.x, ny);
    }
  }
  return out;
}

/**
 * Checks that every walkable interior stall tile and entrance tile is connected
 * via cardinal movement without getting trapped behind solid stable props.
 */
export function verifyStableAccessibility(est: StableEstablishment): boolean {
  const solidSet = new Set<string>();
  for (const p of est.props) {
    if (isSolidStablePropKind(p.kind)) solidSet.add(`${p.gx},${p.gy}`);
  }
  for (const bp of est.biomeProps) {
    if (MAP_PROPS_CATALOG[bp.kind]?.solid) solidSet.add(`${bp.gx},${bp.gy}`);
  }
  if (est.entranceTiles.length === 0) return false;
  const start = est.entranceTiles[0];
  if (solidSet.has(`${start.x},${start.y}`)) return false;

  const visited = new Set<string>([`${start.x},${start.y}`]);
  const queue: GridPoint[] = [start];
  while (queue.length > 0) {
    const cur = queue.shift()!;
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ] as const) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      if (nx < est.x || nx >= est.x + est.width || ny < est.y || ny >= est.y + est.height) continue;
      const k = `${nx},${ny}`;
      if (visited.has(k) || solidSet.has(k)) continue;
      visited.add(k);
      queue.push({ x: nx, y: ny });
    }
  }

  // Every mount stall and entrance must be reachable
  for (const e of est.entranceTiles) {
    if (!visited.has(`${e.x},${e.y}`)) return false;
    // Guarantee every entrance tile opens straight north into at least 2 unobstructed aisle tiles
    if (solidSet.has(`${e.x},${e.y - 1}`)) return false;
  }
  for (const m of est.mounts) {
    if (!visited.has(`${m.gx},${m.gy}`)) return false;
  }
  return true;
}

function buildIntactStable(params: {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  biome: WallThemeId;
  rng: () => number;
  width: number;
  height: number;
  tiles: readonly (readonly TileType[])[];
  voidMask?: readonly (readonly boolean[])[];
  floorTiles?: readonly (readonly (AnyFloorTileKey | null)[])[];
  platformOverlays?: readonly (readonly (OrthoTileKey | null)[])[];
}): StableEstablishment {
  const { id, x, y, w, h, biome, rng } = params;
  const props: StablePropPlacement[] = [];
  const mounts: StableMountPlacement[] = [];
  const entranceTiles: GridPoint[] = [];

  const mountPool = MOUNT_VARIANTS_BY_BIOME[biome];

  if (w >= 7 && h >= 6) {
    // 7x6 Spacious rural stable with 2 covered box stalls, central circulation aisle,
    // water trough, feed trough, hay deposit, saddle stand, tool rack, and wide 3-tile doorway.
    // North back fence
    for (let rx = x; rx < x + w; rx++) {
      props.push({ gx: rx, gy: y, kind: 'fence_h' });
    }
    // Side vertical fences (leaving wide front doorway row clear)
    for (let ry = y + 1; ry < y + h - 1; ry++) {
      props.push({ gx: x, gy: ry, kind: 'fence_v' });
      props.push({ gx: x + w - 1, gy: ry, kind: 'fence_v' });
    }
    // Stall divider post separating west & east box stalls
    props.push({ gx: x + 3, gy: y + 1, kind: 'fence_v' });

    // Walkable golden straw bedding inside both 2x1 box stalls
    props.push({ gx: x + 1, gy: y + 1, kind: 'straw_bedding' });
    props.push({ gx: x + 2, gy: y + 1, kind: 'straw_bedding' });
    props.push({ gx: x + 4, gy: y + 1, kind: 'straw_bedding' });
    props.push({ gx: x + 5, gy: y + 1, kind: 'straw_bedding' });

    // Symmetrical corral furnishings along side flanks (full 3-tile center aisle stays completely open!)
    props.push({ gx: x + 1, gy: y + 2, kind: 'hay_bale' });
    props.push({ gx: x + 5, gy: y + 2, kind: 'saddle_stand' });
    props.push({ gx: x + 1, gy: y + 3, kind: 'water_trough' });
    props.push({ gx: x + 5, gy: y + 3, kind: 'feed_trough' });
    props.push({ gx: x + 1, gy: y + 4, kind: 'tool_rack' });
    props.push({ gx: x + 5, gy: y + 4, kind: 'hay_bale' });

    // Front south fence framing wide 3-tile doorway at x+2, x+3, x+4 with gate-post lanterns
    props.push({ gx: x, gy: y + 5, kind: 'fence_h' });
    props.push({ gx: x + 1, gy: y + 5, kind: 'gate_post' });
    props.push({ gx: x + 5, gy: y + 5, kind: 'gate_post' });
    props.push({ gx: x + 6, gy: y + 5, kind: 'fence_h' });

    entranceTiles.push({ x: x + 2, y: y + 5 }, { x: x + 3, y: y + 5 }, { x: x + 4, y: y + 5 });

    // Distribute existing mounts inside the box stalls (reachable via x+2 and x+4)
    const m1 = pickFrom(mountPool, rng);
    const m2 = mountPool.length > 1 ? mountPool[(mountPool.indexOf(m1) + 1) % mountPool.length] : m1;
    mounts.push({ gx: x + 1, gy: y + 1, variant: m1, dir: 'down' });
    mounts.push({ gx: x + 5, gy: y + 1, variant: m2, dir: 'down' });
  } else {
    // Compact 6x5 rural stable for medium maps (roofless, connected fence & lantern perimeter)
    for (let rx = x; rx < x + w; rx++) {
      props.push({ gx: rx, gy: y, kind: 'fence_h' });
    }
    for (let ry = y + 1; ry < y + h - 1; ry++) {
      props.push({ gx: x, gy: ry, kind: 'fence_v' });
      props.push({ gx: x + w - 1, gy: ry, kind: 'fence_v' });
    }
    props.push({ gx: x + 1, gy: y + 1, kind: 'straw_bedding' });
    props.push({ gx: x + 2, gy: y + 1, kind: 'straw_bedding' });
    props.push({ gx: x + 3, gy: y + 1, kind: 'straw_bedding' });
    props.push({ gx: x + 4, gy: y + 1, kind: 'straw_bedding' });

    props.push({ gx: x + 1, gy: y + 2, kind: 'hay_bale' });
    props.push({ gx: x + 4, gy: y + 2, kind: 'tool_rack' });
    props.push({ gx: x + 1, gy: y + 3, kind: 'water_trough' });
    props.push({ gx: x + 4, gy: y + 3, kind: 'feed_trough' });

    props.push({ gx: x, gy: y + 4, kind: 'fence_h' });
    props.push({ gx: x + 1, gy: y + 4, kind: 'gate_post' });
    props.push({ gx: x + 4, gy: y + 4, kind: 'gate_post' });
    props.push({ gx: x + 5, gy: y + 4, kind: 'fence_h' });

    entranceTiles.push({ x: x + 2, y: y + 4 }, { x: x + 3, y: y + 4 });
    mounts.push({ gx: x + 2, gy: y + 1, variant: pickFrom(mountPool, rng), dir: 'down' });
  }

  const orientedProps = autoOrientStableFences(props, params.tiles);
  const pathTiles = buildConnectorPath({
    entranceTiles,
    width: params.width,
    height: params.height,
    tiles: params.tiles,
    voidMask: params.voidMask,
    floorTiles: params.floorTiles,
    platformOverlays: params.platformOverlays,
    maxSteps: 3,
  });

  const reservedKeys: string[] = [];
  for (let ry = y; ry < y + h; ry++) {
    for (let rx = x; rx < x + w; rx++) {
      reservedKeys.push(`${rx},${ry}`);
    }
  }
  for (const pt of pathTiles) reservedKeys.push(`${pt.x},${pt.y}`);

  return {
    id,
    kind: 'stable',
    biome,
    x,
    y,
    width: w,
    height: h,
    entranceTiles,
    pathTiles,
    props: orientedProps,
    biomeProps: [],
    mounts,
    reservedKeys,
  };
}

function buildAbandonedStable(params: {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  biome: WallThemeId;
  rng: () => number;
  width: number;
  height: number;
  tiles: readonly (readonly TileType[])[];
  voidMask?: readonly (readonly boolean[])[];
  floorTiles?: readonly (readonly (AnyFloorTileKey | null)[])[];
  platformOverlays?: readonly (readonly (OrthoTileKey | null)[])[];
}): StableEstablishment {
  const { id, x, y, w, h, biome, rng } = params;
  const props: StablePropPlacement[] = [];
  const biomeProps: StableBiomeDecorPlacement[] = [];
  const mounts: StableMountPlacement[] = [];
  const entranceTiles: GridPoint[] = [];

  const floraPool = filterBiomeAllowed(ABANDONED_FLORA_BY_BIOME[biome], biome);
  const rubblePool = filterBiomeAllowed(ABANDONED_RUBBLE_BY_BIOME[biome], biome);

  if (w >= 7 && h >= 6) {
    // Deteriorated broken back fence (intentional collapsed gaps)
    for (let rx = x; rx < x + w; rx++) {
      if (rx === x + 2 && rng() < 0.7) continue;
      if (rx === x + 4 && rng() < 0.45) continue;
      props.push({ gx: rx, gy: y, kind: 'fence_h_broken' });
    }
    // Weathered side fences with breached gaps
    for (let ry = y + 1; ry < y + h - 1; ry++) {
      if (!(ry === y + 2 && rng() < 0.65)) {
        props.push({ gx: x, gy: ry, kind: 'fence_v_broken' });
      }
      if (!(ry === y + 3 && rng() < 0.65)) {
        props.push({ gx: x + w - 1, gy: ry, kind: 'fence_v_broken' });
      }
    }
    // Leaning stall divider
    props.push({ gx: x + 3, gy: y + 1, kind: 'fence_v_broken' });

    // Stall floors: rotten damp straw bedding
    props.push({ gx: x + 1, gy: y + 1, kind: 'straw_bedding_rotten' });
    props.push({ gx: x + 2, gy: y + 1, kind: 'straw_bedding_rotten' });
    props.push({ gx: x + 4, gy: y + 1, kind: 'straw_bedding_rotten' });
    props.push({ gx: x + 5, gy: y + 1, kind: 'straw_bedding_rotten' });

    // Abandoned equipment & cracked troughs along flanks (full 3-tile central nave open!)
    const damagedOnWest = rng() < 0.5;
    props.push({ gx: x + 1, gy: y + 2, kind: 'hay_bale_rotten' });
    props.push({ gx: x + 5, gy: y + 2, kind: 'saddle_stand_broken' });
    props.push({ gx: x + 1, gy: y + 3, kind: 'water_trough_dry' });
    props.push({ gx: x + 5, gy: y + 3, kind: 'feed_trough_broken' });
    props.push({ gx: x + 1, gy: y + 4, kind: 'tool_rack_abandoned' });
    props.push({ gx: x + 5, gy: y + 4, kind: 'hay_bale_rotten' });

    // Broken gate-post lanterns framing wide collapsed doorway
    if (rng() < 0.75) props.push({ gx: x, gy: y + 5, kind: 'fence_h_broken' });
    props.push({ gx: x + 1, gy: y + 5, kind: 'gate_post_broken' });
    props.push({ gx: x + 5, gy: y + 5, kind: 'gate_post_broken' });
    if (rng() < 0.75) props.push({ gx: x + 6, gy: y + 5, kind: 'fence_h_broken' });

    entranceTiles.push({ x: x + 2, y: y + 5 }, { x: x + 3, y: y + 5 }, { x: x + 4, y: y + 5 });

    // Invasive biome-coherent flora/rubble in empty stall & yard corners (never blocking entrance)
    if (floraPool.length > 0) {
      const emptyStallX = damagedOnWest ? x + 5 : x + 1;
      const nonSolidFlora = floraPool.filter((k) => !MAP_PROPS_CATALOG[k].solid);
      if (nonSolidFlora.length > 0) {
        biomeProps.push({ gx: emptyStallX, gy: y + 1, kind: pickFrom(nonSolidFlora, rng) });
      }
      if (rubblePool.length > 0) {
        const nonSolidRubble = rubblePool.filter((k) => !MAP_PROPS_CATALOG[k].solid);
        if (nonSolidRubble.length > 0) {
          biomeProps.push({ gx: x + 2, gy: y + 2, kind: pickFrom(nonSolidRubble, rng) });
        }
      }
    }
  } else {
    // Compact 6x5 abandoned stable (roofless, connected broken fence & lantern perimeter)
    for (let rx = x; rx < x + w; rx++) {
      if (rx === x + 2 && rng() < 0.65) continue;
      props.push({ gx: rx, gy: y, kind: 'fence_h_broken' });
    }
    for (let ry = y + 1; ry < y + h - 1; ry++) {
      if (rng() < 0.75) props.push({ gx: x, gy: ry, kind: 'fence_v_broken' });
      if (rng() < 0.75) props.push({ gx: x + w - 1, gy: ry, kind: 'fence_v_broken' });
    }
    props.push({ gx: x + 1, gy: y + 1, kind: 'straw_bedding_rotten' });
    props.push({ gx: x + 2, gy: y + 1, kind: 'straw_bedding_rotten' });
    props.push({ gx: x + 3, gy: y + 1, kind: 'straw_bedding_rotten' });
    props.push({ gx: x + 4, gy: y + 1, kind: 'straw_bedding_rotten' });

    props.push({ gx: x + 1, gy: y + 2, kind: 'hay_bale_rotten' });
    props.push({ gx: x + 4, gy: y + 2, kind: 'tool_rack_abandoned' });
    props.push({ gx: x + 1, gy: y + 3, kind: 'water_trough_dry' });
    props.push({ gx: x + 4, gy: y + 3, kind: 'feed_trough_broken' });
    props.push({ gx: x + 1, gy: y + 4, kind: 'gate_post_broken' });
    props.push({ gx: x + 4, gy: y + 4, kind: 'gate_post_broken' });

    entranceTiles.push({ x: x + 2, y: y + 4 }, { x: x + 3, y: y + 4 });

    const nonSolidFlora = floraPool.filter((k) => !MAP_PROPS_CATALOG[k].solid);
    if (nonSolidFlora.length > 0) {
      biomeProps.push({ gx: x + 4, gy: y + 1, kind: pickFrom(nonSolidFlora, rng) });
    }
  }

  const orientedProps = autoOrientStableFences(props, params.tiles);
  const pathTiles = buildConnectorPath({
    entranceTiles,
    width: params.width,
    height: params.height,
    tiles: params.tiles,
    voidMask: params.voidMask,
    floorTiles: params.floorTiles,
    platformOverlays: params.platformOverlays,
    maxSteps: 2,
  });

  const reservedKeys: string[] = [];
  for (let ry = y; ry < y + h; ry++) {
    for (let rx = x; rx < x + w; rx++) {
      reservedKeys.push(`${rx},${ry}`);
    }
  }
  for (const pt of pathTiles) reservedKeys.push(`${pt.x},${pt.y}`);

  return {
    id,
    kind: 'abandoned_stable',
    biome,
    x,
    y,
    width: w,
    height: h,
    entranceTiles,
    pathTiles,
    props: orientedProps,
    biomeProps,
    mounts,
    reservedKeys,
  };
}

/**
 * Generates biome-coherent, accessible rural stables and abandoned stables
 * inside valid open terrain sectors with zero overlaps with walls, voids,
 * hazards, rails, stairs, bridges, spawns, or other establishments.
 */
export function generateStableEstablishments(params: {
  width: number;
  height: number;
  tiles: readonly (readonly TileType[])[];
  voidMask?: readonly (readonly boolean[])[];
  floorTiles?: readonly (readonly (AnyFloorTileKey | null)[])[];
  platformOverlays?: readonly (readonly (OrthoTileKey | null)[])[];
  edgeStairs?: readonly (readonly (number | null)[])[];
  blockedCells?: readonly GridPoint[];
  spawnPoints?: readonly GridPoint[];
  seed: number | string;
  wallTheme?: WallThemeId;
  wallThemes?: readonly (readonly (WallThemeId | null)[])[] | null;
  floorThemes?: readonly (readonly (WallThemeId | null)[])[] | null;
  maxCount?: number;
  /** When true, may place over destructible BLOCK tiles (used before block generation or carving) */
  allowBlocks?: boolean;
  /** Optional override forcing the first generated establishment kind */
  preferredKind?: StableEstablishmentKind;
}): StableEstablishment[] {
  const {
    width,
    height,
    tiles,
    voidMask,
    floorTiles,
    platformOverlays,
    edgeStairs,
    blockedCells = [],
    spawnPoints = [],
    wallTheme = 'moss',
    wallThemes = null,
    floorThemes = null,
    maxCount = 2,
    allowBlocks = false,
    preferredKind,
  } = params;

  if (width < 15 || height < 13 || maxCount <= 0) return [];

  const seedNum = typeof params.seed === 'number' ? params.seed : hashStr(params.seed);
  const rng = createRng(seedNum);

  const blockedSet = new Set<string>();
  for (const p of blockedCells) blockedSet.add(`${p.x},${p.y}`);

  const spawns: GridPoint[] =
    spawnPoints.length > 0
      ? [...spawnPoints]
      : [
          { x: 1, y: 1 },
          { x: width - 2, y: 1 },
          { x: 1, y: height - 2 },
          { x: width - 2, y: height - 2 },
        ];

  // Decide establishment order deterministically with balanced variety:
  // harsh biomes lean abandoned (~75%), other biomes roll evenly (50/50) so single-stable maps produce both kinds.
  const firstKind: StableEstablishmentKind = (() => {
    if (preferredKind) return preferredKind;
    const isHarsh = wallTheme === 'volcanic' || wallTheme === 'obsidian' || wallTheme === 'ice';
    const abandonedChance = isHarsh ? 0.75 : 0.5;
    return rng() < abandonedChance ? 'abandoned_stable' : 'stable';
  })();
  const preferredOrder: StableEstablishmentKind[] =
    firstKind === 'abandoned_stable' ? ['abandoned_stable', 'stable'] : ['stable', 'abandoned_stable'];

  const sizeCandidates: Array<{ w: number; h: number }> =
    width >= 20 && height >= 16
      ? [
          { w: 7, h: 6 },
          { w: 6, h: 5 },
        ]
      : [{ w: 6, h: 5 }];

  const establishments: StableEstablishment[] = [];
  const usedRects: Array<{ x: number; y: number; w: number; h: number }> = [];

  for (let i = 0; i < Math.min(maxCount, preferredOrder.length); i++) {
    const kind = preferredOrder[i];
    let placed: StableEstablishment | null = null;

    for (const size of sizeCandidates) {
      if (placed) break;
      const candidateCoords: GridPoint[] = [];
      for (let cy = 2; cy <= height - size.h - 3; cy++) {
        for (let cx = 2; cx <= width - size.w - 2; cx++) {
          candidateCoords.push({ x: cx, y: cy });
        }
      }
      // Score candidates so stables sit naturally in mid/outer flanks away from dead center boss arena & corners,
      // and strongly prefer clean terrain without Bordes terreno overlays inside the footprint.
      const centerX = width / 2;
      const centerY = height / 2;
      const countEdgeOverlays = (ox: number, oy: number): number => {
        if (!platformOverlays) return 0;
        let count = 0;
        for (let ry = oy; ry < oy + size.h; ry++) {
          for (let rx = ox; rx < ox + size.w; rx++) {
            const ok = platformOverlays[ry]?.[rx] ?? null;
            if (ok && isEdgeAutotileFamily(getOrthoFamilyFromKey(ok))) count += 1;
          }
        }
        return count;
      };
      const scoreByKey = new Map<string, number>();
      for (const c of candidateCoords) {
        const cx = c.x + size.w / 2;
        const cy = c.y + size.h / 2;
        const dist = Math.hypot(cx - centerX, cy - centerY);
        const idealDist = Math.min(width, height) * 0.28;
        const edgePenalty = countEdgeOverlays(c.x, c.y) * 200;
        scoreByKey.set(`${c.x},${c.y}`, Math.abs(dist - idealDist) + edgePenalty + (rng() - 0.5) * 3.5);
      }
      candidateCoords.sort((a, b) => (scoreByKey.get(`${a.x},${a.y}`) ?? 0) - (scoreByKey.get(`${b.x},${b.y}`) ?? 0));

      for (const cand of candidateCoords) {
        if (
          !canFootprintFit({
            x: cand.x,
            y: cand.y,
            w: size.w,
            h: size.h,
            width,
            height,
            tiles,
            voidMask,
            floorTiles,
            platformOverlays,
            edgeStairs,
            blockedSet,
            spawns,
            usedRects,
            minSpacing: 3,
            allowBlocks,
          })
        ) {
          continue;
        }
        const id = `${kind}_${i}_${cand.x}_${cand.y}`;
        const localBiome = resolveStableLocalBiome(
          { x: cand.x, y: cand.y, width: size.w, height: size.h },
          wallThemes,
          floorThemes,
          wallTheme
        );
        const built =
          kind === 'stable'
            ? buildIntactStable({
                id,
                x: cand.x,
                y: cand.y,
                w: size.w,
                h: size.h,
                biome: localBiome,
                rng,
                width,
                height,
                tiles,
                voidMask,
                floorTiles,
                platformOverlays,
              })
            : buildAbandonedStable({
                id,
                x: cand.x,
                y: cand.y,
                w: size.w,
                h: size.h,
                biome: localBiome,
                rng,
                width,
                height,
                tiles,
                voidMask,
                floorTiles,
                platformOverlays,
              });

        if (verifyStableAccessibility(built)) {
          placed = built;
          break;
        }
      }
    }

    if (placed) {
      establishments.push(placed);
      usedRects.push({ x: placed.x, y: placed.y, w: placed.width, h: placed.height });
    }
  }

  return establishments;
}

/**
 * Paints real autotile dirt/cobble path connectors into floorTiles along each
 * establishment's entrance apron & pathTiles, refreshing orthogonal neighbors
 * so paths blend seamlessly with surrounding terrain.
 */
export function applyStableConnectorPathsToFloors(params: {
  stables: readonly StableEstablishment[];
  floorTiles: (AnyFloorTileKey | null)[][];
  platformOverlays?: (OrthoTileKey | null)[][];
  tiles: readonly (readonly TileType[])[];
  voidMask?: readonly (readonly boolean[])[];
}): void {
  const { stables, floorTiles, platformOverlays, tiles, voidMask } = params;
  const height = floorTiles.length;
  const width = floorTiles[0]?.length ?? 0;
  if (height === 0 || width === 0 || stables.length === 0) return;

  const updatedCoords: GridPoint[] = [];
  const clearedEdgeCoords: GridPoint[] = [];

  for (const est of stables) {
    const interiorSet = new Set<string>();
    const paintCells: GridPoint[] = [];
    // Paint clean ground under the corral interior & entrance apron
    for (let ry = est.y; ry < est.y + est.height; ry++) {
      for (let rx = est.x; rx < est.x + est.width; rx++) {
        paintCells.push({ x: rx, y: ry });
        interiorSet.add(`${rx},${ry}`);
      }
    }
    for (const pt of est.pathTiles) paintCells.push(pt);

    for (const pt of paintCells) {
      if (pt.x <= 0 || pt.y <= 0 || pt.x >= width - 1 || pt.y >= height - 1) continue;
      if (voidMask?.[pt.y]?.[pt.x]) continue;
      if (tiles[pt.y]?.[pt.x] === TileType.WALL) continue;
      const fk = floorTiles[pt.y]?.[pt.x] ?? null;
      const ok = platformOverlays?.[pt.y]?.[pt.x] ?? null;
      if (isHazardousFloorKey(fk, ok) || isBridgeFloorKey(ok) || isBridgeFloorKey(fk) || isAnyStairsFloorKey(ok) || isAnyStairsFloorKey(fk)) continue;

      // Never allow Bordes terreno overlays (edgeDirt/edgeStone/edgeRim/edgeTerrace) inside a stable footprint
      if (platformOverlays && interiorSet.has(`${pt.x},${pt.y}`) && ok) {
        const overlayFam = getOrthoFamilyFromKey(ok);
        if (isEdgeAutotileFamily(overlayFam)) {
          platformOverlays[pt.y][pt.x] = null;
          clearedEdgeCoords.push(pt);
        }
      }

      floorTiles[pt.y][pt.x] = 'pathDirt_15';
      updatedCoords.push(pt);
    }
  }

  // Re-resolve blob masks for painted dirt cells & their 1-tile ring so edges blend smoothly
  const touched = new Set<string>();
  for (const pt of updatedCoords) {
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const nx = pt.x + dx;
        const ny = pt.y + dy;
        if (nx > 0 && ny > 0 && nx < width - 1 && ny < height - 1) {
          touched.add(`${nx},${ny}`);
        }
      }
    }
  }

  const isDirtAt = (x: number, y: number): boolean => {
    if (x < 0 || y < 0 || x >= width || y >= height) return false;
    const fk = floorTiles[y]?.[x] ?? null;
    if (!fk) return false;
    const fam = getOrthoFamilyFromKey(fk);
    return fam === 'dirt';
  };

  for (const k of touched) {
    const [x, y] = k.split(',').map(Number);
    if (!isDirtAt(x, y)) continue;
    let mask = 0;
    if (isDirtAt(x, y - 1)) mask |= ORTHO_DIR_N;
    if (isDirtAt(x + 1, y)) mask |= ORTHO_DIR_E;
    if (isDirtAt(x, y + 1)) mask |= ORTHO_DIR_S;
    if (isDirtAt(x - 1, y)) mask |= ORTHO_DIR_W;
    const corners = computeOrthoCornerMask(mask, {
      northEast: isDirtAt(x + 1, y - 1),
      southEast: isDirtAt(x + 1, y + 1),
      southWest: isDirtAt(x - 1, y + 1),
      northWest: isDirtAt(x - 1, y - 1),
    });
    const resolved = resolveOrthoBlobAutotile('dirt', mask, corners, x, y);
    floorTiles[y][x] = resolved.key;
  }

  // Re-resolve any surviving Bordes terreno overlays bordering cleared stable cells so outer rims seal cleanly
  if (platformOverlays && clearedEdgeCoords.length > 0) {
    const touchedEdges = new Set<string>();
    for (const pt of clearedEdgeCoords) {
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nx = pt.x + dx;
          const ny = pt.y + dy;
          if (nx > 0 && ny > 0 && nx < width - 1 && ny < height - 1) {
            touchedEdges.add(`${nx},${ny}`);
          }
        }
      }
    }
    const connectsEdge = (srcFam: ReturnType<typeof getOrthoFamilyFromKey>, x: number, y: number): boolean => {
      if (!srcFam || x < 0 || y < 0 || x >= width || y >= height) return false;
      const ok = platformOverlays[y]?.[x] ?? null;
      if (!ok) return false;
      const nf = getOrthoFamilyFromKey(ok);
      return Boolean(nf && areOrthoFamiliesCompatible(srcFam, nf));
    };
    for (const k of touchedEdges) {
      const [x, y] = k.split(',').map(Number);
      const ok = platformOverlays[y]?.[x] ?? null;
      if (!ok) continue;
      const fam = getOrthoFamilyFromKey(ok);
      if (!fam || !isEdgeAutotileFamily(fam)) continue;
      let mask = 0;
      if (connectsEdge(fam, x, y - 1)) mask |= ORTHO_DIR_N;
      if (connectsEdge(fam, x + 1, y)) mask |= ORTHO_DIR_E;
      if (connectsEdge(fam, x, y + 1)) mask |= ORTHO_DIR_S;
      if (connectsEdge(fam, x - 1, y)) mask |= ORTHO_DIR_W;
      if (mask === 0) {
        platformOverlays[y][x] = null;
        continue;
      }
      const corners = computeOrthoCornerMask(mask, {
        northEast: connectsEdge(fam, x + 1, y - 1),
        southEast: connectsEdge(fam, x + 1, y + 1),
        southWest: connectsEdge(fam, x - 1, y + 1),
        northWest: connectsEdge(fam, x - 1, y - 1),
      });
      platformOverlays[y][x] = resolveOrthoBlobAutotile(fam, mask, corners, x, y).key;
    }
    // Prune any surviving edge tiles left isolated (mask === 0) after neighboring clears
    let pruned = true;
    while (pruned) {
      pruned = false;
      for (const k of touchedEdges) {
        const [x, y] = k.split(',').map(Number);
        const ok = platformOverlays[y]?.[x] ?? null;
        if (!ok) continue;
        const fam = getOrthoFamilyFromKey(ok);
        if (!fam || !isEdgeAutotileFamily(fam)) continue;
        const hasAny =
          connectsEdge(fam, x, y - 1) ||
          connectsEdge(fam, x + 1, y) ||
          connectsEdge(fam, x, y + 1) ||
          connectsEdge(fam, x - 1, y);
        if (!hasAny) {
          platformOverlays[y][x] = null;
          pruned = true;
        }
      }
    }
  }
}

export function createStablePropRuntimeStates(
  stables: readonly StableEstablishment[]
): Map<string, StablePropRuntimeState> {
  const states = new Map<string, StablePropRuntimeState>();
  for (const est of stables) {
    for (const p of est.props) {
      if (STABLE_PROP_DEFS[p.kind].layer !== 'low') continue;
      const key = `${p.gx},${p.gy}`;
      states.set(key, {
        key,
        gx: p.gx,
        gy: p.gy,
        kind: p.kind,
        damageState: 'intact',
        spanTilesX: p.spanTilesX,
        offsetYRatio: p.offsetYRatio,
      });
    }
  }
  return states;
}

export function getSolidStablePropKeys(
  states: ReadonlyMap<string, StablePropRuntimeState> | undefined
): Set<string> {
  const blocked = new Set<string>();
  if (!states) return blocked;
  for (const st of states.values()) {
    if (st.damageState === 'destroyed') continue;
    if (STABLE_PROP_DEFS[st.kind].solid) {
      blocked.add(st.key);
    }
  }
  return blocked;
}

export const ABANDONED_STABLE_LOOT_POOL: readonly PowerupId[] = [
  'BOMB_UP',
  'FIRE_UP',
  'SPEED_UP',
  'HEALTH_UP',
  'SHIELD_UP',
  'KICK',
  'GRAB',
  'VISION_UP',
  'BOMB_PACK_PIERCE',
  'BOMB_PACK_CRYO',
  'BOMB_PACK_CLUSTER',
  'BOMB_PACK_REMOTE',
];

export const ABANDONED_STABLE_EGG_POOL: readonly PowerupId[] = [
  'PET_EGG_AMBER',
  'PET_EGG_CRIMSON',
  'PET_EGG_CYAN',
  'PET_EGG_EMERALD',
];

const ABANDONED_LOOT_PROP_KINDS = new Set<StablePropKind>([
  'hay_bale_rotten',
  'feed_trough_broken',
  'tool_rack_abandoned',
  'saddle_stand_broken',
  'water_trough_dry',
]);

export function isAbandonedLootPropKind(kind: StablePropKind): boolean {
  return ABANDONED_LOOT_PROP_KINDS.has(kind);
}

/**
 * Transitions hit solid stable props from intact -> damaged counterpart -> destroyed
 * when struck by bomb blasts (zero improvised effects; swaps directly to broken sprites).
 */
export function reactStablePropsToBlast(
  states: Map<string, StablePropRuntimeState>,
  hitCells: readonly { gx: number; gy: number }[],
  outDestroyed?: Array<{ gx: number; gy: number; kind: StablePropKind }>
): boolean {
  let changed = false;
  for (const cell of hitCells) {
    const key = `${cell.gx},${cell.gy}`;
    const st = states.get(key);
    if (!st || st.damageState === 'destroyed') continue;
    const def = STABLE_PROP_DEFS[st.kind];
    if (!def.destructible) continue;
    if (st.damageState === 'intact' && def.destroyedRemnant) {
      st.kind = def.destroyedRemnant;
      st.damageState = 'damaged';
      changed = true;
    } else {
      const prevKind = st.kind;
      st.damageState = 'destroyed';
      outDestroyed?.push({ gx: st.gx, gy: st.gy, kind: prevKind });
      changed = true;
    }
  }
  return changed;
}

export function getAllStableReservedKeys(stables: readonly StableEstablishment[]): Set<string> {
  const set = new Set<string>();
  for (const est of stables) {
    for (const k of est.reservedKeys) set.add(k);
  }
  return set;
}

/**
 * Builds a single intact or abandoned stable establishment anchored at (x, y)
 * for manual placement in the Map Editor or targeted room placement.
 */
export function buildSingleStableEstablishment(params: {
  kind: StableEstablishmentKind;
  x: number;
  y: number;
  size?: 'large' | 'compact';
  biome: WallThemeId;
  width: number;
  height: number;
  tiles: readonly (readonly TileType[])[];
  voidMask?: readonly (readonly boolean[])[];
  floorTiles?: readonly (readonly (AnyFloorTileKey | null)[])[];
  platformOverlays?: readonly (readonly (OrthoTileKey | null)[])[];
  seed?: number | string;
}): StableEstablishment | null {
  const w = params.size === 'compact' ? 6 : 7;
  const h = params.size === 'compact' ? 5 : 6;
  if (params.x <= 0 || params.y <= 0 || params.x + w >= params.width || params.y + h >= params.height) {
    return null;
  }
  const seedNum =
    typeof params.seed === 'number'
      ? params.seed
      : hashStr(params.seed ?? `${params.kind}:${params.x},${params.y}:${params.biome}`);
  const rng = createRng(seedNum);
  const id = `${params.kind}_manual_${params.x}_${params.y}`;
  return params.kind === 'stable'
    ? buildIntactStable({
        id,
        x: params.x,
        y: params.y,
        w,
        h,
        biome: params.biome,
        rng,
        width: params.width,
        height: params.height,
        tiles: params.tiles,
        voidMask: params.voidMask,
        floorTiles: params.floorTiles,
        platformOverlays: params.platformOverlays,
      })
    : buildAbandonedStable({
        id,
        x: params.x,
        y: params.y,
        w,
        h,
        biome: params.biome,
        rng,
        width: params.width,
        height: params.height,
        tiles: params.tiles,
        voidMask: params.voidMask,
        floorTiles: params.floorTiles,
        platformOverlays: params.platformOverlays,
      });
}

export function sanitizeStables(
  raw: unknown,
  width: number,
  height: number,
  tiles: readonly (readonly TileType[])[],
  voidMask?: readonly (readonly boolean[])[]
): StableEstablishment[] | undefined {
  if (!Array.isArray(raw) || raw.length === 0) return undefined;
  const valid: StableEstablishment[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const o = item as Record<string, unknown>;
    const kind = o.kind;
    if (kind !== 'stable' && kind !== 'abandoned_stable') continue;
    const x = o.x;
    const y = o.y;
    const w = o.width;
    const h = o.height;
    if (
      typeof x !== 'number' ||
      typeof y !== 'number' ||
      typeof w !== 'number' ||
      typeof h !== 'number' ||
      !Number.isInteger(x) ||
      !Number.isInteger(y) ||
      !Number.isInteger(w) ||
      !Number.isInteger(h)
    ) {
      continue;
    }
    if (w < 6 || h < 5 || w > 8 || h > 7) continue;
    if (x <= 0 || y <= 0 || x + w >= width || y + h >= height) continue;
    let blocked = false;
    for (let ry = y; ry < y + h && !blocked; ry++) {
      for (let rx = x; rx < x + w; rx++) {
        if (tiles[ry]?.[rx] === TileType.WALL || voidMask?.[ry]?.[rx]) {
          blocked = true;
          break;
        }
      }
    }
    if (blocked) continue;
    const rawProps = Array.isArray(o.props) ? o.props : [];
    const props: StablePropPlacement[] = [];
    for (const p of rawProps) {
      if (!p || typeof p !== 'object') continue;
      const po = p as Record<string, unknown>;
      if (
        typeof po.gx === 'number' &&
        typeof po.gy === 'number' &&
        typeof po.kind === 'string' &&
        po.kind in STABLE_PROP_DEFS
      ) {
        props.push({
          gx: po.gx,
          gy: po.gy,
          kind: po.kind as StablePropKind,
          ...(typeof po.spanTilesX === 'number' ? { spanTilesX: po.spanTilesX } : {}),
          ...(typeof po.offsetYRatio === 'number' ? { offsetYRatio: po.offsetYRatio } : {}),
        });
      }
    }
    if (props.length === 0) continue;
    const biomeProps: StableBiomeDecorPlacement[] = Array.isArray(o.biomeProps)
      ? o.biomeProps
          .filter((bp): bp is StableBiomeDecorPlacement => {
            if (!bp || typeof bp !== 'object') return false;
            const bpo = bp as Record<string, unknown>;
            return (
              typeof bpo.gx === 'number' &&
              typeof bpo.gy === 'number' &&
              typeof bpo.kind === 'string' &&
              bpo.kind in MAP_PROPS_CATALOG
            );
          })
          .map((bp) => ({ gx: bp.gx, gy: bp.gy, kind: bp.kind }))
      : [];
    const mounts: StableMountPlacement[] = Array.isArray(o.mounts)
      ? o.mounts
          .filter(
            (m): m is StableMountPlacement =>
              Boolean(m) &&
              typeof m === 'object' &&
              typeof (m as Record<string, unknown>).gx === 'number' &&
              typeof (m as Record<string, unknown>).gy === 'number' &&
              typeof (m as Record<string, unknown>).variant === 'string' &&
              typeof (m as Record<string, unknown>).dir === 'string'
          )
          .map((m) => ({ gx: m.gx, gy: m.gy, variant: m.variant, dir: m.dir }))
      : [];
    const entranceTiles: GridPoint[] = Array.isArray(o.entranceTiles)
      ? o.entranceTiles.filter(
          (pt): pt is GridPoint =>
            Boolean(pt) &&
            typeof pt === 'object' &&
            typeof (pt as Record<string, unknown>).x === 'number' &&
            typeof (pt as Record<string, unknown>).y === 'number'
        )
      : [];
    const pathTiles: GridPoint[] = Array.isArray(o.pathTiles)
      ? o.pathTiles.filter(
          (pt): pt is GridPoint =>
            Boolean(pt) &&
            typeof pt === 'object' &&
            typeof (pt as Record<string, unknown>).x === 'number' &&
            typeof (pt as Record<string, unknown>).y === 'number'
        )
      : [];
    const reservedKeys: string[] = [];
    for (let ry = y; ry < y + h; ry++) {
      for (let rx = x; rx < x + w; rx++) reservedKeys.push(`${rx},${ry}`);
    }
    for (const pt of pathTiles) reservedKeys.push(`${pt.x},${pt.y}`);
    const rawBiome = o.biome;
    const biome =
      typeof rawBiome === 'string' && VALID_WALL_THEMES.has(rawBiome as WallThemeId)
        ? (rawBiome as WallThemeId)
        : undefined;
    valid.push({
      id: typeof o.id === 'string' && o.id.length > 0 ? o.id : `${kind}_${x}_${y}`,
      kind,
      ...(biome ? { biome } : {}),
      x,
      y,
      width: w,
      height: h,
      entranceTiles,
      pathTiles,
      props,
      biomeProps,
      mounts,
      reservedKeys,
    });
  }
  return valid.length > 0 ? valid : undefined;
}

export function sanitizeStableProps(
  raw: unknown,
  width: number,
  height: number,
  tiles: readonly (readonly TileType[])[],
  voidMask?: readonly (readonly boolean[])[]
): StablePropPlacement[] | undefined {
  if (!Array.isArray(raw) || raw.length === 0) return undefined;
    const dedup = new Map<string, StablePropPlacement>();
  for (const p of raw) {
    if (!p || typeof p !== 'object') continue;
    const po = p as Record<string, unknown>;
    const gx = po.gx;
    const gy = po.gy;
    const kind = po.kind;
    if (
      typeof gx !== 'number' ||
      typeof gy !== 'number' ||
      !Number.isInteger(gx) ||
      !Number.isInteger(gy) ||
      typeof kind !== 'string' ||
      !(kind in STABLE_PROP_DEFS)
    ) {
      continue;
    }
    const def = STABLE_PROP_DEFS[kind as StablePropKind];
    if (gx <= 0 || gy <= 0 || gx >= width - 1 || gy >= height - 1) continue;
    if (voidMask?.[gy]?.[gx]) continue;
    if (tiles[gy]?.[gx] === TileType.WALL || tiles[gy]?.[gx] === TileType.BLOCK) continue;
    dedup.set(`${gx},${gy}|${def.layer}`, {
      gx,
      gy,
      kind: kind as StablePropKind,
      ...(typeof po.offsetYRatio === 'number' && Number.isFinite(po.offsetYRatio)
        ? { offsetYRatio: po.offsetYRatio }
        : {}),
    });
  }
  if (dedup.size === 0) return undefined;
  return autoOrientStableFences(Array.from(dedup.values()), tiles);
}

