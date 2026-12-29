import {
  CapabilityId,
  CtfClassId,
  CtfFlagState,
  CtfMapLayoutId,
  GeneratedMapData,
  GridPoint,
  PlayerState,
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

export const CTF_MAP_WIDTH = 29;
export const CTF_MAP_HEIGHT = 15;
export const CTF_RESPAWN_DELAY_MS = 2600;
export const CTF_RESPAWN_INVINCIBLE_MS = 2000;
export const CTF_FLAG_AUTO_RETURN_MS = 15_000;
export const CTF_DEFAULT_TARGET_CAPTURES = 3;
export const CTF_TARGET_CAPTURE_OPTIONS = [1, 2, 3, 5] as const;

export type CtfConcreteLayoutId = Exclude<CtfMapLayoutId, 'auto'>;

export interface CtfMapLayoutDef {
  id: CtfMapLayoutId;
  label: string;
  shortLabel: string;
  sizeLabel: string;
  strategyHint: string;
  width: number;
  height: number;
}

export const CTF_CONCRETE_LAYOUT_IDS: readonly CtfConcreteLayoutId[] = [
  'lanes',
  'fortress',
  'bridge',
  'labyrinth',
  'arena_blitz',
] as const;

export const CTF_MAP_LAYOUT_ORDER: readonly CtfMapLayoutId[] = [
  'auto',
  ...CTF_CONCRETE_LAYOUT_IDS,
] as const;

export const CTF_MAP_LAYOUTS: Record<CtfMapLayoutId, CtfMapLayoutDef> = {
  auto: {
    id: 'auto',
    label: 'Arena Aleatoria',
    shortLabel: 'Auto',
    sizeLabel: 'Variada',
    strategyHint: 'Rota automáticamente entre los 5 mapas estratégicos.',
    width: 29,
    height: 15,
  },
  lanes: {
    id: 'lanes',
    label: '3 Carriles Tácticos',
    shortLabel: '3 Carriles',
    sizeLabel: '29×15',
    strategyHint: 'Tres rutas paralelas con cruces rápidos para ataques coordinados.',
    width: 29,
    height: 15,
  },
  fortress: {
    id: 'fortress',
    label: 'Ciudadelas Gemelas',
    shortLabel: 'Ciudadela',
    sizeLabel: '29×15',
    strategyHint: 'Bastiones fortificados y portones rompibles; premia brechas y defensa.',
    width: 29,
    height: 15,
  },
  bridge: {
    id: 'bridge',
    label: 'Puentes de Flanqueo',
    shortLabel: 'Puentes',
    sizeLabel: '29×17',
    strategyHint: 'Muro central con 3 puentes clave para emboscadas y engaños.',
    width: 29,
    height: 17,
  },
  labyrinth: {
    id: 'labyrinth',
    label: 'Búnker Emboscada',
    shortLabel: 'Búnker',
    sizeLabel: '27×17',
    strategyHint: 'Cámaras escalonadas y cobertura densa; favorece Visor y lanzamientos.',
    width: 27,
    height: 17,
  },
  arena_blitz: {
    id: 'arena_blitz',
    label: 'Coliseo Abierto',
    shortLabel: 'Coliseo',
    sizeLabel: '25×13',
    strategyHint: 'Arena compacta y abierta de ritmo veloz para carreras agresivas.',
    width: 25,
    height: 13,
  },
};

export function getCtfMapLayoutDef(id?: CtfMapLayoutId | null): CtfMapLayoutDef {
  if (id && id in CTF_MAP_LAYOUTS) return CTF_MAP_LAYOUTS[id];
  return CTF_MAP_LAYOUTS.auto;
}

export function resolveCtfMapLayout(
  layoutId: CtfMapLayoutId | undefined,
  seed: string
): CtfMapLayoutDef & { id: CtfConcreteLayoutId } {
  if (layoutId && layoutId !== 'auto' && layoutId in CTF_MAP_LAYOUTS) {
    return CTF_MAP_LAYOUTS[layoutId] as CtfMapLayoutDef & { id: CtfConcreteLayoutId };
  }
  const idx = hashSeed(`${seed}|ctfLayout`) % CTF_CONCRETE_LAYOUT_IDS.length;
  const picked = CTF_CONCRETE_LAYOUT_IDS[idx] ?? 'lanes';
  return CTF_MAP_LAYOUTS[picked] as CtfMapLayoutDef & { id: CtfConcreteLayoutId };
}

export interface CtfClassDef {
  id: CtfClassId;
  name: string;
  shortLabel: string;
  role: string;
  accentColor: string;
  pros: string;
  cons: string;
  speed: number;
  maxBombs: number;
  bombRange: number;
  maxHealth: number;
  startsWithShield: boolean;
  visionLevel: number;
  capabilities: readonly CapabilityId[];
  signatureTrap: import('./types').PressureTrapKind;
}

export const CTF_CLASS_ORDER: readonly CtfClassId[] = [
  'runner',
  'artillery',
  'sapper',
  'sentinel',
  'tactician',
] as const;

export const CTF_CLASSES: Record<CtfClassId, CtfClassDef> = {
  runner: {
    id: 'runner',
    name: 'Corredor',
    shortLabel: 'CORREDOR',
    role: 'Portador ágil',
    accentColor: '#38bdf8',
    pros: 'Vel. máx (3.45) · Patear · +1 Visor',
    cons: '1 ♥ · 1 bomba · Alcance 2',
    speed: 3.45,
    maxBombs: 1,
    bombRange: 2,
    maxHealth: 1,
    startsWithShield: false,
    visionLevel: 1,
    capabilities: ['KICK'],
    signatureTrap: 'fog_emitter',
  },
  artillery: {
    id: 'artillery',
    name: 'Artillero',
    shortLabel: 'ARTILLERO',
    role: 'Largo alcance',
    accentColor: '#fb923c',
    pros: 'Alcance 4 · 2 bombas · Agarrar/Lanzar',
    cons: '1 ♥ · Vel. baja (2.45) · Sin patear',
    speed: 2.45,
    maxBombs: 2,
    bombRange: 4,
    maxHealth: 1,
    startsWithShield: false,
    visionLevel: 0,
    capabilities: ['GRAB', 'THROW'],
    signatureTrap: 'magnet_field',
  },
  sapper: {
    id: 'sapper',
    name: 'Zapador',
    shortLabel: 'ZAPADOR',
    role: 'Control de zona',
    accentColor: '#fbbf24',
    pros: '3 bombas · Patear + Agarrar',
    cons: '1 ♥ · Vel. moderada (2.6) · Alcance 2',
    speed: 2.6,
    maxBombs: 3,
    bombRange: 2,
    maxHealth: 1,
    startsWithShield: false,
    visionLevel: 0,
    capabilities: ['KICK', 'GRAB'],
    signatureTrap: 'snare_vines',
  },
  sentinel: {
    id: 'sentinel',
    name: 'Centinela',
    shortLabel: 'CENTINELA',
    role: 'Control y defensa',
    accentColor: '#34d399',
    pros: 'Patear + Agarrar/Lanzar · 2 bombas · Alc. 3',
    cons: '1 ♥ · Vel. lenta (2.35) · Sin visor',
    speed: 2.35,
    maxBombs: 2,
    bombRange: 3,
    maxHealth: 1,
    startsWithShield: false,
    visionLevel: 0,
    capabilities: ['KICK', 'GRAB', 'THROW'],
    signatureTrap: 'turret',
  },
  tactician: {
    id: 'tactician',
    name: 'Táctico',
    shortLabel: 'TÁCTICO',
    role: 'Reconocimiento',
    accentColor: '#c084fc',
    pros: '+2 Visor · Alcance 3 · 2 bombas · Patear',
    cons: '1 ♥ · Sin agarrar ni lanzar',
    speed: 2.9,
    maxBombs: 2,
    bombRange: 3,
    maxHealth: 1,
    startsWithShield: false,
    visionLevel: 2,
    capabilities: ['KICK'],
    signatureTrap: 'decoy_clone',
  },
};

export function getCtfClassDef(id?: CtfClassId | null): CtfClassDef {
  if (id && id in CTF_CLASSES) return CTF_CLASSES[id];
  return CTF_CLASSES.tactician;
}

export function pickSquadBotCtfClasses(playerClassId: CtfClassId): {
  alphaBotClasses: CtfClassId[];
  betaBotClasses: CtfClassId[];
} {
  const remaining = CTF_CLASS_ORDER.filter((id) => id !== playerClassId);
  // Diverse 3-bot alpha support + balanced 4-bot beta squad
  const alphaBotClasses: CtfClassId[] = [
    remaining[0] ?? 'sentinel',
    remaining[1] ?? 'runner',
    remaining[2] ?? 'artillery',
  ];
  const betaBotClasses: CtfClassId[] = [
    playerClassId,
    remaining[0] ?? 'sentinel',
    remaining[1] ?? 'runner',
    remaining[2] ?? 'sapper',
  ];
  return { alphaBotClasses, betaBotClasses };
}

export function applyCtfClassLoadout(
  player: Pick<
    PlayerState,
    | 'speed'
    | 'maxBombs'
    | 'bombRange'
    | 'health'
    | 'maxHealth'
    | 'hasShield'
    | 'visionLevel'
    | 'capabilities'
    | 'ctfClassId'
    | 'activeBombVariant'
  > &
    Partial<
      Pick<
        PlayerState,
        'equippedTrapKind' | 'equippedTrapCharges' | 'equippedTrapMaxCharges'
      >
    >,
  classId: CtfClassId
): void {
  const def = getCtfClassDef(classId);
  player.ctfClassId = def.id;
  player.speed = def.speed;
  player.maxBombs = def.maxBombs;
  player.bombRange = def.bombRange;
  player.maxHealth = def.maxHealth;
  player.health = def.maxHealth;
  player.hasShield = def.startsWithShield;
  player.visionLevel = def.visionLevel;
  player.capabilities = [...def.capabilities];
  player.activeBombVariant = 'classic';
  player.equippedTrapKind = def.signatureTrap;
  player.equippedTrapMaxCharges = 1;
  player.equippedTrapCharges = 1;
}

export interface CtfBaseLayout {
  alphaBase: GridPoint;
  betaBase: GridPoint;
  alphaSpawns: GridPoint[];
  betaSpawns: GridPoint[];
}

export function getCtfBaseLayout(width = CTF_MAP_WIDTH, height = CTF_MAP_HEIGHT): CtfBaseLayout {
  const midY = Math.floor(height / 2);
  return {
    alphaBase: { x: 2, y: midY },
    betaBase: { x: width - 3, y: midY },
    alphaSpawns: [
      { x: 1, y: 2 },
      { x: 1, y: height - 3 },
      { x: 3, y: midY - 2 },
      { x: 3, y: midY + 2 },
    ],
    betaSpawns: [
      { x: width - 2, y: 2 },
      { x: width - 2, y: height - 3 },
      { x: width - 4, y: midY - 2 },
      { x: width - 4, y: midY + 2 },
    ],
  };
}

/**
 * Generates an exclusive, horizontally elongated, strictly left-right & top-bottom symmetric
 * 4v4 Capture-the-Flag arena with distinct strategic layouts and ZERO powerups/traps.
 */
export function generateCtfMap(params: {
  seed: string;
  wallTheme?: WallThemeId;
  layoutId?: CtfMapLayoutId;
}): GeneratedMapData & {
  ctfBases: CtfBaseLayout;
  ctfLayout: CtfMapLayoutDef & { id: CtfConcreteLayoutId };
} {
  const ctfLayout = resolveCtfMapLayout(params.layoutId, params.seed);
  const width = ctfLayout.width;
  const height = ctfLayout.height;
  const wallTheme: WallThemeId = params.wallTheme ?? 'stone';
  const biome = getWorldBiomeByTheme(wallTheme);
  const rng = createSeededRng(hashSeed(`${params.seed}|ctf4v4|${ctfLayout.id}`));
  const bases = getCtfBaseLayout(width, height);

  const tiles: TileType[][] = Array.from({ length: height }, () =>
    Array.from({ length: width }, () => TileType.EMPTY)
  );
  const voidMask: boolean[][] = Array.from({ length: height }, () =>
    Array.from({ length: width }, () => false)
  );

  // Outer perimeter solid walls
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (x === 0 || y === 0 || x === width - 1 || y === height - 1) {
        tiles[y][x] = TileType.WALL;
      }
    }
  }

  const protectedBaseCells = new Set<string>();
  for (const pt of [...bases.alphaSpawns, ...bases.betaSpawns, bases.alphaBase, bases.betaBase]) {
    protectedBaseCells.add(`${pt.x},${pt.y}`);
  }

  const mirrorSetTile = (x: number, y: number, tile: TileType): void => {
    const mx = width - 1 - x;
    const my = height - 1 - y;
    const pts: GridPoint[] = [
      { x, y },
      { x: mx, y },
      { x, y: my },
      { x: mx, y: my },
    ];
    for (const p of pts) {
      if (p.x > 0 && p.y > 0 && p.x < width - 1 && p.y < height - 1) {
        if (tile === TileType.WALL && protectedBaseCells.has(`${p.x},${p.y}`)) continue;
        tiles[p.y][p.x] = tile;
      }
    }
  };
  const mirrorSetWall = (x: number, y: number): void => mirrorSetTile(x, y, TileType.WALL);

  const halfW = Math.floor(width / 2);
  const halfH = Math.floor(height / 2);

  // Reserve guaranteed open cells (bases, flag pedestals, spawns, immediate exits)
  const reservedOpen = new Set<string>();
  const markReserved = (x: number, y: number): void => {
    const mx = width - 1 - x;
    const my = height - 1 - y;
    reservedOpen.add(`${x},${y}`);
    reservedOpen.add(`${mx},${y}`);
    reservedOpen.add(`${x},${my}`);
    reservedOpen.add(`${mx},${my}`);
  };

  for (let y = 1; y <= 3; y++) markReserved(1, y);
  for (let y = Math.max(1, halfH - 1); y <= halfH; y++) {
    for (let x = 1; x <= 4; x++) markReserved(x, y);
  }
  for (const sp of [...bases.alphaSpawns, ...bases.betaSpawns, bases.alphaBase, bases.betaBase]) {
    markReserved(sp.x, sp.y);
    markReserved(sp.x + 1, sp.y);
    markReserved(sp.x - 1, sp.y);
    markReserved(sp.x, sp.y + 1);
    markReserved(sp.x, sp.y - 1);
  }

  let blockProbBase = 0.52;
  let blockProbMidRow = 0.34;
  let blockProbInnerBase = 0.4;

  if (ctfLayout.id === 'lanes') {
    // Balanced 3 horizontal lanes + flank connectors
    mirrorSetWall(4, 3);
    mirrorSetWall(4, 4);
    mirrorSetWall(4, 5);
    mirrorSetWall(1, 5);

    const pillarCols = [6, 8, 10, 12, 14];
    const pillarRows = [2, 4, 6];
    for (const px of pillarCols) {
      for (const py of pillarRows) {
        if (px === 14 && py === 6) continue;
        if (px === 10 && py === 4) continue;
        if (px === 6 && py === 2) continue;
        mirrorSetWall(px, py);
      }
    }
    mirrorSetWall(13, 5);

    for (let x = 1; x < width - 1; x++) {
      if (x % 3 !== 0) markReserved(x, 1);
    }
  } else if (ctfLayout.id === 'fortress') {
    // Fortified base bastions + breachable courtyard gates + twin midfield bunkers
    mirrorSetWall(5, 2);
    mirrorSetWall(5, 3);
    mirrorSetWall(5, 4);
    mirrorSetWall(5, 5);
    mirrorSetWall(1, 5);
    mirrorSetWall(2, 4);
    mirrorSetWall(4, 2);

    // Midfield defensive bastions & duel pillars
    const fortressWalls: Array<[number, number]> = [
      [8, 3], [8, 4], [8, 6],
      [10, 2], [10, 5],
      [12, 3], [12, 4], [12, 6],
      [14, 2], [14, 5],
    ];
    for (const [wx, wy] of fortressWalls) mirrorSetWall(wx, wy);

    // Guaranteed open flank tunnel along y=1..2 around base exterior
    for (let x = 1; x <= 6; x++) markReserved(x, 1);
    markReserved(5, 6);
    markReserved(5, halfH);

    // Destructible fortress gates placed deterministically at key breach points
    mirrorSetTile(5, 6, TileType.BLOCK);
    mirrorSetTile(6, 7, TileType.BLOCK);
    mirrorSetTile(13, 4, TileType.BLOCK);
    blockProbBase = 0.54;
    blockProbMidRow = 0.42;
    blockProbInnerBase = 0.28;
  } else if (ctfLayout.id === 'bridge') {
    // Central dividing wall with 3 strategic bridges (north y=2..3, center y=midY-1..midY+1, south mirrored)
    for (let y = 1; y <= halfH; y++) {
      const isNorthBridge = y === 2 || y === 3;
      const isCenterBridge = y >= halfH - 1;
      if (!isNorthBridge && !isCenterBridge) {
        mirrorSetWall(halfW, y);
      } else {
        markReserved(halfW, y);
        markReserved(halfW - 1, y);
      }
    }

    // Open staging plazas + tactical cover pillars on each half
    mirrorSetWall(4, 4);
    mirrorSetWall(4, 5);
    mirrorSetWall(1, 5);
    const bridgePillars: Array<[number, number]> = [
      [7, 3], [7, 6],
      [9, 2], [9, 5], [9, 7],
      [11, 4], [12, 6],
    ];
    for (const [wx, wy] of bridgePillars) mirrorSetWall(wx, wy);

    // Keep bridge approaches clear of random permanent soft-locks, seed light bridge crates
    markReserved(halfW - 1, 2);
    markReserved(halfW - 1, halfH);
    blockProbBase = 0.45;
    blockProbMidRow = 0.3;
    blockProbInnerBase = 0.35;
  } else if (ctfLayout.id === 'labyrinth') {
    // Staggered tactical chambers & L-shaped baffles (27x17)
    mirrorSetWall(4, 3);
    mirrorSetWall(4, 4);
    mirrorSetWall(1, 5);

    const labBaffles: Array<[number, number]> = [
      [6, 2], [6, 3], [7, 2],
      [6, 6], [7, 6],
      [9, 4], [9, 5], [10, 4],
      [9, 7],
      [11, 2], [11, 3],
      [12, 6], [13, 5],
    ];
    for (const [wx, wy] of labBaffles) mirrorSetWall(wx, wy);

    blockProbBase = 0.64;
    blockProbMidRow = 0.48;
    blockProbInnerBase = 0.46;
  } else if (ctfLayout.id === 'arena_blitz') {
    // Compact high-tempo coliseum (25x13) with wide lanes & low destructible cover
    mirrorSetWall(4, 3);
    mirrorSetWall(4, 4);

    const blitzPillars: Array<[number, number]> = [
      [6, 2], [6, 4],
      [9, 2], [9, 4],
      [12, 2], [12, 4],
    ];
    for (const [wx, wy] of blitzPillars) mirrorSetWall(wx, wy);

    // Keep outer & central blitz lanes mostly open
    for (let x = 1; x < width - 1; x++) {
      if (x % 4 !== 0) markReserved(x, 1);
      if (x % 3 !== 0) markReserved(x, halfH);
    }
    blockProbBase = 0.28;
    blockProbMidRow = 0.2;
    blockProbInnerBase = 0.22;
  }

  // Fill symmetric destructible blocks for cover and breaching strategy
  for (let y = 1; y <= halfH; y++) {
    for (let x = 4; x <= halfW; x++) {
      if (tiles[y][x] !== TileType.EMPTY) continue;
      if (reservedOpen.has(`${x},${y}`)) continue;
      const inCenterRow = y === halfH;
      const prob = x <= 5 ? blockProbInnerBase : inCenterRow ? blockProbMidRow : blockProbBase;
      if (rng() < prob) {
        const mx = width - 1 - x;
        const my = height - 1 - y;
        const pts: GridPoint[] = [
          { x, y },
          { x: mx, y },
          { x, y: my },
          { x: mx, y: my },
        ];
        for (const p of pts) {
          if (tiles[p.y]?.[p.x] === TileType.EMPTY && !reservedOpen.has(`${p.x},${p.y}`)) {
            tiles[p.y][p.x] = TileType.BLOCK;
          }
        }
      }
    }
  }

  // Force exact symmetry on all spawns & flag pedestals
  for (const pt of [...bases.alphaSpawns, ...bases.betaSpawns, bases.alphaBase, bases.betaBase]) {
    tiles[pt.y][pt.x] = TileType.EMPTY;
  }

  // Safety verification: ensure alphaBase can reach betaBase through non-wall tiles
  const visited = new Set<string>([`${bases.alphaBase.x},${bases.alphaBase.y}`]);
  const bfsQueue: GridPoint[] = [bases.alphaBase];
  let connected = false;
  while (bfsQueue.length > 0) {
    const cur = bfsQueue.shift()!;
    if (cur.x === bases.betaBase.x && cur.y === bases.betaBase.y) {
      connected = true;
      break;
    }
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      if (nx <= 0 || ny <= 0 || nx >= width - 1 || ny >= height - 1) continue;
      if (tiles[ny][nx] === TileType.WALL) continue;
      const key = `${nx},${ny}`;
      if (visited.has(key)) continue;
      visited.add(key);
      bfsQueue.push({ x: nx, y: ny });
    }
  }
  if (!connected) {
    for (let x = bases.alphaBase.x; x <= bases.betaBase.x; x++) {
      if (tiles[halfH][x] === TileType.WALL) {
        mirrorSetTile(x, halfH, TileType.EMPTY);
      }
    }
  }

  const floorResult = generateBiomeFloorLayers(tiles, voidMask, 'classic', `${params.seed}|ctfFloor|${ctfLayout.id}`, {
    hazardKind: 'none',
    spawnSafePoints: [...bases.alphaSpawns, ...bases.betaSpawns, bases.alphaBase, bases.betaBase],
  });
  const wallThemeResult = generateBiomeWallThemes(
    tiles,
    voidMask,
    floorResult.floorTiles,
    floorResult.platformOverlays,
    'classic',
    `${params.seed}|ctfWalls|${ctfLayout.id}`,
    wallTheme
  );

  // Interleave spawn points: [alpha0, alpha1, alpha2, alpha3, beta0, beta1, beta2, beta3]
  const spawnPoints = [...bases.alphaSpawns, ...bases.betaSpawns];

  return {
    width,
    height,
    seed: params.seed,
    worldIndex: biome.worldIndex,
    worldName: biome.name,
    bossType: biome.bossType,
    destructibleVariant: hashSeed(`${params.seed}|dest`) % 4,
    wallTheme,
    wallThemes: wallThemeResult.wallThemes,
    floorTheme: wallTheme,
    shape: 'rect',
    tiles,
    voidMask,
    floorTiles: floorResult.floorTiles,
    floorRotations: floorResult.floorRotations,
    platformOverlays: floorResult.platformOverlays,
    rails: [],
    spawnPoints,
    castleLayout: null,
    platform: null,
    playerSpawn: bases.alphaSpawns[0],
    enemySpawns: [],
    itemSpawns: [],
    trampolines: [],
    ctfBases: bases,
    ctfLayout,
  };
}

export interface CtfMatchState {
  targetCaptures: number;
  captures: { alpha: number; beta: number };
  flags: { alpha: CtfFlagState; beta: CtfFlagState };
}

export type CtfFlagEvent =
  | { kind: 'pickup'; flagTeam: 'alpha' | 'beta'; playerId: string; playerName: string; team: 'alpha' | 'beta'; gx: number; gy: number }
  | { kind: 'return'; flagTeam: 'alpha' | 'beta'; playerId: string; playerName: string; team: 'alpha' | 'beta'; gx: number; gy: number }
  | { kind: 'auto_return'; flagTeam: 'alpha' | 'beta'; gx: number; gy: number }
  | { kind: 'capture'; scoringTeam: 'alpha' | 'beta'; playerId: string; playerName: string; capturesAlpha: number; capturesBeta: number };

export function createInitialCtfState(
  bases: Pick<CtfBaseLayout, 'alphaBase' | 'betaBase'>,
  targetCaptures = CTF_DEFAULT_TARGET_CAPTURES
): CtfMatchState {
  const clampedTarget = Math.max(1, Math.min(9, Math.round(targetCaptures)));
  return {
    targetCaptures: clampedTarget,
    captures: { alpha: 0, beta: 0 },
    flags: {
      alpha: {
        team: 'alpha',
        baseGx: bases.alphaBase.x,
        baseGy: bases.alphaBase.y,
        gx: bases.alphaBase.x,
        gy: bases.alphaBase.y,
        status: 'at_base',
        carrierPlayerId: null,
        droppedTimerMs: 0,
      },
      beta: {
        team: 'beta',
        baseGx: bases.betaBase.x,
        baseGy: bases.betaBase.y,
        gx: bases.betaBase.x,
        gy: bases.betaBase.y,
        status: 'at_base',
        carrierPlayerId: null,
        droppedTimerMs: 0,
      },
    },
  };
}

export function getPlayerCarriedFlagTeam(
  state: CtfMatchState,
  playerId?: string | null
): 'alpha' | 'beta' | null {
  if (!playerId) return null;
  if (state.flags.alpha.status === 'carried' && state.flags.alpha.carrierPlayerId === playerId) {
    return 'alpha';
  }
  if (state.flags.beta.status === 'carried' && state.flags.beta.carrierPlayerId === playerId) {
    return 'beta';
  }
  return null;
}

export function dropPlayerCarriedFlag(
  state: CtfMatchState,
  player: Pick<PlayerState, 'id' | 'x' | 'y' | 'width' | 'height'>,
  tileSize = 48
): CtfFlagState | null {
  const carriedTeam = getPlayerCarriedFlagTeam(state, player.id);
  if (!carriedTeam) return null;
  const flag = state.flags[carriedTeam];
  flag.gx = Math.max(1, Math.floor((player.x + player.width / 2) / tileSize));
  flag.gy = Math.max(1, Math.floor((player.y + player.height / 2) / tileSize));
  flag.status = 'dropped';
  flag.carrierPlayerId = null;
  flag.droppedTimerMs = CTF_FLAG_AUTO_RETURN_MS;
  return flag;
}

export function stepCtfMatchState(
  state: CtfMatchState,
  players: ReadonlyArray<
    Pick<PlayerState, 'id' | 'name' | 'team' | 'isDead' | 'isDowned' | 'x' | 'y' | 'width' | 'height'>
  >,
  dtMs: number,
  tileSize = 48
): { events: CtfFlagEvent[]; winnerTeam: 'alpha' | 'beta' | null } {
  const events: CtfFlagEvent[] = [];
  let winnerTeam: 'alpha' | 'beta' | null = null;

  // 1. Update carried flag coordinates & drop if carrier died/disappeared
  for (const team of ['alpha', 'beta'] as const) {
    const flag = state.flags[team];
    if (flag.status === 'carried') {
      const carrier = players.find((p) => p.id === flag.carrierPlayerId);
      if (!carrier || carrier.isDead || carrier.isDowned) {
        if (carrier) {
          flag.gx = Math.max(1, Math.floor((carrier.x + carrier.width / 2) / tileSize));
          flag.gy = Math.max(1, Math.floor((carrier.y + carrier.height / 2) / tileSize));
        }
        flag.status = 'dropped';
        flag.carrierPlayerId = null;
        flag.droppedTimerMs = CTF_FLAG_AUTO_RETURN_MS;
      } else {
        flag.gx = Math.floor((carrier.x + carrier.width / 2) / tileSize);
        flag.gy = Math.floor((carrier.y + carrier.height / 2) / tileSize);
      }
    } else if (flag.status === 'dropped') {
      flag.droppedTimerMs = Math.max(0, flag.droppedTimerMs - dtMs);
      if (flag.droppedTimerMs <= 0) {
        flag.gx = flag.baseGx;
        flag.gy = flag.baseGy;
        flag.status = 'at_base';
        flag.carrierPlayerId = null;
        events.push({ kind: 'auto_return', flagTeam: team, gx: flag.baseGx, gy: flag.baseGy });
      }
    }
  }

  // 2. Process alive player interactions with flags & bases
  for (const p of players) {
    if (p.isDead || p.isDowned || !p.id) continue;
    if (p.team !== 'alpha' && p.team !== 'beta') continue;
    const myTeam = p.team;
    const enemyTeam = myTeam === 'alpha' ? 'beta' : 'alpha';
    const pcx = p.x + p.width / 2;
    const pcy = p.y + p.height / 2;
    const pgx = Math.floor(pcx / tileSize);
    const pgy = Math.floor(pcy / tileSize);
    const isAtTile = (gx: number, gy: number): boolean => {
      if (pgx === gx && pgy === gy) return true;
      const tcx = (gx + 0.5) * tileSize;
      const tcy = (gy + 0.5) * tileSize;
      return Math.hypot(pcx - tcx, pcy - tcy) <= tileSize * 0.62;
    };

    const ownFlag = state.flags[myTeam];
    const enemyFlag = state.flags[enemyTeam];

    // Touch own dropped flag -> return immediately to base
    if (ownFlag.status === 'dropped' && isAtTile(ownFlag.gx, ownFlag.gy)) {
      ownFlag.gx = ownFlag.baseGx;
      ownFlag.gy = ownFlag.baseGy;
      ownFlag.status = 'at_base';
      ownFlag.carrierPlayerId = null;
      ownFlag.droppedTimerMs = 0;
      events.push({
        kind: 'return',
        flagTeam: myTeam,
        playerId: p.id,
        playerName: p.name ?? 'Bomber',
        team: myTeam,
        gx: ownFlag.baseGx,
        gy: ownFlag.baseGy,
      });
    }

    // Touch enemy flag -> pick it up if available
    if (enemyFlag.status !== 'carried' && isAtTile(enemyFlag.gx, enemyFlag.gy)) {
      enemyFlag.status = 'carried';
      enemyFlag.carrierPlayerId = p.id;
      enemyFlag.droppedTimerMs = 0;
      events.push({
        kind: 'pickup',
        flagTeam: enemyTeam,
        playerId: p.id,
        playerName: p.name ?? 'Bomber',
        team: myTeam,
        gx: pgx,
        gy: pgy,
      });
    }

    // Score capture upon bringing the enemy flag back onto own base pedestal
    if (
      enemyFlag.status === 'carried' &&
      enemyFlag.carrierPlayerId === p.id &&
      isAtTile(ownFlag.baseGx, ownFlag.baseGy)
    ) {
      state.captures[myTeam] += 1;
      enemyFlag.status = 'at_base';
      enemyFlag.carrierPlayerId = null;
      enemyFlag.gx = enemyFlag.baseGx;
      enemyFlag.gy = enemyFlag.baseGy;
      enemyFlag.droppedTimerMs = 0;
      events.push({
        kind: 'capture',
        scoringTeam: myTeam,
        playerId: p.id,
        playerName: p.name ?? 'Bomber',
        capturesAlpha: state.captures.alpha,
        capturesBeta: state.captures.beta,
      });
      if (state.captures[myTeam] >= state.targetCaptures && !winnerTeam) {
        winnerTeam = myTeam;
      }
    }
  }

  return { events, winnerTeam };
}

export type CtfBotRole =
  | 'carrier'
  | 'return_own_flag'
  | 'intercept_carrier'
  | 'grab_dropped_enemy'
  | 'escort'
  | 'defend'
  | 'attack';

export interface CtfBotDirective {
  role: CtfBotRole;
  targetTile: GridPoint;
  engageEnemiesNearTarget: boolean;
}

/**
 * Coordinates 4-player CTF bot roles dynamically across each team:
 * - Carriers sprint straight back to own base to deposit immediately.
 * - When own flag is stolen/dropped, closest teammates intercept enemy carrier / recover own flag.
 * - When enemy flag is dropped, closest attacker rushes to grab it.
 * - One teammate guards own base/flag against intruders while others escort friendly carrier or attack enemy base.
 */
export function resolveCtfBotDirective(params: {
  bot: Pick<PlayerState, 'id' | 'team' | 'ctfClassId' | 'x' | 'y' | 'width' | 'height' | 'isDead' | 'isDowned'>;
  allPlayers: ReadonlyArray<
    Pick<PlayerState, 'id' | 'team' | 'ctfClassId' | 'x' | 'y' | 'width' | 'height' | 'isDead' | 'isDowned'>
  >;
  ctfState: CtfMatchState;
  tileSize?: number;
  mapWidth?: number;
  mapHeight?: number;
}): CtfBotDirective | null {
  const {
    bot,
    allPlayers,
    ctfState,
    tileSize = 48,
    mapWidth = CTF_MAP_WIDTH,
    mapHeight = CTF_MAP_HEIGHT,
  } = params;
  if (!bot.id || (bot.team !== 'alpha' && bot.team !== 'beta')) return null;

  const myTeam = bot.team;
  const enemyTeam = myTeam === 'alpha' ? 'beta' : 'alpha';
  const ownFlag = ctfState.flags[myTeam];
  const enemyFlag = ctfState.flags[enemyTeam];
  const clampX = (tx: number): number => Math.max(1, Math.min(mapWidth - 2, tx));
  const clampY = (ty: number): number => Math.max(1, Math.min(mapHeight - 2, ty));
  const distTo = (tx: number, ty: number, p: Pick<PlayerState, 'x' | 'y' | 'width' | 'height'>): number => {
    const px = Math.floor((p.x + p.width / 2) / tileSize);
    const py = Math.floor((p.y + p.height / 2) / tileSize);
    return Math.abs(tx - px) + Math.abs(ty - py);
  };

  // 1. Carrying the enemy flag -> sprint straight onto own base pedestal!
  if (enemyFlag.status === 'carried' && enemyFlag.carrierPlayerId === bot.id) {
    return {
      role: 'carrier',
      targetTile: { x: ownFlag.baseGx, y: ownFlag.baseGy },
      engageEnemiesNearTarget: false,
    };
  }

  const aliveAllies = allPlayers.filter(
    (p) => p.team === myTeam && !p.isDead && !p.isDowned && p.id !== enemyFlag.carrierPlayerId
  );
  const aliveBotAllies = aliveAllies.filter((p) => p.id);

  // 2. Own flag is dropped -> nearest teammate recovers it immediately
  if (ownFlag.status === 'dropped') {
    const sorted = [...aliveBotAllies].sort(
      (a, b) => distTo(ownFlag.gx, ownFlag.gy, a) - distTo(ownFlag.gx, ownFlag.gy, b)
    );
    if (sorted[0]?.id === bot.id || sorted[1]?.id === bot.id) {
      return {
        role: 'return_own_flag',
        targetTile: { x: ownFlag.gx, y: ownFlag.gy },
        engageEnemiesNearTarget: true,
      };
    }
  }

  // 3. Own flag is carried by an enemy -> closest 2 teammates intercept the carrier!
  if (ownFlag.status === 'carried' && ownFlag.carrierPlayerId) {
    const sorted = [...aliveBotAllies].sort(
      (a, b) => distTo(ownFlag.gx, ownFlag.gy, a) - distTo(ownFlag.gx, ownFlag.gy, b)
    );
    if (sorted[0]?.id === bot.id || sorted[1]?.id === bot.id) {
      return {
        role: 'intercept_carrier',
        targetTile: { x: ownFlag.gx, y: ownFlag.gy },
        engageEnemiesNearTarget: true,
      };
    }
  }

  // 4. Enemy flag is dropped -> nearest available teammate grabs it
  if (enemyFlag.status === 'dropped') {
    const sorted = [...aliveBotAllies].sort(
      (a, b) => distTo(enemyFlag.gx, enemyFlag.gy, a) - distTo(enemyFlag.gx, enemyFlag.gy, b)
    );
    if (sorted[0]?.id === bot.id) {
      return {
        role: 'grab_dropped_enemy',
        targetTile: { x: enemyFlag.gx, y: enemyFlag.gy },
        engageEnemiesNearTarget: true,
      };
    }
  }

  // 5. Friendly teammate is carrying the enemy flag -> closest teammate leads ahead, second shields/intercepts pursuers!
  if (enemyFlag.status === 'carried' && enemyFlag.carrierPlayerId) {
    const sorted = [...aliveBotAllies].sort(
      (a, b) => distTo(enemyFlag.gx, enemyFlag.gy, a) - distTo(enemyFlag.gx, enemyFlag.gy, b)
    );
    if (sorted[0]?.id === bot.id) {
      const leadX = clampX(enemyFlag.gx + (myTeam === 'alpha' ? -2 : 2));
      return {
        role: 'escort',
        targetTile: {
          x: leadX,
          y: clampY(enemyFlag.gy),
        },
        engageEnemiesNearTarget: true,
      };
    }
    if (sorted[1]?.id === bot.id) {
      const nearestPursuer = allPlayers
        .filter(
          (p) =>
            p.team === enemyTeam &&
            !p.isDead &&
            !p.isDowned &&
            distTo(enemyFlag.gx, enemyFlag.gy, p) <= 6
        )
        .sort((a, b) => distTo(enemyFlag.gx, enemyFlag.gy, a) - distTo(enemyFlag.gx, enemyFlag.gy, b))[0];
      if (nearestPursuer) {
        return {
          role: 'escort',
          targetTile: {
            x: clampX(Math.floor((nearestPursuer.x + nearestPursuer.width / 2) / tileSize)),
            y: clampY(Math.floor((nearestPursuer.y + nearestPursuer.height / 2) / tileSize)),
          },
          engageEnemiesNearTarget: true,
        };
      }
      const rearX = clampX(enemyFlag.gx + (myTeam === 'alpha' ? 1 : -1));
      const wingY = clampY(enemyFlag.gy + (enemyFlag.gy >= Math.floor(mapHeight / 2) ? -1 : 1));
      return {
        role: 'escort',
        targetTile: { x: rearX, y: wingY },
        engageEnemiesNearTarget: true,
      };
    }
  }

  // 6. Designate 1 Base Defender (prefer sentinel/sapper or closest to own base)
  const defendersSorted = [...aliveBotAllies].sort((a, b) => {
    const aDefBias = a.ctfClassId === 'sentinel' ? -6 : a.ctfClassId === 'sapper' ? -3 : 0;
    const bDefBias = b.ctfClassId === 'sentinel' ? -6 : b.ctfClassId === 'sapper' ? -3 : 0;
    return (
      distTo(ownFlag.baseGx, ownFlag.baseGy, a) +
      aDefBias -
      (distTo(ownFlag.baseGx, ownFlag.baseGy, b) + bDefBias)
    );
  });
  if (defendersSorted[0]?.id === bot.id) {
    const intruder = allPlayers.find(
      (p) =>
        p.team === enemyTeam &&
        !p.isDead &&
        !p.isDowned &&
        distTo(ownFlag.baseGx, ownFlag.baseGy, p) <= 8
    );
    if (intruder) {
      return {
        role: 'defend',
        targetTile: {
          x: clampX(Math.floor((intruder.x + intruder.width / 2) / tileSize)),
          y: clampY(Math.floor((intruder.y + intruder.height / 2) / tileSize)),
        },
        engageEnemiesNearTarget: true,
      };
    }
    if (
      enemyFlag.status === 'carried' &&
      enemyFlag.carrierPlayerId &&
      Math.abs(enemyFlag.gx - ownFlag.baseGx) + Math.abs(enemyFlag.gy - ownFlag.baseGy) <= 11
    ) {
      const screenX = clampX(ownFlag.baseGx + (myTeam === 'alpha' ? 4 : -4));
      const screenY = clampY(Math.round((ownFlag.baseGy + enemyFlag.gy) / 2));
      return {
        role: 'defend',
        targetTile: { x: screenX, y: screenY },
        engageEnemiesNearTarget: true,
      };
    }
    const guardOffsetX = myTeam === 'alpha' ? 2 : -2;
    return {
      role: 'defend',
      targetTile: { x: clampX(ownFlag.baseGx + guardOffsetX), y: clampY(ownFlag.baseGy) },
      engageEnemiesNearTarget: true,
    };
  }

  // 7. Attackers push enemy flag using coordinated multi-lane flanks until closing in
  const distToEnemyFlag = distTo(enemyFlag.gx, enemyFlag.gy, bot);
  if (enemyFlag.status === 'at_base' && distToEnemyFlag > 5) {
    const attackersSorted = aliveBotAllies
      .filter((p) => p.id !== defendersSorted[0]?.id)
      .sort((a, b) => (a.id ?? '').localeCompare(b.id ?? ''));
    const attackIndex = Math.max(0, attackersSorted.findIndex((p) => p.id === bot.id));
    const laneSlot = attackIndex % 3;
    if (laneSlot !== 0) {
      const flankY = laneSlot === 1
        ? Math.max(2, Math.floor(mapHeight * 0.2))
        : Math.min(mapHeight - 3, Math.floor(mapHeight * 0.8));
      const approachX = clampX(enemyFlag.baseGx + (myTeam === 'alpha' ? -3 : 3));
      return {
        role: 'attack',
        targetTile: { x: approachX, y: clampY(flankY) },
        engageEnemiesNearTarget: true,
      };
    }
  }

  return {
    role: 'attack',
    targetTile: { x: enemyFlag.gx, y: enemyFlag.gy },
    engageEnemiesNearTarget: true,
  };
}

export function resolveCtfWinner(
  state: CtfMatchState,
  players: ReadonlyArray<Pick<PlayerState, 'team' | 'kills' | 'score'>>,
  byTimeout: boolean
): {
  winner: 'alpha' | 'beta' | 'draw';
  victory: boolean;
  causeLabel: string;
  bannerLabel: string;
} {
  const { alpha, beta } = state.captures;
  if (alpha > beta) {
    return {
      winner: 'alpha',
      victory: true,
      causeLabel: `Capturas: Azul ${alpha} - ${beta} Rojo`,
      bannerLabel: `¡EQUIPO AZUL GANA (${alpha} - ${beta})!`,
    };
  }
  if (beta > alpha) {
    return {
      winner: 'beta',
      victory: false,
      causeLabel: `Capturas: Rojo ${beta} - ${alpha} Azul`,
      bannerLabel: `¡EQUIPO ROJO GANA (${beta} - ${alpha})!`,
    };
  }
  if (byTimeout) {
    const alphaKills = players.filter((p) => p.team === 'alpha').reduce((acc, p) => acc + (p.kills ?? 0), 0);
    const betaKills = players.filter((p) => p.team === 'beta').reduce((acc, p) => acc + (p.kills ?? 0), 0);
    if (alphaKills !== betaKills) {
      const winner = alphaKills > betaKills ? 'alpha' : 'beta';
      return {
        winner,
        victory: winner === 'alpha',
        causeLabel: `Desempate por bajas (${alphaKills} vs ${betaKills})`,
        bannerLabel: winner === 'alpha' ? '¡EQUIPO AZUL GANA POR BAJAS!' : '¡EQUIPO ROJO GANA POR BAJAS!',
      };
    }
  }
  return {
    winner: 'draw',
    victory: false,
    causeLabel: `Empate en capturas (${alpha} - ${beta})`,
    bannerLabel: '¡EMPATE TÉCNICO!',
  };
}
