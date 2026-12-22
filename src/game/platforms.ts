import {
  Direction,
  FloorLevel,
  GridPoint,
  PlatformAccessConnection,
  RaisedPlatformLayer,
  TileType,
  TILE_SIZE,
} from './types';

const OPPOSITE: Record<Direction, Direction> = {
  up: 'down',
  down: 'up',
  left: 'right',
  right: 'left',
};

const VECTOR: Record<Direction, GridPoint> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

const PLATFORM_SIZE = 9;
const ACCESS_WIDTH = 2;
const ACCESS_LENGTH = 3;
const ACCESS_GAP_AFTER_MAIN_WALL = 3;
const PLATFORM_ELEVATION_PX = 18;

function pointKey(point: GridPoint): string {
  return `${point.x},${point.y}`;
}

function isInside(tiles: TileType[][], point: GridPoint): boolean {
  return point.y >= 0 && point.x >= 0 && point.y < tiles.length && point.x < (tiles[0]?.length ?? 0);
}

function getPlatformBounds(width: number, height: number) {
  return {
    x: Math.floor((width - PLATFORM_SIZE) / 2),
    y: Math.floor((height - PLATFORM_SIZE) / 2),
    width: PLATFORM_SIZE,
    height: PLATFORM_SIZE,
  };
}

/** Two-cell-wide door positions on the east wall of the main arena. */
export function getRaisedPlatformGroundAccessTiles(width: number, height: number): GridPoint[] {
  if (width < 15 || height < 15) return [];
  const centerY = Math.floor(height / 2);
  return [
    { x: width - 2, y: centerY - 2 },
    { x: width - 2, y: centerY + 1 },
  ];
}

function getConnectionCells(
  kind: 'bridge' | 'stairs',
  width: number,
  anchorY: number,
  platformLeftX: number
): PlatformAccessConnection {
  const groundX = width - 2;
  const wallX = width - 1;
  const routeCells: GridPoint[] = [];

  for (let x = width; x < width + ACCESS_LENGTH; x++) {
    for (let row = 0; row < ACCESS_WIDTH; row++) {
      routeCells.push({ x, y: anchorY + row });
    }
  }

  return {
    id: kind === 'bridge' ? 'platform-bridge' : 'platform-stairs',
    kind,
    ground: { x: groundX, y: anchorY },
    groundOpening: Array.from({ length: ACCESS_WIDTH }, (_, row) => ({ x: wallX, y: anchorY + row })),
    route: routeCells,
    platform: { x: platformLeftX, y: anchorY },
    platformOpening: Array.from({ length: ACCESS_WIDTH }, (_, row) => ({ x: platformLeftX, y: anchorY + row })),
    platformApproach: Array.from({ length: ACCESS_WIDTH }, (_, row) => ({ x: platformLeftX + 1, y: anchorY + row })),
    direction: 'right',
    width: ACCESS_WIDTH,
    length: ACCESS_LENGTH,
    risePx: PLATFORM_ELEVATION_PX,
  };
}

function shuffle<T>(items: T[], nextRandom: () => number): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.min(i, Math.floor(Math.max(0, Math.min(0.999999, nextRandom())) * (i + 1)));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function findPath(
  tiles: TileType[][],
  start: GridPoint,
  end: GridPoint,
  blocked = new Set<string>()
): GridPoint[] | null {
  const queue: GridPoint[] = [start];
  const previous = new Map<string, string | null>([[pointKey(start), null]]);

  while (queue.length > 0) {
    const current = queue.shift()!;
    if (current.x === end.x && current.y === end.y) {
      const path: GridPoint[] = [];
      let key: string | null = pointKey(end);
      while (key) {
        const [x, y] = key.split(',').map(Number);
        path.push({ x, y });
        key = previous.get(key) ?? null;
      }
      return path.reverse();
    }

    for (const direction of Object.keys(VECTOR) as Direction[]) {
      const delta = VECTOR[direction];
      const next = { x: current.x + delta.x, y: current.y + delta.y };
      const key = pointKey(next);
      if (!isInside(tiles, next) || blocked.has(key) || previous.has(key)) continue;
      if (tiles[next.y][next.x] !== TileType.EMPTY) continue;
      previous.set(key, pointKey(current));
      queue.push(next);
    }
  }

  return null;
}

/** A second route must remain after removing the first route's interior cells. */
function hasAlternativeAccessRoutes(
  tiles: TileType[][],
  start: GridPoint,
  end: GridPoint
): boolean {
  const first = findPath(tiles, start, end);
  if (!first || first.length < 2) return false;
  const blocked = new Set(first.slice(1, -1).map(pointKey));
  return Boolean(findPath(tiles, start, end, blocked));
}

function isInsideDeck(point: GridPoint, bounds: RaisedPlatformLayer['bounds']): boolean {
  return (
    point.x >= bounds.x &&
    point.x < bounds.x + bounds.width &&
    point.y >= bounds.y &&
    point.y < bounds.y + bounds.height
  );
}

export function generateRaisedPlatformLayer(
  groundTiles: TileType[][],
  nextRandom: () => number,
  options: {
    reservedTileKeys?: ReadonlySet<string>;
    spawnZones?: readonly GridPoint[];
    isBoss?: boolean;
  } = {}
): RaisedPlatformLayer | null {
  const height = groundTiles.length;
  const width = groundTiles[0]?.length ?? 0;
  if (options.isBoss || width < 15 || height < 15) return null;

  const reserved = options.reservedTileKeys ?? new Set<string>();
  const spawnZones = options.spawnZones ?? [];
  const bounds = getPlatformBounds(width, height);
  const { x, y } = bounds;
  if (x < 1 || y < 1 || x + PLATFORM_SIZE >= width - 1 || y + PLATFORM_SIZE >= height - 1) return null;

  // The secondary board's west wall is aligned with the far side of the three-cell connector.
  const boardWorldLeft = width + ACCESS_GAP_AFTER_MAIN_WALL;
  const worldOffset = { x: boardWorldLeft - x, y: 0 };
  const centerY = Math.floor(height / 2);
  const bridgeY = centerY - 2;
  const stairsY = centerY + 1;
  const connections = [
    getConnectionCells('bridge', width, bridgeY, x),
    getConnectionCells('stairs', width, stairsY, x),
  ];

  const groundLandingCells = connections.flatMap((connection) => [
    { x: connection.ground.x, y: connection.ground.y },
    { x: connection.ground.x, y: connection.ground.y + 1 },
  ]);
  if (groundLandingCells.some((point) => !isInside(groundTiles, point))) return null;
  if (groundLandingCells.some((point) => groundTiles[point.y][point.x] !== TileType.EMPTY)) return null;
  if (groundLandingCells.some((point) => reserved.has(pointKey(point)))) return null;
  if (
    groundLandingCells.some((point) =>
      spawnZones.some((spawn) => Math.hypot(point.x - spawn.x, point.y - spawn.y) < 4)
    )
  ) return null;

  // Open the actual two-cell-wide wall doors on both board perimeters.
  for (const connection of connections) {
    for (const opening of connection.groundOpening) groundTiles[opening.y][opening.x] = TileType.EMPTY;
  }

  // The secondary floor owns a complete 9x9 footprint: solid perimeter,
  // 7x7 walkable interior, and two real openings in its western wall.
  const platformTiles = Array.from({ length: height }, () =>
    Array.from({ length: width }, () => TileType.WALL)
  );
  for (let py = y + 1; py < y + PLATFORM_SIZE - 1; py++) {
    for (let px = x + 1; px < x + PLATFORM_SIZE - 1; px++) {
      platformTiles[py][px] = TileType.EMPTY;
    }
  }
  for (const connection of connections) {
    for (const opening of connection.platformOpening) platformTiles[opening.y][opening.x] = TileType.EMPTY;
  }

  // Protect each landing and its first two cells of turning space.
  const safeInterior = new Set<string>();
  for (const connection of connections) {
    for (const cell of connection.platformOpening) safeInterior.add(pointKey({ x: cell.x + 1, y: cell.y }));
    for (const row of [0, 1]) {
      for (const col of [1, 2]) safeInterior.add(pointKey({ x: x + col, y: connection.platform.y + row }));
    }
  }

  // Procedural solid walls (10-15%) and destructible blocks (20-30%).
  // An obstacle is accepted only while both access routes remain connected
  // by two distinct walkable paths.
  const candidates: GridPoint[] = [];
  for (let py = y + 1; py < y + PLATFORM_SIZE - 1; py++) {
    for (let px = x + 1; px < x + PLATFORM_SIZE - 1; px++) {
      const point = { x: px, y: py };
      if (safeInterior.has(pointKey(point))) continue;
      candidates.push(point);
    }
  }

  const shuffled = shuffle(candidates, nextRandom);
  const candidateKeys = new Set(candidates.map(pointKey));
  const visitedCandidates = new Set<string>();
  const routeStart = connections[0].platformApproach[0];
  const routeEnd = connections[1].platformApproach[0];
  const targetWalls = Math.max(3, Math.round(candidates.length * 0.12));
  const targetBlocks = Math.max(6, Math.round(candidates.length * 0.25));
  const boardCenterY = y + Math.floor(PLATFORM_SIZE / 2);
  let placedWalls = 0;
  let placedBlocks = 0;

  for (const point of shuffled) {
    if (placedWalls >= targetWalls && placedBlocks >= targetBlocks) break;
    const key = pointKey(point);
    if (visitedCandidates.has(key)) continue;

    // About two thirds of placements are attempted as a pair mirrored across
    // the board's horizontal centerline; remaining placements stay asymmetric.
    const mirrored = { x: point.x, y: boardCenterY * 2 - point.y };
    const mirrorKey = pointKey(mirrored);
    const useMirror =
      mirrored.y !== point.y &&
      candidateKeys.has(mirrorKey) &&
      !visitedCandidates.has(mirrorKey) &&
      nextRandom() < 0.65;
    const placement = useMirror ? [point, mirrored] : [point];
    for (const cell of placement) visitedCandidates.add(pointKey(cell));

    const preferWall = placedWalls < targetWalls && (placedBlocks >= targetBlocks || nextRandom() < 0.34);
    const type = preferWall ? TileType.WALL : TileType.BLOCK;
    for (const cell of placement) platformTiles[cell.y][cell.x] = type;

    if (hasAlternativeAccessRoutes(platformTiles, routeStart, routeEnd)) {
      if (preferWall) placedWalls += placement.length;
      else placedBlocks += placement.length;
      continue;
    }

    // Keep connectivity ahead of symmetry: roll back the pair, then try its
    // first cell alone before rejecting the obstacle entirely.
    for (const cell of placement) platformTiles[cell.y][cell.x] = TileType.EMPTY;
    if (placement.length === 2) {
      platformTiles[point.y][point.x] = type;
      if (hasAlternativeAccessRoutes(platformTiles, routeStart, routeEnd)) {
        if (preferWall) placedWalls += 1;
        else placedBlocks += 1;
      } else {
        platformTiles[point.y][point.x] = TileType.EMPTY;
      }
    }
  }

  const layer: RaisedPlatformLayer = {
    tiles: platformTiles,
    bounds,
    connections,
    worldOffset,
    elevationPx: PLATFORM_ELEVATION_PX,
  };

  return validateRaisedPlatformLayer(layer) ? layer : null;
}

/**
 * Extends the ground collision grid through the connector corridor and up to
 * the secondary board's west-wall opening. The connector remains the same
 * ground-level grid until the player crosses the destination threshold.
 */
export function createConnectedGroundLayer(
  groundTiles: TileType[][],
  layer: RaisedPlatformLayer | null | undefined
): TileType[][] {
  if (!layer || groundTiles.length === 0) return groundTiles;
  const oldWidth = groundTiles[0]?.length ?? 0;
  const newWidth = Math.max(
    oldWidth,
    layer.connections.reduce(
      (max, connection) => Math.max(max, connection.platform.x + layer.worldOffset.x + 1),
      oldWidth
    )
  );

  const result = groundTiles.map((row) => {
    const expanded = Array.from({ length: newWidth }, () => TileType.WALL);
    for (let x = 0; x < row.length; x++) expanded[x] = row[x];
    return expanded;
  });

  for (const connection of layer.connections) {
    for (const opening of connection.groundOpening) result[opening.y][opening.x] = TileType.EMPTY;
    for (const cell of connection.route) result[cell.y][cell.x] = TileType.EMPTY;
    for (const opening of connection.platformOpening) {
      const worldX = opening.x + layer.worldOffset.x;
      result[opening.y][worldX] = TileType.EMPTY;
    }
  }

  return result;
}

export function validateRaisedPlatformLayer(layer: RaisedPlatformLayer): boolean {
  const height = layer.tiles.length;
  const width = layer.tiles[0]?.length ?? 0;
  const { x, y, width: boundsWidth, height: boundsHeight } = layer.bounds;
  if (
    width === 0 ||
    height === 0 ||
    boundsWidth !== PLATFORM_SIZE ||
    boundsHeight !== PLATFORM_SIZE ||
    x < 1 ||
    y < 1 ||
    x + boundsWidth >= width - 1 ||
    y + boundsHeight >= height - 1 ||
    !Number.isInteger(layer.worldOffset.x) ||
    layer.worldOffset.x + x !== width + ACCESS_GAP_AFTER_MAIN_WALL ||
    layer.connections.length !== 2
  ) return false;

  const bridge = layer.connections.find((connection) => connection.kind === 'bridge');
  const stairs = layer.connections.find((connection) => connection.kind === 'stairs');
  if (!bridge || !stairs || layer.elevationPx <= 0) return false;

  for (const connection of layer.connections) {
    if (connection.width !== ACCESS_WIDTH || connection.length !== ACCESS_LENGTH) return false;
    if (connection.route.length !== ACCESS_WIDTH * ACCESS_LENGTH) return false;
    if (connection.platformOpening.length !== ACCESS_WIDTH || connection.groundOpening.length !== ACCESS_WIDTH) return false;
    if (connection.platformApproach.length !== ACCESS_WIDTH) return false;

    for (const cell of connection.groundOpening) {
      if (cell.x !== width - 1 || cell.y < 1 || cell.y >= height - 1) return false;
    }
    for (const cell of connection.route) {
      if (cell.x < width || cell.x >= width + ACCESS_LENGTH) return false;
      if (cell.y < connection.ground.y || cell.y >= connection.ground.y + ACCESS_WIDTH) return false;
    }
    for (const cell of connection.platformOpening) {
      if (!isInside(layer.tiles, cell) || layer.tiles[cell.y][cell.x] !== TileType.EMPTY) return false;
      if (!isInsideDeck(cell, layer.bounds) || cell.x !== x) return false;
    }
    for (const cell of connection.platformApproach) {
      if (!isInside(layer.tiles, cell) || layer.tiles[cell.y][cell.x] !== TileType.EMPTY) return false;
    }
  }

  const bridgeCells = new Set(bridge.route.map(pointKey));
  if (bridgeCells.size !== ACCESS_WIDTH * ACCESS_LENGTH) return false;
  if (stairs.risePx !== layer.elevationPx || bridge.risePx !== layer.elevationPx) return false;

  const bridgeRows = bridge.route.map((point) => point.y);
  const stairsRows = stairs.route.map((point) => point.y);
  if (Math.min(...stairsRows) <= Math.max(...bridgeRows)) return false;

  const start = bridge.platformApproach[0];
  const end = stairs.platformApproach[0];
  return hasAlternativeAccessRoutes(layer.tiles, start, end);
}

export function getPlatformConnectionAt(
  layer: RaisedPlatformLayer | null | undefined,
  floorLevel: FloorLevel,
  gx: number,
  gy: number,
  direction: Direction
): PlatformAccessConnection | null {
  if (!layer) return null;
  return (
    layer.connections.find((connection) => {
      if (floorLevel === 0) {
        return (
          gx === connection.platform.x + layer.worldOffset.x &&
          connection.platformOpening.some((cell) => cell.y === gy) &&
          direction === connection.direction
        );
      }
      return (
        gx === connection.platform.x &&
        connection.platformOpening.some((cell) => cell.y === gy) &&
        OPPOSITE[connection.direction] === direction
      );
    }) ?? null
  );
}

export function getConnectionRiseProgress(
  connection: PlatformAccessConnection,
  worldX: number
): number {
  const startX = connection.route[0]?.x ?? 0;
  const rampLength = connection.kind === 'bridge' ? 1 : connection.length;
  const endX = startX + rampLength;
  return Math.max(0, Math.min(1, (worldX - startX * TILE_SIZE) / Math.max(1, (endX - startX) * TILE_SIZE)));
}

export function isInsideRaisedPlatform(
  layer: RaisedPlatformLayer | null | undefined,
  gx: number,
  gy: number
): boolean {
  if (!layer) return false;
  const { x, y, width, height } = layer.bounds;
  return gx >= x && gy >= y && gx < x + width && gy < y + height;
}
