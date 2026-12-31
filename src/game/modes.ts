import {
  BombEntity,
  CharacterId,
  CharacterSkinId,
  GameModeId,
  GridPoint,
  MatchSessionKind,
  MatchStanding,
  PlayerState,
  PowerupId,
  TeamId,
  TempBuffId,
  TileType,
} from './types';

export interface GameModeDef {
  id: GameModeId;
  name: string;
  shortLabel: string;
  tagline: string;
  description: string;
  accentColor: string;
  maxPlayers: number;
  hasTeams: boolean;
  friendlyFire: boolean;
  sharedVision: boolean;
  sharedPowerups: boolean;
  hasEnemies: boolean;
  hasWaves: boolean;
  usesDownedRevive: boolean;
  matchDurationMs: number; // 0 = endless / progression
  suddenDeathMs: number; // 0 = standard level collapse
  startingLives: number;
  p2Allowed: boolean;
  p2RoleLabel: string;
}

export const GAME_MODE_ORDER: readonly GameModeId[] = [
  'roguelike',
  'coop',
  'ffa',
  'teams2v2',
  'ctf4v4',
  'escort4v4',
  'battleroyale',
  'infection',
  'hotpotato',
  'survival',
] as const;

export const GAME_MODE_DEFS: Record<GameModeId, GameModeDef> = {
  roguelike: {
    id: 'roguelike',
    name: 'Aventura Individual',
    shortLabel: 'INDIVIDUAL',
    tagline: 'Solo 1P · 7 Biomas + Jefes',
    description: 'Explorá los 7 biomas por tu cuenta, rescatá mascotas y derrotá a cada jefe con 3 vidas.',
    accentColor: '#fbbf24',
    maxPlayers: 1,
    hasTeams: false,
    friendlyFire: false,
    sharedVision: false,
    sharedPowerups: false,
    hasEnemies: true,
    hasWaves: false,
    usesDownedRevive: false,
    matchDurationMs: 0,
    suddenDeathMs: 0,
    startingLives: 3,
    p2Allowed: false,
    p2RoleLabel: '',
  },
  coop: {
    id: 'coop',
    name: 'Cooperativo Aventura',
    shortLabel: 'CO-OP',
    tagline: 'Escuadrón 4P · Revivir aliados',
    description: 'Hasta 4 Bombers unidos contra enemigos y jefes más duros. Acercate a aliados caídos para revivirlos.',
    accentColor: '#34d399',
    maxPlayers: 4,
    hasTeams: true,
    friendlyFire: false,
    sharedVision: true,
    sharedPowerups: true,
    hasEnemies: true,
    hasWaves: false,
    usesDownedRevive: true,
    matchDurationMs: 0,
    suddenDeathMs: 0,
    startingLives: 3,
    p2Allowed: true,
    p2RoleLabel: 'J1 + J2 en el mismo equipo',
  },
  ffa: {
    id: 'ffa',
    name: 'Todos contra Todos',
    shortLabel: 'FFA 4P',
    tagline: '4 Bombers · 2:00 · 3 vidas',
    description: 'Cada jugador compite solo con visión propia. +100 pts por baja, -25 pts por autodaño y muerte súbita al final.',
    accentColor: '#fb7185',
    maxPlayers: 4,
    hasTeams: false,
    friendlyFire: true,
    sharedVision: false,
    sharedPowerups: false,
    hasEnemies: false,
    hasWaves: false,
    usesDownedRevive: false,
    matchDurationMs: 120_000,
    suddenDeathMs: 28_000,
    startingLives: 3,
    p2Allowed: true,
    p2RoleLabel: 'J1 vs J2 vs 2 Bots',
  },
  teams2v2: {
    id: 'teams2v2',
    name: 'Batallas 2 vs 2',
    shortLabel: '2 vs 2',
    tagline: 'Equipo Azul vs Rojo · 2:30',
    description: 'Duelo por equipos con visión y mejoras compartidas dentro del bando, fuego amigo desactivado y puntuación grupal.',
    accentColor: '#38bdf8',
    maxPlayers: 4,
    hasTeams: true,
    friendlyFire: false,
    sharedVision: true,
    sharedPowerups: true,
    hasEnemies: false,
    hasWaves: false,
    usesDownedRevive: false,
    matchDurationMs: 150_000,
    suddenDeathMs: 28_000,
    startingLives: 3,
    p2Allowed: true,
    p2RoleLabel: 'J1 (Azul) vs J2 (Rojo)',
  },
  survival: {
    id: 'survival',
    name: 'Supervivencia',
    shortLabel: 'OLEADAS',
    tagline: 'Escuadrón 4P · Oleadas + Jefes',
    description: 'Resistan oleadas crecientes con suministros, mejoras temporales y un Jefe de Bioma cada 5 oleadas.',
    accentColor: '#c084fc',
    maxPlayers: 4,
    hasTeams: true,
    friendlyFire: false,
    sharedVision: true,
    sharedPowerups: true,
    hasEnemies: true,
    hasWaves: true,
    usesDownedRevive: false,
    matchDurationMs: 0,
    suddenDeathMs: 0,
    startingLives: 3,
    p2Allowed: false,
    p2RoleLabel: '',
  },
  battleroyale: {
    id: 'battleroyale',
    name: 'Battle Royale',
    shortLabel: 'ROYALE 8P',
    tagline: '8 Bombers · Tormenta + Airdrops',
    description: '8 Bombers en arena compacta. Sobreviví a la tormenta por fases, eventos dinámicos y el colapso final en espiral.',
    accentColor: '#e879f9',
    maxPlayers: 8,
    hasTeams: false,
    friendlyFire: true,
    sharedVision: false,
    sharedPowerups: false,
    hasEnemies: false,
    hasWaves: false,
    usesDownedRevive: false,
    matchDurationMs: 0,
    suddenDeathMs: 28_000,
    startingLives: 1,
    p2Allowed: false,
    p2RoleLabel: '',
  },
  ctf4v4: {
    id: 'ctf4v4',
    name: 'Captura la Bandera 4v4',
    shortLabel: 'CTF 4v4',
    tagline: '4 vs 4 · Clases · Sin Power-ups',
    description: 'Dos bases enfrentadas en mapa simétrico. Elegí una clase con ventajas y desventajas, robá la bandera rival y capturala en tu base. Reaparición infinita.',
    accentColor: '#38bdf8',
    maxPlayers: 8,
    hasTeams: true,
    friendlyFire: false,
    sharedVision: true,
    sharedPowerups: false,
    hasEnemies: false,
    hasWaves: false,
    usesDownedRevive: false,
    matchDurationMs: 0,
    suddenDeathMs: 0,
    startingLives: 99,
    p2Allowed: false,
    p2RoleLabel: '',
  },
  escort4v4: {
    id: 'escort4v4',
    name: 'Escolta 4v4 · 5 Actos',
    shortLabel: 'ESCOLTA',
    tagline: '5 Actos · Caravana · El Rey',
    description: 'Guerra 4v4 en hasta 5 actos. Escoltá o frená la caravana indestructible, luchá la batalla campal en el Acto IV y, si caen los defensores, enfrentá al Rey Minero en el Acto V.',
    accentColor: '#f59e0b',
    maxPlayers: 8,
    hasTeams: true,
    friendlyFire: false,
    sharedVision: true,
    sharedPowerups: false,
    hasEnemies: false,
    hasWaves: false,
    usesDownedRevive: false,
    matchDurationMs: 0,
    suddenDeathMs: 0,
    startingLives: 99,
    p2Allowed: false,
    p2RoleLabel: '',
  },
  infection: {
    id: 'infection',
    name: 'Infección FFA 8P',
    shortLabel: 'INFECCIÓN',
    tagline: '8 Bombers · Caja Infectada + Cura · Ritmo táctico',
    description: 'Mapa verde con visor propio. Una caja oculta desata la plaga; al infectarse el primero, la cura se oculta en otro bloque. Moverse en vegetación alerta cada 3s; quieto sos invisible.',
    accentColor: '#a3e635',
    maxPlayers: 8,
    hasTeams: false,
    friendlyFire: false,
    sharedVision: false,
    sharedPowerups: false,
    hasEnemies: false,
    hasWaves: false,
    usesDownedRevive: false,
    matchDurationMs: 0,
    suddenDeathMs: 0,
    startingLives: 1,
    p2Allowed: false,
    p2RoleLabel: '',
  },
  hotpotato: {
    id: 'hotpotato',
    name: 'Papa Caliente',
    shortLabel: 'PAPA CALIENTE',
    tagline: '4 Bombers · Tiros infinitos · Mecha por ronda',
    description: 'El portador lanza papas infinitas sin habilidades de impulso; quienes escapan sí conservan su dash. La mecha corre sin pausas aunque cambie de portador y se reinicia en cada nueva ronda.',
    accentColor: '#fb923c',
    maxPlayers: 4,
    hasTeams: false,
    friendlyFire: true,
    sharedVision: false,
    sharedPowerups: false,
    hasEnemies: false,
    hasWaves: false,
    usesDownedRevive: false,
    matchDurationMs: 0,
    suddenDeathMs: 0,
    startingLives: 1,
    p2Allowed: true,
    p2RoleLabel: 'J1 vs J2 vs 2 Bots',
  },
};

export function getGameModeDef(mode?: GameModeId | null): GameModeDef {
  if (mode && mode in GAME_MODE_DEFS) {
    return GAME_MODE_DEFS[mode];
  }
  return GAME_MODE_DEFS.roguelike;
}

export interface ModeVitalitySpec {
  health: number;
  maxHealth: number;
  startingLives: number;
  maxLives: number;
  usesDownedRevive: boolean;
}

/**
 * Single source of truth for player vitality across all game modes.
 * Every Bomberman takes 1 hit per life so total hits before elimination strictly equal startingLives.
 */
export function resolveModeVitality(
  mode: GameModeId,
  rulesetStartingLives?: number
): ModeVitalitySpec {
  const def = getGameModeDef(mode);
  if (mode === 'ctf4v4' || mode === 'escort4v4') {
    return {
      health: 1,
      maxHealth: 1,
      startingLives: 99,
      maxLives: 99,
      usesDownedRevive: false,
    };
  }
  if (mode === 'battleroyale' || mode === 'infection') {
    return {
      health: 1,
      maxHealth: 1,
      startingLives: 1,
      maxLives: 1,
      usesDownedRevive: false,
    };
  }
  if (mode === 'hotpotato') {
    return {
      health: 1,
      maxHealth: 1,
      startingLives: 2,
      maxLives: 2,
      usesDownedRevive: false,
    };
  }
  const supportsCustomLives = mode === 'ffa' || mode === 'teams2v2';
  const lives =
    supportsCustomLives && typeof rulesetStartingLives === 'number' && Number.isFinite(rulesetStartingLives)
      ? Math.max(1, Math.min(5, Math.round(rulesetStartingLives)))
      : def.startingLives;
  return {
    health: 1,
    maxHealth: 1,
    startingLives: lives,
    maxLives: lives,
    usesDownedRevive: def.usesDownedRevive,
  };
}

export interface ModeSessionPolicy {
  sessionKind: MatchSessionKind;
  canProgressLevels: boolean;
  savesCampaignProgress: boolean;
  updatesCampaignRecords: boolean;
  spawnsDeathEcho: boolean;
  endsOnObjectiveClear: boolean;
  endsOnTimer: boolean;
  endsOnElimination: boolean;
  submitsToGlobalLeaderboard: boolean;
}

export function resolveMatchSessionPolicy(params: {
  gameMode: GameModeId;
  isCustomMap: boolean;
  isEditorTest: boolean;
}): ModeSessionPolicy {
  const { gameMode, isCustomMap, isEditorTest } = params;
  const isPvp = gameMode === 'ffa' || gameMode === 'teams2v2';
  const isSurvival = gameMode === 'survival';
  const isAdventureMode = gameMode === 'roguelike' || gameMode === 'coop';

  if (isEditorTest) {
    return {
      sessionKind: 'editor_test',
      canProgressLevels: false,
      savesCampaignProgress: false,
      updatesCampaignRecords: false,
      spawnsDeathEcho: false,
      endsOnObjectiveClear: isAdventureMode,
      endsOnTimer: isPvp,
      endsOnElimination: true,
      submitsToGlobalLeaderboard: false,
    };
  }

  if (isCustomMap) {
    return {
      sessionKind: 'custom_map',
      canProgressLevels: false,
      savesCampaignProgress: false,
      updatesCampaignRecords: false,
      spawnsDeathEcho: false,
      endsOnObjectiveClear: isAdventureMode,
      endsOnTimer: isPvp,
      endsOnElimination: true,
      submitsToGlobalLeaderboard: false,
    };
  }

  if (isSurvival) {
    return {
      sessionKind: 'survival',
      canProgressLevels: false,
      savesCampaignProgress: false,
      updatesCampaignRecords: false,
      spawnsDeathEcho: false,
      endsOnObjectiveClear: false,
      endsOnTimer: false,
      endsOnElimination: true,
      submitsToGlobalLeaderboard: true,
    };
  }

  if (gameMode === 'battleroyale') {
    return {
      sessionKind: 'battleroyale',
      canProgressLevels: false,
      savesCampaignProgress: false,
      updatesCampaignRecords: false,
      spawnsDeathEcho: false,
      endsOnObjectiveClear: false,
      endsOnTimer: false,
      endsOnElimination: true,
      submitsToGlobalLeaderboard: true,
    };
  }

  if (gameMode === 'ctf4v4') {
    return {
      sessionKind: 'ctf',
      canProgressLevels: false,
      savesCampaignProgress: false,
      updatesCampaignRecords: false,
      spawnsDeathEcho: false,
      endsOnObjectiveClear: false,
      endsOnTimer: false,
      endsOnElimination: false,
      submitsToGlobalLeaderboard: true,
    };
  }

  if (gameMode === 'escort4v4') {
    return {
      sessionKind: 'escort',
      canProgressLevels: false,
      savesCampaignProgress: false,
      updatesCampaignRecords: false,
      spawnsDeathEcho: false,
      endsOnObjectiveClear: false,
      endsOnTimer: false,
      endsOnElimination: false,
      submitsToGlobalLeaderboard: true,
    };
  }

  if (gameMode === 'infection') {
    return {
      sessionKind: 'infection',
      canProgressLevels: false,
      savesCampaignProgress: false,
      updatesCampaignRecords: false,
      spawnsDeathEcho: false,
      endsOnObjectiveClear: false,
      endsOnTimer: false,
      endsOnElimination: false,
      submitsToGlobalLeaderboard: false,
    };
  }

  if (gameMode === 'hotpotato') {
    return {
      sessionKind: 'hotpotato',
      canProgressLevels: false,
      savesCampaignProgress: false,
      updatesCampaignRecords: false,
      spawnsDeathEcho: false,
      endsOnObjectiveClear: false,
      endsOnTimer: false,
      endsOnElimination: true,
      submitsToGlobalLeaderboard: false,
    };
  }

  if (isPvp) {
    return {
      sessionKind: 'pvp',
      canProgressLevels: false,
      savesCampaignProgress: false,
      updatesCampaignRecords: false,
      spawnsDeathEcho: false,
      endsOnObjectiveClear: false,
      endsOnTimer: true,
      endsOnElimination: true,
      submitsToGlobalLeaderboard: true,
    };
  }

  return {
    sessionKind: 'adventure',
    canProgressLevels: true,
    savesCampaignProgress: gameMode === 'roguelike',
    updatesCampaignRecords: true,
    spawnsDeathEcho: gameMode === 'roguelike',
    endsOnObjectiveClear: true,
    endsOnTimer: false,
    endsOnElimination: true,
    submitsToGlobalLeaderboard: true,
  };
}

export type ObjectiveClearAction = 'none' | 'advance_level' | 'finish_victory';

export function evaluateObjectiveClearOutcome(params: {
  policy: ModeSessionPolicy;
  initialObjectiveCount: number;
  aliveEnemies: number;
  bossAlive: boolean;
  stageClearTimerMs: number;
}): ObjectiveClearAction {
  if (!params.policy.endsOnObjectiveClear || params.stageClearTimerMs > 0) {
    return 'none';
  }
  if (params.aliveEnemies > 0 || params.bossAlive) {
    return 'none';
  }
  if (params.policy.canProgressLevels) {
    return 'advance_level';
  }
  // Standalone custom maps or editor tests with no spawned enemies stay playable
  // until the player leaves or restarts instead of ending immediately on frame 1.
  return params.initialObjectiveCount > 0 ? 'finish_victory' : 'none';
}

export function shouldClearCampaignSaveOnFinish(policy: ModeSessionPolicy): boolean {
  return policy.savesCampaignProgress;
}

export type MatchRulesetPresetId = 'standard' | 'blitz' | 'chaos' | 'tank' | 'duel' | 'custom';

export interface MatchRulesetConfig {
  presetId: MatchRulesetPresetId;
  matchDurationSec: number; // 0 = sin límite de tiempo
  startingLives: number; // 1..5
  suddenDeathEnabled: boolean;
  friendlyFire: boolean;
  startingBombs: number; // 1..5
  startingRange: number; // 1..6
  startingSpeedMult: number; // 0.85..1.4
  powerupDropRate: number; // 0..0.9
  skullsEnabled?: boolean;
  itemBurnEnabled?: boolean;
  rubberBombsEnabled?: boolean;
  lineBombEnabled?: boolean;
}

export const MATCH_RULESET_STORAGE_KEY = 'bombermanMatchRulesetV1';

export const MATCH_RULESET_PRESETS: Record<
  Exclude<MatchRulesetPresetId, 'custom'>,
  { label: string; hint: string; config: MatchRulesetConfig }
> = {
  standard: {
    label: 'Estándar',
    hint: 'Reglas equilibradas del modo',
    config: {
      presetId: 'standard',
      matchDurationSec: 120,
      startingLives: 3,
      suddenDeathEnabled: true,
      friendlyFire: false,
      startingBombs: 1,
      startingRange: 2,
      startingSpeedMult: 1,
      powerupDropRate: 0.36,
      skullsEnabled: true,
      itemBurnEnabled: true,
      rubberBombsEnabled: false,
      lineBombEnabled: true,
    },
  },
  blitz: {
    label: 'Blitz 60s',
    hint: 'Rápido, +bombas y +alcance',
    config: {
      presetId: 'blitz',
      matchDurationSec: 60,
      startingLives: 2,
      suddenDeathEnabled: true,
      friendlyFire: true,
      startingBombs: 3,
      startingRange: 3,
      startingSpeedMult: 1.18,
      powerupDropRate: 0.6,
      skullsEnabled: true,
      itemBurnEnabled: true,
      rubberBombsEnabled: false,
      lineBombEnabled: true,
    },
  },
  chaos: {
    label: 'Caos Máx',
    hint: 'Lluvia de mejoras y fuego amigo',
    config: {
      presetId: 'chaos',
      matchDurationSec: 150,
      startingLives: 3,
      suddenDeathEnabled: true,
      friendlyFire: true,
      startingBombs: 4,
      startingRange: 5,
      startingSpeedMult: 1.28,
      powerupDropRate: 0.85,
      skullsEnabled: true,
      itemBurnEnabled: true,
      rubberBombsEnabled: false,
      lineBombEnabled: true,
    },
  },
  tank: {
    label: 'Súper Vida',
    hint: '5 vidas y partida larga',
    config: {
      presetId: 'tank',
      matchDurationSec: 240,
      startingLives: 5,
      suddenDeathEnabled: false,
      friendlyFire: false,
      startingBombs: 2,
      startingRange: 2,
      startingSpeedMult: 1,
      powerupDropRate: 0.45,
      skullsEnabled: false,
      itemBurnEnabled: false,
      rubberBombsEnabled: false,
      lineBombEnabled: true,
    },
  },
  duel: {
    label: '1 Vida',
    hint: 'Alta tensión, sin errores',
    config: {
      presetId: 'duel',
      matchDurationSec: 90,
      startingLives: 1,
      suddenDeathEnabled: true,
      friendlyFire: true,
      startingBombs: 2,
      startingRange: 3,
      startingSpeedMult: 1.1,
      powerupDropRate: 0.3,
      skullsEnabled: true,
      itemBurnEnabled: true,
      rubberBombsEnabled: false,
      lineBombEnabled: true,
    },
  },
};

export const MATCH_RULESET_PRESET_ORDER: readonly Exclude<MatchRulesetPresetId, 'custom'>[] = [
  'standard',
  'blitz',
  'chaos',
  'tank',
  'duel',
] as const;

export function getDefaultRulesetForMode(mode: GameModeId): MatchRulesetConfig {
  const def = getGameModeDef(mode);
  return {
    ...MATCH_RULESET_PRESETS.standard.config,
    matchDurationSec: def.matchDurationMs > 0 ? Math.round(def.matchDurationMs / 1000) : 120,
    startingLives: def.startingLives,
    friendlyFire: def.friendlyFire,
    suddenDeathEnabled: def.suddenDeathMs > 0,
  };
}

export function normalizeMatchRuleset(value: unknown): MatchRulesetConfig | undefined {
  if (!value || typeof value !== 'object') return undefined;
  const r = value as Partial<MatchRulesetConfig>;
  const validPresets: MatchRulesetPresetId[] = ['standard', 'blitz', 'chaos', 'tank', 'duel', 'custom'];
  const presetId: MatchRulesetPresetId =
    r.presetId && validPresets.includes(r.presetId) ? r.presetId : 'custom';

  const clampInt = (n: unknown, min: number, max: number, fallback: number): number =>
    typeof n === 'number' && Number.isFinite(n) ? Math.max(min, Math.min(max, Math.round(n))) : fallback;
  const clampFloat = (n: unknown, min: number, max: number, fallback: number): number =>
    typeof n === 'number' && Number.isFinite(n) ? Math.max(min, Math.min(max, +n.toFixed(2))) : fallback;

  return {
    presetId,
    matchDurationSec:
      typeof r.matchDurationSec === 'number' && r.matchDurationSec === 0
        ? 0
        : clampInt(r.matchDurationSec, 30, 600, 120),
    startingLives: clampInt(r.startingLives, 1, 5, 3),
    suddenDeathEnabled: typeof r.suddenDeathEnabled === 'boolean' ? r.suddenDeathEnabled : true,
    friendlyFire: typeof r.friendlyFire === 'boolean' ? r.friendlyFire : false,
    startingBombs: clampInt(r.startingBombs, 1, 5, 1),
    startingRange: clampInt(r.startingRange, 1, 6, 2),
    startingSpeedMult: clampFloat(r.startingSpeedMult, 0.85, 1.4, 1),
    powerupDropRate: clampFloat(r.powerupDropRate, 0, 0.9, 0.36),
    skullsEnabled: typeof r.skullsEnabled === 'boolean' ? r.skullsEnabled : true,
    itemBurnEnabled: typeof r.itemBurnEnabled === 'boolean' ? r.itemBurnEnabled : true,
    rubberBombsEnabled: typeof r.rubberBombsEnabled === 'boolean' ? r.rubberBombsEnabled : false,
    lineBombEnabled: typeof r.lineBombEnabled === 'boolean' ? r.lineBombEnabled : true,
  };
}

export function loadSavedMatchRuleset(mode: GameModeId = 'ffa'): MatchRulesetConfig {
  try {
    const raw = localStorage.getItem(MATCH_RULESET_STORAGE_KEY);
    if (!raw) return getDefaultRulesetForMode(mode);
    const parsed = normalizeMatchRuleset(JSON.parse(raw));
    return parsed ?? getDefaultRulesetForMode(mode);
  } catch {
    return getDefaultRulesetForMode(mode);
  }
}

export function saveMatchRuleset(ruleset: MatchRulesetConfig): void {
  try {
    localStorage.setItem(MATCH_RULESET_STORAGE_KEY, JSON.stringify(ruleset));
  } catch {
    // ignore storage errors
  }
}

/** A player remains eligible only while still alive; remaining lives never trigger a respawn. */
export function isPlayerStillInMatch(player: Pick<PlayerState, 'isDead' | 'livesLeft'>): boolean {
  return !player.isDead;
}

/** A squad is definitively defeated only after every member has no remaining life. */
export function isSquadDefeated(
  players: ReadonlyArray<Pick<PlayerState, 'isDead' | 'livesLeft'>>
): boolean {
  return !players.some(isPlayerStillInMatch);
}

/** Co-op uses a downed/revive state instead of consuming individual lives. */
export function isCoopSquadDefeated(
  players: ReadonlyArray<Pick<PlayerState, 'isDead' | 'isDowned'>>
): boolean {
  return !players.some((player) => !player.isDead && !player.isDowned);
}

export function getCornerSpawnPoints(width: number, height: number): GridPoint[] {
  return [
    { x: 1, y: 1 },
    { x: width - 2, y: 1 },
    { x: 1, y: height - 2 },
    { x: width - 2, y: height - 2 },
  ];
}

export function getSquadSpawnPoints(playerSpawn: GridPoint, width: number, height: number): GridPoint[] {
  const sx = playerSpawn.x;
  const sy = playerSpawn.y;
  return [
    { x: sx, y: sy },
    { x: Math.min(width - 2, sx + 1), y: sy },
    { x: sx, y: Math.min(height - 2, sy + 1) },
    { x: Math.min(width - 2, sx + 1), y: Math.min(height - 2, sy + 1) },
  ];
}

/**
 * Ensures every active corner spawn has an open 3-tile L-corridor so no bomber
 * starts boxed-in by destructible blocks.
 */
export function carveSafeSpawnCorners(tiles: TileType[][], playerCount: number): GridPoint[] {
  const height = tiles.length;
  const width = tiles[0]?.length ?? 0;
  const corners = getCornerSpawnPoints(width, height).slice(0, Math.max(1, Math.min(4, playerCount)));

  for (const sp of corners) {
    const dx = sp.x <= 2 ? 1 : -1;
    const dy = sp.y <= 2 ? 1 : -1;
    const clearCells: GridPoint[] = [
      { x: sp.x, y: sp.y },
      { x: sp.x + dx, y: sp.y },
      { x: sp.x, y: sp.y + dy },
      { x: sp.x + dx * 2, y: sp.y },
      { x: sp.x, y: sp.y + dy * 2 },
    ];
    for (const c of clearCells) {
      if (c.x > 0 && c.y > 0 && c.x < width - 1 && c.y < height - 1) {
        if (tiles[c.y][c.x] === TileType.BLOCK) {
          tiles[c.y][c.x] = TileType.EMPTY;
        }
      }
    }
  }
  return corners;
}

export interface SurvivalWaveConfig {
  wave: number;
  enemyCount: number;
  speedScale: number;
  hasMiniBoss: boolean;
  scoreMultiplier: number;
  breatherMs: number;
}

export function getSurvivalWaveConfig(wave: number): SurvivalWaveConfig {
  const safeWave = Math.max(1, Math.floor(wave));
  return {
    wave: safeWave,
    enemyCount: Math.min(14, 3 + Math.floor(safeWave * 1.45)),
    speedScale: 1 + Math.min(0.75, (safeWave - 1) * 0.065),
    hasMiniBoss: safeWave % 3 === 0,
    scoreMultiplier: +(1 + (safeWave - 1) * 0.25).toFixed(2),
    breatherMs: 2800,
  };
}

export interface TempBuffSpec {
  id: TempBuffId;
  label: string;
  desc: string;
  color: string;
  durationMs: number;
}

export const SURVIVAL_TEMP_BUFFS: Record<TempBuffId, TempBuffSpec> = {
  overdrive: {
    id: 'overdrive',
    label: 'SOBRECARGA',
    desc: '+Velocidad y +2 Bombas por 14s',
    color: '#fbbf24',
    durationMs: 14_000,
  },
  mega_fire: {
    id: 'mega_fire',
    label: 'MEGA LLAMA',
    desc: '+3 Alcance de explosión por 14s',
    color: '#fb923c',
    durationMs: 14_000,
  },
  full_visor: {
    id: 'full_visor',
    label: 'VISOR TOTAL',
    desc: 'Visor táctico expandido por 15s',
    color: '#22d3ee',
    durationMs: 15_000,
  },
  temp_shield: {
    id: 'temp_shield',
    label: 'ESCUDO AURA',
    desc: 'Escudo protector temporal por 12s',
    color: '#38bdf8',
    durationMs: 12_000,
  },
};

export function pickSurvivalWaveBuff(wave: number): TempBuffSpec {
  const order: TempBuffId[] = ['overdrive', 'mega_fire', 'full_visor', 'temp_shield'];
  return SURVIVAL_TEMP_BUFFS[order[(Math.max(1, wave) - 1) % order.length]];
}

export function shouldHarmTargetInMode(params: {
  mode: GameModeId;
  attackerPlayerId?: string;
  attackerTeam?: TeamId;
  targetPlayer: Pick<PlayerState, 'id' | 'team'>;
  friendlyFireOverride?: boolean;
}): boolean {
  const { mode, attackerPlayerId, attackerTeam, targetPlayer, friendlyFireOverride } = params;
  const def = getGameModeDef(mode);
  if (!attackerPlayerId) return true; // Enemy or boss bomb
  if (targetPlayer.id && attackerPlayerId === targetPlayer.id) {
    return true; // Self-blast always hits owner
  }
  const ff = typeof friendlyFireOverride === 'boolean' ? friendlyFireOverride : def.friendlyFire;
  if (!ff) {
    if (mode === 'coop') return false;
    if (attackerTeam && attackerTeam !== 'none' && targetPlayer.team === attackerTeam) {
      return false;
    }
  }
  return true;
}

export function computeMatchStandings(
  players: ReadonlyArray<
    Pick<
      PlayerState,
      | 'id'
      | 'name'
      | 'characterId'
      | 'team'
      | 'score'
      | 'kills'
      | 'deaths'
      | 'ctfClassId'
      | 'ctfCaptures'
      | 'ctfReturns'
      | 'isEscortKing'
      | 'escortWarScore'
    >
  >
): MatchStanding[] {
  const sorted = [...players].sort((a, b) => {
    const capDiff = (b.ctfCaptures ?? 0) - (a.ctfCaptures ?? 0);
    if (capDiff !== 0) return capDiff;
    const warDiff = (b.escortWarScore ?? 0) - (a.escortWarScore ?? 0);
    if (warDiff !== 0) return warDiff;
    const scoreDiff = (b.score ?? 0) - (a.score ?? 0);
    if (scoreDiff !== 0) return scoreDiff;
    const killDiff = (b.kills ?? 0) - (a.kills ?? 0);
    if (killDiff !== 0) return killDiff;
    return (a.deaths ?? 0) - (b.deaths ?? 0);
  });

  return sorted.map((p, idx) => ({
    id: p.id ?? `p${idx + 1}`,
    name: p.name ?? `Jugador ${idx + 1}`,
    characterId: (p.characterId ?? 'classic') as CharacterId,
    team: p.team ?? 'none',
    score: Math.round(p.score ?? 0),
    kills: p.kills ?? 0,
    deaths: p.deaths ?? 0,
    rank: idx + 1,
    ...(p.ctfClassId ? { ctfClassId: p.ctfClassId } : {}),
    ...(typeof p.ctfCaptures === 'number' ? { ctfCaptures: p.ctfCaptures } : {}),
    ...(typeof p.ctfReturns === 'number' ? { ctfReturns: p.ctfReturns } : {}),
    ...(p.isEscortKing ? { isKing: true } : {}),
    ...(typeof p.escortWarScore === 'number' ? { escortWarScore: Math.round(p.escortWarScore) } : {}),
  }));
}

export function getTeamDisplayMeta(team: TeamId): { label: string; color: string; bg: string } {
  if (team === 'alpha') {
    return { label: 'AZUL', color: '#38bdf8', bg: 'rgba(56, 189, 248, 0.22)' };
  }
  if (team === 'beta') {
    return { label: 'ROJO', color: '#fb7185', bg: 'rgba(251, 113, 133, 0.22)' };
  }
  return { label: 'SOLO', color: '#fbbf24', bg: 'rgba(251, 191, 36, 0.18)' };
}

export function getSharedTeamPowerupBonus(powerupId: PowerupId): 'bomb' | 'fire' | 'speed' | 'shield' | 'vision' | null {
  switch (powerupId) {
    case 'BOMB_UP':
      return 'bomb';
    case 'FIRE_UP':
      return 'fire';
    case 'SPEED_UP':
      return 'speed';
    case 'SHIELD_UP':
      return 'shield';
    case 'VISION_UP':
      return 'vision';
    default:
      return null;
  }
}

export interface PlayerRosterSlot {
  id: string;
  controlSlot: NonNullable<PlayerState['controlSlot']>;
  team: TeamId;
  characterId: CharacterId;
  skinId?: CharacterSkinId;
  name: string;
  cornerIndex: number;
}

/**
 * Single source of truth for which Bombers spawn in each mode.
 * - `roguelike`: True solo 1P adventure (no ally bots).
 * - `coop`: 4P allied squad (alpha team) with downed/revive.
 * - `ffa`: 4P independent free-for-all (no teams).
 * - `teams2v2`: 2v2 Azul (left corners) vs Rojo (right corners).
 * - `battleroyale`: 8P compact-arena elimination (1 human + 7 unique bots).
 * - `survival`: 4P allied squad vs waves.
 */
export function getPlayerRosterBlueprint(params: {
  mode: GameModeId;
  p1CharacterId: CharacterId;
  localP2Enabled: boolean;
  localP2CharacterId: CharacterId;
  otherCharacters: readonly CharacterId[];
  characterName: (id: CharacterId) => string;
  escortPlayerTeam?: 'alpha' | 'beta';
}): PlayerRosterSlot[] {
  const {
    mode,
    p1CharacterId,
    localP2Enabled,
    localP2CharacterId,
    otherCharacters,
    characterName,
    escortPlayerTeam = 'alpha',
  } = params;
  const def = getGameModeDef(mode);
  const p2IsLocal = def.p2Allowed && localP2Enabled;
  const p2Char = p2IsLocal ? localP2CharacterId : (otherCharacters[0] ?? 'ignis');
  const p3Char = otherCharacters[1] ?? 'volt';
  const p4Char = otherCharacters[2] ?? 'titan';

  if (mode === 'roguelike') {
    return [
      {
        id: 'p1',
        controlSlot: 'local1',
        team: 'none',
        characterId: p1CharacterId,
        name: 'J1 (Tú)',
        cornerIndex: 0,
      },
    ];
  }

  if (mode === 'ctf4v4') {
    const allChars: CharacterId[] = [p1CharacterId, ...otherCharacters];
    const allyNames = ['Céfiro', 'Forja', 'Centella'];
    const enemyNames = ['Vórtice', 'Brasa', 'Escudo', 'Lanza'];
    const slots: PlayerRosterSlot[] = [
      {
        id: 'p1',
        controlSlot: 'local1',
        team: 'alpha',
        characterId: p1CharacterId,
        name: 'J1 (Tú)',
        cornerIndex: 0,
      },
    ];
    for (let i = 0; i < 3; i++) {
      const cid = allChars[(i + 1) % allChars.length] ?? 'ignis';
      slots.push({
        id: `p${i + 2}`,
        controlSlot: 'ai',
        team: 'alpha',
        characterId: cid,
        skinId: (['neon', 'emerald', 'original'] as CharacterSkinId[])[i % 3],
        name: `${allyNames[i] ?? characterName(cid)}`,
        cornerIndex: i + 1,
      });
    }
    for (let i = 0; i < 4; i++) {
      const cid = allChars[i % allChars.length] ?? 'volt';
      slots.push({
        id: `p${i + 5}`,
        controlSlot: 'ai',
        team: 'beta',
        characterId: cid,
        skinId: (['solar', 'shadow', 'solar', 'shadow'] as CharacterSkinId[])[i % 4],
        name: `${enemyNames[i] ?? characterName(cid)}`,
        cornerIndex: i + 4,
      });
    }
    return slots;
  }

  if (mode === 'escort4v4') {
    const allChars: CharacterId[] = [p1CharacterId, ...otherCharacters];
    const escortAllyNames = ['Vanguardia', 'Guardia', 'Ariete'];
    const defenderNames = ['Vigía', 'Bastión', 'Acecho', 'Brecha'];
    const playerTeam: 'alpha' | 'beta' = escortPlayerTeam === 'beta' ? 'beta' : 'alpha';
    const enemyTeam: 'alpha' | 'beta' = playerTeam === 'alpha' ? 'beta' : 'alpha';
    const slots: PlayerRosterSlot[] = [
      {
        id: 'p1',
        controlSlot: 'local1',
        team: playerTeam,
        characterId: p1CharacterId,
        name: 'J1 (Tú)',
        cornerIndex: playerTeam === 'alpha' ? 0 : 4,
      },
    ];
    for (let i = 0; i < 3; i++) {
      const cid = allChars[(i + 1) % allChars.length] ?? 'ignis';
      slots.push({
        id: `p${i + 2}`,
        controlSlot: 'ai',
        team: playerTeam,
        characterId: cid,
        skinId: (playerTeam === 'alpha'
          ? (['neon', 'emerald', 'original'] as CharacterSkinId[])
          : (['solar', 'shadow', 'emerald'] as CharacterSkinId[]))[i % 3],
        name: playerTeam === 'alpha' ? (escortAllyNames[i] ?? characterName(cid)) : (defenderNames[i] ?? characterName(cid)),
        cornerIndex: (playerTeam === 'alpha' ? 1 : 5) + i,
      });
    }
    for (let i = 0; i < 4; i++) {
      const cid = allChars[i % allChars.length] ?? 'volt';
      slots.push({
        id: `p${i + 5}`,
        controlSlot: 'ai',
        team: enemyTeam,
        characterId: cid,
        skinId: (enemyTeam === 'beta'
          ? (['solar', 'shadow', 'solar', 'shadow'] as CharacterSkinId[])
          : (['neon', 'emerald', 'original', 'neon'] as CharacterSkinId[]))[i % 4],
        name: enemyTeam === 'beta' ? (defenderNames[i] ?? characterName(cid)) : (['Escolta', ...escortAllyNames][i] ?? characterName(cid)),
        cornerIndex: (enemyTeam === 'alpha' ? 0 : 4) + i,
      });
    }
    return slots;
  }

  if (mode === 'battleroyale' || mode === 'infection') {
    const allChars: CharacterId[] = [p1CharacterId, ...otherCharacters];
    const brNames = mode === 'infection'
      ? ['Mora', 'Bruma', 'Lino', 'Senda', 'Trébol', 'Musgo', 'Zarza']
      : ['Kobra', 'Vex', 'Nova', 'Sombra', 'Rexo', 'Boreal', 'Chispa'];
    const brSkins: CharacterSkinId[] = ['solar', 'neon', 'shadow', 'emerald', 'original', 'solar', 'neon'];
    const slots: PlayerRosterSlot[] = [
      {
        id: 'p1',
        controlSlot: 'local1',
        team: 'none',
        characterId: p1CharacterId,
        name: 'J1 (Tú)',
        cornerIndex: 0,
      },
    ];
    for (let i = 0; i < 7; i++) {
      const cid = allChars[(i + 1) % allChars.length] ?? 'ignis';
      slots.push({
        id: `p${i + 2}`,
        controlSlot: 'ai',
        team: 'none',
        characterId: cid,
        skinId: brSkins[i % brSkins.length],
        name: `${brNames[i] ?? characterName(cid)}`,
        cornerIndex: i + 1,
      });
    }
    return slots;
  }

  if (mode === 'teams2v2') {
    return [
      { id: 'p1', controlSlot: 'local1', team: 'alpha', characterId: p1CharacterId, name: 'J1 (Tú)', cornerIndex: 0 },
      {
        id: 'p2',
        controlSlot: p2IsLocal ? 'local2' : 'ai',
        team: 'beta',
        characterId: p2Char,
        name: p2IsLocal ? 'J2' : `${characterName(p2Char)} (BOT)`,
        cornerIndex: 1,
      },
      { id: 'p3', controlSlot: 'ai', team: 'alpha', characterId: p3Char, name: `${characterName(p3Char)} (BOT)`, cornerIndex: 2 },
      { id: 'p4', controlSlot: 'ai', team: 'beta', characterId: p4Char, name: `${characterName(p4Char)} (BOT)`, cornerIndex: 3 },
    ];
  }

  if (mode === 'ffa' || mode === 'hotpotato') {
    return [
      { id: 'p1', controlSlot: 'local1', team: 'none', characterId: p1CharacterId, name: 'J1 (Tú)', cornerIndex: 0 },
      {
        id: 'p2',
        controlSlot: p2IsLocal ? 'local2' : 'ai',
        team: 'none',
        characterId: p2Char,
        name: p2IsLocal ? 'J2' : `${characterName(p2Char)} (BOT)`,
        cornerIndex: 1,
      },
      { id: 'p3', controlSlot: 'ai', team: 'none', characterId: p3Char, name: `${characterName(p3Char)} (BOT)`, cornerIndex: 2 },
      { id: 'p4', controlSlot: 'ai', team: 'none', characterId: p4Char, name: `${characterName(p4Char)} (BOT)`, cornerIndex: 3 },
    ];
  }

  // 'coop' & 'survival'
  return [
    { id: 'p1', controlSlot: 'local1', team: 'alpha', characterId: p1CharacterId, name: 'J1 (Tú)', cornerIndex: 0 },
    {
      id: 'p2',
      controlSlot: p2IsLocal ? 'local2' : 'ai',
      team: 'alpha',
      characterId: p2Char,
      name: p2IsLocal ? 'J2' : `${characterName(p2Char)} (BOT)`,
      cornerIndex: 1,
    },
    { id: 'p3', controlSlot: 'ai', team: 'alpha', characterId: p3Char, name: `${characterName(p3Char)} (BOT)`, cornerIndex: 2 },
    { id: 'p4', controlSlot: 'ai', team: 'alpha', characterId: p4Char, name: `${characterName(p4Char)} (BOT)`, cornerIndex: 3 },
  ];
}

export function shouldShareVisionWith(
  mode: GameModeId,
  viewer: Pick<PlayerState, 'id' | 'team'>,
  candidate: Pick<PlayerState, 'id' | 'team' | 'controlSlot'>
): boolean {
  if (candidate.id === viewer.id) return true;
  if (candidate.controlSlot === 'local2') return true; // Local couch split-free shared display
  const def = getGameModeDef(mode);
  if (!def.sharedVision) return false;
  if (mode === 'coop') return true;
  return Boolean(viewer.team) && viewer.team !== 'none' && candidate.team === viewer.team;
}

export function shouldSharePowerupWith(
  mode: GameModeId,
  collector: Pick<PlayerState, 'id' | 'team'>,
  ally: Pick<PlayerState, 'id' | 'team' | 'isDead'>
): boolean {
  if (ally.id === collector.id || ally.isDead) return false;
  const def = getGameModeDef(mode);
  if (!def.sharedPowerups) return false;
  if (mode === 'coop') return true;
  return Boolean(collector.team) && collector.team !== 'none' && ally.team === collector.team;
}

export function isBombTelegraphVisibleTo(
  mode: GameModeId,
  viewer: Pick<PlayerState, 'id' | 'team'>,
  bomb: Pick<BombEntity, 'owner' | 'ownerPlayerId' | 'ownerTeam'>
): boolean {
  if (bomb.owner && bomb.owner !== 'player') return false;
  if (bomb.ownerPlayerId && bomb.ownerPlayerId === viewer.id) return true;
  const def = getGameModeDef(mode);
  if (def.sharedVision && mode === 'coop') return true;
  if (def.sharedVision && def.hasTeams && viewer.team && viewer.team !== 'none') {
    return bomb.ownerTeam === viewer.team;
  }
  return !bomb.ownerPlayerId;
}

/**
 * Returns true when an observer (human viewer, allied bot, or allied turret)
 * owns or is allied with a decoy_clone trap and should see it as a ragdoll
 * and ignore it — even if friendlyFire is enabled.
 */
export function isDecoyTrapFriendlyToObserver(
  mode: GameModeId,
  observer: Pick<PlayerState, 'id' | 'team'>,
  trap: { ownerPlayerId?: string; ownerTeam?: TeamId }
): boolean {
  if (!trap.ownerPlayerId) return false;
  if (observer.id && trap.ownerPlayerId === observer.id) return true;
  if (mode === 'coop') return true;
  const def = getGameModeDef(mode);
  if (def.hasTeams && observer.team && observer.team !== 'none') {
    return trap.ownerTeam === observer.team;
  }
  return false;
}

/** Clamps the resulting score at >= 0 instead of dropping negative penalties like -25 self-KO. */
export function applyScoreDelta(currentScore: number, delta: number): number {
  return Math.max(0, Math.round(currentScore + delta));
}

export function computeTeamLives(
  players: ReadonlyArray<Pick<PlayerState, 'team' | 'isDead' | 'livesLeft'>>
): { alpha: number; beta: number } {
  let alpha = 0;
  let beta = 0;
  for (const p of players) {
    if (p.isDead) continue;
    const lives = Math.max(0, p.livesLeft ?? 0);
    if (p.team === 'alpha') alpha += lives;
    else if (p.team === 'beta') beta += lives;
  }
  return { alpha, beta };
}

export interface MatchOutcome {
  winner: 'alpha' | 'beta' | 'draw';
  victory: boolean;
  causeLabel: string;
  bannerLabel: string;
}

/**
 * Elimination ALWAYS wins over raw points in 2v2; team scores break ties on
 * timeout or simultaneous team wipe.
 */
export function resolveTeams2v2Winner(
  players: ReadonlyArray<Pick<PlayerState, 'team' | 'isDead' | 'livesLeft'>>,
  teamScores: { alpha: number; beta: number },
  byTimeout: boolean
): MatchOutcome {
  const alphaAlive = players.filter((p) => p.team === 'alpha' && isPlayerStillInMatch(p)).length;
  const betaAlive = players.filter((p) => p.team === 'beta' && isPlayerStillInMatch(p)).length;

  if (!byTimeout && (alphaAlive === 0 || betaAlive === 0)) {
    if (alphaAlive > 0 && betaAlive === 0) {
      return {
        winner: 'alpha',
        victory: true,
        causeLabel: 'Equipo Rojo eliminado',
        bannerLabel: '¡VICTORIA DEL EQUIPO AZUL!',
      };
    }
    if (betaAlive > 0 && alphaAlive === 0) {
      return {
        winner: 'beta',
        victory: false,
        causeLabel: 'Equipo Azul eliminado',
        bannerLabel: '¡VICTORIA DEL EQUIPO ROJO!',
      };
    }
    return {
      winner: 'draw',
      victory: false,
      causeLabel: 'Ambos equipos eliminados',
      bannerLabel: '¡EMPATE TÉCNICO!',
    };
  }

  if (teamScores.alpha > teamScores.beta) {
    return {
      winner: 'alpha',
      victory: true,
      causeLabel: byTimeout ? `Tiempo cumplido (${teamScores.alpha} vs ${teamScores.beta})` : 'Mayor puntaje grupal',
      bannerLabel: '¡VICTORIA DEL EQUIPO AZUL!',
    };
  }
  if (teamScores.beta > teamScores.alpha) {
    return {
      winner: 'beta',
      victory: false,
      causeLabel: byTimeout ? `Tiempo cumplido (${teamScores.beta} vs ${teamScores.alpha})` : 'Mayor puntaje grupal',
      bannerLabel: '¡VICTORIA DEL EQUIPO ROJO!',
    };
  }
  return {
    winner: 'draw',
    victory: false,
    causeLabel: 'Empate técnico por tiempo',
    bannerLabel: '¡EMPATE TÉCNICO!',
  };
}

export function resolveFfaWinner(
  players: ReadonlyArray<Pick<PlayerState, 'id' | 'name' | 'characterId' | 'team' | 'score' | 'kills' | 'deaths' | 'isDead' | 'livesLeft'>>,
  localPlayerId: string,
  byTimeout: boolean
): { victory: boolean; causeLabel: string; bannerLabel?: string } {
  const standings = computeMatchStandings(players);
  if (!byTimeout) {
    const alive = players.filter(isPlayerStillInMatch);
    if (alive.length === 1) {
      const winner = alive[0];
      const name = winner.name ?? 'Bomber';
      return {
        victory: winner.id === localPlayerId,
        causeLabel: `Último en pie: ${name}`,
        bannerLabel: `¡GANADOR: ${name.toUpperCase()} (${Math.round(winner.score ?? 0)} PTS)!`,
      };
    }
    if (alive.length === 0) {
      return {
        victory: false,
        causeLabel: 'Todos eliminados · Sin ganador',
        bannerLabel: 'SIN GANADOR',
      };
    }
  }
  const top = standings[0];
  if (!top) {
    return { victory: false, causeLabel: 'Tiempo cumplido' };
  }
  return {
    victory: top.id === localPlayerId,
    causeLabel: byTimeout ? `Tiempo cumplido · Líder: ${top.name}` : `Ganador: ${top.name}`,
    bannerLabel: `¡GANADOR: ${top.name.toUpperCase()} (${top.score} PTS)!`,
  };
}

export function getSuddenDeathSecondsLeft(
  mode: GameModeId,
  matchTimeLeftMs: number,
  ruleset?: Pick<MatchRulesetConfig, 'matchDurationSec' | 'suddenDeathEnabled'>
): number | null {
  const def = getGameModeDef(mode);
  const durationMs = ruleset ? ruleset.matchDurationSec * 1000 : def.matchDurationMs;
  const sdEnabled = ruleset ? ruleset.suddenDeathEnabled : def.suddenDeathMs > 0;
  if (durationMs <= 0 || !sdEnabled) return null;
  const suddenDeathWindowMs = Math.min(28_000, Math.max(10_000, Math.round(durationMs * 0.25)));
  return Math.max(0, Math.ceil((matchTimeLeftMs - suddenDeathWindowMs) / 1000));
}
