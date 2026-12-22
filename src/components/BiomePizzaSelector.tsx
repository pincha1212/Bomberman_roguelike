import React, { useEffect, useMemo, useState } from 'react';
import { getBiomeSpritePreviewDataUrl, getBoardSpriteVersion } from '../engine/boardSprites';
import { GAME_MODE_DEFS } from '../game/modes';
import { WORLD_BIOMES } from '../game/powerups';
import { GameModeId, WallThemeId } from '../game/types';

interface BiomePizzaSelectorProps {
  selectedMode: GameModeId;
  initialWorldIndex?: number;
  onConfirmWorld: (worldIndex: number) => void;
  onBack: () => void;
}

const WHEEL_SIZE = 400;
const CX = WHEEL_SIZE / 2;
const CY = WHEEL_SIZE / 2;
const OUTER_R = 186;
const INNER_R = 56;
const SLICE_COUNT = WORLD_BIOMES.length;
const SLICE_ANGLE_DEG = 360 / SLICE_COUNT;
const START_ANGLE_OFFSET_DEG = -90 - SLICE_ANGLE_DEG / 2; // Center World 1 at 12 o'clock

function polarToCartesian(cx: number, cy: number, radius: number, angleDeg: number): { x: number; y: number } {
  const rad = (angleDeg * Math.PI) / 180;
  return {
    x: cx + Math.cos(rad) * radius,
    y: cy + Math.sin(rad) * radius,
  };
}

function buildPizzaSlicePath(index: number, outerR: number, innerR: number): string {
  const startDeg = START_ANGLE_OFFSET_DEG + index * SLICE_ANGLE_DEG;
  const endDeg = startDeg + SLICE_ANGLE_DEG;
  const p1 = polarToCartesian(CX, CY, outerR, startDeg);
  const p2 = polarToCartesian(CX, CY, outerR, endDeg);
  const p3 = polarToCartesian(CX, CY, innerR, endDeg);
  const p4 = polarToCartesian(CX, CY, innerR, startDeg);
  return [
    `M ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`,
    `A ${outerR} ${outerR} 0 0 1 ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`,
    `L ${p3.x.toFixed(2)} ${p3.y.toFixed(2)}`,
    `A ${innerR} ${innerR} 0 0 0 ${p4.x.toFixed(2)} ${p4.y.toFixed(2)}`,
    'Z',
  ].join(' ');
}

export const BiomePizzaSelector: React.FC<BiomePizzaSelectorProps> = ({
  selectedMode,
  initialWorldIndex = 1,
  onConfirmWorld,
  onBack,
}) => {
  const [selectedWorldIndex, setSelectedWorldIndex] = useState<number>(initialWorldIndex);
  const [spriteRev, setSpriteRev] = useState<number>(() => getBoardSpriteVersion());

  useEffect(() => {
    const timer = window.setInterval(() => {
      const next = getBoardSpriteVersion();
      setSpriteRev((prev) => (prev !== next ? next : prev));
    }, 140);
    const stopTimer = window.setTimeout(() => window.clearInterval(timer), 2400);
    return () => {
      window.clearInterval(timer);
      window.clearTimeout(stopTimer);
    };
  }, []);

  const previewMap = useMemo(() => {
    const map: Partial<Record<WallThemeId, string>> = {};
    for (const biome of WORLD_BIOMES) {
      const url = getBiomeSpritePreviewDataUrl(biome.wallTheme);
      if (url) map[biome.wallTheme] = url;
    }
    return map;
  }, [spriteRev]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'ArrowRight' || e.code === 'ArrowDown' || e.code === 'KeyD') {
        e.preventDefault();
        setSelectedWorldIndex((prev) => (prev % SLICE_COUNT) + 1);
      } else if (e.code === 'ArrowLeft' || e.code === 'ArrowUp' || e.code === 'KeyA') {
        e.preventDefault();
        setSelectedWorldIndex((prev) => ((prev - 2 + SLICE_COUNT) % SLICE_COUNT) + 1);
      } else if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        onConfirmWorld(selectedWorldIndex);
      } else if (e.code === 'Escape') {
        e.preventDefault();
        onBack();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [selectedWorldIndex, onConfirmWorld, onBack]);

  const activeBiome = WORLD_BIOMES.find((b) => b.worldIndex === selectedWorldIndex) ?? WORLD_BIOMES[0];
  const startingLevel = (activeBiome.worldIndex - 1) * 4 + 1;
  const modeDef = GAME_MODE_DEFS[selectedMode];

  return (
    <div
      data-biome-pizza="true"
      className="fixed inset-0 z-30 flex items-center justify-center p-2 sm:p-5 bg-[#070a14]/78 overflow-y-auto"
      role="dialog"
      aria-label="Selector circular de biomas"
    >
      <div className="w-full max-w-[540px] my-auto rounded-2xl bg-[#12182b] border-2 border-[#f59e0b]/70 shadow-[0_24px_60px_rgba(0,0,0,0.9),0_8px_0_#070a14] p-3.5 sm:p-5 flex flex-col gap-3 text-slate-100">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#253152]">
          <div className="min-w-0">
            <div className="font-mono-tabular text-[10px] tracking-widest uppercase font-bold" style={{ color: modeDef.accentColor }}>
              {modeDef.name} · 7 Biomas Desbloqueados
            </div>
            <h2 className="font-display text-sm sm:text-base text-amber-300 tracking-wide">
              ELIGE TU BIOMA
            </h2>
          </div>
          <button
            type="button"
            onClick={onBack}
            className="px-3 py-1.5 rounded-lg bg-[#1b243d] hover:bg-[#253154] border border-[#32436e] font-mono-tabular text-[11px] font-bold text-slate-200 transition cursor-pointer shrink-0"
          >
            ← VOLVER
          </button>
        </div>

        {/* Circular Pizza Biome Wheel */}
        <div className="relative mx-auto w-[308px] h-[308px] sm:w-[366px] sm:h-[366px] select-none">
          <svg
            viewBox={`0 0 ${WHEEL_SIZE} ${WHEEL_SIZE}`}
            className="w-full h-full drop-shadow-[0_12px_28px_rgba(0,0,0,0.75)]"
            role="radiogroup"
            aria-label="Rebanadas de bioma"
          >
            <defs>
              {WORLD_BIOMES.map((biome, idx) => (
                <clipPath key={`clip-${biome.wallTheme}`} id={`pizza-slice-clip-${biome.wallTheme}`}>
                  <path d={buildPizzaSlicePath(idx, OUTER_R - 3, INNER_R + 2)} />
                </clipPath>
              ))}
              <radialGradient id="pizza-rim-grad" cx="50%" cy="50%" r="50%">
                <stop offset="84%" stopColor="#1e293b" />
                <stop offset="94%" stopColor="#92400e" />
                <stop offset="100%" stopColor="#0b1020" />
              </radialGradient>
            </defs>

            {/* Outer dark arcade bezel + crust ring */}
            <circle cx={CX} cy={CY} r={OUTER_R + 10} fill="#0b1020" />
            <circle cx={CX} cy={CY} r={OUTER_R + 6} fill="url(#pizza-rim-grad)" stroke="#334155" strokeWidth="2" />

            {/* 7 Biome Pizza Slices */}
            {WORLD_BIOMES.map((biome, idx) => {
              const isSelected = biome.worldIndex === selectedWorldIndex;
              const midDeg = START_ANGLE_OFFSET_DEG + (idx + 0.5) * SLICE_ANGLE_DEG;
              const spriteCenter = polarToCartesian(CX, CY, 121, midDeg);
              const labelPos = polarToCartesian(CX, CY, 152, midDeg);
              const slicePath = buildPizzaSlicePath(idx, OUTER_R, INNER_R);
              const spriteUrl = previewMap[biome.wallTheme];
              const popOffset = isSelected ? polarToCartesian(0, 0, 5, midDeg) : { x: 0, y: 0 };

              return (
                <g
                  key={biome.wallTheme}
                  role="radio"
                  tabIndex={0}
                  aria-checked={isSelected}
                  aria-label={`Mundo ${biome.worldIndex}: ${biome.name} (Nivel ${(biome.worldIndex - 1) * 4 + 1})`}
                  data-biome={biome.wallTheme}
                  data-world-index={biome.worldIndex}
                  transform={`translate(${popOffset.x.toFixed(2)}, ${popOffset.y.toFixed(2)})`}
                  onClick={() => setSelectedWorldIndex(biome.worldIndex)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelectedWorldIndex(biome.worldIndex);
                    }
                  }}
                  className="cursor-pointer outline-none"
                >
                  {/* Slice background fallback */}
                  <path d={slicePath} fill={biome.backdropColor} />

                  {/* Authentic Live Biome Board Diorama Sprite clipped to this pizza wedge */}
                  {spriteUrl && (
                    <g clipPath={`url(#pizza-slice-clip-${biome.wallTheme})`}>
                      <image
                        href={spriteUrl}
                        x={spriteCenter.x - 74}
                        y={spriteCenter.y - 74}
                        width={148}
                        height={148}
                        preserveAspectRatio="xMidYMid slice"
                        style={{ imageRendering: 'pixelated' }}
                      />
                      <path
                        d={slicePath}
                        fill={isSelected ? 'rgba(255,255,255,0.04)' : 'rgba(7,10,20,0.28)'}
                      />
                    </g>
                  )}

                  {/* Slice border */}
                  <path
                    d={slicePath}
                    fill="none"
                    stroke={isSelected ? biome.accentColor : '#0b1020'}
                    strokeWidth={isSelected ? 4.5 : 3}
                    strokeLinejoin="round"
                  />

                  {/* Compact Slice Tag Badge */}
                  <g transform={`translate(${labelPos.x.toFixed(1)}, ${labelPos.y.toFixed(1)})`}>
                    <rect
                      x={-29}
                      y={-10}
                      width={58}
                      height={20}
                      rx={6}
                      fill="#0b1020"
                      fillOpacity={0.88}
                      stroke={isSelected ? biome.accentColor : '#334155'}
                      strokeWidth={isSelected ? 1.8 : 1}
                    />
                    <text
                      x={0}
                      y={3.5}
                      textAnchor="middle"
                      fontSize="8.5"
                      fontWeight="800"
                      fontFamily="monospace"
                      fill={isSelected ? biome.accentColor : '#e2e8f0'}
                    >
                      {biome.shortLabel.slice(0, 7)}
                    </text>
                  </g>
                </g>
              );
            })}
          </svg>

          {/* Center Pizza Hub Quick-Play Button */}
          <button
            type="button"
            onClick={() => onConfirmWorld(selectedWorldIndex)}
            title={`Entrar a ${activeBiome.name} (Nivel ${startingLevel})`}
            className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[84px] h-[84px] sm:w-[96px] sm:h-[96px] rounded-full bg-[#0b1020] border-[3px] flex flex-col items-center justify-center shadow-[0_6px_18px_rgba(0,0,0,0.85)] transition active:scale-95 cursor-pointer"
            style={{ borderColor: activeBiome.accentColor }}
          >
            <span className="font-mono-tabular text-[9px] font-bold tracking-widest text-slate-300">
              MUNDO 0{activeBiome.worldIndex}
            </span>
            <span className="font-display text-[11px] sm:text-xs font-extrabold leading-tight" style={{ color: activeBiome.accentColor }}>
              JUGAR
            </span>
            <span className="font-mono-tabular text-[9px] font-bold text-amber-200">
              NV.{String(startingLevel).padStart(2, '0')}
            </span>
          </button>
        </div>

        {/* Selected Biome Detail Card */}
        <div
          className="rounded-xl bg-[#0b101d] border px-3 py-2.5 flex flex-col gap-1"
          style={{ borderColor: `${activeBiome.accentColor}77` }}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="font-display text-xs tracking-wide truncate" style={{ color: activeBiome.accentColor }}>
              MUNDO 0{activeBiome.worldIndex} · {activeBiome.name.toUpperCase()}
            </div>
            <span className="font-mono-tabular text-[10px] font-bold px-2 py-0.5 rounded bg-slate-900 border border-slate-700 text-amber-300 shrink-0">
              NIVEL {String(startingLevel).padStart(2, '0')}
            </span>
          </div>
          <div className="text-[11px] text-slate-300 leading-snug">
            <strong className="text-rose-300">Jefe: {activeBiome.bossName}</strong> — {activeBiome.bossDesc}
          </div>
        </div>

        {/* Confirm CTA */}
        <button
          type="button"
          data-start="true"
          onClick={() => onConfirmWorld(selectedWorldIndex)}
          className="w-full py-3 px-4 rounded-xl text-[#12182b] font-display text-xs tracking-wider shadow-[0_5px_0_#0f172a] active:translate-y-0.5 transition cursor-pointer"
          style={{ backgroundColor: activeBiome.accentColor }}
        >
          EMPEZAR EN {activeBiome.shortLabel} (NIVEL {String(startingLevel).padStart(2, '0')})
        </button>
      </div>
    </div>
  );
};
