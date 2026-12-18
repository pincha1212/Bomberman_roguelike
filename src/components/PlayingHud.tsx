import React, { useRef } from 'react';
import { ToastNotice } from '../engine/GameSimulation';
import { MOUNT_DEFS, getWorldBiomeForLevel } from '../game/powerups';
import { HudSnapshot } from '../game/types';
import {
  BoltIcon,
  BombIcon,
  BomberFaceIcon,
  BootIcon,
  FlameIcon,
  FullscreenIcon,
  GrabIcon,
  HeartIcon,
  InfoIcon,
  MountIcon,
  PauseIcon,
  PowerupSpriteIcon,
  ShieldIcon,
  SoundIcon,
  SpeedIcon,
  ThrowIcon,
} from './GameIcons';

interface ArcadeScoreboardBarProps {
  hud: HudSnapshot;
  isMuted: boolean;
  isInfoOpen: boolean;
  isFullscreen: boolean;
  onToggleCamera: () => void;
  onToggleMute: () => void;
  onToggleInfo: () => void;
  onPause: () => void;
  onToggleFullscreen: () => void;
}

export const ArcadeScoreboardBar: React.FC<ArcadeScoreboardBarProps> = ({
  hud,
  isMuted,
  isInfoOpen,
  isFullscreen,
  onToggleCamera,
  onToggleMute,
  onToggleInfo,
  onPause,
  onToggleFullscreen,
}) => {
  const timerUrgent = hud.collapseActive || hud.collapseSecondsLeft <= 15;
  const mountDef = hud.mount ? MOUNT_DEFS[hud.mount] : null;
  const bossHpPct = hud.boss ? Math.max(0, Math.min(100, (hud.boss.hp / hud.boss.maxHp) * 100)) : 0;
  const bossTrailPct = hud.boss
    ? Math.max(bossHpPct, Math.min(100, (hud.boss.trailingHp / hud.boss.maxHp) * 100))
    : 0;

  return (
    <header
      aria-label="Marcador de partida"
      className="fixed top-2.5 left-1/2 -translate-x-1/2 z-20 w-[calc(100vw-20px)] max-w-[920px] rounded-xl bg-[#11182c]/92 border-2 border-[#2b3b64] shadow-[0_8px_24px_rgba(0,0,0,0.65)] px-2.5 sm:px-3.5 py-1.5 sm:py-2 flex flex-col gap-1.5"
    >
      <div className="flex items-center justify-between gap-2 sm:gap-3">
        {/* Left: Bomber Face + Vitality + Score */}
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <BomberFaceIcon className="w-7 h-7 sm:w-8 sm:h-8 shrink-0" />
          <div className="flex flex-col gap-0.5 min-w-0">
            <div className="flex items-center gap-1">
              <div className="flex items-center gap-0.5" aria-label={`Vida ${hud.health} de ${hud.maxHealth}`}>
                {Array.from({ length: hud.maxHealth }, (_, idx) => (
                  <HeartIcon key={idx} filled={idx < hud.health} className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                ))}
              </div>
              {hud.hasShield && (
                <span className="inline-flex items-center" title="Escudo activo">
                  <ShieldIcon className="w-3.5 h-3.5" />
                </span>
              )}
              <div
                className="hidden xs:flex sm:flex items-center gap-1 ml-1"
                title={mountDef ? 'Energía de Salto (Shift / X)' : 'Energía de Dash (Shift / X)'}
              >
                <BoltIcon className="w-3 h-3" />
                <div className="w-8 sm:w-10 h-1.5 rounded-full bg-slate-900 overflow-hidden border border-slate-700">
                  <div
                    className={`h-full ${
                      hud.dashEnergy >= 100 ? (mountDef ? 'bg-emerald-400' : 'bg-sky-400') : 'bg-sky-600'
                    }`}
                    style={{ width: `${Math.round(hud.dashEnergy)}%` }}
                  />
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 sm:gap-2.5 font-mono-tabular text-[11px] sm:text-xs leading-none">
              <span className="font-bold text-amber-300" title="Puntaje">
                {Math.round(hud.score).toLocaleString()}
              </span>
              <span className="sm:hidden font-semibold" style={{ color: hud.biomeAccent }}>
                M{hud.worldIndex}·N{String(hud.level).padStart(2, '0')}
              </span>
              <span className={`sm:hidden font-semibold ${timerUrgent ? 'text-rose-400' : 'text-slate-300'}`}>
                {hud.collapseActive ? 'COLAPSO' : `${Math.round(hud.collapseSecondsLeft)}s`}
              </span>
            </div>
          </div>
        </div>

        {/* Center (Desktop): Progressive World, Level & Classic Arcade Clock */}
        <div className="hidden sm:flex flex-col items-center justify-center px-3 py-1 rounded-lg bg-[#0b101d] border border-[#243150] min-w-[198px]">
          <div className="text-[10px] font-bold tracking-wider uppercase text-slate-300 leading-none">
            <span style={{ color: hud.biomeAccent }}>
              MUNDO 0{hud.worldIndex} · {hud.worldShortLabel}
            </span>
            {' · '}
            NIVEL {String(hud.level).padStart(2, '0')}
            {hud.isBossStage ? <span className="text-rose-300"> · JEFE</span> : ''}
          </div>
          <div
            className={`font-pixel text-[11px] mt-1 leading-none ${
              timerUrgent ? 'text-rose-400' : 'text-amber-300'
            }`}
            title="Tiempo hasta colapso"
          >
            {hud.collapseActive ? 'COLAPSO' : `${Math.round(hud.collapseSecondsLeft)}s`}
          </div>
        </div>

        {/* Right: Loadout Stats + Mount Badge + Camera/Utility Controls */}
        <div className="flex items-center gap-1.5 shrink-0">
          <div className="hidden md:flex items-center gap-2 px-2.5 py-1 rounded-lg bg-[#0b101d] border border-[#243150] font-mono-tabular text-[11px] text-slate-200">
            <span className="inline-flex items-center gap-1 text-amber-300" title="Bombas disponibles">
              <BombIcon className="w-3.5 h-3.5" />
              {hud.bombsAvailable}/{hud.maxBombs}
            </span>
            <span className="inline-flex items-center gap-0.5 text-orange-300" title="Alcance de explosión">
              <FlameIcon className="w-3.5 h-3.5" />
              {hud.bombRange}
            </span>
            <span className="inline-flex items-center gap-0.5 text-emerald-300" title="Velocidad">
              <SpeedIcon className="w-3.5 h-3.5" />
              {hud.speed.toFixed(1)}
            </span>
          </div>

          {mountDef && (
            <div
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-[#0b101d] border font-mono-tabular text-[10px] font-bold"
              style={{ borderColor: `${mountDef.bodyColor}88`, color: mountDef.bodyColor }}
              title={mountDef.desc}
            >
              <MountIcon className="w-3.5 h-3.5" color={mountDef.bodyColor} />
              <span className="sm:hidden">BESTIA x3</span>
              <span className="hidden sm:inline">{mountDef.name.toUpperCase()} x3</span>
            </div>
          )}

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleCamera();
            }}
            aria-label={`Cámara ${hud.cameraMode === 'tactical' ? 'tablero completo' : 'zoom 2D'} [C]`}
            title="Alternar vista Tablero / Zoom 2D [C]"
            className="inline-flex items-center gap-1 px-2 h-8 rounded-lg bg-[#1b243d] hover:bg-[#253154] border border-[#32436e] font-mono-tabular text-[10px] font-bold text-sky-300 transition cursor-pointer"
          >
            <span className="sm:hidden">{hud.cameraMode === 'tactical' ? 'MAP' : '2D'}</span>
            <span className="hidden sm:inline">{hud.cameraMode === 'tactical' ? 'TABLERO' : 'ZOOM 2D'}</span>
            <span className="hidden sm:inline text-[9px] text-slate-400">[C]</span>
          </button>

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
            }}
            aria-label={isMuted ? 'Activar sonido (M)' : 'Silenciar sonido (M)'}
            title="Silenciar / Activar audio [M]"
            className="w-8 h-8 rounded-lg bg-[#1b243d] hover:bg-[#253154] border border-[#32436e] text-slate-200 flex items-center justify-center transition cursor-pointer"
          >
            <SoundIcon muted={isMuted} className="w-4 h-4" />
          </button>
          <button
            id="btn-toggle-game-info"
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleInfo();
            }}
            aria-expanded={isInfoOpen}
            aria-controls="game-info-panel"
            aria-label="Mostrar información del nivel y poderes [I]"
            title="Nivel y poderes [I]"
            className={`w-8 h-8 rounded-lg border flex items-center justify-center transition cursor-pointer ${
              isInfoOpen
                ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                : 'bg-[#1b243d] hover:bg-[#253154] border-[#32436e] text-slate-200'
            }`}
          >
            <InfoIcon className="w-4 h-4" />
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onPause();
            }}
            aria-label="Pausar partida [Esc / P]"
            title="Pausar [Esc / P]"
            className="w-8 h-8 rounded-lg bg-[#1b243d] hover:bg-[#253154] border border-[#32436e] text-slate-200 flex items-center justify-center transition cursor-pointer"
          >
            <PauseIcon className="w-4 h-4" />
          </button>
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleFullscreen();
            }}
            aria-label={isFullscreen ? 'Salir de pantalla completa' : 'Pantalla completa'}
            title="Pantalla completa"
            className="hidden sm:flex w-8 h-8 rounded-lg bg-[#1b243d] hover:bg-[#253154] border border-[#32436e] text-slate-200 items-center justify-center transition cursor-pointer"
          >
            <FullscreenIcon active={isFullscreen} className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Boss HP Strip integrated cleanly inside the Arcade Header */}
      {hud.boss && (
        <div className="flex items-center gap-2.5 bg-[#0b101d] border border-rose-500/45 rounded-lg px-2.5 py-1">
          <span className="text-[10px] font-bold text-rose-200 uppercase truncate shrink-0">
            {hud.boss.name} · F{hud.boss.phase}
          </span>
          <div className="flex-1 h-2 rounded-full bg-slate-900 border border-rose-950 relative overflow-hidden">
            <div className="absolute inset-y-0 left-0 bg-amber-300/75" style={{ width: `${bossTrailPct}%` }} />
            <div className="absolute inset-y-0 left-0 bg-rose-500" style={{ width: `${bossHpPct}%` }} />
          </div>
          <span className="font-mono-tabular text-[10px] font-bold text-rose-300 shrink-0">
            {Math.round(hud.boss.hp)}/{hud.boss.maxHp}
          </span>
        </div>
      )}
    </header>
  );
};

interface PlayingHudProps {
  hud: HudSnapshot;
  isInfoOpen: boolean;
  toast: ToastNotice | null;
  onToggleGodMode: () => void;
  onTouchVector: (x: number, y: number) => void;
  onTouchPrimary: () => void;
  onTouchDash: () => void;
}

export const PlayingHud: React.FC<PlayingHudProps> = ({
  hud,
  isInfoOpen,
  toast,
  onToggleGodMode,
  onTouchVector,
  onTouchPrimary,
  onTouchDash,
}) => {
  const gestureOrigin = useRef<{ x: number; y: number } | null>(null);
  const lastLeftTap = useRef<number>(0);
  const lastRightTap = useRef<number>(0);
  const mountDef = hud.mount ? MOUNT_DEFS[hud.mount] : null;
  const worldBiome = getWorldBiomeForLevel(hud.level);
  const activeSkills: string[] = [...hud.capabilities];
  if (hud.canKick && !activeSkills.includes('KICK')) {
    activeSkills.unshift('PATADA');
  }

  return (
    <>
      {/* Touch Gesture Zones (Mobile Playing Only) */}
      <div className="fixed inset-0 z-10 hidden [@media(hover:none)_and_(pointer:coarse)]:flex" aria-hidden="true">
        <div
          className="w-1/2 h-full touch-none"
          onTouchStart={(e) => {
            const now = Date.now();
            if (now - lastLeftTap.current < 260) {
              onTouchDash();
            }
            lastLeftTap.current = now;
            const touch = e.touches[0];
            if (touch) {
              gestureOrigin.current = { x: touch.clientX, y: touch.clientY };
            }
          }}
          onTouchMove={(e) => {
            const touch = e.touches[0];
            if (!touch || !gestureOrigin.current) return;
            const dx = touch.clientX - gestureOrigin.current.x;
            const dy = touch.clientY - gestureOrigin.current.y;
            const dist = Math.hypot(dx, dy);
            if (dist < 10) {
              onTouchVector(0, 0);
              return;
            }
            if (Math.abs(dx) >= Math.abs(dy)) {
              onTouchVector(dx > 0 ? 1 : -1, 0);
            } else {
              onTouchVector(0, dy > 0 ? 1 : -1);
            }
          }}
          onTouchEnd={() => {
            gestureOrigin.current = null;
            onTouchVector(0, 0);
          }}
          onTouchCancel={() => {
            gestureOrigin.current = null;
            onTouchVector(0, 0);
          }}
        />
        <div
          className="w-1/2 h-full touch-none"
          onTouchStart={() => {
            const now = Date.now();
            if (now - lastRightTap.current < 250) {
              onTouchDash();
            } else {
              onTouchPrimary();
            }
            lastRightTap.current = now;
          }}
        />
      </div>

      {/* Compact Active Capabilities & Mount Action Strip */}
      {(activeSkills.length > 0 || hud.carryingBomb || mountDef) && (
        <div className="fixed bottom-3 left-3 z-20 pointer-events-none flex items-center gap-2 px-2.5 py-1.5 rounded-lg bg-[#11182c]/92 border border-[#2b3b64] font-mono-tabular text-[10px] font-bold text-sky-300 shadow-lg">
          {hud.carryingBomb && (
            <span className="text-amber-300 inline-flex items-center gap-1">
              <ThrowIcon className="w-4 h-4 shrink-0" />
              {hud.capabilities.includes('THROW') ? 'LANZAR [ESPACIO]' : 'SOLTAR [ESPACIO]'}
            </span>
          )}
          {mountDef && (
            <span style={{ color: mountDef.bodyColor }}>
              SALTO [SHIFT]
            </span>
          )}
          {activeSkills.map((skill) => (
            <span key={skill} className="inline-flex items-center gap-1">
              {skill === 'KICK' || skill === 'PATADA' ? (
                <BootIcon className="w-4 h-4 shrink-0" />
              ) : skill === 'GRAB' || skill === 'AGARRE' ? (
                <GrabIcon className="w-4 h-4 shrink-0" />
              ) : skill === 'THROW' || skill === 'LANZAMIENTO' ? (
                <ThrowIcon className="w-4 h-4 shrink-0" />
              ) : null}
              {skill}
            </span>
          ))}
        </div>
      )}

      {/* Transient Bottom-Center Pickup Toast */}
      {toast && (
        <div className="fixed inset-x-0 bottom-12 z-20 pointer-events-none flex justify-center px-3">
          <div
            className="px-3.5 py-2 rounded-xl bg-[#11182c]/95 border-2 border-amber-400/55 shadow-xl flex items-center gap-2.5 max-w-[390px]"
            role="status"
            aria-live="polite"
          >
            {toast.powerupId ? (
              <PowerupSpriteIcon
                powerupId={toast.powerupId}
                className="w-7 h-7 shrink-0"
                fallback={
                  <span className="font-mono-tabular text-sm font-bold" style={{ color: toast.color }}>
                    {toast.icon}
                  </span>
                }
              />
            ) : (
              <span className="font-mono-tabular text-sm font-bold" style={{ color: toast.color }}>
                {toast.icon}
              </span>
            )}
            <div className="min-w-0">
              <div className="text-[11px] font-bold tracking-wide text-slate-100 truncate">{toast.name}</div>
              <div className="text-[10px] text-slate-300 truncate">{toast.desc}</div>
            </div>
          </div>
        </div>
      )}

      {/* Collapsible Level, Mount & Powerups Drawer */}
      {isInfoOpen && (
        <aside
          id="game-info-panel"
          aria-label="Información de la partida"
          className="fixed top-20 right-3 z-30 w-[268px] max-h-[calc(100dvh-96px)] overflow-y-auto rounded-xl bg-[#11172a] border-2 border-[#32436e] shadow-2xl p-3 flex flex-col gap-3 text-slate-100 pointer-events-auto"
        >
          <div className="border-b border-slate-800 pb-2">
            <div
              className="font-mono-tabular text-[10px] tracking-widest uppercase font-bold"
              style={{ color: hud.biomeAccent }}
            >
              MUNDO 0{hud.worldIndex} · {hud.worldName.toUpperCase()}
            </div>
            <div className="font-mono-tabular text-[10px] tracking-wider text-slate-300 mt-0.5 uppercase">
              NIVEL {String(hud.level).padStart(2, '0')}
              {hud.isBossStage ? ' · JEFE DEL MUNDO' : ''}
            </div>
            <p className="text-[11px] text-slate-300 mt-1 leading-snug">
              Eliminá a todos los enemigos para avanzar. En el nivel múltiplo de 4 te espera{' '}
              <strong className="text-rose-300">{worldBiome.bossName}</strong>: {worldBiome.bossDesc}
            </p>
            <p className="text-[10.5px] text-sky-300/90 mt-1 leading-snug">
              🌋 <strong className="text-sky-200">Géiseres:</strong> Al colocar o patear una bomba sobre un géiser, este se activa y la dispara por los aires a un suelo libre.
            </p>
          </div>

          <div className="flex flex-col gap-1.5">
            <div className="text-[10px] font-bold tracking-wider uppercase text-slate-400">
              Bestia montada
            </div>
            {mountDef ? (
              <div className="rounded-lg bg-[#0b101d] border border-slate-700 p-2 flex flex-col gap-1">
                <div className="text-xs font-bold" style={{ color: mountDef.bodyColor }}>
                  {mountDef.name} (Stats x3)
                </div>
                <p className="text-[11px] text-slate-300 leading-snug">
                  Bombas {hud.baseMaxBombs}→{hud.maxBombs} · Alcance {hud.baseBombRange}→{hud.bombRange} · Velocidad {hud.baseSpeed}→{hud.speed}
                </p>
                <p className="text-[10px] text-emerald-300">
                  Patea bombas al caminar y salta obstáculos con Shift / X.
                </p>
              </div>
            ) : (
              <div className="rounded-lg bg-[#0b101d] border border-slate-800 p-2 text-[11px] text-slate-400">
                Sin bestia · Buscá un huevo moteado dentro de los bloques para triplicar estadísticas, patear bombas y saltar.
              </div>
            )}
          </div>

          {activeSkills.length > 0 && (
            <div className="flex flex-col gap-1.5">
              <div className="text-[10px] font-bold tracking-wider uppercase text-slate-400">Capacidades activas</div>
              <div className="flex flex-wrap gap-1.5 text-[11px] font-mono-tabular text-sky-300">
                {activeSkills.map((skill) => (
                  <span
                    key={skill}
                    className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md bg-[#0b101d] border border-slate-700"
                  >
                    {skill === 'KICK' || skill === 'PATADA' ? (
                      <BootIcon className="w-4 h-4 shrink-0" />
                    ) : skill === 'GRAB' || skill === 'AGARRE' ? (
                      <GrabIcon className="w-4 h-4 shrink-0" />
                    ) : skill === 'THROW' || skill === 'LANZAMIENTO' ? (
                      <ThrowIcon className="w-4 h-4 shrink-0" />
                    ) : null}
                    <span>{skill}</span>
                  </span>
                ))}
              </div>
            </div>
          )}

          {import.meta.env.DEV && (
            <div className="pt-2 border-t border-slate-800 flex items-center justify-between gap-2">
              <div>
                <div className="text-[10px] font-bold uppercase text-emerald-400">DEV · God Mode</div>
                <div className="text-[10px] text-slate-400">Invulnerabilidad total</div>
              </div>
              <button
                type="button"
                aria-pressed={hud.godMode}
                onClick={onToggleGodMode}
                className={`px-2.5 py-1 rounded text-[10px] font-bold border transition cursor-pointer ${
                  hud.godMode
                    ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                    : 'bg-slate-900 border-slate-700 text-slate-400'
                }`}
              >
                {hud.godMode ? 'ON' : 'OFF'}
              </button>
            </div>
          )}
        </aside>
      )}
    </>
  );
};
