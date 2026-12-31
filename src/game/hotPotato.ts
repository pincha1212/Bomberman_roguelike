import { Direction, MatchStanding, PlayerState, TILE_SIZE, TileType } from './types';

const DIR_VECTOR: Record<Direction, { dx: number; dy: number }> = {
  up: { dx: 0, dy: -1 },
  down: { dx: 0, dy: 1 },
  left: { dx: -1, dy: 0 },
  right: { dx: 1, dy: 0 },
};

export const HOT_POTATO_MAP_WIDTH = 19;
export const HOT_POTATO_MAP_HEIGHT = 15;
export const HOT_POTATO_STARTING_LIVES = 2;
export const HOT_POTATO_THROW_TILES = 4;
export const HOT_POTATO_BLAST_RANGE_TILES = 2;
export const HOT_POTATO_HIT_RADIUS_PX = 28;
export const HOT_POTATO_RECOVER_RADIUS_PX = 30;
export const HOT_POTATO_LOCKOUT_MS = 200;
export const HOT_POTATO_RECOVER_COOLDOWN_MS = 220;
export const HOT_POTATO_ROUND_BREAK_MS = 1750;
export const HOT_POTATO_BASE_SPEED = 2.95;
export const HOT_POTATO_CARRIER_SPEED = 3.22;

const HOT_POTATO_FUSE_SCHEDULE_MS = [14000, 12500, 11000, 9800];

export type HotPotatoPhase = 'playing' | 'round_break' | 'gameover';
export type HotPotatoBombStatus = 'carried' | 'thrown' | 'dropped';

export interface HotPotatoMatchState {
  round: number;
  phase: HotPotatoPhase;
  roundBreakMs: number;
  bombStatus: HotPotatoBombStatus;
  ownerId: string;
  lastThrowerId: string | null;
  fuseMs: number;
  fuseTotalMs: number;
  throwLockoutMs: number;
  recoverCooldownMs: number;
  bombId: string | null;
  droppedGx: number;
  droppedGy: number;
  droppedPx: number;
  droppedPy: number;
  lastBlastOwnerId: string | null;
  lastBlastOwnerName: string | null;
  lastBlastEliminated: boolean;
  totalPasses: number;
  totalMisses: number;
  totalRecoveries: number;
}

export interface HotPotatoArenaData {
  width: number;
  height: number;
  tiles: TileType[][];
  spawnPoints: Array<{ x: number; y: number }>;
}

export function getHotPotatoRoundFuseMs(round: number): number {
  const idx = Math.max(0, Math.min(HOT_POTATO_FUSE_SCHEDULE_MS.length - 1, round - 1));
  return HOT_POTATO_FUSE_SCHEDULE_MS[idx];
}

export function createInitialHotPotatoState(
  firstOwnerId: string,
  round = 1
): HotPotatoMatchState {
  const fuseTotalMs = getHotPotatoRoundFuseMs(round);
  return {
    round,
    phase: 'playing',
    roundBreakMs: 0,
    bombStatus: 'carried',
    ownerId: firstOwnerId,
    lastThrowerId: null,
    fuseMs: fuseTotalMs,
    fuseTotalMs,
    throwLockoutMs: HOT_POTATO_LOCKOUT_MS,
    recoverCooldownMs: 0,
    bombId: null,
    droppedGx: Math.floor(HOT_POTATO_MAP_WIDTH / 2),
    droppedGy: Math.floor(HOT_POTATO_MAP_HEIGHT / 2),
    droppedPx: (Math.floor(HOT_POTATO_MAP_WIDTH / 2) + 0.5) * TILE_SIZE,
    droppedPy: (Math.floor(HOT_POTATO_MAP_HEIGHT / 2) + 0.5) * TILE_SIZE,
    lastBlastOwnerId: null,
    lastBlastOwnerName: null,
    lastBlastEliminated: false,
    totalPasses: 0,
    totalMisses: 0,
    totalRecoveries: 0,
  };
}

/**
 * Builds a classic Bomberman 19x15 arena with the full alternating stone pillar
 * checkerboard (`x % 2 === 0 && y % 2 === 0`), crisp 1-tile-wide throw corridors,
 * balanced wall-to-floor proportions, and zero destructible blocks.
 */
export function buildHotPotatoArena(_seed: string): HotPotatoArenaData {
  const width = HOT_POTATO_MAP_WIDTH;
  const height = HOT_POTATO_MAP_HEIGHT;
  const tiles: TileType[][] = Array.from({ length: height }, (_, y) =>
    Array.from({ length: width }, (_, x) => {
      if (x === 0 || y === 0 || x === width - 1 || y === height - 1) {
        return TileType.WALL;
      }
      if (x % 2 === 0 && y % 2 === 0) {
        return TileType.WALL;
      }
      return TileType.EMPTY;
    })
  );

  const spawnPoints = [
    { x: 1, y: 1 },
    { x: width - 2, y: 1 },
    { x: 1, y: height - 2 },
    { x: width - 2, y: height - 2 },
  ];

  // Guarantee all 4 corner spawns remain open
  for (const sp of spawnPoints) {
    tiles[sp.y][sp.x] = TileType.EMPTY;
  }

  return { width, height, tiles, spawnPoints };
}

export interface HotPotatoThrowTrajectory {
  pathTiles: Array<{ x: number; y: number }>;
  landingGx: number;
  landingGy: number;
  distanceTiles: number;
}

/**
 * Computes the straight cardinal throw path up to maxTiles (default 4),
 * stopping cleanly on the last walkable tile before any WALL.
 */
export function computeHotPotatoThrowTrajectory(
  tiles: TileType[][],
  originGx: number,
  originGy: number,
  dir: Direction,
  maxTiles = HOT_POTATO_THROW_TILES
): HotPotatoThrowTrajectory {
  const vec = DIR_VECTOR[dir];
  const pathTiles: Array<{ x: number; y: number }> = [];
  let lastGx = originGx;
  let lastGy = originGy;

  for (let step = 1; step <= maxTiles; step++) {
    const nx = originGx + vec.dx * step;
    const ny = originGy + vec.dy * step;
    const row = tiles[ny];
    if (!row || row[nx] !== TileType.EMPTY) break;
    pathTiles.push({ x: nx, y: ny });
    lastGx = nx;
    lastGy = ny;
  }

  return {
    pathTiles,
    landingGx: lastGx,
    landingGy: lastGy,
    distanceTiles: pathTiles.length,
  };
}

/**
 * Finds whether the flying Hot Potato directly strikes an alive rival.
 * Self-hits and dead/invulnerable targets are ignored.
 * No contact transfer happens outside of direct flight hits.
 */
export function findHotPotatoFlightHit(params: {
  bombPx: number;
  bombPy: number;
  ownerId: string;
  players: PlayerState[];
  hitRadiusPx?: number;
  landingTile?: { gx: number; gy: number } | null;
}): PlayerState | null {
  const radius = params.hitRadiusPx ?? HOT_POTATO_HIT_RADIUS_PX;
  let bestTarget: PlayerState | null = null;
  let bestDist = Number.POSITIVE_INFINITY;

  for (const p of params.players) {
    if (!p.id || p.id === params.ownerId) continue;
    if (p.isDead || p.isDowned || p.isInvincible || p.isJumping) continue;

    const cx = p.x + p.width / 2;
    const cy = p.y + p.height / 2;
    const dist = Math.hypot(cx - params.bombPx, cy - params.bombPy);

    const pgx = Math.floor(cx / TILE_SIZE);
    const pgy = Math.floor(cy / TILE_SIZE);
    const onLandingTile =
      Boolean(params.landingTile) &&
      pgx === params.landingTile!.gx &&
      pgy === params.landingTile!.gy;

    if (dist <= radius || onLandingTile) {
      if (dist < bestDist) {
        bestDist = dist;
        bestTarget = p;
      }
    }
  }

  return bestTarget;
}

/**
 * Computes the classic Bomberman `+` explosion cells extending up to `range`
 * tiles from (originGx, originGy), stopping cleanly at solid WALL tiles.
 */
export function computeHotPotatoBlastCells(
  tiles: TileType[][],
  originGx: number,
  originGy: number,
  range = HOT_POTATO_BLAST_RANGE_TILES
): Array<{ gx: number; gy: number; isCenter: boolean; dir?: Direction; isTip?: boolean }> {
  const cells: Array<{ gx: number; gy: number; isCenter: boolean; dir?: Direction; isTip?: boolean }> = [
    { gx: originGx, gy: originGy, isCenter: true },
  ];
  for (const dir of ['up', 'down', 'left', 'right'] as Direction[]) {
    const v = DIR_VECTOR[dir];
    for (let step = 1; step <= range; step++) {
      const tx = originGx + v.dx * step;
      const ty = originGy + v.dy * step;
      if (tiles[ty]?.[tx] !== TileType.EMPTY) break;
      const nextWalkable =
        step < range && tiles[ty + v.dy]?.[tx + v.dx] === TileType.EMPTY;
      cells.push({
        gx: tx,
        gy: ty,
        isCenter: false,
        dir,
        isTip: !nextWalkable,
      });
    }
  }
  return cells;
}

/**
 * Checks whether an alive rival is caught inside the Hot Potato's `+` explosion
 * range around (originGx, originGy). Stops cleanly at walls; ignores owner, dead,
 * downed, invincible, and jumping players.
 */
export function findHotPotatoBlastRangeHit(params: {
  tiles: TileType[][];
  originGx: number;
  originGy: number;
  ownerId: string;
  players: PlayerState[];
  range?: number;
}): { target: PlayerState; cells: Array<{ gx: number; gy: number; isCenter: boolean; dir?: Direction; isTip?: boolean }> } | null {
  const cells = computeHotPotatoBlastCells(
    params.tiles,
    params.originGx,
    params.originGy,
    params.range ?? HOT_POTATO_BLAST_RANGE_TILES
  );
  const cellSet = new Set(cells.map((c) => `${c.gx},${c.gy}`));
  const originPx = (params.originGx + 0.5) * TILE_SIZE;
  const originPy = (params.originGy + 0.5) * TILE_SIZE;

  let bestTarget: PlayerState | null = null;
  let bestDist = Number.POSITIVE_INFINITY;

  for (const p of params.players) {
    if (!p.id || p.id === params.ownerId) continue;
    if (p.isDead || p.isDowned || p.isInvincible || p.isJumping) continue;

    const cx = p.x + p.width / 2;
    const cy = p.y + p.height / 2;
    const pgx = Math.floor(cx / TILE_SIZE);
    const pgy = Math.floor(cy / TILE_SIZE);
    if (!cellSet.has(`${pgx},${pgy}`)) continue;

    const dist = Math.hypot(cx - originPx, cy - originPy);
    if (dist < bestDist) {
      bestDist = dist;
      bestTarget = p;
    }
  }

  return bestTarget ? { target: bestTarget, cells } : null;
}

/**
 * Only the current owner (thrower who missed) may pick up / grab a dropped Hot Potato.
 * Non-owners NEVER acquire the potato by walking over, grabbing, or touching it.
 * When `allowFacingTile` is enabled (manual GRAB action), matches Bomberman's real
 * adjacent-tile grab rule (`same tile` OR `1 tile directly in front`).
 */
export function canRecoverDroppedHotPotato(params: {
  state: HotPotatoMatchState;
  player: PlayerState;
  radiusPx?: number;
  allowFacingTile?: boolean;
}): boolean {
  const { state, player } = params;
  if (state.phase !== 'playing' || state.bombStatus !== 'dropped') return false;
  if (state.recoverCooldownMs > 0) return false;
  if (!player.id || player.id !== state.ownerId) return false;
  if (player.isDead || player.isDowned || player.isJumping) return false;

  const cx = player.x + player.width / 2;
  const cy = player.y + player.height / 2;
  const dist = Math.hypot(cx - state.droppedPx, cy - state.droppedPy);
  if (dist <= (params.radiusPx ?? HOT_POTATO_RECOVER_RADIUS_PX)) return true;

  if (params.allowFacingTile) {
    const pgx = Math.floor(cx / TILE_SIZE);
    const pgy = Math.floor(cy / TILE_SIZE);
    const facing = DIR_VECTOR[player.dir];
    if (
      (state.droppedGx === pgx && state.droppedGy === pgy) ||
      (state.droppedGx === pgx + facing.dx && state.droppedGy === pgy + facing.dy)
    ) {
      return true;
    }
  }
  return false;
}

export function applyHotPotatoTransfer(params: {
  state: HotPotatoMatchState;
  previousOwner: PlayerState | undefined;
  newOwner: PlayerState;
}): void {
  const { state, previousOwner, newOwner } = params;
  const prevId = state.ownerId;
  state.lastThrowerId = prevId;
  state.ownerId = newOwner.id ?? 'p1';
  state.bombStatus = 'carried';
  state.throwLockoutMs = HOT_POTATO_LOCKOUT_MS;
  state.recoverCooldownMs = 0;
  state.totalPasses += 1;
  if (previousOwner && previousOwner.id !== newOwner.id) {
    previousOwner.hotPotatoPasses = (previousOwner.hotPotatoPasses ?? 0) + 1;
    previousOwner.score = (previousOwner.score ?? 0) + 100;
    previousOwner.carryingBombId = null;
  }
  newOwner.carryingBombId = state.bombId;
}

export function computeHotPotatoStandings(
  players: PlayerState[],
  elapsedMs: number
): MatchStanding[] {
  const sorted = [...players].sort((a, b) => {
    if (Boolean(a.isDead) !== Boolean(b.isDead)) return a.isDead ? 1 : -1;
    const livesDiff = (b.livesLeft ?? 0) - (a.livesLeft ?? 0);
    if (livesDiff !== 0) return livesDiff;
    const elimDiff = (b.eliminatedAtMs ?? elapsedMs) - (a.eliminatedAtMs ?? elapsedMs);
    if (elimDiff !== 0) return elimDiff;
    const koDiff = (b.kills ?? 0) - (a.kills ?? 0);
    if (koDiff !== 0) return koDiff;
    const passDiff = (b.hotPotatoPasses ?? 0) - (a.hotPotatoPasses ?? 0);
    if (passDiff !== 0) return passDiff;
    return (b.score ?? 0) - (a.score ?? 0);
  });

  return sorted.map((p, idx) => ({
    id: p.id ?? `p${idx + 1}`,
    name: p.name ?? `Jugador ${idx + 1}`,
    characterId: p.characterId ?? 'classic',
    skinId: p.skinId,
    team: p.team ?? 'none',
    score: Math.round(p.score ?? 0),
    kills: p.kills ?? 0,
    deaths: p.deaths ?? 0,
    rank: idx + 1,
    survivedMs: p.isDead ? (p.eliminatedAtMs ?? Math.round(elapsedMs)) : Math.round(elapsedMs),
    eliminated: Boolean(p.isDead),
    hotPotatoPasses: p.hotPotatoPasses ?? 0,
    hotPotatoMisses: p.hotPotatoMisses ?? 0,
    hotPotatoRecoveries: p.hotPotatoRecoveries ?? 0,
  }));
}

export function resolveHotPotatoOutcome(
  players: PlayerState[],
  elapsedMs: number,
  localP2Enabled: boolean
): {
  victory: boolean;
  bannerLabel: string;
  causeLabel: string;
} {
  const standings = computeHotPotatoStandings(players, elapsedMs);
  const top = standings[0];
  const aliveHumans = players.filter((p) => p.controlSlot !== 'ai' && !p.isDead);
  const winnerPlayer = players.find((p) => p.id === top?.id);
  const humanWon = Boolean(winnerPlayer && winnerPlayer.controlSlot !== 'ai');

  if (aliveHumans.length === 0 && !humanWon) {
    const p1Rank = standings.find((s) => s.id === 'p1')?.rank ?? players.length;
    return {
      victory: false,
      bannerLabel: top ? `¡${top.name.toUpperCase()} SOBREVIVIÓ!` : 'PAPA DETONADA',
      causeLabel: localP2Enabled
        ? `Ambos jugadores cayeron · Puesto #${p1Rank}`
        : `La papa explotó en tus manos · Puesto #${p1Rank} de ${players.length}`,
    };
  }

  return {
    victory: true,
    bannerLabel: `¡${(top?.name ?? 'CAMPEÓN').toUpperCase()} GANA!`,
    causeLabel: 'Último Bomberman en pie sin explotar',
  };
}

export interface HotPotatoBotDecision {
  moveDir: Direction | null;
  wantThrow: boolean;
  throwDir: Direction | null;
  wantDash: boolean;
}

const ALL_DIRS: Direction[] = ['up', 'down', 'left', 'right'];

function findBfsFirstStep(
  tiles: TileType[][],
  startGx: number,
  startGy: number,
  goalPred: (gx: number, gy: number) => boolean,
  blockedPlayerTiles?: Set<string>,
  avoidTiles?: Set<string>
): { firstDir: Direction | null; dist: number } {
  if (goalPred(startGx, startGy)) {
    return { firstDir: null, dist: 0 };
  }
  const height = tiles.length;
  const width = tiles[0]?.length ?? 0;
  const visited = new Set<string>([`${startGx},${startGy}`]);
  const queue: Array<{ gx: number; gy: number; firstDir: Direction; dist: number }> = [];

  for (const dir of ALL_DIRS) {
    const v = DIR_VECTOR[dir];
    const nx = startGx + v.dx;
    const ny = startGy + v.dy;
    const key = `${nx},${ny}`;
    if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
    if (tiles[ny]?.[nx] !== TileType.EMPTY) continue;
    if (blockedPlayerTiles?.has(key) && !goalPred(nx, ny)) continue;
    if (avoidTiles?.has(key) && !goalPred(nx, ny)) continue;
    visited.add(key);
    queue.push({ gx: nx, gy: ny, firstDir: dir, dist: 1 });
  }

  while (queue.length > 0) {
    const cur = queue.shift()!;
    if (goalPred(cur.gx, cur.gy)) {
      return { firstDir: cur.firstDir, dist: cur.dist };
    }
    for (const dir of ALL_DIRS) {
      const v = DIR_VECTOR[dir];
      const nx = cur.gx + v.dx;
      const ny = cur.gy + v.dy;
      const key = `${nx},${ny}`;
      if (visited.has(key)) continue;
      if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
      if (tiles[ny]?.[nx] !== TileType.EMPTY) continue;
      if (blockedPlayerTiles?.has(key) && !goalPred(nx, ny)) continue;
      visited.add(key);
      queue.push({ gx: nx, gy: ny, firstDir: cur.firstDir, dist: cur.dist + 1 });
    }
  }

  return { firstDir: null, dist: Number.POSITIVE_INFINITY };
}

function hasCardinalClearShot(
  tiles: TileType[][],
  fromGx: number,
  fromGy: number,
  toGx: number,
  toGy: number,
  maxTiles = HOT_POTATO_THROW_TILES
): Direction | null {
  if (fromGx === toGx && fromGy === toGy) return null;
  if (fromGx !== toGx && fromGy !== toGy) return null;

  let dir: Direction;
  let steps: number;
  if (fromGx === toGx) {
    dir = toGy < fromGy ? 'up' : 'down';
    steps = Math.abs(toGy - fromGy);
  } else {
    dir = toGx < fromGx ? 'left' : 'right';
    steps = Math.abs(toGx - fromGx);
  }
  if (steps > maxTiles) return null;

  const v = DIR_VECTOR[dir];
  for (let s = 1; s <= steps; s++) {
    const tx = fromGx + v.dx * s;
    const ty = fromGy + v.dy * s;
    if (tiles[ty]?.[tx] !== TileType.EMPTY) return null;
  }
  return dir;
}

export function decideHotPotatoBotAction(params: {
  bot: PlayerState;
  players: PlayerState[];
  tiles: TileType[][];
  state: HotPotatoMatchState;
  flyingBombPx?: { px: number; py: number; targetGx: number; targetGy: number } | null;
}): HotPotatoBotDecision {
  const { bot, players, tiles, state, flyingBombPx } = params;
  const botCx = bot.x + bot.width / 2;
  const botCy = bot.y + bot.height / 2;
  const gx = Math.floor(botCx / TILE_SIZE);
  const gy = Math.floor(botCy / TILE_SIZE);
  const botId = bot.id ?? 'bot';

  const rivals = players.filter(
    (p) => p.id && p.id !== botId && !p.isDead && !p.isDowned
  );
  if (rivals.length === 0) {
    return { moveDir: null, wantThrow: false, throwDir: null, wantDash: false };
  }

  const isOwner = state.ownerId === botId;

  // 1. If bot is carrying the potato: line up a direct throw or chase nearest rival
  if (isOwner && state.bombStatus === 'carried') {
    if (state.throwLockoutMs <= 0) {
      let bestShotDir: Direction | null = null;
      let bestShotDist = Number.POSITIVE_INFINITY;
      for (const r of rivals) {
        if (r.isInvincible) continue;
        const rcx = r.x + r.width / 2;
        const rcy = r.y + r.height / 2;
        const rgx = Math.floor(rcx / TILE_SIZE);
        const rgy = Math.floor(rcy / TILE_SIZE);
        const shotDir = hasCardinalClearShot(tiles, gx, gy, rgx, rgy, HOT_POTATO_THROW_TILES);
        if (!shotDir) continue;
        // Require slight lateral alignment so edge-of-tile throws don't whiff unnecessarily
        const aligned =
          shotDir === 'left' || shotDir === 'right'
            ? Math.abs(rcy - botCy) <= TILE_SIZE * 0.58
            : Math.abs(rcx - botCx) <= TILE_SIZE * 0.58;
        const dist = Math.abs(rgx - gx) + Math.abs(rgy - gy);
        if ((aligned || dist <= 2) && dist < bestShotDist) {
          bestShotDist = dist;
          bestShotDir = shotDir;
        }
      }
      if (bestShotDir) {
        return {
          moveDir: bestShotDir,
          wantThrow: true,
          throwDir: bestShotDir,
          wantDash: false,
        };
      }
      // Also allow tactical throws whose landing blast cross catches a rival around a corner
      for (const dir of ALL_DIRS) {
        const traj = computeHotPotatoThrowTrajectory(tiles, gx, gy, dir, HOT_POTATO_THROW_TILES);
        if (traj.distanceTiles === 0) continue;
        const splashHit = findHotPotatoBlastRangeHit({
          tiles,
          originGx: traj.landingGx,
          originGy: traj.landingGy,
          ownerId: botId,
          players,
          range: HOT_POTATO_BLAST_RANGE_TILES,
        });
        if (splashHit) {
          return {
            moveDir: dir,
            wantThrow: true,
            throwDir: dir,
            wantDash: false,
          };
        }
      }
    }

    // Chase nearest rival to get a clear cardinal throw line
    const rivalGoals = new Set<string>();
    for (const r of rivals) {
      const rgx = Math.floor((r.x + r.width / 2) / TILE_SIZE);
      const rgy = Math.floor((r.y + r.height / 2) / TILE_SIZE);
      rivalGoals.add(`${rgx},${rgy}`);
    }
    const chase = findBfsFirstStep(tiles, gx, gy, (tx, ty) => rivalGoals.has(`${tx},${ty}`));
    const wantDash =
      bot.dashEnergy >= bot.maxDashEnergy &&
      chase.dist >= 3 &&
      chase.dist <= 6 &&
      state.fuseMs <= 7000;
    return {
      moveDir: chase.firstDir,
      wantThrow: false,
      throwDir: null,
      wantDash,
    };
  }

  // 2. If bot owns the dropped potato: urgently recover it!
  if (isOwner && state.bombStatus === 'dropped') {
    const rivalBlocks = new Set<string>();
    for (const r of rivals) {
      const rgx = Math.floor((r.x + r.width / 2) / TILE_SIZE);
      const rgy = Math.floor((r.y + r.height / 2) / TILE_SIZE);
      rivalBlocks.add(`${rgx},${rgy}`);
    }
    let recover = findBfsFirstStep(
      tiles,
      gx,
      gy,
      (tx, ty) => tx === state.droppedGx && ty === state.droppedGy,
      rivalBlocks
    );
    if (!recover.firstDir && (gx !== state.droppedGx || gy !== state.droppedGy)) {
      // Fallback ignoring rival body-block if blocked (and dash through/around)
      recover = findBfsFirstStep(
        tiles,
        gx,
        gy,
        (tx, ty) => tx === state.droppedGx && ty === state.droppedGy
      );
    }
    const wantDash =
      bot.dashEnergy >= bot.maxDashEnergy &&
      (recover.dist >= 2 || state.fuseMs <= 4500 || rivalBlocks.size > 0);
    return {
      moveDir: recover.firstDir,
      wantThrow: false,
      throwDir: null,
      wantDash,
    };
  }

  // 3. If potato is flying toward this bot: dodge laterally!
  if (state.bombStatus === 'thrown' && flyingBombPx && !isOwner) {
    const dx = flyingBombPx.targetGx * TILE_SIZE + TILE_SIZE / 2 - flyingBombPx.px;
    const dy = flyingBombPx.targetGy * TILE_SIZE + TILE_SIZE / 2 - flyingBombPx.py;
    const horizontalShot = Math.abs(dx) >= Math.abs(dy);
    const dangerProximity =
      Math.hypot(botCx - flyingBombPx.px, botCy - flyingBombPx.py) <= TILE_SIZE * 3.4 ||
      Math.hypot(
        gx - flyingBombPx.targetGx,
        gy - flyingBombPx.targetGy
      ) <= 1.5;

    if (dangerProximity) {
      const dodgeDirs: Direction[] = horizontalShot ? ['up', 'down'] : ['left', 'right'];
      let bestDodge: Direction | null = null;
      let bestScore = -1;
      for (const d of dodgeDirs) {
        const v = DIR_VECTOR[d];
        const nx = gx + v.dx;
        const ny = gy + v.dy;
        if (tiles[ny]?.[nx] !== TileType.EMPTY) continue;
        const sc = Math.hypot(nx - flyingBombPx.targetGx, ny - flyingBombPx.targetGy);
        if (sc > bestScore) {
          bestScore = sc;
          bestDodge = d;
        }
      }
      if (bestDodge) {
        return {
          moveDir: bestDodge,
          wantThrow: false,
          throwDir: null,
          wantDash: bot.dashEnergy >= bot.maxDashEnergy,
        };
      }
    }
  }

  // 4. Non-owner tactical behavior:
  // If rival dropped the potato and fuse > 1.8s, move to obstruct/herd their recovery corridor!
  const owner = players.find((p) => p.id === state.ownerId && !p.isDead);
  if (state.bombStatus === 'dropped' && owner && state.fuseMs > 1800) {
    const ownerGx = Math.floor((owner.x + owner.width / 2) / TILE_SIZE);
    const ownerGy = Math.floor((owner.y + owner.height / 2) / TILE_SIZE);
    // Stand in the midpoint tile between owner and dropped potato to body-block recovery
    const midGx = Math.round((ownerGx + state.droppedGx) / 2);
    const midGy = Math.round((ownerGy + state.droppedGy) / 2);
    const goalGx = tiles[midGy]?.[midGx] === TileType.EMPTY ? midGx : state.droppedGx;
    const goalGy = tiles[midGy]?.[midGx] === TileType.EMPTY ? midGy : state.droppedGy;
    const distToDrop = Math.abs(gx - state.droppedGx) + Math.abs(gy - state.droppedGy);
    const ownerDistToDrop = Math.abs(ownerGx - state.droppedGx) + Math.abs(ownerGy - state.droppedGy);
    if (distToDrop <= ownerDistToDrop + 2) {
      const intercept = findBfsFirstStep(
        tiles,
        gx,
        gy,
        (tx, ty) => tx === goalGx && ty === goalGy
      );
      if (intercept.firstDir) {
        return {
          moveDir: intercept.firstDir,
          wantThrow: false,
          throwDir: null,
          wantDash: false,
        };
      }
    }
  }

  // 5. Evade the current carrier & stay off their 4-tile cardinal throw lines
  if (owner) {
    const ownerGx = Math.floor((owner.x + owner.width / 2) / TILE_SIZE);
    const ownerGy = Math.floor((owner.y + owner.height / 2) / TILE_SIZE);
    const dangerLines = new Set<string>();
    for (const dir of ALL_DIRS) {
      const traj = computeHotPotatoThrowTrajectory(tiles, ownerGx, ownerGy, dir, HOT_POTATO_THROW_TILES);
      for (const pt of traj.pathTiles) {
        dangerLines.add(`${pt.x},${pt.y}`);
      }
    }

    let bestDir: Direction | null = null;
    let bestSafety = -Infinity;
    const candidates: Array<Direction | null> = [...ALL_DIRS, null];
    for (const dir of candidates) {
      const nx = dir ? gx + DIR_VECTOR[dir].dx : gx;
      const ny = dir ? gy + DIR_VECTOR[dir].dy : gy;
      if (tiles[ny]?.[nx] !== TileType.EMPTY) continue;
      // Avoid walking into another player unnecessarily
      const occupied = rivals.some(
        (r) =>
          Math.floor((r.x + r.width / 2) / TILE_SIZE) === nx &&
          Math.floor((r.y + r.height / 2) / TILE_SIZE) === ny
      );
      if (dir && occupied) continue;
      const distFromOwner = Math.hypot(nx - ownerGx, ny - ownerGy);
      const inLinePenalty = dangerLines.has(`${nx},${ny}`) ? -4.5 : 0;
      const centerX = Math.floor((tiles[0]?.length ?? HOT_POTATO_MAP_WIDTH) / 2);
      const centerY = Math.floor(tiles.length / 2);
      const centerBonus = Math.hypot(nx - centerX, ny - centerY) < 5.5 ? 0.45 : 0;
      const jitter = dir === bot.dir ? 0.12 : 0;
      const safety = Math.min(6.5, distFromOwner) + inLinePenalty + centerBonus + jitter;
      if (safety > bestSafety) {
        bestSafety = safety;
        bestDir = dir;
      }
    }
    const currentlyInLine = dangerLines.has(`${gx},${gy}`);
    return {
      moveDir: bestDir,
      wantThrow: false,
      throwDir: null,
      wantDash: currentlyInLine && bot.dashEnergy >= bot.maxDashEnergy && Math.hypot(gx - ownerGx, gy - ownerGy) <= 3.5,
    };
  }

  return { moveDir: null, wantThrow: false, throwDir: null, wantDash: false };
}
