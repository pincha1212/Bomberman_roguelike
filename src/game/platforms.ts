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

function shuffleOffsets(
  offsets: Array<{ x: number; y: number }>,
  next: () => number
): Array<{ x: number; y: number }> {
  const shuffled = [...offsets];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(next() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled;
}

/**
 * Builds a separate, elevated collision grid. The lower map remains unchanged;
 * no entity can reach the deck except
 * through one of the explicit connections.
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
  const height = groundTiles.length;
  const width = groundTiles[0]?.length ?? 0;
  if (options.isBoss || width < 13 || height < 13) return null;

  const reserved = options.reservedTileKeys ?? new Set<string>();
  const spawnZones = options.spawnZones ?? [];
  const baseX = Math.floor((width - 5) / 2);
  const baseY = Math.floor((height - 5) / 2);
  const offsets: Array<{ x: number; y: number }> = [];
  for (let oy = -3; oy <= 3; oy++) {
    for (let ox = -3; ox <= 3; ox++) offsets.push({ x: ox, y: oy });
  }
  const orderedOffsets = shuffleOffsets(offsets, nextRandom);

  for (const offset of orderedOffsets) {
    const x = baseX + offset.x;
    const y = baseY + offset.y;
    const bounds = { x, y, width: 5, height: 5 };
    if (x < 2 || y < 2 || x + 6 >= width - 1 || y + 4 >= height - 1) continue;

    const leftGround = { x: x - 1, y: y + 2 };
    const leftPlatform = { x, y: y + 2 };
    const rightGround = { x: x + 5, y: y + 2 };
    const rightPlatform = { x: x + 4, y: y + 2 };
    const connectorPoints = [leftGround, leftPlatform, rightGround, rightPlatform];

    if (connectorPoints.some((point) => !isInside(groundTiles, point))) continue;
    // Keep the base dungeon's pillar lattice and reserved corridors intact:
    // connections may only use cells that are already walkable below.
    if (connectorPoints.some((point) => groundTiles[point.y][point.x] !== TileType.EMPTY)) continue;
    if (connectorPoints.some((point) => reserved.has(pointKey(point)))) continue;
    if (
      connectorPoints.some((point) =>
        spawnZones.some((spawn) => Math.hypot(point.x - spawn.x, point.y - spawn.y) < 4)
      )
    ) {
      continue;
    }

    const platformTiles = Array.from({ length: height }, () =>
      Array.from({ length: width }, () => TileType.WALL)
    );

    // A 3x3 open deck surrounded by solid parapets. The two side openings are
    // the only legal level transitions.
    for (let py = y + 1; py <= y + 3; py++) {
      for (let px = x + 1; px <= x + 3; px++) {
        platformTiles[py][px] = TileType.EMPTY;
      }
    }
    platformTiles[leftPlatform.y][leftPlatform.x] = TileType.EMPTY;
    platformTiles[rightPlatform.y][rightPlatform.x] = TileType.EMPTY;

    // Keep one destructible obstacle and one permanent wall on the upper deck.
    // The open lower row always preserves a route between both entrances.
    platformTiles[y + 2][x + 2] = TileType.BLOCK;
    platformTiles[y + 1][x + 2] = TileType.WALL;

    const connections: PlatformAccessConnection[] = [
      {
        id: 'platform-stairs-west',
        kind: 'stairs',
        ground: leftGround,
        platform: leftPlatform,
        direction: 'right',
      },
      {
        id: 'platform-bridge-east',
        kind: 'bridge',
        ground: rightGround,
        platform: rightPlatform,
        direction: 'left',
      },
    ];

    const layer: RaisedPlatformLayer = {
      tiles: platformTiles,
      bounds,
      connections,
      elevationPx: 24,
    };

    if (!validateRaisedPlatformLayer(layer)) continue;

    // The lower dungeon remains unchanged; floor transitions are handled by
    // the explicit connector pair in the separate platform layer.
    return layer;
  }

  return null;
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
    boundsWidth !== 5 ||
    boundsHeight !== 5 ||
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
          connection.platform.x === gx &&
          connection.platform.y === gy &&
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
