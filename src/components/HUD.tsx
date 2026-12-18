import React, { useState, useEffect, useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import { Clock, Pause, Plus, Star, Heart, Menu, X, Volume2, VolumeX, BookOpen, ChevronDown, Home, ArrowLeft, Maximize2, Minimize2, GraduationCap } from 'lucide-react';
import {
  LEVEL_NAMES,
  TOTAL_PLAYABLE_LEVELS,
  OUTRO_LEVEL,
  formatMissionClock,
  HEART_COST_POINTS,
  SCANNER_COST_POINTS,
  TERM_DISCOVERY_POINTS,
  getActForLevel,
} from '../constants';
import Collapsible from './Collapsible';
import type { CinematicPreviewId } from './TeacherLevelSelect';
import TeacherFloatingPanel from './TeacherFloatingPanel';
import StepProgressSegments from './StepProgressSegments';
import { MissionMapContent, MissionMapDropdown } from './MissionMapPanel';
import { getLevelIcon } from './levelIcons';
import { EASE_OUT_EXPO } from '../utils/motion';
import { UI_SURFACES, getActMaterialTheme } from '../utils/uiTheme';
import { useFullscreen } from '../utils/useFullscreen';
import { BACK_PRIORITY } from '../utils/keyboardShortcuts';
import { useBackShortcut } from '../utils/useBackShortcut';
import { computeViewportClampedTooltip } from '../v2/utils/tooltipPosition';
import { ROOM_CONFIGS, getRoomForLevel } from '../v2/data/roomRegistry';
import type { RoomId } from '../v2/types';
import type { BonusMissionId } from './BonusMissions';

interface HudTooltipProps {
  content: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  contentClassName?: string;
  hideOnMobile?: boolean;
}

function HudTooltip({
  content,
  children,
  className,
  contentClassName,
  hideOnMobile = false,
}: HudTooltipProps) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLDivElement>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState<{
    top: number;
    left: number;
    arrowLeft: number;
    placement: 'bottom' | 'top';
    ready: boolean;
  }>({
    top: 0,
    left: 0,
    arrowLeft: 24,
    placement: 'bottom',
    ready: false,
  });

  useLayoutEffect(() => {
    if (!open) {
      setPos((prev) => (prev.ready ? { ...prev, ready: false } : prev));
      return;
    }

    const update = () => {
      if (hideOnMobile && window.innerWidth < 768) {
        setPos((prev) => (prev.ready ? { ...prev, ready: false } : prev));
        return;
      }
      const triggerEl = triggerRef.current;
      const tooltipEl = tooltipRef.current;
      if (!triggerEl || !tooltipEl) return;

      const next = computeViewportClampedTooltip(
        triggerEl.getBoundingClientRect(),
        {
          width: tooltipEl.offsetWidth || 180,
          height: tooltipEl.offsetHeight || 36,
        },
        { width: window.innerWidth, height: window.innerHeight },
        { preferredPlacement: 'bottom', gap: 10, margin: 12 }
      );
      setPos((prev) =>
        prev.ready &&
        prev.top === next.top &&
        prev.left === next.left &&
        prev.arrowLeft === next.arrowLeft &&
        prev.placement === next.placement
          ? prev
          : { ...next, ready: true }
      );
    };

    update();

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && tooltipRef.current) {
      ro = new ResizeObserver(update);
      ro.observe(tooltipRef.current);
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    };

    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, { passive: true, capture: true });
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update, { capture: true });
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, hideOnMobile]);

  return (
    <div
      ref={triggerRef}
      className={className}
      onPointerEnter={(e) => {
        if (e.pointerType !== 'touch') setOpen(true);
      }}
      onPointerLeave={() => setOpen(false)}
      onFocus={(e) => {
        try {
          if (e.target instanceof HTMLElement && e.target.matches(':focus-visible')) {
            setOpen(true);
          }
        } catch {
          setOpen(true);
        }
      }}
      onBlur={() => setOpen(false)}
    >
      {children}
      {open &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={tooltipRef}
            role="tooltip"
            style={{
              position: 'fixed',
              top: pos.top,
              left: pos.left,
              zIndex: 110,
              opacity: pos.ready ? 1 : 0,
            }}
            className={`pointer-events-none w-max max-w-[min(24rem,calc(100vw-1.5rem))] ${UI_SURFACES.tooltip} text-xs text-slate-200 px-2.5 py-1.5 rounded-lg font-sans not-italic font-normal tracking-normal transition-opacity duration-150 ${contentClassName ?? ''}`}
          >
            {content}
            {pos.placement === 'bottom' ? (
              <>
                <div
                  style={{ left: `${pos.arrowLeft}px` }}
                  className="hidden md:block absolute bottom-full -translate-x-1/2 border-4 border-transparent border-b-white/[0.14]"
                />
                <div
                  style={{ left: `${pos.arrowLeft}px` }}
                  className="hidden md:block absolute bottom-[calc(100%-1px)] -translate-x-1/2 border-4 border-transparent border-b-[#0e121a]"
                />
              </>
            ) : (
              <>
                <div
                  style={{ left: `${pos.arrowLeft}px` }}
                  className="hidden md:block absolute top-full -translate-x-1/2 border-4 border-transparent border-t-white/[0.14]"
                />
                <div
                  style={{ left: `${pos.arrowLeft}px` }}
                  className="hidden md:block absolute top-[calc(100%-1px)] -translate-x-1/2 border-4 border-transparent border-t-[#0e121a]"
                />
              </>
            )}
          </div>,
          document.body
        )}
    </div>
  );
}

interface HUDProps {
  level: number;
  elapsedSeconds: number;
  lives: number;
  bonusShields?: number;
  unlockedSecrets?: BonusMissionId[];
  completedBonus?: BonusMissionId[];
  score: number;
  isDevMode: boolean;
  devAnswers?: Record<number, string> | null;
  isMuted: boolean;
  discoveredCount: number;
  totalTerms: number;
  setShowGlossary: (show: boolean) => void;
  setLevel: (level: number) => void;
  onPreloadLevel?: (targetLevel: number) => void;
  onPreviewInterlude?: (cinematicId: CinematicPreviewId) => void;
  prevLevelDev: () => void;
  skipLevelDev: () => void;
  teacherNextLabel?: string;
  teacherNextAriaLabel?: string;
  buyHeart: () => void;
  onGoHome: () => void;
  onToggleMute: () => void;
  setIsDevMode?: (dev: boolean) => void;
  onOpenTeacherKit?: () => void;
  hideHeader?: boolean;
  showSplashFullscreen?: boolean;
  immersiveRoom?: boolean;
  roomLabel?: string;
  roomProgressPct?: number;
  completedCountOverride?: number;
  visitingRoom?: RoomId | null;
  onVisitRoom?: (roomId: RoomId) => void;
  onExitVisitMode?: () => void;
}

export default function HUD({
  level, elapsedSeconds, lives, bonusShields = 0, unlockedSecrets = [], completedBonus = [], score, isDevMode, devAnswers, isMuted,
  discoveredCount, totalTerms,
  setShowGlossary, setLevel, onPreloadLevel, onPreviewInterlude, prevLevelDev, skipLevelDev, teacherNextLabel, teacherNextAriaLabel, buyHeart, onGoHome, onToggleMute, setIsDevMode, onOpenTeacherKit, hideHeader = false, showSplashFullscreen = false, immersiveRoom = false, roomLabel, completedCountOverride, visitingRoom = null, onVisitRoom, onExitVisitMode
}: HUDProps) {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isMissionMapOpen, setIsMissionMapOpen] = useState(false);
  const [glossaryPlusOnes, setGlossaryPlusOnes] = useState<number[]>([]);
  const { isFullscreen, canFullscreen, toggleFullscreen } = useFullscreen();
  const missionMapRef = useRef<HTMLDivElement>(null);
  
  const [scoreDiffs, setScoreDiffs] = useState<{id: number, diff: number}[]>([]);
  const [bonusHeartPulse, setBonusHeartPulse] = useState<{
    id: number;
    kind: 'gain' | 'absorb';
  } | null>(null);
  const prevScoreRef = useRef(score);
  const prevBonusShieldsRef = useRef(bonusShields);
  const badgeIdRef = useRef(0);
  const badgeTimersRef = useRef<Set<ReturnType<typeof setTimeout>>>(new Set());

  useEffect(() => {
    const timers = badgeTimersRef.current;
    return () => {
      for (const timer of timers) {
        clearTimeout(timer);
      }
      timers.clear();
    };
  }, []);

  useEffect(() => {
    const prev = prevBonusShieldsRef.current;
    if (bonusShields !== prev) {
      const kind: 'gain' | 'absorb' = bonusShields > prev ? 'gain' : 'absorb';
      prevBonusShieldsRef.current = bonusShields;
      const pulseId = ++badgeIdRef.current;
      setBonusHeartPulse({ id: pulseId, kind });
      const timer = setTimeout(() => {
        badgeTimersRef.current.delete(timer);
        setBonusHeartPulse((current) => (current?.id === pulseId ? null : current));
      }, 780);
      badgeTimersRef.current.add(timer);
    }
  }, [bonusShields]);

  useEffect(() => {
    setIsMissionMapOpen(false);
  }, [level, visitingRoom]);

  useEffect(() => {
    if (!isMissionMapOpen) return;
    const handleOutside = (e: PointerEvent) => {
      if (missionMapRef.current && !missionMapRef.current.contains(e.target as Node)) {
        setIsMissionMapOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsMissionMapOpen(false);
      }
    };
    document.addEventListener('pointerdown', handleOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('pointerdown', handleOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [isMissionMapOpen]);

  useBackShortcut(
    () => setIsMissionMapOpen(false),
    isMissionMapOpen,
    BACK_PRIORITY.POPOVER
  );

  useEffect(() => {
    if (score !== prevScoreRef.current) {
      const diff = score - prevScoreRef.current;
      if (diff !== 0) {
        const id = ++badgeIdRef.current;
        setScoreDiffs(prev => [...prev, { id, diff }]);
        const timer = setTimeout(() => {
          badgeTimersRef.current.delete(timer);
          setScoreDiffs(prev => prev.filter(item => item.id !== id));
        }, 1500);
        badgeTimersRef.current.add(timer);
      }
      prevScoreRef.current = score;
    }
  }, [score]);

  useEffect(() => {
    const handleGlossaryPlusOne = () => {
      const id = ++badgeIdRef.current;
      setGlossaryPlusOnes(prev => [...prev, id]);
      const timer = setTimeout(() => {
        badgeTimersRef.current.delete(timer);
        setGlossaryPlusOnes(prev => prev.filter(p => p !== id));
      }, 2000);
      badgeTimersRef.current.add(timer);
    };
    window.addEventListener('glossaryPlusOne', handleGlossaryPlusOne);
    return () => window.removeEventListener('glossaryPlusOne', handleGlossaryPlusOne);
  }, []);

  const formattedClock = formatMissionClock(elapsedSeconds);

  const completedCount =
    completedCountOverride ?? Math.max(0, Math.min(TOTAL_PLAYABLE_LEVELS, level - 1));
  const isInnovationLab = level === TOTAL_PLAYABLE_LEVELS;
  const isTimerPaused = isInnovationLab || visitingRoom !== null;
  const currentAct = getActForLevel(level);
  const currentRoom = getRoomForLevel(level);
  const displayedRoom = visitingRoom ? ROOM_CONFIGS[visitingRoom] : currentRoom;
  const LevelIcon = getLevelIcon(level);

  const isActiveMissionHud = level > 0 && level <= TOTAL_PLAYABLE_LEVELS && lives > 0;
  const actMaterialTheme = getActMaterialTheme(displayedRoom?.actId ?? currentAct?.id);
  const floatingClusterClass = `bd-hud-plate border ${actMaterialTheme.hudBorderClass}`;

  const sharedMissionMapProps = {
    level,
    completedCount,
    unlockedSecrets,
    completedBonus,
    currentRoom,
    visitingRoom,
    isDevMode,
    onVisitRoom,
    onExitVisitMode,
  };

  return (
    <>
    {hideHeader && showSplashFullscreen && canFullscreen && (
      <div className="fixed top-2.5 right-3 md:top-3 md:right-5 z-50 pointer-events-auto">
        <HudTooltip
          content={isFullscreen ? "Quitter le plein écran" : "Mode plein écran"}
          hideOnMobile
          contentClassName="px-2"
        >
          <button
            type="button"
            onClick={toggleFullscreen}
            className="flex items-center justify-center w-8 h-8 rounded-full text-slate-300/75 hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer drop-shadow-[0_1px_8px_rgba(0,0,0,0.85)]"
            aria-label={isFullscreen ? "Quitter le plein écran" : "Passer en plein écran"}
            aria-pressed={isFullscreen}
          >
            {isFullscreen ? (
              <Minimize2 className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5 shrink-0" />
            )}
          </button>
        </HudTooltip>
      </div>
    )}
    {!hideHeader && (
    <header className={`fixed top-0 left-0 right-0 z-50 ${
      level === 0
        ? 'px-3 py-2.5 md:px-5 md:py-3 bg-transparent pointer-events-none'
        : immersiveRoom
        ? 'px-3 py-2.5 md:px-5 md:py-3 bg-transparent pointer-events-none'
        : 'px-3 py-2.5 md:px-5 md:py-3 bg-[#0c1017]/90 backdrop-blur-md border-b border-white/[0.08] shadow-[0_8px_24px_rgba(0,0,0,0.4)]'
    }`}>

      <div className={`w-full relative z-[70] ${
        isActiveMissionHud
          ? 'flex flex-wrap justify-between items-center gap-2 lg:gap-3 xl:grid xl:grid-cols-[1fr_auto_1fr]'
          : 'flex flex-wrap justify-between items-center gap-2 lg:gap-3'
      }`}>
        
        {/* Left: Minimalist Floating Mission & Room Context Cluster */}
        <div className={`${isActiveMissionHud && !isDevMode ? 'hidden sm:flex' : 'flex'} items-center gap-2 min-w-0 max-w-full xl:justify-self-start pointer-events-auto`}>
          {level > 0 && isActiveMissionHud && immersiveRoom && displayedRoom ? (
            <div ref={missionMapRef} className="relative flex items-center gap-2 min-w-0">
              <div className={`flex items-center h-8 rounded-full ${floatingClusterClass} min-w-0`}>
                <HudTooltip
                  content="Retour à l'accueil"
                  hideOnMobile
                  className="flex items-center h-full shrink-0"
                  contentClassName="text-center px-2"
                >
                  <button
                    type="button"
                    className="flex items-center justify-center w-8 h-full rounded-l-full text-slate-200/85 hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer shrink-0"
                    onClick={onGoHome}
                    aria-label="Retour à l'accueil"
                  >
                    <Home className="w-3.5 h-3.5 shrink-0" />
                  </button>
                </HudTooltip>

                <span className="hidden md:block w-px h-3.5 bg-white/[0.10] shrink-0" aria-hidden="true" />

                <button
                  type="button"
                  onClick={() => setIsMissionMapOpen((prev) => !prev)}
                  aria-expanded={isMissionMapOpen}
                  aria-label="Ouvrir la Carte de Mission par Acte"
                  title={
                    visitingRoom
                      ? `${displayedRoom.hudLabel} (visite) — Ouvrir la carte de mission`
                      : `Niveau ${level}/${TOTAL_PLAYABLE_LEVELS} · ${LEVEL_NAMES[level] ?? ''} — Ouvrir la carte de mission`
                  }
                  className="hidden md:flex items-center gap-2.5 h-full pl-3 pr-3.5 rounded-r-full hover:bg-white/[0.06] transition-colors cursor-pointer min-w-0"
                >
                  <span className="font-display font-bold text-sm text-[#f4ede0] tracking-[0.025em] truncate max-w-[230px] lg:max-w-[280px]">
                    {visitingRoom ? displayedRoom.hudLabel : roomLabel ?? displayedRoom.hudLabel}
                  </span>

                  <StepProgressSegments
                    startLevel={displayedRoom.startLevel}
                    endLevel={displayedRoom.endLevel}
                    completedCount={completedCount}
                    activeLevel={level}
                    forceAllDone={visitingRoom !== null}
                    variant="compact"
                  />

                  <ChevronDown
                    className={`w-3.5 h-3.5 text-slate-400 shrink-0 transition-transform duration-150 ${
                      isMissionMapOpen ? 'rotate-180 text-white' : ''
                    }`}
                  />
                </button>
              </div>

              {visitingRoom !== null && onExitVisitMode && (
                <button
                  type="button"
                  onClick={onExitVisitMode}
                  aria-label={`Reprendre la mission (Niveau ${level})`}
                  className="hidden md:inline-flex items-center gap-1.5 h-8 px-3 rounded-full bg-cyan-500/20 hover:bg-cyan-500/30 backdrop-blur-xl border border-cyan-400/45 text-cyan-100 text-[11px] font-mono font-semibold transition-colors shrink-0 whitespace-nowrap cursor-pointer shadow-lg"
                >
                  <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
                  <span>Reprendre · N{level}</span>
                </button>
              )}

              {/* Mission Map Dropdown */}
              <MissionMapDropdown
                isOpen={isMissionMapOpen}
                onClose={() => setIsMissionMapOpen(false)}
                {...sharedMissionMapProps}
              />
            </div>
          ) : (
            <>
              {level === 0 && (
                <HudTooltip
                  content="Retour à l'accueil"
                  hideOnMobile
                  className="flex items-center shrink-0"
                  contentClassName="text-center px-2"
                >
                  <button
                    type="button"
                    onClick={onGoHome}
                    aria-label="Retour à l'accueil"
                    className="flex items-center justify-center w-8 h-8 rounded-full text-slate-200/80 hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer drop-shadow-[0_1px_8px_rgba(0,0,0,0.85)] shrink-0"
                  >
                    <Home className="w-3.5 h-3.5 shrink-0" />
                  </button>
                </HudTooltip>
              )}

              {level > 0 && (
                isActiveMissionHud ? (
                  <HudTooltip
                    content="Retour à l'accueil"
                    hideOnMobile
                    className="hidden sm:flex items-center shrink-0"
                    contentClassName="text-center px-2"
                  >
                    <button
                      type="button"
                      className="flex items-center justify-center w-8 h-8 rounded-xl bg-slate-950/65 hover:bg-white/[0.09] backdrop-blur-md border border-white/10 hover:border-white/20 text-slate-300 hover:text-white transition-colors shadow-lg cursor-pointer relative shrink-0"
                      onClick={onGoHome}
                      aria-label="Retour à l'accueil"
                    >
                      <Home className="w-3.5 h-3.5 shrink-0" />
                    </button>
                  </HudTooltip>
                ) : (
                  <HudTooltip
                    content="Retour à l'accueil"
                    className="flex items-center shrink-0"
                    contentClassName="text-[10px] md:text-xs text-center px-2"
                  >
                    <button
                      type="button"
                      className="flex items-center gap-2 group/logo cursor-pointer relative bg-transparent border-0 p-0 rounded shrink-0"
                      onClick={onGoHome}
                      aria-label="Retour à l'accueil"
                    >
                      <span className="font-bold tracking-[0.16em] uppercase text-xs lg:text-[13px] text-slate-100/90 group-hover/logo:text-white transition-colors whitespace-nowrap inline">
                        <span className="text-cyan-400/90">PROTOCOLE </span>HYDRA
                      </span>
                    </button>
                  </HudTooltip>
                )
              )}

              {level > 0 && level < OUTRO_LEVEL && displayedRoom && (
                <div ref={missionMapRef} className="hidden md:flex items-center gap-2 min-w-0 relative">
                  <span className="w-px h-3.5 bg-white/15 shrink-0" aria-hidden="true" />
                  <button
                    type="button"
                    onClick={() => setIsMissionMapOpen((prev) => !prev)}
                    aria-expanded={isMissionMapOpen}
                    aria-label="Ouvrir la Carte de Mission par Acte"
                    className="flex items-center gap-2.5 h-8 px-2 -mx-1 rounded-lg hover:bg-white/[0.05] transition-colors cursor-pointer min-w-0"
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <LevelIcon
                        className={`w-3.5 h-3.5 shrink-0 ${
                          currentAct?.id === 4 || level === TOTAL_PLAYABLE_LEVELS ? 'text-emerald-300/90' : 'text-cyan-300/90'
                        }`}
                        aria-hidden="true"
                      />
                      <span className="text-xs font-mono text-cyan-300/90 shrink-0">
                        {displayedRoom.hudLabel}
                      </span>
                      <span className="text-slate-600 text-xs shrink-0" aria-hidden="true">·</span>
                      <span className="font-sans font-semibold text-[13px] lg:text-sm text-slate-100 tracking-tight truncate max-w-[190px] lg:max-w-[260px]">
                        {LEVEL_NAMES[level] || 'Laboratoire'}
                      </span>
                    </span>
                    <ChevronDown
                      className={`w-3.5 h-3.5 text-slate-400 shrink-0 transition-transform duration-150 ${
                        isMissionMapOpen ? 'rotate-180 text-white' : ''
                      }`}
                    />
                  </button>

                  <MissionMapDropdown
                    isOpen={isMissionMapOpen}
                    onClose={() => setIsMissionMapOpen(false)}
                    {...sharedMissionMapProps}
                  />
                </div>
              )}
            </>
          )}

          {isDevMode && (
            <HudTooltip
              content="Désactiver le mode enseignant"
              className="relative cursor-pointer flex items-center"
              contentClassName="text-[10px] md:text-xs text-center"
            >
              <button
                type="button"
                className={
                  level === 0
                    ? 'inline-flex items-center gap-1.5 h-8 px-2.5 rounded-full text-xs font-medium text-indigo-200/80 hover:text-rose-200 hover:bg-white/[0.08] transition-colors cursor-pointer whitespace-nowrap drop-shadow-[0_1px_8px_rgba(0,0,0,0.85)]'
                    : `inline-flex items-center gap-1.5 h-8 px-3 rounded-full text-xs font-medium text-indigo-200/95 hover:text-rose-200 hover:border-rose-400/35 transition-colors cursor-pointer whitespace-nowrap ${floatingClusterClass}`
                }
                onClick={(e) => {
                  e.stopPropagation();
                  if (setIsDevMode) setIsDevMode(false);
                }}
              >
                <GraduationCap className="w-3.5 h-3.5 text-indigo-300 shrink-0" aria-hidden="true" />
                <span>Prof</span>
              </button>
            </HudTooltip>
          )}
        </div>
        {/* Center: Minimalist Floating Vitals, Clock & Score Cluster */}
        {isActiveMissionHud && (
          <div className="flex items-center justify-center gap-1.5 sm:gap-2 mx-auto sm:mx-0 xl:justify-self-center pointer-events-auto">
            <div className={`flex items-center gap-2 sm:gap-3 h-8 px-3.5 rounded-full ${floatingClusterClass}`}>
              {/* Lives */}
              <div className="flex items-center gap-1" aria-label={`${lives} vie${lives > 1 ? 's' : ''} restante${lives > 1 ? 's' : ''}`}>
                {[...Array(3)].map((_, i) => (
                  <div key={i} className="relative w-3.5 h-3.5 md:w-4 md:h-4 flex items-center justify-center">
                    <motion.div
                      initial={{ scale: 1 }}
                      animate={lives === 1 && !isInnovationLab && i < lives ? {
                        scale: [1, 1.2, 1],
                        opacity: 1
                      } : {
                        scale: i < lives ? 1 : 0.65,
                        opacity: i < lives ? 1 : 0.25,
                      }}
                      transition={lives === 1 && !isInnovationLab && i < lives ? {
                        duration: 0.8,
                        repeat: Infinity,
                        ease: "easeInOut"
                      } : { 
                        duration: 0.3,
                        repeat: 0,
                        ease: "easeInOut"
                      }}
                    >
                      <Heart className={`w-full h-full ${i < lives ? 'text-rose-400 fill-rose-400' : 'text-slate-600'}`} />
                    </motion.div>
                  </div>
                ))}
                <AnimatePresence initial={false}>
                  {bonusShields > 0 && (
                    <HudTooltip
                      content={
                        <div className="text-center">
                          <span className="font-semibold text-amber-300">
                            Cœur bonus {bonusShields > 1 ? `(×${bonusShields})` : ''}
                          </span>
                          <br />
                          <span>Encaisse la prochaine erreur avant vos 3 cœurs</span>
                        </div>
                      }
                      className="relative flex items-center gap-1"
                      contentClassName="px-2.5 py-1.5"
                    >
                      <div
                        data-testid="hud-bonus-hearts"
                        aria-label={`${bonusShields} cœur${bonusShields > 1 ? 's' : ''} bonus actif${bonusShields > 1 ? 's' : ''}`}
                        className="flex items-center gap-1 cursor-help"
                      >
                        {Array.from({ length: bonusShields }).map((_, idx) => {
                          const isNewestGain =
                            bonusHeartPulse?.kind === 'gain' && idx === bonusShields - 1;
                          return (
                            <motion.div
                              key={`bonus-heart-${idx}`}
                              initial={{ scale: 0.35, opacity: 0 }}
                              animate={
                                isNewestGain
                                  ? { scale: [0.55, 1.38, 1], opacity: 1 }
                                  : { scale: 1, opacity: 1 }
                              }
                              exit={{ scale: 0.3, opacity: 0 }}
                              transition={{
                                duration: isNewestGain ? 0.52 : 0.25,
                                ease: EASE_OUT_EXPO,
                              }}
                              className="relative w-3.5 h-3.5 md:w-4 md:h-4 flex items-center justify-center"
                            >
                              {isNewestGain && (
                                <motion.span
                                  key={`gain-ring-${bonusHeartPulse.id}`}
                                  aria-hidden="true"
                                  initial={{ scale: 0.65, opacity: 0.9 }}
                                  animate={{ scale: 2.35, opacity: 0 }}
                                  transition={{ duration: 0.68, ease: EASE_OUT_EXPO }}
                                  className="pointer-events-none absolute inset-0 rounded-full border border-amber-300/90"
                                />
                              )}
                              <Heart className="w-full h-full text-amber-300 fill-amber-300 drop-shadow-[0_0_8px_rgba(251,191,36,0.55)]" />
                            </motion.div>
                          );
                        })}
                      </div>
                    </HudTooltip>
                  )}
                </AnimatePresence>
                <AnimatePresence>
                  {bonusHeartPulse?.kind === 'absorb' && (
                    <motion.span
                      key={`absorb-burst-${bonusHeartPulse.id}`}
                      aria-hidden="true"
                      initial={{ scale: 0.6, opacity: 0.95 }}
                      animate={{ scale: 2.5, opacity: 0 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.62, ease: EASE_OUT_EXPO }}
                      className="pointer-events-none relative w-3.5 h-3.5 md:w-4 md:h-4 -ml-1 rounded-full border-2 border-amber-300 shadow-[0_0_12px_rgba(251,191,36,0.75)]"
                    />
                  )}
                </AnimatePresence>
                {lives < 3 && !isInnovationLab && (
                  <HudTooltip
                    content={
                      <div className="flex items-center gap-1.5 justify-center">
                        <span>Acheter une vie :</span>
                        <span className={score >= HEART_COST_POINTS ? "text-amber-300 font-bold" : "text-rose-400 font-bold"}>{HEART_COST_POINTS} pts</span>
                      </div>
                    }
                    className="relative ml-0.5 flex items-center"
                    contentClassName="px-2"
                  >
                    <button 
                      onClick={buyHeart}
                      disabled={score < HEART_COST_POINTS}
                      className={`inline-flex items-center justify-center gap-0.5 h-6 px-1.5 rounded-full transition-colors ${
                        score >= HEART_COST_POINTS 
                          ? 'bg-rose-500/15 text-rose-200 border border-rose-400/35 hover:bg-rose-500/25 cursor-pointer' 
                          : 'bg-white/[0.04] text-slate-500 border border-white/[0.08] cursor-not-allowed'
                      }`}
                      aria-label={`Acheter une vie (${HEART_COST_POINTS} pts)`}
                    >
                      <Plus className="w-2.5 h-2.5 stroke-[2.5]" />
                      <span className="hidden sm:inline text-[10px] font-mono font-semibold tabular-nums">{HEART_COST_POINTS}</span>
                    </button>
                  </HudTooltip>
                )}
              </div>

              <span className="w-px h-3.5 bg-white/12" aria-hidden="true" />

              {/* Indicative Timer */}
              <HudTooltip
                content={
                  isInnovationLab ? (
                    <>
                      Chrono en pause :<br />Prenez le temps de concevoir votre brevet
                    </>
                  ) : (
                    <>
                      Chrono indicatif (N1 à N12, sans pénalité) :<br />Pause auto hors onglet et au Niveau 13
                    </>
                  )
                }
                className="relative flex items-center"
                contentClassName="text-center"
              >
                <div
                  className={`flex items-center gap-1.5 transition-colors duration-300 cursor-help ${
                    isTimerPaused
                      ? 'text-cyan-300'
                      : 'text-slate-100'
                  }`}
                  aria-label={
                    isTimerPaused
                      ? `Chrono en pause : ${formattedClock}`
                      : `Chrono de mission : ${formattedClock}`
                  }
                >
                  {isTimerPaused ? (
                    <Pause className="w-3.5 h-3.5 text-cyan-300" />
                  ) : (
                    <Clock className="w-3.5 h-3.5 text-cyan-300/85" />
                  )}
                  <span className="font-semibold font-mono text-xs md:text-[13px] tabular-nums">{formattedClock}</span>
                  {isTimerPaused ? (
                    <span className="hidden sm:inline text-[10px] font-mono font-semibold uppercase tracking-wider text-cyan-300/85">
                      Pause
                    </span>
                  ) : null}
                </div>
              </HudTooltip>

              <span className="w-px h-3.5 bg-white/12" aria-hidden="true" />

              {/* Score */}
              <HudTooltip
                content={
                  <div className="flex flex-col gap-1 text-center md:text-left">
                    <span className="font-bold text-amber-300">Score de Mission</span>
                    <span>Gains : énigmes et glossaire (+{TERM_DISCOVERY_POINTS} pts/terme).</span>
                    <span>Dépenses : Sonde (-{SCANNER_COST_POINTS} pts) et vie (+1 cœur : -{HEART_COST_POINTS} pts).</span>
                    <span className="text-[10px] text-slate-400 border-t border-slate-800 mt-1 pt-1 italic whitespace-normal md:whitespace-nowrap">Économiser vos points maximise votre rang final.</span>
                  </div>
                }
                className="relative flex items-center"
                contentClassName="px-3 py-2"
              >
                <div
                  className="flex items-center gap-1 cursor-help relative"
                  aria-label={`Score : ${score}`}
                >
                  <Star className="w-3.5 h-3.5 fill-amber-300/90 text-amber-300/90" />
                  <motion.span
                    key={score}
                    initial={{ scale: 1.18, color: score < prevScoreRef.current ? '#fb7185' : '#6ee7b7' }}
                    animate={{ scale: 1, color: '#f8fafc' }}
                    transition={{ duration: 0.28 }}
                    className="font-semibold font-mono text-white text-xs md:text-[13px] tabular-nums inline-block"
                  >
                    {score}
                  </motion.span>
                  
                  <AnimatePresence>
                    {scoreDiffs.map(item => (
                      <motion.div
                        key={item.id}
                        initial={{ opacity: 0, y: 0, scale: 0.5, x: '-50%' }}
                        animate={{ opacity: 1, y: item.diff > 0 ? -25 : 25, scale: 1.15, x: '-50%' }}
                        exit={{ opacity: 0, y: item.diff > 0 ? -35 : 35, scale: 0.85, x: '-50%' }}
                        transition={{ duration: 1, ease: "easeOut" }}
                        className={`absolute left-1/2 font-bold font-mono text-sm drop-shadow-[0_2px_8px_rgba(0,0,0,0.85)] pointer-events-none z-[60] ${item.diff > 0 ? 'text-emerald-300' : 'text-rose-400'}`}
                      >
                        {item.diff > 0 ? `+${item.diff}` : item.diff}
                      </motion.div>
                    ))}
                  </AnimatePresence>
                </div>
              </HudTooltip>
            </div>

            {/* Mobile Level Readout (shown from sm to md; on < sm it's inside the mobile menu to avoid overflow) */}
            <div
              className={`hidden sm:flex md:hidden items-center gap-1 px-3 h-8 rounded-full text-[11px] font-mono font-semibold text-slate-200 tabular-nums ${floatingClusterClass}`}
              aria-label={`Niveau ${level} sur ${TOTAL_PLAYABLE_LEVELS}`}
            >
              <span>{level}/{TOTAL_PLAYABLE_LEVELS}</span>
            </div>

            {/* Mobile Mute & Menu Unified Strip */}
            <div className={`md:hidden flex items-center h-8 rounded-full ${floatingClusterClass}`}>
              <button
                type="button"
                onClick={onToggleMute}
                className={`w-8 h-full flex items-center justify-center rounded-l-full transition-colors ${
                  isMuted
                    ? 'bg-rose-950/55 text-rose-300'
                    : 'text-slate-300 hover:text-white hover:bg-white/[0.07]'
                }`}
                aria-label={isMuted ? "Activer le son" : "Couper le son"}
              >
                {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
              <span className="w-px h-3.5 bg-white/[0.10]" aria-hidden="true" />
              <button 
                type="button"
                className="text-slate-200 w-8 h-full flex items-center justify-center rounded-r-full hover:bg-white/[0.07] transition-colors"
                onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
                aria-expanded={isMobileMenuOpen}
                aria-label="Menu"
              >
                <AnimatePresence mode="wait" initial={false}>
                  {isMobileMenuOpen ? (
                    <motion.span
                      key="menu-close"
                      initial={{ opacity: 0, rotate: -90, scale: 0.8 }}
                      animate={{ opacity: 1, rotate: 0, scale: 1, transition: { duration: 0.16, ease: EASE_OUT_EXPO } }}
                      exit={{ opacity: 0, rotate: 90, scale: 0.8, transition: { duration: 0.12 } }}
                      className="inline-flex"
                    >
                      <X className="w-4 h-4" />
                    </motion.span>
                  ) : (
                    <motion.span
                      key="menu-open"
                      initial={{ opacity: 0, rotate: 90, scale: 0.8 }}
                      animate={{ opacity: 1, rotate: 0, scale: 1, transition: { duration: 0.16, ease: EASE_OUT_EXPO } }}
                      exit={{ opacity: 0, rotate: -90, scale: 0.8, transition: { duration: 0.12 } }}
                      className="inline-flex"
                    >
                      <Menu className="w-4 h-4" />
                    </motion.span>
                  )}
                </AnimatePresence>
              </button>
            </div>
          </div>
        )}

        {/* Right: Minimalist Floating Utility Cluster */}
        <div className={`${isActiveMissionHud ? 'hidden md:flex' : 'flex'} items-center gap-1.5 lg:gap-2 xl:justify-self-end pointer-events-auto`}>
          {isActiveMissionHud && immersiveRoom ? (
            <div className={`flex items-center h-8 rounded-full ${floatingClusterClass}`}>
              <HudTooltip
                content="Ouvrir le glossaire"
                className="relative flex items-center h-full"
                contentClassName="px-2"
              >
                <button 
                  type="button"
                  onClick={() => { setShowGlossary(true); }}
                  className="relative flex items-center gap-1.5 h-full pl-3.5 pr-3 rounded-l-full text-slate-200 hover:text-white hover:bg-white/[0.08] text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
                  aria-label={`Ouvrir le glossaire (${discoveredCount} sur ${totalTerms} termes découverts)`}
                >
                  <BookOpen className="w-3.5 h-3.5 text-emerald-300/90 shrink-0" />
                  <span className="hidden lg:inline">Glossaire</span>
                  <span className="font-mono text-[11px] tabular-nums text-slate-400">
                    {discoveredCount}/{totalTerms}
                  </span>
                  <GlossaryPlusOnePopups ids={glossaryPlusOnes} />
                </button>
              </HudTooltip>

              <span className="w-px h-3.5 bg-white/[0.10] shrink-0" aria-hidden="true" />

              <HudTooltip
                content={isMuted ? "Activer le son" : "Couper le son"}
                hideOnMobile
                className="relative flex items-center h-full"
                contentClassName="px-2"
              >
                <button
                  type="button"
                  onClick={onToggleMute}
                  className={`flex items-center justify-center w-8 h-full transition-colors cursor-pointer ${
                    canFullscreen ? '' : 'rounded-r-full'
                  } ${
                    isMuted
                      ? 'bg-rose-950/55 text-rose-300 hover:bg-rose-900/55'
                      : 'text-slate-300 hover:text-white hover:bg-white/[0.08]'
                  }`}
                  aria-label={isMuted ? "Activer le son" : "Couper le son"}
                >
                  {isMuted ? <VolumeX className="w-4 h-4 shrink-0" /> : <Volume2 className="w-4 h-4 shrink-0" />}
                </button>
              </HudTooltip>

              {canFullscreen && (
                <>
                  <span className="w-px h-3.5 bg-white/[0.10] shrink-0" aria-hidden="true" />
                  <HudTooltip
                    content={isFullscreen ? "Quitter le plein écran" : "Mode plein écran"}
                    hideOnMobile
                    className="relative flex items-center h-full"
                    contentClassName="px-2"
                  >
                    <button
                      type="button"
                      onClick={toggleFullscreen}
                      className="flex items-center justify-center w-8 h-full rounded-r-full text-slate-300 hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer"
                      aria-label={isFullscreen ? "Quitter le plein écran" : "Passer en plein écran"}
                      aria-pressed={isFullscreen}
                    >
                      {isFullscreen ? (
                        <Minimize2 className="w-3.5 h-3.5 shrink-0" />
                      ) : (
                        <Maximize2 className="w-3.5 h-3.5 shrink-0" />
                      )}
                    </button>
                  </HudTooltip>
                </>
              )}
            </div>
          ) : (
            <>
              {level > 0 && level <= OUTRO_LEVEL && (
                <div className={level === OUTRO_LEVEL ? 'flex items-center' : 'hidden md:flex items-center gap-1.5 lg:gap-2'}>
                  <HudTooltip
                    content="Ouvrir le glossaire"
                    hideOnMobile={level === OUTRO_LEVEL}
                    className="relative flex items-center"
                    contentClassName="px-2"
                  >
                    <button
                      type="button"
                      onClick={() => setShowGlossary(true)}
                      className={`relative flex items-center gap-1.5 h-8 px-3 rounded-xl text-xs font-medium shadow-lg ${UI_SURFACES.subtleButton}`}
                      aria-label={`Ouvrir le glossaire (${discoveredCount} sur ${totalTerms} termes découverts)`}
                    >
                      <BookOpen className="w-3.5 h-3.5 text-emerald-300/85 shrink-0" />
                      <span className={level === OUTRO_LEVEL ? 'hidden sm:inline' : 'hidden lg:inline'}>Glossaire</span>
                      <span className="font-mono text-[11px] tabular-nums text-slate-400">
                        {discoveredCount}/{totalTerms}
                      </span>
                      {level < OUTRO_LEVEL && <GlossaryPlusOnePopups ids={glossaryPlusOnes} />}
                    </button>
                  </HudTooltip>
                </div>
              )}

              {/* Mute Toggle (Always visible on desktop, and visible on mobile when outside active levels) */}
              <motion.div
                initial={level === 0 ? { opacity: 0, y: -8 } : false}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, delay: level === 0 ? 0.36 : 0, ease: EASE_OUT_EXPO }}
                className={`relative ${(level > 0 && level < OUTRO_LEVEL && lives > 0) ? 'hidden md:block' : 'block'}`}
              >
                <HudTooltip
                  content={isMuted ? "Activer le son" : "Couper le son"}
                  hideOnMobile
                  contentClassName="px-2"
                >
                  <button
                    type="button"
                    onClick={onToggleMute}
                    className={
                      level === 0
                        ? `flex items-center justify-center gap-1.5 h-8 px-2.5 rounded-full transition-colors cursor-pointer drop-shadow-[0_1px_8px_rgba(0,0,0,0.85)] ${
                            isMuted
                              ? 'text-rose-300/90 hover:text-rose-200 bg-rose-950/35 hover:bg-rose-950/55'
                              : 'text-slate-200/80 hover:text-white hover:bg-white/[0.08]'
                          }`
                        : `flex items-center justify-center gap-1.5 h-8 w-8 rounded-lg border transition-colors cursor-pointer ${
                            isMuted
                              ? 'bg-rose-950/85 border-rose-400/35 text-rose-200 hover:bg-rose-900/85'
                              : 'bd-hud-plate border-white/[0.08] text-slate-200 hover:text-white hover:bg-white/[0.10] hover:border-white/[0.16]'
                          }`
                    }
                    aria-label={isMuted ? "Activer le son" : "Couper le son"}
                  >
                    {isMuted ? <VolumeX className="w-3.5 h-3.5 shrink-0" /> : <Volume2 className="w-3.5 h-3.5 shrink-0" />}
                    {level === 0 && (
                      <span className="text-xs font-medium">
                        {isMuted ? 'Muet' : 'Son'}
                      </span>
                    )}
                  </button>
                </HudTooltip>
              </motion.div>

              {canFullscreen && (
                <motion.div
                  initial={level === 0 ? { opacity: 0, y: -8 } : false}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.45, delay: level === 0 ? 0.4 : 0, ease: EASE_OUT_EXPO }}
                  className={`relative ${(level > 0 && level < OUTRO_LEVEL && lives > 0) ? 'hidden md:block' : 'block'}`}
                >
                  <HudTooltip
                    content={isFullscreen ? "Quitter le plein écran" : "Mode plein écran"}
                    hideOnMobile
                    contentClassName="px-2"
                  >
                    <button
                      type="button"
                      onClick={toggleFullscreen}
                      className={
                        level === 0
                          ? 'flex items-center justify-center w-8 h-8 rounded-full transition-colors cursor-pointer text-slate-200/80 hover:text-white hover:bg-white/[0.08] drop-shadow-[0_1px_8px_rgba(0,0,0,0.85)]'
                          : 'flex items-center justify-center w-8 h-8 rounded-lg border transition-colors cursor-pointer bd-hud-plate border-white/[0.08] text-slate-200 hover:text-white hover:bg-white/[0.10] hover:border-white/[0.16]'
                      }
                      aria-label={isFullscreen ? "Quitter le plein écran" : "Passer en plein écran"}
                      aria-pressed={isFullscreen}
                    >
                      {isFullscreen ? (
                        <Minimize2 className="w-3.5 h-3.5 shrink-0" />
                      ) : (
                        <Maximize2 className="w-3.5 h-3.5 shrink-0" />
                      )}
                    </button>
                  </HudTooltip>
                </motion.div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Mobile Expanded Menu */}
      <Collapsible
        isOpen={isMobileMenuOpen && level > 0 && level <= TOTAL_PLAYABLE_LEVELS}
        className="md:hidden pointer-events-auto"
        innerClassName={`mt-2.5 p-2.5 rounded-2xl ${UI_SURFACES.popover} flex flex-col gap-2`}
      >
        <div className={`rounded-xl ${UI_SURFACES.cardMuted} p-1`}>
          <MissionMapContent
            onClose={() => setIsMobileMenuOpen(false)}
            {...sharedMissionMapProps}
          />
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button 
            type="button"
            onClick={() => { setShowGlossary(true); setIsMobileMenuOpen(false); }}
            className={`relative flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-medium ${UI_SURFACES.subtleButton}`}
          >
            <BookOpen className="w-3.5 h-3.5 text-emerald-300/85 shrink-0" />
            <span>Glossaire</span>
            <span className="font-mono text-[11px] tabular-nums text-slate-400">
              {discoveredCount}/{totalTerms}
            </span>
            <GlossaryPlusOnePopups ids={glossaryPlusOnes} />
          </button>

          <button
            type="button"
            onClick={() => { setIsMobileMenuOpen(false); onGoHome(); }}
            className={`flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-medium ${UI_SURFACES.subtleButton}`}
          >
            <Home className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span>Accueil</span>
          </button>

          {canFullscreen && (
            <button
              type="button"
              onClick={() => { toggleFullscreen(); setIsMobileMenuOpen(false); }}
              aria-label={isFullscreen ? "Quitter le plein écran" : "Passer en plein écran"}
              aria-pressed={isFullscreen}
              className={`col-span-2 flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-medium ${UI_SURFACES.subtleButton}`}
            >
              {isFullscreen ? (
                <Minimize2 className="w-3.5 h-3.5 text-slate-300 shrink-0" />
              ) : (
                <Maximize2 className="w-3.5 h-3.5 text-slate-300 shrink-0" />
              )}
              <span>{isFullscreen ? 'Quitter le plein écran' : 'Mode plein écran'}</span>
            </button>
          )}
        </div>
      </Collapsible>
    </header>
    )}

      {/* Teacher Floating Panel (outside <header> so backdrop-blur doesn't trap position:fixed) */}
      <AnimatePresence>
        {isDevMode && (
          <TeacherFloatingPanel
            key="teacher-floating-panel"
            level={level}
            immersiveRoom={immersiveRoom}
            devAnswers={devAnswers}
            onSelectLevel={setLevel}
            onPreloadLevel={onPreloadLevel}
            onPreviewInterlude={onPreviewInterlude}
            onPrevLevel={prevLevelDev}
            onNextLevel={skipLevelDev}
            nextStepLabel={teacherNextLabel}
            nextStepAriaLabel={teacherNextAriaLabel}
            onOpenTeacherKit={onOpenTeacherKit}
          />
        )}
      </AnimatePresence>
    </>
  );
}

function GlossaryPlusOnePopups({ ids }: { ids: number[] }) {
  return (
    <AnimatePresence>
      {ids.map((id) => (
        <motion.div
          key={id}
          initial={{ opacity: 0, y: 0, scale: 0.5 }}
          animate={{ opacity: 1, y: -25, scale: 1.15 }}
          exit={{ opacity: 0, y: -35, scale: 0.85 }}
          transition={{ duration: 0.8, ease: 'easeOut' }}
          className="absolute top-0 left-1/2 -translate-x-1/2 text-emerald-300 font-bold font-mono text-base drop-shadow-[0_2px_8px_rgba(0,0,0,0.85)] pointer-events-none z-50"
        >
          +1
        </motion.div>
      ))}
    </AnimatePresence>
  );
}
