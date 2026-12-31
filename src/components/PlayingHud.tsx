import React, { useEffect, useRef } from 'react';
import type { ToastNotice } from '../engine/GameSimulation';
import { BOMB_VARIANT_ORDER, BOMB_VARIANTS, getBombAmmoCount } from '../game/bombs';
import { getCharacterDef } from '../game/characters';
import { getCtfClassDef } from '../game/ctfConfig';
import { PET_VARIANTS } from '../game/pets';
import { getWorldBiomeForLevel } from '../game/powerups';
import { getGameModeDef, getTeamDisplayMeta } from '../game/modes';
import { getTrapMetaSafe } from '../game/trapCatalog';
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
  PauseIcon,
  ShieldIcon,
  SoundIcon,
  SpeedIcon,
  ThrowIcon,
  VisionIcon,
  CharacterAvatar,
} from './GameIcons';
import { MountIcon, PowerupSpriteIcon } from './SpriteSheetIcons';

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

  const pet = hud.pet;
  const petHealthy = Boolean(pet && pet.status === 'healthy');
  const bossHpPct = hud.boss ? Math.max(0, Math.min(100, (hud.boss.hp / hud.boss.maxHp) * 100)) : 0;
  const bossTrailPct = hud.boss
    ? Math.max(bossHpPct, Math.min(100, (hud.boss.trailingHp / hud.boss.maxHp) * 100))
    : 0;

  const matchSecLeft = Math.max(0, Math.ceil(hud.matchTimeLeftMs / 1000));
  const matchMin = Math.floor(matchSecLeft / 60);
  const matchSec = matchSecLeft % 60;
  const timeFormatted = `${matchMin}:${String(matchSec).padStart(2, '0')}`;

  return (
    <header
      ref={headerRef}
      aria-label="Marcador de partida"
      className="fixed top-2.5 left-1/2 -translate-x-1/2 z-20 w-[calc(100vw-20px)] max-w-[1060px] rounded-xl bg-[#11182c]/94 border-2 border-[#2b3b64] shadow-[0_8px_24px_rgba(0,0,0,0.65)] px-2.5 sm:px-3.5 py-1.5 sm:py-2 flex flex-col gap-1.5"
    >
      <div className="flex items-center justify-between gap-2 sm:gap-3">
        {/* Left: Bomber Face + Vitality + Score */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <CharacterAvatar characterId={hud.characterId} className="w-8 h-8 sm:w-9 sm:h-9 shrink-0" />
          <div className="flex flex-col gap-0.5 min-w-0">
            <div className="flex items-center gap-1">
              {hud.gameMode === 'ctf4v4' || (hud.gameMode === 'escort4v4' && !hud.escort?.king?.isLocalPlayer) ? (
                <div className="flex items-center gap-1" aria-label="Reaparición infinita">
                  <HeartIcon filled={hud.health > 0} className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  <span className="font-mono-tabular text-[11px] font-extrabold text-rose-300 leading-none">∞</span>
                </div>
              ) : hud.maxHealth <= 1 ? (
                <div
                  className="flex items-center gap-0.5"
                  aria-label={`Vidas ${hud.livesLeft} de ${hud.maxLives}`}
                  title={`Vidas restantes: ${hud.livesLeft}/${hud.maxLives}`}
                >
                  {Array.from({ length: Math.max(1, hud.maxLives) }, (_, idx) => (
                    <HeartIcon key={idx} filled={idx < hud.livesLeft} className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  ))}
                </div>
              ) : (
                <div className="flex items-center gap-0.5" aria-label={`Vida ${hud.health} de ${hud.maxHealth}`}>
                  {Array.from({ length: hud.maxHealth }, (_, idx) => (
                    <HeartIcon key={idx} filled={idx < hud.health} className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  ))}
                </div>
              )}
              {hud.hasShield && (
                <span className="inline-flex items-center" title="Escudo activo">
                  <ShieldIcon className="w-3.5 h-3.5" />
                </span>
              )}
              {hud.gameMode !== 'infection' && (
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
              )}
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

        {/* Center: Mode-Specific Clock / Wave / Team Score / Battle Royale Banner */}
        <div className="flex flex-col items-center justify-center px-3 py-1 rounded-lg bg-[#0b101d] border border-[#243150] min-w-0 flex-1 max-w-[540px]">
          {hud.gameMode === 'battleroyale' && hud.battleRoyale ? (
            <>
              <div className="flex items-center gap-1.5 font-mono-tabular text-[10.5px] font-bold leading-none whitespace-nowrap">
                <span className="text-fuchsia-300">VIVOS {hud.battleRoyale.aliveCount}/{hud.battleRoyale.totalCount}</span>
                <span className="text-slate-600">·</span>
                <span className="text-amber-300">{hud.kills} KO</span>
                <span className="text-slate-500">·</span>
                {hud.battleRoyale.startCountdownSec > 0 ? (
                  <span className="text-amber-300">INICIA EN {hud.battleRoyale.startCountdownSec}s</span>
                ) : hud.battleRoyale.collapseActive ? (
                  <span className="text-rose-400">COLAPSO FINAL</span>
                ) : (
                  <span className={hud.battleRoyale.stormState === 'shrinking' ? 'text-fuchsia-300' : 'text-sky-300'}>
                    {hud.battleRoyale.stormState === 'shrinking' ? 'FASE' : 'CIERRE'} {hud.battleRoyale.stormPhase}/{hud.battleRoyale.maxStormPhases}
                    {' · '}
                    <span className={hud.battleRoyale.stormState === 'waiting' && hud.battleRoyale.stormTimerSec <= 10 ? 'text-rose-300' : 'text-amber-300'}>
                      {Math.floor(hud.battleRoyale.stormTimerSec / 60)}:{String(hud.battleRoyale.stormTimerSec % 60).padStart(2, '0')}
                    </span>
                  </span>
                )}
              </div>
              {hud.battleRoyale.startCountdownSec === 0 && (
                <div className="w-full max-w-[220px] h-1.5 rounded-full bg-slate-900 border border-slate-700 overflow-hidden mt-1">
                  <div
                    className={`h-full transition-[width] duration-150 ${
                      hud.battleRoyale.collapseActive
                        ? 'bg-rose-500 animate-pulse'
                        : hud.battleRoyale.stormState === 'shrinking'
                          ? 'bg-fuchsia-400'
                          : hud.battleRoyale.stormTimerSec <= 10
                            ? 'bg-amber-400'
                            : 'bg-sky-400'
                    }`}
                    style={{ width: `${hud.battleRoyale.collapseActive ? 100 : (hud.battleRoyale.stormProgressPct ?? 0)}%` }}
                  />
                </div>
              )}
              {hud.battleRoyale.inStorm && !hud.battleRoyale.spectator?.active && (
                <div className="font-mono-tabular text-[9.5px] font-bold text-rose-300 mt-0.5 leading-none">
                  ¡FUERA DE ZONA! Volvé al círculo seguro
                </div>
              )}
              {!hud.battleRoyale.inStorm && hud.battleRoyale.startCountdownSec === 0 && (
                <div className="font-mono-tabular text-[9.5px] text-slate-400 mt-0.5 leading-none">
                  {hud.battleRoyale.collapseActive
                    ? 'Espiral final hacia el centro'
                    : hud.battleRoyale.stormState === 'shrinking'
                      ? 'Tormenta cerrándose'
                      : 'Zona segura'}
                  {hud.battleRoyale.nextAirdropSec > 0 ? ` · Drop ${hud.battleRoyale.nextAirdropSec}s` : ''}
                </div>
              )}
            </>
          ) : hud.gameMode === 'infection' && hud.infection ? (
            <>
              <div className="flex items-center gap-1.5 font-mono-tabular text-[10.5px] font-bold leading-none whitespace-nowrap">
                <span className="text-lime-300">
                  SUPERV. {hud.infection.survivorsCount}/{hud.infection.totalPlayers}
                </span>
                <span className="text-slate-500">·</span>
                <span className="text-rose-400">
                  INF. {hud.infection.infectedCount}/{hud.infection.totalPlayers}
                </span>
                <span className="text-slate-500">·</span>
                <span className="text-emerald-300" title="Cobertura de vegetación">
                  VEG {hud.infection.vegCoveragePct}%
                </span>
              </div>
              <div className="flex items-center gap-1.5 font-mono-tabular text-[9px] mt-0.5 leading-none whitespace-nowrap">
                <span
                  className={
                    hud.infection.phase === 'complete'
                      ? 'text-rose-400 font-extrabold'
                      : hud.infection.phase === 'last_survivor'
                        ? 'text-amber-300 font-extrabold'
                        : hud.infection.phase === 'searching_box'
                          ? 'text-fuchsia-300'
                          : 'text-slate-300'
                  }
                >
                  {hud.infection.phase === 'complete'
                    ? hud.infection.cureCollected
                      ? 'CURA ACTIVADA'
                      : 'INFECCIÓN COMPLETA'
                    : hud.infection.cureRevealed
                      ? '¡CURA REVELADA!'
                      : hud.infection.phase === 'last_survivor'
                        ? 'ÚLTIMO SUPERVIVIENTE'
                        : hud.infection.phase === 'searching_box'
                          ? 'Abriendo cajas'
                          : 'Buscando cura'}
                </span>
                <span className="text-slate-600">·</span>
                <span className="text-slate-400">
                  {Math.floor(hud.elapsedMs / 60000)}:{String(Math.floor(hud.elapsedMs / 1000) % 60).padStart(2, '0')}
                </span>
              </div>
            </>
          ) : hud.gameMode === 'hotpotato' && hud.hotPotato ? (
            <>
              <div className="flex items-center gap-1.5 font-mono-tabular text-[10.5px] font-bold leading-none whitespace-nowrap">
                <span className="text-orange-300">RONDA {hud.hotPotato.round}</span>
                <span className="text-slate-500">·</span>
                <span className="text-slate-200">
                  VIVOS {hud.hotPotato.aliveCount}/{hud.hotPotato.totalPlayers}
                </span>
                <span className="text-slate-500">·</span>
                <span className={hud.hotPotato.fusePct <= 32 ? 'text-rose-400 font-extrabold' : 'text-amber-300'}>
                  {(Math.max(0, hud.hotPotato.fuseMs) / 1000).toFixed(1)}s
                </span>
              </div>
              <div className="w-full max-w-[200px] h-1.5 rounded-full bg-slate-900 border border-slate-700 overflow-hidden mt-1">
                <div
                  className={`h-full transition-[width] duration-75 ${
                    hud.hotPotato.fusePct <= 32 ? 'bg-rose-500' : 'bg-orange-400'
                  }`}
                  style={{ width: `${hud.hotPotato.fusePct}%` }}
                />
              </div>
              <div className="flex items-center gap-1.5 font-mono-tabular text-[9px] mt-0.5 leading-none whitespace-nowrap">
                <span className={hud.hotPotato.localIsOwner ? 'text-orange-300 font-extrabold' : 'text-slate-300'}>
                  {hud.hotPotato.phase === 'round_break'
                    ? hud.hotPotato.lastBlastOwnerName
                      ? `¡BOOM! ${hud.hotPotato.lastBlastOwnerName.toUpperCase()}`
                      : 'SIGUIENTE RONDA...'
                    : `PAPA: ${hud.hotPotato.ownerName.toUpperCase()}${hud.hotPotato.blastRange ? ` · +${hud.hotPotato.blastRange}` : ''}${hud.hotPotato.mapLabel ? ` · ${hud.hotPotato.mapLabel.toUpperCase()}` : ''}`}
                </span>
              </div>
            </>
          ) : hud.gameMode === 'ctf4v4' && hud.ctf ? (
            <>
              <div className="flex items-center gap-2 font-mono-tabular text-[11px] font-bold leading-none whitespace-nowrap">
                <span className="text-sky-400">AZUL {hud.ctf.captures.alpha}</span>
                <span className="text-amber-300 px-1">META {hud.ctf.targetCaptures}</span>
                <span className="text-rose-400">{hud.ctf.captures.beta} ROJO</span>
              </div>
              <div className="flex items-center gap-2 font-mono-tabular text-[9px] text-slate-300 mt-0.5 leading-none whitespace-nowrap">
                <span className="text-sky-300">
                  ⚑A:{' '}
                  {hud.ctf.flags.alpha.status === 'at_base'
                    ? 'Base'
                    : hud.ctf.flags.alpha.status === 'carried'
                      ? hud.ctf.flags.alpha.carrierName ?? 'Robada'
                      : `Caída ${hud.ctf.flags.alpha.autoReturnSec}s`}
                </span>
                <span className="text-slate-600">·</span>
                <span className="text-rose-300">
                  ⚑R:{' '}
                  {hud.ctf.flags.beta.status === 'at_base'
                    ? 'Base'
                    : hud.ctf.flags.beta.status === 'carried'
                      ? hud.ctf.flags.beta.carrierName ?? 'Robada'
                      : `Caída ${hud.ctf.flags.beta.autoReturnSec}s`}
                </span>
              </div>
            </>
          ) : hud.gameMode === 'escort4v4' && hud.escort ? (
            <>
              <div className="flex items-center gap-1.5 font-mono-tabular text-[10px] font-bold leading-none whitespace-nowrap">
                {(['I', 'II', 'III', 'IV', 'V'] as const).map((roman, i) => {
                  const num = i + 1;
                  const active = hud.escort?.act === num;
                  const done = (hud.escort?.act ?? 1) > num;
                  return (
                    <span
                      key={roman}
                      className={
                        active
                          ? 'text-amber-300 font-extrabold underline underline-offset-2'
                          : done
                            ? 'text-emerald-400/90'
                            : 'text-slate-500'
                      }
                    >
                      {roman}
                    </span>
                  );
                })}
                <span className="text-slate-600">·</span>
                <span className="text-slate-100 uppercase tracking-wide">{hud.escort.actTitle}</span>
                <span className="text-amber-300">
                  {Math.floor(hud.escort.actTimeLeftSec / 60)}:
                  {String(hud.escort.actTimeLeftSec % 60).padStart(2, '0')}
                </span>
              </div>
              <div className="flex items-center gap-2 font-mono-tabular text-[9px] text-slate-300 mt-0.5 leading-none whitespace-nowrap">
                {hud.escort.act <= 3 && hud.escort.caravan ? (
                  <>
                    <span className="text-sky-300 font-bold">Caravana</span>
                    <span className="text-slate-600">·</span>
                    <span className="text-amber-200">{hud.escort.caravan.progressPct}%</span>
                    <span className="text-slate-600">·</span>
                    <span
                      className={
                        hud.escort.caravan.blockedByBlock || hud.escort.caravan.stalled
                          ? 'text-orange-300 font-bold'
                          : 'text-slate-200'
                      }
                    >
                      {hud.escort.caravan.statusLabel}
                    </span>
                    {hud.escort.checkpointSwitch && (
                      <>
                        <span className="text-slate-600">·</span>
                        <span
                          className={
                            hud.escort.checkpointSwitch.status === 'active'
                              ? 'text-emerald-300 font-bold'
                              : hud.escort.checkpointSwitch.status === 'activating'
                                ? 'text-amber-300 font-bold'
                                : 'text-rose-300 font-bold'
                          }
                        >
                          {hud.escort.checkpointSwitch.status === 'active'
                            ? 'Vías abiertas'
                            : hud.escort.checkpointSwitch.status === 'activating'
                              ? `Puesto ${hud.escort.checkpointSwitch.progressPct}%`
                              : 'Puesto cerrado'}
                        </span>
                      </>
                    )}
                  </>
                ) : hud.escort.act === 4 && hud.escort.act4Scores ? (
                  <>
                    <span className="text-sky-300 font-bold">AZUL {hud.escort.act4Scores.alpha}</span>
                    <span className="text-slate-500">vs</span>
                    <span className="text-rose-300 font-bold">{hud.escort.act4Scores.beta} ROJO</span>
                    <span className="text-slate-600">·</span>
                    <span className="text-amber-300">Batalla campal</span>
                  </>
                ) : hud.escort.act === 5 && hud.escort.king ? (
                  <>
                    <span className="text-amber-300 font-bold">
                      ♛ {hud.escort.king.playerName}
                    </span>
                    <span className={hud.escort.king.team === 'alpha' ? 'text-sky-300' : 'text-rose-300'}>
                      ({hud.escort.king.team === 'alpha' ? 'Azul' : 'Rojo'})
                    </span>
                    <span className="text-slate-600">·</span>
                    <span className="font-bold tracking-wider">
                      {Array.from({ length: Math.max(1, hud.escort.king.maxHp) }, (_, idx) => (
                        <span
                          key={idx}
                          className={idx < hud.escort!.king!.hp ? 'text-amber-300' : 'text-slate-600'}
                        >
                          ♥
                        </span>
                      ))}
                    </span>
                    <span className="text-slate-600">·</span>
                    <span className="text-rose-300">Sin reaparición</span>
                  </>
                ) : (
                  <span>{hud.escort.actObjectiveLabel}</span>
                )}
              </div>
              {hud.escort.haystacks && hud.escort.haystacks.length > 0 && (
                <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5 font-mono-tabular text-[9px] mt-0.5 leading-none">
                  {hud.escort.haystacks.map((hs, idx) => (
                    <span
                      key={hs.id}
                      className={
                        hs.status === 'destroyed'
                          ? 'text-emerald-300 font-bold'
                          : hs.contested
                            ? 'text-sky-300 font-bold'
                            : hs.status === 'burning' || hs.status === 'destroying'
                              ? 'text-orange-300 font-bold'
                              : 'text-amber-200 font-bold'
                      }
                    >
                      Pila {idx + 1}:{' '}
                      {hs.status === 'destroyed'
                        ? 'OK'
                        : hs.status === 'destroying'
                          ? 'Cae!'
                          : hs.status === 'burning'
                            ? `${hs.burnPct}%`
                            : 'Intacta'}
                    </span>
                  ))}
                  {hud.escort.grabThrowEnabled && (
                    <span className="text-cyan-300 font-bold">
                      · [E/Espacio] Agarrar/Lanzar
                    </span>
                  )}
                </div>
              )}
            </>
          ) : hud.gameMode === 'teams2v2' ? (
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

          {hud.gameMode === 'survival' && (
            <div className="font-pixel text-[10px] mt-1 leading-none text-purple-300">
              {Math.ceil(hud.waveCountdownMs / 1000) > 0
                ? `Siguiente oleada: ${Math.ceil(hud.waveCountdownMs / 1000)}s`
                : 'Oleada activa'}
            </div>
          )}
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

          {hud.gameMode !== 'infection' && (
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
          )}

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

      {/* Battle Royale Active Dynamic Event Banner */}
      {hud.gameMode === 'battleroyale' && hud.battleRoyale?.activeEvent && (
        <div
          className="flex items-center justify-between gap-2 rounded-lg bg-[#0b101d] border px-2.5 py-1 font-mono-tabular text-[10px]"
          style={{ borderColor: `${hud.battleRoyale.activeEvent.color}88` }}
          role="status"
          aria-live="polite"
        >
          <span className="font-bold tracking-wide truncate" style={{ color: hud.battleRoyale.activeEvent.color }}>
            EVENTO · {hud.battleRoyale.activeEvent.label.toUpperCase()}
          </span>
          <span className="text-slate-300 truncate hidden sm:inline">
            {hud.battleRoyale.activeEvent.detail}
          </span>
          <span className="font-bold text-amber-300 shrink-0">
            {hud.battleRoyale.activeEvent.remainingSec}s
          </span>
        </div>
      )}

      {/* Multiplayer Match Players Status Strip (hidden in solo, 8P BR & 8P Infection to keep arena unobstructed) */}
      {hud.gameMode !== 'battleroyale' && hud.gameMode !== 'infection' && hud.matchPlayers && hud.matchPlayers.length > 1 && (
        <div
          className="flex items-center gap-1.5 overflow-x-auto py-0.5 px-1 rounded-lg bg-[#0b101d] border border-[#243150] font-mono-tabular text-[10px]"
          aria-label="Estado de jugadores"
        >
          {hud.matchPlayers.map((mp) => {
            const teamMeta = getTeamDisplayMeta(mp.team);
            const isSelf = mp.id === 'p1';
            const isHotPotatoOwner = hud.gameMode === 'hotpotato' && hud.hotPotato?.ownerId === mp.id && !mp.eliminated;
            return (
              <div
                key={mp.id}
                className={`flex items-center gap-1.5 px-2 py-0.5 rounded border shrink-0 ${
                  mp.eliminated
                    ? 'bg-rose-950/40 border-rose-900/60 opacity-60'
                    : isHotPotatoOwner
                      ? 'bg-orange-950/55 border-orange-400 shadow-[0_0_8px_rgba(251,146,60,0.35)]'
                      : mp.downed
                        ? 'bg-amber-950/40 border-amber-500/60 animate-pulse'
                        : isSelf
                          ? 'bg-slate-900 border-amber-400/70'
                          : 'bg-slate-900/80 border-slate-700'
                }`}
              >
                <CharacterAvatar characterId={mp.characterId} className="w-5 h-5 shrink-0" />
                <span className="font-bold text-slate-200 truncate max-w-[84px]">
                  {hud.gameMode === 'escort4v4' && hud.escort?.king?.playerId === mp.id ? '♛ ' : ''}
                  {mp.name}
                </span>
                {isHotPotatoOwner && (
                  <span className="text-[9px] font-extrabold px-1 rounded bg-orange-500/25 text-orange-300 border border-orange-400/50">
                    PAPA
                  </span>
                )}
                {(hud.gameMode === 'teams2v2' || hud.gameMode === 'ctf4v4' || hud.gameMode === 'escort4v4') && (
                  <span className="text-[9px] font-bold px-1 rounded" style={{ color: teamMeta.color, backgroundColor: teamMeta.bg }}>
                    {teamMeta.label}
                  </span>
                )}
                <span className="text-amber-300 font-bold">{mp.score}pts</span>
                {hud.gameMode === 'ctf4v4' || hud.gameMode === 'escort4v4' ? (
                  <span className={mp.eliminated ? 'text-amber-300 font-bold' : 'text-emerald-300'}>
                    {hud.gameMode === 'escort4v4' && hud.escort?.king?.playerId === mp.id
                      ? `♥${mp.health}/${mp.maxHealth}`
                      : mp.eliminated
                        ? 'REAP.'
                        : '♥∞'}
                  </span>
                ) : modeDef.usesDownedRevive ? (
                  <span className={mp.eliminated ? 'text-rose-400 font-extrabold' : mp.downed ? 'text-emerald-400 font-extrabold' : 'text-rose-300'}>
                    {mp.eliminated ? '♥0' : mp.downed ? `CAÍDO ♥${mp.lives}` : `♥${mp.lives}`}
                  </span>
                ) : (
                  <span className="text-rose-300">♥{mp.lives}</span>
                )}
                {mp.eliminated && hud.gameMode !== 'ctf4v4' && hud.gameMode !== 'escort4v4' && <span className="text-rose-400 font-extrabold">OUT</span>}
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

      {/* Death Echo Presence Strip (intentionally NO HP bar or numbers) */}
      {!hud.boss && hud.miniBoss && (
        <div className="flex items-center justify-between gap-2.5 bg-[#0b101d] border border-cyan-400/45 rounded-lg px-2.5 py-1">
          <span className="text-[10px] font-bold text-cyan-200 tracking-wide truncate">
            {hud.miniBoss.name}
          </span>
          <span className="text-[10px] text-slate-300 whitespace-nowrap">
            {hud.miniBoss.isPlayerEcho
              ? 'Eco de tu caída · Derrótalo para recuperar tus ítems'
              : 'Presencia espectral activa'}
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
  onDeployTrap?: () => void;
  onTouchVector: (x: number, y: number) => void;
  onTouchPrimary: () => void;
  onTouchDash: () => void;
  onToggleMountOrCart?: () => void;
  onMountPressStart?: () => void;
  onMountPressEnd?: () => void;
  onSpectateStep?: (step: -1 | 1) => void;
  onQuickRematch?: () => void;
}

const BR_CAUSE_LABELS: Record<'bomb' | 'storm' | 'meteor' | 'collapse' | 'other', string> = {
  bomb: 'BOMBA',
  storm: 'TORMENTA',
  meteor: 'METEORITO',
  collapse: 'COLAPSO',
  other: 'ELIM.',
};

export const PlayingHud: React.FC<PlayingHudProps> = ({
  hud,
  isInfoOpen,
  toast,
  onToggleGodMode,
  onSelectBombVariant,
  onDetonateRemote,
  onDeployTrap,
  onTouchVector,
  onTouchPrimary,
  onTouchDash,
  onToggleMountOrCart,
  onMountPressStart,
  onMountPressEnd,
  onSpectateStep,
  onQuickRematch,
}) => {
  const gestureOrigin = useRef<{ x: number; y: number } | null>(null);
  const lastLeftTap = useRef<number>(0);
  const lastRightTap = useRef<number>(0);
  const [touchKnob, setTouchKnob] = React.useState<{ x: number; y: number } | null>(null);
  const pet = hud.pet;
  const worldBiome = getWorldBiomeForLevel(hud.level);
  const activeSkills: string[] = [...hud.capabilities];
  if (hud.canKick && !activeSkills.includes('KICK')) {
    activeSkills.unshift('PATADA');
  }
  const br = hud.gameMode === 'battleroyale' ? hud.battleRoyale ?? null : null;
  const isSpectating = Boolean(br?.spectator?.active);

  return (
    <>
      {/* Battle Royale 3-2-1 Start Countdown */}
      {br && br.startCountdownSec > 0 && (
        <div
          className="fixed inset-0 z-20 pointer-events-none flex flex-col items-center justify-center p-4"
          aria-live="assertive"
        >
          <div className="px-7 py-4 rounded-2xl bg-[#0b101d]/88 border-2 border-fuchsia-400/75 shadow-[0_18px_45px_rgba(0,0,0,0.8)] flex flex-col items-center gap-1.5">
            <span className="font-mono-tabular text-[11px] font-bold tracking-[0.22em] uppercase text-fuchsia-200">
              BATTLE ROYALE · {br.totalCount} BOMBERS
            </span>
            <span className="font-display text-5xl sm:text-6xl text-amber-300 drop-shadow-[0_5px_0_#78350f]">
              {br.startCountdownSec}
            </span>
            <span className="font-mono-tabular text-[10px] text-slate-300">
              Seguí el círculo azul antes del cierre
            </span>
          </div>
        </div>
      )}

      {/* CTF 4v4 Respawn Countdown Banner */}
      {hud.ctf && hud.ctf.respawnTimerMs > 0 && (
        <div
          className="fixed inset-0 z-20 pointer-events-none flex flex-col items-center justify-center gap-1.5"
          aria-live="assertive"
        >
          <div className="px-4 py-2 rounded-xl bg-[#11182c]/92 border-2 border-cyan-400/75 shadow-xl flex flex-col items-center">
            <span className="font-mono-tabular text-[10px] font-bold tracking-[0.18em] uppercase text-cyan-300">
              REAPARECIENDO EN BASE AZUL
            </span>
            <span className="font-display text-2xl sm:text-3xl text-amber-300 mt-0.5">
              {(hud.ctf.respawnTimerMs / 1000).toFixed(1)}s
            </span>
          </div>
        </div>
      )}

      {/* Escolta 4v4 Act Transition Banner */}
      {hud.escort && hud.escort.phase === 'act_transition' && (
        <div
          className="fixed inset-0 z-20 pointer-events-none flex flex-col items-center justify-center p-4"
          aria-live="assertive"
        >
          <div className="px-6 py-4 rounded-2xl bg-[#0b101d]/94 border-2 border-amber-400/80 shadow-2xl flex flex-col items-center text-center max-w-[420px]">
            <span className="font-mono-tabular text-[10px] font-bold tracking-[0.22em] uppercase text-amber-300">
              ESCOLTA · GUERRA FERROVIARIA
            </span>
            <h3 className="font-display text-lg sm:text-xl text-slate-50 mt-1">
              {hud.escort.transitionTitle || `ACTO ${hud.escort.act}`}
            </h3>
            {hud.escort.transitionSubtitle && (
              <p className="text-xs text-slate-300 mt-1">{hud.escort.transitionSubtitle}</p>
            )}
          </div>
        </div>
      )}

      {/* Escolta 4v4 Respawn Countdown Banner */}
      {hud.escort && hud.escort.phase === 'playing' && hud.escort.respawnTimerMs > 0 && (
        <div
          className="fixed inset-0 z-20 pointer-events-none flex flex-col items-center justify-center gap-1.5"
          aria-live="assertive"
        >
          <div
            className={`px-4 py-2 rounded-xl bg-[#11182c]/92 border-2 shadow-xl flex flex-col items-center ${
              hud.escort.playerTeam === 'alpha' ? 'border-sky-400/75' : 'border-rose-400/75'
            }`}
          >
            <span
              className={`font-mono-tabular text-[10px] font-bold tracking-[0.18em] uppercase ${
                hud.escort.playerTeam === 'alpha' ? 'text-sky-300' : 'text-rose-300'
              }`}
            >
              REAPARECIENDO ({hud.escort.playerTeam === 'alpha' ? 'ESCOLTA' : 'DEFENSOR'})
            </span>
            <span className="font-display text-2xl sm:text-3xl text-amber-300 mt-0.5">
              {(hud.escort.respawnTimerMs / 1000).toFixed(1)}s
            </span>
          </div>
        </div>
      )}

      {/* Battle Royale Ephemeral Kill Feed */}
      {br && br.killFeed.length > 0 && (
        <aside
          aria-label="Registro de eliminaciones"
          className="fixed top-[92px] sm:top-[100px] right-3 z-20 pointer-events-none flex flex-col items-end gap-1 max-w-[270px]"
        >
          {br.killFeed.map((item) => {
            const fadeOpacity = Math.max(0.25, Math.min(1, item.remainingMs / 1200));
            return (
              <div
                key={item.id}
                style={{ opacity: fadeOpacity }}
                className={`px-2 py-1 rounded-md bg-[#0b101d]/90 border font-mono-tabular text-[10px] leading-tight transition-opacity duration-150 ${
                  item.isLocalVictim
                    ? 'border-rose-500/75 text-rose-100'
                    : item.isLocalAttacker
                      ? 'border-amber-400/75 text-amber-100'
                      : 'border-[#2b3b64] text-slate-200'
                }`}
              >
                {item.attacker ? (
                  <>
                    <span className="font-bold text-slate-100">{item.attacker}</span>
                    <span className="text-slate-400 mx-1">· {BR_CAUSE_LABELS[item.cause]} ·</span>
                    <span className="font-bold text-rose-300">{item.victim}</span>
                  </>
                ) : (
                  <>
                    <span className="font-bold text-rose-300">{item.victim}</span>
                    <span className="text-slate-400 ml-1">· {BR_CAUSE_LABELS[item.cause]}</span>
                  </>
                )}
              </div>
            );
          })}
        </aside>
      )}

      {/* Battle Royale Spectator Overlay Bar */}
      {isSpectating && br?.spectator && (
        <div
          role="region"
          aria-label="Modo espectador"
          className="fixed bottom-3 left-1/2 -translate-x-1/2 z-20 w-[calc(100vw-24px)] max-w-[680px] rounded-xl bg-[#11182c]/95 border-2 border-sky-400/60 shadow-[0_12px_30px_rgba(0,0,0,0.75)] px-3 py-2 flex flex-col sm:flex-row items-center justify-between gap-2 text-slate-100"
        >
          <div className="flex items-center gap-2.5 min-w-0 w-full sm:w-auto">
            <CharacterAvatar characterId={br.spectator.targetCharacterId} className="w-8 h-8 shrink-0" />
            <div className="min-w-0">
              <div className="font-mono-tabular text-[10px] text-rose-300 leading-tight truncate">
                PUESTO #{br.spectator.localRank}/{br.totalCount} · Eliminado por {br.spectator.eliminatedBy}
              </div>
              <div className="font-mono-tabular text-xs font-bold text-sky-200 leading-tight truncate">
                Siguiendo: <span className="text-slate-50">{br.spectator.targetName}</span> · {br.spectator.targetKills} bajas · ♥{br.spectator.targetHealth}/{br.spectator.targetMaxHealth}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onSpectateStep?.(-1);
              }}
              title="Anterior [A / ←]"
              className="px-2.5 h-8 rounded-lg bg-[#1b243d] hover:bg-[#253154] border border-[#32436e] font-mono-tabular text-[10px] font-bold text-slate-100 cursor-pointer"
            >
              ◀ Anterior <span className="hidden sm:inline text-slate-400">[A]</span>
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onSpectateStep?.(1);
              }}
              title="Siguiente [D / →]"
              className="px-2.5 h-8 rounded-lg bg-[#1b243d] hover:bg-[#253154] border border-[#32436e] font-mono-tabular text-[10px] font-bold text-slate-100 cursor-pointer"
            >
              Siguiente <span className="hidden sm:inline text-slate-400">[D]</span> ▶
            </button>
            <button
              type="button"
              onClick={(e) => {
                e.currentTarget.blur();
                onQuickRematch?.();
              }}
              className="px-3 h-8 rounded-lg bg-amber-400 hover:bg-amber-300 text-[#12182b] font-mono-tabular text-[10px] font-extrabold cursor-pointer"
            >
              Revancha rápida
            </button>
          </div>
        </div>
      )}
      {/* Battle Royale Safe-Zone Compass & Bush Stealth Indicator (NO minimap — fair tactical play) */}
      {br && !isSpectating && br.compass && (
        <div
          className="fixed top-[84px] sm:top-[92px] left-3 z-20 pointer-events-none flex items-center gap-1.5"
          aria-label="Brújula de zona segura"
        >
          {br.localStealth && br.localStealth !== 'exposed' && (
            <div
              className={`px-2 py-1 rounded-lg border font-mono-tabular text-[10px] font-extrabold shadow-lg ${
                br.localStealth === 'hidden'
                  ? 'bg-emerald-950/90 border-emerald-400/80 text-emerald-200'
                  : 'bg-amber-950/90 border-amber-400/80 text-amber-200'
              }`}
            >
              {br.localStealth === 'hidden' ? 'OCULTO' : 'HOJAS'}
            </div>
          )}
          <div
            className={`flex items-center gap-1.5 px-2 py-1 rounded-xl border shadow-lg backdrop-blur-sm ${
              !br.compass.insideSafe
                ? 'bg-rose-950/90 border-rose-400/90 text-rose-100 animate-pulse'
                : br.compass.nearEdge
                  ? 'bg-amber-950/90 border-amber-400/80 text-amber-100'
                  : 'bg-[#11182c]/90 border-emerald-400/60 text-emerald-100'
            }`}
          >
            <div className="relative w-7 h-7 rounded-full border border-current/40 flex items-center justify-center bg-black/30">
              <svg
                viewBox="0 0 24 24"
                className="w-4 h-4 transition-transform duration-150"
                style={{ transform: `rotate(${br.compass.angleDeg + 90}deg)` }}
                aria-hidden="true"
              >
                <path d="M12 2L19 20L12 16L5 20L12 2Z" fill="currentColor" />
              </svg>
            </div>
            <div className="flex flex-col leading-none font-mono-tabular">
              <span className="text-[8.5px] font-bold opacity-80">
                {br.compass.insideSafe ? 'ZONA' : 'HUIR'}
              </span>
              <span className="text-[11px] font-extrabold">
                {br.compass.insideSafe && br.compass.distanceTiles <= 1
                  ? 'CENTRO'
                  : `${br.compass.distanceTiles}t`}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Touch Gesture Zones + Clear Visual Mobile Controls */}
      <div className="fixed inset-0 z-10 hidden [@media(hover:none)_and_(pointer:coarse)]:flex" aria-hidden="true">
        <div
          className="w-1/2 h-full touch-none relative"
          onTouchStart={(e) => {
            const now = Date.now();
            if (now - lastLeftTap.current < 260) {
              onTouchDash();
            }
            lastLeftTap.current = now;
            const touch = e.touches[0];
            if (touch) {
              gestureOrigin.current = { x: touch.clientX, y: touch.clientY };
              setTouchKnob({ x: 0, y: 0 });
            }
          }}
          onTouchMove={(e) => {
            const touch = e.touches[0];
            if (!touch || !gestureOrigin.current) return;
            const dx = touch.clientX - gestureOrigin.current.x;
            const dy = touch.clientY - gestureOrigin.current.y;
            const dist = Math.hypot(dx, dy);
            const clamp = Math.min(28, dist);
            const angle = Math.atan2(dy, dx);
            setTouchKnob({ x: Math.cos(angle) * clamp, y: Math.sin(angle) * clamp });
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
            setTouchKnob(null);
            onTouchVector(0, 0);
          }}
          onTouchCancel={() => {
            gestureOrigin.current = null;
            setTouchKnob(null);
            onTouchVector(0, 0);
          }}
        >
          {/* Visual Virtual Thumbstick Guide */}
          <div className="pointer-events-none fixed bottom-20 left-5 w-24 h-24 rounded-full border-2 border-white/25 bg-black/25 backdrop-blur-[1px] flex items-center justify-center">
            <div
              className="w-10 h-10 rounded-full border border-sky-200/70 bg-sky-400/35 shadow-lg transition-transform duration-75"
              style={{
                transform: touchKnob ? `translate(${touchKnob.x}px, ${touchKnob.y}px)` : 'translate(0px, 0px)',
              }}
            />
          </div>
        </div>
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

      {/* Explicit Touch Action Buttons (Mobile Only) */}
      {!isSpectating && (
        <div className="fixed bottom-16 right-4 z-20 hidden [@media(hover:none)_and_(pointer:coarse)]:flex items-end gap-2.5">
          {(hud.onRailForMinecartMount || hud.minecart || (hud.pet && !hud.pet.fleeing) || hud.nearbyFreeMount) && (
            <button
              type="button"
              tabIndex={-1}
              onTouchStart={(e) => {
                e.stopPropagation();
                if (onMountPressStart) onMountPressStart();
                else onToggleMountOrCart?.();
              }}
              onTouchEnd={(e) => {
                e.stopPropagation();
                onMountPressEnd?.();
              }}
              onTouchCancel={(e) => {
                e.stopPropagation();
                onMountPressEnd?.();
              }}
              className="w-12 h-12 rounded-full bg-amber-500/80 border-2 border-amber-200 text-[#0b101d] font-mono-tabular text-[9px] font-extrabold shadow-xl active:scale-95 flex flex-col items-center justify-center"
              aria-label="Montar, desmontar o mantener para liberar"
            >
              <span>
                {hud.minecart
                  ? 'BAJAR'
                  : hud.onRailForMinecartMount
                    ? 'VAGÓN'
                    : hud.nearbyFreeMount
                      ? 'MONTAR'
                      : hud.pet?.mounted
                        ? 'SEGUIR'
                        : 'MONTAR'}
              </span>
            </button>
          )}
          {hud.gameMode !== 'battleroyale' && hud.gameMode !== 'infection' && !hud.hotPotato?.localIsOwner && (
            <button
              type="button"
              tabIndex={-1}
              onTouchStart={(e) => {
                e.stopPropagation();
                onTouchDash();
              }}
              className="w-11 h-11 rounded-full bg-sky-600/75 border-2 border-sky-200/80 text-white font-mono-tabular text-[9px] font-extrabold shadow-xl active:scale-95 flex items-center justify-center"
              aria-label="Impulso"
            >
              DASH
            </button>
          )}
          <button
            type="button"
            tabIndex={-1}
            onTouchStart={(e) => {
              e.stopPropagation();
              onTouchPrimary();
            }}
            className="w-16 h-16 rounded-full bg-rose-600/85 border-2 border-rose-200 text-white font-mono-tabular text-[11px] font-extrabold shadow-xl active:scale-95 flex flex-col items-center justify-center"
            aria-label={hud.gameMode === 'hotpotato' ? 'Lanzar papa caliente' : 'Poner bomba'}
          >
            <BombIcon className="w-6 h-6" />
            <span className="text-[8px] leading-none mt-0.5">{hud.gameMode === 'hotpotato' ? 'LANZAR' : 'BOMBA'}</span>
          </button>
        </div>
      )}

      {/* Compact Active Capabilities, Hot Potato Prompt, Infection Role/Stealth, CTF Carrier / Class Badge, Minecart Mount & Pet Action Strip */}
      {!isSpectating && (hud.hotPotato || hud.infection || activeSkills.length > 0 || hud.carryingBomb || hud.ctf || pet || hud.nearbyFreeMount || hud.minecart || hud.onRailForMinecartMount) && (
        <div className="fixed bottom-14 sm:bottom-3 left-3 z-20 pointer-events-none flex flex-wrap items-center gap-2 px-2.5 py-1.5 rounded-lg bg-[#11182c]/92 border border-[#2b3b64] font-mono-tabular text-[10px] font-bold text-sky-300 shadow-lg">
          {hud.hotPotato && (
            <span
              className={`inline-flex items-center gap-2 ${
                hud.hotPotato.localIsCarrying
                  ? 'text-orange-300'
                  : hud.hotPotato.localMustRecover
                    ? 'text-rose-400'
                    : 'text-emerald-300'
              }`}
            >
              {hud.hotPotato.localIsCarrying
                ? '[ESPACIO / Z] LANZAR PAPA · TIROS INFINITOS'
                : '¡ESQUIVA LOS LANZAMIENTOS Y LA ONDA (+)!' }
            </span>
          )}
          {hud.infection && (
            <span className="inline-flex items-center gap-2">
              <span className={hud.infection.localIsInfected ? 'text-rose-400' : 'text-lime-300'}>
                {hud.infection.localIsInfected
                  ? 'ZOMBI INFECTADO · SIN BOMBAS'
                  : hud.infection.phase === 'searching_box'
                    ? 'BOMBERMAN'
                    : 'EQUIPO BOMBERMAN'}
              </span>
              {hud.infection.localInBush && !hud.infection.localIsKnockedDown && (
                <span
                  className={
                    hud.infection.localStealth === 'hidden'
                      ? 'text-emerald-300'
                      : 'text-amber-300'
                  }
                >
                  {hud.infection.localStealth === 'hidden'
                    ? '· OCULTO'
                    : '· MOVIMIENTO'}
                </span>
              )}
              {hud.infection.localIsInfected && (
                <span className="text-slate-400">
                  {hud.infection.localInBush
                    ? `· VISOR ${Math.round(hud.visionRangeTiles)}c ADELANTE`
                    : '· VISOR CORTO'}
                </span>
              )}
            </span>
          )}
          {hud.ctf && (
            <span
              className={`inline-flex items-center gap-1.5 border-r border-slate-700 pr-2 ${
                hud.ctf.playerCarryingFlag ? 'text-amber-300 animate-pulse' : 'text-cyan-300'
              }`}
            >
              <span>
                {hud.ctf.playerCarryingFlag
                  ? '⚑ ¡LLEVAS LA BANDERA ROJA! VOLVÉ A BASE'
                  : `CLASE: ${getCtfClassDef(hud.ctf.playerClassId).shortLabel}`}
              </span>
            </span>
          )}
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
          {!hud.minecart && hud.onRailForMinecartMount && (
            <span
              data-minecart-mount-prompt="true"
              className="inline-flex items-center gap-1.5 text-amber-300 border-r border-slate-700 pr-2"
            >
              <span>[E] VAGONETA</span>
            </span>
          )}
          {hud.carryingBomb && (
            <span className="text-amber-300 inline-flex items-center gap-1">
              <ThrowIcon className="w-4 h-4 shrink-0" />
              {hud.capabilities.includes('THROW') ? 'LANZAR [ESPACIO]' : 'SOLTAR [ESPACIO]'}
            </span>
          )}
          {!pet && hud.nearbyFreeMount && !hud.minecart && !hud.onRailForMinecartMount && (
            <span className="inline-flex items-center gap-1.5" style={{ color: hud.nearbyFreeMount.color }}>
              <span>[E] MONTAR {hud.nearbyFreeMount.name.toUpperCase()}</span>
            </span>
          )}
          {pet &&
            ((pet.releaseHoldPct ?? 0) > 0 ? (
              <span className="inline-flex items-center gap-2 text-rose-300">
                <span>LIBERANDO {pet.shortName}...</span>
                <span className="w-14 h-1.5 rounded-full bg-slate-900 border border-rose-400/60 overflow-hidden inline-block">
                  <span
                    className="block h-full bg-rose-400"
                    style={{ width: `${Math.min(100, pet.releaseHoldPct ?? 0)}%` }}
                  />
                </span>
              </span>
            ) : pet.status === 'healthy' ? (
              <span className="inline-flex items-center gap-1.5" style={{ color: pet.color }}>
                {pet.brTransportOnly ? (
                  <span>TRANSPORTE {pet.staminaPct !== undefined ? `${pet.staminaPct}%` : ''}</span>
                ) : (
                  <span>{PET_ABILITY_SHORT[pet.variant] ?? 'HABILIDAD'} [SHIFT]</span>
                )}
                {!hud.minecart && !hud.onRailForMinecartMount && !pet.fleeing && (
                  <>
                    <span className="text-slate-400">·</span>
                    <span className="text-slate-300">{pet.mounted ? '[E] SEGUIR' : '[E] MONTAR'}</span>
                    <span className="text-slate-500">·</span>
                    <span className="text-rose-300/90">[Mant. E] LIBERAR</span>
                  </>
                )}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-rose-300">
                <span>¡{pet.shortName} HERIDA · {pet.recoverySecondsLeft}s!</span>
                <span className="text-slate-500">·</span>
                <span className="text-rose-200">[Mant. E] LIBERAR</span>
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
      {!isSpectating && hud.gameMode !== 'infection' && hud.gameMode !== 'hotpotato' && (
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

        {(hud.gameMode === 'ctf4v4' || hud.gameMode === 'escort4v4') && hud.equippedTrapKind && (() => {
          const trapMeta = getTrapMetaSafe(hud.equippedTrapKind);
          if (!trapMeta) return null;
          const charges = hud.equippedTrapCharges ?? 0;
          const ready = charges > 0;
          return (
            <button
              type="button"
              tabIndex={-1}
              data-deploy-trap="true"
              disabled={!ready}
              onClick={(e) => {
                e.currentTarget.blur();
                onDeployTrap?.();
              }}
              title={`${trapMeta.label} [G] · ${trapMeta.counterplay} (1 uso por vida)`}
              className={`inline-flex items-center gap-1.5 px-2.5 h-9 rounded-lg border font-mono-tabular text-[10px] font-extrabold shadow-lg transition ${
                ready
                  ? `${trapMeta.badgeClass} hover:brightness-110 cursor-pointer`
                  : 'opacity-45 bg-[#0b101d]/70 border-slate-700 text-slate-400 cursor-not-allowed'
              }`}
            >
              <span
                className="inline-block w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: trapMeta.color }}
                aria-hidden="true"
              />
              <span className="truncate max-w-[76px]">{trapMeta.shortLabel}</span>
              <span className="text-[9px] opacity-85">{charges}/{hud.equippedTrapMaxCharges ?? 1}</span>
              <span className="hidden sm:inline text-[9px] opacity-75">[G]</span>
            </button>
          );
        })()}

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

            {/* Active CTF Class or Bomb Variant */}
            {hud.ctf ? (
              <div className="border-b border-slate-800 pb-2 text-[10px]">
                {(() => {
                  const cls = getCtfClassDef(hud.ctf.playerClassId);
                  return (
                    <>
                      <div className="flex items-center justify-between font-bold">
                        <span style={{ color: cls.accentColor }}>
                          Clase CTF: {cls.name}
                        </span>
                        <span className="font-mono-tabular text-slate-400">{cls.role}</span>
                      </div>
                      <p className="text-emerald-300 mt-0.5 leading-snug">+ {cls.pros}</p>
                      <p className="text-rose-300/90 leading-snug">- {cls.cons}</p>
                    </>
                  );
                })()}
              </div>
            ) : (
              <div className="border-b border-slate-800 pb-2 text-[10px]">
                <div className="flex items-center justify-between font-bold">
                  <span style={{ color: activeBombSpec.accentColor }}>
                    Bomba activa: {activeBombSpec.name}
                  </span>
                  <span className="font-mono-tabular text-slate-400">[{activeBombSpec.hotkey}]</span>
                </div>
                <p className="text-slate-300 mt-0.5 leading-snug">{activeBombSpec.desc}</p>
              </div>
            )}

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
                  {pet.brTransportOnly ? (
                    <><strong>Solo transporte:</strong> +velocidad temporal sin habilidades. Resistencia: {pet.staminaPct ?? 100}%</>
                  ) : (
                    <><strong>{petDef.abilityName}:</strong> {petDef.abilityDesc}</>
                  )}
                </div>
                {pet.brTransportOnly ? (
                  <div className="w-full h-1.5 rounded-full bg-slate-900 overflow-hidden border border-slate-700">
                    <div
                      className="h-full"
                      style={{
                        width: `${Math.min(100, Math.max(0, pet.staminaPct ?? 100))}%`,
                        backgroundColor: (pet.staminaPct ?? 100) > 50 ? '#34d399' : (pet.staminaPct ?? 100) > 25 ? '#fbbf24' : '#f43f5e',
                      }}
                    />
                  </div>
                ) : pet.level < 3 ? (
                  <div className="w-full h-1.5 rounded-full bg-slate-900 overflow-hidden border border-slate-700">
                    <div
                      className="h-full"
                      style={{
                        width: `${Math.min(100, Math.round((pet.xp / Math.max(1, pet.xpToNext)) * 100))}%`,
                        backgroundColor: petDef.bodyColor,
                      }}
                    />
                  </div>
                ) : null}
              </div>
            )}

            {/* Quick Keybind Reference */}
            <div className="grid grid-cols-2 gap-x-2 gap-y-1 text-[9.5px] text-slate-400 font-mono-tabular">
              <span><strong className="text-slate-200">WASD/↑↓←→</strong> Mover</span>
              <span><strong className="text-slate-200">ESPACIO</strong> Bomba</span>
              <span><strong className="text-slate-200">Q / 1-5</strong> Tipo</span>
              <span><strong className="text-slate-200">R</strong> Detonar</span>
              <span><strong className="text-slate-200">SHIFT/X</strong> Dash/Hab.</span>
              <span><strong className="text-slate-200">E / Mant.E</strong> Montar / Liberar</span>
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
