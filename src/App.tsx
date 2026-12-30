import React, { useEffect, useRef, useState } from 'react';
import { User as FirebaseUser } from 'firebase/auth';
import { GameSimulation, ToastNotice } from './engine/GameSimulation';
import { audioController } from './engine/audioController';
import { loginWithGoogle, subscribeToAuth } from './firebase/authService';
import { RunSubmissionPayload, submitRunToLeaderboard } from './firebase/leaderboardService';
import { CharacterId, CharacterSkinId, CtfClassId, CtfMapLayoutId, EscortTeamId, GameModeId, GameSummary, HudSnapshot, QualityLevel } from './game/types';
import { CTF_DEFAULT_TARGET_CAPTURES, CTF_MAP_LAYOUTS } from './game/ctf';
import { getSavedSkinForCharacter } from './game/skins';
import { GameOverModal, PauseModal } from './components/Modals';
import { ArcadeScoreboardBar, PlayingHud } from './components/PlayingHud';
import { TitleScreen } from './components/TitleScreen';
import { BiomePizzaSelector } from './components/BiomePizzaSelector';
import { MapEditor } from './components/MapEditor';
import { CommunityMapsModal } from './components/CommunityMapsModal';
import type { CustomMapData } from './game/mapEditor';
import {
  getSavedArenaCustomMap,
  isArenaPresetAllowedForMode,
  isSavedArenaMapAvailable,
  loadSavedArenaSelection,
  saveArenaSelection,
  type ArenaMapSelection,
} from './game/arenaMaps';
import { loadSavedMatchRuleset, saveMatchRuleset, type MatchRulesetConfig } from './game/modes';

function readInitialQuality(): QualityLevel {
  try {
    const q = localStorage.getItem('bombermanQualityV63');
    if (q === 'low' || q === 'medium' || q === 'high') return q;
  } catch {
    // ignore
  }
  return 'medium';
}

export const App: React.FC = () => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const simRef = useRef<GameSimulation | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const lastLaunchRef = useRef<
    | { kind: 'adventure'; gameMode: GameModeId; startLevel: number }
    | { kind: 'custom_map'; customMap: CustomMapData; gameMode: GameModeId; ruleset: MatchRulesetConfig | null }
    | { kind: 'editor_test'; customMap: CustomMapData; targetLevel: number }
    | null
  >(null);

  const [currentUser, setCurrentUser] = useState<FirebaseUser | null>(null);
  const [hud, setHud] = useState<HudSnapshot | null>(null);
  const [initialQuality] = useState<QualityLevel>(() => readInitialQuality());
  const [hasSavedGame, setHasSavedGame] = useState(false);
  const [isInfoOpen, setIsInfoOpen] = useState(false);
  const [isMuted, setIsMuted] = useState(() => audioController.isMuted());
  const [musicVolume, setMusicVolume] = useState(() => audioController.getMusicVolume());
  const [sfxVolume, setSfxVolume] = useState(() => audioController.getSfxVolume());
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [toast, setToast] = useState<ToastNotice | null>(null);

  const [selectedMode, setSelectedMode] = useState<GameModeId>('roguelike');
  const [selectedCharacter, setSelectedCharacter] = useState<CharacterId>('classic');
  const [selectedSkin, setSelectedSkin] = useState<CharacterSkinId>(() =>
    getSavedSkinForCharacter('classic')
  );
  const [localP2Enabled, setLocalP2Enabled] = useState(false);
  const [localP2Character, setLocalP2Character] = useState<CharacterId>('ignis');
  const [showBiomeSelector, setShowBiomeSelector] = useState(false);
  const [showMapEditor, setShowMapEditor] = useState(false);
  const [showCommunityMaps, setShowCommunityMaps] = useState(false);
  const [editorInitialMap, setEditorInitialMap] = useState<CustomMapData | undefined>(undefined);
  const [matchRuleset, setMatchRuleset] = useState<MatchRulesetConfig>(() =>
    loadSavedMatchRuleset('ffa')
  );
  const [arenaSelection, setArenaSelection] = useState<ArenaMapSelection>(() =>
    loadSavedArenaSelection()
  );
  const [hasSavedCustomMap, setHasSavedCustomMap] = useState<boolean>(() =>
    isSavedArenaMapAvailable()
  );
  const [selectedStartLevel, setSelectedStartLevel] = useState(1);
  const [ctfClassId, setCtfClassId] = useState<CtfClassId>('tactician');
  const [ctfMapId, setCtfMapId] = useState<CtfMapLayoutId>('auto');
  const [ctfTargetCaptures, setCtfTargetCaptures] = useState<number>(CTF_DEFAULT_TARGET_CAPTURES);
  const [escortPlayerTeam, setEscortPlayerTeam] = useState<EscortTeamId>('alpha');

  const [gameSummary, setGameSummary] = useState<GameSummary | null>(null);
  const [lastFinishedPayload, setLastFinishedPayload] = useState<RunSubmissionPayload | null>(null);
  const [submissionStatus, setSubmissionStatus] = useState<'idle' | 'sending' | 'saved' | 'pending'>('idle');

  // Mirror state machine to document.body.dataset.state
  useEffect(() => {
    const phase = hud?.phase ?? 'title';
    document.body.dataset.state = phase;
  }, [hud?.phase]);

  // Track Fullscreen API
  useEffect(() => {
    const onFsChange = () => {
      const doc = document as Document & { webkitFullscreenElement?: Element };
      setIsFullscreen(Boolean(document.fullscreenElement || doc.webkitFullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    document.addEventListener('webkitfullscreenchange', onFsChange);
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
      document.removeEventListener('webkitfullscreenchange', onFsChange);
    };
  }, []);

  // Initialize 2D Canvas simulation & Auth listener once
  useEffect(() => {
    const mountEl = mountRef.current;
    if (!mountEl) return;

    const sim = new GameSimulation(mountEl, {
      onHudChange: (snapshot) => {
        setHud(snapshot);
        setIsMuted(audioController.isMuted());
        setHasSavedGame(sim.hasSavedGame());
        if (snapshot.phase !== 'playing') {
          setIsInfoOpen(false);
        }
      },
      onToast: (nextToast) => {
        setToast(nextToast);
        if (toastTimerRef.current !== null) {
          window.clearTimeout(toastTimerRef.current);
        }
        toastTimerRef.current = window.setTimeout(() => {
          setToast(null);
        }, 2600);
      },
      onToggleInfoShortcut: () => {
        setIsInfoOpen((prev) => !prev);
      },
      onGameFinished: (summary) => {
        setGameSummary(summary);
        const skipsLeaderboard =
          summary.sessionKind === 'custom_map' || summary.sessionKind === 'editor_test';
        if (skipsLeaderboard) {
          setLastFinishedPayload(null);
          setSubmissionStatus('idle');
          return;
        }
        const payload: RunSubmissionPayload = {
          score: summary.score,
          depth: summary.level,
          runTimeFormatted: summary.runTimeFormatted,
          kills: summary.kills,
          coins: 0,
          relicsCount: 0,
          causeOfDeath: summary.causeOfDeath,
        };
        setLastFinishedPayload(payload);
        setSubmissionStatus('sending');
        submitRunToLeaderboard(payload)
          .then((ok) => setSubmissionStatus(ok ? 'saved' : 'pending'))
          .catch(() => setSubmissionStatus('pending'));
      },
    });

    simRef.current = sim;
    sim.mount();
    setHasSavedGame(sim.hasSavedGame());
    setHud(sim.getHudSnapshot());

    // Support ?autostart=1 (and optional &mode=...&char=...&level=N) for automated test launches
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      const requestedLevel = Number(params.get('level') || 1);
      const reqMode = (params.get('mode') as GameModeId) || 'roguelike';
      const reqChar = (params.get('char') as CharacterId) || 'classic';
      const reqCtfClass = (params.get('ctfClass') as CtfClassId) || 'tactician';
      const rawCtfMap = params.get('ctfMap') as CtfMapLayoutId | null;
      const reqCtfMap: CtfMapLayoutId = rawCtfMap && rawCtfMap in CTF_MAP_LAYOUTS ? rawCtfMap : 'auto';
      const reqCtfTarget = Number(params.get('ctfTarget') || CTF_DEFAULT_TARGET_CAPTURES);
      setSelectedMode(reqMode);
      setSelectedCharacter(reqChar);
      setCtfClassId(reqCtfClass);
      setCtfMapId(reqCtfMap);
      if (Number.isFinite(reqCtfTarget) && reqCtfTarget >= 1) {
        setCtfTargetCaptures(Math.round(reqCtfTarget));
      }
      sim.startNewGame({
        initialLevel: Number.isFinite(requestedLevel) && requestedLevel >= 1 ? Math.floor(requestedLevel) : 1,
        gameMode: reqMode,
        characterId: reqChar,
        ruleset: loadSavedMatchRuleset(reqMode),
        ctfClassId: reqCtfClass,
        ctfMapId: reqCtfMap,
        ctfTargetCaptures: Number.isFinite(reqCtfTarget) && reqCtfTarget >= 1 ? Math.round(reqCtfTarget) : CTF_DEFAULT_TARGET_CAPTURES,
      });
    }

    const unsubscribeAuth = subscribeToAuth((user) => {
      setCurrentUser(user);
    });

    return () => {
      unsubscribeAuth();
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      sim.unmount();
      simRef.current = null;
    };
  }, []);

  const toggleFullscreen = async () => {
    try {
      const doc = document as Document & { webkitFullscreenElement?: Element; webkitExitFullscreen?: () => Promise<void> };
      const root = document.documentElement as HTMLElement & { webkitRequestFullscreen?: () => Promise<void> };
      if (!document.fullscreenElement && !doc.webkitFullscreenElement) {
        if (root.requestFullscreen) await root.requestFullscreen();
        else if (root.webkitRequestFullscreen) await root.webkitRequestFullscreen();
      } else {
        if (document.exitFullscreen) await document.exitFullscreen();
        else if (doc.webkitExitFullscreen) await doc.webkitExitFullscreen();
      }
    } catch {
      // Ignore fullscreen denial in iframes
    }
  };

  const handleLoginAndSubmit = async () => {
    setSubmissionStatus('sending');
    try {
      const user = await loginWithGoogle();
      if (user && lastFinishedPayload) {
        const ok = await submitRunToLeaderboard(lastFinishedPayload);
        setSubmissionStatus(ok ? 'saved' : 'pending');
      } else {
        setSubmissionStatus('pending');
      }
    } catch {
      setSubmissionStatus('pending');
    }
  };

  const handleRetrySubmission = async () => {
    if (!lastFinishedPayload || !currentUser) return;
    setSubmissionStatus('sending');
    try {
      const ok = await submitRunToLeaderboard(lastFinishedPayload);
      setSubmissionStatus(ok ? 'saved' : 'pending');
    } catch {
      setSubmissionStatus('pending');
    }
  };

  const phase = hud?.phase ?? 'title';

  const restartCurrentSession = () => {
    setGameSummary(null);
    const last = lastLaunchRef.current;
    if (last?.kind === 'editor_test') {
      simRef.current?.startLevelEditorMap(last.customMap, last.targetLevel);
      return;
    }
    if (last?.kind === 'custom_map') {
      simRef.current?.startCustomMap(last.customMap, {
        gameMode: last.gameMode,
        localP2: localP2Enabled,
        localP2CharacterId: localP2Character,
        ruleset: last.ruleset,
      });
      return;
    }
    const isArenaMode = selectedMode !== 'roguelike' && selectedMode !== 'coop';
    const isFixedBoardMode = selectedMode === 'ctf4v4' || selectedMode === 'escort4v4';
    const savedCustom =
      isArenaMode && !isFixedBoardMode && arenaSelection.presetId === 'saved_custom'
        ? getSavedArenaCustomMap() ?? undefined
        : undefined;
    simRef.current?.startNewGame({
      initialLevel: selectedStartLevel,
      gameMode: selectedMode,
      characterId: selectedCharacter,
      localP2: localP2Enabled,
      localP2CharacterId: localP2Character,
      ruleset: matchRuleset,
      arenaPresetId: isArenaMode && !isFixedBoardMode ? arenaSelection.presetId : 'auto',
      arenaBiomeChoice: isArenaMode && selectedMode !== 'escort4v4' ? arenaSelection.biomeChoice : 'auto',
      customMap: savedCustom,
      ctfClassId,
      ctfMapId,
      ctfTargetCaptures,
      escortPlayerTeam,
    });
  };

  return (
    <main
      className="relative h-dvh w-screen overflow-hidden bg-[#070a14] select-none"
      aria-label="Bomberman Arcade Expansion"
    >
      {/* Isolated Full-Bleed 2D Canvas Mount */}
      <div
        ref={mountRef}
        id="game-stage"
        tabIndex={0}
        className="fixed inset-0 w-full h-full outline-none"
      />

      {hud && phase === 'playing' && (
        <>
          <ArcadeScoreboardBar
            hud={hud}
            isMuted={isMuted}
            isInfoOpen={isInfoOpen}
            isFullscreen={isFullscreen}
            onHeaderBottomChange={(bottomPx) => simRef.current?.setTopHudInsetPx(bottomPx)}
            onToggleCamera={() => simRef.current?.toggleCameraMode()}
            onTogglePetStance={() => simRef.current?.togglePetStance()}
            onToggleMute={() => {
              const nextMuted = audioController.toggleMute();
              setIsMuted(nextMuted);
            }}
            onToggleInfo={() => setIsInfoOpen((prev) => !prev)}
            onPause={() => simRef.current?.pause()}
            onToggleFullscreen={toggleFullscreen}
          />

          <PlayingHud
            hud={hud}
            isInfoOpen={isInfoOpen}
            toast={toast}
            onToggleGodMode={() => simRef.current?.toggleGodMode()}
            onSelectBombVariant={(variant) => simRef.current?.selectBombVariant(variant)}
            onDetonateRemote={() => simRef.current?.detonateRemoteBombs()}
            onDeployTrap={() => simRef.current?.deployEquippedTrap()}
            onTouchVector={(x, y) => simRef.current?.setTouchVector(x, y)}
            onTouchPrimary={() => simRef.current?.triggerPrimaryAction()}
            onTouchDash={() => simRef.current?.triggerDash()}
            onToggleMountOrCart={() => simRef.current?.togglePetStance()}
            onMountPressStart={() => simRef.current?.startMountActionPress()}
            onMountPressEnd={() => simRef.current?.endMountActionPress()}
            onSpectateStep={(step) => simRef.current?.cycleSpectatorTarget(step)}
            onQuickRematch={restartCurrentSession}
          />
        </>
      )}

      {phase === 'title' && !showBiomeSelector && !showMapEditor && !showCommunityMaps && (
        <TitleScreen
          currentUser={currentUser}
          quality={hud?.quality ?? initialQuality}
          hasSavedGame={hasSavedGame}
          isFullscreen={isFullscreen}
          selectedMode={selectedMode}
          selectedCharacter={selectedCharacter}
          selectedSkin={selectedSkin}
          localP2Enabled={localP2Enabled}
          localP2Character={localP2Character}
          matchRuleset={matchRuleset}
          arenaSelection={arenaSelection}
          hasSavedCustomMap={hasSavedCustomMap}
          ctfClassId={ctfClassId}
          ctfMapId={ctfMapId}
          ctfTargetCaptures={ctfTargetCaptures}
          escortPlayerTeam={escortPlayerTeam}
          onSelectEscortTeam={(team) => {
            setEscortPlayerTeam(team);
            simRef.current?.setMatchConfig({ escortPlayerTeam: team });
          }}
          onSelectQuality={(q: QualityLevel) => simRef.current?.setQuality(q)}
          onSelectMode={(mode) => {
            setSelectedMode(mode);
            if (!isArenaPresetAllowedForMode(arenaSelection.presetId, mode)) {
              const nextSel: ArenaMapSelection = { ...arenaSelection, presetId: 'auto' };
              setArenaSelection(nextSel);
              saveArenaSelection(nextSel);
            }
            simRef.current?.setMatchConfig({ gameMode: mode });
          }}
          onSelectCharacter={(cid) => {
            setSelectedCharacter(cid);
            setSelectedSkin(getSavedSkinForCharacter(cid));
            simRef.current?.setMatchConfig({ characterId: cid });
          }}
          onSelectSkin={(skinId) => {
            setSelectedSkin(skinId);
            simRef.current?.setMatchConfig({ skinId });
          }}
          onToggleLocalP2={(on) => {
            setLocalP2Enabled(on);
            simRef.current?.setMatchConfig({ localP2: on });
          }}
          onSelectP2Character={(cid) => {
            setLocalP2Character(cid);
            simRef.current?.setMatchConfig({ localP2CharacterId: cid });
          }}
          onChangeMatchRuleset={(next) => {
            setMatchRuleset(next);
            saveMatchRuleset(next);
          }}
          onChangeArenaSelection={(next) => {
            setArenaSelection(next);
            saveArenaSelection(next);
          }}
          onSelectCtfClass={(cid) => {
            setCtfClassId(cid);
            simRef.current?.setMatchConfig({ ctfClassId: cid });
          }}
          onSelectCtfMap={(mapId) => {
            setCtfMapId(mapId);
            simRef.current?.setMatchConfig({ ctfMapId: mapId });
          }}
          onSelectCtfTargetCaptures={(val) => {
            setCtfTargetCaptures(val);
            simRef.current?.setMatchConfig({ ctfTargetCaptures: val });
          }}
          onStartGame={() => {
            if (selectedMode === 'roguelike' || selectedMode === 'coop') {
              setShowBiomeSelector(true);
              return;
            }
            setGameSummary(null);
            setSelectedStartLevel(1);
            const isFixedBoardMode = selectedMode === 'ctf4v4' || selectedMode === 'escort4v4';
            const savedCustom =
              selectedMode !== 'battleroyale' && !isFixedBoardMode && arenaSelection.presetId === 'saved_custom'
                ? getSavedArenaCustomMap() ?? undefined
                : undefined;
            lastLaunchRef.current = savedCustom
              ? {
                  kind: 'custom_map',
                  customMap: savedCustom,
                  gameMode: selectedMode,
                  ruleset: savedCustom.defaultRules ?? matchRuleset,
                }
              : { kind: 'adventure', gameMode: selectedMode, startLevel: 1 };
            simRef.current?.startNewGame({
              initialLevel: 1,
              gameMode: selectedMode,
              characterId: selectedCharacter,
              localP2: localP2Enabled,
              localP2CharacterId: localP2Character,
              ruleset: matchRuleset,
              arenaPresetId: isFixedBoardMode ? 'auto' : arenaSelection.presetId,
              arenaBiomeChoice: selectedMode === 'escort4v4' ? 'auto' : arenaSelection.biomeChoice,
              customMap: savedCustom,
              ctfClassId,
              ctfMapId,
              ctfTargetCaptures,
              escortPlayerTeam,
            });
          }}
          onResumeSavedGame={() => {
            setShowBiomeSelector(false);
            setGameSummary(null);
            simRef.current?.resumeSavedGame();
          }}
          onOpenMapEditor={() => {
            setShowBiomeSelector(false);
            setShowCommunityMaps(false);
            setEditorInitialMap(undefined);
            setShowMapEditor(true);
          }}
          onOpenCommunityMaps={() => {
            setShowBiomeSelector(false);
            setShowMapEditor(false);
            setShowCommunityMaps(true);
          }}
          onToggleFullscreen={toggleFullscreen}
        />
      )}

      {phase === 'title' && showCommunityMaps && (
        <CommunityMapsModal
          currentUser={currentUser}
          onClose={() => setShowCommunityMaps(false)}
          onPlayMap={(customMap, recommendedMode) => {
            setShowCommunityMaps(false);
            setGameSummary(null);
            const targetMode = recommendedMode ?? (selectedMode === 'roguelike' ? 'ffa' : selectedMode);
            setSelectedMode(targetMode);
            const appliedRuleset = customMap.defaultRules ?? matchRuleset;
            lastLaunchRef.current = {
              kind: 'custom_map',
              customMap,
              gameMode: targetMode,
              ruleset: appliedRuleset,
            };
            simRef.current?.startCustomMap(customMap, {
              gameMode: targetMode,
              localP2: localP2Enabled,
              localP2CharacterId: localP2Character,
              ruleset: appliedRuleset,
            });
          }}
          onRemixMap={(customMap) => {
            setShowCommunityMaps(false);
            setEditorInitialMap(customMap);
            setShowMapEditor(true);
          }}
        />
      )}

      {phase === 'title' && showMapEditor && (
        <MapEditor
          currentUser={currentUser}
          initialMap={editorInitialMap}
          onBack={() => {
            setEditorInitialMap(undefined);
            setHasSavedCustomMap(isSavedArenaMapAvailable());
            setShowMapEditor(false);
          }}
          onPlay={(customMap: CustomMapData) => {
            setEditorInitialMap(undefined);
            setShowMapEditor(false);
            setGameSummary(null);
            if (typeof customMap.targetLevel === 'number') {
              setSelectedStartLevel(customMap.targetLevel);
              lastLaunchRef.current = {
                kind: 'editor_test',
                customMap,
                targetLevel: customMap.targetLevel,
              };
              simRef.current?.startLevelEditorMap(customMap, customMap.targetLevel);
            } else {
              const appliedRuleset = customMap.defaultRules ?? matchRuleset;
              lastLaunchRef.current = {
                kind: 'custom_map',
                customMap,
                gameMode: selectedMode,
                ruleset: appliedRuleset,
              };
              simRef.current?.startCustomMap(customMap, {
                gameMode: selectedMode,
                ruleset: appliedRuleset,
              });
            }
          }}
        />
      )}

      {phase === 'title' && showBiomeSelector && (
        <BiomePizzaSelector
          selectedMode={selectedMode}
          initialWorldIndex={Math.max(1, Math.floor((selectedStartLevel - 1) / 4) + 1)}
          onBack={() => setShowBiomeSelector(false)}
          onConfirmWorld={(worldIndex) => {
            const startLv = (worldIndex - 1) * 4 + 1;
            setShowBiomeSelector(false);
            setGameSummary(null);
            setSelectedStartLevel(startLv);
            lastLaunchRef.current = { kind: 'adventure', gameMode: selectedMode, startLevel: startLv };
            simRef.current?.startNewGame({
              initialLevel: startLv,
              gameMode: selectedMode,
              characterId: selectedCharacter,
              localP2: localP2Enabled,
              localP2CharacterId: localP2Character,
              ruleset: matchRuleset,
              arenaPresetId: 'auto',
              arenaBiomeChoice: 'auto',
            });
          }}
        />
      )}

      {phase === 'paused' && (
        <PauseModal
          musicVolume={musicVolume}
          sfxVolume={sfxVolume}
          onMusicVolumeChange={(v) => {
            setMusicVolume(v);
            audioController.setMusicVolume(v);
          }}
          onSfxVolumeChange={(v) => {
            setSfxVolume(v);
            audioController.setSfxVolume(v);
            audioController.playPreviewSfx();
          }}
          onResume={() => simRef.current?.resume()}
          onReturnToTitle={() => {
            setGameSummary(null);
            simRef.current?.returnToTitle();
          }}
          onHardReset={() => {
            setGameSummary(null);
            const last = lastLaunchRef.current;
            if (last?.kind === 'editor_test') {
              simRef.current?.startLevelEditorMap(last.customMap, last.targetLevel);
              return;
            }
            if (last?.kind === 'custom_map') {
              simRef.current?.startCustomMap(last.customMap, {
                gameMode: last.gameMode,
                localP2: localP2Enabled,
                localP2CharacterId: localP2Character,
                ruleset: last.ruleset,
              });
              return;
            }
            simRef.current?.hardResetAll();
          }}
        />
      )}

      {phase === 'gameover' && gameSummary && (
        <GameOverModal
          summary={gameSummary}
          currentUser={currentUser}
          submissionStatus={submissionStatus}
          onLoginAndSubmit={handleLoginAndSubmit}
          onRetrySubmission={handleRetrySubmission}
          onRestart={restartCurrentSession}
          onHardReset={() => {
            setGameSummary(null);
            simRef.current?.returnToTitle();
          }}
        />
      )}
    </main>
  );
};

export default App;
