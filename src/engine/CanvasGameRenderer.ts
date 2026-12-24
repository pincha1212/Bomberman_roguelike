import { BOMB_VARIANTS } from '../game/bombs';
import {
  collectPrioritizedDynamicLights,
  computeLightIlluminationAt,
  DynamicLight2D,
  ExplosionAfterglow,
  QUALITY_LIGHT_BUDGET,
} from '../game/lighting';
import { isBombTelegraphVisibleTo, shouldShareVisionWith } from '../game/modes';
import { getConnectionRiseProgress } from '../game/platforms';
import { getPetEffectiveBonuses } from '../game/pets';
import { CLASSIC_ARENA_PALETTE, getWorldBiomeByTheme } from '../game/powerups';
import {
  computeEntityPriorityAlpha,
  computePlayerVisibilityAlpha,
  getPlayerVisionProfile,
  stepVisibilityAlpha,
  VisionObserver,
} from '../game/vision';
import {
  BombEntity,
  BombVariantId,
  CastleCourtyardLayout,
  BossEntity,
  CameraMode,
  CollapseBlock,
  ConveyorBelt,
  EnemyEntity,
  ExplosionEntity,
  FloatingText,
  GameModeId,
  GamePhase,
  ItemPickup,
  MinecartEntity,
  PlayerState,
  PressureTrap,
  QualityLevel,
  RaisedPlatformLayer,
  RailSegment,
  SonarPing,
  TILE_SIZE,
  TileType,
  TrampolineEntity,
  WallThemeId,
} from '../game/types';
import {
  drawBlockTile2D,
  drawBomb2D,
  drawBombTelegraph2D,
  drawBoss2D,
  drawCompanionPet2D,
  drawConveyorBelt2D,
  drawDirtTile2D,
  drawEnemy2D,
  drawExplosion2D,
  drawFloaters2D,
  drawFloorTile2D,
  drawPickup2D,
  drawPlayer2D,
  drawPressureTrap2D,
  drawRoundedRect,
  drawSonarPings2D,
  drawTrampoline2D,
  drawWallTile2D,
  getTerrainSpriteVersion,
} from './sprites2d';
import {
  drawArenaSurfaceTile2D,
  drawBossArenaCenterMedallion2D,
  drawCornerBeaconGlows2D,
  drawFloorContactOcclusion2D,
} from './boardSprites';
import {
  drawCastleBlockTile2D,
  drawCastleCourtyardDetails2D,
  drawCastleFloorTile2D,
  drawCastlePlatformBridge2D,
  drawCastlePlatformElevation2D,
  drawCastleScorchTile2D,
  drawCastleVoidApron2D,
  drawCastleWallTile2D,
  getCastleSpriteVersion,
} from './castleCourtyardSprites';
import {
  drawGroundRailPass2D,
  drawMinecart2D,
  drawOverheadViaduct2D,
} from './minecartSprites';
import {
  drawFloorSpriteTile2D,
  pickFloorGrassKey,
} from './floorTilesetAtlas';
import {
  type AnyFloorTileKey,
  drawAnyFloorSpriteTile2D,
  drawRailedFloorComposite2D,
  getCombinedFloorTilesetVersion,
  isTransparentFloorOverlayKey,
} from './floorSpriteRegistry';
import { getOrthoTileSprite, isBridgeFloorKey, isCliffFloorKey, type OrthoTileKey } from './orthogonalAutotileAtlas';
import {
  buildCliffGeometry,
  getCliffMaterialBase,
  getCliffMaterialTint,
  selectCliffWallTextureKey,
  type CliffCornerPatch,
  type CliffDirection,
  type CliffMaterial,
  type CliffWallStack,
} from './terrainCliffs';

function drawAtTileRotation2D(ctx: CanvasRenderingContext2D, px: number, py: number, rotation: number, draw: (x: number, y: number) => void): void {
  const turns = ((Math.trunc(rotation) % 4) + 4) % 4;
  if (turns === 0) { draw(px, py); return; }
  ctx.save();
  ctx.translate(px + TILE_SIZE / 2, py + TILE_SIZE / 2);
  ctx.rotate((turns * Math.PI) / 2);
  draw(-TILE_SIZE / 2, -TILE_SIZE / 2);
  ctx.restore();
}


type CliffDrawPoint = { x: number; y: number };

const cliffRockTextureCache = new Map<string, HTMLCanvasElement>();

function getCliffRockTexture(key: OrthoTileKey): HTMLCanvasElement | null {
  const cached = cliffRockTextureCache.get(key);
  if (cached) return cached;
  const source = getOrthoTileSprite(key);
  if (!source) return null;

  const canvas = document.createElement('canvas');
  canvas.width = TILE_SIZE;
  canvas.height = TILE_SIZE;
  const textureCtx = canvas.getContext('2d');
  if (!textureCtx) return null;
  textureCtx.imageSmoothingEnabled = false;

  // Remove the source sprite's grass/parapet lip. Mid-wall texture must be rock only.
  const sourceY = key === 'pathCliff_4' ? 24 : key === 'pathCliff_5' ? 19 : 18;
  textureCtx.drawImage(
    source,
    0, sourceY, TILE_SIZE, TILE_SIZE - sourceY,
    0, 0, TILE_SIZE, TILE_SIZE
  );
  cliffRockTextureCache.set(key, canvas);
  return canvas;
}

function drawCliffTexturedPolygon(
  ctx: CanvasRenderingContext2D,
  points: readonly CliffDrawPoint[],
  material: CliffMaterial,
  lowerMaterial: CliffMaterial,
  delta: number,
  seed: number,
  direction: CliffDirection | 'corner',
  tileSize: number
): void {
  if (points.length < 3) return;
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const left = Math.min(...xs);
  const top = Math.min(...ys);
  const right = Math.max(...xs);
  const bottom = Math.max(...ys);
  const width = Math.max(1, right - left);
  const height = Math.max(1, bottom - top);
  const textureKey = selectCliffWallTextureKey(material, delta, seed);
  const texture = getCliffRockTexture(textureKey);

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
  ctx.closePath();
  ctx.clip();

  ctx.fillStyle = getCliffMaterialBase(material);
  ctx.fillRect(left, top, width, height);
  if (texture) {
    const pattern = ctx.createPattern(texture, 'repeat');
    if (pattern) {
      ctx.globalAlpha = 0.58;
      ctx.fillStyle = pattern;
      ctx.fillRect(left, top, width, height);
    }
  }

  ctx.globalAlpha = 0.24;
  ctx.globalCompositeOperation = 'multiply';
  ctx.fillStyle = getCliffMaterialTint(material);
  ctx.fillRect(left, top, width, height);
  ctx.globalAlpha = 0.12;
  ctx.fillStyle = getCliffMaterialTint(lowerMaterial);
  ctx.fillRect(left, top, width, height);
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;

  // No per-row mortar bands: the whole wall polygon is textured as one continuous face.
  ctx.restore();
}


function drawCliffWallStackBody(
  ctx: CanvasRenderingContext2D,
  stack: CliffWallStack
): { left: number; top: number; right: number; bottom: number } {
  const startX = stack.startX * TILE_SIZE;
  const startY = stack.startY * TILE_SIZE;
  const baseX = stack.baseX * TILE_SIZE;
  const baseY = stack.baseY * TILE_SIZE;
  let left = 0;
  let top = 0;
  let right = 0;
  let bottom = 0;

  const spanLength = Math.max(1, stack.spanLength);
  switch (stack.direction) {
    case 'south':
      left = startX;
      top = startY + TILE_SIZE;
      right = startX + spanLength * TILE_SIZE;
      bottom = baseY + TILE_SIZE;
      break;
    case 'north':
      left = startX;
      top = baseY;
      right = startX + spanLength * TILE_SIZE;
      bottom = startY;
      break;
    case 'east':
      left = startX + TILE_SIZE;
      top = startY;
      right = baseX + TILE_SIZE;
      bottom = startY + spanLength * TILE_SIZE;
      break;
    case 'west':
      left = baseX;
      top = startY;
      right = startX;
      bottom = startY + spanLength * TILE_SIZE;
      break;
  }

  // A direct one-cell drop still needs a visible rock face.
  if (right - left < 1) right = left + Math.max(5, getCliffMinimumFaceDepth(TILE_SIZE, stack.delta));
  if (bottom - top < 1) bottom = top + Math.max(5, getCliffMinimumFaceDepth(TILE_SIZE, stack.delta));

  const points: CliffDrawPoint[] = [
    { x: left, y: top },
    { x: right, y: top },
    { x: right, y: bottom },
    { x: left, y: bottom },
  ];
  drawCliffTexturedPolygon(
    ctx,
    points,
    stack.material,
    stack.lowerMaterial,
    stack.delta,
    stack.seed,
    stack.direction,
    TILE_SIZE
  );
  return { left, top, right, bottom };
}

function getCliffMinimumFaceDepth(tileSize: number, delta: number): number {
  return Math.round(tileSize * (0.22 + Math.max(0, delta - 1) * 0.14));
}

const cliffGrassCapCache = new Map<string, HTMLCanvasElement>();

function getCliffGrassCapTexture(key: OrthoTileKey): HTMLCanvasElement | null {
  const cached = cliffGrassCapCache.get(key);
  if (cached) return cached;
  const source = getOrthoTileSprite(key);
  if (!source) return null;

  const cap = document.createElement('canvas');
  cap.width = TILE_SIZE;
  cap.height = 9;
  const capCtx = cap.getContext('2d');
  if (!capCtx) return null;
  capCtx.imageSmoothingEnabled = false;
  capCtx.drawImage(source, 0, 0, TILE_SIZE, 13, 0, 0, TILE_SIZE, 9);
  cliffGrassCapCache.set(key, cap);
  return cap;
}

function drawCliffTopGrassEdge(
  ctx: CanvasRenderingContext2D,
  stack: CliffWallStack,
  bounds: { left: number; top: number; right: number; bottom: number }
): void {
  const horizontal = stack.direction === 'north' || stack.direction === 'south';
  const spanStart = horizontal ? bounds.left : bounds.top;
  const spanEnd = horizontal ? bounds.right : bounds.bottom;
  const span = Math.max(1, spanEnd - spanStart);
  const edge = stack.direction === 'south' ? bounds.top
    : stack.direction === 'north' ? bounds.bottom
      : stack.direction === 'east' ? bounds.left : bounds.right;
  const isGrass = stack.material === 'earth' || stack.material === 'moss' || stack.material === 'sand';
  const capSeed = Math.abs(Math.imul(stack.seed ^ 0x45d9f3b, 0x119de1f3));
  const capKey: OrthoTileKey = isGrass
    ? (capSeed % 2 === 0 ? 'pathCliff_0' : 'pathCliff_1')
    : (capSeed % 2 === 0 ? 'pathCliff_2' : 'pathCliff_3');
  const cap = getCliffGrassCapTexture(capKey);

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = isGrass ? '#496936' : getCliffMaterialTint(stack.material);
  if (horizontal) {
    ctx.fillRect(spanStart, edge - 4, span, 9);
    if (cap) {
      const pattern = ctx.createPattern(cap, 'repeat-x');
      if (pattern) {
        ctx.fillStyle = pattern;
        ctx.fillRect(spanStart, edge - 4, span, 9);
      }
    }
    ctx.fillStyle = 'rgba(15, 23, 42, 0.18)';
    ctx.fillRect(spanStart, edge + 4, span, 1);
  } else {
    ctx.fillRect(edge - 4, spanStart, 9, span);
    if (cap) {
      ctx.save();
      ctx.translate(edge + 4, spanStart);
      ctx.rotate(Math.PI / 2);
      const pattern = ctx.createPattern(cap, 'repeat-x');
      if (pattern) {
        ctx.fillStyle = pattern;
        ctx.fillRect(0, 0, span, 9);
      }
      ctx.restore();
    }
    ctx.fillStyle = 'rgba(15, 23, 42, 0.18)';
    ctx.fillRect(edge + 4, spanStart, 1, span);
  }
  ctx.restore();
}

function drawCliffBottomContact(
  ctx: CanvasRenderingContext2D,
  stack: CliffWallStack,
  bounds: { left: number; top: number; right: number; bottom: number }
): void {
  const horizontal = stack.direction === 'north' || stack.direction === 'south';
  const spanStart = horizontal ? bounds.left : bounds.top;
  const spanEnd = horizontal ? bounds.right : bounds.bottom;
  const span = Math.max(1, spanEnd - spanStart);
  const edge = stack.direction === 'south' ? bounds.bottom
    : stack.direction === 'north' ? bounds.top
      : stack.direction === 'east' ? bounds.right : bounds.left;

  ctx.save();
  ctx.fillStyle = 'rgba(2, 6, 23, 0.42)';
  if (horizontal) {
    ctx.fillRect(spanStart, edge - 2, span, 3);
    ctx.fillStyle = getCliffMaterialBase(stack.lowerMaterial);
    ctx.globalAlpha = 0.48;
    ctx.fillRect(spanStart, edge + 1, span, 3);
  } else {
    ctx.fillRect(edge - 2, spanStart, 3, span);
    ctx.fillStyle = getCliffMaterialBase(stack.lowerMaterial);
    ctx.globalAlpha = 0.48;
    ctx.fillRect(edge + 1, spanStart, 3, span);
  }
  ctx.restore();
}

function drawCliffWallStack(ctx: CanvasRenderingContext2D, stack: CliffWallStack): void {
  const bounds = drawCliffWallStackBody(ctx, stack);
  // top_edge: grass cap only on the first exposed row of the profile.
  drawCliffTopGrassEdge(ctx, stack, bounds);
  // bottom_base: contact shade only where the continuous rock face meets lower ground.
  drawCliffBottomContact(ctx, stack, bounds);
}

function drawCliffCornerPatch(ctx: CanvasRenderingContext2D, patch: CliffCornerPatch): void {
  const vx = patch.x * TILE_SIZE;
  const vy = patch.y * TILE_SIZE;
  const width = Math.max(3, Math.round(patch.depthX * TILE_SIZE));
  const height = Math.max(3, Math.round(patch.depthY * TILE_SIZE));
  let left = vx;
  let top = vy;
  if (patch.quadrant === 'northWest' || patch.quadrant === 'southWest') left -= width;
  if (patch.quadrant === 'northWest' || patch.quadrant === 'northEast') top -= height;
  const points: CliffDrawPoint[] = [
    { x: left, y: top },
    { x: left + width, y: top },
    { x: left + width, y: top + height },
    { x: left, y: top + height },
  ];
  const seed = (patch.x * 73856093) ^ (patch.y * 19349663) ^ patch.highMask ^ (patch.lowMask << 4);
  drawCliffTexturedPolygon(
    ctx, points, patch.material, patch.lowerMaterial, patch.delta, seed, 'corner', TILE_SIZE
  );
}

function drawDynamicTerrainCliffs2D(
  ctx: CanvasRenderingContext2D,
  elevationMap?: number[][],
  floorSprites?: (AnyFloorTileKey | null)[][],
  voidMask?: boolean[][],
  wallTheme: WallThemeId = 'stone'
): void {
  if (!elevationMap || elevationMap.length === 0) return;
  const geometry = buildCliffGeometry({
    elevationMap,
    materialMap: floorSprites,
    voidMask,
    fallbackTheme: wallTheme,
  });
  if (geometry.stacks.length === 0 && geometry.corners.length === 0) return;

  for (const stack of geometry.stacks) drawCliffWallStack(ctx, stack);
  for (const corner of geometry.corners) drawCliffCornerPatch(ctx, corner);
}

export interface RenderFrameInput {
  phase: GamePhase;
  gameMode?: GameModeId;
  cameraMode: CameraMode;
  tiles: TileType[][];
  tileRotations?: number[][];
  floorSprites?: (AnyFloorTileKey | null)[][];
  floorRotations?: number[][];
  platformOverlays?: (OrthoTileKey | null)[][];
  elevationMap?: number[][];
  voidMask?: boolean[][];
  platform?: RaisedPlatformLayer | null;
  castleLayout?: CastleCourtyardLayout | null;
  dirtTiles?: boolean[][];
  gridRevision: number;
  mapSalt?: number;
  wallTheme?: WallThemeId;
  bombs: BombEntity[];
  explosions: ExplosionEntity[];
  afterglows?: ExplosionAfterglow[];
  items: ItemPickup[];
  enemies: EnemyEntity[];
  boss: BossEntity | null;
  player: PlayerState;
  players?: PlayerState[];
  fallingBlocks: CollapseBlock[];
  floaters: FloatingText[];
  trampolines: TrampolineEntity[];
  conveyors?: ConveyorBelt[];
  traps?: PressureTrap[];
  rails?: RailSegment[];
  minecarts?: MinecartEntity[];
  sonarPings?: SonarPing[];
  sonarRevealMs?: number;
  shakeTrauma: number;
  animTimeMs: number;
  dtSec: number;
  quality: QualityLevel;
}

const TERRAIN_PADDING_TILES = 7;
const TERRAIN_PADDING_PX = TERRAIN_PADDING_TILES * TILE_SIZE;
const MAX_PARTICLES = 320;

type ParticleKind = 'square' | 'ember' | 'shard' | 'smoke';

interface Particle2D {
  active: boolean;
  kind: ParticleKind;
  floorLevel: 0 | 1;
  x: number;
  y: number;
  vx: number;
  vy: number;
  ay: number;
  drag: number;
  size: number;
  color: string;
  life: number;
  maxLife: number;
}

export class CanvasGameRenderer {
  private mountEl: HTMLElement;
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private terrainCanvas: HTMLCanvasElement;
  private terrainCtx: CanvasRenderingContext2D;
  private darknessCanvas: HTMLCanvasElement;
  private darknessCtx: CanvasRenderingContext2D;
  private resizeObserver: ResizeObserver;
  private resizeBound: () => void;
  private rafId: number | null = null;

  private viewportW = 1280;
  private viewportH = 720;
  private dpr = 1;

  private cachedTerrainRevision = -1;
  private cachedTerrainSpriteVersion = -1;
  private cachedCastleVariant = 0;
  private cachedCastleSpriteVersion = -1;
  private cachedFloorSpriteVersion = -1;
  private cachedMapSalt = 0;
  private cachedWallTheme: WallThemeId = 'stone';
  private cachedGridW = 0;
  private cachedGridH = 0;
  private cachedBgGrad: CanvasGradient | null = null;
  private cachedBgTheme: WallThemeId = 'stone';
  private cachedBgIsCastle = false;
  private cachedBgW = 0;
  private cachedBgH = 0;

  private camX = 360;
  private camY = 360;
  private camZoom = 1;
  private smoothedVisorRadius = 268;
  private topHudInsetPx = 0;
  private glowSpriteCache = new Map<string, HTMLCanvasElement>();

  private particlePool: Particle2D[] = Array.from({ length: MAX_PARTICLES }, () => ({
    active: false,
    kind: 'square',
    floorLevel: 0,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    ay: 0,
    drag: 4.5,
    size: 3,
    color: '#ffffff',
    life: 0,
    maxLife: 1,
  }));
  private particleCursor = 0;
  private entityVisibilityAlpha = new Map<string, number>();

  private getGlowSprite(tintColor: string, coreColor: string): HTMLCanvasElement {
    const cacheKey = `${tintColor}|${coreColor}`;
    const existing = this.glowSpriteCache.get(cacheKey);
    if (existing) return existing;

    const size = 128;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const gctx = c.getContext('2d');
    if (gctx) {
      const half = size / 2;
      const grad = gctx.createRadialGradient(half, half, 2, half, half, half);
      grad.addColorStop(0, `${coreColor}aa`);
      grad.addColorStop(0.28, `${tintColor}66`);
      grad.addColorStop(0.65, `${tintColor}22`);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      gctx.fillStyle = grad;
      gctx.fillRect(0, 0, size, size);
    }
    this.glowSpriteCache.set(cacheKey, c);
    return c;
  }

  constructor(mountEl: HTMLElement) {
    this.mountEl = mountEl;
    this.canvas = document.createElement('canvas');
    this.canvas.className = 'arcade-canvas block w-full h-full';
    this.canvas.setAttribute('aria-label', 'Tablero de Bomberman Arcade 2D');
    this.mountEl.innerHTML = '';
    this.mountEl.appendChild(this.canvas);

    const ctx = this.canvas.getContext('2d', { alpha: false });
    if (!ctx) {
      throw new Error('2D canvas context unavailable');
    }
    ctx.imageSmoothingEnabled = false;
    this.ctx = ctx;

    this.terrainCanvas = document.createElement('canvas');
    const tCtx = this.terrainCanvas.getContext('2d');
    if (!tCtx) {
      throw new Error('Offscreen 2D canvas context unavailable');
    }
    tCtx.imageSmoothingEnabled = false;
    this.terrainCtx = tCtx;

    this.darknessCanvas = document.createElement('canvas');
    const dCtx = this.darknessCanvas.getContext('2d');
    if (!dCtx) {
      throw new Error('Darkness 2D canvas context unavailable');
    }
    this.darknessCtx = dCtx;

    this.resizeBound = () => this.handleResize();
    this.handleResize();
    this.resizeObserver = new ResizeObserver(this.resizeBound);
    this.resizeObserver.observe(this.mountEl);
    window.addEventListener('resize', this.resizeBound);
  }

  private handleResize(): void {
    const rect = this.mountEl.getBoundingClientRect();
    const winW = window.innerWidth || 1280;
    const winH = window.innerHeight || 720;
    const w = Math.max(320, Math.floor(rect.width > 0 ? Math.min(rect.width, winW) : winW));
    const h = Math.max(240, Math.floor(rect.height > 0 ? Math.min(rect.height, winH) : winH));
    const dpr = Math.min(1.5, window.devicePixelRatio || 1);

    this.viewportW = w;
    this.viewportH = h;
    this.dpr = dpr;

    const targetW = Math.round(w * dpr);
    const targetH = Math.round(h * dpr);
    if (this.canvas.width !== targetW || this.canvas.height !== targetH) {
      this.canvas.width = targetW;
      this.canvas.height = targetH;
    }
  }

  private timerId: number | null = null;

  public scheduleNextFrame(cb: (nowMs: number) => void, workMs = 0, isTitle = false): void {
    if (isTitle) {
      // Title backdrop is dimmed behind menus; ~20-25fps keeps CPU/compositor snappy for UI interaction
      this.timerId = window.setTimeout(() => {
        this.timerId = null;
        this.rafId = window.requestAnimationFrame(cb);
      }, 45);
    } else if (workMs > 8 || navigator.webdriver) {
      // Under heavy CPU/software rasterization (or automated browser), yield ~36ms so compositor & input stay responsive
      this.timerId = window.setTimeout(() => {
        this.timerId = null;
        this.rafId = window.requestAnimationFrame(cb);
      }, 36);
    } else {
      this.rafId = window.requestAnimationFrame(cb);
    }
  }

  public cancelScheduledFrame(): void {
    if (this.timerId !== null) {
      window.clearTimeout(this.timerId);
      this.timerId = null;
    }
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  public dispose(): void {
    this.cancelScheduledFrame();
    this.resizeObserver.disconnect();
    window.removeEventListener('resize', this.resizeBound);
    this.clearParticles();
    if (this.canvas.parentElement === this.mountEl) {
      this.mountEl.removeChild(this.canvas);
    }
  }

  public invalidateTerrain(): void {
    this.cachedTerrainRevision = -1;
  }

  public setTopHudInsetPx(px: number): void {
    this.topHudInsetPx = Number.isFinite(px) ? Math.max(0, Math.round(px)) : 0;
  }

  public updateTerrainTile(
    gx: number,
    gy: number,
    tiles: TileType[][],
    mapSalt = 0,
    dirtTiles?: boolean[][],
    wallTheme: WallThemeId = 'stone',
    castleLayout: CastleCourtyardLayout | null = null,
    tileRotations?: number[][],
    floorSprites?: (AnyFloorTileKey | null)[][],
    floorRotations?: number[][],
    voidMask?: boolean[][],
    platformOverlays?: (OrthoTileKey | null)[][],
    elevationMap?: number[][]
  ): void {
    const tCtx = this.terrainCtx;
    const gridH = tiles.length;
    const gridW = tiles[0]?.length ?? 0;
    if (gridW === 0 || gridH === 0) return;

    const minX = Math.max(0, gx - 1);
    const maxX = Math.min(gridW - 1, gx + 1);
    const minY = Math.max(0, gy - 1);
    const maxY = Math.min(gridH - 1, gy + 1);

    const isVoid = (x: number, y: number) => Boolean(voidMask?.[y]?.[x]);
    const isVoidBridged = (x: number, y: number) =>
      isVoid(x, y) &&
      (isBridgeFloorKey(floorSprites?.[y]?.[x] ?? null) ||
        isBridgeFloorKey(platformOverlays?.[y]?.[x] ?? null));

    tCtx.save();
    tCtx.translate(TERRAIN_PADDING_PX, TERRAIN_PADDING_PX);
    tCtx.beginPath();
    tCtx.rect(
      minX * TILE_SIZE,
      minY * TILE_SIZE,
      (maxX - minX + 1) * TILE_SIZE,
      (maxY - minY + 1) * TILE_SIZE
    );
    tCtx.clip();

    tCtx.clearRect(
      minX * TILE_SIZE,
      minY * TILE_SIZE,
      (maxX - minX + 1) * TILE_SIZE,
      (maxY - minY + 1) * TILE_SIZE
    );

    // Pass 1: Biome floor tiles (draw bridges & railed custom floors directly over ground or void abyss)
    for (let ty = minY; ty <= maxY; ty++) {
      for (let tx = minX; tx <= maxX; tx++) {
        const storedFloorKey = floorSprites?.[ty]?.[tx] ?? null;
        const customFloorKey = elevationMap?.length && isCliffFloorKey(storedFloorKey) ? null : storedFloorKey;
        const railingKey = platformOverlays?.[ty]?.[tx] ?? null;
        if (isVoid(tx, ty)) {
          if (railingKey) {
            if (
              !drawRailedFloorComposite2D(
                tCtx,
                customFloorKey,
                floorRotations?.[ty]?.[tx] ?? 0,
                railingKey,
                0,
                tx * TILE_SIZE,
                ty * TILE_SIZE,
                TILE_SIZE
              )
            ) {
              drawAnyFloorSpriteTile2D(tCtx, railingKey, tx * TILE_SIZE, ty * TILE_SIZE, 0, TILE_SIZE);
            }
          } else if (isBridgeFloorKey(customFloorKey) && customFloorKey) {
            drawAnyFloorSpriteTile2D(tCtx, customFloorKey, tx * TILE_SIZE, ty * TILE_SIZE, floorRotations?.[ty]?.[tx] ?? 0, TILE_SIZE);
          }
          continue;
        }
        if (railingKey) {
          if (castleLayout) {
            drawCastleFloorTile2D(tCtx, tx, ty, tx * TILE_SIZE, ty * TILE_SIZE, castleLayout);
          } else if (!drawFloorSpriteTile2D(tCtx, pickFloorGrassKey(tx, ty), tx * TILE_SIZE, ty * TILE_SIZE, 0, TILE_SIZE)) {
            drawFloorTile2D(tCtx, tx, ty, tx * TILE_SIZE, ty * TILE_SIZE, CLASSIC_ARENA_PALETTE, wallTheme, gridW, gridH);
          }
          if (
            drawRailedFloorComposite2D(
              tCtx,
              customFloorKey,
              floorRotations?.[ty]?.[tx] ?? 0,
              railingKey,
              0,
              tx * TILE_SIZE,
              ty * TILE_SIZE,
              TILE_SIZE
            ) ||
            drawAnyFloorSpriteTile2D(tCtx, railingKey, tx * TILE_SIZE, ty * TILE_SIZE, 0, TILE_SIZE)
          ) {
            continue;
          }
        }
        if (customFloorKey) {
          if (isTransparentFloorOverlayKey(customFloorKey)) {
            if (castleLayout) {
              drawCastleFloorTile2D(tCtx, tx, ty, tx * TILE_SIZE, ty * TILE_SIZE, castleLayout);
            } else if (!drawFloorSpriteTile2D(tCtx, pickFloorGrassKey(tx, ty), tx * TILE_SIZE, ty * TILE_SIZE, 0, TILE_SIZE)) {
              drawFloorTile2D(tCtx, tx, ty, tx * TILE_SIZE, ty * TILE_SIZE, CLASSIC_ARENA_PALETTE, wallTheme, gridW, gridH);
            }
          }
          if (drawAnyFloorSpriteTile2D(tCtx, customFloorKey, tx * TILE_SIZE, ty * TILE_SIZE, floorRotations?.[ty]?.[tx] ?? 0, TILE_SIZE)) {
            continue;
          }
        }
        if (castleLayout) {
          drawCastleFloorTile2D(tCtx, tx, ty, tx * TILE_SIZE, ty * TILE_SIZE, castleLayout);
        } else if (wallTheme === 'stone' && drawFloorSpriteTile2D(tCtx, pickFloorGrassKey(tx, ty), tx * TILE_SIZE, ty * TILE_SIZE, 0, TILE_SIZE)) {
          continue;
        } else {
          drawFloorTile2D(tCtx, tx, ty, tx * TILE_SIZE, ty * TILE_SIZE, CLASSIC_ARENA_PALETTE, wallTheme, gridW, gridH);
        }
      }
    }

    // Pass 2: Explosion-scorched blast marks
    if (dirtTiles) {
      const dMinX = Math.max(0, minX - 1);
      const dMaxX = Math.min(gridW - 1, maxX + 1);
      const dMinY = Math.max(0, minY - 1);
      const dMaxY = Math.min(gridH - 1, maxY + 1);
      for (let ty = dMinY; ty <= dMaxY; ty++) {
        for (let tx = dMinX; tx <= dMaxX; tx++) {
          if (isVoid(tx, ty)) continue;
          if (dirtTiles[ty]?.[tx] && tiles[ty][tx] !== TileType.WALL) {
            if (castleLayout) {
              drawCastleScorchTile2D(tCtx, tx, ty, tx * TILE_SIZE, ty * TILE_SIZE);
            } else {
              drawDirtTile2D(tCtx, tx, ty, tx * TILE_SIZE, ty * TILE_SIZE, wallTheme);
            }
          }
        }
      }
    }

    // Pass 2.5: Wall-to-floor ambient occlusion & cast south shadows
    for (let ty = minY; ty <= maxY; ty++) {
      for (let tx = minX; tx <= maxX; tx++) {
        if (isVoid(tx, ty)) continue;
        drawFloorContactOcclusion2D(tCtx, tx, ty, tx * TILE_SIZE, ty * TILE_SIZE, tiles);
      }
    }

    // Pass 3: Walls and destructible blocks
    for (let ty = minY; ty <= maxY; ty++) {
      for (let tx = minX; tx <= maxX; tx++) {
        const bridgedVoid = isVoidBridged(tx, ty);
        if (isVoid(tx, ty) && !bridgedVoid) continue;
        const tileType = tiles[ty][tx];
        if (!bridgedVoid && tileType === TileType.WALL) {
          drawAtTileRotation2D(tCtx, tx * TILE_SIZE, ty * TILE_SIZE, tileRotations?.[ty]?.[tx] ?? 0, (px, py) => {
            if (castleLayout) drawCastleWallTile2D(tCtx, tx, ty, px, py, tiles, castleLayout);
            else drawWallTile2D(tCtx, tx, ty, px, py, CLASSIC_ARENA_PALETTE, tiles, wallTheme);
          });
        } else if (tileType === TileType.BLOCK) {
          drawAtTileRotation2D(tCtx, tx * TILE_SIZE, ty * TILE_SIZE, tileRotations?.[ty]?.[tx] ?? 0, (px, py) => {
            if (castleLayout) drawCastleBlockTile2D(tCtx, px, py, tx, ty, mapSalt);
            else drawBlockTile2D(tCtx, px, py, CLASSIC_ARENA_PALETTE, tx, ty, mapSalt, wallTheme);
          });
        }
      }
    }

    // Pass 3.5: Subtle 2.5D cliff skirt where an active tile drops off into unbridged void
    if (voidMask) {
      for (let ty = minY; ty <= maxY; ty++) {
        for (let tx = minX; tx <= maxX; tx++) {
          if (isVoid(tx, ty) && !isVoidBridged(tx, ty)) continue;
          const x = tx * TILE_SIZE;
          const y = ty * TILE_SIZE;
          if (ty + 1 < gridH && isVoid(tx, ty + 1) && !isVoidBridged(tx, ty + 1)) {
            tCtx.fillStyle = '#0f172a';
            tCtx.fillRect(x, y + TILE_SIZE, TILE_SIZE, 10);
            tCtx.fillStyle = 'rgba(0,0,0,0.45)';
            tCtx.fillRect(x, y + TILE_SIZE + 10, TILE_SIZE, 6);
          }
          if (tx + 1 < gridW && isVoid(tx + 1, ty) && !isVoidBridged(tx + 1, ty)) {
            tCtx.fillStyle = 'rgba(0,0,0,0.45)';
            tCtx.fillRect(x + TILE_SIZE, y, 5, TILE_SIZE);
          }
        }
      }
    }

    // Pass 3.6: merged, material-aware cliffs generated from the elevation field.
    drawDynamicTerrainCliffs2D(tCtx, elevationMap, floorSprites, voidMask, wallTheme);

    tCtx.restore();
  }

  public clearParticles(): void {
    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.particlePool[i].active = false;
    }
    this.particleCursor = 0;
  }

  private allocParticle(
    kind: ParticleKind,
    x: number,
    y: number,
    vx: number,
    vy: number,
    ay: number,
    drag: number,
    size: number,
    color: string,
    maxLife: number,
    floorLevel: 0 | 1 = 0
  ): void {
    const slot = this.particlePool[this.particleCursor];
    this.particleCursor = (this.particleCursor + 1) % MAX_PARTICLES;
    slot.active = true;
    slot.kind = kind;
    slot.floorLevel = floorLevel;
    slot.x = x;
    slot.y = y;
    slot.vx = vx;
    slot.vy = vy;
    slot.ay = ay;
    slot.drag = drag;
    slot.size = size;
    slot.color = color;
    slot.life = maxLife;
    slot.maxLife = maxLife;
  }

  public spawnBurstPx(
    px: number,
    py: number,
    colorHex: string,
    count: number,
    speedScale = 1,
    floorLevel: 0 | 1 = 0
  ): void {
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.45;
      const speed = (65 + Math.random() * 135) * speedScale;
      const maxLife = 0.24 + Math.random() * 0.24;
      this.allocParticle(
        'square',
        px,
        py,
        Math.cos(angle) * speed,
        Math.sin(angle) * speed,
        0,
        4.5,
        2.5 + Math.random() * 3.5,
        colorHex,
        maxLife,
        floorLevel
      );
    }
  }

  public spawnBombExplosionFx(
    px: number,
    py: number,
    variant: BombVariantId = 'classic',
    isBoss = false,
    floorLevel: 0 | 1 = 0
  ): void {
    const spec = BOMB_VARIANTS[variant] ?? BOMB_VARIANTS.classic;
    const count = isBoss ? 24 : 18;
    const emberKind: ParticleKind = variant === 'cryo' ? 'shard' : 'ember';
    for (let i = 0; i < count; i++) {
      const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
      const speed = (95 + Math.random() * 175) * (isBoss ? 1.2 : 1);
      const color = i % 3 === 0 ? spec.coreFire : i % 2 === 0 ? spec.midFire : spec.particleColor;
      this.allocParticle(
        emberKind,
        px + (Math.random() - 0.5) * 8,
        py + (Math.random() - 0.5) * 8,
        Math.cos(angle) * speed,
        Math.sin(angle) * speed - 18,
        variant === 'cryo' ? 35 : -25,
        3.2,
        2.8 + Math.random() * 3.4,
        color,
        0.28 + Math.random() * 0.26,
        floorLevel
      );
    }
    // Soft smoke plumes
    for (let s = 0; s < 5; s++) {
      const ang = Math.random() * Math.PI * 2;
      const sp = 28 + Math.random() * 44;
      this.allocParticle(
        'smoke',
        px + (Math.random() - 0.5) * 14,
        py + (Math.random() - 0.5) * 14,
        Math.cos(ang) * sp,
        Math.sin(ang) * sp - 24,
        -20,
        2.4,
        8 + Math.random() * 6,
        variant === 'cryo' ? '#bae6fd' : '#475569',
        0.42 + Math.random() * 0.25,
        floorLevel
      );
    }
  }

  public spawnVentEmbersPx(px: number, py: number, count: number, intense = false, floorLevel: 0 | 1 = 0): void {
    const palette = ['#fb923c', '#facc15', '#f97316', '#ffedd5'];
    for (let i = 0; i < count; i++) {
      const spreadX = (Math.random() - 0.5) * (intense ? 26 : 18);
      const speedX = (Math.random() - 0.5) * (intense ? 46 : 24);
      const speedY = -(intense ? 75 + Math.random() * 95 : 28 + Math.random() * 44);
      const maxLife = intense ? 0.34 + Math.random() * 0.28 : 0.28 + Math.random() * 0.24;
      this.allocParticle(
        'ember',
        px + spreadX,
        py - Math.random() * 6,
        speedX,
        speedY,
        intense ? -65 : -35,
        3.8,
        intense ? 2 + Math.random() * 2 : 1.6 + Math.random() * 1.4,
        palette[Math.floor(Math.random() * palette.length)],
        maxLife,
        floorLevel
      );
    }
  }

  private ensureTerrainCache(
    tiles: TileType[][],
    gridRevision: number,
    mapSalt = 0,
    dirtTiles?: boolean[][],
    wallTheme: WallThemeId = 'stone',
    castleLayout: CastleCourtyardLayout | null = null,
    tileRotations?: number[][],
    floorSprites?: (AnyFloorTileKey | null)[][],
    floorRotations?: number[][],
    voidMask?: boolean[][],
    platformOverlays?: (OrthoTileKey | null)[][],
    elevationMap?: number[][]
  ): void {
    const gridH = tiles.length;
    const gridW = tiles[0]?.length ?? 0;
    if (gridW === 0 || gridH === 0) return;
    const isVoid = (x: number, y: number) => Boolean(voidMask?.[y]?.[x]);
    const isVoidBridged = (x: number, y: number) =>
      isVoid(x, y) &&
      (isBridgeFloorKey(floorSprites?.[y]?.[x] ?? null) ||
        isBridgeFloorKey(platformOverlays?.[y]?.[x] ?? null));

    const spriteVersion = getTerrainSpriteVersion();
    const castleSpriteVersion = getCastleSpriteVersion();
    const floorSpriteVersion = getCombinedFloorTilesetVersion();
    const castleVariant = castleLayout?.variant ?? 0;
    if (
      this.cachedTerrainRevision === gridRevision &&
      this.cachedTerrainSpriteVersion === spriteVersion &&
      this.cachedCastleVariant === castleVariant &&
      this.cachedCastleSpriteVersion === castleSpriteVersion &&
      this.cachedFloorSpriteVersion === floorSpriteVersion &&
      this.cachedMapSalt === mapSalt &&
      this.cachedWallTheme === wallTheme &&
      this.cachedGridW === gridW &&
      this.cachedGridH === gridH
    ) {
      return;
    }

    this.cachedTerrainRevision = gridRevision;
    this.cachedTerrainSpriteVersion = spriteVersion;
    this.cachedCastleVariant = castleVariant;
    this.cachedCastleSpriteVersion = castleSpriteVersion;
    this.cachedFloorSpriteVersion = floorSpriteVersion;
    this.cachedMapSalt = mapSalt;
    this.cachedWallTheme = wallTheme;
    this.cachedGridW = gridW;
    this.cachedGridH = gridH;

    const worldW = gridW * TILE_SIZE;
    const worldH = gridH * TILE_SIZE;
    const canvasW = worldW + TERRAIN_PADDING_PX * 2;
    const canvasH = worldH + TERRAIN_PADDING_PX * 2;
    if (this.terrainCanvas.width !== canvasW || this.terrainCanvas.height !== canvasH) {
      this.terrainCanvas.width = canvasW;
      this.terrainCanvas.height = canvasH;
    }

    const tCtx = this.terrainCtx;
    tCtx.clearRect(0, 0, canvasW, canvasH);
    tCtx.save();
    tCtx.translate(TERRAIN_PADDING_PX, TERRAIN_PADDING_PX);

    // Pass 1: Biome floor tiles inside active arena (draw bridges over void abyss, leave unbridged void empty)
    const hasCutouts = Boolean(voidMask?.some((row) => row.some(Boolean)));
    for (let gy = -TERRAIN_PADDING_TILES; gy < gridH + TERRAIN_PADDING_TILES; gy++) {
      for (let gx = -TERRAIN_PADDING_TILES; gx < gridW + TERRAIN_PADDING_TILES; gx++) {
        const inside = gx >= 0 && gy >= 0 && gx < gridW && gy < gridH;
        if (inside && isVoid(gx, gy)) {
          const storedFloorKey = floorSprites?.[gy]?.[gx] ?? null;
          const customFloorKey = elevationMap?.length && isCliffFloorKey(storedFloorKey) ? null : storedFloorKey;
          const railingKey = platformOverlays?.[gy]?.[gx] ?? null;
          if (railingKey) {
            if (
              !drawRailedFloorComposite2D(
                tCtx,
                customFloorKey,
                floorRotations?.[gy]?.[gx] ?? 0,
                railingKey,
                0,
                gx * TILE_SIZE,
                gy * TILE_SIZE,
                TILE_SIZE
              )
            ) {
              drawAnyFloorSpriteTile2D(tCtx, railingKey, gx * TILE_SIZE, gy * TILE_SIZE, 0, TILE_SIZE);
            }
          } else if (isBridgeFloorKey(customFloorKey) && customFloorKey) {
            drawAnyFloorSpriteTile2D(tCtx, customFloorKey, gx * TILE_SIZE, gy * TILE_SIZE, floorRotations?.[gy]?.[gx] ?? 0, TILE_SIZE);
          }
          continue;
        }
        if (inside) {
          const customFloorKey = floorSprites?.[gy]?.[gx] ?? null;
          const railingKey = platformOverlays?.[gy]?.[gx] ?? null;
          if (railingKey) {
            if (castleLayout) {
              drawCastleFloorTile2D(tCtx, gx, gy, gx * TILE_SIZE, gy * TILE_SIZE, castleLayout);
            } else if (!drawFloorSpriteTile2D(tCtx, pickFloorGrassKey(gx, gy), gx * TILE_SIZE, gy * TILE_SIZE, 0, TILE_SIZE)) {
              drawFloorTile2D(tCtx, gx, gy, gx * TILE_SIZE, gy * TILE_SIZE, CLASSIC_ARENA_PALETTE, wallTheme, gridW, gridH);
            }
            if (
              drawRailedFloorComposite2D(
                tCtx,
                customFloorKey,
                floorRotations?.[gy]?.[gx] ?? 0,
                railingKey,
                0,
                gx * TILE_SIZE,
                gy * TILE_SIZE,
                TILE_SIZE
              ) ||
              drawAnyFloorSpriteTile2D(tCtx, railingKey, gx * TILE_SIZE, gy * TILE_SIZE, 0, TILE_SIZE)
            ) {
              continue;
            }
          }
          if (customFloorKey) {
            if (isTransparentFloorOverlayKey(customFloorKey)) {
              if (castleLayout) {
                drawCastleFloorTile2D(tCtx, gx, gy, gx * TILE_SIZE, gy * TILE_SIZE, castleLayout);
              } else if (!drawFloorSpriteTile2D(tCtx, pickFloorGrassKey(gx, gy), gx * TILE_SIZE, gy * TILE_SIZE, 0, TILE_SIZE)) {
                drawFloorTile2D(tCtx, gx, gy, gx * TILE_SIZE, gy * TILE_SIZE, CLASSIC_ARENA_PALETTE, wallTheme, gridW, gridH);
              }
            }
            if (drawAnyFloorSpriteTile2D(tCtx, customFloorKey, gx * TILE_SIZE, gy * TILE_SIZE, floorRotations?.[gy]?.[gx] ?? 0, TILE_SIZE)) {
              continue;
            }
          }
        }
        if (castleLayout) {
          if (inside) {
            drawCastleFloorTile2D(tCtx, gx, gy, gx * TILE_SIZE, gy * TILE_SIZE, castleLayout);
          } else {
            drawCastleVoidApron2D(tCtx, gx, gy, gx * TILE_SIZE, gy * TILE_SIZE);
          }
        } else if (inside && wallTheme === 'stone' && drawFloorSpriteTile2D(tCtx, pickFloorGrassKey(gx, gy), gx * TILE_SIZE, gy * TILE_SIZE, 0, TILE_SIZE)) {
          continue;
        } else if (!inside && hasCutouts) {
          // Keep outer apron clean dark void so carved non-rectangular silhouettes pop sharply
          continue;
        } else {
          drawFloorTile2D(tCtx, gx, gy, gx * TILE_SIZE, gy * TILE_SIZE, CLASSIC_ARENA_PALETTE, wallTheme, gridW, gridH);
          if (inside) {
            const surface = castleLayout?.surfaceTiles[gy]?.[gx];
            if (surface) drawArenaSurfaceTile2D(tCtx, gx, gy, gx * TILE_SIZE, gy * TILE_SIZE, surface);
          }
        }
      }
    }

    // Subtle Boss Arena Center Medallion only when non-castle center 7x7 boss arena pillars are open
    if (!castleLayout && !hasCutouts) {
      const midX = Math.floor(gridW / 2);
      const midY = Math.floor(gridH / 2);
      if (
        tiles[midY]?.[midX] !== TileType.WALL &&
        tiles[midY - 1]?.[midX - 1] !== TileType.WALL &&
        tiles[midY + 1]?.[midX + 1] !== TileType.WALL
      ) {
        drawBossArenaCenterMedallion2D(tCtx, gridW, gridH, wallTheme);
      }
    }

    // Pass 2: Explosion-scorched blast craters sit over floor tiles
    if (dirtTiles) {
      for (let gy = 0; gy < gridH; gy++) {
        for (let gx = 0; gx < gridW; gx++) {
          if (isVoid(gx, gy)) continue;
          if (dirtTiles[gy]?.[gx] && tiles[gy][gx] !== TileType.WALL) {
            if (castleLayout) {
              drawCastleScorchTile2D(tCtx, gx, gy, gx * TILE_SIZE, gy * TILE_SIZE);
            } else {
              drawDirtTile2D(tCtx, gx, gy, gx * TILE_SIZE, gy * TILE_SIZE, wallTheme);
            }
          }
        }
      }
    }

    // Pass 2.5: Directional wall-to-floor drop shadows & ambient occlusion
    for (let gy = 0; gy < gridH; gy++) {
      for (let gx = 0; gx < gridW; gx++) {
        if (isVoid(gx, gy)) continue;
        drawFloorContactOcclusion2D(tCtx, gx, gy, gx * TILE_SIZE, gy * TILE_SIZE, tiles);
      }
    }

    // Pass 3: 2.5D Walls and destructible blocks sit cleanly on top of floor/scorch/AO
    for (let gy = 0; gy < gridH; gy++) {
      for (let gx = 0; gx < gridW; gx++) {
        const bridgedVoid = isVoidBridged(gx, gy);
        if (isVoid(gx, gy) && !bridgedVoid) continue;
        const tile = tiles[gy][gx];
        if (!bridgedVoid && tile === TileType.WALL) {
          drawAtTileRotation2D(tCtx, gx * TILE_SIZE, gy * TILE_SIZE, tileRotations?.[gy]?.[gx] ?? 0, (px, py) => {
            if (castleLayout) drawCastleWallTile2D(tCtx, gx, gy, px, py, tiles, castleLayout);
            else drawWallTile2D(tCtx, gx, gy, px, py, CLASSIC_ARENA_PALETTE, tiles, wallTheme);
          });
        } else if (tile === TileType.BLOCK) {
          drawAtTileRotation2D(tCtx, gx * TILE_SIZE, gy * TILE_SIZE, tileRotations?.[gy]?.[gx] ?? 0, (px, py) => {
            if (castleLayout) drawCastleBlockTile2D(tCtx, px, py, gx, gy, mapSalt);
            else drawBlockTile2D(tCtx, px, py, CLASSIC_ARENA_PALETTE, gx, gy, mapSalt, wallTheme);
          });
        }
      }
    }

    // Pass 3.5: Sculpted 2.5D cliff edge skirt & drop shadow on any unbridged carved outer silhouette boundary
    if (hasCutouts) {
      for (let gy = 0; gy < gridH; gy++) {
        for (let gx = 0; gx < gridW; gx++) {
          if (isVoid(gx, gy) && !isVoidBridged(gx, gy)) continue;
          const x = gx * TILE_SIZE;
          const y = gy * TILE_SIZE;
          const southOutside = gy + 1 >= gridH || (isVoid(gx, gy + 1) && !isVoidBridged(gx, gy + 1));
          const eastOutside = gx + 1 >= gridW || (isVoid(gx + 1, gy) && !isVoidBridged(gx + 1, gy));
          if (southOutside) {
            tCtx.fillStyle = '#0f172a';
            tCtx.fillRect(x, y + TILE_SIZE, TILE_SIZE, 10);
            tCtx.fillStyle = 'rgba(2, 6, 23, 0.72)';
            tCtx.fillRect(x, y + TILE_SIZE + 10, TILE_SIZE, 8);
          }
          if (eastOutside) {
            tCtx.fillStyle = 'rgba(2, 6, 23, 0.55)';
            tCtx.fillRect(x + TILE_SIZE, y, 6, TILE_SIZE + (southOutside ? 10 : 0));
          }
        }
      }
    }

    // Pass 3.6: merged, material-aware cliffs generated from the elevation field.
    drawDynamicTerrainCliffs2D(tCtx, elevationMap, floorSprites, voidMask, wallTheme);

    tCtx.restore();
  }

  private updateParticles(dtSec: number): void {
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.particlePool[i];
      if (!p.active) continue;
      p.life -= dtSec;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.x += p.vx * dtSec;
      p.y += p.vy * dtSec;
      if (p.ay !== 0) {
        p.vy += p.ay * dtSec;
      }
      const damp = Math.max(0, 1 - p.drag * dtSec);
      p.vx *= damp;
      p.vy *= damp;
    }
  }

  private updateCamera2D(
    phase: GamePhase,
    cameraMode: CameraMode,
    player: PlayerState,
    players: PlayerState[] | undefined,
    worldW: number,
    worldH: number,
    platform: RaisedPlatformLayer | null,
    dtSec: number,
    hasBossHud: boolean
  ): { topInset: number } {
    const fallbackTopMargin = hasBossHud ? 148 : 112;
    const topHudMargin =
      phase === 'playing'
        ? Math.max(fallbackTopMargin, this.topHudInsetPx > 0 ? this.topHudInsetPx + 10 : fallbackTopMargin)
        : 16;
    const sidePad = this.viewportW < 640 ? 10 : 28;
    const bottomPad = this.viewportW < 640 ? 58 : 24;

    const availW = Math.max(200, this.viewportW - sidePad * 2);
    const availH = Math.max(200, this.viewportH - topHudMargin - bottomPad);
    const fitZoom = Math.min(availW / worldW, availH / worldH);
    const platformOffsetX = platform ? platform.worldOffset.x * TILE_SIZE : 0;
    const clampedDt = Math.min(0.05, Math.max(0.001, dtSec));
    const expLerp = (rate: number) => 1 - Math.exp(-rate * clampedDt);

    if (phase === 'title') {
      this.camZoom += (fitZoom * 1.03 - this.camZoom) * expLerp(7.5);
      this.camX += (worldW * 0.45 - this.camX) * expLerp(6);
      this.camY += (worldH * 0.5 - this.camY) * expLerp(6);
      return { topInset: 0 };
    }

    if (cameraMode === 'action') {
      const availablePlayers = (players ?? [player]).filter((p) => !p.isDead && !p.isDowned);
      const localHumans = (players ?? [player]).filter((p) => !p.isDead && p.controlSlot !== 'ai');
      const focusPlayers =
        localHumans.length > 0 ? localHumans : availablePlayers.length > 0 ? availablePlayers : [player];
      let sumX = 0;
      let sumY = 0;
      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      let maxY = -Infinity;
      for (const fp of focusPlayers) {
        const floorOffsetX = (fp.floorLevel ?? 0) === 1 ? platformOffsetX : 0;
        const floorOffsetY = (fp.floorLevel ?? 0) === 1
          ? -(platform?.elevationPx ?? 0)
          : -(fp.accessVisualOffsetPx ?? 0);
        const fx = fp.x + fp.width / 2 + floorOffsetX;
        const fy = fp.y + fp.height / 2 + floorOffsetY;
        sumX += fx;
        sumY += fy;
        if (fx < minX) minX = fx;
        if (fx > maxX) maxX = fx;
        if (fy < minY) minY = fy;
        if (fy > maxY) maxY = fy;
      }
      const px = sumX / focusPlayers.length;
      const py = sumY / focusPlayers.length;
      const spanW = Math.max(180, maxX - minX + TILE_SIZE * 5);
      const spanH = Math.max(180, maxY - minY + TILE_SIZE * 5);
      const multiFitZoom = focusPlayers.length > 1 ? Math.min(availW / spanW, availH / spanH) : fitZoom * 1.54;
      const targetZoom = Math.max(fitZoom, Math.min(1.62, multiFitZoom));

      const halfVisW = availW / (2 * targetZoom);
      const halfVisH = availH / (2 * targetZoom);

      const clampedX =
        halfVisW * 2 >= worldW ? worldW / 2 : Math.max(halfVisW, Math.min(worldW - halfVisW, px));
      const clampedY =
        halfVisH * 2 >= worldH ? worldH / 2 : Math.max(halfVisH, Math.min(worldH - halfVisH, py));

      const smoothPos = expLerp(9.5);
      const smoothZoom = expLerp(7.2);
      this.camZoom += (targetZoom - this.camZoom) * smoothZoom;
      this.camX += (clampedX - this.camX) * smoothPos;
      this.camY += (clampedY - this.camY) * smoothPos;
      return { topInset: topHudMargin - bottomPad };
    }

    const smooth = expLerp(9.0);
    this.camZoom += (fitZoom - this.camZoom) * smooth;
    this.camX += (worldW / 2 - this.camX) * smooth;
    this.camY += (worldH / 2 - this.camY) * smooth;
    return { topInset: topHudMargin - bottomPad };
  }

  public render(input: RenderFrameInput): void {
    const {
      phase,
      gameMode = 'roguelike',
      cameraMode,
      tiles,
      tileRotations,
      floorSprites,
      floorRotations,
      platformOverlays,
      elevationMap,
      voidMask,
      platform = null,
      castleLayout = null,
      dirtTiles,
      gridRevision,
      mapSalt = 0,
      wallTheme = 'stone',
      bombs,
      explosions,
      afterglows = [],
      items,
      enemies,
      boss,
      player,
      players,
      fallingBlocks,
      floaters,
      trampolines,
      conveyors = [],
      traps = [],
      rails = [],
      minecarts = [],
      sonarPings = [],
      sonarRevealMs = 0,
      shakeTrauma,
      animTimeMs,
      dtSec,
      quality,
    } = input;

    const gridH = tiles.length;
    const gridW = tiles[0]?.length ?? 0;
    if (gridW === 0 || gridH === 0) return;

    const groundWorldW = gridW * TILE_SIZE;
    const platformWorldRight = platform
      ? (platform.worldOffset.x + platform.bounds.x + platform.bounds.width) * TILE_SIZE
      : groundWorldW;
    const worldW = Math.max(groundWorldW, platformWorldRight);
    const groundWorldH = gridH * TILE_SIZE;
    const platformWorldBottom = platform
      ? (platform.worldOffset.y + platform.bounds.y + platform.bounds.height) * TILE_SIZE + platform.elevationPx
      : groundWorldH;
    const worldH = Math.max(groundWorldH, platformWorldBottom);

    this.ensureTerrainCache(tiles, gridRevision, mapSalt, dirtTiles, wallTheme, castleLayout, tileRotations, floorSprites, floorRotations, voidMask, platformOverlays, elevationMap);
    this.updateParticles(dtSec);
    const { topInset } = this.updateCamera2D(
      phase,
      cameraMode,
      player,
      players,
      worldW,
      worldH,
      platform,
      dtSec,
      Boolean(boss && !boss.defeated)
    );

    const ctx = this.ctx;
    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    // 1. World biome deep arena backdrop (darkened seamlessly during tactical vision gameplay)
    const isPlayingVision = phase === 'playing' || phase === 'paused';
    const biome = getWorldBiomeByTheme(wallTheme);
    ctx.fillStyle = isPlayingVision
      ? '#04070f'
      : castleLayout
        ? '#14110c'
        : biome.backdropColor || CLASSIC_ARENA_PALETTE.background;
    ctx.fillRect(0, 0, this.viewportW, this.viewportH);

    if (!isPlayingVision) {
      const bgIsCastle = Boolean(castleLayout);
      if (
        !this.cachedBgGrad ||
        this.cachedBgTheme !== wallTheme ||
        this.cachedBgIsCastle !== bgIsCastle ||
        this.cachedBgW !== this.viewportW ||
        this.cachedBgH !== this.viewportH
      ) {
        const bgGrad = ctx.createRadialGradient(
          this.viewportW / 2,
          this.viewportH / 2,
          40,
          this.viewportW / 2,
          this.viewportH / 2,
          Math.max(this.viewportW, this.viewportH) * 0.7
        );
        bgGrad.addColorStop(
          0,
          bgIsCastle ? 'rgba(217, 155, 67, 0.14)' : biome.backdropGlow || 'rgba(34, 197, 94, 0.10)'
        );
        bgGrad.addColorStop(1, 'rgba(0,0,0,0)');
        this.cachedBgGrad = bgGrad;
        this.cachedBgTheme = wallTheme;
        this.cachedBgIsCastle = bgIsCastle;
        this.cachedBgW = this.viewportW;
        this.cachedBgH = this.viewportH;
      }
      ctx.fillStyle = this.cachedBgGrad;
      ctx.fillRect(0, 0, this.viewportW, this.viewportH);
    }

    // 2. Camera transform + trauma screen shake
    const shakeMag = shakeTrauma * shakeTrauma * 11;
    const shakeX = shakeMag > 0.1 ? (Math.random() - 0.5) * 2 * shakeMag : 0;
    const shakeY = shakeMag > 0.1 ? (Math.random() - 0.5) * 2 * shakeMag : 0;

    const centerScreenX = this.viewportW / 2 + shakeX;
    const centerScreenY = this.viewportH / 2 + topInset * 0.5 + shakeY;

    ctx.translate(centerScreenX, centerScreenY);
    ctx.scale(this.camZoom, this.camZoom);
    ctx.translate(-this.camX, -this.camY);

    // Soft arena shadow sits below the terrain, so it cannot cover gameplay tiles.
    ctx.fillStyle = 'rgba(0, 0, 0, 0.24)';
    drawRoundedRect(ctx, -6, -6, worldW + 12, worldH + 14, 10);
    ctx.fill();

    // 3. Cached static tiles plus the surrounding architectural void apron.
    ctx.drawImage(this.terrainCanvas, -TERRAIN_PADDING_PX, -TERRAIN_PADDING_PX);

    // 3a. The authored courtyard's cliffs, staircases, ladders, bridges, tunnel portal, and flickering torches.
    if (castleLayout) {
      drawCastleCourtyardDetails2D(ctx, castleLayout, animTimeMs);
    } else {
      // 3b. Animated glowing sconces on the 4 corner bastions
      drawCornerBeaconGlows2D(ctx, gridW, gridH, wallTheme, animTimeMs);
    }

    // Floor-local entity transforms are shared by mechanisms and all dynamic entities.
    const floorTilesFor = (floorLevel: 0 | 1): TileType[][] =>
      floorLevel === 1 && platform ? platform.tiles : tiles;
    const floorOffsetXFor = (floorLevel: 0 | 1): number =>
      floorLevel === 1 && platform ? platform.worldOffset.x * TILE_SIZE : 0;
    const floorOffsetYFor = (floorLevel: 0 | 1): number =>
      floorLevel === 1 && platform ? -platform.elevationPx : 0;
    const floorOffsetYAt = (floorLevel: 0 | 1, worldX: number, worldY: number): number => {
      if (floorLevel === 1) return floorOffsetYFor(1);
      if (!platform) return 0;
      const tileY = Math.floor(worldY / TILE_SIZE);
      const connection = platform.connections.find((candidate) =>
        candidate.route.some((cell) => cell.y === tileY) &&
        worldX >= candidate.route[0].x * TILE_SIZE &&
        worldX <= (candidate.route[0].x + candidate.length) * TILE_SIZE
      );
      return connection ? -connection.risePx * getConnectionRiseProgress(connection, worldX) : 0;
    };

    // 3b. Ground rails, pass-under lanes, conveyor belts, pressure traps, and Trampolines
    if (rails.length > 0) {
      drawGroundRailPass2D(ctx, rails, animTimeMs, Boolean(castleLayout));
    }
    for (const belt of conveyors) {
      const floorLevel = (belt.floorLevel ?? 0) as 0 | 1;
      ctx.save();
      ctx.translate(floorOffsetXFor(floorLevel), floorOffsetYFor(floorLevel));
      drawConveyorBelt2D(ctx, belt, animTimeMs, floorLevel === 0 && Boolean(castleLayout));
      ctx.restore();
    }
    for (const trap of traps) {
      const floorLevel = (trap.floorLevel ?? 0) as 0 | 1;
      ctx.save();
      ctx.translate(floorOffsetXFor(floorLevel), floorOffsetYFor(floorLevel));
      drawPressureTrap2D(ctx, trap, animTimeMs);
      ctx.restore();
    }
    for (const t of trampolines) {
      const floorLevel = (t.floorLevel ?? 0) as 0 | 1;
      ctx.save();
      ctx.translate(floorOffsetXFor(floorLevel), floorOffsetYFor(floorLevel));
      drawTrampoline2D(ctx, t.gx * TILE_SIZE, t.gy * TILE_SIZE, t.phase, animTimeMs);
      ctx.restore();
    }

    // The secondary board is a full-size 30x26 area in the same level, beside the main arena.
    // Its sprite passes reuse the existing floor, AO, wall and destructible art.
    if (platform) {
      const { x, y, width, height } = platform.bounds;
      const boardOffsetX = platform.worldOffset.x * TILE_SIZE;
      const boardX = x * TILE_SIZE + boardOffsetX;
      const boardY = y * TILE_SIZE - platform.elevationPx;
      const boardWorldWidth = width * TILE_SIZE;
      const boardWorldHeight = height * TILE_SIZE;

      // Carved ashlar stone retaining facade beneath castle platforms; flat bevel for other biomes
      if (castleLayout) {
        drawCastlePlatformElevation2D(ctx, boardX, boardY, boardWorldWidth, boardWorldHeight, platform.elevationPx);
      } else {
        ctx.fillStyle = 'rgba(9, 17, 29, 0.95)';
        ctx.fillRect(boardX + 3, boardY + boardWorldHeight - 2, boardWorldWidth - 6, platform.elevationPx);
        ctx.fillStyle = 'rgba(31, 47, 65, 0.9)';
        ctx.fillRect(boardX + 5, boardY + boardWorldHeight - 2, boardWorldWidth - 10, 4);
      }

      ctx.save();
      ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
      ctx.fillRect(boardX + 5, boardY + 5, boardWorldWidth - 10, boardWorldHeight - 10);

      const platformCastleLayout: CastleCourtyardLayout | null = castleLayout
        ? {
            variant: castleLayout.variant,
            surfaceTiles: platform.surfaceTiles ?? castleLayout.surfaceTiles,
            keepBounds: { x: -10, y: -10, width: 0, height: 0 },
            staircases: [],
            torchPositions: [],
          }
        : null;

      // Pass 1: matching floor sprites.
      for (let gy = y; gy < y + height; gy++) {
        for (let gx = x; gx < x + width; gx++) {
          const fx = gx * TILE_SIZE + boardOffsetX;
          const fy = gy * TILE_SIZE - platform.elevationPx;
          if (platformCastleLayout) {
            drawCastleFloorTile2D(ctx, gx, gy, fx, fy, platformCastleLayout);
          } else {
            drawFloorTile2D(ctx, gx, gy, fx, fy, CLASSIC_ARENA_PALETTE, wallTheme, gridW, gridH);
            const surface = platform.surfaceTiles?.[gy]?.[gx];
            if (surface) {
              drawArenaSurfaceTile2D(ctx, gx, gy, fx, fy, surface);
            }
          }
        }
      }

      // Pass 2: matching floor contact shadows and ambient occlusion.
      for (let gy = y; gy < y + height; gy++) {
        for (let gx = x; gx < x + width; gx++) {
          drawFloorContactOcclusion2D(
            ctx, gx, gy, gx * TILE_SIZE + boardOffsetX, gy * TILE_SIZE - platform.elevationPx, platform.tiles
          );
        }
      }

      // Pass 3: same 2.5D wall and destructible-block sprites, theme and salt.
      for (let gy = y; gy < y + height; gy++) {
        for (let gx = x; gx < x + width; gx++) {
          const tile = platform.tiles[gy]?.[gx] ?? TileType.WALL;
          const px = gx * TILE_SIZE + boardOffsetX;
          const py = gy * TILE_SIZE - platform.elevationPx;
          if (tile === TileType.WALL) {
            if (platformCastleLayout) {
              drawCastleWallTile2D(ctx, gx, gy, px, py, platform.tiles, platformCastleLayout);
            } else {
              drawWallTile2D(ctx, gx, gy, px, py, CLASSIC_ARENA_PALETTE, platform.tiles, wallTheme);
            }
          } else if (tile === TileType.BLOCK) {
            if (platformCastleLayout) {
              drawCastleBlockTile2D(ctx, px, py, gx, gy, mapSalt);
            } else {
              drawBlockTile2D(ctx, px, py, CLASSIC_ARENA_PALETTE, gx, gy, mapSalt, wallTheme);
            }
          }
        }
      }

      // The perimeter frame is broken at the single real west-wall entrance.
      const frameLeft = boardX + 2;
      const frameRight = boardX + boardWorldWidth - 2;
      const frameTop = boardY + 2;
      const frameBottom = boardY + boardWorldHeight - 2;
      const doorRanges = platform.connections
        .flatMap((connection) => connection.platformOpening)
        .filter((point, index, all) => all.findIndex((candidate) => candidate.y === point.y) === index)
        .map((point) => ({
          top: point.y * TILE_SIZE - platform.elevationPx,
          bottom: (point.y + 1) * TILE_SIZE - platform.elevationPx,
        }))
        .sort((a, b) => a.top - b.top);
      ctx.strokeStyle = castleLayout ? 'rgba(203, 185, 143, 0.58)' : 'rgba(125, 211, 252, 0.95)';
      ctx.lineWidth = castleLayout ? 3 : 4;
      ctx.beginPath();
      ctx.moveTo(frameLeft, frameTop);
      ctx.lineTo(frameRight, frameTop);
      ctx.lineTo(frameRight, frameBottom);
      ctx.lineTo(frameLeft, frameBottom);
      let frameCursorY = frameBottom;
      for (let i = doorRanges.length - 1; i >= 0; i--) {
        const door = doorRanges[i];
        ctx.moveTo(frameLeft, frameCursorY);
        ctx.lineTo(frameLeft, door.bottom);
        frameCursorY = door.top;
      }
      ctx.moveTo(frameLeft, frameCursorY);
      ctx.lineTo(frameLeft, frameTop);
      ctx.stroke();

      ctx.restore();

      // The only connector is a one-cell-wide, three-cell-long bridge.
      const connection = platform.connections[0];
      if (connection) {
        const routeX = connection.route[0].x * TILE_SIZE;
        const routeY = connection.route[0].y * TILE_SIZE;
        const routeWidth = connection.length * TILE_SIZE;
        const routeHeight = TILE_SIZE;
        const deckY = routeY - connection.risePx;
        const rampWidth = TILE_SIZE;

        const drewCastleBridge =
          Boolean(castleLayout) &&
          drawCastlePlatformBridge2D(ctx, routeX, routeY, routeWidth, routeHeight, connection.risePx, rampWidth);

        if (!drewCastleBridge) {
        ctx.save();
        // Visible underside and support beams distinguish the raised bridge from a flat strip.
        ctx.fillStyle = 'rgba(5, 12, 22, 0.9)';
        ctx.fillRect(routeX + 3, deckY + routeHeight - 2, routeWidth - 6, connection.risePx + 12);
        ctx.fillStyle = '#34495a';
        ctx.fillRect(routeX + 2, deckY + 5, routeWidth - 4, routeHeight - 10);
        ctx.fillStyle = '#202e3a';
        for (let support = 1; support <= 2; support++) {
          const supportX = routeX + support * TILE_SIZE - 4;
          ctx.fillRect(supportX, deckY + routeHeight - 1, 8, connection.risePx + 10);
        }

        // Solid wooden deck with a short ramp at the main-arena end.
        const deck = ctx.createLinearGradient(0, deckY, 0, deckY + routeHeight);
        deck.addColorStop(0, '#a88b67');
        deck.addColorStop(0.5, '#876d50');
        deck.addColorStop(1, '#68533f');
        ctx.fillStyle = deck;
        ctx.beginPath();
        ctx.moveTo(routeX + 3, routeY + 6);
        ctx.lineTo(routeX + rampWidth, deckY + 6);
        ctx.lineTo(routeX + rampWidth, deckY + routeHeight - 6);
        ctx.lineTo(routeX + 3, routeY + routeHeight - 6);
        ctx.closePath();
        ctx.fill();
        ctx.fillRect(routeX + rampWidth, deckY + 6, routeWidth - rampWidth - 3, routeHeight - 12);

        // Plank seams follow the ramp and continue across the level deck.
        ctx.strokeStyle = 'rgba(48, 36, 27, 0.9)';
        ctx.lineWidth = 2;
        for (let plank = 1; plank < 9; plank++) {
          const lineX = routeX + (routeWidth / 9) * plank;
          const rise = connection.risePx * Math.max(0, Math.min(1, (lineX - routeX) / rampWidth));
          ctx.beginPath();
          ctx.moveTo(lineX, routeY + 6 - rise);
          ctx.lineTo(lineX, routeY + routeHeight - 6 - rise);
          ctx.stroke();
        }

        // Low side rails stay on the outermost pixels, leaving room for the player.
        ctx.strokeStyle = '#d4c2a1';
        ctx.lineWidth = 5;
        for (const baseY of [routeY + 3, routeY + routeHeight - 3]) {
          ctx.beginPath();
          ctx.moveTo(routeX + 2, baseY);
          ctx.lineTo(routeX + rampWidth, baseY - connection.risePx);
          ctx.lineTo(routeX + routeWidth - 2, baseY - connection.risePx);
          ctx.stroke();
        }

        ctx.fillStyle = '#3b3026';
        for (let post = 0; post <= 8; post++) {
          const postX = routeX + (routeWidth / 8) * post;
          const rise = connection.risePx * Math.max(0, Math.min(1, (postX - routeX) / rampWidth));
          for (const baseY of [routeY + 3, routeY + routeHeight - 3]) {
            ctx.fillRect(postX - 1.5, baseY - rise - 5, 3, 10);
          }
        }
        ctx.restore();
        }
      }
    }

    const allPlayers = players && players.length > 0 ? players : [player];
    const isMultiMode = gameMode === 'ffa' || gameMode === 'teams2v2' || gameMode === 'coop' || allPlayers.length > 1;
    const playerFloorLevel = (player.floorLevel ?? 0) as 0 | 1;
    const playerFloorOffsetX = floorOffsetXFor(playerFloorLevel);
    const playerFloorOffsetY = playerFloorLevel === 1
      ? floorOffsetYFor(1)
      : -(player.accessVisualOffsetPx ?? 0);
    const px = player.x + player.width / 2 + playerFloorOffsetX;
    const py = player.y + player.height / 2 + playerFloorOffsetY;
    const petBonuses = getPetEffectiveBonuses(player.pet);
    const tempVisorBonus = (player.tempBuffs ?? []).some((b) => b.id === 'full_visor' && b.remainingMs > 0) ? 2.6 : 0;
    const playerVis = getPlayerVisionProfile(player.visionLevel ?? 0, petBonuses.visionTilesBonus + tempVisorBonus);

    // Smoothly interpolate visor radius so picking up Vision+/buffs never snaps abruptly
    const visorLerp = 1 - Math.exp(-8 * Math.min(0.05, Math.max(0.001, dtSec)));
    this.smoothedVisorRadius += (playerVis.softCircleRadiusPx - this.smoothedVisorRadius) * visorLerp;

    const observers: VisionObserver[] = [];
    for (const p of allPlayers) {
      if (p.isDead && !p.isDowned) continue;
      const isSameBoard = (p.floorLevel ?? 0) === playerFloorLevel;
      const isPrimary = p === player || p.id === player.id;
      const sharesVision = isSameBoard && (isPrimary || shouldShareVisionWith(gameMode, player, p));
      if (!sharesVision) continue;

      const pPet = getPetEffectiveBonuses(p.pet);
      const pBuffBonus = (p.tempBuffs ?? []).some((b) => b.id === 'full_visor' && b.remainingMs > 0) ? 2.6 : 0;
      const pVis = getPlayerVisionProfile(p.visionLevel ?? 0, pPet.visionTilesBonus + pBuffBonus);
      const softR = isPrimary ? this.smoothedVisorRadius : pVis.softCircleRadiusPx;
      observers.push({
        x: p.x + p.width / 2 + floorOffsetXFor((p.floorLevel ?? 0) as 0 | 1),
        y: p.y + p.height / 2 + (
          (p.floorLevel ?? 0) === 1 ? floorOffsetYFor(1) : -(p.accessVisualOffsetPx ?? 0)
        ),
        fullRadiusPx: pVis.rangePx,
        fadeRadiusPx: softR + 72,
      });
    }
    if (observers.length === 0) {
      observers.push({
        x: px,
        y: py,
        fullRadiusPx: playerVis.rangePx,
        fadeRadiusPx: this.smoothedVisorRadius + 72,
      });
    }

    const dynamicLights = isPlayingVision
      ? collectPrioritizedDynamicLights(bombs, explosions, afterglows, animTimeMs, quality).map((light) => ({
          ...light,
          x: light.x + floorOffsetXFor((light.floorLevel ?? 0) as 0 | 1),
          y: light.y + floorOffsetYAt((light.floorLevel ?? 0) as 0 | 1, light.x, light.y),
        }))
      : [];
    const lightBudget = QUALITY_LIGHT_BUDGET[quality] ?? QUALITY_LIGHT_BUDGET.medium;
    const seenVisKeys = new Set<string>();

    if (!isPlayingVision && this.entityVisibilityAlpha.size > 0) {
      this.entityVisibilityAlpha.clear();
    }

    let visiblePickupCount = 0;
    let visibleBombCount = 0;

    // 4. Revealed Powerups & Spotted Beast Eggs (priority floor >= 0.50, never abruptly hidden)
    for (const item of items) {
      const itemFloor = (item.floorLevel ?? 0) as 0 | 1;
      const itemTiles = floorTilesFor(itemFloor);
      if (itemTiles[item.gy]?.[item.gx] === TileType.BLOCK) continue;
      const itemOffsetX = floorOffsetXFor(itemFloor);
      const itemOffsetY = floorOffsetYAt(itemFloor, item.gx * TILE_SIZE + TILE_SIZE / 2, item.gy * TILE_SIZE + TILE_SIZE / 2);
      const targetAlpha = !isPlayingVision
        ? 1
        : computeEntityPriorityAlpha({
            tiles: itemTiles,
            observers,
            lights: dynamicLights,
            priority: 'normal',
            rx: item.gx * TILE_SIZE + 8 + itemOffsetX,
            ry: item.gy * TILE_SIZE + 8 + itemOffsetY,
            rw: TILE_SIZE - 16,
            rh: TILE_SIZE - 16,
          });
      const alpha = !isPlayingVision
        ? 1
        : this.resolveSmoothedAlpha(`item:${item.id}`, targetAlpha, dtSec, seenVisKeys);
      if (alpha <= 0.02) continue;
      visiblePickupCount += 1;
      ctx.save();
      if (itemOffsetX !== 0 || itemOffsetY !== 0) ctx.translate(itemOffsetX, itemOffsetY);
      ctx.globalAlpha = alpha;
      drawPickup2D(ctx, item, animTimeMs);
      ctx.restore();
    }

    // 5. Grounded & sliding bombs + pre-detonation danger floor telegraphs (critical priority)
    const visibleBombsForDraw: Array<{ bomb: BombEntity; alpha: number; floorLevel: 0 | 1 }> = [];
    for (const bomb of bombs) {
      const bombFloor = (bomb.floorLevel ?? 0) as 0 | 1;
      if (bomb.state !== 'CARRIED' && bomb.state !== 'THROWN') {
        const bombOffsetX = floorOffsetXFor(bombFloor);
        const bombOffsetY = floorOffsetYAt(bombFloor, bomb.px, bomb.py);
        const targetAlpha = !isPlayingVision
          ? 1
          : computeEntityPriorityAlpha({
              tiles: floorTilesFor(bombFloor),
              observers,
              lights: dynamicLights,
              priority: 'critical',
              rx: bomb.px - 14 + bombOffsetX,
              ry: bomb.py - 14 + bombOffsetY,
              rw: 28,
              rh: 28,
            });
        const alpha = !isPlayingVision
          ? 1
          : this.resolveSmoothedAlpha(`bomb:${bomb.id}`, targetAlpha, dtSec, seenVisKeys);
        if (alpha <= 0.02) continue;
        visibleBombCount += 1;
        visibleBombsForDraw.push({ bomb, alpha, floorLevel: bombFloor });
      }
    }

    // 5a. Floor danger telegraphs sit beneath bombs and entities (only shown for ally bombs, not enemy bombs)
    for (const entry of visibleBombsForDraw) {
      const isAllyBomb = isBombTelegraphVisibleTo(gameMode, player, entry.bomb);
      if (!isAllyBomb) continue; // Do not show danger telegraphs for enemy or opposing bombs

      if (entry.alpha < 0.995) {
        ctx.save();
        ctx.globalAlpha = entry.alpha;
        ctx.translate(floorOffsetXFor(entry.floorLevel), floorOffsetYFor(entry.floorLevel));
        drawBombTelegraph2D(ctx, entry.bomb, floorTilesFor(entry.floorLevel), animTimeMs);
        ctx.restore();
      } else {
        ctx.save();
        ctx.translate(floorOffsetXFor(entry.floorLevel), floorOffsetYFor(entry.floorLevel));
        drawBombTelegraph2D(ctx, entry.bomb, floorTilesFor(entry.floorLevel), animTimeMs);
        ctx.restore();
      }
    }

    // 5b. Bomb sprites
    for (const entry of visibleBombsForDraw) {
      if (entry.alpha < 0.995) {
        ctx.save();
        ctx.globalAlpha = entry.alpha;
        ctx.translate(floorOffsetXFor(entry.floorLevel), floorOffsetYFor(entry.floorLevel));
        drawBomb2D(ctx, entry.bomb, player, animTimeMs);
        ctx.restore();
      } else {
        ctx.save();
        ctx.translate(floorOffsetXFor(entry.floorLevel), floorOffsetYFor(entry.floorLevel));
        drawBomb2D(ctx, entry.bomb, player, animTimeMs);
        ctx.restore();
      }
    }

    // 6. Explosions stay on the floor where their bomb detonated.
    for (const exp of explosions) {
      const expFloor = (exp.floorLevel ?? 0) as 0 | 1;
      const expOriginX = exp.originPx ?? ((exp.cells[0]?.gx ?? 0) + 0.5) * TILE_SIZE;
      const expOriginY = exp.originPy ?? ((exp.cells[0]?.gy ?? 0) + 0.5) * TILE_SIZE;
      ctx.save();
      ctx.translate(floorOffsetXFor(expFloor), floorOffsetYAt(expFloor, expOriginX, expOriginY));
      drawExplosion2D(ctx, exp);
      ctx.restore();
    }

    let visibleEnemyCount = 0;

    // 7. Enemies & Boss (high priority: smooth silhouette floor outside visor, full brightness near bomb light or visor)
    for (const enemy of enemies) {
      const enemyFloor = (enemy.floorLevel ?? 0) as 0 | 1;
      const enemyOffsetX = floorOffsetXFor(enemyFloor);
      const enemyOffsetY = floorOffsetYAt(enemyFloor, enemy.x + enemy.width / 2, enemy.y + enemy.height / 2);
      const targetAlpha = !isPlayingVision
        ? 1
        : computeEntityPriorityAlpha({
            tiles: floorTilesFor(enemyFloor),
            observers,
            lights: dynamicLights,
            priority: 'high',
            rx: enemy.x + enemyOffsetX,
            ry: enemy.y + enemyOffsetY,
            rw: enemy.width,
            rh: enemy.height,
          });
      const alpha = !isPlayingVision
        ? 1
        : this.resolveSmoothedAlpha(`enemy:${enemy.id}`, targetAlpha, dtSec, seenVisKeys);
      if (alpha <= 0.02) continue;
      visibleEnemyCount += 1;

      ctx.save();
      ctx.translate(enemyOffsetX, enemyOffsetY);
      ctx.globalAlpha = alpha;
      drawEnemy2D(ctx, enemy, animTimeMs);
      ctx.restore();

      if (lightBudget.enableRimTint && dynamicLights.length > 0) {
        const ex = enemy.x + enemy.width * 0.5 + enemyOffsetX;
        const ey = enemy.y + enemy.height * 0.5 + enemyOffsetY;
        const { illumination, dominantColor } = computeLightIlluminationAt(ex, ey, dynamicLights);
        if (illumination > 0.16 && dominantColor) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = Math.min(0.42, illumination * 0.45);
          ctx.fillStyle = dominantColor;
          ctx.beginPath();
          ctx.arc(ex, ey, enemy.width * 0.42, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }
    }

    if (boss) {
      const targetAlpha = !isPlayingVision
        ? 1
        : computeEntityPriorityAlpha({
            tiles,
            observers,
            lights: dynamicLights,
            priority: 'high',
            rx: boss.x,
            ry: boss.y,
            rw: boss.width,
            rh: boss.height,
          });
      const alpha = !isPlayingVision
        ? 1
        : this.resolveSmoothedAlpha(`boss:${boss.id}`, targetAlpha, dtSec, seenVisKeys);
      if (alpha > 0.02) {
        visibleEnemyCount += 1;
        if (alpha < 0.995) {
          ctx.save();
          ctx.globalAlpha = alpha;
          drawBoss2D(ctx, boss, animTimeMs);
          ctx.restore();
        } else {
          drawBoss2D(ctx, boss, animTimeMs);
        }
      }
    }

    // 8. Carried & airborne thrown bombs (critical priority)
    for (const bomb of bombs) {
      if (bomb.state === 'CARRIED' || bomb.state === 'THROWN') {
        const bombFloor = (bomb.floorLevel ?? 0) as 0 | 1;
        const bombOffsetX = floorOffsetXFor(bombFloor);
        const bombOffsetY = floorOffsetYAt(bombFloor, bomb.px, bomb.py);
        const targetAlpha =
          !isPlayingVision || bomb.state === 'CARRIED'
            ? 1
            : computeEntityPriorityAlpha({
                tiles: floorTilesFor(bombFloor),
                observers,
                lights: dynamicLights,
                priority: 'critical',
                rx: bomb.px - 14 + bombOffsetX,
                ry: bomb.py - 14 + bombOffsetY,
                rw: 28,
                rh: 28,
              });
        const alpha = !isPlayingVision
          ? 1
          : this.resolveSmoothedAlpha(`bomb:${bomb.id}`, targetAlpha, dtSec, seenVisKeys);
        if (alpha > 0.02) {
          visibleBombCount += 1;
          if (alpha < 0.995) {
            ctx.save();
            ctx.globalAlpha = alpha;
            ctx.translate(bombOffsetX, bombOffsetY);
            drawBomb2D(ctx, bomb, player, animTimeMs);
            ctx.restore();
          } else {
            ctx.save();
            ctx.translate(bombOffsetX, bombOffsetY);
            drawBomb2D(ctx, bomb, player, animTimeMs);
            ctx.restore();
          }
        }
      }
    }

    if (isPlayingVision) {
      this.canvas.dataset.visibleEnemies = String(visibleEnemyCount);
      this.canvas.dataset.visionLevel = String(playerVis.level);
      this.canvas.dataset.visiblePickups = String(visiblePickupCount);
      this.canvas.dataset.visibleBombs = String(visibleBombCount);
      this.canvas.dataset.activeLights = String(dynamicLights.length);
    }

    // 9. Falling Collapse Monoliths
    for (const fb of fallingBlocks) {
      const fpx = fb.gx * TILE_SIZE;
      const fpy = fb.gy * TILE_SIZE;
      const dropOffset = (1 - fb.progress) * 90;
      ctx.fillStyle = 'rgba(239, 68, 68, 0.35)';
      ctx.fillRect(fpx + 2, fpy + 2, TILE_SIZE - 4, TILE_SIZE - 4);
      ctx.save();
      ctx.globalAlpha = Math.min(1, 0.35 + fb.progress * 0.65);
      if (castleLayout) {
        drawCastleWallTile2D(ctx, fb.gx, fb.gy, fpx, fpy - dropOffset, tiles, castleLayout);
      } else {
        drawWallTile2D(ctx, fb.gx, fb.gy, fpx, fpy - dropOffset, CLASSIC_ARENA_PALETTE, tiles, wallTheme);
      }
      ctx.restore();
    }

    // 10. Particle bursts (zero-GC ring buffer)
    ctx.save();
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const pt = this.particlePool[i];
      if (!pt.active) continue;
      ctx.save();
      ctx.translate(floorOffsetXFor(pt.floorLevel), floorOffsetYFor(pt.floorLevel));
      const ratio = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      if (pt.kind === 'smoke') {
        ctx.globalAlpha = ratio * 0.34;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size * (1.25 - ratio * 0.4), 0, Math.PI * 2);
        ctx.fill();
      } else if (pt.kind === 'shard') {
        ctx.globalAlpha = ratio;
        ctx.beginPath();
        ctx.moveTo(pt.x, pt.y - pt.size);
        ctx.lineTo(pt.x + pt.size * 0.7, pt.y);
        ctx.lineTo(pt.x, pt.y + pt.size);
        ctx.lineTo(pt.x - pt.size * 0.7, pt.y);
        ctx.closePath();
        ctx.fill();
      } else if (pt.kind === 'ember') {
        ctx.globalAlpha = ratio;
        const r = Math.max(1.2, pt.size * 0.55);
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.globalAlpha = ratio;
        ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
      }
      ctx.restore();
    }
    ctx.restore();

    // 11. Diffused Multi-Observer Visor + Local Bomb & Explosion Dynamic Lighting Mask
    if (isPlayingVision) {
      this.renderDarknessMask(ctx, worldW, worldH, observers, dynamicLights);

      // Additive dynamic light bounce over nearby ground, blocks, bombs & characters
      if (lightBudget.enableBounce && dynamicLights.length > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < dynamicLights.length; i++) {
          const light = dynamicLights[i];
          const glowCanvas = this.getGlowSprite(light.tintColor, light.coreColor);
          const drawRadius = light.radiusPx * (light.kind === 'explosion' ? 1.15 : 0.96);
          ctx.globalAlpha = Math.min(0.85, light.intensity * (light.kind === 'bomb' ? 0.42 : 0.68));
          ctx.drawImage(
            glowCanvas,
            light.x - drawRadius,
            light.y - drawRadius,
            drawRadius * 2,
            drawRadius * 2
          );
        }
        ctx.restore();
      }
    }

    // 11b. Cyan Pet Sonar Ping Rings & Brief Threat Markers through darkness
    if (isPlayingVision && sonarPings.length > 0) {
      for (const ping of sonarPings) {
        const pingFloor = (ping.floorLevel ?? 0) as 0 | 1;
        ctx.save();
        ctx.translate(floorOffsetXFor(pingFloor), floorOffsetYFor(pingFloor));
        drawSonarPings2D(ctx, [ping]);
        ctx.restore();
      }
    }
    if (isPlayingVision && sonarRevealMs > 0) {
      const markerAlpha = Math.min(0.85, sonarRevealMs / 800);
      ctx.save();
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 2;
      ctx.globalAlpha = markerAlpha;
      const pulseR = 16 + Math.sin(animTimeMs * 0.015) * 3;
      for (const enemy of enemies) {
        if (enemy.dying || (enemy.floorLevel ?? 0) !== playerFloorLevel) continue;
        const enemyFloor = (enemy.floorLevel ?? 0) as 0 | 1;
        const enemyOffsetX = floorOffsetXFor(enemyFloor);
        const enemyOffsetY = floorOffsetYFor(enemyFloor);
        const ex = enemy.x + enemy.width / 2 + enemyOffsetX;
        const ey = enemy.y + enemy.height / 2 + enemyOffsetY;
        if (Math.hypot(ex - px, ey - py) <= 6.2 * TILE_SIZE) {
          ctx.beginPath();
          ctx.arc(ex, ey, pulseR, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      if (playerFloorLevel === 0 && boss && !boss.defeated) {
        const bx = boss.x + boss.width / 2;
        const by = boss.y + boss.height / 2;
        if (Math.hypot(bx - px, by - py) <= 6.8 * TILE_SIZE) {
          ctx.beginPath();
          ctx.arc(bx, by, pulseR + 10, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    const resolveCartDrawAlpha = (cart: MinecartEntity, rider: PlayerState | null): number => {
      if (!isPlayingVision) return 1;
      if (rider) {
        const isPrimaryOrAlly =
          rider === player ||
          rider.id === player.id ||
          shouldShareVisionWith(gameMode, player, rider);
        if (isPrimaryOrAlly) return 1;
      }
      const cartFloor = (cart.floorLevel ?? 0) as 0 | 1;
      const cartOffsetX = floorOffsetXFor(cartFloor);
      const cartOffsetY = floorOffsetYFor(cartFloor);
      const targetAlpha = computeEntityPriorityAlpha({
        tiles: floorTilesFor(cartFloor),
        observers,
        lights: dynamicLights,
        priority: rider ? 'high' : 'normal',
        rx: cart.x + cartOffsetX,
        ry: cart.y + cartOffsetY,
        rw: cart.width,
        rh: cart.height,
      });
      return this.resolveSmoothedAlpha(`cart:${cart.id}`, targetAlpha, dtSec, seenVisKeys);
    };

    // 12. Minecarts stay in the coordinate space of their own board.
    const drawCartOnItsBoard = (cart: MinecartEntity): void => {
      const rider = cart.riderPlayerId
        ? (allPlayers.find((p) => p.id === cart.riderPlayerId && !p.isDead && !p.isDowned) ?? null)
        : null;
      const cAlpha = resolveCartDrawAlpha(cart, rider);
      if (cAlpha <= 0.02) return;
      const cartFloor = (cart.floorLevel ?? 0) as 0 | 1;
      ctx.save();
      ctx.translate(floorOffsetXFor(cartFloor), floorOffsetYFor(cartFloor));
      ctx.globalAlpha = cAlpha;
      drawMinecart2D(ctx, cart, rider, animTimeMs, cartFloor === 0 && Boolean(castleLayout));
      ctx.restore();
    };
    const groundCarts = minecarts.filter((cart) => cart.hp > 0 && cart.elevation === 0 && !cart.isAirborne);
    for (const cart of groundCarts) drawCartOnItsBoard(cart);

    if (phase !== 'title') {
      const sortedPlayers = allPlayers.length > 1
        ? [...allPlayers].sort((a, b) => a.y - b.y)
        : allPlayers;

      for (const bp of sortedPlayers) {
        if (bp.isDead && !bp.isDowned) continue;
        const bomberFloor = (bp.floorLevel ?? 0) as 0 | 1;
        const bomberGx = Math.floor((bp.x + bp.width / 2) / TILE_SIZE);
        const bomberGy = Math.floor((bp.y + bp.height / 2) / TILE_SIZE);
        const bomberOffsetX = floorOffsetXFor(bomberFloor);
        const bomberElev =
          bomberFloor === 0 && elevationMap?.[bomberGy]?.[bomberGx]
            ? (elevationMap[bomberGy][bomberGx] === 2 ? 2 : elevationMap[bomberGy][bomberGx] === 1 ? 1 : 0)
            : 0;
        const bomberOffsetY = bomberFloor === 1
          ? floorOffsetYFor(1)
          : -(bp.accessVisualOffsetPx ?? 0) - bomberElev * 5;

        const isPrimaryOrAlly =
          bomberFloor === playerFloorLevel &&
          (bp === player || bp.id === player.id || shouldShareVisionWith(gameMode, player, bp));

        let pAlpha = 1;
        if (isPlayingVision && !isPrimaryOrAlly) {
          const targetAlpha = computePlayerVisibilityAlpha({
            tiles: floorTilesFor(bomberFloor),
            observers,
            rx: bp.x + bomberOffsetX,
            ry: bp.y + bomberOffsetY,
            rw: bp.width,
            rh: bp.height,
          });
          pAlpha = this.resolveSmoothedAlpha(
            `player:${bp.id ?? bp.name ?? 'bomber'}`,
            targetAlpha,
            dtSec,
            seenVisKeys
          );
        }

        if (pAlpha <= 0.02) continue;

        if (!bp.ridingMinecartId) {
          ctx.save();
          ctx.translate(bomberOffsetX, bomberOffsetY);
          ctx.globalAlpha = pAlpha;

          const showLoosePet = Boolean(bp.pet && (!bp.pet.mounted || bp.pet.status === 'injured'));
          if (showLoosePet && bp.pet && bp.pet.y < bp.y) {
            drawCompanionPet2D(ctx, bp.pet, animTimeMs);
            drawPlayer2D(ctx, bp, animTimeMs, isMultiMode);
          } else {
            drawPlayer2D(ctx, bp, animTimeMs, isMultiMode);
            if (showLoosePet && bp.pet) {
              drawCompanionPet2D(ctx, bp.pet, animTimeMs);
            }
          }

          ctx.restore();
        }

        if (lightBudget.enableRimTint && dynamicLights.length > 0) {
          const bcx = bp.x + bp.width * 0.5 + bomberOffsetX;
          const bcy = bp.y + bp.height * 0.5 + bomberOffsetY;
          const { illumination, dominantColor } = computeLightIlluminationAt(bcx, bcy, dynamicLights);
          if (illumination > 0.22 && dominantColor) {
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.globalAlpha = Math.min(0.32, illumination * 0.34) * pAlpha;
            ctx.fillStyle = dominantColor;
            ctx.beginPath();
            ctx.arc(bcx, bcy, 18, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
        }
      }
    }

    // 12b. Elevated pass-under viaduct bridge spans + elevated/airborne Minecarts
    if (rails.length > 0) {
      drawOverheadViaduct2D(
        ctx,
        rails,
        {
          players: phase === 'title' ? [] : allPlayers,
          enemies,
          bombs,
        },
        Boolean(castleLayout)
      );
    }
    const elevatedCarts = minecarts.filter((cart) => cart.hp > 0 && (cart.elevation > 0 || cart.isAirborne));
    for (const cart of elevatedCarts) drawCartOnItsBoard(cart);

    if (isPlayingVision) {
      for (const existingKey of this.entityVisibilityAlpha.keys()) {
        if (!seenVisKeys.has(existingKey)) {
          this.entityVisibilityAlpha.delete(existingKey);
        }
      }
    }

    // 13. Floating combat/pickup text (visible near any observer or active light)
    const worldFloaters = floaters.map((fl) => ({
      ...fl,
      x: fl.x + floorOffsetXFor((fl.floorLevel ?? 0) as 0 | 1),
      y: fl.y + floorOffsetYAt((fl.floorLevel ?? 0) as 0 | 1, fl.x, fl.y),
    }));
    const visibleFloaters = isPlayingVision
      ? worldFloaters.filter((fl) => {
          for (const obs of observers) {
            if (Math.hypot(fl.x - obs.x, fl.y - obs.y) <= obs.fadeRadiusPx + 36) return true;
          }
          const { illumination } = computeLightIlluminationAt(fl.x, fl.y, dynamicLights);
          return illumination > 0.2;
        })
      : worldFloaters;
    drawFloaters2D(ctx, visibleFloaters);

    ctx.restore();
  }

  private resolveSmoothedAlpha(
    key: string,
    targetAlpha: number,
    dtSec: number,
    seenKeys: Set<string>
  ): number {
    seenKeys.add(key);
    const prev = this.entityVisibilityAlpha.get(key) ?? targetAlpha;
    const next = stepVisibilityAlpha(prev, targetAlpha, dtSec);
    if (next <= 0.005) {
      this.entityVisibilityAlpha.delete(key);
      return 0;
    }
    this.entityVisibilityAlpha.set(key, next);
    return next;
  }

  private renderDarknessMask(
    ctx: CanvasRenderingContext2D,
    worldW: number,
    worldH: number,
    observers: readonly VisionObserver[],
    lights: readonly DynamicLight2D[]
  ): void {
    const pad = TERRAIN_PADDING_PX;
    const maskW = worldW + pad * 2;
    const maskH = worldH + pad * 2;
    const maskScale = 0.5;
    const bufW = Math.max(1, Math.ceil(maskW * maskScale));
    const bufH = Math.max(1, Math.ceil(maskH * maskScale));
    if (this.darknessCanvas.width !== bufW || this.darknessCanvas.height !== bufH) {
      this.darknessCanvas.width = bufW;
      this.darknessCanvas.height = bufH;
    }

    const dCtx = this.darknessCtx;
    dCtx.save();
    dCtx.globalCompositeOperation = 'source-over';
    dCtx.clearRect(0, 0, bufW, bufH);
    dCtx.fillStyle = 'rgba(4, 7, 15, 0.74)';
    dCtx.fillRect(0, 0, bufW, bufH);

    dCtx.scale(maskScale, maskScale);
    dCtx.translate(pad, pad);
    dCtx.globalCompositeOperation = 'destination-out';

    // 1. Diffused circular visor holes for all active observers (primary + shared allies)
    for (let i = 0; i < observers.length; i++) {
      const obs = observers[i];
      const outerR = obs.fadeRadiusPx;
      if (outerR <= 0) continue;
      const diffGrad = dCtx.createRadialGradient(obs.x, obs.y, 10, obs.x, obs.y, outerR);
      diffGrad.addColorStop(0, 'rgba(0, 0, 0, 1)');
      diffGrad.addColorStop(0.45, 'rgba(0, 0, 0, 0.94)');
      diffGrad.addColorStop(0.72, 'rgba(0, 0, 0, 0.65)');
      diffGrad.addColorStop(0.88, 'rgba(0, 0, 0, 0.25)');
      diffGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      dCtx.fillStyle = diffGrad;
      dCtx.beginPath();
      dCtx.arc(obs.x, obs.y, outerR, 0, Math.PI * 2);
      dCtx.fill();
    }

    // 2. Dynamic local lights for active bombs, explosion flashes & fading afterglows
    for (let i = 0; i < lights.length; i++) {
      const light = lights[i];
      if (light.radiusPx <= 4 || light.cutoutStrength <= 0.02) continue;
      const a0 = Math.min(1, light.cutoutStrength).toFixed(3);
      const a1 = (Math.min(1, light.cutoutStrength) * 0.62).toFixed(3);
      const lGrad = dCtx.createRadialGradient(light.x, light.y, 4, light.x, light.y, light.radiusPx);
      lGrad.addColorStop(0, `rgba(0, 0, 0, ${a0})`);
      lGrad.addColorStop(0.48, `rgba(0, 0, 0, ${a1})`);
      lGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      dCtx.fillStyle = lGrad;
      dCtx.beginPath();
      dCtx.arc(light.x, light.y, light.radiusPx, 0, Math.PI * 2);
      dCtx.fill();
    }

    dCtx.restore();

    // Composite seamless darkness + diffused visors + dynamic light cutouts over the entire arena
    const prevSmooth = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(this.darknessCanvas, -pad, -pad, maskW, maskH);
    ctx.imageSmoothingEnabled = prevSmooth;
  }
}
