import type { AnyFloorTileKey } from '../engine/floorSpriteRegistry';
import type { OrthoTileKey } from '../engine/orthogonalAutotileAtlas';
import type { StableEstablishment } from './stables';

export const TILE_SIZE = 48;

export enum TileType {
  EMPTY = 0,
  WALL = 1,
  BLOCK = 2,
}

export type GamePhase = 'title' | 'playing' | 'paused' | 'gameover';

export type Direction = 'up' | 'down' | 'left' | 'right';

export type FloorLevel = 0 | 1;
export type PlatformAccessKind = 'bridge';

export type BotPersonalityId = 'guardian' | 'hunter' | 'tactician' | 'opportunist';

export type QualityLevel = 'low' | 'medium' | 'high';

export type WallThemeId = 'stone' | 'ice' | 'volcanic' | 'moss' | 'coral' | 'obsidian' | 'sandstone';

export type MountId = 'beast';

export type PetVariantId = 'amber' | 'crimson' | 'cyan' | 'emerald';

export type PetAbilityId = 'LEAP' | 'RAM' | 'PULSE' | 'SNATCH';

export type PetStatus = 'healthy' | 'injured';

export interface PetState {
  variant: PetVariantId;
  level: 1 | 2 | 3;
  xp: number;
  xpToNext: number;
  status: PetStatus;
  mounted: boolean;
  recoveryTimerMs: number;
  recoveryDurationMs: number;
  x: number;
  y: number;
  dir: Direction;
  walkCycle: number;
  isMoving: boolean;
  hitFlashMs: number;
  invincibleTimerMs: number;
  dangerAlert: boolean;
  abilityFlashMs: number;
  hurtDefeatMs?: number;
  brTransportOnly?: boolean;
  staminaMs?: number;
  maxStaminaMs?: number;
  fleeing?: boolean;
  fleeTimerMs?: number;
  maxFleeTimerMs?: number;
  hp?: number;
  maxHp?: number;
  isFreeRoaming?: boolean;
  wasClaimedBefore?: boolean;
  reclaimCooldownMs?: number;
  formerOwnerId?: string | null;
  emote?: 'happy' | 'free' | 'alert' | 'curious' | null;
  emoteTimerMs?: number;
}

export interface SonarPing {
  floorLevel?: FloorLevel;
  x: number;
  y: number;
  radiusPx: number;
  lifeMs: number;
  maxLifeMs: number;
  color: string;
}

export type CapabilityId = 'KICK' | 'GRAB' | 'THROW';

export type EnemyTypeId = 'ARANA' | 'ESCARABAJO' | 'VOLADOR' | 'DEATH_ECHO';

export type BossTypeId =
  | 'BOSS_ARANA'
  | 'BOSS_HIELO'
  | 'BOSS_VOLCAN'
  | 'BOSS_MUSGO'
  | 'BOSS_CORAL'
  | 'BOSS_OBSIDIANA'
  | 'BOSS_ARENA';

export interface WorldBiomeConfig {
  worldIndex: 1 | 2 | 3 | 4 | 5 | 6 | 7;
  wallTheme: WallThemeId;
  name: string;
  shortLabel: string;
  accentColor: string;
  backdropColor: string;
  backdropGlow: string;
  floorTintCss: string;
  floorTintAlpha: number;
  destructiblePool: readonly number[];
  enemyRoster: readonly EnemyTypeId[];
  bossType: BossTypeId;
  bossName: string;
  bossTitle: string;
  bossDesc: string;
  bossHpBase: number;
}

export type EnemyBehaviorId = 'chaser' | 'patroller' | 'evasive' | 'aggressive';

export type BombVariantId = 'classic' | 'pierce' | 'cryo' | 'cluster' | 'remote';

export type BombStockMap = Record<BombVariantId, number>;

export type PowerupId =
  | 'BOMB_UP'
  | 'FIRE_UP'
  | 'SPEED_UP'
  | 'HEALTH_UP'
  | 'SHIELD_UP'
  | 'KICK'
  | 'GRAB'
  | 'THROW'
  | 'MOUNT_BEAST'
  | 'PET_EGG_AMBER'
  | 'PET_EGG_CRIMSON'
  | 'PET_EGG_CYAN'
  | 'PET_EGG_EMERALD'
  | 'VISION_UP'
  | 'BOMB_PACK_PIERCE'
  | 'BOMB_PACK_CRYO'
  | 'BOMB_PACK_CLUSTER'
  | 'BOMB_PACK_REMOTE';

export interface GridPoint {
  x: number;
  y: number;
}

export type ArenaSurfaceId = 'grass' | 'cobble' | 'slate' | 'limestone';

export interface CastleStaircase {
  gx: number;
  gy: number;
  orientation: 'vertical' | 'horizontal';
  width: number;
  length: number;
}

export interface CastleCourtyardLayout {
  variant: number;
  surfaceTiles: ArenaSurfaceId[][];
  keepBounds: { x: number; y: number; width: number; height: number };
  staircases: CastleStaircase[];
  torchPositions: GridPoint[];
}

export interface PlatformAccessConnection {
  id: string;
  kind: PlatformAccessKind;
  /** Last walkable landing tile inside the main arena. */
  ground: GridPoint;
  /** The single opening through the main arena's eastern wall. */
  groundOpening: GridPoint[];
  /** Three world-space cells in one horizontal row. */
  route: GridPoint[];
  /** The single opening through the secondary board's western wall. */
  platform: GridPoint;
  platformOpening: GridPoint[];
  /** First walkable tile inside the secondary board. */
  platformApproach: GridPoint[];
  direction: Direction;
  /** One cell wide, three cells long. */
  width: number;
  length: number;
  risePx: number;
}

export interface RaisedPlatformLayer {
  tiles: TileType[][];
  surfaceTiles?: ArenaSurfaceId[][];
  bounds: { x: number; y: number; width: number; height: number };
  connections: PlatformAccessConnection[];
  /** Tile-space offset that places this 30x26 area beside the main arena. */
  worldOffset: GridPoint;
  /** Visual deck elevation; both areas remain part of one continuous level. */
  elevationPx: number;
}

export type CameraMode = 'tactical' | 'action';

export type CharacterId = 'classic' | 'ignis' | 'volt' | 'titan';

export type CharacterSkinId = 'original' | 'solar' | 'neon' | 'shadow' | 'emerald';

export type GameModeId = 'roguelike' | 'ffa' | 'teams2v2' | 'coop' | 'survival' | 'battleroyale' | 'ctf4v4' | 'escort4v4' | 'infection' | 'hotpotato';

export type EscortActNumber = 1 | 2 | 3 | 4 | 5;
export type EscortTeamId = 'alpha' | 'beta';
export type EscortPhase = 'playing' | 'act_transition';
export type EscortSwitchStatus = 'locked' | 'activating' | 'active';
export type EscortHaystackStatus = 'intact' | 'burning' | 'destroying' | 'destroyed';

export interface EscortHaystackState {
  id: string;
  label: string;
  gx: number;
  gy: number;
  radiusTiles: number;
  blockedTiles: GridPoint[];
  burnProgress: number; // 0..1
  hp: number;
  maxHp: number;
  status: EscortHaystackStatus;
  destroyAnimMs: number;
  hitFlashMs: number;
  contestedByDefender: boolean;
  escortsNear: number;
  defendersNear: number;
  lastHitByPlayerId?: string | null;
}

export interface EscortCaravanState {
  x: number;
  y: number;
  gx: number;
  gy: number;
  dir: Direction;
  progress: number; // 0..1 along route
  routeIndex: number;
  hp: number;
  maxHp: number;
  wearHits?: number;
  stallTimerMs?: number;
  hitFlashMs: number;
  invulnMs: number;
  speedRatio: number; // 0 = stopped, 0.5 = slow/contested, 1 = full push
  escortCount: number;
  defenderCount: number;
  blockedByBlock: boolean;
  blockedByHaystack?: boolean;
}

export interface EscortSwitchState {
  gx: number;
  gy: number;
  status: EscortSwitchStatus;
  progress: number; // 0..1
  radiusTiles: number;
}

export interface EscortKingState {
  playerId: string;
  playerName: string;
  team: EscortTeamId;
  hp: number;
  maxHp: number;
  alive: boolean;
}

export interface EscortRenderState {
  act: EscortActNumber;
  phase: EscortPhase;
  playerTeam: EscortTeamId;
  caravan: EscortCaravanState | null;
  route: GridPoint[];
  exitTile: GridPoint | null;
  checkpointSwitch: EscortSwitchState | null;
  haystacks?: EscortHaystackState[];
  king: EscortKingState | null;
  transitionTitle: string;
  transitionSubtitle: string;
  transitionTimerMs: number;
  transitionDurationMs: number;
  actElapsedMs?: number;
  kingDiscovered?: boolean;
}

export type CtfClassId = 'runner' | 'artillery' | 'sapper' | 'sentinel' | 'tactician';

export type CtfMapLayoutId = 'auto' | 'lanes' | 'fortress' | 'bridge' | 'labyrinth' | 'arena_blitz';

export type CtfFlagStatus = 'at_base' | 'carried' | 'dropped';

export interface CtfFlagState {
  team: 'alpha' | 'beta';
  baseGx: number;
  baseGy: number;
  gx: number;
  gy: number;
  status: CtfFlagStatus;
  carrierPlayerId: string | null;
  droppedTimerMs: number;
}

export interface CtfRenderState {
  bases: { alpha: GridPoint; beta: GridPoint };
  flags: { alpha: CtfFlagState; beta: CtfFlagState };
}

export type TeamId = 'alpha' | 'beta' | 'none';

export type PlayerControlSlot = 'local1' | 'local2' | 'ai';

export type VisibilityPriority = 'critical' | 'high' | 'normal' | 'player';

export type TempBuffId = 'overdrive' | 'mega_fire' | 'full_visor' | 'temp_shield';

export interface TempBuffState {
  id: TempBuffId;
  label: string;
  color: string;
  remainingMs: number;
  durationMs: number;
}

export type PlayerActionAnimKind = 'kick' | 'grab' | 'throw';

export interface PlayerActionAnimState {
  kind: PlayerActionAnimKind;
  dir: Direction;
  timerMs: number;
  durationMs: number;
}

export interface PlayerState {
  id?: string;
  name?: string;
  characterId?: CharacterId;
  skinId?: CharacterSkinId;
  team?: TeamId;
  controlSlot?: PlayerControlSlot;
  isBot?: boolean;
  livesLeft?: number;
  maxLives?: number;
  score?: number;
  kills?: number;
  deaths?: number;
  isDead?: boolean;
  isDowned?: boolean;
  reviveProgressMs?: number;
  respawnTimerMs?: number;
  ctfClassId?: CtfClassId;
  ctfCaptures?: number;
  ctfReturns?: number;
  isEscortKing?: boolean;
  escortWarScore?: number;
  escortBotRoleLabel?: string;
  spawnCornerIndex?: number;
  eliminationOrder?: number;
  eliminatedAtMs?: number;
  stormDamageAccumMs?: number;
  tempBuffs?: TempBuffState[];
  botCooldownMs?: number;
  botMinecartCooldownMs?: number;
  botMinecartElapsedMs?: number;
  botMinecartBestDist?: number;
  botMinecartStallMs?: number;
  botMinecartRecentTiles?: string[];
  botAmbushHoldMs?: number;
  botAmbushCooldownMs?: number;
  botTurnCommitMs?: number;
  botPersonality?: BotPersonalityId;
  botRecentTiles?: string[];
  botSearchVisitedTiles?: string[];
  botState?: 'searching' | 'engaging' | 'supporting' | 'retreating';
  botLastTileKey?: string;
  botNoProgressMs?: number;
  botLoopRecoveryMs?: number;
  botDangerDelayMs?: number;
  botWasInDanger?: boolean;
  botMountStanceCooldownMs?: number;
  botMountWalkTimerMs?: number;
  botMountSwitchCooldownMs?: number;
  botMountAbilityCooldownMs?: number;
  botObjective?: {
    gx: number;
    gy: number;
    kind: 'rescue' | 'hostile' | 'item' | 'block' | 'support' | 'search' | 'mount';
    objectiveGx: number;
    objectiveGy: number;
  };
  botMemoryGx?: number;
  botMemoryGy?: number;
  botMemoryTtlMs?: number;
  botMemoryKind?: 'hostile' | 'blast';
  x: number;
  y: number;
  width: number;
  height: number;
  floorLevel?: FloorLevel;
  /** Temporary visual rise while traversing the staircase (collision stays tile-based). */
  accessVisualOffsetPx?: number;
  dir: Direction;
  isMoving: boolean;
  walkCycle: number;
  speed: number;
  maxBombs: number;
  bombRange: number;
  health: number;
  maxHealth: number;
  hasShield: boolean;
  mount: MountId | null;
  pet: PetState | null;
  capabilities: CapabilityId[];
  dashEnergy: number;
  maxDashEnergy: number;
  isDashing: boolean;
  dashTimerMs: number;
  isJumping: boolean;
  jumpProgress: number;
  jumpDurationMs: number;
  jumpStartPx: number;
  jumpStartPy: number;
  jumpTargetPx: number;
  jumpTargetPy: number;
  dashGhostTrails: Array<{ x: number; y: number; dir: Direction; alpha: number; ttlMs: number }>;
  isInvincible: boolean;
  invincibleTimerMs: number;
  hitFlashMs: number;
  squashX: number;
  squashY: number;
  carryingBombId: string | null;
  carryingPlayerId?: string | null;
  carriedByPlayerId?: string | null;
  carryPlayerHoldMs?: number;
  thrownPlayerState?: {
    startPx: number;
    startPy: number;
    targetGx: number;
    targetGy: number;
    dir: Direction;
    progress: number;
    durationMs: number;
    maxArcHeight: number;
    throwerId?: string | null;
  } | null;
  stunnedTimerMs?: number;
  actionAnim?: PlayerActionAnimState | null;
  mountTransition?: import('./entityAnims').MountTransitionState | null;
  wallBump?: import('./entityAnims').WallBumpState | null;
  wallBumpLockedDir?: Direction | null;
  wallBumpCooldownMs?: number;
  defeatTimerMs?: number;
  defeatDurationMs?: number;
  skullCurse?: import('./classicMechanics').SkullCurseState | null;
  godMode: boolean;
  visionLevel: number;
  visionAngle: number;
  activeBombVariant?: BombVariantId;
  bombStock?: BombStockMap;
  ridingMinecartId?: string | null;
  snaredTimerMs?: number;
  silencedTimerMs?: number;
  iceSlideDir?: Direction | null;
  crumbleFallTimerMs?: number;
  crumbleSlowTimerMs?: number;
  fogDebuffMs?: number;
  trapPortalCooldownMs?: number;
  trapImmunityMs?: number;
  equippedTrapKind?: PressureTrapKind;
  equippedTrapCharges?: number;
  equippedTrapMaxCharges?: number;
  isInfected?: boolean;
  infectedAtMs?: number;
  infectionOrder?: number;
  knockdownTimerMs?: number;
  knockdownsScored?: number;
  contagionsMade?: number;
  hotPotatoPasses?: number;
  hotPotatoMisses?: number;
  hotPotatoRecoveries?: number;
}

export interface BombEntity {
  id: string;
  owner: 'player' | 'boss' | 'enemy';
  ownerPlayerId?: string;
  ownerTeam?: TeamId;
  variant?: BombVariantId;
  floorLevel?: FloorLevel;
  gx: number;
  gy: number;
  px: number;
  py: number;
  range: number;
  timerMs: number;
  fuseTotalMs: number;
  state: 'IDLE' | 'SLIDING' | 'CARRIED' | 'THROWN';
  vx: number;
  vy: number;
  targetGx?: number;
  targetGy?: number;
  arcProgress?: number;
  arcDurationMs?: number;
  startPx?: number;
  startPy?: number;
  isRubber?: boolean;
  rubberBouncesLeft?: number;
  passThroughOwners: string[];
  maxArcHeight?: number;
  throwDir?: Direction;
  bounceTimerMs?: number;
  bounceDurationMs?: number;
  manualTrigger?: boolean;
  isSubMunition?: boolean;
  chainTriggered?: boolean;
  chainDepth?: number;
  lastTickStage?: number;
  conveyorCarryDir?: Direction | null;
  geyserBoosted?: boolean;
  portalTeleported?: boolean;
  isHotPotato?: boolean;
}

export interface ExplosionCell {
  gx: number;
  gy: number;
  isCenter: boolean;
  dir?: Direction;
  isTip?: boolean;
}

export interface ExplosionEntity {
  id: string;
  owner: 'player' | 'boss' | 'enemy';
  ownerPlayerId?: string;
  ownerTeam?: TeamId;
  variant?: BombVariantId;
  floorLevel?: FloorLevel;
  originPx?: number;
  originPy?: number;
  damage?: number;
  cells: ExplosionCell[];
  timerMs: number;
  durationMs: number;
  hitTargetIds?: Set<string>;
}

export interface ItemPickup {
  id: string;
  floorLevel?: FloorLevel;
  gx: number;
  gy: number;
  powerupId: PowerupId;
  bobPhase: number;
  isSkull?: boolean;
  isCure?: boolean;
  curseId?: import('./classicMechanics').SkullCurseId;
  burnImmuneMs?: number;
}

export interface EnemyEntity {
  id: string;
  floorLevel?: FloorLevel;
  type: EnemyTypeId;
  variantTheme?: WallThemeId;
  behavior: EnemyBehaviorId;
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  dir: Direction;
  speed: number;
  hp: number;
  maxHp: number;
  trailingHp?: number;
  canFly: boolean;
  turnCommitMs: number;
  hitFlashMs: number;
  stunTimerMs: number;
  koTimerMs: number;
  dying: boolean;
  recentTiles: string[];
  walkCycle: number;
  isMiniBoss?: boolean;
  echoBombRange?: number;
  echoMaxBombs?: number;
  ghostTrails?: Array<{ x: number; y: number; dir: Direction; alpha: number; ttlMs: number }>;
  actionCooldownMs?: number;
  enraged?: boolean;
  isJumping?: boolean;
  jumpProgress?: number;
  jumpDurationMs?: number;
  jumpStartPx?: number;
  jumpStartPy?: number;
  jumpTargetPx?: number;
  jumpTargetPy?: number;
  visionAngle?: number;
  canSeePlayer?: boolean;
  alertTimerMs?: number;
  lastKnownPlayerTile?: GridPoint | null;
  isPhasingWall?: boolean;
  snaredTimerMs?: number;
  trapPortalCooldownMs?: number;
}

export type BossAiState = 'stalk' | 'windup' | 'chase' | 'lunge' | 'recover';

export interface BossEntity {
  id: string;
  bossType: BossTypeId;
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  hp: number;
  maxHp: number;
  trailingHp: number;
  phase: 1 | 2 | 3;
  dir: Direction;
  speed: number;
  hitFlashMs: number;
  defeated: boolean;
  koTimerMs: number;
  aiState: BossAiState;
  aiStateTimerMs: number;
  abilityCooldownMs: number;
  summonCount?: number;
  pendingFrostMs?: number;
  walkCycle: number;
  stridePhase: number;
  isMoving: boolean;
  stepDustCooldownMs: number;
  lungeDirX: number;
  lungeDirY: number;
  twitchTimerMs: number;
  twitchAngle: number;
  squashX: number;
  squashY: number;
  patrolTarget: GridPoint | null;
  visionAngle?: number;
  canSeePlayer?: boolean;
  alertTimerMs?: number;
  lastKnownPlayerTile?: GridPoint | null;
  isPhasingWall?: boolean;
}

export interface CollapseBlock {
  gx: number;
  gy: number;
  progress: number;
}

export interface MapCollapseState {
  active: boolean;
  elapsedMs: number;
  timeToCollapseMs: number;
  ringIndex: number;
  ringIntervalMs: number;
  ringTimerMs: number;
  pendingQueue: GridPoint[];
  stepTimerMs: number;
  fallingBlocks: CollapseBlock[];
  announcedWarning: boolean;
}

export interface FloatingText {
  id: number;
  text: string;
  floorLevel?: FloorLevel;
  x: number;
  y: number;
  color: string;
  lifeMs: number;
  maxLifeMs: number;
}

export type TrampolinePhase = 'normal' | 'charging' | 'launching';

export interface TrampolineEntity {
  id: string;
  floorLevel?: FloorLevel;
  gx: number;
  gy: number;
  phase: TrampolinePhase;
  phaseTimerMs: number;
  sparkCooldownMs?: number;
  activeBombId?: string | null;
  chargeTimerMs?: number;
}

export interface ConveyorBelt {
  id: string;
  floorLevel?: FloorLevel;
  gx: number;
  gy: number;
  dir: Direction;
  speedPxPerSec: number;
}

export type PressureTrapKind =
  | 'spikes'
  | 'frost'
  | 'boost'
  | 'crumble_floor'
  | 'push_plate'
  | 'shock_tile'
  | 'gravity_well'
  | 'turntable'
  | 'swap_portal'
  | 'ice_slide'
  | 'fog_emitter'
  | 'turret'
  | 'magnet_field'
  | 'snare_vines'
  | 'decoy_clone'
  | 'silence_field'
  | 'rift_portal'
  | 'spell_mage';

export type PressureTrapPhase = 'armed' | 'warning' | 'triggered' | 'cooldown';

export type SpellMageAnimState =
  | 'idle'
  | 'walk'
  | 'read'
  | 'telegraph'
  | 'cast'
  | 'recoil'
  | 'dying'
  | 'dead';

export interface PressureTrap {
  id: string;
  floorLevel?: FloorLevel;
  gx: number;
  gy: number;
  kind: PressureTrapKind;
  phase: PressureTrapPhase;
  timerMs: number;
  hitEntityIds?: Set<string>;
  dir?: Direction;
  linkedId?: string;
  cycleOffsetMs?: number;
  destroyed?: boolean;
  x?: number;
  y?: number;
  originGx?: number;
  originGy?: number;
  activeState?: boolean;
  ownerPlayerId?: string;
  ownerTeam?: TeamId;
  isPlayerDeployed?: boolean;
  /** Initial spell assigned to a spell_mage board trap (cast randomly nearby). */
  mageSpellKind?: PressureTrapKind;
  /** Parent spell_mage trap ID if this zone was temporarily conjured by a mage. */
  ephemeralFromMageId?: string;
  /** Remaining lifetime in ms for temporary mage-conjured spell zones. */
  ephemeralTtlMs?: number;
  /** When true, monsters ignore this trap/spell and are immune to its effects. */
  mageAlliedToMonsters?: boolean;
  /** Lightweight visual animation state for the Bomberman-style spell mage. */
  mageAnimState?: SpellMageAnimState;
  mageAnimTimerMs?: number;
  mageCastDir?: Direction;
  magePendingTarget?: GridPoint;
  mageDeathTimerMs?: number;
  mageRecoilVariant?: 0 | 1 | 2;
  /** Disguise copied from an enemy bomberman for decoy_clone traps. */
  decoyCharacterId?: CharacterId;
  decoySkinId?: CharacterSkinId;
  decoyTeam?: TeamId;
  decoyName?: string;
  decoyControlSlot?: PlayerControlSlot;
  decoyWalkCycle?: number;
  decoyTurnMs?: number;
  decoyPauseMs?: number;
  decoyIsMoving?: boolean;
}

export interface TrapProjectileEntity {
  id: string;
  floorLevel?: FloorLevel;
  x: number;
  y: number;
  vx: number;
  vy: number;
  ownerTrapId: string;
  lifeMs: number;
}

export type RailKind = 'straight' | 'curve' | 'fork' | 'ramp' | 'aerial' | 'boost';
export type EditorRailKind = 'straight' | 'curve' | 'fork' | 'boost';
export interface CustomRailTile { gx:number; gy:number; kind:EditorRailKind; rotation:0|1|2|3; }

export interface RailSegment {
  gx: number;
  gy: number;
  kind: RailKind;
  connections: readonly Direction[];
  /** Valid one-cell gaps for the cart's airborne collision arc. */
  jumpConnections?: readonly Direction[];
  /** Reciprocal adjacent connections on a user-authored rail piece. */
  linkedConnections?: readonly Direction[];
  elevation: 0 | 1;
  rampDir?: Direction;
}

export interface MinecartEntity {
  id: string;
  floorLevel?: FloorLevel;
  x: number;
  y: number;
  gx: number;
  gy: number;
  width: number;
  height: number;
  dir: Direction;
  speedPxPerSec: number;
  maxSpeedPxPerSec: number;
  elevation: 0 | 1;
  isAirborne: boolean;
  airProgress: number;
  airDurationMs: number;
  airStartPx: number;
  airStartPy: number;
  airTargetPx: number;
  airTargetPy: number;
  maxArcHeight: number;
  pitchRad: number;
  wheelSpin: number;
  riderPlayerId: string | null;
  ridingLockedDir?: Direction | null;
  isBraking: boolean;
  brakeCooldownMs: number;
  dismountLockMs: number;
  hitFlashMs: number;
  sparkCooldownMs: number;
  hp: number;
  maxHp: number;
}

export interface GeneratedMapData {
  width: number;
  height: number;
  seed: string;
  worldIndex: number;
  worldName: string;
  bossType: BossTypeId;
  destructibleVariant: number;
  wallTheme: WallThemeId;
  wallThemes?: (WallThemeId | null)[][];
  floorTheme?: WallThemeId;
  floorThemes?: (WallThemeId | null)[][];
  shape?:
    | 'rect'
    | 'cross'
    | 'octagon'
    | 'diamond'
    | 'lShape'
    | 'tShape'
    | 'uShape'
    | 'ring'
    | 'hourglass'
    | 'twinHalls'
    | 'bastion'
    | 'clover'
    | 'steps';
  tiles: TileType[][];
  voidMask?: boolean[][];
  floorTiles?: (AnyFloorTileKey | null)[][];
  floorRotations?: (0 | 1 | 2 | 3)[][];
  platformOverlays?: (OrthoTileKey | null)[][];
  edgeStairs?: (number | null)[][];
  rails?: CustomRailTile[];
  stables?: StableEstablishment[];
  spawnPoints?: GridPoint[];
  castleLayout?: CastleCourtyardLayout | null;
  platform?: RaisedPlatformLayer | null;
  playerSpawn: GridPoint;
  enemySpawns: Array<{ gx: number; gy: number; type: EnemyTypeId }>;
  itemSpawns: Array<{ gx: number; gy: number; powerupId: PowerupId }>;
  trampolines: Array<{ gx: number; gy: number }>;
}

export interface HudSnapshot {
  phase: GamePhase;
  level: number;
  worldIndex: number;
  worldName: string;
  worldShortLabel: string;
  wallTheme: WallThemeId;
  biomeAccent: string;
  score: number;
  bestScore: number;
  bestLevel: number;
  elapsedMs: number;
  kills: number;
  blocksBroken: number;
  health: number;
  maxHealth: number;
  livesLeft: number;
  maxLives: number;
  hasShield: boolean;
  dashEnergy: number;
  bombsAvailable: number;
  maxBombs: number;
  bombRange: number;
  speed: number;
  baseMaxBombs: number;
  baseBombRange: number;
  baseSpeed: number;
  mount: MountId | null;
  pet: {
    variant: PetVariantId;
    name: string;
    shortName: string;
    role: string;
    abilityName: string;
    abilityDesc: string;
    color: string;
    level: 1 | 2 | 3;
    xp: number;
    xpToNext: number;
    status: PetStatus;
    mounted: boolean;
    recoverySecondsLeft: number;
    recoveryPct: number;
    dangerAlert: boolean;
    brTransportOnly?: boolean;
    fleeing?: boolean;
    staminaPct?: number;
    hp?: number;
    maxHp?: number;
    releaseHoldPct?: number;
  } | null;
  nearbyFreeMount?: {
    variant: PetVariantId;
    name: string;
    color: string;
    level: 1 | 2 | 3;
  } | null;
  canKick: boolean;
  capabilities: CapabilityId[];
  isBossStage: boolean;
  isMiniBossStage: boolean;
  // Collapse HUD indicators are intentionally absent while the future mechanic is disabled.
  boss: {
    bossType: BossTypeId;
    name: string;
    hp: number;
    maxHp: number;
    trailingHp: number;
    phase: 1 | 2 | 3;
  } | null;
  miniBoss: {
    name: string;
    theme: WallThemeId;
    isPlayerEcho?: boolean;
  } | null;
  godMode: boolean;
  quality: QualityLevel;
  carryingBomb: boolean;
  cameraMode: CameraMode;
  visionLevel: number;
  maxVisionLevel: number;
  visionRangeTiles: number;
  visionAngleDeg: number;
  activeBombVariant: BombVariantId;
  bombStock: BombStockMap;
  activeRemoteCount: number;
  equippedTrapKind?: PressureTrapKind;
  equippedTrapCharges?: number;
  equippedTrapMaxCharges?: number;
  gameMode: GameModeId;
  characterId: CharacterId;
  skinId?: CharacterSkinId;
  wave: number;
  bestSurvivalWave?: number;
  waveCountdownMs: number;
  matchTimeLeftMs: number;
  teamScores: { alpha: number; beta: number };
  teamLives: { alpha: number; beta: number };
  tempBuffs: TempBuffState[];
  localP2Enabled: boolean;
  matchPlayers: Array<{
    id: string;
    name: string;
    characterId: CharacterId;
    team: TeamId;
    score: number;
    kills: number;
    lives: number;
    health: number;
    maxHealth: number;
    downed: boolean;
    eliminated: boolean;
    isBot: boolean;
  }>;
  minecart?: {
    speedKmh: number;
    hp: number;
    maxHp: number;
    isAirborne: boolean;
    isBraking: boolean;
    elevation: 0 | 1;
  } | null;
  onRailForMinecartMount?: boolean;
  battleRoyale?: BattleRoyaleHudSnapshot | null;
  ctf?: CtfHudSnapshot | null;
  escort?: EscortHudSnapshot | null;
  infection?: InfectionHudSnapshot | null;
  hotPotato?: HotPotatoHudSnapshot | null;
}

export interface HotPotatoHudSnapshot {
  round: number;
  phase: 'playing' | 'round_break' | 'gameover';
  bombStatus: 'carried' | 'thrown' | 'dropped';
  ownerId: string;
  ownerName: string;
  lastThrowerName: string | null;
  fuseMs: number;
  fuseTotalMs: number;
  fusePct: number;
  localIsOwner: boolean;
  localIsCarrying: boolean;
  localMustRecover: boolean;
  aliveCount: number;
  totalPlayers: number;
  lastBlastOwnerName: string | null;
  lastBlastEliminated: boolean;
  blastRange?: number;
  mapLabel?: string;
}

export interface InfectionHudSnapshot {
  phase: 'searching_box' | 'active' | 'last_survivor' | 'complete';
  survivorsCount: number;
  infectedCount: number;
  totalPlayers: number;
  vegCoveragePct: number;
  vegMaxCoveragePct: number;
  localIsInfected: boolean;
  localIsKnockedDown: boolean;
  localKnockdownPct: number;
  localStealth: 'exposed' | 'rustling' | 'hidden';
  localInBush: boolean;
  patientZeroName: string | null;
  totalKnockdowns: number;
  totalContagions: number;
  cureRevealed?: boolean;
  cureCollected?: boolean;
}

export interface EscortHudSnapshot {
  act: EscortActNumber;
  actTitle: string;
  actObjectiveLabel: string;
  phase: EscortPhase;
  playerTeam: EscortTeamId;
  playerClassId: CtfClassId;
  playerRoleLabel?: string;
  actTimeLeftSec: number;
  respawnTimerMs: number;
  caravan: {
    progressPct: number;
    escortCount: number;
    defenderCount: number;
    statusLabel: string;
    blockedByBlock: boolean;
    blockedByHaystack?: boolean;
    stalled?: boolean;
  } | null;
  checkpointSwitch: {
    status: EscortSwitchStatus;
    progressPct: number;
  } | null;
  haystacks?: Array<{
    id: string;
    label: string;
    status: EscortHaystackStatus;
    burnPct: number;
    defendersNear: number;
    contested: boolean;
  }>;
  grabThrowEnabled?: boolean;
  act4Scores?: { alpha: number; beta: number };
  king: {
    playerId: string;
    playerName: string;
    team: EscortTeamId;
    hp: number;
    maxHp: number;
    alive: boolean;
    isLocalPlayer: boolean;
  } | null;
  transitionTitle?: string;
  transitionSubtitle?: string;
}

export interface CtfHudSnapshot {
  targetCaptures: number;
  captures: { alpha: number; beta: number };
  flags: {
    alpha: { status: CtfFlagStatus; carrierName: string | null; gx: number; gy: number; autoReturnSec: number };
    beta: { status: CtfFlagStatus; carrierName: string | null; gx: number; gy: number; autoReturnSec: number };
  };
  playerClassId: CtfClassId;
  respawnTimerMs: number;
  playerCarryingFlag: boolean;
  mapLabel?: string;
}

export type BrEventKind =
  | 'meteor_shower'
  | 'golden_chest'
  | 'bomb_frenzy'
  | 'dense_fog'
  | 'supply_rain';

export interface BrKillFeedSnapshot {
  id: number;
  attacker: string;
  victim: string;
  cause: 'bomb' | 'storm' | 'meteor' | 'collapse' | 'other';
  remainingMs: number;
  isLocalVictim?: boolean;
  isLocalAttacker?: boolean;
}

export interface BattleRoyaleHudSnapshot {
  aliveCount: number;
  totalCount: number;
  stormPhase: number;
  maxStormPhases: number;
  stormState: 'waiting' | 'shrinking' | 'collapsed';
  stormTimerSec: number;
  stormProgressPct?: number;
  inStorm: boolean;
  collapseActive: boolean;
  activeEvent: {
    kind: BrEventKind;
    label: string;
    detail: string;
    remainingSec: number;
    color: string;
  } | null;
  nextAirdropSec: number;
  killFeed: BrKillFeedSnapshot[];
  spectator: {
    active: boolean;
    targetId: string | null;
    targetName: string;
    targetCharacterId: CharacterId;
    targetKills: number;
    targetHealth: number;
    targetMaxHealth: number;
    localRank: number;
    eliminatedBy: string;
  } | null;
  compass?: {
    angleDeg: number;
    distanceTiles: number;
    insideSafe: boolean;
    nearEdge: boolean;
  };
  localStealth?: 'exposed' | 'rustling' | 'hidden';
  startCountdownSec: number;
}

export interface MatchStanding {
  id: string;
  name: string;
  characterId: CharacterId;
  skinId?: CharacterSkinId;
  team: TeamId;
  score: number;
  kills: number;
  deaths: number;
  rank: number;
  survivedMs?: number;
  eliminated?: boolean;
  ctfClassId?: CtfClassId;
  ctfCaptures?: number;
  ctfReturns?: number;
  isKing?: boolean;
  escortWarScore?: number;
  isInfected?: boolean;
  infectionOrder?: number;
  knockdownsScored?: number;
  contagionsMade?: number;
  hotPotatoPasses?: number;
  hotPotatoMisses?: number;
  hotPotatoRecoveries?: number;
}

export type MatchSessionKind = 'adventure' | 'custom_map' | 'editor_test' | 'survival' | 'pvp' | 'battleroyale' | 'ctf' | 'escort' | 'infection' | 'hotpotato';

export interface GameSummary {
  score: number;
  bestScore: number;
  level: number;
  bestLevel: number;
  elapsedMs: number;
  runTimeFormatted: string;
  kills: number;
  causeOfDeath: string;
  victory: boolean;
  gameMode?: GameModeId;
  sessionKind?: MatchSessionKind;
  isCustomMap?: boolean;
  mapLabel?: string;
  characterId?: CharacterId;
  skinId?: CharacterSkinId;
  wave?: number;
  bestSurvivalWave?: number;
  winnerLabel?: string;
  standings?: MatchStanding[];
  placement?: number;
  totalPlayers?: number;
  supplyDropsOpened?: number;
  eventsSurvived?: number;
  ctfCaptures?: { alpha: number; beta: number };
  ctfTargetCaptures?: number;
  escortActReached?: EscortActNumber;
  escortKingName?: string;
  escortKingTeam?: EscortTeamId;
  escortPlayerTeam?: EscortTeamId;
  patientZeroName?: string;
  lastSurvivorName?: string;
  infectionTotalKnockdowns?: number;
  infectionVegCoveragePct?: number;
  infectionCuredByName?: string;
  hotPotatoRounds?: number;
  hotPotatoTotalPasses?: number;
  hotPotatoTotalMisses?: number;
}
