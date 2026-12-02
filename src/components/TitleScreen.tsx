import React, { useState } from 'react';
import { User as FirebaseUser } from 'firebase/auth';
import { QualityLevel } from '../game/types';
import { AuthBar } from './AuthBar';
import { FullscreenIcon, TitleEmblem, TrophyIcon } from './GameIcons';
import { LeaderboardView } from './LeaderboardView';

interface TitleScreenProps {
  currentUser: FirebaseUser | null;
  quality: QualityLevel;
  hasSavedGame: boolean;
  isFullscreen: boolean;
  onSelectQuality: (q: QualityLevel) => void;
  onStartGame: () => void;
  onResumeSavedGame: () => void;
  onToggleFullscreen: () => void;
}

const QUALITY_OPTIONS: Array<{ id: QualityLevel; label: string; hint: string }> = [
  { id: 'low', label: 'AHORRO', hint: 'Máximo FPS' },
  { id: 'medium', label: 'BALANCE', hint: 'Recomendado' },
  { id: 'high', label: 'ÉPICO', hint: 'Luz + clima' },
];

export const TitleScreen: React.FC<TitleScreenProps> = ({
  currentUser,
  quality,
  hasSavedGame,
  isFullscreen,
  onSelectQuality,
  onStartGame,
  onResumeSavedGame,
  onToggleFullscreen,
}) => {
  const [activeTab, setActiveTab] = useState<'play' | 'leaderboard'>('play');

  return (
    <div
      className="fixed inset-0 z-20 flex items-center justify-center sm:justify-start p-3 sm:p-8 bg-[#070a14]/38 overflow-y-auto"
      role="dialog"
      aria-label="Menú principal"
    >
      <div className="w-full max-w-[430px] my-auto rounded-2xl bg-[#12182b]/95 border-2 border-[#f59e0b]/65 shadow-[0_24px_60px_rgba(0,0,0,0.85),0_8px_0_#070a14] p-4 sm:p-5 flex flex-col gap-3.5 text-slate-100">
        {/* Classic Arcade Title Crest */}
        <div className="flex items-center justify-between gap-3 pb-2 border-b border-[#253152]">
          <div className="flex items-center gap-3 min-w-0">
            <TitleEmblem className="w-14 h-14 shrink-0" />
            <div className="min-w-0">
              <h1 className="font-display text-sm sm:text-base tracking-wide text-amber-300 leading-snug drop-shadow-[0_2px_0_#15192b]">
                BOMBERMAN
              </h1>
              <p className="font-mono-tabular text-[11px] uppercase tracking-[0.2em] text-rose-300 font-bold mt-0.5">
                ARCADE 2D
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onToggleFullscreen}
            title={isFullscreen ? 'Salir de pantalla completa' : 'Pantalla completa'}
            aria-label={isFullscreen ? 'Salir de pantalla completa' : 'Activar pantalla completa'}
            className="w-9 h-9 rounded-lg bg-[#1b243d] hover:bg-[#253154] border border-[#32436e] text-slate-200 flex items-center justify-center transition cursor-pointer shrink-0"
          >
            <FullscreenIcon active={isFullscreen} className="w-4 h-4" />
          </button>
        </div>

        {/* Auth Strip */}
        <AuthBar currentUser={currentUser} />

        {/* Tabs */}
        <div
          className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#0b101d] border border-[#243150]"
          role="tablist"
          aria-label="Secciones del menú"
          onKeyDown={(event) => {
            if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
            event.preventDefault();
            const nextTab =
              event.key === 'Home'
                ? 'play'
                : event.key === 'End'
                  ? 'leaderboard'
                  : activeTab === 'play'
                    ? 'leaderboard'
                    : 'play';
            setActiveTab(nextTab);
            document.getElementById(nextTab === 'play' ? 'tab-play' : 'tab-leaderboard')?.focus();
          }}
        >
          <button
            id="tab-play"
            type="button"
            role="tab"
            aria-selected={activeTab === 'play'}
            aria-controls="menu-tab-panel"
            tabIndex={activeTab === 'play' ? 0 : -1}
            onClick={() => setActiveTab('play')}
            className={`py-2 rounded-lg text-xs font-bold tracking-wider transition cursor-pointer ${
              activeTab === 'play'
                ? 'bg-amber-500/20 text-amber-200 border border-amber-400/50'
                : 'text-slate-400 hover:text-slate-200 border border-transparent'
            }`}
          >
            JUGAR
          </button>
          <button
            id="tab-leaderboard"
            type="button"
            role="tab"
            aria-selected={activeTab === 'leaderboard'}
            aria-controls="menu-tab-panel"
            tabIndex={activeTab === 'leaderboard' ? 0 : -1}
            onClick={() => setActiveTab('leaderboard')}
            className={`py-2 rounded-lg text-xs font-bold tracking-wider flex items-center justify-center gap-1.5 transition cursor-pointer ${
              activeTab === 'leaderboard'
                ? 'bg-rose-500/20 text-rose-200 border border-rose-400/50'
                : 'text-slate-400 hover:text-slate-200 border border-transparent'
            }`}
          >
            <TrophyIcon className="w-3.5 h-3.5" />
            <span>RANKING</span>
          </button>
        </div>

        {/* Active Panel */}
        {activeTab === 'leaderboard' ? (
          <div id="menu-tab-panel" role="tabpanel" aria-labelledby="tab-leaderboard">
            <LeaderboardView currentUser={currentUser} />
          </div>
        ) : (
          <div id="menu-tab-panel" role="tabpanel" aria-labelledby="tab-play" className="flex flex-col gap-3">
            {/* Concise 3-beat arcade loop */}
            <div className="grid grid-cols-3 gap-2 text-left">
              <div className="p-2.5 rounded-xl bg-[#0b101d] border border-[#243150]">
                <div className="font-mono-tabular text-[10px] font-bold text-amber-400">01 EXPLORÁ</div>
                <div className="text-[11px] text-slate-300 mt-0.5 leading-snug">Abrí rutas con bombas</div>
              </div>
              <div className="p-2.5 rounded-xl bg-[#0b101d] border border-[#243150]">
                <div className="font-mono-tabular text-[10px] font-bold text-sky-400">02 POTENCIÁ</div>
                <div className="text-[11px] text-slate-300 mt-0.5 leading-snug">Poderes y bestias x3</div>
              </div>
              <div className="p-2.5 rounded-xl bg-[#0b101d] border border-[#243150]">
                <div className="font-mono-tabular text-[10px] font-bold text-rose-400">03 AVANZÁ</div>
                <div className="text-[11px] text-slate-300 mt-0.5 leading-snug">Niveles y jefes</div>
              </div>
            </div>

            {/* Quality Selector */}
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-semibold tracking-wider text-slate-400 uppercase">Calidad visual</span>
                <span className="font-mono-tabular text-amber-300">
                  {QUALITY_OPTIONS.find((q) => q.id === quality)?.label}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1.5" role="radiogroup" aria-label="Calidad gráfica">
                {QUALITY_OPTIONS.map((opt) => {
                  const selected = quality === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      data-quality-option={opt.id}
                      onClick={() => onSelectQuality(opt.id)}
                      className={`px-2 py-2 rounded-lg border text-center transition cursor-pointer ${
                        selected
                          ? 'bg-amber-500/20 border-amber-400 text-amber-100'
                          : 'bg-[#0b101d] border-[#243150] text-slate-400 hover:border-slate-600'
                      }`}
                    >
                      <div className="text-[11px] font-bold tracking-wide">{opt.label}</div>
                      <div className="text-[10px] opacity-80">{opt.hint}</div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Primary Actions */}
        <div className="flex flex-col gap-2 pt-0.5">
          {hasSavedGame && (
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onResumeSavedGame();
              }}
              className="w-full py-2.5 px-4 rounded-xl bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/55 text-sky-200 font-display text-[11px] tracking-wider transition cursor-pointer"
            >
              CONTINUAR PARTIDA
            </button>
          )}
          <button
            type="button"
            data-start="true"
            onClick={(e) => {
              e.currentTarget.blur();
              onStartGame();
            }}
            className="w-full py-3.5 px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#12182b] font-display text-xs tracking-wider shadow-[0_5px_0_#b45309] active:translate-y-0.5 active:shadow-[0_2px_0_#b45309] transition cursor-pointer"
          >
            EMPEZAR PARTIDA
          </button>
        </div>

        {/* Concise Flat Keybind Strip */}
        <div
          className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[11px] text-slate-400 pt-2 border-t border-[#243150]"
          aria-label="Controles: WASD o flechas para mover, Espacio para bomba, Shift o X para dash o salto con bestia, C para cámara"
        >
          <span>
            <strong className="text-slate-200 font-mono-tabular">WASD</strong> Mover
          </span>
          <span>
            <strong className="text-slate-200 font-mono-tabular">ESPACIO</strong> Bomba
          </span>
          <span>
            <strong className="text-slate-200 font-mono-tabular">SHIFT</strong> Dash / Salto
          </span>
          <span>
            <strong className="text-slate-200 font-mono-tabular">C</strong> Cámara
          </span>
        </div>
      </div>
    </div>
  );
};
