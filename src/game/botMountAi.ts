import { getPetEffectiveBonuses, PET_VARIANTS } from './pets';
import { findMountJumpLandingTile, findThrowLandingTile } from './rules';
import {
  BombEntity,
  BotPersonalityId,
  Direction,
  EnemyEntity,
  GameModeId,
  ItemPickup,
  PetState,
  PlayerState,
  TILE_SIZE,
  TileType,
} from './types';

const DIR_ORDER: readonly Direction[] = ['up', 'down', 'left', 'right'];
const DIR_DELTAS: Record<Direction, { dx: number; dy: number }> = {
  up: { dx: 0, dy: -1 },
  down: { dx: 0, dy: 1 },
  left: { dx: -1, dy: 0 },
  right: { dx: 1, dy: 0 },
};

const PERSONALITY_MOUNT_AFFINITY: Record<BotPersonalityId, Record<PetState['variant'], number>> = {
  hunter: { crimson: 24, amber: 16, emerald: 8, cyan: 4 },
  guardian: { cyan: 22, emerald: 16, amber: 10, crimson: 8 },
  tactician: { cyan: 22, emerald: 18, crimson: 10, amber: 8 },
  opportunist: { emerald: 24, amber: 18, crimson: 10, cyan: 6 },
};

export function scoreMountForBot(params: {
  variant: PetState['variant'];
  level: 1 | 2 | 3;
  status: PetState['status'];
  brTransportOnly?: boolean;
  fleeing?: boolean;
  personality: BotPersonalityId;
  healthRatio: number;
  gameMode: GameModeId;
}): number {
  const { variant, level, status, brTransportOnly, fleeing, personality, healthRatio, gameMode } = params;
  if (fleeing) return -999;
  if (brTransportOnly || gameMode === 'battleroyale') {
    return status === 'injured' ? 12 : 34;
  }

  let score = level === 3 ? 90 : level === 2 ? 62 : 35;
  if (status === 'injured') {
    score -= 28;
  }
  score += PERSONALITY_MOUNT_AFFINITY[personality][variant] ?? 10;

  if (healthRatio <= 0.5) {
    if (variant === 'amber') score += 10;
    if (variant === 'cyan') score += 8;
  }
  return score;
}

export interface FreeMountCandidate {
  mount: PetState;
  index: number;
  gx: number;
  gy: number;
  distance: number;
  score: number;
}

export function pickBestFreeMountTarget(params: {
  bot: PlayerState;
  mounts: readonly PetState[];
  routeDistance: (gx: number, gy: number) => number;
  dangerTiles: ReadonlySet<string>;
  personality: BotPersonalityId;
  healthRatio: number;
  gameMode: GameModeId;
  inDanger: boolean;
  isStormRisk: boolean;
  hasDownedAlly: boolean;
  isCtfUrgent: boolean;
  reservedMountTiles?: ReadonlySet<string>;
}): FreeMountCandidate | null {
  const {
    bot,
    mounts,
    routeDistance,
    dangerTiles,
    personality,
    healthRatio,
    gameMode,
    inDanger,
    isStormRisk,
    hasDownedAlly,
    isCtfUrgent,
    reservedMountTiles,
  } = params;

  if (mounts.length === 0) return null;

  const hasPet = Boolean(bot.pet);
  if (hasPet) {
    if (inDanger || isStormRisk || hasDownedAlly || isCtfUrgent) return null;
    if ((bot.botMountSwitchCooldownMs ?? 0) > 0) return null;
  }

  const currentScore = bot.pet
    ? scoreMountForBot({
        variant: bot.pet.variant,
        level: bot.pet.level,
        status: bot.pet.status,
        brTransportOnly: bot.pet.brTransportOnly,
        fleeing: bot.pet.fleeing,
        personality,
        healthRatio,
        gameMode,
      })
    : 0;

  const maxDist = hasPet ? 7 : 15;
  let best: FreeMountCandidate | null = null;
  let bestUtility = -Infinity;

  for (let i = 0; i < mounts.length; i++) {
    const m = mounts[i];
    if (m.fleeing) continue;
    if (m.formerOwnerId && bot.id && m.formerOwnerId === bot.id && (m.reclaimCooldownMs ?? 0) > 0) {
      continue;
    }

    const mgx = Math.floor((m.x + 16) / TILE_SIZE);
    const mgy = Math.floor((m.y + 16) / TILE_SIZE);
    const key = `${mgx},${mgy}`;
    if (dangerTiles.has(key)) continue;

    const dist = routeDistance(mgx, mgy);
    if (!Number.isFinite(dist) || dist > maxDist) continue;

    const score = scoreMountForBot({
      variant: m.variant,
      level: m.level,
      status: m.status,
      brTransportOnly: m.brTransportOnly,
      fleeing: m.fleeing,
      personality,
      healthRatio,
      gameMode,
    });

    if (hasPet && score - currentScore < 16) {
      continue;
    }

    const crowdPenalty = reservedMountTiles?.has(key) ? 14 : 0;
    const utility = score - dist * 2.6 - crowdPenalty;
    if (utility > bestUtility) {
      bestUtility = utility;
      best = {
        mount: m,
        index: i,
        gx: mgx,
        gy: mgy,
        distance: dist,
        score,
      };
    }
  }

  return best;
}

export function decideBotMountStance(params: {
  bot: PlayerState;
  inDanger: boolean;
  botInStormRisk: boolean;
  distToTarget: number;
  targetKind: NonNullable<PlayerState['botObjective']>['kind'] | null;
  isInStealthBush: boolean;
  hasDownedAlly: boolean;
  isCtfUrgent: boolean;
  personality: BotPersonalityId;
  dtMs: number;
  roll01: number;
}): {
  action: 'mount' | 'dismount' | 'keep';
  nextStanceCooldownMs: number;
  nextWalkTimerMs: number;
} {
  const {
    bot,
    inDanger,
    botInStormRisk,
    distToTarget,
    targetKind,
    isInStealthBush,
    hasDownedAlly,
    isCtfUrgent,
    personality,
    dtMs,
    roll01,
  } = params;

  const curCooldown = Math.max(0, (bot.botMountStanceCooldownMs ?? 0) - dtMs);
  const curWalkTimer = Math.max(0, (bot.botMountWalkTimerMs ?? 0) - dtMs);

  const pet = bot.pet;
  if (!pet || pet.status !== 'healthy' || bot.ridingMinecartId || bot.isJumping) {
    return { action: 'keep', nextStanceCooldownMs: curCooldown, nextWalkTimerMs: 0 };
  }

  if (pet.brTransportOnly) {
    if (!pet.mounted) {
      return { action: 'mount', nextStanceCooldownMs: 1200, nextWalkTimerMs: 0 };
    }
    return { action: 'keep', nextStanceCooldownMs: curCooldown, nextWalkTimerMs: 0 };
  }

  const urgentNeedToRide =
    inDanger ||
    botInStormRisk ||
    hasDownedAlly ||
    isCtfUrgent ||
    (targetKind === 'hostile' && distToTarget >= 3) ||
    distToTarget >= 6;

  if (!pet.mounted) {
    if (urgentNeedToRide || curWalkTimer <= 0) {
      return {
        action: 'mount',
        nextStanceCooldownMs: 5500,
        nextWalkTimerMs: 0,
      };
    }
    return {
      action: 'keep',
      nextStanceCooldownMs: curCooldown,
      nextWalkTimerMs: curWalkTimer,
    };
  }

  // Currently mounted: consider dismounting to stroll with companion on calm/tactical phases
  const calmPhase =
    !urgentNeedToRide &&
    (isInStealthBush ||
      targetKind === 'support' ||
      targetKind === 'search' ||
      targetKind === 'item' ||
      targetKind === 'block' ||
      targetKind === null);

  if (calmPhase && curCooldown <= 0) {
    const chance =
      personality === 'guardian'
        ? 0.48
        : personality === 'tactician'
          ? 0.42
          : personality === 'opportunist'
            ? 0.34
            : 0.22;
    if (isInStealthBush || roll01 < chance) {
      const walkDuration =
        personality === 'guardian'
          ? 7000
          : personality === 'tactician'
            ? 6200
            : personality === 'opportunist'
              ? 5200
              : 4200;
      return {
        action: 'dismount',
        nextStanceCooldownMs: 9500,
        nextWalkTimerMs: walkDuration,
      };
    }
    return {
      action: 'keep',
      nextStanceCooldownMs: 3200,
      nextWalkTimerMs: 0,
    };
  }

  return {
    action: 'keep',
    nextStanceCooldownMs: curCooldown,
    nextWalkTimerMs: 0,
  };
}

export function decideBotPetAbility(params: {
  bot: PlayerState;
  inDanger: boolean;
  dangerTiles: ReadonlySet<string>;
  floorTiles: TileType[][];
  floorBombs: readonly BombEntity[];
  blockedKeys: ReadonlySet<string>;
  enemies: readonly EnemyEntity[];
  hostiles: readonly { x: number; y: number }[];
  items: readonly ItemPickup[];
  botGx: number;
  botGy: number;
  gameMode: GameModeId;
}): { trigger: boolean; desiredDir?: Direction } {
  const {
    bot,
    inDanger,
    dangerTiles,
    floorTiles,
    floorBombs,
    blockedKeys,
    enemies,
    hostiles,
    items,
    botGx,
    botGy,
    gameMode,
  } = params;

  const pet = bot.pet;
  if (
    !pet ||
    pet.status !== 'healthy' ||
    pet.brTransportOnly ||
    gameMode === 'battleroyale' ||
    bot.isDead ||
    bot.isDowned ||
    bot.isDashing ||
    bot.isJumping ||
    Boolean(bot.ridingMinecartId) ||
    (bot.silencedTimerMs ?? 0) > 0 ||
    (bot.botMountAbilityCooldownMs ?? 0) > 0 ||
    bot.dashEnergy < bot.maxDashEnergy
  ) {
    return { trigger: false };
  }

  const def = PET_VARIANTS[pet.variant];
  const bonuses = getPetEffectiveBonuses(pet);

  if (def.abilityId === 'LEAP') {
    if (inDanger) {
      for (const dir of DIR_ORDER) {
        const d = DIR_DELTAS[dir];
        const dest = findMountJumpLandingTile(
          floorTiles,
          floorBombs as BombEntity[],
          botGx,
          botGy,
          d.dx,
          d.dy,
          bonuses.leapMaxTiles,
          blockedKeys
        );
        if ((dest.x !== botGx || dest.y !== botGy) && !dangerTiles.has(`${dest.x},${dest.y}`)) {
          return { trigger: true, desiredDir: dir };
        }
      }
    }
    return { trigger: false };
  }

  if (def.abilityId === 'RAM') {
    const closeEnemy = enemies.some((e) => {
      if (e.dying || e.hp <= 0 || e.stunTimerMs > 300) return false;
      const ex = Math.floor((e.x + e.width / 2) / TILE_SIZE);
      const ey = Math.floor((e.y + e.height / 2) / TILE_SIZE);
      return Math.hypot(ex - botGx, ey - botGy) <= 2.1;
    });
    if (closeEnemy) {
      return { trigger: true };
    }
    const closeHostile = hostiles.some((h) => Math.hypot(h.x - botGx, h.y - botGy) <= 2.0);
    if (closeHostile && inDanger) {
      for (const b of floorBombs) {
        if (b.state !== 'IDLE') continue;
        if (Math.hypot(b.gx - botGx, b.gy - botGy) <= 1.5) {
          for (const h of hostiles) {
            const dx = Math.sign(h.x - b.gx);
            const dy = Math.sign(h.y - b.gy);
            const dir: Direction | undefined =
              Math.abs(h.x - b.gx) >= Math.abs(h.y - b.gy)
                ? dx > 0
                  ? 'right'
                  : dx < 0
                    ? 'left'
                    : undefined
                : dy > 0
                  ? 'down'
                  : dy < 0
                    ? 'up'
                    : undefined;
            if (dir) return { trigger: true, desiredDir: dir };
          }
        }
      }
    }
    return { trigger: false };
  }

  if (def.abilityId === 'PULSE') {
    const radius = bonuses.pulseRadiusTiles;
    const urgentBombNearby = inDanger && floorBombs.some((b) => {
      if (b.state === 'CARRIED') return false;
      return Math.hypot(b.gx - botGx, b.gy - botGy) <= radius && b.timerMs <= 1450;
    });
    if (urgentBombNearby) {
      return { trigger: true };
    }
    const activeEnemyNearby = enemies.some((e) => {
      if (e.dying || e.hp <= 0 || e.stunTimerMs > 400) return false;
      const ex = Math.floor((e.x + e.width / 2) / TILE_SIZE);
      const ey = Math.floor((e.y + e.height / 2) / TILE_SIZE);
      return Math.hypot(ex - botGx, ey - botGy) <= radius;
    });
    if (activeEnemyNearby) {
      return { trigger: true };
    }
    return { trigger: false };
  }

  if (def.abilityId === 'SNATCH') {
    const nearbyExposedItems = items.filter((item) => {
      if (floorTiles[item.gy]?.[item.gx] === TileType.BLOCK) return false;
      return Math.hypot(item.gx - botGx, item.gy - botGy) <= 3.0;
    }).length;
    if (nearbyExposedItems >= 1 && !inDanger) {
      return { trigger: true };
    }
    if (inDanger) {
      const closeBomb = floorBombs.find(
        (b) => b.state === 'IDLE' && Math.hypot(b.gx - botGx, b.gy - botGy) <= 1.6
      );
      if (closeBomb) {
        for (const dir of DIR_ORDER) {
          const d = DIR_DELTAS[dir];
          const dest = findThrowLandingTile(
            floorTiles,
            floorBombs as BombEntity[],
            closeBomb.gx,
            closeBomb.gy,
            d.dx,
            d.dy,
            bonuses.throwDistanceTiles,
            blockedKeys
          );
          if (Math.hypot(dest.x - botGx, dest.y - botGy) >= 2) {
            return { trigger: true, desiredDir: dir };
          }
        }
      }
    }
    return { trigger: false };
  }

  return { trigger: false };
}
