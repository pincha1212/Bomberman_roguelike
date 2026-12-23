import React, { useState } from 'react';
import {
  createDefaultCustomMap, isCustomMapPlayable, loadSavedCustomMap, saveCustomMap,
  type CustomMapData, type TileRotation,
} from '../game/mapEditor';
import { TileType } from '../game/types';

interface MapEditorProps { onBack: () => void; onPlay: (map: CustomMapData) => void; }

const PALETTE: Array<{ tile: TileType; label: string; description: string }> = [
  { tile: TileType.EMPTY, label: 'Suelo', description: 'Casilla libre' },
  { tile: TileType.WALL, label: 'Muro', description: 'Sólido e indestructible' },
  { tile: TileType.BLOCK, label: 'Bloque', description: 'Rompible' },
];
const ROTATIONS: Array<{ value: TileRotation; label: string; symbol: string }> = [
  { value: 0, label: 'Norte', symbol: '↑' },
  { value: 1, label: 'Este', symbol: '→' },
  { value: 2, label: 'Sur', symbol: '↓' },
  { value: 3, label: 'Oeste', symbol: '←' },
];

function tileStyle(tile: TileType): React.CSSProperties {
  if (tile === TileType.WALL) return { background: 'linear-gradient(145deg, #64748b, #334155 48%, #1e293b)', borderColor: '#94a3b8' };
  if (tile === TileType.BLOCK) return { background: 'linear-gradient(145deg, #fbbf24, #b45309 58%, #78350f)', borderColor: '#fcd34d' };
  return { background: 'linear-gradient(145deg, #25334a, #111827)', borderColor: '#334155' };
}

export const MapEditor: React.FC<MapEditorProps> = ({ onBack, onPlay }) => {
  const [map, setMap] = useState<CustomMapData>(() => loadSavedCustomMap() ?? createDefaultCustomMap());
  const [selectedTile, setSelectedTile] = useState<TileType>(TileType.BLOCK);
  const [selectedRotation, setSelectedRotation] = useState<TileRotation>(0);
  const [toolMode, setToolMode] = useState<'paint' | 'rotate'>('paint');
  const [saveStatus, setSaveStatus] = useState('Los cambios se guardan en este navegador.');

  const persist = (nextMap: CustomMapData) => {
    setMap(nextMap);
    setSaveStatus(saveCustomMap(nextMap)
      ? 'Guardado automáticamente en este navegador.'
      : 'No se pudo guardar. Revisá el almacenamiento del navegador.');
  };

  const editCell = (x: number, y: number) => {
    const nextTiles = map.tiles.map((row) => [...row]);
    const nextRotations = map.rotations.map((row) => [...row]);
    if (toolMode === 'rotate') {
      if (nextTiles[y][x] === TileType.EMPTY) return;
      nextRotations[y][x] = ((nextRotations[y][x] + 1) % 4) as TileRotation;
    } else {
      const protectedSpawn = (x === 1 && y === 1) || (x === 2 && y === 1) || (x === 1 && y === 2);
      if (protectedSpawn && selectedTile !== TileType.EMPTY) {
        setSaveStatus('La salida y el pasillo inicial deben quedar libres.');
        return;
      }
      nextTiles[y][x] = selectedTile;
      nextRotations[y][x] = selectedTile === TileType.EMPTY ? 0 : selectedRotation;
    }
    persist({ ...map, tiles: nextTiles, rotations: nextRotations });
  };

  const save = () => setSaveStatus(saveCustomMap(map)
    ? 'Mapa guardado. Seguirá disponible al volver a abrir el juego.'
    : 'No se pudo guardar el mapa en este navegador.');

  const play = () => {
    if (!isCustomMapPlayable(map)) {
      setSaveStatus('No se puede probar: dejá libre la salida superior izquierda y su pasillo.');
      return;
    }
    if (!saveCustomMap(map)) {
      setSaveStatus('No se pudo guardar el mapa. No se inició la partida.');
      return;
    }
    onPlay(map);
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-[#070a14]/95 p-2 sm:p-4 overflow-y-auto">
      <section className="w-full max-w-[1120px] max-h-[96vh] overflow-auto rounded-2xl border border-sky-400/40 bg-[#10182a] p-3 sm:p-5 text-slate-100 shadow-2xl">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-700 pb-3">
          <div>
            <p className="text-[10px] uppercase tracking-[0.22em] text-sky-300">Herramienta de creación</p>
            <h1 className="text-lg sm:text-xl font-black tracking-wide">EDITOR DE MAPAS</h1>
            <p className="text-xs text-slate-400">Tablero principal · 30 × 26 casillas</p>
          </div>
          <button type="button" onClick={onBack} className="rounded-lg border border-slate-600 bg-slate-800 px-3 py-2 text-xs font-bold hover:bg-slate-700">VOLVER</button>
        </header>

        <div className="mt-3 grid grid-cols-1 gap-3 lg:grid-cols-[260px_minmax(0,1fr)]">
          <aside className="flex flex-col gap-3">
            <label className="flex flex-col gap-1 text-xs font-semibold text-slate-300">
              Nombre del mapa
              <input value={map.name} maxLength={32} onChange={(e) => persist({ ...map, name: e.target.value.slice(0, 32) })}
                className="rounded-lg border border-slate-600 bg-[#080f1d] px-3 py-2 text-sm text-white outline-none focus:border-sky-400" />
            </label>

            <div className="rounded-xl border border-slate-700 bg-[#0b1220] p-3">
              <h2 className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-300">Bloques disponibles</h2>
              <div className="grid grid-cols-3 gap-2">
                {PALETTE.map((entry) => (
                  <button key={entry.tile} type="button" onClick={() => { setSelectedTile(entry.tile); setToolMode('paint'); }}
                    aria-pressed={selectedTile === entry.tile && toolMode === 'paint'} title={entry.description}
                    className={`rounded-lg border p-2 text-center transition ${selectedTile === entry.tile && toolMode === 'paint' ? 'border-sky-300 bg-sky-500/15 text-sky-100' : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-500'}`}>
                    <span className="mx-auto mb-1 block h-7 w-7 rounded-md border" style={tileStyle(entry.tile)} />
                    <span className="text-[10px] font-bold">{entry.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="rounded-xl border border-slate-700 bg-[#0b1220] p-3">
              <h2 className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-300">Orientación del bloque</h2>
              <div className="grid grid-cols-4 gap-1.5">
                {ROTATIONS.map((item) => (
                  <button key={item.value} type="button" onClick={() => { setSelectedRotation(item.value); setToolMode('paint'); }}
                    aria-label={item.label} aria-pressed={selectedRotation === item.value}
                    className={`rounded-lg border py-2 text-lg font-bold transition ${selectedRotation === item.value && toolMode === 'paint' ? 'border-sky-300 bg-sky-500/20 text-sky-100' : 'border-slate-700 bg-slate-900 text-slate-400'}`}>
                    {item.symbol}
                  </button>
                ))}
              </div>
              <p className="mt-2 text-[10px] text-slate-500">Cuatro orientaciones separadas por 90°. Se guardan con cada casilla.</p>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={() => setToolMode('paint')} aria-pressed={toolMode === 'paint'}
                className={`rounded-lg border px-2 py-2 text-[11px] font-bold ${toolMode === 'paint' ? 'border-sky-300 bg-sky-500/15 text-sky-100' : 'border-slate-700 bg-slate-900 text-slate-400'}`}>COLOCAR</button>
              <button type="button" onClick={() => setToolMode('rotate')} aria-pressed={toolMode === 'rotate'}
                className={`rounded-lg border px-2 py-2 text-[11px] font-bold ${toolMode === 'rotate' ? 'border-amber-300 bg-amber-500/15 text-amber-100' : 'border-slate-700 bg-slate-900 text-slate-400'}`}>GIRAR EXISTENTE</button>
            </div>

            <div className="flex flex-col gap-2 border-t border-slate-700 pt-3">
              <button type="button" onClick={save} className="rounded-lg border border-emerald-400/60 bg-emerald-500/15 px-3 py-2.5 text-xs font-black text-emerald-200 hover:bg-emerald-500/25">GUARDAR MAPA</button>
              <button type="button" onClick={play} disabled={!isCustomMapPlayable(map)}
                className="rounded-lg bg-sky-400 px-3 py-3 text-xs font-black text-slate-950 hover:bg-sky-300 disabled:cursor-not-allowed disabled:opacity-40">PROBAR MAPA</button>
              <button type="button" onClick={() => persist(createDefaultCustomMap())}
                className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-[10px] font-bold text-slate-400 hover:text-white">RESTABLECER PLANTILLA</button>
            </div>
            <p className="text-[10px] leading-relaxed text-slate-400" aria-live="polite">{saveStatus}</p>
            <p className="text-[10px] leading-relaxed text-slate-500">La salida J1 y su pasillo están protegidos. Esta versión edita el tablero principal; los elementos dinámicos del nivel siguen bajo control del motor.</p>
          </aside>

          <div className="min-w-0">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-300">Vista del tablero</h2>
              <span className="text-[10px] text-slate-500">Clic: colocar · Girar existente: clic sobre un bloque</span>
            </div>
            <div className="overflow-auto rounded-xl border border-slate-700 bg-[#070d18] p-2">
              <div role="grid" aria-label="Tablero editable de 30 columnas por 26 filas"
                className="grid min-w-[600px] gap-[2px] touch-pan-x touch-pan-y"
                style={{ gridTemplateColumns: `repeat(${map.width}, minmax(0, 1fr))` }}>
                {map.tiles.map((row, y) => row.map((tile, x) => {
                  const rotation = map.rotations[y][x];
                  const isSpawn = x === 1 && y === 1;
                  const label = tile === TileType.WALL ? 'Muro' : tile === TileType.BLOCK ? 'Bloque rompible' : 'Suelo';
                  return (
                    <button key={`${x}-${y}`} type="button" role="gridcell" onClick={() => editCell(x, y)}
                      aria-label={`Fila ${y + 1}, columna ${x + 1}: ${label}, orientación ${rotation * 90} grados${isSpawn ? ', salida J1' : ''}`}
                      title={`${label} · ${rotation * 90}°`} className="relative aspect-square min-w-0 overflow-hidden rounded-[2px] border p-0"
                      style={tileStyle(tile)}>
                      {tile !== TileType.EMPTY && <span className="absolute inset-0 flex items-center justify-center text-[8px] font-black text-white/90 drop-shadow" aria-hidden="true">{ROTATIONS[rotation].symbol}</span>}
                      {isSpawn && <span className="absolute inset-0 flex items-center justify-center bg-sky-400/25 text-[7px] font-black text-white" aria-hidden="true">J1</span>}
                    </button>
                  );
                }))}
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
