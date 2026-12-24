import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyScoreDelta,
  computeTeamLives,
  getCornerSpawnPoints,
  getGameModeDef,
  getPlayerRosterBlueprint,
  getSuddenDeathSecondsLeft,
  isBombTelegraphVisibleTo,
  isCoopSquadDefeated,
  isPlayerStillInMatch,
  isSquadDefeated,
  MATCH_RULESET_PRESETS,
  getDefaultRulesetForMode,
  normalizeMatchRuleset,
  resolveFfaWinner,
  resolveTeams2v2Winner,
  shouldHarmTargetInMode,
  shouldSharePowerupWith,
  shouldShareVisionWith,
} from './modes';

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

test('getPlayerRosterBlueprint separates solo adventure, coop, ffa, and 2v2 cleanly', () => {
  const nameFn = (id: string) => id.toUpperCase();
  const base = {
    p1CharacterId: 'classic' as const,
    localP2Enabled: true,
    localP2CharacterId: 'ignis' as const,
    otherCharacters: ['ignis', 'volt', 'titan'] as const,
    characterName: nameFn,
  };

  const solo = getPlayerRosterBlueprint({ ...base, mode: 'roguelike' });
  assert.equal(solo.length, 1);
  assert.equal(solo[0].team, 'none');
  assert.equal(solo[0].controlSlot, 'local1');

  const coop = getPlayerRosterBlueprint({ ...base, mode: 'coop' });
  assert.equal(coop.length, 4);
  assert.ok(coop.every((s) => s.team === 'alpha'));
  assert.equal(coop[1].controlSlot, 'local2');

  const ffa = getPlayerRosterBlueprint({ ...base, mode: 'ffa' });
  assert.equal(ffa.length, 4);
  assert.ok(ffa.every((s) => s.team === 'none'));
  assert.equal(ffa[1].controlSlot, 'local2');

  const t2v2 = getPlayerRosterBlueprint({ ...base, mode: 'teams2v2' });
  assert.equal(t2v2.length, 4);
  assert.equal(t2v2.filter((s) => s.team === 'alpha').length, 2);
  assert.equal(t2v2.filter((s) => s.team === 'beta').length, 2);
  assert.equal(t2v2[1].team, 'beta');
  assert.equal(t2v2[1].controlSlot, 'local2');
});

test('vision, powerup sharing, and bomb telegraphs follow each mode contract', () => {
  const p1Alpha = { id: 'p1', team: 'alpha' as const };
  const p3AlphaBot = { id: 'p3', team: 'alpha' as const, controlSlot: 'ai' as const, isDead: false };
  const p2BetaBot = { id: 'p2', team: 'beta' as const, controlSlot: 'ai' as const, isDead: false };
  const p2Local = { id: 'p2', team: 'none' as const, controlSlot: 'local2' as const, isDead: false };
  const p3FfaBot = { id: 'p3', team: 'none' as const, controlSlot: 'ai' as const, isDead: false };

  // FFA does not share vision or powerups with AI rivals, but keeps couch P2 visible
  assert.equal(shouldShareVisionWith('ffa', { id: 'p1', team: 'none' }, p3FfaBot), false);
  assert.equal(shouldShareVisionWith('ffa', { id: 'p1', team: 'none' }, p2Local), true);
  assert.equal(shouldSharePowerupWith('ffa', { id: 'p1', team: 'none' }, p3FfaBot), false);
  assert.equal(isBombTelegraphVisibleTo('ffa', { id: 'p1', team: 'none' }, { owner: 'player', ownerPlayerId: 'p3', ownerTeam: 'none' }), false);

  // 2v2 shares vision, powerups, and telegraphs only within the same team
  assert.equal(shouldShareVisionWith('teams2v2', p1Alpha, p3AlphaBot), true);
  assert.equal(shouldShareVisionWith('teams2v2', p1Alpha, p2BetaBot), false);
  assert.equal(shouldSharePowerupWith('teams2v2', p1Alpha, p3AlphaBot), true);
  assert.equal(shouldSharePowerupWith('teams2v2', p1Alpha, p2BetaBot), false);
  assert.equal(isBombTelegraphVisibleTo('teams2v2', p1Alpha, { owner: 'player', ownerPlayerId: 'p3', ownerTeam: 'alpha' }), true);
  assert.equal(isBombTelegraphVisibleTo('teams2v2', p1Alpha, { owner: 'player', ownerPlayerId: 'p2', ownerTeam: 'beta' }), false);

  // Co-op shares with every ally
  assert.equal(shouldShareVisionWith('coop', p1Alpha, p2BetaBot), true);
  assert.equal(shouldSharePowerupWith('coop', p1Alpha, p3AlphaBot), true);
});

test('applyScoreDelta preserves negative penalties down to zero floor', () => {
  assert.equal(applyScoreDelta(100, -25), 75);
  assert.equal(applyScoreDelta(10, -25), 0);
  assert.equal(applyScoreDelta(50, 100), 150);
});

test('computeTeamLives aggregates only living teammates', () => {
  assert.deepEqual(
    computeTeamLives([
      { team: 'alpha', isDead: false, livesLeft: 2 },
      { team: 'alpha', isDead: true, livesLeft: 0 },
      { team: 'beta', isDead: false, livesLeft: 3 },
      { team: 'beta', isDead: false, livesLeft: 1 },
    ]),
    { alpha: 2, beta: 4 }
  );
});

test('resolveTeams2v2Winner prioritizes elimination over raw points', () => {
  const players = [
    { team: 'alpha' as const, isDead: false, livesLeft: 1 },
    { team: 'alpha' as const, isDead: true, livesLeft: 0 },
    { team: 'beta' as const, isDead: true, livesLeft: 0 },
    { team: 'beta' as const, isDead: true, livesLeft: 0 },
  ];
  const outcome = resolveTeams2v2Winner(players, { alpha: 120, beta: 450 }, false);
  assert.equal(outcome.winner, 'alpha');
  assert.equal(outcome.victory, true);
  assert.match(outcome.bannerLabel, /AZUL/);

  const timeoutOutcome = resolveTeams2v2Winner(players, { alpha: 120, beta: 450 }, true);
  assert.equal(timeoutOutcome.winner, 'beta');
  assert.equal(timeoutOutcome.victory, false);
});

test('resolveFfaWinner uses last bomber standing on elimination and top score on timeout', () => {
  const players = [
    { id: 'p1', name: 'J1', characterId: 'classic' as const, team: 'none' as const, score: 80, kills: 0, deaths: 2, isDead: false, livesLeft: 1 },
    { id: 'p2', name: 'Ignis', characterId: 'ignis' as const, team: 'none' as const, score: 300, kills: 2, deaths: 3, isDead: true, livesLeft: 0 },
  ];
  const elim = resolveFfaWinner(players, 'p1', false);
  assert.equal(elim.victory, true);
  assert.match(elim.bannerLabel ?? '', /J1/);

  const timeout = resolveFfaWinner(players, 'p1', true);
  assert.equal(timeout.victory, false);
  assert.match(timeout.bannerLabel ?? '', /IGNIS/);
});

test('getSuddenDeathSecondsLeft aligns with timed mode suddenDeathMs window', () => {
  assert.equal(getSuddenDeathSecondsLeft('roguelike', 0), null);
  assert.equal(getSuddenDeathSecondsLeft('ffa', 120_000), 92);
  assert.equal(getSuddenDeathSecondsLeft('ffa', 28_000), 0);
  assert.equal(getSuddenDeathSecondsLeft('teams2v2', 150_000), 122);
});

test('normalizeMatchRuleset clamps values and respects presets', () => {
  const normalized = normalizeMatchRuleset({
    presetId: 'blitz',
    matchDurationSec: 9999,
    startingLives: 99,
    startingBombs: 0,
    startingRange: 12,
    startingSpeedMult: 3.5,
    powerupDropRate: 2.0,
    suddenDeathEnabled: true,
    friendlyFire: true,
  });
  assert.ok(normalized);
  assert.equal(normalized.matchDurationSec, 600);
  assert.equal(normalized.startingLives, 5);
  assert.equal(normalized.startingBombs, 1);
  assert.equal(normalized.startingRange, 6);
  assert.equal(normalized.startingSpeedMult, 1.4);
  assert.equal(normalized.powerupDropRate, 0.9);
  assert.equal(MATCH_RULESET_PRESETS.duel.config.startingLives, 1);
  assert.equal(getDefaultRulesetForMode('teams2v2').friendlyFire, false);
});

test('shouldHarmTargetInMode and sudden death honor custom ruleset overrides', () => {
  const ally = { id: 'p3', team: 'alpha' as const };
  assert.equal(
    shouldHarmTargetInMode({
      mode: 'teams2v2',
      attackerPlayerId: 'p1',
      attackerTeam: 'alpha',
      targetPlayer: ally,
    }),
    false
  );
  assert.equal(
    shouldHarmTargetInMode({
      mode: 'teams2v2',
      attackerPlayerId: 'p1',
      attackerTeam: 'alpha',
      targetPlayer: ally,
      friendlyFireOverride: true,
    }),
    true
  );
  assert.equal(
    getSuddenDeathSecondsLeft('ffa', 60_000, { matchDurationSec: 60, suddenDeathEnabled: false }),
    null
  );
  assert.equal(
    getSuddenDeathSecondsLeft('ffa', 60_000, { matchDurationSec: 60, suddenDeathEnabled: true }),
    45
  );
});
