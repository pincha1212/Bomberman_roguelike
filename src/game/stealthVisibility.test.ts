import test from 'node:test';
import assert from 'node:assert/strict';
import {
  STEALTH_BEAST_CREST_ALPHA,
  STEALTH_ENTITY_ALPHA_IDLE,
  STEALTH_ENTITY_ALPHA_RUSTLING,
  STEALTH_HAZARD_SILHOUETTE_ALPHA,
  STEALTH_SELF_ALPHA_IDLE,
  STEALTH_SELF_ALPHA_RUSTLING,
  getNearestStealthObserverDistanceTiles,
  resolveStealthVisibility,
} from './stealthVisibility';

test('self and vision-sharing allies always render as a faint silhouette inside vegetation', () => {
  const outside = resolveStealthVisibility({
    subject: 'self_or_ally',
    observerInStealth: false,
    nearestStealthObserverDistTiles: Infinity,
    targetRustling: false,
  });
  assert.equal(outside.mode, 'silhouette');
  assert.equal(outside.silhouetteAlpha, STEALTH_SELF_ALPHA_IDLE);
  assert.equal(outside.showBeastCrest, false);

  const moving = resolveStealthVisibility({
    subject: 'self_or_ally',
    observerInStealth: true,
    nearestStealthObserverDistTiles: 0,
    targetRustling: true,
  });
  assert.equal(moving.mode, 'silhouette');
  assert.equal(moving.silhouetteAlpha, STEALTH_SELF_ALPHA_RUSTLING);

  const allyVisibleEvenOutside = resolveStealthVisibility({
    subject: 'ally_stealth',
    observerInStealth: false,
    nearestStealthObserverDistTiles: Infinity,
    targetRustling: false,
    strictStealth: true,
  });
  assert.equal(allyVisibleEvenOutside.mode, 'silhouette');
  assert.ok(allyVisibleEvenOutside.silhouetteAlpha >= 0.4);
});

test('rivals and regular monsters are completely hidden from outside observers even if close', () => {
  for (const subject of ['rival_player', 'monster'] as const) {
    const res = resolveStealthVisibility({
      subject,
      observerInStealth: false,
      nearestStealthObserverDistTiles: 1.0,
      targetRustling: true,
    });
    assert.equal(res.mode, 'hidden');
    assert.equal(res.silhouetteAlpha, 0);
    assert.equal(res.showBeastCrest, false);
  }
});

test('rivals and regular monsters reveal faintly only when observer is inside vegetation and within 3 tiles', () => {
  for (const subject of ['rival_player', 'monster'] as const) {
    const closeIdle = resolveStealthVisibility({
      subject,
      observerInStealth: true,
      nearestStealthObserverDistTiles: 3.0,
      targetRustling: false,
    });
    assert.equal(closeIdle.mode, 'silhouette');
    assert.equal(closeIdle.silhouetteAlpha, STEALTH_ENTITY_ALPHA_IDLE);

    const closeMoving = resolveStealthVisibility({
      subject,
      observerInStealth: true,
      nearestStealthObserverDistTiles: 2.2,
      targetRustling: true,
    });
    assert.equal(closeMoving.mode, 'silhouette');
    assert.equal(closeMoving.silhouetteAlpha, STEALTH_ENTITY_ALPHA_RUSTLING);

    const tooFar = resolveStealthVisibility({
      subject,
      observerInStealth: true,
      nearestStealthObserverDistTiles: 3.01,
      targetRustling: true,
    });
    assert.equal(tooFar.mode, 'hidden');
    assert.equal(tooFar.silhouetteAlpha, 0);
  }
});

test('bosses, mini-bosses, and loose mounts always peek their top crest above vegetation', () => {
  for (const subject of ['boss_or_miniboss', 'mount_loose'] as const) {
    const outside = resolveStealthVisibility({
      subject,
      observerInStealth: false,
      nearestStealthObserverDistTiles: 1.5,
      targetRustling: false,
    });
    assert.equal(outside.mode, 'hidden');
    assert.equal(outside.showBeastCrest, true);
    assert.equal(outside.crestAlpha, STEALTH_BEAST_CREST_ALPHA);

    const insideClose = resolveStealthVisibility({
      subject,
      observerInStealth: true,
      nearestStealthObserverDistTiles: 2.0,
      targetRustling: true,
    });
    assert.equal(insideClose.mode, 'silhouette');
    assert.equal(insideClose.silhouetteAlpha, STEALTH_ENTITY_ALPHA_RUSTLING);
    assert.equal(insideClose.showBeastCrest, true);
  }
});

test('bombs, flames, and traps show a faint silhouette outside or far, and clear inside within 3 tiles', () => {
  const outside = resolveStealthVisibility({
    subject: 'hazard',
    observerInStealth: false,
    nearestStealthObserverDistTiles: 1.0,
  });
  assert.equal(outside.mode, 'silhouette');
  assert.equal(outside.silhouetteAlpha, STEALTH_HAZARD_SILHOUETTE_ALPHA);

  const farInside = resolveStealthVisibility({
    subject: 'hazard',
    observerInStealth: true,
    nearestStealthObserverDistTiles: 3.5,
  });
  assert.equal(farInside.mode, 'silhouette');
  assert.equal(farInside.silhouetteAlpha, STEALTH_HAZARD_SILHOUETTE_ALPHA);

  const closeInside = resolveStealthVisibility({
    subject: 'hazard',
    observerInStealth: true,
    nearestStealthObserverDistTiles: 3.0,
  });
  assert.equal(closeInside.mode, 'clear');
  assert.equal(closeInside.silhouetteAlpha, 1);
});

test('getNearestStealthObserverDistanceTiles returns Infinity when no observer is inside vegetation', () => {
  assert.equal(getNearestStealthObserverDistanceTiles(96, 96, [], 48), Infinity);
  const dist = getNearestStealthObserverDistanceTiles(
    144,
    0,
    [
      { x: 0, y: 0 },
      { x: 48, y: 0 },
    ],
    48
  );
  assert.equal(dist, 2);
});
