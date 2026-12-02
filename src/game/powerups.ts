import {
  CapabilityId,
  EnemyTypeId,
  MountId,
  PowerupId,
} from './types';

export const PLAYER_CAPS = {
  minSpeed: 1.8,
  maxSpeed: 5.0,
  maxBombs: 6,
  maxRange: 6,
  maxHealth: 8,
};

export const BOSS_STAGE_INTERVAL = 4;

export interface BaseArenaPalette {
  background: string;
  floorA: string;
  floorB: string;
  floorHighlight: string;
  floorShadow: string;
  wallBase: string;
  wallHighlight: string;
  wallShadow: string;
  wallInset: string;
  wallDeep: string;
  wallAccent: string;
  blockBase: string;
  blockHighlight: string;
  blockShadow: string;
  blockSecondary: string;
  blockAccent: string;
  fireOuter: string;
  fireMiddle: string;
  fireCore: string;
  particleBlock: string;
  particleFire: string;
}

export const CLASSIC_ARENA_PALETTE: BaseArenaPalette = {
  background: '#17301e',
  floorA: '#2f7138',
  floorB: '#347a3e',
  floorHighlight: 'rgba(192, 235, 150, 0.13)',
  floorShadow: 'rgba(7, 35, 16, 0.24)',
  wallBase: '#879991',
  wallHighlight: '#d2d9c2',
  wallShadow: '#40564d',
  wallInset: '#344740',
  wallDeep: '#1d3028',
  wallAccent: '#afc0a7',
  blockBase: '#955126',
  blockHighlight: '#d6a35a',
  blockShadow: '#442918',
  blockSecondary: '#b77838',
  blockAccent: '#f5d28a',
  fireOuter: '#f97316',
  fireMiddle: '#facc15',
  fireCore: '#ffffff',
  particleBlock: '#b77838',
  particleFire: '#fb923c',
};

export const CLASSIC_ENEMY_PROFILES: Record<EnemyTypeId, { name: string; body: string; shade: string; accent: string }> = {
  RASTRERO: { name: 'Globo', body: '#ef4444', shade: '#991b1b', accent: '#fde047' },
  VOLADOR: { name: 'Alado', body: '#38bdf8', shade: '#1d4ed8', accent: '#e0f2fe' },
  ESPECIAL: { name: 'Blindado', body: '#a855f7', shade: '#581c87', accent: '#facc15' },
};

export interface MountDef {
  id: MountId;
  name: string;
  statMultiplier: 3;
  grantsKick: true;
  bodyColor: string;
  shadeColor: string;
  accentColor: string;
  bellyColor: string;
  desc: string;
}

export const MOUNT_DEFS: Record<MountId, MountDef> = {
  dino: {
    id: 'dino',
    name: 'Dino Verde',
    statMultiplier: 3,
    grantsKick: true,
    bodyColor: '#4ade80',
    shadeColor: '#15803d',
    accentColor: '#e879f9',
    bellyColor: '#fef08a',
    desc: 'Bestia acorazada: triplica bombas, alcance y velocidad, patea bombas y salta obstáculos.',
  },
  louie: {
    id: 'louie',
    name: 'Bestia Rosa',
    statMultiplier: 3,
    grantsKick: true,
    bodyColor: '#f472b6',
    shadeColor: '#be185d',
    accentColor: '#fde047',
    bellyColor: '#fce7f3',
    desc: 'Bestia ágil: triplica bombas, alcance y velocidad, patea bombas y salta obstáculos.',
  },
};

export interface PowerupMeta {
  id: PowerupId;
  label: string;
  shortTag: string;
  color: string;
  desc: string;
}

export const POWERUP_META: Record<PowerupId, PowerupMeta> = {
  BOMB_UP: { id: 'BOMB_UP', label: 'BOMBA +1', shortTag: '+B', color: '#fbbf24', desc: '+1 bomba simultánea.' },
  FIRE_UP: { id: 'FIRE_UP', label: 'ALCANCE +1', shortTag: '+F', color: '#fb923c', desc: '+1 alcance de explosión.' },
  SPEED_UP: { id: 'SPEED_UP', label: 'VELOCIDAD', shortTag: '+V', color: '#34d399', desc: '+0.35 velocidad de movimiento.' },
  HEALTH_UP: { id: 'HEALTH_UP', label: 'VIDA +1', shortTag: '+♥', color: '#f87171', desc: 'Recupera 1 corazón.' },
  SHIELD_UP: { id: 'SHIELD_UP', label: 'ESCUDO', shortTag: '🛡', color: '#38bdf8', desc: 'Bloquea el próximo impacto.' },
  KICK: { id: 'KICK', label: 'PATADA', shortTag: '👟', color: '#67e8f9', desc: 'Pateá bombas al chocar contra ellas.' },
  GRAB: { id: 'GRAB', label: 'AGARRE', shortTag: '🧤', color: '#22d3ee', desc: 'Levantá y transportá bombas con Espacio.' },
  THROW: { id: 'THROW', label: 'LANZAMIENTO', shortTag: '➜', color: '#a5f3fc', desc: 'Lanzá la bomba que transportás.' },
  MOUNT_DINO: {
    id: 'MOUNT_DINO',
    label: 'DINO VERDE',
    shortTag: 'x3',
    color: '#4ade80',
    desc: 'Montura: triplica tus estadísticas, patea bombas y salta con Shift.',
  },
  MOUNT_LOUIE: {
    id: 'MOUNT_LOUIE',
    label: 'BESTIA ROSA',
    shortTag: 'x3',
    color: '#f472b6',
    desc: 'Montura: triplica tus estadísticas, patea bombas y salta con Shift.',
  },
};

export function getEffectivePlayerStats(player: {
  maxBombs: number;
  bombRange: number;
  speed: number;
  mount: MountId | null;
  capabilities: CapabilityId[];
}): {
  maxBombs: number;
  bombRange: number;
  speed: number;
  canKick: boolean;
  multiplier: 1 | 3;
} {
  const mountDef = player.mount ? MOUNT_DEFS[player.mount] : null;
  const multiplier: 1 | 3 = mountDef ? mountDef.statMultiplier : 1;
  return {
    maxBombs: player.maxBombs * multiplier,
    bombRange: player.bombRange * multiplier,
    speed: +(player.speed * multiplier).toFixed(2),
    canKick: Boolean(mountDef?.grantsKick) || player.capabilities.includes('KICK'),
    multiplier,
  };
}

export function activateCapability(existing: CapabilityId[], cap: CapabilityId): { next: CapabilityId[]; added: boolean } {
  if (existing.includes(cap)) {
    return { next: existing, added: false };
  }
  if (cap === 'THROW' && !existing.includes('GRAB')) {
    return { next: existing, added: false };
  }
  return { next: [...existing, cap], added: true };
}

export function applyPowerupToPlayer(
  player: {
    maxBombs: number;
    bombRange: number;
    speed: number;
    health: number;
    maxHealth: number;
    hasShield: boolean;
    mount: MountId | null;
    capabilities: CapabilityId[];
  },
  powerupId: PowerupId
): string {
  const meta = POWERUP_META[powerupId];
  let appliedDesc = meta.desc;

  switch (powerupId) {
    case 'BOMB_UP':
      player.maxBombs = Math.min(PLAYER_CAPS.maxBombs, player.maxBombs + 1);
      break;
    case 'FIRE_UP':
      player.bombRange = Math.min(PLAYER_CAPS.maxRange, player.bombRange + 1);
      break;
    case 'SPEED_UP':
      player.speed = Math.min(PLAYER_CAPS.maxSpeed, +(player.speed + 0.35).toFixed(2));
      break;
    case 'HEALTH_UP':
      player.health = Math.min(player.maxHealth, player.health + 1);
      break;
    case 'SHIELD_UP':
      player.hasShield = true;
      break;
    case 'MOUNT_DINO':
      player.mount = 'dino';
      break;
    case 'MOUNT_LOUIE':
      player.mount = 'louie';
      break;
    case 'KICK':
    case 'GRAB':
    case 'THROW': {
      const res = activateCapability(player.capabilities, powerupId);
      player.capabilities = res.next;
      if (!res.added && powerupId === 'THROW' && !player.capabilities.includes('GRAB')) {
        const grabRes = activateCapability(player.capabilities, 'GRAB');
        player.capabilities = grabRes.next;
        appliedDesc = 'Desbloqueaste AGARRE previo a LANZAMIENTO.';
      }
      break;
    }
  }

  return appliedDesc;
}
