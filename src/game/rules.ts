import { BOSS_STAGE_INTERVAL } from './powerups';
import {
  BombEntity,
  CollapseBlock,
  Direction,
  EnemyBehaviorId,
  EnemyEntity,
  EnemyTypeId,
  ExplosionCell,
  GridPoint,
  MapCollapseState,
  TILE_SIZE,
  TileType,
} from './types';

export const ENEMY_BASE_STATS: Record<EnemyTypeId, { speed: number; canFly: boolean; hp: number }> = {
  RASTRERO: { speed: 0.8, canFly: false, hp: 1 },
  VOLADOR: { speed: 0.65, canFly: true, hp: 1 },
  ESPECIAL: { speed: 1.1, canFly: false, hp: 2 },
};

export const ENEMY_BEHAVIOR_PARAMS: Record<
  EnemyBehaviorId,
  {
    turnCommitMs: number;
    speedMult: number;
    distanceWeight: number;
    sameDirBonus: number;
    reversePenalty: number;
    fleeRadius?: number;
  }
> = {
  chaser: { turnCommitMs: 220, speedMult: 0.96, distanceWeight: 2.85, sameDirBonus: 3.0, reversePenalty: 22 },
  patroller: { turnCommitMs: 320, speedMult: 0.9, distanceWeight: 1.25, sameDirBonus: 4.4, reversePenalty: 27 },
  evasive: { turnCommitMs: 190, speedMult: 0.95, distanceWeight: 1.4, sameDirBonus: 2.2, reversePenalty: 10, fleeRadius: 5 },
  aggressive: { turnCommitMs: 145, speedMult: 1.04, distanceWeight: 3.35, sameDirBonus: 1.8, reversePenalty: 8 },
  flyer: { turnCommitMs: 180, speedMult: 0.92, distanceWeight: 3.05, sameDirBonus: 2.5, reversePenalty: 14 },
};

export const BOSS_CONFIG = {
  phaseThresholds: { phase2: 0.66, phase3: 0.33 },
  telegraphMs: 650,
  bombCap: 4,
  bombFuseMs: 2100,
  bombThrowCount: { 1: 1, 2: 2, 3: 2 } as Record<1 | 2 | 3, number>,
  bombIntervalMs: { 1: 2900, 2: 2450, 3: 2050 } as Record<1 | 2 | 3, number>,
  bombRange: { 1: 2, 2: 3, 3: 4 } as Record<1 | 2 | 3, number>,
  slamIntervalMs: { 1: 5400, 2: 4700, 3: 4000 } as Record<1 | 2 | 3, number>,
  slamRange: { 1: 4, 2: 5, 3: 6 } as Record<1 | 2 | 3, number>,
  phaseSpeedMult: { 1: 1.0, 2: 1.08, 3: 1.16 } as Record<1 | 2 | 3, number>,
};

export function isBossStage(level: number): boolean {
  return level >= 1 && level % BOSS_STAGE_INTERVAL === 0;
}

export function getBossPhase(hp: number, maxHp: number): 1 | 2 | 3 {
  if (maxHp <= 0) return 1;
  const ratio = hp / maxHp;
  if (ratio <= BOSS_CONFIG.phaseThresholds.phase3) return 3;
  if (ratio <= BOSS_CONFIG.phaseThresholds.phase2) return 2;
  return 1;
}

export function pickEnemyBehavior(type: EnemyTypeId, level: number, roll: number): EnemyBehaviorId {
  if (type === 'VOLADOR') return 'flyer';
  if (type === 'ESPECIAL') return 'aggressive';
  if (level >= 3 && roll < 0.18) return 'aggressive';
  if (roll < 0.48) return 'chaser';
  if (roll < 0.74) return 'patroller';
  return 'evasive';
}

export function computeExplosionCells(
  tiles: TileType[][],
  originGx: number,
  originGy: number,
  range: number
): ExplosionCell[] {
  const height = tiles.length;
  const width = tiles[0]?.length ?? 0;
  const cells: ExplosionCell[] = [{ gx: originGx, gy: originGy, isCenter: true }];

  const cardinalDirs: Array<{ dx: number; dy: number; dir: Direction }> = [
    { dx: 0, dy: -1, dir: 'up' },
    { dx: 0, dy: 1, dir: 'down' },
    { dx: -1, dy: 0, dir: 'left' },
    { dx: 1, dy: 0, dir: 'right' },
  ];

  for (const { dx, dy, dir } of cardinalDirs) {
    for (let step = 1; step <= range; step++) {
      const gx = originGx + dx * step;
      const gy = originGy + dy * step;
      if (gx < 0 || gy < 0 || gx >= width || gy >= height) break;
      const tile = tiles[gy][gx];
      if (tile === TileType.WALL) break;

      cells.push({ gx, gy, isCenter: false, dir });

      if (tile === TileType.BLOCK) {
        break;
      }
    }
  }

  return cells;
}

export function canOccupyTile(
  tiles: TileType[][],
  gx: number,
  gy: number,
  options: { canFly?: boolean; bombs?: BombEntity[]; ignoreBombIds?: Set<string> } = {}
): boolean {
  const height = tiles.length;
  const width = tiles[0]?.length ?? 0;
  if (gx < 0 || gy < 0 || gx >= width || gy >= height) return false;
  const tile = tiles[gy][gx];
  if (tile === TileType.WALL) return false;
  if (!options.canFly && tile === TileType.BLOCK) return false;
  if (!options.canFly && options.bombs) {
    const blockingBomb = options.bombs.find(
      (b) =>
        b.state !== 'CARRIED' &&
        b.state !== 'THROWN' &&
        b.gx === gx &&
        b.gy === gy &&
        !options.ignoreBombIds?.has(b.id)
    );
    if (blockingBomb) return false;
  }
  return true;
}

export function canOccupyRect(
  tiles: TileType[][],
  x: number,
  y: number,
  width: number,
  height: number,
  options: { canFly?: boolean; bombs?: BombEntity[]; ignoreBombIds?: Set<string>; insetPx?: number } = {}
): boolean {
  const inset = options.insetPx ?? 2;
  const corners = [
    { gx: Math.floor((x + inset) / TILE_SIZE), gy: Math.floor((y + inset) / TILE_SIZE) },
    { gx: Math.floor((x + width - inset) / TILE_SIZE), gy: Math.floor((y + inset) / TILE_SIZE) },
    { gx: Math.floor((x + inset) / TILE_SIZE), gy: Math.floor((y + height - inset) / TILE_SIZE) },
    { gx: Math.floor((x + width - inset) / TILE_SIZE), gy: Math.floor((y + height - inset) / TILE_SIZE) },
  ];
  return corners.every((c) => canOccupyTile(tiles, c.gx, c.gy, options));
}

function moveSingleSubStep(params: {
  tiles: TileType[][];
  x: number;
  y: number;
  width: number;
  height: number;
  dx: number;
  dy: number;
  stepPx: number;
  assistMarginPx: number;
  bombs: BombEntity[];
  ignoreBombIds: Set<string>;
  insetPx: number;
}): { x: number; y: number; moved: boolean; hitBomb: BombEntity | null; hitBombDir: Direction | null } {
  const { tiles, width, height, dx, dy, stepPx, assistMarginPx, bombs, ignoreBombIds, insetPx } = params;
  let { x, y } = params;
  let moved = false;
  let hitBomb: BombEntity | null = null;
  let hitBombDir: Direction | null = null;

  const opts = { canFly: false, bombs, ignoreBombIds, insetPx };
  const axis: 'x' | 'y' = dx !== 0 ? 'x' : 'y';
  const delta = (axis === 'x' ? dx : dy) * stepPx;
  const nextX = axis === 'x' ? x + delta : x;
  const nextY = axis === 'y' ? y + delta : y;

  if (canOccupyRect(tiles, nextX, nextY, width, height, opts)) {
    return { x: nextX, y: nextY, moved: true, hitBomb: null, hitBombDir: null };
  }

  // Check if blocked directly by an IDLE bomb in our path for Kick detection
  const leadEdgeX = axis === 'x' ? (delta > 0 ? nextX + width - insetPx : nextX + insetPx) : nextX + width / 2;
  const leadEdgeY = axis === 'y' ? (delta > 0 ? nextY + height - insetPx : nextY + insetPx) : nextY + height / 2;
  const leadGx = Math.floor(leadEdgeX / TILE_SIZE);
  const leadGy = Math.floor(leadEdgeY / TILE_SIZE);
  const curGx = Math.floor((x + width / 2) / TILE_SIZE);
  const curGy = Math.floor((y + height / 2) / TILE_SIZE);
  const frontGx = curGx + dx;
  const frontGy = curGy + dy;

  const bumped = bombs.find(
    (b) =>
      b.state === 'IDLE' &&
      !ignoreBombIds.has(b.id) &&
      ((b.gx === leadGx && b.gy === leadGy) || (b.gx === frontGx && b.gy === frontGy))
  );
  if (bumped) {
    hitBomb = bumped;
    hitBombDir = axis === 'x' ? (delta > 0 ? 'right' : 'left') : delta > 0 ? 'down' : 'up';
  }

  const effectiveMargin = Math.max(assistMarginPx, 18);
  const slideStep = Math.min(stepPx * 1.15, effectiveMargin);

  if (axis === 'x') {
    const centerY = y + height / 2;
    const baseRow = Math.floor(centerY / TILE_SIZE);
    const targetCol = Math.floor(leadEdgeX / TILE_SIZE);
    const candidateRows = [baseRow, baseRow - 1, baseRow + 1];
    let bestDiff: number | null = null;

    for (const row of candidateRows) {
      if (!canOccupyTile(tiles, targetCol, row, opts)) continue;
      if (!canOccupyTile(tiles, curGx, row, opts)) continue;
      const laneCenterY = (row + 0.5) * TILE_SIZE;
      const diff = laneCenterY - centerY;
      if (Math.abs(diff) > 0.5 && Math.abs(diff) <= effectiveMargin) {
        if (bestDiff === null || Math.abs(diff) < Math.abs(bestDiff)) {
          bestDiff = diff;
        }
      }
    }

    if (bestDiff !== null) {
      const nudge = Math.sign(bestDiff) * Math.min(Math.abs(bestDiff), slideStep);
      if (canOccupyRect(tiles, x, y + nudge, width, height, opts)) {
        y += nudge;
        moved = true;
      }
    }
  } else {
    const centerX = x + width / 2;
    const baseCol = Math.floor(centerX / TILE_SIZE);
    const targetRow = Math.floor(leadEdgeY / TILE_SIZE);
    const candidateCols = [baseCol, baseCol - 1, baseCol + 1];
    let bestDiff: number | null = null;

    for (const col of candidateCols) {
      if (!canOccupyTile(tiles, col, targetRow, opts)) continue;
      if (!canOccupyTile(tiles, col, curGy, opts)) continue;
      const laneCenterX = (col + 0.5) * TILE_SIZE;
      const diff = laneCenterX - centerX;
      if (Math.abs(diff) > 0.5 && Math.abs(diff) <= effectiveMargin) {
        if (bestDiff === null || Math.abs(diff) < Math.abs(bestDiff)) {
          bestDiff = diff;
        }
      }
    }

    if (bestDiff !== null) {
      const nudge = Math.sign(bestDiff) * Math.min(Math.abs(bestDiff), slideStep);
      if (canOccupyRect(tiles, x + nudge, y, width, height, opts)) {
        x += nudge;
        moved = true;
      }
    }
  }

  return { x, y, moved, hitBomb, hitBombDir };
}

export function movePlayerWithCornerAssist(params: {
  tiles: TileType[][];
  x: number;
  y: number;
  width: number;
  height: number;
  dx: number;
  dy: number;
  stepPx: number;
  assistMarginPx: number;
  bombs: BombEntity[];
  ignoreBombIds: Set<string>;
  insetPx?: number;
}): { x: number; y: number; moved: boolean; hitBomb: BombEntity | null; hitBombDir: Direction | null } {
  const { tiles, width, height, stepPx, assistMarginPx, bombs, ignoreBombIds } = params;
  let { x, y, dx, dy } = params;

  // Strictly 4-way cardinal movement: never allow diagonal ("cruzado") motion
  if (Math.abs(dx) > 0 && Math.abs(dy) > 0) {
    if (Math.abs(dx) >= Math.abs(dy)) {
      dy = 0;
    } else {
      dx = 0;
    }
  }
  if (dx !== 0) dx = Math.sign(dx);
  if (dy !== 0) dy = Math.sign(dy);

  if ((dx === 0 && dy === 0) || stepPx <= 0) {
    return { x, y, moved: false, hitBomb: null, hitBombDir: null };
  }

  const insetPx = params.insetPx ?? 2;
  // Sub-step high speeds (e.g. 3x mount speed) in <=6px increments so corner-glide stays silky and never tunnels
  const subSteps = Math.max(1, Math.ceil(stepPx / 6));
  const subStepPx = stepPx / subSteps;

  let anyMoved = false;
  let firstHitBomb: BombEntity | null = null;
  let firstHitBombDir: Direction | null = null;

  for (let i = 0; i < subSteps; i++) {
    const res = moveSingleSubStep({
      tiles,
      x,
      y,
      width,
      height,
      dx,
      dy,
      stepPx: subStepPx,
      assistMarginPx,
      bombs,
      ignoreBombIds,
      insetPx,
    });
    x = res.x;
    y = res.y;
    if (res.moved) anyMoved = true;
    if (res.hitBomb && !firstHitBomb) {
      firstHitBomb = res.hitBomb;
      firstHitBombDir = res.hitBombDir;
      break;
    }
    if (!res.moved) break;
  }

  return { x, y, moved: anyMoved, hitBomb: firstHitBomb, hitBombDir: firstHitBombDir };
}

export function findMountJumpLandingTile(
  tiles: TileType[][],
  bombs: BombEntity[],
  startGx: number,
  startGy: number,
  dx: number,
  dy: number,
  maxDistance = 3
): GridPoint {
  const height = tiles.length;
  const width = tiles[0]?.length ?? 0;
  let fallback: GridPoint = { x: startGx, y: startGy };
  let preferred: GridPoint | null = null;

  for (let step = 1; step <= maxDistance; step++) {
    const rawX = startGx + dx * step;
    const rawY = startGy + dy * step;
    if (rawX < 1 || rawY < 1 || rawX > width - 2 || rawY > height - 2) break;
    const tile = tiles[rawY]?.[rawX];
    if (tile === TileType.WALL) break;
    const hasBomb = bombs.some((b) => b.state !== 'CARRIED' && b.state !== 'THROWN' && b.gx === rawX && b.gy === rawY);
    if (tile !== TileType.BLOCK && !hasBomb) {
      if (step === 1) fallback = { x: rawX, y: rawY };
      if (step === 2) {
        preferred = { x: rawX, y: rawY };
        break;
      }
      if (!preferred && step === 3) {
        preferred = { x: rawX, y: rawY };
      }
    }
  }

  return preferred ?? fallback;
}

export function findThrowLandingTile(
  tiles: TileType[][],
  bombs: BombEntity[],
  startGx: number,
  startGy: number,
  dx: number,
  dy: number,
  distance: number
): GridPoint {
  const height = tiles.length;
  const width = tiles[0]?.length ?? 0;
  let tx = startGx;
  let ty = startGy;

  for (let step = 1; step <= distance; step++) {
    const rawX = startGx + dx * step;
    const rawY = startGy + dy * step;
    if (rawX < 1 || rawY < 1 || rawX > width - 2 || rawY > height - 2) break;
    const tile = tiles[rawY]?.[rawX];
    const hasBomb = bombs.some((b) => b.state !== 'CARRIED' && b.state !== 'THROWN' && b.gx === rawX && b.gy === rawY);
    if (tile !== TileType.WALL && tile !== TileType.BLOCK && !hasBomb) {
      tx = rawX;
      ty = rawY;
    }
  }
  return { x: tx, y: ty };
}

export function chooseEnemyDirection(
  enemy: EnemyEntity,
  tiles: TileType[][],
  bombs: BombEntity[],
  playerTile: GridPoint,
  rng: () => number = Math.random
): Direction {
  const gx = Math.floor((enemy.x + enemy.width / 2) / TILE_SIZE);
  const gy = Math.floor((enemy.y + enemy.height / 2) / TILE_SIZE);

  const dirs: Array<{ dir: Direction; dx: number; dy: number }> = [
    { dir: 'up', dx: 0, dy: -1 },
    { dir: 'down', dx: 0, dy: 1 },
    { dir: 'left', dx: -1, dy: 0 },
    { dir: 'right', dx: 1, dy: 0 },
  ];

  const opposite: Record<Direction, Direction> = {
    up: 'down',
    down: 'up',
    left: 'right',
    right: 'left',
  };

  const valid = dirs.filter((d) => canOccupyTile(tiles, gx + d.dx, gy + d.dy, { canFly: enemy.canFly, bombs }));
  if (valid.length === 0) return enemy.dir;
  if (valid.length === 1) return valid[0].dir;

  const params = ENEMY_BEHAVIOR_PARAMS[enemy.behavior];
  const distToPlayer = Math.abs(gx - playerTile.x) + Math.abs(gy - playerTile.y);
  const shouldFlee = enemy.behavior === 'evasive' && distToPlayer <= (params.fleeRadius ?? 5);

  let bestDir = valid[0].dir;
  let bestScore = -Infinity;

  for (const candidate of valid) {
    const nx = gx + candidate.dx;
    const ny = gy + candidate.dy;
    const nextDist = Math.abs(nx - playerTile.x) + Math.abs(ny - playerTile.y);
    const deltaDist = distToPlayer - nextDist;

    let score = rng() * 0.45;
    if (shouldFlee) {
      score += -deltaDist * 3.2;
    } else {
      score += deltaDist * params.distanceWeight;
    }

    if (candidate.dir === enemy.dir) score += params.sameDirBonus;
    if (candidate.dir === opposite[enemy.dir]) score -= params.reversePenalty;

    const tileKey = `${nx},${ny}`;
    if (enemy.recentTiles.includes(tileKey)) {
      score -= 2.2;
    }

    if (score > bestScore) {
      bestScore = score;
      bestDir = candidate.dir;
    }
  }

  return bestDir;
}

export function initMapCollapse(isBoss: boolean): MapCollapseState {
  return {
    active: false,
    elapsedMs: 0,
    timeToCollapseMs: isBoss ? 135000 : 105000,
    ringIndex: 1,
    ringIntervalMs: 20000,
    ringTimerMs: 0,
    pendingQueue: [],
    stepTimerMs: 0,
    fallingBlocks: [],
    announcedWarning: false,
  };
}

export function buildCollapseRingTiles(tiles: TileType[][], ringIndex: number): GridPoint[] {
  const height = tiles.length;
  const width = tiles[0]?.length ?? 0;
  const centerX = Math.floor(width / 2);
  const centerY = Math.floor(height / 2);

  const safeMinX = centerX - 2;
  const safeMaxX = centerX + 2;
  const safeMinY = centerY - 2;
  const safeMaxY = centerY + 2;

  const minX = ringIndex;
  const maxX = width - 1 - ringIndex;
  const minY = ringIndex;
  const maxY = height - 1 - ringIndex;

  if (minX >= safeMinX || minY >= safeMinY || maxX <= safeMaxX || maxY <= safeMaxY) {
    return [];
  }

  const ring: GridPoint[] = [];
  for (let x = minX; x <= maxX; x++) ring.push({ x, y: minY });
  for (let y = minY + 1; y <= maxY; y++) ring.push({ x: maxX, y });
  for (let x = maxX - 1; x >= minX; x--) ring.push({ x, y: maxY });
  for (let y = maxY - 1; y > minY; y--) ring.push({ x: minX, y });

  return ring.filter((t) => {
    if (t.x >= safeMinX && t.x <= safeMaxX && t.y >= safeMinY && t.y <= safeMaxY) return false;
    return tiles[t.y]?.[t.x] !== TileType.WALL;
  });
}

export function findSafeCenterTile(tiles: TileType[][], fallingBlocks: CollapseBlock[]): GridPoint {
  const height = tiles.length;
  const width = tiles[0]?.length ?? 0;
  const centerX = Math.floor(width / 2);
  const centerY = Math.floor(height / 2);

  const safeMinX = Math.max(1, centerX - 2);
  const safeMaxX = Math.min(width - 2, centerX + 2);
  const safeMinY = Math.max(1, centerY - 2);
  const safeMaxY = Math.min(height - 2, centerY + 2);

  let best: { x: number; y: number; score: number } | null = null;
  for (let y = safeMinY; y <= safeMaxY; y++) {
    for (let x = safeMinX; x <= safeMaxX; x++) {
      const cell = tiles[y]?.[x];
      if (cell === TileType.WALL) continue;
      if (fallingBlocks.some((b) => b.gx === x && b.gy === y)) continue;
      const dist = Math.hypot(centerX - x, centerY - y);
      const score = dist + (cell === TileType.BLOCK ? 2.5 : 0);
      if (!best || score < best.score) {
        best = { x, y, score };
      }
    }
  }

  return best ? { x: best.x, y: best.y } : { x: centerX, y: centerY };
}

export function formatRunDuration(ms: number): string {
  const safe = Math.max(0, Math.floor(ms / 1000));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
