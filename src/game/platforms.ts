import {
  Direction,
  FloorLevel,
  GridPoint,
  PlatformAccessConnection,
  RaisedPlatformLayer,
  TileType,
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

const PLATFORM_SIZE = 7;
const PLATFORM_GAP_TILES = 2;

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

/**
 * Returns the two reserved access cells at the east edge of the main board.
 * The secondary board is rendered to the right of the main board, with a
 * visible two-tile gap crossed by the stairs and bridge.
 */
export function getRaisedPlatformGroundAccessTiles(width: number, height: number): GridPoint[] {
  if (width < 13 || height < 13) return [];
  const centerY = Math.floor(height / 2);
  return [
    { x: width - 2, y: centerY - 1 },
    { x: width - 2, y: centerY + 1 },
  ];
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
  if (options.isBoss || width < 13 || height < 13) return null;
  void nextRandom;

  const reserved = options.reservedTileKeys ?? new Set<string>();
  const spawnZones = options.spawnZones ?? [];
  const bounds = getPlatformBounds(width, height);
  const { x, y } = bounds;
  if (x < 1 || y < 1 || x + PLATFORM_SIZE >= width - 1 || y + PLATFORM_SIZE >= height - 1) return null;

  const [stairsGround, bridgeGround] = getRaisedPlatformGroundAccessTiles(width, height);
  const platformEntrances = [
    { x, y: y + 2 },
    { x, y: y + 4 },
  ];
  const groundApproaches = [stairsGround, bridgeGround];

  if ([...groundApproaches, ...platformEntrances].some((point) => !isInside(groundTiles, point))) return null;
  if (groundApproaches.some((point) => groundTiles[point.y][point.x] !== TileType.EMPTY)) return null;
  if (groundApproaches.some((point) => reserved.has(pointKey(point)))) return null;
  if (
    groundApproaches.some((point) =>
      spawnZones.some((spawn) => Math.hypot(point.x - spawn.x, point.y - spawn.y) < 4)
    )
  ) return null;

  // This is a local, independent board. Its tiles are never drawn over the
  // main map; worldOffset moves the complete 7x7 board to the right.
  const platformTiles = Array.from({ length: height }, () =>
    Array.from({ length: width }, () => TileType.WALL)
  );

  for (let py = y + 1; py <= y + 5; py++) {
    for (let px = x + 1; px <= x + 5; px++) platformTiles[py][px] = TileType.EMPTY;
  }

  // Two open gates on the west edge lead into the same walkable deck.
  for (const entrance of platformEntrances) {
    platformTiles[entrance.y][entrance.x] = TileType.EMPTY;
  }

  // Solid and destructible structures occupy separate corners; the central
  // route and both gate approaches remain open.
  platformTiles[y + 1][x + 1] = TileType.WALL;
  platformTiles[y + 1][x + 5] = TileType.BLOCK;
  platformTiles[y + 5][x + 1] = TileType.BLOCK;

  const connections: PlatformAccessConnection[] = [
    {
      id: 'platform-stairs-west',
      kind: 'stairs',
      ground: stairsGround,
      platform: platformEntrances[0],
      direction: 'right',
    },
    {
      id: 'platform-bridge-west',
      kind: 'bridge',
      ground: bridgeGround,
      platform: platformEntrances[1],
      direction: 'right',
    },
  ];

  const layer: RaisedPlatformLayer = {
    tiles: platformTiles,
    bounds,
    connections,
    worldOffset: {
      x: width + PLATFORM_GAP_TILES - x,
      y: 0,
    },
  };

  return validateRaisedPlatformLayer(layer) ? layer : null;
}

export function validateRaisedPlatformLayer(layer: RaisedPlatformLayer): boolean {
  const height = layer.tiles.length;
  const width = layer.tiles[0]?.length ?? 0;
  const { x, y, width: boundsWidth, height: boundsHeight } = layer.bounds;
  if (
    width === 0 ||
    height === 0 ||
    !Number.isInteger(x) ||
    !Number.isInteger(y) ||
    boundsWidth !== PLATFORM_SIZE ||
    boundsHeight !== PLATFORM_SIZE ||
    x < 1 ||
    y < 1 ||
    x + boundsWidth >= width ||
    y + boundsHeight >= height ||
    !Number.isInteger(layer.worldOffset.x) ||
    !Number.isInteger(layer.worldOffset.y) ||
    layer.worldOffset.y !== 0 ||
    layer.worldOffset.x + x < width + PLATFORM_GAP_TILES ||
    layer.connections.length !== 2
  ) {
    return false;
  }

  const connectionKinds = new Set(layer.connections.map((connection) => connection.kind));
  if (!connectionKinds.has('stairs') || !connectionKinds.has('bridge')) return false;

  for (const connection of layer.connections) {
    const isWithinDeck =
      connection.platform.x >= x &&
      connection.platform.x < x + boundsWidth &&
      connection.platform.y > y &&
      connection.platform.y < y + boundsHeight;
    const isOpen =
      isInside(layer.tiles, connection.platform) &&
      layer.tiles[connection.platform.y][connection.platform.x] === TileType.EMPTY;
    const isAligned =
      connection.direction === 'right' &&
      connection.ground.x === width - 2 &&
      connection.ground.y === connection.platform.y;
    const visibleGap =
      connection.platform.x + layer.worldOffset.x - connection.ground.x >= PLATFORM_GAP_TILES + 1;

    if (!isWithinDeck || !isOpen || !isAligned || !visibleGap) return false;
  }

  // Both gates must connect to the same interior walkable component.
  const firstAccess = layer.connections[0]?.platform;
  if (!firstAccess) return false;
  const walkable = new Set<string>([pointKey(firstAccess)]);
  const queue: GridPoint[] = [firstAccess];

  while (queue.length > 0) {
    const point = queue.shift()!;
    for (const direction of Object.keys(VECTOR) as Direction[]) {
      const delta = VECTOR[direction];
      const next = { x: point.x + delta.x, y: point.y + delta.y };
      if (!isInside(layer.tiles, next)) continue;
      if (layer.tiles[next.y][next.x] !== TileType.EMPTY) continue;
      const key = pointKey(next);
      if (walkable.has(key)) continue;
      walkable.add(key);
      queue.push(next);
    }
  }

  return layer.connections.every((connection) => walkable.has(pointKey(connection.platform)));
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
          connection.ground.x === gx &&
          connection.ground.y === gy &&
          connection.direction === direction
        );
      }
      return (
        connection.platform.x === gx &&
        connection.platform.y === gy &&
        OPPOSITE[connection.direction] === direction
      );
    }) ?? null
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
