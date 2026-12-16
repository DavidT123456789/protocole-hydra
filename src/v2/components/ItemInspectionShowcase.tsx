import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  motion,
  AnimatePresence,
  useAnimate,
  useMotionValue,
  useSpring,
  useReducedMotion,
} from 'motion/react';
import {
  KeyRound,
  FileText,
  Compass,
  ArrowDownToLine,
} from 'lucide-react';
import type { InventoryItem } from '../types';
import { EASE_IN_OUT, EASE_OUT_EXPO } from '../../utils/motion';
import { soundManager } from '../../utils/soundManager';
import { useNaiaSpeech } from '../../utils/useNaiaSpeech';
import SpeechListenButton, { type SpeechButtonTone } from '../../components/SpeechListenButton';
import { computeLiftOffset, type Point2D, type RectBounds } from '../utils/pickupChoreography';
import { linkGlossaryTermsInText } from '../utils/inlineGlossary';
import { resolveItemSemanticTone } from '../utils/itemVisualTone';

export type ShowcaseMode = 'discovery' | 'inspect';

export interface ItemInspectionShowcaseProps {
  item: InventoryItem | null;
  mode: ShowcaseMode;
  /** Exact viewport center of the clicked world prop/hotspot during first-time discovery */
  origin?: Point2D | null;
  isMuted?: boolean;
  /** Called when user closes or stows the item; passes live hero sprite rect for seamless stow-to-slot handoff */
  onClose: (heroSpriteRect?: RectBounds) => void;
}

const KIND_COPY = {
  key: {
    label: 'Objet clé',
    discoveryLabel: 'Nouvel objet clé',
  },
  clue: {
    label: 'Indice',
    discoveryLabel: 'Nouvel indice',
  },
  lore: {
    label: 'Archive',
    discoveryLabel: 'Nouvelle archive',
  },
} as const;

const TONE_STYLES = {
  gold: {
    kickerText: 'text-amber-300/90',
    ambientGlow:
      'bg-[radial-gradient(circle_at_center,rgba(251,191,36,0.14)_0%,rgba(251,191,36,0.04)_48%,transparent_72%)]',
    divider: 'bg-amber-300/45',
    tipIcon: 'text-amber-300',
    tipText: 'text-slate-100/95',
    discoveryBtn:
      'bg-amber-400/14 hover:bg-amber-400/22 active:bg-amber-400/26 text-amber-100 border border-amber-300/45 hover:border-amber-300/65',
    iconColor: 'text-amber-300',
  },
  neutral: {
    kickerText: 'text-slate-400',
    ambientGlow:
      'bg-[radial-gradient(circle_at_center,rgba(226,232,240,0.11)_0%,rgba(226,232,240,0.03)_48%,transparent_72%)]',
    divider: 'bg-white/20',
    tipIcon: 'text-slate-400',
    tipText: 'text-slate-300/95',
    discoveryBtn:
      'bg-white/[0.10] hover:bg-white/[0.16] active:bg-white/[0.20] text-white border border-white/25 hover:border-white/40',
    iconColor: 'text-slate-200',
  },
  emerald: {
    kickerText: 'text-emerald-300/90',
    ambientGlow:
      'bg-[radial-gradient(circle_at_center,rgba(16,185,129,0.12)_0%,transparent_72%)]',
    divider: 'bg-emerald-400/40',
    tipIcon: 'text-emerald-300',
    tipText: 'text-slate-200',
    discoveryBtn:
      'bg-emerald-400/14 hover:bg-emerald-400/22 text-emerald-100 border border-emerald-400/40',
    iconColor: 'text-emerald-300',
  },
} as const;

interface FloatingHeroStageProps {
  item: InventoryItem;
  mode: ShowcaseMode;
  origin?: Point2D | null;
  prefersReducedMotion: boolean;
  isStowingOut: boolean;
  heroImgRef: React.RefObject<HTMLDivElement | null>;
}

function FloatingHeroStage({
  item,
  mode,
  origin,
  prefersReducedMotion,
  isStowingOut,
  heroImgRef,
}: FloatingHeroStageProps) {
  const tone = TONE_STYLES[resolveItemSemanticTone(item.kind)];
  const [heroScope, animateHero] = useAnimate();
  const [liftSettled, setLiftSettled] = useState(
    mode !== 'discovery' || !origin || prefersReducedMotion
  );

  // Subtle interactive 3D artifact tilt on pointer hover
  const rawRotateX = useMotionValue(0);
  const rawRotateY = useMotionValue(0);
  const rotateX = useSpring(rawRotateX, { stiffness: 220, damping: 24, mass: 0.6 });
  const rotateY = useSpring(rawRotateY, { stiffness: 220, damping: 24, mass: 0.6 });

  const ItemFallbackIcon =
    item.kind === 'key' ? KeyRound : item.kind === 'lore' ? Compass : FileText;

  useLayoutEffect(() => {
    const el = heroScope.current;
    if (!el) return;

    if (mode === 'discovery' && origin && !prefersReducedMotion) {
      setLiftSettled(false);
      const restingRect = el.getBoundingClientRect();
      const delta = computeLiftOffset(origin, restingRect);

      const controls = animateHero(
        el,
        {
          x: [delta.x, delta.x * 0.24, 0],
          y: [delta.y, Math.min(delta.y, 0) - 30, 0],
          scale: [0.38, 1.05, 1],
          rotate: [-8, 3, 0],
          opacity: [0.9, 1, 1],
        },
        {
          duration: 0.44,
          times: [0, 0.58, 1],
          ease: EASE_OUT_EXPO,
        }
      );

      let cancelled = false;
      controls.then(() => {
        if (!cancelled) setLiftSettled(true);
      });
      return () => {
        cancelled = true;
        controls.stop();
      };
    }

    setLiftSettled(true);
    if (!prefersReducedMotion) {
      const controls = animateHero(
        el,
        {
          scale: [0.92, 1],
          y: [8, 0],
          opacity: [0, 1],
        },
        {
          duration: 0.2,
          ease: EASE_OUT_EXPO,
        }
      );
      return () => controls.stop();
    }
  }, [item.id, mode, origin, prefersReducedMotion, animateHero, heroScope]);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (prefersReducedMotion || !liftSettled) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const normX = (e.clientX - rect.left) / rect.width - 0.5;
    const normY = (e.clientY - rect.top) / rect.height - 0.5;
    rawRotateY.set(normX * 24);
    rawRotateX.set(-normY * 20);
  };

  const handlePointerLeave = () => {
    rawRotateX.set(0);
    rawRotateY.set(0);
  };

  return (
    <div
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      className="relative z-20 shrink-0 flex flex-col items-center justify-center w-52 h-52 sm:w-64 sm:h-64 md:w-72 md:h-72 select-none"
      style={{ perspective: 820 }}
    >
      {/* Whisper-soft radial lift behind the illustration (no neon halo, no reticle rings) */}
      <motion.div
        aria-hidden="true"
        initial={{ opacity: 0, scale: 0.8 }}
        animate={{
          opacity: isStowingOut ? 0 : 1,
          scale: isStowingOut ? 0.72 : 1,
        }}
        transition={{
          duration: isStowingOut ? 0.14 : 0.36,
          delay: isStowingOut ? 0 : mode === 'discovery' ? 0.1 : 0.02,
          ease: EASE_OUT_EXPO,
        }}
        className={`pointer-events-none absolute inset-0 -m-6 rounded-full blur-3xl ${tone.ambientGlow}`}
      />

      {/* Floating Frameless Object Sprite */}
      <div
        ref={(node) => {
          (heroScope as React.MutableRefObject<HTMLDivElement | null>).current = node;
          (heroImgRef as React.MutableRefObject<HTMLDivElement | null>).current = node;
        }}
        data-testid="showcase-floating-object"
        className="relative z-10 w-44 h-44 sm:w-56 sm:h-56 md:w-64 md:h-64 flex items-center justify-center will-change-transform"
        style={{
          opacity: isStowingOut ? 0 : undefined,
        }}
      >
        <motion.div
          animate={
            liftSettled && !prefersReducedMotion && !isStowingOut
              ? { y: [0, -6, 0] }
              : { y: 0 }
          }
          transition={
            liftSettled && !prefersReducedMotion && !isStowingOut
              ? { duration: 3.8, repeat: Infinity, ease: 'easeInOut' }
              : { duration: 0.2 }
          }
          style={{
            rotateX: prefersReducedMotion ? 0 : rotateX,
            rotateY: prefersReducedMotion ? 0 : rotateY,
            transformStyle: 'preserve-3d',
          }}
          className="w-full h-full flex items-center justify-center"
        >
          {item.spriteUrl ? (
            <img
              src={item.spriteUrl}
              alt={item.name}
              draggable={false}
              className="w-full h-full object-contain drop-shadow-[0_24px_34px_rgba(0,0,0,0.85)] select-none pointer-events-none"
            />
          ) : (
            <ItemFallbackIcon
              className={`w-20 h-20 ${tone.iconColor} drop-shadow-[0_20px_28px_rgba(0,0,0,0.85)]`}
            />
          )}
        </motion.div>
      </div>

      {/* Subtle grounded shadow underneath the floating artifact */}
      <motion.div
        aria-hidden="true"
        initial={{ opacity: 0, scaleX: 0.55 }}
        animate={
          isStowingOut
            ? { opacity: 0, scaleX: 0.4 }
            : liftSettled && !prefersReducedMotion
            ? { opacity: [0.46, 0.26, 0.46], scaleX: [1, 0.86, 1] }
            : { opacity: 0.4, scaleX: 0.94 }
        }
        transition={
          isStowingOut
            ? { duration: 0.12 }
            : liftSettled && !prefersReducedMotion
            ? { duration: 3.8, repeat: Infinity, ease: 'easeInOut' }
            : { duration: 0.26, delay: mode === 'discovery' ? 0.16 : 0.04 }
        }
        className="pointer-events-none absolute -bottom-1 w-28 sm:w-32 h-3 rounded-full bg-black/75 blur-md"
      />
    </div>
  );
}

export default function ItemInspectionShowcase({
  item,
  mode,
  origin = null,
  isMuted,
  onClose,
}: ItemInspectionShowcaseProps) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const effectiveMuted = isMuted ?? soundManager.isMuted;
  const { speechAvailable, isSpeaking, stopSpeech, toggleSpeech } = useNaiaSpeech(effectiveMuted);
  const heroImgRef = useRef<HTMLDivElement | null>(null);
  const primaryActionRef = useRef<HTMLButtonElement | null>(null);
  const [isStowingOut, setIsStowingOut] = useState(false);

  useEffect(() => {
    stopSpeech();
    return () => stopSpeech();
  }, [item?.id, mode, effectiveMuted, stopSpeech]);

  // Reset handoff flag and focus primary CTA cleanly for keyboard Enter/Space flow
  useEffect(() => {
    setIsStowingOut(false);
    if (!item) return;
    let raf2 = 0;
    const raf1 = window.requestAnimationFrame(() => {
      raf2 = window.requestAnimationFrame(() => {
        primaryActionRef.current?.focus({ preventScroll: true });
      });
    });
    return () => {
      window.cancelAnimationFrame(raf1);
      if (raf2) window.cancelAnimationFrame(raf2);
    };
  }, [item?.id, mode]);

  const triggerClose = () => {
    if (!item) return;
    stopSpeech();
    const rect = heroImgRef.current?.getBoundingClientRect();
    const snapshotRect: RectBounds | undefined =
      rect && rect.width > 0 && rect.height > 0
        ? {
            left: rect.left,
            top: rect.top,
            width: rect.width,
            height: rect.height,
          }
        : undefined;

    if (mode === 'discovery' && !prefersReducedMotion) {
      setIsStowingOut(true);
    }
    onClose(snapshotRect);
  };

  const triggerCloseRef = useRef(triggerClose);
  triggerCloseRef.current = triggerClose;

  useEffect(() => {
    if (!item) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !e.defaultPrevented) {
        e.stopPropagation();
        triggerCloseRef.current();
      }
    };
    document.addEventListener('keydown', handleEsc);
    return () => document.removeEventListener('keydown', handleEsc);
  }, [item]);

  if (typeof document === 'undefined') return null;

  return createPortal(
    <AnimatePresence>
      {item && (() => {
        const copy = KIND_COPY[item.kind];
        const semanticTone = resolveItemSemanticTone(item.kind);
        const tone = TONE_STYLES[semanticTone];
        const speechTone: SpeechButtonTone =
          semanticTone === 'gold'
            ? 'amber'
            : semanticTone === 'emerald'
            ? 'emerald'
            : 'cyan';
        const isDiscovery = mode === 'discovery';
        const textDelay = isDiscovery && !prefersReducedMotion ? 0.1 : 0;
        const linkedTerms = new Set<string>();
        const detailContent = linkGlossaryTermsInText(
          item.detail,
          undefined,
          linkedTerms
        );
        const hintTipContent =
          !isDiscovery && item.hintTip
            ? linkGlossaryTermsInText(item.hintTip, undefined, linkedTerms)
            : null;

        return (
          <motion.div
            key={`showcase-backdrop-${item.id}`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1, transition: { duration: 0.22, ease: 'easeOut' } }}
            exit={{ opacity: 0, transition: { duration: 0.15, ease: 'easeIn' } }}
            onClick={triggerClose}
            role="dialog"
            aria-modal="true"
            aria-label={item.name}
            data-showcase-mode={mode}
            className="fixed inset-0 z-[95] flex items-center justify-center p-5 sm:p-8 bg-[radial-gradient(ellipse_at_center,rgba(9,13,22,0.84)_0%,rgba(3,6,11,0.94)_100%)] backdrop-blur-[3px] overflow-y-auto"
          >
            {/* Frameless AAA Split Stage: Large BD Artifact Left · Clean Typography Right */}
            <div
              onClick={(e) => e.stopPropagation()}
              className="relative flex flex-col md:flex-row items-center justify-center gap-6 sm:gap-8 md:gap-14 w-full max-w-[820px] my-auto py-4"
            >
              {/* Left: Frameless Floating BD Object */}
              <FloatingHeroStage
                item={item}
                mode={mode}
                origin={origin}
                prefersReducedMotion={prefersReducedMotion}
                isStowingOut={isStowingOut}
                heroImgRef={heroImgRef}
              />

              {/* Right: Bare Editorial Typography directly over the vignette (no modal card) */}
              <motion.div
                initial={
                  prefersReducedMotion
                    ? { opacity: 1 }
                    : { opacity: 0, x: 14 }
                }
                animate={{
                  opacity: 1,
                  x: 0,
                  transition: {
                    duration: isDiscovery ? 0.28 : 0.2,
                    delay: textDelay,
                    ease: EASE_OUT_EXPO,
                  },
                }}
                exit={{
                  opacity: 0,
                  x: 8,
                  transition: { duration: 0.14, ease: EASE_IN_OUT },
                }}
                className="group flex-1 min-w-0 max-w-[420px] text-center md:text-left"
              >
                <div className="flex items-center justify-center md:justify-start gap-2">
                  <p
                    className={`text-[11px] font-mono uppercase tracking-[0.16em] ${tone.kickerText}`}
                  >
                    {isDiscovery ? copy.discoveryLabel : copy.label}
                  </p>
                  {speechAvailable && (
                    <SpeechListenButton
                      compact
                      revealOnHover
                      isSpeaking={isSpeaking}
                      isMuted={effectiveMuted}
                      tone={speechTone}
                      targetLabel="cette fiche"
                      onToggle={() =>
                        toggleSpeech({
                          id: `showcase-${item.id}`,
                          blocks: [
                            item.name,
                            item.detail,
                            !isDiscovery && item.hintTip ? item.hintTip : '',
                          ].filter(Boolean),
                          emotion: 'neutral',
                          persona: 'naia',
                        })
                      }
                    />
                  )}
                </div>

                <h3 className="mt-2 font-display text-[26px] sm:text-[32px] font-bold text-[#f7f3eb] tracking-[0.015em] leading-[1.12] text-balance drop-shadow-[0_2px_12px_rgba(0,0,0,0.75)]">
                  {item.name}
                </h3>

                <div
                  aria-hidden="true"
                  className={`my-4 h-px w-12 mx-auto md:mx-0 ${tone.divider}`}
                />

                <p className="text-[15px] sm:text-base text-slate-200/95 leading-relaxed drop-shadow-[0_1px_6px_rgba(0,0,0,0.7)]">
                  {detailContent}
                </p>

                {hintTipContent && (
                  <p
                    className={`mt-4 pt-3.5 border-t border-white/[0.10] text-[13.5px] sm:text-sm leading-relaxed ${tone.tipText}`}
                  >
                    {hintTipContent}
                  </p>
                )}

                <div className="mt-6 flex items-center justify-center md:justify-start gap-4">
                  <button
                    ref={primaryActionRef}
                    autoFocus
                    type="button"
                    onClick={triggerClose}
                    className={`inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2 text-[13px] font-semibold tracking-wide transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-white/45 ${
                      isDiscovery
                        ? tone.discoveryBtn
                        : 'bg-white/[0.07] hover:bg-white/[0.14] active:bg-white/[0.18] text-slate-100 border border-white/15 hover:border-white/30'
                    }`}
                  >
                    {isDiscovery ? (
                      <>
                        <span>Ranger dans l'inventaire</span>
                        <ArrowDownToLine className="w-4 h-4 shrink-0" />
                      </>
                    ) : (
                      <span>Fermer</span>
                    )}
                  </button>

                  <span className="hidden sm:inline font-mono text-[11px] text-slate-500 select-none">
                    Échap
                  </span>
                </div>
              </motion.div>
            </div>
          </motion.div>
        );
      })()}
    </AnimatePresence>,
    document.body
  );
}
