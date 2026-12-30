import test from 'node:test';
import assert from 'node:assert/strict';
import {
  decideBotMountStance,
  decideBotPetAbility,
  pickBestFreeMountTarget,
  scoreMountForBot,
} from './botMountAi';
import { awardPetXp, createPetState } from './pets';
import { PET_LEVEL_XP_THRESHOLDS } from './pets';
import { BombEntity, PlayerState, TILE_SIZE, TileType } from './types';

function makeTestBot(overrides: Partial<PlayerState> = {}): PlayerState {
  return {
    id: 'bot-1',
    name: 'Bot 1',
    isBot: true,
    controlSlot: 'ai',
    x: TILE_SIZE * 2 + 8,
    y: TILE_SIZE * 2 + 8,
    width: 32,
    height: 32,
    dir: 'right',
    isMoving: false,
    walkCycle: 0,
    speed: 3,
    maxBombs: 1,
    bombRange: 2,
    health: 3,
    maxHealth: 3,
    hasShield: false,
    mount: null,
    pet: null,
    capabilities: [],
    dashEnergy: 100,
    maxDashEnergy: 100,
    isDashing: false,
    dashTimerMs: 0,
    isJumping: false,
    jumpProgress: 0,
    jumpDurationMs: 260,
    jumpStartPx: 0,
    jumpStartPy: 0,
    jumpTargetPx: 0,
    jumpTargetPy: 0,
    dashGhostTrails: [],
    isInvincible: false,
    invincibleTimerMs: 0,
    hitFlashMs: 0,
    squashX: 1,
    squashY: 1,
    carryingBombId: null,
    godMode: false,
    visionLevel: 0,
    visionAngle: 0,
    ...overrides,
  };
}

function makeOpenGrid(width = 9, height = 9): TileType[][] {
  return Array.from({ length: height }, (_, gy) =>
    Array.from({ length: width }, (_, gx) =>
      gx === 0 || gy === 0 || gx === width - 1 || gy === height - 1 ? TileType.WALL : TileType.EMPTY
    )
  );
}

test('pickBestFreeMountTarget prefers personality affinity, avoids reclaim cooldown & danger, and upgrades meaningfully', () => {
  const bot = makeTestBot({ id: 'bot-hunter' });
  const cyanMount = createPetState('cyan', TILE_SIZE * 4 + 8, TILE_SIZE * 2 + 8, 'down');
  const crimsonMount = createPetState('crimson', TILE_SIZE * 5 + 8, TILE_SIZE * 2 + 8, 'down');

  const routeDistance = (gx: number, gy: number) => Math.abs(gx - 2) + Math.abs(gy - 2);

  // Unmounted hunter bot favors crimson even 1 tile farther away
  const chosen = pickBestFreeMountTarget({
    bot,
    mounts: [cyanMount, crimsonMount],
    routeDistance,
    dangerTiles: new Set(),
    personality: 'hunter',
    healthRatio: 1,
    gameMode: 'ffa',
    inDanger: false,
    isStormRisk: false,
    hasDownedAlly: false,
    isCtfUrgent: false,
  });
  assert.equal(chosen?.mount.variant, 'crimson');

  // Reclaim cooldown blocks bot from immediately grabbing the mount it just released
  crimsonMount.formerOwnerId = 'bot-hunter';
  crimsonMount.reclaimCooldownMs = 1500;
  const fallback = pickBestFreeMountTarget({
    bot,
    mounts: [cyanMount, crimsonMount],
    routeDistance,
    dangerTiles: new Set(),
    personality: 'hunter',
    healthRatio: 1,
    gameMode: 'ffa',
    inDanger: false,
    isStormRisk: false,
    hasDownedAlly: false,
    isCtfUrgent: false,
  });
  assert.equal(fallback?.mount.variant, 'cyan');

  // Danger tiles exclude an exposed mount
  const noneSafe = pickBestFreeMountTarget({
    bot,
    mounts: [cyanMount],
    routeDistance,
    dangerTiles: new Set(['4,2']),
    personality: 'hunter',
    healthRatio: 1,
    gameMode: 'ffa',
    inDanger: false,
    isStormRisk: false,
    hasDownedAlly: false,
    isCtfUrgent: false,
  });
  assert.equal(noneSafe, null);

  // Mounted bot only switches if candidate beats its current mount by >= 16 score points
  bot.pet = createPetState('cyan', bot.x, bot.y, 'right');
  const sidegrade = createPetState('emerald', TILE_SIZE * 3 + 8, TILE_SIZE * 2 + 8, 'down');
  const lv3Upgrade = createPetState('amber', TILE_SIZE * 3 + 8, TILE_SIZE * 3 + 8, 'down');
  awardPetXp(lv3Upgrade, PET_LEVEL_XP_THRESHOLDS[2]);

  const currentHunterCyan = scoreMountForBot({
    variant: 'cyan',
    level: 1,
    status: 'healthy',
    personality: 'hunter',
    healthRatio: 1,
    gameMode: 'ffa',
  });
  const sidegradeScore = scoreMountForBot({
    variant: 'emerald',
    level: 1,
    status: 'healthy',
    personality: 'hunter',
    healthRatio: 1,
    gameMode: 'ffa',
  });
  assert.ok(sidegradeScore - currentHunterCyan < 16);

  const switchChoice = pickBestFreeMountTarget({
    bot,
    mounts: [sidegrade, lv3Upgrade],
    routeDistance,
    dangerTiles: new Set(),
    personality: 'hunter',
    healthRatio: 1,
    gameMode: 'ffa',
    inDanger: false,
    isStormRisk: false,
    hasDownedAlly: false,
    isCtfUrgent: false,
  });
  assert.equal(switchChoice?.mount.level, 3);
  assert.equal(switchChoice?.mount.variant, 'amber');
});

test('decideBotMountStance lets bots walk accompanied in calm phases and remount in urgency', () => {
  const bot = makeTestBot({
    pet: createPetState('cyan', TILE_SIZE * 2 + 8, TILE_SIZE * 2 + 8, 'right'),
    botMountStanceCooldownMs: 0,
  });

  // Calm stealth/search phase -> dismounts to walk accompanied
  const calmDecision = decideBotMountStance({
    bot,
    inDanger: false,
    botInStormRisk: false,
    distToTarget: 2,
    targetKind: 'search',
    isInStealthBush: false,
    hasDownedAlly: false,
    isCtfUrgent: false,
    personality: 'guardian',
    dtMs: 50,
    roll01: 0.1,
  });
  assert.equal(calmDecision.action, 'dismount');
  assert.ok(calmDecision.nextWalkTimerMs > 0);

  // While walking dismounted, keep walking during calm phase before timer expires
  bot.pet!.mounted = false;
  bot.botMountWalkTimerMs = 4000;
  bot.botMountStanceCooldownMs = 5000;
  const keepWalking = decideBotMountStance({
    bot,
    inDanger: false,
    botInStormRisk: false,
    distToTarget: 2,
    targetKind: 'item',
    isInStealthBush: false,
    hasDownedAlly: false,
    isCtfUrgent: false,
    personality: 'guardian',
    dtMs: 100,
    roll01: 0.9,
  });
  assert.equal(keepWalking.action, 'keep');

  // Danger immediately makes the bot remount
  const remountOnDanger = decideBotMountStance({
    bot,
    inDanger: true,
    botInStormRisk: false,
    distToTarget: 2,
    targetKind: 'item',
    isInStealthBush: false,
    hasDownedAlly: false,
    isCtfUrgent: false,
    personality: 'guardian',
    dtMs: 50,
    roll01: 0.9,
  });
  assert.equal(remountOnDanger.action, 'mount');
});

test('decideBotPetAbility triggers LEAP out of danger and PULSE on urgent bombs or close enemies', () => {
  const tiles = makeOpenGrid(9, 9);
  const bot = makeTestBot({
    pet: createPetState('amber', TILE_SIZE * 2 + 8, TILE_SIZE * 2 + 8, 'right'),
  });

  const dangerTiles = new Set<string>(['2,2']);
  const leapChoice = decideBotPetAbility({
    bot,
    inDanger: true,
    dangerTiles,
    floorTiles: tiles,
    floorBombs: [],
    blockedKeys: new Set(),
    enemies: [],
    hostiles: [],
    items: [],
    botGx: 2,
    botGy: 2,
    gameMode: 'roguelike',
  });
  assert.equal(leapChoice.trigger, true);
  assert.ok(leapChoice.desiredDir);

  bot.pet = createPetState('cyan', bot.x, bot.y, 'down');
  const urgentBomb: BombEntity = {
    id: 'b-1',
    owner: 'enemy',
    gx: 3,
    gy: 2,
    px: TILE_SIZE * 3 + 24,
    py: TILE_SIZE * 2 + 24,
    range: 2,
    timerMs: 900,
    fuseTotalMs: 2400,
    state: 'IDLE',
    vx: 0,
    vy: 0,
    passThroughOwners: [],
  };
  const pulseChoice = decideBotPetAbility({
    bot,
    inDanger: true,
    dangerTiles,
    floorTiles: tiles,
    floorBombs: [urgentBomb],
    blockedKeys: new Set(),
    enemies: [],
    hostiles: [],
    items: [],
    botGx: 2,
    botGy: 2,
    gameMode: 'roguelike',
  });
  assert.equal(pulseChoice.trigger, true);
});
