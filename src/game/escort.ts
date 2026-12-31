import {
  CustomRailTile,
  Direction,
  EscortActNumber,
  EscortCaravanState,
  EscortHaystackState,
  EscortKingState,
  EscortPhase,
  EscortSwitchState,
  EscortTeamId,
  GeneratedMapData,
  GridPoint,
  PlayerState,
  TILE_SIZE,
  TileType,
  WallThemeId,
} from './types';
import { getWorldBiomeByTheme } from './powerups';
import {
  createSeededRng,
  generateBiomeFloorLayers,
  generateBiomeWallThemes,
  hashSeed,
} from './mapBiomeGenerator';
import { type OrthoTileKey } from '../engine/orthogonalAutotileAtlas';

export const ESCORT_RESPAWN_DELAY_MS = 3200;
export const ESCORT_DEFENDER_RESPAWN_DELAY_MS = 4600;
export const ESCORT_DEFENDER_FINAL_STRETCH_EXTRA_MS = 1200;
export const ESCORT_RESPAWN_INVULN_MS = 2000;
export const ESCORT_TRANSITION_MS = 2100;
export const ESCORT_CARAVAN_MAX_HP = 24;
export const ESCORT_CARAVAN_INVULN_MS = 1800;
export const ESCORT_CARAVAN_STALL_MS = 1600;
export const ESCORT_CARAVAN_RADIUS_TILES = 2.6;
export const ESCORT_CARAVAN_BASE_SPEED_PX = 28;
export const ESCORT_SWITCH_ACTIVATE_MS = 4500;
export const ESCORT_SWITCH_RADIUS_TILES = 1.6;
export const ESCORT_HAYSTACK_MAX_HP = 3;
export const ESCORT_HAYSTACK_HIT_BURN_DELTA = 0.34;
export const ESCORT_HAYSTACK_BURN_RATE_PER_SEC = 0.048;
export const ESCORT_HAYSTACK_SECTOR_RADIUS_TILES = 2.65;
export const ESCORT_HAYSTACK_DESTROY_ANIM_MS = 1050;
export const ESCORT_RIVAL_THROW_TILES = 3;
export const ESCORT_RIVAL_THROW_STUN_MS = 550;
export const ESCORT_RIVAL_HOLD_MAX_MS = 2200;
export const ESCORT_KING_MAX_HP = 4;
export const ESCORT_KING_SPEED = 2.35;
export const ESCORT_RAIL_ACT_TIME_MS = 145_000;
export const ESCORT_ACT3_TIME_MS = 175_000;
export const ESCORT_ACT4_TIME_MS = 65_000;
export const ESCORT_ACT5_TIME_MS = 90_000;

export interface EscortActDef {
  act: EscortActNumber;
  roman: string;
  title: string;
  escortObjective: string;
  defenderObjective: string;
  durationMs: number;
  width: number;
  height: number;
  wallTheme: WallThemeId;
  hasCaravan: boolean;
  hasSwitch: boolean;
}

export const ESCORT_ACT_DEFS: Record<EscortActNumber, EscortActDef> = {
  1: {
    act: 1,
    roman: 'I',
    title: 'La emboscada',
    escortObjective: 'Despejá barricadas y escoltá la caravana hasta la salida.',
    defenderObjective: 'Emboscá el camino, frená el avance y retrasá la carreta.',
    durationMs: ESCORT_RAIL_ACT_TIME_MS,
    width: 27,
    height: 15,
    wallTheme: 'stone',
    hasCaravan: true,
    hasSwitch: false,
  },
  2: {
    act: 2,
    roman: 'II',
    title: 'El puesto ferroviario',
    escortObjective: 'Activá el mecanismo del puesto lateral para liberar las vías.',
    defenderObjective: 'Protegé el puesto, volá sus refugios y detené la caravana.',
    durationMs: ESCORT_RAIL_ACT_TIME_MS,
    width: 27,
    height: 15,
    wallTheme: 'sandstone',
    hasCaravan: true,
    hasSwitch: true,
  },
  3: {
    act: 3,
    roman: 'III',
    title: 'Territorio enemigo',
    escortObjective: 'Incendiá las dos pilas de paja con bombas y escoltá la caravana. Agarre y lanzamiento activos.',
    defenderObjective: 'Protegé ambas pilas de paja e impedí que las incendien. Usá agarre y lanzamiento para frenar rivales.',
    durationMs: ESCORT_ACT3_TIME_MS,
    width: 29,
    height: 15,
    wallTheme: 'moss',
    hasCaravan: true,
    hasSwitch: false,
  },
  4: {
    act: 4,
    roman: 'IV',
    title: 'Batalla campal',
    escortObjective: 'Ganale la batalla campal a los defensores para enfrentar al Rey Minero.',
    defenderObjective: 'Ganale la batalla campal a los escoltas para cerrar la victoria.',
    durationMs: ESCORT_ACT4_TIME_MS,
    width: 23,
    height: 15,
    wallTheme: 'volcanic',
    hasCaravan: false,
    hasSwitch: false,
  },
  5: {
    act: 5,
    roman: 'V',
    title: 'El Rey Minero',
    escortObjective: 'Encontrá y eliminá al Rey Minero de los defensores. No reaparece.',
    defenderObjective: 'Protegé al Rey Minero hasta agotar el tiempo. No reaparece.',
    durationMs: ESCORT_ACT5_TIME_MS,
    width: 31,
    height: 19,
    wallTheme: 'obsidian',
    hasCaravan: false,
    hasSwitch: false,
  },
};

export function getEscortActDef(act: EscortActNumber): EscortActDef {
  return ESCORT_ACT_DEFS[act] ?? ESCORT_ACT_DEFS[1];
}

export interface EscortWarStatEntry {
  kills: number;
  deaths: number;
  caravanDamageDealt: number;
  objectiveSec: number;
  switchProgress: number;
  act4SurvivalBonus: number;
}

export function createEmptyEscortWarStat(): EscortWarStatEntry {
  return {
    kills: 0,
    deaths: 0,
    caravanDamageDealt: 0,
    objectiveSec: 0,
    switchProgress: 0,
    act4SurvivalBonus: 0,
  };
}

export function computeEscortWarScore(stat: EscortWarStatEntry | undefined): number {
  if (!stat) return 0;
  return Math.round(
    stat.kills * 100 +
      stat.caravanDamageDealt * 35 +
      stat.objectiveSec * 2 +
      stat.switchProgress * 150 +
      stat.act4SurvivalBonus
  );
}

export interface EscortAct4Outcome {
  winner: EscortTeamId;
  advanceToAct5: boolean;
  causeLabel: string;
  bannerLabel: string;
  reason: 'kills' | 'war_score' | 'tiebreaker';
}

/**
 * Resolves the Act IV batalla campal:
 * - If Defenders (beta) win, the match ends immediately with a Defender victory.
 * - If Defenders lose (alpha wins or total tie), the battle advances to Act V
 *   where the best Defender is crowned Rey Minero.
 */
export function resolveEscortAct4Outcome(params: {
  act4Scores: { alpha: number; beta: number };
  players: ReadonlyArray<Pick<PlayerState, 'id' | 'team'>>;
  warStats: Readonly<Record<string, EscortWarStatEntry | undefined>>;
}): EscortAct4Outcome {
  const { act4Scores, players, warStats } = params;
  if (act4Scores.beta > act4Scores.alpha) {
    return {
      winner: 'beta',
      advanceToAct5: false,
      causeLabel: `Defensores ganan la batalla campal (${act4Scores.beta} vs ${act4Scores.alpha})`,
      bannerLabel: '¡VICTORIA DE LOS DEFENSORES!',
      reason: 'kills',
    };
  }
  if (act4Scores.alpha > act4Scores.beta) {
    return {
      winner: 'alpha',
      advanceToAct5: true,
      causeLabel: `Escoltas ganan la batalla campal (${act4Scores.alpha} vs ${act4Scores.beta})`,
      bannerLabel: '¡AL BASTIÓN DEL REY MINERO!',
      reason: 'kills',
    };
  }
  let alphaWar = 0;
  let betaWar = 0;
  for (const p of players) {
    if (!p.id) continue;
    const ws = computeEscortWarScore(warStats[p.id]);
    if (p.team === 'alpha') alphaWar += ws;
    else if (p.team === 'beta') betaWar += ws;
  }
  if (betaWar > alphaWar) {
    return {
      winner: 'beta',
      advanceToAct5: false,
      causeLabel: `Empate en bajas (${act4Scores.beta}-${act4Scores.alpha}) · Defensores ganan por desempeño`,
      bannerLabel: '¡VICTORIA DE LOS DEFENSORES!',
      reason: 'war_score',
    };
  }
  return {
    winner: 'alpha',
    advanceToAct5: true,
    causeLabel:
      alphaWar > betaWar
        ? `Empate en bajas (${act4Scores.alpha}-${act4Scores.beta}) · Escoltas ganan por desempeño`
        : `Empate total (${act4Scores.alpha}-${act4Scores.beta}) · Se define ante el Rey Minero`,
    bannerLabel: '¡AL BASTIÓN DEL REY MINERO!',
    reason: alphaWar > betaWar ? 'war_score' : 'tiebreaker',
  };
}

/**
 * Crowns the top-performing Defender (team === 'beta') as the Miner King for Act V.
 * Falls back to any eligible player only if no Defender exists.
 */
export function selectEscortKing(
  players: ReadonlyArray<Pick<PlayerState, 'id' | 'name' | 'team' | 'isDead'>>,
  warStats: Readonly<Record<string, EscortWarStatEntry | undefined>>
): EscortKingState {
  const defenderCandidates = players.filter((p) => p.id && p.team === 'beta');
  const candidates =
    defenderCandidates.length > 0
      ? defenderCandidates
      : players.filter((p) => p.id && (p.team === 'alpha' || p.team === 'beta'));
  const sorted = [...candidates].sort((a, b) => {
    const scoreA = computeEscortWarScore(a.id ? warStats[a.id] : undefined);
    const scoreB = computeEscortWarScore(b.id ? warStats[b.id] : undefined);
    if (scoreB !== scoreA) return scoreB - scoreA;
    const aliveA = a.isDead ? 0 : 1;
    const aliveB = b.isDead ? 0 : 1;
    if (aliveB !== aliveA) return aliveB - aliveA;
    return (a.id ?? '').localeCompare(b.id ?? '');
  });
  const chosen = sorted[0];
  return {
    playerId: chosen?.id ?? 'p1',
    playerName: chosen?.name ?? 'J1',
    team: chosen?.team === 'alpha' ? 'alpha' : 'beta',
    hp: ESCORT_KING_MAX_HP,
    maxHp: ESCORT_KING_MAX_HP,
    alive: true,
  };
}

export interface EscortActLayout {
  act: EscortActNumber;
  route: GridPoint[];
  exitTile: GridPoint | null;
  checkpointSwitch: EscortSwitchState | null;
  switchRailGateTile: GridPoint | null;
  haystacks: EscortHaystackState[];
  alphaSpawns: GridPoint[];
  betaSpawns: GridPoint[];
  supplyCratePoints: GridPoint[];
  mageSpawnPoints: GridPoint[];
  bridgeCenterX?: number;
}

function buildRailSegmentsFromRoute(route: readonly GridPoint[]): CustomRailTile[] {
  const segs: CustomRailTile[] = [];
  for (let i = 0; i < route.length; i++) {
    const cur = route[i];
    const prev = route[i - 1];
    const next = route[i + 1];
    const dirs = new Set<Direction>();
    const pushDir = (from: GridPoint, to: GridPoint) => {
      if (to.x > from.x) dirs.add('right');
      else if (to.x < from.x) dirs.add('left');
      else if (to.y > from.y) dirs.add('down');
      else if (to.y < from.y) dirs.add('up');
    };
    if (prev) pushDir(cur, prev);
    if (next) pushDir(cur, next);
    const hasU = dirs.has('up');
    const hasD = dirs.has('down');
    const hasL = dirs.has('left');
    const hasR = dirs.has('right');
    const hasH = hasL || hasR;
    const hasV = hasU || hasD;
    let kind: CustomRailTile['kind'] = 'straight';
    let rotation: 0 | 1 | 2 | 3 = 1;
    if (hasH && hasV) {
      kind = 'curve';
      if (hasU && hasR) rotation = 0;
      else if (hasR && hasD) rotation = 1;
      else if (hasD && hasL) rotation = 2;
      else rotation = 3;
    } else if (hasV) {
      kind = 'straight';
      rotation = 0;
    } else {
      kind = 'straight';
      rotation = 1;
    }
    segs.push({ gx: cur.x, gy: cur.y, kind, rotation });
  }
  return segs;
}

function ensurePathBetween(
  tiles: TileType[][],
  a: GridPoint,
  b: GridPoint,
  width: number,
  height: number
): void {
  const visited = new Set<string>([`${a.x},${a.y}`]);
  const q: GridPoint[] = [a];
  while (q.length > 0) {
    const cur = q.shift()!;
    if (cur.x === b.x && cur.y === b.y) return;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      if (nx <= 0 || ny <= 0 || nx >= width - 1 || ny >= height - 1) continue;
      if (tiles[ny][nx] === TileType.WALL) continue;
      const k = `${nx},${ny}`;
      if (visited.has(k)) continue;
      visited.add(k);
      q.push({ x: nx, y: ny });
    }
  }
  // Fallback carve along simple Manhattan elbow
  let cx = a.x;
  let cy = a.y;
  while (cx !== b.x) {
    tiles[cy][cx] = TileType.EMPTY;
    cx += Math.sign(b.x - cx);
  }
  while (cy !== b.y) {
    tiles[cy][cx] = TileType.EMPTY;
    cy += Math.sign(b.y - cy);
  }
  tiles[b.y][b.x] = TileType.EMPTY;
}

/**
 * Generates one of the 5 bespoke linked boards for Escolta 4v4.
 * Acts I–III include a continuous railway route; Act II adds a side switch bunker;
 * Act III includes a fortified bridge over water with flanking footbridges;
 * Acts IV–V are grand clash / royal citadel arenas without rails.
 */
export function generateEscortActMap(params: {
  act: EscortActNumber;
  seed: string;
}): GeneratedMapData & { escortLayout: EscortActLayout } {
  const def = getEscortActDef(params.act);
  const { act, width, height, wallTheme } = def;
  const midY = Math.floor(height / 2);
  const biome = getWorldBiomeByTheme(wallTheme);
  const rng = createSeededRng(hashSeed(`${params.seed}|escort|act${act}`));

  const tiles: TileType[][] = Array.from({ length: height }, () =>
    Array.from({ length: width }, () => TileType.EMPTY)
  );
  const voidMask: boolean[][] = Array.from({ length: height }, () =>
    Array.from({ length: width }, () => false)
  );

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (x === 0 || y === 0 || x === width - 1 || y === height - 1) {
        tiles[y][x] = TileType.WALL;
      }
    }
  }

  const route: GridPoint[] = [];
  let exitTile: GridPoint | null = null;
  let checkpointSwitch: EscortSwitchState | null = null;
  let switchRailGateTile: GridPoint | null = null;
  const haystacks: EscortHaystackState[] = [];
  let bridgeCenterX: number | undefined;
  const supplyCratePoints: GridPoint[] = [];
  const mageSpawnPoints: GridPoint[] = [];

  let alphaSpawns: GridPoint[] = [
    { x: 1, y: midY - 2 },
    { x: 1, y: midY + 2 },
    { x: 2, y: midY - 1 },
    { x: 2, y: midY + 1 },
  ];
  // Place Defenders in recessed northern & southern flank bastions — NOT right beside the final exit tile!
  let betaSpawns: GridPoint[] = [
    { x: width - 6, y: 2 },
    { x: width - 4, y: 3 },
    { x: width - 6, y: height - 3 },
    { x: width - 4, y: height - 4 },
  ];

  const reservedOpen = new Set<string>();
  const reserve = (x: number, y: number) => {
    if (x > 0 && y > 0 && x < width - 1 && y < height - 1) {
      reservedOpen.add(`${x},${y}`);
      tiles[y][x] = TileType.EMPTY;
    }
  };
  const setWall = (x: number, y: number) => {
    if (x > 0 && y > 0 && x < width - 1 && y < height - 1 && !reservedOpen.has(`${x},${y}`)) {
      tiles[y][x] = TileType.WALL;
    }
  };
  const setBlock = (x: number, y: number) => {
    if (x > 0 && y > 0 && x < width - 1 && y < height - 1 && tiles[y][x] === TileType.EMPTY) {
      tiles[y][x] = TileType.BLOCK;
    }
  };

  if (act === 1) {
    // Act I: La emboscada — small railway station on left, ambush terrain in mid, exit east
    for (let x = 2; x <= width - 2; x++) {
      route.push({ x, y: midY });
      reserve(x, midY);
    }
    exitTile = { x: width - 2, y: midY };

    // Station platform pillars + ambush cover walls
    const pillars: Array<[number, number]> = [
      [5, 3], [5, 11],
      [9, 3], [9, 5], [9, 9], [9, 11],
      [13, 2], [13, 4], [13, 10], [13, 12],
      [17, 3], [17, 5], [17, 9], [17, 11],
      [21, 3], [21, 11],
    ];
    for (const [px, py] of pillars) setWall(px, py);

    // Clear spawns & immediate station exits
    for (const sp of [...alphaSpawns, ...betaSpawns]) {
      for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
        reserve(sp.x + dx, sp.y + dy);
      }
    }

    // Destructible barricades directly on track to make Bomberman vanguard essential
    const barricadeXs = [8, 12, 16, 20];
    for (const bx of barricadeXs) {
      setBlock(bx, midY);
    }
    // Side supply crates / destructible ambush cover
    for (let y = 2; y <= height - 3; y++) {
      for (let x = 5; x <= width - 5; x++) {
        if (y === midY || tiles[y][x] !== TileType.EMPTY || reservedOpen.has(`${x},${y}`)) continue;
        if (Math.abs(y - midY) === 1 && x % 4 !== 0) continue;
        if (rng() < 0.42) {
          setBlock(x, y);
          if (rng() < 0.35) supplyCratePoints.push({ x, y });
        }
      }
    }
    mageSpawnPoints.push(
      { x: 10, y: 4 },
      { x: 14, y: height - 4 },
      { x: 18, y: 4 },
      { x: 20, y: height - 5 }
    );
  } else if (act === 2) {
    // Act II: El puesto ferroviario — caravan stops mid-route until northern switch bunker is activated
    for (let x = 2; x <= width - 2; x++) {
      route.push({ x, y: midY });
      reserve(x, midY);
    }
    exitTile = { x: width - 2, y: midY };
    const switchX = Math.floor(width / 2);
    const switchY = 3;
    checkpointSwitch = {
      gx: switchX,
      gy: switchY,
      status: 'locked',
      progress: 0,
      radiusTiles: ESCORT_SWITCH_RADIUS_TILES,
    };
    switchRailGateTile = { x: switchX, y: midY };

    // Fortified switch bunker with destructible south & side walls so bombs reshape cover
    reserve(switchX, switchY);
    reserve(switchX - 1, switchY);
    reserve(switchX + 1, switchY);
    reserve(switchX, switchY + 1);
    setWall(switchX - 3, 2);
    setWall(switchX + 3, 2);
    setWall(switchX - 3, 4);
    setWall(switchX + 3, 4);
    // Breachable bunker front & sides
    for (let bx = switchX - 2; bx <= switchX + 2; bx++) {
      if (bx !== switchX) setBlock(bx, 5);
    }
    setBlock(switchX - 2, 3);
    setBlock(switchX + 2, 3);
    setBlock(switchX - 2, 4);
    setBlock(switchX + 2, 4);

    // Southern flank corridor pillars
    const southPillars: Array<[number, number]> = [
      [7, 9], [7, 11],
      [11, 10], [15, 10],
      [19, 9], [19, 11],
    ];
    for (const [px, py] of southPillars) setWall(px, py);

    // Clear track gate & spawns
    for (const sp of [...alphaSpawns, ...betaSpawns]) {
      for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
        reserve(sp.x + dx, sp.y + dy);
      }
    }
    for (let bx = switchX + 4; bx <= width - 5; bx += 4) {
      setBlock(bx, midY);
    }
    // Tactical crates across mid and lower checkpoint plaza
    for (let y = 2; y <= height - 3; y++) {
      for (let x = 5; x <= width - 5; x++) {
        if (tiles[y][x] !== TileType.EMPTY || reservedOpen.has(`${x},${y}`)) continue;
        if (Math.abs(x - switchX) <= 1 && Math.abs(y - switchY) <= 1) continue;
        if (rng() < 0.34) {
          setBlock(x, y);
          if (rng() < 0.35) supplyCratePoints.push({ x, y });
        }
      }
    }
    mageSpawnPoints.push(
      { x: switchX - 4, y: 3 },
      { x: switchX + 4, y: 3 },
      { x: 9, y: height - 4 },
      { x: 17, y: height - 4 }
    );
  } else if (act === 3) {
    // Act III: Territorio enemigo — two defender-protected sectors flanking the bridge,
    // each blocked by a giant straw haystack that only Escort bombs can ignite & destroy.
    for (let x = 2; x <= width - 2; x++) {
      route.push({ x, y: midY });
      reserve(x, midY);
    }
    exitTile = { x: width - 2, y: midY };
    bridgeCenterX = Math.floor(width / 2);

    const westHayX = bridgeCenterX - 5; // x=9 — western fortified gate sector
    const eastHayX = bridgeCenterX + 5; // x=19 — eastern fortified gate sector
    haystacks.push(
      {
        id: 'straw_west',
        label: 'Sector Oeste',
        gx: westHayX,
        gy: midY,
        radiusTiles: ESCORT_HAYSTACK_SECTOR_RADIUS_TILES,
        blockedTiles: [
          { x: westHayX, y: midY - 1 },
          { x: westHayX, y: midY },
          { x: westHayX, y: midY + 1 },
        ],
        burnProgress: 0,
        hp: ESCORT_HAYSTACK_MAX_HP,
        maxHp: ESCORT_HAYSTACK_MAX_HP,
        status: 'intact',
        destroyAnimMs: 0,
        hitFlashMs: 0,
        contestedByDefender: false,
        escortsNear: 0,
        defendersNear: 0,
      },
      {
        id: 'straw_east',
        label: 'Sector Este',
        gx: eastHayX,
        gy: midY,
        radiusTiles: ESCORT_HAYSTACK_SECTOR_RADIUS_TILES,
        blockedTiles: [
          { x: eastHayX, y: midY - 1 },
          { x: eastHayX, y: midY },
          { x: eastHayX, y: midY + 1 },
        ],
        burnProgress: 0,
        hp: ESCORT_HAYSTACK_MAX_HP,
        maxHp: ESCORT_HAYSTACK_MAX_HP,
        status: 'intact',
        destroyAnimMs: 0,
        hitFlashMs: 0,
        contestedByDefender: false,
        escortsNear: 0,
        defendersNear: 0,
      }
    );

    // Defensive bunkers framing BOTH protected haystack sectors & the central bridge
    const defenseWalls: Array<[number, number]> = [
      [westHayX, 3], [westHayX, 4], [westHayX, 10], [westHayX, 11],
      [bridgeCenterX - 1, 5], [bridgeCenterX + 1, 5], [bridgeCenterX - 1, 9], [bridgeCenterX + 1, 9],
      [eastHayX, 3], [eastHayX, 4], [eastHayX, 10], [eastHayX, 11],
      [bridgeCenterX + 8, 5], [bridgeCenterX + 8, 9],
    ];
    for (const [wx, wy] of defenseWalls) setWall(wx, wy);

    // Keep upper (y=2) and lower (y=height-3) infiltration & flanking corridors open
    for (let x = 2; x <= width - 3; x++) {
      reserve(x, 2);
      reserve(x, height - 3);
    }

    // Reserve clean tactical skirmish pockets around BOTH giant haystacks so bombs & grabs work smoothly
    for (const hs of haystacks) {
      for (let dy = -2; dy <= 2; dy++) {
        for (let dx = -2; dx <= 2; dx++) {
          if (Math.abs(dx) === 2 && Math.abs(dy) === 2) continue;
          reserve(hs.gx + dx, hs.gy + dy);
        }
      }
    }

    for (const sp of [...alphaSpawns, ...betaSpawns]) {
      for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
        reserve(sp.x + dx, sp.y + dy);
      }
    }

    // Breachable defensive cover outside the two haystack sectors
    for (let y = 3; y <= height - 4; y++) {
      for (let x = 5; x <= width - 5; x++) {
        if (tiles[y][x] !== TileType.EMPTY || reservedOpen.has(`${x},${y}`)) continue;
        if (Math.abs(y - midY) === 1 && Math.abs(x - bridgeCenterX) <= 3) {
          if (rng() < 0.35) setBlock(x, y);
          continue;
        }
        if (rng() < 0.34) {
          setBlock(x, y);
          if (rng() < 0.35) supplyCratePoints.push({ x, y });
        }
      }
    }
    mageSpawnPoints.push(
      { x: bridgeCenterX - 6, y: 4 },
      { x: bridgeCenterX + 4, y: 4 },
      { x: bridgeCenterX - 6, y: height - 5 },
      { x: bridgeCenterX + 4, y: height - 5 },
      { x: bridgeCenterX + 9, y: 3 }
    );
  } else if (act === 4) {
    // Act IV: La última batalla — grand open arena clash with symmetrical cover
    alphaSpawns = [
      { x: 2, y: 2 },
      { x: 2, y: height - 3 },
      { x: 4, y: midY - 2 },
      { x: 4, y: midY + 2 },
    ];
    betaSpawns = [
      { x: width - 3, y: 2 },
      { x: width - 3, y: height - 3 },
      { x: width - 5, y: midY - 2 },
      { x: width - 5, y: midY + 2 },
    ];
    for (const sp of [...alphaSpawns, ...betaSpawns]) {
      for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
        reserve(sp.x + dx, sp.y + dy);
      }
    }
    const cx = Math.floor(width / 2);
    const arenaPillars: Array<[number, number]> = [
      [cx - 5, 4], [cx + 5, 4], [cx - 5, height - 5], [cx + 5, height - 5],
      [cx - 2, midY - 3], [cx + 2, midY - 3], [cx - 2, midY + 3], [cx + 2, midY + 3],
    ];
    for (const [px, py] of arenaPillars) setWall(px, py);

    // Light destructible crates so bombs open lines and drop power-ups quickly
    for (let y = 2; y <= height - 3; y++) {
      for (let x = 2; x <= Math.floor(width / 2); x++) {
        if (tiles[y][x] !== TileType.EMPTY || reservedOpen.has(`${x},${y}`)) continue;
        if (Math.abs(x - cx) <= 1 && Math.abs(y - midY) <= 1) continue;
        if (rng() < 0.33) {
          const mx = width - 1 - x;
          setBlock(x, y);
          setBlock(mx, y);
          if (rng() < 0.4) supplyCratePoints.push({ x, y }, { x: mx, y });
        }
      }
    }
    mageSpawnPoints.push(
      { x: cx - 4, y: midY },
      { x: cx + 4, y: midY },
      { x: cx, y: 3 },
      { x: cx, y: height - 4 }
    );
  } else {
    // Act V: El Rey Minero — Expanded 31x19 crate labyrinth hiding the King & subjects!
    alphaSpawns = [
      { x: 2, y: midY - 3 },
      { x: 2, y: midY + 3 },
      { x: 4, y: midY - 1 },
      { x: 4, y: midY + 1 },
    ];
    betaSpawns = [
      { x: width - 3, y: midY - 3 },
      { x: width - 3, y: midY + 3 },
      { x: width - 5, y: midY - 1 },
      { x: width - 5, y: midY + 1 },
    ];
    // Carve comfortable interior pockets around both squads so nobody spawns trapped or forced into corners
    for (const sp of [...alphaSpawns, ...betaSpawns]) {
      for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
        reserve(sp.x + dx, sp.y + dy);
      }
    }
    const cx = Math.floor(width / 2);
    // Open symmetric interior ambush chambers inside each half (sealed from the middle!)
    for (let y = midY - 3; y <= midY + 3; y++) {
      for (let x = 2; x <= 5; x++) reserve(x, y);
      for (let x = width - 6; x <= width - 3; x++) reserve(x, y);
    }

    // Symmetrical obsidian bastion pillars framing wider corridors across the 31x19 citadel
    const thronePillars: Array<[number, number]> = [
      [cx - 8, 3], [cx + 8, 3],
      [cx - 8, height - 4], [cx + 8, height - 4],
      [cx - 5, 5], [cx + 5, 5],
      [cx - 5, height - 6], [cx + 5, height - 6],
      [cx - 4, midY], [cx + 4, midY],
      [cx - 2, midY - 3], [cx + 2, midY - 3],
      [cx - 2, midY + 3], [cx + 2, midY + 3],
      [cx, 3], [cx, height - 4],
      [cx, midY],
    ];
    for (const [px, py] of thronePillars) setWall(px, py);

    // Dense sealing wall of destructible crates dividing both halves (no free open corridor!)
    for (let y = 1; y <= height - 2; y++) {
      for (let x = 6; x <= width - 7; x++) {
        if (tiles[y][x] !== TileType.EMPTY || reservedOpen.has(`${x},${y}`)) continue;
        // Solid triple barrier columns right down the center guarantee attackers must bomb through
        const isCenterSeal = Math.abs(x - cx) <= 2;
        if (isCenterSeal || rng() < 0.76) {
          setBlock(x, y);
        }
      }
    }
    mageSpawnPoints.push(
      { x: cx - 7, y: 2 },
      { x: cx + 7, y: 2 },
      { x: cx - 7, y: height - 3 },
      { x: cx + 7, y: height - 3 },
      { x: cx, y: 5 },
      { x: cx, y: height - 6 }
    );
  }

  // Guarantee connectivity between both spawn sides in Acts I–IV ONLY.
  // Act V stays intentionally sealed behind destructible crates for the surprise ambush!
  if (act !== 5) {
    ensurePathBetween(tiles, alphaSpawns[0], betaSpawns[0], width, height);
  }
  if (checkpointSwitch) {
    ensurePathBetween(tiles, alphaSpawns[0], { x: checkpointSwitch.gx, y: checkpointSwitch.gy }, width, height);
  }

  // Keep mage spawn tiles clear of walls & blocks
  const cleanedMages: GridPoint[] = [];
  for (const mp of mageSpawnPoints) {
    if (mp.x <= 1 || mp.y <= 1 || mp.x >= width - 2 || mp.y >= height - 2) continue;
    reserve(mp.x, mp.y);
    cleanedMages.push(mp);
  }

  const spawnSafePoints: GridPoint[] = [...alphaSpawns, ...betaSpawns, ...route, ...cleanedMages];
  if (checkpointSwitch) spawnSafePoints.push({ x: checkpointSwitch.gx, y: checkpointSwitch.gy });

  const floorResult = generateBiomeFloorLayers(
    tiles,
    voidMask,
    'classic',
    `${params.seed}|escortFloor|act${act}`,
    {
      hazardKind: 'none',
      spawnSafePoints,
    }
  );

  // Act III signature visual: river water running underneath the central railway bridge
  // with walkable timber bridge planks across the track and two flanking footbridges!
  if (act === 3 && typeof bridgeCenterX === 'number') {
    for (let y = 1; y < height - 1; y++) {
      const isMainRail = y === midY || y === midY - 1 || y === midY + 1;
      const isTopFootbridge = y === 2;
      const isBotFootbridge = y === height - 3;
      for (let x = bridgeCenterX - 2; x <= bridgeCenterX + 2; x++) {
        if (tiles[y][x] === TileType.WALL) continue;
        if (floorResult.floorTiles[y]) {
          floorResult.floorTiles[y][x] = 'pathFill_9';
        }
        if (floorResult.platformOverlays[y]) {
          if (isMainRail || isTopFootbridge || isBotFootbridge) {
            floorResult.platformOverlays[y][x] = 'pathBridge_6' as OrthoTileKey;
          } else {
            floorResult.platformOverlays[y][x] = null;
          }
        }
      }
    }
  }

  const wallThemeResult = generateBiomeWallThemes(
    tiles,
    voidMask,
    floorResult.floorTiles,
    floorResult.platformOverlays,
    'classic',
    `${params.seed}|escortWalls|act${act}`,
    wallTheme
  );

  const rails = buildRailSegmentsFromRoute(route);
  const spawnPoints = [...alphaSpawns, ...betaSpawns];

  return {
    width,
    height,
    seed: `${params.seed}-act${act}`,
    worldIndex: biome.worldIndex,
    worldName: `${def.roman}. ${def.title}`,
    bossType: biome.bossType,
    destructibleVariant: hashSeed(`${params.seed}|escortDest|${act}`) % 4,
    wallTheme,
    wallThemes: wallThemeResult.wallThemes,
    floorTheme: wallTheme,
    shape: 'rect',
    tiles,
    voidMask,
    floorTiles: floorResult.floorTiles,
    floorRotations: floorResult.floorRotations,
    platformOverlays: floorResult.platformOverlays,
    rails,
    spawnPoints,
    castleLayout: null,
    platform: null,
    playerSpawn: alphaSpawns[0],
    enemySpawns: [],
    itemSpawns: [],
    trampolines: [],
    escortLayout: {
      act,
      route,
      exitTile,
      checkpointSwitch,
      switchRailGateTile,
      haystacks,
      alphaSpawns,
      betaSpawns,
      supplyCratePoints,
      mageSpawnPoints: cleanedMages,
      bridgeCenterX,
    },
  };
}

export function getEscortCaravanSolidRect(
  caravan: Pick<EscortCaravanState, 'x' | 'y' | 'dir'>
): { x: number; y: number; width: number; height: number } {
  const isHorizontal = caravan.dir === 'left' || caravan.dir === 'right';
  const width = isHorizontal ? 44 : 32;
  const height = isHorizontal ? 32 : 44;
  return {
    x: caravan.x - width / 2,
    y: caravan.y - height / 2,
    width,
    height,
  };
}

export function getEscortHaystackSolidRect(
  haystack: Pick<EscortHaystackState, 'blockedTiles'>
): { x: number; y: number; width: number; height: number } {
  if (haystack.blockedTiles.length === 0) {
    return { x: 0, y: 0, width: 0, height: 0 };
  }
  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  for (const t of haystack.blockedTiles) {
    if (t.x < minX) minX = t.x;
    if (t.x > maxX) maxX = t.x;
    if (t.y < minY) minY = t.y;
    if (t.y > maxY) maxY = t.y;
  }
  return {
    x: minX * TILE_SIZE,
    y: minY * TILE_SIZE,
    width: (maxX - minX + 1) * TILE_SIZE,
    height: (maxY - minY + 1) * TILE_SIZE,
  };
}

export function isTileBlockedByEscortHaystack(
  haystacks: readonly EscortHaystackState[] | undefined,
  gx: number,
  gy: number
): boolean {
  if (!haystacks || haystacks.length === 0) return false;
  for (const h of haystacks) {
    if (h.status === 'destroyed') continue;
    for (const t of h.blockedTiles) {
      if (t.x === gx && t.y === gy) return true;
    }
  }
  return false;
}

export function getEscortHaystackBlockedKeySet(
  haystacks: readonly EscortHaystackState[] | undefined
): Set<string> {
  const keys = new Set<string>();
  if (!haystacks) return keys;
  for (const h of haystacks) {
    if (h.status === 'destroyed') continue;
    for (const t of h.blockedTiles) {
      keys.add(`${t.x},${t.y}`);
    }
  }
  return keys;
}

export function applyEscortBombHitToHaystack(
  haystack: EscortHaystackState,
  attackerTeam: EscortTeamId | undefined,
  attackerPlayerId?: string | null
): { hit: boolean; ignited: boolean; startedDestroying: boolean; ignoredDefender: boolean } {
  if (haystack.status === 'destroyed' || haystack.status === 'destroying') {
    return { hit: false, ignited: false, startedDestroying: false, ignoredDefender: false };
  }
  if (attackerTeam !== 'alpha') {
    // Only Escort bombs ignite & damage the haystacks; Defenders protect them.
    return { hit: false, ignited: false, startedDestroying: false, ignoredDefender: attackerTeam === 'beta' };
  }
  const wasIntact = haystack.status === 'intact';
  haystack.burnProgress = Math.min(1, haystack.burnProgress + ESCORT_HAYSTACK_HIT_BURN_DELTA);
  haystack.hp = Math.max(0, haystack.maxHp * (1 - haystack.burnProgress));
  haystack.hitFlashMs = 280;
  haystack.lastHitByPlayerId = attackerPlayerId ?? haystack.lastHitByPlayerId ?? null;

  if (haystack.burnProgress >= 1) {
    haystack.status = 'destroying';
    haystack.destroyAnimMs = 0;
    return { hit: true, ignited: wasIntact, startedDestroying: true, ignoredDefender: false };
  }
  haystack.status = 'burning';
  return { hit: true, ignited: wasIntact, startedDestroying: false, ignoredDefender: false };
}

export function stepEscortHaystacks(params: {
  haystacks: EscortHaystackState[];
  players: ReadonlyArray<Pick<PlayerState, 'id' | 'team' | 'isDead' | 'isDowned' | 'x' | 'y' | 'width' | 'height'>>;
  dtMs: number;
}): {
  newlyDestroyedIds: string[];
  burningTickIds: string[];
} {
  const { haystacks, players, dtMs } = params;
  const newlyDestroyedIds: string[] = [];
  const burningTickIds: string[] = [];
  if (dtMs <= 0) return { newlyDestroyedIds, burningTickIds };
  const dtSec = dtMs / 1000;

  for (const h of haystacks) {
    h.hitFlashMs = Math.max(0, h.hitFlashMs - dtMs);
    if (h.status === 'destroyed') {
      h.escortsNear = 0;
      h.defendersNear = 0;
      h.contestedByDefender = false;
      continue;
    }

    const cx = (h.gx + 0.5) * TILE_SIZE;
    const cy = (h.gy + 0.5) * TILE_SIZE;
    const radPx = h.radiusTiles * TILE_SIZE;
    let escortsNear = 0;
    let defendersNear = 0;
    for (const p of players) {
      if (p.isDead || p.isDowned || !p.id) continue;
      const px = p.x + p.width / 2;
      const py = p.y + p.height / 2;
      if (Math.hypot(px - cx, py - cy) <= radPx) {
        if (p.team === 'alpha') escortsNear += 1;
        else if (p.team === 'beta') defendersNear += 1;
      }
    }
    h.escortsNear = escortsNear;
    h.defendersNear = defendersNear;
    h.contestedByDefender = defendersNear > 0 && h.status === 'burning';

    if (h.status === 'destroying') {
      h.destroyAnimMs = Math.min(ESCORT_HAYSTACK_DESTROY_ANIM_MS, h.destroyAnimMs + dtMs);
      if (h.destroyAnimMs >= ESCORT_HAYSTACK_DESTROY_ANIM_MS) {
        h.status = 'destroyed';
        h.burnProgress = 1;
        h.hp = 0;
        newlyDestroyedIds.push(h.id);
      }
      continue;
    }

    if (h.status === 'burning') {
      burningTickIds.push(h.id);
      // Defender standing inside the sector smothers/slows passive fire spread drastically
      const rateMult = defendersNear > escortsNear ? 0.15 : defendersNear > 0 ? 0.45 : 1.0;
      h.burnProgress = Math.min(1, h.burnProgress + ESCORT_HAYSTACK_BURN_RATE_PER_SEC * rateMult * dtSec);
      h.hp = Math.max(0, h.maxHp * (1 - h.burnProgress));
      if (h.burnProgress >= 1) {
        h.status = 'destroying';
        h.destroyAnimMs = 0;
      }
    }
  }

  return { newlyDestroyedIds, burningTickIds };
}

export function createEscortCaravan(
  route: readonly GridPoint[],
  hp = ESCORT_CARAVAN_MAX_HP,
  maxHp = ESCORT_CARAVAN_MAX_HP
): EscortCaravanState {
  const start = route[0] ?? { x: 2, y: 7 };
  return {
    x: (start.x + 0.5) * TILE_SIZE,
    y: (start.y + 0.5) * TILE_SIZE,
    gx: start.x,
    gy: start.y,
    dir: 'right',
    progress: 0,
    routeIndex: 0,
    hp: Math.max(1, maxHp),
    maxHp,
    wearHits: 0,
    stallTimerMs: 0,
    hitFlashMs: 0,
    invulnMs: 0,
    speedRatio: 0,
    escortCount: 0,
    defenderCount: 0,
    blockedByBlock: false,
  };
}

/**
 * The Escolta caravan is indestructible (infinite HP). Defender blasts add
 * progressive visual battle wear and temporarily stall/slow its advance.
 */
export function applyDamageToEscortCaravan(
  caravan: EscortCaravanState,
  damage = 1
): { hit: boolean; destroyed: boolean } {
  if (caravan.invulnMs > 0 || damage <= 0) {
    return { hit: false, destroyed: false };
  }
  caravan.hp = caravan.maxHp;
  caravan.wearHits = (caravan.wearHits ?? 0) + damage;
  caravan.stallTimerMs = Math.max(caravan.stallTimerMs ?? 0, ESCORT_CARAVAN_STALL_MS);
  caravan.hitFlashMs = 340;
  caravan.invulnMs = ESCORT_CARAVAN_INVULN_MS;
  return { hit: true, destroyed: false };
}

export function stepEscortCaravan(params: {
  caravan: EscortCaravanState;
  route: readonly GridPoint[];
  tiles: readonly (readonly TileType[])[];
  players: ReadonlyArray<Pick<PlayerState, 'id' | 'team' | 'isDead' | 'isDowned' | 'x' | 'y' | 'width' | 'height'>>;
  checkpointSwitch: EscortSwitchState | null;
  switchRailGateTile: GridPoint | null;
  haystacks?: readonly EscortHaystackState[];
  dtMs: number;
}): {
  reachedExit: boolean;
  escortIdsInZone: string[];
  defenderIdsInZone: string[];
} {
  const { caravan, route, tiles, players, checkpointSwitch, switchRailGateTile, haystacks, dtMs } = params;
  caravan.hitFlashMs = Math.max(0, caravan.hitFlashMs - dtMs);
  caravan.invulnMs = Math.max(0, caravan.invulnMs - dtMs);
  caravan.stallTimerMs = Math.max(0, (caravan.stallTimerMs ?? 0) - dtMs);

  const escortIdsInZone: string[] = [];
  const defenderIdsInZone: string[] = [];
  const radiusPx = ESCORT_CARAVAN_RADIUS_TILES * TILE_SIZE;

  for (const p of players) {
    if (p.isDead || p.isDowned || !p.id) continue;
    const px = p.x + p.width / 2;
    const py = p.y + p.height / 2;
    if (Math.hypot(px - caravan.x, py - caravan.y) <= radiusPx) {
      if (p.team === 'alpha') escortIdsInZone.push(p.id);
      else if (p.team === 'beta') defenderIdsInZone.push(p.id);
    }
  }
  caravan.escortCount = escortIdsInZone.length;
  caravan.defenderCount = defenderIdsInZone.length;

  if (route.length < 2 || dtMs <= 0) {
    caravan.speedRatio = 0;
    return { reachedExit: false, escortIdsInZone, defenderIdsInZone };
  }

  // Check if Act II switch halts the caravan at the checkpoint gate
  const switchLocked = checkpointSwitch && checkpointSwitch.status !== 'active';
  if (switchLocked && switchRailGateTile && caravan.gx >= switchRailGateTile.x - 1) {
    caravan.speedRatio = 0;
    caravan.blockedByBlock = false;
    caravan.blockedByHaystack = false;
    return { reachedExit: false, escortIdsInZone, defenderIdsInZone };
  }

  // Check if an unburned Act III haystack blocks the rail path directly ahead
  const nextRouteIdx = Math.min(route.length - 1, Math.floor(caravan.routeIndex) + 1);
  const aheadTile = route[nextRouteIdx];
  const haystackAhead = Boolean(
    haystacks &&
      haystacks.some(
        (h) =>
          h.status !== 'destroyed' &&
          h.gx >= caravan.gx &&
          (h.gx - caravan.gx <= 1.25 || (aheadTile && h.gx === aheadTile.x)) &&
          Math.abs((h.gx + 0.5) * TILE_SIZE - caravan.x) < TILE_SIZE * 1.45
      )
  );
  if (haystackAhead) {
    caravan.blockedByBlock = true;
    caravan.blockedByHaystack = true;
    caravan.speedRatio = 0;
    return { reachedExit: false, escortIdsInZone, defenderIdsInZone };
  }
  caravan.blockedByHaystack = false;

  // Check if a destructible barricade block sits directly ahead on the track
  const blockAhead =
    aheadTile &&
    tiles[aheadTile.y]?.[aheadTile.x] === TileType.BLOCK &&
    Math.hypot((aheadTile.x + 0.5) * TILE_SIZE - caravan.x, (aheadTile.y + 0.5) * TILE_SIZE - caravan.y) <
      TILE_SIZE * 1.1;
  caravan.blockedByBlock = Boolean(blockAhead);
  if (blockAhead) {
    caravan.speedRatio = 0;
    return { reachedExit: false, escortIdsInZone, defenderIdsInZone };
  }

  // Determine speed factor from nearby escort vs defender presence
  if (caravan.escortCount === 0) {
    caravan.speedRatio = 0;
  } else if (caravan.defenderCount > 0) {
    caravan.speedRatio = caravan.escortCount > caravan.defenderCount ? 0.45 : 0;
  } else {
    caravan.speedRatio = caravan.escortCount >= 2 ? 1.12 : 0.85;
  }

  // Defender bomb hits temporarily stall/slow the caravan without making it impossible to finish
  if ((caravan.stallTimerMs ?? 0) > 0 && caravan.speedRatio > 0) {
    caravan.speedRatio *= 0.45;
  }

  if (caravan.speedRatio > 0) {
    const dtSec = dtMs / 1000;
    const totalLengthPx = (route.length - 1) * TILE_SIZE;
    const distPx = ESCORT_CARAVAN_BASE_SPEED_PX * caravan.speedRatio * dtSec;
    caravan.progress = Math.min(1, caravan.progress + distPx / Math.max(1, totalLengthPx));
  }

  const floatIdx = caravan.progress * (route.length - 1);
  const i0 = Math.floor(floatIdx);
  const i1 = Math.min(route.length - 1, i0 + 1);
  const frac = floatIdx - i0;
  const p0 = route[i0];
  const p1 = route[i1];
  const nx = (p0.x + (p1.x - p0.x) * frac + 0.5) * TILE_SIZE;
  const ny = (p0.y + (p1.y - p0.y) * frac + 0.5) * TILE_SIZE;
  if (Math.abs(nx - caravan.x) > Math.abs(ny - caravan.y)) {
    caravan.dir = nx >= caravan.x ? 'right' : 'left';
  } else if (Math.abs(ny - caravan.y) > 0.05) {
    caravan.dir = ny >= caravan.y ? 'down' : 'up';
  }
  caravan.x = nx;
  caravan.y = ny;
  caravan.gx = Math.floor(nx / TILE_SIZE);
  caravan.gy = Math.floor(ny / TILE_SIZE);
  caravan.routeIndex = floatIdx;

  // Solid object push-out: prevent the moving caravan from ever swallowing or overlapping players
  const rect = getEscortCaravanSolidRect(caravan);
  const cCx = rect.x + rect.width / 2;
  const cCy = rect.y + rect.height / 2;
  for (const p of players) {
    if (p.isDead || p.isDowned) continue;
    const pCx = p.x + p.width / 2;
    const pCy = p.y + p.height / 2;
    const overlapX = (rect.width + p.width) / 2 - Math.abs(pCx - cCx);
    const overlapY = (rect.height + p.height) / 2 - Math.abs(pCy - cCy);
    if (overlapX > 0 && overlapY > 0) {
      if (overlapY <= overlapX) {
        const signY = pCy >= cCy ? 1 : -1;
        p.y += signY * (overlapY + 1.5);
      } else {
        const signX = pCx >= cCx ? 1 : -1;
        p.x += signX * (overlapX + 1.5);
      }
    }
  }

  return {
    reachedExit: caravan.progress >= 0.995,
    escortIdsInZone,
    defenderIdsInZone,
  };
}

export function stepEscortCheckpointSwitch(params: {
  checkpointSwitch: EscortSwitchState;
  players: ReadonlyArray<Pick<PlayerState, 'id' | 'team' | 'isDead' | 'isDowned' | 'x' | 'y' | 'width' | 'height'>>;
  dtMs: number;
}): { justActivated: boolean; activatorIds: string[] } {
  const { checkpointSwitch, players, dtMs } = params;
  if (checkpointSwitch.status === 'active') {
    return { justActivated: false, activatorIds: [] };
  }
  const sx = (checkpointSwitch.gx + 0.5) * TILE_SIZE;
  const sy = (checkpointSwitch.gy + 0.5) * TILE_SIZE;
  const radPx = checkpointSwitch.radiusTiles * TILE_SIZE;
  const activatorIds: string[] = [];
  let defendersBlocking = 0;

  for (const p of players) {
    if (p.isDead || p.isDowned || !p.id) continue;
    const px = p.x + p.width / 2;
    const py = p.y + p.height / 2;
    if (Math.hypot(px - sx, py - sy) <= radPx) {
      if (p.team === 'alpha') activatorIds.push(p.id);
      else if (p.team === 'beta') defendersBlocking++;
    }
  }

  if (activatorIds.length > 0 && defendersBlocking === 0) {
    const rateMult = Math.min(1.8, 1 + (activatorIds.length - 1) * 0.4);
    checkpointSwitch.progress = Math.min(
      1,
      checkpointSwitch.progress + (dtMs * rateMult) / ESCORT_SWITCH_ACTIVATE_MS
    );
    checkpointSwitch.status = checkpointSwitch.progress >= 1 ? 'active' : 'activating';
    return {
      justActivated: checkpointSwitch.status === 'active',
      activatorIds,
    };
  }

  checkpointSwitch.status = checkpointSwitch.progress > 0 ? 'activating' : 'locked';
  return { justActivated: false, activatorIds: [] };
}

// ---------------------------------------------------------------------------
// Act-by-Act Tactical Bot AI Role Planner (Squad-level coordination)
// ---------------------------------------------------------------------------

export type EscortBotRole =
  | 'vanguard'
  | 'caravan_escort'
  | 'flanker'
  | 'front_blocker'
  | 'ambusher'
  | 'caravan_saboteur'
  | 'switch_activator'
  | 'switch_guard'
  | 'caravan_guard'
  | 'chamber_defender'
  | 'interdictor'
  | 'caravan_harasser'
  | 'breacher'
  | 'rear_escort'
  | 'bridge_assaulter'
  | 'bridge_line'
  | 'rear_infiltrator'
  | 'artillery_support'
  | 'duelist'
  | 'scavenger'
  | 'pincer_flanker'
  | 'mvp_hunter'
  | 'king_evasive'
  | 'royal_guard'
  | 'royal_interceptor'
  | 'king_hunter'
  | 'king_flanker';

export const ESCORT_ROLE_LABELS: Record<EscortBotRole, string> = {
  vanguard: 'Vanguardia',
  caravan_escort: 'Escolta',
  flanker: 'Flanqueo',
  front_blocker: 'Bloqueo',
  ambusher: 'Emboscada',
  caravan_saboteur: 'Sabotaje',
  switch_activator: 'Activador',
  switch_guard: 'Guardián',
  caravan_guard: 'Retén',
  chamber_defender: 'Defensa Puesto',
  interdictor: 'Interdictor',
  caravan_harasser: 'Hostigador',
  breacher: 'Brecha',
  rear_escort: 'Retaguardia',
  bridge_assaulter: 'Asalto Puente',
  bridge_line: 'Línea Puente',
  rear_infiltrator: 'Infiltrado',
  artillery_support: 'Artillería',
  duelist: 'Duelista',
  scavenger: 'Recolector',
  pincer_flanker: 'Pinza',
  mvp_hunter: 'Caza MVP',
  king_evasive: 'Rey',
  royal_guard: 'Guardia Real',
  royal_interceptor: 'Interceptor',
  king_hunter: 'Cazarreyes',
  king_flanker: 'Pinza Real',
};

export interface EscortBotDirective {
  role: EscortBotRole;
  roleLabel: string;
  targetTile: GridPoint;
  /** Maximum distance (tiles) to break off from the objective to duel a nearby rival. */
  engageRadiusTiles: number;
  /** Whether the bot should actively bomb destructible blocks directly along its objective path. */
  preferBombBlocks: boolean;
  /** Optional tile where this bot wants to drop a bomb to damage the caravan or break bunker cover. */
  objectiveBombTile?: GridPoint | null;
  /** Optional tile where this bot should deploy its class trap to deny a chokepoint. */
  trapTile?: GridPoint | null;
  /** If true, bot focuses primarily on surviving/evading near cover rather than pushing into duels. */
  evadeMode?: boolean;
  /** If true, ignore distant side skirmishes to focus strictly on the King. */
  prioritizeKingId?: string | null;
  /** Preferred flank/hostile target player id (e.g., MVP leader in Act IV or rear infiltrator in Act III). */
  priorityHostileId?: string | null;
}

export interface EscortBotPlannerInput {
  act: EscortActNumber;
  phase: EscortPhase;
  players: ReadonlyArray<
    Pick<
      PlayerState,
      'id' | 'team' | 'controlSlot' | 'ctfClassId' | 'x' | 'y' | 'width' | 'height' | 'isDead' | 'isDowned' | 'isEscortKing'
    >
  >;
  caravan: EscortCaravanState | null;
  route: readonly GridPoint[];
  checkpointSwitch: EscortSwitchState | null;
  haystacks?: readonly EscortHaystackState[];
  king: EscortKingState | null;
  warStats?: Readonly<Record<string, EscortWarStatEntry | undefined>>;
  tiles: readonly (readonly TileType[])[];
  mapWidth: number;
  mapHeight: number;
  actElapsedMs?: number;
  kingDiscovered?: boolean;
}

function clampGrid(x: number, y: number, w: number, h: number): GridPoint {
  return {
    x: Math.max(1, Math.min(w - 2, Math.round(x))),
    y: Math.max(1, Math.min(h - 2, Math.round(y))),
  };
}

function playerTile(p: Pick<PlayerState, 'x' | 'y' | 'width' | 'height'>): GridPoint {
  return {
    x: Math.floor((p.x + p.width / 2) / TILE_SIZE),
    y: Math.floor((p.y + p.height / 2) / TILE_SIZE),
  };
}

function findNextTrackBlockAhead(
  route: readonly GridPoint[],
  caravan: EscortCaravanState,
  tiles: readonly (readonly TileType[])[]
): GridPoint | null {
  const startIdx = Math.max(0, Math.floor(caravan.routeIndex));
  for (let i = startIdx; i < Math.min(route.length, startIdx + 7); i++) {
    const pt = route[i];
    if (tiles[pt.y]?.[pt.x] === TileType.BLOCK) return pt;
  }
  return null;
}

/**
 * Computes coordinated squad directives for ALL living AI bots in Escolta 4v4.
 * Dynamically reassigns uncovered critical roles when teammates die or respawn,
 * and respects what the human player is actively doing so bots complement J1 instead of stacking.
 */
export function resolveEscortSquadDirectives(input: EscortBotPlannerInput): Map<string, EscortBotDirective> {
  const directives = new Map<string, EscortBotDirective>();
  const {
    act,
    phase,
    players,
    caravan,
    route,
    checkpointSwitch,
    king,
    warStats,
    tiles,
    mapWidth,
    mapHeight,
    actElapsedMs = 0,
  } = input;
  if (phase !== 'playing') return directives;

  const setDir = (botId: string, d: Omit<EscortBotDirective, 'roleLabel'>) => {
    directives.set(botId, { ...d, roleLabel: ESCORT_ROLE_LABELS[d.role] });
  };

  for (const team of ['alpha', 'beta'] as const) {
    const enemyTeam: EscortTeamId = team === 'alpha' ? 'beta' : 'alpha';
    const aliveAllies = players.filter(
      (p) => p.team === team && !p.isDead && !p.isDowned && p.id
    );
    const aliveBots = aliveAllies.filter((p) => p.controlSlot === 'ai');
    const humanAlly = aliveAllies.find((p) => p.controlSlot === 'local1') ?? null;
    const aliveEnemies = players.filter(
      (p) => p.team === enemyTeam && !p.isDead && !p.isDowned && p.id
    );
    if (aliveBots.length === 0) continue;

    const cGx = caravan?.gx ?? Math.floor(mapWidth / 2);
    const cGy = caravan?.gy ?? Math.floor(mapHeight / 2);
    const blockAhead = caravan ? findNextTrackBlockAhead(route, caravan, tiles) : null;
    const distTo = (p: Pick<PlayerState, 'x' | 'y' | 'width' | 'height'>, tx: number, ty: number) => {
      const pt = playerTile(p);
      return Math.abs(pt.x - tx) + Math.abs(pt.y - ty);
    };

    // ------------------------------------------------------------------
    // ACT I — LA AMBUSH / LA EMBOSCADA
    // ------------------------------------------------------------------
    if (act === 1) {
      if (team === 'alpha') {
        const pool = [...aliveBots];
        const pickClosest = (tx: number, ty: number) => {
          pool.sort((a, b) => distTo(a, tx, ty) - distTo(b, tx, ty));
          return pool.shift();
        };

        // 1 Vanguard clears barricades ahead on the track
        const vanguard = pickClosest(blockAhead?.x ?? cGx + 3, blockAhead?.y ?? cGy);
        if (vanguard?.id) {
          const target = blockAhead
            ? clampGrid(blockAhead.x - 1, blockAhead.y, mapWidth, mapHeight)
            : clampGrid(cGx + 3, cGy, mapWidth, mapHeight);
          setDir(vanguard.id, {
            role: 'vanguard',
            targetTile: target,
            engageRadiusTiles: 4,
            preferBombBlocks: true,
            objectiveBombTile: blockAhead,
          });
        }

        // Up to 2 Caravan Escorts hold the push aura (yield 1 slot if human is actively pushing)
        const humanEscorting = humanAlly ? distTo(humanAlly, cGx, cGy) <= 3 : false;
        const escortQuota = humanEscorting ? 1 : 2;
        for (let i = 0; i < escortQuota && pool.length > 0; i++) {
          const esc = pickClosest(cGx, cGy);
          if (!esc?.id) continue;
          const offsetY = i === 0 ? -1 : 1;
          setDir(esc.id, {
            role: 'caravan_escort',
            targetTile: clampGrid(cGx + (i === 0 ? 0 : -1), cGy + offsetY, mapWidth, mapHeight),
            engageRadiusTiles: 3, // Ignore distant duels so the caravan keeps moving!
            preferBombBlocks: false,
            trapTile: clampGrid(cGx + 1, cGy + offsetY, mapWidth, mapHeight),
          });
        }

        // Remaining act as Flanker covering sides
        for (let i = 0; i < pool.length; i++) {
          const fl = pool[i];
          if (!fl?.id) continue;
          const sideY = i % 2 === 0 ? cGy - 3 : cGy + 3;
          setDir(fl.id, {
            role: 'flanker',
            targetTile: clampGrid(cGx + 2, sideY, mapWidth, mapHeight),
            engageRadiusTiles: 6,
            preferBombBlocks: true,
          });
        }
      } else {
        // Beta (Defenders): 2 Front Blockers, 1 Lateral Ambusher, 1 Caravan Saboteur
        const pool = [...aliveBots];
        const saboteur = pool.shift();
        if (saboteur?.id) {
          setDir(saboteur.id, {
            role: 'caravan_saboteur',
            targetTile: clampGrid(cGx + 1, cGy + (cGy > 4 ? -1 : 1), mapWidth, mapHeight),
            engageRadiusTiles: 3,
            preferBombBlocks: true,
            objectiveBombTile: { x: cGx, y: cGy },
          });
        }
        const ambusher = pool.shift();
        if (ambusher?.id) {
          setDir(ambusher.id, {
            role: 'ambusher',
            targetTile: clampGrid(cGx + 3, cGy - 3, mapWidth, mapHeight),
            engageRadiusTiles: 6,
            preferBombBlocks: true,
            trapTile: clampGrid(cGx + 2, cGy - 1, mapWidth, mapHeight),
          });
        }
        for (let i = 0; i < pool.length; i++) {
          const blk = pool[i];
          if (!blk?.id) continue;
          setDir(blk.id, {
            role: 'front_blocker',
            targetTile: clampGrid(cGx + 3 + i, cGy + (i === 0 ? 0 : 2), mapWidth, mapHeight),
            engageRadiusTiles: 5,
            preferBombBlocks: false,
            trapTile: clampGrid(cGx + 2, cGy, mapWidth, mapHeight),
          });
        }
      }
      continue;
    }

    // ------------------------------------------------------------------
    // ACT II — EL PUESTO FERROVIARIO (Switch lock -> unlock push)
    // ------------------------------------------------------------------
    if (act === 2) {
      const switchActive = !checkpointSwitch || checkpointSwitch.status === 'active';
      const swX = checkpointSwitch?.gx ?? Math.floor(mapWidth / 2);
      const swY = checkpointSwitch?.gy ?? 3;

      if (!switchActive) {
        if (team === 'alpha') {
          const humanOnSwitch = humanAlly ? distTo(humanAlly, swX, swY) <= 2 : false;
          const pool = [...aliveBots].sort((a, b) => distTo(a, swX, swY) - distTo(b, swX, swY));

          // 1 Switch Activator (yields to human if J1 is already standing on the switch!)
          if (!humanOnSwitch && pool.length > 0) {
            const actBot = pool.shift()!;
            if (actBot.id) {
              setDir(actBot.id, {
                role: 'switch_activator',
                targetTile: { x: swX, y: swY },
                engageRadiusTiles: 2, // Prioritize staying alive on switch!
                preferBombBlocks: true,
              });
            }
          }

          // 1 Caravan Guard protects the halted caravan
          if (pool.length > 0) {
            const cg = pool.pop()!;
            if (cg.id) {
              setDir(cg.id, {
                role: 'caravan_guard',
                targetTile: clampGrid(cGx + 1, cGy, mapWidth, mapHeight),
                engageRadiusTiles: 4,
                preferBombBlocks: false,
                trapTile: clampGrid(cGx + 2, cGy, mapWidth, mapHeight),
              });
            }
          }

          // Remaining bots seal the bunker doors as Switch Guards
          for (let i = 0; i < pool.length; i++) {
            const gd = pool[i];
            if (!gd?.id) continue;
            const gx = swX + (i % 2 === 0 ? -2 : 2);
            const gy = swY + 2;
            setDir(gd.id, {
              role: 'switch_guard',
              targetTile: clampGrid(gx, gy, mapWidth, mapHeight),
              engageRadiusTiles: 5,
              preferBombBlocks: true,
              trapTile: clampGrid(gx, swY + 1, mapWidth, mapHeight),
            });
          }
        } else {
          // Beta (Defenders): 2 Chamber Defenders, 1 Interdictor, 1 Caravan Harasser
          const pool = [...aliveBots].sort((a, b) => distTo(a, swX, swY) - distTo(b, swX, swY));
          for (let i = 0; i < Math.min(2, pool.length); i++) {
            const defBot = pool.shift()!;
            if (!defBot.id) continue;
            setDir(defBot.id, {
              role: 'chamber_defender',
              targetTile: clampGrid(swX + (i === 0 ? 0 : 2), swY + 1, mapWidth, mapHeight),
              engageRadiusTiles: 4,
              preferBombBlocks: true, // Actively blow up bunker cover!
              trapTile: clampGrid(swX, swY + 1, mapWidth, mapHeight),
            });
          }
          if (pool.length > 0) {
            const harasser = pool.pop()!;
            if (harasser.id) {
              setDir(harasser.id, {
                role: 'caravan_harasser',
                targetTile: clampGrid(cGx + 1, cGy, mapWidth, mapHeight),
                engageRadiusTiles: 3,
                preferBombBlocks: false,
                objectiveBombTile: { x: cGx, y: cGy },
              });
            }
          }
          for (const inter of pool) {
            if (!inter.id) continue;
            setDir(inter.id, {
              role: 'interdictor',
              targetTile: clampGrid(Math.round((cGx + swX) / 2), Math.round((cGy + swY) / 2), mapWidth, mapHeight),
              engageRadiusTiles: 5,
              preferBombBlocks: true,
            });
          }
        }
      } else {
        // Switch activated -> Escorts surge to push exit, Defenders fall back to block exit!
        const exitX = mapWidth - 3;
        const pool = [...aliveBots];
        for (let i = 0; i < pool.length; i++) {
          const b = pool[i];
          if (!b.id) continue;
          if (team === 'alpha') {
            if (i === 0) {
              setDir(b.id, {
                role: 'vanguard',
                targetTile: clampGrid(blockAhead?.x ?? cGx + 3, blockAhead?.y ?? cGy, mapWidth, mapHeight),
                engageRadiusTiles: 4,
                preferBombBlocks: true,
                objectiveBombTile: blockAhead,
              });
            } else {
              setDir(b.id, {
                role: 'caravan_escort',
                targetTile: clampGrid(cGx + (i === 1 ? 0 : -1), cGy + (i % 2 === 0 ? 1 : -1), mapWidth, mapHeight),
                engageRadiusTiles: 3,
                preferBombBlocks: false,
              });
            }
          } else {
            setDir(b.id, {
              role: i === 0 ? 'caravan_saboteur' : 'front_blocker',
              targetTile: clampGrid(Math.min(exitX, cGx + 3 + i), cGy + (i % 2 === 0 ? 0 : 1), mapWidth, mapHeight),
              engageRadiusTiles: 4,
              preferBombBlocks: false,
              objectiveBombTile: i === 0 ? { x: cGx, y: cGy } : null,
            });
          }
        }
      }
      continue;
    }

    // ------------------------------------------------------------------
    // ACT III — TERRITORIO ENEMIGO (Two Haystack Sectors + Rear infiltrator)
    // ------------------------------------------------------------------
    if (act === 3) {
      const activeHaystacks = (input.haystacks ?? []).filter((h) => h.status !== 'destroyed');
      const primaryHay = activeHaystacks[0] ?? null;
      const secondaryHay = activeHaystacks[1] ?? activeHaystacks[0] ?? null;

      if (team === 'alpha') {
        const pool = [...aliveBots];
        // Detect any enemy infiltrating BEHIND the caravan
        const rearThreat = aliveEnemies.find((e) => playerTile(e).x <= cGx + 1);

        // 1 Rear Escort dedicated to protecting the caravan's back
        const rearEsc = pool.shift();
        if (rearEsc?.id) {
          const threatPt = rearThreat ? playerTile(rearThreat) : null;
          setDir(rearEsc.id, {
            role: 'rear_escort',
            targetTile: threatPt
              ? clampGrid(threatPt.x, threatPt.y, mapWidth, mapHeight)
              : clampGrid(cGx - 1, cGy, mapWidth, mapHeight),
            engageRadiusTiles: 5,
            preferBombBlocks: false,
            priorityHostileId: rearThreat?.id ?? null,
            trapTile: clampGrid(cGx - 2, cGy, mapWidth, mapHeight),
          });
        }

        // 1 Breacher actively flanks & bombs the next surviving haystack sector
        const breacher = pool.shift();
        if (breacher?.id) {
          const flankTarget = primaryHay
            ? clampGrid(primaryHay.gx - 1, primaryHay.gy - 1, mapWidth, mapHeight)
            : clampGrid(cGx + 4, cGy - 4, mapWidth, mapHeight);
          setDir(breacher.id, {
            role: 'breacher',
            targetTile: flankTarget,
            engageRadiusTiles: 4,
            preferBombBlocks: true,
            objectiveBombTile: primaryHay ? { x: primaryHay.gx, y: primaryHay.gy } : null,
          });
        }

        // Remaining push straight ahead to burn the primary haystack (or advance the caravan once clear!)
        for (let i = 0; i < pool.length; i++) {
          const assaulter = pool[i];
          if (!assaulter.id) continue;
          const hayApproach = primaryHay
            ? clampGrid(primaryHay.gx - 1, primaryHay.gy + (i === 0 ? 0 : 1), mapWidth, mapHeight)
            : clampGrid(blockAhead?.x ?? cGx + 3, cGy + (i === 0 ? 0 : 1), mapWidth, mapHeight);
          setDir(assaulter.id, {
            role: 'bridge_assaulter',
            targetTile: hayApproach,
            engageRadiusTiles: primaryHay ? 3 : 4,
            preferBombBlocks: true,
            objectiveBombTile: primaryHay ? { x: primaryHay.gx, y: primaryHay.gy } : blockAhead,
          });
        }
      } else {
        // Beta (Defenders): 1 Rear Infiltrator + 1 Artillery Support + 2 Bridge Line guarding BOTH haystacks!
        const pool = [...aliveBots];
        const infiltrator = pool.shift();
        if (infiltrator?.id) {
          const infPt = playerTile(infiltrator);
          // Swing through outer corridor (y=2 or y=height-3) to hit caravan from BEHIND!
          const flankY = infPt.y <= Math.floor(mapHeight / 2) ? 2 : mapHeight - 3;
          const behindTargetX = infPt.x > cGx - 1 ? Math.max(2, cGx - 2) : cGx - 1;
          const onRearApproach = infPt.x <= cGx && Math.abs(infPt.y - cGy) <= 2;
          setDir(infiltrator.id, {
            role: 'rear_infiltrator',
            targetTile: onRearApproach
              ? clampGrid(cGx - 1, cGy, mapWidth, mapHeight)
              : clampGrid(behindTargetX, flankY, mapWidth, mapHeight),
            engageRadiusTiles: 3, // Stay committed to infiltrating behind the caravan!
            preferBombBlocks: false,
            objectiveBombTile: { x: cGx, y: cGy },
          });
        }

        const artillery = pool.shift();
        if (artillery?.id) {
          const guardHay = secondaryHay ?? primaryHay;
          setDir(artillery.id, {
            role: 'artillery_support',
            targetTile: guardHay
              ? clampGrid(guardHay.gx + 1, guardHay.gy + 1, mapWidth, mapHeight)
              : clampGrid(cGx + 4, cGy + 2, mapWidth, mapHeight),
            engageRadiusTiles: 5,
            preferBombBlocks: false,
            objectiveBombTile: { x: cGx, y: cGy },
          });
        }

        for (let i = 0; i < pool.length; i++) {
          const bl = pool[i];
          if (!bl.id) continue;
          // Prioritize protecting both surviving haystacks (West & East sectors)
          const defendHay = activeHaystacks[i % Math.max(1, activeHaystacks.length)] ?? null;
          setDir(bl.id, {
            role: 'bridge_line',
            targetTile: defendHay
              ? clampGrid(defendHay.gx + (i === 0 ? -1 : 1), defendHay.gy + (i === 0 ? 0 : -1), mapWidth, mapHeight)
              : clampGrid(cGx + 3 + i, cGy + (i === 0 ? 0 : -1), mapWidth, mapHeight),
            engageRadiusTiles: 4,
            preferBombBlocks: false,
            trapTile: defendHay ? clampGrid(defendHay.gx - 2, defendHay.gy, mapWidth, mapHeight) : clampGrid(cGx + 2, cGy, mapWidth, mapHeight),
          });
        }
      }
      continue;
    }

    // ------------------------------------------------------------------
    // ACT IV — LA ÚLTIMA BATALLA (Coordinated duel, scavenger, MVP pressure)
    // ------------------------------------------------------------------
    if (act === 4) {
      const pool = [...aliveBots];
      // Find highest war-score enemy to pressure if leading
      const topEnemy = [...aliveEnemies].sort((a, b) => {
        const sa = computeEscortWarScore(a.id ? warStats?.[a.id] : undefined);
        const sb = computeEscortWarScore(b.id ? warStats?.[b.id] : undefined);
        return sb - sa;
      })[0];

      const earlyGame = actElapsedMs < 20_000;
      if (earlyGame && pool.length >= 2) {
        const scav = pool.shift()!;
        if (scav.id) {
          setDir(scav.id, {
            role: 'scavenger',
            targetTile: clampGrid(Math.floor(mapWidth / 2) + (team === 'alpha' ? -3 : 3), 3, mapWidth, mapHeight),
            engageRadiusTiles: 4,
            preferBombBlocks: true,
          });
        }
      }

      if (topEnemy?.id && pool.length > 0) {
        const hunter = pool.shift()!;
        const tePt = playerTile(topEnemy);
        if (hunter.id) {
          setDir(hunter.id, {
            role: 'mvp_hunter',
            targetTile: tePt,
            engageRadiusTiles: 8,
            preferBombBlocks: true,
            priorityHostileId: topEnemy.id,
          });
        }
      }

      for (let i = 0; i < pool.length; i++) {
        const bot = pool[i];
        if (!bot.id) continue;
        const targetEnemy = aliveEnemies[i % Math.max(1, aliveEnemies.length)];
        const tPt = targetEnemy
          ? playerTile(targetEnemy)
          : { x: Math.floor(mapWidth / 2), y: Math.floor(mapHeight / 2) };
        const isFlank = i % 2 === 1;
        setDir(bot.id, {
          role: isFlank ? 'pincer_flanker' : 'duelist',
          targetTile: isFlank
            ? clampGrid(tPt.x, tPt.y + (tPt.y > mapHeight / 2 ? -3 : 3), mapWidth, mapHeight)
            : tPt,
          engageRadiusTiles: 9,
          preferBombBlocks: true,
          priorityHostileId: targetEnemy?.id ?? null,
        });
      }
      continue;
    }

    // ------------------------------------------------------------------
    // ACT V — EL REY MINERO (Surprise ambush behind destructible crates!)
    // ------------------------------------------------------------------
    if (act === 5 && king && king.alive) {
      const kingDiscovered = input.kingDiscovered ?? true;
      const kingPlayer = players.find((p) => p.id === king.playerId && !p.isDead);
      const midY = Math.floor(mapHeight / 2);
      const homeAnchorX = king.team === 'alpha' ? 3 : mapWidth - 4;
      const kPt = kingPlayer ? playerTile(kingPlayer) : { x: homeAnchorX, y: midY };

      if (team === king.team) {
        const nonKingBots = aliveBots.filter((b) => b.id !== king.playerId);
        const kingBot = aliveBots.find((b) => b.id === king.playerId);

        if (!kingDiscovered) {
          // Hidden ambush phase: stay calmly tucked inside the interior chamber, NEVER blow open crates!
          const patrolPhase = Math.floor(actElapsedMs / 3200) % 4;
          const patrolOffsets: GridPoint[] = [
            { x: 0, y: -1 },
            { x: 0, y: 0 },
            { x: 0, y: 1 },
            { x: 0, y: 0 },
          ];
          const po = patrolOffsets[patrolPhase];
          if (kingBot?.id) {
            setDir(kingBot.id, {
              role: 'king_evasive',
              targetTile: clampGrid(homeAnchorX + po.x, midY + po.y, mapWidth, mapHeight),
              engageRadiusTiles: 0,
              preferBombBlocks: false,
              evadeMode: true,
            });
          }

          const guardOffsets: GridPoint[] = [
            { x: king.team === 'alpha' ? 1 : -1, y: -1 },
            { x: king.team === 'alpha' ? 1 : -1, y: 1 },
            { x: king.team === 'alpha' ? 1 : -1, y: 0 },
          ];
          for (let i = 0; i < nonKingBots.length; i++) {
            const b = nonKingBots[i];
            if (!b.id) continue;
            const off = guardOffsets[i % guardOffsets.length];
            setDir(b.id, {
              role: 'royal_guard',
              targetTile: clampGrid(homeAnchorX + off.x, midY + off.y, mapWidth, mapHeight),
              engageRadiusTiles: 2,
              preferBombBlocks: false,
              trapTile: clampGrid(homeAnchorX + off.x, midY + off.y, mapWidth, mapHeight),
            });
          }
        } else {
          // Ambush revealed! King kites around safe INTERIOR tiles (avoiding corners & edges!)
          const nearestEnemy = [...aliveEnemies].sort(
            (a, b) => distTo(a, kPt.x, kPt.y) - distTo(b, kPt.x, kPt.y)
          )[0];
          const ePt = nearestEnemy ? playerTile(nearestEnemy) : null;

          if (kingBot?.id) {
            const minX = 3;
            const maxX = Math.max(minX, mapWidth - 4);
            const minY = 3;
            const maxY = Math.max(minY, mapHeight - 4);
            const cx = Math.floor(mapWidth / 2);
            let bestTile: GridPoint = { x: cx, y: midY };
            let bestScore = -Infinity;
            for (let ty = minY; ty <= maxY; ty++) {
              for (let tx = minX; tx <= maxX; tx++) {
                if (tiles[ty]?.[tx] !== TileType.EMPTY) continue;
                const dEnemy = ePt ? Math.hypot(tx - ePt.x, ty - ePt.y) : 6;
                const dSelf = Math.hypot(tx - kPt.x, ty - kPt.y);
                const dCenter = Math.hypot(tx - cx, ty - midY);
                // Reward distance from attacker & interior centrality; penalize edge/corner hugging and long trips
                const score = dEnemy * 1.45 - dCenter * 0.48 - Math.abs(dSelf - 2.5) * 0.35;
                if (score > bestScore) {
                  bestScore = score;
                  bestTile = { x: tx, y: ty };
                }
              }
            }
            setDir(kingBot.id, {
              role: 'king_evasive',
              targetTile: bestTile,
              engageRadiusTiles: 2,
              preferBombBlocks: false,
              evadeMode: true,
            });
          }

          for (let i = 0; i < nonKingBots.length; i++) {
            const b = nonKingBots[i];
            if (!b.id) continue;
            if (i < 2) {
              const screenX = ePt ? Math.round((kPt.x * 2 + ePt.x) / 3) : kPt.x + (i === 0 ? -1 : 1);
              const screenY = ePt ? Math.round((kPt.y * 2 + ePt.y) / 3) + (i === 0 ? 0 : 1) : kPt.y + (i === 0 ? -1 : 1);
              setDir(b.id, {
                role: 'royal_guard',
                targetTile: clampGrid(screenX, screenY, mapWidth, mapHeight),
                engageRadiusTiles: 4,
                preferBombBlocks: false,
                trapTile: clampGrid(screenX, screenY, mapWidth, mapHeight),
                priorityHostileId: nearestEnemy?.id ?? null,
              });
            } else {
              const threatPt = ePt ?? kPt;
              setDir(b.id, {
                role: 'royal_interceptor',
                targetTile: threatPt,
                engageRadiusTiles: 5,
                preferBombBlocks: false,
                priorityHostileId: nearestEnemy?.id ?? null,
              });
            }
          }
        }
      } else {
        if (!kingDiscovered) {
          // Attacking team does NOT know where the King is hiding!
          // Spread out and breach destructible crates across rotating sectors to uncover the ambush.
          const waveShift = Math.floor(actElapsedMs / 6500);
          const scanRows = [
            2,
            Math.max(3, midY - 4),
            midY - 2,
            midY,
            midY + 2,
            Math.min(mapHeight - 4, midY + 4),
            mapHeight - 3,
          ];
          const midX = Math.floor(mapWidth / 2);
          for (let i = 0; i < aliveBots.length; i++) {
            const b = aliveBots[i];
            if (!b.id) continue;
            const row = scanRows[(i * 2 + waveShift) % scanRows.length];
            const advanceX = Math.min(
              mapWidth - 5,
              Math.max(4, midX + ((i % 2 === 0 ? 1 : -1) * (3 + (waveShift % 4))))
            );
            setDir(b.id, {
              role: 'king_hunter',
              targetTile: clampGrid(advanceX, row, mapWidth, mapHeight),
              engageRadiusTiles: 3,
              preferBombBlocks: true,
              prioritizeKingId: null,
              priorityHostileId: null,
            });
          }
        } else {
          // King discovered! Converge in pincer on the revealed King!
          for (let i = 0; i < aliveBots.length; i++) {
            const b = aliveBots[i];
            if (!b.id) continue;
            const isFlanker = i >= 2;
            const offsetX = isFlanker ? (i % 2 === 0 ? -2 : 2) : 0;
            const offsetY = isFlanker ? (i % 2 === 0 ? -2 : 2) : 0;
            setDir(b.id, {
              role: isFlanker ? 'king_flanker' : 'king_hunter',
              targetTile: clampGrid(kPt.x + offsetX, kPt.y + offsetY, mapWidth, mapHeight),
              engageRadiusTiles: 9,
              preferBombBlocks: true,
              prioritizeKingId: king.playerId,
              priorityHostileId: king.playerId,
            });
          }
        }
      }
    }
  }

  return directives;
}

export function resolveEscortBotDirective(
  botId: string | undefined,
  input: EscortBotPlannerInput
): EscortBotDirective | null {
  if (!botId) return null;
  const map = resolveEscortSquadDirectives(input);
  return map.get(botId) ?? null;
}

export function getEscortCaravanDamageStage(hp: number, maxHp: number): 0 | 1 | 2 | 3 {
  if (maxHp <= 0) return 3;
  const ratio = hp / maxHp;
  if (ratio >= 0.85) return 0; // Intact
  if (ratio >= 0.55) return 1; // Lightly scorched
  if (ratio >= 0.28) return 2; // Heavily cracked & smoking
  return 3; // Critical ember damage
}

export function getEscortCaravanWearStage(wearHits: number): 0 | 1 | 2 | 3 {
  if (wearHits >= 12) return 3;
  if (wearHits >= 7) return 2;
  if (wearHits >= 3) return 1;
  return 0;
}

/**
 * Picks a fair respawn tile for Escolta 4v4. Defenders never spawn right on top
 * of the caravan during the final stretch — prefer the bastion pocket farthest
 * from the caravan when multiple spawn pads exist.
 */
export function pickEscortRespawnTile(params: {
  team: 'alpha' | 'beta';
  slotIdx: number;
  baseSpawns: readonly GridPoint[];
  caravan: EscortCaravanState | null;
}): GridPoint {
  const { team, slotIdx, baseSpawns, caravan } = params;
  if (baseSpawns.length === 0) return { x: 2, y: 7 };
  if (team === 'beta' && caravan) {
    const sorted = [...baseSpawns].sort((a, b) => {
      const da = Math.hypot(a.x - caravan.gx, a.y - caravan.gy);
      const db = Math.hypot(b.x - caravan.gx, b.y - caravan.gy);
      return db - da;
    });
    const topPool = sorted.slice(0, Math.min(2, sorted.length));
    return topPool[slotIdx % topPool.length];
  }
  return baseSpawns[slotIdx % baseSpawns.length] ?? baseSpawns[0];
}
