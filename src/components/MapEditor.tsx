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
  getCombinedFloorTilesetVersion,
  getRailedFloorDataUrl,
  isTransparentFloorOverlayKey,
  subscribeAnyFloorTilesetLoaded,
} from '../engine/floorSpriteRegistry';
import {
  ORTHO_CATEGORY_QUICK_FILLS,
  ORTHO_DIR_E,
  ORTHO_DIR_W,
  ORTHO_TILE_CATEGORIES,
  getOrthoFamilyFromKey,
  getOrthoTileDataUrl,
  getOrthoTileRegion,
  getOrthoTileRegionsByCategory,
  isHazardousFloorKey,
  isLavaSurfaceKey,
  isOrthoStraightKey,
  isWaterSurfaceKey,
  resolveOrthoAutotile,
  type OrthoTileCategory,
  type OrthoTileKey,
} from '../engine/orthogonalAutotileAtlas';
import { APP_VERSION } from '../game/appVersion';
import {
  MAP_SHAPE_PRESETS,
  MAX_CUSTOM_MAP_HEIGHT,
  MAX_CUSTOM_MAP_WIDTH,
  MAX_EDITABLE_LEVEL,
  MIN_CUSTOM_MAP_HEIGHT,
  MIN_CUSTOM_MAP_WIDTH,
  MIN_EDITABLE_LEVEL,
  applyMapEditorCellAction,
  applyMapShapePreset,
  applyWallThemeToLayer,
  connectAllMapPaths,
  createDefaultCustomMap,
  createMapFromGameLevel,
  deleteLevelOverride,
  getCustomRailVisualMask,
  getGridLineCells,
  getOrthogonalGridLineCells,
  getMapSpawnPoints,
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
  generateRandomDestructibleBlocks,
  generateRandomFloors,
  generateRandomWalls,
  generateRandomMapLayers,
  MAP_GENERATION_STYLES,
  type CustomMapData,
  type MapEditLayerScope,
  type MapGenerationStyle,
  type MapShapePreset,
  type RandomGenerationLayers,
  type TileRotation,
  type ToolMode,
} from '../game/mapEditor';
import { directionsToOrthoMask, getEditorRailPorts } from '../game/minecart';
import { getWorldBiomeForLevel } from '../game/powerups';
import { isBossStage } from '../game/rules';
import { TileType, type EditorRailKind, type WallThemeId } from '../game/types';

interface MapEditorProps {
  onBack: () => void;
  onPlay: (map: CustomMapData) => void;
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
  };
  return (
    <svg viewBox="0 0 20 20" className="h-4 w-4 shrink-0" aria-hidden="true">
      <path d={paths[shape]} fill="currentColor" fillRule="evenodd" />
    </svg>
  );
};

export const MapEditor: React.FC<MapEditorProps> = ({ onBack, onPlay }) => {
  const [selectedLevel, setSelectedLevel] = useState<number | null>(null);
  const [savedOverrides, setSavedOverrides] = useState<number[]>(() =>
    listSavedLevelOverrideNumbers()
  );
  const [map, setMap] = useState<CustomMapData>(
    () => loadSavedCustomMap() ?? createDefaultCustomMap()
  );
  const [editScope, setEditScope] = useState<MapEditLayerScope>('all');
  const [selectedWallTheme, setSelectedWallTheme] = useState<WallThemeId>(
    () => map.wallTheme ?? 'stone'
  );
  const [selectedTile, setSelectedTile] = useState<TileType>(TileType.BLOCK);
  const [selectedRail, setSelectedRail] = useState<EditorRailKind>('straight');
  const [selectedAtlas, setSelectedAtlas] = useState<'base' | 'ortho'>('ortho');
  const [selectedCategory, setSelectedCategory] = useState<FloorTileCategory>('grass');
  const [selectedOrthoCategory, setSelectedOrthoCategory] = useState<OrthoTileCategory>('pathDirt');
  const [selectedFloorKey, setSelectedFloorKey] = useState<AnyFloorTileKey>('pathDirt_0');
  const [autoConnectOrtho, setAutoConnectOrtho] = useState<boolean>(true);
  const [preserveRailings, setPreserveRailings] = useState<boolean>(true);
  const [autoConnectRails, setAutoConnectRails] = useState<boolean>(true);
  const [genLayers, setGenLayers] = useState<RandomGenerationLayers>({
    floors: true,
    walls: true,
    blocks: true,
    shapeAndSize: false,
  });
  const [genStyle, setGenStyle] = useState<MapGenerationStyle>('mixed');
  const [rotation, setRotation] = useState<TileRotation>(0);
  const [mode, setMode] = useState<ToolMode>('floor');
  const [sizeDraft, setSizeDraft] = useState({ width: map.width, height: map.height });
  const [status, setStatus] = useState('Los cambios se guardan en este navegador.');
  const [atlasVersion, setAtlasVersion] = useState<number>(() => getCombinedFloorTilesetVersion());
  const [boardSpriteVer, setBoardSpriteVer] = useState<number>(() => getBoardSpriteVersion());

  const mapRef = useRef<CustomMapData>(map);
  mapRef.current = map;
  const isDraggingRef = useRef(false);
  const lastDragCellRef = useRef<{ x: number; y: number } | null>(null);
  const visitedDragCellsRef = useRef<Set<string>>(new Set());
  const pendingPersistRef = useRef<CustomMapData | null>(null);
  const gridRef = useRef<HTMLDivElement | null>(null);
  const activePointerIdRef = useRef<number | null>(null);
  const selectedLevelRef = useRef<number | null>(selectedLevel);
  selectedLevelRef.current = selectedLevel;

  useEffect(() => {
    setAtlasVersion(getCombinedFloorTilesetVersion());
    const unsubFloor = subscribeAnyFloorTilesetLoaded(() => {
      setAtlasVersion(getCombinedFloorTilesetVersion());
    });
    setBoardSpriteVer(getBoardSpriteVersion());
    const unsubBoard = subscribeBoardSpritesLoaded(() => {
      setBoardSpriteVer(getBoardSpriteVersion());
    });
    return () => {
      unsubFloor();
      unsubBoard();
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

  const finishDrag = useCallback(() => {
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
    if (pending) {
      persistMap(pending, selectedLevelRef.current);
    }
  }, [persistMap]);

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
        : getFloorTileRegionsByCategory(selectedCategory),
    [selectedAtlas, selectedCategory, selectedOrthoCategory]
  );

  const quickFillRegions = useMemo(() => {
    if (selectedAtlas !== 'ortho') return [];
    const keys = ORTHO_CATEGORY_QUICK_FILLS[selectedOrthoCategory] ?? [];
    return keys
      .map((k) => getOrthoTileRegion(k))
      .filter((r): r is NonNullable<typeof r> => Boolean(r));
  }, [selectedAtlas, selectedOrthoCategory]);

  // Build data URL lookup whenever either real sprite sheet finishes loading
  const spriteUrls = useMemo(() => {
    const urls = new Map<AnyFloorTileKey, string>();
    if (atlasVersion <= 0) return urls;
    for (const row of map.floorTiles) {
      for (const key of row) {
        if (key && !urls.has(key)) {
          const url = getAnyFloorTileDataUrl(key);
          if (url) urls.set(key, url);
        }
      }
    }
    for (const region of categoryRegions) {
      if (!urls.has(region.key)) {
        const url = getAnyFloorTileDataUrl(region.key);
        if (url) urls.set(region.key, url);
      }
    }
    for (const region of quickFillRegions) {
      if (!urls.has(region.key)) {
        const url = getAnyFloorTileDataUrl(region.key);
        if (url) urls.set(region.key, url);
      }
    }
    const baseGrassKeys: AnyFloorTileKey[] = [
      'grass_0',
      'grass_1',
      'grass_2',
      'grass_10',
      'grass_11',
      'pathFill_0',
    ];
    for (const gk of baseGrassKeys) {
      if (!urls.has(gk)) {
        const url = getAnyFloorTileDataUrl(gk);
        if (url) urls.set(gk, url);
      }
    }
    return urls;
  }, [atlasVersion, categoryRegions, map.floorTiles, quickFillRegions]);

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
        const cacheKey = `${floorKey ?? ''}|${floorRot}|${railingKey}`;
        if (!urls.has(cacheKey)) {
          const url = getRailedFloorDataUrl(floorKey, floorRot, railingKey, 0);
          if (url) urls.set(cacheKey, url);
        }
      }
    }
    return urls;
  }, [atlasVersion, map.floorRotations, map.floorTiles, map.height, map.platformOverlays, map.width]);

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
      setSizeDraft({ width: freeMap.width, height: freeMap.height });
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
    setSizeDraft({ width: loaded.width, height: loaded.height });
    setStatus(
      existing
        ? `Nivel ${nextLevel} cargado con tus cambios guardados.`
        : `Nivel ${nextLevel} cargado desde el mapa original del juego.`
    );
  };

  const applyImmediate = (next: CustomMapData) => {
    mapRef.current = next;
    setMap(next);
    persistMap(next, selectedLevel);
  };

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

  const spawnLookup = useMemo(() => {
    const lookup = new Map<string, number>();
    const points = getMapSpawnPoints(map.tiles, map.voidMask, map.customSpawns);
    points.forEach((pt, idx) => {
      lookup.set(`${pt.x},${pt.y}`, idx);
    });
    return lookup;
  }, [map.tiles, map.voidMask, map.customSpawns]);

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
      rotation,
      autoConnectOrtho,
      autoConnectRails,
      preserveRailings,
      isInitialClick,
    });

  const handleSelectEditScope = (nextScope: MapEditLayerScope) => {
    setEditScope(nextScope);
    if (nextScope === 'floor') {
      if (mode !== 'floor' && mode !== 'eraseFloor' && mode !== 'rotate') {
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

  const handleGenerateRandom = () => {
    const next = generateRandomMapLayers(
      map,
      { floors: true, walls: true, blocks: true, shapeAndSize: genLayers.shapeAndSize },
      undefined,
      genStyle
    );
    const label = MAP_GENERATION_STYLES.find((s) => s.id === genStyle)?.label ?? genStyle;
    applyImmediate(next);
    setSizeDraft({ width: next.width, height: next.height });
    setStatus(`¡Mapa (${label}) generado! Zonas, estructuras, muros y bloques listos.`);
  };

  const handleGenerateSelectedLayers = () => {
    const names: string[] = [];
    if (genLayers.shapeAndSize) names.push('Forma/Tamaño');
    if (genLayers.floors) names.push('Suelo');
    if (genLayers.walls) names.push('Muros');
    if (genLayers.blocks) names.push('Bloques');
    if (names.length === 0) {
      setStatus('Elegí al menos una capa (Suelo, Muros o Bloques) para generar.');
      return;
    }
    const label = MAP_GENERATION_STYLES.find((s) => s.id === genStyle)?.label ?? genStyle;
    const next = generateRandomMapLayers(map, genLayers, undefined, genStyle);
    applyImmediate(next);
    setSizeDraft({ width: next.width, height: next.height });
    setStatus(`Generado (${label}): ${names.join(' + ')}.`);
  };

  const handleGenerateBlocksOnly = () => {
    const next = generateRandomDestructibleBlocks(map);
    applyImmediate(next);
    setStatus('Solo los bloques destructibles fueron generados adaptándose a cada zona del mapa.');
  };

  const handleGenerateWallsOnly = () => {
    const next = generateRandomWalls(map, genStyle);
    applyImmediate(next);
    setStatus('Solo los muros sólidos fueron regenerados abriendo espacios y pasillos conectados.');
  };

  const handleGenerateFloorsOnly = () => {
    const label = MAP_GENERATION_STYLES.find((s) => s.id === genStyle)?.label ?? genStyle;
    const next = generateRandomFloors(map, undefined, genStyle);
    applyImmediate(next);
    setStatus(`Zonas y autotiles (${label}) regenerados adaptándose a muros y bordes.`);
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
      const pt = lineCells[idx];
      if (pt.x < 0 || pt.y < 0 || pt.x >= current.width || pt.y >= current.height) continue;
      const key = `${pt.x},${pt.y}`;
      if ((mode === 'rotate' || mode === 'floor') && visitedDragCellsRef.current.has(key)) continue;

      const result = computeEditedMap(current, pt.x, pt.y, isSingleClickStroke && idx === 0);
      if (result.notice) notice = result.notice;
      visitedDragCellsRef.current.add(key);
      if (result.next) {
        current = result.next;
        changed = true;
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

  const handleGridPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if (isDraggingRef.current && lastDragCellRef.current) {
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
    isDraggingRef.current = true;
    lastDragCellRef.current = null;
    visitedDragCellsRef.current.clear();
    activePointerIdRef.current = e.pointerId;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore synthetic events without active pointer id
    }
    applyStrokeTo(cell.x, cell.y);
  };

  const handleGridPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current) return;
    if (e.pointerType === 'mouse' && (e.buttons & 1) === 0) {
      finishDrag();
      return;
    }
    const cell = resolveCellFromPoint(e.clientX, e.clientY);
    if (!cell) return;
    const prev = lastDragCellRef.current;
    if (prev && prev.x === cell.x && prev.y === cell.y) return;
    e.preventDefault();
    applyStrokeTo(cell.x, cell.y);
  };

  const handleCellPointerDown = (x: number, y: number, e: React.PointerEvent) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.preventDefault();
    // If grid handler already started this stroke, avoid double-editing the start cell
    if (isDraggingRef.current && lastDragCellRef.current) return;
    isDraggingRef.current = true;
    lastDragCellRef.current = null;
    visitedDragCellsRef.current.clear();
    applyStrokeTo(x, y);
  };

  const handleCellPointerEnter = (x: number, y: number) => {
    if (!isDraggingRef.current) return;
    const prev = lastDragCellRef.current;
    if (prev && prev.x === x && prev.y === y) return;
    applyStrokeTo(x, y);
  };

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
      setSizeDraft({ width: fresh.width, height: fresh.height });
      setStatus(`Nivel ${selectedLevel} restablecido al mapa original.`);
      return;
    }
    const fresh = createDefaultCustomMap();
    applyImmediate(fresh);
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
                {MAP_SHAPE_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => applyShape(preset.id)}
                    aria-label={`Silueta ${preset.label}`}
                    className="flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-900 px-2 py-1.5 text-left text-[10px] font-bold text-slate-200 hover:border-rose-300/60 hover:bg-slate-800"
                  >
                    <ShapeIcon shape={preset.id} />
                    <span>{preset.label}</span>
                  </button>
                ))}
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

              <div className="grid grid-cols-4 gap-1.5">
                {categoryRegions.map((region) => {
                  const url = spriteUrls.get(region.key) ?? null;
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
                      const url = spriteUrls.get(region.key) ?? null;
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
                    : 'Tocá cualquier sprite para pintar el suelo'}
              </p>
            </div>

            {/* Structural Blocks */}
            <div className="rounded-xl border border-slate-700 bg-[#0b1220] p-3">
              <div className="mb-2 flex items-center justify-between gap-2">
                <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-300">
                  Bloques y estructura
                </h2>
                <button
                  type="button"
                  onClick={
                    mode === 'paint' && selectedTile === TileType.BLOCK
                      ? handleGenerateBlocksOnly
                      : mode === 'paint' && selectedTile === TileType.WALL
                        ? handleGenerateWallsOnly
                        : handleGenerateSelectedLayers
                  }
                  disabled={
                    !(mode === 'paint' && (selectedTile === TileType.BLOCK || selectedTile === TileType.WALL)) &&
                    !genLayers.floors &&
                    !genLayers.walls &&
                    !genLayers.blocks
                  }
                  className="rounded border border-amber-400/50 bg-amber-500/20 px-2 py-1 text-[9px] font-black text-amber-200 hover:bg-amber-500/30 disabled:opacity-40 transition shadow-sm"
                  title={
                    mode === 'paint' && selectedTile === TileType.BLOCK
                      ? 'Regenera únicamente los bloques destruibles manteniendo suelos y muros intactos'
                      : mode === 'paint' && selectedTile === TileType.WALL
                        ? 'Regenera únicamente los muros sólidos sin bloquear pasillos'
                        : 'Genera automáticamente solo las capas marcadas debajo'
                  }
                >
                  {mode === 'paint' && selectedTile === TileType.BLOCK
                    ? '⚡ GENERAR BLOQUES'
                    : mode === 'paint' && selectedTile === TileType.WALL
                      ? '⚡ GENERAR MUROS'
                      : genLayers.floors && genLayers.walls && genLayers.blocks
                        ? '⚡ GENERAR TODO'
                        : '⚡ GENERAR CONJUNTO'}
                </button>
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

              {/* Combined Selective Generator */}
              <div className="mt-2.5 border-t border-slate-700/70 pt-2">
                <p className="mb-1.5 text-[9px] font-bold uppercase tracking-wider text-amber-200/90">
                  Elegir qué generar en conjunto
                </p>
                <div className="grid grid-cols-3 gap-1">
                  {[
                    { key: 'floors' as const, label: 'Suelo' },
                    { key: 'walls' as const, label: 'Muros' },
                    { key: 'blocks' as const, label: 'Bloques' },
                  ].map((item) => {
                    const checked = genLayers[item.key];
                    return (
                      <label
                        key={item.key}
                        className={
                          'flex cursor-pointer items-center justify-center gap-1 rounded border px-1.5 py-1 text-[10px] font-bold transition select-none ' +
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
                          aria-label={`Incluir ${item.label} al generar en conjunto`}
                          className="h-3 w-3 accent-emerald-400"
                        />
                        <span>{item.label}</span>
                      </label>
                    );
                  })}
                </div>
                <label
                  className={
                    'mt-1.5 flex cursor-pointer items-center justify-between rounded border px-2 py-1 text-[9.5px] font-bold transition select-none ' +
                    (genLayers.shapeAndSize
                      ? 'border-sky-400/60 bg-sky-500/15 text-sky-100'
                      : 'border-slate-700 bg-slate-900 text-slate-400 hover:bg-slate-800')
                  }
                >
                  <span>Variar tamaño y forma</span>
                  <input
                    type="checkbox"
                    checked={Boolean(genLayers.shapeAndSize)}
                    onChange={() =>
                      setGenLayers((prev) => ({ ...prev, shapeAndSize: !prev.shapeAndSize }))
                    }
                    aria-label="Variar tamaño y silueta al generar"
                    className="h-3 w-3 accent-sky-400"
                  />
                </label>
                <p className="mt-2 mb-1 text-[9px] font-bold uppercase tracking-wider text-slate-400">
                  Zonas y estructuras
                </p>
                <div className="grid grid-cols-5 gap-1">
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
                  onClick={handleGenerateSelectedLayers}
                  disabled={!genLayers.floors && !genLayers.walls && !genLayers.blocks && !genLayers.shapeAndSize}
                  className="mt-1.5 w-full rounded-md border border-amber-400/60 bg-amber-500/20 px-2 py-1.5 text-[10px] font-black text-amber-100 hover:bg-amber-500/30 disabled:opacity-40 transition"
                >
                  {(() => {
                    const parts: string[] = [];
                    if (genLayers.shapeAndSize) parts.push('Forma');
                    if (genLayers.floors) parts.push('Suelo');
                    if (genLayers.walls) parts.push('Muros');
                    if (genLayers.blocks) parts.push('Bloques');
                    return parts.length > 0
                      ? `⚡ GENERAR: ${parts.join(' + ')}`
                      : '⚡ ELEGÍ AL MENOS UNA CAPA';
                  })()}
                </button>
              </div>

              <div className="mt-2 grid grid-cols-4 gap-1 border-t border-slate-700/70 pt-2">
                <button
                  type="button"
                  onClick={handleGenerateRandom}
                  title="Genera mapa completo aleatorio (suelo, muros y bloques)"
                  className="rounded border border-slate-700 bg-slate-900 px-1.5 py-1 text-[9px] font-bold text-slate-200 hover:border-amber-400/50 hover:bg-amber-500/15"
                >
                  ⚡ Todo
                </button>
                <button
                  type="button"
                  onClick={handleGenerateFloorsOnly}
                  title="Genera solo suelos y caminos según los muros actuales"
                  className="rounded border border-slate-700 bg-slate-900 px-1.5 py-1 text-[9px] font-bold text-emerald-200 hover:border-emerald-400/50 hover:bg-emerald-500/15"
                >
                  ⚡ Suelo
                </button>
                <button
                  type="button"
                  onClick={handleGenerateWallsOnly}
                  title="Genera solo muros sólidos sin bloquear pasillos"
                  className="rounded border border-slate-700 bg-slate-900 px-1.5 py-1 text-[9px] font-bold text-sky-200 hover:border-sky-400/50 hover:bg-sky-500/15"
                >
                  ⚡ Muros
                </button>
                <button
                  type="button"
                  onClick={handleGenerateBlocksOnly}
                  title="Genera solo bloques destruibles manteniendo suelos y muros"
                  className="rounded border border-amber-400/40 bg-amber-500/15 px-1.5 py-1 text-[9px] font-black text-amber-200 hover:bg-amber-500/25"
                >
                  ⚡ Bloques
                </button>
              </div>
            </div>

            {/* Orientation */}
            <div className="rounded-xl border border-slate-700 bg-[#0b1220] p-3">
              <h2 className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-300">
                Orientación
              </h2>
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

            {/* Unified Rails (single real minecart track system using pathRail_* sprites) */}
            <div className="rounded-xl border border-amber-400/35 bg-[#0b1220] p-3">
              <div className="mb-2 flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-[11px] font-bold uppercase tracking-wider text-amber-200">
                    Rieles (Vías reales)
                  </h2>
                  <p className="text-[9px] text-slate-400">
                    Único sistema: se conectan visualmente y sirven para vagonetas.
                  </p>
                </div>
              </div>
              <div className="mb-2 flex items-center gap-1.5">
                <button
                  type="button"
                  aria-pressed={autoConnectRails}
                  onClick={() => setAutoConnectRails((prev) => !prev)}
                  className={
                    'flex flex-1 items-center justify-between rounded-md border px-2 py-1 text-[10px] font-bold transition ' +
                    (autoConnectRails
                      ? 'border-amber-300 bg-amber-500/20 text-amber-100'
                      : 'border-slate-700 bg-slate-900 text-slate-400 hover:bg-slate-800')
                  }
                >
                  <span>Auto-conectar rieles</span>
                  <span className="text-[9px] uppercase tracking-wider">
                    {autoConnectRails ? 'ACTIVO' : 'MANUAL'}
                  </span>
                </button>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {RAILS.map((item) => {
                  const active = selectedRail === item.kind && mode === 'rail';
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
                        setSelectedRail(item.kind);
                        setMode('rail');
                      }}
                      aria-pressed={active}
                      title={item.description}
                      className={
                        'flex items-center gap-2 rounded-lg border px-2 py-1.5 text-left ' +
                        (active
                          ? 'border-amber-300 bg-amber-500/15'
                          : 'border-slate-700 bg-slate-900')
                      }
                    >
                      {previewUrl ? (
                        <span className="relative h-6 w-6 shrink-0 overflow-hidden rounded-[3px] bg-slate-950/70">
                          <img
                            src={previewUrl}
                            alt=""
                            aria-hidden="true"
                            draggable={false}
                            className="h-full w-full object-cover"
                            style={{
                              imageRendering: 'pixelated',
                              transform: previewResolved.rotation
                                ? `rotate(${previewResolved.rotation * 90}deg)`
                                : undefined,
                            }}
                          />
                          {item.kind === 'boost' && (
                            <span className="absolute inset-0 bg-amber-400/35 ring-1 ring-inset ring-amber-200/80" />
                          )}
                        </span>
                      ) : (
                        <span className="text-base leading-none text-amber-200">
                          {railSymbol(item.kind, rotation)}
                        </span>
                      )}
                      <span className="text-[10px] font-bold">{item.label}</span>
                    </button>
                  );
                })}
              </div>
              <div className="mt-2 grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => setMode('eraseRail')}
                  aria-pressed={mode === 'eraseRail'}
                  className={
                    'rounded-lg border px-2 py-1.5 text-[10px] font-bold ' +
                    (mode === 'eraseRail'
                      ? 'border-rose-300 bg-rose-500/15'
                      : 'border-slate-700 bg-slate-900')
                  }
                >
                  BORRAR RIEL
                </button>
                <button
                  type="button"
                  onClick={() => setMode('rotate')}
                  aria-pressed={mode === 'rotate'}
                  className={
                    'rounded-lg border px-2 py-1.5 text-[10px] font-bold ' +
                    (mode === 'rotate'
                      ? 'border-sky-300 bg-sky-500/15'
                      : 'border-slate-700 bg-slate-900')
                  }
                >
                  GIRAR PIEZA
                </button>
              </div>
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
              </div>
            </div>

          </aside>

          {/* Editable Board View */}
          <div className="flex min-h-0 min-w-0 flex-col">
            <div className="mb-1.5 flex shrink-0 flex-wrap items-center justify-between gap-2">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                Vista del tablero
              </h2>
              <span className="text-[10px] text-slate-400">
                Clic o arrastrá continuo con cualquier herramienta (suelos, bloques, rieles, recorte y giro)
              </span>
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
                className="mx-auto grid cursor-crosshair touch-none select-none gap-[1px]"
                style={{
                  gridTemplateColumns: `repeat(${map.width},minmax(0,1fr))`,
                  maxWidth: `min(100%, ${Math.round((map.width / map.height) * 760)}px)`,
                  minWidth: Math.min(600, map.width * 20),
                }}
              >
                {map.tiles.map((row, y) =>
                  row.map((tile, x) => {
                    const cellVoid = isVoidCell(map.voidMask, x, y);
                    const cellBridgedVoid = cellVoid && isCellVoidBridged(map, x, y);
                    const railingKey =
                      cellVoid && !cellBridgedVoid ? null : (map.platformOverlays?.[y]?.[x] ?? null);
                    const floorKey = cellVoid && !cellBridgedVoid ? null : (map.floorTiles[y]?.[x] ?? null);
                    const floorRot = map.floorRotations[y]?.[x] ?? 0;
                    const compositeKey = railingKey
                      ? `${floorKey ?? ''}|${floorRot}|${railingKey}`
                      : null;
                    const compositeUrl = compositeKey ? (compositeUrls.get(compositeKey) ?? null) : null;
                    const floorUrl = railingKey
                      ? (compositeUrl ?? getOrthoTileDataUrl(railingKey))
                      : (floorKey ? (spriteUrls.get(floorKey) ?? null) : null);
                    const renderFloorRot = railingKey ? 0 : floorRot;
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
                              : 'Suelo';
                    const railingInfo = railingKey ? getAnyFloorTileLabel(railingKey) : null;
                    const floorInfo = floorKey ? getAnyFloorTileLabel(floorKey) : null;
                    const cellLabel = [
                      `Fila ${y + 1}, columna ${x + 1}: ${baseLabel}`,
                      railingInfo ? `baranda ${railingInfo}` : '',
                      floorInfo ? `sprite ${floorInfo}` : '',
                      rail ? `riel ${rail.kind}` : '',
                    ]
                      .filter(Boolean)
                      .join(', ');

                    const activeOverlay = railingKey ?? (floorKey && isTransparentFloorOverlayKey(floorKey) ? floorKey : null);
                    const showBaseGrass = !cellVoid && Boolean(activeOverlay) && (!railingKey || !floorKey);
                    const baseGrassUrl = showBaseGrass
                      ? (spriteUrls.get(pickFloorGrassKey(x, y)) ?? spriteUrls.get('pathFill_0') ?? null)
                      : null;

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
                        className="relative aspect-square min-w-0 overflow-hidden rounded-[2px] border p-0"
                        style={
                          cellVoid
                            ? VOID_CELL_STYLE
                            : showBaseGrass
                              ? { background: '#629540', borderColor: 'rgba(148,163,184,0.22)' }
                              : tileStyle(TileType.EMPTY, Boolean(floorUrl))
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
    </div>
  );
};
