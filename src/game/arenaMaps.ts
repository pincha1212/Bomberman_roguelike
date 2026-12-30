import {
  ARENA_MAP_PRESETS,
  ARENA_MAP_SELECTION_STORAGE_KEY,
  BATTLEROYALE_ALLOWED_PRESET_IDS,
  DEFAULT_ARENA_SELECTION,
  getArenaPresetDef,
  getArenaPresetsForMode,
  isArenaPresetAllowedForMode,
  loadSavedArenaSelection,
  saveArenaSelection,
  type ArenaBiomeChoice,
  type ArenaMapPresetDef,
  type ArenaMapPresetId,
  type ArenaMapSelection,
} from './arenaConfig';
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

export {
  ARENA_MAP_PRESETS,
  ARENA_MAP_SELECTION_STORAGE_KEY,
  BATTLEROYALE_ALLOWED_PRESET_IDS,
  DEFAULT_ARENA_SELECTION,
  getArenaPresetDef,
  getArenaPresetsForMode,
  isArenaPresetAllowedForMode,
  loadSavedArenaSelection,
  saveArenaSelection,
  type ArenaBiomeChoice,
  type ArenaMapPresetDef,
  type ArenaMapPresetId,
  type ArenaMapSelection,
};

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
