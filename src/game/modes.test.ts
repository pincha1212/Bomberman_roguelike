import test from 'node:test';
import assert from 'node:assert/strict';
import { getCornerSpawnPoints, getGameModeDef, isCoopSquadDefeated, isPlayerStillInMatch, isSquadDefeated } from './modes';

test('remaining lives do not revive a dead player or trigger a respawn', () => {
  assert.equal(isPlayerStillInMatch({ isDead: true, livesLeft: 2 }), false);
  assert.equal(isPlayerStillInMatch({ isDead: true, livesLeft: 1 }), false);
  assert.equal(isPlayerStillInMatch({ isDead: false, livesLeft: 0 }), true);
});

test('one permanently eliminated squad member does not defeat the surviving allies', () => {
  assert.equal(
    isSquadDefeated([
      { isDead: true, livesLeft: 0 },
      { isDead: false, livesLeft: 2 },
      { isDead: false, livesLeft: 1 },
    ]),
    false
  );
});

test('a squad is defeated only when every member is permanently eliminated', () => {
  assert.equal(
    isSquadDefeated([
      { isDead: true, livesLeft: 0 },
      { isDead: true, livesLeft: 0 },
      { isDead: true, livesLeft: 0 },
    ]),
    true
  );
  assert.equal(isSquadDefeated([]), true);
});

test('co-op only ends when every member is downed or dead', () => {
  assert.equal(
    isCoopSquadDefeated([
      { isDead: false, isDowned: true },
      { isDead: false, isDowned: false },
    ]),
    false
  );
  assert.equal(
    isCoopSquadDefeated([
      { isDead: false, isDowned: true },
      { isDead: false, isDowned: true },
      { isDead: true, isDowned: false },
    ]),
    true
  );
});


test('corner spawn order assigns one stable corner to each bomber', () => {
  assert.deepEqual(getCornerSpawnPoints(15, 11), [
    { x: 1, y: 1 },
    { x: 13, y: 1 },
    { x: 1, y: 9 },
    { x: 13, y: 9 },
  ]);
});

test('life-based modes start with exactly three total lives and no respawn delay', () => {
  for (const mode of ['roguelike', 'ffa', 'teams2v2', 'survival'] as const) {
    assert.equal(getGameModeDef(mode).startingLives, 3);
    assert.equal('respawnDelayMs' in getGameModeDef(mode), false);
  }
});
