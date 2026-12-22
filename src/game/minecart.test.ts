import assert from 'node:assert/strict';
import test from 'node:test';
import { generateArcadeStage } from './dungeon';
import {
  applyDamageToMinecart,
  buildRailMap,
  chooseNextRailDir,
  createMinecartEntity,
  findNearbyBoardableMinecart,
  generateMinecartTrackNetwork,
  getBotMinecartInput,
  getMinecartObstacleTileKeys,
  getReservedRailCorridorKeys,
  railKey,
  resolveMinecartEnemyImpact,
  stepMinecartMovement,
} from './minecart';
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

      // Verify zero walls, zero destructible blocks, and zero trampolines on reserved corridors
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

test('Minecart steers through fork, launches off ramp across gap, and lands on elevated aerial platform', () => {
  const network = generateMinecartTrackNetwork({ width: 15, height: 15, isBoss: false });
  const railMap = buildRailMap(network.rails);
  const startRail = railMap.get(railKey(3, 4))!;
  const cart = createMinecartEntity('mc_test', startRail, 'down');

  // Verify fork at (3,5) lets rider steer right onto upper sky-bridge
  const forkRail = railMap.get(railKey(3, 5))!;
  const choice = chooseNextRailDir({
    rail: forkRail,
    currentDir: 'down',
    desiredDir: 'right',
    railMap,
  });
  assert.equal(choice.nextDir, 'right');

  let sawLaunch = false;
  let sawAirborne = false;
  let sawAerialElevation = false;
  let landed = false;

  for (let i = 0; i < 160; i++) {
    const step = stepMinecartMovement({
      cart,
      railMap,
      desiredDir: 'right',
      hasRider: true,
      dtMs: 16,
    });
    if (step.launched) sawLaunch = true;
    if (cart.isAirborne) sawAirborne = true;
    if (step.landed) landed = true;
    if (cart.elevation === 1 && !cart.isAirborne) {
      sawAerialElevation = true;
      break;
    }
  }

  assert.equal(sawLaunch, true, 'Cart should launch off inclined ramp at (5,5)');
  assert.equal(sawAirborne, true, 'Cart should enter airborne arc over gap (6,5)');
  assert.equal(landed, true, 'Cart should land cleanly on aerial viaduct');
  assert.equal(sawAerialElevation, true, 'Cart should reach elevation 1 on aerial deck (7,5)');
  assert.equal(cart.gx, 7);
  assert.equal(cart.gy, 5);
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
    targetTile: { x: 8, y: 5 },
    dangerTiles: new Set(),
  });
  assert.equal(steer.desiredDir, 'right');
  assert.equal(steer.shouldDismount, false);
});
