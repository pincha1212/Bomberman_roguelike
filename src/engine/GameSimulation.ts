import { createRng, generateArcadeStage } from '../game/dungeon';
import {
  CLASSIC_ARENA_PALETTE,
  MOUNT_DEFS,
  POWERUP_META,
  applyPowerupToPlayer,
  getEffectivePlayerStats,
  getWorldBiomeForLevel,
} from '../game/powerups';
import {
  BOSS_CONFIG,
  ENEMY_BASE_STATS,
  ENEMY_BEHAVIOR_PARAMS,
  buildCollapseRingTiles,
  canOccupyRect,
  canOccupyTile,
  chooseEnemyDirection,
  computeExplosionCells,
  findGeyserBombRandomLandingTile,
  findMountJumpLandingTile,
  findSafeCenterTile,
  findThrowLandingTile,
  findTrampolineLandingTile,
  formatRunDuration,
  getBossPhase,
  getEnemyBiomeProfile,
  initMapCollapse,
  isBossStage,
  movePlayerWithCornerAssist,
  pickEnemyBehavior,
} from '../game/rules';
import {
  BombEntity,
  BossEntity,
  CameraMode,
  CapabilityId,
  Direction,
  EnemyEntity,
  ExplosionEntity,
  FloatingText,
  GamePhase,
  GameSummary,
  GridPoint,
  HudSnapshot,
  ItemPickup,
  MapCollapseState,
  MountId,
  PlayerState,
  PowerupId,
  QualityLevel,
  TILE_SIZE,
  TileType,
  TrampolineEntity,
  WallThemeId,
} from '../game/types';
import { audioController } from './audioController';
import { CanvasGameRenderer } from './CanvasGameRenderer';
import { getDestructibleParticleColor } from './sprites2d';

const STORAGE_BEST_LEVEL = 'bombermanBestLevelV10';
const STORAGE_BEST_SCORE = 'bombermanBestScoreV10';
const STORAGE_SAVED_GAME = 'bombermanArcadeSaveV10';
const STORAGE_QUALITY = 'bombermanQualityV63';

interface SavedArcadePayload {
  seed: string;
  level: number;
  score: number;
  kills: number;
  blocksBroken: number;
  elapsedMs: number;
  player: {
    maxBombs: number;
    bombRange: number;
    speed: number;
    health: number;
    maxHealth: number;
    hasShield: boolean;
    mount: MountId | null;
    capabilities: CapabilityId[];
  };
}

export interface ToastNotice {
  icon: string;
  name: string;
  desc: string;
  color: string;
  powerupId?: PowerupId;
}

export interface SimulationCallbacks {
  onHudChange: (snapshot: HudSnapshot) => void;
  onToast: (toast: ToastNotice) => void;
  onGameFinished: (summary: GameSummary) => void;
  onToggleInfoShortcut?: () => void;
}

const OPPOSITE_DIR: Record<Direction, Direction> = {
  up: 'down',
  down: 'up',
  left: 'right',
  right: 'left',
};

const DIR_VECTOR: Record<Direction, { dx: number; dy: number }> = {
  up: { dx: 0, dy: -1 },
  down: { dx: 0, dy: 1 },
  left: { dx: -1, dy: 0 },
  right: { dx: 1, dy: 0 },
};

export class GameSimulation {
  private mountEl: HTMLElement;
  private callbacks: SimulationCallbacks;
  private renderer: CanvasGameRenderer;

  private lastFrameMs = 0;
  private animTimeMs = 0;
  private hudThrottleMs = 0;
  private lastHudHash = '';
  private cameraMode: CameraMode = 'tactical';

  private phase: GamePhase = 'title';
  private quality: QualityLevel = 'medium';
  private seed = 'boot';
  private level = 1;
  private score = 0;
  private bestScore = 0;
  private bestLevel = 0;
  private kills = 0;
  private blocksBroken = 0;
  private elapsedMs = 0;
  private currentIsBoss = false;

  private tiles: TileType[][] = [];
  private dirtTiles: boolean[][] = [];
  private gridRevision = 0;
  private mapVisualSalt = 0;
  private wallTheme: WallThemeId = 'stone';
  private lastAnnouncedWorldIndex = 0;
  private collapse: MapCollapseState = initMapCollapse(false);

  private player: PlayerState;

  private bombs: BombEntity[] = [];
  private explosions: ExplosionEntity[] = [];
  private items: ItemPickup[] = [];
  private enemies: EnemyEntity[] = [];
  private boss: BossEntity | null = null;
  private floaters: FloatingText[] = [];
  private trampolines: TrampolineEntity[] = [];
  private nextIdCounter = 1;

  private hitstopMs = 0;
  private shakeTrauma = 0;

  private keysPressed = new Set<string>();
  private dirOrder: Direction[] = [];
  private touchVector = { x: 0, y: 0 };
  private keyDownBound: (e: KeyboardEvent) => void;
  private keyUpBound: (e: KeyboardEvent) => void;
  private blurBound: () => void;
  private visibilityBound: () => void;

  private deathCooldownMs = 0;
  private stageClearTimerMs = 0;
  private pendingDeathCause = '';

  constructor(mountEl: HTMLElement, callbacks: SimulationCallbacks) {
    this.mountEl = mountEl;
    this.callbacks = callbacks;
    this.renderer = new CanvasGameRenderer(mountEl);

    this.loadPersistentMeta();
    this.player = this.createInitialPlayer();

    this.keyDownBound = this.handleKeyDown.bind(this);
    this.keyUpBound = this.handleKeyUp.bind(this);
    this.blurBound = this.clearAllInputs.bind(this);
    this.visibilityBound = () => {
      if (document.hidden) this.clearAllInputs();
    };
  }

  private createInitialPlayer(): PlayerState {
    return {
      x: TILE_SIZE + 8,
      y: TILE_SIZE + 8,
      width: 32,
      height: 32,
      dir: 'down',
      isMoving: false,
      walkCycle: 0,
      speed: 2.8,
      maxBombs: 1,
      bombRange: 1,
      health: 3,
      maxHealth: 3,
      hasShield: false,
      mount: null,
      capabilities: [],
      dashEnergy: 100,
      maxDashEnergy: 100,
      isDashing: false,
      dashTimerMs: 0,
      isJumping: false,
      jumpProgress: 0,
      jumpDurationMs: 240,
      jumpStartPx: TILE_SIZE + 8,
      jumpStartPy: TILE_SIZE + 8,
      jumpTargetPx: TILE_SIZE + 8,
      jumpTargetPy: TILE_SIZE + 8,
      dashGhostTrails: [],
      isInvincible: false,
      invincibleTimerMs: 0,
      hitFlashMs: 0,
      squashX: 1,
      squashY: 1,
      carryingBombId: null,
      godMode: false,
    };
  }

  private loadPersistentMeta(): void {
    try {
      this.bestLevel = Math.max(0, Number(localStorage.getItem(STORAGE_BEST_LEVEL) || 0));
      this.bestScore = Math.max(0, Number(localStorage.getItem(STORAGE_BEST_SCORE) || 0));
      const savedQuality = localStorage.getItem(STORAGE_QUALITY) as QualityLevel | null;
      if (savedQuality === 'low' || savedQuality === 'medium' || savedQuality === 'high') {
        this.quality = savedQuality;
      }
    } catch {
      // ignore localStorage access failures
    }
  }

  public mount(): void {
    window.addEventListener('keydown', this.keyDownBound);
    window.addEventListener('keyup', this.keyUpBound);
    window.addEventListener('blur', this.blurBound);
    document.addEventListener('visibilitychange', this.visibilityBound);

    this.startTitleShowcase();
    this.lastFrameMs = performance.now();
    this.loop(this.lastFrameMs);
  }

  public unmount(): void {
    this.renderer.cancelScheduledFrame();
    this.renderer.dispose();
    window.removeEventListener('keydown', this.keyDownBound);
    window.removeEventListener('keyup', this.keyUpBound);
    window.removeEventListener('blur', this.blurBound);
    document.removeEventListener('visibilitychange', this.visibilityBound);
  }

  public getPhase(): GamePhase {
    return this.phase;
  }

  public getQuality(): QualityLevel {
    return this.quality;
  }

  public setQuality(quality: QualityLevel): void {
    this.quality = quality;
    try {
      localStorage.setItem(STORAGE_QUALITY, quality);
    } catch {
      // ignore
    }
    this.emitHud(true);
  }

  public hasSavedGame(): boolean {
    try {
      return Boolean(localStorage.getItem(STORAGE_SAVED_GAME));
    } catch {
      return false;
    }
  }

  public startTitleShowcase(): void {
    this.phase = 'title';
    this.clearAllInputs();
    this.level = 1;
    this.currentIsBoss = false;
    this.player = this.createInitialPlayer();
    this.loadLevel(1, 'showcase-classic-01');
    this.emitHud(true);
  }

  public startNewGame(): void {
    this.clearAllInputs();
    this.clearSavedGame();

    this.seed = `${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
    this.level = 1;
    this.score = 0;
    this.kills = 0;
    this.blocksBroken = 0;
    this.elapsedMs = 0;
    this.lastAnnouncedWorldIndex = 0;
    this.player = this.createInitialPlayer();
    this.deathCooldownMs = 0;
    this.pendingDeathCause = '';

    this.phase = 'playing';
    this.loadLevel(1, this.seed);
    audioController.onGameStart();
    audioController.playSfx('click');
    this.saveGame();
    this.emitHud(true);
    this.mountEl.focus();
  }

  public resumeSavedGame(): boolean {
    try {
      const raw = localStorage.getItem(STORAGE_SAVED_GAME);
      if (!raw) return false;
      const saved = JSON.parse(raw) as SavedArcadePayload;
      if (!saved || typeof saved.level !== 'number') return false;

      this.clearAllInputs();
      this.seed = saved.seed || String(Date.now());
      this.level = Math.max(1, saved.level);
      this.score = Math.max(0, saved.score || 0);
      this.kills = Math.max(0, saved.kills || 0);
      this.blocksBroken = Math.max(0, saved.blocksBroken || 0);
      this.elapsedMs = Math.max(0, saved.elapsedMs || 0);

      this.player = this.createInitialPlayer();
      this.player.maxBombs = saved.player.maxBombs;
      this.player.bombRange = saved.player.bombRange;
      this.player.speed = saved.player.speed;
      this.player.health = Math.max(1, saved.player.health);
      this.player.maxHealth = saved.player.maxHealth;
      this.player.hasShield = saved.player.hasShield;
      const savedMount = saved.player.mount as string | null;
      this.player.mount =
        savedMount === 'beast' || savedMount === 'dino' || savedMount === 'louie'
          ? 'beast'
          : null;
      this.player.capabilities = Array.isArray(saved.player.capabilities) ? saved.player.capabilities : [];

      this.loadLevel(this.level, this.seed);
      this.phase = 'playing';
      audioController.onGameStart();
      audioController.playSfx('click');
      this.emitHud(true);
      this.mountEl.focus();
      return true;
    } catch {
      return false;
    }
  }

  public hardResetAll(): void {
    try {
      localStorage.removeItem(STORAGE_SAVED_GAME);
    } catch {
      // ignore
    }
    this.startNewGame();
  }

  public pause(): void {
    if (this.phase !== 'playing') return;
    this.clearAllInputs();
    this.phase = 'paused';
    audioController.onPause();
    audioController.playSfx('click');
    this.emitHud(true);
  }

  public resume(): void {
    if (this.phase !== 'paused') return;
    this.clearAllInputs();
    this.phase = 'playing';
    audioController.onResume();
    audioController.playSfx('click');
    this.emitHud(true);
    this.mountEl.focus();
  }

  public togglePause(): void {
    if (this.phase === 'playing') this.pause();
    else if (this.phase === 'paused') this.resume();
  }

  public returnToTitle(): void {
    this.clearAllInputs();
    audioController.onGameOver();
    this.startTitleShowcase();
  }

  public toggleCameraMode(): CameraMode {
    this.cameraMode = this.cameraMode === 'tactical' ? 'action' : 'tactical';
    audioController.playSfx('click');
    this.callbacks.onToast({
      icon: '🎥',
      name: this.cameraMode === 'tactical' ? 'CÁMARA TABLERO' : 'CÁMARA ZOOM 2D',
      desc: this.cameraMode === 'tactical' ? 'Vista panorámica completa del tablero.' : 'Seguimiento cercano sobre tu Bomberman.',
      color: '#38bdf8',
    });
    this.emitHud(true);
    return this.cameraMode;
  }

  public toggleGodMode(): boolean {
    this.player.godMode = !this.player.godMode;
    audioController.playSfx('click');
    this.emitHud(true);
    return this.player.godMode;
  }

  public setTouchVector(x: number, y: number): void {
    this.touchVector.x = Math.max(-1, Math.min(1, x));
    this.touchVector.y = Math.max(-1, Math.min(1, y));
  }

  public triggerPrimaryAction(): void {
    if (this.phase !== 'playing' || this.deathCooldownMs > 0 || this.player.isJumping) return;

    // 1. Throw carried bomb if carrying one
    if (this.player.carryingBombId) {
      const carried = this.bombs.find((b) => b.id === this.player.carryingBombId);
      if (carried) {
        this.player.carryingBombId = null;
        const vec = DIR_VECTOR[this.player.dir];
        const canThrow = this.player.capabilities.includes('THROW');
        if (canThrow) {
          const dest = findThrowLandingTile(this.tiles, this.bombs, carried.gx, carried.gy, vec.dx, vec.dy, 3);
          carried.state = 'THROWN';
          carried.startPx = this.player.x + this.player.width / 2;
          carried.startPy = this.player.y + this.player.height / 2;
          carried.targetGx = dest.x;
          carried.targetGy = dest.y;
          carried.arcProgress = 0;
          carried.arcDurationMs = 300;
          audioController.playSfx('dash');
        } else {
          const pgx = Math.floor((this.player.x + this.player.width / 2) / TILE_SIZE);
          const pgy = Math.floor((this.player.y + this.player.height / 2) / TILE_SIZE);
          carried.gx = pgx;
          carried.gy = pgy;
          carried.px = (pgx + 0.5) * TILE_SIZE;
          carried.py = (pgy + 0.5) * TILE_SIZE;
          carried.state = 'IDLE';
          carried.passThroughOwners = ['player'];
          audioController.playSfx('bomb');
          const geyser = this.trampolines.find((t) => t.gx === pgx && t.gy === pgy);
          if (geyser) {
            this.launchBombFromGeyser(carried, geyser);
          }
        }
        this.emitHud(true);
        return;
      }
      this.player.carryingBombId = null;
    }

    // 2. Grab bomb in current or facing tile if GRAB capability is active
    const pgx = Math.floor((this.player.x + this.player.width / 2) / TILE_SIZE);
    const pgy = Math.floor((this.player.y + this.player.height / 2) / TILE_SIZE);
    const facing = DIR_VECTOR[this.player.dir];

    if (this.player.capabilities.includes('GRAB')) {
      const targetBomb = this.bombs.find(
        (b) =>
          b.state === 'IDLE' &&
          ((b.gx === pgx && b.gy === pgy) || (b.gx === pgx + facing.dx && b.gy === pgy + facing.dy))
      );
      if (targetBomb) {
        targetBomb.state = 'CARRIED';
        this.player.carryingBombId = targetBomb.id;
        audioController.playSfx('pickup');
        this.emitHud(true);
        return;
      }
    }

    // 3. Otherwise place a new classic bomb with effective range (x3 when mounted!)
    const effective = getEffectivePlayerStats(this.player);
    this.placeBomb(pgx, pgy, 'player', effective.bombRange);
  }

  public triggerDash(): void {
    if (this.phase !== 'playing' || this.deathCooldownMs > 0) return;
    if (this.player.dashEnergy < this.player.maxDashEnergy || this.player.isDashing || this.player.isJumping) return;

    // Mounted on a Beast: Dash becomes an airborne Salto/Jump over bombs, blocks, and flames!
    if (this.player.mount) {
      const p = this.player;
      const curGx = Math.floor((p.x + p.width / 2) / TILE_SIZE);
      const curGy = Math.floor((p.y + p.height / 2) / TILE_SIZE);
      const vec = DIR_VECTOR[p.dir];
      const dest = findMountJumpLandingTile(this.tiles, this.bombs, curGx, curGy, vec.dx, vec.dy, 3);
      if (dest.x === curGx && dest.y === curGy) {
        // Check if blocked immediately by border/wall; short vertical hop in place to dodge explosion timing
        p.dashEnergy = 0;
        p.isJumping = true;
        p.jumpProgress = 0;
        p.jumpDurationMs = 240;
        p.jumpStartPx = p.x;
        p.jumpStartPy = p.y;
        p.jumpTargetPx = p.x;
        p.jumpTargetPy = p.y;
      } else {
        p.dashEnergy = 0;
        p.isJumping = true;
        p.jumpProgress = 0;
        p.jumpDurationMs = 240;
        p.jumpStartPx = p.x;
        p.jumpStartPy = p.y;
        p.jumpTargetPx = dest.x * TILE_SIZE + (TILE_SIZE - p.width) / 2;
        p.jumpTargetPy = dest.y * TILE_SIZE + (TILE_SIZE - p.height) / 2;
      }
      p.squashX = 0.84;
      p.squashY = 1.24;
      audioController.playSfx('dash');
      this.renderer.spawnBurstPx(
        p.x + p.width / 2,
        p.y + p.height / 2,
        MOUNT_DEFS[p.mount].bodyColor,
        12,
        0.9
      );
      this.emitHud(true);
      return;
    }

    // Classic on-foot burst dash
    this.player.dashEnergy = 0;
    this.player.isDashing = true;
    this.player.dashTimerMs = 155;
    this.player.isInvincible = true;
    this.player.invincibleTimerMs = Math.max(this.player.invincibleTimerMs, 210);
    this.player.squashX = 1.24;
    this.player.squashY = 0.8;
    audioController.playSfx('dash');
    this.renderer.spawnBurstPx(
      this.player.x + this.player.width / 2,
      this.player.y + this.player.height / 2,
      '#38bdf8',
      10,
      0.85
    );
    this.emitHud(true);
  }

  private advanceToNextLevel(): void {
    this.clearAllInputs();
    const stageClearBonus = 200 + this.level * 50;
    this.addScore(stageClearBonus);
    audioController.playSfx('reward');

    const clearedLevel = this.level;
    this.level += 1;
    this.loadLevel(this.level, this.seed);
    this.phase = 'playing';
    this.saveGame();
    this.callbacks.onToast({
      icon: '★',
      name: `NIVEL ${String(clearedLevel).padStart(2, '0')} SUPERADO`,
      desc: `+${stageClearBonus} PTS · Entrando al Nivel ${String(this.level).padStart(2, '0')}`,
      color: '#facc15',
    });
    this.emitHud(true);
    this.mountEl.focus();
  }

  private loadLevel(level: number, seed: string): void {
    this.currentIsBoss = isBossStage(level);
    const stageRng = createRng(`${seed}|level:${level}`);
    const biome = getWorldBiomeForLevel(level);

    const generated = generateArcadeStage({
      seed,
      level,
      isBoss: this.currentIsBoss,
    });

    this.tiles = generated.tiles;
    this.dirtTiles = generated.tiles.map((row) => row.map(() => false));
    this.gridRevision += 1;
    this.mapVisualSalt = generated.destructibleVariant;
    this.wallTheme = generated.wallTheme;
    this.renderer.invalidateTerrain();

    // Place player cleanly at spawn (preserve equipped mount across stages!)
    this.player.x = generated.playerSpawn.x * TILE_SIZE + (TILE_SIZE - this.player.width) / 2;
    this.player.y = generated.playerSpawn.y * TILE_SIZE + (TILE_SIZE - this.player.height) / 2;
    this.player.dir = 'down';
    this.player.isMoving = false;
    this.player.isDashing = false;
    this.player.isJumping = false;
    this.player.jumpProgress = 0;
    this.player.dashEnergy = this.player.maxDashEnergy;
    this.player.carryingBombId = null;
    this.player.dashGhostTrails = [];

    this.bombs = [];
    this.explosions = [];
    this.floaters = [];
    this.renderer.clearParticles();

    this.items = generated.itemSpawns.map((sp) => ({
      id: `item_${this.nextIdCounter++}`,
      gx: sp.gx,
      gy: sp.gy,
      powerupId: sp.powerupId,
      bobPhase: Math.random() * Math.PI * 2,
    }));

    this.trampolines = (generated.trampolines || []).map((t, idx) => ({
      id: `trampoline_${level}_${idx}_${this.nextIdCounter++}`,
      gx: t.gx,
      gy: t.gy,
      phase: 'normal',
      phaseTimerMs: 0,
    }));

    // Spawn biome enemies with authentic spritesheets and distinct mechanics.
    const enemySpeedScale = 1 + (level - 1) * 0.028;
    this.enemies = generated.enemySpawns.map((sp, idx) => {
      const base = ENEMY_BASE_STATS[sp.type];
      const profile = getEnemyBiomeProfile(sp.type, generated.wallTheme);
      const behavior =
        sp.type === 'DEATH_ECHO'
          ? 'evasive'
          : pickEnemyBehavior(level, stageRng.next());
      const behaviorParams = ENEMY_BEHAVIOR_PARAMS[behavior];
      const size = 30;

      return {
        id: `enemy_${level}_${idx}_${this.nextIdCounter++}`,
        type: sp.type,
        variantTheme: generated.wallTheme,
        behavior,
        name: profile.name,
        x: sp.gx * TILE_SIZE + (TILE_SIZE - size) / 2,
        y: sp.gy * TILE_SIZE + (TILE_SIZE - size) / 2,
        width: size,
        height: size,
        dir: (['up', 'down', 'left', 'right'] as Direction[])[idx % 4],
        speed: base.speed * behaviorParams.speedMult * enemySpeedScale,
        hp: base.hp,
        maxHp: base.hp,
        canFly: base.canFly,
        turnCommitMs: 0,
        hitFlashMs: 0,
        stunTimerMs: 0,
        koTimerMs: 0,
        dying: false,
        recentTiles: [],
        actionCooldownMs: 1400 + idx * 550,
        enraged: false,
      };
    });

    // Spawn Biome Boss every 4th level
    if (this.currentIsBoss) {
      const cycleBonus = Math.max(0, Math.floor((level - 1) / 20)) * 4;
      const hp = biome.bossHpBase + cycleBonus;
      const centerPx = Math.floor(generated.width / 2) * TILE_SIZE;
      const centerPy = Math.floor(generated.height / 2) * TILE_SIZE;
      const bossName = `${biome.bossName} · Nv.${level}`;
      this.boss = {
        id: `boss_${level}`,
        bossType: biome.bossType,
        name: bossName,
        x: centerPx - 4,
        y: centerPy - 4,
        width: 56,
        height: 56,
        hp,
        maxHp: hp,
        trailingHp: hp,
        phase: 1,
        dir: 'down',
        speed: 1.45 + Math.min(0.65, biome.worldIndex * 0.08 + cycleBonus * 0.03),
        hitFlashMs: 0,
        defeated: false,
        koTimerMs: 0,
        aiState: 'stalk',
        aiStateTimerMs: 1850,
        abilityCooldownMs: 3600,
        summonCount: 0,
        pendingFrostMs: 0,
        walkCycle: 0,
        stridePhase: 0,
        isMoving: false,
        stepDustCooldownMs: 0,
        lungeDirX: 0,
        lungeDirY: 1,
        twitchTimerMs: 360,
        twitchAngle: 0,
        squashX: 1,
        squashY: 1,
        patrolTarget: null,
      };
      if (this.phase !== 'title') {
        audioController.playSfx('bossRoar');
        this.callbacks.onToast({
          icon: '♛',
          name: biome.bossTitle,
          desc: biome.bossDesc,
          color: biome.accentColor,
        });
      }
      this.lastAnnouncedWorldIndex = biome.worldIndex;
    } else {
      this.boss = null;
      if (this.phase === 'playing' && biome.worldIndex !== this.lastAnnouncedWorldIndex) {
        this.lastAnnouncedWorldIndex = biome.worldIndex;
        this.callbacks.onToast({
          icon: `M${biome.worldIndex}`,
          name: `MUNDO 0${biome.worldIndex} · ${biome.name.toUpperCase()}`,
          desc: `Niveles ${String((biome.worldIndex - 1) * 4 + 1).padStart(2, '0')}–${String(biome.worldIndex * 4).padStart(2, '0')} · Jefe: ${biome.bossName}`,
          color: biome.accentColor,
        });
      }
    }

    this.stageClearTimerMs = 0;
    this.collapse = initMapCollapse(this.currentIsBoss);
    this.updateCamera();
  }

  private keyCodeToDir(code: string): Direction | null {
    switch (code) {
      case 'ArrowLeft':
      case 'KeyA':
        return 'left';
      case 'ArrowRight':
      case 'KeyD':
        return 'right';
      case 'ArrowUp':
      case 'KeyW':
        return 'up';
      case 'ArrowDown':
      case 'KeyS':
        return 'down';
      default:
        return null;
    }
  }

  private isDirHeld(dir: Direction): boolean {
    switch (dir) {
      case 'left':
        return this.keysPressed.has('ArrowLeft') || this.keysPressed.has('KeyA');
      case 'right':
        return this.keysPressed.has('ArrowRight') || this.keysPressed.has('KeyD');
      case 'up':
        return this.keysPressed.has('ArrowUp') || this.keysPressed.has('KeyW');
      case 'down':
        return this.keysPressed.has('ArrowDown') || this.keysPressed.has('KeyS');
    }
  }

  private clearAllInputs(): void {
    this.keysPressed.clear();
    this.dirOrder = [];
    this.touchVector.x = 0;
    this.touchVector.y = 0;
  }

  private handleKeyDown(e: KeyboardEvent): void {
    const code = e.code;

    const target = e.target as HTMLElement | null;
    const isInputTarget =
      target && (target.tagName === 'INPUT' || target.tagName === 'SELECT' || target.tagName === 'TEXTAREA');

    if (this.phase === 'title') {
      if ((code === 'Enter' || code === 'Space') && !isInputTarget) {
        const active = document.activeElement as HTMLElement | null;
        if (!active || active === document.body || active.dataset.start === 'true') {
          e.preventDefault();
          this.startNewGame();
        }
      }
      return;
    }

    if (code === 'KeyM' && !isInputTarget) {
      e.preventDefault();
      audioController.toggleMute();
      this.emitHud(true);
      return;
    }

    if (code === 'KeyI' && !isInputTarget && this.phase === 'playing') {
      e.preventDefault();
      this.callbacks.onToggleInfoShortcut?.();
      return;
    }

    if (code === 'Escape' || code === 'KeyP') {
      if (this.phase === 'playing' || this.phase === 'paused') {
        e.preventDefault();
        this.togglePause();
        return;
      }
    }

    if (this.phase !== 'playing') return;

    if (
      ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(code)
    ) {
      e.preventDefault();
    }

    const wasDown = this.keysPressed.has(code);
    this.keysPressed.add(code);

    const mappedDir = this.keyCodeToDir(code);
    if (mappedDir && !wasDown) {
      this.dirOrder = this.dirOrder.filter((d) => d !== mappedDir);
      this.dirOrder.push(mappedDir);
    }

    if (!wasDown) {
      if (code === 'Space' || code === 'KeyZ') {
        this.triggerPrimaryAction();
      } else if (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'KeyX') {
        this.triggerDash();
      } else if (code === 'KeyC' && !isInputTarget) {
        this.toggleCameraMode();
      }
    }
  }

  private handleKeyUp(e: KeyboardEvent): void {
    this.keysPressed.delete(e.code);
    const mappedDir = this.keyCodeToDir(e.code);
    if (mappedDir && !this.isDirHeld(mappedDir)) {
      this.dirOrder = this.dirOrder.filter((d) => d !== mappedDir);
    }
  }

  private loop = (nowMs: number): void => {
    const rawDtSec = Math.min(0.05, Math.max(0.001, (nowMs - this.lastFrameMs) / 1000));
    this.lastFrameMs = nowMs;
    const dtMs = rawDtSec * 1000;
    this.animTimeMs += dtMs;

    if (this.phase === 'title') {
      this.updateTitleShowcase(dtMs, rawDtSec);
    } else if (this.phase === 'playing') {
      this.updateSimulation(dtMs, rawDtSec);
    }

    this.renderFrame(rawDtSec);
    this.renderer.scheduleNextFrame(this.loop);
  };

  private updateTitleShowcase(dtMs: number, dtSec: number): void {
    this.updateEnemies(dtMs, dtSec);
    this.updateCamera();
  }

  private updateSimulation(dtMs: number, dtSec: number): void {
    if (this.deathCooldownMs > 0) {
      this.deathCooldownMs -= dtMs;
      this.shakeTrauma = Math.max(0, this.shakeTrauma - dtSec * 1.9);
      this.updateFloaters(dtMs);
      if (this.deathCooldownMs <= 0) {
        this.finalizeGameOver();
      }
      return;
    }

    if (this.stageClearTimerMs > 0) {
      this.stageClearTimerMs -= dtMs;
      this.shakeTrauma = Math.max(0, this.shakeTrauma - dtSec * 2.2);
      this.updateFloaters(dtMs);
      this.updateExplosions(dtMs);
      this.updateEnemies(dtMs, dtSec);
      this.updateBoss(dtMs, dtSec);
      if (this.stageClearTimerMs <= 0) {
        this.advanceToNextLevel();
      }
      return;
    }

    this.elapsedMs += dtMs;
    this.updateFloaters(dtMs);
    this.shakeTrauma = Math.max(0, this.shakeTrauma - dtSec * 2.2);

    if (this.hitstopMs > 0) {
      this.hitstopMs = Math.max(0, this.hitstopMs - dtMs);
      this.player.hitFlashMs = Math.max(0, this.player.hitFlashMs - dtMs);
      return;
    }

    this.updatePlayer(dtMs, dtSec);
    this.updateTrampolines(dtMs);
    this.updateBombs(dtMs, dtSec);
    this.updateExplosions(dtMs);
    this.updateEnemies(dtMs, dtSec);
    this.updateBoss(dtMs, dtSec);
    this.updateCollapse(dtMs);
    this.checkStageClear();
    this.updateCamera();

    this.hudThrottleMs += dtMs;
    if (this.hudThrottleMs >= 100) {
      this.hudThrottleMs = 0;
      this.emitHud(false);
    }
  }

  private updatePlayer(dtMs: number, dtSec: number): void {
    const p = this.player;

    p.squashX += (1 - p.squashX) * Math.min(1, dtSec * 14);
    p.squashY += (1 - p.squashY) * Math.min(1, dtSec * 14);
    p.hitFlashMs = Math.max(0, p.hitFlashMs - dtMs);

    if (p.invincibleTimerMs > 0) {
      p.invincibleTimerMs -= dtMs;
      if (p.invincibleTimerMs <= 0) {
        p.invincibleTimerMs = 0;
        p.isInvincible = false;
      }
    }

    if (p.dashEnergy < p.maxDashEnergy && !p.isDashing && !p.isJumping) {
      p.dashEnergy = Math.min(p.maxDashEnergy, p.dashEnergy + dtSec * 34);
    }

    for (let i = p.dashGhostTrails.length - 1; i >= 0; i--) {
      p.dashGhostTrails[i].ttlMs -= dtMs;
      if (p.dashGhostTrails[i].ttlMs <= 0) {
        p.dashGhostTrails.splice(i, 1);
      }
    }

    // Beast airborne leap over bombs/blocks/explosions
    if (p.isJumping) {
      const prevProg = p.jumpProgress;
      p.jumpProgress = Math.min(1, p.jumpProgress + dtMs / Math.max(1, p.jumpDurationMs));
      const ease = 1 - Math.pow(1 - p.jumpProgress, 2);
      p.x = p.jumpStartPx + (p.jumpTargetPx - p.jumpStartPx) * ease;
      p.y = p.jumpStartPy + (p.jumpTargetPy - p.jumpStartPy) * ease;
      p.isMoving = true;

      if (Math.floor(prevProg * 4) !== Math.floor(p.jumpProgress * 4)) {
        p.dashGhostTrails.push({ x: p.x, y: p.y, dir: p.dir, alpha: 0.45, ttlMs: 200 });
      }

      if (p.jumpProgress >= 1) {
        p.isJumping = false;
        p.jumpProgress = 0;
        p.x = p.jumpTargetPx;
        p.y = p.jumpTargetPy;
        p.squashX = 1.24;
        p.squashY = 0.78;
        if (p.mount) {
          this.renderer.spawnBurstPx(
            p.x + p.width / 2,
            p.y + p.height / 2,
            MOUNT_DEFS[p.mount].bodyColor,
            8,
            0.7
          );
        }
        this.checkPlayerItemPickup();
      }
      return;
    }

    if (p.isDashing) {
      p.dashTimerMs -= dtMs;
      if (p.dashTimerMs <= 0) {
        p.isDashing = false;
      } else if (Math.floor(p.dashTimerMs / 36) !== Math.floor((p.dashTimerMs + dtMs) / 36)) {
        p.dashGhostTrails.push({ x: p.x, y: p.y, dir: p.dir, alpha: 0.55, ttlMs: 240 });
      }
    }

    const activeDirs = this.dirOrder.filter((d) => this.isDirHeld(d));
    const filteredDirs = activeDirs.filter((d) => !activeDirs.includes(OPPOSITE_DIR[d]));

    let primaryDir: Direction | null = filteredDirs.length > 0 ? filteredDirs[filteredDirs.length - 1] : null;
    let fallbackDir: Direction | null = filteredDirs.length > 1 ? filteredDirs[filteredDirs.length - 2] : null;

    if (!primaryDir && (Math.abs(this.touchVector.x) > 0.15 || Math.abs(this.touchVector.y) > 0.15)) {
      if (Math.abs(this.touchVector.x) >= Math.abs(this.touchVector.y)) {
        primaryDir = this.touchVector.x > 0 ? 'right' : 'left';
      } else {
        primaryDir = this.touchVector.y > 0 ? 'down' : 'up';
      }
    }

    if (!primaryDir && p.isDashing) {
      primaryDir = p.dir;
    }

    // Facing reacts immediately; movement direction changes only at a valid tile-center turn.
    if (primaryDir) p.dir = primaryDir;

    const effective = getEffectivePlayerStats(p);
    const pxPerSec = effective.speed * TILE_SIZE * 1.15 * (p.isDashing ? 2.45 : 1);
    const stepPx = pxPerSec * dtSec;

    const ignoreBombIds = new Set<string>();
    for (const bomb of this.bombs) {
      if (bomb.passThroughOwners.includes('player')) {
        const bx = bomb.gx * TILE_SIZE;
        const by = bomb.gy * TILE_SIZE;
        const overlaps =
          p.x < bx + TILE_SIZE - 4 && p.x + p.width > bx + 4 && p.y < by + TILE_SIZE - 4 && p.y + p.height > by + 4;
        if (overlaps) {
          ignoreBombIds.add(bomb.id);
        } else {
          bomb.passThroughOwners = bomb.passThroughOwners.filter((o) => o !== 'player');
        }
      }
    }

    const assistMarginPx = 7;
    const moveVec = primaryDir ? DIR_VECTOR[primaryDir] : { dx: 0, dy: 0 };
    let res = movePlayerWithCornerAssist({
      tiles: this.tiles,
      x: p.x,
      y: p.y,
      width: p.width,
      height: p.height,
      dx: moveVec.dx,
      dy: moveVec.dy,
      stepPx,
      assistMarginPx,
      bombs: this.bombs,
      ignoreBombIds,
      insetPx: 2,
    });

    if (!res.moved && !res.hitBomb && fallbackDir) {
      const fbVec = DIR_VECTOR[fallbackDir];
      const fbRes = movePlayerWithCornerAssist({
        tiles: this.tiles,
        x: p.x,
        y: p.y,
        width: p.width,
        height: p.height,
        dx: fbVec.dx,
        dy: fbVec.dy,
        stepPx,
        assistMarginPx,
        bombs: this.bombs,
        ignoreBombIds,
        insetPx: 2,
      });
      if (fbRes.moved || fbRes.hitBomb) {
        res = fbRes;
        p.dir = fallbackDir;
      }
    }

    p.x = res.x;
    p.y = res.y;
    p.isMoving = res.moved && Boolean(primaryDir);
    if (p.isMoving) {
      p.walkCycle += dtSec * (p.isDashing ? 16 : p.mount ? 13.5 : 9.5);
    }

    // Kick bomb mechanic (active via KICK capability OR whenever riding a Beast mount)
    if (res.hitBomb && res.hitBombDir && effective.canKick) {
      const b = res.hitBomb;
      const vec = DIR_VECTOR[res.hitBombDir];
      const nextGx = b.gx + vec.dx;
      const nextGy = b.gy + vec.dy;
      if (canOccupyTile(this.tiles, nextGx, nextGy, { bombs: this.bombs })) {
        b.state = 'SLIDING';
        const kickSpeed = p.mount ? 380 : 320;
        b.vx = vec.dx * kickSpeed;
        b.vy = vec.dy * kickSpeed;
        b.passThroughOwners = [];
        audioController.playSfx('click');
      }
    }

    this.checkPlayerItemPickup();
  }

  private checkPlayerItemPickup(): void {
    const p = this.player;
    const curGx = Math.floor((p.x + p.width / 2) / TILE_SIZE);
    const curGy = Math.floor((p.y + p.height / 2) / TILE_SIZE);
    for (let i = this.items.length - 1; i >= 0; i--) {
      const item = this.items[i];
      if (item.gx === curGx && item.gy === curGy && this.tiles[item.gy]?.[item.gx] !== TileType.BLOCK) {
        this.collectItem(item);
        this.items.splice(i, 1);
      }
    }
  }

  private collectItem(item: ItemPickup): void {
    const meta = POWERUP_META[item.powerupId];
    const appliedDesc = applyPowerupToPlayer(this.player, item.powerupId);

    this.addScore(item.powerupId.startsWith('MOUNT_') ? 120 : 60);
    audioController.playSfx('pickup');
    this.renderer.spawnBurstPx((item.gx + 0.5) * TILE_SIZE, (item.gy + 0.5) * TILE_SIZE, meta.color, 14, 0.95);
    this.spawnFloater(
      item.powerupId.startsWith('MOUNT_') ? `${meta.label} x3!` : meta.label,
      (item.gx + 0.5) * TILE_SIZE,
      item.gy * TILE_SIZE,
      meta.color
    );
    this.callbacks.onToast({
      icon: meta.shortTag,
      name: meta.label,
      desc: appliedDesc,
      color: meta.color,
      powerupId: item.powerupId,
    });
    this.emitHud(true);
  }

  private placeBomb(
    gx: number,
    gy: number,
    owner: 'player' | 'boss' | 'enemy',
    range: number,
    fuseOverrideMs?: number,
    passThroughOwnerId?: string
  ): BombEntity | null {
    if (this.tiles[gy]?.[gx] === TileType.WALL || this.tiles[gy]?.[gx] === TileType.BLOCK) {
      return null;
    }

    if (owner === 'player') {
      const effective = getEffectivePlayerStats(this.player);
      const activePlayerBombs = this.bombs.filter((b) => b.owner === 'player').length;
      if (activePlayerBombs >= effective.maxBombs) return null;
      const occupied = this.bombs.some((b) => b.state !== 'CARRIED' && b.state !== 'THROWN' && b.gx === gx && b.gy === gy);
      if (occupied) return null;
    } else if (owner === 'enemy') {
      const occupied = this.bombs.some((b) => b.state !== 'CARRIED' && b.state !== 'THROWN' && b.gx === gx && b.gy === gy);
      if (occupied) return null;
    }

    const baseFuse = 3000;
    const fuseTotalMs = fuseOverrideMs ?? baseFuse;

    const bomb: BombEntity = {
      id: `bomb_${this.nextIdCounter++}`,
      owner,
      gx,
      gy,
      px: (gx + 0.5) * TILE_SIZE,
      py: (gy + 0.5) * TILE_SIZE,
      range,
      timerMs: fuseTotalMs,
      fuseTotalMs,
      state: 'IDLE',
      vx: 0,
      vy: 0,
      passThroughOwners:
        owner === 'player'
          ? ['player']
          : passThroughOwnerId
            ? [passThroughOwnerId]
            : [],
    };

    this.bombs.push(bomb);
    if (owner === 'player') {
      audioController.playSfx('bomb');
      this.player.squashX = 0.86;
      this.player.squashY = 1.15;
    }

    // Geyser mechanic: If placed on top of a geyser, initiate geyser charging delay before launch
    const geyserOnTile = this.trampolines.find((t) => t.gx === gx && t.gy === gy);
    if (geyserOnTile) {
      geyserOnTile.phase = 'charging';
      geyserOnTile.phaseTimerMs = 450;
      geyserOnTile.sparkCooldownMs = 80;
      geyserOnTile.activeBombId = bomb.id;
      geyserOnTile.chargeTimerMs = 450;
      this.renderer.spawnVentEmbersPx((geyserOnTile.gx + 0.5) * TILE_SIZE, (geyserOnTile.gy + 0.55) * TILE_SIZE, 6, false);
    }

    this.emitHud(true);
    return bomb;
  }

  private updateBombs(dtMs: number, dtSec: number): void {
    for (let i = this.bombs.length - 1; i >= 0; i--) {
      const b = this.bombs[i];
      if (!b) continue;

      if (b.state === 'CARRIED') {
        b.timerMs -= dtMs * 0.45;
        if (b.timerMs <= 0) {
          this.player.carryingBombId = null;
          b.gx = Math.floor((this.player.x + this.player.width / 2) / TILE_SIZE);
          b.gy = Math.floor((this.player.y + this.player.height / 2) / TILE_SIZE);
          b.px = (b.gx + 0.5) * TILE_SIZE;
          b.py = (b.gy + 0.5) * TILE_SIZE;
          b.state = 'IDLE';
          this.detonateBomb(b);
        }
        continue;
      }

      if (b.state === 'THROWN') {
        const duration = b.arcDurationMs ?? 300;
        b.arcProgress = Math.min(1, (b.arcProgress ?? 0) + dtMs / duration);
        const startX = b.startPx ?? b.px;
        const startY = b.startPy ?? b.py;
        const endX = ((b.targetGx ?? b.gx) + 0.5) * TILE_SIZE;
        const endY = ((b.targetGy ?? b.gy) + 0.5) * TILE_SIZE;
        b.px = startX + (endX - startX) * b.arcProgress;
        b.py = startY + (endY - startY) * b.arcProgress;

        if (b.arcProgress >= 1) {
          b.gx = b.targetGx ?? b.gx;
          b.gy = b.targetGy ?? b.gy;
          b.px = (b.gx + 0.5) * TILE_SIZE;
          b.py = (b.gy + 0.5) * TILE_SIZE;
          b.state = 'IDLE';
          const pgxNow = Math.floor((this.player.x + this.player.width / 2) / TILE_SIZE);
          const pgyNow = Math.floor((this.player.y + this.player.height / 2) / TILE_SIZE);
          b.passThroughOwners = b.gx === pgxNow && b.gy === pgyNow ? ['player'] : [];

          const landingGeyser = this.trampolines.find((t) => t.gx === b.gx && t.gy === b.gy);
          if (landingGeyser) {
            this.launchBombFromGeyser(b, landingGeyser);
          }
        }
        continue;
      }

      if (b.state === 'SLIDING') {
        const nextPx = b.px + b.vx * dtSec;
        const nextPy = b.py + b.vy * dtSec;
        const radius = 14;
        const leadX = nextPx + Math.sign(b.vx || 0.01) * radius;
        const leadY = nextPy + Math.sign(b.vy || 0.01) * radius;
        const leadGx = Math.floor(leadX / TILE_SIZE);
        const leadGy = Math.floor(leadY / TILE_SIZE);
        const curGx = Math.floor(b.px / TILE_SIZE);
        const curGy = Math.floor(b.py / TILE_SIZE);
        const nextTileGx = Math.floor(nextPx / TILE_SIZE);
        const nextTileGy = Math.floor(nextPy / TILE_SIZE);

        // Geyser mechanic: If sliding bomb passes over or enters a geyser, activate and launch it!
        const geyser = this.trampolines.find(
          (t) =>
            (t.gx === curGx && t.gy === curGy) ||
            (t.gx === nextTileGx && t.gy === nextTileGy) ||
            (t.gx === leadGx && t.gy === leadGy)
        );

        if (geyser) {
          if (this.launchBombFromGeyser(b, geyser)) {
            continue;
          }
        }

        const blockedByTile = this.tiles[leadGy]?.[leadGx] !== TileType.EMPTY;
        const blockedByBomb = this.bombs.some(
          (other) => other.id !== b.id && other.gx === leadGx && other.gy === leadGy
        );
        const blockedByEnemy = this.enemies.some(
          (e) =>
            !e.dying &&
            Math.floor((e.x + e.width / 2) / TILE_SIZE) === leadGx &&
            Math.floor((e.y + e.height / 2) / TILE_SIZE) === leadGy
        );
        const blockedByBoss =
          this.boss &&
          !this.boss.defeated &&
          this.rectsOverlap(nextPx - 14, nextPy - 14, 28, 28, this.boss.x, this.boss.y, this.boss.width, this.boss.height);

        if (blockedByTile || blockedByBomb || blockedByEnemy || blockedByBoss) {
          b.state = 'IDLE';
          b.vx = 0;
          b.vy = 0;
          b.gx = Math.floor(b.px / TILE_SIZE);
          b.gy = Math.floor(b.py / TILE_SIZE);
          b.px = (b.gx + 0.5) * TILE_SIZE;
          b.py = (b.gy + 0.5) * TILE_SIZE;
        } else {
          b.px = nextPx;
          b.py = nextPy;
          b.gx = Math.floor(b.px / TILE_SIZE);
          b.gy = Math.floor(b.py / TILE_SIZE);
        }
      }

      b.timerMs -= dtMs;
      if (b.timerMs <= 0) {
        this.detonateBomb(b);
      }
    }
  }

  private detonateBomb(bomb: BombEntity): void {
    const idx = this.bombs.findIndex((x) => x.id === bomb.id);
    if (idx === -1) return;
    this.bombs.splice(idx, 1);

    const cells = computeExplosionCells(this.tiles, bomb.gx, bomb.gy, bomb.range);
    const exp: ExplosionEntity = {
      id: `exp_${this.nextIdCounter++}`,
      owner: bomb.owner,
      cells,
      timerMs: 360,
      durationMs: 360,
      hitTargetIds: new Set<string>(),
    };
    this.explosions.push(exp);

    audioController.playSfx('boom');
    this.hitstopMs = Math.max(this.hitstopMs, 32);
    this.shakeTrauma = Math.min(1, this.shakeTrauma + (bomb.owner === 'boss' ? 0.55 : 0.35));
    this.renderer.spawnBurstPx(bomb.px, bomb.py, CLASSIC_ARENA_PALETTE.particleFire, 18, 1.2);

    let blocksDestroyedThisBlast = 0;
    let dirtChangedThisBlast = false;
    for (const cell of cells) {
      const tile = this.tiles[cell.gy]?.[cell.gx];
      if (tile === TileType.BLOCK) {
        this.tiles[cell.gy][cell.gx] = TileType.EMPTY;
        this.blocksBroken += 1;
        blocksDestroyedThisBlast += 1;
        this.addScore(20);
        this.renderer.spawnBurstPx(
          (cell.gx + 0.5) * TILE_SIZE,
          (cell.gy + 0.5) * TILE_SIZE,
          getDestructibleParticleColor(cell.gx, cell.gy, this.mapVisualSalt),
          12,
          0.95
        );
        this.maybeSpawnDropFromBlock(cell.gx, cell.gy);
      }
      if (tile !== undefined && tile !== TileType.WALL && this.dirtTiles[cell.gy] && !this.dirtTiles[cell.gy][cell.gx]) {
        this.dirtTiles[cell.gy][cell.gx] = true;
        dirtChangedThisBlast = true;
      }
    }

    if (blocksDestroyedThisBlast > 0 || dirtChangedThisBlast) {
      this.gridRevision += 1;
      this.renderer.invalidateTerrain();
    }

    const cellKeys = new Set(cells.map((c) => `${c.gx},${c.gy}`));
    const chained = this.bombs.filter(
      (other) => other.state !== 'CARRIED' && other.state !== 'THROWN' && cellKeys.has(`${other.gx},${other.gy}`)
    );
    for (const other of chained) {
      this.detonateBomb(other);
    }

    this.applyExplosionDamage(exp);
    this.emitHud(true);
  }

  private maybeSpawnDropFromBlock(gx: number, gy: number): void {
    if (this.items.some((it) => it.gx === gx && it.gy === gy)) return;

    const dropChance = this.currentIsBoss ? 0.45 : 0.36;
    if (Math.random() > dropChance) return;

    const commonPool: PowerupId[] = ['BOMB_UP', 'FIRE_UP', 'SPEED_UP', 'HEALTH_UP', 'SHIELD_UP'];
    const capPool: PowerupId[] = ['KICK', 'GRAB'];
    if (this.player.capabilities.includes('GRAB')) {
      capPool.push('THROW');
    }
    const mountPool: PowerupId[] = ['MOUNT_BEAST'];

    const roll = Math.random();
    let powerupId: PowerupId;
    if (roll < 0.55) {
      powerupId = commonPool[Math.floor(Math.random() * commonPool.length)];
    } else if (roll < 0.8) {
      powerupId = mountPool[0];
    } else {
      powerupId = capPool[Math.floor(Math.random() * capPool.length)];
    }

    this.items.push({
      id: `item_${this.nextIdCounter++}`,
      gx,
      gy,
      powerupId,
      bobPhase: Math.random() * Math.PI * 2,
    });
  }

  private updateExplosions(dtMs: number): void {
    for (let i = this.explosions.length - 1; i >= 0; i--) {
      const exp = this.explosions[i];
      exp.timerMs -= dtMs;
      this.applyExplosionDamage(exp);
      if (exp.timerMs <= 0) {
        this.explosions.splice(i, 1);
      }
    }
  }

  private applyExplosionDamage(exp: ExplosionEntity): void {
    const cellKeys = new Set(exp.cells.map((c) => `${c.gx},${c.gy}`));
    if (!exp.hitTargetIds) exp.hitTargetIds = new Set<string>();
    const hits = exp.hitTargetIds;

    // Player hit check (jumping over flames on a beast mount avoids explosion!)
    if (!this.player.isJumping) {
      const pgx = Math.floor((this.player.x + this.player.width / 2) / TILE_SIZE);
      const pgy = Math.floor((this.player.y + this.player.height / 2) / TILE_SIZE);
      if (cellKeys.has(`${pgx},${pgy}`)) {
        const reason =
          exp.owner === 'boss'
            ? 'Ataque de jefe'
            : exp.owner === 'enemy'
              ? 'Bomba de Death Echo'
              : 'Propia explosión';
        this.damagePlayer(reason);
      }
    }

    for (const enemy of this.enemies) {
      if (enemy.dying || enemy.isJumping || hits.has(enemy.id)) continue;
      const egx = Math.floor((enemy.x + enemy.width / 2) / TILE_SIZE);
      const egy = Math.floor((enemy.y + enemy.height / 2) / TILE_SIZE);
      if (cellKeys.has(`${egx},${egy}`)) {
        hits.add(enemy.id);
        this.damageEnemy(enemy, 1);
      }
    }

    if (this.boss && !this.boss.defeated && exp.owner === 'player' && !hits.has(this.boss.id)) {
      const hitBoss = this.isRectTouchingCells(this.boss.x, this.boss.y, this.boss.width, this.boss.height, cellKeys);
      if (hitBoss) {
        hits.add(this.boss.id);
        this.damageBoss(1);
      }
    }
  }

  private isRectTouchingCells(x: number, y: number, w: number, h: number, cellKeys: Set<string>): boolean {
    const minGx = Math.floor(x / TILE_SIZE);
    const maxGx = Math.floor((x + w) / TILE_SIZE);
    const minGy = Math.floor(y / TILE_SIZE);
    const maxGy = Math.floor((y + h) / TILE_SIZE);
    for (let gy = minGy; gy <= maxGy; gy++) {
      for (let gx = minGx; gx <= maxGx; gx++) {
        if (cellKeys.has(`${gx},${gy}`)) return true;
      }
    }
    return false;
  }

  private updateEnemies(dtMs: number, dtSec: number): void {
    const pgx = Math.floor((this.player.x + this.player.width / 2) / TILE_SIZE);
    const pgy = Math.floor((this.player.y + this.player.height / 2) / TILE_SIZE);

    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      e.hitFlashMs = Math.max(0, e.hitFlashMs - dtMs);
      e.actionCooldownMs = Math.max(0, (e.actionCooldownMs ?? 0) - dtMs);

      if (e.dying) {
        e.koTimerMs -= dtMs;
        if (e.koTimerMs <= 0) {
          this.enemies.splice(i, 1);
        }
        continue;
      }

      if (e.isJumping) {
        const dur = Math.max(1, e.jumpDurationMs ?? 360);
        const nextProg = Math.min(1, (e.jumpProgress ?? 0) + dtMs / dur);
        e.jumpProgress = nextProg;
        const ease = 1 - Math.pow(1 - nextProg, 2);
        const startX = e.jumpStartPx ?? e.x;
        const startY = e.jumpStartPy ?? e.y;
        const targetX = e.jumpTargetPx ?? e.x;
        const targetY = e.jumpTargetPy ?? e.y;
        e.x = startX + (targetX - startX) * ease;
        e.y = startY + (targetY - startY) * ease;
        if (nextProg >= 1) {
          e.isJumping = false;
          e.jumpProgress = 0;
          e.x = targetX;
          e.y = targetY;
        }
        continue;
      }

      if (e.stunTimerMs > 0) {
        e.stunTimerMs = Math.max(0, e.stunTimerMs - dtMs);
        continue;
      }

      const egx = Math.floor((e.x + e.width / 2) / TILE_SIZE);
      const egy = Math.floor((e.y + e.height / 2) / TILE_SIZE);
      const stepPx = e.speed * TILE_SIZE * 1.15 * dtSec;

      const ignoreBombIds = new Set<string>();
      for (const b of this.bombs) {
        if (b.passThroughOwners.includes(e.id)) {
          if (b.gx === egx && b.gy === egy) {
            ignoreBombIds.add(b.id);
          } else {
            b.passThroughOwners = b.passThroughOwners.filter((o) => o !== e.id);
          }
        }
      }

      // Moss Biome Specialist: Espora Alada leaps in an arc over bombs or blocks when pressured
      if (
        this.phase === 'playing' &&
        e.type === 'VOLADOR' &&
        e.variantTheme === 'moss' &&
        (e.actionCooldownMs ?? 0) <= 0
      ) {
        const distPlayer = Math.abs(egx - pgx) + Math.abs(egy - pgy);
        const nearHotBomb = this.bombs.some(
          (b) => b.state !== 'CARRIED' && Math.abs(b.gx - egx) + Math.abs(b.gy - egy) <= 1 && b.timerMs < 1400
        );
        if (distPlayer <= 4 || nearHotBomb) {
          const vec = DIR_VECTOR[e.dir];
          const dest = findMountJumpLandingTile(this.tiles, this.bombs, egx, egy, vec.dx, vec.dy, 2);
          if (dest.x !== egx || dest.y !== egy) {
            e.isJumping = true;
            e.jumpProgress = 0;
            e.jumpDurationMs = 340;
            e.jumpStartPx = e.x;
            e.jumpStartPy = e.y;
            e.jumpTargetPx = dest.x * TILE_SIZE + (TILE_SIZE - e.width) / 2;
            e.jumpTargetPy = dest.y * TILE_SIZE + (TILE_SIZE - e.height) / 2;
            e.actionCooldownMs = 4200;
            this.renderer.spawnBurstPx(e.x + e.width / 2, e.y + e.height / 2, '#86efac', 6, 0.7);
            continue;
          }
        }
      }

      // Death Echo AI: Rival Bomberman plants timed bombs when a clean escape path exists
      if (
        this.phase === 'playing' &&
        e.type === 'DEATH_ECHO' &&
        (e.actionCooldownMs ?? 0) <= 0 &&
        this.tiles[egy]?.[egx] === TileType.EMPTY
      ) {
        const activeEnemyBombs = this.bombs.filter((b) => b.owner === 'enemy').length;
        const distPlayer = Math.abs(egx - pgx) + Math.abs(egy - pgy);
        const tileFree = !this.bombs.some((b) => b.state !== 'CARRIED' && b.state !== 'THROWN' && b.gx === egx && b.gy === egy);
        const escapeDirs = (['up', 'down', 'left', 'right'] as Direction[]).filter((d) => {
          const v = DIR_VECTOR[d];
          return canOccupyTile(this.tiles, egx + v.dx, egy + v.dy, { bombs: this.bombs });
        });
        if (activeEnemyBombs < 2 && distPlayer <= 5 && distPlayer >= 1 && tileFree && escapeDirs.length >= 2) {
          const planted = this.placeBomb(egx, egy, 'enemy', 2, 2600, e.id);
          if (planted) {
            ignoreBombIds.add(planted.id);
            e.actionCooldownMs = 4800;
            e.behavior = 'evasive';
            e.dir = escapeDirs[0];
            e.turnCommitMs = 340;
            this.renderer.spawnBurstPx(e.x + e.width / 2, e.y + e.height / 2, '#94a3b8', 6, 0.6);
          }
        }
      }

      e.turnCommitMs = Math.max(0, e.turnCommitMs - dtMs);
      const centerPx = (egx + 0.5) * TILE_SIZE;
      const centerPy = (egy + 0.5) * TILE_SIZE;
      const eCx = e.x + e.width / 2;
      const eCy = e.y + e.height / 2;
      const nearTileCenter = Math.abs(eCx - centerPx) < 4 && Math.abs(eCy - centerPy) < 4;

      const vec = DIR_VECTOR[e.dir];
      const nextX = e.x + vec.dx * stepPx;
      const nextY = e.y + vec.dy * stepPx;

      // Volcanic Beetle kicks adjacent IDLE bombs along its direction!
      if (
        this.phase === 'playing' &&
        e.type === 'ESCARABAJO' &&
        e.variantTheme === 'volcanic' &&
        (e.actionCooldownMs ?? 0) <= 0
      ) {
        const frontGx = egx + vec.dx;
        const frontGy = egy + vec.dy;
        const frontBomb = this.bombs.find(
          (b) => b.state === 'IDLE' && !ignoreBombIds.has(b.id) && b.gx === frontGx && b.gy === frontGy
        );
        if (frontBomb && canOccupyTile(this.tiles, frontGx + vec.dx, frontGy + vec.dy, { bombs: this.bombs })) {
          frontBomb.state = 'SLIDING';
          frontBomb.vx = vec.dx * 280;
          frontBomb.vy = vec.dy * 280;
          frontBomb.passThroughOwners = [];
          e.actionCooldownMs = 1500;
          audioController.playSfx('click');
          this.renderer.spawnBurstPx(frontBomb.px, frontBomb.py, '#fb923c', 6, 0.7);
        }
      }

      const canContinue = canOccupyRect(this.tiles, nextX, nextY, e.width, e.height, {
        canFly: e.canFly,
        bombs: this.bombs,
        ignoreBombIds,
      });

      if (!canContinue || (nearTileCenter && e.turnCommitMs <= 0)) {
        const nextDir = chooseEnemyDirection(e, this.tiles, this.bombs, { x: pgx, y: pgy });
        if (nextDir !== e.dir) {
          e.dir = nextDir;
          e.turnCommitMs = ENEMY_BEHAVIOR_PARAMS[e.behavior].turnCommitMs;
          e.x = centerPx - e.width / 2;
          e.y = centerPy - e.height / 2;
        }
        const tKey = `${egx},${egy}`;
        if (e.recentTiles[e.recentTiles.length - 1] !== tKey) {
          e.recentTiles.push(tKey);
          if (e.recentTiles.length > 4) e.recentTiles.shift();
        }
      }

      const moveVec = DIR_VECTOR[e.dir];
      const mx = e.x + moveVec.dx * stepPx;
      const my = e.y + moveVec.dy * stepPx;
      if (canOccupyRect(this.tiles, mx, my, e.width, e.height, { canFly: e.canFly, bombs: this.bombs, ignoreBombIds })) {
        e.x = mx;
        e.y = my;
      } else {
        e.dir = OPPOSITE_DIR[e.dir];
      }

      if (
        this.phase === 'playing' &&
        !this.player.isJumping &&
        this.rectsOverlap(
          this.player.x + 3,
          this.player.y + 3,
          this.player.width - 6,
          this.player.height - 6,
          e.x + 2,
          e.y + 2,
          e.width - 4,
          e.height - 4
        )
      ) {
        this.damagePlayer(`Contacto con ${e.name}`);
      }
    }
  }

  private damageEnemy(enemy: EnemyEntity, dmg: number): void {
    enemy.hp -= dmg;
    enemy.hitFlashMs = 150;
    const profile = getEnemyBiomeProfile(enemy.type, enemy.variantTheme ?? this.wallTheme);
    if (enemy.hp <= 0) {
      enemy.dying = true;
      enemy.koTimerMs = 320;
      this.kills += 1;
      const pts = enemy.maxHp > 1 ? 80 : 50;
      this.addScore(pts);
      audioController.playSfx('enemyKill');
      this.renderer.spawnBurstPx(enemy.x + enemy.width / 2, enemy.y + enemy.height / 2, profile.burstColor, 16, 1.05);
      this.spawnFloater(`+${pts}`, enemy.x + enemy.width / 2, enemy.y, '#fde047');
    } else {
      audioController.playSfx('bossHit');
      if (!enemy.enraged && enemy.type === 'ESCARABAJO') {
        enemy.enraged = true;
        enemy.speed = +(enemy.speed * 1.32).toFixed(2);
        this.renderer.spawnBurstPx(enemy.x + enemy.width / 2, enemy.y + enemy.height / 2, '#f97316', 10, 0.9);
        this.spawnFloater('¡ENFURECIDO!', enemy.x + enemy.width / 2, enemy.y - 6, '#fb923c');
      }
    }
  }

  private pickBossStalkTarget(bcx: number, bcy: number, pcx: number, pcy: number): GridPoint {
    const gridH = this.tiles.length;
    const gridW = this.tiles[0]?.length ?? 15;
    const candidates: GridPoint[] = [];
    for (let attempt = 0; attempt < 18; attempt++) {
      const gx = 1 + Math.floor(Math.random() * Math.max(1, gridW - 2));
      const gy = 1 + Math.floor(Math.random() * Math.max(1, gridH - 2));
      if (this.tiles[gy]?.[gx] !== TileType.EMPTY) continue;
      const tx = (gx + 0.5) * TILE_SIZE;
      const ty = (gy + 0.5) * TILE_SIZE;
      const distPlayer = Math.hypot(tx - pcx, ty - pcy);
      const distSelf = Math.hypot(tx - bcx, ty - bcy);
      if (distPlayer >= TILE_SIZE * 3 && distSelf >= TILE_SIZE * 2) {
        candidates.push({ x: gx, y: gy });
      }
    }
    if (candidates.length > 0) {
      return candidates[Math.floor(Math.random() * candidates.length)];
    }
    return {
      x: Math.floor(gridW / 2),
      y: Math.floor(gridH / 2),
    };
  }

  private triggerBossBiomeAbility(boss: BossEntity, bcx: number, bcy: number): void {
    const gridH = this.tiles.length;
    const gridW = this.tiles[0]?.length ?? 15;
    const pgx = Math.floor((this.player.x + this.player.width / 2) / TILE_SIZE);
    const pgy = Math.floor((this.player.y + this.player.height / 2) / TILE_SIZE);

    if (boss.bossType === 'BOSS_HIELO') {
      boss.pendingFrostMs = 640;
      boss.abilityCooldownMs = boss.phase === 3 ? 3800 : 5200;
      boss.squashX = 1.24;
      boss.squashY = 0.78;
      const bossGx = Math.floor(bcx / TILE_SIZE);
      const bossGy = Math.floor(bcy / TILE_SIZE);
      for (const b of this.bombs) {
        if (b.owner === 'player' && b.state !== 'CARRIED' && Math.hypot(b.gx - bossGx, b.gy - bossGy) <= 4.5) {
          b.timerMs += 1100;
          b.fuseTotalMs += 1100;
        }
      }
      audioController.playSfx('dash');
      this.renderer.spawnBurstPx(bcx, bcy, '#7dd3fc', 18, 1.15);
      this.spawnFloater('¡PULSO GLACIAL!', bcx, boss.y - 10, '#38bdf8');
      return;
    }

    if (boss.bossType === 'BOSS_VOLCAN' || boss.bossType === 'BOSS_CORAL') {
      const count = boss.phase === 3 ? 2 : 1;
      const range = boss.bossType === 'BOSS_CORAL' ? 3 : 2;
      boss.abilityCooldownMs = boss.phase === 3 ? 3400 : 4600;
      boss.squashX = 1.18;
      boss.squashY = 0.84;

      let launched = 0;
      for (let attempt = 0; attempt < 24 && launched < count; attempt++) {
        const ox = Math.floor(Math.random() * 5) - 2;
        const oy = Math.floor(Math.random() * 5) - 2;
        if (ox === 0 && oy === 0) continue;
        const gx = pgx + ox;
        const gy = pgy + oy;
        if (gx <= 0 || gy <= 0 || gx >= gridW - 1 || gy >= gridH - 1) continue;
        if (this.tiles[gy]?.[gx] !== TileType.EMPTY) continue;
        if (this.bombs.some((b) => b.state !== 'CARRIED' && b.gx === gx && b.gy === gy)) continue;

        const bomb: BombEntity = {
          id: `bomb_boss_${this.nextIdCounter++}`,
          owner: 'boss',
          gx,
          gy,
          px: bcx,
          py: bcy,
          range,
          timerMs: 2250,
          fuseTotalMs: 2250,
          state: 'THROWN',
          vx: 0,
          vy: 0,
          startPx: bcx,
          startPy: bcy,
          targetGx: gx,
          targetGy: gy,
          arcProgress: 0,
          arcDurationMs: 560,
          maxArcHeight: 68,
          passThroughOwners: [],
        };
        this.bombs.push(bomb);
        launched += 1;
      }

      if (launched > 0) {
        audioController.playSfx('bossLunge');
        const fxColor = boss.bossType === 'BOSS_CORAL' ? '#2dd4bf' : '#fb923c';
        this.renderer.spawnBurstPx(bcx, bcy, fxColor, 14, 1.0);
        this.spawnFloater(
          boss.bossType === 'BOSS_CORAL' ? '¡CARGA ABISAL!' : '¡LLUVIA DE MAGMA!',
          bcx,
          boss.y - 10,
          fxColor
        );
      }
      return;
    }

    if (boss.bossType === 'BOSS_MUSGO') {
      const aliveMinions = this.enemies.filter((e) => !e.dying).length;
      if (aliveMinions >= 3) {
        boss.abilityCooldownMs = 2600;
        return;
      }
      const wanted = boss.phase === 3 ? 2 : 1;
      boss.abilityCooldownMs = 6400;
      const spawned = this.summonBossMinions(wanted, pgx, pgy);
      if (spawned > 0) {
        audioController.playSfx('reward');
        this.renderer.spawnBurstPx(bcx, bcy, '#4ade80', 16, 1.05);
        this.spawnFloater('¡ESPORAS!', bcx, boss.y - 10, '#4ade80');
      }
    }
  }

  private summonBossMinions(count: number, pgx: number, pgy: number): number {
    const gridH = this.tiles.length;
    const gridW = this.tiles[0]?.length ?? 15;
    let spawned = 0;
    for (let attempt = 0; attempt < 30 && spawned < count; attempt++) {
      const gx = 1 + Math.floor(Math.random() * Math.max(1, gridW - 2));
      const gy = 1 + Math.floor(Math.random() * Math.max(1, gridH - 2));
      if (this.tiles[gy]?.[gx] !== TileType.EMPTY) continue;
      if (Math.abs(gx - pgx) + Math.abs(gy - pgy) < 3) continue;
      const base = ENEMY_BASE_STATS.VOLADOR;
      const profile = getEnemyBiomeProfile('VOLADOR', 'moss');
      const size = 30;
      this.enemies.push({
        id: `minion_${this.level}_${this.nextIdCounter++}`,
        type: 'VOLADOR',
        variantTheme: 'moss',
        behavior: 'chaser',
        name: profile.name,
        x: gx * TILE_SIZE + (TILE_SIZE - size) / 2,
        y: gy * TILE_SIZE + (TILE_SIZE - size) / 2,
        width: size,
        height: size,
        dir: (['up', 'down', 'left', 'right'] as Direction[])[spawned % 4],
        speed: base.speed * (1 + (this.level - 1) * 0.02),
        hp: 1,
        maxHp: 1,
        canFly: true,
        turnCommitMs: 0,
        hitFlashMs: 0,
        stunTimerMs: 0,
        koTimerMs: 0,
        dying: false,
        recentTiles: [],
        actionCooldownMs: 1800,
      });
      this.renderer.spawnBurstPx((gx + 0.5) * TILE_SIZE, (gy + 0.5) * TILE_SIZE, '#4ade80', 10, 0.9);
      spawned += 1;
    }
    return spawned;
  }

  private updateBoss(dtMs: number, dtSec: number): void {
    const boss = this.boss;
    if (!boss) return;

    boss.hitFlashMs = Math.max(0, boss.hitFlashMs - dtMs);
    boss.abilityCooldownMs = Math.max(0, boss.abilityCooldownMs - dtMs);
    boss.pendingFrostMs = Math.max(0, (boss.pendingFrostMs ?? 0) - dtMs);
    boss.trailingHp += (boss.hp - boss.trailingHp) * Math.min(1, dtSec * 4.5);
    boss.squashX += (1 - boss.squashX) * Math.min(1, dtSec * 12);
    boss.squashY += (1 - boss.squashY) * Math.min(1, dtSec * 12);
    boss.twitchAngle *= Math.max(0, 1 - dtSec * 18);
    boss.stepDustCooldownMs = Math.max(0, boss.stepDustCooldownMs - dtMs);

    if (boss.defeated) {
      boss.koTimerMs = Math.max(0, boss.koTimerMs - dtMs);
      boss.isMoving = false;
      return;
    }

    const nextPhase = getBossPhase(boss.hp, boss.maxHp);
    if (nextPhase !== boss.phase) {
      boss.phase = nextPhase;
      boss.squashX = 1.24;
      boss.squashY = 0.78;
      boss.twitchAngle = (Math.random() < 0.5 ? -1 : 1) * 0.16;
      audioController.playSfx('bossRoar');
      this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.5);
      this.spawnFloater(`FASE ${nextPhase}`, boss.x + boss.width / 2, boss.y - 8, '#fb7185');
      // Enraged phase shift triggers a sharp windup into an immediate hunt!
      boss.aiState = 'windup';
      boss.aiStateTimerMs = BOSS_CONFIG.windupDurationMs[boss.phase];
      if (boss.bossType === 'BOSS_MUSGO') {
        const pgx = Math.floor((this.player.x + this.player.width / 2) / TILE_SIZE);
        const pgy = Math.floor((this.player.y + this.player.height / 2) / TILE_SIZE);
        this.summonBossMinions(boss.phase === 3 ? 2 : 1, pgx, pgy);
      }
    }

    // Sudden arachnid micro-twitches for unsettling organic feel
    boss.twitchTimerMs -= dtMs;
    if (boss.twitchTimerMs <= 0) {
      const fastTwitch = boss.aiState === 'windup' || boss.aiState === 'chase';
      boss.twitchTimerMs = fastTwitch ? 130 + Math.random() * 200 : 340 + Math.random() * 580;
      boss.twitchAngle = (Math.random() < 0.5 ? -1 : 1) * (fastTwitch ? 0.12 : 0.065);
    }

    const pcx = this.player.x + this.player.width / 2;
    const pcy = this.player.y + this.player.height / 2;
    const bcx = boss.x + boss.width / 2;
    const bcy = boss.y + boss.height / 2;
    const dxToPlayer = pcx - bcx;
    const dyToPlayer = pcy - bcy;
    const distToPlayer = Math.hypot(dxToPlayer, dyToPlayer) || 1;

    boss.aiStateTimerMs -= dtMs;
    const phaseMult = BOSS_CONFIG.phaseSpeedMult[boss.phase];
    let moveVecX = 0;
    let moveVecY = 0;
    let targetSpeedMult = 0;
    let strideFreqHz = 5.0;

    if (boss.aiState === 'stalk') {
      // Stalks/prowls around the arena WITHOUT chasing the player continuously
      if (
        !boss.patrolTarget ||
        Math.hypot((boss.patrolTarget.x + 0.5) * TILE_SIZE - bcx, (boss.patrolTarget.y + 0.5) * TILE_SIZE - bcy) <
          TILE_SIZE * 0.75
      ) {
        boss.patrolTarget = this.pickBossStalkTarget(bcx, bcy, pcx, pcy);
      }

      // Brief eerie stare pauses while stalking
      const pauseWindow = boss.aiStateTimerMs > 450 && Math.floor(boss.aiStateTimerMs / 650) % 3 === 1;
      if (!pauseWindow) {
        const tx = (boss.patrolTarget.x + 0.5) * TILE_SIZE;
        const ty = (boss.patrolTarget.y + 0.5) * TILE_SIZE;
        const pdx = tx - bcx;
        const pdy = ty - bcy;
        const pDist = Math.hypot(pdx, pdy) || 1;
        moveVecX = pdx / pDist;
        moveVecY = pdy / pDist;
        targetSpeedMult = BOSS_CONFIG.stalkSpeedMult;
        strideFreqHz = 5.4;
      }

      if (boss.aiStateTimerMs <= 0) {
        // Snap abruptly into rear-up windup before a chase burst!
        boss.aiState = 'windup';
        boss.aiStateTimerMs = BOSS_CONFIG.windupDurationMs[boss.phase];
        boss.squashX = 1.22;
        boss.squashY = 0.8;
        boss.twitchAngle = (Math.random() < 0.5 ? -1 : 1) * 0.14;
        this.renderer.spawnBurstPx(bcx, bcy + boss.height * 0.35, '#9f1239', 10, 0.75);
      }
    } else if (boss.aiState === 'windup') {
      // Freezes and rears up menacingly before surging — triggers biome boss ability on windup
      if (this.phase === 'playing' && boss.abilityCooldownMs <= 0 && boss.bossType !== 'BOSS_ARANA') {
        this.triggerBossBiomeAbility(boss, bcx, bcy);
      }
      targetSpeedMult = 0;
      if (boss.aiStateTimerMs <= 0) {
        boss.aiState = 'chase';
        boss.aiStateTimerMs = BOSS_CONFIG.chaseDurationMs[boss.phase];
        boss.squashX = 0.82;
        boss.squashY = 1.24;
        boss.patrolTarget = null;
        audioController.playSfx('bossLunge');
        this.renderer.spawnBurstPx(bcx, bcy + boss.height * 0.38, '#52525b', 10, 0.85);
      }
    } else if (boss.aiState === 'chase') {
      // Intermittent active pursuit with erratic arachnid weave and sudden lunge
      const dirX = dxToPlayer / distToPlayer;
      const dirY = dyToPlayer / distToPlayer;
      const weave = Math.sin(boss.stridePhase * Math.PI * 2.5) * 0.28;
      moveVecX = dirX - dirY * weave;
      moveVecY = dirY + dirX * weave;
      const norm = Math.hypot(moveVecX, moveVecY) || 1;
      moveVecX /= norm;
      moveVecY /= norm;
      targetSpeedMult = BOSS_CONFIG.chaseSpeedMult[boss.phase];
      strideFreqHz = 9.2;

      const elapsedChase = BOSS_CONFIG.chaseDurationMs[boss.phase] - boss.aiStateTimerMs;
      if (distToPlayer < TILE_SIZE * 2.4 && elapsedChase > 480) {
        // Sudden abrupt claw-lunge at close range!
        boss.aiState = 'lunge';
        boss.aiStateTimerMs = BOSS_CONFIG.lungeDurationMs;
        boss.lungeDirX = dirX;
        boss.lungeDirY = dirY;
        boss.squashX = 0.78;
        boss.squashY = 1.28;
        boss.twitchAngle = (Math.random() < 0.5 ? -1 : 1) * 0.15;
        audioController.playSfx('bossLunge');
        this.renderer.spawnBurstPx(bcx, bcy + boss.height * 0.3, '#f43f5e', 12, 1.0);
      } else if (boss.aiStateTimerMs <= 0) {
        boss.aiState = 'recover';
        boss.aiStateTimerMs = BOSS_CONFIG.recoverDurationMs[boss.phase];
        boss.squashX = 1.15;
        boss.squashY = 0.86;
      }
    } else if (boss.aiState === 'lunge') {
      // Abrupt high-speed claw slash lunge
      moveVecX = boss.lungeDirX;
      moveVecY = boss.lungeDirY;
      targetSpeedMult = BOSS_CONFIG.lungeSpeedMult;
      strideFreqHz = 13.0;

      if (boss.aiStateTimerMs <= 0) {
        boss.aiState = 'recover';
        boss.aiStateTimerMs = BOSS_CONFIG.recoverDurationMs[boss.phase];
        boss.squashX = 1.22;
        boss.squashY = 0.8;
      }
    } else if (boss.aiState === 'recover') {
      // Post-chase cooldown: NOT chasing! Slowly prowls away or catches breath
      if (distToPlayer < TILE_SIZE * 2.8 && boss.aiStateTimerMs > 420) {
        moveVecX = -(dxToPlayer / distToPlayer) * 0.6;
        moveVecY = -(dyToPlayer / distToPlayer) * 0.6;
        targetSpeedMult = 0.42;
        strideFreqHz = 4.4;
      }
      if (boss.aiStateTimerMs <= 0) {
        const [minS, maxS] = BOSS_CONFIG.stalkDurationMs[boss.phase];
        boss.aiState = 'stalk';
        boss.aiStateTimerMs = minS + Math.random() * (maxS - minS);
        boss.patrolTarget = this.pickBossStalkTarget(bcx, bcy, pcx, pcy);
      }
    }

    // Step-burst walking gait: instead of smooth linear gliding, spider steps surge & plant abruptly
    let movedDist = 0;
    if (targetSpeedMult > 0 && (moveVecX !== 0 || moveVecY !== 0)) {
      const prevHalfCycle = Math.floor(boss.stridePhase * 2);
      boss.stridePhase += dtSec * strideFreqHz;
      const nextHalfCycle = Math.floor(boss.stridePhase * 2);

      // Sharp step pulse: surges hard during 68% of stride, plants firmly during 32%
      const cycleFrac = boss.stridePhase % 1;
      const gaitPulse =
        boss.aiState === 'lunge'
          ? 1.0
          : cycleFrac < 0.68
            ? 1.38
            : 0.16;

      if (nextHalfCycle !== prevHalfCycle && boss.stepDustCooldownMs <= 0) {
        boss.stepDustCooldownMs = boss.aiState === 'chase' ? 95 : 175;
        boss.squashX = 1.08;
        boss.squashY = 0.92;
        if (boss.aiState === 'chase' || boss.aiState === 'lunge') {
          this.renderer.spawnBurstPx(
            bcx + (Math.random() - 0.5) * 28,
            boss.y + boss.height - 2,
            '#3f3f46',
            3,
            0.45
          );
        }
      }

      const stepPx = boss.speed * phaseMult * targetSpeedMult * gaitPulse * TILE_SIZE * dtSec;
      const nx = boss.x + moveVecX * stepPx;
      const ny = boss.y + moveVecY * stepPx;
      const prevX = boss.x;
      const prevY = boss.y;

      let movedX = false;
      let movedY = false;
      if (canOccupyRect(this.tiles, nx, boss.y, boss.width, boss.height, { canFly: false })) {
        boss.x = nx;
        movedX = true;
      } else if (boss.aiState === 'stalk') {
        boss.patrolTarget = null;
      }
      if (canOccupyRect(this.tiles, boss.x, ny, boss.width, boss.height, { canFly: false })) {
        boss.y = ny;
        movedY = true;
      } else if (boss.aiState === 'stalk') {
        boss.patrolTarget = null;
      }

      // During stampede (chase/lunge), slide slightly around 1-tile corners if one axis is blocked
      if ((boss.aiState === 'chase' || boss.aiState === 'lunge') && !movedX && Math.abs(moveVecX) > 0.2) {
        const nudgeY = (moveVecY >= 0 ? 1 : -1) * stepPx * 0.85;
        if (canOccupyRect(this.tiles, boss.x, boss.y + nudgeY, boss.width, boss.height, { canFly: false })) {
          boss.y += nudgeY;
        }
      }
      if ((boss.aiState === 'chase' || boss.aiState === 'lunge') && !movedY && Math.abs(moveVecY) > 0.2) {
        const nudgeX = (moveVecX >= 0 ? 1 : -1) * stepPx * 0.85;
        if (canOccupyRect(this.tiles, boss.x + nudgeX, boss.y, boss.width, boss.height, { canFly: false })) {
          boss.x += nudgeX;
        }
      }

      movedDist = Math.hypot(boss.x - prevX, boss.y - prevY);
      boss.isMoving = movedDist > 0.08;
      if (boss.isMoving) {
        boss.walkCycle += movedDist / 13;
        if (Math.abs(moveVecX) > Math.abs(moveVecY)) {
          boss.dir = moveVecX >= 0 ? 'right' : 'left';
        } else {
          boss.dir = moveVecY >= 0 ? 'down' : 'up';
        }
      }
    } else {
      boss.isMoving = false;
    }

    if (
      !this.player.isJumping &&
      this.rectsOverlap(
        this.player.x + 3,
        this.player.y + 3,
        this.player.width - 6,
        this.player.height - 6,
        boss.x + 4,
        boss.y + 4,
        boss.width - 8,
        boss.height - 8
      )
    ) {
      this.damagePlayer(`Embestida de ${boss.name}`);
    }
  }

  private damageBoss(dmg: number): void {
    const boss = this.boss;
    if (!boss || boss.defeated) return;
    boss.hp = Math.max(0, boss.hp - dmg);
    boss.hitFlashMs = 220;
    audioController.playSfx('bossHit');
    this.hitstopMs = Math.max(this.hitstopMs, 42);
    this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.45);
    this.renderer.spawnBurstPx(boss.x + boss.width / 2, boss.y + boss.height / 2, '#fb7185', 18, 1.15);

    if (boss.hp <= 0) {
      boss.defeated = true;
      boss.koTimerMs = 600;
      this.kills += 1;
      const pts = 500;
      this.addScore(pts);
      audioController.playSfx('bossRoar');
      this.spawnFloater(`+${pts}`, boss.x + boss.width / 2, boss.y, '#facc15');
    }
    this.emitHud(true);
  }

  private updateCollapse(dtMs: number): void {
    this.collapse.elapsedMs += dtMs;
    const remainingMs = this.collapse.timeToCollapseMs - this.collapse.elapsedMs;

    if (!this.collapse.announcedWarning && remainingMs <= 15000 && remainingMs > 0) {
      this.collapse.announcedWarning = true;
      this.callbacks.onToast({
        icon: '⏱',
        name: 'COLAPSO INMINENTE',
        desc: 'Movete hacia el centro de la arena.',
        color: '#f87171',
      });
    }

    if (remainingMs <= 0) {
      if (!this.collapse.active) {
        this.collapse.active = true;
        this.collapse.pendingQueue = buildCollapseRingTiles(this.tiles, this.collapse.ringIndex);
        this.collapse.ringTimerMs = this.collapse.ringIntervalMs;
        this.collapse.stepTimerMs = 0;
      }

      this.collapse.ringTimerMs -= dtMs;
      if (this.collapse.ringTimerMs <= 0) {
        this.collapse.ringTimerMs = this.collapse.ringIntervalMs;
        this.collapse.ringIndex += 1;
        const nextRing = buildCollapseRingTiles(this.tiles, this.collapse.ringIndex);
        this.collapse.pendingQueue.push(...nextRing);
      }

      if (this.collapse.pendingQueue.length > 0) {
        this.collapse.stepTimerMs -= dtMs;
        if (this.collapse.stepTimerMs <= 0) {
          this.collapse.stepTimerMs = 170;
          const pt = this.collapse.pendingQueue.shift()!;
          if (this.tiles[pt.y]?.[pt.x] !== TileType.WALL) {
            this.collapse.fallingBlocks.push({ gx: pt.x, gy: pt.y, progress: 0 });
          }
        }
      }
    }

    for (let i = this.collapse.fallingBlocks.length - 1; i >= 0; i--) {
      const fb = this.collapse.fallingBlocks[i];
      fb.progress += dtMs / 460;
      if (fb.progress >= 1) {
        this.collapse.fallingBlocks.splice(i, 1);
        if (this.tiles[fb.gy]?.[fb.gx] !== undefined) {
          this.tiles[fb.gy][fb.gx] = TileType.WALL;
          this.gridRevision += 1;
          this.renderer.updateTerrainTile(fb.gx, fb.gy, this.tiles, this.mapVisualSalt, this.dirtTiles, this.wallTheme);

          const pgx = Math.floor((this.player.x + this.player.width / 2) / TILE_SIZE);
          const pgy = Math.floor((this.player.y + this.player.height / 2) / TILE_SIZE);
          if (pgx === fb.gx && pgy === fb.gy) {
            const safe = findSafeCenterTile(this.tiles, this.collapse.fallingBlocks);
            this.player.x = safe.x * TILE_SIZE + (TILE_SIZE - this.player.width) / 2;
            this.player.y = safe.y * TILE_SIZE + (TILE_SIZE - this.player.height) / 2;
            this.damagePlayer('Aplastado por el colapso');
          }

          this.enemies = this.enemies.filter((e) => {
            const egx = Math.floor((e.x + e.width / 2) / TILE_SIZE);
            const egy = Math.floor((e.y + e.height / 2) / TILE_SIZE);
            return !(egx === fb.gx && egy === fb.gy);
          });
          this.bombs = this.bombs.filter((b) => !(b.gx === fb.gx && b.gy === fb.gy));
          this.trampolines = this.trampolines.filter((t) => !(t.gx === fb.gx && t.gy === fb.gy));
        }
      }
    }
  }

  private checkStageClear(): void {
    if (this.stageClearTimerMs > 0) return;
    const aliveEnemies = this.enemies.filter((e) => !e.dying).length;
    const bossAlive = Boolean(this.boss && !this.boss.defeated);

    if (aliveEnemies === 0 && !bossAlive) {
      this.stageClearTimerMs = this.boss ? 580 : 380;
    }
  }

  private damagePlayer(cause: string): void {
    const p = this.player;
    if (p.godMode || p.isInvincible || this.deathCooldownMs > 0 || this.stageClearTimerMs > 0) return;

    if (p.hasShield) {
      p.hasShield = false;
      p.isInvincible = true;
      p.invincibleTimerMs = 1100;
      p.hitFlashMs = 200;
      p.squashX = 0.8;
      p.squashY = 1.2;
      audioController.playSfx('hurt');
      this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.35);
      this.renderer.spawnBurstPx(p.x + p.width / 2, p.y + p.height / 2, '#38bdf8', 14, 1);
      this.spawnFloater('ESCUDO', p.x + p.width / 2, p.y, '#38bdf8');
      this.emitHud(true);
      return;
    }

    // Beast mount absorbs one hit and dismounts cleanly (classic Bomberman rule)
    if (p.mount) {
      const mountDef = MOUNT_DEFS[p.mount];
      p.mount = null;
      p.isJumping = false;
      p.isInvincible = true;
      p.invincibleTimerMs = 1300;
      p.hitFlashMs = 220;
      p.squashX = 0.78;
      p.squashY = 1.24;
      this.hitstopMs = 45;
      audioController.playSfx('hurt');
      this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.45);
      this.renderer.spawnBurstPx(p.x + p.width / 2, p.y + p.height / 2, mountDef.bodyColor, 18, 1.15);
      this.spawnFloater(`${mountDef.name.toUpperCase()} PERDIDO`, p.x + p.width / 2, p.y, mountDef.bodyColor);
      this.emitHud(true);
      return;
    }

    p.health = Math.max(0, p.health - 1);
    p.isInvincible = true;
    p.invincibleTimerMs = 1250;
    p.hitFlashMs = 240;
    p.squashX = 0.78;
    p.squashY = 1.24;
    this.hitstopMs = 55;
    this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.58);
    this.renderer.spawnBurstPx(p.x + p.width / 2, p.y + p.height / 2, '#f87171', 18, 1.1);

    if (p.health <= 0) {
      audioController.playSfx('death');
      this.pendingDeathCause = cause;
      this.deathCooldownMs = 450;
      this.emitHud(true);
    } else {
      audioController.playSfx('hurt');
      this.spawnFloater('-1 ♥', p.x + p.width / 2, p.y, '#f87171');
      this.emitHud(true);
    }
  }

  private finalizeGameOver(): void {
    this.clearAllInputs();
    this.phase = 'gameover';
    audioController.onGameOver();

    if (this.score > this.bestScore) {
      this.bestScore = this.score;
      try {
        localStorage.setItem(STORAGE_BEST_SCORE, String(this.bestScore));
      } catch {
        // ignore
      }
    }
    if (this.level > this.bestLevel) {
      this.bestLevel = this.level;
      try {
        localStorage.setItem(STORAGE_BEST_LEVEL, String(this.bestLevel));
      } catch {
        // ignore
      }
    }

    this.clearSavedGame();
    this.emitHud(true);

    this.callbacks.onGameFinished({
      score: this.score,
      bestScore: this.bestScore,
      level: this.level,
      bestLevel: this.bestLevel,
      elapsedMs: this.elapsedMs,
      runTimeFormatted: formatRunDuration(this.elapsedMs),
      kills: this.kills,
      causeOfDeath: this.pendingDeathCause || 'Daño recibido',
      victory: false,
    });
  }

  private saveGame(): void {
    try {
      const payload: SavedArcadePayload = {
        seed: this.seed,
        level: this.level,
        score: this.score,
        kills: this.kills,
        blocksBroken: this.blocksBroken,
        elapsedMs: this.elapsedMs,
        player: {
          maxBombs: this.player.maxBombs,
          bombRange: this.player.bombRange,
          speed: this.player.speed,
          health: this.player.health,
          maxHealth: this.player.maxHealth,
          hasShield: this.player.hasShield,
          mount: this.player.mount,
          capabilities: [...this.player.capabilities],
        },
      };
      localStorage.setItem(STORAGE_SAVED_GAME, JSON.stringify(payload));
    } catch {
      // ignore
    }
  }

  private clearSavedGame(): void {
    try {
      localStorage.removeItem(STORAGE_SAVED_GAME);
    } catch {
      // ignore
    }
  }

  private addScore(points: number): void {
    this.score += Math.max(0, Math.round(points));
  }

  private spawnFloater(text: string, x: number, y: number, color: string): void {
    this.floaters.push({
      id: this.nextIdCounter++,
      text,
      x,
      y,
      color,
      lifeMs: 750,
      maxLifeMs: 750,
    });
  }

  private updateFloaters(dtMs: number): void {
    for (let i = this.floaters.length - 1; i >= 0; i--) {
      const fl = this.floaters[i];
      fl.lifeMs -= dtMs;
      fl.y -= (dtMs / 1000) * 28;
      if (fl.lifeMs <= 0) {
        this.floaters.splice(i, 1);
      }
    }
  }

  private rectsOverlap(ax: number, ay: number, aw: number, ah: number, bx: number, by: number, bw: number, bh: number): boolean {
    return ax < bx + bw && ax + aw > bx && ay < by + bh && ay + ah > by;
  }

  private updateCamera(): void {
    // Camera smoothing is handled inside CanvasGameRenderer
  }

  private renderFrame(dtSec: number): void {
    this.renderer.render({
      phase: this.phase,
      cameraMode: this.cameraMode,
      tiles: this.tiles,
      dirtTiles: this.dirtTiles,
      gridRevision: this.gridRevision,
      mapSalt: this.mapVisualSalt,
      wallTheme: this.wallTheme,
      bombs: this.bombs,
      explosions: this.explosions,
      items: this.items,
      enemies: this.enemies,
      boss: this.boss,
      player: this.player,
      fallingBlocks: this.collapse.fallingBlocks,
      floaters: this.floaters,
      trampolines: this.trampolines,
      shakeTrauma: this.shakeTrauma,
      animTimeMs: this.animTimeMs,
      dtSec,
      quality: this.quality,
    });
  }

  private launchBombFromGeyser(bomb: BombEntity, geyser: TrampolineEntity): boolean {
    if (bomb.state === 'CARRIED' || bomb.state === 'THROWN') {
      return false;
    }

    const dest = findGeyserBombRandomLandingTile(
      this.tiles,
      this.bombs,
      this.trampolines,
      this.collapse.fallingBlocks,
      geyser.gx,
      geyser.gy
    );

    if (!dest) {
      return false;
    }

    // Activate the geyser immediately into launching eruption
    geyser.phase = 'launching';
    geyser.phaseTimerMs = 460;
    geyser.sparkCooldownMs = 80;

    const ventCx = (geyser.gx + 0.5) * TILE_SIZE;
    const ventCy = (geyser.gy + 0.55) * TILE_SIZE;

    // Visual embers and camera trauma
    this.renderer.spawnVentEmbersPx(ventCx, ventCy, 16, true);
    this.shakeTrauma = Math.max(this.shakeTrauma, 0.38);

    // Audio & Floater feedback
    audioController.playSfx('reward');
    audioController.playSfx('dash');
    this.spawnFloater('¡GÉISER!', ventCx, ventCy - 18, '#38bdf8');

    // Launch the bomb high into the air towards random empty grass/dirt floor
    const dist = Math.hypot(dest.x - geyser.gx, dest.y - geyser.gy);
    bomb.state = 'THROWN';
    bomb.startPx = ventCx;
    bomb.startPy = ventCy - 6;
    bomb.px = bomb.startPx;
    bomb.py = bomb.startPy;
    bomb.gx = geyser.gx;
    bomb.gy = geyser.gy;
    bomb.targetGx = dest.x;
    bomb.targetGy = dest.y;
    bomb.arcProgress = 0;
    bomb.arcDurationMs = Math.max(420, Math.min(850, 320 + dist * 32));
    bomb.maxArcHeight = Math.max(50, Math.min(95, 40 + dist * 3.8));
    bomb.vx = 0;
    bomb.vy = 0;
    bomb.passThroughOwners = [];
    bomb.timerMs = Math.max(bomb.timerMs, 1400);

    return true;
  }

  private updateTrampolines(dtMs: number): void {
    const pGx = Math.floor((this.player.x + this.player.width / 2) / TILE_SIZE);
    const pGy = Math.floor((this.player.y + this.player.height / 2) / TILE_SIZE);

    for (const t of this.trampolines) {
      const ventCx = (t.gx + 0.5) * TILE_SIZE;
      const ventCy = (t.gy + 0.55) * TILE_SIZE;

      // Geyser bomb check: if a bomb is on this geyser, check if it's already charging or needs to start charging
      const bombOnGeyser = this.bombs.find(
        (b) => b.state !== 'CARRIED' && b.state !== 'THROWN' && b.gx === t.gx && b.gy === t.gy
      );

      let someoneOnIt = pGx === t.gx && pGy === t.gy && !this.player.isJumping;

      if (!someoneOnIt) {
        for (const enemy of this.enemies) {
          if (enemy.hp <= 0 || enemy.dying || enemy.isJumping) continue;
          const eGx = Math.floor((enemy.x + enemy.width / 2) / TILE_SIZE);
          const eGy = Math.floor((enemy.y + enemy.height / 2) / TILE_SIZE);
          if (eGx === t.gx && eGy === t.gy) {
            someoneOnIt = true;
            break;
          }
        }
      }

      if (!someoneOnIt && this.boss && !this.boss.defeated) {
        const bGx = Math.floor((this.boss.x + this.boss.width / 2) / TILE_SIZE);
        const bGy = Math.floor((this.boss.y + this.boss.height / 2) / TILE_SIZE);
        if (bGx === t.gx && bGy === t.gy) {
          someoneOnIt = true;
        }
      }

      if (t.phase === 'normal') {
        if (bombOnGeyser) {
          t.phase = 'charging';
          t.phaseTimerMs = 500;
          t.sparkCooldownMs = 80;
          t.activeBombId = bombOnGeyser.id;
          t.chargeTimerMs = 500;
          this.renderer.spawnVentEmbersPx(ventCx, ventCy, 5, false);
        } else if (someoneOnIt) {
          t.phase = 'charging';
          t.phaseTimerMs = 620;
          t.sparkCooldownMs = 80;
          t.activeBombId = null;
          this.renderer.spawnVentEmbersPx(ventCx, ventCy, 4, false);
        }
      } else if (t.phase === 'charging') {
        t.phaseTimerMs -= dtMs;
        t.sparkCooldownMs = (t.sparkCooldownMs ?? 0) - dtMs;
        if (t.sparkCooldownMs <= 0) {
          t.sparkCooldownMs = 110;
          this.renderer.spawnVentEmbersPx(ventCx, ventCy, 3, false);
        }

        // If charging a bomb, verify the bomb is still there
        if (t.activeBombId) {
          const currentBomb = this.bombs.find((b) => b.id === t.activeBombId && b.gx === t.gx && b.gy === t.gy && b.state !== 'CARRIED' && b.state !== 'THROWN');
          if (!currentBomb) {
            t.phase = 'normal';
            t.activeBombId = null;
            t.phaseTimerMs = 0;
            continue;
          }
        }

        if (t.phaseTimerMs <= 0) {
          if (t.activeBombId) {
            const launchBomb = this.bombs.find((b) => b.id === t.activeBombId);
            t.activeBombId = null;
            if (launchBomb) {
              this.launchBombFromGeyser(launchBomb, t);
              continue;
            }
          }
          t.phase = 'launching';
          t.phaseTimerMs = 460;
          t.sparkCooldownMs = 80;
          this.renderer.spawnVentEmbersPx(ventCx, ventCy, 14, true);

          if (pGx === t.gx && pGy === t.gy && !this.player.isJumping) {
            const dirVec = DIR_VECTOR[this.player.dir];
            const dest = findTrampolineLandingTile(
              this.tiles,
              this.bombs,
              t.gx,
              t.gy,
              dirVec.dx,
              dirVec.dy,
              3
            );
            this.player.isJumping = true;
            this.player.jumpProgress = 0;
            this.player.jumpDurationMs = 380;
            this.player.jumpStartPx = this.player.x;
            this.player.jumpStartPy = this.player.y;
            this.player.jumpTargetPx = dest.x * TILE_SIZE + (TILE_SIZE - this.player.width) / 2;
            this.player.jumpTargetPy = dest.y * TILE_SIZE + (TILE_SIZE - this.player.height) / 2;
            this.player.squashX = 0.82;
            this.player.squashY = 1.24;
            audioController.playSfx('reward');
            this.shakeTrauma = Math.max(this.shakeTrauma, 0.3);
          }

          for (const enemy of this.enemies) {
            if (enemy.hp <= 0 || enemy.dying || enemy.isJumping) continue;
            const eGx = Math.floor((enemy.x + enemy.width / 2) / TILE_SIZE);
            const eGy = Math.floor((enemy.y + enemy.height / 2) / TILE_SIZE);
            if (eGx === t.gx && eGy === t.gy) {
              const pVec = DIR_VECTOR[enemy.dir];
              const dest = findTrampolineLandingTile(
                this.tiles,
                this.bombs,
                eGx,
                eGy,
                pVec.dx,
                pVec.dy,
                3
              );
              enemy.isJumping = true;
              enemy.jumpProgress = 0;
              enemy.jumpDurationMs = 360;
              enemy.jumpStartPx = enemy.x;
              enemy.jumpStartPy = enemy.y;
              enemy.jumpTargetPx = dest.x * TILE_SIZE + (TILE_SIZE - enemy.width) / 2;
              enemy.jumpTargetPy = dest.y * TILE_SIZE + (TILE_SIZE - enemy.height) / 2;
              enemy.stunTimerMs = 0;
            }
          }
        }
      } else if (t.phase === 'launching') {
        t.phaseTimerMs -= dtMs;
        t.sparkCooldownMs = (t.sparkCooldownMs ?? 0) - dtMs;
        if (t.sparkCooldownMs <= 0) {
          t.sparkCooldownMs = 95;
          this.renderer.spawnVentEmbersPx(ventCx, ventCy - 8, 3, true);
        }
        if (t.phaseTimerMs <= 0) {
          t.phase = 'normal';
          t.phaseTimerMs = 0;
        }
      }
    }
  }

  public getHudSnapshot(): HudSnapshot {
    const activePlayerBombs = this.bombs.filter((b) => b.owner === 'player').length;
    const remainingCollapseSec = Math.max(0, Math.ceil((this.collapse.timeToCollapseMs - this.collapse.elapsedMs) / 1000));
    const effective = getEffectivePlayerStats(this.player);
    const biome = getWorldBiomeForLevel(this.level);

    return {
      phase: this.phase,
      level: this.level,
      worldIndex: biome.worldIndex,
      worldName: biome.name,
      worldShortLabel: biome.shortLabel,
      wallTheme: this.wallTheme,
      biomeAccent: biome.accentColor,
      score: Math.round(this.score),
      bestScore: Math.round(Math.max(this.bestScore, this.score)),
      bestLevel: Math.max(this.bestLevel, this.level),
      elapsedMs: Math.round(this.elapsedMs),
      kills: this.kills,
      blocksBroken: this.blocksBroken,
      health: this.player.health,
      maxHealth: this.player.maxHealth,
      hasShield: this.player.hasShield,
      dashEnergy: Math.round(this.player.dashEnergy),
      bombsAvailable: Math.max(0, effective.maxBombs - activePlayerBombs),
      maxBombs: effective.maxBombs,
      bombRange: effective.bombRange,
      speed: effective.speed,
      baseMaxBombs: this.player.maxBombs,
      baseBombRange: this.player.bombRange,
      baseSpeed: Number(this.player.speed.toFixed(1)),
      mount: this.player.mount,
      canKick: effective.canKick,
      capabilities: [...this.player.capabilities],
      isBossStage: this.currentIsBoss,
      collapseSecondsLeft: remainingCollapseSec,
      collapseActive: this.collapse.active,
      boss:
        this.boss && !this.boss.defeated
          ? {
              bossType: this.boss.bossType,
              name: this.boss.name,
              hp: this.boss.hp,
              maxHp: this.boss.maxHp,
              trailingHp: this.boss.trailingHp,
              phase: this.boss.phase,
            }
          : null,
      godMode: this.player.godMode,
      quality: this.quality,
      carryingBomb: Boolean(this.player.carryingBombId),
      cameraMode: this.cameraMode,
    };
  }

  private emitHud(force: boolean): void {
    const snap = this.getHudSnapshot();
    const hash = `${snap.phase}|${snap.level}|${snap.worldIndex}|${snap.score}|${snap.health}|${snap.hasShield}|${Math.floor(snap.dashEnergy / 10)}|${snap.bombsAvailable}/${snap.maxBombs}|${snap.bombRange}|${snap.speed}|${snap.mount ?? 'none'}|${snap.capabilities.join(',')}|${snap.collapseSecondsLeft}|${snap.boss?.hp ?? -1}|${snap.godMode}|${snap.carryingBomb}|${snap.cameraMode}`;
    if (!force && hash === this.lastHudHash) return;
    this.lastHudHash = hash;
    this.callbacks.onHudChange(snap);
  }
}
