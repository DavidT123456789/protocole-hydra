import { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import { ChevronLeft, ChevronRight, FastForward, ArrowRight, Volume2, VolumeX, ArrowLeft, AudioLines, Square } from 'lucide-react';
import type { CinematicSlide, RoomAmbienceMode } from '../types';
import { NaiaAvatar } from '../../components/NaiaAvatar';
import { soundManager } from '../../utils/soundManager';
import { getNaiaEmotionTheme } from '../../utils/naiaTheme';
import { useNaiaSpeech } from '../../utils/useNaiaSpeech';
import { EASE_OUT_EXPO } from '../../utils/motion';
import { UI_BUTTONS } from '../../utils/uiTheme';
import {
  getCinematicAssetUrls,
  pinActiveImageUrls,
  preloadImageUrls,
} from '../utils/assetPreloader';
import { clampSlideIndex, resolveCinematicStep } from '../utils/cinematicNavigation';

interface CinematicPlayerProps {
  title: string;
  subtitle?: string;
  slides: CinematicSlide[];
  /** Optional entry-phase assets of the destination room warmed while the user reads the cinematic */
  nextRoomAssets?: string[];
  finalCtaLabel: string;
  onComplete: () => void;
  onBack?: () => void;
  isMuted?: boolean;
  onToggleMute?: () => void;
  ambienceMode?: RoomAmbienceMode;
}

const CAMERA_ANIMATIONS = {
  'zoom-in': {
    initial: { scale: 1.0, x: '0%', y: '0%' },
    animate: { scale: 1.09, x: '-1%', y: '-0.8%' },
  },
  'zoom-out': {
    initial: { scale: 1.1, x: '0.8%', y: '-0.6%' },
    animate: { scale: 1.0, x: '0%', y: '0%' },
  },
  'pan-left': {
    initial: { scale: 1.08, x: '2%', y: '0%' },
    animate: { scale: 1.08, x: '-2%', y: '0%' },
  },
  'pan-right': {
    initial: { scale: 1.08, x: '-2%', y: '0%' },
    animate: { scale: 1.08, x: '2%', y: '0%' },
  },
} as const;

export default function CinematicPlayer({
  title,
  subtitle,
  slides,
  nextRoomAssets,
  finalCtaLabel,
  onComplete,
  onBack,
  isMuted = false,
  onToggleMute,
  ambienceMode = 'calm',
}: CinematicPlayerProps) {
  const [index, setIndex] = useState(0);
  const indexRef = useRef(0);
  const completedRef = useRef(false);
  const [imgErrors, setImgErrors] = useState<Record<string, boolean>>({});
  const [portraitErrors, setPortraitErrors] = useState<Record<string, boolean>>({});
  const { speechAvailable, isSpeaking, stopSpeech, toggleSpeech } = useNaiaSpeech(isMuted);
  const [isTabHidden, setIsTabHidden] = useState(
    () => typeof document !== 'undefined' && document.hidden
  );
  const prefersReducedMotion = useReducedMotion();

  const safeIndex = clampSlideIndex(index, slides.length);
  indexRef.current = safeIndex >= 0 ? safeIndex : 0;

  const currentSlide = safeIndex >= 0 ? slides[safeIndex] : undefined;
  const isLast = safeIndex >= slides.length - 1;

  useEffect(() => {
    completedRef.current = false;
    indexRef.current = 0;
    setIndex(0);
  }, [slides]);

  useEffect(() => {
    stopSpeech();
    return () => stopSpeech();
  }, [currentSlide?.id, isMuted, stopSpeech]);

  useEffect(() => {
    const onVisibilityChange = () => setIsTabHidden(document.hidden);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => document.removeEventListener('visibilitychange', onVisibilityChange);
  }, []);

  useEffect(() => {
    if (isMuted || isTabHidden) {
      soundManager.stopAmbience(320, ambienceMode);
      return;
    }
    soundManager.setAmbienceStabilization(ambienceMode === 'governance' ? 0.25 : 1);
    soundManager.setAmbienceDucked(true);
    soundManager.startAmbience(ambienceMode);
  }, [isMuted, isTabHidden, ambienceMode]);

  useEffect(() => {
    return () => {
      soundManager.setAmbienceDucked(false);
      soundManager.stopAmbience(650, ambienceMode);
    };
  }, [ambienceMode]);

  const handleToggleSpeech = useCallback(
    (e?: React.MouseEvent | React.KeyboardEvent) => {
      e?.stopPropagation();
      if (!currentSlide || currentSlide.speaker !== 'naia') return;
      toggleSpeech({
        blocks: [currentSlide.text],
        emotion: currentSlide.emotion ?? 'neutral',
      });
    },
    [currentSlide, toggleSpeech]
  );

  const triggerComplete = useCallback(() => {
    if (completedRef.current) return;
    completedRef.current = true;
    onComplete();
  }, [onComplete]);

  const handlePrev = useCallback(() => {
    if (completedRef.current) return;
    const step = resolveCinematicStep(indexRef.current, slides.length, 'prev');
    if (step.changed) {
      soundManager.playClick();
      indexRef.current = step.nextIndex;
      setIndex(step.nextIndex);
    }
  }, [slides.length]);

  const handleNext = useCallback(() => {
    if (completedRef.current) return;
    const step = resolveCinematicStep(indexRef.current, slides.length, 'next');
    soundManager.playClick();
    if (step.shouldComplete) {
      triggerComplete();
    } else if (step.changed) {
      indexRef.current = step.nextIndex;
      setIndex(step.nextIndex);
    }
  }, [slides.length, triggerComplete]);

  const handleGoTo = useCallback(
    (targetIdx: number) => {
      if (completedRef.current) return;
      const step = resolveCinematicStep(indexRef.current, slides.length, 'goto', targetIdx);
      if (step.changed) {
        soundManager.playClick();
        indexRef.current = step.nextIndex;
        setIndex(step.nextIndex);
      }
    },
    [slides.length]
  );

  const handleSkip = useCallback(() => {
    if (completedRef.current) return;
    soundManager.playClick();
    triggerComplete();
  }, [triggerComplete]);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  useEffect(() => {
    // Pin current + upcoming slide in bounded LRU pool and pre-decode smoothly
    const currentAssets = currentSlide ? getCinematicAssetUrls([currentSlide]) : [];
    const nextSlide = safeIndex >= 0 ? slides[safeIndex + 1] : undefined;
    const nextAssets = nextSlide ? getCinematicAssetUrls([nextSlide]) : [];
    const lookaheadSlide = safeIndex >= 0 ? slides[safeIndex + 2] : undefined;
    const lookaheadAssets = lookaheadSlide ? getCinematicAssetUrls([lookaheadSlide]) : [];

    pinActiveImageUrls([...currentAssets, ...nextAssets, ...(nextRoomAssets ?? [])]);

    if (nextAssets.length > 0) {
      preloadImageUrls(nextAssets, 'high');
    }
    if (lookaheadAssets.length > 0) {
      preloadImageUrls(lookaheadAssets, 'normal');
    }

    if (nextRoomAssets && nextRoomAssets.length > 0) {
      // Promote destination room planes once approaching the final slide
      const isNearEnd = safeIndex >= slides.length - 2;
      return preloadImageUrls(nextRoomAssets, isNearEnd ? 'normal' : 'idle');
    }
  }, [safeIndex, slides, currentSlide, nextRoomAssets]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        handleSkip();
        return;
      }
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handlePrev();
        return;
      }
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleNext();
        return;
      }
      if ((e.key === 'Enter' || e.key === ' ') && !(e.target instanceof HTMLButtonElement)) {
        e.preventDefault();
        handleNext();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handlePrev, handleNext, handleSkip]);

  if (!currentSlide) return null;

  const cam = CAMERA_ANIMATIONS[currentSlide.camera];
  const activeImageSrc =
    imgErrors[currentSlide.id] && currentSlide.fallbackImageUrl
      ? currentSlide.fallbackImageUrl
      : currentSlide.imageUrl;

  const isHydra = currentSlide.speaker === 'hydra';
  const isHydraSynced = isHydra && currentSlide.hydraTone === 'synced';
  const hydraPortraitUrl = isHydraSynced
    ? '/v2/characters/hydra-synced.webp'
    : '/v2/characters/hydra-hostile.webp';
  const naiaEmotion = currentSlide.emotion ?? 'neutral';
  const naiaTheme = getNaiaEmotionTheme(naiaEmotion);

  const cardSurfaceClass = isHydraSynced
    ? 'bg-slate-950/85 border-emerald-400/40'
    : isHydra
    ? 'bg-slate-950/88 border-rose-500/35'
    : naiaTheme.cinematicSurface;

  const speakerKickerClass = isHydraSynced
    ? 'text-emerald-300'
    : isHydra
    ? 'text-rose-300'
    : naiaTheme.tag;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.3, ease: EASE_OUT_EXPO }}
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-[70] bg-slate-950 flex flex-col justify-between overflow-hidden select-none"
    >
      {/* Fullscreen Animated Storyboard Frame */}
      <div className="absolute inset-0 overflow-hidden bg-slate-950">
        <AnimatePresence initial={false}>
          <motion.div
            key={currentSlide.id}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.35, ease: EASE_OUT_EXPO }}
            className="absolute inset-0 flex items-center justify-center"
          >
            {currentSlide.layers && currentSlide.layers.length > 0 && !imgErrors[currentSlide.id] ? (
              currentSlide.layers.map((layer) => {
                const initX = Number.parseFloat(cam.initial.x) * layer.depth;
                const initY = Number.parseFloat(cam.initial.y) * layer.depth;
                const animX = Number.parseFloat(cam.animate.x) * layer.depth;
                const animY = Number.parseFloat(cam.animate.y) * layer.depth;
                const baseScale = layer.scale ?? 1.04;
                const initScale = baseScale + (cam.initial.scale - 1) * layer.depth;
                const animScale = baseScale + (cam.animate.scale - 1) * layer.depth;

                return (
                  <motion.img
                    key={layer.id}
                    src={layer.src}
                    alt=""
                    aria-hidden="true"
                    draggable={false}
                    decoding="async"
                    fetchPriority="high"
                    onError={() =>
                      setImgErrors((prev) => ({ ...prev, [currentSlide.id]: true }))
                    }
                    initial={
                      prefersReducedMotion
                        ? false
                        : {
                            scale: initScale,
                            x: `${initX.toFixed(2)}%`,
                            y: `${initY.toFixed(2)}%`,
                          }
                    }
                    animate={
                      prefersReducedMotion
                        ? { scale: 1, x: '0%', y: '0%' }
                        : {
                            scale: animScale,
                            x: `${animX.toFixed(2)}%`,
                            y: `${animY.toFixed(2)}%`,
                          }
                    }
                    transition={{ duration: 9, ease: 'easeOut' }}
                    style={{ opacity: layer.opacity ?? 1 }}
                    className={`absolute inset-0 w-full h-full object-cover object-center ${layer.className ?? ''}`}
                  />
                );
              })
            ) : (
              <motion.img
                src={activeImageSrc}
                alt=""
                aria-hidden="true"
                decoding="async"
                fetchPriority="high"
                onError={() =>
                  setImgErrors((prev) => ({ ...prev, [currentSlide.id]: true }))
                }
                initial={prefersReducedMotion ? false : cam.initial}
                animate={prefersReducedMotion ? { scale: 1 } : cam.animate}
                transition={{ duration: 9, ease: 'easeOut' }}
                className="w-full h-full object-cover object-center"
              />
            )}
          </motion.div>
        </AnimatePresence>

        {/* Cinematic Vignettes & Letterbox Gradients */}
        <div className="absolute inset-0 bg-gradient-to-b from-slate-950/85 via-transparent to-slate-950/95 pointer-events-none" />
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_45%,rgba(2,6,23,0.65)_100%)] pointer-events-none" />
      </div>

      {/* Top Bar */}
      <header className="relative z-10 w-full max-w-6xl mx-auto px-4 sm:px-6 pt-4 sm:pt-5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          {onBack && (
            <button
              type="button"
              onClick={() => {
                soundManager.playClick();
                onBack();
              }}
              className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg text-xs font-medium text-slate-300 hover:text-white bg-slate-950/35 hover:bg-slate-950/65 border border-white/[0.08] hover:border-white/[0.18] backdrop-blur-md transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Retour</span>
            </button>
          )}
          <div className="min-w-0">
            <p className="text-[10px] sm:text-[11px] font-mono uppercase tracking-[0.2em] text-cyan-300/90 truncate">
              {title}
            </p>
            {subtitle && (
              <p className="text-xs text-slate-400 truncate hidden sm:block">{subtitle}</p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {/* Slide Progress Indicators (clickable to revisit any slide) */}
          <div className="hidden sm:flex items-center gap-1.5 h-8 px-2.5 rounded-lg bg-slate-950/35 border border-white/[0.08] backdrop-blur-md">
            {slides.map((s, idx) => (
              <button
                key={s.id}
                type="button"
                onClick={() => handleGoTo(idx)}
                aria-label={`Aller à la scène ${idx + 1} sur ${slides.length}`}
                aria-current={idx === safeIndex ? 'step' : undefined}
                className={`h-1 rounded-full transition-all duration-300 cursor-pointer ${
                  idx === safeIndex
                    ? 'w-5 bg-cyan-400'
                    : idx < safeIndex
                    ? 'w-2 bg-emerald-400/75 hover:bg-emerald-300'
                    : 'w-2 bg-white/20 hover:bg-white/40'
                }`}
              />
            ))}
            <span className="ml-1 text-[11px] font-mono text-slate-400 tabular-nums">
              {safeIndex + 1}/{slides.length}
            </span>
          </div>

          {onToggleMute && (
            <button
              type="button"
              onClick={() => {
                soundManager.playClick();
                onToggleMute();
              }}
              aria-label={isMuted ? 'Activer le son' : 'Couper le son'}
              className="w-8 h-8 inline-flex items-center justify-center rounded-lg bg-slate-950/35 hover:bg-slate-950/65 text-slate-300 hover:text-white border border-white/[0.08] hover:border-white/[0.18] backdrop-blur-md transition-colors cursor-pointer"
            >
              {isMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            </button>
          )}

          <button
            type="button"
            onClick={handleSkip}
            className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg text-xs font-medium text-slate-300 hover:text-white bg-slate-950/35 hover:bg-slate-950/65 border border-white/[0.08] hover:border-white/[0.18] backdrop-blur-md transition-colors cursor-pointer"
          >
            <span>Passer</span>
            <FastForward className="w-3 h-3 text-slate-400" />
          </button>
        </div>
      </header>

      {/* Bottom Narration Deck */}
      <footer className="relative z-10 w-full max-w-4xl mx-auto px-4 sm:px-6 pb-5 sm:pb-7">
        <div className="relative flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-4">
          {/* Free-floating NAÏA outside her dialogue bubble (vanishes when HYDRA takes over) */}
          <AnimatePresence>
            {currentSlide.speaker === 'naia' && (
              <motion.div
                key="cinematic-naia-companion"
                initial={
                  prefersReducedMotion
                    ? { opacity: 0 }
                    : { opacity: 0, x: -14, y: 8, scale: 0.92 }
                }
                animate={{ opacity: 1, x: 0, y: 0, scale: 1 }}
                exit={
                  prefersReducedMotion
                    ? { opacity: 0 }
                    : { opacity: 0, x: -16, scale: 0.9 }
                }
                transition={{ duration: 0.28, ease: EASE_OUT_EXPO }}
                className="shrink-0 self-start sm:self-center pl-2 sm:pl-0 -mb-3 sm:mb-0 relative z-20"
              >
                <NaiaAvatar
                  emotion={naiaEmotion}
                  size="xl"
                  disableTooltip
                  isSpeaking={isSpeaking}
                  isMuted={isMuted}
                  onToggleSpeech={speechAvailable ? handleToggleSpeech : undefined}
                />
              </motion.div>
            )}
          </AnimatePresence>

          <div className="flex-1 min-w-0">
            <div
              className={`rounded-2xl sm:rounded-3xl p-4 sm:p-5 backdrop-blur-xl border shadow-[0_24px_60px_rgba(0,0,0,0.75)] flex flex-col sm:flex-row items-start sm:items-center gap-4 transition-colors duration-300 ${cardSurfaceClass}`}
            >
              <div className="flex-1 min-w-0 w-full">
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={currentSlide.id}
                    initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
                    transition={{ duration: 0.18, ease: EASE_OUT_EXPO }}
                    className="flex flex-col sm:flex-row items-start sm:items-center gap-4"
                  >
                    {/* Internal mechanical portrait reserved for HYDRA terminal intrusion */}
                    {isHydra && (
                      <div
                        className={`w-14 h-14 sm:w-16 sm:h-16 rounded-2xl overflow-hidden shrink-0 border-2 shadow-lg bg-slate-900/90 p-1.5 flex items-center justify-center ${
                          isHydraSynced
                            ? 'border-emerald-400/60 shadow-emerald-950/60'
                            : 'border-rose-500/55 shadow-rose-950/60'
                        }`}
                      >
                        {!portraitErrors[hydraPortraitUrl] ? (
                          <img
                            src={hydraPortraitUrl}
                            alt={currentSlide.speakerLabel}
                            decoding="async"
                            onError={() =>
                              setPortraitErrors((prev) => ({
                                ...prev,
                                [hydraPortraitUrl]: true,
                              }))
                            }
                            className="w-full h-full object-contain drop-shadow-[0_4px_8px_rgba(0,0,0,0.65)]"
                          />
                        ) : (
                          <span
                            className={`font-mono font-bold text-xs ${
                              isHydraSynced ? 'text-emerald-300' : 'text-rose-300'
                            }`}
                          >
                            HYDRA
                          </span>
                        )}
                      </div>
                    )}

                    {/* Text */}
                    <div className="flex-1 min-w-0 space-y-1.5">
                      <div className="flex items-center gap-2">
                        <span
                          className={`text-[11px] font-mono font-bold uppercase tracking-[0.16em] ${speakerKickerClass}`}
                        >
                          {currentSlide.speakerLabel}
                        </span>
                        {currentSlide.speaker === 'naia' && speechAvailable && (
                          <>
                            <span className="text-white/20 text-xs select-none" aria-hidden="true">·</span>
                            <button
                              type="button"
                              onClick={handleToggleSpeech}
                              aria-pressed={isSpeaking}
                              aria-label={
                                isMuted
                                  ? 'Son coupé : activez le son pour écouter NAÏA'
                                  : isSpeaking
                                  ? 'Arrêter la lecture vocale'
                                  : 'Écouter NAÏA'
                              }
                              title={
                                isMuted
                                  ? 'Activez le son pour écouter NAÏA'
                                  : isSpeaking
                                  ? 'Arrêter la lecture'
                                  : 'Écouter NAÏA'
                              }
                              className={`inline-flex items-center gap-1.5 px-1.5 py-0.5 -my-0.5 rounded-md text-[11px] font-medium transition-colors cursor-pointer ${
                                isMuted
                                  ? 'text-slate-500 hover:text-slate-400'
                                  : isSpeaking
                                  ? naiaTheme.audioActive
                                  : `text-slate-400 ${naiaTheme.audioHover} hover:bg-white/[0.06]`
                              }`}
                            >
                              {isSpeaking ? (
                                <Square className="w-2.5 h-2.5 fill-current" />
                              ) : (
                                <AudioLines className="w-3.5 h-3.5" />
                              )}
                              <span className="hidden sm:inline">
                                {isSpeaking ? 'Arrêter' : 'Écouter'}
                              </span>
                            </button>
                          </>
                        )}
                        <span className="sm:hidden text-[11px] font-mono text-slate-400 ml-auto tabular-nums">
                          {safeIndex + 1}/{slides.length}
                        </span>
                      </div>
                      <p className="text-sm sm:text-[15px] text-slate-100/95 leading-relaxed font-sans">
                        {currentSlide.text}
                      </p>
                    </div>
                  </motion.div>
                </AnimatePresence>
              </div>

              {/* Action Buttons (always mounted so rapid clicks never hit a frozen exiting button or drop focus) */}
              <div className="w-full sm:w-auto shrink-0 flex items-center gap-1.5">
                {safeIndex > 0 && (
                  <button
                    type="button"
                    onClick={handlePrev}
                    aria-label="Scène précédente"
                    title="Scène précédente (flèche gauche)"
                    className={`${UI_BUTTONS.base} ${UI_BUTTONS.ghost} shrink-0 w-9 h-9 p-0`}
                  >
                    <ChevronLeft className="w-4 h-4 transition-transform duration-150 group-hover:-translate-x-0.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleNext}
                  className={`${UI_BUTTONS.base} flex-1 sm:flex-initial shrink-0 h-9.5 sm:h-9 px-3.5 text-[13px] ${
                    isLast ? UI_BUTTONS.primary : UI_BUTTONS.glassPrimary
                  }`}
                >
                  {isLast ? (
                    <>
                      <span>{finalCtaLabel}</span>
                      <ArrowRight className="w-3.5 h-3.5 text-emerald-300 transition-transform duration-150 group-hover:translate-x-0.5" />
                    </>
                  ) : (
                    <>
                      <span>Suivant</span>
                      <ChevronRight className="w-3.5 h-3.5 text-slate-400 group-hover:text-white transition-transform duration-150 group-hover:translate-x-0.5" />
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      </footer>
    </motion.div>
  );
}
