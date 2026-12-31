import React, { Suspense, lazy, useState } from 'react';
import type { User as FirebaseUser } from 'firebase/auth';
import { CharacterId, CharacterSkinId, CtfClassId, CtfMapLayoutId, EscortTeamId, GameModeId, QualityLevel } from '../game/types';
import { CHARACTER_ORDER, CHARACTER_ROSTER, getCharacterDef } from '../game/characters';
import { CHARACTER_SKINS, CHARACTER_SKIN_ORDER, getSkinDef } from '../game/skins';
import {
  CTF_CLASSES,
  CTF_CLASS_ORDER,
  CTF_MAP_LAYOUTS,
  CTF_MAP_LAYOUT_ORDER,
  CTF_TARGET_CAPTURE_OPTIONS,
  getCtfMapLayoutDef,
} from '../game/ctfConfig';
import {
  GAME_MODE_DEFS,
  GAME_MODE_ORDER,
  MATCH_RULESET_PRESET_ORDER,
  MATCH_RULESET_PRESETS,
  type MatchRulesetConfig,
} from '../game/modes';
import {
  getArenaPresetsForMode,
  type ArenaMapSelection,
} from '../game/arenaConfig';
import {
  HOT_POTATO_BLAST_RANGE_OPTIONS,
  HOT_POTATO_FUSE_OPTIONS,
  HOT_POTATO_MAP_OPTIONS,
  getHotPotatoMapDef,
  type HotPotatoConfig,
} from '../game/hotPotato';
import { WORLD_BIOMES } from '../game/powerups';
import { AuthBar } from './AuthBar';
import { CharacterAvatar, FullscreenIcon, TitleEmblem, TrophyIcon } from './GameIcons';

const LeaderboardView = lazy(() =>
  import('./LeaderboardView').then((m) => ({ default: m.LeaderboardView }))
);

interface TitleScreenProps {
  currentUser: FirebaseUser | null;
  quality: QualityLevel;
  hasSavedGame: boolean;
  isFullscreen: boolean;
  selectedMode: GameModeId;
  selectedCharacter: CharacterId;
  selectedSkin: CharacterSkinId;
  localP2Enabled: boolean;
  localP2Character: CharacterId;
  matchRuleset: MatchRulesetConfig;
  arenaSelection: ArenaMapSelection;
  hasSavedCustomMap: boolean;
  ctfClassId: CtfClassId;
  ctfMapId: CtfMapLayoutId;
  ctfTargetCaptures: number;
  escortPlayerTeam: EscortTeamId;
  hotPotatoConfig: HotPotatoConfig;
  onChangeHotPotatoConfig: (patch: Partial<HotPotatoConfig>) => void;
  onSelectEscortTeam: (team: EscortTeamId) => void;
  onSelectQuality: (q: QualityLevel) => void;
  onSelectMode: (mode: GameModeId) => void;
  onSelectCharacter: (charId: CharacterId) => void;
  onSelectSkin: (skinId: CharacterSkinId) => void;
  onToggleLocalP2: (val: boolean) => void;
  onSelectP2Character: (charId: CharacterId) => void;
  onChangeMatchRuleset: (ruleset: MatchRulesetConfig) => void;
  onChangeArenaSelection: (selection: ArenaMapSelection) => void;
  onSelectCtfClass: (classId: CtfClassId) => void;
  onSelectCtfMap: (mapId: CtfMapLayoutId) => void;
  onSelectCtfTargetCaptures: (captures: number) => void;
  onStartGame: () => void;
  onResumeSavedGame: () => void;
  onOpenMapEditor: () => void;
  onOpenCommunityMaps: () => void;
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
  selectedMode,
  selectedCharacter,
  selectedSkin,
  localP2Enabled,
  localP2Character,
  matchRuleset,
  arenaSelection,
  hasSavedCustomMap,
  ctfClassId,
  ctfMapId,
  ctfTargetCaptures,
  escortPlayerTeam,
  hotPotatoConfig,
  onChangeHotPotatoConfig,
  onSelectEscortTeam,
  onSelectQuality,
  onSelectMode,
  onSelectCharacter,
  onSelectSkin,
  onToggleLocalP2,
  onSelectP2Character,
  onChangeMatchRuleset,
  onChangeArenaSelection,
  onSelectCtfClass,
  onSelectCtfMap,
  onSelectCtfTargetCaptures,
  onStartGame,
  onResumeSavedGame,
  onOpenMapEditor,
  onOpenCommunityMaps,
  onToggleFullscreen,
}) => {
  const [activeTab, setActiveTab] = useState<'play' | 'leaderboard'>('play');
  const [showCustomRules, setShowCustomRules] = useState(false);
  const activeModeDef = GAME_MODE_DEFS[selectedMode];
  const selectedCtfClass = CTF_CLASSES[ctfClassId];
  const charDef = getCharacterDef(selectedCharacter);
  const skinDef = getSkinDef(selectedSkin);
  const p2CharDef = getCharacterDef(localP2Character);

  return (
    <div
      className="fixed inset-0 z-25 flex items-center justify-center p-2 sm:p-6 bg-[#070a14]/65 overflow-y-auto"
      role="dialog"
      aria-label="Menú principal Bomberman"
    >
      <div className="w-full max-w-[540px] sm:max-w-[580px] my-auto rounded-2xl bg-[#111728]/96 border border-[#3a4c78] shadow-[0_24px_60px_rgba(0,0,0,0.82),0_6px_0_#070a14] p-3.5 sm:p-5 flex flex-col gap-2.5 text-slate-100">
        {/* Header Title Lockup */}
        <div className="flex items-center justify-between gap-3 pb-3 border-b border-[#243150]">
          <div className="flex items-center gap-3.5 min-w-0">
            <TitleEmblem className="w-12 h-12 sm:w-14 sm:h-14 shrink-0" />
            <div className="min-w-0">
              <h1 className="font-display text-base sm:text-lg tracking-wide text-amber-300 leading-snug drop-shadow-[0_2px_0_#15192b]">
                BOMBERMAN
              </h1>
              <p className="text-[11px] text-slate-300 tracking-wide">
                Arcade Clásico · Arena Táctica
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
        >
          <button
            id="tab-play"
            type="button"
            role="tab"
            aria-selected={activeTab === 'play'}
            onClick={() => setActiveTab('play')}
            className={`py-2 rounded-lg text-xs font-bold tracking-wider whitespace-nowrap transition-colors duration-150 cursor-pointer ${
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
            onClick={() => setActiveTab('leaderboard')}
            className={`py-2 rounded-lg text-xs font-bold tracking-wider whitespace-nowrap flex items-center justify-center gap-1.5 transition-colors duration-150 cursor-pointer ${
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
          <div role="tabpanel" aria-labelledby="tab-leaderboard">
            <Suspense
              fallback={
                <div className="py-10 text-center">
                  <p className="font-display text-[11px] text-amber-300 animate-pulse">CARGANDO CLASIFICACIÓN...</p>
                </div>
              }
            >
              <LeaderboardView currentUser={currentUser} />
            </Suspense>
          </div>
        ) : (
          <div role="tabpanel" aria-labelledby="tab-play" className="flex flex-col gap-3">
            {/* Game Mode Selector */}
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-semibold tracking-wider text-slate-400 uppercase">Modo de juego</span>
                <span className="font-mono-tabular" style={{ color: activeModeDef.accentColor }}>
                  {activeModeDef.tagline}
                </span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5" role="radiogroup" aria-label="Modo de juego">
                {GAME_MODE_ORDER.map((modeId, idx) => {
                  const mDef = GAME_MODE_DEFS[modeId];
                  const selected = selectedMode === modeId;
                  const mobileLastSpan =
                    GAME_MODE_ORDER.length % 2 === 1 && idx === GAME_MODE_ORDER.length - 1
                      ? 'col-span-2 sm:col-span-1'
                      : '';
                  return (
                    <button
                      key={modeId}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => onSelectMode(modeId)}
                      className={`px-2 py-2 rounded-lg border text-left transition cursor-pointer ${mobileLastSpan} ${
                        selected
                          ? 'bg-slate-900 border-amber-400 text-slate-100 shadow-sm'
                          : 'bg-[#0b101d] border-[#243150] text-slate-400 hover:border-slate-600'
                      }`}
                      style={selected ? { borderColor: mDef.accentColor } : undefined}
                    >
                      <div className="text-[11px] font-bold tracking-wide truncate" style={{ color: selected ? mDef.accentColor : undefined }}>
                        {mDef.shortLabel}
                      </div>
                      <div className="text-[9.5px] text-slate-400 truncate">{mDef.name}</div>
                    </button>
                  );
                })}
              </div>
              <p className="text-[10px] text-slate-400 leading-snug px-0.5">
                {activeModeDef.description}
              </p>

              {/* INFECCIÓN FFA 8P Fixed Pure Rules Note */}
              {selectedMode === 'infection' && (
                <div className="pt-1.5 border-t border-[#243150] flex flex-col gap-1" role="note" aria-label="Reglas de Infección FFA 8P">
                  <div className="flex items-center justify-between text-[9.5px] font-mono-tabular">
                    <span className="font-bold uppercase tracking-wider text-lime-300">Reglas puras</span>
                    <span className="text-slate-300">8 Bombers · 1 caja infectada</span>
                  </div>
                  <div className="grid grid-cols-3 gap-1 text-[9px] leading-tight">
                    <div className="px-2 py-1 rounded-lg bg-[#0b101d] border border-[#243150] text-slate-300">
                      <div className="font-bold text-cyan-300">Cura oculta</div>
                      <div>Al salir el Paciente 0, la cura se oculta en un bloque aleatorio.</div>
                    </div>
                    <div className="px-2 py-1 rounded-lg bg-[#0b101d] border border-[#243150] text-slate-300">
                      <div className="font-bold text-rose-300">Caza y escape</div>
                      <div>Stats iguales. Zombis cazan y Bombers rompen bloques buscando la cura.</div>
                    </div>
                    <div className="px-2 py-1 rounded-lg bg-[#0b101d] border border-[#243150] text-slate-300">
                      <div className="font-bold text-emerald-300">Arbustos 3s</div>
                      <div>Si te movés en vegetación alertás cada 3s; quieto sos invisible.</div>
                    </div>
                  </div>
                </div>
              )}

              {/* PAPA CALIENTE Configurable Rules & Arena Selector */}
              {selectedMode === 'hotpotato' && (
                <div className="pt-2 border-t border-[#243150] flex flex-col gap-2" role="group" aria-label="Configuración de Papa Caliente">
                  <div className="flex items-center justify-between gap-2 text-[9.5px] font-mono-tabular">
                    <span className="font-bold uppercase tracking-wider text-orange-300">Configuración de Papa Caliente</span>
                    <span className="text-slate-300">La mecha corre toda la ronda</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <div className="flex flex-col gap-1">
                      <span className="text-[9.5px] font-bold uppercase tracking-wider text-slate-400">Vidas</span>
                      <div
                        className="py-1 px-2 rounded-md font-mono-tabular text-[10px] font-bold border bg-orange-500/15 border-orange-400/60 text-orange-200 text-center"
                        aria-label="1 vida por Bomberman"
                      >
                        1 vida · Eliminación
                      </div>
                    </div>

                    <div className="flex flex-col gap-1">
                      <span className="text-[9.5px] font-bold uppercase tracking-wider text-slate-400">Mecha</span>
                      <div className="flex items-center gap-1" role="radiogroup" aria-label="Duración de la mecha">
                        {HOT_POTATO_FUSE_OPTIONS.map((opt) => {
                          const active = hotPotatoConfig.fuseSec === opt;
                          return (
                            <button
                              key={opt}
                              type="button"
                              role="radio"
                              aria-checked={active}
                              onClick={() => onChangeHotPotatoConfig({ fuseSec: opt })}
                              className={`flex-1 py-1 rounded-md font-mono-tabular text-[10px] font-bold border transition cursor-pointer ${
                                active
                                  ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                                  : 'bg-[#0b101d] border-[#243150] text-slate-400 hover:border-slate-600'
                              }`}
                            >
                              {opt}s
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="flex flex-col gap-1">
                      <span className="text-[9.5px] font-bold uppercase tracking-wider text-slate-400">Rango onda (+)</span>
                      <div className="flex items-center gap-1" role="radiogroup" aria-label="Rango de explosión de transferencia">
                        {HOT_POTATO_BLAST_RANGE_OPTIONS.map((opt) => {
                          const active = hotPotatoConfig.blastRange === opt;
                          return (
                            <button
                              key={opt}
                              type="button"
                              role="radio"
                              aria-checked={active}
                              onClick={() => onChangeHotPotatoConfig({ blastRange: opt })}
                              className={`flex-1 py-1 rounded-md font-mono-tabular text-[10px] font-bold border transition cursor-pointer ${
                                active
                                  ? 'bg-rose-500/20 border-rose-400 text-rose-200'
                                  : 'bg-[#0b101d] border-[#243150] text-slate-400 hover:border-slate-600'
                              }`}
                            >
                              +{opt}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-col gap-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[9.5px] font-bold uppercase tracking-wider text-slate-400">Mapa y obstáculos</span>
                      <span className="text-[9px] text-slate-400 truncate">
                        {getHotPotatoMapDef(hotPotatoConfig.mapId).desc}
                      </span>
                    </div>
                    <div className="grid grid-cols-3 sm:grid-cols-6 gap-1" role="radiogroup" aria-label="Mapa de Papa Caliente">
                      {HOT_POTATO_MAP_OPTIONS.map((opt) => {
                        const active = hotPotatoConfig.mapId === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            title={opt.desc}
                            onClick={() => onChangeHotPotatoConfig({ mapId: opt.id })}
                            className={`px-2 py-1 rounded-md text-[9.5px] font-bold border transition cursor-pointer truncate ${
                              active
                                ? 'bg-orange-500/20 border-orange-400 text-orange-200'
                                : 'bg-[#0b101d] border-[#243150] text-slate-400 hover:border-slate-600'
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-1 text-[9px] leading-tight">
                    <div className="px-2 py-1 rounded-lg bg-[#0b101d] border border-[#243150] text-slate-300">
                      <div className="font-bold text-orange-300">Tiros infinitos</div>
                      <div>El portador lanza sin parar y no tiene dash; quienes escapan sí conservan su dash.</div>
                    </div>
                    <div className="px-2 py-1 rounded-lg bg-[#0b101d] border border-[#243150] text-slate-300">
                      <div className="font-bold text-rose-300">Impacto o onda (+)</div>
                      <div>Se transfiere al pegar directo o dentro de +{hotPotatoConfig.blastRange} casillas al caer.</div>
                    </div>
                    <div className="px-2 py-1 rounded-lg bg-[#0b101d] border border-[#243150] text-slate-300">
                      <div className="font-bold text-amber-300">Mecha por ronda</div>
                      <div>Corre {hotPotatoConfig.fuseSec}s sin reiniciarse al pasarla; vuelve a empezar en cada nueva ronda.</div>
                    </div>
                  </div>
                </div>
              )}

              {/* CTF 4v4 Class Selector + Capture Goal */}
              {selectedMode === 'ctf4v4' && (
                <div className="pt-2.5 border-t border-[#243150] flex flex-col gap-2" role="group" aria-label="Configuración Captura la Bandera">
                  <div className="flex items-center justify-between gap-2 text-[10px]">
                    <span className="font-bold uppercase tracking-wider text-slate-300">
                      Clase Bomberman ({selectedCtfClass.name})
                    </span>
                    <span className="font-mono-tabular font-bold" style={{ color: selectedCtfClass.accentColor }}>
                      {selectedCtfClass.role}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-5 gap-1.5" role="radiogroup" aria-label="Clase táctica CTF">
                    {CTF_CLASS_ORDER.map((cid) => {
                      const cls = CTF_CLASSES[cid];
                      const active = ctfClassId === cid;
                      return (
                        <button
                          key={cid}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() => onSelectCtfClass(cid)}
                          className={`p-2 rounded-lg border text-left transition cursor-pointer flex flex-col gap-0.5 ${
                            active
                              ? 'bg-slate-900 text-slate-100 shadow-sm'
                              : 'bg-[#0b101d] border-[#243150] text-slate-400 hover:border-slate-600'
                          }`}
                          style={active ? { borderColor: cls.accentColor } : undefined}
                        >
                          <div className="text-[10.5px] font-bold tracking-wide truncate" style={{ color: active ? cls.accentColor : undefined }}>
                            {cls.name}
                          </div>
                          <div className="text-[9px] text-emerald-300 leading-tight">{cls.pros}</div>
                          <div className="text-[9px] text-rose-300/90 leading-tight">{cls.cons}</div>
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-0.5">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-300">
                      Capturas para ganar
                    </span>
                    <div className="flex items-center gap-1" role="radiogroup" aria-label="Capturas para ganar">
                      {CTF_TARGET_CAPTURE_OPTIONS.map((opt) => {
                        const active = ctfTargetCaptures === opt;
                        return (
                          <button
                            key={opt}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            onClick={() => onSelectCtfTargetCaptures(opt)}
                            className={`px-2.5 py-1 rounded-md font-mono-tabular text-[10.5px] font-bold border transition cursor-pointer ${
                              active
                                ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                                : 'bg-[#0b101d] border-[#243150] text-slate-400 hover:border-slate-600'
                            }`}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* ESCOLTA 4v4 Team Selector + Tactical Class Picker */}
              {selectedMode === 'escort4v4' && (
                <div className="pt-2.5 border-t border-[#243150] flex flex-col gap-2" role="group" aria-label="Configuración Escolta 4v4">
                  <div className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between text-[10px]">
                      <span className="font-bold uppercase tracking-wider text-slate-300">
                        Elegí tu bando (4 vs 4 con bots tácticos)
                      </span>
                      <span className="font-mono-tabular text-amber-300 font-bold">
                        5 ACTOS · EL REY
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-1.5" role="radiogroup" aria-label="Bando en Escolta">
                      <button
                        type="button"
                        role="radio"
                        aria-checked={escortPlayerTeam === 'alpha'}
                        onClick={() => onSelectEscortTeam('alpha')}
                        className={`p-2 rounded-lg border text-left transition cursor-pointer ${
                          escortPlayerTeam === 'alpha'
                            ? 'bg-sky-950/55 border-sky-400 text-sky-100'
                            : 'bg-[#0b101d] border-[#243150] text-slate-400 hover:border-slate-600'
                        }`}
                      >
                        <div className="text-[11px] font-bold text-sky-300">Escolta · Azul</div>
                        <div className="text-[9.5px] text-slate-300 leading-tight">
                          Protegé la caravana, abrí barricadas y activá el puesto.
                        </div>
                      </button>
                      <button
                        type="button"
                        role="radio"
                        aria-checked={escortPlayerTeam === 'beta'}
                        onClick={() => onSelectEscortTeam('beta')}
                        className={`p-2 rounded-lg border text-left transition cursor-pointer ${
                          escortPlayerTeam === 'beta'
                            ? 'bg-rose-950/55 border-rose-400 text-rose-100'
                            : 'bg-[#0b101d] border-[#243150] text-slate-400 hover:border-slate-600'
                        }`}
                      >
                        <div className="text-[11px] font-bold text-rose-300">Defensor · Rojo</div>
                        <div className="text-[9.5px] text-slate-300 leading-tight">
                          Emboscá, frená la vía e infiltráte atrás para retrasar la caravana.
                        </div>
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2 text-[10px]">
                    <span className="font-bold uppercase tracking-wider text-slate-300">
                      Clase Bomberman ({selectedCtfClass.name})
                    </span>
                    <span className="font-mono-tabular font-bold" style={{ color: selectedCtfClass.accentColor }}>
                      {selectedCtfClass.role}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-5 gap-1.5" role="radiogroup" aria-label="Clase táctica Escolta">
                    {CTF_CLASS_ORDER.map((cid) => {
                      const cls = CTF_CLASSES[cid];
                      const active = ctfClassId === cid;
                      return (
                        <button
                          key={cid}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          onClick={() => onSelectCtfClass(cid)}
                          className={`p-2 rounded-lg border text-left transition cursor-pointer flex flex-col gap-0.5 ${
                            active
                              ? 'bg-slate-900 text-slate-100 shadow-sm'
                              : 'bg-[#0b101d] border-[#243150] text-slate-400 hover:border-slate-600'
                          }`}
                          style={active ? { borderColor: cls.accentColor } : undefined}
                        >
                          <div className="text-[10.5px] font-bold tracking-wide truncate" style={{ color: active ? cls.accentColor : undefined }}>
                            {cls.name}
                          </div>
                          <div className="text-[9px] text-emerald-300 leading-tight">{cls.pros}</div>
                          <div className="text-[9px] text-rose-300/90 leading-tight">{cls.cons}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Map & Biome Selector across arena modes (FFA, 2v2, Survival); Co-op, Escolta & Infección use bespoke boards */}
              {selectedMode !== 'roguelike' && selectedMode !== 'coop' && selectedMode !== 'escort4v4' && selectedMode !== 'infection' && (
                <div className="pt-2.5 border-t border-[#243150] flex flex-col gap-1.5" role="group" aria-label="Mapa y bioma">
                  {selectedMode === 'hotpotato' ? null : selectedMode !== 'ctf4v4' ? (
                    <>
                      <div className="flex items-center justify-between text-[10px]">
                        <span className="font-bold uppercase tracking-wider text-slate-300">
                          Mapa{selectedMode === 'battleroyale' ? ' (cuadrado gigante · habitaciones)' : ''}
                        </span>
                        <span className="font-mono-tabular text-sky-300">
                          {arenaSelection.presetId === 'saved_custom' && selectedMode !== 'battleroyale'
                            ? 'Mi Mapa'
                            : getArenaPresetsForMode(selectedMode).find((p) => p.id === arenaSelection.presetId)?.label ?? 'Aleatorio'}
                        </span>
                      </div>
                      <div
                        className={`grid gap-1 ${
                          selectedMode === 'battleroyale' ? 'grid-cols-3 sm:grid-cols-6' : 'grid-cols-4 sm:grid-cols-7'
                        }`}
                        role="radiogroup"
                        aria-label="Arquitectura del mapa"
                      >
                        {getArenaPresetsForMode(selectedMode).map((preset) => {
                          const active = arenaSelection.presetId === preset.id;
                          return (
                            <button
                              key={preset.id}
                              type="button"
                              role="radio"
                              aria-checked={active}
                              title={preset.description}
                              onClick={() =>
                                onChangeArenaSelection({
                                  ...arenaSelection,
                                  presetId: preset.id,
                                })
                              }
                              className={`px-1.5 py-1.5 rounded-lg text-[10px] font-bold border transition cursor-pointer truncate ${
                                active
                                  ? 'bg-sky-500/20 border-sky-400 text-sky-100'
                                  : 'bg-[#0b101d] border-[#243150] text-slate-400 hover:border-slate-600'
                              }`}
                            >
                              {preset.shortLabel}
                            </button>
                          );
                        })}
                        {hasSavedCustomMap && selectedMode !== 'battleroyale' && (
                          <button
                            type="button"
                            role="radio"
                            aria-checked={arenaSelection.presetId === 'saved_custom'}
                            title="Jugar con tu mapa guardado en el Editor"
                            onClick={() =>
                              onChangeArenaSelection({
                                ...arenaSelection,
                                presetId: 'saved_custom',
                              })
                            }
                            className={`px-1.5 py-1.5 rounded-lg text-[10px] font-bold border transition cursor-pointer truncate col-span-2 sm:col-span-7 ${
                              arenaSelection.presetId === 'saved_custom'
                                ? 'bg-emerald-500/20 border-emerald-400 text-emerald-100'
                                : 'bg-[#0b101d] border-[#243150] text-emerald-300/80 hover:border-emerald-500/60'
                            }`}
                          >
                            Usar mi mapa guardado del Editor
                          </button>
                        )}
                      </div>
                    </>
                  ) : (
                    <>
                      {(() => {
                        const activeCtfMap = getCtfMapLayoutDef(ctfMapId);
                        return (
                          <>
                            <div className="flex items-center justify-between text-[10px]">
                              <span className="font-bold uppercase tracking-wider text-slate-300">
                                Arena Táctica CTF ({activeCtfMap.sizeLabel})
                              </span>
                              <span className="font-mono-tabular text-cyan-300">
                                {activeCtfMap.label}
                              </span>
                            </div>
                            <div
                              className="grid grid-cols-3 sm:grid-cols-6 gap-1"
                              role="radiogroup"
                              aria-label="Mapa estratégico CTF"
                            >
                              {CTF_MAP_LAYOUT_ORDER.map((mid) => {
                                const mDef = CTF_MAP_LAYOUTS[mid];
                                const active = ctfMapId === mid;
                                return (
                                  <button
                                    key={mid}
                                    type="button"
                                    role="radio"
                                    aria-checked={active}
                                    title={`${mDef.label} (${mDef.sizeLabel}): ${mDef.strategyHint}`}
                                    onClick={() => onSelectCtfMap(mid)}
                                    className={`px-1.5 py-1.5 rounded-lg text-[10px] font-bold border transition cursor-pointer truncate ${
                                      active
                                        ? 'bg-cyan-500/20 border-cyan-400 text-cyan-100'
                                        : 'bg-[#0b101d] border-[#243150] text-slate-400 hover:border-slate-600'
                                    }`}
                                  >
                                    {mDef.shortLabel}
                                  </button>
                                );
                              })}
                            </div>
                            <p className="text-[9.5px] text-slate-400 leading-snug">
                              {activeCtfMap.strategyHint}
                            </p>
                          </>
                        );
                      })()}
                    </>
                  )}

                  {(selectedMode === 'ctf4v4' || selectedMode === 'hotpotato' || arenaSelection.presetId !== 'saved_custom') && (
                    <div className="flex flex-col gap-1 pt-0.5">
                      <span className="text-[9.5px] font-bold uppercase tracking-wider text-slate-400">Bioma</span>
                      <div className="grid grid-cols-4 sm:grid-cols-8 gap-1" role="radiogroup" aria-label="Bioma del mapa">
                        <button
                          type="button"
                          role="radio"
                          aria-checked={arenaSelection.biomeChoice === 'auto'}
                          onClick={() =>
                            onChangeArenaSelection({
                              ...arenaSelection,
                              biomeChoice: 'auto',
                            })
                          }
                          className={`px-1 py-1 rounded-md text-[9.5px] font-bold border transition cursor-pointer truncate text-center ${
                            arenaSelection.biomeChoice === 'auto'
                              ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                              : 'bg-[#0b101d] border-[#243150] text-slate-400 hover:border-slate-600'
                          }`}
                        >
                          Auto
                        </button>
                        {WORLD_BIOMES.map((biome) => {
                          const active = arenaSelection.biomeChoice === biome.wallTheme;
                          const shortTag = biome.wallTheme === 'obsidian' ? 'OBSID.' : biome.shortLabel;
                          return (
                            <button
                              key={biome.wallTheme}
                              type="button"
                              role="radio"
                              aria-checked={active}
                              title={biome.name}
                              onClick={() =>
                                onChangeArenaSelection({
                                  ...arenaSelection,
                                  biomeChoice: biome.wallTheme,
                                })
                              }
                              className={`px-1 py-1 rounded-md text-[9px] font-bold border flex items-center justify-center gap-0.5 transition cursor-pointer truncate ${
                                active
                                  ? 'bg-slate-900 text-slate-100'
                                  : 'bg-[#0b101d] border-[#243150] text-slate-400 hover:border-slate-600'
                              }`}
                              style={active ? { borderColor: biome.accentColor, color: biome.accentColor } : undefined}
                            >
                              <span
                                className="w-1.5 h-1.5 rounded-full shrink-0"
                                style={{ backgroundColor: biome.accentColor }}
                              />
                              <span className="truncate">{shortTag}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {selectedMode !== 'ctf4v4' && selectedMode !== 'escort4v4' && selectedMode !== 'infection' && selectedMode !== 'hotpotato' ? (
              <div className="pt-2.5 border-t border-[#243150] flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-300">
                    Reglas: <span className="text-amber-300">
                      {matchRuleset.presetId !== 'custom' && matchRuleset.presetId in MATCH_RULESET_PRESETS
                        ? MATCH_RULESET_PRESETS[matchRuleset.presetId].label
                        : 'Personalizado'}
                    </span>
                    {(selectedMode === 'ffa' || selectedMode === 'teams2v2' || selectedMode === 'battleroyale') && (
                      <span className="text-slate-400 font-normal ml-1.5">
                        {selectedMode === 'battleroyale'
                          ? 'Tormenta lenta · 1 vida · Base igual (drops)'
                          : `${matchRuleset.matchDurationSec === 0 ? '∞' : `${matchRuleset.matchDurationSec}s`} · ${matchRuleset.startingLives} vidas · B${matchRuleset.startingBombs}/A${matchRuleset.startingRange}`}
                      </span>
                    )}
                  </span>
                  {(selectedMode === 'ffa' || selectedMode === 'teams2v2' || selectedMode === 'battleroyale') && (
                    <button
                      type="button"
                      onClick={() => setShowCustomRules((v) => !v)}
                      className="text-[10px] font-bold text-sky-300 hover:text-sky-200 cursor-pointer shrink-0"
                    >
                      {showCustomRules ? 'Ocultar ▲' : 'Ajustar ▼'}
                    </button>
                  )}
                </div>

                {/* Quick classic/modern toggles available before every match */}
                <div className="flex flex-wrap gap-1" role="group" aria-label="Mecánicas rápidas de Bomberman">
                  {(
                    [
                      { key: 'skullsEnabled', label: 'Calaveras', activeCls: 'bg-purple-500/20 border-purple-400 text-purple-200' },
                      { key: 'itemBurnEnabled', label: 'Quemar ítems', activeCls: 'bg-orange-500/20 border-orange-400 text-orange-200' },
                      { key: 'rubberBombsEnabled', label: 'Bomba goma', activeCls: 'bg-fuchsia-500/20 border-fuchsia-400 text-fuchsia-200' },
                      { key: 'lineBombEnabled', label: 'Bomba línea', activeCls: 'bg-amber-500/20 border-amber-400 text-amber-200' },
                    ] as const
                  ).map((item) => {
                    const enabled = matchRuleset[item.key] !== false;
                    return (
                      <button
                        key={item.key}
                        type="button"
                        aria-pressed={enabled}
                        onClick={() =>
                          onChangeMatchRuleset({
                            ...matchRuleset,
                            presetId: 'custom',
                            [item.key]: !enabled,
                          })
                        }
                        className={`px-2 py-0.5 rounded-md text-[10px] font-bold border transition cursor-pointer inline-flex items-center gap-1 ${
                          enabled
                            ? item.activeCls
                            : 'bg-slate-950 border-slate-700 text-slate-500 hover:border-slate-500'
                        }`}
                      >
                        <span className={enabled ? '' : 'line-through'}>{item.label}</span>
                        <span className="font-mono-tabular text-[8.5px] opacity-80">
                          {enabled ? 'ON' : 'OFF'}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {(selectedMode === 'ffa' || selectedMode === 'teams2v2' || selectedMode === 'battleroyale') && (
                  <>
                    <div className="flex flex-wrap gap-1 pt-0.5">
                      {MATCH_RULESET_PRESET_ORDER.map((pid) => {
                        const preset = MATCH_RULESET_PRESETS[pid];
                        const active = matchRuleset.presetId === pid;
                        return (
                          <button
                            key={pid}
                            type="button"
                            onClick={() => onChangeMatchRuleset({ ...preset.config })}
                            className={`px-2 py-0.5 rounded-md text-[10px] font-bold border transition cursor-pointer ${
                              active
                                ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                                : 'bg-slate-950 border-slate-800 text-slate-400 hover:border-slate-600'
                            }`}
                            title={preset.hint}
                          >
                            {preset.label}
                          </button>
                        );
                      })}
                    </div>

                    {showCustomRules && (
                      <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 pt-1.5 border-t border-slate-800 text-[10px]">
                      {selectedMode === 'battleroyale' ? (
                        <div className="flex flex-col gap-0.5 text-slate-300 justify-center">
                          <span>Cierre de zona: <strong className="text-fuchsia-300">Tormenta + Bloques</strong></span>
                          <span className="text-[9.5px] text-slate-400">3 fases circulares y colapso final</span>
                        </div>
                      ) : (
                        <label className="flex flex-col gap-0.5 text-slate-300">
                          <span>Duración: <strong>{matchRuleset.matchDurationSec === 0 ? 'Sin límite' : `${matchRuleset.matchDurationSec}s`}</strong></span>
                          <input
                            type="range"
                            min={0}
                            max={300}
                            step={30}
                            value={matchRuleset.matchDurationSec}
                            onChange={(e) =>
                              onChangeMatchRuleset({
                                ...matchRuleset,
                                presetId: 'custom',
                                matchDurationSec: Number(e.target.value),
                              })
                            }
                          />
                        </label>
                      )}
                      {selectedMode === 'battleroyale' ? (
                        <div className="flex flex-col gap-0.5 text-slate-300 justify-center">
                          <span>Vidas: <strong className="text-amber-300">1 vida (justo)</strong></span>
                          <span className="text-[9.5px] text-slate-400">Stats base iguales · Sin agarrar/patear/lanzar</span>
                        </div>
                      ) : (
                        <>
                          <label className="flex flex-col gap-0.5 text-slate-300">
                            <span>Vidas iniciales: <strong>{matchRuleset.startingLives}</strong></span>
                            <input
                              type="range"
                              min={1}
                              max={5}
                              step={1}
                              value={matchRuleset.startingLives}
                              onChange={(e) =>
                                onChangeMatchRuleset({
                                  ...matchRuleset,
                                  presetId: 'custom',
                                  startingLives: Number(e.target.value),
                                })
                              }
                            />
                          </label>
                          <label className="flex flex-col gap-0.5 text-slate-300">
                            <span>Bombas / Alcance: <strong>{matchRuleset.startingBombs} / {matchRuleset.startingRange}</strong></span>
                            <div className="flex gap-1">
                              <input
                                type="range"
                                min={1}
                                max={5}
                                value={matchRuleset.startingBombs}
                                className="w-1/2"
                                onChange={(e) =>
                                  onChangeMatchRuleset({
                                    ...matchRuleset,
                                    presetId: 'custom',
                                    startingBombs: Number(e.target.value),
                                  })
                                }
                              />
                              <input
                                type="range"
                                min={1}
                                max={6}
                                value={matchRuleset.startingRange}
                                className="w-1/2"
                                onChange={(e) =>
                                  onChangeMatchRuleset({
                                    ...matchRuleset,
                                    presetId: 'custom',
                                    startingRange: Number(e.target.value),
                                  })
                                }
                              />
                            </div>
                          </label>
                        </>
                      )}
                      <label className="flex flex-col gap-0.5 text-slate-300">
                        <span>Drop mejoras: <strong>{Math.round(matchRuleset.powerupDropRate * 100)}%</strong></span>
                        <input
                          type="range"
                          min={0}
                          max={90}
                          step={5}
                          value={Math.round(matchRuleset.powerupDropRate * 100)}
                          onChange={(e) =>
                            onChangeMatchRuleset({
                              ...matchRuleset,
                              presetId: 'custom',
                              powerupDropRate: Number(e.target.value) / 100,
                            })
                          }
                        />
                      </label>
                      <label className="flex items-center gap-1.5 text-slate-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={matchRuleset.friendlyFire}
                          onChange={(e) =>
                            onChangeMatchRuleset({
                              ...matchRuleset,
                              presetId: 'custom',
                              friendlyFire: e.target.checked,
                            })
                          }
                        />
                        <span>Fuego amigo</span>
                      </label>
                      <label className="flex items-center gap-1.5 text-slate-300 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={matchRuleset.suddenDeathEnabled}
                          onChange={(e) =>
                            onChangeMatchRuleset({
                              ...matchRuleset,
                              presetId: 'custom',
                              suddenDeathEnabled: e.target.checked,
                            })
                          }
                        />
                        <span>Muerte súbita</span>
                      </label>
                      </div>
                    )}
                  </>
                )}
              </div>
              ) : selectedMode === 'ctf4v4' || selectedMode === 'escort4v4' ? (
                <div className="pt-2 border-t border-[#243150] flex items-center justify-between text-[10px] font-mono-tabular text-slate-300">
                  <span>4v4 · Reaparición infinita</span>
                  <span className="text-cyan-300">Sin power-ups en mapa · Clases fijas</span>
                </div>
              ) : null}
            </div>

            {/* Character Selector */}
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-semibold tracking-wider text-slate-400 uppercase">Personaje P1 ({charDef.name})</span>
                <span className="font-mono-tabular" style={{ color: charDef.palette.accent }}>
                  {charDef.role}
                </span>
              </div>
              <div className="grid grid-cols-4 gap-1.5" role="radiogroup" aria-label="Selección de personaje">
                {CHARACTER_ORDER.map((cid) => {
                  const c = CHARACTER_ROSTER[cid];
                  const selected = selectedCharacter === cid;
                  return (
                    <button
                      key={cid}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => onSelectCharacter(cid)}
                      className={`py-2 px-1.5 rounded-lg border flex flex-col items-center gap-1.5 transition-colors duration-150 cursor-pointer ${
                        selected
                          ? 'bg-slate-900 border-amber-400 text-amber-100 shadow-sm'
                          : 'bg-[#0b101d] border-[#243150] text-slate-300 hover:border-slate-500'
                      }`}
                      style={selected ? { borderColor: c.palette.accent } : undefined}
                    >
                      <CharacterAvatar characterId={cid} className="w-10 h-10 sm:w-11 sm:h-11" />
                      <span className="text-[11px] font-bold tracking-tight whitespace-nowrap" style={{ color: selected ? c.palette.accent : undefined }}>
                        {c.name}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Alternate Palette / Skin Selector */}
              <div className="flex flex-col gap-1 pt-1">
                <div className="flex items-center justify-between text-[10px]">
                  <span className="font-semibold tracking-wider text-slate-400 uppercase">Paleta / Skin</span>
                  <span className="font-mono-tabular" style={{ color: skinDef.accent }}>
                    {skinDef.label}
                  </span>
                </div>
                <div className="grid grid-cols-5 gap-1.5" role="radiogroup" aria-label="Paleta del personaje">
                  {CHARACTER_SKIN_ORDER.map((sid) => {
                    const sk = CHARACTER_SKINS[sid];
                    const selected = selectedSkin === sid;
                    return (
                      <button
                        key={sid}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        aria-label={`Skin ${sk.label}`}
                        onClick={() => onSelectSkin(sid)}
                        className={`px-1 py-1.5 rounded-lg border flex flex-col items-center gap-1 transition cursor-pointer ${
                          selected
                            ? 'bg-slate-900 text-slate-100 shadow-sm'
                            : 'bg-[#0b101d] border-[#243150] text-slate-400 hover:border-slate-600'
                        }`}
                        style={selected ? { borderColor: sk.accent } : undefined}
                      >
                        <span
                          className="w-4 h-4 rounded-full border border-white/25"
                          style={{
                            background: `linear-gradient(135deg, ${sk.swatch} 55%, ${sk.accent} 100%)`,
                          }}
                        />
                        <span className="text-[9px] font-bold tracking-tight truncate">{sk.shortLabel}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Local 2P Toggle & P2 Character Selector (driven by mode metadata) */}
            {activeModeDef.p2Allowed && (
              <div className="pt-2.5 border-t border-[#243150] flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex flex-col min-w-0">
                    <span className="text-[11px] font-bold text-slate-200">
                      Jugador 2 Local · <span style={{ color: activeModeDef.accentColor }}>{activeModeDef.p2RoleLabel}</span>
                    </span>
                    <span className="text-[9.5px] text-slate-400">J1: WASD+Espacio · J2: Flechas+Enter</span>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={localP2Enabled}
                    onClick={() => onToggleLocalP2(!localP2Enabled)}
                    className={`px-3 py-1 rounded-lg text-xs font-bold border transition cursor-pointer ${
                      localP2Enabled
                        ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                        : 'bg-slate-900 border-slate-700 text-slate-400'
                    }`}
                  >
                    {localP2Enabled ? 'SÍ (2P)' : 'NO (BOT)'}
                  </button>
                </div>

                {localP2Enabled && (
                  <div className="flex flex-col gap-1 pt-1 border-t border-slate-800">
                    <span className="text-[10px] font-semibold text-slate-400 uppercase">
                      Personaje J2 ({p2CharDef.name})
                    </span>
                    <div className="grid grid-cols-4 gap-1">
                      {CHARACTER_ORDER.map((cid) => {
                        const c = CHARACTER_ROSTER[cid];
                        const selected = localP2Character === cid;
                        return (
                          <button
                            key={cid}
                            type="button"
                            onClick={() => onSelectP2Character(cid)}
                            className={`p-1 rounded border flex items-center justify-center gap-1 transition cursor-pointer ${
                              selected
                                ? 'bg-sky-500/20 border-sky-400 text-sky-200'
                                : 'bg-[#070b14] border-slate-800 text-slate-400'
                            }`}
                          >
                            <CharacterAvatar characterId={cid} className="w-5 h-5" />
                            <span className="text-[9.5px] font-bold truncate">{c.shortName}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Quality Selector */}
            <div className="flex flex-col gap-1">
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
                      onClick={() => onSelectQuality(opt.id)}
                      className={`px-2 py-1.5 rounded-lg border text-center transition cursor-pointer ${
                        selected
                          ? 'bg-amber-500/20 border-amber-400 text-amber-100'
                          : 'bg-[#0b101d] border-[#243150] text-slate-400 hover:border-slate-600'
                      }`}
                    >
                      <div className="text-[11px] font-bold tracking-wide">{opt.label}</div>
                      <div className="text-[9.5px] opacity-80">{opt.hint}</div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Primary Actions */}
        <div className="flex flex-col gap-2 pt-0.5">
          {hasSavedGame && selectedMode === 'roguelike' && (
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
            data-title-start="true"
            onClick={(e) => {
              e.currentTarget.blur();
              onStartGame();
            }}
            className="w-full py-3 px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#12182b] font-display text-xs tracking-wider whitespace-nowrap shadow-[0_4px_0_#b45309] active:translate-y-0.5 active:shadow-[0_2px_0_#b45309] transition-transform duration-150 cursor-pointer"
            style={{ backgroundColor: activeModeDef.accentColor }}
          >
            EMPEZAR {activeModeDef.name.toUpperCase()}
          </button>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onOpenMapEditor}
              className="w-full rounded-xl border border-sky-400/45 bg-sky-500/10 px-3 py-2.5 text-[11px] font-bold tracking-wider whitespace-nowrap text-sky-200 transition-colors duration-150 hover:bg-sky-500/20 cursor-pointer"
            >
              EDITOR DE MAPAS
            </button>
            <button
              type="button"
              onClick={onOpenCommunityMaps}
              className="w-full rounded-xl border border-emerald-400/45 bg-emerald-500/10 px-3 py-2.5 text-[11px] font-bold tracking-wider whitespace-nowrap text-emerald-200 transition-colors duration-150 hover:bg-emerald-500/20 cursor-pointer"
            >
              COMUNIDAD / MAPAS
            </button>
          </div>
        </div>

        {/* Concise Flat Keybind Strip */}
        {selectedMode === 'hotpotato' ? (
          <div
            className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-[10px] text-slate-400 pt-1.5 border-t border-[#243150]"
            aria-label="Controles Papa Caliente: WASD, Espacio, Shift, C"
          >
            <span><strong className="text-slate-200">WASD</strong> Mover</span>
            <span><strong className="text-orange-300">ESPACIO</strong> Lanzar papa (infinito)</span>
            <span><strong className="text-slate-200">SHIFT</strong> Impulso</span>
            <span><strong className="text-slate-200">C</strong> Cámara</span>
          </div>
        ) : (
          <div
            className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-[10px] text-slate-400 pt-1.5 border-t border-[#243150]"
            aria-label="Controles: WASD, Espacio, Q, R, V, Shift, E, C"
          >
            <span><strong className="text-slate-200">WASD</strong> Mover</span>
            <span><strong className="text-slate-200">ESPACIO</strong> Bomba</span>
            <span><strong className="text-slate-200">Q</strong> Tipo</span>
            <span><strong className="text-slate-200">R</strong> Detonar/Frenar</span>
            <span><strong className="text-slate-200">V</strong> Línea</span>
            <span><strong className="text-slate-200">SHIFT</strong> Habilidad</span>
            <span><strong className="text-slate-200">E</strong> Montura</span>
            <span><strong className="text-slate-200">C</strong> Cámara</span>
          </div>
        )}
      </div>
    </div>
  );
};
