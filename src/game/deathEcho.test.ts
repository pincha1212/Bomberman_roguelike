import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDeathEchoSnapshotFromPlayer,
  clearDeathEchoSnapshot,
  computeDeathEchoCombatStats,
  DEATH_ECHO_STORAGE_KEY,
  loadDeathEchoSnapshot,
  mergeRestoredPlayerStats,
  saveDeathEchoSnapshot,
  shouldSpawnDeathEchoOnLevel,
  type PlayerEchoStatTarget,
} from './deathEcho';

function createMemoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => {
      map.set(k, v);
    },
    removeItem: (k: string) => {
      map.delete(k);
    },
  };
}

test('death echo snapshot persists, validates, and spawns ONLY on the exact last death level in adventure modes', () => {
  const store = createMemoryStorage();
  assert.equal(loadDeathEchoSnapshot(store), null);

  const player: PlayerEchoStatTarget = {
    characterId: 'ignis',
    skinId: 'emerald',
    maxBombs: 4,
    bombRange: 5,
    speed: 1.4,
    health: 0,
    maxHealth: 5,
    hasShield: true,
    visionLevel: 2,
    capabilities: ['KICK', 'GRAB'],
    bombStock: { cluster: 3, remote: 2 },
  };

  const snap = buildDeathEchoSnapshotFromPlayer(player, 3, 7, 9, 'emerald', 123456);
  assert.equal(saveDeathEchoSnapshot(snap, store), true);
  assert.ok(store.getItem(DEATH_ECHO_STORAGE_KEY));

  const loaded = loadDeathEchoSnapshot(store);
  assert.ok(loaded);
  assert.equal(loaded.level, 3);
  assert.equal(loaded.gx, 7);
  assert.equal(loaded.gy, 9);
  assert.equal(loaded.maxBombs, 4);
  assert.equal(loaded.bombRange, 5);
  assert.equal(loaded.speed, 1.4);
  assert.equal(loaded.hasShield, true);
  assert.deepEqual(loaded.capabilities, ['KICK', 'GRAB']);
  assert.deepEqual(loaded.bombStock, { cluster: 3, remote: 2 });

  // Only spawns on exact level 3 in roguelike/coop
  assert.equal(shouldSpawnDeathEchoOnLevel(loaded, 'roguelike', 3), true);
  assert.equal(shouldSpawnDeathEchoOnLevel(loaded, 'coop', 3), true);
  assert.equal(shouldSpawnDeathEchoOnLevel(loaded, 'roguelike', 2), false);
  assert.equal(shouldSpawnDeathEchoOnLevel(loaded, 'roguelike', 4), false);
  assert.equal(shouldSpawnDeathEchoOnLevel(loaded, 'ffa', 3), false);
  assert.equal(shouldSpawnDeathEchoOnLevel(loaded, 'teams2v2', 3), false);
  assert.equal(shouldSpawnDeathEchoOnLevel(loaded, 'survival', 3), false);

  clearDeathEchoSnapshot(store);
  assert.equal(loadDeathEchoSnapshot(store), null);
});

test('death echo combat stats inherit player power and mergeRestoredPlayerStats recovers without downgrading', () => {
  const snap = buildDeathEchoSnapshotFromPlayer(
    {
      characterId: 'volt',
      skinId: 'original',
      maxBombs: 4,
      bombRange: 5,
      speed: 1.35,
      health: 0,
      maxHealth: 4,
      hasShield: true,
      visionLevel: 2,
      capabilities: ['KICK', 'THROW'],
      bombStock: { cryo: 4, pierce: 2 },
    },
    6,
    4,
    8
  );

  const soloStats = computeDeathEchoCombatStats(snap, false);
  assert.equal(soloStats.maxBombs, 4);
  assert.equal(soloStats.bombRange, 5);
  assert.ok(soloStats.hp >= 5);

  const coopStats = computeDeathEchoCombatStats(snap, true);
  assert.ok(coopStats.hp > soloStats.hp);

  // Returning player has LOWER stats in most slots, HIGHER speed & already owns GRAB
  const currentPlayer: PlayerEchoStatTarget = {
    maxBombs: 2,
    bombRange: 2,
    speed: 1.6,
    health: 1,
    maxHealth: 3,
    hasShield: false,
    visionLevel: 0,
    capabilities: ['GRAB'],
    bombStock: { cryo: 1 },
  };

  const result = mergeRestoredPlayerStats(currentPlayer, snap);
  assert.ok(result.restoredCount > 0);
  assert.equal(currentPlayer.maxBombs, 4);
  assert.equal(currentPlayer.bombRange, 5);
  assert.equal(currentPlayer.speed, 1.6, 'Must never downgrade higher current speed');
  assert.equal(currentPlayer.maxHealth, 4);
  assert.equal(currentPlayer.hasShield, true);
  assert.equal(currentPlayer.visionLevel, 2);
  assert.deepEqual(new Set(currentPlayer.capabilities), new Set(['GRAB', 'KICK', 'THROW']));
  assert.equal(currentPlayer.bombStock?.cryo, 4);
  assert.equal(currentPlayer.bombStock?.pierce, 2);
  assert.ok(currentPlayer.health >= 3);
});
