import { BossTypeId, GridPoint, TileType } from './types';

export type BossTelegraphKind =
  | 'web_cross'
  | 'frost_nova'
  | 'magma_ring'
  | 'spore_burst'
  | 'coral_wave'
  | 'shadow_lance'
  | 'sand_spiral';

export interface BossTelegraphZone {
  id: string;
  bossType: BossTypeId;
  kind: BossTelegraphKind;
  cells: GridPoint[];
  elapsedMs: number;
  durationMs: number;
  color: string;
  label: string;
  damage: number;
  stunMs: number;
  breaksBlocks?: boolean;
  delaysBombsMs?: number;
}

export interface BossTelegraphSpec {
  kind: BossTelegraphKind;
  color: string;
  label: string;
  durationMs: number;
  damage: number;
  stunMs: number;
  breaksBlocks: boolean;
  delaysBombsMs: number;
  cooldownMs: number;
}

export function getBossTelegraphSpec(
  bossType: BossTypeId,
  phase: 1 | 2 | 3
): BossTelegraphSpec {
  const speedScale = phase === 3 ? 0.78 : phase === 2 ? 0.88 : 1;
  const cdScale = phase === 3 ? 0.72 : phase === 2 ? 0.86 : 1;
  switch (bossType) {
    case 'BOSS_ARANA':
      return {
        kind: 'web_cross',
        color: '#fb7185',
        label: '¡RED CARMESÍ!',
        durationMs: Math.round(980 * speedScale),
        damage: 1,
        stunMs: 900,
        breaksBlocks: false,
        delaysBombsMs: 0,
        cooldownMs: Math.round(4800 * cdScale),
      };
    case 'BOSS_HIELO':
      return {
        kind: 'frost_nova',
        color: '#38bdf8',
        label: '¡NOVA GLACIAL!',
        durationMs: Math.round(1040 * speedScale),
        damage: 1,
        stunMs: 1150,
        breaksBlocks: false,
        delaysBombsMs: 1200,
        cooldownMs: Math.round(5200 * cdScale),
      };
    case 'BOSS_VOLCAN':
      return {
        kind: 'magma_ring',
        color: '#f97316',
        label: '¡FISURA VOLCÁNICA!',
        durationMs: Math.round(1020 * speedScale),
        damage: 1,
        stunMs: 0,
        breaksBlocks: true,
        delaysBombsMs: 0,
        cooldownMs: Math.round(4700 * cdScale),
      };
    case 'BOSS_MUSGO':
      return {
        kind: 'spore_burst',
        color: '#4ade80',
        label: '¡ESPORAS TÓXICAS!',
        durationMs: Math.round(1000 * speedScale),
        damage: 1,
        stunMs: 750,
        breaksBlocks: false,
        delaysBombsMs: 0,
        cooldownMs: Math.round(5400 * cdScale),
      };
    case 'BOSS_CORAL':
      return {
        kind: 'coral_wave',
        color: '#2dd4bf',
        label: '¡OLA ABISAL!',
        durationMs: Math.round(960 * speedScale),
        damage: 1,
        stunMs: 650,
        breaksBlocks: false,
        delaysBombsMs: 0,
        cooldownMs: Math.round(4600 * cdScale),
      };
    case 'BOSS_OBSIDIANA':
      return {
        kind: 'shadow_lance',
        color: '#c084fc',
        label: '¡LANZA SOMBRÍA!',
        durationMs: Math.round(920 * speedScale),
        damage: 1,
        stunMs: 0,
        breaksBlocks: true,
        delaysBombsMs: 0,
        cooldownMs: Math.round(4400 * cdScale),
      };
    case 'BOSS_ARENA':
    default:
      return {
        kind: 'sand_spiral',
        color: '#facc15',
        label: '¡REMOLINO ÁUREO!',
        durationMs: Math.round(990 * speedScale),
        damage: 1,
        stunMs: 550,
        breaksBlocks: false,
        delaysBombsMs: 0,
        cooldownMs: Math.round(4900 * cdScale),
      };
  }
}

/**
 * Computes a unique, readable ground-telegraphed pattern for every biome boss.
 * Always filters out out-of-bounds cells and solid WALL tiles so players have fair cover.
 */
export function computeBossTelegraphCells(params: {
  bossType: BossTypeId;
  bossTile: GridPoint;
  targetTile: GridPoint;
  phase: 1 | 2 | 3;
  tiles: TileType[][];
}): GridPoint[] {
  const { bossType, bossTile, targetTile, phase, tiles } = params;
  const h = tiles.length;
  const w = tiles[0]?.length ?? 0;
  if (w === 0 || h === 0) return [];

  const cells: GridPoint[] = [];
  const seen = new Set<string>();
  const push = (gx: number, gy: number) => {
    if (gx <= 0 || gy <= 0 || gx >= w - 1 || gy >= h - 1) return;
    if (tiles[gy]?.[gx] === TileType.WALL) return;
    const k = `${gx},${gy}`;
    if (seen.has(k)) return;
    seen.add(k);
    cells.push({ x: gx, y: gy });
  };

  if (bossType === 'BOSS_ARANA') {
    // Diagonal silk X centered on player + tighter cross on phase 3
    const reach = phase === 3 ? 3 : 2;
    push(targetTile.x, targetTile.y);
    for (let s = 1; s <= reach; s++) {
      push(targetTile.x + s, targetTile.y + s);
      push(targetTile.x - s, targetTile.y + s);
      push(targetTile.x + s, targetTile.y - s);
      push(targetTile.x - s, targetTile.y - s);
    }
    if (phase >= 2) {
      push(targetTile.x + 1, targetTile.y);
      push(targetTile.x - 1, targetTile.y);
      push(targetTile.x, targetTile.y + 1);
      push(targetTile.x, targetTile.y - 1);
    }
  } else if (bossType === 'BOSS_HIELO') {
    // Expanding diamond frost nova around the boss (gives clear outer safe space)
    const radius = phase === 3 ? 3 : 2;
    for (let dy = -radius; dy <= radius; dy++) {
      for (let dx = -radius; dx <= radius; dx++) {
        const dist = Math.abs(dx) + Math.abs(dy);
        if (dist >= 1 && dist <= radius) {
          push(bossTile.x + dx, bossTile.y + dy);
        }
      }
    }
  } else if (bossType === 'BOSS_VOLCAN') {
    // Targeted lava cross + corner craters in phase 3
    const reach = phase === 3 ? 3 : 2;
    push(targetTile.x, targetTile.y);
    const dirs = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];
    for (const [dx, dy] of dirs) {
      for (let s = 1; s <= reach; s++) {
        const gx = targetTile.x + dx * s;
        const gy = targetTile.y + dy * s;
        if (tiles[gy]?.[gx] === TileType.WALL) break;
        push(gx, gy);
      }
    }
    if (phase >= 2) {
      push(targetTile.x + 1, targetTile.y + 1);
      push(targetTile.x - 1, targetTile.y - 1);
    }
  } else if (bossType === 'BOSS_MUSGO') {
    // Toxic spore checkerboard ring around target (plenty of safe adjacent tiles)
    const r = phase === 3 ? 3 : 2;
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if ((Math.abs(dx) + Math.abs(dy)) % 2 === 0 && (dx !== 0 || dy !== 0 || phase >= 2)) {
          push(targetTile.x + dx, targetTile.y + dy);
        }
      }
    }
  } else if (bossType === 'BOSS_CORAL') {
    // Tidal wave sweeping along dominant axis from boss toward target
    const horizontal = Math.abs(targetTile.x - bossTile.x) >= Math.abs(targetTile.y - bossTile.y);
    const length = phase === 3 ? 6 : 5;
    if (horizontal) {
      const dirX = targetTile.x >= bossTile.x ? 1 : -1;
      for (let s = 1; s <= length; s++) {
        const gx = bossTile.x + dirX * s;
        push(gx, bossTile.y);
        if (phase >= 2 || s % 2 === 1) {
          push(gx, bossTile.y - 1);
          push(gx, bossTile.y + 1);
        }
      }
    } else {
      const dirY = targetTile.y >= bossTile.y ? 1 : -1;
      for (let s = 1; s <= length; s++) {
        const gy = bossTile.y + dirY * s;
        push(bossTile.x, gy);
        if (phase >= 2 || s % 2 === 1) {
          push(bossTile.x - 1, gy);
          push(bossTile.x + 1, gy);
        }
      }
    }
  } else if (bossType === 'BOSS_OBSIDIANA') {
    // Piercing shadow lance beam locked onto dominant cardinal direction from boss
    const horizontal = Math.abs(targetTile.x - bossTile.x) >= Math.abs(targetTile.y - bossTile.y);
    const dx = horizontal ? (targetTile.x >= bossTile.x ? 1 : -1) : 0;
    const dy = horizontal ? 0 : targetTile.y >= bossTile.y ? 1 : -1;
    const maxLen = phase === 3 ? 9 : 7;
    for (let s = 1; s <= maxLen; s++) {
      const gx = bossTile.x + dx * s;
      const gy = bossTile.y + dy * s;
      if (tiles[gy]?.[gx] === TileType.WALL) break;
      push(gx, gy);
    }
    if (phase === 3) {
      // Cross perpendicular lance in enraged phase 3
      for (const [pdx, pdy] of [
        [-dy, dx],
        [dy, -dx],
      ]) {
        for (let s = 1; s <= 4; s++) {
          const gx = bossTile.x + pdx * s;
          const gy = bossTile.y + pdy * s;
          if (tiles[gy]?.[gx] === TileType.WALL) break;
          push(gx, gy);
        }
      }
    }
  } else {
    // BOSS_ARENA: golden sand vortex ring around player (leaves center safe in phase 1!)
    const ringPoints: Array<[number, number]> = [
      [2, 0], [-2, 0], [0, 2], [0, -2],
      [1, 1], [-1, 1], [1, -1], [-1, -1],
    ];
    for (const [dx, dy] of ringPoints) {
      push(targetTile.x + dx, targetTile.y + dy);
    }
    if (phase >= 2) {
      push(targetTile.x + 1, targetTile.y);
      push(targetTile.x - 1, targetTile.y);
      push(targetTile.x, targetTile.y + 1);
      push(targetTile.x, targetTile.y - 1);
    }
    if (phase === 3) {
      push(targetTile.x + 2, targetTile.y + 2);
      push(targetTile.x - 2, targetTile.y - 2);
    }
  }

  return cells;
}

export function createBossTelegraphZone(params: {
  id: string;
  bossType: BossTypeId;
  bossTile: GridPoint;
  targetTile: GridPoint;
  phase: 1 | 2 | 3;
  tiles: TileType[][];
}): BossTelegraphZone | null {
  const spec = getBossTelegraphSpec(params.bossType, params.phase);
  const cells = computeBossTelegraphCells(params);
  if (cells.length === 0) return null;
  return {
    id: params.id,
    bossType: params.bossType,
    kind: spec.kind,
    cells,
    elapsedMs: 0,
    durationMs: spec.durationMs,
    color: spec.color,
    label: spec.label,
    damage: spec.damage,
    stunMs: spec.stunMs,
    breaksBlocks: spec.breaksBlocks,
    delaysBombsMs: spec.delaysBombsMs,
  };
}

export function stepBossTelegraphs(
  zones: readonly BossTelegraphZone[],
  dtMs: number
): { active: BossTelegraphZone[]; triggered: BossTelegraphZone[] } {
  const active: BossTelegraphZone[] = [];
  const triggered: BossTelegraphZone[] = [];
  if (dtMs <= 0) {
    return { active: [...zones], triggered };
  }
  for (const z of zones) {
    z.elapsedMs += dtMs;
    if (z.elapsedMs >= z.durationMs) {
      triggered.push(z);
    } else {
      active.push(z);
    }
  }
  return { active, triggered };
}
