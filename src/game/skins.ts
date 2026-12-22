import { getCharacterDef } from './characters';
import { CharacterId, CharacterSkinId } from './types';

export interface CharacterSkinDef {
  id: CharacterSkinId;
  label: string;
  shortLabel: string;
  swatch: string;
  accent: string;
  ringOverride: string | null;
  glowOverride: string | null;
  canvasFilter: string;
  description: string;
}

export const CHARACTER_SKIN_ORDER: readonly CharacterSkinId[] = [
  'original',
  'solar',
  'neon',
  'shadow',
  'emerald',
] as const;

export const CHARACTER_SKINS: Record<CharacterSkinId, CharacterSkinDef> = {
  original: {
    id: 'original',
    label: 'Original',
    shortLabel: 'ORIG',
    swatch: '#94a3b8',
    accent: '#f8fafc',
    ringOverride: null,
    glowOverride: null,
    canvasFilter: 'none',
    description: 'Paleta clásica del personaje.',
  },
  solar: {
    id: 'solar',
    label: 'Solar',
    shortLabel: 'SOL',
    swatch: '#f59e0b',
    accent: '#fde047',
    ringOverride: '#f59e0b',
    glowOverride: '#fde047',
    canvasFilter: 'sepia(0.55) saturate(2.1) hue-rotate(-14deg) brightness(1.06)',
    description: 'Armadura dorada templada por magma.',
  },
  neon: {
    id: 'neon',
    label: 'Neón',
    shortLabel: 'NEÓN',
    swatch: '#e879f9',
    accent: '#22d3ee',
    ringOverride: '#e879f9',
    glowOverride: '#38bdf8',
    canvasFilter: 'saturate(1.9) hue-rotate(128deg) brightness(1.08) contrast(1.08)',
    description: 'Acabado cibernético ultravioleta.',
  },
  shadow: {
    id: 'shadow',
    label: 'Sombra',
    shortLabel: 'SOMB',
    swatch: '#475569',
    accent: '#a78bfa',
    ringOverride: '#8b5cf6',
    glowOverride: '#c4b5fd',
    canvasFilter: 'grayscale(0.65) brightness(0.76) contrast(1.28) hue-rotate(210deg)',
    description: 'Sigilo de obsidiana nocturna.',
  },
  emerald: {
    id: 'emerald',
    label: 'Esmeralda',
    shortLabel: 'ESME',
    swatch: '#10b981',
    accent: '#6ee7b7',
    ringOverride: '#10b981',
    glowOverride: '#34d399',
    canvasFilter: 'saturate(1.65) hue-rotate(-68deg) brightness(1.05)',
    description: 'Brillo mineral de ruinas antiguas.',
  },
};

export const SKIN_STORAGE_KEY = 'bomberman_roguelike_skins_v1';

export type CharacterSkinMap = Partial<Record<CharacterId, CharacterSkinId>>;

export function isValidSkinId(value: unknown): value is CharacterSkinId {
  return typeof value === 'string' && value in CHARACTER_SKINS;
}

export function getSkinDef(skinId?: CharacterSkinId | null): CharacterSkinDef {
  if (skinId && skinId in CHARACTER_SKINS) {
    return CHARACTER_SKINS[skinId];
  }
  return CHARACTER_SKINS.original;
}

export function getEffectiveHeroColors(
  characterId?: CharacterId | null,
  skinId?: CharacterSkinId | null
): {
  ring: string;
  glow: string;
  canvasFilter: string;
  swatch: string;
} {
  const hero = getCharacterDef(characterId);
  const skin = getSkinDef(skinId);
  return {
    ring: skin.ringOverride ?? hero.palette.ring,
    glow: skin.glowOverride ?? hero.palette.glow,
    canvasFilter: skin.canvasFilter,
    swatch: skin.swatch,
  };
}

export function loadSavedSkins(): CharacterSkinMap {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return {};
    const raw = window.localStorage.getItem(SKIN_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object') return {};
    const out: CharacterSkinMap = {};
    for (const key of ['classic', 'ignis', 'volt', 'titan'] as CharacterId[]) {
      if (isValidSkinId(parsed[key])) {
        out[key] = parsed[key];
      }
    }
    return out;
  } catch {
    return {};
  }
}

export function getSavedSkinForCharacter(characterId: CharacterId): CharacterSkinId {
  const map = loadSavedSkins();
  return map[characterId] ?? 'original';
}

export function saveSkinForCharacter(characterId: CharacterId, skinId: CharacterSkinId): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    const map = loadSavedSkins();
    map[characterId] = skinId;
    window.localStorage.setItem(SKIN_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // Ignore storage quota or privacy restrictions
  }
}
