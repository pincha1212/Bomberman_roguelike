export const CLIFF_NEIGHBOR_BIT = {
  north: 1,
  east: 2,
  south: 4,
  west: 8,
  northEast: 16,
  southEast: 32,
  southWest: 64,
  northWest: 128,
} as const;

export type CliffDirection = 'north' | 'east' | 'south' | 'west';
export type CliffCornerKind = 'convex' | 'concave' | 'saddle' | 'step';
export type CliffQuadrant = 'northWest' | 'northEast' | 'southEast' | 'southWest';
export type CliffMaterial =
  | 'earth' | 'stone' | 'wood' | 'sand' | 'ice'
  | 'water' | 'moss' | 'volcanic' | 'coral' | 'obsidian';

export interface CliffNeighborMasks {
  sameMask: number;
  lowerMask: number;
  higherMask: number;
  diagonalSameMask: number;
  diagonalLowerMask: number;
  diagonalHigherMask: number;
}

export interface CliffGridInput {
  elevationMap: readonly (readonly number[])[];
  materialMap?: readonly (readonly (string | null | undefined)[])[];
  voidMask?: readonly (readonly boolean[])[];
  fallbackTheme?: string;
}

export interface CliffFaceRun {
  direction: CliffDirection;
  startX: number;
  startY: number;
  length: number;
  highElevation: number;
  lowElevation: number;
  delta: number;
  material: CliffMaterial;
  lowerMaterial: CliffMaterial;
  neighborMask: number;
  diagonalMask: number;
  seed: number;
}

export type CliffSurfaceRole = 'top_edge' | 'mid_wall' | 'bottom_base';

export interface CliffWallStack {
  direction: CliffDirection;
  startX: number;
  startY: number;
  baseX: number;
  baseY: number;
  topElevation: number;
  bottomElevation: number;
  delta: number;
  material: CliffMaterial;
  lowerMaterial: CliffMaterial;
  neighborMask: number;
  diagonalMask: number;
  seed: number;
  roles: CliffSurfaceRole[];
  spanLength: number;
}

export interface CliffCornerPatch {
  x: number;
  y: number;
  kind: CliffCornerKind;
  quadrant: CliffQuadrant;
  highElevation: number;
  lowElevation: number;
  delta: number;
  depthX: number;
  depthY: number;
  material: CliffMaterial;
  lowerMaterial: CliffMaterial;
  cardinalMask: number;
  diagonalMask: number;
  highMask: number;
  lowMask: number;
}

export interface CliffGeometry {
  faces: CliffFaceRun[];
  rims: CliffFaceRun[];
  stacks: CliffWallStack[];
  corners: CliffCornerPatch[];
}

const CARDINAL_NEIGHBORS: readonly {
  direction: CliffDirection; dx: number; dy: number; bit: number;
}[] = [
  { direction: 'north', dx: 0, dy: -1, bit: CLIFF_NEIGHBOR_BIT.north },
  { direction: 'east', dx: 1, dy: 0, bit: CLIFF_NEIGHBOR_BIT.east },
  { direction: 'south', dx: 0, dy: 1, bit: CLIFF_NEIGHBOR_BIT.south },
  { direction: 'west', dx: -1, dy: 0, bit: CLIFF_NEIGHBOR_BIT.west },
];

const DIAGONAL_NEIGHBORS: readonly { dx: number; dy: number; bit: number }[] = [
  { dx: 1, dy: -1, bit: CLIFF_NEIGHBOR_BIT.northEast },
  { dx: 1, dy: 1, bit: CLIFF_NEIGHBOR_BIT.southEast },
  { dx: -1, dy: 1, bit: CLIFF_NEIGHBOR_BIT.southWest },
  { dx: -1, dy: -1, bit: CLIFF_NEIGHBOR_BIT.northWest },
];

const QUADRANTS: readonly CliffQuadrant[] = ['northWest', 'northEast', 'southEast', 'southWest'];
const QUADRANT_BIT: Record<CliffQuadrant, number> = {
  northWest: 1, northEast: 2, southEast: 4, southWest: 8,
};
const OPPOSITE_QUADRANT: Record<CliffQuadrant, CliffQuadrant> = {
  northWest: 'southEast', northEast: 'southWest',
  southEast: 'northWest', southWest: 'northEast',
};

type CliffRunSignature = Pick<
  CliffFaceRun,
  'direction' | 'highElevation' | 'lowElevation' | 'delta' | 'material' | 'lowerMaterial'
>;

function normalizeElevation(value: number | undefined): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(32, Math.round(value ?? 0)));
}

function isInside(input: CliffGridInput, x: number, y: number): boolean {
  return y >= 0 && y < input.elevationMap.length && x >= 0 && x < (input.elevationMap[0]?.length ?? 0);
}

function readElevation(input: CliffGridInput, x: number, y: number): number | null {
  if (!isInside(input, x, y) || Boolean(input.voidMask?.[y]?.[x])) return null;
  return normalizeElevation(input.elevationMap[y]?.[x]);
}

export function resolveCliffMaterial(key: string | null | undefined, fallbackTheme = 'stone'): CliffMaterial {
  const value = (key ?? '').toLowerCase();
  if (value.startsWith('wood_') || value.startsWith('pathwood') || value.includes('plank')) return 'wood';
  if (value.startsWith('water_') || value.startsWith('pathwater')) return 'water';
  if (value.startsWith('sand_') || value.includes('sand')) return 'sand';
  if (value.startsWith('ice_') || value.includes('ice') || value.includes('snow')) return 'ice';
  if (value.startsWith('pathdirt_') || value.startsWith('pathblend_') || value.startsWith('grass_')) return 'earth';
  if (value === 'pathcliff_0' || value === 'pathcliff_1' || value === 'pathedge_0' || value === 'pathedge_1') {
    return 'earth';
  }
  if (
    value.startsWith('pathcliff_') || value.startsWith('pathedge_') ||
    value.startsWith('pathcobble_') || value.startsWith('pathpaving_') ||
    value.startsWith('cobble_') || value.startsWith('fortress_') ||
    value.startsWith('grate_') || value.startsWith('debris_')
  ) return 'stone';

  switch (fallbackTheme) {
    case 'ice': return 'ice';
    case 'volcanic': return 'volcanic';
    case 'moss': return 'moss';
    case 'coral': return 'coral';
    case 'obsidian': return 'obsidian';
    case 'sandstone': return 'sand';
    default: return 'earth';
  }
}

function materialAt(input: CliffGridInput, x: number, y: number): CliffMaterial {
  return resolveCliffMaterial(input.materialMap?.[y]?.[x], input.fallbackTheme);
}

export function analyzeCliffNeighbors(input: CliffGridInput, x: number, y: number): CliffNeighborMasks {
  const current = readElevation(input, x, y);
  const masks: CliffNeighborMasks = {
    sameMask: 0, lowerMask: 0, higherMask: 0,
    diagonalSameMask: 0, diagonalLowerMask: 0, diagonalHigherMask: 0,
  };
  if (current === null) return masks;

  for (const n of CARDINAL_NEIGHBORS) {
    const value = readElevation(input, x + n.dx, y + n.dy);
    if (value === null) continue;
    if (value === current) masks.sameMask |= n.bit;
    else if (value < current) masks.lowerMask |= n.bit;
    else masks.higherMask |= n.bit;
  }
  for (const n of DIAGONAL_NEIGHBORS) {
    const value = readElevation(input, x + n.dx, y + n.dy);
    if (value === null) continue;
    if (value === current) masks.diagonalSameMask |= n.bit;
    else if (value < current) masks.diagonalLowerMask |= n.bit;
    else masks.diagonalHigherMask |= n.bit;
  }
  return masks;
}

function sameRunSignature(a: CliffRunSignature, b: CliffRunSignature): boolean {
  return (
    a.direction === b.direction &&
    a.highElevation === b.highElevation &&
    a.lowElevation === b.lowElevation &&
    a.delta === b.delta &&
    a.material === b.material &&
    a.lowerMaterial === b.lowerMaterial
  );
}

function buildEdgeRuns(
  input: CliffGridInput,
  direction: CliffDirection,
  width: number,
  height: number
): CliffFaceRun[] {
  const horizontal = direction === 'north' || direction === 'south';
  const lineCount = horizontal ? height : width;
  const lineLength = horizontal ? width : height;
  const offset = CARDINAL_NEIGHBORS.find((n) => n.direction === direction)!;
  const runs: CliffFaceRun[] = [];

  for (let line = 0; line < lineCount; line++) {
    let position = 0;
    while (position < lineLength) {
      const x = horizontal ? position : line;
      const y = horizontal ? line : position;
      const current = readElevation(input, x, y);
      const neighbor = readElevation(input, x + offset.dx, y + offset.dy);
      if (current === null || neighbor === null || current <= neighbor) {
        position += 1;
        continue;
      }

      const signature: CliffRunSignature = {
        direction,
        highElevation: current,
        lowElevation: neighbor,
        delta: current - neighbor,
        material: materialAt(input, x, y),
        lowerMaterial: materialAt(input, x + offset.dx, y + offset.dy),
      };
      let length = 1;
      let neighborMask = analyzeCliffNeighbors(input, x, y).lowerMask;
      let diagonalMask = analyzeCliffNeighbors(input, x, y).diagonalLowerMask;

      while (position + length < lineLength) {
        const nextPosition = position + length;
        const nx = horizontal ? nextPosition : line;
        const ny = horizontal ? line : nextPosition;
        const nextHeight = readElevation(input, nx, ny);
        const nextLowHeight = readElevation(input, nx + offset.dx, ny + offset.dy);
        if (nextHeight === null || nextLowHeight === null || nextHeight <= nextLowHeight) break;

        const nextSignature: CliffRunSignature = {
          direction,
          highElevation: nextHeight,
          lowElevation: nextLowHeight,
          delta: nextHeight - nextLowHeight,
          material: materialAt(input, nx, ny),
          lowerMaterial: materialAt(input, nx + offset.dx, ny + offset.dy),
        };
        if (!sameRunSignature(signature, nextSignature)) break;

        const masks = analyzeCliffNeighbors(input, nx, ny);
        neighborMask |= masks.lowerMask;
        diagonalMask |= masks.diagonalLowerMask;
        length += 1;
      }

      const directionSalt = direction === 'north' ? 11 : direction === 'east' ? 23 : direction === 'south' ? 37 : 47;
      runs.push({
        ...signature,
        startX: x,
        startY: y,
        length,
        neighborMask,
        diagonalMask,
        seed: (x * 73856093) ^ (y * 19349663) ^ directionSalt,
      });
      position += length;
    }
  }
  return runs;
}

type CornerCell = { elevation: number; material: CliffMaterial; valid: boolean };

function countBits(value: number): number {
  let n = value >>> 0;
  let count = 0;
  while (n !== 0) {
    count += n & 1;
    n >>>= 1;
  }
  return count;
}

function buildCornerPatches(input: CliffGridInput, width: number, height: number): CliffCornerPatch[] {
  const patches: CliffCornerPatch[] = [];
  for (let y = 1; y < height; y++) {
    for (let x = 1; x < width; x++) {
      const coords: Record<CliffQuadrant, { x: number; y: number }> = {
        northWest: { x: x - 1, y: y - 1 },
        northEast: { x, y: y - 1 },
        southEast: { x, y },
        southWest: { x: x - 1, y },
      };
      const cells = {} as Record<CliffQuadrant, CornerCell>;
      for (const q of QUADRANTS) {
        const point = coords[q];
        const elevation = readElevation(input, point.x, point.y);
        cells[q] = {
          elevation: elevation ?? 0,
          material: materialAt(input, point.x, point.y),
          valid: elevation !== null,
        };
      }
      if (QUADRANTS.some((q) => !cells[q].valid)) continue;

      const values = QUADRANTS.map((q) => cells[q].elevation);
      const highElevation = Math.max(...values);
      const lowElevation = Math.min(...values);
      if (highElevation === lowElevation) continue;

      let highMask = 0;
      let lowMask = 0;
      for (const q of QUADRANTS) {
        if (cells[q].elevation === highElevation) highMask |= QUADRANT_BIT[q];
        if (cells[q].elevation === lowElevation) lowMask |= QUADRANT_BIT[q];
      }

      const cardinalMask =
        (cells.northWest.elevation !== cells.northEast.elevation ? 1 : 0) |
        (cells.northEast.elevation !== cells.southEast.elevation ? 2 : 0) |
        (cells.southWest.elevation !== cells.southEast.elevation ? 4 : 0) |
        (cells.northWest.elevation !== cells.southWest.elevation ? 8 : 0);
      const diagonalMask =
        ((highMask & 1) ? CLIFF_NEIGHBOR_BIT.northWest : 0) |
        ((highMask & 2) ? CLIFF_NEIGHBOR_BIT.northEast : 0) |
        ((highMask & 4) ? CLIFF_NEIGHBOR_BIT.southEast : 0) |
        ((highMask & 8) ? CLIFF_NEIGHBOR_BIT.southWest : 0);

      const highCount = countBits(highMask);
      const lowCount = countBits(lowMask);
      let kind: CliffCornerKind = 'step';
      let targetQuadrants: CliffQuadrant[] = [];

      if (highCount === 1 && lowCount === 1) {
        const highQ = QUADRANTS.find((candidate) => highMask & QUADRANT_BIT[candidate])!;
        const lowQ = QUADRANTS.find((candidate) => lowMask & QUADRANT_BIT[candidate])!;
        const outerQ = OPPOSITE_QUADRANT[highQ];
        if (lowQ === outerQ) {
          kind = 'saddle';
          targetQuadrants = [outerQ];
        } else {
          kind = 'step';
          targetQuadrants = [outerQ, lowQ];
        }
      } else if (highCount === 1) {
        kind = 'convex';
        const q = QUADRANTS.find((candidate) => highMask & QUADRANT_BIT[candidate])!;
        targetQuadrants = [OPPOSITE_QUADRANT[q]];
      } else if (lowCount === 1) {
        kind = 'concave';
        const q = QUADRANTS.find((candidate) => lowMask & QUADRANT_BIT[candidate])!;
        targetQuadrants = [q];
      } else if (highMask === 5 || highMask === 10 || lowMask === 5 || lowMask === 10) {
        kind = 'saddle';
        targetQuadrants = QUADRANTS.filter((q) => highMask & QUADRANT_BIT[q]).map((q) => OPPOSITE_QUADRANT[q]);
      } else {
        targetQuadrants = QUADRANTS.filter((q) => {
          if (!(highMask & QUADRANT_BIT[q])) return false;
          const i = QUADRANTS.indexOf(q);
          const prev = QUADRANTS[(i + 3) % 4];
          const next = QUADRANTS[(i + 1) % 4];
          return cells[prev].elevation < highElevation && cells[next].elevation < highElevation;
        }).map((q) => OPPOSITE_QUADRANT[q]);
      }

      const deltaX = Math.max(
        Math.abs(cells.northWest.elevation - cells.northEast.elevation),
        Math.abs(cells.southWest.elevation - cells.southEast.elevation)
      );
      const deltaY = Math.max(
        Math.abs(cells.northWest.elevation - cells.southWest.elevation),
        Math.abs(cells.northEast.elevation - cells.southEast.elevation)
      );
      const delta = highElevation - lowElevation;
      const depthX = Math.max(0.16, (deltaX || delta) * 0.18);
      const depthY = Math.max(0.16, (deltaY || delta) * 0.18);
      const highQ = QUADRANTS.find((q) => highMask & QUADRANT_BIT[q])!;
      const lowQ = QUADRANTS.find((q) => lowMask & QUADRANT_BIT[q])!;

      for (const q of [...new Set(targetQuadrants)]) {
        patches.push({
          x, y, kind, quadrant: q,
          highElevation, lowElevation, delta, depthX, depthY,
          material: cells[highQ].material,
          lowerMaterial: cells[lowQ].material,
          cardinalMask, diagonalMask, highMask, lowMask,
        });
      }
    }
  }
  return patches;
}


/**
 * Classifies one profile from the high side toward the lower side.
 * A fall is consumed as one unit: one top edge, zero or more wall rows,
 * and one base row. Equal-height rows inside the fall remain rock, not
 * new grass-topped steps.
 */
export function classifyCliffProfile(
  profile: readonly (number | null)[]
): (CliffSurfaceRole | null)[] {
  const roles: (CliffSurfaceRole | null)[] = Array.from({ length: profile.length }, () => null);
  let index = 0;

  while (index < profile.length - 1) {
    const current = profile[index];
    const above = index > 0 ? profile[index - 1] : null;
    const below = profile[index + 1];

    if (current === null || below === null) {
      index += 1;
      continue;
    }

    // Only the first high row of a descending profile receives grass.
    if (current > below && (above === null || current >= above)) {
      roles[index] = 'top_edge';

      let cursor = index + 1;
      let lowestIndex = cursor;
      let lowestHeight = profile[cursor] ?? current;

      // Follow a non-increasing profile. Equal rows stay in the same wall.
      // Keep the first row of the lowest plateau as the single base row.
      while (cursor + 1 < profile.length) {
        const rowHeight = profile[cursor];
        const nextHeight = profile[cursor + 1];
        if (rowHeight === null || nextHeight === null || nextHeight > rowHeight) break;

        cursor += 1;
        if (nextHeight < lowestHeight) {
          lowestHeight = nextHeight;
          lowestIndex = cursor;
        }
      }

      for (let wallIndex = index + 1; wallIndex < lowestIndex; wallIndex += 1) {
        roles[wallIndex] = 'mid_wall';
      }
      roles[lowestIndex] = 'bottom_base';
      index = lowestIndex + 1;
      continue;
    }

    // A profile clipped at the map boundary may begin inside an existing wall.
    if (above !== null && above > current && current > below) {
      roles[index] = 'mid_wall';
    } else if (above !== null && above > current && current === below) {
      let cursor = index;
      let hasFurtherDrop = false;
      while (cursor + 1 < profile.length) {
        const rowHeight = profile[cursor];
        const nextHeight = profile[cursor + 1];
        if (rowHeight === null || nextHeight === null || nextHeight > rowHeight) break;
        if (nextHeight < current) {
          hasFurtherDrop = true;
          break;
        }
        cursor += 1;
      }
      roles[index] = hasFurtherDrop ? 'mid_wall' : 'bottom_base';
    }

    index += 1;
  }

  return roles;
}


function mergeAdjacentCliffWallStacks(stacks: readonly CliffWallStack[]): CliffWallStack[] {
  const groups = new Map<string, CliffWallStack[]>();

  for (const stack of stacks) {
    const horizontalSpan = stack.direction === 'north' || stack.direction === 'south';
    const key = [
      stack.direction,
      horizontalSpan ? stack.startY : stack.startX,
      horizontalSpan ? stack.baseY : stack.baseX,
      stack.topElevation,
      stack.bottomElevation,
      stack.material,
      stack.lowerMaterial,
      stack.delta,
      stack.roles.join(','),
    ].join('|');

    const bucket = groups.get(key) ?? [];
    const last = bucket[bucket.length - 1];
    const nextLine = horizontalSpan ? stack.startX : stack.startY;
    const previousLine = last
      ? (horizontalSpan ? last.startX : last.startY) + last.spanLength
      : -1;

    if (last && nextLine === previousLine) {
      last.spanLength += 1;
      last.neighborMask |= stack.neighborMask;
      last.diagonalMask |= stack.diagonalMask;
    } else {
      bucket.push({ ...stack, spanLength: 1 });
    }
    groups.set(key, bucket);
  }

  return [...groups.values()].flat();
}

function pointForProfile(
  direction: CliffDirection,
  line: number,
  position: number,
  width: number,
  height: number
): { x: number; y: number } {
  switch (direction) {
    case 'south': return { x: line, y: position };
    case 'north': return { x: line, y: height - 1 - position };
    case 'east': return { x: position, y: line };
    case 'west': return { x: width - 1 - position, y: line };
  }
}

function buildCliffWallStacks(
  input: CliffGridInput,
  direction: CliffDirection,
  width: number,
  height: number
): CliffWallStack[] {
  const verticalProfile = direction === 'south' || direction === 'north';
  const lineCount = verticalProfile ? width : height;
  const profileLength = verticalProfile ? height : width;
  const stacks: CliffWallStack[] = [];

  for (let line = 0; line < lineCount; line += 1) {
    const points = Array.from({ length: profileLength }, (_, position) =>
      pointForProfile(direction, line, position, width, height)
    );
    const profile = points.map((point) => readElevation(input, point.x, point.y));
    const roles = classifyCliffProfile(profile);

    for (let position = 0; position < roles.length; position += 1) {
      if (roles[position] !== 'top_edge') continue;
      let basePosition = position + 1;
      while (basePosition < roles.length && roles[basePosition] !== 'bottom_base') {
        basePosition += 1;
      }
      if (basePosition >= roles.length) continue;

      const start = points[position];
      const base = points[basePosition];
      const topElevation = profile[position] ?? 0;
      const bottomElevation = profile[basePosition] ?? 0;
      const delta = Math.max(1, topElevation - bottomElevation);
      const masks = analyzeCliffNeighbors(input, start.x, start.y);
      const directionSalt =
        direction === 'north' ? 11 :
        direction === 'east' ? 23 :
        direction === 'south' ? 37 : 47;

      stacks.push({
        direction,
        startX: start.x,
        startY: start.y,
        baseX: base.x,
        baseY: base.y,
        topElevation,
        bottomElevation,
        delta,
        material: materialAt(input, start.x, start.y),
        lowerMaterial: materialAt(input, base.x, base.y),
        neighborMask: masks.lowerMask,
        diagonalMask: masks.diagonalLowerMask,
        seed: (position * 73856093) ^ (delta * 19349663) ^ directionSalt,
        roles: roles.slice(position, basePosition + 1).filter(
          (role): role is CliffSurfaceRole => role !== null
        ),
        spanLength: 1,
      });
    }
  }

  return stacks;
}

export function selectCliffWallTextureKey(
  material: CliffMaterial,
  delta: number,
  seed: number
): 'pathCliff_2' | 'pathCliff_3' | 'pathCliff_4' | 'pathCliff_5' {
  const hash = Math.abs(Math.imul(seed ^ (delta * 2654435761), 1597334677));
  const variant = hash % 2;
  if (delta >= 3) return variant === 0 ? 'pathCliff_4' : 'pathCliff_5';
  if (delta === 2) return 'pathCliff_4';
  return variant === 0 ? 'pathCliff_2' : 'pathCliff_3';
}

export function buildCliffGeometry(input: CliffGridInput): CliffGeometry {
  const height = input.elevationMap.length;
  const width = input.elevationMap[0]?.length ?? 0;
  if (width === 0 || height === 0) return { faces: [], rims: [], stacks: [], corners: [] };

  const rims = CARDINAL_NEIGHBORS.flatMap((n) =>
    buildEdgeRuns(input, n.direction, width, height)
  );
  const faces = rims;
  const stacks = mergeAdjacentCliffWallStacks(CARDINAL_NEIGHBORS.flatMap((n) =>
    buildCliffWallStacks(input, n.direction, width, height)
  ));
  return { faces, rims, stacks, corners: buildCornerPatches(input, width, height) };
}

export function getCliffFaceDepthPx(delta: number, tileSize: number): number {
  const levels = Math.max(1, Math.round(delta));
  return Math.round(tileSize * 0.2 + (levels - 1) * tileSize * 0.16);
}

export function selectCliffTextureKey(
  material: CliffMaterial,
  delta: number,
  seed: number
): 'pathCliff_0' | 'pathCliff_1' | 'pathCliff_2' | 'pathCliff_3' | 'pathCliff_4' | 'pathCliff_5' {
  const hash = Math.abs(Math.imul(seed ^ (delta * 2654435761), 1597334677));
  const variant = hash % 2;
  if (delta >= 2) return 'pathCliff_4';
  if (material === 'earth' || material === 'moss' || material === 'sand' || material === 'wood') {
    return variant === 0 ? 'pathCliff_0' : 'pathCliff_1';
  }
  return variant === 0 ? 'pathCliff_2' : 'pathCliff_3';
}

export function getCliffMaterialTint(material: CliffMaterial): string {
  switch (material) {
    case 'wood': return '#9b6336';
    case 'sand': return '#d0a45d';
    case 'ice': return '#a5d8ef';
    case 'water': return '#397e9e';
    case 'moss': return '#66824b';
    case 'volcanic': return '#80513f';
    case 'coral': return '#bd756b';
    case 'obsidian': return '#55536b';
    case 'stone': return '#a1a1aa';
    default: return '#a58a5e';
  }
}

export function getCliffMaterialBase(material: CliffMaterial): string {
  switch (material) {
    case 'wood': return '#60452f';
    case 'sand': return '#8b6c43';
    case 'ice': return '#58798d';
    case 'water': return '#315b73';
    case 'moss': return '#40583c';
    case 'volcanic': return '#4e3430';
    case 'coral': return '#75504b';
    case 'obsidian': return '#343442';
    case 'stone': return '#45464f';
    default: return '#584632';
  }
}
