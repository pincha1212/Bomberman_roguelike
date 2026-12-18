import {
  CapabilityId,
  MountId,
  PowerupId,
  WallThemeId,
  WorldBiomeConfig,
} from './types';

export const PLAYER_CAPS = {
  minSpeed: 1.8,
  maxSpeed: 5.0,
  maxBombs: 6,
  maxRange: 6,
  maxHealth: 8,
};

export const BOSS_STAGE_INTERVAL = 4;

export const WORLD_BIOMES: readonly WorldBiomeConfig[] = [
  {
    worldIndex: 1,
    wallTheme: 'stone',
    name: 'Fortaleza de Piedra',
    shortLabel: 'PIEDRA',
    accentColor: '#fbbf24',
    backdropColor: '#17301e',
    backdropGlow: 'rgba(34, 197, 94, 0.11)',
    floorTintCss: 'rgba(0, 0, 0, 0)',
    floorTintAlpha: 0,
    destructiblePool: [0, 4, 6, 11, 14, 19, 38, 39, 40, 41, 42, 43],
    enemyRoster: ['ARANA', 'ESCARABAJO'],
    bossType: 'BOSS_ARANA',
    bossName: 'Araña Madre',
    bossTitle: 'ARAÑA MADRE MUTANTE',
    bossDesc: 'Acecha entre pilares y descarga embestidas repentinas.',
    bossHpBase: 6,
  },
  {
    worldIndex: 2,
    wallTheme: 'ice',
    name: 'Bastión Glacial',
    shortLabel: 'HIELO',
    accentColor: '#38bdf8',
    backdropColor: '#0e2238',
    backdropGlow: 'rgba(56, 189, 248, 0.14)',
    floorTintCss: '#93c5fd',
    floorTintAlpha: 0.36,
    destructiblePool: [2, 3, 13, 15, 20, 24, 30],
    enemyRoster: ['VOLADOR', 'DEATH_ECHO'],
    bossType: 'BOSS_HIELO',
    bossName: 'Titán de Escarcha',
    bossTitle: 'TITÁN DE ESCARCHA',
    bossDesc: 'Emite pulsos gélidos que frenan mechas cercanas antes de embestir.',
    bossHpBase: 8,
  },
  {
    worldIndex: 3,
    wallTheme: 'volcanic',
    name: 'Cráter Volcánico',
    shortLabel: 'VOLCÁN',
    accentColor: '#fb923c',
    backdropColor: '#261314',
    backdropGlow: 'rgba(249, 115, 22, 0.14)',
    floorTintCss: '#57281a',
    floorTintAlpha: 0.44,
    destructiblePool: [17, 18, 19, 21, 22, 27, 29, 50],
    enemyRoster: ['ESCARABAJO', 'DEATH_ECHO'],
    bossType: 'BOSS_VOLCAN',
    bossName: 'Señor del Magma',
    bossTitle: 'SEÑOR DEL MAGMA',
    bossDesc: 'Arroja bombas de magma en arco entre cargas volcánicas.',
    bossHpBase: 10,
  },
  {
    worldIndex: 4,
    wallTheme: 'moss',
    name: 'Ruinas de Musgo',
    shortLabel: 'MUSGO',
    accentColor: '#4ade80',
    backdropColor: '#10261b',
    backdropGlow: 'rgba(74, 222, 128, 0.12)',
    floorTintCss: '#166534',
    floorTintAlpha: 0.24,
    destructiblePool: [1, 5, 7, 8, 9, 10, 12, 16, 44, 45, 46, 47, 48, 49, 51, 52, 53, 54, 55, 56],
    enemyRoster: ['VOLADOR', 'ESCARABAJO', 'DEATH_ECHO'],
    bossType: 'BOSS_MUSGO',
    bossName: 'Guardián de Raíz',
    bossTitle: 'GUARDIÁN DE RAÍZ',
    bossDesc: 'Invoca esporas aladas al cambiar de fase de vida.',
    bossHpBase: 12,
  },
  {
    worldIndex: 5,
    wallTheme: 'coral',
    name: 'Arrecife Coralino',
    shortLabel: 'CORAL',
    accentColor: '#2dd4bf',
    backdropColor: '#0e2833',
    backdropGlow: 'rgba(45, 212, 191, 0.14)',
    floorTintCss: '#d9b978',
    floorTintAlpha: 0.34,
    destructiblePool: [23, 24, 25, 26, 27, 28, 30, 31, 32, 33, 34, 35, 36, 37, 50],
    enemyRoster: ['VOLADOR', 'ESCARABAJO'],
    bossType: 'BOSS_CORAL',
    bossName: 'Leviatán del Arrecife',
    bossTitle: 'LEVIATÁN DEL ARRECIFE',
    bossDesc: 'Desata cargas abisales y ráfagas dobles en la arena central.',
    bossHpBase: 14,
  },
] as const;

export function getWorldBiomeForLevel(level: number): WorldBiomeConfig {
  const safeLevel = Math.max(1, Math.floor(level));
  const worldIdx = Math.floor((safeLevel - 1) / BOSS_STAGE_INTERVAL) % WORLD_BIOMES.length;
  return WORLD_BIOMES[worldIdx];
}

export function getWorldBiomeByTheme(theme: WallThemeId): WorldBiomeConfig {
  return WORLD_BIOMES.find((w) => w.wallTheme === theme) ?? WORLD_BIOMES[0];
}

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

export const SPIDER_ENEMY_PROFILE = { name: 'Araña', burstColor: '#91a38a' } as const;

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
  beast: {
    id: 'beast',
    name: 'Bestia',
    statMultiplier: 3,
    grantsKick: true,
    bodyColor: '#f59e0b',
    shadeColor: '#b45309',
    accentColor: '#fde047',
    bellyColor: '#fef3c7',
    desc: 'Bestia compañera: triplica bombas, alcance y velocidad, patea bombas y salta obstáculos.',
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
  MOUNT_BEAST: {
    id: 'MOUNT_BEAST',
    label: 'BESTIA',
    shortTag: 'x3',
    color: '#f59e0b',
    desc: 'Mascota bestia: triplica tus estadísticas, patea bombas y salta con Shift.',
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
    canKick: Boolean(mountDef?.grantsKick || player.capabilities.includes('KICK')),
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
    case 'MOUNT_BEAST':
      player.mount = 'beast';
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
