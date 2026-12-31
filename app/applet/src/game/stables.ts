import { MapProp, MapPropKind } from './mapProps';
import { GridPoint, TileType, WallThemeId } from './types';

export type StableEstablishmentKind = 'stable' | 'abandoned_stable';

export interface StableEstablishment {
  kind: StableEstablishmentKind;
  x: number;
  y: number;
  width: number;
  height: number;
  props: MapProp[];
  accessPoints: GridPoint[];
}

/**
   * Generates procedural stables or abandoned stables within open map sectors,
   * incorporating corrals, fences, troughs, hay, tools, and visual markers
   * using exclusively existing sprite assets from the map prop catalog.
   */
export function generateStableEstablishments(params: {
  width: number;
  height: number;
  tiles: TileType[][];
  voidMask?: boolean[][];
  seed: number;
  wallTheme?: WallThemeId;
  existingProps?: MapProp[];
  maxCount?: number;
}): StableEstablishment[] {
  const { width, height, tiles, voidMask, seed, existingProps = [], maxCount = 2 } = params;
  const establishments: StableEstablishment[] = [];
  const occupiedKeys = new Set<string>();

  for (const p of existingProps) {
    occupiedKeys.add(`${p.gx},${p.gy}`);
  }

  // Simple deterministic pseudo-random generator
  let s = seed >>> 0;
  const rng = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), s | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  // Determine potential candidate regions (e.g. 6x5 or 5x5 blocks)
  const candidateRegions: Array<{ x: number; y: number; kind: StableEstablishmentKind }> = [
    { x: 3, y: 3, kind: 'stable' },
    { x: width - 9, y: height - 8, kind: 'abandoned_stable' },
    { x: Math.floor(width * 0.55), y: 3, kind: 'stable' },
    { x: 3, y: Math.floor(height * 0.55), kind: 'abandoned_stable' },
  ];

  for (const reg of candidateRegions) {
    if (establishments.length >= maxCount) break;
    const stableWidth = 6;
    const stableHeight = 5;
    if (reg.x + stableWidth >= width - 2 || reg.y + stableHeight >= height - 2) continue;

    // Check if region is open (no walls, no voids)
    let isOpen = true;
    for (let ry = reg.y; ry < reg.y + stableHeight; ry++) {
      for (let rx = reg.x; rx < reg.x + stableWidth; rx++) {
        if (tiles[ry]?.[rx] === TileType.WALL || voidMask?.[ry]?.[rx]) {
          isOpen = false;
          break;
        }
      }
      if (!isOpen) break;
    }

    if (!isOpen) continue;

    const props: MapProp[] = [];
    const accessPoints: GridPoint[] = [];

    if (reg.kind === 'stable') {
      // 1. Establos: Functional rural building for mount accommodation
      // Perimeter fences / boxes using crate_small, barrel_deco, pillar_broken
      // Water troughs (bebederos) using ash_cauldron or barrel_deco
      // Feed troughs & hay (depósitos de heno) using hollow_log, log, stump
      // Tools & equipment using weapon_rack, mine_sign, banner

      // Corral fence perimeter (top and bottom rows, left and right columns)
      for (let rx = reg.x; rx < reg.x + stableWidth; rx++) {
        props.push({ gx: rx, gy: reg.y, kind: 'crate_small' });
        props.push({ gx: rx, gy: reg.y + stableHeight - 1, kind: 'barrel_deco' });
      }
      for (let ry = reg.y + 1; ry < reg.y + stableHeight - 1; ry++) {
        props.push({ gx: reg.x, gy: ry, kind: 'pillar_broken' });
        props.push({ gx: reg.x + stableWidth - 1, gy: ry, kind: 'pillar_broken' });
      }

      // Interior boxes, troughs, and hay storage
      props.push({ gx: reg.x + 2, gy: reg.y + 1, kind: 'ash_cauldron' }); // Water trough
      props.push({ gx: reg.x + 3, gy: reg.y + 1, kind: 'hollow_log' }); // Hay storage
      props.push({ gx: reg.x + 4, gy: reg.y + 1, kind: 'weapon_rack' }); // Tools & gear
      props.push({ gx: reg.x + 2, gy: reg.y + 3, kind: 'log' }); // Feed log
      props.push({ gx: reg.x + 4, gy: reg.y + 3, kind: 'banner' }); // Stable banner

      // Wide access & path connection points (front and sides)
      accessPoints.push({ x: reg.x + Math.floor(stableWidth / 2), y: reg.y + stableHeight });
      accessPoints.push({ x: reg.x - 1, y: reg.y + Math.floor(stableHeight / 2) });
    } else {
      // 2. Establos abandonados: Deteriorated version
      // Broken fences, damaged wood/pillars, invasive vegetation, scattered hay, abandoned equipment
      for (let rx = reg.x; rx < reg.x + stableWidth; rx++) {
        if (rng() < 0.6) props.push({ gx: rx, gy: reg.y, kind: 'cobble_rubble' });
        if (rng() < 0.5) props.push({ gx: rx, gy: reg.y + stableHeight - 1, kind: 'charred_stump' });
      }
      for (let ry = reg.y + 1; ry < reg.y + stableHeight - 1; ry++) {
        if (rng() < 0.7) props.push({ gx: reg.x, gy: ry, kind: 'pillar_broken' });
        if (rng() < 0.4) props.push({ gx: reg.x + stableWidth - 1, gy: ry, kind: 'bone_pile' });
      }

      // Invasive vegetation and scattered remnants
      props.push({ gx: reg.x + 2, gy: reg.y + 1, kind: 'fern_cluster' });
      props.push({ gx: reg.x + 3, gy: reg.y + 1, kind: 'moss_rocks' });
      props.push({ gx: reg.x + 4, gy: reg.y + 1, kind: 'cracked_slab' });
      props.push({ gx: reg.x + 2, gy: reg.y + 3, kind: 'hollow_log' });
      props.push({ gx: reg.x + 3, gy: reg.y + 3, kind: 'bush' });
    }

    // Mark occupied keys
    for (const p of props) {
      occupiedKeys.add(`${p.gx},${p.gy}`);
    }

    establishments.push({
      kind: reg.kind,
      x: reg.x,
      y: reg.y,
      width: stableWidth,
      height: stableHeight,
      props,
      accessPoints,
    });
  }

  return establishments;
}
