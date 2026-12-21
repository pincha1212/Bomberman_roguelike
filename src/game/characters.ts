import { BombVariantId, CharacterId } from './types';

export type CharacterCrestStyle = 'antenna' | 'flame' | 'visor' | 'crown';

export interface CharacterPalette {
  helmet: string;
  helmetShade: string;
  suit: string;
  suitShade: string;
  accent: string;
  glow: string;
  ring: string;
}

export interface CharacterStatsModifier {
  speed: number;
  maxBombs: number;
  bombRange: number;
  maxHealth: number;
  startsWithShield: boolean;
  visionLevel: number;
  fuseMultiplier: number;
  startingSpecialBomb?: { variant: BombVariantId; bonusAmmo: number };
}

export interface CharacterDef {
  id: CharacterId;
  name: string;
  shortName: string;
  title: string;
  personality: string;
  role: string;
  crestStyle: CharacterCrestStyle;
  palette: CharacterPalette;
  stats: CharacterStatsModifier;
}

export const CHARACTER_ORDER: readonly CharacterId[] = [
  'classic',
  'ignis',
  'volt',
  'titan',
] as const;

export const CHARACTER_ROSTER: Record<CharacterId, CharacterDef> = {
  classic: {
    id: 'classic',
    name: 'Blanco',
    shortName: 'BLANCO',
    title: 'Bomber Clásico',
    personality: 'Equilibrado, preciso y adaptable a cualquier pasillo.',
    role: 'Versátil',
    crestStyle: 'antenna',
    palette: {
      helmet: '#f8fafc',
      helmetShade: '#cbd5e1',
      suit: '#2563eb',
      suitShade: '#1d4ed8',
      accent: '#f43f5e',
      glow: '#38bdf8',
      ring: '#60a5fa',
    },
    stats: {
      speed: 2.85,
      maxBombs: 1,
      bombRange: 1,
      maxHealth: 3,
      startsWithShield: false,
      visionLevel: 0,
      fuseMultiplier: 1.0,
    },
  },
  ignis: {
    id: 'ignis',
    name: 'Ignis',
    shortName: 'IGNIS',
    title: 'Piro-Asalto',
    personality: 'Impulsivo y ofensivo; domina corredores largos con llamas rápidas.',
    role: 'Asalto Ígneo',
    crestStyle: 'flame',
    palette: {
      helmet: '#fb7185',
      helmetShade: '#be123c',
      suit: '#ea580c',
      suitShade: '#9a3412',
      accent: '#fde047',
      glow: '#fb923c',
      ring: '#f97316',
    },
    stats: {
      speed: 2.8,
      maxBombs: 1,
      bombRange: 2,
      maxHealth: 3,
      startsWithShield: false,
      visionLevel: 0,
      fuseMultiplier: 0.9,
      startingSpecialBomb: { variant: 'pierce', bonusAmmo: 1 },
    },
  },
  volt: {
    id: 'volt',
    name: 'Volt',
    shortName: 'VOLT',
    title: 'Táctico Crio',
    personality: 'Ágil y calculador; ve más lejos en la oscuridad y reacciona antes.',
    role: 'Explorador',
    crestStyle: 'visor',
    palette: {
      helmet: '#22d3ee',
      helmetShade: '#0e7490',
      suit: '#1e293b',
      suitShade: '#0f172a',
      accent: '#a5f3fc',
      glow: '#22d3ee',
      ring: '#22d3ee',
    },
    stats: {
      speed: 3.15,
      maxBombs: 1,
      bombRange: 1,
      maxHealth: 3,
      startsWithShield: false,
      visionLevel: 1,
      fuseMultiplier: 1.0,
      startingSpecialBomb: { variant: 'cryo', bonusAmmo: 1 },
    },
  },
  titan: {
    id: 'titan',
    name: 'Titán',
    shortName: 'TITÁN',
    title: 'Blindado Áureo',
    personality: 'Resistente y metódico; inicia con escudo y doble capacidad de bombas.',
    role: 'Tanque / Control',
    crestStyle: 'crown',
    palette: {
      helmet: '#fbbf24',
      helmetShade: '#b45309',
      suit: '#78350f',
      suitShade: '#451a03',
      accent: '#34d399',
      glow: '#fde047',
      ring: '#fbbf24',
    },
    stats: {
      speed: 2.65,
      maxBombs: 2,
      bombRange: 1,
      maxHealth: 4,
      startsWithShield: true,
      visionLevel: 0,
      fuseMultiplier: 1.04,
      startingSpecialBomb: { variant: 'cluster', bonusAmmo: 1 },
    },
  },
};

const customCharacterRegistry = new Map<string, CharacterDef>();

export function registerCharacterDef(def: CharacterDef): void {
  customCharacterRegistry.set(def.id, def);
}

export function getCharacterDef(id?: CharacterId | string | null): CharacterDef {
  if (id && customCharacterRegistry.has(id)) {
    return customCharacterRegistry.get(id)!;
  }
  if (id && id in CHARACTER_ROSTER) {
    return CHARACTER_ROSTER[id as CharacterId];
  }
  return CHARACTER_ROSTER.classic;
}

export function getAllCharacters(): CharacterDef[] {
  return CHARACTER_ORDER.map((id) => getCharacterDef(id));
}

export function getBotRosterExcluding(primaryId: CharacterId): CharacterId[] {
  return CHARACTER_ORDER.filter((id) => id !== primaryId);
}
