import type { CapabilityId, CtfClassId, CtfMapLayoutId, PressureTrapKind } from './types';

export const CTF_MAP_WIDTH = 29;
export const CTF_MAP_HEIGHT = 15;
export const CTF_RESPAWN_DELAY_MS = 2600;
export const CTF_RESPAWN_INVINCIBLE_MS = 2000;
export const CTF_FLAG_AUTO_RETURN_MS = 15_000;
export const CTF_DEFAULT_TARGET_CAPTURES = 3;
export const CTF_TARGET_CAPTURE_OPTIONS = [1, 2, 3, 5] as const;

export type CtfConcreteLayoutId = Exclude<CtfMapLayoutId, 'auto'>;

export interface CtfMapLayoutDef {
  id: CtfMapLayoutId;
  label: string;
  shortLabel: string;
  sizeLabel: string;
  strategyHint: string;
  width: number;
  height: number;
}

export const CTF_CONCRETE_LAYOUT_IDS: readonly CtfConcreteLayoutId[] = [
  'lanes',
  'fortress',
  'bridge',
  'labyrinth',
  'arena_blitz',
] as const;

export const CTF_MAP_LAYOUT_ORDER: readonly CtfMapLayoutId[] = [
  'auto',
  ...CTF_CONCRETE_LAYOUT_IDS,
] as const;

export const CTF_MAP_LAYOUTS: Record<CtfMapLayoutId, CtfMapLayoutDef> = {
  auto: {
    id: 'auto',
    label: 'Arena Aleatoria',
    shortLabel: 'Auto',
    sizeLabel: 'Variada',
    strategyHint: 'Rota automáticamente entre los 5 mapas estratégicos.',
    width: 29,
    height: 15,
  },
  lanes: {
    id: 'lanes',
    label: '3 Carriles Tácticos',
    shortLabel: '3 Carriles',
    sizeLabel: '29×15',
    strategyHint: 'Tres rutas paralelas con cruces rápidos para ataques coordinados.',
    width: 29,
    height: 15,
  },
  fortress: {
    id: 'fortress',
    label: 'Ciudadelas Gemelas',
    shortLabel: 'Ciudadela',
    sizeLabel: '29×15',
    strategyHint: 'Bastiones fortificados y portones rompibles; premia brechas y defensa.',
    width: 29,
    height: 15,
  },
  bridge: {
    id: 'bridge',
    label: 'Puentes de Flanqueo',
    shortLabel: 'Puentes',
    sizeLabel: '29×17',
    strategyHint: 'Muro central con 3 puentes clave para emboscadas y engaños.',
    width: 29,
    height: 17,
  },
  labyrinth: {
    id: 'labyrinth',
    label: 'Búnker Emboscada',
    shortLabel: 'Búnker',
    sizeLabel: '27×17',
    strategyHint: 'Cámaras escalonadas y cobertura densa; favorece Visor y lanzamientos.',
    width: 27,
    height: 17,
  },
  arena_blitz: {
    id: 'arena_blitz',
    label: 'Coliseo Abierto',
    shortLabel: 'Coliseo',
    sizeLabel: '25×13',
    strategyHint: 'Arena compacta y abierta de ritmo veloz para carreras agresivas.',
    width: 25,
    height: 13,
  },
};

export function getCtfMapLayoutDef(id?: CtfMapLayoutId | null): CtfMapLayoutDef {
  if (id && id in CTF_MAP_LAYOUTS) return CTF_MAP_LAYOUTS[id];
  return CTF_MAP_LAYOUTS.auto;
}

export interface CtfClassDef {
  id: CtfClassId;
  name: string;
  shortLabel: string;
  role: string;
  accentColor: string;
  pros: string;
  cons: string;
  speed: number;
  maxBombs: number;
  bombRange: number;
  maxHealth: number;
  startsWithShield: boolean;
  visionLevel: number;
  capabilities: readonly CapabilityId[];
  signatureTrap: PressureTrapKind;
}

export const CTF_CLASS_ORDER: readonly CtfClassId[] = [
  'runner',
  'artillery',
  'sapper',
  'sentinel',
  'tactician',
] as const;

export const CTF_CLASSES: Record<CtfClassId, CtfClassDef> = {
  runner: {
    id: 'runner',
    name: 'Corredor',
    shortLabel: 'CORREDOR',
    role: 'Portador ágil',
    accentColor: '#38bdf8',
    pros: 'Vel. máx (3.45) · Patear · +1 Visor',
    cons: '1 ♥ · 1 bomba · Alcance 2',
    speed: 3.45,
    maxBombs: 1,
    bombRange: 2,
    maxHealth: 1,
    startsWithShield: false,
    visionLevel: 1,
    capabilities: ['KICK'],
    signatureTrap: 'fog_emitter',
  },
  artillery: {
    id: 'artillery',
    name: 'Artillero',
    shortLabel: 'ARTILLERO',
    role: 'Largo alcance',
    accentColor: '#fb923c',
    pros: 'Alcance 4 · 2 bombas · Agarrar/Lanzar',
    cons: '1 ♥ · Vel. baja (2.45) · Sin patear',
    speed: 2.45,
    maxBombs: 2,
    bombRange: 4,
    maxHealth: 1,
    startsWithShield: false,
    visionLevel: 0,
    capabilities: ['GRAB', 'THROW'],
    signatureTrap: 'magnet_field',
  },
  sapper: {
    id: 'sapper',
    name: 'Zapador',
    shortLabel: 'ZAPADOR',
    role: 'Control de zona',
    accentColor: '#fbbf24',
    pros: '3 bombas · Patear + Agarrar',
    cons: '1 ♥ · Vel. moderada (2.6) · Alcance 2',
    speed: 2.6,
    maxBombs: 3,
    bombRange: 2,
    maxHealth: 1,
    startsWithShield: false,
    visionLevel: 0,
    capabilities: ['KICK', 'GRAB'],
    signatureTrap: 'snare_vines',
  },
  sentinel: {
    id: 'sentinel',
    name: 'Centinela',
    shortLabel: 'CENTINELA',
    role: 'Control y defensa',
    accentColor: '#34d399',
    pros: 'Patear + Agarrar/Lanzar · 2 bombas · Alc. 3',
    cons: '1 ♥ · Vel. lenta (2.35) · Sin visor',
    speed: 2.35,
    maxBombs: 2,
    bombRange: 3,
    maxHealth: 1,
    startsWithShield: false,
    visionLevel: 0,
    capabilities: ['KICK', 'GRAB', 'THROW'],
    signatureTrap: 'turret',
  },
  tactician: {
    id: 'tactician',
    name: 'Táctico',
    shortLabel: 'TÁCTICO',
    role: 'Reconocimiento',
    accentColor: '#c084fc',
    pros: '+2 Visor · Alcance 3 · 2 bombas · Patear',
    cons: '1 ♥ · Sin agarrar ni lanzar',
    speed: 2.9,
    maxBombs: 2,
    bombRange: 3,
    maxHealth: 1,
    startsWithShield: false,
    visionLevel: 2,
    capabilities: ['KICK'],
    signatureTrap: 'decoy_clone',
  },
};

export function getCtfClassDef(id?: CtfClassId | null): CtfClassDef {
  if (id && id in CTF_CLASSES) return CTF_CLASSES[id];
  return CTF_CLASSES.tactician;
}
