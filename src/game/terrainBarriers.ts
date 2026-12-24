import {
  ORTHO_CORNER_NE,
  ORTHO_CORNER_NW,
  ORTHO_CORNER_SE,
  ORTHO_CORNER_SW,
  ORTHO_DIR_E,
  ORTHO_DIR_N,
  ORTHO_DIR_S,
  ORTHO_DIR_W,
  getOrthoFamilyFromKey,
  getOrthoTilePorts,
  isEdgeAutotileFamily,
  isHazardousFloorKey,
  isPreservableEdgeKey,
  isRailedPlatformKey,
  sanitizeOrthoCornerMask,
  type OrthoAutotileFamily,
  type OrthoTileKey,
} from '../engine/orthogonalAutotileAtlas';
import type { MovementBlockingRect } from './rules';
import { Direction, TILE_SIZE, TileType } from './types';

/**
 * Exact pixel thicknesses measured from the baked tiles in `orthogonalAutotileAtlas.ts`:
 * - Wooden bridges & wooden stairs: `railThick = 7`
 * - Stone stairs/balustrades: `railThick = 6`
 * - Stone & rim terrain borders (`edgeStone`, `edgeRim`): `RIM_T = 6`
 * - Dirt rocky terrain borders (`edgeDirt`): `DIRT_EDGE_T = 8`
 * - Terrace terrain borders (`edgeTerrace`): N/E/W `RIM_T = 6`, South drop-wall `22px`
 *   (collision lip uses `8px` on South so a 32px character retains a 34px walkable deck).
 */
export interface EdgeThicknessPx {
  n: number;
  e: number;
  s: number;
  w: number;
}

export interface TerrainEdgeBarrierSpec {
  kind: 'railing' | 'edge';
  family: OrthoAutotileFamily;
  key: OrthoTileKey;
  rotation: number;
  cardMask: number;
  cornerMask: number;
  closedMask: number;
  thickness: EdgeThicknessPx;
  elevationLiftPx: number;
}

export interface TerrainBarrierGrid {
  width: number;
  height: number;
  specs: (TerrainEdgeBarrierSpec | null)[][];
  edgeStairs: (number | null)[][];
  rectsByTile: Map<string, MovementBlockingRect[]>;
  getNearbyBarrierRects: (
    x: number,
    y: number,
    width: number,
    height: number,
    padPx?: number
  ) => MovementBlockingRect[];
  canCrossEdge: (fromGx: number, fromGy: number, dir: Direction) => boolean;
  getElevationLiftPxAtPixel: (px: number, py: number) => number;
}

const DIR_TO_BIT: Record<Direction, number> = {
  up: ORTHO_DIR_N,
  right: ORTHO_DIR_E,
  down: ORTHO_DIR_S,
  left: ORTHO_DIR_W,
};

const DIR_TO_VEC: Record<Direction, { dx: number; dy: number }> = {
  up: { dx: 0, dy: -1 },
  right: { dx: 1, dy: 0 },
  down: { dx: 0, dy: 1 },
  left: { dx: -1, dy: 0 },
};

const OPPOSITE_BIT: Record<number, number> = {
  [ORTHO_DIR_N]: ORTHO_DIR_S,
  [ORTHO_DIR_E]: ORTHO_DIR_W,
  [ORTHO_DIR_S]: ORTHO_DIR_N,
  [ORTHO_DIR_W]: ORTHO_DIR_E,
};

export function directionToOrthoBit(dir: Direction): number {
  return DIR_TO_BIT[dir];
}

export function orthoBitToDirection(bit: number): Direction | null {
  if (bit === ORTHO_DIR_N) return 'up';
  if (bit === ORTHO_DIR_E) return 'right';
  if (bit === ORTHO_DIR_S) return 'down';
  if (bit === ORTHO_DIR_W) return 'left';
  return null;
}

function parseCompositeCornerMask(key: string): number {
  const m = key.match(/_(?:m|r|w)_(\d+)_(\d+)$/);
  if (!m) return 0;
  const card = Number(m[1]);
  const corner = Number(m[2]);
  if (!Number.isInteger(card) || !Number.isInteger(corner)) return 0;
  return sanitizeOrthoCornerMask(card, corner);
}

function getThicknessForFamily(family: OrthoAutotileFamily): EdgeThicknessPx {
  switch (family) {
    case 'bridge':
    case 'woodStairs':
      return { n: 7, e: 7, s: 7, w: 7 };
    case 'stairs':
      return { n: 6, e: 6, s: 6, w: 6 };
    case 'edgeDirt':
      return { n: 8, e: 8, s: 8, w: 8 };
    case 'edgeTerrace':
      return { n: 6, e: 6, s: 8, w: 6 };
    case 'edgeStone':
    case 'edgeRim':
    default:
      return { n: 6, e: 6, s: 6, w: 6 };
  }
}

function getElevationLiftForFamily(family: OrthoAutotileFamily, kind: 'railing' | 'edge'): number {
  if (kind !== 'edge') return 0;
  if (family === 'edgeTerrace') return 5;
  return 3;
}

function getBaseClosedMaskForEdge(key: string, cardMask: number): number {
  // Single base border preview tiles without composite suffix represent raised curb on all 4 sides unless straight
  if (key === 'pathEdge_0' || key === 'pathEdge_1' || key === 'pathEdge_2' || key === 'pathEdge_3' || key === 'pathEdge_4' || key === 'pathEdge_5' || key === 'pathEdge_8') {
    return (~cardMask) & 15;
  }
  return (~cardMask) & 15;
}

/**
 * Resolves the semi-walkable barrier specification for a single tile, prioritizing
 * `platformOverlays` over `floorKey` when either is a railed platform or terrain edge.
 * Note: Railing-free plank decks (`pathBridge_6`, `pathBridge_7`) return `null`.
 */
export function getTerrainEdgeBarrierSpec(
  floorKey: string | null | undefined,
  floorRot: number,
  overlayKey: string | null | undefined
): TerrainEdgeBarrierSpec | null {
  const candidate =
    isRailedPlatformKey(overlayKey)
      ? { key: overlayKey as OrthoTileKey, rot: 0, kind: 'railing' as const }
      : isPreservableEdgeKey(overlayKey)
        ? { key: overlayKey as OrthoTileKey, rot: 0, kind: 'edge' as const }
        : isRailedPlatformKey(floorKey)
          ? { key: floorKey as OrthoTileKey, rot: floorRot, kind: 'railing' as const }
          : isPreservableEdgeKey(floorKey)
            ? { key: floorKey as OrthoTileKey, rot: floorRot, kind: 'edge' as const }
            : null;

  if (!candidate) return null;
  const family = getOrthoFamilyFromKey(candidate.key);
  if (!family) return null;

  const cardMask = getOrthoTilePorts(candidate.key, candidate.rot) & 15;
  const cornerMask = parseCompositeCornerMask(candidate.key);
  const closedMask =
    candidate.kind === 'edge'
      ? getBaseClosedMaskForEdge(candidate.key, cardMask)
      : (~cardMask) & 15;

  return {
    kind: candidate.kind,
    family,
    key: candidate.key,
    rotation: candidate.rot,
    cardMask,
    cornerMask,
    closedMask,
    thickness: getThicknessForFamily(family),
    elevationLiftPx: getElevationLiftForFamily(family, candidate.kind),
  };
}

/** Returns the 4-bit mask of closed outer curb edges for a terrain border (`pathEdge_*`) tile. */
export function getEdgeClosedMask(
  floorKey: string | null | undefined,
  floorRot: number,
  overlayKey: string | null | undefined
): number {
  const spec = getTerrainEdgeBarrierSpec(floorKey, floorRot, overlayKey);
  if (!spec || spec.kind !== 'edge') return 0;
  return spec.closedMask;
}

/**
 * Returns the exact pixel-accurate blocking rectangles along the closed railing/border texture
 * bands of tile `(gx, gy)`. For terrain edges (`kind === 'edge'`), any side present in
 * `edgeStairMask` is opened by the crossing stair sprite.
 */
export function getTileBarrierRects(
  gx: number,
  gy: number,
  spec: TerrainEdgeBarrierSpec,
  edgeStairMask = 0
): MovementBlockingRect[] {
  const px = gx * TILE_SIZE;
  const py = gy * TILE_SIZE;
  const openStairBits = spec.kind === 'edge' ? edgeStairMask & 15 : 0;
  const effectiveClosed = spec.closedMask & ~openStairBits;
  const { n, e, s, w } = spec.thickness;
  const rects: MovementBlockingRect[] = [];

  if (effectiveClosed & ORTHO_DIR_N) {
    rects.push({ x: px, y: py, width: TILE_SIZE, height: n });
  }
  if (effectiveClosed & ORTHO_DIR_S) {
    rects.push({ x: px, y: py + TILE_SIZE - s, width: TILE_SIZE, height: s });
  }
  if (effectiveClosed & ORTHO_DIR_W) {
    rects.push({ x: px, y: py, width: w, height: TILE_SIZE });
  }
  if (effectiveClosed & ORTHO_DIR_E) {
    rects.push({ x: px + TILE_SIZE - e, y: py, width: e, height: TILE_SIZE });
  }

  // Concave inner elbow posts (where two orthogonal sides are open, yet diagonal neighbor is missing)
  const hasN = (spec.cardMask & ORTHO_DIR_N) !== 0;
  const hasE = (spec.cardMask & ORTHO_DIR_E) !== 0;
  const hasS = (spec.cardMask & ORTHO_DIR_S) !== 0;
  const hasW = (spec.cardMask & ORTHO_DIR_W) !== 0;
  if (hasN && hasW && (spec.cornerMask & ORTHO_CORNER_NW) === 0 && !(openStairBits & (ORTHO_DIR_N | ORTHO_DIR_W))) {
    rects.push({ x: px, y: py, width: w, height: n });
  }
  if (hasN && hasE && (spec.cornerMask & ORTHO_CORNER_NE) === 0 && !(openStairBits & (ORTHO_DIR_N | ORTHO_DIR_E))) {
    rects.push({ x: px + TILE_SIZE - e, y: py, width: e, height: n });
  }
  if (hasS && hasW && (spec.cornerMask & ORTHO_CORNER_SW) === 0 && !(openStairBits & (ORTHO_DIR_S | ORTHO_DIR_W))) {
    rects.push({ x: px, y: py + TILE_SIZE - s, width: w, height: s });
  }
  if (hasS && hasE && (spec.cornerMask & ORTHO_CORNER_SE) === 0 && !(openStairBits & (ORTHO_DIR_S | ORTHO_DIR_E))) {
    rects.push({ x: px + TILE_SIZE - e, y: py + TILE_SIZE - s, width: e, height: s });
  }

  return rects;
}

/**
 * Removes stale crossing stair bits on cells that are no longer terrain borders
 * or whose edges are already naturally open. Returns `undefined` when empty.
 */
export function sanitizeEdgeStairsGrid(
  edgeStairs: readonly (readonly (number | null)[])[] | undefined,
  floorTiles: readonly (readonly (string | null)[])[],
  floorRotations: readonly (readonly number[])[],
  platformOverlays?: readonly (readonly (string | null)[])[]
): (number | null)[][] | undefined {
  if (!edgeStairs || edgeStairs.length === 0) return undefined;
  const height = floorTiles.length;
  const width = floorTiles[0]?.length ?? 0;
  let hasAny = false;
  const out: (number | null)[][] = Array.from({ length: height }, (_, y) =>
    Array.from({ length: width }, (_, x) => {
      const raw = edgeStairs[y]?.[x];
      if (!raw || !Number.isInteger(raw)) return null;
      const closed = getEdgeClosedMask(
        floorTiles[y]?.[x] ?? null,
        floorRotations[y]?.[x] ?? 0,
        platformOverlays?.[y]?.[x] ?? null
      );
      const masked = raw & closed & 15;
      if (masked <= 0) return null;
      hasAny = true;
      return masked;
    })
  );
  return hasAny ? out : undefined;
}

export function buildTerrainBarrierGrid(
  floorTiles: readonly (readonly (string | null)[])[],
  floorRotations: readonly (readonly number[])[],
  platformOverlays?: readonly (readonly (string | null)[])[],
  edgeStairsInput?: readonly (readonly (number | null)[])[]
): TerrainBarrierGrid {
  const height = floorTiles.length;
  const width = floorTiles[0]?.length ?? 0;
  const specs: (TerrainEdgeBarrierSpec | null)[][] = Array.from({ length: height }, () =>
    Array.from({ length: width }, () => null)
  );
  const edgeStairs: (number | null)[][] = Array.from({ length: height }, () =>
    Array.from({ length: width }, () => null)
  );
  const rectsByTile = new Map<string, MovementBlockingRect[]>();

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const fKey = floorTiles[y]?.[x] ?? null;
      const fRot = floorRotations[y]?.[x] ?? 0;
      const oKey = platformOverlays?.[y]?.[x] ?? null;
      const spec = getTerrainEdgeBarrierSpec(fKey, fRot, oKey);
      if (!spec) continue;
      specs[y][x] = spec;
      const rawStair = edgeStairsInput?.[y]?.[x] ?? 0;
      const validStair = spec.kind === 'edge' && rawStair ? rawStair & spec.closedMask & 15 : 0;
      if (validStair > 0) edgeStairs[y][x] = validStair;
      const rects = getTileBarrierRects(x, y, spec, validStair);
      if (rects.length > 0) {
        rectsByTile.set(`${x},${y}`, rects);
      }
    }
  }

  const getNearbyBarrierRects = (
    x: number,
    y: number,
    w: number,
    h: number,
    padPx = 8
  ): MovementBlockingRect[] => {
    if (rectsByTile.size === 0) return [];
    const minGx = Math.max(0, Math.floor((x - padPx) / TILE_SIZE));
    const maxGx = Math.min(width - 1, Math.floor((x + w + padPx) / TILE_SIZE));
    const minGy = Math.max(0, Math.floor((y - padPx) / TILE_SIZE));
    const maxGy = Math.min(height - 1, Math.floor((y + h + padPx) / TILE_SIZE));
    const out: MovementBlockingRect[] = [];
    for (let gy = minGy; gy <= maxGy; gy++) {
      for (let gx = minGx; gx <= maxGx; gx++) {
        const tileRects = rectsByTile.get(`${gx},${gy}`);
        if (!tileRects) continue;
        for (const r of tileRects) out.push(r);
      }
    }
    return out;
  };

  const canCrossEdge = (fromGx: number, fromGy: number, dir: Direction): boolean => {
    const bit = DIR_TO_BIT[dir];
    const opp = OPPOSITE_BIT[bit];
    const vec = DIR_TO_VEC[dir];
    const toGx = fromGx + vec.dx;
    const toGy = fromGy + vec.dy;

    const fromSpec = specs[fromGy]?.[fromGx] ?? null;
    if (fromSpec) {
      const stairOpen = fromSpec.kind === 'edge' ? (edgeStairs[fromGy]?.[fromGx] ?? 0) : 0;
      if ((fromSpec.closedMask & ~stairOpen) & bit) return false;
    }

    const toSpec = specs[toGy]?.[toGx] ?? null;
    if (toSpec) {
      const stairOpen = toSpec.kind === 'edge' ? (edgeStairs[toGy]?.[toGx] ?? 0) : 0;
      if ((toSpec.closedMask & ~stairOpen) & opp) return false;
    }
    return true;
  };

  const getElevationLiftPxAtPixel = (px: number, py: number): number => {
    const gx = Math.floor(px / TILE_SIZE);
    const gy = Math.floor(py / TILE_SIZE);
    const spec = specs[gy]?.[gx] ?? null;
    if (!spec || spec.kind !== 'edge') return 0;
    return spec.elevationLiftPx;
  };

  return {
    width,
    height,
    specs,
    edgeStairs,
    rectsByTile,
    getNearbyBarrierRects,
    canCrossEdge,
    getElevationLiftPxAtPixel,
  };
}

function isOuterCornerClosedMask(closedMask: number): boolean {
  const hasNS = (closedMask & (ORTHO_DIR_N | ORTHO_DIR_S)) !== 0;
  const hasEW = (closedMask & (ORTHO_DIR_E | ORTHO_DIR_W)) !== 0;
  return hasNS && hasEW;
}

/**
 * Automatically places crossing stair overlays on the midpoint(s) of straight contiguous
 * raised terrain-border (`pathEdge_*`) wall segments facing open walkable floor.
 * - Never places stairs on sharp outer corners when straight exits exist.
 * - Never stacks two perpendicular stairs onto the same corner tile.
 * - Spaces stairs cleanly across each plateau component and skips walls/hazards/railings.
 */
export function autoGenerateEdgeStairs(
  tiles: readonly (readonly TileType[])[],
  floorTiles: readonly (readonly (string | null)[])[],
  floorRotations: readonly (readonly number[])[],
  platformOverlays?: readonly (readonly (string | null)[])[],
  voidMask?: readonly (readonly boolean[])[],
  existingEdgeStairs?: readonly (readonly (number | null)[])[]
): (number | null)[][] | undefined {
  const height = floorTiles.length;
  const width = floorTiles[0]?.length ?? 0;
  if (height === 0 || width === 0) return undefined;

  const specs: (TerrainEdgeBarrierSpec | null)[][] = Array.from({ length: height }, (_, y) =>
    Array.from({ length: width }, (_, x) =>
      getTerrainEdgeBarrierSpec(
        floorTiles[y]?.[x] ?? null,
        floorRotations[y]?.[x] ?? 0,
        platformOverlays?.[y]?.[x] ?? null
      )
    )
  );

  const result: (number | null)[][] = Array.from({ length: height }, (_, y) =>
    Array.from({ length: width }, (_, x) => {
      const raw = existingEdgeStairs?.[y]?.[x];
      if (!raw || !Number.isInteger(raw)) return null;
      const spec = specs[y][x];
      if (!spec || spec.kind !== 'edge') return null;
      const masked = raw & spec.closedMask & 15;
      return masked > 0 ? masked : null;
    })
  );

  const isWalkableTarget = (x: number, y: number): boolean => {
    if (x <= 0 || y <= 0 || x >= width - 1 || y >= height - 1) return false;
    if (voidMask?.[y]?.[x]) return false;
    if (tiles[y]?.[x] === TileType.WALL) return false;
    if (isHazardousFloorKey(floorTiles[y]?.[x] ?? null, platformOverlays?.[y]?.[x] ?? null)) {
      return false;
    }
    return true;
  };

  // Group `edge*` tiles into 4-connected plateau components
  const compIds: number[][] = Array.from({ length: height }, () => Array(width).fill(-1));
  const compTiles: Array<Array<{ x: number; y: number }>> = [];
  const compHasRailingDoorway: boolean[] = [];

  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const spec = specs[y][x];
      if (!spec || spec.kind !== 'edge' || compIds[y][x] !== -1) continue;
      const id = compTiles.length;
      const group: Array<{ x: number; y: number }> = [];
      let hasDoorway = false;
      const queue: Array<{ x: number; y: number }> = [{ x, y }];
      compIds[y][x] = id;

      while (queue.length > 0) {
        const cur = queue.shift()!;
        group.push(cur);
        const curSpec = specs[cur.y][cur.x]!;
        for (const bit of [ORTHO_DIR_N, ORTHO_DIR_E, ORTHO_DIR_S, ORTHO_DIR_W]) {
          const dir = orthoBitToDirection(bit)!;
          const vec = DIR_TO_VEC[dir];
          const nx = cur.x + vec.dx;
          const ny = cur.y + vec.dy;
          if (nx <= 0 || ny <= 0 || nx >= width - 1 || ny >= height - 1) continue;
          const nSpec = specs[ny][nx];
          if (nSpec && nSpec.kind === 'edge' && compIds[ny][nx] === -1) {
            compIds[ny][nx] = id;
            queue.push({ x: nx, y: ny });
          } else if (
            nSpec &&
            nSpec.kind === 'railing' &&
            (curSpec.cardMask & bit) !== 0 &&
            !(nSpec.closedMask & OPPOSITE_BIT[bit])
          ) {
            hasDoorway = true;
          }
        }
      }
      compTiles.push(group);
      compHasRailingDoorway.push(hasDoorway);
    }
  }

  // Track placed stair & doorway coordinates per component for clean minimum spacing
  const compStairAnchors: Array<Array<{ x: number; y: number }>> = compTiles.map(() => []);
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const cid = compIds[y][x];
      if (cid !== -1 && (result[y][x] ?? 0) > 0) {
        compStairAnchors[cid].push({ x, y });
      }
    }
  }

  const canPlaceStairOnSide = (x: number, y: number, bit: number): boolean => {
    if (!isWalkableTarget(x, y)) return false;
    const spec = specs[y]?.[x] ?? null;
    if (!spec || spec.kind !== 'edge') return false;
    if (!(spec.closedMask & bit)) return false;

    const dir = orthoBitToDirection(bit);
    if (!dir) return false;
    const vec = DIR_TO_VEC[dir];
    const nx = x + vec.dx;
    const ny = y + vec.dy;
    if (!isWalkableTarget(nx, ny)) return false;

    const adjSpec = specs[ny]?.[nx] ?? null;
    if (adjSpec && adjSpec.kind === 'railing' && (adjSpec.closedMask & OPPOSITE_BIT[bit])) {
      return false;
    }
    return true;
  };

  // True when tile `(x, y)` has an edge boundary along `bit` whose outside isn't blocked by water/lava/railing/void
  // (solid WALL pillars along the exterior don't break a logical plateau boundary span).
  const isSpanMember = (x: number, y: number, bit: number): boolean => {
    if (!isWalkableTarget(x, y)) return false;
    const spec = specs[y]?.[x] ?? null;
    if (!spec || spec.kind !== 'edge') return false;
    if (!(spec.closedMask & bit)) return false;

    const dir = orthoBitToDirection(bit);
    if (!dir) return false;
    const vec = DIR_TO_VEC[dir];
    const nx = x + vec.dx;
    const ny = y + vec.dy;
    if (nx <= 0 || ny <= 0 || nx >= width - 1 || ny >= height - 1) return false;
    if (voidMask?.[ny]?.[nx]) return false;
    if (isHazardousFloorKey(floorTiles[ny]?.[nx] ?? null, platformOverlays?.[ny]?.[nx] ?? null)) {
      return false;
    }
    const adjSpec = specs[ny]?.[nx] ?? null;
    if (adjSpec && adjSpec.kind === 'railing' && (adjSpec.closedMask & OPPOSITE_BIT[bit])) {
      return false;
    }
    return true;
  };

  const MIN_STAIR_SPACING = 3;
  const isTooCloseToCompAnchor = (cid: number, x: number, y: number): boolean =>
    compStairAnchors[cid]?.some((pt) => Math.abs(pt.x - x) + Math.abs(pt.y - y) < MIN_STAIR_SPACING) ?? false;

  const isClearEntry = (pt: { x: number; y: number }, bit: number): boolean => {
    if (tiles[pt.y]?.[pt.x] === TileType.BLOCK) return false;
    const dir = orthoBitToDirection(bit);
    if (!dir) return true;
    const vec = DIR_TO_VEC[dir];
    return tiles[pt.y + vec.dy]?.[pt.x + vec.dx] !== TileType.BLOCK;
  };

  const assignRunStairs = (
    span: Array<{ x: number; y: number }>,
    bit: number,
    allowCornerFallback: boolean
  ) => {
    if (span.length === 0) return;
    if (span.some((pt) => ((result[pt.y]?.[pt.x] ?? 0) & bit) !== 0)) return;

    const validCandidates = span.filter((pt) => {
      if (!canPlaceStairOnSide(pt.x, pt.y, bit)) return false;
      // Never stack two perpendicular stairs onto the same tile
      if ((result[pt.y]?.[pt.x] ?? 0) !== 0) return false;
      const spec = specs[pt.y]?.[pt.x];
      if (!spec) return false;
      if (!allowCornerFallback && isOuterCornerClosedMask(spec.closedMask)) return false;
      return true;
    });

    if (validCandidates.length === 0) return;

    const pickBest = (targetIdx: number): { x: number; y: number } | null => {
      let best: { x: number; y: number } | null = null;
      let bestScore = Infinity;
      const targetPt = span[Math.min(span.length - 1, Math.max(0, targetIdx))];
      for (const pt of validCandidates) {
        const cid = compIds[pt.y][pt.x];
        if (cid !== -1 && isTooCloseToCompAnchor(cid, pt.x, pt.y)) continue;
        const dist = Math.abs(pt.x - targetPt.x) + Math.abs(pt.y - targetPt.y);
        const blockPenalty = isClearEntry(pt, bit) ? 0 : 100;
        const score = dist + blockPenalty;
        if (score < bestScore) {
          bestScore = score;
          best = pt;
        }
      }
      return best;
    };

    const picks: Array<{ x: number; y: number }> = [];
    if (span.length >= 7) {
      const p1 = pickBest(Math.floor(span.length * 0.28));
      if (p1) picks.push(p1);
      const p2 = pickBest(Math.floor(span.length * 0.72));
      if (p2 && (!p1 || Math.abs(p2.x - p1.x) + Math.abs(p2.y - p1.y) >= MIN_STAIR_SPACING)) {
        picks.push(p2);
      }
    } else {
      const mid = pickBest(Math.floor(span.length / 2));
      if (mid) picks.push(mid);
    }

    for (const pt of picks) {
      const cid = compIds[pt.y][pt.x];
      if (cid !== -1 && isTooCloseToCompAnchor(cid, pt.x, pt.y)) continue;
      result[pt.y][pt.x] = (result[pt.y][pt.x] ?? 0) | bit;
      if (cid !== -1) compStairAnchors[cid].push(pt);
    }
  };

  // Pass 1: Straight (non-corner) exterior boundary segments across all 4 cardinal directions
  for (const bit of [ORTHO_DIR_N, ORTHO_DIR_S]) {
    for (let y = 1; y < height - 1; y++) {
      let span: Array<{ x: number; y: number }> = [];
      for (let x = 1; x < width - 1; x++) {
        if (isSpanMember(x, y, bit)) {
          span.push({ x, y });
        } else if (span.length > 0) {
          assignRunStairs(span, bit, false);
          span = [];
        }
      }
      if (span.length > 0) assignRunStairs(span, bit, false);
    }
  }

  for (const bit of [ORTHO_DIR_W, ORTHO_DIR_E]) {
    for (let x = 1; x < width - 1; x++) {
      let span: Array<{ x: number; y: number }> = [];
      for (let y = 1; y < height - 1; y++) {
        if (isSpanMember(x, y, bit)) {
          span.push({ x, y });
        } else if (span.length > 0) {
          assignRunStairs(span, bit, false);
          span = [];
        }
      }
      if (span.length > 0) assignRunStairs(span, bit, false);
    }
  }

  // Pass 2 (safety fallback): Only if an enclosed plateau component has zero stairs and zero
  // connected stair/bridge doorways, ensure it receives 1-2 well-spaced exits without double-stacking.
  for (let cid = 0; cid < compTiles.length; cid++) {
    if (compHasRailingDoorway[cid] || compStairAnchors[cid].length > 0) continue;
    const candidates: Array<{ x: number; y: number; bit: number; clear: boolean }> = [];
    for (const pt of compTiles[cid]) {
      for (const bit of [ORTHO_DIR_S, ORTHO_DIR_N, ORTHO_DIR_E, ORTHO_DIR_W]) {
        if (!canPlaceStairOnSide(pt.x, pt.y, bit)) continue;
        candidates.push({ x: pt.x, y: pt.y, bit, clear: isClearEntry(pt, bit) });
      }
    }
    if (candidates.length === 0) continue;
    candidates.sort((a, b) => Number(b.clear) - Number(a.clear));
    const maxFallback = compTiles[cid].length >= 4 ? 2 : 1;
    let added = 0;
    for (const cand of candidates) {
      if (added >= maxFallback) break;
      if ((result[cand.y]?.[cand.x] ?? 0) !== 0) continue;
      if (added > 0 && isTooCloseToCompAnchor(cid, cand.x, cand.y)) continue;
      result[cand.y][cand.x] = (result[cand.y][cand.x] ?? 0) | cand.bit;
      compStairAnchors[cid].push({ x: cand.x, y: cand.y });
      added += 1;
    }
  }

  return sanitizeEdgeStairsGrid(result, floorTiles, floorRotations, platformOverlays);
}

export function getEdgeFamilyFromFloorAndOverlay(
  floorKey: string | null | undefined,
  overlayKey: string | null | undefined
): OrthoAutotileFamily | null {
  const oFam = getOrthoFamilyFromKey(overlayKey);
  if (oFam && isEdgeAutotileFamily(oFam)) return oFam;
  const fFam = getOrthoFamilyFromKey(floorKey);
  if (fFam && isEdgeAutotileFamily(fFam)) return fFam;
  return null;
}
