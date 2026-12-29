import assert from 'node:assert/strict';
import test from 'node:test';
import { generateArcadeStage } from './dungeon';
import {
  applyDamageToMinecart,
  buildRailMap,
  buildCustomMinecartTrackNetwork,
  chooseNextRailDir,
  createMinecartEntity,
  findNearbyBoardableMinecart,
  generateMinecartTrackNetwork,
  getBotMinecartInput,
  getEditorRailPorts,
  getMinecartObstacleTileKeys,
  getMinecartRamComboBonus,
  getRailSegmentAtPlayer,
  getReservedRailCorridorKeys,
  directionsToOrthoMask,
  MINECART_ARMOR_BREAK_SPEED_PX,
  MINECART_MOUNT_INITIAL_SPEED_PX,
  mountMinecartOnRail,
  pickInitialMinecartMountDir,
  railKey,
  resolveMinecartEnemyImpact,
  resolveMinecartVsMinecartBounce,
  resolveMinecartVsMinecartCrash,
  resolveRailVisualTile,
  shouldBotBoardMinecart,
  stepMinecartMovement,
} from './minecart';
import {
  ORTHO_DIR_E,
  ORTHO_DIR_N,
  ORTHO_DIR_S,
  ORTHO_DIR_W,
  resolveOrthoAutotile,
} from '../engine/orthogonalAutotileAtlas';
import { canOccupyTile, chooseEnemyDirection } from './rules';
import { EnemyEntity, TILE_SIZE, TileType } from './types';

test('Minecart track network is 100% connected with zero blocked tiles across generated stages', () => {
  for (const playerCount of [1, 2, 4]) {
    for (let level = 1; level <= 28; level++) {
      const stage = generateArcadeStage({
        seed: `track-test-${playerCount}-${level}`,
        level,
        playerCount,
      });
      const isBoss = level % 4 === 0;
      const network = generateMinecartTrackNetwork({
        width: stage.width,
        height: stage.height,
        isBoss,
        level,
      });
      const railMap = buildRailMap(network.rails);
      assert.ok(network.rails.length >= 28, `Level ${level} should have perimeter track`);

      if (stage.shape === 'rect') {
        // Rectangular stages reserve the full connected perimeter track loop cleanly
        const reserved = getReservedRailCorridorKeys(stage.width, stage.height, isBoss);
        for (const k of reserved) {
          const [gx, gy] = k.split(',').map(Number);
          assert.equal(
            gx % 2 === 0 && gy % 2 === 0,
            false,
            `Even-sized perimeter routes must not reserve classic pillar tile (${gx},${gy})`
          );
          assert.equal(
            stage.tiles[gy][gx],
            TileType.EMPTY,
            `Reserved rail/gap tile (${gx},${gy}) on level ${level} must be EMPTY`
          );
        }
        const trampSet = new Set(stage.trampolines.map((t) => railKey(t.gx, t.gy)));
        for (const r of network.rails) {
          assert.equal(trampSet.has(railKey(r.gx, r.gy)), false, 'Trampoline must never overlap rail');
        }
      } else {
        // Non-rectangular void-carved stages skip conflicting outer perimeter rail rings cleanly
        assert.equal(stage.rails?.length ?? 0, 0, `Shaped level ${level} (${stage.shape}) should omit perimeter rail ring`);
      }

      // BFS reachability along rail connections + ramp jumps must cover 100% of rail segments
      const start = network.rails[0];
      const visited = new Set<string>([railKey(start.gx, start.gy)]);
      const queue = [start];
      const vecs = { up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0] } as const;
      while (queue.length > 0) {
        const cur = queue.shift()!;
        for (const dir of cur.connections) {
          const [dx, dy] = vecs[dir];
          const adj = railMap.get(railKey(cur.gx + dx, cur.gy + dy));
          if (adj && !visited.has(railKey(adj.gx, adj.gy))) {
            visited.add(railKey(adj.gx, adj.gy));
            queue.push(adj);
          }
          const jump = railMap.get(railKey(cur.gx + dx * 2, cur.gy + dy * 2));
          if (!adj && jump && !visited.has(railKey(jump.gx, jump.gy))) {
            visited.add(railKey(jump.gx, jump.gy));
            queue.push(jump);
          }
        }
      }
      assert.equal(
        visited.size,
        network.rails.length,
        `All rail segments must form a single connected network on level ${level}`
      );
    }
  }
});

test('generated minecart network contains only flat rails',()=>{
 const network=generateMinecartTrackNetwork({width:30,height:26,isBoss:false});
 assert.ok(network.rails.length>0);assert.equal(network.rails.some(r=>r.kind==='ramp'||r.kind==='aerial'),false);
 assert.equal(network.rails.every(r=>r.elevation===0),true);assert.equal(network.gapTiles.length,1);
});
test('minecart preserves jump arc over a connected gap without a ramp tile',()=>{
 const floor=Array.from({length:12},()=>Array.from({length:12},()=>TileType.EMPTY));
 const network=buildCustomMinecartTrackNetwork([{gx:3,gy:5,kind:'straight',rotation:1},{gx:5,gy:5,kind:'straight',rotation:1}],floor);
 const isolated=buildCustomMinecartTrackNetwork([{gx:7,gy:7,kind:'straight',rotation:1}],floor);
 assert.equal(isolated.spawnRails.length,0);
 const standard=generateMinecartTrackNetwork({width:30,height:26,isBoss:false});
 const gap=standard.gapTiles[0],standardRails=buildRailMap(standard.rails);
 const standardCart=createMinecartEntity('mc_default_gap',standardRails.get(railKey(gap.x-1,gap.y))!,'right');
 let standardLaunched=false,standardAirborne=false,standardLanded=false;
 for(let i=0;i<160;i++){const step=stepMinecartMovement({cart:standardCart,railMap:standardRails,desiredDir:'right',hasRider:true,dtMs:16});standardLaunched||=step.launched;standardAirborne||=standardCart.isAirborne;standardLanded||=step.landed;if(standardLanded)break;}
 assert.equal(standardLaunched,true);assert.equal(standardAirborne,true);assert.equal(standardLanded,true);
 const railMap=buildRailMap(network.rails),cart=createMinecartEntity('mc_gap',network.spawnRails[0],'right');
 assert.deepEqual(network.gapTiles,[{x:4,y:5}]);
 let launched=false,airborne=false,landed=false;
 for(let i=0;i<160;i++){const step=stepMinecartMovement({cart,railMap,desiredDir:'right',hasRider:true,dtMs:16});launched||=step.launched;airborne||=cart.isAirborne;landed||=step.landed;if(landed)break;}
 assert.equal(launched,true);assert.equal(airborne,true);assert.equal(landed,true);assert.equal(cart.elevation,0);
});

test('minecarts cannot be boarded across independent boards', () => {
  const network = generateMinecartTrackNetwork({ width: 15, height: 15, isBoss: false });
  const railMap = buildRailMap(network.rails);
  const cart = createMinecartEntity('mc_board_isolation', railMap.get(railKey(4, 3))!, 'right');
  const playerNearCart = {
    playerX: cart.x,
    playerY: cart.y,
    playerWidth: cart.width,
    playerHeight: cart.height,
    minecarts: [cart],
  };

  assert.equal(
    findNearbyBoardableMinecart({ ...playerNearCart, floorLevel: 1 }),
    null,
    'A player on the secondary board must not board a cart from the main board'
  );
  assert.equal(
    findNearbyBoardableMinecart({ ...playerNearCart, floorLevel: 0 })?.id,
    cart.id
  );

  cart.floorLevel = 1;
  assert.equal(
    findNearbyBoardableMinecart({ ...playerNearCart, floorLevel: 0 }),
    null,
    'A player on the main board must not board a cart owned by the secondary board'
  );
  assert.equal(
    findNearbyBoardableMinecart({ ...playerNearCart, floorLevel: 1 })?.id,
    cart.id
  );

  assert.equal(getMinecartObstacleTileKeys([cart], 0).has('4,3'), false);
  assert.equal(getMinecartObstacleTileKeys([cart], 1).has('4,3'), true);
});

test('Ground minecart acts as a solid wall for enemies while elevated/airborne carts do not block floor', () => {
  const stage = generateArcadeStage({ seed: 'wall-test', level: 1, playerCount: 1 });
  const network = generateMinecartTrackNetwork({ width: 15, height: 15, isBoss: false });
  const railMap = buildRailMap(network.rails);
  const rail = railMap.get(railKey(4, 3))!;
  const cart = createMinecartEntity('mc_wall', rail, 'right');

  const blocked = getMinecartObstacleTileKeys([cart]);
  assert.equal(blocked.has('4,3'), true);
  assert.equal(canOccupyTile(stage.tiles, 4, 3, { canFly: false, blockedTileKeys: blocked }), false);

  const enemy: EnemyEntity = {
    id: 'e1',
    type: 'ARANA',
    behavior: 'patroller',
    name: 'Araña',
    x: 3 * TILE_SIZE + 8,
    y: 3 * TILE_SIZE + 8,
    width: 32,
    height: 32,
    dir: 'right',
    speed: 1,
    hp: 1,
    maxHp: 1,
    canFly: false,
    turnCommitMs: 0,
    hitFlashMs: 0,
    stunTimerMs: 0,
    koTimerMs: 0,
    dying: false,
    recentTiles: [],
    walkCycle: 0,
  };
  const nextDir = chooseEnemyDirection(enemy, stage.tiles, [], null, () => 0.1, {
    blockedTileKeys: blocked,
  });
  assert.notEqual(nextDir, 'right', 'Enemy must treat ground minecart tile (4,3) as a solid wall');

  // Elevated cart leaves ground underneath passable
  cart.elevation = 1;
  assert.equal(getMinecartObstacleTileKeys([cart]).has('4,3'), false);
});

test('Minecart is destructible (3 HP -> 0 HP) and applies 2-HP enemy K.O. + rider damage rule', () => {
  const network = generateMinecartTrackNetwork({ width: 15, height: 15, isBoss: false });
  const railMap = buildRailMap(network.rails);
  const cart = createMinecartEntity('mc_hp', railMap.get(railKey(4, 3))!, 'right', 3);
  cart.riderPlayerId = 'p1';

  const d1 = applyDamageToMinecart(cart, 1);
  assert.equal(d1.destroyed, false);
  assert.equal(cart.hp, 2);

  const d2 = applyDamageToMinecart(cart, 1);
  assert.equal(d2.destroyed, false);
  assert.equal(cart.hp, 1);

  const d3 = applyDamageToMinecart(cart, 1);
  assert.equal(d3.destroyed, true);
  assert.equal(d3.prevRiderId, 'p1');
  assert.equal(cart.riderPlayerId, null);

  // Enemy collision rules
  const hit1Hp = resolveMinecartEnemyImpact(1, false);
  assert.equal(hit1Hp.enemyKilled, true);
  assert.equal(hit1Hp.riderDamage, 0);
  assert.equal(hit1Hp.shouldRecoil, false);

  const hit2Hp = resolveMinecartEnemyImpact(2, false);
  assert.equal(hit2Hp.enemyDamage, 2);
  assert.equal(hit2Hp.enemyKilled, true);
  assert.equal(hit2Hp.riderDamage, 1);
  assert.equal(hit2Hp.shouldRecoil, true);

  // Bot input dismounts when adjacent to safe target or steers toward target
  const botCart = createMinecartEntity('mc_bot', railMap.get(railKey(3, 5))!, 'down', 3);
  const steer = getBotMinecartInput({
    cart: botCart,
    railMap,
    targetTile: { x: 3, y: 8 },
    dangerTiles: new Set(),
  });
  assert.equal(steer.desiredDir, 'down');
  assert.equal(steer.shouldDismount, false);
});

test('getEditorRailPorts aligns fork rotations with editor glyphs and railDirectionsToEditorPiece', () => {
  assert.deepEqual(getEditorRailPorts({ gx: 5, gy: 5, kind: 'fork', rotation: 0 }), ['down', 'left', 'right']);
  assert.deepEqual(getEditorRailPorts({ gx: 5, gy: 5, kind: 'fork', rotation: 1 }), ['left', 'up', 'down']);
  assert.deepEqual(getEditorRailPorts({ gx: 5, gy: 5, kind: 'fork', rotation: 2 }), ['up', 'right', 'left']);
  assert.deepEqual(getEditorRailPorts({ gx: 5, gy: 5, kind: 'fork', rotation: 3 }), ['right', 'down', 'up']);
});

test('resolveRailVisualTile maps straight, curve, T-fork, cross, and dead-end rails onto real pathRail_* sprites', () => {
  const cases = [
    { mask: ORTHO_DIR_E | ORTHO_DIR_W, rail: { gx: 2, gy: 3, kind: 'straight' as const, connections: ['left', 'right'] as const, elevation: 0 as const } },
    { mask: ORTHO_DIR_N | ORTHO_DIR_S, rail: { gx: 2, gy: 3, kind: 'straight' as const, connections: ['up', 'down'] as const, elevation: 0 as const } },
    { mask: ORTHO_DIR_E | ORTHO_DIR_S, rail: { gx: 3, gy: 3, kind: 'curve' as const, connections: ['right', 'down'] as const, elevation: 0 as const } },
    { mask: ORTHO_DIR_E | ORTHO_DIR_S | ORTHO_DIR_W, rail: { gx: 4, gy: 3, kind: 'fork' as const, connections: ['right', 'down', 'left'] as const, elevation: 0 as const } },
    { mask: ORTHO_DIR_N | ORTHO_DIR_E | ORTHO_DIR_S | ORTHO_DIR_W, rail: { gx: 5, gy: 3, kind: 'fork' as const, connections: ['up', 'right', 'down', 'left'] as const, elevation: 0 as const } },
    { mask: ORTHO_DIR_W, rail: { gx: 6, gy: 3, kind: 'straight' as const, connections: ['left'] as const, elevation: 0 as const } },
  ];

  for (const c of cases) {
    assert.equal(directionsToOrthoMask(c.rail.connections), c.mask);
    const visual = resolveRailVisualTile(c.rail);
    const expected = resolveOrthoAutotile('rail', c.mask, c.rail.gx, c.rail.gy);
    assert.equal(visual.key.startsWith('pathRail_'), true, `expected pathRail_* key, got ${visual.key}`);
    assert.deepEqual(visual, expected);
  }

  // Linked/jump connections override base ports for visual fidelity on custom tracks
  const jumpRail = resolveRailVisualTile({
    gx: 3,
    gy: 5,
    kind: 'straight',
    connections: ['left', 'right'],
    linkedConnections: ['left'],
    jumpConnections: ['right'],
    elevation: 0,
  });
  assert.deepEqual(jumpRail, resolveOrthoAutotile('rail', ORTHO_DIR_E | ORTHO_DIR_W, 3, 5));
});

test('buildCustomMinecartTrackNetwork promotes 4-way fork crossings to all 4 directions', () => {
  const floor = Array.from({ length: 12 }, () => Array.from({ length: 12 }, () => TileType.EMPTY));
  const network = buildCustomMinecartTrackNetwork(
    [
      { gx: 4, gy: 5, kind: 'fork', rotation: 0 },
      { gx: 4, gy: 4, kind: 'straight', rotation: 0 },
      { gx: 4, gy: 6, kind: 'straight', rotation: 0 },
      { gx: 3, gy: 5, kind: 'straight', rotation: 1 },
      { gx: 5, gy: 5, kind: 'boost', rotation: 1 },
    ],
    floor
  );
  const center = network.rails.find((r) => r.gx === 4 && r.gy === 5)!;
  assert.deepEqual([...(center.linkedConnections ?? [])].sort(), ['down', 'left', 'right', 'up']);
  const visual = resolveRailVisualTile(center);
  assert.ok(visual.key === 'pathRail_7' || visual.key === 'pathRail_8');
});

test('high-speed minecart shatters 2-HP armor, boosts boss damage, escalates combo bonus, bounces cart-vs-cart, and emits boost bursts', () => {
  // Low speed keeps original recoil vs 2-HP armored enemy
  const slow2Hp = resolveMinecartEnemyImpact(2, false, 160);
  assert.equal(slow2Hp.enemyKilled, true);
  assert.equal(slow2Hp.riderDamage, 1);
  assert.equal(slow2Hp.shouldRecoil, true);
  assert.equal(slow2Hp.armorBreak, false);

  // High speed (>= 285 px/s) shatters 2-HP armor cleanly with zero rider damage or recoil
  const fast2Hp = resolveMinecartEnemyImpact(2, false, MINECART_ARMOR_BREAK_SPEED_PX);
  assert.equal(fast2Hp.enemyDamage, 2);
  assert.equal(fast2Hp.enemyKilled, true);
  assert.equal(fast2Hp.riderDamage, 0);
  assert.equal(fast2Hp.shouldRecoil, false);
  assert.equal(fast2Hp.armorBreak, true);

  // High-speed ram vs mini-boss deals 3 damage instead of 2
  const slowBoss = resolveMinecartEnemyImpact(5, true, 120);
  const fastBoss = resolveMinecartEnemyImpact(5, true, MINECART_ARMOR_BREAK_SPEED_PX + 20);
  assert.equal(slowBoss.enemyDamage, 2);
  assert.equal(fastBoss.enemyDamage, 3);
  assert.equal(fastBoss.armorBreak, true);

  // Ram combo bonus clamps cleanly to 1..5 -> 100..500
  assert.equal(getMinecartRamComboBonus(0), 100);
  assert.equal(getMinecartRamComboBonus(1), 100);
  assert.equal(getMinecartRamComboBonus(3), 300);
  assert.equal(getMinecartRamComboBonus(9), 500);

  // Cart-vs-cart bounce reverses & separates moving carts on same floor, ignores airborne/different-floor/idle
  const floor = Array.from({ length: 10 }, () => Array.from({ length: 10 }, () => TileType.EMPTY));
  const net = buildCustomMinecartTrackNetwork(
    [
      { gx: 2, gy: 4, kind: 'straight', rotation: 1 },
      { gx: 3, gy: 4, kind: 'boost', rotation: 1 },
      { gx: 4, gy: 4, kind: 'straight', rotation: 1 },
      { gx: 5, gy: 4, kind: 'straight', rotation: 1 },
    ],
    floor
  );
  const rMap = buildRailMap(net.rails);
  const cartA = createMinecartEntity('a', rMap.get(railKey(3, 4))!, 'right');
  const cartB = createMinecartEntity('b', rMap.get(railKey(3, 4))!, 'left');
  cartA.speedPxPerSec = 200;
  cartB.speedPxPerSec = 200;
  cartB.x += 6;
  assert.equal(resolveMinecartVsMinecartBounce(cartA, cartB), true);
  assert.equal(cartA.dir, 'left');
  assert.equal(cartB.dir, 'right');

  // Airborne / different-floor / both-idle do not bounce
  cartB.isAirborne = true;
  assert.equal(resolveMinecartVsMinecartBounce(cartA, cartB), false);
  cartB.isAirborne = false;
  cartB.floorLevel = 1;
  assert.equal(resolveMinecartVsMinecartBounce(cartA, cartB), false);
  cartB.floorLevel = 0;
  cartA.speedPxPerSec = 0;
  cartB.speedPxPerSec = 0;
  assert.equal(resolveMinecartVsMinecartBounce(cartA, cartB), false);

  // Cart-vs-cart crash breaks both carts & clears riders to prevent infinite bounces
  const crashA = createMinecartEntity('ca', rMap.get(railKey(3, 4))!, 'right');
  const crashB = createMinecartEntity('cb', rMap.get(railKey(3, 4))!, 'left');
  crashA.riderPlayerId = 'p1';
  crashB.riderPlayerId = 'p2';
  crashA.speedPxPerSec = 180;
  crashB.speedPxPerSec = 180;
  crashB.x += 6;
  crashB.isAirborne = true;
  assert.equal(resolveMinecartVsMinecartCrash(crashA, crashB), null);
  crashB.isAirborne = false;
  crashB.floorLevel = 1;
  assert.equal(resolveMinecartVsMinecartCrash(crashA, crashB), null);
  crashB.floorLevel = 0;
  const crashRes = resolveMinecartVsMinecartCrash(crashA, crashB);
  assert.ok(crashRes);
  assert.equal(crashRes.crashed, true);
  assert.equal(crashRes.prevRiderAId, 'p1');
  assert.equal(crashRes.prevRiderBId, 'p2');
  assert.equal(crashA.hp, 0);
  assert.equal(crashB.hp, 0);
  assert.equal(crashA.riderPlayerId, null);
  assert.equal(crashB.riderPlayerId, null);
  assert.equal(crashA.speedPxPerSec, 0);
  assert.equal(crashB.speedPxPerSec, 0);
  assert.equal(resolveMinecartVsMinecartCrash(crashA, crashB), null);

  // Boost pad emits burst and pushes speed past normal max (and overspeed persists across frames)
  const booster = createMinecartEntity('boost', rMap.get(railKey(2, 4))!, 'right');
  booster.speedPxPerSec = booster.maxSpeedPxPerSec;
  let burstSeen = false;
  for (let i = 0; i < 60; i++) {
    const res = stepMinecartMovement({ cart: booster, railMap: rMap, desiredDir: 'right', hasRider: true, dtMs: 16 });
    if (res.emittedBoostBurst) {
      burstSeen = true;
      break;
    }
  }
  assert.equal(burstSeen, true);
  assert.ok(booster.speedPxPerSec >= MINECART_ARMOR_BREAK_SPEED_PX);
  for (let i = 0; i < 10; i++) {
    stepMinecartMovement({ cart: booster, railMap: rMap, desiredDir: 'right', hasRider: true, dtMs: 16 });
  }
  assert.ok(booster.speedPxPerSec > booster.maxSpeedPxPerSec);
});

test('minecart mount helpers only activate on ground-level rails and orient toward player facing dir', () => {
  const network = generateMinecartTrackNetwork({ width: 15, height: 15, isBoss: false });
  const railMap = buildRailMap(network.rails);
  const horizontalRail = railMap.get(railKey(4, 3))!;
  assert.ok(horizontalRail);

  // Off-rail player returns null
  assert.equal(
    getRailSegmentAtPlayer({
      playerX: 1 * TILE_SIZE,
      playerY: 1 * TILE_SIZE,
      playerWidth: 32,
      playerHeight: 32,
      railMap,
      floorLevel: 0,
    }),
    null
  );

  // Secondary floor level returns null even directly over rail coordinates
  assert.equal(
    getRailSegmentAtPlayer({
      playerX: horizontalRail.gx * TILE_SIZE,
      playerY: horizontalRail.gy * TILE_SIZE,
      playerWidth: 32,
      playerHeight: 32,
      railMap,
      floorLevel: 1,
    }),
    null
  );

  // Standing on ground-level rail returns the matching RailSegment
  const found = getRailSegmentAtPlayer({
    playerX: horizontalRail.gx * TILE_SIZE + 4,
    playerY: horizontalRail.gy * TILE_SIZE + 4,
    playerWidth: 32,
    playerHeight: 32,
    railMap,
    floorLevel: 0,
  });
  assert.equal(found?.gx, horizontalRail.gx);
  assert.equal(found?.gy, horizontalRail.gy);

  // Direction prefers valid facing direction and falls back cleanly on perpendicular facing
  assert.equal(pickInitialMinecartMountDir(horizontalRail, 'left'), 'left');
  assert.equal(pickInitialMinecartMountDir(horizontalRail, 'right'), 'right');
  const fallbackDir = pickInitialMinecartMountDir(horizontalRail, 'up');
  assert.ok(fallbackDir === 'left' || fallbackDir === 'right');

  // Mounted cart is immediately assigned to the rider and starts rolling
  const mounted = mountMinecartOnRail({
    id: 'mc_mount_1',
    playerId: 'p1',
    rail: horizontalRail,
    facingDir: 'left',
  });
  assert.equal(mounted.riderPlayerId, 'p1');
  assert.equal(mounted.dir, 'left');
  assert.equal(mounted.gx, horizontalRail.gx);
  assert.equal(mounted.gy, horizontalRail.gy);
  assert.equal(mounted.speedPxPerSec, MINECART_MOUNT_INITIAL_SPEED_PX);
  assert.equal(mounted.floorLevel, 0);
});

test('bot minecart AI rejects rescue boarding and exits immediately on forced rescue, oscillation loops, stalls, or diverging tracks', () => {
  const floor = Array.from({ length: 14 }, () => Array.from({ length: 14 }, () => TileType.EMPTY));
  const net = buildCustomMinecartTrackNetwork(
    [
      { gx: 2, gy: 5, kind: 'straight', rotation: 1 },
      { gx: 3, gy: 5, kind: 'straight', rotation: 1 },
      { gx: 4, gy: 5, kind: 'straight', rotation: 1 },
      { gx: 5, gy: 5, kind: 'straight', rotation: 1 },
      { gx: 6, gy: 5, kind: 'straight', rotation: 1 },
    ],
    floor
  );
  const rMap = buildRailMap(net.rails);
  const startRail = rMap.get(railKey(2, 5))!;

  // Never board a minecart when rescuing a downed ally or when targetKind === 'rescue'
  assert.equal(
    shouldBotBoardMinecart({
      rail: startRail,
      railMap: rMap,
      targetTile: { x: 10, y: 5 },
      targetKind: 'hostile',
      hasDownedAlly: true,
    }),
    false
  );
  assert.equal(
    shouldBotBoardMinecart({
      rail: startRail,
      railMap: rMap,
      targetTile: { x: 10, y: 5 },
      targetKind: 'rescue',
      hasDownedAlly: false,
    }),
    false
  );
  // Board when track actually brings bot closer to distant hostile
  assert.equal(
    shouldBotBoardMinecart({
      rail: startRail,
      railMap: rMap,
      targetTile: { x: 10, y: 5 },
      targetKind: 'hostile',
      hasDownedAlly: false,
    }),
    true
  );

  // Rejects boarding when rail runs away from target
  assert.equal(
    shouldBotBoardMinecart({
      rail: rMap.get(railKey(6, 5))!,
      railMap: rMap,
      targetTile: { x: 11, y: 5 },
      targetKind: 'hostile',
      hasDownedAlly: false,
    }),
    false
  );

  const botCart = createMinecartEntity('mc_loop', rMap.get(railKey(3, 5))!, 'right', 3);
  botCart.speedPxPerSec = 130;

  // Forced rescue exit dismounts immediately on safe ground
  const rescueExit = getBotMinecartInput({
    cart: botCart,
    railMap: rMap,
    targetTile: { x: 10, y: 8 },
    dangerTiles: new Set(),
    forceDismount: true,
    dtMs: 16,
  });
  assert.equal(rescueExit.shouldDismount, true);
  assert.equal(rescueExit.exitReason, 'forced');

  // Oscillation loop (A -> B -> A) immediately triggers fast dismount
  const rideProgress = {
    elapsedMs: 400,
    bestDist: 6,
    stallMs: 200,
    recentTiles: [railKey(3, 5), railKey(4, 5), railKey(3, 5)],
  };
  const loopExit = getBotMinecartInput({
    cart: botCart,
    railMap: rMap,
    targetTile: { x: 10, y: 5 },
    dangerTiles: new Set(),
    dtMs: 16,
    rideProgress,
  });
  assert.equal(loopExit.shouldDismount, true);
  assert.equal(loopExit.exitReason, 'loop');

  // Stalled ride (> 1350ms without progress) exits cleanly
  const stallProgress = {
    elapsedMs: 1600,
    bestDist: 7,
    stallMs: 1400,
    recentTiles: [railKey(3, 5)],
  };
  const stallExit = getBotMinecartInput({
    cart: botCart,
    railMap: rMap,
    targetTile: { x: 10, y: 5 },
    dangerTiles: new Set(),
    dtMs: 16,
    rideProgress: stallProgress,
  });
  assert.equal(stallExit.shouldDismount, true);
  assert.equal(stallExit.exitReason, 'stall');

  // Diverging rail near target (dist <= 6 and moving away from bestDist) dismounts to walk directly
  const divCart = createMinecartEntity('mc_div', rMap.get(railKey(6, 5))!, 'right', 3);
  divCart.speedPxPerSec = 140;
  const divExit = getBotMinecartInput({
    cart: divCart,
    railMap: rMap,
    targetTile: { x: 8, y: 7 },
    dangerTiles: new Set(),
    dtMs: 16,
    rideProgress: { elapsedMs: 700, bestDist: 2, stallMs: 100, recentTiles: [railKey(5, 5)] },
  });
  assert.equal(divExit.shouldDismount, true);
  assert.equal(divExit.exitReason, 'diverging');
});
