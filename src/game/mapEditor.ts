import { TileType } from './types';

export const CUSTOM_MAP_WIDTH = 30;
export const CUSTOM_MAP_HEIGHT = 26;
export const CUSTOM_MAP_STORAGE_KEY = 'bombermanCustomMapV1';

export type TileRotation = 0 | 1 | 2 | 3;
export interface CustomMapData {
  version: 1;
  name: string;
  width: number;
  height: number;
  tiles: TileType[][];
  rotations: TileRotation[][];
}
export interface MapStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

const SPAWN_SAFE_TILES = [{ x: 1, y: 1 }, { x: 2, y: 1 }, { x: 1, y: 2 }];

function resolveStorage(storage?: MapStorage): MapStorage | null {
  if (storage) return storage;
  try { return typeof localStorage !== 'undefined' ? localStorage : null; }
  catch { return null; }
}

export function createDefaultCustomMap(): CustomMapData {
  const tiles = Array.from({ length: CUSTOM_MAP_HEIGHT }, (_, y) =>
    Array.from({ length: CUSTOM_MAP_WIDTH }, (_, x) => {
      const border = x === 0 || y === 0 || x === CUSTOM_MAP_WIDTH - 1 || y === CUSTOM_MAP_HEIGHT - 1;
      const pillar = x % 2 === 0 && y % 2 === 0;
      return border || pillar ? TileType.WALL : TileType.EMPTY;
    })
  );

  const spawnPads = [
    { x: 1, y: 1, dx: 1, dy: 1 },
    { x: CUSTOM_MAP_WIDTH - 2, y: 1, dx: -1, dy: 1 },
    { x: 1, y: CUSTOM_MAP_HEIGHT - 2, dx: 1, dy: -1 },
    { x: CUSTOM_MAP_WIDTH - 2, y: CUSTOM_MAP_HEIGHT - 2, dx: -1, dy: -1 },
  ];
  for (const spawn of spawnPads) {
    const clear = [
      { x: spawn.x, y: spawn.y },
      { x: spawn.x + spawn.dx, y: spawn.y },
      { x: spawn.x, y: spawn.y + spawn.dy },
      { x: spawn.x + spawn.dx * 2, y: spawn.y },
      { x: spawn.x, y: spawn.y + spawn.dy * 2 },
    ];
    for (const point of clear) {
      if (point.x > 0 && point.y > 0 && point.x < CUSTOM_MAP_WIDTH - 1 && point.y < CUSTOM_MAP_HEIGHT - 1) {
        tiles[point.y][point.x] = TileType.EMPTY;
      }
    }
  }

  return {
    version: 1,
    name: 'Mi mapa',
    width: CUSTOM_MAP_WIDTH,
    height: CUSTOM_MAP_HEIGHT,
    tiles,
    rotations: Array.from({ length: CUSTOM_MAP_HEIGHT }, () =>
      Array.from({ length: CUSTOM_MAP_WIDTH }, () => 0 as TileRotation)
    ),
  };
}

export function normalizeCustomMapData(value: unknown): CustomMapData | null {
  if (!value || typeof value !== 'object') return null;
  const candidate = value as Partial<CustomMapData>;
  if (
    candidate.version !== 1 || candidate.width !== CUSTOM_MAP_WIDTH || candidate.height !== CUSTOM_MAP_HEIGHT ||
    !Array.isArray(candidate.tiles) || !Array.isArray(candidate.rotations) ||
    candidate.tiles.length !== CUSTOM_MAP_HEIGHT || candidate.rotations.length !== CUSTOM_MAP_HEIGHT
  ) return null;

  const tiles: TileType[][] = [];
  const rotations: TileRotation[][] = [];
  for (let y = 0; y < CUSTOM_MAP_HEIGHT; y++) {
    const tileRow = candidate.tiles[y];
    const rotationRow = candidate.rotations[y];
    if (!Array.isArray(tileRow) || !Array.isArray(rotationRow) ||
        tileRow.length !== CUSTOM_MAP_WIDTH || rotationRow.length !== CUSTOM_MAP_WIDTH) return null;
    const normalizedTiles: TileType[] = [];
    const normalizedRotations: TileRotation[] = [];
    for (let x = 0; x < CUSTOM_MAP_WIDTH; x++) {
      const tile = tileRow[x];
      const rotation = rotationRow[x];
      if (tile !== TileType.EMPTY && tile !== TileType.WALL && tile !== TileType.BLOCK) return null;
      if (!Number.isInteger(rotation) || rotation < 0 || rotation > 3) return null;
      normalizedTiles.push(tile);
      normalizedRotations.push(rotation as TileRotation);
    }
    tiles.push(normalizedTiles);
    rotations.push(normalizedRotations);
  }

  const name = typeof candidate.name === 'string' ? candidate.name.trim().slice(0, 32) : '';
  return { version: 1, name: name || 'Mi mapa', width: CUSTOM_MAP_WIDTH, height: CUSTOM_MAP_HEIGHT, tiles, rotations };
}

export function isCustomMapPlayable(value: unknown): boolean {
  const map = normalizeCustomMapData(value);
  return Boolean(map && SPAWN_SAFE_TILES.every(({ x, y }) => map.tiles[y][x] === TileType.EMPTY));
}

export function saveCustomMap(value: unknown, storage?: MapStorage): boolean {
  const map = normalizeCustomMapData(value);
  const target = resolveStorage(storage);
  if (!map || !target) return false;
  try { target.setItem(CUSTOM_MAP_STORAGE_KEY, JSON.stringify(map)); return true; }
  catch { return false; }
}

export function loadSavedCustomMap(storage?: MapStorage): CustomMapData | null {
  const target = resolveStorage(storage);
  if (!target) return null;
  try {
    const raw = target.getItem(CUSTOM_MAP_STORAGE_KEY);
    return raw ? normalizeCustomMapData(JSON.parse(raw) as unknown) : null;
  } catch { return null; }
}
