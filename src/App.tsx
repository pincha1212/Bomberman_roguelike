import React, { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import type { User as FirebaseUser } from 'firebase/auth';
import type { GameSimulation, ToastNotice } from './engine/GameSimulation';
import { audioController } from './engine/audioController';
import type { RunSubmissionPayload } from './firebase/leaderboardService';
import { CharacterId, CharacterSkinId, CtfClassId, CtfMapLayoutId, EscortTeamId, GameModeId, GameSummary, HudSnapshot, QualityLevel } from './game/types';
import { CTF_DEFAULT_TARGET_CAPTURES, CTF_MAP_LAYOUTS } from './game/ctfConfig';
import { getSavedSkinForCharacter } from './game/skins';
import { TitleScreen } from './components/TitleScreen';
import type { CustomMapData } from './game/mapEditor';
import {
  isArenaPresetAllowedForMode,
  loadSavedArenaSelection,
  saveArenaSelection,
  type ArenaMapSelection,
} from './game/arenaConfig';
import { loadSavedMatchRuleset, saveMatchRuleset, type MatchRulesetConfig } from './game/modes';
import {
  loadSavedHotPotatoConfig,
  normalizeHotPotatoConfig,
  saveHotPotatoConfig,
  type HotPotatoConfig,
} from './game/hotPotato';

const ArcadeScoreboardBar = lazy(() =>
  import('./components/PlayingHud').then((m) => ({ default: m.ArcadeScoreboardBar }))
);
const PlayingHud = lazy(() =>
  import('./components/PlayingHud').then((m) => ({ default: m.PlayingHud }))
);
const PauseModal = lazy(() =>
  import('./components/Modals').then((m) => ({ default: m.PauseModal }))
);
const GameOverModal = lazy(() =>
  import('./components/Modals').then((m) => ({ default: m.GameOverModal }))
);
const BiomePizzaSelector = lazy(() =>
  import('./components/BiomePizzaSelector').then((m) => ({ default: m.BiomePizzaSelector }))
);
const MapEditor = lazy(() =>
  import('./components/MapEditor').then((m) => ({ default: m.MapEditor }))
);
const CommunityMapsModal = lazy(() =>
  import('./components/CommunityMapsModal').then((m) => ({ default: m.CommunityMapsModal }))
);

const OverlayFallback: React.FC<{ label: string }> = ({ label }) => (
  <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#070a14]/85">
    <p className="font-display text-xs tracking-widest text-amber-300 animate-pulse">{label}</p>
  </div>
);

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
  const simPromiseRef = useRef<Promise<GameSimulation | null> | null>(null);
  const isMountedRef = useRef(true);
  const toastTimerRef = useRef<number | null>(null);
  const pendingQualityRef = useRef<QualityLevel | null>(null);
  const pendingMatchConfigRef = useRef<Partial<{
    gameMode: GameModeId;
    characterId: CharacterId;
    skinId: CharacterSkinId;
    localP2: boolean;
    localP2CharacterId: CharacterId;
    ctfClassId: CtfClassId;
    ctfMapId: CtfMapLayoutId;
    ctfTargetCaptures: number;
    escortPlayerTeam: EscortTeamId;
    hotPotatoConfig: Partial<HotPotatoConfig>;
  }>>({});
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
  const [hasSavedCustomMap, setHasSavedCustomMap] = useState<boolean>(false);
  const [selectedStartLevel, setSelectedStartLevel] = useState(1);
  const [ctfClassId, setCtfClassId] = useState<CtfClassId>('tactician');
  const [ctfMapId, setCtfMapId] = useState<CtfMapLayoutId>('auto');
  const [ctfTargetCaptures, setCtfTargetCaptures] = useState<number>(CTF_DEFAULT_TARGET_CAPTURES);
  const [escortPlayerTeam, setEscortPlayerTeam] = useState<EscortTeamId>('alpha');
  const [hotPotatoConfig, setHotPotatoConfig] = useState<HotPotatoConfig>(() =>
    loadSavedHotPotatoConfig()
  );

  const [gameSummary, setGameSummary] = useState<GameSummary | null>(null);
  const [lastFinishedPayload, setLastFinishedPayload] = useState<RunSubmissionPayload | null>(null);
  const [submissionStatus, setSubmissionStatus] = useState<'idle' | 'sending' | 'saved' | 'pending'>('idle');

  const ensureSim = useCallback((): Promise<GameSimulation | null> => {
    if (simRef.current) return Promise.resolve(simRef.current);
    if (simPromiseRef.current) return simPromiseRef.current;

    const mountEl = mountRef.current;
    if (!mountEl) return Promise.resolve(null);

    const promise = import('./engine/GameSimulation')
      .then(({ GameSimulation: SimClass }) => {
        if (!isMountedRef.current || !mountRef.current) return null;
        const sim = new SimClass(mountRef.current, {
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
            import('./firebase/leaderboardService')
              .then(({ submitRunToLeaderboard }) => submitRunToLeaderboard(payload))
              .then((ok) => setSubmissionStatus(ok ? 'saved' : 'pending'))
              .catch(() => setSubmissionStatus('pending'));
          },
        });

        simRef.current = sim;
        if (pendingQualityRef.current) {
          sim.setQuality(pendingQualityRef.current);
          pendingQualityRef.current = null;
        }
        if (Object.keys(pendingMatchConfigRef.current).length > 0) {
          sim.setMatchConfig(pendingMatchConfigRef.current);
          pendingMatchConfigRef.current = {};
        }
        sim.mount();
        setHasSavedGame(sim.hasSavedGame());
        setHud(sim.getHudSnapshot());
        return sim;
      })
      .catch((err) => {
        console.error('Failed to load GameSimulation:', err);
        simPromiseRef.current = null;
        return null;
      });

    simPromiseRef.current = promise;
    return promise;
  }, []);

  const applyMatchConfig = useCallback(
    (
      patch: Partial<{
        gameMode: GameModeId;
        characterId: CharacterId;
        skinId: CharacterSkinId;
        localP2: boolean;
        localP2CharacterId: CharacterId;
        ctfClassId: CtfClassId;
        ctfMapId: CtfMapLayoutId;
        ctfTargetCaptures: number;
        escortPlayerTeam: EscortTeamId;
        hotPotatoConfig: Partial<HotPotatoConfig>;
      }>
    ) => {
      if (simRef.current) {
        simRef.current.setMatchConfig(patch);
      } else {
        pendingMatchConfigRef.current = { ...pendingMatchConfigRef.current, ...patch };
      }
    },
    []
  );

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

  // Load saved-arena availability lazily without dragging mapEditor into initial bundle
  useEffect(() => {
    let active = true;
    void import('./game/arenaMaps').then(({ isSavedArenaMapAvailable }) => {
      if (active) setHasSavedCustomMap(isSavedArenaMapAvailable());
    });
    return () => {
      active = false;
    };
  }, []);

  // Lazily mount 2D Canvas simulation (preserving live title showcase) & Auth listener after first paint
  useEffect(() => {
    isMountedRef.current = true;
    let unsubscribeAuth: (() => void) | null = null;
    let idleTimer: number | null = null;

    const params = new URLSearchParams(window.location.search);
    const isAutostart = params.get('autostart') === '1';

    const bootSim = () => {
      void ensureSim().then((sim) => {
        if (!sim || !isMountedRef.current) return;
        if (isAutostart) {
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
          const rawEscortTeam = params.get('escortTeam');
          const reqEscortTeam: EscortTeamId = rawEscortTeam === 'beta' ? 'beta' : 'alpha';
          const rawEscortAct = Number(params.get('escortAct') || 0);
          const reqEscortAct =
            Number.isInteger(rawEscortAct) && rawEscortAct >= 1 && rawEscortAct <= 5
              ? (rawEscortAct as 1 | 2 | 3 | 4 | 5)
              : undefined;
          if (reqMode === 'escort4v4') {
            setEscortPlayerTeam(reqEscortTeam);
          }
          sim.startNewGame({
            initialLevel: Number.isFinite(requestedLevel) && requestedLevel >= 1 ? Math.floor(requestedLevel) : 1,
            gameMode: reqMode,
            characterId: reqChar,
            ruleset: loadSavedMatchRuleset(reqMode),
            ctfClassId: reqCtfClass,
            ctfMapId: reqCtfMap,
            ctfTargetCaptures: Number.isFinite(reqCtfTarget) && reqCtfTarget >= 1 ? Math.round(reqCtfTarget) : CTF_DEFAULT_TARGET_CAPTURES,
            escortPlayerTeam: reqMode === 'escort4v4' ? reqEscortTeam : undefined,
            initialEscortAct: reqMode === 'escort4v4' ? reqEscortAct : undefined,
          });
        }
      });
    };

    if (isAutostart) {
      bootSim();
    } else {
      idleTimer = window.setTimeout(() => {
        bootSim();
      }, 0);
    }

    const authTimer = window.setTimeout(() => {
      void import('./firebase/authService').then(({ subscribeToAuth }) => {
        if (!isMountedRef.current) return;
        unsubscribeAuth = subscribeToAuth((user) => {
          setCurrentUser(user);
        });
      });
    }, 0);

    return () => {
      isMountedRef.current = false;
      if (idleTimer !== null) window.clearTimeout(idleTimer);
      window.clearTimeout(authTimer);
      unsubscribeAuth?.();
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      simRef.current?.unmount();
      simRef.current = null;
      simPromiseRef.current = null;
    };
  }, [ensureSim]);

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
      const { loginWithGoogle } = await import('./firebase/authService');
      const user = await loginWithGoogle();
      if (user && lastFinishedPayload) {
        const { submitRunToLeaderboard } = await import('./firebase/leaderboardService');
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
      const { submitRunToLeaderboard } = await import('./firebase/leaderboardService');
      const ok = await submitRunToLeaderboard(lastFinishedPayload);
      setSubmissionStatus(ok ? 'saved' : 'pending');
    } catch {
      setSubmissionStatus('pending');
    }
  };

  const phase = hud?.phase ?? 'title';

  const restartCurrentSession = async () => {
    setGameSummary(null);
    const sim = await ensureSim();
    if (!sim) return;
    const last = lastLaunchRef.current;
    if (last?.kind === 'editor_test') {
      sim.startLevelEditorMap(last.customMap, last.targetLevel);
      return;
    }
    if (last?.kind === 'custom_map') {
      sim.startCustomMap(last.customMap, {
        gameMode: last.gameMode,
        localP2: localP2Enabled,
        localP2CharacterId: localP2Character,
        ruleset: last.ruleset,
      });
      return;
    }
    const isArenaMode = selectedMode !== 'roguelike' && selectedMode !== 'coop';
    const isFixedBoardMode =
      selectedMode === 'ctf4v4' ||
      selectedMode === 'escort4v4' ||
      selectedMode === 'infection' ||
      selectedMode === 'hotpotato';
    let savedCustom: CustomMapData | undefined;
    if (isArenaMode && !isFixedBoardMode && arenaSelection.presetId === 'saved_custom') {
      const { getSavedArenaCustomMap } = await import('./game/arenaMaps');
      savedCustom = getSavedArenaCustomMap() ?? undefined;
    }
    sim.startNewGame({
      initialLevel: selectedStartLevel,
      gameMode: selectedMode,
      characterId: selectedCharacter,
      localP2: localP2Enabled,
      localP2CharacterId: localP2Character,
      ruleset: matchRuleset,
      arenaPresetId: isArenaMode && !isFixedBoardMode ? arenaSelection.presetId : 'auto',
      arenaBiomeChoice: isArenaMode && selectedMode !== 'escort4v4' && selectedMode !== 'infection' ? arenaSelection.biomeChoice : 'auto',
      customMap: savedCustom,
      ctfClassId,
      ctfMapId,
      ctfTargetCaptures,
      escortPlayerTeam,
      hotPotatoConfig,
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
        <Suspense fallback={null}>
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
            onQuickRematch={() => void restartCurrentSession()}
          />
        </Suspense>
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
          hotPotatoConfig={hotPotatoConfig}
          onChangeHotPotatoConfig={(patch) => {
            setHotPotatoConfig((prev) => {
              const next = normalizeHotPotatoConfig({ ...prev, ...patch });
              saveHotPotatoConfig(next);
              applyMatchConfig({ hotPotatoConfig: next });
              return next;
            });
          }}
          onSelectEscortTeam={(team) => {
            setEscortPlayerTeam(team);
            applyMatchConfig({ escortPlayerTeam: team });
          }}
          onSelectQuality={(q: QualityLevel) => {
            if (simRef.current) simRef.current.setQuality(q);
            else pendingQualityRef.current = q;
          }}
          onSelectMode={(mode) => {
            setSelectedMode(mode);
            if (!isArenaPresetAllowedForMode(arenaSelection.presetId, mode)) {
              const nextSel: ArenaMapSelection = { ...arenaSelection, presetId: 'auto' };
              setArenaSelection(nextSel);
              saveArenaSelection(nextSel);
            }
            applyMatchConfig({ gameMode: mode });
          }}
          onSelectCharacter={(cid) => {
            setSelectedCharacter(cid);
            setSelectedSkin(getSavedSkinForCharacter(cid));
            applyMatchConfig({ characterId: cid });
          }}
          onSelectSkin={(skinId) => {
            setSelectedSkin(skinId);
            applyMatchConfig({ skinId });
          }}
          onToggleLocalP2={(on) => {
            setLocalP2Enabled(on);
            applyMatchConfig({ localP2: on });
          }}
          onSelectP2Character={(cid) => {
            setLocalP2Character(cid);
            applyMatchConfig({ localP2CharacterId: cid });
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
            applyMatchConfig({ ctfClassId: cid });
          }}
          onSelectCtfMap={(mapId) => {
            setCtfMapId(mapId);
            applyMatchConfig({ ctfMapId: mapId });
          }}
          onSelectCtfTargetCaptures={(val) => {
            setCtfTargetCaptures(val);
            applyMatchConfig({ ctfTargetCaptures: val });
          }}
          onStartGame={() => {
            if (selectedMode === 'roguelike' || selectedMode === 'coop') {
              setShowBiomeSelector(true);
              return;
            }
            setGameSummary(null);
            setSelectedStartLevel(1);
            void (async () => {
              const isFixedBoardMode =
                selectedMode === 'ctf4v4' ||
                selectedMode === 'escort4v4' ||
                selectedMode === 'infection' ||
                selectedMode === 'hotpotato';
              let savedCustom: CustomMapData | undefined;
              if (selectedMode !== 'battleroyale' && !isFixedBoardMode && arenaSelection.presetId === 'saved_custom') {
                const { getSavedArenaCustomMap } = await import('./game/arenaMaps');
                savedCustom = getSavedArenaCustomMap() ?? undefined;
              }
              lastLaunchRef.current = savedCustom
                ? {
                    kind: 'custom_map',
                    customMap: savedCustom,
                    gameMode: selectedMode,
                    ruleset: savedCustom.defaultRules ?? matchRuleset,
                  }
                : { kind: 'adventure', gameMode: selectedMode, startLevel: 1 };
              const sim = await ensureSim();
              sim?.startNewGame({
                initialLevel: 1,
                gameMode: selectedMode,
                characterId: selectedCharacter,
                localP2: localP2Enabled,
                localP2CharacterId: localP2Character,
                ruleset: matchRuleset,
                arenaPresetId: isFixedBoardMode ? 'auto' : arenaSelection.presetId,
                arenaBiomeChoice: selectedMode === 'escort4v4' || selectedMode === 'infection' ? 'auto' : arenaSelection.biomeChoice,
                customMap: savedCustom,
                ctfClassId,
                ctfMapId,
                ctfTargetCaptures,
                escortPlayerTeam,
                hotPotatoConfig,
              });
            })();
          }}
          onResumeSavedGame={() => {
            setShowBiomeSelector(false);
            setGameSummary(null);
            void ensureSim().then((sim) => sim?.resumeSavedGame());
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
        <Suspense fallback={<OverlayFallback label="CARGANDO MAPAS DE LA COMUNIDAD..." />}>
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
              void ensureSim().then((sim) =>
                sim?.startCustomMap(customMap, {
                  gameMode: targetMode,
                  localP2: localP2Enabled,
                  localP2CharacterId: localP2Character,
                  ruleset: appliedRuleset,
                })
              );
            }}
            onRemixMap={(customMap) => {
              setShowCommunityMaps(false);
              setEditorInitialMap(customMap);
              setShowMapEditor(true);
            }}
          />
        </Suspense>
      )}

      {phase === 'title' && showMapEditor && (
        <Suspense fallback={<OverlayFallback label="CARGANDO EDITOR DE MAPAS..." />}>
          <MapEditor
            currentUser={currentUser}
            initialMap={editorInitialMap}
            onBack={() => {
              setEditorInitialMap(undefined);
              void import('./game/arenaMaps').then(({ isSavedArenaMapAvailable }) => {
                setHasSavedCustomMap(isSavedArenaMapAvailable());
              });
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
                const targetLevel = customMap.targetLevel;
                void ensureSim().then((sim) => sim?.startLevelEditorMap(customMap, targetLevel));
              } else {
                const appliedRuleset = customMap.defaultRules ?? matchRuleset;
                lastLaunchRef.current = {
                  kind: 'custom_map',
                  customMap,
                  gameMode: selectedMode,
                  ruleset: appliedRuleset,
                };
                void ensureSim().then((sim) =>
                  sim?.startCustomMap(customMap, {
                    gameMode: selectedMode,
                    ruleset: appliedRuleset,
                  })
                );
              }
            }}
          />
        </Suspense>
      )}

      {phase === 'title' && showBiomeSelector && (
        <Suspense fallback={<OverlayFallback label="CARGANDO SELECTOR DE BIOMA..." />}>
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
              void ensureSim().then((sim) =>
                sim?.startNewGame({
                  initialLevel: startLv,
                  gameMode: selectedMode,
                  characterId: selectedCharacter,
                  localP2: localP2Enabled,
                  localP2CharacterId: localP2Character,
                  ruleset: matchRuleset,
                  arenaPresetId: 'auto',
                  arenaBiomeChoice: 'auto',
                })
              );
            }}
          />
        </Suspense>
      )}

      {phase === 'paused' && (
        <Suspense fallback={null}>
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
        </Suspense>
      )}

      {phase === 'gameover' && gameSummary && (
        <Suspense fallback={null}>
          <GameOverModal
            summary={gameSummary}
            currentUser={currentUser}
            submissionStatus={submissionStatus}
            onLoginAndSubmit={handleLoginAndSubmit}
            onRetrySubmission={handleRetrySubmission}
            onRestart={() => void restartCurrentSession()}
            onHardReset={() => {
              setGameSummary(null);
              simRef.current?.returnToTitle();
            }}
          />
        </Suspense>
      )}
    </main>
  );
};

export default App;
