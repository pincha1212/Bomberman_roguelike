import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BOSS_DEFEAT_DURATION_MS,
  computeBeastAnimFrame,
  computeDefeatPose,
  computeMountTransitionPose,
  computePlayerDeathSequence,
  computeWallBumpPose,
  createMountTransitionState,
  createWallBumpState,
  ENEMY_DEFEAT_DURATION_MS,
  evaluateWallBumpOnMove,
  PLAYER_DEFEAT_DURATION_MS,
  stepMountTransitionState,
  stepWallBumpState,
  WALL_BUMP_BOT_COOLDOWN_MS,
} from './entityAnims';
import type { Direction, EnemyTypeId, PetVariantId } from './types';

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
  const idleB = computeBeastAnimFrame({ dir: 'right', walkCycle: 0, isMoving: false, timeMs: 650 });
  const idlePaw = computeBeastAnimFrame({ dir: 'down', walkCycle: 0, isMoving: false, timeMs: 3000 });
  assert.notEqual(idleA.scaleY, idleB.scaleY, 'Idle mount should breathe visibly');
  assert.notEqual(idleA.rotRad, idleB.rotRad, 'Idle mount should subtly shift weight instead of freezing rigidly');
  assert.ok(Math.abs(idleA.offsetY - idleB.offsetY) > 0.3, 'Idle mount breathing chest lift should span more than sub-pixel noise');
  assert.equal(idlePaw.frameIndex, 1, 'Idle mount occasionally shifts paw frame naturally');

  const dashRight = computeBeastAnimFrame({
    dir: 'right',
    walkCycle: 1.5,
    isMoving: true,
    isDashing: true,
    timeMs: 300,
  });
  assert.ok(dashRight.rotRad > 0.05, 'Rightward dashing mount should lean forward');

  const walkDown = computeBeastAnimFrame({
    dir: 'down',
    walkCycle: 0.8,
    isMoving: true,
    isDashing: false,
    timeMs: 300,
  });
  assert.ok(Math.abs(walkDown.rotRad) > 0.02, 'Frontal gallop should include visible hip/shoulder swagger');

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

  const alerted = computeBeastAnimFrame({
    dir: 'down',
    walkCycle: 0,
    isMoving: false,
    dangerAlert: true,
    timeMs: 420,
  });
  assert.ok(alerted.offsetY <= 0 && Math.abs(alerted.rotRad) > 0, 'Alerted mount trembles visibly');

  const happy = computeBeastAnimFrame({
    dir: 'right',
    walkCycle: 0,
    isMoving: false,
    isHappy: true,
    timeMs: 180,
  });
  assert.ok(happy.offsetY < -0.5, 'Happy mount hops playfully');

  const releasing = computeBeastAnimFrame({
    dir: 'left',
    walkCycle: 0,
    isMoving: false,
    isReleasing: true,
    timeMs: 240,
  });
  assert.ok(releasing.scaleX > 1.0 && releasing.scaleY < 1.0, 'Releasing mount crouches eagerly');

  const seededA = computeBeastAnimFrame({ dir: 'down', walkCycle: 0, isMoving: false, seedOffset: 0, timeMs: 500 });
  const seededB = computeBeastAnimFrame({ dir: 'down', walkCycle: 0, isMoving: false, seedOffset: 1700, timeMs: 500 });
  assert.notEqual(seededA.rotRad, seededB.rotRad, 'Different mount seedOffsets desync idle breathing naturally');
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

test('computeWallBumpPose cycles cleanly through impact, compression, and recovery in every direction', () => {
  const directions: Direction[] = ['up', 'down', 'left', 'right'];
  for (const dir of directions) {
    const bump = createWallBumpState(dir, false);
    const pImpact = computeWallBumpPose({ ...bump, timerMs: bump.durationMs * 0.85 });
    const pCompress = computeWallBumpPose({ ...bump, timerMs: bump.durationMs * 0.6 });
    const pRecover = computeWallBumpPose({ ...bump, timerMs: bump.durationMs * 0.2 });
    const pEnd = computeWallBumpPose({ ...bump, timerMs: 0 });

    assert.equal(pImpact.phase, 'impact');
    assert.equal(pCompress.phase, 'compress');
    assert.equal(pRecover.phase, 'recover');

    if (dir === 'right') {
      assert.ok(pImpact.offsetX > 0 && pImpact.rotRad > 0);
      assert.ok(pCompress.scaleX < 1 && pCompress.scaleY > 1);
      assert.ok(pImpact.riderExtraRotRad > 0);
    } else if (dir === 'left') {
      assert.ok(pImpact.offsetX < 0 && pImpact.rotRad < 0);
      assert.ok(pCompress.scaleX < 1 && pCompress.scaleY > 1);
    } else if (dir === 'up') {
      assert.ok(pImpact.offsetY < 0);
      assert.ok(pCompress.scaleY < 1 && pCompress.scaleX > 1);
    } else {
      assert.ok(pImpact.offsetY > 0);
      assert.ok(pCompress.scaleY < 1 && pCompress.scaleX > 1);
    }

    assert.ok(Math.abs(pRecover.offsetX) < Math.abs(pImpact.offsetX) || dir === 'up' || dir === 'down');
    assert.equal(pEnd.offsetX, 0);
    assert.equal(pEnd.offsetY, 0);
    assert.equal(pEnd.scaleX, 1);
    assert.equal(pEnd.scaleY, 1);
    assert.equal(pEnd.rotRad, 0);
    assert.equal(stepWallBumpState(bump, bump.durationMs), null);
  }

  // Dash impact produces noticeably stronger compression/lean than walking
  const walkBump = createWallBumpState('right', false);
  const dashBump = createWallBumpState('right', true);
  const walkComp = computeWallBumpPose({ ...walkBump, timerMs: walkBump.durationMs * 0.6 });
  const dashComp = computeWallBumpPose({ ...dashBump, timerMs: dashBump.durationMs * 0.6 });
  assert.ok(dashComp.scaleX < walkComp.scaleX, 'Dash bump compresses more deeply');
});

test('evaluateWallBumpOnMove fires once per flat stop, ignores corner slides/kicks, and blocks held loops', () => {
  // Initial flat wall impact
  const first = evaluateWallBumpOnMove({
    wallBump: null,
    lockedDir: null,
    cooldownMs: 0,
    intendedDir: 'right',
    moved: false,
    slidCorner: false,
    didKickBomb: false,
    isDashing: false,
    isBot: false,
    canTrigger: true,
  });
  assert.equal(first.triggered, true);
  assert.equal(first.wallBump?.dir, 'right');
  assert.equal(first.lockedDir, 'right');

  // Holding movement into the same wall does not re-trigger
  const held = evaluateWallBumpOnMove({
    wallBump: null,
    lockedDir: first.lockedDir,
    cooldownMs: first.cooldownMs,
    intendedDir: 'right',
    moved: false,
    slidCorner: false,
    didKickBomb: false,
    isDashing: false,
    isBot: false,
    canTrigger: true,
  });
  assert.equal(held.triggered, false);
  assert.equal(held.wallBump, null);

  // Corner-assisted slide or bomb kick never triggers a wall bump
  const slid = evaluateWallBumpOnMove({
    wallBump: null,
    lockedDir: null,
    cooldownMs: 0,
    intendedDir: 'right',
    moved: true,
    slidCorner: true,
    didKickBomb: false,
    isDashing: false,
    isBot: false,
    canTrigger: true,
  });
  assert.equal(slid.triggered, false);

  const kicked = evaluateWallBumpOnMove({
    wallBump: null,
    lockedDir: null,
    cooldownMs: 0,
    intendedDir: 'right',
    moved: false,
    slidCorner: false,
    didKickBomb: true,
    isDashing: false,
    isBot: false,
    canTrigger: true,
  });
  assert.equal(kicked.triggered, false);

  // Releasing movement unlocks the direction so pressing again triggers cleanly
  const released = evaluateWallBumpOnMove({
    wallBump: null,
    lockedDir: held.lockedDir,
    cooldownMs: 0,
    intendedDir: null,
    moved: false,
    slidCorner: false,
    didKickBomb: false,
    isDashing: false,
    isBot: false,
    canTrigger: true,
  });
  assert.equal(released.lockedDir, null);

  const repressed = evaluateWallBumpOnMove({
    wallBump: null,
    lockedDir: released.lockedDir,
    cooldownMs: 0,
    intendedDir: 'right',
    moved: false,
    slidCorner: false,
    didKickBomb: false,
    isDashing: false,
    isBot: false,
    canTrigger: true,
  });
  assert.equal(repressed.triggered, true);

  // Bot cooldown blocks rapid flickering across adjacent walls
  const botFirst = evaluateWallBumpOnMove({
    wallBump: null,
    lockedDir: null,
    cooldownMs: 0,
    intendedDir: 'up',
    moved: false,
    slidCorner: false,
    didKickBomb: false,
    isDashing: false,
    isBot: true,
    canTrigger: true,
  });
  assert.equal(botFirst.triggered, true);
  assert.equal(botFirst.cooldownMs, WALL_BUMP_BOT_COOLDOWN_MS);

  const botFlicker = evaluateWallBumpOnMove({
    wallBump: botFirst.wallBump,
    lockedDir: botFirst.lockedDir,
    cooldownMs: 60,
    intendedDir: 'left',
    moved: false,
    slidCorner: false,
    didKickBomb: false,
    isDashing: false,
    isBot: true,
    canTrigger: true,
  });
  assert.equal(botFlicker.triggered, false);
});

