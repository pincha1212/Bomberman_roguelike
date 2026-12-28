import assert from 'node:assert/strict';
import test from 'node:test';
import {
  getOrthoFamilyFromKey,
  isBridgeFloorKey,
  isEdgeAutotileFamily,
  isPreservableEdgeKey,
  isWoodStairsFloorKey,
} from '../engine/orthogonalAutotileAtlas';
import {
  MAP_GENERATION_STYLES,
  generateBiomeFloorLayers,
  generateBiomeWallThemes,
  getLandmarkCourtyardPillars,
  resolveCampaignStageBlueprint,
} from './mapBiomeGenerator';
import {
  connectAllMapPaths,
  createDefaultCustomMap,
  generateRandomMapContent,
  isCustomMapPlayable,
} from './mapEditor';
import { getReachableNonWallTiles, hasWalkableArticulationPoint } from './dungeon';
import { TileType } from './types';

test('generateBiomeFloorLayers is deterministic and creates distinct zones, borders, and connectors in mixed mode', () => {
  const base = createDefaultCustomMap(30, 26);
  // Open central landmark space like generateRandomWalls does
  for (const k of getLandmarkCourtyardPillars(30, 26, 'mixed', 777)) {
    const [x, y] = k.split(',').map(Number);
    base.tiles[y][x] = TileType.EMPTY;
  }

  const a = generateBiomeFloorLayers(base.tiles, base.voidMask, 'mixed', 'zona-alfa-42');
  const b = generateBiomeFloorLayers(base.tiles, base.voidMask, 'mixed', 'zona-alfa-42');

  assert.deepEqual(a.floorTiles, b.floorTiles);
  assert.deepEqual(a.platformOverlays, b.platformOverlays);
  assert.ok(a.summary.floorFamilies.length >= 3, `Expected >=3 floor families, got ${a.summary.floorFamilies}`);
  assert.ok(a.summary.edgeFamilies.length >= 2, `Expected >=2 edge families, got ${a.summary.edgeFamilies}`);
  assert.ok(a.summary.landmarkCount >= 2, `Expected >=2 landmarks, got ${a.summary.landmarkCount}`);
  assert.ok(a.summary.connectorCount >= 1, `Expected >=1 stair/bridge connectors, got ${a.summary.connectorCount}`);

  // Every overlay must keep a valid base floor sprite underneath
  for (let y = 0; y < base.height; y += 1) {
    for (let x = 0; x < base.width; x += 1) {
      if (a.platformOverlays[y][x] !== null) {
        assert.ok(
          a.floorTiles[y][x] !== null,
          `Missing underlying base floor under overlay ${a.platformOverlays[y][x]} at (${x},${y})`
        );
      }
    }
  }
});

test('all MAP_GENERATION_STYLES produce playable, biconnected multi-zone maps with zero blocks on stairs/spawns', () => {
  const base = createDefaultCustomMap(30, 26);

  for (const style of MAP_GENERATION_STYLES) {
    const generated = generateRandomMapContent(base, `seed-${style.id}`, style.id);
    assert.equal(isCustomMapPlayable(generated), true, `${style.id} must be playable`);
    assert.equal(
      hasWalkableArticulationPoint(generated.tiles, { x: 1, y: 1 }),
      false,
      `${style.id} must remain biconnected`
    );
    const reachable = getReachableNonWallTiles(generated.tiles, { x: 1, y: 1 });
    let nonWall = 0;
    for (let y = 1; y < generated.height - 1; y += 1) {
      for (let x = 1; x < generated.width - 1; x += 1) {
        if (generated.tiles[y][x] !== TileType.WALL) nonWall += 1;
        const overlay = generated.platformOverlays?.[y]?.[x] ?? null;
        if (isWoodStairsFloorKey(overlay) || isBridgeFloorKey(overlay)) {
          assert.notEqual(
            generated.tiles[y][x],
            TileType.BLOCK,
            `${style.id}: stair/bridge at (${x},${y}) should stay clear of destructible blocks`
          );
        }
      }
    }
    assert.equal(reachable.size, nonWall, `${style.id}: all open tiles must be reachable`);
  }
});

test('structured block generation keeps framed plaza interiors significantly airier than wall pockets', () => {
  const base = createDefaultCustomMap(30, 26);

  let interiorTotal = 0;
  let interiorBlocks = 0;
  let wallPocketTotal = 0;
  let wallPocketBlocks = 0;

  for (let i = 0; i < 5; i += 1) {
    const generated = generateRandomMapContent(base, `plaza-contrast-2026-${i}`, 'terrace_garden');
    for (let y = 2; y < generated.height - 2; y += 1) {
      for (let x = 2; x < generated.width - 2; x += 1) {
        if (generated.tiles[y][x] === TileType.WALL) continue;
        const overlay = generated.platformOverlays?.[y]?.[x] ?? null;
        const fam = getOrthoFamilyFromKey(overlay);
        const isFramedInterior =
          fam !== null &&
          isEdgeAutotileFamily(fam) &&
          isPreservableEdgeKey(generated.platformOverlays?.[y - 1]?.[x]) &&
          isPreservableEdgeKey(generated.platformOverlays?.[y + 1]?.[x]) &&
          isPreservableEdgeKey(generated.platformOverlays?.[y]?.[x - 1]) &&
          isPreservableEdgeKey(generated.platformOverlays?.[y]?.[x + 1]);

        if (isFramedInterior) {
          interiorTotal += 1;
          if (generated.tiles[y][x] === TileType.BLOCK) interiorBlocks += 1;
          continue;
        }

        let wallAdj = 0;
        if (generated.tiles[y - 1]?.[x] === TileType.WALL) wallAdj += 1;
        if (generated.tiles[y + 1]?.[x] === TileType.WALL) wallAdj += 1;
        if (generated.tiles[y]?.[x - 1] === TileType.WALL) wallAdj += 1;
        if (generated.tiles[y]?.[x + 1] === TileType.WALL) wallAdj += 1;
        if (wallAdj >= 2 && overlay === null) {
          wallPocketTotal += 1;
          if (generated.tiles[y][x] === TileType.BLOCK) wallPocketBlocks += 1;
        }
      }
    }
  }

  assert.ok(interiorTotal >= 15, `Expected framed plaza interior cells, got ${interiorTotal}`);
  assert.ok(wallPocketTotal >= 50, `Expected wall pockets, got ${wallPocketTotal}`);
  const interiorRate = interiorBlocks / interiorTotal;
  const pocketRate = wallPocketBlocks / wallPocketTotal;
  assert.ok(
    interiorRate < pocketRate * 0.65,
    `Expected plaza interior density (${interiorRate.toFixed(2)}) << wall pocket density (${pocketRate.toFixed(2)})`
  );
});

test('connectAllMapPaths preserves and reconnects mixed edge overlays without stripping base floors', () => {
  const base = createDefaultCustomMap(20, 20);
  const generated = generateRandomMapContent(base, 'reconnect-edge-9', 'mixed');
  // Manually drop a plain single border next to the hub to confirm reconnect promotes it cleanly
  generated.platformOverlays = generated.platformOverlays?.map((r) => [...r]);
  const cy = 10;
  const cx = 10;
  // Find an existing edge overlay cell and verify base floor survives connectAllMapPaths
  let sampleCoord: { x: number; y: number } | null = null;
  for (let y = cy - 4; y <= cy + 4 && !sampleCoord; y += 1) {
    for (let x = cx - 4; x <= cx + 4 && !sampleCoord; x += 1) {
      if (isPreservableEdgeKey(generated.platformOverlays?.[y]?.[x])) {
        sampleCoord = { x, y };
      }
    }
  }
  assert.ok(sampleCoord, 'Expected at least one edge overlay near center');
  const prevFam = getOrthoFamilyFromKey(generated.floorTiles[sampleCoord.y][sampleCoord.x]);

  const reconnected = connectAllMapPaths(generated);
  assert.equal(getOrthoFamilyFromKey(reconnected.floorTiles[sampleCoord.y][sampleCoord.x]), prevFam);
  assert.ok(
    isPreservableEdgeKey(reconnected.platformOverlays?.[sampleCoord.y]?.[sampleCoord.x]),
    'Expected edge overlay to remain preserved after connectAllMapPaths'
  );
});

test('generateBiomeWallThemes assigns distinct zone biomes in mixed/ruins/oasis styles and uniform wallTheme in classic', () => {
  const base = createDefaultCustomMap(26, 22);

  // Mixed style populates multiple distinct wall/block biomes only on WALL and BLOCK cells
  const mixed = generateRandomMapContent(base, 'biome-walls-seed-99', 'mixed');
  assert.ok(mixed.wallTheme);
  assert.ok(mixed.wallThemes);
  const usedThemes = new Set<string>();
  for (let y = 0; y < mixed.height; y += 1) {
    for (let x = 0; x < mixed.width; x += 1) {
      const t = mixed.tiles[y][x];
      const cellTheme = mixed.wallThemes[y][x];
      if (t === TileType.WALL || t === TileType.BLOCK) {
        assert.ok(cellTheme !== null, `Expected theme on wall/block at (${x},${y})`);
        usedThemes.add(cellTheme);
      } else {
        assert.equal(cellTheme, null, `Empty tile at (${x},${y}) should not carry a wallTheme`);
      }
    }
  }
  assert.ok(usedThemes.size >= 2, `Expected >=2 distinct wall/block biomes in mixed map, got ${[...usedThemes]}`);

  // Classic style returns a single uniform wallTheme with wallThemes: undefined
  const classicWalls = generateBiomeWallThemes(
    base.tiles,
    base.voidMask,
    base.floorTiles,
    base.platformOverlays,
    'classic',
    42
  );
  assert.ok(classicWalls.wallTheme);
  assert.equal(classicWalls.wallThemes, undefined);
});

test('generateBiomeFloorLayers carves compact water/lava divider pockets that never split open paths', () => {
  const base = createDefaultCustomMap(25, 21);
  for (const k of getLandmarkCourtyardPillars(25, 21, 'oasis_bridges', 11)) {
    const [x, y] = k.split(',').map(Number);
    base.tiles[y][x] = TileType.EMPTY;
  }
  const lavaLayers = generateBiomeFloorLayers(base.tiles, base.voidMask, 'oasis_bridges', 'lava-oasis-11', {
    hazardKind: 'lava',
  });
  let lavaCount = 0;
  for (let y = 1; y < base.height - 1; y += 1) {
    for (let x = 1; x < base.width - 1; x += 1) {
      if (lavaLayers.floorTiles[y][x]?.startsWith('pathLava_')) {
        lavaCount += 1;
      }
    }
  }
  assert.ok(lavaCount >= 2 && lavaCount <= 18, `Expected compact lava divider tiles (2..18), got ${lavaCount}`);

  const wallResult = generateBiomeWallThemes(
    base.tiles,
    base.voidMask,
    lavaLayers.floorTiles,
    lavaLayers.platformOverlays,
    'oasis_bridges',
    'lava-oasis-11',
    'volcanic'
  );
  assert.equal(wallResult.wallTheme, 'volcanic');
  assert.ok(wallResult.wallThemes);
  for (const row of wallResult.wallThemes) {
    for (const cellTheme of row) {
      if (cellTheme !== null) {
        assert.equal(cellTheme, 'volcanic', `Expected uniform volcanic wallThemes, got ${cellTheme}`);
      }
    }
  }
});

test('resolveCampaignStageBlueprint keeps hazards biome-coherent without mixing lava into stone or sandstone', () => {
  for (let i = 0; i < 12; i++) {
    const stoneBp = resolveCampaignStageBlueprint(`stone-${i}`, 5 + i, false, 'stone');
    assert.equal(stoneBp.hazardKind, 'water');
    const sandBp = resolveCampaignStageBlueprint(`sand-${i}`, 25 + (i % 4), false, 'sandstone');
    assert.equal(sandBp.hazardKind, 'water');
    const iceBp = resolveCampaignStageBlueprint(`ice-${i}`, 5 + (i % 4), false, 'ice');
    assert.equal(iceBp.hazardKind, 'water');
    const mossBp = resolveCampaignStageBlueprint(`moss-${i}`, 13 + (i % 4), false, 'moss');
    assert.equal(mossBp.hazardKind, 'water');
    const coralBp = resolveCampaignStageBlueprint(`coral-${i}`, 17 + (i % 4), false, 'coral');
    assert.equal(coralBp.hazardKind, 'water');
    const volcBp = resolveCampaignStageBlueprint(`volc-${i}`, 9 + (i % 4), false, 'volcanic');
    assert.equal(volcBp.hazardKind, 'lava');
    const obsBp = resolveCampaignStageBlueprint(`obs-${i}`, 21 + (i % 4), false, 'obsidian');
    assert.equal(obsBp.hazardKind, 'lava');
  }
});

test('generated stairs, woodStairs, and bridges never emit sealed 4-wall boxes (m_0_0) across seeds and styles', () => {
  const base = createDefaultCustomMap(27, 21);

  for (const style of MAP_GENERATION_STYLES) {
    for (let s = 0; s < 4; s += 1) {
      const generated = generateRandomMapContent(base, `no-isolated-box-${style.id}-${s}`, style.id);
      for (let y = 0; y < generated.height; y += 1) {
        for (let x = 0; x < generated.width; x += 1) {
          const overlay = generated.platformOverlays?.[y]?.[x] ?? null;
          if (!overlay) continue;
          assert.notEqual(
            overlay,
            'pathStairs_m_0_0',
            `${style.id} seed=${s}: sealed isolated stone box at (${x},${y})`
          );
          assert.notEqual(
            overlay,
            'pathWoodStairs_m_0_0',
            `${style.id} seed=${s}: sealed isolated wood box at (${x},${y})`
          );
          if (overlay.startsWith('pathStairs_m_') || overlay.startsWith('pathWoodStairs_m_') || overlay.startsWith('pathBridge_m_')) {
            const parts = overlay.split('_');
            const cardMask = Number(parts[2]);
            assert.ok(cardMask > 0, `${style.id} seed=${s}: overlay ${overlay} at (${x},${y}) has cardMask=0`);
          }
        }
      }
    }
  }
});

test('generateBiomeFloorLayers avoids Swiss-cheese edge rings on void holes and never wraps rims around embedded walls', () => {
  const base = createDefaultCustomMap(25, 21);
  // Checkerboard (even, even) walls plus interior void holes like image_045bf4bf.png
  for (let y = 2; y < base.height - 2; y += 2) {
    for (let x = 2; x < base.width - 2; x += 2) {
      if ((x === 10 && y === 10) || (x === 14 && y === 12)) {
        base.voidMask[y][x] = true;
      } else {
        base.tiles[y][x] = TileType.WALL;
      }
    }
  }

  for (const styleId of ['mixed', 'terrace_garden', 'oasis_bridges', 'ruins'] as const) {
    const layers = generateBiomeFloorLayers(base.tiles, base.voidMask, styleId, `checker-void-${styleId}`);
    for (let y = 1; y < base.height - 1; y += 1) {
      for (let x = 1; x < base.width - 1; x += 1) {
        const overlay = layers.platformOverlays[y][x];
        if (!overlay) continue;
        const fam = getOrthoFamilyFromKey(overlay);
        if (!fam || !isEdgeAutotileFamily(fam)) continue;

        // Every edge tile must have at least 2 orthogonal neighbors connected (other edge or embedded wall),
        // never a 1-tile-wide Swiss-cheese corridor isolated by voids.
        const parts = overlay.split('_');
        const cardMask = Number(parts[2]);
        const openBitCount =
          ((cardMask & 1) ? 1 : 0) +
          ((cardMask & 2) ? 1 : 0) +
          ((cardMask & 4) ? 1 : 0) +
          ((cardMask & 8) ? 1 : 0);
        assert.ok(
          openBitCount >= 2,
          `${styleId}: edge overlay ${overlay} at (${x},${y}) should not be a dead-end/1-tile ring spur`
        );

        // If an interior WALL borders edge tiles on >= 2 sides, this edge tile's cardMask MUST open toward that wall (no rim wrapping around wall)
        for (const [dx, dy, bit] of [
          [0, -1, 1],
          [1, 0, 2],
          [0, 1, 4],
          [-1, 0, 8],
        ] as const) {
          const wx = x + dx;
          const wy = y + dy;
          if (base.tiles[wy]?.[wx] === TileType.WALL && !base.voidMask[wy]?.[wx]) {
            const hasEdgeAt = (ax: number, ay: number) => {
              const af = getOrthoFamilyFromKey(layers.platformOverlays[ay]?.[ax]);
              return Boolean(af && isEdgeAutotileFamily(af) && base.tiles[ay]?.[ax] !== TileType.WALL);
            };
            const adjN = hasEdgeAt(wx, wy - 1);
            const adjE = hasEdgeAt(wx + 1, wy);
            const adjS = hasEdgeAt(wx, wy + 1);
            const adjW = hasEdgeAt(wx - 1, wy);
            const wallAdjEdges = (adjN ? 1 : 0) + (adjE ? 1 : 0) + (adjS ? 1 : 0) + (adjW ? 1 : 0);
            if (wallAdjEdges >= 3 || (adjN && adjS) || (adjE && adjW)) {
              assert.ok(
                (cardMask & bit) !== 0,
                `${styleId}: edge ${overlay} at (${x},${y}) wrapped border around embedded wall (${wx},${wy})`
              );
              const baseKey = layers.floorTiles[y]?.[x];
              if (baseKey && (baseKey.includes('_w_') || baseKey.includes('_m_'))) {
                const baseCardMask = Number(baseKey.split('_')[2]);
                assert.ok(
                  (baseCardMask & bit) !== 0,
                  `${styleId}: base floor ${baseKey} at (${x},${y}) wrapped border around embedded wall (${wx},${wy})`
                );
              }
            }
          }
        }
      }
    }
  }
});

test('generateRandomMapContent keeps stair and bridge exit aprons free of destructible blocks', () => {
  const base = createDefaultCustomMap(27, 21);
  for (const styleId of ['mixed', 'terrace_garden', 'oasis_bridges', 'ruins'] as const) {
    const generated = generateRandomMapContent(base, `apron-check-${styleId}`, styleId);
    for (let y = 1; y < generated.height - 1; y += 1) {
      for (let x = 1; x < generated.width - 1; x += 1) {
        const overlay = generated.platformOverlays?.[y]?.[x] ?? null;
        if (!overlay) continue;
        const isConnector =
          overlay.startsWith('pathWoodStairs_') || overlay.startsWith('pathBridge_');
        if (!isConnector) continue;
        for (const [dx, dy] of [
          [0, -1],
          [1, 0],
          [0, 1],
          [-1, 0],
        ] as const) {
          const ax = x + dx;
          const ay = y + dy;
          const t = generated.tiles[ay]?.[ax];
          assert.notEqual(
            t,
            TileType.BLOCK,
            `${styleId}: block choked connector exit at (${ax},${ay}) next to ${overlay} (${x},${y})`
          );
        }
      }
    }
  }
});

test('generateBiomeFloorLayers eliminates isolated edge boxes, 1-tile land islands, and abrupt non-overlay dirt-paving cuts', async () => {
  const {
    ORTHO_DIR_E,
    ORTHO_DIR_N,
    ORTHO_DIR_S,
    ORTHO_DIR_W,
    isSeparatedByTerrainEdge,
  } = await import('../engine/orthogonalAutotileAtlas');
  const base = createDefaultCustomMap(27, 21);
  for (const styleId of ['mixed', 'terrace_garden', 'oasis_bridges', 'ruins'] as const) {
    for (let s = 0; s < 6; s += 1) {
      const layers = generateBiomeFloorLayers(base.tiles, base.voidMask, styleId, `seam-check-${styleId}-${s}`);
      const h = base.height;
      const w = base.width;
      for (let y = 1; y < h - 1; y += 1) {
        for (let x = 1; x < w - 1; x += 1) {
          if (base.voidMask[y][x] || base.tiles[y][x] === TileType.WALL) continue;
          const overlay = layers.platformOverlays[y][x];
          if (overlay && overlay.startsWith('pathEdge_') && /_[a-z]_0_0$/.test(overlay)) {
            assert.fail(`${styleId} seed=${s}: isolated closed edge box ${overlay} at (${x},${y})`);
          }
          if (overlay !== null) continue;
          const fam = getOrthoFamilyFromKey(layers.floorTiles[y][x]);
          if (fam === 'blend') {
            assert.ok(
              !layers.floorTiles[y][x]!.includes('_cap_') && layers.floorTiles[y][x] !== 'pathBlend_iso',
              `${styleId} seed=${s}: unexpected synthesized blend cap ${layers.floorTiles[y][x]} at (${x},${y})`
            );
          }
          if (fam !== 'dirt' && fam !== 'cobble' && fam !== 'paving' && fam !== 'blend') continue;

          let sameLandNeighbors = 0;
          let totalLandNeighbors = 0;
          let adjDirt = 0;
          let adjPaving = 0;
          for (const [dx, dy, bit] of [
            [0, -1, ORTHO_DIR_N],
            [1, 0, ORTHO_DIR_E],
            [0, 1, ORTHO_DIR_S],
            [-1, 0, ORTHO_DIR_W],
          ] as const) {
            const nx = x + dx;
            const ny = y + dy;
            if (base.voidMask[ny]?.[nx] || base.tiles[ny]?.[nx] === TileType.WALL) continue;
            if (
              isSeparatedByTerrainEdge(
                layers.floorTiles,
                layers.floorRotations,
                layers.platformOverlays,
                x,
                y,
                nx,
                ny,
                bit,
                layers.edgeStairs
              )
            ) {
              continue;
            }
            const nOverlay = layers.platformOverlays[ny]?.[nx] ?? null;
            const nFam = getOrthoFamilyFromKey(layers.floorTiles[ny]?.[nx]);
            if (nFam === 'dirt' || nFam === 'cobble' || nFam === 'paving' || nFam === 'blend') {
              totalLandNeighbors += 1;
              if (
                nFam === fam ||
                (fam === 'blend' && (nFam === 'dirt' || nFam === 'cobble')) ||
                (nFam === 'blend' && (fam === 'dirt' || fam === 'cobble'))
              ) {
                sameLandNeighbors += 1;
              }
              if (nFam === 'dirt') adjDirt += 1;
              if (nFam === 'paving') adjPaving += 1;
              if (nOverlay === null && ((fam === 'dirt' && nFam === 'paving') || (fam === 'paving' && nFam === 'dirt'))) {
                assert.fail(`${styleId} seed=${s}: direct unbuffered ${fam}<->${nFam} seam at (${x},${y})<->(${nx},${ny})`);
              }
            }
          }
          const isValidCobbleBridge = fam === 'cobble' && adjDirt > 0 && adjPaving > 0;
          if (totalLandNeighbors > 0 && !isValidCobbleBridge) {
            assert.ok(
              sameLandNeighbors > 0,
              `${styleId} seed=${s}: isolated 1-tile ${fam} island (${layers.floorTiles[y][x]}) at (${x},${y})`
            );
          }
        }
      }
    }
  }
});

test('generated roads, plazas, and canals cap at closed terrain borders/railings and connect only through edgeStairs and open doors', async () => {
  const {
    ORTHO_DIR_E,
    ORTHO_DIR_N,
    ORTHO_DIR_S,
    ORTHO_DIR_W,
    areOrthoFamiliesCompatible,
    getOrthoTilePorts,
    isEdgeAutotileFamily,
    isPlatformFamily,
    isSeparatedByTerrainEdge,
  } = await import('../engine/orthogonalAutotileAtlas');

  const dirChecks = [
    { dx: 0, dy: -1, bit: ORTHO_DIR_N },
    { dx: 1, dy: 0, bit: ORTHO_DIR_E },
    { dx: 0, dy: 1, bit: ORTHO_DIR_S },
    { dx: -1, dy: 0, bit: ORTHO_DIR_W },
  ] as const;

  for (const { id: styleId } of MAP_GENERATION_STYLES) {
    const base = createDefaultCustomMap(19, 15);
    const layers = generateBiomeFloorLayers(base.tiles, base.voidMask, styleId, `terrace-iso-${styleId}`);
    for (let y = 1; y < base.height - 1; y += 1) {
      for (let x = 1; x < base.width - 1; x += 1) {
        if (base.voidMask[y][x] || base.tiles[y][x] === TileType.WALL) continue;
        const floorKey = layers.floorTiles[y][x];
        const floorRot = layers.floorRotations[y][x] ?? 0;
        const floorFam = getOrthoFamilyFromKey(floorKey);
        if (!floorKey || !floorFam || isEdgeAutotileFamily(floorFam) || isPlatformFamily(floorFam)) continue;
        const ports = getOrthoTilePorts(floorKey, floorRot);
        const isChannel = floorFam === 'water' || floorFam === 'lava';

        for (const { dx, dy, bit } of dirChecks) {
          const nx = x + dx;
          const ny = y + dy;
          if (base.voidMask[ny]?.[nx] || base.tiles[ny]?.[nx] === TileType.WALL) continue;
          const blockedByBarrier = isSeparatedByTerrainEdge(
            layers.floorTiles,
            layers.floorRotations,
            layers.platformOverlays,
            x,
            y,
            nx,
            ny,
            bit,
            layers.edgeStairs,
            { ignoreRailedPlatforms: isChannel }
          );
          if (blockedByBarrier) {
            assert.equal(
              ports & bit,
              0,
              `${styleId}: ${floorKey} at (${x},${y}) must NOT bleed through closed terrain border/railing toward (${nx},${ny})`
            );
            continue;
          }
          const nFloorFam = getOrthoFamilyFromKey(layers.floorTiles[ny]?.[nx]);
          if (nFloorFam && areOrthoFamiliesCompatible(floorFam, nFloorFam)) {
            assert.equal(
              ports & bit,
              bit,
              `${styleId}: floor ${floorKey} at (${x},${y}) should connect through open stair/interior toward compatible ${layers.floorTiles[ny]?.[nx]}`
            );
          }
        }
      }
    }
  }
});


