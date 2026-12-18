import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import { Volume2, VolumeX, ArrowLeft, Maximize2, Minimize2 } from 'lucide-react';
import type { CinematicSlide, RoomAmbienceMode } from '../types';
import { NaiaAvatar } from '../../components/NaiaAvatar';
import SpeechListenButton, { getSpeechToneForEmotion } from '../../components/SpeechListenButton';
import { soundManager } from '../../utils/soundManager';
import { getNaiaEmotionTheme } from '../../utils/naiaTheme';
import { useNaiaSpeech } from '../../utils/useNaiaSpeech';
import { useFullscreen } from '../../utils/useFullscreen';
import { EASE_OUT_EXPO } from '../../utils/motion';
import { personalizeAgentText } from '../../utils/agentName';
import { BACK_PRIORITY } from '../../utils/keyboardShortcuts';
import { useBackShortcut } from '../../utils/useBackShortcut';
import {
  getCinematicAssetUrls,
  isImageDecoded,
  pinActiveImageUrls,
  preloadImageUrls,
} from '../utils/assetPreloader';
import {
  clampSlideIndex,
  resolveCinematicStackTarget,
  resolveCinematicStep,
  settleCinematicStack,
  type CinematicSlideStack,
} from '../utils/cinematicNavigation';

interface CinematicPlayerProps {
  title: string;
  subtitle?: string;
  agentName?: string;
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
  agentName,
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
  const [readyUrls, setReadyUrls] = useState<Record<string, boolean>>({});
  const decodingUrlsRef = useRef<Set<string>>(new Set());
  const [portraitErrors, setPortraitErrors] = useState<Record<string, boolean>>({});
  const [slideStack, setSlideStack] = useState<CinematicSlideStack | null>(() =>
    slides[0] ? { baseSlideId: slides[0].id, incomingSlideId: null } : null
  );
  const { speechAvailable, isSpeaking, stopSpeech, toggleSpeech } = useNaiaSpeech(isMuted);
  const { isFullscreen, canFullscreen, toggleFullscreen } = useFullscreen();
  const [isTabHidden, setIsTabHidden] = useState(
    () => typeof document !== 'undefined' && document.hidden
  );
  const prefersReducedMotion = useReducedMotion();

  const safeIndex = clampSlideIndex(index, slides.length);
  indexRef.current = safeIndex >= 0 ? safeIndex : 0;

  const currentSlide = safeIndex >= 0 ? slides[safeIndex] : undefined;
  const currentSlideText = currentSlide
    ? personalizeAgentText(currentSlide.text, agentName)
    : '';
  const isLast = safeIndex >= slides.length - 1;

  const slidesById = useMemo(() => {
    const map = new Map<string, CinematicSlide>();
    for (const slide of slides) {
      map.set(slide.id, slide);
    }
    return map;
  }, [slides]);

  const validSlideIds = useMemo(() => new Set(slidesById.keys()), [slidesById]);

  const markSrcReady = useCallback((url: string, imgEl?: HTMLImageElement | null) => {
    if (!url || decodingUrlsRef.current.has(url)) return;
    decodingUrlsRef.current.add(url);
    const finish = () => {
      decodingUrlsRef.current.delete(url);
      setReadyUrls((prev) => (prev[url] ? prev : { ...prev, [url]: true }));
    };
    if (imgEl && typeof imgEl.decode === 'function') {
      imgEl.decode().then(finish).catch(finish);
    } else {
      finish();
    }
  }, []);

  const isUrlReady = useCallback(
    (url: string) => Boolean(readyUrls[url]) || isImageDecoded(url),
    [readyUrls]
  );

  const isSlideReady = useCallback(
    (slide: CinematicSlide) => {
      if (slide.layers && slide.layers.length > 0 && !imgErrors[slide.id]) {
        return slide.layers.every((layer) => isUrlReady(layer.src));
      }
      const src =
        imgErrors[slide.id] && slide.fallbackImageUrl
          ? slide.fallbackImageUrl
          : slide.imageUrl;
      return isUrlReady(src);
    },
    [imgErrors, isUrlReady]
  );

  useEffect(() => {
    completedRef.current = false;
    indexRef.current = 0;
    setIndex(0);
    setSlideStack(slides[0] ? { baseSlideId: slides[0].id, incomingSlideId: null } : null);
  }, [slides]);

  useEffect(() => {
    setSlideStack((prev) =>
      resolveCinematicStackTarget(prev, currentSlide?.id ?? null, validSlideIds)
    );
  }, [currentSlide?.id, validSlideIds]);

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
      if (!currentSlide) return;
      if (currentSlide.speaker === 'hydra') {
        toggleSpeech({
          id: currentSlide.id,
          blocks: [currentSlideText],
          emotion: currentSlide.hydraTone === 'synced' ? 'happy' : 'alert',
          persona: 'hydra',
        });
        return;
      }
      toggleSpeech({
        id: currentSlide.id,
        blocks: [currentSlideText],
        emotion: currentSlide.emotion ?? 'neutral',
        persona: 'naia',
      });
    },
    [currentSlide, currentSlideText, toggleSpeech]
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
    // Pin all slides of this cinematic (3-4 frames) and pre-decode current + next at high priority
    const currentAssets = currentSlide ? getCinematicAssetUrls([currentSlide]) : [];
    const nextSlide = safeIndex >= 0 ? slides[safeIndex + 1] : undefined;
    const nextAssets = nextSlide ? getCinematicAssetUrls([nextSlide]) : [];
    const remainingSlides = slides.filter(
      (_, idx) => idx !== safeIndex && idx !== safeIndex + 1
    );
    const remainingAssets = getCinematicAssetUrls(remainingSlides);

    pinActiveImageUrls([
      ...currentAssets,
      ...nextAssets,
      ...remainingAssets,
      ...(nextRoomAssets ?? []),
    ]);

    const highAssets = [...currentAssets, ...nextAssets];
    if (highAssets.length > 0) {
      preloadImageUrls(highAssets, 'high');
    }
    if (remainingAssets.length > 0) {
      preloadImageUrls(remainingAssets, 'normal');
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

  useBackShortcut(
    () => {
      if (onBack) {
        soundManager.playClick();
        onBack();
      } else if (safeIndex > 0) {
        handlePrev();
      }
      // Consume while fullscreen cinematic is open so underlying views never react
    },
    true,
    BACK_PRIORITY.STATION
  );

  const effectiveStack =
    resolveCinematicStackTarget(slideStack, currentSlide?.id ?? null, validSlideIds);
  const incomingSlideObj = effectiveStack?.incomingSlideId
    ? slidesById.get(effectiveStack.incomingSlideId) ?? null
    : null;
  const incomingSlideReady = incomingSlideObj ? isSlideReady(incomingSlideObj) : false;

  useEffect(() => {
    if (prefersReducedMotion && incomingSlideObj && incomingSlideReady) {
      setSlideStack((prev) => settleCinematicStack(prev, incomingSlideObj.id));
    }
  }, [prefersReducedMotion, incomingSlideObj, incomingSlideReady]);

  if (!currentSlide) return null;

  const renderedSlides: Array<{ slide: CinematicSlide; isIncoming: boolean }> = [];
  const baseSlideObj = effectiveStack ? slidesById.get(effectiveStack.baseSlideId) : undefined;
  if (baseSlideObj) {
    renderedSlides.push({ slide: baseSlideObj, isIncoming: false });
  }
  if (incomingSlideObj && incomingSlideObj.id !== baseSlideObj?.id) {
    renderedSlides.push({ slide: incomingSlideObj, isIncoming: true });
  }
  if (renderedSlides.length === 0) {
    renderedSlides.push({ slide: currentSlide, isIncoming: false });
  }

  const isHydra = currentSlide.speaker === 'hydra';
  const isHydraSynced = isHydra && currentSlide.hydraTone === 'synced';
  const hydraPortraitUrl = isHydraSynced
    ? '/v2/characters/hydra-synced.webp'
    : '/v2/characters/hydra-hostile.webp';
  const naiaEmotion = currentSlide.emotion ?? 'neutral';
  const naiaTheme = getNaiaEmotionTheme(naiaEmotion);

  const cardSurfaceClass = isHydraSynced
    ? 'bg-[#0e1513]/74 bd-chassis border-emerald-400/20'
    : isHydra
    ? 'bg-[#160e12]/76 bd-chassis border-rose-500/22'
    : naiaTheme.cinematicSurface;

  const cardTopLineClass = isHydraSynced
    ? 'via-emerald-400/55'
    : isHydra
    ? 'via-rose-500/55'
    : naiaTheme.deckTopLine;

  const speakerKickerClass = isHydraSynced
    ? 'text-emerald-300'
    : isHydra
    ? 'text-rose-300'
    : naiaTheme.tag;

  const activeDotClass = isHydraSynced
    ? 'bg-emerald-300/85'
    : isHydra
    ? 'bg-rose-400/85'
    : naiaEmotion === 'alert'
    ? 'bg-amber-300/80'
    : naiaEmotion === 'happy'
    ? 'bg-emerald-300/80'
    : naiaEmotion === 'thinking'
    ? 'bg-indigo-300/80'
    : 'bg-cyan-300/80';

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.3, ease: EASE_OUT_EXPO }}
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-[70] bg-[#05070b] flex flex-col justify-between overflow-hidden select-none"
    >
      {/* Fullscreen Animated Storyboard Frame (opaque base + decode-gated crossfade on top) */}
      <div className="absolute inset-0 z-0 isolate overflow-hidden bg-[#05070b]">
        {renderedSlides.map(({ slide, isIncoming }) => {
          const cam = CAMERA_ANIMATIONS[slide.camera];
          const useFallback = Boolean(imgErrors[slide.id] && slide.fallbackImageUrl);
          const slideImageSrc = useFallback && slide.fallbackImageUrl ? slide.fallbackImageUrl : slide.imageUrl;
          const slideReady = isSlideReady(slide);

          return (
            <motion.div
              key={slide.id}
              initial={isIncoming ? { opacity: 0 } : false}
              animate={{ opacity: isIncoming ? (slideReady ? 1 : 0) : 1 }}
              transition={{
                duration: prefersReducedMotion || !isIncoming ? 0 : 0.35,
                ease: EASE_OUT_EXPO,
              }}
              onAnimationComplete={() => {
                if (isIncoming && slideReady) {
                  setSlideStack((prev) => settleCinematicStack(prev, slide.id));
                }
              }}
              className={`absolute inset-0 flex items-center justify-center ${
                isIncoming ? 'z-10' : 'z-0'
              }`}
            >
              {slide.layers && slide.layers.length > 0 && !imgErrors[slide.id] ? (
                slide.layers.map((layer) => {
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
                      ref={(el) => {
                        if (el && el.complete && el.naturalWidth > 0 && !readyUrls[layer.src]) {
                          markSrcReady(layer.src, el);
                        }
                      }}
                      src={layer.src}
                      alt=""
                      aria-hidden="true"
                      draggable={false}
                      decoding="async"
                      fetchPriority="high"
                      onLoad={(e) => markSrcReady(layer.src, e.currentTarget)}
                      onError={() => {
                        setImgErrors((prev) => ({ ...prev, [slide.id]: true }));
                        markSrcReady(layer.src);
                      }}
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
                          : isIncoming && !slideReady
                          ? {
                              scale: initScale,
                              x: `${initX.toFixed(2)}%`,
                              y: `${initY.toFixed(2)}%`,
                            }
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
                  ref={(el) => {
                    if (el && el.complete && el.naturalWidth > 0 && !readyUrls[slideImageSrc]) {
                      markSrcReady(slideImageSrc, el);
                    }
                  }}
                  src={slideImageSrc}
                  alt=""
                  aria-hidden="true"
                  decoding="async"
                  fetchPriority="high"
                  onLoad={(e) => markSrcReady(slideImageSrc, e.currentTarget)}
                  onError={() => {
                    if (!imgErrors[slide.id] && slide.fallbackImageUrl) {
                      setImgErrors((prev) => ({ ...prev, [slide.id]: true }));
                    } else {
                      markSrcReady(slideImageSrc);
                    }
                  }}
                  initial={prefersReducedMotion ? false : cam.initial}
                  animate={
                    prefersReducedMotion
                      ? { scale: 1 }
                      : isIncoming && !slideReady
                      ? cam.initial
                      : cam.animate
                  }
                  transition={{ duration: 9, ease: 'easeOut' }}
                  className="w-full h-full object-cover object-center"
                />
              )}
            </motion.div>
          );
        })}

        {/* Neutral Edge Scrims (preserve full luminance & colorimetry of 4K DA 2 artwork) */}
        <div className="absolute inset-x-0 top-0 z-20 h-28 bg-gradient-to-b from-[#05070b]/72 via-[#05070b]/28 to-transparent pointer-events-none" />
        <div className="absolute inset-x-0 bottom-0 z-20 h-[30%] bg-gradient-to-t from-[#05070b]/80 via-[#05070b]/28 to-transparent pointer-events-none" />
      </div>

      {/* Top Bar */}
      <header className="relative z-20 w-full px-3 py-2.5 md:px-5 md:py-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          {onBack && (
            <button
              type="button"
              onClick={() => {
                soundManager.playClick();
                onBack();
              }}
              title="Retour (Retour arrière / Suppr)"
              className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-full text-xs font-medium text-slate-200/80 hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer drop-shadow-[0_1px_8px_rgba(0,0,0,0.85)]"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Retour</span>
            </button>
          )}
          <div className="min-w-0">
            <p className="text-[10px] sm:text-[11px] font-mono uppercase tracking-[0.2em] text-cyan-300 truncate drop-shadow-[0_1px_8px_rgba(0,0,0,0.85)]">
              {title}
            </p>
            {subtitle && (
              <p className="text-xs text-slate-200/85 truncate hidden sm:block drop-shadow-[0_1px_8px_rgba(0,0,0,0.85)]">{subtitle}</p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={handleSkip}
            className="inline-flex items-center h-8 px-3 rounded-full text-xs font-normal tracking-[0.02em] text-slate-200/80 hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer drop-shadow-[0_1px_8px_rgba(0,0,0,0.85)]"
          >
            Passer
          </button>

          {onToggleMute && (
            <button
              type="button"
              onClick={() => {
                soundManager.playClick();
                onToggleMute();
              }}
              aria-label={isMuted ? 'Activer le son' : 'Couper le son'}
              className={`w-8 h-8 inline-flex items-center justify-center rounded-full transition-colors cursor-pointer drop-shadow-[0_1px_8px_rgba(0,0,0,0.85)] ${
                isMuted
                  ? 'text-rose-300/90 hover:text-rose-200 bg-rose-950/35 hover:bg-rose-950/55'
                  : 'text-slate-200/80 hover:text-white hover:bg-white/[0.08]'
              }`}
            >
              {isMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
            </button>
          )}

          {canFullscreen && (
            <button
              type="button"
              onClick={toggleFullscreen}
              aria-label={isFullscreen ? 'Quitter le plein écran' : 'Passer en plein écran'}
              aria-pressed={isFullscreen}
              title={isFullscreen ? 'Quitter le plein écran' : 'Mode plein écran'}
              className="w-8 h-8 inline-flex items-center justify-center rounded-full text-slate-200/80 hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer drop-shadow-[0_1px_8px_rgba(0,0,0,0.85)]"
            >
              {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            </button>
          )}
        </div>
      </header>

      {/* Bottom Narration Deck (unified with Scene 0 opening dialogue) */}
      <footer className="relative z-20 w-full max-w-3xl mx-auto px-4 sm:px-6 pb-5 sm:pb-7">
        <div className="relative flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-4">
          {/* Free-floating NAÏA outside her dialogue bubble (vanishes when HYDRA takes over) */}
          <AnimatePresence mode="popLayout">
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
              className={`relative overflow-hidden rounded-2xl border transition-colors duration-300 ${cardSurfaceClass}`}
            >
              {/* Top specular hairline */}
              <div
                aria-hidden="true"
                className={`pointer-events-none absolute top-0 inset-x-0 h-px bg-gradient-to-r from-transparent ${cardTopLineClass} to-transparent`}
              />

              {/* Upper Dialogue Body */}
              <div className="relative z-10 px-4 py-3.5 sm:px-5 sm:py-4">
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={currentSlide.id}
                    initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
                    transition={{ duration: 0.18, ease: EASE_OUT_EXPO }}
                    className="flex flex-col sm:flex-row items-start sm:items-center gap-4"
                  >
                    {/* Frameless diegetic emblem for HYDRA terminal intrusion */}
                    {isHydra && (
                      <div className="w-12 h-12 sm:w-14 sm:h-14 shrink-0 flex items-center justify-center">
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
                            className={`w-full h-full object-contain ${
                              isHydraSynced
                                ? 'drop-shadow-[0_4px_14px_rgba(52,211,153,0.35)]'
                                : 'drop-shadow-[0_4px_14px_rgba(244,63,94,0.35)]'
                            }`}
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
                        {speechAvailable && (
                          <>
                            <span className="text-white/20 text-xs select-none" aria-hidden="true">·</span>
                            <SpeechListenButton
                              isSpeaking={isSpeaking}
                              isMuted={isMuted}
                              onToggle={handleToggleSpeech}
                              targetLabel={isHydra ? 'HYDRA' : 'NAÏA'}
                              tone={
                                isHydraSynced
                                  ? 'emerald'
                                  : isHydra
                                  ? 'rose'
                                  : getSpeechToneForEmotion(naiaEmotion)
                              }
                            />
                          </>
                        )}
                      </div>
                      <p className="text-sm sm:text-[15px] text-slate-100/95 leading-relaxed font-sans">
                        {currentSlideText}
                      </p>
                    </div>
                  </motion.div>
                </AnimatePresence>
              </div>

              {/* Integrated Footer Strip (progress dots left, Précédent + Continuer right) */}
              <div className="relative z-10 border-t border-white/[0.07] bg-white/[0.02] px-4 py-2.5 sm:px-5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-1.5" role="group" aria-label="Progression de la scène">
                  {slides.map((s, idx) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => handleGoTo(idx)}
                      aria-label={`Aller à la scène ${idx + 1} sur ${slides.length}`}
                      aria-current={idx === safeIndex ? 'step' : undefined}
                      className={`h-1 rounded-full transition-all duration-300 cursor-pointer ${
                        idx === safeIndex
                          ? `w-4 ${activeDotClass}`
                          : idx < safeIndex
                          ? 'w-1.5 bg-white/40 hover:bg-white/60'
                          : 'w-1.5 bg-white/20 hover:bg-white/45'
                      }`}
                    />
                  ))}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {safeIndex > 0 && (
                    <button
                      type="button"
                      onClick={handlePrev}
                      aria-label="Scène précédente"
                      title="Scène précédente (flèche gauche)"
                      className="text-xs font-normal tracking-[0.02em] text-slate-300/70 hover:text-white px-3 py-1.5 rounded-full hover:bg-white/[0.06] transition-colors cursor-pointer"
                    >
                      Précédent
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleNext}
                    className={
                      isLast
                        ? 'group relative inline-flex items-center justify-center h-8.5 px-5 rounded-full font-medium text-[13px] tracking-[0.02em] text-white/95 hover:text-white bg-emerald-400/[0.14] hover:bg-emerald-400/[0.22] active:bg-emerald-400/[0.11] border border-emerald-300/35 hover:border-emerald-300/55 transition-all duration-200 cursor-pointer whitespace-nowrap select-none focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-emerald-300/60'
                        : 'group relative inline-flex items-center justify-center px-4 py-1.5 rounded-full font-medium text-[13px] tracking-[0.03em] text-white/95 hover:text-white bg-transparent hover:bg-white/[0.06] transition-all duration-200 cursor-pointer whitespace-nowrap select-none focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-cyan-300/60'
                    }
                  >
                    <span>{isLast ? finalCtaLabel : 'Continuer'}</span>
                    {!isLast && (
                      <span
                        aria-hidden="true"
                        className={`pointer-events-none absolute inset-x-3 bottom-0.5 h-px bg-gradient-to-r from-transparent ${cardTopLineClass} to-transparent transition-all duration-200`}
                      />
                    )}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </footer>
    </motion.div>
  );
}
