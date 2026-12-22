import {
  CharacterId,
  GameModeId,
  GridPoint,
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
  matchDurationMs: number; // 0 = endless / progression
  startingLives: number;
  respawnDelayMs: number;
}

export const GAME_MODE_ORDER: readonly GameModeId[] = [
  'roguelike',
  'ffa',
  'teams2v2',
  'coop',
  'survival',
] as const;

export const GAME_MODE_DEFS: Record<GameModeId, GameModeDef> = {
  roguelike: {
    id: 'roguelike',
    name: 'Aventura Roguelike',
    shortLabel: 'AVENTURA',
    tagline: 'Escuadrón 4P · 5 Biomas + Jefes',
    description: 'Explorá niveles con tu escuadrón de 4 Bombers, rescaten mascotas y derroten a los 5 jefes.',
    accentColor: '#fbbf24',
    maxPlayers: 4,
    hasTeams: true,
    friendlyFire: false,
    sharedVision: true,
    sharedPowerups: true,
    hasEnemies: true,
    hasWaves: false,
    matchDurationMs: 0,
    startingLives: 3,
    respawnDelayMs: 2000,
  },
  ffa: {
    id: 'ffa',
    name: 'Todos contra Todos',
    shortLabel: 'FFA 4P',
    tagline: '4 Bombers · 2:00 · Respawn',
    description: 'Cada jugador compite por su cuenta. 3 vidas, respawn en esquina y +100 pts por baja.',
    accentColor: '#fb7185',
    maxPlayers: 4,
    hasTeams: false,
    friendlyFire: true,
    sharedVision: true,
    sharedPowerups: false,
    hasEnemies: false,
    hasWaves: false,
    matchDurationMs: 120_000,
    startingLives: 3,
    respawnDelayMs: 1800,
  },
  teams2v2: {
    id: 'teams2v2',
    name: 'Batallas 2 vs 2',
    shortLabel: '2 vs 2',
    tagline: 'Equipo Azul vs Equipo Rojo',
    description: 'Duelo por equipos con visión aliada compartida, fuego amigo desactivado y puntuación grupal.',
    accentColor: '#38bdf8',
    maxPlayers: 4,
    hasTeams: true,
    friendlyFire: false,
    sharedVision: true,
    sharedPowerups: true,
    hasEnemies: false,
    hasWaves: false,
    matchDurationMs: 150_000,
    startingLives: 4,
    respawnDelayMs: 2000,
  },
  coop: {
    id: 'coop',
    name: 'Cooperativo',
    shortLabel: 'CO-OP',
    tagline: 'Alianza vs Horda y Jefes',
    description: 'Hasta 4 Bombers unidos contra enemigos del tablero. Acercate a aliados caídos para revivirlos.',
    accentColor: '#34d399',
    maxPlayers: 4,
    hasTeams: true,
    friendlyFire: false,
    sharedVision: true,
    sharedPowerups: true,
    hasEnemies: true,
    hasWaves: false,
    matchDurationMs: 0,
    startingLives: 3,
    respawnDelayMs: 2200,
  },
  survival: {
    id: 'survival',
    name: 'Supervivencia',
    shortLabel: 'OLEADAS',
    tagline: 'Escuadrón 4P · Oleadas + Buffs',
    description: 'Resistan en escuadrón contra oleadas crecientes desde portales con mejoras temporales.',
    accentColor: '#c084fc',
    maxPlayers: 4,
    hasTeams: true,
    friendlyFire: false,
    sharedVision: true,
    sharedPowerups: true,
    hasEnemies: true,
    hasWaves: true,
    matchDurationMs: 0,
    startingLives: 3,
    respawnDelayMs: 2200,
  },
};

export function getGameModeDef(mode?: GameModeId | null): GameModeDef {
  if (mode && mode in GAME_MODE_DEFS) {
    return GAME_MODE_DEFS[mode];
  }
  return GAME_MODE_DEFS.roguelike;
}

/** A player remains eligible while alive or waiting to respawn with lives left. */
export function isPlayerStillInMatch(player: Pick<PlayerState, 'isDead' | 'livesLeft'>): boolean {
  return !player.isDead || (player.livesLeft ?? 0) > 0;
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
}): boolean {
  const { mode, attackerPlayerId, attackerTeam, targetPlayer } = params;
  const def = getGameModeDef(mode);
  if (!attackerPlayerId) return true; // Enemy or boss bomb
  if (targetPlayer.id && attackerPlayerId === targetPlayer.id) {
    return true; // Self-blast always hits owner
  }
  if (!def.friendlyFire) {
    if (mode === 'coop') return false;
    if (attackerTeam && attackerTeam !== 'none' && targetPlayer.team === attackerTeam) {
      return false;
    }
  }
  return true;
}

export function computeMatchStandings(players: Array<Pick<PlayerState, 'id' | 'name' | 'characterId' | 'team' | 'score' | 'kills' | 'deaths'>>): MatchStanding[] {
  const sorted = [...players].sort((a, b) => {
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
