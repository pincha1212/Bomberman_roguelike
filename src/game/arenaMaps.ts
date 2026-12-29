import { createSeededRng, hashSeed } from './mapBiomeGenerator';
import {
  generateConnectedRoomsLayout,
  type RoomCompositionArchetype,
} from './roomDungeonGenerator';
import { getWorldBiomeByTheme, WORLD_BIOMES } from './powerups';
import {
  getMapSpawnPoints,
  isCustomMapPlayable,
  loadSavedCustomMap,
  type CustomMapData,
} from './mapEditor';
import { autoDecorateMap } from './mapProps';
import { TileType, type GameModeId, type WallThemeId } from './types';

export type ArenaMapPresetId =
  | 'auto'
  | 'river_crossing'
  | 'central_hub'
  | 'branching_loop'
  | 'grand_wings'
  | 'terraced'
  | 'classic'
  | 'saved_custom';

export type ArenaBiomeChoice = 'auto' | WallThemeId;

export interface ArenaMapPresetDef {
  id: Exclude<ArenaMapPresetId, 'saved_custom'>;
  label: string;
  shortLabel: string;
  description: string;
  connectedRooms: boolean;
  composition?: RoomCompositionArchetype;
}

export const ARENA_MAP_SELECTION_STORAGE_KEY = 'bombermanArenaSelectionV1';

export const ARENA_MAP_PRESETS: readonly ArenaMapPresetDef[] = [
  {
    id: 'auto',
    label: 'Aleatorio',
    shortLabel: 'Auto',
    description: 'Cambia de arquitectura y terreno en cada partida.',
    connectedRooms: true,
    composition: 'auto',
  },
  {
    id: 'river_crossing',
    label: 'Río / Lava',
    shortLabel: 'Río',
    description: 'Sectores divididos por un río serpenteante con puentes tácticos.',
    connectedRooms: true,
    composition: 'split_hazard',
  },
  {
    id: 'central_hub',
    label: 'Plaza Central',
    shortLabel: 'Plaza',
    description: 'Gran cámara central rodeada por salas satélites en anillo.',
    connectedRooms: true,
    composition: 'central_hub',
  },
  {
    id: 'branching_loop',
    label: 'Laberinto',
    shortLabel: 'Ramas',
    description: 'Salas ramificadas con rutas alternativas de flanqueo.',
    connectedRooms: true,
    composition: 'branching_loop',
  },
  {
    id: 'grand_wings',
    label: 'Alas Gemelas',
    shortLabel: 'Alas',
    description: 'Dos alas monumentales unidas por pasillos y puentes.',
    connectedRooms: true,
    composition: 'grand_wings',
  },
  {
    id: 'terraced',
    label: 'Terrazas',
    shortLabel: 'Terraza',
    description: 'Cámaras escalonadas conectadas mediante escaleras alineadas.',
    connectedRooms: true,
    composition: 'terraced',
  },
  {
    id: 'classic',
    label: 'Clásico',
    shortLabel: 'Clásico',
    description: 'Arena rectangular tradicional con pilares tácticos.',
    connectedRooms: false,
  },
] as const;

export const BATTLEROYALE_ALLOWED_PRESET_IDS: readonly ArenaMapPresetId[] = [
  'auto',
  'river_crossing',
  'central_hub',
  'branching_loop',
  'grand_wings',
  'terraced',
] as const;

export function isArenaPresetAllowedForMode(
  presetId: ArenaMapPresetId,
  mode: GameModeId
): boolean {
  if (mode !== 'battleroyale') return true;
  return BATTLEROYALE_ALLOWED_PRESET_IDS.includes(presetId);
}

export function getArenaPresetsForMode(mode: GameModeId): readonly ArenaMapPresetDef[] {
  if (mode !== 'battleroyale') return ARENA_MAP_PRESETS;
  return ARENA_MAP_PRESETS.filter((p) => BATTLEROYALE_ALLOWED_PRESET_IDS.includes(p.id));
}

export interface ArenaMapSelection {
  presetId: ArenaMapPresetId;
  biomeChoice: ArenaBiomeChoice;
}

export const DEFAULT_ARENA_SELECTION: ArenaMapSelection = {
  presetId: 'auto',
  biomeChoice: 'auto',
};

const VALID_PRESET_IDS = new Set<string>([
  ...ARENA_MAP_PRESETS.map((p) => p.id),
  'saved_custom',
]);

const VALID_BIOME_IDS = new Set<string>([
  'auto',
  ...WORLD_BIOMES.map((b) => b.wallTheme),
]);

export function loadSavedArenaSelection(): ArenaMapSelection {
  try {
    const raw = localStorage.getItem(ARENA_MAP_SELECTION_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_ARENA_SELECTION };
    const parsed = JSON.parse(raw) as Partial<ArenaMapSelection>;
    const presetId =
      typeof parsed.presetId === 'string' && VALID_PRESET_IDS.has(parsed.presetId)
        ? (parsed.presetId as ArenaMapPresetId)
        : 'auto';
    const biomeChoice =
      typeof parsed.biomeChoice === 'string' && VALID_BIOME_IDS.has(parsed.biomeChoice)
        ? (parsed.biomeChoice as ArenaBiomeChoice)
        : 'auto';
    return { presetId, biomeChoice };
  } catch {
    return { ...DEFAULT_ARENA_SELECTION };
  }
}

export function saveArenaSelection(selection: ArenaMapSelection): void {
  try {
    localStorage.setItem(ARENA_MAP_SELECTION_STORAGE_KEY, JSON.stringify(selection));
  } catch {
    // ignore storage quota failures
  }
}

export function resolveArenaBiomeTheme(
  biomeChoice: ArenaBiomeChoice,
  seed: string,
  fallbackLevel = 1
): WallThemeId {
  if (biomeChoice !== 'auto') {
    return getWorldBiomeByTheme(biomeChoice).wallTheme;
  }
  const idx = hashSeed(`${seed}|arenaBiome:${fallbackLevel}`) % WORLD_BIOMES.length;
  return WORLD_BIOMES[idx]?.wallTheme ?? 'stone';
}

export function resolveArenaPresetGeneration(
  presetId: ArenaMapPresetId,
  seed: string,
  mode?: GameModeId
): {
  resolvedPresetId: Exclude<ArenaMapPresetId, 'auto' | 'saved_custom'>;
  connectedRooms: boolean;
  roomComposition?: RoomCompositionArchetype;
} {
  const pool = getArenaPresetsForMode(mode ?? 'ffa').filter((p) => p.id !== 'auto');
  const isAllowed = mode ? isArenaPresetAllowedForMode(presetId, mode) : true;
  if (presetId === 'auto' || presetId === 'saved_custom' || !isAllowed) {
    const rng = createSeededRng(hashSeed(`${seed}|arenaPreset`));
    const picked = pool[Math.floor(rng() * pool.length)] ?? pool[0];
    return {
      resolvedPresetId: picked.id as Exclude<ArenaMapPresetId, 'auto' | 'saved_custom'>,
      connectedRooms: picked.connectedRooms,
      roomComposition: picked.composition,
    };
  }
  const def = pool.find((p) => p.id === presetId) ?? ARENA_MAP_PRESETS.find((p) => p.id === presetId) ?? pool[0];
  return {
    resolvedPresetId: def.id as Exclude<ArenaMapPresetId, 'auto' | 'saved_custom'>,
    connectedRooms: def.connectedRooms,
    roomComposition: def.composition,
  };
}

export function isSavedArenaMapAvailable(): boolean {
  const saved = loadSavedCustomMap();
  return Boolean(saved && isCustomMapPlayable(saved));
}

export function getSavedArenaCustomMap(): CustomMapData | null {
  const saved = loadSavedCustomMap();
  if (!saved || !isCustomMapPlayable(saved)) return null;
  return { ...saved, targetLevel: null };
}

export function getArenaPresetDef(presetId: ArenaMapPresetId): ArenaMapPresetDef {
  if (presetId === 'saved_custom') {
    return ARENA_MAP_PRESETS[0];
  }
  return ARENA_MAP_PRESETS.find((p) => p.id === presetId) ?? ARENA_MAP_PRESETS[0];
}

export function buildArenaLevelSeed(
  baseSeed: string,
  presetId: ArenaMapPresetId,
  biomeChoice: ArenaBiomeChoice,
  mode: GameModeId
): string {
  return `${baseSeed}|mode:${mode}|preset:${presetId}|biome:${biomeChoice}`;
}

/**
 * Generates a complete, BFS-verified CustomMapData for any connected-room arena preset.
 * Useful for deterministic previews, tests, and direct custom-map launches.
 */
export function buildArenaCustomMap(params: {
  presetId: Exclude<ArenaMapPresetId, 'classic' | 'saved_custom'>;
  biomeChoice?: ArenaBiomeChoice;
  seed: string;
  width?: number;
  height?: number;
  targetRooms?: number;
}): CustomMapData {
  const resolved = resolveArenaPresetGeneration(params.presetId, params.seed);
  const wallTheme = resolveArenaBiomeTheme(params.biomeChoice ?? 'auto', params.seed);
  const composition = resolved.roomComposition ?? 'auto';
  const width = params.width ?? 29;
  const height = params.height ?? 23;
  const targetRooms = params.targetRooms ?? 5;

  const layout = generateConnectedRoomsLayout({
    width,
    height,
    targetRooms,
    composition,
    wallTheme,
    connectorKind: 'mixed',
    includeBlocks: true,
    addLoops: true,
    allowBiomeHazards: true,
    seed: params.seed,
  });

  const props = autoDecorateMap(
    {
      width: layout.width,
      height: layout.height,
      tiles: layout.tiles,
      floorTiles: layout.floorTiles,
      platformOverlays: layout.platformOverlays,
      voidMask: layout.voidMask,
      rails: [],
      customSpawns: layout.spawnPoints,
      wallTheme,
      floorTheme: wallTheme,
    },
    hashSeed(`${params.seed}|props`),
    { density: 'medium', layerScope: 'all' }
  );

  // Defensive guarantee: spawns stay completely clear of solid tiles
  const spawns = getMapSpawnPoints(layout.tiles, layout.voidMask, layout.spawnPoints);
  for (const sp of spawns) {
    layout.tiles[sp.y][sp.x] = TileType.EMPTY;
  }

  const presetDef = getArenaPresetDef(resolved.resolvedPresetId);
  const biomeDef = getWorldBiomeByTheme(wallTheme);

  return {
    version: 3,
    name: `${presetDef.label} · ${biomeDef.shortLabel}`,
    width: layout.width,
    height: layout.height,
    tiles: layout.tiles,
    rotations: layout.rotations,
    floorTiles: layout.floorTiles,
    floorRotations: layout.floorRotations,
    platformOverlays: layout.platformOverlays,
    voidMask: layout.voidMask,
    rails: [],
    customSpawns: spawns,
    targetLevel: null,
    wallTheme,
    floorTheme: wallTheme,
    props,
  };
}
