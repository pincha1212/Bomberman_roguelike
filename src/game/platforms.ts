import {
  ArenaSurfaceId,
  Direction,
  FloorLevel,
  GridPoint,
  PlatformAccessConnection,
  RaisedPlatformLayer,
  TileType,
  TILE_SIZE,
} from './types';

const PLATFORM_WIDTH = 30;
const PLATFORM_HEIGHT = 26;
const CONNECTOR_WIDTH = 1;
const CONNECTOR_LENGTH = 3;
const PLATFORM_ELEVATION_PX = 18;

function pointKey(point: GridPoint): string {
  return `${point.x},${point.y}`;
}

function isInside(tiles: TileType[][], point: GridPoint): boolean {
  return point.y >= 0 && point.x >= 0 && point.y < tiles.length && point.x < (tiles[0]?.length ?? 0);
}

/** One landing tile immediately inside the main arena's east wall. */
export function getRaisedPlatformGroundAccessTiles(width: number, height: number): GridPoint[] {
  if (width < 15 || height < 15) return [];
  return [{ x: width - 2, y: Math.floor(height / 2) }];
}

function makeBridgeConnection(mainWidth: number, mainHeight: number): PlatformAccessConnection {
  const y = Math.floor(mainHeight / 2);
  const route: GridPoint[] = Array.from({ length: CONNECTOR_LENGTH }, (_, index) => ({
    x: mainWidth + index,
    y,
  }));

  return {
    id: 'secondary-board-bridge',
    kind: 'bridge',
    ground: { x: mainWidth - 2, y },
    groundOpening: [{ x: mainWidth - 1, y }],
    route,
    platform: { x: 0, y },
    platformOpening: [{ x: 0, y }],
    platformApproach: [{ x: 1, y }],
    direction: 'right',
    width: CONNECTOR_WIDTH,
    length: CONNECTOR_LENGTH,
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
  let head = 0;
  const previous = new Map<string, string | null>([[pointKey(start), null]]);

  while (head < queue.length) {
    const current = queue[head++];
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

    for (const next of [
      { x: current.x + 1, y: current.y },
      { x: current.x - 1, y: current.y },
      { x: current.x, y: current.y + 1 },
      { x: current.x, y: current.y - 1 },
    ]) {
      const key = pointKey(next);
      if (!isInside(tiles, next) || blocked.has(key) || previous.has(key)) continue;
      if (tiles[next.y][next.x] !== TileType.EMPTY) continue;
      previous.set(key, pointKey(current));
      queue.push(next);
    }
  }

  return null;
}

/** Two separate walkable routes must remain between the entrance and the far side. */
function hasAlternativeAccessRoutes(tiles: TileType[][], start: GridPoint, end: GridPoint): boolean {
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

/**
 * Generates one independent 30x26 secondary board and exactly one 3x1
 * horizontal bridge. The bridge is both the entrance and the exit.
 */
export function generateRaisedPlatformLayer(
  groundTiles: TileType[][],
  nextRandom: () => number,
  options: {
    reservedTileKeys?: ReadonlySet<string>;
    spawnZones?: readonly GridPoint[];
    isBoss?: boolean;
  } = {}
): RaisedPlatformLayer | null {
  const mainHeight = groundTiles.length;
  const mainWidth = groundTiles[0]?.length ?? 0;
  if (
    options.isBoss ||
    mainWidth !== PLATFORM_WIDTH ||
    mainHeight !== PLATFORM_HEIGHT
  ) return null;

  const reserved = options.reservedTileKeys ?? new Set<string>();
  const spawnZones = options.spawnZones ?? [];
  const connection = makeBridgeConnection(mainWidth, mainHeight);
  const landing = connection.ground;

  if (!isInside(groundTiles, landing) || groundTiles[landing.y][landing.x] !== TileType.EMPTY) return null;
  if (reserved.has(pointKey(landing))) return null;
  if (spawnZones.some((spawn) => Math.hypot(landing.x - spawn.x, landing.y - spawn.y) < 4)) return null;

  // The only opening in the main arena's eastern perimeter is a real empty tile.
  for (const opening of connection.groundOpening) {
    if (!isInside(groundTiles, opening)) return null;
    groundTiles[opening.y][opening.x] = TileType.EMPTY;
  }

  // The secondary board is a full-size 30x26 board with a closed perimeter
  // and exactly one one-cell opening on its western edge.
  const platformTiles: TileType[][] = Array.from({ length: PLATFORM_HEIGHT }, (_, y) =>
    Array.from({ length: PLATFORM_WIDTH }, (_, x) =>
      x === 0 || y === 0 || x === PLATFORM_WIDTH - 1 || y === PLATFORM_HEIGHT - 1
        ? TileType.WALL
        : TileType.EMPTY
    )
  );
  for (const opening of connection.platformOpening) platformTiles[opening.y][opening.x] = TileType.EMPTY;

  // Keep the bridge landing and its immediate turning space free of obstacles.
  const safeInterior = new Set<string>();
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = 0; dx <= 2; dx++) {
      safeInterior.add(pointKey({ x: 1 + dx, y: connection.platform.y + dy }));
    }
  }

  const candidates: GridPoint[] = [];
  for (let y = 1; y < PLATFORM_HEIGHT - 1; y++) {
    for (let x = 1; x < PLATFORM_WIDTH - 1; x++) {
      const point = { x, y };
      if (!safeInterior.has(pointKey(point))) candidates.push(point);
    }
  }

  const shuffled = shuffle(candidates, nextRandom);
  const candidateKeys = new Set(candidates.map(pointKey));
  const visitedCandidates = new Set<string>();
  const routeStart = connection.platformApproach[0];
  const routeEnd = { x: PLATFORM_WIDTH - 2, y: connection.platform.y };
  const targetWalls = Math.round(candidates.length * 0.12);
  const targetBlocks = Math.round(candidates.length * 0.22);
  const centerY = Math.floor(PLATFORM_HEIGHT / 2);
  let placedWalls = 0;
  let placedBlocks = 0;

  for (const point of shuffled) {
    if (placedWalls >= targetWalls && placedBlocks >= targetBlocks) break;
    const key = pointKey(point);
    if (visitedCandidates.has(key)) continue;

    // Most placements are attempted in mirrored pairs; some remain asymmetric.
    const mirrored = { x: point.x, y: centerY * 2 - point.y };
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

    // Roll back a pair if it closes the second route; retry one cell before rejecting it.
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

  const surfaceTiles: ArenaSurfaceId[][] = Array.from({ length: PLATFORM_HEIGHT }, (_, gy) =>
    Array.from({ length: PLATFORM_WIDTH }, (_, gx): ArenaSurfaceId => {
      if (gx >= 16 && gy <= 10) return 'slate';
      if (gy >= 19 && gx >= 16) return 'slate';
      if (gx >= 8 && gx <= 21 && gy >= 7 && gy <= 18) return 'limestone';
      if (gy === centerY || gx === 14 || gx === 15) return 'cobble';
      return 'grass';
    })
  );

  const layer: RaisedPlatformLayer = {
    tiles: platformTiles,
    surfaceTiles,
    bounds: { x: 0, y: 0, width: PLATFORM_WIDTH, height: PLATFORM_HEIGHT },
    connections: [connection],
    worldOffset: { x: mainWidth + CONNECTOR_LENGTH, y: 0 },
    elevationPx: PLATFORM_ELEVATION_PX,
  };

  return validateRaisedPlatformLayer(layer) ? layer : null;
}

/**
 * Builds the main-floor collision grid in world coordinates:
 * main arena + three bridge cells + the single opening at the secondary board.
 * The full secondary board keeps its own local collision grid.
 */
export function createConnectedGroundLayer(
  groundTiles: TileType[][],
  layer: RaisedPlatformLayer | null | undefined
): TileType[][] {
  if (!layer || groundTiles.length === 0) return groundTiles;
  const mainWidth = groundTiles[0]?.length ?? 0;
  const newWidth = layer.worldOffset.x + 1;
  const result = groundTiles.map((row) => {
    const expanded = Array.from({ length: newWidth }, () => TileType.WALL);
    for (let x = 0; x < row.length; x++) expanded[x] = row[x];
    return expanded;
  });

  for (const connection of layer.connections) {
    for (const opening of connection.groundOpening) result[opening.y][opening.x] = TileType.EMPTY;
    for (const cell of connection.route) result[cell.y][cell.x] = TileType.EMPTY;
  }

  for (const connection of layer.connections) {
    for (const opening of connection.platformOpening) {
      result[opening.y][layer.worldOffset.x + opening.x] = TileType.EMPTY;
    }
  }

  // Keep the original arena's last walkable tile before the bridge open.
  for (const connection of layer.connections) {
    result[connection.ground.y][connection.ground.x] = TileType.EMPTY;
  }

  // Defensive shape check keeps accidental main-grid changes out of the caller.
  if (mainWidth !== PLATFORM_WIDTH) return groundTiles;
  return result;
}

export function validateRaisedPlatformLayer(layer: RaisedPlatformLayer): boolean {
  const height = layer.tiles.length;
  const width = layer.tiles[0]?.length ?? 0;
  const { x, y, width: boundsWidth, height: boundsHeight } = layer.bounds;
  if (
    width !== PLATFORM_WIDTH ||
    height !== PLATFORM_HEIGHT ||
    x !== 0 ||
    y !== 0 ||
    boundsWidth !== PLATFORM_WIDTH ||
    boundsHeight !== PLATFORM_HEIGHT ||
    layer.worldOffset.x !== PLATFORM_WIDTH + CONNECTOR_LENGTH ||
    layer.worldOffset.y !== 0 ||
    layer.elevationPx <= 0 ||
    layer.connections.length !== 1
  ) return false;

  const connection = layer.connections[0];
  if (connection.kind !== 'bridge') return false;
  if (connection.width !== CONNECTOR_WIDTH || connection.length !== CONNECTOR_LENGTH) return false;
  if (connection.route.length !== CONNECTOR_LENGTH) return false;
  if (connection.groundOpening.length !== 1 || connection.platformOpening.length !== 1) return false;
  if (connection.platformApproach.length !== 1 || connection.risePx !== layer.elevationPx) return false;

  const centerY = Math.floor(PLATFORM_HEIGHT / 2);
  if (
    connection.ground.x !== PLATFORM_WIDTH - 2 ||
    connection.ground.y !== centerY ||
    connection.groundOpening[0].x !== PLATFORM_WIDTH - 1 ||
    connection.groundOpening[0].y !== centerY ||
    connection.platform.x !== 0 ||
    connection.platform.y !== centerY ||
    connection.platformOpening[0].x !== 0 ||
    connection.platformOpening[0].y !== centerY ||
    connection.platformApproach[0].x !== 1 ||
    connection.platformApproach[0].y !== centerY ||
    connection.direction !== 'right'
  ) return false;

  if (layer.tiles[centerY][0] !== TileType.EMPTY) return false;
  for (let row = 0; row < height; row++) {
    if (row !== centerY && layer.tiles[row][0] !== TileType.WALL) return false;
    if (layer.tiles[row][width - 1] !== TileType.WALL) return false;
  }
  for (let col = 0; col < width; col++) {
    if (layer.tiles[0][col] !== TileType.WALL || layer.tiles[height - 1][col] !== TileType.WALL) return false;
  }

  for (let index = 0; index < CONNECTOR_LENGTH; index++) {
    const routeCell = connection.route[index];
    if (routeCell.x !== PLATFORM_WIDTH + index || routeCell.y !== centerY) return false;
  }

  if (layer.tiles[centerY][1] !== TileType.EMPTY) return false;
  if (layer.tiles[centerY][2] !== TileType.EMPTY) return false;
  if (layer.tiles[centerY][3] !== TileType.EMPTY) return false;

  const routeStart = connection.platformApproach[0];
  const routeEnd = { x: PLATFORM_WIDTH - 2, y: centerY };
  return hasAlternativeAccessRoutes(layer.tiles, routeStart, routeEnd);
}

/** Missing floorLevel values belong to the original/main board. */
export function areOnSameFloor(
  first: FloorLevel | undefined,
  second: FloorLevel | undefined
): boolean {
  return (first ?? 0) === (second ?? 0);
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
          gy === connection.platform.y &&
          direction === connection.direction
        );
      }
      return (
        gx === connection.platform.x &&
        gy === connection.platform.y &&
        direction === 'left'
      );
    }) ?? null
  );
}

/**
 * Entry begins only after the player's complete left edge has crossed the
 * secondary board's west boundary. Switching earlier leaves part of the
 * collision rectangle outside the destination grid.
 */
export function getPlatformEntryConnectionAt(
  layer: RaisedPlatformLayer | null | undefined,
  playerX: number,
  centerGy: number,
  direction: Direction
): PlatformAccessConnection | null {
  if (!layer || direction !== 'right') return null;
  return layer.connections.find((connection) =>
    centerGy === connection.platform.y &&
    playerX >= (layer.worldOffset.x + connection.platform.x) * TILE_SIZE
  ) ?? null;
}

/**
 * Exit begins only once the player's complete right edge fits inside the
 * one-cell doorway. The whole character then fits in the connected main grid.
 */
export function getPlatformExitConnectionAt(
  layer: RaisedPlatformLayer | null | undefined,
  playerX: number,
  playerWidth: number,
  centerGy: number,
  direction: Direction
): PlatformAccessConnection | null {
  if (!layer || direction !== 'left') return null;
  return layer.connections.find((connection) =>
    centerGy === connection.platform.y &&
    playerX + playerWidth <= (connection.platform.x + 1) * TILE_SIZE
  ) ?? null;
}

export function getConnectionRiseProgress(
  connection: PlatformAccessConnection,
  worldX: number
): number {
  const startX = connection.route[0]?.x ?? 0;
  // Spread the elevation change across the complete three-cell bridge.
  // The player reaches the secondary deck at the same height as its floor.
  return Math.max(
    0,
    Math.min(1, (worldX - startX * TILE_SIZE) / (connection.length * TILE_SIZE))
  );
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
