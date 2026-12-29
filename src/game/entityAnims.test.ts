import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BOSS_DEFEAT_DURATION_MS,
  computeBeastAnimFrame,
  computeDefeatPose,
  computeMountTransitionPose,
  computePlayerDeathSequence,
  createMountTransitionState,
  ENEMY_DEFEAT_DURATION_MS,
  PLAYER_DEFEAT_DURATION_MS,
  stepMountTransitionState,
} from './entityAnims';
import type { EnemyTypeId, PetVariantId } from './types';

test('computeDefeatPose produces readable multi-stage animations for players, bosses, pets, and every enemy type', () => {
  // Player hops then lands flat on back before fading with rising ghost puff
  const pEarly = computeDefeatPose('player', 0.14);
  const pMid = computeDefeatPose('player', 0.55);
  const pEnd = computeDefeatPose('player', 0.95);
  assert.ok(pEarly.offsetY < 0, 'Player defeat should start with recoil hop');
  assert.ok(pMid.rotRad < -1.0, 'Player defeat should tumble flat on back');
  assert.equal(pEnd.showGhostRise, true, 'Player defeat tail should show rising spirit puff');
  assert.ok(pEnd.alpha < 0.25, 'Player defeat should fade cleanly at the end');

  // Every enemy type produces distinct finite poses with clean fadeout
  const enemies: EnemyTypeId[] = ['ARANA', 'ESCARABAJO', 'VOLADOR', 'DEATH_ECHO'];
  for (const enemyType of enemies) {
    const start = computeDefeatPose('enemy', 0.05, { enemyType });
    const mid = computeDefeatPose('enemy', 0.55, { enemyType });
    const end = computeDefeatPose('enemy', 1.0, { enemyType });
    assert.ok(Number.isFinite(start.offsetY) && Number.isFinite(mid.rotRad));
    assert.equal(end.alpha, 0, `${enemyType} defeat should reach alpha 0`);
  }
  assert.equal(
    computeDefeatPose('enemy', 0.6, { enemyType: 'DEATH_ECHO' }).showGhostRise,
    true,
    'DEATH_ECHO dissolves upward as a spectral ghost'
  );
  assert.ok(
    computeDefeatPose('enemy', 0.8, { enemyType: 'ESCARABAJO' }).rotRad > 2.5,
    'ESCARABAJO flips upside down on its shell'
  );

  // Bosses collapse progressively with dust ring bursts
  const bStart = computeDefeatPose('boss', 0.1);
  const bMid = computeDefeatPose('boss', 0.65);
  const bEnd = computeDefeatPose('boss', 1.0);
  assert.ok(bMid.scaleY < bStart.scaleY, 'Boss collapses vertically');
  assert.equal(bMid.showDustRing, true, 'Boss collapse triggers dust ring');
  assert.equal(bEnd.alpha, 0, 'Boss fades out cleanly after collapse');

  // All 4 pet variants produce slumped injured poses
  const pets: PetVariantId[] = ['amber', 'crimson', 'cyan', 'emerald'];
  for (const petVariant of pets) {
    const petKo = computeDefeatPose('pet', 0.8, { petVariant });
    assert.equal(petKo.showDizzyStars, true);
    assert.ok(petKo.scaleY < 1);
  }

  assert.ok(PLAYER_DEFEAT_DURATION_MS >= 600);
  assert.ok(ENEMY_DEFEAT_DURATION_MS >= 400);
  assert.ok(BOSS_DEFEAT_DURATION_MS >= 800);
});

test('computeBeastAnimFrame keeps idle breathing alive and leans smoothly during gallop/dash/jump', () => {
  const idleA = computeBeastAnimFrame({ dir: 'right', walkCycle: 0, isMoving: false, timeMs: 100 });
  const idleB = computeBeastAnimFrame({ dir: 'right', walkCycle: 0, isMoving: false, timeMs: 600 });
  assert.notEqual(idleA.scaleY, idleB.scaleY, 'Idle mount should breathe subtly');

  const dashRight = computeBeastAnimFrame({
    dir: 'right',
    walkCycle: 1.5,
    isMoving: true,
    isDashing: true,
    timeMs: 300,
  });
  assert.ok(dashRight.rotRad > 0.05, 'Rightward dashing mount should lean forward');

  const jumpPose = computeBeastAnimFrame({
    dir: 'left',
    walkCycle: 0,
    isMoving: true,
    isJumping: true,
    timeMs: 300,
  });
  assert.ok(jumpPose.scaleY > 1.05, 'Jumping mount stretches upward');

  const injured = computeBeastAnimFrame({
    dir: 'down',
    walkCycle: 0,
    isMoving: false,
    isInjured: true,
    timeMs: 300,
  });
  assert.ok(injured.scaleY < 0.9, 'Injured mount rests in a lowered slump');
});

test('mount and dismount transitions arc smoothly and clear cleanly after duration', () => {
  const m = createMountTransitionState('mount', 'right');
  const startPose = computeMountTransitionPose(m);
  assert.ok(startPose.heroOffsetX < 0, 'Hero starts beside the mount before vaulting in');

  const mid = stepMountTransitionState(m, m.durationMs * 0.5);
  assert.ok(mid);
  const midPose = computeMountTransitionPose(mid);
  assert.ok(midPose.heroLiftPx > 20, 'Hero arcs high mid-vault');
  assert.equal(midPose.useVaultPose, true);

  const landed = stepMountTransitionState(mid, m.durationMs);
  assert.equal(landed, null, 'Transition clears once duration completes');

  const d = createMountTransitionState('dismount', 'left');
  const dMid = stepMountTransitionState(d, d.durationMs * 0.5)!;
  const dPose = computeMountTransitionPose(dMid);
  assert.ok(dPose.heroOffsetX > 0, 'Dismounting left hops hero clear to the right side');
  assert.ok(dPose.heroLiftPx > 18);
});

test('computePlayerDeathSequence cycles through shock, slump, koFlat, and ghost rise cleanly', () => {
  const s = computePlayerDeathSequence(0.1);
  assert.equal(s.bodyFrame, 'shock');
  assert.ok(s.bodyOffsetY < 0, 'Shock frame hops upward in recoil');
  assert.equal(s.ghostAlpha, 0);

  const sl = computePlayerDeathSequence(0.36);
  assert.equal(sl.bodyFrame, 'slump');
  assert.equal(sl.showDustRing, true);
  assert.equal(sl.ghostAlpha, 0);

  const flat = computePlayerDeathSequence(0.6);
  assert.equal(flat.bodyFrame, 'koFlat');
  assert.equal(flat.showDizzyStars, true);
  assert.ok(flat.bodyScaleX > 1, 'Flattened KO squashes wide');

  const ghost = computePlayerDeathSequence(0.82);
  assert.equal(ghost.bodyFrame, 'koFlat');
  assert.ok(ghost.ghostAlpha > 0.5, 'Ghost spirit emerges clearly');
  assert.ok(ghost.ghostOffsetY < -18, 'Ghost floats upward');
  assert.equal(ghost.showSmokePuff, true);

  const end = computePlayerDeathSequence(1.0);
  assert.equal(end.bodyAlpha, 0);
  assert.equal(end.ghostAlpha, 0);
});
