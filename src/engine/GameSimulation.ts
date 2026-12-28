import { createRng, generateArcadeStage } from '../game/dungeon';
import {
  buildArenaLevelSeed,
  getSavedArenaCustomMap,
  resolveArenaBiomeTheme,
  resolveArenaPresetGeneration,
  type ArenaBiomeChoice,
  type ArenaMapPresetId,
} from '../game/arenaMaps';
import { ensureWaterRailsHaveWalkablePlanks } from '../game/minecart';
import {
  getMapSpawnPoints,
  isCustomMapPlayable,
  isWoodStairsCell,
  loadLevelOverride,
  normalizeCustomMapData,
  type CustomMapData,
} from '../game/mapEditor';
import {
  autoDecorateMap,
  computeContextualWallDecorations,
  createPropRuntimeStates,
  pushCombatDecal,
  reactPropsToBlast,
  rustlePropsNearEntity,
  tickPropRuntimeStates,
  type CombatDecal,
  type ContextualWallAttachment,
  type MapProp,
  type PropRuntimeState,
} from '../game/mapProps';
import type { AnyFloorTileKey } from './floorSpriteRegistry';
import {
  isHazardousFloorKey,
  isLavaSurfaceKey,
  isWaterSurfaceKey,
  type OrthoTileKey,
} from './orthogonalAutotileAtlas';
import { resolveEffectiveFloorTheme } from '../game/floorBiomePalette';
import { getBotRosterExcluding, getCharacterDef } from '../game/characters';
import { ExplosionAfterglow } from '../game/lighting';
import {
  applyScoreDelta,
  computeMatchStandings,
  computeTeamLives,
  evaluateObjectiveClearOutcome,
  getGameModeDef,
  getPlayerRosterBlueprint,
  getSharedTeamPowerupBonus,
  getSurvivalWaveConfig,
  isCoopSquadDefeated,
  isPlayerStillInMatch,
  isSquadDefeated,
  pickSurvivalWaveBuff,
  resolveFfaWinner,
  resolveMatchSessionPolicy,
  resolveTeams2v2Winner,
  shouldClearCampaignSaveOnFinish,
  shouldHarmTargetInMode,
  normalizeMatchRuleset,
  type MatchRulesetConfig,
  type ModeSessionPolicy,
  type ObjectiveClearAction,
  shouldSharePowerupWith,
} from '../game/modes';
import {
  CONVEYOR_ENTITY_SPEED_MULT,
  TRAP_BOOST_BOMB_SPEED,
  TRAP_BOOST_BUFF_MS,
  TRAP_COOLDOWN_MS,
  TRAP_FROST_BOMB_EXTEND_MS,
  TRAP_FROST_STUN_MS,
  TRAP_SPIKE_BOMB_FUSE_MS,
  type ConveyorCarryState,
  directionToVector,
  generateArenaMechanics,
  pickBoostTrapDirection,
  stepConveyorCarryEntity,
  stepConveyorPushBomb,
  stepPressureTrap,
} from '../game/arenaMechanics';
import {
  createBossTelegraphZone,
  getBossTelegraphSpec,
  stepBossTelegraphs,
  type BossTelegraphZone,
} from '../game/bossTelegraphs';
import {
  BOSS_DEFEAT_DURATION_MS,
  ENEMY_DEFEAT_DURATION_MS,
  PET_HURT_DEFEAT_MS,
  PLAYER_DEFEAT_DURATION_MS,
  createMountTransitionState,
  stepMountTransitionState,
} from '../game/entityAnims';
import {
  ITEM_BURN_IMMUNE_MS,
  RUBBER_MAX_BOUNCES,
  SKULL_CURSE_META,
  computeLineBombPlacements,
  createSkullCurse,
  invertDirection,
  pickRandomSkullCurse,
  reflectRubberBombVelocity,
  shouldExplosionBurnPickup,
  stepSkullCurse,
  stopOwnedSlidingBombs,
} from '../game/classicMechanics';
import {
  BOSS_STAGE_INTERVAL,
  CLASSIC_ARENA_PALETTE,
  MOUNT_DEFS,
  PLAYER_CAPS,
  POWERUP_META,
  WORLD_BIOMES,
  applyPowerupToPlayer,
  getEffectivePlayerStats,
  getWorldBiomeByTheme,
  getWorldBiomeForLevel,
  resolveStageBiomeConfig,
} from '../game/powerups';
import { getSavedSkinForCharacter, isValidSkinId, saveSkinForCharacter } from '../game/skins';
import {
  BOSS_CONFIG,
  ENEMY_BASE_STATS,
  ENEMY_BEHAVIOR_PARAMS,
  canBossWalkDirect,
  canOccupyRect,
  canOccupyTile,
  chooseEnemyDirection,
  computeExplosionCells,
  findBossPathNextStep,
  findGeyserBombRandomLandingTile,
  findMountJumpLandingTile,
  findReachableBossStalkTile,
  findSafeEntitySpawnTile,
  findBotBreachBlockTarget,
  findBotPathDirection,
  findBotSearchTile,
  findNearestReachableBlockTarget,
  shouldBotRetreat,
  getBotPersonalityForPlayerIndex,
  getBotReachableDistanceMap,
  findBotSupportTile,
  findBestRescueApproachTile,
  getBotRescueScoreBonus,
  getBotTargetPriority,
  shouldBotCommitToRescue,
  shouldBotHoldForRescue,
  isSafeEntitySpawnTile,
  findThrowLandingTile,
  findTrampolineLandingTile,
  formatRunDuration,
  getBossPhase,
  getEnemyBiomeProfile,
  getPlayerSpawnSafetyZoneBlockedTiles,
  isOutsidePlayerSpawnSafetyZones,
  isBossOverWall,
  isBossStage,
  moveBossSmoothly,
  movePlayerWithCornerAssist,
  pickEnemyBehavior,
  resolvePlayablePlayerSpawns,
} from '../game/rules';
import {
  buildDeathEchoSnapshotFromPlayer,
  clearDeathEchoSnapshot,
  computeDeathEchoCombatStats,
  isAdventureDeathEchoMode,
  loadDeathEchoSnapshot,
  mergeRestoredPlayerStats,
  saveDeathEchoSnapshot,
  shouldSpawnDeathEchoOnLevel,
  type DeathEchoSnapshot,
} from '../game/deathEcho';
import {
  PET_VARIANTS,
  awardPetXp,
  createPetState,
  getPetEffectiveBonuses,
  handlePetDamageAbsorption,
  petVariantToPowerupId,
  stepPetRecovery,
  togglePetMountedStance,
} from '../game/pets';
import { stepPetFollowMovement } from '../game/petMovement';
import { buildTerrainBarrierGrid } from '../game/terrainBarriers';
import {
  BOMB_VARIANTS,
  computeBombExplosionCells,
  consumeBombAmmo,
  countPlayerOwnedBombs,
  createInitialBombStock,
  cycleActiveBombVariant,
  findClusterScatterTiles,
  getChainCascadeDelayMs,
  getChainSlowMoSpec,
  hasBombAmmo,
  isThermalShockBombPair,
  normalizeBombStock,
  resolveBombRangeWithBoost,
  resolveBombTrapSynergy,
  shouldTriggerChainOnBomb,
} from '../game/bombs';
import {
  BombEntity,
  BombVariantId,
  BotPersonalityId,
  BossEntity,
  CameraMode,
  CapabilityId,
  CharacterId,
  CharacterSkinId,
  CastleCourtyardLayout,
  ConveyorBelt,
  Direction,
  EnemyEntity,
  ExplosionEntity,
  FloatingText,
  FloorLevel,
  GameModeId,
  GamePhase,
  GameSummary,
  GridPoint,
  HudSnapshot,
  ItemPickup,
  MinecartEntity,
  MountId,
  PetStatus,
  PetVariantId,
  PlayerControlSlot,
  PlayerState,
  PowerupId,
  PressureTrap,
  QualityLevel,
  RailSegment,
  SonarPing,
  TILE_SIZE,
  TeamId,
  TempBuffId,
  TileType,
  TrampolineEntity,
  WallThemeId,
} from '../game/types';
import { areOnSameFloor } from '../game/platforms';
import {
  applyDamageToMinecart,
  buildRailMap,
  buildCustomMinecartTrackNetwork,
  generateMinecartTrackNetwork,
  getBotMinecartInput,
  getMinecartObstacleTileKeys,
  getMinecartRamComboBonus,
  getRailSegmentAtPlayer,
  mountMinecartOnRail,
  railKey,
  resolveMinecartEnemyImpact,
  resolveMinecartVsMinecartBounce,
  stepMinecartMovement,
} from '../game/minecart';
import { audioController } from './audioController';
import { CanvasGameRenderer } from './CanvasGameRenderer';
import { getDestructibleParticleColor } from './sprites2d';
import { createPlayerActionAnim, stepPlayerActionAnim } from './spriteManifest';
import {
  computeAccessibleTileMask,
  computeObserverTileKey,
  directionToAngle,
  getBossVisionProfile,
  getEnemyVisionProfile,
  getPlayerVisionProfile,
  isRectVisibleInCone,
  stepAngleToward,
} from '../game/vision';

const STORAGE_BEST_LEVEL = 'bombermanBestLevelV10';
const STORAGE_BEST_SCORE = 'bombermanBestScoreV10';
const STORAGE_BEST_SURVIVAL_WAVE = 'bombermanBestSurvivalWaveV10';
const STORAGE_SAVED_GAME = 'bombermanArcadeSaveV10';
const STORAGE_QUALITY = 'bombermanQualityV63';

interface SavedArcadePayload {
  seed: string;
  customMap?: CustomMapData | null;
  level: number;
  score: number;
  kills: number;
  blocksBroken: number;
  elapsedMs: number;
  player: {
    characterId?: CharacterId;
    maxBombs: number;
    bombRange: number;
    speed: number;
    health: number;
    maxHealth: number;
    hasShield: boolean;
    mount: MountId | null;
    pet?: {
      variant: PetVariantId;
      level: 1 | 2 | 3;
      xp: number;
      status: PetStatus;
      mounted: boolean;
      recoveryTimerMs: number;
    } | null;
    capabilities: CapabilityId[];
    visionLevel?: number;
    activeBombVariant?: BombVariantId;
    bombStock?: Partial<Record<BombVariantId, number>>;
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
  private gameMode: GameModeId = 'roguelike';
  private selectedCharacterId: CharacterId = 'classic';
  private selectedSkinId: CharacterSkinId = 'original';
  private localP2Enabled = false;
  private localP2CharacterId: CharacterId = 'ignis';
  private quality: QualityLevel = 'medium';
  private seed = 'boot';
  private level = 1;
  private score = 0;
  private bestScore = 0;
  private bestLevel = 0;
  private bestSurvivalWave = 0;
  private kills = 0;
  private blocksBroken = 0;
  private elapsedMs = 0;
  private matchTimeLeftMs = 0;
  private survivalWave = 1;
  private waveBreatherMs = 0;
  private survivalWaveSpawnPending = false;
  private teamScores: { alpha: number; beta: number } = { alpha: 0, beta: 0 };
  private teamLives: { alpha: number; beta: number } = { alpha: 4, beta: 4 };
  private lastWinnerBannerLabel: string | undefined = undefined;
  private currentIsBoss = false;
  private currentIsMiniBoss = false;

  /** Original arena grid used by map layout, spawns, enemies and stage rules. */
  private tiles: TileType[][] = [];
  private tileRotations: number[][] = [];
  private floorSprites: (AnyFloorTileKey | null)[][] = [];
  private floorRotations: number[][] = [];
  private platformOverlays: (OrthoTileKey | null)[][] = [];
  private edgeStairs: (number | null)[][] = [];
  private terrainBarriers = buildTerrainBarrierGrid([], []);
  private woodStairsBlockedKeys = new Set<string>();
  private hazardBlockedKeys = new Set<string>();
  private voidMask: boolean[][] = [];
  private activeCustomMap: CustomMapData | null = null;
  private arenaPresetId: ArenaMapPresetId = 'auto';
  private arenaBiomeChoice: ArenaBiomeChoice = 'auto';
  private activeMapProps: MapProp[] = [];
  private propRuntimeStates = new Map<string, PropRuntimeState>();
  private combatDecals: CombatDecal[] = [];
  private contextualDecorations: ContextualWallAttachment[] = [];
  private activeRuleset: MatchRulesetConfig | null = null;
  private castleLayout: CastleCourtyardLayout | null = null;
  private dirtTiles: boolean[][] = [];
  private gridRevision = 0;
  private mapVisualSalt = 0;
  private wallTheme: WallThemeId = 'stone';
  private wallThemes: (WallThemeId | null)[][] = [];
  private floorTheme: WallThemeId = 'stone';
  private floorThemes: (WallThemeId | null)[][] = [];
  private lastAnnouncedWorldIndex = 0;
  /*
   * FUTURE MECHANIC — MAP COLLAPSE (DISABLED)
   * This system is intentionally inactive on the enlarged 30x26 areas.
   * To adapt it for a future mode, restore the state and level reset below,
   * then call the retained updateCollapse routine only from that mode.
   *
   * private collapse: MapCollapseState = initMapCollapse(false);
   */

  private player: PlayerState;
  private players: PlayerState[] = [];
  private levelPlayerSpawnZones: GridPoint[] = [];
  private levelPlayerSpawnBlockedTiles = new Set<string>();

  private bombs: BombEntity[] = [];
  private explosions: ExplosionEntity[] = [];
  private afterglows: ExplosionAfterglow[] = [];
  private items: ItemPickup[] = [];
  private enemies: EnemyEntity[] = [];
  private boss: BossEntity | null = null;
  private floaters: FloatingText[] = [];
  private trampolines: TrampolineEntity[] = [];
  private conveyors: ConveyorBelt[] = [];
  private traps: PressureTrap[] = [];
  private mechanicToggles = {
    skullsEnabled: true,
    itemBurnEnabled: true,
    rubberBombsEnabled: true,
    lineBombEnabled: true,
  };
  private bossTelegraphs: BossTelegraphZone[] = [];
  private rails: RailSegment[] = [];
  private railMap: Map<string, RailSegment> = new Map();
  private minecarts: MinecartEntity[] = [];
  private playerMinecartDesiredDir = new Map<string, Direction | null>();
  private cartRamCooldownMs = new Map<string, number>();
  private minecartRamCombo = new Map<string, number>();
  private sonarPings: SonarPing[] = [];
  private sonarRevealMs = 0;
  private petOwnerTiles = new Map<string, { cur: GridPoint; prev: GridPoint }>();
  private playerStepDustCooldownMs = new Map<string, number>();
  private playerCornerSparkCooldownMs = new Map<string, number>();
  private conveyorCarryStates = new Map<string, ConveyorCarryState>();
  private conveyorSparkCooldownMs = new Map<string, number>();
  private playerManualInputDirs = new Map<string, { dx: number; dy: number } | null>();
  private nextIdCounter = 1;
  private enemyStandbyMaskBuf: Uint8Array = new Uint8Array(0);
  private enemyStandbyQueueBuf: Int32Array = new Int32Array(0);
  private cachedStandbyRevision = -1;
  private cachedStandbyPlayerKey = '';
  private cachedStandbyGridW = 0;
  private cachedStandbyGridH = 0;

  private hitstopMs = 0;
  private slowMoTimerMs = 0;
  private slowMoScale = 1;
  private geyserLaunchCombo = 0;
  private geyserComboTimerMs = 0;
  private shakeTrauma = 0;

  private keysPressed = new Set<string>();
  private dirOrder: Direction[] = [];
  private p2DirOrder: Direction[] = [];
  private touchVector = { x: 0, y: 0 };
  private keyDownBound: (e: KeyboardEvent) => void;
  private keyUpBound: (e: KeyboardEvent) => void;
  private blurBound: () => void;
  private visibilityBound: () => void;

  private deathCooldownMs = 0;
  private stageClearTimerMs = 0;
  private pendingStageClearAction: ObjectiveClearAction = 'none';
  private stageTransitionInFlight = false;
  private initialObjectiveCount = 0;
  private sessionPolicy: ModeSessionPolicy = resolveMatchSessionPolicy({
    gameMode: 'roguelike',
    isCustomMap: false,
    isEditorTest: false,
  });
  private pendingDeathCause = '';
  private pendingVictory = false;
  private activeDeathEchoSnapshot: DeathEchoSnapshot | null = loadDeathEchoSnapshot();

  constructor(mountEl: HTMLElement, callbacks: SimulationCallbacks) {
    this.mountEl = mountEl;
    this.callbacks = callbacks;
    this.renderer = new CanvasGameRenderer(mountEl);

    this.loadPersistentMeta();
    this.player = this.createInitialPlayer('classic', 'p1', 'local1', 'none');
    this.players = [this.player];

    this.keyDownBound = this.handleKeyDown.bind(this);
    this.keyUpBound = this.handleKeyUp.bind(this);
    this.blurBound = this.clearAllInputs.bind(this);
    this.visibilityBound = () => {
      if (document.hidden) this.clearAllInputs();
    };
  }

  private createInitialPlayer(
    characterId: CharacterId = 'classic',
    id = 'p1',
    controlSlot: PlayerControlSlot = 'local1',
    team: TeamId = 'none',
    displayName?: string,
    startingLives = 1
  ): PlayerState {
    const charDef = getCharacterDef(characterId);
    const st = charDef.stats;
    const stock = createInitialBombStock();
    let activeBombVariant: BombVariantId = 'classic';
    if (st.startingSpecialBomb) {
      stock[st.startingSpecialBomb.variant] = st.startingSpecialBomb.bonusAmmo;
      activeBombVariant = st.startingSpecialBomb.variant;
    }

    return {
      id,
      name: displayName ?? charDef.name,
      characterId,
      skinId: controlSlot === 'local1' ? this.selectedSkinId : 'original',
      controlSlot,
      team,
      x: TILE_SIZE + 9,
      y: TILE_SIZE + 9,
      floorLevel: 0,
      width: 30,
      height: 30,
      dir: 'down',
      isMoving: false,
      walkCycle: 0,
      speed: this.activeRuleset
        ? Math.round(st.speed * this.activeRuleset.startingSpeedMult)
        : st.speed,
      maxBombs: this.activeRuleset
        ? Math.max(st.maxBombs, this.activeRuleset.startingBombs)
        : st.maxBombs,
      bombRange: this.activeRuleset
        ? Math.max(st.bombRange, this.activeRuleset.startingRange)
        : st.bombRange,
      health: st.maxHealth,
      maxHealth: st.maxHealth,
      hasShield: st.startsWithShield,
      mount: null,
      pet: null,
      capabilities: [],
      dashEnergy: 100,
      maxDashEnergy: 100,
      isDashing: false,
      dashTimerMs: 0,
      isJumping: false,
      jumpProgress: 0,
      jumpDurationMs: 240,
      jumpStartPx: TILE_SIZE + 9,
      jumpStartPy: TILE_SIZE + 9,
      jumpTargetPx: TILE_SIZE + 9,
      jumpTargetPy: TILE_SIZE + 9,
      dashGhostTrails: [],
      isInvincible: false,
      invincibleTimerMs: 0,
      hitFlashMs: 0,
      squashX: 1,
      squashY: 1,
      carryingBombId: null,
      actionAnim: null,
      godMode: false,
      visionLevel: st.visionLevel,
      visionAngle: directionToAngle('down'),
      activeBombVariant,
      bombStock: stock,
      ridingMinecartId: null,
      score: 0,
      kills: 0,
      deaths: 0,
      livesLeft: startingLives,
      isDead: false,
      isDowned: false,
      reviveProgressMs: 0,
      botCooldownMs: 320,
      tempBuffs: [],
    };
  }

  private loadPersistentMeta(): void {
    try {
      this.bestLevel = Math.max(0, Number(localStorage.getItem(STORAGE_BEST_LEVEL) || 0));
      this.bestScore = Math.max(0, Number(localStorage.getItem(STORAGE_BEST_SCORE) || 0));
      this.bestSurvivalWave = Math.max(0, Number(localStorage.getItem(STORAGE_BEST_SURVIVAL_WAVE) || 0));
      this.selectedSkinId = getSavedSkinForCharacter(this.selectedCharacterId);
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

  public getMatchConfig(): {
    gameMode: GameModeId;
    characterId: CharacterId;
    skinId: CharacterSkinId;
    localP2: boolean;
    localP2CharacterId: CharacterId;
  } {
    return {
      gameMode: this.gameMode,
      characterId: this.selectedCharacterId,
      skinId: this.selectedSkinId,
      localP2: this.localP2Enabled,
      localP2CharacterId: this.localP2CharacterId,
    };
  }

  public setMatchConfig(cfg: {
    gameMode?: GameModeId;
    characterId?: CharacterId;
    skinId?: CharacterSkinId;
    localP2?: boolean;
    localP2CharacterId?: CharacterId;
  }): void {
    let characterChanged = false;
    let skinChanged = false;
    if (cfg.gameMode) {
      this.gameMode = cfg.gameMode;
    }
    if (cfg.characterId && cfg.characterId !== this.selectedCharacterId) {
      this.selectedCharacterId = cfg.characterId;
      this.selectedSkinId = getSavedSkinForCharacter(cfg.characterId);
      characterChanged = true;
      skinChanged = true;
    }
    if (cfg.skinId && isValidSkinId(cfg.skinId) && cfg.skinId !== this.selectedSkinId) {
      this.selectedSkinId = cfg.skinId;
      saveSkinForCharacter(this.selectedCharacterId, cfg.skinId);
      skinChanged = true;
    }
    if (typeof cfg.localP2 === 'boolean') {
      this.localP2Enabled = cfg.localP2;
    }
    if (cfg.localP2CharacterId) {
      this.localP2CharacterId = cfg.localP2CharacterId;
    }
    if (this.phase === 'title' && (characterChanged || skinChanged)) {
      this.player.characterId = this.selectedCharacterId;
      this.player.skinId = this.selectedSkinId;
      this.player.name = getCharacterDef(this.selectedCharacterId).name;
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
    this.activeCustomMap = null;
    this.sessionPolicy = resolveMatchSessionPolicy({
      gameMode: this.gameMode,
      isCustomMap: false,
      isEditorTest: false,
    });
    this.stageClearTimerMs = 0;
    this.pendingStageClearAction = 'none';
    this.stageTransitionInFlight = false;
    this.initialObjectiveCount = 0;
    this.activeMapProps = [];
    this.propRuntimeStates = new Map();
    this.combatDecals = [];
    this.contextualDecorations = [];
    this.activeRuleset = null;
    this.player = this.createInitialPlayer(this.selectedCharacterId, 'p1', 'local1', 'none');
    this.players = [this.player];
    this.afterglows = [];
    this.loadLevel(1, 'showcase-classic-01');
    this.emitHud(true);
  }

  public startNewGame(
    optionsOrLevel?:
      | number
      | {
          initialLevel?: number;
          gameMode?: GameModeId;
          characterId?: CharacterId;
          localP2?: boolean;
          localP2CharacterId?: CharacterId;
          customMap?: CustomMapData;
          ruleset?: MatchRulesetConfig | null;
          arenaPresetId?: ArenaMapPresetId;
          arenaBiomeChoice?: ArenaBiomeChoice;
          isEditorTest?: boolean;
        }
  ): void {
    this.clearAllInputs();

    const opts = typeof optionsOrLevel === 'number' ? { initialLevel: optionsOrLevel } : (optionsOrLevel ?? {});
    const startLv = Math.max(1, Math.floor(opts.initialLevel ?? 1));
    if (opts.arenaPresetId) this.arenaPresetId = opts.arenaPresetId;
    if (opts.arenaBiomeChoice) this.arenaBiomeChoice = opts.arenaBiomeChoice;
    const requestedCustom =
      opts.customMap ??
      (this.arenaPresetId === 'saved_custom' ? getSavedArenaCustomMap() ?? undefined : undefined);
    this.activeCustomMap = requestedCustom ? normalizeCustomMapData(requestedCustom) : null;
    if (opts.gameMode) this.gameMode = opts.gameMode;
    if (opts.characterId) this.selectedCharacterId = opts.characterId;
    if (typeof opts.localP2 === 'boolean') this.localP2Enabled = opts.localP2;
    if (opts.localP2CharacterId) this.localP2CharacterId = opts.localP2CharacterId;

    this.sessionPolicy = resolveMatchSessionPolicy({
      gameMode: this.gameMode,
      isCustomMap: Boolean(this.activeCustomMap),
      isEditorTest: Boolean(opts.isEditorTest),
    });
    if (this.sessionPolicy.savesCampaignProgress) {
      this.clearSavedGame();
    }

    const modeDef = getGameModeDef(this.gameMode);
    const isPvpMode = this.gameMode === 'ffa' || this.gameMode === 'teams2v2';
    const rawRuleset = opts.ruleset ?? this.activeCustomMap?.defaultRules ?? null;
    const normalizedRules = rawRuleset ? normalizeMatchRuleset(rawRuleset) : null;
    this.activeRuleset = isPvpMode && normalizedRules ? normalizedRules : null;
    this.mechanicToggles = {
      skullsEnabled: normalizedRules ? normalizedRules.skullsEnabled !== false : true,
      itemBurnEnabled: normalizedRules ? normalizedRules.itemBurnEnabled !== false : true,
      rubberBombsEnabled: normalizedRules ? normalizedRules.rubberBombsEnabled !== false : true,
      lineBombEnabled: normalizedRules ? normalizedRules.lineBombEnabled !== false : true,
    };

    const effectiveLives = this.activeRuleset ? this.activeRuleset.startingLives : modeDef.startingLives;
    const effectiveDurationMs = this.activeRuleset
      ? this.activeRuleset.matchDurationSec * 1000
      : modeDef.matchDurationMs;

    this.seed = `${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
    this.level = startLv;
    this.score = 0;
    this.kills = 0;
    this.blocksBroken = 0;
    this.elapsedMs = 0;
    this.matchTimeLeftMs = effectiveDurationMs;
    this.survivalWave = 1;
    this.waveBreatherMs = 0;
    this.teamScores = { alpha: 0, beta: 0 };
    this.teamLives = { alpha: effectiveLives, beta: effectiveLives };
    this.lastAnnouncedWorldIndex = 0;
    this.deathCooldownMs = 0;
    this.pendingDeathCause = '';
    this.pendingVictory = false;
    this.lastWinnerBannerLabel = undefined;
    this.afterglows = [];

    const otherChars = getBotRosterExcluding(this.selectedCharacterId);
    const roster = getPlayerRosterBlueprint({
      mode: this.gameMode,
      p1CharacterId: this.selectedCharacterId,
      localP2Enabled: this.localP2Enabled,
      localP2CharacterId: this.localP2CharacterId,
      otherCharacters: otherChars,
      characterName: (cid) => getCharacterDef(cid).name,
    });
    this.players = roster.map((slot) =>
      this.createInitialPlayer(slot.characterId, slot.id, slot.controlSlot, slot.team, slot.name, effectiveLives)
    );
    this.player = this.players[0];
    this.teamLives = computeTeamLives(this.players);

    this.cameraMode = 'tactical';
    this.phase = 'playing';
    this.loadLevel(startLv, this.seed);
    audioController.onGameStart();
    audioController.playSfx('click');
    if (this.sessionPolicy.savesCampaignProgress) {
      this.saveGame();
    } else if (this.sessionPolicy.sessionKind === 'custom_map' || this.sessionPolicy.sessionKind === 'editor_test') {
      this.callbacks.onToast({
        icon: '★',
        name: (this.activeCustomMap?.name || 'MAPA PERSONALIZADO').toUpperCase(),
        desc:
          this.sessionPolicy.sessionKind === 'editor_test'
            ? 'Prueba del editor · Sin progresión de campaña'
            : 'Mapa personalizado · Sin progresión de campaña',
        color: '#38bdf8',
      });
    } else {
      this.callbacks.onToast({
        icon: '★',
        name: modeDef.name.toUpperCase(),
        desc: modeDef.tagline,
        color: modeDef.accentColor,
      });
    }
    this.emitHud(true);
    this.mountEl.focus();
  }

  public startCustomMap(
    value: CustomMapData,
    options?: {
      gameMode?: GameModeId;
      localP2?: boolean;
      localP2CharacterId?: CharacterId;
      ruleset?: MatchRulesetConfig | null;
    }
  ): boolean {
    const customMap = normalizeCustomMapData(value);
    if (!customMap || !isCustomMapPlayable(customMap)) return false;
    this.startNewGame({
      initialLevel: 1,
      gameMode: options?.gameMode ?? 'roguelike',
      characterId: this.selectedCharacterId,
      localP2: options?.localP2 ?? this.localP2Enabled,
      localP2CharacterId: options?.localP2CharacterId ?? this.localP2CharacterId,
      customMap: { ...customMap, targetLevel: null },
      ruleset: options?.ruleset ?? customMap.defaultRules ?? null,
      isEditorTest: false,
    });
    return true;
  }

  public startLevelEditorMap(value: CustomMapData, level: number): boolean {
    const customMap = normalizeCustomMapData(value);
    if (!customMap || !isCustomMapPlayable(customMap)) return false;
    const targetLevel = Math.max(1, Math.min(28, Math.floor(level)));
    this.startNewGame({
      initialLevel: targetLevel,
      gameMode: 'roguelike',
      characterId: this.selectedCharacterId,
      customMap: { ...customMap, targetLevel },
      isEditorTest: true,
    });
    return true;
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
      const restoredCustomMap = saved.customMap ? normalizeCustomMapData(saved.customMap) : null;
      this.activeCustomMap = restoredCustomMap && isCustomMapPlayable(restoredCustomMap) ? restoredCustomMap : null;

      this.gameMode = 'roguelike';
      this.sessionPolicy = resolveMatchSessionPolicy({
        gameMode: 'roguelike',
        isCustomMap: Boolean(this.activeCustomMap),
        isEditorTest: false,
      });
      this.stageClearTimerMs = 0;
      this.pendingStageClearAction = 'none';
      this.stageTransitionInFlight = false;
      this.lastWinnerBannerLabel = undefined;
      const savedChar: CharacterId =
        saved.player.characterId === 'ignis' ||
        saved.player.characterId === 'volt' ||
        saved.player.characterId === 'titan' ||
        saved.player.characterId === 'classic'
          ? saved.player.characterId
          : 'classic';
      this.selectedCharacterId = savedChar;
      const roster = getPlayerRosterBlueprint({
        mode: 'roguelike',
        p1CharacterId: savedChar,
        localP2Enabled: false,
        localP2CharacterId: this.localP2CharacterId,
        otherCharacters: getBotRosterExcluding(savedChar),
        characterName: (cid) => getCharacterDef(cid).name,
      });
      this.players = roster.map((slot) =>
        this.createInitialPlayer(slot.characterId, slot.id, slot.controlSlot, slot.team, slot.name, getGameModeDef('roguelike').startingLives)
      );
      this.player = this.players[0];
      this.teamLives = computeTeamLives(this.players);
      this.player.maxBombs = saved.player.maxBombs;
      this.player.bombRange = saved.player.bombRange;
      this.player.speed = saved.player.speed;
      this.player.health = Math.max(1, saved.player.health);
      this.player.maxHealth = saved.player.maxHealth;
      this.player.hasShield = saved.player.hasShield;
      const savedMount = saved.player.mount as string | null;
      if (saved.player.pet) {
        const restored = createPetState(saved.player.pet.variant, this.player.x, this.player.y, 'down');
        awardPetXp(restored, saved.player.pet.xp || 0);
        restored.status = saved.player.pet.status === 'injured' ? 'injured' : 'healthy';
        restored.mounted = restored.status === 'healthy' ? Boolean(saved.player.pet.mounted) : false;
        restored.recoveryTimerMs = restored.status === 'injured' ? Math.max(1000, saved.player.pet.recoveryTimerMs || restored.recoveryDurationMs) : 0;
        this.player.pet = restored;
        this.player.mount = restored.status === 'healthy' && restored.mounted ? 'beast' : null;
      } else if (savedMount === 'beast' || savedMount === 'dino' || savedMount === 'louie') {
        this.player.pet = createPetState('amber', this.player.x, this.player.y, 'down');
        this.player.mount = 'beast';
      } else {
        this.player.pet = null;
        this.player.mount = null;
      }
      this.player.capabilities = Array.isArray(saved.player.capabilities) ? saved.player.capabilities : [];
      this.player.visionLevel = Math.max(0, Math.min(PLAYER_CAPS.maxVision, saved.player.visionLevel ?? 0));
      const restoredStock = normalizeBombStock(saved.player.bombStock);
      this.player.bombStock = restoredStock;
      const savedVar = saved.player.activeBombVariant;
      this.player.activeBombVariant =
        savedVar && savedVar in BOMB_VARIANTS && hasBombAmmo(restoredStock, savedVar) ? savedVar : 'classic';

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

  public setTopHudInsetPx(px: number): void {
    this.renderer.setTopHudInsetPx(px);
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
    this.triggerActionForPlayer(this.player);
  }

  private getRailForMinecartMount(p: PlayerState): RailSegment | null {
    if (this.phase !== 'playing' || p.isDead || p.isDowned || p.isJumping || p.ridingMinecartId) {
      return null;
    }
    return getRailSegmentAtPlayer({
      playerX: p.x,
      playerY: p.y,
      playerWidth: p.width,
      playerHeight: p.height,
      railMap: this.railMap,
      floorLevel: p.floorLevel,
    });
  }

  private mountMinecartForPlayer(p: PlayerState, emitFx = true): boolean {
    const rail = this.getRailForMinecartMount(p);
    if (!rail) return false;

    const occupied = this.minecarts.some(
      (c) => c.hp > 0 && c.riderPlayerId !== null && c.gx === rail.gx && c.gy === rail.gy && areOnSameFloor(c.floorLevel, p.floorLevel)
    );
    if (occupied) return false;

    const playerId = p.id || 'p1';
    const cart = mountMinecartOnRail({
      id: `cart_mount_${this.level}_${this.nextIdCounter++}`,
      playerId,
      rail,
      facingDir: p.dir,
      floorLevel: (p.floorLevel ?? 0) as FloorLevel,
    });
    this.minecarts.push(cart);
    p.ridingMinecartId = cart.id;
    p.isDashing = false;
    p.x = cart.x + (cart.width - p.width) / 2;
    p.y = cart.y + (cart.height - p.height) / 2;
    p.dir = cart.dir;
    this.playerMinecartDesiredDir.set(playerId, null);

    if (emitFx && p.controlSlot !== 'ai') {
      audioController.playSfx('click');
      this.renderer.spawnBurstPx(
        cart.x + cart.width / 2,
        cart.y + cart.height / 2 + 8,
        '#fbbf24',
        10,
        0.9,
        (cart.floorLevel ?? 0) as 0 | 1
      );
      this.spawnFloater(
        '¡EN VAGÓN!',
        cart.x + cart.width / 2,
        cart.y - 10,
        '#fbbf24',
        (cart.floorLevel ?? 0) as FloorLevel
      );
      this.emitHud(true);
    }
    return true;
  }

  private dismountMinecart(p: PlayerState, emitFx = true): boolean {
    if (!p.ridingMinecartId) return false;
    const cartId = p.ridingMinecartId;
    const cart = this.minecarts.find((c) => c.id === cartId);
    if (cart && (cart.isAirborne || cart.elevation > 0)) {
      if (emitFx && p.controlSlot !== 'ai') {
        this.spawnFloater('EN PUENTE', p.x + p.width / 2, p.y - 10, '#facc15');
      }
      return false;
    }

    p.ridingMinecartId = null;
    this.playerMinecartDesiredDir.delete(p.id || 'p1');
    this.minecartRamCombo.delete(cartId);
    this.cartRamCooldownMs.delete(cartId);
    if (cart) {
      cart.riderPlayerId = null;
      p.x = cart.gx * TILE_SIZE + (TILE_SIZE - p.width) / 2;
      p.y = cart.gy * TILE_SIZE + (TILE_SIZE - p.height) / 2;
      p.isInvincible = true;
      p.invincibleTimerMs = Math.max(p.invincibleTimerMs, 260);
      this.minecarts = this.minecarts.filter((c) => c.id !== cartId);
    }

    if (emitFx && p.controlSlot !== 'ai') {
      audioController.playSfx('click');
      this.spawnFloater('DESMONTADO', p.x + p.width / 2, p.y - 8, '#cbd5e1');
      this.emitHud(true);
    }
    return true;
  }

  private triggerActionForPlayer(p: PlayerState): void {
    if (this.phase !== 'playing' || this.deathCooldownMs > 0 || p.isJumping || p.isDead || p.isDowned) return;
    const ownerTag = p.id || 'p1';
    const floorLevel = (p.floorLevel ?? 0) as FloorLevel;
    const floorTiles = this.getTilesForFloorLevel(floorLevel);
    const floorBombs = this.bombs.filter((bomb) => (bomb.floorLevel ?? 0) === floorLevel);

    if (p.ridingMinecartId) {
      const cart = this.minecarts.find((c) => c.id === p.ridingMinecartId);
      if (cart) {
        const backVec = DIR_VECTOR[OPPOSITE_DIR[cart.dir]];
        const behindX = cart.gx + backVec.dx;
        const behindY = cart.gy + backVec.dy;
        const canDropBehind =
          cart.speedPxPerSec >= 55 &&
          floorTiles[behindY]?.[behindX] === TileType.EMPTY &&
          !this.voidMask[behindY]?.[behindX];
        const bgx = canDropBehind ? behindX : cart.gx;
        const bgy = canDropBehind ? behindY : cart.gy;
        const effective = getEffectivePlayerStats(p);
        const placed = this.placeBomb(
          bgx,
          bgy,
          'player',
          effective.bombRange,
          undefined,
          ownerTag,
          p.activeBombVariant ?? 'classic',
          p
        );
        if (placed && cart.speedPxPerSec >= 55) {
          this.renderer.spawnBurstPx(
            (bgx + 0.5) * TILE_SIZE,
            (bgy + 0.5) * TILE_SIZE,
            '#fde047',
            10,
            0.9,
            (cart.floorLevel ?? 0) as 0 | 1
          );
          if (p.controlSlot !== 'ai') {
            this.spawnFloater(
              '¡BOMBA EN MARCHA!',
              cart.x + cart.width / 2,
              cart.y - 16,
              '#fde047',
              (cart.floorLevel ?? 0) as FloorLevel
            );
          }
        }
        return;
      }
    }

    // 1. Throw carried bomb if carrying one
    if (p.carryingBombId) {
      const carried = this.bombs.find((b) => b.id === p.carryingBombId);
      if (carried) {
        p.carryingBombId = null;
        const vec = DIR_VECTOR[p.dir];
        const canThrow = p.capabilities.includes('THROW');
        if (canThrow) {
          const dest = findThrowLandingTile(
            floorTiles,
            floorBombs,
            carried.gx,
            carried.gy,
            vec.dx,
            vec.dy,
            3,
            this.hazardBlockedKeys
          );
          carried.floorLevel = floorLevel;
          carried.state = 'THROWN';
          carried.startPx = p.x + p.width / 2;
          carried.startPy = p.y + p.height / 2;
          carried.targetGx = dest.x;
          carried.targetGy = dest.y;
          carried.arcProgress = 0;
          carried.arcDurationMs = 300;
          p.actionAnim = createPlayerActionAnim('throw', p.dir);
          audioController.playSfx('dash');
        } else {
          const pgx = Math.floor((p.x + p.width / 2) / TILE_SIZE);
          const pgy = Math.floor((p.y + p.height / 2) / TILE_SIZE);
          carried.floorLevel = floorLevel;
          carried.gx = pgx;
          carried.gy = pgy;
          carried.px = (pgx + 0.5) * TILE_SIZE;
          carried.py = (pgy + 0.5) * TILE_SIZE;
          carried.state = 'IDLE';
          carried.passThroughOwners = [ownerTag];
          audioController.playBombPlaceSfx(carried.variant ?? 'classic');
          const geyser = this.trampolines.find(
            (t) => areOnSameFloor(t.floorLevel, floorLevel) && t.gx === pgx && t.gy === pgy
          );
          if (geyser) {
            this.launchBombFromGeyser(carried, geyser);
          }
        }
        this.emitHud(true);
        return;
      }
      p.carryingBombId = null;
    }

    // 2. Grab bomb in current or facing tile if GRAB capability is active
    const pgx = Math.floor((p.x + p.width / 2) / TILE_SIZE);
    const pgy = Math.floor((p.y + p.height / 2) / TILE_SIZE);
    const facing = DIR_VECTOR[p.dir];

    if (p.capabilities.includes('GRAB')) {
      const targetBomb = this.bombs.find(
        (b) =>
          b.state === 'IDLE' &&
          (b.floorLevel ?? 0) === floorLevel &&
          ((b.gx === pgx && b.gy === pgy) || (b.gx === pgx + facing.dx && b.gy === pgy + facing.dy))
      );
      if (targetBomb) {
        targetBomb.state = 'CARRIED';
        targetBomb.conveyorCarryDir = null;
        p.carryingBombId = targetBomb.id;
        p.actionAnim = createPlayerActionAnim('grab', p.dir);
        audioController.playSfx('pickup');
        this.emitHud(true);
        return;
      }
    }

    // 3. Otherwise place a new bomb of the currently selected variant
    const effective = getEffectivePlayerStats(p);
    this.placeBomb(
      pgx,
      pgy,
      'player',
      effective.bombRange,
      undefined,
      ownerTag,
      p.activeBombVariant ?? 'classic',
      p
    );
  }

  public selectBombVariant(variant: BombVariantId): boolean {
    if (this.phase !== 'playing' || this.deathCooldownMs > 0) return false;
    const stock = (this.player.bombStock ??= createInitialBombStock());
    const spec = BOMB_VARIANTS[variant];
    if (!hasBombAmmo(stock, variant)) {
      audioController.playSfx('click');
      this.spawnFloater(
        `${spec.shortName} VACÍA`,
        this.player.x + this.player.width / 2,
        this.player.y - 8,
        '#94a3b8',
        (this.player.floorLevel ?? 0) as FloorLevel
      );
      return false;
    }
    this.player.activeBombVariant = variant;
    audioController.playSfx('click');
    this.spawnFloater(
      spec.shortName,
      this.player.x + this.player.width / 2,
      this.player.y - 8,
      spec.accentColor,
      (this.player.floorLevel ?? 0) as FloorLevel
    );
    this.emitHud(true);
    return true;
  }

  public cycleBombVariant(): BombVariantId {
    const stock = (this.player.bombStock ??= createInitialBombStock());
    const current = this.player.activeBombVariant ?? 'classic';
    if (this.phase !== 'playing' || this.deathCooldownMs > 0) return current;
    const next = cycleActiveBombVariant(stock, current, 1);
    this.player.activeBombVariant = next;
    const spec = BOMB_VARIANTS[next];
    audioController.playSfx('click');
    this.spawnFloater(spec.shortName, this.player.x + this.player.width / 2, this.player.y - 8, spec.accentColor);
    this.emitHud(true);
    return next;
  }

  public detonateRemoteBombs(): number {
    if (this.phase !== 'playing' || this.deathCooldownMs > 0) return 0;
    const pId = this.player.id || 'p1';
    const playerFloor = (this.player.floorLevel ?? 0) as FloorLevel;
    const remotes = this.bombs.filter(
      (b) =>
        b.owner === 'player' &&
        (b.ownerPlayerId ?? 'p1') === pId &&
        areOnSameFloor(b.floorLevel, playerFloor) &&
        b.manualTrigger &&
        b.state !== 'CARRIED'
    );
    if (remotes.length === 0) {
      // Kick Stop: reuse R/F cleanly to brake any sliding bomb owned by the player
      const stopped = stopOwnedSlidingBombs(this.bombs, pId, TILE_SIZE);
      if (stopped > 0) {
        audioController.playSfx('click');
        this.renderer.spawnRingPx(
          this.player.x + this.player.width / 2,
          this.player.y + this.player.height / 2,
          '#fbbf24',
          30,
          0.22,
          playerFloor as 0 | 1
        );
        this.spawnFloater('¡FRENO!', this.player.x + this.player.width / 2, this.player.y - 8, '#fde047', playerFloor);
      }
      return stopped;
    }

    audioController.playRemoteTriggerSfx();
    for (let i = 1; i < remotes.length; i++) {
      const rem = remotes[i];
      rem.manualTrigger = false;
      rem.chainTriggered = true;
      rem.chainDepth = i;
      rem.timerMs = Math.min(rem.timerMs, getChainCascadeDelayMs(i));
    }
    this.detonateBomb(remotes[0]);
    this.emitHud(true);
    return remotes.length;
  }

  public deployLineBombForPlayer(p: PlayerState = this.player): number {
    if (this.phase !== 'playing' || this.deathCooldownMs > 0) return 0;
    if (!this.mechanicToggles.lineBombEnabled) return 0;
    if (p.isDead || p.isDowned || p.isJumping || p.carryingBombId) return 0;

    const pId = p.id || 'p1';
    const floorLevel = (p.floorLevel ?? 0) as FloorLevel;
    const effective = this.getPlayerEffectiveMoveStats(p);
    const activeCount = this.bombs.filter(
      (b) => b.owner === 'player' && (b.ownerPlayerId ?? 'p1') === pId && !b.isSubMunition
    ).length;
    const available = Math.max(0, effective.maxBombs - activeCount);
    if (available <= 0) return 0;

    const floorTiles = this.getTilesForFloorLevel(floorLevel);
    const occupiedKeys = new Set(
      this.bombs
        .filter((b) => (b.floorLevel ?? 0) === floorLevel && b.state !== 'CARRIED' && b.state !== 'THROWN')
        .map((b) => `${b.gx},${b.gy}`)
    );
    const placements = computeLineBombPlacements({
      startGx: Math.floor((p.x + p.width / 2) / TILE_SIZE),
      startGy: Math.floor((p.y + p.height / 2) / TILE_SIZE),
      dir: p.dir,
      maxCount: available,
      tiles: floorTiles,
      occupiedBombKeys: occupiedKeys,
      blockedKeys: this.hazardBlockedKeys,
    });
    if (placements.length === 0) return 0;

    const variant = p.activeBombVariant ?? 'classic';
    let placed = 0;
    for (const pt of placements) {
      const bomb = this.placeBomb(pt.x, pt.y, 'player', effective.bombRange, undefined, pId, variant, p, floorLevel);
      if (bomb) placed += 1;
    }
    if (placed >= 2) {
      this.spawnFloater(`¡LÍNEA x${placed}!`, p.x + p.width / 2, p.y - 10, '#fbbf24', floorLevel);
    }
    return placed;
  }

  public togglePetStance(): void {
    if (this.phase !== 'playing' || this.deathCooldownMs > 0 || this.player.isJumping) return;
    const pet = this.player.pet;
    if (!pet) return;
    if (pet.status === 'injured') {
      this.spawnFloater(
        'MASCOTA HERIDA',
        this.player.x + this.player.width / 2,
        this.player.y - 6,
        '#fb7185',
        (this.player.floorLevel ?? 0) as FloorLevel
      );
      return;
    }
    const res = togglePetMountedStance(pet);
    if (!res.toggled) return;
    this.player.mount = res.mounted ? 'beast' : null;
    this.player.mountTransition = createMountTransitionState(
      res.mounted ? 'mount' : 'dismount',
      this.player.dir
    );
    if (!res.mounted) {
      pet.x = this.player.x;
      pet.y = this.player.y;
      pet.dir = this.player.dir;
    } else {
      this.petOwnerTiles.delete(this.player.id ?? 'p1');
    }
    const def = PET_VARIANTS[pet.variant];
    this.renderer.spawnBurstPx(
      this.player.x + this.player.width / 2,
      this.player.y + this.player.height,
      def.accentColor,
      8,
      0.55,
      (this.player.floorLevel ?? 0) as FloorLevel
    );
    audioController.playSfx('click');
    this.spawnFloater(
      res.mounted ? `${def.shortName} MONTADA` : `${def.shortName} SIGUIENDO`,
      this.player.x + this.player.width / 2,
      this.player.y - 8,
      def.bodyColor,
      (this.player.floorLevel ?? 0) as FloorLevel
    );
    this.emitHud(true);
  }

  public triggerDash(): void {
    this.triggerDashForPlayer(this.player);
  }

  private triggerDashForPlayer(p: PlayerState): void {
    if (this.phase !== 'playing' || this.deathCooldownMs > 0 || p.isDead || p.isDowned) return;
    if (p.dashEnergy < p.maxDashEnergy || p.isDashing || p.isJumping) return;

    if (p.ridingMinecartId) {
      const cart = this.minecarts.find((c) => c.id === p.ridingMinecartId && c.hp > 0);
      if (cart) {
        p.dashEnergy = 0;
        cart.speedPxPerSec = cart.maxSpeedPxPerSec * 1.15;
        if (p.controlSlot !== 'ai') {
          audioController.playSfx('dash');
        }
        this.renderer.spawnBurstPx(
          cart.x + cart.width / 2,
          cart.y + cart.height / 2,
          '#facc15',
          14,
          1.0,
          (cart.floorLevel ?? 0) as 0 | 1
        );
        this.spawnFloater(
          '¡TURBO!',
          cart.x + cart.width / 2,
          cart.y - 10,
          '#fde047',
          (cart.floorLevel ?? 0) as FloorLevel
        );
        this.emitHud(true);
        return;
      }
    }

    const pet = p.pet;
    const curGx = Math.floor((p.x + p.width / 2) / TILE_SIZE);
    const curGy = Math.floor((p.y + p.height / 2) / TILE_SIZE);
    const floorLevel = (p.floorLevel ?? 0) as FloorLevel;
    const floorTiles = this.getTilesForFloorLevel(floorLevel);
    const floorBombs = this.bombs.filter((bomb) => (bomb.floorLevel ?? 0) === floorLevel);
    const vec = DIR_VECTOR[p.dir];

    // Healthy Pet triggers its Exclusive Variant Ability!
    if (pet && pet.status === 'healthy') {
      const def = PET_VARIANTS[pet.variant];
      const bonuses = getPetEffectiveBonuses(pet);
      p.dashEnergy = 0;
      pet.abilityFlashMs = 320;

      if (def.abilityId === 'LEAP') {
        // Louie Ámbar: Salto Acrobático sobre bloques, bombas y llamas
        if (!pet.mounted) {
          pet.mounted = true;
          p.mount = 'beast';
        }
        const dest = findMountJumpLandingTile(
          floorTiles,
          floorBombs,
          curGx,
          curGy,
          vec.dx,
          vec.dy,
          bonuses.leapMaxTiles,
          this.hazardBlockedKeys
        );
        p.isJumping = true;
        p.jumpProgress = 0;
        p.jumpDurationMs = 240;
        p.jumpStartPx = p.x;
        p.jumpStartPy = p.y;
        p.jumpTargetPx = dest.x === curGx && dest.y === curGy ? p.x : dest.x * TILE_SIZE + (TILE_SIZE - p.width) / 2;
        p.jumpTargetPy = dest.x === curGx && dest.y === curGy ? p.y : dest.y * TILE_SIZE + (TILE_SIZE - p.height) / 2;
        p.squashX = 0.84;
        p.squashY = 1.24;
        audioController.playSfx('dash');
        this.renderer.spawnBurstPx(p.x + p.width / 2, p.y + p.height / 2, def.bodyColor, 14, 0.95, floorLevel);
        this.spawnFloater('¡SALTO!', p.x + p.width / 2, p.y - 6, def.accentColor, floorLevel);
        this.emitHud(true);
        return;
      }

      if (def.abilityId === 'RAM') {
        // Louie Carmesí: Ariete Sísmico (embiste, aturde enemigos y patea bombas velozmente)
        p.isDashing = true;
        p.dashTimerMs = 175;
        p.isInvincible = true;
        p.invincibleTimerMs = Math.max(p.invincibleTimerMs, 240);
        p.squashX = 1.28;
        p.squashY = 0.78;
        audioController.playSfx('bossLunge');
        this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.25);

        const pCx = p.x + p.width / 2;
        const pCy = p.y + p.height / 2;
        this.renderer.spawnBurstPx(pCx, pCy, def.bodyColor, 18, 1.15, floorLevel);
        this.renderer.spawnRingPx(pCx, pCy + 4, def.accentColor, 46, 0.3, floorLevel);

        // Kick/launch any IDLE bomb within 1.6 tiles ahead
        let hitSomething = false;
        for (const b of floorBombs) {
          if (b.state !== 'IDLE') continue;
          const distTiles = Math.hypot(b.gx - curGx, b.gy - curGy);
          if (
            distTiles <= 1.6 &&
            canOccupyTile(floorTiles, b.gx + vec.dx, b.gy + vec.dy, {
              bombs: floorBombs,
              blockedTileKeys: this.hazardBlockedKeys,
            })
          ) {
            b.state = 'SLIDING';
            b.vx = vec.dx * 440;
            b.vy = vec.dy * 440;
            b.passThroughOwners = [];
            hitSomething = true;
          }
        }

        // Stun nearby enemies in front/close radius
        for (const e of this.enemies) {
          if (!areOnSameFloor(e.floorLevel, floorLevel) || e.dying) continue;
          const eCx = e.x + e.width / 2;
          const eCy = e.y + e.height / 2;
          const distTiles = Math.hypot(eCx - pCx, eCy - pCy) / TILE_SIZE;
          if (distTiles <= 2.1) {
            e.stunTimerMs = Math.max(e.stunTimerMs, bonuses.ramStunMs);
            e.hitFlashMs = 180;
            hitSomething = true;
            this.renderer.spawnBurstPx(eCx, eCy, def.accentColor, 10, 0.9, floorLevel);
            if (pet.level >= 3 && !e.isMiniBoss && e.hp <= 1) {
              this.damageEnemy(e, 1, p.id);
            }
          }
        }
        this.spawnFloater(hitSomething ? '¡ARIETE!' : '¡EMBESTIDA!', pCx, p.y - 8, def.accentColor, floorLevel);
        this.emitHud(true);
        return;
      }

      if (def.abilityId === 'PULSE') {
        // Louie Cian: Pulso Criogénico (congela mechas, frena enemigos y revela amenazas con sonar)
        const originX = (pet.mounted ? p.x : pet.x) + 16;
        const originY = (pet.mounted ? p.y : pet.y) + 16;
        const radiusPx = bonuses.pulseRadiusTiles * TILE_SIZE;

        let affectedBombs = 0;
        for (const b of floorBombs) {
          if (b.state === 'CARRIED') continue;
          if (Math.hypot(b.px - originX, b.py - originY) <= radiusPx) {
            b.timerMs += bonuses.pulseFreezeMs;
            b.fuseTotalMs += bonuses.pulseFreezeMs;
            affectedBombs += 1;
            this.renderer.spawnBurstPx(b.px, b.py, '#a5f3fc', 8, 0.7, floorLevel);
          }
        }

        for (const e of this.enemies) {
          if (!areOnSameFloor(e.floorLevel, floorLevel) || e.dying) continue;
          const ex = e.x + e.width / 2;
          const ey = e.y + e.height / 2;
          if (Math.hypot(ex - originX, ey - originY) <= radiusPx * 1.25) {
            e.stunTimerMs = Math.max(e.stunTimerMs, pet.level >= 2 ? 1200 : 850);
            e.hitFlashMs = 160;
            this.renderer.spawnBurstPx(ex, ey, '#67e8f9', 8, 0.8, floorLevel);
          }
        }

        this.sonarRevealMs = pet.level >= 2 ? 3200 : 2500;
        this.sonarPings.push({
          floorLevel,
          x: originX,
          y: originY,
          radiusPx: Math.max(radiusPx, 5.5 * TILE_SIZE),
          lifeMs: 560,
          maxLifeMs: 560,
          color: def.bodyColor,
        });
        audioController.playSfx('reward');
        this.renderer.spawnBurstPx(originX, originY, def.accentColor, 16, 1.05, floorLevel);
        this.spawnFloater(
          affectedBombs > 0 ? `¡PULSO! +${affectedBombs} MECHA` : '¡SONAR CRIO!',
          originX,
          originY - 22,
          def.accentColor,
          floorLevel
        );
        this.emitHud(true);
        return;
      }

      if (def.abilityId === 'SNATCH') {
        // Louie Esmeralda: Zarpa Gancho (arroja/desvía bomba cercana sobre bloques + atrae objetos)
        const originX = p.x + p.width / 2;
        const originY = p.y + p.height / 2;
        const throwDist = bonuses.throwDistanceTiles;

        let pulledCount = 0;
        for (let i = this.items.length - 1; i >= 0; i--) {
          const item = this.items[i];
          if ((item.floorLevel ?? 0) !== floorLevel || floorTiles[item.gy]?.[item.gx] === TileType.BLOCK) continue;
          const ix = (item.gx + 0.5) * TILE_SIZE;
          const iy = (item.gy + 0.5) * TILE_SIZE;
          if (Math.hypot(ix - originX, iy - originY) <= 3.1 * TILE_SIZE) {
            this.collectItemForPlayer(p, item);
            this.items.splice(i, 1);
            pulledCount += 1;
          }
        }

        let nearestBomb: BombEntity | null = null;
        let bestDist = Infinity;
        for (const b of floorBombs) {
          if (b.state !== 'IDLE') continue;
          const d = Math.hypot(b.gx - curGx, b.gy - curGy);
          if (d <= 1.7 && d < bestDist) {
            bestDist = d;
            nearestBomb = b;
          }
        }

        if (nearestBomb) {
          const dest = findThrowLandingTile(
            floorTiles,
            floorBombs,
            nearestBomb.gx,
            nearestBomb.gy,
            vec.dx,
            vec.dy,
            throwDist,
            this.hazardBlockedKeys
          );
          nearestBomb.floorLevel = floorLevel;
          nearestBomb.state = 'THROWN';
          nearestBomb.startPx = nearestBomb.px;
          nearestBomb.startPy = nearestBomb.py;
          nearestBomb.targetGx = dest.x;
          nearestBomb.targetGy = dest.y;
          nearestBomb.arcProgress = 0;
          nearestBomb.arcDurationMs = 280;
          nearestBomb.maxArcHeight = 46;
          p.actionAnim = createPlayerActionAnim('throw', p.dir);
          audioController.playSfx('dash');
          this.renderer.spawnBurstPx(nearestBomb.px, nearestBomb.py, def.bodyColor, 14, 0.95, floorLevel);
          this.spawnFloater('¡ZARPA!', originX, p.y - 8, def.accentColor, floorLevel);
        } else {
          audioController.playSfx('pickup');
          this.renderer.spawnBurstPx(originX, originY, def.bodyColor, 12, 0.85, floorLevel);
          this.spawnFloater(
            pulledCount > 0 ? `¡BOTÍN x${pulledCount}!` : '¡ZARPA!',
            originX,
            p.y - 8,
            def.accentColor,
            floorLevel
          );
        }
        this.emitHud(true);
        return;
      }
    }

    // Classic on-foot burst dash (when no healthy pet)
    p.dashEnergy = 0;
    p.isDashing = true;
    p.dashTimerMs = 155;
    p.isInvincible = true;
    p.invincibleTimerMs = Math.max(p.invincibleTimerMs, 210);
    p.squashX = 1.24;
    p.squashY = 0.8;
    if (p === this.player) {
      audioController.playSfx('dash');
    }
    const dashGlow = getCharacterDef(p.characterId).palette.glow;
    const dashFloor = (p.floorLevel ?? 0) as 0 | 1;
    this.renderer.spawnBurstPx(
      p.x + p.width / 2,
      p.y + p.height / 2,
      dashGlow,
      12,
      0.9,
      dashFloor
    );
    this.renderer.spawnRingPx(p.x + p.width / 2, p.y + p.height / 2 + 4, dashGlow, 36, 0.26, dashFloor);
    this.emitHud(true);
  }

  private advanceToNextLevel(): void {
    if (!this.sessionPolicy.canProgressLevels || this.stageTransitionInFlight) return;
    this.stageTransitionInFlight = true;
    try {
      this.clearAllInputs();
      const stageClearBonus = 200 + this.level * 50;
      this.addScore(stageClearBonus);
      audioController.playSfx('reward');

      if (this.player.pet && this.player.pet.status === 'healthy') {
        const { leveledUp, newLevel } = awardPetXp(this.player.pet, 35);
        if (leveledUp) {
          const def = PET_VARIANTS[this.player.pet.variant];
          this.callbacks.onToast({
            icon: '★',
            name: `${def.name.toUpperCase()} NV.${newLevel}`,
            desc: `Vínculo subido a Nivel ${newLevel}: ${def.abilityName} mejorada.`,
            color: def.bodyColor,
            powerupId: petVariantToPowerupId(this.player.pet.variant),
          });
        }
      }

      // Revive downed allies between Coop stages
      for (const bp of this.players) {
        if (bp.isDowned) {
          bp.isDowned = false;
          bp.isDead = false;
          bp.health = Math.max(2, bp.maxHealth);
          bp.reviveProgressMs = 0;
        }
      }

      const clearedLevel = this.level;
      this.level += 1;
      this.loadLevel(this.level, this.seed);
      this.phase = 'playing';
      if (this.sessionPolicy.savesCampaignProgress) {
        this.saveGame();
      }
      this.callbacks.onToast({
        icon: '★',
        name: `NIVEL ${String(clearedLevel).padStart(2, '0')} SUPERADO`,
        desc: `+${stageClearBonus} PTS · Entrando al Nivel ${String(this.level).padStart(2, '0')}`,
        color: '#facc15',
      });
      this.emitHud(true);
      this.mountEl.focus();
    } finally {
      this.stageTransitionInFlight = false;
    }
  }

  private getTilesForFloorLevel(_floorLevel: FloorLevel = 0): TileType[][] {
    return this.tiles;
  }

  private rebuildTerrainRuleSets(): void {
    this.woodStairsBlockedKeys.clear();
    this.hazardBlockedKeys.clear();
    const h = this.tiles.length;
    const w = this.tiles[0]?.length ?? 0;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (isWoodStairsCell(this.floorSprites, this.platformOverlays, x, y)) {
          this.woodStairsBlockedKeys.add(`${x},${y}`);
        }
        const floorKey = this.floorSprites[y]?.[x] ?? null;
        const overlayKey = this.platformOverlays[y]?.[x] ?? null;
        if (isHazardousFloorKey(floorKey, overlayKey)) {
          this.hazardBlockedKeys.add(`${x},${y}`);
        }
      }
    }
    this.terrainBarriers = buildTerrainBarrierGrid(
      this.floorSprites,
      this.floorRotations,
      this.platformOverlays,
      this.edgeStairs
    );
  }

  private loadLevel(level: number, seed: string): void {
    const modeDef = getGameModeDef(this.gameMode);
    const isPvpMode = this.gameMode === 'ffa' || this.gameMode === 'teams2v2';
    const isSurvival = this.gameMode === 'survival';
    this.currentIsBoss = !isPvpMode && !isSurvival && isBossStage(level);
    if (this.sessionPolicy.spawnsDeathEcho && !this.activeDeathEchoSnapshot) {
      this.activeDeathEchoSnapshot = loadDeathEchoSnapshot();
    }
    this.currentIsMiniBoss =
      this.sessionPolicy.spawnsDeathEcho &&
      shouldSpawnDeathEchoOnLevel(this.activeDeathEchoSnapshot, this.gameMode, level);
    const stageRng = createRng(`${seed}|level:${level}`);
    const usesArenaSelection =
      (isPvpMode || isSurvival) && this.sessionPolicy.sessionKind !== 'adventure';
    const stageSeed = usesArenaSelection
      ? buildArenaLevelSeed(seed, this.arenaPresetId, this.arenaBiomeChoice, this.gameMode)
      : seed;
    const arenaGen = usesArenaSelection
      ? resolveArenaPresetGeneration(this.arenaPresetId, `${stageSeed}|lv:${level}`)
      : null;
    const arenaWallTheme = usesArenaSelection
      ? resolveArenaBiomeTheme(this.arenaBiomeChoice, `${stageSeed}|lv:${level}`, level)
      : undefined;

    const matchingCustomMap =
      this.activeCustomMap &&
      (!this.sessionPolicy.canProgressLevels || !this.activeCustomMap.targetLevel || this.activeCustomMap.targetLevel === level)
        ? this.activeCustomMap
        : null;
    const isCampaignOverrideMode = !matchingCustomMap && this.sessionPolicy.canProgressLevels;
    const activeMap = matchingCustomMap ?? (isCampaignOverrideMode ? loadLevelOverride(level) : null);

    const { biome: resolvedStageBiome, usedFallback: usedBiomeFallback } = resolveStageBiomeConfig({
      sessionKind: this.sessionPolicy.sessionKind,
      level,
      customMapWallTheme: activeMap?.wallTheme ?? null,
      arenaWallTheme: arenaWallTheme ?? null,
    });
    if (usedBiomeFallback && activeMap) {
      console.warn(
        `[Biome] Mapa personalizado "${activeMap.name}" sin wallTheme válido; usando bioma de nivel ${level} (${resolvedStageBiome.wallTheme}).`
      );
    }
    const biome = resolvedStageBiome;

    const generated = generateArcadeStage({
      seed: stageSeed,
      level,
      isBoss: this.currentIsBoss,
      playerCount: modeDef.maxPlayers,
      connectedRooms: arenaGen
        ? !this.currentIsBoss && arenaGen.connectedRooms
        : !isPvpMode && !isSurvival && !this.currentIsBoss && (level % 4 === 2 || level % 4 === 3),
      roomComposition: arenaGen?.roomComposition,
      wallTheme: biome.wallTheme,
    });

    if (activeMap) {
      generated.width = activeMap.width;
      generated.height = activeMap.height;
      generated.tiles = activeMap.tiles.map((row) => [...row]);
      generated.platform = null;
      generated.castleLayout = null;
      generated.trampolines = [];
      generated.voidMask = activeMap.voidMask.map((row) => [...row]);
      generated.floorTiles = activeMap.floorTiles.map((row) => [...row]);
      generated.floorRotations = activeMap.floorRotations.map((row) => [...row]);
      generated.platformOverlays = activeMap.platformOverlays
        ? activeMap.platformOverlays.map((row) => [...row])
        : [];
      generated.wallTheme = activeMap.wallTheme ?? biome.wallTheme;
      generated.wallThemes = activeMap.wallThemes
        ? activeMap.wallThemes.map((row) => [...row])
        : undefined;
      generated.floorTheme = activeMap.floorTheme ?? generated.wallTheme;
      generated.floorThemes = activeMap.floorThemes
        ? activeMap.floorThemes.map((row) => [...row])
        : undefined;
      const activeSpawns = getMapSpawnPoints(
        generated.tiles,
        generated.voidMask,
        activeMap.customSpawns
      );
      generated.spawnPoints = activeSpawns;
      generated.playerSpawn = activeSpawns[0] ?? { x: 1, y: 1 };
      generated.enemySpawns = generated.enemySpawns.filter((spawn) =>
        spawn.gx > 0 &&
        spawn.gy > 0 &&
        spawn.gx < generated.width - 1 &&
        spawn.gy < generated.height - 1 &&
        !activeMap.voidMask?.[spawn.gy]?.[spawn.gx] &&
        isOutsidePlayerSpawnSafetyZones(spawn.gx, spawn.gy, activeSpawns) &&
        !isHazardousFloorKey(
          activeMap.floorTiles?.[spawn.gy]?.[spawn.gx] ?? null,
          activeMap.platformOverlays?.[spawn.gy]?.[spawn.gx] ?? null
        )
      );
      generated.itemSpawns = generated.itemSpawns.filter((spawn) =>
        spawn.gx > 0 &&
        spawn.gy > 0 &&
        spawn.gx < generated.width - 1 &&
        spawn.gy < generated.height - 1 &&
        !activeMap.voidMask?.[spawn.gy]?.[spawn.gx] &&
        generated.tiles[spawn.gy]?.[spawn.gx] === TileType.EMPTY &&
        !isHazardousFloorKey(
          activeMap.floorTiles?.[spawn.gy]?.[spawn.gx] ?? null,
          activeMap.platformOverlays?.[spawn.gy]?.[spawn.gx] ?? null
        )
      );
    }

    if (generated.width > 25 || generated.height > 21) {
      this.cameraMode = 'action';
    }

    this.tileRotations = activeMap
      ? activeMap.rotations.map((row) => [...row])
      : generated.tiles.map((row) => row.map(() => 0));
    this.floorSprites = activeMap
      ? activeMap.floorTiles.map((row) => [...row])
      : generated.floorTiles
        ? generated.floorTiles.map((row) => [...row])
        : [];
    this.floorRotations = activeMap
      ? activeMap.floorRotations.map((row) => [...row])
      : generated.floorRotations
        ? generated.floorRotations.map((row) => [...row])
        : [];
    this.platformOverlays = activeMap?.platformOverlays
      ? activeMap.platformOverlays.map((row) => [...row])
      : generated.platformOverlays
        ? generated.platformOverlays.map((row) => [...row])
        : [];
    this.edgeStairs = activeMap?.edgeStairs
      ? activeMap.edgeStairs.map((row) => [...row])
      : generated.edgeStairs
        ? generated.edgeStairs.map((row) => [...row])
        : [];
    this.voidMask = activeMap
      ? activeMap.voidMask.map((row) => [...row])
      : generated.voidMask
        ? generated.voidMask.map((row) => [...row])
        : [];
    this.tiles = generated.tiles;
    const previewRails = activeMap?.rails ?? generated.rails ?? [];
    if (previewRails.length > 0 && this.tiles.length > 0) {
      if (this.platformOverlays.length < this.tiles.length) {
        const w = this.tiles[0]?.length ?? 0;
        this.platformOverlays = Array.from({ length: this.tiles.length }, () =>
          Array.from({ length: w }, () => null)
        );
      }
      ensureWaterRailsHaveWalkablePlanks({
        rails: previewRails,
        voidMask: this.voidMask,
        floorTiles: this.floorSprites,
        platformOverlays: this.platformOverlays,
      });
    }
    this.rebuildTerrainRuleSets();
    this.castleLayout = null;
    this.dirtTiles = this.tiles.map((row) => row.map(() => false));
    this.gridRevision += 1;
    this.mapVisualSalt = generated.destructibleVariant;
    this.wallTheme = activeMap?.wallTheme ?? generated.wallTheme;
    this.wallThemes = activeMap?.wallThemes
      ? activeMap.wallThemes.map((row) => [...row])
      : generated.wallThemes
        ? generated.wallThemes.map((row) => [...row])
        : [];
    this.floorTheme = resolveEffectiveFloorTheme({
      mapFloorTheme: activeMap?.floorTheme ?? generated.floorTheme ?? null,
      wallTheme: this.wallTheme,
    });
    this.floorThemes = activeMap?.floorThemes
      ? activeMap.floorThemes.map((row) => [...row])
      : generated.floorThemes
        ? generated.floorThemes.map((row) => [...row])
        : [];
    this.activeMapProps = activeMap?.props ? activeMap.props.map((p) => ({ ...p })) : [];
    this.slowMoTimerMs = 0;
    this.slowMoScale = 1;
    this.geyserLaunchCombo = 0;
    this.geyserComboTimerMs = 0;
    audioController.setBiomeTheme(this.wallTheme, this.currentIsBoss);
    this.renderer.invalidateTerrain();

    const preferredSpawns = activeMap
      ? getMapSpawnPoints(this.tiles, this.voidMask, activeMap.customSpawns, this.hazardBlockedKeys)
      : generated.spawnPoints && generated.spawnPoints.length > 0
        ? generated.spawnPoints
        : getMapSpawnPoints(this.tiles, this.voidMask, undefined, this.hazardBlockedKeys);

    if (this.players.length === 0) {
      this.players = [this.player];
    }

    const spawns = resolvePlayablePlayerSpawns({
      tiles: this.tiles,
      voidMask: this.voidMask,
      preferredSpawns,
      playerCount: Math.max(this.players.length, 4),
      blockedKeys: this.hazardBlockedKeys,
      canCrossEdge: (fx, fy, dir) =>
        this.terrainBarriers.canCrossEdge(fx, fy, dir),
    });

    for (let idx = 0; idx < this.players.length; idx++) {
      const bp = this.players[idx];
      const sp = spawns[idx] ?? spawns[0] ?? generated.playerSpawn;
      if (this.tiles[sp.y]?.[sp.x] === TileType.BLOCK && !this.voidMask[sp.y]?.[sp.x]) {
        this.tiles[sp.y][sp.x] = TileType.EMPTY;
      }
      bp.spawnCornerIndex = idx;
      bp.botPersonality = getBotPersonalityForPlayerIndex(idx);
      bp.botRecentTiles = [];
      bp.botSearchVisitedTiles = [`${sp.x},${sp.y}`];
      bp.botState = 'searching';
      bp.botLastTileKey = `${sp.x},${sp.y}`;
      bp.botNoProgressMs = 0;
      bp.botLoopRecoveryMs = 0;
      bp.botTurnCommitMs = 0;
      bp.botObjective = undefined;
      bp.floorLevel = 0;
      bp.accessVisualOffsetPx = 0;
      bp.x = sp.x * TILE_SIZE + (TILE_SIZE - bp.width) / 2;
      bp.y = sp.y * TILE_SIZE + (TILE_SIZE - bp.height) / 2;
      bp.dir = sp.y > generated.height / 2 ? 'up' : 'down';
      bp.visionAngle = directionToAngle(bp.dir);
      bp.isMoving = false;
      bp.isDashing = false;
      bp.isJumping = false;
      bp.jumpProgress = 0;
      bp.dashEnergy = bp.maxDashEnergy;
      bp.carryingBombId = null;
      bp.ridingMinecartId = null;
      bp.actionAnim = null;
      bp.dashGhostTrails = [];
      bp.isDowned = false;
      bp.reviveProgressMs = 0;
      if (bp.pet) {
        bp.pet.x = bp.x;
        bp.pet.y = bp.y;
        bp.pet.dir = bp.dir;
        bp.pet.isMoving = false;
        bp.mount = bp.pet.status === 'healthy' && bp.pet.mounted ? 'beast' : null;
      }
    }

    // Freeze every Bomberman's starting tile for the entire level, independent of later movement.
    this.levelPlayerSpawnZones = this.players.map((bp) => ({
      x: Math.floor((bp.x + bp.width / 2) / TILE_SIZE),
      y: Math.floor((bp.y + bp.height / 2) / TILE_SIZE),
    }));
    this.levelPlayerSpawnBlockedTiles = getPlayerSpawnSafetyZoneBlockedTiles(
      this.levelPlayerSpawnZones,
      generated.width,
      generated.height
    );

    this.petOwnerTiles.clear();
    this.sonarPings = [];
    this.sonarRevealMs = 0;
    this.bombs = [];
    this.explosions = [];
    this.afterglows = [];
    this.floaters = [];
    this.renderer.clearParticles();
    this.enemies = [];
    this.boss = null;
    this.survivalWaveSpawnPending = false;

    this.items = generated.itemSpawns.map((sp) => ({
      id: `item_${this.nextIdCounter++}`,
      gx: sp.gx,
      gy: sp.gy,
      powerupId: sp.powerupId,
      bobPhase: Math.random() * Math.PI * 2,
    }));

    this.trampolines = (generated.trampolines || [])
      .filter((t) => !this.hazardBlockedKeys.has(`${t.gx},${t.gy}`) && !this.voidMask[t.gy]?.[t.gx])
      .map((t, idx) => ({
        id: `trampoline_${level}_${idx}_${this.nextIdCounter++}`,
        floorLevel: 0,
        gx: t.gx,
        gy: t.gy,
        phase: 'normal',
        phaseTimerMs: 0,
      }));

    const mechanicBlockedTiles: GridPoint[] = [];
    for (let gy = 0; gy < generated.height; gy++) {
      for (let gx = 0; gx < generated.width; gx++) {
        if (this.voidMask[gy]?.[gx] || this.hazardBlockedKeys.has(`${gx},${gy}`)) {
          mechanicBlockedTiles.push({ x: gx, y: gy });
        }
      }
    }
    const hasCustomConveyors = Boolean(activeMap && Array.isArray(activeMap.conveyors) && activeMap.conveyors.length > 0);
    const hasCustomTraps = Boolean(activeMap && Array.isArray(activeMap.traps) && activeMap.traps.length > 0);
    if (hasCustomConveyors || hasCustomTraps) {
      this.conveyors = (activeMap?.conveyors ?? []).map((b, idx) => ({
        id: `custom_belt_${level}_${idx}`,
        floorLevel: 0,
        gx: b.gx,
        gy: b.gy,
        dir: b.dir,
        speedPxPerSec: b.speedPxPerSec ?? 112,
      }));
      this.traps = (activeMap?.traps ?? []).map((t, idx) => ({
        id: `custom_trap_${level}_${idx}`,
        floorLevel: 0,
        gx: t.gx,
        gy: t.gy,
        kind: t.kind,
        phase: 'armed' as const,
        timerMs: 0,
        hitEntityIds: new Set<string>(),
      }));
    } else {
      const mechanics = generateArenaMechanics({
        seed,
        level,
        width: generated.width,
        height: generated.height,
        tiles: this.tiles,
        trampolines: this.trampolines.map((t) => ({ x: t.gx, y: t.gy })),
        spawnPoints: this.levelPlayerSpawnZones,
        blockedTiles: mechanicBlockedTiles,
        isBoss: this.currentIsBoss,
      });
      this.conveyors = mechanics.conveyors;
      this.traps = mechanics.traps;
    }
    this.bossTelegraphs = [];
    this.conveyorCarryStates.clear();
    this.conveyorSparkCooldownMs.clear();
    this.playerManualInputDirs.clear();

    this.playerMinecartDesiredDir.clear();
    this.cartRamCooldownMs.clear();
    const hasVoidCutouts = this.voidMask.some((row) => row.some(Boolean));
    const trackNet = activeMap
      ? buildCustomMinecartTrackNetwork(activeMap.rails, activeMap.tiles)
      : (generated.shape && generated.shape !== 'rect') || hasVoidCutouts
        ? { rails: [], spawnRails: [] }
        : generateMinecartTrackNetwork({
            width: generated.width,
            height: generated.height,
            isBoss: this.currentIsBoss,
            level,
          });
    this.rails = trackNet.rails;
    this.railMap = buildRailMap(this.rails);
    // Minecarts now appear strictly as mounts summoned with [E] while standing on rails.
    this.minecarts = [];

    // Populate contextual biome decorations (custom map props or automatic spatial pass),
    // reactive states, combat decals ring, and derived wall/corner/shoreline attachments.
    const decoBlockedCells: GridPoint[] = [];
    for (const t of this.trampolines) decoBlockedCells.push({ x: t.gx, y: t.gy });
    for (const b of this.conveyors) decoBlockedCells.push({ x: b.gx, y: b.gy });
    for (const tr of this.traps) decoBlockedCells.push({ x: tr.gx, y: tr.gy });
    for (const it of this.items) decoBlockedCells.push({ x: it.gx, y: it.gy });

    if (!activeMap?.props || activeMap.props.length === 0) {
      let seedNum = level * 7919;
      for (let i = 0; i < seed.length; i++) {
        seedNum = Math.imul(seedNum ^ seed.charCodeAt(i), 16777619) >>> 0;
      }
      this.activeMapProps = autoDecorateMap(
        {
          name: activeMap?.name ?? `stage-${level}`,
          width: generated.width,
          height: generated.height,
          tiles: this.tiles,
          floorTiles: this.floorSprites,
          platformOverlays: this.platformOverlays,
          edgeStairs: this.edgeStairs,
          voidMask: this.voidMask,
          rails: this.rails.map((r) => ({ gx: r.gx, gy: r.gy, kind: 'straight', rotation: 0 })),
          customSpawns: spawns,
          wallTheme: this.wallTheme,
          wallThemes: this.wallThemes,
          floorTheme: this.floorTheme,
          floorThemes: this.floorThemes,
        },
        seedNum,
        {
          density: 'medium',
          layerScope: 'all',
          blockedCells: decoBlockedCells,
          includeTeamFlags: isPvpMode,
        }
      );
    }
    this.combatDecals = [];
    this.propRuntimeStates = createPropRuntimeStates(this.activeMapProps);
    this.contextualDecorations = computeContextualWallDecorations({
      tiles: this.tiles,
      voidMask: this.voidMask,
      floorTiles: this.floorSprites,
      platformOverlays: this.platformOverlays,
      edgeStairs: this.edgeStairs,
      wallTheme: this.wallTheme,
      wallThemes: this.wallThemes,
      existingProps: this.activeMapProps,
      blockedCells: decoBlockedCells,
    });

    if (isPvpMode) {
      this.enemies = [];
      this.boss = null;
      if (this.mechanicToggles.skullsEnabled) {
        const midX = Math.floor(generated.width / 2);
        const midY = Math.floor(generated.height / 2);
        const skullCandidates: GridPoint[] = [
          { x: midX, y: midY },
          { x: midX - 1, y: midY },
          { x: midX + 1, y: midY },
          { x: midX, y: midY - 1 },
          { x: midX, y: midY + 1 },
        ];
        const spot = skullCandidates.find(
          (c) => this.tiles[c.y]?.[c.x] === TileType.EMPTY
        );
        if (spot) {
          this.items.push({
            id: `skull_start_${level}_${this.nextIdCounter++}`,
            floorLevel: 0,
            gx: spot.x,
            gy: spot.y,
            powerupId: 'SPEED_UP',
            bobPhase: Math.random() * Math.PI * 2,
            isSkull: true,
            curseId: pickRandomSkullCurse(),
            burnImmuneMs: ITEM_BURN_IMMUNE_MS,
          });
        }
      }
    } else if (isSurvival) {
      this.boss = null;
      if (this.spawnSurvivalWave(this.survivalWave, true) === 0) {
        this.survivalWaveSpawnPending = true;
        this.waveBreatherMs = 1000;
      }
    } else {
      const coopMult = this.gameMode === 'coop' ? 1.25 : 1;
      const enemySpeedScale = 1 + (level - 1) * 0.028;
      const reservedSpawnTiles = new Set(
        this.players
          .filter((candidate) => !candidate.isDead)
          .map((candidate) =>
            `${Math.floor((candidate.x + candidate.width / 2) / TILE_SIZE)},${Math.floor((candidate.y + candidate.height / 2) / TILE_SIZE)}`
          )
      );
      for (const key of this.levelPlayerSpawnBlockedTiles) reservedSpawnTiles.add(key);
      this.enemies = generated.enemySpawns.flatMap((sp, idx) => {
        const base = ENEMY_BASE_STATS[sp.type];
        const profile = getEnemyBiomeProfile(sp.type, generated.wallTheme);
        const isMiniBoss = sp.type === 'DEATH_ECHO';
        const behavior = isMiniBoss ? 'aggressive' : pickEnemyBehavior(level, stageRng.next());
        const behaviorParams = ENEMY_BEHAVIOR_PARAMS[behavior];
        const size = isMiniBoss ? 32 : 30;
        const hp = Math.round((isMiniBoss ? base.hp + Math.floor((level - 1) / 4) : base.hp) * (isMiniBoss ? coopMult : 1));
        const enemySpawnBlocked = new Set(reservedSpawnTiles);
        if (!base.canFly) {
          for (const hKey of this.hazardBlockedKeys) enemySpawnBlocked.add(hKey);
        }
        const safeSpawn = findSafeEntitySpawnTile(
          this.tiles,
          { x: sp.gx, y: sp.gy },
          size,
          size,
          { canFly: base.canFly, blockedTiles: enemySpawnBlocked }
        );
        if (
          !safeSpawn ||
          !isOutsidePlayerSpawnSafetyZones(safeSpawn.x, safeSpawn.y, this.levelPlayerSpawnZones)
        ) {
          return [];
        }
        reservedSpawnTiles.add(`${safeSpawn.x},${safeSpawn.y}`);

        const spawnDir = (['up', 'down', 'left', 'right'] as Direction[])[idx % 4];
        return [{
          id: `enemy_${level}_${idx}_${this.nextIdCounter++}`,
          type: sp.type,
          variantTheme: generated.wallTheme,
          behavior,
          name: isMiniBoss ? `${profile.name} · Mini-Jefe` : profile.name,
          x: safeSpawn.x * TILE_SIZE + (TILE_SIZE - size) / 2,
          y: safeSpawn.y * TILE_SIZE + (TILE_SIZE - size) / 2,
          width: size,
          height: size,
          dir: spawnDir,
          speed: base.speed * behaviorParams.speedMult * enemySpeedScale,
          hp,
          maxHp: hp,
          trailingHp: hp,
          canFly: base.canFly,
          turnCommitMs: 0,
          hitFlashMs: 0,
          stunTimerMs: 0,
          koTimerMs: 0,
          dying: false,
          recentTiles: [],
          walkCycle: idx * 0.9,
          isMiniBoss,
          ghostTrails: [],
          actionCooldownMs: 1400 + idx * 550,
          enraged: false,
          visionAngle: directionToAngle(spawnDir),
          canSeePlayer: false,
          alertTimerMs: 0,
          lastKnownPlayerTile: null,
        }];
      });

      // Spawn the player's persistent Death Echo ONLY on the exact last level where they died
      if (
        this.activeDeathEchoSnapshot &&
        shouldSpawnDeathEchoOnLevel(this.activeDeathEchoSnapshot, this.gameMode, level) &&
        !this.enemies.some((e) => e.type === 'DEATH_ECHO')
      ) {
        const echoSnap = this.activeDeathEchoSnapshot;
        const echoCombat = computeDeathEchoCombatStats(echoSnap, this.gameMode === 'coop');
        const profile = getEnemyBiomeProfile('DEATH_ECHO', generated.wallTheme);
        const echoSize = 32;
        const echoBlocked = new Set(reservedSpawnTiles);
        for (const hKey of this.hazardBlockedKeys) echoBlocked.add(hKey);
        const desiredGx = Math.max(1, Math.min((this.tiles[0]?.length ?? 3) - 2, echoSnap.gx));
        const desiredGy = Math.max(1, Math.min(this.tiles.length - 2, echoSnap.gy));
        const safeEchoSpawn = findSafeEntitySpawnTile(
          this.tiles,
          { x: desiredGx, y: desiredGy },
          echoSize,
          echoSize,
          { canFly: false, blockedTiles: echoBlocked }
        );
        if (safeEchoSpawn) {
          this.enemies.push({
            id: `death_echo_${level}_${this.nextIdCounter++}`,
            type: 'DEATH_ECHO',
            variantTheme: generated.wallTheme,
            behavior: 'aggressive',
            name: profile.name,
            x: safeEchoSpawn.x * TILE_SIZE + (TILE_SIZE - echoSize) / 2,
            y: safeEchoSpawn.y * TILE_SIZE + (TILE_SIZE - echoSize) / 2,
            width: echoSize,
            height: echoSize,
            dir: 'down',
            speed: echoCombat.speed,
            hp: echoCombat.hp,
            maxHp: echoCombat.hp,
            trailingHp: echoCombat.hp,
            canFly: false,
            turnCommitMs: 0,
            hitFlashMs: 0,
            stunTimerMs: 0,
            koTimerMs: 0,
            dying: false,
            recentTiles: [],
            walkCycle: 0,
            isMiniBoss: true,
            echoBombRange: echoCombat.bombRange,
            echoMaxBombs: echoCombat.maxBombs,
            ghostTrails: [],
            actionCooldownMs: 1200,
            enraged: false,
            visionAngle: directionToAngle('down'),
            canSeePlayer: false,
            alertTimerMs: 0,
            lastKnownPlayerTile: null,
          });
          this.currentIsMiniBoss = true;
          this.callbacks.onToast({
            icon: '👻',
            name: 'DEATH ECHO DETECTADO',
            desc: 'Tu eco conserva las estadísticas de tu última caída. Derrótalo para recuperarlas.',
            color: '#22d3ee',
          });
        }
      }

      // Spawn Biome Boss every 4th level
      if (this.currentIsBoss) {
        const cycleSpan = WORLD_BIOMES.length * BOSS_STAGE_INTERVAL;
        const cycleBonus = Math.max(0, Math.floor((level - 1) / cycleSpan)) * 4;
        const hp = Math.round((biome.bossHpBase + cycleBonus) * coopMult);
        const bossFallback = findSafeEntitySpawnTile(
          this.tiles,
          { x: Math.floor(generated.width / 2), y: Math.floor(generated.height / 2) },
          TILE_SIZE,
          TILE_SIZE,
          { canFly: false, blockedTiles: this.hazardBlockedKeys }
        );
        const centerGx = bossFallback?.x ?? Math.floor(generated.width / 2);
        const centerGy = bossFallback?.y ?? Math.floor(generated.height / 2);
        const centerPx = centerGx * TILE_SIZE;
        const centerPy = centerGy * TILE_SIZE;
        const bossName = `${biome.bossName} · Nv.${level}`;
        const bossW = 32;
        const bossH = 32;
        this.boss = {
          id: `boss_${level}`,
          bossType: biome.bossType,
          name: bossName,
          x: centerPx + (TILE_SIZE - bossW) / 2,
          y: centerPy + (TILE_SIZE - bossH) / 2,
          width: bossW,
          height: bossH,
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
          visionAngle: directionToAngle('down'),
          canSeePlayer: false,
          alertTimerMs: 0,
          lastKnownPlayerTile: null,
        };
        this.smashBlocksUnderBoss(this.boss, false);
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
        if (this.phase === 'playing' && this.gameMode === 'roguelike') {
          if (this.currentIsMiniBoss) {
            audioController.playSfx('bossRoar');
            this.callbacks.onToast({
              icon: '👻',
              name: 'MINI-JEFE · DEATH ECHO',
              desc: 'Espectro cazador con bombas tácticas. ¡Eliminalo para avanzar!',
              color: '#22d3ee',
            });
            this.lastAnnouncedWorldIndex = biome.worldIndex;
          } else if (biome.worldIndex !== this.lastAnnouncedWorldIndex) {
            this.lastAnnouncedWorldIndex = biome.worldIndex;
            this.callbacks.onToast({
              icon: `M${biome.worldIndex}`,
              name: `MUNDO 0${biome.worldIndex} · ${biome.name.toUpperCase()}`,
              desc: `Niveles ${String((biome.worldIndex - 1) * 4 + 1).padStart(2, '0')}–${String(biome.worldIndex * 4).padStart(2, '0')} · Jefe: ${biome.bossName}`,
              color: biome.accentColor,
            });
          }
        }
      }
    }

    this.initialObjectiveCount =
      this.enemies.filter((e) => !e.dying).length + (this.boss && !this.boss.defeated ? 1 : 0);
    this.pendingStageClearAction = 'none';
    this.stageClearTimerMs = 0;
    this.updateCamera();
  }

  private isLocalP2Active(): boolean {
    return this.localP2Enabled && this.players.some((p) => p.controlSlot === 'local2' && !p.isDead);
  }

  private keyCodeToP1Dir(code: string): Direction | null {
    const dual = this.isLocalP2Active();
    switch (code) {
      case 'KeyA':
        return 'left';
      case 'KeyD':
        return 'right';
      case 'KeyW':
        return 'up';
      case 'KeyS':
        return 'down';
      case 'ArrowLeft':
        return dual ? null : 'left';
      case 'ArrowRight':
        return dual ? null : 'right';
      case 'ArrowUp':
        return dual ? null : 'up';
      case 'ArrowDown':
        return dual ? null : 'down';
      default:
        return null;
    }
  }

  private keyCodeToP2Dir(code: string): Direction | null {
    if (!this.isLocalP2Active()) return null;
    switch (code) {
      case 'ArrowLeft':
        return 'left';
      case 'ArrowRight':
        return 'right';
      case 'ArrowUp':
        return 'up';
      case 'ArrowDown':
        return 'down';
      default:
        return null;
    }
  }

  private isDirHeldForPlayer(dir: Direction, isP2: boolean): boolean {
    if (isP2) {
      switch (dir) {
        case 'left':
          return this.keysPressed.has('ArrowLeft');
        case 'right':
          return this.keysPressed.has('ArrowRight');
        case 'up':
          return this.keysPressed.has('ArrowUp');
        case 'down':
          return this.keysPressed.has('ArrowDown');
      }
    }
    const dual = this.isLocalP2Active();
    switch (dir) {
      case 'left':
        return this.keysPressed.has('KeyA') || (!dual && this.keysPressed.has('ArrowLeft'));
      case 'right':
        return this.keysPressed.has('KeyD') || (!dual && this.keysPressed.has('ArrowRight'));
      case 'up':
        return this.keysPressed.has('KeyW') || (!dual && this.keysPressed.has('ArrowUp'));
      case 'down':
        return this.keysPressed.has('KeyS') || (!dual && this.keysPressed.has('ArrowDown'));
    }
  }

  private clearAllInputs(): void {
    this.keysPressed.clear();
    this.dirOrder = [];
    this.p2DirOrder = [];
    this.touchVector.x = 0;
    this.touchVector.y = 0;
  }

  private handleKeyDown(e: KeyboardEvent): void {
    const code = e.code;

    const target = e.target as HTMLElement | null;
    const isInputTarget =
      target && (target.tagName === 'INPUT' || target.tagName === 'SELECT' || target.tagName === 'TEXTAREA');

    if (this.phase === 'title') {
      if ((code === 'Enter' || code === 'Space') && !isInputTarget && !document.querySelector('[data-biome-pizza="true"]')) {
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

    const mappedP1 = this.keyCodeToP1Dir(code);
    if (mappedP1 && !wasDown) {
      this.dirOrder = this.dirOrder.filter((d) => d !== mappedP1);
      this.dirOrder.push(mappedP1);
    }

    const mappedP2 = this.keyCodeToP2Dir(code);
    if (mappedP2 && !wasDown) {
      this.p2DirOrder = this.p2DirOrder.filter((d) => d !== mappedP2);
      this.p2DirOrder.push(mappedP2);
    }

    if (!wasDown) {
      if (code === 'Space' || code === 'KeyZ') {
        this.triggerPrimaryAction();
      } else if ((code === 'Enter' || code === 'Slash') && this.isLocalP2Active()) {
        e.preventDefault();
        const p2 = this.players.find((p) => p.controlSlot === 'local2' && !p.isDead && !p.isDowned);
        if (p2) this.triggerActionForPlayer(p2);
      } else if (code === 'ShiftLeft' || code === 'KeyX' || (code === 'ShiftRight' && !this.isLocalP2Active())) {
        this.triggerDash();
      } else if ((code === 'ShiftRight' || code === 'Period') && this.isLocalP2Active()) {
        const p2 = this.players.find((p) => p.controlSlot === 'local2' && !p.isDead && !p.isDowned);
        if (p2) this.triggerDashForPlayer(p2);
      } else if (code === 'KeyQ' && !isInputTarget) {
        this.cycleBombVariant();
      } else if ((code === 'KeyR' || code === 'KeyF') && !isInputTarget) {
        this.detonateRemoteBombs();
      } else if ((code === 'KeyV' || code === 'KeyL') && !isInputTarget) {
        this.deployLineBombForPlayer(this.player);
      } else if (code === 'Digit1' && !isInputTarget) {
        this.selectBombVariant('classic');
      } else if (code === 'Digit2' && !isInputTarget) {
        this.selectBombVariant('pierce');
      } else if (code === 'Digit3' && !isInputTarget) {
        this.selectBombVariant('cryo');
      } else if (code === 'Digit4' && !isInputTarget) {
        this.selectBombVariant('cluster');
      } else if (code === 'Digit5' && !isInputTarget) {
        this.selectBombVariant('remote');
      } else if (code === 'KeyE' && !isInputTarget) {
        if (this.player.ridingMinecartId) {
          this.dismountMinecart(this.player, true);
        } else if (this.mountMinecartForPlayer(this.player, true)) {
          // Mounted minecart directly on the active rail tile
        } else {
          this.togglePetStance();
        }
      } else if (code === 'KeyC' && !isInputTarget) {
        this.toggleCameraMode();
      }
    }
  }

  private handleKeyUp(e: KeyboardEvent): void {
    this.keysPressed.delete(e.code);
    const mappedP1 = this.keyCodeToP1Dir(e.code);
    if (mappedP1 && !this.isDirHeldForPlayer(mappedP1, false)) {
      this.dirOrder = this.dirOrder.filter((d) => d !== mappedP1);
    }
    const mappedP2 = this.keyCodeToP2Dir(e.code);
    if (mappedP2 && !this.isDirHeldForPlayer(mappedP2, true)) {
      this.p2DirOrder = this.p2DirOrder.filter((d) => d !== mappedP2);
    }
  }

  private loop = (nowMs: number): void => {
    const workStartMs = performance.now();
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
    const workMs = performance.now() - workStartMs;
    this.renderer.scheduleNextFrame(this.loop, workMs, this.phase === 'title');
  };

  private updateTitleShowcase(dtMs: number, dtSec: number): void {
    this.updateEnemies(dtMs, dtSec);
    this.updateCamera();
  }

  private updateSimulation(dtMs: number, dtSec: number): void {
    this.updateAfterglows(dtMs);

    if (this.deathCooldownMs > 0) {
      this.deathCooldownMs -= dtMs;
      this.shakeTrauma = Math.max(0, this.shakeTrauma - dtSec * 1.9);
      this.updateFloaters(dtMs);
      if (this.deathCooldownMs <= 0) {
        this.finalizeGameOver(this.pendingVictory);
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
        const action = this.pendingStageClearAction;
        this.pendingStageClearAction = 'none';
        if (action === 'advance_level' && this.sessionPolicy.canProgressLevels) {
          this.advanceToNextLevel();
        } else if (action === 'finish_victory') {
          audioController.playSfx('reward');
          this.pendingVictory = true;
          this.pendingDeathCause =
            this.sessionPolicy.sessionKind === 'editor_test'
              ? 'Objetivos de prueba completados'
              : 'Objetivos del mapa completados';
          this.lastWinnerBannerLabel =
            this.sessionPolicy.sessionKind === 'editor_test'
              ? '¡PRUEBA COMPLETADA!'
              : '¡MAPA COMPLETADO!';
          this.finalizeGameOver(true);
        }
      }
      return;
    }

    this.elapsedMs += dtMs;
    this.updateFloaters(dtMs);
    if (this.propRuntimeStates.size > 0) {
      for (const e of this.enemies) {
        if (e.dying || (e.floorLevel ?? 0) !== 0) continue;
        if (e.speed > 0) {
          const egx = Math.floor((e.x + e.width * 0.5) / TILE_SIZE);
          const egy = Math.floor((e.y + e.height * 0.5) / TILE_SIZE);
          rustlePropsNearEntity(this.propRuntimeStates, egx, egy, e.dir ?? 'right');
        }
      }
      if (this.boss && !this.boss.defeated) {
        const b = this.boss;
        const minGx = Math.floor(b.x / TILE_SIZE);
        const maxGx = Math.floor((b.x + b.width) / TILE_SIZE);
        const minGy = Math.floor((b.y + b.height * 0.55) / TILE_SIZE);
        const maxGy = Math.floor((b.y + b.height) / TILE_SIZE);
        for (let gy = minGy; gy <= maxGy; gy++) {
          for (let gx = minGx; gx <= maxGx; gx++) {
            rustlePropsNearEntity(this.propRuntimeStates, gx, gy, 'right');
          }
        }
      }
    }
    tickPropRuntimeStates(this.propRuntimeStates, dtMs);
    this.shakeTrauma = Math.max(0, this.shakeTrauma - dtSec * 2.2);

    // Timed competitive matches (FFA & 2v2, respects custom ruleset duration)
    const modeDef = getGameModeDef(this.gameMode);
    const activeDurationMs = this.activeRuleset
      ? this.activeRuleset.matchDurationSec * 1000
      : modeDef.matchDurationMs;
    if (activeDurationMs > 0) {
      this.matchTimeLeftMs = Math.max(0, this.matchTimeLeftMs - dtMs);
      if (this.matchTimeLeftMs <= 0) {
        this.finishTimedMatch();
        return;
      }
    }

    if (this.hitstopMs > 0) {
      this.hitstopMs = Math.max(0, this.hitstopMs - dtMs);
      for (const bp of this.players) {
        bp.hitFlashMs = Math.max(0, bp.hitFlashMs - dtMs);
      }
      return;
    }

    if (this.geyserComboTimerMs > 0) {
      this.geyserComboTimerMs = Math.max(0, this.geyserComboTimerMs - dtMs);
      if (this.geyserComboTimerMs <= 0) {
        this.geyserLaunchCombo = 0;
      }
    }

    let simDtMs = dtMs;
    let simDtSec = dtSec;
    if (this.slowMoTimerMs > 0) {
      this.slowMoTimerMs = Math.max(0, this.slowMoTimerMs - dtMs);
      const activeScale = this.slowMoTimerMs > 0 ? this.slowMoScale : 1;
      simDtMs = dtMs * activeScale;
      simDtSec = dtSec * activeScale;
      if (this.slowMoTimerMs <= 0) {
        this.slowMoScale = 1;
      }
    }

    this.updateAllPlayers(simDtMs, simDtSec);
    this.updateMinecarts(simDtMs);
    this.updateAllPets(simDtMs, simDtSec);
    this.updateTrampolines(simDtMs);
    this.updateArenaMechanics(simDtMs, simDtSec);
    for (const it of this.items) {
      if (it.burnImmuneMs && it.burnImmuneMs > 0) {
        it.burnImmuneMs = Math.max(0, it.burnImmuneMs - simDtMs);
      }
    }
    this.updateBombs(simDtMs, simDtSec);
    this.updateExplosions(simDtMs);
    this.updateEnemies(simDtMs, simDtSec);
    this.updateBoss(simDtMs, simDtSec);
    this.updateBossTelegraphs(simDtMs);
    // Safety net for simultaneous co-op squad wipes in the same simulation tick.
    if (this.deathCooldownMs <= 0 && this.gameMode === 'coop' && isCoopSquadDefeated(this.players)) {
      this.pendingVictory = false;
      this.pendingDeathCause = 'Escuadrón sin aliados activos';
      this.deathCooldownMs = 450;
    }

    // The collapse loop is disabled for all game modes; its implementation is retained below for future reuse.
    if (this.deathCooldownMs <= 0) {
      if (this.gameMode === 'survival') {
        this.updateSurvivalWaveState(simDtMs);
      } else if (this.sessionPolicy.endsOnObjectiveClear) {
        this.checkStageClear();
      }
    }
    this.updateCamera();

    this.sonarRevealMs = Math.max(0, this.sonarRevealMs - dtMs);
    for (let i = this.sonarPings.length - 1; i >= 0; i--) {
      this.sonarPings[i].lifeMs -= dtMs;
      if (this.sonarPings[i].lifeMs <= 0) {
        this.sonarPings.splice(i, 1);
      }
    }

    this.hudThrottleMs += dtMs;
    if (this.hudThrottleMs >= 100) {
      this.hudThrottleMs = 0;
      this.emitHud(false);
    }
  }

  private updateAfterglows(dtMs: number): void {
    for (let i = this.afterglows.length - 1; i >= 0; i--) {
      this.afterglows[i].lifeMs -= dtMs;
      if (this.afterglows[i].lifeMs <= 0) {
        this.afterglows.splice(i, 1);
      }
    }
  }

  private finishTimedMatch(): void {
    if (this.gameMode === 'teams2v2') {
      const outcome = resolveTeams2v2Winner(this.players, this.teamScores, true);
      this.pendingVictory = outcome.victory;
      this.pendingDeathCause = outcome.causeLabel;
      this.lastWinnerBannerLabel = outcome.bannerLabel;
    } else {
      const outcome = resolveFfaWinner(this.players, this.player.id || 'p1', true);
      this.pendingVictory = outcome.victory;
      this.pendingDeathCause = outcome.causeLabel;
      this.lastWinnerBannerLabel = outcome.bannerLabel;
    }
    this.finalizeGameOver(this.pendingVictory);
  }

  private updateSurvivalWaveState(dtMs: number): void {
    const aliveEnemies = this.enemies.filter((e) => !e.dying).length;
    const bossAlive = Boolean(this.boss && !this.boss.defeated);
    if (aliveEnemies > 0 || bossAlive) return;

    // A wave with no legal spawn tiles is pending, not cleared. Retry without
    // advancing the wave counter or granting its clear bonus.
    if (this.survivalWaveSpawnPending) {
      this.waveBreatherMs = Math.max(0, this.waveBreatherMs - dtMs);
      if (this.waveBreatherMs <= 0) {
        const spawned = this.spawnSurvivalWave(this.survivalWave, false);
        if (spawned > 0) {
          this.survivalWaveSpawnPending = false;
        } else {
          this.waveBreatherMs = 1000;
        }
        this.emitHud(true);
      }
      return;
    }

    if (this.waveBreatherMs <= 0) {
      const prevWave = this.survivalWave;
      if (prevWave > this.bestSurvivalWave) {
        this.bestSurvivalWave = prevWave;
        try {
          localStorage.setItem(STORAGE_BEST_SURVIVAL_WAVE, String(this.bestSurvivalWave));
        } catch {
          // ignore
        }
      }
      const buff = pickSurvivalWaveBuff(prevWave);
      const nextWave = prevWave + 1;
      const nextCfg = getSurvivalWaveConfig(nextWave);
      this.waveBreatherMs = nextCfg.breatherMs;

      // Grant wave clear bonus + temporary buff
      const waveBonus = Math.round(180 * getSurvivalWaveConfig(prevWave).scoreMultiplier);
      this.addScoreForPlayer(this.player, waveBonus);
      this.applyTempBuffToPlayer(this.player, {
        id: buff.id,
        label: buff.label,
        color: buff.color,
        remainingMs: buff.durationMs,
        durationMs: buff.durationMs,
      });
      this.dropSurvivalSupplyCrate(prevWave);
      audioController.playSfx('reward');
      this.spawnFloater(`¡OLEADA ${prevWave} SUPERADA!`, this.player.x + 16, this.player.y - 12, '#c084fc');
      this.callbacks.onToast({
        icon: '⚡',
        name: `BUFF: ${buff.label}`,
        desc: `${buff.desc} · Oleada ${nextWave} en ${Math.ceil(this.waveBreatherMs / 1000)}s`,
        color: buff.color,
      });
      this.emitHud(true);
      return;
    }

    this.waveBreatherMs -= dtMs;
    if (this.waveBreatherMs <= 0) {
      this.waveBreatherMs = 0;
      this.survivalWave += 1;
      this.level = this.survivalWave;
      if (this.spawnSurvivalWave(this.survivalWave, false) === 0) {
        this.survivalWaveSpawnPending = true;
        this.waveBreatherMs = 1000;
      }
      this.emitHud(true);
    }
  }

  private dropSurvivalSupplyCrate(wave: number): void {
    const supplyPool: PowerupId[] = [
      'HEALTH_UP',
      'BOMB_PACK_PIERCE',
      'BOMB_PACK_CRYO',
      'BOMB_PACK_CLUSTER',
      'BOMB_PACK_REMOTE',
    ];
    const powerupId = supplyPool[wave % supplyPool.length];
    const gridH = this.tiles.length;
    const gridW = this.tiles[0]?.length ?? 15;
    for (let attempt = 0; attempt < 30; attempt++) {
      const gx = 1 + Math.floor(Math.random() * Math.max(1, gridW - 2));
      const gy = 1 + Math.floor(Math.random() * Math.max(1, gridH - 2));
      if (this.tiles[gy]?.[gx] !== TileType.EMPTY) continue;
      if (this.items.some((it) => it.gx === gx && it.gy === gy)) continue;
      this.items.push({
        id: `supply_${wave}_${this.nextIdCounter++}`,
        gx,
        gy,
        powerupId,
        bobPhase: Math.random() * Math.PI * 2,
      });
      this.renderer.spawnBurstPx((gx + 0.5) * TILE_SIZE, (gy + 0.5) * TILE_SIZE, '#34d399', 10, 0.85);
      return;
    }
  }

  private spawnSurvivalWave(wave: number, isInitial: boolean): number {
    const cfg = getSurvivalWaveConfig(wave);
    const gridH = this.tiles.length;
    const gridW = this.tiles[0]?.length ?? 15;
    const biome = getWorldBiomeForLevel(wave);
    const livingPlayers = this.players.filter(
      (candidate) => !candidate.isDead && !candidate.isDowned && (candidate.floorLevel ?? 0) === 0
    );
    const blockedSpawnTiles = this.getOccupiedEntitySpawnTiles();
    for (const key of this.getDangerousTileSet()) blockedSpawnTiles.add(key);
    for (const key of this.levelPlayerSpawnBlockedTiles) blockedSpawnTiles.add(key);
    for (const key of this.hazardBlockedKeys) blockedSpawnTiles.add(key);

    const farEnoughFromSquad = (gx: number, gy: number): boolean =>
      livingPlayers.every((candidate) => {
        const px = Math.floor((candidate.x + candidate.width / 2) / TILE_SIZE);
        const py = Math.floor((candidate.y + candidate.height / 2) / TILE_SIZE);
        return Math.hypot(gx - px, gy - py) >= 4;
      });
    const isValidWaveSpawn = (gx: number, gy: number): boolean =>
      isOutsidePlayerSpawnSafetyZones(gx, gy, this.levelPlayerSpawnZones) &&
      farEnoughFromSquad(gx, gy) &&
      isSafeEntitySpawnTile(this.tiles, gx, gy, 32, 32, {
        bombs: this.bombs,
        blockedTiles: blockedSpawnTiles,
      });

    const candidates: GridPoint[] = [];
    for (let gy = 1; gy < gridH - 1; gy++) {
      for (let gx = 1; gx < gridW - 1; gx++) {
        if (!isValidWaveSpawn(gx, gy)) continue;
        candidates.push({ x: gx, y: gy });
      }
    }

    const roster = biome.enemyRoster;
    const count = Math.min(cfg.enemyCount, candidates.length);
    let spawnedCount = 0;
    for (let idx = 0; idx < count; idx++) {
      let sp: GridPoint | undefined;
      while (candidates.length > 0 && !sp) {
        const pickIdx = Math.floor(Math.random() * candidates.length);
        const candidate = candidates.splice(pickIdx, 1)[0];
        if (candidate && isValidWaveSpawn(candidate.x, candidate.y)) sp = candidate;
      }
      if (!sp || !isOutsidePlayerSpawnSafetyZones(sp.x, sp.y, this.levelPlayerSpawnZones)) break;
      blockedSpawnTiles.add(sp.x + ',' + sp.y);
      const isMiniBoss = cfg.hasMiniBoss && idx === 0;
      const enemyType = isMiniBoss ? 'DEATH_ECHO' : roster[idx % roster.length];
      const base = ENEMY_BASE_STATS[enemyType];
      const profile = getEnemyBiomeProfile(enemyType, this.wallTheme);
      const behavior = isMiniBoss ? 'aggressive' : pickEnemyBehavior(wave + 1, Math.random());
      const behaviorParams = ENEMY_BEHAVIOR_PARAMS[behavior];
      const size = isMiniBoss ? 32 : 30;
      const hp = isMiniBoss ? base.hp + Math.floor(wave / 3) : base.hp;
      const spawnDir = (['up', 'down', 'left', 'right'] as Direction[])[idx % 4];

      this.enemies.push({
        id: `wave_${wave}_${idx}_${this.nextIdCounter++}`,
        type: enemyType,
        variantTheme: this.wallTheme,
        behavior,
        name: isMiniBoss ? `${profile.name} · Oleada ${wave}` : profile.name,
        x: sp.x * TILE_SIZE + (TILE_SIZE - size) / 2,
        y: sp.y * TILE_SIZE + (TILE_SIZE - size) / 2,
        width: size,
        height: size,
        dir: spawnDir,
        speed: base.speed * behaviorParams.speedMult * cfg.speedScale,
        hp,
        maxHp: hp,
        trailingHp: hp,
        canFly: base.canFly,
        turnCommitMs: 0,
        hitFlashMs: 0,
        stunTimerMs: 0,
        koTimerMs: 0,
        dying: false,
        recentTiles: [],
        walkCycle: idx * 0.8,
        isMiniBoss,
        ghostTrails: [],
        actionCooldownMs: 1200 + idx * 350,
        enraged: false,
        visionAngle: directionToAngle(spawnDir),
        canSeePlayer: false,
        alertTimerMs: 0,
        lastKnownPlayerTile: null,
      });

      this.renderer.spawnBurstPx((sp.x + 0.5) * TILE_SIZE, (sp.y + 0.5) * TILE_SIZE, '#c084fc', 10, 0.9);
      spawnedCount += 1;
    }

    // Rotate biome visuals and spawn a real Biome Boss every 5th Endless Survival wave
    if (wave >= 5 && wave % 5 === 0) {
      const bossBiome = WORLD_BIOMES[(Math.floor(wave / 5) - 1) % WORLD_BIOMES.length];
      if (this.wallTheme !== bossBiome.wallTheme) {
        this.wallTheme = bossBiome.wallTheme;
        this.floorTheme = bossBiome.wallTheme;
        this.gridRevision += 1;
      }
      audioController.setBiomeTheme(this.wallTheme, true);
      const bossFallback = findSafeEntitySpawnTile(
        this.tiles,
        { x: Math.floor(gridW / 2), y: Math.floor(gridH / 2) },
        TILE_SIZE,
        TILE_SIZE,
        { canFly: false, blockedTiles: this.hazardBlockedKeys }
      );
      const centerPx = (bossFallback?.x ?? Math.floor(gridW / 2)) * TILE_SIZE;
      const centerPy = (bossFallback?.y ?? Math.floor(gridH / 2)) * TILE_SIZE;
      const bossHp = Math.round(bossBiome.bossHpBase + Math.floor(wave / 5) * 3);
      const bossW = 32;
      const bossH = 32;
      this.boss = {
        id: `surv_boss_${wave}_${this.nextIdCounter++}`,
        bossType: bossBiome.bossType,
        name: `${bossBiome.bossName} · Oleada ${wave}`,
        x: centerPx + (TILE_SIZE - bossW) / 2,
        y: centerPy + (TILE_SIZE - bossH) / 2,
        width: bossW,
        height: bossH,
        hp: bossHp,
        maxHp: bossHp,
        trailingHp: bossHp,
        phase: 1,
        dir: 'down',
        speed: 1.55 + Math.min(0.75, wave * 0.025),
        hitFlashMs: 0,
        defeated: false,
        koTimerMs: 0,
        aiState: 'stalk',
        aiStateTimerMs: 1700,
        abilityCooldownMs: 3200,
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
        visionAngle: directionToAngle('down'),
        canSeePlayer: false,
        alertTimerMs: 0,
        lastKnownPlayerTile: null,
      };
      this.smashBlocksUnderBoss(this.boss, false);
      this.currentIsBoss = true;
      audioController.playSfx('bossRoar');
      this.callbacks.onToast({
        icon: '♛',
        name: `JEFE OLEADA ${wave}`,
        desc: bossBiome.bossTitle,
        color: bossBiome.accentColor,
      });
      return spawnedCount + 1;
    }

    this.currentIsBoss = false;
    if (!isInitial && spawnedCount > 0) {
      audioController.playSfx('bossRoar');
      this.callbacks.onToast({
        icon: '🌀',
        name: `OLEADA ${wave}`,
        desc: `${spawnedCount} enemigos · Multiplicador x${cfg.scoreMultiplier.toFixed(2)}`,
        color: '#c084fc',
      });
    }
    return spawnedCount;
  }

  private applyTempBuffToPlayer(p: PlayerState, buff: { id: TempBuffId; label: string; color: string; remainingMs: number; durationMs: number }): void {
    const list = (p.tempBuffs ??= []);
    const existing = list.find((b) => b.id === buff.id);
    if (existing) {
      existing.remainingMs = buff.durationMs;
      existing.durationMs = buff.durationMs;
    } else {
      list.push(buff);
    }
  }

  private recordPetOwnerTile(p: PlayerState): { cur: GridPoint; prev: GridPoint } {
    const key = p.id ?? 'p1';
    const curGx = Math.floor((p.x + p.width / 2) / TILE_SIZE);
    const curGy = Math.floor((p.y + p.height / 2) / TILE_SIZE);
    const existing = this.petOwnerTiles.get(key);
    if (!existing) {
      const init = { cur: { x: curGx, y: curGy }, prev: { x: curGx, y: curGy } };
      this.petOwnerTiles.set(key, init);
      return init;
    }
    if (existing.cur.x !== curGx || existing.cur.y !== curGy) {
      existing.prev = existing.cur;
      existing.cur = { x: curGx, y: curGy };
    }
    return existing;
  }

  private updateAllPets(dtMs: number, dtSec: number): void {
    for (const bp of this.players) {
      if (bp.isDead) {
        if (bp.pet) {
          bp.pet = null;
          bp.mount = null;
          this.petOwnerTiles.delete(bp.id ?? 'p1');
        }
        continue;
      }
      if (!bp.pet) {
        bp.mount = null;
        continue;
      }
      this.updatePetForPlayer(bp, dtMs, dtSec);
    }
  }

  private updatePetForPlayer(p: PlayerState, dtMs: number, dtSec: number): void {
    const pet = p.pet;
    if (!pet) {
      p.mount = null;
      return;
    }

    const ownerKey = p.id ?? 'p1';
    const isHuman = p.controlSlot !== 'ai';
    const bonuses = getPetEffectiveBonuses(pet);
    const def = PET_VARIANTS[pet.variant];

    if (pet.hurtDefeatMs && pet.hurtDefeatMs > 0) {
      pet.hurtDefeatMs = Math.max(0, pet.hurtDefeatMs - dtMs);
    }

    const rec = stepPetRecovery(pet, dtMs);
    if (rec.recovered) {
      p.mount = 'beast';
      pet.x = p.x;
      pet.y = p.y;
      pet.dir = p.dir;
      this.petOwnerTiles.delete(ownerKey);
      if (isHuman) {
        audioController.playSfx('reward');
      }
      this.renderer.spawnBurstPx(p.x + p.width / 2, p.y + p.height / 2, def.bodyColor, 14, 0.95);
      this.spawnFloater(`¡${def.shortName} SANA!`, p.x + p.width / 2, p.y - 8, def.bodyColor);
      if (p === this.player) {
        this.emitHud(true);
      }
    } else {
      p.mount = pet.status === 'healthy' && pet.mounted ? 'beast' : null;
    }

    // Danger Alert: detect nearby bomb with fuse <= 1050ms threatening pet or owner
    const refX = pet.mounted && pet.status === 'healthy' ? p.x + p.width / 2 : pet.x + 16;
    const refY = pet.mounted && pet.status === 'healthy' ? p.y + p.height / 2 : pet.y + 16;
    const refGx = Math.floor(refX / TILE_SIZE);
    const refGy = Math.floor(refY / TILE_SIZE);
    pet.dangerAlert = this.bombs.some((b) => {
      if (b.state === 'CARRIED' || b.timerMs > 1050) return false;
      const dx = Math.abs(b.gx - refGx);
      const dy = Math.abs(b.gy - refGy);
      return (dx === 0 && dy <= b.range) || (dy === 0 && dx <= b.range);
    });

    // Emerald passive magnet (collects revealed items within radius when healthy)
    if (pet.status === 'healthy' && bonuses.magnetRadiusTiles > 0) {
      const magPx = bonuses.magnetRadiusTiles * TILE_SIZE;
      for (let i = this.items.length - 1; i >= 0; i--) {
        const item = this.items[i];
        if (this.tiles[item.gy]?.[item.gx] === TileType.BLOCK) continue;
        const ix = (item.gx + 0.5) * TILE_SIZE;
        const iy = (item.gy + 0.5) * TILE_SIZE;
        if (Math.hypot(ix - refX, iy - refY) <= magPx) {
          this.collectItemForPlayer(p, item);
          this.items.splice(i, 1);
        }
      }
    }

    const ownerTileEntry = this.recordPetOwnerTile(p);

    if (pet.mounted && pet.status === 'healthy') {
      pet.x = p.x;
      pet.y = p.y;
      pet.dir = p.dir;
      pet.isMoving = p.isMoving;
      pet.walkCycle = p.walkCycle;
      return;
    }

    // Autonomous 4-way cardinal follow mode behind owner (dismounted [E] or Injured state)
    const effective = this.getPlayerEffectiveMoveStats(p);
    const ownerSpeedPxPerSec = effective.speed * TILE_SIZE * 1.15;
    stepPetFollowMovement({
      pet,
      tiles: this.getTilesForFloorLevel((p.floorLevel ?? 0) as FloorLevel),
      ownerX: p.x,
      ownerY: p.y,
      ownerWidth: p.width,
      ownerHeight: p.height,
      ownerDir: p.dir,
      ownerSpeedPxPerSec,
      dtSec,
      lastOwnerTile: ownerTileEntry.prev,
    });

    // Risk Mechanic: if INJURED pet is caught in explosion or enemy contact after grace i-frames, it is LOST!
    if (pet.status === 'injured' && pet.invincibleTimerMs <= 0 && !p.godMode) {
      const petGx = Math.floor((pet.x + 16) / TILE_SIZE);
      const petGy = Math.floor((pet.y + 16) / TILE_SIZE);
      const hitByFlame = this.explosions.some(
        (exp) =>
          shouldHarmTargetInMode({
            mode: this.gameMode,
            attackerPlayerId: exp.ownerPlayerId,
            attackerTeam: exp.ownerTeam,
            targetPlayer: p,
            friendlyFireOverride: this.activeRuleset?.friendlyFire,
          }) && exp.cells.some((c) => c.gx === petGx && c.gy === petGy)
      );
      const hitByEnemy = this.enemies.some(
        (e) =>
          !e.dying &&
          this.rectsOverlap(pet.x + 4, pet.y + 4, 24, 24, e.x + 2, e.y + 2, e.width - 4, e.height - 4)
      );

      if (hitByFlame || hitByEnemy) {
        p.pet = null;
        p.mount = null;
        this.petOwnerTiles.delete(ownerKey);
        this.renderer.spawnBurstPx(pet.x + 16, pet.y + 16, def.bodyColor, 18, 1.1);
        this.spawnFloater('MASCOTA PERDIDA', pet.x + 16, pet.y - 6, '#fb7185');
        if (isHuman) {
          audioController.playSfx('hurt');
          this.callbacks.onToast({
            icon: '💔',
            name: `${def.name.toUpperCase()} PERDIDA`,
            desc: 'Recibió daño estando herida. Buscá otro huevo en los bloques.',
            color: '#fb7185',
          });
        }
        if (p === this.player) {
          this.emitHud(true);
        }
      }
    }
  }

  private getPlayerEffectiveMoveStats(p: PlayerState): ReturnType<typeof getEffectivePlayerStats> & { hasTempShield: boolean } {
    const base = getEffectivePlayerStats(p);
    let maxBombs = base.maxBombs;
    let bombRange = base.bombRange;
    let speed = base.speed;
    let hasTempShield = false;
    for (const buff of p.tempBuffs ?? []) {
      if (buff.remainingMs <= 0) continue;
      if (buff.id === 'overdrive') {
        maxBombs += 2;
        speed = Math.min(5.2, +(speed + 0.65).toFixed(2));
      } else if (buff.id === 'mega_fire') {
        bombRange += 3;
      } else if (buff.id === 'temp_shield') {
        hasTempShield = true;
      }
    }
    if (p.skullCurse) {
      if (p.skullCurse.id === 'fast') {
        speed = Math.min(5.8, +(speed * 1.55).toFixed(2));
      } else if (p.skullCurse.id === 'short_range') {
        bombRange = 1;
      }
    }
    return {
      ...base,
      maxBombs,
      bombRange,
      speed,
      hasTempShield,
    };
  }

  private getOccupiedEntitySpawnTiles(excludePlayer?: PlayerState): Set<string> {
    const blocked = new Set<string>();
    for (const candidate of this.players) {
      if (candidate === excludePlayer || candidate.isDead) continue;
      const gx = Math.floor((candidate.x + candidate.width / 2) / TILE_SIZE);
      const gy = Math.floor((candidate.y + candidate.height / 2) / TILE_SIZE);
      blocked.add(`${gx},${gy}`);
    }
    for (const enemy of this.enemies) {
      if (enemy.dying) continue;
      const gx = Math.floor((enemy.x + enemy.width / 2) / TILE_SIZE);
      const gy = Math.floor((enemy.y + enemy.height / 2) / TILE_SIZE);
      blocked.add(`${gx},${gy}`);
    }
    if (this.boss && !this.boss.defeated) {
      const gx = Math.floor((this.boss.x + this.boss.width / 2) / TILE_SIZE);
      const gy = Math.floor((this.boss.y + this.boss.height / 2) / TILE_SIZE);
      blocked.add(`${gx},${gy}`);
    }
    return blocked;
  }

  private updateAllPlayers(dtMs: number, dtSec: number): void {
    for (const bp of this.players) {
      if (bp.tempBuffs && bp.tempBuffs.length > 0) {
        for (let b = bp.tempBuffs.length - 1; b >= 0; b--) {
          bp.tempBuffs[b].remainingMs -= dtMs;
          if (bp.tempBuffs[b].remainingMs <= 0) {
            bp.tempBuffs.splice(b, 1);
          }
        }
      }

      if (bp.isDead) {
        if (bp.defeatTimerMs && bp.defeatTimerMs > 0) {
          bp.defeatTimerMs = Math.max(0, bp.defeatTimerMs - dtMs);
        }
        continue;
      }

      if (bp.skullCurse) {
        const curseStep = stepSkullCurse(bp.skullCurse, dtMs);
        bp.skullCurse = curseStep.next;
        if (curseStep.triggerAutoBomb && !bp.isDowned && !bp.isJumping) {
          const effCurse = this.getPlayerEffectiveMoveStats(bp);
          const bgx = Math.floor((bp.x + bp.width / 2) / TILE_SIZE);
          const bgy = Math.floor((bp.y + bp.height / 2) / TILE_SIZE);
          this.placeBomb(bgx, bgy, 'player', effCurse.bombRange, undefined, bp.id || 'p1', 'classic', bp, (bp.floorLevel ?? 0) as FloorLevel);
        }
      }

      if (bp.isDowned) {
        // Co-op Revive Mechanic: standing within 1.15 tiles for 1.5s revives a downed ally
        const bx = bp.x + bp.width / 2;
        const by = bp.y + bp.height / 2;
        const rescuer = this.players.find(
          (other) =>
            other !== bp &&
            !other.isDead &&
            !other.isDowned &&
            areOnSameFloor(other.floorLevel, bp.floorLevel) &&
            (bp.team === undefined || bp.team === 'none' || other.team === bp.team) &&
            Math.hypot(other.x + other.width / 2 - bx, other.y + other.height / 2 - by) <= TILE_SIZE * 1.15
        );
        if (rescuer) {
          bp.reviveProgressMs = Math.min(1500, (bp.reviveProgressMs ?? 0) + dtMs);
          if (bp.reviveProgressMs >= 1500) {
            bp.isDowned = false;
            bp.reviveProgressMs = 0;
            bp.health = Math.max(2, Math.ceil(bp.maxHealth * 0.65));
            bp.isInvincible = true;
            bp.invincibleTimerMs = 1800;
            audioController.playSfx('reward');
            this.renderer.spawnBurstPx(bx, by, '#34d399', 16, 1.0);
            this.spawnFloater('¡REVIVIDO!', bx, bp.y - 10, '#34d399');
            this.addScoreForPlayer(rescuer, 80);
            this.emitHud(true);
          }
        } else {
          bp.reviveProgressMs = Math.max(0, (bp.reviveProgressMs ?? 0) - dtMs * 0.5);
        }
        continue;
      }

      if (bp.controlSlot === 'ai') {
        this.playerManualInputDirs.set(bp.id || 'p1', null);
        this.updateBotPlayer(bp, dtMs, dtSec);
      } else {
        const isP2 = bp.controlSlot === 'local2';
        const order = isP2 ? this.p2DirOrder : this.dirOrder;
        const activeDirs = order.filter((d) => this.isDirHeldForPlayer(d, isP2));
        const filteredDirs = activeDirs.filter((d) => !activeDirs.includes(OPPOSITE_DIR[d]));
        let primaryDir: Direction | null = filteredDirs.length > 0 ? filteredDirs[filteredDirs.length - 1] : null;
        let fallbackDir: Direction | null = filteredDirs.length > 1 ? filteredDirs[filteredDirs.length - 2] : null;

        if (!isP2 && !primaryDir && (Math.abs(this.touchVector.x) > 0.15 || Math.abs(this.touchVector.y) > 0.15)) {
          if (Math.abs(this.touchVector.x) >= Math.abs(this.touchVector.y)) {
            primaryDir = this.touchVector.x > 0 ? 'right' : 'left';
          } else {
            primaryDir = this.touchVector.y > 0 ? 'down' : 'up';
          }
        }

        if (!primaryDir && bp.isDashing) {
          primaryDir = bp.dir;
        }
        if (bp.skullCurse?.id === 'reverse') {
          if (primaryDir) primaryDir = invertDirection(primaryDir);
          if (fallbackDir) fallbackDir = invertDirection(fallbackDir);
        }
        this.playerManualInputDirs.set(bp.id || 'p1', primaryDir ? DIR_VECTOR[primaryDir] : null);
        this.updateBomberMovement(bp, primaryDir, fallbackDir, dtMs, dtSec);
      }
    }

    // Contagious skull curse transfer on player-to-player touch
    for (let i = 0; i < this.players.length; i++) {
      const a = this.players[i];
      if (!a.skullCurse || a.isDead || a.isDowned || a.skullCurse.transferCooldownMs > 0) continue;
      for (let j = 0; j < this.players.length; j++) {
        if (i === j) continue;
        const b = this.players[j];
        if (b.isDead || b.isDowned || b.skullCurse) continue;
        if (!areOnSameFloor(a.floorLevel, b.floorLevel)) continue;
        const dist = Math.hypot(
          a.x + a.width / 2 - (b.x + b.width / 2),
          a.y + a.height / 2 - (b.y + b.height / 2)
        );
        if (dist <= TILE_SIZE * 0.78) {
          const meta = SKULL_CURSE_META[a.skullCurse.id];
          b.skullCurse = { ...a.skullCurse, transferCooldownMs: 950 };
          a.skullCurse = null;
          this.renderer.spawnRingPx(b.x + b.width / 2, b.y + b.height / 2, meta.color, 34, 0.3, (b.floorLevel ?? 0) as 0 | 1);
          this.spawnFloater('¡CONTAGIO!', b.x + b.width / 2, b.y - 10, meta.color, (b.floorLevel ?? 0) as FloorLevel);
          if (b.controlSlot !== 'ai' || a.controlSlot !== 'ai') audioController.playSfx('click');
          break;
        }
      }
    }
  }

  private updateBomberMovement(
    p: PlayerState,
    primaryDir: Direction | null,
    fallbackDir: Direction | null,
    dtMs: number,
    dtSec: number
  ): void {
    const ownerTag = p.id || 'p1';
    p.squashX += (1 - p.squashX) * Math.min(1, dtSec * 14);
    p.squashY += (1 - p.squashY) * Math.min(1, dtSec * 14);
    p.hitFlashMs = Math.max(0, p.hitFlashMs - dtMs);
    p.actionAnim = stepPlayerActionAnim(p.actionAnim, dtMs);
    p.mountTransition = stepMountTransitionState(p.mountTransition, dtMs);

    if (p.invincibleTimerMs > 0) {
      p.invincibleTimerMs -= dtMs;
      if (p.invincibleTimerMs <= 0) {
        p.invincibleTimerMs = 0;
        p.isInvincible = false;
      }
    }

    const petBonuses = getPetEffectiveBonuses(p.pet);
    if (p.dashEnergy < p.maxDashEnergy && !p.isDashing && !p.isJumping) {
      p.dashEnergy = Math.min(p.maxDashEnergy, p.dashEnergy + dtSec * petBonuses.dashRegenPerSec);
    }

    for (let i = p.dashGhostTrails.length - 1; i >= 0; i--) {
      p.dashGhostTrails[i].ttlMs -= dtMs;
      if (p.dashGhostTrails[i].ttlMs <= 0) {
        p.dashGhostTrails.splice(i, 1);
      }
    }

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
        const mountedPet = p.pet && p.pet.status === 'healthy' && p.pet.mounted ? p.pet : null;
        if (mountedPet || p.mount) {
          const fxColor = mountedPet
            ? PET_VARIANTS[mountedPet.variant].accentColor
            : MOUNT_DEFS[p.mount!].bodyColor;
          const fxFloor = (p.floorLevel ?? 0) as 0 | 1;
          this.renderer.spawnBurstPx(p.x + p.width / 2, p.y + p.height / 2 + 4, fxColor, 12, 0.9, fxFloor);
          this.renderer.spawnRingPx(p.x + p.width / 2, p.y + p.height + 2, fxColor, 34, 0.28, fxFloor);
        }
        this.checkBomberItemPickup(p);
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

    if (p.ridingMinecartId) {
      const cart = this.minecarts.find((c) => c.id === p.ridingMinecartId && c.hp > 0);
      if (!cart) {
        p.ridingMinecartId = null;
      } else {
        this.playerMinecartDesiredDir.set(ownerTag, primaryDir);
        p.visionAngle = stepAngleToward(p.visionAngle, directionToAngle(cart.dir), dtSec * 20);
        if (cart.elevation === 0 && !cart.isAirborne) {
          this.checkBomberItemPickup(p);
        }
        return;
      }
    }

    if (primaryDir) p.dir = primaryDir;
    p.visionAngle = stepAngleToward(p.visionAngle, directionToAngle(p.dir), dtSec * 20);

    const effective = this.getPlayerEffectiveMoveStats(p);
    const pxPerSec = effective.speed * TILE_SIZE * 1.15 * (p.isDashing ? 2.45 : 1);
    const stepPx = pxPerSec * dtSec;

    const currentFloorLevel = (p.floorLevel ?? 0) as FloorLevel;
    const movementBombs = this.bombs.filter((bomb) => (bomb.floorLevel ?? 0) === currentFloorLevel);
    const ignoreBombIds = new Set<string>();
    for (const bomb of movementBombs) {
      if (bomb.passThroughOwners.includes(ownerTag) || bomb.passThroughOwners.includes('player')) {
        const bx = bomb.gx * TILE_SIZE;
        const by = bomb.gy * TILE_SIZE;
        const overlaps =
          p.x < bx + TILE_SIZE - 4 && p.x + p.width > bx + 4 && p.y < by + TILE_SIZE - 4 && p.y + p.height > by + 4;
        if (overlaps) {
          ignoreBombIds.add(bomb.id);
        } else {
          bomb.passThroughOwners = bomb.passThroughOwners.filter((o) => o !== ownerTag && o !== 'player');
        }
      }
    }

    const activeFloorLevel = (p.floorLevel ?? 0) as FloorLevel;
    const movementTiles = this.getTilesForFloorLevel(activeFloorLevel);
    const activeBombs = this.bombs.filter((bomb) => (bomb.floorLevel ?? 0) === activeFloorLevel);
    const assistMarginPx = 20;
    const botEnemyBlockers = activeFloorLevel === 0 && p.controlSlot === 'ai'
      ? [
          ...this.enemies
            .filter((enemy) => !enemy.dying && !enemy.isJumping)
            .map((enemy) => ({ x: enemy.x + 3, y: enemy.y + 3, width: enemy.width - 6, height: enemy.height - 6 })),
          ...(this.boss && !this.boss.defeated
            ? [{ x: this.boss.x - 4, y: this.boss.y - 4, width: this.boss.width + 8, height: this.boss.height + 8 }]
            : []),
        ]
      : [];
    const barrierRects =
      activeFloorLevel === 0
        ? this.terrainBarriers.getNearbyBarrierRects(p.x, p.y, p.width, p.height, stepPx + 12)
        : [];
    const combinedBlockedRects =
      botEnemyBlockers.length > 0 && barrierRects.length > 0
        ? [...botEnemyBlockers, ...barrierRects]
        : barrierRects.length > 0
          ? barrierRects
          : botEnemyBlockers;
    const moveVec = primaryDir ? DIR_VECTOR[primaryDir] : { dx: 0, dy: 0 };
    let res = movePlayerWithCornerAssist({
      tiles: movementTiles,
      x: p.x,
      y: p.y,
      width: p.width,
      height: p.height,
      dx: moveVec.dx,
      dy: moveVec.dy,
      stepPx,
      assistMarginPx,
      bombs: activeBombs,
      ignoreBombIds,
      insetPx: 2,
      barrierInsetPx: 1.5,
      blockedRects: combinedBlockedRects,
      blockedTileKeys: this.hazardBlockedKeys,
    });

    if (!res.moved && !res.hitBomb && fallbackDir) {
      const fbVec = DIR_VECTOR[fallbackDir];
      const fbRes = movePlayerWithCornerAssist({
        tiles: movementTiles,
        x: p.x,
        y: p.y,
        width: p.width,
        height: p.height,
        dx: fbVec.dx,
        dy: fbVec.dy,
        stepPx,
        assistMarginPx,
        bombs: activeBombs,
        ignoreBombIds,
        insetPx: 2,
        barrierInsetPx: 1.5,
        blockedRects: combinedBlockedRects,
        blockedTileKeys: this.hazardBlockedKeys,
      });
      if (fbRes.moved || fbRes.hitBomb) {
        res = fbRes;
        p.dir = fallbackDir;
        p.visionAngle = stepAngleToward(p.visionAngle, directionToAngle(p.dir), dtSec * 20);
      }
    }

    p.x = res.x;
    p.y = res.y;
    const targetLiftPx =
      activeFloorLevel === 0
        ? this.terrainBarriers.getElevationLiftPxAtPixel(p.x + p.width / 2, p.y + p.height / 2)
        : 0;
    const prevLiftPx = p.accessVisualOffsetPx ?? 0;
    const liftLerp = Math.min(1, dtSec * 14);
    const nextLiftPx = prevLiftPx + (targetLiftPx - prevLiftPx) * liftLerp;
    p.accessVisualOffsetPx = Math.abs(nextLiftPx) < 0.05 && targetLiftPx === 0 ? 0 : nextLiftPx;
    p.isMoving = res.moved && Boolean(primaryDir);

    const stepDustCd = Math.max(0, (this.playerStepDustCooldownMs.get(ownerTag) ?? 0) - dtMs);
    const cornerSparkCd = Math.max(0, (this.playerCornerSparkCooldownMs.get(ownerTag) ?? 0) - dtMs);
    this.playerStepDustCooldownMs.set(ownerTag, stepDustCd);
    this.playerCornerSparkCooldownMs.set(ownerTag, cornerSparkCd);

    if (p.isMoving) {
      const activeMountedPet = p.pet && p.pet.status === 'healthy' && p.pet.mounted ? p.pet : null;
      const isRiding = Boolean(activeMountedPet || p.mount);
      const prevStepHalf = Math.floor(p.walkCycle / Math.PI);
      p.walkCycle += dtSec * (p.isDashing ? 16 : isRiding ? 13.5 : 9.5);
      const nextStepHalf = Math.floor(p.walkCycle / Math.PI);
      const fxFloor = activeFloorLevel as 0 | 1;
      const charGlow = getCharacterDef(p.characterId).palette.glow;
      if (nextStepHalf !== prevStepHalf && stepDustCd <= 0) {
        this.playerStepDustCooldownMs.set(ownerTag, p.isDashing ? 55 : isRiding ? 90 : 155);
        const dustColor = p.isDashing
          ? charGlow
          : activeMountedPet
            ? PET_VARIANTS[activeMountedPet.variant].accentColor
            : p.mount
              ? MOUNT_DEFS[p.mount].bodyColor
              : '#cbd5e1';
        this.renderer.spawnStepDustPx(
          p.x + p.width / 2,
          p.y + p.height + 2,
          dustColor,
          p.isDashing ? 5 : isRiding ? 3 : 2,
          fxFloor
        );
        if (fxFloor === 0 && this.propRuntimeStates.size > 0) {
          const stepGx = Math.floor((p.x + p.width / 2) / TILE_SIZE);
          const stepGy = Math.floor((p.y + p.height / 2) / TILE_SIZE);
          rustlePropsNearEntity(this.propRuntimeStates, stepGx, stepGy, p.dir);
        }
      }
      if (res.slidCorner && cornerSparkCd <= 0) {
        this.playerCornerSparkCooldownMs.set(ownerTag, 115);
        const dirVec = DIR_VECTOR[p.dir];
        this.renderer.spawnCornerSparkPx(
          p.x + p.width / 2 + dirVec.dx * 10,
          p.y + p.height / 2 + dirVec.dy * 10,
          dirVec.dx,
          dirVec.dy,
          charGlow,
          fxFloor
        );
      }
    }

    if (res.hitBomb && res.hitBombDir && effective.canKick) {
      const b = res.hitBomb;
      const vec = DIR_VECTOR[res.hitBombDir];
      const nextGx = b.gx + vec.dx;
      const nextGy = b.gy + vec.dy;
      const edgeOpenForKick =
        activeFloorLevel !== 0 || this.terrainBarriers.canCrossEdge(b.gx, b.gy, res.hitBombDir);
      if (
        edgeOpenForKick &&
        canOccupyTile(movementTiles, nextGx, nextGy, {
          bombs: activeBombs,
          blockedTileKeys: this.hazardBlockedKeys,
        })
      ) {
        b.state = 'SLIDING';
        b.conveyorCarryDir = null;
        const kickSpeed = p.mount ? 380 : 320;
        b.vx = vec.dx * kickSpeed;
        b.vy = vec.dy * kickSpeed;
        b.passThroughOwners = [];
        p.actionAnim = createPlayerActionAnim('kick', res.hitBombDir);
        audioController.playBombKickSfx();
      }
    }

    this.checkBomberItemPickup(p);
  }

  private getDangerousTileSet(floorLevel: FloorLevel = 0): Set<string> {
    const danger = new Set<string>();
    const floorTiles = this.getTilesForFloorLevel(floorLevel);
    for (const b of this.bombs) {
      if (!areOnSameFloor(b.floorLevel, floorLevel) || b.state === 'CARRIED') continue;
      const cells = computeBombExplosionCells(
        floorTiles,
        b.gx,
        b.gy,
        b.range,
        b.variant ?? 'classic'
      );
      for (const c of cells) danger.add(`${c.gx},${c.gy}`);
    }
    for (const exp of this.explosions) {
      if (!areOnSameFloor(exp.floorLevel, floorLevel)) continue;
      for (const c of exp.cells) danger.add(`${c.gx},${c.gy}`);
    }
    return danger;
  }

  private updateBotPlayer(bot: PlayerState, dtMs: number, dtSec: number): void {
    bot.botCooldownMs = Math.max(0, (bot.botCooldownMs ?? 0) - dtMs);
    bot.botTurnCommitMs = Math.max(0, (bot.botTurnCommitMs ?? 0) - dtMs);
    bot.botLoopRecoveryMs = Math.max(0, (bot.botLoopRecoveryMs ?? 0) - dtMs);

    const botFloorLevel = (bot.floorLevel ?? 0) as FloorLevel;
    const botTiles = this.getTilesForFloorLevel(botFloorLevel);
    const botBombs = this.bombs.filter((bomb) => areOnSameFloor(bomb.floorLevel, botFloorLevel));
    const botEnemies = this.enemies.filter((enemy) => areOnSameFloor(enemy.floorLevel, botFloorLevel));
    const botItems = this.items.filter((item) => areOnSameFloor(item.floorLevel, botFloorLevel));
    const botMinecarts = this.minecarts.filter((cart) => areOnSameFloor(cart.floorLevel, botFloorLevel));
    const gridWidth = botTiles[0]?.length ?? 15;
    const gridHeight = botTiles.length;
    const gx = Math.floor((bot.x + bot.width / 2) / TILE_SIZE);
    const gy = Math.floor((bot.y + bot.height / 2) / TILE_SIZE);
    const currentKey = `${gx},${gy}`;
    const ownerTag = bot.id || 'bot';
    const personality = bot.botPersonality ?? getBotPersonalityForPlayerIndex(bot.spawnCornerIndex ?? 0);
    const dangerSet = this.getDangerousTileSet(botFloorLevel);
    const inDanger = dangerSet.has(currentKey);
    if (inDanger) {
      bot.botObjective = undefined;
      bot.botState = 'retreating';
    }

    const usesDownedRevive = getGameModeDef(this.gameMode).usesDownedRevive;
    const downedAllies = usesDownedRevive
      ? this.players.filter(
          (other) =>
            other !== bot &&
            other.isDowned &&
            !other.isDead &&
            areOnSameFloor(other.floorLevel, botFloorLevel) &&
            (bot.team === undefined || bot.team === 'none' || other.team === bot.team)
        )
      : [];
    const botCenterX = bot.x + bot.width / 2;
    const botCenterY = bot.y + bot.height / 2;

    if (bot.ridingMinecartId) {
      const cart = botMinecarts.find((c) => c.id === bot.ridingMinecartId && c.hp > 0);
      if (!cart) {
        bot.ridingMinecartId = null;
      } else {
        if (downedAllies.length > 0 && !inDanger && this.dismountMinecart(bot, false)) {
          bot.botObjective = undefined;
          bot.botTurnCommitMs = 0;
        } else {
          let minecartTarget: GridPoint | null = bot.botObjective
            ? { x: bot.botObjective.objectiveGx, y: bot.botObjective.objectiveGy }
            : null;
          if (!minecartTarget) {
            for (const enemy of botEnemies) {
              if (!enemy.dying && enemy.hp > 0) {
                minecartTarget = {
                  x: Math.floor((enemy.x + enemy.width / 2) / TILE_SIZE),
                  y: Math.floor((enemy.y + enemy.height / 2) / TILE_SIZE),
                };
                break;
              }
            }
          }
          if (!minecartTarget) {
            for (const other of this.players) {
              if (
                other === bot ||
                other.isDead ||
                other.isDowned ||
                !areOnSameFloor(other.floorLevel, botFloorLevel)
              ) continue;
              if (shouldHarmTargetInMode({ mode: this.gameMode, attackerPlayerId: bot.id, attackerTeam: bot.team, targetPlayer: other, friendlyFireOverride: this.activeRuleset?.friendlyFire })) {
                minecartTarget = {
                  x: Math.floor((other.x + other.width / 2) / TILE_SIZE),
                  y: Math.floor((other.y + other.height / 2) / TILE_SIZE),
                };
                break;
              }
            }
          }
          const mcDecision = getBotMinecartInput({
            cart,
            railMap: this.railMap,
            targetTile: minecartTarget,
            dangerTiles: dangerSet,
          });
          if (mcDecision.shouldDismount && this.dismountMinecart(bot, false)) {
            this.updateBomberMovement(bot, mcDecision.desiredDir, null, dtMs, dtSec);
            return;
          }
          this.updateBomberMovement(bot, mcDecision.desiredDir, null, dtMs, dtSec);
          return;
        }
      }
    }

    // Record tile changes. A repeated A-B-A-B pattern triggers a temporary anti-loop response.
    if (bot.botLastTileKey && bot.botLastTileKey !== currentKey) {
      const recent = bot.botRecentTiles ?? [];
      recent.unshift(bot.botLastTileKey);
      bot.botRecentTiles = recent.slice(0, 10);
      bot.botNoProgressMs = 0;
      if (
        recent.length >= 3 &&
        currentKey === recent[1] &&
        recent[0] === recent[2]
      ) {
        bot.botLoopRecoveryMs = Math.max(bot.botLoopRecoveryMs ?? 0, 1500);
        bot.botTurnCommitMs = 0;
      }
    } else {
      bot.botNoProgressMs = (bot.botNoProgressMs ?? 0) + dtMs;
    }
    bot.botLastTileKey = currentKey;
    const searchHistory = bot.botSearchVisitedTiles ?? [];
    if (searchHistory[0] !== currentKey) {
      const previousVisit = searchHistory.indexOf(currentKey);
      if (previousVisit >= 0) searchHistory.splice(previousVisit, 1);
      searchHistory.unshift(currentKey);
      bot.botSearchVisitedTiles = searchHistory.slice(0, gridWidth * gridHeight);
    }

    const enemyBlockedTiles = new Set<string>();
    const markEnemyOccupiedTiles = (x: number, y: number, width: number, height: number): void => {
      const minGx = Math.floor((x + 4) / TILE_SIZE);
      const maxGx = Math.floor((x + width - 4) / TILE_SIZE);
      const minGy = Math.floor((y + 4) / TILE_SIZE);
      const maxGy = Math.floor((y + height - 4) / TILE_SIZE);
      for (let ty = minGy; ty <= maxGy; ty++) {
        for (let tx = minGx; tx <= maxGx; tx++) enemyBlockedTiles.add(`${tx},${ty}`);
      }
    };
    for (const enemy of botEnemies) {
      if (!enemy.dying && !enemy.isJumping) {
        markEnemyOccupiedTiles(enemy.x, enemy.y, enemy.width, enemy.height);
      }
    }
    if (botFloorLevel === 0 && this.boss && !this.boss.defeated) {
      markEnemyOccupiedTiles(this.boss.x, this.boss.y, this.boss.width, this.boss.height);
    }

    const canStep = (tx: number, ty: number): boolean => {
      const tile = botTiles[ty]?.[tx];
      if (
        tile !== TileType.EMPTY ||
        enemyBlockedTiles.has(`${tx},${ty}`) ||
        this.hazardBlockedKeys.has(`${tx},${ty}`)
      ) return false;
      const blockingBomb = botBombs.some(
        (bomb) =>
          bomb.state !== 'CARRIED' &&
          bomb.state !== 'THROWN' &&
          bomb.gx === tx &&
          bomb.gy === ty &&
          !bomb.passThroughOwners.includes(ownerTag)
      );
      return !blockingBomb;
    };

    const canCrossBotEdge = (fx: number, fy: number, direction: Direction): boolean =>
      botFloorLevel !== 0 || this.terrainBarriers.canCrossEdge(fx, fy, direction);

    const forward = DIR_VECTOR[bot.dir];
    const forwardSafe =
      canCrossBotEdge(gx, gy, bot.dir) &&
      canStep(gx + forward.dx, gy + forward.dy) &&
      !dangerSet.has(`${gx + forward.dx},${gy + forward.dy}`);
    const hasStaleRescueObjective =
      bot.botObjective?.kind === 'rescue' &&
      !downedAllies.some((ally) => {
        const ax = Math.floor((ally.x + ally.width / 2) / TILE_SIZE);
        const ay = Math.floor((ally.y + ally.height / 2) / TILE_SIZE);
        return ax === bot.botObjective?.objectiveGx && ay === bot.botObjective?.objectiveGy;
      });
    const shouldPreemptForDownedAlly =
      downedAllies.length > 0 && bot.botObjective?.kind !== 'rescue';
    const mustReplan =
      inDanger ||
      hasStaleRescueObjective ||
      shouldPreemptForDownedAlly ||
      (bot.botTurnCommitMs ?? 0) <= 0 ||
      !forwardSafe ||
      (bot.botNoProgressMs ?? 0) >= 750;

    const shouldPlanObjectives = !inDanger && mustReplan;
    const activeBombVariant = bot.activeBombVariant ?? 'classic';
    const effectiveStats = this.getPlayerEffectiveMoveStats(bot);
    const reachableDistances = shouldPlanObjectives
      ? getBotReachableDistanceMap(
          { x: gx, y: gy },
          gridWidth,
          gridHeight,
          canStep,
          dangerSet,
          canCrossBotEdge
        )
      : null;
    const routeDistance = (tx: number, ty: number): number => {
      if (reachableDistances) return reachableDistances.get(`${tx},${ty}`) ?? Infinity;
      return Math.abs(tx - gx) + Math.abs(ty - gy);
    };
    const dirs: Direction[] = ['up', 'down', 'left', 'right'];
    const alliedTeammates = this.players.filter(
      (other) =>
        other !== bot &&
        !other.isDead &&
        !other.isDowned &&
        (other.floorLevel ?? 0) === (bot.floorLevel ?? 0) &&
        bot.team !== undefined &&
        bot.team !== 'none' &&
        other.team === bot.team
    );

    type BotTarget = {
      gx: number;
      gy: number;
      kind: 'rescue' | 'hostile' | 'item' | 'block' | 'support' | 'search';
      objectiveGx: number;
      objectiveGy: number;
    };
    const hostiles: Array<{ x: number; y: number }> = [];
    const unreachableObjectives: Array<{ x: number; y: number }> = [];
    const unreachableDownedAllies: Array<{ x: number; y: number }> = [];
    let hasReachableRescue = false;
    let breachingForRescue = false;
    let target: BotTarget | null = null;
    let bestTargetScore = Infinity;
    const healthRatio = bot.maxHealth > 0 ? bot.health / bot.maxHealth : 1;

    const addTarget = (
      tx: number,
      ty: number,
      kind: Exclude<BotTarget['kind'], 'support' | 'search'>,
      bonus = 0,
      objective: { x: number; y: number } = { x: tx, y: ty }
    ): void => {
      if (!shouldPlanObjectives || inDanger || tx < 0 || ty < 0 || tx >= gridWidth || ty >= gridHeight) return;
      // Never let item proximity/healing bonuses or nearby hostiles preempt a reachable teammate revive.
      if (hasReachableRescue && kind !== 'rescue') return;

      // Objective selection uses real walkable distance when replanning.
      const distance = routeDistance(tx, ty);
      if (!Number.isFinite(distance)) {
        if (kind === 'rescue' || kind === 'hostile' || kind === 'item') {
          unreachableObjectives.push({ x: objective.x, y: objective.y });
        }
        return;
      }

      const priority = getBotTargetPriority(personality, kind);
      const distanceWeight = personality === 'tactician' && kind === 'hostile' ? 0.9 : 1;
      let coordinationPenalty = 0;

      // Rescue deduplication is handled explicitly via getBotRescueScoreBonus so a nearby
      // ally who is busy fighting never discourages bots from rescuing a downed teammate.
      if (kind !== 'rescue') {
        const myObjectiveDistance =
          Math.abs(objective.x - gx) + Math.abs(objective.y - gy);
        const allyDistances = alliedTeammates.map((ally) => {
          const allyX = Math.floor((ally.x + ally.width / 2) / TILE_SIZE);
          const allyY = Math.floor((ally.y + ally.height / 2) / TILE_SIZE);
          return Math.abs(objective.x - allyX) + Math.abs(objective.y - allyY);
        });
        const nearestAllyDistance = allyDistances.reduce(
          (best, value) => Math.min(best, value),
          Infinity
        );
        const nearbyAllyCount = allyDistances.filter((value) => value <= 2).length;
        const allyHasObjectiveLead = alliedTeammates.some((ally) => {
          const allyX = Math.floor((ally.x + ally.width / 2) / TILE_SIZE);
          const allyY = Math.floor((ally.y + ally.height / 2) / TILE_SIZE);
          const allyDistance = Math.abs(objective.x - allyX) + Math.abs(objective.y - allyY);
          const isClearlyCloser = allyDistance + 1 < myObjectiveDistance;
          const winsEqualDistanceTie =
            Math.abs(allyDistance - myObjectiveDistance) <= 1 &&
            (ally.spawnCornerIndex ?? 0) < (bot.spawnCornerIndex ?? 0);
          return allyDistance <= 8 && (isClearlyCloser || winsEqualDistanceTie);
        });

        // One bot claims an objective; teammates choose another task when possible.
        if (allyHasObjectiveLead) coordinationPenalty += 14;
        if (nearestAllyDistance <= 2) coordinationPenalty += 5;
        coordinationPenalty += Math.min(6, Math.max(0, nearbyAllyCount - 1) * 3);
      }

      const score =
        priority * 22 +
        distance * distanceWeight +
        coordinationPenalty -
        bonus;
      if (score < bestTargetScore) {
        bestTargetScore = score;
        target = {
          gx: tx,
          gy: ty,
          kind,
          objectiveGx: objective.x,
          objectiveGy: objective.y,
        };
      }
    };

    const addHostileObjective = (hostileX: number, hostileY: number): void => {
      hostiles.push({ x: hostileX, y: hostileY });
      addTarget(hostileX, hostileY, 'hostile', 0, { x: hostileX, y: hostileY });
      if (!shouldPlanObjectives) return;

      // Prefer a reachable firing lane over walking directly into an enemy.
      // The actual bomb pattern is checked, so walls and blocks cannot create false lanes.
      for (const direction of dirs) {
        const vector = DIR_VECTOR[direction];
        for (let distance = 1; distance <= effectiveStats.bombRange; distance++) {
          const firingX = hostileX + vector.dx * distance;
          const firingY = hostileY + vector.dy * distance;
          if (
            firingX <= 0 ||
            firingY <= 0 ||
            firingX >= gridWidth - 1 ||
            firingY >= gridHeight - 1 ||
            botTiles[firingY]?.[firingX] !== TileType.EMPTY ||
            dangerSet.has(`${firingX},${firingY}`) ||
            !Number.isFinite(routeDistance(firingX, firingY))
          ) {
            continue;
          }

          const blastReachesTarget = computeBombExplosionCells(
            botTiles,
            firingX,
            firingY,
            effectiveStats.bombRange,
            activeBombVariant
          ).some((cell) => cell.gx === hostileX && cell.gy === hostileY);
          if (!blastReachesTarget) continue;

          // Prefer a little more distance when the shot remains clear and reachable.
          addTarget(
            firingX,
            firingY,
            'hostile',
            2 + distance * 0.65,
            { x: hostileX, y: hostileY }
          );
        }
      }
    };

    // Evaluate all downed teammates so bots prioritize the closest/most urgent rescue,
    // use safe adjacent revive tiles if needed, and breach blocks toward trapped allies.
    if (shouldPlanObjectives && downedAllies.length > 0) {
      for (const downedAlly of downedAllies) {
        const allyTile = {
          x: Math.floor((downedAlly.x + downedAlly.width / 2) / TILE_SIZE),
          y: Math.floor((downedAlly.y + downedAlly.height / 2) / TILE_SIZE),
        };
        const alreadyTargetedByOtherRescuer = alliedTeammates.some(
          (other) =>
            other.controlSlot === 'ai' &&
            other.botObjective?.kind === 'rescue' &&
            other.botObjective.objectiveGx === allyTile.x &&
            other.botObjective.objectiveGy === allyTile.y
        );
        const rescueBonus = getBotRescueScoreBonus({
          personality,
          reviveProgressMs: downedAlly.reviveProgressMs ?? 0,
          alreadyTargetedByOtherRescuer,
          totalDownedAllies: downedAllies.length,
        });
        const approach = reachableDistances
          ? findBestRescueApproachTile(allyTile, reachableDistances, dangerSet, gridWidth, gridHeight)
          : null;
        if (approach) {
          hasReachableRescue = true;
          addTarget(approach.approach.x, approach.approach.y, 'rescue', rescueBonus, allyTile);
        } else {
          unreachableDownedAllies.push(allyTile);
          unreachableObjectives.push(allyTile);
        }
      }
    }

    const itemRange = personality === 'opportunist' ? 16 : personality === 'guardian' ? 13 : 12;
    for (const item of botItems) {
      if (botTiles[item.gy]?.[item.gx] !== TileType.EMPTY) continue;
      if (dangerSet.has(`${item.gx},${item.gy}`)) continue;
      const distance = routeDistance(item.gx, item.gy);
      if (!Number.isFinite(distance)) {
        unreachableObjectives.push({ x: item.gx, y: item.gy });
        continue;
      }
      if (distance > itemRange) continue;

      const isHealingItem = item.powerupId === 'HEALTH_UP';
      const healingBonus = isHealingItem && healthRatio < 1
        ? 18 + (1 - healthRatio) * 42
        : 0;
      const proximityBonus = distance <= 8 ? Math.max(8, 34 - distance * 3.5) : 0;
      addTarget(item.gx, item.gy, 'item', healingBonus + proximityBonus);
    }

    // Bots also seek nearby parked Minecarts when distant targets exist to traverse fast & ram enemies
    if (shouldPlanObjectives && !bot.ridingMinecartId && botMinecarts.length > 0) {
      for (const cart of botMinecarts) {
        if (cart.hp <= 0 || cart.riderPlayerId !== null || cart.isAirborne || cart.elevation > 0 || cart.dismountLockMs > 0) {
          continue;
        }
        const cartKey = railKey(cart.gx, cart.gy);
        if (dangerSet.has(cartKey)) continue;
        const dist = routeDistance(cart.gx, cart.gy);
        if (Number.isFinite(dist) && dist <= 5) {
          addTarget(cart.gx, cart.gy, 'item', 14);
        }
      }
    }

    for (const other of this.players) {
      if (
        other === bot ||
        other.isDead ||
        other.isDowned ||
        (other.floorLevel ?? 0) !== (bot.floorLevel ?? 0)
      ) continue;
      if (
        !shouldHarmTargetInMode({
          mode: this.gameMode,
          attackerPlayerId: bot.id,
          attackerTeam: bot.team,
          targetPlayer: other,
          friendlyFireOverride: this.activeRuleset?.friendlyFire,
        })
      ) {
        continue;
      }
      const ox = Math.floor((other.x + other.width / 2) / TILE_SIZE);
      const oy = Math.floor((other.y + other.height / 2) / TILE_SIZE);
      addHostileObjective(ox, oy);
    }

    for (const enemy of botEnemies) {
      if (enemy.dying || enemy.hp <= 0) continue;
      const ex = Math.floor((enemy.x + enemy.width / 2) / TILE_SIZE);
      const ey = Math.floor((enemy.y + enemy.height / 2) / TILE_SIZE);
      addHostileObjective(ex, ey);
    }

    if (botFloorLevel === 0 && this.boss && !this.boss.defeated) {
      const bx = Math.floor((this.boss.x + this.boss.width / 2) / TILE_SIZE);
      const by = Math.floor((this.boss.y + this.boss.height / 2) / TILE_SIZE);
      addHostileObjective(bx, by);
    }

    // Approach destructible blocks from a reachable, safe neighboring tile.
    if (shouldPlanObjectives) {
      for (let ty = Math.max(1, gy - 5); ty <= Math.min(gridHeight - 2, gy + 5); ty++) {
        for (let tx = Math.max(1, gx - 5); tx <= Math.min(gridWidth - 2, gx + 5); tx++) {
          if (botTiles[ty]?.[tx] !== TileType.BLOCK) continue;
          for (const direction of dirs) {
            const vector = DIR_VECTOR[direction];
            const approachX = tx + vector.dx;
            const approachY = ty + vector.dy;
            if (!canStep(approachX, approachY) || dangerSet.has(`${approachX},${approachY}`)) continue;
            addTarget(approachX, approachY, 'block', 0, { x: tx, y: ty });
          }
        }
      }

      const humanAllyForBreach = alliedTeammates.find((ally) => ally.controlSlot !== 'ai');
      if (humanAllyForBreach) {
        const humanGx = Math.floor((humanAllyForBreach.x + humanAllyForBreach.width / 2) / TILE_SIZE);
        const humanGy = Math.floor((humanAllyForBreach.y + humanAllyForBreach.height / 2) / TILE_SIZE);
        if (!Number.isFinite(routeDistance(humanGx, humanGy))) {
          unreachableObjectives.push({ x: humanGx, y: humanGy });
        }
      }

      // If a downed teammate is blocked off behind destructible blocks, breach toward them
      // even when local items, enemies, or unrelated blocks exist.
      if (!hasReachableRescue && unreachableDownedAllies.length > 0 && reachableDistances) {
        const rescueBreach = findBotBreachBlockTarget(
          reachableDistances,
          botTiles,
          unreachableDownedAllies,
          {
            blockedTiles: dangerSet,
            canCrossEdge: canCrossBotEdge,
          }
        );
        if (rescueBreach) {
          breachingForRescue = true;
          target = {
            gx: rescueBreach.approach.x,
            gy: rescueBreach.approach.y,
            kind: 'block',
            objectiveGx: rescueBreach.block.x,
            objectiveGy: rescueBreach.block.y,
          };
        }
      }

      // If no direct objective is reachable, breach the closest destructible
      // block facing an unreachable goal (hostile/rescue/item/teammate) before sweeping.
      if (!target && reachableDistances && unreachableObjectives.length > 0) {
        const breach = findBotBreachBlockTarget(
          reachableDistances,
          botTiles,
          unreachableObjectives,
          {
            blockedTiles: dangerSet,
            canCrossEdge: canCrossBotEdge,
          }
        );
        if (breach) {
          target = {
            gx: breach.approach.x,
            gy: breach.approach.y,
            kind: 'block',
            objectiveGx: breach.block.x,
            objectiveGy: breach.block.y,
          };
        }
      }

      // If the bot cleared its local +/-5 zone (or no unreachable objective was queued yet),
      // keep opening paths by advancing to the nearest reachable destructible block on the board.
      if (!target && reachableDistances && (hostiles.length > 0 || unreachableObjectives.length > 0)) {
        const reservedBlockApproaches = new Set<string>();
        for (const ally of alliedTeammates) {
          if (ally.botObjective?.kind === 'block') {
            reservedBlockApproaches.add(`${ally.botObjective.gx},${ally.botObjective.gy}`);
          }
        }
        const nearestBlock = findNearestReachableBlockTarget(
          reachableDistances,
          botTiles,
          {
            blockedTiles: dangerSet,
            reservedTiles: reservedBlockApproaches,
            canCrossEdge: canCrossBotEdge,
          }
        );
        if (nearestBlock) {
          target = {
            gx: nearestBlock.approach.x,
            gy: nearestBlock.approach.y,
            kind: 'block',
            objectiveGx: nearestBlock.block.x,
            objectiveGy: nearestBlock.block.y,
          };
        }
      }

      // If living hostiles exist but none can currently be reached, enter a
      // dedicated search state and sweep unexplored reachable parts of the arena.
      // Keep a waypoint until it is reached so the bot does not reconsider it
      // on every decision tick.
      if (!target && hostiles.length > 0) {
        const reservedSearchTiles = new Set<string>();
        for (const ally of alliedTeammates) {
          const allyX = Math.floor((ally.x + ally.width / 2) / TILE_SIZE);
          const allyY = Math.floor((ally.y + ally.height / 2) / TILE_SIZE);
          reservedSearchTiles.add(`${allyX},${allyY}`);
          if (ally.botObjective?.kind === 'search') {
            reservedSearchTiles.add(`${ally.botObjective.gx},${ally.botObjective.gy}`);
          }
        }

        const previousSearch = bot.botObjective;
        const previousSearchKey = previousSearch
          ? `${previousSearch.gx},${previousSearch.gy}`
          : '';
        const canContinueSearch =
          previousSearch?.kind === 'search' &&
          previousSearchKey !== currentKey &&
          !reservedSearchTiles.has(previousSearchKey) &&
          !dangerSet.has(previousSearchKey) &&
          Number.isFinite(routeDistance(previousSearch.gx, previousSearch.gy));

        if (canContinueSearch) {
          target = { ...previousSearch };
        } else {
          const searchOptions = {
            blockedTiles: dangerSet,
            reservedTiles: reservedSearchTiles,
            visitedTiles: bot.botSearchVisitedTiles ?? [],
            canCrossEdge: canCrossBotEdge,
          };
          let searchTile = findBotSearchTile(
            { x: gx, y: gy },
            gridWidth,
            gridHeight,
            canStep,
            searchOptions
          );

          // When the bot has swept its whole reachable area, start another pass
          // while keeping the current tile excluded from the next destination.
          if (!searchTile) {
            bot.botSearchVisitedTiles = [currentKey];
            searchTile = findBotSearchTile(
              { x: gx, y: gy },
              gridWidth,
              gridHeight,
              canStep,
              { ...searchOptions, visitedTiles: [currentKey] }
            );
          }

          if (searchTile) {
            target = {
              gx: searchTile.x,
              gy: searchTile.y,
              kind: 'search',
              objectiveGx: searchTile.x,
              objectiveGy: searchTile.y,
            };
          }
        }
      }

      // If no enemy remains to search for, keep a concrete support position beside the human player.
      if (!target) {
        const humanAlly = alliedTeammates.find((ally) => ally.controlSlot !== 'ai');
        if (humanAlly) {
          const humanGx = Math.floor((humanAlly.x + humanAlly.width / 2) / TILE_SIZE);
          const humanGy = Math.floor((humanAlly.y + humanAlly.height / 2) / TILE_SIZE);
          const reservedSupportTiles = new Set<string>();
          for (const ally of alliedTeammates) {
            const allyX = Math.floor((ally.x + ally.width / 2) / TILE_SIZE);
            const allyY = Math.floor((ally.y + ally.height / 2) / TILE_SIZE);
            reservedSupportTiles.add(`${allyX},${allyY}`);
            if (ally.botObjective?.kind === 'support') {
              reservedSupportTiles.add(`${ally.botObjective.gx},${ally.botObjective.gy}`);
            }
          }
          const supportTile = findBotSupportTile(
            { x: gx, y: gy },
            { x: humanGx, y: humanGy },
            gridWidth,
            gridHeight,
            canStep,
            {
              blockedTiles: dangerSet,
              reservedTiles: reservedSupportTiles,
              recentTiles: bot.botRecentTiles ?? [],
              canCrossEdge: canCrossBotEdge,
            }
          );
          if (supportTile) {
            target = {
              gx: supportTile.x,
              gy: supportTile.y,
              kind: 'support',
              objectiveGx: supportTile.x,
              objectiveGy: supportTile.y,
            };
          } else if (reachableDistances) {
            const fallbackBlock = findNearestReachableBlockTarget(
              reachableDistances,
              botTiles,
              { blockedTiles: dangerSet, canCrossEdge: canCrossBotEdge }
            );
            if (fallbackBlock) {
              target = {
                gx: fallbackBlock.approach.x,
                gy: fallbackBlock.approach.y,
                kind: 'block',
                objectiveGx: fallbackBlock.block.x,
                objectiveGy: fallbackBlock.block.y,
              };
            }
          }
        }
      }

      bot.botObjective = target ? { ...target } : undefined;
    } else {
      target = bot.botObjective ? { ...bot.botObjective } : null;
    }

    const targetGx = target?.gx ?? gx;
    const targetGy = target?.gy ?? gy;
    const recentTiles = bot.botRecentTiles ?? [];
    const pathHistory = (bot.botLoopRecoveryMs ?? 0) > 0
      ? [...recentTiles, ...recentTiles.slice(0, 6)]
      : recentTiles;

    let chosenDir: Direction | null = bot.dir;

    if (inDanger) {
      // Keep a verified escape direction briefly; recalculate if blocked or its commitment expires.
      if (mustReplan) {
        chosenDir = findBotPathDirection(
          { x: gx, y: gy },
          { x: gx, y: gy },
          gridWidth,
          gridHeight,
          canStep,
            {
              personality,
              dangerTiles: dangerSet,
              recentTiles: pathHistory,
              currentDirection: bot.dir,
              allowDanger: true,
              seekSafeTile: true,
              canCrossEdge: canCrossBotEdge,
            }
        );
        bot.botTurnCommitMs = 120;
      }
    } else {
      const nearestThreatDistance = hostiles.reduce(
        (best, hostile) => Math.min(best, Math.abs(hostile.x - gx) + Math.abs(hostile.y - gy)),
        Infinity
      );
      const nearbyThreatCount = hostiles.filter(
        (hostile) => Math.abs(hostile.x - gx) + Math.abs(hostile.y - gy) <= 4
      ).length;
      const activeRescueAlly = downedAllies.reduce<PlayerState | null>((closest, ally) => {
        const dist = Math.hypot(ally.x + ally.width / 2 - botCenterX, ally.y + ally.height / 2 - botCenterY);
        if (!closest) return ally;
        const closestDist = Math.hypot(
          closest.x + closest.width / 2 - botCenterX,
          closest.y + closest.height / 2 - botCenterY
        );
        return dist < closestDist ? ally : closest;
      }, null);
      const distanceToNearestDownedPx = activeRescueAlly
        ? Math.hypot(
            activeRescueAlly.x + activeRescueAlly.width / 2 - botCenterX,
            activeRescueAlly.y + activeRescueAlly.height / 2 - botCenterY
          )
        : Infinity;
      const canCommitToRescue = Boolean(
        activeRescueAlly &&
        shouldBotCommitToRescue({
          inDanger,
          healthRatio,
          nearestThreatDistance,
          reviveProgressMs: activeRescueAlly.reviveProgressMs ?? 0,
          personality,
          hasShield: bot.hasShield,
        })
      );
      const holdForRescue = Boolean(
        activeRescueAlly &&
        shouldBotHoldForRescue({
          distanceToAllyPx: distanceToNearestDownedPx,
          inDanger,
          canCommit: canCommitToRescue,
        })
      );
      const isRescueMission = target?.kind === 'rescue' || breachingForRescue || holdForRescue;
      const shouldRetreat =
        !(isRescueMission && canCommitToRescue) &&
        shouldBotRetreat({
          healthRatio,
          nearestThreatDistance,
          nearbyThreatCount,
          personality,
          hasShield: bot.hasShield,
        });

      bot.botState = shouldRetreat
        ? 'retreating'
        : holdForRescue || target?.kind === 'rescue' || target?.kind === 'support'
          ? 'supporting'
          : target?.kind === 'search'
            ? 'searching'
            : target
              ? 'engaging'
              : 'searching';

      if (holdForRescue && !shouldRetreat) {
        // Stay parked smoothly inside the revive circle until the teammate stands up.
        chosenDir = null;
        bot.botNoProgressMs = 0;
        bot.botTurnCommitMs = 150;
      } else if (mustReplan) {
        if (shouldRetreat) {
          const retreatOptions = dirs.filter((direction) => {
            const vector = DIR_VECTOR[direction];
            const nx = gx + vector.dx;
            const ny = gy + vector.dy;
            return canCrossBotEdge(gx, gy, direction) && canStep(nx, ny) && !dangerSet.has(`${nx},${ny}`);
          });
          retreatOptions.sort((a, b) => {
            const av = DIR_VECTOR[a];
            const bv = DIR_VECTOR[b];
            const aThreat = hostiles.reduce(
              (best, h) => Math.min(best, Math.abs(gx + av.dx - h.x) + Math.abs(gy + av.dy - h.y)),
              Infinity
            );
            const bThreat = hostiles.reduce(
              (best, h) => Math.min(best, Math.abs(gx + bv.dx - h.x) + Math.abs(gy + bv.dy - h.y)),
              Infinity
            );
            const aVisits = recentTiles.filter((key) => key === `${gx + av.dx},${gy + av.dy}`).length;
            const bVisits = recentTiles.filter((key) => key === `${gx + bv.dx},${gy + bv.dy}`).length;
            return bThreat - aThreat || aVisits - bVisits;
          });
          chosenDir = retreatOptions[0] ?? null;
        } else if (target) {
          chosenDir = findBotPathDirection(
            { x: gx, y: gy },
            { x: targetGx, y: targetGy },
            gridWidth,
            gridHeight,
            canStep,
            {
              personality,
              dangerTiles: dangerSet,
              recentTiles: pathHistory,
              currentDirection: bot.dir,
              canCrossEdge: canCrossBotEdge,
            }
          );

          // Keep a reached support position. For a tactical target, a missing
          // path is not permission to wander randomly; wait for the next replan.
          if (!chosenDir && target.kind !== 'support' && target.kind !== 'search' && (targetGx !== gx || targetGy !== gy)) {
            const alternatives = dirs.filter((direction) => {
              const vector = DIR_VECTOR[direction];
              const nx = gx + vector.dx;
              const ny = gy + vector.dy;
              return canCrossBotEdge(gx, gy, direction) && canStep(nx, ny) && !dangerSet.has(`${nx},${ny}`);
            });
            alternatives.sort((a, b) => {
              const score = (direction: Direction): number => {
                const vector = DIR_VECTOR[direction];
                const nx = gx + vector.dx;
                const ny = gy + vector.dy;
                const visits = recentTiles.filter((key) => key === `${nx},${ny}`).length;
                const distance = Math.abs(nx - targetGx) + Math.abs(ny - targetGy);
                const reverse = direction === OPPOSITE_DIR[bot.dir] ? 1 : 0;
                return distance * 4 + visits * 3 + reverse;
              };
              return score(a) - score(b);
            });
            chosenDir = alternatives[0] ?? null;
          }
        } else {
          // No task and no teammate to support: stop rather than loop through
          // arbitrary neighboring tiles without completing an objective.
          chosenDir = null;
        }

        const decisionInterval =
          target?.kind === 'rescue' ? 140 :
          personality === 'hunter' ? 180 :
          personality === 'guardian' ? 300 :
          personality === 'tactician' ? 230 : 270;
        bot.botTurnCommitMs = decisionInterval;
        bot.botNoProgressMs = 0;
      } else if (!forwardSafe) {
        chosenDir = null;
      }
    }

    // Bomb only when the intended target is inside the actual blast pattern, or
    // a destructible wall is adjacent. Validate the bomb's escape route first.
    if (!inDanger && (bot.botCooldownMs ?? 0) <= 0 && botTiles[gy]?.[gx] === TileType.EMPTY) {
      const effective = this.getPlayerEffectiveMoveStats(bot);
      const activeBombs = this.bombs.filter(
        (bomb) => bomb.owner === 'player' && (bomb.ownerPlayerId ?? 'p1') === ownerTag && !bomb.isSubMunition
      ).length;

      if (activeBombs < effective.maxBombs) {
        const nearBlock = dirs.some((direction) => {
          const vector = DIR_VECTOR[direction];
          return botTiles[gy + vector.dy]?.[gx + vector.dx] === TileType.BLOCK;
        });
        const activeVariant = bot.activeBombVariant ?? 'classic';
        const predictedBlast = computeBombExplosionCells(botTiles, gx, gy, effective.bombRange, activeVariant);
        const wouldThreatenDownedAlly = downedAllies.some((ally) => {
          const ax = Math.floor((ally.x + ally.width / 2) / TILE_SIZE);
          const ay = Math.floor((ally.y + ally.height / 2) / TILE_SIZE);
          return predictedBlast.some((cell) => cell.gx === ax && cell.gy === ay);
        });
        const activeTarget = target as BotTarget | null;
        const targetInBlast = activeTarget?.kind === 'hostile' &&
          predictedBlast.some(
            (cell) => cell.gx === activeTarget.objectiveGx && cell.gy === activeTarget.objectiveGy
          );
        const shouldPlaceBomb =
          activeTarget?.kind !== 'rescue' &&
          !wouldThreatenDownedAlly &&
          (
            targetInBlast ||
            (nearBlock && (activeTarget?.kind === 'block' || activeTarget?.kind === 'hostile'))
          );

        if (shouldPlaceBomb) {
          const bombDanger = new Set(dangerSet);
          for (const cell of predictedBlast) bombDanger.add(`${cell.gx},${cell.gy}`);
          // A valid escape may need to cross several tiles inside the bomb radius.
          // Check that each candidate first step has a complete route beyond the blast,
          // without allowing the bot to step back onto the bomb after leaving it.
          const canStepAfterBomb = (tx: number, ty: number): boolean =>
            (tx !== gx || ty !== gy) && canStep(tx, ty);
          const viableEscapeDirs = dirs.filter((direction) => {
            const vector = DIR_VECTOR[direction];
            const nx = gx + vector.dx;
            const ny = gy + vector.dy;
            if (!canCrossBotEdge(gx, gy, direction) || !canStepAfterBomb(nx, ny)) return false;
            if (!bombDanger.has(`${nx},${ny}`)) return true;
            return Boolean(
              findBotPathDirection(
                { x: nx, y: ny },
                { x: nx, y: ny },
                gridWidth,
                gridHeight,
                canStepAfterBomb,
                {
                  personality,
                  dangerTiles: bombDanger,
                  recentTiles: pathHistory,
                  currentDirection: direction,
                  allowDanger: true,
                  seekSafeTile: true,
                  canCrossEdge: canCrossBotEdge,
                }
              )
            );
          });
          // Any single verified safe escape route lets guardian/tactician break out of 1-exit corners too
          const requiredExits = 1;
          const escapeDirection = viableEscapeDirs.length >= requiredExits
            ? findBotPathDirection(
                { x: gx, y: gy },
                { x: gx, y: gy },
                gridWidth,
                gridHeight,
                canStepAfterBomb,
                {
                  personality,
                  dangerTiles: bombDanger,
                  recentTiles: pathHistory,
                  currentDirection: bot.dir,
                  allowDanger: true,
                  seekSafeTile: true,
                  canCrossEdge: canCrossBotEdge,
                }
              )
            : null;

          if (escapeDirection) {
            this.triggerActionForPlayer(bot);
            bot.botCooldownMs =
              personality === 'hunter' ? 1250 :
              personality === 'guardian' ? 2100 :
              personality === 'tactician' ? 1750 : 1550;
            chosenDir = escapeDirection;
            bot.botTurnCommitMs = 420;
          }
        }
      }
    }

    this.updateBomberMovement(bot, chosenDir, null, dtMs, dtSec);
  }

  private updateMinecarts(dtMs: number): void {
    if (this.minecarts.length === 0) return;

    for (const [cid, cd] of this.cartRamCooldownMs) {
      if (cd <= dtMs) this.cartRamCooldownMs.delete(cid);
      else this.cartRamCooldownMs.set(cid, cd - dtMs);
    }

    for (const cart of this.minecarts) {
      if (cart.hp <= 0) continue;

      let rider: PlayerState | null = cart.riderPlayerId
        ? (this.players.find((p) => p.id === cart.riderPlayerId && !p.isDead && !p.isDowned) ?? null)
        : null;
      if (rider && !areOnSameFloor(rider.floorLevel, cart.floorLevel)) {
        rider.ridingMinecartId = null;
        rider = null;
      }
      if (cart.riderPlayerId && !rider) {
        cart.riderPlayerId = null;
        cart.hp = 0;
        this.minecartRamCombo.delete(cart.id);
        this.cartRamCooldownMs.delete(cart.id);
        continue;
      }
      if (!rider) {
        cart.hp = 0;
        continue;
      }

      const riderTag = rider.id || 'p1';
      const desiredDir = riderTag ? (this.playerMinecartDesiredDir.get(riderTag) ?? null) : null;
      const stepRes = stepMinecartMovement({
        cart,
        railMap: this.railMap,
        desiredDir,
        hasRider: Boolean(rider),
        dtMs,
      });

      const ccx = cart.x + cart.width / 2;
      const ccy = cart.y + cart.height / 2;

      if (stepRes.launched) {
        audioController.playSfx('minecartJump');
        this.renderer.spawnBurstPx(ccx, ccy + 8, '#fbbf24', 12, 1.05, (cart.floorLevel ?? 0) as 0 | 1);
        if (rider && rider.controlSlot !== 'ai') {
          this.spawnFloater('¡SALTO!', ccx, ccy - 18, '#fde047', (cart.floorLevel ?? 0) as FloorLevel);
        }
      }
      if (stepRes.landed) {
        audioController.playSfx('minecartLand');
        this.renderer.spawnBurstPx(ccx, ccy + 10, '#94a3b8', 12, 0.95, (cart.floorLevel ?? 0) as 0 | 1);
        this.shakeTrauma = Math.max(this.shakeTrauma, 0.2);
      }
      if (stepRes.emittedBoostBurst) {
        audioController.playSfx('minecartJump');
        this.renderer.spawnBurstPx(ccx, ccy + 6, '#fde047', 14, 1.15, (cart.floorLevel ?? 0) as 0 | 1);
        this.shakeTrauma = Math.max(this.shakeTrauma, 0.14);
        if (rider && rider.controlSlot !== 'ai') {
          this.spawnFloater('¡TURBO!', ccx, ccy - 18, '#fde047', (cart.floorLevel ?? 0) as FloorLevel);
        }
      }
      if (stepRes.emittedBrakeSpark) {
        audioController.playSfx('minecartBrake');
        this.renderer.spawnBurstPx(ccx, ccy + 10, '#fde047', 6, 0.8, (cart.floorLevel ?? 0) as 0 | 1);
      }
      if (stepRes.emittedRollSpark) {
        this.renderer.spawnBurstPx(ccx, ccy + 8, '#cbd5e1', 5, 0.65, (cart.floorLevel ?? 0) as 0 | 1);
      }

      if (!rider || cart.speedPxPerSec < 22) {
        this.minecartRamCombo.delete(cart.id);
      }

      if (rider) {
        rider.x = cart.x + (cart.width - rider.width) / 2;
        rider.y = cart.y + (cart.height - rider.height) / 2;
        rider.dir = cart.dir;
        rider.isMoving = cart.speedPxPerSec > 5;
        // Consume turn buffer only once the cart successfully aligns onto the requested direction
        if (desiredDir && cart.dir === desiredDir) {
          this.playerMinecartDesiredDir.set(riderTag!, null);
        }
      }

      // 2. High-speed Minecart ramming collisions on ground rails (2-HP enemy K.O. rule)
      if (
        rider &&
        !cart.isAirborne &&
        cart.elevation === 0 &&
        cart.speedPxPerSec >= 35 &&
        !this.cartRamCooldownMs.has(cart.id)
      ) {
        for (const e of this.enemies) {
          if (
            e.dying ||
            e.isJumping ||
            e.hp <= 0 ||
            !areOnSameFloor(cart.floorLevel, e.floorLevel)
          ) continue;
          if (
            this.rectsOverlap(
              cart.x + 2,
              cart.y + 2,
              cart.width - 4,
              cart.height - 4,
              e.x + 2,
              e.y + 2,
              e.width - 4,
              e.height - 4
            )
          ) {
            const impact = resolveMinecartEnemyImpact(
              e.hp,
              Boolean(e.isMiniBoss),
              cart.speedPxPerSec
            );
            this.damageEnemy(e, impact.enemyDamage, rider.id);
            audioController.playSfx('minecartClang');
            this.renderer.spawnBurstPx(
              ccx,
              ccy,
              impact.armorBreak ? '#fb923c' : '#facc15',
              impact.armorBreak ? 22 : 15,
              impact.armorBreak ? 1.25 : 1.05,
              (cart.floorLevel ?? 0) as 0 | 1
            );
            this.hitstopMs = Math.max(this.hitstopMs, impact.armorBreak ? 52 : impact.shouldRecoil ? 44 : 30);
            this.shakeTrauma = Math.min(1, this.shakeTrauma + (impact.armorBreak ? 0.42 : 0.3));

            if (impact.shouldRecoil) {
              this.cartRamCooldownMs.set(cart.id, 380);
              this.minecartRamCombo.delete(cart.id);
              cart.speedPxPerSec = 0;
              cart.dir = OPPOSITE_DIR[cart.dir];
              e.stunTimerMs = Math.max(e.stunTimerMs, 750);
            } else {
              const nextCombo = (this.minecartRamCombo.get(cart.id) ?? 0) + 1;
              this.minecartRamCombo.set(cart.id, nextCombo);
              this.addScoreForPlayer(rider, getMinecartRamComboBonus(nextCombo));
              if (nextCombo >= 2) {
                cart.speedPxPerSec = Math.min(cart.maxSpeedPxPerSec * 1.42, cart.speedPxPerSec + 28);
              }
              const comboLabel = impact.armorBreak
                ? '¡BLINDAJE ROTO!'
                : nextCombo >= 4
                  ? `¡IMPARABLE x${nextCombo}!`
                  : nextCombo === 3
                    ? '¡TRIPLE x3!'
                    : nextCombo === 2
                      ? '¡DOBLE x2!'
                      : '¡ATROPELLO!';
              this.spawnFloater(
                comboLabel,
                ccx,
                ccy - 16,
                impact.armorBreak ? '#fb923c' : nextCombo >= 2 ? '#fde047' : '#fef08a',
                (cart.floorLevel ?? 0) as FloorLevel
              );
            }
            if (impact.riderDamage > 0) {
              this.damageBomber(rider, `Choque blindado con ${e.name}`);
              this.spawnFloater(
                impact.enemyKilled ? '¡K.O. BLINDADO!' : '¡IMPACTO!',
                ccx,
                ccy - 14,
                '#fb7185',
                (cart.floorLevel ?? 0) as FloorLevel
              );
            }
            break;
          }
        }

        if (
          this.boss &&
          !this.boss.defeated &&
          (cart.floorLevel ?? 0) === 0 &&
          !this.cartRamCooldownMs.has(cart.id) &&
          this.rectsOverlap(
            cart.x + 2,
            cart.y + 2,
            cart.width - 4,
            cart.height - 4,
            this.boss.x - 6,
            this.boss.y - 6,
            this.boss.width + 12,
            this.boss.height + 12
          )
        ) {
          this.cartRamCooldownMs.set(cart.id, 460);
          const bossImpact = resolveMinecartEnemyImpact(this.boss.hp, true, cart.speedPxPerSec);
          this.damageBoss(bossImpact.enemyDamage, rider.id);
          audioController.playSfx('minecartClang');
          this.renderer.spawnBurstPx(ccx, ccy, '#fb923c', 20, 1.2, 0);
          this.hitstopMs = Math.max(this.hitstopMs, 50);
          this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.45);
          this.minecartRamCombo.delete(cart.id);
          cart.speedPxPerSec = 0;
          cart.dir = OPPOSITE_DIR[cart.dir];
          this.damageBomber(rider, `Choque con ${this.boss.name}`);
        }

        // 2b. PvP Minecart ramming vs rival Bombers (knockback + sparks + clang!)
        if (!this.cartRamCooldownMs.has(cart.id)) {
          for (const target of this.players) {
            if (
              target === rider ||
              target.isDead ||
              target.isDowned ||
              target.isJumping ||
              target.ridingMinecartId ||
              !areOnSameFloor(cart.floorLevel, target.floorLevel)
            ) continue;
            if (
              !shouldHarmTargetInMode({
                mode: this.gameMode,
                attackerPlayerId: rider.id,
                attackerTeam: rider.team,
                targetPlayer: target,
                friendlyFireOverride: this.activeRuleset?.friendlyFire,
              })
            ) continue;
            if (
              this.rectsOverlap(
                cart.x + 2,
                cart.y + 2,
                cart.width - 4,
                cart.height - 4,
                target.x + 2,
                target.y + 2,
                target.width - 4,
                target.height - 4
              )
            ) {
              this.cartRamCooldownMs.set(cart.id, 420);
              const nextCombo = (this.minecartRamCombo.get(cart.id) ?? 0) + 1;
              this.minecartRamCombo.set(cart.id, nextCombo);
              this.addScoreForPlayer(rider, getMinecartRamComboBonus(nextCombo));
              this.damageBomber(target, `Atropellado por ${rider.name}`, rider.id);
              audioController.playSfx('minecartClang');
              this.renderer.spawnBurstPx(
                ccx,
                ccy,
                '#fb7185',
                22,
                1.25,
                (cart.floorLevel ?? 0) as 0 | 1
              );
              this.hitstopMs = Math.max(this.hitstopMs, 48);
              this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.4);
              this.spawnFloater(
                nextCombo >= 2 ? `¡EMBESTIDA x${nextCombo}!` : '¡EMBESTIDA!',
                ccx,
                ccy - 18,
                '#fb7185',
                (cart.floorLevel ?? 0) as FloorLevel
              );
              break;
            }
          }
        }
      }
    }

    // 3. Head-on metallic bounce between pairs of moving minecarts
    for (let i = 0; i < this.minecarts.length; i++) {
      const a = this.minecarts[i];
      if (this.cartRamCooldownMs.has(a.id)) continue;
      for (let j = i + 1; j < this.minecarts.length; j++) {
        const b = this.minecarts[j];
        if (this.cartRamCooldownMs.has(b.id)) continue;
        if (resolveMinecartVsMinecartBounce(a, b)) {
          this.cartRamCooldownMs.set(a.id, 260);
          this.cartRamCooldownMs.set(b.id, 260);
          this.minecartRamCombo.delete(a.id);
          this.minecartRamCombo.delete(b.id);
          const mx = (a.x + a.width / 2 + b.x + b.width / 2) / 2;
          const my = (a.y + a.height / 2 + b.y + b.height / 2) / 2;
          audioController.playSfx('minecartClang');
          this.renderer.spawnBurstPx(mx, my, '#e2e8f0', 14, 1.0, (a.floorLevel ?? 0) as 0 | 1);
          this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.24);
          this.hitstopMs = Math.max(this.hitstopMs, 28);
          this.spawnFloater('¡CLANG!', mx, my - 14, '#e2e8f0', (a.floorLevel ?? 0) as FloorLevel);
        }
      }
    }

    // Drop destroyed or unmounted minecarts so zero empty sprites remain parked on rails
    if (this.minecarts.some((c) => c.hp <= 0 || !c.riderPlayerId)) {
      this.minecarts = this.minecarts.filter((c) => c.hp > 0 && Boolean(c.riderPlayerId));
    }
  }

  private checkBomberItemPickup(p: PlayerState): void {
    const curGx = Math.floor((p.x + p.width / 2) / TILE_SIZE);
    const curGy = Math.floor((p.y + p.height / 2) / TILE_SIZE);
    const floorLevel = (p.floorLevel ?? 0) as FloorLevel;
    const floorTiles = this.getTilesForFloorLevel(floorLevel);
    for (let i = this.items.length - 1; i >= 0; i--) {
      const item = this.items[i];
      if ((item.floorLevel ?? 0) === floorLevel && item.gx === curGx && item.gy === curGy && floorTiles[item.gy]?.[item.gx] !== TileType.BLOCK) {
        this.collectItemForPlayer(p, item);
        this.items.splice(i, 1);
      }
    }
  }

  private addScoreForPlayer(p: PlayerState, rawPoints: number): void {
    const mult = this.gameMode === 'survival' ? getSurvivalWaveConfig(this.survivalWave).scoreMultiplier : 1;
    const scaledDelta = Math.round(rawPoints * mult);
    const prevPlayerScore = p.score ?? 0;
    const nextPlayerScore = applyScoreDelta(prevPlayerScore, scaledDelta);
    const appliedDelta = nextPlayerScore - prevPlayerScore;
    p.score = nextPlayerScore;
    if (p === this.player || this.gameMode === 'coop') {
      this.score = applyScoreDelta(this.score, appliedDelta);
    }
    if (p.team === 'alpha') {
      this.teamScores.alpha = applyScoreDelta(this.teamScores.alpha, appliedDelta);
    } else if (p.team === 'beta') {
      this.teamScores.beta = applyScoreDelta(this.teamScores.beta, appliedDelta);
    }
  }

  private collectItemForPlayer(p: PlayerState, item: ItemPickup): void {
    if (item.isSkull) {
      const curseId = item.curseId ?? pickRandomSkullCurse();
      const curseMeta = SKULL_CURSE_META[curseId];
      p.skullCurse = createSkullCurse(curseId);
      if (p.controlSlot !== 'ai') {
        audioController.playSfx('bossLunge');
        this.callbacks.onToast({
          icon: '☠',
          name: curseMeta.label,
          desc: `${curseMeta.hint} · ¡Roza a otro jugador para pasarla!`,
          color: curseMeta.color,
        });
      }
      this.renderer.spawnBurstPx(
        (item.gx + 0.5) * TILE_SIZE,
        (item.gy + 0.5) * TILE_SIZE,
        curseMeta.color,
        16,
        1.0,
        (item.floorLevel ?? 0) as 0 | 1
      );
      this.spawnFloater(
        curseMeta.shortTag,
        (item.gx + 0.5) * TILE_SIZE,
        item.gy * TILE_SIZE,
        curseMeta.color,
        (item.floorLevel ?? 0) as FloorLevel
      );
      this.emitHud(true);
      return;
    }

    if (p.skullCurse && (item.powerupId === 'SHIELD_UP' || item.powerupId === 'HEALTH_UP')) {
      p.skullCurse = null;
      this.spawnFloater('¡CURADO!', p.x + p.width / 2, p.y - 12, '#34d399', (p.floorLevel ?? 0) as FloorLevel);
    }

    const meta = POWERUP_META[item.powerupId];
    const appliedDesc = applyPowerupToPlayer(p, item.powerupId);
    const isEgg = item.powerupId.startsWith('MOUNT_') || item.powerupId.startsWith('PET_EGG_');

    this.addScoreForPlayer(p, isEgg ? 120 : 60);

    // Shared team powerup bonus driven by unified mode rules
    const modeDef = getGameModeDef(this.gameMode);
    if (modeDef.sharedPowerups) {
      const sharedKind = getSharedTeamPowerupBonus(item.powerupId);
      if (sharedKind) {
        for (const ally of this.players) {
          if (!shouldSharePowerupWith(this.gameMode, p, ally) || !areOnSameFloor(p.floorLevel, ally.floorLevel)) continue;
          if (sharedKind === 'bomb') ally.maxBombs = Math.min(PLAYER_CAPS.maxBombs, ally.maxBombs + 1);
          else if (sharedKind === 'fire') ally.bombRange = Math.min(PLAYER_CAPS.maxRange, ally.bombRange + 1);
          else if (sharedKind === 'speed') ally.speed = Math.min(PLAYER_CAPS.maxSpeed, +(ally.speed + 0.25).toFixed(2));
          else if (sharedKind === 'shield') ally.hasShield = true;
          else if (sharedKind === 'vision') ally.visionLevel = Math.min(PLAYER_CAPS.maxVision, ally.visionLevel + 1);
        }
      }
    }

    if (p.controlSlot !== 'ai') {
      audioController.playSfx('pickup');
      this.callbacks.onToast({
        icon: meta.shortTag,
        name: meta.label,
        desc: modeDef.sharedPowerups ? `${appliedDesc} (Compartido con equipo)` : appliedDesc,
        color: meta.color,
        powerupId: item.powerupId,
      });
    }
    this.renderer.spawnBurstPx(
      (item.gx + 0.5) * TILE_SIZE,
      (item.gy + 0.5) * TILE_SIZE,
      meta.color,
      14,
      0.95,
      (item.floorLevel ?? 0) as 0 | 1
    );
    this.spawnFloater(
      meta.label,
      (item.gx + 0.5) * TILE_SIZE,
      item.gy * TILE_SIZE,
      meta.color,
      (item.floorLevel ?? 0) as FloorLevel
    );
    this.emitHud(true);
  }

  private placeBomb(
    gx: number,
    gy: number,
    owner: 'player' | 'boss' | 'enemy',
    range: number,
    fuseOverrideMs?: number,
    passThroughOwnerId?: string,
    variantOverride?: BombVariantId,
    actingPlayer?: PlayerState,
    actingFloorLevel?: FloorLevel
  ): BombEntity | null {
    const bomber = actingPlayer ?? this.player;
    const floorLevel: FloorLevel =
      owner === 'player'
        ? ((bomber.floorLevel ?? 0) as FloorLevel)
        : owner === 'enemy'
          ? (actingFloorLevel ?? 0)
          : 0;
    const bombTiles = this.getTilesForFloorLevel(floorLevel);
    if (
      bombTiles[gy]?.[gx] === TileType.WALL ||
      bombTiles[gy]?.[gx] === TileType.BLOCK ||
      this.hazardBlockedKeys.has(`${gx},${gy}`)
    ) {
      return null;
    }

    let chosenVariant: BombVariantId = variantOverride ?? 'classic';
    const ownerTag = owner === 'player' ? (bomber.id || 'p1') : undefined;

    if (owner === 'player') {
      const effective = this.getPlayerEffectiveMoveStats(bomber);
      const activeBombs = this.bombs.filter(
        (b) => b.owner === 'player' && (b.ownerPlayerId ?? 'p1') === ownerTag && !b.isSubMunition
      ).length;
      if (activeBombs >= effective.maxBombs) return null;
      const occupied = this.bombs.some((b) => (b.floorLevel ?? 0) === floorLevel && b.state !== 'CARRIED' && b.state !== 'THROWN' && b.gx === gx && b.gy === gy);
      if (occupied) return null;

      const stock = (bomber.bombStock ??= createInitialBombStock());
      if (!hasBombAmmo(stock, chosenVariant)) {
        chosenVariant = 'classic';
        bomber.activeBombVariant = 'classic';
      }
      consumeBombAmmo(stock, chosenVariant);
      if (chosenVariant !== 'classic' && !hasBombAmmo(stock, chosenVariant)) {
        bomber.activeBombVariant = 'classic';
      }
    } else if (owner === 'enemy') {
      const occupied = this.bombs.some((b) => (b.floorLevel ?? 0) === floorLevel && b.state !== 'CARRIED' && b.state !== 'THROWN' && b.gx === gx && b.gy === gy);
      if (occupied) return null;
    }

    const spec = BOMB_VARIANTS[chosenVariant] ?? BOMB_VARIANTS.classic;
    const fuseMult = owner === 'player' ? getCharacterDef(bomber.characterId).stats.fuseMultiplier : 1;
    const fuseTotalMs = Math.round((fuseOverrideMs ?? spec.fuseMs) * fuseMult);

    const bomb: BombEntity = {
      id: `bomb_${this.nextIdCounter++}`,
      owner,
      ownerPlayerId: ownerTag,
      ownerTeam: owner === 'player' ? (bomber.team ?? 'none') : undefined,
      variant: chosenVariant,
      floorLevel,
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
        owner === 'player' && ownerTag
          ? [ownerTag]
          : passThroughOwnerId
            ? [passThroughOwnerId]
            : [],
      manualTrigger: owner === 'player' && spec.manualTrigger && fuseOverrideMs === undefined,
      chainDepth: 0,
      conveyorCarryDir: null,
      isRubber: owner === 'player' && chosenVariant === 'classic' && this.mechanicToggles.rubberBombsEnabled,
      rubberBouncesLeft:
        owner === 'player' && chosenVariant === 'classic' && this.mechanicToggles.rubberBombsEnabled
          ? RUBBER_MAX_BOUNCES
          : 0,
    };

    this.bombs.push(bomb);
    if (owner === 'player') {
      if (bomber.controlSlot !== 'ai') {
        audioController.playBombPlaceSfx(chosenVariant);
      }
      bomber.squashX = 0.86;
      bomber.squashY = 1.15;
    }

    const geyserOnTile = this.trampolines.find(
      (geyser) => areOnSameFloor(geyser.floorLevel, floorLevel) && geyser.gx === gx && geyser.gy === gy
    );
    if (geyserOnTile) {
      geyserOnTile.phase = 'charging';
      geyserOnTile.phaseTimerMs = 450;
      geyserOnTile.sparkCooldownMs = 80;
      geyserOnTile.activeBombId = bomb.id;
      geyserOnTile.chargeTimerMs = 450;
      this.renderer.spawnVentEmbersPx(
        (geyserOnTile.gx + 0.5) * TILE_SIZE,
        (geyserOnTile.gy + 0.55) * TILE_SIZE,
        6,
        false,
        floorLevel
      );
    }

    this.emitHud(true);
    return bomb;
  }

  private updateBombs(dtMs: number, dtSec: number): void {
    for (let i = this.bombs.length - 1; i >= 0; i--) {
      const b = this.bombs[i];
      if (!b) continue;

      if (b.state === 'CARRIED') {
        const carrierNow = this.players.find((p) => p.carryingBombId === b.id);
        if (carrierNow) b.floorLevel = (carrierNow.floorLevel ?? 0) as FloorLevel;
        if (!b.manualTrigger) {
          b.timerMs -= dtMs * 0.45;
          if (b.timerMs <= 0) {
            const carrier = this.players.find((p) => p.carryingBombId === b.id) ?? this.player;
            b.floorLevel = (carrier.floorLevel ?? 0) as FloorLevel;
            carrier.carryingBombId = null;
            b.gx = Math.floor((carrier.x + carrier.width / 2) / TILE_SIZE);
            b.gy = Math.floor((carrier.y + carrier.height / 2) / TILE_SIZE);
            b.px = (b.gx + 0.5) * TILE_SIZE;
            b.py = (b.gy + 0.5) * TILE_SIZE;
            b.state = 'IDLE';
            this.detonateBomb(b);
          }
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
          b.conveyorCarryDir = null;
          const overlappingOwners: string[] = [];
          for (const bp of this.players) {
            if (bp.isDead) continue;
            const pgxNow = Math.floor((bp.x + bp.width / 2) / TILE_SIZE);
            const pgyNow = Math.floor((bp.y + bp.height / 2) / TILE_SIZE);
            if ((bp.floorLevel ?? 0) === (b.floorLevel ?? 0) && b.gx === pgxNow && b.gy === pgyNow && bp.id) {
              overlappingOwners.push(bp.id);
            }
          }
          b.passThroughOwners = overlappingOwners;

          const landingGeyser = this.trampolines.find(
            (t) => areOnSameFloor(t.floorLevel, b.floorLevel) && t.gx === b.gx && t.gy === b.gy
          );
          if (landingGeyser) {
            this.launchBombFromGeyser(b, landingGeyser);
          }
        }
        if (b.isSubMunition) {
          b.timerMs -= dtMs;
          if (b.timerMs <= 0) {
            this.detonateBomb(b);
          }
        }
        continue;
      }

      if (b.state === 'SLIDING') {
        const bombFloorLevel = (b.floorLevel ?? 0) as FloorLevel;
        const bombTiles = this.getTilesForFloorLevel(bombFloorLevel);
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
            areOnSameFloor(t.floorLevel, bombFloorLevel) &&
            ((t.gx === curGx && t.gy === curGy) ||
              (t.gx === nextTileGx && t.gy === nextTileGy) ||
              (t.gx === leadGx && t.gy === leadGy))
        );

        if (geyser) {
          if (this.launchBombFromGeyser(b, geyser)) {
            continue;
          }
        }

        const slideDir: Direction =
          Math.abs(b.vx) >= Math.abs(b.vy)
            ? (b.vx >= 0 ? 'right' : 'left')
            : (b.vy >= 0 ? 'down' : 'up');
        const crossedTileEdge = leadGx !== curGx || leadGy !== curGy;
        const blockedByBarrier =
          bombFloorLevel === 0 &&
          crossedTileEdge &&
          !this.terrainBarriers.canCrossEdge(curGx, curGy, slideDir);
        const blockedByTile =
          blockedByBarrier ||
          bombTiles[leadGy]?.[leadGx] !== TileType.EMPTY ||
          this.hazardBlockedKeys.has(`${leadGx},${leadGy}`);
        const blockedByBomb = this.bombs.some(
          (other) => other.id !== b.id && (other.floorLevel ?? 0) === bombFloorLevel && other.gx === leadGx && other.gy === leadGy
        );
        const blockedByEnemy = this.enemies.some(
          (e) =>
            !e.dying &&
            (e.floorLevel ?? 0) === bombFloorLevel &&
            Math.floor((e.x + e.width / 2) / TILE_SIZE) === leadGx &&
            Math.floor((e.y + e.height / 2) / TILE_SIZE) === leadGy
        );
        const blockedByBoss =
          bombFloorLevel === 0 && this.boss &&
          !this.boss.defeated &&
          this.rectsOverlap(nextPx - 14, nextPy - 14, 28, 28, this.boss.x - 6, this.boss.y - 6, this.boss.width + 12, this.boss.height + 12);

        if (blockedByTile || blockedByBomb || blockedByEnemy || blockedByBoss) {
          if (b.isRubber && (b.rubberBouncesLeft ?? 0) > 0 && blockedByTile && !blockedByEnemy && !blockedByBoss) {
            const bounce = reflectRubberBombVelocity(b.vx, b.vy, b.rubberBouncesLeft ?? 0);
            if (bounce.bounced) {
              b.vx = bounce.vx;
              b.vy = bounce.vy;
              b.rubberBouncesLeft = bounce.bouncesLeft;
              this.renderer.spawnRingPx(b.px, b.py, '#e879f9', 22, 0.22, bombFloorLevel as 0 | 1);
              audioController.playSfx('click');
              continue;
            }
          }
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
      } else if (b.state === 'IDLE' && this.conveyors.length > 0) {
        const bombFloorLevel = (b.floorLevel ?? 0) as FloorLevel;
        const floorTiles = this.getTilesForFloorLevel(bombFloorLevel);
        const floorBombs = this.bombs.filter((candidate) => areOnSameFloor(candidate.floorLevel, bombFloorLevel));
        const pushRes = stepConveyorPushBomb({
          bomb: b,
          conveyors: this.conveyors,
          tiles: floorTiles,
          otherBombs: floorBombs,
          dtSec,
          blockedTileKeys: this.hazardBlockedKeys,
        });
        if (pushRes.moved || pushRes.carryDir !== b.conveyorCarryDir) {
          b.px = pushRes.px;
          b.py = pushRes.py;
          b.gx = pushRes.gx;
          b.gy = pushRes.gy;
          b.conveyorCarryDir = pushRes.carryDir;
          if (pushRes.moved && pushRes.belt) {
            const sparkKey = `b:${b.id}`;
            const cd = (this.conveyorSparkCooldownMs.get(sparkKey) ?? 0) - dtMs;
            if (cd <= 0) {
              this.conveyorSparkCooldownMs.set(sparkKey, 130);
              this.renderer.spawnStepDustPx(b.px, b.py + 12, '#fde047', 1, bombFloorLevel as 0 | 1);
            } else {
              this.conveyorSparkCooldownMs.set(sparkKey, cd);
            }
          }
          if (pushRes.finishedExit) {
            this.renderer.spawnRingPx(b.px, b.py + 6, '#fbbf24', 20, 0.24, bombFloorLevel as 0 | 1);
          }
          const beltGeyser = this.trampolines.find(
            (t) => areOnSameFloor(t.floorLevel, b.floorLevel) && t.gx === b.gx && t.gy === b.gy
          );
          if (beltGeyser && this.launchBombFromGeyser(b, beltGeyser)) {
            continue;
          }
        }
      }

      b.timerMs -= dtMs;
      if (b.owner === 'player' && !b.manualTrigger && !b.isSubMunition && b.timerMs > 60) {
        const fuseRatio = b.timerMs / Math.max(1, b.fuseTotalMs);
        if (fuseRatio <= 0.36) {
          const tickStage = Math.min(3, Math.floor((0.36 - fuseRatio) / 0.1));
          if ((b.lastTickStage ?? -1) < tickStage) {
            b.lastTickStage = tickStage;
            audioController.playBombTickSfx(b.variant ?? 'classic', tickStage);
          }
        }
      }
      if (b.timerMs <= 0) {
        this.detonateBomb(b);
      }
    }
  }

  private detonateBomb(bomb: BombEntity): void {
    const idx = this.bombs.findIndex((x) => x.id === bomb.id);
    if (idx === -1) return;
    this.bombs.splice(idx, 1);

    const variant: BombVariantId = bomb.variant ?? 'classic';
    const spec = BOMB_VARIANTS[variant] ?? BOMB_VARIANTS.classic;
    const effectiveRange = bomb.isSubMunition
      ? 1
      : bomb.owner === 'player'
        ? resolveBombRangeWithBoost(bomb.range, variant, Boolean(bomb.geyserBoosted))
        : bomb.range + (bomb.geyserBoosted ? 1 : 0);
    const floorLevel = (bomb.floorLevel ?? 0) as FloorLevel;
    const explosionTiles = this.getTilesForFloorLevel(floorLevel);
    const floorBombs = this.bombs.filter((candidate) => (candidate.floorLevel ?? 0) === floorLevel);
    const cells = computeBombExplosionCells(explosionTiles, bomb.gx, bomb.gy, effectiveRange, variant);
    const expDuration = bomb.isSubMunition ? 300 : spec.explosionDurationMs;

    const exp: ExplosionEntity = {
      id: `exp_${this.nextIdCounter++}`,
      owner: bomb.owner,
      ownerPlayerId: bomb.ownerPlayerId,
      ownerTeam: bomb.ownerTeam,
      variant,
      floorLevel,
      originPx: bomb.px,
      originPy: bomb.py,
      damage: bomb.isSubMunition ? 1 : spec.damage,
      cells,
      timerMs: expDuration,
      durationMs: expDuration,
      hitTargetIds: new Set<string>(),
    };
    this.explosions.push(exp);

    this.afterglows.push({
      id: `glow_${exp.id}`,
      floorLevel: bomb.floorLevel ?? 0,
      x: bomb.px,
      y: bomb.py,
      radiusPx: Math.min(260, 155 + cells.length * 6),
      tintColor: spec.outerFire,
      coreColor: spec.midFire,
      lifeMs: 680,
      maxLifeMs: 680,
    });

    const chainDepth = bomb.chainDepth ?? 0;
    audioController.playBombExplosionSfx(variant, chainDepth, bomb.owner === 'boss');
    const chainSpec = getChainSlowMoSpec(chainDepth);
    if (chainDepth >= 1 && !bomb.isSubMunition) {
      this.slowMoTimerMs = Math.max(this.slowMoTimerMs, chainSpec.durationMs);
      this.slowMoScale = Math.min(this.slowMoScale, chainSpec.timeScale);
      audioController.playChainPopSfx(chainDepth);
      this.renderer.spawnRingPx(bomb.px, bomb.py, '#fde047', Math.min(82, 46 + chainDepth * 9), 0.36, floorLevel);
      this.renderer.spawnBurstPx(bomb.px, bomb.py, '#fde047', Math.min(18, 8 + chainDepth * 3), 1.15, floorLevel);
      this.spawnFloater(`¡CADENA x${chainDepth + 1}!`, bomb.px, bomb.py - 20, '#fde047', floorLevel);
    }
    this.hitstopMs = Math.max(
      this.hitstopMs,
      bomb.isSubMunition
        ? 14
        : Math.max(
            chainSpec.hitstopMs,
            bomb.owner === 'boss' ? 42 : variant === 'pierce' ? 38 : 30
          )
    );
    this.shakeTrauma = Math.min(
      1,
      this.shakeTrauma +
        (bomb.isSubMunition
          ? 0.16
          : bomb.owner === 'boss'
            ? 0.52
            : variant === 'pierce'
              ? 0.42
              : 0.34) +
        Math.min(0.16, chainDepth * 0.04)
    );
    this.renderer.spawnBombExplosionFx(
      bomb.px,
      bomb.py,
      variant,
      bomb.owner === 'boss',
      floorLevel
    );

    if (floorLevel === 0) {
      const reaction = reactPropsToBlast(this.propRuntimeStates, cells, TILE_SIZE, this.wallTheme);
      for (const decal of reaction.decals) {
        pushCombatDecal(this.combatDecals, decal);
      }
      for (const burst of reaction.bursts) {
        this.renderer.spawnBurstPx(burst.x, burst.y, burst.color, 6, 0.72, 0);
        this.renderer.spawnBurstPx(burst.x, burst.y, burst.secondaryColor, 4, 0.56, 0);
      }
      // Subtle environmental feedback when blast crosses unbridged water or lava tiles
      for (const c of cells) {
        const fk = this.floorSprites[c.gy]?.[c.gx] ?? null;
        const ok = this.platformOverlays[c.gy]?.[c.gx] ?? null;
        if (!fk || ok) continue;
        if (isWaterSurfaceKey(fk)) {
          this.renderer.spawnBurstPx((c.gx + 0.5) * TILE_SIZE, (c.gy + 0.5) * TILE_SIZE, '#e0f2fe', 5, 0.65, 0);
          pushCombatDecal(this.combatDecals, {
            x: (c.gx + 0.5) * TILE_SIZE,
            y: (c.gy + 0.5) * TILE_SIZE,
            gx: c.gx,
            gy: c.gy,
            kind: 'splash',
            angle: (c.gx * 1.7 + c.gy * 0.9) % (Math.PI * 2),
            scale: 0.9,
            alpha: 0.56,
            seed: 0.5,
          });
        } else if (isLavaSurfaceKey(fk)) {
          this.renderer.spawnBurstPx((c.gx + 0.5) * TILE_SIZE, (c.gy + 0.5) * TILE_SIZE, '#fb923c', 6, 0.85, 0);
        }
      }
    }

    const blockScorer =
      (bomb.ownerPlayerId ? this.players.find((p) => p.id === bomb.ownerPlayerId) : undefined) ?? this.player;
    if (chainDepth >= 1 && !bomb.isSubMunition && bomb.owner === 'player') {
      this.addScoreForPlayer(blockScorer, chainSpec.bonusScore);
    }
    if (bomb.geyserBoosted) {
      this.renderer.spawnRingPx(bomb.px, bomb.py, '#38bdf8', 58, 0.32, floorLevel);
      this.renderer.spawnBurstPx(bomb.px, bomb.py, '#38bdf8', 12, 1.05, floorLevel);
      this.spawnFloater('¡SUPER GÉISER!', bomb.px, bomb.py - 32, '#7dd3fc', floorLevel);
    }

    const changedTiles: GridPoint[] = [];
    for (const cell of cells) {
      const tile = explosionTiles[cell.gy]?.[cell.gx];
      let dirtyTile = false;
      if (tile === TileType.BLOCK) {
        explosionTiles[cell.gy][cell.gx] = TileType.EMPTY;
        if (floorLevel === 0 && cell.gx < (this.tiles[0]?.length ?? 0)) {
          this.tiles[cell.gy][cell.gx] = TileType.EMPTY;
        }
        this.blocksBroken += 1;
        dirtyTile = true;
        this.addScoreForPlayer(blockScorer, 20);
        const cellTheme = this.wallThemes[cell.gy]?.[cell.gx] ?? this.wallTheme;
        this.renderer.spawnBurstPx(
          (cell.gx + 0.5) * TILE_SIZE,
          (cell.gy + 0.5) * TILE_SIZE,
          getDestructibleParticleColor(cell.gx, cell.gy, this.mapVisualSalt, cellTheme),
          12,
          0.95,
          floorLevel
        );
        this.maybeSpawnDropFromBlock(cell.gx, cell.gy, floorLevel);
      }
      if (dirtyTile) {
        changedTiles.push({ x: cell.gx, y: cell.gy });
      }
    }

    if (changedTiles.length > 0 && floorLevel === 0) {
      this.gridRevision += 1;
      if (changedTiles.length <= 12) {
        for (const pt of changedTiles) {
          this.renderer.updateTerrainTile(
            pt.x,
            pt.y,
            this.tiles,
            this.mapVisualSalt,
            this.dirtTiles,
            this.wallTheme,
            this.castleLayout,
            this.tileRotations,
            this.floorSprites,
            this.floorRotations,
            this.voidMask,
            this.platformOverlays,
            this.wallThemes,
            this.edgeStairs,
            this.floorTheme,
            this.floorThemes
          );
        }
      } else {
        this.renderer.invalidateTerrain();
      }
    }

    // Cluster bomb spawns fast bouncing sub-munitions into nearby empty tiles
    if (variant === 'cluster' && !bomb.isSubMunition && bomb.owner === 'player') {
      const targets = findClusterScatterTiles(explosionTiles, bomb.gx, bomb.gy, floorBombs, spec.clusterCount);
      for (let idxSub = 0; idxSub < targets.length; idxSub++) {
        const pt = targets[idxSub];
        this.bombs.push({
          id: `bomb_sub_${this.nextIdCounter++}`,
          owner: 'player',
          ownerPlayerId: bomb.ownerPlayerId,
          ownerTeam: bomb.ownerTeam,
          variant: 'cluster',
          floorLevel,
          isSubMunition: true,
          gx: bomb.gx,
          gy: bomb.gy,
          px: bomb.px,
          py: bomb.py,
          range: 1,
          timerMs: 640 + idxSub * 55,
          fuseTotalMs: 640 + idxSub * 55,
          state: 'THROWN',
          vx: 0,
          vy: 0,
          passThroughOwners: [],
          startPx: bomb.px,
          startPy: bomb.py,
          targetGx: pt.x,
          targetGy: pt.y,
          arcProgress: 0,
          arcDurationMs: 220 + idxSub * 25,
          maxArcHeight: 44,
          chainDepth: (bomb.chainDepth ?? 0) + 1,
        });
      }
    }

    // Staggered Chain Cascade (65ms stepping), Cryo delay & elemental trap/bomb synergies
    const cellKeys = new Set(cells.map((c) => `${c.gx},${c.gy}`));
    for (const other of this.bombs) {
      if ((other.floorLevel ?? 0) !== floorLevel || !cellKeys.has(`${other.gx},${other.gy}`)) continue;
      if (isThermalShockBombPair(variant, other.variant ?? 'classic') && other.state !== 'CARRIED' && other.state !== 'THROWN') {
        audioController.playThermalSynergySfx();
        this.renderer.spawnRingPx(other.px, other.py, '#67e8f9', 72, 0.34, floorLevel);
        this.renderer.spawnBurstPx(other.px, other.py, '#fde047', 14, 1.15, floorLevel);
        this.spawnFloater('¡CHOQUE TÉRMICO!', other.px, other.py - 26, '#67e8f9', floorLevel);
        for (const e of this.enemies) {
          if (e.dying || !areOnSameFloor(e.floorLevel, floorLevel)) continue;
          const dist = Math.hypot(e.x + e.width / 2 - other.px, e.y + e.height / 2 - other.py);
          if (dist <= TILE_SIZE * 1.75) {
            e.stunTimerMs = Math.max(e.stunTimerMs, 1400);
            this.damageEnemy(e, 1, bomb.ownerPlayerId);
          }
        }
      }
      const reaction = shouldTriggerChainOnBomb(variant, other);
      if (reaction === 'detonate') {
        other.manualTrigger = false;
        other.chainTriggered = true;
        other.chainDepth = chainDepth + 1;
        other.timerMs = Math.min(other.timerMs, getChainCascadeDelayMs(other.chainDepth));
      } else if (reaction === 'freeze') {
        other.timerMs += spec.cryoFuseExtendMs;
        other.fuseTotalMs += spec.cryoFuseExtendMs;
        this.renderer.spawnBurstPx(other.px, other.py, '#7dd3fc', 10, 0.8, floorLevel);
        this.spawnFloater('+1.4s', other.px, other.py - 12, '#7dd3fc', floorLevel);
      }
    }

    // Bomb x Pressure Trap elemental synergies
    for (const trap of this.traps) {
      if ((trap.floorLevel ?? 0) !== floorLevel || !cellKeys.has(`${trap.gx},${trap.gy}`)) continue;
      const synergy = resolveBombTrapSynergy(variant, trap.kind);
      if (synergy === 'none') continue;
      const tcx = (trap.gx + 0.5) * TILE_SIZE;
      const tcy = (trap.gy + 0.5) * TILE_SIZE;
      if (synergy === 'overload_spikes') {
        trap.phase = 'cooldown';
        trap.timerMs = TRAP_COOLDOWN_MS;
        this.renderer.spawnRingPx(tcx, tcy, '#fb7185', 56, 0.3, floorLevel);
        this.renderer.spawnBurstPx(tcx, tcy, '#fb923c', 14, 1.1, floorLevel);
        this.spawnFloater('¡SOBRECARGA!', tcx, tcy - 18, '#fb7185', floorLevel);
        for (const e of this.enemies) {
          if (e.dying || !areOnSameFloor(e.floorLevel, floorLevel)) continue;
          if (Math.hypot(e.x + e.width / 2 - tcx, e.y + e.height / 2 - tcy) <= TILE_SIZE * 1.45) {
            this.damageEnemy(e, 1, bomb.ownerPlayerId);
          }
        }
      } else if (synergy === 'freeze_spikes') {
        trap.phase = 'cooldown';
        trap.timerMs = Math.max(trap.timerMs, 4200);
        this.renderer.spawnBurstPx(tcx, tcy, '#7dd3fc', 10, 0.85, floorLevel);
        this.spawnFloater('¡SELLADA!', tcx, tcy - 16, '#7dd3fc', floorLevel);
      } else if (synergy === 'thermal_shock') {
        trap.phase = 'cooldown';
        trap.timerMs = Math.max(trap.timerMs, 2600);
        audioController.playThermalSynergySfx();
        this.renderer.spawnRingPx(tcx, tcy, '#67e8f9', 68, 0.34, floorLevel);
        this.renderer.spawnBurstPx(tcx, tcy, '#fde047', 12, 1.1, floorLevel);
        this.spawnFloater('¡CHOQUE TÉRMICO!', tcx, tcy - 18, '#67e8f9', floorLevel);
        for (const e of this.enemies) {
          if (e.dying || !areOnSameFloor(e.floorLevel, floorLevel)) continue;
          if (Math.hypot(e.x + e.width / 2 - tcx, e.y + e.height / 2 - tcy) <= TILE_SIZE * 1.7) {
            e.stunTimerMs = Math.max(e.stunTimerMs, 1400);
            this.damageEnemy(e, 1, bomb.ownerPlayerId);
          }
        }
      } else if (synergy === 'boost_blast') {
        trap.phase = 'cooldown';
        trap.timerMs = TRAP_COOLDOWN_MS;
        this.renderer.spawnRingPx(tcx, tcy, '#34d399', 50, 0.28, floorLevel);
        this.renderer.spawnBurstPx(tcx, tcy, '#6ee7b7', 10, 1.0, floorLevel);
      }
    }

    this.applyExplosionDamage(exp);
    this.emitHud(true);
  }

  private maybeSpawnDropFromBlock(gx: number, gy: number, floorLevel: FloorLevel = 0): void {
    if (this.hazardBlockedKeys.has(`${gx},${gy}`) || this.voidMask[gy]?.[gx]) return;
    if (this.items.some((it) => (it.floorLevel ?? 0) === floorLevel && it.gx === gx && it.gy === gy)) return;

    const dropChance = this.activeRuleset
      ? this.activeRuleset.powerupDropRate
      : this.currentIsBoss
        ? 0.45
        : 0.36;
    if (Math.random() > dropChance) return;

    const commonPool: PowerupId[] = ['BOMB_UP', 'FIRE_UP', 'SPEED_UP', 'HEALTH_UP', 'SHIELD_UP', 'VISION_UP'];
    const tacticalPool: PowerupId[] = ['BOMB_PACK_PIERCE', 'BOMB_PACK_CRYO', 'BOMB_PACK_CLUSTER', 'BOMB_PACK_REMOTE'];
    const capPool: PowerupId[] = ['KICK', 'GRAB'];
    if (this.player.capabilities.includes('GRAB')) {
      capPool.push('THROW');
    }
    const mountPool: PowerupId[] = ['PET_EGG_AMBER', 'PET_EGG_CRIMSON', 'PET_EGG_CYAN', 'PET_EGG_EMERALD'];

    const roll = Math.random();
    let powerupId: PowerupId;
    if (roll < 0.46) {
      powerupId = commonPool[Math.floor(Math.random() * commonPool.length)];
    } else if (roll < 0.68) {
      powerupId = tacticalPool[Math.floor(Math.random() * tacticalPool.length)];
    } else if (roll < 0.85) {
      powerupId = mountPool[Math.floor(Math.random() * mountPool.length)];
    } else {
      powerupId = capPool[Math.floor(Math.random() * capPool.length)];
    }

    if (this.mechanicToggles.skullsEnabled && Math.random() < 0.16) {
      this.items.push({
        id: `skull_${this.nextIdCounter++}`,
        floorLevel,
        gx,
        gy,
        powerupId: 'SPEED_UP',
        bobPhase: Math.random() * Math.PI * 2,
        isSkull: true,
        curseId: pickRandomSkullCurse(),
        burnImmuneMs: ITEM_BURN_IMMUNE_MS,
      });
      return;
    }

    this.items.push({
      id: `item_${this.nextIdCounter++}`,
      floorLevel,
      gx,
      gy,
      powerupId,
      bobPhase: Math.random() * Math.PI * 2,
      burnImmuneMs: ITEM_BURN_IMMUNE_MS,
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
    const dmg = exp.damage ?? 1;
    const floorLevel = (exp.floorLevel ?? 0) as FloorLevel;

    // Burn exposed items (including skulls) caught in explosion fire
    if (this.mechanicToggles.itemBurnEnabled) {
      for (let i = this.items.length - 1; i >= 0; i--) {
        const it = this.items[i];
        if ((it.floorLevel ?? 0) !== floorLevel) continue;
        if (!shouldExplosionBurnPickup(it, this.mechanicToggles.itemBurnEnabled)) continue;
        if (cellKeys.has(`${it.gx},${it.gy}`)) {
          this.renderer.spawnBurstPx(
            (it.gx + 0.5) * TILE_SIZE,
            (it.gy + 0.5) * TILE_SIZE,
            it.isSkull ? '#c084fc' : '#fb923c',
            8,
            0.7,
            floorLevel as 0 | 1
          );
          this.spawnFloater(
            it.isSkull ? '¡DESTRUIDA!' : '¡QUEMADO!',
            (it.gx + 0.5) * TILE_SIZE,
            it.gy * TILE_SIZE,
            it.isSkull ? '#c084fc' : '#fb923c',
            floorLevel
          );
          this.items.splice(i, 1);
        }
      }
    }

    // Player & Rival hit check (respects team friendly fire & jumping over flames on beast mount)
    for (const bp of this.players) {
      if (bp.isDead || bp.isDowned || bp.isJumping || (bp.floorLevel ?? 0) !== floorLevel) continue;
      if (
        !shouldHarmTargetInMode({
          mode: this.gameMode,
          attackerPlayerId: exp.ownerPlayerId,
          attackerTeam: exp.ownerTeam,
          targetPlayer: bp,
          friendlyFireOverride: this.activeRuleset?.friendlyFire,
        })
      ) {
        continue;
      }
      const pgx = Math.floor((bp.x + bp.width / 2) / TILE_SIZE);
      const pgy = Math.floor((bp.y + bp.height / 2) / TILE_SIZE);
      if (cellKeys.has(`${pgx},${pgy}`)) {
        const hitKey = `player:${bp.id ?? 'p1'}`;
        if (!hits.has(hitKey)) {
          hits.add(hitKey);
          const attacker = exp.ownerPlayerId ? this.players.find((x) => x.id === exp.ownerPlayerId) : undefined;
          const reason =
            exp.owner === 'boss'
              ? 'Ataque de jefe'
              : exp.owner === 'enemy'
                ? 'Bomba de Death Echo'
                : attacker && attacker.id !== bp.id
                  ? `Bomba de ${attacker.name}`
                  : 'Propia explosión';
          this.damageBomber(bp, reason, exp.ownerPlayerId);
        }
      }
    }

    for (const enemy of this.enemies) {
      if (!areOnSameFloor(enemy.floorLevel, floorLevel) || enemy.dying || enemy.isJumping || hits.has(enemy.id)) continue;
      const egx = Math.floor((enemy.x + enemy.width / 2) / TILE_SIZE);
      const egy = Math.floor((enemy.y + enemy.height / 2) / TILE_SIZE);
      if (cellKeys.has(`${egx},${egy}`)) {
        hits.add(enemy.id);
        this.damageEnemy(enemy, dmg, exp.ownerPlayerId);
        if (exp.variant === 'cryo' && !enemy.dying && enemy.hp > 0) {
          enemy.stunTimerMs = Math.max(enemy.stunTimerMs, BOMB_VARIANTS.cryo.cryoFreezeMs);
          this.renderer.spawnBurstPx(
            enemy.x + enemy.width / 2,
            enemy.y + enemy.height / 2,
            '#67e8f9',
            10,
            0.85,
            floorLevel
          );
          this.spawnFloater('CRIO', enemy.x + enemy.width / 2, enemy.y - 6, '#7dd3fc', floorLevel);
        }
      }
    }

    if (floorLevel === 0 && this.boss && !this.boss.defeated && exp.owner === 'player' && !hits.has(this.boss.id)) {
      const hitBoss = this.isRectTouchingCells(
        this.boss.x - 10,
        this.boss.y - 10,
        this.boss.width + 20,
        this.boss.height + 20,
        cellKeys
      );
      if (hitBoss) {
        hits.add(this.boss.id);
        this.damageBoss(dmg, exp.ownerPlayerId);
        if (exp.variant === 'cryo' && !this.boss.defeated) {
          this.boss.pendingFrostMs = Math.max(this.boss.pendingFrostMs ?? 0, 2200);
          this.renderer.spawnBurstPx(
            this.boss.x + this.boss.width / 2,
            this.boss.y + this.boss.height / 2,
            '#67e8f9',
            14,
            1.0,
            0
          );
          this.spawnFloater('¡CRIO!', this.boss.x + this.boss.width / 2, this.boss.y - 6, '#7dd3fc', 0);
        }
      }
    }

    // Ground-level destructible Minecart damage
    for (const cart of this.minecarts) {
      if (!areOnSameFloor(cart.floorLevel, floorLevel) || cart.hp <= 0 || cart.isAirborne || cart.elevation > 0) continue;
      const cartHitKey = `minecart:${cart.id}`;
      if (hits.has(cartHitKey)) continue;
      if (this.isRectTouchingCells(cart.x + 3, cart.y + 3, cart.width - 6, cart.height - 6, cellKeys)) {
        hits.add(cartHitKey);
        const dmgRes = applyDamageToMinecart(cart, 1);
        if (dmgRes.hit) {
          const cx = cart.x + cart.width / 2;
          const cy = cart.y + cart.height / 2;
          audioController.playSfx('minecartClang');
          this.renderer.spawnBurstPx(cx, cy, '#94a3b8', 16, 1.05, (cart.floorLevel ?? 0) as 0 | 1);
          if (dmgRes.destroyed) {
            this.spawnFloater('¡VAGÓN DESTRUIDO!', cx, cy - 12, '#fb7185', (cart.floorLevel ?? 0) as FloorLevel);
            if (dmgRes.prevRiderId) {
              const prevRider = this.players.find((p) => p.id === dmgRes.prevRiderId);
              if (prevRider) {
                prevRider.ridingMinecartId = null;
                this.playerMinecartDesiredDir.delete(prevRider.id || 'p1');
                prevRider.isInvincible = true;
                prevRider.invincibleTimerMs = Math.max(prevRider.invincibleTimerMs, 750);
              }
            }
          } else {
            this.spawnFloater(`VAGÓN ♥${cart.hp}/${cart.maxHp}`, cx, cy - 12, '#38bdf8', (cart.floorLevel ?? 0) as FloorLevel);
          }
          this.emitHud(true);
        }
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

  private getNearestLivingPlayer(
    cx: number,
    cy: number,
    floorLevel: FloorLevel = 0
  ): PlayerState | null {
    let best: PlayerState | null = null;
    let bestDist = Infinity;
    for (const bp of this.players) {
      if (bp.isDead || bp.isDowned || !areOnSameFloor(bp.floorLevel, floorLevel)) continue;
      const d = Math.hypot(bp.x + bp.width / 2 - cx, bp.y + bp.height / 2 - cy);
      if (d < bestDist) {
        bestDist = d;
        best = bp;
      }
    }
    return best;
  }

  private getEnemyStandbyMask(tiles: TileType[][], floorLevel: FloorLevel): Uint8Array | null {
    if (this.phase !== 'playing') return null;
    const gridH = tiles.length;
    const gridW = tiles[0]?.length ?? 0;
    if (gridW === 0 || gridH === 0) return null;

    const observers: Array<{ x: number; y: number }> = [];
    for (const bp of this.players) {
      if (bp.isDead || bp.isDowned || !areOnSameFloor(bp.floorLevel, floorLevel)) continue;
      observers.push({ x: bp.x + bp.width / 2, y: bp.y + bp.height / 2 });
    }
    if (observers.length === 0) return null;

    const total = gridW * gridH;
    const playerKey = `${floorLevel}:${computeObserverTileKey(observers)}`;
    if (
      this.cachedStandbyRevision === this.gridRevision &&
      this.cachedStandbyPlayerKey === playerKey &&
      this.cachedStandbyGridW === gridW &&
      this.cachedStandbyGridH === gridH &&
      this.enemyStandbyMaskBuf.length >= total
    ) {
      return this.enemyStandbyMaskBuf.subarray(0, total);
    }

    if (this.enemyStandbyMaskBuf.length < total) {
      this.enemyStandbyMaskBuf = new Uint8Array(total);
    }
    if (this.enemyStandbyQueueBuf.length < total) {
      this.enemyStandbyQueueBuf = new Int32Array(total);
    }

    const res = computeAccessibleTileMask(tiles, observers, {
      voidMask: floorLevel === 0 ? this.voidMask : undefined,
      outMask: this.enemyStandbyMaskBuf,
      queueBuf: this.enemyStandbyQueueBuf,
    });
    this.cachedStandbyRevision = this.gridRevision;
    this.cachedStandbyPlayerKey = playerKey;
    this.cachedStandbyGridW = gridW;
    this.cachedStandbyGridH = gridH;
    return res.mask;
  }

  private updateEnemies(dtMs: number, dtSec: number): void {
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      const enemyFloorLevel = (e.floorLevel ?? 0) as FloorLevel;
      const enemyTiles = this.getTilesForFloorLevel(enemyFloorLevel);
      const enemyGridH = enemyTiles.length;
      const enemyGridW = enemyTiles[0]?.length ?? 0;
      const minecartWalls = getMinecartObstacleTileKeys(this.minecarts, enemyFloorLevel);
      if (enemyFloorLevel === 0) {
        for (const key of this.woodStairsBlockedKeys) minecartWalls.add(key);
        if (!e.canFly) {
          for (const key of this.hazardBlockedKeys) minecartWalls.add(key);
        }
      }
      e.hitFlashMs = Math.max(0, e.hitFlashMs - dtMs);
      e.actionCooldownMs = Math.max(0, (e.actionCooldownMs ?? 0) - dtMs);
      if (e.trailingHp !== undefined) {
        e.trailingHp += (e.hp - e.trailingHp) * Math.min(1, dtSec * 4.5);
      }
      if (e.ghostTrails && e.ghostTrails.length > 0) {
        for (let g = e.ghostTrails.length - 1; g >= 0; g--) {
          e.ghostTrails[g].ttlMs -= dtMs;
          if (e.ghostTrails[g].ttlMs <= 0) {
            e.ghostTrails.splice(g, 1);
          }
        }
      }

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
      const standbyMask = this.getEnemyStandbyMask(enemyTiles, enemyFloorLevel);
      if (
        standbyMask &&
        !e.canFly &&
        egx >= 0 &&
        egy >= 0 &&
        egx < enemyGridW &&
        egy < enemyGridH &&
        standbyMask[egy * enemyGridW + egx] === 0
      ) {
        // Lightweight standby while sealed inside an unreachable black pocket
        continue;
      }
      const eCx = e.x + e.width / 2;
      const eCy = e.y + e.height / 2;
      const stepPx = e.speed * TILE_SIZE * 1.15 * dtSec;
      const targetPlayer = this.getNearestLivingPlayer(eCx, eCy, enemyFloorLevel);
      const pgx = targetPlayer
        ? Math.floor((targetPlayer.x + targetPlayer.width / 2) / TILE_SIZE)
        : egx;
      const pgy = targetPlayer
        ? Math.floor((targetPlayer.y + targetPlayer.height / 2) / TILE_SIZE)
        : egy;
      const enemyBombs = this.bombs.filter((bomb) => areOnSameFloor(bomb.floorLevel, e.floorLevel));

      e.visionAngle = stepAngleToward(
        e.visionAngle ?? directionToAngle(e.dir),
        directionToAngle(e.dir),
        dtSec * 14
      );
      const eVis = getEnemyVisionProfile(e);
      let seenTarget: PlayerState | null = null;
      if (this.phase === 'playing') {
        for (const bp of this.players) {
          if (
            bp.isDead ||
            bp.isDowned ||
            bp.isJumping ||
            !areOnSameFloor(bp.floorLevel, enemyFloorLevel)
          ) continue;
          if (
            isRectVisibleInCone(
              enemyTiles,
              eCx,
              eCy,
              e.visionAngle,
              eVis.halfAngleRad,
              eVis.rangePx,
              eVis.ambientRadiusPx,
              bp.x,
              bp.y,
              bp.width,
              bp.height
            )
          ) {
            seenTarget = bp;
            break;
          }
        }
      }

      if (seenTarget) {
        e.canSeePlayer = true;
        e.lastKnownPlayerTile = {
          x: Math.floor((seenTarget.x + seenTarget.width / 2) / TILE_SIZE),
          y: Math.floor((seenTarget.y + seenTarget.height / 2) / TILE_SIZE),
        };
        e.alertTimerMs = 2600;
      } else {
        e.canSeePlayer = false;
        e.alertTimerMs = Math.max(0, (e.alertTimerMs ?? 0) - dtMs);
        if (
          e.alertTimerMs <= 0 ||
          (e.lastKnownPlayerTile && e.lastKnownPlayerTile.x === egx && e.lastKnownPlayerTile.y === egy)
        ) {
          e.lastKnownPlayerTile = null;
        }
      }
      const hasVisualLead = Boolean(e.canSeePlayer || (e.alertTimerMs ?? 0) > 0);
      const targetTile: GridPoint | null = hasVisualLead ? (e.lastKnownPlayerTile ?? null) : null;

      const ignoreBombIds = new Set<string>();
      for (const b of enemyBombs) {
        if (b.passThroughOwners.includes(e.id)) {
          if (b.gx === egx && b.gy === egy) {
            ignoreBombIds.add(b.id);
          } else {
            b.passThroughOwners = b.passThroughOwners.filter((o) => o !== e.id);
          }
        }
      }

      if (
        this.phase === 'playing' &&
        e.type === 'VOLADOR' &&
        e.variantTheme === 'moss' &&
        (e.actionCooldownMs ?? 0) <= 0
      ) {
        const distPlayer = Math.abs(egx - pgx) + Math.abs(egy - pgy);
        const nearHotBomb = enemyBombs.some(
          (b) => b.state !== 'CARRIED' && Math.abs(b.gx - egx) + Math.abs(b.gy - egy) <= 1 && b.timerMs < 1400
        );
        if ((hasVisualLead && distPlayer <= 4) || nearHotBomb) {
          const vec = DIR_VECTOR[e.dir];
          const dest = findMountJumpLandingTile(
            enemyTiles,
            enemyBombs,
            egx,
            egy,
            vec.dx,
            vec.dy,
            2,
            this.hazardBlockedKeys
          );
          if (
            (dest.x !== egx || dest.y !== egy) &&
            !minecartWalls.has(`${dest.x},${dest.y}`)
          ) {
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

      if (this.phase === 'playing' && e.type === 'DEATH_ECHO') {
        const nearHotBomb = enemyBombs.some(
          (b) =>
            b.state !== 'CARRIED' &&
            b.state !== 'THROWN' &&
            b.timerMs < 2050 &&
            Math.abs(b.gx - egx) + Math.abs(b.gy - egy) <= 2
        );
        e.behavior = nearHotBomb ? 'evasive' : hasVisualLead ? 'aggressive' : 'patroller';

        if (hasVisualLead && (e.actionCooldownMs ?? 0) <= 0 && enemyTiles[egy]?.[egx] === TileType.EMPTY) {
          const activeEnemyBombs = enemyBombs.filter((b) => b.owner === 'enemy').length;
          const distPlayer = Math.abs(egx - pgx) + Math.abs(egy - pgy);
          const tileFree = !enemyBombs.some((b) => b.state !== 'CARRIED' && b.state !== 'THROWN' && b.gx === egx && b.gy === egy);
          const escapeDirs = (['up', 'down', 'left', 'right'] as Direction[]).filter((d) => {
            const v = DIR_VECTOR[d];
            return canOccupyTile(
              this.getTilesForFloorLevel((e.floorLevel ?? 0) as FloorLevel),
              egx + v.dx,
              egy + v.dy,
              { bombs: enemyBombs, blockedTileKeys: minecartWalls }
            );
          });
          const echoMaxBombs = Math.max(1, Math.min(5, e.echoMaxBombs ?? 2));
          const echoBombRange = Math.max(1, Math.min(6, e.echoBombRange ?? 2));
          if (activeEnemyBombs < echoMaxBombs && distPlayer <= Math.max(4, echoBombRange + 2) && distPlayer >= 1 && tileFree && escapeDirs.length >= 2) {
            const planted = this.placeBomb(egx, egy, 'enemy', echoBombRange, 2400, e.id, undefined, undefined, enemyFloorLevel);
            if (planted) {
              ignoreBombIds.add(planted.id);
              e.actionCooldownMs = 3800;
              e.behavior = 'evasive';
              e.dir = escapeDirs[0];
              e.turnCommitMs = 320;
              this.renderer.spawnBurstPx(e.x + e.width / 2, e.y + e.height / 2, '#22d3ee', 8, 0.7);
            }
          }
        }
      }

      e.turnCommitMs = Math.max(0, e.turnCommitMs - dtMs);
      const centerPx = (egx + 0.5) * TILE_SIZE;
      const centerPy = (egy + 0.5) * TILE_SIZE;
      const nearTileCenter = Math.abs(eCx - centerPx) < 4 && Math.abs(eCy - centerPy) < 4;

      const vec = DIR_VECTOR[e.dir];
      const nextX = e.x + vec.dx * stepPx;
      const nextY = e.y + vec.dy * stepPx;

      if (
        this.phase === 'playing' &&
        e.type === 'ESCARABAJO' &&
        e.variantTheme === 'volcanic' &&
        (e.actionCooldownMs ?? 0) <= 0
      ) {
        const frontGx = egx + vec.dx;
        const frontGy = egy + vec.dy;
        const frontBomb = enemyBombs.find(
          (b) => b.state === 'IDLE' && !ignoreBombIds.has(b.id) && b.gx === frontGx && b.gy === frontGy
        );
        if (
          frontBomb &&
          canOccupyTile(
            this.getTilesForFloorLevel((e.floorLevel ?? 0) as FloorLevel),
            frontGx + vec.dx,
            frontGy + vec.dy,
            { bombs: enemyBombs, blockedTileKeys: this.hazardBlockedKeys }
          )
        ) {
          frontBomb.state = 'SLIDING';
          frontBomb.vx = vec.dx * 280;
          frontBomb.vy = vec.dy * 280;
          frontBomb.passThroughOwners = [];
          e.actionCooldownMs = 1500;
          audioController.playBombKickSfx();
          this.renderer.spawnBurstPx(frontBomb.px, frontBomb.py, '#fb923c', 6, 0.7);
        }
      }

      const enemyBarrierRects =
        !e.canFly && enemyFloorLevel === 0
          ? this.terrainBarriers.getNearbyBarrierRects(e.x, e.y, e.width, e.height, stepPx + 12)
          : undefined;
      const canContinue = canOccupyRect(enemyTiles, nextX, nextY, e.width, e.height, {
        canFly: e.canFly,
        bombs: enemyBombs,
        ignoreBombIds,
        blockedTileKeys: minecartWalls,
        blockedRects: enemyBarrierRects,
      });

      if (!canContinue || (nearTileCenter && e.turnCommitMs <= 0)) {
        const nextDir = chooseEnemyDirection(e, enemyTiles, enemyBombs, targetTile, Math.random, {
          blockedTileKeys: minecartWalls,
          canCrossEdge:
            !e.canFly && enemyFloorLevel === 0
              ? (gx, gy, dir) => this.terrainBarriers.canCrossEdge(gx, gy, dir)
              : undefined,
        });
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
      const prevEx = e.x;
      const prevEy = e.y;
      if (
        canOccupyRect(enemyTiles, mx, my, e.width, e.height, {
          canFly: e.canFly,
          bombs: enemyBombs,
          ignoreBombIds,
          blockedTileKeys: minecartWalls,
          blockedRects: enemyBarrierRects,
        })
      ) {
        e.x = mx;
        e.y = my;
      } else {
        e.dir = OPPOSITE_DIR[e.dir];
      }

      const movedPx = Math.hypot(e.x - prevEx, e.y - prevEy);
      const prevStepIdx = Math.floor(e.walkCycle);
      if (movedPx > 0.05) {
        e.walkCycle += (movedPx / TILE_SIZE) * (e.enraged ? 6.4 : 4.8);
      } else if (e.type === 'VOLADOR') {
        e.walkCycle += dtSec * 3.4;
      }
      if (e.type === 'DEATH_ECHO' && movedPx > 0.1 && Math.floor(e.walkCycle * 1.4) !== Math.floor(prevStepIdx * 1.4)) {
        if (!e.ghostTrails) e.ghostTrails = [];
        e.ghostTrails.push({ x: e.x, y: e.y, dir: e.dir, alpha: 0.42, ttlMs: 260 });
        if (e.ghostTrails.length > 5) e.ghostTrails.shift();
      }

      if (this.phase === 'playing') {
        for (const bp of this.players) {
          if (
            bp.isDead ||
            bp.isDowned ||
            bp.isJumping ||
            bp.ridingMinecartId ||
            !areOnSameFloor(bp.floorLevel, enemyFloorLevel)
          ) continue;
          if (
            this.rectsOverlap(
              bp.x + 3,
              bp.y + 3,
              bp.width - 6,
              bp.height - 6,
              e.x + 2,
              e.y + 2,
              e.width - 4,
              e.height - 4
            )
          ) {
            this.damageBomber(bp, `Contacto con ${e.name}`);
          }
        }
      }
    }
  }

  private damageEnemy(enemy: EnemyEntity, dmg: number, attackerPlayerId?: string): void {
    enemy.hp = Math.max(0, enemy.hp - dmg);
    enemy.hitFlashMs = 150;
    const profile = getEnemyBiomeProfile(enemy.type, enemy.variantTheme ?? this.wallTheme);
    const killer = (attackerPlayerId ? this.players.find((p) => p.id === attackerPlayerId) : undefined) ?? this.player;
    if (enemy.hp <= 0) {
      enemy.dying = true;
      enemy.koTimerMs = ENEMY_DEFEAT_DURATION_MS;
      this.kills += 1;
      killer.kills = (killer.kills ?? 0) + 1;
      const pts = enemy.isMiniBoss ? 220 : enemy.maxHp > 1 ? 80 : 50;
      this.addScoreForPlayer(killer, pts);
      audioController.playSfx(enemy.isMiniBoss ? 'reward' : 'enemyKill');
      this.renderer.spawnBurstPx(
        enemy.x + enemy.width / 2,
        enemy.y + enemy.height / 2,
        enemy.isMiniBoss ? '#22d3ee' : profile.burstColor,
        enemy.isMiniBoss ? 24 : 16,
        enemy.isMiniBoss ? 1.2 : 1.05
      );
      this.spawnFloater(
        enemy.isMiniBoss ? `¡DEATH ECHO ABATIDO! +${pts}` : `+${pts}`,
        enemy.x + enemy.width / 2,
        enemy.y,
        enemy.isMiniBoss ? '#67e8f9' : '#fde047'
      );
      if (enemy.isMiniBoss) {
        if (this.activeDeathEchoSnapshot && this.sessionPolicy.spawnsDeathEcho) {
          const restored = mergeRestoredPlayerStats(this.player, this.activeDeathEchoSnapshot);
          this.activeDeathEchoSnapshot = null;
          clearDeathEchoSnapshot();
          this.currentIsMiniBoss = false;
          const desc =
            restored.restoredCount > 0
              ? `Recuperado: ${restored.restoredItems.slice(0, 4).join(', ')}.`
              : `+${pts} PTS · Eco disipado y vida estabilizada.`;
          this.callbacks.onToast({
            icon: '👻',
            name: 'ECO DERROTADO · STATS RECUPERADOS',
            desc,
            color: '#22d3ee',
          });
        } else {
          this.callbacks.onToast({
            icon: '👻',
            name: 'DEATH ECHO ABATIDO',
            desc: `+${pts} PTS · Presencia espectral disipada.`,
            color: '#22d3ee',
          });
        }
      }
      if (killer.pet && killer.pet.status === 'healthy') {
        const xpGain = enemy.isMiniBoss ? 35 : 15;
        const { leveledUp, newLevel } = awardPetXp(killer.pet, xpGain);
        if (leveledUp) {
          const def = PET_VARIANTS[killer.pet.variant];
          audioController.playSfx('reward');
          this.spawnFloater(`¡${def.shortName} NV.${newLevel}!`, enemy.x + enemy.width / 2, enemy.y - 16, def.accentColor);
          this.callbacks.onToast({
            icon: '★',
            name: `${def.name.toUpperCase()} NV.${newLevel}`,
            desc: `Evolucionó a Nivel ${newLevel}: ${def.abilityName} mejorada.`,
            color: def.bodyColor,
            powerupId: petVariantToPowerupId(killer.pet.variant),
          });
        }
      }
    } else {
      const pgx = Math.floor((killer.x + killer.width / 2) / TILE_SIZE);
      const pgy = Math.floor((killer.y + killer.height / 2) / TILE_SIZE);
      enemy.alertTimerMs = Math.max(enemy.alertTimerMs ?? 0, 2800);
      enemy.lastKnownPlayerTile = { x: pgx, y: pgy };
      audioController.playSfx('bossHit');
      if (!enemy.enraged && enemy.type === 'ESCARABAJO') {
        enemy.enraged = true;
        enemy.speed = +(enemy.speed * 1.32).toFixed(2);
        this.renderer.spawnBurstPx(enemy.x + enemy.width / 2, enemy.y + enemy.height / 2, '#f97316', 10, 0.9);
        this.spawnFloater('¡ENFURECIDO!', enemy.x + enemy.width / 2, enemy.y - 6, '#fb923c');
      }
    }
    this.emitHud(true);
  }

  private pickBossStalkTarget(bcx: number, bcy: number, preferNear?: GridPoint | null): GridPoint {
    const startGx = Math.max(0, Math.min((this.tiles[0]?.length ?? 1) - 1, Math.floor(bcx / TILE_SIZE)));
    const startGy = Math.max(0, Math.min(this.tiles.length - 1, Math.floor(bcy / TILE_SIZE)));
    return findReachableBossStalkTile(this.tiles, { x: startGx, y: startGy }, {
      blockedTileKeys: this.hazardBlockedKeys,
      allowWalls: true,
      voidMask: this.voidMask,
      preferNear,
      minManhattanDist: 3,
    });
  }

  private smashBlocksUnderBoss(boss: BossEntity, emitFx = true): void {
    const gridH = this.tiles.length;
    const gridW = this.tiles[0]?.length ?? 0;
    if (gridH === 0 || gridW === 0) return;

    const margin = 2;
    const minGx = Math.max(0, Math.floor((boss.x - margin) / TILE_SIZE));
    const maxGx = Math.min(gridW - 1, Math.floor((boss.x + boss.width + margin) / TILE_SIZE));
    const minGy = Math.max(0, Math.floor((boss.y - margin) / TILE_SIZE));
    const maxGy = Math.min(gridH - 1, Math.floor((boss.y + boss.height + margin) / TILE_SIZE));

    const smashed: GridPoint[] = [];
    for (let gy = minGy; gy <= maxGy; gy++) {
      for (let gx = minGx; gx <= maxGx; gx++) {
        if (this.tiles[gy]?.[gx] === TileType.BLOCK) {
          this.tiles[gy][gx] = TileType.EMPTY;
          smashed.push({ x: gx, y: gy });
          this.maybeSpawnDropFromBlock(gx, gy, 0);
        }
      }
    }

    if (smashed.length === 0) return;

    this.gridRevision += 1;
    const bossAccent = WORLD_BIOMES.find((b) => b.bossType === boss.bossType)?.accentColor ?? '#fb7185';
    for (const pt of smashed) {
      this.renderer.updateTerrainTile(
        pt.x,
        pt.y,
        this.tiles,
        this.mapVisualSalt,
        this.dirtTiles,
        this.wallTheme,
        this.castleLayout,
        this.tileRotations,
        this.floorSprites,
        this.floorRotations,
        this.voidMask,
        this.platformOverlays,
        this.wallThemes,
        this.edgeStairs,
        this.floorTheme,
        this.floorThemes
      );
      if (emitFx) {
        const cellTheme = this.wallThemes[pt.y]?.[pt.x] ?? this.wallTheme;
        const blockColor = getDestructibleParticleColor(pt.x, pt.y, this.mapVisualSalt, cellTheme);
        this.renderer.spawnBlockSmashFx(
          (pt.x + 0.5) * TILE_SIZE,
          (pt.y + 0.5) * TILE_SIZE,
          blockColor,
          bossAccent,
          0
        );
      }
    }

    if (emitFx) {
      boss.squashX = 1.24;
      boss.squashY = 0.8;
      this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.14);
      audioController.playBossCrushBlockSfx();
    }
  }

  private updateBossTelegraphs(dtMs: number): void {
    if (this.bossTelegraphs.length === 0) return;
    const { active, triggered } = stepBossTelegraphs(this.bossTelegraphs, dtMs);
    this.bossTelegraphs = active;
    if (triggered.length === 0) return;

    const changedTiles: GridPoint[] = [];
    for (const zone of triggered) {
      this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.34);
      audioController.playSfx(zone.kind === 'frost_nova' ? 'dash' : 'boom');
      const cellKeys = new Set(zone.cells.map((c) => `${c.x},${c.y}`));
      for (const cell of zone.cells) {
        const cx = (cell.x + 0.5) * TILE_SIZE;
        const cy = (cell.y + 0.5) * TILE_SIZE;
        this.renderer.spawnBurstPx(cx, cy, zone.color, 7, 0.95, 0);
        if (zone.breaksBlocks && this.tiles[cell.y]?.[cell.x] === TileType.BLOCK) {
          this.tiles[cell.y][cell.x] = TileType.EMPTY;
          changedTiles.push({ x: cell.x, y: cell.y });
          this.maybeSpawnDropFromBlock(cell.x, cell.y, 0);
        }
      }
      if (zone.delaysBombsMs && zone.delaysBombsMs > 0) {
        for (const b of this.bombs) {
          if (b.owner === 'player' && b.state !== 'CARRIED' && cellKeys.has(`${b.gx},${b.gy}`)) {
            b.timerMs += zone.delaysBombsMs;
            b.fuseTotalMs += zone.delaysBombsMs;
          }
        }
      }
      for (const p of this.players) {
        if (p.isDead || p.isDowned || p.isJumping || p.ridingMinecartId) continue;
        const pgx = Math.floor((p.x + p.width / 2) / TILE_SIZE);
        const pgy = Math.floor((p.y + p.height / 2) / TILE_SIZE);
        if (!cellKeys.has(`${pgx},${pgy}`)) continue;
        if (zone.damage > 0) {
          this.damageBomber(p, zone.label);
        }
        if (zone.stunMs > 0) {
          this.renderer.spawnRingPx(p.x + p.width / 2, p.y + p.height / 2, zone.color, 34, 0.28, 0);
        }
      }
    }

    if (changedTiles.length > 0) {
      this.gridRevision += 1;
      for (const pt of changedTiles) {
        this.renderer.updateTerrainTile(
          pt.x,
          pt.y,
          this.tiles,
          this.mapVisualSalt,
          this.dirtTiles,
          this.wallTheme,
          this.castleLayout,
          this.tileRotations,
          this.floorSprites,
          this.floorRotations,
          this.voidMask,
          this.platformOverlays,
          this.wallThemes,
          this.edgeStairs,
          this.floorTheme,
          this.floorThemes
        );
      }
    }
  }

  private triggerBossBiomeAbility(
    boss: BossEntity,
    bcx: number,
    bcy: number,
    targetGx: number,
    targetGy: number
  ): void {
    const gridH = this.tiles.length;
    const gridW = this.tiles[0]?.length ?? 15;
    const pgx = targetGx;
    const pgy = targetGy;
    const bossGx = Math.floor(bcx / TILE_SIZE);
    const bossGy = Math.floor(bcy / TILE_SIZE);

    // Every biome boss (including BOSS_ARANA!) telegraphs a unique ground pattern on the floor
    if (this.bossTelegraphs.length < 2) {
      const zone = createBossTelegraphZone({
        id: `btg_${this.nextIdCounter++}`,
        bossType: boss.bossType,
        bossTile: { x: bossGx, y: bossGy },
        targetTile: { x: pgx, y: pgy },
        phase: boss.phase,
        tiles: this.tiles,
      });
      if (zone) {
        const spec = getBossTelegraphSpec(boss.bossType, boss.phase);
        this.bossTelegraphs.push(zone);
        boss.abilityCooldownMs = spec.cooldownMs;
        boss.squashX = 1.22;
        boss.squashY = 0.8;
        audioController.playSfx('bossRoar');
        this.spawnFloater(spec.label, bcx, boss.y - 12, spec.color);
        if (boss.bossType === 'BOSS_ARANA') {
          return;
        }
      }
    }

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
      return;
    }

    if (boss.bossType === 'BOSS_OBSIDIANA') {
      boss.abilityCooldownMs = boss.phase === 3 ? 3300 : 4500;
      boss.squashX = 0.8;
      boss.squashY = 1.24;
      // Drop a shadow bomb near target and briefly surge forward
      for (let attempt = 0; attempt < 20; attempt++) {
        const ox = Math.floor(Math.random() * 5) - 2;
        const oy = Math.floor(Math.random() * 5) - 2;
        if (ox === 0 && oy === 0) continue;
        const gx = pgx + ox;
        const gy = pgy + oy;
        if (gx <= 0 || gy <= 0 || gx >= gridW - 1 || gy >= gridH - 1) continue;
        if (this.tiles[gy]?.[gx] !== TileType.EMPTY) continue;
        if (this.bombs.some((b) => b.state !== 'CARRIED' && b.gx === gx && b.gy === gy)) continue;
        this.bombs.push({
          id: `bomb_obsidian_${this.nextIdCounter++}`,
          owner: 'boss',
          variant: 'pierce',
          gx,
          gy,
          px: bcx,
          py: bcy,
          range: 3,
          timerMs: 2100,
          fuseTotalMs: 2100,
          state: 'THROWN',
          vx: 0,
          vy: 0,
          startPx: bcx,
          startPy: bcy,
          targetGx: gx,
          targetGy: gy,
          arcProgress: 0,
          arcDurationMs: 500,
          maxArcHeight: 74,
          passThroughOwners: [],
        });
        break;
      }
      audioController.playSfx('dash');
      this.renderer.spawnBurstPx(bcx, bcy, '#c084fc', 18, 1.15);
      this.spawnFloater('¡SOMBRA ABISAL!', bcx, boss.y - 10, '#c084fc');
      return;
    }

    if (boss.bossType === 'BOSS_ARENA') {
      const aliveMinions = this.enemies.filter((e) => !e.dying).length;
      boss.abilityCooldownMs = boss.phase === 3 ? 4200 : 5800;
      if (aliveMinions < 3) {
        const spawned = this.summonBossMinions(boss.phase === 3 ? 2 : 1, pgx, pgy);
        if (spawned > 0) {
          audioController.playSfx('bossRoar');
          this.renderer.spawnBurstPx(bcx, bcy, '#facc15', 16, 1.1);
          this.spawnFloater('¡ESCARABAJOS!', bcx, boss.y - 10, '#facc15');
          return;
        }
      }
      // Fallback: radial sand lunge burst
      const dx = (pgx + 0.5) * TILE_SIZE - bcx;
      const dy = (pgy + 0.5) * TILE_SIZE - bcy;
      const len = Math.hypot(dx, dy) || 1;
      boss.lungeDirX = dx / len;
      boss.lungeDirY = dy / len;
      boss.aiState = 'lunge';
      boss.aiStateTimerMs = BOSS_CONFIG.lungeDurationMs;
      audioController.playSfx('bossLunge');
      this.renderer.spawnBurstPx(bcx, bcy, '#facc15', 16, 1.15);
      this.spawnFloater('¡TORMENTA DE ARENA!', bcx, boss.y - 10, '#facc15');
      return;
    }
  }

  private summonBossMinions(count: number, pgx: number, pgy: number): number {
    const gridH = this.tiles.length;
    const gridW = this.tiles[0]?.length ?? 15;
    const livingPlayers = this.players.filter((candidate) => !candidate.isDead && !candidate.isDowned);
    const blockedSpawnTiles = this.getOccupiedEntitySpawnTiles();
    for (const key of this.getDangerousTileSet()) blockedSpawnTiles.add(key);
    for (const key of this.levelPlayerSpawnBlockedTiles) blockedSpawnTiles.add(key);
    const farEnoughFromLivingPlayers = (gx: number, gy: number): boolean =>
      livingPlayers.every((candidate) => {
        const px = Math.floor((candidate.x + candidate.width / 2) / TILE_SIZE);
        const py = Math.floor((candidate.y + candidate.height / 2) / TILE_SIZE);
        return Math.hypot(gx - px, gy - py) >= 4;
      });
    const candidates: GridPoint[] = [];
    for (let gy = 1; gy < gridH - 1; gy++) {
      for (let gx = 1; gx < gridW - 1; gx++) {
        if (!isOutsidePlayerSpawnSafetyZones(gx, gy, this.levelPlayerSpawnZones)) continue;
        if (!farEnoughFromLivingPlayers(gx, gy)) continue;
        if (Math.abs(gx - pgx) + Math.abs(gy - pgy) < 3) continue;
        if (isSafeEntitySpawnTile(this.tiles, gx, gy, 30, 30, {
          canFly: true,
          bombs: this.bombs,
          blockedTiles: blockedSpawnTiles,
        })) {
          candidates.push({ x: gx, y: gy });
        }
      }
    }

    let spawned = 0;
    while (spawned < count && candidates.length > 0) {
      let spawn: GridPoint | undefined;
      while (candidates.length > 0 && !spawn) {
        const pickIdx = Math.floor(Math.random() * candidates.length);
        const candidate = candidates.splice(pickIdx, 1)[0];
        if (
          candidate &&
          isOutsidePlayerSpawnSafetyZones(candidate.x, candidate.y, this.levelPlayerSpawnZones) &&
          farEnoughFromLivingPlayers(candidate.x, candidate.y) &&
          isSafeEntitySpawnTile(this.tiles, candidate.x, candidate.y, 30, 30, {
            canFly: true,
            bombs: this.bombs,
            blockedTiles: blockedSpawnTiles,
          })
        ) {
          spawn = candidate;
        }
      }
      if (
        !spawn ||
        !isOutsidePlayerSpawnSafetyZones(spawn.x, spawn.y, this.levelPlayerSpawnZones) ||
        !farEnoughFromLivingPlayers(spawn.x, spawn.y)
      ) {
        break;
      }
      const gx = spawn.x;
      const gy = spawn.y;
      blockedSpawnTiles.add(gx + ',' + gy);
      const base = ENEMY_BASE_STATS.VOLADOR;
      const profile = getEnemyBiomeProfile('VOLADOR', 'moss');
      const size = 30;
      const spawnDir = (['up', 'down', 'left', 'right'] as Direction[])[spawned % 4];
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
        dir: spawnDir,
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
        walkCycle: 0,
        actionCooldownMs: 1800,
        visionAngle: directionToAngle(spawnDir),
        canSeePlayer: false,
        alertTimerMs: 0,
        lastKnownPlayerTile: null,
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

    const activePlayers = this.players.filter(
      (candidate) => !candidate.isDead && !candidate.isDowned && (candidate.floorLevel ?? 0) === 0
    );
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
        const bossCx = boss.x + boss.width / 2;
        const bossCy = boss.y + boss.height / 2;
        const minionTarget = [...activePlayers].sort(
          (a, b) =>
            Math.hypot(a.x + a.width / 2 - bossCx, a.y + a.height / 2 - bossCy) -
            Math.hypot(b.x + b.width / 2 - bossCx, b.y + b.height / 2 - bossCy)
        )[0];
        const pgx = minionTarget
          ? Math.floor((minionTarget.x + minionTarget.width / 2) / TILE_SIZE)
          : Math.floor(bossCx / TILE_SIZE);
        const pgy = minionTarget
          ? Math.floor((minionTarget.y + minionTarget.height / 2) / TILE_SIZE)
          : Math.floor(bossCy / TILE_SIZE);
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

    const bcx = boss.x + boss.width / 2;
    const bcy = boss.y + boss.height / 2;
    const bVis = getBossVisionProfile(boss);
    const curBossAngle = boss.visionAngle ?? directionToAngle(boss.dir);
    const visibleTarget = this.phase === 'playing'
      ? activePlayers
          .filter((candidate) => !candidate.isJumping)
          .filter((candidate) =>
            isRectVisibleInCone(
              this.tiles,
              bcx,
              bcy,
              curBossAngle,
              bVis.halfAngleRad,
              bVis.rangePx,
              bVis.ambientRadiusPx,
              candidate.x,
              candidate.y,
              candidate.width,
              candidate.height
            )
          )
          .sort(
            (a, b) =>
              Math.hypot(a.x + a.width / 2 - bcx, a.y + a.height / 2 - bcy) -
              Math.hypot(b.x + b.width / 2 - bcx, b.y + b.height / 2 - bcy)
          )[0]
      : undefined;
    const pgx = visibleTarget
      ? Math.floor((visibleTarget.x + visibleTarget.width / 2) / TILE_SIZE)
      : boss.lastKnownPlayerTile?.x ?? Math.floor(bcx / TILE_SIZE);
    const pgy = visibleTarget
      ? Math.floor((visibleTarget.y + visibleTarget.height / 2) / TILE_SIZE)
      : boss.lastKnownPlayerTile?.y ?? Math.floor(bcy / TILE_SIZE);

    if (visibleTarget) {
      boss.canSeePlayer = true;
      boss.lastKnownPlayerTile = { x: pgx, y: pgy };
      boss.alertTimerMs = 5400;
    } else {
      boss.canSeePlayer = false;
      // Close corridor sense: hiding directly behind a thin wall won't break aggro instantly
      const closestPlayer = [...activePlayers]
        .filter((candidate) => !candidate.isJumping)
        .sort(
          (a, b) =>
            Math.hypot(a.x + a.width / 2 - bcx, a.y + a.height / 2 - bcy) -
            Math.hypot(b.x + b.width / 2 - bcx, b.y + b.height / 2 - bcy)
        )[0];
      if (
        this.phase === 'playing' &&
        closestPlayer &&
        Math.hypot(
          closestPlayer.x + closestPlayer.width / 2 - bcx,
          closestPlayer.y + closestPlayer.height / 2 - bcy
        ) <=
          TILE_SIZE * 3.1
      ) {
        boss.lastKnownPlayerTile = {
          x: Math.floor((closestPlayer.x + closestPlayer.width / 2) / TILE_SIZE),
          y: Math.floor((closestPlayer.y + closestPlayer.height / 2) / TILE_SIZE),
        };
        boss.alertTimerMs = Math.max(boss.alertTimerMs ?? 0, 2400);
      } else {
        boss.alertTimerMs = Math.max(0, (boss.alertTimerMs ?? 0) - dtMs);
        if (boss.alertTimerMs <= 0) {
          boss.lastKnownPlayerTile = null;
        }
      }
    }

    const nearestLivingPlayer = [...activePlayers].sort(
      (a, b) =>
        Math.hypot(a.x + a.width / 2 - bcx, a.y + a.height / 2 - bcy) -
        Math.hypot(b.x + b.width / 2 - bcx, b.y + b.height / 2 - bcy)
    )[0];
    const nearestLivingTile: GridPoint | null = nearestLivingPlayer
      ? {
          x: Math.floor((nearestLivingPlayer.x + nearestLivingPlayer.width / 2) / TILE_SIZE),
          y: Math.floor((nearestLivingPlayer.y + nearestLivingPlayer.height / 2) / TILE_SIZE),
        }
      : null;

    const hasBossVisualLead = Boolean(boss.canSeePlayer || (boss.alertTimerMs ?? 0) > 0);
    const targetX = visibleTarget
      ? visibleTarget.x + visibleTarget.width / 2
      : boss.lastKnownPlayerTile
        ? (boss.lastKnownPlayerTile.x + 0.5) * TILE_SIZE
        : bcx;
    const targetY = visibleTarget
      ? visibleTarget.y + visibleTarget.height / 2
      : boss.lastKnownPlayerTile
        ? (boss.lastKnownPlayerTile.y + 0.5) * TILE_SIZE
        : bcy;
    const dxToTarget = targetX - bcx;
    const dyToTarget = targetY - bcy;
    const distToTarget = Math.hypot(dxToTarget, dyToTarget) || 1;

    boss.aiStateTimerMs -= dtMs;
    const phaseMult = BOSS_CONFIG.phaseSpeedMult[boss.phase];
    let moveVecX = 0;
    let moveVecY = 0;
    let targetSpeedMult = 0;
    let strideFreqHz = 5.0;

    const bossGx = Math.max(0, Math.min((this.tiles[0]?.length ?? 1) - 1, Math.floor(bcx / TILE_SIZE)));
    const bossGy = Math.max(0, Math.min(this.tiles.length - 1, Math.floor(bcy / TILE_SIZE)));
    const bossAccent = WORLD_BIOMES.find((b) => b.bossType === boss.bossType)?.accentColor ?? '#fb7185';

    const steerTowardPoint = (goalTile: GridPoint, exactX: number, exactY: number, wallCost: number): void => {
      if (canBossWalkDirect(this.tiles, boss.x, boss.y, boss.width, boss.height, exactX, exactY, this.voidMask)) {
        const vx = exactX - bcx;
        const vy = exactY - bcy;
        const len = Math.hypot(vx, vy) || 1;
        moveVecX = vx / len;
        moveVecY = vy / len;
        return;
      }
      const pathStep = findBossPathNextStep(
        this.tiles,
        { x: bossGx, y: bossGy },
        goalTile,
        {
          blockedTileKeys: this.hazardBlockedKeys,
          allowWalls: true,
          wallStepCost: wallCost,
          hazardStepCost: 3.0,
          voidMask: this.voidMask,
          blockStepCost: 1.18,
        }
      );
      if (pathStep) {
        const aimTile = pathStep.steerTile ?? pathStep.nextTile;
        const aimX = (aimTile.x + 0.5) * TILE_SIZE;
        const aimY = (aimTile.y + 0.5) * TILE_SIZE;
        const vx = aimX - bcx;
        const vy = aimY - bcy;
        const len = Math.hypot(vx, vy) || 1;
        moveVecX = vx / len;
        moveVecY = vy / len;
      } else {
        const vx = exactX - bcx;
        const vy = exactY - bcy;
        const len = Math.hypot(vx, vy) || 1;
        moveVecX = vx / len;
        moveVecY = vy / len;
      }
    };

    if (boss.aiState === 'stalk') {
      // Smooth continuous stalking across corridors & interior walls toward the player's sector
      if (
        !boss.patrolTarget ||
        (boss.patrolTarget.x === bossGx && boss.patrolTarget.y === bossGy) ||
        Math.hypot((boss.patrolTarget.x + 0.5) * TILE_SIZE - bcx, (boss.patrolTarget.y + 0.5) * TILE_SIZE - bcy) <
          TILE_SIZE * 0.65
      ) {
        boss.patrolTarget = this.pickBossStalkTarget(bcx, bcy, nearestLivingTile);
      }

      if (boss.patrolTarget) {
        const patrolX = (boss.patrolTarget.x + 0.5) * TILE_SIZE;
        const patrolY = (boss.patrolTarget.y + 0.5) * TILE_SIZE;
        steerTowardPoint(boss.patrolTarget, patrolX, patrolY, 1.32);
        targetSpeedMult = BOSS_CONFIG.stalkSpeedMult;
        strideFreqHz = 5.4;
      }

      if (boss.canSeePlayer || (hasBossVisualLead && boss.aiStateTimerMs <= 0)) {
        boss.aiState = 'windup';
        boss.aiStateTimerMs = BOSS_CONFIG.windupDurationMs[boss.phase];
        boss.squashX = 1.22;
        boss.squashY = 0.8;
        boss.twitchAngle = (Math.random() < 0.5 ? -1 : 1) * 0.14;
        this.renderer.spawnBurstPx(bcx, bcy + boss.height * 0.35, bossAccent, 12, 0.85);
        this.renderer.spawnRingPx(bcx, bcy + boss.height * 0.35, bossAccent, 52, 0.32, 0);
      } else if (boss.aiStateTimerMs <= 0) {
        boss.aiStateTimerMs = 1350 + Math.random() * 750;
        boss.patrolTarget = this.pickBossStalkTarget(bcx, bcy, nearestLivingTile);
      }
    } else if (boss.aiState === 'windup') {
      // Freezes and rears up menacingly — triggers biome boss telegraphed ability when alerted
      if (this.phase === 'playing' && hasBossVisualLead && boss.abilityCooldownMs <= 0) {
        this.triggerBossBiomeAbility(boss, bcx, bcy, pgx, pgy);
      }
      targetSpeedMult = 0;
      if (boss.aiStateTimerMs <= 0) {
        if (hasBossVisualLead) {
          boss.aiState = 'chase';
          boss.aiStateTimerMs = BOSS_CONFIG.chaseDurationMs[boss.phase];
          boss.squashX = 0.82;
          boss.squashY = 1.24;
          boss.patrolTarget = null;
          audioController.playSfx('bossLunge');
          this.renderer.spawnBurstPx(bcx, bcy + boss.height * 0.38, bossAccent, 12, 0.9);
          this.renderer.spawnRingPx(bcx, bcy + boss.height * 0.38, bossAccent, 54, 0.34, 0);
        } else {
          boss.aiState = 'stalk';
          boss.aiStateTimerMs = 1400;
          boss.patrolTarget = this.pickBossStalkTarget(bcx, bcy, nearestLivingTile);
        }
      }
    } else if (boss.aiState === 'chase') {
      if (!hasBossVisualLead) {
        boss.aiState = 'recover';
        boss.aiStateTimerMs = BOSS_CONFIG.recoverDurationMs[boss.phase];
      } else {
        const goalTile = { x: pgx, y: pgy };
        steerTowardPoint(goalTile, targetX, targetY, 1.18);
        targetSpeedMult = BOSS_CONFIG.chaseSpeedMult[boss.phase];
        strideFreqHz = 8.8;

        const elapsedChase = BOSS_CONFIG.chaseDurationMs[boss.phase] - boss.aiStateTimerMs;
        if (
          distToTarget < TILE_SIZE * 2.6 &&
          elapsedChase > 420 &&
          canBossWalkDirect(this.tiles, boss.x, boss.y, boss.width, boss.height, targetX, targetY, this.voidMask)
        ) {
          boss.aiState = 'lunge';
          boss.aiStateTimerMs = BOSS_CONFIG.lungeDurationMs;
          boss.lungeDirX = dxToTarget / distToTarget;
          boss.lungeDirY = dyToTarget / distToTarget;
          boss.squashX = 0.78;
          boss.squashY = 1.28;
          boss.twitchAngle = (Math.random() < 0.5 ? -1 : 1) * 0.15;
          audioController.playSfx('bossLunge');
          this.renderer.spawnBurstPx(bcx, bcy + boss.height * 0.3, '#f43f5e', 14, 1.05);
          this.renderer.spawnRingPx(bcx, bcy + boss.height * 0.3, bossAccent, 60, 0.34, 0);
        } else if (boss.aiStateTimerMs <= 0) {
          boss.aiState = 'recover';
          boss.aiStateTimerMs = BOSS_CONFIG.recoverDurationMs[boss.phase];
          boss.squashX = 1.15;
          boss.squashY = 0.86;
        }
      }
    } else if (boss.aiState === 'lunge') {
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
      if (hasBossVisualLead && distToTarget < TILE_SIZE * 2.2 && boss.aiStateTimerMs > 320) {
        moveVecX = -(dxToTarget / distToTarget) * 0.45;
        moveVecY = -(dyToTarget / distToTarget) * 0.45;
        targetSpeedMult = 0.38;
        strideFreqHz = 4.4;
      }
      if (boss.aiStateTimerMs <= 0) {
        const [minS, maxS] = BOSS_CONFIG.stalkDurationMs[boss.phase];
        boss.aiState = 'stalk';
        boss.aiStateTimerMs = minS + Math.random() * (maxS - minS);
        boss.patrolTarget = this.pickBossStalkTarget(bcx, bcy, nearestLivingTile);
      }
    }

    // Update boss directional sight cone smoothly toward gaze/travel vector
    const desiredBossAngle =
      hasBossVisualLead && (boss.aiState === 'windup' || boss.aiState === 'chase')
        ? Math.atan2(dyToTarget, dxToTarget)
        : moveVecX !== 0 || moveVecY !== 0
          ? Math.atan2(moveVecY, moveVecX)
          : directionToAngle(boss.dir);
    boss.visionAngle = stepAngleToward(curBossAngle, desiredBossAngle, dtSec * 8.5);

    // Smooth heavy stride that glides continuously through interior walls & corridors without snagging
    let movedDist = 0;
    if (targetSpeedMult > 0 && (moveVecX !== 0 || moveVecY !== 0)) {
      const prevHalfCycle = Math.floor(boss.stridePhase * 2);
      boss.stridePhase += dtSec * strideFreqHz;
      const nextHalfCycle = Math.floor(boss.stridePhase * 2);

      // Continuous momentum curve: heavy stride pulse without choppy stops
      const gaitPulse =
        boss.aiState === 'lunge'
          ? 1.0
          : 0.86 + 0.24 * Math.sin(boss.stridePhase * Math.PI * 2);

      const stepPx = boss.speed * phaseMult * targetSpeedMult * gaitPulse * TILE_SIZE * dtSec;
      const moveRes = moveBossSmoothly({
        tiles: this.tiles,
        x: boss.x,
        y: boss.y,
        width: boss.width,
        height: boss.height,
        moveVecX,
        moveVecY,
        stepPx,
        voidMask: this.voidMask,
      });
      boss.x = moveRes.x;
      boss.y = moveRes.y;
      boss.isPhasingWall = moveRes.isOverWall;
      movedDist = moveRes.movedDist;

      if (nextHalfCycle !== prevHalfCycle && boss.stepDustCooldownMs <= 0) {
        boss.stepDustCooldownMs = boss.aiState === 'chase' ? 95 : 165;
        boss.squashX = 1.06;
        boss.squashY = 0.94;
        if (boss.isPhasingWall) {
          this.renderer.spawnStepDustPx(bcx + (Math.random() - 0.5) * 20, bcy + 12, bossAccent, 4, 0);
          this.renderer.spawnRingPx(bcx, bcy + 6, bossAccent, 32, 0.26, 0);
        } else if (boss.aiState === 'chase' || boss.aiState === 'lunge') {
          this.renderer.spawnStepDustPx(bcx + (Math.random() - 0.5) * 20, boss.y + boss.height + 6, '#52525b', 3, 0);
          this.renderer.spawnRingPx(
            bcx,
            boss.y + boss.height + 6,
            bossAccent,
            boss.aiState === 'lunge' ? 38 : 28,
            0.24,
            0
          );
        }
      }

      // Crush any destructible BLOCK tiles touched by the boss!
      this.smashBlocksUnderBoss(boss, true);

      boss.isMoving = movedDist > 0.05;
      if (boss.isMoving) {
        boss.walkCycle += movedDist / 13;
        if (Math.abs(moveVecX) > Math.abs(moveVecY)) {
          boss.dir = moveVecX >= 0 ? 'right' : 'left';
        } else {
          boss.dir = moveVecY >= 0 ? 'down' : 'up';
        }
      } else if (boss.aiState === 'lunge') {
        boss.aiState = 'recover';
        boss.aiStateTimerMs = BOSS_CONFIG.recoverDurationMs[boss.phase];
        boss.squashX = 1.24;
        boss.squashY = 0.78;
        this.renderer.spawnCornerSparkPx(bcx, bcy, moveVecX, moveVecY, bossAccent, 0);
      } else if (boss.aiState === 'stalk') {
        boss.patrolTarget = null;
      }
    } else {
      boss.isMoving = false;
      boss.isPhasingWall = isBossOverWall(this.tiles, boss.x, boss.y, boss.width, boss.height);
    }

    for (const bp of this.players) {
      if (bp.isDead || bp.isDowned || bp.isJumping || bp.ridingMinecartId) continue;
      if (
        this.rectsOverlap(
          bp.x + 3,
          bp.y + 3,
          bp.width - 6,
          bp.height - 6,
          boss.x - 6,
          boss.y - 6,
          boss.width + 12,
          boss.height + 12
        )
      ) {
        this.damageBomber(bp, `Embestida de ${boss.name}`);
      }
    }
  }

  private damageBoss(dmg: number, attackerPlayerId?: string): void {
    const boss = this.boss;
    if (!boss || boss.defeated) return;
    boss.hp = Math.max(0, boss.hp - dmg);
    boss.hitFlashMs = 220;
    const attacker = (attackerPlayerId ? this.players.find((p) => p.id === attackerPlayerId) : undefined) ?? this.player;
    const pgx = Math.floor((attacker.x + attacker.width / 2) / TILE_SIZE);
    const pgy = Math.floor((attacker.y + attacker.height / 2) / TILE_SIZE);
    boss.alertTimerMs = Math.max(boss.alertTimerMs ?? 0, 3600);
    boss.lastKnownPlayerTile = { x: pgx, y: pgy };
    audioController.playSfx('bossHit');
    this.hitstopMs = Math.max(this.hitstopMs, 42);
    this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.45);
    this.renderer.spawnBurstPx(boss.x + boss.width / 2, boss.y + boss.height / 2, '#fb7185', 18, 1.15);

    if (boss.hp <= 0) {
      boss.defeated = true;
      boss.koTimerMs = BOSS_DEFEAT_DURATION_MS;
      this.kills += 1;
      const pts = 500;
      this.addScoreForPlayer(attacker, pts);
      audioController.playSfx('bossRoar');
      this.spawnFloater(`+${pts}`, boss.x + boss.width / 2, boss.y, '#facc15');
      if (attacker.pet && attacker.pet.status === 'healthy') {
        const { leveledUp, newLevel } = awardPetXp(attacker.pet, 45);
        if (leveledUp) {
          const def = PET_VARIANTS[attacker.pet.variant];
          this.callbacks.onToast({
            icon: '★',
            name: `${def.name.toUpperCase()} NV.${newLevel}`,
            desc: `¡Subió a Nivel ${newLevel} tras derrotar al jefe!`,
            color: def.bodyColor,
            powerupId: petVariantToPowerupId(attacker.pet.variant),
          });
        }
      }
    }
    this.emitHud(true);
  }

  /*
   * FUTURE MECHANIC — MAP COLLAPSE (DISABLED)
   *
   * Not used on the enlarged 30x26 main and secondary areas. It should not be
   * re-enabled globally: a future mode can adapt the ring source to its own
   * arena and explicitly call this update routine when appropriate.
   *
   * Retained implementation:
   *   private updateCollapse(dtMs: number): void {
   *     this.collapse.elapsedMs += dtMs;
   *     const remainingMs = this.collapse.timeToCollapseMs - this.collapse.elapsedMs;
   * 
   *     if (!this.collapse.announcedWarning && remainingMs <= 15000 && remainingMs > 0) {
   *       this.collapse.announcedWarning = true;
   *       this.callbacks.onToast({
   *         icon: '⏱',
   *         name: 'COLAPSO INMINENTE',
   *         desc: 'Movete hacia el centro de la arena.',
   *         color: '#f87171',
   *       });
   *     }
   * 
   *     if (remainingMs <= 0) {
   *       if (!this.collapse.active) {
   *         this.collapse.active = true;
   *         this.collapse.pendingQueue = buildCollapseRingTiles(this.tiles, this.collapse.ringIndex);
   *         this.collapse.ringTimerMs = this.collapse.ringIntervalMs;
   *         this.collapse.stepTimerMs = 0;
   *       }
   * 
   *       this.collapse.ringTimerMs -= dtMs;
   *       if (this.collapse.ringTimerMs <= 0) {
   *         this.collapse.ringTimerMs = this.collapse.ringIntervalMs;
   *         this.collapse.ringIndex += 1;
   *         const nextRing = buildCollapseRingTiles(this.tiles, this.collapse.ringIndex);
   *         this.collapse.pendingQueue.push(...nextRing);
   *       }
   * 
   *       if (this.collapse.pendingQueue.length > 0) {
   *         this.collapse.stepTimerMs -= dtMs;
   *         if (this.collapse.stepTimerMs <= 0) {
   *           this.collapse.stepTimerMs = 170;
   *           const pt = this.collapse.pendingQueue.shift()!;
   *           if (this.tiles[pt.y]?.[pt.x] !== TileType.WALL) {
   *             this.collapse.fallingBlocks.push({ gx: pt.x, gy: pt.y, progress: 0 });
   *           }
   *         }
   *       }
   *     }
   * 
   *     for (let i = this.collapse.fallingBlocks.length - 1; i >= 0; i--) {
   *       const fb = this.collapse.fallingBlocks[i];
   *       fb.progress += dtMs / 460;
   *       if (fb.progress >= 1) {
   *         this.collapse.fallingBlocks.splice(i, 1);
   *         if (this.tiles[fb.gy]?.[fb.gx] !== undefined) {
   *           this.tiles[fb.gy][fb.gx] = TileType.WALL;
   *           if (this.connectedGroundTiles?.[fb.gy]?.[fb.gx] !== undefined) {
   *             this.connectedGroundTiles[fb.gy][fb.gx] = TileType.WALL;
   *           }
   *           this.gridRevision += 1;
   *           this.renderer.updateTerrainTile(fb.gx, fb.gy, this.tiles, this.mapVisualSalt, this.dirtTiles, this.wallTheme);
   * 
   *           for (const bp of this.players) {
   *             if (bp.isDead || bp.isDowned || bp.isJumping || (bp.floorLevel ?? 0) !== 0) continue;
   *             const pgx = Math.floor((bp.x + bp.width / 2) / TILE_SIZE);
   *             const pgy = Math.floor((bp.y + bp.height / 2) / TILE_SIZE);
   *             if (pgx !== fb.gx || pgy !== fb.gy) continue;
   * 
   *             const safe = findSafeCenterTile(this.tiles, this.collapse.fallingBlocks);
   *             bp.x = safe.x * TILE_SIZE + (TILE_SIZE - bp.width) / 2;
   *             bp.y = safe.y * TILE_SIZE + (TILE_SIZE - bp.height) / 2;
   *             this.damageBomber(bp, 'Aplastado por el colapso');
   *           }
   * 
   *           this.enemies = this.enemies.filter((e) => {
   *             const egx = Math.floor((e.x + e.width / 2) / TILE_SIZE);
   *             const egy = Math.floor((e.y + e.height / 2) / TILE_SIZE);
   *             return !(egx === fb.gx && egy === fb.gy);
   *           });
   *           this.bombs = this.bombs.filter((b) => !(b.gx === fb.gx && b.gy === fb.gy));
   *           this.trampolines = this.trampolines.filter((t) => !(t.gx === fb.gx && t.gy === fb.gy));
   *         }
   *       }
   *     }
   *   }
   */

  private checkStageClear(): void {
    if (this.deathCooldownMs > 0) return;
    const aliveEnemies = this.enemies.filter((e) => !e.dying).length;
    const bossAlive = Boolean(this.boss && !this.boss.defeated);

    const action = evaluateObjectiveClearOutcome({
      policy: this.sessionPolicy,
      initialObjectiveCount: this.initialObjectiveCount,
      aliveEnemies,
      bossAlive,
      stageClearTimerMs: this.stageClearTimerMs,
    });
    if (action !== 'none') {
      this.pendingStageClearAction = action;
      this.stageClearTimerMs = this.boss ? 580 : 380;
    }
  }

  private damageBomber(p: PlayerState, cause: string, attackerPlayerId?: string): void {
    if (p.godMode || p.isInvincible || p.isDead || p.isDowned || this.deathCooldownMs > 0 || this.stageClearTimerMs > 0) return;

    const eff = this.getPlayerEffectiveMoveStats(p);
    if (eff.hasTempShield) {
      p.tempBuffs = (p.tempBuffs ?? []).filter((b) => b.id !== 'temp_shield');
      p.isInvincible = true;
      p.invincibleTimerMs = 1200;
      p.hitFlashMs = 200;
      audioController.playSfx('hurt');
      this.renderer.spawnBurstPx(p.x + p.width / 2, p.y + p.height / 2, '#38bdf8', 14, 1);
      this.spawnFloater('ESCUDO AURA', p.x + p.width / 2, p.y, '#38bdf8');
      this.emitHud(true);
      return;
    }

    if (p.hasShield) {
      p.hasShield = false;
      p.isInvincible = true;
      p.invincibleTimerMs = 1100;
      p.hitFlashMs = 200;
      audioController.playSfx('hurt');
      this.renderer.spawnBurstPx(p.x + p.width / 2, p.y + p.height / 2, '#38bdf8', 14, 1);
      this.spawnFloater('ESCUDO', p.x + p.width / 2, p.y, '#38bdf8');
      this.emitHud(true);
      return;
    }

    if (p.pet && p.pet.status === 'healthy') {
      const def = PET_VARIANTS[p.pet.variant];
      const wasMounted = p.pet.mounted;
      const absRes = handlePetDamageAbsorption(p.pet);
      p.pet.hurtDefeatMs = PET_HURT_DEFEAT_MS;
      if (wasMounted) {
        p.pet.x = p.x;
        p.pet.y = p.y;
        p.mountTransition = createMountTransitionState('dismount', p.dir);
      }
      p.mount = null;
      p.isJumping = false;
      p.isInvincible = true;
      p.invincibleTimerMs = 1350;
      p.hitFlashMs = 220;
      this.hitstopMs = 45;
      if (p.controlSlot !== 'ai') {
        audioController.playSfx('hurt');
      }
      this.renderer.spawnBurstPx(
        p.x + p.width / 2,
        p.y + p.height / 2,
        def.bodyColor,
        18,
        1.15,
        (p.floorLevel ?? 0) as 0 | 1
      );

      if (absRes.alfaShockwave) {
        const pCx = p.x + p.width / 2;
        const pCy = p.y + p.height / 2;
        for (const e of this.enemies) {
          if (e.dying || !areOnSameFloor(e.floorLevel, p.floorLevel)) continue;
          if (Math.hypot(e.x + e.width / 2 - pCx, e.y + e.height / 2 - pCy) <= 2.6 * TILE_SIZE) {
            e.stunTimerMs = Math.max(e.stunTimerMs, 1100);
          }
        }
        this.sonarPings.push({
          floorLevel: (p.floorLevel ?? 0) as FloorLevel,
          x: pCx,
          y: pCy,
          radiusPx: 2.6 * TILE_SIZE,
          lifeMs: 420,
          maxLifeMs: 420,
          color: def.accentColor,
        });
      }

      this.spawnFloater(`¡${def.shortName} HERIDA!`, p.x + p.width / 2, p.y, '#fb7185');
      if (p.controlSlot !== 'ai') {
        this.callbacks.onToast({
          icon: '🩹',
          name: `${def.name.toUpperCase()} HERIDA`,
          desc: 'Absorbió el golpe. Protegela o recogé VIDA +1 para sanarla.',
          color: '#fb7185',
        });
      }
      if (p === this.player) {
        this.emitHud(true);
      }
      return;
    }

    p.health = Math.max(0, p.health - 1);
    p.isInvincible = true;
    p.invincibleTimerMs = 1250;
    p.hitFlashMs = 240;
    this.hitstopMs = 55;
    this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.58);
    this.renderer.spawnBurstPx(p.x + p.width / 2, p.y + p.height / 2, '#f87171', 18, 1.1);

    if (p.health <= 0) {
      audioController.playSfx('death');
      if (p.carryingBombId) {
        this.bombs = this.bombs.filter((bomb) => bomb.id !== p.carryingBombId);
        p.carryingBombId = null;
      }
      this.pendingDeathCause = cause;
      const attacker = attackerPlayerId ? this.players.find((x) => x.id === attackerPlayerId) : undefined;

      const modeDef = getGameModeDef(this.gameMode);
      if (!modeDef.usesDownedRevive) {
        p.deaths = (p.deaths ?? 0) + 1;
        p.livesLeft = Math.max(0, (p.livesLeft ?? modeDef.startingLives) - 1);
        const isCompetitiveMode = this.gameMode === 'ffa' || this.gameMode === 'teams2v2';
        if (isCompetitiveMode && attacker && attacker !== p) {
          attacker.kills = (attacker.kills ?? 0) + 1;
          this.addScoreForPlayer(attacker, 100);
        } else if (isCompetitiveMode && attacker && attacker === p) {
          this.addScoreForPlayer(p, -25);
        }

        p.isDead = (p.livesLeft ?? 0) <= 0;
        if (p.isDead) {
          p.defeatDurationMs = PLAYER_DEFEAT_DURATION_MS;
          p.defeatTimerMs = PLAYER_DEFEAT_DURATION_MS;
          p.pet = null;
          p.mount = null;
          p.mountTransition = null;
          this.petOwnerTiles.delete(p.id ?? 'p1');
        } else {
          // A lost life does not remove or relocate the bomber: restore health in place.
          p.health = p.maxHealth;
        }
        this.teamLives = computeTeamLives(this.players);
        this.spawnFloater(
          p.isDead ? '¡FUERA!' : '¡VIDA -1!',
          p.x + p.width / 2,
          p.y,
          '#f87171'
        );

        if (this.gameMode === 'teams2v2') {
          const alphaAlive = this.players.filter(
            (candidate) => candidate.team === 'alpha' && isPlayerStillInMatch(candidate)
          ).length;
          const betaAlive = this.players.filter(
            (candidate) => candidate.team === 'beta' && isPlayerStillInMatch(candidate)
          ).length;

          if (alphaAlive === 0 || betaAlive === 0) {
            const outcome = resolveTeams2v2Winner(this.players, this.teamScores, false);
            this.pendingVictory = outcome.victory;
            this.pendingDeathCause = outcome.causeLabel;
            this.lastWinnerBannerLabel = outcome.bannerLabel;
            this.deathCooldownMs = PLAYER_DEFEAT_DURATION_MS + 60;
          }
        } else if (this.gameMode === 'ffa') {
          const activeAlive = this.players.filter(isPlayerStillInMatch);
          if (activeAlive.length <= 1) {
            const outcome = resolveFfaWinner(this.players, this.player.id || 'p1', false);
            this.pendingVictory = outcome.victory;
            this.pendingDeathCause = outcome.causeLabel;
            this.lastWinnerBannerLabel = outcome.bannerLabel;
            this.deathCooldownMs = PLAYER_DEFEAT_DURATION_MS + 60;
          }
        } else if (isSquadDefeated(this.players)) {
          this.pendingVictory = false;
          this.pendingDeathCause = this.players.length > 1 ? `Escuadrón eliminado · ${cause}` : cause;
          this.deathCooldownMs = PLAYER_DEFEAT_DURATION_MS + 60;
        }
      } else {
        p.isDowned = true;
        p.reviveProgressMs = 0;
        p.deaths = (p.deaths ?? 0) + 1;
        this.spawnFloater('¡CAÍDO!', p.x + p.width / 2, p.y, '#34d399');
        if (isCoopSquadDefeated(this.players)) {
          this.pendingVictory = false;
          this.pendingDeathCause = `Escuadrón sin aliados activos · ${cause}`;
          this.deathCooldownMs = 450;
        }
      }
      this.emitHud(true);
    } else {
      audioController.playSfx('hurt');
      this.spawnFloater('-1 ♥', p.x + p.width / 2, p.y, '#f87171');
      this.emitHud(true);
    }
  }

  private finalizeGameOver(victory = false): void {
    this.clearAllInputs();
    this.stageClearTimerMs = 0;
    this.pendingStageClearAction = 'none';
    this.stageTransitionInFlight = false;
    this.phase = 'gameover';
    audioController.onGameOver();

    const isCustomOrTest =
      this.sessionPolicy.sessionKind === 'custom_map' || this.sessionPolicy.sessionKind === 'editor_test';

    if (!isCustomOrTest && this.score > this.bestScore) {
      this.bestScore = this.score;
      try {
        localStorage.setItem(STORAGE_BEST_SCORE, String(this.bestScore));
      } catch {
        // ignore
      }
    }
    if (this.sessionPolicy.updatesCampaignRecords && this.level > this.bestLevel) {
      this.bestLevel = this.level;
      try {
        localStorage.setItem(STORAGE_BEST_LEVEL, String(this.bestLevel));
      } catch {
        // ignore
      }
    }
    if (!isCustomOrTest && this.gameMode === 'survival' && this.survivalWave > this.bestSurvivalWave) {
      this.bestSurvivalWave = this.survivalWave;
      try {
        localStorage.setItem(STORAGE_BEST_SURVIVAL_WAVE, String(this.bestSurvivalWave));
      } catch {
        // ignore
      }
    }

    if (!victory && this.sessionPolicy.spawnsDeathEcho) {
      const deadGx = Math.max(
        1,
        Math.min((this.tiles[0]?.length ?? 3) - 2, Math.floor((this.player.x + this.player.width / 2) / TILE_SIZE))
      );
      const deadGy = Math.max(
        1,
        Math.min(this.tiles.length - 2, Math.floor((this.player.y + this.player.height / 2) / TILE_SIZE))
      );
      const snapshot = buildDeathEchoSnapshotFromPlayer(
        this.player,
        this.level,
        deadGx,
        deadGy,
        this.selectedSkinId
      );
      this.activeDeathEchoSnapshot = snapshot;
      saveDeathEchoSnapshot(snapshot);
    }

    if (shouldClearCampaignSaveOnFinish(this.sessionPolicy)) {
      this.clearSavedGame();
    }
    this.emitHud(true);

    const standings = computeMatchStandings(this.players);
    const winnerLabel = this.lastWinnerBannerLabel;

    this.callbacks.onGameFinished({
      score: Math.round(this.player.score ?? this.score),
      bestScore: Math.round(this.bestScore),
      level: this.level,
      bestLevel: this.bestLevel,
      elapsedMs: this.elapsedMs,
      runTimeFormatted: formatRunDuration(this.elapsedMs),
      kills: this.player.kills ?? this.kills,
      causeOfDeath: this.pendingDeathCause || 'Daño recibido',
      victory,
      gameMode: this.gameMode,
      sessionKind: this.sessionPolicy.sessionKind,
      isCustomMap: Boolean(this.activeCustomMap),
      mapLabel: this.activeCustomMap?.name,
      characterId: this.player.characterId ?? 'classic',
      skinId: this.selectedSkinId,
      wave: this.survivalWave,
      bestSurvivalWave: this.bestSurvivalWave,
      winnerLabel,
      standings: this.players.length > 1 ? standings : undefined,
    });
  }

  private saveGame(): void {
    try {
      const payload: SavedArcadePayload = {
        seed: this.seed,
        customMap: this.activeCustomMap,
        level: this.level,
        score: this.score,
        kills: this.kills,
        blocksBroken: this.blocksBroken,
        elapsedMs: this.elapsedMs,
        player: {
          characterId: this.player.characterId ?? 'classic',
          maxBombs: this.player.maxBombs,
          bombRange: this.player.bombRange,
          speed: this.player.speed,
          health: this.player.health,
          maxHealth: this.player.maxHealth,
          hasShield: this.player.hasShield,
          mount: this.player.mount,
          pet: this.player.pet
            ? {
                variant: this.player.pet.variant,
                level: this.player.pet.level,
                xp: this.player.pet.xp,
                status: this.player.pet.status,
                mounted: this.player.pet.mounted,
                recoveryTimerMs: this.player.pet.recoveryTimerMs,
              }
            : null,
          capabilities: [...this.player.capabilities],
          visionLevel: this.player.visionLevel,
          activeBombVariant: this.player.activeBombVariant ?? 'classic',
          bombStock: {
            pierce: this.player.bombStock?.pierce ?? 0,
            cryo: this.player.bombStock?.cryo ?? 0,
            cluster: this.player.bombStock?.cluster ?? 0,
            remote: this.player.bombStock?.remote ?? 0,
          },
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

  private spawnFloater(text: string, x: number, y: number, color: string, floorLevel: FloorLevel = 0): void {
    this.floaters.push({
      id: this.nextIdCounter++,
      text,
      floorLevel,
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
      gameMode: this.gameMode,
      cameraMode: this.cameraMode,
      tiles: this.tiles,
      tileRotations: this.tileRotations,
      floorSprites: this.floorSprites,
      floorRotations: this.floorRotations,
      platformOverlays: this.platformOverlays,
      edgeStairs: this.edgeStairs,
      voidMask: this.voidMask,
      platform: null,
      castleLayout: this.castleLayout,
      dirtTiles: this.dirtTiles,
      gridRevision: this.gridRevision,
      mapSalt: this.mapVisualSalt,
      wallTheme: this.wallTheme,
      wallThemes: this.wallThemes,
      floorTheme: this.floorTheme,
      floorThemes: this.floorThemes,
      bombs: this.bombs,
      explosions: this.explosions,
      afterglows: this.afterglows,
      items: this.items,
      enemies: this.enemies,
      boss: this.boss,
      player: this.player,
      players: this.players,
      fallingBlocks: [],
      floaters: this.floaters,
      trampolines: this.trampolines,
      conveyors: this.conveyors,
      traps: this.traps,
      bossTelegraphs: this.bossTelegraphs,
      rails: this.rails,
      minecarts: this.minecarts,
      mapProps: this.activeMapProps,
      propRuntimeStates: this.propRuntimeStates,
      combatDecals: this.combatDecals,
      contextualDecorations: this.contextualDecorations,
      sonarPings: this.sonarPings,
      sonarRevealMs: this.sonarRevealMs,
      shakeTrauma: this.shakeTrauma,
      animTimeMs: this.animTimeMs,
      dtSec,
      quality: this.quality,
    });
  }

  private updateArenaMechanics(dtMs: number, dtSec: number): void {
    // 1. Move standing players and grounded enemies along conveyor belts and cleanly to exit tile center
    if (this.conveyors.length > 0 && this.phase === 'playing') {
      for (const p of this.players) {
        const key = `p:${p.id || 'p1'}`;
        if (p.isDead || p.isDowned || p.isJumping || p.ridingMinecartId) {
          this.conveyorCarryStates.delete(key);
          continue;
        }
        const floorLevel = (p.floorLevel ?? 0) as FloorLevel;
        const floorTiles = this.getTilesForFloorLevel(floorLevel);
        const carryRes = stepConveyorCarryEntity({
          x: p.x,
          y: p.y,
          width: p.width,
          height: p.height,
          floorLevel,
          conveyors: this.conveyors,
          tiles: floorTiles,
          dtSec,
          speedMultiplier: CONVEYOR_ENTITY_SPEED_MULT,
          carryState: this.conveyorCarryStates.get(key) ?? null,
          manualInputDir: this.playerManualInputDirs.get(p.id || 'p1') ?? null,
          canOccupy: (nx, ny) =>
            canOccupyRect(floorTiles, nx, ny, p.width, p.height, {
              insetPx: 2,
              blockedTileKeys: this.hazardBlockedKeys,
              blockedRects:
                floorLevel === 0
                  ? this.terrainBarriers.getNearbyBarrierRects(nx, ny, p.width, p.height, 8)
                  : undefined,
            }),
        });
        if (carryRes.carryState) {
          this.conveyorCarryStates.set(key, carryRes.carryState);
        } else {
          this.conveyorCarryStates.delete(key);
        }
        if (carryRes.moved) {
          p.x = carryRes.x;
          p.y = carryRes.y;
          const fxFloor = floorLevel as 0 | 1;
          const cd = (this.conveyorSparkCooldownMs.get(key) ?? 0) - dtMs;
          if (cd <= 0 && carryRes.onBelt) {
            this.conveyorSparkCooldownMs.set(key, 125);
            this.renderer.spawnStepDustPx(p.x + p.width / 2, p.y + p.height + 2, '#fde047', 2, fxFloor);
          } else {
            this.conveyorSparkCooldownMs.set(key, Math.max(0, cd));
          }
          if (carryRes.finishedExit) {
            this.renderer.spawnStepDustPx(p.x + p.width / 2, p.y + p.height + 2, '#fbbf24', 3, fxFloor);
            this.renderer.spawnRingPx(p.x + p.width / 2, p.y + p.height, '#fbbf24', 22, 0.24, fxFloor);
          }
        }
      }
      for (const e of this.enemies) {
        const key = `e:${e.id}`;
        if (e.dying || e.canFly || e.isJumping) {
          this.conveyorCarryStates.delete(key);
          continue;
        }
        const floorLevel = (e.floorLevel ?? 0) as FloorLevel;
        const floorTiles = this.getTilesForFloorLevel(floorLevel);
        const carryRes = stepConveyorCarryEntity({
          x: e.x,
          y: e.y,
          width: e.width,
          height: e.height,
          floorLevel,
          conveyors: this.conveyors,
          tiles: floorTiles,
          dtSec,
          speedMultiplier: CONVEYOR_ENTITY_SPEED_MULT * 0.8,
          carryState: this.conveyorCarryStates.get(key) ?? null,
          canOccupy: (nx, ny) =>
            canOccupyRect(floorTiles, nx, ny, e.width, e.height, {
              insetPx: 2,
              blockedTileKeys: this.hazardBlockedKeys,
              blockedRects:
                floorLevel === 0
                  ? this.terrainBarriers.getNearbyBarrierRects(nx, ny, e.width, e.height, 8)
                  : undefined,
            }),
        });
        if (carryRes.carryState) {
          this.conveyorCarryStates.set(key, carryRes.carryState);
        } else {
          this.conveyorCarryStates.delete(key);
        }
        if (carryRes.moved) {
          e.x = carryRes.x;
          e.y = carryRes.y;
          if (carryRes.finishedExit) {
            this.renderer.spawnStepDustPx(
              e.x + e.width / 2,
              e.y + e.height + 2,
              '#fbbf24',
              2,
              floorLevel as 0 | 1
            );
          }
        }
      }
    }

    // 2. Telegraphed spike & frost pressure traps
    for (const trap of this.traps) {
      const floorLevel = (trap.floorLevel ?? 0) as FloorLevel;
      const playersOn = this.players.filter(
        (p) =>
          !p.isDead &&
          !p.isDowned &&
          !p.isJumping &&
          !p.ridingMinecartId &&
          areOnSameFloor(p.floorLevel, floorLevel) &&
          Math.floor((p.x + p.width / 2) / TILE_SIZE) === trap.gx &&
          Math.floor((p.y + p.height / 2) / TILE_SIZE) === trap.gy
      );
      const enemiesOn = this.enemies.filter(
        (e) =>
          !e.dying &&
          !e.canFly &&
          !e.isJumping &&
          areOnSameFloor(e.floorLevel, floorLevel) &&
          Math.floor((e.x + e.width / 2) / TILE_SIZE) === trap.gx &&
          Math.floor((e.y + e.height / 2) / TILE_SIZE) === trap.gy
      );
      const bombsOn = this.bombs.filter(
        (b) => b.state === 'IDLE' && areOnSameFloor(b.floorLevel, floorLevel) && b.gx === trap.gx && b.gy === trap.gy
      );
      const hasWeight = playersOn.length > 0 || enemiesOn.length > 0 || bombsOn.length > 0;
      const ev = stepPressureTrap(trap, hasWeight, dtMs);
      if (ev.enteredWarning) {
        audioController.playSfx('click');
      }
      if (ev.triggeredNow) {
        const cx = (trap.gx + 0.5) * TILE_SIZE;
        const cy = (trap.gy + 0.5) * TILE_SIZE;
        if (trap.kind === 'boost') {
          audioController.playTrapBoostSfx();
          this.renderer.spawnRingPx(cx, cy, '#34d399', 46, 0.28, floorLevel);
          this.renderer.spawnBurstPx(cx, cy, '#34d399', 14, 1.05, floorLevel);
          this.spawnFloater('¡IMPULSO!', cx, cy - 16, '#6ee7b7', floorLevel);
          const floorTiles = this.getTilesForFloorLevel(floorLevel);
          const enemyTargets = this.enemies
            .filter((e) => !e.dying && areOnSameFloor(e.floorLevel, floorLevel))
            .map((e) => ({
              x: Math.floor((e.x + e.width / 2) / TILE_SIZE),
              y: Math.floor((e.y + e.height / 2) / TILE_SIZE),
            }));
          for (const b of bombsOn) {
            const ownerPlayer = b.ownerPlayerId ? this.players.find((pl) => pl.id === b.ownerPlayerId) : null;
            const launchDir = pickBoostTrapDirection(floorTiles, trap.gx, trap.gy, ownerPlayer?.dir ?? null, enemyTargets);
            if (launchDir) {
              const vec = directionToVector(launchDir);
              b.state = 'SLIDING';
              b.conveyorCarryDir = null;
              b.vx = vec.dx * TRAP_BOOST_BOMB_SPEED;
              b.vy = vec.dy * TRAP_BOOST_BOMB_SPEED;
              b.passThroughOwners = [];
            }
          }
        } else {
          audioController.playSfx(trap.kind === 'frost' ? 'dash' : 'hurt');
          this.renderer.spawnBurstPx(
            cx,
            cy,
            trap.kind === 'frost' ? '#38bdf8' : '#fb7185',
            12,
            0.95,
            floorLevel
          );
          this.spawnFloater(
            trap.kind === 'frost' ? '¡ESCARCHA!' : '¡PINCHOS!',
            cx,
            cy - 14,
            trap.kind === 'frost' ? '#7dd3fc' : '#fb7185',
            floorLevel
          );
          for (const b of bombsOn) {
            if (trap.kind === 'spikes' && !b.manualTrigger) {
              b.timerMs = Math.min(b.timerMs, TRAP_SPIKE_BOMB_FUSE_MS);
            } else if (trap.kind === 'frost') {
              b.timerMs += TRAP_FROST_BOMB_EXTEND_MS;
              b.fuseTotalMs += TRAP_FROST_BOMB_EXTEND_MS;
            }
          }
        }
      }
      if (trap.phase === 'triggered') {
        const hitSet = (trap.hitEntityIds ??= new Set<string>());
        if (trap.kind === 'spikes') {
          for (const p of playersOn) {
            const key = p.id ?? 'p1';
            if (hitSet.has(key)) continue;
            hitSet.add(key);
            this.damageBomber(p, 'Trampa de pinchos');
          }
          for (const e of enemiesOn) {
            if (hitSet.has(e.id)) continue;
            hitSet.add(e.id);
            this.damageEnemy(e, 1);
          }
        } else if (trap.kind === 'boost') {
          for (const p of playersOn) {
            const key = p.id ?? 'p1';
            if (hitSet.has(key)) continue;
            hitSet.add(key);
            this.applyTempBuffToPlayer(p, {
              id: 'overdrive',
              label: 'IMPULSO',
              color: '#34d399',
              remainingMs: TRAP_BOOST_BUFF_MS,
              durationMs: TRAP_BOOST_BUFF_MS,
            });
            this.renderer.spawnRingPx(p.x + p.width / 2, p.y + p.height + 2, '#34d399', 30, 0.24, floorLevel);
          }
          for (const e of enemiesOn) {
            if (hitSet.has(e.id)) continue;
            hitSet.add(e.id);
            e.stunTimerMs = Math.max(e.stunTimerMs, 650);
          }
        } else {
          for (const e of enemiesOn) {
            if (hitSet.has(e.id)) continue;
            hitSet.add(e.id);
            e.stunTimerMs = Math.max(e.stunTimerMs, TRAP_FROST_STUN_MS);
          }
        }
      }
    }
  }

  private launchBombFromGeyser(bomb: BombEntity, geyser: TrampolineEntity): boolean {
    if (bomb.state === 'CARRIED' || bomb.state === 'THROWN') {
      return false;
    }

    const floorLevel = (bomb.floorLevel ?? 0) as FloorLevel;
    if (!areOnSameFloor(geyser.floorLevel, floorLevel)) return false;
    const floorTiles = this.getTilesForFloorLevel(floorLevel);
    const floorBombs = this.bombs.filter((candidate) => areOnSameFloor(candidate.floorLevel, floorLevel));
    const floorTrampolines = this.trampolines.filter((candidate) => areOnSameFloor(candidate.floorLevel, floorLevel));
    const dest = findGeyserBombRandomLandingTile(
      floorTiles,
      floorBombs,
      floorTrampolines,
      [],
      geyser.gx,
      geyser.gy,
      Math.random,
      this.hazardBlockedKeys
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
    this.geyserLaunchCombo = this.geyserComboTimerMs > 0 ? this.geyserLaunchCombo + 1 : 1;
    this.geyserComboTimerMs = 5000;
    const combo = this.geyserLaunchCombo;
    this.renderer.spawnVentEmbersPx(ventCx, ventCy, 16, true, floorLevel);
    this.renderer.spawnRingPx(ventCx, ventCy, combo >= 2 ? '#fde047' : '#38bdf8', combo >= 2 ? 56 : 42, 0.3, floorLevel);
    this.shakeTrauma = Math.max(this.shakeTrauma, combo >= 2 ? 0.44 : 0.38);

    // Audio & Floater feedback
    audioController.playGeyserLaunchSfx(combo);
    const label = combo >= 2 ? `¡GÉISER x${combo}!` : '¡GÉISER +1!';
    this.spawnFloater(label, ventCx, ventCy - 18, combo >= 2 ? '#fde047' : '#38bdf8', floorLevel);
    if (combo >= 2 && bomb.owner === 'player') {
      const scorer = bomb.ownerPlayerId ? this.players.find((p) => p.id === bomb.ownerPlayerId) : this.player;
      if (scorer) this.addScoreForPlayer(scorer, combo * 25);
    }

    // Launch the bomb high into the air towards random empty grass/dirt floor with +1 range boost
    const dist = Math.hypot(dest.x - geyser.gx, dest.y - geyser.gy);
    bomb.state = 'THROWN';
    bomb.geyserBoosted = true;
    bomb.conveyorCarryDir = null;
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
    bomb.timerMs = bomb.manualTrigger ? Math.max(bomb.timerMs, 4000) : Math.max(bomb.timerMs, 1400);

    return true;
  }

  private updateTrampolines(dtMs: number): void {
    for (const t of this.trampolines) {
      const floorLevel = (t.floorLevel ?? 0) as FloorLevel;
      const floorTiles = this.getTilesForFloorLevel(floorLevel);
      const floorBombs = this.bombs.filter((bomb) => areOnSameFloor(bomb.floorLevel, floorLevel));
      const ventCx = (t.gx + 0.5) * TILE_SIZE;
      const ventCy = (t.gy + 0.55) * TILE_SIZE;

      // Only bombs physically present on this board can activate this geyser.
      const bombOnGeyser = floorBombs.find(
        (b) => b.state !== 'CARRIED' && b.state !== 'THROWN' && b.gx === t.gx && b.gy === t.gy
      );

      const playersOnVent = this.players.filter((bp) => {
        if (bp.isDead || bp.isDowned || bp.isJumping || bp.ridingMinecartId) return false;
        if (!areOnSameFloor(bp.floorLevel, floorLevel)) return false;
        const gx = Math.floor((bp.x + bp.width / 2) / TILE_SIZE);
        const gy = Math.floor((bp.y + bp.height / 2) / TILE_SIZE);
        return gx === t.gx && gy === t.gy;
      });
      let someoneOnIt = playersOnVent.length > 0;

      if (!someoneOnIt) {
        for (const enemy of this.enemies) {
          if (
            enemy.hp <= 0 ||
            enemy.dying ||
            enemy.isJumping ||
            !areOnSameFloor(enemy.floorLevel, floorLevel)
          ) continue;
          const eGx = Math.floor((enemy.x + enemy.width / 2) / TILE_SIZE);
          const eGy = Math.floor((enemy.y + enemy.height / 2) / TILE_SIZE);
          if (eGx === t.gx && eGy === t.gy) {
            someoneOnIt = true;
            break;
          }
        }
      }

      // The boss belongs to the main board and cannot activate secondary-board geysers.
      if (!someoneOnIt && floorLevel === 0 && this.boss && !this.boss.defeated) {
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
          this.renderer.spawnVentEmbersPx(ventCx, ventCy, 5, false, floorLevel);
        } else if (someoneOnIt) {
          t.phase = 'charging';
          t.phaseTimerMs = 620;
          t.sparkCooldownMs = 80;
          t.activeBombId = null;
          this.renderer.spawnVentEmbersPx(ventCx, ventCy, 4, false, floorLevel);
        }
      } else if (t.phase === 'charging') {
        t.phaseTimerMs -= dtMs;
        t.sparkCooldownMs = (t.sparkCooldownMs ?? 0) - dtMs;
        if (t.sparkCooldownMs <= 0) {
          t.sparkCooldownMs = 110;
          this.renderer.spawnVentEmbersPx(ventCx, ventCy, 3, false, floorLevel);
        }

        if (t.activeBombId) {
          const currentBomb = floorBombs.find(
            (b) =>
              b.id === t.activeBombId &&
              b.gx === t.gx &&
              b.gy === t.gy &&
              b.state !== 'CARRIED' &&
              b.state !== 'THROWN'
          );
          if (!currentBomb) {
            t.phase = 'normal';
            t.activeBombId = null;
            t.phaseTimerMs = 0;
            continue;
          }
        }

        if (t.phaseTimerMs <= 0) {
          if (t.activeBombId) {
            const launchBomb = floorBombs.find((b) => b.id === t.activeBombId);
            t.activeBombId = null;
            if (launchBomb) {
              this.launchBombFromGeyser(launchBomb, t);
              continue;
            }
          }

          t.phase = 'launching';
          t.phaseTimerMs = 460;
          t.sparkCooldownMs = 80;
          this.renderer.spawnVentEmbersPx(ventCx, ventCy, 14, true, floorLevel);

          for (const bp of playersOnVent) {
            const dirVec = DIR_VECTOR[bp.dir];
            const dest = findTrampolineLandingTile(
              floorTiles,
              floorBombs,
              t.gx,
              t.gy,
              dirVec.dx,
              dirVec.dy,
              3,
              this.hazardBlockedKeys
            );
            bp.isJumping = true;
            bp.jumpProgress = 0;
            bp.jumpDurationMs = 380;
            bp.jumpStartPx = bp.x;
            bp.jumpStartPy = bp.y;
            bp.jumpTargetPx = dest.x * TILE_SIZE + (TILE_SIZE - bp.width) / 2;
            bp.jumpTargetPy = dest.y * TILE_SIZE + (TILE_SIZE - bp.height) / 2;
            bp.squashX = 0.82;
            bp.squashY = 1.24;
            audioController.playSfx('reward');
            this.shakeTrauma = Math.max(this.shakeTrauma, 0.3);
          }

          for (const enemy of this.enemies) {
            if (
              enemy.hp <= 0 ||
              enemy.dying ||
              enemy.isJumping ||
              !areOnSameFloor(enemy.floorLevel, floorLevel)
            ) continue;
            const eGx = Math.floor((enemy.x + enemy.width / 2) / TILE_SIZE);
            const eGy = Math.floor((enemy.y + enemy.height / 2) / TILE_SIZE);
            if (eGx !== t.gx || eGy !== t.gy) continue;

            const pVec = DIR_VECTOR[enemy.dir];
            const dest = findTrampolineLandingTile(
              floorTiles,
              floorBombs,
              eGx,
              eGy,
              pVec.dx,
              pVec.dy,
              3,
              this.hazardBlockedKeys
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
      } else if (t.phase === 'launching') {
        t.phaseTimerMs -= dtMs;
        t.sparkCooldownMs = (t.sparkCooldownMs ?? 0) - dtMs;
        if (t.sparkCooldownMs <= 0) {
          t.sparkCooldownMs = 95;
          this.renderer.spawnVentEmbersPx(ventCx, ventCy - 8, 3, true, floorLevel);
        }
        if (t.phaseTimerMs <= 0) {
          t.phase = 'normal';
          t.phaseTimerMs = 0;
        }
      }
    }
  }

  public getHudSnapshot(): HudSnapshot {
    const p1Id = this.player.id || 'p1';
    const { activeCount: activePlayerBombs, remoteCount: activeRemoteCount } = countPlayerOwnedBombs(
      this.bombs,
      p1Id
    );
    const effective = getEffectivePlayerStats(this.player);
    const biome =
      this.sessionPolicy.sessionKind === 'adventure'
        ? getWorldBiomeForLevel(this.level)
        : getWorldBiomeByTheme(this.wallTheme);
    const activeMiniBoss = this.enemies.find((e) => e.isMiniBoss && !e.dying);
    const petBonuses = getPetEffectiveBonuses(this.player.pet);
    const vis = getPlayerVisionProfile(this.player.visionLevel, petBonuses.visionTilesBonus);
    const pet = this.player.pet;
    const petDef = pet ? PET_VARIANTS[pet.variant] : null;
    const bombStock = normalizeBombStock(this.player.bombStock);
    const activeBombVariant = this.player.activeBombVariant ?? 'classic';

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
      activeBombVariant,
      bombStock,
      activeRemoteCount,
      mount: this.player.mount,
      pet:
        pet && petDef
          ? {
              variant: pet.variant,
              name: petDef.name,
              shortName: petDef.shortName,
              role: petDef.role,
              abilityName: petDef.abilityName,
              abilityDesc: petDef.abilityDesc,
              color: petDef.bodyColor,
              level: pet.level,
              xp: pet.xp,
              xpToNext: pet.xpToNext,
              status: pet.status,
              mounted: pet.mounted,
              recoverySecondsLeft: Math.ceil(pet.recoveryTimerMs / 1000),
              recoveryPct:
                pet.status === 'injured'
                  ? Math.round((1 - pet.recoveryTimerMs / Math.max(1, pet.recoveryDurationMs)) * 100)
                  : 100,
              dangerAlert: pet.dangerAlert,
            }
          : null,
      canKick: effective.canKick,
      capabilities: [...this.player.capabilities],
      isBossStage: this.currentIsBoss,
      isMiniBossStage: this.currentIsMiniBoss,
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
      miniBoss: activeMiniBoss
        ? {
            name: activeMiniBoss.name,
            theme: activeMiniBoss.variantTheme ?? this.wallTheme,
            isPlayerEcho: Boolean(this.activeDeathEchoSnapshot && isAdventureDeathEchoMode(this.gameMode)),
          }
        : null,
      godMode: this.player.godMode,
      quality: this.quality,
      carryingBomb: Boolean(this.player.carryingBombId),
      cameraMode: this.cameraMode,
      visionLevel: vis.level,
      maxVisionLevel: PLAYER_CAPS.maxVision,
      visionRangeTiles: vis.rangeTiles,
      visionAngleDeg: Math.round(vis.halfAngleDeg * 2),
      gameMode: this.gameMode,
      characterId: this.player.characterId ?? 'classic',
      skinId: this.selectedSkinId,
      wave: this.survivalWave,
      bestSurvivalWave: this.bestSurvivalWave,
      waveCountdownMs: Math.max(0, Math.round(this.waveBreatherMs)),
      matchTimeLeftMs: Math.round(this.matchTimeLeftMs),
      teamScores: { ...this.teamScores },
      teamLives: computeTeamLives(this.players),
      tempBuffs: [...(this.player.tempBuffs ?? [])],
      localP2Enabled: this.localP2Enabled,
      matchPlayers: this.players.map((bp) => ({
        id: bp.id ?? 'p1',
        name: bp.name ?? 'Jugador',
        characterId: bp.characterId ?? 'classic',
        team: bp.team ?? 'none',
        score: Math.round(bp.score ?? 0),
        kills: bp.kills ?? 0,
        lives: bp.livesLeft ?? 1,
        health: bp.health,
        maxHealth: bp.maxHealth,
        downed: Boolean(bp.isDowned),
        eliminated: Boolean(bp.isDead),
        isBot: bp.controlSlot === 'ai',
      })),
      minecart: (() => {
        const activeCart = this.player.ridingMinecartId
          ? this.minecarts.find((c) => c.id === this.player.ridingMinecartId && c.hp > 0)
          : null;
        if (!activeCart) return null;
        return {
          speedKmh: Math.round(activeCart.speedPxPerSec * 0.28),
          hp: activeCart.hp,
          maxHp: activeCart.maxHp,
          isAirborne: activeCart.isAirborne,
          isBraking: activeCart.isBraking,
          elevation: activeCart.elevation,
        };
      })(),
      onRailForMinecartMount: Boolean(this.getRailForMinecartMount(this.player)),
    };
  }

  private emitHud(force: boolean): void {
    const snap = this.getHudSnapshot();
    const petHash = snap.pet
      ? `${snap.pet.variant}:${snap.pet.level}:${snap.pet.xp}:${snap.pet.status}:${snap.pet.mounted ? 1 : 0}:${snap.pet.recoverySecondsLeft}:${snap.pet.dangerAlert ? 1 : 0}`
      : 'none';
    const stockHash = `${snap.activeBombVariant}:${snap.activeRemoteCount}:${snap.bombStock.pierce},${snap.bombStock.cryo},${snap.bombStock.cluster},${snap.bombStock.remote}`;
    const playersHash = snap.matchPlayers
      .map((mp) => `${mp.id}:${mp.score}:${mp.lives}:${mp.health}:${mp.downed ? 1 : 0}:${mp.eliminated ? 1 : 0}`)
      .join(';');
    const buffsHash = snap.tempBuffs.map((tb) => `${tb.id}:${Math.ceil(tb.remainingMs / 1000)}`).join(',');
    const cartHash = snap.minecart
      ? `${snap.minecart.speedKmh}:${snap.minecart.hp}:${snap.minecart.isAirborne ? 1 : 0}:${snap.minecart.isBraking ? 1 : 0}:${snap.minecart.elevation}`
      : `none:${snap.onRailForMinecartMount ? 1 : 0}`;
    const matchSec = Math.ceil(snap.matchTimeLeftMs / 1000);
    const hash = `${snap.phase}|${snap.gameMode}|${snap.level}|${snap.worldIndex}|${snap.score}|${snap.health}|${snap.hasShield}|${Math.floor(snap.dashEnergy / 10)}|${snap.bombsAvailable}/${snap.maxBombs}|${snap.bombRange}|${snap.speed}|${stockHash}|${petHash}|${cartHash}|${snap.capabilities.join(',')}|${snap.boss?.hp ?? -1}|${snap.miniBoss ? `${snap.miniBoss.name}:${snap.miniBoss.isPlayerEcho ? 1 : 0}` : 'none'}|${snap.godMode}|${snap.carryingBomb}|${snap.cameraMode}|${snap.visionLevel}|${snap.characterId}|${snap.skinId ?? 'original'}|${snap.wave}|${snap.bestSurvivalWave ?? 0}|${matchSec}|${snap.teamScores.alpha}-${snap.teamScores.beta}|${playersHash}|${buffsHash}`;
    if (!force && hash === this.lastHudHash) return;
    this.lastHudHash = hash;
    this.callbacks.onHudChange(snap);
  }
}
