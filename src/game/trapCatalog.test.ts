import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ALL_PRESSURE_TRAP_KINDS,
  DEFAULT_MAGE_SPELL_KIND,
  MAGE_DEATH_ANIM_MS,
  MAGE_RECOIL_ANIM_MS,
  MAGE_SPELL_KINDS,
  NEW_TACTICAL_TRAP_KINDS,
  PRESSURE_TRAP_META,
  computeMageCastDir,
  computeMageVariableCooldownMs,
  findPairedSwapPortal,
  getMageSpellPalette,
  getPeriodicTrapStartTimerMs,
  getTrapDangerSet,
  getTrapProjectileDangerSet,
  getTrapRadiusPx,
  getTrapRadiusTiles,
  getUnpairedSwapPortalCount,
  isDeployablePressureTrapKind,
  isEntitySilencedByTrap,
  isEntityTrappedBySnare,
  isInsideLocalFogTrap,
  isInsideSilenceField,
  isTrapAlliedToMonsters,
  isValidMageSpellKind,
  isValidPressureTrapKind,
  pickDecoyDisguise,
  pickMageRandomCastTile,
  pickRiftDestinationTile,
  resolveCardinalBombAttractionStep,
  resolveGravityWellForce,
  resolveIceSlideBombDir,
  resolveMageSpellKind,
  resolveMagnetBombPull,
  resolveTurntableBombDir,
  resolveTurntableDir,
  shouldBotDeployEquippedTrap,
  stepDecoyCloneMotion,
  stepSpellMageMotion,
  stepTrapProjectile,
} from './trapCatalog';
import { generateArenaMechanics } from './arenaMechanics';
import { pickRandomSafeZoneCenter, initBattleRoyaleStorm } from './battleRoyale';
import { CHARACTER_ORDER, getCharacterDef } from './characters';
import { CTF_CLASS_ORDER, applyCtfClassLoadout, getCtfClassDef } from './ctf';
import { TILE_SIZE, TileType, type PressureTrap } from './types';

function makeOpenGrid(w: number, h: number): TileType[][] {
  return Array.from({ length: h }, (_, y) =>
    Array.from({ length: w }, (_, x) =>
      x === 0 || y === 0 || x === w - 1 || y === h - 1 ? TileType.WALL : TileType.EMPTY
    )
  );
}

test('catalog contains all 15 non-lethal tactical traps plus 3 legacy traps (including spell_mage and spikes) and rejects unknown/lethal traps', () => {
  assert.equal(NEW_TACTICAL_TRAP_KINDS.length, 15);
  assert.equal(ALL_PRESSURE_TRAP_KINDS.length, 18);
  for (const kind of ALL_PRESSURE_TRAP_KINDS) {
    assert.equal(isValidPressureTrapKind(kind), true);
    const meta = PRESSURE_TRAP_META[kind];
    assert.ok(meta, `Missing meta for ${kind}`);
    assert.ok(meta.label.length > 0);
    assert.ok(meta.shortLabel.length > 0);
    assert.ok(meta.counterplay.length > 0);
    assert.ok(meta.cooldownMs >= 0);
  }
  assert.equal(isValidPressureTrapKind('spikes'), true);
  assert.equal(PRESSURE_TRAP_META.spikes.telegraphMs, 550);
  for (const lethal of [
    'proximity_mine',
    'steam_vent',
    'crusher_door',
    'decoy_chest',
    'lava_cycle',
    'chaser_saw',
    'unknown_trap',
  ]) {
    assert.equal(isValidPressureTrapKind(lethal), false, `Expected ${lethal} to be excluded`);
  }
});

test('arena generation spawns non-lethal traps fairly away from spawns and keeps swap portals paired', () => {
  const tiles = makeOpenGrid(33, 33);
  const spawns = [
    { x: 2, y: 2 },
    { x: 30, y: 2 },
    { x: 2, y: 30 },
    { x: 30, y: 30 },
  ];
  const { traps } = generateArenaMechanics({
    seed: 'trap-test-seed',
    level: 2,
    width: 33,
    height: 33,
    tiles,
    trampolines: [],
    spawnPoints: spawns,
  });
  assert.ok(traps.length >= 10 && traps.length <= 18, `Expected fair large map traps 10..18, got ${traps.length}`);
  for (const t of traps) {
    assert.equal(isValidPressureTrapKind(t.kind), true);
    const wallLR = tiles[t.gy]?.[t.gx - 1] === TileType.WALL && tiles[t.gy]?.[t.gx + 1] === TileType.WALL;
    const wallUD = tiles[t.gy - 1]?.[t.gx] === TileType.WALL && tiles[t.gy + 1]?.[t.gx] === TileType.WALL;
    assert.equal(wallLR || wallUD, false, `Trap ${t.kind} placed in 1-tile bottleneck`);
    for (const sp of spawns) {
      const dist = Math.abs(t.gx - sp.x) + Math.abs(t.gy - sp.y);
      assert.ok(dist >= 4, `Trap ${t.kind} too close to spawn (${dist})`);
    }
    if (t.kind === 'swap_portal') {
      const twin = findPairedSwapPortal(traps, t);
      assert.ok(twin && twin.id !== t.id, 'swap_portal must have a paired twin on same board');
    }
  }
});

test('portal helpers respect floor independence and pick safe walkable destinations excluding dangerKeys', () => {
  const tiles = makeOpenGrid(15, 13);
  const a: PressureTrap = { id: 'p1', floorLevel: 0, gx: 3, gy: 3, kind: 'swap_portal', phase: 'armed', timerMs: 0, linkedId: 'p2' };
  const b: PressureTrap = { id: 'p2', floorLevel: 0, gx: 10, gy: 8, kind: 'swap_portal', phase: 'armed', timerMs: 0, linkedId: 'p1' };
  const otherFloor: PressureTrap = { id: 'p3', floorLevel: 1, gx: 5, gy: 5, kind: 'swap_portal', phase: 'armed', timerMs: 0 };

  assert.equal(findPairedSwapPortal([a, b, otherFloor], a)?.id, 'p2');
  assert.equal(findPairedSwapPortal([a, otherFloor], a), null);

  const rift: PressureTrap = { id: 'r1', floorLevel: 0, gx: 2, gy: 2, kind: 'rift_portal', phase: 'armed', timerMs: 0 };
  const blockedDanger = new Set(['5,5', '6,6']);
  const dest = pickRiftDestinationTile({
    traps: [rift],
    source: rift,
    tiles,
    dangerKeys: blockedDanger,
    rng: () => 0.25,
  });
  assert.ok(dest);
  assert.equal(tiles[dest.y][dest.x], TileType.EMPTY);
  assert.equal(blockedDanger.has(`${dest.x},${dest.y}`), false);
  assert.ok(Math.abs(dest.x - rift.gx) + Math.abs(dest.y - rift.gy) >= 3);

  const turret: PressureTrap = {
    id: 'tur1',
    floorLevel: 0,
    gx: 4,
    gy: 4,
    dir: 'right',
    kind: 'turret',
    phase: 'warning',
    timerMs: 500,
  };
  const shock: PressureTrap = {
    id: 'sh1',
    floorLevel: 0,
    gx: 7,
    gy: 7,
    kind: 'shock_tile',
    phase: 'warning',
    timerMs: 400,
  };
  const danger = getTrapDangerSet([turret, shock], 0);
  assert.equal(danger.has('5,4'), true);
  assert.equal(danger.has('6,4'), true);
  assert.equal(danger.has('7,7'), true);
});

test('gravity well alternates pull/push and magnet field pulls idle bombs on same floor only', () => {
  const grav: PressureTrap = {
    id: 'g1',
    floorLevel: 0,
    gx: 5,
    gy: 5,
    kind: 'gravity_well',
    phase: 'triggered',
    timerMs: 500,
    activeState: false,
  };
  const cx = 5.5 * TILE_SIZE;
  const cy = 5.5 * TILE_SIZE;
  const pull = resolveGravityWellForce({ trap: grav, entityPx: cx + TILE_SIZE, entityPy: cy });
  assert.equal(pull.mode, 'pull');
  assert.ok(pull.fx < 0);

  grav.activeState = true;
  const push = resolveGravityWellForce({ trap: grav, entityPx: cx + TILE_SIZE, entityPy: cy });
  assert.equal(push.mode, 'push');
  assert.ok(push.fx > 0);

  const magnet: PressureTrap = {
    id: 'm1',
    floorLevel: 0,
    gx: 5,
    gy: 5,
    kind: 'magnet_field',
    phase: 'triggered',
    timerMs: 500,
  };
  const hit = resolveMagnetBombPull({
    trap: magnet,
    bomb: { px: cx + TILE_SIZE * 1.5, py: cy, state: 'IDLE', floorLevel: 0 },
  });
  assert.equal(hit.active, true);
  assert.ok(hit.fx < 0);

  const otherFloorMiss = resolveMagnetBombPull({
    trap: magnet,
    bomb: { px: cx + TILE_SIZE * 1.5, py: cy, state: 'IDLE', floorLevel: 1 },
  });
  assert.equal(otherFloorMiss.active, false);
});

test('turntable rotation, silence field, fog trap, snare helpers, and EMP turret bolts work cleanly', () => {
  assert.equal(resolveTurntableDir('up', 1), 'right');
  assert.equal(resolveTurntableDir('right', 1), 'down');
  assert.equal(resolveTurntableDir('down', 1), 'left');
  assert.equal(resolveTurntableDir('left', 1), 'up');

  const silence: PressureTrap = {
    id: 's1',
    floorLevel: 0,
    gx: 4,
    gy: 4,
    kind: 'silence_field',
    phase: 'triggered',
    timerMs: 1000,
  };
  const fog: PressureTrap = {
    id: 'f1',
    floorLevel: 0,
    gx: 4,
    gy: 4,
    kind: 'fog_emitter',
    phase: 'triggered',
    timerMs: 1000,
  };
  assert.equal(isInsideSilenceField([silence], 4.5 * TILE_SIZE, 4.5 * TILE_SIZE, 0), true);
  assert.equal(isInsideSilenceField([silence], 4.5 * TILE_SIZE, 4.5 * TILE_SIZE, 1), false);
  assert.equal(isInsideLocalFogTrap([fog], 4.5 * TILE_SIZE, 4.5 * TILE_SIZE, 0), true);
  assert.equal(isEntityTrappedBySnare(500), true);
  assert.equal(isEntityTrappedBySnare(0), false);
  assert.equal(isEntitySilencedByTrap(200), true);

  const tiles = makeOpenGrid(15, 13);
  const bolt = stepTrapProjectile({
    x: 2.5 * TILE_SIZE,
    y: 2.5 * TILE_SIZE,
    vx: 250,
    vy: 0,
    lifeMs: 1000,
    dtSec: 0.1,
    tiles,
  });
  assert.equal(bolt.hitWall, false);
  assert.equal(bolt.expired, false);
  assert.ok(bolt.x > 2.5 * TILE_SIZE);
});

test('random Battle Royale safe-zone center lands on open interior tiles', () => {
  const tiles = makeOpenGrid(33, 33);
  const center = pickRandomSafeZoneCenter(tiles, () => 0.37);
  assert.equal(tiles[center.y][center.x], TileType.EMPTY);
  const storm = initBattleRoyaleStorm(33, 33, center);
  assert.equal(storm.centerGx, center.x);
  assert.equal(storm.centerGy, center.y);
});

test('field traps expose consistent radiusTiles and helper defaults', () => {
  for (const kind of ['gravity_well', 'fog_emitter', 'magnet_field', 'silence_field'] as const) {
    const meta = PRESSURE_TRAP_META[kind];
    assert.ok(meta.radiusTiles && meta.radiusTiles > 0, `Expected radiusTiles for ${kind}`);
    assert.equal(getTrapRadiusTiles(kind), meta.radiusTiles);
    assert.equal(getTrapRadiusPx(kind), meta.radiusTiles * TILE_SIZE);
  }
});

test('periodic custom trap stagger, ice_slide bomb direction, and turntable bomb rotation are deterministic', () => {
  assert.equal(getPeriodicTrapStartTimerMs(PRESSURE_TRAP_META.push_plate, 2), 0);
  const t0 = getPeriodicTrapStartTimerMs(PRESSURE_TRAP_META.turret, 0);
  const t1 = getPeriodicTrapStartTimerMs(PRESSURE_TRAP_META.turret, 1);
  assert.equal(t0, 0);
  assert.ok(t1 > 0 && t1 < PRESSURE_TRAP_META.turret.cooldownMs);
  assert.equal(getPeriodicTrapStartTimerMs(PRESSURE_TRAP_META.turret, 0, 1200), 1200);

  const tiles = makeOpenGrid(7, 7);
  assert.equal(
    resolveIceSlideBombDir({ gx: 3, gy: 3, tiles, preferredDir: 'up', fallbackDir: 'left' }),
    'up'
  );
  tiles[2][3] = TileType.WALL;
  assert.equal(
    resolveIceSlideBombDir({ gx: 3, gy: 3, tiles, preferredDir: 'up', fallbackDir: 'left' }),
    'left'
  );
  tiles[3][2] = TileType.WALL;
  tiles[3][4] = TileType.WALL;
  tiles[4][3] = TileType.WALL;
  assert.equal(
    resolveIceSlideBombDir({ gx: 3, gy: 3, tiles, preferredDir: 'up', fallbackDir: 'left' }),
    null
  );

  assert.equal(resolveTurntableBombDir({ incomingDir: 'up', trapDir: 'left' }), 'right');
  assert.equal(resolveTurntableBombDir({ incomingDir: null, trapDir: 'down' }), 'left');

  assert.equal(getUnpairedSwapPortalCount([]), 0);
  assert.equal(getUnpairedSwapPortalCount([{ kind: 'swap_portal' }]), 1);
  assert.equal(getUnpairedSwapPortalCount([{ kind: 'swap_portal' }, { kind: 'swap_portal' }]), 0);
  assert.equal(
    getUnpairedSwapPortalCount([{ kind: 'swap_portal' }, { kind: 'frost' }, { kind: 'swap_portal' }, { kind: 'swap_portal' }]),
    1
  );
});

test('every character and CTF class exposes a valid single-use signatureTrap', () => {
  for (const cid of CHARACTER_ORDER) {
    const def = getCharacterDef(cid);
    assert.equal(isValidPressureTrapKind(def.signatureTrap), true, `Invalid signatureTrap for ${cid}`);
  }
  for (const classId of CTF_CLASS_ORDER) {
    const def = getCtfClassDef(classId);
    assert.equal(isValidPressureTrapKind(def.signatureTrap), true, `Invalid signatureTrap for CTF ${classId}`);
    const dummy = {
      speed: 2,
      maxBombs: 1,
      bombRange: 1,
      health: 1,
      maxHealth: 1,
      hasShield: false,
      visionLevel: 0,
      capabilities: [] as never[],
      ctfClassId: undefined,
      activeBombVariant: 'classic' as const,
      equippedTrapKind: undefined,
      equippedTrapCharges: 0,
      equippedTrapMaxCharges: 0,
    };
    applyCtfClassLoadout(dummy, classId);
    assert.equal(dummy.equippedTrapKind, def.signatureTrap);
    assert.equal(dummy.equippedTrapMaxCharges, 1);
    assert.equal(dummy.equippedTrapCharges, 1);
  }
});

test('getTrapDangerSet raycasts turret line of sight up to 8 tiles and stops at walls', () => {
  const tiles = makeOpenGrid(14, 7);
  tiles[3][8] = TileType.WALL;
  const turret: PressureTrap = {
    id: 'tur-ray',
    floorLevel: 0,
    gx: 2,
    gy: 3,
    dir: 'right',
    kind: 'turret',
    phase: 'warning',
    timerMs: 500,
  };
  const danger = getTrapDangerSet([turret], 0, tiles);
  assert.equal(danger.has('3,3'), true);
  assert.equal(danger.has('7,3'), true);
  assert.equal(danger.has('8,3'), false);
  assert.equal(danger.has('9,3'), false);
});

test('getTrapDangerSet respects ownership filter and getTrapProjectileDangerSet projects EMP bolts cleanly', () => {
  const tiles = makeOpenGrid(12, 7);
  tiles[3][7] = TileType.WALL;
  const friendlyTurret: PressureTrap = {
    id: 'tur-ally',
    floorLevel: 0,
    gx: 2,
    gy: 3,
    dir: 'right',
    kind: 'turret',
    phase: 'warning',
    timerMs: 400,
    ownerPlayerId: 'bot_1',
    ownerTeam: 'alpha',
  };
  const enemySpikes: PressureTrap = {
    id: 'spk-enemy',
    floorLevel: 0,
    gx: 4,
    gy: 2,
    kind: 'spikes',
    phase: 'armed',
    timerMs: 0,
    ownerPlayerId: 'p_beta',
    ownerTeam: 'beta',
  };
  const filtered = getTrapDangerSet(
    [friendlyTurret, enemySpikes],
    0,
    tiles,
    (t) => t.ownerTeam !== 'alpha'
  );
  assert.equal(filtered.has('2,3'), false);
  assert.equal(filtered.has('3,3'), false);
  assert.equal(filtered.has('4,2'), true);

  const bolt = {
    floorLevel: 0 as const,
    x: 2.5 * TILE_SIZE,
    y: 3.5 * TILE_SIZE,
    vx: 240,
    vy: 0,
    ownerTrapId: 'tur-enemy',
    lifeMs: 1200,
  };
  const otherFloorBolt = { ...bolt, floorLevel: 1 as const, y: 1.5 * TILE_SIZE };
  const projDanger = getTrapProjectileDangerSet([bolt, otherFloorBolt], 0, tiles);
  assert.equal(projDanger.has('2,3'), true);
  assert.equal(projDanger.has('6,3'), true);
  assert.equal(projDanger.has('7,3'), false);
  assert.equal(projDanger.has('8,3'), false);
  assert.equal(projDanger.has('2,1'), false);

  const allyIgnored = getTrapProjectileDangerSet(
    [bolt],
    0,
    tiles,
    (p) => p.ownerTrapId !== 'tur-enemy'
  );
  assert.equal(allyIgnored.size, 0);
});

test('shouldBotDeployEquippedTrap enforces tactical conditions and aims directional traps', () => {
  const tiles = makeOpenGrid(12, 7);
  const base = {
    trapKind: 'snare_vines' as const,
    charges: 1,
    silenced: false,
    inDanger: false,
    spawnGraceActive: false,
    tileEmpty: true,
    tileOccupied: false,
    botGx: 3,
    botGy: 3,
    hostiles: [{ x: 5, y: 3 }],
    isRetreating: false,
    isCtfCarrier: false,
    currentDir: 'left' as const,
    tiles,
  };
  assert.deepEqual(shouldBotDeployEquippedTrap(base), { deploy: true, dir: 'right' });
  assert.equal(shouldBotDeployEquippedTrap({ ...base, charges: 0 }).deploy, false);
  assert.equal(shouldBotDeployEquippedTrap({ ...base, silenced: true }).deploy, false);
  assert.equal(shouldBotDeployEquippedTrap({ ...base, spawnGraceActive: true }).deploy, false);
  assert.equal(shouldBotDeployEquippedTrap({ ...base, inDanger: true }).deploy, false);
  assert.equal(shouldBotDeployEquippedTrap({ ...base, tileOccupied: true }).deploy, false);
  assert.equal(shouldBotDeployEquippedTrap({ ...base, hostiles: [] }).deploy, false);
  assert.equal(shouldBotDeployEquippedTrap({ ...base, hostiles: [{ x: 9, y: 3 }] }).deploy, false);

  // Turret aims along clear line of sight and holds back if blocked by a wall
  assert.deepEqual(
    shouldBotDeployEquippedTrap({ ...base, trapKind: 'turret', hostiles: [{ x: 8, y: 3 }] }),
    { deploy: true, dir: 'right' }
  );
  tiles[3][5] = TileType.WALL;
  assert.equal(
    shouldBotDeployEquippedTrap({ ...base, trapKind: 'turret', hostiles: [{ x: 8, y: 3 }] }).deploy,
    false
  );

  // CTF carrier deploys fog_emitter defensively when chased within 5 tiles
  assert.equal(
    shouldBotDeployEquippedTrap({
      ...base,
      trapKind: 'fog_emitter',
      isCtfCarrier: true,
      hostiles: [{ x: 8, y: 3 }],
    }).deploy,
    true
  );
});

test('decoy_clone copies an alive enemy skin and wanders safely without crossing walls', () => {
  const disguise = pickDecoyDisguise({
    enemies: [
      { id: 'dead', characterId: 'titan', skinId: 'shadow', team: 'beta', isDead: true },
      { id: 'alive', characterId: 'volt', skinId: 'neon', team: 'beta', name: 'Vex', controlSlot: 'ai', isDead: false },
    ],
    fallbackCharacters: ['classic', 'ignis'],
    fallbackSkins: ['original', 'solar'],
    rng: () => 0.1,
  });
  assert.deepEqual(disguise, {
    characterId: 'volt',
    skinId: 'neon',
    team: 'beta',
    name: 'Vex',
    controlSlot: 'ai',
  });

  const fallback = pickDecoyDisguise({
    enemies: [],
    fallbackCharacters: ['classic', 'ignis'],
    fallbackSkins: ['original', 'solar'],
    rng: () => 0.9,
  });
  assert.equal(fallback.characterId, 'ignis');
  assert.equal(fallback.skinId, 'solar');
  assert.equal(fallback.team, 'none');

  const tiles = makeOpenGrid(7, 5);
  tiles[2][3] = TileType.WALL;
  const clone: PressureTrap = {
    id: 'decoy-1',
    floorLevel: 0,
    gx: 2,
    gy: 2,
    x: 2.5 * TILE_SIZE,
    y: 2.5 * TILE_SIZE,
    dir: 'right',
    kind: 'decoy_clone',
    phase: 'triggered',
    timerMs: 0,
    decoyTurnMs: 1200,
    decoyPauseMs: 0,
  };
  stepDecoyCloneMotion({
    trap: clone,
    dtSec: 0.25,
    dtMs: 250,
    canStepTile: (nx, ny) => tiles[ny]?.[nx] === TileType.EMPTY,
    rng: () => 0.5,
  });
  // Blocked to the right by a wall at (3,2), so it stays inside open tiles and picks another direction
  assert.notEqual(clone.dir, 'right');
  assert.equal(tiles[clone.gy]?.[clone.gx], TileType.EMPTY);

  // Open corridor movement advances position and walkCycle
  clone.dir = 'down';
  clone.decoyTurnMs = 1500;
  const startY = clone.y ?? 0;
  stepDecoyCloneMotion({
    trap: clone,
    dtSec: 0.3,
    dtMs: 300,
    canStepTile: (nx, ny) => tiles[ny]?.[nx] === TileType.EMPTY,
    rng: () => 0.5,
  });
  assert.ok((clone.y ?? 0) > startY);
  assert.equal(clone.decoyIsMoving, true);
  assert.ok((clone.decoyWalkCycle ?? 0) > 0);
});

test('resolveCardinalBombAttractionStep routes strictly vertically/horizontally around walls to trap center', () => {
  // Layout: bomb at (1,1), wall at (2,1), magnet trap at (3,1)
  // Diagonal would ram straight into the wall; BFS must route down around (1,2)->(2,2)->(3,2)->(3,1)
  const tiles = makeOpenGrid(6, 5);
  tiles[1][2] = TileType.WALL;
  const magnet: PressureTrap = {
    id: 'mag-bfs',
    floorLevel: 0,
    gx: 3,
    gy: 1,
    kind: 'magnet_field',
    phase: 'triggered',
    timerMs: 1200,
  };
  const bomb = {
    px: 1.5 * TILE_SIZE + 10, // intentionally off-center to verify lane centering first
    py: 1.5 * TILE_SIZE,
    gx: 1,
    gy: 1,
    state: 'IDLE' as const,
    floorLevel: 0 as const,
  };

  let reachedCenter = false;
  for (let i = 0; i < 60; i++) {
    const res = resolveCardinalBombAttractionStep({
      bomb,
      trap: magnet,
      mode: 'pull',
      radiusPx: TILE_SIZE * 3.5,
      speedPxPerSec: 120,
      dtSec: 0.05,
      canStepTile: (nx, ny) => tiles[ny]?.[nx] === TileType.EMPTY,
    });
    const movedX = Math.abs(res.px - bomb.px) > 1e-6;
    const movedY = Math.abs(res.py - bomb.py) > 1e-6;
    // Never move diagonally!
    assert.equal(movedX && movedY, false);
    assert.equal(tiles[res.gy]?.[res.gx], TileType.EMPTY);
    bomb.px = res.px;
    bomb.py = res.py;
    bomb.gx = res.gx;
    bomb.gy = res.gy;
    if (!res.active) {
      reachedCenter = bomb.gx === magnet.gx && bomb.gy === magnet.gy;
      break;
    }
  }
  assert.equal(reachedCenter, true);
  assert.equal(Math.round(bomb.px), (magnet.gx + 0.5) * TILE_SIZE);
  assert.equal(Math.round(bomb.py), (magnet.gy + 0.5) * TILE_SIZE);

  // If the trap center tile is already occupied by another bomb, do not pull into it
  const blocked = resolveCardinalBombAttractionStep({
    bomb: { px: 2.5 * TILE_SIZE, py: 2.5 * TILE_SIZE, gx: 2, gy: 2, state: 'IDLE', floorLevel: 0 },
    trap: magnet,
    mode: 'pull',
    radiusPx: TILE_SIZE * 3.5,
    speedPxPerSec: 120,
    dtSec: 0.05,
    canStepTile: (nx, ny) => !(nx === magnet.gx && ny === magnet.gy) && tiles[ny]?.[nx] === TileType.EMPTY,
  });
  assert.equal(blocked.active, false);
});

test('ALL traps are destructible by bombs and solid props block turret sightlines', () => {
  for (const kind of ALL_PRESSURE_TRAP_KINDS) {
    assert.equal(
      PRESSURE_TRAP_META[kind].destructibleByBomb,
      true,
      `Expected ${kind} to be destructible by bombs`
    );
  }

  const tiles = makeOpenGrid(10, 7);
  const turret: PressureTrap = {
    id: 'tur-prop-los',
    floorLevel: 0,
    gx: 2,
    gy: 3,
    dir: 'right',
    kind: 'turret',
    phase: 'warning',
    timerMs: 400,
  };
  const danger = getTrapDangerSet([turret], 0, tiles, undefined, new Set(['5,3']));
  assert.equal(danger.has('3,3'), true);
  assert.equal(danger.has('4,3'), true);
  assert.equal(danger.has('5,3'), false);
  assert.equal(danger.has('6,3'), false);
});

test('spell_mage is strictly a board trap, allied with monsters, and casts random valid spell zones nearby', () => {
  assert.equal(isValidPressureTrapKind('spell_mage'), true);
  assert.equal(isDeployablePressureTrapKind('spell_mage'), false);
  assert.equal(isDeployablePressureTrapKind('snare_vines'), true);

  // Bots never deploy spell_mage as an equipped trap
  const botDecision = shouldBotDeployEquippedTrap({
    trapKind: 'spell_mage',
    charges: 1,
    silenced: false,
    inDanger: false,
    spawnGraceActive: false,
    tileEmpty: true,
    tileOccupied: false,
    botGx: 3,
    botGy: 3,
    hostiles: [{ x: 4, y: 3 }],
    isRetreating: false,
    isCtfCarrier: false,
    currentDir: 'right',
    tiles: makeOpenGrid(10, 7),
  });
  assert.equal(botDecision.deploy, false);

  // Allied with monsters: true for spell_mage and conjured ephemeral spell zones
  const mageTrap: PressureTrap = {
    id: 'mage-1',
    floorLevel: 0,
    gx: 5,
    gy: 5,
    kind: 'spell_mage',
    mageSpellKind: 'silence_field',
    phase: 'armed',
    timerMs: 1200,
  };
  const conjuredTrap: PressureTrap = {
    id: 'mspell-1',
    floorLevel: 0,
    gx: 6,
    gy: 5,
    kind: 'silence_field',
    ephemeralFromMageId: 'mage-1',
    ephemeralTtlMs: 5000,
    mageAlliedToMonsters: true,
    phase: 'triggered',
    timerMs: 2400,
  };
  const neutralTrap: PressureTrap = {
    id: 'neutral-1',
    floorLevel: 0,
    gx: 3,
    gy: 3,
    kind: 'silence_field',
    phase: 'triggered',
    timerMs: 2400,
  };
  assert.equal(isTrapAlliedToMonsters(mageTrap), true);
  assert.equal(isTrapAlliedToMonsters(conjuredTrap), true);
  assert.equal(isTrapAlliedToMonsters(neutralTrap), false);

  // Mage initial spell validation & fallback
  assert.ok(MAGE_SPELL_KINDS.length >= 6);
  for (const sk of MAGE_SPELL_KINDS) {
    assert.equal(isValidMageSpellKind(sk), true);
    assert.equal(resolveMageSpellKind(sk), sk);
  }
  assert.equal(isValidMageSpellKind('spell_mage'), false);
  assert.equal(isValidMageSpellKind('swap_portal'), false);
  assert.equal(resolveMageSpellKind('spell_mage'), DEFAULT_MAGE_SPELL_KIND);
  assert.equal(resolveMageSpellKind(undefined), DEFAULT_MAGE_SPELL_KIND);

  // Random nearby cast tile picks open walkable tiles in [1..4] Manhattan distance and excludes mage tile/ineligible tiles
  const grid = makeOpenGrid(11, 11);
  grid[5][6] = TileType.WALL;
  for (let i = 0; i < 15; i++) {
    const picked = pickMageRandomCastTile({
      mageGx: 5,
      mageGy: 5,
      tiles: grid,
      isTileEligible: (x, y) => !(x === 4 && y === 5),
      minDistTiles: 1,
      maxDistTiles: 4,
      rng: () => (i * 0.067) % 1,
    });
    assert.ok(picked);
    assert.equal(grid[picked.y][picked.x], TileType.EMPTY);
    assert.equal(picked.x === 4 && picked.y === 5, false);
    const chebDist = Math.max(Math.abs(picked.x - 5), Math.abs(picked.y - 5));
    assert.ok(chebDist >= 1 && chebDist <= 4, `Expected Chebyshev cast distance in 1..4, got ${chebDist}`);
  }
});

test('stepSpellMageMotion wanders calmly while recharging/reading and halts during warning/triggered cast', () => {
  const tiles = makeOpenGrid(9, 7);
  tiles[3][4] = TileType.WALL;
  const mage: PressureTrap = {
    id: 'mage-walk',
    floorLevel: 0,
    gx: 3,
    gy: 3,
    x: 3.5 * TILE_SIZE,
    y: 3.5 * TILE_SIZE,
    dir: 'right',
    kind: 'spell_mage',
    mageSpellKind: 'fog_emitter',
    phase: 'cooldown',
    timerMs: 3600,
    decoyTurnMs: 1200,
    decoyPauseMs: 0,
  };

  // Blocked to the right by wall at (4,3) -> chooses another open direction instead of clipping wall
  stepSpellMageMotion({
    trap: mage,
    dtSec: 0.4,
    dtMs: 400,
    canStepTile: (nx, ny) => tiles[ny]?.[nx] === TileType.EMPTY,
    rng: () => 0.4,
  });
  assert.notEqual(mage.dir, 'right');
  assert.equal(tiles[mage.gy]?.[mage.gx], TileType.EMPTY);

  // Walks smoothly down while recharging/reading and advances walkCycle
  mage.dir = 'down';
  mage.decoyTurnMs = 1500;
  const startY = mage.y ?? 0;
  stepSpellMageMotion({
    trap: mage,
    dtSec: 0.5,
    dtMs: 500,
    canStepTile: (nx, ny) => tiles[ny]?.[nx] === TileType.EMPTY,
    rng: () => 0.6,
  });
  assert.ok((mage.y ?? 0) > startY);
  assert.equal(mage.decoyIsMoving, true);
  assert.ok((mage.decoyWalkCycle ?? 0) > 0);

  // Halts immediately when entering warning/casting phase
  mage.phase = 'warning';
  const castY = mage.y ?? 0;
  stepSpellMageMotion({
    trap: mage,
    dtSec: 0.25,
    dtMs: 250,
    canStepTile: (nx, ny) => tiles[ny]?.[nx] === TileType.EMPTY,
    rng: () => 0.6,
  });
  assert.equal(mage.y, castY);
  assert.equal(mage.decoyIsMoving, false);
});

test('spell_mage exposes distinct skin palettes, directional cast facing, variable cooldown, and full Bomberman anim states', () => {
  // All 8 valid mage spells have distinct robe palettes (including Frost vs Rift)
  const robeColors = new Set<string>();
  for (const kind of MAGE_SPELL_KINDS) {
    const pal = getMageSpellPalette(kind);
    assert.match(pal.robe, /^#[0-9a-f]{6}$/i);
    assert.match(pal.trim, /^#[0-9a-f]{6}$/i);
    assert.match(pal.orb, /^#[0-9a-f]{6}$/i);
    robeColors.add(pal.robe);
  }
  assert.equal(robeColors.size, MAGE_SPELL_KINDS.length);
  assert.notEqual(getMageSpellPalette('frost').robe, getMageSpellPalette('rift_portal').robe);

  // Cardinal facing toward random target tile
  assert.equal(computeMageCastDir(5, 5, 8, 5), 'right');
  assert.equal(computeMageCastDir(5, 5, 2, 5), 'left');
  assert.equal(computeMageCastDir(5, 5, 5, 9), 'down');
  assert.equal(computeMageCastDir(5, 5, 5, 1), 'up');

  // Variable cooldown jitter ±18%
  assert.equal(computeMageVariableCooldownMs(4000, () => 0), Math.round(4000 * 0.82));
  assert.equal(computeMageVariableCooldownMs(4000, () => 1), Math.round(4000 * 1.18));
  assert.equal(computeMageVariableCooldownMs(4000, () => 0.5), 4000);

  // Full animation state progression: walk -> telegraph -> cast -> recoil -> read -> dying -> dead
  const tiles = makeOpenGrid(9, 7);
  const mage: PressureTrap = {
    id: 'mage-anim',
    floorLevel: 0,
    gx: 4,
    gy: 3,
    x: 4.5 * TILE_SIZE,
    y: 3.5 * TILE_SIZE,
    dir: 'down',
    kind: 'spell_mage',
    mageSpellKind: 'rift_portal',
    phase: 'armed',
    timerMs: 2000,
    decoyTurnMs: 1200,
    decoyPauseMs: 0,
  };
  stepSpellMageMotion({ trap: mage, dtSec: 0.2, dtMs: 200, canStepTile: (x, y) => tiles[y]?.[x] === TileType.EMPTY, rng: () => 0.5 });
  assert.equal(mage.mageAnimState, 'walk');

  mage.phase = 'warning';
  mage.mageCastDir = 'left';
  stepSpellMageMotion({ trap: mage, dtSec: 0.1, dtMs: 100, canStepTile: () => true });
  assert.equal(mage.mageAnimState, 'telegraph');
  assert.equal(mage.dir, 'left');

  mage.phase = 'triggered';
  stepSpellMageMotion({ trap: mage, dtSec: 0.1, dtMs: 100, canStepTile: () => true });
  assert.equal(mage.mageAnimState, 'cast');

  mage.phase = 'cooldown';
  mage.mageAnimState = 'recoil';
  mage.mageAnimTimerMs = MAGE_RECOIL_ANIM_MS;
  stepSpellMageMotion({ trap: mage, dtSec: 0.1, dtMs: 100, canStepTile: () => true });
  assert.equal(mage.mageAnimState, 'recoil');
  stepSpellMageMotion({ trap: mage, dtSec: 0.25, dtMs: 250, canStepTile: () => true });
  assert.equal(mage.mageAnimState, 'read');

  mage.destroyed = true;
  mage.mageDeathTimerMs = MAGE_DEATH_ANIM_MS;
  stepSpellMageMotion({ trap: mage, dtSec: 0.05, dtMs: 50, canStepTile: () => true });
  assert.equal(mage.mageAnimState, 'dying');
  mage.mageDeathTimerMs = 0;
  stepSpellMageMotion({ trap: mage, dtSec: 0.05, dtMs: 50, canStepTile: () => true });
  assert.equal(mage.mageAnimState, 'dead');
});

test('getTrapDangerSet marks telegraphed spell_mage cast zones during warning without blocking approach while armed', () => {
  const tiles: TileType[][] = Array.from({ length: 7 }, () => Array(7).fill(TileType.EMPTY));
  tiles[3][4] = TileType.WALL;
  const mage: PressureTrap = {
    id: 'm_danger',
    floorLevel: 0,
    gx: 1,
    gy: 3,
    kind: 'spell_mage',
    phase: 'armed',
    timerMs: 900,
    hitEntityIds: new Set<string>(),
    magePendingTarget: { x: 3, y: 3 },
  };

  // Armed mage should not mark its own tile or target yet so bots can move in to bomb it
  const armedDanger = getTrapDangerSet([mage], 0, tiles);
  assert.equal(armedDanger.size, 0);

  // Warning telegraph marks pending target tile and walkable orthogonal neighbors, skipping walls
  mage.phase = 'warning';
  const warnDanger = getTrapDangerSet([mage], 0, tiles);
  assert.equal(warnDanger.has('3,3'), true);
  assert.equal(warnDanger.has('2,3'), true);
  assert.equal(warnDanger.has('3,2'), true);
  assert.equal(warnDanger.has('3,4'), true);
  assert.equal(warnDanger.has('4,3'), false, 'should skip wall neighbor');
  assert.equal(warnDanger.has('1,3'), false, 'should not block mage own tile');
});
