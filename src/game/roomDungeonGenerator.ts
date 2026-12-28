import {
  canPlaceBridgeOverSurface,
  isBridgeFloorKey,
  isHazardousFloorKey,
  isLavaSurfaceKey,
  isWaterSurfaceKey,
  isWoodBridgeOrStairKey,
  ORTHO_DIR_E,
  ORTHO_DIR_N,
  ORTHO_DIR_S,
  ORTHO_DIR_W,
  type OrthoTileKey,
} from '../engine/orthogonalAutotileAtlas';
import type { AnyFloorTileKey } from '../engine/floorSpriteRegistry';
import {
  createSeededRng,
  hashSeed,
  type MapGenerationStyle,
} from './mapBiomeGenerator';
import { buildTerrainBarrierGrid } from './terrainBarriers';
import { TileType, type Direction, type GridPoint, type WallThemeId } from './types';

export type RoomConnectorKind = 'mixed' | 'stone_bridge' | 'stone_stairs' | 'wood_stairs';

export type ConcreteConnectorKind = Exclude<RoomConnectorKind, 'mixed'>;

export type RoomCompositionArchetype =
  | 'auto'
  | 'central_hub'
  | 'branching_loop'
  | 'grand_wings'
  | 'split_hazard'
  | 'terraced';

export type RoomSizeClass = 'small' | 'medium' | 'large';
export type RoomProportionClass = 'square' | 'rect' | 'elongated';
export type RoomRole = 'start' | 'hub' | 'side' | 'exit' | 'boss';
export type CrossingGeography = 'dry' | 'void' | 'water' | 'lava' | 'terrace';

export const ROOM_CONNECTOR_OPTIONS: ReadonlyArray<{
  id: RoomConnectorKind;
  label: string;
}> = [
  { id: 'mixed', label: 'Mixto' },
  { id: 'stone_bridge', label: 'Puente piedra' },
  { id: 'stone_stairs', label: 'Esc. piedra' },
  { id: 'wood_stairs', label: 'Esc. madera' },
] as const;

export const ROOM_COMPOSITION_OPTIONS: ReadonlyArray<{
  id: RoomCompositionArchetype;
  label: string;
}> = [
  { id: 'auto', label: 'Auto' },
  { id: 'central_hub', label: 'Sala central' },
  { id: 'branching_loop', label: 'Ramificada' },
  { id: 'grand_wings', label: 'Alas grandes' },
  { id: 'split_hazard', label: 'Río / Lava' },
  { id: 'terraced', label: 'Terrazas' },
] as const;

export interface GeneratedRoomRect {
  id: number;
  /** Left exterior wall X coordinate (inclusive) */
  x: number;
  /** Top exterior wall Y coordinate (inclusive) */
  y: number;
  /** Total width including left & right perimeter walls */
  w: number;
  /** Total height including top & bottom perimeter walls */
  h: number;
  /** Interior center X coordinate */
  cx: number;
  /** Interior center Y coordinate */
  cy: number;
  sizeClass: RoomSizeClass;
  proportion: RoomProportionClass;
  role: RoomRole;
  doorways: GridPoint[];
}

export interface GeneratedRoomCorridor {
  fromRoomId: number;
  toRoomId: number;
  connector: ConcreteConnectorKind;
  geography: CrossingGeography;
  cells: GridPoint[];
  endpoints: [GridPoint, GridPoint];
  length: number;
}

export interface RoomConnectivityValidation {
  valid: boolean;
  reachableRoomIds: number[];
  unreachableRoomIds: number[];
  woodOnLavaCells: GridPoint[];
  blockedDoorways: GridPoint[];
  disconnectedBridges: GridPoint[];
  hazardWithoutBridgeCells: GridPoint[];
  unreachableSpawns: GridPoint[];
}

export interface ConnectedRoomsOptions {
  width: number;
  height: number;
  targetRooms?: number;
  connectorKind?: RoomConnectorKind;
  composition?: RoomCompositionArchetype;
  style?: MapGenerationStyle;
  wallTheme?: WallThemeId;
  seed?: string | number;
  includeBlocks?: boolean;
  addLoops?: boolean;
  /** Forces boss arena clearance inside the central/largest chamber */
  isBoss?: boolean;
  /** Allows water/lava rivers separating sectors based on biome (defaults true) */
  allowBiomeHazards?: boolean;
}

export interface ConnectedRoomsResult {
  width: number;
  height: number;
  wallTheme: WallThemeId;
  composition: Exclude<RoomCompositionArchetype, 'auto'>;
  tiles: TileType[][];
  rotations: (0 | 1 | 2 | 3)[][];
  voidMask: boolean[][];
  floorTiles: (AnyFloorTileKey | null)[][];
  floorRotations: (0 | 1 | 2 | 3)[][];
  platformOverlays: (OrthoTileKey | null)[][];
  rooms: GeneratedRoomRect[];
  corridors: GeneratedRoomCorridor[];
  spawnPoints: GridPoint[];
  entrance: GridPoint;
  exit: GridPoint;
  validation: RoomConnectivityValidation;
  ascii: string;
}

function resolveBiomeHazardKind(theme: WallThemeId, rng: () => number): 'water' | 'lava' {
  if (theme === 'volcanic' || theme === 'obsidian') return 'lava';
  if (theme === 'ice' || theme === 'moss' || theme === 'coral') return 'water';
  // stone / sandstone mostly water moats, rare ancient lava chasm
  return rng() < 0.85 ? 'water' : 'lava';
}

function resolveStoneCrossingKeyForMask(mask: number): OrthoTileKey {
  if (mask === (ORTHO_DIR_E | ORTHO_DIR_W)) return 'pathStairs_m_10_0';
  if (mask === (ORTHO_DIR_N | ORTHO_DIR_S)) return 'pathStairs_m_5_0';
  if (mask > 0 && mask <= 15) {
    return `pathStairs_m_${mask}_0` as OrthoTileKey;
  }
  return 'pathBridge_8';
}

function resolveWoodCrossingKeyForMask(
  mask: number,
  connector: ConcreteConnectorKind
): OrthoTileKey {
  if (connector === 'wood_stairs') {
    if (mask === (ORTHO_DIR_E | ORTHO_DIR_W) || mask === ORTHO_DIR_E || mask === ORTHO_DIR_W) {
      return 'pathWoodStairs_1';
    }
    if (mask === (ORTHO_DIR_N | ORTHO_DIR_S) || mask === ORTHO_DIR_N || mask === ORTHO_DIR_S) {
      return 'pathWoodStairs_0';
    }
    return `pathWoodStairs_m_${mask}_0` as OrthoTileKey;
  }
  if (mask === (ORTHO_DIR_E | ORTHO_DIR_W) || mask === ORTHO_DIR_E || mask === ORTHO_DIR_W) {
    return 'pathBridge_0';
  }
  if (mask === (ORTHO_DIR_N | ORTHO_DIR_S) || mask === ORTHO_DIR_N || mask === ORTHO_DIR_S) {
    return 'pathBridge_1';
  }
  return `pathBridge_m_${mask}_0` as OrthoTileKey;
}

function resolveConcreteConnectorForGeography(
  kind: RoomConnectorKind,
  geography: CrossingGeography,
  isHoriz: boolean,
  theme: WallThemeId,
  rng: () => number
): ConcreteConnectorKind {
  // Logical material law: wood burns on lava -> ALWAYS stone on lava!
  if (geography === 'lava') {
    return kind === 'stone_stairs' ? 'stone_stairs' : 'stone_bridge';
  }
  if (kind !== 'mixed') return kind;
  if (geography === 'terrace') {
    return theme === 'moss' || theme === 'sandstone' ? 'wood_stairs' : 'stone_stairs';
  }
  if (geography === 'water') {
    if (theme === 'moss' || theme === 'sandstone') {
      return rng() < 0.72 ? 'wood_stairs' : 'stone_bridge';
    }
    return rng() < 0.55 ? 'stone_bridge' : 'wood_stairs';
  }
  // void chasm
  if (isHoriz) {
    return theme === 'volcanic' || theme === 'obsidian' || theme === 'stone'
      ? 'stone_bridge'
      : rng() < 0.65
        ? 'stone_bridge'
        : 'wood_stairs';
  }
  const r = rng();
  if (r < 0.5) return 'stone_stairs';
  if (r < 0.8) return 'stone_bridge';
  return 'wood_stairs';
}

function pickDryRoomFloorKey(
  theme: WallThemeId,
  roomIdx: number,
  gx: number,
  gy: number,
  style: MapGenerationStyle
): AnyFloorTileKey {
  const alt = (gx + gy) % 2 === 0;
  if (style === 'classic') {
    return alt ? 'pathFill_8' : 'pathFill_11';
  }
  // Strictly dry, non-hazardous atlas fills harmonized to the single level biome
  if (theme === 'moss') {
    return roomIdx % 2 === 0
      ? alt ? 'pathFill_0' : 'pathFill_4'
      : alt ? 'pathFill_8' : 'pathFill_0';
  }
  if (theme === 'sandstone') {
    return roomIdx % 2 === 0
      ? alt ? 'pathFill_4' : 'pathFill_7'
      : alt ? 'pathFill_7' : 'pathFill_11';
  }
  if (theme === 'volcanic' || theme === 'obsidian') {
    return roomIdx % 2 === 0
      ? alt ? 'pathFill_6' : 'pathFill_11'
      : alt ? 'pathFill_8' : 'pathFill_6';
  }
  if (theme === 'ice' || theme === 'coral') {
    return roomIdx % 2 === 0
      ? alt ? 'pathFill_11' : 'pathFill_7'
      : alt ? 'pathFill_8' : 'pathFill_11';
  }
  // stone (default)
  const mod = roomIdx % 3;
  if (mod === 0) return alt ? 'pathFill_8' : 'pathFill_11';
  if (mod === 1) return alt ? 'pathFill_6' : 'pathFill_7';
  return alt ? 'pathFill_11' : 'pathFill_6';
}

function rectsOverlapWithGap(
  a: { x: number; y: number; w: number; h: number },
  b: { x: number; y: number; w: number; h: number },
  gap: number
): boolean {
  return !(
    a.x + a.w + gap <= b.x ||
    b.x + b.w + gap <= a.x ||
    a.y + a.h + gap <= b.y ||
    b.y + b.h + gap <= a.y
  );
}

function classifySizeAndProportion(w: number, h: number): {
  sizeClass: RoomSizeClass;
  proportion: RoomProportionClass;
} {
  const area = (w - 2) * (h - 2);
  const sizeClass: RoomSizeClass = area >= 44 ? 'large' : area >= 25 ? 'medium' : 'small';
  const ratio = Math.max(w / Math.max(1, h), h / Math.max(1, w));
  const proportion: RoomProportionClass = ratio >= 1.42 ? 'elongated' : ratio >= 1.18 ? 'rect' : 'square';
  return { sizeClass, proportion };
}

function resolveArchetype(
  requested: RoomCompositionArchetype | undefined,
  theme: WallThemeId,
  desiredRooms: number,
  rng: () => number
): Exclude<RoomCompositionArchetype, 'auto'> {
  if (requested && requested !== 'auto') return requested;
  if (desiredRooms <= 2) return 'split_hazard';
  const pool: Exclude<RoomCompositionArchetype, 'auto'>[] =
    theme === 'volcanic' || theme === 'obsidian' || theme === 'coral' || theme === 'moss'
      ? ['split_hazard', 'central_hub', 'branching_loop', 'grand_wings', 'terraced']
      : ['central_hub', 'branching_loop', 'grand_wings', 'split_hazard', 'terraced'];
  return pool[Math.floor(rng() * pool.length)];
}

function pickVariableRoomDims(
  archetype: Exclude<RoomCompositionArchetype, 'auto'>,
  index: number,
  desiredRooms: number,
  width: number,
  height: number,
  rng: () => number
): { w: number; h: number } {
  const tight = desiredRooms >= 9;
  const maxAllowedW = Math.min(13, Math.max(7, Math.floor(width * (desiredRooms <= 3 ? 0.39 : 0.33))));
  const maxAllowedH = Math.min(10, Math.max(6, Math.floor(height * (desiredRooms <= 3 ? 0.44 : 0.35))));

  if (archetype === 'central_hub' && index === 0) {
    // Commanding central chamber (large, rectangular or square)
    const w = Math.min(maxAllowedW + 1, Math.max(9, Math.floor(width * 0.34)));
    const h = Math.min(maxAllowedH, Math.max(8, Math.floor(height * 0.34)));
    return { w, h };
  }
  if (archetype === 'grand_wings' && (index === 0 || index === 1)) {
    // Two elongated monumental wings
    const horizWing = rng() < 0.55;
    if (horizWing) {
      return { w: Math.min(12, maxAllowedW + 1), h: Math.max(6, Math.min(8, maxAllowedH - 1)) };
    }
    return { w: Math.max(6, Math.min(8, maxAllowedW - 1)), h: Math.min(10, maxAllowedH + 1) };
  }

  // Controlled mix of small, medium & elongated rooms (never identical boxes!)
  const bucket = (index + Math.floor(rng() * 3)) % 4;
  if (tight) {
    if (bucket === 0) return { w: 6, h: 6 };
    if (bucket === 1) return { w: 8, h: 6 };
    if (bucket === 2) return { w: 6, h: 7 };
    return { w: 7, h: 6 };
  }
  if (bucket === 0) {
    // small square
    return { w: 6, h: 6 };
  }
  if (bucket === 1) {
    // medium horizontal elongated
    return {
      w: Math.min(maxAllowedW, 9 + Math.floor(rng() * 2)),
      h: Math.min(maxAllowedH, 6 + Math.floor(rng() * 2)),
    };
  }
  if (bucket === 2) {
    // medium vertical rectangular
    return {
      w: Math.min(maxAllowedW, 6 + Math.floor(rng() * 2)),
      h: Math.min(maxAllowedH, 8 + Math.floor(rng() * 2)),
    };
  }
  // balanced medium-large
  return {
    w: Math.min(maxAllowedW, 8 + Math.floor(rng() * 3)),
    h: Math.min(maxAllowedH, 7 + Math.floor(rng() * 2)),
  };
}

/**
 * Automated BFS / flood-fill validator operating on real walkable terrain rules
 * (solid walls, unbridged void, unbridged water/lava, and forbidden wood-on-lava checks).
 */
export function validateConnectedRoomsMap(result: {
  width: number;
  height: number;
  tiles: TileType[][];
  voidMask: boolean[][];
  floorTiles: (AnyFloorTileKey | null)[][];
  floorRotations?: (0 | 1 | 2 | 3)[][];
  platformOverlays: (OrthoTileKey | null)[][];
  rooms: GeneratedRoomRect[];
  corridors: GeneratedRoomCorridor[];
  spawnPoints: GridPoint[];
  entrance: GridPoint;
}): RoomConnectivityValidation {
  const {
    width,
    height,
    tiles,
    voidMask,
    floorTiles,
    floorRotations,
    platformOverlays,
    rooms,
    corridors,
    spawnPoints,
    entrance,
  } = result;

  const barrierGrid = buildTerrainBarrierGrid(
    floorTiles,
    floorRotations ?? floorTiles.map((row) => row.map(() => 0)),
    platformOverlays
  );

  const isCellWalkable = (x: number, y: number): boolean => {
    if (x < 0 || y < 0 || x >= width || y >= height) return false;
    if (tiles[y][x] === TileType.WALL) return false;
    const fk = floorTiles[y]?.[x] ?? null;
    const ov = platformOverlays[y]?.[x] ?? null;
    if (voidMask[y][x] && !isBridgeFloorKey(ov) && !isBridgeFloorKey(fk)) return false;
    if (isHazardousFloorKey(fk, ov)) return false;
    return true;
  };

  const CARDINAL_STEPS: ReadonlyArray<{ dx: number; dy: number; dir: Direction }> = [
    { dx: 1, dy: 0, dir: 'right' },
    { dx: -1, dy: 0, dir: 'left' },
    { dx: 0, dy: 1, dir: 'down' },
    { dx: 0, dy: -1, dir: 'up' },
  ];

  const woodOnLavaCells: GridPoint[] = [];
  const hazardWithoutBridgeCells: GridPoint[] = [];
  const disconnectedBridges: GridPoint[] = [];
  const blockedDoorways: GridPoint[] = [];

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const fk = floorTiles[y]?.[x] ?? null;
      const ov = platformOverlays[y]?.[x] ?? null;
      if (isLavaSurfaceKey(fk) && (isWoodBridgeOrStairKey(ov) || isWoodBridgeOrStairKey(fk))) {
        woodOnLavaCells.push({ x, y });
      }
      if ((isBridgeFloorKey(ov) || isBridgeFloorKey(fk)) && tiles[y][x] !== TileType.WALL) {
        let openNeighbors = 0;
        for (const step of CARDINAL_STEPS) {
          const nx = x + step.dx;
          const ny = y + step.dy;
          if (isCellWalkable(nx, ny) && barrierGrid.canCrossEdge(x, y, step.dir)) {
            openNeighbors++;
          }
        }
        if (openNeighbors === 0) {
          disconnectedBridges.push({ x, y });
        }
      }
    }
  }

  for (const r of rooms) {
    for (const dp of r.doorways) {
      if (!isCellWalkable(dp.x, dp.y)) blockedDoorways.push(dp);
    }
  }

  for (const c of corridors) {
    for (const cell of c.cells) {
      const fk = floorTiles[cell.y]?.[cell.x] ?? null;
      const ov = platformOverlays[cell.y]?.[cell.x] ?? null;
      if (isHazardousFloorKey(fk, ov)) {
        hazardWithoutBridgeCells.push(cell);
      }
    }
  }

  // BFS from entrance across truly walkable cells (respecting bridges, railings & stairs barriers)
  const visited = new Set<string>();
  const q: GridPoint[] = [];
  if (isCellWalkable(entrance.x, entrance.y)) {
    q.push(entrance);
    visited.add(`${entrance.x},${entrance.y}`);
  }
  while (q.length > 0) {
    const cur = q.shift()!;
    for (const step of CARDINAL_STEPS) {
      const nx = cur.x + step.dx;
      const ny = cur.y + step.dy;
      if (!isCellWalkable(nx, ny)) continue;
      if (!barrierGrid.canCrossEdge(cur.x, cur.y, step.dir)) continue;
      const k = `${nx},${ny}`;
      if (visited.has(k)) continue;
      visited.add(k);
      q.push({ x: nx, y: ny });
    }
  }

  const reachableRoomIds: number[] = [];
  const unreachableRoomIds: number[] = [];
  for (const r of rooms) {
    let ok = false;
    for (let y = r.y + 1; y < r.y + r.h - 1 && !ok; y++) {
      for (let x = r.x + 1; x < r.x + r.w - 1; x++) {
        if (visited.has(`${x},${y}`)) {
          ok = true;
          break;
        }
      }
    }
    if (ok) reachableRoomIds.push(r.id);
    else unreachableRoomIds.push(r.id);
  }

  const unreachableSpawns = spawnPoints.filter((sp) => !visited.has(`${sp.x},${sp.y}`));

  const valid =
    unreachableRoomIds.length === 0 &&
    woodOnLavaCells.length === 0 &&
    blockedDoorways.length === 0 &&
    disconnectedBridges.length === 0 &&
    hazardWithoutBridgeCells.length === 0 &&
    unreachableSpawns.length === 0 &&
    spawnPoints.length >= 4;

  return {
    valid,
    reachableRoomIds,
    unreachableRoomIds,
    woodOnLavaCells,
    blockedDoorways,
    disconnectedBridges,
    hazardWithoutBridgeCells,
    unreachableSpawns,
  };
}

function buildConnectedRoomsAttempt(
  options: ConnectedRoomsOptions,
  attemptSeed: string
): ConnectedRoomsResult {
  // 1. Bounds and base grid
  const width = Math.max(19, Math.min(45, Math.floor(options.width)));
  const height = Math.max(15, Math.min(35, Math.floor(options.height)));
  const desiredRooms = Math.max(2, Math.min(12, Math.floor(options.targetRooms ?? 5)));
  const wallTheme: WallThemeId = options.wallTheme ?? 'stone';
  const connectorMode: RoomConnectorKind = options.connectorKind ?? 'mixed';
  const style: MapGenerationStyle = options.style ?? 'mixed';
  const includeBlocks = options.includeBlocks ?? true;
  const addLoops = options.addLoops ?? desiredRooms >= 3;
  const allowBiomeHazards = options.allowBiomeHazards ?? true;
  const isBoss = options.isBoss ?? false;
  const rng = createSeededRng(hashSeed(attemptSeed));
  const archetype = resolveArchetype(options.composition, wallTheme, desiredRooms, rng);

  // Start everything as abyss void; biome river bands carve water/lava strips cleanly in step 4
  const tiles: TileType[][] = Array.from({ length: height }, () =>
    Array.from({ length: width }, () => TileType.WALL)
  );
  const rotations: (0 | 1 | 2 | 3)[][] = Array.from({ length: height }, () =>
    Array.from({ length: width }, () => 0 as const)
  );
  const voidMask: boolean[][] = Array.from({ length: height }, () =>
    Array.from({ length: width }, () => true)
  );
  const floorTiles: (AnyFloorTileKey | null)[][] = Array.from({ length: height }, () =>
    Array.from({ length: width }, () => null)
  );
  const floorRotations: (0 | 1 | 2 | 3)[][] = Array.from({ length: height }, () =>
    Array.from({ length: width }, () => 0 as const)
  );
  const platformOverlays: (OrthoTileKey | null)[][] = Array.from({ length: height }, () =>
    Array.from({ length: width }, () => null)
  );

  // 2. Controlled distribution of variable-sized rooms (small / medium / large; square / rect / elongated)
  const rooms: GeneratedRoomRect[] = [];
  const gap = desiredRooms >= 9 ? 1 : 2;

  const pushRoom = (rx: number, ry: number, rw: number, rh: number, role: RoomRole = 'side') => {
    const { sizeClass, proportion } = classifySizeAndProportion(rw, rh);
    rooms.push({
      id: rooms.length,
      x: rx,
      y: ry,
      w: rw,
      h: rh,
      cx: rx + Math.floor(rw / 2),
      cy: ry + Math.floor(rh / 2),
      sizeClass,
      proportion,
      role,
      doorways: [],
    });
  };

  // Seed archetype anchor rooms first for intentional, non-grid silhouettes
  if (archetype === 'central_hub') {
    const dims = pickVariableRoomDims(archetype, 0, desiredRooms, width, height, rng);
    const rx = Math.max(2, Math.min(width - dims.w - 2, Math.floor((width - dims.w) / 2) + (rng() < 0.5 ? -1 : 1)));
    const ry = Math.max(2, Math.min(height - dims.h - 2, Math.floor((height - dims.h) / 2)));
    pushRoom(rx, ry, dims.w, dims.h, isBoss ? 'boss' : 'hub');
  } else if (archetype === 'grand_wings') {
    const d1 = pickVariableRoomDims(archetype, 0, desiredRooms, width, height, rng);
    const d2 = pickVariableRoomDims(archetype, 1, desiredRooms, width, height, rng);
    pushRoom(1, 1 + Math.floor(rng() * Math.max(1, Math.min(3, height - d1.h - 2))), d1.w, d1.h, 'start');
    const r2x = Math.max(rooms[0].x + rooms[0].w + 3, width - d2.w - 1);
    const r2y = Math.max(1, height - d2.h - 1 - Math.floor(rng() * Math.max(1, Math.min(3, height - d2.h - 2))));
    if (r2x + d2.w < width && !rectsOverlapWithGap(rooms[0], { x: r2x, y: r2y, w: d2.w, h: d2.h }, gap)) {
      pushRoom(r2x, r2y, d2.w, d2.h, isBoss ? 'boss' : 'exit');
    }
  }

  for (let attempt = 0; attempt < 280 && rooms.length < desiredRooms; attempt++) {
    const dims = pickVariableRoomDims(archetype, rooms.length, desiredRooms, width, height, rng);
    const maxStartX = width - dims.w - 1;
    const maxStartY = height - dims.h - 1;
    if (maxStartX < 1 || maxStartY < 1) continue;

    let rx: number;
    let ry: number;
    if (rooms.length === 0) {
      rx = 1 + Math.floor(rng() * Math.max(1, Math.min(4, maxStartX)));
      ry = 1 + Math.floor(rng() * Math.max(1, Math.min(3, maxStartY)));
    } else if (rooms.length === 1 && desiredRooms >= 2) {
      const spanX = Math.max(1, Math.min(4, maxStartX));
      const spanY = Math.max(1, Math.min(3, maxStartY));
      rx = Math.max(1, maxStartX - Math.floor(rng() * spanX));
      ry = Math.max(1, maxStartY - Math.floor(rng() * spanY));
    } else {
      rx = 1 + Math.floor(rng() * maxStartX);
      ry = 1 + Math.floor(rng() * maxStartY);
    }

    const cand = { x: rx, y: ry, w: dims.w, h: dims.h };
    if (rooms.some((r) => rectsOverlapWithGap(r, cand, gap))) continue;
    pushRoom(rx, ry, dims.w, dims.h, 'side');
  }

  // Fallback asymmetric pair guarantees >= 2 rooms even on compact boards
  if (rooms.length < 2) {
    rooms.length = 0;
    const w1 = Math.max(6, Math.min(10, Math.floor((width - 5) / 2)));
    const h1 = Math.max(6, Math.min(8, height - 6));
    pushRoom(1, 1, w1, h1, 'start');
    const w2 = Math.max(6, Math.min(9, width - w1 - 5));
    const h2 = Math.max(6, Math.min(9, height - 4));
    const x2 = Math.max(1 + w1 + 2, width - w2 - 1);
    const y2 = Math.max(1, height - h2 - 1);
    pushRoom(x2, y2, Math.min(w2, width - x2 - 1), h2, 'exit');
  }

  // Pick biome river/hazard geography band if active
  const primaryHazard = resolveBiomeHazardKind(wallTheme, rng);
  const useHazardRiver =
    allowBiomeHazards &&
    (archetype === 'split_hazard' ||
      (archetype !== 'terraced' &&
        rng() <
          (wallTheme === 'volcanic' ||
          wallTheme === 'obsidian' ||
          wallTheme === 'coral' ||
          wallTheme === 'moss'
            ? 0.72
            : 0.45)));

  // Compute room centroid spread so rivers slice organically BETWEEN rooms instead of cutting empty margins
  const riverIsVert = rng() < 0.55;
  const axisMax = riverIsVert ? width : height;
  const crossMax = riverIsVert ? height : width;
  const roomCenters = rooms.map((r) => (riverIsVert ? r.cx : r.cy)).sort((a, b) => a - b);
  let weightedCenter = Math.floor(axisMax * (0.4 + rng() * 0.2));
  if (roomCenters.length >= 2) {
    let bestGap = -1;
    for (let i = 0; i < roomCenters.length - 1; i++) {
      const gapSpan = roomCenters[i + 1] - roomCenters[i];
      if (gapSpan > bestGap) {
        bestGap = gapSpan;
        weightedCenter = Math.floor((roomCenters[i] + roomCenters[i + 1]) / 2);
      }
    }
  }
  const baseRiverCenter = Math.max(4, Math.min(axisMax - 5, weightedCenter));
  const curveAmp1 = 1.1 + rng() * 1.65;
  const curveAmp2 = 0.4 + rng() * 0.75;
  const curveFreq1 = (Math.PI * (1.2 + rng() * 1.0)) / Math.max(10, crossMax);
  const curveFreq2 = (Math.PI * (2.6 + rng() * 1.2)) / Math.max(10, crossMax);
  const curvePhase1 = rng() * Math.PI * 2;
  const curvePhase2 = rng() * Math.PI * 2;
  const widthPhase = rng() * Math.PI * 2;
  const baseWidth = 2 + (rng() < 0.35 ? 1 : 0);

  const riverSpanByCoord = new Array<{ start: number; end: number }>(crossMax);
  for (let t = 0; t < crossMax; t++) {
    const wave =
      Math.sin(t * curveFreq1 + curvePhase1) * curveAmp1 +
      Math.cos(t * curveFreq2 + curvePhase2) * curveAmp2;
    const widthPulse = Math.sin(t * curveFreq1 * 1.45 + widthPhase);
    const localW = Math.max(2, Math.min(4, baseWidth + (widthPulse > 0.48 ? 1 : widthPulse < -0.68 ? -1 : 0)));
    const center = Math.round(baseRiverCenter + wave);
    const half = Math.floor(localW / 2);
    const start = Math.max(2, Math.min(axisMax - localW - 2, center - half));
    riverSpanByCoord[t] = { start, end: start + localW - 1 };
  }

  const isInRiverBand = (x: number, y: number): boolean => {
    if (!useHazardRiver) return false;
    const t = riverIsVert ? y : x;
    const a = riverIsVert ? x : y;
    const span = riverSpanByCoord[t];
    if (!span) return false;
    return a >= span.start && a <= span.end;
  };

  // Mark room footprint mask & paint room interiors (dry biome-matched floors!)
  const roomCellMask: boolean[][] = Array.from({ length: height }, () =>
    Array.from({ length: width }, () => false)
  );
  for (const room of rooms) {
    for (let y = room.y; y < room.y + room.h; y++) {
      for (let x = room.x; x < room.x + room.w; x++) {
        voidMask[y][x] = false;
        roomCellMask[y][x] = true;
        const isPerimeter =
          x === room.x || y === room.y || x === room.x + room.w - 1 || y === room.y + room.h - 1;
        if (isPerimeter) {
          tiles[y][x] = TileType.WALL;
        } else {
          tiles[y][x] = TileType.EMPTY;
          floorTiles[y][x] = pickDryRoomFloorKey(wallTheme, room.id, x, y, style);
        }
      }
    }
  }

  // Paint living meandering biome river/lava bands outside rooms (never flooding room interiors!)
  if (useHazardRiver) {
    const riverCells: GridPoint[] = [];
    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        if (roomCellMask[y][x]) continue;
        if (!isInRiverBand(x, y)) continue;
        voidMask[y][x] = false;
        tiles[y][x] = TileType.EMPTY;
        const alt = (x + y) % 2 === 0;
        floorTiles[y][x] =
          primaryHazard === 'lava'
            ? alt
              ? 'pathFill_12'
              : 'pathFill_13'
            : alt
              ? 'pathFill_9'
              : 'pathFill_10';
        riverCells.push({ x, y });
      }
    }

    // Subtle dry bank rim on selected outer void cells directly flanking the river
    // so curved canals visually frame cleanly inside the biome instead of raw water rectangles.
    for (const rc of riverCells) {
      for (const [dx, dy] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ] as const) {
        const bx = rc.x + dx;
        const by = rc.y + dy;
        if (bx <= 0 || by <= 0 || bx >= width - 1 || by >= height - 1) continue;
        if (roomCellMask[by][bx] || !voidMask[by][bx]) continue;
        // Only frame the bank if it isn't needed as an open abyss drop and touches a room or stays organic
        const touchesRoom =
          roomCellMask[by - 1]?.[bx] ||
          roomCellMask[by + 1]?.[bx] ||
          roomCellMask[by]?.[bx - 1] ||
          roomCellMask[by]?.[bx + 1];
        if (!touchesRoom) continue;
        voidMask[by][bx] = false;
        tiles[by][bx] = TileType.EMPTY;
        floorTiles[by][bx] = pickDryRoomFloorKey(wallTheme, 1, bx, by, style);
      }
    }
  }

  // 3. Build connection graph (hub-and-spoke + loops for central_hub; MST + tactical loops otherwise)
  const edges: Array<[number, number]> = [];
  const edgeKeySet = new Set<string>();
  const addEdge = (a: number, b: number) => {
    if (a === b) return;
    const k = a < b ? `${a}-${b}` : `${b}-${a}`;
    if (edgeKeySet.has(k)) return;
    edgeKeySet.add(k);
    edges.push([a, b]);
  };

  if (archetype === 'central_hub' && rooms.length >= 3) {
    // Connect every satellite chamber to the central hub
    for (let i = 1; i < rooms.length; i++) {
      addEdge(0, i);
    }
    // Plus 2 ring links between adjacent satellites so players never get dead-ended in a hub spoke
    const sats = rooms.slice(1).sort((u, v) => Math.atan2(u.cy - rooms[0].cy, u.cx - rooms[0].cx) - Math.atan2(v.cy - rooms[0].cy, v.cx - rooms[0].cx));
    for (let i = 0; i < sats.length; i += Math.max(1, Math.floor(sats.length / 2))) {
      const nextSat = sats[(i + 1) % sats.length];
      addEdge(sats[i].id, nextSat.id);
    }
  } else {
    // Prim Minimum Spanning Tree
    const connectedIds = new Set<number>([0]);
    while (connectedIds.size < rooms.length) {
      let bestA = -1;
      let bestB = -1;
      let bestDist = Infinity;
      for (const a of connectedIds) {
        for (const b of rooms) {
          if (connectedIds.has(b.id)) continue;
          const dist = Math.hypot(rooms[a].cx - b.cx, rooms[a].cy - b.cy);
          if (dist < bestDist) {
            bestDist = dist;
            bestA = a;
            bestB = b.id;
          }
        }
      }
      if (bestA < 0 || bestB < 0) break;
      connectedIds.add(bestB);
      addEdge(bestA, bestB);
    }

    if (addLoops && rooms.length >= 3) {
      const extraTarget = rooms.length >= 6 ? 2 : 1;
      const candidates: Array<{ a: number; b: number; dist: number }> = [];
      for (let i = 0; i < rooms.length; i++) {
        for (let j = i + 1; j < rooms.length; j++) {
          if (edgeKeySet.has(`${i}-${j}`)) continue;
          candidates.push({
            a: i,
            b: j,
            dist: Math.hypot(rooms[i].cx - rooms[j].cx, rooms[i].cy - rooms[j].cy),
          });
        }
      }
      candidates.sort((u, v) => u.dist - v.dist);
      for (let i = 0; i < Math.min(extraTarget, candidates.length); i++) {
        addEdge(candidates[i].a, candidates[i].b);
      }
    }
  }

  // 4. Carve exact 1-tile corridors, doorways, and contextual bridges over void / water / lava / terrace
  const corridorCellSet = new Set<string>();
  const corridorDirMask = new Map<string, number>();
  const corridorGeoByKey = new Map<string, CrossingGeography>();
  const corridorConnectorByKey = new Map<string, ConcreteConnectorKind>();
  const doorwaySet = new Set<string>();
  const corridors: GeneratedRoomCorridor[] = [];

  const addMaskBit = (x: number, y: number, bit: number) => {
    const k = `${x},${y}`;
    corridorDirMask.set(k, (corridorDirMask.get(k) ?? 0) | bit);
  };

  for (const [aId, bId] of edges) {
    const a = rooms[aId];
    const b = rooms[bId];
    const path: GridPoint[] = [];

    // Offset doorway subtly away from room corners when possible
    const horizFirst = rng() < 0.5;
    let x = a.cx;
    let y = a.cy;
    const tx = b.cx;
    const ty = b.cy;

    const pushStep = (nx: number, ny: number) => {
      if (nx < 0 || ny < 0 || nx >= width || ny >= height) return;
      if (path.length > 0) {
        const prev = path[path.length - 1];
        if (nx === prev.x + 1 && ny === prev.y) {
          addMaskBit(prev.x, prev.y, ORTHO_DIR_E);
          addMaskBit(nx, ny, ORTHO_DIR_W);
        } else if (nx === prev.x - 1 && ny === prev.y) {
          addMaskBit(prev.x, prev.y, ORTHO_DIR_W);
          addMaskBit(nx, ny, ORTHO_DIR_E);
        } else if (ny === prev.y + 1 && nx === prev.x) {
          addMaskBit(prev.x, prev.y, ORTHO_DIR_S);
          addMaskBit(nx, ny, ORTHO_DIR_N);
        } else if (ny === prev.y - 1 && nx === prev.x) {
          addMaskBit(prev.x, prev.y, ORTHO_DIR_N);
          addMaskBit(nx, ny, ORTHO_DIR_S);
        }
      }
      path.push({ x: nx, y: ny });
    };

    pushStep(x, y);
    if (horizFirst) {
      const stepX = tx >= x ? 1 : -1;
      while (x !== tx) {
        x += stepX;
        pushStep(x, y);
      }
      const stepY = ty >= y ? 1 : -1;
      while (y !== ty) {
        y += stepY;
        pushStep(x, y);
      }
    } else {
      const stepY = ty >= y ? 1 : -1;
      while (y !== ty) {
        y += stepY;
        pushStep(x, y);
      }
      const stepX = tx >= x ? 1 : -1;
      while (x !== tx) {
        x += stepX;
        pushStep(x, y);
      }
    }

    // Determine dominant geography crossed between rooms
    let hasLava = false;
    let hasWater = false;
    let hasVoid = false;
    const carvedCells: GridPoint[] = [];

    for (const pt of path) {
      if (roomCellMask[pt.y][pt.x]) continue;
      const fk = floorTiles[pt.y][pt.x];
      if (isLavaSurfaceKey(fk)) hasLava = true;
      else if (isWaterSurfaceKey(fk)) hasWater = true;
      else if (voidMask[pt.y][pt.x]) hasVoid = true;
    }

    const dominantGeo: CrossingGeography = hasLava
      ? 'lava'
      : hasWater
        ? 'water'
        : archetype === 'terraced'
          ? 'terrace'
          : hasVoid
            ? 'void'
            : 'dry';

    const horizSpan = Math.abs(tx - a.cx) >= Math.abs(ty - a.cy);
    const chosenConnector = resolveConcreteConnectorForGeography(
      connectorMode,
      dominantGeo,
      horizSpan,
      wallTheme,
      rng
    );

    // Track doorway thresholds & non-room bridge cells
    for (const pt of path) {
      const k = `${pt.x},${pt.y}`;
      if (roomCellMask[pt.y][pt.x]) {
        if (tiles[pt.y][pt.x] === TileType.WALL) {
          tiles[pt.y][pt.x] = TileType.EMPTY;
          doorwaySet.add(k);
          carvedCells.push(pt);
          // Match doorway threshold to dry stone floor (never hazard!)
          if (!floorTiles[pt.y][pt.x] || isHazardousFloorKey(floorTiles[pt.y][pt.x])) {
            floorTiles[pt.y][pt.x] = pickDryRoomFloorKey(wallTheme, aId, pt.x, pt.y, style);
          }
          // Record doorway on owning room
          for (const r of rooms) {
            if (pt.x >= r.x && pt.x < r.x + r.w && pt.y >= r.y && pt.y < r.y + r.h) {
              if (!r.doorways.some((d) => d.x === pt.x && d.y === pt.y)) {
                r.doorways.push(pt);
              }
            }
          }
        }
      } else {
        tiles[pt.y][pt.x] = TileType.EMPTY;
        corridorCellSet.add(k);
        carvedCells.push(pt);
        const fk = floorTiles[pt.y][pt.x];
        const cellGeo: CrossingGeography = isLavaSurfaceKey(fk)
          ? 'lava'
          : isWaterSurfaceKey(fk)
            ? 'water'
            : voidMask[pt.y][pt.x]
              ? 'void'
              : archetype === 'terraced'
                ? 'terrace'
                : 'dry';
        // Preserve the most restrictive geography if two corridors cross
        const prevGeo = corridorGeoByKey.get(k);
        if (prevGeo !== 'lava') {
          corridorGeoByKey.set(k, cellGeo);
        }
        const prevConn = corridorConnectorByKey.get(k);
        if (!prevConn || chosenConnector === 'stone_bridge' || chosenConnector === 'stone_stairs') {
          corridorConnectorByKey.set(k, chosenConnector);
        }
      }
    }

    if (carvedCells.length > 0) {
      corridors.push({
        fromRoomId: aId,
        toRoomId: bId,
        connector: chosenConnector,
        geography: dominantGeo,
        cells: carvedCells,
        endpoints: [carvedCells[0], carvedCells[carvedCells.length - 1]],
        length: carvedCells.length,
      });
    }
  }

  // Merge orthogonal neighbor ports toward ANY adjacent corridor, doorway, or walkable land cell
  // so crossing/parallel bridges never seal adjacent openings with side railings.
  for (const key of corridorCellSet) {
    const [cx, cy] = key.split(',').map(Number);
    for (const [dx, dy, bit] of [
      [0, -1, ORTHO_DIR_N],
      [1, 0, ORTHO_DIR_E],
      [0, 1, ORTHO_DIR_S],
      [-1, 0, ORTHO_DIR_W],
    ] as const) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
      if (tiles[ny][nx] === TileType.WALL) continue;
      const nk = `${nx},${ny}`;
      const isConnectableNeighbor =
        corridorCellSet.has(nk) ||
        doorwaySet.has(nk) ||
        (!voidMask[ny][nx] && !isHazardousFloorKey(floorTiles[ny][nx], platformOverlays[ny][nx]));
      if (isConnectableNeighbor) {
        addMaskBit(cx, cy, bit);
      }
    }
  }

  // 5. Assign exact bridge/stair sprites over every corridor cell with proper L-turns & lava material check!
  for (const key of corridorCellSet) {
    const [cx, cy] = key.split(',').map(Number);
    const mask = corridorDirMask.get(key) ?? (ORTHO_DIR_E | ORTHO_DIR_W);
    const cellGeo = corridorGeoByKey.get(key) ?? 'void';
    const baseFloor = floorTiles[cy][cx];
    const edgeConn = corridorConnectorByKey.get(key);

    // If cell is liquid water/lava, KEEP the animated liquid in floorTiles and place bridge on platformOverlays!
    if (cellGeo === 'lava' || isLavaSurfaceKey(baseFloor)) {
      // Strictly STONE crossing over lava — wood burns!
      const stoneKey = resolveStoneCrossingKeyForMask(mask);
      platformOverlays[cy][cx] = stoneKey;
      continue;
    }

    if (cellGeo === 'water' || isWaterSurfaceKey(baseFloor)) {
      // Water allows BOTH wood and stone bridges while keeping the river visible beneath!
      const conn = edgeConn && (edgeConn === 'stone_bridge' || edgeConn === 'stone_stairs' || edgeConn === 'wood_stairs')
        ? edgeConn
        : resolveConcreteConnectorForGeography(connectorMode, 'water', (mask & (ORTHO_DIR_E | ORTHO_DIR_W)) !== 0, wallTheme, rng);
      const bridgeKey: OrthoTileKey =
        conn === 'stone_bridge' || conn === 'stone_stairs'
          ? resolveStoneCrossingKeyForMask(mask)
          : resolveWoodCrossingKeyForMask(mask, conn);
      if (canPlaceBridgeOverSurface(bridgeKey, baseFloor).allowed) {
        platformOverlays[cy][cx] = bridgeKey;
      } else {
        platformOverlays[cy][cx] = resolveStoneCrossingKeyForMask(mask);
      }
      continue;
    }

    // Void chasm or terrace crossing
    const conn = edgeConn ?? resolveConcreteConnectorForGeography(
      connectorMode,
      cellGeo,
      (mask & (ORTHO_DIR_E | ORTHO_DIR_W)) !== 0,
      wallTheme,
      rng
    );
    const crossingKey: OrthoTileKey =
      conn === 'stone_bridge' || conn === 'stone_stairs'
        ? resolveStoneCrossingKeyForMask(mask)
        : resolveWoodCrossingKeyForMask(mask, conn);

    if (voidMask[cy][cx]) {
      floorTiles[cy][cx] = crossingKey;
    } else {
      floorTiles[cy][cx] = pickDryRoomFloorKey(wallTheme, 0, cx, cy, style);
      platformOverlays[cy][cx] = crossingKey;
    }
  }

  // Also ensure every doorway threshold next to a void/water/lava bridge opens straight into walkable dry ground
  for (const dk of doorwaySet) {
    const [dx, dy] = dk.split(',').map(Number);
    tiles[dy][dx] = TileType.EMPTY;
    if (isHazardousFloorKey(floorTiles[dy][dx], platformOverlays[dy][dx])) {
      floorTiles[dy][dx] = pickDryRoomFloorKey(wallTheme, 0, dx, dy, style);
    }
  }

  // Helper matching real walkability
  const isWalkable = (wx: number, wy: number): boolean => {
    if (wx < 0 || wy < 0 || wx >= width || wy >= height) return false;
    if (tiles[wy][wx] === TileType.WALL || tiles[wy][wx] === TileType.BLOCK) return false;
    if (voidMask[wy][wx] && !isBridgeFloorKey(platformOverlays[wy][wx]) && !isBridgeFloorKey(floorTiles[wy][wx])) {
      return false;
    }
    if (isHazardousFloorKey(floorTiles[wy][wx], platformOverlays[wy][wx])) return false;
    return true;
  };

  // 6. Assign Entrance (E), BFS-farthest Exit (S), and 4 guaranteed dry playable spawn points
  const entrance: GridPoint = { x: rooms[0].x + 1, y: rooms[0].y + 1 };
  const bfsDist = new Map<string, number>();
  const q: GridPoint[] = [entrance];
  bfsDist.set(`${entrance.x},${entrance.y}`, 0);
  while (q.length > 0) {
    const cur = q.shift()!;
    const cd = bfsDist.get(`${cur.x},${cur.y}`) ?? 0;
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      if (!isWalkable(nx, ny)) continue;
      const k = `${nx},${ny}`;
      if (bfsDist.has(k)) continue;
      bfsDist.set(k, cd + 1);
      q.push({ x: nx, y: ny });
    }
  }

  let exitRoom = rooms[rooms.length - 1];
  let bestExitDist = -1;
  for (const r of rooms) {
    const d = bfsDist.get(`${r.cx},${r.cy}`) ?? -1;
    if (d > bestExitDist) {
      bestExitDist = d;
      exitRoom = r;
    }
  }
  rooms[0].role = isBoss && rooms.length === 1 ? 'boss' : 'start';
  if (exitRoom.id !== rooms[0].id) {
    exitRoom.role = isBoss ? 'boss' : 'exit';
  }
  const exit: GridPoint = {
    x: exitRoom.x + exitRoom.w - 2,
    y: exitRoom.y + exitRoom.h - 2,
  };

  const spawnPoints: GridPoint[] = [];
  const usedSpawns = new Set<string>();
  const pushSpawn = (pt: GridPoint) => {
    const k = `${pt.x},${pt.y}`;
    if (usedSpawns.has(k)) return;
    if (pt.x <= 0 || pt.y <= 0 || pt.x >= width - 1 || pt.y >= height - 1) return;
    if (voidMask[pt.y][pt.x] || tiles[pt.y][pt.x] !== TileType.EMPTY) return;
    if (isHazardousFloorKey(floorTiles[pt.y][pt.x], platformOverlays[pt.y][pt.x])) return;
    usedSpawns.add(k);
    spawnPoints.push(pt);
  };
  pushSpawn(entrance);
  pushSpawn(exit);
  for (let i = 1; i < rooms.length && spawnPoints.length < 4; i++) {
    const r = rooms[i];
    if (r.id === exitRoom.id) continue;
    pushSpawn({ x: r.cx, y: r.cy });
  }
  if (spawnPoints.length < 4) {
    for (const r of rooms) {
      if (spawnPoints.length >= 4) break;
      const corners: GridPoint[] = [
        { x: r.x + r.w - 2, y: r.y + 1 },
        { x: r.x + 1, y: r.y + r.h - 2 },
        { x: r.x + 1, y: r.y + 1 },
        { x: r.x + r.w - 2, y: r.y + r.h - 2 },
        { x: r.cx, y: r.cy },
      ];
      for (const c of corners) {
        if (spawnPoints.length >= 4) break;
        pushSpawn(c);
      }
    }
  }

  // Protect doorways, corridor entrances, and spawn pockets from pillars & blocks
  const protectedKeys = new Set<string>();
  for (const dk of doorwaySet) {
    const [dx, dy] = dk.split(',').map(Number);
    for (let oy = -1; oy <= 1; oy++) {
      for (let ox = -1; ox <= 1; ox++) {
        protectedKeys.add(`${dx + ox},${dy + oy}`);
      }
    }
  }
  for (const sp of spawnPoints) {
    for (let oy = -1; oy <= 1; oy++) {
      for (let ox = -1; ox <= 1; ox++) {
        protectedKeys.add(`${sp.x + ox},${sp.y + oy}`);
      }
    }
  }

  // 7. Interior Bomberman pillars & destructible blocks (never blocking doorways, spawns, or boss arena!)
  for (const room of rooms) {
    const innerW = room.w - 2;
    const innerH = room.h - 2;
    const isBossRoom = isBoss && room.role === 'boss';
    if (!isBossRoom && innerW >= 5 && innerH >= 5) {
      for (let y = room.y + 2; y <= room.y + room.h - 3; y += 2) {
        for (let x = room.x + 2; x <= room.x + room.w - 3; x += 2) {
          if (protectedKeys.has(`${x},${y}`)) continue;
          if (tiles[y][x] === TileType.EMPTY) {
            tiles[y][x] = TileType.WALL;
          }
        }
      }
    }

    if (includeBlocks && !isBossRoom) {
      for (let y = room.y + 1; y < room.y + room.h - 1; y++) {
        for (let x = room.x + 1; x < room.x + room.w - 1; x++) {
          if (tiles[y][x] !== TileType.EMPTY) continue;
          if (protectedKeys.has(`${x},${y}`)) continue;
          if (rng() < 0.32) {
            tiles[y][x] = TileType.BLOCK;
          }
        }
      }
    }
  }

  // 10. Validate real BFS connectivity over the finished terrain (including TerrainBarrierGrid edges)
  const validation = validateConnectedRoomsMap({
    width,
    height,
    tiles,
    voidMask,
    floorTiles,
    floorRotations,
    platformOverlays,
    rooms,
    corridors,
    spawnPoints,
    entrance,
  });

  // Render ASCII blueprint (`.` floor, `+` bridge/corridor, `~` water, `^` lava, `#` wall/void, `E` / `S`)
  const asciiRows: string[] = [];
  for (let y = 0; y < height; y++) {
    let row = '';
    for (let x = 0; x < width; x++) {
      if (x === entrance.x && y === entrance.y) row += 'E';
      else if (x === exit.x && y === exit.y) row += 'S';
      else if (corridorCellSet.has(`${x},${y}`) || doorwaySet.has(`${x},${y}`)) row += '+';
      else if (isLavaSurfaceKey(floorTiles[y][x])) row += '^';
      else if (isWaterSurfaceKey(floorTiles[y][x])) row += '~';
      else if (!voidMask[y][x] && tiles[y][x] !== TileType.WALL) row += '.';
      else row += '#';
    }
    asciiRows.push(row);
  }

  return {
    width,
    height,
    wallTheme,
    composition: archetype,
    tiles,
    rotations,
    voidMask,
    floorTiles,
    floorRotations,
    platformOverlays,
    rooms,
    corridors,
    spawnPoints,
    entrance,
    exit,
    validation,
    ascii: asciiRows.join('\n'),
  };
}

/**
 * Generates an explorable multi-room dungeon/arena layout where variable-sized chambers
 * are separated by biome-matched geography (void chasm, water rivers, lava rivers, or terraces)
 * and linked via 1-tile corridors, stone bridges/stairs (stone-only over lava), or wood crossings.
 * Runs deterministic BFS validation and retries sub-seeds if any room or spawn fails connectivity.
 */
export function generateConnectedRoomsLayout(
  options: ConnectedRoomsOptions
): ConnectedRoomsResult {
  const baseSeed = String(options.seed ?? `rooms-${options.width}x${options.height}-${options.targetRooms ?? 5}`);
  let lastResult: ConnectedRoomsResult | null = null;
  const maxAttempts = 5;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const attemptSeed = attempt === 0 ? baseSeed : `${baseSeed}|retry:${attempt}`;
    const res = buildConnectedRoomsAttempt(options, attemptSeed);
    lastResult = res;
    if (res.validation.valid) return res;
  }
  return lastResult!;
}
