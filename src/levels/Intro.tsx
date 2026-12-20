import { useState, useEffect, useRef, useCallback, type FormEvent } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import { Trophy } from 'lucide-react';
import NaiaDialogue from '../components/NaiaDialogue';
import CinematicPlayer from '../v2/components/CinematicPlayer';
import HydraSmokeCanvas from '../v2/components/HydraSmokeCanvas';
import ParallaxBackdrop25D from '../v2/components/ParallaxBackdrop25D';
import { SMOKE_PUFF_URLS } from '../v2/utils/smokePlumeMath';
import type { ParallaxLayer } from '../v2/types';
import { PROLOGUE_CINEMATIC } from '../v2/data/act1Data';
import { ROOM_CONFIGS, getRoomForLevel } from '../v2/data/roomRegistry';
import {
  getCinematicAssetUrls,
  getRoomAssetUrls,
  isImageDecoded,
  pinActiveImageUrls,
  preloadImageUrls,
} from '../v2/utils/assetPreloader';
import { MISSION_ACTS, TOTAL_PLAYABLE_LEVELS, OUTRO_LEVEL } from '../constants';
import { EASE_OUT_EXPO, EASE_IN_OUT } from '../utils/motion';
import { soundManager } from '../utils/soundManager';
import { formatAgentAddress } from '../utils/agentName';
import { BACK_PRIORITY } from '../utils/keyboardShortcuts';
import { useBackShortcut } from '../utils/useBackShortcut';

const TITLE_HD_COMPOSITE = '/v2/title/hd-composite.webp';

const TITLE_PARALLAX_LAYERS: ParallaxLayer[] = [
  {
    id: 'title-sky',
    src: '/v2/title/hd-layer-1-sky.webp',
    depth: 0.08,
    scale: 1.015,
    dolly: { zoomDelta: 0.18, shiftXPct: -5.50, shiftYPct: -2.70 },
  },
  {
    id: 'title-hydra',
    src: '/v2/title/hd-layer-3-hydra.webp',
    depth: 0.28,
    scale: 1.045,
    dolly: { zoomDelta: 0.28, shiftXPct: -6.16, shiftYPct: -1.68 },
  },
  {
    id: 'title-river',
    src: '/v2/title/hd-layer-4-river.webp',
    depth: 0.68,
    scale: 1.045,
    dolly: { zoomDelta: 0.35, shiftXPct: -7.70, shiftYPct: -2.10 },
  },
  {
    id: 'title-window',
    src: '/v2/title/hd-layer-5-window.webp',
    depth: 1.65,
    scale: 1.085,
    dolly: { zoomDelta: 1.15, shiftXPct: -25.3, shiftYPct: -6.9, fadeOutStart: 0.50, fadeOutEnd: 0.78 },
  },
];

let hasPlayedAppIntro = false;

export default function Intro({ onStart, hasSavedGame, savedGameInfo, onLoadGame, isMuted, onToggleMute, onBriefingOpenChange, onSplashActiveChange, skipSplash = false, returnToMenuToken }: { 
  onStart: (name: string) => void; 
  hasSavedGame?: boolean;
  savedGameInfo?: {
    level: number;
    score: number;
    elapsedSeconds: number;
    nickname?: string;
    isLockedOut?: boolean;
    isActCheckpointOver?: boolean;
    actCheckpointLabel?: string;
    actCheckpointLevel?: number;
    actCheckpointScore?: number;
  } | null;
  onLoadGame?: () => void;
  isMuted?: boolean;
  onToggleMute?: () => void;
  onBriefingOpenChange?: (open: boolean) => void;
  onSplashActiveChange?: (isSplash: boolean) => void;
  skipSplash?: boolean;
  returnToMenuToken?: number;
  key?: string 
}) {
  const prefersReducedMotion = useReducedMotion();
  const [isInitialLaunch] = useState(() => !hasPlayedAppIntro);
  const [isNaiaRevealed, setIsNaiaRevealed] = useState(() => {
    if (skipSplash) return true;
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.get('autostart') === '1') return true;
    }
    return false;
  });
  const [shouldAnimateReveal, setShouldAnimateReveal] = useState(() => !isNaiaRevealed);
  const [layersDecodedForReveal, setLayersDecodedForReveal] = useState(() => isNaiaRevealed);
  const [isRevealZooming, setIsRevealZooming] = useState(false);
  const [name, setName] = useState('');
  const [introBeat, setIntroBeat] = useState<'greeting' | 'name'>('greeting');
  const [briefingAgentName, setBriefingAgentName] = useState<string | null>(null);
  const [launchDive, setLaunchDive] = useState<null | { kind: 'prologue'; agentName: string }>(null);
  const launchTimerRef = useRef<number | null>(null);
  const revealRafRef = useRef<{ first: number | null; second: number | null }>({
    first: null,
    second: null,
  });
  const lastReturnTokenRef = useRef(returnToMenuToken ?? 0);

  const cancelRevealRafs = useCallback(() => {
    if (revealRafRef.current.first !== null) {
      window.cancelAnimationFrame(revealRafRef.current.first);
      revealRafRef.current.first = null;
    }
    if (revealRafRef.current.second !== null) {
      window.cancelAnimationFrame(revealRafRef.current.second);
      revealRafRef.current.second = null;
    }
  }, []);
  const [splashCompositeLoaded, setSplashCompositeLoaded] = useState(
    () => isNaiaRevealed || isImageDecoded(TITLE_HD_COMPOSITE)
  );

  const isDiving = launchDive !== null;

  useEffect(() => {
    if (returnToMenuToken === undefined || returnToMenuToken === lastReturnTokenRef.current) return;
    lastReturnTokenRef.current = returnToMenuToken;
    if (!isDiving) {
      cancelRevealRafs();
      setIsNaiaRevealed(false);
      setLayersDecodedForReveal(false);
      setIsRevealZooming(false);
      setIntroBeat('greeting');
    }
  }, [returnToMenuToken, isDiving, cancelRevealRafs]);

  useEffect(() => {
    return () => {
      cancelRevealRafs();
      if (launchTimerRef.current !== null) {
        window.clearTimeout(launchTimerRef.current);
        launchTimerRef.current = null;
      }
    };
  }, [cancelRevealRafs]);

  const savedResumeRoom =
    hasSavedGame && savedGameInfo && savedGameInfo.level >= 1 && savedGameInfo.level <= TOTAL_PLAYABLE_LEVELS
      ? getRoomForLevel(
          savedGameInfo.isActCheckpointOver && savedGameInfo.actCheckpointLevel
            ? savedGameInfo.actCheckpointLevel
            : savedGameInfo.level
        )
      : null;

  const warmSavedRoom = () => {
    if (!savedResumeRoom) return;
    preloadImageUrls(getRoomAssetUrls(savedResumeRoom, 'alert'), 'high');
  };

  const warmPrologueStart = () => {
    preloadImageUrls(getCinematicAssetUrls(PROLOGUE_CINEMATIC.slice(0, 2)), 'high');
    preloadImageUrls(getCinematicAssetUrls(PROLOGUE_CINEMATIC.slice(2)), 'normal');
  };

  useEffect(() => {
    hasPlayedAppIntro = true;
    const layerUrls = [...TITLE_PARALLAX_LAYERS.map((l) => l.src), ...SMOKE_PUFF_URLS];
    const titleUrls = [TITLE_HD_COMPOSITE, ...layerUrls];
    pinActiveImageUrls(titleUrls);

    // Ensure composite always gets top priority first; if revealed immediately (?autostart=1 / skipSplash), load layers immediately too
    if (isNaiaRevealed) {
      preloadImageUrls(layerUrls, 'high');
    } else {
      preloadImageUrls([TITLE_HD_COMPOSITE], 'high');
    }

    // Safety timer so parallax layers still mount even if composite onLoad fires late or fails
    const fallbackTimer = splashCompositeLoaded
      ? null
      : window.setTimeout(() => setSplashCompositeLoaded(true), 450);

    return () => {
      if (fallbackTimer !== null) window.clearTimeout(fallbackTimer);
    };
  }, [isNaiaRevealed, splashCompositeLoaded]);

  const isRevealActive =
    isNaiaRevealed && (layersDecodedForReveal || !shouldAnimateReveal || Boolean(prefersReducedMotion));

  const handleLayersReady = useCallback(() => {
    cancelRevealRafs();
    // Wait 2 frames so Chromium Android uploads the decoded 4K textures to the GPU compositor
    // before dissolving the splash blur overlay and launching the reveal zoom.
    revealRafRef.current.first = window.requestAnimationFrame(() => {
      revealRafRef.current.first = null;
      revealRafRef.current.second = window.requestAnimationFrame(() => {
        revealRafRef.current.second = null;
        setLayersDecodedForReveal(true);
      });
    });
  }, [cancelRevealRafs]);

  // Safety timeout so the reveal never stalls if a layer decode event is delayed
  useEffect(() => {
    if (!isNaiaRevealed) {
      cancelRevealRafs();
      return;
    }
    if (layersDecodedForReveal) return;
    const timer = window.setTimeout(() => {
      cancelRevealRafs();
      setLayersDecodedForReveal(true);
    }, 1200);
    return () => {
      window.clearTimeout(timer);
      cancelRevealRafs();
    };
  }, [isNaiaRevealed, layersDecodedForReveal, cancelRevealRafs]);

  // Freeze smoke canvas updates & defer heavy background preloads during the 1.35s reveal zoom
  useEffect(() => {
    if (!isRevealActive || !shouldAnimateReveal || prefersReducedMotion) {
      setIsRevealZooming(false);
      return;
    }
    setIsRevealZooming(true);
    const timer = window.setTimeout(() => setIsRevealZooming(false), 1450);
    return () => window.clearTimeout(timer);
  }, [isRevealActive, shouldAnimateReveal, prefersReducedMotion]);

  // Once the visible splash backdrop is ready, decode the 4 parallax layers cleanly, then warm the likely next screen on idle
  useEffect(() => {
    if (!splashCompositeLoaded) return;
    const layerUrls = [...TITLE_PARALLAX_LAYERS.map((l) => l.src), ...SMOKE_PUFF_URLS];
    preloadImageUrls(layerUrls, isNaiaRevealed ? 'high' : 'normal');

    if (isRevealZooming) return;

    const idleTargets = savedResumeRoom
      ? getRoomAssetUrls(savedResumeRoom, 'alert')
      : getCinematicAssetUrls(PROLOGUE_CINEMATIC.slice(0, 2));

    return preloadImageUrls(idleTargets, 'idle');
  }, [splashCompositeLoaded, isNaiaRevealed, isRevealZooming, savedResumeRoom]);

  // Warm prologue slides only after the reveal zoom settles
  useEffect(() => {
    if (!isRevealActive || isRevealZooming) return;
    preloadImageUrls(getCinematicAssetUrls(PROLOGUE_CINEMATIC.slice(0, 2)), 'high');
    preloadImageUrls(getCinematicAssetUrls(PROLOGUE_CINEMATIC.slice(2)), 'normal');
  }, [isRevealActive, isRevealZooming]);

  useEffect(() => {
    onBriefingOpenChange?.(briefingAgentName !== null || launchDive !== null);
    return () => onBriefingOpenChange?.(false);
  }, [briefingAgentName, launchDive, onBriefingOpenChange]);

  useEffect(() => {
    const isSplash = !isNaiaRevealed && briefingAgentName === null;
    onSplashActiveChange?.(isSplash);
    return () => onSplashActiveChange?.(false);
  }, [isNaiaRevealed, briefingAgentName, onSplashActiveChange]);

  const isFinished = savedGameInfo?.level === OUTRO_LEVEL;
  const savedAgentLabel = savedGameInfo?.nickname
    ? savedGameInfo.nickname.toLowerCase().startsWith('agent')
      ? savedGameInfo.nickname
      : `Agent ${savedGameInfo.nickname}`
    : 'Partie en cours';
  const saveCaption =
    hasSavedGame && savedGameInfo
      ? isFinished
        ? `${savedGameInfo.nickname ? `${savedGameInfo.nickname} · ` : ''}${savedGameInfo.score} pts`
        : savedGameInfo.isActCheckpointOver && savedGameInfo.actCheckpointLevel
        ? `${savedAgentLabel} · Niv. ${savedGameInfo.actCheckpointLevel}/${TOTAL_PLAYABLE_LEVELS}`
        : `${savedAgentLabel} · Niv. ${savedGameInfo.level}/${TOTAL_PLAYABLE_LEVELS}`
      : null;

  const handleResumeFromMenu = () => {
    if (!onLoadGame) return;
    warmSavedRoom();
    soundManager.playStart();
    onLoadGame();
  };

  const handleStartNewGameScene = () => {
    setIntroBeat('greeting');
    setShouldAnimateReveal(true);
    setIsNaiaRevealed(true);
  };

  const handleReturnToMenu = () => {
    if (isDiving) return;
    setIsNaiaRevealed(false);
    setLayersDecodedForReveal(false);
    setIsRevealZooming(false);
    setIntroBeat('greeting');
  };

  useEffect(() => {
    if (briefingAgentName !== null || isDiving) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'BUTTON') return;
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        if (!isNaiaRevealed) {
          if (hasSavedGame && onLoadGame) {
            handleResumeFromMenu();
          } else {
            handleStartNewGameScene();
          }
        } else if (introBeat === 'greeting') {
          setIntroBeat('name');
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isNaiaRevealed, isDiving, briefingAgentName, introBeat, hasSavedGame, onLoadGame]);

  useBackShortcut(
    () => {
      if (introBeat === 'name') {
        setIntroBeat('greeting');
      } else {
        handleReturnToMenu();
      }
    },
    isNaiaRevealed && !isDiving && briefingAgentName === null,
    BACK_PRIORITY.PAGE
  );

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (launchDive !== null) return;
    const agentName = name.trim() || 'Agent Anonyme';
    warmPrologueStart();
    soundManager.playStart();
    if (prefersReducedMotion) {
      setBriefingAgentName(agentName);
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    setLaunchDive({ kind: 'prologue', agentName });
    if (launchTimerRef.current !== null) {
      window.clearTimeout(launchTimerRef.current);
    }
    launchTimerRef.current = window.setTimeout(() => {
      launchTimerRef.current = null;
      setBriefingAgentName(agentName);
      window.scrollTo({ top: 0, behavior: 'auto' });
    }, 760);
  };

  const cameraStage = isDiving ? 'diving' : isRevealActive ? 'revealed' : 'splash';

  return (
    <AnimatePresence>
      {briefingAgentName !== null ? (
        <CinematicPlayer
          key="prologue-cinematic"
          title="Prologue · Alerte sur le Bassin"
          subtitle={`Briefing — ${formatAgentAddress(briefingAgentName)}`}
          agentName={briefingAgentName}
          slides={PROLOGUE_CINEMATIC}
          nextRoomAssets={getRoomAssetUrls(ROOM_CONFIGS.salle1, 'alert')}
          finalCtaLabel="Entrer dans la station"
          ambienceMode="governance"
          isMuted={isMuted}
          onToggleMute={onToggleMute}
          onBack={() => {
            if (launchTimerRef.current !== null) {
              window.clearTimeout(launchTimerRef.current);
              launchTimerRef.current = null;
            }
            setShouldAnimateReveal(false);
            setLaunchDive(null);
            setBriefingAgentName(null);
          }}
          onComplete={() => onStart(briefingAgentName)}
        />
      ) : (
        <motion.div
          key="welcome"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1, transition: { duration: 0.25, ease: EASE_OUT_EXPO } }}
          exit={{ opacity: 0, transition: { duration: 0.32, ease: EASE_IN_OUT } }}
          className="w-full flex-1 min-h-0 flex flex-col"
        >
          {/* Full-Bleed 4-Plane 2.5D HD Command-Room Backdrop */}
          <ParallaxBackdrop25D
            layers={TITLE_PARALLAX_LAYERS}
            fallbackSrc={TITLE_HD_COMPOSITE}
            maxShiftX={34}
            maxShiftY={14}
            ambientDrift={isRevealActive && !isDiving}
            ambientAmplitudeX={0.17}
            ambientAmplitudeY={0.10}
            mountLayers={isNaiaRevealed}
            layerFetchPriority="high"
            cameraStage={cameraStage}
            animateRevealOnMount={shouldAnimateReveal}
            revealProgress={0.07}
            revealDurationSec={1.35}
            revealDelayMs={60}
            diveDurationSec={0.86}
            diveOrigin="50% 50%"
            onLayersReady={handleLayersReady}
            betweenLayerIndex={1}
            betweenLayersSlot={
              isNaiaRevealed ? (
                <>
                  {!prefersReducedMotion && !isDiving && (
                    <div aria-hidden="true" className="absolute inset-0 pointer-events-none">
                      {/* Subtle HYDRA red thermal breath locked to the HYDRA plane */}
                      <div className="absolute right-[16%] top-[52%] w-80 h-48 rounded-full bg-[radial-gradient(circle,rgba(239,68,68,0.22)_0%,rgba(239,68,68,0.08)_40%,transparent_72%)] animate-pulse" />
                    </div>
                  )}
                  <HydraSmokeCanvas
                    pass="front"
                    reducedMotion={Boolean(prefersReducedMotion)}
                    paused={!isNaiaRevealed || isDiving}
                    freezeAnimation={isRevealZooming}
                  />
                </>
              ) : null
            }
            className="fixed inset-0 z-0 pointer-events-none select-none overflow-hidden"
          >
            {/* Progressive Unblur Layer: cached blurred HD composite that smoothly dissolves once parallax layers finish decoding */}
            <AnimatePresence>
              {!isRevealActive && (
                <motion.div
                  key="splash-blur-overlay"
                  aria-hidden="true"
                  initial={false}
                  animate={{ opacity: 1 }}
                  exit={{
                    opacity: 0,
                    transition: {
                      duration: prefersReducedMotion ? 0 : 0.65,
                      ease: EASE_OUT_EXPO,
                    },
                  }}
                  className="absolute inset-0 pointer-events-none select-none overflow-hidden"
                >
                  <img
                    src={TITLE_HD_COMPOSITE}
                    alt=""
                    aria-hidden="true"
                    draggable={false}
                    decoding="async"
                    fetchPriority="high"
                    onLoad={() => setSplashCompositeLoaded(true)}
                    onError={() => setSplashCompositeLoaded(true)}
                    className="absolute inset-0 w-full h-full object-cover object-center scale-[1.03] blur-md brightness-90"
                  />
                  <div className="absolute inset-0 bg-[radial-gradient(ellipse_65%_60%_at_50%_46%,rgba(5,7,11,0.36)_0%,rgba(5,7,11,0.64)_100%)]" />
                </motion.div>
              )}
            </AnimatePresence>

            <div className="absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-[#05070b]/68 via-[#05070b]/20 to-transparent" />
            <div className="absolute inset-x-0 bottom-0 h-[30%] bg-gradient-to-t from-[#05070b]/84 via-[#05070b]/36 to-transparent" />
          </ParallaxBackdrop25D>

          {/* Atmospheric dive veil fading in during the final stretch before Prologue / Room handoff */}
          {isDiving && !prefersReducedMotion && (
            <motion.div
              aria-hidden="true"
              initial={{ opacity: 0 }}
              animate={{ opacity: 0.88 }}
              transition={{ delay: 0.42, duration: 0.32, ease: 'easeIn' }}
              className="fixed inset-0 z-40 pointer-events-none bg-[#05070b]"
            />
          )}

          {/* Open Cinematic Title Screen: Screen 1 (Main Menu) -> Screen 2 (Scene 0: 2-beat NAÏA Opening) */}
          <div
            onClick={!isNaiaRevealed && !hasSavedGame ? handleStartNewGameScene : undefined}
            className={`relative z-10 flex-1 min-h-0 flex flex-col max-w-5xl w-full mx-auto px-1 sm:px-4 font-sans ${
              !isNaiaRevealed && !hasSavedGame ? 'cursor-pointer' : ''
            } ${isDiving ? 'pointer-events-none' : ''}`}
          >
            {/* Upper panoramic stage holding the title lockup (fades out when Scene 0 opens so the panoramic city breathes) */}
            <div
              className={`flex-1 min-h-0 flex flex-col items-center justify-center py-2 ${
                isNaiaRevealed
                  ? isRevealActive && !isDiving
                    ? 'overflow-hidden touch-none'
                    : 'overflow-hidden pointer-events-none'
                  : ''
              }`}
            >
              <motion.div
                aria-hidden={isNaiaRevealed || undefined}
                animate={
                  isNaiaRevealed || isDiving
                    ? {
                        opacity: 0,
                        y: prefersReducedMotion ? 0 : -14,
                        transition: { duration: 0.32, ease: EASE_IN_OUT },
                      }
                    : { opacity: 1, y: 0, transition: { duration: 0.28, ease: EASE_OUT_EXPO } }
                }
                className={`text-center space-y-2 sm:space-y-2.5 ${
                  isNaiaRevealed ? 'pointer-events-none' : ''
                }`}
              >
                <h1 className="text-4xl sm:text-6xl font-black tracking-tight text-white drop-shadow-[0_4px_24px_rgba(0,0,0,0.92)]">
                  <motion.span
                    initial={
                      prefersReducedMotion
                        ? false
                        : {
                            opacity: 0,
                            y: isInitialLaunch ? 8 : 4,
                          }
                    }
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      duration: isInitialLaunch ? 0.48 : 0.24,
                      delay: isInitialLaunch ? 0.12 : 0.04,
                      ease: EASE_OUT_EXPO,
                    }}
                    className="block font-mono text-xs sm:text-[13px] font-bold uppercase tracking-[0.34em] text-cyan-300 mb-1.5 drop-shadow-[0_2px_10px_rgba(0,0,0,0.9)]"
                  >
                    PROTOCOLE
                  </motion.span>
                  <motion.span
                    initial={
                      prefersReducedMotion
                        ? false
                        : {
                            opacity: 0,
                            y: isInitialLaunch ? 12 : 6,
                          }
                    }
                    animate={{ opacity: 1, y: 0 }}
                    transition={{
                      duration: isInitialLaunch ? 0.54 : 0.26,
                      delay: isInitialLaunch ? 0.2 : 0.07,
                      ease: EASE_OUT_EXPO,
                    }}
                    className="inline-block tracking-[0.06em]"
                  >
                    HYDRA
                  </motion.span>
                </h1>
                <motion.p
                  initial={prefersReducedMotion ? false : { opacity: 0, y: isInitialLaunch ? 8 : 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: isInitialLaunch ? 0.46 : 0.24,
                    delay: isInitialLaunch ? 0.28 : 0.1,
                    ease: EASE_OUT_EXPO,
                  }}
                  className="text-xs sm:text-sm font-medium text-slate-200/90 drop-shadow-[0_2px_10px_rgba(0,0,0,0.9)]"
                >
                  Escape game · IA &amp; Eau · <span className="font-semibold tabular-nums text-white">{MISSION_ACTS.length}&nbsp;actes</span> ·{' '}
                  <span className="font-semibold tabular-nums text-white">{TOTAL_PLAYABLE_LEVELS}&nbsp;niveaux</span>
                </motion.p>
              </motion.div>
            </div>

            {/* Bottom Action Stage: Screen 1 (Main Menu) | Screen 2 (Scene 0: 2-beat NAÏA Opening) */}
            <div className="shrink-0 w-full">
              <AnimatePresence mode="wait">
                {!isNaiaRevealed ? (
                  <motion.div
                    key="splash-cta"
                    initial={prefersReducedMotion ? false : { opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 10, scale: 0.96, transition: { duration: 0.22, ease: EASE_IN_OUT } }}
                    transition={{
                      duration: isInitialLaunch ? 0.52 : 0.28,
                      delay: isInitialLaunch ? 0.34 : 0.12,
                      ease: EASE_OUT_EXPO,
                    }}
                    className="w-full flex flex-col items-center gap-2 pb-[clamp(0.75rem,5dvh,4.5rem)]"
                  >
                    <div className="flex flex-col items-center gap-0.5">
                      <button
                        type="button"
                        data-start="true"
                        onMouseEnter={hasSavedGame ? warmSavedRoom : warmPrologueStart}
                        onFocus={hasSavedGame ? warmSavedRoom : warmPrologueStart}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (hasSavedGame && onLoadGame) {
                            handleResumeFromMenu();
                          } else {
                            handleStartNewGameScene();
                          }
                        }}
                        className="group relative inline-flex items-center justify-center gap-2.5 px-5 py-2.5 rounded-full font-medium text-sm sm:text-[15px] tracking-[0.04em] text-white/95 hover:text-white bg-transparent hover:bg-white/[0.06] transition-all duration-200 active:opacity-80 cursor-pointer whitespace-nowrap drop-shadow-[0_2px_12px_rgba(0,0,0,0.85)] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-cyan-300/60"
                      >
                        {hasSavedGame && onLoadGame && isFinished && (
                          <Trophy className="w-3.5 h-3.5 text-emerald-300/90 shrink-0 transition-transform duration-200 group-hover:scale-105" />
                        )}
                        <span>
                          {hasSavedGame && onLoadGame
                            ? isFinished
                              ? 'Voir le dossier final'
                              : 'Reprendre'
                            : 'Commencer'}
                        </span>
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-x-4 bottom-1 h-px bg-gradient-to-r from-transparent via-cyan-300/55 to-transparent group-hover:via-cyan-200/90 transition-all duration-200"
                        />
                      </button>

                      {saveCaption && (
                        <span className="font-mono text-[11px] tracking-[0.02em] text-slate-300/60 drop-shadow-[0_1px_6px_rgba(0,0,0,0.9)]">
                          {saveCaption}
                        </span>
                      )}
                    </div>

                    {hasSavedGame && onLoadGame && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleStartNewGameScene();
                        }}
                        className="mt-1 text-xs font-normal tracking-[0.02em] text-slate-300/70 hover:text-white/95 px-3 py-1 rounded-full hover:bg-white/[0.05] transition-colors cursor-pointer drop-shadow-[0_1px_8px_rgba(0,0,0,0.8)]"
                      >
                        Nouvelle partie
                      </button>
                    )}
                  </motion.div>
                ) : isRevealActive && !isDiving ? (
                  <motion.div
                    key="naia-command-deck"
                    initial={false}
                    exit={
                      prefersReducedMotion
                        ? undefined
                        : {
                            opacity: 0,
                            y: 12,
                            transition: { duration: 0.14, ease: EASE_IN_OUT },
                          }
                    }
                    className="w-full max-w-3xl mx-auto pb-1 sm:pb-2"
                  >
                    <NaiaDialogue
                      variant="deck"
                      deckEntryDelaySec={0.12}
                      hideHintButton
                    emotion={introBeat === 'greeting' ? 'alert' : 'neutral'}
                    avatarStatusNote={
                      introBeat === 'greeting'
                        ? "Alerte hydrique en cours : HYDRA vide les réserves d'eau de la ville."
                        : "NAÏA attend votre nom d'agent pour ouvrir le sas d'infiltration."
                    }
                    typingDelayMs={prefersReducedMotion ? 0 : introBeat === 'greeting' ? 280 : 0}
                    message={
                      introBeat === 'greeting' ? (
                        <>
                          Bonjour ! Je suis <strong className="text-cyan-300 font-semibold">NAÏA</strong>. Le réseau central{' '}
                          <strong className="text-rose-300 font-mono">HYDRA</strong> assèche les réserves d'eau de la ville pour refroidir ses serveurs : infiltrez ses systèmes et coupez la surchauffe avant la pénurie.
                        </>
                      ) : (
                        <>Avant que j'ouvre le sas d'accès, comment dois-je vous appeler, Agent&nbsp;?</>
                      )
                    }
                    deckFooterSlot={
                      introBeat === 'greeting' ? (
                        <div className="flex items-center justify-between gap-3">
                          <div className="flex items-center gap-1.5" aria-hidden="true">
                            <span className="w-4 h-1 rounded-full bg-amber-300/80" />
                            <span className="w-1.5 h-1 rounded-full bg-white/20" />
                          </div>
                          <button
                            type="button"
                            onClick={() => setIntroBeat('name')}
                            className="group relative inline-flex items-center justify-center px-4 py-1.5 rounded-full font-medium text-[13px] tracking-[0.03em] text-white/95 hover:text-white bg-transparent hover:bg-white/[0.06] transition-all duration-200 cursor-pointer whitespace-nowrap select-none focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-amber-300/60"
                          >
                            <span>Continuer</span>
                            <span
                              aria-hidden="true"
                              className="pointer-events-none absolute inset-x-3 bottom-0.5 h-px bg-gradient-to-r from-transparent via-amber-300/65 to-transparent group-hover:via-amber-200 transition-all duration-200"
                            />
                          </button>
                        </div>
                      ) : (
                        <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
                          <label htmlFor="agent-name" className="sr-only">
                            Pseudo de l'agent
                          </label>
                          <input
                            id="agent-name"
                            type="text"
                            autoFocus
                            value={name}
                            onFocus={warmPrologueStart}
                            onChange={(e) => setName(e.target.value)}
                            placeholder="Votre prénom ou nom de code"
                            className="w-full sm:w-auto sm:flex-1 min-w-0 h-9.5 sm:h-9 bg-white/[0.03] hover:bg-white/[0.05] focus:bg-white/[0.07] border border-white/[0.10] hover:border-white/[0.18] rounded-full px-4 text-white text-center sm:text-left font-sans text-[13px] placeholder:text-slate-400/75 focus:outline-none focus:border-cyan-300/45 transition-colors"
                            maxLength={20}
                          />
                          <button
                            type="submit"
                            onMouseEnter={warmPrologueStart}
                            onFocus={warmPrologueStart}
                            disabled={isDiving}
                            className="group relative inline-flex items-center justify-center shrink-0 h-9.5 sm:h-9 px-5 rounded-full font-medium text-[13px] tracking-[0.02em] text-white/95 hover:text-white bg-cyan-400/[0.13] hover:bg-cyan-400/[0.21] active:bg-cyan-400/[0.10] border border-cyan-300/30 hover:border-cyan-300/50 transition-all duration-200 cursor-pointer whitespace-nowrap select-none focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-cyan-300/60"
                          >
                            <span>Commencer la mission</span>
                          </button>
                        </form>
                      )
                    }
                  />
                </motion.div>
              ) : null}
              </AnimatePresence>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
