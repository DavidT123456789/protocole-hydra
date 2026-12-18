import React, { useEffect, useState, useRef, useMemo } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import {
  ArrowLeft,
  CheckCircle2,
  Compass,
  FileText,
  KeyRound,
  Lock,
  MapPin,
  ShieldAlert,
  Sparkles,
  User,
} from 'lucide-react';
import { MODAL_BACKDROP_MOTION, MODAL_PANEL_MOTION, EASE_OUT_EXPO } from '../../utils/motion';
import { soundManager } from '../../utils/soundManager';
import { useNaiaSpeech } from '../../utils/useNaiaSpeech';
import SpeechListenButton, { getSpeechToneForEmotion } from '../../components/SpeechListenButton';
import { NaiaAvatar } from '../../components/NaiaAvatar';
import { getNaiaEmotionTheme } from '../../utils/naiaTheme';
import { BACK_PRIORITY } from '../../utils/keyboardShortcuts';
import { useBackShortcut } from '../../utils/useBackShortcut';
import {
  UI_SURFACES,
  UI_BUTTONS,
  getStationChassisTheme,
  getStationNaiaDockPlacement,
  getStationNaiaLeftOffsetClass,
} from '../../utils/uiTheme';
import { StationNaiaDockContext } from '../../components/NaiaContext';
import type { HydraTone, InventoryItem, StationThemeVariant } from '../types';
import { linkGlossaryTermsInText } from '../utils/inlineGlossary';
import { getKeyGateNaiaPrompt } from '../utils/stationItemUsage';

export type { StationThemeVariant };

interface DiegeticStationModalProps {
  variant: StationThemeVariant;
  title: string;
  onClose: () => void;
  hydraMessage?: string | null;
  hydraStatus?: HydraTone;
  /** Notes techniques liées à ce poste déjà collectées par l'élève */
  collectedDocuments?: InventoryItem[];
  /** Notes techniques liées à ce poste encore présentes dans la salle */
  missingDocuments?: InventoryItem[];
  /** Objet clé (ex. badge de Clara) ayant servi à déverrouiller ce poste */
  requiredKeyItem?: InventoryItem | null;
  /** Si true, affiche l'écran de verrouillage diégétique superposé sur le terminal à géométrie fixe */
  requireKeyScanUnlock?: boolean;
  /** Appelé lorsque l'élève passe l'objet clé sur le lecteur de la station */
  onCompleteKeyScan?: (keyItemId: string) => void;
  /** Permet de fermer la station et de retourner explorer la salle pour trouver la note manquante */
  onLocateMissingDocument?: (itemId: string) => void;
  /** Permet d'inspecter l'objet clé actif dans l'en-tête */
  onInspectDocument?: (item: InventoryItem) => void;
  /** False lorsque le joueur ne dispose pas encore des points nécessaires pour activer la Sonde */
  canUseScanner?: boolean;
  isSolved?: boolean;
  isMuted?: boolean;
  children: React.ReactNode;
}


export default function DiegeticStationModal({
  variant,
  title,
  onClose,
  hydraMessage = null,
  hydraStatus = 'hostile',
  collectedDocuments = [],
  missingDocuments = [],
  requiredKeyItem = null,
  requireKeyScanUnlock = false,
  onCompleteKeyScan,
  onLocateMissingDocument,
  onInspectDocument,
  canUseScanner = true,
  isSolved = false,
  isMuted,
  children,
}: DiegeticStationModalProps) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const effectiveMuted = isMuted ?? soundManager.isMuted;
  const { speechAvailable, activeSpeechId, stopSpeech, toggleSpeech } = useNaiaSpeech(effectiveMuted);
  const style = getStationChassisTheme(variant, isSolved);
  const [openPopover, setOpenPopover] = useState<'hydra' | 'notes' | 'missing' | null>(null);
  const [hoveredPopover, setHoveredPopover] = useState<'hydra' | 'notes' | 'missing' | null>(null);
  const [selectedDocIndex, setSelectedDocIndex] = useState(0);
  const [scanPhase, setScanPhase] = useState<'locked' | 'scanning' | 'unlocked'>(() =>
    requireKeyScanUnlock && requiredKeyItem ? 'locked' : 'unlocked'
  );
  const [isBadgeHovered, setIsBadgeHovered] = useState(false);
  const [isBackdropHovered, setIsBackdropHovered] = useState(false);
  const [naiaDockContainer, setNaiaDockContainer] = useState<HTMLDivElement | null>(null);
  const popoverAreaRef = useRef<HTMLDivElement>(null);
  const scanTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const scanBtnRef = useRef<HTMLButtonElement | null>(null);
  const puzzleLayerRef = useRef<HTMLDivElement | null>(null);
  const gateNaiaRef = useRef<HTMLDivElement | null>(null);
  const backdropPointerDownRef = useRef(false);
  const naiaIslandRef = useRef<HTMLDivElement | null>(null);
  const modalFrameRef = useRef<HTMLDivElement | null>(null);
  const returnBtnRef = useRef<HTMLButtonElement | null>(null);

  const isGateActive = scanPhase !== 'unlocked' && Boolean(requiredKeyItem);
  const naiaDockPlacement = getStationNaiaDockPlacement(style);
  const isLeftNaiaDock = naiaDockPlacement === 'left';
  const naiaLeftOffsetClass = getStationNaiaLeftOffsetClass(style);

  const gateNaiaPrompt =
    isGateActive && requiredKeyItem
      ? getKeyGateNaiaPrompt(
          requiredKeyItem,
          scanPhase === 'scanning' ? 'scanning' : 'locked'
        )
      : null;
  const gateNaiaTheme = gateNaiaPrompt
    ? getNaiaEmotionTheme(gateNaiaPrompt.emotion)
    : null;
  const isGateNaiaSpeaking = activeSpeechId === 'gate-naia';

  const stationNaiaDockValue = useMemo(
    () => ({
      dockContainer: naiaDockContainer,
      isLocked: isGateActive,
      dockPlacement: naiaDockPlacement,
    }),
    [naiaDockContainer, isGateActive, naiaDockPlacement]
  );

  // Enforce DOM inert on underlying exercise layer while lock screen is active
  useEffect(() => {
    const el = puzzleLayerRef.current as (HTMLDivElement & { inert?: boolean }) | null;
    if (el) {
      el.inert = isGateActive;
    }
  }, [isGateActive]);

  useEffect(() => {
    return () => {
      if (scanTimerRef.current) clearTimeout(scanTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (scanPhase === 'locked') {
      const raf = window.requestAnimationFrame(() => {
        scanBtnRef.current?.focus({ preventScroll: true });
      });
      return () => window.cancelAnimationFrame(raf);
    }
  }, [scanPhase]);

  // Clamp selected document tab index if collectedDocuments changes
  useEffect(() => {
    if (selectedDocIndex >= collectedDocuments.length && collectedDocuments.length > 0) {
      setSelectedDocIndex(0);
    }
  }, [collectedDocuments.length, selectedDocIndex]);

  const handleTriggerKeyScan = () => {
    if (scanPhase !== 'locked' || !requiredKeyItem) return;
    soundManager.playBadgeUnlock();
    setIsBadgeHovered(false);
    setScanPhase('scanning');
    onCompleteKeyScan?.(requiredKeyItem.id);
    if (scanTimerRef.current) clearTimeout(scanTimerRef.current);
    const scanDuration = prefersReducedMotion ? 340 : 1380;
    scanTimerRef.current = setTimeout(() => {
      setScanPhase('unlocked');
    }, scanDuration);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (openPopover) {
          setOpenPopover(null);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, openPopover]);

  useBackShortcut(
    () => setOpenPopover(null),
    openPopover !== null,
    BACK_PRIORITY.STATION_POPOVER
  );
  useBackShortcut(
    () => {
      soundManager.playClick();
      onClose();
    },
    true,
    BACK_PRIORITY.STATION
  );

  useEffect(() => {
    if (!openPopover) return;
    const handleOutside = (e: PointerEvent) => {
      if (
        popoverAreaRef.current &&
        !popoverAreaRef.current.contains(e.target as Node)
      ) {
        setOpenPopover(null);
      }
    };
    document.addEventListener('pointerdown', handleOutside);
    return () => document.removeEventListener('pointerdown', handleOutside);
  }, [openPopover]);

  useEffect(() => {
    if (!isSolved) return;
    setOpenPopover((p) =>
      p === 'missing' || (p === 'hydra' && hydraStatus !== 'synced') ? null : p
    );
    setHoveredPopover((p) =>
      p === 'missing' || (p === 'hydra' && hydraStatus !== 'synced') ? null : p
    );
  }, [isSolved, hydraStatus]);

  useEffect(() => {
    if (!isSolved || isGateActive || openPopover) return;

    let armTimer: ReturnType<typeof setTimeout> | null = null;
    let isArmed = false;
    armTimer = setTimeout(() => {
      isArmed = true;
    }, 320);

    const handleEnterClose = (e: KeyboardEvent) => {
      if (
        !isArmed ||
        e.key !== 'Enter' ||
        e.repeat ||
        e.defaultPrevented ||
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        e.shiftKey
      ) {
        return;
      }

      const activeEl = document.activeElement as HTMLElement | null;
      if (
        activeEl &&
        (['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON', 'A'].includes(activeEl.tagName) ||
          activeEl.isContentEditable)
      ) {
        return;
      }

      const openModals = document.querySelectorAll('[role="dialog"][aria-modal="true"]').length;
      if (openModals > 1) {
        return;
      }

      e.preventDefault();
      soundManager.playClick();
      onClose();
    };

    window.addEventListener('keydown', handleEnterClose);
    return () => {
      if (armTimer) clearTimeout(armTimer);
      window.removeEventListener('keydown', handleEnterClose);
    };
  }, [isSolved, isGateActive, openPopover, onClose]);

  const hasCollectedDocs = collectedDocuments.length > 0;
  const hasMissingDocs = missingDocuments.length > 0;
  const showHydraControl = Boolean(hydraMessage) && !(isSolved && hydraStatus !== 'synced');
  const showMissingControl = hasMissingDocs && !isSolved;
  const showHydra =
    !isGateActive && showHydraControl && (openPopover === 'hydra' || hoveredPopover === 'hydra');
  const showNotesPopover =
    !isGateActive && (openPopover === 'notes' || hoveredPopover === 'notes');
  const showMissingPopover =
    !isGateActive && showMissingControl && (openPopover === 'missing' || hoveredPopover === 'missing');

  const activeDoc = hasCollectedDocs
    ? collectedDocuments[Math.min(selectedDocIndex, collectedDocuments.length - 1)]
    : null;

  useEffect(() => {
    if (activeSpeechId === 'hydra' && !showHydra) {
      stopSpeech();
    } else if (activeSpeechId === 'note' && !showNotesPopover) {
      stopSpeech();
    } else if (activeSpeechId === 'gate-naia' && !isGateActive) {
      stopSpeech();
    }
  }, [activeSpeechId, showHydra, showNotesPopover, isGateActive, stopSpeech]);

  useEffect(() => {
    stopSpeech();
    return () => stopSpeech();
  }, [activeDoc?.id, hydraMessage, effectiveMuted, scanPhase, stopSpeech]);

  const handleToggleGateNaiaSpeech = (e: React.MouseEvent | React.KeyboardEvent) => {
    e.stopPropagation();
    if (!gateNaiaPrompt) return;
    toggleSpeech({
      id: 'gate-naia',
      blocks: [gateNaiaPrompt.message],
      emotion: gateNaiaPrompt.emotion,
      persona: 'naia',
    });
  };

  const collectedButtonLabel =
    collectedDocuments.length === 1
      ? collectedDocuments[0].shortLabel
      : `Indices (${collectedDocuments.length})`;

  const keyActionLabel =
    requiredKeyItem?.useActionLabel ??
    (requiredKeyItem ? `Passer ${requiredKeyItem.shortLabel}` : 'Déverrouiller');

  const keyActiveHeaderLabel =
    requiredKeyItem?.activeBadgeLabel ??
    (requiredKeyItem ? `${requiredKeyItem.shortLabel} actif` : 'Accès actif');

  const showExitHover = isBackdropHovered && !openPopover;

  const isPointInLeftExitZone = (clientX: number, target: Node | null): boolean => {
    if (target && returnBtnRef.current?.contains(target)) {
      return true;
    }
    if (
      target &&
      (modalFrameRef.current?.contains(target) || naiaIslandRef.current?.contains(target))
    ) {
      return false;
    }
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      return false;
    }
    const frameRect = modalFrameRef.current?.getBoundingClientRect();
    return Boolean(frameRect && clientX < frameRect.left);
  };

  const handleBackdropPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch') return;
    setIsBackdropHovered(isPointInLeftExitZone(e.clientX, e.target as Node | null));
  };

  const handleBackdropPointerLeave = () => {
    setIsBackdropHovered(false);
  };

  const handleBackdropPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (openPopover) {
      backdropPointerDownRef.current = false;
      return;
    }
    if (e.pointerType === 'mouse' && e.button !== 0) {
      backdropPointerDownRef.current = false;
      return;
    }
    const target = e.target as Node | null;
    if (target && returnBtnRef.current?.contains(target)) {
      backdropPointerDownRef.current = false;
      return;
    }
    backdropPointerDownRef.current = isPointInLeftExitZone(e.clientX, target);
  };

  const handleBackdropPointerCancel = () => {
    backdropPointerDownRef.current = false;
  };

  const handleBackdropClick = () => {
    const startedOnBackdrop = backdropPointerDownRef.current;
    backdropPointerDownRef.current = false;
    if (!startedOnBackdrop) return;
    if (openPopover) {
      setOpenPopover(null);
    } else {
      soundManager.playClick();
      onClose();
    }
  };

  return (
    <StationNaiaDockContext.Provider value={stationNaiaDockValue}>
      <motion.div
        {...MODAL_BACKDROP_MOTION}
        onPointerMove={handleBackdropPointerMove}
        onPointerLeave={handleBackdropPointerLeave}
        onPointerDown={handleBackdropPointerDown}
        onPointerCancel={handleBackdropPointerCancel}
        onClick={handleBackdropClick}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={`fixed inset-0 z-[45] flex flex-col items-center pt-[58px] sm:pt-[62px] px-2 pb-2 sm:px-3 sm:pb-3 md:px-4 md:pb-3.5 ${
          showExitHover ? 'cursor-pointer' : 'cursor-default'
        }`}
      >
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 z-0 backdrop-blur-[3px] [-webkit-mask-image:linear-gradient(90deg,black_0%,black_24%,transparent_48%)] [mask-image:linear-gradient(90deg,black_0%,black_24%,transparent_48%)] transition-opacity duration-300 ease-out will-change-[opacity] ${
            showExitHover ? 'opacity-0' : 'opacity-100'
          }`}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-0 backdrop-blur-[3px] [-webkit-mask-image:linear-gradient(90deg,transparent_24%,black_48%,black_100%)] [mask-image:linear-gradient(90deg,transparent_24%,black_48%,black_100%)]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-0 bg-[linear-gradient(90deg,rgba(6,9,15,0.32)_0%,rgba(6,9,15,0.48)_22%,rgba(5,7,11,0.78)_44%,rgba(4,6,10,0.88)_68%,rgba(4,6,10,0.92)_100%)]"
        />
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 z-0 bg-[linear-gradient(90deg,rgba(6,9,15,0.54)_0%,rgba(6,9,15,0.54)_22%,rgba(5,7,11,0.28)_36%,transparent_48%)] transition-opacity duration-300 ease-out will-change-[opacity] ${
            showExitHover ? 'opacity-0' : 'opacity-100'
          }`}
        />
        <div
          aria-hidden="true"
          className={`hidden lg:block pointer-events-none absolute inset-0 z-0 bg-[linear-gradient(90deg,rgba(255,255,255,0.03)_0%,rgba(255,255,255,0.01)_14%,transparent_30%)] transition-opacity duration-300 ease-out ${
            showExitHover ? 'opacity-100' : 'opacity-0'
          }`}
        />

        <div aria-hidden="true" className="relative z-10 grow-[0.3] shrink min-h-0 pointer-events-none" />

        <div
          className={`relative z-10 w-full ${
            style.illustratedBezel
              ? style.illustratedBezel.desktopContainerWidth
              : isLeftNaiaDock
              ? 'max-w-5xl lg:max-w-[1340px]'
              : style.maxWidth
          } max-h-full min-h-0 flex-initial flex flex-col gap-2 sm:gap-2.5 ${
            isLeftNaiaDock ? 'lg:flex-row lg:items-start lg:justify-center lg:gap-6 xl:gap-7' : ''
          }`}
        >
          {/* External Companion & Room Navigation Rail (top bar by default, or upper-left sidebar on lg+) */}
          <div
            className={
              isLeftNaiaDock
                ? `shrink-0 w-full lg:w-[236px] xl:w-[258px] lg:self-start flex flex-col gap-2 sm:gap-2.5 ${naiaLeftOffsetClass}`
                : `shrink-0 w-full flex flex-col gap-2 sm:gap-2.5 ${style.illustratedBezel ? 'lg:max-w-[960px] lg:mx-auto' : ''}`
            }
          >
            <motion.button
              ref={returnBtnRef}
              type="button"
              data-testid="station-return-room-btn"
              data-solved={isSolved ? 'true' : 'false'}
              aria-label={isSolved ? 'Revenir dans la salle (poste stabilisé)' : 'Revenir dans la salle'}
              title={isSolved ? 'Revenir dans la salle (Échap ou Retour arrière)' : 'Retour salle (Échap ou Retour arrière)'}
              animate={!prefersReducedMotion && isSolved ? { scale: [1, 1.04, 1] } : { scale: 1 }}
              transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => {
                e.stopPropagation();
                soundManager.playClick();
                onClose();
              }}
              className={`relative z-10 inline-flex items-center justify-center self-start whitespace-nowrap transition-all duration-200 cursor-pointer gap-1.5 h-7 px-1 -ml-1 rounded-md ${
                isSolved
                  ? `text-xs font-semibold tracking-[0.01em] ${
                      showExitHover
                        ? 'text-white drop-shadow-[0_1px_10px_rgba(0,0,0,0.85)]'
                        : 'text-emerald-200 hover:text-white drop-shadow-[0_1px_6px_rgba(0,0,0,0.8)]'
                    }`
                  : `text-[11px] font-medium tracking-[0.01em] ${
                      showExitHover
                        ? 'text-white drop-shadow-[0_1px_10px_rgba(0,0,0,0.85)]'
                        : 'text-slate-300 lg:text-slate-400/90 hover:text-white drop-shadow-[0_1px_4px_rgba(0,0,0,0.7)]'
                    }`
              }`}
            >
              <ArrowLeft
                className={`w-3.5 h-3.5 shrink-0 transition-transform duration-200 ${
                  !prefersReducedMotion && showExitHover ? '-translate-x-0.5' : ''
                } ${
                  isSolved
                    ? 'text-emerald-300'
                    : showExitHover
                    ? 'text-cyan-300'
                    : ''
                }`}
              />
              <span>{isSolved ? 'Revenir dans la salle' : 'Retour salle'}</span>
            </motion.button>

            <div
              ref={naiaIslandRef}
              onClick={(e) => e.stopPropagation()}
              className="relative z-[1] w-full cursor-default -m-2 p-2"
            >

            {gateNaiaPrompt && gateNaiaTheme && (
              <motion.div
                ref={gateNaiaRef}
                data-testid="station-gate-naia"
                data-phase={scanPhase}
                initial={
                  prefersReducedMotion
                    ? { opacity: 0 }
                    : isLeftNaiaDock
                    ? { opacity: 0, x: -8 }
                    : { opacity: 0, y: -6 }
                }
                animate={{ opacity: 1, x: 0, y: 0 }}
                transition={{ duration: 0.22, ease: EASE_OUT_EXPO }}
                className="w-full font-sans"
              >
                {isLeftNaiaDock ? (
                  <div
                    className={`grid grid-cols-[auto_1fr] gap-x-2.5 gap-y-1 lg:gap-x-3 lg:gap-y-2.5 items-start rounded-xl lg:rounded-2xl border transition-colors duration-300 px-3 py-2 sm:px-3.5 sm:py-2.5 lg:p-3.5 ${gateNaiaTheme.dockedSurface}`}
                  >
                    <motion.div
                      key={scanPhase}
                      initial={prefersReducedMotion ? false : { scale: 0.94 }}
                      animate={{ scale: 1 }}
                      transition={{ duration: 0.2, ease: EASE_OUT_EXPO }}
                      className="row-span-2 lg:row-span-1 shrink-0 pt-0.5 lg:pt-0"
                    >
                      <NaiaAvatar
                        emotion={gateNaiaPrompt.emotion}
                        size="md"
                        isSpeaking={isGateNaiaSpeaking}
                        isMuted={effectiveMuted}
                        tooltipBoundaryRef={gateNaiaRef}
                        onToggleSpeech={
                          speechAvailable ? handleToggleGateNaiaSpeech : undefined
                        }
                      />
                    </motion.div>

                    <div className="col-start-2 flex items-center justify-between gap-1.5 min-w-0 self-center">
                      <div className="flex items-center gap-1.5 font-mono min-w-0">
                        <span
                          className={`text-[10px] font-bold uppercase tracking-[0.14em] [word-spacing:-0.3em] transition-colors duration-300 ${gateNaiaTheme.tag}`}
                        >
                          {gateNaiaPrompt.speakerLabel}
                        </span>
                        {isGateNaiaSpeaking && (
                          <span
                            className={`inline-flex items-end gap-[2px] h-2.5 ml-0.5 ${gateNaiaTheme.tag}`}
                            aria-label="Lecture vocale en cours"
                          >
                            <span
                              className="w-[2px] h-full rounded-full bg-current naia-eq-bar"
                              style={{ animationDelay: '0s' }}
                            />
                            <span
                              className="w-[2px] h-full rounded-full bg-current naia-eq-bar"
                              style={{ animationDelay: '0.18s' }}
                            />
                            <span
                              className="w-[2px] h-full rounded-full bg-current naia-eq-bar"
                              style={{ animationDelay: '0.36s' }}
                            />
                          </span>
                        )}
                      </div>
                      {speechAvailable && (
                        <SpeechListenButton
                          compact
                          isSpeaking={isGateNaiaSpeaking}
                          isMuted={effectiveMuted}
                          onToggle={handleToggleGateNaiaSpeech}
                          targetLabel="NAÏA"
                          tone={getSpeechToneForEmotion(gateNaiaPrompt.emotion)}
                        />
                      )}
                    </div>

                    <div className="col-start-2 lg:col-start-1 lg:col-span-2 min-w-0 lg:border-t lg:border-white/[0.08] lg:pt-2.5">
                      <AnimatePresence mode="wait">
                        <motion.p
                          key={scanPhase}
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          exit={{ opacity: 0 }}
                          transition={{
                            duration: prefersReducedMotion ? 0 : 0.16,
                          }}
                          className={`text-xs sm:text-[13px] leading-snug lg:leading-relaxed transition-colors duration-300 ${gateNaiaTheme.text}`}
                        >
                          {gateNaiaPrompt.message}
                        </motion.p>
                      </AnimatePresence>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center sm:items-start gap-2.5 sm:gap-3 w-full">
                    <motion.div
                      key={scanPhase}
                      initial={prefersReducedMotion ? false : { scale: 0.94 }}
                      animate={{ scale: 1 }}
                      transition={{ duration: 0.2, ease: EASE_OUT_EXPO }}
                      className="shrink-0 pt-0.5"
                    >
                      <NaiaAvatar
                        emotion={gateNaiaPrompt.emotion}
                        size="md"
                        isSpeaking={isGateNaiaSpeaking}
                        isMuted={effectiveMuted}
                        tooltipBoundaryRef={gateNaiaRef}
                        onToggleSpeech={
                          speechAvailable ? handleToggleGateNaiaSpeech : undefined
                        }
                      />
                    </motion.div>

                    <div
                      className={`flex-1 min-w-0 relative rounded-xl rounded-tl-sm border transition-colors duration-300 px-3 py-2 sm:px-4 sm:py-2.5 ${gateNaiaTheme.dockedSurface}`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-0.5">
                        <div className="flex items-center gap-1.5 font-mono min-w-0">
                          <span
                            className={`text-[10px] font-bold uppercase tracking-[0.14em] [word-spacing:-0.3em] transition-colors duration-300 ${gateNaiaTheme.tag}`}
                          >
                            {gateNaiaPrompt.speakerLabel}
                          </span>
                          {isGateNaiaSpeaking && (
                            <span
                              className={`inline-flex items-end gap-[2px] h-2.5 ml-0.5 ${gateNaiaTheme.tag}`}
                              aria-label="Lecture vocale en cours"
                            >
                              <span
                                className="w-[2px] h-full rounded-full bg-current naia-eq-bar"
                                style={{ animationDelay: '0s' }}
                              />
                              <span
                                className="w-[2px] h-full rounded-full bg-current naia-eq-bar"
                                style={{ animationDelay: '0.18s' }}
                              />
                              <span
                                className="w-[2px] h-full rounded-full bg-current naia-eq-bar"
                                style={{ animationDelay: '0.36s' }}
                              />
                            </span>
                          )}
                        </div>
                        {speechAvailable && (
                          <SpeechListenButton
                            compact
                            isSpeaking={isGateNaiaSpeaking}
                            isMuted={effectiveMuted}
                            onToggle={handleToggleGateNaiaSpeech}
                            targetLabel="NAÏA"
                            tone={getSpeechToneForEmotion(gateNaiaPrompt.emotion)}
                          />
                        )}
                      </div>

                      <AnimatePresence mode="wait">
                        <motion.p
                          key={scanPhase}
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          exit={{ opacity: 0 }}
                          transition={{
                            duration: prefersReducedMotion ? 0 : 0.16,
                          }}
                          className={`text-xs sm:text-[13px] leading-snug transition-colors duration-300 ${gateNaiaTheme.text}`}
                        >
                          {gateNaiaPrompt.message}
                        </motion.p>
                      </AnimatePresence>
                    </div>
                  </div>
                )}
              </motion.div>
            )}

            <div
              ref={setNaiaDockContainer}
              data-testid="station-naia-dock"
              data-placement={naiaDockPlacement}
              className={isGateActive ? 'hidden' : 'w-full empty:hidden'}
            />
            </div>
          </div>

          <motion.div
            ref={modalFrameRef}
            {...MODAL_PANEL_MOTION}
            onClick={(e) => e.stopPropagation()}
            data-testid="station-modal-frame"
            className={
              style.illustratedBezel
                ? `relative cursor-default w-full flex-initial min-h-0 flex flex-col rounded-xl sm:rounded-2xl border overflow-visible transition-colors duration-300 transform-gpu [backface-visibility:hidden] bd-chassis bd-bezel-shell ${style.frameBg} ${style.border} ${
                    isLeftNaiaDock ? 'lg:shrink-0 lg:mx-0' : ''
                  } ${style.illustratedBezel.frameClass}`
                : `relative cursor-default w-full flex-initial min-h-0 flex flex-col rounded-xl sm:rounded-2xl border overflow-visible transition-colors duration-300 bd-chassis ${style.frameBg} ${style.border} ${
                    isLeftNaiaDock ? 'lg:flex-1 lg:min-w-0 lg:max-w-5xl lg:max-h-full' : ''
                  }`
            }
          >
            {style.illustratedBezel ? (
              <img
                src={style.illustratedBezel.src}
                alt=""
                aria-hidden="true"
                draggable={false}
                decoding="sync"
                fetchPriority="high"
                className="hidden lg:block pointer-events-none select-none absolute inset-0 w-full h-full object-contain z-0 transform-gpu [backface-visibility:hidden] drop-shadow-[0_28px_64px_rgba(0,0,0,0.88)]"
              />
            ) : (
              <span
                aria-hidden="true"
                className={`pointer-events-none absolute top-0 inset-x-10 h-px bg-gradient-to-r from-transparent ${style.topTrim} to-transparent z-10`}
              />
            )}

            <div
              className={
                style.illustratedBezel
                  ? `relative z-10 flex-1 min-h-0 flex flex-col overflow-visible ${style.illustratedBezel.bayClass} lg:rounded-[6px] ${style.illustratedBezel.bayBg}`
                  : 'relative z-10 flex-1 min-h-0 flex flex-col overflow-visible'
              }
            >
        {/* Diegetic Nameplate Single-Line Header (Stable height across locked & unlocked states) */}
        <div
          className={`shrink-0 px-4 py-2 sm:px-6 sm:py-2.5 flex items-center justify-between gap-3 border-b ${
            style.illustratedBezel
              ? `rounded-t-xl sm:rounded-t-2xl lg:rounded-t-[6px] ${
                  variant === 'holotable'
                    ? "lg:px-[104px] lg:py-2 lg:bg-transparent lg:[background-image:none] lg:border-b-0 relative lg:after:content-[''] lg:after:absolute lg:after:bottom-0 lg:after:inset-x-16 lg:after:h-px lg:after:bg-cyan-400/18"
                    : 'lg:px-4 lg:py-2 lg:bg-black/25 lg:border-white/[0.09] bd-header-strip'
                } ${style.headerBg}`
              : `rounded-t-xl sm:rounded-t-2xl bd-header-strip ${style.headerBg}`
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            <h2 className="font-display text-lg sm:text-[21px] font-bold text-[#f4ede0] tracking-[0.02em] leading-none truncate">
              {title}
            </h2>
            {isSolved && (
              <span className="hidden sm:inline-flex items-center gap-1 text-[11px] font-mono font-semibold text-emerald-300 shrink-0 whitespace-nowrap">
                <span aria-hidden="true" className="text-slate-600">
                  ·
                </span>
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span>Stabilisé</span>
              </span>
            )}
          </div>

          {/* Right Header Zone: Quiet Lock State OR Interactive Utility Controls */}
          <div ref={popoverAreaRef} className="flex items-center gap-2 shrink-0 relative">
            {isGateActive ? (
              <div
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl border border-transparent text-[11px] font-mono font-semibold whitespace-nowrap transition-colors duration-200 ${
                  scanPhase === 'scanning' ? 'text-emerald-300' : 'text-amber-300'
                }`}
              >
                {scanPhase === 'scanning' ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    <span>Accès autorisé</span>
                  </>
                ) : (
                  <>
                    <Lock className="w-3.5 h-3.5 shrink-0" />
                    <span>Verrouillé</span>
                  </>
                )}
              </div>
            ) : (
              <>
                {showHydraControl && (
                  <div
                    className="sm:relative"
                    onMouseEnter={() => setHoveredPopover('hydra')}
                    onMouseLeave={() => setHoveredPopover((p) => (p === 'hydra' ? null : p))}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        soundManager.playClick();
                        setOpenPopover((p) => (p === 'hydra' ? null : 'hydra'));
                      }}
                      aria-label={hydraStatus === 'synced' ? 'Télémétrie HYDRA Symbiose' : 'Journal HYDRA'}
                      aria-expanded={showHydra}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl border text-[11px] font-mono transition-colors cursor-pointer whitespace-nowrap ${
                        hydraStatus === 'synced'
                          ? showHydra
                            ? 'bg-emerald-950/80 border-emerald-400/50 text-emerald-200'
                            : 'bg-slate-900/75 hover:bg-emerald-950/50 border-white/10 hover:border-emerald-400/35 text-emerald-300/90'
                          : hydraStatus === 'warning'
                          ? showHydra
                            ? 'bg-amber-950/80 border-amber-400/50 text-amber-200'
                            : 'bg-slate-900/75 hover:bg-amber-950/50 border-white/10 hover:border-amber-400/35 text-amber-300/90'
                          : showHydra
                          ? 'bg-rose-950/80 border-rose-400/50 text-rose-200'
                          : 'bg-slate-900/75 hover:bg-rose-950/50 border-white/10 hover:border-rose-400/35 text-rose-300/90'
                      }`}
                    >
                      {hydraStatus === 'synced' ? (
                        <Sparkles className="w-3.5 h-3.5 shrink-0" />
                      ) : (
                        <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                      )}
                      <span className="hidden sm:inline">HYDRA</span>
                    </button>

                    <AnimatePresence>
                      {showHydra && (
                        <motion.div
                          initial={{ opacity: 0, y: 4, scale: 0.97 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={{ opacity: 0, y: 4, scale: 0.97 }}
                          transition={{ duration: 0.14 }}
                          className="absolute right-0 top-full pt-2 z-50 w-72 sm:w-80 max-w-[calc(100vw-2rem)]"
                        >
                          <div className={`group rounded-2xl p-3.5 ${UI_SURFACES.popover}`}>
                            <div className="flex items-center justify-between gap-2 mb-1.5">
                              <span
                                className={`block text-[10px] font-mono uppercase tracking-[0.14em] ${
                                  hydraStatus === 'synced'
                                    ? 'text-emerald-300'
                                    : hydraStatus === 'warning'
                                    ? 'text-amber-300'
                                    : 'text-rose-300'
                                }`}
                              >
                                {hydraStatus === 'synced'
                                  ? 'Télémétrie HYDRA · Symbiose'
                                  : 'Télémétrie HYDRA interceptée'}
                              </span>
                              {speechAvailable && hydraMessage && (
                                <SpeechListenButton
                                  compact
                                  revealOnHover
                                  isSpeaking={activeSpeechId === 'hydra'}
                                  isMuted={effectiveMuted}
                                  tone={
                                    hydraStatus === 'synced'
                                      ? 'emerald'
                                      : hydraStatus === 'warning'
                                      ? 'amber'
                                      : 'rose'
                                  }
                                  targetLabel="HYDRA"
                                  onToggle={() => {
                                    if (activeSpeechId !== 'hydra' && !effectiveMuted) {
                                      setOpenPopover('hydra');
                                    }
                                    toggleSpeech({
                                      id: 'hydra',
                                      blocks: [hydraMessage],
                                      emotion: hydraStatus === 'synced' ? 'happy' : 'alert',
                                      persona: 'hydra',
                                    });
                                  }}
                                />
                              )}
                            </div>
                            <p className="text-xs text-slate-200 leading-relaxed">
                              {hydraMessage}
                            </p>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                )}

                {/* Collected Field Notes Popover (unified with HYDRA & missing-note header controls) */}
                {hasCollectedDocs && activeDoc && (
                  <div
                    className="sm:relative"
                    onMouseEnter={() => setHoveredPopover('notes')}
                    onMouseLeave={() => setHoveredPopover((p) => (p === 'notes' ? null : p))}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        soundManager.playClick();
                        setOpenPopover((p) => (p === 'notes' ? null : 'notes'));
                      }}
                      aria-expanded={showNotesPopover}
                      aria-label={
                        showNotesPopover
                          ? `Fermer l'indice (${collectedButtonLabel})`
                          : `Consulter l'indice (${collectedButtonLabel})`
                      }
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl border text-[11px] font-mono transition-colors cursor-pointer whitespace-nowrap ${
                        showNotesPopover
                          ? 'bg-cyan-500/20 border-cyan-400/55 text-cyan-100'
                          : 'bg-slate-900/80 hover:bg-cyan-950/55 border-cyan-400/35 text-cyan-200'
                      }`}
                    >
                      {collectedDocuments.length === 1 && collectedDocuments[0].spriteUrl ? (
                        <img
                          src={collectedDocuments[0].spriteUrl}
                          alt=""
                          aria-hidden="true"
                          className="w-3.5 h-3.5 object-contain shrink-0"
                        />
                      ) : (
                        <FileText className="w-3.5 h-3.5 shrink-0 text-cyan-300" />
                      )}
                      <span className="hidden sm:inline">{collectedButtonLabel}</span>
                    </button>

                    <AnimatePresence>
                      {showNotesPopover && (
                        <motion.div
                          initial={{ opacity: 0, y: 4, scale: 0.97 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={{ opacity: 0, y: 4, scale: 0.97 }}
                          transition={{ duration: 0.14 }}
                          data-testid="station-notes-popover"
                          className="absolute right-0 top-full pt-2 z-50 w-80 sm:w-96 max-w-[calc(100vw-1.5rem)]"
                        >
                          <div className={`group rounded-2xl p-3.5 space-y-2.5 ${UI_SURFACES.popover}`}>
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="text-[10px] font-mono uppercase tracking-[0.14em] text-cyan-300">
                                  {collectedDocuments.length > 1
                                    ? `Indices (${collectedDocuments.length})`
                                    : 'Indice'}
                                </span>
                                {speechAvailable && (
                                  <SpeechListenButton
                                    compact
                                    revealOnHover
                                    isSpeaking={activeSpeechId === 'note'}
                                    isMuted={effectiveMuted}
                                    tone="cyan"
                                    targetLabel="cet indice"
                                    onToggle={() => {
                                      if (activeSpeechId !== 'note' && !effectiveMuted) {
                                        setOpenPopover('notes');
                                      }
                                      toggleSpeech({
                                        id: 'note',
                                        blocks: [activeDoc.name, activeDoc.detail],
                                        emotion: 'neutral',
                                        persona: 'naia',
                                      });
                                    }}
                                  />
                                )}
                              </div>

                              {collectedDocuments.length > 1 && (
                                <div
                                  role="tablist"
                                  aria-label="Indices collectés pour ce poste"
                                  className={`inline-flex items-center gap-0.5 p-0.5 rounded-lg ${UI_SURFACES.segmentedTrack}`}
                                >
                                  {collectedDocuments.map((doc, idx) => {
                                    const isActiveTab = idx === selectedDocIndex;
                                    return (
                                      <button
                                        key={doc.id}
                                        type="button"
                                        role="tab"
                                        aria-selected={isActiveTab}
                                        onClick={() => {
                                          soundManager.playClick();
                                          setSelectedDocIndex(idx);
                                        }}
                                        className={`px-2 py-0.5 rounded-md text-[11px] font-mono transition-colors cursor-pointer whitespace-nowrap ${
                                          isActiveTab
                                            ? 'bg-cyan-400/20 text-cyan-100 font-semibold'
                                            : 'text-slate-400 hover:text-slate-200'
                                        }`}
                                      >
                                        {doc.shortLabel}
                                      </button>
                                    );
                                  })}
                                </div>
                              )}
                            </div>

                            <div className="flex items-start gap-2.5">
                              <div className="w-9 h-9 rounded-xl bg-cyan-500/[0.08] border border-cyan-400/25 flex items-center justify-center shrink-0 mt-0.5">
                                {activeDoc.spriteUrl ? (
                                  <img
                                    src={activeDoc.spriteUrl}
                                    alt=""
                                    aria-hidden="true"
                                    className="w-7 h-7 object-contain"
                                  />
                                ) : (
                                  <FileText className="w-4 h-4 text-cyan-300" />
                                )}
                              </div>

                              <div className="min-w-0 flex-1 space-y-1">
                                <span className="block text-xs font-semibold text-white leading-snug">
                                  {activeDoc.name}
                                </span>
                                <p className="text-xs text-slate-200/95 leading-relaxed">
                                  {linkGlossaryTermsInText(
                                    activeDoc.detail,
                                    undefined,
                                    new Set<string>()
                                  )}
                                </p>
                              </div>
                            </div>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                )}

                {/* Discreet Missing Note Locator Popover (hidden once station is solved) */}
                {showMissingControl && (
                  <div
                    className="sm:relative"
                    onMouseEnter={() => setHoveredPopover('missing')}
                    onMouseLeave={() => setHoveredPopover((p) => (p === 'missing' ? null : p))}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        soundManager.playClick();
                        setOpenPopover((p) => (p === 'missing' ? null : 'missing'));
                      }}
                      aria-label={
                        hasCollectedDocs
                          ? `${missingDocuments.length} autre${missingDocuments.length > 1 ? 's' : ''} indice${missingDocuments.length > 1 ? 's' : ''} à trouver dans la salle`
                          : 'Indice disponible dans la salle'
                      }
                      aria-expanded={showMissingPopover}
                      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl border border-dashed text-[11px] font-mono transition-colors cursor-pointer whitespace-nowrap ${
                        showMissingPopover
                          ? 'bg-amber-950/80 border-amber-400/55 text-amber-100'
                          : 'bg-slate-900/75 hover:bg-amber-950/45 border-amber-400/35 text-amber-300/90'
                      }`}
                    >
                      <Compass className="w-3.5 h-3.5 shrink-0 text-amber-300" />
                      <span className="hidden sm:inline">
                        {hasCollectedDocs
                          ? `+${missingDocuments.length} à trouver`
                          : 'Indice à trouver'}
                      </span>
                    </button>

                    <AnimatePresence>
                      {showMissingPopover && (
                        <motion.div
                          initial={{ opacity: 0, y: 4, scale: 0.97 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={{ opacity: 0, y: 4, scale: 0.97 }}
                          transition={{ duration: 0.14 }}
                          className="absolute right-0 top-full pt-2 z-50 w-80 sm:w-96 max-w-[calc(100vw-1.5rem)]"
                        >
                          <div className={`rounded-2xl p-3.5 space-y-2.5 ${UI_SURFACES.popover}`}>
                            <span className="block text-[10px] font-mono uppercase tracking-[0.14em] text-amber-300">
                              {missingDocuments.length > 1
                                ? `${missingDocuments.length} indices encore cachés`
                                : 'Indice encore caché dans la salle'}
                            </span>
                            <div
                              className={`rounded-xl p-2.5 flex items-center justify-between gap-2.5 ${UI_SURFACES.card}`}
                            >
                              <p className="text-xs text-slate-200 leading-snug">
                                {missingDocuments.length > 1
                                  ? canUseScanner
                                    ? 'Des indices utiles pour cette énigme se trouvent encore dans la salle. Observez le décor ou utilisez la Sonde.'
                                    : 'Des indices utiles pour cette énigme se trouvent encore dans la salle. Observez attentivement le décor.'
                                  : canUseScanner
                                  ? 'Un indice utile pour cette énigme se trouve encore dans la salle. Observez le décor ou utilisez la Sonde.'
                                  : 'Un indice utile pour cette énigme se trouve encore dans la salle. Observez attentivement le décor.'}
                              </p>
                              {onLocateMissingDocument && (
                                <button
                                  type="button"
                                  aria-label="Retourner explorer la salle"
                                  onClick={() => {
                                    soundManager.playClick();
                                    setOpenPopover(null);
                                    setHoveredPopover(null);
                                    onLocateMissingDocument(missingDocuments[0].id);
                                  }}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-amber-400/12 hover:bg-amber-400/20 border border-amber-400/30 text-[11px] font-medium text-amber-200 shrink-0 transition-colors cursor-pointer whitespace-nowrap"
                                >
                                  <MapPin className="w-3 h-3 shrink-0" />
                                  <span>Explorer</span>
                                </button>
                              )}
                            </div>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                )}
                {/* Connected User Account Corner (top-right OS session avatar + name after badge unlock) */}
                {requiredKeyItem && (
                  <motion.button
                    type="button"
                    data-testid="station-account-profile"
                    initial={
                      prefersReducedMotion
                        ? false
                        : { opacity: 0, scale: 0.84, x: -12, y: 6 }
                    }
                    animate={{ opacity: 1, scale: 1, x: 0, y: 0 }}
                    transition={{ duration: 0.38, ease: [0.16, 1, 0.3, 1] }}
                    onClick={() => {
                      if (onInspectDocument) {
                        soundManager.playClick();
                        onInspectDocument(requiredKeyItem);
                      }
                    }}
                    title={
                      requiredKeyItem.holderName
                        ? `Session connectée · ${requiredKeyItem.holderName}${
                            requiredKeyItem.holderRole ? ` (${requiredKeyItem.holderRole})` : ''
                          }`
                        : `Accès déverrouillé via ${requiredKeyItem.name}`
                    }
                    aria-label={
                      requiredKeyItem.holderName
                        ? `Compte connecté : ${requiredKeyItem.holderName}`
                        : `Accès autorisé : ${requiredKeyItem.name}`
                    }
                    className="inline-flex items-center gap-2 pl-1.5 pr-2 py-0.5 rounded-lg hover:bg-white/[0.07] border border-transparent hover:border-white/[0.12] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    {requiredKeyItem.holderPortraitUrl ? (
                      <img
                        src={requiredKeyItem.holderPortraitUrl}
                        alt=""
                        aria-hidden="true"
                        referrerPolicy="no-referrer"
                        draggable={false}
                        className="w-6 h-6 rounded-full object-cover object-top ring-1 ring-emerald-400/55 shrink-0"
                      />
                    ) : requiredKeyItem.spriteUrl ? (
                      <img
                        src={requiredKeyItem.spriteUrl}
                        alt=""
                        aria-hidden="true"
                        className="w-4 h-4 object-contain shrink-0"
                      />
                    ) : (
                      <KeyRound className="w-3.5 h-3.5 text-emerald-300 shrink-0" />
                    )}
                    <span className="hidden sm:inline text-xs font-medium text-slate-100 leading-none">
                      {requiredKeyItem.holderName ?? keyActiveHeaderLabel}
                    </span>
                  </motion.button>
                )}
              </>
            )}
          </div>
        </div>

        {/* Fixed-Geometry Terminal Viewport: Real-Sized Exercise + Absolute Lock-Screen Overlay (0px resize) */}
        <div
          data-testid="station-viewport-scroll"
          className="flex-1 min-h-0 overflow-x-hidden overflow-y-auto overscroll-contain rounded-b-xl sm:rounded-b-2xl lg:rounded-b-[6px]"
        >
          <div className="relative min-h-[380px] lg:min-h-full flex flex-col">
            {/* Layer 1: Underlying Exercise Workspace (Dictates exact final chassis dimensions -> 0px resize jump) */}
            <div
              ref={puzzleLayerRef}
              aria-hidden={isGateActive}
              className={`flex-1 flex flex-col ${
                variant === 'holotable'
                  ? 'p-2.5 sm:p-3 lg:px-5 lg:pt-1.5 lg:pb-2'
                  : 'p-3 sm:p-3.5 md:p-4'
              } [&>div.space-y-2>:empty]:hidden transition-[opacity,filter] duration-300 ease-out ${
                isGateActive
                  ? 'opacity-[0.07] blur-[6px] pointer-events-none select-none'
                  : 'opacity-100 blur-0'
              }`}
            >
              {children}
            </div>

            {/* Layer 2: Modern Diegetic Biometric Lock Screen coupled with side NFC reader */}
            <AnimatePresence>
              {isGateActive && requiredKeyItem && (
                <motion.div
                  key="diegetic-key-gate"
                  initial={{ opacity: 1 }}
                  animate={{ opacity: 1 }}
                  exit={
                    prefersReducedMotion
                      ? { opacity: 0 }
                      : { opacity: 0, scale: 1.015 }
                  }
                  transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                  data-testid="station-key-gate"
                  className="absolute inset-0 z-20 flex flex-col items-center justify-center p-5 sm:p-6 text-center bg-[#090e15] overflow-hidden"
                >
                  {/* Ambient radial optical depth behind biometric visor */}
                  <div
                    aria-hidden="true"
                    className={`pointer-events-none absolute inset-0 transition-opacity duration-500 ${
                      scanPhase === 'scanning'
                        ? 'bg-[radial-gradient(ellipse_55%_52%_at_48%_46%,rgba(16,185,129,0.14)_0%,transparent_72%)]'
                        : isBadgeHovered
                        ? 'bg-[radial-gradient(ellipse_52%_50%_at_48%_46%,rgba(34,211,238,0.13)_0%,transparent_72%)]'
                        : 'bg-[radial-gradient(ellipse_48%_46%_at_48%_46%,rgba(34,211,238,0.08)_0%,transparent_72%)]'
                    }`}
                  />

                  {/* Subtle top-edge optical unlock progress bar during scan */}
                  {scanPhase === 'scanning' && !prefersReducedMotion && (
                    <motion.span
                      aria-hidden="true"
                      initial={{ scaleX: 0 }}
                      animate={{ scaleX: 1 }}
                      transition={{ duration: 1.18, ease: [0.22, 1, 0.36, 1] }}
                      style={{ transformOrigin: 'left center' }}
                      className="pointer-events-none absolute top-0 inset-x-0 h-0.5 bg-gradient-to-r from-cyan-400 via-emerald-300 to-emerald-400 shadow-[0_0_12px_rgba(52,211,153,0.85)]"
                    />
                  )}

                  {/* Right-Edge NFC Sensor Coupling aligned with the tablet bezel's cyan side reader (clickable + unclipped semi-circles) */}
                  <button
                    type="button"
                    disabled={scanPhase === 'scanning'}
                    onClick={handleTriggerKeyScan}
                    onMouseEnter={() => setIsBadgeHovered(true)}
                    onMouseLeave={() => setIsBadgeHovered(false)}
                    aria-label={keyActionLabel}
                    title={keyActionLabel}
                    className="group absolute right-0 top-1/2 -translate-y-1/2 w-44 sm:w-56 h-72 flex items-center justify-end overflow-visible focus-visible:outline-none disabled:cursor-default cursor-pointer"
                  >
                    {/* Smooth unclipped radial ambient glow anchored at the right glass edge */}
                    <div
                      aria-hidden="true"
                      className={`pointer-events-none absolute right-0 top-1/2 -translate-y-1/2 w-56 h-72 transition-opacity duration-300 ${
                        scanPhase === 'scanning'
                          ? 'opacity-100 bg-[radial-gradient(ellipse_75%_65%_at_100%_50%,rgba(52,211,153,0.22)_0%,transparent_72%)]'
                          : isBadgeHovered
                          ? 'opacity-100 bg-[radial-gradient(ellipse_72%_62%_at_100%_50%,rgba(34,211,238,0.16)_0%,transparent_72%)]'
                          : 'opacity-85 bg-[radial-gradient(ellipse_68%_58%_at_100%_50%,rgba(34,211,238,0.11)_0%,transparent_72%)]'
                      }`}
                    />
                    {/* Crisp edge sensor bar flush with the right glass border */}
                    <span
                      aria-hidden="true"
                      className={`pointer-events-none absolute right-0 top-1/2 -translate-y-1/2 w-[3px] h-14 rounded-l-full transition-all duration-300 ${
                        scanPhase === 'scanning'
                          ? 'bg-emerald-300 shadow-[0_0_14px_rgba(52,211,153,0.9)] h-20'
                          : isBadgeHovered
                          ? 'bg-cyan-300 shadow-[0_0_12px_rgba(34,211,238,0.8)] h-16'
                          : 'bg-cyan-400/75 shadow-[0_0_8px_rgba(34,211,238,0.45)]'
                      }`}
                    />
                    {/* Concentric NFC signal arcs + contactless wave glyph (all radii fit well inside 280px height) */}
                    <svg
                      aria-hidden="true"
                      viewBox="0 0 180 280"
                      className="pointer-events-none w-full h-full overflow-visible"
                      fill="none"
                    >
                      {[28, 56, 86, 116].map((radius, idx) => (
                        <motion.path
                          key={radius}
                          d={`M 180 ${140 - radius} A ${radius} ${radius} 0 0 0 180 ${140 + radius}`}
                          stroke={
                            scanPhase === 'scanning'
                              ? 'rgba(52, 211, 153, 0.78)'
                              : isBadgeHovered
                              ? 'rgba(34, 211, 238, 0.58)'
                              : 'rgba(34, 211, 238, 0.36)'
                          }
                          strokeWidth={idx === 0 ? 1.8 : idx === 1 ? 1.45 : 1.15}
                          strokeDasharray={idx >= 2 ? '5 6' : undefined}
                          animate={
                            prefersReducedMotion
                              ? undefined
                              : scanPhase === 'scanning'
                              ? { opacity: [0.32, 0.95, 0.32] }
                              : isBadgeHovered
                              ? { opacity: [0.36, 0.85, 0.36] }
                              : { opacity: [0.24, 0.7, 0.24] }
                          }
                          transition={{
                            duration: scanPhase === 'scanning' ? 0.6 : 2.4,
                            repeat: Infinity,
                            delay: idx * 0.16,
                            ease: 'easeInOut',
                          }}
                        />
                      ))}
                      {/* Subtle contactless RFID indicator glyph right beside the edge strip */}
                      <path
                        d="M 168 133 A 9 9 0 0 0 168 147 M 163 129 A 15 15 0 0 0 163 151"
                        stroke={
                          scanPhase === 'scanning'
                            ? 'rgba(110, 231, 183, 0.9)'
                            : 'rgba(103, 232, 249, 0.65)'
                        }
                        strokeWidth="1.7"
                        strokeLinecap="round"
                      />
                    </svg>
                  </button>

                  {/* Minimalist Modern OS Lock Screen Centerpiece */}
                  <div className="relative z-10 flex flex-col items-center sm:-translate-x-4 lg:-translate-x-6">
                    {/* Clean Circular OS Session Avatar (anonymous while locked, reveals holder photo on scan) */}
                    <div className="relative w-24 h-24 sm:w-28 sm:h-28 flex items-center justify-center mb-4">
                      <div
                        className={`relative w-full h-full rounded-full overflow-hidden border transition-all duration-300 bg-[#0d141f] flex items-center justify-center ${
                          scanPhase === 'scanning'
                            ? 'border-emerald-400/80 shadow-[0_0_26px_rgba(16,185,129,0.24)]'
                            : isBadgeHovered
                            ? 'border-cyan-400/45 shadow-[0_0_20px_rgba(34,211,238,0.12)]'
                            : 'border-white/[0.12]'
                        }`}
                      >
                        <AnimatePresence mode="wait">
                          {scanPhase === 'scanning' && requiredKeyItem.holderPortraitUrl ? (
                            <motion.div
                              key="identified-portrait"
                              initial={
                                prefersReducedMotion
                                  ? { opacity: 0 }
                                  : { opacity: 0, scale: 0.92 }
                              }
                              animate={{ opacity: 1, scale: 1 }}
                              exit={{ opacity: 0 }}
                              transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
                              className="w-full h-full"
                            >
                              <img
                                src={requiredKeyItem.holderPortraitUrl}
                                alt={
                                  requiredKeyItem.holderName
                                    ? `Portrait identifié de ${requiredKeyItem.holderName}`
                                    : requiredKeyItem.name
                                }
                                referrerPolicy="no-referrer"
                                draggable={false}
                                className="w-full h-full object-cover object-top"
                              />
                            </motion.div>
                          ) : (
                            <motion.div
                              key="anonymous-lock-avatar"
                              initial={{ opacity: 1 }}
                              exit={{ opacity: 0, scale: 0.94 }}
                              transition={{ duration: 0.16 }}
                              className="w-full h-full flex items-center justify-center"
                            >
                              <User
                                strokeWidth={1.5}
                                className={`w-10 h-10 sm:w-11 sm:h-11 transition-colors duration-300 ${
                                  scanPhase === 'scanning'
                                    ? 'text-emerald-300'
                                    : isBadgeHovered
                                    ? 'text-cyan-300/80'
                                    : 'text-slate-400/70'
                                }`}
                              />
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>

                      {/* Subtle verified check seal on scan */}
                      <AnimatePresence>
                        {scanPhase === 'scanning' && (
                          <motion.div
                            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.65 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0 }}
                            transition={{ duration: 0.22, delay: prefersReducedMotion ? 0 : 0.18, ease: [0.16, 1, 0.3, 1] }}
                            aria-hidden="true"
                            className="absolute -bottom-0.5 -right-0.5 z-20 w-7 h-7 rounded-full bg-[#091713] border border-emerald-400/80 flex items-center justify-center text-emerald-300 shadow-[0_0_14px_rgba(16,185,129,0.45)]"
                          >
                            <CheckCircle2 className="w-4 h-4" />
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>

                    {/* Minimalist OS Lock Status & Revealed User Session */}
                    <div className="max-w-xs min-h-[48px] flex flex-col items-center justify-center gap-1">
                      <h3
                        className={`text-lg sm:text-xl font-bold tracking-tight text-balance transition-colors duration-200 ${
                          scanPhase === 'scanning' ? 'text-white' : 'text-white'
                        }`}
                      >
                        {scanPhase === 'scanning'
                          ? requiredKeyItem.holderName ?? 'Accès autorisé'
                          : 'Terminal verrouillé'}
                      </h3>

                      <AnimatePresence mode="wait">
                        {scanPhase === 'scanning' ? (
                          <motion.p
                            key="status-unlocked"
                            initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 3 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0 }}
                            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                            className="text-xs font-mono text-emerald-300"
                          >
                            {requiredKeyItem.holderRole
                              ? `${requiredKeyItem.holderRole} · Accès autorisé`
                              : 'Accès autorisé'}
                          </motion.p>
                        ) : (
                          <motion.p
                            key="status-locked"
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            exit={{ opacity: 0 }}
                            transition={{ duration: 0.16 }}
                            className={`text-xs sm:text-[13px] transition-colors duration-200 ${
                              isBadgeHovered ? 'text-cyan-200/90' : 'text-slate-400'
                            }`}
                          >
                            Approchez le badge du capteur
                          </motion.p>
                        )}
                      </AnimatePresence>
                    </div>

                    {/* Defensive fallback CTA only when a key item has no physical badge sprite */}
                    {!requiredKeyItem.spriteUrl && (
                      <button
                        ref={scanBtnRef}
                        type="button"
                        disabled={scanPhase === 'scanning'}
                        onClick={handleTriggerKeyScan}
                        className={`${UI_BUTTONS.base} mt-4 h-9.5 px-5 text-[13px] ${
                          scanPhase === 'scanning'
                            ? 'bg-emerald-500/15 border border-emerald-400/45 text-emerald-200 cursor-default active:opacity-100'
                            : UI_BUTTONS.cyan
                        }`}
                      >
                        <KeyRound className="w-4 h-4 shrink-0" />
                        <span>{scanPhase === 'scanning' ? 'Ouverture…' : keyActionLabel}</span>
                      </button>
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
            </div>

            {/* Physical Bezel NFC Sensor LED Bloom (desktop tablet frame right-edge cyan slot) */}
            <AnimatePresence>
              {isGateActive && variant === 'tablet' && style.illustratedBezel && (
                <motion.span
                  key="bezel-nfc-bloom"
                  aria-hidden="true"
                  initial={{ opacity: 0 }}
                  animate={{
                    opacity: scanPhase === 'scanning' ? 1 : isBadgeHovered ? 0.85 : 0.45,
                    scaleY: scanPhase === 'scanning' ? 1.25 : 1,
                  }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.25 }}
                  className={`hidden lg:block pointer-events-none absolute right-[2.1%] top-1/2 -translate-y-1/2 z-20 w-5 h-20 rounded-full blur-md transition-colors duration-300 ${
                    scanPhase === 'scanning'
                      ? 'bg-emerald-400/90'
                      : 'bg-cyan-400/75'
                  }`}
                />
              )}
            </AnimatePresence>

            {/* Layer 3: Physical Diagonal Floating Badge hovering slightly below-right of the cyan bezel NFC reader so the sensor stays visible at rest, then gliding up-left onto it on hover/tap */}
            <AnimatePresence>
              {isGateActive && requiredKeyItem?.spriteUrl && (
                <motion.div
                  key="floating-physical-badge"
                  initial={
                    prefersReducedMotion
                      ? { opacity: 0 }
                      : { opacity: 0, x: 42, y: 14, rotate: 12, scale: 0.96 }
                  }
                  animate={
                    prefersReducedMotion
                      ? { opacity: 1 }
                      : scanPhase === 'scanning'
                      ? { opacity: 1, x: -34, y: -34, rotate: -4, scale: 0.94 }
                      : isBadgeHovered
                      ? { opacity: 1, x: -16, y: -14, rotate: 1, scale: 1.03 }
                      : { opacity: 1, x: 0, y: 0, rotate: 6, scale: 1 }
                  }
                  exit={
                    prefersReducedMotion
                      ? { opacity: 0 }
                      : { opacity: 0, x: 46, y: 8, rotate: 12, scale: 0.96 }
                  }
                  transition={{
                    duration: scanPhase === 'scanning' ? 0.38 : 0.36,
                    ease: [0.16, 1, 0.3, 1],
                  }}
                  className="pointer-events-none absolute z-30 right-2 top-[17%] sm:right-[-2%] sm:top-[58%] sm:-translate-y-1/2 lg:right-[-7%] lg:top-[61%] xl:right-[-8%] xl:top-[61%] w-[88px] sm:w-40 md:w-44 lg:w-56 xl:w-64 aspect-square [perspective:900px]"
                >
                  {/* Natural elevated dark cast shadow projected onto the tablet frame & screen edge */}
                  <div
                    aria-hidden="true"
                    className={`pointer-events-none absolute inset-4 rounded-3xl blur-2xl bg-black/70 transition-all duration-300 ${
                      scanPhase === 'scanning'
                        ? 'translate-x-[-4px] translate-y-[8px] scale-[0.84] opacity-75'
                        : isBadgeHovered
                        ? 'translate-x-[-14px] translate-y-[20px] scale-[0.9] opacity-85'
                        : 'translate-x-[-20px] translate-y-[28px] scale-[0.94] opacity-80'
                    }`}
                  />

                  <motion.button
                    ref={scanBtnRef}
                    type="button"
                    data-testid="station-floating-badge"
                    disabled={scanPhase === 'scanning'}
                    onClick={handleTriggerKeyScan}
                    onMouseEnter={() => setIsBadgeHovered(true)}
                    onMouseLeave={() => setIsBadgeHovered(false)}
                    aria-label={keyActionLabel}
                    title={keyActionLabel}
                    animate={
                      prefersReducedMotion || scanPhase === 'scanning' || isBadgeHovered
                        ? { y: 0, rotateY: scanPhase === 'scanning' ? -3 : -8, rotateX: scanPhase === 'scanning' ? 1 : 3 }
                        : {
                            y: [0, -7, 0],
                            rotateY: [-15, -10, -15],
                            rotateX: [6, 4, 6],
                          }
                    }
                    transition={
                      prefersReducedMotion || scanPhase === 'scanning' || isBadgeHovered
                        ? { duration: 0.25, ease: [0.16, 1, 0.3, 1] }
                        : { duration: 3.6, repeat: Infinity, ease: 'easeInOut' }
                    }
                    className="pointer-events-auto relative w-full h-full flex items-center justify-center rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400/70 disabled:cursor-default cursor-pointer [transform-style:preserve-3d]"
                  >
                    <img
                      src={requiredKeyItem.spriteUrl}
                      alt=""
                      aria-hidden="true"
                      referrerPolicy="no-referrer"
                      draggable={false}
                      className={`w-full h-full object-contain select-none transition-[filter] duration-300 ${
                        scanPhase === 'scanning'
                          ? 'drop-shadow-[-4px_8px_10px_rgba(0,0,0,0.88)]'
                          : isBadgeHovered
                          ? 'drop-shadow-[-12px_18px_16px_rgba(0,0,0,0.85)]'
                          : 'drop-shadow-[-18px_28px_22px_rgba(0,0,0,0.82)]'
                      }`}
                    />
                  </motion.button>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        </div>

        <div aria-hidden="true" className="grow shrink min-h-0 pointer-events-none" />
      </motion.div>
    </StationNaiaDockContext.Provider>
  );
}
