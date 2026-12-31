import { BossEntity, Direction, EnemyEntity, GridPoint, TILE_SIZE, TileType, VisibilityPriority } from './types';
import { computeLightIlluminationAt, DynamicLight2D } from './lighting';

export interface VisionProfile {
  level: number;
  rangeTiles: number;
  rangePx: number;
  halfAngleDeg: number;
  halfAngleRad: number;
  ambientRadiusPx: number;
  softCircleRadiusPx: number;
}

export interface VisionRectBox {
  x: number;
  y: number;
  width: number;
  height: number;
  featherPx?: number;
  occludeWalls?: boolean;
  solidPropKeys?: ReadonlySet<string>;
}

export interface VisionObserver {
  x: number;
  y: number;
  fullRadiusPx: number;
  fadeRadiusPx: number;
  facingAngle?: number;
  halfAngleRad?: number;
  rectBox?: VisionRectBox;
}

export const MAX_PLAYER_VISION_LEVEL = 4;

const PLAYER_VISION_TABLE: ReadonlyArray<{
  rangeTiles: number;
  halfAngleDeg: number;
  ambientRadiusPx: number;
  softCircleRadiusPx: number;
}> = [
  // Base: expanded circular diffused visor (~4.8 tiles core, ~6.2 tiles outer fade)
  { rangeTiles: 4.8, halfAngleDeg: 180, ambientRadiusPx: 212, softCircleRadiusPx: 268 },
  // +1 Visor: widens circular radius & LOS reveal distance
  { rangeTiles: 5.7, halfAngleDeg: 180, ambientRadiusPx: 252, softCircleRadiusPx: 312 },
  // +2 Visor: broad tactical arena awareness
  { rangeTiles: 6.7, halfAngleDeg: 180, ambientRadiusPx: 296, softCircleRadiusPx: 358 },
  // +3 Visor: deep arena sense
  { rangeTiles: 7.7, halfAngleDeg: 180, ambientRadiusPx: 342, softCircleRadiusPx: 406 },
  // +4 Visor (MAX): near-full board diffused visor
  { rangeTiles: 8.8, halfAngleDeg: 180, ambientRadiusPx: 392, softCircleRadiusPx: 458 },
];

export function directionToAngle(dir: Direction): number {
  switch (dir) {
    case 'right':
      return 0;
    case 'down':
      return Math.PI / 2;
    case 'left':
      return Math.PI;
    case 'up':
      return -Math.PI / 2;
  }
}

export function normalizeAngle(angle: number): number {
  let a = angle;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function stepAngleToward(current: number, target: number, maxStepRad: number): number {
  const diff = normalizeAngle(target - current);
  if (Math.abs(diff) <= maxStepRad) return target;
  return normalizeAngle(current + Math.sign(diff) * maxStepRad);
}

export function getPlayerVisionProfile(visionLevel: number, bonusTiles = 0): VisionProfile {
  const clamped = Math.max(0, Math.min(MAX_PLAYER_VISION_LEVEL, Math.floor(visionLevel)));
  const entry = PLAYER_VISION_TABLE[clamped];
  const extraTiles = Math.max(0, bonusTiles);
  const extraPx = extraTiles * TILE_SIZE;
  return {
    level: clamped,
    rangeTiles: +(entry.rangeTiles + extraTiles).toFixed(2),
    rangePx: (entry.rangeTiles + extraTiles) * TILE_SIZE,
    halfAngleDeg: entry.halfAngleDeg,
    halfAngleRad: (entry.halfAngleDeg * Math.PI) / 180,
    ambientRadiusPx: entry.ambientRadiusPx + extraPx,
    softCircleRadiusPx: entry.softCircleRadiusPx + extraPx,
  };
}

export function getEnemyVisionProfile(
  enemy: Pick<EnemyEntity, 'type' | 'enraged' | 'isMiniBoss'>
): VisionProfile {
  if (enemy.type === 'DEATH_ECHO' || enemy.isMiniBoss) {
    return {
      level: 1,
      rangeTiles: 5.2,
      rangePx: 5.2 * TILE_SIZE,
      halfAngleDeg: 42,
      halfAngleRad: (42 * Math.PI) / 180,
      ambientRadiusPx: 36,
      softCircleRadiusPx: 36,
    };
  }
  const enragedBoost = enemy.enraged ? 0.8 : 0;
  const rangeTiles = (enemy.type === 'VOLADOR' ? 4.4 : 4.0) + enragedBoost;
  const halfAngleDeg = enemy.enraged ? 40 : 34;
  return {
    level: 0,
    rangeTiles,
    rangePx: rangeTiles * TILE_SIZE,
    halfAngleDeg,
    halfAngleRad: (halfAngleDeg * Math.PI) / 180,
    ambientRadiusPx: 26,
    softCircleRadiusPx: 26,
  };
}

export function getBossVisionProfile(boss: Pick<BossEntity, 'aiState' | 'phase'>): VisionProfile {
  const isHunting = boss.aiState === 'chase' || boss.aiState === 'lunge' || boss.aiState === 'windup';
  const rangeTiles = (isHunting ? 7.2 : 5.8) + (boss.phase - 1) * 0.45;
  const halfAngleDeg = isHunting ? 65 : 48;
  return {
    level: boss.phase,
    rangeTiles,
    rangePx: rangeTiles * TILE_SIZE,
    halfAngleDeg,
    halfAngleRad: (halfAngleDeg * Math.PI) / 180,
    ambientRadiusPx: 48,
    softCircleRadiusPx: 48,
  };
}

export function isOpaqueVisionTile(
  tiles: readonly (readonly TileType[])[],
  gx: number,
  gy: number,
  solidPropKeys?: ReadonlySet<string>
): boolean {
  const height = tiles.length;
  const width = tiles[0]?.length ?? 0;
  if (gx < 0 || gy < 0 || gx >= width || gy >= height) return true;
  const tile = tiles[gy][gx];
  if (tile === TileType.WALL || tile === TileType.BLOCK) return true;
  if (solidPropKeys?.has(`${gx},${gy}`)) return true;
  return false;
}

export interface VisionRayHit {
  x: number;
  y: number;
  dist: number;
  hitWall: boolean;
}

/**
 * Exact 2D grid DDA raycast from (originX, originY) along `angle`.
 * Both solid walls (TileType.WALL), destructible blocks (TileType.BLOCK), and optional solid props terminate sight.
 */
export function castVisionRay(
  tiles: readonly (readonly TileType[])[],
  originX: number,
  originY: number,
  angle: number,
  maxDistPx: number,
  wallPenetrationPx = 0,
  solidPropKeys?: ReadonlySet<string>
): VisionRayHit {
  if (maxDistPx <= 0 || tiles.length === 0 || (tiles[0]?.length ?? 0) === 0) {
    return { x: originX, y: originY, dist: 0, hitWall: false };
  }

  const dx = Math.cos(angle);
  const dy = Math.sin(angle);

  let gx = Math.floor(originX / TILE_SIZE);
  let gy = Math.floor(originY / TILE_SIZE);

  if (isOpaqueVisionTile(tiles, gx, gy, solidPropKeys)) {
    return { x: originX, y: originY, dist: 0, hitWall: true };
  }

  const stepX = dx > 1e-8 ? 1 : dx < -1e-8 ? -1 : 0;
  const stepY = dy > 1e-8 ? 1 : dy < -1e-8 ? -1 : 0;

  const tDeltaX = stepX !== 0 ? Math.abs(TILE_SIZE / dx) : Infinity;
  const tDeltaY = stepY !== 0 ? Math.abs(TILE_SIZE / dy) : Infinity;

  let tMaxX =
    stepX > 0
      ? ((gx + 1) * TILE_SIZE - originX) / dx
      : stepX < 0
        ? (gx * TILE_SIZE - originX) / dx
        : Infinity;
  let tMaxY =
    stepY > 0
      ? ((gy + 1) * TILE_SIZE - originY) / dy
      : stepY < 0
        ? (gy * TILE_SIZE - originY) / dy
        : Infinity;

  if (tMaxX < 0) tMaxX = 0;
  if (tMaxY < 0) tMaxY = 0;

  let t = 0;
  const maxSteps = Math.ceil(maxDistPx / TILE_SIZE) * 3 + 8;

  for (let i = 0; i < maxSteps; i++) {
    if (Math.abs(tMaxX - tMaxY) < 1e-5) {
      t = tMaxX;
      if (t >= maxDistPx) break;

      const cornerBlocked =
        isOpaqueVisionTile(tiles, gx + stepX, gy, solidPropKeys) &&
        isOpaqueVisionTile(tiles, gx, gy + stepY, solidPropKeys);
      if (cornerBlocked) {
        const hitDist = Math.min(maxDistPx, t + wallPenetrationPx);
        return {
          x: originX + dx * hitDist,
          y: originY + dy * hitDist,
          dist: t,
          hitWall: true,
        };
      }

      gx += stepX;
      gy += stepY;
      tMaxX += tDeltaX;
      tMaxY += tDeltaY;
    } else if (tMaxX < tMaxY) {
      t = tMaxX;
      if (t >= maxDistPx) break;
      gx += stepX;
      tMaxX += tDeltaX;
    } else {
      t = tMaxY;
      if (t >= maxDistPx) break;
      gy += stepY;
      tMaxY += tDeltaY;
    }

    if (isOpaqueVisionTile(tiles, gx, gy, solidPropKeys)) {
      const hitDist = Math.min(maxDistPx, t + wallPenetrationPx);
      return {
        x: originX + dx * hitDist,
        y: originY + dy * hitDist,
        dist: t,
        hitWall: true,
      };
    }
  }

  return {
    x: originX + dx * maxDistPx,
    y: originY + dy * maxDistPx,
    dist: maxDistPx,
    hitWall: false,
  };
}

export function hasLineOfSight(
  tiles: readonly (readonly TileType[])[],
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  solidPropKeys?: ReadonlySet<string>
): boolean {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const dist = Math.hypot(dx, dy);
  if (dist <= 1) return true;
  const angle = Math.atan2(dy, dx);
  const hit = castVisionRay(tiles, x1, y1, angle, Math.max(0, dist - 1), 0, solidPropKeys);
  return !hit.hitWall;
}

export function isRectLineOfSightClear(
  tiles: readonly (readonly TileType[])[],
  originX: number,
  originY: number,
  rx: number,
  ry: number,
  rw: number,
  rh: number,
  solidPropKeys?: ReadonlySet<string>
): boolean {
  const cx = rx + rw / 2;
  const cy = ry + rh / 2;
  const insetX = Math.min(5, rw * 0.22);
  const insetY = Math.min(5, rh * 0.22);

  const samplePoints: Array<[number, number]> = [
    [cx, cy],
    [rx + insetX, ry + insetY],
    [rx + rw - insetX, ry + insetY],
    [rx + insetX, ry + rh - insetY],
    [rx + rw - insetX, ry + rh - insetY],
  ];

  for (let i = 0; i < samplePoints.length; i++) {
    const [sx, sy] = samplePoints[i];
    if (hasLineOfSight(tiles, originX, originY, sx, sy, solidPropKeys)) {
      return true;
    }
  }
  return false;
}

export function isPointInVisionCone(
  tiles: TileType[][],
  originX: number,
  originY: number,
  facingAngle: number,
  halfAngleRad: number,
  rangePx: number,
  ambientRadiusPx: number,
  targetX: number,
  targetY: number
): boolean {
  const dx = targetX - originX;
  const dy = targetY - originY;
  const dist = Math.hypot(dx, dy);
  if (dist > rangePx) return false;
  if (dist <= 2) return true;

  if (dist > ambientRadiusPx) {
    const targetAngle = Math.atan2(dy, dx);
    const angleDiff = Math.abs(normalizeAngle(targetAngle - facingAngle));
    if (angleDiff > halfAngleRad) return false;
  }

  return hasLineOfSight(tiles, originX, originY, targetX, targetY);
}

export function isRectVisibleInCone(
  tiles: TileType[][],
  originX: number,
  originY: number,
  facingAngle: number,
  halfAngleRad: number,
  rangePx: number,
  ambientRadiusPx: number,
  rx: number,
  ry: number,
  rw: number,
  rh: number
): boolean {
  const cx = rx + rw / 2;
  const cy = ry + rh / 2;
  const insetX = Math.min(5, rw * 0.22);
  const insetY = Math.min(5, rh * 0.22);

  const samplePoints: Array<[number, number]> = [
    [cx, cy],
    [rx + insetX, ry + insetY],
    [rx + rw - insetX, ry + insetY],
    [rx + insetX, ry + rh - insetY],
    [rx + rw - insetX, ry + rh - insetY],
  ];

  for (let i = 0; i < samplePoints.length; i++) {
    const [px, py] = samplePoints[i];
    if (
      isPointInVisionCone(
        tiles,
        originX,
        originY,
        facingAngle,
        halfAngleRad,
        rangePx,
        ambientRadiusPx,
        px,
        py
      )
    ) {
      return true;
    }
  }

  return false;
}

/**
 * Computes visual visibility opacity [0..1] inside a circular 360-degree visor.
 * The player visor is distance-based: walls and destructible blocks do not hide
 * characters or entities inside its radius. Its outer band fades smoothly.
 */
export function computeCircularSightAlpha(
  _tiles: TileType[][],
  originX: number,
  originY: number,
  fullRadiusPx: number,
  fadeOutRadiusPx: number,
  rx: number,
  ry: number,
  rw: number,
  rh: number,
  facingAngle?: number,
  halfAngleRad?: number
): number {
  const cx = rx + rw / 2;
  const cy = ry + rh / 2;
  const insetX = Math.min(5, rw * 0.22);
  const insetY = Math.min(5, rh * 0.22);

  const samplePoints: Array<[number, number]> = [
    [cx, cy],
    [rx + insetX, ry + insetY],
    [rx + rw - insetX, ry + insetY],
    [rx + insetX, ry + rh - insetY],
    [rx + rw - insetX, ry + rh - insetY],
  ];

  const isDirectional =
    typeof facingAngle === 'number' &&
    typeof halfAngleRad === 'number' &&
    halfAngleRad < Math.PI - 0.01;

  let bestAlpha = 0;
  for (let i = 0; i < samplePoints.length; i++) {
    const [sx, sy] = samplePoints[i];
    const dx = sx - originX;
    const dy = sy - originY;
    const dist = Math.hypot(dx, dy);
    if (dist >= fadeOutRadiusPx) continue;

    let angFactor = 1;
    if (isDirectional && dist > 14) {
      const ang = Math.atan2(dy, dx);
      const diff = Math.abs(normalizeAngle(ang - facingAngle!));
      if (diff > halfAngleRad!) continue;
      const edgeBand = Math.min(0.18, halfAngleRad! * 0.24);
      if (diff > halfAngleRad! - edgeBand && edgeBand > 0) {
        const edgeT = Math.max(0, Math.min(1, (halfAngleRad! - diff) / edgeBand));
        angFactor = edgeT * edgeT * (3 - 2 * edgeT);
      }
    }

    let radFactor = 1;
    if (dist > fullRadiusPx) {
      const span = Math.max(1, fadeOutRadiusPx - fullRadiusPx);
      const t = Math.max(0, Math.min(1, (fadeOutRadiusPx - dist) / span));
      radFactor = t * t * (3 - 2 * t);
    }

    const sampleAlpha = radFactor * angFactor;
    if (sampleAlpha > bestAlpha) bestAlpha = sampleAlpha;
  }

  return bestAlpha;
}

export function computeRectBoxSightAlpha(
  rectBox: VisionRectBox,
  rx: number,
  ry: number,
  rw: number,
  rh: number
): number {
  const feather = Math.max(0, rectBox.featherPx ?? 8);
  const tx0 = rx;
  const ty0 = ry;
  const tx1 = rx + Math.max(1, rw);
  const ty1 = ry + Math.max(1, rh);

  const bx0 = rectBox.x;
  const by0 = rectBox.y;
  const bx1 = rectBox.x + rectBox.width;
  const by1 = rectBox.y + rectBox.height;

  if (tx1 > bx0 && tx0 < bx1 && ty1 > by0 && ty0 < by1) {
    const cx = rx + rw * 0.5;
    const cy = ry + rh * 0.5;
    return cx >= bx0 && cx <= bx1 && cy >= by0 && cy <= by1 ? 1 : 0.92;
  }
  if (feather <= 0) return 0;
  const dx = tx1 < bx0 ? bx0 - tx1 : tx0 > bx1 ? tx0 - bx1 : 0;
  const dy = ty1 < by0 ? by0 - ty1 : ty0 > by1 ? ty0 - by1 : 0;
  const dist = Math.hypot(dx, dy);
  if (dist >= feather) return 0;
  const t = 1 - dist / feather;
  return t * t * (3 - 2 * t);
}

/**
 * Computes opposing Bomberman visibility from the shared circular, directional, or tile-box visor.
 * Walls and destructible blocks do not occlude this visual field.
 */
export function computePlayerVisibilityAlpha(params: {
  tiles: TileType[][];
  observers: readonly VisionObserver[];
  rx: number;
  ry: number;
  rw: number;
  rh: number;
}): number {
  const { tiles, observers, rx, ry, rw, rh } = params;
  let bestAlpha = 0;

  for (let i = 0; i < observers.length; i++) {
    const observer = observers[i];
    let alpha = observer.rectBox
      ? computeRectBoxSightAlpha(observer.rectBox, rx, ry, rw, rh)
      : computeCircularSightAlpha(
          tiles,
          observer.x,
          observer.y,
          observer.fullRadiusPx,
          observer.fadeRadiusPx,
          rx,
          ry,
          rw,
          rh,
          observer.facingAngle,
          observer.halfAngleRad
        );
    if (alpha > 0 && observer.rectBox?.occludeWalls) {
      if (!isRectLineOfSightClear(tiles, observer.x, observer.y, rx, ry, rw, rh, observer.rectBox.solidPropKeys)) {
        alpha = 0;
      }
    }
    if (alpha > bestAlpha) bestAlpha = alpha;
    if (bestAlpha >= 1) return 1;
  }

  return bestAlpha;
}

/**
 * Computes multi-observer + dynamic-light priority visibility opacity [0..1].
 * Prevents interactive elements (bombs, enemies, power-ups) from disappearing abruptly
 * behind single pillars or beyond ~2 tiles, while maintaining tactical contrast.
 */
export function computeEntityPriorityAlpha(params: {
  tiles: TileType[][];
  observers: readonly VisionObserver[];
  lights: readonly DynamicLight2D[];
  priority: VisibilityPriority;
  rx: number;
  ry: number;
  rw: number;
  rh: number;
  fullBoardReveal?: boolean;
}): number {
  const { tiles, observers, lights, priority, rx, ry, rw, rh, fullBoardReveal = false } = params;
  if (fullBoardReveal) return 1;

  const cx = rx + rw * 0.5;
  const cy = ry + rh * 0.5;

  let bestSight = 0;
  let nearestDist = Infinity;

  for (let i = 0; i < observers.length; i++) {
    const obs = observers[i];
    const dist = Math.hypot(cx - obs.x, cy - obs.y);
    if (dist < nearestDist) nearestDist = dist;

    // Circular, directional, or tile-box sight alpha (wall-occluded when rectBox.occludeWalls is enabled)
    let sight = obs.rectBox
      ? computeRectBoxSightAlpha(obs.rectBox, rx, ry, rw, rh)
      : computeCircularSightAlpha(
          tiles,
          obs.x,
          obs.y,
          obs.fullRadiusPx,
          obs.fadeRadiusPx,
          rx,
          ry,
          rw,
          rh,
          obs.facingAngle,
          obs.halfAngleRad
        );
    if (sight > 0 && obs.rectBox?.occludeWalls) {
      if (!isRectLineOfSightClear(tiles, obs.x, obs.y, rx, ry, rw, rh, obs.rectBox.solidPropKeys)) {
        sight = 0;
      }
    }
    if (sight > bestSight) bestSight = sight;

    // Soft proximity awareness outside the core visor radius (only when non-directional and non-rectBox)
    const isDirectional =
      Boolean(obs.rectBox) ||
      (typeof obs.facingAngle === 'number' &&
        typeof obs.halfAngleRad === 'number' &&
        obs.halfAngleRad < Math.PI - 0.01);
    if (!isDirectional && dist <= obs.fadeRadiusPx) {
      const proxT = Math.max(0, Math.min(1, 1 - dist / Math.max(1, obs.fadeRadiusPx)));
      const proximityFloor = priority === 'critical' ? 0.85 : priority === 'high' ? 0 : 0.48 + proxT * 0.25;
      if (proximityFloor > bestSight) bestSight = proximityFloor;
    }
  }

  // Dynamic light contribution from bombs, explosions & afterglows
  if (lights.length > 0) {
    const { illumination } = computeLightIlluminationAt(cx, cy, lights as DynamicLight2D[]);
    if (illumination > 0) {
      const lightAlpha = Math.min(1, 0.38 + illumination * 0.82);
      if (lightAlpha > bestSight) bestSight = lightAlpha;
    }
  }

  // Tactical priority visibility floors
  let minFloor = 0;
  if (priority === 'critical') {
    minFloor = 0.76;
  } else if (priority === 'player') {
    minFloor = 1.0; // Players and bots are fully visible
  } else if (priority === 'high') {
    minFloor = 0; // Enemies are hidden outside vision (0) and visible inside vision (>0)
  } else if (priority === 'normal') {
    minFloor = 0.5;
  }

  return Math.max(minFloor, Math.min(1, bestSight));
}

/**
 * Smoothly interpolates entity visibility alpha: quick reveal on sight, gradual
 * multi-step fade-out (~0.66s) when walking away or ducking behind cover.
 */
export function stepVisibilityAlpha(current: number, target: number, dtSec: number): number {
  if (dtSec <= 0) return current;
  if (target >= current) {
    return Math.min(target, current + dtSec * 12);
  }
  return Math.max(target, current - dtSec * 2.2);
}

/**
 * Computes a razor-sharp Bullet-Echo visibility cone polygon using uniform sweep rays
 * combined with corner-aimed rays to wall & destructible-block vertices inside the cone.
 */
export function computeVisionConePolygon(
  tiles: TileType[][],
  originX: number,
  originY: number,
  facingAngle: number,
  halfAngleRad: number,
  rangePx: number,
  wallPenetrationPx = 14,
  baseRayCount = 68
): GridPoint[] {
  const height = tiles.length;
  const width = tiles[0]?.length ?? 0;
  if (height === 0 || width === 0 || rangePx <= 0) {
    return [{ x: originX, y: originY }];
  }

  const offsets: number[] = [];
  const count = Math.max(12, baseRayCount);
  for (let i = 0; i <= count; i++) {
    const frac = i / count;
    offsets.push(-halfAngleRad + frac * halfAngleRad * 2);
  }

  const minGx = Math.max(0, Math.floor((originX - rangePx) / TILE_SIZE) - 1);
  const maxGx = Math.min(width - 1, Math.ceil((originX + rangePx) / TILE_SIZE) + 1);
  const minGy = Math.max(0, Math.floor((originY - rangePx) / TILE_SIZE) - 1);
  const maxGy = Math.min(height - 1, Math.ceil((originY + rangePx) / TILE_SIZE) + 1);
  const rangeLimitSq = (rangePx + TILE_SIZE * 1.2) ** 2;

  for (let gy = minGy; gy <= maxGy; gy++) {
    for (let gx = minGx; gx <= maxGx; gx++) {
      const tile = tiles[gy][gx];
      if (tile !== TileType.WALL && tile !== TileType.BLOCK) continue;

      const x0 = gx * TILE_SIZE;
      const y0 = gy * TILE_SIZE;
      const x1 = x0 + TILE_SIZE;
      const y1 = y0 + TILE_SIZE;

      const corners: Array<[number, number]> = [
        [x0, y0],
        [x1, y0],
        [x0, y1],
        [x1, y1],
      ];

      for (let c = 0; c < 4; c++) {
        const cx = corners[c][0];
        const cy = corners[c][1];
        const dx = cx - originX;
        const dy = cy - originY;
        const distSq = dx * dx + dy * dy;
        if (distSq < 4 || distSq > rangeLimitSq) continue;

        const ang = Math.atan2(dy, dx);
        const rel = normalizeAngle(ang - facingAngle);
        if (Math.abs(rel) < halfAngleRad - 0.002) {
          offsets.push(rel - 0.0009, rel, rel + 0.0009);
        }
      }
    }
  }

  offsets.sort((a, b) => a - b);

  const points: GridPoint[] = [{ x: originX, y: originY }];
  let prevOffset = -999;

  for (let i = 0; i < offsets.length; i++) {
    const off = offsets[i];
    if (off - prevOffset < 0.0003) continue;
    prevOffset = off;
    const hit = castVisionRay(
      tiles,
      originX,
      originY,
      facingAngle + off,
      rangePx,
      wallPenetrationPx
    );
    points.push({ x: hit.x, y: hit.y });
  }

  return points;
}

export function computeAmbientHaloPolygon(
  tiles: TileType[][],
  originX: number,
  originY: number,
  ambientRadiusPx: number,
  wallPenetrationPx = 10,
  rayCount = 32
): GridPoint[] {
  if (ambientRadiusPx <= 0 || tiles.length === 0) {
    return [];
  }
  const points: GridPoint[] = [];
  for (let i = 0; i < rayCount; i++) {
    const angle = (Math.PI * 2 * i) / rayCount;
    const hit = castVisionRay(tiles, originX, originY, angle, ambientRadiusPx, wallPenetrationPx);
    points.push({ x: hit.x, y: hit.y });
  }
  return points;
}

export interface AccessibleMaskResult {
  mask: Uint8Array;
  accessibleCount: number;
  reachableOpenCount: number;
}

/**
 * Flood-fills open walkable/transparent corridors from every active observer tile.
 * Mask values:
 * - `2`: reachable open floor / bridge / corridor tile connected to at least one observer
 * - `1`: opaque `TileType.WALL` or `TileType.BLOCK` tile 8-adjacent to a `2` tile (frames unlocked corridors)
 * - `0`: sealed/inaccessible tile beyond closed walls or destructible blocks (rendered solid #000000 & culled)
 */
export function computeAccessibleTileMask(
  tiles: readonly (readonly TileType[])[],
  observers: readonly Pick<VisionObserver, 'x' | 'y'>[],
  options: {
    voidMask?: readonly (readonly boolean[])[];
    isVoidBridged?: (gx: number, gy: number) => boolean;
    outMask?: Uint8Array;
    queueBuf?: Int32Array;
  } = {}
): AccessibleMaskResult {
  const gridH = tiles.length;
  const gridW = tiles[0]?.length ?? 0;
  const total = gridW * gridH;
  const mask =
    options.outMask && options.outMask.length >= total
      ? options.outMask.subarray(0, total)
      : new Uint8Array(total);
  mask.fill(0);

  if (gridW === 0 || gridH === 0 || observers.length === 0) {
    return { mask, accessibleCount: 0, reachableOpenCount: 0 };
  }

  const queue =
    options.queueBuf && options.queueBuf.length >= total
      ? options.queueBuf
      : new Int32Array(total);
  const voidMask = options.voidMask;
  const isVoidBridged = options.isVoidBridged;
  const isOpenTile = (gx: number, gy: number): boolean => {
    if (gx < 0 || gy < 0 || gx >= gridW || gy >= gridH) return false;
    const t = tiles[gy]?.[gx];
    if (t === undefined || t === TileType.WALL || t === TileType.BLOCK) return false;
    if (voidMask?.[gy]?.[gx] && !isVoidBridged?.(gx, gy)) return false;
    return true;
  };

  let head = 0;
  let tail = 0;
  let reachableOpenCount = 0;

  const enqueueOpen = (gx: number, gy: number): void => {
    if (!isOpenTile(gx, gy)) return;
    const idx = gy * gridW + gx;
    if (mask[idx] === 2) return;
    mask[idx] = 2;
    queue[tail++] = idx;
    reachableOpenCount += 1;
  };

  for (let i = 0; i < observers.length; i++) {
    const obsGx = Math.floor(observers[i].x / TILE_SIZE);
    const obsGy = Math.floor(observers[i].y / TILE_SIZE);
    if (obsGx < 0 || obsGy < 0 || obsGx >= gridW || obsGy >= gridH) continue;
    if (isOpenTile(obsGx, obsGy)) {
      enqueueOpen(obsGx, obsGy);
    } else {
      // Fallback if observer temporarily overlaps a block/wall edge
      const obsIdx = obsGy * gridW + obsGx;
      mask[obsIdx] = 1;
      enqueueOpen(obsGx + 1, obsGy);
      enqueueOpen(obsGx - 1, obsGy);
      enqueueOpen(obsGx, obsGy + 1);
      enqueueOpen(obsGx, obsGy - 1);
    }
  }

  // 4-way cardinal BFS through open tiles
  while (head < tail) {
    const idx = queue[head++];
    const gx = idx % gridW;
    const gy = (idx - gx) / gridW;
    if (gx > 0) enqueueOpen(gx - 1, gy);
    if (gx + 1 < gridW) enqueueOpen(gx + 1, gy);
    if (gy > 0) enqueueOpen(gx, gy - 1);
    if (gy + 1 < gridH) enqueueOpen(gx, gy + 1);
  }

  let accessibleCount = reachableOpenCount;

  // Frame unlocked corridors with their immediate 8-adjacent WALL/BLOCK shell (value 1).
  // Never mark EMPTY cells via diagonal adjacency so diagonal rooms behind two blocks stay sealed (0).
  for (let i = 0; i < tail; i++) {
    const idx = queue[i];
    const gx = idx % gridW;
    const gy = (idx - gx) / gridW;
    const minY = gy > 0 ? gy - 1 : 0;
    const maxY = gy + 1 < gridH ? gy + 1 : gridH - 1;
    const minX = gx > 0 ? gx - 1 : 0;
    const maxX = gx + 1 < gridW ? gx + 1 : gridW - 1;
    for (let ny = minY; ny <= maxY; ny++) {
      const rowOffset = ny * gridW;
      const tileRow = tiles[ny];
      for (let nx = minX; nx <= maxX; nx++) {
        const nIdx = rowOffset + nx;
        if (mask[nIdx] !== 0) continue;
        const t = tileRow?.[nx];
        if (t === TileType.WALL || t === TileType.BLOCK) {
          mask[nIdx] = 1;
          accessibleCount += 1;
        }
      }
    }
  }

  return { mask, accessibleCount, reachableOpenCount };
}

export function isTileMaskAccessible(
  mask: Uint8Array | null | undefined,
  gridW: number,
  gridH: number,
  gx: number,
  gy: number
): boolean {
  if (!mask || gridW <= 0 || gridH <= 0) return true;
  if (gx < 0 || gy < 0 || gx >= gridW || gy >= gridH) return false;
  return mask[gy * gridW + gx] > 0;
}

export function isRectMaskAccessible(
  mask: Uint8Array | null | undefined,
  gridW: number,
  gridH: number,
  rx: number,
  ry: number,
  rw: number,
  rh: number
): boolean {
  if (!mask || gridW <= 0 || gridH <= 0) return true;
  const minGx = Math.max(0, Math.floor((rx + 1) / TILE_SIZE));
  const maxGx = Math.min(gridW - 1, Math.floor((rx + Math.max(1, rw) - 1) / TILE_SIZE));
  const minGy = Math.max(0, Math.floor((ry + 1) / TILE_SIZE));
  const maxGy = Math.min(gridH - 1, Math.floor((ry + Math.max(1, rh) - 1) / TILE_SIZE));
  for (let gy = minGy; gy <= maxGy; gy++) {
    const rowOffset = gy * gridW;
    for (let gx = minGx; gx <= maxGx; gx++) {
      if (mask[rowOffset + gx] > 0) return true;
    }
  }
  return false;
}

export function computeObserverTileKey(
  observers: readonly Pick<VisionObserver, 'x' | 'y'>[]
): string {
  if (observers.length === 0) return '';
  if (observers.length === 1) {
    return `${Math.floor(observers[0].x / TILE_SIZE)},${Math.floor(observers[0].y / TILE_SIZE)}`;
  }
  let key = '';
  for (let i = 0; i < observers.length; i++) {
    if (i > 0) key += '|';
    key += `${Math.floor(observers[i].x / TILE_SIZE)},${Math.floor(observers[i].y / TILE_SIZE)}`;
  }
  return key;
}

