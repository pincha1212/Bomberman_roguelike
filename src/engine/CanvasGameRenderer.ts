import { BOMB_VARIANTS } from '../game/bombs';
import {
  collectPrioritizedDynamicLights,
  computeLightIlluminationAt,
  DynamicLight2D,
  ExplosionAfterglow,
  QUALITY_LIGHT_BUDGET,
} from '../game/lighting';
import {
  isBombTelegraphVisibleTo,
  isDecoyTrapFriendlyToObserver,
  shouldShareVisionWith,
} from '../game/modes';
import {
  BattleRoyaleStormState,
  BrMeteorTelegraph,
  BrSupplyDropEntity,
  getUpcomingSafeZoneRadius,
  isPointOutsideSafeCircle,
} from '../game/battleRoyale';
import { getPetEffectiveBonuses } from '../game/pets';
import { CLASSIC_ARENA_PALETTE, POWERUP_META, getWorldBiomeByTheme } from '../game/powerups';
import { resolveEffectiveFloorTheme } from '../game/floorBiomePalette';
import { resolveRoomDoorOrientation } from '../game/roomDoors';
import {
  getNearestStealthObserverDistanceTiles,
  resolveStealthVisibility,
  type StealthObserverPoint,
} from '../game/stealthVisibility';
import {
  computeInfectedVegForwardVisor,
  INFECTION_INFECTED_FORWARD_HALF_ANGLE_RAD,
  INFECTION_INFECTED_VEG_FORWARD_TILES,
  INFECTION_INFECTED_VISION_RANGE_TILES,
  INFECTION_INFECTED_VISION_SOFT_PX,
  INFECTION_SURVIVOR_VISION_RANGE_TILES,
  INFECTION_SURVIVOR_VISION_SOFT_PX,
  isPointInInfectedForwardCone,
  type InfectionPhaseId,
  type InfectionRustleAlert,
} from '../game/infection';
import {
  getBiomeWeatherConfig,
  getBiomeWeatherParticleCount,
  sampleBiomeWeatherParticle,
} from '../game/biomeWeather';
import {
  computeAccessibleTileMask,
  computeEntityPriorityAlpha,
  computeObserverTileKey,
  computePlayerVisibilityAlpha,
  getPlayerVisionProfile,
  isRectMaskAccessible,
  isTileMaskAccessible,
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
  CtfRenderState,
  EnemyEntity,
  EscortRenderState,
  ExplosionEntity,
  FloatingText,
  GameModeId,
  GamePhase,
  ItemPickup,
  MinecartEntity,
  PetState,
  PlayerState,
  PressureTrap,
  QualityLevel,
  RailSegment,
  SonarPing,
  TILE_SIZE,
  TileType,
  TrampolineEntity,
  TrapProjectileEntity,
  WallThemeId,
} from '../game/types';
import {
  drawEscortCaravan2D,
  drawEscortCaravanAura2D,
  drawEscortExitPortal2D,
  drawEscortHaystack2D,
  drawEscortHaystackSectorAura2D,
  drawEscortKingBack2D,
  drawEscortKingOverlay2D,
  drawEscortKingPointer2D,
  drawEscortSwitchPad2D,
} from './escortSprites';
import {
  drawRoomDoorSprite2D,
  drawSpellMageActor2D,
  drawTrapProjectileSprite2D,
  preloadAllTrapSprites,
} from './trapSpriteAtlas';
import { MAGE_DEATH_ANIM_MS, getTrapMetaSafe, resolveMageSpellKind } from '../game/trapCatalog';
import {
  drawBlockTile2D,
  drawBomb2D,
  drawBombTelegraph2D,
  drawBoss2D,
  drawBossTelegraphZone2D,
  drawCompanionPet2D,
  drawConveyorBelt2D,
  drawCurePickup2D,
  drawEnemy2D,
  drawExplosion2D,
  drawFloaters2D,
  drawFloorTile2D,
  drawPickup2D,
  drawPickupGlyph2D,
  drawPlayer2D,
  drawPressureTrap2D,
  drawRagdollDecoy2D,
  drawRoundedRect,
  drawSkullPickup2D,
  drawSonarPings2D,
  drawTrampoline2D,
  drawWallTile2D,
  getTerrainSpriteVersion,
} from './sprites2d';
import {
  drawBossArenaCenterMedallion2D,
  drawFloorContactOcclusion2D,
} from './boardSprites';
import {
  drawVfxBubbleSprite,
  drawVfxBurstSprite,
  drawVfxDebrisSprite,
  drawVfxEmberSprite,
  drawVfxFlashSprite,
  drawVfxRingSprite,
  drawVfxSmokeSprite,
  drawVfxSparkSprite,
  drawVfxStarSprite,
} from './vfxSpriteAtlas';
import {
  drawCastleBlockTile2D,
  drawCastleCourtyardDetails2D,
  drawCastleFloorTile2D,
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
  drawEdgeStairsOverlay2D,
  drawRailedFloorComposite2D,
  drawSeamlessTerrainCell2D,
  getCombinedFloorTilesetVersion,
  getSeamlessTerrainCanvas,
  isTransparentFloorOverlayKey,
} from './floorSpriteRegistry';
import {
  drawOrthoTileSprite2D,
  isBridgeFloorKey,
  isHazardousFloorKey,
  isLavaSurfaceKey,
  isOrthoTileKey,
  isPreservableEdgeKey,
  isWaterSurfaceKey,
  pickOrthoGrassKey,
  type OrthoTileKey,
} from './orthogonalAutotileAtlas';
import { pickOrganicTransitionForCell } from './terrainTransitionsAtlas';
import {
  drawAnimatedPropSprite2D,
  drawCombatDecals2D,
  drawContextualWallDecorations2D,
  drawMapProps2D,
  drawStealthCanopy2D,
  getLavaBubbleFrames,
  getWaterRippleFrames,
} from './propSprites';
import { drawStablesLayer2D } from './stableSprites';
import type { StableEstablishment, StablePropRuntimeState } from '../game/stables';
import {
  classifyFloorSurface,
  getSolidPropBlockedKeys,
  getStealthVegetationStateAt,
  type CombatDecal,
  type ContextualWallAttachment,
  type MapProp,
  type PropRuntimeState,
} from '../game/mapProps';
import { getEdgeFamilyFromFloorAndOverlay } from '../game/terrainBarriers';

function drawAtTileRotation2D(ctx: CanvasRenderingContext2D, px: number, py: number, rotation: number, draw: (x: number, y: number) => void): void {
  const turns = ((Math.trunc(rotation) % 4) + 4) % 4;
  if (turns === 0) { draw(px, py); return; }
  ctx.save();
  ctx.translate(px + TILE_SIZE / 2, py + TILE_SIZE / 2);
  ctx.rotate((turns * Math.PI) / 2);
  draw(-TILE_SIZE / 2, -TILE_SIZE / 2);
  ctx.restore();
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
  edgeStairs?: (number | null)[][];
  voidMask?: boolean[][];
  platform?: null;
  castleLayout?: CastleCourtyardLayout | null;
  dirtTiles?: boolean[][];
  gridRevision: number;
  mapSalt?: number;
  wallTheme?: WallThemeId;
  wallThemes?: (WallThemeId | null)[][];
  floorTheme?: WallThemeId;
  floorThemes?: (WallThemeId | null)[][];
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
  trapProjectiles?: TrapProjectileEntity[];
  roomDoors?: ReadonlySet<string>;
  bossTelegraphs?: import('../game/bossTelegraphs').BossTelegraphZone[];
  rails?: RailSegment[];
  minecarts?: MinecartEntity[];
  mapProps?: MapProp[];
  propRuntimeStates?: ReadonlyMap<string, PropRuntimeState>;
  stables?: StableEstablishment[];
  stablePropStates?: ReadonlyMap<string, StablePropRuntimeState>;
  stableMounts?: PetState[];
  combatDecals?: CombatDecal[];
  contextualDecorations?: ContextualWallAttachment[];
  forceBlastPreview?: boolean;
  sonarPings?: SonarPing[];
  sonarRevealMs?: number;
  shakeTrauma: number;
  animTimeMs: number;
  dtSec: number;
  quality: QualityLevel;
  battleRoyale?: {
    storm: BattleRoyaleStormState;
    supplyDrops: BrSupplyDropEntity[];
    meteors: BrMeteorTelegraph[];
    frenzyActive: boolean;
    denseFogActive?: boolean;
    spectatorTargetId: string | null;
    looseMounts?: PetState[];
  } | null;
  ctf?: CtfRenderState | null;
  escort?: EscortRenderState | null;
  infection?: {
    rustleAlerts: InfectionRustleAlert[];
    localIsInfected: boolean;
    phase: InfectionPhaseId;
  } | null;
  hotPotato?: {
    phase: 'playing' | 'round_break' | 'gameover';
    bombStatus: 'carried' | 'thrown' | 'dropped';
    ownerId: string;
    ownerName: string;
    fuseMs: number;
    fuseTotalMs: number;
    droppedPx: number;
    droppedPy: number;
    aimPath: Array<{ x: number; y: number }>;
    aimBlastCells?: Array<{ gx: number; gy: number }>;
  } | null;
  petReleaseHoldPct?: number;
}

const TERRAIN_PADDING_TILES = 7;
const TERRAIN_PADDING_PX = TERRAIN_PADDING_TILES * TILE_SIZE;
const MAX_PARTICLES = 560;

export interface SpatialRenderSnapshot {
  camBounds: { minX: number; minY: number; maxX: number; maxY: number };
  listenerX: number;
  listenerY: number;
  listenerFloor: 0 | 1;
  viewPlayerId: string;
  strictFog: boolean;
  isPlayingVision: boolean;
  accessMask: Uint8Array | null;
  gridW: number;
  gridH: number;
  tiles: readonly (readonly TileType[])[] | null;
  observers: readonly VisionObserver[];
}

type ParticleKind = 'square' | 'ember' | 'shard' | 'smoke' | 'debris' | 'ring' | 'spark';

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
  rot: number;
  vRot: number;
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
  private cachedWallThemesRef: (WallThemeId | null)[][] | undefined = undefined;
  private cachedFloorTheme: WallThemeId = 'stone';
  private cachedFloorThemesRef: (WallThemeId | null)[][] | undefined = undefined;
  private cachedRoomDoorsCount = -1;
  private cachedGridW = 0;
  private cachedGridH = 0;
  private cachedBgGrad: CanvasGradient | null = null;
  private cachedBgTheme: WallThemeId = 'stone';
  private cachedBgIsCastle = false;
  private cachedBgW = 0;
  private cachedBgH = 0;
  private cachedLiquidCells: Array<{
    gx: number;
    gy: number;
    px: number;
    py: number;
    isWater: boolean;
    hasN: boolean;
    hasS: boolean;
    hasW: boolean;
    hasE: boolean;
    cellHashVal: number;
  }> = [];
  private cachedLiquidFloorRef: (AnyFloorTileKey | null)[][] | undefined = undefined;
  private cachedLiquidOverlayRef: (OrthoTileKey | null)[][] | undefined = undefined;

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
    rot: 0,
    vRot: 0,
    color: '#ffffff',
    life: 0,
    maxLife: 1,
  }));
  private particleCursor = 0;
  private entityVisibilityAlpha = new Map<string, number>();
  private accessibleMaskBuf: Uint8Array = new Uint8Array(0);
  private accessibleQueueBuf: Int32Array = new Int32Array(0);
  private cachedAccessRevision = -1;
  private cachedAccessGridW = 0;
  private cachedAccessGridH = 0;
  private cachedAccessObsKey = '';
  private cachedAccessVoidRef: boolean[][] | undefined = undefined;
  private cachedAccessCount = 0;

  private lastRawCamBounds: { minX: number; minY: number; maxX: number; maxY: number } | null = null;
  private lastListenerX = 0;
  private lastListenerY = 0;
  private lastListenerFloor: 0 | 1 = 0;
  private lastViewPlayerId = '';
  private lastRenderStrictFog = false;
  private lastRenderIsPlayingVision = false;
  private lastRenderAccessMask: Uint8Array | null = null;
  private lastRenderGridW = 0;
  private lastRenderGridH = 0;
  private lastRenderTiles: readonly (readonly TileType[])[] | null = null;
  private lastRenderObservers: VisionObserver[] = [];

  public getSpatialRenderSnapshot(): SpatialRenderSnapshot | null {
    if (!this.lastRawCamBounds) return null;
    return {
      camBounds: this.lastRawCamBounds,
      listenerX: this.lastListenerX,
      listenerY: this.lastListenerY,
      listenerFloor: this.lastListenerFloor,
      viewPlayerId: this.lastViewPlayerId,
      strictFog: this.lastRenderStrictFog,
      isPlayingVision: this.lastRenderIsPlayingVision,
      accessMask: this.lastRenderAccessMask,
      gridW: this.lastRenderGridW,
      gridH: this.lastRenderGridH,
      tiles: this.lastRenderTiles,
      observers: this.lastRenderObservers,
    };
  }

  public isWorldPointInViewport(wx: number, wy: number, marginPx = 48): boolean {
    const b = this.lastRawCamBounds;
    if (!b) return true;
    return (
      wx >= b.minX - marginPx &&
      wx <= b.maxX + marginPx &&
      wy >= b.minY - marginPx &&
      wy <= b.maxY + marginPx
    );
  }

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

  private rebuildLiquidCellsCache(
    gridW: number,
    gridH: number,
    voidMask?: boolean[][],
    floorSprites?: (AnyFloorTileKey | null)[][],
    platformOverlays?: (OrthoTileKey | null)[][]
  ): void {
    this.cachedLiquidFloorRef = floorSprites;
    this.cachedLiquidOverlayRef = platformOverlays;
    const next: typeof this.cachedLiquidCells = [];
    if (!floorSprites || floorSprites.length === 0) {
      this.cachedLiquidCells = next;
      return;
    }
    for (let gy = 0; gy < gridH; gy++) {
      const fRow = floorSprites[gy];
      if (!fRow) continue;
      const oRow = platformOverlays?.[gy];
      for (let gx = 0; gx < gridW; gx++) {
        if (voidMask?.[gy]?.[gx]) continue;
        const fKey = fRow[gx];
        if (!fKey) continue;
        if (oRow?.[gx]) continue; // Keep elevated bridge decks clean; water flows beneath
        const isWater = isWaterSurfaceKey(fKey);
        const isLava = !isWater && isLavaSurfaceKey(fKey);
        if (!isWater && !isLava) continue;
        const checkSame = isWater ? isWaterSurfaceKey : isLavaSurfaceKey;
        next.push({
          gx,
          gy,
          px: gx * TILE_SIZE,
          py: gy * TILE_SIZE,
          isWater,
          hasN: checkSame(floorSprites[gy - 1]?.[gx] ?? null),
          hasS: checkSame(floorSprites[gy + 1]?.[gx] ?? null),
          hasW: checkSame(fRow[gx - 1] ?? null),
          hasE: checkSame(fRow[gx + 1] ?? null),
          cellHashVal: ((gx * 73 + gy * 139) % 100) / 100,
        });
      }
    }
    this.cachedLiquidCells = next;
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
    wallThemes?: (WallThemeId | null)[][],
    edgeStairs?: (number | null)[][],
    floorTheme?: WallThemeId,
    floorThemes?: (WallThemeId | null)[][],
    roomDoors?: ReadonlySet<string>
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

    const mapUsesOrthoFloor = Boolean(
      floorSprites?.some((row) => row?.some((k) => isOrthoTileKey(k))) ||
        platformOverlays?.some((row) => row?.some((k) => isOrthoTileKey(k)))
    );

    // Pass 1: Biome floor tiles (draw bridges & railed custom floors directly over ground or void abyss)
    for (let ty = minY; ty <= maxY; ty++) {
      for (let tx = minX; tx <= maxX; tx++) {
        const customFloorKey = floorSprites?.[ty]?.[tx] ?? null;
        const railingKey = platformOverlays?.[ty]?.[tx] ?? null;
        const cellFloorTheme = resolveEffectiveFloorTheme({
          cellFloorTheme: floorThemes?.[ty]?.[tx] ?? null,
          mapFloorTheme: floorTheme ?? null,
          wallTheme,
        });
        if (isVoid(tx, ty)) {
          if (railingKey || isBridgeFloorKey(customFloorKey)) {
            tCtx.save();
            tCtx.fillStyle = 'rgba(2, 6, 23, 0.52)';
            tCtx.fillRect(tx * TILE_SIZE + 2, ty * TILE_SIZE + 8, TILE_SIZE - 4, TILE_SIZE);
            tCtx.restore();
          }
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
                TILE_SIZE,
                cellFloorTheme
              )
            ) {
              drawAnyFloorSpriteTile2D(
                tCtx,
                railingKey,
                tx * TILE_SIZE,
                ty * TILE_SIZE,
                0,
                TILE_SIZE,
                cellFloorTheme
              );
            }
          } else if (isBridgeFloorKey(customFloorKey) && customFloorKey) {
            drawAnyFloorSpriteTile2D(
              tCtx,
              customFloorKey,
              tx * TILE_SIZE,
              ty * TILE_SIZE,
              floorRotations?.[ty]?.[tx] ?? 0,
              TILE_SIZE,
              cellFloorTheme
            );
          }
          continue;
        }
        const maybeDrawStairs = () => {
          const stairMask = edgeStairs?.[ty]?.[tx] ?? 0;
          if (!stairMask) return;
          const fam = getEdgeFamilyFromFloorAndOverlay(customFloorKey, railingKey);
          if (fam) {
            drawEdgeStairsOverlay2D(
              tCtx,
              stairMask,
              fam,
              tx * TILE_SIZE,
              ty * TILE_SIZE,
              TILE_SIZE,
              cellFloorTheme
            );
          }
        };
        const drawMatchedGrassUnderlay = (x: number, y: number) => {
          const preferOrthoGrass = mapUsesOrthoFloor || isOrthoTileKey(customFloorKey) || isOrthoTileKey(railingKey);
          if (
            preferOrthoGrass &&
            drawOrthoTileSprite2D(
              tCtx,
              pickOrthoGrassKey(x, y),
              x * TILE_SIZE,
              y * TILE_SIZE,
              0,
              TILE_SIZE,
              cellFloorTheme
            )
          ) {
            return;
          }
          if (
            !drawFloorSpriteTile2D(
              tCtx,
              pickFloorGrassKey(x, y),
              x * TILE_SIZE,
              y * TILE_SIZE,
              0,
              TILE_SIZE,
              cellFloorTheme
            )
          ) {
            drawFloorTile2D(tCtx, x, y, x * TILE_SIZE, y * TILE_SIZE, CLASSIC_ARENA_PALETTE, cellFloorTheme, gridW, gridH);
          }
        };
        if (railingKey) {
          if (customFloorKey && (isWaterSurfaceKey(customFloorKey) || isLavaSurfaceKey(customFloorKey))) {
            drawAnyFloorSpriteTile2D(
              tCtx,
              customFloorKey,
              tx * TILE_SIZE,
              ty * TILE_SIZE,
              floorRotations?.[ty]?.[tx] ?? 0,
              TILE_SIZE,
              cellFloorTheme
            );
          } else if (castleLayout) {
            drawCastleFloorTile2D(tCtx, tx, ty, tx * TILE_SIZE, ty * TILE_SIZE, castleLayout);
          } else {
            drawMatchedGrassUnderlay(tx, ty);
          }
          const edgeOrganicPick =
            customFloorKey && isPreservableEdgeKey(railingKey)
              ? pickOrganicTransitionForCell({
                  floorTiles: floorSprites,
                  floorRotations,
                  platformOverlays,
                  edgeStairs,
                  tiles,
                  voidMask,
                  x: tx,
                  y: ty,
                  mapSalt,
                })
              : null;
          const seamlessEdgeBase =
            customFloorKey && isPreservableEdgeKey(railingKey)
              ? getSeamlessTerrainCanvas({
                  floorTiles: floorSprites,
                  floorRotations,
                  floorThemes,
                  mapFloorTheme: floorTheme ?? null,
                  wallTheme,
                  platformOverlays,
                  edgeStairs,
                  tiles,
                  voidMask,
                  x: tx,
                  y: ty,
                  floorTheme: cellFloorTheme,
                  organicPick: edgeOrganicPick,
                })
              : null;
          if (
            drawRailedFloorComposite2D(
              tCtx,
              customFloorKey,
              floorRotations?.[ty]?.[tx] ?? 0,
              railingKey,
              0,
              tx * TILE_SIZE,
              ty * TILE_SIZE,
              TILE_SIZE,
              cellFloorTheme,
              seamlessEdgeBase
            ) ||
            drawAnyFloorSpriteTile2D(
              tCtx,
              railingKey,
              tx * TILE_SIZE,
              ty * TILE_SIZE,
              0,
              TILE_SIZE,
              cellFloorTheme
            )
          ) {
            maybeDrawStairs();
            continue;
          }
        }
        if (customFloorKey) {
          if (isTransparentFloorOverlayKey(customFloorKey)) {
            if (castleLayout) {
              drawCastleFloorTile2D(tCtx, tx, ty, tx * TILE_SIZE, ty * TILE_SIZE, castleLayout);
            } else {
              drawMatchedGrassUnderlay(tx, ty);
            }
          }
          const organicPick = pickOrganicTransitionForCell({
            floorTiles: floorSprites,
            floorRotations,
            platformOverlays,
            edgeStairs,
            tiles,
            voidMask,
            x: tx,
            y: ty,
            mapSalt,
          });
          if (
            drawSeamlessTerrainCell2D(tCtx, {
              floorTiles: floorSprites,
              floorRotations,
              floorThemes,
              mapFloorTheme: floorTheme ?? null,
              wallTheme,
              platformOverlays,
              edgeStairs,
              tiles,
              voidMask,
              x: tx,
              y: ty,
              pxX: tx * TILE_SIZE,
              pyY: ty * TILE_SIZE,
              size: TILE_SIZE,
              floorTheme: cellFloorTheme,
              organicPick,
            })
          ) {
            maybeDrawStairs();
            continue;
          }
        }
        if (castleLayout) {
          drawCastleFloorTile2D(tCtx, tx, ty, tx * TILE_SIZE, ty * TILE_SIZE, castleLayout);
        } else {
          drawMatchedGrassUnderlay(tx, ty);
        }
      }
    }

    // Pass 2.5: Wall/block contact AO shadows (skip on water/lava so real sprite banks stay clean)
    for (let ty = minY; ty <= maxY; ty++) {
      for (let tx = minX; tx <= maxX; tx++) {
        if (isVoid(tx, ty)) continue;
        const fKey = floorSprites?.[ty]?.[tx] ?? null;
        const oKey = platformOverlays?.[ty]?.[tx] ?? null;
        if (!isHazardousFloorKey(fKey, oKey)) {
          drawFloorContactOcclusion2D(tCtx, tx, ty, tx * TILE_SIZE, ty * TILE_SIZE, tiles);
        }
      }
    }

    // Pass 3: Walls and destructible blocks
    for (let ty = minY; ty <= maxY; ty++) {
      for (let tx = minX; tx <= maxX; tx++) {
        const bridgedVoid = isVoidBridged(tx, ty);
        if (isVoid(tx, ty) && !bridgedVoid) continue;
        const tileType = tiles[ty][tx];
        const cellTheme = wallThemes?.[ty]?.[tx] ?? wallTheme;
        if (!bridgedVoid && tileType === TileType.WALL) {
          drawAtTileRotation2D(tCtx, tx * TILE_SIZE, ty * TILE_SIZE, tileRotations?.[ty]?.[tx] ?? 0, (px, py) => {
            if (castleLayout) drawCastleWallTile2D(tCtx, tx, ty, px, py, tiles, castleLayout);
            else drawWallTile2D(tCtx, tx, ty, px, py, CLASSIC_ARENA_PALETTE, tiles, cellTheme, roomDoors);
          });
        } else if (tileType === TileType.BLOCK && !roomDoors?.has(`${tx},${ty}`)) {
          drawAtTileRotation2D(tCtx, tx * TILE_SIZE, ty * TILE_SIZE, tileRotations?.[ty]?.[tx] ?? 0, (px, py) => {
            if (castleLayout) drawCastleBlockTile2D(tCtx, px, py, tx, ty, mapSalt);
            else drawBlockTile2D(tCtx, px, py, CLASSIC_ARENA_PALETTE, tx, ty, mapSalt, cellTheme);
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
    floorLevel: 0 | 1 = 0,
    rot = 0,
    vRot = 0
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
    slot.rot = rot;
    slot.vRot = vRot;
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

  public spawnRingPx(
    px: number,
    py: number,
    colorHex: string,
    maxRadius = 42,
    maxLife = 0.34,
    floorLevel: 0 | 1 = 0
  ): void {
    this.allocParticle('ring', px, py, 0, 0, 0, 0, maxRadius, colorHex, maxLife, floorLevel);
  }

  public spawnStepDustPx(
    px: number,
    py: number,
    colorHex = '#cbd5e1',
    count = 3,
    floorLevel: 0 | 1 = 0
  ): void {
    if (
      !this.isWorldPointInViewport(px, py, 72) ||
      (this.lastRawCamBounds && floorLevel !== this.lastListenerFloor)
    ) {
      return;
    }
    for (let i = 0; i < count; i++) {
      this.allocParticle(
        'smoke',
        px + (Math.random() - 0.5) * 10,
        py + (Math.random() - 0.5) * 4,
        (Math.random() - 0.5) * 26,
        -10 - Math.random() * 18,
        -12,
        4.2,
        4 + Math.random() * 3.5,
        colorHex,
        0.22 + Math.random() * 0.14,
        floorLevel
      );
    }
  }

  public spawnCornerSparkPx(
    px: number,
    py: number,
    dirX: number,
    dirY: number,
    colorHex = '#fde047',
    floorLevel: 0 | 1 = 0
  ): void {
    if (
      !this.isWorldPointInViewport(px, py, 72) ||
      (this.lastRawCamBounds && floorLevel !== this.lastListenerFloor)
    ) {
      return;
    }
    for (let i = 0; i < 4; i++) {
      const spread = (Math.random() - 0.5) * 1.1;
      const baseAng = Math.atan2(-dirY, -dirX) + spread;
      const speed = 52 + Math.random() * 68;
      this.allocParticle(
        'spark',
        px + (Math.random() - 0.5) * 6,
        py + (Math.random() - 0.5) * 6,
        Math.cos(baseAng) * speed,
        Math.sin(baseAng) * speed,
        35,
        5.5,
        4.5 + Math.random() * 2.5,
        i % 2 === 0 ? colorHex : '#ffffff',
        0.16 + Math.random() * 0.1,
        floorLevel
      );
    }
  }

  public spawnBlockSmashFx(
    px: number,
    py: number,
    blockColor: string,
    accentColor = '#fb7185',
    floorLevel: 0 | 1 = 0
  ): void {
    // Expanding ground shockwave ring
    this.allocParticle('ring', px, py, 0, 0, 0, 0, 44, accentColor, 0.32, floorLevel);

    // Tumbling wood/stone chunks with gravity
    for (let i = 0; i < 12; i++) {
      const angle = (Math.PI * 2 * i) / 12 + (Math.random() - 0.5) * 0.45;
      const speed = 75 + Math.random() * 145;
      this.allocParticle(
        'debris',
        px + (Math.random() - 0.5) * 14,
        py + (Math.random() - 0.5) * 14,
        Math.cos(angle) * speed,
        Math.sin(angle) * speed - 48,
        290,
        2.6,
        5.2 + Math.random() * 4.5,
        i % 4 === 0 ? accentColor : blockColor,
        0.38 + Math.random() * 0.22,
        floorLevel,
        Math.random() * Math.PI * 2,
        (Math.random() < 0.5 ? -1 : 1) * (8 + Math.random() * 10)
      );
    }

    // Crisp bright splinter sparks
    for (let s = 0; s < 8; s++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 110 + Math.random() * 150;
      this.allocParticle(
        'spark',
        px,
        py,
        Math.cos(angle) * speed,
        Math.sin(angle) * speed - 20,
        120,
        4.2,
        6 + Math.random() * 4,
        s % 2 === 0 ? '#fde68a' : accentColor,
        0.22 + Math.random() * 0.14,
        floorLevel
      );
    }

    // Grounded impact dust plumes
    for (let d = 0; d < 4; d++) {
      const ang = (Math.PI * 2 * d) / 4 + Math.random() * 0.5;
      const sp = 28 + Math.random() * 36;
      this.allocParticle(
        'smoke',
        px + (Math.random() - 0.5) * 12,
        py + (Math.random() - 0.5) * 10,
        Math.cos(ang) * sp,
        Math.sin(ang) * sp - 18,
        -15,
        3.2,
        9 + Math.random() * 6,
        '#94a3b8',
        0.36 + Math.random() * 0.18,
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
    wallThemes?: (WallThemeId | null)[][],
    edgeStairs?: (number | null)[][],
    floorTheme?: WallThemeId,
    floorThemes?: (WallThemeId | null)[][],
    roomDoors?: ReadonlySet<string>
  ): void {
    const gridH = tiles.length;
    const gridW = tiles[0]?.length ?? 0;
    if (gridW === 0 || gridH === 0) return;
    const isVoid = (x: number, y: number) => Boolean(voidMask?.[y]?.[x]);
    const isVoidBridged = (x: number, y: number) =>
      isVoid(x, y) &&
      (isBridgeFloorKey(floorSprites?.[y]?.[x] ?? null) ||
        isBridgeFloorKey(platformOverlays?.[y]?.[x] ?? null));

    const effectiveMapFloorTheme = resolveEffectiveFloorTheme({
      mapFloorTheme: floorTheme ?? null,
      wallTheme,
    });
    const spriteVersion = getTerrainSpriteVersion();
    const castleSpriteVersion = getCastleSpriteVersion();
    const floorSpriteVersion = getCombinedFloorTilesetVersion();
    const castleVariant = castleLayout?.variant ?? 0;
    const roomDoorsCount = roomDoors?.size ?? 0;
    if (
      this.cachedTerrainRevision === gridRevision &&
      this.cachedTerrainSpriteVersion === spriteVersion &&
      this.cachedCastleVariant === castleVariant &&
      this.cachedCastleSpriteVersion === castleSpriteVersion &&
      this.cachedFloorSpriteVersion === floorSpriteVersion &&
      this.cachedMapSalt === mapSalt &&
      this.cachedWallTheme === wallTheme &&
      this.cachedWallThemesRef === wallThemes &&
      this.cachedFloorTheme === effectiveMapFloorTheme &&
      this.cachedFloorThemesRef === floorThemes &&
      this.cachedRoomDoorsCount === roomDoorsCount &&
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
    this.cachedWallThemesRef = wallThemes;
    this.cachedFloorTheme = effectiveMapFloorTheme;
    this.cachedFloorThemesRef = floorThemes;
    this.cachedRoomDoorsCount = roomDoorsCount;
    this.cachedGridW = gridW;
    this.cachedGridH = gridH;
    this.rebuildLiquidCellsCache(gridW, gridH, voidMask, floorSprites, platformOverlays);
    const mapUsesOrthoFloor = Boolean(
      floorSprites?.some((row) => row?.some((k) => isOrthoTileKey(k))) ||
        platformOverlays?.some((row) => row?.some((k) => isOrthoTileKey(k)))
    );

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
        const cellFloorTheme = resolveEffectiveFloorTheme({
          cellFloorTheme: inside ? (floorThemes?.[gy]?.[gx] ?? null) : null,
          mapFloorTheme: floorTheme ?? null,
          wallTheme,
        });
        if (inside && isVoid(gx, gy)) {
          const customFloorKey = floorSprites?.[gy]?.[gx] ?? null;
          const railingKey = platformOverlays?.[gy]?.[gx] ?? null;
          if (railingKey || isBridgeFloorKey(customFloorKey)) {
            tCtx.save();
            tCtx.fillStyle = 'rgba(2, 6, 23, 0.52)';
            tCtx.fillRect(gx * TILE_SIZE + 2, gy * TILE_SIZE + 8, TILE_SIZE - 4, TILE_SIZE);
            tCtx.restore();
          }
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
                TILE_SIZE,
                cellFloorTheme
              )
            ) {
              drawAnyFloorSpriteTile2D(
                tCtx,
                railingKey,
                gx * TILE_SIZE,
                gy * TILE_SIZE,
                0,
                TILE_SIZE,
                cellFloorTheme
              );
            }
          } else if (isBridgeFloorKey(customFloorKey) && customFloorKey) {
            drawAnyFloorSpriteTile2D(
              tCtx,
              customFloorKey,
              gx * TILE_SIZE,
              gy * TILE_SIZE,
              floorRotations?.[gy]?.[gx] ?? 0,
              TILE_SIZE,
              cellFloorTheme
            );
          }
          continue;
        }
        if (inside) {
          const customFloorKey = floorSprites?.[gy]?.[gx] ?? null;
          const railingKey = platformOverlays?.[gy]?.[gx] ?? null;
          const maybeDrawStairs = () => {
            const stairMask = edgeStairs?.[gy]?.[gx] ?? 0;
            if (!stairMask) return;
            const fam = getEdgeFamilyFromFloorAndOverlay(customFloorKey, railingKey);
            if (fam) {
              drawEdgeStairsOverlay2D(
                tCtx,
                stairMask,
                fam,
                gx * TILE_SIZE,
                gy * TILE_SIZE,
                TILE_SIZE,
                cellFloorTheme
              );
            }
          };
          const drawMatchedGrassUnderlay = (x: number, y: number) => {
            const preferOrthoGrass = mapUsesOrthoFloor || isOrthoTileKey(customFloorKey) || isOrthoTileKey(railingKey);
            if (
              preferOrthoGrass &&
              drawOrthoTileSprite2D(
                tCtx,
                pickOrthoGrassKey(x, y),
                x * TILE_SIZE,
                y * TILE_SIZE,
                0,
                TILE_SIZE,
                cellFloorTheme
              )
            ) {
              return;
            }
            if (
              !drawFloorSpriteTile2D(
                tCtx,
                pickFloorGrassKey(x, y),
                x * TILE_SIZE,
                y * TILE_SIZE,
                0,
                TILE_SIZE,
                cellFloorTheme
              )
            ) {
              drawFloorTile2D(tCtx, x, y, x * TILE_SIZE, y * TILE_SIZE, CLASSIC_ARENA_PALETTE, cellFloorTheme, gridW, gridH);
            }
          };
          if (railingKey) {
            if (customFloorKey && (isWaterSurfaceKey(customFloorKey) || isLavaSurfaceKey(customFloorKey))) {
              drawAnyFloorSpriteTile2D(
                tCtx,
                customFloorKey,
                gx * TILE_SIZE,
                gy * TILE_SIZE,
                floorRotations?.[gy]?.[gx] ?? 0,
                TILE_SIZE,
                cellFloorTheme
              );
            } else if (castleLayout) {
              drawCastleFloorTile2D(tCtx, gx, gy, gx * TILE_SIZE, gy * TILE_SIZE, castleLayout);
            } else {
              drawMatchedGrassUnderlay(gx, gy);
            }
            const edgeOrganicPick =
              customFloorKey && isPreservableEdgeKey(railingKey)
                ? pickOrganicTransitionForCell({
                    floorTiles: floorSprites,
                    floorRotations,
                    platformOverlays,
                    edgeStairs,
                    tiles,
                    voidMask,
                    x: gx,
                    y: gy,
                    mapSalt,
                  })
                : null;
            const seamlessEdgeBase =
              customFloorKey && isPreservableEdgeKey(railingKey)
                ? getSeamlessTerrainCanvas({
                    floorTiles: floorSprites,
                    floorRotations,
                    floorThemes,
                    mapFloorTheme: floorTheme ?? null,
                    wallTheme,
                    platformOverlays,
                    edgeStairs,
                    tiles,
                    voidMask,
                    x: gx,
                    y: gy,
                    floorTheme: cellFloorTheme,
                    organicPick: edgeOrganicPick,
                  })
                : null;
            if (
              drawRailedFloorComposite2D(
                tCtx,
                customFloorKey,
                floorRotations?.[gy]?.[gx] ?? 0,
                railingKey,
                0,
                gx * TILE_SIZE,
                gy * TILE_SIZE,
                TILE_SIZE,
                cellFloorTheme,
                seamlessEdgeBase
              ) ||
              drawAnyFloorSpriteTile2D(
                tCtx,
                railingKey,
                gx * TILE_SIZE,
                gy * TILE_SIZE,
                0,
                TILE_SIZE,
                cellFloorTheme
              )
            ) {
              maybeDrawStairs();
              continue;
            }
          }
          if (customFloorKey) {
            if (isTransparentFloorOverlayKey(customFloorKey)) {
              if (castleLayout) {
                drawCastleFloorTile2D(tCtx, gx, gy, gx * TILE_SIZE, gy * TILE_SIZE, castleLayout);
              } else {
                drawMatchedGrassUnderlay(gx, gy);
              }
            }
            const organicPick = pickOrganicTransitionForCell({
              floorTiles: floorSprites,
              floorRotations,
              platformOverlays,
              edgeStairs,
              tiles,
              voidMask,
              x: gx,
              y: gy,
              mapSalt,
            });
            if (
              drawSeamlessTerrainCell2D(tCtx, {
                floorTiles: floorSprites,
                floorRotations,
                floorThemes,
                mapFloorTheme: floorTheme ?? null,
                wallTheme,
                platformOverlays,
                edgeStairs,
                tiles,
                voidMask,
                x: gx,
                y: gy,
                pxX: gx * TILE_SIZE,
                pyY: gy * TILE_SIZE,
                size: TILE_SIZE,
                floorTheme: cellFloorTheme,
                organicPick,
              })
            ) {
              maybeDrawStairs();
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
        } else if (
          inside &&
          mapUsesOrthoFloor &&
          drawOrthoTileSprite2D(
            tCtx,
            pickOrthoGrassKey(gx, gy),
            gx * TILE_SIZE,
            gy * TILE_SIZE,
            0,
            TILE_SIZE,
            cellFloorTheme
          )
        ) {
          continue;
        } else if (
          inside &&
          drawFloorSpriteTile2D(
            tCtx,
            pickFloorGrassKey(gx, gy),
            gx * TILE_SIZE,
            gy * TILE_SIZE,
            0,
            TILE_SIZE,
            cellFloorTheme
          )
        ) {
          continue;
        } else if (!inside && hasCutouts) {
          // Keep outer apron clean dark void so carved non-rectangular silhouettes pop sharply
          continue;
        } else {
          drawFloorTile2D(tCtx, gx, gy, gx * TILE_SIZE, gy * TILE_SIZE, CLASSIC_ARENA_PALETTE, cellFloorTheme, gridW, gridH);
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

    // Pass 2.5: Directional wall/block drop shadows (skip on water/lava so real sprite banks stay clean)
    for (let gy = 0; gy < gridH; gy++) {
      for (let gx = 0; gx < gridW; gx++) {
        if (isVoid(gx, gy)) continue;
        const fKey = floorSprites?.[gy]?.[gx] ?? null;
        const oKey = platformOverlays?.[gy]?.[gx] ?? null;
        if (!isHazardousFloorKey(fKey, oKey)) {
          drawFloorContactOcclusion2D(tCtx, gx, gy, gx * TILE_SIZE, gy * TILE_SIZE, tiles);
        }
      }
    }

    // Pass 3: 2.5D Walls and destructible blocks sit cleanly on top of floor/scorch/AO
    for (let gy = 0; gy < gridH; gy++) {
      for (let gx = 0; gx < gridW; gx++) {
        const bridgedVoid = isVoidBridged(gx, gy);
        if (isVoid(gx, gy) && !bridgedVoid) continue;
        const tile = tiles[gy][gx];
        const cellTheme = wallThemes?.[gy]?.[gx] ?? wallTheme;
        if (!bridgedVoid && tile === TileType.WALL) {
          drawAtTileRotation2D(tCtx, gx * TILE_SIZE, gy * TILE_SIZE, tileRotations?.[gy]?.[gx] ?? 0, (px, py) => {
            if (castleLayout) drawCastleWallTile2D(tCtx, gx, gy, px, py, tiles, castleLayout);
            else drawWallTile2D(tCtx, gx, gy, px, py, CLASSIC_ARENA_PALETTE, tiles, cellTheme, roomDoors);
          });
        } else if (tile === TileType.BLOCK && !roomDoors?.has(`${gx},${gy}`)) {
          drawAtTileRotation2D(tCtx, gx * TILE_SIZE, gy * TILE_SIZE, tileRotations?.[gy]?.[gx] ?? 0, (px, py) => {
            if (castleLayout) drawCastleBlockTile2D(tCtx, px, py, gx, gy, mapSalt);
            else drawBlockTile2D(tCtx, px, py, CLASSIC_ARENA_PALETTE, gx, gy, mapSalt, cellTheme);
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
      p.rot += p.vRot * dtSec;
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
    dtSec: number,
    hasBossHud: boolean,
    spectatorTargetId?: string | null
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
      const spectated = spectatorTargetId
        ? availablePlayers.find((p) => p.id === spectatorTargetId) ?? null
        : null;
      const localHumans = (players ?? [player]).filter((p) => !p.isDead && p.controlSlot !== 'ai');
      const focusPlayers = spectated
        ? [spectated]
        : localHumans.length > 0
          ? localHumans
          : availablePlayers.length > 0
            ? availablePlayers
            : [player];
      let sumX = 0;
      let sumY = 0;
      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      let maxY = -Infinity;
      for (const fp of focusPlayers) {
        const floorOffsetY = -(fp.accessVisualOffsetPx ?? 0);
        const fx = fp.x + fp.width / 2;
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
      const multiFitZoom =
        focusPlayers.length > 1
          ? Math.min(availW / spanW, availH / spanH)
          : Math.max(1.08, fitZoom * 1.54);
      const targetZoom = Math.min(1.62, Math.max(focusPlayers.length > 1 ? fitZoom : 1.08, multiFitZoom));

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
      edgeStairs,
      voidMask,
      castleLayout = null,
      dirtTiles,
      gridRevision,
      mapSalt = 0,
      wallTheme = 'stone',
      wallThemes,
      floorTheme,
      floorThemes,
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
      trapProjectiles = [],
      roomDoors,
      bossTelegraphs = [],
      rails = [],
      minecarts = [],
      mapProps = [],
      propRuntimeStates,
      combatDecals = [],
      contextualDecorations = [],
      forceBlastPreview = false,
      sonarPings = [],
      sonarRevealMs = 0,
      shakeTrauma,
      animTimeMs,
      dtSec,
      quality,
      battleRoyale = null,
      ctf = null,
      escort = null,
      infection = null,
      hotPotato = null,
    } = input;

    const gridH = tiles.length;
    const gridW = tiles[0]?.length ?? 0;
    if (gridW === 0 || gridH === 0) return;

    const worldW = gridW * TILE_SIZE;
    const worldH = gridH * TILE_SIZE;

    const spectatorTargetId = battleRoyale?.spectatorTargetId ?? null;
    this.ensureTerrainCache(tiles, gridRevision, mapSalt, dirtTiles, wallTheme, castleLayout, tileRotations, floorSprites, floorRotations, voidMask, platformOverlays, wallThemes, edgeStairs, floorTheme, floorThemes, roomDoors);
    this.updateParticles(dtSec);
    const effectiveCameraMode: CameraMode = gameMode === 'infection' ? 'action' : cameraMode;
    const { topInset } = this.updateCamera2D(
      phase,
      effectiveCameraMode,
      player,
      players,
      worldW,
      worldH,
      dtSec,
      Boolean(boss && !boss.defeated),
      spectatorTargetId
    );

    const ctx = this.ctx;
    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    // 1. World biome deep arena backdrop (pure #000000 during tactical vision gameplay; crisp full-arena visibility in hotpotato and Escort Act III haystack siege)
    const isPlayingVision =
      (phase === 'playing' || phase === 'paused') &&
      gameMode !== 'hotpotato' &&
      !(gameMode === 'escort4v4' && escort?.act === 3);
    const strictFog = isPlayingVision;
    const biome = getWorldBiomeByTheme(wallTheme);
    ctx.fillStyle = isPlayingVision
      ? '#000000'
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

    const invZoom = 1 / Math.max(0.2, this.camZoom);
    const rawCamMinX = this.camX - centerScreenX * invZoom;
    const rawCamMaxX = this.camX + (this.viewportW - centerScreenX) * invZoom;
    const rawCamMinY = this.camY - centerScreenY * invZoom;
    const rawCamMaxY = this.camY + (this.viewportH - centerScreenY) * invZoom;
    this.lastRawCamBounds = {
      minX: rawCamMinX - 18,
      minY: rawCamMinY - 18,
      maxX: rawCamMaxX + 18,
      maxY: rawCamMaxY + 18,
    };
    const visPad = 120;
    const visMinX = rawCamMinX - visPad;
    const visMaxX = rawCamMaxX + visPad;
    const visMinY = rawCamMinY - visPad;
    const visMaxY = rawCamMaxY + visPad;
    const visBounds = { minX: visMinX, minY: visMinY, maxX: visMaxX, maxY: visMaxY };
    const isWorldRectVisible = (rx: number, ry: number, rw: number, rh: number): boolean =>
      rx + rw >= visMinX && rx <= visMaxX && ry + rh >= visMinY && ry <= visMaxY;
    const isTileInView = (gx: number, gy: number): boolean => {
      const tx = gx * TILE_SIZE;
      const ty = gy * TILE_SIZE;
      return tx + TILE_SIZE >= visMinX && tx <= visMaxX && ty + TILE_SIZE >= visMinY && ty <= visMaxY;
    };

    // Floor-local entity helpers (single unified arena board).
    const floorTilesFor = (_floorLevel: 0 | 1): TileType[][] => tiles;
    const floorOffsetXFor = (_floorLevel: 0 | 1): number => 0;
    const floorOffsetYFor = (_floorLevel: 0 | 1): number => 0;
    const floorOffsetYAt = (_floorLevel: 0 | 1, _worldX: number, _worldY: number): number => 0;

    const allPlayers = players && players.length > 0 ? players : [player];
    const spectatedPlayer = spectatorTargetId
      ? (allPlayers.find((p) => p.id === spectatorTargetId && !p.isDead) ?? null)
      : null;
    const primaryViewPlayer = spectatedPlayer ?? player;
    const isMultiMode = gameMode === 'ffa' || gameMode === 'teams2v2' || gameMode === 'battleroyale' || gameMode === 'coop' || allPlayers.length > 1;
    const playerFloorLevel = (primaryViewPlayer.floorLevel ?? 0) as 0 | 1;
    const playerFloorOffsetX = floorOffsetXFor(playerFloorLevel);
    const playerFloorOffsetY = playerFloorLevel === 1
      ? floorOffsetYFor(1)
      : -(primaryViewPlayer.accessVisualOffsetPx ?? 0);
    const px = primaryViewPlayer.x + primaryViewPlayer.width / 2 + playerFloorOffsetX;
    const py = primaryViewPlayer.y + primaryViewPlayer.height / 2 + playerFloorOffsetY;
    const petBonuses = getPetEffectiveBonuses(primaryViewPlayer.pet);
    const tempVisorBonus = (primaryViewPlayer.tempBuffs ?? []).some((b) => b.id === 'full_visor' && b.remainingMs > 0) ? 2.6 : 0;
    const basePlayerVis = getPlayerVisionProfile(primaryViewPlayer.visionLevel ?? 0, petBonuses.visionTilesBonus + tempVisorBonus);
    preloadAllTrapSprites();
    const fogEventMult = battleRoyale?.denseFogActive ? 0.62 : 1;
    const localFogTrapMult = (primaryViewPlayer.fogDebuffMs ?? 0) > 0 ? 0.62 : 1;
    const fogMult = Math.min(fogEventMult, localFogTrapMult);
    const solidPropKeys = getSolidPropBlockedKeys(propRuntimeStates);
    const primaryGridX = Math.floor(px / TILE_SIZE);
    const primaryGridY = Math.floor(py / TILE_SIZE);
    const primaryInfectedInVeg = Boolean(
      gameMode === 'infection' &&
        primaryViewPlayer.isInfected &&
        playerFloorLevel === 0 &&
        propRuntimeStates &&
        getStealthVegetationStateAt(propRuntimeStates, primaryGridX, primaryGridY)
    );
    const primaryInfectedVisor = primaryInfectedInVeg
      ? computeInfectedVegForwardVisor({
          originX: px,
          originY: py,
          dir: primaryViewPlayer.dir,
          tiles: floorTilesFor(playerFloorLevel),
          propStates: propRuntimeStates,
          solidPropKeys,
          tileSize: TILE_SIZE,
        })
      : null;
    const primaryVegForwardTiles =
      primaryInfectedVisor?.forwardTiles ?? INFECTION_INFECTED_VEG_FORWARD_TILES;
    const infectionPrimaryRangePx = primaryViewPlayer.isInfected
      ? (primaryInfectedInVeg
          ? primaryVegForwardTiles * 0.78
          : INFECTION_INFECTED_VISION_RANGE_TILES * 0.82) * TILE_SIZE
      : INFECTION_SURVIVOR_VISION_RANGE_TILES * TILE_SIZE * 0.86;
    const infectionPrimarySoftPx = primaryViewPlayer.isInfected
      ? (primaryInfectedInVeg
          ? Math.max(TILE_SIZE * 0.9, primaryVegForwardTiles * TILE_SIZE)
          : INFECTION_INFECTED_VISION_SOFT_PX)
      : INFECTION_SURVIVOR_VISION_SOFT_PX;
    const playerVis = gameMode === 'infection'
      ? {
          ...basePlayerVis,
          rangeTiles: primaryViewPlayer.isInfected
            ? (primaryInfectedInVeg ? primaryVegForwardTiles : INFECTION_INFECTED_VISION_RANGE_TILES)
            : INFECTION_SURVIVOR_VISION_RANGE_TILES,
          rangePx: infectionPrimaryRangePx,
          softCircleRadiusPx: infectionPrimarySoftPx,
          halfAngleDeg: primaryInfectedInVeg ? Math.round((INFECTION_INFECTED_FORWARD_HALF_ANGLE_RAD * 180) / Math.PI) : 180,
          halfAngleRad: primaryInfectedInVeg ? INFECTION_INFECTED_FORWARD_HALF_ANGLE_RAD : Math.PI,
        }
      : {
          ...basePlayerVis,
          rangePx: Math.max(TILE_SIZE * 2.5, basePlayerVis.rangePx * fogMult),
          softCircleRadiusPx: Math.max(TILE_SIZE * 2.3, basePlayerVis.softCircleRadiusPx * fogMult),
        };

    // Smoothly interpolate visor radius during live play (snap on menu/transition so entry frames match exact mode radius)
    if (!isPlayingVision) {
      this.smoothedVisorRadius = playerVis.softCircleRadiusPx;
    } else {
      const visorLerp = 1 - Math.exp(-8 * Math.min(0.05, Math.max(0.001, dtSec)));
      this.smoothedVisorRadius += (playerVis.softCircleRadiusPx - this.smoothedVisorRadius) * visorLerp;
    }

    const observers: VisionObserver[] = [];
    const stealthObservers: StealthObserverPoint[] = [];
    for (const p of allPlayers) {
      if (p.isDead && !p.isDowned) continue;
      const isSameBoard = (p.floorLevel ?? 0) === playerFloorLevel;
      const isPrimary = p === primaryViewPlayer || p.id === primaryViewPlayer.id;
      const sharesVision =
        isSameBoard &&
        (isPrimary || (gameMode !== 'infection' && shouldShareVisionWith(gameMode, primaryViewPlayer, p)));
      if (!sharesVision) continue;

      const ogx = Math.floor((p.x + p.width * 0.5) / TILE_SIZE);
      const ogy = Math.floor((p.y + p.height * 0.5) / TILE_SIZE);
      const obsInVeg = Boolean(
        (p.floorLevel ?? 0) === 0 &&
          propRuntimeStates &&
          getStealthVegetationStateAt(propRuntimeStates, ogx, ogy)
      );
      const pInfVegCone = Boolean(gameMode === 'infection' && p.isInfected && obsInVeg);
      const obsX = p.x + p.width / 2 + floorOffsetXFor((p.floorLevel ?? 0) as 0 | 1);
      const obsY = p.y + p.height / 2 + (
        (p.floorLevel ?? 0) === 1 ? floorOffsetYFor(1) : -(p.accessVisualOffsetPx ?? 0)
      );
      const obsVisor = pInfVegCone
        ? computeInfectedVegForwardVisor({
            originX: obsX,
            originY: obsY,
            dir: p.dir,
            tiles: floorTilesFor((p.floorLevel ?? 0) as 0 | 1),
            propStates: propRuntimeStates,
            solidPropKeys,
            tileSize: TILE_SIZE,
          })
        : null;
      const obsVegForwardTiles = obsVisor?.forwardTiles ?? INFECTION_INFECTED_VEG_FORWARD_TILES;

      const pPet = getPetEffectiveBonuses(p.pet);
      const pBuffBonus = (p.tempBuffs ?? []).some((b) => b.id === 'full_visor' && b.remainingMs > 0) ? 2.6 : 0;
      const pVisRaw = getPlayerVisionProfile(p.visionLevel ?? 0, pPet.visionTilesBonus + pBuffBonus);
      const pVis = gameMode === 'infection'
        ? {
            ...pVisRaw,
            rangePx: p.isInfected
              ? (pInfVegCone
                  ? obsVegForwardTiles * 0.78
                  : INFECTION_INFECTED_VISION_RANGE_TILES * 0.82) * TILE_SIZE
              : INFECTION_SURVIVOR_VISION_RANGE_TILES * TILE_SIZE * 0.86,
            softCircleRadiusPx: p.isInfected
              ? (pInfVegCone
                  ? Math.max(TILE_SIZE * 0.9, obsVegForwardTiles * TILE_SIZE)
                  : INFECTION_INFECTED_VISION_SOFT_PX)
              : INFECTION_SURVIVOR_VISION_SOFT_PX,
          }
        : battleRoyale?.denseFogActive
          ? {
              ...pVisRaw,
              rangePx: Math.max(TILE_SIZE * 2.8, pVisRaw.rangePx * fogMult),
              softCircleRadiusPx: Math.max(TILE_SIZE * 2.6, pVisRaw.softCircleRadiusPx * fogMult),
            }
          : pVisRaw;
      const softR = isPrimary ? this.smoothedVisorRadius : pVis.softCircleRadiusPx;
      const obsForwardBox = obsVisor?.box ?? null;
      observers.push({
        x: obsX,
        y: obsY,
        fullRadiusPx: pVis.rangePx,
        fadeRadiusPx: strictFog
          ? (gameMode === 'infection' ? (pInfVegCone ? softR + 4 : softR + 10) : (pInfVegCone ? softR + 6 : softR + 12))
          : (pInfVegCone ? softR + 6 : softR + 72),
        ...(obsForwardBox
          ? {
              rectBox: {
                x: obsForwardBox.x,
                y: obsForwardBox.y,
                width: obsForwardBox.width,
                height: obsForwardBox.height,
                featherPx: 6,
                occludeWalls: true,
                solidPropKeys,
              },
            }
          : {}),
      });

      if (obsInVeg) {
        stealthObservers.push({ x: obsX, y: obsY });
      }
    }
    if (observers.length === 0) {
      const fallbackForwardBox = primaryInfectedVisor?.box ?? null;
      observers.push({
        x: px,
        y: py,
        fullRadiusPx: playerVis.rangePx,
        fadeRadiusPx:
          gameMode === 'infection'
            ? (primaryInfectedInVeg ? this.smoothedVisorRadius + 4 : this.smoothedVisorRadius + 10)
            : (primaryInfectedInVeg ? this.smoothedVisorRadius + 6 : this.smoothedVisorRadius + 72),
        ...(fallbackForwardBox
          ? {
              rectBox: {
                x: fallbackForwardBox.x,
                y: fallbackForwardBox.y,
                width: fallbackForwardBox.width,
                height: fallbackForwardBox.height,
                featherPx: 6,
                occludeWalls: true,
                solidPropKeys,
              },
            }
          : {}),
      });
    }
    const observerInStealth = stealthObservers.length > 0;
    const stealthOverlayDraws: Array<() => void> = [];
    const stealthBeastPeeks: Array<() => void> = [];
    const getNearestStealthObsDistTiles = (wx: number, wy: number): number =>
      getNearestStealthObserverDistanceTiles(wx, wy, stealthObservers, TILE_SIZE);

    const accessInfo = isPlayingVision
      ? this.resolveAccessibleMask(
          tiles,
          observers,
          gridRevision,
          gridW,
          gridH,
          voidMask,
          floorSprites,
          platformOverlays
        )
      : null;
    const accessMask = accessInfo ? accessInfo.mask : null;

    this.lastListenerX = px;
    this.lastListenerY = py;
    this.lastListenerFloor = playerFloorLevel;
    this.lastViewPlayerId = primaryViewPlayer.id ?? '';
    this.lastRenderStrictFog = gameMode === 'infection';
    this.lastRenderIsPlayingVision = isPlayingVision;
    this.lastRenderAccessMask = accessMask;
    this.lastRenderGridW = gridW;
    this.lastRenderGridH = gridH;
    this.lastRenderTiles = tiles;
    this.lastRenderObservers = observers;

    if (!isPlayingVision) {
      // Soft arena shadow sits below the terrain, so it cannot cover gameplay tiles.
      ctx.fillStyle = 'rgba(0, 0, 0, 0.24)';
      drawRoundedRect(ctx, -6, -6, worldW + 12, worldH + 14, 10);
      ctx.fill();
    }

    // 3. Cached static tiles plus the surrounding architectural void apron (viewport-sliced blit).
    {
      const tcW = this.terrainCanvas.width;
      const tcH = this.terrainCanvas.height;
      const sx0 = Math.max(0, Math.floor(visMinX + TERRAIN_PADDING_PX));
      const sy0 = Math.max(0, Math.floor(visMinY + TERRAIN_PADDING_PX));
      const sx1 = Math.min(tcW, Math.ceil(visMaxX + TERRAIN_PADDING_PX));
      const sy1 = Math.min(tcH, Math.ceil(visMaxY + TERRAIN_PADDING_PX));
      if (sx1 > sx0 && sy1 > sy0) {
        ctx.drawImage(
          this.terrainCanvas,
          sx0,
          sy0,
          sx1 - sx0,
          sy1 - sy0,
          sx0 - TERRAIN_PADDING_PX,
          sy0 - TERRAIN_PADDING_PX,
          sx1 - sx0,
          sy1 - sy0
        );
      }
    }

    // 3.05 Animated water ripples, shoreline foam, caustics & bubbling lava crusts (viewport + access culled)
    if (floorSprites && floorSprites.length > 0) {
      if (
        this.cachedLiquidFloorRef !== floorSprites ||
        this.cachedLiquidOverlayRef !== platformOverlays
      ) {
        this.rebuildLiquidCellsCache(gridW, gridH, voidMask, floorSprites, platformOverlays);
      }
      if (this.cachedLiquidCells.length > 0) {
        const rippleFrames = getWaterRippleFrames();
        const lavaFrames = getLavaBubbleFrames();
        ctx.save();
        ctx.imageSmoothingEnabled = false;
        for (let i = 0; i < this.cachedLiquidCells.length; i++) {
          const cell = this.cachedLiquidCells[i];
          const { gx, gy, px, py, isWater, cellHashVal } = cell;
          if (px + TILE_SIZE < visMinX || px > visMaxX || py + TILE_SIZE < visMinY || py > visMaxY) {
            continue;
          }
          if (accessMask && accessMask[gy * gridW + gx] === 0) continue;

          if (isWater) {
            // Animated pixel-art ripple ring sprite popping periodically on water cells
            if (rippleFrames.length > 0 && cellHashVal < 0.38) {
              const phase = (animTimeMs * 0.0022 + gx * 0.37 + gy * 0.61) % 3.2;
              if (phase < 1.2) {
                const fIdx = Math.min(rippleFrames.length - 1, Math.floor((phase / 1.2) * rippleFrames.length));
                ctx.globalAlpha = 0.58 * (1 - phase / 1.25);
                ctx.drawImage(rippleFrames[fIdx], px + 10, py + 10, 28, 28);
                ctx.globalAlpha = 1;
              }
            }
          } else {
            // Animated pixel-art lava bubble sprite popping periodically on magma cells
            if (lavaFrames.length > 0 && cellHashVal < 0.44) {
              const phase = (animTimeMs * 0.0019 + gx * 0.53 + gy * 0.29) % 2.8;
              if (phase < 1.35) {
                const fIdx = Math.min(lavaFrames.length - 1, Math.floor((phase / 1.35) * lavaFrames.length));
                ctx.globalAlpha = 0.85;
                ctx.drawImage(lavaFrames[fIdx], px + 12, py + 12, 24, 24);
                ctx.globalAlpha = 1;
              }
            }
          }
        }
        ctx.restore();
      }
    }

    // 3a. The authored courtyard's cliffs, staircases, ladders, bridges, tunnel portal, and flickering torches.
    if (castleLayout) {
      drawCastleCourtyardDetails2D(ctx, castleLayout, animTimeMs);
    }

    // 3a.15 Persistent combat decals (scorch marks, ash, wood splinters, frost puddles, slag cracks, splashes)
    if (combatDecals.length > 0) {
      drawCombatDecals2D(ctx, combatDecals, accessMask, gridW);
    }

    // 3a.2 Derived contextual wall-face, corner & shoreline attachments (zero storage cost)
    if (contextualDecorations.length > 0) {
      drawContextualWallDecorations2D(
        ctx,
        contextualDecorations,
        animTimeMs,
        accessMask,
        gridW,
        wallTheme,
        floorTheme,
        floorThemes,
        wallThemes,
        visBounds
      );
    }

    // 3a.24 Stable ground straw bedding & biome-coherent abandoned flora
    const stables = input.stables;
    const stablePropStates = input.stablePropStates;
    const stableMounts = input.stableMounts;
    if (stables && stables.length > 0) {
      drawStablesLayer2D(ctx, stables, 'ground', {
        runtimeStates: stablePropStates,
        animTimeMs,
        wallTheme,
        wallThemes,
        floorTheme,
        floorThemes,
        accessMask,
        gridW,
        visBounds,
      });
    }

    const propOpts =
      mapProps.length > 0
        ? {
            runtimeStates: propRuntimeStates,
            forceBlastPreview,
            wallTheme,
            wallThemes,
            floorTheme,
            floorThemes,
            visBounds,
          }
        : null;

    // 3a.25 Ground-level & wall-mounted biome props (under rails & standing objects)
    if (propOpts) {
      drawMapProps2D(ctx, mapProps, 'ground', animTimeMs, accessMask, gridW, propOpts);
      drawMapProps2D(ctx, mapProps, 'wall', animTimeMs, accessMask, gridW, propOpts);
    }

    // 3a.3 Ground rails & pass-under lanes sit flush on the floor, beneath destructible blocks & standing props
    if (rails.length > 0) {
      drawGroundRailPass2D(ctx, rails, animTimeMs, Boolean(castleLayout), accessMask, gridW, visBounds);
      const redrawnRailBlocks = new Set<string>();
      for (const rail of rails) {
        if (!isTileInView(rail.gx, rail.gy) && !isTileInView(rail.gx, rail.gy + 1)) continue;
        for (const by of [rail.gy, rail.gy + 1]) {
          const bx = rail.gx;
          if (by < 0 || by >= gridH) continue;
          const bKey = `${bx},${by}`;
          if (redrawnRailBlocks.has(bKey)) continue;
          if (accessMask && !isTileMaskAccessible(accessMask, gridW, gridH, bx, by)) continue;
          if (tiles[by]?.[bx] === TileType.BLOCK && !roomDoors?.has(bKey)) {
            redrawnRailBlocks.add(bKey);
            const cellTheme = wallThemes?.[by]?.[bx] ?? wallTheme;
            drawAtTileRotation2D(ctx, bx * TILE_SIZE, by * TILE_SIZE, tileRotations?.[by]?.[bx] ?? 0, (px, py) => {
              if (castleLayout) drawCastleBlockTile2D(ctx, px, py, bx, by, mapSalt);
              else drawBlockTile2D(ctx, px, py, CLASSIC_ARENA_PALETTE, bx, by, mapSalt, cellTheme);
            });
          }
        }
      }
    }

    // 3a.35 Standing low biome props & stable props render above ground rails
    if (propOpts) {
      drawMapProps2D(ctx, mapProps, 'low', animTimeMs, accessMask, gridW, propOpts);
    }
    if (stables && stables.length > 0) {
      drawStablesLayer2D(ctx, stables, 'low', {
        runtimeStates: stablePropStates,
        animTimeMs,
        wallTheme,
        wallThemes,
        floorTheme,
        floorThemes,
        accessMask,
        gridW,
        tiles: input.tiles,
        visBounds,
      });
    }

    // 3a.4 CTF 4v4 Team Base Pedestals & Zones
    if (ctf && phase !== 'title') {
      const drawBasePad = (gx: number, gy: number, team: 'alpha' | 'beta') => {
        const cx = (gx + 0.5) * TILE_SIZE;
        const cy = (gy + 0.5) * TILE_SIZE;
        const pulse = 0.72 + 0.28 * Math.sin(animTimeMs * 0.005 + (team === 'alpha' ? 0 : Math.PI));
        const color = team === 'alpha' ? '#38bdf8' : '#fb7185';
        const fill = team === 'alpha' ? 'rgba(56, 189, 248, 0.16)' : 'rgba(251, 113, 133, 0.16)';
        ctx.save();
        ctx.fillStyle = fill;
        ctx.beginPath();
        ctx.arc(cx, cy + 2, TILE_SIZE * 0.44, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = color;
        ctx.lineWidth = 2.2;
        ctx.globalAlpha = 0.75 * pulse;
        ctx.beginPath();
        ctx.arc(cx, cy + 2, TILE_SIZE * 0.42, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([4, 4]);
        ctx.lineWidth = 1.4;
        ctx.globalAlpha = 0.55;
        ctx.beginPath();
        ctx.arc(cx, cy + 2, TILE_SIZE * 0.62, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      };
      drawBasePad(ctf.bases.alpha.x, ctf.bases.alpha.y, 'alpha');
      drawBasePad(ctf.bases.beta.x, ctf.bases.beta.y, 'beta');
    }

    // 3a.5 Escolta 4v4 ground objectives (Act II switch pad, Act III haystacks ground/ash, caravan aura)
    if (escort && phase !== 'title') {
      if (escort.checkpointSwitch) {
        drawEscortSwitchPad2D(ctx, escort.checkpointSwitch, escort.route, animTimeMs);
      }
      if (escort.haystacks && escort.haystacks.length > 0) {
        for (const hs of escort.haystacks) {
          drawEscortHaystackSectorAura2D(ctx, hs, animTimeMs);
        }
        for (const hs of escort.haystacks) {
          drawEscortHaystack2D(ctx, hs, animTimeMs, 'ground_ash');
        }
      }
      if (escort.caravan) {
        drawEscortCaravanAura2D(ctx, escort.caravan, animTimeMs);
      }
    }

    // 3b. Conveyor belts, room doors, pressure traps, and Trampolines (culled by viewport & standby zones)
    for (const belt of conveyors) {
      if (!isTileInView(belt.gx, belt.gy)) continue;
      if (accessMask && !isTileMaskAccessible(accessMask, gridW, gridH, belt.gx, belt.gy)) continue;
      drawConveyorBelt2D(ctx, belt, animTimeMs, Boolean(castleLayout));
    }
    if (roomDoors && roomDoors.size > 0) {
      roomDoors.forEach((key) => {
        const comma = key.indexOf(',');
        if (comma < 0) return;
        const dx = Number(key.slice(0, comma));
        const dy = Number(key.slice(comma + 1));
        if (!Number.isInteger(dx) || !Number.isInteger(dy)) return;
        if (!isTileInView(dx, dy)) return;
        if (tiles[dy]?.[dx] === TileType.WALL) return;
        if (accessMask && !isTileMaskAccessible(accessMask, gridW, gridH, dx, dy)) return;
        const isOpen = tiles[dy]?.[dx] !== TileType.BLOCK;
        const orientation = resolveRoomDoorOrientation(tiles, dx, dy);
        const doorTheme = castleLayout ? 'castle' : (wallThemes?.[dy]?.[dx] ?? wallTheme);
        drawRoomDoorSprite2D(ctx, dx * TILE_SIZE, dy * TILE_SIZE, TILE_SIZE, {
          orientation,
          isOpen,
          wallTheme: doorTheme,
          pass: 'base',
        });
      });
    }
    for (const trap of traps) {
      if (trap.destroyed && trap.kind === 'decoy_clone') continue;
      if (trap.kind === 'decoy_clone' && trap.decoyCharacterId) continue;
      const trapFloor = (trap.floorLevel ?? 0) as 0 | 1;
      if (trapFloor !== playerFloorLevel) continue;
      if (!isTileInView(trap.gx, trap.gy)) continue;
      if (trapFloor === 0 && accessMask && !isTileMaskAccessible(accessMask, gridW, gridH, trap.gx, trap.gy)) continue;
      const trapTerrainContext =
        trapFloor === 0
          ? {
              surfaceClass: classifyFloorSurface(
                floorSprites?.[trap.gy]?.[trap.gx],
                platformOverlays?.[trap.gy]?.[trap.gx]
              ),
              floorTheme: floorThemes?.[trap.gy]?.[trap.gx] ?? floorTheme ?? wallTheme,
            }
          : { floorTheme: wallTheme };
      const trapStealthCover =
        !forceBlastPreview && trapFloor === 0 && propRuntimeStates
          ? getStealthVegetationStateAt(propRuntimeStates, trap.gx, trap.gy)
          : null;
      const trapOx = floorOffsetXFor(trapFloor);
      const trapOy = floorOffsetYFor(trapFloor);
      if (trapStealthCover) {
        const trapVis = resolveStealthVisibility({
          subject: 'hazard',
          observerInStealth,
          nearestStealthObserverDistTiles: getNearestStealthObsDistTiles(
            (trap.gx + 0.5) * TILE_SIZE + trapOx,
            (trap.gy + 0.5) * TILE_SIZE + trapOy
          ),
        });
        const drawTrap = trap;
        const trapAlpha = trapVis.mode === 'clear' ? 1 : trapVis.silhouetteAlpha;
        const tCtx = trapTerrainContext;
        stealthOverlayDraws.push(() => {
          ctx.save();
          ctx.translate(trapOx, trapOy);
          ctx.globalAlpha = trapAlpha;
          drawPressureTrap2D(ctx, drawTrap, animTimeMs, tCtx);
          ctx.restore();
        });
      } else {
        ctx.save();
        ctx.translate(trapOx, trapOy);
        drawPressureTrap2D(ctx, trap, animTimeMs, trapTerrainContext);
        ctx.restore();
      }
    }
    if (trapProjectiles.length > 0) {
      for (const proj of trapProjectiles) {
        const projFloor = (proj.floorLevel ?? 0) as 0 | 1;
        if (projFloor !== playerFloorLevel) continue;
        if (!isWorldRectVisible(proj.x - 16, proj.y - 16, 32, 32)) continue;
        const pgx = Math.floor(proj.x / TILE_SIZE);
        const pgy = Math.floor(proj.y / TILE_SIZE);
        if (projFloor === 0 && accessMask && !isTileMaskAccessible(accessMask, gridW, gridH, pgx, pgy)) continue;
        ctx.save();
        ctx.translate(floorOffsetXFor(projFloor), floorOffsetYFor(projFloor));
        drawTrapProjectileSprite2D(ctx, proj.x, proj.y, proj.vx, proj.vy, 24);
        ctx.restore();
      }
    }
    for (const t of trampolines) {
      if (!isTileInView(t.gx, t.gy)) continue;
      if (accessMask && !isTileMaskAccessible(accessMask, gridW, gridH, t.gx, t.gy)) continue;
      drawTrampoline2D(ctx, t.gx * TILE_SIZE, t.gy * TILE_SIZE, t.phase, animTimeMs);
    }
    if (bossTelegraphs.length > 0) {
      for (const zone of bossTelegraphs) {
        drawBossTelegraphZone2D(ctx, zone, animTimeMs);
      }
    }

    const lightBombs =
      isPlayingVision && gameMode === 'battleroyale'
        ? bombs.filter((b) => isBombTelegraphVisibleTo(gameMode, primaryViewPlayer, b))
        : bombs;
    const rawDynamicLights = isPlayingVision
      ? collectPrioritizedDynamicLights(lightBombs, explosions, afterglows, animTimeMs, quality).map((light) => ({
          ...light,
          x: light.x + floorOffsetXFor((light.floorLevel ?? 0) as 0 | 1),
          y: light.y + floorOffsetYAt((light.floorLevel ?? 0) as 0 | 1, light.x, light.y),
        }))
      : [];
    const dynamicLights = rawDynamicLights.filter((light) => {
      if (!isWorldRectVisible(light.x - light.radiusPx, light.y - light.radiusPx, light.radiusPx * 2, light.radiusPx * 2)) {
        return false;
      }
      if (
        accessMask &&
        !isTileMaskAccessible(
          accessMask,
          gridW,
          gridH,
          Math.floor(light.x / TILE_SIZE),
          Math.floor(light.y / TILE_SIZE)
        )
      ) {
        return false;
      }
      return true;
    });
    const lightBudget = QUALITY_LIGHT_BUDGET[quality] ?? QUALITY_LIGHT_BUDGET.medium;
    const seenVisKeys = new Set<string>();

    if (!isPlayingVision && this.entityVisibilityAlpha.size > 0) {
      this.entityVisibilityAlpha.clear();
    }

    let visiblePickupCount = 0;
    let visibleBombCount = 0;
    let culledEntitiesCount = 0;

    // 4. Revealed Powerups & Spotted Beast Eggs (culled by viewport & sealed pitch-black zones)
    for (const item of items) {
      const itemFloor = (item.floorLevel ?? 0) as 0 | 1;
      const itemTiles = floorTilesFor(itemFloor);
      if (itemTiles[item.gy]?.[item.gx] === TileType.BLOCK) continue;
      if (!isTileInView(item.gx, item.gy)) {
        culledEntitiesCount += 1;
        continue;
      }
      if (accessMask && !isTileMaskAccessible(accessMask, gridW, gridH, item.gx, item.gy)) {
        culledEntitiesCount += 1;
        continue;
      }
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
      if (item.isCure) {
        drawCurePickup2D(ctx, item, animTimeMs);
      } else if (item.isSkull) {
        drawSkullPickup2D(ctx, item, animTimeMs);
      } else {
        drawPickup2D(ctx, item, animTimeMs);
      }
      ctx.restore();
    }

    // 4b. CTF 4v4 Ground Flags (at base or dropped on field, rendered using existing flag_blue / flag_red sprites)
    if (ctf && phase !== 'title') {
      for (const team of ['alpha', 'beta'] as const) {
        const flag = ctf.flags[team];
        if (flag.status === 'carried') continue;
        const fx = (flag.gx + 0.5) * TILE_SIZE;
        const fy = (flag.gy + 0.5) * TILE_SIZE;
        const isAlpha = team === 'alpha';
        const ringColor = isAlpha ? '#38bdf8' : '#fb7185';
        const bob = flag.status === 'dropped' ? Math.sin(animTimeMs * 0.008) * 3 : 0;
        const inVisor = !isPlayingVision
          ? true
          : computePlayerVisibilityAlpha({
              tiles: floorTilesFor(0),
              observers,
              rx: flag.gx * TILE_SIZE + 8,
              ry: flag.gy * TILE_SIZE + 8,
              rw: TILE_SIZE - 16,
              rh: TILE_SIZE - 16,
            }) > 0.15;

        ctx.save();
        ctx.globalAlpha = inVisor ? 1 : 0.45;
        if (flag.status === 'dropped') {
          const pct = Math.max(0, Math.min(1, flag.droppedTimerMs / 15000));
          ctx.strokeStyle = ringColor;
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.arc(fx, fy + 8, 17, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * pct);
          ctx.stroke();
        }
        drawAnimatedPropSprite2D(
          ctx,
          isAlpha ? 'flag_blue' : 'flag_red',
          fx,
          fy - 2 + bob,
          42,
          animTimeMs,
          isAlpha ? 0 : 1.5
        );
        ctx.restore();
      }
    }

    // 5. Grounded & sliding bombs + pre-detonation danger floor telegraphs (culled by viewport & sealed zones)
    const visibleBombsForDraw: Array<{ bomb: BombEntity; alpha: number; floorLevel: 0 | 1 }> = [];
    for (const bomb of bombs) {
      const bombFloor = (bomb.floorLevel ?? 0) as 0 | 1;
      if (bomb.state !== 'CARRIED' && bomb.state !== 'THROWN') {
        const bombOffsetX = floorOffsetXFor(bombFloor);
        const bombOffsetY = floorOffsetYAt(bombFloor, bomb.px, bomb.py);
        if (
          !isWorldRectVisible(
            bomb.px - 48 + bombOffsetX,
            bomb.py - 48 + bombOffsetY,
            96,
            96
          ) ||
          (accessMask &&
            !isRectMaskAccessible(
              accessMask,
              gridW,
              gridH,
              bomb.px - 14 + bombOffsetX,
              bomb.py - 14 + bombOffsetY,
              28,
              28
            ))
        ) {
          culledEntitiesCount += 1;
          continue;
        }
        const isOwnOrAllyBomb = isBombTelegraphVisibleTo(gameMode, primaryViewPlayer, bomb);
        const hideOutsideVisor = isPlayingVision && gameMode === 'battleroyale' && !isOwnOrAllyBomb;
        const targetAlpha = !isPlayingVision
          ? 1
          : hideOutsideVisor
            ? computePlayerVisibilityAlpha({
                tiles: floorTilesFor(bombFloor),
                observers,
                rx: bomb.px - 14 + bombOffsetX,
                ry: bomb.py - 14 + bombOffsetY,
                rw: 28,
                rh: 28,
              })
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
          : hideOutsideVisor
            ? targetAlpha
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

      const telegraphSolidProps = entry.floorLevel === 0 ? solidPropKeys : undefined;
      const bgx = Math.floor(entry.bomb.px / TILE_SIZE);
      const bgy = Math.floor(entry.bomb.py / TILE_SIZE);
      const bombStealthCover =
        !forceBlastPreview && entry.floorLevel === 0 && propRuntimeStates
          ? getStealthVegetationStateAt(propRuntimeStates, bgx, bgy)
          : null;
      const bOx = floorOffsetXFor(entry.floorLevel);
      const bOy = floorOffsetYFor(entry.floorLevel);

      if (bombStealthCover) {
        const bVis = resolveStealthVisibility({
          subject: 'hazard',
          observerInStealth,
          nearestStealthObserverDistTiles: getNearestStealthObsDistTiles(
            entry.bomb.px + bOx,
            entry.bomb.py + bOy
          ),
        });
        const tAlpha = entry.alpha * (bVis.mode === 'clear' ? 1 : bVis.silhouetteAlpha);
        const tBomb = entry.bomb;
        const tTiles = floorTilesFor(entry.floorLevel);
        stealthOverlayDraws.push(() => {
          ctx.save();
          ctx.globalAlpha = tAlpha;
          ctx.translate(bOx, bOy);
          drawBombTelegraph2D(ctx, tBomb, tTiles, animTimeMs, telegraphSolidProps);
          ctx.restore();
        });
      } else {
        ctx.save();
        if (entry.alpha < 0.995) ctx.globalAlpha = entry.alpha;
        ctx.translate(bOx, bOy);
        drawBombTelegraph2D(ctx, entry.bomb, floorTilesFor(entry.floorLevel), animTimeMs, telegraphSolidProps);
        ctx.restore();
      }
    }

    // 5b. Bomb sprites
    for (const entry of visibleBombsForDraw) {
      const bgx = Math.floor(entry.bomb.px / TILE_SIZE);
      const bgy = Math.floor(entry.bomb.py / TILE_SIZE);
      const bombStealthCover =
        !forceBlastPreview && entry.floorLevel === 0 && propRuntimeStates
          ? getStealthVegetationStateAt(propRuntimeStates, bgx, bgy)
          : null;
      const bOx = floorOffsetXFor(entry.floorLevel);
      const bOy = floorOffsetYFor(entry.floorLevel);

      if (bombStealthCover) {
        const bVis = resolveStealthVisibility({
          subject: 'hazard',
          observerInStealth,
          nearestStealthObserverDistTiles: getNearestStealthObsDistTiles(
            entry.bomb.px + bOx,
            entry.bomb.py + bOy
          ),
        });
        const drawAlpha = entry.alpha * (bVis.mode === 'clear' ? 1 : bVis.silhouetteAlpha);
        const sBomb = entry.bomb;
        stealthOverlayDraws.push(() => {
          ctx.save();
          ctx.globalAlpha = drawAlpha;
          ctx.translate(bOx, bOy);
          drawBomb2D(ctx, sBomb, player, animTimeMs);
          ctx.restore();
        });
      } else {
        ctx.save();
        if (entry.alpha < 0.995) ctx.globalAlpha = entry.alpha;
        ctx.translate(bOx, bOy);
        drawBomb2D(ctx, entry.bomb, player, animTimeMs);
        ctx.restore();
      }
    }

    // 6. Explosions stay on the floor where their bomb detonated (culled by viewport & sealed black zones).
    for (const exp of explosions) {
      const expFloor = (exp.floorLevel ?? 0) as 0 | 1;
      let anyCellVisible = false;
      for (let ci = 0; ci < exp.cells.length; ci++) {
        const c = exp.cells[ci];
        if (!isTileInView(c.gx, c.gy)) continue;
        if (!accessMask || isTileMaskAccessible(accessMask, gridW, gridH, c.gx, c.gy)) {
          anyCellVisible = true;
          break;
        }
      }
      if (!anyCellVisible) {
        culledEntitiesCount += 1;
        continue;
      }
      const expOriginX = exp.originPx ?? ((exp.cells[0]?.gx ?? 0) + 0.5) * TILE_SIZE;
      const expOriginY = exp.originPy ?? ((exp.cells[0]?.gy ?? 0) + 0.5) * TILE_SIZE;
      const expOx = floorOffsetXFor(expFloor);
      const expOy = floorOffsetYAt(expFloor, expOriginX, expOriginY);

      if (!forceBlastPreview && expFloor === 0 && propRuntimeStates) {
        const normalCells: typeof exp.cells = [];
        const stealthClearCells: typeof exp.cells = [];
        const stealthDimCells: typeof exp.cells = [];
        let dimAlpha = 0.22;

        for (let ci = 0; ci < exp.cells.length; ci++) {
          const cell = exp.cells[ci];
          const cov = getStealthVegetationStateAt(propRuntimeStates, cell.gx, cell.gy);
          if (!cov) {
            normalCells.push(cell);
          } else {
            const cVis = resolveStealthVisibility({
              subject: 'hazard',
              observerInStealth,
              nearestStealthObserverDistTiles: getNearestStealthObsDistTiles(
                (cell.gx + 0.5) * TILE_SIZE + expOx,
                (cell.gy + 0.5) * TILE_SIZE + expOy
              ),
            });
            if (cVis.mode === 'clear') {
              stealthClearCells.push(cell);
            } else {
              dimAlpha = cVis.silhouetteAlpha;
              stealthDimCells.push(cell);
            }
          }
        }

        const originGx = Math.floor(expOriginX / TILE_SIZE);
        const originGy = Math.floor(expOriginY / TILE_SIZE);
        const originInStealth = Boolean(getStealthVegetationStateAt(propRuntimeStates, originGx, originGy));

        if (normalCells.length > 0) {
          ctx.save();
          ctx.translate(expOx, expOy);
          drawExplosion2D(ctx, originInStealth ? { ...exp, cells: normalCells, originPx: undefined, originPy: undefined } : { ...exp, cells: normalCells });
          ctx.restore();
        }
        if (stealthDimCells.length > 0) {
          const dimExp = {
            ...exp,
            cells: stealthDimCells,
            originPx: originInStealth ? exp.originPx : undefined,
            originPy: originInStealth ? exp.originPy : undefined,
          };
          const a = dimAlpha;
          stealthOverlayDraws.push(() => {
            ctx.save();
            ctx.translate(expOx, expOy);
            ctx.globalAlpha = a;
            drawExplosion2D(ctx, dimExp);
            ctx.restore();
          });
        }
        if (stealthClearCells.length > 0) {
          const clearExp = {
            ...exp,
            cells: stealthClearCells,
            originPx: originInStealth ? exp.originPx : undefined,
            originPy: originInStealth ? exp.originPy : undefined,
          };
          stealthOverlayDraws.push(() => {
            ctx.save();
            ctx.translate(expOx, expOy);
            drawExplosion2D(ctx, clearExp);
            ctx.restore();
          });
        }
      } else {
        ctx.save();
        ctx.translate(expOx, expOy);
        drawExplosion2D(ctx, exp);
        ctx.restore();
      }
    }

    let visibleEnemyCount = 0;

    // 7. Enemies & Boss (culled completely outside viewport or inside inaccessible sealed corridors)
    for (const enemy of enemies) {
      const enemyFloor = (enemy.floorLevel ?? 0) as 0 | 1;
      const enemyOffsetX = floorOffsetXFor(enemyFloor);
      const enemyOffsetY = floorOffsetYAt(enemyFloor, enemy.x + enemy.width / 2, enemy.y + enemy.height / 2);
      if (
        !isWorldRectVisible(
          enemy.x + enemyOffsetX,
          enemy.y + enemyOffsetY,
          enemy.width,
          enemy.height
        ) ||
        (accessMask &&
          !isRectMaskAccessible(
            accessMask,
            gridW,
            gridH,
            enemy.x + enemyOffsetX,
            enemy.y + enemyOffsetY,
            enemy.width,
            enemy.height
          ))
      ) {
        culledEntitiesCount += 1;
        continue;
      }
      const enemyGx = Math.floor((enemy.x + enemy.width * 0.5) / TILE_SIZE);
      const enemyGy = Math.floor((enemy.y + enemy.height * 0.5) / TILE_SIZE);
      const enemyStealthCover =
        !forceBlastPreview && enemyFloor === 0 && propRuntimeStates
          ? getStealthVegetationStateAt(propRuntimeStates, enemyGx, enemyGy)
          : null;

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

      if (enemyStealthCover) {
        const eVis = resolveStealthVisibility({
          subject: enemy.isMiniBoss ? 'boss_or_miniboss' : 'monster',
          observerInStealth,
          nearestStealthObserverDistTiles: getNearestStealthObsDistTiles(
            enemy.x + enemy.width * 0.5 + enemyOffsetX,
            enemy.y + enemy.height * 0.5 + enemyOffsetY
          ),
          targetRustling: enemyStealthCover.rustleTimerMs > 0,
        });

        if (eVis.mode === 'hidden' && !eVis.showBeastCrest) continue;
        visibleEnemyCount += 1;

        const drawEnemyRef = enemy;
        const pOx = enemyOffsetX;
        const pOy = enemyOffsetY;
        if (eVis.mode === 'silhouette' && alpha * eVis.silhouetteAlpha > 0.02) {
          const silAlpha = alpha * eVis.silhouetteAlpha;
          stealthOverlayDraws.push(() => {
            ctx.save();
            ctx.translate(pOx, pOy);
            ctx.globalAlpha = silAlpha;
            drawEnemy2D(ctx, drawEnemyRef, animTimeMs);
            ctx.restore();
          });
        }
        if (eVis.showBeastCrest) {
          const crestAlpha = alpha * eVis.crestAlpha;
          stealthBeastPeeks.push(() => {
            ctx.save();
            ctx.translate(pOx, pOy);
            ctx.beginPath();
            ctx.rect(drawEnemyRef.x - 16, drawEnemyRef.y - 26, drawEnemyRef.width + 32, drawEnemyRef.height * 0.48 + 20);
            ctx.clip();
            ctx.globalAlpha = crestAlpha;
            drawEnemy2D(ctx, drawEnemyRef, animTimeMs);
            ctx.restore();
          });
        }
        continue;
      }

      visibleEnemyCount += 1;

      ctx.save();
      ctx.translate(enemyOffsetX, enemyOffsetY);
      ctx.globalAlpha = alpha;
      drawEnemy2D(ctx, enemy, animTimeMs);
      ctx.restore();

      if (lightBudget.enableRimTint && dynamicLights.length > 0 && !enemyStealthCover) {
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
      const bossAccessible =
        isWorldRectVisible(boss.x - 14, boss.y - 14, boss.width + 28, boss.height + 28) &&
        (!accessMask ||
          isRectMaskAccessible(accessMask, gridW, gridH, boss.x - 14, boss.y - 14, boss.width + 28, boss.height + 28));
      if (!bossAccessible) {
        culledEntitiesCount += 1;
      } else {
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
          const bossGx = Math.floor((boss.x + boss.width * 0.5) / TILE_SIZE);
          const bossGy = Math.floor((boss.y + boss.height * 0.65) / TILE_SIZE);
          const bossStealthCover =
            !forceBlastPreview && propRuntimeStates
              ? getStealthVegetationStateAt(propRuntimeStates, bossGx, bossGy)
              : null;

          if (bossStealthCover) {
            const bVis = resolveStealthVisibility({
              subject: 'boss_or_miniboss',
              observerInStealth,
              nearestStealthObserverDistTiles: getNearestStealthObsDistTiles(
                boss.x + boss.width * 0.5,
                boss.y + boss.height * 0.5
              ),
              targetRustling: bossStealthCover.rustleTimerMs > 0,
            });
            const peekBoss = boss;
            if (bVis.mode === 'silhouette' && alpha * bVis.silhouetteAlpha > 0.02) {
              const silAlpha = alpha * bVis.silhouetteAlpha;
              stealthOverlayDraws.push(() => {
                ctx.save();
                ctx.globalAlpha = silAlpha;
                drawBoss2D(ctx, peekBoss, animTimeMs);
                ctx.restore();
              });
            }
            if (bVis.showBeastCrest) {
              const crestAlpha = alpha * bVis.crestAlpha;
              stealthBeastPeeks.push(() => {
                ctx.save();
                ctx.beginPath();
                ctx.rect(peekBoss.x - 24, peekBoss.y - 36, peekBoss.width + 48, peekBoss.height * 0.52 + 28);
                ctx.clip();
                ctx.globalAlpha = crestAlpha;
                drawBoss2D(ctx, peekBoss, animTimeMs);
                ctx.restore();
              });
            }
          } else if (alpha < 0.995) {
            ctx.save();
            ctx.globalAlpha = alpha;
            drawBoss2D(ctx, boss, animTimeMs);
            ctx.restore();
          } else {
            drawBoss2D(ctx, boss, animTimeMs);
          }
        }
      }
    }

    // 8. Airborne thrown bombs (culled by viewport & sealed zones; carried bombs render overhead with their carrier in Step 11)
    for (const bomb of bombs) {
      if (bomb.state === 'THROWN') {
        const bombFloor = (bomb.floorLevel ?? 0) as 0 | 1;
        const bombOffsetX = floorOffsetXFor(bombFloor);
        const bombOffsetY = floorOffsetYAt(bombFloor, bomb.px, bomb.py);
        if (
          !isWorldRectVisible(bomb.px - 24 + bombOffsetX, bomb.py - 24 + bombOffsetY, 48, 48) ||
          (accessMask &&
            !isRectMaskAccessible(
              accessMask,
              gridW,
              gridH,
              bomb.px - 14 + bombOffsetX,
              bomb.py - 14 + bombOffsetY,
              28,
              28
            ))
        ) {
          culledEntitiesCount += 1;
          continue;
        }
        const isOwnOrAllyThrown = isBombTelegraphVisibleTo(gameMode, primaryViewPlayer, bomb);
        const hideThrownOutsideVisor = isPlayingVision && gameMode === 'battleroyale' && !isOwnOrAllyThrown;
        const targetAlpha =
          !isPlayingVision
            ? 1
            : hideThrownOutsideVisor
              ? computePlayerVisibilityAlpha({
                  tiles: floorTilesFor(bombFloor),
                  observers,
                  rx: bomb.px - 14 + bombOffsetX,
                  ry: bomb.py - 14 + bombOffsetY,
                  rw: 28,
                  rh: 28,
                })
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
          : hideThrownOutsideVisor
            ? targetAlpha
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

    // 9. Falling Collapse Monoliths (culled by viewport & sealed zones)
    for (const fb of fallingBlocks) {
      if (!isTileInView(fb.gx, fb.gy)) {
        culledEntitiesCount += 1;
        continue;
      }
      if (accessMask && !isTileMaskAccessible(accessMask, gridW, gridH, fb.gx, fb.gy)) {
        culledEntitiesCount += 1;
        continue;
      }
      const fpx = fb.gx * TILE_SIZE;
      const fpy = fb.gy * TILE_SIZE;
      const dropOffset = (1 - Math.max(0, Math.min(1, fb.progress))) * 140;
      const fbTheme = wallThemes?.[fb.gy]?.[fb.gx] ?? wallTheme;
      if (castleLayout) {
        drawCastleWallTile2D(ctx, fb.gx, fb.gy, fpx, fpy - dropOffset, tiles, castleLayout);
      } else {
        drawWallTile2D(ctx, fb.gx, fb.gy, fpx, fpy - dropOffset, CLASSIC_ARENA_PALETTE, tiles, fbTheme);
      }
    }

    // 10. Particle bursts (zero-GC ring buffer, culled by viewport & sealed zones)
    ctx.save();
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const pt = this.particlePool[i];
      if (!pt.active) continue;
      if (!isWorldRectVisible(pt.x - pt.size * 2, pt.y - pt.size * 2, pt.size * 4, pt.size * 4)) {
        continue;
      }
      if (
        accessMask &&
        !isTileMaskAccessible(
          accessMask,
          gridW,
          gridH,
          Math.floor(pt.x / TILE_SIZE),
          Math.floor(pt.y / TILE_SIZE)
        )
      ) {
        continue;
      }
      ctx.save();
      ctx.translate(floorOffsetXFor(pt.floorLevel), floorOffsetYFor(pt.floorLevel));
      const ratio = Math.max(0, pt.life / pt.maxLife);
      const prog = 1 - ratio;
      if (pt.kind === 'smoke') {
        const smokeSize = pt.size * (2.0 + prog * 0.9);
        const smokeAlpha = ratio * 0.62;
        if (!drawVfxSmokeSprite(ctx, pt.x, pt.y, smokeSize, prog, pt.color, smokeAlpha)) {
          ctx.fillStyle = pt.color;
          ctx.globalAlpha = ratio * 0.34;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, pt.size * (1.25 - ratio * 0.4), 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (pt.kind === 'ring') {
        const r = Math.max(4, pt.size * (0.22 + prog * 0.78));
        if (!drawVfxRingSprite(ctx, pt.x, pt.y, r, pt.color, ratio * 0.85)) {
          ctx.globalAlpha = ratio * 0.75;
          ctx.strokeStyle = pt.color;
          ctx.lineWidth = Math.max(1.2, 3.6 * ratio);
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
          ctx.stroke();
        }
      } else if (pt.kind === 'debris') {
        const debrisAlpha = Math.min(1, ratio * 1.25);
        const debrisSize = pt.size * 2.05;
        if (!drawVfxDebrisSprite(ctx, pt.x, pt.y, debrisSize, pt.color, debrisAlpha, pt.rot, i % 2 === 1)) {
          ctx.globalAlpha = debrisAlpha;
          ctx.translate(pt.x, pt.y);
          ctx.rotate(pt.rot);
          const w = pt.size;
          const h = Math.max(2.5, pt.size * 0.65);
          ctx.fillStyle = pt.color;
          ctx.fillRect(-w / 2, -h / 2, w, h);
          ctx.strokeStyle = 'rgba(15, 23, 42, 0.85)';
          ctx.lineWidth = 1;
          ctx.strokeRect(-w / 2, -h / 2, w, h);
        }
      } else if (pt.kind === 'spark') {
        const ang = Math.atan2(pt.vy, pt.vx);
        const len = Math.max(4, pt.size * (0.7 + ratio * 0.75));
        if (!drawVfxSparkSprite(ctx, pt.x, pt.y, len * 1.35, ang, pt.color, ratio)) {
          ctx.globalAlpha = ratio;
          ctx.strokeStyle = pt.color;
          ctx.lineWidth = 2;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(pt.x - Math.cos(ang) * len, pt.y - Math.sin(ang) * len);
          ctx.lineTo(pt.x + Math.cos(ang) * (len * 0.35), pt.y + Math.sin(ang) * (len * 0.35));
          ctx.stroke();
        }
      } else if (pt.kind === 'shard') {
        if (!drawVfxEmberSprite(ctx, pt.x, pt.y, pt.size * 2.6, pt.color, ratio, pt.rot + prog * 1.6)) {
          ctx.fillStyle = pt.color;
          ctx.globalAlpha = ratio;
          ctx.beginPath();
          ctx.moveTo(pt.x, pt.y - pt.size);
          ctx.lineTo(pt.x + pt.size * 0.7, pt.y);
          ctx.lineTo(pt.x, pt.y + pt.size);
          ctx.lineTo(pt.x - pt.size * 0.7, pt.y);
          ctx.closePath();
          ctx.fill();
        }
      } else if (pt.kind === 'ember') {
        const emberSize = pt.size * 2.45;
        const drewEmber =
          i % 3 === 0
            ? drawVfxFlashSprite(ctx, pt.x, pt.y, emberSize * 1.15, pt.color, ratio, prog * 1.2)
            : drawVfxEmberSprite(ctx, pt.x, pt.y, emberSize, pt.color, ratio, 0);
        if (!drewEmber) {
          ctx.fillStyle = pt.color;
          ctx.globalAlpha = ratio;
          const r = Math.max(1.2, pt.size * 0.55);
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, r, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        const burstSize = pt.size * 2.75;
        if (!drawVfxBurstSprite(ctx, pt.x, pt.y, burstSize, pt.color, ratio, i, pt.rot + prog * 1.5)) {
          ctx.fillStyle = pt.color;
          ctx.globalAlpha = ratio;
          ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size);
        }
      }
      ctx.restore();
    }
    ctx.restore();

    // 11. Diffused Multi-Observer Visor + Local Bomb & Explosion Dynamic Lighting Mask (accessible areas)
    // Note: in all visor-enabled modes (strictFog), the full opaque #000000 darkness mask renders at Step 12b.9
    // AFTER vegetation canopy, rustle alerts, props, viaducts, doors, BR overlays, and characters so NOTHING
    // outside the visor can show through.
    if (isPlayingVision) {
      const visibleLights = strictFog
        ? dynamicLights.filter(
            (light) =>
              computePlayerVisibilityAlpha({
                tiles,
                observers,
                rx: light.x - 4,
                ry: light.y - 4,
                rw: 8,
                rh: 8,
              }) > 0.08
          )
        : dynamicLights;
      if (!strictFog) {
        this.renderDarknessMask(ctx, worldW, worldH, observers, visibleLights, false, visBounds);
      }

      // Additive dynamic light bounce over nearby ground, blocks, bombs & characters
      if (lightBudget.enableBounce && visibleLights.length > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < visibleLights.length; i++) {
          const light = visibleLights[i];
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

    // 11b. Cyan Pet Sonar Ping Rings & Brief Threat Markers (only in unlocked corridors)
    if (isPlayingVision && sonarPings.length > 0) {
      for (const ping of sonarPings) {
        if (
          accessMask &&
          !isTileMaskAccessible(
            accessMask,
            gridW,
            gridH,
            Math.floor(ping.x / TILE_SIZE),
            Math.floor(ping.y / TILE_SIZE)
          )
        ) {
          continue;
        }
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
        if (
          accessMask &&
          !isRectMaskAccessible(accessMask, gridW, gridH, enemy.x, enemy.y, enemy.width, enemy.height)
        ) {
          continue;
        }
        const enemyFloor = (enemy.floorLevel ?? 0) as 0 | 1;
        const enemyOffsetX = floorOffsetXFor(enemyFloor);
        const enemyOffsetY = floorOffsetYFor(enemyFloor);
        const ex = enemy.x + enemy.width / 2 + enemyOffsetX;
        const ey = enemy.y + enemy.height / 2 + enemyOffsetY;
        if (Math.hypot(ex - px, ey - py) <= 6.2 * TILE_SIZE) {
          if (!drawVfxRingSprite(ctx, ex, ey, pulseR, '#22d3ee', markerAlpha)) {
            ctx.beginPath();
            ctx.arc(ex, ey, pulseR, 0, Math.PI * 2);
            ctx.stroke();
          }
        }
      }
      if (
        playerFloorLevel === 0 &&
        boss &&
        !boss.defeated &&
        (!accessMask || isRectMaskAccessible(accessMask, gridW, gridH, boss.x, boss.y, boss.width, boss.height))
      ) {
        const bx = boss.x + boss.width / 2;
        const by = boss.y + boss.height / 2;
        if (Math.hypot(bx - px, by - py) <= 6.8 * TILE_SIZE) {
          if (!drawVfxRingSprite(ctx, bx, by, pulseR + 10, '#22d3ee', markerAlpha)) {
            ctx.beginPath();
            ctx.arc(bx, by, pulseR + 10, 0, Math.PI * 2);
            ctx.stroke();
          }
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

    // 12. Minecarts stay in the coordinate space of their own board (culled by viewport & sealed zones).
    const drawCartOnItsBoard = (cart: MinecartEntity): void => {
      if (!isWorldRectVisible(cart.x - 8, cart.y - 16, cart.width + 16, cart.height + 32)) {
        culledEntitiesCount += 1;
        return;
      }
      if (accessMask && !isRectMaskAccessible(accessMask, gridW, gridH, cart.x, cart.y, cart.width, cart.height)) {
        culledEntitiesCount += 1;
        return;
      }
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
      if (rider && rider.carryingBombId && !rider.isDead && !rider.isDowned) {
        const carriedBomb = bombs.find((b) => b.id === rider.carryingBombId);
        if (carriedBomb) {
          visibleBombCount += 1;
          drawBomb2D(ctx, carriedBomb, rider, animTimeMs);
        }
      }
      ctx.restore();
    };
    const groundCarts = minecarts.filter((cart) => cart.hp > 0 && cart.elevation === 0 && !cart.isAirborne);
    if (escort && phase !== 'title' && escort.caravan) {
      drawEscortCaravan2D(ctx, escort.caravan, animTimeMs);
    }
    if (escort && phase !== 'title' && escort.haystacks && escort.haystacks.length > 0) {
      for (const hs of escort.haystacks) {
        drawEscortHaystack2D(ctx, hs, animTimeMs, 'blocking');
      }
    }
    if (escort && phase !== 'title' && escort.exitTile && escort.act <= 3) {
      drawEscortExitPortal2D(ctx, escort.exitTile, animTimeMs);
    }
    for (const cart of groundCarts) drawCartOnItsBoard(cart);

    if (phase !== 'title') {
      const decoyActors: PlayerState[] = [];
      const friendlyDecoyMap = new Map<string, PressureTrap>();
      const spellMageMap = new Map<string, PressureTrap>();
      for (const trap of traps) {
        const isDyingMage = trap.kind === 'spell_mage' && trap.destroyed && (trap.mageDeathTimerMs ?? 0) > 0;
        if (trap.destroyed && !isDyingMage) continue;
        if (trap.kind === 'spell_mage') {
          const mageFloor = (trap.floorLevel ?? 0) as 0 | 1;
          if (mageFloor !== playerFloorLevel) continue;
          const mageId = `mage:${trap.id}`;
          spellMageMap.set(mageId, trap);
          const mageCx = typeof trap.x === 'number' ? trap.x : (trap.gx + 0.5) * TILE_SIZE;
          const mageCy = typeof trap.y === 'number' ? trap.y : (trap.gy + 0.5) * TILE_SIZE;
          decoyActors.push({
            id: mageId,
            characterId: 'classic',
            skinId: 'original',
            team: 'none',
            controlSlot: 'ai',
            isBot: true,
            floorLevel: mageFloor,
            x: mageCx - TILE_SIZE * 0.5,
            y: mageCy - TILE_SIZE * 0.5,
            width: TILE_SIZE,
            height: TILE_SIZE,
            dir: trap.dir ?? 'down',
            isMoving: Boolean(trap.decoyIsMoving),
            walkCycle: trap.decoyWalkCycle ?? 0,
            speed: 0,
            maxBombs: 0,
            bombRange: 0,
            health: 1,
            maxHealth: 1,
            hasShield: false,
            mount: null,
            pet: null,
            capabilities: [],
            dashEnergy: 0,
            maxDashEnergy: 0,
            isDashing: false,
            dashTimerMs: 0,
            isJumping: false,
            jumpProgress: 0,
            jumpDurationMs: 0,
            jumpStartPx: 0,
            jumpStartPy: 0,
            jumpTargetPx: 0,
            jumpTargetPy: 0,
            dashGhostTrails: [],
            isInvincible: false,
            invincibleTimerMs: 0,
            hitFlashMs: 0,
            squashX: 1,
            squashY: 1,
            carryingBombId: null,
            godMode: false,
            visionLevel: 0,
            visionAngle: 0,
          });
          continue;
        }
        if (trap.kind !== 'decoy_clone' || !trap.decoyCharacterId) continue;
        const decoyId = `decoy:${trap.id}`;
        const isFriendly = isDecoyTrapFriendlyToObserver(gameMode, primaryViewPlayer, trap);
        if (isFriendly) {
          friendlyDecoyMap.set(decoyId, trap);
        }
        const dcx = typeof trap.x === 'number' ? trap.x : (trap.gx + 0.5) * TILE_SIZE;
        const dcy = typeof trap.y === 'number' ? trap.y : (trap.gy + 0.5) * TILE_SIZE;
        decoyActors.push({
          id: decoyId,
          name: trap.decoyName,
          characterId: trap.decoyCharacterId,
          skinId: trap.decoySkinId ?? 'original',
          team: trap.decoyTeam ?? 'none',
          controlSlot: trap.decoyControlSlot ?? 'ai',
          isBot: (trap.decoyControlSlot ?? 'ai') === 'ai',
          floorLevel: trap.floorLevel ?? 0,
          x: dcx - 15,
          y: dcy - 15,
          width: 30,
          height: 30,
          dir: trap.dir ?? 'down',
          isMoving: Boolean(trap.decoyIsMoving),
          walkCycle: trap.decoyWalkCycle ?? 0,
          speed: 2,
          maxBombs: 1,
          bombRange: 1,
          health: 1,
          maxHealth: 1,
          hasShield: false,
          mount: null,
          pet: null,
          capabilities: [],
          dashEnergy: 0,
          maxDashEnergy: 100,
          isDashing: false,
          dashTimerMs: 0,
          isJumping: false,
          jumpProgress: 0,
          jumpDurationMs: 0,
          jumpStartPx: 0,
          jumpStartPy: 0,
          jumpTargetPx: 0,
          jumpTargetPy: 0,
          dashGhostTrails: [],
          isInvincible: false,
          invincibleTimerMs: 0,
          hitFlashMs: 0,
          squashX: 1,
          squashY: 1,
          carryingBombId: null,
          godMode: false,
          visionLevel: 0,
          visionAngle: 0,
        });
      }
      const combinedPlayers = decoyActors.length > 0 ? [...allPlayers, ...decoyActors] : allPlayers;
      const sortedPlayers = combinedPlayers.length > 1
        ? [...combinedPlayers].sort((a, b) => a.y - b.y)
        : combinedPlayers;

      const playerById = new Map<string, PlayerState>();
      for (const p of allPlayers) {
        if (p.id) playerById.set(p.id, p);
      }

      for (const bp of sortedPlayers) {
        if (bp.isDead && !bp.isDowned && (bp.defeatTimerMs ?? 0) <= 0) continue;
        // Skip ground draw for players currently held overhead by a carrier (they render above the carrier).
        if (bp.carriedByPlayerId) {
          const holder = playerById.get(bp.carriedByPlayerId);
          if (holder && !holder.isDead && !holder.isDowned) continue;
        }
        const friendlyDecoy = bp.id ? friendlyDecoyMap.get(bp.id) ?? null : null;
        const spellMageTrap = bp.id ? spellMageMap.get(bp.id) ?? null : null;
        const bomberFloor = (bp.floorLevel ?? 0) as 0 | 1;
        const bomberOffsetX = floorOffsetXFor(bomberFloor);
        const bomberOffsetY = bomberFloor === 1
          ? floorOffsetYFor(1)
          : -(bp.accessVisualOffsetPx ?? 0);

        const isPrimaryOrAlly =
          bomberFloor === playerFloorLevel &&
          (Boolean(friendlyDecoy) ||
            bp === primaryViewPlayer ||
            bp.id === primaryViewPlayer.id ||
            shouldShareVisionWith(gameMode, primaryViewPlayer, bp));

        if (!isWorldRectVisible(bp.x + bomberOffsetX - 16, bp.y + bomberOffsetY - 24, bp.width + 32, bp.height + 40)) {
          culledEntitiesCount += 1;
          continue;
        }

        if (
          accessMask &&
          !isPrimaryOrAlly &&
          !isRectMaskAccessible(accessMask, gridW, gridH, bp.x + bomberOffsetX, bp.y + bomberOffsetY, bp.width, bp.height)
        ) {
          culledEntitiesCount += 1;
          continue;
        }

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

        const pCenterX = bp.x + bp.width * 0.5;
        const pCenterY = bp.y + bp.height * 0.5;
        const pCenterGx = Math.floor(pCenterX / TILE_SIZE);
        const pCenterGy = Math.floor(pCenterY / TILE_SIZE);
        const stealthCover =
          !forceBlastPreview && bomberFloor === 0 && propRuntimeStates
            ? getStealthVegetationStateAt(propRuntimeStates, pCenterGx, pCenterGy)
            : null;
        const ridingBeast = Boolean(bp.mount === 'beast' && bp.pet && bp.pet.status === 'healthy' && bp.pet.mounted);
        const renderPlayerVisuals = (alphaVal: number) => {
          if (bp.ridingMinecartId || alphaVal <= 0.02) return;
          ctx.save();
          ctx.translate(bomberOffsetX, bomberOffsetY);
          ctx.globalAlpha = alphaVal;

          if (spellMageTrap) {
            const spellKind = resolveMageSpellKind(spellMageTrap.mageSpellKind);
            const spellMeta = getTrapMetaSafe(spellKind);
            const magePx =
              typeof spellMageTrap.x === 'number'
                ? spellMageTrap.x - TILE_SIZE * 0.5
                : spellMageTrap.gx * TILE_SIZE;
            const magePy =
              typeof spellMageTrap.y === 'number'
                ? spellMageTrap.y - TILE_SIZE * 0.5
                : spellMageTrap.gy * TILE_SIZE;
            const isDying = Boolean(spellMageTrap.destroyed && (spellMageTrap.mageDeathTimerMs ?? 0) > 0);
            const deathProgress = isDying
              ? Math.max(0, Math.min(1, 1 - (spellMageTrap.mageDeathTimerMs ?? 0) / MAGE_DEATH_ANIM_MS))
              : 0;
            drawSpellMageActor2D(
              ctx,
              magePx,
              magePy,
              TILE_SIZE,
              {
                phase: spellMageTrap.phase,
                animTimeMs,
                spellKind,
                spellColor: spellMeta?.color ?? '#a78bfa',
                dir: spellMageTrap.dir,
                isMoving: spellMageTrap.decoyIsMoving,
                walkCycle: spellMageTrap.decoyWalkCycle,
                animState: isDying ? 'dying' : spellMageTrap.mageAnimState,
                deathProgress,
                recoilVariant: spellMageTrap.mageRecoilVariant,
              }
            );
            ctx.restore();
            return;
          }

          if (friendlyDecoy) {
            const teamColor =
              friendlyDecoy.ownerTeam === 'alpha'
                ? '#38bdf8'
                : friendlyDecoy.ownerTeam === 'beta'
                  ? '#fb7185'
                  : '#c084fc';
            drawRagdollDecoy2D(
              ctx,
              bp.x + bp.width * 0.5,
              bp.y + bp.height + 2,
              bp.dir,
              bp.walkCycle,
              bp.isMoving,
              animTimeMs,
              teamColor
            );
            ctx.restore();
            return;
          }

          const bpReleaseHoldPct =
            bp === input.player || (bp.id && input.player.id && bp.id === input.player.id)
              ? (input.petReleaseHoldPct ?? 0)
              : 0;
          const showLoosePet = Boolean(bp.pet && (!bp.pet.mounted || bp.pet.status === 'injured'));
          const isEscortKingActor = Boolean(
            escort &&
              escort.act === 5 &&
              escort.king &&
              escort.king.alive &&
              bp.id === escort.king.playerId &&
              !bp.isDead &&
              !bp.isDowned
          );
          const kingVisibleAsRoyal =
            isEscortKingActor &&
            Boolean(escort?.king) &&
            (escort!.king!.team === input.player.team || Boolean(escort?.kingDiscovered));
          const kingBlinkedOut = Boolean(
            bp.isInvincible &&
              !bp.isDashing &&
              !bp.isJumping &&
              !bp.isDowned &&
              Math.floor(animTimeMs / 75) % 2 === 1
          );
          if (kingVisibleAsRoyal && escort?.king) {
            const kcx = bp.x + bp.width * 0.5;
            const kfoot = bp.y + bp.height;
            ctx.save();
            ctx.translate(kcx, kfoot);
            ctx.scale(1.07, 1.07);
            ctx.translate(-kcx, -kfoot);
            drawEscortKingBack2D(
              ctx,
              bp,
              escort.king.team,
              escort.actElapsedMs ?? 9999,
              animTimeMs,
              kingBlinkedOut
            );
          }

          const thrown = bp.thrownPlayerState;
          let thrownArcLift = 0;
          if (thrown) {
            const pNorm = Math.max(0, Math.min(1, thrown.progress));
            thrownArcLift = Math.sin(pNorm * Math.PI) * Math.max(18, thrown.maxArcHeight);
            const shCx = bp.x + bp.width * 0.5;
            const shCy = bp.y + bp.height + 2;
            const shScale = Math.max(0.55, 1 - Math.sin(pNorm * Math.PI) * 0.42);
            ctx.save();
            ctx.fillStyle = 'rgba(0, 0, 0, 0.34)';
            ctx.beginPath();
            ctx.ellipse(shCx, shCy, 14 * shScale, 6 * shScale, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
            ctx.save();
            ctx.translate(0, -thrownArcLift);
          }

          if (showLoosePet && bp.pet && bp.pet.y < bp.y) {
            drawCompanionPet2D(ctx, bp.pet, animTimeMs, bpReleaseHoldPct);
            drawPlayer2D(ctx, bp, animTimeMs, isMultiMode, 0);
          } else {
            drawPlayer2D(ctx, bp, animTimeMs, isMultiMode, showLoosePet ? 0 : bpReleaseHoldPct);
            if (showLoosePet && bp.pet) {
              drawCompanionPet2D(ctx, bp.pet, animTimeMs, bpReleaseHoldPct);
            }
          }

          if (thrown) {
            ctx.restore();
          }

          if (kingVisibleAsRoyal && escort?.king) {
            drawEscortKingOverlay2D(
              ctx,
              bp,
              escort.king.team,
              escort.king.hp,
              escort.king.maxHp,
              animTimeMs,
              kingBlinkedOut
            );
            ctx.restore();
          }

          if (bp.carryingBombId && !bp.isDead && !bp.isDowned) {
            const carriedBomb = bombs.find((b) => b.id === bp.carryingBombId);
            if (carriedBomb) {
              visibleBombCount += 1;
              drawBomb2D(ctx, carriedBomb, bp, animTimeMs);
            }
          }

          if (bp.carryingPlayerId && !bp.isDead && !bp.isDowned) {
            const carriedRival = playerById.get(bp.carryingPlayerId);
            if (carriedRival && !carriedRival.isDead && !carriedRival.isDowned) {
              const wobbleX = Math.sin(animTimeMs * 0.022) * 2.2;
              const wobbleY = -Math.abs(Math.sin(animTimeMs * 0.015)) * 2.5 - 30;
              ctx.save();
              ctx.translate(wobbleX, wobbleY);
              drawPlayer2D(ctx, carriedRival, animTimeMs, isMultiMode, 0);
              ctx.restore();
              // Subtle grab highlight ring beneath carrier feet
              ctx.save();
              ctx.strokeStyle = bp.team === 'alpha' ? '#38bdf8' : '#fb7185';
              ctx.lineWidth = 2;
              ctx.globalAlpha = 0.72;
              ctx.beginPath();
              ctx.ellipse(bp.x + bp.width * 0.5, bp.y + bp.height + 4, 18, 7, 0, 0, Math.PI * 2);
              ctx.stroke();
              ctx.restore();
            }
          }

          if ((bp.stunnedTimerMs ?? 0) > 0 && !bp.isDead && !bp.isDowned) {
            const scx = bp.x + bp.width * 0.5;
            const scy = bp.y - 12 - thrownArcLift;
            ctx.save();
            ctx.strokeStyle = 'rgba(250, 204, 21, 0.75)';
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.ellipse(scx, scy, 13, 4.5, 0, 0, Math.PI * 2);
            ctx.stroke();
            for (let si = 0; si < 3; si++) {
              const ang = animTimeMs * 0.012 + (si * Math.PI * 2) / 3;
              const sx = scx + Math.cos(ang) * 13;
              const sy = scy + Math.sin(ang) * 4.5;
              ctx.fillStyle = si % 2 === 0 ? '#fde047' : '#ffffff';
              ctx.beginPath();
              ctx.arc(sx, sy, 2.7, 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.restore();
          }

          if (ctf && bp.id) {
            const carriedTeam =
              ctf.flags.alpha.status === 'carried' && ctf.flags.alpha.carrierPlayerId === bp.id
                ? 'alpha'
                : ctf.flags.beta.status === 'carried' && ctf.flags.beta.carrierPlayerId === bp.id
                  ? 'beta'
                  : null;
            if (carriedTeam) {
              const bobY = Math.sin(animTimeMs * 0.01) * 2;
              const fcx = bp.x + bp.width * 0.5;
              const fcy = bp.y - 14 + bobY;
              ctx.save();
              ctx.strokeStyle = carriedTeam === 'alpha' ? '#38bdf8' : '#fb7185';
              ctx.lineWidth = 2;
              ctx.beginPath();
              ctx.ellipse(fcx, bp.y + bp.height + 5, 21, 8.5, 0, 0, Math.PI * 2);
              ctx.stroke();
              ctx.restore();
              drawAnimatedPropSprite2D(
                ctx,
                carriedTeam === 'alpha' ? 'flag_blue' : 'flag_red',
                fcx,
                fcy,
                30,
                animTimeMs,
                carriedTeam === 'alpha' ? 0.4 : 2.1
              );
            }
          }

          ctx.restore();
        };

        if (stealthCover) {
          const isInfectionAllyBomber =
            gameMode === 'infection' &&
            !primaryViewPlayer.isInfected &&
            !bp.isInfected &&
            !isPrimaryOrAlly;
          const isInfectedViewingVegTarget =
            gameMode === 'infection' &&
            Boolean(primaryViewPlayer.isInfected) &&
            !bp.isInfected &&
            primaryInfectedInVeg;
          let stealthSubject: 'self_or_ally' | 'ally_stealth' | 'rival_player' = isPrimaryOrAlly
            ? 'self_or_ally'
            : isInfectionAllyBomber
              ? 'ally_stealth'
              : 'rival_player';
          let useStrictStealth = gameMode === 'infection' && !isInfectionAllyBomber;

          if (isInfectedViewingVegTarget) {
            const targetWx = pCenterX + bomberOffsetX;
            const targetWy = pCenterY + bomberOffsetY;
            const inForwardCone = isPointInInfectedForwardCone({
              originX: px,
              originY: py,
              dir: primaryViewPlayer.dir,
              targetX: targetWx,
              targetY: targetWy,
              maxDistPx: INFECTION_INFECTED_VEG_FORWARD_TILES * TILE_SIZE,
              tiles: floorTilesFor(bomberFloor),
              propStates: propRuntimeStates,
              solidPropKeys,
            });
            if (inForwardCone) {
              if (pAlpha > 0.02) {
                stealthOverlayDraws.push(() => renderPlayerVisuals(pAlpha));
              }
              continue;
            }
          }

          const pVis = resolveStealthVisibility({
            subject: stealthSubject,
            observerInStealth,
            nearestStealthObserverDistTiles: getNearestStealthObsDistTiles(
              pCenterX + bomberOffsetX,
              pCenterY + bomberOffsetY
            ),
            targetRustling: stealthCover.rustleTimerMs > 0,
            strictStealth: useStrictStealth,
          });

          if (ridingBeast && bp.pet && pAlpha > 0.02) {
            const peekPet = bp.pet;
            const pOx = bomberOffsetX;
            const pOy = bomberOffsetY;
            const beastPeekAlpha = pAlpha * 0.90;
            stealthBeastPeeks.push(() => {
              ctx.save();
              ctx.translate(pOx, pOy);
              ctx.beginPath();
              ctx.rect(peekPet.x - 10, peekPet.y - 22, 52, 24);
              ctx.clip();
              ctx.globalAlpha = beastPeekAlpha;
              drawCompanionPet2D(ctx, peekPet, animTimeMs);
              ctx.restore();
            });
          }

          if (pVis.mode === 'silhouette' && pAlpha * pVis.silhouetteAlpha > 0.02) {
            const silAlpha = pAlpha * pVis.silhouetteAlpha;
            stealthOverlayDraws.push(() => renderPlayerVisuals(silAlpha));
          }
          continue;
        }

        if (pAlpha <= 0.02) continue;
        renderPlayerVisuals(pAlpha);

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

    // 11a.5 Existing & free-roaming mounts resting in stables or wandering the arena
    if (stableMounts && stableMounts.length > 0) {
      for (const mount of stableMounts) {
        if (!isWorldRectVisible(mount.x - 10, mount.y - 20, 52, 52)) continue;
        if (accessMask && !isRectMaskAccessible(accessMask, gridW, gridH, mount.x, mount.y, 32, 32)) {
          continue;
        }
        const mAlpha = !isPlayingVision
          ? 1
          : computePlayerVisibilityAlpha({
              tiles: floorTilesFor(0),
              observers,
              rx: mount.x,
              ry: mount.y,
              rw: 32,
              rh: 32,
            });
        if (mAlpha <= 0.02) continue;
        const mGx = Math.floor((mount.x + 16) / TILE_SIZE);
        const mGy = Math.floor((mount.y + 16) / TILE_SIZE);
        const mountStealthCover =
          !forceBlastPreview && propRuntimeStates
            ? getStealthVegetationStateAt(propRuntimeStates, mGx, mGy)
            : null;
        if (mountStealthCover) {
          const mVis = resolveStealthVisibility({
            subject: 'mount_loose',
            observerInStealth,
            nearestStealthObserverDistTiles: getNearestStealthObsDistTiles(mount.x + 16, mount.y + 16),
            targetRustling: mountStealthCover.rustleTimerMs > 0,
          });
          const peekMount = mount;
          if (mVis.mode === 'silhouette' && mAlpha * mVis.silhouetteAlpha > 0.02) {
            const silAlpha = mAlpha * mVis.silhouetteAlpha;
            stealthOverlayDraws.push(() => {
              ctx.save();
              ctx.globalAlpha = silAlpha;
              drawCompanionPet2D(ctx, peekMount, animTimeMs);
              ctx.restore();
            });
          }
          if (mVis.showBeastCrest) {
            const crestAlpha = mAlpha * mVis.crestAlpha;
            stealthBeastPeeks.push(() => {
              ctx.save();
              ctx.beginPath();
              ctx.rect(peekMount.x - 10, peekMount.y - 20, 52, 24);
              ctx.clip();
              ctx.globalAlpha = crestAlpha;
              drawCompanionPet2D(ctx, peekMount, animTimeMs);
              ctx.restore();
            });
          }
          continue;
        }

        ctx.save();
        ctx.globalAlpha = mAlpha;
        drawCompanionPet2D(ctx, mount, animTimeMs);
        ctx.restore();
      }
    }

    // 11b. Battle Royale fleeing/loose transport mounts (have their own HP/life after being equipped)
    if (battleRoyale?.looseMounts && battleRoyale.looseMounts.length > 0) {
      for (const mount of battleRoyale.looseMounts) {
        if (!isWorldRectVisible(mount.x - 10, mount.y - 20, 52, 52)) continue;
        if (accessMask && !isRectMaskAccessible(accessMask, gridW, gridH, mount.x, mount.y, 32, 32)) {
          continue;
        }
        const mAlpha = !isPlayingVision
          ? 1
          : computePlayerVisibilityAlpha({
              tiles: floorTilesFor(0),
              observers,
              rx: mount.x,
              ry: mount.y,
              rw: 32,
              rh: 32,
            });
        if (mAlpha <= 0.02) continue;
        const mGx = Math.floor((mount.x + 16) / TILE_SIZE);
        const mGy = Math.floor((mount.y + 16) / TILE_SIZE);
        const mountStealthCover =
          !forceBlastPreview && propRuntimeStates
            ? getStealthVegetationStateAt(propRuntimeStates, mGx, mGy)
            : null;
        if (mountStealthCover) {
          const mVis = resolveStealthVisibility({
            subject: 'mount_loose',
            observerInStealth,
            nearestStealthObserverDistTiles: getNearestStealthObsDistTiles(mount.x + 16, mount.y + 16),
            targetRustling: mountStealthCover.rustleTimerMs > 0,
          });
          const peekMount = mount;
          if (mVis.mode === 'silhouette' && mAlpha * mVis.silhouetteAlpha > 0.02) {
            const silAlpha = mAlpha * mVis.silhouetteAlpha;
            stealthOverlayDraws.push(() => {
              ctx.save();
              ctx.globalAlpha = silAlpha;
              drawCompanionPet2D(ctx, peekMount, animTimeMs);
              ctx.restore();
            });
          }
          if (mVis.showBeastCrest) {
            const crestAlpha = mAlpha * mVis.crestAlpha;
            stealthBeastPeeks.push(() => {
              ctx.save();
              ctx.beginPath();
              ctx.rect(peekMount.x - 10, peekMount.y - 20, 52, 24);
              ctx.clip();
              ctx.globalAlpha = crestAlpha;
              drawCompanionPet2D(ctx, peekMount, animTimeMs);
              ctx.restore();
            });
          }
          continue;
        }

        ctx.save();
        ctx.globalAlpha = mAlpha;
        drawCompanionPet2D(ctx, mount, animTimeMs);
        ctx.restore();
      }
    }

    // 12a. Front stealth vegetation canopy (always 100% opaque — never faded)
    if (mapProps.length > 0 && !forceBlastPreview) {
      drawStealthCanopy2D(ctx, mapProps, animTimeMs, accessMask, gridW, {
        runtimeStates: propRuntimeStates,
        wallTheme,
        wallThemes,
        floorTheme,
        floorThemes,
        visBounds,
      });
    }

    // 12a.1 Faint silhouettes & revealed hazards over solid vegetation
    if (stealthOverlayDraws.length > 0 && !forceBlastPreview) {
      for (let i = 0; i < stealthOverlayDraws.length; i++) {
        stealthOverlayDraws[i]();
      }
    }

    // 12a.2 Top-crest peeks for bosses, mini-bosses & mounts inside tall vegetation (always visible)
    if (stealthBeastPeeks.length > 0 && !forceBlastPreview) {
      for (let i = 0; i < stealthBeastPeeks.length; i++) {
        stealthBeastPeeks[i]();
      }
    }

    // 12a.3 Survivor self-rustle visual cue inside own visor (infected arena-wide 3s alerts render above darkness mask below)
    if (infection && !infection.localIsInfected && infection.rustleAlerts.length > 0 && phase !== 'title' && !forceBlastPreview) {
      for (let i = 0; i < infection.rustleAlerts.length; i++) {
        const alert = infection.rustleAlerts[i];
        if (alert.sourcePlayerId !== (player.id ?? 'p1')) continue;
        const ax = (alert.gx + 0.5) * TILE_SIZE;
        const ay = (alert.gy + 0.5) * TILE_SIZE;
        const lifeRatio = Math.max(0, Math.min(1, alert.remainingMs / Math.max(1, alert.maxLifeMs)));
        const wavePhase = ((animTimeMs * 0.0014 + i * 0.37) % 1);
        const ringRadius = 18 + wavePhase * 26;
        drawVfxRingSprite(ctx, ax, ay, ringRadius, '#a3e635', (1 - wavePhase) * lifeRatio * 0.45);
        drawVfxSmokeSprite(ctx, ax, ay - 6 - wavePhase * 12, 22 + wavePhase * 14, wavePhase, '#a3e635', (1 - wavePhase) * lifeRatio * 0.55);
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
        Boolean(castleLayout),
        accessMask,
        gridW,
        visBounds
      );
    }
    const elevatedCarts = minecarts.filter((cart) => cart.hp > 0 && (cart.elevation > 0 || cart.isAirborne));
    for (const cart of elevatedCarts) drawCartOnItsBoard(cart);

    // 12b.2 Overhead stone arch lintel caps for blasted-open room doors so players pass cleanly under the arch
    if (roomDoors && roomDoors.size > 0) {
      roomDoors.forEach((key) => {
        const comma = key.indexOf(',');
        if (comma < 0) return;
        const dx = Number(key.slice(0, comma));
        const dy = Number(key.slice(comma + 1));
        if (!Number.isInteger(dx) || !Number.isInteger(dy)) return;
        if (!isTileInView(dx, dy)) return;
        if (tiles[dy]?.[dx] === TileType.BLOCK || tiles[dy]?.[dx] === TileType.WALL) return;
        if (accessMask && !isTileMaskAccessible(accessMask, gridW, gridH, dx, dy)) return;
        const orientation = resolveRoomDoorOrientation(tiles, dx, dy);
        const doorTheme = castleLayout ? 'castle' : (wallThemes?.[dy]?.[dx] ?? wallTheme);
        drawRoomDoorSprite2D(ctx, dx * TILE_SIZE, dy * TILE_SIZE, TILE_SIZE, {
          orientation,
          isOpen: true,
          wallTheme: doorTheme,
          pass: 'lintel',
        });
      });
    }

    // 12b.5 Battle Royale world-space overlays (storm safe circle, airdrops, golden chests, meteor telegraphs, spectator ring)
    // Drawn BEFORE the strict opaque darkness mask so nothing outside the player's visor leaks through.
    if (battleRoyale && phase !== 'title') {
      const { storm, supplyDrops, meteors } = battleRoyale;

      // Spectator targeting ring under the currently followed bomber
      if (spectatedPlayer && !spectatedPlayer.isDead) {
        const scx = spectatedPlayer.x + spectatedPlayer.width * 0.5;
        const scy = spectatedPlayer.y + spectatedPlayer.height * 0.55;
        const ringPulse = 1 + Math.sin(animTimeMs * 0.008) * 0.08;
        ctx.save();
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2.5;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.arc(scx, scy, 24 * ringPulse, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Meteor telegraphs (cross reticle + fill progress + falling rock)
      if (meteors.length > 0) {
        for (const m of meteors) {
          const progress = Math.max(0, Math.min(1, 1 - m.timerMs / Math.max(1, m.durationMs)));
          const cx = (m.gx + 0.5) * TILE_SIZE;
          const cy = (m.gy + 0.5) * TILE_SIZE;

          ctx.save();
          // Cross arms blast warning (stopped at walls & solid props to match real explosion geometry)
          const crossTiles: Array<[number, number]> = [[m.gx, m.gy]];
          const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
          for (const [dx, dy] of dirs) {
            for (let step = 1; step <= m.blastRange; step++) {
              const tx = m.gx + dx * step;
              const ty = m.gy + dy * step;
              if (tx < 0 || ty < 0 || tx >= gridW || ty >= gridH) break;
              const tile = tiles[ty]?.[tx];
              if (tile === TileType.WALL) break;
              if (solidPropKeys.has(`${tx},${ty}`)) break;
              crossTiles.push([tx, ty]);
              if (tile === TileType.BLOCK) break;
            }
          }
          for (const [tx, ty] of crossTiles) {
            ctx.fillStyle = `rgba(239, 68, 68, ${(0.14 + progress * 0.32).toFixed(3)})`;
            ctx.fillRect(tx * TILE_SIZE + 2, ty * TILE_SIZE + 2, TILE_SIZE - 4, TILE_SIZE - 4);
            ctx.strokeStyle = `rgba(251, 146, 60, ${(0.45 + progress * 0.5).toFixed(3)})`;
            ctx.lineWidth = 1.5;
            ctx.strokeRect(tx * TILE_SIZE + 3, ty * TILE_SIZE + 3, TILE_SIZE - 6, TILE_SIZE - 6);
          }

          // Center ground impact shadow growing as meteor approaches
          ctx.fillStyle = `rgba(15, 23, 42, ${(0.2 + progress * 0.38).toFixed(3)})`;
          ctx.beginPath();
          ctx.ellipse(cx, cy + 4, 5 + progress * 12, 3 + progress * 7, 0, 0, Math.PI * 2);
          ctx.fill();

          // Center shrinking target ring
          const ringR = TILE_SIZE * (0.48 - progress * 0.24);
          ctx.strokeStyle = '#fef08a';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.arc(cx, cy, Math.max(6, ringR), 0, Math.PI * 2);
          ctx.stroke();

          // Descending flaming meteor body
          const dropY = cy - (1 - progress) * 210;
          const meteorR = 9 + progress * 6;
          ctx.fillStyle = 'rgba(251, 146, 60, 0.35)';
          ctx.beginPath();
          ctx.ellipse(cx, dropY - 12, meteorR * 0.9, meteorR * 1.9, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#ea580c';
          ctx.beginPath();
          ctx.arc(cx, dropY, meteorR, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#fef08a';
          ctx.beginPath();
          ctx.arc(cx - meteorR * 0.2, dropY - meteorR * 0.2, meteorR * 0.45, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }

      // Destructible symbol blocks falling from above & resting on the board (static sprites, zero code animations)
      if (supplyDrops.length > 0) {
        for (const drop of supplyDrops) {
          if (drop.state === 'opened') continue;
          const fpx = drop.gx * TILE_SIZE;
          const fpy = drop.gy * TILE_SIZE;
          const symbolId = drop.symbolPowerupId ?? 'FIRE_UP';
          const symbolColor = POWERUP_META[symbolId].color;

          if (drop.state === 'falling') {
            const p = Math.max(0, Math.min(1, drop.fallProgress));
            const dropOffset = (1 - p) * 140;
            const dTheme = wallThemes?.[drop.gy]?.[drop.gx] ?? wallTheme;
            drawBlockTile2D(ctx, fpx, fpy - dropOffset, CLASSIC_ARENA_PALETTE, drop.gx, drop.gy, mapSalt, dTheme);
            drawPickupGlyph2D(
              ctx,
              fpx + TILE_SIZE / 2,
              fpy - dropOffset + (TILE_SIZE - 12) / 2,
              symbolId,
              symbolColor,
              26
            );
          } else if (tiles[drop.gy]?.[drop.gx] === TileType.BLOCK) {
            drawPickupGlyph2D(
              ctx,
              fpx + TILE_SIZE / 2,
              fpy + (TILE_SIZE - 12) / 2,
              symbolId,
              symbolColor,
              26
            );
          }
        }
      }

      // Circular Storm Safe Zone Overlay (even-odd mask outside safe radius)
      const stormCx = (storm.centerGx + 0.5) * TILE_SIZE;
      const stormCy = (storm.centerGy + 0.5) * TILE_SIZE;
      const stormR = Math.max(0, storm.currentRadiusTiles * TILE_SIZE);
      const pad = TERRAIN_PADDING_PX + 240;
      const stormPulse = 0.5 + 0.5 * Math.sin(animTimeMs * 0.005);

      ctx.save();
      ctx.beginPath();
      ctx.rect(-pad, -pad, worldW + pad * 2, worldH + pad * 2);
      if (stormR > 0.5) {
        ctx.arc(stormCx, stormCy, stormR, 0, Math.PI * 2, true);
      }
      ctx.fillStyle = `rgba(112, 26, 117, ${(0.28 + stormPulse * 0.09).toFixed(3)})`;
      ctx.fill('evenodd');

      // Glowing magenta storm wall stroke
      if (stormR > 1) {
        ctx.strokeStyle = 'rgba(232, 121, 249, 0.92)';
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.arc(stormCx, stormCy, stormR, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(250, 204, 21, 0.45)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(stormCx, stormCy, Math.max(1, stormR - 4), 0, Math.PI * 2);
        ctx.stroke();
      }

      // Next safe circle guide shown during BOTH waiting (including phase 0) and shrinking phases
      const upcomingRadiusTiles = getUpcomingSafeZoneRadius(storm);
      if (upcomingRadiusTiles !== null) {
        const nextR = upcomingRadiusTiles * TILE_SIZE;
        ctx.strokeStyle = storm.state === 'waiting' ? 'rgba(125, 211, 252, 0.82)' : 'rgba(56, 189, 248, 0.72)';
        ctx.lineWidth = storm.state === 'waiting' ? 2.2 : 1.8;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.arc(stormCx, stormCy, nextR, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 12b.9 Strict opaque #000000 visor fog drawn OVER vegetation canopy, rustles, props, viaducts,
    // doors, BR world overlays, bombs & players in ALL visor-enabled modes so nothing outside the visor leaks.
    if (isPlayingVision && strictFog) {
      this.renderDarknessMask(ctx, worldW, worldH, observers, [], true, visBounds);
    }

    // 12c. Solid 100% opaque #000000 fog-of-war over ALL inaccessible corridors & unreached perimeter apron
    // Drawn AFTER all terrain, radial darkness gradients, dynamic light bounce, and entities so zero difuminado or glow leaks.
    if (isPlayingVision && accessMask) {
      this.renderUnreachableBlackMask(ctx, accessMask, gridW, gridH, worldW, worldH, visBounds);
    }

    // 12c.1 Escolta Act V directional pointer toward the King (HUD arrow only, hidden from attackers until discovered!)
    if (escort && phase !== 'title' && escort.act === 5 && escort.king?.alive && !player.isDead) {
      const kingPlayer = (players ?? [player]).find((pl) => pl.id === escort.king?.playerId && !pl.isDead);
      const canPointToKing =
        kingPlayer &&
        kingPlayer.id !== player.id &&
        (kingPlayer.team === player.team || Boolean(escort.kingDiscovered));
      if (canPointToKing && kingPlayer) {
        drawEscortKingPointer2D(ctx, player, kingPlayer, kingPlayer.team === player.team, animTimeMs);
      }
    }

    // 12c.2 Infected 3-second vegetation movement alert pings rendered OVER darkness mask
    // so infected players receive vegetation alerts across the arena (zero ping when survivors stay still).
    if (infection && infection.localIsInfected && infection.rustleAlerts.length > 0 && phase !== 'title' && !forceBlastPreview) {
      for (let i = 0; i < infection.rustleAlerts.length; i++) {
        const alert = infection.rustleAlerts[i];
        if (alert.sourcePlayerId === (player.id ?? 'p1')) continue;
        const ax = (alert.gx + 0.5) * TILE_SIZE;
        const ay = (alert.gy + 0.5) * TILE_SIZE;
        const lifeRatio = Math.max(0, Math.min(1, alert.remainingMs / Math.max(1, alert.maxLifeMs)));
        const wavePhase = ((animTimeMs * 0.0016 + i * 0.37) % 1);
        const ringRadius = 22 + wavePhase * 48;
        drawVfxRingSprite(ctx, ax, ay, ringRadius, '#fb7185', (1 - wavePhase) * lifeRatio * 0.85);
        drawVfxSmokeSprite(ctx, ax, ay - 6 - wavePhase * 12, 24 + wavePhase * 14, wavePhase, '#fb7185', (1 - wavePhase) * lifeRatio * 0.65);
      }
    }

    // 12c.3 Hot Potato world overlays (aim telegraph, owner countdown ring, dropped owner tag & recovery tether)
    if (hotPotato && phase !== 'title' && hotPotato.phase === 'playing') {
      const ownerPlayer = players.find((pl) => (pl.id ?? 'p1') === hotPotato.ownerId && !pl.isDead) ?? null;
      const fuseRatio = Math.max(0, Math.min(1, hotPotato.fuseMs / Math.max(1, hotPotato.fuseTotalMs)));
      const isUrgent = fuseRatio < 0.32;
      const accent = isUrgent ? '#ef4444' : '#fb923c';
      const pulse = 0.5 + 0.5 * Math.sin(animTimeMs * (isUrgent ? 0.022 : 0.01));

      // Throw trajectory preview (1-4 cardinal tiles) for local carrier(s)
      if (hotPotato.bombStatus === 'carried' && hotPotato.aimPath.length > 0) {
        ctx.save();
        for (let i = 0; i < hotPotato.aimPath.length; i++) {
          const tile = hotPotato.aimPath[i];
          const isLast = i === hotPotato.aimPath.length - 1;
          const tx = tile.x * TILE_SIZE;
          const ty = tile.y * TILE_SIZE;
          const cx = tx + TILE_SIZE * 0.5;
          const cy = ty + TILE_SIZE * 0.5;

          ctx.fillStyle = isLast
            ? `rgba(251, 146, 60, ${(0.22 + pulse * 0.14).toFixed(3)})`
            : 'rgba(251, 146, 60, 0.12)';
          ctx.fillRect(tx + 4, ty + 4, TILE_SIZE - 8, TILE_SIZE - 8);

          ctx.strokeStyle = isLast ? '#fdba74' : 'rgba(251, 146, 60, 0.55)';
          ctx.lineWidth = isLast ? 2 : 1.25;
          ctx.setLineDash([5, 4]);
          ctx.strokeRect(tx + 5, ty + 5, TILE_SIZE - 10, TILE_SIZE - 10);

          if (isLast) {
            ctx.setLineDash([]);
            ctx.strokeStyle = '#fef08a';
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.arc(cx, cy, 8 + pulse * 2.5, 0, Math.PI * 2);
            ctx.stroke();
            ctx.fillStyle = '#fef08a';
            ctx.beginPath();
            ctx.arc(cx, cy, 2.2, 0, Math.PI * 2);
            ctx.fill();
          } else {
            ctx.setLineDash([]);
            ctx.fillStyle = 'rgba(253, 186, 116, 0.72)';
            ctx.beginPath();
            ctx.arc(cx, cy, 2.5, 0, Math.PI * 2);
            ctx.fill();
          }
        }
        // Subtle blast-range transfer preview cross around the landing tile
        if (hotPotato.aimBlastCells && hotPotato.aimBlastCells.length > 1) {
          const lastTile = hotPotato.aimPath[hotPotato.aimPath.length - 1];
          for (const cell of hotPotato.aimBlastCells) {
            if (lastTile && cell.gx === lastTile.x && cell.gy === lastTile.y) continue;
            const bx = cell.gx * TILE_SIZE;
            const by = cell.gy * TILE_SIZE;
            ctx.fillStyle = `rgba(249, 115, 22, ${(0.08 + pulse * 0.06).toFixed(3)})`;
            ctx.fillRect(bx + 6, by + 6, TILE_SIZE - 12, TILE_SIZE - 12);
            ctx.strokeStyle = 'rgba(253, 186, 116, 0.38)';
            ctx.lineWidth = 1.2;
            ctx.setLineDash([4, 4]);
            ctx.strokeRect(bx + 7, by + 7, TILE_SIZE - 14, TILE_SIZE - 14);
          }
          ctx.setLineDash([]);
        }
        ctx.restore();
      }

      // Flat subtle owner highlight ring (no circular countdown timer arc)
      const anchorX = ownerPlayer ? ownerPlayer.x + ownerPlayer.width * 0.5 : hotPotato.droppedPx;
      const anchorY = ownerPlayer ? ownerPlayer.y + ownerPlayer.height * 0.65 : hotPotato.droppedPy;

      ctx.save();
      const ringR = 21 + pulse * (isUrgent ? 3.5 : 1.5);
      ctx.fillStyle = isUrgent ? 'rgba(239, 68, 68, 0.2)' : 'rgba(251, 146, 60, 0.14)';
      ctx.beginPath();
      ctx.arc(anchorX, anchorY, ringR, 0, Math.PI * 2);
      ctx.fill();

      // Crisp world owner tag
      const labelText = 'PAPA';
      const labelY = anchorY - 56;
      ctx.font = '800 10px ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace';
      const tw = ctx.measureText(labelText).width;
      const bw = tw + 12;
      const bh = 16;
      const bx = anchorX - bw * 0.5;
      const by = labelY - bh * 0.5;

      ctx.fillStyle = isUrgent ? 'rgba(127, 29, 29, 0.92)' : 'rgba(11, 16, 29, 0.9)';
      ctx.strokeStyle = accent;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, bh, 5);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = isUrgent ? '#fecaca' : '#fed7aa';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(labelText, anchorX, labelY + 0.5);
      ctx.restore();
    }

    if (isPlayingVision) {
      for (const existingKey of this.entityVisibilityAlpha.keys()) {
        if (!seenVisKeys.has(existingKey)) {
          this.entityVisibilityAlpha.delete(existingKey);
        }
      }
      this.canvas.dataset.visibleEnemies = String(visibleEnemyCount);
      this.canvas.dataset.visionLevel = String(playerVis.level);
      this.canvas.dataset.visiblePickups = String(visiblePickupCount);
      this.canvas.dataset.visibleBombs = String(visibleBombCount);
      this.canvas.dataset.activeLights = String(dynamicLights.length);
      this.canvas.dataset.accessibleTiles = String(accessInfo?.accessibleCount ?? 0);
      this.canvas.dataset.culledEntities = String(culledEntitiesCount);
    }

    // 13. Floating combat/pickup text (only in accessible tiles near an observer or active light)
    const worldFloaters = floaters.map((fl) => ({
      ...fl,
      x: fl.x + floorOffsetXFor((fl.floorLevel ?? 0) as 0 | 1),
      y: fl.y + floorOffsetYAt((fl.floorLevel ?? 0) as 0 | 1, fl.x, fl.y),
    }));
    const visibleFloaters = isPlayingVision
      ? worldFloaters.filter((fl) => {
          if (
            accessMask &&
            !isTileMaskAccessible(
              accessMask,
              gridW,
              gridH,
              Math.floor(fl.x / TILE_SIZE),
              Math.floor(fl.y / TILE_SIZE)
            )
          ) {
            return false;
          }
          if (strictFog) {
            return (
              computePlayerVisibilityAlpha({
                tiles,
                observers,
                rx: fl.x - 4,
                ry: fl.y - 4,
                rw: 8,
                rh: 8,
              }) > 0.08
            );
          }
          for (const obs of observers) {
            if (Math.hypot(fl.x - obs.x, fl.y - obs.y) <= obs.fadeRadiusPx + 36) return true;
          }
          const { illumination } = computeLightIlluminationAt(fl.x, fl.y, dynamicLights);
          return illumination > 0.2;
        })
      : worldFloaters;
    drawFloaters2D(ctx, visibleFloaters);

    ctx.restore();

    // 14. Subtle biome climate particles in screen space (suppressed over strict Infection darkness, 0 in Ahorro)
    const weatherCount = strictFog && isPlayingVision ? 0 : getBiomeWeatherParticleCount(quality);
    if (weatherCount > 0 && this.viewportW > 0 && this.viewportH > 0) {
      const weatherCfg = getBiomeWeatherConfig(wallTheme);
      ctx.save();
      for (let i = 0; i < weatherCount; i++) {
        const pt = sampleBiomeWeatherParticle(
          i,
          animTimeMs,
          this.viewportW,
          this.viewportH,
          weatherCfg
        );
        const fill = pt.altColor ? weatherCfg.secondaryColor : weatherCfg.color;
        let drewWeatherSprite = false;
        if (weatherCfg.style === 'bubble') {
          drewWeatherSprite = drawVfxBubbleSprite(ctx, pt.x, pt.y, pt.size * 2.55, fill, Math.min(0.85, pt.alpha * 1.35));
        } else if (weatherCfg.style === 'sand') {
          drewWeatherSprite = drawVfxSparkSprite(ctx, pt.x, pt.y, pt.size * 2.2, 0.22, fill, Math.min(0.85, pt.alpha * 1.2));
        } else if (weatherCfg.style === 'ember' || weatherCfg.style === 'firefly' || weatherCfg.style === 'arcane') {
          drewWeatherSprite = drawVfxFlashSprite(ctx, pt.x, pt.y, pt.size * 2.7, fill, Math.min(0.9, pt.alpha * 1.3));
        } else if (weatherCfg.style === 'snow') {
          drewWeatherSprite =
            i % 2 === 0
              ? drawVfxStarSprite(ctx, pt.x, pt.y, pt.size * 2.6, fill, Math.min(0.9, pt.alpha * 1.2))
              : drawVfxEmberSprite(ctx, pt.x, pt.y, pt.size * 2.3, fill, Math.min(0.9, pt.alpha * 1.2));
        } else {
          drewWeatherSprite = drawVfxEmberSprite(ctx, pt.x, pt.y, pt.size * 2.15, fill, Math.min(0.75, pt.alpha * 1.15));
        }
        if (!drewWeatherSprite) {
          ctx.globalAlpha = pt.alpha;
          if (weatherCfg.style === 'bubble') {
            ctx.strokeStyle = fill;
            ctx.lineWidth = 1;
            ctx.beginPath();
            ctx.arc(pt.x, pt.y, pt.size * 0.72, 0, Math.PI * 2);
            ctx.stroke();
          } else if (weatherCfg.style === 'sand') {
            ctx.fillStyle = fill;
            ctx.fillRect(pt.x, pt.y, pt.size * 2.1, Math.max(1.2, pt.size * 0.55));
          } else {
            ctx.fillStyle = fill;
            const half = pt.size * 0.5;
            ctx.fillRect(pt.x - half, pt.y - half, pt.size, pt.size);
          }
        }
      }
      ctx.restore();
    }

    // 15. Battle Royale storm-damage screen-edge vignette when the active observer is outside the safe circle
    if (
      battleRoyale &&
      phase === 'playing' &&
      !primaryViewPlayer.isDead &&
      isPointOutsideSafeCircle(battleRoyale.storm, px, py) &&
      this.viewportW > 0 &&
      this.viewportH > 0
    ) {
      const stormPulse = 0.24 + 0.14 * Math.sin(animTimeMs * 0.0075);
      const outerR = Math.hypot(this.viewportW, this.viewportH) * 0.56;
      const innerR = Math.min(this.viewportW, this.viewportH) * 0.34;
      ctx.save();
      ctx.scale(this.dpr, this.dpr);
      const vig = ctx.createRadialGradient(
        this.viewportW * 0.5,
        this.viewportH * 0.5,
        innerR,
        this.viewportW * 0.5,
        this.viewportH * 0.5,
        outerR
      );
      vig.addColorStop(0, 'rgba(134, 25, 143, 0)');
      vig.addColorStop(1, `rgba(192, 38, 211, ${stormPulse.toFixed(3)})`);
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, this.viewportW, this.viewportH);
      ctx.restore();
    }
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
    lights: readonly DynamicLight2D[],
    isStrictFog = false,
    visBounds?: { minX: number; minY: number; maxX: number; maxY: number } | null
  ): void {
    const pad = TERRAIN_PADDING_PX;
    const minWorldX = -pad;
    const minWorldY = -pad;
    const maxWorldX = worldW + pad;
    const maxWorldY = worldH + pad;
    const maskMinX = visBounds ? Math.max(minWorldX, Math.floor(visBounds.minX)) : minWorldX;
    const maskMinY = visBounds ? Math.max(minWorldY, Math.floor(visBounds.minY)) : minWorldY;
    const maskMaxX = visBounds ? Math.min(maxWorldX, Math.ceil(visBounds.maxX)) : maxWorldX;
    const maskMaxY = visBounds ? Math.min(maxWorldY, Math.ceil(visBounds.maxY)) : maxWorldY;
    const maskW = Math.max(1, maskMaxX - maskMinX);
    const maskH = Math.max(1, maskMaxY - maskMinY);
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
    dCtx.fillStyle = isStrictFog ? 'rgba(0, 0, 0, 1)' : 'rgba(4, 7, 15, 0.74)';
    dCtx.fillRect(0, 0, bufW, bufH);

    dCtx.scale(maskScale, maskScale);
    dCtx.translate(-maskMinX, -maskMinY);
    dCtx.globalCompositeOperation = 'destination-out';

    // 1. Diffused circular, tile-box, or forward-cone visor holes for all active observers intersecting viewport
    for (let i = 0; i < observers.length; i++) {
      const obs = observers[i];
      if (obs.rectBox) {
        const { x: bx, y: by, width: bw, height: bh } = obs.rectBox;
        const f = Math.max(0, obs.rectBox.featherPx ?? 10);
        if (bx + bw + f < maskMinX || bx - f > maskMaxX || by + bh + f < maskMinY || by - f > maskMaxY) {
          continue;
        }
        dCtx.fillStyle = 'rgba(0, 0, 0, 1)';
        dCtx.fillRect(bx, by, bw, bh);
        if (f > 0) {
          const topG = dCtx.createLinearGradient(0, by - f, 0, by);
          topG.addColorStop(0, 'rgba(0, 0, 0, 0)');
          topG.addColorStop(1, 'rgba(0, 0, 0, 1)');
          dCtx.fillStyle = topG;
          dCtx.fillRect(bx, by - f, bw, f);

          const botG = dCtx.createLinearGradient(0, by + bh, 0, by + bh + f);
          botG.addColorStop(0, 'rgba(0, 0, 0, 1)');
          botG.addColorStop(1, 'rgba(0, 0, 0, 0)');
          dCtx.fillStyle = botG;
          dCtx.fillRect(bx, by + bh, bw, f);

          const leftG = dCtx.createLinearGradient(bx - f, 0, bx, 0);
          leftG.addColorStop(0, 'rgba(0, 0, 0, 0)');
          leftG.addColorStop(1, 'rgba(0, 0, 0, 1)');
          dCtx.fillStyle = leftG;
          dCtx.fillRect(bx - f, by, f, bh);

          const rightG = dCtx.createLinearGradient(bx + bw, 0, bx + bw + f, 0);
          rightG.addColorStop(0, 'rgba(0, 0, 0, 1)');
          rightG.addColorStop(1, 'rgba(0, 0, 0, 0)');
          dCtx.fillStyle = rightG;
          dCtx.fillRect(bx + bw, by, f, bh);

          const corners: ReadonlyArray<[number, number, number, number]> = [
            [bx, by, bx - f, by - f],
            [bx + bw, by, bx + bw, by - f],
            [bx, by + bh, bx - f, by + bh],
            [bx + bw, by + bh, bx + bw, by + bh],
          ];
          for (let c = 0; c < corners.length; c++) {
            const [cx, cy, rx0, ry0] = corners[c];
            const cg = dCtx.createRadialGradient(cx, cy, 0, cx, cy, f);
            cg.addColorStop(0, 'rgba(0, 0, 0, 1)');
            cg.addColorStop(1, 'rgba(0, 0, 0, 0)');
            dCtx.fillStyle = cg;
            dCtx.fillRect(rx0, ry0, f, f);
          }
        }
        continue;
      }
      const outerR = obs.fadeRadiusPx;
      if (outerR <= 0) continue;
      if (
        obs.x + outerR < maskMinX ||
        obs.x - outerR > maskMaxX ||
        obs.y + outerR < maskMinY ||
        obs.y - outerR > maskMaxY
      ) {
        continue;
      }
      if (
        typeof obs.facingAngle === 'number' &&
        typeof obs.halfAngleRad === 'number' &&
        obs.halfAngleRad < Math.PI - 0.01
      ) {
        const selfR = isStrictFog ? 25 : 26;
        const selfGrad = dCtx.createRadialGradient(obs.x, obs.y, 10, obs.x, obs.y, selfR);
        selfGrad.addColorStop(0, 'rgba(0, 0, 0, 1)');
        selfGrad.addColorStop(0.55, 'rgba(0, 0, 0, 0.92)');
        selfGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        dCtx.fillStyle = selfGrad;
        dCtx.beginPath();
        dCtx.arc(obs.x, obs.y, selfR, 0, Math.PI * 2);
        dCtx.fill();

        const coneGrad = dCtx.createRadialGradient(obs.x, obs.y, 6, obs.x, obs.y, outerR);
        coneGrad.addColorStop(0, 'rgba(0, 0, 0, 1)');
        coneGrad.addColorStop(0.55, 'rgba(0, 0, 0, 0.92)');
        coneGrad.addColorStop(0.84, 'rgba(0, 0, 0, 0.45)');
        coneGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        dCtx.fillStyle = coneGrad;
        dCtx.beginPath();
        dCtx.moveTo(obs.x, obs.y);
        dCtx.arc(obs.x, obs.y, outerR, obs.facingAngle - obs.halfAngleRad, obs.facingAngle + obs.halfAngleRad);
        dCtx.closePath();
        dCtx.fill();
        continue;
      }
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
      if (
        light.x + light.radiusPx < maskMinX ||
        light.x - light.radiusPx > maskMaxX ||
        light.y + light.radiusPx < maskMinY ||
        light.y - light.radiusPx > maskMaxY
      ) {
        continue;
      }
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

    // Composite seamless darkness + diffused visors + dynamic light cutouts over visible region
    const prevSmooth = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(this.darknessCanvas, maskMinX, maskMinY, maskW, maskH);
    ctx.imageSmoothingEnabled = prevSmooth;
  }

  private resolveAccessibleMask(
    tiles: readonly (readonly TileType[])[],
    observers: readonly VisionObserver[],
    gridRevision: number,
    gridW: number,
    gridH: number,
    voidMask?: boolean[][],
    floorSprites?: (AnyFloorTileKey | null)[][],
    platformOverlays?: (OrthoTileKey | null)[][]
  ): { mask: Uint8Array; accessibleCount: number } {
    const total = gridW * gridH;
    const obsKey = computeObserverTileKey(observers);
    if (
      this.cachedAccessRevision === gridRevision &&
      this.cachedAccessGridW === gridW &&
      this.cachedAccessGridH === gridH &&
      this.cachedAccessObsKey === obsKey &&
      this.cachedAccessVoidRef === voidMask &&
      this.accessibleMaskBuf.length >= total
    ) {
      return {
        mask: this.accessibleMaskBuf.subarray(0, total),
        accessibleCount: this.cachedAccessCount,
      };
    }

    if (this.accessibleMaskBuf.length < total) {
      this.accessibleMaskBuf = new Uint8Array(total);
    }
    if (this.accessibleQueueBuf.length < total) {
      this.accessibleQueueBuf = new Int32Array(total);
    }

    const res = computeAccessibleTileMask(tiles, observers, {
      voidMask,
      isVoidBridged:
        floorSprites || platformOverlays
          ? (gx, gy) =>
              isBridgeFloorKey(floorSprites?.[gy]?.[gx] ?? null) ||
              isBridgeFloorKey(platformOverlays?.[gy]?.[gx] ?? null)
          : undefined,
      outMask: this.accessibleMaskBuf,
      queueBuf: this.accessibleQueueBuf,
    });
    this.cachedAccessRevision = gridRevision;
    this.cachedAccessGridW = gridW;
    this.cachedAccessGridH = gridH;
    this.cachedAccessObsKey = obsKey;
    this.cachedAccessVoidRef = voidMask;
    this.cachedAccessCount = res.accessibleCount;
    return { mask: res.mask, accessibleCount: res.accessibleCount };
  }

  private renderUnreachableBlackMask(
    ctx: CanvasRenderingContext2D,
    mask: Uint8Array,
    gridW: number,
    gridH: number,
    worldW: number,
    worldH: number,
    visBounds?: { minX: number; minY: number; maxX: number; maxY: number } | null
  ): void {
    ctx.save();
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#000000';
    ctx.beginPath();

    const startGy = visBounds ? Math.max(0, Math.floor(visBounds.minY / TILE_SIZE)) : 0;
    const endGy = visBounds ? Math.min(gridH - 1, Math.floor(visBounds.maxY / TILE_SIZE)) : gridH - 1;
    const startGx = visBounds ? Math.max(0, Math.floor(visBounds.minX / TILE_SIZE)) : 0;
    const endGx = visBounds ? Math.min(gridW - 1, Math.floor(visBounds.maxX / TILE_SIZE)) : gridW - 1;

    // 1. Interior & perimeter tiles sealed behind walls/blocks inside viewport
    for (let gy = startGy; gy <= endGy; gy++) {
      const rowOffset = gy * gridW;
      const py = gy * TILE_SIZE;
      let runStart = -1;
      for (let gx = startGx; gx <= endGx; gx++) {
        if (mask[rowOffset + gx] === 0) {
          if (runStart < 0) runStart = gx;
        } else if (runStart >= 0) {
          ctx.rect(runStart * TILE_SIZE, py, (gx - runStart) * TILE_SIZE, TILE_SIZE);
          runStart = -1;
        }
      }
      if (runStart >= 0) {
        ctx.rect(runStart * TILE_SIZE, py, (endGx + 1 - runStart) * TILE_SIZE, TILE_SIZE);
      }
    }

    // 2. Cover the outer terrain apron outside [0..worldW, 0..worldH] cleanly with pitch black
    const pad = TERRAIN_PADDING_PX + 16;
    ctx.rect(-pad, -pad, worldW + pad * 2, pad);
    ctx.rect(-pad, worldH, worldW + pad * 2, pad);
    ctx.rect(-pad, 0, pad, worldH);
    ctx.rect(worldW, 0, pad, worldH);

    ctx.fill();
    ctx.restore();
  }
}
