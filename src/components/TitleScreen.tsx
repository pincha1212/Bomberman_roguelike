import React, { useState } from 'react';
import { User as FirebaseUser } from 'firebase/auth';
import { CharacterId, CharacterSkinId, GameModeId, QualityLevel } from '../game/types';
import { CHARACTER_ORDER, CHARACTER_ROSTER, getCharacterDef } from '../game/characters';
import { CHARACTER_SKINS, CHARACTER_SKIN_ORDER, getSkinDef } from '../game/skins';
import {
  GAME_MODE_DEFS,
  GAME_MODE_ORDER,
  MATCH_RULESET_PRESET_ORDER,
  MATCH_RULESET_PRESETS,
  type MatchRulesetConfig,
} from '../game/modes';
import {
  ARENA_MAP_PRESETS,
  type ArenaMapSelection,
} from '../game/arenaMaps';
import { WORLD_BIOMES } from '../game/powerups';
import { AuthBar } from './AuthBar';
import { CharacterAvatar, FullscreenIcon, TitleEmblem, TrophyIcon } from './GameIcons';
import { LeaderboardView } from './LeaderboardView';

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
  onSelectQuality: (q: QualityLevel) => void;
  onSelectMode: (mode: GameModeId) => void;
  onSelectCharacter: (charId: CharacterId) => void;
  onSelectSkin: (skinId: CharacterSkinId) => void;
  onToggleLocalP2: (val: boolean) => void;
  onSelectP2Character: (charId: CharacterId) => void;
  onChangeMatchRuleset: (ruleset: MatchRulesetConfig) => void;
  onChangeArenaSelection: (selection: ArenaMapSelection) => void;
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
  onSelectQuality,
  onSelectMode,
  onSelectCharacter,
  onSelectSkin,
  onToggleLocalP2,
  onSelectP2Character,
  onChangeMatchRuleset,
  onChangeArenaSelection,
  onStartGame,
  onResumeSavedGame,
  onOpenMapEditor,
  onOpenCommunityMaps,
  onToggleFullscreen,
}) => {
  const [activeTab, setActiveTab] = useState<'play' | 'leaderboard'>('play');
  const [showCustomRules, setShowCustomRules] = useState(false);
  const activeModeDef = GAME_MODE_DEFS[selectedMode];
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
            <LeaderboardView currentUser={currentUser} />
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
              <div className="grid grid-cols-2 sm:grid-cols-6 gap-1.5" role="radiogroup" aria-label="Modo de juego">
                {GAME_MODE_ORDER.map((modeId, idx) => {
                  const mDef = GAME_MODE_DEFS[modeId];
                  const selected = selectedMode === modeId;
                  const colSpanClass = idx < 3 ? 'sm:col-span-2' : 'sm:col-span-3';
                  const mobileLastSpan = idx === GAME_MODE_ORDER.length - 1 ? 'col-span-2 sm:col-span-3' : '';
                  return (
                    <button
                      key={modeId}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => onSelectMode(modeId)}
                      className={`px-2 py-2 rounded-lg border text-left transition cursor-pointer ${colSpanClass} ${mobileLastSpan} ${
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

              {/* Map & Biome Selector across arena modes (FFA, 2v2, Survival); Co-op strictly follows Adventure progression */}
              {selectedMode !== 'roguelike' && selectedMode !== 'coop' && (
                <div className="pt-2.5 border-t border-[#243150] flex flex-col gap-1.5" role="group" aria-label="Mapa y bioma">
                  <div className="flex items-center justify-between text-[10px]">
                    <span className="font-bold uppercase tracking-wider text-slate-300">Mapa</span>
                    <span className="font-mono-tabular text-sky-300">
                      {arenaSelection.presetId === 'saved_custom'
                        ? 'Mi Mapa'
                        : ARENA_MAP_PRESETS.find((p) => p.id === arenaSelection.presetId)?.label ?? 'Aleatorio'}
                    </span>
                  </div>
                  <div className="grid grid-cols-4 sm:grid-cols-7 gap-1" role="radiogroup" aria-label="Arquitectura del mapa">
                    {ARENA_MAP_PRESETS.map((preset) => {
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
                    {hasSavedCustomMap && (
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

                  {arenaSelection.presetId !== 'saved_custom' && (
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

              <div className="pt-2.5 border-t border-[#243150] flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-300">
                    Reglas: <span className="text-amber-300">
                      {matchRuleset.presetId !== 'custom' && matchRuleset.presetId in MATCH_RULESET_PRESETS
                        ? MATCH_RULESET_PRESETS[matchRuleset.presetId].label
                        : 'Personalizado'}
                    </span>
                    {(selectedMode === 'ffa' || selectedMode === 'teams2v2') && (
                      <span className="text-slate-400 font-normal ml-1.5">
                        {matchRuleset.matchDurationSec === 0 ? '∞' : `${matchRuleset.matchDurationSec}s`} · {matchRuleset.startingLives} vidas · B{matchRuleset.startingBombs}/A{matchRuleset.startingRange}
                      </span>
                    )}
                  </span>
                  {(selectedMode === 'ffa' || selectedMode === 'teams2v2') && (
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
                        className={`px-2 py-0.5 rounded-md text-[10px] font-bold border transition cursor-pointer ${
                          enabled
                            ? item.activeCls
                            : 'bg-slate-950 border-slate-800 text-slate-500 line-through hover:border-slate-600'
                        }`}
                      >
                        {item.label}
                      </button>
                    );
                  })}
                </div>

                {(selectedMode === 'ffa' || selectedMode === 'teams2v2') && (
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
      </div>
    </div>
  );
};
