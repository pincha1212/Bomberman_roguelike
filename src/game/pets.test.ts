import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PET_LEVEL_XP_THRESHOLDS,
  PET_VARIANT_ORDER,
  PET_VARIANTS,
  applyPetEggPickup,
  awardPetXp,
  createFreeMountFromPet,
  createPetState,
  getPetEffectiveBonuses,
  getPetRecoveryDurationMs,
  handlePetDamageAbsorption,
  healPet,
  petVariantToPowerupId,
  pickPetEggVariantForLevel,
  powerupIdToPetVariant,
  stepPetRecovery,
  togglePetMountedStance,
} from './pets';
import {
  PET_BODY_SIZE,
  findPetNextPathTile,
  findPetRearTile,
  getTileBehind,
  stepFreeMountMovement,
  stepPetFollowMovement,
} from './petMovement';
import { canOccupyRect } from './rules';
import { TILE_SIZE, TileType } from './types';
import { getPlayerVisionProfile } from './vision';

test('all four pet variants define distinct roles, exclusive abilities, and balanced trade-offs', () => {
  const abilities = new Set(PET_VARIANT_ORDER.map((id) => PET_VARIANTS[id].abilityId));
  assert.equal(PET_VARIANT_ORDER.length, 4);
  assert.equal(abilities.size, 4);
  assert.deepEqual([...abilities].sort(), ['LEAP', 'PULSE', 'RAM', 'SNATCH']);

  for (const variantId of PET_VARIANT_ORDER) {
    const def = PET_VARIANTS[variantId];
    assert.equal(powerupIdToPetVariant(def.powerupId), variantId);
    assert.equal(petVariantToPowerupId(variantId), def.powerupId);
  }
  assert.equal(powerupIdToPetVariant('MOUNT_BEAST'), 'amber');

  const cyanPet = createPetState('cyan', 48, 48, 'right');
  const cyanBonuses = getPetEffectiveBonuses(cyanPet);
  const baseVis = getPlayerVisionProfile(0, 0);
  const cyanVis = getPlayerVisionProfile(0, cyanBonuses.visionTilesBonus);
  assert.ok(cyanBonuses.visionTilesBonus >= 1.2);
  assert.ok(cyanVis.rangeTiles > baseVis.rangeTiles);

  const emeraldPet = createPetState('emerald', 48, 48, 'down');
  const emeraldBonuses = getPetEffectiveBonuses(emeraldPet);
  assert.ok(emeraldBonuses.magnetRadiusTiles > 1);
  assert.equal(emeraldBonuses.maxBombsBonus, 1);
  assert.equal(emeraldBonuses.grantsKick, false);

  const crimsonPet = createPetState('crimson', 48, 48, 'left');
  const crimsonBonuses = getPetEffectiveBonuses(crimsonPet);
  assert.equal(crimsonBonuses.maxBombsBonus, 1);
  assert.equal(crimsonBonuses.bombRangeBonus, 1);
  assert.equal(crimsonBonuses.grantsKick, true);
});

test('pet XP progression unlocks Lv.2 and Lv.3 Alfa upgrades cleanly', () => {
  const pet = createPetState('amber', 96, 96, 'down');
  assert.equal(pet.level, 1);
  assert.equal(getPetRecoveryDurationMs(1), 12000);

  const lv1Bonuses = getPetEffectiveBonuses(pet);
  assert.equal(lv1Bonuses.leapMaxTiles, 2);
  assert.equal(lv1Bonuses.alfaGuardOnBreak, false);

  // Reach Lv.2 at 100 XP
  const step1 = awardPetXp(pet, PET_LEVEL_XP_THRESHOLDS[1]);
  assert.equal(step1.leveledUp, true);
  assert.equal(step1.newLevel, 2);
  assert.equal(pet.recoveryDurationMs, 9500);
  const lv2Bonuses = getPetEffectiveBonuses(pet);
  assert.equal(lv2Bonuses.leapMaxTiles, 3);
  assert.ok(lv2Bonuses.dashRegenPerSec > lv1Bonuses.dashRegenPerSec);

  // Reach Lv.3 Alfa at 220 XP
  const step2 = awardPetXp(pet, PET_LEVEL_XP_THRESHOLDS[2] - pet.xp);
  assert.equal(step2.leveledUp, true);
  assert.equal(step2.newLevel, 3);
  assert.equal(pet.recoveryDurationMs, 8000);
  const lv3Bonuses = getPetEffectiveBonuses(pet);
  assert.equal(lv3Bonuses.alfaGuardOnBreak, true);
  assert.ok(lv3Bonuses.speedBonus > lv1Bonuses.speedBonus);
});

test('pet risk and reward handles first-hit injury absorption, recovery, and second-hit loss', () => {
  const pet = createPetState('crimson', 96, 96, 'up');
  awardPetXp(pet, PET_LEVEL_XP_THRESHOLDS[2]); // Lv.3 Alfa

  // Healthy -> Injured absorbs damage, dismounts, and triggers Alfa shockwave
  const firstHit = handlePetDamageAbsorption(pet);
  assert.equal(firstHit.outcome, 'absorbed_injured');
  assert.equal(firstHit.alfaShockwave, true);
  assert.equal(pet.status, 'injured');
  assert.equal(pet.mounted, false);

  // Cannot mount while injured; bonuses are suspended
  const toggleBlocked = togglePetMountedStance(pet);
  assert.equal(toggleBlocked.toggled, false);
  const injuredBonuses = getPetEffectiveBonuses(pet);
  assert.equal(injuredBonuses.active, false);
  assert.equal(injuredBonuses.maxBombsBonus, 0);

  // Second hit while injured destroys the pet
  const secondHit = handlePetDamageAbsorption(pet);
  assert.equal(secondHit.outcome, 'lost');

  // Step recovery heals an injured pet back to healthy & mounted after duration
  const recoveringPet = createPetState('cyan', 48, 48, 'down');
  handlePetDamageAbsorption(recoveringPet);
  assert.equal(recoveringPet.status, 'injured');
  const mid = stepPetRecovery(recoveringPet, 6000);
  assert.equal(mid.recovered, false);
  const end = stepPetRecovery(recoveringPet, 7000);
  assert.equal(end.recovered, true);
  assert.equal(recoveringPet.status, 'healthy');
  assert.equal(recoveringPet.mounted, true);

  // Manual heal (HEALTH_UP) and stance toggle [E]
  handlePetDamageAbsorption(recoveringPet);
  assert.equal(healPet(recoveringPet), true);
  assert.equal(recoveringPet.status, 'healthy');
  const toggleOut = togglePetMountedStance(recoveringPet);
  assert.equal(toggleOut.toggled, true);
  assert.equal(toggleOut.mounted, false);
  const toggleBack = togglePetMountedStance(recoveringPet);
  assert.equal(toggleBack.mounted, true);
});

test('applyPetEggPickup hatches, heals/upgrades matching species, and swaps variants at 50% XP', () => {
  const hatched = applyPetEggPickup(null, 'emerald', 48, 48, 'down');
  assert.equal(hatched.event, 'hatched');
  assert.equal(hatched.pet.variant, 'emerald');
  assert.equal(hatched.pet.level, 1);

  handlePetDamageAbsorption(hatched.pet);
  assert.equal(hatched.pet.status, 'injured');

  const sameEgg = applyPetEggPickup(hatched.pet, 'emerald', 96, 96, 'right');
  assert.equal(sameEgg.pet.status, 'healthy');
  assert.equal(sameEgg.pet.xp, 85);

  const levelUpEgg = applyPetEggPickup(sameEgg.pet, 'emerald', 96, 96, 'right');
  assert.equal(levelUpEgg.event, 'evolved');
  assert.equal(levelUpEgg.pet.level, 2);
  assert.equal(levelUpEgg.pet.xp, 170);

  const swapped = applyPetEggPickup(levelUpEgg.pet, 'cyan', 96, 96, 'up');
  assert.equal(swapped.event, 'switched');
  assert.equal(swapped.pet.variant, 'cyan');
  assert.equal(swapped.pet.xp, 85);
});

test('pickPetEggVariantForLevel deterministically cycles across all 4 variants', () => {
  const seen = new Set<string>();
  for (let lv = 1; lv <= 16; lv++) {
    const a = pickPetEggVariantForLevel('seed-check', lv);
    const b = pickPetEggVariantForLevel('seed-check', lv);
    assert.equal(a, b);
    seen.add(a);
  }
  assert.equal(seen.size, 4);
});

function createGrid(rows: string[]): TileType[][] {
  return rows.map((row) =>
    row.split('').map((ch) => (ch === '#' ? TileType.WALL : ch === 'B' ? TileType.BLOCK : TileType.EMPTY))
  );
}

function tileTopLeft(gx: number, gy: number): { x: number; y: number } {
  const offset = (TILE_SIZE - PET_BODY_SIZE) / 2;
  return { x: gx * TILE_SIZE + offset, y: gy * TILE_SIZE + offset };
}

test('getTileBehind and findPetRearTile target the tile behind owner and fall back when blocked', () => {
  assert.deepEqual(getTileBehind(3, 3, 'right'), { x: 2, y: 3 });
  assert.deepEqual(getTileBehind(3, 3, 'left'), { x: 4, y: 3 });
  assert.deepEqual(getTileBehind(3, 3, 'down'), { x: 3, y: 2 });
  assert.deepEqual(getTileBehind(3, 3, 'up'), { x: 3, y: 4 });

  const openTiles = createGrid([
    '#####',
    '#...#',
    '#...#',
    '#...#',
    '#####',
  ]);
  assert.deepEqual(
    findPetRearTile({ tiles: openTiles, ownerGx: 2, ownerGy: 2, ownerDir: 'right' }),
    { x: 1, y: 2 }
  );

  // Rear tile blocked by solid wall (#) -> prefer last walkable adjacent tile
  const cornerTiles = createGrid([
    '#####',
    '#...#',
    '#...#',
    '#####',
  ]);
  assert.deepEqual(
    findPetRearTile({
      tiles: cornerTiles,
      ownerGx: 1,
      ownerGy: 1,
      ownerDir: 'right',
      lastWalkableTile: { x: 1, y: 2 },
    }),
    { x: 1, y: 2 }
  );

  // Rear tile blocked by destructible block (B) without lastWalkable -> falls back to side tile
  const blockBehind = createGrid([
    '#####',
    '#B..#',
    '#...#',
    '#####',
  ]);
  const chosen = findPetRearTile({ tiles: blockBehind, ownerGx: 2, ownerGy: 1, ownerDir: 'right' });
  assert.equal(blockBehind[chosen.y][chosen.x], TileType.EMPTY);
  assert.deepEqual(chosen, { x: 2, y: 2 });

  // Completely boxed-in owner -> stays on owner's tile instead of targeting a wall
  const boxed = createGrid([
    '###',
    '#.#',
    '###',
  ]);
  assert.deepEqual(
    findPetRearTile({ tiles: boxed, ownerGx: 1, ownerGy: 1, ownerDir: 'down' }),
    { x: 1, y: 1 }
  );
});

test('stepPetFollowMovement moves strictly vertically or horizontally around solid walls without clipping', () => {
  // U-shaped obstacle separating pet (1,3) from owner (3,3) facing right (rear tile = 2,3 -> wall!)
  // Actually let's place a vertical wall at x=2, y=2..3 so the pet must detour around row y=1!
  const maze = createGrid([
    '#######',
    '#.....#',
    '#.#.#.#',
    '#.#...#',
    '#######',
  ]);
  // Wall at (2,2) and (2,3) forces pet at (1,3) to go UP (1,2 -> 1,1) -> RIGHT (2,1 -> 3,1 -> 4,1) -> DOWN (4,2 -> 4,3)
  const petStart = tileTopLeft(1, 3);
  const ownerPos = tileTopLeft(5, 3);
  const pet = createPetState('amber', petStart.x, petStart.y, 'right');
  pet.mounted = false;

  const expectedNext = findPetNextPathTile(maze, 1, 3, 4, 3, 'x');
  assert.deepEqual(expectedNext, { x: 1, y: 2 });

  let arrived = false;
  for (let frame = 0; frame < 400; frame++) {
    const prevX = pet.x;
    const prevY = pet.y;
    const res = stepPetFollowMovement({
      pet,
      tiles: maze,
      ownerX: ownerPos.x,
      ownerY: ownerPos.y,
      ownerWidth: PET_BODY_SIZE,
      ownerHeight: PET_BODY_SIZE,
      ownerDir: 'right',
      ownerSpeedPxPerSec: 180,
      dtSec: 1 / 60,
    });

    const dx = Math.abs(pet.x - prevX);
    const dy = Math.abs(pet.y - prevY);
    // Strict cardinal movement invariant: never move both X and Y on the same tick
    assert.ok(dx === 0 || dy === 0, `diagonal move detected on frame ${frame}: dx=${dx}, dy=${dy}`);
    // Strict solid wall/block collision invariant
    assert.equal(
      canOccupyRect(maze, pet.x, pet.y, PET_BODY_SIZE, PET_BODY_SIZE, { canFly: false, bombs: [], insetPx: 2 }),
      true,
      `pet overlapped solid wall/block on frame ${frame} at (${pet.x}, ${pet.y})`
    );
    assert.deepEqual(res.targetTile, { x: 4, y: 3 });

    if (res.arrived) {
      arrived = true;
      break;
    }
  }

  assert.equal(arrived, true, 'pet should navigate around the wall and arrive behind the owner');
  const rearPx = tileTopLeft(4, 3);
  assert.equal(pet.x, rearPx.x);
  assert.equal(pet.y, rearPx.y);
  assert.equal(pet.dir, 'right');
  assert.equal(pet.isMoving, false);
});

test('stepPetFollowMovement repositions behind owner when owner turns and rescues pet stuck inside a wall', () => {
  const arena = createGrid([
    '#####',
    '#...#',
    '#...#',
    '#...#',
    '#####',
  ]);
  const ownerPos = tileTopLeft(2, 2);
  const startAbove = tileTopLeft(2, 1); // behind owner when owner faces down
  const pet = createPetState('cyan', startAbove.x, startAbove.y, 'down');
  pet.mounted = false;

  // Owner turns to face LEFT -> rear tile becomes (3, 2)
  let arrived = false;
  for (let frame = 0; frame < 120; frame++) {
    const prevX = pet.x;
    const prevY = pet.y;
    const res = stepPetFollowMovement({
      pet,
      tiles: arena,
      ownerX: ownerPos.x,
      ownerY: ownerPos.y,
      ownerWidth: PET_BODY_SIZE,
      ownerHeight: PET_BODY_SIZE,
      ownerDir: 'left',
      dtSec: 1 / 60,
    });
    assert.ok(Math.abs(pet.x - prevX) === 0 || Math.abs(pet.y - prevY) === 0);
    if (res.arrived) {
      arrived = true;
      break;
    }
  }
  assert.equal(arrived, true);
  assert.equal(pet.x, tileTopLeft(3, 2).x);
  assert.equal(pet.y, tileTopLeft(3, 2).y);
  assert.equal(pet.dir, 'left');

  // If pet somehow spawns inside a solid wall, it snaps immediately to a safe tile
  pet.x = 0;
  pet.y = 0;
  const rescue = stepPetFollowMovement({
    pet,
    tiles: arena,
    ownerX: ownerPos.x,
    ownerY: ownerPos.y,
    ownerWidth: PET_BODY_SIZE,
    ownerHeight: PET_BODY_SIZE,
    ownerDir: 'left',
    dtSec: 1 / 60,
  });
  assert.equal(rescue.snappedFromWall, true);
  assert.equal(
    canOccupyRect(arena, pet.x, pet.y, PET_BODY_SIZE, PET_BODY_SIZE, { canFly: false, bombs: [], insetPx: 2 }),
    true
  );
});

test('bot and player injured mounts follow consistently, clear invulnerability, and recover to mounted', () => {
  const arena = createGrid([
    '#######',
    '#.....#',
    '#.....#',
    '#.....#',
    '#######',
  ]);
  const playerPet = createPetState('amber', tileTopLeft(1, 1).x, tileTopLeft(1, 1).y, 'right');
  const botPet = createPetState('crimson', tileTopLeft(1, 3).x, tileTopLeft(1, 3).y, 'right');

  handlePetDamageAbsorption(playerPet);
  handlePetDamageAbsorption(botPet);
  assert.equal(playerPet.status, 'injured');
  assert.equal(botPet.status, 'injured');
  assert.ok(botPet.invincibleTimerMs > 0);

  const playerOwner = tileTopLeft(4, 1);
  const botOwner = tileTopLeft(4, 3);

  // Advance simulation identically for both player and bot pets over 13 seconds
  const dtMs = 100;
  let botRecovered = false;
  let playerRecovered = false;
  for (let i = 0; i < 130; i++) {
    const pRec = stepPetRecovery(playerPet, dtMs);
    const bRec = stepPetRecovery(botPet, dtMs);
    if (pRec.recovered) playerRecovered = true;
    if (bRec.recovered) botRecovered = true;

    if (!playerPet.mounted) {
      stepPetFollowMovement({
        pet: playerPet,
        tiles: arena,
        ownerX: playerOwner.x,
        ownerY: playerOwner.y,
        ownerWidth: PET_BODY_SIZE,
        ownerHeight: PET_BODY_SIZE,
        ownerDir: 'right',
        dtSec: dtMs / 1000,
      });
    }
    if (!botPet.mounted) {
      stepPetFollowMovement({
        pet: botPet,
        tiles: arena,
        ownerX: botOwner.x,
        ownerY: botOwner.y,
        ownerWidth: PET_BODY_SIZE,
        ownerHeight: PET_BODY_SIZE,
        ownerDir: 'right',
        dtSec: dtMs / 1000,
      });
    }
  }

  assert.equal(playerRecovered, true);
  assert.equal(botRecovered, true);
  assert.equal(botPet.invincibleTimerMs, 0);
  assert.equal(botPet.status, 'healthy');
  assert.equal(botPet.mounted, true);
  assert.equal(botPet.x, tileTopLeft(3, 3).x);
  assert.equal(botPet.y, tileTopLeft(3, 3).y);
});

test('dismounted companion dodges dangerTiles around owner instead of sitting in a bomb blast', () => {
  const arena = createGrid([
    '#####',
    '#...#',
    '#...#',
    '#...#',
    '#####',
  ]);
  const ownerPos = tileTopLeft(2, 2); // facing right -> normal rear tile is (1,2)
  const petPos = tileTopLeft(1, 2);
  const pet = createPetState('emerald', petPos.x, petPos.y, 'right');
  pet.mounted = false;

  const dangerTiles = new Set<string>(['1,2']);
  let safeTargetSeen = false;
  for (let frame = 0; frame < 90; frame++) {
    const res = stepPetFollowMovement({
      pet,
      tiles: arena,
      ownerX: ownerPos.x,
      ownerY: ownerPos.y,
      ownerWidth: PET_BODY_SIZE,
      ownerHeight: PET_BODY_SIZE,
      ownerDir: 'right',
      dtSec: 1 / 60,
      dangerTiles,
    });
    if (!dangerTiles.has(`${res.targetTile.x},${res.targetTile.y}`)) {
      safeTargetSeen = true;
    }
    if (res.arrived) break;
  }

  assert.equal(safeTargetSeen, true);
  const petGx = Math.floor((pet.x + PET_BODY_SIZE / 2) / TILE_SIZE);
  const petGy = Math.floor((pet.y + PET_BODY_SIZE / 2) / TILE_SIZE);
  assert.equal(dangerTiles.has(`${petGx},${petGy}`), false);
});

test('released mounts preserve progression, decrement reclaim cooldown, roam cardinally, and dodge bombs', () => {
  const pet = createPetState('crimson', tileTopLeft(2, 2).x, tileTopLeft(2, 2).y, 'left');
  awardPetXp(pet, PET_LEVEL_XP_THRESHOLDS[1]);
  const released = createFreeMountFromPet(pet, tileTopLeft(2, 2).x, tileTopLeft(2, 2).y, 'p1');

  assert.equal(released.level, 2);
  assert.equal(released.mounted, false);
  assert.equal(released.isFreeRoaming, true);
  assert.equal(released.wasClaimedBefore, true);
  assert.equal(released.formerOwnerId, 'p1');
  assert.ok((released.reclaimCooldownMs ?? 0) > 0);
  assert.equal(released.emote, 'free');

  stepPetRecovery(released, 2000);
  assert.equal(released.reclaimCooldownMs, 0);
  assert.equal(released.formerOwnerId, null);
  assert.equal(released.emote, null);

  const arena = createGrid([
    '#######',
    '#.....#',
    '#..B..#',
    '#.....#',
    '#.....#',
    '#######',
  ]);

  // Place mount at (2, 3) and mark (2, 3) as dangerous -> mount flees strictly cardinally to safe tile
  released.x = tileTopLeft(2, 3).x;
  released.y = tileTopLeft(2, 3).y;
  const dangerTiles = new Set<string>(['2,3']);
  let dodged = false;
  for (let frame = 0; frame < 90; frame++) {
    const prevX = released.x;
    const prevY = released.y;
    const res = stepFreeMountMovement({
      mount: released,
      tiles: arena,
      dtSec: 1 / 60,
      dangerTiles,
    });
    const dx = Math.abs(released.x - prevX);
    const dy = Math.abs(released.y - prevY);
    assert.ok(dx === 0 || dy === 0, 'Free-roam mount should never move diagonally');
    assert.equal(
      canOccupyRect(arena, released.x, released.y, PET_BODY_SIZE, PET_BODY_SIZE, { canFly: false, bombs: [], insetPx: 2 }),
      true
    );
    if (res.dodgingDanger) dodged = true;
    const gx = Math.floor((released.x + PET_BODY_SIZE / 2) / TILE_SIZE);
    const gy = Math.floor((released.y + PET_BODY_SIZE / 2) / TILE_SIZE);
    if (!dangerTiles.has(`${gx},${gy}`)) {
      break;
    }
  }
  assert.equal(dodged, true);
  const finalGx = Math.floor((released.x + PET_BODY_SIZE / 2) / TILE_SIZE);
  const finalGy = Math.floor((released.y + PET_BODY_SIZE / 2) / TILE_SIZE);
  assert.equal(dangerTiles.has(`${finalGx},${finalGy}`), false);
});

