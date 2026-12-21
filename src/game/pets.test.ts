import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PET_LEVEL_XP_THRESHOLDS,
  PET_VARIANT_ORDER,
  PET_VARIANTS,
  applyPetEggPickup,
  awardPetXp,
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
