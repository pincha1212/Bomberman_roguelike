export const TILE_SIZE = 48;

export enum TileType {
  EMPTY = 0,
  WALL = 1,
  BLOCK = 2,
}

export type GamePhase = 'title' | 'playing' | 'paused' | 'gameover';

export type Direction = 'up' | 'down' | 'left' | 'right';

export type QualityLevel = 'low' | 'medium' | 'high';

export type WallThemeId = 'stone' | 'ice' | 'volcanic' | 'moss' | 'coral';

export type MountId = 'beast';

export type CapabilityId = 'KICK' | 'GRAB' | 'THROW';

export type EnemyTypeId = 'ARANA' | 'ESCARABAJO' | 'VOLADOR' | 'DEATH_ECHO';

export type BossTypeId =
  | 'BOSS_ARANA'
  | 'BOSS_HIELO'
  | 'BOSS_VOLCAN'
  | 'BOSS_MUSGO'
  | 'BOSS_CORAL';

export interface WorldBiomeConfig {
  worldIndex: 1 | 2 | 3 | 4 | 5;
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

export type PowerupId =
  | 'BOMB_UP'
  | 'FIRE_UP'
  | 'SPEED_UP'
  | 'HEALTH_UP'
  | 'SHIELD_UP'
  | 'KICK'
  | 'GRAB'
  | 'THROW'
  | 'MOUNT_BEAST';

export interface GridPoint {
  x: number;
  y: number;
}

export type CameraMode = 'tactical' | 'action';

export interface PlayerState {
  x: number;
  y: number;
  width: number;
  height: number;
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
  godMode: boolean;
}

export interface BombEntity {
  id: string;
  owner: 'player' | 'boss' | 'enemy';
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
  passThroughOwners: string[];
  maxArcHeight?: number;
}

export interface ExplosionCell {
  gx: number;
  gy: number;
  isCenter: boolean;
  dir?: Direction;
}

export interface ExplosionEntity {
  id: string;
  owner: 'player' | 'boss' | 'enemy';
  cells: ExplosionCell[];
  timerMs: number;
  durationMs: number;
  hitTargetIds?: Set<string>;
}

export interface ItemPickup {
  id: string;
  gx: number;
  gy: number;
  powerupId: PowerupId;
  bobPhase: number;
}

export interface EnemyEntity {
  id: string;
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
  canFly: boolean;
  turnCommitMs: number;
  hitFlashMs: number;
  stunTimerMs: number;
  koTimerMs: number;
  dying: boolean;
  recentTiles: string[];
  actionCooldownMs?: number;
  enraged?: boolean;
  isJumping?: boolean;
  jumpProgress?: number;
  jumpDurationMs?: number;
  jumpStartPx?: number;
  jumpStartPy?: number;
  jumpTargetPx?: number;
  jumpTargetPy?: number;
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
  x: number;
  y: number;
  color: string;
  lifeMs: number;
  maxLifeMs: number;
}

export type TrampolinePhase = 'normal' | 'charging' | 'launching';

export interface TrampolineEntity {
  id: string;
  gx: number;
  gy: number;
  phase: TrampolinePhase;
  phaseTimerMs: number;
  sparkCooldownMs?: number;
  activeBombId?: string | null;
  chargeTimerMs?: number;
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
  tiles: TileType[][];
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
  canKick: boolean;
  capabilities: CapabilityId[];
  isBossStage: boolean;
  collapseSecondsLeft: number;
  collapseActive: boolean;
  boss: {
    bossType: BossTypeId;
    name: string;
    hp: number;
    maxHp: number;
    trailingHp: number;
    phase: 1 | 2 | 3;
  } | null;
  godMode: boolean;
  quality: QualityLevel;
  carryingBomb: boolean;
  cameraMode: CameraMode;
}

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
}
