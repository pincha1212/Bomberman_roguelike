import { Direction, PetAbilityId, PetState, PetVariantId, PowerupId } from './types';

export interface PetVariantDef {
  id: PetVariantId;
  powerupId: PowerupId;
  name: string;
  shortName: string;
  role: string;
  abilityId: PetAbilityId;
  abilityName: string;
  abilityDesc: string;
  playstyleHint: string;
  bodyColor: string;
  shadeColor: string;
  accentColor: string;
  bellyColor: string;
  passiveSpeedBonus: number;
  passiveBombsBonus: number;
  passiveRangeBonus: number;
  passiveVisionTilesBonus: number;
  grantsKick: boolean;
  magnetRadiusTiles: number;
  dashRegenPerSec: number;
  desc: string;
}

export const PET_LEVEL_XP_THRESHOLDS: Record<1 | 2 | 3, number> = {
  1: 100,
  2: 220,
  3: 220,
};

export const PET_VARIANTS: Record<PetVariantId, PetVariantDef> = {
  amber: {
    id: 'amber',
    powerupId: 'PET_EGG_AMBER',
    name: 'Louie Ámbar',
    shortName: 'ÁMBAR',
    role: 'Movilidad y Evasión',
    abilityId: 'LEAP',
    abilityName: 'Salto Acrobático',
    abilityDesc: 'Salta por encima de bombas, bloques y llamas.',
    playstyleHint: 'Evasivo y veloz: ideal para escapar de encerronas y esquivar jefes.',
    bodyColor: '#f59e0b',
    shadeColor: '#b45309',
    accentColor: '#fde047',
    bellyColor: '#fef3c7',
    passiveSpeedBonus: 0.65,
    passiveBombsBonus: 0,
    passiveRangeBonus: 0,
    passiveVisionTilesBonus: 0,
    grantsKick: true,
    magnetRadiusTiles: 0,
    dashRegenPerSec: 36,
    desc: 'Saltarín veloz (+0.65 vel, patada) con Salto Acrobático [Shift].',
  },
  crimson: {
    id: 'crimson',
    powerupId: 'PET_EGG_CRIMSON',
    name: 'Louie Carmesí',
    shortName: 'CARMESÍ',
    role: 'Ataque y Presión',
    abilityId: 'RAM',
    abilityName: 'Ariete Sísmico',
    abilityDesc: 'Embiste al frente, aturde enemigos y dispara bombas a gran velocidad.',
    playstyleHint: 'Ofensivo: rompe líneas enemigas y lanza bombas veloces como proyectiles.',
    bodyColor: '#ef4444',
    shadeColor: '#991b1b',
    accentColor: '#fca5a5',
    bellyColor: '#fee2e2',
    passiveSpeedBonus: 0.15,
    passiveBombsBonus: 1,
    passiveRangeBonus: 1,
    passiveVisionTilesBonus: 0,
    grantsKick: true,
    magnetRadiusTiles: 0,
    dashRegenPerSec: 31,
    desc: 'Ariete ofensivo (+1 bomba, +1 alcance, patada) con Embestida [Shift].',
  },
  cyan: {
    id: 'cyan',
    powerupId: 'PET_EGG_CYAN',
    name: 'Louie Cian',
    shortName: 'CIAN',
    role: 'Soporte y Visión',
    abilityId: 'PULSE',
    abilityName: 'Pulso Criogénico',
    abilityDesc: 'Congela mechas cercanas, frena enemigos y revela amenazas en la oscuridad.',
    playstyleHint: 'Táctico: controla el ritmo de detonaciones y domina el visor nocturno.',
    bodyColor: '#22d3ee',
    shadeColor: '#0e7490',
    accentColor: '#a5f3fc',
    bellyColor: '#ecfeff',
    passiveSpeedBonus: 0.1,
    passiveBombsBonus: 0,
    passiveRangeBonus: 1,
    passiveVisionTilesBonus: 1.2,
    grantsKick: false,
    magnetRadiusTiles: 0,
    dashRegenPerSec: 26,
    desc: 'Centinela (+1.2c visor, +1 alcance) con Pulso Criogénico [Shift].',
  },
  emerald: {
    id: 'emerald',
    powerupId: 'PET_EGG_EMERALD',
    name: 'Louie Esmeralda',
    shortName: 'ESMERALDA',
    role: 'Utilidad y Manipulación',
    abilityId: 'SNATCH',
    abilityName: 'Zarpa Gancho',
    abilityDesc: 'Arroja o desvía bombas sobre bloques y atrae objetos cercanos.',
    playstyleHint: 'Técnico: manipula bombas a distancia y encadena combos con géiseres.',
    bodyColor: '#34d399',
    shadeColor: '#047857',
    accentColor: '#a7f3d0',
    bellyColor: '#ecfdf5',
    passiveSpeedBonus: 0.35,
    passiveBombsBonus: 1,
    passiveRangeBonus: 0,
    passiveVisionTilesBonus: 0,
    grantsKick: false,
    magnetRadiusTiles: 1.35,
    dashRegenPerSec: 33,
    desc: 'Sabueso (+1 bomba, +0.35 vel, imán) con Zarpa Gancho [Shift].',
  },
};

export const PET_VARIANT_ORDER: readonly PetVariantId[] = ['amber', 'crimson', 'cyan', 'emerald'] as const;

export function powerupIdToPetVariant(powerupId: PowerupId): PetVariantId | null {
  switch (powerupId) {
    case 'PET_EGG_AMBER':
    case 'MOUNT_BEAST':
      return 'amber';
    case 'PET_EGG_CRIMSON':
      return 'crimson';
    case 'PET_EGG_CYAN':
      return 'cyan';
    case 'PET_EGG_EMERALD':
      return 'emerald';
    default:
      return null;
  }
}

export function petVariantToPowerupId(variant: PetVariantId): PowerupId {
  return PET_VARIANTS[variant].powerupId;
}

function hashPetSeed(input: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  h += h << 13;
  h ^= h >>> 7;
  h += h << 3;
  h ^= h >>> 17;
  h += h << 5;
  return h >>> 0;
}

export function pickPetEggVariantForLevel(seed: string, level: number): PetVariantId {
  const idx = hashPetSeed(`${seed}|petEgg|${level}`) % PET_VARIANT_ORDER.length;
  return PET_VARIANT_ORDER[idx];
}

export function getPetRecoveryDurationMs(level: 1 | 2 | 3): number {
  if (level >= 3) return 8000;
  if (level === 2) return 9500;
  return 12000;
}

export function createPetState(
  variant: PetVariantId,
  x: number,
  y: number,
  dir: Direction = 'down'
): PetState {
  return {
    variant,
    level: 1,
    xp: 0,
    xpToNext: PET_LEVEL_XP_THRESHOLDS[1],
    status: 'healthy',
    mounted: true,
    recoveryTimerMs: 0,
    recoveryDurationMs: getPetRecoveryDurationMs(1),
    x,
    y,
    dir,
    walkCycle: 0,
    isMoving: false,
    hitFlashMs: 0,
    invincibleTimerMs: 0,
    dangerAlert: false,
    abilityFlashMs: 0,
  };
}

export interface PetEffectiveBonuses {
  active: boolean;
  speedBonus: number;
  maxBombsBonus: number;
  bombRangeBonus: number;
  visionTilesBonus: number;
  grantsKick: boolean;
  magnetRadiusTiles: number;
  dashRegenPerSec: number;
  leapMaxTiles: number;
  ramStunMs: number;
  pulseFreezeMs: number;
  pulseRadiusTiles: number;
  throwDistanceTiles: number;
  alfaGuardOnBreak: boolean;
}

export function getPetEffectiveBonuses(pet: PetState | null | undefined): PetEffectiveBonuses {
  if (!pet || pet.status !== 'healthy') {
    return {
      active: false,
      speedBonus: 0,
      maxBombsBonus: 0,
      bombRangeBonus: 0,
      visionTilesBonus: 0,
      grantsKick: false,
      magnetRadiusTiles: 0,
      dashRegenPerSec: 34,
      leapMaxTiles: 2,
      ramStunMs: 0,
      pulseFreezeMs: 0,
      pulseRadiusTiles: 0,
      throwDistanceTiles: 0,
      alfaGuardOnBreak: false,
    };
  }

  if (pet.brTransportOnly) {
    const riding = Boolean(pet.mounted && !pet.fleeing);
    return {
      active: riding,
      speedBonus: riding ? 0.45 : 0,
      maxBombsBonus: 0,
      bombRangeBonus: 0,
      visionTilesBonus: 0,
      grantsKick: false,
      magnetRadiusTiles: 0,
      dashRegenPerSec: 34,
      leapMaxTiles: 0,
      ramStunMs: 0,
      pulseFreezeMs: 0,
      pulseRadiusTiles: 0,
      throwDistanceTiles: 0,
      alfaGuardOnBreak: false,
    };
  }

  const def = PET_VARIANTS[pet.variant];
  const lv2 = pet.level >= 2;
  const lv3 = pet.level >= 3;

  return {
    active: true,
    speedBonus: def.passiveSpeedBonus + (lv3 && pet.variant === 'amber' ? 0.25 : lv3 && pet.variant === 'emerald' ? 0.2 : 0),
    maxBombsBonus: def.passiveBombsBonus + (lv3 && (pet.variant === 'crimson' || pet.variant === 'emerald') ? 1 : 0),
    bombRangeBonus: def.passiveRangeBonus + (lv3 && pet.variant === 'crimson' ? 1 : 0),
    visionTilesBonus: def.passiveVisionTilesBonus + (lv3 && pet.variant === 'cyan' ? 0.5 : 0),
    grantsKick: def.grantsKick,
    magnetRadiusTiles: def.magnetRadiusTiles + (lv2 && pet.variant === 'emerald' ? 0.6 : 0) + (lv3 && pet.variant === 'emerald' ? 0.45 : 0),
    dashRegenPerSec: Math.round(def.dashRegenPerSec * (lv2 ? 1.24 : 1)),
    leapMaxTiles: lv2 ? 3 : 2,
    ramStunMs: lv2 ? 1600 : 1200,
    pulseFreezeMs: lv2 ? 1800 : 1400,
    pulseRadiusTiles: lv2 ? 3.2 : 2.5,
    throwDistanceTiles: lv2 ? 4 : 3,
    alfaGuardOnBreak: lv3,
  };
}

export function awardPetXp(
  pet: PetState,
  amount: number
): { leveledUp: boolean; newLevel: 1 | 2 | 3 } {
  if (amount <= 0 || pet.level >= 3) {
    return { leveledUp: false, newLevel: pet.level };
  }

  let leveledUp = false;
  pet.xp += Math.round(amount);

  if (pet.level === 1 && pet.xp >= PET_LEVEL_XP_THRESHOLDS[1]) {
    pet.level = 2;
    pet.xpToNext = PET_LEVEL_XP_THRESHOLDS[2];
    pet.recoveryDurationMs = getPetRecoveryDurationMs(2);
    leveledUp = true;
  }

  if (pet.level === 2 && pet.xp >= PET_LEVEL_XP_THRESHOLDS[2]) {
    pet.level = 3;
    pet.xp = PET_LEVEL_XP_THRESHOLDS[2];
    pet.xpToNext = PET_LEVEL_XP_THRESHOLDS[2];
    pet.recoveryDurationMs = getPetRecoveryDurationMs(3);
    leveledUp = true;
  }

  return { leveledUp, newLevel: pet.level };
}

export function applyPetEggPickup(
  currentPet: PetState | null,
  variant: PetVariantId,
  x: number,
  y: number,
  dir: Direction
): {
  pet: PetState;
  event: 'hatched' | 'evolved' | 'healed_xp' | 'switched';
  message: string;
} {
  const def = PET_VARIANTS[variant];

  if (!currentPet) {
    const hatched = createPetState(variant, x, y, dir);
    return {
      pet: hatched,
      event: 'hatched',
      message: `${def.name}: ${def.desc}`,
    };
  }

  if (currentPet.variant === variant) {
    const wasInjured = currentPet.status === 'injured';
    currentPet.status = 'healthy';
    currentPet.mounted = true;
    currentPet.recoveryTimerMs = 0;
    const { leveledUp, newLevel } = awardPetXp(currentPet, 85);
    return {
      pet: currentPet,
      event: leveledUp ? 'evolved' : 'healed_xp',
      message: leveledUp
        ? `${def.name} subió a Nv.${newLevel} (${def.abilityName} mejorada)!`
        : wasInjured
          ? `${def.name} sanó y ganó +85 XP!`
          : `${def.name} absorbió energía (+85 XP).`,
    };
  }

  // Switching to a different pet variant keeps 50% of previous XP (balanced trade-off)
  const carriedXp = Math.floor(currentPet.xp * 0.5);
  const nextPet = createPetState(variant, x, y, dir);
  awardPetXp(nextPet, carriedXp);
  return {
    pet: nextPet,
    event: 'switched',
    message: `Cambiaste a ${def.name} (${def.role}).`,
  };
}

export function handlePetDamageAbsorption(
  pet: PetState
): { outcome: 'absorbed_injured' | 'lost'; alfaShockwave: boolean } {
  if (pet.status === 'healthy') {
    const alfaShockwave = pet.level >= 3;
    pet.status = 'injured';
    pet.mounted = false;
    pet.recoveryDurationMs = getPetRecoveryDurationMs(pet.level);
    pet.recoveryTimerMs = pet.recoveryDurationMs;
    pet.invincibleTimerMs = 1650;
    pet.hitFlashMs = 320;
    return { outcome: 'absorbed_injured', alfaShockwave };
  }

  return { outcome: 'lost', alfaShockwave: false };
}

export function healPet(pet: PetState): boolean {
  if (pet.status === 'healthy') return false;
  pet.status = 'healthy';
  pet.mounted = true;
  pet.recoveryTimerMs = 0;
  pet.hitFlashMs = 0;
  pet.invincibleTimerMs = Math.max(pet.invincibleTimerMs, 600);
  return true;
}

export function stepPetRecovery(pet: PetState, dtMs: number): { recovered: boolean } {
  if (pet.invincibleTimerMs > 0) {
    pet.invincibleTimerMs = Math.max(0, pet.invincibleTimerMs - dtMs);
  }
  if (pet.hitFlashMs > 0) {
    pet.hitFlashMs = Math.max(0, pet.hitFlashMs - dtMs);
  }
  if (pet.abilityFlashMs > 0) {
    pet.abilityFlashMs = Math.max(0, pet.abilityFlashMs - dtMs);
  }
  if ((pet.reclaimCooldownMs ?? 0) > 0) {
    pet.reclaimCooldownMs = Math.max(0, (pet.reclaimCooldownMs ?? 0) - dtMs);
    if (pet.reclaimCooldownMs === 0) {
      pet.formerOwnerId = null;
    }
  }
  if ((pet.emoteTimerMs ?? 0) > 0) {
    pet.emoteTimerMs = Math.max(0, (pet.emoteTimerMs ?? 0) - dtMs);
    if (pet.emoteTimerMs === 0) {
      pet.emote = null;
    }
  }

  if (pet.status !== 'injured') {
    return { recovered: false };
  }

  pet.recoveryTimerMs = Math.max(0, pet.recoveryTimerMs - dtMs);
  if (pet.recoveryTimerMs <= 0) {
    pet.status = 'healthy';
    pet.mounted = true;
    pet.recoveryTimerMs = 0;
    pet.emote = 'happy';
    pet.emoteTimerMs = 1100;
    return { recovered: true };
  }
  return { recovered: false };
}

export function createFreeMountFromPet(
  pet: PetState,
  x: number,
  y: number,
  formerOwnerId?: string | null
): PetState {
  return {
    ...pet,
    x,
    y,
    mounted: false,
    isMoving: false,
    dangerAlert: false,
    fleeing: false,
    isFreeRoaming: true,
    wasClaimedBefore: true,
    formerOwnerId: formerOwnerId ?? null,
    reclaimCooldownMs: formerOwnerId ? 1700 : 0,
    emote: 'free',
    emoteTimerMs: 1400,
  };
}

export function togglePetMountedStance(pet: PetState): { toggled: boolean; mounted: boolean } {
  if (pet.status !== 'healthy') {
    return { toggled: false, mounted: false };
  }
  pet.mounted = !pet.mounted;
  return { toggled: true, mounted: pet.mounted };
}
