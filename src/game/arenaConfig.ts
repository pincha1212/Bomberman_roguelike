import { WORLD_BIOMES } from './powerups';
import type { GameModeId, WallThemeId } from './types';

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

export type RoomCompositionId =
  | 'auto'
  | 'split_hazard'
  | 'central_hub'
  | 'branching_loop'
  | 'grand_wings'
  | 'terraced';

export interface ArenaMapPresetDef {
  id: Exclude<ArenaMapPresetId, 'saved_custom'>;
  label: string;
  shortLabel: string;
  description: string;
  connectedRooms: boolean;
  composition?: RoomCompositionId;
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

export function getArenaPresetDef(presetId: ArenaMapPresetId): ArenaMapPresetDef {
  if (presetId === 'saved_custom') {
    return ARENA_MAP_PRESETS[0];
  }
  return ARENA_MAP_PRESETS.find((p) => p.id === presetId) ?? ARENA_MAP_PRESETS[0];
}
