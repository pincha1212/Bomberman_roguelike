import {
  addBombAmmo,
  createInitialBombStock,
  powerupIdToBombPack,
} from './bombs';
import {
  PET_VARIANTS,
  applyPetEggPickup,
  getPetEffectiveBonuses,
  healPet,
  powerupIdToPetVariant,
} from './pets';
import {
  BombStockMap,
  BombVariantId,
  CapabilityId,
  Direction,
  MatchSessionKind,
  MountId,
  PetState,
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
  maxVision: 4,
};

export const BOSS_STAGE_INTERVAL = 4;

export const WORLD_BIOMES: readonly WorldBiomeConfig[] = [
  {
    worldIndex: 1,
    wallTheme: 'stone',
    name: 'Fortaleza de Piedra',
    shortLabel: 'PIEDRA',
    accentColor: '#fbbf24',
    backdropColor: '#13261b',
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
    backdropColor: '#0b1c2e',
    backdropGlow: 'rgba(56, 189, 248, 0.14)',
    floorTintCss: '#93c5fd',
    floorTintAlpha: 0.36,
    destructiblePool: [2, 3, 13, 15, 20, 24, 30],
    enemyRoster: ['VOLADOR', 'ARANA'],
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
    backdropColor: '#170b0d',
    backdropGlow: 'rgba(249, 115, 22, 0.14)',
    floorTintCss: '#57281a',
    floorTintAlpha: 0.44,
    destructiblePool: [17, 18, 19, 21, 22, 27, 29, 50],
    enemyRoster: ['ESCARABAJO', 'ARANA'],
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
    backdropColor: '#0d1f14',
    backdropGlow: 'rgba(74, 222, 128, 0.12)',
    floorTintCss: '#166534',
    floorTintAlpha: 0.24,
    destructiblePool: [1, 5, 7, 8, 9, 10, 12, 16, 44, 45, 46, 47, 48, 49, 51, 52, 53, 54, 55, 56],
    enemyRoster: ['VOLADOR', 'ESCARABAJO'],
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
    backdropColor: '#0b222c',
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
  {
    worldIndex: 6,
    wallTheme: 'obsidian',
    name: 'Ciudadela de Obsidiana',
    shortLabel: 'OBSIDIANA',
    accentColor: '#c084fc',
    backdropColor: '#120a1f',
    backdropGlow: 'rgba(192, 132, 252, 0.16)',
    floorTintCss: '#3b0764',
    floorTintAlpha: 0.34,
    destructiblePool: [17, 18, 21, 22, 27, 29, 41, 42, 43, 50],
    enemyRoster: ['ESCARABAJO', 'VOLADOR'],
    bossType: 'BOSS_OBSIDIANA',
    bossName: 'Soberano de Obsidiana',
    bossTitle: 'SOBERANO DE OBSIDIANA',
    bossDesc: 'Teleporta sombras en fase y arroja bombas sombrías sobre la arena.',
    bossHpBase: 16,
  },
  {
    worldIndex: 7,
    wallTheme: 'sandstone',
    name: 'Templo de Arena',
    shortLabel: 'ARENA',
    accentColor: '#facc15',
    backdropColor: '#21180b',
    backdropGlow: 'rgba(250, 204, 21, 0.14)',
    floorTintCss: '#b45309',
    floorTintAlpha: 0.28,
    destructiblePool: [0, 4, 6, 11, 14, 19, 23, 28, 32, 35, 39],
    enemyRoster: ['ARANA', 'ESCARABAJO'],
    bossType: 'BOSS_ARENA',
    bossName: 'Coloso de Arena',
    bossTitle: 'COLOSO DE ARENA',
    bossDesc: 'Invoca escarabajos del desierto y lanza embestidas radiales.',
    bossHpBase: 18,
  },
] as const;

export function getWorldBiomeForLevel(level: number): WorldBiomeConfig {
  const safeLevel = Math.max(1, Math.floor(level));
  const worldIdx = Math.floor((safeLevel - 1) / BOSS_STAGE_INTERVAL) % WORLD_BIOMES.length;
  return WORLD_BIOMES[worldIdx];
}

export function getStartingLevelForBiome(worldIndex: number): number {
  const clampedIdx = Math.max(1, Math.min(WORLD_BIOMES.length, Math.floor(worldIndex)));
  return (clampedIdx - 1) * BOSS_STAGE_INTERVAL + 1;
}

export function getWorldBiomeByTheme(theme: WallThemeId): WorldBiomeConfig {
  return WORLD_BIOMES.find((w) => w.wallTheme === theme) ?? WORLD_BIOMES[0];
}

/**
 * Single source of truth for a stage's biome identity across Adventure, Co-op,
 * custom maps, editor tests, Survival, and PvP arenas.
 */
export function resolveStageBiomeConfig(params: {
  sessionKind: MatchSessionKind;
  level: number;
  customMapWallTheme?: WallThemeId | null;
  arenaWallTheme?: WallThemeId | null;
}): { biome: WorldBiomeConfig; usedFallback: boolean } {
  const { sessionKind, level, customMapWallTheme, arenaWallTheme } = params;
  if (sessionKind === 'adventure') {
    return { biome: getWorldBiomeForLevel(level), usedFallback: false };
  }
  if (sessionKind === 'custom_map' || sessionKind === 'editor_test') {
    if (customMapWallTheme && WORLD_BIOMES.some((w) => w.wallTheme === customMapWallTheme)) {
      return { biome: getWorldBiomeByTheme(customMapWallTheme), usedFallback: false };
    }
    return { biome: getWorldBiomeForLevel(level), usedFallback: true };
  }
  if (arenaWallTheme && WORLD_BIOMES.some((w) => w.wallTheme === arenaWallTheme)) {
    return { biome: getWorldBiomeByTheme(arenaWallTheme), usedFallback: false };
  }
  return { biome: getWorldBiomeForLevel(level), usedFallback: false };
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
    name: 'Louie',
    statMultiplier: 3,
    grantsKick: true,
    bodyColor: '#f59e0b',
    shadeColor: '#b45309',
    accentColor: '#fde047',
    bellyColor: '#fef3c7',
    desc: 'Mascota compañera con rol táctico, habilidad exclusiva y vínculo evolutivo.',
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
  HEALTH_UP: { id: 'HEALTH_UP', label: 'VIDA +1', shortTag: '+♥', color: '#f87171', desc: 'Recupera 1 corazón y sana a tu mascota.' },
  SHIELD_UP: { id: 'SHIELD_UP', label: 'ESCUDO', shortTag: '🛡', color: '#38bdf8', desc: 'Bloquea el próximo impacto.' },
  KICK: { id: 'KICK', label: 'PATADA', shortTag: '👟', color: '#67e8f9', desc: 'Pateá bombas al chocar contra ellas.' },
  GRAB: { id: 'GRAB', label: 'AGARRE', shortTag: '🧤', color: '#22d3ee', desc: 'Levantá y transportá bombas con Espacio.' },
  THROW: { id: 'THROW', label: 'LANZAMIENTO', shortTag: '➜', color: '#a5f3fc', desc: 'Lanzá la bomba que transportás.' },
  MOUNT_BEAST: {
    id: 'MOUNT_BEAST',
    label: 'LOUIE ÁMBAR',
    shortTag: '🐾',
    color: PET_VARIANTS.amber.bodyColor,
    desc: PET_VARIANTS.amber.desc,
  },
  PET_EGG_AMBER: {
    id: 'PET_EGG_AMBER',
    label: 'LOUIE ÁMBAR',
    shortTag: '🐾',
    color: PET_VARIANTS.amber.bodyColor,
    desc: PET_VARIANTS.amber.desc,
  },
  PET_EGG_CRIMSON: {
    id: 'PET_EGG_CRIMSON',
    label: 'LOUIE CARMESÍ',
    shortTag: '🐾',
    color: PET_VARIANTS.crimson.bodyColor,
    desc: PET_VARIANTS.crimson.desc,
  },
  PET_EGG_CYAN: {
    id: 'PET_EGG_CYAN',
    label: 'LOUIE CIAN',
    shortTag: '🐾',
    color: PET_VARIANTS.cyan.bodyColor,
    desc: PET_VARIANTS.cyan.desc,
  },
  PET_EGG_EMERALD: {
    id: 'PET_EGG_EMERALD',
    label: 'LOUIE ESMERALDA',
    shortTag: '🐾',
    color: PET_VARIANTS.emerald.bodyColor,
    desc: PET_VARIANTS.emerald.desc,
  },
  VISION_UP: {
    id: 'VISION_UP',
    label: 'VISOR +1',
    shortTag: '👁',
    color: '#22d3ee',
    desc: 'Amplía el radio de tu visor circular difuminado.',
  },
  BOMB_PACK_PIERCE: {
    id: 'BOMB_PACK_PIERCE',
    label: 'PERFORANTE +2',
    shortTag: '➹',
    color: '#fb7185',
    desc: '+2 Bombas Perforantes: atraviesan 1 bloque blando y dañan x2 a blindados.',
  },
  BOMB_PACK_CRYO: {
    id: 'BOMB_PACK_CRYO',
    label: 'CRIOGÉNICA +2',
    shortTag: '❄',
    color: '#38bdf8',
    desc: '+2 Bombas Criogénicas: nova 3x3 que congela enemigos y retrasa mechas.',
  },
  BOMB_PACK_CLUSTER: {
    id: 'BOMB_PACK_CLUSTER',
    label: 'RACIMO +2',
    shortTag: '❖',
    color: '#f59e0b',
    desc: '+2 Bombas de Racimo: dispersan hasta 4 sub-bombas explosivas.',
  },
  BOMB_PACK_REMOTE: {
    id: 'BOMB_PACK_REMOTE',
    label: 'REMOTA +2',
    shortTag: '◈',
    color: '#34d399',
    desc: '+2 Bombas Remotas: detónalas en el instante exacto con [R] o [F].',
  },
};

export function getEffectivePlayerStats(player: {
  maxBombs: number;
  bombRange: number;
  speed: number;
  mount: MountId | null;
  pet?: PetState | null;
  capabilities: CapabilityId[];
}): {
  maxBombs: number;
  bombRange: number;
  speed: number;
  canKick: boolean;
  visionTilesBonus: number;
  magnetRadiusTiles: number;
  multiplier: 1 | 3;
} {
  if (player.pet) {
    const bonuses = getPetEffectiveBonuses(player.pet);
    return {
      maxBombs: Math.min(8, player.maxBombs + bonuses.maxBombsBonus),
      bombRange: Math.min(8, player.bombRange + bonuses.bombRangeBonus),
      speed: +(Math.min(6.0, player.speed + bonuses.speedBonus)).toFixed(2),
      canKick: Boolean(bonuses.grantsKick || player.capabilities.includes('KICK')),
      visionTilesBonus: bonuses.visionTilesBonus,
      magnetRadiusTiles: bonuses.magnetRadiusTiles,
      multiplier: 1,
    };
  }

  const mountDef = player.mount ? MOUNT_DEFS[player.mount] : null;
  const multiplier: 1 | 3 = mountDef ? mountDef.statMultiplier : 1;
  return {
    maxBombs: player.maxBombs * multiplier,
    bombRange: player.bombRange * multiplier,
    speed: +(player.speed * multiplier).toFixed(2),
    canKick: Boolean(mountDef?.grantsKick || player.capabilities.includes('KICK')),
    visionTilesBonus: 0,
    magnetRadiusTiles: 0,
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
    x?: number;
    y?: number;
    dir?: Direction;
    maxBombs: number;
    bombRange: number;
    speed: number;
    health: number;
    maxHealth: number;
    livesLeft?: number;
    maxLives?: number;
    hasShield: boolean;
    mount: MountId | null;
    pet?: PetState | null;
    capabilities: CapabilityId[];
    visionLevel?: number;
    activeBombVariant?: BombVariantId;
    bombStock?: BombStockMap;
  },
  powerupId: PowerupId
): string {
  const meta = POWERUP_META[powerupId];
  let appliedDesc = meta.desc;

  const bombPack = powerupIdToBombPack(powerupId);
  if (bombPack) {
    if (!player.bombStock) {
      player.bombStock = createInitialBombStock();
    }
    const total = addBombAmmo(player.bombStock, bombPack.variant, bombPack.amount);
    player.activeBombVariant = bombPack.variant;
    return `${meta.desc} (Stock: ${total})`;
  }

  const petVariant = powerupIdToPetVariant(powerupId);
  if (petVariant) {
    const res = applyPetEggPickup(
      player.pet ?? null,
      petVariant,
      player.x ?? 48,
      player.y ?? 48,
      player.dir ?? 'down'
    );
    player.pet = res.pet;
    player.mount = res.pet.status === 'healthy' && res.pet.mounted ? 'beast' : null;
    return res.message;
  }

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
    case 'HEALTH_UP': {
      let healed = false;
      if (player.health < player.maxHealth) {
        player.health = Math.min(player.maxHealth, player.health + 1);
        healed = true;
      } else if (
        typeof player.livesLeft === 'number' &&
        player.livesLeft < (player.maxLives ?? player.livesLeft)
      ) {
        player.livesLeft = Math.min(player.maxLives ?? player.livesLeft + 1, player.livesLeft + 1);
        healed = true;
      }
      if (player.pet && healPet(player.pet)) {
        player.mount = 'beast';
        appliedDesc = healed
          ? 'Recuperaste 1 vida y tu mascota sanó al instante.'
          : 'Tu mascota sanó al instante.';
      } else if (healed) {
        appliedDesc = player.maxHealth <= 1 ? 'Recuperaste 1 vida.' : meta.desc;
      }
      break;
    }
    case 'SHIELD_UP':
      player.hasShield = true;
      break;
    case 'VISION_UP':
      player.visionLevel = Math.min(PLAYER_CAPS.maxVision, (player.visionLevel ?? 0) + 1);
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
