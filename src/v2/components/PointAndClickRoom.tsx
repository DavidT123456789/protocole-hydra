import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import { X, AudioLines, Square, CheckCircle2 } from 'lucide-react';
import { FACTS, LEVEL_NAMES, SCANNER_COST_POINTS } from '../../constants';
import { NaiaAvatar } from '../../components/NaiaAvatar';
import SpeechListenButton from '../../components/SpeechListenButton';
import { soundManager } from '../../utils/soundManager';
import { getNaiaEmotionTheme } from '../../utils/naiaTheme';
import { useNaiaSpeech } from '../../utils/useNaiaSpeech';
import {
  MODAL_BACKDROP_MOTION,
  MODAL_PANEL_MOTION,
} from '../../utils/motion';
import { UI_BUTTONS, UI_SURFACES } from '../../utils/uiTheme';
import { BACK_PRIORITY, isEditableEventTarget } from '../../utils/keyboardShortcuts';
import { useBackShortcut } from '../../utils/useBackShortcut';
import SceneStage25D from './SceneStage25D';
import InventoryDock from './InventoryDock';
import DiegeticStationModal from './DiegeticStationModal';
import ItemInspectionShowcase, {
  type ShowcaseMode,
} from './ItemInspectionShowcase';
import FlyingCollectibleOverlay, {
  type FlyingCollectible,
  type OriginPickupRipple,
} from './FlyingCollectibleOverlay';
import SecretVaultModal from './SecretVaultModal';
import {
  getSecretVaultsForRoom,
  selectRoomSecretSonarTarget,
  type SecretVaultConfig,
} from '../utils/secretVaultRules';
import type { BonusMissionId } from '../../components/BonusMissions';
import type { RoomConfig } from '../data/roomRegistry';
import {
  getRoomHotspotStatus,
  getRoomStabilizationRatio,
  getRoomVisualStage,
} from '../data/roomRules';
import {
  DEFAULT_FLIGHT_BOX_SIZE,
  computePickupOrigin,
  computeStowEndScale,
  computeStowStartScale,
  computeStowTrajectory,
  getWorldHiddenItemIds,
  resolveDiscoveryCloseAction,
  type RectBounds,
} from '../utils/pickupChoreography';
import {
  getEffectiveUsedItemIds,
  resolveKeyScanRitual,
  resolvePersistentScannedTargets,
  resolveRoomScannerCost,
  resolveStationDocumentContext,
  selectNextScannerTargetItem,
} from '../utils/stationItemUsage';
import { linkGlossaryTermsInText } from '../utils/inlineGlossary';
import type {
  InventoryItem,
  NaiaPortraitEmotion,
  PlayableLevel,
  RoomHotspot,
  RoomState,
} from '../types';

export interface PointAndClickRoomProps {
  room: RoomConfig;
  currentLevel: PlayableLevel;
  roomDone: boolean;
  visitMode?: boolean;
  levelAttemptKey: number;
  collectedItems: string[];
  usedItemIds?: string[];
  scannedItemIds?: string[];
  score?: number;
  lives?: number;
  roomScanCount?: number;
  midActHealCueKey?: number;
  unlockedSecretIds?: BonusMissionId[];
  completedSecretIds?: BonusMissionId[];
  onUnlockSecret?: (id: BonusMissionId) => void;
  onCompleteSecret?: (id: BonusMissionId) => void;
  onSecretMistake?: () => void;
  onCollectItem: (itemId: string) => void;
  onUseItem?: (itemId: string) => void;
  onScanItem?: (itemId: string) => void;
  onRoomScan?: (costPoints: number) => void;
  onPuzzleComplete: (solvedLevel: PlayableLevel) => void;
  onExitRoom: () => void;
  onReturnToActiveMission?: () => void;
  isDevMode: boolean;
  isMuted: boolean;
  isTabHidden?: boolean;
  renderPuzzle: (args: {
    level: PlayableLevel;
    onSolvedStateChange: (solved: boolean) => void;
    onComplete: () => void;
  }) => React.ReactNode;
}

export default function PointAndClickRoom({
  room,
  currentLevel,
  roomDone,
  visitMode = false,
  levelAttemptKey,
  collectedItems,
  usedItemIds = [],
  scannedItemIds: persistedScannedItemIds = [],
  score = 0,
  lives = 3,
  roomScanCount = 0,
  midActHealCueKey = 0,
  unlockedSecretIds = [],
  completedSecretIds = [],
  onUnlockSecret,
  onCompleteSecret,
  onSecretMistake,
  onCollectItem,
  onUseItem,
  onScanItem,
  onRoomScan,
  onPuzzleComplete,
  onExitRoom,
  onReturnToActiveMission,
  isDevMode,
  isMuted,
  isTabHidden = false,
  renderPuzzle,
}: PointAndClickRoomProps) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const [activePuzzleLevel, setActivePuzzleLevel] = useState<PlayableLevel | null>(null);
  const [isActivePuzzleSolved, setIsActivePuzzleSolved] = useState(false);
  const [zoomOrigin, setZoomOrigin] = useState<{ x: number; y: number } | null>(null);
  const [scannerActive, setScannerActive] = useState(false);
  const [scannerBusy, setScannerBusy] = useState(false);
  const [scannerPopoverOpen, setScannerPopoverOpen] = useState(false);
  const [localScannedItemIds, setLocalScannedItemIds] = useState<string[]>([]);
  const [highlightedHotspotId, setHighlightedHotspotId] = useState<string | null>(null);
  const [newlyCollectedId, setNewlyCollectedId] = useState<string | null>(null);
  const [flyingCollectibles, setFlyingCollectibles] = useState<FlyingCollectible[]>([]);
  const [originRipples, setOriginRipples] = useState<OriginPickupRipple[]>([]);
  const [justLandedId, setJustLandedId] = useState<string | null>(null);
  const [openContainerIds, setOpenContainerIds] = useState<string[]>([]);
  const [localUsedItemIds, setLocalUsedItemIds] = useState<string[]>([]);
  const [requireKeyScanOnOpen, setRequireKeyScanOnOpen] = useState(false);
  const [showcaseSession, setShowcaseSession] = useState<{
    item: InventoryItem;
    mode: ShowcaseMode;
  } | null>(null);
  const [naiaOverride, setNaiaOverride] = useState<{
    emotion: NaiaPortraitEmotion;
    message: string;
  } | null>(null);
  const [isNaiaOpen, setIsNaiaOpen] = useState(true);
  const [hasUnreadNaia, setHasUnreadNaia] = useState(false);
  const {
    speechAvailable,
    isSpeaking: isSpeakingNaia,
    stopSpeech: stopNaiaSpeech,
    toggleSpeech: toggleNaiaSpeech,
  } = useNaiaSpeech(isMuted);
  const reportSpeech = useNaiaSpeech(isMuted);
  const [inspectedReportLevel, setInspectedReportLevel] = useState<PlayableLevel | null>(null);
  const [activeSecretVaultId, setActiveSecretVaultId] = useState<BonusMissionId | null>(null);
  const [visualStage, setVisualStage] = useState<number>(() =>
    getRoomVisualStage(currentLevel, room.startLevel, room.endLevel, roomDone)
  );
  const roomSecretVaults = useMemo(() => getSecretVaultsForRoom(room.id), [room.id]);
  const activeSecretVault = useMemo(
    () =>
      activeSecretVaultId
        ? roomSecretVaults.find((v) => v.id === activeSecretVaultId) ?? null
        : null,
    [activeSecretVaultId, roomSecretVaults]
  );
  const visualStageRef = useRef(visualStage);
  visualStageRef.current = visualStage;
  const [evolutionPulseKey, setEvolutionPulseKey] = useState(0);

  const openTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scannerTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scannerActiveRef = useRef(false);
  const highlightTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const overrideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const autoCollapseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stageRevealTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const landedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const flightCounterRef = useRef(0);
  const rippleCounterRef = useRef(0);
  const pendingCommitIdsRef = useRef<Set<string>>(new Set());
  const onCollectItemRef = useRef(onCollectItem);
  onCollectItemRef.current = onCollectItem;
  const slotRefsMap = useRef<Record<string, HTMLButtonElement | null>>({});
  const pendingChoreographyRef = useRef(false);
  const activePuzzleSolvedRef = useRef(false);
  const isNaiaOpenRef = useRef(isNaiaOpen);
  isNaiaOpenRef.current = isNaiaOpen;
  const naiaOverrideRef = useRef(naiaOverride);
  naiaOverrideRef.current = naiaOverride;
  const pendingUnreadAfterOverrideRef = useRef(false);
  const lastHealKeyRef = useRef(midActHealCueKey);

  const flushPendingItemCommits = useCallback(() => {
    if (pendingCommitIdsRef.current.size === 0) return;
    for (const id of pendingCommitIdsRef.current) {
      onCollectItemRef.current(id);
    }
    pendingCommitIdsRef.current.clear();
  }, []);

  const clearAutoCollapseTimer = useCallback(() => {
    if (autoCollapseTimerRef.current) {
      clearTimeout(autoCollapseTimerRef.current);
      autoCollapseTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      flushPendingItemCommits();
      if (openTimerRef.current) clearTimeout(openTimerRef.current);
      if (scannerTimerRef.current) clearTimeout(scannerTimerRef.current);
      if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current);
      if (overrideTimerRef.current) clearTimeout(overrideTimerRef.current);
      if (autoCollapseTimerRef.current) clearTimeout(autoCollapseTimerRef.current);
      if (stageRevealTimerRef.current) clearTimeout(stageRevealTimerRef.current);
      if (landedTimerRef.current) clearTimeout(landedTimerRef.current);
    };
  }, [flushPendingItemCommits]);

  // Reset transient UI state when changing room or external level jump
  useEffect(() => {
    flushPendingItemCommits();
    if (openTimerRef.current) {
      clearTimeout(openTimerRef.current);
      openTimerRef.current = null;
    }
    if (scannerTimerRef.current) {
      clearTimeout(scannerTimerRef.current);
      scannerTimerRef.current = null;
    }
    if (highlightTimerRef.current) {
      clearTimeout(highlightTimerRef.current);
      highlightTimerRef.current = null;
    }
    if (stageRevealTimerRef.current) {
      clearTimeout(stageRevealTimerRef.current);
      stageRevealTimerRef.current = null;
    }
    if (landedTimerRef.current) {
      clearTimeout(landedTimerRef.current);
      landedTimerRef.current = null;
    }
    setActivePuzzleLevel(null);
    setIsActivePuzzleSolved(false);
    setInspectedReportLevel(null);
    setActiveSecretVaultId(null);
    setZoomOrigin(null);
    scannerActiveRef.current = false;
    setScannerActive(false);
    setScannerBusy(false);
    setScannerPopoverOpen(false);
    setLocalScannedItemIds([]);
    setHighlightedHotspotId(null);
    setNewlyCollectedId(null);
    setFlyingCollectibles([]);
    setOriginRipples([]);
    setJustLandedId(null);
    setOpenContainerIds([]);
    setRequireKeyScanOnOpen(false);
    setShowcaseSession(null);
    if (overrideTimerRef.current) {
      clearTimeout(overrideTimerRef.current);
      overrideTimerRef.current = null;
    }
    clearAutoCollapseTimer();
    pendingUnreadAfterOverrideRef.current = false;
    setNaiaOverride(null);
    activePuzzleSolvedRef.current = false;
    pendingChoreographyRef.current = false;
    setVisualStage(
      getRoomVisualStage(currentLevel, room.startLevel, room.endLevel, roomDone)
    );
  }, [room.id, clearAutoCollapseTimer, flushPendingItemCommits]);

  // Close open puzzle/report if level jumps externally (e.g. Teacher level select)
  useEffect(() => {
    if (openTimerRef.current) {
      clearTimeout(openTimerRef.current);
      openTimerRef.current = null;
    }
    setActivePuzzleLevel(null);
    setIsActivePuzzleSolved(false);
    setInspectedReportLevel(null);
    setActiveSecretVaultId(null);
    setZoomOrigin(null);
    setRequireKeyScanOnOpen(false);
    activePuzzleSolvedRef.current = false;
    if (!pendingChoreographyRef.current) {
      const nextStage = getRoomVisualStage(
        currentLevel,
        room.startLevel,
        room.endLevel,
        roomDone
      );
      if (nextStage > visualStageRef.current) {
        setEvolutionPulseKey((k) => k + 1);
      }
      setVisualStage(nextStage);
    }
  }, [currentLevel, room.startLevel, room.endLevel, roomDone, levelAttemptKey]);

  const reportCloseBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (inspectedReportLevel === null) return;
    const rafId = window.requestAnimationFrame(() => {
      reportCloseBtnRef.current?.focus({ preventScroll: true });
    });
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setInspectedReportLevel(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [inspectedReportLevel]);

  useEffect(() => {
    if (
      !isNaiaOpen ||
      activePuzzleLevel !== null ||
      inspectedReportLevel !== null ||
      activeSecretVault !== null ||
      showcaseSession !== null
    ) {
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (overrideTimerRef.current) clearTimeout(overrideTimerRef.current);
        clearAutoCollapseTimer();
        pendingUnreadAfterOverrideRef.current = false;
        setIsNaiaOpen(false);
        setNaiaOverride(null);
        setHasUnreadNaia(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    isNaiaOpen,
    activePuzzleLevel,
    inspectedReportLevel,
    activeSecretVault,
    showcaseSession,
    clearAutoCollapseTimer,
  ]);

  const stabilizationRatio = useMemo(
    () =>
      getRoomStabilizationRatio(
        currentLevel,
        room.startLevel,
        room.endLevel,
        roomDone
      ),
    [currentLevel, room.startLevel, room.endLevel, roomDone]
  );

  // Room ambience lifecycle: distinct soundscape per room, settling into calm when stabilized
  // (Salle 4 keeps its sunlit music & nature blooming even after stabilization / terrace open)
  useEffect(() => {
    if (isMuted || isTabHidden) {
      soundManager.stopAmbience(320);
      return;
    }
    soundManager.setAmbienceStabilization(roomDone ? 1 : stabilizationRatio);
    soundManager.setAmbienceDucked(
      activePuzzleLevel !== null || activeSecretVault !== null
    );
    soundManager.startAmbience(room.ambienceMode);
  }, [
    isMuted,
    isTabHidden,
    roomDone,
    room.ambienceMode,
    stabilizationRatio,
    activePuzzleLevel,
    activeSecretVault,
  ]);

  useEffect(() => {
    const mode = room.ambienceMode;
    return () => {
      soundManager.setAmbienceDucked(false);
      soundManager.stopAmbience(650, mode);
    };
  }, [room.ambienceMode]);

  const roomState: RoomState = useMemo(
    () => ({
      currentLevel,
      roomCompleted: roomDone,
      collectedItems,
      isDevMode,
    }),
    [currentLevel, roomDone, collectedItems, isDevMode]
  );

  const baseGuide = useMemo(() => {
    if (visitMode) {
      return {
        emotion: 'happy' as const,
        message: room.visitMessage,
      };
    }
    return room.getGuideMessage(roomState);
  }, [visitMode, room, roomState]);

  const baseGuideKey = `${room.id}:${baseGuide.emotion}:${baseGuide.message}`;

  // Auto-open NAÏA whenever a new room/step guidance arrives, then gently fold into `•••` after 7s if untouched
  useEffect(() => {
    if (naiaOverrideRef.current !== null) {
      pendingUnreadAfterOverrideRef.current = true;
      return;
    }
    clearAutoCollapseTimer();
    setIsNaiaOpen(true);
    setHasUnreadNaia(false);
    autoCollapseTimerRef.current = setTimeout(() => {
      autoCollapseTimerRef.current = null;
      if (naiaOverrideRef.current === null) {
        setIsNaiaOpen(false);
        setHasUnreadNaia(true);
      }
    }, 7000);
  }, [baseGuideKey, clearAutoCollapseTimer]);

  const closeNaiaBubble = useCallback(() => {
    if (overrideTimerRef.current) clearTimeout(overrideTimerRef.current);
    clearAutoCollapseTimer();
    pendingUnreadAfterOverrideRef.current = false;
    setIsNaiaOpen(false);
    setNaiaOverride(null);
    setHasUnreadNaia(false);
  }, [clearAutoCollapseTimer]);

  const handleToggleNaia = () => {
    soundManager.playClick();
    if (overrideTimerRef.current) clearTimeout(overrideTimerRef.current);
    clearAutoCollapseTimer();
    pendingUnreadAfterOverrideRef.current = false;
    if (isNaiaOpen) {
      setIsNaiaOpen(false);
      setNaiaOverride(null);
      setHasUnreadNaia(false);
    } else {
      setIsNaiaOpen(true);
      setHasUnreadNaia(false);
    }
  };

  const showTemporaryGuide = (
    emotion: NaiaPortraitEmotion,
    message: string,
    durationMs = 4500
  ) => {
    if (overrideTimerRef.current) clearTimeout(overrideTimerRef.current);
    clearAutoCollapseTimer();
    naiaOverrideRef.current = { emotion, message };
    setNaiaOverride({ emotion, message });
    setIsNaiaOpen(true);
    setHasUnreadNaia(false);
    overrideTimerRef.current = setTimeout(() => {
      naiaOverrideRef.current = null;
      setIsNaiaOpen(false);
      setNaiaOverride(null);
      if (pendingUnreadAfterOverrideRef.current) {
        pendingUnreadAfterOverrideRef.current = false;
        setHasUnreadNaia(true);
      }
    }, durationMs);
  };

  // Surface a celebratory NAÏA cue when the mid-Act II heal triggers (N7 -> N8)
  useEffect(() => {
    if (midActHealCueKey > lastHealKeyRef.current) {
      lastHealKeyRef.current = midActHealCueKey;
      showTemporaryGuide(
        'happy',
        'Maintenance circulaire réussie (+1 vie restaurée) ! Dernier poste ici : raccordez l’échangeur thermique en boucle fermée.',
        5500
      );
    }
  }, [midActHealCueKey]);

  const pingHotspot = useCallback(
    (hotspotId: string, durationMs = 4500) => {
      // If the targeted item/hotspot is hidden inside a closed container (e.g. desk drawer),
      // redirect the highlight pulse to that container so the player sees what to open.
      const targetHotspot = room.hotspots.find(
        (h) => h.id === hotspotId || h.itemId === hotspotId
      );
      const resolvedId =
        targetHotspot?.containedIn &&
        !openContainerIds.includes(targetHotspot.containedIn)
          ? targetHotspot.containedIn
          : targetHotspot?.id ?? hotspotId;

      if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current);
      setHighlightedHotspotId(resolvedId);
      highlightTimerRef.current = setTimeout(() => {
        setHighlightedHotspotId(null);
      }, durationMs);
    },
    [room.hotspots, openContainerIds]
  );

  const handleToggleContainer = useCallback((containerId: string) => {
    setOpenContainerIds((prev) => {
      const isCurrentlyOpen = prev.includes(containerId);
      soundManager.playDrawerSlide(!isCurrentlyOpen);
      return isCurrentlyOpen
        ? prev.filter((id) => id !== containerId)
        : [...prev, containerId];
    });
    setHighlightedHotspotId((curr) => (curr === containerId ? null : curr));
  }, []);

  const scannedItemIds = useMemo(() => {
    const roomItemIdSet = new Set(room.items.map((item) => item.id));
    return Array.from(
      new Set([...persistedScannedItemIds, ...localScannedItemIds])
    ).filter((id) => roomItemIdSet.has(id));
  }, [room.items, persistedScannedItemIds, localScannedItemIds]);

  const remainingUnscannedCount = useMemo(
    () =>
      room.items.filter(
        (item) =>
          !collectedItems.includes(item.id) && !scannedItemIds.includes(item.id)
      ).length,
    [room.items, collectedItems, scannedItemIds]
  );

  const nextScanCost = useMemo(
    () =>
      resolveRoomScannerCost({
        scanCountInRoom: roomScanCount,
        roomCompleted: roomDone,
        remainingCluesCount: remainingUnscannedCount,
        visitMode,
        isDevMode,
        costPoints: SCANNER_COST_POINTS,
      }),
    [roomScanCount, roomDone, remainingUnscannedCount, visitMode, isDevMode]
  );

  const canAffordScan = nextScanCost <= 0 || score >= nextScanCost;

  const triggerScanner = useCallback(() => {
    if (scannerActiveRef.current) return;

    const allRoomItemsCollected = room.items.every((item) =>
      collectedItems.includes(item.id)
    );
    if (allRoomItemsCollected) {
      const secretTarget = selectRoomSecretSonarTarget(
        roomSecretVaults,
        completedSecretIds
      );
      if (secretTarget) {
        const isCoarsePointer =
          typeof window !== 'undefined' &&
          Boolean(window.matchMedia?.('(pointer: coarse)').matches);
        scannerActiveRef.current = true;
        setScannerBusy(true);
        soundManager.playInspect();
        pingHotspot(`vault:${secretTarget.id}`, isCoarsePointer ? 6500 : 5500);
        showTemporaryGuide(
          'thinking',
          secretTarget.sonarClue,
          isCoarsePointer ? 6500 : 5500
        );
        if (scannerTimerRef.current) clearTimeout(scannerTimerRef.current);
        scannerTimerRef.current = setTimeout(() => {
          scannerActiveRef.current = false;
          setScannerBusy(false);
        }, 2500);
        return;
      }

      soundManager.playClick();
      showTemporaryGuide(
        'happy',
        'Tous les éléments de cette salle ont déjà été trouvés !',
        3500
      );
      return;
    }

    if (!canAffordScan) {
      soundManager.playLocked();
      return;
    }

    scannerActiveRef.current = true;
    soundManager.playInspect();
    if (scannerTimerRef.current) clearTimeout(scannerTimerRef.current);

    const isCoarsePointer =
      typeof window !== 'undefined' &&
      Boolean(window.matchMedia?.('(pointer: coarse)').matches);

    const targetedItem = selectNextScannerTargetItem({
      roomItems: room.items,
      roomHotspots: room.hotspots,
      collectedItems,
      scannedItemIds,
      currentLevel,
    });

    if (targetedItem) {
      onRoomScan?.(nextScanCost);
      setLocalScannedItemIds((prev) =>
        prev.includes(targetedItem.id) ? prev : [...prev, targetedItem.id]
      );
      onScanItem?.(targetedItem.id);
      setScannerBusy(true);
      pingHotspot(targetedItem.id, isCoarsePointer ? 5500 : 4500);
      showTemporaryGuide(
        'thinking',
        `Scan ciblé : ${targetedItem.searchClue}`,
        isCoarsePointer ? 6000 : 5000
      );
      scannerTimerRef.current = setTimeout(() => {
        scannerActiveRef.current = false;
        setScannerBusy(false);
      }, 2500);
      return;
    }

    // All remaining uncollected items were already located by the Sonde -> replay highest-priority item for free
    const recallItem = selectNextScannerTargetItem({
      roomItems: room.items,
      roomHotspots: room.hotspots,
      collectedItems,
      scannedItemIds: [],
      currentLevel,
    });

    if (recallItem) {
      setScannerBusy(true);
      pingHotspot(recallItem.id, isCoarsePointer ? 5500 : 4500);
      showTemporaryGuide(
        'thinking',
        `Rappel Sonde : ${recallItem.searchClue}`,
        isCoarsePointer ? 5500 : 4500
      );
      scannerTimerRef.current = setTimeout(() => {
        scannerActiveRef.current = false;
        setScannerBusy(false);
      }, 2000);
      return;
    }

    scannerActiveRef.current = false;
  }, [
    canAffordScan,
    room.items,
    room.hotspots,
    collectedItems,
    scannedItemIds,
    currentLevel,
    nextScanCost,
    onRoomScan,
    onScanItem,
    pingHotspot,
    roomSecretVaults,
    completedSecretIds,
  ]);

  const handlePingScannedItem = useCallback(
    (item: InventoryItem) => {
      const isCoarsePointer =
        typeof window !== 'undefined' &&
        Boolean(window.matchMedia?.('(pointer: coarse)').matches);
      soundManager.playInspect();
      pingHotspot(item.id, isCoarsePointer ? 5500 : 4500);
      showTemporaryGuide(
        'thinking',
        `Rappel Sonde : ${item.searchClue}`,
        isCoarsePointer ? 5500 : 4500
      );
    },
    [pingHotspot]
  );

  // Close Sonde confirmation popover if a modal or zoom opens
  useEffect(() => {
    if (
      activePuzzleLevel !== null ||
      inspectedReportLevel !== null ||
      activeSecretVault !== null ||
      zoomOrigin !== null ||
      showcaseSession !== null
    ) {
      setScannerPopoverOpen(false);
    }
  }, [activePuzzleLevel, inspectedReportLevel, activeSecretVault, zoomOrigin, showcaseSession]);

  // Discreet keyboard shortcuts in 2.5D room: S = Sonde, N = NAÏA guide
  useEffect(() => {
    if (
      activePuzzleLevel !== null ||
      inspectedReportLevel !== null ||
      activeSecretVault !== null ||
      zoomOrigin !== null ||
      showcaseSession !== null
    ) {
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (isEditableEventTarget(e.target)) return;
      const key = e.key.toLowerCase();
      if (key === 's') {
        e.preventDefault();
        if (scannerActiveRef.current) return;
        if (nextScanCost > 0) {
          soundManager.playClick();
          setScannerPopoverOpen((prev) => !prev);
        } else {
          setScannerPopoverOpen(false);
          triggerScanner();
        }
      } else if (key === 'n') {
        e.preventDefault();
        soundManager.playClick();
        if (overrideTimerRef.current) clearTimeout(overrideTimerRef.current);
        clearAutoCollapseTimer();
        pendingUnreadAfterOverrideRef.current = false;
        if (isNaiaOpenRef.current) {
          setIsNaiaOpen(false);
          setNaiaOverride(null);
          setHasUnreadNaia(false);
        } else {
          setIsNaiaOpen(true);
          setHasUnreadNaia(false);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activePuzzleLevel,
    inspectedReportLevel,
    activeSecretVault,
    zoomOrigin,
    showcaseSession,
    nextScanCost,
    triggerScanner,
    clearAutoCollapseTimer,
  ]);

  const isRoomFreeOfModals =
    activePuzzleLevel === null &&
    inspectedReportLevel === null &&
    activeSecretVault === null &&
    zoomOrigin === null &&
    showcaseSession === null;

  useBackShortcut(
    () => setInspectedReportLevel(null),
    inspectedReportLevel !== null,
    BACK_PRIORITY.STATION
  );
  useBackShortcut(
    () => setScannerPopoverOpen(false),
    isRoomFreeOfModals && scannerPopoverOpen,
    BACK_PRIORITY.POPOVER
  );
  useBackShortcut(
    closeNaiaBubble,
    isRoomFreeOfModals && isNaiaOpen,
    BACK_PRIORITY.POPOVER
  );
  useBackShortcut(
    () => {
      soundManager.playClick();
      onReturnToActiveMission?.();
    },
    isRoomFreeOfModals && visitMode && Boolean(onReturnToActiveMission),
    BACK_PRIORITY.PAGE
  );

  const statusOptions = useMemo(
    () => ({ keyItemForLevel: room.keyItemForLevel }),
    [room.keyItemForLevel]
  );

  const inFlightItemIds = useMemo(
    () => flyingCollectibles.map((f) => f.itemId),
    [flyingCollectibles]
  );

  const activeDiscoveryItemId =
    showcaseSession?.mode === 'discovery' ? showcaseSession.item.id : null;

  const worldHiddenItemIds = useMemo(
    () => getWorldHiddenItemIds(collectedItems, activeDiscoveryItemId, inFlightItemIds),
    [collectedItems, activeDiscoveryItemId, inFlightItemIds]
  );

  const worldRoomState: RoomState = useMemo(
    () => ({
      currentLevel,
      roomCompleted: roomDone,
      collectedItems: worldHiddenItemIds,
      isDevMode,
    }),
    [currentLevel, roomDone, worldHiddenItemIds, isDevMode]
  );

  const persistentScannedTargets = useMemo(
    () =>
      resolvePersistentScannedTargets({
        roomItems: room.items,
        roomHotspots: room.hotspots,
        collectedItems: worldHiddenItemIds,
        scannedItemIds,
        openContainerIds,
      }),
    [room.items, room.hotspots, worldHiddenItemIds, scannedItemIds, openContainerIds]
  );

  const handleRippleDone = useCallback((rippleKey: number) => {
    setOriginRipples((prev) => prev.filter((r) => r.rippleKey !== rippleKey));
  }, []);

  const triggerSlotLandPulse = useCallback((itemId: string) => {
    setJustLandedId(itemId);
    if (landedTimerRef.current) clearTimeout(landedTimerRef.current);
    landedTimerRef.current = setTimeout(() => {
      setJustLandedId((curr) => (curr === itemId ? null : curr));
    }, 650);
  }, []);

  const handleFlightLand = useCallback(
    (flightKey: number, itemId: string) => {
      setFlyingCollectibles((prev) => prev.filter((f) => f.flightKey !== flightKey));
      pendingCommitIdsRef.current.delete(itemId);
      soundManager.playItemStow();
      onCollectItem(itemId);
      triggerSlotLandPulse(itemId);
    },
    [onCollectItem, triggerSlotLandPulse]
  );

  const handleCloseShowcase = useCallback(
    (heroSpriteRect?: RectBounds) => {
      const current = showcaseSession;
      if (!current) return;
      setShowcaseSession(null);

      if (current.mode !== 'discovery') {
        soundManager.playClick();
        return;
      }

      const item = current.item;
      const targetEl = slotRefsMap.current[item.id];
      const rawTargetRect = targetEl?.getBoundingClientRect();
      const hasTargetSlotRect = Boolean(
        rawTargetRect && rawTargetRect.width > 0 && rawTargetRect.height > 0
      );

      const outcome = resolveDiscoveryCloseAction({
        hasSpriteUrl: Boolean(item.spriteUrl),
        prefersReducedMotion,
        hasTargetSlotRect,
      });

      if (outcome === 'stow-flight' && item.spriteUrl && rawTargetRect) {
        const vw = typeof window !== 'undefined' ? window.innerWidth : 1440;
        const vh = typeof window !== 'undefined' ? window.innerHeight : 900;
        const startRect: RectBounds = heroSpriteRect ?? {
          left: vw / 2 - 72,
          top: vh * 0.28 - 72,
          width: 144,
          height: 144,
        };
        const targetRect: RectBounds = {
          left: rawTargetRect.left,
          top: rawTargetRect.top,
          width: rawTargetRect.width,
          height: rawTargetRect.height,
        };
        const arc = computeStowTrajectory(startRect, targetRect);
        const startScale = computeStowStartScale(startRect, DEFAULT_FLIGHT_BOX_SIZE);
        const endScale = computeStowEndScale(targetRect, DEFAULT_FLIGHT_BOX_SIZE);

        soundManager.playClick();
        pendingCommitIdsRef.current.add(item.id);
        flightCounterRef.current += 1;
        setFlyingCollectibles((prev) => [
          ...prev,
          {
            flightKey: flightCounterRef.current,
            itemId: item.id,
            spriteUrl: item.spriteUrl!,
            kind: item.kind,
            ...arc,
            startScale,
            endScale,
          },
        ]);
      } else {
        pendingCommitIdsRef.current.delete(item.id);
        soundManager.playItemStow();
        onCollectItem(item.id);
        triggerSlotLandPulse(item.id);
      }
    },
    [showcaseSession, prefersReducedMotion, onCollectItem, triggerSlotLandPulse]
  );

  const handleHotspotClick = (hotspot: RoomHotspot, sourceRect?: DOMRect) => {
    const status = getRoomHotspotStatus(hotspot, worldRoomState, statusOptions);

    if (hotspot.kind === 'item' && hotspot.itemId) {
      const item = room.items.find((i) => i.id === hotspot.itemId);
      if (!item) return;

      const isAlreadyCollected = collectedItems.includes(item.id);
      const isBusy =
        activeDiscoveryItemId === item.id || inFlightItemIds.includes(item.id);
      if (isBusy) return;

      closeNaiaBubble();

      if (!isAlreadyCollected) {
        soundManager.playInspect();
        const origin = computePickupOrigin(sourceRect, {
          width: typeof window !== 'undefined' ? window.innerWidth : 1440,
          height: typeof window !== 'undefined' ? window.innerHeight : 900,
        });

        if (!prefersReducedMotion) {
          rippleCounterRef.current += 1;
          const rippleKey = rippleCounterRef.current;
          setOriginRipples((prev) => [
            ...prev,
            { rippleKey, x: origin.x, y: origin.y, kind: item.kind },
          ]);
        }

        setShowcaseSession({
          item,
          mode: 'discovery',
        });
      } else {
        soundManager.playClick();
        if (newlyCollectedId === item.id) setNewlyCollectedId(null);
        setShowcaseSession({
          item,
          mode: 'inspect',
        });
      }
      return;
    }

    if (hotspot.kind === 'exit') {
      if (status === 'locked') {
        soundManager.playLocked();
        showTemporaryGuide('alert', room.exitLockedMessage);
        return;
      }
      closeNaiaBubble();
      soundManager.playClick();
      if (visitMode && onReturnToActiveMission) {
        onReturnToActiveMission();
      } else {
        onExitRoom();
      }
      return;
    }

    if (hotspot.kind === 'puzzle' && hotspot.puzzleLevel) {
      if (status === 'locked') {
        if (hotspot.requiresItemId) {
          const reqItem = room.items.find((i) => i.id === hotspot.requiresItemId);
          soundManager.playLocked();
          showTemporaryGuide(
            'alert',
            reqItem
              ? canAffordScan
                ? `Ce poste est verrouillé ! Trouvez d'abord « ${reqItem.shortLabel} » dans la salle (ou utilisez la Sonde).`
                : `Ce poste est verrouillé ! Fouillez bien la salle (bureau, tiroirs…) pour trouver « ${reqItem.shortLabel} ».`
              : "Ce poste est verrouillé : trouvez d'abord la clé d'accès dans la salle."
          );
          return;
        }
        soundManager.playLocked();
        showTemporaryGuide(
          'alert',
          `Résolvez d'abord l'étape précédente (${LEVEL_NAMES[currentLevel]}) pour débloquer ce poste.`
        );
        return;
      }

      if (status === 'completed') {
        closeNaiaBubble();
        soundManager.playClick();
        setInspectedReportLevel(hotspot.puzzleLevel);
        return;
      }

      closeNaiaBubble();
      activePuzzleSolvedRef.current = false;
      setIsActivePuzzleSolved(false);
      setZoomOrigin({ x: hotspot.x, y: hotspot.y });
      if (openTimerRef.current) clearTimeout(openTimerRef.current);
      const targetLevel = hotspot.puzzleLevel;

      const scanDecision = resolveKeyScanRitual({
        hotspot,
        roomItems: room.items,
        collectedItems,
        usedItemIds: effectiveUsedItemIds,
        currentLevel,
        roomCompleted: roomDone,
      });

      setRequireKeyScanOnOpen(scanDecision.shouldPlayRitual);
      soundManager.playClick();
      openTimerRef.current = setTimeout(() => {
        setActivePuzzleLevel(targetLevel);
      }, 220);
    }
  };

  const handleSolvedInsideRoom = (solvedLevel: PlayableLevel) => {
    activePuzzleSolvedRef.current = false;
    setIsActivePuzzleSolved(false);
    pendingChoreographyRef.current = true;
    setActivePuzzleLevel(null);
    setRequireKeyScanOnOpen(false);
    setZoomOrigin(null);
    onPuzzleComplete(solvedLevel);

    const nextStage = Math.min(
      room.stageVisuals.maxStage,
      solvedLevel - room.startLevel + 1
    );

    if (stageRevealTimerRef.current) clearTimeout(stageRevealTimerRef.current);
    stageRevealTimerRef.current = setTimeout(() => {
      pendingChoreographyRef.current = false;
      setVisualStage(nextStage);
      setEvolutionPulseKey((k) => k + 1);

      if (solvedLevel === room.endLevel) {
        soundManager.playDoorUnlock();
      } else {
        soundManager.playStep();
      }
    }, 350);
  };

  const handleCloseStation = () => {
    if (openTimerRef.current) {
      clearTimeout(openTimerRef.current);
      openTimerRef.current = null;
    }
    if (activePuzzleSolvedRef.current && activePuzzleLevel !== null) {
      handleSolvedInsideRoom(activePuzzleLevel);
      return;
    }
    setActivePuzzleLevel(null);
    setIsActivePuzzleSolved(false);
    setRequireKeyScanOnOpen(false);
    setZoomOrigin(null);
  };

  const mergedExplicitUsedIds = useMemo(
    () => Array.from(new Set([...usedItemIds, ...localUsedItemIds])),
    [usedItemIds, localUsedItemIds]
  );

  const effectiveUsedItemIds = useMemo(
    () =>
      getEffectiveUsedItemIds({
        roomItems: room.items,
        roomHotspots: room.hotspots,
        collectedItems,
        explicitUsedIds: mergedExplicitUsedIds,
        currentLevel,
        roomCompleted: roomDone,
      }),
    [room.items, room.hotspots, collectedItems, mergedExplicitUsedIds, currentLevel, roomDone]
  );

  const activeStationDocContext = useMemo(
    () =>
      activePuzzleLevel
        ? resolveStationDocumentContext(
            activePuzzleLevel,
            room.items,
            room.hotspots,
            collectedItems
          )
        : null,
    [activePuzzleLevel, room.items, room.hotspots, collectedItems]
  );

  const handleLocateMissingDocument = useCallback(() => {
    setActivePuzzleLevel(null);
    setIsActivePuzzleSolved(false);
    setZoomOrigin(null);
    showTemporaryGuide(
      'thinking',
      canAffordScan
        ? 'Une note de terrain utile pour cette énigme se trouve encore dans la salle. Observez le décor ou utilisez la Sonde.'
        : 'Une note de terrain utile pour cette énigme se trouve encore dans la salle. Observez attentivement le décor autour de vous.'
    );
  }, [canAffordScan]);

  const activeHotspot = useMemo(
    () =>
      activePuzzleLevel
        ? room.hotspots.find((h) => h.puzzleLevel === activePuzzleLevel) ?? null
        : null,
    [activePuzzleLevel, room.hotspots]
  );

  const activeHydraInfo =
    activePuzzleLevel !== null ? room.hydraMessages[activePuzzleLevel] : undefined;

  const inspectedReport =
    inspectedReportLevel !== null ? room.reports[inspectedReportLevel] ?? null : null;

  const guide = naiaOverride ?? baseGuide;
  const naiaTheme = getNaiaEmotionTheme(guide.emotion);

  useEffect(() => {
    stopNaiaSpeech();
  }, [guide.message, stopNaiaSpeech]);

  useEffect(() => {
    if (!isNaiaOpen || isMuted || activePuzzleLevel !== null || activeSecretVault !== null) {
      stopNaiaSpeech();
    }
  }, [isNaiaOpen, isMuted, activePuzzleLevel, activeSecretVault, stopNaiaSpeech]);

  const stopReportSpeech = reportSpeech.stopSpeech;
  useEffect(() => {
    stopReportSpeech();
    return () => stopReportSpeech();
  }, [inspectedReportLevel, isMuted, stopReportSpeech]);

  const handleOpenSecretVault = useCallback((vault: SecretVaultConfig) => {
    closeNaiaBubble();
    soundManager.playClick();
    setActiveSecretVaultId(vault.id);
  }, []);

  const handleToggleRoomSpeech = (e: React.MouseEvent) => {
    e.stopPropagation();
    toggleNaiaSpeech({
      blocks: [guide.message],
      emotion: guide.emotion,
      onBeforeSpeak: () => {
        clearAutoCollapseTimer();
        if (overrideTimerRef.current) clearTimeout(overrideTimerRef.current);
      },
    });
  };

  const dockDesktopPosClass =
    room.dockPosition === 'top-right'
      ? 'sm:top-[64px] sm:right-5 sm:bottom-auto sm:left-auto'
      : 'sm:bottom-5 sm:right-5 sm:top-auto sm:left-auto';

  const isStagePaused =
    activePuzzleLevel !== null ||
    showcaseSession !== null ||
    activeSecretVault !== null ||
    inspectedReportLevel !== null;

  return (
    <div className="fixed inset-0 w-screen h-[100dvh] overflow-hidden bg-[#05070b]">
      {/* Full-Screen 2.5D Room Stage */}
      <SceneStage25D
        fullScreen
        entryDolly={Boolean(room.entryDolly)}
        paused={isStagePaused}
        alertImageUrl={room.alertImageUrl}
        stabilizedImageUrl={room.stabilizedImageUrl}
        parallaxPlanes={room.parallaxPlanes}
        interactiveContainers={room.interactiveContainers}
        openContainerIds={openContainerIds}
        onToggleContainer={handleToggleContainer}
        stabilizationRatio={stabilizationRatio}
        evolutionStage={visualStage}
        evolutionPulseKey={evolutionPulseKey}
        visualConfig={room.stageVisuals}
        hotspots={room.hotspots}
        items={room.items}
        collectedItems={worldHiddenItemIds}
        getStatus={(h) => getRoomHotspotStatus(h, worldRoomState, statusOptions)}
        onHotspotClick={handleHotspotClick}
        highlightedHotspotId={highlightedHotspotId}
        persistentScannedItemIds={persistentScannedTargets.itemIds}
        persistentScannedHotspotIds={persistentScannedTargets.hotspotIds}
        persistentScannedContainerIds={persistentScannedTargets.containerIds}
        scannerActive={scannerActive}
        zoomOrigin={zoomOrigin}
        secretVaults={roomSecretVaults}
        unlockedSecretIds={unlockedSecretIds}
        completedSecretIds={completedSecretIds}
        onSecretVaultClick={handleOpenSecretVault}
        onStageBackdropClick={() => {
          if (isNaiaOpen) closeNaiaBubble();
        }}
      />

      {/* Symmetrical Top & Bottom Edge Scrims (neutral obsidian, z-30 so station modals cover both identically) */}
      <div
        aria-hidden="true"
        className="fixed top-0 inset-x-0 h-20 bg-gradient-to-b from-[#05070b]/60 via-[#05070b]/18 to-transparent pointer-events-none z-30"
      />
      <div
        aria-hidden="true"
        className="fixed bottom-0 inset-x-0 h-20 bg-gradient-to-t from-[#05070b]/60 via-[#05070b]/18 to-transparent pointer-events-none z-30"
      />

      {/* Floating NAÏA Companion & Dialogue (aligned cleanly below Top-Left HUD Cluster) */}
      {!zoomOrigin && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="fixed top-[60px] left-3 sm:top-[64px] sm:left-5 z-40 pointer-events-auto flex items-start gap-2.5 max-w-[calc(100vw-1.5rem)] sm:max-w-[calc(100vw-2.5rem)]"
        >
          <div className="relative shrink-0">
            <NaiaAvatar
              emotion={guide.emotion}
              size="lg"
              disableTooltip
              isSpeaking={isSpeakingNaia}
              hasUnread={hasUnreadNaia && !isNaiaOpen}
              onActivate={handleToggleNaia}
              ariaExpanded={isNaiaOpen}
              ariaLabel={
                isNaiaOpen
                  ? 'Fermer le message de NAÏA (touche N)'
                  : hasUnreadNaia
                  ? 'NAÏA a un nouveau message — cliquer pour lire (touche N)'
                  : 'Parler à NAÏA (touche N)'
              }
            />
          </div>

          <AnimatePresence mode="wait">
            {isNaiaOpen ? (
              <motion.div
                key="naia-bubble-open"
                initial={{ opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -6 }}
                transition={{ duration: 0.16 }}
                onMouseEnter={clearAutoCollapseTimer}
                className={`relative overflow-hidden mt-0.5 w-[min(22rem,calc(100vw-5.75rem))] sm:w-[356px] rounded-2xl rounded-tl-sm bd-hud-plate border transition-colors duration-300 ${naiaTheme.roomBubbleBorder} px-3.5 py-2.5 sm:px-4 sm:py-3`}
              >
                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute top-0 inset-x-0 h-px bg-gradient-to-r from-transparent ${naiaTheme.deckTopLine} to-transparent`}
                />
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span
                    className={`text-[10px] font-mono font-semibold uppercase tracking-[0.18em] leading-none transition-colors duration-300 ${naiaTheme.tag}`}
                  >
                    NAÏA
                  </span>
                  <div className="flex items-center gap-1 -mr-1">
                    {speechAvailable && (
                      <button
                        type="button"
                        onClick={handleToggleRoomSpeech}
                        aria-pressed={isSpeakingNaia}
                        aria-label={
                          isMuted
                            ? 'Son coupé : activez le son pour écouter NAÏA'
                            : isSpeakingNaia
                            ? 'Arrêter la lecture vocale'
                            : 'Écouter le message de NAÏA'
                        }
                        title={
                          isMuted
                            ? 'Activez le son pour écouter NAÏA'
                            : isSpeakingNaia
                            ? 'Arrêter la lecture'
                            : 'Écouter NAÏA'
                        }
                        className={`p-1 rounded-md transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 ${naiaTheme.audioFocusRing} ${
                          isMuted
                            ? 'text-slate-600 hover:text-slate-400'
                            : isSpeakingNaia
                            ? naiaTheme.audioActive
                            : `text-slate-400 ${naiaTheme.audioHover} hover:bg-white/10`
                        }`}
                      >
                        {isSpeakingNaia ? (
                          <Square className="w-3 h-3 fill-current" />
                        ) : (
                          <AudioLines className="w-3.5 h-3.5" />
                        )}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        soundManager.playClick();
                        closeNaiaBubble();
                      }}
                      aria-label="Fermer la bulle de NAÏA"
                      className="p-0.5 rounded-md text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <p className="text-xs sm:text-[13px] text-slate-100/95 leading-relaxed">
                  {guide.message}
                </p>
              </motion.div>
            ) : hasUnreadNaia ? (
              <motion.button
                key="naia-unread-cue"
                type="button"
                initial={{ opacity: 0, x: -6, scale: 0.9 }}
                animate={{ opacity: 1, x: 0, scale: 1 }}
                exit={{ opacity: 0, x: -4, scale: 0.9 }}
                transition={{ duration: 0.16 }}
                onClick={(e) => {
                  e.stopPropagation();
                  handleToggleNaia();
                }}
                aria-label="Lire le message de NAÏA (touche N)"
                title="Lire le message de NAÏA (touche N)"
                className={`mt-2.5 inline-flex items-center justify-center gap-1 px-3 py-2.5 rounded-xl rounded-bl-sm bd-hud-plate border ${naiaTheme.roomUnreadCue} hover:bg-[#1a202a] hover:scale-105 active:scale-95 transition-[background-color,border-color,color,transform] duration-300 cursor-pointer`}
              >
                {[0, 1, 2].map((dotIdx) => (
                  <motion.span
                    key={dotIdx}
                    aria-hidden="true"
                    animate={
                      prefersReducedMotion
                        ? undefined
                        : { y: [0, -2.5, 0], opacity: [0.45, 1, 0.45] }
                    }
                    transition={
                      prefersReducedMotion
                        ? undefined
                        : {
                            duration: 1.2,
                            repeat: Infinity,
                            delay: dotIdx * 0.18,
                            ease: 'easeInOut',
                          }
                    }
                    className="w-1.5 h-1.5 rounded-full bg-current"
                  />
                ))}
              </motion.button>
            ) : null}
          </AnimatePresence>
        </div>
      )}

      {/* Minimalist Floating Inventory & Scanner Dock (viewport corner on >= sm, centered bottom on mobile) */}
      {!zoomOrigin && (
        <div
          className={`fixed bottom-4 inset-x-0 flex justify-center sm:inset-x-auto sm:block ${dockDesktopPosClass} z-40 pointer-events-none px-3 sm:px-0`}
        >
          <div className="pointer-events-auto">
            <InventoryDock
              items={room.items}
              collectedItems={collectedItems}
              scannedItemIds={scannedItemIds}
              usedItemIds={effectiveUsedItemIds}
              currentLevel={currentLevel}
              roomCompleted={roomDone}
              inFlightItemIds={inFlightItemIds}
              justLandedId={justLandedId}
              slotRefsMap={slotRefsMap}
              scannerActive={scannerBusy || scannerActive}
              scannerCostPoints={nextScanCost}
              canAffordScanner={canAffordScan}
              scannerPopoverOpen={scannerPopoverOpen}
              onScannerPopoverOpenChange={setScannerPopoverOpen}
              onTriggerScanner={triggerScanner}
              onPingScannedItem={handlePingScannedItem}
              newlyCollectedId={newlyCollectedId}
              onInspectCollected={(id) => {
                if (newlyCollectedId === id) setNewlyCollectedId(null);
              }}
              onInspectItem={(item) => {
                closeNaiaBubble();
                setShowcaseSession({
                  item,
                  mode: 'inspect',
                });
              }}
              tooltipPlacement={room.dockPosition === 'top-right' ? 'bottom' : 'top'}
              actId={room.actId}
            />
          </div>
        </div>
      )}

      {/* Modern Frameless Floating Object Discovery & Inspection Showcase */}
      <ItemInspectionShowcase
        item={showcaseSession?.item ?? null}
        mode={showcaseSession?.mode ?? 'inspect'}
        isMuted={isMuted}
        onClose={handleCloseShowcase}
      />

      {/* Origin Pickup Ripples + Curved Stow-to-HUD Collectible Animation Overlay */}
      <FlyingCollectibleOverlay
        ripples={originRipples}
        flights={flyingCollectibles}
        onRippleDone={handleRippleDone}
        onLand={handleFlightLand}
      />

      {/* Diegetic Station Overlay for Active Puzzle */}
      <AnimatePresence>
        {activePuzzleLevel !== null && activeHotspot && (
          <DiegeticStationModal
            key={`station-${activePuzzleLevel}`}
            variant={activeHotspot.stationVariant ?? 'tablet'}
            title={LEVEL_NAMES[activePuzzleLevel]}
            hydraMessage={activeHydraInfo?.message ?? null}
            hydraStatus={activeHydraInfo?.tone ?? 'hostile'}
            collectedDocuments={activeStationDocContext?.collectedLinkedItems ?? []}
            missingDocuments={activeStationDocContext?.missingLinkedItems ?? []}
            canUseScanner={canAffordScan}
            requiredKeyItem={
              activeStationDocContext?.requiredKeyItem &&
              collectedItems.includes(activeStationDocContext.requiredKeyItem.id)
                ? activeStationDocContext.requiredKeyItem
                : null
            }
            requireKeyScanUnlock={requireKeyScanOnOpen}
            onCompleteKeyScan={(keyItemId) => {
              setLocalUsedItemIds((prev) =>
                prev.includes(keyItemId) ? prev : [...prev, keyItemId]
              );
              onUseItem?.(keyItemId);
              setRequireKeyScanOnOpen(false);
            }}
            onLocateMissingDocument={handleLocateMissingDocument}
            onInspectDocument={(item) => {
              setShowcaseSession({
                item,
                mode: 'inspect',
              });
            }}
            isSolved={isActivePuzzleSolved}
            isMuted={isMuted}
            onClose={handleCloseStation}
          >
            {renderPuzzle({
              level: activePuzzleLevel,
              onSolvedStateChange: (solved) => {
                activePuzzleSolvedRef.current = solved;
                setIsActivePuzzleSolved(solved);
              },
              onComplete: () => handleSolvedInsideRoom(activePuzzleLevel),
            })}
          </DiegeticStationModal>
        )}
      </AnimatePresence>

      {/* Read-Only Stabilization Report Modal (Harmonized Obsidian Glass Surface) */}
      <AnimatePresence>
        {inspectedReport && (
          <div
            key={`report-modal-${inspectedReport.level}`}
            role="dialog"
            aria-modal="true"
            aria-label={`Rapport de stabilisation — ${inspectedReport.title}`}
            className="fixed inset-0 z-[95] flex items-center justify-center p-4 sm:p-6"
          >
            <motion.div
              aria-hidden="true"
              {...MODAL_BACKDROP_MOTION}
              onClick={() => setInspectedReportLevel(null)}
              className={`absolute inset-0 ${UI_SURFACES.modalBackdrop}`}
            />
            <motion.div
              {...MODAL_PANEL_MOTION}
              className={`group relative z-10 ${UI_SURFACES.modal} rounded-2xl max-w-[480px] w-full p-6 sm:p-7 overflow-hidden`}
            >
              {/* Luminous emerald top rim light catch */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-0 inset-x-10 h-px bg-gradient-to-r from-transparent via-emerald-400/55 to-transparent"
              />

              {(() => {
                const takeawayText =
                  FACTS[inspectedReport.level + 1] ?? inspectedReport.summary;
                const linkedTerms = new Set<string>();
                const takeawayContent = linkGlossaryTermsInText(
                  takeawayText,
                  undefined,
                  linkedTerms
                );

                return (
                  <>
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="inline-flex items-center gap-1.5 text-[11px] font-mono tracking-[0.12em] text-emerald-300 min-w-0">
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                          <span>Système stabilisé</span>
                          <span aria-hidden="true" className="text-slate-600">
                            ·
                          </span>
                          <span className="text-slate-300 truncate">{inspectedReport.stationLabel}</span>
                        </div>
                        {reportSpeech.speechAvailable && (
                          <SpeechListenButton
                            compact
                            revealOnHover
                            isSpeaking={reportSpeech.isSpeaking}
                            isMuted={isMuted}
                            tone="emerald"
                            targetLabel="ce rapport"
                            onToggle={() =>
                              reportSpeech.toggleSpeech({
                                id: `report-${inspectedReport.level}`,
                                blocks: [inspectedReport.title, takeawayText],
                                emotion: 'happy',
                                persona: 'naia',
                              })
                            }
                          />
                        )}
                      </div>
                      <h3 className="font-display text-[22px] sm:text-2xl font-bold text-[#f4ede0] tracking-[0.02em] leading-tight text-balance">
                        {inspectedReport.title}
                      </h3>
                    </div>

                    <div
                      aria-hidden="true"
                      className="my-4 h-px bg-gradient-to-r from-transparent via-white/[0.1] to-transparent"
                    />

                    <p className="text-sm sm:text-[15px] text-slate-200/95 leading-relaxed">
                      {takeawayContent}
                    </p>
                  </>
                );
              })()}

              <div className="mt-5">
                <button
                  ref={reportCloseBtnRef}
                  type="button"
                  onClick={() => setInspectedReportLevel(null)}
                  className={`${UI_BUTTONS.base} w-full h-9.5 sm:h-9 px-4 text-[13px] ${UI_BUTTONS.secondary}`}
                >
                  Fermer
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Diegetic Optional Secret Vault Modal (3-digit room code + classified dossier) */}
      <SecretVaultModal
        vault={activeSecretVault}
        isUnlocked={
          activeSecretVault
            ? unlockedSecretIds.includes(activeSecretVault.id) ||
              completedSecretIds.includes(activeSecretVault.id)
            : false
        }
        isCompleted={
          activeSecretVault
            ? completedSecretIds.includes(activeSecretVault.id)
            : false
        }
        isDevMode={isDevMode}
        isMuted={isMuted}
        onUnlockVault={(id) => {
          onUnlockSecret?.(id);
        }}
        onCompleteVault={(id) => {
          onCompleteSecret?.(id);
        }}
        onMistake={onSecretMistake}
        onClose={() => setActiveSecretVaultId(null)}
      />
    </div>
  );
}
