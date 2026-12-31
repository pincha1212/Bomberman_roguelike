import React from 'react';
import { User as FirebaseUser } from 'firebase/auth';
import { GameSummary } from '../game/types';
import { CharacterAvatar, TrophyIcon } from './GameIcons';
import { getCtfClassDef } from '../game/ctf';
import { getTeamDisplayMeta } from '../game/modes';

interface PauseModalProps {
  musicVolume: number;
  sfxVolume: number;
  onMusicVolumeChange: (val: number) => void;
  onSfxVolumeChange: (val: number) => void;
  onResume: () => void;
  onReturnToTitle: () => void;
  onHardReset: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  musicVolume,
  sfxVolume,
  onMusicVolumeChange,
  onSfxVolumeChange,
  onResume,
  onReturnToTitle,
  onHardReset,
}) => (
  <div className="fixed inset-0 z-30 flex items-center justify-center p-4 bg-[#070a14]/75 overflow-y-auto" role="dialog" aria-label="Partida pausada">
    <div className="w-full max-w-[390px] rounded-2xl bg-[#12182b] border-2 border-[#f59e0b]/60 shadow-[0_24px_60px_rgba(0,0,0,0.85),0_8px_0_#070a14] p-5 flex flex-col gap-4 text-slate-100">
      <div className="text-center">
        <p className="font-mono-tabular text-[10px] uppercase tracking-[0.2em] text-amber-400">PARTIDA PAUSADA</p>
        <h2 className="font-display text-lg text-slate-50 mt-1">PAUSA</h2>
      </div>

      <div className="pt-3 border-t border-[#243150] flex flex-col gap-3">
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between text-xs font-semibold">
            <label htmlFor="range-music-volume" className="text-slate-200">
              MÚSICA
            </label>
            <span className="font-mono-tabular text-sky-300">{musicVolume}%</span>
          </div>
          <input
            id="range-music-volume"
            type="range"
            min={0}
            max={100}
            step={1}
            value={musicVolume}
            onChange={(e) => onMusicVolumeChange(Number(e.target.value))}
            className="arcade-slider"
            style={{
              background: `linear-gradient(to right, #38bdf8 0%, #38bdf8 ${musicVolume}%, #1e293b ${musicVolume}%, #1e293b 100%)`,
            }}
          />
        </div>

        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between text-xs font-semibold">
            <label htmlFor="range-sfx-volume" className="text-slate-200">
              EFECTOS (SFX)
            </label>
            <span className="font-mono-tabular text-amber-300">{sfxVolume}%</span>
          </div>
          <input
            id="range-sfx-volume"
            type="range"
            min={0}
            max={100}
            step={1}
            value={sfxVolume}
            onChange={(e) => onSfxVolumeChange(Number(e.target.value))}
            className="arcade-slider"
            style={{
              background: `linear-gradient(to right, #fbbf24 0%, #fbbf24 ${sfxVolume}%, #1e293b ${sfxVolume}%, #1e293b 100%)`,
            }}
          />
        </div>
      </div>

      <div className="flex flex-col gap-2">
        <button
          id="btn-resume"
          type="button"
          onClick={onResume}
          className="w-full py-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#12182b] font-display text-xs tracking-wider whitespace-nowrap shadow-[0_4px_0_#b45309] active:translate-y-0.5 transition-transform duration-150 cursor-pointer"
        >
          CONTINUAR
        </button>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onReturnToTitle}
            className="py-2.5 px-2 rounded-xl bg-[#1b243d] hover:bg-[#253154] border border-[#32436e] text-xs font-semibold whitespace-nowrap text-slate-200 transition-colors duration-150 cursor-pointer"
          >
            MENÚ PRINCIPAL
          </button>
          <button
            type="button"
            onClick={onHardReset}
            className="py-2.5 px-2 rounded-xl bg-rose-950/75 hover:bg-rose-900/80 border border-rose-500/45 text-xs font-semibold whitespace-nowrap text-rose-200 transition-colors duration-150 cursor-pointer"
          >
            REINICIAR PARTIDA
          </button>
        </div>
      </div>
    </div>
  </div>
);

interface GameOverModalProps {
  summary: GameSummary;
  currentUser: FirebaseUser | null;
  submissionStatus: 'idle' | 'sending' | 'saved' | 'pending';
  onLoginAndSubmit: () => void;
  onRetrySubmission: () => void;
  onRestart: () => void;
  onHardReset: () => void;
}

export const GameOverModal: React.FC<GameOverModalProps> = ({
  summary,
  currentUser,
  submissionStatus,
  onLoginAndSubmit,
  onRetrySubmission,
  onRestart,
  onHardReset,
}) => {
  const isCustomOrTest =
    summary.sessionKind === 'custom_map' || summary.sessionKind === 'editor_test';
  const isBattleRoyale = summary.gameMode === 'battleroyale';
  const isInfection = summary.gameMode === 'infection';
  const isHotPotato = summary.gameMode === 'hotpotato';
  const isCtf = summary.gameMode === 'ctf4v4';
  const isEscort = summary.gameMode === 'escort4v4';
  const brRank = summary.placement ?? summary.standings?.find((s) => s.id === 'p1')?.rank ?? 1;
  const brTotal = summary.totalPlayers ?? summary.standings?.length ?? (isHotPotato ? 4 : 8);
  const headerEyebrow = isHotPotato
    ? 'PAPA CALIENTE'
    : isInfection
      ? 'INFECCIÓN FFA 8P'
      : isBattleRoyale
        ? 'BATTLE ROYALE'
        : isCtf
          ? 'CAPTURA LA BANDERA 4V4'
          : isEscort
            ? 'ESCOLTA 4V4 · 5 ACTOS'
            : summary.sessionKind === 'editor_test'
              ? 'PRUEBA DEL EDITOR'
              : summary.sessionKind === 'custom_map'
                ? 'MAPA PERSONALIZADO'
                : 'PARTIDA FINALIZADA';
  const headline = isHotPotato
    ? summary.victory || brRank === 1
      ? '¡SOBREVIVISTE!'
      : `PUESTO #${brRank} DE ${brTotal}`
    : isInfection
      ? summary.infectionCuredByName
        ? '¡INFECCIÓN ERRADICADA!'
        : 'INFECCIÓN COMPLETA'
      : isBattleRoyale
        ? summary.victory || brRank === 1
          ? '¡VICTORIA ROYALE!'
          : `PUESTO #${brRank} DE ${brTotal}`
        : isCtf
          ? summary.victory
            ? '¡VICTORIA EQUIPO AZUL!'
            : summary.ctfCaptures && summary.ctfCaptures.alpha === summary.ctfCaptures.beta
              ? '¡EMPATE!'
              : 'VICTORIA EQUIPO ROJO'
          : isEscort
            ? summary.victory
              ? summary.escortPlayerTeam === 'beta'
                ? '¡VICTORIA DE LOS DEFENSORES!'
                : '¡VICTORIA DE LOS ESCOLTAS!'
              : summary.escortPlayerTeam === 'beta'
                ? 'DERROTA DE LOS DEFENSORES'
                : 'DERROTA DE LOS ESCOLTAS'
            : isCustomOrTest
              ? summary.victory
                ? summary.sessionKind === 'editor_test'
                  ? '¡PRUEBA COMPLETADA!'
                  : '¡MAPA COMPLETADO!'
                : 'PARTIDA FINALIZADA'
              : summary.victory
                ? '¡VICTORIA!'
                : 'FIN DE PARTIDA';

  const formatMsShort = (ms?: number): string => {
    if (typeof ms !== 'number' || !Number.isFinite(ms)) return summary.runTimeFormatted;
    const totalSec = Math.max(0, Math.floor(ms / 1000));
    const min = Math.floor(totalSec / 60);
    const sec = totalSec % 60;
    return `${min}:${String(sec).padStart(2, '0')}`;
  };

  const brStandings = isBattleRoyale && summary.standings ? summary.standings : [];
  const podiumTop3 = brStandings.slice(0, 3);
  const podiumOrdered = [podiumTop3[1], podiumTop3[0], podiumTop3[2]].filter(Boolean);
  const remainingStandings = brStandings.slice(3);

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center p-3 sm:p-4 bg-[#070a14]/85 overflow-y-auto" role="dialog" aria-label="Fin de la partida">
      <div
        className={`w-full max-w-[520px] my-auto max-h-[94dvh] overflow-y-auto rounded-2xl bg-[#12182b] border-2 shadow-[0_24px_60px_rgba(0,0,0,0.85),0_8px_0_#070a14] p-4 sm:p-5 flex flex-col gap-3 text-slate-100 ${
          summary.victory ? 'border-emerald-400/70' : isBattleRoyale ? 'border-fuchsia-400/60' : 'border-rose-500/55'
        }`}
      >
        <div className="text-center">
          <p
            className={`font-mono-tabular text-[10px] tracking-[0.2em] uppercase ${
              summary.victory ? 'text-emerald-300' : isBattleRoyale ? 'text-fuchsia-300' : 'text-rose-400'
            }`}
          >
            {headerEyebrow}
          </p>
          <h2 className="font-display text-lg sm:text-xl text-slate-50 mt-1">
            {headline}
          </h2>
          {summary.winnerLabel && (
            <p className="text-xs font-bold text-amber-300 mt-1">{summary.winnerLabel}</p>
          )}
          <p className="text-xs text-slate-300 mt-0.5">
            {summary.gameMode === 'survival'
              ? `Oleada alcanzada: ${summary.wave ?? 1}${(summary.bestSurvivalWave ?? 0) > 0 ? ` · Récord: O${summary.bestSurvivalWave}` : ''}`
              : summary.winnerLabel
                ? summary.causeOfDeath
                : `Causa: ${summary.causeOfDeath}`}
          </p>
        </div>

        {/* Hot Potato Standings */}
        {isHotPotato && summary.standings && summary.standings.length > 0 && (
          <div className="pt-3 border-t border-[#243150] flex flex-col gap-2">
            <div className="grid grid-cols-3 gap-1.5 text-center font-mono-tabular text-[10px]">
              <div className="rounded-lg bg-[#0b101d] border border-[#243150] px-2 py-1.5">
                <div className="text-[9px] text-slate-400 uppercase">Rondas</div>
                <div className="font-bold text-orange-300">{summary.hotPotatoRounds ?? 1}</div>
              </div>
              <div className="rounded-lg bg-[#0b101d] border border-[#243150] px-2 py-1.5">
                <div className="text-[9px] text-slate-400 uppercase">Pases</div>
                <div className="font-bold text-emerald-300">{summary.hotPotatoTotalPasses ?? 0}</div>
              </div>
              <div className="rounded-lg bg-[#0b101d] border border-[#243150] px-2 py-1.5">
                <div className="text-[9px] text-slate-400 uppercase">Fallos</div>
                <div className="font-bold text-rose-300">{summary.hotPotatoTotalMisses ?? 0}</div>
              </div>
            </div>

            <div className="max-h-[210px] overflow-y-auto flex flex-col gap-1 pr-0.5">
              {summary.standings.map((st) => {
                const isSelf = st.id === 'p1';
                const isWinner = st.rank === 1;
                return (
                  <div
                    key={st.id}
                    className={`flex items-center justify-between gap-2 px-2 py-1.5 rounded border font-mono-tabular text-[11px] ${
                      isWinner
                        ? 'bg-orange-950/35 border-orange-400/65'
                        : isSelf
                          ? 'bg-slate-800/80 border-amber-400/50'
                          : 'bg-slate-900/80 border-slate-800'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-bold text-amber-400 w-5 shrink-0">#{st.rank}</span>
                      <CharacterAvatar characterId={st.characterId} className="w-5 h-5 shrink-0" />
                      <span className={`font-bold truncate ${isWinner ? 'text-orange-200' : 'text-slate-100'}`}>
                        {st.name}
                      </span>
                      {isWinner && (
                        <span className="text-[9px] font-bold px-1 rounded bg-orange-500/20 text-orange-300 shrink-0">
                          GANADOR
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 text-slate-300 shrink-0 text-[10px]">
                      <span title="Tiempo sobrevivido">{formatMsShort(st.survivedMs)}</span>
                      <span className="text-emerald-300" title="Lanzamientos acertados">
                        {st.hotPotatoPasses ?? 0}p
                      </span>
                      <span className="text-rose-300" title="Lanzamientos fallados">
                        {st.hotPotatoMisses ?? 0}f
                      </span>
                      <span className="text-amber-300 font-bold" title="Eliminaciones">
                        {st.kills} KO
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Infection FFA 8P Standings */}
        {isInfection && summary.standings && summary.standings.length > 0 && (
          <div className="pt-3 border-t border-[#243150] flex flex-col gap-2">
            <div className="grid grid-cols-3 gap-1.5 text-center font-mono-tabular text-[10px]">
              <div className="rounded-lg bg-[#0b101d] border border-[#243150] px-2 py-1.5">
                <div className="text-[9px] text-slate-400 uppercase">Duración</div>
                <div className="font-bold text-slate-100">{summary.runTimeFormatted}</div>
              </div>
              <div className="rounded-lg bg-[#0b101d] border border-[#243150] px-2 py-1.5">
                <div className="text-[9px] text-slate-400 uppercase">Derribos</div>
                <div className="font-bold text-amber-300">{summary.infectionTotalKnockdowns ?? 0}</div>
              </div>
              <div className="rounded-lg bg-[#0b101d] border border-[#243150] px-2 py-1.5">
                <div className="text-[9px] text-slate-400 uppercase">Vegetación</div>
                <div className="font-bold text-lime-300">{summary.infectionVegCoveragePct ?? 0}%</div>
              </div>
            </div>

            <div className="max-h-[210px] overflow-y-auto flex flex-col gap-1 pr-0.5">
              {summary.standings.map((st) => {
                const isSelf = st.id === 'p1';
                const isPatientZero = st.infectionOrder === 1;
                const isLast = st.rank === 1;
                return (
                  <div
                    key={st.id}
                    className={`flex items-center justify-between gap-2 px-2 py-1.5 rounded border font-mono-tabular text-[11px] ${
                      isSelf
                        ? 'bg-lime-950/30 border-lime-400/60'
                        : isLast
                          ? 'bg-amber-950/25 border-amber-400/50'
                          : 'bg-slate-900/80 border-slate-800'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-bold text-slate-400 w-5 shrink-0">#{st.rank}</span>
                      <CharacterAvatar characterId={st.characterId} className="w-5 h-5 shrink-0" />
                      <span className={`font-bold truncate ${isSelf ? 'text-lime-200' : 'text-slate-100'}`}>
                        {st.name}
                      </span>
                      {isPatientZero && (
                        <span className="text-[9px] font-bold px-1 rounded bg-rose-500/20 text-rose-300 shrink-0">
                          PACIENTE 0
                        </span>
                      )}
                      {isLast && !isPatientZero && (
                        <span
                          className={`text-[9px] font-bold px-1 rounded shrink-0 ${
                            summary.infectionCuredByName
                              ? 'bg-cyan-500/20 text-cyan-300'
                              : 'bg-amber-500/20 text-amber-300'
                          }`}
                        >
                          {summary.infectionCuredByName ? 'CURA' : 'ÚLTIMO'}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 text-slate-300 shrink-0 text-[10px]">
                      <span title="Tiempo sin infectar">{formatMsShort(st.survivedMs)}</span>
                      <span className="text-amber-300" title="Derribos">
                        {st.knockdownsScored ?? 0}d
                      </span>
                      <span className="text-rose-300" title="Contagios">
                        {st.contagionsMade ?? 0}c
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Battle Royale Top 3 Podium + #4-#8 Ranking */}
        {isBattleRoyale && brStandings.length > 0 && (
          <div className="pt-3 border-t border-[#243150] flex flex-col gap-2.5">
            <div className="grid grid-cols-3 items-end gap-2 pt-1">
              {podiumOrdered.map((st) => {
                const isFirst = st.rank === 1;
                const isSecond = st.rank === 2;
                const medalColor = isFirst
                  ? 'border-amber-400 bg-amber-500/15 text-amber-300'
                  : isSecond
                    ? 'border-slate-300/80 bg-slate-400/10 text-slate-200'
                    : 'border-orange-400/75 bg-orange-500/10 text-orange-300';
                const heightCls = isFirst ? 'pt-3 pb-2.5 min-h-[122px]' : isSecond ? 'pt-2.5 pb-2 min-h-[106px]' : 'pt-2 pb-2 min-h-[96px]';
                return (
                  <div
                    key={st.id}
                    className={`rounded-xl border-2 px-1.5 flex flex-col items-center justify-end gap-1 text-center ${medalColor} ${heightCls}`}
                  >
                    <span className="font-display text-[11px] leading-none">#{st.rank}</span>
                    <CharacterAvatar characterId={st.characterId} className={isFirst ? 'w-10 h-10' : 'w-8 h-8'} />
                    <span className="font-mono-tabular text-[11px] font-bold text-slate-100 truncate w-full">
                      {st.name}
                    </span>
                    <span className="font-mono-tabular text-[9.5px] text-slate-300 leading-none">
                      {st.kills} bajas · {formatMsShort(st.survivedMs)}
                    </span>
                  </div>
                );
              })}
            </div>

            {remainingStandings.length > 0 && (
              <div className="max-h-[144px] overflow-y-auto flex flex-col gap-1 pr-0.5">
                {remainingStandings.map((st) => {
                  const isSelf = st.id === 'p1';
                  return (
                    <div
                      key={st.id}
                      className={`flex items-center justify-between gap-2 px-2 py-1 rounded border font-mono-tabular text-[11px] ${
                        isSelf ? 'bg-fuchsia-950/35 border-fuchsia-400/60' : 'bg-slate-900/80 border-slate-800'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-bold text-slate-400 w-5 shrink-0">#{st.rank}</span>
                        <CharacterAvatar characterId={st.characterId} className="w-5 h-5 shrink-0" />
                        <span className={`font-bold truncate ${isSelf ? 'text-fuchsia-200' : 'text-slate-100'}`}>
                          {st.name}
                        </span>
                      </div>
                      <div className="flex items-center gap-2.5 text-slate-300 shrink-0 text-[10px]">
                        <span>{st.kills} bajas</span>
                        <span className="text-slate-400">{formatMsShort(st.survivedMs)}</span>
                        <span className="text-amber-300 font-bold">{st.score} pts</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* CTF 4v4 Final Captures Banner */}
        {isCtf && summary.ctfCaptures && (
          <div className="pt-2.5 border-t border-[#243150] flex items-center justify-around rounded-xl bg-[#0b101d] border px-3 py-2 font-mono-tabular">
            <div className="text-center">
              <div className="text-[10px] font-bold text-sky-400">EQUIPO AZUL</div>
              <div className="text-xl font-extrabold text-sky-300">{summary.ctfCaptures.alpha}</div>
            </div>
            <div className="text-[10px] font-bold text-amber-300">
              META {summary.ctfTargetCaptures ?? 3}
            </div>
            <div className="text-center">
              <div className="text-[10px] font-bold text-rose-400">EQUIPO ROJO</div>
              <div className="text-xl font-extrabold text-rose-300">{summary.ctfCaptures.beta}</div>
            </div>
          </div>
        )}

        {/* Escolta 4v4 Summary Banner */}
        {isEscort && (
          <div className="pt-2.5 border-t border-[#243150] flex items-center justify-around rounded-xl bg-[#0b101d] border px-3 py-2 font-mono-tabular">
            <div className="text-center">
              <div className="text-[10px] font-bold text-slate-400">ACTO</div>
              <div className="text-lg font-extrabold text-amber-300">
                {summary.escortActReached ?? summary.level}/5
              </div>
            </div>
            <div className="text-center">
              <div className="text-[10px] font-bold text-slate-400">TU BANDO</div>
              <div
                className={`text-sm font-extrabold ${
                  summary.escortPlayerTeam === 'beta' ? 'text-rose-300' : 'text-sky-300'
                }`}
              >
                {summary.escortPlayerTeam === 'beta' ? 'DEFENSOR' : 'ESCOLTA'}
              </div>
            </div>
            {summary.escortKingName && (
              <div className="text-center">
                <div className="text-[10px] font-bold text-amber-300">♛ EL REY</div>
                <div className="text-xs font-extrabold text-slate-100 truncate max-w-[130px]">
                  {summary.escortKingName}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Standings / Squad Summary Table for other multi-player modes */}
        {!isBattleRoyale && !isHotPotato && summary.standings && summary.standings.length > 1 && (
          <div className="pt-3 border-t border-[#243150] flex flex-col gap-2">
            <div className="text-[10px] font-bold tracking-wider uppercase text-slate-400">
              {summary.gameMode === 'ffa' || summary.gameMode === 'teams2v2' || isCtf || isEscort
                ? 'Clasificación de la Partida'
                : 'Resumen del Escuadrón'}
            </div>
            <div className="max-h-[190px] overflow-y-auto flex flex-col gap-1.5 pr-0.5">
              {summary.standings.map((st) => {
                const teamMeta = getTeamDisplayMeta(st.team);
                return (
                  <div key={st.id} className="flex items-center justify-between gap-2 p-1.5 rounded bg-slate-900/80 border border-slate-800 font-mono-tabular text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="font-bold text-amber-400 w-4">#{st.rank}</span>
                      <CharacterAvatar characterId={st.characterId} className="w-6 h-6 shrink-0" />
                      <span className="font-bold text-slate-100 truncate">
                        {isEscort && st.isKing ? '♛ ' : ''}
                        {st.name}
                      </span>
                      {(summary.gameMode === 'teams2v2' || isCtf || isEscort) && st.team !== 'none' && (
                        <span className="text-[9px] font-bold px-1.5 py-0.5 rounded shrink-0" style={{ color: teamMeta.color, backgroundColor: teamMeta.bg }}>
                          {teamMeta.label}
                        </span>
                      )}
                      {(isCtf || isEscort) && st.ctfClassId && (
                        <span className="hidden sm:inline text-[9px] text-slate-400 shrink-0">
                          {getCtfClassDef(st.ctfClassId).shortLabel}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2.5 text-slate-300 shrink-0 text-[11px]">
                      {isCtf && (
                        <span className="text-cyan-300 font-bold" title="Capturas / Recuperaciones">
                          {st.ctfCaptures ?? 0}⚑
                        </span>
                      )}
                      {isEscort && typeof st.escortWarScore === 'number' && (
                        <span className="text-amber-200 font-bold" title="Puntos de Guerra">
                          G{st.escortWarScore}
                        </span>
                      )}
                      <span>{st.kills} bajas</span>
                      <span className="text-amber-300 font-bold">{st.score} pts</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Key Metrics */}
        <div className="grid grid-cols-3 gap-2 font-mono-tabular">
          <div className="p-2 rounded-xl bg-[#0b101d] border border-[#243150] text-center">
            <div className="text-[10px] text-slate-400">
              {isBattleRoyale || isHotPotato ? 'PUESTO' : isCtf ? 'CAPTURAS' : isEscort ? 'ACTO' : isCustomOrTest ? 'MAPA' : summary.gameMode === 'survival' ? 'OLEADA' : 'NIVEL'}
            </div>
            <div className="text-sm font-bold text-sky-300 truncate px-1">
              {isBattleRoyale || isHotPotato
                ? `#${brRank}/${brTotal}`
                : isCtf && summary.ctfCaptures
                  ? `${summary.ctfCaptures.alpha}-${summary.ctfCaptures.beta}`
                  : isEscort
                    ? `${summary.escortActReached ?? summary.level}/5`
                    : isCustomOrTest
                      ? summary.mapLabel || 'CUSTOM'
                      : summary.gameMode === 'survival'
                        ? (summary.wave ?? 1)
                        : summary.level}
            </div>
          </div>
          <div className="p-2 rounded-xl bg-[#0b101d] border border-[#243150] text-center">
            <div className="text-[10px] text-slate-400">{isBattleRoyale ? 'BAJAS' : 'PUNTAJE'}</div>
            <div className="text-sm font-bold text-amber-300">
              {isBattleRoyale ? summary.kills : summary.score.toLocaleString()}
            </div>
          </div>
          <div className="p-2 rounded-xl bg-[#0b101d] border border-[#243150] text-center">
            <div className="text-[10px] text-slate-400">TIEMPO</div>
            <div className="text-sm font-bold text-slate-100">{summary.runTimeFormatted}</div>
          </div>
        </div>

        {isBattleRoyale && (
          <div className="text-center font-mono-tabular text-[10px] text-slate-400">
            Puntaje: <span className="text-amber-300 font-bold">{summary.score.toLocaleString()}</span>
            {' · '}Airdrops: <span className="text-sky-300 font-bold">{summary.supplyDropsOpened ?? 0}</span>
            {' · '}Eventos: <span className="text-fuchsia-300 font-bold">{summary.eventsSurvived ?? 0}</span>
          </div>
        )}

        {/* Global Leaderboard Sync (excluded for custom maps and editor tests) */}
        {!isCustomOrTest && (
          <div className="pt-3 border-t border-[#243150] flex flex-col gap-2">
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-amber-300 tracking-wider uppercase">
              <TrophyIcon className="w-3.5 h-3.5" />
              <span>Clasificación global</span>
            </div>
            {currentUser ? (
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="text-slate-300">
                  {submissionStatus === 'saved'
                    ? `Registrado para ${currentUser.displayName || 'vos'}.`
                    : submissionStatus === 'sending'
                      ? 'Enviando puntuación...'
                      : 'Pendiente de sincronización.'}
                </span>
                {submissionStatus !== 'saved' && (
                  <button
                    type="button"
                    onClick={onRetrySubmission}
                    disabled={submissionStatus === 'sending'}
                    className="px-2.5 py-1 rounded bg-sky-500/20 border border-sky-400/50 text-[11px] font-semibold text-sky-200 cursor-pointer"
                  >
                    REINTENTAR
                  </button>
                )}
              </div>
            ) : (
              <div className="flex flex-col sm:flex-row items-center justify-between gap-2">
                <p className="text-[11px] text-slate-400">Conectá Google para guardar este récord en el ranking.</p>
                <button
                  type="button"
                  onClick={onLoginAndSubmit}
                  className="px-3 py-1.5 rounded-lg bg-sky-500/20 hover:bg-sky-500/30 border border-sky-400/50 text-xs font-semibold text-sky-100 shrink-0 cursor-pointer"
                >
                  REGISTRAR CON GOOGLE
                </button>
              </div>
            )}
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-2 pt-1">
          <button
            id="btn-restart"
            type="button"
            data-start="true"
            onClick={(e) => {
              e.currentTarget.blur();
              onRestart();
            }}
            className="flex-1 py-3 px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#12182b] font-display text-xs tracking-wider whitespace-nowrap shadow-[0_4px_0_#b45309] active:translate-y-0.5 transition-transform duration-150 cursor-pointer"
          >
            {isBattleRoyale ? 'REVANCHA' : isCustomOrTest ? 'REINICIAR MAPA' : 'NUEVA PARTIDA'}
          </button>
          <button
            type="button"
            onClick={onHardReset}
            className="py-3 px-3 rounded-xl bg-rose-950/75 hover:bg-rose-900 border border-rose-500/45 text-xs font-semibold whitespace-nowrap text-rose-200 transition-colors duration-150 cursor-pointer"
          >
            MENÚ PRINCIPAL
          </button>
        </div>
      </div>
    </div>
  );
};
