import React, { useEffect, useRef } from 'react';
import { ToastNotice } from '../engine/GameSimulation';
import { BOMB_VARIANT_ORDER, BOMB_VARIANTS, getBombAmmoCount } from '../game/bombs';
import { getCharacterDef } from '../game/characters';
import { PET_VARIANTS } from '../game/pets';
import { getWorldBiomeForLevel } from '../game/powerups';
import { getGameModeDef, getSuddenDeathSecondsLeft, getTeamDisplayMeta } from '../game/modes';
import { BombVariantId, HudSnapshot } from '../game/types';
import {
  BoltIcon,
  BombIcon,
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
  VisionIcon,
  CharacterAvatar,
} from './GameIcons';

const PET_STAGE_NAMES: Record<1 | 2 | 3, string> = {
  1: 'Cría',
  2: 'Adulta',
  3: 'Alfa',
};

const PET_ABILITY_SHORT: Record<string, string> = {
  amber: 'SALTO',
  crimson: 'ARIETE',
  cyan: 'PULSO',
  emerald: 'ZARPA',
};

interface ArcadeScoreboardBarProps {
  hud: HudSnapshot;
  isMuted: boolean;
  isInfoOpen: boolean;
  isFullscreen: boolean;
  onHeaderBottomChange?: (bottomPx: number) => void;
  onToggleCamera: () => void;
  onTogglePetStance?: () => void;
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
  onHeaderBottomChange,
  onToggleCamera,
  onTogglePetStance,
  onToggleMute,
  onToggleInfo,
  onPause,
  onToggleFullscreen,
}) => {
  const headerRef = useRef<HTMLElement | null>(null);
  const modeDef = getGameModeDef(hud.gameMode);

  useEffect(() => {
    const el = headerRef.current;
    if (!el || !onHeaderBottomChange) return;
    let raf = 0;
    const report = () => {
      const rect = el.getBoundingClientRect();
      onHeaderBottomChange(Math.ceil(rect.bottom));
    };
    report();
    const ro = new ResizeObserver(() => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(report);
    });
    ro.observe(el);
    window.addEventListener('resize', report);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener('resize', report);
    };
  }, [onHeaderBottomChange]);

  const timerUrgent = hud.collapseActive || hud.collapseSecondsLeft <= 15;
  const pet = hud.pet;
  const petHealthy = Boolean(pet && pet.status === 'healthy');
  const bossHpPct = hud.boss ? Math.max(0, Math.min(100, (hud.boss.hp / hud.boss.maxHp) * 100)) : 0;
  const bossTrailPct = hud.boss
    ? Math.max(bossHpPct, Math.min(100, (hud.boss.trailingHp / hud.boss.maxHp) * 100))
    : 0;
  const miniBossHpPct = hud.miniBoss
    ? Math.max(0, Math.min(100, (hud.miniBoss.hp / hud.miniBoss.maxHp) * 100))
    : 0;
  const miniBossTrailPct = hud.miniBoss
    ? Math.max(miniBossHpPct, Math.min(100, (hud.miniBoss.trailingHp / hud.miniBoss.maxHp) * 100))
    : 0;

  const matchSecLeft = Math.max(0, Math.ceil(hud.matchTimeLeftMs / 1000));
  const matchMin = Math.floor(matchSecLeft / 60);
  const matchSec = matchSecLeft % 60;
  const timeFormatted = `${matchMin}:${String(matchSec).padStart(2, '0')}`;

  return (
    <header
      ref={headerRef}
      aria-label="Marcador de partida"
      className="fixed top-2.5 left-1/2 -translate-x-1/2 z-20 w-[calc(100vw-20px)] max-w-[960px] rounded-xl bg-[#11182c]/94 border-2 border-[#2b3b64] shadow-[0_8px_24px_rgba(0,0,0,0.65)] px-2.5 sm:px-3.5 py-1.5 sm:py-2 flex flex-col gap-1.5"
    >
      <div className="flex items-center justify-between gap-2 sm:gap-3">
        {/* Left: Bomber Face + Vitality + Score */}
        <div className="flex items-center gap-2 sm:gap-3 min-w-0">
          <CharacterAvatar characterId={hud.characterId} className="w-8 h-8 sm:w-9 sm:h-9 shrink-0" />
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
                title={petHealthy && pet ? `${pet.abilityName} (Shift / X)` : 'Energía de Dash (Shift / X)'}
              >
                <BoltIcon className="w-3 h-3" />
                <div className="w-8 sm:w-10 h-1.5 rounded-full bg-slate-900 overflow-hidden border border-slate-700">
                  <div
                    className={`h-full ${
                      hud.dashEnergy >= 100 ? (petHealthy ? 'bg-emerald-400' : 'bg-sky-400') : 'bg-sky-600'
                    }`}
                    style={{ width: `${Math.round(hud.dashEnergy)}%` }}
                  />
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 sm:gap-2.5 font-mono-tabular text-[11px] sm:text-xs leading-none">
              <span className="font-bold text-amber-300" title="Puntaje">
                {Math.round(hud.score).toLocaleString()} PTS
              </span>
              <span className="font-semibold text-slate-300" style={{ color: modeDef.accentColor }}>
                {modeDef.shortLabel}
              </span>
            </div>
          </div>
        </div>

        {/* Center: Mode-Specific Clock / Wave / Team Score Banner */}
        <div className="flex flex-col items-center justify-center px-3 py-1 rounded-lg bg-[#0b101d] border border-[#243150] min-w-[200px]">
          {hud.gameMode === 'teams2v2' ? (
            <div className="flex items-center gap-2 font-mono-tabular text-[11px] font-bold leading-none">
              <span className="text-sky-400">AZUL {hud.teamScores.alpha} <span className="text-[9.5px] text-sky-300/80">♥{hud.teamLives.alpha}</span></span>
              <span className="text-amber-300 px-1">{timeFormatted}</span>
              <span className="text-rose-400"><span className="text-[9.5px] text-rose-300/80">♥{hud.teamLives.beta}</span> {hud.teamScores.beta} ROJO</span>
            </div>
          ) : hud.gameMode === 'survival' ? (
            <div className="text-[10px] font-bold tracking-wider uppercase text-purple-300 leading-none">
              OLEADA {hud.wave} · <span className="text-amber-300">MULT x{(1 + (hud.wave - 1) * 0.25).toFixed(2)}</span>
              {(hud.bestSurvivalWave ?? 0) > 0 && (
                <span className="text-emerald-300"> · RÉC O{hud.bestSurvivalWave}</span>
              )}
            </div>
          ) : hud.gameMode === 'ffa' ? (
            <div className="text-[10.5px] font-bold tracking-wider uppercase text-slate-300 leading-none">
              TIEMPO: <span className="text-amber-300 font-mono-tabular">{timeFormatted}</span>
            </div>
          ) : (
            <div className="text-[10px] font-bold tracking-wider uppercase text-slate-300 leading-none">
              <span style={{ color: hud.biomeAccent }}>
                MUNDO 0{hud.worldIndex} · {hud.worldShortLabel}
              </span>
              {' · '}
              NIVEL {String(hud.level).padStart(2, '0')}
              {hud.isBossStage ? <span className="text-rose-300"> · JEFE</span> : ''}
            </div>
          )}

          {(() => {
            const suddenDeathSec = getSuddenDeathSecondsLeft(hud.gameMode, hud.matchTimeLeftMs);
            if (hud.gameMode === 'survival') {
              const nextSec = Math.ceil(hud.waveCountdownMs / 1000);
              return (
                <div className="font-pixel text-[10px] mt-1 leading-none text-purple-300">
                  {nextSec > 0 ? `Siguiente oleada: ${nextSec}s` : 'Sin colapso · Oleada activa'}
                </div>
              );
            }
            if (suddenDeathSec !== null) {
              const urgent = hud.collapseActive || suddenDeathSec <= 10;
              return (
                <div className={`font-pixel text-[10px] mt-1 leading-none ${urgent ? 'text-rose-400' : 'text-slate-300'}`}>
                  {hud.collapseActive || suddenDeathSec <= 0 ? 'MUERTE SÚBITA' : `Muerte súbita: ${suddenDeathSec}s`}
                </div>
              );
            }
            return (
              <div
                className={`font-pixel text-[10.5px] mt-1 leading-none ${
                  timerUrgent ? 'text-rose-400' : 'text-slate-300'
                }`}
                title="Tiempo hasta colapso"
              >
                {hud.collapseActive ? 'COLAPSO ACTIVO' : `Colapso: ${Math.round(hud.collapseSecondsLeft)}s`}
              </div>
            );
          })()}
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
            <span
              className="inline-flex items-center gap-0.5 text-cyan-300"
              title={`Visor circular Nv.${hud.visionLevel} · Radio ${hud.visionRangeTiles.toFixed(1)} casillas`}
            >
              <VisionIcon className="w-3.5 h-3.5" />
              {hud.visionRangeTiles.toFixed(1)}c
            </span>
          </div>

          {pet && (
            <button
              type="button"
              tabIndex={-1}
              onClick={(e) => {
                e.currentTarget.blur();
                onTogglePetStance?.();
              }}
              title={`${pet.name} Nv.${pet.level} · ${pet.abilityName} [Shift]`}
              className="inline-flex items-center gap-1 px-2 h-8 rounded-lg bg-[#0b101d] hover:bg-[#151f36] border font-mono-tabular text-[10px] font-bold transition cursor-pointer"
              style={{
                borderColor: pet.status === 'injured' ? '#fb7185' : `${pet.color}88`,
                color: pet.status === 'injured' ? '#fda4af' : pet.color,
              }}
            >
              <MountIcon className="w-3.5 h-3.5 shrink-0" color={pet.color} injured={pet.status === 'injured'} />
              <span>{pet.shortName}</span>
              {pet.status === 'injured' ? <span className="text-[9px] text-rose-300">{pet.recoverySecondsLeft}s</span> : null}
            </button>
          )}

          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleCamera();
            }}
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
            title="Pantalla completa"
            className="hidden sm:flex w-8 h-8 rounded-lg bg-[#1b243d] hover:bg-[#253154] border border-[#32436e] text-slate-200 items-center justify-center transition cursor-pointer"
          >
            <FullscreenIcon active={isFullscreen} className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Multiplayer Match Players Status Strip (hidden in true solo mode) */}
      {hud.matchPlayers && hud.matchPlayers.length > 1 && (
        <div
          className="flex items-center gap-1.5 overflow-x-auto py-0.5 px-1 rounded-lg bg-[#0b101d] border border-[#243150] font-mono-tabular text-[10px]"
          aria-label="Estado de jugadores"
        >
          {hud.matchPlayers.map((mp) => {
            const teamMeta = getTeamDisplayMeta(mp.team);
            const isSelf = mp.id === 'p1';
            return (
              <div
                key={mp.id}
                className={`flex items-center gap-1.5 px-2 py-0.5 rounded border shrink-0 ${
                  mp.eliminated
                    ? 'bg-rose-950/40 border-rose-900/60 opacity-60'
                    : mp.downed
                      ? 'bg-amber-950/40 border-amber-500/60 animate-pulse'
                      : isSelf
                        ? 'bg-slate-900 border-amber-400/70'
                        : 'bg-slate-900/80 border-slate-700'
                }`}
              >
                <CharacterAvatar characterId={mp.characterId} className="w-5 h-5 shrink-0" />
                <span className="font-bold text-slate-200 truncate max-w-[84px]">{mp.name}</span>
                {hud.gameMode === 'teams2v2' && (
                  <span className="text-[9px] font-bold px-1 rounded" style={{ color: teamMeta.color, backgroundColor: teamMeta.bg }}>
                    {teamMeta.label}
                  </span>
                )}
                <span className="text-amber-300 font-bold">{mp.score}pts</span>
                {modeDef.usesDownedRevive ? (
                  <span className={mp.downed ? 'text-emerald-400 font-extrabold' : 'text-emerald-300'}>
                    {mp.downed ? 'CAÍDO' : `HP ${mp.health}/${mp.maxHealth}`}
                  </span>
                ) : (
                  <span className="text-rose-300">♥{mp.lives}</span>
                )}
                {mp.eliminated && <span className="text-rose-400 font-extrabold">OUT</span>}
              </div>
            );
          })}
        </div>
      )}

      {/* Active Temporary Survival Buffs Pill Strip */}
      {hud.tempBuffs && hud.tempBuffs.length > 0 && (
        <div className="flex items-center gap-1.5 overflow-x-auto py-0.5 px-1 rounded-lg bg-[#0b101d] border border-purple-500/40 font-mono-tabular text-[10px]">
          <span className="text-purple-300 font-bold uppercase tracking-wider shrink-0">Buffs:</span>
          {hud.tempBuffs.map((tb) => (
            <span
              key={tb.id}
              className="inline-flex items-center gap-1 px-2 py-0.5 rounded border bg-purple-950/50 border-purple-400/50 text-purple-200 shrink-0"
              style={{ borderColor: tb.color, color: tb.color }}
            >
              <strong>{tb.label}</strong>
              <span className="text-[9px] opacity-80">{Math.ceil(tb.remainingMs / 1000)}s</span>
            </span>
          ))}
        </div>
      )}

      {/* Boss HP Strip */}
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

      {/* Mini-Boss HP Strip */}
      {!hud.boss && hud.miniBoss && (
        <div className="flex items-center gap-2.5 bg-[#0b101d] border border-cyan-400/50 rounded-lg px-2.5 py-1">
          <span className="text-[10px] font-bold text-cyan-200 uppercase truncate shrink-0">
            {hud.miniBoss.name}
          </span>
          <div className="flex-1 h-2 rounded-full bg-slate-900 border border-cyan-950 relative overflow-hidden">
            <div className="absolute inset-y-0 left-0 bg-sky-200/75" style={{ width: `${miniBossTrailPct}%` }} />
            <div className="absolute inset-y-0 left-0 bg-cyan-400" style={{ width: `${miniBossHpPct}%` }} />
          </div>
          <span className="font-mono-tabular text-[10px] font-bold text-cyan-300 shrink-0">
            {Math.round(hud.miniBoss.hp)}/{hud.miniBoss.maxHp}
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
  onSelectBombVariant: (variant: BombVariantId) => void;
  onDetonateRemote: () => void;
  onTouchVector: (x: number, y: number) => void;
  onTouchPrimary: () => void;
  onTouchDash: () => void;
}

export const PlayingHud: React.FC<PlayingHudProps> = ({
  hud,
  isInfoOpen,
  toast,
  onToggleGodMode,
  onSelectBombVariant,
  onDetonateRemote,
  onTouchVector,
  onTouchPrimary,
  onTouchDash,
}) => {
  const gestureOrigin = useRef<{ x: number; y: number } | null>(null);
  const lastLeftTap = useRef<number>(0);
  const lastRightTap = useRef<number>(0);
  const pet = hud.pet;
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

      {/* Compact Active Capabilities, Minecart Mount & Pet Action Strip */}
      {(activeSkills.length > 0 || hud.carryingBomb || pet || hud.minecart) && (
        <div className="fixed bottom-14 sm:bottom-3 left-3 z-20 pointer-events-none flex flex-wrap items-center gap-2 px-2.5 py-1.5 rounded-lg bg-[#11182c]/92 border border-[#2b3b64] font-mono-tabular text-[10px] font-bold text-sky-300 shadow-lg">
          {hud.minecart && (
            <span
              data-minecart-hud="true"
              className="inline-flex items-center gap-1.5 text-amber-300 border-r border-slate-700 pr-2"
            >
              <span>VAGÓN · {hud.minecart.speedKmh} km/h</span>
              <span className={hud.minecart.hp <= 1 ? 'text-rose-400' : 'text-sky-300'}>
                ♥{hud.minecart.hp}/{hud.minecart.maxHp}
              </span>
              {hud.minecart.isAirborne && <span className="text-yellow-300">SALTO</span>}
              {hud.minecart.isBraking && <span className="text-orange-300">FRENO</span>}
              {!hud.minecart.isAirborne && hud.minecart.elevation === 0 && (
                <span className="text-slate-300">[E] BAJAR</span>
              )}
            </span>
          )}
          {hud.carryingBomb && (
            <span className="text-amber-300 inline-flex items-center gap-1">
              <ThrowIcon className="w-4 h-4 shrink-0" />
              {hud.capabilities.includes('THROW') ? 'LANZAR [ESPACIO]' : 'SOLTAR [ESPACIO]'}
            </span>
          )}
          {pet &&
            (pet.status === 'healthy' ? (
              <span className="inline-flex items-center gap-1.5" style={{ color: pet.color }}>
                <span>{PET_ABILITY_SHORT[pet.variant] ?? 'HABILIDAD'} [SHIFT]</span>
                <span className="text-slate-400">·</span>
                <span className="text-slate-300">{pet.mounted ? '[E] SEGUIR' : '[E] MONTAR'}</span>
              </span>
            ) : (
              <span className="text-rose-300">
                ¡{pet.shortName} HERIDA · {pet.recoverySecondsLeft}s!
              </span>
            ))}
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

      {/* Compact Bomb Arsenal Selector & Remote Detonator */}
      <div
        aria-label="Arsenal de bombas"
        className="fixed bottom-3 right-3 z-20 pointer-events-auto flex items-center gap-1.5"
      >
        {hud.activeRemoteCount > 0 && (
          <button
            type="button"
            tabIndex={-1}
            data-remote-detonate="true"
            onClick={(e) => {
              e.currentTarget.blur();
              onDetonateRemote();
            }}
            title="Detonar bombas remotas activas [R]"
            className="inline-flex items-center gap-1.5 px-2.5 h-9 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/35 border border-emerald-400 text-emerald-200 font-mono-tabular text-[10px] font-extrabold shadow-lg transition cursor-pointer"
          >
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" aria-hidden="true" />
            <span>DETONAR ({hud.activeRemoteCount})</span>
            <span className="text-[9px] text-emerald-300/80">[R]</span>
          </button>
        )}

        <div className="flex items-center gap-1 p-1 rounded-lg bg-[#11182c]/92 border border-[#2b3b64] shadow-lg">
          <span
            className="hidden sm:inline-flex px-1.5 font-mono-tabular text-[9px] font-bold text-slate-400"
            title="Cambiar tipo de bomba [Q]"
          >
            [Q]
          </span>
          {BOMB_VARIANT_ORDER.map((variantId) => {
            const spec = BOMB_VARIANTS[variantId];
            const ammo = getBombAmmoCount(hud.bombStock, variantId);
            const active = hud.activeBombVariant === variantId;
            const empty = variantId !== 'classic' && ammo <= 0;
            return (
              <button
                key={variantId}
                type="button"
                tabIndex={-1}
                data-bomb-variant={variantId}
                aria-pressed={active}
                disabled={empty}
                onClick={(e) => {
                  e.currentTarget.blur();
                  onSelectBombVariant(variantId);
                }}
                title={`${spec.name} [${spec.hotkey}] · ${spec.desc}`}
                className={`flex items-center gap-1 px-1.5 sm:px-2 h-7 rounded-md border font-mono-tabular text-[10px] font-bold transition ${
                  empty
                    ? 'opacity-40 bg-[#0b101d]/60 border-slate-800 text-slate-500 cursor-not-allowed'
                    : active
                      ? 'bg-[#1a2442] text-slate-100 cursor-pointer shadow-sm'
                      : 'bg-[#0b101d] hover:bg-[#151f36] border-[#243150] text-slate-300 cursor-pointer'
                }`}
                style={
                  active && !empty
                    ? {
                        borderColor: spec.accentColor,
                        boxShadow: `0 0 0 1px ${spec.accentColor}44`,
                      }
                    : undefined
                }
              >
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: spec.accentColor }}
                  aria-hidden="true"
                />
                <span className="hidden md:inline text-[9px] text-slate-400">{spec.hotkey}</span>
                <span className="tracking-tight" style={{ color: active ? spec.accentColor : undefined }}>
                  {spec.shortName.slice(0, 4)}
                </span>
                <span className="text-[9px] text-slate-300">
                  {variantId === 'classic' ? '∞' : `x${ammo}`}
                </span>
              </button>
            );
          })}
        </div>
      </div>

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

      {/* Collapsible Info Drawer */}
      {isInfoOpen && (() => {
        const modeDef = getGameModeDef(hud.gameMode);
        const charDef = getCharacterDef(hud.characterId);
        const activeBombSpec = BOMB_VARIANTS[hud.activeBombVariant];
        const petDef = pet ? PET_VARIANTS[pet.variant] : null;
        return (
          <aside
            id="game-info-panel"
            aria-label="Información de la partida"
            className="fixed top-[120px] right-3 z-30 w-[304px] max-h-[calc(100dvh-184px)] overflow-y-auto rounded-xl bg-[#11172a] border-2 border-[#32436e] shadow-2xl p-3 flex flex-col gap-2.5 text-slate-100 pointer-events-auto"
          >
            {/* Mode & World Biome */}
            <div className="border-b border-slate-800 pb-2">
              <div
                className="font-mono-tabular text-[10px] tracking-widest uppercase font-bold"
                style={{ color: hud.biomeAccent }}
              >
                {modeDef.shortLabel} · MUNDO 0{hud.worldIndex} · {worldBiome.name.toUpperCase()}
              </div>
              <p className="text-[11px] text-slate-300 mt-1 leading-snug">
                {modeDef.description}
              </p>
              {modeDef.hasEnemies && (
                <div className="mt-1.5 rounded-lg bg-[#0b101d] border border-slate-800 px-2 py-1.5 text-[10px]">
                  <span className="font-bold text-rose-300">Jefe del mundo:</span>{' '}
                  <span className="text-slate-100 font-semibold">{worldBiome.bossName}</span>
                  <div className="text-slate-400 mt-0.5 leading-snug">{worldBiome.bossDesc}</div>
                </div>
              )}
            </div>

            {/* P1 Character Stats */}
            <div className="border-b border-slate-800 pb-2 flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 min-w-0">
                  <CharacterAvatar characterId={hud.characterId} className="w-6 h-6 shrink-0" />
                  <div className="min-w-0">
                    <div className="text-[11px] font-bold text-slate-100 truncate">{charDef.name} ({charDef.role})</div>
                    <div className="text-[9.5px] text-slate-400 truncate">{charDef.title}</div>
                  </div>
                </div>
                <span className="font-mono-tabular text-[10px] font-bold text-amber-300 shrink-0">
                  Nv.{String(hud.level).padStart(2, '0')}
                </span>
              </div>
              <div className="grid grid-cols-4 gap-1 font-mono-tabular text-[10px]">
                <div className="rounded bg-[#0b101d] border border-slate-800 px-1.5 py-1 flex flex-col items-center">
                  <BombIcon className="w-3.5 h-3.5 mb-0.5" />
                  <span className="text-amber-300 font-bold">{hud.bombsAvailable}/{hud.maxBombs}</span>
                </div>
                <div className="rounded bg-[#0b101d] border border-slate-800 px-1.5 py-1 flex flex-col items-center">
                  <FlameIcon className="w-3.5 h-3.5 mb-0.5" />
                  <span className="text-orange-300 font-bold">{hud.bombRange}</span>
                </div>
                <div className="rounded bg-[#0b101d] border border-slate-800 px-1.5 py-1 flex flex-col items-center">
                  <SpeedIcon className="w-3.5 h-3.5 mb-0.5" />
                  <span className="text-emerald-300 font-bold">{hud.speed.toFixed(1)}</span>
                </div>
                <div className="rounded bg-[#0b101d] border border-slate-800 px-1.5 py-1 flex flex-col items-center">
                  <VisionIcon className="w-3.5 h-3.5 mb-0.5" />
                  <span className="text-cyan-300 font-bold">{hud.visionRangeTiles.toFixed(1)}c</span>
                </div>
              </div>
            </div>

            {/* Active Bomb Variant */}
            <div className="border-b border-slate-800 pb-2 text-[10px]">
              <div className="flex items-center justify-between font-bold">
                <span style={{ color: activeBombSpec.accentColor }}>
                  Bomba activa: {activeBombSpec.name}
                </span>
                <span className="font-mono-tabular text-slate-400">[{activeBombSpec.hotkey}]</span>
              </div>
              <p className="text-slate-300 mt-0.5 leading-snug">{activeBombSpec.desc}</p>
            </div>

            {/* Companion Pet Status */}
            {pet && petDef && (
              <div className="border-b border-slate-800 pb-2 text-[10px] flex flex-col gap-1">
                <div className="flex items-center justify-between">
                  <span className="font-bold" style={{ color: petDef.bodyColor }}>
                    {petDef.name} · {PET_STAGE_NAMES[pet.level]} (Nv.{pet.level})
                  </span>
                  <span className={pet.status === 'injured' ? 'text-rose-300 font-bold' : 'text-emerald-300 font-bold'}>
                    {pet.status === 'injured' ? `HERIDA (${pet.recoverySecondsLeft}s)` : pet.mounted ? 'MONTADA' : 'SIGUIENDO'}
                  </span>
                </div>
                <div className="text-slate-300 leading-snug">
                  <strong>{petDef.abilityName}:</strong> {petDef.abilityDesc}
                </div>
                {pet.level < 3 && (
                  <div className="w-full h-1.5 rounded-full bg-slate-900 overflow-hidden border border-slate-700">
                    <div
                      className="h-full"
                      style={{
                        width: `${Math.min(100, Math.round((pet.xp / Math.max(1, pet.xpToNext)) * 100))}%`,
                        backgroundColor: petDef.bodyColor,
                      }}
                    />
                  </div>
                )}
              </div>
            )}

            {/* Quick Keybind Reference */}
            <div className="grid grid-cols-2 gap-x-2 gap-y-1 text-[9.5px] text-slate-400 font-mono-tabular">
              <span><strong className="text-slate-200">WASD/↑↓←→</strong> Mover</span>
              <span><strong className="text-slate-200">ESPACIO</strong> Bomba</span>
              <span><strong className="text-slate-200">Q / 1-5</strong> Tipo</span>
              <span><strong className="text-slate-200">R</strong> Detonar</span>
              <span><strong className="text-slate-200">SHIFT/X</strong> Dash/Hab.</span>
              <span><strong className="text-slate-200">E</strong> Mascota / Vagón</span>
              <span><strong className="text-slate-200">C</strong> Cámara</span>
              <span><strong className="text-slate-200">I / M / P</strong> Info/Son/Pau</span>
            </div>

            {/* DEV-only God Mode */}
            {import.meta.env.DEV && (
              <button
                type="button"
                onClick={onToggleGodMode}
                className={`mt-0.5 w-full py-1.5 rounded-lg border font-mono-tabular text-[10px] font-bold transition cursor-pointer ${
                  hud.godMode
                    ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                    : 'bg-[#0b101d] border-slate-700 text-slate-400 hover:text-slate-200'
                }`}
              >
                DEV · GOD MODE: {hud.godMode ? 'ACTIVO' : 'INACTIVO'}
              </button>
            )}
          </aside>
        );
      })()}
    </>
  );
};
