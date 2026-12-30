import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import '../engine/sprites2d';
import {
  WALL_THEME_META,
  getBiomeBlockPreviewDataUrl,
  getBiomeWallPreviewDataUrl,
  getBoardSpriteVersion,
  subscribeBoardSpritesLoaded,
} from '../engine/boardSprites';
import {
  FLOOR_TILE_CATEGORIES,
  getFloorTileRegionsByCategory,
  pickFloorGrassKey,
  type FloorTileCategory,
} from '../engine/floorTilesetAtlas';
import {
  type AnyFloorTileKey,
  getAnyFloorTileDataUrl,
  getAnyFloorTileLabel,
  getBiomeFloorSwatchDataUrl,
  getCombinedFloorTilesetVersion,
  getEdgeStairsOverlayDataUrl,
  getRailedFloorDataUrl,
  getSeamlessTerrainCacheKey,
  getSeamlessTerrainCanvas,
  getSeamlessTerrainDataUrl,
  isTransparentFloorOverlayKey,
  subscribeAnyFloorTilesetLoaded,
} from '../engine/floorSpriteRegistry';
import {
  BIOME_FLOOR_PALETTES,
  resolveEffectiveFloorTheme,
} from '../game/floorBiomePalette';
import {
  ORTHO_CATEGORY_QUICK_FILLS,
  ORTHO_DIR_E,
  ORTHO_DIR_W,
  ORTHO_TILE_CATEGORIES,
  getOrthoFamilyFromKey,
  getOrthoTileDataUrl,
  getOrthoTileRegion,
  getOrthoTileRegionsByCategory,
  isAnyStairsFloorKey,
  isBridgeFloorKey,
  isHazardousFloorKey,
  isLavaSurfaceKey,
  isOrthoStraightKey,
  isOrthoTileKey,
  isPreservableEdgeKey,
  isWaterSurfaceKey,
  pickOrthoGrassKey,
  resolveOrthoAutotile,
  type OrthoTileCategory,
  type OrthoTileKey,
} from '../engine/orthogonalAutotileAtlas';
import {
  TERRAIN_TRANSITION_REGIONS,
  TRANSITION_TILE_CATEGORIES,
  getTransitionTileRegionsByCategory,
  pickOrganicTransitionForCell,
  type OrganicTransitionPick,
  type TransitionTileCategory,
} from '../engine/terrainTransitionsAtlas';
import { APP_VERSION } from '../game/appVersion';
import {
  MAP_SHAPE_PRESETS,
  MAX_CUSTOM_MAP_HEIGHT,
  MAX_CUSTOM_MAP_WIDTH,
  MAX_EDITABLE_LEVEL,
  MIN_CUSTOM_MAP_HEIGHT,
  MIN_CUSTOM_MAP_WIDTH,
  MIN_EDITABLE_LEVEL,
  applyFloorThemeToMap,
  applyMapEditorCellAction,
  applyMapEditorCellsBatch,
  applyMapEditorFloodFill,
  applyMapShapePreset,
  applyWallThemeToLayer,
  autoDecorateCustomMap,
  autoGenerateMapEdgeStairs,
  clearAllDestructibleBlocks,
  connectAllMapPaths,
  createDefaultCustomMap,
  createMapFromGameLevel,
  deleteLevelOverride,
  expandSymmetricPoints,
  getCustomRailVisualMask,
  getGridLineCells,
  getOrthogonalGridLineCells,
  getMapSpawnPoints,
  getRectCells,
  isCellVoidBridged,
  isCustomMapPlayable,
  isVoidCell,
  isWoodStairsCell,
  listSavedLevelOverrideNumbers,
  loadLevelOverride,
  loadSavedCustomMap,
  resizeCustomMap,
  saveCustomMap,
  saveLevelOverride,
  trimMapToActiveBounds,
  ensureSolidPerimeterWalls,
  generateRandomMapLayers,
  MAP_GENERATION_STYLES,
  ROOM_COMPOSITION_OPTIONS,
  ROOM_CONNECTOR_OPTIONS,
  type CustomMapData,
  type CustomTrapTile,
  type EditorDrawShape,
  type EditorSymmetryMode,
  type MapEditLayerScope,
  type MapGenerationStyle,
  type MapShapePreset,
  type RandomGenerationLayers,
  type RoomCompositionArchetype,
  type RoomConnectorKind,
  type TileRotation,
  type ToolMode,
} from '../game/mapEditor';
import { directionsToOrthoMask, getEditorRailPorts } from '../game/minecart';
import { getWorldBiomeForLevel } from '../game/powerups';
import { isBossStage } from '../game/rules';
import { getEdgeFamilyFromFloorAndOverlay } from '../game/terrainBarriers';
import {
  TileType,
  type Direction,
  type EditorRailKind,
  type PressureTrapKind,
  type WallThemeId,
} from '../game/types';
import {
  ALL_PRESSURE_TRAP_KINDS,
  DEFAULT_MAGE_SPELL_KIND,
  MAGE_SPELL_KINDS,
  PRESSURE_TRAP_META,
  TRAP_CATEGORY_LABELS,
  getMageSpellPalette,
  getTrapMetaSafe,
  getUnpairedSwapPortalCount,
  resolveMageSpellKind,
  type ActivePressureTrapKind,
  type TrapCategory,
} from '../game/trapCatalog';
import {
  MAP_PROP_CATEGORIES,
  MAP_PROP_ORDER,
  MAP_PROPS_CATALOG,
  PROP_DENSITY_OPTIONS,
  type AutoDecorateLayerScope,
  type MapProp,
  type MapPropCategory,
  type MapPropKind,
  type PropDensityLevel,
} from '../game/mapProps';
import {
  getDestroyedPropDataUrl,
  getPropDataUrl,
  getPropSpriteVersion,
  subscribePropSpritesReady,
} from '../engine/propSprites';
import {
  getFenceAutotileDataUrl,
  getGatePostLanternDataUrl,
  getStablePropDataUrl,
  getStableSpriteVersion,
  subscribeStableSpritesReady,
} from '../engine/stableSprites';
import {
  STABLE_PROP_DEFS,
  STABLE_PROP_META,
  STABLE_PROP_ORDER,
  isBrokenStablePropKind,
  isFenceConnectablePropKind,
  isFencePropKind,
  isGatePostPropKind,
  resolveFenceConnectionMask,
  resolveLocalBiomeAt,
  resolveStableLocalBiome,
  type StableEstablishmentKind,
  type StablePropKind,
} from '../game/stables';
import {
  encodeMapShareCode,
  exportMapToJson,
  type CommunityRecommendedMode,
} from '../game/mapSerializer';
import {
  MATCH_RULESET_PRESET_ORDER,
  MATCH_RULESET_PRESETS,
  type MatchRulesetPresetId,
} from '../game/modes';
import { publishCommunityMap } from '../firebase/communityMapsService';
import { loginWithGoogle } from '../firebase/authService';
import type { User as FirebaseUser } from 'firebase/auth';

interface MapEditorProps {
  onBack: () => void;
  onPlay: (map: CustomMapData) => void;
  currentUser?: FirebaseUser | null;
  initialMap?: CustomMapData;
}

const LEVEL_OPTIONS: number[] = Array.from(
  { length: MAX_EDITABLE_LEVEL - MIN_EDITABLE_LEVEL + 1 },
  (_, idx) => MIN_EDITABLE_LEVEL + idx
);

const PALETTE = [
  { tile: TileType.EMPTY, label: 'Suelo' },
  { tile: TileType.WALL, label: 'Muro' },
  { tile: TileType.BLOCK, label: 'Bloque' },
];

const RAILS: Array<{ kind: EditorRailKind; label: string; description: string }> = [
  { kind: 'straight', label: 'Recto', description: 'Tramo recto' },
  { kind: 'curve', label: 'Curva', description: 'Giro de 90°' },
  { kind: 'fork', label: 'Desvío', description: 'Bifurcación' },
  { kind: 'boost', label: 'Impulsor', description: 'Acelera la vagoneta' },
];

const ROTATIONS: Array<{ value: TileRotation; label: string; symbol: string }> = [
  { value: 0, label: 'Norte', symbol: '↑' },
  { value: 1, label: 'Este', symbol: '→' },
  { value: 2, label: 'Sur', symbol: '↓' },
  { value: 3, label: 'Oeste', symbol: '←' },
];

function tileStyle(tile: TileType, hasFloorSprite: boolean): React.CSSProperties {
  if (tile === TileType.WALL) {
    return {
      background: 'linear-gradient(145deg,#64748b,#334155 48%,#1e293b)',
      borderColor: '#94a3b8',
    };
  }
  if (tile === TileType.BLOCK) {
    return {
      background: 'linear-gradient(145deg,#fbbf24,#b45309 58%,#78350f)',
      borderColor: '#fcd34d',
    };
  }
  if (hasFloorSprite) {
    return {
      background: '#131b2c',
      borderColor: 'rgba(148,163,184,0.22)',
    };
  }
  return {
    background: 'linear-gradient(145deg,#25334a,#111827)',
    borderColor: '#334155',
  };
}

function railSymbol(kind: EditorRailKind, rotation: TileRotation): string {
  const symbols: Record<EditorRailKind, string[]> = {
    straight: ['┃', '━', '┃', '━'],
    curve: ['└', '┌', '┐', '┘'],
    fork: ['┬', '┤', '┴', '├'],
    boost: ['⇈', '⇉', '⇊', '⇇'],
  };
  return symbols[kind][rotation];
}

const VOID_CELL_STYLE: React.CSSProperties = {
  background: 'repeating-linear-gradient(135deg,#05080f 0 4px,#0b1120 4px 8px)',
  borderColor: 'rgba(100,116,139,0.22)',
  borderStyle: 'dashed',
};

const ShapeIcon: React.FC<{ shape: MapShapePreset }> = ({ shape }) => {
  const paths: Record<MapShapePreset, string> = {
    rect: 'M2 2h16v16H2z',
    cross: 'M7 2h6v5h5v6h-5v5H7v-5H2V7h5z',
    octagon: 'M6 2h8l4 4v8l-4 4H6l-4-4V6z',
    diamond: 'M10 1.5l8.5 8.5-8.5 8.5L1.5 10z',
    lShape: 'M2 2h8v8h8v8H2z',
    tShape: 'M2 2h16v6h-5v10H7V8H2z',
    uShape: 'M2 2h5v10h6V2h5v16H2z',
    ring: 'M2 2h16v16H2zm5 5v6h6V7z',
    hourglass: 'M2 2h16v3l-4 5 4 5v3H2v-3l4-5-4-5z',
    twinHalls: 'M2 2h6v5h4V2h6v16h-6v-5H8v5H2z',
    bastion: 'M2 2h5v3h6V2h5v5h-3v6h3v5h-5v-3H7v3H2v-5h3V7H2z',
    clover: 'M5 2h4l1 2 1-2h4a3 3 0 0 1 3 3v4l-2 1 2 1v4a3 3 0 0 1-3 3h-4l-1-2-1 2H5a3 3 0 0 1-3-3v-4l2-1-2-1V5a3 3 0 0 1 3-3z',
    steps: 'M6 2h12v12h-4v4H2V6h4z',
  };
  return (
    <svg viewBox="0 0 20 20" className="h-4 w-4 shrink-0" aria-hidden="true">
      <path d={paths[shape]} fill="currentColor" fillRule="evenodd" />
    </svg>
  );
};

export const MapEditor: React.FC<MapEditorProps> = ({
  onBack,
  onPlay,
  currentUser = null,
  initialMap,
}) => {
  const [selectedLevel, setSelectedLevel] = useState<number | null>(null);
  const [savedOverrides, setSavedOverrides] = useState<number[]>(() =>
    listSavedLevelOverrideNumbers()
  );
  const [map, setMap] = useState<CustomMapData>(
    () => initialMap ?? loadSavedCustomMap() ?? createDefaultCustomMap()
  );
  const [editScope, setEditScope] = useState<MapEditLayerScope>('all');
  const [selectedWallTheme, setSelectedWallTheme] = useState<WallThemeId>(
    () => map.wallTheme ?? 'stone'
  );
  const [selectedFloorTheme, setSelectedFloorTheme] = useState<WallThemeId>(
    () => resolveEffectiveFloorTheme({ mapFloorTheme: map.floorTheme ?? null, wallTheme: map.wallTheme ?? 'stone' })
  );
  const [floorThemeMode, setFloorThemeMode] = useState<'global' | 'brush'>('global');
  const [linkFloorAndWallBiome, setLinkFloorAndWallBiome] = useState<boolean>(true);
  const [selectedTile, setSelectedTile] = useState<TileType>(TileType.BLOCK);
  const [selectedRail, setSelectedRail] = useState<EditorRailKind>('straight');
  const [selectedAtlas, setSelectedAtlas] = useState<'base' | 'ortho' | 'transitions'>('ortho');
  const [selectedCategory, setSelectedCategory] = useState<FloorTileCategory>('grass');
  const [selectedOrthoCategory, setSelectedOrthoCategory] = useState<OrthoTileCategory>('pathDirt');
  const [selectedTransitionCategory, setSelectedTransitionCategory] = useState<TransitionTileCategory | 'all'>('all');
  const [selectedFloorKey, setSelectedFloorKey] = useState<AnyFloorTileKey>('pathDirt_0');
  const [selectedPropKind, setSelectedPropKind] = useState<MapPropKind>('lantern');
  const [selectedStableKind, setSelectedStableKind] = useState<StableEstablishmentKind>('stable');
  const [selectedStablePropKind, setSelectedStablePropKind] = useState<StablePropKind>('fence_h');
  const [selectedConveyorDir, setSelectedConveyorDir] = useState<Direction>('right');
  const [selectedConveyorSpeed, setSelectedConveyorSpeed] = useState<number>(112);
  const [selectedTrapKind, setSelectedTrapKind] = useState<PressureTrapKind>('boost');
  const [selectedMageSpellKind, setSelectedMageSpellKind] = useState<ActivePressureTrapKind>(DEFAULT_MAGE_SPELL_KIND);
  const [selectedTrapCategory, setSelectedTrapCategory] = useState<TrapCategory | 'all'>('all');
  const [selectedPropCategory, setSelectedPropCategory] = useState<MapPropCategory | 'all'>('all');
  const [propBrushSize, setPropBrushSize] = useState<1 | 3 | 5>(1);
  const [propDensity, setPropDensity] = useState<PropDensityLevel>('medium');
  const [propBiomeOnly, setPropBiomeOnly] = useState<boolean>(false);
  const [previewBlastState, setPreviewBlastState] = useState<boolean>(false);
  const [showPublishModal, setShowPublishModal] = useState(false);
  const [pubName, setPubName] = useState('');
  const [pubDesc, setPubDesc] = useState('');
  const [pubMode, setPubMode] = useState<CommunityRecommendedMode>('ffa');
  const [pubRulePreset, setPubRulePreset] = useState<Exclude<MatchRulesetPresetId, 'custom'> | 'none'>('none');
  const [pubBusy, setPubBusy] = useState(false);
  const [pubMsg, setPubMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [autoConnectOrtho, setAutoConnectOrtho] = useState<boolean>(true);
  const [preserveRailings, setPreserveRailings] = useState<boolean>(true);
  const [autoConnectRails, setAutoConnectRails] = useState<boolean>(true);
  const [showManualRails, setShowManualRails] = useState<boolean>(false);
  const [drawShape, setDrawShape] = useState<EditorDrawShape>('brush');
  const [hollowRect, setHollowRect] = useState<boolean>(false);
  const [symmetry, setSymmetry] = useState<EditorSymmetryMode>('none');
  const [showGrid, setShowGrid] = useState<boolean>(true);
  const [shapeAnchor, setShapeAnchor] = useState<{ x: number; y: number } | null>(null);
  const [shapeHover, setShapeHover] = useState<{ x: number; y: number } | null>(null);
  const [historyCounts, setHistoryCounts] = useState<{ past: number; future: number }>({
    past: 0,
    future: 0,
  });
  const [genLayers, setGenLayers] = useState<RandomGenerationLayers>({
    floors: true,
    walls: true,
    blocks: true,
    rails: true,
    decorate: true,
    shapeAndSize: false,
    shapePreset: 'auto',
    rooms: 'auto',
    connectedRooms: false,
    connectorKind: 'mixed',
    composition: 'auto',
  });
  const [genStyle, setGenStyle] = useState<MapGenerationStyle>('mixed');
  const [rotation, setRotation] = useState<TileRotation>(0);
  const [mode, setMode] = useState<ToolMode>('floor');
  const [sizeDraft, setSizeDraft] = useState({ width: map.width, height: map.height });
  const [status, setStatus] = useState('Los cambios se guardan en este navegador.');
  const [atlasVersion, setAtlasVersion] = useState<number>(() => getCombinedFloorTilesetVersion());
  const [boardSpriteVer, setBoardSpriteVer] = useState<number>(() => getBoardSpriteVersion());
  const [propSpriteVer, setPropSpriteVer] = useState<number>(() => getPropSpriteVersion());
  const [stableSpriteVer, setStableSpriteVer] = useState<number>(() => getStableSpriteVersion());

  const mapRef = useRef<CustomMapData>(map);
  mapRef.current = map;
  const historyPastRef = useRef<CustomMapData[]>([]);
  const historyFutureRef = useRef<CustomMapData[]>([]);
  const strokeStartSnapshotRef = useRef<CustomMapData | null>(null);
  const isDraggingRef = useRef(false);
  const lastDragCellRef = useRef<{ x: number; y: number } | null>(null);
  const visitedDragCellsRef = useRef<Set<string>>(new Set());
  const pendingPersistRef = useRef<CustomMapData | null>(null);
  const gridRef = useRef<HTMLDivElement | null>(null);
  const activePointerIdRef = useRef<number | null>(null);
  const selectedLevelRef = useRef<number | null>(selectedLevel);
  selectedLevelRef.current = selectedLevel;
  const shapeAnchorRef = useRef<{ x: number; y: number } | null>(null);
  const shapeHoverRef = useRef<{ x: number; y: number } | null>(null);

  const pushHistory = useCallback((snapshot: CustomMapData) => {
    const past = historyPastRef.current;
    past.push(snapshot);
    if (past.length > 40) past.shift();
    historyFutureRef.current = [];
    setHistoryCounts({ past: past.length, future: 0 });
  }, []);

  const clearHistory = useCallback(() => {
    historyPastRef.current = [];
    historyFutureRef.current = [];
    strokeStartSnapshotRef.current = null;
    setHistoryCounts({ past: 0, future: 0 });
  }, []);

  useEffect(() => {
    setAtlasVersion(getCombinedFloorTilesetVersion());
    const unsubFloor = subscribeAnyFloorTilesetLoaded(() => {
      setAtlasVersion(getCombinedFloorTilesetVersion());
    });
    setBoardSpriteVer(getBoardSpriteVersion());
    const unsubBoard = subscribeBoardSpritesLoaded(() => {
      setBoardSpriteVer(getBoardSpriteVersion());
    });
    setPropSpriteVer(getPropSpriteVersion());
    const unsubProps = subscribePropSpritesReady(() => {
      setPropSpriteVer(getPropSpriteVersion());
    });
    setStableSpriteVer(getStableSpriteVersion());
    const unsubStables = subscribeStableSpritesReady(() => {
      setStableSpriteVer(getStableSpriteVersion());
    });
    return () => {
      unsubFloor();
      unsubBoard();
      unsubProps();
      unsubStables();
    };
  }, []);

  const persistMap = useCallback((next: CustomMapData, levelOverride: number | null): boolean => {
    if (levelOverride !== null) {
      const ok = saveLevelOverride(levelOverride, next);
      if (ok) {
        setSavedOverrides(listSavedLevelOverrideNumbers());
        setStatus(`Nivel ${levelOverride} guardado en este navegador.`);
      } else {
        setStatus(`No se pudo guardar el nivel ${levelOverride}.`);
      }
      return ok;
    }
    const ok = saveCustomMap(next);
    setStatus(ok ? 'Mapa libre guardado automáticamente.' : 'No se pudo guardar en el navegador.');
    return ok;
  }, []);

  const getActionOpts = useCallback(
    (isInitialClick = false) => ({
      mode,
      editScope,
      selectedTile,
      selectedWallTheme,
      selectedRail,
      selectedFloorKey,
      selectedFloorTheme,
      selectedTrapKind,
      selectedMageSpellKind,
      selectedConveyorDir,
      selectedConveyorSpeed,
      rotation,
      autoConnectOrtho,
      autoConnectRails,
      preserveRailings,
      isInitialClick,
    }),
    [
      autoConnectOrtho,
      autoConnectRails,
      editScope,
      mode,
      preserveRailings,
      rotation,
      selectedConveyorDir,
      selectedConveyorSpeed,
      selectedFloorKey,
      selectedFloorTheme,
      selectedMageSpellKind,
      selectedRail,
      selectedTile,
      selectedTrapKind,
      selectedWallTheme,
    ]
  );

  const commitShapePoints = useCallback(
    (start: { x: number; y: number }, end: { x: number; y: number }) => {
      const current = mapRef.current;
      const basePoints =
        drawShape === 'rect'
          ? getRectCells(start.x, start.y, end.x, end.y, hollowRect)
          : mode === 'rail' && autoConnectRails
            ? getOrthogonalGridLineCells(start.x, start.y, end.x, end.y)
            : mode === 'floor' && autoConnectOrtho && Boolean(getOrthoFamilyFromKey(selectedFloorKey))
              ? getOrthogonalGridLineCells(start.x, start.y, end.x, end.y)
              : getGridLineCells(start.x, start.y, end.x, end.y);
      const expanded = basePoints.flatMap((pt) =>
        expandSymmetricPoints(pt.x, pt.y, current.width, current.height, symmetry)
      );
      const res = applyMapEditorCellsBatch(current, expanded, getActionOpts(false));
      if (res.notice) setStatus(res.notice);
      if (res.next) {
        pushHistory(current);
        mapRef.current = res.next;
        setMap(res.next);
        persistMap(res.next, selectedLevelRef.current);
        setStatus(
          `${drawShape === 'rect' ? (hollowRect ? 'Marco' : 'Rectángulo') : 'Línea'} aplicado en ${res.count} casillas.`
        );
      }
    },
    [
      autoConnectOrtho,
      autoConnectRails,
      drawShape,
      getActionOpts,
      hollowRect,
      mode,
      persistMap,
      pushHistory,
      selectedFloorKey,
      symmetry,
    ]
  );

  const finishDrag = useCallback(() => {
    const activeAnchor = shapeAnchorRef.current;
    const activeHover = shapeHoverRef.current;
    if (activeAnchor && activeHover && (drawShape === 'rect' || drawShape === 'line')) {
      shapeAnchorRef.current = null;
      shapeHoverRef.current = null;
      setShapeAnchor(null);
      setShapeHover(null);
      commitShapePoints(activeAnchor, activeHover);
    }

    if (!isDraggingRef.current && pendingPersistRef.current === null) return;
    isDraggingRef.current = false;
    lastDragCellRef.current = null;
    visitedDragCellsRef.current.clear();
    if (activePointerIdRef.current !== null && gridRef.current) {
      try {
        if (gridRef.current.hasPointerCapture(activePointerIdRef.current)) {
          gridRef.current.releasePointerCapture(activePointerIdRef.current);
        }
      } catch {
        // Ignore if pointer capture already released
      }
    }
    activePointerIdRef.current = null;
    const pending = pendingPersistRef.current;
    pendingPersistRef.current = null;
    const strokeSnap = strokeStartSnapshotRef.current;
    strokeStartSnapshotRef.current = null;
    if (pending) {
      if (strokeSnap) pushHistory(strokeSnap);
      persistMap(pending, selectedLevelRef.current);
    }
  }, [commitShapePoints, drawShape, persistMap, pushHistory]);

  useEffect(() => {
    window.addEventListener('pointerup', finishDrag);
    window.addEventListener('pointercancel', finishDrag);
    window.addEventListener('blur', finishDrag);
    return () => {
      window.removeEventListener('pointerup', finishDrag);
      window.removeEventListener('pointercancel', finishDrag);
      window.removeEventListener('blur', finishDrag);
    };
  }, [finishDrag]);

  // Exclude 'pathRail' from cosmetic floor tabs so rails have ONE unified functional system (map.rails)
  const visibleOrthoCategories = useMemo(
    () => ORTHO_TILE_CATEGORIES.filter((cat) => cat.id !== 'pathRail'),
    []
  );

  const categoryRegions = useMemo(
    () =>
      selectedAtlas === 'ortho'
        ? getOrthoTileRegionsByCategory(selectedOrthoCategory)
        : selectedAtlas === 'transitions'
          ? selectedTransitionCategory === 'all'
            ? TERRAIN_TRANSITION_REGIONS
            : getTransitionTileRegionsByCategory(selectedTransitionCategory)
          : getFloorTileRegionsByCategory(selectedCategory),
    [selectedAtlas, selectedCategory, selectedOrthoCategory, selectedTransitionCategory]
  );

  const quickFillRegions = useMemo(() => {
    if (selectedAtlas !== 'ortho') return [];
    const keys = ORTHO_CATEGORY_QUICK_FILLS[selectedOrthoCategory] ?? [];
    return keys
      .map((k) => getOrthoTileRegion(k))
      .filter((r): r is NonNullable<typeof r> => Boolean(r));
  }, [selectedAtlas, selectedOrthoCategory]);

  const mapUsesOrthoFloor = useMemo(
    () =>
      map.floorTiles.some((row) => row.some((k) => isOrthoTileKey(k))) ||
      Boolean(map.platformOverlays?.some((row) => row.some((k) => isOrthoTileKey(k)))),
    [map.floorTiles, map.platformOverlays]
  );

  const organicTransitionsMap = useMemo(() => {
    const out = new Map<string, OrganicTransitionPick>();
    for (let y = 0; y < map.height; y++) {
      for (let x = 0; x < map.width; x++) {
        if (map.voidMask?.[y]?.[x] || map.tiles[y]?.[x] === TileType.WALL) continue;
        const ov = map.platformOverlays?.[y]?.[x] ?? null;
        if (ov && (isBridgeFloorKey(ov) || isAnyStairsFloorKey(ov))) continue;
        const pick = pickOrganicTransitionForCell({
          floorTiles: map.floorTiles,
          floorRotations: map.floorRotations,
          platformOverlays: map.platformOverlays,
          edgeStairs: map.edgeStairs,
          tiles: map.tiles,
          voidMask: map.voidMask,
          x,
          y,
        });
        if (pick) out.set(`${x},${y}`, pick);
      }
    }
    return out;
  }, [map.edgeStairs, map.floorRotations, map.floorTiles, map.height, map.platformOverlays, map.tiles, map.voidMask, map.width]);

  // Build biome-themed data URL lookup whenever any real sprite sheet finishes loading
  const spriteUrls = useMemo(() => {
    const urls = new Map<string, string>();
    if (atlasVersion <= 0) return urls;
    const baseFloorTheme = resolveEffectiveFloorTheme({
      mapFloorTheme: map.floorTheme ?? null,
      wallTheme: map.wallTheme ?? 'stone',
    });
    const usedThemes = new Set<WallThemeId>([baseFloorTheme, selectedFloorTheme]);

    for (let y = 0; y < map.height; y++) {
      const floorRow = map.floorTiles[y];
      const themeRow = map.floorThemes?.[y];
      if (!floorRow) continue;
      for (let x = 0; x < map.width; x++) {
        const cellTheme = resolveEffectiveFloorTheme({
          cellFloorTheme: themeRow?.[x] ?? null,
          mapFloorTheme: map.floorTheme ?? null,
          wallTheme: map.wallTheme ?? 'stone',
        });
        usedThemes.add(cellTheme);
        const key = floorRow[x];
        if (key) {
          const mapKey = `${cellTheme}|${key}`;
          if (!urls.has(mapKey)) {
            const url = getAnyFloorTileDataUrl(key, cellTheme);
            if (url) urls.set(mapKey, url);
          }
          const organic = organicTransitionsMap.get(`${x},${y}`) ?? null;
          const seamlessParams = {
            floorTiles: map.floorTiles,
            floorRotations: map.floorRotations,
            floorThemes: map.floorThemes,
            mapFloorTheme: map.floorTheme ?? null,
            wallTheme: map.wallTheme ?? 'stone',
            platformOverlays: map.platformOverlays,
            edgeStairs: map.edgeStairs,
            tiles: map.tiles,
            voidMask: map.voidMask,
            x,
            y,
            floorTheme: cellTheme,
            organicPick: organic,
          };
          const sKey = getSeamlessTerrainCacheKey(seamlessParams);
          if (sKey) {
            let sUrl = urls.get(`seamless|${sKey}`);
            if (!sUrl) {
              sUrl = getSeamlessTerrainDataUrl(seamlessParams) ?? undefined;
              if (sUrl) urls.set(`seamless|${sKey}`, sUrl);
            }
            if (sUrl) urls.set(`cell|${x},${y}`, sUrl);
          }
        }
      }
    }
    for (const region of categoryRegions) {
      const mapKey = `${selectedFloorTheme}|${region.key}`;
      if (!urls.has(mapKey)) {
        const url = getAnyFloorTileDataUrl(region.key, selectedFloorTheme);
        if (url) urls.set(mapKey, url);
      }
    }
    for (const region of quickFillRegions) {
      const mapKey = `${selectedFloorTheme}|${region.key}`;
      if (!urls.has(mapKey)) {
        const url = getAnyFloorTileDataUrl(region.key, selectedFloorTheme);
        if (url) urls.set(mapKey, url);
      }
    }
    const baseGrassKeys: AnyFloorTileKey[] = [
      'grass_0',
      'grass_1',
      'grass_2',
      'grass_10',
      'grass_11',
      'pathFill_0',
      'pathFill_1',
      'pathFill_2',
      'pathFill_3',
    ];
    for (const th of usedThemes) {
      for (const gk of baseGrassKeys) {
        const mapKey = `${th}|${gk}`;
        if (!urls.has(mapKey)) {
          const url = getAnyFloorTileDataUrl(gk, th);
          if (url) urls.set(mapKey, url);
        }
      }
    }
    return urls;
  }, [atlasVersion, categoryRegions, map.edgeStairs, map.floorRotations, map.floorTheme, map.floorThemes, map.floorTiles, map.height, map.platformOverlays, map.tiles, map.voidMask, map.wallTheme, map.width, organicTransitionsMap, quickFillRegions, selectedFloorTheme]);

  const floorBiomeSwatches = useMemo(() => {
    const swatches = new Map<WallThemeId, string>();
    if (atlasVersion <= 0) return swatches;
    for (const meta of WALL_THEME_META) {
      const url = getBiomeFloorSwatchDataUrl(meta.id);
      if (url) swatches.set(meta.id, url);
    }
    return swatches;
  }, [atlasVersion]);

  const compositeUrls = useMemo(() => {
    const urls = new Map<string, string>();
    if (atlasVersion <= 0 || !map.platformOverlays) return urls;
    for (let y = 0; y < map.height; y++) {
      const overlayRow = map.platformOverlays[y];
      if (!overlayRow) continue;
      for (let x = 0; x < map.width; x++) {
        const railingKey = overlayRow[x];
        if (!railingKey) continue;
        const floorKey = map.floorTiles[y]?.[x] ?? null;
        const floorRot = map.floorRotations[y]?.[x] ?? 0;
        const cellTheme = resolveEffectiveFloorTheme({
          cellFloorTheme: map.floorThemes?.[y]?.[x] ?? null,
          mapFloorTheme: map.floorTheme ?? null,
          wallTheme: map.wallTheme ?? 'stone',
        });
        const isEdge = isPreservableEdgeKey(railingKey) && Boolean(floorKey);
        const seamlessParams = isEdge
          ? {
              floorTiles: map.floorTiles,
              floorRotations: map.floorRotations,
              floorThemes: map.floorThemes,
              mapFloorTheme: map.floorTheme ?? null,
              wallTheme: map.wallTheme ?? 'stone',
              platformOverlays: map.platformOverlays,
              edgeStairs: map.edgeStairs,
              tiles: map.tiles,
              voidMask: map.voidMask,
              x,
              y,
              floorTheme: cellTheme,
              organicPick: organicTransitionsMap.get(`${x},${y}`) ?? null,
            }
          : null;
        const seamTag = seamlessParams ? (getSeamlessTerrainCacheKey(seamlessParams) ?? '') : '';
        const cacheKey = `${cellTheme}|${floorKey ?? ''}|${floorRot}|${railingKey}|${seamTag}`;
        let url = urls.get(cacheKey);
        if (!url) {
          const baseCanvasOverride = seamlessParams ? getSeamlessTerrainCanvas(seamlessParams) : null;
          url =
            getRailedFloorDataUrl(
              floorKey,
              floorRot,
              railingKey,
              0,
              cellTheme,
              baseCanvasOverride,
              seamTag
            ) ?? undefined;
          if (url) urls.set(cacheKey, url);
        }
        if (url) urls.set(`cell|${x},${y}`, url);
      }
    }
    return urls;
  }, [atlasVersion, map.edgeStairs, map.floorRotations, map.floorTheme, map.floorThemes, map.floorTiles, map.height, map.platformOverlays, map.tiles, map.voidMask, map.wallTheme, map.width, organicTransitionsMap]);

  const edgeStairUrls = useMemo(() => {
    const urls = new Map<string, string>();
    if (atlasVersion <= 0 || !map.edgeStairs) return urls;
    for (let y = 0; y < map.height; y++) {
      const row = map.edgeStairs[y];
      if (!row) continue;
      for (let x = 0; x < map.width; x++) {
        const stairMask = row[x];
        if (!stairMask) continue;
        const fam = getEdgeFamilyFromFloorAndOverlay(
          map.floorTiles[y]?.[x] ?? null,
          map.platformOverlays?.[y]?.[x] ?? null
        );
        if (!fam) continue;
        const cellTheme = resolveEffectiveFloorTheme({
          cellFloorTheme: map.floorThemes?.[y]?.[x] ?? null,
          mapFloorTheme: map.floorTheme ?? null,
          wallTheme: map.wallTheme ?? 'stone',
        });
        const cacheKey = `${cellTheme}|${fam}|${stairMask}`;
        if (!urls.has(cacheKey)) {
          const url = getEdgeStairsOverlayDataUrl(stairMask, fam, cellTheme);
          if (url) urls.set(cacheKey, url);
        }
      }
    }
    return urls;
  }, [atlasVersion, map.edgeStairs, map.floorTheme, map.floorThemes, map.floorTiles, map.height, map.platformOverlays, map.wallTheme, map.width]);

  // Cache real pathRail_* sprite data URLs for the unified Rails palette & board grid
  const railSpriteUrls = useMemo(() => {
    const urls = new Map<OrthoTileKey, string>();
    if (atlasVersion <= 0) return urls;
    for (let i = 0; i < 11; i++) {
      const key = `pathRail_${i}` as OrthoTileKey;
      const url = getOrthoTileDataUrl(key);
      if (url) urls.set(key, url);
    }
    return urls;
  }, [atlasVersion]);

  const { wallPreviewUrls, blockPreviewUrls } = useMemo(() => {
    const walls = new Map<WallThemeId, string>();
    const blocks = new Map<WallThemeId, string>();
    // Dependency on boardSpriteVer ensures thumbnails refresh automatically as each real JPG decodes
    void boardSpriteVer;
    for (const meta of WALL_THEME_META) {
      const wUrl = getBiomeWallPreviewDataUrl(meta.id);
      if (wUrl) walls.set(meta.id, wUrl);
      const bUrl = getBiomeBlockPreviewDataUrl(meta.id);
      if (bUrl) blocks.set(meta.id, bUrl);
    }
    return { wallPreviewUrls: walls, blockPreviewUrls: blocks };
  }, [boardSpriteVer]);

  const switchTargetLevel = (value: string) => {
    const nextLevel = value === 'free' ? null : Number(value);
    if (nextLevel === null) {
      const freeMap = loadSavedCustomMap() ?? createDefaultCustomMap();
      setSelectedLevel(null);
      setMap(freeMap);
      setSelectedWallTheme(freeMap.wallTheme ?? 'stone');
      setSelectedFloorTheme(
        resolveEffectiveFloorTheme({
          mapFloorTheme: freeMap.floorTheme ?? null,
          wallTheme: freeMap.wallTheme ?? 'stone',
        })
      );
      setSizeDraft({ width: freeMap.width, height: freeMap.height });
      clearHistory();
      setStatus('Editando mapa libre independiente.');
      return;
    }
    if (
      !Number.isInteger(nextLevel) ||
      nextLevel < MIN_EDITABLE_LEVEL ||
      nextLevel > MAX_EDITABLE_LEVEL
    ) {
      return;
    }
    const existing = loadLevelOverride(nextLevel);
    const loaded = existing ?? createMapFromGameLevel(nextLevel);
    setSelectedLevel(nextLevel);
    setMap(loaded);
    setSelectedWallTheme(loaded.wallTheme ?? 'stone');
    setSelectedFloorTheme(
      resolveEffectiveFloorTheme({
        mapFloorTheme: loaded.floorTheme ?? null,
        wallTheme: loaded.wallTheme ?? 'stone',
      })
    );
    setSizeDraft({ width: loaded.width, height: loaded.height });
    clearHistory();
    setStatus(
      existing
        ? `Nivel ${nextLevel} cargado con tus cambios guardados.`
        : `Nivel ${nextLevel} cargado desde el mapa original del juego.`
    );
  };

  const applyImmediate = useCallback(
    (next: CustomMapData) => {
      if (next !== mapRef.current) {
        pushHistory(mapRef.current);
      }
      mapRef.current = next;
      setMap(next);
      persistMap(next, selectedLevelRef.current);
    },
    [persistMap, pushHistory]
  );

  const handleUndo = useCallback(() => {
    const past = historyPastRef.current;
    if (past.length === 0) return;
    const prev = past.pop()!;
    historyFutureRef.current.push(mapRef.current);
    setHistoryCounts({ past: past.length, future: historyFutureRef.current.length });
    mapRef.current = prev;
    setMap(prev);
    setSelectedWallTheme(prev.wallTheme ?? 'stone');
    setSelectedFloorTheme(
      resolveEffectiveFloorTheme({
        mapFloorTheme: prev.floorTheme ?? null,
        wallTheme: prev.wallTheme ?? 'stone',
      })
    );
    setSizeDraft({ width: prev.width, height: prev.height });
    persistMap(prev, selectedLevelRef.current);
    setStatus('Cambio deshecho.');
  }, [persistMap]);

  const handleRedo = useCallback(() => {
    const future = historyFutureRef.current;
    if (future.length === 0) return;
    const next = future.pop()!;
    historyPastRef.current.push(mapRef.current);
    setHistoryCounts({ past: historyPastRef.current.length, future: future.length });
    mapRef.current = next;
    setMap(next);
    setSelectedWallTheme(next.wallTheme ?? 'stone');
    setSelectedFloorTheme(
      resolveEffectiveFloorTheme({
        mapFloorTheme: next.floorTheme ?? null,
        wallTheme: next.wallTheme ?? 'stone',
      })
    );
    setSizeDraft({ width: next.width, height: next.height });
    persistMap(next, selectedLevelRef.current);
    setStatus('Cambio rehecho.');
  }, [persistMap]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')
      ) {
        return;
      }
      const mod = e.ctrlKey || e.metaKey;
      const lower = e.key.toLowerCase();
      if (mod && lower === 'z' && !e.shiftKey) {
        e.preventDefault();
        handleUndo();
      } else if ((mod && lower === 'y') || (mod && lower === 'z' && e.shiftKey)) {
        e.preventDefault();
        handleRedo();
      } else if (!mod && !e.altKey) {
        if (lower === 'b') setDrawShape('brush');
        else if (lower === 'g') setDrawShape('fill');
        else if (lower === 'r') setDrawShape('rect');
        else if (lower === 'l') setDrawShape('line');
        else if (lower === 'i') setDrawShape('eyedropper');
        else if (lower === 'e') {
          setDrawShape('brush');
          setMode('eraseFloor');
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleRedo, handleUndo]);

  const applySize = (w: number, h: number) => {
    const next = resizeCustomMap(map, w, h);
    applyImmediate(next);
    setSizeDraft({ width: next.width, height: next.height });
  };

  const railMap = useMemo(() => {
    const lookup = new Map<string, CustomMapData['rails'][number]>();
    for (const r of map.rails) {
      lookup.set(`${r.gx},${r.gy}`, r);
    }
    return lookup;
  }, [map.rails]);

  const propMap = useMemo(() => {
    const lookup = new Map<string, MapProp>();
    for (const p of map.props ?? []) {
      lookup.set(`${p.gx},${p.gy}`, p);
    }
    return lookup;
  }, [map.props]);

  const conveyorMap = useMemo(() => {
    const lookup = new Map<string, { gx: number; gy: number; dir: Direction; speedPxPerSec?: number }>();
    for (const b of map.conveyors ?? []) {
      lookup.set(`${b.gx},${b.gy}`, b);
    }
    return lookup;
  }, [map.conveyors]);

  const trapMap = useMemo(() => {
    const lookup = new Map<string, CustomTrapTile>();
    for (const t of map.traps ?? []) {
      lookup.set(`${t.gx},${t.gy}`, t);
    }
    return lookup;
  }, [map.traps]);

  const propUrls = useMemo(() => {
    void propSpriteVer;
    const urls = new Map<MapPropKind, string>();
    for (const kind of MAP_PROP_ORDER) {
      urls.set(kind, getPropDataUrl(kind));
    }
    return urls;
  }, [propSpriteVer]);

  const destroyedPropUrls = useMemo(() => {
    void propSpriteVer;
    const urls = new Map<MapPropKind, string>();
    for (const kind of MAP_PROP_ORDER) {
      const destroyed = getDestroyedPropDataUrl(kind);
      if (destroyed) urls.set(kind, destroyed);
    }
    return urls;
  }, [propSpriteVer]);

  const spawnLookup = useMemo(() => {
    const lookup = new Map<string, number>();
    const points = getMapSpawnPoints(map.tiles, map.voidMask, map.customSpawns);
    points.forEach((pt, idx) => {
      lookup.set(`${pt.x},${pt.y}`, idx);
    });
    return lookup;
  }, [map.tiles, map.voidMask, map.customSpawns]);

  const stableTileMap = useMemo(() => {
    const lookup = new Map<
      string,
      {
        ground?: StablePropKind;
        low?: StablePropKind;
        fenceMask?: number;
        hasMount?: boolean;
        kind: StableEstablishmentKind;
        biome: WallThemeId;
      }
    >();
    const connectableKeys = new Set<string>();
    const fallbackTheme = map.wallTheme ?? 'moss';
    for (const est of map.stables ?? []) {
      const estBiome = resolveStableLocalBiome(
        est,
        map.wallThemes ?? null,
        map.floorThemes ?? null,
        fallbackTheme
      );
      for (const p of est.props) {
        const def = STABLE_PROP_DEFS[p.kind];
        if (!def) continue;
        const k = `${p.gx},${p.gy}`;
        const cur = lookup.get(k) ?? { kind: est.kind, biome: estBiome };
        cur[def.layer] = p.kind;
        cur.biome = estBiome;
        lookup.set(k, cur);
        if (def.layer === 'low' && isFenceConnectablePropKind(p.kind)) {
          connectableKeys.add(k);
        }
      }
      for (const m of est.mounts) {
        const k = `${m.gx},${m.gy}`;
        const cur = lookup.get(k) ?? { kind: est.kind, biome: estBiome };
        cur.hasMount = true;
        cur.biome = estBiome;
        lookup.set(k, cur);
      }
    }
    for (const p of map.stableProps ?? []) {
      const def = STABLE_PROP_DEFS[p.kind];
      if (!def) continue;
      const kind: StableEstablishmentKind =
        STABLE_PROP_META[p.kind].group === 'abandoned' ? 'abandoned_stable' : 'stable';
      const propBiome = resolveLocalBiomeAt(
        p.gx,
        p.gy,
        map.wallThemes ?? null,
        map.floorThemes ?? null,
        fallbackTheme
      );
      const k = `${p.gx},${p.gy}`;
      const cur = lookup.get(k) ?? { kind, biome: propBiome };
      cur[def.layer] = p.kind;
      cur.biome = propBiome;
      lookup.set(k, cur);
      if (def.layer === 'low' && isFenceConnectablePropKind(p.kind)) {
        connectableKeys.add(k);
      }
    }
    const hasConnectable = (gx: number, gy: number) => connectableKeys.has(`${gx},${gy}`);
    for (const [k, entry] of lookup.entries()) {
      if (entry.low && isFenceConnectablePropKind(entry.low)) {
        const [gx, gy] = k.split(',').map(Number);
        entry.fenceMask = resolveFenceConnectionMask(gx, gy, hasConnectable, map.tiles);
      }
    }
    return lookup;
  }, [map.stables, map.stableProps, map.tiles, map.wallTheme, map.wallThemes, map.floorThemes]);

  const stableUrls = useMemo(() => {
    void stableSpriteVer;
    const urls = new Map<StablePropKind, string>();
    const theme = map.wallTheme ?? 'moss';
    for (const kind of Object.keys(STABLE_PROP_DEFS) as StablePropKind[]) {
      const url = getStablePropDataUrl(kind, theme);
      if (url) urls.set(kind, url);
    }
    return urls;
  }, [stableSpriteVer, map.wallTheme]);

  const computeEditedMap = (
    current: CustomMapData,
    x: number,
    y: number,
    isInitialClick = false
  ): { next: CustomMapData | null; notice?: string } =>
    applyMapEditorCellAction(current, x, y, {
      mode,
      editScope,
      selectedTile,
      selectedWallTheme,
      selectedRail,
      selectedFloorKey,
      selectedFloorTheme,
      selectedPropKind,
      selectedPropBrushSize: propBrushSize,
      selectedStableKind,
      selectedStablePropKind,
      selectedConveyorDir,
      selectedConveyorSpeed,
      selectedTrapKind,
      selectedMageSpellKind,
      rotation,
      autoConnectOrtho,
      autoConnectRails,
      preserveRailings,
      isInitialClick,
    });

  const handleSelectEditScope = (nextScope: MapEditLayerScope) => {
    setEditScope(nextScope);
    if (nextScope === 'floor') {
      if (
        mode !== 'floor' &&
        mode !== 'eraseFloor' &&
        mode !== 'floorTheme' &&
        mode !== 'eraseFloorTheme' &&
        mode !== 'rotate'
      ) {
        setMode('floor');
      }
      setStatus('Solo Suelo activo: podés editar pisos, pasto, caminos y bordes sin tocar paredes ni bloques.');
    } else if (nextScope === 'wall') {
      setMode('paint');
      setSelectedTile(TileType.WALL);
      setStatus('Solo Paredes activo: colocá, re-temá o quitá muros sólidos sin tocar bloques ni suelos.');
    } else if (nextScope === 'block') {
      setMode('paint');
      setSelectedTile(TileType.BLOCK);
      setStatus('Solo Bloques activo: colocá, re-temá o quitá bloques destruibles sin tocar paredes ni suelos.');
    } else {
      setStatus('Edición completa activa: todas las capas del tablero están habilitadas.');
    }
  };

  const handleSelectFloorBiome = (theme: WallThemeId) => {
    const label = WALL_THEME_META.find((m) => m.id === theme)?.label ?? theme;
    setSelectedFloorTheme(theme);
    if (linkFloorAndWallBiome) {
      setSelectedWallTheme(theme);
    }
    if (floorThemeMode === 'global') {
      const next = applyFloorThemeToMap(mapRef.current, theme, {
        linkWalls: linkFloorAndWallBiome,
      });
      applyImmediate(next);
      setStatus(
        linkFloorAndWallBiome
          ? `Bioma global ${label} aplicado a suelos y muros.`
          : `Bioma global de suelo cambiado a ${label} (muros independientes).`
      );
    } else {
      setMode('floorTheme');
      setStatus(
        `Brocha de bioma de suelo: ${label}. Pintá cualquier celda para mezclar biomas sin borrar texturas.`
      );
    }
  };

  const handleApplyFloorBiomeToAll = () => {
    const label =
      WALL_THEME_META.find((m) => m.id === selectedFloorTheme)?.label ?? selectedFloorTheme;
    const next = applyFloorThemeToMap(mapRef.current, selectedFloorTheme, {
      clearOverrides: true,
      linkWalls: linkFloorAndWallBiome,
    });
    applyImmediate(next);
    setStatus(
      linkFloorAndWallBiome
        ? `Bioma ${label} aplicado a todo el mapa (suelos y muros unificados).`
        : `Bioma de suelo ${label} aplicado a todas las celdas.`
    );
  };

  const handleApplyThemeToLayer = (target: 'wall' | 'block') => {
    const label = WALL_THEME_META.find((m) => m.id === selectedWallTheme)?.label ?? selectedWallTheme;
    const next = applyWallThemeToLayer(map, target, selectedWallTheme);
    applyImmediate(next);
    setStatus(
      target === 'wall'
        ? `Bioma ${label} aplicado a todas las paredes sólidas.`
        : `Bioma ${label} aplicado a todos los bloques destruibles.`
    );
  };

  const applyShape = (shape: MapShapePreset) => {
    const next = applyMapShapePreset(map, shape);
    applyImmediate(next);
    const meta = MAP_SHAPE_PRESETS.find((s) => s.id === shape);
    setStatus(`Silueta aplicada: ${meta?.label ?? shape}. Podés seguir recortando casillas.`);
  };

  const applyTrimBounds = () => {
    const next = trimMapToActiveBounds(map);
    if (next === map) {
      setStatus('No hay bordes vacíos para recortar.');
      return;
    }
    applyImmediate(next);
    setSizeDraft({ width: next.width, height: next.height });
    setStatus(`Bordes ajustados a ${next.width} × ${next.height} casillas.`);
  };

  const applySealPerimeter = () => {
    const tiles = map.tiles.map((row) => [...row]);
    ensureSolidPerimeterWalls(tiles, map.voidMask, map.floorTiles, map.platformOverlays);
    const rails = map.rails.filter((r) => tiles[r.gy]?.[r.gx] === TileType.EMPTY);
    applyImmediate({ ...map, tiles, rails });
    setStatus('Muros perimetrales asegurados en todos los bordes exteriores y límites sin puente.');
  };

  const handleGenerateMap = () => {
    const hasExplicitShape = Boolean(genLayers.shapePreset && genLayers.shapePreset !== 'auto');
    if (
      !genLayers.floors &&
      !genLayers.walls &&
      !genLayers.blocks &&
      !genLayers.rails &&
      !genLayers.decorate &&
      !genLayers.shapeAndSize &&
      !genLayers.connectedRooms &&
      !hasExplicitShape
    ) {
      setStatus('Activá al menos una opción del generador (Suelo, Muros, Bloques, Rieles o Decorar).');
      return;
    }
    const next = generateRandomMapLayers(map, genLayers, undefined, genStyle);
    const label = MAP_GENERATION_STYLES.find((s) => s.id === genStyle)?.label ?? genStyle;
    const parts: string[] = [];
    if (genLayers.connectedRooms) {
      const connLabel =
        ROOM_CONNECTOR_OPTIONS.find((c) => c.id === (genLayers.connectorKind ?? 'mixed'))?.label ?? 'Mixto';
      const compLabel =
        ROOM_COMPOSITION_OPTIONS.find((c) => c.id === (genLayers.composition ?? 'auto'))?.label ?? 'Auto';
      const biomeLabel = WALL_THEME_META.find((m) => m.id === (next.wallTheme ?? 'stone'))?.label ?? (next.wallTheme ?? 'stone');
      parts.push(`Salas puenteadas (${compLabel}, ${connLabel}, bioma ${biomeLabel})`);
    } else {
      if (genLayers.walls) parts.push('Muros');
      if (genLayers.floors) parts.push('Suelo');
      if (genLayers.rails) parts.push(`Rieles (${next.rails.length})`);
    }
    if (genLayers.blocks) parts.push('Bloques');
    if (genLayers.decorate) parts.push('Decoración');
    if (next.includeStables !== false && (next.stables?.length ?? 0) > 0) {
      parts.push(`Establos (${next.stables!.length})`);
    }
    applyImmediate(next);
    setSizeDraft({ width: next.width, height: next.height });
    setStatus(`Mapa (${label}) generado: ${parts.join(' + ') || 'Silueta actualizada'}.`);
  };

  const handleConnectPaths = () => {
    const next = connectAllMapPaths(map);
    if (next === map) {
      setStatus('Todos los caminos e intersecciones ya están conectados.');
      return;
    }
    applyImmediate(next);
    setStatus('¡Caminos e intersecciones (incluyendo cruces de 4 vías) conectados automáticamente!');
  };

  const handleAutoEdgeStairs = () => {
    const res = autoGenerateMapEdgeStairs(map);
    if (res.notice) setStatus(res.notice);
    if (res.next) {
      applyImmediate(res.next);
    }
  };

  const resolveCellFromPoint = (clientX: number, clientY: number): { x: number; y: number } | null => {
    const el = document.elementFromPoint(clientX, clientY);
    const cell = el?.closest?.('[data-gx][data-gy]') as HTMLElement | null;
    if (!cell) return null;
    const x = Number(cell.dataset.gx);
    const y = Number(cell.dataset.gy);
    if (!Number.isInteger(x) || !Number.isInteger(y)) return null;
    const current = mapRef.current;
    if (x < 0 || y < 0 || x >= current.width || y >= current.height) return null;
    return { x, y };
  };

  const handleClearBlocks = () => {
    const res = clearAllDestructibleBlocks(map);
    if (!res.next) {
      setStatus('No hay bloques destruibles para limpiar.');
      return;
    }
    applyImmediate(res.next);
    setStatus(`Se eliminaron ${res.removed} bloques destruibles.`);
  };

  const handleEyedropperAt = (x: number, y: number) => {
    const current = mapRef.current;
    const pickedRail = current.rails.find((r) => r.gx === x && r.gy === y);
    if (pickedRail) {
      setSelectedRail(pickedRail.kind);
      setRotation(pickedRail.rotation);
      setMode('rail');
      setDrawShape('brush');
      setStatus(`Gotero: riel (${pickedRail.kind}) seleccionado.`);
      return;
    }
    const pickedTile = current.tiles[y]?.[x];
    if (pickedTile === TileType.WALL || pickedTile === TileType.BLOCK) {
      const theme = current.wallThemes?.[y]?.[x] ?? current.wallTheme ?? 'stone';
      setSelectedWallTheme(theme);
      setSelectedTile(pickedTile);
      setMode('paint');
      setDrawShape('brush');
      setStatus(
        `Gotero: ${pickedTile === TileType.WALL ? 'muro' : 'bloque'} (${WALL_THEME_META.find((m) => m.id === theme)?.label ?? theme}).`
      );
      return;
    }
    const pickedFloorTheme = resolveEffectiveFloorTheme({
      cellFloorTheme: current.floorThemes?.[y]?.[x] ?? null,
      mapFloorTheme: current.floorTheme ?? null,
      wallTheme: current.wallTheme ?? 'stone',
    });
    setSelectedFloorTheme(pickedFloorTheme);
    const pickedFloor = current.floorTiles[y]?.[x];
    if (pickedFloor) {
      setSelectedFloorKey(pickedFloor);
      if (isOrthoTileKey(pickedFloor)) {
        const orthoRegion = getOrthoTileRegion(pickedFloor);
        if (orthoRegion) {
          setSelectedAtlas('ortho');
          setSelectedOrthoCategory(orthoRegion.category);
        }
      }
      setMode('floor');
      setDrawShape('brush');
      const biomeLabel = WALL_THEME_META.find((m) => m.id === pickedFloorTheme)?.label ?? pickedFloorTheme;
      setStatus(`Gotero: suelo "${getAnyFloorTileLabel(pickedFloor)}" (${biomeLabel}) seleccionado.`);
      return;
    }
    const biomeLabel = WALL_THEME_META.find((m) => m.id === pickedFloorTheme)?.label ?? pickedFloorTheme;
    setStatus(`Gotero: bioma de suelo ${biomeLabel} capturado.`);
  };

  const applyStrokeTo = (targetX: number, targetY: number) => {
    const prev = lastDragCellRef.current;
    const isSingleClickStroke = !prev && visitedDragCellsRef.current.size === 0;
    const isOrthoPathStroke =
      (mode === 'floor' && autoConnectOrtho && Boolean(getOrthoFamilyFromKey(selectedFloorKey))) ||
      (mode === 'rail' && autoConnectRails);
    const lineCells = prev
      ? isOrthoPathStroke
        ? getOrthogonalGridLineCells(prev.x, prev.y, targetX, targetY)
        : getGridLineCells(prev.x, prev.y, targetX, targetY)
      : [{ x: targetX, y: targetY }];

    let current = mapRef.current;
    let changed = false;
    let notice: string | undefined;

    for (let idx = 0; idx < lineCells.length; idx++) {
      const basePt = lineCells[idx];
      const symPoints = expandSymmetricPoints(
        basePt.x,
        basePt.y,
        current.width,
        current.height,
        symmetry
      );
      for (const pt of symPoints) {
        if (pt.x < 0 || pt.y < 0 || pt.x >= current.width || pt.y >= current.height) continue;
        const key = `${pt.x},${pt.y}`;
        if ((mode === 'rotate' || mode === 'floor' || mode === 'edgeStair') && visitedDragCellsRef.current.has(key)) continue;

        const result = computeEditedMap(current, pt.x, pt.y, isSingleClickStroke && idx === 0);
        if (result.notice) notice = result.notice;
        visitedDragCellsRef.current.add(key);
        if (result.next) {
          current = result.next;
          changed = true;
        }
      }
    }

    lastDragCellRef.current = { x: targetX, y: targetY };
    if (notice) setStatus(notice);
    if (changed) {
      mapRef.current = current;
      pendingPersistRef.current = current;
      setMap(current);
    }
  };

  const startPointerToolAt = (x: number, y: number) => {
    if (drawShape === 'eyedropper') {
      handleEyedropperAt(x, y);
      return;
    }
    if (drawShape === 'fill') {
      const res = applyMapEditorFloodFill(mapRef.current, x, y, getActionOpts(false), symmetry);
      if (res.notice) setStatus(res.notice);
      if (res.next) {
        applyImmediate(res.next);
        setStatus(`Relleno aplicado en ${res.count} casillas.`);
      }
      return;
    }
    if (drawShape === 'rect' || drawShape === 'line') {
      isDraggingRef.current = true;
      const anchor = { x, y };
      shapeAnchorRef.current = anchor;
      shapeHoverRef.current = anchor;
      setShapeAnchor(anchor);
      setShapeHover(anchor);
      return;
    }
    isDraggingRef.current = true;
    strokeStartSnapshotRef.current = mapRef.current;
    lastDragCellRef.current = null;
    visitedDragCellsRef.current.clear();
    applyStrokeTo(x, y);
  };

  const handleGridPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (isDraggingRef.current && (lastDragCellRef.current || shapeAnchorRef.current)) {
      activePointerIdRef.current = e.pointerId;
      try {
        e.currentTarget.setPointerCapture(e.pointerId);
      } catch {
        // Ignore synthetic events without active pointer id
      }
      return;
    }
    const cell = resolveCellFromPoint(e.clientX, e.clientY);
    if (!cell) return;
    e.preventDefault();
    activePointerIdRef.current = e.pointerId;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic events without active pointer id
    }
    startPointerToolAt(cell.x, cell.y);
  };

  const handleGridPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current) return;
    if (e.pointerType === 'mouse' && (e.buttons & 1) === 0) {
      finishDrag();
      return;
    }
    const cell = resolveCellFromPoint(e.clientX, e.clientY);
    if (!cell) return;
    if (shapeAnchorRef.current && (drawShape === 'rect' || drawShape === 'line')) {
      const prevHover = shapeHoverRef.current;
      if (prevHover && prevHover.x === cell.x && prevHover.y === cell.y) return;
      shapeHoverRef.current = cell;
      setShapeHover(cell);
      return;
    }
    const prev = lastDragCellRef.current;
    if (prev && prev.x === cell.x && prev.y === cell.y) return;
    e.preventDefault();
    applyStrokeTo(cell.x, cell.y);
  };

  const handleCellPointerDown = (x: number, y: number, e: React.PointerEvent) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    // If grid handler already started this stroke, avoid double-editing the start cell
    if (isDraggingRef.current && (lastDragCellRef.current || shapeAnchorRef.current)) return;
    startPointerToolAt(x, y);
  };

  const handleCellPointerEnter = (x: number, y: number) => {
    if (!isDraggingRef.current) return;
    if (shapeAnchorRef.current && (drawShape === 'rect' || drawShape === 'line')) {
      const prevHover = shapeHoverRef.current;
      if (prevHover && prevHover.x === x && prevHover.y === y) return;
      const nextHover = { x, y };
      shapeHoverRef.current = nextHover;
      setShapeHover(nextHover);
      return;
    }
    const prev = lastDragCellRef.current;
    if (prev && prev.x === x && prev.y === y) return;
    applyStrokeTo(x, y);
  };

  const previewCellKeys = useMemo(() => {
    const keys = new Set<string>();
    if (!shapeAnchor || !shapeHover) return keys;
    const basePoints =
      drawShape === 'rect'
        ? getRectCells(shapeAnchor.x, shapeAnchor.y, shapeHover.x, shapeHover.y, hollowRect)
        : drawShape === 'line'
          ? mode === 'rail' && autoConnectRails
            ? getOrthogonalGridLineCells(shapeAnchor.x, shapeAnchor.y, shapeHover.x, shapeHover.y)
            : mode === 'floor' && autoConnectOrtho && Boolean(getOrthoFamilyFromKey(selectedFloorKey))
              ? getOrthogonalGridLineCells(shapeAnchor.x, shapeAnchor.y, shapeHover.x, shapeHover.y)
              : getGridLineCells(shapeAnchor.x, shapeAnchor.y, shapeHover.x, shapeHover.y)
          : [];
    for (const pt of basePoints) {
      for (const sp of expandSymmetricPoints(pt.x, pt.y, map.width, map.height, symmetry)) {
        keys.add(`${sp.x},${sp.y}`);
      }
    }
    return keys;
  }, [
    autoConnectOrtho,
    autoConnectRails,
    drawShape,
    hollowRect,
    map.height,
    map.width,
    mode,
    selectedFloorKey,
    shapeAnchor,
    shapeHover,
    symmetry,
  ]);

  const handleSave = () => {
    persistMap(map, selectedLevel);
  };

  const handlePlay = () => {
    if (!isCustomMapPlayable(map)) {
      setStatus('Mantené libres las cuatro zonas de aparición (sin bloques, rieles, agua o lava sin puente).');
      return;
    }
    const toLaunch: CustomMapData =
      selectedLevel !== null ? { ...map, targetLevel: selectedLevel } : { ...map, targetLevel: null };
    if (!persistMap(toLaunch, selectedLevel)) {
      return;
    }
    onPlay(toLaunch);
  };

  const handleReset = () => {
    if (selectedLevel !== null) {
      deleteLevelOverride(selectedLevel);
      const fresh = createMapFromGameLevel(selectedLevel);
      setSavedOverrides(listSavedLevelOverrideNumbers());
      setMap(fresh);
      setSelectedWallTheme(fresh.wallTheme ?? 'stone');
      setSelectedFloorTheme(
        resolveEffectiveFloorTheme({
          mapFloorTheme: fresh.floorTheme ?? null,
          wallTheme: fresh.wallTheme ?? 'stone',
        })
      );
      setSizeDraft({ width: fresh.width, height: fresh.height });
      clearHistory();
      setStatus(`Nivel ${selectedLevel} restablecido al mapa original.`);
      return;
    }
    const fresh = createDefaultCustomMap();
    applyImmediate(fresh);
    setSelectedWallTheme(fresh.wallTheme ?? 'stone');
    setSelectedFloorTheme(
      resolveEffectiveFloorTheme({
        mapFloorTheme: fresh.floorTheme ?? null,
        wallTheme: fresh.wallTheme ?? 'stone',
      })
    );
    setSizeDraft({ width: fresh.width, height: fresh.height });
  };

  const selectedLevelBiome = selectedLevel ? getWorldBiomeForLevel(selectedLevel) : null;
  const selectedLevelHasOverride = selectedLevel !== null && savedOverrides.includes(selectedLevel);
  const selectedFloorLabel = getAnyFloorTileLabel(selectedFloorKey);
  const activeKeySupportsAutoConnect = Boolean(getOrthoFamilyFromKey(selectedFloorKey));

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-[#070a14] p-2 sm:p-3">
      <section className="flex h-[95vh] w-full max-w-[1380px] flex-col overflow-hidden rounded-2xl border border-sky-400/35 bg-[#10182a] p-3 text-slate-100 shadow-2xl sm:p-4">
        <header className="flex shrink-0 flex-wrap items-center justify-between gap-2.5 border-b border-slate-700 pb-2.5">
          <div className="flex flex-wrap items-center gap-3">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-sky-300">
                Editor · v{APP_VERSION}
              </p>
              <h1 className="text-base font-black leading-tight tracking-wide sm:text-lg">
                EDITOR DE MAPAS
              </h1>
              <p className="text-[10px] text-slate-400">
                {selectedLevel !== null
                  ? `Nivel ${selectedLevel} (${selectedLevelBiome?.shortLabel ?? ''}) · ${map.width} × ${map.height}`
                  : `Mapa libre · ${map.width} × ${map.height}`}
                {selectedLevelHasOverride && (
                  <span className="ml-1.5 inline-block rounded border border-emerald-400/50 bg-emerald-500/15 px-1 py-0.5 text-[9px] font-bold text-emerald-200">
                    Editado
                  </span>
                )}
              </p>
            </div>

            <div className="flex items-center gap-2 rounded-xl border border-amber-400/35 bg-[#0b1220] px-2.5 py-1.5">
              <label
                htmlFor="editor-level-select"
                className="text-[10px] font-bold uppercase tracking-wider text-amber-200 whitespace-nowrap"
              >
                Nivel a editar
              </label>
              <select
                id="editor-level-select"
                value={selectedLevel === null ? 'free' : String(selectedLevel)}
                onChange={(e) => switchTargetLevel(e.target.value)}
                className="rounded-lg border border-slate-600 bg-[#080f1d] px-2 py-1 text-xs font-semibold text-white"
              >
                <option value="free">Mapa libre (propio)</option>
                {LEVEL_OPTIONS.map((lv) => {
                  const biome = getWorldBiomeForLevel(lv);
                  const bossTag = isBossStage(lv) ? ' · Jefe' : '';
                  const savedTag = savedOverrides.includes(lv) ? ' · [Guardado]' : '';
                  return (
                    <option key={lv} value={String(lv)}>
                      {`Nivel ${lv} · ${biome.shortLabel}${bossTag}${savedTag}`}
                    </option>
                  );
                })}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={handleSave}
              className="rounded-lg border border-emerald-400/60 bg-emerald-500/15 px-2.5 py-1.5 text-[11px] font-black text-emerald-200 hover:bg-emerald-500/25"
            >
              {selectedLevel !== null ? `GUARDAR NIVEL ${selectedLevel}` : 'GUARDAR MAPA'}
            </button>
            <button
              type="button"
              onClick={() => {
                setPubName(map.name || 'Mi Arena');
                setPubDesc('');
                setPubMsg(null);
                setShowPublishModal(true);
              }}
              className="rounded-lg border border-amber-400/60 bg-amber-500/15 px-2.5 py-1.5 text-[11px] font-black text-amber-200 hover:bg-amber-500/25"
            >
              PUBLICAR / COMPARTIR
            </button>
            <button
              type="button"
              onClick={handlePlay}
              disabled={!isCustomMapPlayable(map)}
              className="rounded-lg bg-sky-400 px-3 py-1.5 text-[11px] font-black text-slate-950 hover:bg-sky-300 disabled:opacity-40"
            >
              {selectedLevel !== null ? `PROBAR NIVEL ${selectedLevel}` : 'PROBAR MAPA'}
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-[10px] font-bold text-slate-300 hover:bg-slate-800"
            >
              {selectedLevel !== null ? `RESTABLECER ${selectedLevel}` : 'RESTABLECER'}
            </button>
            <button
              type="button"
              onClick={onBack}
              className="rounded-lg border border-slate-600 bg-slate-800 px-2.5 py-1.5 text-[11px] font-bold hover:bg-slate-700"
            >
              VOLVER
            </button>
          </div>
        </header>

        <div className="mt-2.5 grid min-h-0 flex-1 grid-cols-1 gap-3 overflow-hidden lg:grid-cols-[296px_minmax(0,1fr)]">
          <aside className="flex min-h-0 flex-col gap-2.5 overflow-y-auto pr-1">
            <p className="rounded-lg border border-slate-700/70 bg-[#0b1220] px-2.5 py-1.5 text-[10px] leading-snug text-slate-300" aria-live="polite">
              {status}
            </p>
            <label className="flex flex-col gap-1 text-xs font-semibold text-slate-300">
              Nombre del mapa
              <input
                value={map.name}
                maxLength={32}
                onChange={(e) => applyImmediate({ ...map, name: e.target.value.slice(0, 32) })}
                className="rounded-lg border border-slate-600 bg-[#080f1d] px-3 py-2 text-sm text-white"
              />
            </label>

            {/* Editing Layer Scope Selector */}
            <div className="rounded-xl border border-sky-400/40 bg-[#0b1220] p-2.5">
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <h2 className="text-[11px] font-bold uppercase tracking-wider text-sky-200">
                  Qué modificar
                </h2>
                <span className="text-[9px] font-semibold text-slate-400">
                  {editScope === 'all'
                    ? 'Todas las capas'
                    : editScope === 'floor'
                      ? 'Protege muros/bloques'
                      : editScope === 'wall'
                        ? 'Protege suelo/bloques'
                        : 'Protege suelo/paredes'}
                </span>
              </div>
              <div
                className="grid grid-cols-2 gap-1"
                role="radiogroup"
                aria-label="Seleccionar qué capa modificar en el tablero"
              >
                {(
                  [
                    { id: 'all', label: 'Todo' },
                    { id: 'floor', label: 'Solo Suelo' },
                    { id: 'wall', label: 'Solo Paredes' },
                    { id: 'block', label: 'Solo Bloques' },
                  ] as const
                ).map((item) => {
                  const active = editScope === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => handleSelectEditScope(item.id)}
                      className={
                        'rounded-md border px-2 py-1.5 text-[10px] font-black transition ' +
                        (active
                          ? 'border-sky-300 bg-sky-500/25 text-sky-100 ring-1 ring-sky-400/50'
                          : 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800')
                      }
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Unified Map Generator (single button + layers, rooms, rails, shape & style) */}
            <div className="rounded-xl border border-amber-400/45 bg-[#0b1220] p-3">
              <div className="mb-2 flex items-center justify-between gap-2">
                <h2 className="text-[11px] font-black uppercase tracking-wider text-amber-200">
                  Generador de mapa
                </h2>
                <span className="text-[9px] font-semibold text-slate-400">
                  Todo en 1 clic
                </span>
              </div>

              <div className="grid grid-cols-3 gap-1">
                {(
                  [
                    { key: 'floors', label: 'Suelo' },
                    { key: 'walls', label: 'Muros' },
                    { key: 'blocks', label: 'Bloques' },
                    { key: 'rails', label: 'Rieles' },
                    { key: 'decorate', label: 'Decorar' },
                  ] as const
                ).map((item) => {
                  const checked = Boolean(genLayers[item.key]);
                  return (
                    <label
                      key={item.key}
                      className={
                        'flex cursor-pointer items-center justify-center gap-1 rounded border px-1.5 py-1 text-[9.5px] font-bold transition select-none ' +
                        (checked
                          ? 'border-emerald-400/60 bg-emerald-500/15 text-emerald-100'
                          : 'border-slate-700 bg-slate-900 text-slate-400 hover:bg-slate-800')
                      }
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setGenLayers((prev) => ({ ...prev, [item.key]: !prev[item.key] }))
                        }
                        aria-label={`Incluir ${item.label} al generar mapa`}
                        className="h-3 w-3 accent-emerald-400"
                      />
                      <span>{item.label}</span>
                    </label>
                  );
                })}
                <label
                  className={
                    'flex cursor-pointer items-center justify-center gap-1 rounded border px-1.5 py-1 text-[9.5px] font-bold transition select-none ' +
                    (genLayers.shapeAndSize
                      ? 'border-sky-400/60 bg-sky-500/15 text-sky-100'
                      : 'border-slate-700 bg-slate-900 text-slate-400 hover:bg-slate-800')
                  }
                  title="Cambia tamaño y silueta automáticamente al generar"
                >
                  <input
                    type="checkbox"
                    checked={Boolean(genLayers.shapeAndSize)}
                    onChange={() =>
                      setGenLayers((prev) => ({ ...prev, shapeAndSize: !prev.shapeAndSize }))
                    }
                    aria-label="Variar tamaño y silueta al generar"
                    className="h-3 w-3 accent-sky-400"
                  />
                  <span>Tamaño</span>
                </label>
              </div>

              <div className="mt-2 grid grid-cols-2 gap-1.5">
                <label className="flex flex-col gap-0.5 text-[9px] font-bold uppercase tracking-wider text-slate-400">
                  Salas
                  <select
                    value={String(genLayers.rooms ?? 'auto')}
                    onChange={(e) => {
                      const v = e.target.value;
                      setGenLayers((prev) => ({
                        ...prev,
                        rooms: v === 'auto' ? 'auto' : Number(v),
                      }));
                    }}
                    aria-label="Cantidad de salas"
                    className="rounded border border-slate-700 bg-slate-900 px-1.5 py-1 text-[10px] font-bold text-slate-100"
                  >
                    <option value="auto">Auto</option>
                    <option value="1">1 (Abierta)</option>
                    <option value="2">2 Salas</option>
                    <option value="4">4 Salas</option>
                    <option value="6">6 Salas</option>
                    <option value="9">9 Salas</option>
                    <option value="12">12 Salas</option>
                  </select>
                </label>
                <label className="flex flex-col gap-0.5 text-[9px] font-bold uppercase tracking-wider text-slate-400">
                  Silueta
                  <select
                    value={genLayers.shapePreset ?? 'auto'}
                    onChange={(e) =>
                      setGenLayers((prev) => ({
                        ...prev,
                        shapePreset: e.target.value as MapShapePreset | 'auto',
                      }))
                    }
                    aria-label="Silueta al generar"
                    className="rounded border border-slate-700 bg-slate-900 px-1.5 py-1 text-[10px] font-bold text-slate-100"
                  >
                    <option value="auto">Auto (variada)</option>
                    {MAP_SHAPE_PRESETS.map((preset) => (
                      <option key={preset.id} value={preset.id}>
                        {preset.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="mt-2 grid grid-cols-2 items-end gap-1.5">
                <label
                  className={
                    'col-span-2 flex h-[26px] cursor-pointer items-center justify-center gap-1.5 rounded border px-2 text-[9.5px] font-bold transition select-none whitespace-nowrap focus-within:outline focus-within:outline-2 focus-within:outline-amber-300 ' +
                    (genLayers.connectedRooms
                      ? 'border-amber-400/70 bg-amber-500/20 text-amber-100'
                      : 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800')
                  }
                  title="Genera salas de distintos tamaños conectadas por puentes de piedra, escaleras o pasillos sobre abismo, agua o lava"
                >
                  <input
                    type="checkbox"
                    checked={Boolean(genLayers.connectedRooms)}
                    onChange={() =>
                      setGenLayers((prev) => ({
                        ...prev,
                        connectedRooms: !prev.connectedRooms,
                      }))
                    }
                    aria-label="Generar salas puenteadas con puentes o escaleras"
                    className="h-3 w-3 accent-amber-400 focus-visible:outline-none"
                  />
                  <span>Salas puenteadas</span>
                </label>
                <label className="flex flex-col gap-0.5 text-[9px] font-bold uppercase tracking-wider text-slate-400">
                  Composición
                  <select
                    value={genLayers.composition ?? 'auto'}
                    disabled={!genLayers.connectedRooms}
                    onChange={(e) =>
                      setGenLayers((prev) => ({
                        ...prev,
                        composition: e.target.value as RoomCompositionArchetype,
                      }))
                    }
                    aria-label="Composición de salas conectadas"
                    className="h-[26px] rounded border border-slate-700 bg-slate-900 px-1.5 text-[10px] font-bold text-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-300 disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    {ROOM_COMPOSITION_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="flex flex-col gap-0.5 text-[9px] font-bold uppercase tracking-wider text-slate-400">
                  Conector
                  <select
                    value={genLayers.connectorKind ?? 'mixed'}
                    disabled={!genLayers.connectedRooms}
                    onChange={(e) =>
                      setGenLayers((prev) => ({
                        ...prev,
                        connectorKind: e.target.value as RoomConnectorKind,
                      }))
                    }
                    aria-label="Tipo de conector entre salas"
                    className="h-[26px] rounded border border-slate-700 bg-slate-900 px-1.5 text-[10px] font-bold text-slate-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-amber-300 disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    {ROOM_CONNECTOR_OPTIONS.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              {genLayers.connectedRooms && (
                <p className="mt-1 text-[9px] leading-tight text-amber-200/80">
                  {genLayers.rooms === 'auto' ? '4 salas · ' : `${genLayers.rooms} salas · `}
                  {(
                    ROOM_COMPOSITION_OPTIONS.find((opt) => opt.id === (genLayers.composition ?? 'auto'))?.label ??
                    'Auto'
                  )}
                  {' · '}
                  {(
                    ROOM_CONNECTOR_OPTIONS.find((opt) => opt.id === (genLayers.connectorKind ?? 'mixed'))?.label ??
                    'Mixto'
                  ).toLowerCase()}
                  {' (sin madera sobre lava)'}
                </p>
              )}

              <div className="mt-2 grid grid-cols-5 gap-1">
                {MAP_GENERATION_STYLES.map((styleOpt) => {
                  const active = genStyle === styleOpt.id;
                  return (
                    <button
                      key={styleOpt.id}
                      type="button"
                      onClick={() => setGenStyle(styleOpt.id)}
                      title={styleOpt.description}
                      aria-pressed={active}
                      className={
                        'rounded border px-1 py-1 text-[8.5px] font-bold transition truncate ' +
                        (active
                          ? 'border-sky-300 bg-sky-500/20 text-sky-100'
                          : 'border-slate-700 bg-slate-900 text-slate-400 hover:bg-slate-800 hover:text-slate-200')
                      }
                    >
                      {styleOpt.label}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={handleGenerateMap}
                className="mt-2 w-full rounded-lg border border-amber-300/75 bg-amber-500/25 px-3 py-2 text-[11px] font-black tracking-wide text-amber-100 hover:bg-amber-500/35 transition shadow-sm"
              >
                ⚡ GENERAR MAPA
              </button>
            </div>

            {/* Shape & Cutout Tools (non-rectangular carving) */}
            <div className="rounded-xl border border-rose-400/35 bg-[#0b1220] p-3">
              <div className="mb-2 flex items-center justify-between gap-2">
                <h2 className="text-[11px] font-bold uppercase tracking-wider text-rose-200">
                  Recortar y forma
                </h2>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={applySealPerimeter}
                    className="rounded border border-emerald-400/50 bg-emerald-500/15 px-2 py-0.5 text-[9px] font-bold text-emerald-100 hover:bg-emerald-500/25"
                    title="Sella con muros sólidos todos los bordes exteriores y casillas límite con el vacío"
                  >
                    SELLAR MUROS
                  </button>
                  <button
                    type="button"
                    onClick={applyTrimBounds}
                    className="rounded border border-amber-400/50 bg-amber-500/15 px-2 py-0.5 text-[9px] font-bold text-amber-100 hover:bg-amber-500/25"
                    title="Elimina filas y columnas vacías del contorno"
                  >
                    AJUSTAR BORDES
                  </button>
                </div>
              </div>
              <div className="mb-2 grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => setMode('void')}
                  aria-pressed={mode === 'void'}
                  className={
                    'rounded-lg border px-2 py-1.5 text-[10px] font-black ' +
                    (mode === 'void'
                      ? 'border-rose-300 bg-rose-500/25 text-rose-100 ring-1 ring-rose-400/50'
                      : 'border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800')
                  }
                >
                  RECORTAR
                </button>
                <button
                  type="button"
                  onClick={() => setMode('restoreVoid')}
                  aria-pressed={mode === 'restoreVoid'}
                  className={
                    'rounded-lg border px-2 py-1.5 text-[10px] font-black ' +
                    (mode === 'restoreVoid'
                      ? 'border-sky-300 bg-sky-500/25 text-sky-100 ring-1 ring-sky-400/50'
                      : 'border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800')
                  }
                >
                  RESTAURAR
                </button>
              </div>
              <div className="grid grid-cols-2 gap-1">
                {MAP_SHAPE_PRESETS.map((preset, idx) => {
                  const spanLast = idx === MAP_SHAPE_PRESETS.length - 1 && MAP_SHAPE_PRESETS.length % 2 === 1;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => applyShape(preset.id)}
                      aria-label={`Silueta ${preset.label}`}
                      className={
                        'flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-900 px-2 py-1.5 text-left text-[10px] font-bold text-slate-200 hover:border-rose-300/60 hover:bg-slate-800 ' +
                        (spanLast ? 'col-span-2 justify-center' : '')
                      }
                    >
                      <ShapeIcon shape={preset.id} />
                      <span>{preset.label}</span>
                    </button>
                  );
                })}
              </div>
              <p className="mt-1.5 text-[9px] leading-snug text-slate-400">
                Elegí una silueta o arrastrá con RECORTAR para quitar casillas y crear cualquier forma.
              </p>
            </div>

            {/* Player Spawns */}
            <div className="rounded-xl border border-sky-400/35 bg-[#0b1220] p-3">
              <div className="mb-2 flex items-center justify-between gap-2">
                <h2 className="text-[11px] font-bold uppercase tracking-wider text-sky-200">
                  Reaparición (Spawns)
                </h2>
                {map.customSpawns && (
                  <button
                    type="button"
                    onClick={() => {
                      applyImmediate({ ...map, customSpawns: undefined });
                      setStatus('Spawns restablecidos a las esquinas automáticas.');
                    }}
                    className="rounded border border-slate-600 bg-slate-800 px-2 py-0.5 text-[9px] font-bold text-slate-300 hover:bg-slate-700"
                  >
                    Restablecer
                  </button>
                )}
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {[
                  { id: 'spawn1' as ToolMode, label: 'J1 (Rojo)', color: 'border-rose-400 bg-rose-500/20 text-rose-200' },
                  { id: 'spawn2' as ToolMode, label: 'J2 (Azul)', color: 'border-sky-400 bg-sky-500/20 text-sky-200' },
                  { id: 'spawn3' as ToolMode, label: 'J3 (Verde)', color: 'border-emerald-400 bg-emerald-500/20 text-emerald-200' },
                  { id: 'spawn4' as ToolMode, label: 'J4 (Amarillo)', color: 'border-amber-400 bg-amber-500/20 text-amber-200' },
                ].map((sp) => {
                  const active = mode === sp.id;
                  return (
                    <button
                      key={sp.id}
                      type="button"
                      onClick={() => setMode(sp.id)}
                      aria-pressed={active}
                      className={
                        'rounded-lg border px-2 py-1.5 text-[10px] font-black transition ' +
                        (active
                          ? `${sp.color} ring-2 ring-white/50`
                          : 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800')
                      }
                    >
                      {sp.label}
                    </button>
                  );
                })}
              </div>
              <p className="mt-1.5 text-[9px] leading-snug text-slate-400">
                Seleccioná un jugador y tocá cualquier celda libre para ubicar exactamente su reaparición.
              </p>
            </div>

            {/* Unified Tiles, Grass & Orthogonal Autotiles Palette (196 real 16x16 sprites) */}
            <div className="rounded-xl border border-emerald-400/30 bg-[#0b1220] p-3">
              <div className="mb-2 flex items-center justify-between gap-2">
                <h2 className="text-[11px] font-bold uppercase tracking-wider text-emerald-200">
                  Suelos y caminos (16×16)
                </h2>
                <button
                  type="button"
                  onClick={() => setMode('eraseFloor')}
                  aria-pressed={mode === 'eraseFloor'}
                  className={
                    'rounded border px-2 py-1 text-[9px] font-bold ' +
                    (mode === 'eraseFloor'
                      ? 'border-rose-300 bg-rose-500/20 text-rose-100'
                      : 'border-slate-700 bg-slate-900 text-slate-300')
                  }
                >
                  LIMPIAR
                </button>
              </div>

              {/* 7-Biome Real Floor Palette Selector (Global or Per-Cell Brush) */}
              <div className="mb-2.5 rounded-lg border border-sky-400/30 bg-slate-950/70 p-2">
                <div className="mb-1.5 flex items-center justify-between gap-1.5">
                  <p className="text-[9px] font-bold uppercase tracking-wider text-sky-200">
                    Bioma del suelo
                  </p>
                  <span className="text-[9px] font-semibold text-slate-300">
                    {WALL_THEME_META.find((m) => m.id === selectedFloorTheme)?.label}
                  </span>
                </div>
                <div className="mb-1.5 grid grid-cols-7 gap-1" role="group" aria-label="Bioma del suelo">
                  {WALL_THEME_META.map((meta) => {
                    const swatchUrl = floorBiomeSwatches.get(meta.id) ?? null;
                    const active = selectedFloorTheme === meta.id;
                    return (
                      <button
                        key={meta.id}
                        type="button"
                        title={`Bioma de suelo: ${meta.label}`}
                        aria-label={`Bioma de suelo: ${meta.label}`}
                        aria-pressed={active}
                        onClick={() => handleSelectFloorBiome(meta.id)}
                        className={
                          'relative aspect-square overflow-hidden rounded-md border p-0.5 transition ' +
                          (active
                            ? 'border-sky-300 bg-sky-500/25 ring-2 ring-sky-400/50'
                            : 'border-slate-700 bg-slate-900 hover:border-slate-400')
                        }
                      >
                        {swatchUrl ? (
                          <img
                            src={swatchUrl}
                            alt={meta.label}
                            draggable={false}
                            className="h-full w-full rounded-[3px] object-cover"
                            style={{ imageRendering: 'pixelated' }}
                          />
                        ) : (
                          <span
                            className="block h-full w-full rounded-[3px]"
                            style={{ backgroundColor: BIOME_FLOOR_PALETTES[meta.id].thumbGrassHex }}
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
                <div className="mb-1.5 grid grid-cols-2 gap-1">
                  <button
                    type="button"
                    aria-pressed={floorThemeMode === 'global'}
                    onClick={() => {
                      setFloorThemeMode('global');
                      if (mode === 'floorTheme' || mode === 'eraseFloorTheme') {
                        setMode('floor');
                      }
                    }}
                    className={
                      'rounded border px-1.5 py-1 text-[9px] font-bold transition ' +
                      (floorThemeMode === 'global'
                        ? 'border-sky-300 bg-sky-500/20 text-sky-100'
                        : 'border-slate-700 bg-slate-900 text-slate-400 hover:text-slate-200')
                    }
                  >
                    Global
                  </button>
                  <button
                    type="button"
                    aria-pressed={floorThemeMode === 'brush' || mode === 'floorTheme'}
                    onClick={() => {
                      setFloorThemeMode('brush');
                      setMode('floorTheme');
                    }}
                    className={
                      'rounded border px-1.5 py-1 text-[9px] font-bold transition ' +
                      (floorThemeMode === 'brush' || mode === 'floorTheme'
                        ? 'border-emerald-300 bg-emerald-500/20 text-emerald-100'
                        : 'border-slate-700 bg-slate-900 text-slate-400 hover:text-slate-200')
                    }
                  >
                    Brocha celda
                  </button>
                </div>
                <button
                  type="button"
                  aria-pressed={linkFloorAndWallBiome}
                  onClick={() => setLinkFloorAndWallBiome((prev) => !prev)}
                  className={
                    'mb-1.5 flex w-full items-center justify-between rounded border px-2 py-1 text-[9px] font-bold transition ' +
                    (linkFloorAndWallBiome
                      ? 'border-amber-300/75 bg-amber-500/15 text-amber-100'
                      : 'border-slate-700 bg-slate-900 text-slate-400 hover:text-slate-200')
                  }
                >
                  <span>Vincular con muros</span>
                  <span>{linkFloorAndWallBiome ? 'SÍ' : 'NO'}</span>
                </button>
                <div className="grid grid-cols-2 gap-1">
                  <button
                    type="button"
                    onClick={handleApplyFloorBiomeToAll}
                    title="Aplica el bioma elegido a todo el mapa y limpia excepciones por celda"
                    className="rounded border border-sky-400/50 bg-sky-500/15 px-1.5 py-1 text-[9px] font-black text-sky-100 transition hover:bg-sky-500/25"
                  >
                    Aplicar a todo
                  </button>
                  <button
                    type="button"
                    aria-pressed={mode === 'eraseFloorTheme'}
                    onClick={() => {
                      setFloorThemeMode('brush');
                      setMode((prev) => (prev === 'eraseFloorTheme' ? 'floorTheme' : 'eraseFloorTheme'));
                    }}
                    title="Borra el bioma pintado en celdas para volver al bioma global"
                    className={
                      'rounded border px-1.5 py-1 text-[9px] font-bold transition ' +
                      (mode === 'eraseFloorTheme'
                        ? 'border-rose-300 bg-rose-500/20 text-rose-100'
                        : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-rose-400/50')
                    }
                  >
                    Borrar zona
                  </button>
                </div>
              </div>

              <div className="mb-2 flex items-center gap-1.5">
                <button
                  type="button"
                  aria-pressed={autoConnectOrtho}
                  onClick={() => setAutoConnectOrtho((prev) => !prev)}
                  className={
                    'flex flex-1 items-center justify-between rounded-md border px-2 py-1.5 text-[10px] font-bold transition ' +
                    (autoConnectOrtho
                      ? 'border-sky-300 bg-sky-500/20 text-sky-100'
                      : 'border-slate-700 bg-slate-900 text-slate-400 hover:bg-slate-800')
                  }
                >
                  <span>Auto-conectar N/E/S/O</span>
                  <span className="text-[9px] uppercase tracking-wider">
                    {autoConnectOrtho ? 'ACTIVO' : 'MANUAL'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={handleConnectPaths}
                  title="Conecta y pule automáticamente todos los caminos e intersecciones (cruces de 4 vías, T y curvas) del tablero"
                  className="rounded-md border border-emerald-400/50 bg-emerald-500/20 px-2 py-1.5 text-[9px] font-black text-emerald-100 hover:bg-emerald-500/30 transition"
                >
                  CONECTAR TODO
                </button>
              </div>

              <button
                type="button"
                aria-pressed={preserveRailings}
                onClick={() => setPreserveRailings((prev) => !prev)}
                title="Al pintar otro suelo sobre escaleras, puentes con baranda o bordes de terreno, mantiene sus barandas y bordes"
                className={
                  'mb-2 flex w-full items-center justify-between rounded-md border px-2 py-1.5 text-[10px] font-bold transition ' +
                  (preserveRailings
                    ? 'border-amber-300/80 bg-amber-500/15 text-amber-100'
                    : 'border-slate-700 bg-slate-900 text-slate-400 hover:bg-slate-800')
                }
              >
                <span>Mantener barandas y bordes</span>
                <span className="text-[9px] uppercase tracking-wider">
                  {preserveRailings ? 'ACTIVO' : 'MANUAL'}
                </span>
              </button>

              <div className="mb-2 flex items-center gap-1.5">
                <button
                  type="button"
                  aria-pressed={mode === 'edgeStair'}
                  onClick={() => setMode((prev) => (prev === 'edgeStair' ? 'floor' : 'edgeStair'))}
                  title="Coloca o quita escaleras de cruce sobre bordes de terreno (las barandas se abren solas al conectar otra pieza de madera o puente)"
                  className={
                    'flex flex-1 items-center justify-between rounded-md border px-2 py-1.5 text-[10px] font-bold transition ' +
                    (mode === 'edgeStair'
                      ? 'border-amber-300 bg-amber-500/25 text-amber-50'
                      : 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800')
                  }
                >
                  <span>Escalera borde</span>
                  <span className="text-[9px] uppercase tracking-wider">
                    {mode === 'edgeStair' ? 'ACTIVO' : 'CLIC'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={handleAutoEdgeStairs}
                  title="Coloca escaleras de cruce automáticamente en los bordes de terreno que miran a suelo transitable"
                  className="rounded-md border border-amber-400/50 bg-amber-500/15 px-2 py-1.5 text-[9px] font-black text-amber-100 hover:bg-amber-500/25 transition"
                >
                  AUTO-ESCALERAS
                </button>
              </div>

              <p className="mb-1 text-[9px] font-bold uppercase tracking-wider text-amber-200/90">
                Pasto, rellenos, caminos y bordes
              </p>
              <div
                className="mb-2 grid grid-cols-2 gap-1"
                role="tablist"
                aria-label="Categorías de pasto, rellenos y autotiles ortogonales"
              >
                {visibleOrthoCategories.map((cat) => {
                  const active = selectedAtlas === 'ortho' && selectedOrthoCategory === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => {
                        setSelectedAtlas('ortho');
                        setSelectedOrthoCategory(cat.id);
                        const first = getOrthoTileRegionsByCategory(cat.id)[0];
                        if (first) {
                          setSelectedFloorKey(first.key);
                          setMode('floor');
                        }
                      }}
                      className={
                        'rounded-md border px-1.5 py-1 text-left text-[10px] font-bold transition ' +
                        (active
                          ? 'border-amber-300 bg-amber-500/20 text-amber-100'
                          : 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800')
                      }
                    >
                      {cat.label}
                    </button>
                  );
                })}
              </div>

              <p className="mb-1 text-[9px] font-bold uppercase tracking-wider text-emerald-200/90">
                Más suelos y detalles (96)
              </p>
              <div
                className="mb-2 grid grid-cols-2 gap-1"
                role="tablist"
                aria-label="Categorías adicionales de suelos"
              >
                {FLOOR_TILE_CATEGORIES.map((cat) => {
                  const active = selectedAtlas === 'base' && selectedCategory === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => {
                        setSelectedAtlas('base');
                        setSelectedCategory(cat.id);
                        const first = getFloorTileRegionsByCategory(cat.id)[0];
                        if (first) {
                          setSelectedFloorKey(first.key);
                          setMode('floor');
                        }
                      }}
                      className={
                        'rounded-md border px-1.5 py-1 text-left text-[10px] font-bold transition ' +
                        (active
                          ? 'border-emerald-300 bg-emerald-500/20 text-emerald-100'
                          : 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800')
                      }
                    >
                      {cat.label}
                    </button>
                  );
                })}
              </div>

              <p className="mb-1 text-[9px] font-bold uppercase tracking-wider text-sky-200/90">
                Transiciones orgánicas (30)
              </p>
              <div
                className="mb-2 grid grid-cols-2 gap-1"
                role="tablist"
                aria-label="Categorías de sprites de transición"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={selectedAtlas === 'transitions' && selectedTransitionCategory === 'all'}
                  onClick={() => {
                    setSelectedAtlas('transitions');
                    setSelectedTransitionCategory('all');
                    const first = TERRAIN_TRANSITION_REGIONS[0];
                    if (first) {
                      setSelectedFloorKey(first.key);
                      setMode('floor');
                    }
                  }}
                  className={
                    'col-span-2 rounded-md border px-1.5 py-1 text-left text-[10px] font-bold transition ' +
                    (selectedAtlas === 'transitions' && selectedTransitionCategory === 'all'
                      ? 'border-sky-300 bg-sky-500/20 text-sky-100'
                      : 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800')
                  }
                >
                  Todas las transiciones
                </button>
                {TRANSITION_TILE_CATEGORIES.map((cat) => {
                  const active =
                    selectedAtlas === 'transitions' && selectedTransitionCategory === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => {
                        setSelectedAtlas('transitions');
                        setSelectedTransitionCategory(cat.id);
                        const first = getTransitionTileRegionsByCategory(cat.id)[0];
                        if (first) {
                          setSelectedFloorKey(first.key);
                          setMode('floor');
                        }
                      }}
                      className={
                        'rounded-md border px-1.5 py-1 text-left text-[10px] font-bold transition ' +
                        (active
                          ? 'border-sky-300 bg-sky-500/20 text-sky-100'
                          : 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800')
                      }
                    >
                      {cat.label}
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-4 gap-1.5">
                {categoryRegions.map((region) => {
                  const url = spriteUrls.get(`${selectedFloorTheme}|${region.key}`) ?? null;
                  const active = mode === 'floor' && selectedFloorKey === region.key;
                  return (
                    <button
                      key={region.key}
                      type="button"
                      title={region.label}
                      aria-label={`Suelo: ${region.label}`}
                      aria-pressed={active}
                      onClick={() => {
                        setSelectedFloorKey(region.key);
                        setMode('floor');
                      }}
                      className={
                        'relative aspect-square overflow-hidden rounded-md border p-0.5 transition ' +
                        (active
                          ? 'border-emerald-300 bg-emerald-500/25 ring-2 ring-emerald-400/50'
                          : 'border-slate-700 bg-slate-900 hover:border-slate-500')
                      }
                    >
                      {url ? (
                        <img
                          src={url}
                          alt={region.label}
                          draggable={false}
                          className="h-full w-full rounded-[3px] object-cover"
                          style={{ imageRendering: 'pixelated' }}
                        />
                      ) : (
                        <span className="flex h-full w-full items-center justify-center text-[8px] font-bold text-slate-400">
                          {region.col + 1}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {quickFillRegions.length > 0 && (
                <div className="mt-2 border-t border-slate-700/80 pt-2">
                  <p className="mb-1.5 text-[9px] font-bold uppercase tracking-wider text-emerald-200/90">
                    Pasto y rellenos compatibles
                  </p>
                  <div className="grid grid-cols-5 gap-1">
                    {quickFillRegions.map((region) => {
                      const url = spriteUrls.get(`${selectedFloorTheme}|${region.key}`) ?? null;
                      const active = mode === 'floor' && selectedFloorKey === region.key;
                      return (
                        <button
                          key={region.key}
                          type="button"
                          title={region.label}
                          aria-label={`Relleno: ${region.label}`}
                          aria-pressed={active}
                          onClick={() => {
                            setSelectedFloorKey(region.key);
                            setMode('floor');
                          }}
                          className={
                            'relative aspect-square overflow-hidden rounded-md border p-0.5 transition ' +
                            (active
                              ? 'border-emerald-300 bg-emerald-500/25 ring-2 ring-emerald-400/50'
                              : 'border-slate-700 bg-slate-900 hover:border-emerald-400/60')
                          }
                        >
                          {url ? (
                            <img
                              src={url}
                              alt={region.label}
                              draggable={false}
                              className="h-full w-full rounded-[3px] object-cover"
                              style={{ imageRendering: 'pixelated' }}
                            />
                          ) : (
                            <span className="flex h-full w-full items-center justify-center text-[7px] font-bold text-slate-400">
                              {region.col + 1}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
              {(isWaterSurfaceKey(selectedFloorKey) ||
                isLavaSurfaceKey(selectedFloorKey) ||
                selectedOrthoCategory === 'pathWater' ||
                selectedOrthoCategory === 'pathLava') && (
                <p className="mt-2 rounded-md border border-amber-400/35 bg-amber-500/10 px-2 py-1 text-[9px] font-bold leading-snug text-amber-200">
                  {isLavaSurfaceKey(selectedFloorKey) || selectedOrthoCategory === 'pathLava'
                    ? 'Lava (no transitable — requiere puente o escalera encima para cruzar)'
                    : 'Agua (no transitable — requiere puente o escalera encima para cruzar)'}
                </p>
              )}
              <p className="mt-2 text-[10px] leading-snug text-slate-400">
                {mode === 'floor'
                  ? autoConnectOrtho && activeKeySupportsAutoConnect
                    ? isOrthoStraightKey(selectedFloorKey)
                      ? `Auto-conectar inteligente: ${selectedFloorLabel}${isHazardousFloorKey(selectedFloorKey) ? ' (no transitable)' : ''} (puentes, cruces y giros)`
                      : `Pieza exacta + auto-vecinos: ${selectedFloorLabel} (${ROTATIONS[rotation].symbol}) conserva su forma y adapta adyacentes`
                    : `Pincel: ${selectedFloorLabel}${isHazardousFloorKey(selectedFloorKey) ? ' (no transitable)' : ''} (${ROTATIONS[rotation].symbol})`
                  : mode === 'eraseFloor'
                    ? 'Modo borrar sprite de suelo'
                    : mode === 'edgeStair'
                      ? `Modo escalera de borde (${ROTATIONS[rotation].symbol}): clic en un borde de terreno para abrir o cerrar el paso (las barandas se abren solas)`
                      : 'Tocá cualquier sprite para pintar el suelo'}
              </p>
            </div>

            {/* Decoraciones & Props del Bioma */}
            <div className="rounded-xl border border-slate-700 bg-[#0b1220] p-3">
              <div className="mb-2 flex items-center justify-between gap-2">
                <h2 className="whitespace-nowrap text-[11px] font-bold uppercase tracking-wider text-emerald-300">
                  Decoraciones
                </h2>
                <span className="whitespace-nowrap text-[10px] font-semibold tabular-nums text-slate-400">
                  {map.props?.length ?? 0} props ·{' '}
                  {WALL_THEME_META.find((m) => m.id === (map.wallTheme ?? 'stone'))?.label ?? 'Piedra'}
                </span>
              </div>

              {/* Brush Mode Segmented Control */}
              <div className="mb-2 grid grid-cols-4 gap-1">
                {([
                  { id: '1', label: '1×1', size: 1 as const },
                  { id: '3', label: '3×3', size: 3 as const },
                  { id: '5', label: '5×5', size: 5 as const },
                ] as const).map((b) => {
                  const active = mode === 'prop' && propBrushSize === b.size;
                  return (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => {
                        setEditScope('all');
                        setPropBrushSize(b.size);
                        setMode('prop');
                        setStatus(
                          b.size === 1
                            ? `Pincel individual: ${MAP_PROPS_CATALOG[selectedPropKind].label}.`
                            : `Dispersar ${b.label}: ${MAP_PROPS_CATALOG[selectedPropKind].label}.`
                        );
                      }}
                      className={`whitespace-nowrap rounded border px-1.5 py-1 text-[10px] font-bold transition focus-visible:outline-2 focus-visible:outline-emerald-400 ${
                        active
                          ? 'border-emerald-400 bg-emerald-500/20 text-emerald-100'
                          : 'border-slate-800 bg-slate-950 text-slate-300 hover:border-slate-600'
                      }`}
                    >
                      {b.label}
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => {
                    setEditScope('all');
                    setMode('eraseProp');
                    setStatus('Modo borrar decoración: haz clic sobre un objeto decorativo.');
                  }}
                  className={`whitespace-nowrap rounded border px-1.5 py-1 text-[10px] font-bold transition focus-visible:outline-2 focus-visible:outline-rose-400 ${
                    mode === 'eraseProp'
                      ? 'border-rose-400 bg-rose-500/25 text-rose-100'
                      : 'border-slate-800 bg-slate-950 text-slate-300 hover:border-slate-600'
                  }`}
                >
                  Borrar
                </button>
              </div>

              {/* Categories + Biome Filter */}
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1">
                  {MAP_PROP_CATEGORIES.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setSelectedPropCategory(cat.id)}
                      className={`whitespace-nowrap rounded border px-1.5 py-0.5 text-[9.5px] font-bold transition focus-visible:outline-2 focus-visible:outline-emerald-400 ${
                        selectedPropCategory === cat.id
                          ? 'border-emerald-400 bg-emerald-500/20 text-emerald-100'
                          : 'border-slate-800 bg-slate-950 text-slate-400 hover:border-slate-600'
                      }`}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>
              </div>
              <label className="mb-2 flex cursor-pointer items-center justify-between gap-2 border-y border-slate-800/80 py-1 text-[10px] text-slate-300">
                <span className="whitespace-nowrap">Solo bioma actual</span>
                <input
                  type="checkbox"
                  checked={propBiomeOnly}
                  onChange={(e) => setPropBiomeOnly(e.target.checked)}
                  className="h-3.5 w-3.5 accent-emerald-400"
                />
              </label>

              {/* Scrollable 60-sprite pixel art grid */}
              <div className="grid max-h-52 grid-cols-5 gap-1 overflow-y-auto pr-0.5">
                {MAP_PROP_ORDER.filter((k) => {
                  const def = MAP_PROPS_CATALOG[k];
                  if (selectedPropCategory !== 'all' && def.category !== selectedPropCategory) return false;
                  const targetBiome = def.wallMountable
                    ? (map.wallTheme ?? 'stone')
                    : (map.floorTheme ?? map.wallTheme ?? 'stone');
                  if (propBiomeOnly && !def.biomes.includes(targetBiome)) return false;
                  return true;
                }).map((kind) => {
                  const def = MAP_PROPS_CATALOG[kind];
                  const active = mode === 'prop' && selectedPropKind === kind;
                  const url = propUrls.get(kind);
                  return (
                    <button
                      key={kind}
                      type="button"
                      onClick={() => {
                        setEditScope('all');
                        setSelectedPropKind(kind);
                        setMode('prop');
                        setStatus(
                          def.wallMountable
                            ? `Adorno de muro: ${def.label}. Colocalo sobre muros o bordes.`
                            : def.waterAllowed
                              ? `Decoración acuática: ${def.label}. Colocalo en agua o suelo.`
                              : `Decoración: ${def.label}. Haz clic en casillas transitables vacías.`
                        );
                      }}
                      title={`${def.label}${def.wallMountable ? ' (muro)' : def.waterAllowed ? ' (agua)' : ''}`}
                      aria-label={`Decoración ${def.label}`}
                      className={`flex flex-col items-center justify-center rounded-md border p-1 transition focus-visible:outline-2 focus-visible:outline-emerald-400 ${
                        active
                          ? 'border-emerald-300 bg-emerald-500/25 shadow-sm'
                          : 'border-slate-800 bg-slate-950 hover:border-slate-600'
                      }`}
                    >
                      {url && (
                        <img
                          src={url}
                          alt=""
                          className="h-6 w-6 object-contain"
                          style={{ imageRendering: 'pixelated' }}
                        />
                      )}
                      <span className="mt-0.5 max-w-full truncate text-[8px] font-bold text-slate-300">
                        {def.label.split(' ')[0]}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Stable Establishments & Individual Components */}
              <div className="mt-2.5 border-t border-slate-800 pt-2">
                <div className="mb-1 flex items-center justify-between text-[9.5px] font-bold uppercase tracking-wider text-amber-300">
                  <span>Establos</span>
                  <span className="font-mono text-slate-400">
                    {(map.stables ?? []).length}
                    {(map.stableProps ?? []).length > 0 ? ` · ${(map.stableProps ?? []).length} pzas` : ''}
                  </span>
                </div>
                <label className="mb-1.5 flex cursor-pointer items-center justify-between gap-2 border-y border-slate-800/80 py-1 text-[10px] text-slate-300">
                  <span className="whitespace-nowrap">Incluir en mapa</span>
                  <input
                    type="checkbox"
                    checked={map.includeStables !== false}
                    onChange={(e) => {
                      const enabled = e.target.checked;
                      const current = mapRef.current;
                      applyImmediate({
                        ...current,
                        includeStables: enabled ? undefined : false,
                      });
                      if (
                        !enabled &&
                        (mode === 'stable' ||
                          mode === 'eraseStable' ||
                          mode === 'stableProp' ||
                          mode === 'eraseStableProp')
                      ) {
                        setMode('paint');
                      }
                      setStatus(
                        enabled
                          ? 'Establos y componentes activados para este mapa.'
                          : 'Establos desactivados: no se cargarán al jugar (tus piezas siguen guardadas).'
                      );
                    }}
                    className="h-3.5 w-3.5 accent-amber-400"
                  />
                </label>

                {map.includeStables !== false ? (
                  <>
                    <div className="grid grid-cols-3 gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setEditScope('all');
                          setSelectedStableKind('stable');
                          setMode('stable');
                          setStatus('Haz clic en un espacio libre (6x5 o 7x6) para colocar un establo con monturas.');
                        }}
                        className={`whitespace-nowrap rounded border px-1.5 py-1 text-[9.5px] font-bold transition focus-visible:outline-2 focus-visible:outline-amber-400 ${
                          mode === 'stable' && selectedStableKind === 'stable'
                            ? 'border-amber-400 bg-amber-500/25 text-amber-100'
                            : 'border-slate-800 bg-slate-950 text-slate-300 hover:border-slate-600'
                        }`}
                      >
                        Establo
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditScope('all');
                          setSelectedStableKind('abandoned_stable');
                          setMode('stable');
                          setStatus('Haz clic en un espacio libre (6x5 o 7x6) para colocar un establo abandonado.');
                        }}
                        className={`whitespace-nowrap rounded border px-1.5 py-1 text-[9.5px] font-bold transition focus-visible:outline-2 focus-visible:outline-amber-400 ${
                          mode === 'stable' && selectedStableKind === 'abandoned_stable'
                            ? 'border-amber-400 bg-amber-500/25 text-amber-100'
                            : 'border-slate-800 bg-slate-950 text-slate-300 hover:border-slate-600'
                        }`}
                      >
                        Abandonado
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditScope('all');
                          setMode('eraseStable');
                          setStatus('Haz clic sobre cualquier casilla de un establo para eliminarlo completo.');
                        }}
                        className={`whitespace-nowrap rounded border px-1.5 py-1 text-[9.5px] font-bold transition focus-visible:outline-2 focus-visible:outline-rose-400 ${
                          mode === 'eraseStable'
                            ? 'border-rose-400 bg-rose-500/25 text-rose-100'
                            : 'border-slate-800 bg-slate-950 text-slate-300 hover:border-slate-600'
                        }`}
                      >
                        Borrar
                      </button>
                    </div>

                    {/* All 21 individual stable components */}
                    <div className="mt-2 border-t border-slate-800/80 pt-1.5">
                      <div className="mb-1 flex items-center justify-between gap-1">
                        <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400">
                          Componentes ({STABLE_PROP_ORDER.length})
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setEditScope('all');
                            setMode('eraseStableProp');
                            setStatus('Haz clic sobre una pieza individual del establo para borrarla.');
                          }}
                          className={`whitespace-nowrap rounded border px-1.5 py-0.5 text-[9px] font-bold transition focus-visible:outline-2 focus-visible:outline-rose-400 ${
                            mode === 'eraseStableProp'
                              ? 'border-rose-400 bg-rose-500/25 text-rose-100'
                              : 'border-slate-800 bg-slate-950 text-slate-400 hover:border-slate-600'
                          }`}
                        >
                          Borrar pieza
                        </button>
                      </div>

                      {(['intact', 'abandoned'] as const).map((group) => {
                        const items = STABLE_PROP_ORDER.filter((k) => STABLE_PROP_META[k].group === group);
                        return (
                          <div key={group} className="mb-1.5 last:mb-0">
                            <div className="mb-0.5 text-[8.5px] font-bold uppercase tracking-wider text-slate-500">
                              {group === 'intact' ? `Intactos (${items.length})` : `Abandonados (${items.length})`}
                            </div>
                            <div className="grid grid-cols-4 gap-1">
                              {items.map((kind) => {
                                const def = STABLE_PROP_DEFS[kind];
                                const meta = STABLE_PROP_META[kind];
                                const active = mode === 'stableProp' && selectedStablePropKind === kind;
                                const url = stableUrls.get(kind);
                                return (
                                  <button
                                    key={kind}
                                    type="button"
                                    onClick={() => {
                                      setEditScope('all');
                                      setSelectedStablePropKind(kind);
                                      setMode('stableProp');
                                      const layerHint = def.layer === 'ground' ? 'suelo' : 'objeto sólido';
                                      setStatus(`Pieza de establo: ${meta.label} (${layerHint}). Haz clic en el mapa para colocarla.`);
                                    }}
                                    title={`${meta.label} (${def.layer === 'ground' ? 'suelo' : 'objeto'})`}
                                    aria-label={`Componente de establo ${meta.label}`}
                                    className={`flex flex-col items-center justify-center rounded-md border p-1 transition focus-visible:outline-2 focus-visible:outline-amber-400 ${
                                      active
                                        ? 'border-amber-300 bg-amber-500/25 shadow-sm'
                                        : 'border-slate-800 bg-slate-950 hover:border-slate-600'
                                    }`}
                                  >
                                    {url && (
                                      <img
                                        src={url}
                                        alt=""
                                        className="h-6 w-6 object-contain"
                                        style={{ imageRendering: 'pixelated' }}
                                      />
                                    )}
                                    <span className="mt-0.5 max-w-full truncate text-[7.5px] font-bold text-slate-300">
                                      {meta.label}
                                    </span>
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </>
                ) : (
                  <p className="text-[9.5px] leading-snug text-slate-500">
                    Desactivado: no se cargarán establos ni piezas individuales al jugar.
                  </p>
                )}
              </div>

              {/* Density & Scoped Auto-Decorate */}
              <div className="mt-2.5 border-t border-slate-800 pt-2">
                <div className="mb-1 flex items-center justify-between text-[9.5px] font-bold uppercase tracking-wider text-slate-400">
                  <span>Densidad auto</span>
                </div>
                <div className="mb-1.5 grid grid-cols-4 gap-1">
                  {PROP_DENSITY_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setPropDensity(opt.id)}
                      className={`whitespace-nowrap rounded border px-1 py-0.5 text-[9.5px] font-bold transition focus-visible:outline-2 focus-visible:outline-emerald-400 ${
                        propDensity === opt.id
                          ? 'border-cyan-400 bg-cyan-500/20 text-cyan-100'
                          : 'border-slate-800 bg-slate-950 text-slate-400 hover:border-slate-600'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-4 gap-1">
                  {([
                    { scope: 'all' as AutoDecorateLayerScope, label: 'Auto' },
                    { scope: 'ground' as AutoDecorateLayerScope, label: 'Suelo' },
                    { scope: 'walls' as AutoDecorateLayerScope, label: 'Muros' },
                    { scope: 'lights' as AutoDecorateLayerScope, label: 'Luces' },
                  ] as const).map((item) => (
                    <button
                      key={item.scope}
                      type="button"
                      onClick={() => {
                        const seed = (Date.now() ^ Math.floor(Math.random() * 0xfffff)) >>> 0;
                        const next = autoDecorateCustomMap(map, seed, {
                          density: propDensity,
                          layerScope: item.scope,
                        });
                        applyImmediate(next);
                        setStatus(`Auto-decoración (${item.label}, ${propDensity}): ${next.props?.length ?? 0} props.`);
                      }}
                      className="whitespace-nowrap rounded border border-emerald-500/40 bg-emerald-500/10 px-1 py-1 text-[9.5px] font-bold text-emerald-200 transition hover:bg-emerald-500/20 focus-visible:outline-2 focus-visible:outline-emerald-400"
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="mt-2 grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => setPreviewBlastState((v) => !v)}
                  className={`whitespace-nowrap rounded-md border px-2 py-1 text-[10px] font-bold transition focus-visible:outline-2 focus-visible:outline-amber-400 ${
                    previewBlastState
                      ? 'border-amber-400 bg-amber-500/20 text-amber-100'
                      : 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  {previewBlastState ? 'Vista normal' : 'Probar impacto'}
                </button>
                <button
                  type="button"
                  disabled={!map.props || map.props.length === 0}
                  onClick={() => {
                    applyImmediate({ ...map, props: undefined });
                    setStatus('Decoraciones limpiadas.');
                  }}
                  className="whitespace-nowrap rounded-md border border-slate-700 bg-slate-900 px-2 py-1 text-[10px] font-bold text-slate-300 hover:bg-slate-800 disabled:opacity-40"
                >
                  Limpiar todo
                </button>
              </div>
            </div>

            {/* Structural Blocks */}
            <div className="rounded-xl border border-slate-700 bg-[#0b1220] p-3">
              <div className="mb-2 flex items-center justify-between gap-2">
                <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-300">
                  Bloques y estructura
                </h2>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {PALETTE.map((item) => {
                  const disabled =
                    editScope === 'floor' ||
                    (editScope === 'wall' && item.tile === TileType.BLOCK) ||
                    (editScope === 'block' && item.tile === TileType.WALL);
                  const active = selectedTile === item.tile && mode === 'paint' && !disabled;
                  const buttonLabel =
                    item.tile === TileType.EMPTY
                      ? editScope === 'wall'
                        ? 'Quitar pared'
                        : editScope === 'block'
                          ? 'Quitar bloque'
                          : item.label
                      : item.label;
                  const previewThumb =
                    item.tile === TileType.WALL
                      ? (wallPreviewUrls.get(selectedWallTheme) ?? null)
                      : item.tile === TileType.BLOCK
                        ? (blockPreviewUrls.get(selectedWallTheme) ?? null)
                        : null;
                  return (
                    <button
                      key={item.tile}
                      type="button"
                      disabled={disabled}
                      onClick={() => {
                        setSelectedTile(item.tile);
                        setMode('paint');
                      }}
                      aria-pressed={active}
                      className={
                        'rounded-lg border p-2 text-center transition disabled:cursor-not-allowed disabled:opacity-35 ' +
                        (active
                          ? 'border-sky-300 bg-sky-500/15'
                          : 'border-slate-700 bg-slate-900 hover:bg-slate-800')
                      }
                    >
                      {previewThumb ? (
                        <img
                          src={previewThumb}
                          alt=""
                          aria-hidden="true"
                          draggable={false}
                          className="mx-auto mb-1 block h-6 w-6 rounded-md border border-slate-600 object-cover"
                          style={{ imageRendering: 'pixelated' }}
                        />
                      ) : (
                        <span
                          className="mx-auto mb-1 block h-6 w-6 rounded-md border"
                          style={tileStyle(item.tile, false)}
                        />
                      )}
                      <span className="text-[10px] font-bold">{buttonLabel}</span>
                    </button>
                  );
                })}
              </div>

              {/* 7-Biome Sprite Palette for Walls & Destructible Blocks */}
              <div className="mt-2.5 border-t border-slate-700/70 pt-2">
                <div className="mb-1.5 flex items-center justify-between gap-2">
                  <p className="text-[9px] font-bold uppercase tracking-wider text-sky-200">
                    Bioma de muros y bloques
                  </p>
                  <span className="text-[9px] font-semibold text-slate-400">
                    {WALL_THEME_META.find((m) => m.id === selectedWallTheme)?.label}
                  </span>
                </div>
                <div className="grid grid-cols-7 gap-1">
                  {WALL_THEME_META.map((meta) => {
                    const useBlockIcon = editScope === 'block' || (editScope === 'all' && selectedTile === TileType.BLOCK);
                    const thumb = useBlockIcon
                      ? (blockPreviewUrls.get(meta.id) ?? wallPreviewUrls.get(meta.id) ?? null)
                      : (wallPreviewUrls.get(meta.id) ?? blockPreviewUrls.get(meta.id) ?? null);
                    const active = selectedWallTheme === meta.id;
                    return (
                      <button
                        key={meta.id}
                        type="button"
                        title={`Bioma ${meta.label}`}
                        aria-label={`Bioma de muro y bloque: ${meta.label}`}
                        aria-pressed={active}
                        onClick={() => {
                          setSelectedWallTheme(meta.id);
                          if (editScope !== 'floor') {
                            setMode('paint');
                            if (editScope === 'wall') setSelectedTile(TileType.WALL);
                            else if (editScope === 'block') setSelectedTile(TileType.BLOCK);
                            else if (selectedTile === TileType.EMPTY) setSelectedTile(TileType.WALL);
                          }
                        }}
                        className={
                          'relative aspect-square overflow-hidden rounded-md border p-0.5 transition ' +
                          (active
                            ? 'border-sky-300 bg-sky-500/25 ring-2 ring-sky-400/50'
                            : 'border-slate-700 bg-slate-900 hover:border-slate-500')
                        }
                      >
                        {thumb ? (
                          <img
                            src={thumb}
                            alt={meta.label}
                            draggable={false}
                            className="h-full w-full rounded-[3px] object-cover"
                            style={{ imageRendering: 'pixelated' }}
                          />
                        ) : (
                          <span
                            className="block h-full w-full rounded-[3px]"
                            style={{ backgroundColor: meta.accentHex }}
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
                <div className="mt-1.5 grid grid-cols-2 gap-1">
                  <button
                    type="button"
                    disabled={editScope === 'floor' || editScope === 'block'}
                    onClick={() => handleApplyThemeToLayer('wall')}
                    className="rounded border border-slate-700 bg-slate-900 px-1.5 py-1 text-[9px] font-bold text-slate-200 hover:border-sky-400/60 hover:bg-sky-500/15 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    Pintar paredes
                  </button>
                  <button
                    type="button"
                    disabled={editScope === 'floor' || editScope === 'wall'}
                    onClick={() => handleApplyThemeToLayer('block')}
                    className="rounded border border-slate-700 bg-slate-900 px-1.5 py-1 text-[9px] font-bold text-amber-200 hover:border-amber-400/60 hover:bg-amber-500/15 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    Pintar bloques
                  </button>
                </div>
              </div>
            </div>

            {/* Orientation */}
            <div className="rounded-xl border border-slate-700 bg-[#0b1220] p-3">
              <div className="mb-2 flex items-center justify-between gap-2">
                <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-300">
                  Orientación
                </h2>
                <button
                  type="button"
                  onClick={() => setMode('rotate')}
                  aria-pressed={mode === 'rotate'}
                  className={
                    'rounded-md border px-2 py-1 text-[9.5px] font-bold ' +
                    (mode === 'rotate'
                      ? 'border-sky-300 bg-sky-500/20 text-sky-100'
                      : 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800')
                  }
                >
                  GIRAR PIEZA
                </button>
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {ROTATIONS.map((item) => (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => setRotation(item.value)}
                    aria-label={item.label}
                    aria-pressed={rotation === item.value}
                    className={
                      'rounded-lg border py-1.5 text-base font-bold ' +
                      (rotation === item.value
                        ? 'border-sky-300 bg-sky-500/20'
                        : 'border-slate-700 bg-slate-900')
                    }
                  >
                    {item.symbol}
                  </button>
                ))}
              </div>
            </div>

            {/* Unified Smart Rail Tool (single real minecart track system) */}
            <div className="rounded-xl border border-amber-400/35 bg-[#0b1220] p-3">
              <div className="mb-2 flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-[11px] font-bold uppercase tracking-wider text-amber-200">
                    Riel inteligente
                  </h2>
                  <p className="text-[9px] text-slate-400">
                    Se curva, cruza y remata solo. Sirve directo para vagonetas.
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedRail('straight');
                    setAutoConnectRails(true);
                    setMode('rail');
                  }}
                  aria-pressed={mode === 'rail' && selectedRail !== 'boost' && autoConnectRails}
                  title="Trazá o arrastrá vías: se auto-conectan en rectas, curvas, desvíos, cruces y topes"
                  className={
                    'flex items-center gap-2 rounded-lg border px-2 py-2 text-left transition ' +
                    (mode === 'rail' && selectedRail !== 'boost' && autoConnectRails
                      ? 'border-amber-300 bg-amber-500/20 ring-1 ring-amber-300/60'
                      : 'border-slate-700 bg-slate-900 hover:bg-slate-800')
                  }
                >
                  {railSpriteUrls.get('pathRail_0') ? (
                    <img
                      src={railSpriteUrls.get('pathRail_0')}
                      alt=""
                      aria-hidden="true"
                      draggable={false}
                      className="h-6 w-6 shrink-0 rounded-[3px] bg-slate-950/70 object-cover"
                      style={{ imageRendering: 'pixelated' }}
                    />
                  ) : (
                    <span className="text-base leading-none text-amber-200">━</span>
                  )}
                  <span className="text-[10px] font-black text-amber-100">Vía auto</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedRail('boost');
                    setAutoConnectRails(true);
                    setMode('rail');
                  }}
                  aria-pressed={mode === 'rail' && selectedRail === 'boost'}
                  title="Impulsor turbo: acelera vagonetas y rompe blindajes al chocar"
                  className={
                    'flex items-center gap-2 rounded-lg border px-2 py-2 text-left transition ' +
                    (mode === 'rail' && selectedRail === 'boost'
                      ? 'border-amber-300 bg-amber-500/20 ring-1 ring-amber-300/60'
                      : 'border-slate-700 bg-slate-900 hover:bg-slate-800')
                  }
                >
                  <span className="relative h-6 w-6 shrink-0 overflow-hidden rounded-[3px] bg-slate-950/70">
                    {railSpriteUrls.get('pathRail_0') ? (
                      <img
                        src={railSpriteUrls.get('pathRail_0')}
                        alt=""
                        aria-hidden="true"
                        draggable={false}
                        className="h-full w-full object-cover"
                        style={{ imageRendering: 'pixelated' }}
                      />
                    ) : null}
                    <span className="absolute inset-0 bg-amber-400/40 ring-1 ring-inset ring-amber-200/80" />
                  </span>
                  <span className="text-[10px] font-black text-amber-100">Impulsor</span>
                </button>
              </div>
              <div className="mt-1.5">
                <button
                  type="button"
                  onClick={() => setMode('eraseRail')}
                  aria-pressed={mode === 'eraseRail'}
                  className={
                    'w-full rounded-lg border px-2 py-1.5 text-[10px] font-bold ' +
                    (mode === 'eraseRail'
                      ? 'border-rose-300 bg-rose-500/15 text-rose-100'
                      : 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800')
                  }
                >
                  Borrar riel
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowManualRails((prev) => {
                    const next = !prev;
                    if (!next) setAutoConnectRails(true);
                    return next;
                  });
                }}
                aria-expanded={showManualRails}
                className="mt-2 flex w-full items-center justify-between rounded-md border border-slate-700/80 bg-slate-900/70 px-2 py-1 text-[9px] font-bold uppercase tracking-wider text-slate-400 hover:text-slate-200"
              >
                <span>Piezas manuales (saltos)</span>
                <span>{showManualRails ? '▾' : '▸'}</span>
              </button>
              {showManualRails && (
                <div className="mt-1.5 space-y-1.5">
                  <button
                    type="button"
                    aria-pressed={!autoConnectRails}
                    onClick={() => setAutoConnectRails((prev) => !prev)}
                    className={
                      'flex w-full items-center justify-between rounded-md border px-2 py-1 text-[9.5px] font-bold ' +
                      (!autoConnectRails
                        ? 'border-amber-300 bg-amber-500/20 text-amber-100'
                        : 'border-slate-700 bg-slate-900 text-slate-400')
                    }
                  >
                    <span>Modo manual</span>
                    <span>{autoConnectRails ? 'OFF' : 'ON'}</span>
                  </button>
                  <div className="grid grid-cols-3 gap-1">
                    {RAILS.filter((item) => item.kind !== 'boost').map((item) => {
                      const active = selectedRail === item.kind && mode === 'rail' && !autoConnectRails;
                      const previewMask = directionsToOrthoMask(
                        getEditorRailPorts({ gx: 0, gy: 0, kind: item.kind, rotation })
                      );
                      const previewResolved = resolveOrthoAutotile('rail', previewMask, 0, 0);
                      const previewUrl = railSpriteUrls.get(previewResolved.key) ?? null;
                      return (
                        <button
                          key={item.kind}
                          type="button"
                          onClick={() => {
                            setAutoConnectRails(false);
                            setSelectedRail(item.kind);
                            setMode('rail');
                          }}
                          aria-pressed={active}
                          title={item.description}
                          className={
                            'flex flex-col items-center gap-0.5 rounded-md border p-1 text-center ' +
                            (active
                              ? 'border-amber-300 bg-amber-500/20'
                              : 'border-slate-700 bg-slate-900 hover:bg-slate-800')
                          }
                        >
                          {previewUrl ? (
                            <img
                              src={previewUrl}
                              alt=""
                              aria-hidden="true"
                              draggable={false}
                              className="h-5 w-5 rounded-[2px] bg-slate-950/70 object-cover"
                              style={{
                                imageRendering: 'pixelated',
                                transform: previewResolved.rotation
                                  ? `rotate(${previewResolved.rotation * 90}deg)`
                                  : undefined,
                              }}
                            />
                          ) : (
                            <span className="text-xs leading-none text-amber-200">
                              {railSymbol(item.kind, rotation)}
                            </span>
                          )}
                          <span className="text-[8.5px] font-bold">{item.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Conveyors & Impulse/Trap Plates */}
            <div className="rounded-xl border border-emerald-500/35 bg-[#0b1220] p-3">
              <div className="mb-2 flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-[11px] font-black uppercase tracking-wider text-emerald-200">
                    Cintas y Placas
                  </h2>
                  <p className="text-[9px] text-slate-400">
                    Cintas transportadoras y placas activas.
                  </p>
                </div>
                {(map.conveyors?.length ?? 0) + (map.traps?.length ?? 0) > 0 && (
                  <span className="text-[9px] font-bold text-emerald-300">
                    {(map.conveyors?.length ?? 0) + (map.traps?.length ?? 0)}
                  </span>
                )}
              </div>

              <div className="mb-2 grid grid-cols-4 gap-1">
                {(
                  [
                    { dir: 'up', label: '↑' },
                    { dir: 'right', label: '→' },
                    { dir: 'down', label: '↓' },
                    { dir: 'left', label: '←' },
                  ] as const
                ).map((item) => {
                  const active = mode === 'conveyor' && selectedConveyorDir === item.dir;
                  return (
                    <button
                      key={item.dir}
                      type="button"
                      onClick={() => {
                        setSelectedConveyorDir(item.dir);
                        setMode('conveyor');
                      }}
                      aria-pressed={active}
                      title={`Cinta transportadora hacia ${item.label}`}
                      className={
                        'rounded-md border px-1.5 py-1.5 text-xs font-black transition ' +
                        (active
                          ? 'border-amber-300 bg-amber-500/25 text-amber-100'
                          : 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800')
                      }
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>

              <div className="mb-2 grid grid-cols-2 gap-1">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedConveyorSpeed(112);
                    setMode('conveyor');
                  }}
                  aria-pressed={mode === 'conveyor' && selectedConveyorSpeed <= 120}
                  className={
                    'rounded-md border px-2 py-1 text-[9.5px] font-bold ' +
                    (mode === 'conveyor' && selectedConveyorSpeed <= 120
                      ? 'border-amber-300 bg-amber-500/20 text-amber-100'
                      : 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800')
                  }
                >
                  Cinta Normal
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedConveyorSpeed(176);
                    setMode('conveyor');
                  }}
                  aria-pressed={mode === 'conveyor' && selectedConveyorSpeed > 120}
                  className={
                    'rounded-md border px-2 py-1 text-[9.5px] font-bold ' +
                    (mode === 'conveyor' && selectedConveyorSpeed > 120
                      ? 'border-amber-300 bg-amber-500/20 text-amber-100'
                      : 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800')
                  }
                >
                  Cinta Rápida
                </button>
              </div>

              <div className="mb-1 flex flex-wrap gap-1">
                {(['all', 'terrain', 'control', 'field', 'portal', 'active'] as const).map((cat) => {
                  const active = selectedTrapCategory === cat;
                  const label = cat === 'all' ? `Todas (${ALL_PRESSURE_TRAP_KINDS.length})` : TRAP_CATEGORY_LABELS[cat];
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setSelectedTrapCategory(cat)}
                      className={
                        'rounded border px-1.5 py-0.5 text-[8.5px] font-bold transition ' +
                        (active
                          ? 'border-cyan-300 bg-cyan-500/25 text-cyan-100'
                          : 'border-slate-700 bg-slate-900 text-slate-400 hover:bg-slate-800')
                      }
                    >
                      {label}
                    </button>
                  );
                })}
              </div>

              <div className="mb-1.5 grid max-h-40 grid-cols-3 gap-1 overflow-y-auto pr-0.5">
                {ALL_PRESSURE_TRAP_KINDS.filter(
                  (k) => selectedTrapCategory === 'all' || PRESSURE_TRAP_META[k].category === selectedTrapCategory
                ).map((kind) => {
                  const meta = PRESSURE_TRAP_META[kind];
                  const active = mode === 'trap' && selectedTrapKind === kind;
                  return (
                    <button
                      key={kind}
                      type="button"
                      title={`${meta.label}: ${meta.counterplay}`}
                      onClick={() => {
                        setSelectedTrapKind(kind);
                        setMode('trap');
                      }}
                      aria-pressed={active}
                      className={
                        'flex items-center gap-1 rounded-md border px-1.5 py-1 text-left text-[9px] font-black transition ' +
                        (active
                          ? meta.badgeClass
                          : 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800')
                      }
                    >
                      <span
                        className="inline-block h-2 w-2 shrink-0 rounded-full"
                        style={{ backgroundColor: meta.color }}
                      />
                      <span className="truncate">{meta.shortLabel}</span>
                    </button>
                  );
                })}
              </div>

              {mode === 'trap' && (() => {
                const meta = getTrapMetaSafe(selectedTrapKind);
                if (!meta) return null;
                return (
                  <div className="mb-1.5 rounded border border-slate-700/80 bg-slate-950/70 px-2 py-1.5 text-[8.5px] leading-tight text-slate-300">
                    <span className="font-black text-white">{meta.label}:</span>{' '}
                    {meta.counterplay}
                    {meta.directional && (
                      <span className="block text-cyan-300">Usa las flechas de dirección de cinta para orientarla.</span>
                    )}
                    {selectedTrapKind === 'spell_mage' && (
                      <div className="mt-1.5 border-t border-slate-800 pt-1.5">
                        <div className="mb-1 font-black uppercase tracking-wider text-violet-300">
                          Conjuro y skin del Mago
                        </div>
                        <div className="grid grid-cols-4 gap-1">
                          {MAGE_SPELL_KINDS.map((spellKind) => {
                            const sm = PRESSURE_TRAP_META[spellKind];
                            const pal = getMageSpellPalette(spellKind);
                            const activeSpell = selectedMageSpellKind === spellKind;
                            return (
                              <button
                                key={spellKind}
                                type="button"
                                onClick={() => setSelectedMageSpellKind(spellKind)}
                                title={`${sm.label} — túnica temática`}
                                className={
                                  'flex items-center gap-1 rounded border px-1 py-0.5 text-[8px] font-bold transition ' +
                                  (activeSpell
                                    ? sm.badgeClass
                                    : 'border-slate-700 bg-slate-900 text-slate-400 hover:bg-slate-800')
                                }
                              >
                                <span
                                  className="inline-block h-2.5 w-2.5 shrink-0 rounded-full border"
                                  style={{ backgroundColor: pal.robe, borderColor: pal.trim }}
                                />
                                <span className="truncate">{sm.shortLabel}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}
              {(() => {
                const mapTraps = map.traps ?? [];
                const swapCount = mapTraps.filter((t) => t.kind === 'swap_portal').length;
                if (getUnpairedSwapPortalCount(mapTraps) === 0) return null;
                return (
                  <div className="mb-1.5 rounded border border-amber-400/70 bg-amber-950/50 px-2 py-1 text-[8.5px] leading-tight text-amber-200">
                    <span className="font-black">Aviso:</span> Hay {swapCount} portal{swapCount === 1 ? '' : 'es'} de intercambio. Añade otro para emparejarlos.
                  </div>
                );
              })()}

              <button
                type="button"
                onClick={() => setMode('eraseMechanic')}
                aria-pressed={mode === 'eraseMechanic'}
                className={
                  'w-full rounded-md border px-2 py-1.5 text-[9.5px] font-black transition ' +
                  (mode === 'eraseMechanic'
                    ? 'border-amber-300 bg-amber-500/25 text-amber-100'
                    : 'border-slate-700 bg-slate-900 text-slate-400 hover:bg-slate-800')
                }
              >
                Borrar mecanismo
              </button>
            </div>

            {/* Size & Shape */}
            <div className="rounded-xl border border-slate-700 bg-[#0b1220] p-3">
              <h2 className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-300">
                Tamaño y forma
              </h2>
              <div className="grid grid-cols-2 gap-2">
                <label className="flex flex-col gap-1 text-[10px] text-slate-400">
                  Ancho
                  <input
                    type="number"
                    min={MIN_CUSTOM_MAP_WIDTH}
                    max={MAX_CUSTOM_MAP_WIDTH}
                    value={sizeDraft.width}
                    onChange={(e) =>
                      setSizeDraft((p) => ({ ...p, width: Number(e.target.value) }))
                    }
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-sm text-white"
                  />
                </label>
                <label className="flex flex-col gap-1 text-[10px] text-slate-400">
                  Alto
                  <input
                    type="number"
                    min={MIN_CUSTOM_MAP_HEIGHT}
                    max={MAX_CUSTOM_MAP_HEIGHT}
                    value={sizeDraft.height}
                    onChange={(e) =>
                      setSizeDraft((p) => ({ ...p, height: Number(e.target.value) }))
                    }
                    className="w-full rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-sm text-white"
                  />
                </label>
              </div>
              <button
                type="button"
                onClick={() => applySize(sizeDraft.width, sizeDraft.height)}
                className="mt-2 w-full rounded-lg border border-sky-400/60 bg-sky-500/15 px-2 py-1.5 text-[11px] font-bold text-sky-100"
              >
                APLICAR TAMAÑO
              </button>
              <div className="mt-1.5 grid grid-cols-3 gap-1">
                <button
                  type="button"
                  onClick={() => applySize(20, 20)}
                  className="rounded-md border border-slate-700 bg-slate-900 px-1 py-1.5 text-[9px] font-bold"
                >
                  CUADRADO
                </button>
                <button
                  type="button"
                  onClick={() => applySize(34, 20)}
                  className="rounded-md border border-slate-700 bg-slate-900 px-1 py-1.5 text-[9px] font-bold"
                >
                  ANCHO
                </button>
                <button
                  type="button"
                  onClick={() => applySize(20, 34)}
                  className="rounded-md border border-slate-700 bg-slate-900 px-1 py-1.5 text-[9px] font-bold"
                >
                  ALTO
                </button>
                <button
                  type="button"
                  onClick={() => applySize(37, 29)}
                  className="rounded-md border border-slate-700 bg-slate-900 px-1 py-1.5 text-[9px] font-bold text-sky-200 hover:bg-slate-800"
                >
                  GRANDE 37×29
                </button>
                <button
                  type="button"
                  onClick={() => applySize(55, 41)}
                  className="rounded-md border border-slate-700 bg-slate-900 px-1 py-1.5 text-[9px] font-bold text-sky-200 hover:bg-slate-800"
                >
                  ÉPICO 55×41
                </button>
                <button
                  type="button"
                  onClick={() => applySize(81, 61)}
                  className="rounded-md border border-slate-700 bg-slate-900 px-1 py-1.5 text-[9px] font-bold text-amber-200 hover:bg-slate-800"
                >
                  COLOSAL 81×61
                </button>
              </div>
            </div>

          </aside>

          {/* Editable Board View */}
          <div className="flex min-h-0 min-w-0 flex-col">
            <div className="mb-1.5 flex shrink-0 flex-wrap items-center justify-between gap-1.5 rounded-xl border border-slate-700/80 bg-[#0b1220] px-2.5 py-1.5">
              <div className="flex flex-wrap items-center gap-1" role="toolbar" aria-label="Herramientas de edición masiva">
                {(
                  [
                    { id: 'brush', label: 'Pincel', key: 'B' },
                    { id: 'fill', label: 'Relleno', key: 'G' },
                    { id: 'rect', label: 'Rect', key: 'R' },
                    { id: 'line', label: 'Línea', key: 'L' },
                    { id: 'eyedropper', label: 'Gotero', key: 'I' },
                  ] as const
                ).map((tool) => {
                  const active = drawShape === tool.id;
                  return (
                    <button
                      key={tool.id}
                      type="button"
                      onClick={() => setDrawShape(tool.id)}
                      aria-pressed={active}
                      title={`${tool.label} (${tool.key})`}
                      className={
                        'rounded-md border px-2 py-1 text-[10px] font-black transition ' +
                        (active
                          ? 'border-sky-300 bg-sky-500/25 text-sky-100 ring-1 ring-sky-400/50'
                          : 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800')
                      }
                    >
                      {`${tool.label} (${tool.key})`}
                    </button>
                  );
                })}
                {drawShape === 'rect' && (
                  <button
                    type="button"
                    onClick={() => setHollowRect((p) => !p)}
                    aria-pressed={hollowRect}
                    title="Alternar entre rectángulo lleno y solo marco exterior"
                    className={
                      'rounded-md border px-2 py-1 text-[10px] font-bold transition ' +
                      (hollowRect
                        ? 'border-amber-300 bg-amber-500/20 text-amber-100'
                        : 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800')
                    }
                  >
                    {hollowRect ? 'Marco: ON' : 'Marco: OFF'}
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1">
                <button
                  type="button"
                  onClick={() =>
                    setSymmetry((prev) =>
                      prev === 'none' ? 'h' : prev === 'h' ? 'v' : prev === 'v' ? 'hv' : 'none'
                    )
                  }
                  aria-pressed={symmetry !== 'none'}
                  title="Espeja trazos, rellenos, rectángulos y líneas para crear arenas equilibradas"
                  className={
                    'rounded-md border px-2 py-1 text-[10px] font-bold transition ' +
                    (symmetry !== 'none'
                      ? 'border-emerald-300 bg-emerald-500/20 text-emerald-100'
                      : 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800')
                  }
                >
                  {symmetry === 'none'
                    ? 'Simetría: Off'
                    : symmetry === 'h'
                      ? 'Simetría: H'
                      : symmetry === 'v'
                        ? 'Simetría: V'
                        : 'Simetría: H+V'}
                </button>
                <button
                  type="button"
                  onClick={() => setShowGrid((p) => !p)}
                  aria-pressed={showGrid}
                  title="Mostrar u ocultar líneas guía sutiles (las uniones de tiles siempre son exactas)"
                  className={
                    'rounded-md border px-2 py-1 text-[10px] font-bold transition ' +
                    (showGrid
                      ? 'border-slate-500 bg-slate-800 text-slate-100'
                      : 'border-slate-700 bg-slate-900 text-slate-400')
                  }
                >
                  {showGrid ? 'Guía: ON' : 'Guía: OFF'}
                </button>
                <button
                  type="button"
                  onClick={handleClearBlocks}
                  title="Elimina todos los bloques destruibles manteniendo muros, suelos y rieles"
                  className="rounded-md border border-amber-400/40 bg-amber-500/10 px-2 py-1 text-[10px] font-bold text-amber-200 hover:bg-amber-500/20"
                >
                  Sin bloques
                </button>
                <button
                  type="button"
                  onClick={handleUndo}
                  disabled={historyCounts.past === 0}
                  title="Deshacer (Ctrl+Z)"
                  className="rounded-md border border-slate-700 bg-slate-900 px-2 py-1 text-[10px] font-bold text-slate-200 hover:bg-slate-800 disabled:opacity-35"
                >
                  ↶ ({historyCounts.past})
                </button>
                <button
                  type="button"
                  onClick={handleRedo}
                  disabled={historyCounts.future === 0}
                  title="Rehacer (Ctrl+Y)"
                  className="rounded-md border border-slate-700 bg-slate-900 px-2 py-1 text-[10px] font-bold text-slate-200 hover:bg-slate-800 disabled:opacity-35"
                >
                  ↷ ({historyCounts.future})
                </button>
              </div>
            </div>
            <div className="min-h-0 flex-1 overflow-auto rounded-xl border border-slate-700 bg-[#070d18] p-2">
              <div
                ref={gridRef}
                role="grid"
                aria-label={`Tablero editable de ${map.width} columnas por ${map.height} filas`}
                onPointerDown={handleGridPointerDown}
                onPointerMove={handleGridPointerMove}
                onPointerUp={finishDrag}
                onPointerCancel={finishDrag}
                className="mx-auto grid cursor-crosshair touch-none select-none gap-0"
                style={
                  map.width > 34 || map.height > 34
                    ? {
                        gridTemplateColumns: `repeat(${map.width}, 24px)`,
                        width: `${map.width * 24}px`,
                      }
                    : {
                        gridTemplateColumns: `repeat(${map.width},minmax(0,1fr))`,
                        maxWidth: `min(100%, ${Math.round((map.width / map.height) * 760)}px)`,
                        minWidth: Math.min(600, map.width * 20),
                      }
                }
              >
                {map.tiles.map((row, y) =>
                  row.map((tile, x) => {
                    const cellVoid = isVoidCell(map.voidMask, x, y);
                    const cellBridgedVoid = cellVoid && isCellVoidBridged(map, x, y);
                    const railingKey =
                      cellVoid && !cellBridgedVoid ? null : (map.platformOverlays?.[y]?.[x] ?? null);
                    const floorKey = cellVoid && !cellBridgedVoid ? null : (map.floorTiles[y]?.[x] ?? null);
                    const floorRot = map.floorRotations[y]?.[x] ?? 0;
                    const cellFloorTheme: WallThemeId = resolveEffectiveFloorTheme({
                      cellFloorTheme: map.floorThemes?.[y]?.[x] ?? null,
                      mapFloorTheme: map.floorTheme ?? null,
                      wallTheme: map.wallTheme ?? 'stone',
                    });
                    const compositeUrl = railingKey ? (compositeUrls.get(`cell|${x},${y}`) ?? null) : null;
                    const seamlessUrl =
                      !railingKey && !cellVoid && floorKey
                        ? (spriteUrls.get(`cell|${x},${y}`) ?? null)
                        : null;
                    const floorUrl = railingKey
                      ? (compositeUrl ?? getOrthoTileDataUrl(railingKey, cellFloorTheme))
                      : seamlessUrl ?? (floorKey ? (spriteUrls.get(`${cellFloorTheme}|${floorKey}`) ?? null) : null);
                    const renderFloorRot = railingKey || seamlessUrl ? 0 : floorRot;
                    const rail = cellVoid && !cellBridgedVoid ? undefined : railMap.get(`${x},${y}`);
                    const railVisual = rail
                      ? resolveOrthoAutotile('rail', getCustomRailVisualMask(rail, railMap), x, y)
                      : null;
                    const railUrl = railVisual ? (railSpriteUrls.get(railVisual.key) ?? null) : null;
                    const railHoriz = railVisual
                      ? (railVisual.mask & (ORTHO_DIR_E | ORTHO_DIR_W)) !== 0
                      : false;
                    const cellIsWoodStairs = isWoodStairsCell(map.floorTiles, map.platformOverlays, x, y);
                    const cellTheme: WallThemeId = map.wallThemes?.[y]?.[x] ?? map.wallTheme ?? 'stone';
                    const cellThemeLabel = WALL_THEME_META.find((m) => m.id === cellTheme)?.label ?? cellTheme;
                    const cellFloorThemeLabel = WALL_THEME_META.find((m) => m.id === cellFloorTheme)?.label ?? cellFloorTheme;
                    const cellWallSpriteUrl =
                      tile === TileType.WALL
                        ? (wallPreviewUrls.get(cellTheme) ?? null)
                        : tile === TileType.BLOCK
                          ? (blockPreviewUrls.get(cellTheme) ?? null)
                          : null;
                    const spawn = cellVoid ? -1 : (spawnLookup.get(`${x},${y}`) ?? -1);
                    const baseLabel = cellBridgedVoid
                      ? 'Puente sobre vacío'
                      : cellVoid
                        ? 'Recortada (vacío)'
                        : tile === TileType.WALL
                          ? `Muro (${cellThemeLabel})`
                          : tile === TileType.BLOCK
                            ? `Bloque rompible (${cellThemeLabel})`
                            : cellIsWoodStairs
                              ? 'Escalera madera (solo bomberman)'
                              : `Suelo (${cellFloorThemeLabel})`;
                    const cellEdgeStairMask = cellVoid ? 0 : (map.edgeStairs?.[y]?.[x] ?? 0);
                    const cellEdgeFamily = cellEdgeStairMask
                      ? getEdgeFamilyFromFloorAndOverlay(floorKey, railingKey)
                      : null;
                    const cellEdgeStairUrl =
                      cellEdgeStairMask && cellEdgeFamily
                        ? (edgeStairUrls.get(`${cellFloorTheme}|${cellEdgeFamily}|${cellEdgeStairMask}`) ?? null)
                        : null;
                    const railingInfo = railingKey ? getAnyFloorTileLabel(railingKey) : null;
                    const floorInfo = floorKey ? getAnyFloorTileLabel(floorKey) : null;
                    const cellLabel = [
                      `Fila ${y + 1}, columna ${x + 1}: ${baseLabel}`,
                      railingInfo ? `baranda ${railingInfo}` : '',
                      floorInfo ? `sprite ${floorInfo}` : '',
                      cellEdgeStairMask ? 'escalera de cruce' : '',
                      rail ? `riel ${rail.kind}` : '',
                    ]
                      .filter(Boolean)
                      .join(', ');

                    const activeOverlay = railingKey ?? (floorKey && isTransparentFloorOverlayKey(floorKey) ? floorKey : null);
                    const showBaseGrass =
                      !cellVoid &&
                      (!floorUrl ||
                        (Boolean(activeOverlay) &&
                          !isWaterSurfaceKey(floorKey) &&
                          !isLavaSurfaceKey(floorKey)));
                    const preferOrthoGrass = mapUsesOrthoFloor || isOrthoTileKey(activeOverlay);
                    const baseGrassUrl = showBaseGrass
                      ? ((preferOrthoGrass ? spriteUrls.get(`${cellFloorTheme}|${pickOrthoGrassKey(x, y)}`) : null) ??
                          spriteUrls.get(`${cellFloorTheme}|${pickFloorGrassKey(x, y)}`) ??
                          spriteUrls.get(`${cellFloorTheme}|pathFill_0`) ??
                          null)
                      : null;

                    const inShapePreview = previewCellKeys.has(`${x},${y}`);

                    return (
                      <button
                        key={`${x}-${y}`}
                        type="button"
                        role="gridcell"
                        data-gx={x}
                        data-gy={y}
                        onPointerDown={(e) => handleCellPointerDown(x, y, e)}
                        onPointerEnter={() => handleCellPointerEnter(x, y)}
                        aria-label={cellLabel}
                        title={cellLabel}
                        className="relative aspect-square min-w-0 overflow-hidden p-0"
                        style={
                          cellVoid
                            ? { ...VOID_CELL_STYLE, borderWidth: showGrid ? 1 : 0 }
                            : showBaseGrass
                              ? {
                                  background: BIOME_FLOOR_PALETTES[cellFloorTheme].thumbGrassHex,
                                  boxShadow: showGrid
                                    ? 'inset 0 0 0 0.5px rgba(148,163,184,0.14)'
                                    : undefined,
                                }
                              : {
                                  ...tileStyle(TileType.EMPTY, Boolean(floorUrl)),
                                  borderWidth: 0,
                                  boxShadow: showGrid
                                    ? 'inset 0 0 0 0.5px rgba(148,163,184,0.14)'
                                    : undefined,
                                }
                        }
                      >
                        {showBaseGrass && baseGrassUrl && (
                          <img
                            src={baseGrassUrl}
                            alt=""
                            aria-hidden="true"
                            draggable={false}
                            className="pointer-events-none absolute inset-0 h-full w-full object-cover"
                            style={{ imageRendering: 'pixelated' }}
                          />
                        )}
                        {(!cellVoid || cellBridgedVoid) && floorUrl && (
                          <img
                            src={floorUrl}
                            alt=""
                            aria-hidden="true"
                            draggable={false}
                            className="pointer-events-none absolute inset-0 h-full w-full object-cover"
                            style={{
                              imageRendering: 'pixelated',
                              transform: renderFloorRot ? `rotate(${renderFloorRot * 90}deg)` : undefined,
                            }}
                          />
                        )}
                        {!cellVoid && cellEdgeStairUrl && (
                          <img
                            src={cellEdgeStairUrl}
                            alt=""
                            aria-hidden="true"
                            draggable={false}
                            className="pointer-events-none absolute inset-0 h-full w-full object-cover"
                            style={{ imageRendering: 'pixelated' }}
                          />
                        )}
                        {!cellVoid && (() => {
                          const belt = conveyorMap.get(`${x},${y}`);
                          if (!belt) return null;
                          const arrow =
                            belt.dir === 'up' ? '▲' : belt.dir === 'down' ? '▼' : belt.dir === 'left' ? '◀' : '▶';
                          const fast = (belt.speedPxPerSec ?? 112) > 120;
                          return (
                            <span
                              aria-hidden="true"
                              className={
                                'pointer-events-none absolute inset-[2px] flex items-center justify-center rounded-[3px] border text-[10px] font-black ' +
                                (fast
                                  ? 'border-amber-300/90 bg-amber-500/45 text-amber-50'
                                  : 'border-slate-300/70 bg-slate-900/70 text-amber-200')
                              }
                            >
                              {arrow}
                            </span>
                          );
                        })()}
                        {!cellVoid && (() => {
                          const trap = trapMap.get(`${x},${y}`);
                          if (!trap) return null;
                          const isBoost = trap.kind === 'boost';
                          const isFrost = trap.kind === 'frost';
                          const isMage = trap.kind === 'spell_mage';
                          const meta = getTrapMetaSafe(trap.kind);
                          const mageSpellMeta = isMage
                            ? getTrapMetaSafe(resolveMageSpellKind(trap.mageSpellKind))
                            : null;
                          const magePalette = isMage
                            ? getMageSpellPalette(trap.mageSpellKind)
                            : null;
                          return (
                            <span
                              aria-hidden="true"
                              title={
                                isMage && mageSpellMeta
                                  ? `${meta?.label ?? trap.kind} (${mageSpellMeta.label})`
                                  : meta?.label ?? trap.kind
                              }
                              className={
                                'pointer-events-none absolute inset-[2px] flex items-center justify-center rounded-[3px] border text-[8px] font-black text-white ' +
                                (isBoost
                                  ? 'border-emerald-300/90 bg-emerald-500/40 text-emerald-50'
                                  : isFrost
                                    ? 'border-sky-300/90 bg-sky-500/40 text-sky-50'
                                    : 'border-white/60 bg-slate-950/65')
                              }
                              style={
                                isMage && magePalette
                                  ? {
                                      backgroundColor: magePalette.robe,
                                      borderColor: magePalette.trim,
                                      color: magePalette.eyes,
                                    }
                                  : !isBoost && !isFrost && meta
                                    ? { borderColor: mageSpellMeta?.color ?? meta.color, color: mageSpellMeta?.color ?? meta.color }
                                    : undefined
                              }
                            >
                              {isBoost ? '✦' : isFrost ? '❄' : isMage ? 'MG' : (meta?.shortLabel ?? '?').slice(0, 2).toUpperCase()}
                            </span>
                          );
                        })()}
                        {!cellVoid && (() => {
                          const cellProp = propMap.get(`${x},${y}`);
                          if (!cellProp || MAP_PROPS_CATALOG[cellProp.kind]?.layer === 'wall') return null;
                          const def = MAP_PROPS_CATALOG[cellProp.kind];
                          const isDestroyedPreview =
                            previewBlastState &&
                            (def.solid || def.stealth || def.blastReaction === 'burn' || def.blastReaction === 'splinter') &&
                            (x * 31 + y * 17) % 10 < 5;
                          const destroyedUrl = isDestroyedPreview ? destroyedPropUrls.get(cellProp.kind) : undefined;
                          const pUrl = destroyedUrl || propUrls.get(cellProp.kind);
                          if (!pUrl) return null;
                          return (
                            <img
                              src={pUrl}
                              alt=""
                              aria-hidden="true"
                              draggable={false}
                              className="pointer-events-none absolute inset-0 h-full w-full object-contain"
                              style={{
                                imageRendering: 'pixelated',
                                opacity: isDestroyedPreview ? (destroyedUrl ? 0.92 : 0.25) : 1,
                                filter:
                                  previewBlastState && !destroyedUrl
                                    ? 'brightness(0.58) saturate(0.45) sepia(0.35)'
                                    : undefined,
                              }}
                            />
                          );
                        })()}
                        {!cellVoid && (() => {
                          const st = stableTileMap.get(`${x},${y}`);
                          if (!st) return null;
                          const theme = st.biome ?? map.wallTheme ?? 'moss';
                          const groundUrl = st.ground
                            ? (theme === (map.wallTheme ?? 'moss') ? stableUrls.get(st.ground) : getStablePropDataUrl(st.ground, theme))
                            : undefined;
                          const lowKind = st.low;
                          const lowUrl = lowKind
                            ? (theme === (map.wallTheme ?? 'moss') ? stableUrls.get(lowKind) : getStablePropDataUrl(lowKind, theme))
                            : undefined;
                          const disabledDim = map.includeStables === false ? 'opacity-30 grayscale' : '';
                          const mask = st.fenceMask ?? 0;
                          const isGate = lowKind ? isGatePostPropKind(lowKind) : false;
                          const isFence = lowKind ? isFencePropKind(lowKind) : false;
                          const broken = lowKind ? isBrokenStablePropKind(lowKind) : false;
                          const cenitalUrl = isGate
                            ? getGatePostLanternDataUrl(mask, broken, theme)
                            : isFence
                              ? getFenceAutotileDataUrl(mask, broken, theme)
                              : '';
                          const resolvedLowUrl = cenitalUrl || lowUrl;
                          return (
                            <>
                              {groundUrl && (
                                <img
                                  src={groundUrl}
                                  alt=""
                                  aria-hidden="true"
                                  draggable={false}
                                  className={`pointer-events-none absolute inset-0 h-full w-full object-cover ${disabledDim}`}
                                  style={{ imageRendering: 'pixelated' }}
                                />
                              )}
                              {resolvedLowUrl && (
                                <img
                                  src={resolvedLowUrl}
                                  alt=""
                                  aria-hidden="true"
                                  draggable={false}
                                  className={`pointer-events-none absolute inset-0 z-[2] h-full w-full ${isFence || isGate ? 'object-fill' : 'object-contain'} ${disabledDim}`}
                                  style={{ imageRendering: 'pixelated' }}
                                />
                              )}
                              {st.hasMount && (
                                <span
                                  aria-hidden="true"
                                  className={`pointer-events-none absolute inset-[18%] z-[4] flex items-center justify-center rounded-full border border-amber-300/90 bg-amber-950/75 text-[8px] font-black text-amber-200 ${disabledDim}`}
                                >
                                  M
                                </span>
                              )}
                            </>
                          );
                        })()}
                        {(!cellVoid || cellBridgedVoid) &&
                          tile !== TileType.EMPTY &&
                          !(cellBridgedVoid && tile === TileType.WALL) &&
                          (cellWallSpriteUrl ? (
                            <img
                              src={cellWallSpriteUrl}
                              alt=""
                              aria-hidden="true"
                              draggable={false}
                              className="pointer-events-none absolute inset-0 h-full w-full object-cover"
                              style={{ imageRendering: 'pixelated' }}
                            />
                          ) : (
                            <span
                              aria-hidden="true"
                              className="pointer-events-none absolute inset-[12%] rounded-[2px] border shadow-sm"
                              style={tileStyle(tile, false)}
                            />
                          ))}
                        {!cellVoid && (() => {
                          const cellProp = propMap.get(`${x},${y}`);
                          if (!cellProp || MAP_PROPS_CATALOG[cellProp.kind]?.layer !== 'wall') return null;
                          const pUrl = propUrls.get(cellProp.kind);
                          if (!pUrl) return null;
                          return (
                            <img
                              src={pUrl}
                              alt=""
                              aria-hidden="true"
                              draggable={false}
                              className="pointer-events-none absolute inset-0 z-10 h-full w-full object-contain"
                              style={{
                                imageRendering: 'pixelated',
                                filter: previewBlastState
                                  ? 'brightness(0.58) saturate(0.45) sepia(0.35)'
                                  : undefined,
                              }}
                            />
                          );
                        })()}
                        {rail && railVisual && (
                          railUrl ? (
                            <span
                              className="pointer-events-none absolute inset-0"
                              aria-hidden="true"
                            >
                              <img
                                src={railUrl}
                                alt=""
                                draggable={false}
                                className="h-full w-full object-cover"
                                style={{
                                  imageRendering: 'pixelated',
                                  transform: railVisual.rotation
                                    ? `rotate(${railVisual.rotation * 90}deg)`
                                    : undefined,
                                }}
                              />
                              {rail.kind === 'boost' && (
                                <span
                                  className={
                                    'absolute bg-amber-400/55 ring-1 ring-amber-200/90 ' +
                                    (railHoriz
                                      ? 'inset-x-[12%] top-[34%] h-[32%]'
                                      : 'inset-y-[12%] left-[34%] w-[32%]')
                                  }
                                />
                              )}
                            </span>
                          ) : (
                            <span
                              className="pointer-events-none absolute inset-0 flex items-center justify-center text-[17px] font-black leading-none text-amber-100 drop-shadow-[0_1px_2px_rgba(0,0,0,1)]"
                              aria-hidden="true"
                            >
                              {railSymbol(rail.kind, rail.rotation)}
                            </span>
                          )
                        )}
                        {inShapePreview && (
                          <span
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-0 bg-sky-400/35 ring-1 ring-inset ring-sky-200"
                          />
                        )}
                        {spawn >= 0 && (
                          <span
                            className="pointer-events-none absolute bottom-0 right-0 rounded-tl bg-sky-400/85 px-[2px] text-[7px] font-black text-slate-950"
                            aria-hidden="true"
                          >
                            {`J${spawn + 1}`}
                          </span>
                        )}
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {showPublishModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-3"
          role="dialog"
          aria-label="Publicar y compartir mapa"
        >
          <div className="w-full max-w-[460px] rounded-2xl border-2 border-amber-400/70 bg-[#11172a] p-4 shadow-2xl flex flex-col gap-3 text-slate-100">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <h3 className="font-display text-xs text-amber-300 tracking-wide">
                PUBLICAR / COMPARTIR MAPA
              </h3>
              <button
                type="button"
                onClick={() => setShowPublishModal(false)}
                className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-[10px] font-bold text-slate-300 hover:bg-slate-800 cursor-pointer"
              >
                CERRAR
              </button>
            </div>

            <label className="flex flex-col gap-1 text-[11px] font-bold text-slate-300">
              Nombre del mapa
              <input
                type="text"
                maxLength={32}
                value={pubName}
                onChange={(e) => setPubName(e.target.value)}
                placeholder="Ej: Ciudadela de Rieles"
                className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-slate-100 focus:border-amber-400 outline-none"
              />
            </label>

            <label className="flex flex-col gap-1 text-[11px] font-bold text-slate-300">
              Descripción breve
              <textarea
                rows={2}
                maxLength={180}
                value={pubDesc}
                onChange={(e) => setPubDesc(e.target.value)}
                placeholder="Describe qué hace especial a tu arena..."
                className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs text-slate-100 focus:border-amber-400 outline-none"
              />
            </label>

            <div className="grid grid-cols-2 gap-2">
              <label className="flex flex-col gap-1 text-[11px] font-bold text-slate-300">
                Modo recomendado
                <select
                  value={pubMode}
                  onChange={(e) => setPubMode(e.target.value as CommunityRecommendedMode)}
                  className="rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-xs text-slate-100"
                >
                  <option value="any">Libre</option>
                  <option value="ffa">FFA 4P</option>
                  <option value="teams2v2">2 vs 2</option>
                  <option value="coop">Co-op</option>
                  <option value="roguelike">Individual</option>
                  <option value="survival">Oleadas</option>
                </select>
              </label>

              <label className="flex flex-col gap-1 text-[11px] font-bold text-slate-300">
                Reglas sugeridas
                <select
                  value={pubRulePreset}
                  onChange={(e) =>
                    setPubRulePreset(e.target.value as Exclude<MatchRulesetPresetId, 'custom'> | 'none')
                  }
                  className="rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 text-xs text-slate-100"
                >
                  <option value="none">Por defecto</option>
                  {MATCH_RULESET_PRESET_ORDER.map((pid) => (
                    <option key={pid} value={pid}>
                      {MATCH_RULESET_PRESETS[pid].label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <button
              type="button"
              disabled={pubBusy || !isCustomMapPlayable(map)}
              onClick={async () => {
                setPubBusy(true);
                setPubMsg(null);
                try {
                  if (!currentUser) {
                    const signedIn = await loginWithGoogle();
                    if (!signedIn) {
                      setPubMsg({ ok: false, text: 'Inicia sesión con Google para publicar.' });
                      setPubBusy(false);
                      return;
                    }
                  }
                  const mapToPublish: CustomMapData = {
                    ...map,
                    name: pubName.trim() || map.name || 'Mi Arena',
                    defaultRules:
                      pubRulePreset !== 'none'
                        ? { ...MATCH_RULESET_PRESETS[pubRulePreset].config }
                        : map.defaultRules,
                  };
                  await publishCommunityMap({
                    map: mapToPublish,
                    name: mapToPublish.name,
                    description: pubDesc,
                    recommendedMode: pubMode,
                    isPublic: true,
                  });
                  setPubMsg({ ok: true, text: '¡Mapa publicado en la comunidad!' });
                } catch (err) {
                  setPubMsg({
                    ok: false,
                    text: err instanceof Error ? err.message : 'No se pudo publicar el mapa.',
                  });
                } finally {
                  setPubBusy(false);
                }
              }}
              className="w-full rounded-xl bg-amber-400 py-2 text-xs font-black text-slate-950 hover:bg-amber-300 disabled:opacity-45 cursor-pointer"
            >
              {pubBusy ? 'PUBLICANDO...' : 'PUBLICAR EN LA COMUNIDAD'}
            </button>

            <div className="grid grid-cols-2 gap-2 pt-1 border-t border-slate-800">
              <button
                type="button"
                onClick={async () => {
                  try {
                    const code = encodeMapShareCode({
                      ...map,
                      name: pubName.trim() || map.name || 'Mi Arena',
                      defaultRules:
                        pubRulePreset !== 'none'
                          ? { ...MATCH_RULESET_PRESETS[pubRulePreset].config }
                          : map.defaultRules,
                    });
                    await navigator.clipboard.writeText(code);
                    setPubMsg({ ok: true, text: 'Código BMB1 copiado al portapapeles.' });
                  } catch {
                    setPubMsg({ ok: false, text: 'No se pudo copiar automáticamente.' });
                  }
                }}
                className="rounded-lg border border-sky-400/50 bg-sky-500/10 px-3 py-1.5 text-[11px] font-bold text-sky-200 hover:bg-sky-500/20 cursor-pointer"
              >
                COPIAR CÓDIGO
              </button>
              <button
                type="button"
                onClick={() => {
                  const json = exportMapToJson({
                    ...map,
                    name: pubName.trim() || map.name || 'Mi Arena',
                    defaultRules:
                      pubRulePreset !== 'none'
                        ? { ...MATCH_RULESET_PRESETS[pubRulePreset].config }
                        : map.defaultRules,
                  });
                  const blob = new Blob([json], { type: 'application/json' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = `${(pubName.trim() || 'mapa-bomberman').toLowerCase().replace(/[^a-z0-9]+/g, '-')}.json`;
                  a.click();
                  URL.revokeObjectURL(url);
                  setPubMsg({ ok: true, text: 'Archivo JSON descargado.' });
                }}
                className="rounded-lg border border-emerald-400/50 bg-emerald-500/10 px-3 py-1.5 text-[11px] font-bold text-emerald-200 hover:bg-emerald-500/20 cursor-pointer"
              >
                EXPORTAR .JSON
              </button>
            </div>

            {pubMsg && (
              <p className={`text-[11px] font-bold text-center ${pubMsg.ok ? 'text-emerald-300' : 'text-rose-300'}`}>
                {pubMsg.text}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
