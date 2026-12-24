import React, { useEffect, useRef } from 'react';
import type { CustomMapData } from '../game/mapEditor';
import { BIOME_FLOOR_PALETTES, resolveEffectiveFloorTheme } from '../game/floorBiomePalette';
import { getPropSprite } from '../engine/propSprites';
import { isHazardousFloorKey, isLavaSurfaceKey } from '../engine/orthogonalAutotileAtlas';
import { TileType, type WallThemeId } from '../game/types';

interface MapThumbnailCanvasProps {
  map: CustomMapData;
  width?: number;
  height?: number;
  className?: string;
}

const WALL_PALETTES: Record<WallThemeId, { wall: string; block: string; floor: string }> = {
  stone: { wall: '#475569', block: '#b45309', floor: '#334155' },
  ice: { wall: '#38bdf8', block: '#7dd3fc', floor: '#1e3a5f' },
  volcanic: { wall: '#44403c', block: '#c2410c', floor: '#292524' },
  moss: { wall: '#3f6212', block: '#a16207', floor: '#1e3a29' },
  coral: { wall: '#0e7490', block: '#f43f5e', floor: '#164e63' },
  obsidian: { wall: '#3b0764', block: '#7e22ce', floor: '#1e1b2e' },
  sandstone: { wall: '#92400e', block: '#d97706', floor: '#451a03' },
};

export const MapThumbnailCanvas: React.FC<MapThumbnailCanvasProps> = ({
  map,
  width = 240,
  height = 144,
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#070b14';
    ctx.fillRect(0, 0, width, height);

    const cellW = Math.floor(Math.min((width - 8) / map.width, (height - 8) / map.height));
    const cellSize = Math.max(3, cellW);
    const boardW = map.width * cellSize;
    const boardH = map.height * cellSize;
    const ox = Math.floor((width - boardW) / 2);
    const oy = Math.floor((height - boardH) / 2);

    const palette = WALL_PALETTES[map.wallTheme ?? 'stone'] ?? WALL_PALETTES.stone;

    for (let y = 0; y < map.height; y++) {
      for (let x = 0; x < map.width; x++) {
        const px = ox + x * cellSize;
        const py = oy + y * cellSize;

        if (map.voidMask[y]?.[x]) {
          ctx.fillStyle = '#03050a';
          ctx.fillRect(px, py, cellSize, cellSize);
          continue;
        }

        const fk = map.floorTiles[y]?.[x] ?? null;
        const ok = map.platformOverlays?.[y]?.[x] ?? null;
        const cellFloorTheme = resolveEffectiveFloorTheme({
          cellFloorTheme: map.floorThemes?.[y]?.[x] ?? null,
          mapFloorTheme: map.floorTheme ?? null,
          wallTheme: map.wallTheme ?? 'stone',
        });
        const floorPal = BIOME_FLOOR_PALETTES[cellFloorTheme] ?? BIOME_FLOOR_PALETTES.stone;

        if (isHazardousFloorKey(fk, ok)) {
          ctx.fillStyle = isLavaSurfaceKey(fk ?? '') ? '#ea580c' : '#0284c7';
        } else if (fk && (fk.includes('pathGrass') || fk.startsWith('grass_') || fk.startsWith('pathFill_0') || fk.startsWith('pathFill_1') || fk.startsWith('pathFill_2') || fk.startsWith('pathFill_3'))) {
          ctx.fillStyle = floorPal.thumbGrassHex;
        } else if (fk && (fk.includes('pathDirt') || fk.startsWith('pathFill_4') || fk.startsWith('pathFill_5'))) {
          ctx.fillStyle = floorPal.thumbDirtHex;
        } else if (fk && fk.includes('pathWood')) {
          ctx.fillStyle = '#78350f';
        } else {
          ctx.fillStyle = (x + y) % 2 === 0 ? floorPal.thumbFloorHex : floorPal.thumbFloorAltHex;
        }
        ctx.fillRect(px, py, cellSize, cellSize);

        const t = map.tiles[y]?.[x];
        if (t === TileType.WALL) {
          ctx.fillStyle = map.wallThemes?.[y]?.[x]
            ? (WALL_PALETTES[map.wallThemes[y][x]!]?.wall ?? palette.wall)
            : palette.wall;
          ctx.fillRect(px, py, cellSize, cellSize);
          ctx.fillStyle = 'rgba(255,255,255,0.12)';
          ctx.fillRect(px, py, cellSize, Math.max(1, Math.floor(cellSize * 0.25)));
        } else if (t === TileType.BLOCK) {
          ctx.fillStyle = palette.block;
          ctx.fillRect(px + 1, py + 1, Math.max(1, cellSize - 2), Math.max(1, cellSize - 2));
        }
      }
    }

    // Rails overlay
    ctx.fillStyle = '#cbd5e1';
    for (const r of map.rails) {
      const rx = ox + r.gx * cellSize;
      const ry = oy + r.gy * cellSize;
      ctx.fillRect(rx + 1, ry + Math.floor(cellSize / 2) - 1, Math.max(2, cellSize - 2), 2);
    }

    // Props overlay
    if (map.props && map.props.length > 0 && cellSize >= 5) {
      for (const p of map.props) {
        const sprite = getPropSprite(p.kind);
        ctx.drawImage(sprite, ox + p.gx * cellSize, oy + p.gy * cellSize, cellSize, cellSize);
      }
    }

    // Spawn markers
    const spawns =
      map.customSpawns && map.customSpawns.length === 4
        ? map.customSpawns
        : [
            { x: 1, y: 1 },
            { x: map.width - 2, y: 1 },
            { x: 1, y: map.height - 2 },
            { x: map.width - 2, y: map.height - 2 },
          ];
    const spawnColors = ['#38bdf8', '#fb7185', '#34d399', '#fbbf24'];
    spawns.forEach((sp, idx) => {
      ctx.fillStyle = spawnColors[idx % spawnColors.length];
      ctx.fillRect(
        ox + sp.x * cellSize + 1,
        oy + sp.y * cellSize + 1,
        Math.max(2, cellSize - 2),
        Math.max(2, cellSize - 2)
      );
    });
  }, [map, width, height]);

  return (
    <canvas
      ref={canvasRef}
      width={width}
      height={height}
      className={`rounded-lg border border-slate-700/80 bg-[#070b14] ${className}`}
      aria-label={`Vista previa de ${map.name}`}
    />
  );
};
