import React, { useState, useEffect, useRef, useCallback, useMemo, lazy, Suspense } from 'react';
import { motion, AnimatePresence, MotionConfig, useReducedMotion } from 'motion/react';
import confetti from 'canvas-confetti';
import HUD from './components/HUD';
import GlossaryModal from './components/GlossaryModal';
import CreditsModal from './components/CreditsModal';
import TeacherAccessModal from './components/TeacherAccessModal';
import { NaiaHintContext } from './components/NaiaContext';
import { soundManager } from './utils/soundManager';
import { BACK_PRIORITY } from './utils/keyboardShortcuts';
import { useBackShortcut } from './utils/useBackShortcut';
import { safeGetItem, safeSetItem, safeRemoveItem } from './utils/safeStorage';
import { EASE_OUT_EXPO } from './utils/motion';
import {
  LEVEL_NAMES,
  TOTAL_PLAYABLE_LEVELS,
  OUTRO_LEVEL,
  HEART_COST_POINTS,
  TERM_DISCOVERY_POINTS,
  LOCKOUT_RESTORE_LIVES,
  getActForLevel,
  type ActCheckpoint,
  type Evaluation,
} from './constants';
import {
  getLevelTransitionLifeRecovery,
  isActCheckpointEntry,
  resolveActCheckpointResume,
} from './utils/checkpointRules';
import {
  resolveTeacherNextStep,
  resolveTeacherPrevStep,
} from './utils/teacherSkipRules';
import Intro from './levels/Intro';
import MissionRoom25D, { preloadRoomLevel } from './v2/rooms/MissionRoom25D';
import { ACT1_TO_ACT2_CINEMATIC } from './v2/data/act1Data';
import { ACT2A_TO_2B_CINEMATIC } from './v2/data/act2CoreData';
import { ACT2_TO_3_CINEMATIC } from './v2/data/act2GovData';
import { ROOM_CONFIGS, getRoomForLevel } from './v2/data/roomRegistry';
import {
  getRoomAssetUrls,
  getStagedRoomPreloadPlan,
  pinActiveImageUrls,
  preloadImageUrls,
} from './v2/utils/assetPreloader';
import type { PlayableLevel, RoomId } from './v2/types';
import type { CinematicPreviewId } from './components/TeacherLevelSelect';
import { TERMS_DICTIONARY } from './components/TechTerm';
import type { BonusMissionId } from './components/BonusMissions';
import {
  computeMissionWaterSaved,
  getSecretVaultById,
  resolveMistakeWithShield,
  resolveSecretVaultReward,
} from './v2/utils/secretVaultRules';
import {
  FINAL_IMAGE_STORAGE_KEY,
  NETWORK_WATER_BY_LEVEL,
  type SavedGameInfo,
  buildSavedGameInfo,
  parseSavedMissionPayload,
  parseSavedMissionSummary,
  saveFinalImageSafely,
} from './utils/missionPersistence';
import {
  ActBokehBackground,
  AppFeedbackOverlays,
  LevelLoadingFallback,
  TransitionCinematics,
} from './components/AppOverlays';

const preloadOutro = () => import('./levels/Outro');
const Outro = lazy(preloadOutro);
const preloadGameOver = () => import('./levels/GameOver');
const GameOver = lazy(preloadGameOver);
const TeacherKitModal = lazy(() => import('./components/TeacherKitModal'));

const DEV_SESSION_STORAGE_KEY = 'hydrosave_dev_session';

function preloadLevel(target: number) {
  if (target === 14) {
    preloadOutro().catch(() => {});
    preloadImageUrls(['/chapters/outro.webp'], 'normal');
    return;
  }
  preloadRoomLevel(target);
  const targetRoom = getRoomForLevel(target);
  if (targetRoom) {
    preloadImageUrls(getRoomAssetUrls(targetRoom, 'alert'), 'normal');
  }
}

export default function App() {
  const prefersReducedMotion = useReducedMotion();
  const [level, setLevel] = useState(0);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [isActive, setIsActive] = useState(false);
  const [isTabHidden, setIsTabHidden] = useState(
    () => typeof document !== 'undefined' && document.visibilityState === 'hidden'
  );
  const [score, setScore] = useState(0);
  const [baseNetworkWater, setBaseNetworkWater] = useState(0);
  const [mistakeCount, setMistakeCount] = useState(0);
  const [secondChanceUsed, setSecondChanceUsed] = useState(false);
  const [actCheckpoint, setActCheckpoint] = useState<ActCheckpoint | null>(null);
  const [levelAttemptKey, setLevelAttemptKey] = useState(0);
  const [devWaterBonus, setDevWaterBonus] = useState(false);
  const [lives, setLives] = useState(3);
  const [nickname, setNickname] = useState('');
  
  // Glossary State
  const [showGlossary, setShowGlossary] = useState(false);
  const [discoveredTerms, setDiscoveredTerms] = useState<string[]>([]);

  // V2 Point & Click State (Salles 1..4)
  const [collectedItems, setCollectedItems] = useState<string[]>([]);
  const [usedItemIds, setUsedItemIds] = useState<string[]>([]);
  const [scannedItemIds, setScannedItemIds] = useState<string[]>([]);
  const [roomScanCounts, setRoomScanCounts] = useState<Partial<Record<RoomId, number>>>({});
  const [roomReadyToExit, setRoomReadyToExit] = useState<RoomId | null>(null);
  const [activeCinematic, setActiveCinematic] = useState<CinematicPreviewId | null>(null);
  const [visitingRoom, setVisitingRoom] = useState<RoomId | null>(null);

  // Persistence & Sound State
  const [isMuted, setIsMuted] = useState(() => safeGetItem('hydrosave_muted') === 'true');
  const [isBriefingOpen, setIsBriefingOpen] = useState(false);
  const [isTitleSplash, setIsTitleSplash] = useState(true);
  const [hasSavedGame, setHasSavedGame] = useState(false);
  const [savedGameInfo, setSavedGameInfo] = useState<SavedGameInfo | null>(null);

  // Bonus Data for Final Certificate
  const [finalEvaluation, setFinalEvaluation] = useState<Evaluation | null>(null);
  const [finalImageUrl, setFinalImageUrl] = useState<string | null>(null);
  const [finalLabWaterMl, setFinalLabWaterMl] = useState<number | null>(null);
  const [completedBonus, setCompletedBonus] = useState<BonusMissionId[]>([]);
  const [unlockedSecrets, setUnlockedSecrets] = useState<BonusMissionId[]>([]);
  const [bonusShields, setBonusShields] = useState(0);
  const [shieldAbsorbedVisible, setShieldAbsorbedVisible] = useState(false);
  const [leaderboardRecorded, setLeaderboardRecorded] = useState(false);
  const [leaderboard, setLeaderboard] = useState<{name: string, score: number}[]>([]);

  const waterSaved = useMemo(
    () =>
      computeMissionWaterSaved({
        baseNetworkWater,
        labScore: finalEvaluation?.score ?? null,
        devWaterBonus,
      }),
    [baseNetworkWater, finalEvaluation, devWaterBonus]
  );

  // Hint & Active Objective State (indices méthodologiques gratuits débloqués dans NAÏA après une erreur)
  const [showHint, setShowHint] = useState(false);
  const [objectiveEntry, setObjectiveEntry] = useState<{ level: number; text: string }>({
    level: 0,
    text: '',
  });
  const setObjectiveText = useCallback(
    (text: string) => {
      setObjectiveEntry((prev) =>
        prev.level === level && prev.text === text ? prev : { level, text }
      );
    },
    [level]
  );

  useEffect(() => {
    setShowHint(false);
    if (level !== 0) {
      setIsBriefingOpen(false);
      setIsTitleSplash(false);
    }
  }, [level]);

  const [isShaking, setIsShaking] = useState(false);
  const [isSuccessFlash, setIsSuccessFlash] = useState(false);
  const lastMistakeAtRef = useRef(0);
  const scoreRef = useRef(score);
  const baseNetworkWaterRef = useRef(baseNetworkWater);
  const livesRef = useRef(lives);
  livesRef.current = lives;
  const bonusShieldsRef = useRef(bonusShields);
  bonusShieldsRef.current = bonusShields;
  const completedBonusRef = useRef(completedBonus);
  completedBonusRef.current = completedBonus;
  const successFlashTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const shakeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const shieldToastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (successFlashTimerRef.current) clearTimeout(successFlashTimerRef.current);
      if (shakeTimerRef.current) clearTimeout(shakeTimerRef.current);
      if (shieldToastTimerRef.current) clearTimeout(shieldToastTimerRef.current);
    };
  }, []);

  const triggerCelebration = useCallback((particleCount = 100) => {
    if (successFlashTimerRef.current) clearTimeout(successFlashTimerRef.current);
    setIsSuccessFlash(true);
    successFlashTimerRef.current = setTimeout(() => {
      setIsSuccessFlash(false);
      successFlashTimerRef.current = null;
    }, 800);

    confetti({
      particleCount,
      spread: 70,
      origin: { y: 0.6 },
      colors: ['#10b981', '#06b6d4', '#8b5cf6'],
      disableForReducedMotion: true,
    });
  }, []);

  useEffect(() => {
    soundManager.setMuted(isMuted);
    safeSetItem('hydrosave_muted', isMuted.toString());
    if (isMuted) {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
      window.dispatchEvent(new CustomEvent('naiaStopSpeech'));
    }
  }, [isMuted]);

  // Préchargement silencieux des prochains niveaux (et de GameOver) pour des transitions instantanées sans flash
  useEffect(() => {
    if (level === 0) {
      if (isTitleSplash) return;
      // Defer heavy room/4K preloads until after the 1.35s intro reveal zoom completes
      const timer = window.setTimeout(() => {
        preloadLevel(1);
        preloadLevel(2);
        if (savedGameInfo?.level && savedGameInfo.level > 0 && savedGameInfo.level <= OUTRO_LEVEL) {
          preloadLevel(savedGameInfo.level);
          preloadLevel(savedGameInfo.level + 1);
        }
        if (
          savedGameInfo?.actCheckpointLevel &&
          savedGameInfo.actCheckpointLevel > 0 &&
          savedGameInfo.actCheckpointLevel <= OUTRO_LEVEL
        ) {
          preloadLevel(savedGameInfo.actCheckpointLevel);
        }
      }, 1600);
      return () => window.clearTimeout(timer);
    } else if (level >= 1 && level < OUTRO_LEVEL) {
      preloadLevel(level + 1);
      preloadLevel(level + 2);
      preloadGameOver().catch(() => {});
    }
  }, [level, isTitleSplash, savedGameInfo?.level, savedGameInfo?.actCheckpointLevel]);

  useEffect(() => {
    if (level === 0) {
      document.title = 'Protocole Hydra';
    } else if (level === OUTRO_LEVEL) {
      document.title = 'Protocole Hydra : Mission Réussie !';
    } else {
      document.title = `Protocole Hydra · Niveau ${level}/${TOTAL_PLAYABLE_LEVELS} : ${LEVEL_NAMES[level] || `Mission ${level}`}`;
    }
  }, [level]);

  // Global UI Sounds (hover désactivé pour éviter les bips parasites en salle informatique)
  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      const btn = target.closest('button');
      if (btn && !btn.disabled && !btn.hasAttribute('data-custom-sound')) {
        soundManager.playClick();
      }
    };
    
    const initAudio = () => {
       soundManager.init();
       document.removeEventListener('click', initAudio);
       document.removeEventListener('keydown', initAudio);
    };
    
    document.addEventListener('click', initAudio);
    document.addEventListener('keydown', initAudio);
    document.addEventListener('click', handleClick);
    
    return () => {
      document.removeEventListener('click', handleClick);
      document.removeEventListener('click', initAudio);
      document.removeEventListener('keydown', initAudio);
    };
  }, []);

  // Sound Utility (Removed, now using soundManager globally)

  // Persistence Logic
  useEffect(() => {
    const saved = safeGetItem('hydrosave_progress');
    if (saved) {
      const summary = parseSavedMissionSummary(saved);
      if (summary) {
        setHasSavedGame(true);
        setSavedGameInfo(summary);
      } else {
        safeRemoveItem('hydrosave_progress');
        safeRemoveItem(FINAL_IMAGE_STORAGE_KEY);
      }
    }
    
    const savedLeaderboard = safeGetItem('hydrosave_leaderboard');
    if (savedLeaderboard) {
      try {
        const parsedBoard = JSON.parse(savedLeaderboard);
        if (Array.isArray(parsedBoard)) {
          setLeaderboard(parsedBoard);
        }
      } catch {
        safeRemoveItem('hydrosave_leaderboard');
      }
    }
  }, []);

  const elapsedSecondsRef = useRef(elapsedSeconds);
  const effectivePersistedLevel = level;

  const progressSnapshotRef = useRef({
    level: effectivePersistedLevel,
    score,
    waterSaved,
    baseNetworkWater,
    mistakeCount,
    secondChanceUsed,
    actCheckpoint,
    devWaterBonus,
    lives,
    elapsedSeconds,
    nickname,
    discoveredTerms,
    collectedItems,
    usedItemIds,
    scannedItemIds,
    roomScanCounts,
    roomReadyToExit,
    finalEvaluation,
    finalLabWaterMl,
    completedBonus,
    unlockedSecrets,
    bonusShields,
    leaderboardRecorded,
  });

  useEffect(() => {
    elapsedSecondsRef.current = elapsedSeconds;
    scoreRef.current = score;
    baseNetworkWaterRef.current = baseNetworkWater;
    progressSnapshotRef.current = {
      level: effectivePersistedLevel,
      score,
      waterSaved,
      baseNetworkWater,
      mistakeCount,
      secondChanceUsed,
      actCheckpoint,
      devWaterBonus,
      lives,
      elapsedSeconds,
      nickname,
      discoveredTerms,
      collectedItems,
      usedItemIds,
      scannedItemIds,
      roomScanCounts,
      roomReadyToExit,
      finalEvaluation,
      finalLabWaterMl,
      completedBonus,
      unlockedSecrets,
      bonusShields,
      leaderboardRecorded,
    };
  }, [
    effectivePersistedLevel,
    score,
    waterSaved,
    baseNetworkWater,
    mistakeCount,
    secondChanceUsed,
    actCheckpoint,
    devWaterBonus,
    lives,
    elapsedSeconds,
    nickname,
    discoveredTerms,
    collectedItems,
    usedItemIds,
    scannedItemIds,
    roomScanCounts,
    roomReadyToExit,
    finalEvaluation,
    finalLabWaterMl,
    completedBonus,
    unlockedSecrets,
    bonusShields,
    leaderboardRecorded,
  ]);

  const persistProgress = useCallback(() => {
    const snap = progressSnapshotRef.current;
    if (snap.level <= 0 || snap.level > 14) return false;
    const snapPermanentFail = snap.lives <= 0 && snap.secondChanceUsed;
    if (snap.level < 4 && snapPermanentFail) {
      safeRemoveItem('hydrosave_progress');
      saveFinalImageSafely(null);
      return false;
    }
    safeSetItem('hydrosave_progress', JSON.stringify(snap));
    return true;
  }, []);

  const isPermanentGameOver = lives <= 0 && secondChanceUsed;

  useEffect(() => {
    if (effectivePersistedLevel <= 0 || effectivePersistedLevel > 14) return;
    if (effectivePersistedLevel < 4 && isPermanentGameOver) {
      safeRemoveItem('hydrosave_progress');
      saveFinalImageSafely(null);
      setHasSavedGame(false);
      setSavedGameInfo(null);
      return;
    }
    if (persistProgress()) {
      setHasSavedGame(true);
      setSavedGameInfo(
        buildSavedGameInfo({
          level: effectivePersistedLevel,
          score,
          elapsedSeconds: elapsedSecondsRef.current,
          lives,
          secondChanceUsed,
          nickname,
          actCheckpoint,
        })
      );
    }
  }, [
    effectivePersistedLevel,
    score,
    waterSaved,
    baseNetworkWater,
    mistakeCount,
    secondChanceUsed,
    actCheckpoint,
    devWaterBonus,
    lives,
    isPermanentGameOver,
    nickname,
    discoveredTerms,
    collectedItems,
    usedItemIds,
    scannedItemIds,
    roomScanCounts,
    roomReadyToExit,
    finalEvaluation,
    finalLabWaterMl,
    completedBonus,
    unlockedSecrets,
    bonusShields,
    leaderboardRecorded,
    persistProgress,
  ]);

  useEffect(() => {
    const flushSave = () => {
      persistProgress();
    };
    const handleVisibilityChange = () => {
      const hidden = document.visibilityState === 'hidden';
      setIsTabHidden(hidden);
      if (hidden) {
        persistProgress();
      }
    };
    window.addEventListener('pagehide', flushSave);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      window.removeEventListener('pagehide', flushSave);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [persistProgress]);

  const leaderboardRecordedRef = useRef(false);

  useEffect(() => {
    if (level < OUTRO_LEVEL) {
      leaderboardRecordedRef.current = false;
      return;
    }

    setIsActive(false); // Arrête le timer

    if (leaderboardRecordedRef.current || leaderboardRecorded) return;
    leaderboardRecordedRef.current = true;
    setLeaderboardRecorded(true);

    // Ajout du score au leaderboard de façon résiliente avec garantie d'utilisation des données les plus à jour (sans stale closure)
    setLeaderboard((prevBoard) => {
      const newEntry = { name: nickname || 'Agent Anonyme', score };
      
      // On évite les doublons stricts (même nom, même score) pour prévenir les soucis en mode dev (Strict Mode de React)
      // et éviter d'inonder le leaderboard avec la même performance
      const isDuplicate = prevBoard.some(entry => entry.score === newEntry.score && entry.name === newEntry.name);
      
      let updated;
      if (isDuplicate) {
         updated = prevBoard;
      } else {
         updated = [...prevBoard, newEntry]
            .sort((a, b) => b.score - a.score)
            .slice(0, 5); // Limite au Top 5
      }
      
      safeSetItem('hydrosave_leaderboard', JSON.stringify(updated));
      return updated;
    });
  }, [level, nickname, score, leaderboardRecorded]);

  const clearSave = () => {
    safeRemoveItem('hydrosave_progress');
    safeRemoveItem('hydrosave_lab_draft');
    saveFinalImageSafely(null);
    setHasSavedGame(false);
    setSavedGameInfo(null);
    setActCheckpoint(null);
    setFinalEvaluation(null);
    setFinalImageUrl(null);
    setFinalLabWaterMl(null);
    setDiscoveredTerms([]);
    setCollectedItems([]);
    setUsedItemIds([]);
    setScannedItemIds([]);
    setRoomScanCounts({});
    setCompletedBonus([]);
    setUnlockedSecrets([]);
    setBonusShields(0);
    bonusShieldsRef.current = 0;
    completedBonusRef.current = [];
    setRoomReadyToExit(null);
    setActiveCinematic(null);
    setVisitingRoom(null);
    discoveredTermsRef.current = [];
    window.dispatchEvent(new CustomEvent('resetDiscoveredTerms'));
  };

  const loadGame = () => {
    const saved = safeGetItem('hydrosave_progress');
    if (!saved) return;
    const validRoomEndLevels: Record<string, number> = {
      salle1: ROOM_CONFIGS.salle1.endLevel,
      salle2: ROOM_CONFIGS.salle2.endLevel,
      salle3: ROOM_CONFIGS.salle3.endLevel,
      salle4: ROOM_CONFIGS.salle4.endLevel,
    };
    const parsed = parseSavedMissionPayload(saved, TERMS_DICTIONARY, validRoomEndLevels);
    if (!parsed) {
      clearSave();
      return;
    }

    lastMistakeAtRef.current = 0;
    setMistakeCount(parsed.mistakeCount);
    setLevelAttemptKey((k) => k + 1);
    setDevWaterBonus(parsed.devWaterBonus);
    setNickname(parsed.nickname);
    setDiscoveredTerms(parsed.discoveredTerms);
    discoveredTermsRef.current = parsed.discoveredTerms;
    setCollectedItems(parsed.collectedItems);
    setUsedItemIds(parsed.usedItemIds);
    setScannedItemIds(parsed.scannedItemIds);
    setRoomScanCounts(parsed.roomScanCounts as Partial<Record<RoomId, number>>);
    setRoomReadyToExit(parsed.roomReadyToExit as RoomId | null);
    setActiveCinematic(null);
    setVisitingRoom(null);
    setFinalEvaluation(parsed.finalEvaluation as Evaluation | null);
    setFinalLabWaterMl(parsed.finalLabWaterMl);

    const loadedCompletedBonus = parsed.completedBonus as BonusMissionId[];
    const loadedUnlockedSecrets = parsed.unlockedSecrets as BonusMissionId[];
    completedBonusRef.current = loadedCompletedBonus;
    bonusShieldsRef.current = parsed.bonusShields;
    setCompletedBonus(loadedCompletedBonus);
    setUnlockedSecrets(loadedUnlockedSecrets);
    setBonusShields(parsed.bonusShields);

    leaderboardRecordedRef.current = parsed.leaderboardRecorded;
    setLeaderboardRecorded(parsed.leaderboardRecorded);
    setFinalImageUrl(safeGetItem(FINAL_IMAGE_STORAGE_KEY));

    const loadedAct = getActForLevel(parsed.level);
    // Si la sauvegarde provient d'un Game Over en Acte II, III ou IV, restaurer directement le point de contrôle d'acte
    if (parsed.isPermanentFail && loadedAct && loadedAct.id > 1) {
      const cp: ActCheckpoint =
        parsed.actCheckpoint && parsed.actCheckpoint.actId === loadedAct.id
          ? parsed.actCheckpoint
          : {
              actId: loadedAct.id,
              level: loadedAct.startLevel,
              score: parsed.score,
              baseNetworkWater: NETWORK_WATER_BY_LEVEL[loadedAct.startLevel - 1] ?? 0,
              elapsedSeconds: parsed.elapsedSeconds,
            };

      const resumed = resolveActCheckpointResume(cp, parsed.secondChanceUsed);
      scoreRef.current = resumed.score;
      baseNetworkWaterRef.current = resumed.baseNetworkWater;
      setLevel(resumed.level);
      setScore(resumed.score);
      setBaseNetworkWater(resumed.baseNetworkWater);
      setLives(resumed.lives);
      setElapsedSeconds(resumed.elapsedSeconds);
      setSecondChanceUsed(resumed.secondChanceUsed);
      setActCheckpoint(cp);
      setIsActive(true);
    } else {
      scoreRef.current = parsed.score;
      baseNetworkWaterRef.current = parsed.baseNetworkWater;
      setLevel(parsed.level);
      setScore(parsed.score);
      setBaseNetworkWater(parsed.baseNetworkWater);
      setSecondChanceUsed(parsed.secondChanceUsed);
      setActCheckpoint(parsed.actCheckpoint);
      setLives(parsed.lives);
      setElapsedSeconds(parsed.elapsedSeconds);
      setIsActive(parsed.level < 14 && parsed.lives > 0);
    }
    soundManager.playStart();
  };

  const discoveredTermsRef = useRef<string[]>([]);
  const levelRef = useRef(level);
  useEffect(() => {
    // Keep ref in sync for the event listener to check without side-effects in updaters
    discoveredTermsRef.current = discoveredTerms;
  }, [discoveredTerms]);
  useEffect(() => {
    levelRef.current = level;
  }, [level]);

  useEffect(() => {
    const handleDiscovery = (e: Event) => {
      const term = (e as CustomEvent<string>).detail;
      if (!term) return;
      
      // Check ref synchronously to prevent double-processing during rapid events or Strict Mode
      if (discoveredTermsRef.current.includes(term)) return;
      
      // Immediately track it to prevent multiple executions for the same event
      discoveredTermsRef.current = [...discoveredTermsRef.current, term];

      setDiscoveredTerms(prev => {
        if (prev.includes(term)) return prev;
        return [...prev, term];
      });

      // Figer les gains de points sur l'écran de fin (level 14) pour ne pas fausser le score/classement
      if (levelRef.current < 14) {
        setScore((s) => {
          const next = s + TERM_DISCOVERY_POINTS;
          scoreRef.current = next;
          return next;
        });
        window.dispatchEvent(new CustomEvent('glossaryPlusOne'));
      }
      soundManager.playDiscover();
    };
    window.addEventListener('discoverTerm', handleDiscovery);
    return () => window.removeEventListener('discoverTerm', handleDiscovery);
  }, []);

  // Developer Mode State (verified server-side via /api/dev-auth)
  const [devAnswers, setDevAnswers] = useState<Record<number, string> | null>(null);
  const devAuthManuallyDisabledRef = useRef(false);
  const isDevMode = devAnswers !== null;
  const setIsDevMode = useCallback((enabled: boolean) => {
    if (!enabled) {
      devAuthManuallyDisabledRef.current = true;
      setDevAnswers(null);
      safeRemoveItem(DEV_SESSION_STORAGE_KEY);
    }
  }, []);
  const handleTeacherAuthenticated = useCallback(
    (answers: Record<number, string>, token?: string) => {
      devAuthManuallyDisabledRef.current = false;
      setDevAnswers(answers);
      if (token) {
        safeSetItem(DEV_SESSION_STORAGE_KEY, token);
      }
    },
    []
  );
  const [showCreditsModal, setShowCreditsModal] = useState(false);
  const [showDevModal, setShowDevModal] = useState(false);
  const [showTeacherKit, setShowTeacherKit] = useState(false);
  const [skipTitleSplash, setSkipTitleSplash] = useState(false);
  const [introReturnToken, setIntroReturnToken] = useState(0);

  const handleFooterCreditClick = () => {
    setShowCreditsModal(true);
  };

  useEffect(() => {
    const handleTeacherShortcut = (e: KeyboardEvent) => {
      if (e.altKey && e.shiftKey && e.key.toLowerCase() === 'p') {
        e.preventDefault();
        setShowCreditsModal(false);
        setShowDevModal(true);
      }
    };
    window.addEventListener('keydown', handleTeacherShortcut);
    return () => window.removeEventListener('keydown', handleTeacherShortcut);
  }, []);

  useEffect(() => {
    safeRemoveItem('hydrosave_devmode');
    safeRemoveItem('hydrosave_devanswers');

    const handleStorage = (e: StorageEvent) => {
      if (e.key === null || (e.key === DEV_SESSION_STORAGE_KEY && e.newValue === null)) {
        devAuthManuallyDisabledRef.current = true;
        setDevAnswers(null);
      }
    };
    window.addEventListener('storage', handleStorage);

    const savedToken = safeGetItem(DEV_SESSION_STORAGE_KEY);
    if (!savedToken) {
      return () => window.removeEventListener('storage', handleStorage);
    }

    const controller = new AbortController();
    fetch('/api/dev-auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token: savedToken }),
      signal: controller.signal,
    })
      .then(async (res) => {
        if (controller.signal.aborted || devAuthManuallyDisabledRef.current) return;
        if (res.status === 401) {
          safeRemoveItem(DEV_SESSION_STORAGE_KEY);
          return;
        }
        if (!res.ok) return;
        const data = await res.json().catch(() => null);
        if (controller.signal.aborted || devAuthManuallyDisabledRef.current) return;
        if (data?.answers && typeof data.answers === 'object') {
          setDevAnswers(data.answers);
        }
      })
      .catch(() => {
        // Leave saved token untouched on transient network/abort errors
      });

    return () => {
      window.removeEventListener('storage', handleStorage);
      controller.abort();
    };
  }, []);

  const isBlockingOverlayOpen =
    showTeacherKit || showGlossary || showCreditsModal || showDevModal;

  useEffect(() => {
    if (!isBlockingOverlayOpen) return;
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = originalOverflow;
    };
  }, [isBlockingOverlayOpen]);

  const hasLives = lives > 0;

  useEffect(() => {
    if (!isActive || isTabHidden || showTeacherKit || activeCinematic !== null || visitingRoom !== null || !hasLives || level <= 0 || level >= TOTAL_PLAYABLE_LEVELS) {
      return;
    }
    const interval = setInterval(() => {
      setElapsedSeconds(elapsedSecondsRef.current + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [isActive, isTabHidden, showTeacherKit, activeCinematic, visitingRoom, hasLives, level]);

  // Close modals on Escape key
  useEffect(() => {
    if (!showHint && !showGlossary && !showCreditsModal && !showDevModal && !showTeacherKit) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowHint(false);
        setShowGlossary(false);
        setShowCreditsModal(false);
        setShowDevModal(false);
        setShowTeacherKit(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showHint, showGlossary, showCreditsModal, showDevModal, showTeacherKit]);

  useBackShortcut(() => setShowHint(false), showHint, BACK_PRIORITY.HINT);
  useBackShortcut(() => setShowGlossary(false), showGlossary, BACK_PRIORITY.GLOSSARY);
  useBackShortcut(() => setShowCreditsModal(false), showCreditsModal, BACK_PRIORITY.CREDITS_MODAL);
  useBackShortcut(() => setShowDevModal(false), showDevModal, BACK_PRIORITY.DEV_MODAL);
  useBackShortcut(() => setShowTeacherKit(false), showTeacherKit, BACK_PRIORITY.TEACHER_KIT);

  const startGame = (name: string) => {
    lastMistakeAtRef.current = 0;

    // Vérifier si une partie précédente était sauvegardée avant de nettoyer le stockage
    const hadSavedGame = Boolean(safeGetItem('hydrosave_progress'));

    // Effacer immédiatement toute ancienne sauvegarde pour éviter qu'un niveau ne lise un état obsolète
    safeRemoveItem('hydrosave_progress');
    safeRemoveItem('hydrosave_lab_draft');
    saveFinalImageSafely(null);
    setHasSavedGame(false);
    setSavedGameInfo(null);

    // Conserver les points des termes découverts sur l'Intro uniquement lors d'un premier départ (pas sur Replay / Nouvelle Partie)
    const keepIntroDiscoveries = level === 0 && !hadSavedGame;
    const validIntroTerms = discoveredTerms.filter(t => t in TERMS_DICTIONARY);
    const initialScore = keepIntroDiscoveries ? validIntroTerms.length * TERM_DISCOVERY_POINTS : 0;
    if (!keepIntroDiscoveries) {
      setDiscoveredTerms([]);
      discoveredTermsRef.current = [];
      window.dispatchEvent(new CustomEvent('resetDiscoveredTerms'));
    }

    scoreRef.current = initialScore;
    baseNetworkWaterRef.current = 0;
    setNickname(name);
    setIsActive(true);
    setLevel(1);
    setScore(initialScore);
    setBaseNetworkWater(0);
    setMistakeCount(0);
    setSecondChanceUsed(false);
    setActCheckpoint(null);
    setLevelAttemptKey((k) => k + 1);
    setDevWaterBonus(false);
    setLives(3);
    setElapsedSeconds(0);
    leaderboardRecordedRef.current = false;
    setLeaderboardRecorded(false);
    setFinalEvaluation(null);
    setFinalImageUrl(null);
    setFinalLabWaterMl(null);
    setCompletedBonus([]);
    setUnlockedSecrets([]);
    setBonusShields(0);
    bonusShieldsRef.current = 0;
    completedBonusRef.current = [];
    setCollectedItems([]);
    setUsedItemIds([]);
    setScannedItemIds([]);
    setRoomScanCounts({});
    setRoomReadyToExit(null);
    setActiveCinematic(null);
    setVisitingRoom(null);
    soundManager.playStart();
  };

  const resumeFromLockout = useCallback(() => {
    if (level <= 0 || level >= 13 || secondChanceUsed) return;
    lastMistakeAtRef.current = 0;
    setSecondChanceUsed(true);
    setLives(LOCKOUT_RESTORE_LIVES);
    setLevelAttemptKey((k) => k + 1);
    setShowHint(false);
    setIsActive(true);
    soundManager.playStart();
  }, [level, secondChanceUsed]);

  const effectiveActCheckpoint = useMemo<ActCheckpoint | null>(() => {
    const currentAct = getActForLevel(level);
    if (!currentAct || currentAct.id === 1) return null;
    if (actCheckpoint && actCheckpoint.actId === currentAct.id) {
      return actCheckpoint;
    }
    const startLevel = currentAct.startLevel;
    return {
      actId: currentAct.id,
      level: startLevel,
      score,
      baseNetworkWater: NETWORK_WATER_BY_LEVEL[startLevel - 1] ?? 0,
      elapsedSeconds,
    };
  }, [level, actCheckpoint, score, elapsedSeconds]);

  const resumeFromActCheckpoint = useCallback(() => {
    if (!effectiveActCheckpoint) return;

    const resumed = resolveActCheckpointResume(effectiveActCheckpoint, secondChanceUsed);
    lastMistakeAtRef.current = 0;
    scoreRef.current = resumed.score;
    baseNetworkWaterRef.current = resumed.baseNetworkWater;
    setLevel(resumed.level);
    setScore(resumed.score);
    setBaseNetworkWater(resumed.baseNetworkWater);
    setElapsedSeconds(resumed.elapsedSeconds);
    setLives(resumed.lives);
    setSecondChanceUsed(resumed.secondChanceUsed);
    setShowHint(false);
    setLevelAttemptKey((k) => k + 1);
    setActCheckpoint(effectiveActCheckpoint);
    setIsActive(true);
    soundManager.playStart();
  }, [effectiveActCheckpoint, secondChanceUsed]);

  const handleCollectItem = useCallback((itemId: string) => {
    setCollectedItems((prev) => (prev.includes(itemId) ? prev : [...prev, itemId]));
  }, []);

  const handleUseItem = useCallback((itemId: string) => {
    setUsedItemIds((prev) => (prev.includes(itemId) ? prev : [...prev, itemId]));
  }, []);

  const handleMarkItemScanned = useCallback((itemId: string) => {
    setScannedItemIds((prev) => (prev.includes(itemId) ? prev : [...prev, itemId]));
  }, []);

  const handleRoomScan = useCallback((roomId: RoomId, costPoints: number) => {
    if (costPoints > 0 && scoreRef.current < costPoints) {
      return;
    }
    setRoomScanCounts((prev) => ({
      ...prev,
      [roomId]: (prev[roomId] ?? 0) + 1,
    }));
    if (costPoints > 0) {
      setScore((s) => {
        const next = Math.max(0, s - costPoints);
        scoreRef.current = next;
        return next;
      });
    }
  }, []);

  const handleRoomPuzzleComplete = useCallback(
    (roomId: RoomId, solvedLevel: PlayableLevel) => {
      const room = ROOM_CONFIGS[roomId];
      if (solvedLevel < room.endLevel) {
        const next = (solvedLevel + 1) as PlayableLevel;
        const { nextLives } = getLevelTransitionLifeRecovery(next, lives);
        if (nextLives !== lives) {
          setLives(nextLives);
        }
        progressSnapshotRef.current = {
          ...progressSnapshotRef.current,
          level: next,
          lives: nextLives,
          roomReadyToExit: null,
        };
        persistProgress();
        setLevel(next);
        return;
      }

      setRoomReadyToExit(roomId);
      progressSnapshotRef.current = {
        ...progressSnapshotRef.current,
        level: solvedLevel,
        roomReadyToExit: roomId,
      };
      persistProgress();
    },
    [lives, persistProgress]
  );

  const handleRoomExit = useCallback(
    (roomId: RoomId) => {
      if (roomId === 'salle1') {
        setActiveCinematic('act1-to-2');
        return;
      }
      if (roomId === 'salle2') {
        setActiveCinematic('act2a-to-2b');
        return;
      }
      if (roomId === 'salle3') {
        setActiveCinematic('act2-to-3');
        return;
      }

      // Salle 4 exit -> Mission Finale (level 14)
      soundManager.playVictory();
      triggerCelebration(140);
      setRoomReadyToExit(null);
      setActiveCinematic(null);
      setVisitingRoom(null);
      progressSnapshotRef.current = {
        ...progressSnapshotRef.current,
        level: 14,
        score: scoreRef.current,
        baseNetworkWater: baseNetworkWaterRef.current,
        elapsedSeconds: elapsedSecondsRef.current,
        roomReadyToExit: null,
      };
      persistProgress();
      setLevel(14);
    },
    [persistProgress, triggerCelebration]
  );

  const handleCompleteCinematic = useCallback(
    (cinematicId: CinematicPreviewId) => {
      const next: PlayableLevel =
        cinematicId === 'act1-to-2' ? 4 : cinematicId === 'act2a-to-2b' ? 9 : 11;
      const latestScore = scoreRef.current;
      const latestBaseWater = baseNetworkWaterRef.current;
      const latestElapsed = elapsedSecondsRef.current;
      const { nextLives } = getLevelTransitionLifeRecovery(next, lives);
      const enteredAct = getActForLevel(next);
      const nextActCheckpoint: ActCheckpoint | null =
        enteredAct && isActCheckpointEntry(next)
          ? {
              actId: enteredAct.id,
              level: next,
              score: latestScore,
              baseNetworkWater: latestBaseWater,
              elapsedSeconds: latestElapsed,
            }
          : actCheckpoint;

      if (nextLives !== lives) {
        setLives(nextLives);
      }
      if (nextActCheckpoint) {
        setActCheckpoint(nextActCheckpoint);
      }
      setRoomReadyToExit(null);
      setActiveCinematic(null);
      setVisitingRoom(null);
      setIsActive(true);

      progressSnapshotRef.current = {
        ...progressSnapshotRef.current,
        level: next,
        score: latestScore,
        baseNetworkWater: latestBaseWater,
        lives: nextLives,
        actCheckpoint: nextActCheckpoint,
        roomReadyToExit: null,
        elapsedSeconds: latestElapsed,
      };
      persistProgress();
      setLevel(next);
      soundManager.playStart();
    },
    [actCheckpoint, lives, persistProgress]
  );

  const handleScoreUpdate = useCallback(
    (points: number, water: number, celebrate = true) => {
      const nextScore = Math.max(0, scoreRef.current + points);
      scoreRef.current = nextScore;
      setScore(nextScore);
      if (water > 0) {
        const targetWater =
          NETWORK_WATER_BY_LEVEL[levelRef.current] ?? Math.min(88, Math.round((water / 94) * 88));
        const nextBaseWater = Math.max(baseNetworkWaterRef.current, targetWater);
        baseNetworkWaterRef.current = nextBaseWater;
        setBaseNetworkWater(nextBaseWater);
      }
      if (celebrate && (points > 0 || water > 0)) {
        triggerCelebration(100);
      }
    },
    [triggerCelebration]
  );

  const handleUnlockSecret = useCallback((id: BonusMissionId) => {
    setUnlockedSecrets((prev) => (prev.includes(id) ? prev : [...prev, id]));
  }, []);

  const handleCompleteSecret = useCallback(
    (id: BonusMissionId) => {
      if (completedBonusRef.current.includes(id)) return;
      const vault = getSecretVaultById(id);
      const outcome = resolveSecretVaultReward({
        lives: livesRef.current,
        currentShields: bonusShieldsRef.current,
        rewardPoints: vault?.rewardPoints,
      });

      const nextCompleted = [...completedBonusRef.current, id];
      completedBonusRef.current = nextCompleted;
      livesRef.current = outcome.nextLives;
      bonusShieldsRef.current = outcome.nextShields;
      const nextScore = Math.max(0, scoreRef.current + outcome.pointsDelta);
      scoreRef.current = nextScore;

      setCompletedBonus(nextCompleted);
      setUnlockedSecrets((prev) => (prev.includes(id) ? prev : [...prev, id]));
      setLives(outcome.nextLives);
      setBonusShields(outcome.nextShields);
      setScore(nextScore);
      triggerCelebration(90);
    },
    [triggerCelebration]
  );

  const handleMistake = useCallback(() => {
    const now = Date.now();
    if (now - lastMistakeAtRef.current < 600) return;
    lastMistakeAtRef.current = now;

    const outcome = resolveMistakeWithShield({
      lives: livesRef.current,
      bonusShields: bonusShieldsRef.current,
    });

    if (outcome.absorbedByShield) {
      bonusShieldsRef.current = outcome.nextShields;
      setBonusShields(outcome.nextShields);
      soundManager.playStep();
      setShieldAbsorbedVisible(true);
      if (shieldToastTimerRef.current) clearTimeout(shieldToastTimerRef.current);
      shieldToastTimerRef.current = setTimeout(() => {
        setShieldAbsorbedVisible(false);
        shieldToastTimerRef.current = null;
      }, 3200);
      return;
    }

    const currentLives = livesRef.current;
    const nextLives = outcome.nextLives;
    livesRef.current = nextLives;

    if (currentLives <= 1) {
      soundManager.playGameOver();
    } else {
      soundManager.playError();
    }
    setIsShaking(true);
    if (shakeTimerRef.current) clearTimeout(shakeTimerRef.current);
    shakeTimerRef.current = setTimeout(() => {
      setIsShaking(false);
      shakeTimerRef.current = null;
    }, 500);
    setMistakeCount((c) => c + 1);
    setLives(nextLives);
    if (nextLives === 0) {
      setIsActive(false);
    }
  }, []);

  const handleFinalizeLab = useCallback(
    (evalData: Evaluation | null, imgUrl: string | null, labWaterMl?: number | null) => {
      setFinalEvaluation(evalData);
      setFinalImageUrl(imgUrl);
      setFinalLabWaterMl(typeof labWaterMl === 'number' ? labWaterMl : null);
      if (!evalData) {
        setDevWaterBonus(false);
      }
      saveFinalImageSafely(imgUrl);
    },
    []
  );

  const handleExitVisitMode = useCallback(() => {
    setVisitingRoom(null);
  }, []);

  const noopPuzzleComplete = useCallback(() => {}, []);

  const handleGoHome = useCallback(() => {
    if (progressSnapshotRef.current.level === 0) {
      setSkipTitleSplash(false);
      setIntroReturnToken((t) => t + 1);
      return;
    }
    if (persistProgress()) {
      const snap = progressSnapshotRef.current;
      setHasSavedGame(true);
      setSavedGameInfo(
        buildSavedGameInfo({
          level: snap.level,
          score: snap.score,
          elapsedSeconds: elapsedSecondsRef.current,
          lives: snap.lives,
          secondChanceUsed: snap.secondChanceUsed,
          nickname: snap.nickname,
          actCheckpoint: snap.actCheckpoint,
        })
      );
    }
    setVisitingRoom(null);
    setIsActive(false);
    if (livesRef.current <= 0) {
      livesRef.current = 3;
      setLives(3);
    }
    setSkipTitleSplash(false);
    setLevel(0);
  }, [persistProgress]);

  const restoreIfGameOverDev = () => {
    if (lives <= 0) setLives(3);
  };

  const jumpToLevelDev = (targetLevel: number) => {
    restoreIfGameOverDev();
    setRoomReadyToExit(null);
    setActiveCinematic(null);
    setVisitingRoom(null);
    if (targetLevel <= 2) {
      setBaseNetworkWater(0);
      setDevWaterBonus(false);
    } else if (targetLevel >= TOTAL_PLAYABLE_LEVELS) {
      setBaseNetworkWater(88);
      if (targetLevel === OUTRO_LEVEL && !finalEvaluation) {
        setDevWaterBonus(true);
      } else if (targetLevel === TOTAL_PLAYABLE_LEVELS) {
        setDevWaterBonus(false);
      }
    } else {
      const targetWater = NETWORK_WATER_BY_LEVEL[targetLevel - 1] ?? 0;
      setBaseNetworkWater(targetWater);
      setDevWaterBonus(false);
    }
    const targetAct = getActForLevel(targetLevel);
    if (!targetAct || targetAct.id === 1) {
      setActCheckpoint(null);
    } else if (actCheckpoint?.actId !== targetAct.id) {
      const startLevel = targetAct.startLevel;
      setActCheckpoint({
        actId: targetAct.id,
        level: startLevel,
        score,
        baseNetworkWater: NETWORK_WATER_BY_LEVEL[startLevel - 1] ?? 0,
        elapsedSeconds: elapsedSecondsRef.current,
      });
    }
    if (targetLevel > 0 && targetLevel < 14) {
      setIsActive(true);
    } else {
      setIsActive(false);
    }
    setLevel(targetLevel);
  };

  const activeRoomForTeacher = getRoomForLevel(level);
  const teacherStepCtx = {
    level,
    activeRoomId: activeRoomForTeacher?.id ?? null,
    activeRoomEndLevel: activeRoomForTeacher?.endLevel ?? null,
    roomReadyToExit,
    visitingRoom,
    activeCinematic,
  };
  const teacherNextStep = resolveTeacherNextStep(teacherStepCtx);

  const prevLevelDev = () => {
    const prevAction = resolveTeacherPrevStep(teacherStepCtx);
    if (prevAction.kind === 'none') return;
    if (prevAction.kind === 'un-stabilize-room') {
      restoreIfGameOverDev();
      setRoomReadyToExit(null);
      progressSnapshotRef.current = {
        ...progressSnapshotRef.current,
        roomReadyToExit: null,
      };
      persistProgress();
      return;
    }
    jumpToLevelDev(prevAction.targetLevel);
  };

  const previewInterludeDev = (cinematicId: CinematicPreviewId) => {
    restoreIfGameOverDev();
    const targetLevel =
      cinematicId === 'act1-to-2' ? 4 : cinematicId === 'act2a-to-2b' ? 9 : 11;
    const targetWater = NETWORK_WATER_BY_LEVEL[targetLevel - 1] ?? 0;
    setBaseNetworkWater(targetWater);
    setDevWaterBonus(false);
    setVisitingRoom(null);
    setRoomReadyToExit(null);
    setActiveCinematic(cinematicId);
  };

  const skipLevelDev = () => {
    if (teacherNextStep.kind === 'none') return;
    restoreIfGameOverDev();

    if (teacherNextStep.kind === 'start-mission') {
      setRoomReadyToExit(null);
      setActiveCinematic(null);
      setVisitingRoom(null);
      setIsActive(true);
      setLevel(1);
      return;
    }

    if (teacherNextStep.kind === 'stabilize-room') {
      if (level === TOTAL_PLAYABLE_LEVELS) {
        setDevWaterBonus(true);
      }
      handleScoreUpdate(200, NETWORK_WATER_BY_LEVEL[level] ?? 0, false);
      setRoomReadyToExit(teacherNextStep.roomId);
      soundManager.playDoorUnlock();
      progressSnapshotRef.current = {
        ...progressSnapshotRef.current,
        level,
        roomReadyToExit: teacherNextStep.roomId,
      };
      persistProgress();
      return;
    }

    setRoomReadyToExit(null);
    setActiveCinematic(null);
    setVisitingRoom(null);

    if (teacherNextStep.kind === 'finish-outro') {
      setDevWaterBonus(true);
      soundManager.playVictory();
      triggerCelebration(140);
      jumpToLevelDev(OUTRO_LEVEL);
      return;
    }

    if (roomReadyToExit !== activeRoomForTeacher?.id) {
      handleScoreUpdate(200, NETWORK_WATER_BY_LEVEL[level] ?? 0, false);
    }
    jumpToLevelDev(teacherNextStep.targetLevel);
  };

  const buyHeart = useCallback(() => {
    if (level > 0 && level < TOTAL_PLAYABLE_LEVELS && score >= HEART_COST_POINTS && lives > 0 && lives < 3) {
      setScore((s) => {
        const next = s - HEART_COST_POINTS;
        scoreRef.current = next;
        return next;
      });
      setLives(l => Math.min(3, l + 1));
      soundManager.playHeartRestore();
    }
  }, [level, score, lives]);

  const activeObjectiveText =
    objectiveEntry.level === level ? objectiveEntry.text : '';

  const discoveredTermsSet = useMemo(() => new Set(discoveredTerms), [discoveredTerms]);

  const naiaHintContextValue = useMemo(
    () => ({
      level,
      isHintOpen: showHint,
      setIsHintOpen: setShowHint,
      objectiveText: activeObjectiveText,
      setObjectiveText,
      isMuted,
      nickname,
      discoveredTermsSet,
    }),
    [level, showHint, activeObjectiveText, setObjectiveText, isMuted, nickname, discoveredTermsSet]
  );

  const activeRoom = useMemo(() => getRoomForLevel(level), [level]);
  const activeRoomId = activeRoom?.id ?? null;

  const handleActiveRoomScan = useCallback(
    (costPoints: number) => {
      if (activeRoomId) handleRoomScan(activeRoomId, costPoints);
    },
    [activeRoomId, handleRoomScan]
  );

  const handleActivePuzzleComplete = useCallback(
    (solved: PlayableLevel) => {
      if (activeRoomId) handleRoomPuzzleComplete(activeRoomId, solved);
    },
    [activeRoomId, handleRoomPuzzleComplete]
  );

  const handleActiveRoomExit = useCallback(() => {
    if (activeRoomId) handleRoomExit(activeRoomId);
  }, [activeRoomId, handleRoomExit]);

  const isIntroScreen = level === 0;
  const isActiveRoom25D = Boolean(
    activeRoom && lives > 0 && activeCinematic === null
  );
  const isVisitingRoom25D = Boolean(
    visitingRoom && level >= 1 && level < OUTRO_LEVEL && lives > 0 && activeCinematic === null
  );
  const isViewingRoom25D = isActiveRoom25D || isVisitingRoom25D;
  const displayedRoomConfig = visitingRoom
    ? ROOM_CONFIGS[visitingRoom]
    : activeRoom;

  // Staged, memory-bounded preloading:
  // 1) Pin & decode the visible phase of the displayed room at high priority
  // 2) Warm the room's alternate phase (e.g. stabilized planes) at normal priority right after
  // 3) Warm next cinematic + next room's alert planes ONLY (idle normally, promoted to normal near room exit)
  useEffect(() => {
    if (!displayedRoomConfig) return;
    const isVisiting = visitingRoom !== null;
    const isNearRoomExit =
      !isVisiting &&
      Boolean(
        activeRoom &&
          (roomReadyToExit === activeRoom.id || level >= activeRoom.endLevel)
      );
    const preferStabilized =
      isVisiting || Boolean(activeRoom && roomReadyToExit === activeRoom.id);

    const plan = getStagedRoomPreloadPlan(
      displayedRoomConfig.id,
      ROOM_CONFIGS,
      {
        'act1-to-2': ACT1_TO_ACT2_CINEMATIC,
        'act2a-to-2b': ACT2A_TO_2B_CINEMATIC,
        'act2-to-3': ACT2_TO_3_CINEMATIC,
      },
      { preferStabilized }
    );

    pinActiveImageUrls(plan.critical);
    preloadImageUrls(plan.critical, 'high');

    let cancelDeferred: (() => void) | null = null;
    const deferredTimer = window.setTimeout(() => {
      cancelDeferred = preloadImageUrls(
        plan.deferred,
        isNearRoomExit ? 'normal' : 'idle'
      );
    }, 1500);

    const cancelNext =
      !isVisiting && plan.next.length > 0
        ? preloadImageUrls(plan.next, isNearRoomExit ? 'normal' : 'idle')
        : null;

    return () => {
      window.clearTimeout(deferredTimer);
      cancelDeferred?.();
      cancelNext?.();
    };
  }, [displayedRoomConfig, activeRoom, visitingRoom, roomReadyToExit, level]);

  // Warm Game Over backdrop only when player is down to their last life
  useEffect(() => {
    if (lives === 1 && level > 0 && level < TOTAL_PLAYABLE_LEVELS) {
      return preloadImageUrls(['/chapters/gameover.webp'], 'idle');
    }
  }, [lives, level]);

  const completedCountOverride =
    isActiveRoom25D && activeRoom && roomReadyToExit === activeRoom.id
      ? activeRoom.endLevel
      : undefined;

  return (
    <MotionConfig reducedMotion="user">
    <NaiaHintContext.Provider value={naiaHintContextValue}>
    <div
      className={
        isViewingRoom25D
          ? 'h-[100dvh] w-full bg-[#05070b] text-slate-200 font-sans flex flex-col items-center p-0 overflow-hidden relative'
          : isIntroScreen
          ? 'h-[100dvh] w-full bg-[#05070b] text-slate-200 font-sans flex flex-col items-center overflow-x-hidden overflow-y-auto relative'
          : 'min-h-screen bg-[#05070b] text-slate-200 font-sans flex flex-col items-center p-4 pb-2 overflow-hidden relative'
      }
    >
      {/* Decorative background elements (skipped for Intro/2.5D Rooms/GameOver/Outro which have dedicated backdrops) */}
      {level > 0 && level < OUTRO_LEVEL && lives > 0 && !isViewingRoom25D && activeCinematic === null && <ActBokehBackground level={level} />}
      <AppFeedbackOverlays
        isSuccessFlash={isSuccessFlash}
        shieldAbsorbedVisible={shieldAbsorbedVisible}
        prefersReducedMotion={prefersReducedMotion}
      />

      <HUD
        level={level}
        elapsedSeconds={elapsedSeconds}
        lives={lives}
        bonusShields={bonusShields}
        unlockedSecrets={unlockedSecrets}
        completedBonus={completedBonus}
        score={score}
        isDevMode={isDevMode}
        devAnswers={devAnswers}
        isMuted={isMuted}
        discoveredCount={discoveredTerms.filter(t => t in TERMS_DICTIONARY).length}
        totalTerms={Object.keys(TERMS_DICTIONARY).length}
        setIsDevMode={setIsDevMode}
        onOpenTeacherKit={() => setShowTeacherKit(true)}
        setShowGlossary={setShowGlossary}
        setLevel={jumpToLevelDev}
        onPreloadLevel={preloadLevel}
        onPreviewInterlude={previewInterludeDev}
        prevLevelDev={prevLevelDev}
        skipLevelDev={skipLevelDev}
        teacherNextLabel={teacherNextStep.label}
        teacherNextAriaLabel={teacherNextStep.ariaLabel}
        buyHeart={buyHeart}
        onGoHome={handleGoHome}
        onToggleMute={() => setIsMuted(m => !m)}
        hideHeader={level === 0 && (isBriefingOpen || isTitleSplash)}
        showSplashFullscreen={level === 0 && isTitleSplash && !isBriefingOpen}
        immersiveRoom={isViewingRoom25D}
        roomLabel={displayedRoomConfig?.hudLabel}
        completedCountOverride={completedCountOverride}
        visitingRoom={visitingRoom}
        onVisitRoom={(targetRoomId) => {
          if (level >= 1 && level < OUTRO_LEVEL) setVisitingRoom(targetRoomId);
        }}
        onExitVisitMode={() => setVisitingRoom(null)}
      />

      {/* Glossary Modal */}
      <AnimatePresence>
        {showGlossary && (
          <GlossaryModal
            key="glossary-modal"
            discoveredTerms={discoveredTerms}
            isDevMode={isDevMode}
            level={level}
            isMuted={isMuted}
            onClose={() => setShowGlossary(false)}
          />
        )}
      </AnimatePresence>

      {/* Credits Modal (Constellation Echo) */}
      <AnimatePresence>
        {showCreditsModal && (
          <CreditsModal
            key="credits-modal"
            isDevMode={isDevMode}
            onOpenTeacherKit={() => setShowTeacherKit(true)}
            onOpenTeacherAccess={() => setShowDevModal(true)}
            onClose={() => setShowCreditsModal(false)}
          />
        )}
      </AnimatePresence>

      {/* Teacher Access Modal */}
      <AnimatePresence>
        {showDevModal && (
          <TeacherAccessModal
            key="teacher-access-modal"
            isDevMode={isDevMode}
            onAuthenticated={handleTeacherAuthenticated}
            onDisableDevMode={() => setIsDevMode(false)}
            onClose={() => setShowDevModal(false)}
          />
        )}
      </AnimatePresence>

      {/* Teacher Kit Modal (lazy-loaded, sans corrigés) */}
      <Suspense fallback={null}>
        <AnimatePresence>
          {showTeacherKit && (
            <TeacherKitModal key="teacher-kit-modal" onClose={() => setShowTeacherKit(false)} />
          )}
        </AnimatePresence>
      </Suspense>

      {/* V2 Transition Cinematics */}
      <TransitionCinematics
        activeCinematic={activeCinematic}
        nickname={nickname}
        isMuted={isMuted}
        onToggleMute={() => setIsMuted((m) => !m)}
        onComplete={handleCompleteCinematic}
      />

      {/* Main Content Area */}
      <motion.main 
        className={`w-full relative ${
          isIntroScreen
            ? `flex-1 min-h-0 flex flex-col px-4 ${isTitleSplash ? 'pt-3 pb-1' : 'pt-12 sm:pt-14 pb-1'}`
            : level > 0 && level < OUTRO_LEVEL && lives > 0
            ? isViewingRoom25D
              ? 'flex-1 h-full p-0'
              : 'flex-1 pt-14 md:pt-[68px] pb-6'
            : 'pt-14 md:pt-16 pb-2 my-auto'
        }`}
        animate={isShaking && !prefersReducedMotion ? {
          x: [-5, 5, -3, 3, 0],
          transition: { duration: 0.3 }
        } : { x: 0 }}
      >
        <Suspense fallback={<LevelLoadingFallback />}>
        <AnimatePresence mode="wait" onExitComplete={() => window.scrollTo(0, 0)}>
          {level > 0 && lives === 0 && level !== OUTRO_LEVEL ? (
            <GameOver
              key="gameover"
              onRetry={startGame}
              onResumeLevel={!secondChanceUsed ? resumeFromLockout : undefined}
              onResumeAct={effectiveActCheckpoint ? resumeFromActCheckpoint : undefined}
              actCheckpoint={effectiveActCheckpoint}
              onGoHome={handleGoHome}
              nickname={nickname}
              level={level}
              score={score}
              elapsedSeconds={elapsedSeconds}
              secondChanceUsed={secondChanceUsed}
            />
          ) : level === 0 ? (
            <Intro 
              key="intro" 
              onStart={startGame} 
              hasSavedGame={hasSavedGame} 
              savedGameInfo={savedGameInfo}
              onLoadGame={loadGame} 
              isMuted={isMuted}
              onToggleMute={() => setIsMuted(m => !m)}
              onBriefingOpenChange={setIsBriefingOpen}
              onSplashActiveChange={setIsTitleSplash}
              skipSplash={skipTitleSplash}
              returnToMenuToken={introReturnToken}
            />
          ) : visitingRoom !== null ? (
            <MissionRoom25D
              key={`visit-${visitingRoom}`}
              roomId={visitingRoom}
              currentLevel={ROOM_CONFIGS[visitingRoom].endLevel}
              roomDone={true}
              visitMode={true}
              levelAttemptKey={levelAttemptKey}
              collectedItems={collectedItems}
              usedItemIds={usedItemIds}
              scannedItemIds={scannedItemIds}
              lives={lives}
              unlockedSecretIds={unlockedSecrets}
              completedSecretIds={completedBonus}
              onUnlockSecret={handleUnlockSecret}
              onCompleteSecret={handleCompleteSecret}
              onCollectItem={handleCollectItem}
              onUseItem={handleUseItem}
              onScanItem={handleMarkItemScanned}
              onPuzzleScore={handleScoreUpdate}
              onPuzzleMistake={handleMistake}
              onPuzzleComplete={noopPuzzleComplete}
              onExitRoom={handleExitVisitMode}
              onReturnToActiveMission={handleExitVisitMode}
              isDevMode={isDevMode}
              isMuted={isMuted}
              isTabHidden={isTabHidden}
              nickname={nickname}
              finalEvaluation={finalEvaluation}
              finalImageUrl={finalImageUrl}
              finalLabWaterMl={finalLabWaterMl}
              onFinalizeLab={handleFinalizeLab}
            />
          ) : activeRoom && level >= 1 && level <= TOTAL_PLAYABLE_LEVELS ? (
            <MissionRoom25D
              key={`room-${activeRoom.id}`}
              roomId={activeRoom.id}
              currentLevel={level as PlayableLevel}
              roomDone={roomReadyToExit === activeRoom.id}
              levelAttemptKey={levelAttemptKey}
              collectedItems={collectedItems}
              usedItemIds={usedItemIds}
              scannedItemIds={scannedItemIds}
              score={score}
              lives={lives}
              roomScanCount={roomScanCounts[activeRoom.id] ?? 0}
              unlockedSecretIds={unlockedSecrets}
              completedSecretIds={completedBonus}
              onUnlockSecret={handleUnlockSecret}
              onCompleteSecret={handleCompleteSecret}
              onCollectItem={handleCollectItem}
              onUseItem={handleUseItem}
              onScanItem={handleMarkItemScanned}
              onRoomScan={handleActiveRoomScan}
              onPuzzleScore={handleScoreUpdate}
              onPuzzleMistake={handleMistake}
              onPuzzleComplete={handleActivePuzzleComplete}
              onExitRoom={handleActiveRoomExit}
              isDevMode={isDevMode}
              isMuted={isMuted}
              isTabHidden={isTabHidden}
              nickname={nickname}
              finalEvaluation={finalEvaluation}
              finalImageUrl={finalImageUrl}
              finalLabWaterMl={finalLabWaterMl}
              onFinalizeLab={handleFinalizeLab}
            />
          ) : level === OUTRO_LEVEL ? (
            <Outro 
              key="outro" 
              elapsedSeconds={elapsedSeconds} 
              score={score} 
              waterSaved={waterSaved}
              mistakeCount={mistakeCount}
              onRestart={startGame} 
              nickname={nickname}
              evaluation={finalEvaluation}
              imageUrl={finalImageUrl}
              labWaterMl={finalLabWaterMl}
              leaderboard={leaderboard}
              completedBonus={completedBonus}
              isMuted={isMuted}
            />
          ) : null}
        </AnimatePresence>
        </Suspense>
      </motion.main>

      {/* Background moved to the top for z-index layering */}

      {!isViewingRoom25D &&
        (isIntroScreen ? (
          <motion.footer
            initial={prefersReducedMotion ? false : isTitleSplash ? { opacity: 0 } : { opacity: 0, y: 6 }}
            animate={isTitleSplash ? { opacity: 1 } : { opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: EASE_OUT_EXPO }}
            className={`shrink-0 w-full max-w-4xl mx-auto flex justify-center relative z-20 ${
              isTitleSplash ? 'pt-1 pb-3 sm:pb-4' : 'pt-1 pb-2.5 sm:pb-3'
            }`}
          >
            <button
              type="button"
              onClick={handleFooterCreditClick}
              aria-label="Crédits de l’équipe Constellation Echo et accès enseignant"
              className={`text-[11px] font-sans px-3 py-1 rounded-md cursor-pointer select-none transition-colors ${
                isTitleSplash
                  ? 'text-slate-400/60 hover:text-slate-200/85'
                  : 'text-slate-500/75 hover:text-slate-300/90'
              }`}
            >
              Réalisé par la constellation Echo
            </button>
          </motion.footer>
        ) : (
          <motion.footer
            initial={prefersReducedMotion ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45, ease: EASE_OUT_EXPO }}
            className="w-full max-w-4xl mx-auto flex justify-center relative z-20 pt-2"
          >
            <button
              type="button"
              onClick={handleFooterCreditClick}
              aria-label="Crédits de l’équipe Constellation Echo et accès enseignant"
              className="text-[11px] font-sans text-slate-500/75 hover:text-slate-300/90 px-3 py-1.5 rounded-md cursor-pointer select-none transition-colors"
            >
              Réalisé par la constellation Echo
            </button>
          </motion.footer>
        ))}
    </div>
    </NaiaHintContext.Provider>
    </MotionConfig>
  );
}

