import { GridPoint, TileType, type WallThemeId } from './types';
type TileRotation = 0 | 1 | 2 | 3;
import {
  ORTHO_DIR_E,
  ORTHO_DIR_N,
  ORTHO_DIR_S,
  ORTHO_DIR_W,
  applyChannelBoundaryFlush,
  applyRoadBoundaryFlush,
  buildEffectiveEdgeGrid,
  computeOrthoCornerMask,
  computeOrthoMask,
  getOrthoFamilyFromKey,
  getThinBarrierClosedMaskAt,
  isBridgeFloorKey,
  isEdgeAutotileFamily,
  isHazardousFloorKey,
  isOutOfBoundsOrBlocked,
  isPlatformFamily,
  isPreservableEdgeKey,
  isSeparatedByTerrainEdge,
  isWoodStairsFloorKey,
  resolveOrthoBlobAutotile,
  type EdgeAutotileFamily,
  type OrthoAutotileFamily,
  type OrthoTileKey,
} from '../engine/orthogonalAutotileAtlas';
import { autoGenerateEdgeStairs } from './terrainBarriers';
import type { AnyFloorTileKey } from '../engine/floorSpriteRegistry';

export type MapGenerationStyle =
  | 'mixed'
  | 'terrace_garden'
  | 'oasis_bridges'
  | 'ruins'
  | 'classic';

export type MapShapePreset =
  | 'rect'
  | 'cross'
  | 'octagon'
  | 'diamond'
  | 'lShape'
  | 'tShape'
  | 'uShape'
  | 'ring'
  | 'hourglass'
  | 'twinHalls'
  | 'bastion'
  | 'clover'
  | 'steps';

export interface MapShapePresetMeta {
  id: MapShapePreset;
  label: string;
}

export const MAP_SHAPE_PRESETS: readonly MapShapePresetMeta[] = [
  { id: 'rect', label: 'Rectángulo' },
  { id: 'cross', label: 'Cruz' },
  { id: 'octagon', label: 'Octógono' },
  { id: 'diamond', label: 'Rombo' },
  { id: 'lShape', label: 'Forma L' },
  { id: 'tShape', label: 'Forma T' },
  { id: 'uShape', label: 'Forma U' },
  { id: 'ring', label: 'Anillo' },
  { id: 'hourglass', label: 'Reloj arena' },
  { id: 'twinHalls', label: 'Salas gemelas' },
  { id: 'bastion', label: 'Bastión' },
  { id: 'clover', label: 'Trébol' },
  { id: 'steps', label: 'Escalonado' },
] as const;

export interface MapGenerationStyleOption {
  readonly id: MapGenerationStyle;
  readonly label: string;
  readonly description: string;
}

export const MAP_GENERATION_STYLES: readonly MapGenerationStyleOption[] = [
  {
    id: 'mixed',
    label: 'Mixto',
    description: 'Combina terraza central, jardín de tierra, patio de piedra y canales con puentes.',
  },
  {
    id: 'terrace_garden',
    label: 'Terraza',
    description: 'Gran terraza de losas con escaleras de madera rodeada de senderos de tierra.',
  },
  {
    id: 'oasis_bridges',
    label: 'Oasis',
    description: 'Estanques y canales de agua/lava con puentes y bordes de piedra y tierra.',
  },
  {
    id: 'ruins',
    label: 'Ruinas',
    description: 'Patios de adoquines con muros bajos rotos que se funden con senderos naturales.',
  },
  {
    id: 'classic',
    label: 'Clásico',
    description: 'Un único estilo uniforme de suelo y caminos conectados.',
  },
];

export type HazardPocketKind = 'auto' | 'water' | 'lava' | 'mixed' | 'none';

export interface GenerateBiomeFloorOptions {
  hazardKind?: HazardPocketKind;
  spawnSafePoints?: readonly GridPoint[];
  isBoss?: boolean;
  railCoords?: ReadonlySet<string>;
  edgeStairs?: (number | null)[][];
  /** Coordinates reserved as flat dry open terrain (e.g., rural stables) free of raised borders, stairs, and hazard pockets. */
  reservedFlatKeys?: ReadonlySet<string>;
}

export interface CampaignStageBlueprint {
  width: number;
  height: number;
  shape: MapShapePreset;
  style: Exclude<MapGenerationStyle, 'classic'>;
  hazardKind: Exclude<HazardPocketKind, 'auto' | 'none'>;
}

export interface BiomeZoneSummary {
  readonly style: MapGenerationStyle;
  readonly floorFamilies: readonly OrthoAutotileFamily[];
  readonly edgeFamilies: readonly EdgeAutotileFamily[];
  readonly landmarkCount: number;
  readonly connectorCount: number;
}

export interface GeneratedFloorLayersResult {
  floorTiles: (AnyFloorTileKey | null)[][];
  floorRotations: TileRotation[][];
  platformOverlays: (OrthoTileKey | null)[][];
  edgeStairs?: (number | null)[][];
  summary: BiomeZoneSummary;
}

type Rng = () => number;

export function hashSeed(seedInput?: string | number): number {
  if (seedInput === undefined) {
    return (Math.floor(Math.random() * 0xffffffff) ^ Date.now()) >>> 0;
  }
  const str = String(seedInput);
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function createSeededRng(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Generates a boolean void cutout mask for any of the 13 supported map silhouettes.
 * `true` means the cell is cut away (empty abyss outside the playable map).
 */
export function createShapeVoidMask(
  shape: MapShapePreset,
  width: number,
  height: number
): boolean[][] {
  const mask = Array.from({ length: height }, () => Array.from({ length: width }, () => false));
  if (shape === 'rect') return mask;

  const cx = (width - 1) / 2;
  const cy = (height - 1) / 2;
  const rx = Math.max(1, width / 2);
  const ry = Math.max(1, height / 2);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let outside = false;

      if (shape === 'cross') {
        const cutW = Math.max(3, Math.floor(width * 0.24));
        const cutH = Math.max(3, Math.floor(height * 0.24));
        const inLeft = x < cutW;
        const inRight = x >= width - cutW;
        const inTop = y < cutH;
        const inBottom = y >= height - cutH;
        outside = (inLeft || inRight) && (inTop || inBottom);
      } else if (shape === 'octagon') {
        const cut = Math.max(3, Math.floor(Math.min(width, height) * 0.24));
        const dTL = x + y;
        const dTR = width - 1 - x + y;
        const dBL = x + (height - 1 - y);
        const dBR = width - 1 - x + (height - 1 - y);
        outside = dTL < cut || dTR < cut || dBL < cut || dBR < cut;
      } else if (shape === 'diamond') {
        const dxFlat = Math.max(0, Math.abs(x - cx) - 1.5);
        const dyFlat = Math.max(0, Math.abs(y - cy) - 1.5);
        outside =
          dxFlat / Math.max(1, rx - 1.5) + dyFlat / Math.max(1, ry - 1.5) > 1.01;
      } else if (shape === 'lShape') {
        const cutX = Math.floor(width * 0.48);
        const cutY = Math.floor(height * 0.48);
        outside = x >= cutX && y < cutY;
      } else if (shape === 'tShape') {
        const stemCutX = Math.max(3, Math.floor(width * 0.26));
        const topBarH = Math.max(6, Math.floor(height * 0.42));
        outside = y >= topBarH && (x < stemCutX || x >= width - stemCutX);
      } else if (shape === 'uShape') {
        const bayLeft = Math.floor(width * 0.28);
        const bayRight = Math.ceil(width * 0.72);
        const bayDepth = Math.floor(height * 0.56);
        outside = y < bayDepth && x >= bayLeft && x < bayRight;
      } else if (shape === 'ring') {
        const innerX = Math.floor(width * 0.34);
        const innerRight = Math.ceil(width * 0.66);
        const innerY = Math.floor(height * 0.34);
        const innerBottom = Math.ceil(height * 0.66);
        outside = x >= innerX && x < innerRight && y >= innerY && y < innerBottom;
      } else if (shape === 'hourglass') {
        const waistNorm = Math.abs(y - cy) / Math.max(1, height / 2);
        const indent = Math.max(0, Math.floor((1 - waistNorm * 1.18) * (width * 0.22)));
        outside = indent >= 3 && (x < indent || x >= width - indent);
      } else if (shape === 'twinHalls') {
        const midLeft = Math.floor(width * 0.36);
        const midRight = Math.ceil(width * 0.64);
        const bridgeHalf = Math.max(3, Math.floor(height * 0.2));
        outside = x >= midLeft && x < midRight && Math.abs(y - cy) > bridgeHalf;
      } else if (shape === 'bastion') {
        const notchW = Math.max(3, Math.floor(width * 0.14));
        const notchH = Math.max(3, Math.floor(height * 0.14));
        const midBandX = Math.abs(x - cx) < Math.max(2, Math.floor(width * 0.18));
        const midBandY = Math.abs(y - cy) < Math.max(2, Math.floor(height * 0.18));
        outside =
          (midBandX && (y < notchH || y >= height - notchH)) ||
          (midBandY && (x < notchW || x >= width - notchW));
      } else if (shape === 'clover') {
        const nx = (x - cx) / Math.max(1, rx - 0.5);
        const ny = (y - cy) / Math.max(1, ry - 0.5);
        const lobeDist = (lx: number, ly: number) => Math.hypot(nx - lx, ny - ly);
        const minLobe = Math.min(
          lobeDist(-0.42, -0.42),
          lobeDist(0.42, -0.42),
          lobeDist(-0.42, 0.42),
          lobeDist(0.42, 0.42)
        );
        outside = minLobe > 0.66;
      } else if (shape === 'steps') {
        const cutW1 = Math.max(3, Math.floor(width * 0.24));
        const cutH1 = Math.max(3, Math.floor(height * 0.22));
        const cutW2 = Math.max(3, Math.floor(width * 0.14));
        const cutH2 = Math.max(3, Math.floor(height * 0.4));
        const tlStep = (x < cutW1 && y < cutH1) || (x < cutW2 && y < cutH2);
        const brStep =
          (x >= width - cutW1 && y >= height - cutH1) ||
          (x >= width - cutW2 && y >= height - cutH2);
        outside = tlStep || brStep;
      }

      mask[y][x] = outside;
    }
  }

  return mask;
}

/**
 * Wraps active non-void boundary cells (including edges adjacent to carved void cutouts)
 * in solid walls (`TileType.WALL`) so carved islands stay sealed.
 */
export function sealVoidPerimeterWalls(
  tiles: TileType[][],
  voidMask: readonly (readonly boolean[])[]
): void {
  const height = tiles.length;
  const width = tiles[0]?.length ?? 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (voidMask[y]?.[x]) {
        tiles[y][x] = TileType.WALL;
        continue;
      }
      if (x === 0 || y === 0 || x === width - 1 || y === height - 1) {
        tiles[y][x] = TileType.WALL;
        continue;
      }
      const touchesVoid =
        Boolean(voidMask[y - 1]?.[x]) ||
        Boolean(voidMask[y + 1]?.[x]) ||
        Boolean(voidMask[y]?.[x - 1]) ||
        Boolean(voidMask[y]?.[x + 1]);
      if (touchesVoid) {
        tiles[y][x] = TileType.WALL;
      }
    }
  }
}

/**
 * Picks 4 walkable interior spawn cells nearest the 4 map quadrants, respecting
 * non-rectangular `voidMask` cutouts and never touching void seams directly.
 */
export function computeShapeAwareCornerSpawns(
  tiles: readonly (readonly TileType[])[],
  voidMask?: readonly (readonly boolean[])[]
): GridPoint[] {
  const height = tiles.length;
  const width = tiles[0]?.length ?? 0;
  const corners: GridPoint[] = [
    { x: 1, y: 1 },
    { x: Math.max(1, width - 2), y: 1 },
    { x: 1, y: Math.max(1, height - 2) },
    { x: Math.max(1, width - 2), y: Math.max(1, height - 2) },
  ];
  const hasCutouts = Boolean(voidMask?.some((row) => row.some(Boolean)));
  if (!hasCutouts) return corners;

  const isVoidAt = (x: number, y: number): boolean => Boolean(voidMask?.[y]?.[x]);
  const isInteriorValid = (x: number, y: number): boolean => {
    if (x <= 0 || y <= 0 || x >= width - 1 || y >= height - 1) return false;
    if (isVoidAt(x, y) || tiles[y]?.[x] === TileType.WALL) return false;
    // Prefer cells buffered inside perimeter wall rather than directly touching void
    return !(
      isVoidAt(x - 1, y) ||
      isVoidAt(x + 1, y) ||
      isVoidAt(x, y - 1) ||
      isVoidAt(x, y + 1)
    );
  };

  const countOpen = (x: number, y: number): number => {
    let c = 0;
    if (tiles[y]?.[x + 1] !== TileType.WALL && !isVoidAt(x + 1, y)) c += 1;
    if (tiles[y]?.[x - 1] !== TileType.WALL && !isVoidAt(x - 1, y)) c += 1;
    if (tiles[y + 1]?.[x] !== TileType.WALL && !isVoidAt(x, y + 1)) c += 1;
    if (tiles[y - 1]?.[x] !== TileType.WALL && !isVoidAt(x, y - 1)) c += 1;
    return c;
  };

  const picked = new Set<string>();
  return corners.map((corner) => {
    if (isInteriorValid(corner.x, corner.y) && !picked.has(`${corner.x},${corner.y}`) && countOpen(corner.x, corner.y) >= 2) {
      picked.add(`${corner.x},${corner.y}`);
      return corner;
    }

    let best: GridPoint | null = null;
    let bestScore = Infinity;
    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        if (!isInteriorValid(x, y)) continue;
        const k = `${x},${y}`;
        if (picked.has(k)) continue;
        const exits = countOpen(x, y);
        const distSq = (x - corner.x) * (x - corner.x) + (y - corner.y) * (y - corner.y);
        const penalty = exits >= 2 ? 0 : exits === 1 ? 60 : 500;
        const score = distSq + penalty;
        if (score < bestScore) {
          bestScore = score;
          best = { x, y };
        }
      }
    }

    const chosen = best ?? corner;
    picked.add(`${chosen.x},${chosen.y}`);
    return chosen;
  });
}

const CAMPAIGN_DIMENSIONS_NORMAL: readonly { width: number; height: number }[] = [
  { width: 23, height: 19 },
  { width: 25, height: 19 },
  { width: 21, height: 19 },
  { width: 27, height: 21 },
  { width: 23, height: 21 },
  { width: 25, height: 23 },
  { width: 29, height: 21 },
  { width: 27, height: 23 },
] as const;

const CAMPAIGN_DIMENSIONS_BOSS: readonly { width: number; height: number }[] = [
  { width: 25, height: 21 },
  { width: 27, height: 21 },
  { width: 29, height: 23 },
  { width: 27, height: 23 },
] as const;

const CAMPAIGN_SHAPES_NORMAL: readonly MapShapePreset[] = [
  'rect',
  'octagon',
  'cross',
  'hourglass',
  'lShape',
  'diamond',
  'twinHalls',
  'tShape',
  'bastion',
  'uShape',
  'clover',
  'steps',
  'ring',
] as const;

// Boss arenas spawn the Boss at center -> avoid 'ring' which cuts out center
const CAMPAIGN_SHAPES_BOSS: readonly MapShapePreset[] = [
  'rect',
  'octagon',
  'cross',
  'diamond',
  'hourglass',
  'bastion',
  'clover',
  'lShape',
] as const;

/**
 * Deterministic blueprint for campaign levels so unsaved levels vary in dimensions,
 * silhouette cutouts (`voidMask`), floor styles, and water/lava hazard themes.
 */
export function resolveCampaignStageBlueprint(
  seed: string,
  level: number,
  isBoss: boolean,
  wallTheme?: WallThemeId
): CampaignStageBlueprint {
  const safeLevel = Math.max(1, Math.floor(level));
  const h = hashSeed(`${seed}|blueprint:${safeLevel}|${isBoss ? 'boss' : 'stage'}`);

  const dimPool = isBoss ? CAMPAIGN_DIMENSIONS_BOSS : CAMPAIGN_DIMENSIONS_NORMAL;
  const dim =
    safeLevel === 1 && !isBoss
      ? { width: 23, height: 19 }
      : dimPool[(safeLevel - 1 + (h % dimPool.length)) % dimPool.length] ?? dimPool[0];

  const shapePool = isBoss ? CAMPAIGN_SHAPES_BOSS : CAMPAIGN_SHAPES_NORMAL;
  let shape: MapShapePreset;
  if (safeLevel === 1 && !isBoss) {
    shape = 'octagon';
  } else {
    shape = shapePool[(safeLevel - 1 + ((h >>> 4) % shapePool.length)) % shapePool.length] ?? 'rect';
  }

  const styles: readonly Exclude<MapGenerationStyle, 'classic'>[] = [
    'mixed',
    'terrace_garden',
    'oasis_bridges',
    'ruins',
  ];
  let style: Exclude<MapGenerationStyle, 'classic'>;
  if (safeLevel === 1) {
    style = 'mixed';
  } else if (wallTheme === 'coral' || wallTheme === 'ice') {
    style = (h & 1) === 0 ? 'oasis_bridges' : 'mixed';
  } else if (wallTheme === 'volcanic' || wallTheme === 'obsidian') {
    style = (h & 1) === 0 ? 'ruins' : 'oasis_bridges';
  } else if (wallTheme === 'moss') {
    style = (h & 1) === 0 ? 'terrace_garden' : 'mixed';
  } else {
    style = styles[(safeLevel + (h >>> 8)) % styles.length] ?? 'mixed';
  }

  let hazardKind: Exclude<HazardPocketKind, 'auto' | 'none'> = 'water';
  if (wallTheme === 'volcanic' || wallTheme === 'obsidian') {
    hazardKind = 'lava';
  }

  return {
    width: dim.width,
    height: dim.height,
    shape,
    style,
    hazardKind,
  };
}

/** Deterministic smooth value noise in [0, 1] used to curve zone edges organically. */
function hash2D(x: number, y: number, seed: number): number {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(seed, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function smoothNoise2D(x: number, y: number, seed: number, scale = 3.2): number {
  const sx = x / scale;
  const sy = y / scale;
  const ix = Math.floor(sx);
  const iy = Math.floor(sy);
  const fx = sx - ix;
  const fy = sy - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  const a = hash2D(ix, iy, seed);
  const b = hash2D(ix + 1, iy, seed);
  const c = hash2D(ix, iy + 1, seed);
  const d = hash2D(ix + 1, iy + 1, seed);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}

function inBounds(x: number, y: number, width: number, height: number): boolean {
  return x >= 0 && y >= 0 && x < width && y < height;
}

function isVoid(voidMask: readonly (readonly boolean[])[], x: number, y: number): boolean {
  return Boolean(voidMask[y]?.[x]);
}

function baseFillForFamily(family: OrthoAutotileFamily, x: number, y: number): OrthoTileKey {
  if (family === 'dirt') return (x + y) % 2 === 0 ? 'pathFill_0' : 'pathFill_4';
  if (family === 'cobble') return (x + y) % 2 === 0 ? 'pathFill_1' : 'pathFill_6';
  if (family === 'paving') return (x + y) % 2 === 0 ? 'pathFill_8' : 'pathFill_7';
  if (family === 'water') return 'pathFill_2';
  if (family === 'lava') return 'pathFill_11';
  return (x + y) % 2 === 0 ? 'pathFill_1' : 'pathFill_6';
}

/**
 * Selects a curated central set of even/even pillars that can be safely omitted
 * when generating structured walls, creating true open plazas/terraces/courtyards
 * so wide autotiles and Bordes terreno structures read clearly.
 */
export function getLandmarkCourtyardPillars(
  width: number,
  height: number,
  style: MapGenerationStyle,
  seed: number
): Set<string> {
  const open = new Set<string>();
  if (style === 'classic' || width < 14 || height < 14) return open;

  const rng = createSeededRng(seed ^ 0x51a7c3);
  const centerX = Math.floor(width / 2);
  const centerY = Math.floor(height / 2);

  // Snap to nearest even interior pillar coordinate safely away from spawn corners (x,y >= 4)
  const snapEven = (v: number, max: number) => {
    const clamped = Math.max(4, Math.min(max - 5, v));
    return clamped % 2 === 0 ? clamped : clamped - 1;
  };

  const cx = snapEven(centerX, width);
  const cy = snapEven(centerY, height);
  open.add(`${cx},${cy}`);

  if (width >= 20 && height >= 18) {
    if (style === 'terrace_garden' || style === 'mixed') {
      const horiz = rng() < 0.65;
      if (horiz && cx + 2 < width - 4) {
        open.add(`${cx + 2},${cy}`);
      } else if (cy + 2 < height - 4) {
        open.add(`${cx},${cy + 2}`);
      }
    } else if (style === 'oasis_bridges') {
      if (cx - 2 >= 4) open.add(`${cx - 2},${cy}`);
      if (cx + 2 < width - 4) open.add(`${cx + 2},${cy}`);
    } else if (style === 'ruins') {
      const ox = rng() < 0.5 ? -2 : 2;
      const oy = rng() < 0.5 ? -2 : 2;
      if (cx + ox >= 4 && cx + ox < width - 4) open.add(`${cx + ox},${cy}`);
      if (cy + oy >= 4 && cy + oy < height - 4 && rng() < 0.55) open.add(`${cx},${cy + oy}`);
    }

    // Open 2-3 wing clearings ("terrenos abiertos") in free quadrants for plazas & water/lava divider pockets
    const wingTargets: Array<[number, number]> =
      style === 'terrace_garden' || style === 'ruins'
        ? [
            [Math.round(width * 0.28), Math.round(height * 0.72)],
            [Math.round(width * 0.72), Math.round(height * 0.28)],
            [Math.round(width * 0.5), Math.round(height * 0.26)],
          ]
        : [
            [Math.round(width * 0.28), Math.round(height * 0.28)],
            [Math.round(width * 0.72), Math.round(height * 0.72)],
            [Math.round(width * 0.5), Math.round(height * 0.74)],
          ];

    for (const [wxRaw, wyRaw] of wingTargets) {
      const wx = snapEven(wxRaw, width);
      const wy = snapEven(wyRaw, height);
      open.add(`${wx},${wy}`);
      if (style === 'oasis_bridges' || rng() < 0.55) {
        const shiftX = wx + (wx < cx ? 2 : -2);
        if (shiftX >= 4 && shiftX < width - 4) {
          open.add(`${shiftX},${wy}`);
        }
      }
    }

    // Scale extra balanced courtyards proportionally on large / colossal maps
    if (width >= 34 || height >= 30) {
      const cols = Math.max(2, Math.min(8, Math.round(width / 16)));
      const rows = Math.max(2, Math.min(8, Math.round(height / 14)));
      for (let gy = 0; gy < rows; gy += 1) {
        for (let gx = 0; gx < cols; gx += 1) {
          const pxRaw = Math.round(((gx + 0.5) / cols) * (width - 8)) + 4;
          const pyRaw = Math.round(((gy + 0.5) / rows) * (height - 8)) + 4;
          const px = snapEven(pxRaw, width);
          const py = snapEven(pyRaw, height);
          open.add(`${px},${py}`);
          if (rng() < 0.7 && px + 2 < width - 4) open.add(`${px + 2},${py}`);
          if (rng() < 0.45 && py + 2 < height - 4) open.add(`${px},${py + 2}`);
        }
      }
    }
  }

  return open;
}

type CellKind =
  | 'dirt'
  | 'cobble'
  | 'paving'
  | 'water'
  | 'lava'
  | 'terrace';

interface OverlaySpec {
  family: EdgeAutotileFamily | 'woodStairs' | 'stairs' | 'bridge';
  /** Optional explicit open axis/port mask (for doorway ramps and hazard bridges). */
  requiredPorts?: number;
}

/**
 * Checks whether all currently walkable tiles (non-void, non-WALL, and non-unbridged-hazard)
 * form a single biconnected graph with >= 2 neighbors at every node (zero traps/chokepoints).
 */
function checkWalkableMaskBiconnected(
  width: number,
  height: number,
  isWalkable: (x: number, y: number) => boolean
): boolean {
  let startX = -1;
  let startY = -1;
  let totalWalkable = 0;

  for (let y = 1; y < height - 1; y += 1) {
    for (let x = 1; x < width - 1; x += 1) {
      if (!isWalkable(x, y)) continue;
      totalWalkable += 1;
      if (startX === -1) {
        startX = x;
        startY = y;
      }
      // Every walkable cell must retain at least 2 walkable exits (no dead-end pockets)
      let deg = 0;
      if (isWalkable(x + 1, y)) deg += 1;
      if (isWalkable(x - 1, y)) deg += 1;
      if (isWalkable(x, y + 1)) deg += 1;
      if (isWalkable(x, y - 1)) deg += 1;
      if (deg < 2) return false;
    }
  }

  if (totalWalkable === 0 || startX === -1) return false;

  const totalCells = width * height;
  const disc = new Int32Array(totalCells);
  const low = new Int32Array(totalCells);
  const parent = new Int32Array(totalCells).fill(-1);
  let timer = 0;
  let visitedCount = 0;
  let foundArticulation = false;

  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ];

  const dfs = (ux: number, uy: number): void => {
    if (foundArticulation) return;
    const u = uy * width + ux;
    timer += 1;
    disc[u] = timer;
    low[u] = timer;
    visitedCount += 1;
    let children = 0;

    for (const [dx, dy] of dirs) {
      const vx = ux + dx;
      const vy = uy + dy;
      if (vx <= 0 || vy <= 0 || vx >= width - 1 || vy >= height - 1) continue;
      if (!isWalkable(vx, vy)) continue;

      const v = vy * width + vx;
      if (disc[v] === 0) {
        children += 1;
        parent[v] = u;
        dfs(vx, vy);
        if (foundArticulation) return;
        low[u] = Math.min(low[u], low[v]);

        if (parent[u] === -1 && children > 1) {
          foundArticulation = true;
          return;
        }
        if (parent[u] !== -1 && low[v] >= disc[u]) {
          foundArticulation = true;
          return;
        }
      } else if (v !== parent[u]) {
        low[u] = Math.min(low[u], disc[v]);
      }
    }
  };

  dfs(startX, startY);
  return !foundArticulation && visitedCount === totalWalkable;
}

/**
 * Generates multi-zone floors, organic autotile transitions, compatible 47-tile
 * Bordes terreno structures (`edgeTerrace`, `edgeRim`, `edgeStone`, `edgeDirt`),
 * room-connecting stairs/paths, AND small varied-size non-walkable water/lava divider pockets.
 */
export function generateBiomeFloorLayers(
  tiles: readonly (readonly TileType[])[],
  voidMask: readonly (readonly boolean[])[],
  styleInput: MapGenerationStyle = 'mixed',
  seedInput?: string | number,
  options: GenerateBiomeFloorOptions = {}
): GeneratedFloorLayersResult {
  const height = tiles.length;
  const width = tiles[0]?.length ?? 0;
  const seed = hashSeed(seedInput);
  const rng = createSeededRng(seed);

  const floorTiles: (AnyFloorTileKey | null)[][] = Array.from({ length: height }, () =>
    Array.from({ length: width }, () => null)
  );
  const floorRotations: TileRotation[][] = Array.from({ length: height }, () =>
    Array.from({ length: width }, () => 0 as TileRotation)
  );
  const platformOverlays: (OrthoTileKey | null)[][] = Array.from({ length: height }, () =>
    Array.from({ length: width }, () => null)
  );

  // Classic uniform mode preserves single-family wide blob behavior (walkable land families only)
  if (styleInput === 'classic') {
    const families: OrthoAutotileFamily[] = ['dirt', 'cobble', 'paving'];
    const fam =
      typeof seedInput === 'number'
        ? families[Math.abs(Math.floor(seedInput)) % families.length] ?? 'dirt'
        : families[Math.floor(rng() * families.length)] ?? 'dirt';
    const isOpen = (x: number, y: number) =>
      inBounds(x, y, width, height) && !isVoid(voidMask, x, y) && tiles[y][x] !== TileType.WALL;
    const isWallBlocked = (nx: number, ny: number): boolean => tiles[ny]?.[nx] === TileType.WALL;
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        if (isVoid(voidMask, x, y)) continue;
        if (tiles[y][x] === TileType.WALL) {
          floorTiles[y][x] = baseFillForFamily(fam, x, y);
        } else {
          const rawCard = computeOrthoMask({
            north: isOpen(x, y - 1),
            east: isOpen(x + 1, y),
            south: isOpen(x, y + 1),
            west: isOpen(x - 1, y),
          });
          const card = applyRoadBoundaryFlush(rawCard, x, y, width, height, isWallBlocked, 0);
          const corners = computeOrthoCornerMask(card, {
            northEast: isOpen(x + 1, y - 1),
            southEast: isOpen(x + 1, y + 1),
            southWest: isOpen(x - 1, y + 1),
            northWest: isOpen(x - 1, y - 1),
          });
          const res = resolveOrthoBlobAutotile(fam, card, corners, x, y);
          floorTiles[y][x] = res.key;
          floorRotations[y][x] = res.rotation;
        }
      }
    }
    return {
      floorTiles,
      floorRotations,
      platformOverlays,
      summary: {
        style: 'classic',
        floorFamilies: [fam],
        edgeFamilies: [],
        landmarkCount: 0,
        connectorCount: 0,
      },
    };
  }

  const centerX = (width - 1) / 2;
  const centerY = (height - 1) / 2;
  const minDim = Math.min(width, height);
  const cxInt = Math.floor(width / 2);
  const cyInt = Math.floor(height / 2);

  const zoneGrid: CellKind[][] = Array.from({ length: height }, () =>
    Array.from({ length: width }, () => 'dirt' as CellKind)
  );
  const overlayIntent: (OverlaySpec | null)[][] = Array.from({ length: height }, () =>
    Array.from({ length: width }, () => null)
  );

  // Step 1: Assign distinct walkable land districts per quadrant (no giant swamp/lava sheets!)
  const wingTemplates: CellKind[] =
    styleInput === 'terrace_garden'
      ? ['dirt', 'dirt', 'cobble', 'dirt']
      : styleInput === 'oasis_bridges'
        ? ['dirt', 'cobble', 'paving', 'dirt']
        : styleInput === 'ruins'
          ? ['cobble', 'dirt', 'cobble', 'paving']
          : ['dirt', 'cobble', 'paving', 'dirt'];

  const wings = [...wingTemplates];
  for (let i = wings.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = wings[i];
    wings[i] = wings[j];
    wings[j] = tmp;
  }

  const wingCenters = [
    { x: Math.round(width * 0.22), y: Math.round(height * 0.24), kind: wings[0] },
    { x: Math.round(width * 0.78), y: Math.round(height * 0.24), kind: wings[1] },
    { x: Math.round(width * 0.22), y: Math.round(height * 0.76), kind: wings[2] },
    { x: Math.round(width * 0.78), y: Math.round(height * 0.76), kind: wings[3] },
  ];

  const hubRx = Math.max(2, Math.min(5, Math.round(width * (styleInput === 'terrace_garden' ? 0.21 : 0.18))));
  const hubRy = Math.max(2, Math.min(4, Math.round(height * (styleInput === 'terrace_garden' ? 0.2 : 0.17))));

  const landmarkSet = new Set<string>();
  const usedEdgeFamilies = new Set<EdgeAutotileFamily>();
  const usedFloorFamilies = new Set<OrthoAutotileFamily>();
  let landmarkCount = 0;
  let connectorCount = 0;

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (isVoid(voidMask, x, y)) continue;
      const wobbleX = (smoothNoise2D(x, y, seed + 11, 3.6) - 0.5) * 4.2;
      const wobbleY = (smoothNoise2D(x, y, seed + 29, 3.6) - 0.5) * 4.2;
      let bestKind: CellKind = 'dirt';
      let bestDist = Infinity;
      for (const wc of wingCenters) {
        const dx = x + wobbleX - wc.x;
        const dy = y + wobbleY - wc.y;
        const d = dx * dx + dy * dy;
        if (d < bestDist) {
          bestDist = d;
          bestKind = wc.kind;
        }
      }
      zoneGrid[y][x] = bestKind;
    }
  }

  // Step 2: Carve central landmark plaza & framing border (skips voided center on 'ring' maps)
  const hubKind: CellKind =
    styleInput === 'terrace_garden'
      ? 'terrace'
      : styleInput === 'oasis_bridges'
        ? 'paving'
        : styleInput === 'ruins'
          ? 'cobble'
          : rng() < 0.5
            ? 'terrace'
            : 'paving';

  const hubEdgeFamily: EdgeAutotileFamily =
    hubKind === 'terrace'
      ? 'edgeTerrace'
      : styleInput === 'ruins'
        ? 'edgeStone'
        : 'edgeRim';

  const isCellActiveOpen = (x: number, y: number): boolean =>
    inBounds(x, y, width, height) && !isVoid(voidMask, x, y) && tiles[y][x] !== TileType.WALL;

  /**
   * Prunes 1-tile-wide corridors, jagged spurs, and void-hugging Swiss-cheese rings so
   * generated `edge*` plateaus always form solid >=2x2 courtyards.
   */
  const pruneLandmarkCells = (rawSet: ReadonlySet<string>): GridPoint[] => {
    const kept = new Set(rawSet);
    const isWallSurroundedByKept = (wx: number, wy: number): boolean => {
      if (!inBounds(wx, wy, width, height) || isVoid(voidMask, wx, wy)) return false;
      if (tiles[wy][wx] !== TileType.WALL) return false;
      const n = kept.has(`${wx},${wy - 1}`);
      const e = kept.has(`${wx + 1},${wy}`);
      const s = kept.has(`${wx},${wy + 1}`);
      const w = kept.has(`${wx - 1},${wy}`);
      const cnt = (n ? 1 : 0) + (e ? 1 : 0) + (s ? 1 : 0) + (w ? 1 : 0);
      return cnt >= 3 || (n && s) || (e && w);
    };
    const isSolidSupportCell = (x: number, y: number): boolean => {
      if (!inBounds(x, y, width, height) || isVoid(voidMask, x, y)) return false;
      return kept.has(`${x},${y}`) || isWallSurroundedByKept(x, y);
    };
    let changed = true;
    while (changed) {
      changed = false;
      for (const k of [...kept]) {
        const [cx, cy] = k.split(',').map(Number);
        let inSolidBlock = false;
        for (const [ox, oy] of [
          [-1, -1],
          [0, -1],
          [-1, 0],
          [0, 0],
        ] as const) {
          const x0 = cx + ox;
          const y0 = cy + oy;
          let openCount = 0;
          let allNonVoidSupport = true;
          for (const [dx, dy] of [
            [0, 0],
            [1, 0],
            [0, 1],
            [1, 1],
          ] as const) {
            const px = x0 + dx;
            const py = y0 + dy;
            if (!isSolidSupportCell(px, py)) {
              allNonVoidSupport = false;
              break;
            }
            if (kept.has(`${px},${py}`)) openCount += 1;
          }
          if (allNonVoidSupport && openCount >= 3) {
            inSolidBlock = true;
            break;
          }
        }
        if (!inSolidBlock) {
          kept.delete(k);
          changed = true;
        }
      }
    }
    return [...kept].map((k) => {
      const [x, y] = k.split(',').map(Number);
      return { x, y };
    });
  };

  const rawHubSet = new Set<string>();
  for (let y = cyInt - hubRy; y <= cyInt + hubRy; y += 1) {
    for (let x = cxInt - hubRx; x <= cxInt + hubRx; x += 1) {
      if (!isCellActiveOpen(x, y)) continue;
      if (options.reservedFlatKeys?.has(`${x},${y}`)) continue;
      const cornerDist = Math.abs(x - cxInt) === hubRx && Math.abs(y - cyInt) === hubRy;
      if (cornerDist && minDim >= 18) continue;
      rawHubSet.add(`${x},${y}`);
    }
  }
  const hubCells = pruneLandmarkCells(rawHubSet);
  if (hubCells.length >= 4) {
    for (const cell of hubCells) {
      zoneGrid[cell.y][cell.x] = hubKind;
      overlayIntent[cell.y][cell.x] = { family: hubEdgeFamily };
      landmarkSet.add(`${cell.x},${cell.y}`);
    }
    usedEdgeFamilies.add(hubEdgeFamily);
    landmarkCount += 1;
  }

  // Step 3: Place 1-2 secondary structural alcoves/rooms aligned with cleared wing plazas
  const landmarkGroups: Array<Array<{ x: number; y: number }>> = [];
  if (hubCells.length >= 4) landmarkGroups.push(hubCells);

  const addSecondaryLandmark = (
    ox: number,
    oy: number,
    rx: number,
    ry: number,
    base: CellKind,
    edgeFam: EdgeAutotileFamily
  ) => {
    const searchRx = Math.max(2, rx);
    const searchRy = Math.max(2, ry);
    const candSet = new Set<string>();
    for (let y = oy - searchRy; y <= oy + searchRy; y += 1) {
      for (let x = ox - searchRx; x <= ox + searchRx; x += 1) {
        if (x <= 1 || y <= 1 || x >= width - 2 || y >= height - 2) continue;
        if (!isCellActiveOpen(x, y)) continue;
        if (options.reservedFlatKeys?.has(`${x},${y}`)) continue;
        if (overlayIntent[y][x] !== null) continue;
        const distHubX = Math.abs(x - cxInt) - hubRx;
        const distHubY = Math.abs(y - cyInt) - hubRy;
        if (Math.max(distHubX, distHubY) < 2) continue;
        candSet.add(`${x},${y}`);
      }
    }
    const solidCells = pruneLandmarkCells(candSet);
    const solidSet = new Set(solidCells.map((c) => `${c.x},${c.y}`));
    const visited = new Set<string>();
    let bestComp: Array<{ x: number; y: number }> = [];
    for (const c of solidCells) {
      const ck = `${c.x},${c.y}`;
      if (visited.has(ck)) continue;
      const comp: Array<{ x: number; y: number }> = [];
      const queue: Array<{ x: number; y: number }> = [c];
      visited.add(ck);
      while (queue.length > 0) {
        const cur = queue.shift()!;
        comp.push(cur);
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = cur.x + dx;
          const ny = cur.y + dy;
          const nk = `${nx},${ny}`;
          if (solidSet.has(nk) && !visited.has(nk)) {
            visited.add(nk);
            queue.push({ x: nx, y: ny });
          }
        }
      }
      if (comp.length >= 4 && comp.length > bestComp.length) {
        bestComp = comp;
      }
    }
    if (bestComp.length >= 4) {
      for (const cell of bestComp) {
        zoneGrid[cell.y][cell.x] = base;
        overlayIntent[cell.y][cell.x] = { family: edgeFam };
        landmarkSet.add(`${cell.x},${cell.y}`);
      }
      landmarkGroups.push(bestComp);
      usedEdgeFamilies.add(edgeFam);
      landmarkCount += 1;
    }
  };

  if (minDim >= 16) {
    const subRx = Math.max(2, Math.min(3, Math.floor(width * 0.1)));
    const subRy = Math.max(2, Math.min(3, Math.floor(height * 0.1)));

    if (styleInput === 'mixed') {
      addSecondaryLandmark(Math.round(width * 0.28), Math.round(height * 0.28), subRx, subRy, 'dirt', 'edgeDirt');
      addSecondaryLandmark(Math.round(width * 0.72), Math.round(height * 0.72), subRx, subRy, 'cobble', 'edgeStone');
    } else if (styleInput === 'terrace_garden') {
      addSecondaryLandmark(Math.round(width * 0.28), Math.round(height * 0.72), subRx, subRy, 'dirt', 'edgeDirt');
      addSecondaryLandmark(Math.round(width * 0.72), Math.round(height * 0.28), subRx, subRy, 'cobble', 'edgeRim');
    } else if (styleInput === 'oasis_bridges') {
      addSecondaryLandmark(Math.round(width * 0.28), Math.round(height * 0.28), subRx, subRy, 'paving', 'edgeStone');
      addSecondaryLandmark(Math.round(width * 0.72), Math.round(height * 0.72), subRx, subRy, 'cobble', 'edgeDirt');
    } else if (styleInput === 'ruins') {
      addSecondaryLandmark(Math.round(width * 0.28), Math.round(height * 0.72), subRx, subRy, 'cobble', 'edgeTerrace');
      addSecondaryLandmark(Math.round(width * 0.72), Math.round(height * 0.28), subRx, subRy, 'paving', 'edgeStone');
    }
  }

  // Step 4: Place straight axial doorway stair ramps & cobble runners connecting courtyard borders to hallways
  const doorwayFamily: 'woodStairs' | 'stairs' =
    styleInput === 'ruins'
      ? 'stairs'
      : styleInput === 'terrace_garden'
        ? 'woodStairs'
        : rng() < 0.62
          ? 'woodStairs'
          : 'stairs';

  const cardinalDirs: Array<[number, number]> = [
    [0, -1],
    [1, 0],
    [0, 1],
    [-1, 0],
  ];
  const placedDoorways: GridPoint[] = [];

  for (const group of landmarkGroups) {
    const groupSet = new Set(group.map((c) => `${c.x},${c.y}`));
    let groupDoorways = 0;
    for (const [dx, dy] of cardinalDirs) {
      if (groupDoorways >= 2 && group !== hubCells) break;
      const axisMask = dx !== 0 ? ORTHO_DIR_E | ORTHO_DIR_W : ORTHO_DIR_N | ORTHO_DIR_S;
      // Pick the centered straight-edge candidate on this facing side of the plateau
      const candidates: GridPoint[] = [];
      for (const c of group) {
        const nx = c.x + dx;
        const ny = c.y + dy;
        const ox = nx + dx;
        const oy = ny + dy;
        if (groupSet.has(`${nx},${ny}`)) continue;
        if (!isCellActiveOpen(nx, ny) || !isCellActiveOpen(ox, oy)) continue;
        if (options.reservedFlatKeys?.has(`${nx},${ny}`)) continue;
        if (overlayIntent[ny][nx] !== null) continue;
        // Require straight plateau flank on at least one lateral side and clear ramp flanks outside
        const hasFlankIn =
          groupSet.has(`${c.x + dy},${c.y + dx}`) || groupSet.has(`${c.x - dy},${c.y - dx}`);
        if (!hasFlankIn) continue;
        if (
          (inBounds(nx + dy, ny + dx, width, height) && overlayIntent[ny + dx][nx + dy] !== null) ||
          (inBounds(nx - dy, ny - dx, width, height) && overlayIntent[ny - dx][nx - dy] !== null)
        ) {
          continue;
        }
        if (placedDoorways.some((d) => Math.abs(d.x - nx) + Math.abs(d.y - ny) < 3)) {
          continue;
        }
        candidates.push({ x: nx, y: ny });
      }
      if (candidates.length === 0) continue;
      candidates.sort((a, b) => (dx !== 0 ? a.y - b.y : a.x - b.x));
      const picked = candidates[Math.floor(candidates.length / 2)];
      overlayIntent[picked.y][picked.x] = {
        family: doorwayFamily,
        requiredPorts: axisMask,
      };
      placedDoorways.push(picked);
      connectorCount += 1;
      groupDoorways += 1;
      // Paint a short cobble walkway runner outward from the doorway stair ramp
      let rx = picked.x + dx;
      let ry = picked.y + dy;
      for (let step = 0; step < 3; step += 1) {
        if (!isCellActiveOpen(rx, ry)) break;
        if (zoneGrid[ry][rx] === 'dirt') zoneGrid[ry][rx] = 'cobble';
        rx += dx;
        ry += dy;
      }
    }

    // Mobility guarantee: every raised terrain plateau must expose at least 2 distinct
    // doorway stair exits into walkable ground so players & bots never get trapped.
    if (groupDoorways < 2) {
      for (const [dx, dy] of cardinalDirs) {
        if (groupDoorways >= 2) break;
        const axisMask = dx !== 0 ? ORTHO_DIR_E | ORTHO_DIR_W : ORTHO_DIR_N | ORTHO_DIR_S;
        const fallbackCandidates: GridPoint[] = [];
        for (const c of group) {
          const nx = c.x + dx;
          const ny = c.y + dy;
          const ox = nx + dx;
          const oy = ny + dy;
          if (groupSet.has(`${nx},${ny}`)) continue;
          if (!isCellActiveOpen(nx, ny) || !isCellActiveOpen(ox, oy)) continue;
          if (options.reservedFlatKeys?.has(`${nx},${ny}`)) continue;
          if (overlayIntent[ny][nx] !== null) continue;
          if (placedDoorways.some((d) => Math.abs(d.x - nx) + Math.abs(d.y - ny) < 2)) continue;
          fallbackCandidates.push({ x: nx, y: ny });
        }
        if (fallbackCandidates.length === 0) continue;
        fallbackCandidates.sort((a, b) => (dx !== 0 ? a.y - b.y : a.x - b.x));
        const picked = fallbackCandidates[Math.floor(fallbackCandidates.length / 2)];
        overlayIntent[picked.y][picked.x] = {
          family: doorwayFamily,
          requiredPorts: axisMask,
        };
        placedDoorways.push(picked);
        connectorCount += 1;
        groupDoorways += 1;
        let rx = picked.x + dx;
        let ry = picked.y + dy;
        for (let step = 0; step < 2; step += 1) {
          if (!isCellActiveOpen(rx, ry)) break;
          if (zoneGrid[ry][rx] === 'dirt') zoneGrid[ry][rx] = 'cobble';
          rx += dx;
          ry += dy;
        }
      }
    }

    // Safety fallback: if a plateau still has fewer than 2 open doorway exits, demote it
    // back to flat walkable floor so terrain borders never create an inescapable pocket.
    if (groupDoorways < 2) {
      for (const c of group) {
        const cur = overlayIntent[c.y]?.[c.x];
        if (cur && isEdgeAutotileFamily(cur.family)) {
          overlayIntent[c.y][c.x] = null;
          landmarkSet.delete(`${c.x},${c.y}`);
        }
      }
      landmarkCount = Math.max(0, landmarkCount - 1);
    }
  }

  // Reserve doorway stair tiles and their immediate landing aprons from hazard carving
  const doorwayApronSet = new Set<string>();
  for (const d of placedDoorways) {
    doorwayApronSet.add(`${d.x},${d.y}`);
    for (const [dx, dy] of cardinalDirs) {
      const ax = d.x + dx;
      const ay = d.y + dy;
      if (isCellActiveOpen(ax, ay)) {
        doorwayApronSet.add(`${ax},${ay}`);
      }
    }
  }

  // Step 5: Carve SMALL varied-size non-walkable water & lava divider pockets
  // across open terrain, preserving 100% biconnected walkable routes (+ optional bridge crossings).
  const rawHazardOpt = options.hazardKind ?? 'auto';
  const effectiveHazard: Exclude<HazardPocketKind, 'auto'> =
    rawHazardOpt !== 'auto'
      ? rawHazardOpt
      : styleInput === 'ruins'
        ? (rng() < 0.45 ? 'lava' : 'water')
        : 'water';

  if (effectiveHazard !== 'none') {
    const spawnList = options.spawnSafePoints && options.spawnSafePoints.length > 0
      ? options.spawnSafePoints
      : computeShapeAwareCornerSpawns(tiles, voidMask);

    const isReservedHazardAvoid = (x: number, y: number): boolean => {
      if (!isCellActiveOpen(x, y)) return true;
      if (x <= 1 || y <= 1 || x >= width - 2 || y >= height - 2) return true;
      if (overlayIntent[y][x] !== null || landmarkSet.has(`${x},${y}`)) return true;
      if (doorwayApronSet.has(`${x},${y}`)) return true;
      if (options.railCoords?.has(`${x},${y}`)) return true;
      if (options.reservedFlatKeys?.has(`${x},${y}`)) return true;
      if (options.isBoss && Math.abs(x - cxInt) <= 3 && Math.abs(y - cyInt) <= 3) return true;
      return spawnList.some((sp) => Math.abs(sp.x - x) + Math.abs(sp.y - y) <= 2);
    };

    const isWalkableWithCurrentHazards = (x: number, y: number): boolean => {
      if (!isCellActiveOpen(x, y)) return false;
      const k = zoneGrid[y][x];
      if ((k === 'water' || k === 'lava') && overlayIntent[y][x] === null) return false;
      return true;
    };

    const initiallyBiconnected = checkWalkableMaskBiconnected(width, height, isWalkableWithCurrentHazards);

    // Gather candidate seed locations across open non-reserved floor cells
    const seedCells: Array<{ x: number; y: number }> = [];
    for (let y = 2; y < height - 2; y += 1) {
      for (let x = 2; x < width - 2; x += 1) {
        if (!isReservedHazardAvoid(x, y)) {
          seedCells.push({ x, y });
        }
      }
    }
    for (let i = seedCells.length - 1; i > 0; i -= 1) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = seedCells[i];
      seedCells[i] = seedCells[j];
      seedCells[j] = tmp;
    }

    const areaFactor = Math.max(1, (width * height) / 420);
    const targetPockets =
      styleInput === 'oasis_bridges'
        ? Math.round(5 * areaFactor)
        : styleInput === 'terrace_garden'
          ? Math.round(3 * areaFactor)
          : Math.round(4 * areaFactor);

    const committedPockets: Array<{ cells: GridPoint[]; kind: 'water' | 'lava' }> = [];
    const pocketMinDist = 4;

    for (const origin of seedCells) {
      if (committedPockets.length >= targetPockets) break;
      if (isReservedHazardAvoid(origin.x, origin.y)) continue;
      if (zoneGrid[origin.y][origin.x] === 'water' || zoneGrid[origin.y][origin.x] === 'lava') continue;
      const tooClose = committedPockets.some((p) =>
        p.cells.some((c) => Math.abs(c.x - origin.x) + Math.abs(c.y - origin.y) < pocketMinDist)
      );
      if (tooClose) continue;

      const pocketKind: 'water' | 'lava' =
        effectiveHazard === 'mixed'
          ? (committedPockets.length % 2 === 0 ? 'water' : 'lava')
          : effectiveHazard;

      // Vary pocket size cleanly between small 2-tile pools, 3-4 tile strips, and compact 5-tile dividers
      const targetLen = 2 + Math.floor(rng() * 4);
      const pocketCells: GridPoint[] = [];
      const savedPrevKinds: CellKind[] = [];

      const tryCommitCell = (cx: number, cy: number): boolean => {
        if (isReservedHazardAvoid(cx, cy)) return false;
        if (zoneGrid[cy][cx] === 'water' || zoneGrid[cy][cx] === 'lava') return false;
        const prev = zoneGrid[cy][cx];
        zoneGrid[cy][cx] = pocketKind;

        // Do not introduce a connectivity trap or articulation point
        if (initiallyBiconnected && !checkWalkableMaskBiconnected(width, height, isWalkableWithCurrentHazards)) {
          zoneGrid[cy][cx] = prev;
          return false;
        }
        pocketCells.push({ x: cx, y: cy });
        savedPrevKinds.push(prev);
        return true;
      };

      if (!tryCommitCell(origin.x, origin.y)) continue;

      // Grow organically (either a channel strip or compact 2x2 / L-shaped divider pool)
      const preferLinear = rng() < 0.55;
      const prefDir = cardinalDirs[Math.floor(rng() * cardinalDirs.length)];
      for (let step = 1; step < targetLen; step += 1) {
        const anchor = pocketCells[preferLinear ? pocketCells.length - 1 : Math.floor(rng() * pocketCells.length)];
        const dirsOrder = preferLinear
          ? [prefDir, ...cardinalDirs]
          : [...cardinalDirs].sort(() => rng() - 0.5);
        let grew = false;
        for (const [dx, dy] of dirsOrder) {
          const nx = anchor.x + dx;
          const ny = anchor.y + dy;
          if (committedPockets.some((p) => p.cells.some((c) => Math.abs(c.x - nx) + Math.abs(c.y - ny) <= 1))) {
            continue;
          }
          if (tryCommitCell(nx, ny)) {
            grew = true;
            break;
          }
        }
        if (!grew) break;
      }

      if (pocketCells.length >= 2) {
        committedPockets.push({ cells: pocketCells, kind: pocketKind });
        // Optionally place 1 clean bridge across a 4+ tile divider channel without splitting into 1-tile specks or dead ends
        if (
          pocketCells.length >= 4 &&
          (styleInput === 'oasis_bridges' || rng() < 0.5)
        ) {
          for (const candidateMid of [
            pocketCells[Math.floor(pocketCells.length / 2)],
            ...pocketCells,
          ]) {
            const canBridgeH =
              isWalkableWithCurrentHazards(candidateMid.x - 1, candidateMid.y) &&
              isWalkableWithCurrentHazards(candidateMid.x + 1, candidateMid.y) &&
              !isWalkableWithCurrentHazards(candidateMid.x, candidateMid.y - 1) &&
              !isWalkableWithCurrentHazards(candidateMid.x, candidateMid.y + 1);
            const canBridgeV =
              isWalkableWithCurrentHazards(candidateMid.x, candidateMid.y - 1) &&
              isWalkableWithCurrentHazards(candidateMid.x, candidateMid.y + 1) &&
              !isWalkableWithCurrentHazards(candidateMid.x - 1, candidateMid.y) &&
              !isWalkableWithCurrentHazards(candidateMid.x + 1, candidateMid.y);
            if (!canBridgeH && !canBridgeV) continue;

            // Check that unbridged cells in this pocket keep >= 2 tiles per connected sub-component
            const remKeys = new Set(
              pocketCells
                .filter((c) => c.x !== candidateMid.x || c.y !== candidateMid.y)
                .map((c) => `${c.x},${c.y}`)
            );
            const seenRem = new Set<string>();
            let hasTinySpeck = false;
            for (const rk of remKeys) {
              if (seenRem.has(rk)) continue;
              const [rx, ry] = rk.split(',').map(Number);
              const q: GridPoint[] = [{ x: rx, y: ry }];
              seenRem.add(rk);
              let compSz = 0;
              while (q.length > 0) {
                const cur = q.shift()!;
                compSz += 1;
                for (const [dx, dy] of cardinalDirs) {
                  const nk = `${cur.x + dx},${cur.y + dy}`;
                  if (remKeys.has(nk) && !seenRem.has(nk)) {
                    seenRem.add(nk);
                    q.push({ x: cur.x + dx, y: cur.y + dy });
                  }
                }
              }
              if (compSz < 2) {
                hasTinySpeck = true;
                break;
              }
            }
            if (hasTinySpeck) continue;

            overlayIntent[candidateMid.y][candidateMid.x] = {
              family: pocketKind === 'lava' ? 'stairs' : 'bridge',
              requiredPorts: canBridgeH ? ORTHO_DIR_E | ORTHO_DIR_W : ORTHO_DIR_N | ORTHO_DIR_S,
            };
            if (
              initiallyBiconnected &&
              !checkWalkableMaskBiconnected(width, height, isWalkableWithCurrentHazards)
            ) {
              overlayIntent[candidateMid.y][candidateMid.x] = null;
              continue;
            }
            connectorCount += 1;
            break;
          }
        }
      } else {
        // Revert lonely 1-tile dot so pockets look intentional (2-5 tiles)
        for (let idx = 0; idx < pocketCells.length; idx += 1) {
          zoneGrid[pocketCells[idx].y][pocketCells[idx].x] = savedPrevKinds[idx];
        }
      }
    }
  }

  // Step 5.5: Clear overlayIntent on walls/voids and prune orphan specks before base-floor & edge resolution
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (!isCellActiveOpen(x, y)) {
        overlayIntent[y][x] = null;
      }
    }
  }
  const hasOverlayNeighbor = (x: number, y: number): boolean =>
    (inBounds(x, y - 1, width, height) && overlayIntent[y - 1][x] !== null) ||
    (inBounds(x + 1, y, width, height) && overlayIntent[y][x + 1] !== null) ||
    (inBounds(x, y + 1, width, height) && overlayIntent[y + 1][x] !== null) ||
    (inBounds(x - 1, y, width, height) && overlayIntent[y][x - 1] !== null);

  const hasSameEdgeFamilyNeighbor = (x: number, y: number, fam: EdgeAutotileFamily): boolean =>
    (inBounds(x, y - 1, width, height) && overlayIntent[y - 1][x]?.family === fam) ||
    (inBounds(x + 1, y, width, height) && overlayIntent[y][x + 1]?.family === fam) ||
    (inBounds(x, y + 1, width, height) && overlayIntent[y + 1][x]?.family === fam) ||
    (inBounds(x - 1, y, width, height) && overlayIntent[y][x - 1]?.family === fam);

  let prunedOrphan = true;
  while (prunedOrphan) {
    prunedOrphan = false;
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const intent = overlayIntent[y][x];
        if (!intent) continue;
        if (isEdgeAutotileFamily(intent.family) && !hasSameEdgeFamilyNeighbor(x, y, intent.family)) {
          overlayIntent[y][x] = null;
          landmarkSet.delete(`${x},${y}`);
          prunedOrphan = true;
          continue;
        }
        if (
          !hasOverlayNeighbor(x, y) &&
          !intent.requiredPorts &&
          zoneGrid[y][x] !== 'water' &&
          zoneGrid[y][x] !== 'lava'
        ) {
          overlayIntent[y][x] = null;
          prunedOrphan = true;
        }
      }
    }
  }

  const isEmbeddedWallInEdges = (wx: number, wy: number): boolean => {
    if (!inBounds(wx, wy, width, height) || isVoid(voidMask, wx, wy)) return false;
    if (tiles[wy][wx] !== TileType.WALL) return false;
    const isAdjEdge = (ax: number, ay: number): boolean => {
      if (!isCellActiveOpen(ax, ay)) return false;
      const adj = overlayIntent[ay][ax];
      return Boolean(adj && isEdgeAutotileFamily(adj.family));
    };
    const hasN = isAdjEdge(wx, wy - 1);
    const hasE = isAdjEdge(wx + 1, wy);
    const hasS = isAdjEdge(wx, wy + 1);
    const hasW = isAdjEdge(wx - 1, wy);
    const adjEdge = (hasN ? 1 : 0) + (hasE ? 1 : 0) + (hasS ? 1 : 0) + (hasW ? 1 : 0);
    return adjEdge >= 3 || (hasN && hasS) || (hasE && hasW);
  };

  // Step 5.8: Smooth isolated 1-tile land islands and buffer direct non-overlay dirt<->paving cuts with cobble
  const isLandKind = (k: CellKind): k is 'dirt' | 'cobble' | 'paving' =>
    k === 'dirt' || k === 'cobble' || k === 'paving';

  const edgeFamAt = (tx: number, ty: number): EdgeAutotileFamily | null => {
    if (!inBounds(tx, ty, width, height)) return null;
    const it = overlayIntent[ty]?.[tx];
    return it && isEdgeAutotileFamily(it.family) ? it.family : null;
  };

  const crossesTerrainEdge = (
    ax: number,
    ay: number,
    bx: number,
    by: number,
    allowStairConnection = false
  ): boolean => {
    const dx = bx - ax;
    const dy = by - ay;
    const bit =
      dy < 0 ? ORTHO_DIR_N : dx > 0 ? ORTHO_DIR_E : dy > 0 ? ORTHO_DIR_S : ORTHO_DIR_W;
    const opp =
      bit === ORTHO_DIR_N
        ? ORTHO_DIR_S
        : bit === ORTHO_DIR_E
          ? ORTHO_DIR_W
          : bit === ORTHO_DIR_S
            ? ORTHO_DIR_N
            : ORTHO_DIR_E;
    const ia = inBounds(ax, ay, width, height) ? overlayIntent[ay][ax] : null;
    const ib = inBounds(bx, by, width, height) ? overlayIntent[by][bx] : null;

    if (ia && isPlatformFamily(ia.family) && ia.requiredPorts !== undefined && (ia.requiredPorts & bit) === 0) {
      return true;
    }
    if (ib && isPlatformFamily(ib.family) && ib.requiredPorts !== undefined && (ib.requiredPorts & opp) === 0) {
      return true;
    }

    const fa = edgeFamAt(ax, ay);
    const fb = edgeFamAt(bx, by);
    if ((fa !== null) !== (fb !== null)) {
      if (allowStairConnection) {
        if (ia && isPlatformFamily(ia.family) && (!ia.requiredPorts || (ia.requiredPorts & bit) !== 0)) {
          return false;
        }
        if (ib && isPlatformFamily(ib.family) && (!ib.requiredPorts || (ib.requiredPorts & opp) !== 0)) {
          return false;
        }
      }
      return true;
    }
    return false;
  };

  const smoothIsolatedLandIslands = (protectBridgeCobble: boolean): void => {
    for (let pass = 0; pass < 3; pass += 1) {
      const nextChanges: Array<{ x: number; y: number; kind: CellKind }> = [];
      for (let y = 0; y < height; y += 1) {
        for (let x = 0; x < width; x += 1) {
          if (!isCellActiveOpen(x, y)) continue;
          if (overlayIntent[y][x] !== null || landmarkSet.has(`${x},${y}`)) continue;
          const cur = zoneGrid[y][x];
          if (!isLandKind(cur)) continue;

          const counts: Record<'dirt' | 'cobble' | 'paving', number> = { dirt: 0, cobble: 0, paving: 0 };
          let adjOpenDirt = 0;
          let adjOpenPaving = 0;
          for (const [dx, dy] of cardinalDirs) {
            const nx = x + dx;
            const ny = y + dy;
            if (!isCellActiveOpen(nx, ny)) continue;
            if (crossesTerrainEdge(x, y, nx, ny, false)) continue;
            const nk = zoneGrid[ny][nx];
            if (isLandKind(nk)) counts[nk] += 1;
            if (overlayIntent[ny][nx] === null && !landmarkSet.has(`${nx},${ny}`)) {
              if (nk === 'dirt') adjOpenDirt += 1;
              if (nk === 'paving') adjOpenPaving += 1;
            }
          }
          const totalLand = counts.dirt + counts.cobble + counts.paving;
          if (totalLand === 0 || counts[cur] > 0) continue;

          // Keep a single cobble threshold tile when it actively buffers non-overlay dirt and paving
          if (protectBridgeCobble && cur === 'cobble' && adjOpenDirt > 0 && adjOpenPaving > 0) {
            continue;
          }

          // Snap lone 1-tile land island to the majority adjacent land surface
          let replacement: 'dirt' | 'cobble' | 'paving' = cur;
          let bestCount = -1;
          for (const cand of ['cobble', 'dirt', 'paving'] as const) {
            if (counts[cand] > bestCount) {
              bestCount = counts[cand];
              replacement = cand;
            }
          }
          // Avoid creating a fresh direct non-overlay dirt<->paving seam during smoothing
          if (
            protectBridgeCobble &&
            ((replacement === 'dirt' && adjOpenPaving > 0) ||
              (replacement === 'paving' && adjOpenDirt > 0))
          ) {
            replacement = 'cobble';
          }
          if (replacement !== cur) {
            nextChanges.push({ x, y, kind: replacement });
          }
        }
      }
      if (nextChanges.length === 0) break;
      for (const ch of nextChanges) {
        zoneGrid[ch.y][ch.x] = ch.kind;
      }
    }
  };

  smoothIsolatedLandIslands(false);

  // Buffer direct non-overlay dirt<->paving boundaries with a transitional cobble strip
  // when generated freely so paths graduate dirt -> cobble -> paving naturally.
  const dirtPavingBuffers: Array<{ x: number; y: number }> = [];
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (!isCellActiveOpen(x, y)) continue;
      if (overlayIntent[y][x] !== null || landmarkSet.has(`${x},${y}`)) continue;
      if (zoneGrid[y][x] !== 'dirt') continue;
      const touchesOpenPaving = cardinalDirs.some(([dx, dy]) => {
        const nx = x + dx;
        const ny = y + dy;
        return (
          isCellActiveOpen(nx, ny) &&
          !crossesTerrainEdge(x, y, nx, ny, false) &&
          overlayIntent[ny][nx] === null &&
          !landmarkSet.has(`${nx},${ny}`) &&
          zoneGrid[ny][nx] === 'paving'
        );
      });
      if (touchesOpenPaving) {
        dirtPavingBuffers.push({ x, y });
      }
    }
  }
  for (const pt of dirtPavingBuffers) {
    zoneGrid[pt.y][pt.x] = 'cobble';
  }

  // Re-smooth any 1-tile dirt/cobble islands stranded by the cobble buffer pass
  smoothIsolatedLandIslands(true);

  // Step 6: Resolve all 47-tile overlays (`edgeTerrace`, `edgeRim`, `edgeStone`, `edgeDirt`, `stairs`, `woodStairs`, `bridge`)
  // BEFORE base floor tiles so floor paths & crossing stairs respect every curb and railing as thin walls.
  const connectsOverlay = (srcIntent: OverlaySpec, nx: number, ny: number, bit: number): boolean => {
    const oppBit =
      bit === ORTHO_DIR_N
        ? ORTHO_DIR_S
        : bit === ORTHO_DIR_E
          ? ORTHO_DIR_W
          : bit === ORTHO_DIR_S
            ? ORTHO_DIR_N
            : ORTHO_DIR_E;
    if (isEdgeAutotileFamily(srcIntent.family)) {
      if (isEmbeddedWallInEdges(nx, ny)) return true;
      if (!isCellActiveOpen(nx, ny)) return false;
      const nIntent = overlayIntent[ny][nx];
      if (!nIntent) return false;
      if (nIntent.requiredPorts !== undefined) {
        return (nIntent.requiredPorts & oppBit) !== 0;
      }
      return true;
    }
    if (srcIntent.requiredPorts !== undefined) {
      return (srcIntent.requiredPorts & bit) !== 0 && isCellActiveOpen(nx, ny);
    }
    return isCellActiveOpen(nx, ny) && overlayIntent[ny][nx] !== null;
  };

  const connectsDiagOverlay = (srcIntent: OverlaySpec, tx: number, ty: number): boolean => {
    if (isEdgeAutotileFamily(srcIntent.family)) {
      if (isEmbeddedWallInEdges(tx, ty)) return true;
      return isCellActiveOpen(tx, ty) && overlayIntent[ty][tx] !== null && isEdgeAutotileFamily(overlayIntent[ty][tx]!.family);
    }
    return isCellActiveOpen(tx, ty) && overlayIntent[ty][tx] !== null && isPlatformFamily(overlayIntent[ty][tx]!.family);
  };

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const intent = overlayIntent[y][x];
      if (!intent) continue;
      if (!isCellActiveOpen(x, y)) continue;

      const card = computeOrthoMask({
        north: connectsOverlay(intent, x, y - 1, ORTHO_DIR_N),
        east: connectsOverlay(intent, x + 1, y, ORTHO_DIR_E),
        south: connectsOverlay(intent, x, y + 1, ORTHO_DIR_S),
        west: connectsOverlay(intent, x - 1, y, ORTHO_DIR_W),
      });
      if (card === 0 && intent.family !== 'bridge') {
        continue;
      }
      const corners = computeOrthoCornerMask(card, {
        northEast: connectsDiagOverlay(intent, x + 1, y - 1),
        southEast: connectsDiagOverlay(intent, x + 1, y + 1),
        southWest: connectsDiagOverlay(intent, x - 1, y + 1),
        northWest: connectsDiagOverlay(intent, x - 1, y - 1),
      });
      const resolved = resolveOrthoBlobAutotile(intent.family, card, corners, x, y);
      platformOverlays[y][x] = resolved.key;
    }
  }

  // Step 7: Generate crossing stairs (`edgeStairs`) on straight raised borders before floor road autotiling
  // so roads open naturally through crossing stairways and cap cleanly at closed curbs.
  const tempHazardGrid: (string | null)[][] = zoneGrid.map((row) =>
    row.map((k) => (k === 'water' ? 'pathWater_0' : k === 'lava' ? 'pathLava_0' : null))
  );
  const generatedEdgeStairs = autoGenerateEdgeStairs(
    tiles,
    tempHazardGrid,
    floorRotations,
    platformOverlays,
    voidMask,
    options.edgeStairs
  );

  // Step 8: Resolve base floor 47-tile autotiles per cell against passable compatible neighbors
  const floorFamilyForKind = (kind: CellKind): OrthoAutotileFamily => {
    if (kind === 'terrace') return 'paving';
    if (kind === 'paving') return 'paving';
    if (kind === 'cobble') return 'cobble';
    if (kind === 'water') return 'water';
    if (kind === 'lava') return 'lava';
    return 'dirt';
  };

  const isRoadLandFamily = (f: OrthoAutotileFamily): boolean =>
    f === 'dirt' || f === 'cobble' || f === 'paving' || f === 'blend';

  const isWallBlocked = (nx: number, ny: number): boolean => tiles[ny]?.[nx] === TileType.WALL;

  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (isVoid(voidMask, x, y)) continue;
      const cellFam = floorFamilyForKind(zoneGrid[y][x]);
      usedFloorFamilies.add(cellFam);

      if (tiles[y][x] === TileType.WALL) {
        floorTiles[y][x] = baseFillForFamily(cellFam === 'water' || cellFam === 'lava' ? 'cobble' : cellFam, x, y);
        floorRotations[y][x] = 0;
        continue;
      }

      const cellIntent = overlayIntent[y][x];
      const cellInEdgePlateau = Boolean(cellIntent && isEdgeAutotileFamily(cellIntent.family));
      const isChannel = cellFam === 'water' || cellFam === 'lava';

      const connectsFloor = (nx: number, ny: number, dirBit: number): boolean => {
        if (cellInEdgePlateau && isEmbeddedWallInEdges(nx, ny)) {
          return !isSeparatedByTerrainEdge(
            tempHazardGrid,
            floorRotations,
            platformOverlays,
            x,
            y,
            nx,
            ny,
            dirBit,
            generatedEdgeStairs,
            { ignoreRailedPlatforms: isChannel }
          );
        }
        if (!isCellActiveOpen(nx, ny)) return false;
        if (
          isSeparatedByTerrainEdge(
            tempHazardGrid,
            floorRotations,
            platformOverlays,
            x,
            y,
            nx,
            ny,
            dirBit,
            generatedEdgeStairs,
            { ignoreRailedPlatforms: isChannel }
          )
        ) {
          return false;
        }
        const nOverlay = platformOverlays[ny]?.[nx] ?? null;
        if (!isChannel && nOverlay && isPlatformFamily(getOrthoFamilyFromKey(nOverlay))) {
          if (dirBit === 0) return false;
          return isRoadLandFamily(cellFam);
        }
        const nFam = floorFamilyForKind(zoneGrid[ny][nx]);
        if (nFam === cellFam) return true;
        return isRoadLandFamily(cellFam) && isRoadLandFamily(nFam);
      };

      const rawCard = computeOrthoMask({
        north: connectsFloor(x, y - 1, ORTHO_DIR_N),
        east: connectsFloor(x + 1, y, ORTHO_DIR_E),
        south: connectsFloor(x, y + 1, ORTHO_DIR_S),
        west: connectsFloor(x - 1, y, ORTHO_DIR_W),
      });
      const selfClosedMask = getThinBarrierClosedMaskAt(
        tempHazardGrid,
        floorRotations,
        platformOverlays,
        generatedEdgeStairs,
        x,
        y,
        isChannel
      );
      const card = isChannel
        ? applyChannelBoundaryFlush(rawCard, x, y, width, height, isWallBlocked, selfClosedMask)
        : isRoadLandFamily(cellFam)
          ? applyRoadBoundaryFlush(rawCard, x, y, width, height, isWallBlocked, selfClosedMask)
          : rawCard;
      const diagMerge = (dx: -1 | 1, dy: -1 | 1): boolean => {
        if (
          isChannel &&
          rawCard !== 0 &&
          !(selfClosedMask & (dx > 0 ? ORTHO_DIR_E : ORTHO_DIR_W)) &&
          !(selfClosedMask & (dy > 0 ? ORTHO_DIR_S : ORTHO_DIR_N)) &&
          isOutOfBoundsOrBlocked(x + dx, y + dy, width, height, isWallBlocked)
        ) {
          return true;
        }
        return connectsFloor(x + dx, y + dy, 0);
      };
      const corners = computeOrthoCornerMask(card, {
        northEast: (card & (ORTHO_DIR_N | ORTHO_DIR_E)) === (ORTHO_DIR_N | ORTHO_DIR_E) && diagMerge(1, -1),
        southEast: (card & (ORTHO_DIR_S | ORTHO_DIR_E)) === (ORTHO_DIR_S | ORTHO_DIR_E) && diagMerge(1, 1),
        southWest: (card & (ORTHO_DIR_S | ORTHO_DIR_W)) === (ORTHO_DIR_S | ORTHO_DIR_W) && diagMerge(-1, 1),
        northWest: (card & (ORTHO_DIR_N | ORTHO_DIR_W)) === (ORTHO_DIR_N | ORTHO_DIR_W) && diagMerge(-1, -1),
      });
      const res = resolveOrthoBlobAutotile(cellFam, card, corners, x, y);
      floorTiles[y][x] = res.key;
      floorRotations[y][x] = res.rotation;
    }
  }

  // Step 8.5: Upgrade qualifying 2-way straight dirt<->cobble threshold cells to direction-matched `pathBlend_0`
  // (`pathBlend_0` at rot=0 has dirt on West and cobble on East), only across crossable neighbors.
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (isVoid(voidMask, x, y) || tiles[y][x] === TileType.WALL) continue;
      if (overlayIntent[y][x] !== null) continue;
      if (zoneGrid[y][x] !== 'cobble') continue;

      const passableRoadFamAt = (nx: number, ny: number, dirBit: number): OrthoAutotileFamily | null => {
        if (!isCellActiveOpen(nx, ny)) return null;
        if (
          isSeparatedByTerrainEdge(
            tempHazardGrid,
            floorRotations,
            platformOverlays,
            x,
            y,
            nx,
            ny,
            dirBit,
            generatedEdgeStairs
          )
        ) {
          return null;
        }
        return floorFamilyForKind(zoneGrid[ny][nx]);
      };

      const nFam = passableRoadFamAt(x, y - 1, ORTHO_DIR_N);
      const eFam = passableRoadFamAt(x + 1, y, ORTHO_DIR_E);
      const sFam = passableRoadFamAt(x, y + 1, ORTHO_DIR_S);
      const wFam = passableRoadFamAt(x - 1, y, ORTHO_DIR_W);
      const isRoadN = nFam === 'dirt' || nFam === 'cobble' || nFam === 'paving';
      const isRoadE = eFam === 'dirt' || eFam === 'cobble' || eFam === 'paving';
      const isRoadS = sFam === 'dirt' || sFam === 'cobble' || sFam === 'paving';
      const isRoadW = wFam === 'dirt' || wFam === 'cobble' || wFam === 'paving';

      if (wFam === 'dirt' && eFam === 'cobble' && !isRoadN && !isRoadS) {
        floorTiles[y][x] = 'pathBlend_0';
        floorRotations[y][x] = 0;
        usedFloorFamilies.add('blend');
      } else if (eFam === 'dirt' && wFam === 'cobble' && !isRoadN && !isRoadS) {
        floorTiles[y][x] = 'pathBlend_0';
        floorRotations[y][x] = 2;
        usedFloorFamilies.add('blend');
      } else if (nFam === 'dirt' && sFam === 'cobble' && !isRoadE && !isRoadW) {
        floorTiles[y][x] = 'pathBlend_0';
        floorRotations[y][x] = 1;
        usedFloorFamilies.add('blend');
      } else if (sFam === 'dirt' && nFam === 'cobble' && !isRoadE && !isRoadW) {
        floorTiles[y][x] = 'pathBlend_0';
        floorRotations[y][x] = 3;
        usedFloorFamilies.add('blend');
      }
    }
  }

  return {
    floorTiles,
    floorRotations,
    platformOverlays,
    ...(generatedEdgeStairs ? { edgeStairs: generatedEdgeStairs } : {}),
    summary: {
      style: styleInput,
      floorFamilies: [...usedFloorFamilies],
      edgeFamilies: [...usedEdgeFamilies],
      landmarkCount,
      connectorCount,
    },
  };
}

/**
 * Generates context-aware destructible block placements tailored to the zones
 * and structures already present on the map:
 * - Landmark plazas stay airy so borders & floor art shine (~14-24% blocks).
 * - Wall corners & alcoves collect realistic crate clusters (~60-68% blocks).
 * - Bridges/stairs, unbridged water/lava hazards, and spawn corridors remain clean (`EMPTY`).
 */
export function generateStructuredBlocksGrid(
  tiles: readonly (readonly TileType[])[],
  voidMask: readonly (readonly boolean[])[],
  floorTiles: readonly (readonly (AnyFloorTileKey | null)[])[],
  platformOverlays: readonly (readonly (OrthoTileKey | null)[])[] | undefined,
  spawnSafeSet: ReadonlySet<string>,
  railCoords: ReadonlySet<string>,
  seedInput?: string | number
): TileType[][] {
  const height = tiles.length;
  const width = tiles[0]?.length ?? 0;
  const seed = hashSeed(seedInput);
  const rng = createSeededRng(seed ^ 0x9e3779b9);

  const nextTiles = tiles.map((row) => [...row]);
  const effectiveEdges = buildEffectiveEdgeGrid(floorTiles, platformOverlays);

  for (let y = 1; y < height - 1; y += 1) {
    for (let x = 1; x < width - 1; x += 1) {
      if (isVoid(voidMask, x, y)) continue;
      if (nextTiles[y][x] === TileType.WALL) continue;

      const key = `${x},${y}`;
      if (spawnSafeSet.has(key) || railCoords.has(key)) {
        nextTiles[y][x] = TileType.EMPTY;
        continue;
      }

      const overlayKey = platformOverlays?.[y]?.[x] ?? null;
      const baseKey = floorTiles[y]?.[x] ?? null;
      const edgeKey = effectiveEdges[y]?.[x] ?? null;

      // Never clog wooden/stone stairs, bridges, or impassable water/lava with destructible crates
      if (
        isWoodStairsFloorKey(overlayKey) ||
        isBridgeFloorKey(overlayKey) ||
        isWoodStairsFloorKey(baseKey) ||
        isBridgeFloorKey(baseKey) ||
        isHazardousFloorKey(baseKey, overlayKey)
      ) {
        nextTiles[y][x] = TileType.EMPTY;
        continue;
      }

      // Keep immediate exit aprons of stairs and bridges open so mobility never chokes at thresholds
      const adjacentConnector =
        isWoodStairsFloorKey(platformOverlays?.[y - 1]?.[x] ?? null) ||
        isBridgeFloorKey(platformOverlays?.[y - 1]?.[x] ?? null) ||
        isWoodStairsFloorKey(platformOverlays?.[y + 1]?.[x] ?? null) ||
        isBridgeFloorKey(platformOverlays?.[y + 1]?.[x] ?? null) ||
        isWoodStairsFloorKey(platformOverlays?.[y]?.[x - 1] ?? null) ||
        isBridgeFloorKey(platformOverlays?.[y]?.[x - 1] ?? null) ||
        isWoodStairsFloorKey(platformOverlays?.[y]?.[x + 1] ?? null) ||
        isBridgeFloorKey(platformOverlays?.[y]?.[x + 1] ?? null);
      if (adjacentConnector) {
        nextTiles[y][x] = TileType.EMPTY;
        continue;
      }

      let wallAdj = 0;
      if (tiles[y - 1]?.[x] === TileType.WALL) wallAdj += 1;
      if (tiles[y + 1]?.[x] === TileType.WALL) wallAdj += 1;
      if (tiles[y]?.[x - 1] === TileType.WALL) wallAdj += 1;
      if (tiles[y]?.[x + 1] === TileType.WALL) wallAdj += 1;

      const edgeFam = getOrthoFamilyFromKey(edgeKey);
      const isFramedZone = edgeFam !== null && isEdgeAutotileFamily(edgeFam);
      const isEdgeInterior =
        isPreservableEdgeKey(overlayKey) &&
        isPreservableEdgeKey(effectiveEdges[y - 1]?.[x]) &&
        isPreservableEdgeKey(effectiveEdges[y + 1]?.[x]) &&
        isPreservableEdgeKey(effectiveEdges[y]?.[x - 1]) &&
        isPreservableEdgeKey(effectiveEdges[y]?.[x + 1]);

      const baseFam = getOrthoFamilyFromKey(baseKey);
      const cluster = smoothNoise2D(x, y, seed + 137, 2.5);

      let chance = 0.44;
      if (isEdgeInterior) {
        chance = 0.14 + (cluster - 0.5) * 0.14;
      } else if (isFramedZone) {
        chance = (wallAdj >= 1 ? 0.44 : 0.24) + (cluster - 0.5) * 0.24;
      } else if (baseFam === 'cobble' || baseFam === 'paving') {
        chance = (wallAdj >= 2 ? 0.62 : 0.42) + (cluster - 0.5) * 0.32;
      } else {
        chance = (wallAdj >= 2 ? 0.64 : wallAdj === 1 ? 0.5 : 0.38) + (cluster - 0.5) * 0.34;
      }

      chance = Math.max(0.06, Math.min(0.84, chance));
      nextTiles[y][x] = rng() < chance ? TileType.BLOCK : TileType.EMPTY;
    }
  }

  return nextTiles;
}

export function resolveZoneWallThemeForCell(
  x: number,
  y: number,
  tiles: readonly (readonly TileType[])[],
  voidMask: readonly (readonly boolean[])[],
  floorTiles: readonly (readonly (AnyFloorTileKey | null)[])[],
  platformOverlays: readonly (readonly (OrthoTileKey | null)[])[] | undefined,
  style: MapGenerationStyle,
  seed: number,
  preferredBiomeTheme?: WallThemeId
): WallThemeId {
  const height = tiles.length;
  const width = tiles[0]?.length ?? 0;

  if (style === 'classic') {
    if (preferredBiomeTheme) return preferredBiomeTheme;
    const classics: readonly WallThemeId[] = ['stone', 'ice', 'volcanic', 'moss', 'coral', 'sandstone'];
    return classics[Math.abs(seed) % classics.length] ?? 'stone';
  }

  const votes = new Map<string, number>();
  const addVote = (key: string | null | undefined, weight: number) => {
    if (!key) return;
    if (key.startsWith('pathEdge_t_') || key === 'pathEdge_8') votes.set('terrace', (votes.get('terrace') ?? 0) + weight);
    else if (key.startsWith('pathEdge_r_') || key === 'pathEdge_4' || key === 'pathEdge_5') votes.set('rim', (votes.get('rim') ?? 0) + weight);
    else if (key.startsWith('pathEdge_s_') || key === 'pathEdge_2' || key === 'pathEdge_3') votes.set('stone', (votes.get('stone') ?? 0) + weight);
    else if (key.startsWith('pathEdge_d_') || key === 'pathEdge_0' || key === 'pathEdge_1') votes.set('dirt', (votes.get('dirt') ?? 0) + weight);
    else if (key.startsWith('pathLava_') || key === 'pathFill_12' || key === 'pathFill_13') votes.set('lava', (votes.get('lava') ?? 0) + weight);
    else if (key.startsWith('pathWater_') || key === 'pathFill_9' || key === 'pathFill_10') votes.set('water', (votes.get('water') ?? 0) + weight);
    else if (key.startsWith('pathDirt_') || key === 'pathFill_0' || key === 'pathFill_4') votes.set('dirt', (votes.get('dirt') ?? 0) + weight);
    else if (key.startsWith('pathPaving_') || key === 'pathFill_7' || key === 'pathFill_8') votes.set('paving', (votes.get('paving') ?? 0) + weight);
    else if (key.startsWith('pathCobble_') || key === 'pathFill_1' || key === 'pathFill_6') votes.set('cobble', (votes.get('cobble') ?? 0) + weight);
    else if (key.startsWith('grass_')) votes.set('dirt', (votes.get('dirt') ?? 0) + weight * 0.7);
  };

  addVote(platformOverlays?.[y]?.[x], 4);
  addVote(floorTiles[y]?.[x], 3);
  for (const [dx, dy] of [
    [0, -1],
    [1, 0],
    [0, 1],
    [-1, 0],
    [-1, -1],
    [1, -1],
    [-1, 1],
    [1, 1],
  ]) {
    const nx = x + dx;
    const ny = y + dy;
    if (!inBounds(nx, ny, width, height) || isVoid(voidMask, nx, ny)) continue;
    const w = Math.abs(dx) + Math.abs(dy) === 1 ? 2 : 1;
    addVote(platformOverlays?.[ny]?.[nx], w);
    addVote(floorTiles[ny]?.[nx], w * 0.8);
  }

  let dominant = 'cobble';
  let bestScore = -1;
  for (const [k, score] of votes.entries()) {
    if (score > bestScore) {
      bestScore = score;
      dominant = k;
    }
  }

  const variation = smoothNoise2D(x, y, seed + 313, 3.1);

  // When a level/mode explicitly sets a primary biome theme, enforce a single cohesive
  // environmental identity across all walls and blocks instead of mixing foreign biomes.
  if (preferredBiomeTheme) {
    return preferredBiomeTheme;
  }

  // Free-form editor generation (no preferredBiomeTheme) keeps elemental zone blending.
  if (dominant === 'lava') return variation > 0.55 ? 'obsidian' : 'volcanic';
  if (dominant === 'water') return 'coral';

  if (style === 'oasis_bridges') {
    if (dominant === 'water' || dominant === 'rim') return 'coral';
    if (dominant === 'terrace' || dominant === 'paving') return 'sandstone';
    if (dominant === 'dirt') return variation > 0.62 ? 'sandstone' : 'moss';
    return variation > 0.5 ? 'sandstone' : 'coral';
  }

  if (style === 'terrace_garden') {
    if (dominant === 'terrace' || dominant === 'rim' || dominant === 'paving') {
      return variation > 0.68 ? 'sandstone' : 'stone';
    }
    if (dominant === 'dirt') return 'moss';
    return variation > 0.55 ? 'stone' : 'moss';
  }

  if (style === 'ruins') {
    if (dominant === 'terrace' || dominant === 'paving') {
      return variation > 0.62 ? 'obsidian' : variation > 0.34 ? 'volcanic' : 'stone';
    }
    if (dominant === 'dirt') return variation > 0.55 ? 'moss' : 'stone';
    return variation > 0.72 ? 'obsidian' : variation > 0.42 ? 'stone' : 'moss';
  }

  if (dominant === 'water') return 'coral';
  if (dominant === 'terrace' || dominant === 'paving') {
    return variation > 0.58 ? 'sandstone' : 'stone';
  }
  if (dominant === 'dirt') return 'moss';
  if (dominant === 'rim') return variation > 0.5 ? 'ice' : 'stone';
  return 'stone';
}

export function generateBiomeWallThemes(
  tiles: readonly (readonly TileType[])[],
  voidMask: readonly (readonly boolean[])[],
  floorTiles: readonly (readonly (AnyFloorTileKey | null)[])[],
  platformOverlays: readonly (readonly (OrthoTileKey | null)[])[] | undefined,
  style: MapGenerationStyle = 'mixed',
  seedInput?: string | number,
  preferredBiomeTheme?: WallThemeId
): {
  wallTheme: WallThemeId;
  wallThemes: (WallThemeId | null)[][] | undefined;
} {
  const height = tiles.length;
  const width = tiles[0]?.length ?? 0;
  const seed = hashSeed(seedInput);

  if (style === 'classic') {
    const classics: readonly WallThemeId[] = ['stone', 'ice', 'volcanic', 'moss', 'coral', 'sandstone'];
    const defaultIdx =
      typeof seedInput === 'number'
        ? Math.abs(Math.floor(seedInput)) % classics.length
        : seed % classics.length;
    return {
      wallTheme: preferredBiomeTheme ?? classics[defaultIdx] ?? 'stone',
      wallThemes: undefined,
    };
  }

  const defaultWallTheme: WallThemeId =
    preferredBiomeTheme ??
    (style === 'oasis_bridges'
      ? 'coral'
      : style === 'terrace_garden'
        ? 'moss'
        : 'stone');

  const wallThemes: (WallThemeId | null)[][] = Array.from({ length: height }, (_, y) =>
    Array.from({ length: width }, (_, x) => {
      if (isVoid(voidMask, x, y)) return null;
      const t = tiles[y]?.[x];
      if (t !== TileType.WALL && t !== TileType.BLOCK) return null;
      return resolveZoneWallThemeForCell(
        x,
        y,
        tiles,
        voidMask,
        floorTiles,
        platformOverlays,
        style,
        seed,
        preferredBiomeTheme
      );
    })
  );

  return {
    wallTheme: defaultWallTheme,
    wallThemes,
  };
}
