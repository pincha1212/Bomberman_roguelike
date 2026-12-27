import type { AnyFloorTileKey } from '../engine/floorSpriteRegistry';
import type { OrthoTileKey } from '../engine/orthogonalAutotileAtlas';
import {
  normalizeCustomMapData,
  type CustomMapData,
  type CustomConveyorTile,
  type CustomTrapTile,
  type TileRotation,
} from './mapEditor';
import { isMapPropKind, type MapProp } from './mapProps';
import { normalizeMatchRuleset, type MatchRulesetConfig } from './modes';
import type { CustomRailTile, EditorRailKind, GameModeId, GridPoint, TileType, WallThemeId } from './types';

export type CommunityRecommendedMode = GameModeId | 'any';

/**
 * Native Firestore-friendly map geometry payload.
 * Uses bounded row strings and palette arrays instead of JSON.stringify blobs.
 */
export interface FirestoreMapGeometry {
  version: 3;
  width: number;
  height: number;
  wallTheme?: WallThemeId;
  floorTheme?: WallThemeId;
  tilesRows: string[];
  rotationsRows: string[];
  voidRows: string[];
  floorPalette: string[];
  floorRows: string[];
  floorRotRows: string[];
  overlayPalette: string[];
  overlayRows: string[];
  edgeStairsRows: string[];
  wallThemePalette: string[];
  wallThemeRows: string[];
  floorThemePalette?: string[];
  floorThemeRows?: string[];
  rails: Array<{ gx: number; gy: number; kind: EditorRailKind; rotation: TileRotation }>;
  customSpawns: GridPoint[];
  props: MapProp[];
  conveyors?: CustomConveyorTile[];
  traps?: CustomTrapTile[];
  defaultRules?: MatchRulesetConfig;
}

const VALID_WALL_THEME_LIST: readonly WallThemeId[] = [
  'stone',
  'ice',
  'volcanic',
  'moss',
  'coral',
  'obsidian',
  'sandstone',
];

function encodeBase36Pair(n: number): string {
  return Math.max(0, Math.min(1295, n)).toString(36).padStart(2, '0');
}

function decodeBase36Pair(pair: string): number {
  if (pair === '..' || pair.length !== 2) return -1;
  const parsed = parseInt(pair, 36);
  return Number.isInteger(parsed) && parsed >= 0 ? parsed : -1;
}

function hasAnyTrue(grid: readonly (readonly boolean[])[]): boolean {
  return grid.some((row) => row.some(Boolean));
}

function hasAnyNonZero(grid: readonly (readonly number[])[]): boolean {
  return grid.some((row) => row.some((v) => v !== 0));
}

function hasAnyNonNull(grid: readonly (readonly (string | number | null)[])[]): boolean {
  return grid.some((row) => row.some((v) => v !== null && v !== 0));
}

function encodeStringGridWithPalette(
  grid: readonly (readonly (string | null)[])[] | undefined,
  width: number,
  height: number
): { palette: string[]; rows: string[] } {
  if (!grid || !hasAnyNonNull(grid)) {
    return { palette: [], rows: [] };
  }
  const paletteIndex = new Map<string, number>();
  const palette: string[] = [];
  const rows: string[] = [];
  for (let y = 0; y < height; y++) {
    let rowStr = '';
    for (let x = 0; x < width; x++) {
      const val = grid[y]?.[x] ?? null;
      if (val === null) {
        rowStr += '..';
      } else {
        let idx = paletteIndex.get(val);
        if (idx === undefined) {
          idx = palette.length;
          paletteIndex.set(val, idx);
          palette.push(val);
        }
        rowStr += encodeBase36Pair(idx);
      }
    }
    rows.push(rowStr);
  }
  return { palette, rows };
}

function decodeStringGridWithPalette<T extends string>(
  palette: readonly string[] | undefined,
  rows: readonly string[] | undefined,
  width: number,
  height: number
): (T | null)[][] | undefined {
  if (!Array.isArray(rows) || rows.length === 0 || !Array.isArray(palette) || palette.length === 0) {
    return undefined;
  }
  if (rows.length !== height) return undefined;
  const grid: (T | null)[][] = [];
  for (let y = 0; y < height; y++) {
    const r = rows[y];
    if (typeof r !== 'string' || r.length !== width * 2) return undefined;
    const outRow: (T | null)[] = [];
    for (let x = 0; x < width; x++) {
      const idx = decodeBase36Pair(r.slice(x * 2, x * 2 + 2));
      if (idx < 0 || idx >= palette.length) {
        outRow.push(null);
      } else {
        outRow.push(palette[idx] as T);
      }
    }
    grid.push(outRow);
  }
  return grid;
}

export function encodeCustomMapForFirestore(rawMap: CustomMapData): FirestoreMapGeometry {
  const map = normalizeCustomMapData(rawMap) ?? rawMap;
  const { width, height } = map;

  const tilesRows = map.tiles.map((row) => row.map((t) => String(t)).join(''));
  const rotationsRows = map.rotations.map((row) => row.map((r) => String(r)).join(''));
  const voidRows = hasAnyTrue(map.voidMask)
    ? map.voidMask.map((row) => row.map((v) => (v ? '1' : '0')).join(''))
    : [];

  const floorEnc = encodeStringGridWithPalette(map.floorTiles, width, height);
  const floorRotRows = hasAnyNonZero(map.floorRotations)
    ? map.floorRotations.map((row) => row.map((r) => String(r)).join(''))
    : [];
  const overlayEnc = encodeStringGridWithPalette(map.platformOverlays, width, height);

  const edgeStairsRows =
    map.edgeStairs && hasAnyNonNull(map.edgeStairs)
      ? map.edgeStairs.map((row) =>
          row.map((v) => (v && v > 0 && v <= 15 ? v.toString(16) : '0')).join('')
        )
      : [];

  const wallThemeEnc = encodeStringGridWithPalette(map.wallThemes, width, height);
  const floorThemeEnc = encodeStringGridWithPalette(map.floorThemes, width, height);

  const rails = map.rails.map((r) => ({
    gx: r.gx,
    gy: r.gy,
    kind: r.kind,
    rotation: r.rotation as TileRotation,
  }));

  const customSpawns = map.customSpawns && map.customSpawns.length === 4
    ? map.customSpawns.map((s) => ({ x: s.x, y: s.y }))
    : [];

  const props = (map.props ?? []).map((p) => ({
    gx: p.gx,
    gy: p.gy,
    kind: p.kind,
    variant: p.variant ?? 0,
  }));

  const payload: FirestoreMapGeometry = {
    version: 3,
    width,
    height,
    tilesRows,
    rotationsRows,
    voidRows,
    floorPalette: floorEnc.palette,
    floorRows: floorEnc.rows,
    floorRotRows,
    overlayPalette: overlayEnc.palette,
    overlayRows: overlayEnc.rows,
    edgeStairsRows,
    wallThemePalette: wallThemeEnc.palette,
    wallThemeRows: wallThemeEnc.rows,
    rails,
    customSpawns,
    props,
    ...(map.conveyors && map.conveyors.length > 0 ? { conveyors: map.conveyors.map((b) => ({ ...b })) } : {}),
    ...(map.traps && map.traps.length > 0 ? { traps: map.traps.map((t) => ({ ...t })) } : {}),
  };

  if (map.wallTheme && VALID_WALL_THEME_LIST.includes(map.wallTheme)) {
    payload.wallTheme = map.wallTheme;
  }
  if (map.floorTheme && VALID_WALL_THEME_LIST.includes(map.floorTheme)) {
    payload.floorTheme = map.floorTheme;
  }
  if (floorThemeEnc.palette.length > 0 && floorThemeEnc.rows.length > 0) {
    payload.floorThemePalette = floorThemeEnc.palette;
    payload.floorThemeRows = floorThemeEnc.rows;
  }
  const normalizedRules = normalizeMatchRuleset(map.defaultRules);
  if (normalizedRules) {
    payload.defaultRules = normalizedRules;
  }

  return payload;
}

export function decodeCustomMapFromFirestore(
  payload: Partial<FirestoreMapGeometry> | null | undefined,
  nameOverride?: string
): CustomMapData | null {
  if (!payload || typeof payload !== 'object') return null;
  const width = payload.width;
  const height = payload.height;
  if (!Number.isInteger(width) || !Number.isInteger(height)) return null;
  const w = width as number;
  const h = height as number;

  if (!Array.isArray(payload.tilesRows) || payload.tilesRows.length !== h) return null;
  if (!Array.isArray(payload.rotationsRows) || payload.rotationsRows.length !== h) return null;

  const tiles: TileType[][] = [];
  const rotations: TileRotation[][] = [];
  for (let y = 0; y < h; y++) {
    const tr = payload.tilesRows[y];
    const rr = payload.rotationsRows[y];
    if (typeof tr !== 'string' || tr.length !== w) return null;
    if (typeof rr !== 'string' || rr.length !== w) return null;
    const tRow: TileType[] = [];
    const rRow: TileRotation[] = [];
    for (let x = 0; x < w; x++) {
      const tv = Number(tr[x]);
      const rv = Number(rr[x]);
      tRow.push((tv === 1 || tv === 2 ? tv : 0) as TileType);
      rRow.push((rv >= 0 && rv <= 3 ? rv : 0) as TileRotation);
    }
    tiles.push(tRow);
    rotations.push(rRow);
  }

  const voidMask: boolean[][] =
    Array.isArray(payload.voidRows) && payload.voidRows.length === h
      ? payload.voidRows.map((row) =>
          Array.from({ length: w }, (_, x) => row?.[x] === '1')
        )
      : Array.from({ length: h }, () => Array.from({ length: w }, () => false));

  const floorTiles =
    decodeStringGridWithPalette<AnyFloorTileKey>(payload.floorPalette, payload.floorRows, w, h) ??
    Array.from({ length: h }, () => Array.from({ length: w }, () => null));

  const floorRotations: TileRotation[][] =
    Array.isArray(payload.floorRotRows) && payload.floorRotRows.length === h
      ? payload.floorRotRows.map((row) =>
          Array.from({ length: w }, (_, x) => {
            const rv = Number(row?.[x]);
            return (rv >= 0 && rv <= 3 ? rv : 0) as TileRotation;
          })
        )
      : Array.from({ length: h }, () => Array.from({ length: w }, () => 0 as TileRotation));

  const platformOverlays = decodeStringGridWithPalette<OrthoTileKey>(
    payload.overlayPalette,
    payload.overlayRows,
    w,
    h
  );

  const edgeStairs: (number | null)[][] | undefined =
    Array.isArray(payload.edgeStairsRows) && payload.edgeStairsRows.length === h
      ? payload.edgeStairsRows.map((row) =>
          Array.from({ length: w }, (_, x) => {
            const ch = row?.[x] ?? '0';
            const val = parseInt(ch, 16);
            return Number.isInteger(val) && val > 0 && val <= 15 ? val : null;
          })
        )
      : undefined;

  const wallThemes = decodeStringGridWithPalette<WallThemeId>(
    payload.wallThemePalette,
    payload.wallThemeRows,
    w,
    h
  );

  const floorThemes = decodeStringGridWithPalette<WallThemeId>(
    payload.floorThemePalette,
    payload.floorThemeRows,
    w,
    h
  );

  const rails: CustomRailTile[] = Array.isArray(payload.rails)
    ? payload.rails.filter(
        (r): r is CustomRailTile =>
          Boolean(r) &&
          Number.isInteger(r.gx) &&
          Number.isInteger(r.gy) &&
          (r.kind === 'straight' || r.kind === 'curve' || r.kind === 'fork' || r.kind === 'boost') &&
          Number.isInteger(r.rotation)
      )
    : [];

  const customSpawns: GridPoint[] | undefined =
    Array.isArray(payload.customSpawns) && payload.customSpawns.length === 4
      ? payload.customSpawns.map((s) => ({ x: s.x, y: s.y }))
      : undefined;

  const props: MapProp[] | undefined = Array.isArray(payload.props)
    ? payload.props
        .filter((p) => p && Number.isInteger(p.gx) && Number.isInteger(p.gy) && isMapPropKind(p.kind))
        .map((p) => ({ gx: p.gx, gy: p.gy, kind: p.kind, variant: p.variant ?? 0 }))
    : undefined;

  return normalizeCustomMapData({
    version: 3,
    name: (nameOverride ?? 'Mapa Comunidad').slice(0, 32),
    width: w,
    height: h,
    tiles,
    rotations,
    floorTiles,
    floorRotations,
    ...(platformOverlays ? { platformOverlays } : {}),
    ...(edgeStairs ? { edgeStairs } : {}),
    voidMask,
    rails,
    ...(customSpawns ? { customSpawns } : {}),
    ...(payload.wallTheme ? { wallTheme: payload.wallTheme } : {}),
    ...(wallThemes ? { wallThemes } : {}),
    ...(payload.floorTheme ? { floorTheme: payload.floorTheme } : {}),
    ...(floorThemes ? { floorThemes } : {}),
    ...(props && props.length > 0 ? { props } : {}),
    ...(Array.isArray(payload.conveyors) && payload.conveyors.length > 0 ? { conveyors: payload.conveyors } : {}),
    ...(Array.isArray(payload.traps) && payload.traps.length > 0 ? { traps: payload.traps } : {}),
    ...(payload.defaultRules ? { defaultRules: payload.defaultRules } : {}),
  });
}

const SHARE_CODE_PREFIX = 'BMB1:';

function utf8ToBase64Url(input: string): string {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(input, 'utf8').toString('base64url');
  }
  const bytes = new TextEncoder().encode(input);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToUtf8(input: string): string {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(input, 'base64url').toString('utf8');
  }
  const padded = input.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(input.length / 4) * 4, '=');
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

/** Encodes a custom map into an offline copy-paste share code (compact geometry). */
export function encodeMapShareCode(map: CustomMapData): string {
  const geom = encodeCustomMapForFirestore(map);
  const envelope = {
    n: (map.name || 'Mapa Compartido').slice(0, 32),
    g: geom,
  };
  return SHARE_CODE_PREFIX + utf8ToBase64Url(JSON.stringify(envelope));
}

export function decodeMapShareCode(code: string): CustomMapData | null {
  try {
    const trimmed = code.trim();
    const raw = trimmed.startsWith(SHARE_CODE_PREFIX)
      ? trimmed.slice(SHARE_CODE_PREFIX.length)
      : trimmed;
    if (!raw || raw.length > 260_000) return null;
    const parsed = JSON.parse(base64UrlToUtf8(raw)) as { n?: unknown; g?: Partial<FirestoreMapGeometry> };
    if (parsed && parsed.g) {
      return decodeCustomMapFromFirestore(parsed.g, typeof parsed.n === 'string' ? parsed.n : undefined);
    }
    // Also tolerate raw CustomMapData base64url
    return normalizeCustomMapData(parsed);
  } catch {
    return null;
  }
}

export function exportMapToJson(map: CustomMapData): string {
  const normalized = normalizeCustomMapData(map) ?? map;
  return JSON.stringify(normalized, null, 2);
}

export function importMapFromJson(raw: string): CustomMapData | null {
  try {
    if (!raw || raw.length > 1_500_000) return null;
    const parsed = JSON.parse(raw) as unknown;
    return normalizeCustomMapData(parsed);
  } catch {
    return null;
  }
}
