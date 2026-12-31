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
  MAP_PROPS_CATALOG,
  autoDecorateMap,
  computeContextualWallDecorations,
  createPropRuntimeStates,
  generateStealthVegetationPatchProps,
  getSolidPropBlockedKeys,
  getStealthVegetationStateAt,
  isStealthVegetationKind,
  pushCombatDecal,
  reactPropsToBlast,
  rustlePropsNearEntity,
  tickPropRuntimeStates,
  type CombatDecal,
  type ContextualWallAttachment,
  type MapProp,
  type PropRuntimeState,
} from '../game/mapProps';
import {
  ABANDONED_STABLE_EGG_POOL,
  ABANDONED_STABLE_LOOT_POOL,
  createStablePropRuntimeStates,
  getAllStableReservedKeys,
  getSolidStablePropKeys,
  isAbandonedLootPropKind,
  reactStablePropsToBlast,
  type StableEstablishment,
  type StablePropKind,
  type StablePropRuntimeState,
} from '../game/stables';
import type { AnyFloorTileKey } from './floorSpriteRegistry';
import {
  isBridgeFloorKey,
  isHazardousFloorKey,
  isLavaSurfaceKey,
  isWaterSurfaceKey,
  type OrthoTileKey,
} from './orthogonalAutotileAtlas';
import { isRealWallDoorway } from '../game/roomDoors';
import { resolveEffectiveFloorTheme } from '../game/floorBiomePalette';
import { CHARACTER_ORDER, getBotRosterExcluding, getCharacterDef } from '../game/characters';
import { ExplosionAfterglow } from '../game/lighting';
import { hasLineOfSight } from '../game/vision';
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
  isDecoyTrapFriendlyToObserver,
  isBombTelegraphVisibleTo,
  isPlayerStillInMatch,
  isSquadDefeated,
  loadSavedMatchRuleset,
  pickSurvivalWaveBuff,
  resolveFfaWinner,
  resolveMatchSessionPolicy,
  resolveModeVitality,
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
  evaluateWallBumpOnMove,
  stepMountTransitionState,
  stepWallBumpState,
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
import { CHARACTER_SKIN_ORDER, getSavedSkinForCharacter, isValidSkinId, saveSkinForCharacter } from '../game/skins';
import {
  BOSS_CONFIG,
  ENEMY_BASE_STATS,
  ENEMY_BEHAVIOR_PARAMS,
  canBossWalkDirect,
  canOccupyRect,
  canOccupyTile,
  doesRectOverlapTile,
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
  findBotSmartExpansionBlock,
  findNearestReachableBlockTarget,
  scoreBotBlockBlastValue,
  shouldBotRetreat,
  BotTargetKind,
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
  buildCollapseRingTiles,
  findSafeCenterTile,
  initMapCollapse,
} from '../game/rules';
import {
  BR_AIRDROP_FALL_MS,
  BR_AIRDROP_INTERVAL_MS,
  BR_BLOCK_DROP_CHANCE,
  BR_BOT_DEFAULT_VISION_TILES,
  BR_BOT_FOG_VISION_TILES,
  BR_BOT_MINECART_COOLDOWN_MS,
  BR_CLASSIC_HEIGHT,
  BR_CLASSIC_WIDTH,
  BR_EVENT_INTERVAL_MS,
  BR_EVENT_ROTATION,
  BR_FRENZY_DURATION_MS,
  BR_METEOR_INTERVAL_MS,
  BR_METEOR_WARNING_MS,
  BR_MOUNT_FLEE_LIFE_MS,
  BR_MOUNT_MAX_HP,
  BR_MOUNT_MAX_RIDE_MS,
  buildClassicBattleRoyaleArena,
  buildEliminationLoot,
  buildSupplyDropRewards,
  carveBattleRoyaleSpawns,
  computeBattleRoyaleStandings,
  computeSafeZoneCompass,
  createBattleRoyaleState,
  getBattleRoyaleSpawnPoints,
  getBattleRoyaleStormDisplayPhase,
  getBrEventMeta,
  getNextSpectatorTargetId,
  getStormEscapeDirection,
  getStormPhaseProgressPct,
  isBotSpottedInStealthBush,
  isPointOutsideSafeCircle,
  isTileInBotStormRisk,
  isTileOutsideSafeCircle,
  pickBotFlankTiles,
  pickRandomSafeZoneCenter,
  pickSafeArenaTile,
  pushKillFeedEntry,
  resolveBattleRoyaleSpawnPoints,
  resolveBattleRoyaleWinner,
  stepBattleRoyaleStorm,
  stepKillFeed,
  toKillFeedSnapshot,
  type BrRuntimeState,
} from '../game/battleRoyale';
import {
  CTF_DEFAULT_TARGET_CAPTURES,
  CTF_RESPAWN_DELAY_MS,
  CTF_RESPAWN_INVINCIBLE_MS,
  applyCtfClassLoadout,
  createInitialCtfState,
  dropPlayerCarriedFlag,
  generateCtfMap,
  getCtfClassDef,
  getPlayerCarriedFlagTeam,
  pickSquadBotCtfClasses,
  resolveCtfBotDirective,
  resolveCtfWinner,
  stepCtfMatchState,
  type CtfBaseLayout,
  type CtfMapLayoutDef,
  type CtfMatchState,
} from '../game/ctf';
import {
  ESCORT_CARAVAN_MAX_HP,
  ESCORT_DEFENDER_FINAL_STRETCH_EXTRA_MS,
  ESCORT_DEFENDER_RESPAWN_DELAY_MS,
  ESCORT_KING_MAX_HP,
  ESCORT_KING_SPEED,
  ESCORT_RESPAWN_DELAY_MS,
  ESCORT_RESPAWN_INVULN_MS,
  ESCORT_RIVAL_HOLD_MAX_MS,
  ESCORT_RIVAL_THROW_STUN_MS,
  ESCORT_RIVAL_THROW_TILES,
  ESCORT_TRANSITION_MS,
  applyDamageToEscortCaravan,
  applyEscortBombHitToHaystack,
  computeEscortWarScore,
  createEmptyEscortWarStat,
  createEscortCaravan,
  generateEscortActMap,
  getEscortActDef,
  getEscortCaravanSolidRect,
  getEscortHaystackBlockedKeySet,
  pickEscortRespawnTile,
  resolveEscortAct4Outcome,
  resolveEscortSquadDirectives,
  selectEscortKing,
  stepEscortCaravan,
  stepEscortCheckpointSwitch,
  stepEscortHaystacks,
  type EscortActLayout,
  type EscortBotDirective,
  type EscortWarStatEntry,
} from '../game/escort';
import {
  INFECTION_AWARENESS_BROADCAST_TILES,
  INFECTION_BOMB_FUSE_MS,
  INFECTION_BOMB_SOUND_HEARING_TILES,
  INFECTION_BUSH_BUMP_REVEAL_TILES,
  INFECTION_CONTAGION_HEARING_TILES,
  INFECTION_HEARING_RADIUS_TILES,
  INFECTION_INFECTED_SPEED,
  INFECTION_INFECTED_VEG_FORWARD_TILES,
  INFECTION_INFECTED_VISION_RANGE_TILES,
  INFECTION_INVESTIGATE_HOLD_MS,
  INFECTION_KNOCKDOWN_DURATION_MS,
  INFECTION_KNOCKDOWN_IMMUNE_MS,
  INFECTION_MAP_HEIGHT,
  INFECTION_MAP_WIDTH,
  INFECTION_SURVIVOR_BOMBS,
  INFECTION_SURVIVOR_RANGE,
  INFECTION_SURVIVOR_SPEED,
  INFECTION_SURVIVOR_VISION_RANGE_TILES,
  INFECTION_TRANSFORM_IMMUNE_MS,
  INFECTION_VEG_ALERT_HEARING_TILES,
  INFECTION_VEG_MAX_COVERAGE_RATIO,
  assessSurvivorDangerAndEscape,
  buildInfectionGreenArena,
  canPlaceBombInInfection,
  computeInfectedInterceptTile,
  computeInfectedVegForwardVisor,
  computeInfectionStandings,
  computeMultiThreatDistanceField,
  computeVegetationCoverage,
  createInfectionState,
  estimateApproximateRustleTarget,
  findBfsNextStepForInfection,
  findBfsToBreakableBlock,
  findInfectedVisibleTarget,
  findNearestRustleAlert,
  findNearestSoundAlert,
  findPredictiveSafeFleeDirection,
  findSafeFleeDirectionForInfection,
  getVegetationSpreadIntervalMs,
  hasSafeBombEscapeFromTile,
  isInfectionContactValid,
  isPointInInfectedForwardCone,
  pickCureBoxFromTiles,
  pickVegetationSpreadTiles,
  pushRustleAlert,
  pushSoundAlert,
  resolveInfectionPhase,
  selectInfectedExploreGoal,
  selectReachableInfectionGoal,
  shouldSurvivorHoldBushStealth,
  stepRustleAlerts,
  stepSoundAlerts,
  stepSurvivorVegetationAlert,
  updateTrackedInfectedThreats,
  type InfectionBotMoveMemory,
  type InfectionBotTask,
  type InfectionMatchState,
  type TrackedInfectedThreat,
} from '../game/infection';
import {
  DEFAULT_HOT_POTATO_CONFIG,
  HOT_POTATO_BASE_SPEED,
  HOT_POTATO_BLAST_RANGE_TILES,
  HOT_POTATO_CARRIER_SPEED,
  HOT_POTATO_LOCKOUT_MS,
  HOT_POTATO_MAP_HEIGHT,
  HOT_POTATO_MAP_WIDTH,
  HOT_POTATO_ROUND_BREAK_MS,
  HOT_POTATO_THROW_TILES,
  applyHotPotatoTransfer,
  buildHotPotatoArena,
  computeHotPotatoBlastCells,
  computeHotPotatoStandings,
  computeHotPotatoThrowTrajectory,
  createInitialHotPotatoState,
  decideHotPotatoBotAction,
  findHotPotatoBlastRangeHit,
  findHotPotatoFlightHit,
  getHotPotatoMapDef,
  getHotPotatoRoundFuseMs,
  loadSavedHotPotatoConfig,
  normalizeHotPotatoConfig,
  resetHotPotatoBombForCarriedState,
  resolveHotPotatoMapId,
  resolveHotPotatoOutcome,
  type HotPotatoConcreteMapId,
  type HotPotatoConfig,
  type HotPotatoMatchState,
} from '../game/hotPotato';
import {
  DEFAULT_MAGE_SPELL_KIND,
  MAGE_DEATH_ANIM_MS,
  MAGE_RECOIL_ANIM_MS,
  MAGE_SPELL_KINDS,
  computeMageCastDir,
  computeMageVariableCooldownMs,
  findPairedSwapPortal,
  getPeriodicTrapStartTimerMs,
  getTrapDangerSet,
  getTrapMetaSafe,
  getTrapProjectileDangerSet,
  getTrapRadiusPx,
  isDeployablePressureTrapKind,
  isInsideLocalFogTrap,
  isInsideSilenceField,
  isTrapAlliedToMonsters,
  isValidPressureTrapKind,
  pickDecoyDisguise,
  pickMageRandomCastTile,
  pickRiftDestinationTile,
  resolveCardinalBombAttractionStep,
  resolveGravityWellForce,
  resolveIceSlideBombDir,
  resolveMageSpellKind,
  resolveTurntableBombDir,
  resolveTurntableDir,
  shouldBotDeployEquippedTrap,
  stepDecoyCloneMotion,
  stepSpellMageMotion,
  stepTrapProjectile,
} from '../game/trapCatalog';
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
  createFreeMountFromPet,
  createPetState,
  getPetEffectiveBonuses,
  handlePetDamageAbsorption,
  petVariantToPowerupId,
  stepPetRecovery,
  togglePetMountedStance,
} from '../game/pets';
import { stepFreeMountMovement, stepPetFollowMovement } from '../game/petMovement';
import { decideBotMountStance, decideBotPetAbility, pickBestFreeMountTarget } from '../game/botMountAi';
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
  CtfClassId,
  CtfMapLayoutId,
  Direction,
  EnemyEntity,
  ExplosionCell,
  ExplosionEntity,
  FloatingText,
  FloorLevel,
  GameModeId,
  GamePhase,
  GameSummary,
  GridPoint,
  HudSnapshot,
  ItemPickup,
  MapCollapseState,
  MinecartEntity,
  MountId,
  PetState,
  PetStatus,
  PetVariantId,
  PlayerControlSlot,
  PlayerState,
  PowerupId,
  PressureTrap,
  EscortActNumber,
  EscortCaravanState,
  EscortKingState,
  EscortPhase,
  EscortTeamId,
  QualityLevel,
  RailSegment,
  SonarPing,
  TILE_SIZE,
  TeamId,
  TempBuffId,
  TileType,
  TrampolineEntity,
  TrapProjectileEntity,
  WallThemeId,
} from '../game/types';
import { areOnSameFloor } from '../game/platforms';
import {
  applyDamageToMinecart,
  buildRailMap,
  buildCustomMinecartTrackNetwork,
  findNearestCallableRail,
  generateMinecartTrackNetwork,
  getBotMinecartInput,
  getMinecartObstacleTileKeys,
  getMinecartRamComboBonus,
  mountMinecartOnRail,
  railKey,
  resolveMinecartEnemyImpact,
  resolveMinecartVsMinecartCrash,
  shouldBotBoardMinecart,
  stepMinecartMovement,
} from '../game/minecart';
import { audioController, computeSpatialAudioParams, type SpatialAudioOptions } from './audioController';
import { CanvasGameRenderer } from './CanvasGameRenderer';
import { getDestructibleParticleColor } from './sprites2d';
import { createPlayerActionAnim, stepPlayerActionAnim } from './spriteManifest';
import {
  computeAccessibleTileMask,
  computeObserverTileKey,
  computePlayerVisibilityAlpha,
  directionToAngle,
  getBossVisionProfile,
  getEnemyVisionProfile,
  getPlayerVisionProfile,
  isRectVisibleInCone,
  isTileMaskAccessible,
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
    livesLeft?: number;
    maxLives?: number;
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
  private solidPropBlockedKeys = new Set<string>();
  private activeStables: StableEstablishment[] = [];
  private stablePropStates = new Map<string, StablePropRuntimeState>();
  private stableMounts: PetState[] = [];
  private stableMountIdleState = new WeakMap<
    PetState,
    { homeX: number; homeY: number; homeDir: Direction; timerMs: number; phase: 'rest' | 'pace'; stepSign: -1 | 1 }
  >();
  private combatDecals: CombatDecal[] = [];
  private contextualDecorations: ContextualWallAttachment[] = [];

  private solidPropRevision = 0;

  private rebuildSolidPropBlockedKeys(): void {
    const merged = getSolidPropBlockedKeys(this.propRuntimeStates);
    for (const k of getSolidStablePropKeys(this.stablePropStates)) {
      merged.add(k);
    }
    if (this.gameMode === 'escort4v4' && this.escortLayout?.haystacks?.length) {
      for (const k of getEscortHaystackBlockedKeySet(this.escortLayout.haystacks)) {
        merged.add(k);
      }
    }
    this.solidPropBlockedKeys = merged;
    this.solidPropRevision += 1;
  }

  private getFloor0SolidPropKeys(floorLevel: FloorLevel = 0): ReadonlySet<string> | undefined {
    return floorLevel === 0 && this.solidPropBlockedKeys.size > 0
      ? this.solidPropBlockedKeys
      : undefined;
  }

  private getBlockedKeysWithSolidProps(
    base: ReadonlySet<string>,
    floorLevel: FloorLevel = 0
  ): ReadonlySet<string> {
    if (floorLevel !== 0 || this.solidPropBlockedKeys.size === 0) return base;
    if (base.size === 0) return this.solidPropBlockedKeys;
    const merged = new Set(base);
    for (const k of this.solidPropBlockedKeys) merged.add(k);
    return merged;
  }
  private activeRuleset: MatchRulesetConfig | null = null;
  private lastConfiguredRuleset: MatchRulesetConfig | null = null;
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
   */
  private brState: BrRuntimeState | null = null;
  private brCollapse: MapCollapseState = initMapCollapse(false);
  private brLooseMounts: PetState[] = [];
  private lastBrCountdownSec = -1;
  private ctfClassId: CtfClassId = 'tactician';
  private ctfMapId: CtfMapLayoutId = 'auto';
  private ctfTargetCaptures: number = CTF_DEFAULT_TARGET_CAPTURES;
  private ctfBases: CtfBaseLayout | null = null;
  private ctfState: CtfMatchState | null = null;
  private activeCtfLayout: CtfMapLayoutDef | null = null;
  private infectionState: InfectionMatchState | null = null;
  private hotPotatoState: HotPotatoMatchState | null = null;
  private hotPotatoSpawns: Array<{ x: number; y: number }> = [];
  private hotPotatoConfig: HotPotatoConfig = loadSavedHotPotatoConfig();
  private hotPotatoResolvedMapId: HotPotatoConcreteMapId = 'classic';
  private escortPlayerTeam: EscortTeamId = 'alpha';
  private escortAct: EscortActNumber = 1;
  private escortPhase: EscortPhase = 'playing';
  private escortActTimerMs = 0;
  private escortActElapsedMs = 0;
  private escortTransitionTimerMs = 0;
  private escortTransitionTitle = '';
  private escortTransitionSubtitle = '';
  private escortLayout: EscortActLayout | null = null;
  private escortCaravan: EscortCaravanState | null = null;
  private escortCaravanHpCarry = ESCORT_CARAVAN_MAX_HP;
  private escortCaravanWearCarry = 0;
  private escortKing: EscortKingState | null = null;
  private escortKingDiscovered = false;
  private escortWarStats: Record<string, EscortWarStatEntry> = {};
  private escortBotDirectives = new Map<string, EscortBotDirective>();
  private escortAct4Scores: { alpha: number; beta: number } = { alpha: 0, beta: 0 };
  private escortSavedUpgrades = new Map<
    string,
    {
      maxBombs: number;
      bombRange: number;
      speed: number;
      hasShield: boolean;
      visionLevel: number;
      capabilities: CapabilityId[];
    }
  >();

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
  private trapProjectiles: TrapProjectileEntity[] = [];
  private roomDoors = new Set<string>();
  private bushRustleAlertCooldownMs = new Map<string, number>();
  private mechanicToggles = {
    skullsEnabled: true,
    itemBurnEnabled: true,
    rubberBombsEnabled: false,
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
  private playerMoveMomentum = new Map<string, number>();
  private playerLastMoveDir = new Map<string, Direction | null>();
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
  private cachedBombCellsMap = new Map<string, readonly { gx: number; gy: number }[]>();
  private cachedBombCellsRevKey = '';
  private tickStaticDangerCache = new Map<string, Set<string>>();

  private hitstopMs = 0;
  private slowMoTimerMs = 0;
  private slowMoScale = 1;
  private geyserLaunchCombo = 0;
  private geyserComboTimerMs = 0;
  private shakeTrauma = 0;

  private getViewPlayer(): PlayerState {
    const snap =
      typeof this.renderer.getSpatialRenderSnapshot === 'function'
        ? this.renderer.getSpatialRenderSnapshot()
        : null;
    if (snap?.viewPlayerId) {
      const found = this.players.find((p) => p.id === snap.viewPlayerId);
      if (found) return found;
    }
    return this.player;
  }

  private resolveWorldFeedback(
    wx: number,
    wy: number,
    floorLevel: FloorLevel = 0,
    opts?: { requireStrictVisor?: boolean; maxRadiusPx?: number }
  ): { visible: boolean; audio: SpatialAudioOptions } {
    const snap =
      typeof this.renderer.getSpatialRenderSnapshot === 'function'
        ? this.renderer.getSpatialRenderSnapshot()
        : null;

    const listenerFloor: FloorLevel = snap
      ? snap.listenerFloor
      : ((this.player.floorLevel ?? 0) as FloorLevel);
    if ((floorLevel ?? 0) !== listenerFloor) {
      return { visible: false, audio: { gainScale: 0, pan: 0 } };
    }

    const listenerX = snap ? snap.listenerX : this.player.x + this.player.width / 2;
    const listenerY = snap ? snap.listenerY : this.player.y + this.player.height / 2;
    const camBounds = snap?.camBounds ?? null;
    const maxRadiusPx =
      opts?.maxRadiusPx ??
      (camBounds
        ? Math.min(
            620,
            Math.max(420, Math.hypot(camBounds.maxX - camBounds.minX, camBounds.maxY - camBounds.minY) * 0.54)
          )
        : 500);

    const spatial = computeSpatialAudioParams({
      sourceX: wx,
      sourceY: wy,
      listenerX,
      listenerY,
      viewportBounds: camBounds,
      maxRadiusPx,
    });
    if (!spatial.audible) {
      return { visible: false, audio: { gainScale: 0, pan: 0 } };
    }

    if (snap?.isPlayingVision) {
      const gx = Math.floor(wx / TILE_SIZE);
      const gy = Math.floor(wy / TILE_SIZE);
      if (snap.accessMask && snap.gridW > 0 && snap.gridH > 0) {
        if (!isTileMaskAccessible(snap.accessMask, snap.gridW, snap.gridH, gx, gy)) {
          return { visible: false, audio: { gainScale: 0, pan: 0 } };
        }
      }
      if ((snap.strictFog || opts?.requireStrictVisor) && snap.tiles && snap.observers.length > 0) {
        const alpha = computePlayerVisibilityAlpha({
          tiles: snap.tiles as TileType[][],
          observers: snap.observers,
          rx: wx - 10,
          ry: wy - 10,
          rw: 20,
          rh: 20,
        });
        if (alpha <= 0.08) {
          return { visible: false, audio: { gainScale: 0, pan: 0 } };
        }
      }
    }

    return {
      visible: true,
      audio: { gainScale: spatial.gainScale, pan: spatial.pan },
    };
  }

  private resolveBombFeedback(
    bomb: Pick<BombEntity, 'px' | 'py' | 'gx' | 'gy' | 'floorLevel' | 'owner' | 'ownerPlayerId' | 'ownerTeam'>
  ): { visible: boolean; audio: SpatialAudioOptions } {
    const viewPlayer = this.getViewPlayer();
    const isOwnOrAlly = isBombTelegraphVisibleTo(this.gameMode, viewPlayer, bomb);
    const requireStrictVisor = this.gameMode === 'battleroyale' && !isOwnOrAlly;
    return this.resolveWorldFeedback(bomb.px, bomb.py, (bomb.floorLevel ?? 0) as FloorLevel, {
      requireStrictVisor,
    });
  }

  private resolveExplosionFeedback(
    cells: ReadonlyArray<{ gx: number; gy: number }>,
    originX: number,
    originY: number,
    floorLevel: FloorLevel = 0,
    bomb?: Pick<BombEntity, 'owner' | 'ownerPlayerId' | 'ownerTeam'>
  ): { visible: boolean; audio: SpatialAudioOptions; bestX: number; bestY: number } {
    const viewPlayer = this.getViewPlayer();
    const isOwnOrAlly = bomb ? isBombTelegraphVisibleTo(this.gameMode, viewPlayer, bomb) : true;
    const requireStrictVisor = this.gameMode === 'battleroyale' && !isOwnOrAlly;

    let best = this.resolveWorldFeedback(originX, originY, floorLevel, { requireStrictVisor });
    let bestGain = best.visible ? (best.audio.gainScale ?? 0) : -1;
    let bestX = originX;
    let bestY = originY;

    for (let i = 0; i < cells.length; i++) {
      const c = cells[i];
      const cx = (c.gx + 0.5) * TILE_SIZE;
      const cy = (c.gy + 0.5) * TILE_SIZE;
      const fb = this.resolveWorldFeedback(cx, cy, floorLevel, { requireStrictVisor });
      if (fb.visible && (fb.audio.gainScale ?? 0) > bestGain) {
        best = fb;
        bestGain = fb.audio.gainScale ?? 0;
        bestX = cx;
        bestY = cy;
      }
    }

    if (bestGain < 0) {
      return { visible: false, audio: { gainScale: 0, pan: 0 }, bestX: originX, bestY: originY };
    }
    return { visible: true, audio: best.audio, bestX, bestY };
  }

  private isWorldPointVisibleForFx(
    wx: number,
    wy: number,
    floorLevel: FloorLevel = 0,
    marginPx = 72
  ): boolean {
    const snap =
      typeof this.renderer.getSpatialRenderSnapshot === 'function'
        ? this.renderer.getSpatialRenderSnapshot()
        : null;
    if (!snap) return true;
    if ((floorLevel ?? 0) !== snap.listenerFloor) return false;
    const b = snap.camBounds;
    if (
      wx < b.minX - marginPx ||
      wx > b.maxX + marginPx ||
      wy < b.minY - marginPx ||
      wy > b.maxY + marginPx
    ) {
      return false;
    }
    if (snap.isPlayingVision && snap.strictFog && snap.tiles && snap.observers.length > 0) {
      const alpha = computePlayerVisibilityAlpha({
        tiles: snap.tiles as TileType[][],
        observers: snap.observers,
        rx: wx - 12,
        ry: wy - 12,
        rw: 24,
        rh: 24,
      });
      if (alpha <= 0.05) return false;
    }
    return true;
  }

  private playWorldSfx(
    name: Parameters<typeof audioController.playSfx>[0],
    wx: number,
    wy: number,
    floorLevel: FloorLevel = 0,
    opts?: { requireStrictVisor?: boolean; maxRadiusPx?: number }
  ): void {
    const fb = this.resolveWorldFeedback(wx, wy, floorLevel, opts);
    if (fb.visible) {
      audioController.playSfx(name, fb.audio);
    }
  }

  private addWorldShake(
    amount: number,
    wx: number,
    wy: number,
    floorLevel: FloorLevel = 0,
    maxCap = 1,
    isSetFloor = false
  ): void {
    const fb = this.resolveWorldFeedback(wx, wy, floorLevel);
    if (!fb.visible) return;
    const scaled = amount * (fb.audio.gainScale ?? 1);
    if (scaled <= 0.01) return;
    this.shakeTrauma = isSetFloor
      ? Math.max(this.shakeTrauma, Math.min(maxCap, scaled))
      : Math.min(maxCap, this.shakeTrauma + scaled);
  }

  private applyWorldHitstop(
    ms: number,
    wx: number,
    wy: number,
    floorLevel: FloorLevel = 0,
    minGain = 0.18
  ): void {
    const fb = this.resolveWorldFeedback(wx, wy, floorLevel);
    if (!fb.visible || (fb.audio.gainScale ?? 0) < minGain) return;
    this.hitstopMs = Math.max(this.hitstopMs, ms);
  }

  private emitWorldBurstPx(
    wx: number,
    wy: number,
    color: string,
    count = 10,
    speedScale = 1,
    floorLevel: 0 | 1 = 0
  ): void {
    if (!this.isWorldPointVisibleForFx(wx, wy, floorLevel, 72)) return;
    this.renderer.spawnBurstPx(wx, wy, color, count, speedScale, floorLevel);
  }

  private emitWorldRingPx(
    wx: number,
    wy: number,
    color: string,
    maxRadius = 42,
    durationSec = 0.3,
    floorLevel: 0 | 1 = 0
  ): void {
    if (!this.isWorldPointVisibleForFx(wx, wy, floorLevel, maxRadius + 36)) return;
    this.renderer.spawnRingPx(wx, wy, color, maxRadius, durationSec, floorLevel);
  }

  private emitWorldBlockSmashFx(
    wx: number,
    wy: number,
    blockColor: string,
    accentColor = '#f59e0b',
    floorLevel: 0 | 1 = 0
  ): void {
    if (!this.isWorldPointVisibleForFx(wx, wy, floorLevel, 72)) return;
    this.renderer.spawnBlockSmashFx(wx, wy, blockColor, accentColor, floorLevel);
  }

  private emitWorldVentEmbersPx(
    wx: number,
    wy: number,
    count = 4,
    boost = false,
    floorLevel: 0 | 1 = 0
  ): void {
    if (!this.isWorldPointVisibleForFx(wx, wy, floorLevel, 64)) return;
    this.renderer.spawnVentEmbersPx(wx, wy, count, boost, floorLevel);
  }

  private getCachedBombExplosionCells(
    floorLevel: FloorLevel,
    b: Pick<BombEntity, 'gx' | 'gy' | 'range' | 'variant'>
  ): readonly { gx: number; gy: number }[] {
    const revKey = `${this.gridRevision}|${this.solidPropRevision}`;
    if (this.cachedBombCellsRevKey !== revKey) {
      this.cachedBombCellsMap.clear();
      this.cachedBombCellsRevKey = revKey;
    }
    const variant = b.variant ?? 'classic';
    const key = `${floorLevel}|${b.gx},${b.gy}|${b.range}|${variant}`;
    let cells = this.cachedBombCellsMap.get(key);
    if (!cells) {
      cells = computeBombExplosionCells(
        this.getTilesForFloorLevel(floorLevel),
        b.gx,
        b.gy,
        b.range,
        variant,
        { solidPropKeys: this.getFloor0SolidPropKeys(floorLevel) }
      );
      this.cachedBombCellsMap.set(key, cells);
    }
    return cells;
  }

  private readonly HOLD_TO_RELEASE_MOUNT_MS = 480;
  private keysPressed = new Set<string>();
  private keyEHoldActive = false;
  private keyEHoldMs = 0;
  private keyEReleaseTriggered = false;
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
    startingLives = 1,
    skinOverride?: CharacterSkinId
  ): PlayerState {
    const charDef = getCharacterDef(characterId);
    const st = charDef.stats;
    const isBr = this.gameMode === 'battleroyale';
    const isCtf = this.gameMode === 'ctf4v4';
    const isInfection = this.gameMode === 'infection';
    const isHotPotato = this.gameMode === 'hotpotato';
    const vitality = resolveModeVitality(this.gameMode, startingLives);
    const isSingleHitMode = vitality.maxHealth === 1;
    const stock = createInitialBombStock();
    let activeBombVariant: BombVariantId = 'classic';
    if (!isBr && !isCtf && !isInfection && !isHotPotato && st.startingSpecialBomb) {
      stock[st.startingSpecialBomb.variant] = st.startingSpecialBomb.bonusAmmo;
      activeBombVariant = st.startingSpecialBomb.variant;
    }

    return {
      id,
      name: displayName ?? charDef.name,
      characterId,
      skinId: controlSlot === 'local1' ? this.selectedSkinId : (skinOverride ?? 'original'),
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
      speed: isInfection
        ? INFECTION_SURVIVOR_SPEED
        : isHotPotato
          ? HOT_POTATO_BASE_SPEED
          : isBr
            ? 2.85
            : this.activeRuleset
              ? +(st.speed * this.activeRuleset.startingSpeedMult).toFixed(2)
              : st.speed,
      maxBombs: isInfection
        ? INFECTION_SURVIVOR_BOMBS
        : isHotPotato
          ? 0
          : isBr
            ? 1
            : this.activeRuleset
              ? Math.max(st.maxBombs, this.activeRuleset.startingBombs)
              : st.maxBombs,
      bombRange: isInfection
        ? INFECTION_SURVIVOR_RANGE
        : isHotPotato
          ? this.hotPotatoConfig.blastRange
          : isBr
            ? 1
            : this.activeRuleset
              ? Math.max(st.bombRange, this.activeRuleset.startingRange)
              : st.bombRange,
      health: vitality.health,
      maxHealth: vitality.maxHealth,
      hasShield: isSingleHitMode || isInfection || isHotPotato ? false : st.startsWithShield,
      mount: null,
      pet: null,
      capabilities: isHotPotato ? ['THROW'] : [],
      dashEnergy: isInfection ? 0 : 100,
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
      wallBump: null,
      wallBumpLockedDir: null,
      wallBumpCooldownMs: 0,
      godMode: false,
      visionLevel: isBr || isInfection ? 0 : st.visionLevel,
      visionAngle: directionToAngle('down'),
      activeBombVariant,
      bombStock: stock,
      ridingMinecartId: null,
      score: 0,
      kills: 0,
      deaths: 0,
      livesLeft: vitality.startingLives,
      maxLives: vitality.maxLives,
      isDead: false,
      isDowned: false,
      reviveProgressMs: 0,
      respawnTimerMs: 0,
      ctfCaptures: 0,
      ctfReturns: 0,
      botCooldownMs: 320,
      botMinecartCooldownMs: 0,
      tempBuffs: [],
      equippedTrapKind: isCtf ? charDef.signatureTrap : undefined,
      equippedTrapCharges: isCtf ? 1 : 0,
      equippedTrapMaxCharges: isCtf ? 1 : 0,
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
    ctfClassId: CtfClassId;
    ctfTargetCaptures: number;
    escortPlayerTeam: EscortTeamId;
  } {
    return {
      gameMode: this.gameMode,
      characterId: this.selectedCharacterId,
      skinId: this.selectedSkinId,
      localP2: this.localP2Enabled,
      localP2CharacterId: this.localP2CharacterId,
      ctfClassId: this.ctfClassId,
      ctfTargetCaptures: this.ctfTargetCaptures,
      escortPlayerTeam: this.escortPlayerTeam,
    };
  }

  public setMatchConfig(cfg: {
    gameMode?: GameModeId;
    characterId?: CharacterId;
    skinId?: CharacterSkinId;
    localP2?: boolean;
    localP2CharacterId?: CharacterId;
    ctfClassId?: CtfClassId;
    ctfMapId?: CtfMapLayoutId;
    ctfTargetCaptures?: number;
    escortPlayerTeam?: EscortTeamId;
    hotPotatoConfig?: Partial<HotPotatoConfig>;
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
    if (cfg.ctfClassId) {
      this.ctfClassId = cfg.ctfClassId;
    }
    if (cfg.ctfMapId) {
      this.ctfMapId = cfg.ctfMapId;
    }
    if (typeof cfg.ctfTargetCaptures === 'number' && Number.isFinite(cfg.ctfTargetCaptures)) {
      this.ctfTargetCaptures = Math.max(1, Math.min(9, Math.round(cfg.ctfTargetCaptures)));
    }
    if (cfg.escortPlayerTeam === 'alpha' || cfg.escortPlayerTeam === 'beta') {
      this.escortPlayerTeam = cfg.escortPlayerTeam;
    }
    if (cfg.hotPotatoConfig) {
      this.hotPotatoConfig = normalizeHotPotatoConfig({
        ...this.hotPotatoConfig,
        ...cfg.hotPotatoConfig,
      });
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
    this.solidPropBlockedKeys = new Set();
    this.activeStables = [];
    this.stablePropStates = new Map();
    this.stableMounts = [];
    this.combatDecals = [];
    this.contextualDecorations = [];
    this.activeRuleset = null;
    this.ctfBases = null;
    this.ctfState = null;
    this.activeCtfLayout = null;
    this.escortLayout = null;
    this.escortCaravan = null;
    this.escortKing = null;
    this.escortPhase = 'playing';
    this.escortBotDirectives.clear();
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
          ctfClassId?: CtfClassId;
          ctfMapId?: CtfMapLayoutId;
          ctfTargetCaptures?: number;
          escortPlayerTeam?: EscortTeamId;
          initialEscortAct?: EscortActNumber;
          hotPotatoConfig?: Partial<HotPotatoConfig>;
        }
  ): void {
    this.clearAllInputs();

    const opts = typeof optionsOrLevel === 'number' ? { initialLevel: optionsOrLevel } : (optionsOrLevel ?? {});
    const startLv = Math.max(1, Math.floor(opts.initialLevel ?? 1));
    if (opts.arenaPresetId) this.arenaPresetId = opts.arenaPresetId;
    if (opts.arenaBiomeChoice) this.arenaBiomeChoice = opts.arenaBiomeChoice;
    if (opts.ctfClassId) this.ctfClassId = opts.ctfClassId;
    if (opts.ctfMapId) this.ctfMapId = opts.ctfMapId;
    if (typeof opts.ctfTargetCaptures === 'number' && Number.isFinite(opts.ctfTargetCaptures)) {
      this.ctfTargetCaptures = Math.max(1, Math.min(9, Math.round(opts.ctfTargetCaptures)));
    }
    if (opts.escortPlayerTeam === 'alpha' || opts.escortPlayerTeam === 'beta') {
      this.escortPlayerTeam = opts.escortPlayerTeam;
    }
    if (opts.hotPotatoConfig) {
      this.hotPotatoConfig = normalizeHotPotatoConfig({
        ...this.hotPotatoConfig,
        ...opts.hotPotatoConfig,
      });
    } else if (opts.gameMode === 'hotpotato') {
      this.hotPotatoConfig = loadSavedHotPotatoConfig();
    }
    if (opts.gameMode) this.gameMode = opts.gameMode;
    const isCtfMode = this.gameMode === 'ctf4v4';
    const isEscortMode = this.gameMode === 'escort4v4';
    const isInfectionMode = this.gameMode === 'infection';
    const isHotPotatoMode = this.gameMode === 'hotpotato';
    const isSquadClassMode = isCtfMode || isEscortMode;
    const isFixedPureMode = isSquadClassMode || isInfectionMode || isHotPotatoMode;
    const requestedCustom =
      isFixedPureMode
        ? undefined
        : opts.customMap ??
          (this.arenaPresetId === 'saved_custom' ? getSavedArenaCustomMap() ?? undefined : undefined);
    this.activeCustomMap = requestedCustom ? normalizeCustomMapData(requestedCustom) : null;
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
    const isPvpMode =
      this.gameMode === 'ffa' ||
      this.gameMode === 'teams2v2' ||
      this.gameMode === 'battleroyale';
    const rawRuleset =
      isFixedPureMode
        ? null
        : opts.ruleset ??
          this.activeCustomMap?.defaultRules ??
          this.lastConfiguredRuleset ??
          loadSavedMatchRuleset(this.gameMode);
    const normalizedRules = rawRuleset ? normalizeMatchRuleset(rawRuleset) : null;
    if (!isFixedPureMode && opts.ruleset && normalizedRules) {
      this.lastConfiguredRuleset = normalizedRules;
    }
    this.activeRuleset = isPvpMode && normalizedRules ? normalizedRules : null;
    this.mechanicToggles =
      isInfectionMode
        ? {
            skullsEnabled: true,
            itemBurnEnabled: false,
            rubberBombsEnabled: false,
            lineBombEnabled: false,
          }
        : isCtfMode || isEscortMode || isHotPotatoMode
          ? {
              skullsEnabled: false,
              itemBurnEnabled: false,
              rubberBombsEnabled: false,
              lineBombEnabled: false,
            }
          : {
              skullsEnabled: normalizedRules ? normalizedRules.skullsEnabled !== false : true,
              itemBurnEnabled: normalizedRules ? normalizedRules.itemBurnEnabled !== false : true,
              rubberBombsEnabled: normalizedRules ? normalizedRules.rubberBombsEnabled === true : false,
              lineBombEnabled: normalizedRules ? normalizedRules.lineBombEnabled !== false : true,
            };

    const effectiveLives =
      isSquadClassMode
        ? 99
        : this.gameMode === 'battleroyale' || isInfectionMode || isHotPotatoMode
          ? 1
          : this.activeRuleset
            ? this.activeRuleset.startingLives
            : modeDef.startingLives;
    const effectiveDurationMs =
      isFixedPureMode || this.gameMode === 'battleroyale'
        ? 0
        : this.activeRuleset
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
    this.brState = null;
    this.brCollapse = initMapCollapse(false);
    this.brLooseMounts = [];
    this.ctfBases = null;
    this.ctfState = null;
    this.activeCtfLayout = null;
    this.infectionState = null;
    this.hotPotatoState = null;
    this.hotPotatoSpawns = [];
    const startEscortAct: EscortActNumber =
      isEscortMode && opts.initialEscortAct && opts.initialEscortAct >= 1 && opts.initialEscortAct <= 5
        ? opts.initialEscortAct
        : 1;
    this.escortAct = startEscortAct;
    this.escortPhase = 'playing';
    this.escortActTimerMs = getEscortActDef(startEscortAct).durationMs;
    this.escortActElapsedMs = 0;
    this.escortTransitionTimerMs = 0;
    this.escortTransitionTitle = '';
    this.escortTransitionSubtitle = '';
    this.escortLayout = null;
    this.escortCaravan = null;
    this.escortCaravanHpCarry = ESCORT_CARAVAN_MAX_HP;
    this.escortCaravanWearCarry = 0;
    this.escortKing = null;
    this.escortKingDiscovered = false;
    this.escortWarStats = {};
    this.escortBotDirectives.clear();
    this.escortAct4Scores = { alpha: 0, beta: 0 };
    this.escortSavedUpgrades.clear();

    const otherChars = getBotRosterExcluding(this.selectedCharacterId);
    const roster = getPlayerRosterBlueprint({
      mode: this.gameMode,
      p1CharacterId: this.selectedCharacterId,
      localP2Enabled: this.localP2Enabled,
      localP2CharacterId: this.localP2CharacterId,
      otherCharacters: otherChars,
      characterName: (cid) => getCharacterDef(cid).name,
      escortPlayerTeam: this.escortPlayerTeam,
    });
    this.players = roster.map((slot) =>
      this.createInitialPlayer(
        slot.characterId,
        slot.id,
        slot.controlSlot,
        slot.team,
        slot.name,
        effectiveLives,
        slot.skinId
      )
    );
    if (isSquadClassMode) {
      const { alphaBotClasses, betaBotClasses } = pickSquadBotCtfClasses(this.ctfClassId);
      let alphaBotIdx = 0;
      let betaBotIdx = 0;
      for (const bp of this.players) {
        if (bp.id) {
          this.escortWarStats[bp.id] = createEmptyEscortWarStat();
        }
        if (bp.id === 'p1') {
          applyCtfClassLoadout(bp, this.ctfClassId);
          bp.name = `J1 · ${getCtfClassDef(this.ctfClassId).shortLabel}`;
        } else if (bp.team === 'alpha') {
          const cls = alphaBotClasses[alphaBotIdx % alphaBotClasses.length] ?? 'sentinel';
          alphaBotIdx += 1;
          applyCtfClassLoadout(bp, cls);
          bp.name = `${bp.name} · ${getCtfClassDef(cls).shortLabel.slice(0, 4)}`;
        } else if (bp.team === 'beta') {
          const cls = betaBotClasses[betaBotIdx % betaBotClasses.length] ?? 'tactician';
          betaBotIdx += 1;
          applyCtfClassLoadout(bp, cls);
          bp.name = `${bp.name} · ${getCtfClassDef(cls).shortLabel.slice(0, 4)}`;
        }
      }
    }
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
    } else if (isCtfMode && this.activeCtfLayout) {
      this.callbacks.onToast({
        icon: '⚑',
        name: `${modeDef.name.toUpperCase()} · ${this.activeCtfLayout.label.toUpperCase()}`,
        desc: `${this.activeCtfLayout.sizeLabel} · ${this.activeCtfLayout.strategyHint}`,
        color: modeDef.accentColor,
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
      const soloVitality = resolveModeVitality('roguelike');
      this.players = roster.map((slot) =>
        this.createInitialPlayer(slot.characterId, slot.id, slot.controlSlot, slot.team, slot.name, soloVitality.startingLives)
      );
      this.player = this.players[0];
      this.player.maxBombs = saved.player.maxBombs;
      this.player.bombRange = saved.player.bombRange;
      this.player.speed = saved.player.speed;
      this.player.health = soloVitality.health;
      this.player.maxHealth = soloVitality.maxHealth;
      this.player.maxLives = soloVitality.maxLives;
      const savedLives =
        typeof saved.player.livesLeft === 'number' && Number.isFinite(saved.player.livesLeft)
          ? saved.player.livesLeft
          : saved.player.maxHealth > 1 && saved.player.health <= soloVitality.maxLives
            ? saved.player.health
            : soloVitality.startingLives;
      this.player.livesLeft = Math.max(1, Math.min(soloVitality.maxLives, Math.round(savedLives)));
      this.teamLives = computeTeamLives(this.players);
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
    if (this.gameMode === 'infection') {
      this.cameraMode = 'action';
      return 'action';
    }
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

  public cycleSpectatorTarget(step: 1 | -1): void {
    if (!this.brState || !this.brState.spectator.active) return;
    const nextId = getNextSpectatorTargetId(this.players, this.brState.spectator.targetId, step);
    if (nextId && nextId !== this.brState.spectator.targetId) {
      this.brState.spectator.targetId = nextId;
      audioController.playSfx('click');
      this.emitHud(true);
    }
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
    if (
      this.gameMode === 'escort4v4' ||
      this.phase !== 'playing' ||
      p.isDead ||
      p.isDowned ||
      p.isJumping ||
      p.ridingMinecartId
    ) {
      return null;
    }
    const rail = findNearestCallableRail({
      playerX: p.x,
      playerY: p.y,
      playerWidth: p.width,
      playerHeight: p.height,
      railMap: this.railMap,
      floorLevel: p.floorLevel,
      maxTileDist: 1,
    });
    if (!rail) return null;
    if (
      this.tiles[rail.gy]?.[rail.gx] !== TileType.EMPTY ||
      this.voidMask[rail.gy]?.[rail.gx] ||
      this.hazardBlockedKeys.has(railKey(rail.gx, rail.gy))
    ) {
      return null;
    }
    return rail;
  }

  private mountMinecartForPlayer(p: PlayerState, emitFx = true): boolean {
    if (this.gameMode === 'escort4v4') return false;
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
      this.playWorldSfx('click', cart.x + cart.width / 2, cart.y + cart.height / 2, (cart.floorLevel ?? 0) as FloorLevel);
      this.emitWorldBurstPx(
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
    p.botMinecartElapsedMs = 0;
    p.botMinecartBestDist = undefined;
    p.botMinecartStallMs = 0;
    p.botMinecartRecentTiles = undefined;
    if (p.controlSlot === 'ai') {
      p.botMinecartCooldownMs = Math.max(p.botMinecartCooldownMs ?? 0, BR_BOT_MINECART_COOLDOWN_MS);
    }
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
      this.playWorldSfx('click', p.x + p.width / 2, p.y + p.height / 2, (p.floorLevel ?? 0) as FloorLevel);
      this.spawnFloater('DESMONTADO', p.x + p.width / 2, p.y - 8, '#cbd5e1');
      this.emitHud(true);
    }
    return true;
  }

  private isEscortAct3GrabThrowEnabled(): boolean {
    return this.gameMode === 'escort4v4' && this.escortAct === 3 && this.escortPhase === 'playing';
  }

  private ensureEscortAct3Capabilities(p: PlayerState): void {
    if (!this.isEscortAct3GrabThrowEnabled()) return;
    if (!p.capabilities.includes('GRAB')) p.capabilities.push('GRAB');
    if (!p.capabilities.includes('THROW')) p.capabilities.push('THROW');
  }

  private releaseCarriedPlayerSafely(carrier: PlayerState, emitFx = false): void {
    const victimId = carrier.carryingPlayerId;
    if (!victimId) return;
    carrier.carryingPlayerId = null;
    carrier.carryPlayerHoldMs = 0;
    const victim = this.players.find((pl) => pl.id === victimId);
    if (!victim) return;
    victim.carriedByPlayerId = null;
    if (!victim.isDead && !victim.isDowned) {
      victim.x = carrier.x;
      victim.y = carrier.y;
      const vx = victim.x + victim.width / 2;
      const vy = victim.y + victim.height / 2;
      if (emitFx) {
        this.emitWorldBurstPx(vx, vy, '#cbd5e1', 6, 0.55, (victim.floorLevel ?? 0) as 0 | 1);
      }
    }
  }

  private findGrabbableRivalForPlayer(p: PlayerState): PlayerState | null {
    if (!this.isEscortAct3GrabThrowEnabled()) return null;
    if (!p.capabilities.includes('GRAB')) return null;
    const floorLevel = (p.floorLevel ?? 0) as FloorLevel;
    const px = p.x + p.width / 2;
    const py = p.y + p.height / 2;
    const vec = DIR_VECTOR[p.dir];
    let best: PlayerState | null = null;
    let bestDist = Infinity;

    for (const other of this.players) {
      if (other === p || other.isDead || other.isDowned || other.isJumping) continue;
      if (other.carriedByPlayerId || other.thrownPlayerState) continue;
      if ((other.floorLevel ?? 0) !== floorLevel) continue;
      if (other.team === p.team) continue;
      const ox = other.x + other.width / 2;
      const oy = other.y + other.height / 2;
      const dx = ox - px;
      const dy = oy - py;
      const dist = Math.hypot(dx, dy);
      if (dist > TILE_SIZE * 1.45) continue;
      const dot = dist > 0.001 ? (dx * vec.dx + dy * vec.dy) / dist : 1;
      if (dist <= TILE_SIZE * 0.92 || dot >= 0.35) {
        if (dist < bestDist) {
          bestDist = dist;
          best = other;
        }
      }
    }
    return best;
  }

  private grabRivalPlayer(carrier: PlayerState, victim: PlayerState): boolean {
    if (!this.isEscortAct3GrabThrowEnabled()) return false;
    const floorLevel = (carrier.floorLevel ?? 0) as FloorLevel;
    // Interrupt victim's active actions immediately!
    if (victim.carryingBombId) {
      const dropBomb = this.bombs.find((b) => b.id === victim.carryingBombId);
      victim.carryingBombId = null;
      if (dropBomb && dropBomb.state === 'CARRIED') {
        const dgx = Math.floor((victim.x + victim.width / 2) / TILE_SIZE);
        const dgy = Math.floor((victim.y + victim.height / 2) / TILE_SIZE);
        dropBomb.state = 'IDLE';
        dropBomb.gx = dgx;
        dropBomb.gy = dgy;
        dropBomb.px = (dgx + 0.5) * TILE_SIZE;
        dropBomb.py = (dgy + 0.5) * TILE_SIZE;
        dropBomb.passThroughOwners = this.collectOverlappingBombPassThroughIds(dgx, dgy, floorLevel);
      }
    }
    if (victim.carryingPlayerId) {
      this.releaseCarriedPlayerSafely(victim, true);
    }
    victim.isDashing = false;
    victim.dashTimerMs = 0;
    victim.isMoving = false;
    victim.actionAnim = null;
    victim.carriedByPlayerId = carrier.id || 'p1';
    victim.thrownPlayerState = null;

    carrier.carryingPlayerId = victim.id || null;
    carrier.carryPlayerHoldMs = 0;
    carrier.actionAnim = createPlayerActionAnim('grab', carrier.dir);
    carrier.squashX = 1.12;
    carrier.squashY = 0.88;

    const vx = victim.x + victim.width / 2;
    const vy = victim.y + victim.height / 2;
    this.playWorldSfx('pickup', vx, vy, floorLevel);
    this.emitWorldBurstPx(vx, vy, '#fde047', 10, 0.8, floorLevel as 0 | 1);
    this.spawnFloater('¡AGARRADO!', vx, victim.y - 16, '#fde047', floorLevel);
    this.emitHud(true);
    return true;
  }

  private throwCarriedRival(carrier: PlayerState): boolean {
    const victimId = carrier.carryingPlayerId;
    if (!victimId) return false;
    const victim = this.players.find((pl) => pl.id === victimId);
    carrier.carryingPlayerId = null;
    carrier.carryPlayerHoldMs = 0;
    if (!victim || victim.isDead || victim.isDowned) return false;

    const floorLevel = (carrier.floorLevel ?? 0) as FloorLevel;
    const floorTiles = this.getTilesForFloorLevel(floorLevel);
    const floorBombs = this.bombs.filter((bomb) => (bomb.floorLevel ?? 0) === floorLevel);
    const originGx = Math.floor((carrier.x + carrier.width / 2) / TILE_SIZE);
    const originGy = Math.floor((carrier.y + carrier.height / 2) / TILE_SIZE);
    const vec = DIR_VECTOR[carrier.dir];
    const dest = findThrowLandingTile(
      floorTiles,
      floorBombs,
      originGx,
      originGy,
      vec.dx,
      vec.dy,
      ESCORT_RIVAL_THROW_TILES,
      this.getBlockedKeysWithSolidProps(this.hazardBlockedKeys, floorLevel)
    );
    const distTiles = Math.max(1, Math.abs(dest.x - originGx) + Math.abs(dest.y - originGy));
    const startPx = carrier.x + carrier.width / 2;
    const startPy = carrier.y + carrier.height / 2;

    victim.carriedByPlayerId = null;
    victim.thrownPlayerState = {
      startPx,
      startPy,
      targetGx: dest.x,
      targetGy: dest.y,
      dir: carrier.dir,
      progress: 0,
      durationMs: Math.max(185, Math.min(390, 145 + distTiles * 68)),
      maxArcHeight: 28 + distTiles * 11,
      throwerId: carrier.id || 'p1',
    };
    carrier.squashX = 0.86;
    carrier.squashY = 1.16;
    carrier.actionAnim = createPlayerActionAnim('throw', carrier.dir);
    this.playWorldSfx('dash', startPx, startPy, floorLevel);
    this.emitWorldBurstPx(startPx, startPy, carrier.team === 'alpha' ? '#38bdf8' : '#fb7185', 10, 0.9, floorLevel as 0 | 1);
    this.spawnFloater('¡LANZADO!', startPx, carrier.y - 18, carrier.team === 'alpha' ? '#38bdf8' : '#fb7185', floorLevel);
    this.emitHud(true);
    return true;
  }

  private tryDedicatedGrabOrThrowForPlayer(p: PlayerState): boolean {
    if (!this.isEscortAct3GrabThrowEnabled()) return false;
    if (this.phase !== 'playing' || this.deathCooldownMs > 0 || p.isDead || p.isDowned || p.isJumping) return false;
    if (p.carriedByPlayerId || p.thrownPlayerState || (p.stunnedTimerMs ?? 0) > 0) return false;

    if (p.carryingPlayerId) {
      return this.throwCarriedRival(p);
    }
    if (p.carryingBombId) {
      this.triggerActionForPlayer(p);
      return true;
    }
    const floorLevel = (p.floorLevel ?? 0) as FloorLevel;
    const pgx = Math.floor((p.x + p.width / 2) / TILE_SIZE);
    const pgy = Math.floor((p.y + p.height / 2) / TILE_SIZE);
    const facing = DIR_VECTOR[p.dir];
    const targetBomb = this.bombs.find(
      (b) =>
        b.state === 'IDLE' &&
        (b.floorLevel ?? 0) === floorLevel &&
        ((b.gx === pgx && b.gy === pgy) || (b.gx === pgx + facing.dx && b.gy === pgy + facing.dy))
    );
    if (targetBomb) {
      targetBomb.state = 'CARRIED';
      targetBomb.conveyorCarryDir = null;
      targetBomb.floorLevel = floorLevel;
      targetBomb.px = p.x + p.width / 2;
      targetBomb.py = p.y + p.height / 2;
      targetBomb.gx = Math.floor(targetBomb.px / TILE_SIZE);
      targetBomb.gy = Math.floor(targetBomb.py / TILE_SIZE);
      p.carryingBombId = targetBomb.id;
      p.actionAnim = createPlayerActionAnim('grab', p.dir);
      this.playWorldSfx('pickup', targetBomb.px, targetBomb.py, floorLevel);
      this.emitHud(true);
      return true;
    }
    const rival = this.findGrabbableRivalForPlayer(p);
    if (rival) {
      return this.grabRivalPlayer(p, rival);
    }
    return false;
  }

  private triggerActionForPlayer(p: PlayerState): void {
    if (this.phase !== 'playing' || this.deathCooldownMs > 0 || p.isJumping || p.isDead || p.isDowned) return;
    if (p.carriedByPlayerId || p.thrownPlayerState || (p.stunnedTimerMs ?? 0) > 0) return;
    if (this.gameMode === 'hotpotato') {
      this.handleHotPotatoPrimaryAction(p);
      return;
    }
    if (this.gameMode === 'infection' && !canPlaceBombInInfection(p)) return;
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
          this.emitWorldBurstPx(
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

    // 0. Throw carried rival if carrying one (Escort Act III)
    if (p.carryingPlayerId) {
      this.throwCarriedRival(p);
      return;
    }

    // 1. Throw carried bomb if carrying one (disabled in Battle Royale and Infection for fairness)
    const bombAbilitiesDisabled = this.gameMode === 'battleroyale' || this.gameMode === 'infection';
    if (p.carryingBombId) {
      const carried = this.bombs.find((b) => b.id === p.carryingBombId);
      if (carried) {
        p.carryingBombId = null;
        const vec = DIR_VECTOR[p.dir];
        const canThrow = !bombAbilitiesDisabled && p.capabilities.includes('THROW');
        if (canThrow) {
          const throwOriginGx = Math.floor((p.x + p.width / 2) / TILE_SIZE);
          const throwOriginGy = Math.floor((p.y + p.height / 2) / TILE_SIZE);
          const dest = findThrowLandingTile(
            floorTiles,
            floorBombs,
            throwOriginGx,
            throwOriginGy,
            vec.dx,
            vec.dy,
            3,
            this.getBlockedKeysWithSolidProps(this.hazardBlockedKeys, floorLevel)
          );
          const distTiles = Math.max(1, Math.abs(dest.x - throwOriginGx) + Math.abs(dest.y - throwOriginGy));
          carried.floorLevel = floorLevel;
          carried.state = 'THROWN';
          carried.startPx = p.x + p.width / 2;
          carried.startPy = p.y + p.height / 2;
          carried.targetGx = dest.x;
          carried.targetGy = dest.y;
          carried.throwDir = p.dir;
          carried.arcProgress = 0;
          carried.arcDurationMs = Math.max(155, Math.min(340, 125 + distTiles * 58));
          carried.maxArcHeight = 20 + distTiles * 9;
          carried.bounceTimerMs = 0;
          p.squashX = 0.88;
          p.squashY = 1.14;
          p.actionAnim = createPlayerActionAnim('throw', p.dir);
          this.playWorldSfx('dash', carried.startPx, carried.startPy, floorLevel);
        } else {
          const pgx = Math.floor((p.x + p.width / 2) / TILE_SIZE);
          const pgy = Math.floor((p.y + p.height / 2) / TILE_SIZE);
          carried.floorLevel = floorLevel;
          carried.gx = pgx;
          carried.gy = pgy;
          carried.px = (pgx + 0.5) * TILE_SIZE;
          carried.py = (pgy + 0.5) * TILE_SIZE;
          carried.state = 'IDLE';
          carried.passThroughOwners = this.collectOverlappingBombPassThroughIds(pgx, pgy, floorLevel, ownerTag);
          const bombFb = this.resolveBombFeedback(carried);
          if (bombFb.visible) {
            audioController.playBombPlaceSfx(carried.variant ?? 'classic', bombFb.audio);
          }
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

    // 2. Grab bomb in current or facing tile if GRAB capability is active (disabled in Battle Royale and Infection)
    const pgx = Math.floor((p.x + p.width / 2) / TILE_SIZE);
    const pgy = Math.floor((p.y + p.height / 2) / TILE_SIZE);
    const facing = DIR_VECTOR[p.dir];

    if (!bombAbilitiesDisabled && p.capabilities.includes('GRAB')) {
      const targetBomb = this.bombs.find(
        (b) =>
          b.state === 'IDLE' &&
          (b.floorLevel ?? 0) === floorLevel &&
          ((b.gx === pgx && b.gy === pgy) || (b.gx === pgx + facing.dx && b.gy === pgy + facing.dy))
      );
      if (targetBomb) {
        targetBomb.state = 'CARRIED';
        targetBomb.conveyorCarryDir = null;
        targetBomb.floorLevel = floorLevel;
        targetBomb.px = p.x + p.width / 2;
        targetBomb.py = p.y + p.height / 2;
        targetBomb.gx = Math.floor(targetBomb.px / TILE_SIZE);
        targetBomb.gy = Math.floor(targetBomb.py / TILE_SIZE);
        p.carryingBombId = targetBomb.id;
        p.actionAnim = createPlayerActionAnim('grab', p.dir);
        this.playWorldSfx('pickup', targetBomb.px, targetBomb.py, floorLevel);
        this.emitHud(true);
        return;
      }
      // 2b. Grab adjacent rival player in Escort Act III to displace & interrupt them!
      const grabbableRival = this.findGrabbableRivalForPlayer(p);
      if (grabbableRival) {
        this.grabRivalPlayer(p, grabbableRival);
        return;
      }
    }

    // 3. Otherwise place a new bomb of the currently selected variant
    const effective = this.getPlayerEffectiveMoveStats(p);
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

  private clearDeployedTrapsForPlayer(playerId?: string): void {
    if (!playerId) return;
    this.traps = this.traps.filter(
      (t) => !(t.isPlayerDeployed && t.ownerPlayerId === playerId)
    );
  }

  private assignDecoyDisguise(trap: PressureTrap): void {
    if (trap.kind !== 'decoy_clone') return;
    const enemyPlayers = this.players.filter((cand) => {
      if (!trap.ownerPlayerId) return true;
      return !isDecoyTrapFriendlyToObserver(this.gameMode, cand, trap);
    });
    const disguise = pickDecoyDisguise({
      enemies: enemyPlayers,
      fallbackCharacters: CHARACTER_ORDER,
      fallbackSkins: CHARACTER_SKIN_ORDER,
    });
    trap.decoyCharacterId = disguise.characterId;
    trap.decoySkinId = disguise.skinId;
    trap.decoyTeam = disguise.team;
    trap.decoyName = disguise.name;
    trap.decoyControlSlot = disguise.controlSlot;
    trap.decoyWalkCycle = trap.decoyWalkCycle ?? 0;
    trap.decoyTurnMs = trap.decoyTurnMs ?? 450 + Math.floor(Math.random() * 550);
    trap.decoyPauseMs = 0;
    trap.decoyIsMoving = false;
    if (typeof trap.x !== 'number') trap.x = (trap.gx + 0.5) * TILE_SIZE;
    if (typeof trap.y !== 'number') trap.y = (trap.gy + 0.5) * TILE_SIZE;
    trap.phase = 'triggered';
  }

  public deployEquippedTrap(p: PlayerState = this.player, overrideDir?: Direction): boolean {
    if (this.gameMode !== 'ctf4v4' && this.gameMode !== 'escort4v4') return false;
    if (this.phase !== 'playing' || this.deathCooldownMs > 0) return false;
    if (p.isDead || p.isDowned || p.isJumping || p.ridingMinecartId) return false;
    if ((p.silencedTimerMs ?? 0) > 0) {
      if (p.controlSlot !== 'ai') {
        this.spawnFloater(
          '¡SILENCIADO!',
          p.x + p.width / 2,
          p.y - 10,
          '#e879f9',
          (p.floorLevel ?? 0) as FloorLevel
        );
      }
      return false;
    }
    const charges = p.equippedTrapCharges ?? 0;
    const kind = p.equippedTrapKind;
    if (charges <= 0 || !kind || !isDeployablePressureTrapKind(kind)) return false;

    const floorLevel = (p.floorLevel ?? 0) as FloorLevel;
    const floorTiles = this.getTilesForFloorLevel(floorLevel);
    const gx = Math.floor((p.x + p.width * 0.5) / TILE_SIZE);
    const gy = Math.floor((p.y + p.height * 0.5) / TILE_SIZE);
    if (floorTiles[gy]?.[gx] !== TileType.EMPTY) return false;
    if (floorLevel === 0 && this.voidMask[gy]?.[gx]) return false;
    if (this.hazardBlockedKeys.has(`${gx},${gy}`)) return false;
    if (floorLevel === 0 && this.solidPropBlockedKeys.has(`${gx},${gy}`)) return false;
    if (
      this.traps.some(
        (t) => !t.destroyed && (t.floorLevel ?? 0) === floorLevel && t.gx === gx && t.gy === gy
      )
    ) {
      if (p.controlSlot !== 'ai') {
        this.spawnFloater('¡OCUPADO!', (gx + 0.5) * TILE_SIZE, gy * TILE_SIZE - 4, '#fbbf24', floorLevel);
      }
      return false;
    }
    if (
      this.trampolines.some(
        (t) => (t.floorLevel ?? 0) === floorLevel && t.gx === gx && t.gy === gy
      )
    ) {
      return false;
    }

    const meta = getTrapMetaSafe(kind);
    if (!meta) return false;
    const ownerId = p.id || 'p1';
    const trap: PressureTrap = {
      id: `ptrap_${this.nextIdCounter++}`,
      floorLevel,
      gx,
      gy,
      kind,
      phase: kind === 'decoy_clone' ? 'triggered' : meta.periodic ? 'warning' : 'armed',
      timerMs: meta.periodic ? meta.telegraphMs : 0,
      hitEntityIds: new Set<string>(),
      ...(meta.directional ? { dir: overrideDir ?? p.dir } : {}),
      ...(kind === 'gravity_well' ? { activeState: false } : {}),
      ...(kind === 'decoy_clone'
        ? {
            dir: overrideDir ?? p.dir,
            x: (gx + 0.5) * TILE_SIZE,
            y: (gy + 0.5) * TILE_SIZE,
          }
        : {}),
      ownerPlayerId: ownerId,
      ownerTeam: p.team ?? 'none',
      isPlayerDeployed: true,
    };
    if (kind === 'decoy_clone') {
      this.assignDecoyDisguise(trap);
    }
    this.traps.push(trap);
    p.equippedTrapCharges = Math.max(0, charges - 1);
    const cx = (gx + 0.5) * TILE_SIZE;
    const cy = (gy + 0.5) * TILE_SIZE;
    this.playWorldSfx('click', cx, cy, floorLevel);
    if (kind !== 'decoy_clone') {
      this.emitWorldRingPx(cx, cy, meta.color, 36, 0.28, floorLevel);
      this.emitWorldBurstPx(cx, cy, meta.color, 10, 0.85, floorLevel);
      this.spawnFloater(meta.shortLabel.toUpperCase(), cx, cy - 16, meta.color, floorLevel);
    } else if (p.controlSlot !== 'ai') {
      // Subtle owner-only feedback so enemies don't see a loud "CLON" reveal
      this.emitWorldBurstPx(cx, cy, '#c084fc', 6, 0.65, floorLevel);
    }
    if (p === this.player) {
      this.emitHud(true);
    }
    return true;
  }

  public detonateRemoteBombs(): number {
    if (this.phase !== 'playing' || this.deathCooldownMs > 0) return 0;
    if ((this.player.silencedTimerMs ?? 0) > 0) {
      if (this.player.controlSlot !== 'ai') {
        this.spawnFloater(
          '¡SILENCIADO!',
          this.player.x + this.player.width / 2,
          this.player.y - 10,
          '#e879f9',
          (this.player.floorLevel ?? 0) as FloorLevel
        );
      }
      return 0;
    }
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
        this.playWorldSfx('click', this.player.x + this.player.width / 2, this.player.y + this.player.height / 2, playerFloor);
        this.emitWorldRingPx(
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
    if (this.gameMode === 'infection' || this.gameMode === 'hotpotato') return 0;
    if (!this.mechanicToggles.lineBombEnabled) return 0;
    if (p.isDead || p.isDowned || p.isJumping || p.carryingBombId) return 0;
    if ((p.silencedTimerMs ?? 0) > 0) {
      if (p.controlSlot !== 'ai') {
        this.spawnFloater(
          '¡SILENCIADO!',
          p.x + p.width / 2,
          p.y - 10,
          '#e879f9',
          (p.floorLevel ?? 0) as FloorLevel
        );
      }
      return 0;
    }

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
      blockedKeys: this.getBlockedKeysWithSolidProps(this.hazardBlockedKeys, floorLevel),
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

  public startMountActionPress(): void {
    if (this.phase !== 'playing' || this.deathCooldownMs > 0 || this.player.isDead || this.player.isDowned) return;
    if (this.player.ridingMinecartId) {
      this.dismountMinecart(this.player, true);
      return;
    }
    if (this.mountMinecartForPlayer(this.player, true)) {
      return;
    }
    if (this.player.pet) {
      this.keyEHoldActive = true;
      this.keyEHoldMs = 0;
      this.keyEReleaseTriggered = false;
      return;
    }
    this.tryClaimNearbyMountForPlayer(this.player, TILE_SIZE * 1.45);
  }

  public endMountActionPress(): void {
    if (!this.keyEHoldActive) return;
    const shouldTapToggle = !this.keyEReleaseTriggered && this.keyEHoldMs < this.HOLD_TO_RELEASE_MOUNT_MS;
    this.keyEHoldActive = false;
    this.keyEHoldMs = 0;
    this.keyEReleaseTriggered = false;
    if (
      shouldTapToggle &&
      this.phase === 'playing' &&
      this.deathCooldownMs <= 0 &&
      !this.player.isDead &&
      !this.player.isDowned
    ) {
      if (this.player.pet) {
        this.togglePetStance();
      } else {
        this.tryClaimNearbyMountForPlayer(this.player, TILE_SIZE * 1.45);
      }
    }
    this.emitHud(true);
  }

  public togglePetStance(): void {
    this.togglePetStanceForPlayer(this.player);
  }

  private togglePetStanceForPlayer(p: PlayerState): boolean {
    if (this.phase !== 'playing' || this.deathCooldownMs > 0 || p.isJumping || p.isDead || p.isDowned) return false;
    const pet = p.pet;
    if (!pet) return false;
    const isHuman = p.controlSlot !== 'ai';
    if (pet.brTransportOnly && pet.fleeing) {
      if (isHuman) {
        this.spawnFloater(
          '¡SE ESCAPÓ!',
          p.x + p.width / 2,
          p.y - 6,
          '#fbbf24',
          (p.floorLevel ?? 0) as FloorLevel
        );
      }
      return false;
    }
    if (pet.status === 'injured') {
      if (isHuman) {
        this.spawnFloater(
          'MASCOTA HERIDA',
          p.x + p.width / 2,
          p.y - 6,
          '#fb7185',
          (p.floorLevel ?? 0) as FloorLevel
        );
      }
      return false;
    }
    const res = togglePetMountedStance(pet);
    if (!res.toggled) return false;
    p.mount = res.mounted ? 'beast' : null;
    p.mountTransition = createMountTransitionState(
      res.mounted ? 'mount' : 'dismount',
      p.dir
    );
    const ownerKey = p.id ?? 'p1';
    if (!res.mounted) {
      pet.x = p.x;
      pet.y = p.y;
      pet.dir = p.dir;
    } else {
      this.petOwnerTiles.delete(ownerKey);
      pet.emote = 'happy';
      pet.emoteTimerMs = 800;
    }
    const def = PET_VARIANTS[pet.variant];
    this.emitWorldBurstPx(
      p.x + p.width / 2,
      p.y + p.height,
      def.accentColor,
      8,
      0.55,
      (p.floorLevel ?? 0) as FloorLevel
    );
    if (isHuman) {
      this.playWorldSfx('click', p.x + p.width / 2, p.y + p.height / 2, (p.floorLevel ?? 0) as FloorLevel);
    }
    this.spawnFloater(
      res.mounted ? `${def.shortName} MONTADA` : `${def.shortName} SIGUIENDO`,
      p.x + p.width / 2,
      p.y - 8,
      def.bodyColor,
      (p.floorLevel ?? 0) as FloorLevel
    );
    if (p === this.player) {
      this.emitHud(true);
    }
    return true;
  }

  private releasePetForPlayer(p: PlayerState, emitFx = true): boolean {
    if (!p.pet || p.isJumping) return false;
    const oldPet = p.pet;
    const def = PET_VARIANTS[oldPet.variant];
    const ownerKey = p.id ?? 'p1';
    const floorLevel = (p.floorLevel ?? 0) as FloorLevel;
    const wasMounted = Boolean(oldPet.mounted && oldPet.status === 'healthy');

    // Place released mount at its dismounted spot or safely behind/at rider
    let spawnX = oldPet.x;
    let spawnY = oldPet.y;
    if (wasMounted || floorLevel !== 0) {
      const rearDirVec = DIR_VECTOR[OPPOSITE_DIR[p.dir]];
      const pgx = Math.floor((p.x + p.width / 2) / TILE_SIZE);
      const pgy = Math.floor((p.y + p.height / 2) / TILE_SIZE);
      const rearGx = pgx + rearDirVec.dx;
      const rearGy = pgy + rearDirVec.dy;
      const useRear =
        floorLevel === 0 &&
        this.tiles[rearGy]?.[rearGx] === TileType.EMPTY &&
        !this.voidMask[rearGy]?.[rearGx] &&
        !this.solidPropBlockedKeys.has(`${rearGx},${rearGy}`) &&
        !this.hazardBlockedKeys.has(`${rearGx},${rearGy}`);
      spawnX = (useRear ? rearGx : pgx) * TILE_SIZE + 8;
      spawnY = (useRear ? rearGy : pgy) * TILE_SIZE + 8;
    }

    if (floorLevel === 0) {
      const freeMount = createFreeMountFromPet(oldPet, spawnX, spawnY, p.id ?? 'p1');
      freeMount.dir = OPPOSITE_DIR[p.dir];
      this.stableMounts.push(freeMount);
    }

    p.pet = null;
    p.mount = null;
    p.mountTransition = wasMounted ? createMountTransitionState('dismount', p.dir) : null;
    this.petOwnerTiles.delete(ownerKey);

    if (emitFx) {
      const fxX = spawnX + 16;
      const fxY = spawnY + 16;
      this.emitWorldBurstPx(fxX, fxY, def.accentColor, 14, 0.9, floorLevel as 0 | 1);
      this.spawnFloater(`¡${def.shortName} LIBRE!`, fxX, spawnY - 8, def.accentColor, floorLevel);
      if (p.controlSlot !== 'ai') {
        this.playWorldSfx('click', fxX, fxY, floorLevel);
        this.callbacks.onToast({
          icon: '🐾',
          name: `${def.name} EN LIBERTAD`,
          desc: 'Ahora camina libre por la arena. Podés montar otra montura cuando quieras.',
          color: def.accentColor,
        });
      }
    }
    if (p === this.player) {
      this.emitHud(true);
    }
    return true;
  }

  private claimMountForPlayer(p: PlayerState, m: PetState, stableIndex: number): void {
    const def = PET_VARIANTS[m.variant];
    const mx = m.x + 16;
    const my = m.y + 16;
    const canRideNow = m.status === 'healthy';

    m.isFreeRoaming = false;
    m.formerOwnerId = null;
    m.reclaimCooldownMs = 0;
    m.emote = 'happy';
    m.emoteTimerMs = 1400;
    m.x = p.x;
    m.y = p.y;
    m.dir = p.dir;
    m.isMoving = false;
    m.mounted = canRideNow;

    if (this.gameMode === 'battleroyale') {
      m.brTransportOnly = true;
      m.staminaMs = m.staminaMs ?? BR_MOUNT_MAX_RIDE_MS;
      m.maxStaminaMs = m.maxStaminaMs ?? BR_MOUNT_MAX_RIDE_MS;
      m.hp = m.hp ?? BR_MOUNT_MAX_HP;
      m.maxHp = m.maxHp ?? BR_MOUNT_MAX_HP;
      m.fleeing = false;
    }

    p.pet = m;
    p.mount = canRideNow ? 'beast' : null;
    if (canRideNow) {
      p.mountTransition = createMountTransitionState('mount', p.dir);
    }
    this.petOwnerTiles.delete(p.id ?? 'p1');
    this.stableMounts.splice(stableIndex, 1);

    this.emitWorldBurstPx(mx, my, def.bodyColor, 16, 1.0, 0);
    this.spawnFloater(
      m.wasClaimedBefore ? `¡${def.shortName} MONTADA!` : '¡MONTURA RECLAMADA!',
      mx,
      my - 20,
      def.bodyColor,
      0
    );
    if (p.controlSlot !== 'ai') {
      this.playWorldSfx('pickup', mx, my, 0);
      this.callbacks.onToast({
        icon: '🐾',
        name: def.name,
        desc: m.wasClaimedBefore
          ? `¡Subiste a ${def.name}! ([E] seguir · Mantener [E] liberar)`
          : '¡Montura reclamada! ([E] seguir · Mantener [E] liberar)',
        color: def.bodyColor,
        powerupId: petVariantToPowerupId(m.variant),
      });
    }
    if (p === this.player) {
      this.emitHud(true);
    }
  }

  private findNearbyFreeMountForPlayer(
    p: PlayerState,
    maxDistPx: number
  ): { mount: PetState; index: number; dist: number } | null {
    if ((p.floorLevel ?? 0) !== 0 || this.stableMounts.length === 0) return null;
    const px = p.x + p.width / 2;
    const py = p.y + p.height / 2;
    let best: { mount: PetState; index: number; dist: number } | null = null;
    for (let i = 0; i < this.stableMounts.length; i++) {
      const m = this.stableMounts[i];
      if (m.formerOwnerId && p.id && m.formerOwnerId === p.id && (m.reclaimCooldownMs ?? 0) > 0) {
        continue;
      }
      const dist = Math.hypot(px - (m.x + 16), py - (m.y + 16));
      if (dist <= maxDistPx && (!best || dist < best.dist)) {
        best = { mount: m, index: i, dist };
      }
    }
    return best;
  }

  private tryClaimNearbyMountForPlayer(p: PlayerState, maxDistPx: number): boolean {
    if (p.pet) return false;
    const found = this.findNearbyFreeMountForPlayer(p, maxDistPx);
    if (!found) return false;
    this.claimMountForPlayer(p, found.mount, found.index);
    return true;
  }

  public triggerDash(): void {
    this.triggerDashForPlayer(this.player);
  }

  private triggerDashForPlayer(p: PlayerState): void {
    if (this.phase !== 'playing' || this.deathCooldownMs > 0 || p.isDead || p.isDowned) return;
    if (this.gameMode === 'infection') return;
    if (this.gameMode === 'hotpotato' && this.hotPotatoState?.ownerId === (p.id ?? 'p1')) {
      if (p.controlSlot !== 'ai') {
        this.spawnFloater('¡SIN DASH!', p.x + p.width / 2, p.y - 10, '#fb923c', (p.floorLevel ?? 0) as FloorLevel);
      }
      return;
    }
    if ((p.silencedTimerMs ?? 0) > 0) {
      if (p.controlSlot !== 'ai') {
        this.spawnFloater('¡SILENCIADO!', p.x + p.width / 2, p.y - 10, '#e879f9', (p.floorLevel ?? 0) as FloorLevel);
      }
      return;
    }
    if (p.dashEnergy < p.maxDashEnergy || p.isDashing || p.isJumping) return;

    // Counterplay: dashing breaks snare_vines/root effects immediately
    if ((p.snaredTimerMs ?? 0) > 0) {
      p.snaredTimerMs = 0;
      p.dashEnergy = 0;
      const fxFloor = (p.floorLevel ?? 0) as FloorLevel;
      if (p.controlSlot !== 'ai') {
        this.playWorldSfx('dash', p.x + p.width / 2, p.y + p.height / 2, fxFloor);
      }
      this.emitWorldBurstPx(p.x + p.width / 2, p.y + p.height / 2, '#4ade80', 12, 0.9, fxFloor as 0 | 1);
      this.spawnFloater('¡LIBERADO!', p.x + p.width / 2, p.y - 10, '#86efac', fxFloor);
      this.emitHud(true);
      return;
    }

    if (p.ridingMinecartId) {
      // Minecart turbo boost disabled in Battle Royale for fairness
      if (this.gameMode === 'battleroyale') return;
      const cart = this.minecarts.find((c) => c.id === p.ridingMinecartId && c.hp > 0);
      if (cart) {
        p.dashEnergy = 0;
        cart.speedPxPerSec = cart.maxSpeedPxPerSec * 1.15;
        const cFloor = (cart.floorLevel ?? 0) as FloorLevel;
        if (p.controlSlot !== 'ai') {
          this.playWorldSfx('dash', cart.x + cart.width / 2, cart.y + cart.height / 2, cFloor);
        }
        this.emitWorldBurstPx(
          cart.x + cart.width / 2,
          cart.y + cart.height / 2,
          '#facc15',
          14,
          1.0,
          cFloor as 0 | 1
        );
        this.spawnFloater(
          '¡TURBO!',
          cart.x + cart.width / 2,
          cart.y - 10,
          '#fde047',
          cFloor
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

    // Healthy Pet triggers its Exclusive Variant Ability (disabled in Battle Royale: transport-only mounts)
    if (pet && pet.status === 'healthy' && !pet.brTransportOnly && this.gameMode !== 'battleroyale') {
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
          this.getBlockedKeysWithSolidProps(this.hazardBlockedKeys, floorLevel)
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
        this.playWorldSfx('dash', p.x + p.width / 2, p.y + p.height / 2, floorLevel);
        this.emitWorldBurstPx(p.x + p.width / 2, p.y + p.height / 2, def.bodyColor, 14, 0.95, floorLevel);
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

        const pCx = p.x + p.width / 2;
        const pCy = p.y + p.height / 2;
        this.playWorldSfx('bossLunge', pCx, pCy, floorLevel);
        this.addWorldShake(0.25, pCx, pCy, floorLevel);
        this.emitWorldBurstPx(pCx, pCy, def.bodyColor, 18, 1.15, floorLevel);
        this.emitWorldRingPx(pCx, pCy + 4, def.accentColor, 46, 0.3, floorLevel);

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
              solidPropKeys: this.getFloor0SolidPropKeys(floorLevel),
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
            this.emitWorldBurstPx(eCx, eCy, def.accentColor, 10, 0.9, floorLevel);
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
            this.emitWorldBurstPx(b.px, b.py, '#a5f3fc', 8, 0.7, floorLevel);
          }
        }

        for (const e of this.enemies) {
          if (!areOnSameFloor(e.floorLevel, floorLevel) || e.dying) continue;
          const ex = e.x + e.width / 2;
          const ey = e.y + e.height / 2;
          if (Math.hypot(ex - originX, ey - originY) <= radiusPx * 1.25) {
            e.stunTimerMs = Math.max(e.stunTimerMs, pet.level >= 2 ? 1200 : 850);
            e.hitFlashMs = 160;
            this.emitWorldBurstPx(ex, ey, '#67e8f9', 8, 0.8, floorLevel);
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
        this.playWorldSfx('reward', originX, originY, floorLevel);
        this.emitWorldBurstPx(originX, originY, def.accentColor, 16, 1.05, floorLevel);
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
          if (item.isCure) continue;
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
            this.getBlockedKeysWithSolidProps(this.hazardBlockedKeys, floorLevel)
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
          this.playWorldSfx('dash', nearestBomb.px, nearestBomb.py, floorLevel);
          this.emitWorldBurstPx(nearestBomb.px, nearestBomb.py, def.bodyColor, 14, 0.95, floorLevel);
          this.spawnFloater('¡ZARPA!', originX, p.y - 8, def.accentColor, floorLevel);
        } else {
          this.playWorldSfx('pickup', originX, originY, floorLevel);
          this.emitWorldBurstPx(originX, originY, def.bodyColor, 12, 0.85, floorLevel);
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
    this.emitWorldBurstPx(
      p.x + p.width / 2,
      p.y + p.height / 2,
      dashGlow,
      12,
      0.9,
      dashFloor
    );
    this.emitWorldRingPx(p.x + p.width / 2, p.y + p.height / 2 + 4, dashGlow, 36, 0.26, dashFloor);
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

      // Revive downed allies between Coop stages (permanent 0-life eliminations remain out)
      for (const bp of this.players) {
        if (bp.isDowned && !bp.isDead && (bp.livesLeft ?? 1) > 0) {
          bp.isDowned = false;
          bp.isDead = false;
          bp.health = bp.maxHealth;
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
    const isPvpMode =
      this.gameMode === 'ffa' ||
      this.gameMode === 'teams2v2' ||
      this.gameMode === 'battleroyale' ||
      this.gameMode === 'ctf4v4' ||
      this.gameMode === 'escort4v4';
    const isBattleRoyale = this.gameMode === 'battleroyale';
    const isCtfMode = this.gameMode === 'ctf4v4';
    const isEscortMode = this.gameMode === 'escort4v4';
    const isInfectionMode = this.gameMode === 'infection';
    const isHotPotatoMode = this.gameMode === 'hotpotato';
    const isSurvival = this.gameMode === 'survival';
    this.currentIsBoss = !isPvpMode && !isSurvival && !isInfectionMode && !isHotPotatoMode && isBossStage(level);
    if (this.sessionPolicy.spawnsDeathEcho && !this.activeDeathEchoSnapshot) {
      this.activeDeathEchoSnapshot = loadDeathEchoSnapshot();
    }
    this.currentIsMiniBoss =
      !isInfectionMode &&
      !isHotPotatoMode &&
      this.sessionPolicy.spawnsDeathEcho &&
      shouldSpawnDeathEchoOnLevel(this.activeDeathEchoSnapshot, this.gameMode, level);
    const stageRng = createRng(`${seed}|level:${level}`);
    const usesArenaSelection =
      (isPvpMode || isSurvival || isHotPotatoMode) && !isInfectionMode && this.sessionPolicy.sessionKind !== 'adventure';
    const stageSeed = usesArenaSelection
      ? buildArenaLevelSeed(seed, this.arenaPresetId, this.arenaBiomeChoice, this.gameMode)
      : seed;
    const arenaGen = usesArenaSelection && !isCtfMode && !isEscortMode && !isHotPotatoMode
      ? resolveArenaPresetGeneration(this.arenaPresetId, `${stageSeed}|lv:${level}`, this.gameMode)
      : null;
    const arenaWallTheme = usesArenaSelection
      ? resolveArenaBiomeTheme(this.arenaBiomeChoice, `${stageSeed}|lv:${level}`, level)
      : undefined;

    const matchingCustomMap =
      !isCtfMode &&
      !isEscortMode &&
      !isInfectionMode &&
      !isHotPotatoMode &&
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
      arenaWallTheme: isInfectionMode
        ? 'moss'
        : isHotPotatoMode
          ? (arenaWallTheme ?? 'volcanic')
          : (arenaWallTheme ?? null),
    });
    if (usedBiomeFallback && activeMap) {
      console.warn(
        `[Biome] Mapa personalizado "${activeMap.name}" sin wallTheme válido; usando bioma de nivel ${level} (${resolvedStageBiome.wallTheme}).`
      );
    }
    const biome = resolvedStageBiome;

    let generatedCtfBases: CtfBaseLayout | null = null;
    let generatedCtfLayout: CtfMapLayoutDef | null = null;
    let generatedEscortLayout: EscortActLayout | null = null;
    let infectionArenaData: ReturnType<typeof buildInfectionGreenArena> | null = null;
    let hotPotatoArenaData: ReturnType<typeof buildHotPotatoArena> | null = null;
    const usingConnectedRooms = isInfectionMode || isHotPotatoMode || isBattleRoyale
      ? false
      : arenaGen
        ? !this.currentIsBoss && arenaGen.connectedRooms
        : !isPvpMode && !isSurvival && !this.currentIsBoss && (level % 4 === 2 || level % 4 === 3);

    const generated = isHotPotatoMode
      ? (() => {
          const resolvedMap = resolveHotPotatoMapId(this.hotPotatoConfig.mapId, stageSeed);
          const hpArena = buildHotPotatoArena(stageSeed, resolvedMap);
          this.hotPotatoResolvedMapId = hpArena.mapId;
          hotPotatoArenaData = hpArena;
          const hpTheme: WallThemeId = biome.wallTheme;
          return {
            width: HOT_POTATO_MAP_WIDTH,
            height: HOT_POTATO_MAP_HEIGHT,
            tiles: hpArena.tiles,
            platform: null,
            castleLayout: null,
            trampolines: [],
            voidMask: [],
            floorTiles: [],
            floorRotations: [],
            platformOverlays: [],
            edgeStairs: [],
            wallTheme: hpTheme,
            wallThemes: undefined as (WallThemeId | null)[][] | undefined,
            floorTheme: hpTheme,
            floorThemes: undefined as (WallThemeId | null)[][] | undefined,
            destructibleVariant: 1,
            spawnPoints: hpArena.spawnPoints,
            playerSpawn: hpArena.spawnPoints[0] ?? { x: 1, y: 1 },
            enemySpawns: [],
            itemSpawns: [],
            stables: [],
            rails: [],
            shape: 'rect' as const,
          };
        })()
      : isInfectionMode
        ? (() => {
            const inf = buildInfectionGreenArena(stageSeed, INFECTION_MAP_WIDTH, INFECTION_MAP_HEIGHT);
            infectionArenaData = inf;
            return {
              width: INFECTION_MAP_WIDTH,
              height: INFECTION_MAP_HEIGHT,
              tiles: inf.tiles,
              platform: null,
              castleLayout: null,
              trampolines: [],
              voidMask: [],
              floorTiles: [],
              floorRotations: [],
              platformOverlays: [],
              edgeStairs: [],
              wallTheme: 'moss' as WallThemeId,
              wallThemes: undefined as (WallThemeId | null)[][] | undefined,
              floorTheme: 'moss' as WallThemeId,
              floorThemes: undefined as (WallThemeId | null)[][] | undefined,
              destructibleVariant: 1,
              spawnPoints: inf.spawnPoints,
              playerSpawn: inf.spawnPoints[0] ?? { x: 1, y: 1 },
              enemySpawns: [],
              itemSpawns: [],
              stables: [],
              rails: [],
              shape: 'rect' as const,
            };
          })()
      : isEscortMode
        ? (() => {
            const escGen = generateEscortActMap({
              act: this.escortAct,
              seed: `${stageSeed}|escort`,
            });
            generatedEscortLayout = escGen.escortLayout;
            return escGen;
          })()
        : isCtfMode
          ? (() => {
              const ctfGen = generateCtfMap({
                seed: `${stageSeed}|lv:${level}`,
                wallTheme: biome.wallTheme,
                layoutId: this.ctfMapId,
              });
              generatedCtfBases = ctfGen.ctfBases;
              generatedCtfLayout = ctfGen.ctfLayout;
              return ctfGen;
            })()
        : isBattleRoyale
          ? (() => {
              const classicBr = buildClassicBattleRoyaleArena({
                width: BR_CLASSIC_WIDTH,
                height: BR_CLASSIC_HEIGHT,
                seed: `${stageSeed}|br-classic`,
              });
              return {
                width: classicBr.width,
                height: classicBr.height,
                tiles: classicBr.tiles,
                platform: null,
                castleLayout: null,
                trampolines: [],
                voidMask: [],
                floorTiles: [],
                floorRotations: [],
                platformOverlays: [],
                edgeStairs: [],
                wallTheme: biome.wallTheme,
                wallThemes: undefined as (WallThemeId | null)[][] | undefined,
                floorTheme: biome.wallTheme,
                floorThemes: undefined as (WallThemeId | null)[][] | undefined,
                destructibleVariant: 1,
                spawnPoints: classicBr.spawnPoints,
                playerSpawn: classicBr.spawnPoints[0] ?? { x: 1, y: 1 },
                enemySpawns: [],
                itemSpawns: [],
                stables: [],
                rails: [],
                shape: 'rect' as const,
              };
            })()
          : generateArcadeStage({
              seed: stageSeed,
              level,
              isBoss: this.currentIsBoss,
              playerCount: modeDef.maxPlayers,
              connectedRooms: usingConnectedRooms,
              roomComposition: arenaGen?.roomComposition,
              wallTheme: biome.wallTheme,
              allowStables: !isPvpMode && !isSurvival && !this.currentIsBoss,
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
    if (activeMap) {
      if (activeMap.includeStables === false) {
        this.activeStables = [];
      } else {
        const baseStables = activeMap.stables ?? [];
        const manualProps = activeMap.stableProps ?? [];
        if (manualProps.length > 0) {
          const reservedKeys: string[] = manualProps.map((p) => `${p.gx},${p.gy}`);
          const manualEstablishment: StableEstablishment = {
            id: 'manual_stable_props',
            kind: 'stable',
            x: 0,
            y: 0,
            width: 0,
            height: 0,
            entranceTiles: [],
            pathTiles: [],
            props: manualProps,
            biomeProps: [],
            mounts: [],
            reservedKeys,
          };
          this.activeStables = [...baseStables, manualEstablishment];
        } else {
          this.activeStables = baseStables;
        }
      }
    } else {
      this.activeStables = generated.stables ?? [];
    }
    this.stablePropStates = createStablePropRuntimeStates(this.activeStables);
    this.stableMounts = [];
    for (const est of this.activeStables) {
      for (const mp of est.mounts) {
        const mountPet = createPetState(
          mp.variant,
          mp.gx * TILE_SIZE + 8,
          mp.gy * TILE_SIZE + 8,
          mp.dir
        );
        mountPet.mounted = false;
        this.stableMounts.push(mountPet);
      }
    }
    this.slowMoTimerMs = 0;
    this.slowMoScale = 1;
    this.geyserLaunchCombo = 0;
    this.geyserComboTimerMs = 0;
    audioController.setBiomeTheme(this.wallTheme, this.currentIsBoss);
    this.renderer.invalidateTerrain();

    const isBr = this.gameMode === 'battleroyale';
    const preferredSpawns = activeMap
      ? getMapSpawnPoints(this.tiles, this.voidMask, activeMap.customSpawns, this.hazardBlockedKeys)
      : isBr
        ? (generated.spawnPoints && generated.spawnPoints.length >= 8
            ? generated.spawnPoints
            : getBattleRoyaleSpawnPoints(generated.width, generated.height))
        : generated.spawnPoints && generated.spawnPoints.length > 0
          ? generated.spawnPoints
          : getMapSpawnPoints(this.tiles, this.voidMask, undefined, this.hazardBlockedKeys);

    if (this.players.length === 0) {
      this.players = [this.player];
    }

    const spawns = isHotPotatoMode && hotPotatoArenaData
      ? (hotPotatoArenaData as ReturnType<typeof buildHotPotatoArena>).spawnPoints
      : isInfectionMode && infectionArenaData
        ? (infectionArenaData as ReturnType<typeof buildInfectionGreenArena>).spawnPoints
        : isCtfMode && generatedCtfBases
        ? [...generatedCtfBases.alphaSpawns, ...generatedCtfBases.betaSpawns]
        : isBr
          ? resolveBattleRoyaleSpawnPoints({
              tiles: this.tiles,
              voidMask: this.voidMask,
              blockedKeys: this.hazardBlockedKeys,
              existingSpawns: preferredSpawns,
              count: Math.max(this.players.length, 8),
              canCrossEdge: (fx, fy, dir) =>
                this.terrainBarriers.canCrossEdge(fx, fy, dir),
            })
        : resolvePlayablePlayerSpawns({
            tiles: this.tiles,
            voidMask: this.voidMask,
            preferredSpawns,
            playerCount: Math.max(this.players.length, 4),
            blockedKeys: this.hazardBlockedKeys,
            canCrossEdge: (fx, fy, dir) =>
              this.terrainBarriers.canCrossEdge(fx, fy, dir),
          });

    if (isBr) {
      carveBattleRoyaleSpawns(this.tiles, spawns, this.voidMask, this.hazardBlockedKeys);
    }

    if (isBr) {
      const randomCenter = pickRandomSafeZoneCenter(this.tiles, Math.random);
      this.brState = createBattleRoyaleState(generated.width, generated.height, randomCenter);
      this.brCollapse = initMapCollapse(false);
      this.brCollapse.timeToCollapseMs = 0;
      this.brCollapse.ringIntervalMs = 8500;
      this.brLooseMounts = [];
      this.lastBrCountdownSec = Math.ceil(this.brState.startCountdownMs / 1000);
    } else {
      this.brState = null;
      this.brLooseMounts = [];
      this.lastBrCountdownSec = -1;
    }

    if (isCtfMode && generatedCtfBases) {
      this.ctfBases = generatedCtfBases;
      this.activeCtfLayout = generatedCtfLayout;
      this.ctfState = createInitialCtfState(generatedCtfBases, this.ctfTargetCaptures);
    } else {
      this.ctfBases = null;
      this.activeCtfLayout = null;
      this.ctfState = null;
    }

    if (isEscortMode && generatedEscortLayout) {
      const escLayout = generatedEscortLayout as EscortActLayout;
      this.escortLayout = escLayout;
      this.escortActTimerMs = getEscortActDef(this.escortAct).durationMs;
      this.escortActElapsedMs = 0;
      this.escortPhase = 'playing';
      if (escLayout.route.length >= 2) {
        this.escortCaravan = createEscortCaravan(
          escLayout.route,
          ESCORT_CARAVAN_MAX_HP,
          ESCORT_CARAVAN_MAX_HP
        );
        this.escortCaravan.wearHits = this.escortCaravanWearCarry;
      } else {
        this.escortCaravan = null;
      }
      if (this.escortAct === 4) {
        this.escortAct4Scores = { alpha: 0, beta: 0 };
      }
      if (this.escortAct === 5) {
        this.escortKingDiscovered = false;
      }
      this.escortBotDirectives.clear();
      this.rebuildSolidPropBlockedKeys();
    } else {
      this.escortLayout = null;
      this.escortCaravan = null;
      this.escortBotDirectives.clear();
    }

    let ctfAlphaIdx = 0;
    let ctfBetaIdx = 0;
    for (let idx = 0; idx < this.players.length; idx++) {
      const bp = this.players[idx];
      let sp = spawns[idx] ?? spawns[0] ?? generated.playerSpawn;
      if (isEscortMode && generatedEscortLayout) {
        const escLayout = generatedEscortLayout as EscortActLayout;
        if (bp.team === 'beta') {
          sp = escLayout.betaSpawns[ctfBetaIdx % escLayout.betaSpawns.length] ?? sp;
          ctfBetaIdx += 1;
        } else {
          sp = escLayout.alphaSpawns[ctfAlphaIdx % escLayout.alphaSpawns.length] ?? sp;
          ctfAlphaIdx += 1;
        }
        bp.isDead = false;
        bp.defeatTimerMs = 0;
        bp.livesLeft = 99;
        bp.equippedTrapCharges = bp.equippedTrapMaxCharges ?? 1;
        const saved = bp.id ? this.escortSavedUpgrades.get(bp.id) : undefined;
        if (saved) {
          bp.maxBombs = Math.max(bp.maxBombs, saved.maxBombs);
          bp.bombRange = Math.max(bp.bombRange, saved.bombRange);
          bp.speed = Math.max(bp.speed, saved.speed);
          bp.hasShield = saved.hasShield;
          bp.visionLevel = Math.max(bp.visionLevel ?? 0, saved.visionLevel);
          bp.capabilities = [...saved.capabilities];
        }
        if (this.escortAct === 3) {
          this.ensureEscortAct3Capabilities(bp);
        }
        const isKing = this.escortAct === 5 && this.escortKing && bp.id === this.escortKing.playerId;
        bp.isEscortKing = Boolean(isKing);
        if (isKing && this.escortKing) {
          bp.maxHealth = ESCORT_KING_MAX_HP;
          bp.health = ESCORT_KING_MAX_HP;
          bp.hasShield = false;
          bp.speed = Math.min(bp.speed, ESCORT_KING_SPEED);
          bp.bombRange = Math.min(7, bp.bombRange + 1);
          bp.isInvincible = true;
          bp.invincibleTimerMs = 900;
          this.escortKing.hp = ESCORT_KING_MAX_HP;
          this.escortKing.alive = true;
        } else {
          bp.maxHealth = 1;
          bp.health = 1;
        }
      } else if (isCtfMode && generatedCtfBases) {
        if (bp.team === 'beta') {
          sp = generatedCtfBases.betaSpawns[ctfBetaIdx % generatedCtfBases.betaSpawns.length] ?? sp;
          ctfBetaIdx += 1;
        } else {
          sp = generatedCtfBases.alphaSpawns[ctfAlphaIdx % generatedCtfBases.alphaSpawns.length] ?? sp;
          ctfAlphaIdx += 1;
        }
      }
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
      bp.respawnTimerMs = 0;
      bp.ctfCaptures = 0;
      bp.ctfReturns = 0;
      bp.floorLevel = 0;
      bp.accessVisualOffsetPx = 0;
      bp.x = sp.x * TILE_SIZE + (TILE_SIZE - bp.width) / 2;
      bp.y = sp.y * TILE_SIZE + (TILE_SIZE - bp.height) / 2;
      bp.dir = (isCtfMode || isEscortMode)
        ? bp.team === 'beta'
          ? 'left'
          : 'right'
        : sp.y > generated.height / 2
          ? 'up'
          : 'down';
      bp.visionAngle = directionToAngle(bp.dir);
      bp.isMoving = false;
      bp.isDashing = false;
      bp.isJumping = false;
      bp.jumpProgress = 0;
      bp.dashEnergy = bp.maxDashEnergy;
      bp.carryingBombId = null;
      bp.carryingPlayerId = null;
      bp.carriedByPlayerId = null;
      bp.carryPlayerHoldMs = 0;
      bp.thrownPlayerState = null;
      bp.stunnedTimerMs = 0;
      bp.ridingMinecartId = null;
      bp.actionAnim = null;
      bp.wallBump = null;
      bp.wallBumpLockedDir = null;
      bp.wallBumpCooldownMs = 0;
      bp.dashGhostTrails = [];
      bp.isDowned = false;
      bp.reviveProgressMs = 0;
      if (isInfectionMode) {
        bp.isInfected = false;
        bp.infectedAtMs = undefined;
        bp.infectionOrder = undefined;
        bp.knockdownTimerMs = 0;
        bp.knockdownsScored = 0;
        bp.contagionsMade = 0;
        bp.maxBombs = INFECTION_SURVIVOR_BOMBS;
        bp.bombRange = INFECTION_SURVIVOR_RANGE;
        bp.speed = INFECTION_SURVIVOR_SPEED;
        bp.capabilities = [];
        bp.visionLevel = 0;
        bp.hasShield = false;
        bp.pet = null;
        bp.mount = null;
        bp.skullCurse = null;
        bp.bombStock = createInitialBombStock();
        bp.activeBombVariant = 'classic';
        bp.dashEnergy = 0;
        bp.tempBuffs = [];
        bp.team = 'none';
      }
      if (isHotPotatoMode) {
        bp.maxBombs = 0;
        bp.bombRange = this.hotPotatoConfig.blastRange;
        bp.speed = HOT_POTATO_BASE_SPEED;
        bp.capabilities = ['THROW'];
        bp.visionLevel = 4;
        bp.hasShield = false;
        bp.pet = null;
        bp.mount = null;
        bp.skullCurse = null;
        bp.bombStock = createInitialBombStock();
        bp.activeBombVariant = 'classic';
        bp.dashEnergy = bp.maxDashEnergy;
        bp.tempBuffs = [];
        bp.team = 'none';
        bp.hotPotatoPasses = 0;
        bp.hotPotatoMisses = 0;
        bp.hotPotatoRecoveries = 0;
        bp.eliminatedAtMs = undefined;
      }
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

    this.items = isBr || isCtfMode || isEscortMode || isInfectionMode || isHotPotatoMode
      ? []
      : generated.itemSpawns.map((sp) => ({
          id: `item_${this.nextIdCounter++}`,
          gx: sp.gx,
          gy: sp.gy,
          powerupId: sp.powerupId,
          bobPhase: Math.random() * Math.PI * 2,
        }));

    this.trampolines = isCtfMode || isInfectionMode || isHotPotatoMode
      ? []
      : (generated.trampolines || [])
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
    if (isCtfMode || isInfectionMode || isHotPotatoMode) {
      this.conveyors = [];
      this.traps = [];
    } else if (isEscortMode && generatedEscortLayout) {
      const escLayout = generatedEscortLayout as EscortActLayout;
      this.conveyors = [];
      this.traps = escLayout.mageSpawnPoints.map((pt, idx) => ({
        id: `escort_mage_${this.escortAct}_${idx}_${this.nextIdCounter++}`,
        floorLevel: 0,
        gx: pt.x,
        gy: pt.y,
        kind: 'spell_mage' as const,
        phase: 'armed' as const,
        timerMs: 900 + ((idx * 550) % 1800),
        hitEntityIds: new Set<string>(),
        mageSpellKind: MAGE_SPELL_KINDS[(idx + this.escortAct) % MAGE_SPELL_KINDS.length],
        mageAlliedToMonsters: true,
      }));
    } else if (hasCustomConveyors || hasCustomTraps) {
      this.conveyors = (activeMap?.conveyors ?? []).map((b, idx) => ({
        id: `custom_belt_${level}_${idx}`,
        floorLevel: 0,
        gx: b.gx,
        gy: b.gy,
        dir: b.dir,
        speedPxPerSec: b.speedPxPerSec ?? 112,
      }));
      this.traps = (activeMap?.traps ?? [])
        .filter((t) => isValidPressureTrapKind(t.kind))
        .map((t, idx) => {
          const meta = getTrapMetaSafe(t.kind);
          return {
            id: `custom_trap_${level}_${idx}`,
            floorLevel: 0,
            gx: t.gx,
            gy: t.gy,
            kind: t.kind,
            phase: 'armed' as const,
            timerMs:
              t.kind === 'spell_mage'
                ? 1400 + ((idx * 650) % Math.max(800, (meta?.cooldownMs ?? 4200) - 1000))
                : getPeriodicTrapStartTimerMs(meta, idx),
            hitEntityIds: new Set<string>(),
            ...(t.dir ? { dir: t.dir } : {}),
            ...(t.kind === 'gravity_well' ? { activeState: idx % 2 === 0 } : {}),
            ...(t.kind === 'spell_mage'
              ? {
                  mageSpellKind: resolveMageSpellKind(t.mageSpellKind),
                  mageAlliedToMonsters: true,
                }
              : {}),
          };
        });
      // Link custom swap_portal pairs in order
      const customPortals = this.traps.filter((tr) => tr.kind === 'swap_portal');
      for (let i = 0; i + 1 < customPortals.length; i += 2) {
        customPortals[i].linkedId = customPortals[i + 1].id;
        customPortals[i + 1].linkedId = customPortals[i].id;
      }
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
    this.trapProjectiles = [];
    this.bushRustleAlertCooldownMs.clear();
    this.roomDoors.clear();
    this.bossTelegraphs = [];
    this.conveyorCarryStates.clear();
    this.conveyorSparkCooldownMs.clear();
    this.playerManualInputDirs.clear();

    this.playerMinecartDesiredDir.clear();
    this.cartRamCooldownMs.clear();
    const hasVoidCutouts = this.voidMask.some((row) => row.some(Boolean));
    const trackNet = isCtfMode || isInfectionMode || isHotPotatoMode || isBattleRoyale
      ? { rails: [], spawnRails: [] }
      : isEscortMode
        ? generated.rails && generated.rails.length > 0
          ? buildCustomMinecartTrackNetwork(generated.rails, this.tiles)
          : { rails: [], spawnRails: [] }
        : activeMap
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

    // Detect real wall-integrated doorways after rails and mechanics are finalized so doors only
    // sit inside continuous room walls (never between isolated 1x1 checkerboard pillars),
    // and keep frequency strictly minimal so doors stay rare and well separated.
    if (!isCtfMode && !isInfectionMode && !isHotPotatoMode && !isBr && (usingConnectedRooms || generated.width >= 21)) {
      const doorBanKeys = new Set<string>(this.hazardBlockedKeys);
      for (const sz of this.levelPlayerSpawnZones) doorBanKeys.add(`${sz.x},${sz.y}`);
      for (const spPt of spawns) doorBanKeys.add(`${spPt.x},${spPt.y}`);
      for (const esp of generated.enemySpawns ?? []) doorBanKeys.add(`${esp.gx},${esp.gy}`);
      for (const it of this.items) doorBanKeys.add(`${it.gx},${it.gy}`);
      for (const t of this.trampolines) doorBanKeys.add(`${t.gx},${t.gy}`);
      for (const b of this.conveyors) doorBanKeys.add(`${b.gx},${b.gy}`);
      for (const tr of this.traps) doorBanKeys.add(`${tr.gx},${tr.gy}`);

      const candidates: Array<{ gx: number; gy: number; isBlock: boolean; score: number }> = [];
      for (let gy = 2; gy < generated.height - 2; gy++) {
        for (let gx = 2; gx < generated.width - 2; gx++) {
          if (!isRealWallDoorway(this.tiles, gx, gy, this.voidMask)) continue;
          const k = `${gx},${gy}`;
          const tile = this.tiles[gy]?.[gx];
          const isBridgeOrStairs =
            isBridgeFloorKey(this.floorSprites[gy]?.[gx] ?? null) ||
            isBridgeFloorKey(this.platformOverlays[gy]?.[gx] ?? null) ||
            Boolean(this.edgeStairs[gy]?.[gx]);
          if (isBridgeOrStairs) continue;
          if (tile === TileType.BLOCK) {
            candidates.push({ gx, gy, isBlock: true, score: ((gx * 73 + gy * 137 + level * 29) & 1023) });
          } else if (tile === TileType.EMPTY && (usingConnectedRooms || isBr)) {
            if (!this.railMap.has(k) && !doorBanKeys.has(k)) {
              candidates.push({ gx, gy, isBlock: false, score: 2048 + ((gx * 73 + gy * 137 + level * 29) & 1023) });
            }
          }
        }
      }

      candidates.sort((a, b) => a.score - b.score);
      const maxDoors = generated.width >= 29 ? 2 : 1;
      const minDoorSpacing = 8;
      const chosen: Array<{ gx: number; gy: number }> = [];

      for (const c of candidates) {
        if (chosen.length >= maxDoors) break;
        const tooClose = chosen.some(
          (prev) => Math.abs(prev.gx - c.gx) + Math.abs(prev.gy - c.gy) < minDoorSpacing
        );
        if (tooClose) continue;
        if (!c.isBlock) {
          this.tiles[c.gy][c.gx] = TileType.BLOCK;
        }
        this.roomDoors.add(`${c.gx},${c.gy}`);
        chosen.push({ gx: c.gx, gy: c.gy });
      }
    }

    // Populate contextual biome decorations (custom map props or automatic spatial pass),
    // reactive states, combat decals ring, and derived wall/corner/shoreline attachments.
    const decoBlockedCells: GridPoint[] = [];
    for (const t of this.trampolines) decoBlockedCells.push({ x: t.gx, y: t.gy });
    for (const b of this.conveyors) decoBlockedCells.push({ x: b.gx, y: b.gy });
    for (const tr of this.traps) decoBlockedCells.push({ x: tr.gx, y: tr.gy });
    for (const it of this.items) decoBlockedCells.push({ x: it.gx, y: it.gy });
    for (const dk of this.roomDoors) {
      const [dx, dy] = dk.split(',').map(Number);
      if (Number.isFinite(dx) && Number.isFinite(dy)) decoBlockedCells.push({ x: dx, y: dy });
    }
    for (const sk of getAllStableReservedKeys(this.activeStables)) {
      const [sx, sy] = sk.split(',').map(Number);
      if (Number.isFinite(sx) && Number.isFinite(sy)) decoBlockedCells.push({ x: sx, y: sy });
    }
    if (this.escortLayout?.haystacks && this.escortLayout.haystacks.length > 0) {
      for (const hs of this.escortLayout.haystacks) {
        for (let dy = -2; dy <= 2; dy++) {
          for (let dx = -2; dx <= 2; dx++) {
            decoBlockedCells.push({ x: hs.gx + dx, y: hs.gy + dy });
          }
        }
      }
    }

    if (isHotPotatoMode && hotPotatoArenaData) {
      this.activeMapProps = [];
      this.combatDecals = [];
      this.propRuntimeStates = createPropRuntimeStates([]);
      this.rebuildSolidPropBlockedKeys();
      this.contextualDecorations = [];
      this.enemies = [];
      this.boss = null;
      this.hotPotatoSpawns = (hotPotatoArenaData as ReturnType<typeof buildHotPotatoArena>).spawnPoints.map((pt) => ({ ...pt }));
      this.startHotPotatoRound(1);
    } else if (isInfectionMode && infectionArenaData) {
      const inf = infectionArenaData as ReturnType<typeof buildInfectionGreenArena>;
      this.activeMapProps = inf.initialProps.map((p) => ({ ...p }));
      this.combatDecals = [];
      this.propRuntimeStates = createPropRuntimeStates(this.activeMapProps);
      this.rebuildSolidPropBlockedKeys();
      this.contextualDecorations = [];
      this.enemies = [];
      this.boss = null;
      this.infectionState = createInfectionState(this.players.length);
      this.infectionState.infectedBoxGx = inf.infectedBox.x;
      this.infectionState.infectedBoxGy = inf.infectedBox.y;
      const cov = computeVegetationCoverage(this.tiles, this.propRuntimeStates);
      this.infectionState.walkableCount = cov.walkableCount;
      this.infectionState.vegCount = cov.vegCount;
      this.infectionState.vegCoverageRatio = cov.ratio;
    } else {
      if (!activeMap?.props || activeMap.props.length === 0) {
        let seedNum = level * 7919;
        for (let i = 0; i < seed.length; i++) {
          seedNum = Math.imul(seedNum ^ seed.charCodeAt(i), 16777619) >>> 0;
        }
        const mapDecoInput = {
          name: activeMap?.name ?? `stage-${level}`,
          width: generated.width,
          height: generated.height,
          tiles: this.tiles,
          floorTiles: this.floorSprites,
          platformOverlays: this.platformOverlays,
          edgeStairs: this.edgeStairs,
          voidMask: this.voidMask,
          rails: this.rails.map((r) => ({ gx: r.gx, gy: r.gy, kind: 'straight' as const, rotation: 0 as const })),
          customSpawns: spawns,
          wallTheme: this.wallTheme,
          wallThemes: this.wallThemes,
          floorTheme: this.floorTheme,
          floorThemes: this.floorThemes,
        };
        const baseProps = autoDecorateMap(mapDecoInput, seedNum, {
          density: isBattleRoyale || isCtfMode ? 'low' : 'medium',
          layerScope: 'all',
          blockedCells: decoBlockedCells,
          includeTeamFlags: isPvpMode && !isBattleRoyale && !isCtfMode,
        });
        if (isBattleRoyale) {
          // Keep atmospheric wall ornaments while freeing walkable tiles for ~90% tactical bush cover
          const wallProps = baseProps.filter((p) => MAP_PROPS_CATALOG[p.kind]?.layer === 'wall');
          const usedKeys = new Set<string>(wallProps.map((p) => `${p.gx},${p.gy}`));
          const brBushes = generateStealthVegetationPatchProps(mapDecoInput, seedNum + 1337, {
            existingUsed: usedKeys,
            blockedCells: decoBlockedCells,
            targetRatio: 0.45,
            maxCount: generated.width * generated.height,
            denseFill: true,
            allowCorridorsAndAllSurfaces: true,
            preferBushChance: 0.86,
            spawnClearRadius: 0,
          });
          this.activeMapProps = [...wallProps, ...brBushes];
        } else {
          this.activeMapProps = baseProps;
        }
      }
      this.combatDecals = [];
      this.propRuntimeStates = createPropRuntimeStates(this.activeMapProps);
      this.rebuildSolidPropBlockedKeys();
      this.contextualDecorations = computeContextualWallDecorations({
        tiles: this.tiles,
        voidMask: this.voidMask,
        floorTiles: this.floorSprites,
        platformOverlays: this.platformOverlays,
        edgeStairs: this.edgeStairs,
        wallTheme: this.wallTheme,
        wallThemes: this.wallThemes,
        floorTheme: this.floorTheme,
        floorThemes: this.floorThemes,
        existingProps: this.activeMapProps,
        blockedCells: decoBlockedCells,
      });
    }

    if (isInfectionMode || isHotPotatoMode) {
      this.enemies = [];
      this.boss = null;
    } else if (isPvpMode) {
      this.enemies = [];
      this.boss = null;
      if (!isCtfMode && this.mechanicToggles.skullsEnabled) {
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
          (c) => this.tiles[c.y]?.[c.x] === TileType.EMPTY && !this.solidPropBlockedKeys.has(`${c.x},${c.y}`)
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
        for (const sKey of this.solidPropBlockedKeys) enemySpawnBlocked.add(sKey);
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
        for (const sKey of this.solidPropBlockedKeys) echoBlocked.add(sKey);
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
          { canFly: false, blockedTiles: this.getBlockedKeysWithSolidProps(this.hazardBlockedKeys, 0) }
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
    this.keyEHoldActive = false;
    this.keyEHoldMs = 0;
    this.keyEReleaseTriggered = false;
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

    if (this.brState?.spectator.active && !wasDown) {
      if (code === 'ArrowLeft' || code === 'KeyA') {
        this.cycleSpectatorTarget(-1);
        return;
      }
      if (code === 'ArrowRight' || code === 'KeyD') {
        this.cycleSpectatorTarget(1);
        return;
      }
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
      } else if (code === 'KeyG' && !isInputTarget) {
        this.deployEquippedTrap(this.player);
      } else if (code === 'Comma' && !isInputTarget && this.isLocalP2Active()) {
        const p2 = this.players.find((p) => p.controlSlot === 'local2' && !p.isDead && !p.isDowned);
        if (p2) this.deployEquippedTrap(p2);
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
        if (this.isEscortAct3GrabThrowEnabled() && !this.player.pet) {
          this.tryDedicatedGrabOrThrowForPlayer(this.player);
        } else {
          this.startMountActionPress();
        }
      } else if (code === 'KeyC' && !isInputTarget) {
        this.toggleCameraMode();
      }
    }
  }

  private handleKeyUp(e: KeyboardEvent): void {
    this.keysPressed.delete(e.code);
    if (e.code === 'KeyE') {
      this.endMountActionPress();
    }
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
      // Rustle ONLY plants where a Bomberman, monster, boss, or loose beast is standing/moving
      for (const p of this.players) {
        if (p.isDead || p.isDowned || p.isJumping || (p.floorLevel ?? 0) !== 0) continue;
        // In Infection mode, vegetation only rustles when a player actually moves;
        // 3s alerts are emitted exclusively by stepSurvivorVegetationAlert inside updateInfectionMatch.
        if (this.gameMode === 'infection' && (!p.isMoving || (p.knockdownTimerMs ?? 0) > 0)) continue;
        const pgx = Math.floor((p.x + p.width * 0.5) / TILE_SIZE);
        const pgy = Math.floor((p.y + p.height * 0.5) / TILE_SIZE);
        rustlePropsNearEntity(this.propRuntimeStates, pgx, pgy, p.dir ?? 'right');
      }
      for (const m of this.brLooseMounts) {
        const mgx = Math.floor((m.x + 16) / TILE_SIZE);
        const mgy = Math.floor((m.y + 16) / TILE_SIZE);
        rustlePropsNearEntity(this.propRuntimeStates, mgx, mgy, m.dir ?? 'right');
      }
      for (const m of this.stableMounts) {
        if (!m.isFreeRoaming || !m.isMoving) continue;
        const mgx = Math.floor((m.x + 16) / TILE_SIZE);
        const mgy = Math.floor((m.y + 16) / TILE_SIZE);
        rustlePropsNearEntity(this.propRuntimeStates, mgx, mgy, m.dir ?? 'right');
      }
      for (const e of this.enemies) {
        if (e.dying || (e.floorLevel ?? 0) !== 0) continue;
        const egx = Math.floor((e.x + e.width * 0.5) / TILE_SIZE);
        const egy = Math.floor((e.y + e.height * 0.5) / TILE_SIZE);
        rustlePropsNearEntity(this.propRuntimeStates, egx, egy, e.dir ?? 'right');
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

    // Timed competitive matches (FFA & 2v2 only; Battle Royale ends by storm/elimination)
    const modeDef = getGameModeDef(this.gameMode);
    const activeDurationMs = this.activeRuleset
      ? this.activeRuleset.matchDurationSec * 1000
      : modeDef.matchDurationMs;
    if (this.sessionPolicy.endsOnTimer && this.gameMode !== 'battleroyale' && activeDurationMs > 0) {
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

    // Battle Royale pre-match 3-2-1 drop countdown
    if (this.gameMode === 'battleroyale' && this.brState && this.brState.startCountdownMs > 0) {
      this.brState.startCountdownMs = Math.max(0, this.brState.startCountdownMs - dtMs);
      const secNow = Math.ceil(this.brState.startCountdownMs / 1000);
      if (secNow > 0 && secNow !== this.lastBrCountdownSec) {
        this.lastBrCountdownSec = secNow;
        audioController.playSfx('click');
      }
      this.updateFloaters(dtMs);
      this.hudThrottleMs += dtMs;
      if (this.hudThrottleMs >= 100 || this.brState.startCountdownMs <= 0) {
        this.hudThrottleMs = 0;
        this.emitHud(this.brState.startCountdownMs <= 0);
      }
      if (this.brState.startCountdownMs <= 0) {
        this.lastBrCountdownSec = 0;
        audioController.playSfx('exit');
        this.callbacks.onToast({
          icon: '★',
          name: '¡BATTLE ROYALE INICIADO!',
          desc: '8 Bombers · ¡Sobreviví a la tormenta!',
          color: '#e879f9',
        });
      }
      return;
    }

    if (this.keyEHoldActive) {
      if (!this.player.pet || this.player.isDead || this.player.isDowned || this.player.ridingMinecartId || this.deathCooldownMs > 0) {
        this.keyEHoldActive = false;
        this.keyEHoldMs = 0;
        this.keyEReleaseTriggered = false;
      } else {
        this.keyEHoldMs += dtMs;
        if (this.keyEHoldMs >= this.HOLD_TO_RELEASE_MOUNT_MS && !this.keyEReleaseTriggered) {
          this.keyEReleaseTriggered = true;
          this.keyEHoldActive = false;
          this.keyEHoldMs = 0;
          this.releasePetForPlayer(this.player, true);
        }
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

    if (this.gameMode === 'battleroyale' && this.brState && this.deathCooldownMs <= 0) {
      this.updateBattleRoyale(simDtMs);
      this.updateBrLooseMounts(simDtMs, simDtSec);
    }

    if (this.stableMounts.length > 0 && this.deathCooldownMs <= 0) {
      this.updateStableMounts(simDtMs, simDtSec);
    }

    if (this.gameMode === 'ctf4v4' && this.ctfState && this.deathCooldownMs <= 0) {
      this.updateCtfMatch(simDtMs);
    }

    if (this.gameMode === 'escort4v4' && this.escortLayout && this.deathCooldownMs <= 0) {
      this.updateEscortMatch(simDtMs);
    }

    if (this.gameMode === 'infection' && this.infectionState && this.deathCooldownMs <= 0) {
      this.updateInfectionMatch(simDtMs);
    }

    if (this.gameMode === 'hotpotato' && this.hotPotatoState && this.deathCooldownMs <= 0) {
      this.updateHotPotatoMatch(simDtMs);
    }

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
    const hudIntervalMs = this.keyEHoldActive ? 50 : 100;
    if (this.hudThrottleMs >= hudIntervalMs) {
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

  private updateCtfMatch(dtMs: number): void {
    const ctf = this.ctfState;
    if (!ctf) return;
    const step = stepCtfMatchState(ctf, this.players, dtMs, TILE_SIZE);
    this.teamScores = { ...ctf.captures };

    for (const ev of step.events) {
      if (ev.kind === 'pickup') {
        const flagColor = ev.flagTeam === 'alpha' ? '#38bdf8' : '#fb7185';
        const px = (ev.gx + 0.5) * TILE_SIZE;
        const py = (ev.gy + 0.5) * TILE_SIZE;
        audioController.playSfx('flagGrab');
        this.emitWorldRingPx(px, py, flagColor, 46, 0.35);
        this.emitWorldBurstPx(px, py, flagColor, 14, 1.0);
        this.spawnFloater('¡BANDERA ROBADA!', px, py - 14, flagColor);
        const carrier = this.players.find((p) => p.id === ev.playerId);
        if (carrier) this.addScoreForPlayer(carrier, 40);
        this.callbacks.onToast({
          icon: '⚑',
          name: `${ev.team === 'alpha' ? 'AZUL' : 'ROJO'} ROBÓ LA BANDERA`,
          desc: `${ev.playerName} lleva la bandera ${ev.flagTeam === 'alpha' ? 'Azul' : 'Roja'}`,
          color: ev.team === 'alpha' ? '#38bdf8' : '#fb7185',
        });
      } else if (ev.kind === 'return') {
        const flagColor = ev.flagTeam === 'alpha' ? '#38bdf8' : '#fb7185';
        const px = (ev.gx + 0.5) * TILE_SIZE;
        const py = (ev.gy + 0.5) * TILE_SIZE;
        audioController.playSfx('flagReturn');
        this.emitWorldRingPx(px, py, flagColor, 44, 0.32);
        this.spawnFloater('¡RECUPERADA!', px, py - 14, flagColor);
        const rescuer = this.players.find((p) => p.id === ev.playerId);
        if (rescuer) {
          rescuer.ctfReturns = (rescuer.ctfReturns ?? 0) + 1;
          this.addScoreForPlayer(rescuer, 75);
        }
        this.callbacks.onToast({
          icon: '↩',
          name: `BANDERA ${ev.flagTeam === 'alpha' ? 'AZUL' : 'ROJA'} RECUPERADA`,
          desc: `${ev.playerName} devolvió la bandera a su base`,
          color: flagColor,
        });
      } else if (ev.kind === 'auto_return') {
        const flagColor = ev.flagTeam === 'alpha' ? '#38bdf8' : '#fb7185';
        const px = (ev.gx + 0.5) * TILE_SIZE;
        const py = (ev.gy + 0.5) * TILE_SIZE;
        audioController.playSfx('flagReturn');
        this.emitWorldRingPx(px, py, flagColor, 38, 0.3);
        this.spawnFloater('BANDERA EN BASE', px, py - 12, flagColor);
      } else if (ev.kind === 'capture') {
        const scoreColor = ev.scoringTeam === 'alpha' ? '#38bdf8' : '#fb7185';
        const basePt = ev.scoringTeam === 'alpha' ? this.ctfBases?.alphaBase : this.ctfBases?.betaBase;
        const px = ((basePt?.x ?? 14) + 0.5) * TILE_SIZE;
        const py = ((basePt?.y ?? 7) + 0.5) * TILE_SIZE;
        audioController.playSfx('flagScore');
        this.emitWorldRingPx(px, py, scoreColor, 68, 0.42);
        this.emitWorldBurstPx(px, py, '#fbbf24', 24, 1.25);
        this.spawnFloater('¡CAPTURA!', px, py - 16, '#fbbf24');
        const scorer = this.players.find((p) => p.id === ev.playerId);
        if (scorer) {
          scorer.ctfCaptures = (scorer.ctfCaptures ?? 0) + 1;
          this.addScoreForPlayer(scorer, 250);
        }
        this.callbacks.onToast({
          icon: '★',
          name: `¡CAPTURA ${ev.scoringTeam === 'alpha' ? 'AZUL' : 'ROJO'}!`,
          desc: `${ev.playerName} anotó · Azul ${ev.capturesAlpha} - ${ev.capturesBeta} Rojo`,
          color: scoreColor,
        });
      }
    }

    if (step.events.length > 0) {
      this.emitHud(true);
    }

    if (step.winnerTeam) {
      const outcome = resolveCtfWinner(ctf, this.players, false);
      this.pendingVictory = outcome.victory;
      this.pendingDeathCause = outcome.causeLabel;
      this.lastWinnerBannerLabel = outcome.bannerLabel;
      this.deathCooldownMs = 850;
      this.emitHud(true);
    }
  }

  private saveEscortPlayerUpgrades(): void {
    for (const bp of this.players) {
      if (!bp.id) continue;
      this.escortSavedUpgrades.set(bp.id, {
        maxBombs: bp.maxBombs,
        bombRange: bp.bombRange,
        speed: bp.speed,
        hasShield: bp.hasShield,
        visionLevel: bp.visionLevel ?? 0,
        capabilities: [...bp.capabilities],
      });
    }
  }

  private beginEscortActTransition(nextAct: EscortActNumber, subtitle: string): void {
    this.saveEscortPlayerUpgrades();
    if (this.escortCaravan) {
      this.escortCaravanHpCarry = ESCORT_CARAVAN_MAX_HP;
      this.escortCaravanWearCarry = this.escortCaravan.wearHits ?? 0;
    }
    this.escortPhase = 'act_transition';
    this.escortTransitionTimerMs = ESCORT_TRANSITION_MS;
    const def = getEscortActDef(nextAct);
    this.escortTransitionTitle = `ACTO ${def.roman} — ${def.title.toUpperCase()}`;
    this.escortTransitionSubtitle = subtitle;
    this.escortAct = nextAct;
    audioController.playSfx(nextAct === 5 ? 'flagScore' : 'reward');
    this.callbacks.onToast({
      icon: nextAct === 5 ? '♛' : '▶',
      name: this.escortTransitionTitle,
      desc: subtitle,
      color: nextAct === 5 ? '#fbbf24' : '#f59e0b',
    });
    this.emitHud(true);
  }

  private finishEscortMatch(winnerTeam: EscortTeamId, causeLabel: string, bannerLabel: string): void {
    if (this.deathCooldownMs > 0) return;
    this.pendingVictory = winnerTeam === this.escortPlayerTeam;
    this.pendingDeathCause = causeLabel;
    this.lastWinnerBannerLabel = bannerLabel;
    this.deathCooldownMs = 950;
    audioController.playSfx(this.pendingVictory ? 'flagScore' : 'bossLunge');
    this.emitHud(true);
  }

  private updateEscortMatch(dtMs: number): void {
    const layout = this.escortLayout;
    if (!layout) return;

    if (this.escortPhase === 'act_transition') {
      this.escortTransitionTimerMs = Math.max(0, this.escortTransitionTimerMs - dtMs);
      if (this.escortTransitionTimerMs <= 0) {
        this.escortPhase = 'playing';
        this.loadLevel(this.escortAct, `${this.seed}|act:${this.escortAct}`);
        if (this.escortAct === 5 && this.escortKing) {
          const kingPlayer = this.players.find((p) => p.id === this.escortKing?.playerId);
          if (kingPlayer) {
            const kx = kingPlayer.x + kingPlayer.width / 2;
            const ky = kingPlayer.y + kingPlayer.height / 2;
            audioController.playSfx('flagScore');
            this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.28);
            this.emitWorldRingPx(kx, ky, '#fde047', 68, 0.45);
            this.emitWorldRingPx(kx, ky, '#fbbf24', 104, 0.65);
            this.emitWorldBurstPx(kx, ky, '#fbbf24', 24, 1.2, 0);
            this.spawnFloater('¡EL REY MINERO!', kx, kingPlayer.y - 24, '#fde047');
            const isAttacker = this.escortPlayerTeam !== this.escortKing.team;
            this.callbacks.onToast({
              icon: isAttacker ? '?' : '♛',
              name: isAttacker ? '¡EMBOSCADA OCULTA!' : '¡BASTIÓN DEL REY!',
              desc: isAttacker
                ? 'Ábranse paso entre las cajas para encontrar al Rey Minero'
                : 'No abran las cajas: mantengan la sorpresa hasta que entren',
              color: '#fbbf24',
            });
          }
        }
        this.emitHud(true);
      }
      return;
    }

    this.escortActElapsedMs += dtMs;
    this.escortActTimerMs = Math.max(0, this.escortActTimerMs - dtMs);

    // Act V ambush discovery check: attackers reveal the Miner King once close or with clear line-of-sight
    if (this.escortAct === 5 && this.escortKing?.alive && !this.escortKingDiscovered) {
      const kingPlayer = this.players.find((pl) => pl.id === this.escortKing?.playerId && !pl.isDead);
      if (kingPlayer) {
        const kgx = Math.floor((kingPlayer.x + kingPlayer.width / 2) / TILE_SIZE);
        const kgy = Math.floor((kingPlayer.y + kingPlayer.height / 2) / TILE_SIZE);
        const hasLineOfSight = (ax: number, ay: number, bx: number, by: number): boolean => {
          const steps = Math.max(Math.abs(bx - ax), Math.abs(by - ay));
          if (steps <= 1) return true;
          for (let s = 1; s < steps; s++) {
            const tx = Math.round(ax + ((bx - ax) * s) / steps);
            const ty = Math.round(ay + ((by - ay) * s) / steps);
            if (this.tiles[ty]?.[tx] !== TileType.EMPTY) return false;
          }
          return true;
        };
        const discoveredNow = this.players.some((pl) => {
          if (pl.isDead || pl.isDowned || pl.team === this.escortKing?.team) return false;
          const pgx = Math.floor((pl.x + pl.width / 2) / TILE_SIZE);
          const pgy = Math.floor((pl.y + pl.height / 2) / TILE_SIZE);
          const dist = Math.hypot(pgx - kgx, pgy - kgy);
          return dist <= 3.2 || (dist <= 6.5 && hasLineOfSight(pgx, pgy, kgx, kgy));
        });
        if (discoveredNow) {
          this.escortKingDiscovered = true;
          const kx = kingPlayer.x + kingPlayer.width / 2;
          const ky = kingPlayer.y + kingPlayer.height / 2;
          this.playWorldSfx('bossLunge', kx, ky, (kingPlayer.floorLevel ?? 0) as FloorLevel);
          this.addWorldShake(0.35, kx, ky, (kingPlayer.floorLevel ?? 0) as FloorLevel);
          this.emitWorldRingPx(kx, ky, '#fb7185', 86, 0.5);
          this.emitWorldBurstPx(kx, ky, '#fde047', 22, 1.25, 0);
          this.spawnFloater('¡EMBOSCADA! ¡EL REY!', kx, ky - 22, '#fbbf24');
          this.callbacks.onToast({
            icon: '!',
            name: '¡REY MINERO DESCUBIERTO!',
            desc: '¡Todos los atacantes convergen sobre el bastión!',
            color: '#fb7185',
          });
          this.emitHud(true);
        }
      }
    }

    // Compute live coordinated squad directives for all 7 bots!
    this.escortBotDirectives = resolveEscortSquadDirectives({
      act: this.escortAct,
      phase: this.escortPhase,
      players: this.players,
      caravan: this.escortCaravan,
      route: layout.route,
      checkpointSwitch: layout.checkpointSwitch,
      haystacks: layout.haystacks,
      king: this.escortKing,
      kingDiscovered: this.escortKingDiscovered,
      warStats: this.escortWarStats,
      tiles: this.tiles,
      mapWidth: this.tiles[0]?.length ?? 15,
      mapHeight: this.tiles.length,
      actElapsedMs: this.escortActElapsedMs,
    });
    for (const bp of this.players) {
      if (!bp.id) continue;
      bp.escortBotRoleLabel = this.escortBotDirectives.get(bp.id)?.roleLabel;
      bp.escortWarScore = computeEscortWarScore(this.escortWarStats[bp.id]);
    }

    // Update Act III fortified haystack sectors (passive fire combustion, defender smothering, collapse animation)
    if (layout.haystacks && layout.haystacks.length > 0) {
      const hayStep = stepEscortHaystacks({
        haystacks: layout.haystacks,
        players: this.players,
        dtMs,
      });
      if (hayStep.newlyDestroyedIds.length > 0) {
        this.rebuildSolidPropBlockedKeys();
        for (const hid of hayStep.newlyDestroyedIds) {
          const hs = layout.haystacks.find((h) => h.id === hid);
          if (!hs) continue;
          const hx = (hs.gx + 0.5) * TILE_SIZE;
          const hy = (hs.gy + 0.5) * TILE_SIZE;
          this.playWorldSfx('boom', hx, hy, 0);
          this.addWorldShake(0.42, hx, hy, 0);
          this.spawnFloater(`¡${hs.label.toUpperCase()} DESPEJADO!`, hx, hy - 28, '#34d399', 0);
          const remaining = layout.haystacks.filter((h) => h.status !== 'destroyed').length;
          this.callbacks.onToast({
            icon: '🔥',
            name: `${hs.label.toUpperCase()} DESTRUIDO`,
            desc:
              remaining > 0
                ? `Queda ${remaining} pila de paja bloqueando el recorrido`
                : '¡Camino despejado! Escoltá la caravana hasta la salida',
            color: '#f59e0b',
          });
        }
        this.emitHud(true);
      }
    }

    // Update Act II checkpoint switch
    if (layout.checkpointSwitch) {
      const swStep = stepEscortCheckpointSwitch({
        checkpointSwitch: layout.checkpointSwitch,
        players: this.players,
        dtMs,
      });
      for (const actId of swStep.activatorIds) {
        const entry = this.escortWarStats[actId] ?? (this.escortWarStats[actId] = createEmptyEscortWarStat());
        entry.switchProgress += dtMs / 4500;
      }
      if (swStep.justActivated) {
        const sx = (layout.checkpointSwitch.gx + 0.5) * TILE_SIZE;
        const sy = (layout.checkpointSwitch.gy + 0.5) * TILE_SIZE;
        audioController.playSfx('flagScore');
        this.emitWorldRingPx(sx, sy, '#34d399', 64, 0.42);
        this.emitWorldBurstPx(sx, sy, '#34d399', 22, 1.15);
        this.spawnFloater('¡VÍAS HABILITADAS!', sx, sy - 16, '#34d399');
        this.callbacks.onToast({
          icon: '✓',
          name: 'MECANISMO ACTIVADO',
          desc: 'La caravana vuelve a avanzar hacia la salida',
          color: '#34d399',
        });
        this.emitHud(true);
      }
    }

    // Update Acts I–III caravan movement
    if (this.escortCaravan && layout.route.length >= 2) {
      const step = stepEscortCaravan({
        caravan: this.escortCaravan,
        route: layout.route,
        tiles: this.tiles,
        players: this.players,
        checkpointSwitch: layout.checkpointSwitch,
        switchRailGateTile: layout.switchRailGateTile,
        haystacks: layout.haystacks,
        dtMs,
      });
      const dtSec = dtMs / 1000;
      for (const id of step.escortIdsInZone) {
        const entry = this.escortWarStats[id] ?? (this.escortWarStats[id] = createEmptyEscortWarStat());
        entry.objectiveSec += dtSec;
      }
      for (const id of step.defenderIdsInZone) {
        const entry = this.escortWarStats[id] ?? (this.escortWarStats[id] = createEmptyEscortWarStat());
        entry.objectiveSec += dtSec * 0.9;
      }

      if (step.reachedExit) {
        const nextAct = (this.escortAct + 1) as EscortActNumber;
        const subtitle =
          nextAct === 2
            ? 'La caravana llegó al puesto ferroviario'
            : nextAct === 3
              ? '¡Cruzando el puente fortificado enemigo!'
              : 'Batalla campal 4v4: si ganan los defensores, termina la guerra';
        this.beginEscortActTransition(nextAct, subtitle);
        return;
      }

      if (this.escortActTimerMs <= 0) {
        this.finishEscortMatch(
          'beta',
          `Tiempo agotado en Acto ${getEscortActDef(this.escortAct).roman}`,
          '¡VICTORIA DE LOS DEFENSORES!'
        );
        return;
      }
    }

    // Act IV -> Batalla campal: Defenders winning ends the war; Defenders losing crowns best Defender as Rey Minero -> Act V
    if (this.escortAct === 4 && this.escortActTimerMs <= 0) {
      for (const bp of this.players) {
        if (!bp.isDead && bp.id) {
          const entry = this.escortWarStats[bp.id] ?? (this.escortWarStats[bp.id] = createEmptyEscortWarStat());
          entry.act4SurvivalBonus += 100;
        }
      }
      const outcome = resolveEscortAct4Outcome({
        act4Scores: this.escortAct4Scores,
        players: this.players,
        warStats: this.escortWarStats,
      });
      if (!outcome.advanceToAct5) {
        this.finishEscortMatch(outcome.winner, outcome.causeLabel, outcome.bannerLabel);
        return;
      }
      this.escortKing = selectEscortKing(this.players, this.escortWarStats);
      this.beginEscortActTransition(
        5,
        `${this.escortKing.playerName} (mejor defensor) se corona Rey Minero`
      );
      return;
    }

    // Act V timeout -> King survives and wins the war!
    if (this.escortAct === 5 && this.escortKing) {
      if (!this.escortKing.alive) {
        const hunterTeam: EscortTeamId = this.escortKing.team === 'alpha' ? 'beta' : 'alpha';
        this.finishEscortMatch(
          hunterTeam,
          `El Rey ${this.escortKing.playerName} cayó en combate`,
          hunterTeam === 'alpha' ? '¡VICTORIA DE LOS ESCOLTAS!' : '¡VICTORIA DE LOS DEFENSORES!'
        );
        return;
      }
      if (this.escortActTimerMs <= 0) {
        this.finishEscortMatch(
          this.escortKing.team,
          `El Rey ${this.escortKing.playerName} sobrevivió al asedio`,
          this.escortKing.team === 'alpha' ? '¡EL REY RESISTIÓ · ESCOLTA GANA!' : '¡EL REY RESISTIÓ · DEFENSORES GANAN!'
        );
      }
    }
  }

  private finishTimedMatch(): void {
    if (this.gameMode === 'battleroyale' || this.gameMode === 'ctf4v4' || this.gameMode === 'escort4v4') return;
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
      this.emitWorldBurstPx((gx + 0.5) * TILE_SIZE, (gy + 0.5) * TILE_SIZE, '#34d399', 10, 0.85);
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
    for (const key of this.solidPropBlockedKeys) blockedSpawnTiles.add(key);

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

      this.emitWorldBurstPx((sp.x + 0.5) * TILE_SIZE, (sp.y + 0.5) * TILE_SIZE, '#c084fc', 10, 0.9);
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
        { canFly: false, blockedTiles: this.getBlockedKeysWithSolidProps(this.hazardBlockedKeys, 0) }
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
        this.playWorldSfx('reward', p.x + p.width / 2, p.y + p.height / 2, (p.floorLevel ?? 0) as FloorLevel);
      }
      this.emitWorldBurstPx(
        p.x + p.width / 2,
        p.y + p.height / 2,
        def.bodyColor,
        14,
        0.95,
        (p.floorLevel ?? 0) as 0 | 1
      );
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

    // Battle Royale transport-only mounts: ride stamina drains while mounted; bucks off & flees with own HP!
    if (pet.brTransportOnly) {
      pet.dangerAlert = this.bombs.some((b) => {
        if (b.state === 'CARRIED' || b.timerMs > 1050) return false;
        const refGx = Math.floor(((pet.mounted ? p.x : pet.x) + 16) / TILE_SIZE);
        const refGy = Math.floor(((pet.mounted ? p.y : pet.y) + 16) / TILE_SIZE);
        const dx = Math.abs(b.gx - refGx);
        const dy = Math.abs(b.gy - refGy);
        return (dx === 0 && dy <= b.range) || (dy === 0 && dx <= b.range);
      });
      const maxStamina = pet.maxStaminaMs ?? BR_MOUNT_MAX_RIDE_MS;
      if (pet.mounted && pet.status === 'healthy' && !pet.fleeing) {
        pet.staminaMs = Math.max(0, (pet.staminaMs ?? maxStamina) - dtMs);
        pet.x = p.x;
        pet.y = p.y;
        pet.dir = p.dir;
        pet.isMoving = p.isMoving;
        pet.walkCycle = p.walkCycle;
        p.mount = 'beast';
        if (pet.staminaMs <= 0) {
          pet.mounted = false;
          pet.fleeing = true;
          pet.fleeTimerMs = BR_MOUNT_FLEE_LIFE_MS;
          pet.maxFleeTimerMs = BR_MOUNT_FLEE_LIFE_MS;
          pet.hp = pet.hp ?? BR_MOUNT_MAX_HP;
          pet.maxHp = pet.maxHp ?? BR_MOUNT_MAX_HP;
          pet.invincibleTimerMs = 500;
          pet.dir = OPPOSITE_DIR[p.dir];
          pet.x = p.x;
          pet.y = p.y;
          p.mount = null;
          p.mountTransition = createMountTransitionState('dismount', p.dir);
          this.brLooseMounts.push(pet);
          p.pet = null;
          this.petOwnerTiles.delete(ownerKey);
          this.emitWorldBurstPx(
            p.x + p.width / 2,
            p.y + p.height / 2,
            def.accentColor,
            14,
            1.0,
            (p.floorLevel ?? 0) as 0 | 1
          );
          this.spawnFloater('¡SE CANSÓ Y HUYE!', p.x + p.width / 2, p.y - 10, '#fbbf24');
          if (isHuman) {
            this.playWorldSfx('dash', p.x + p.width / 2, p.y + p.height / 2, (p.floorLevel ?? 0) as FloorLevel);
            this.callbacks.onToast({
              icon: '🐾',
              name: `${def.name.toUpperCase()} SE ESCAPÓ`,
              desc: 'Pasaste demasiado tiempo montado. Ahora corre libre con vida propia.',
              color: '#fbbf24',
            });
          }
          if (p === this.player) {
            this.emitHud(true);
          }
        }
        return;
      }
      // Recover stamina gently while walking on foot alongside owner
      if (!pet.mounted && !pet.fleeing && pet.status === 'healthy') {
        pet.staminaMs = Math.min(maxStamina, (pet.staminaMs ?? maxStamina) + dtMs * 0.65);
      }
    }

    // Emerald passive magnet (collects revealed items within radius when healthy; disabled for BR transport mounts)
    if (!pet.brTransportOnly && pet.status === 'healthy' && bonuses.magnetRadiusTiles > 0) {
      const magPx = bonuses.magnetRadiusTiles * TILE_SIZE;
      for (let i = this.items.length - 1; i >= 0; i--) {
        const item = this.items[i];
        if (item.isCure) continue;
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
    const ownerFloor = (p.floorLevel ?? 0) as FloorLevel;
    const followDanger = this.bombs.length > 0 || this.explosions.length > 0 ? this.getDangerousTileSet(ownerFloor) : undefined;
    const prevCycleStep = Math.floor(pet.walkCycle / Math.PI);
    const followRes = stepPetFollowMovement({
      pet,
      tiles: this.getTilesForFloorLevel(ownerFloor),
      ownerX: p.x,
      ownerY: p.y,
      ownerWidth: p.width,
      ownerHeight: p.height,
      ownerDir: p.dir,
      ownerSpeedPxPerSec,
      dtSec,
      lastOwnerTile: ownerTileEntry.prev,
      solidPropKeys: this.getFloor0SolidPropKeys(ownerFloor),
      dangerTiles: followDanger,
    });
    if (followRes.moved && pet.isMoving && Math.floor(pet.walkCycle / Math.PI) !== prevCycleStep) {
      this.renderer.spawnStepDustPx(
        pet.x + 16,
        pet.y + 30,
        def.accentColor,
        2,
        ownerFloor as 0 | 1
      );
    }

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
        this.emitWorldBurstPx(pet.x + 16, pet.y + 16, def.bodyColor, 18, 1.1, (p.floorLevel ?? 0) as 0 | 1);
        this.spawnFloater('MASCOTA PERDIDA', pet.x + 16, pet.y - 6, '#fb7185');
        if (isHuman) {
          this.playWorldSfx('hurt', pet.x + 16, pet.y + 16, (p.floorLevel ?? 0) as FloorLevel);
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
    if ((p.crumbleSlowTimerMs ?? 0) > 0) {
      speed = Math.max(1.2, +(speed * 0.5).toFixed(2));
    }
    if (this.gameMode === 'escort4v4' && this.escortAct === 5 && p.isEscortKing) {
      speed = Math.min(speed, ESCORT_KING_SPEED);
    }
    if (this.gameMode === 'infection') {
      const knockedDown = (p.knockdownTimerMs ?? 0) > 0;
      const isInf = Boolean(p.isInfected);
      return {
        maxBombs: isInf || knockedDown ? 0 : INFECTION_SURVIVOR_BOMBS,
        bombRange: INFECTION_SURVIVOR_RANGE,
        speed: knockedDown ? 0 : (isInf ? INFECTION_INFECTED_SPEED : INFECTION_SURVIVOR_SPEED),
        canKick: false,
        visionTilesBonus: 0,
        magnetRadiusTiles: 0,
        multiplier: 1,
        hasTempShield: false,
      };
    }
    if (this.gameMode === 'hotpotato') {
      const isOwner = Boolean(this.hotPotatoState && p.id && this.hotPotatoState.ownerId === p.id);
      return {
        maxBombs: 0,
        bombRange: this.hotPotatoState?.blastRange ?? this.hotPotatoConfig.blastRange,
        speed: isOwner ? HOT_POTATO_CARRIER_SPEED : HOT_POTATO_BASE_SPEED,
        canKick: false,
        visionTilesBonus: 8,
        magnetRadiusTiles: 0,
        multiplier: 1,
        hasTempShield: false,
      };
    }
    return {
      ...base,
      maxBombs,
      bombRange,
      speed,
      canKick: this.gameMode === 'battleroyale' ? false : base.canKick,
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
    this.tickStaticDangerCache.clear();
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
        if (
          (this.gameMode === 'ctf4v4' && this.ctfBases && this.deathCooldownMs <= 0) ||
          (this.gameMode === 'escort4v4' &&
            this.escortLayout &&
            this.escortPhase === 'playing' &&
            this.deathCooldownMs <= 0 &&
            !(this.escortAct === 5 && bp.isEscortKing))
        ) {
          bp.respawnTimerMs = Math.max(0, (bp.respawnTimerMs ?? 0) - dtMs);
          if (bp.respawnTimerMs <= 0) {
            const baseSpawns =
              this.gameMode === 'escort4v4' && this.escortLayout
                ? bp.team === 'beta'
                  ? this.escortLayout.betaSpawns
                  : this.escortLayout.alphaSpawns
                : bp.team === 'beta'
                  ? this.ctfBases!.betaSpawns
                  : this.ctfBases!.alphaSpawns;
            const slotIdx = Math.max(0, (bp.spawnCornerIndex ?? 0) % Math.max(1, baseSpawns.length));
            const sp =
              this.gameMode === 'escort4v4'
                ? pickEscortRespawnTile({
                    team: bp.team === 'beta' ? 'beta' : 'alpha',
                    slotIdx,
                    baseSpawns,
                    caravan: this.escortCaravan,
                  })
                : (baseSpawns[slotIdx] ?? baseSpawns[0]);
            if (sp) {
              if (this.tiles[sp.y]?.[sp.x] === TileType.BLOCK && !this.voidMask[sp.y]?.[sp.x]) {
                this.tiles[sp.y][sp.x] = TileType.EMPTY;
              }
              bp.isDead = false;
              bp.defeatTimerMs = 0;
              bp.respawnTimerMs = 0;
              bp.livesLeft = 99;
              if (this.gameMode === 'ctf4v4') {
                applyCtfClassLoadout(bp, bp.ctfClassId ?? 'tactician');
              } else {
                bp.health = 1;
                bp.maxHealth = 1;
                bp.equippedTrapCharges = Math.max(bp.equippedTrapCharges ?? 0, 1);
              }
              bp.x = sp.x * TILE_SIZE + (TILE_SIZE - bp.width) / 2;
              bp.y = sp.y * TILE_SIZE + (TILE_SIZE - bp.height) / 2;
              bp.dir = bp.team === 'beta' ? 'left' : 'right';
              bp.visionAngle = directionToAngle(bp.dir);
              bp.isMoving = false;
              bp.isDashing = false;
              bp.isJumping = false;
              bp.jumpProgress = 0;
              bp.dashEnergy = bp.maxDashEnergy;
              bp.carryingBombId = null;
              bp.carryingPlayerId = null;
              bp.carriedByPlayerId = null;
              bp.carryPlayerHoldMs = 0;
              bp.thrownPlayerState = null;
              bp.stunnedTimerMs = 0;
              if (this.gameMode === 'escort4v4' && this.escortAct === 3) {
                this.ensureEscortAct3Capabilities(bp);
              }
              bp.actionAnim = null;
              bp.wallBump = null;
              bp.wallBumpLockedDir = null;
              bp.wallBumpCooldownMs = 0;
              bp.isInvincible = true;
              bp.invincibleTimerMs =
                this.gameMode === 'escort4v4' ? ESCORT_RESPAWN_INVULN_MS : CTF_RESPAWN_INVINCIBLE_MS;
              bp.hitFlashMs = 0;
              bp.botObjective = undefined;
              const rx = bp.x + bp.width / 2;
              const ry = bp.y + bp.height / 2;
              const teamColor = bp.team === 'beta' ? '#fb7185' : '#38bdf8';
              const rFloor = (bp.floorLevel ?? 0) as FloorLevel;
              this.emitWorldRingPx(rx, ry, teamColor, 40, 0.3, rFloor as 0 | 1);
              this.emitWorldBurstPx(rx, ry, teamColor, 12, 0.9, rFloor as 0 | 1);
              this.spawnFloater('¡REAPARICIÓN!', rx, bp.y - 10, teamColor);
              if (bp === this.player) {
                this.playWorldSfx('dash', rx, ry, rFloor);
              }
              this.emitHud(true);
            }
          }
        }
        continue;
      }

      // Escort Act III: thrown rival ballistic arc flight
      if (bp.thrownPlayerState) {
        const ts = bp.thrownPlayerState;
        ts.progress = Math.min(1, ts.progress + dtMs / Math.max(120, ts.durationMs));
        const endPx = (ts.targetGx + 0.5) * TILE_SIZE;
        const endPy = (ts.targetGy + 0.5) * TILE_SIZE;
        const easeT = 1 - Math.pow(1 - ts.progress, 1.3);
        const curPx = ts.startPx + (endPx - ts.startPx) * easeT;
        const curPy = ts.startPy + (endPy - ts.startPy) * easeT;
        bp.x = curPx - bp.width / 2;
        bp.y = curPy - bp.height / 2;
        bp.isMoving = false;
        bp.hitFlashMs = Math.max(0, bp.hitFlashMs - dtMs);
        if (ts.progress >= 1) {
          bp.thrownPlayerState = null;
          bp.stunnedTimerMs = ESCORT_RIVAL_THROW_STUN_MS;
          bp.squashX = 1.24;
          bp.squashY = 0.78;
          this.playWorldSfx('wallBump', curPx, curPy, (bp.floorLevel ?? 0) as FloorLevel);
          this.emitWorldBurstPx(curPx, curPy + 6, '#e2e8f0', 8, 0.65, (bp.floorLevel ?? 0) as 0 | 1);
          this.spawnFloater('¡ATURDIDO!', curPx, bp.y - 14, '#fbbf24', (bp.floorLevel ?? 0) as FloorLevel);
        }
        continue;
      }

      // Escort Act III: carried rival locked overhead of carrier
      if (bp.carriedByPlayerId) {
        const carrier = this.players.find((pl) => pl.id === bp.carriedByPlayerId && !pl.isDead && !pl.isDowned);
        if (!carrier || carrier.carryingPlayerId !== bp.id) {
          bp.carriedByPlayerId = null;
        } else {
          bp.x = carrier.x;
          bp.y = carrier.y;
          bp.isMoving = false;
          bp.hitFlashMs = Math.max(0, bp.hitFlashMs - dtMs);
          continue;
        }
      }

      // Escort Act III: auto-throw / auto-release if carrier holds rival past max duration
      if (bp.carryingPlayerId) {
        bp.carryPlayerHoldMs = (bp.carryPlayerHoldMs ?? 0) + dtMs;
        if (bp.carryPlayerHoldMs >= ESCORT_RIVAL_HOLD_MAX_MS) {
          this.throwCarriedRival(bp);
        }
      }

      // Escort Act III: brief landing stun interrupts movement/actions
      if ((bp.stunnedTimerMs ?? 0) > 0) {
        bp.stunnedTimerMs = Math.max(0, (bp.stunnedTimerMs ?? 0) - dtMs);
        bp.isMoving = false;
        bp.hitFlashMs = Math.max(0, bp.hitFlashMs - dtMs);
        continue;
      }

      if ((bp.knockdownTimerMs ?? 0) > 0) {
        bp.knockdownTimerMs = Math.max(0, (bp.knockdownTimerMs ?? 0) - dtMs);
        bp.isMoving = false;
        bp.hitFlashMs = Math.max(0, bp.hitFlashMs - dtMs);
        if (bp.knockdownTimerMs <= 0) {
          bp.isInvincible = true;
          bp.invincibleTimerMs = Math.max(bp.invincibleTimerMs ?? 0, INFECTION_KNOCKDOWN_IMMUNE_MS);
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
            bp.health = Math.max(1, bp.maxHealth);
            bp.isInvincible = true;
            bp.invincibleTimerMs = 1800;
            this.playWorldSfx('reward', bx, by, (bp.floorLevel ?? 0) as FloorLevel);
            this.emitWorldBurstPx(bx, by, '#34d399', 16, 1.0, (bp.floorLevel ?? 0) as 0 | 1);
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

    // Contagious skull curse transfer on player-to-player touch (disabled in Infection and Hot Potato — NO contact transfer!)
    if (this.gameMode === 'infection' || this.gameMode === 'hotpotato') return;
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
          this.emitWorldRingPx(b.x + b.width / 2, b.y + b.height / 2, meta.color, 34, 0.3, (b.floorLevel ?? 0) as 0 | 1);
          this.spawnFloater('¡CONTAGIO!', b.x + b.width / 2, b.y - 10, meta.color, (b.floorLevel ?? 0) as FloorLevel);
          if (b.controlSlot !== 'ai' || a.controlSlot !== 'ai') {
            this.playWorldSfx('click', b.x + b.width / 2, b.y + b.height / 2, (b.floorLevel ?? 0) as FloorLevel);
          }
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
    p.wallBump = stepWallBumpState(p.wallBump, dtMs);
    if (p.wallBumpCooldownMs && p.wallBumpCooldownMs > 0) {
      p.wallBumpCooldownMs = Math.max(0, p.wallBumpCooldownMs - dtMs);
    }
    if (p.snaredTimerMs && p.snaredTimerMs > 0) p.snaredTimerMs = Math.max(0, p.snaredTimerMs - dtMs);
    if (p.crumbleSlowTimerMs && p.crumbleSlowTimerMs > 0) {
      p.crumbleSlowTimerMs = Math.max(0, p.crumbleSlowTimerMs - dtMs);
    }
    if (p.silencedTimerMs && p.silencedTimerMs > 0) p.silencedTimerMs = Math.max(0, p.silencedTimerMs - dtMs);
    if (p.fogDebuffMs && p.fogDebuffMs > 0) p.fogDebuffMs = Math.max(0, p.fogDebuffMs - dtMs);
    if (p.trapPortalCooldownMs && p.trapPortalCooldownMs > 0) {
      p.trapPortalCooldownMs = Math.max(0, p.trapPortalCooldownMs - dtMs);
    }
    if (p.trapImmunityMs && p.trapImmunityMs > 0) {
      p.trapImmunityMs = Math.max(0, p.trapImmunityMs - dtMs);
    }

    if (p.invincibleTimerMs > 0) {
      p.invincibleTimerMs -= dtMs;
      if (p.invincibleTimerMs <= 0) {
        p.invincibleTimerMs = 0;
        p.isInvincible = false;
      }
    }

    const petBonuses = getPetEffectiveBonuses(p.pet);
    const isHotPotatoCarrier =
      this.gameMode === 'hotpotato' && this.hotPotatoState?.ownerId === (p.id ?? 'p1');
    if (!isHotPotatoCarrier && p.dashEnergy < p.maxDashEnergy && !p.isDashing && !p.isJumping) {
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
          this.emitWorldBurstPx(p.x + p.width / 2, p.y + p.height / 2 + 4, fxColor, 12, 0.9, fxFloor);
          this.emitWorldRingPx(p.x + p.width / 2, p.y + p.height + 2, fxColor, 34, 0.28, fxFloor);
        }
        this.checkBomberItemPickup(p);
      }
      p.wallBumpLockedDir = null;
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
        p.wallBumpLockedDir = null;
        return;
      }
    }

    if ((p.snaredTimerMs ?? 0) > 0 || (p.knockdownTimerMs ?? 0) > 0) {
      p.isMoving = false;
      if (primaryDir && (p.knockdownTimerMs ?? 0) <= 0) p.dir = primaryDir;
      p.visionAngle = stepAngleToward(p.visionAngle, directionToAngle(p.dir), dtSec * 20);
      p.wallBumpLockedDir = null;
      return;
    }

    const prevIceSlideDir = p.iceSlideDir ?? null;
    const effectiveMoveDir: Direction | null = prevIceSlideDir ?? primaryDir;
    let resolvedMoveDir: Direction | null = effectiveMoveDir;
    if (effectiveMoveDir) p.dir = effectiveMoveDir;
    p.visionAngle = stepAngleToward(p.visionAngle, directionToAngle(p.dir), dtSec * 20);

    const effective = this.getPlayerEffectiveMoveStats(p);
    const prevMoveDir = this.playerLastMoveDir.get(ownerTag) ?? null;
    let momentum = this.playerMoveMomentum.get(ownerTag) ?? 1;
    if (effectiveMoveDir) {
      if (prevMoveDir !== effectiveMoveDir) {
        if (!prevMoveDir) {
          momentum = Math.max(0.72, momentum);
        } else if (OPPOSITE_DIR[prevMoveDir] === effectiveMoveDir) {
          momentum = 0.64;
          p.squashX = effectiveMoveDir === 'left' || effectiveMoveDir === 'right' ? 0.9 : 1.08;
          p.squashY = effectiveMoveDir === 'left' || effectiveMoveDir === 'right' ? 1.08 : 0.92;
        } else {
          // Crisp 90-degree corner turn stays very responsive
          momentum = Math.max(0.88, momentum);
          p.squashX = 1.06;
          p.squashY = 0.94;
        }
      }
      momentum = Math.min(1, momentum + dtSec * 4.4);
    } else {
      momentum = Math.max(0.66, momentum - dtSec * 5.2);
    }
    this.playerLastMoveDir.set(ownerTag, effectiveMoveDir);
    this.playerMoveMomentum.set(ownerTag, momentum);

    const modeSpeedFactor = this.gameMode === 'infection' ? 1.18 : 1.28;
    const pxPerSec = effective.speed * TILE_SIZE * modeSpeedFactor * momentum * (p.isDashing ? 2.38 : 1);
    const stepPx = pxPerSec * dtSec;

    const currentFloorLevel = (p.floorLevel ?? 0) as FloorLevel;
    const movementBombs = this.bombs.filter((bomb) => (bomb.floorLevel ?? 0) === currentFloorLevel);
    const ignoreBombIds = new Set<string>();
    const bombOverlapInset = 2;
    for (const bomb of movementBombs) {
      if (bomb.state === 'CARRIED' || bomb.state === 'THROWN') continue;
      if (doesRectOverlapTile(p.x, p.y, p.width, p.height, bomb.gx, bomb.gy, bombOverlapInset)) {
        // Any Bomberman currently overlapping a bomb tile may exit or turn freely to flee.
        ignoreBombIds.add(bomb.id);
        if (!bomb.passThroughOwners.includes(ownerTag)) {
          bomb.passThroughOwners.push(ownerTag);
        }
      } else if (bomb.passThroughOwners.includes(ownerTag) || bomb.passThroughOwners.includes('player')) {
        bomb.passThroughOwners = bomb.passThroughOwners.filter((o) => o !== ownerTag && o !== 'player');
      }
    }

    const activeFloorLevel = (p.floorLevel ?? 0) as FloorLevel;
    const movementTiles = this.getTilesForFloorLevel(activeFloorLevel);
    const activeBombs = this.bombs.filter((bomb) => (bomb.floorLevel ?? 0) === activeFloorLevel);
    const assistMarginPx = 22;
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
    const escortCaravanRects =
      this.gameMode === 'escort4v4' &&
      this.escortPhase === 'playing' &&
      this.escortCaravan &&
      activeFloorLevel === 0
        ? [getEscortCaravanSolidRect(this.escortCaravan)]
        : [];
    const hotPotatoBodyBlockRects =
      this.gameMode === 'hotpotato' && !p.isDashing && activeFloorLevel === 0
        ? this.players
            .filter((other) => {
              if (other === p || other.isDead || other.isDowned || other.isJumping) return false;
              const rx = other.x + 7;
              const ry = other.y + 7;
              const rw = other.width - 14;
              const rh = other.height - 14;
              // Do not trap players who are already overlapping
              const alreadyOverlapping =
                p.x < rx + rw && p.x + p.width > rx && p.y < ry + rh && p.y + p.height > ry;
              return !alreadyOverlapping;
            })
            .map((other) => ({
              x: other.x + 7,
              y: other.y + 7,
              width: other.width - 14,
              height: other.height - 14,
            }))
        : [];
    const combinedBlockedRects =
      botEnemyBlockers.length === 0 &&
      barrierRects.length === 0 &&
      escortCaravanRects.length === 0 &&
      hotPotatoBodyBlockRects.length === 0
        ? []
        : [...botEnemyBlockers, ...barrierRects, ...escortCaravanRects, ...hotPotatoBodyBlockRects];
    const moveVec = effectiveMoveDir ? DIR_VECTOR[effectiveMoveDir] : { dx: 0, dy: 0 };
    const floorSolidProps = this.getFloor0SolidPropKeys(activeFloorLevel);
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
      solidPropKeys: floorSolidProps,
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
        solidPropKeys: floorSolidProps,
      });
      if (fbRes.moved || fbRes.hitBomb) {
        res = fbRes;
        resolvedMoveDir = fallbackDir;
        p.dir = fallbackDir;
        p.visionAngle = stepAngleToward(p.visionAngle, directionToAngle(p.dir), dtSec * 20);
      }
    }

    // If sliding on ice hits a wall or corner, immediately break the slide and allow steering away
    if (prevIceSlideDir && !res.moved) {
      p.iceSlideDir = null;
      if (primaryDir && primaryDir !== prevIceSlideDir) {
        const escVec = DIR_VECTOR[primaryDir];
        const escRes = movePlayerWithCornerAssist({
          tiles: movementTiles,
          x: p.x,
          y: p.y,
          width: p.width,
          height: p.height,
          dx: escVec.dx,
          dy: escVec.dy,
          stepPx,
          assistMarginPx,
          bombs: activeBombs,
          ignoreBombIds,
          insetPx: 2,
          barrierInsetPx: 1.5,
          blockedRects: combinedBlockedRects,
          blockedTileKeys: this.hazardBlockedKeys,
          solidPropKeys: floorSolidProps,
        });
        resolvedMoveDir = primaryDir;
        if (escRes.moved || escRes.hitBomb) {
          res = escRes;
          p.dir = primaryDir;
          p.visionAngle = stepAngleToward(p.visionAngle, directionToAngle(p.dir), dtSec * 20);
        }
      }
    }

    p.x = res.x;
    p.y = res.y;
    for (const bomb of movementBombs) {
      if (bomb.state === 'CARRIED' || bomb.state === 'THROWN') continue;
      if (doesRectOverlapTile(p.x, p.y, p.width, p.height, bomb.gx, bomb.gy, bombOverlapInset)) {
        if (!bomb.passThroughOwners.includes(ownerTag)) {
          bomb.passThroughOwners.push(ownerTag);
        }
      } else if (bomb.passThroughOwners.includes(ownerTag) || bomb.passThroughOwners.includes('player')) {
        bomb.passThroughOwners = bomb.passThroughOwners.filter((o) => o !== ownerTag && o !== 'player');
      }
    }
    const targetLiftPx =
      activeFloorLevel === 0
        ? this.terrainBarriers.getElevationLiftPxAtPixel(p.x + p.width / 2, p.y + p.height / 2)
        : 0;
    const prevLiftPx = p.accessVisualOffsetPx ?? 0;
    const liftLerp = Math.min(1, dtSec * 14);
    const nextLiftPx = prevLiftPx + (targetLiftPx - prevLiftPx) * liftLerp;
    p.accessVisualOffsetPx = Math.abs(nextLiftPx) < 0.05 && targetLiftPx === 0 ? 0 : nextLiftPx;
    p.isMoving = res.moved && Boolean(primaryDir || p.iceSlideDir);

    // Always clear iceSlideDir when stopped or off ice (never hide inside if (p.isMoving))
    if (p.iceSlideDir) {
      const curGx = Math.floor((p.x + p.width / 2) / TILE_SIZE);
      const curGy = Math.floor((p.y + p.height / 2) / TILE_SIZE);
      const stillOnIce = this.traps.some(
        (tr) => !tr.destroyed && tr.kind === 'ice_slide' && areOnSameFloor(tr.floorLevel, activeFloorLevel) && tr.gx === curGx && tr.gy === curGy
      );
      if (!res.moved || !stillOnIce) {
        p.iceSlideDir = null;
      }
    }

    const stepDustCd = Math.max(0, (this.playerStepDustCooldownMs.get(ownerTag) ?? 0) - dtMs);
    const cornerSparkCd = Math.max(0, (this.playerCornerSparkCooldownMs.get(ownerTag) ?? 0) - dtMs);
    this.playerStepDustCooldownMs.set(ownerTag, stepDustCd);
    this.playerCornerSparkCooldownMs.set(ownerTag, cornerSparkCd);

    if (p.isMoving) {
      const activeMountedPet = p.pet && p.pet.status === 'healthy' && p.pet.mounted ? p.pet : null;
      const isRiding = Boolean(activeMountedPet || p.mount);
      const prevStepHalf = Math.floor(p.walkCycle / Math.PI);
      const speedCadence = Math.max(0.75, Math.min(1.85, pxPerSec / 172));
      p.walkCycle += dtSec * (p.isDashing ? 16.5 : isRiding ? 13.5 : 9.8 * speedCadence);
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
        if (fxFloor === 0 && this.propRuntimeStates.size > 0 && (this.gameMode !== 'infection' || p.isMoving)) {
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

    let didKickBomb = false;
    if (
      res.hitBomb &&
      res.hitBombDir &&
      this.gameMode !== 'battleroyale' &&
      effective.canKick &&
      (p.silencedTimerMs ?? 0) <= 0
    ) {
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
          solidPropKeys: this.getFloor0SolidPropKeys(activeFloorLevel),
        })
      ) {
        b.state = 'SLIDING';
        b.conveyorCarryDir = null;
        const kickSpeed = p.mount ? 380 : 320;
        b.vx = vec.dx * kickSpeed;
        b.vy = vec.dy * kickSpeed;
        b.passThroughOwners = [];
        p.actionAnim = createPlayerActionAnim('kick', res.hitBombDir);
        const kickFb = this.resolveBombFeedback(b);
        if (kickFb.visible) {
          audioController.playBombKickSfx(kickFb.audio);
        }
        didKickBomb = true;
      }
    }

    const wallBumpEval = evaluateWallBumpOnMove({
      wallBump: p.wallBump,
      lockedDir: p.wallBumpLockedDir,
      cooldownMs: p.wallBumpCooldownMs,
      intendedDir: resolvedMoveDir,
      moved: res.moved,
      slidCorner: Boolean(res.slidCorner),
      didKickBomb,
      isDashing: Boolean(p.isDashing),
      isBot: p.controlSlot === 'ai',
      canTrigger: !p.isDead && !p.isDowned && !p.mountTransition,
    });
    p.wallBump = wallBumpEval.wallBump;
    p.wallBumpLockedDir = wallBumpEval.lockedDir;
    p.wallBumpCooldownMs = wallBumpEval.cooldownMs;
    if (wallBumpEval.triggered && p.controlSlot !== 'ai') {
      const bumpFb = this.resolveWorldFeedback(p.x + p.width / 2, p.y + p.height / 2, activeFloorLevel);
      if (bumpFb.visible) {
        audioController.playWallBumpSfx(Boolean(p.isDashing), bumpFb.audio);
      }
    }

    this.checkBomberItemPickup(p);
  }

  private getDangerousTileSet(floorLevel: FloorLevel = 0): Set<string> {
    const danger = new Set<string>();
    const floorTiles = this.getTilesForFloorLevel(floorLevel);
    const solidPropKeys = this.getFloor0SolidPropKeys(floorLevel);
    for (const b of this.bombs) {
      if (!areOnSameFloor(b.floorLevel, floorLevel) || b.state === 'CARRIED') continue;
      const cells = this.getCachedBombExplosionCells(floorLevel, b);
      for (const c of cells) danger.add(`${c.gx},${c.gy}`);
    }
    for (const exp of this.explosions) {
      if (!areOnSameFloor(exp.floorLevel, floorLevel)) continue;
      for (const c of exp.cells) danger.add(`${c.gx},${c.gy}`);
    }
    if (this.brState && floorLevel === 0) {
      for (const m of this.brState.meteors) {
        danger.add(`${m.gx},${m.gy}`);
        for (let r = 1; r <= m.blastRange; r++) {
          danger.add(`${m.gx + r},${m.gy}`);
          danger.add(`${m.gx - r},${m.gy}`);
          danger.add(`${m.gx},${m.gy + r}`);
          danger.add(`${m.gx},${m.gy - r}`);
        }
      }
      for (const fb of this.brCollapse.fallingBlocks) {
        danger.add(`${fb.gx},${fb.gy}`);
      }
    }
    const trapDangers = getTrapDangerSet(this.traps, floorLevel, floorTiles, undefined, solidPropKeys);
    trapDangers.forEach((k) => danger.add(k));
    const projDangers = getTrapProjectileDangerSet(
      this.trapProjectiles,
      floorLevel,
      floorTiles,
      undefined,
      6,
      solidPropKeys
    );
    projDangers.forEach((k) => danger.add(k));
    return danger;
  }

  private getBotPerceivedDangerSet(floorLevel: FloorLevel, bot: PlayerState): Set<string> {
    const floorTiles = this.getTilesForFloorLevel(floorLevel);
    const solidPropKeys = this.getFloor0SolidPropKeys(floorLevel);
    const botOwnerTag = bot.id || 'bot';
    const ownsAnyTrap = this.traps.some((t) => !t.destroyed && t.ownerPlayerId === bot.id);
    const staticKey = `${floorLevel}|${bot.team ?? 'none'}|${ownsAnyTrap ? botOwnerTag : ''}`;
    let staticBase = this.tickStaticDangerCache.get(staticKey);
    if (!staticBase) {
      staticBase = new Set<string>();
      if (this.brState && floorLevel === 0) {
        for (const m of this.brState.meteors) {
          staticBase.add(`${m.gx},${m.gy}`);
          for (let r = 1; r <= m.blastRange; r++) {
            staticBase.add(`${m.gx + r},${m.gy}`);
            staticBase.add(`${m.gx - r},${m.gy}`);
            staticBase.add(`${m.gx},${m.gy + r}`);
            staticBase.add(`${m.gx},${m.gy - r}`);
          }
        }
        for (const fb of this.brCollapse.fallingBlocks) {
          staticBase.add(`${fb.gx},${fb.gy}`);
        }
      }
      const canTrapHarmBot = (trap: PressureTrap): boolean => {
        if (!trap.ownerPlayerId) return true;
        return shouldHarmTargetInMode({
          mode: this.gameMode,
          attackerPlayerId: trap.ownerPlayerId,
          attackerTeam: trap.ownerTeam,
          targetPlayer: bot,
          friendlyFireOverride: this.activeRuleset?.friendlyFire,
        });
      };
      const trapDangers = getTrapDangerSet(this.traps, floorLevel, floorTiles, canTrapHarmBot, solidPropKeys);
      trapDangers.forEach((k) => staticBase!.add(k));
      const projDangers = getTrapProjectileDangerSet(
        this.trapProjectiles,
        floorLevel,
        floorTiles,
        (proj) => {
          const ownerTrap = this.traps.find((t) => t.id === proj.ownerTrapId);
          return ownerTrap ? canTrapHarmBot(ownerTrap) : true;
        },
        6,
        solidPropKeys
      );
      projDangers.forEach((k) => staticBase!.add(k));
      this.tickStaticDangerCache.set(staticKey, staticBase);
    }

    const danger = new Set<string>(staticBase);
    for (const b of this.bombs) {
      if (!areOnSameFloor(b.floorLevel, floorLevel) || b.state === 'CARRIED') continue;
      const isOwnBomb = b.owner === 'player' && (b.ownerPlayerId ?? 'p1') === botOwnerTag;
      if (b.owner === 'player') {
        const harmsBot = shouldHarmTargetInMode({
          mode: this.gameMode,
          attackerPlayerId: b.ownerPlayerId,
          attackerTeam: b.ownerTeam,
          targetPlayer: bot,
          friendlyFireOverride: this.activeRuleset?.friendlyFire,
        });
        if (!harmsBot) continue;
      }
      const isImmediateThreat =
        isOwnBomb ||
        b.manualTrigger ||
        b.state === 'THROWN' ||
        Math.abs(b.vx) > 1 ||
        Math.abs(b.vy) > 1 ||
        b.timerMs <= 1350;
      if (!isImmediateThreat) continue;
      const cells = this.getCachedBombExplosionCells(floorLevel, b);
      for (const c of cells) danger.add(`${c.gx},${c.gy}`);
    }
    for (const exp of this.explosions) {
      if (!areOnSameFloor(exp.floorLevel, floorLevel)) continue;
      if (
        exp.owner === 'player' &&
        !shouldHarmTargetInMode({
          mode: this.gameMode,
          attackerPlayerId: exp.ownerPlayerId,
          attackerTeam: exp.ownerTeam,
          targetPlayer: bot,
          friendlyFireOverride: this.activeRuleset?.friendlyFire,
        })
      ) {
        continue;
      }
      for (const c of exp.cells) danger.add(`${c.gx},${c.gy}`);
    }
    return danger;
  }

  private updateBotPlayer(bot: PlayerState, dtMs: number, dtSec: number): void {
    if (this.gameMode === 'hotpotato') {
      this.updateHotPotatoBotPlayer(bot, dtMs, dtSec);
      return;
    }
    if (this.gameMode === 'infection') {
      this.updateInfectionBotPlayer(bot, dtMs, dtSec);
      return;
    }
    bot.botCooldownMs = Math.max(0, (bot.botCooldownMs ?? 0) - dtMs);
    bot.botMinecartCooldownMs = Math.max(0, (bot.botMinecartCooldownMs ?? 0) - dtMs);
    bot.botAmbushHoldMs = Math.max(0, (bot.botAmbushHoldMs ?? 0) - dtMs);
    bot.botAmbushCooldownMs = Math.max(0, (bot.botAmbushCooldownMs ?? 0) - dtMs);
    bot.botTurnCommitMs = Math.max(0, (bot.botTurnCommitMs ?? 0) - dtMs);
    bot.botLoopRecoveryMs = Math.max(0, (bot.botLoopRecoveryMs ?? 0) - dtMs);
    bot.botDangerDelayMs = Math.max(0, (bot.botDangerDelayMs ?? 0) - dtMs);
    bot.botMountSwitchCooldownMs = Math.max(0, (bot.botMountSwitchCooldownMs ?? 0) - dtMs);
    bot.botMountAbilityCooldownMs = Math.max(0, (bot.botMountAbilityCooldownMs ?? 0) - dtMs);
    if ((bot.botMemoryTtlMs ?? 0) > 0) {
      bot.botMemoryTtlMs = Math.max(0, (bot.botMemoryTtlMs ?? 0) - dtMs);
      if (bot.botMemoryTtlMs <= 0) {
        bot.botMemoryGx = undefined;
        bot.botMemoryGy = undefined;
        bot.botMemoryKind = undefined;
      }
    }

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
    const dangerSet = this.getBotPerceivedDangerSet(botFloorLevel, bot);
    const rawInDanger = dangerSet.has(currentKey);
    const hasFreshOwnBomb = botBombs.some(
      (b) =>
        b.owner === 'player' &&
        (b.ownerPlayerId ?? 'p1') === ownerTag &&
        b.fuseTotalMs - b.timerMs <= 160
    );
    const wasInDanger = Boolean(bot.botWasInDanger);
    if (rawInDanger && !wasInDanger && !hasFreshOwnBomb) {
      bot.botDangerDelayMs =
        personality === 'hunter' ? 210 :
        personality === 'tactician' ? 240 : 280;
    } else if (!rawInDanger || hasFreshOwnBomb) {
      bot.botDangerDelayMs = 0;
    }
    bot.botWasInDanger = rawInDanger;
    const isReactionDelayed = rawInDanger && (bot.botDangerDelayMs ?? 0) > 0;
    const inDanger = rawInDanger && !isReactionDelayed;
    if (inDanger) {
      bot.botObjective = undefined;
      bot.botState = 'retreating';
      if (
        (bot.snaredTimerMs ?? 0) > 0 &&
        (bot.silencedTimerMs ?? 0) <= 0 &&
        bot.dashEnergy >= bot.maxDashEnergy &&
        !bot.isDashing &&
        !bot.isJumping
      ) {
        this.triggerDashForPlayer(bot);
      }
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
        bot.botMinecartElapsedMs = 0;
        bot.botMinecartBestDist = undefined;
        bot.botMinecartStallMs = 0;
        bot.botMinecartRecentTiles = undefined;
      } else {
        const brStorm = this.gameMode === 'battleroyale' && this.brState ? this.brState.storm : null;
        const isStormPressuredOnCart = Boolean(
          brStorm && isTileInBotStormRisk(brStorm, gx, gy, 0.4)
        );
        let minecartTarget: GridPoint | null = isStormPressuredOnCart && brStorm
          ? { x: Math.round(brStorm.centerGx), y: Math.round(brStorm.centerGy) }
          : downedAllies.length > 0
            ? {
                x: Math.floor((downedAllies[0].x + downedAllies[0].width / 2) / TILE_SIZE),
                y: Math.floor((downedAllies[0].y + downedAllies[0].height / 2) / TILE_SIZE),
              }
            : bot.botObjective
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

        const rideProgress = {
          elapsedMs: bot.botMinecartElapsedMs ?? 0,
          bestDist: bot.botMinecartBestDist,
          stallMs: bot.botMinecartStallMs ?? 0,
          recentTiles: bot.botMinecartRecentTiles ?? [],
        };
        const mcDecision = getBotMinecartInput({
          cart,
          railMap: this.railMap,
          targetTile: minecartTarget,
          dangerTiles: dangerSet,
          forceDismount: downedAllies.length > 0 && !isStormPressuredOnCart && !inDanger,
          dtMs,
          rideProgress,
        });
        bot.botMinecartElapsedMs = rideProgress.elapsedMs;
        bot.botMinecartBestDist = rideProgress.bestDist;
        bot.botMinecartStallMs = rideProgress.stallMs;
        bot.botMinecartRecentTiles = rideProgress.recentTiles;

        if (mcDecision.shouldDismount && this.dismountMinecart(bot, false)) {
          bot.botObjective = undefined;
          bot.botTurnCommitMs = 0;
          bot.botLoopRecoveryMs = Math.max(bot.botLoopRecoveryMs ?? 0, 900);
          bot.botMinecartCooldownMs = Math.max(bot.botMinecartCooldownMs ?? 0, 5500);
          // Fall directly through to foot pathfinding on this very tick for instant reaction!
        } else {
          this.updateBomberMovement(bot, mcDecision.desiredDir, null, dtMs, dtSec);
          return;
        }
      }
    } else {
      bot.botMinecartElapsedMs = 0;
      bot.botMinecartBestDist = undefined;
      bot.botMinecartStallMs = 0;
      bot.botMinecartRecentTiles = undefined;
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
    // If we just arrived near our active search waypoint, mark a small local neighborhood
    // explored so the bot immediately advances toward the next unexplored quadrant.
    if (
      bot.botObjective?.kind === 'search' &&
      Math.abs(bot.botObjective.gx - gx) + Math.abs(bot.botObjective.gy - gy) <= 1
    ) {
      const visitedList = bot.botSearchVisitedTiles ?? [];
      const visitedSet = new Set(visitedList);
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nx = gx + dx;
          const ny = gy + dy;
          if (nx <= 0 || ny <= 0 || nx >= gridWidth - 1 || ny >= gridHeight - 1) continue;
          const nKey = `${nx},${ny}`;
          if (!visitedSet.has(nKey)) {
            visitedSet.add(nKey);
            visitedList.unshift(nKey);
          }
        }
      }
      bot.botSearchVisitedTiles = visitedList.slice(0, gridWidth * gridHeight);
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
      const key = `${tx},${ty}`;
      if (
        tile !== TileType.EMPTY ||
        enemyBlockedTiles.has(key) ||
        this.hazardBlockedKeys.has(key) ||
        (botFloorLevel === 0 && this.solidPropBlockedKeys.has(key))
      ) return false;
      const blockingBomb = botBombs.some(
        (bomb) =>
          bomb.state !== 'CARRIED' &&
          bomb.state !== 'THROWN' &&
          bomb.gx === tx &&
          bomb.gy === ty &&
          !doesRectOverlapTile(bot.x, bot.y, bot.width, bot.height, bomb.gx, bomb.gy, 2)
      );
      return !blockingBomb;
    };

    const canCrossBotEdge = (fx: number, fy: number, direction: Direction): boolean =>
      botFloorLevel !== 0 || this.terrainBarriers.canCrossEdge(fx, fy, direction);

    // Battle Royale storm awareness: treat tiles outside the safe/shrinking ring as risky,
    // and use BFS pathfinding (+ breach bomb / minecart calling) to evacuate before dying.
    const brStormActive = this.gameMode === 'battleroyale' && this.brState ? this.brState.storm : null;
    const isStormRiskTile = (tx: number, ty: number): boolean =>
      Boolean(brStormActive && isTileInBotStormRisk(brStormActive, tx, ty, 0.7));
    const botInStormRisk = Boolean(brStormActive && isStormRiskTile(gx, gy));
    const botOutsideStorm = Boolean(brStormActive && isTileOutsideSafeCircle(brStormActive, gx, gy));

    if (brStormActive && !inDanger && (botOutsideStorm || botInStormRisk)) {
      const safeCx = Math.max(1, Math.min(gridWidth - 2, Math.round(brStormActive.centerGx)));
      const safeCy = Math.max(1, Math.min(gridHeight - 2, Math.round(brStormActive.centerGy)));

      // If on or adjacent to a rail and needing fast escape from storm, call a minecart!
      if (
        this.rails.length > 0 &&
        botFloorLevel === 0 &&
        !bot.ridingMinecartId &&
        (bot.botMinecartCooldownMs ?? 0) <= 0
      ) {
        const callableRail = this.getRailForMinecartMount(bot);
        if (callableRail && this.mountMinecartForPlayer(bot, false)) {
          return;
        }
      }

      const escapeTarget: GridPoint = { x: safeCx, y: safeCy };
      const bfsDir = findBotPathDirection(
        { x: gx, y: gy },
        escapeTarget,
        gridWidth,
        gridHeight,
        canStep,
        {
          personality,
          dangerTiles: dangerSet,
          recentTiles: bot.botRecentTiles ?? [],
          currentDirection: bot.dir,
          canCrossEdge: canCrossBotEdge,
        }
      );
      if (bfsDir) {
        this.updateBomberMovement(bot, bfsDir, null, dtMs, dtSec);
        return;
      }

      // If blocked by a destructible block while fleeing storm, breach inward with a safe bomb!
      const greedyDir = getStormEscapeDirection(brStormActive, gx, gy, (nx, ny) => canStep(nx, ny) && !dangerSet.has(`${nx},${ny}`));
      if (greedyDir) {
        this.updateBomberMovement(bot, greedyDir, null, dtMs, dtSec);
        return;
      }
      if ((bot.botCooldownMs ?? 0) <= 0 && botTiles[gy]?.[gx] === TileType.EMPTY) {
        const inwardDir = getStormEscapeDirection(brStormActive, gx, gy, (nx, ny) => botTiles[ny]?.[nx] === TileType.BLOCK);
        if (inwardDir) {
          this.triggerActionForPlayer(bot);
          bot.botCooldownMs = 1800;
          return;
        }
      }
    }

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
    const hasStaleMountObjective =
      bot.botObjective?.kind === 'mount' &&
      !this.stableMounts.some((m) => {
        if (m.formerOwnerId && bot.id && m.formerOwnerId === bot.id && (m.reclaimCooldownMs ?? 0) > 0) {
          return false;
        }
        const mgx = Math.floor((m.x + 16) / TILE_SIZE);
        const mgy = Math.floor((m.y + 16) / TILE_SIZE);
        return Math.hypot(mgx - bot.botObjective!.objectiveGx, mgy - bot.botObjective!.objectiveGy) <= 2;
      });
    const shouldPreemptForDownedAlly =
      downedAllies.length > 0 && bot.botObjective?.kind !== 'rescue';
    const ctfCarryingTeam =
      this.gameMode === 'ctf4v4' && this.ctfState
        ? getPlayerCarriedFlagTeam(this.ctfState, bot.id)
        : null;
    const tileChangedThisTick = Boolean(bot.botLastTileKey && bot.botLastTileKey !== currentKey);
    const mustReplan =
      inDanger ||
      hasStaleRescueObjective ||
      hasStaleMountObjective ||
      shouldPreemptForDownedAlly ||
      Boolean(ctfCarryingTeam && tileChangedThisTick) ||
      (bot.botTurnCommitMs ?? 0) <= 0 ||
      !forwardSafe ||
      (bot.botNoProgressMs ?? 0) >= 750;

    const shouldPlanObjectives = !inDanger && mustReplan;
    const activeBombVariant = bot.activeBombVariant ?? 'classic';
    const effectiveStats = this.getPlayerEffectiveMoveStats(bot);
    const botPreferredCenter: GridPoint = brStormActive
      ? {
          x: Math.max(1, Math.min(gridWidth - 2, Math.round(brStormActive.centerGx))),
          y: Math.max(1, Math.min(gridHeight - 2, Math.round(brStormActive.centerGy))),
        }
      : {
          x: Math.max(1, Math.min(gridWidth - 2, Math.floor(gridWidth / 2))),
          y: Math.max(1, Math.min(gridHeight - 2, Math.floor(gridHeight / 2))),
        };
    const missingBombs = Math.max(0, 3 - effectiveStats.maxBombs) / 2;
    const missingRange = Math.max(0, 3 - effectiveStats.bombRange) / 2;
    const missingSpeed = Math.max(0, 3.4 - effectiveStats.speed) / 1.2;
    const missingShield = bot.hasShield ? 0 : 0.25;
    const botPowerNeed = Math.max(
      0,
      Math.min(1, missingBombs * 0.36 + missingRange * 0.34 + missingSpeed * 0.2 + missingShield * 0.1)
    );
    const isOpenExplorationMode =
      this.gameMode === 'battleroyale' ||
      this.gameMode === 'ffa' ||
      this.gameMode === 'teams2v2' ||
      this.gameMode === 'survival' ||
      this.gameMode === 'roguelike' ||
      this.gameMode === 'coop';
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
      kind: 'rescue' | 'hostile' | 'item' | 'block' | 'support' | 'search' | 'mount';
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
      // In Battle Royale, never pick items/enemies/blocks outside the safe storm circle.
      if (brStormActive && isStormRiskTile(tx, ty)) return;
      const distance = routeDistance(tx, ty);
      if (!Number.isFinite(distance)) {
        if (kind === 'rescue' || kind === 'hostile' || kind === 'item') {
          unreachableObjectives.push({ x: objective.x, y: objective.y });
        }
        return;
      }

      const priorityKind: BotTargetKind = kind === 'mount' ? 'item' : kind;
      const priority = getBotTargetPriority(personality, priorityKind);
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
        // In team modes (CTF/2v2/Co-op), allow teammates to push and focus-fire together instead of scattering.
        const isTeamSupportMode =
          this.gameMode === 'ctf4v4' ||
          this.gameMode === 'escort4v4' ||
          this.gameMode === 'teams2v2' ||
          this.gameMode === 'coop';
        if (allyHasObjectiveLead && !(isTeamSupportMode && kind === 'hostile')) {
          coordinationPenalty += isTeamSupportMode ? 6 : 14;
        }
        if (isTeamSupportMode) {
          if (nearestAllyDistance === 0) coordinationPenalty += 4;
        } else {
          if (nearestAllyDistance <= 2) coordinationPenalty += 5;
          coordinationPenalty += Math.min(6, Math.max(0, nearbyAllyCount - 1) * 3);
        }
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
            activeBombVariant,
            { solidPropKeys: this.getFloor0SolidPropKeys(botFloorLevel) }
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

    const itemRange = personality === 'opportunist' ? 24 : personality === 'guardian' ? 20 : 21;
    for (const item of botItems) {
      if (botTiles[item.gy]?.[item.gx] !== TileType.EMPTY) continue;
      if (dangerSet.has(`${item.gx},${item.gy}`)) continue;
      const distance = routeDistance(item.gx, item.gy);
      if (!Number.isFinite(distance)) {
        if (Math.abs(item.gx - gx) + Math.abs(item.gy - gy) <= itemRange) {
          unreachableObjectives.push({ x: item.gx, y: item.gy });
        }
        continue;
      }
      if (distance > itemRange && !(item.powerupId === 'HEALTH_UP' && healthRatio < 0.7)) continue;

      const isHealingItem = item.powerupId === 'HEALTH_UP';
      const healingBonus = isHealingItem && healthRatio < 1
        ? 22 + (1 - healthRatio) * 48
        : 0;
      const upgradeBonus =
        item.powerupId === 'VISION_UP'
          ? 20
          : item.powerupId === 'SHIELD_UP' && !bot.hasShield
            ? 24
            : item.powerupId === 'BOMB_UP' && effectiveStats.maxBombs < 3
              ? 18
              : item.powerupId === 'FIRE_UP' && effectiveStats.bombRange < 3
                ? 18
                : item.powerupId === 'SPEED_UP' && effectiveStats.speed < 3.4
                  ? 18
                  : 0;
      const proximityBonus = distance <= 10 ? Math.max(8, 38 - distance * 3.1) : Math.max(0, 14 - (distance - 10) * 0.8);
      addTarget(item.gx, item.gy, 'item', healingBonus + upgradeBonus + proximityBonus);
    }

    // In Battle Royale, bots target landed sky-dropped symbol blocks by breaching them with bombs
    // (since they are real destructible TileType.BLOCK crates containing powerups).
    if (
      shouldPlanObjectives &&
      this.gameMode === 'battleroyale' &&
      this.brState &&
      this.brState.supplyDrops.length > 0 &&
      !botInStormRisk
    ) {
      for (const drop of this.brState.supplyDrops) {
        if (drop.state !== 'landed') continue;
        if (isStormRiskTile(drop.gx, drop.gy) || dangerSet.has(`${drop.gx},${drop.gy}`)) continue;
        if (Math.abs(drop.gx - gx) + Math.abs(drop.gy - gy) <= 18) {
          unreachableObjectives.push({ x: drop.gx, y: drop.gy });
        }
      }
    }

    // Bots evaluate free/stable mounts to claim or upgrade to a preferred companion
    if (
      shouldPlanObjectives &&
      !bot.ridingMinecartId &&
      botFloorLevel === 0 &&
      this.stableMounts.length > 0 &&
      !hasReachableRescue
    ) {
      const reservedMountTiles = new Set<string>();
      for (const other of this.players) {
        if (other !== bot && other.controlSlot === 'ai' && other.botObjective?.kind === 'mount') {
          reservedMountTiles.add(`${other.botObjective.gx},${other.botObjective.gy}`);
        }
      }
      const mountPick = pickBestFreeMountTarget({
        bot,
        mounts: this.stableMounts,
        routeDistance,
        dangerTiles: dangerSet,
        personality,
        healthRatio,
        gameMode: this.gameMode,
        inDanger,
        isStormRisk: botInStormRisk,
        hasDownedAlly: downedAllies.length > 0,
        isCtfUrgent: Boolean(
          this.gameMode === 'ctf4v4' &&
            this.ctfState &&
            getPlayerCarriedFlagTeam(this.ctfState, bot.id)
        ),
        reservedMountTiles,
      });
      if (mountPick) {
        const mountBonus = bot.pet ? 18 : Math.max(22, 46 - mountPick.distance * 2.5);
        addTarget(mountPick.gx, mountPick.gy, 'mount', mountBonus, {
          x: mountPick.gx,
          y: mountPick.gy,
        });
      }
    }

    // Bots call a minecart when standing on or near rails if traveling to a distant non-rescue objective
    if (
      shouldPlanObjectives &&
      !bot.ridingMinecartId &&
      botFloorLevel === 0 &&
      this.rails.length > 0 &&
      !inDanger &&
      downedAllies.length === 0 &&
      !hasReachableRescue &&
      (bot.botMinecartCooldownMs ?? 0) <= 0 &&
      target &&
      target.kind !== 'rescue'
    ) {
      const distToTarget = Math.abs(target.gx - gx) + Math.abs(target.gy - gy);
      if (distToTarget >= 6) {
        const callableRail = this.getRailForMinecartMount(bot);
        if (
          callableRail &&
          shouldBotBoardMinecart({
            rail: callableRail,
            railMap: this.railMap,
            targetTile: { x: target.gx, y: target.gy },
            targetKind: target.kind,
            hasDownedAlly: downedAllies.length > 0,
            dangerTiles: dangerSet,
          }) &&
          this.mountMinecartForPlayer(bot, false)
        ) {
          return;
        }
      }
    }

    // Bots also seek nearby parked Minecarts when distant targets exist to traverse fast & ram enemies (never detour during rescues)
    if (
      shouldPlanObjectives &&
      !bot.ridingMinecartId &&
      downedAllies.length === 0 &&
      !hasReachableRescue &&
      botMinecarts.length > 0
    ) {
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

    const ctfDirective =
      this.gameMode === 'ctf4v4' && this.ctfState
        ? resolveCtfBotDirective({
            bot,
            allPlayers: this.players,
            ctfState: this.ctfState,
            tileSize: TILE_SIZE,
            mapWidth: gridWidth,
            mapHeight: gridHeight,
          })
        : null;
    const escortDirective =
      this.gameMode === 'escort4v4' && bot.id
        ? (this.escortBotDirectives.get(bot.id) ?? null)
        : null;
    const isCtfCarrier = ctfDirective?.role === 'carrier';
    const isCtfFlagUrgent =
      ctfDirective?.role === 'carrier' ||
      ctfDirective?.role === 'return_own_flag' ||
      ctfDirective?.role === 'grab_dropped_enemy';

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
      const distManhattan = Math.abs(ox - gx) + Math.abs(oy - gy);
      if (ctfDirective) {
        if (isCtfCarrier) continue;
        const isTargetCarrier =
          this.ctfState &&
          (bot.team === 'alpha' || bot.team === 'beta') &&
          this.ctfState.flags[bot.team].carrierPlayerId === other.id;
        if (isCtfFlagUrgent && distManhattan > 3) continue;
        if (!isTargetCarrier && distManhattan > 5) {
          hostiles.push({ x: ox, y: oy });
          continue;
        }
      }
      if (escortDirective) {
        const isPriorityHostile =
          (escortDirective.prioritizeKingId && other.id === escortDirective.prioritizeKingId) ||
          (escortDirective.priorityHostileId && other.id === escortDirective.priorityHostileId);
        // Respect each act role's engage radius so bots do NOT abandon caravan/switch/King to chase distant foes!
        if (!isPriorityHostile && distManhattan > escortDirective.engageRadiusTiles) {
          hostiles.push({ x: ox, y: oy });
          continue;
        }
        if (escortDirective.evadeMode && distManhattan > 2) {
          hostiles.push({ x: ox, y: oy });
          continue;
        }
      }
      if (this.gameMode === 'battleroyale') {
        const bushState =
          botFloorLevel === 0 ? getStealthVegetationStateAt(this.propRuntimeStates, ox, oy) : null;
        const denseFogOn = this.brState?.activeEvent?.kind === 'dense_fog';
        const spotted = isBotSpottedInStealthBush({
          observerGx: gx,
          observerGy: gy,
          targetGx: ox,
          targetGy: oy,
          targetInBush: Boolean(bushState),
          targetRustling: Boolean(bushState && bushState.rustleTimerMs > 0),
          botVisionRadiusTiles: denseFogOn ? BR_BOT_FOG_VISION_TILES : BR_BOT_DEFAULT_VISION_TILES,
        });
        if (!spotted) continue;

        // Tactical flanking: when aligned cardinally at medium+ range, also evaluate side flank tiles
        if (shouldPlanObjectives && (ox === gx || oy === gy) && Math.abs(ox - gx) + Math.abs(oy - gy) >= 3) {
          const flankPts = pickBotFlankTiles({
            botGx: gx,
            botGy: gy,
            hostileGx: ox,
            hostileGy: oy,
            isWalkable: (tx, ty) => canStep(tx, ty) && !dangerSet.has(`${tx},${ty}`) && !isStormRiskTile(tx, ty),
            isBushAt: (tx, ty) => Boolean(getStealthVegetationStateAt(this.propRuntimeStates, tx, ty)),
          });
          for (const fp of flankPts) {
            if (Number.isFinite(routeDistance(fp.x, fp.y))) {
              addTarget(fp.x, fp.y, 'hostile', 7, { x: ox, y: oy });
            }
          }
        }
      }
      if (shouldPlanObjectives || hostiles.length === 0) {
        bot.botMemoryGx = ox;
        bot.botMemoryGy = oy;
        bot.botMemoryTtlMs = 5200;
        bot.botMemoryKind = 'hostile';
      }
      addHostileObjective(ox, oy);
    }

    // Bots treat active enemy decoy_clone traps as real hostile bombermen,
    // and ignore their own / allied team's ragdoll clones (even if friendlyFire is on).
    for (const trap of this.traps) {
      if (trap.destroyed || trap.kind !== 'decoy_clone') continue;
      if ((trap.floorLevel ?? 0) !== botFloorLevel) continue;
      if (isDecoyTrapFriendlyToObserver(this.gameMode, bot, trap)) {
        continue;
      }
      if (this.gameMode === 'battleroyale') {
        const bushState =
          botFloorLevel === 0 ? getStealthVegetationStateAt(this.propRuntimeStates, trap.gx, trap.gy) : null;
        const denseFogOn = this.brState?.activeEvent?.kind === 'dense_fog';
        const spotted = isBotSpottedInStealthBush({
          observerGx: gx,
          observerGy: gy,
          targetGx: trap.gx,
          targetGy: trap.gy,
          targetInBush: Boolean(bushState),
          targetRustling: Boolean(bushState && bushState.rustleTimerMs > 0),
          botVisionRadiusTiles: denseFogOn ? BR_BOT_FOG_VISION_TILES : BR_BOT_DEFAULT_VISION_TILES,
        });
        if (!spotted) continue;
      }
      addHostileObjective(trap.gx, trap.gy);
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

    // Approach destructible blocks from a reachable, safe neighboring tile (or follow CTF strategic objective first).
    if (shouldPlanObjectives) {
      if (ctfDirective) {
        const ctfGoal = ctfDirective.targetTile;
        const ctfDist = routeDistance(ctfGoal.x, ctfGoal.y);
        const nearbyHostileLocked =
          !isCtfFlagUrgent &&
          target?.kind === 'hostile' &&
          Math.abs(target.objectiveGx - gx) + Math.abs(target.objectiveGy - gy) <= 4;
        const shouldUseCtfGoal =
          isCtfFlagUrgent ||
          !target ||
          (!nearbyHostileLocked && (ctfDirective.role === 'attack' || ctfDirective.role === 'escort'));
        if (Number.isFinite(ctfDist)) {
          if (shouldUseCtfGoal) {
            target = {
              gx: ctfGoal.x,
              gy: ctfGoal.y,
              kind: ctfDirective.role === 'defend' ? 'support' : 'item',
              objectiveGx: ctfGoal.x,
              objectiveGy: ctfGoal.y,
            };
          }
        } else {
          // Check if ctfGoal is only temporarily behind dangerSet vs physically blocked by BLOCKs
          const openDistances = getBotReachableDistanceMap(
            { x: gx, y: gy },
            gridWidth,
            gridHeight,
            canStep,
            new Set<string>(),
            canCrossBotEdge
          );
          if (Number.isFinite(openDistances.get(`${ctfGoal.x},${ctfGoal.y}`) ?? Infinity)) {
            if (shouldUseCtfGoal) {
              target = {
                gx: ctfGoal.x,
                gy: ctfGoal.y,
                kind: ctfDirective.role === 'defend' ? 'support' : 'item',
                objectiveGx: ctfGoal.x,
                objectiveGy: ctfGoal.y,
              };
            }
          } else {
            unreachableObjectives.push({ x: ctfGoal.x, y: ctfGoal.y });
            if (isCtfFlagUrgent) {
              target = null;
            }
          }
        }
      }

      if (escortDirective) {
        const escGoal = escortDirective.targetTile;
        const escDist = routeDistance(escGoal.x, escGoal.y);
        const isUrgentObjectiveRole =
          escortDirective.role === 'switch_activator' ||
          escortDirective.role === 'rear_infiltrator' ||
          escortDirective.role === 'king_evasive' ||
          escortDirective.role === 'caravan_escort' ||
          escortDirective.role === 'royal_guard';
        const lockedCloseHostile =
          target?.kind === 'hostile' &&
          Math.abs(target.objectiveGx - gx) + Math.abs(target.objectiveGy - gy) <=
            Math.min(3, escortDirective.engageRadiusTiles);
        const shouldUseEscortGoal =
          escortDirective.evadeMode ||
          !target ||
          (isUrgentObjectiveRole && !lockedCloseHostile);
        if (shouldUseEscortGoal) {
          const goalKind =
            escortDirective.role === 'royal_guard' || escortDirective.role === 'caravan_guard'
              ? 'support'
              : 'item';
          if (Number.isFinite(escDist)) {
            target = {
              gx: escGoal.x,
              gy: escGoal.y,
              kind: goalKind,
              objectiveGx: escGoal.x,
              objectiveGy: escGoal.y,
            };
          } else {
            const openDistances = getBotReachableDistanceMap(
              { x: gx, y: gy },
              gridWidth,
              gridHeight,
              canStep,
              new Set<string>(),
              canCrossBotEdge
            );
            if (Number.isFinite(openDistances.get(`${escGoal.x},${escGoal.y}`) ?? Infinity)) {
              target = {
                gx: escGoal.x,
                gy: escGoal.y,
                kind: goalKind,
                objectiveGx: escGoal.x,
                objectiveGy: escGoal.y,
              };
            } else if (escortDirective.preferBombBlocks) {
              unreachableObjectives.push({ x: escGoal.x, y: escGoal.y });
            }
          }
        }
      }

      // Fair acoustic awareness: if no hostile is currently spotted, notice nearby rival bombs/explosions
      // within hearing range (9 tiles) and remember that sector to investigate.
      if (hostiles.length === 0 && !ctfDirective && !escortDirective && isOpenExplorationMode) {
        const hearingRadius = 9;
        let closestBlastDist = Infinity;
        let heardGx = -1;
        let heardGy = -1;
        for (const bomb of botBombs) {
          if (bomb.owner !== 'player' || (bomb.ownerPlayerId ?? 'p1') === ownerTag) continue;
          if (!shouldHarmTargetInMode({
            mode: this.gameMode,
            attackerPlayerId: bomb.ownerPlayerId,
            attackerTeam: bomb.ownerTeam,
            targetPlayer: bot,
            friendlyFireOverride: this.activeRuleset?.friendlyFire,
          })) continue;
          const d = Math.abs(bomb.gx - gx) + Math.abs(bomb.gy - gy);
          if (d >= 2 && d <= hearingRadius && d < closestBlastDist && !(brStormActive && isStormRiskTile(bomb.gx, bomb.gy))) {
            closestBlastDist = d;
            heardGx = bomb.gx;
            heardGy = bomb.gy;
          }
        }
        if (heardGx < 0) {
          for (const exp of this.explosions) {
            if (!areOnSameFloor(exp.floorLevel, botFloorLevel)) continue;
            if (exp.owner !== 'player' || (exp.ownerPlayerId ?? 'p1') === ownerTag) continue;
            if (!shouldHarmTargetInMode({
              mode: this.gameMode,
              attackerPlayerId: exp.ownerPlayerId,
              attackerTeam: exp.ownerTeam,
              targetPlayer: bot,
              friendlyFireOverride: this.activeRuleset?.friendlyFire,
            })) continue;
            const origin = exp.cells[0];
            if (!origin) continue;
            const d = Math.abs(origin.gx - gx) + Math.abs(origin.gy - gy);
            if (d >= 2 && d <= hearingRadius && d < closestBlastDist && !(brStormActive && isStormRiskTile(origin.gx, origin.gy))) {
              closestBlastDist = d;
              heardGx = origin.gx;
              heardGy = origin.gy;
            }
          }
        }
        if (heardGx >= 0 && (bot.botMemoryKind !== 'hostile' || (bot.botMemoryTtlMs ?? 0) <= 0)) {
          bot.botMemoryGx = heardGx;
          bot.botMemoryGy = heardGy;
          bot.botMemoryTtlMs = 4200;
          bot.botMemoryKind = 'blast';
        }
      }

      // Evaluate local destructible blocks using real multi-crate blast value & inward progress,
      // instead of treating an isolated corner crate identically to a central cluster.
      // When the bot is already well-geared and has ample open corridors, skip trivial outer crates
      // so it actively roams toward rivals, memory leads, and unexplored zones.
      const hasOpenCorridors = Boolean(reachableDistances && reachableDistances.size > 14);
      const shouldPreferRoamingOverLocalCrates =
        isOpenExplorationMode &&
        !ctfDirective &&
        !escortDirective &&
        hasOpenCorridors &&
        (botPowerNeed < 0.4 || (bot.botMemoryTtlMs ?? 0) > 0);
      if (!ctfDirective && (!escortDirective || escortDirective.preferBombBlocks) && !shouldPreferRoamingOverLocalCrates) {
        const blockScanRadius = 5;
        for (let ty = Math.max(1, gy - blockScanRadius); ty <= Math.min(gridHeight - 2, gy + blockScanRadius); ty++) {
          for (let tx = Math.max(1, gx - blockScanRadius); tx <= Math.min(gridWidth - 2, gx + blockScanRadius); tx++) {
            if (botTiles[ty]?.[tx] !== TileType.BLOCK) continue;
            if (brStormActive && isStormRiskTile(tx, ty)) continue;
            for (const direction of dirs) {
              const vector = DIR_VECTOR[direction];
              const approachX = tx + vector.dx;
              const approachY = ty + vector.dy;
              if (!canStep(approachX, approachY) || dangerSet.has(`${approachX},${approachY}`)) continue;
              const blockBonus = scoreBotBlockBlastValue({
                approachX,
                approachY,
                botGx: gx,
                botGy: gy,
                tiles: botTiles,
                bombRange: effectiveStats.bombRange,
                preferredCenter: botPreferredCenter,
                powerNeed: botPowerNeed,
                canStep,
              });
              addTarget(approachX, approachY, 'block', blockBonus, { x: tx, y: ty });
            }
          }
        }
      }

      const humanAllyForBreach = alliedTeammates.find((ally) => ally.controlSlot !== 'ai');
      if (humanAllyForBreach && !ctfDirective) {
        const humanGx = Math.floor((humanAllyForBreach.x + humanAllyForBreach.width / 2) / TILE_SIZE);
        const humanGy = Math.floor((humanAllyForBreach.y + humanAllyForBreach.height / 2) / TILE_SIZE);
        if (!Number.isFinite(routeDistance(humanGx, humanGy))) {
          unreachableObjectives.push({ x: humanGx, y: humanGy });
        }
      }
      if (
        !ctfDirective &&
        !escortDirective &&
        (bot.botMemoryTtlMs ?? 0) > 0 &&
        bot.botMemoryGx !== undefined &&
        bot.botMemoryGy !== undefined &&
        !(brStormActive && isStormRiskTile(bot.botMemoryGx, bot.botMemoryGy)) &&
        !Number.isFinite(routeDistance(bot.botMemoryGx, bot.botMemoryGy))
      ) {
        unreachableObjectives.push({ x: bot.botMemoryGx, y: bot.botMemoryGy });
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

      // Investigate a remembered rival location or heard rival blast before sweeping randomly.
      if (
        !target &&
        !ctfDirective &&
        !escortDirective &&
        (bot.botMemoryTtlMs ?? 0) > 0 &&
        bot.botMemoryGx !== undefined &&
        bot.botMemoryGy !== undefined &&
        !(brStormActive && isStormRiskTile(bot.botMemoryGx, bot.botMemoryGy))
      ) {
        const memGx = bot.botMemoryGx;
        const memGy = bot.botMemoryGy;
        const memDist = Math.abs(memGx - gx) + Math.abs(memGy - gy);
        if (memDist <= 1) {
          bot.botMemoryTtlMs = 0;
          bot.botMemoryGx = undefined;
          bot.botMemoryGy = undefined;
          bot.botMemoryKind = undefined;
        } else if (Number.isFinite(routeDistance(memGx, memGy)) && !dangerSet.has(`${memGx},${memGy}`)) {
          target = {
            gx: memGx,
            gy: memGy,
            kind: 'search',
            objectiveGx: memGx,
            objectiveGy: memGy,
          };
        } else {
          unreachableObjectives.push({ x: memGx, y: memGy });
        }
      }

      // If no direct objective is reachable, enter a dedicated search state and sweep
      // unexplored reachable parts of the arena across all combat/exploration modes.
      // When exploring across an open board, prefer fanning out via search BEFORE chewing
      // random crates unless still boxed inside a tiny pocket (< 15 reachable tiles).
      const preferSearchBeforeExpansion =
        isOpenExplorationMode &&
        Boolean(reachableDistances && reachableDistances.size > 14) &&
        unreachableObjectives.length === 0;

      const trySmartSearchTarget = (): void => {
        const reservedSearchTiles = new Set<string>();
        for (const ally of alliedTeammates) {
          const allyX = Math.floor((ally.x + ally.width / 2) / TILE_SIZE);
          const allyY = Math.floor((ally.y + ally.height / 2) / TILE_SIZE);
          reservedSearchTiles.add(`${allyX},${allyY}`);
          if (ally.botObjective?.kind === 'search') {
            reservedSearchTiles.add(`${ally.botObjective.gx},${ally.botObjective.gy}`);
          }
        }

        const searchCanStep =
          this.gameMode === 'battleroyale' && brStormActive
            ? (nx: number, ny: number) => canStep(nx, ny) && !isStormRiskTile(nx, ny)
            : canStep;

        const previousSearch = bot.botObjective;
        const previousSearchKey = previousSearch
          ? `${previousSearch.gx},${previousSearch.gy}`
          : '';
        const reachedPrevious =
          Boolean(previousSearch) &&
          Math.abs(previousSearch!.gx - gx) + Math.abs(previousSearch!.gy - gy) <= 1;
        const canContinueSearch =
          previousSearch?.kind === 'search' &&
          !reachedPrevious &&
          previousSearchKey !== currentKey &&
          !reservedSearchTiles.has(previousSearchKey) &&
          !dangerSet.has(previousSearchKey) &&
          !(brStormActive && isStormRiskTile(previousSearch.gx, previousSearch.gy)) &&
          Number.isFinite(routeDistance(previousSearch.gx, previousSearch.gy));

        if (canContinueSearch) {
          target = { ...previousSearch! };
        } else {
          const searchOptions = {
            blockedTiles: dangerSet,
            reservedTiles: reservedSearchTiles,
            visitedTiles: bot.botSearchVisitedTiles ?? [],
            canCrossEdge: canCrossBotEdge,
            reachableDistances: reachableDistances ?? undefined,
            preferredCenter: botPreferredCenter,
            seedOffset: bot.spawnCornerIndex ?? 0,
          };
          let searchTile = findBotSearchTile(
            { x: gx, y: gy },
            gridWidth,
            gridHeight,
            searchCanStep,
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
              searchCanStep,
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
      };

      if (!target && preferSearchBeforeExpansion && (hostiles.length > 0 || isOpenExplorationMode)) {
        trySmartSearchTarget();
      }

      // If still no target (boxed in or finished sweeping reachable tiles), expand into the
      // highest-value destructible block facing preferredCenter / multi-crate clusters.
      if (!target && reachableDistances && (hostiles.length > 0 || unreachableObjectives.length > 0 || isOpenExplorationMode)) {
        const reservedBlockApproaches = new Set<string>();
        for (const ally of alliedTeammates) {
          if (ally.botObjective?.kind === 'block') {
            reservedBlockApproaches.add(`${ally.botObjective.gx},${ally.botObjective.gy}`);
          }
        }
        const blockCanStep =
          this.gameMode === 'battleroyale' && brStormActive
            ? (nx: number, ny: number) => canStep(nx, ny) && !isStormRiskTile(nx, ny)
            : canStep;
        const expansionBlock = findBotSmartExpansionBlock(
          reachableDistances,
          botTiles,
          { x: gx, y: gy },
          {
            blockedTiles: dangerSet,
            reservedTiles: reservedBlockApproaches,
            canCrossEdge: canCrossBotEdge,
            canStep: blockCanStep,
            preferredCenter: botPreferredCenter,
            bombRange: effectiveStats.bombRange,
            powerNeed: botPowerNeed,
          }
        ) ?? findNearestReachableBlockTarget(
          reachableDistances,
          botTiles,
          {
            blockedTiles: dangerSet,
            reservedTiles: reservedBlockApproaches,
            canCrossEdge: canCrossBotEdge,
          }
        );
        if (expansionBlock) {
          target = {
            gx: expansionBlock.approach.x,
            gy: expansionBlock.approach.y,
            kind: 'block',
            objectiveGx: expansionBlock.block.x,
            objectiveGy: expansionBlock.block.y,
          };
        }
      }

      if (!target && (hostiles.length > 0 || isOpenExplorationMode)) {
        trySmartSearchTarget();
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
              reachableDistances: reachableDistances ?? undefined,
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

    let targetGx = target?.gx ?? gx;
    let targetGy = target?.gy ?? gy;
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
        !isCtfFlagUrgent &&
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
          isCtfFlagUrgent ? 100 :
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
          const nx = gx + vector.dx;
          const ny = gy + vector.dy;
          return (
            botTiles[ny]?.[nx] === TileType.BLOCK ||
            (botFloorLevel === 0 && this.solidPropBlockedKeys.has(`${nx},${ny}`))
          );
        });
        const nearDestructibleHostileTrap = this.traps.some((trap) => {
          if (trap.destroyed || (trap.floorLevel ?? 0) !== botFloorLevel) return false;
          const trapMeta = getTrapMetaSafe(trap.kind);
          if (!trapMeta?.destructibleByBomb) return false;
          if (trap.kind === 'decoy_clone') {
            if (isDecoyTrapFriendlyToObserver(this.gameMode, bot, trap)) return false;
          } else if (
            trap.ownerPlayerId &&
            !shouldHarmTargetInMode({
              mode: this.gameMode,
              attackerPlayerId: trap.ownerPlayerId,
              attackerTeam: trap.ownerTeam,
              targetPlayer: bot,
              friendlyFireOverride: this.activeRuleset?.friendlyFire,
            })
          ) {
            return false;
          }
          return Math.abs(trap.gx - gx) + Math.abs(trap.gy - gy) <= 1;
        });
        const activeVariant = bot.activeBombVariant ?? 'classic';
        const predictedBlast = computeBombExplosionCells(
          botTiles,
          gx,
          gy,
          effective.bombRange,
          activeVariant,
          { solidPropKeys: this.getFloor0SolidPropKeys(botFloorLevel) }
        );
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
        const closePressureHostile = hostiles.some(
          (h) => Math.abs(h.x - gx) + Math.abs(h.y - gy) <= 2
        );
        const escortCaravanInBlast = Boolean(
          escortDirective?.objectiveBombTile &&
            predictedBlast.some(
              (cell) =>
                cell.gx === escortDirective.objectiveBombTile!.x &&
                cell.gy === escortDirective.objectiveBombTile!.y
            )
        );
        const holdHiddenBastion = Boolean(
          this.gameMode === 'escort4v4' &&
            this.escortAct === 5 &&
            !this.escortKingDiscovered &&
            escortDirective &&
            !escortDirective.preferBombBlocks
        );
        const mageInBlast =
          !holdHiddenBastion &&
          this.traps.some((trap) => {
            if (trap.destroyed || trap.kind !== 'spell_mage') return false;
            if ((trap.floorLevel ?? 0) !== botFloorLevel) return false;
            // Evading King only bombs a mage at point-blank range so it never stalls in danger
            if (escortDirective?.evadeMode && Math.abs(trap.gx - gx) + Math.abs(trap.gy - gy) > 2) {
              return false;
            }
            return predictedBlast.some((cell) => cell.gx === trap.gx && cell.gy === trap.gy);
          });
        // Act III strategic bot Grab & Throw (both teams!)
        if (this.isEscortAct3GrabThrowEnabled() && !isReactionDelayed) {
          // If carrying a rival, immediately turn toward threat/away from objective and THROW!
          if (bot.carryingPlayerId) {
            bot.dir = bot.team === 'beta' ? 'left' : 'right';
            this.throwCarriedRival(bot);
            return;
          }
          // If carrying a bomb, throw it toward the haystack (alpha) or away from haystacks (beta)!
          if (bot.carryingBombId) {
            if (bot.team === 'alpha') {
              const targetHay = this.escortLayout?.haystacks?.find((h) => h.status !== 'destroyed');
              if (targetHay) {
                const dx = targetHay.gx - gx;
                const dy = targetHay.gy - gy;
                bot.dir = Math.abs(dx) >= Math.abs(dy) ? (dx >= 0 ? 'right' : 'left') : (dy >= 0 ? 'down' : 'up');
              }
            } else {
              bot.dir = 'left';
            }
            this.triggerActionForPlayer(bot);
            return;
          }
          // Defenders near a haystack sector actively GRAB & THROW away nearby Escort bombs!
          if (bot.team === 'beta' && this.escortLayout?.haystacks?.length) {
            const nearHay = this.escortLayout.haystacks.find(
              (h) => h.status !== 'destroyed' && Math.hypot(h.gx - gx, h.gy - gy) <= 3.2
            );
            if (nearHay) {
              const threatBomb = this.bombs.find((b) => {
                if (b.state !== 'IDLE' || (b.floorLevel ?? 0) !== botFloorLevel) return false;
                if (b.ownerTeam !== 'alpha') return false;
                return (Math.abs(b.gx - gx) + Math.abs(b.gy - gy)) <= 1 && (Math.abs(b.gx - nearHay.gx) <= 2);
              });
              if (threatBomb) {
                if (threatBomb.gx !== gx || threatBomb.gy !== gy) {
                  bot.dir =
                    Math.abs(threatBomb.gx - gx) >= Math.abs(threatBomb.gy - gy)
                      ? threatBomb.gx > gx
                        ? 'right'
                        : 'left'
                      : threatBomb.gy > gy
                        ? 'down'
                        : 'up';
                }
                this.tryDedicatedGrabOrThrowForPlayer(bot);
                return;
              }
            }
          }
          // Both teams opportunistically GRAB & THROW an adjacent rival to interrupt & displace them!
          if (Math.random() < 0.08) {
            const rivalToGrab = this.findGrabbableRivalForPlayer(bot);
            if (rivalToGrab && (rivalToGrab.carryingBombId || Math.abs(rivalToGrab.x - bot.x) + Math.abs(rivalToGrab.y - bot.y) < TILE_SIZE * 1.15)) {
              const rdx = rivalToGrab.x - bot.x;
              const rdy = rivalToGrab.y - bot.y;
              bot.dir = Math.abs(rdx) >= Math.abs(rdy) ? (rdx >= 0 ? 'right' : 'left') : (rdy >= 0 ? 'down' : 'up');
              if (this.grabRivalPlayer(bot, rivalToGrab)) {
                return;
              }
            }
          }
        }

        const shouldPlaceBomb =
          !isReactionDelayed &&
          activeTarget?.kind !== 'rescue' &&
          !wouldThreatenDownedAlly &&
          (isCtfCarrier
            ? activeTarget?.kind === 'block'
            : holdHiddenBastion
              ? closePressureHostile
              : (
                  targetInBlast ||
                  escortCaravanInBlast ||
                  closePressureHostile ||
                  nearDestructibleHostileTrap ||
                  mageInBlast ||
                  (nearBlock &&
                    (activeTarget?.kind === 'block' || activeTarget?.kind === 'hostile') &&
                    (!escortDirective || escortDirective.preferBombBlocks))
                ));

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

          const isBrStormSafeEscape = (dir: Direction): boolean => {
            if (!brStormActive || botOutsideStorm) return true;
            const v = DIR_VECTOR[dir];
            return !isTileInBotStormRisk(brStormActive, gx + v.dx, gy + v.dy, 0.25);
          };
          if (escapeDirection && isBrStormSafeEscape(escapeDirection)) {
            this.triggerActionForPlayer(bot);
            bot.botCooldownMs =
              personality === 'hunter' ? 950 :
              personality === 'guardian' ? 1550 :
              personality === 'tactician' ? 1250 : 1200;
            chosenDir = escapeDirection;
            bot.botTurnCommitMs = 420;
          }
        }
      }
    }

    if (
      (this.gameMode === 'ctf4v4' || this.gameMode === 'escort4v4') &&
      (bot.equippedTrapCharges ?? 0) > 0 &&
      bot.equippedTrapKind &&
      !bot.ridingMinecartId &&
      !bot.isJumping
    ) {
      const tileOccupiedByTrapOrPad =
        this.traps.some(
          (t) => !t.destroyed && (t.floorLevel ?? 0) === botFloorLevel && t.gx === gx && t.gy === gy
        ) ||
        this.trampolines.some(
          (t) => (t.floorLevel ?? 0) === botFloorLevel && t.gx === gx && t.gy === gy
        ) ||
        (botFloorLevel === 0 && Boolean(this.voidMask[gy]?.[gx])) ||
        this.hazardBlockedKeys.has(currentKey) ||
        (botFloorLevel === 0 && this.solidPropBlockedKeys.has(currentKey));
      const deployPlan = shouldBotDeployEquippedTrap({
        trapKind: bot.equippedTrapKind,
        charges: bot.equippedTrapCharges ?? 0,
        silenced: (bot.silencedTimerMs ?? 0) > 0,
        inDanger,
        spawnGraceActive: this.elapsedMs < 3500,
        tileEmpty: botTiles[gy]?.[gx] === TileType.EMPTY,
        tileOccupied: tileOccupiedByTrapOrPad,
        botGx: gx,
        botGy: gy,
        hostiles,
        isRetreating: bot.botState === 'retreating',
        isCtfCarrier,
        currentDir: chosenDir ?? bot.dir,
        tiles: botTiles,
      });
      if (deployPlan.deploy) {
        this.deployEquippedTrap(bot, deployPlan.dir);
      }
    }

    if (isReactionDelayed) {
      // Preserve brief human-like forward commit while reaction delay elapses
      const canContinueForward =
        canCrossBotEdge(gx, gy, bot.dir) &&
        canStep(gx + forward.dx, gy + forward.dy);
      chosenDir = canContinueForward ? bot.dir : null;
    }

    // Bot mount intelligence: walk dismounted with companion on calm phases, remount in danger/chase, and trigger mount abilities smartly
    if (bot.pet) {
      const botStealthNow =
        botFloorLevel === 0 ? Boolean(getStealthVegetationStateAt(this.propRuntimeStates, gx, gy)) : false;
      const distToObj = target ? Math.abs(target.gx - gx) + Math.abs(target.gy - gy) : 0;
      const stanceDecision = decideBotMountStance({
        bot,
        inDanger,
        botInStormRisk,
        distToTarget: distToObj,
        targetKind: target?.kind ?? null,
        isInStealthBush: botStealthNow,
        hasDownedAlly: downedAllies.length > 0,
        isCtfUrgent: Boolean(isCtfFlagUrgent),
        personality,
        dtMs,
        roll01: Math.random(),
      });
      bot.botMountStanceCooldownMs = stanceDecision.nextStanceCooldownMs;
      bot.botMountWalkTimerMs = stanceDecision.nextWalkTimerMs;
      if (
        (stanceDecision.action === 'dismount' && bot.pet.mounted) ||
        (stanceDecision.action === 'mount' && !bot.pet.mounted)
      ) {
        this.togglePetStanceForPlayer(bot);
      }

      if (bot.pet && bot.pet.status === 'healthy') {
        const abilityDecision = decideBotPetAbility({
          bot,
          inDanger,
          dangerTiles: dangerSet,
          floorTiles: botTiles,
          floorBombs: botBombs,
          blockedKeys: this.getBlockedKeysWithSolidProps(this.hazardBlockedKeys, botFloorLevel),
          enemies: botEnemies,
          hostiles,
          items: botItems,
          botGx: gx,
          botGy: gy,
          gameMode: this.gameMode,
        });
        if (abilityDecision.trigger) {
          if (abilityDecision.desiredDir) {
            bot.dir = abilityDecision.desiredDir;
          }
          this.triggerDashForPlayer(bot);
          bot.botMountAbilityCooldownMs = 1500;
        }
      }
    }

    this.updateBomberMovement(bot, chosenDir, null, dtMs, dtSec);
  }

  private updateMinecarts(dtMs: number): void {
    if (this.gameMode === 'escort4v4' || this.minecarts.length === 0) return;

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
      const cartFloor = (cart.floorLevel ?? 0) as FloorLevel;

      if (stepRes.launched) {
        this.playWorldSfx('minecartJump', ccx, ccy, cartFloor);
        this.emitWorldBurstPx(ccx, ccy + 8, '#fbbf24', 12, 1.05, cartFloor as 0 | 1);
        if (rider && rider.controlSlot !== 'ai') {
          this.spawnFloater('¡SALTO!', ccx, ccy - 18, '#fde047', cartFloor);
        }
      }
      if (stepRes.landed) {
        this.playWorldSfx('minecartLand', ccx, ccy, cartFloor);
        this.emitWorldBurstPx(ccx, ccy + 10, '#94a3b8', 12, 0.95, cartFloor as 0 | 1);
        this.addWorldShake(0.2, ccx, ccy, cartFloor, 1, true);
      }
      if (stepRes.emittedBoostBurst) {
        this.playWorldSfx('minecartJump', ccx, ccy, cartFloor);
        this.emitWorldBurstPx(ccx, ccy + 6, '#fde047', 14, 1.15, cartFloor as 0 | 1);
        this.addWorldShake(0.14, ccx, ccy, cartFloor, 1, true);
        if (rider && rider.controlSlot !== 'ai') {
          this.spawnFloater('¡TURBO!', ccx, ccy - 18, '#fde047', cartFloor);
        }
      }
      if (stepRes.emittedBrakeSpark) {
        this.playWorldSfx('minecartBrake', ccx, ccy, cartFloor);
        this.emitWorldBurstPx(ccx, ccy + 10, '#fde047', 6, 0.8, cartFloor as 0 | 1);
      }
      if (stepRes.emittedRollSpark) {
        this.emitWorldBurstPx(ccx, ccy + 8, '#cbd5e1', 5, 0.65, cartFloor as 0 | 1);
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
            this.playWorldSfx('minecartClang', ccx, ccy, cartFloor);
            this.emitWorldBurstPx(
              ccx,
              ccy,
              impact.armorBreak ? '#fb923c' : '#facc15',
              impact.armorBreak ? 22 : 15,
              impact.armorBreak ? 1.25 : 1.05,
              cartFloor as 0 | 1
            );
            this.applyWorldHitstop(impact.armorBreak ? 52 : impact.shouldRecoil ? 44 : 30, ccx, ccy, cartFloor);
            this.addWorldShake(impact.armorBreak ? 0.42 : 0.3, ccx, ccy, cartFloor);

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
                cartFloor
              );
            }
            if (impact.riderDamage > 0) {
              this.damageBomber(rider, `Choque blindado con ${e.name}`);
              this.spawnFloater(
                impact.enemyKilled ? '¡K.O. BLINDADO!' : '¡IMPACTO!',
                ccx,
                ccy - 14,
                '#fb7185',
                cartFloor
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
          this.playWorldSfx('minecartClang', ccx, ccy, 0);
          this.emitWorldBurstPx(ccx, ccy, '#fb923c', 20, 1.2, 0);
          this.applyWorldHitstop(50, ccx, ccy, 0);
          this.addWorldShake(0.45, ccx, ccy, 0);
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
              this.playWorldSfx('minecartClang', ccx, ccy, cartFloor);
              this.emitWorldBurstPx(
                ccx,
                ccy,
                '#fb7185',
                22,
                1.25,
                cartFloor as 0 | 1
              );
              this.applyWorldHitstop(48, ccx, ccy, cartFloor);
              this.addWorldShake(0.4, ccx, ccy, cartFloor);
              this.spawnFloater(
                nextCombo >= 2 ? `¡EMBESTIDA x${nextCombo}!` : '¡EMBESTIDA!',
                ccx,
                ccy - 18,
                '#fb7185',
                cartFloor
              );
              break;
            }
          }
        }
      }
    }

    // 3. Head-on or overtaking crash between two minecarts: break BOTH carts & dismount riders
    for (let i = 0; i < this.minecarts.length; i++) {
      const a = this.minecarts[i];
      if (a.hp <= 0) continue;
      for (let j = i + 1; j < this.minecarts.length; j++) {
        const b = this.minecarts[j];
        if (b.hp <= 0) continue;
        const crash = resolveMinecartVsMinecartCrash(a, b);
        if (!crash) continue;
        this.cartRamCooldownMs.delete(a.id);
        this.cartRamCooldownMs.delete(b.id);
        this.minecartRamCombo.delete(a.id);
        this.minecartRamCombo.delete(b.id);

        let localAffected = false;
        const dismountCrashedRider = (riderId: string | null, cart: MinecartEntity): void => {
          if (!riderId) return;
          const rider = this.players.find((p) => p.id === riderId);
          if (!rider) return;
          rider.ridingMinecartId = null;
          this.playerMinecartDesiredDir.delete(rider.id || 'p1');
          rider.x = cart.gx * TILE_SIZE + (TILE_SIZE - rider.width) / 2;
          rider.y = cart.gy * TILE_SIZE + (TILE_SIZE - rider.height) / 2;
          rider.isInvincible = true;
          rider.invincibleTimerMs = Math.max(rider.invincibleTimerMs, 750);
          if (rider.controlSlot === 'ai') {
            rider.botMinecartCooldownMs = Math.max(rider.botMinecartCooldownMs ?? 0, 2600);
          } else {
            localAffected = true;
          }
        };
        dismountCrashedRider(crash.prevRiderAId, a);
        dismountCrashedRider(crash.prevRiderBId, b);

        const crashFloor = (a.floorLevel ?? 0) as FloorLevel;
        this.playWorldSfx('minecartClang', crash.mx, crash.my, crashFloor);
        this.emitWorldBurstPx(crash.mx, crash.my, '#fb923c', 22, 1.2, crashFloor as 0 | 1);
        this.emitWorldBurstPx(crash.mx, crash.my, '#94a3b8', 16, 1.0, crashFloor as 0 | 1);
        this.addWorldShake(0.36, crash.mx, crash.my, crashFloor);
        this.applyWorldHitstop(42, crash.mx, crash.my, crashFloor);
        this.spawnFloater('¡VAGONES ROTOS!', crash.mx, crash.my - 14, '#fb7185', (a.floorLevel ?? 0) as FloorLevel);
        if (localAffected) this.emitHud(true);
        break;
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
        if (item.isCure) {
          if (
            this.gameMode !== 'infection' ||
            p.isInfected ||
            p.isDead ||
            p.isDowned ||
            (p.knockdownTimerMs ?? 0) > 0
          ) {
            continue;
          }
        }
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
    if (this.gameMode !== 'ctf4v4') {
      if (p.team === 'alpha') {
        this.teamScores.alpha = applyScoreDelta(this.teamScores.alpha, appliedDelta);
      } else if (p.team === 'beta') {
        this.teamScores.beta = applyScoreDelta(this.teamScores.beta, appliedDelta);
      }
    }
  }

  private collectItemForPlayer(p: PlayerState, item: ItemPickup): void {
    if (item.isCure) {
      if (this.gameMode === 'infection' && this.infectionState && !p.isInfected && !p.isDead) {
        const inf = this.infectionState;
        if (inf.cureCollected) return;
        inf.cureCollected = true;
        inf.cureCollectorId = p.id ?? 'p1';
        inf.phase = 'complete';
        this.addScoreForPlayer(p, 300);
        const cx = (item.gx + 0.5) * TILE_SIZE;
        const cy = (item.gy + 0.5) * TILE_SIZE;
        this.emitWorldBurstPx(cx, cy, '#22d3ee', 26, 1.35, 0);
        this.emitWorldRingPx(cx, cy, '#10b981', 84, 0.45, 0);
        this.spawnFloater('¡CURA ACTIVADA!', cx, cy - 22, '#22d3ee', 0);
        for (const pl of this.players) {
          const pcx = pl.x + pl.width * 0.5;
          const pcy = pl.y + pl.height * 0.5;
          this.emitWorldBurstPx(pcx, pcy, '#34d399', 12, 0.9, 0);
        }
        audioController.playSfx('exit');
        this.callbacks.onToast({
          icon: '+',
          name: `¡${p.name.toUpperCase()} ACTIVÓ LA CURA!`,
          desc: 'Los Bomberman neutralizaron el brote y ganan la partida.',
          color: '#22d3ee',
        });
        this.pendingVictory = !this.player.isInfected;
        this.pendingDeathCause = `${p.name} encontró y activó la cura`;
        this.lastWinnerBannerLabel = '¡CURA ENCONTRADA · VICTORIA BOMBERMAN!';
        this.deathCooldownMs = 650;
        this.emitHud(true);
      }
      return;
    }

    if (item.isSkull) {
      const curseId = item.curseId ?? pickRandomSkullCurse();
      const curseMeta = SKULL_CURSE_META[curseId];
      p.skullCurse = createSkullCurse(curseId);
      const itemCx = (item.gx + 0.5) * TILE_SIZE;
      const itemCy = (item.gy + 0.5) * TILE_SIZE;
      const itemFloor = (item.floorLevel ?? 0) as FloorLevel;
      if (p.controlSlot !== 'ai') {
        this.playWorldSfx('bossLunge', itemCx, itemCy, itemFloor);
        this.callbacks.onToast({
          icon: '☠',
          name: curseMeta.label,
          desc: `${curseMeta.hint} · ¡Roza a otro jugador para pasarla!`,
          color: curseMeta.color,
        });
      }
      this.emitWorldBurstPx(
        itemCx,
        itemCy,
        curseMeta.color,
        16,
        1.0,
        itemFloor as 0 | 1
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

    // Disable grab, kick, and throw pickups completely in Battle Royale for fairness
    if (
      this.gameMode === 'battleroyale' &&
      (item.powerupId === 'KICK' || item.powerupId === 'GRAB' || item.powerupId === 'THROW')
    ) {
      return;
    }

    const meta = POWERUP_META[item.powerupId];
    const appliedDesc = applyPowerupToPlayer(p, item.powerupId);
    const isEgg = item.powerupId.startsWith('MOUNT_') || item.powerupId.startsWith('PET_EGG_');

    if (isEgg && p.pet) {
      p.pet.emote = 'happy';
      p.pet.emoteTimerMs = 1200;
    }

    if (this.gameMode === 'battleroyale' && isEgg && p.pet) {
      p.pet.brTransportOnly = true;
      p.pet.level = 1;
      p.pet.xp = 0;
      p.pet.staminaMs = BR_MOUNT_MAX_RIDE_MS;
      p.pet.maxStaminaMs = BR_MOUNT_MAX_RIDE_MS;
      p.pet.fleeing = false;
      p.pet.hp = BR_MOUNT_MAX_HP;
      p.pet.maxHp = BR_MOUNT_MAX_HP;
      p.pet.mounted = true;
      p.mount = 'beast';
    }

    const finalDesc =
      this.gameMode === 'battleroyale' && isEgg
        ? 'Solo transporte (+velocidad temporal). Si montás mucho se cansará y huirá.'
        : appliedDesc;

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

    const pickupCx = (item.gx + 0.5) * TILE_SIZE;
    const pickupCy = (item.gy + 0.5) * TILE_SIZE;
    const pickupFloor = (item.floorLevel ?? 0) as FloorLevel;
    if (p.controlSlot !== 'ai') {
      this.playWorldSfx('pickup', pickupCx, pickupCy, pickupFloor);
      this.callbacks.onToast({
        icon: meta.shortTag,
        name: meta.label,
        desc: modeDef.sharedPowerups ? `${finalDesc} (Compartido con equipo)` : finalDesc,
        color: meta.color,
        powerupId: item.powerupId,
      });
    }
    this.emitWorldBurstPx(
      pickupCx,
      pickupCy,
      meta.color,
      14,
      0.95,
      pickupFloor as 0 | 1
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
    if (this.gameMode === 'infection' && owner === 'player' && !canPlaceBombInInfection(bomber)) {
      return null;
    }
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
      this.hazardBlockedKeys.has(`${gx},${gy}`) ||
      (floorLevel === 0 && this.solidPropBlockedKeys.has(`${gx},${gy}`))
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
    const baseFuseMs = this.gameMode === 'infection' ? INFECTION_BOMB_FUSE_MS : (fuseOverrideMs ?? spec.fuseMs);
    const fuseTotalMs = Math.round(baseFuseMs * (this.gameMode === 'infection' ? 1 : fuseMult));

    const passThroughOwners = this.collectOverlappingBombPassThroughIds(
      gx,
      gy,
      floorLevel,
      owner === 'player' ? ownerTag : passThroughOwnerId
    );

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
      passThroughOwners,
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
    if (
      this.gameMode === 'infection' &&
      owner === 'player' &&
      this.infectionState?.infectionStarted
    ) {
      pushSoundAlert(this.infectionState, gx, gy, ownerTag);
    }
    if (owner === 'player') {
      const placeFb = this.resolveBombFeedback(bomb);
      if (placeFb.visible) {
        audioController.playBombPlaceSfx(chosenVariant, placeFb.audio);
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
      this.emitWorldVentEmbersPx(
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

  private collectOverlappingBombPassThroughIds(
    gx: number,
    gy: number,
    floorLevel: FloorLevel,
    extraOwnerId?: string
  ): string[] {
    const ids = new Set<string>();
    if (extraOwnerId) ids.add(extraOwnerId);
    const inset = 2;
    for (const bp of this.players) {
      if (bp.isDead || !bp.id) continue;
      if ((bp.floorLevel ?? 0) !== floorLevel) continue;
      if (doesRectOverlapTile(bp.x, bp.y, bp.width, bp.height, gx, gy, inset)) {
        ids.add(bp.id);
      }
    }
    return Array.from(ids);
  }

  private updateBombs(dtMs: number, dtSec: number): void {
    for (let i = this.bombs.length - 1; i >= 0; i--) {
      const b = this.bombs[i];
      if (!b || b.isHotPotato) continue;

      if (b.state === 'CARRIED') {
        const carrierNow = this.players.find((p) => p.carryingBombId === b.id && !p.isDead && !p.isDowned);
        if (carrierNow) {
          b.floorLevel = (carrierNow.floorLevel ?? 0) as FloorLevel;
          b.px = carrierNow.x + carrierNow.width / 2;
          b.py = carrierNow.y + carrierNow.height / 2;
          b.gx = Math.floor(b.px / TILE_SIZE);
          b.gy = Math.floor(b.py / TILE_SIZE);
        } else {
          b.state = 'IDLE';
          b.gx = Math.floor(b.px / TILE_SIZE);
          b.gy = Math.floor(b.py / TILE_SIZE);
          b.px = (b.gx + 0.5) * TILE_SIZE;
          b.py = (b.gy + 0.5) * TILE_SIZE;
          b.passThroughOwners = this.collectOverlappingBombPassThroughIds(
            b.gx,
            b.gy,
            (b.floorLevel ?? 0) as FloorLevel
          );
        }
        if (!b.manualTrigger) {
          b.timerMs -= dtMs * 0.45;
          if (b.timerMs <= 0) {
            const carrier = carrierNow ?? this.players.find((p) => p.carryingBombId === b.id) ?? this.player;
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
        const duration = Math.max(120, b.arcDurationMs ?? 280);
        b.arcProgress = Math.min(1, (b.arcProgress ?? 0) + dtMs / duration);
        const startX = b.startPx ?? b.px;
        const startY = b.startPy ?? b.py;
        const endX = ((b.targetGx ?? b.gx) + 0.5) * TILE_SIZE;
        const endY = ((b.targetGy ?? b.gy) + 0.5) * TILE_SIZE;
        // Slightly snappier ballistic launch deceleration along horizontal travel
        const easeT = 1 - Math.pow(1 - b.arcProgress, 1.32);
        b.px = startX + (endX - startX) * easeT;
        b.py = startY + (endY - startY) * easeT;

        if (b.arcProgress >= 1) {
          b.gx = b.targetGx ?? b.gx;
          b.gy = b.targetGy ?? b.gy;
          b.px = (b.gx + 0.5) * TILE_SIZE;
          b.py = (b.gy + 0.5) * TILE_SIZE;
          b.state = 'IDLE';
          b.bounceTimerMs = 240;
          b.bounceDurationMs = 240;
          b.conveyorCarryDir = null;
          this.emitWorldBurstPx(b.px, b.py + 6, '#e2e8f0', 4, 0.45, (b.floorLevel ?? 0) as 0 | 1);
          b.passThroughOwners = this.collectOverlappingBombPassThroughIds(
            b.gx,
            b.gy,
            (b.floorLevel ?? 0) as FloorLevel
          );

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
          this.hazardBlockedKeys.has(`${leadGx},${leadGy}`) ||
          (bombFloorLevel === 0 && this.solidPropBlockedKeys.has(`${leadGx},${leadGy}`));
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
              this.emitWorldRingPx(b.px, b.py, '#e879f9', 22, 0.22, bombFloorLevel as 0 | 1);
              this.playWorldSfx('click', b.px, b.py, bombFloorLevel);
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
          b.passThroughOwners = this.collectOverlappingBombPassThroughIds(b.gx, b.gy, bombFloorLevel);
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
          blockedTileKeys: this.getBlockedKeysWithSolidProps(this.hazardBlockedKeys, bombFloorLevel),
        });
        if (pushRes.moved || pushRes.carryDir !== b.conveyorCarryDir) {
          const tileChanged = pushRes.gx !== b.gx || pushRes.gy !== b.gy;
          b.px = pushRes.px;
          b.py = pushRes.py;
          b.gx = pushRes.gx;
          b.gy = pushRes.gy;
          b.conveyorCarryDir = pushRes.carryDir;
          if (tileChanged) {
            b.passThroughOwners = this.collectOverlappingBombPassThroughIds(b.gx, b.gy, bombFloorLevel);
          }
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
            this.emitWorldRingPx(b.px, b.py + 6, '#fbbf24', 20, 0.24, bombFloorLevel as 0 | 1);
          }
          const beltGeyser = this.trampolines.find(
            (t) => areOnSameFloor(t.floorLevel, b.floorLevel) && t.gx === b.gx && t.gy === b.gy
          );
          if (beltGeyser && this.launchBombFromGeyser(b, beltGeyser)) {
            continue;
          }
        }
      }

      if (b.bounceTimerMs && b.bounceTimerMs > 0) {
        b.bounceTimerMs = Math.max(0, b.bounceTimerMs - dtMs);
      }

      b.timerMs -= dtMs;
      if (b.owner === 'player' && !b.manualTrigger && !b.isSubMunition && b.timerMs > 60) {
        const fuseRatio = b.timerMs / Math.max(1, b.fuseTotalMs);
        if (fuseRatio <= 0.36) {
          const tickStage = Math.min(3, Math.floor((0.36 - fuseRatio) / 0.1));
          if ((b.lastTickStage ?? -1) < tickStage) {
            b.lastTickStage = tickStage;
            const tickFb = this.resolveBombFeedback(b);
            if (tickFb.visible) {
              audioController.playBombTickSfx(b.variant ?? 'classic', tickStage, tickFb.audio);
            }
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
    const cells = computeBombExplosionCells(explosionTiles, bomb.gx, bomb.gy, effectiveRange, variant, {
      solidPropKeys: this.getFloor0SolidPropKeys(floorLevel),
    });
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
    const expFb = this.resolveExplosionFeedback(cells, bomb.px, bomb.py, floorLevel, bomb);
    if (expFb.visible) {
      audioController.playBombExplosionSfx(variant, chainDepth, bomb.owner === 'boss', expFb.audio);
    }
    const chainSpec = getChainSlowMoSpec(chainDepth);
    if (chainDepth >= 1 && !bomb.isSubMunition) {
      if (expFb.visible && (expFb.audio.gainScale ?? 0) >= 0.22) {
        this.slowMoTimerMs = Math.max(this.slowMoTimerMs, chainSpec.durationMs);
        this.slowMoScale = Math.min(this.slowMoScale, chainSpec.timeScale);
        audioController.playChainPopSfx(chainDepth, expFb.audio);
      }
      this.emitWorldRingPx(bomb.px, bomb.py, '#fde047', Math.min(82, 46 + chainDepth * 9), 0.36, floorLevel);
      this.emitWorldBurstPx(bomb.px, bomb.py, '#fde047', Math.min(18, 8 + chainDepth * 3), 1.15, floorLevel);
      this.spawnFloater(`¡CADENA x${chainDepth + 1}!`, bomb.px, bomb.py - 20, '#fde047', floorLevel);
    }
    if (expFb.visible && (expFb.audio.gainScale ?? 0) >= 0.18) {
      this.hitstopMs = Math.max(
        this.hitstopMs,
        bomb.isSubMunition
          ? 14
          : Math.max(
              chainSpec.hitstopMs,
              bomb.owner === 'boss' ? 42 : variant === 'pierce' ? 38 : 30
            )
      );
    }
    if (expFb.visible) {
      const traumaBase =
        (bomb.isSubMunition
          ? 0.16
          : bomb.owner === 'boss'
            ? 0.52
            : variant === 'pierce'
              ? 0.42
              : 0.34) + Math.min(0.16, chainDepth * 0.04);
      this.shakeTrauma = Math.min(1, this.shakeTrauma + traumaBase * (expFb.audio.gainScale ?? 1));
    }
    if (
      expFb.visible ||
      this.isWorldPointVisibleForFx(bomb.px, bomb.py, floorLevel, Math.max(96, effectiveRange * TILE_SIZE + 48))
    ) {
      this.renderer.spawnBombExplosionFx(
        bomb.px,
        bomb.py,
        variant,
        bomb.owner === 'boss',
        floorLevel
      );
    }

    if (
      this.gameMode === 'infection' &&
      floorLevel === 0 &&
      this.infectionState?.infectionStarted
    ) {
      pushSoundAlert(this.infectionState, bomb.gx, bomb.gy, bomb.ownerPlayerId);
    }

    if (floorLevel === 0) {
      const reaction = reactPropsToBlast(this.propRuntimeStates, cells, TILE_SIZE, this.wallTheme);
      const destroyedStableProps: Array<{ gx: number; gy: number; kind: StablePropKind }> = [];
      reactStablePropsToBlast(this.stablePropStates, cells, destroyedStableProps);
      this.rebuildSolidPropBlockedKeys();
      // Spawn real loot from destroyed remnants in abandoned stables (zero improvised effects)
      for (const dp of destroyedStableProps) {
        if (!isAbandonedLootPropKind(dp.kind)) continue;
        if (this.items.some((it) => it.gx === dp.gx && it.gy === dp.gy)) continue;
        const roll = Math.random();
        let dropId: PowerupId | null = null;
        if (roll < 0.16) {
          dropId = ABANDONED_STABLE_EGG_POOL[Math.floor(Math.random() * ABANDONED_STABLE_EGG_POOL.length)];
        } else if (roll < 0.72) {
          dropId = ABANDONED_STABLE_LOOT_POOL[Math.floor(Math.random() * ABANDONED_STABLE_LOOT_POOL.length)];
        }
        if (dropId) {
          const meta = POWERUP_META[dropId];
          this.items.push({
            id: `stable_loot_${this.nextIdCounter++}`,
            floorLevel: 0,
            gx: dp.gx,
            gy: dp.gy,
            powerupId: dropId,
            bobPhase: Math.random() * Math.PI * 2,
            burnImmuneMs: ITEM_BURN_IMMUNE_MS,
          });
          this.spawnFloater(
            meta.label,
            (dp.gx + 0.5) * TILE_SIZE,
            dp.gy * TILE_SIZE,
            meta.color,
            0
          );
        }
      }
      for (const decal of reaction.decals) {
        pushCombatDecal(this.combatDecals, decal);
      }
      for (const burst of reaction.bursts) {
        this.emitWorldBurstPx(burst.x, burst.y, burst.color, 6, 0.72, 0);
        this.emitWorldBurstPx(burst.x, burst.y, burst.secondaryColor, 4, 0.56, 0);
      }
      // Subtle environmental feedback when blast crosses unbridged water or lava tiles
      for (const c of cells) {
        const fk = this.floorSprites[c.gy]?.[c.gx] ?? null;
        const ok = this.platformOverlays[c.gy]?.[c.gx] ?? null;
        if (!fk || ok) continue;
        if (isWaterSurfaceKey(fk)) {
          this.emitWorldBurstPx((c.gx + 0.5) * TILE_SIZE, (c.gy + 0.5) * TILE_SIZE, '#e0f2fe', 5, 0.65, 0);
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
          this.emitWorldBurstPx((c.gx + 0.5) * TILE_SIZE, (c.gy + 0.5) * TILE_SIZE, '#fb923c', 6, 0.85, 0);
        }
      }
    }

    const blockScorer =
      (bomb.ownerPlayerId ? this.players.find((p) => p.id === bomb.ownerPlayerId) : undefined) ?? this.player;
    if (chainDepth >= 1 && !bomb.isSubMunition && bomb.owner === 'player') {
      this.addScoreForPlayer(blockScorer, chainSpec.bonusScore);
    }
    if (bomb.geyserBoosted) {
      this.emitWorldRingPx(bomb.px, bomb.py, '#38bdf8', 58, 0.32, floorLevel);
      this.emitWorldBurstPx(bomb.px, bomb.py, '#38bdf8', 12, 1.05, floorLevel);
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
        const isRoomDoor = floorLevel === 0 && this.roomDoors.has(`${cell.gx},${cell.gy}`);
        dirtyTile = true;
        this.addScoreForPlayer(blockScorer, 20);
        const cx = (cell.gx + 0.5) * TILE_SIZE;
        const cy = (cell.gy + 0.5) * TILE_SIZE;
        if (isRoomDoor) {
          this.emitWorldBurstPx(cx, cy, '#b45309', 14, 1.05, floorLevel);
          this.spawnFloater('¡PUERTA ABIERTA!', cx, cy - 18, '#fbbf24', floorLevel);
        } else {
          this.blocksBroken += 1;
          const cellTheme = this.wallThemes[cell.gy]?.[cell.gx] ?? this.wallTheme;
          this.emitWorldBurstPx(
            cx,
            cy,
            getDestructibleParticleColor(cell.gx, cell.gy, this.mapVisualSalt, cellTheme),
            12,
            0.95,
            floorLevel
          );
          if (!(floorLevel === 0 && this.openBrSupplyDropBlock(cell.gx, cell.gy, blockScorer))) {
            this.maybeSpawnDropFromBlock(cell.gx, cell.gy, floorLevel);
          }

          if (
            this.gameMode === 'infection' &&
            floorLevel === 0 &&
            this.infectionState &&
            !this.infectionState.infectionStarted &&
            cell.gx === this.infectionState.infectedBoxGx &&
            cell.gy === this.infectionState.infectedBoxGy
          ) {
            const patientZeroTarget =
              blockScorer && !blockScorer.isDead && !blockScorer.isInfected
                ? blockScorer
                : this.players
                    .filter((pl) => !pl.isDead && !pl.isInfected)
                    .sort(
                      (a, b) =>
                        Math.hypot(a.x - cx, a.y - cy) - Math.hypot(b.x - cx, b.y - cy)
                    )[0];
            if (patientZeroTarget) {
              this.emitWorldBurstPx(cx, cy, '#84cc16', 20, 1.25, floorLevel);
              this.spawnFloater('¡CAJA INFECTADA!', cx, cy - 20, '#a3e635', floorLevel);
              this.transformPlayerIntoInfected(patientZeroTarget, null, true);
            }
          } else if (
            this.gameMode === 'infection' &&
            floorLevel === 0 &&
            this.infectionState &&
            this.infectionState.infectionStarted &&
            this.infectionState.cureHidden &&
            !this.infectionState.cureRevealed &&
            cell.gx === this.infectionState.cureBoxGx &&
            cell.gy === this.infectionState.cureBoxGy
          ) {
            this.infectionState.cureRevealed = true;
            this.infectionState.cureItemGx = cell.gx;
            this.infectionState.cureItemGy = cell.gy;
            this.items.push({
              id: `cure_${this.nextIdCounter++}`,
              floorLevel: 0,
              gx: cell.gx,
              gy: cell.gy,
              powerupId: 'HEALTH_UP',
              bobPhase: 0,
              burnImmuneMs: 9999999,
              isCure: true,
            });
            this.emitWorldBurstPx(cx, cy, '#22d3ee', 22, 1.2, floorLevel);
            this.emitWorldRingPx(cx, cy, '#10b981', 64, 0.4, floorLevel);
            this.spawnFloater('¡LA CURA!', cx, cy - 22, '#22d3ee', floorLevel);
            this.callbacks.onToast({
              icon: '+',
              name: '¡LA CURA HA SIDO REVELADA!',
              desc: '¡Un Bomberman debe recogerla para erradicar la infección!',
              color: '#22d3ee',
            });
            this.emitHud(true);
          }
        }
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
            this.floorThemes,
            this.roomDoors
          );
        }
      } else {
        this.renderer.invalidateTerrain();
      }
    }

    // Cluster bomb spawns fast bouncing sub-munitions into nearby empty tiles
    if (variant === 'cluster' && !bomb.isSubMunition && bomb.owner === 'player') {
      const targets = findClusterScatterTiles(
        explosionTiles,
        bomb.gx,
        bomb.gy,
        floorBombs,
        spec.clusterCount,
        Math.random,
        this.getFloor0SolidPropKeys(floorLevel)
      );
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
        const synFb = this.resolveWorldFeedback(other.px, other.py, floorLevel);
        if (synFb.visible) audioController.playThermalSynergySfx(synFb.audio);
        this.emitWorldRingPx(other.px, other.py, '#67e8f9', 72, 0.34, floorLevel);
        this.emitWorldBurstPx(other.px, other.py, '#fde047', 14, 1.15, floorLevel);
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
        this.emitWorldBurstPx(other.px, other.py, '#7dd3fc', 10, 0.8, floorLevel);
        this.spawnFloater('+1.4s', other.px, other.py - 12, '#7dd3fc', floorLevel);
      }
    }

    // Bomb x Pressure Trap elemental synergies
    for (const trap of this.traps) {
      if (trap.destroyed || (trap.floorLevel ?? 0) !== floorLevel || !cellKeys.has(`${trap.gx},${trap.gy}`)) continue;
      const synergy = resolveBombTrapSynergy(variant, trap.kind);
      if (synergy === 'none') continue;
      const tcx = (trap.gx + 0.5) * TILE_SIZE;
      const tcy = (trap.gy + 0.5) * TILE_SIZE;
      if (synergy === 'overload_spikes') {
        trap.phase = 'cooldown';
        trap.timerMs = TRAP_COOLDOWN_MS;
        this.emitWorldRingPx(tcx, tcy, '#fb7185', 56, 0.3, floorLevel);
        this.emitWorldBurstPx(tcx, tcy, '#fb923c', 14, 1.1, floorLevel);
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
        this.emitWorldBurstPx(tcx, tcy, '#7dd3fc', 10, 0.85, floorLevel);
        this.spawnFloater('¡SELLADA!', tcx, tcy - 16, '#7dd3fc', floorLevel);
      } else if (synergy === 'thermal_shock') {
        trap.phase = 'cooldown';
        trap.timerMs = Math.max(trap.timerMs, 2600);
        const synFb = this.resolveWorldFeedback(tcx, tcy, floorLevel);
        if (synFb.visible) audioController.playThermalSynergySfx(synFb.audio);
        this.emitWorldRingPx(tcx, tcy, '#67e8f9', 68, 0.34, floorLevel);
        this.emitWorldBurstPx(tcx, tcy, '#fde047', 12, 1.1, floorLevel);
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
        this.emitWorldRingPx(tcx, tcy, '#34d399', 50, 0.28, floorLevel);
        this.emitWorldBurstPx(tcx, tcy, '#6ee7b7', 10, 1.0, floorLevel);
      } else if (synergy === 'cryo_vines') {
        trap.destroyed = true;
        trap.phase = 'cooldown';
        trap.timerMs = 0;
        this.emitWorldRingPx(tcx, tcy, '#7dd3fc', 64, 0.34, floorLevel);
        this.emitWorldBurstPx(tcx, tcy, '#4ade80', 12, 1.0, floorLevel);
        this.spawnFloater('¡RAÍCES HELADAS!', tcx, tcy - 18, '#7dd3fc', floorLevel);
        for (const e of this.enemies) {
          if (e.dying || !areOnSameFloor(e.floorLevel, floorLevel)) continue;
          if (Math.hypot(e.x + e.width / 2 - tcx, e.y + e.height / 2 - tcy) <= TILE_SIZE * 1.65) {
            e.snaredTimerMs = Math.max(e.snaredTimerMs ?? 0, 1800);
          }
        }
      } else if (synergy === 'glacial_slide') {
        this.emitWorldRingPx(tcx, tcy, '#67e8f9', 62, 0.32, floorLevel);
        this.spawnFloater('¡GLACIAR!', tcx, tcy - 18, '#67e8f9', floorLevel);
        for (const e of this.enemies) {
          if (e.dying || !areOnSameFloor(e.floorLevel, floorLevel)) continue;
          if (Math.hypot(e.x + e.width / 2 - tcx, e.y + e.height / 2 - tcy) <= TILE_SIZE * 1.6) {
            e.stunTimerMs = Math.max(e.stunTimerMs, 1200);
          }
        }
      } else if (synergy === 'magnetic_overload') {
        trap.phase = 'cooldown';
        trap.timerMs = Math.max(trap.timerMs, 2600);
        this.emitWorldRingPx(tcx, tcy, '#818cf8', 72, 0.35, floorLevel);
        this.emitWorldBurstPx(tcx, tcy, '#a5b4fc', 14, 1.1, floorLevel);
        this.spawnFloater('¡PULSO IMÁN!', tcx, tcy - 18, '#a5b4fc', floorLevel);
        for (const e of this.enemies) {
          if (e.dying || !areOnSameFloor(e.floorLevel, floorLevel)) continue;
          if (Math.hypot(e.x + e.width / 2 - tcx, e.y + e.height / 2 - tcy) <= TILE_SIZE * 1.8) {
            e.stunTimerMs = Math.max(e.stunTimerMs, 1000);
          }
        }
      } else if (synergy === 'fog_disperse') {
        trap.phase = 'cooldown';
        trap.timerMs = Math.max(trap.timerMs, 3000);
        this.emitWorldRingPx(tcx, tcy, '#cbd5e1', 74, 0.32, floorLevel);
        this.spawnFloater('¡DISPERSADA!', tcx, tcy - 18, '#e2e8f0', floorLevel);
        for (const p of this.players) {
          if (areOnSameFloor(p.floorLevel, floorLevel) && Math.hypot(p.x + p.width / 2 - tcx, p.y + p.height / 2 - tcy) <= TILE_SIZE * 3.5) {
            p.fogDebuffMs = 0;
          }
        }
      } else if (synergy === 'turret_override') {
        trap.dir = resolveTurntableDir(trap.dir ?? 'right', 1);
        trap.phase = 'cooldown';
        trap.timerMs = Math.max(trap.timerMs, 3000);
        this.emitWorldRingPx(tcx, tcy, '#fb923c', 52, 0.28, floorLevel);
        this.spawnFloater('¡DESVIADA!', tcx, tcy - 18, '#fdba74', floorLevel);
      }
    }

    // Counterplay: blasts destroy vulnerable traps (all board traps), defeat spell mages & free snared entities
    const trapAttacker =
      bomb.owner === 'player' && bomb.ownerPlayerId
        ? this.players.find((pl) => pl.id === bomb.ownerPlayerId)
        : undefined;
    for (const trap of this.traps) {
      if (trap.destroyed || (trap.floorLevel ?? 0) !== floorLevel) continue;
      if (!cellKeys.has(`${trap.gx},${trap.gy}`)) continue;
      const meta = getTrapMetaSafe(trap.kind);
      if (!meta?.destructibleByBomb) continue;
      if (trap.kind === 'turret' && variant === 'remote') continue;
      const tcx = (trap.gx + 0.5) * TILE_SIZE;
      const tcy = (trap.gy + 0.5) * TILE_SIZE;
      this.playWorldSfx('trapBreak', tcx, tcy, floorLevel);
      if (trap.kind === 'snare_vines') {
        trap.destroyed = true;
        trap.phase = 'cooldown';
        trap.timerMs = 0;
        this.emitWorldBurstPx(tcx, tcy, '#4ade80', 12, 0.9, floorLevel);
        this.spawnFloater('¡LIBERADO!', tcx, tcy - 16, '#86efac', floorLevel);
        for (const p of this.players) {
          if (areOnSameFloor(p.floorLevel, floorLevel) && cellKeys.has(`${Math.floor((p.x + p.width / 2) / TILE_SIZE)},${Math.floor((p.y + p.height / 2) / TILE_SIZE)}`)) {
            p.snaredTimerMs = 0;
          }
        }
        for (const e of this.enemies) {
          if (areOnSameFloor(e.floorLevel, floorLevel) && cellKeys.has(`${Math.floor((e.x + e.width / 2) / TILE_SIZE)},${Math.floor((e.y + e.height / 2) / TILE_SIZE)}`)) {
            e.snaredTimerMs = 0;
          }
        }
      } else if (trap.kind === 'decoy_clone') {
        trap.destroyed = true;
        trap.phase = 'cooldown';
        trap.timerMs = 0;
        const dcx = typeof trap.x === 'number' ? trap.x : tcx;
        const dcy = typeof trap.y === 'number' ? trap.y : tcy;
        this.emitWorldBurstPx(dcx, dcy, meta.color, 18, 1.15, floorLevel);
        this.emitWorldRingPx(dcx, dcy, '#e879f9', 54, 0.32, floorLevel);
        this.spawnFloater('¡ERA UN CLON!', dcx, dcy - 18, '#e879f9', floorLevel);
      } else if (trap.kind === 'spell_mage') {
        const spellColor =
          getTrapMetaSafe(resolveMageSpellKind(trap.mageSpellKind))?.color ?? '#c084fc';
        const mcx = typeof trap.x === 'number' ? trap.x : tcx;
        const mcy = typeof trap.y === 'number' ? trap.y : tcy;
        trap.destroyed = true;
        trap.phase = 'cooldown';
        trap.timerMs = 0;
        trap.decoyIsMoving = false;
        trap.mageAnimState = 'dying';
        trap.mageDeathTimerMs = MAGE_DEATH_ANIM_MS;
        trap.magePendingTarget = undefined;
        this.emitWorldBurstPx(mcx, mcy, spellColor, 18, 1.15, floorLevel);
        this.emitWorldRingPx(mcx, mcy, '#fde047', 58, 0.35, floorLevel);
        this.spawnFloater('¡MAGO ELIMINADO!', mcx, mcy - 20, '#e9d5ff', floorLevel);
        if (trapAttacker) {
          this.addScoreForPlayer(trapAttacker, 60);
        }
        // Gently fade any temporary spell zones conjured by this mage
        for (const z of this.traps) {
          if (z.ephemeralFromMageId === trap.id) {
            z.ephemeralTtlMs = Math.min(z.ephemeralTtlMs ?? 240, 240);
          }
        }
      } else {
        trap.destroyed = true;
        trap.phase = 'cooldown';
        trap.timerMs = 0;
        this.emitWorldBurstPx(tcx, tcy, meta.color, 14, 1.0, floorLevel);
        this.emitWorldRingPx(tcx, tcy, meta.color, 46, 0.28, floorLevel);
        this.spawnFloater('¡DESTRUIDA!', tcx, tcy - 16, meta.color, floorLevel);
        if (trap.kind === 'fog_emitter') {
          for (const p of this.players) {
            if (areOnSameFloor(p.floorLevel, floorLevel) && Math.hypot(p.x + p.width / 2 - tcx, p.y + p.height / 2 - tcy) <= TILE_SIZE * 3.5) {
              p.fogDebuffMs = 0;
            }
          }
        } else if (trap.kind === 'silence_field') {
          for (const p of this.players) {
            if (areOnSameFloor(p.floorLevel, floorLevel) && Math.hypot(p.x + p.width / 2 - tcx, p.y + p.height / 2 - tcy) <= TILE_SIZE * 3.5) {
              p.silencedTimerMs = 0;
            }
          }
        } else if (trap.kind === 'ice_slide') {
          for (const p of this.players) {
            if (areOnSameFloor(p.floorLevel, floorLevel) && cellKeys.has(`${Math.floor((p.x + p.width / 2) / TILE_SIZE)},${Math.floor((p.y + p.height / 2) / TILE_SIZE)}`)) {
              p.iceSlideDir = null;
            }
          }
        } else if (trap.kind === 'crumble_floor') {
          for (const p of this.players) {
            if (areOnSameFloor(p.floorLevel, floorLevel) && cellKeys.has(`${Math.floor((p.x + p.width / 2) / TILE_SIZE)},${Math.floor((p.y + p.height / 2) / TILE_SIZE)}`)) {
              p.crumbleSlowTimerMs = 0;
            }
          }
        }
      }
    }

    this.applyExplosionDamage(exp);
    this.emitHud(true);
  }

  private maybeSpawnDropFromBlock(gx: number, gy: number, floorLevel: FloorLevel = 0): void {
    if (this.gameMode === 'ctf4v4' || this.gameMode === 'escort4v4' || this.gameMode === 'infection' || this.gameMode === 'hotpotato') return;
    if (this.hazardBlockedKeys.has(`${gx},${gy}`) || this.voidMask[gy]?.[gx]) return;
    if (floorLevel === 0 && this.solidPropBlockedKeys.has(`${gx},${gy}`)) return;
    if (this.items.some((it) => (it.floorLevel ?? 0) === floorLevel && it.gx === gx && it.gy === gy)) return;

    const isBr = this.gameMode === 'battleroyale';
    const dropChance = isBr
      ? BR_BLOCK_DROP_CHANCE
      : this.activeRuleset
        ? this.activeRuleset.powerupDropRate
        : this.currentIsBoss
          ? 0.45
          : 0.36;
    if (Math.random() > dropChance) return;

    // Mounts and pet eggs are exclusive to stables — never drop them from regular destructible blocks
    let powerupId: PowerupId;
    if (isBr) {
      // Leave major advantages (shields, special bombs, vision) to airdrops & golden chests!
      const brBasicPool: PowerupId[] = ['BOMB_UP', 'FIRE_UP', 'SPEED_UP'];
      powerupId = brBasicPool[Math.floor(Math.random() * brBasicPool.length)];
    } else {
      const commonPool: PowerupId[] = ['BOMB_UP', 'FIRE_UP', 'SPEED_UP', 'HEALTH_UP', 'SHIELD_UP', 'VISION_UP'];
      const tacticalPool: PowerupId[] = ['BOMB_PACK_PIERCE', 'BOMB_PACK_CRYO', 'BOMB_PACK_CLUSTER', 'BOMB_PACK_REMOTE'];
      const capPool: PowerupId[] = ['KICK', 'GRAB'];
      if (this.player.capabilities.includes('GRAB')) {
        capPool.push('THROW');
      }

      const roll = Math.random();
      if (roll < 0.54) {
        powerupId = commonPool[Math.floor(Math.random() * commonPool.length)];
      } else if (roll < 0.80) {
        powerupId = tacticalPool[Math.floor(Math.random() * tacticalPool.length)];
      } else {
        powerupId = capPool[Math.floor(Math.random() * capPool.length)];
      }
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
    const dmg = exp.damage ?? 1;
    // Visual-only pulses (damage <= 0) and Hot Potato blasts must never damage or kill players directly
    if (dmg <= 0 || this.gameMode === 'hotpotato') return;
    const cellKeys = new Set(exp.cells.map((c) => `${c.gx},${c.gy}`));
    if (!exp.hitTargetIds) exp.hitTargetIds = new Set<string>();
    const hits = exp.hitTargetIds;
    const floorLevel = (exp.floorLevel ?? 0) as FloorLevel;

    // Burn exposed items (including skulls, never the Infection Cure) caught in explosion fire
    if (this.mechanicToggles.itemBurnEnabled) {
      for (let i = this.items.length - 1; i >= 0; i--) {
        const it = this.items[i];
        if (it.isCure) continue;
        if ((it.floorLevel ?? 0) !== floorLevel) continue;
        if (!shouldExplosionBurnPickup(it, this.mechanicToggles.itemBurnEnabled)) continue;
        if (cellKeys.has(`${it.gx},${it.gy}`)) {
          this.emitWorldBurstPx(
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
      const touchedBlast = bp.isEscortKing
        ? this.isRectTouchingCells(bp.x + 8, bp.y + 8, bp.width - 16, bp.height - 16, cellKeys)
        : cellKeys.has(`${pgx},${pgy}`);
      if (touchedBlast) {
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
          this.emitWorldBurstPx(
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
          this.emitWorldBurstPx(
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
          const cartFloor = (cart.floorLevel ?? 0) as FloorLevel;
          this.playWorldSfx('minecartClang', cx, cy, cartFloor);
          this.emitWorldBurstPx(cx, cy, '#94a3b8', 16, 1.05, cartFloor as 0 | 1);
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

    // Escolta 4v4 caravan blast hit (caravan has infinite HP; blasts stall & visibly wear it)
    if (
      this.gameMode === 'escort4v4' &&
      this.escortPhase === 'playing' &&
      this.escortCaravan &&
      floorLevel === 0 &&
      exp.ownerTeam === 'beta'
    ) {
      const caravanHitKey = 'escort:caravan';
      if (!hits.has(caravanHitKey)) {
        const solidRect = getEscortCaravanSolidRect(this.escortCaravan);
        if (
          this.isRectTouchingCells(
            solidRect.x,
            solidRect.y,
            solidRect.width,
            solidRect.height,
            cellKeys
          )
        ) {
          hits.add(caravanHitKey);
          const dmgRes = applyDamageToEscortCaravan(this.escortCaravan, 1);
          if (dmgRes.hit) {
            const cx = this.escortCaravan.x;
            const cy = this.escortCaravan.y;
            this.playWorldSfx('minecartClang', cx, cy, 0);
            this.addWorldShake(0.34, cx, cy, 0);
            this.emitWorldBurstPx(cx, cy, '#f59e0b', 16, 1.05, 0);
            this.emitWorldRingPx(cx, cy, '#fb923c', 54, 0.34);
            if (exp.ownerPlayerId) {
              const attacker = this.players.find((pl) => pl.id === exp.ownerPlayerId);
              if (attacker) {
                this.addScoreForPlayer(attacker, 50);
              }
              const stat =
                this.escortWarStats[exp.ownerPlayerId] ??
                (this.escortWarStats[exp.ownerPlayerId] = createEmptyEscortWarStat());
              stat.caravanDamageDealt += 1;
            }
            this.spawnFloater('¡CARAVANA FRENADA!', cx, cy - 18, '#fb923c', 0);
            this.emitHud(true);
          }
        }
      }
    }

    // Escolta 4v4 Act III giant haystack combustion hit (ONLY Escort bombs ignite & destroy haystacks!)
    if (
      this.gameMode === 'escort4v4' &&
      this.escortAct === 3 &&
      this.escortPhase === 'playing' &&
      this.escortLayout?.haystacks &&
      floorLevel === 0
    ) {
      for (const hs of this.escortLayout.haystacks) {
        if (hs.status === 'destroyed' || hs.status === 'destroying') continue;
        const hayHitKey = `escort:haystack:${hs.id}`;
        if (hits.has(hayHitKey)) continue;
        const touched = hs.blockedTiles.some((bt) => {
          if (cellKeys.has(`${bt.x},${bt.y}`)) return true;
          return (
            cellKeys.has(`${bt.x - 1},${bt.y}`) ||
            cellKeys.has(`${bt.x + 1},${bt.y}`) ||
            cellKeys.has(`${bt.x},${bt.y - 1}`) ||
            cellKeys.has(`${bt.x},${bt.y + 1}`)
          );
        });
        if (!touched) continue;
        hits.add(hayHitKey);
        const attackerEscortTeam =
          exp.ownerTeam === 'alpha' || exp.ownerTeam === 'beta' ? exp.ownerTeam : undefined;
        const res = applyEscortBombHitToHaystack(hs, attackerEscortTeam, exp.ownerPlayerId);
        if (res.hit) {
          const hx = (hs.gx + 0.5) * TILE_SIZE;
          const hy = (hs.gy + 0.5) * TILE_SIZE;
          this.playWorldSfx('boom', hx, hy, 0);
          this.addWorldShake(res.startedDestroying ? 0.5 : 0.28, hx, hy, 0);
          if (exp.ownerPlayerId) {
            const attacker = this.players.find((pl) => pl.id === exp.ownerPlayerId);
            if (attacker) {
              this.addScoreForPlayer(attacker, res.startedDestroying ? 200 : 75);
            }
            const stat =
              this.escortWarStats[exp.ownerPlayerId] ??
              (this.escortWarStats[exp.ownerPlayerId] = createEmptyEscortWarStat());
            stat.caravanDamageDealt += res.startedDestroying ? 2 : 1;
          }
          if (res.startedDestroying) {
            this.spawnFloater(`¡${hs.label.toUpperCase()} EN LLAMAS!`, hx, hy - 34, '#fb923c', 0);
          } else if (res.ignited) {
            this.spawnFloater('¡INCENDIADA!', hx, hy - 30, '#fbbf24', 0);
            this.callbacks.onToast({
              icon: '🔥',
              name: `${hs.label.toUpperCase()} INCENDIADO`,
              desc: '¡Seguí lanzando bombas para derribarla!',
              color: '#fb923c',
            });
          } else {
            this.spawnFloater(`${Math.round(hs.burnProgress * 100)}% 🔥`, hx, hy - 28, '#fde047', 0);
          }
          this.emitHud(true);
        } else if (res.ignoredDefender) {
          const hx = (hs.gx + 0.5) * TILE_SIZE;
          const hy = (hs.gy + 0.5) * TILE_SIZE;
          this.spawnFloater('¡INMUNE!', hx, hy - 28, '#93c5fd', 0);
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
          for (const key of this.solidPropBlockedKeys) minecartWalls.add(key);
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

      if (e.trapPortalCooldownMs && e.trapPortalCooldownMs > 0) {
        e.trapPortalCooldownMs = Math.max(0, e.trapPortalCooldownMs - dtMs);
      }
      if (e.snaredTimerMs && e.snaredTimerMs > 0) {
        e.snaredTimerMs = Math.max(0, e.snaredTimerMs - dtMs);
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
            this.getBlockedKeysWithSolidProps(this.hazardBlockedKeys, enemyFloorLevel)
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
            this.emitWorldBurstPx(e.x + e.width / 2, e.y + e.height / 2, '#86efac', 6, 0.7, enemyFloorLevel as 0 | 1);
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
              this.emitWorldBurstPx(e.x + e.width / 2, e.y + e.height / 2, '#22d3ee', 8, 0.7, enemyFloorLevel as 0 | 1);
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
            {
              bombs: enemyBombs,
              blockedTileKeys: this.hazardBlockedKeys,
              solidPropKeys: this.getFloor0SolidPropKeys(enemyFloorLevel),
            }
          )
        ) {
          frontBomb.state = 'SLIDING';
          frontBomb.vx = vec.dx * 280;
          frontBomb.vy = vec.dy * 280;
          frontBomb.passThroughOwners = [];
          e.actionCooldownMs = 1500;
          const kickFb = this.resolveBombFeedback(frontBomb);
          if (kickFb.visible) audioController.playBombKickSfx(kickFb.audio);
          this.emitWorldBurstPx(frontBomb.px, frontBomb.py, '#fb923c', 6, 0.7, enemyFloorLevel as 0 | 1);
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
      const enemyCx = enemy.x + enemy.width / 2;
      const enemyCy = enemy.y + enemy.height / 2;
      const enemyFloor = (enemy.floorLevel ?? 0) as FloorLevel;
      this.playWorldSfx(enemy.isMiniBoss ? 'reward' : 'enemyKill', enemyCx, enemyCy, enemyFloor);
      this.emitWorldBurstPx(
        enemyCx,
        enemyCy,
        enemy.isMiniBoss ? '#22d3ee' : profile.burstColor,
        enemy.isMiniBoss ? 24 : 16,
        enemy.isMiniBoss ? 1.2 : 1.05,
        enemyFloor as 0 | 1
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
          const curVitality = resolveModeVitality(this.gameMode, this.player.maxLives);
          if (this.player.maxHealth > curVitality.maxHealth) {
            this.player.maxHealth = curVitality.maxHealth;
            this.player.health = curVitality.health;
          }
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
          this.playWorldSfx('reward', enemyCx, enemyCy, enemyFloor);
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
      const enemyCx = enemy.x + enemy.width / 2;
      const enemyCy = enemy.y + enemy.height / 2;
      const enemyFloor = (enemy.floorLevel ?? 0) as FloorLevel;
      const pgx = Math.floor((killer.x + killer.width / 2) / TILE_SIZE);
      const pgy = Math.floor((killer.y + killer.height / 2) / TILE_SIZE);
      enemy.alertTimerMs = Math.max(enemy.alertTimerMs ?? 0, 2800);
      enemy.lastKnownPlayerTile = { x: pgx, y: pgy };
      this.playWorldSfx('bossHit', enemyCx, enemyCy, enemyFloor);
      if (!enemy.enraged && enemy.type === 'ESCARABAJO') {
        enemy.enraged = true;
        enemy.speed = +(enemy.speed * 1.32).toFixed(2);
        this.emitWorldBurstPx(enemyCx, enemyCy, '#f97316', 10, 0.9, enemyFloor as 0 | 1);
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
          if (!this.roomDoors.has(`${gx},${gy}`)) {
            this.maybeSpawnDropFromBlock(gx, gy, 0);
          }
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
        this.floorThemes,
        this.roomDoors
      );
      if (emitFx) {
        const cellTheme = this.wallThemes[pt.y]?.[pt.x] ?? this.wallTheme;
        const blockColor = getDestructibleParticleColor(pt.x, pt.y, this.mapVisualSalt, cellTheme);
        this.emitWorldBlockSmashFx(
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
      const bossCx = boss.x + boss.width / 2;
      const bossCy = boss.y + boss.height / 2;
      this.addWorldShake(0.14, bossCx, bossCy, 0);
      const crushFb = this.resolveWorldFeedback(bossCx, bossCy, 0);
      if (crushFb.visible) audioController.playBossCrushBlockSfx(crushFb.audio);
    }
  }

  private updateBossTelegraphs(dtMs: number): void {
    if (this.bossTelegraphs.length === 0) return;
    const { active, triggered } = stepBossTelegraphs(this.bossTelegraphs, dtMs);
    this.bossTelegraphs = active;
    if (triggered.length === 0) return;

    const changedTiles: GridPoint[] = [];
    for (const zone of triggered) {
      const zoneFb = this.resolveExplosionFeedback(
        zone.cells.map((c) => ({ gx: c.x, gy: c.y })),
        zone.cells[0] ? (zone.cells[0].x + 0.5) * TILE_SIZE : 0,
        zone.cells[0] ? (zone.cells[0].y + 0.5) * TILE_SIZE : 0,
        0
      );
      if (zoneFb.visible) {
        this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.34 * (zoneFb.audio.gainScale ?? 1));
        audioController.playSfx(zone.kind === 'frost_nova' ? 'dash' : 'boom', zoneFb.audio);
      }
      const cellKeys = new Set(zone.cells.map((c) => `${c.x},${c.y}`));
      for (const cell of zone.cells) {
        const cx = (cell.x + 0.5) * TILE_SIZE;
        const cy = (cell.y + 0.5) * TILE_SIZE;
        this.emitWorldBurstPx(cx, cy, zone.color, 7, 0.95, 0);
        if (zone.breaksBlocks && this.tiles[cell.y]?.[cell.x] === TileType.BLOCK) {
          this.tiles[cell.y][cell.x] = TileType.EMPTY;
          changedTiles.push({ x: cell.x, y: cell.y });
          if (!this.roomDoors.has(`${cell.x},${cell.y}`)) {
            this.maybeSpawnDropFromBlock(cell.x, cell.y, 0);
          }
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
          this.emitWorldRingPx(p.x + p.width / 2, p.y + p.height / 2, zone.color, 34, 0.28, 0);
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
          this.floorThemes,
          this.roomDoors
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
        this.playWorldSfx('bossRoar', bcx, bcy, 0);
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
      this.playWorldSfx('dash', bcx, bcy, 0);
      this.emitWorldBurstPx(bcx, bcy, '#7dd3fc', 18, 1.15);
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
        this.playWorldSfx('bossLunge', bcx, bcy, 0);
        const fxColor = boss.bossType === 'BOSS_CORAL' ? '#2dd4bf' : '#fb923c';
        this.emitWorldBurstPx(bcx, bcy, fxColor, 14, 1.0);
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
        this.playWorldSfx('reward', bcx, bcy, 0);
        this.emitWorldBurstPx(bcx, bcy, '#4ade80', 16, 1.05);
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
      this.playWorldSfx('dash', bcx, bcy, 0);
      this.emitWorldBurstPx(bcx, bcy, '#c084fc', 18, 1.15);
      this.spawnFloater('¡SOMBRA ABISAL!', bcx, boss.y - 10, '#c084fc');
      return;
    }

    if (boss.bossType === 'BOSS_ARENA') {
      const aliveMinions = this.enemies.filter((e) => !e.dying).length;
      boss.abilityCooldownMs = boss.phase === 3 ? 4200 : 5800;
      if (aliveMinions < 3) {
        const spawned = this.summonBossMinions(boss.phase === 3 ? 2 : 1, pgx, pgy);
        if (spawned > 0) {
          this.playWorldSfx('bossRoar', bcx, bcy, 0);
          this.emitWorldBurstPx(bcx, bcy, '#facc15', 16, 1.1);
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
      this.playWorldSfx('bossLunge', bcx, bcy, 0);
      this.emitWorldBurstPx(bcx, bcy, '#facc15', 16, 1.15);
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
      this.emitWorldBurstPx((gx + 0.5) * TILE_SIZE, (gy + 0.5) * TILE_SIZE, '#4ade80', 10, 0.9);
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
      const bossCx = boss.x + boss.width / 2;
      const bossCy = boss.y + boss.height / 2;
      this.playWorldSfx('bossRoar', bossCx, bossCy, 0);
      this.addWorldShake(0.5, bossCx, bossCy, 0);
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
        this.emitWorldBurstPx(bcx, bcy + boss.height * 0.35, bossAccent, 12, 0.85);
        this.emitWorldRingPx(bcx, bcy + boss.height * 0.35, bossAccent, 52, 0.32, 0);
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
          this.playWorldSfx('bossLunge', bcx, bcy, 0);
          this.emitWorldBurstPx(bcx, bcy + boss.height * 0.38, bossAccent, 12, 0.9);
          this.emitWorldRingPx(bcx, bcy + boss.height * 0.38, bossAccent, 54, 0.34, 0);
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
          this.playWorldSfx('bossLunge', bcx, bcy, 0);
          this.emitWorldBurstPx(bcx, bcy + boss.height * 0.3, '#f43f5e', 14, 1.05);
          this.emitWorldRingPx(bcx, bcy + boss.height * 0.3, bossAccent, 60, 0.34, 0);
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
          this.emitWorldRingPx(bcx, bcy + 6, bossAccent, 32, 0.26, 0);
        } else if (boss.aiState === 'chase' || boss.aiState === 'lunge') {
          this.renderer.spawnStepDustPx(bcx + (Math.random() - 0.5) * 20, boss.y + boss.height + 6, '#52525b', 3, 0);
          this.emitWorldRingPx(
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
    const bossCx = boss.x + boss.width / 2;
    const bossCy = boss.y + boss.height / 2;
    this.playWorldSfx('bossHit', bossCx, bossCy, 0);
    this.applyWorldHitstop(42, bossCx, bossCy, 0);
    this.addWorldShake(0.45, bossCx, bossCy, 0);
    this.emitWorldBurstPx(bossCx, bossCy, '#fb7185', 18, 1.15);

    if (boss.hp <= 0) {
      boss.defeated = true;
      boss.koTimerMs = BOSS_DEFEAT_DURATION_MS;
      this.kills += 1;
      const pts = 500;
      this.addScoreForPlayer(attacker, pts);
      this.playWorldSfx('bossRoar', bossCx, bossCy, 0);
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

    // Infection mode rule: survivors are teammates vs zombie infected (no friendly fire or self-knockdown),
    // and bomb blasts temporarily knock down zombies (visualized strictly with knockdown sprites, no rings/text).
    if (this.gameMode === 'infection') {
      if ((p.knockdownTimerMs ?? 0) > 0) return;
      const attacker = attackerPlayerId ? this.players.find((x) => x.id === attackerPlayerId) : undefined;
      if (!p.isInfected && (!attacker || !attacker.isInfected)) {
        return;
      }
      p.knockdownTimerMs = INFECTION_KNOCKDOWN_DURATION_MS;
      p.isMoving = false;
      p.carryingBombId = null;
      p.hitFlashMs = 180;
      p.isInvincible = true;
      p.invincibleTimerMs = INFECTION_KNOCKDOWN_DURATION_MS + INFECTION_KNOCKDOWN_IMMUNE_MS;
      if (attacker && attacker !== p && !attacker.isInfected && p.isInfected) {
        attacker.knockdownsScored = (attacker.knockdownsScored ?? 0) + 1;
        this.addScoreForPlayer(attacker, 75);
      }
      if (this.infectionState) {
        this.infectionState.totalKnockdowns += 1;
      }
      const cx = p.x + p.width * 0.5;
      const cy = p.y + p.height * 0.5;
      this.emitWorldBurstPx(cx, cy, p.isInfected ? '#84cc16' : '#fde047', 10, 0.8, 0);
      if (p.controlSlot !== 'ai' || attacker?.controlSlot !== 'ai') {
        this.playWorldSfx('hurt', cx, cy, 0, { requireStrictVisor: true });
      }
      this.emitHud(true);
      return;
    }

    const pFloor = (p.floorLevel ?? 0) as FloorLevel;
    const px = p.x + p.width / 2;
    const py = p.y + p.height / 2;
    const strictVisor = this.gameMode === 'battleroyale';

    const eff = this.getPlayerEffectiveMoveStats(p);
    if (eff.hasTempShield) {
      p.tempBuffs = (p.tempBuffs ?? []).filter((b) => b.id !== 'temp_shield');
      p.isInvincible = true;
      p.invincibleTimerMs = 1200;
      p.hitFlashMs = 200;
      this.playWorldSfx('hurt', px, py, pFloor, { requireStrictVisor: strictVisor });
      this.emitWorldBurstPx(px, py, '#38bdf8', 14, 1, pFloor as 0 | 1);
      this.spawnFloater('ESCUDO AURA', p.x + p.width / 2, p.y, '#38bdf8');
      this.emitHud(true);
      return;
    }

    if (p.hasShield) {
      p.hasShield = false;
      p.isInvincible = true;
      p.invincibleTimerMs = 1100;
      p.hitFlashMs = 200;
      this.playWorldSfx('hurt', px, py, pFloor, { requireStrictVisor: strictVisor });
      this.emitWorldBurstPx(px, py, '#38bdf8', 14, 1, pFloor as 0 | 1);
      this.spawnFloater('ESCUDO', p.x + p.width / 2, p.y, '#38bdf8');
      this.emitHud(true);
      return;
    }

    if (p.pet && p.pet.status === 'healthy' && !p.pet.brTransportOnly && this.gameMode !== 'battleroyale') {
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
      this.applyWorldHitstop(45, px, py, pFloor);
      if (p.controlSlot !== 'ai') {
        this.playWorldSfx('hurt', px, py, pFloor);
      }
      this.emitWorldBurstPx(
        px,
        py,
        def.bodyColor,
        18,
        1.15,
        pFloor as 0 | 1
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
    if (this.gameMode === 'escort4v4' && this.escortAct === 5 && p.isEscortKing && this.escortKing) {
      this.escortKing.hp = p.health;
      this.spawnFloater(`¡EL REY ♥${p.health}/${p.maxHealth}!`, p.x + p.width / 2, p.y - 18, '#fbbf24');
    }
    p.isInvincible = true;
    p.invincibleTimerMs = p.isEscortKing ? 600 : 1250;
    p.hitFlashMs = p.isEscortKing ? 280 : 240;
    this.applyWorldHitstop(55, px, py, pFloor);
    this.addWorldShake(0.58, px, py, pFloor);
    this.emitWorldBurstPx(px, py, '#f87171', 18, 1.1, pFloor as 0 | 1);

    if (p.health <= 0) {
      this.playWorldSfx('death', px, py, pFloor, { requireStrictVisor: strictVisor });
      if (p.carryingBombId) {
        this.bombs = this.bombs.filter((bomb) => bomb.id !== p.carryingBombId);
        p.carryingBombId = null;
      }
      if (p.carryingPlayerId) {
        this.releaseCarriedPlayerSafely(p, true);
      }
      if (p.carriedByPlayerId) {
        const holder = this.players.find((pl) => pl.id === p.carriedByPlayerId);
        if (holder && holder.carryingPlayerId === p.id) {
          holder.carryingPlayerId = null;
          holder.carryPlayerHoldMs = 0;
        }
        p.carriedByPlayerId = null;
      }
      p.thrownPlayerState = null;
      this.pendingDeathCause = cause;
      const attacker = attackerPlayerId ? this.players.find((x) => x.id === attackerPlayerId) : undefined;

      const modeDef = getGameModeDef(this.gameMode);
      if (this.gameMode === 'ctf4v4') {
        p.deaths = (p.deaths ?? 0) + 1;
        if (attacker && attacker !== p && attacker.team !== p.team) {
          attacker.kills = (attacker.kills ?? 0) + 1;
          this.addScoreForPlayer(attacker, 100);
        } else if (attacker && attacker === p) {
          this.addScoreForPlayer(p, -25);
        }
        if (this.ctfState) {
          const dropped = dropPlayerCarriedFlag(this.ctfState, p, TILE_SIZE);
          if (dropped) {
            const flagColor = dropped.team === 'alpha' ? '#38bdf8' : '#fb7185';
            audioController.playSfx('flagDrop');
            this.emitWorldRingPx(px, py, flagColor, 46, 0.34, pFloor as 0 | 1);
            this.spawnFloater('¡BANDERA CAÍDA!', p.x + p.width / 2, p.y - 16, flagColor);
          }
        }
        p.isDead = true;
        p.livesLeft = 99;
        p.respawnTimerMs = CTF_RESPAWN_DELAY_MS;
        p.defeatDurationMs = PLAYER_DEFEAT_DURATION_MS;
        p.defeatTimerMs = PLAYER_DEFEAT_DURATION_MS;
        this.clearDeployedTrapsForPlayer(p.id);
        this.spawnFloater('REAPARECIENDO...', p.x + p.width / 2, p.y, '#fbbf24');
        this.emitHud(true);
        return;
      }

      if (this.gameMode === 'escort4v4') {
        p.deaths = (p.deaths ?? 0) + 1;
        if (p.id) {
          const dStat = this.escortWarStats[p.id] ?? (this.escortWarStats[p.id] = createEmptyEscortWarStat());
          dStat.deaths += 1;
        }
        if (attacker && attacker !== p && attacker.team !== p.team) {
          attacker.kills = (attacker.kills ?? 0) + 1;
          this.addScoreForPlayer(attacker, 100);
          if (attacker.id) {
            const aStat =
              this.escortWarStats[attacker.id] ?? (this.escortWarStats[attacker.id] = createEmptyEscortWarStat());
            aStat.kills += 1;
          }
          if (this.escortAct === 4 && (attacker.team === 'alpha' || attacker.team === 'beta')) {
            this.escortAct4Scores[attacker.team] += 1;
          }
        } else if (attacker && attacker === p) {
          this.addScoreForPlayer(p, -25);
        }
        p.isDead = true;
        p.defeatDurationMs = PLAYER_DEFEAT_DURATION_MS;
        p.defeatTimerMs = PLAYER_DEFEAT_DURATION_MS;
        this.clearDeployedTrapsForPlayer(p.id);

        if (this.escortAct === 5 && p.isEscortKing && this.escortKing) {
          // KING HAS NO RESPAWN -> WAR ENDS!
          this.escortKing.hp = 0;
          this.escortKing.alive = false;
          p.respawnTimerMs = 0;
          p.livesLeft = 0;
          this.emitWorldBurstPx(px, py, '#fbbf24', 32, 1.4, 0);
          this.emitWorldRingPx(px, py, '#fb7185', 96, 0.55);
          this.spawnFloater('¡EL REY HA CAÍDO!', p.x + p.width / 2, p.y - 22, '#fbbf24');
          const hunterTeam: EscortTeamId = this.escortKing.team === 'alpha' ? 'beta' : 'alpha';
          this.finishEscortMatch(
            hunterTeam,
            `El Rey ${this.escortKing.playerName} cayó en combate`,
            hunterTeam === 'alpha' ? '¡VICTORIA DE LOS ESCOLTAS!' : '¡VICTORIA DE LOS DEFENSORES!'
          );
          return;
        }

        p.livesLeft = 99;
        const isFinalStretchDefender =
          p.team === 'beta' &&
          this.escortAct <= 3 &&
          (this.escortCaravan?.progress ?? 0) >= 0.68;
        p.respawnTimerMs =
          p.team === 'beta'
            ? ESCORT_DEFENDER_RESPAWN_DELAY_MS +
              (isFinalStretchDefender ? ESCORT_DEFENDER_FINAL_STRETCH_EXTRA_MS : 0)
            : ESCORT_RESPAWN_DELAY_MS;
        this.spawnFloater('REAPARECIENDO...', p.x + p.width / 2, p.y, '#fbbf24');
        this.emitHud(true);
        return;
      }

      if (!modeDef.usesDownedRevive) {
        p.deaths = (p.deaths ?? 0) + 1;
        p.livesLeft = Math.max(0, (p.livesLeft ?? modeDef.startingLives) - 1);
        const isCompetitiveMode =
          this.gameMode === 'ffa' ||
          this.gameMode === 'teams2v2' ||
          this.gameMode === 'battleroyale';
        if (isCompetitiveMode && attacker && attacker !== p) {
          attacker.kills = (attacker.kills ?? 0) + 1;
          this.addScoreForPlayer(attacker, 100);
        } else if (isCompetitiveMode && attacker && attacker === p) {
          this.addScoreForPlayer(p, -25);
        }

        p.isDead = (p.livesLeft ?? 0) <= 0;
        if (p.isDead) {
          this.clearDeployedTrapsForPlayer(p.id);
          p.defeatDurationMs = PLAYER_DEFEAT_DURATION_MS;
          p.defeatTimerMs = PLAYER_DEFEAT_DURATION_MS;
          if (this.gameMode === 'battleroyale' && p.pet) {
            const released = p.pet;
            released.mounted = false;
            released.fleeing = true;
            released.brTransportOnly = true;
            released.fleeTimerMs = released.fleeTimerMs ?? BR_MOUNT_FLEE_LIFE_MS;
            released.maxFleeTimerMs = released.maxFleeTimerMs ?? BR_MOUNT_FLEE_LIFE_MS;
            released.hp = released.hp ?? BR_MOUNT_MAX_HP;
            released.maxHp = released.maxHp ?? BR_MOUNT_MAX_HP;
            released.invincibleTimerMs = 500;
            released.x = p.x;
            released.y = p.y;
            this.brLooseMounts.push(released);
          }
          p.pet = null;
          p.mount = null;
          p.mountTransition = null;
          p.wallBump = null;
          p.wallBumpLockedDir = null;
          this.petOwnerTiles.delete(p.id ?? 'p1');
        } else {
          // A lost life in non-CTF modes restores health only (equipped class traps are CTF-exclusive).
          this.clearDeployedTrapsForPlayer(p.id);
          p.health = p.maxHealth;
        }
        this.teamLives = computeTeamLives(this.players);
        this.spawnFloater(
          p.isDead ? '¡FUERA!' : '¡VIDA -1!',
          p.x + p.width / 2,
          p.y,
          '#f87171'
        );

        if (this.gameMode === 'battleroyale' && this.brState && p.isDead) {
          this.brState.eliminationCounter += 1;
          p.eliminationOrder = this.brState.eliminationCounter;
          p.eliminatedAtMs = this.elapsedMs;

          const aliveAfter = this.players.filter(isPlayerStillInMatch);
          const victimRank = aliveAfter.length + 1;
          const lowerCause = cause.toLowerCase();
          const kfCause = lowerCause.includes('tormenta')
            ? 'storm'
            : lowerCause.includes('meteorito')
              ? 'meteor'
              : lowerCause.includes('colapso')
                ? 'collapse'
                : attacker
                  ? 'bomb'
                  : 'other';
          const attackerLabel =
            attacker && attacker !== p
              ? attacker.name ?? 'Bomber'
              : kfCause === 'storm'
                ? 'Tormenta'
                : kfCause === 'meteor'
                  ? 'Meteorito'
                  : kfCause === 'collapse'
                    ? 'Colapso'
                    : attacker === p
                      ? p.name ?? 'Autobomba'
                      : 'Arena';
          this.brState.nextKillFeedId = pushKillFeedEntry(
            this.brState.killFeed,
            this.brState.nextKillFeedId,
            {
              attacker: attackerLabel,
              victim: p.name ?? 'Bomber',
              cause: kfCause,
              isLocalVictim: p === this.player,
              isLocalAttacker: Boolean(attacker && attacker === this.player && attacker !== p),
            }
          );

          // Spawn loot drop ring on victim elimination
          const victimGx = Math.max(1, Math.min((this.tiles[0]?.length ?? 3) - 2, Math.floor((p.x + p.width / 2) / TILE_SIZE)));
          const victimGy = Math.max(1, Math.min(this.tiles.length - 2, Math.floor((p.y + p.height / 2) / TILE_SIZE)));
          const lootList = buildEliminationLoot(p);
          const lootSpots: GridPoint[] = [
            { x: victimGx, y: victimGy },
            { x: victimGx + 1, y: victimGy },
            { x: victimGx - 1, y: victimGy },
            { x: victimGx, y: victimGy + 1 },
            { x: victimGx, y: victimGy - 1 },
          ];
          let spotIdx = 0;
          for (const pid of lootList) {
            while (
              spotIdx < lootSpots.length &&
              this.tiles[lootSpots[spotIdx].y]?.[lootSpots[spotIdx].x] !== TileType.EMPTY
            ) {
              spotIdx++;
            }
            const spot = lootSpots[spotIdx] ?? { x: victimGx, y: victimGy };
            spotIdx++;
            this.items.push({
              id: `br_loot_${this.nextIdCounter++}`,
              floorLevel: 0,
              gx: spot.x,
              gy: spot.y,
              powerupId: pid,
              bobPhase: Math.random() * Math.PI * 2,
              burnImmuneMs: ITEM_BURN_IMMUNE_MS + 900,
            });
          }

          if (p === this.player && aliveAfter.length >= 2) {
            this.brState.spectator = {
              active: true,
              targetId: aliveAfter[0].id ?? null,
              localRank: victimRank,
              eliminatedBy: attackerLabel,
            };
            this.callbacks.onToast({
              icon: '👁',
              name: `ELIMINADO · #${victimRank}/${this.players.length}`,
              desc: 'Modo espectador activo · [←/→] cambiar cámara',
              color: '#c084fc',
            });
          } else if (this.brState.spectator.active && this.brState.spectator.targetId === p.id) {
            this.brState.spectator.targetId = getNextSpectatorTargetId(this.players, p.id ?? null, 1);
          }

          if (aliveAfter.length <= 1) {
            const outcome = resolveBattleRoyaleWinner(this.players, this.player.id || 'p1', this.elapsedMs);
            this.pendingVictory = outcome.victory;
            this.pendingDeathCause = outcome.causeLabel;
            this.lastWinnerBannerLabel = outcome.bannerLabel;
            this.deathCooldownMs = PLAYER_DEFEAT_DURATION_MS + 220;
            this.brState.spectator.active = false;
          }
        } else if (this.gameMode === 'teams2v2') {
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
        p.deaths = (p.deaths ?? 0) + 1;
        p.livesLeft = Math.max(0, (p.livesLeft ?? modeDef.startingLives) - 1);
        if ((p.livesLeft ?? 0) <= 0) {
          p.isDowned = false;
          p.reviveProgressMs = 0;
          p.isDead = true;
          p.defeatDurationMs = PLAYER_DEFEAT_DURATION_MS;
          p.defeatTimerMs = PLAYER_DEFEAT_DURATION_MS;
          this.clearDeployedTrapsForPlayer(p.id);
          p.pet = null;
          p.mount = null;
          p.mountTransition = null;
          p.wallBump = null;
          p.wallBumpLockedDir = null;
          this.petOwnerTiles.delete(p.id ?? 'p1');
          this.spawnFloater('¡SIN VIDAS!', p.x + p.width / 2, p.y, '#f87171');
        } else {
          p.isDowned = true;
          p.reviveProgressMs = 0;
          this.spawnFloater(`¡CAÍDO! ♥${p.livesLeft}`, p.x + p.width / 2, p.y, '#34d399');
        }
        this.teamLives = computeTeamLives(this.players);
        if (isCoopSquadDefeated(this.players)) {
          this.pendingVictory = false;
          this.pendingDeathCause = `Escuadrón sin aliados activos · ${cause}`;
          this.deathCooldownMs = this.players.every((pl) => pl.isDead)
            ? PLAYER_DEFEAT_DURATION_MS + 60
            : 450;
        }
      }
      this.emitHud(true);
    } else {
      this.playWorldSfx('hurt', px, py, pFloor, { requireStrictVisor: strictVisor });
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

    const isBr = this.gameMode === 'battleroyale';
    const isInf = this.gameMode === 'infection';
    const isHp = this.gameMode === 'hotpotato';
    const cureCollectorId = isInf ? (this.infectionState?.cureCollectorId ?? null) : null;
    const standings = isHp
      ? computeHotPotatoStandings(this.players, this.elapsedMs)
      : isInf
        ? computeInfectionStandings(this.players, this.elapsedMs, cureCollectorId)
        : isBr
          ? computeBattleRoyaleStandings(this.players, this.elapsedMs)
          : computeMatchStandings(this.players);
    const localStanding = standings.find((s) => s.id === (this.player.id ?? 'p1'));
    const winnerLabel = this.lastWinnerBannerLabel;
    const pZero = isInf && this.infectionState?.patientZeroId
      ? this.players.find((pl) => pl.id === this.infectionState?.patientZeroId)?.name
      : undefined;
    const lastSurv = isInf ? standings[0]?.name : undefined;
    const curedByName =
      isInf && cureCollectorId
        ? (this.players.find((pl) => pl.id === cureCollectorId)?.name ?? standings[0]?.name)
        : undefined;

    this.callbacks.onGameFinished({
      score: Math.round(this.player.score ?? this.score),
      bestScore: Math.round(Math.max(this.bestScore, this.score)),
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
      placement: isBr || isInf || isHp ? (localStanding?.rank ?? this.players.length) : undefined,
      totalPlayers: isBr || isInf || isHp ? this.players.length : undefined,
      supplyDropsOpened: isBr ? (this.brState?.supplyDropsOpened ?? 0) : undefined,
      eventsSurvived: isBr ? (this.brState?.eventsSurvived ?? 0) : undefined,
      ctfCaptures: this.ctfState ? { ...this.ctfState.captures } : undefined,
      ctfTargetCaptures: this.ctfState?.targetCaptures,
      escortActReached: this.gameMode === 'escort4v4' ? this.escortAct : undefined,
      escortKingName: this.gameMode === 'escort4v4' ? this.escortKing?.playerName : undefined,
      escortKingTeam: this.gameMode === 'escort4v4' ? this.escortKing?.team : undefined,
      escortPlayerTeam: this.gameMode === 'escort4v4' ? this.escortPlayerTeam : undefined,
      patientZeroName: pZero,
      lastSurvivorName: lastSurv,
      infectionTotalKnockdowns: isInf ? (this.infectionState?.totalKnockdowns ?? 0) : undefined,
      infectionVegCoveragePct: isInf ? Math.round((this.infectionState?.vegCoverageRatio ?? 0) * 100) : undefined,
      infectionCuredByName: curedByName,
      hotPotatoRounds: isHp ? (this.hotPotatoState?.round ?? 1) : undefined,
      hotPotatoTotalPasses: isHp ? (this.hotPotatoState?.totalPasses ?? 0) : undefined,
      hotPotatoTotalMisses: isHp ? (this.hotPotatoState?.totalMisses ?? 0) : undefined,
    });
  }

  private transformPlayerIntoInfected(
    victim: PlayerState,
    attacker: PlayerState | null,
    isPatientZero: boolean
  ): void {
    const inf = this.infectionState;
    if (!inf || victim.isInfected) return;
    victim.isInfected = true;
    victim.team = 'beta';
    victim.infectedAtMs = Math.round(this.elapsedMs);
    inf.infectionOrderCounter += 1;
    victim.infectionOrder = inf.infectionOrderCounter;
    victim.maxBombs = 0;
    victim.speed = INFECTION_INFECTED_SPEED;
    victim.carryingBombId = null;
    victim.knockdownTimerMs = 0;
    victim.skullCurse = null;
    victim.isInvincible = true;
    victim.invincibleTimerMs = INFECTION_TRANSFORM_IMMUNE_MS;
    victim.hitFlashMs = 200;
    const victimId = victim.id ?? 'p1';
    inf.awareOfInfectionIds.add(victimId);
    inf.vegMoveAlertAccumMs.delete(victimId);
    inf.botBushHoldTimers.delete(victimId);
    inf.botChasedPlayerIds.delete(victimId);
    inf.botChasedEnteredMs.delete(victimId);
    inf.botInvestigateTargets.delete(victimId);
    inf.botMoveState.delete(victimId);
    inf.botTrackedThreats.delete(victimId);

    if (isPatientZero) {
      inf.infectionStarted = true;
      inf.patientZeroId = victim.id ?? 'p1';
      inf.patientZeroTimeMs = Math.round(this.elapsedMs);
      // Once the first zombie appears, all remaining Bomberman unite as a team against the infected!
      for (const pl of this.players) {
        if (pl !== victim && !pl.isInfected) {
          pl.team = 'alpha';
        }
      }
      // Immediately hide the Cure inside a visually identical existing destructible block (zero clues!)
      const cureBlock = pickCureBoxFromTiles(this.tiles, { x: inf.infectedBoxGx, y: inf.infectedBoxGy });
      if (cureBlock) {
        inf.cureBoxGx = cureBlock.x;
        inf.cureBoxGy = cureBlock.y;
        inf.cureHidden = true;
        inf.cureRevealed = false;
        inf.cureCollected = false;
      } else {
        // Fallback only if 0 destructible blocks remain on the entire board: reveal Cure directly on open floor
        const gx = Math.max(1, Math.min((this.tiles[0]?.length ?? 3) - 2, inf.infectedBoxGx));
        const gy = Math.max(1, Math.min(this.tiles.length - 2, inf.infectedBoxGy));
        inf.cureHidden = true;
        inf.cureRevealed = true;
        inf.cureItemGx = gx;
        inf.cureItemGy = gy;
        this.items.push({
          id: `cure_${this.nextIdCounter++}`,
          floorLevel: 0,
          gx,
          gy,
          powerupId: 'HEALTH_UP',
          bobPhase: 0,
          burnImmuneMs: 9999999,
          isCure: true,
        });
      }
    } else {
      inf.totalContagions += 1;
      if (attacker) {
        attacker.contagionsMade = (attacker.contagionsMade ?? 0) + 1;
        this.addScoreForPlayer(attacker, 120);
      }
    }

    const cx = victim.x + victim.width * 0.5;
    const cy = victim.y + victim.height * 0.5;
    // Only nearby Bomberman witness the contagion sound/burst immediately; distant bots also stay alert
    for (const pl of this.players) {
      if (pl.isDead || pl.isInfected) continue;
      const pcx = pl.x + pl.width * 0.5;
      const pcy = pl.y + pl.height * 0.5;
      if (Math.hypot(pcx - cx, pcy - cy) <= INFECTION_CONTAGION_HEARING_TILES * TILE_SIZE) {
        inf.awareOfInfectionIds.add(pl.id ?? 'p1');
      }
    }

    this.emitWorldBurstPx(cx, cy, '#84cc16', 14, 0.95, 0);
    if (isPatientZero) {
      this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.35);
      audioController.playSfx('bossRoar');
    } else {
      this.addWorldShake(0.35, cx, cy, 0);
      this.playWorldSfx('bossLunge', cx, cy, 0, { requireStrictVisor: true });
    }

    const infectedCount = this.players.filter((p) => p.isInfected).length;
    const survivorsLeft = this.players.length - infectedCount;
    inf.phase = resolveInfectionPhase({
      infectionStarted: inf.infectionStarted,
      infectedCount,
      totalCount: this.players.length,
    });

    if (isPatientZero) {
      this.callbacks.onToast({
        icon: '☠',
        name: `${victim.name} ES PACIENTE CERO`,
        desc: '¡Se ocultó la cura en un bloque! Explorá y rompé bloques para encontrarla.',
        color: '#84cc16',
      });
    } else if (survivorsLeft === 1) {
      this.callbacks.onToast({
        icon: '!',
        name: '¡ÚLTIMO SUPERVIVIENTE!',
        desc: `${this.players.find((p) => !p.isInfected)?.name ?? 'Un Bomber'} resiste solo.`,
        color: '#fbbf24',
      });
    } else if (survivorsLeft > 0) {
      this.callbacks.onToast({
        icon: '☠',
        name: `${victim.name} INFECTADO`,
        desc: `Quedan ${survivorsLeft}/${this.players.length} Bomberman en equipo.`,
        color: '#84cc16',
      });
    }
    this.emitHud(true);
  }

  private updateInfectionMatch(dtMs: number): void {
    const inf = this.infectionState;
    if (!inf) return;

    // 1. Decay rustle alerts & bomb sound alerts
    stepRustleAlerts(inf.rustleAlerts, dtMs);
    stepSoundAlerts(inf.soundAlerts, dtMs);
    for (const [id, tgt] of inf.botInvestigateTargets) {
      tgt.remainingMs -= dtMs;
      if (tgt.remainingMs <= 0) inf.botInvestigateTargets.delete(id);
    }

    // 1b. Emit 3-second vegetation movement alerts strictly when survivors MOVE inside bushes
    for (const p of this.players) {
      const pgx = Math.floor((p.x + p.width * 0.5) / TILE_SIZE);
      const pgy = Math.floor((p.y + p.height * 0.5) / TILE_SIZE);
      const inVeg = Boolean(getStealthVegetationStateAt(this.propRuntimeStates, pgx, pgy));
      stepSurvivorVegetationAlert({
        state: inf,
        playerId: p.id ?? 'p1',
        gx: pgx,
        gy: pgy,
        isMoving: Boolean(p.isMoving),
        isInfected: Boolean(p.isInfected),
        isDead: Boolean(p.isDead),
        isKnockedDown: (p.knockdownTimerMs ?? 0) > 0,
        inVegetation: inVeg,
        dtMs,
      });
    }

    // 1c. Once the Cure is uncovered from its block, spot it cleanly if any survivor gets LOS to it
    if (inf.cureRevealed && !inf.cureCollected && !inf.knownCureTile) {
      const solidPropKeys = getSolidPropBlockedKeys(this.propRuntimeStates);
      const cureCx = (inf.cureItemGx + 0.5) * TILE_SIZE;
      const cureCy = (inf.cureItemGy + 0.5) * TILE_SIZE;
      for (const pl of this.players) {
        if (pl.isInfected || pl.isDead || (pl.knockdownTimerMs ?? 0) > 0) continue;
        const pcx = pl.x + pl.width * 0.5;
        const pcy = pl.y + pl.height * 0.5;
        const d = Math.hypot(cureCx - pcx, cureCy - pcy) / TILE_SIZE;
        if (
          d <= INFECTION_SURVIVOR_VISION_RANGE_TILES &&
          (d <= 1.2 || hasLineOfSight(this.tiles, pcx, pcy, cureCx, cureCy, solidPropKeys))
        ) {
          inf.knownCureTile = { x: inf.cureItemGx, y: inf.cureItemGy };
          break;
        }
      }
    }

    // 2. Contact contagion check (skip if Cure was already activated)
    if (!inf.cureCollected) {
      for (let i = 0; i < this.players.length; i++) {
        const a = this.players[i];
        if (!a.isInfected || (a.knockdownTimerMs ?? 0) > 0) continue;
        for (let j = 0; j < this.players.length; j++) {
          if (i === j) continue;
          const b = this.players[j];
          if (isInfectionContactValid(a, b, TILE_SIZE)) {
            this.transformPlayerIntoInfected(b, a, false);
          }
        }
      }
    }

    // 3. Recompute coverage and gradually spread walkable vegetation up to max cap
    const cov = computeVegetationCoverage(this.tiles, this.propRuntimeStates);
    inf.walkableCount = cov.walkableCount;
    inf.vegCount = cov.vegCount;
    inf.vegCoverageRatio = cov.ratio;

    inf.vegSpreadTimerMs -= dtMs;
    if (inf.vegSpreadTimerMs <= 0) {
      inf.vegSpreadTimerMs = getVegetationSpreadIntervalMs(cov.ratio);
      if (cov.ratio < inf.vegMaxCoverageRatio) {
        const blocked = new Set<string>();
        for (const p of this.players) {
          const pgx = Math.floor((p.x + p.width * 0.5) / TILE_SIZE);
          const pgy = Math.floor((p.y + p.height * 0.5) / TILE_SIZE);
          blocked.add(`${pgx},${pgy}`);
        }
        for (const b of this.bombs) blocked.add(`${b.gx},${b.gy}`);
        for (const it of this.items) blocked.add(`${it.gx},${it.gy}`);

        const sprouts = pickVegetationSpreadTiles({
          tiles: this.tiles,
          propStates: this.propRuntimeStates,
          blockedKeys: blocked,
          maxCoverageRatio: inf.vegMaxCoverageRatio,
          maxNewTiles: 2,
        });
        if (sprouts.length > 0) {
          let addedAny = false;
          for (const sp of sprouts) {
            const key = `${sp.gx},${sp.gy}`;
            const prevIdx = this.activeMapProps.findIndex((mp) => mp.gx === sp.gx && mp.gy === sp.gy);
            if (prevIdx >= 0) this.activeMapProps.splice(prevIdx, 1);
            const newProp: MapProp = {
              gx: sp.gx,
              gy: sp.gy,
              kind: sp.kind,
              variant: Math.floor(Math.random() * 4),
            };
            this.activeMapProps.push(newProp);
            this.propRuntimeStates.set(key, {
              gx: sp.gx,
              gy: sp.gy,
              kind: sp.kind,
              damageState: 'intact',
              rustleTimerMs: 520,
              rustleDir: 1,
              flashTimerMs: 0,
              extinguishTimerMs: 0,
            });
            addedAny = true;
          }
          if (addedAny) {
            const nextCov = computeVegetationCoverage(this.tiles, this.propRuntimeStates);
            inf.walkableCount = nextCov.walkableCount;
            inf.vegCount = nextCov.vegCount;
            inf.vegCoverageRatio = nextCov.ratio;
          }
        }
      }
    }

    // 4. Match end check (all 8 infected -> INFECCIÓN COMPLETA; skip if Cure already collected)
    if (inf.cureCollected) {
      inf.phase = 'complete';
      return;
    }
    const infectedCount = this.players.filter((p) => p.isInfected).length;
    inf.phase = resolveInfectionPhase({
      infectionStarted: inf.infectionStarted,
      infectedCount,
      totalCount: this.players.length,
    });
    if (inf.phase === 'complete') {
      inf.completeDelayMs += dtMs;
      if (inf.completeDelayMs >= 900) {
        this.pendingVictory = false;
        this.pendingDeathCause = 'Los 8 Bomberman fueron infectados';
        this.lastWinnerBannerLabel = 'INFECCIÓN COMPLETA';
        this.deathCooldownMs = 450;
      }
    }
  }

  private updateInfectionBotPlayer(bot: PlayerState, dtMs: number, dtSec: number): void {
    const inf = this.infectionState;
    if (!inf || (bot.knockdownTimerMs ?? 0) > 0) {
      this.updateBomberMovement(bot, null, null, dtMs, dtSec);
      return;
    }

    bot.botCooldownMs = Math.max(0, (bot.botCooldownMs ?? 0) - dtMs);
    bot.botTurnCommitMs = Math.max(0, (bot.botTurnCommitMs ?? 0) - dtMs);
    bot.botLoopRecoveryMs = Math.max(0, (bot.botLoopRecoveryMs ?? 0) - dtMs);
    const botId = bot.id || 'bot';
    const botCx = bot.x + bot.width * 0.5;
    const botCy = bot.y + bot.height * 0.5;
    const gx = Math.floor(botCx / TILE_SIZE);
    const gy = Math.floor(botCy / TILE_SIZE);
    const currentKey = `${gx},${gy}`;
    const w = this.tiles[0]?.length ?? INFECTION_MAP_WIDTH;
    const h = this.tiles.length;

    const solidPropKeys = getSolidPropBlockedKeys(this.propRuntimeStates);
    const bombBlocked = new Set<string>();
    const dangerSet = new Set<string>();
    for (const b of this.bombs) {
      if (b.state !== 'CARRIED' && b.state !== 'THROWN') {
        if (!doesRectOverlapTile(bot.x, bot.y, bot.width, bot.height, b.gx, b.gy, 2)) {
          bombBlocked.add(`${b.gx},${b.gy}`);
        }
      }
      for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        for (let step = 0; step <= (dx === 0 && dy === 0 ? 0 : b.range); step++) {
          const nx = b.gx + dx * step;
          const ny = b.gy + dy * step;
          if (nx < 0 || ny < 0 || nx >= w || ny >= h) break;
          if (this.tiles[ny]?.[nx] === TileType.WALL) break;
          dangerSet.add(`${nx},${ny}`);
          if (this.tiles[ny]?.[nx] === TileType.BLOCK) break;
        }
      }
    }

    const combinedBlocked = new Set<string>(bombBlocked);
    for (const k of solidPropKeys) combinedBlocked.add(k);
    for (const k of this.hazardBlockedKeys) combinedBlocked.add(k);

    const inDanger = dangerSet.has(currentKey);
    const dirs: ReadonlyArray<{ dx: number; dy: number; dir: Direction }> = [
      { dx: 1, dy: 0, dir: 'right' },
      { dx: -1, dy: 0, dir: 'left' },
      { dx: 0, dy: 1, dir: 'down' },
      { dx: 0, dy: -1, dir: 'up' },
    ];

    const getOrInitMoveState = (): InfectionBotMoveMemory => {
      let existing = inf.botMoveState.get(botId);
      if (!existing) {
        const sectorIdx = (bot.spawnCornerIndex ?? botId.charCodeAt(botId.length - 1)) % 8;
        const sectorTargets: ReadonlyArray<[number, number]> = [
          [Math.floor(w * 0.25), Math.floor(h * 0.25)],
          [Math.floor(w * 0.75), Math.floor(h * 0.25)],
          [Math.floor(w * 0.25), Math.floor(h * 0.75)],
          [Math.floor(w * 0.75), Math.floor(h * 0.75)],
          [Math.floor(w * 0.5), Math.floor(h * 0.25)],
          [Math.floor(w * 0.5), Math.floor(h * 0.75)],
          [Math.floor(w * 0.25), Math.floor(h * 0.5)],
          [Math.floor(w * 0.75), Math.floor(h * 0.5)],
        ];
        const [bx, by] = sectorTargets[sectorIdx] ?? [Math.floor(w / 2), Math.floor(h / 2)];
        existing = {
          dir: bot.dir,
          holdMs: 0,
          bombCooldownMs: 700 + (sectorIdx * 320) % 1600,
          hideMs: 0,
          task: 'break_blocks',
          taskTimerMs: 4400 + Math.random() * 2800,
          goalGx: null,
          goalGy: null,
          biasGx: bx,
          biasGy: by,
        };
        inf.botMoveState.set(botId, existing);
      }
      return existing;
    };

    const ms = getOrInitMoveState();

    // Track tile progress and A-B-A-B oscillations so Infection bots never jam in corners
    if (bot.botLastTileKey && bot.botLastTileKey !== currentKey) {
      const recent = bot.botRecentTiles ?? [];
      recent.unshift(bot.botLastTileKey);
      bot.botRecentTiles = recent.slice(0, 10);
      bot.botNoProgressMs = 0;
      if (recent.length >= 3 && currentKey === recent[1] && recent[0] === recent[2]) {
        bot.botLoopRecoveryMs = Math.max(bot.botLoopRecoveryMs ?? 0, 1400);
        bot.botTurnCommitMs = 0;
        ms.goalGx = null;
        ms.goalGy = null;
      }
    } else if (ms.task !== 'hide_in_bush' || ms.dir !== null) {
      bot.botNoProgressMs = (bot.botNoProgressMs ?? 0) + dtMs;
      if (bot.botNoProgressMs > 950) {
        bot.botLoopRecoveryMs = Math.max(bot.botLoopRecoveryMs ?? 0, 1400);
        bot.botTurnCommitMs = 0;
        bot.botNoProgressMs = 0;
        ms.goalGx = null;
        ms.goalGy = null;
        ms.dir = null;
        if (bot.isInfected) inf.botInvestigateTargets.delete(botId);
      }
    }
    bot.botLastTileKey = currentKey;

    const recentTiles = bot.botRecentTiles ?? [];
    const pathHistory =
      (bot.botLoopRecoveryMs ?? 0) > 0 ? [...recentTiles, ...recentTiles.slice(0, 6)] : recentTiles;

    const chooseSafeEscapeDir = (): Direction | null => {
      const visited = new Set<string>([currentKey]);
      const q: Array<{ x: number; y: number; firstDir: Direction }> = [];
      for (const d of dirs) {
        const nx = gx + d.dx;
        const ny = gy + d.dy;
        const key = `${nx},${ny}`;
        if (nx <= 0 || ny <= 0 || nx >= w - 1 || ny >= h - 1) continue;
        if (this.tiles[ny]?.[nx] !== TileType.EMPTY || combinedBlocked.has(key)) continue;
        if (!dangerSet.has(key)) return d.dir;
        visited.add(key);
        q.push({ x: nx, y: ny, firstDir: d.dir });
      }
      let head = 0;
      while (head < q.length && head < 80) {
        const cur = q[head++];
        for (const d of dirs) {
          const nx = cur.x + d.dx;
          const ny = cur.y + d.dy;
          const key = `${nx},${ny}`;
          if (visited.has(key) || nx <= 0 || ny <= 0 || nx >= w - 1 || ny >= h - 1) continue;
          if (this.tiles[ny]?.[nx] !== TileType.EMPTY || combinedBlocked.has(key)) continue;
          if (!dangerSet.has(key)) return cur.firstDir;
          visited.add(key);
          q.push({ x: nx, y: ny, firstDir: cur.firstDir });
        }
      }
      return q[0]?.firstDir ?? null;
    };

    if (inDanger) {
      const escapeDir = chooseSafeEscapeDir();
      ms.dir = escapeDir;
      ms.hideMs = 0;
      ms.task = bot.isInfected ? 'explore_sector' : 'flee_zombie';
      this.updateBomberMovement(bot, escapeDir, null, dtMs, dtSec);
      return;
    }

    const inBush = Boolean(getStealthVegetationStateAt(this.propRuntimeStates, gx, gy));
    const patrolBlocked = new Set<string>(dangerSet);
    for (const k of combinedBlocked) patrolBlocked.add(k);

    if (bot.isInfected) {
      ms.holdMs = Math.max(0, ms.holdMs - dtMs);
      ms.taskTimerMs = Math.max(0, ms.taskTimerMs - dtMs);
      ms.hideMs = 0;
      ms.task = 'explore_sector';

      // Track visited 3x3 sectors so infected bots actively sweep every corner of the arena
      const secX = Math.min(2, Math.max(0, Math.floor((gx * 3) / Math.max(1, w))));
      const secY = Math.min(2, Math.max(0, Math.floor((gy * 3) / Math.max(1, h))));
      let visitedSec = inf.botVisitedSectors.get(botId);
      if (!visitedSec) {
        visitedSec = new Map<number, number>();
        inf.botVisitedSectors.set(botId, visitedSec);
      }
      visitedSec.set(secY * 3 + secX, this.elapsedMs);

      const visible = findInfectedVisibleTarget({
        observer: bot,
        candidates: this.players,
        inBush,
        tiles: this.tiles,
        propStates: this.propRuntimeStates,
        solidPropKeys,
        tileSize: TILE_SIZE,
      });

      let goalGx: number | null = null;
      let goalGy: number | null = null;

      if (visible) {
        inf.botChasedPlayerIds.set(botId, visible.target.id ?? 'p2');
        inf.botChasedEnteredMs.set(botId, this.elapsedMs);
        const intercept =
          visible.distTiles > 1.5
            ? computeInfectedInterceptTile({
                tiles: this.tiles,
                observerGx: gx,
                observerGy: gy,
                targetGx: visible.gx,
                targetGy: visible.gy,
                targetDir: visible.target.dir,
                targetMoving: Boolean(visible.target.isMoving),
                blockedKeys: patrolBlocked,
              })
            : { x: visible.gx, y: visible.gy };
        goalGx = intercept.x;
        goalGy = intercept.y;
        inf.botInvestigateTargets.set(botId, {
          gx: visible.gx,
          gy: visible.gy,
          remainingMs: INFECTION_INVESTIGATE_HOLD_MS,
          kind: 'sight',
        });
      } else {
        // Check if a recently chased survivor slipped into a bush within 4.2s
        const prevTargetId = inf.botChasedPlayerIds.get(botId);
        let chasedInBush: PlayerState | null = null;
        if (prevTargetId) {
          const foundPrev = this.players.find((pl) => (pl.id ?? 'p2') === prevTargetId);
          if (foundPrev && !foundPrev.isInfected && !foundPrev.isDead) {
            const px = Math.floor((foundPrev.x + foundPrev.width * 0.5) / TILE_SIZE);
            const py = Math.floor((foundPrev.y + foundPrev.height * 0.5) / TILE_SIZE);
            if (getStealthVegetationStateAt(this.propRuntimeStates, px, py)) {
              chasedInBush = foundPrev;
            }
          }
        }
        const chaseEnteredMs = inf.botChasedEnteredMs.get(botId) ?? 0;
        const timeSinceSeenMs = this.elapsedMs - chaseEnteredMs;

        if (chasedInBush && timeSinceSeenMs < 4200) {
          const survGx = Math.floor((chasedInBush.x + chasedInBush.width * 0.5) / TILE_SIZE);
          const survGy = Math.floor((chasedInBush.y + chasedInBush.height * 0.5) / TILE_SIZE);
          goalGx = survGx;
          goalGy = survGy;
          inf.botInvestigateTargets.set(botId, {
            gx: survGx,
            gy: survGy,
            remainingMs: 4200 - timeSinceSeenMs,
            kind: 'rustle',
          });
        } else {
          if (prevTargetId) {
            inf.botChasedPlayerIds.delete(botId);
            inf.botChasedEnteredMs.delete(botId);
          }

          // 3-second vegetation alerts reach infected across the arena
          const existingTgt = inf.botInvestigateTargets.get(botId);
          const nearestRustle = findNearestRustleAlert(
            inf.rustleAlerts,
            gx,
            gy,
            INFECTION_VEG_ALERT_HEARING_TILES
          );
          if (
            nearestRustle &&
            (!existingTgt ||
              existingTgt.kind !== 'rustle' ||
              existingTgt.sourceAlertId !== nearestRustle.id)
          ) {
            const approx = estimateApproximateRustleTarget({
              alerts: inf.rustleAlerts,
              tiles: this.tiles,
              fromGx: gx,
              fromGy: gy,
              maxDistTiles: INFECTION_VEG_ALERT_HEARING_TILES,
              propStates: this.propRuntimeStates,
              blockedKeys: patrolBlocked,
            });
            if (approx) {
              inf.botInvestigateTargets.set(botId, {
                gx: approx.gx,
                gy: approx.gy,
                remainingMs: INFECTION_INVESTIGATE_HOLD_MS,
                sourceAlertId: approx.sourceAlertId,
                kind: 'rustle',
              });
            }
          } else if (!existingTgt) {
            // Secondary cue: nearby survivor bomb placements / blasts
            const nearestSound = findNearestSoundAlert(
              inf.soundAlerts,
              gx,
              gy,
              INFECTION_BOMB_SOUND_HEARING_TILES
            );
            if (nearestSound) {
              inf.botInvestigateTargets.set(botId, {
                gx: nearestSound.gx,
                gy: nearestSound.gy,
                remainingMs: INFECTION_INVESTIGATE_HOLD_MS * 0.75,
                sourceAlertId: nearestSound.id,
                kind: 'sound',
              });
            }
          }

          const tgt = inf.botInvestigateTargets.get(botId);
          if (tgt) {
            const arrivedAtTarget = gx === tgt.gx && gy === tgt.gy;
            const targetBlocked =
              this.tiles[tgt.gy]?.[tgt.gx] !== TileType.EMPTY ||
              patrolBlocked.has(`${tgt.gx},${tgt.gy}`);
            const nearBlockedTarget =
              targetBlocked && Math.abs(tgt.gx - gx) + Math.abs(tgt.gy - gy) <= 1;
            if (arrivedAtTarget || nearBlockedTarget) {
              inf.botInvestigateTargets.delete(botId);
            } else {
              goalGx = tgt.gx;
              goalGy = tgt.gy;
            }
          }
        }
      }

      let moveDir: Direction | null = null;
      if (goalGx !== null && goalGy !== null) {
        moveDir = findBfsNextStepForInfection({
          tiles: this.tiles,
          startGx: gx,
          startGy: gy,
          goalGx,
          goalGy,
          blockedKeys: patrolBlocked,
          maxNodes: 900,
          currentDirection: bot.dir,
          recentTiles: pathHistory,
        });
        if (!moveDir && visible && (goalGx !== visible.gx || goalGy !== visible.gy)) {
          moveDir = findBfsNextStepForInfection({
            tiles: this.tiles,
            startGx: gx,
            startGy: gy,
            goalGx: visible.gx,
            goalGy: visible.gy,
            blockedKeys: patrolBlocked,
            maxNodes: 900,
            currentDirection: bot.dir,
            recentTiles: pathHistory,
          });
        }
        if (!moveDir) {
          inf.botInvestigateTargets.delete(botId);
        }
      }

      if (!moveDir) {
        // Active sweep of least-recently visited sectors & block corridors where survivors explore
        const goalInBush =
          ms.goalGx !== null &&
          ms.goalGy !== null &&
          Boolean(getStealthVegetationStateAt(this.propRuntimeStates, ms.goalGx, ms.goalGy));
        const goalBlocked =
          ms.goalGx !== null &&
          ms.goalGy !== null &&
          (this.tiles[ms.goalGy]?.[ms.goalGx] !== TileType.EMPTY ||
            patrolBlocked.has(`${ms.goalGx},${ms.goalGy}`));
        const needNewGoal =
          ms.goalGx === null ||
          ms.goalGy === null ||
          ms.taskTimerMs <= 0 ||
          (ms.goalGx === gx && ms.goalGy === gy) ||
          goalBlocked ||
          (inBush && goalInBush);
        if (needNewGoal) {
          const explored = selectInfectedExploreGoal({
            tiles: this.tiles,
            startGx: gx,
            startGy: gy,
            propStates: this.propRuntimeStates,
            blockedKeys: patrolBlocked,
            prevGoalGx: ms.goalGx,
            prevGoalGy: ms.goalGy,
            visitedSectors: visitedSec,
            elapsedMs: this.elapsedMs,
          });
          ms.goalGx = explored.goalGx;
          ms.goalGy = explored.goalGy;
          ms.taskTimerMs = 4000 + Math.random() * 2800;
          moveDir = explored.nextDir;
        }
        if (!moveDir && ms.goalGx !== null && ms.goalGy !== null) {
          moveDir = findBfsNextStepForInfection({
            tiles: this.tiles,
            startGx: gx,
            startGy: gy,
            goalGx: ms.goalGx,
            goalGy: ms.goalGy,
            blockedKeys: patrolBlocked,
            maxNodes: 900,
            currentDirection: bot.dir,
            recentTiles: pathHistory,
          });
          if (!moveDir) {
            const explored = selectInfectedExploreGoal({
              tiles: this.tiles,
              startGx: gx,
              startGy: gy,
              propStates: this.propRuntimeStates,
              blockedKeys: patrolBlocked,
              prevGoalGx: ms.goalGx,
              prevGoalGy: ms.goalGy,
              visitedSectors: visitedSec,
              elapsedMs: this.elapsedMs,
            });
            ms.goalGx = explored.goalGx;
            ms.goalGy = explored.goalGy;
            moveDir = explored.nextDir;
          }
        }
        if (!moveDir) {
          const valid = dirs.filter((d) => {
            const tx = gx + d.dx;
            const ty = gy + d.dy;
            return this.tiles[ty]?.[tx] === TileType.EMPTY && !patrolBlocked.has(`${tx},${ty}`);
          });
          if (valid.length > 0) {
            const outOfBush = valid.filter(
              (d) => !getStealthVegetationStateAt(this.propRuntimeStates, gx + d.dx, gy + d.dy)
            );
            const pickPool = outOfBush.length > 0 ? outOfBush : valid;
            ms.dir = pickPool[Math.floor(Math.random() * pickPool.length)].dir;
            ms.holdMs = 700;
            moveDir = ms.dir;
          }
        }
      }
      ms.dir = moveDir;
      this.updateBomberMovement(bot, moveDir, null, dtMs, dtSec);
      return;
    }

    // Survivor Bomberman AI: continuous threat tracking, early predictive multi-threat escape, active Cure hunting
    ms.holdMs = Math.max(0, ms.holdMs - dtMs);
    ms.bombCooldownMs = Math.max(0, ms.bombCooldownMs - dtMs);
    ms.taskTimerMs = Math.max(0, ms.taskTimerMs - dtMs);

    const activeOwnBombs = this.bombs.filter(
      (b) => b.owner === 'player' && (b.ownerPlayerId ?? 'p1') === botId && !b.isSubMunition
    ).length;
    const canPlaceBombNow = activeOwnBombs < INFECTION_SURVIVOR_BOMBS && ms.bombCooldownMs <= 0;

    // 1. Continuously update tracked infected locations & predictions (LOS + close hearing + ally callouts + memory)
    let threatTracker = inf.botTrackedThreats.get(botId);
    if (!threatTracker) {
      threatTracker = new Map<string, TrackedInfectedThreat>();
      inf.botTrackedThreats.set(botId, threatTracker);
    }
    const trackedThreats = updateTrackedInfectedThreats({
      tracker: threatTracker,
      observer: bot,
      players: this.players,
      tiles: this.tiles,
      propStates: this.propRuntimeStates,
      solidPropKeys,
      blockedKeys: combinedBlocked,
      elapsedMs: this.elapsedMs,
      tileSize: TILE_SIZE,
    });

    if (trackedThreats.length > 0) {
      inf.awareOfInfectionIds.add(botId);
    } else if (!inf.awareOfInfectionIds.has(botId)) {
      for (const ally of this.players) {
        if (ally === bot || ally.isDead || ally.isInfected) continue;
        const allyId = ally.id || 'p1';
        if (!inf.awareOfInfectionIds.has(allyId)) continue;
        const d = Math.hypot(ally.x + ally.width * 0.5 - botCx, ally.y + ally.height * 0.5 - botCy) / TILE_SIZE;
        if (d <= INFECTION_AWARENESS_BROADCAST_TILES) {
          inf.awareOfInfectionIds.add(botId);
          break;
        }
      }
    }
    const isAware = inf.awareOfInfectionIds.has(botId);

    // Find closest active infected for direct view & defensive bomb distance checks
    let nearestInf: PlayerState | null = null;
    let nearestInfDist = Infinity;
    for (const t of trackedThreats) {
      const d = Math.hypot(t.x - botCx, t.y - botCy) / TILE_SIZE;
      if (d < nearestInfDist) {
        nearestInfDist = d;
        nearestInf = this.players.find((pl) => (pl.id ?? 'inf') === t.infectedId) ?? null;
      }
    }
    const nearestThreatDistTiles = Number.isFinite(nearestInfDist) ? nearestInfDist : null;

    const threatDistField =
      trackedThreats.length > 0
        ? computeMultiThreatDistanceField({
            tiles: this.tiles,
            threats: trackedThreats,
            blockedKeys: combinedBlocked,
          })
        : null;

    // 2. Evaluate early predictive escape or silent bush ambush
    if (trackedThreats.length > 0 && threatDistField) {
      let threatHasDirectViewOnMe = false;
      if (nearestInf && nearestThreatDistTiles !== null) {
        const threatCx = nearestInf.x + nearestInf.width * 0.5;
        const threatCy = nearestInf.y + nearestInf.height * 0.5;
        const threatGx = Math.floor(threatCx / TILE_SIZE);
        const threatGy = Math.floor(threatCy / TILE_SIZE);
        const threatInBush = Boolean(getStealthVegetationStateAt(this.propRuntimeStates, threatGx, threatGy));
        threatHasDirectViewOnMe = threatInBush
          ? isPointInInfectedForwardCone({
              originX: threatCx,
              originY: threatCy,
              dir: nearestInf.dir,
              targetX: botCx,
              targetY: botCy,
              maxDistPx: INFECTION_INFECTED_VEG_FORWARD_TILES * TILE_SIZE,
              tiles: this.tiles,
              propStates: this.propRuntimeStates,
              solidPropKeys,
            })
          : nearestThreatDistTiles <= INFECTION_INFECTED_VISION_RANGE_TILES &&
            hasLineOfSight(this.tiles, threatCx, threatCy, botCx, botCy, solidPropKeys);
      }

      const dangerEval = assessSurvivorDangerAndEscape({
        tiles: this.tiles,
        startGx: gx,
        startGy: gy,
        threats: trackedThreats,
        threatDistField,
        inBush,
        isAware,
        threatHasDirectViewOnMe,
        nearestThreatDistTiles,
      });

      if (dangerEval.shouldHoldStealth) {
        ms.task = 'hide_in_bush';
        ms.dir = null;
        ms.hideMs = Math.max(ms.hideMs, 1600);
        bot.botNoProgressMs = 0;
        this.updateBomberMovement(bot, null, null, dtMs, dtSec);
        return;
      }

      if (dangerEval.shouldFlee) {
        ms.task = 'flee_zombie';
        ms.hideMs = 0;
        const predEscape = findPredictiveSafeFleeDirection({
          tiles: this.tiles,
          startGx: gx,
          startGy: gy,
          threatDistField,
          threats: trackedThreats,
          blockedKeys: combinedBlocked,
          dangerKeys: dangerSet,
          propStates: this.propRuntimeStates,
          currentDirection: bot.dir,
        });

        // Drop a defensive bomb only when safe escape doesn't run straight into a zombie's trajectory
        if ((nearestThreatDistTiles ?? 99) <= 3.1 && canPlaceBombNow && !inBush && predEscape.bestMargin >= 1) {
          const escDir = hasSafeBombEscapeFromTile({
            tiles: this.tiles,
            startGx: gx,
            startGy: gy,
            bombRange: INFECTION_SURVIVOR_RANGE,
            blockedKeys: combinedBlocked,
            dangerKeys: dangerSet,
          });
          if (escDir) {
            const ev = DIR_VECTOR[escDir];
            const nx = gx + ev.dx;
            const ny = gy + ev.dy;
            const nextThreatSteps = threatDistField[ny * w + nx];
            if (nextThreatSteps === -1 || nextThreatSteps >= 2) {
              const placed = this.placeBomb(
                gx,
                gy,
                'player',
                INFECTION_SURVIVOR_RANGE,
                INFECTION_BOMB_FUSE_MS,
                botId,
                'classic',
                bot,
                0
              );
              if (placed) {
                ms.bombCooldownMs = 5600 + Math.random() * 1400;
                ms.dir = escDir;
                ms.holdMs = 950;
                this.updateBomberMovement(bot, escDir, null, dtMs, dtSec);
                return;
              }
            }
          }
        }

        const fallbackThreat = trackedThreats[0];
        const fleeDir =
          predEscape.dir ??
          findSafeFleeDirectionForInfection({
            tiles: this.tiles,
            startGx: gx,
            startGy: gy,
            threatGx: fallbackThreat.predGx,
            threatGy: fallbackThreat.predGy,
            blockedKeys: combinedBlocked,
            dangerKeys: dangerSet,
            propStates: this.propRuntimeStates,
            currentDirection: bot.dir,
          });
        ms.dir = fleeDir;
        ms.holdMs = 260;
        this.updateBomberMovement(bot, fleeDir, null, dtMs, dtSec);
        return;
      }
    }

    // 3. Rush to collect the Cure as soon as any survivor spots it (routing safely around threats!)
    if (inf.cureRevealed && !inf.cureCollected && inf.knownCureTile) {
      ms.task = 'collect_cure';
      ms.hideMs = 0;
      const cureDir = findBfsNextStepForInfection({
        tiles: this.tiles,
        startGx: gx,
        startGy: gy,
        goalGx: inf.knownCureTile.x,
        goalGy: inf.knownCureTile.y,
        blockedKeys: patrolBlocked,
        maxNodes: 900,
        currentDirection: bot.dir,
        recentTiles: pathHistory,
        threatDistField,
      });
      if (cureDir) {
        ms.dir = cureDir;
        ms.holdMs = 240;
        this.updateBomberMovement(bot, cureDir, null, dtMs, dtSec);
        return;
      }
    }

    // 4. Quiet stealth hold in bush only if intentionally hiding and not threatened
    if (isAware && inBush && ms.hideMs > 0 && ms.task === 'hide_in_bush') {
      ms.hideMs = Math.max(0, ms.hideMs - dtMs);
      ms.dir = null;
      bot.botNoProgressMs = 0;
      this.updateBomberMovement(bot, null, null, dtMs, dtSec);
      return;
    }

    // Soft-avoid stepping through random bushes when exploring/breaking blocks so survivors don't emit 3s rustle alerts
    const vegSoftPenaltyKeys = new Set<string>();
    if (isAware) {
      for (const st of this.propRuntimeStates.values()) {
        if (st.damageState !== 'destroyed' && isStealthVegetationKind(st.kind)) {
          vegSoftPenaltyKeys.add(`${st.gx},${st.gy}`);
        }
      }
    }

    const pickReachableGoalForSurvivor = (preferBush: boolean): { gx: number; gy: number; nextDir: Direction | null; reachableCount: number } => {
      const threatFocus = trackedThreats[0] ?? null;
      const picked = selectReachableInfectionGoal({
        tiles: this.tiles,
        startGx: gx,
        startGy: gy,
        propStates: this.propRuntimeStates,
        blockedKeys: patrolBlocked,
        preferBush,
        avoidBush: isAware && !preferBush,
        prevGoalGx: ms.goalGx,
        prevGoalGy: ms.goalGy,
        threatGx: threatFocus ? threatFocus.predGx : null,
        threatGy: threatFocus ? threatFocus.predGy : null,
      });
      return {
        gx: picked.goalGx,
        gy: picked.goalGy,
        nextDir: picked.nextDir,
        reachableCount: picked.reachableCount,
      };
    };

    const pickIntactBlockBias = (): { x: number; y: number } => {
      if (inf.knownCureTile) return inf.knownCureTile;
      const sampleBlocks: Array<{ x: number; y: number }> = [];
      for (let by = 1; by < h - 1; by += 2) {
        for (let bx = 1; bx < w - 1; bx += 2) {
          if (this.tiles[by]?.[bx] === TileType.BLOCK) {
            sampleBlocks.push({ x: bx, y: by });
          }
        }
      }
      if (sampleBlocks.length > 0) {
        return sampleBlocks[Math.floor(Math.random() * sampleBlocks.length)];
      }
      return {
        x: 2 + Math.floor(Math.random() * Math.max(1, w - 4)),
        y: 2 + Math.floor(Math.random() * Math.max(1, h - 4)),
      };
    };

    // 5. Rotate exploration & block-breaking tasks so Bomberman actively uncover the Cure
    if (ms.taskTimerMs <= 0 || ms.task === 'flee_zombie' || ms.task === 'collect_cure') {
      const roll = Math.random();
      if (!isAware) {
        ms.task = roll < 0.75 ? 'break_blocks' : 'explore_sector';
        ms.taskTimerMs = 4500 + Math.random() * 3200;
      } else {
        ms.task = roll < 0.72 ? 'break_blocks' : roll < 0.90 ? 'explore_sector' : 'hide_in_bush';
        ms.taskTimerMs = ms.task === 'hide_in_bush' ? 4200 + Math.random() * 2400 : 4400 + Math.random() * 3000;
      }
      if (ms.task === 'explore_sector' || ms.task === 'hide_in_bush') {
        const g = pickReachableGoalForSurvivor(ms.task === 'hide_in_bush');
        if (g.reachableCount < 5 && !isAware) {
          ms.task = 'break_blocks';
        } else {
          ms.goalGx = g.gx;
          ms.goalGy = g.gy;
        }
      } else {
        const bias = pickIntactBlockBias();
        ms.biasGx = bias.x;
        ms.biasGy = bias.y;
      }
    }

    if (isAware && ms.task === 'hide_in_bush' && inBush && ms.hideMs <= 0) {
      ms.hideMs = 3600 + Math.random() * 2200;
      ms.taskTimerMs = ms.hideMs + 500;
      ms.dir = null;
      bot.botNoProgressMs = 0;
      this.updateBomberMovement(bot, null, null, dtMs, dtSec);
      return;
    }

    // Task A: Break blocks safely while avoiding infected trajectories
    if (ms.task === 'break_blocks') {
      const plan = findBfsToBreakableBlock({
        tiles: this.tiles,
        startGx: gx,
        startGy: gy,
        bombRange: INFECTION_SURVIVOR_RANGE,
        blockedKeys: combinedBlocked,
        dangerKeys: dangerSet,
        biasGx: ms.biasGx,
        biasGy: ms.biasGy,
        currentDirection: bot.dir,
        recentTiles: pathHistory,
        threatDistField,
      });
      if (plan.adjacentNow && plan.escapeDir) {
        const ev = DIR_VECTOR[plan.escapeDir];
        const escThreatSteps = threatDistField ? threatDistField[(gy + ev.dy) * w + (gx + ev.dx)] : -1;
        const safeFromInfected = escThreatSteps === -1 || escThreatSteps >= 2;
        if (canPlaceBombNow && safeFromInfected) {
          const placed = this.placeBomb(
            gx,
            gy,
            'player',
            INFECTION_SURVIVOR_RANGE,
            INFECTION_BOMB_FUSE_MS,
            botId,
            'classic',
            bot,
            0
          );
          if (placed) {
            ms.bombCooldownMs = 5200 + Math.random() * 1400;
            ms.dir = plan.escapeDir;
            ms.holdMs = 1100;
            this.updateBomberMovement(bot, plan.escapeDir, null, dtMs, dtSec);
            return;
          }
        }
        if (ms.bombCooldownMs <= 1200 && activeOwnBombs === 0 && safeFromInfected) {
          ms.dir = null;
          bot.botNoProgressMs = 0;
          this.updateBomberMovement(bot, null, null, dtMs, dtSec);
          return;
        }
        ms.task = 'explore_sector';
        const g = pickReachableGoalForSurvivor(false);
        ms.goalGx = g.gx;
        ms.goalGy = g.gy;
      } else if (plan.nextDir) {
        ms.dir = plan.nextDir;
        ms.holdMs = 300;
        this.updateBomberMovement(bot, plan.nextDir, null, dtMs, dtSec);
        return;
      } else {
        ms.task = 'explore_sector';
        const g = pickReachableGoalForSurvivor(false);
        ms.goalGx = g.gx;
        ms.goalGy = g.gy;
      }
    }

    // Task B: Explore reachable sectors or slip silently to a reachable bush while avoiding infected trajectories
    const goalBlocked =
      ms.goalGx !== null &&
      ms.goalGy !== null &&
      (this.tiles[ms.goalGy]?.[ms.goalGx] !== TileType.EMPTY ||
        patrolBlocked.has(`${ms.goalGx},${ms.goalGy}`));
    if (
      ms.goalGx === null ||
      ms.goalGy === null ||
      (ms.goalGx === gx && ms.goalGy === gy) ||
      goalBlocked
    ) {
      const g = pickReachableGoalForSurvivor(ms.task === 'hide_in_bush');
      ms.goalGx = g.gx;
      ms.goalGy = g.gy;
    }

    let exploreDir = findBfsNextStepForInfection({
      tiles: this.tiles,
      startGx: gx,
      startGy: gy,
      goalGx: ms.goalGx,
      goalGy: ms.goalGy,
      blockedKeys: patrolBlocked,
      currentDirection: bot.dir,
      recentTiles: pathHistory,
      softPenaltyKeys: ms.task === 'hide_in_bush' ? undefined : vegSoftPenaltyKeys,
      threatDistField,
    });

    if (!exploreDir) {
      const g = pickReachableGoalForSurvivor(ms.task === 'hide_in_bush');
      ms.goalGx = g.gx;
      ms.goalGy = g.gy;
      exploreDir = g.nextDir;
    }

    if (exploreDir) {
      ms.dir = exploreDir;
      this.updateBomberMovement(bot, exploreDir, null, dtMs, dtSec);
      return;
    }

    const valid = dirs.filter((d) => {
      const tx = gx + d.dx;
      const ty = gy + d.dy;
      return this.tiles[ty]?.[tx] === TileType.EMPTY && !patrolBlocked.has(`${tx},${ty}`);
    });
    if (valid.length > 0) {
      const nonReverse = valid.filter((d) => d.dir !== (ms.dir ? ({ right: 'left', left: 'right', up: 'down', down: 'up' }[ms.dir]) : undefined));
      const pool = nonReverse.length > 0 ? nonReverse : valid;
      ms.dir = pool[Math.floor(Math.random() * pool.length)].dir;
      ms.holdMs = 700;
      this.updateBomberMovement(bot, ms.dir, null, dtMs, dtSec);
      return;
    }
    ms.dir = null;
    this.updateBomberMovement(bot, null, null, dtMs, dtSec);
  }

  private openBrSupplyDropBlock(gx: number, gy: number, opener?: PlayerState | null): boolean {
    const br = this.brState;
    if (!br) return false;
    const idx = br.supplyDrops.findIndex(
      (d) => d.state === 'landed' && d.gx === gx && d.gy === gy
    );
    if (idx < 0) return false;
    const drop = br.supplyDrops[idx];
    br.supplyDrops.splice(idx, 1);

    const rewards = drop.rewards ?? buildSupplyDropRewards(drop.kind);
    if (opener) {
      const stock = normalizeBombStock(opener.bombStock);
      stock[rewards.bonusBombVariant] = (stock[rewards.bonusBombVariant] ?? 0) + rewards.bonusAmmo;
      opener.bombStock = stock;
      if (rewards.grantsShield) opener.hasShield = true;
      this.addScoreForPlayer(
        opener,
        drop.kind === 'golden_chest' ? 150 : drop.kind === 'tactical_crate' ? 100 : 75
      );
      if (opener === this.player) {
        br.supplyDropsOpened += 1;
        this.callbacks.onToast({
          icon: drop.kind === 'golden_chest' ? '👑' : drop.kind === 'tactical_crate' ? '🧭' : '📦',
          name:
            drop.kind === 'golden_chest'
              ? 'BLOQUE DORADO ABIERTO'
              : drop.kind === 'tactical_crate'
                ? 'BLOQUE TÁCTICO ABIERTO'
                : 'BLOQUE DE SUMINISTRO ABIERTO',
          desc: `+${rewards.bonusAmmo} ${BOMB_VARIANTS[rewards.bonusBombVariant].shortName}${rewards.grantsShield ? ' · Escudo' : ''}`,
          color: drop.kind === 'golden_chest' ? '#fbbf24' : drop.kind === 'tactical_crate' ? '#2dd4bf' : '#34d399',
        });
      }
    }

    const lootSpots: GridPoint[] = [
      { x: gx, y: gy },
      { x: gx + 1, y: gy },
      { x: gx - 1, y: gy },
      { x: gx, y: gy + 1 },
      { x: gx, y: gy - 1 },
    ];
    let placed = 0;
    for (const pid of rewards.powerups) {
      const spot =
        lootSpots.find((s, sIdx) => sIdx >= placed && this.tiles[s.y]?.[s.x] === TileType.EMPTY) ??
        { x: gx, y: gy };
      placed++;
      this.items.push({
        id: `br_drop_item_${this.nextIdCounter++}`,
        floorLevel: 0,
        gx: spot.x,
        gy: spot.y,
        powerupId: pid,
        bobPhase: Math.random() * Math.PI * 2,
        burnImmuneMs: ITEM_BURN_IMMUNE_MS + 1200,
      });
    }

    const cx = gx * TILE_SIZE + TILE_SIZE / 2;
    const cy = gy * TILE_SIZE + TILE_SIZE / 2;
    const dropColor =
      drop.kind === 'golden_chest' ? '#fde047' : drop.kind === 'tactical_crate' ? '#2dd4bf' : '#34d399';
    this.emitWorldBurstPx(cx, cy, dropColor, 18, 1.15);
    this.playWorldSfx('reward', cx, cy, 0);
    return true;
  }

  private updateBattleRoyale(dtMs: number): void {
    const br = this.brState;
    if (!br || !br.active) return;

    stepKillFeed(br.killFeed, dtMs);

    const alivePlayers = this.players.filter(isPlayerStillInMatch);
    if (alivePlayers.length <= 1) {
      const outcome = resolveBattleRoyaleWinner(this.players, this.player.id || 'p1', this.elapsedMs);
      this.pendingVictory = outcome.victory;
      this.pendingDeathCause = outcome.causeLabel;
      this.lastWinnerBannerLabel = outcome.bannerLabel;
      this.deathCooldownMs = 450;
      br.spectator.active = false;
      return;
    }

    // 1. Storm progression & damage ticks
    const stormStep = stepBattleRoyaleStorm(br.storm, dtMs, alivePlayers.length);
    if (br.storm.state === 'waiting') {
      const waitSec = Math.ceil(br.storm.timerMs / 1000);
      if ((waitSec === 10 || (waitSec >= 1 && waitSec <= 3)) && waitSec !== br.lastStormAlertedSecond) {
        br.lastStormAlertedSecond = waitSec;
        audioController.playSfx('click');
        if (waitSec === 10) {
          this.callbacks.onToast({
            icon: '⚠',
            name: 'TORMENTA EN 10s',
            desc: '¡Entrá al círculo azul antes del cierre!',
            color: '#38bdf8',
          });
        }
      }
    } else {
      br.lastStormAlertedSecond = -1;
    }
    if (stormStep.startedShrinking && stormStep.enteredPhase !== null) {
      audioController.playSfx('bossRoar');
      this.callbacks.onToast({
        icon: '🌀',
        name: `TORMENTA FASE ${stormStep.enteredPhase}`,
        desc: '¡El círculo seguro se está cerrando!',
        color: '#c084fc',
      });
    }
    if (stormStep.triggeredCollapse) {
      const collapseEnabled = this.activeRuleset ? this.activeRuleset.suddenDeathEnabled !== false : true;
      if (collapseEnabled) {
        this.brCollapse.active = true;
        this.brCollapse.pendingQueue = buildCollapseRingTiles(this.tiles, this.brCollapse.ringIndex);
        this.brCollapse.ringTimerMs = this.brCollapse.ringIntervalMs;
        this.brCollapse.stepTimerMs = 0;
        audioController.playSfx('bossRoar');
        this.callbacks.onToast({
          icon: '☄',
          name: 'COLAPSO FINAL',
          desc: '¡Los bloques caen en espiral hacia el centro!',
          color: '#fb7185',
        });
      }
    }
    if (stormStep.damageTick) {
      for (const bp of alivePlayers) {
        const cx = bp.x + bp.width / 2;
        const cy = bp.y + bp.height / 2;
        if (isPointOutsideSafeCircle(br.storm, cx, cy)) {
          this.spawnFloater('¡TORMENTA!', cx, bp.y - 6, '#e879f9');
          this.damageBomber(bp, 'Eliminado por la Tormenta');
        }
      }
    }

    // 2. Hybrid spiral block collapse when storm reaches final phase
    if (this.brCollapse.active) {
      this.brCollapse.ringTimerMs -= dtMs;
      if (this.brCollapse.ringTimerMs <= 0) {
        this.brCollapse.ringTimerMs = this.brCollapse.ringIntervalMs;
        this.brCollapse.ringIndex += 1;
        const nextRing = buildCollapseRingTiles(this.tiles, this.brCollapse.ringIndex);
        this.brCollapse.pendingQueue.push(...nextRing);
      }
      if (this.brCollapse.pendingQueue.length > 0) {
        this.brCollapse.stepTimerMs -= dtMs;
        if (this.brCollapse.stepTimerMs <= 0) {
          this.brCollapse.stepTimerMs = 190;
          const pt = this.brCollapse.pendingQueue.shift()!;
          if (this.tiles[pt.y]?.[pt.x] !== undefined && this.tiles[pt.y][pt.x] !== TileType.WALL) {
            this.brCollapse.fallingBlocks.push({ gx: pt.x, gy: pt.y, progress: 0 });
          }
        }
      }
      for (let i = this.brCollapse.fallingBlocks.length - 1; i >= 0; i--) {
        const fb = this.brCollapse.fallingBlocks[i];
        fb.progress += dtMs / 460;
        if (fb.progress >= 1) {
          this.brCollapse.fallingBlocks.splice(i, 1);
          if (this.tiles[fb.gy]?.[fb.gx] !== undefined) {
            this.tiles[fb.gy][fb.gx] = TileType.WALL;
            this.roomDoors.delete(`${fb.gx},${fb.gy}`);
            this.gridRevision += 1;
            this.renderer.updateTerrainTile(
              fb.gx,
              fb.gy,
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
              this.floorThemes,
              this.roomDoors
            );
            this.addWorldShake(0.12, (fb.gx + 0.5) * TILE_SIZE, (fb.gy + 0.5) * TILE_SIZE, 0);
            for (const bp of this.players) {
              if (bp.isDead || bp.isDowned || bp.isJumping) continue;
              const pgx = Math.floor((bp.x + bp.width / 2) / TILE_SIZE);
              const pgy = Math.floor((bp.y + bp.height / 2) / TILE_SIZE);
              if (pgx !== fb.gx || pgy !== fb.gy) continue;
              const safe = findSafeCenterTile(this.tiles, this.brCollapse.fallingBlocks);
              bp.x = safe.x * TILE_SIZE + (TILE_SIZE - bp.width) / 2;
              bp.y = safe.y * TILE_SIZE + (TILE_SIZE - bp.height) / 2;
              this.damageBomber(bp, 'Aplastado por el Colapso');
            }
            this.bombs = this.bombs.filter((b) => !(b.gx === fb.gx && b.gy === fb.gy));
            this.items = this.items.filter((it) => !(it.gx === fb.gx && it.gy === fb.gy));
          }
        }
      }
    }

    // 3. Periodic Airdrops (mixes standard Airdrop & Tactical Crate)
    br.nextAirdropMs -= dtMs;
    if (br.nextAirdropMs <= 0 && br.supplyDrops.filter((d) => d.kind !== 'golden_chest' && d.state !== 'opened').length < 3) {
      const avoid = new Set<string>(this.getBlockedKeysWithSolidProps(this.hazardBlockedKeys, 0));
      for (const d of br.supplyDrops) {
        if (d.state !== 'opened') avoid.add(`${d.gx},${d.gy}`);
      }
      const spot = pickSafeArenaTile({
        tiles: this.tiles,
        storm: br.storm,
        avoidKeys: avoid,
        voidMask: this.voidMask,
        preferCenterBias: 0.72,
      });
      if (spot) {
        const isTactical = Math.random() < 0.35;
        const dropKind = isTactical ? 'tactical_crate' : 'airdrop';
        const rewards = buildSupplyDropRewards(dropKind);
        br.supplyDrops.push({
          id: `airdrop_${br.nextDropId++}`,
          gx: spot.x,
          gy: spot.y,
          kind: dropKind,
          state: 'falling',
          fallProgress: 0,
          fallDurationMs: BR_AIRDROP_FALL_MS,
          lifeMs: 36_000,
          pulsePhase: 0,
          symbolPowerupId: rewards.powerups[0] ?? 'FIRE_UP',
          rewards,
        });
        audioController.playSfx('pickup');
        this.callbacks.onToast({
          icon: isTactical ? '🧭' : '📦',
          name: isTactical ? 'BLOQUE TÁCTICO CAYENDO' : 'BLOQUE DE SUMINISTRO',
          desc: 'Explótalo con una bomba para liberar su recompensa.',
          color: isTactical ? '#2dd4bf' : '#34d399',
        });
      }
      br.nextAirdropMs = BR_AIRDROP_INTERVAL_MS;
    }

    // 4. Dynamic Events rotation (Meteor Shower, Golden Chest, Dense Fog, Supply Rain, Bomb Frenzy)
    if (br.activeEvent) {
      br.activeEvent.remainingMs -= dtMs;
      if (br.activeEvent.kind === 'meteor_shower') {
        br.activeEvent.meteorCooldownMs -= dtMs;
        if (br.activeEvent.meteorCooldownMs <= 0) {
          br.activeEvent.meteorCooldownMs = BR_METEOR_INTERVAL_MS;
          const avoid = new Set<string>(this.getBlockedKeysWithSolidProps(this.hazardBlockedKeys, 0));
          for (const existing of br.meteors) avoid.add(`${existing.gx},${existing.gy}`);
          const spot = pickSafeArenaTile({
            tiles: this.tiles,
            storm: br.storm,
            avoidKeys: avoid,
            voidMask: this.voidMask,
            preferCenterBias: 0.9,
          });
          if (spot) {
            br.meteors.push({
              id: `meteor_${br.nextMeteorId++}`,
              gx: spot.x,
              gy: spot.y,
              timerMs: BR_METEOR_WARNING_MS,
              durationMs: BR_METEOR_WARNING_MS,
              blastRange: 2,
            });
          }
        }
      }
      if (br.activeEvent.remainingMs <= 0) {
        br.eventsSurvived += 1;
        br.activeEvent = null;
        br.pendingFrenzyApplied = false;
      }
    } else {
      br.nextEventMs -= dtMs;
      if (br.nextEventMs <= 0) {
        const nextKind = BR_EVENT_ROTATION[br.eventCursor % BR_EVENT_ROTATION.length];
        br.eventCursor += 1;
        const meta = getBrEventMeta(nextKind);
        br.activeEvent = {
          kind: nextKind,
          label: meta.label,
          detail: meta.detail,
          remainingMs: meta.durationMs,
          durationMs: meta.durationMs,
          color: meta.color,
          meteorCooldownMs: 650,
        };
        br.nextEventMs = BR_EVENT_INTERVAL_MS;
        audioController.playSfx('reward');
        this.callbacks.onToast({
          icon:
            nextKind === 'golden_chest'
              ? '👑'
              : nextKind === 'meteor_shower'
                ? '☄'
                : nextKind === 'dense_fog'
                  ? '🌫'
                  : nextKind === 'supply_rain'
                    ? '📦'
                    : '🔥',
          name: meta.label,
          desc: meta.detail,
          color: meta.color,
        });

        if (nextKind === 'golden_chest') {
          const avoid = new Set<string>(this.getBlockedKeysWithSolidProps(this.hazardBlockedKeys, 0));
          for (const d of br.supplyDrops) {
            if (d.state !== 'opened') avoid.add(`${d.gx},${d.gy}`);
          }
          const spot = pickSafeArenaTile({
            tiles: this.tiles,
            storm: br.storm,
            avoidKeys: avoid,
            voidMask: this.voidMask,
            preferCenterBias: 0.55,
          });
          if (spot) {
            const rewards = buildSupplyDropRewards('golden_chest');
            br.supplyDrops.push({
              id: `chest_${br.nextDropId++}`,
              gx: spot.x,
              gy: spot.y,
              kind: 'golden_chest',
              state: 'falling',
              fallProgress: 0,
              fallDurationMs: 1800,
              lifeMs: 32_000,
              pulsePhase: 0,
              symbolPowerupId: rewards.powerups[0] ?? 'FIRE_UP',
              rewards,
            });
          }
        } else if (nextKind === 'supply_rain') {
          const avoid = new Set<string>(this.getBlockedKeysWithSolidProps(this.hazardBlockedKeys, 0));
          for (const d of br.supplyDrops) {
            if (d.state !== 'opened') avoid.add(`${d.gx},${d.gy}`);
          }
          for (let k = 0; k < 3; k++) {
            const spot = pickSafeArenaTile({
              tiles: this.tiles,
              storm: br.storm,
              avoidKeys: avoid,
              voidMask: this.voidMask,
              preferCenterBias: 0.8,
            });
            if (!spot) break;
            avoid.add(`${spot.x},${spot.y}`);
            const dropKind = k === 1 ? 'tactical_crate' : 'airdrop';
            const rewards = buildSupplyDropRewards(dropKind);
            br.supplyDrops.push({
              id: `rain_${br.nextDropId++}`,
              gx: spot.x,
              gy: spot.y,
              kind: dropKind,
              state: 'falling',
              fallProgress: 0,
              fallDurationMs: BR_AIRDROP_FALL_MS + k * 450,
              lifeMs: 36_000,
              pulsePhase: k * 1.1,
              symbolPowerupId: rewards.powerups[0] ?? 'FIRE_UP',
              rewards,
            });
          }
        } else if (nextKind === 'bomb_frenzy') {
          for (const bp of alivePlayers) {
            this.applyTempBuffToPlayer(bp, {
              id: 'overdrive',
              label: 'FURIA',
              color: '#e879f9',
              remainingMs: BR_FRENZY_DURATION_MS,
              durationMs: BR_FRENZY_DURATION_MS,
            });
            this.applyTempBuffToPlayer(bp, {
              id: 'mega_fire',
              label: 'MEGA LLAMA',
              color: '#fb923c',
              remainingMs: BR_FRENZY_DURATION_MS,
              durationMs: BR_FRENZY_DURATION_MS,
            });
          }
        }
      }
    }

    // 5. Update Falling / Landed Destructible Symbol Blocks (opened only when exploded by bombs or meteors)
    for (let i = br.supplyDrops.length - 1; i >= 0; i--) {
      const drop = br.supplyDrops[i];
      if (drop.state === 'falling') {
        drop.fallProgress += dtMs / Math.max(1, drop.fallDurationMs);
        if (drop.fallProgress >= 1) {
          drop.fallProgress = 1;
          if (this.tiles[drop.gy]?.[drop.gx] !== TileType.EMPTY) {
            br.supplyDrops.splice(i, 1);
            continue;
          }
          drop.state = 'landed';
          this.tiles[drop.gy][drop.gx] = TileType.BLOCK;
          this.gridRevision += 1;
          this.renderer.updateTerrainTile(
            drop.gx,
            drop.gy,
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
            this.floorThemes,
            this.roomDoors
          );
          // Push any bomber standing on the exact landing tile cleanly onto an adjacent empty cell.
          for (const bp of alivePlayers) {
            const pgx = Math.floor((bp.x + bp.width / 2) / TILE_SIZE);
            const pgy = Math.floor((bp.y + bp.height / 2) / TILE_SIZE);
            if (pgx === drop.gx && pgy === drop.gy) {
              const neighbor = [
                { x: drop.gx + 1, y: drop.gy },
                { x: drop.gx - 1, y: drop.gy },
                { x: drop.gx, y: drop.gy + 1 },
                { x: drop.gx, y: drop.gy - 1 },
              ].find((pt) => this.tiles[pt.y]?.[pt.x] === TileType.EMPTY);
              if (neighbor) {
                bp.x = neighbor.x * TILE_SIZE + (TILE_SIZE - bp.width) / 2;
                bp.y = neighbor.y * TILE_SIZE + (TILE_SIZE - bp.height) / 2;
              }
            }
          }
          const cx = drop.gx * TILE_SIZE + TILE_SIZE / 2;
          const cy = drop.gy * TILE_SIZE + TILE_SIZE / 2;
          this.addWorldShake(0.16, cx, cy, 0);
          this.playWorldSfx('minecartLand', cx, cy, 0);
        }
      } else if (drop.state === 'landed') {
        if (this.tiles[drop.gy]?.[drop.gx] !== TileType.BLOCK) {
          br.supplyDrops.splice(i, 1);
          continue;
        }
        drop.lifeMs -= dtMs;
        if (drop.lifeMs <= 0) {
          this.tiles[drop.gy][drop.gx] = TileType.EMPTY;
          this.gridRevision += 1;
          this.renderer.updateTerrainTile(
            drop.gx,
            drop.gy,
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
            this.floorThemes,
            this.roomDoors
          );
          br.supplyDrops.splice(i, 1);
        }
      }
    }

    // 6. Update Incoming Meteors
    for (let i = br.meteors.length - 1; i >= 0; i--) {
      const m = br.meteors[i];
      m.timerMs -= dtMs;
      if (m.timerMs <= 0) {
        br.meteors.splice(i, 1);
        const cells = computeBombExplosionCells(this.tiles, m.gx, m.gy, m.blastRange, 'classic', {
          solidPropKeys: this.getFloor0SolidPropKeys(0),
        });
        this.explosions.push({
          id: `exp_meteor_${this.nextIdCounter++}`,
          owner: 'enemy',
          variant: 'pierce',
          floorLevel: 0,
          originPx: m.gx * TILE_SIZE + TILE_SIZE / 2,
          originPy: m.gy * TILE_SIZE + TILE_SIZE / 2,
          damage: 1,
          cells,
          timerMs: 360,
          durationMs: 360,
          hitTargetIds: new Set<string>(),
        });
        const mx = m.gx * TILE_SIZE + TILE_SIZE / 2;
        const my = m.gy * TILE_SIZE + TILE_SIZE / 2;
        const meteorFb = this.resolveExplosionFeedback(cells, mx, my, 0);
        if (meteorFb.visible) {
          this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.35 * (meteorFb.audio.gainScale ?? 1));
          audioController.playBombExplosionSfx('pierce', 0, false, meteorFb.audio);
        }
        this.emitWorldBurstPx(mx, my, '#fb923c', 22, 1.35);
        this.emitWorldRingPx(mx, my, '#fb923c', 72, 0.32);

        // Apply direct meteor blast damage with clear cause label
        for (const c of cells) {
          if (this.tiles[c.gy]?.[c.gx] === TileType.BLOCK) {
            this.tiles[c.gy][c.gx] = TileType.EMPTY;
            this.gridRevision += 1;
            if (!this.openBrSupplyDropBlock(c.gx, c.gy, null)) {
              this.maybeSpawnDropFromBlock(c.gx, c.gy, 0);
            }
            this.renderer.updateTerrainTile(
              c.gx,
              c.gy,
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
              this.floorThemes,
              this.roomDoors
            );
          }
          for (const bp of alivePlayers) {
            if (bp.isDead || bp.isJumping) continue;
            const pgx = Math.floor((bp.x + bp.width / 2) / TILE_SIZE);
            const pgy = Math.floor((bp.y + bp.height / 2) / TILE_SIZE);
            if (pgx === c.gx && pgy === c.gy) {
              this.damageBomber(bp, 'Impacto de Meteorito');
            }
          }
        }
      }
    }
  }

  private updateStableMounts(dtMs: number, dtSec: number): void {
    const dangerTiles =
      this.bombs.length > 0 || this.explosions.length > 0
        ? this.getDangerousTileSet(0)
        : undefined;

    for (let i = this.stableMounts.length - 1; i >= 0; i--) {
      const m = this.stableMounts[i];
      stepPetRecovery(m, dtMs);

      let st = this.stableMountIdleState.get(m);
      if (!st) {
        st = {
          homeX: m.x,
          homeY: m.y,
          homeDir: m.dir,
          timerMs: 900 + (i * 430) % 1200,
          phase: 'rest',
          stepSign: i % 2 === 0 ? 1 : -1,
        };
        this.stableMountIdleState.set(m, st);
      }

      if (m.isFreeRoaming) {
        const prevStep = Math.floor(m.walkCycle / Math.PI);
        const roamRes = stepFreeMountMovement({
          mount: m,
          tiles: this.tiles,
          dtSec,
          solidPropKeys: this.solidPropBlockedKeys,
          dangerTiles,
          blockedTileKeys: this.hazardBlockedKeys,
        });
        if (roamRes.moved && Math.floor(m.walkCycle / Math.PI) !== prevStep) {
          this.renderer.spawnStepDustPx(
            m.x + 16,
            m.y + 30,
            PET_VARIANTS[m.variant].accentColor,
            1,
            0
          );
        }
      } else {
        // Stable stall mount: dodge bombs immediately if threatened, otherwise rest/pace & glance at nearby players
        const mgx = Math.floor((m.x + 16) / TILE_SIZE);
        const mgy = Math.floor((m.y + 16) / TILE_SIZE);
        const threatened = Boolean(dangerTiles?.has(`${mgx},${mgy}`));
        if (threatened) {
          stepFreeMountMovement({
            mount: m,
            tiles: this.tiles,
            dtSec,
            solidPropKeys: this.solidPropBlockedKeys,
            dangerTiles,
            blockedTileKeys: this.hazardBlockedKeys,
          });
        } else {
          m.dangerAlert = false;
          st.timerMs -= dtMs;
          let nearPlayer: PlayerState | null = null;
          let nearDist = TILE_SIZE * 3.2;
          for (const p of this.players) {
            if (p.isDead || (p.floorLevel ?? 0) !== 0) continue;
            const dist = Math.hypot(p.x + p.width / 2 - (m.x + 16), p.y + p.height / 2 - (m.y + 16));
            if (dist < nearDist) {
              nearDist = dist;
              nearPlayer = p;
            }
          }

          if (nearPlayer) {
            const dx = nearPlayer.x + nearPlayer.width / 2 - (m.x + 16);
            const dy = nearPlayer.y + nearPlayer.height / 2 - (m.y + 16);
            m.dir = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 'left' : 'right') : dy < 0 ? 'up' : 'down';
            m.isMoving = false;
          } else {
            if (st.timerMs <= 0) {
              if (st.phase === 'rest') {
                st.phase = 'pace';
                st.timerMs = 680;
                const offset = m.x - st.homeX;
                if (Math.abs(offset) > 5) {
                  st.stepSign = offset > 0 ? -1 : 1;
                } else {
                  st.stepSign = st.stepSign === 1 ? -1 : 1;
                }
                m.dir = st.stepSign > 0 ? 'right' : 'left';
              } else {
                st.phase = 'rest';
                st.timerMs = 1500 + ((i * 310) % 900);
                m.dir = st.homeDir;
              }
            }
            if (st.phase === 'pace') {
              const targetX = Math.max(st.homeX - 7, Math.min(st.homeX + 7, m.x + st.stepSign * 14 * dtSec));
              m.x = targetX;
              m.isMoving = true;
              m.walkCycle += dtSec * 6.5;
            } else {
              m.isMoving = false;
            }
          }
        }
      }

      const mx = m.x + 16;
      const my = m.y + 16;
      const mgx = Math.floor(mx / TILE_SIZE);
      const mgy = Math.floor(my / TILE_SIZE);
      for (const p of this.players) {
        if (p.isDead || p.isDowned || (p.floorLevel ?? 0) !== 0) continue;
        if (m.formerOwnerId && p.id && m.formerOwnerId === p.id && (m.reclaimCooldownMs ?? 0) > 0) {
          continue;
        }
        const px = p.x + p.width / 2;
        const py = p.y + p.height / 2;
        if (Math.hypot(px - mx, py - my) > TILE_SIZE * 0.78) continue;

        const def = PET_VARIANTS[m.variant];
        // AI bot deliberately swapping to a preferred mount
        if (
          p.controlSlot === 'ai' &&
          p.pet &&
          p.botObjective?.kind === 'mount' &&
          Math.hypot(p.botObjective.objectiveGx - mgx, p.botObjective.objectiveGy - mgy) <= 2 &&
          (p.botMountSwitchCooldownMs ?? 0) <= 0
        ) {
          const oldVariant = p.pet.variant;
          if (oldVariant !== m.variant || m.level > p.pet.level) {
            this.releasePetForPlayer(p, true);
            this.claimMountForPlayer(p, m, i);
            p.botMountSwitchCooldownMs = 12000;
            p.botObjective = undefined;
            break;
          }
        }

        // Unclaimed native stable mounts can still train matching companions (+60 XP)
        if (!m.wasClaimedBefore && p.pet && p.pet.status === 'healthy' && p.pet.variant === m.variant) {
          awardPetXp(p.pet, 60);
          p.pet.emote = 'happy';
          p.pet.emoteTimerMs = 1100;
          this.stableMounts.splice(i, 1);
          this.emitWorldBurstPx(mx, my, def.accentColor, 12, 0.9, 0);
          this.spawnFloater('+60 XP MONTURA', mx, my - 18, def.bodyColor, 0);
          if (p.controlSlot !== 'ai') {
            this.playWorldSfx('pickup', mx, my, 0);
            this.callbacks.onToast({
              icon: '🐾',
              name: def.name,
              desc: 'Tu montura entrenó en el establo (+60 XP).',
              color: def.bodyColor,
              powerupId: petVariantToPowerupId(m.variant),
            });
          }
          if (p === this.player) this.emitHud(true);
          break;
        }

        // Free-roaming or stable mounts can be claimed by any rider with no active companion
        if (!p.pet) {
          this.claimMountForPlayer(p, m, i);
          if (p.controlSlot === 'ai') {
            p.botMountSwitchCooldownMs = 8000;
            if (p.botObjective?.kind === 'mount') p.botObjective = undefined;
          }
          break;
        }
      }
    }
  }

  private updateBrLooseMounts(dtMs: number, dtSec: number): void {
    if (this.brLooseMounts.length === 0) return;
    const storm = this.brState?.storm ?? null;
    const dirs: Direction[] = ['up', 'down', 'left', 'right'];

    for (let i = this.brLooseMounts.length - 1; i >= 0; i--) {
      const m = this.brLooseMounts[i];
      const def = PET_VARIANTS[m.variant];
      m.invincibleTimerMs = Math.max(0, m.invincibleTimerMs - dtMs);
      m.hitFlashMs = Math.max(0, m.hitFlashMs - dtMs);
      m.fleeTimerMs = Math.max(0, (m.fleeTimerMs ?? BR_MOUNT_FLEE_LIFE_MS) - dtMs);

      const gx = Math.floor((m.x + 16) / TILE_SIZE);
      const gy = Math.floor((m.y + 16) / TILE_SIZE);

      // Damage from active explosions (mount has its own life/HP!)
      if (m.invincibleTimerMs <= 0) {
        const hitByFlame = this.explosions.some((exp) =>
          exp.cells.some((c) => c.gx === gx && c.gy === gy)
        );
        if (hitByFlame) {
          m.hp = Math.max(0, (m.hp ?? BR_MOUNT_MAX_HP) - 1);
          m.hitFlashMs = 260;
          m.invincibleTimerMs = 650;
          this.emitWorldBurstPx(m.x + 16, m.y + 16, def.bodyColor, 10, 0.9);
          this.spawnFloater(
            m.hp > 0 ? '-1 VIDA MONTURA' : '¡MONTURA CAÍDA!',
            m.x + 16,
            m.y - 8,
            '#fb7185'
          );
        }
      }

      if ((m.hp ?? 1) <= 0 || m.fleeTimerMs <= 0) {
        this.emitWorldBurstPx(m.x + 16, m.y + 16, def.accentColor, 14, 1.0);
        this.brLooseMounts.splice(i, 1);
        continue;
      }

      // Autonomous fleeing movement: run away from nearest bomber while avoiding storm & walls
      const speedPx = 3.25 * TILE_SIZE;
      const canMoveTo = (dir: Direction): boolean => {
        const v = DIR_VECTOR[dir];
        const nx = gx + v.dx;
        const ny = gy + v.dy;
        return (
          this.tiles[ny]?.[nx] === TileType.EMPTY &&
          !this.voidMask[ny]?.[nx] &&
          !this.solidPropBlockedKeys.has(`${nx},${ny}`)
        );
      };

      const vCur = DIR_VECTOR[m.dir];
      const nextX = m.x + vCur.dx * speedPx * dtSec;
      const nextY = m.y + vCur.dy * speedPx * dtSec;
      const aheadGx = Math.floor((nextX + 16 + vCur.dx * 10) / TILE_SIZE);
      const aheadGy = Math.floor((nextY + 16 + vCur.dy * 10) / TILE_SIZE);
      const blockedAhead =
        this.tiles[aheadGy]?.[aheadGx] !== TileType.EMPTY ||
        Boolean(this.voidMask[aheadGy]?.[aheadGx]) ||
        this.solidPropBlockedKeys.has(`${aheadGx},${aheadGy}`);
      const stormAhead = Boolean(storm && isTileOutsideSafeCircle(storm, aheadGx, aheadGy));

      if (blockedAhead || stormAhead) {
        const validDirs = dirs.filter(canMoveTo);
        if (validDirs.length > 0) {
          let bestDir = validDirs[0];
          let bestScore = -Infinity;
          for (const d of validDirs) {
            const v = DIR_VECTOR[d];
            const nx = gx + v.dx;
            const ny = gy + v.dy;
            let nearestPlayerDist = 99;
            for (const bp of this.players) {
              if (bp.isDead) continue;
              const bpx = Math.floor((bp.x + bp.width / 2) / TILE_SIZE);
              const bpy = Math.floor((bp.y + bp.height / 2) / TILE_SIZE);
              nearestPlayerDist = Math.min(nearestPlayerDist, Math.hypot(nx - bpx, ny - bpy));
            }
            const stormPenalty = storm && isTileOutsideSafeCircle(storm, nx, ny) ? -25 : 0;
            const nonReverseBonus = d === OPPOSITE_DIR[m.dir] ? -0.6 : 0.6;
            const sameDirBonus = d === m.dir ? 1.2 : 0;
            const score = nearestPlayerDist + stormPenalty + sameDirBonus + nonReverseBonus + Math.random() * 0.4;
            if (score > bestScore) {
              bestScore = score;
              bestDir = d;
            }
          }
          m.dir = bestDir;
        }
      }

      const vMove = DIR_VECTOR[m.dir];
      const stepX = m.x + vMove.dx * speedPx * dtSec;
      const stepY = m.y + vMove.dy * speedPx * dtSec;
      const destGx = Math.floor((stepX + 16) / TILE_SIZE);
      const destGy = Math.floor((stepY + 16) / TILE_SIZE);
      if (this.tiles[destGy]?.[destGx] === TileType.EMPTY && !this.voidMask[destGy]?.[destGx]) {
        m.x = stepX;
        m.y = stepY;
        m.isMoving = true;
        m.walkCycle += dtSec * 14;
      } else {
        m.isMoving = false;
      }
    }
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
          livesLeft: this.player.livesLeft ?? 3,
          maxLives: this.player.maxLives ?? 3,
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
      fallingBlocks: this.brState ? this.brCollapse.fallingBlocks : [],
      floaters: this.floaters,
      trampolines: this.trampolines,
      conveyors: this.conveyors,
      traps: this.traps,
      trapProjectiles: this.trapProjectiles,
      roomDoors: this.roomDoors,
      bossTelegraphs: this.bossTelegraphs,
      rails: this.rails,
      minecarts: this.minecarts,
      mapProps: this.activeMapProps,
      propRuntimeStates: this.propRuntimeStates,
      stables: this.activeStables,
      stablePropStates: this.stablePropStates,
      stableMounts: this.stableMounts,
      combatDecals: this.combatDecals,
      contextualDecorations: this.contextualDecorations,
      sonarPings: this.sonarPings,
      sonarRevealMs: this.sonarRevealMs,
      shakeTrauma: this.shakeTrauma,
      animTimeMs: this.animTimeMs,
      dtSec,
      quality: this.quality,
      battleRoyale: this.brState
        ? {
            storm: this.brState.storm,
            supplyDrops: this.brState.supplyDrops,
            meteors: this.brState.meteors,
            frenzyActive: this.brState.activeEvent?.kind === 'bomb_frenzy',
            denseFogActive: this.brState.activeEvent?.kind === 'dense_fog',
            spectatorTargetId: this.brState.spectator.active ? this.brState.spectator.targetId : null,
            looseMounts: this.brLooseMounts,
          }
        : null,
      ctf:
        this.gameMode === 'ctf4v4' && this.ctfBases && this.ctfState
          ? {
              bases: { alpha: this.ctfBases.alphaBase, beta: this.ctfBases.betaBase },
              flags: this.ctfState.flags,
            }
          : null,
      escort:
        this.gameMode === 'escort4v4' && this.escortLayout
          ? {
              act: this.escortAct,
              phase: this.escortPhase,
              playerTeam: this.escortPlayerTeam,
              caravan: this.escortCaravan,
              route: this.escortLayout.route,
              exitTile: this.escortLayout.exitTile,
              checkpointSwitch: this.escortLayout.checkpointSwitch,
              haystacks: this.escortLayout.haystacks,
              king: this.escortKing,
              transitionTitle: this.escortTransitionTitle,
              transitionSubtitle: this.escortTransitionSubtitle,
              transitionTimerMs: this.escortTransitionTimerMs,
              transitionDurationMs: ESCORT_TRANSITION_MS,
              actElapsedMs: this.escortActElapsedMs,
              kingDiscovered: this.escortKingDiscovered,
            }
          : null,
      infection:
        this.gameMode === 'infection' && this.infectionState
          ? {
              rustleAlerts: this.infectionState.rustleAlerts,
              localIsInfected: Boolean(this.player.isInfected),
              phase: this.infectionState.phase,
            }
          : null,
      hotPotato:
        this.gameMode === 'hotpotato' && this.hotPotatoState
          ? (() => {
              const hp = this.hotPotatoState;
              const owner = this.players.find((pl) => pl.id === hp.ownerId);
              const ownerGx = owner ? Math.floor((owner.x + owner.width / 2) / TILE_SIZE) : hp.droppedGx;
              const ownerGy = owner ? Math.floor((owner.y + owner.height / 2) / TILE_SIZE) : hp.droppedGy;
              const aimTraj =
                owner && hp.bombStatus === 'carried' && owner.controlSlot !== 'ai'
                  ? computeHotPotatoThrowTrajectory(
                      this.tiles,
                      ownerGx,
                      ownerGy,
                      owner.dir,
                      HOT_POTATO_THROW_TILES
                    )
                  : null;
              const aimPath = aimTraj ? aimTraj.pathTiles : [];
              const aimBlastCells =
                aimTraj && aimTraj.distanceTiles > 0
                  ? computeHotPotatoBlastCells(
                      this.tiles,
                      aimTraj.landingGx,
                      aimTraj.landingGy,
                      hp.blastRange ?? this.hotPotatoConfig.blastRange ?? HOT_POTATO_BLAST_RANGE_TILES
                    ).map((c) => ({ gx: c.gx, gy: c.gy }))
                  : [];
              return {
                phase: hp.phase,
                bombStatus: hp.bombStatus,
                ownerId: hp.ownerId,
                ownerName: owner?.name ?? 'Bomber',
                fuseMs: hp.fuseMs,
                fuseTotalMs: hp.fuseTotalMs,
                droppedPx: hp.droppedPx,
                droppedPy: hp.droppedPy,
                aimPath,
                aimBlastCells,
              };
            })()
          : null,
      petReleaseHoldPct:
        this.keyEHoldActive && this.player.pet
          ? Math.min(1, this.keyEHoldMs / this.HOLD_TO_RELEASE_MOUNT_MS)
          : 0,
    });
  }

  private createHotPotatoBombEntity(
    bombId: string,
    owner: PlayerState,
    fuseMs: number,
    fuseTotalMs: number
  ): BombEntity {
    const startPx = owner.x + owner.width / 2;
    const startPy = owner.y + owner.height / 2;
    return {
      id: bombId,
      owner: 'player',
      ownerPlayerId: owner.id ?? 'p1',
      ownerTeam: 'none',
      variant: 'classic',
      floorLevel: 0,
      gx: Math.floor(startPx / TILE_SIZE),
      gy: Math.floor(startPy / TILE_SIZE),
      px: startPx,
      py: startPy,
      range: this.hotPotatoState?.blastRange ?? this.hotPotatoConfig.blastRange,
      timerMs: fuseMs,
      fuseTotalMs,
      state: 'CARRIED',
      vx: 0,
      vy: 0,
      passThroughOwners: [],
      isHotPotato: true,
    };
  }

  private startHotPotatoRound(round: number): void {
    const alive = this.players.filter((pl) => !pl.isDead);
    if (alive.length <= 1) return;

    // Remove previous Hot Potato bomb and any lingering pulse visuals
    this.bombs = this.bombs.filter((b) => !b.isHotPotato);
    this.explosions = this.explosions.filter((e) => !e.id.startsWith('hp_pulse_'));
    this.playerMoveMomentum.clear();
    this.playerLastMoveDir.clear();
    for (const pl of this.players) {
      pl.carryingBombId = null;
      pl.actionAnim = null;
      pl.isDowned = false;
      pl.isDashing = false;
      pl.dashTimerMs = 0;
      pl.isJumping = false;
      pl.jumpProgress = 0;
      pl.dashEnergy = pl.maxDashEnergy;
      pl.isInvincible = true;
      pl.invincibleTimerMs = 850;
    }

    // Reposition alive players cleanly to the corner spawns
    const spawns =
      this.hotPotatoSpawns.length >= 4
        ? this.hotPotatoSpawns
        : [
            { x: 1, y: 1 },
            { x: HOT_POTATO_MAP_WIDTH - 2, y: 1 },
            { x: 1, y: HOT_POTATO_MAP_HEIGHT - 2 },
            { x: HOT_POTATO_MAP_WIDTH - 2, y: HOT_POTATO_MAP_HEIGHT - 2 },
          ];
    alive.forEach((pl, idx) => {
      const sp = spawns[idx % spawns.length];
      pl.x = sp.x * TILE_SIZE + (TILE_SIZE - pl.width) / 2;
      pl.y = sp.y * TILE_SIZE + (TILE_SIZE - pl.height) / 2;
      pl.dir = sp.y < HOT_POTATO_MAP_HEIGHT / 2 ? 'down' : 'up';
      pl.visionAngle = directionToAngle(pl.dir);
    });

    const chosenIdx = Math.floor(Math.random() * alive.length);
    const firstOwner = alive[chosenIdx] ?? alive[0];
    const ownerId = firstOwner.id ?? 'p1';
    const fuseTotalMs = getHotPotatoRoundFuseMs(round, this.hotPotatoConfig.fuseSec);

    if (!this.hotPotatoState) {
      this.hotPotatoState = createInitialHotPotatoState(ownerId, round, {
        ...this.hotPotatoConfig,
        resolvedMapId: this.hotPotatoResolvedMapId,
      });
    } else {
      this.hotPotatoState.round = round;
      this.hotPotatoState.phase = 'playing';
      this.hotPotatoState.roundBreakMs = 0;
      this.hotPotatoState.bombStatus = 'carried';
      this.hotPotatoState.ownerId = ownerId;
      this.hotPotatoState.lastThrowerId = null;
      this.hotPotatoState.fuseMs = fuseTotalMs;
      this.hotPotatoState.fuseTotalMs = fuseTotalMs;
      this.hotPotatoState.blastRange = this.hotPotatoConfig.blastRange;
      this.hotPotatoState.mapId = this.hotPotatoResolvedMapId;
      this.hotPotatoState.throwLockoutMs = HOT_POTATO_LOCKOUT_MS;
      this.hotPotatoState.recoverCooldownMs = 0;
      this.hotPotatoState.bombId = null;
      const startPx = firstOwner.x + firstOwner.width / 2;
      const startPy = firstOwner.y + firstOwner.height / 2;
      this.hotPotatoState.droppedPx = startPx;
      this.hotPotatoState.droppedPy = startPy;
      this.hotPotatoState.droppedGx = Math.floor(startPx / TILE_SIZE);
      this.hotPotatoState.droppedGy = Math.floor(startPy / TILE_SIZE);
    }

    const bombId = `hot_potato_${round}_${this.nextIdCounter++}`;
    const bomb = this.createHotPotatoBombEntity(bombId, firstOwner, fuseTotalMs, fuseTotalMs);
    this.hotPotatoState.bombId = bombId;
    this.bombs.push(bomb);
    firstOwner.carryingBombId = bombId;
    firstOwner.dashEnergy = 0;

    const mapLabel = getHotPotatoMapDef(this.hotPotatoState.mapId).label;
    this.emitWorldRingPx(bomb.px, bomb.py, '#fb923c', 52, 0.4, 0);
    this.spawnFloater(
      round === 1 ? '¡PAPA CALIENTE!' : `¡RONDA ${round}!`,
      bomb.px,
      firstOwner.y - 16,
      '#fb923c',
      0
    );
    this.callbacks.onToast({
      icon: '!',
      name:
        round === 1
          ? `PAPA CALIENTE · ${mapLabel.toUpperCase()}`
          : `RONDA ${round} · MECHA ${Math.round(fuseTotalMs / 1000)}s`,
      desc:
        firstOwner.controlSlot !== 'ai'
          ? '¡Tienes la papa! Tiros infinitos: pasala por impacto o rango (+) con [ESPACIO]'
          : `${firstOwner.name} recibe la papa (${Math.round(fuseTotalMs / 1000)}s). ¡Esquivá los tiros!`,
      color: '#fb923c',
    });
    this.emitHud(true);
  }

  private handleHotPotatoPrimaryAction(p: PlayerState): void {
    const hp = this.hotPotatoState;
    if (!hp || hp.phase !== 'playing') return;
    const pId = p.id ?? 'p1';
    if (p.isDead || p.isDowned) return;
    if (hp.ownerId !== pId || hp.throwLockoutMs > 0) return;

    const originPx = p.x + p.width / 2;
    const originPy = p.y + p.height / 2;
    const originGx = Math.floor(originPx / TILE_SIZE);
    const originGy = Math.floor(originPy / TILE_SIZE);
    const traj = computeHotPotatoThrowTrajectory(
      this.tiles,
      originGx,
      originGy,
      p.dir,
      HOT_POTATO_THROW_TILES
    );
    if (traj.distanceTiles === 0) {
      this.spawnFloater('¡PARED!', originPx, p.y - 12, '#fda4af', 0);
      audioController.playSfx('click');
      return;
    }

    // Safety cap for concurrent in-flight visual shots while keeping throws infinite
    const inFlight = this.bombs.filter(
      (b) => b.isHotPotato && b.id !== hp.bombId && b.state === 'THROWN'
    );
    if (inFlight.length >= 6) {
      const oldest = inFlight[0];
      if (oldest) {
        this.bombs = this.bombs.filter((b) => b.id !== oldest.id);
      }
    }

    const shotId = `hp_shot_${this.nextIdCounter++}`;
    const shotBomb: BombEntity = {
      id: shotId,
      owner: 'player',
      ownerPlayerId: pId,
      ownerTeam: 'none',
      variant: 'classic',
      floorLevel: 0,
      gx: originGx,
      gy: originGy,
      px: originPx,
      py: originPy,
      startPx: originPx,
      startPy: originPy,
      targetGx: traj.landingGx,
      targetGy: traj.landingGy,
      throwDir: p.dir,
      arcProgress: 0,
      arcDurationMs: Math.max(150, Math.min(330, 120 + traj.distanceTiles * 52)),
      maxArcHeight: 22 + traj.distanceTiles * 9,
      bounceTimerMs: 0,
      range: hp.blastRange ?? this.hotPotatoConfig.blastRange ?? HOT_POTATO_BLAST_RANGE_TILES,
      timerMs: hp.fuseMs,
      fuseTotalMs: hp.fuseTotalMs,
      state: 'THROWN',
      vx: 0,
      vy: 0,
      passThroughOwners: [],
      isHotPotato: true,
    };
    this.bombs.push(shotBomb);

    hp.bombStatus = 'carried';
    hp.throwLockoutMs = HOT_POTATO_LOCKOUT_MS;
    p.squashX = 0.86;
    p.squashY = 1.16;
    p.actionAnim = createPlayerActionAnim('throw', p.dir);
    this.playWorldSfx('dash', originPx, originPy, 0);
    this.emitWorldBurstPx(originPx, originPy, '#fb923c', 8, 0.75, 0);
    this.emitHud(true);
  }

  private updateHotPotatoMatch(dtMs: number): void {
    const hp = this.hotPotatoState;
    if (!hp) return;

    if (hp.phase === 'round_break') {
      hp.roundBreakMs -= dtMs;
      if (hp.roundBreakMs <= 0) {
        this.startHotPotatoRound(hp.round + 1);
      }
      return;
    }

    if (hp.phase !== 'playing') return;

    hp.throwLockoutMs = Math.max(0, hp.throwLockoutMs - dtMs);
    hp.recoverCooldownMs = 0;
    hp.bombStatus = 'carried';
    // Uniform 1.0x real-time fuse; runs continuously across transfers and resets only on each new round.
    hp.fuseMs = Math.max(0, hp.fuseMs - dtMs);

    // Self-heal invariant: if owner somehow became invalid or dead, reassign to an alive player without resetting the round fuse
    let owner = this.players.find((pl) => pl.id === hp.ownerId && !pl.isDead && !pl.isDowned);
    if (!owner) {
      const aliveFallback = this.players.find((pl) => !pl.isDead && !pl.isDowned);
      if (!aliveFallback) {
        this.startHotPotatoRound(hp.round + 1);
        return;
      }
      owner = aliveFallback;
      for (const pl of this.players) {
        pl.carryingBombId = null;
      }
      this.bombs = this.bombs.filter((b) => !b.isHotPotato || b.id === hp.bombId);
      hp.ownerId = owner.id ?? 'p1';
      owner.isDashing = false;
      owner.dashTimerMs = 0;
      owner.dashEnergy = 0;
      hp.throwLockoutMs = HOT_POTATO_LOCKOUT_MS;
    }

    // Self-heal invariant: keep the single authoritative carried Hot Potato bomb attached to the owner
    let carriedBomb = this.bombs.find((b) => b.isHotPotato && b.id === hp.bombId);
    if (!carriedBomb) {
      const newBombId = `hot_potato_${hp.round}_${this.nextIdCounter++}`;
      hp.bombId = newBombId;
      carriedBomb = this.createHotPotatoBombEntity(newBombId, owner, hp.fuseMs, hp.fuseTotalMs);
      this.bombs.push(carriedBomb);
      owner.carryingBombId = newBombId;
    }

    if (owner.carryingBombId !== carriedBomb.id) {
      for (const pl of this.players) {
        pl.carryingBombId = pl.id === owner.id ? carriedBomb.id : null;
      }
    }
    resetHotPotatoBombForCarriedState(carriedBomb, owner, hp.fuseMs, hp.fuseTotalMs);
    carriedBomb.range = hp.blastRange;
    hp.droppedPx = carriedBomb.px;
    hp.droppedPy = carriedBomb.py;
    hp.droppedGx = carriedBomb.gx;
    hp.droppedGy = carriedBomb.gy;

    const blastRange = hp.blastRange ?? this.hotPotatoConfig.blastRange ?? HOT_POTATO_BLAST_RANGE_TILES;
    let transferred = false;

    // Update all concurrent infinite-throw shots
    for (let i = this.bombs.length - 1; i >= 0; i--) {
      const shot = this.bombs[i];
      if (!shot || !shot.isHotPotato || shot.id === hp.bombId) continue;
      if (shot.state !== 'THROWN') {
        this.bombs.splice(i, 1);
        continue;
      }

      shot.timerMs = hp.fuseMs;
      shot.fuseTotalMs = hp.fuseTotalMs;
      const duration = Math.max(120, shot.arcDurationMs ?? 240);
      shot.arcProgress = Math.min(1, (shot.arcProgress ?? 0) + dtMs / duration);
      const startX = shot.startPx ?? shot.px;
      const startY = shot.startPy ?? shot.py;
      const endX = ((shot.targetGx ?? shot.gx) + 0.5) * TILE_SIZE;
      const endY = ((shot.targetGy ?? shot.gy) + 0.5) * TILE_SIZE;
      const easeT = 1 - Math.pow(1 - shot.arcProgress, 1.32);
      shot.px = startX + (endX - startX) * easeT;
      shot.py = startY + (endY - startY) * easeT;

      if (Math.random() < 0.4) {
        this.emitWorldBurstPx(shot.px, shot.py - 10, '#fb923c', 1, 0.35, 0);
      }

      const landed = shot.arcProgress >= 1;
      const hitTarget = findHotPotatoFlightHit({
        bombPx: shot.px,
        bombPy: shot.py,
        ownerId: hp.ownerId,
        players: this.players,
        landingTile: landed
          ? { gx: shot.targetGx ?? shot.gx, gy: shot.targetGy ?? shot.gy }
          : null,
      });

      if (
        hitTarget &&
        applyHotPotatoTransfer({
          state: hp,
          previousOwner: owner,
          newOwner: hitTarget,
          allPlayers: this.players,
        })
      ) {
        // Clear ALL in-flight shots from the previous carrier so no stray bomb can double-transfer
        this.bombs = this.bombs.filter((b) => !b.isHotPotato || b.id === hp.bombId);
        resetHotPotatoBombForCarriedState(carriedBomb, hitTarget, hp.fuseMs, hp.fuseTotalMs);
        carriedBomb.range = blastRange;
        hitTarget.hitFlashMs = 180;
        hitTarget.squashX = 1.24;
        hitTarget.squashY = 0.78;
        hitTarget.actionAnim = createPlayerActionAnim('grab', hitTarget.dir);
        this.playWorldSfx('hurt', carriedBomb.px, carriedBomb.py, 0);
        this.addWorldShake(0.28, carriedBomb.px, carriedBomb.py, 0, 1, true);
        this.emitWorldRingPx(carriedBomb.px, carriedBomb.py, '#fb923c', 48, 0.34, 0);
        this.emitWorldBurstPx(carriedBomb.px, carriedBomb.py, '#fde047', 16, 1.0, 0);
        this.spawnFloater(
          `¡PASADA A ${hitTarget.name.toUpperCase()}!`,
          carriedBomb.px,
          hitTarget.y - 14,
          '#fde047',
          0
        );
        this.emitHud(true);
        transferred = true;
        break;
      }

      if (landed) {
        const landGx = shot.targetGx ?? Math.floor(shot.px / TILE_SIZE);
        const landGy = shot.targetGy ?? Math.floor(shot.py / TILE_SIZE);
        const landPx = (landGx + 0.5) * TILE_SIZE;
        const landPy = (landGy + 0.5) * TILE_SIZE;
        const splashCells = computeHotPotatoBlastCells(this.tiles, landGx, landGy, blastRange);
        const splashHit = findHotPotatoBlastRangeHit({
          tiles: this.tiles,
          originGx: landGx,
          originGy: landGy,
          ownerId: hp.ownerId,
          players: this.players,
          range: blastRange,
        });

        const pulseExp: ExplosionEntity = {
          id: `hp_pulse_${this.nextIdCounter++}`,
          owner: 'player',
          ownerPlayerId: hp.ownerId,
          variant: 'classic',
          floorLevel: 0,
          originPx: landPx,
          originPy: landPy,
          damage: 0,
          cells: splashHit ? splashHit.cells : splashCells,
          timerMs: splashHit ? 280 : 190,
          durationMs: splashHit ? 280 : 190,
          hitTargetIds: new Set(this.players.map((pl) => `player:${pl.id ?? 'p1'}`)),
        };
        this.explosions.push(pulseExp);

        if (
          splashHit &&
          applyHotPotatoTransfer({
            state: hp,
            previousOwner: owner,
            newOwner: splashHit.target,
            allPlayers: this.players,
          })
        ) {
          const splashTarget = splashHit.target;
          this.bombs = this.bombs.filter((b) => !b.isHotPotato || b.id === hp.bombId);
          resetHotPotatoBombForCarriedState(carriedBomb, splashTarget, hp.fuseMs, hp.fuseTotalMs);
          carriedBomb.range = blastRange;
          splashTarget.hitFlashMs = 180;
          splashTarget.squashX = 1.24;
          splashTarget.squashY = 0.78;
          splashTarget.actionAnim = createPlayerActionAnim('grab', splashTarget.dir);
          this.playWorldSfx('hurt', carriedBomb.px, carriedBomb.py, 0);
          this.addWorldShake(0.32, landPx, landPy, 0, 1, true);
          this.emitWorldRingPx(landPx, landPy, '#fb923c', 64, 0.34, 0);
          this.emitWorldBurstPx(carriedBomb.px, carriedBomb.py, '#fde047', 14, 1.0, 0);
          this.spawnFloater(
            `¡ONDA -> ${splashTarget.name.toUpperCase()}!`,
            carriedBomb.px,
            splashTarget.y - 14,
            '#fde047',
            0
          );
          this.emitHud(true);
          transferred = true;
          break;
        } else {
          // Missed shot dissolves on impact — zero ground drop, owner keeps throwing infinitely!
          this.bombs.splice(i, 1);
          hp.totalMisses += 1;
          owner.hotPotatoMisses = (owner.hotPotatoMisses ?? 0) + 1;
          this.playWorldSfx('click', landPx, landPy, 0);
          this.emitWorldRingPx(landPx, landPy, '#f97316', 34, 0.22, 0);
          this.emitWorldBurstPx(landPx, landPy, '#fdba74', 5, 0.45, 0);
        }
      }
    }

    // Check fuse detonation (never detonate on the exact frame ownership transferred with a fresh fuse)
    if (!transferred && hp.fuseMs <= 0) {
      this.detonateHotPotato(carriedBomb);
    }
  }

  private detonateHotPotato(bomb: BombEntity): void {
    const hp = this.hotPotatoState;
    if (!hp) return;

    const owner = this.players.find((pl) => pl.id === hp.ownerId);
    const blastPx = owner && hp.bombStatus === 'carried' ? owner.x + owner.width / 2 : bomb.px;
    const blastPy = owner && hp.bombStatus === 'carried' ? owner.y + owner.height / 2 : bomb.py;
    const blastGx = Math.floor(blastPx / TILE_SIZE);
    const blastGy = Math.floor(blastPy / TILE_SIZE);

    this.bombs = this.bombs.filter((b) => !b.isHotPotato);
    for (const pl of this.players) {
      pl.carryingBombId = null;
    }

    const expCells: ExplosionCell[] = computeHotPotatoBlastCells(
      this.tiles,
      blastGx,
      blastGy,
      hp.blastRange ?? this.hotPotatoConfig.blastRange ?? HOT_POTATO_BLAST_RANGE_TILES
    );
    const exp: ExplosionEntity = {
      id: `hp_exp_${this.nextIdCounter++}`,
      owner: 'player',
      ownerPlayerId: hp.ownerId,
      variant: 'classic',
      floorLevel: 0,
      originPx: blastPx,
      originPy: blastPy,
      damage: 0,
      cells: expCells,
      timerMs: 520,
      durationMs: 520,
      hitTargetIds: new Set(this.players.map((pl) => `player:${pl.id ?? 'p1'}`)),
    };
    this.explosions.push(exp);
    this.afterglows.push({
      id: `hp_glow_${exp.id}`,
      floorLevel: 0,
      x: blastPx,
      y: blastPy,
      radiusPx: 210,
      tintColor: '#f97316',
      coreColor: '#fef08a',
      lifeMs: 760,
      maxLifeMs: 760,
    });
    audioController.playBombExplosionSfx('classic', 1, false, { gainScale: 1, pan: 0 });
    this.shakeTrauma = Math.min(1, this.shakeTrauma + 0.72);
    this.emitWorldBurstPx(blastPx, blastPy, '#fb923c', 28, 1.45, 0);
    this.emitWorldRingPx(blastPx, blastPy, '#fef08a', 96, 0.45, 0);

    let eliminated = false;
    if (owner && !owner.isDead) {
      owner.livesLeft = Math.max(0, (owner.livesLeft ?? 1) - 1);
      owner.deaths = (owner.deaths ?? 0) + 1;
      owner.hitFlashMs = 300;
      const thrower =
        hp.lastThrowerId && hp.lastThrowerId !== owner.id
          ? this.players.find((pl) => pl.id === hp.lastThrowerId)
          : undefined;
      if (thrower) {
        thrower.kills = (thrower.kills ?? 0) + 1;
        this.addScoreForPlayer(thrower, 150);
        if (thrower.id === 'p1') this.kills = thrower.kills;
      }

      if (owner.livesLeft <= 0) {
        eliminated = true;
        owner.isDead = true;
        owner.health = 0;
        owner.eliminatedAtMs = Math.round(this.elapsedMs);
        owner.defeatTimerMs = 950;
        owner.defeatDurationMs = 950;
        this.spawnFloater(`¡${owner.name.toUpperCase()} ELIMINADO!`, blastPx, blastPy - 20, '#f87171', 0);
      } else {
        this.spawnFloater('¡BOOM! -1 VIDA', blastPx, blastPy - 20, '#fb923c', 0);
      }
      hp.lastBlastOwnerId = owner.id ?? null;
      hp.lastBlastOwnerName = owner.name;
      hp.lastBlastEliminated = eliminated;
    }

    // Survival bonus for everyone who stayed clear of the potato
    for (const pl of this.players) {
      if (!pl.isDead && pl !== owner) {
        this.addScoreForPlayer(pl, 50);
      }
    }

    const alive = this.players.filter((pl) => !pl.isDead);
    const aliveHumans = alive.filter((pl) => pl.controlSlot !== 'ai');
    if (alive.length <= 1 || aliveHumans.length === 0) {
      hp.phase = 'gameover';
      const outcome = resolveHotPotatoOutcome(this.players, this.elapsedMs, this.localP2Enabled);
      this.pendingVictory = outcome.victory;
      this.pendingDeathCause = outcome.causeLabel;
      this.lastWinnerBannerLabel = outcome.bannerLabel;
      this.deathCooldownMs = 950;
      this.emitHud(true);
      return;
    }

    hp.phase = 'round_break';
    hp.roundBreakMs = HOT_POTATO_ROUND_BREAK_MS;
    this.callbacks.onToast({
      icon: '!',
      name: eliminated
        ? `¡${(owner?.name ?? 'BOMBER').toUpperCase()} QUEDÓ FUERA!`
        : `¡EXPLOTÓ ${owner?.name?.toUpperCase() ?? 'BOMBER'}!`,
      desc: `Quedan ${alive.length} Bomberman · Próxima ronda en breve`,
      color: '#f97316',
    });
    this.emitHud(true);
  }

  private updateHotPotatoBotPlayer(bot: PlayerState, dtMs: number, dtSec: number): void {
    const hp = this.hotPotatoState;
    if (!hp || hp.phase !== 'playing') {
      this.updateBomberMovement(bot, null, null, dtMs, dtSec);
      return;
    }
    const botCx = bot.x + bot.width / 2;
    const botCy = bot.y + bot.height / 2;
    let nearestShot: BombEntity | null = null;
    let nearestDist = Number.POSITIVE_INFINITY;
    for (const b of this.bombs) {
      if (!b.isHotPotato || b.id === hp.bombId || b.state !== 'THROWN') continue;
      const d = Math.hypot(b.px - botCx, b.py - botCy);
      if (d < nearestDist) {
        nearestDist = d;
        nearestShot = b;
      }
    }
    const flyingBombPx = nearestShot
      ? {
          px: nearestShot.px,
          py: nearestShot.py,
          targetGx: nearestShot.targetGx ?? nearestShot.gx,
          targetGy: nearestShot.targetGy ?? nearestShot.gy,
        }
      : null;

    const decision = decideHotPotatoBotAction({
      bot,
      players: this.players,
      tiles: this.tiles,
      state: hp,
      flyingBombPx,
    });

    if (decision.wantDash && bot.dashEnergy >= bot.maxDashEnergy && !bot.isDashing) {
      if (decision.moveDir) bot.dir = decision.moveDir;
      this.triggerDashForPlayer(bot);
    }
    if (decision.wantThrow && decision.throwDir) {
      bot.dir = decision.throwDir;
      this.handleHotPotatoPrimaryAction(bot);
    }
    this.updateBomberMovement(bot, decision.moveDir, null, dtMs, dtSec);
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
              solidPropKeys: this.getFloor0SolidPropKeys(floorLevel),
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
            this.emitWorldRingPx(p.x + p.width / 2, p.y + p.height, '#fbbf24', 22, 0.24, fxFloor);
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
              solidPropKeys: this.getFloor0SolidPropKeys(floorLevel),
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

    // Tick bush rustle alert cooldowns
    if (this.bushRustleAlertCooldownMs.size > 0) {
      this.bushRustleAlertCooldownMs.forEach((v, k) => {
        const next = v - dtMs;
        if (next <= 0) this.bushRustleAlertCooldownMs.delete(k);
        else this.bushRustleAlertCooldownMs.set(k, next);
      });
    }

    // 2. Telegraphed legacy + tactical traps (strict floorLevel independence)
    // First expire any temporary mage-conjured spell zones whose TTL elapsed
    if (this.traps.some((t) => typeof t.ephemeralTtlMs === 'number')) {
      const surviving: PressureTrap[] = [];
      for (const t of this.traps) {
        if (typeof t.ephemeralTtlMs === 'number') {
          t.ephemeralTtlMs -= dtMs;
          if (t.ephemeralTtlMs <= 0) {
            if (!t.destroyed) {
              const fl = (t.floorLevel ?? 0) as FloorLevel;
              const spellColor = getTrapMetaSafe(t.kind)?.color ?? '#a78bfa';
              this.emitWorldBurstPx(
                (t.gx + 0.5) * TILE_SIZE,
                (t.gy + 0.5) * TILE_SIZE,
                spellColor,
                8,
                0.7,
                fl as 0 | 1
              );
            }
            continue;
          }
        }
        surviving.push(t);
      }
      this.traps = surviving;
    }

    const newlyConjuredTraps: PressureTrap[] = [];
    for (const trap of this.traps) {
      if (trap.destroyed) {
        if (trap.kind === 'spell_mage' && (trap.mageDeathTimerMs ?? 0) > 0) {
          const nextDeath = Math.max(0, (trap.mageDeathTimerMs ?? 0) - dtMs);
          trap.mageDeathTimerMs = nextDeath;
          trap.mageAnimState = nextDeath > 0 ? 'dying' : 'dead';
        }
        continue;
      }
      const floorLevel = (trap.floorLevel ?? 0) as FloorLevel;
      const floorTiles = this.getTilesForFloorLevel(floorLevel);
      const tcx = (trap.gx + 0.5) * TILE_SIZE;
      const tcy = (trap.gy + 0.5) * TILE_SIZE;
      const alliedToMonsters = isTrapAlliedToMonsters(trap);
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
      const enemiesOn = alliedToMonsters
        ? []
        : this.enemies.filter(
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

      // Legacy 3 traps
      if (trap.kind === 'boost' || trap.kind === 'spikes' || trap.kind === 'frost') {
        const ev = stepPressureTrap(trap, hasWeight, dtMs);
        if (ev.enteredWarning) this.playWorldSfx('click', tcx, tcy, floorLevel);
        if (ev.triggeredNow) {
          if (trap.kind === 'boost') {
            const boostFb = this.resolveWorldFeedback(tcx, tcy, floorLevel);
            if (boostFb.visible) audioController.playTrapBoostSfx(boostFb.audio);
            this.emitWorldRingPx(tcx, tcy, '#34d399', 46, 0.28, floorLevel);
            this.emitWorldBurstPx(tcx, tcy, '#34d399', 14, 1.05, floorLevel);
            this.spawnFloater('¡IMPULSO!', tcx, tcy - 16, '#6ee7b7', floorLevel);
            const enemyTargets = this.enemies
              .filter((e) => !e.dying && areOnSameFloor(e.floorLevel, floorLevel))
              .map((e) => ({ x: Math.floor((e.x + e.width / 2) / TILE_SIZE), y: Math.floor((e.y + e.height / 2) / TILE_SIZE) }));
            for (const b of bombsOn) {
              const ownerPlayer = b.ownerPlayerId ? this.players.find((pl) => pl.id === b.ownerPlayerId) : null;
              const launchDir = pickBoostTrapDirection(
                floorTiles,
                trap.gx,
                trap.gy,
                ownerPlayer?.dir ?? null,
                enemyTargets,
                this.getFloor0SolidPropKeys(floorLevel)
              );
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
            this.playWorldSfx(trap.kind === 'frost' ? 'dash' : 'trapTrigger', tcx, tcy, floorLevel);
            this.emitWorldBurstPx(tcx, tcy, trap.kind === 'frost' ? '#38bdf8' : '#fde047', 12, 0.95, floorLevel);
            this.spawnFloater(trap.kind === 'frost' ? '¡ESCARCHA!' : '¡TROPIEZO!', tcx, tcy - 14, trap.kind === 'frost' ? '#7dd3fc' : '#fde047', floorLevel);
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
            const spawnGraceActive = this.elapsedMs < 3500;
            for (const p of playersOn) {
              if (p.isDead || p.isDowned || p.isInvincible || spawnGraceActive || (p.trapImmunityMs ?? 0) > 0) continue;
              const key = p.id ?? 'p1';
              if (hitSet.has(key)) continue;
              hitSet.add(key);
              p.trapImmunityMs = 1500;
              p.snaredTimerMs = Math.max(p.snaredTimerMs ?? 0, 550);
            }
            for (const e of enemiesOn) {
              if (hitSet.has(e.id)) continue;
              hitSet.add(e.id);
              e.stunTimerMs = Math.max(e.stunTimerMs, 650);
            }
          } else if (trap.kind === 'boost') {
            for (const p of playersOn) {
              const key = p.id ?? 'p1';
              if (hitSet.has(key)) continue;
              hitSet.add(key);
              this.applyTempBuffToPlayer(p, { id: 'overdrive', label: 'IMPULSO', color: '#34d399', remainingMs: TRAP_BOOST_BUFF_MS, durationMs: TRAP_BOOST_BUFF_MS });
              this.emitWorldRingPx(p.x + p.width / 2, p.y + p.height + 2, '#34d399', 30, 0.24, floorLevel);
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
        continue;
      }

      // Non-lethal tactical traps
      const meta = getTrapMetaSafe(trap.kind);
      if (!meta) continue;
      const dtSec = dtMs / 1000;

      const shouldTrapHarmPlayer = (p: PlayerState): boolean => {
        if (!trap.ownerPlayerId) return true;
        return shouldHarmTargetInMode({
          mode: this.gameMode,
          attackerPlayerId: trap.ownerPlayerId,
          attackerTeam: trap.ownerTeam,
          targetPlayer: p,
          friendlyFireOverride: this.activeRuleset?.friendlyFire,
        });
      };

      const spawnGraceActive = this.elapsedMs < 3500;
      const isPlayerTrapProtected = (p: PlayerState) =>
        p.isDead ||
        p.isDowned ||
        p.isInvincible ||
        (p.trapImmunityMs ?? 0) > 0 ||
        spawnGraceActive ||
        !shouldTrapHarmPlayer(p);

      // Roaming disguised bomberman clone: always active, wanders aimlessly, draws enemy fire
      if (trap.kind === 'decoy_clone') {
        if (!trap.decoyCharacterId) {
          this.assignDecoyDisguise(trap);
        }
        stepDecoyCloneMotion({
          trap,
          dtSec,
          dtMs,
          canStepTile: (nx, ny) =>
            floorTiles[ny]?.[nx] === TileType.EMPTY &&
            !(floorLevel === 0 && this.voidMask[ny]?.[nx]) &&
            !this.hazardBlockedKeys.has(`${nx},${ny}`) &&
            !(floorLevel === 0 && this.solidPropBlockedKeys.has(`${nx},${ny}`)),
          canCrossEdge: (cgx, cgy, dir) =>
            floorLevel !== 0 || this.terrainBarriers.canCrossEdge(cgx, cgy, dir),
        });
        const dcx = typeof trap.x === 'number' ? trap.x : (trap.gx + 0.5) * TILE_SIZE;
        const dcy = typeof trap.y === 'number' ? trap.y : (trap.gy + 0.5) * TILE_SIZE;
        for (const e of this.enemies) {
          if (e.dying || !areOnSameFloor(e.floorLevel, floorLevel)) continue;
          const ecx = e.x + e.width * 0.5;
          const ecy = e.y + e.height * 0.5;
          const d = Math.hypot(ecx - dcx, ecy - dcy);
          if (d <= TILE_SIZE * 4.5 && d > TILE_SIZE * 0.7) {
            const dx = dcx - ecx;
            const dy = dcy - ecy;
            e.dir =
              Math.abs(dx) >= Math.abs(dy)
                ? dx >= 0 ? 'right' : 'left'
                : dy >= 0 ? 'down' : 'up';
          }
        }
        continue;
      }

      // Instant sliding tile: ice_slide
      if (trap.kind === 'ice_slide') {
        for (const p of playersOn) {
          if (!p.iceSlideDir && p.isMoving) p.iceSlideDir = p.dir;
        }
        for (const b of bombsOn) {
          const ownerPlayer = b.ownerPlayerId
            ? this.players.find((pl) => pl.id === b.ownerPlayerId)
            : null;
          const d = resolveIceSlideBombDir({
            gx: b.gx,
            gy: b.gy,
            tiles: floorTiles,
            preferredDir: b.conveyorCarryDir ?? null,
            fallbackDir: ownerPlayer?.dir ?? trap.dir ?? null,
          });
          if (!d) continue;
          const vec = directionToVector(d);
          b.state = 'SLIDING';
          b.conveyorCarryDir = null;
          b.vx = vec.dx * 210;
          b.vy = vec.dy * 210;
          b.passThroughOwners = [];
        }
        continue;
      }

      // Phase state machine for periodic & weight-triggered tactical traps
      let enteredWarning = false;
      let triggeredNow = false;
      if (meta.periodic) {
        trap.timerMs -= dtMs;
        if (trap.timerMs <= 0) {
          if (trap.phase === 'armed' || trap.phase === 'cooldown') {
            trap.phase = 'warning';
            trap.timerMs = meta.telegraphMs;
            enteredWarning = true;
          } else if (trap.phase === 'warning') {
            trap.phase = 'triggered';
            trap.timerMs = meta.activeMs;
            trap.hitEntityIds = new Set<string>();
            if (trap.kind === 'gravity_well') trap.activeState = !trap.activeState;
            triggeredNow = true;
          } else if (trap.phase === 'triggered') {
            trap.phase = 'cooldown';
            if (trap.kind === 'spell_mage') {
              const baseCd = computeMageVariableCooldownMs(meta.cooldownMs);
              trap.timerMs = this.gameMode === 'escort4v4' ? Math.max(1200, Math.round(baseCd * 0.62)) : baseCd;
              trap.magePendingTarget = undefined;
              trap.mageAnimState = 'recoil';
              trap.mageAnimTimerMs = MAGE_RECOIL_ANIM_MS;
              trap.mageRecoilVariant = Math.random() < 0.5 ? 0 : 2;
              trap.decoyIsMoving = false;
            } else {
              trap.timerMs = meta.cooldownMs;
            }
          }
        }
      } else {
        if (trap.phase === 'armed') {
          if (hasWeight) {
            trap.phase = 'warning';
            trap.timerMs = meta.telegraphMs;
            enteredWarning = true;
          }
        } else if (trap.phase === 'warning') {
          trap.timerMs -= dtMs;
          if (trap.timerMs <= 0) {
            trap.phase = 'triggered';
            trap.timerMs = meta.activeMs;
            trap.hitEntityIds = new Set<string>();
            triggeredNow = true;
          }
        } else if (trap.phase === 'triggered') {
          trap.timerMs -= dtMs;
          if (trap.timerMs <= 0) {
            trap.phase = 'cooldown';
            trap.timerMs = meta.cooldownMs;
          }
        } else if (trap.phase === 'cooldown') {
          trap.timerMs -= dtMs;
          if (trap.timerMs <= 0) {
            trap.phase = 'armed';
            trap.timerMs = 0;
          }
        }
      }

      if (trap.kind === 'spell_mage') {
        stepSpellMageMotion({
          trap,
          dtSec,
          dtMs,
          canStepTile: (nx, ny) => {
            if (
              floorTiles[ny]?.[nx] !== TileType.EMPTY ||
              (floorLevel === 0 && this.voidMask[ny]?.[nx]) ||
              this.hazardBlockedKeys.has(`${nx},${ny}`) ||
              (floorLevel === 0 && this.solidPropBlockedKeys.has(`${nx},${ny}`))
            ) {
              return false;
            }
            if (
              this.bombs.some(
                (b) =>
                  b.state !== 'CARRIED' &&
                  b.state !== 'THROWN' &&
                  areOnSameFloor(b.floorLevel, floorLevel) &&
                  b.gx === nx &&
                  b.gy === ny
              )
            ) {
              return false;
            }
            if (
              this.traps.some(
                (other) =>
                  other.id !== trap.id &&
                  !other.destroyed &&
                  !other.ephemeralFromMageId &&
                  areOnSameFloor(other.floorLevel, floorLevel) &&
                  other.gx === nx &&
                  other.gy === ny
              )
            ) {
              return false;
            }
            return true;
          },
          canCrossEdge: (cgx, cgy, dir) =>
            floorLevel !== 0 || this.terrainBarriers.canCrossEdge(cgx, cgy, dir),
        });
      }

      if (enteredWarning) {
        if (trap.kind === 'turret') {
          this.playWorldSfx('click', tcx, tcy, floorLevel);
        } else if (trap.kind === 'spell_mage') {
          const occupiedTrapKeys = new Set<string>();
          for (const existing of this.traps) {
            if (!existing.destroyed && (existing.floorLevel ?? 0) === floorLevel) {
              occupiedTrapKeys.add(`${existing.gx},${existing.gy}`);
            }
          }
          for (const pending of newlyConjuredTraps) {
            if ((pending.floorLevel ?? 0) === floorLevel) {
              occupiedTrapKeys.add(`${pending.gx},${pending.gy}`);
            }
          }
          const plannedTile = pickMageRandomCastTile({
            mageGx: trap.gx,
            mageGy: trap.gy,
            tiles: floorTiles,
            isTileEligible: (rx, ry) => {
              const key = `${rx},${ry}`;
              if (occupiedTrapKeys.has(key)) return false;
              if (floorLevel === 0 && this.voidMask[ry]?.[rx]) return false;
              if (this.hazardBlockedKeys.has(key)) return false;
              if (floorLevel === 0 && this.solidPropBlockedKeys.has(key)) return false;
              if (this.trampolines.some((tr) => (tr.floorLevel ?? 0) === floorLevel && tr.gx === rx && tr.gy === ry)) {
                return false;
              }
              return true;
            },
            minDistTiles: 1,
            maxDistTiles: 4,
          });
          if (plannedTile) {
            trap.magePendingTarget = plannedTile;
            const castDir = computeMageCastDir(trap.gx, trap.gy, plannedTile.x, plannedTile.y);
            trap.mageCastDir = castDir;
            trap.dir = castDir;
          }
          trap.mageAnimState = 'telegraph';
          trap.decoyIsMoving = false;
        }
      }

      if (triggeredNow) {
        if (trap.kind === 'spell_mage') {
          if (!spawnGraceActive) {
            const activeZonesCount =
              this.traps.filter((z) => !z.destroyed && z.ephemeralFromMageId === trap.id).length +
              newlyConjuredTraps.filter((z) => z.ephemeralFromMageId === trap.id).length;
            const spellKind = resolveMageSpellKind(trap.mageSpellKind ?? DEFAULT_MAGE_SPELL_KIND);
            const spellMeta = getTrapMetaSafe(spellKind);
            if (activeZonesCount < 3 && spellMeta) {
              const occupiedTrapKeys = new Set<string>();
              for (const existing of this.traps) {
                if (!existing.destroyed && (existing.floorLevel ?? 0) === floorLevel) {
                  occupiedTrapKeys.add(`${existing.gx},${existing.gy}`);
                }
              }
              for (const pending of newlyConjuredTraps) {
                if ((pending.floorLevel ?? 0) === floorLevel) {
                  occupiedTrapKeys.add(`${pending.gx},${pending.gy}`);
                }
              }
              const isEligible = (rx: number, ry: number): boolean => {
                const key = `${rx},${ry}`;
                if (occupiedTrapKeys.has(key)) return false;
                if (floorLevel === 0 && this.voidMask[ry]?.[rx]) return false;
                if (this.hazardBlockedKeys.has(key)) return false;
                if (floorLevel === 0 && this.solidPropBlockedKeys.has(key)) return false;
                if (this.trampolines.some((tr) => (tr.floorLevel ?? 0) === floorLevel && tr.gx === rx && tr.gy === ry)) {
                  return false;
                }
                return true;
              };
              const pendingTarget = trap.magePendingTarget;
              const targetTile =
                pendingTarget &&
                floorTiles[pendingTarget.y]?.[pendingTarget.x] === TileType.EMPTY &&
                isEligible(pendingTarget.x, pendingTarget.y)
                  ? pendingTarget
                  : pickMageRandomCastTile({
                      mageGx: trap.gx,
                      mageGy: trap.gy,
                      tiles: floorTiles,
                      isTileEligible: isEligible,
                      minDistTiles: 1,
                      maxDistTiles: 4,
                    });
              trap.magePendingTarget = undefined;
              if (targetTile) {
                const castDir = computeMageCastDir(trap.gx, trap.gy, targetTile.x, targetTile.y);
                trap.mageCastDir = castDir;
                trap.dir = castDir;
                trap.mageAnimState = 'cast';
                const mcx = typeof trap.x === 'number' ? trap.x : tcx;
                const mcy = typeof trap.y === 'number' ? trap.y : tcy;
                const tx = (targetTile.x + 0.5) * TILE_SIZE;
                const ty = (targetTile.y + 0.5) * TILE_SIZE;
                newlyConjuredTraps.push({
                  id: `mspell_${this.nextIdCounter++}`,
                  floorLevel,
                  gx: targetTile.x,
                  gy: targetTile.y,
                  kind: spellKind,
                  phase: spellMeta.periodic ? 'triggered' : 'warning',
                  timerMs: spellMeta.periodic ? Math.min(spellMeta.activeMs, 2600) : spellMeta.telegraphMs,
                  hitEntityIds: new Set<string>(),
                  ephemeralFromMageId: trap.id,
                  ephemeralTtlMs: 7200,
                  mageAlliedToMonsters: true,
                  ...(spellKind === 'gravity_well' ? { activeState: Math.random() > 0.5 } : {}),
                });
                this.playWorldSfx('trapCast', mcx, mcy, floorLevel);
                this.emitWorldBurstPx(mcx, mcy - 10, spellMeta.color, 10, 0.9, floorLevel);
                this.emitWorldRingPx(mcx, mcy, spellMeta.color, 44, 0.28, floorLevel);
                this.emitWorldRingPx(tx, ty, spellMeta.color, 48, 0.32, floorLevel);
                this.emitWorldBurstPx(tx, ty, spellMeta.color, 12, 0.95, floorLevel);
                this.spawnFloater(`¡${spellMeta.shortLabel.toUpperCase()}!`, tx, ty - 16, spellMeta.color, floorLevel);
              }
            }
          }
        } else if (trap.kind === 'turret') {
          if (!spawnGraceActive) {
            this.playWorldSfx('trapTrigger', tcx, tcy, floorLevel);
            const dir = trap.dir ?? 'right';
            const vec = directionToVector(dir);
            const frontGx = trap.gx + vec.dx;
            const frontGy = trap.gy + vec.dy;
            if (floorTiles[frontGy]?.[frontGx] === TileType.EMPTY) {
              this.trapProjectiles.push({
                id: `tproj_${this.nextIdCounter++}`,
                floorLevel,
                x: tcx + vec.dx * 16,
                y: tcy + vec.dy * 16,
                vx: vec.dx * 240,
                vy: vec.dy * 240,
                ownerTrapId: trap.id,
                lifeMs: 1800,
              });
              this.emitWorldBurstPx(tcx + vec.dx * 14, tcy + vec.dy * 14, '#fb923c', 6, 0.7, floorLevel);
            }
          }
        } else if (trap.kind === 'push_plate') {
          const dir = trap.dir ?? 'right';
          const vec = directionToVector(dir);
          const dangerSet = this.getDangerousTileSet(floorLevel);
          const floorBombs = this.bombs.filter((b) => areOnSameFloor(b.floorLevel, floorLevel));
          const edgeOpen =
            floorLevel !== 0 || this.terrainBarriers.canCrossEdge(trap.gx, trap.gy, dir);
          this.playWorldSfx('trapTrigger', tcx, tcy, floorLevel);
          this.emitWorldBurstPx(tcx, tcy, '#22d3ee', 10, 0.85, floorLevel);
          if (edgeOpen) {
            for (const b of bombsOn) {
              b.state = 'SLIDING';
              b.conveyorCarryDir = null;
              b.vx = vec.dx * 320;
              b.vy = vec.dy * 320;
              b.passThroughOwners = [];
            }
            for (const p of playersOn) {
              if (p.isDead || p.isDowned || p.isInvincible || spawnGraceActive) continue;
              const nx = p.x + vec.dx * TILE_SIZE * 0.9;
              const ny = p.y + vec.dy * TILE_SIZE * 0.9;
              const ngX = Math.floor((nx + p.width * 0.5) / TILE_SIZE);
              const ngY = Math.floor((ny + p.height * 0.5) / TILE_SIZE);
              const safeFromStorm =
                !this.brState ||
                floorLevel !== 0 ||
                !isTileOutsideSafeCircle(this.brState.storm, ngX, ngY);
              const inVoid = floorLevel === 0 && Boolean(this.voidMask[ngY]?.[ngX]);
              const ignoreBombIds = new Set<string>(
                bombsOn.map((b) => b.id)
              );
              const canMove = canOccupyRect(floorTiles, nx, ny, p.width, p.height, {
                bombs: floorBombs,
                ignoreBombIds,
                blockedTileKeys: this.hazardBlockedKeys,
                solidPropKeys: this.getFloor0SolidPropKeys(floorLevel),
              });
              if (canMove && !inVoid && !dangerSet.has(`${ngX},${ngY}`) && safeFromStorm) {
                p.x = nx;
                p.y = ny;
              }
            }
            for (const e of enemiesOn) {
              const nx = e.x + vec.dx * TILE_SIZE * 0.9;
              const ny = e.y + vec.dy * TILE_SIZE * 0.9;
              const ngX = Math.floor((nx + e.width * 0.5) / TILE_SIZE);
              const ngY = Math.floor((ny + e.height * 0.5) / TILE_SIZE);
              const inVoid = floorLevel === 0 && Boolean(this.voidMask[ngY]?.[ngX]);
              const canMove = canOccupyRect(floorTiles, nx, ny, e.width, e.height, {
                bombs: floorBombs,
                blockedTileKeys: this.hazardBlockedKeys,
                solidPropKeys: this.getFloor0SolidPropKeys(floorLevel),
              });
              if (canMove && !inVoid) {
                e.x = nx;
                e.y = ny;
              }
            }
          }
        } else if (trap.kind === 'turntable') {
          this.playWorldSfx('trapTrigger', tcx, tcy, floorLevel);
          this.emitWorldRingPx(tcx, tcy, '#60a5fa', 42, 0.25, floorLevel);
          for (const p of playersOn) {
            if (p.isDead || p.isDowned || p.isInvincible || spawnGraceActive) continue;
            p.dir = resolveTurntableDir(p.dir, 1);
            if (p.iceSlideDir) p.iceSlideDir = resolveTurntableDir(p.iceSlideDir, 1);
          }
          for (const e of enemiesOn) {
            e.dir = resolveTurntableDir(e.dir, 1);
          }
          for (const b of bombsOn) {
            const ownerPlayer = b.ownerPlayerId
              ? this.players.find((pl) => pl.id === b.ownerPlayerId)
              : null;
            const nextDir = resolveTurntableBombDir({
              incomingDir: b.conveyorCarryDir ?? ownerPlayer?.dir ?? null,
              trapDir: trap.dir ?? null,
            });
            trap.dir = nextDir;
            const v = directionToVector(nextDir);
            b.state = 'SLIDING';
            b.conveyorCarryDir = null;
            b.vx = v.dx * 240;
            b.vy = v.dy * 240;
            b.passThroughOwners = [];
          }
        } else if (trap.kind === 'swap_portal') {
          const twin = findPairedSwapPortal(this.traps, trap);
          if (twin) {
            const destX = (twin.gx + 0.5) * TILE_SIZE;
            const destY = (twin.gy + 0.5) * TILE_SIZE;
            const dangerSet = this.getDangerousTileSet(floorLevel);
            const twinSafeFromStorm =
              !this.brState ||
              floorLevel !== 0 ||
              !isTileOutsideSafeCircle(this.brState.storm, twin.gx, twin.gy);
            const twinIsSafe = !dangerSet.has(`${twin.gx},${twin.gy}`) && twinSafeFromStorm;
            let swappedAny = false;
            for (const p of playersOn) {
              if (p.isDead || p.isDowned || p.isInvincible || spawnGraceActive) continue;
              if ((p.trapPortalCooldownMs ?? 0) > 0) continue;
              const rivalOnTwin = this.players.find(
                (o) =>
                  o !== p &&
                  !o.isDead &&
                  !o.isDowned &&
                  !o.isInvincible &&
                  areOnSameFloor(o.floorLevel, floorLevel) &&
                  Math.floor((o.x + o.width * 0.5) / TILE_SIZE) === twin.gx &&
                  Math.floor((o.y + o.height * 0.5) / TILE_SIZE) === twin.gy
              );
              if (rivalOnTwin) {
                const tx = rivalOnTwin.x;
                const ty = rivalOnTwin.y;
                rivalOnTwin.x = p.x;
                rivalOnTwin.y = p.y;
                rivalOnTwin.trapPortalCooldownMs = 3000;
                rivalOnTwin.trapImmunityMs = Math.max(rivalOnTwin.trapImmunityMs ?? 0, 800);
                p.x = tx;
                p.y = ty;
                p.trapPortalCooldownMs = 3000;
                p.trapImmunityMs = Math.max(p.trapImmunityMs ?? 0, 800);
                swappedAny = true;
              } else if (twinIsSafe) {
                p.x = destX - p.width * 0.5;
                p.y = destY - p.height * 0.5;
                p.trapPortalCooldownMs = 3000;
                p.trapImmunityMs = Math.max(p.trapImmunityMs ?? 0, 800);
                swappedAny = true;
              } else {
                this.spawnFloater('¡BLOQUEADO!', tcx, tcy - 14, '#fbbf24', floorLevel);
                continue;
              }
              this.emitWorldRingPx(tcx, tcy, '#2dd4bf', 44, 0.3, floorLevel);
              this.emitWorldRingPx(destX, destY, '#2dd4bf', 44, 0.3, floorLevel);
              this.spawnFloater('¡PERMUTA!', destX, destY - 14, '#5eead4', floorLevel);
            }
            if (twinIsSafe) {
              for (const b of bombsOn) {
                if (b.portalTeleported) continue;
                const occupied = this.bombs.some(
                  (o) =>
                    o.id !== b.id &&
                    o.state !== 'CARRIED' &&
                    o.state !== 'THROWN' &&
                    areOnSameFloor(o.floorLevel, floorLevel) &&
                    o.gx === twin.gx &&
                    o.gy === twin.gy
                );
                if (occupied) continue;
                b.gx = twin.gx;
                b.gy = twin.gy;
                b.px = destX;
                b.py = destY;
                b.portalTeleported = true;
                swappedAny = true;
              }
            }
            if (swappedAny) {
              this.playWorldSfx('trapTrigger', tcx, tcy, floorLevel);
              twin.phase = 'cooldown';
              twin.timerMs = meta.cooldownMs;
            }
          }
        } else if (trap.kind === 'rift_portal') {
          const dangerSet = this.getDangerousTileSet(floorLevel);
          const usedDestKeys = new Set<string>();
          const pickUniqueRiftDest = () =>
            pickRiftDestinationTile({
              traps: this.traps,
              source: trap,
              tiles: floorTiles,
              dangerKeys: dangerSet,
              isTileSafeExtra: (rx, ry) => {
                if (usedDestKeys.has(`${rx},${ry}`)) return false;
                if (
                  this.brState &&
                  floorLevel === 0 &&
                  isTileOutsideSafeCircle(this.brState.storm, rx, ry)
                ) {
                  return false;
                }
                return true;
              },
            });
          for (const p of playersOn) {
            if (p.isDead || p.isDowned || p.isInvincible || spawnGraceActive) continue;
            if ((p.trapPortalCooldownMs ?? 0) > 0) continue;
            const dest = pickUniqueRiftDest();
            if (!dest) break;
            usedDestKeys.add(`${dest.x},${dest.y}`);
            const dx = (dest.x + 0.5) * TILE_SIZE;
            const dy = (dest.y + 0.5) * TILE_SIZE;
            p.x = dx - p.width * 0.5;
            p.y = dy - p.height * 0.5;
            p.trapPortalCooldownMs = 3200;
            p.trapImmunityMs = Math.max(p.trapImmunityMs ?? 0, 900);
            this.playWorldSfx('trapTrigger', dx, dy, floorLevel);
            this.emitWorldRingPx(tcx, tcy, '#38bdf8', 46, 0.3, floorLevel);
            this.emitWorldRingPx(dx, dy, '#38bdf8', 46, 0.3, floorLevel);
            this.spawnFloater('¡GRIETA!', dx, dy - 14, '#7dd3fc', floorLevel);
          }
          for (const e of enemiesOn) {
            if ((e.trapPortalCooldownMs ?? 0) > 0) continue;
            const dest = pickUniqueRiftDest();
            if (!dest) break;
            usedDestKeys.add(`${dest.x},${dest.y}`);
            const dx = (dest.x + 0.5) * TILE_SIZE;
            const dy = (dest.y + 0.5) * TILE_SIZE;
            e.x = dx - e.width * 0.5;
            e.y = dy - e.height * 0.5;
            e.trapPortalCooldownMs = 3200;
          }
          for (const b of bombsOn) {
            if (b.portalTeleported) continue;
            const dest = pickUniqueRiftDest();
            if (!dest) break;
            const occupied = this.bombs.some(
              (o) =>
                o.id !== b.id &&
                o.state !== 'CARRIED' &&
                o.state !== 'THROWN' &&
                areOnSameFloor(o.floorLevel, floorLevel) &&
                o.gx === dest.x &&
                o.gy === dest.y
            );
            if (occupied) continue;
            usedDestKeys.add(`${dest.x},${dest.y}`);
            b.gx = dest.x;
            b.gy = dest.y;
            b.px = (dest.x + 0.5) * TILE_SIZE;
            b.py = (dest.y + 0.5) * TILE_SIZE;
            b.portalTeleported = true;
          }
        }
      }

      // Active-phase continuous effects
      if (trap.phase === 'triggered') {
        const hitSet = (trap.hitEntityIds ??= new Set<string>());
        if (trap.kind === 'crumble_floor') {
          for (const p of playersOn) {
            if (isPlayerTrapProtected(p)) continue;
            p.crumbleSlowTimerMs = Math.max(p.crumbleSlowTimerMs ?? 0, 450);
            const key = p.id ?? 'p1';
            if (hitSet.has(key)) continue;
            hitSet.add(key);
            p.trapImmunityMs = 1400;
            p.snaredTimerMs = Math.max(p.snaredTimerMs ?? 0, 320);
            this.playWorldSfx('trapTrigger', p.x + p.width / 2, p.y + p.height / 2, floorLevel);
            this.emitWorldBurstPx(p.x + p.width / 2, p.y + p.height / 2, '#d6b37c', 10, 0.85, floorLevel);
            this.spawnFloater('¡SUELO ROTO!', p.x + p.width / 2, p.y - 10, '#fde68a', floorLevel);
          }
          for (const e of enemiesOn) {
            if (hitSet.has(e.id)) continue;
            hitSet.add(e.id);
            e.stunTimerMs = Math.max(e.stunTimerMs, 850);
          }
        } else if (trap.kind === 'shock_tile') {
          for (const b of bombsOn) {
            if (!b.manualTrigger) {
              b.timerMs = Math.min(b.timerMs, 900);
            }
          }
          for (const p of playersOn) {
            if (isPlayerTrapProtected(p)) continue;
            const key = p.id ?? 'p1';
            if (hitSet.has(key)) continue;
            hitSet.add(key);
            p.trapImmunityMs = 1600;
            p.snaredTimerMs = Math.max(p.snaredTimerMs ?? 0, 450);
            p.silencedTimerMs = Math.max(p.silencedTimerMs ?? 0, 2000);
            this.playWorldSfx('trapTrigger', p.x + p.width / 2, p.y + p.height / 2, floorLevel);
            this.emitWorldBurstPx(p.x + p.width / 2, p.y + p.height / 2, '#60a5fa', 12, 0.9, floorLevel);
            this.spawnFloater('¡EMP!', p.x + p.width / 2, p.y - 10, '#93c5fd', floorLevel);
          }
          for (const e of enemiesOn) {
            if (hitSet.has(e.id)) continue;
            hitSet.add(e.id);
            e.stunTimerMs = Math.max(e.stunTimerMs, 1500);
          }
        } else if (trap.kind === 'snare_vines') {
          for (const p of playersOn) {
            if (isPlayerTrapProtected(p)) continue;
            const key = p.id ?? 'p1';
            if (hitSet.has(key)) continue;
            hitSet.add(key);
            p.trapImmunityMs = 2000;
            p.snaredTimerMs = Math.max(p.snaredTimerMs ?? 0, 750);
            this.playWorldSfx('trapTrigger', p.x + p.width / 2, p.y + p.height / 2, floorLevel);
            this.spawnFloater('¡ATRAPADO!', p.x + p.width / 2, p.y - 10, '#4ade80', floorLevel);
          }
          for (const e of enemiesOn) {
            if (hitSet.has(e.id)) continue;
            hitSet.add(e.id);
            e.snaredTimerMs = Math.max(e.snaredTimerMs ?? 0, 1500);
          }
        } else if (trap.kind === 'gravity_well') {
          const floorBombs = this.bombs.filter((b) => areOnSameFloor(b.floorLevel, floorLevel));
          for (const p of this.players) {
            if (
              p.isDead ||
              p.isDowned ||
              p.isInvincible ||
              p.isJumping ||
              p.ridingMinecartId ||
              spawnGraceActive ||
              !areOnSameFloor(p.floorLevel, floorLevel)
            ) continue;
            const curCx = p.x + p.width * 0.5;
            const curCy = p.y + p.height * 0.5;
            const curGx = Math.floor(curCx / TILE_SIZE);
            const curGy = Math.floor(curCy / TILE_SIZE);
            const force = resolveGravityWellForce({
              trap,
              entityPx: curCx,
              entityPy: curCy,
            });
            if (force.mode === 'off') continue;
            const nx = p.x + force.fx * dtSec;
            const ny = p.y + force.fy * dtSec;
            const ngX = Math.floor((nx + p.width * 0.5) / TILE_SIZE);
            const ngY = Math.floor((ny + p.height * 0.5) / TILE_SIZE);
            const inVoid = floorLevel === 0 && Boolean(this.voidMask[ngY]?.[ngX]);
            let barrierBlocked = false;
            if (floorLevel === 0 && (ngX !== curGx || ngY !== curGy)) {
              const stepDir: Direction =
                Math.abs(ngX - curGx) >= Math.abs(ngY - curGy)
                  ? ngX > curGx ? 'right' : 'left'
                  : ngY > curGy ? 'down' : 'up';
              barrierBlocked = !this.terrainBarriers.canCrossEdge(curGx, curGy, stepDir);
            }
            const ignoreBombIds = new Set<string>(
              floorBombs
                .filter((b) => b.gx === curGx && b.gy === curGy)
                .map((b) => b.id)
            );
            const canMove = canOccupyRect(floorTiles, nx, ny, p.width, p.height, {
              bombs: floorBombs,
              ignoreBombIds,
              blockedTileKeys: this.hazardBlockedKeys,
              solidPropKeys: this.getFloor0SolidPropKeys(floorLevel),
            });
            if (canMove && !inVoid && !barrierBlocked) {
              p.x = nx;
              p.y = ny;
            }
          }
          if (!alliedToMonsters) {
            for (const e of this.enemies) {
              if (e.dying || e.canFly || e.isJumping || !areOnSameFloor(e.floorLevel, floorLevel)) continue;
              const force = resolveGravityWellForce({
                trap,
                entityPx: e.x + e.width * 0.5,
                entityPy: e.y + e.height * 0.5,
                strengthPxPerSec: 48,
              });
              if (force.mode === 'off') continue;
              const nx = e.x + force.fx * dtSec;
              const ny = e.y + force.fy * dtSec;
              const ngX = Math.floor((nx + e.width * 0.5) / TILE_SIZE);
              const ngY = Math.floor((ny + e.height * 0.5) / TILE_SIZE);
              if (
                !(floorLevel === 0 && this.voidMask[ngY]?.[ngX]) &&
                canOccupyRect(floorTiles, nx, ny, e.width, e.height, {
                  bombs: floorBombs,
                  blockedTileKeys: this.hazardBlockedKeys,
                  solidPropKeys: this.getFloor0SolidPropKeys(floorLevel),
                })
              ) {
                e.x = nx;
                e.y = ny;
              }
            }
          }
          for (const b of floorBombs) {
            if (b.state !== 'IDLE') continue;
            const res = resolveCardinalBombAttractionStep({
              bomb: b,
              trap,
              mode: trap.activeState ? 'push' : 'pull',
              radiusPx: getTrapRadiusPx('gravity_well', 2.5),
              speedPxPerSec: 58,
              dtSec,
              canStepTile: (tx, ty) =>
                floorTiles[ty]?.[tx] === TileType.EMPTY &&
                !this.hazardBlockedKeys.has(`${tx},${ty}`) &&
                !(floorLevel === 0 && this.solidPropBlockedKeys.has(`${tx},${ty}`)) &&
                !(floorLevel === 0 && this.voidMask[ty]?.[tx]) &&
                !floorBombs.some(
                  (o) =>
                    o.id !== b.id &&
                    o.state !== 'CARRIED' &&
                    o.state !== 'THROWN' &&
                    o.gx === tx &&
                    o.gy === ty
                ),
              canCrossEdge: (cgx, cgy, dir) =>
                floorLevel !== 0 || this.terrainBarriers.canCrossEdge(cgx, cgy, dir),
            });
            if (!res.active) continue;
            b.px = res.px;
            b.py = res.py;
            b.gx = res.gx;
            b.gy = res.gy;
          }
        } else if (trap.kind === 'magnet_field') {
          const magFloorBombs = this.bombs.filter((fb) => areOnSameFloor(fb.floorLevel, floorLevel));
          for (const b of magFloorBombs) {
            if (b.state !== 'IDLE') continue;
            const res = resolveCardinalBombAttractionStep({
              bomb: b,
              trap,
              mode: 'pull',
              radiusPx: getTrapRadiusPx('magnet_field', 3.1),
              speedPxPerSec: 108,
              dtSec,
              canStepTile: (tx, ty) =>
                floorTiles[ty]?.[tx] === TileType.EMPTY &&
                !this.hazardBlockedKeys.has(`${tx},${ty}`) &&
                !(floorLevel === 0 && this.solidPropBlockedKeys.has(`${tx},${ty}`)) &&
                !(floorLevel === 0 && this.voidMask[ty]?.[tx]) &&
                !magFloorBombs.some(
                  (o) =>
                    o.id !== b.id &&
                    o.state !== 'CARRIED' &&
                    o.state !== 'THROWN' &&
                    o.gx === tx &&
                    o.gy === ty
                ),
              canCrossEdge: (cgx, cgy, dir) =>
                floorLevel !== 0 || this.terrainBarriers.canCrossEdge(cgx, cgy, dir),
            });
            if (!res.active) continue;
            b.px = res.px;
            b.py = res.py;
            b.gx = res.gx;
            b.gy = res.gy;
          }
        } else if (trap.kind === 'silence_field') {
          for (const p of this.players) {
            if (p.isDead || p.isDowned || !areOnSameFloor(p.floorLevel, floorLevel)) continue;
            if (!shouldTrapHarmPlayer(p)) continue;
            if (isInsideSilenceField([trap], p.x + p.width * 0.5, p.y + p.height * 0.5, floorLevel)) {
              p.silencedTimerMs = Math.max(p.silencedTimerMs ?? 0, 350);
            }
          }
        } else if (trap.kind === 'fog_emitter') {
          for (const p of this.players) {
            if (p.isDead || p.isDowned || !areOnSameFloor(p.floorLevel, floorLevel)) continue;
            if (!shouldTrapHarmPlayer(p)) continue;
            if (isInsideLocalFogTrap([trap], p.x + p.width * 0.5, p.y + p.height * 0.5, floorLevel)) {
              p.fogDebuffMs = Math.max(p.fogDebuffMs ?? 0, 400);
            }
          }
        }
      }
    }
    if (newlyConjuredTraps.length > 0) {
      this.traps.push(...newlyConjuredTraps);
    }

    // 3. Step turret energy bolt projectiles
    if (this.trapProjectiles.length > 0) {
      const dtSec = dtMs / 1000;
      const aliveProjectiles: TrapProjectileEntity[] = [];
      for (const proj of this.trapProjectiles) {
        const floorLevel = (proj.floorLevel ?? 0) as FloorLevel;
        const floorTiles = this.getTilesForFloorLevel(floorLevel);
        const step = stepTrapProjectile({
          x: proj.x,
          y: proj.y,
          vx: proj.vx,
          vy: proj.vy,
          lifeMs: proj.lifeMs,
          dtSec,
          tiles: floorTiles,
          solidPropKeys: this.getFloor0SolidPropKeys(floorLevel),
        });
        if (step.hitWall || step.expired) {
          if (step.hitWall) {
            this.emitWorldBurstPx(proj.x, proj.y, '#fb923c', 6, 0.7, floorLevel);
          }
          continue;
        }
        let hit = false;
        const ownerTrap = this.traps.find((t) => t.id === proj.ownerTrapId);
        for (const p of this.players) {
          if (
            p.isDead ||
            p.isDowned ||
            p.isInvincible ||
            (p.trapImmunityMs ?? 0) > 0 ||
            !areOnSameFloor(p.floorLevel, floorLevel)
          ) continue;
          if (
            ownerTrap?.ownerPlayerId &&
            !shouldHarmTargetInMode({
              mode: this.gameMode,
              attackerPlayerId: ownerTrap.ownerPlayerId,
              attackerTeam: ownerTrap.ownerTeam,
              targetPlayer: p,
              friendlyFireOverride: this.activeRuleset?.friendlyFire,
            })
          ) {
            continue;
          }
          if (Math.hypot(p.x + p.width * 0.5 - step.x, p.y + p.height * 0.5 - step.y) < TILE_SIZE * 0.38) {
            p.trapImmunityMs = 1600;
            p.snaredTimerMs = Math.max(p.snaredTimerMs ?? 0, 750);
            p.silencedTimerMs = Math.max(p.silencedTimerMs ?? 0, 1500);
            this.spawnFloater('¡PULSO EMP!', p.x + p.width / 2, p.y - 10, '#fdba74', floorLevel);
            hit = true;
            break;
          }
        }
        if (!hit && (!ownerTrap || !isTrapAlliedToMonsters(ownerTrap))) {
          for (const e of this.enemies) {
            if (e.dying || !areOnSameFloor(e.floorLevel, floorLevel)) continue;
            if (Math.hypot(e.x + e.width * 0.5 - step.x, e.y + e.height * 0.5 - step.y) < TILE_SIZE * 0.44) {
              e.stunTimerMs = Math.max(e.stunTimerMs, 1200);
              hit = true;
              break;
            }
          }
        }
        if (!hit) {
          for (const b of this.bombs) {
            if (b.state !== 'IDLE' || !areOnSameFloor(b.floorLevel, floorLevel)) continue;
            if (Math.hypot(b.px - step.x, b.py - step.y) < TILE_SIZE * 0.42) {
              const mag = Math.hypot(proj.vx, proj.vy) || 1;
              b.state = 'SLIDING';
              b.conveyorCarryDir = null;
              b.vx = (proj.vx / mag) * 210;
              b.vy = (proj.vy / mag) * 210;
              b.passThroughOwners = [];
              hit = true;
              break;
            }
          }
        }
        if (!hit) {
          for (const decoy of this.traps) {
            if (
              decoy.destroyed ||
              decoy.kind !== 'decoy_clone' ||
              !areOnSameFloor(decoy.floorLevel, floorLevel)
            ) continue;
            if (
              ownerTrap?.ownerPlayerId &&
              isDecoyTrapFriendlyToObserver(
                this.gameMode,
                { id: ownerTrap.ownerPlayerId, team: ownerTrap.ownerTeam },
                decoy
              )
            ) continue;
            const dcx = typeof decoy.x === 'number' ? decoy.x : (decoy.gx + 0.5) * TILE_SIZE;
            const dcy = typeof decoy.y === 'number' ? decoy.y : (decoy.gy + 0.5) * TILE_SIZE;
            if (Math.hypot(dcx - step.x, dcy - step.y) < TILE_SIZE * 0.38) {
              decoy.destroyed = true;
              decoy.phase = 'cooldown';
              decoy.timerMs = 0;
              this.emitWorldBurstPx(dcx, dcy, '#c084fc', 16, 1.05, floorLevel);
              this.emitWorldRingPx(dcx, dcy, '#e879f9', 48, 0.3, floorLevel);
              this.spawnFloater('¡ERA UN CLON!', dcx, dcy - 18, '#e879f9', floorLevel);
              hit = true;
              break;
            }
          }
        }
        if (hit) {
          this.emitWorldBurstPx(step.x, step.y, '#fb923c', 10, 0.85, floorLevel);
          continue;
        }
        proj.x = step.x;
        proj.y = step.y;
        proj.lifeMs = step.lifeMs;
        aliveProjectiles.push(proj);
      }
      this.trapProjectiles = aliveProjectiles;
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
      this.getBlockedKeysWithSolidProps(this.hazardBlockedKeys, floorLevel)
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
    this.emitWorldVentEmbersPx(ventCx, ventCy, 16, true, floorLevel);
    this.emitWorldRingPx(ventCx, ventCy, combo >= 2 ? '#fde047' : '#38bdf8', combo >= 2 ? 56 : 42, 0.3, floorLevel);
    this.addWorldShake(combo >= 2 ? 0.44 : 0.38, ventCx, ventCy, floorLevel, 1, true);

    // Audio & Floater feedback
    const geyserFb = this.resolveWorldFeedback(ventCx, ventCy, floorLevel);
    if (geyserFb.visible) {
      audioController.playGeyserLaunchSfx(combo, geyserFb.audio);
    }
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
          this.emitWorldVentEmbersPx(ventCx, ventCy, 5, false, floorLevel);
        } else if (someoneOnIt) {
          t.phase = 'charging';
          t.phaseTimerMs = 620;
          t.sparkCooldownMs = 80;
          t.activeBombId = null;
          this.emitWorldVentEmbersPx(ventCx, ventCy, 4, false, floorLevel);
        }
      } else if (t.phase === 'charging') {
        t.phaseTimerMs -= dtMs;
        t.sparkCooldownMs = (t.sparkCooldownMs ?? 0) - dtMs;
        if (t.sparkCooldownMs <= 0) {
          t.sparkCooldownMs = 110;
          this.emitWorldVentEmbersPx(ventCx, ventCy, 3, false, floorLevel);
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
          this.emitWorldVentEmbersPx(ventCx, ventCy, 14, true, floorLevel);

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
              this.getBlockedKeysWithSolidProps(this.hazardBlockedKeys, floorLevel)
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
            this.playWorldSfx('reward', ventCx, ventCy, floorLevel);
            this.addWorldShake(0.3, ventCx, ventCy, floorLevel, 1, true);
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
              this.getBlockedKeysWithSolidProps(this.hazardBlockedKeys, floorLevel)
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
          this.emitWorldVentEmbersPx(ventCx, ventCy - 8, 3, true, floorLevel);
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
    const effective = this.getPlayerEffectiveMoveStats(this.player);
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
      livesLeft: this.player.livesLeft ?? 1,
      maxLives: this.player.maxLives ?? Math.max(1, this.player.livesLeft ?? 1),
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
              brTransportOnly: pet.brTransportOnly,
              fleeing: pet.fleeing,
              staminaPct:
                pet.brTransportOnly && pet.maxStaminaMs
                  ? Math.round(((pet.staminaMs ?? 0) / Math.max(1, pet.maxStaminaMs)) * 100)
                  : undefined,
              hp: pet.hp,
              maxHp: pet.maxHp,
              releaseHoldPct:
                this.keyEHoldActive && this.player.pet
                  ? Math.round(Math.min(1, this.keyEHoldMs / this.HOLD_TO_RELEASE_MOUNT_MS) * 100)
                  : 0,
            }
          : null,
      nearbyFreeMount: (() => {
        if (pet) return null;
        const found = this.findNearbyFreeMountForPlayer(this.player, TILE_SIZE * 1.45);
        if (!found) return null;
        const fDef = PET_VARIANTS[found.mount.variant];
        return {
          variant: found.mount.variant,
          name: fDef.name,
          color: fDef.bodyColor,
          level: found.mount.level,
        };
      })(),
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
      visionRangeTiles:
        this.gameMode === 'hotpotato'
          ? 24
          : this.gameMode === 'infection'
            ? this.player.isInfected
              ? (getStealthVegetationStateAt(
                  this.propRuntimeStates,
                  Math.floor((this.player.x + this.player.width * 0.5) / TILE_SIZE),
                  Math.floor((this.player.y + this.player.height * 0.5) / TILE_SIZE)
                )
                  ? computeInfectedVegForwardVisor({
                      originX: this.player.x + this.player.width * 0.5,
                      originY: this.player.y + this.player.height * 0.5,
                      dir: this.player.dir,
                      tiles: this.tiles,
                      propStates: this.propRuntimeStates,
                      tileSize: TILE_SIZE,
                    }).forwardTiles
                  : INFECTION_INFECTED_VISION_RANGE_TILES)
              : INFECTION_SURVIVOR_VISION_RANGE_TILES
            : vis.rangeTiles,
      visionAngleDeg:
        this.gameMode === 'hotpotato'
          ? 360
          : this.gameMode === 'infection'
            ? (this.player.isInfected &&
                getStealthVegetationStateAt(
                  this.propRuntimeStates,
                  Math.floor((this.player.x + this.player.width * 0.5) / TILE_SIZE),
                  Math.floor((this.player.y + this.player.height * 0.5) / TILE_SIZE)
                )
                ? 90
                : 360)
            : Math.round(vis.halfAngleDeg * 2),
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
      equippedTrapKind:
        this.gameMode === 'ctf4v4' || this.gameMode === 'escort4v4' ? this.player.equippedTrapKind : undefined,
      equippedTrapCharges:
        this.gameMode === 'ctf4v4' || this.gameMode === 'escort4v4' ? (this.player.equippedTrapCharges ?? 0) : 0,
      equippedTrapMaxCharges:
        this.gameMode === 'ctf4v4' || this.gameMode === 'escort4v4' ? (this.player.equippedTrapMaxCharges ?? 1) : 0,
      battleRoyale: this.brState
        ? (() => {
            const br = this.brState;
            const alivePlayers = this.players.filter(isPlayerStillInMatch);
            const localCx = this.player.x + this.player.width / 2;
            const localCy = this.player.y + this.player.height / 2;
            const inStorm =
              !this.player.isDead && isPointOutsideSafeCircle(br.storm, localCx, localCy);
            const specTarget = br.spectator.active && br.spectator.targetId
              ? this.players.find((p) => p.id === br.spectator.targetId) ?? null
              : null;
            const localGx = Math.floor(localCx / TILE_SIZE);
            const localGy = Math.floor(localCy / TILE_SIZE);
            const localBush =
              (this.player.floorLevel ?? 0) === 0
                ? getStealthVegetationStateAt(this.propRuntimeStates, localGx, localGy)
                : null;
            const localStealth: 'exposed' | 'rustling' | 'hidden' = !localBush
              ? 'exposed'
              : localBush.rustleTimerMs > 0
                ? 'rustling'
                : 'hidden';
            const compassSource = specTarget ?? this.player;
            const compass = computeSafeZoneCompass(
              br.storm,
              compassSource.x + compassSource.width / 2,
              compassSource.y + compassSource.height / 2
            );
            const stormDisplay = getBattleRoyaleStormDisplayPhase(br.storm);
            return {
              aliveCount: alivePlayers.length,
              totalCount: this.players.length,
              stormPhase: stormDisplay.displayPhase,
              maxStormPhases: stormDisplay.maxPhases,
              stormState: br.storm.state,
              stormTimerSec: Math.max(0, Math.ceil(br.storm.timerMs / 1000)),
              stormProgressPct: getStormPhaseProgressPct(br.storm),
              inStorm,
              collapseActive: this.brCollapse.active,
              activeEvent: br.activeEvent
                ? {
                    kind: br.activeEvent.kind,
                    label: br.activeEvent.label,
                    detail: br.activeEvent.detail,
                    remainingSec: Math.max(0, Math.ceil(br.activeEvent.remainingMs / 1000)),
                    color: br.activeEvent.color,
                  }
                : null,
              nextAirdropSec: Math.max(0, Math.ceil(br.nextAirdropMs / 1000)),
              killFeed: toKillFeedSnapshot(br.killFeed),
              spectator: br.spectator.active
                ? {
                    active: true,
                    targetId: specTarget?.id ?? null,
                    targetName: specTarget?.name ?? 'Bomber',
                    targetCharacterId: (specTarget?.characterId ?? 'classic') as CharacterId,
                    targetKills: specTarget?.kills ?? 0,
                    targetHealth: specTarget?.health ?? 0,
                    targetMaxHealth: specTarget?.maxHealth ?? 3,
                    localRank: br.spectator.localRank,
                    eliminatedBy: br.spectator.eliminatedBy,
                  }
                : null,
              compass,
              localStealth,
              startCountdownSec: Math.max(0, Math.ceil(br.startCountdownMs / 1000)),
            };
          })()
        : null,
      ctf:
        this.gameMode === 'ctf4v4' && this.ctfState
          ? (() => {
              const ctf = this.ctfState;
              const toFlagSnap = (team: 'alpha' | 'beta') => {
                const f = ctf.flags[team];
                const carrier = f.carrierPlayerId
                  ? this.players.find((p) => p.id === f.carrierPlayerId)
                  : null;
                return {
                  status: f.status,
                  carrierName: carrier?.name ?? null,
                  gx: f.gx,
                  gy: f.gy,
                  autoReturnSec: f.status === 'dropped' ? Math.max(0, Math.ceil(f.droppedTimerMs / 1000)) : 0,
                };
              };
              return {
                targetCaptures: ctf.targetCaptures,
                captures: { ...ctf.captures },
                flags: {
                  alpha: toFlagSnap('alpha'),
                  beta: toFlagSnap('beta'),
                },
                playerClassId: this.player.ctfClassId ?? this.ctfClassId,
                respawnTimerMs: Math.max(0, Math.round(this.player.respawnTimerMs ?? 0)),
                playerCarryingFlag: Boolean(getPlayerCarriedFlagTeam(ctf, this.player.id)),
                mapLabel: this.activeCtfLayout?.label,
              };
            })()
          : null,
      escort:
        this.gameMode === 'escort4v4' && this.escortLayout
          ? (() => {
              const def = getEscortActDef(this.escortAct);
              const sw = this.escortLayout.checkpointSwitch;
              const c = this.escortCaravan;
              const k = this.escortKing;
              return {
                act: this.escortAct,
                actTitle: def.title,
                actObjectiveLabel:
                  this.escortPlayerTeam === 'alpha' ? def.escortObjective : def.defenderObjective,
                phase: this.escortPhase,
                playerTeam: this.escortPlayerTeam,
                playerClassId: this.player.ctfClassId ?? this.ctfClassId,
                playerRoleLabel: this.escortPlayerTeam === 'alpha' ? 'ESCOLTA' : 'DEFENSOR',
                actTimeLeftSec: Math.max(0, Math.ceil(this.escortActTimerMs / 1000)),
                respawnTimerMs: Math.max(0, Math.round(this.player.respawnTimerMs ?? 0)),
                caravan: c
                  ? {
                      progressPct: Math.round(c.progress * 100),
                      escortCount: c.escortCount,
                      defenderCount: c.defenderCount,
                      blockedByBlock: c.blockedByBlock,
                      blockedByHaystack: Boolean(c.blockedByHaystack),
                      stalled: (c.stallTimerMs ?? 0) > 0,
                      statusLabel: c.blockedByHaystack
                        ? 'Bloqueada por pila de paja'
                        : c.blockedByBlock
                          ? 'Bloqueada por barricada'
                          : sw && sw.status !== 'active' && c.gx >= (this.escortLayout.switchRailGateTile?.x ?? 99) - 1
                            ? 'Detenida · Puesto cerrado'
                            : (c.stallTimerMs ?? 0) > 0
                              ? 'Frenada'
                              : c.speedRatio > 0.6
                                ? 'Avanzando'
                                : c.defenderCount > 0 && c.escortCount > 0
                                  ? 'Disputada'
                                  : c.escortCount === 0
                                    ? 'Detenida'
                                    : 'Avanzando lento',
                    }
                  : null,
                checkpointSwitch: sw
                  ? {
                      status: sw.status,
                      progressPct: Math.round(sw.progress * 100),
                    }
                  : null,
                haystacks:
                  this.escortLayout.haystacks && this.escortLayout.haystacks.length > 0
                    ? this.escortLayout.haystacks.map((h) => ({
                        id: h.id,
                        label: h.label,
                        status: h.status,
                        burnPct: Math.round(h.burnProgress * 100),
                        defendersNear: h.defendersNear,
                        contested: h.contestedByDefender,
                      }))
                    : undefined,
                grabThrowEnabled: this.isEscortAct3GrabThrowEnabled(),
                act4Scores: this.escortAct === 4 ? { ...this.escortAct4Scores } : undefined,
                king: k
                  ? {
                      playerId: k.playerId,
                      playerName: k.playerName,
                      team: k.team,
                      hp: this.players.find((p) => p.id === k.playerId)?.health ?? k.hp,
                      maxHp: k.maxHp,
                      alive: k.alive,
                      isLocalPlayer: k.playerId === this.player.id,
                    }
                  : null,
                transitionTitle: this.escortPhase === 'act_transition' ? this.escortTransitionTitle : undefined,
                transitionSubtitle: this.escortPhase === 'act_transition' ? this.escortTransitionSubtitle : undefined,
              };
            })()
          : null,
      infection:
        this.gameMode === 'infection' && this.infectionState
          ? (() => {
              const inf = this.infectionState;
              const infectedCount = this.players.filter((pl) => pl.isInfected).length;
              const pgx = Math.floor((this.player.x + this.player.width * 0.5) / TILE_SIZE);
              const pgy = Math.floor((this.player.y + this.player.height * 0.5) / TILE_SIZE);
              const bush = getStealthVegetationStateAt(this.propRuntimeStates, pgx, pgy);
              const inBush = Boolean(bush);
              const localStealth: 'exposed' | 'rustling' | 'hidden' = !inBush
                ? 'exposed'
                : (this.player.isMoving && (this.player.knockdownTimerMs ?? 0) <= 0)
                  ? 'rustling'
                  : 'hidden';
              const pZeroName = inf.patientZeroId
                ? (this.players.find((pl) => pl.id === inf.patientZeroId)?.name ?? null)
                : null;
              return {
                phase: inf.phase,
                survivorsCount: Math.max(0, this.players.length - infectedCount),
                infectedCount,
                totalPlayers: this.players.length,
                vegCoveragePct: Math.round(inf.vegCoverageRatio * 100),
                vegMaxCoveragePct: Math.round(INFECTION_VEG_MAX_COVERAGE_RATIO * 100),
                localIsInfected: Boolean(this.player.isInfected),
                localIsKnockedDown: (this.player.knockdownTimerMs ?? 0) > 0,
                localKnockdownPct:
                  (this.player.knockdownTimerMs ?? 0) > 0
                    ? Math.round(Math.min(1, (this.player.knockdownTimerMs ?? 0) / INFECTION_KNOCKDOWN_DURATION_MS) * 100)
                    : 0,
                localStealth,
                localInBush: inBush,
                patientZeroName: pZeroName,
                totalKnockdowns: inf.totalKnockdowns,
                totalContagions: inf.totalContagions,
                cureRevealed: inf.cureRevealed,
                cureCollected: inf.cureCollected,
              };
            })()
          : null,
      hotPotato:
        this.gameMode === 'hotpotato' && this.hotPotatoState
          ? (() => {
              const hp = this.hotPotatoState;
              const owner = this.players.find((pl) => pl.id === hp.ownerId);
              const thrower = hp.lastThrowerId
                ? this.players.find((pl) => pl.id === hp.lastThrowerId)
                : null;
              const localId = this.player.id ?? 'p1';
              const localIsOwner = hp.ownerId === localId;
              return {
                round: hp.round,
                phase: hp.phase,
                bombStatus: hp.bombStatus,
                ownerId: hp.ownerId,
                ownerName: owner?.name ?? 'Bomber',
                lastThrowerName: thrower?.name ?? null,
                fuseMs: Math.round(hp.fuseMs),
                fuseTotalMs: hp.fuseTotalMs,
                fusePct: Math.max(0, Math.min(100, Math.round((hp.fuseMs / Math.max(1, hp.fuseTotalMs)) * 100))),
                localIsOwner,
                localIsCarrying: localIsOwner && hp.bombStatus === 'carried',
                localMustRecover: localIsOwner && hp.bombStatus === 'dropped',
                aliveCount: this.players.filter((pl) => !pl.isDead).length,
                totalPlayers: this.players.length,
                lastBlastOwnerName: hp.lastBlastOwnerName,
                lastBlastEliminated: hp.lastBlastEliminated,
                blastRange: hp.blastRange,
                mapLabel: getHotPotatoMapDef(hp.mapId).label,
              };
            })()
          : null,
    };
  }

  private emitHud(force: boolean): void {
    const snap = this.getHudSnapshot();
    const petHash = snap.pet
      ? `${snap.pet.variant}:${snap.pet.level}:${snap.pet.xp}:${snap.pet.status}:${snap.pet.mounted ? 1 : 0}:${snap.pet.recoverySecondsLeft}:${snap.pet.dangerAlert ? 1 : 0}:${Math.round((snap.pet.releaseHoldPct ?? 0) / 5)}`
      : `none:${snap.nearbyFreeMount ? `${snap.nearbyFreeMount.variant}:${snap.nearbyFreeMount.level}` : '0'}`;
    const stockHash = `${snap.activeBombVariant}:${snap.activeRemoteCount}:${snap.bombStock.pierce},${snap.bombStock.cryo},${snap.bombStock.cluster},${snap.bombStock.remote}:${snap.equippedTrapKind ?? 'n'}:${snap.equippedTrapCharges ?? 0}`;
    const playersHash = snap.matchPlayers
      .map((mp) => `${mp.id}:${mp.score}:${mp.lives}:${mp.health}:${mp.downed ? 1 : 0}:${mp.eliminated ? 1 : 0}`)
      .join(';');
    const buffsHash = snap.tempBuffs.map((tb) => `${tb.id}:${Math.ceil(tb.remainingMs / 1000)}`).join(',');
    const cartHash = snap.minecart
      ? `${snap.minecart.speedKmh}:${snap.minecart.hp}:${snap.minecart.isAirborne ? 1 : 0}:${snap.minecart.isBraking ? 1 : 0}:${snap.minecart.elevation}`
      : `none:${snap.onRailForMinecartMount ? 1 : 0}`;
    const brHash = snap.battleRoyale
      ? `${snap.battleRoyale.aliveCount}:${snap.battleRoyale.stormPhase}:${snap.battleRoyale.stormState}:${snap.battleRoyale.stormTimerSec}:${Math.round((snap.battleRoyale.stormProgressPct ?? 0) / 2)}:${snap.battleRoyale.nextAirdropSec}:${snap.battleRoyale.inStorm ? 1 : 0}:${snap.battleRoyale.collapseActive ? 1 : 0}:${snap.battleRoyale.activeEvent?.kind ?? 'n'}:${snap.battleRoyale.activeEvent?.remainingSec ?? 0}:${snap.battleRoyale.startCountdownSec}:${snap.battleRoyale.spectator?.targetId ?? 'n'}:${snap.battleRoyale.spectator?.targetHealth ?? 0}:${snap.battleRoyale.spectator?.targetKills ?? 0}:${snap.battleRoyale.localStealth ?? 'e'}:${Math.round((snap.battleRoyale.compass?.angleDeg ?? 0) / 10)}:${snap.battleRoyale.compass?.distanceTiles ?? 0}:${snap.battleRoyale.compass?.insideSafe ? 1 : 0}:${snap.battleRoyale.killFeed.map((k) => k.id).join(',')}`
      : 'n';
    const ctfHash = snap.ctf
      ? `${snap.ctf.captures.alpha}-${snap.ctf.captures.beta}/${snap.ctf.targetCaptures}:${snap.ctf.flags.alpha.status}:${snap.ctf.flags.alpha.carrierName ?? ''}:${snap.ctf.flags.alpha.autoReturnSec}:${snap.ctf.flags.beta.status}:${snap.ctf.flags.beta.carrierName ?? ''}:${snap.ctf.flags.beta.autoReturnSec}:${Math.ceil(snap.ctf.respawnTimerMs / 250)}:${snap.ctf.playerCarryingFlag ? 1 : 0}`
      : 'n';
    const escHash = snap.escort
      ? `${snap.escort.act}:${snap.escort.phase}:${snap.escort.actTimeLeftSec}:${snap.escort.caravan?.stalled ? 1 : 0}:${snap.escort.caravan?.progressPct ?? -1}:${snap.escort.caravan?.statusLabel ?? ''}:${snap.escort.checkpointSwitch?.status ?? 'n'}:${snap.escort.checkpointSwitch?.progressPct ?? 0}:${snap.escort.act4Scores?.alpha ?? 0}-${snap.escort.act4Scores?.beta ?? 0}:${snap.escort.king?.hp ?? -1}:${snap.escort.king?.alive ? 1 : 0}:${Math.ceil(snap.escort.respawnTimerMs / 250)}`
      : 'n';
    const infHash = snap.infection
      ? `${snap.infection.phase}:${snap.infection.survivorsCount}:${snap.infection.infectedCount}:${snap.infection.vegCoveragePct}:${snap.infection.localIsInfected ? 1 : 0}:${snap.infection.localIsKnockedDown ? 1 : 0}:${Math.round(snap.infection.localKnockdownPct / 10)}:${snap.infection.localStealth}:${snap.infection.totalKnockdowns}:${snap.infection.totalContagions}:${snap.infection.cureRevealed ? 1 : 0}:${snap.infection.cureCollected ? 1 : 0}`
      : 'n';
    const hpHash = snap.hotPotato
      ? `${snap.hotPotato.round}:${snap.hotPotato.phase}:${snap.hotPotato.bombStatus}:${snap.hotPotato.ownerId}:${Math.ceil(snap.hotPotato.fuseMs / 100)}:${snap.hotPotato.aliveCount}`
      : 'n';
    const matchSec = Math.ceil(snap.matchTimeLeftMs / 1000);
    const hash = `${snap.phase}|${snap.gameMode}|${snap.level}|${snap.worldIndex}|${snap.score}|${snap.health}|${snap.livesLeft}/${snap.maxLives}|${snap.hasShield}|${Math.floor(snap.dashEnergy / 10)}|${snap.bombsAvailable}/${snap.maxBombs}|${snap.bombRange}|${snap.speed}|${stockHash}|${petHash}|${cartHash}|${snap.capabilities.join(',')}|${snap.boss?.hp ?? -1}|${snap.miniBoss ? `${snap.miniBoss.name}:${snap.miniBoss.isPlayerEcho ? 1 : 0}` : 'none'}|${snap.godMode}|${snap.carryingBomb}|${snap.cameraMode}|${snap.visionLevel}|${snap.characterId}|${snap.skinId ?? 'original'}|${snap.wave}|${snap.bestSurvivalWave ?? 0}|${matchSec}|${snap.teamScores.alpha}-${snap.teamScores.beta}|${playersHash}|${buffsHash}|${brHash}|${ctfHash}|${escHash}|${infHash}|${hpHash}`;
    if (!force && hash === this.lastHudHash) return;
    this.lastHudHash = hash;
    this.callbacks.onHudChange(snap);
  }
}
