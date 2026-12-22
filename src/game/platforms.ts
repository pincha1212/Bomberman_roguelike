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

function pointKey(point: GridPoint): string {
  return `${point.x},${point.y}`;
}

function isInside(tiles: TileType[][], point: GridPoint): boolean {
  return point.y >= 0 && point.x >= 0 && point.y < tiles.length && point.x < (tiles[0]?.length ?? 0);
}


/**
 * Builds a separate, elevated 7x7 board with a 5x5 walkable interior.
 * The lower map remains unchanged; access is only possible through its
 * explicit stair and bridge connections.
 */
export function getRaisedPlatformGroundAccessTiles(width: number, height: number): GridPoint[] {
  if (width < 13 || height < 13) return [];
  const x = Math.floor((width - 7) / 2);
  // Shift the deck one tile south: both ground approaches then avoid the
  // perimeter and sky-bridge rail corridors beneath the elevated structure.
  const y = Math.floor((height - 7) / 2) + 1;
  return [
    { x: x + 3, y: y - 1 },
    { x: x + 3, y: y + 7 },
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
  const x = Math.floor((width - 7) / 2);
  const y = Math.floor((height - 7) / 2) + 1;
  const bounds = { x, y, width: 7, height: 7 };
  if (x < 1 || y < 1 || x + 7 >= width - 1 || y + 7 >= height - 1) return null;

  // North/south access points lead to the same raised 5x5 walkable deck.
  const [upperGround, lowerGround] = getRaisedPlatformGroundAccessTiles(width, height);
  const upperPlatform = { x: x + 3, y };
  const lowerPlatform = { x: x + 3, y: y + 6 };
  const groundApproaches = [upperGround, lowerGround];
  const platformEntrances = [upperPlatform, lowerPlatform];

  if ([...groundApproaches, ...platformEntrances].some((point) => !isInside(groundTiles, point))) return null;
  if (groundApproaches.some((point) => groundTiles[point.y][point.x] !== TileType.EMPTY)) return null;
  if (groundApproaches.some((point) => reserved.has(pointKey(point)))) return null;
  if (
    groundApproaches.some((point) =>
      spawnZones.some((spawn) => Math.hypot(point.x - spawn.x, point.y - spawn.y) < 4)
    )
  ) return null;

  const platformTiles = Array.from({ length: height }, () =>
    Array.from({ length: width }, () => TileType.WALL)
  );

  // A spacious 5x5 walkable deck; the central north/south route stays open.
  for (let py = y + 1; py <= y + 5; py++) {
    for (let px = x + 1; px <= x + 5; px++) platformTiles[py][px] = TileType.EMPTY;
  }
  platformTiles[upperPlatform.y][upperPlatform.x] = TileType.EMPTY;
  platformTiles[lowerPlatform.y][lowerPlatform.x] = TileType.EMPTY;

  // Solid and destructible obstacles sit beside, never across, the central route.
  platformTiles[y + 1][x + 1] = TileType.WALL;
  platformTiles[y + 3][x + 5] = TileType.BLOCK;
  platformTiles[y + 5][x + 1] = TileType.BLOCK;

  const connections: PlatformAccessConnection[] = [
    { id: 'platform-stairs-north', kind: 'stairs', ground: upperGround, platform: upperPlatform, direction: 'down' },
    { id: 'platform-bridge-south', kind: 'bridge', ground: lowerGround, platform: lowerPlatform, direction: 'up' },
  ];

  const layer: RaisedPlatformLayer = {
    tiles: platformTiles,
    bounds,
    connections,
    elevationPx: 24,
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
    boundsWidth !== 7 ||
    boundsHeight !== 7 ||
    x < 1 ||
    y < 1 ||
    x + boundsWidth >= width ||
    y + boundsHeight >= height ||
    layer.connections.length !== 2
  ) {
    return false;
  }

  const connectionKinds = new Set(layer.connections.map((connection) => connection.kind));
  if (!connectionKinds.has('stairs') || !connectionKinds.has('bridge')) return false;

  for (const connection of layer.connections) {
    const delta = VECTOR[connection.direction];
    if (
      connection.ground.x + delta.x !== connection.platform.x ||
      connection.ground.y + delta.y !== connection.platform.y ||
      !isInside(layer.tiles, connection.platform) ||
      layer.tiles[connection.platform.y][connection.platform.x] !== TileType.EMPTY
    ) {
      return false;
    }
  }

  // Flood-fill from one access point and require every other access to belong
  // to that same walkable component; two separate landing pads are not enough.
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
