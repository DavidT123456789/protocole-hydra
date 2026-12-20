import React, { useEffect, useRef, useState } from 'react';
import {
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
  type MotionValue,
} from 'motion/react';
import type { ParallaxDollyLayerConfig, ParallaxLayer } from '../types';
import {
  TOUCH_PARALLAX_RETURN_DELAY_MS,
  clamp,
  combineParallaxInput,
  computeAmbientDrift,
  computeDollyFadeTiming,
  computeDollyLayerTransform,
  computeLayerOffset,
  computeSafeLayerScale,
  computeTouchDragParallax,
  formatDollyTransformCss,
  hasExceededDragThreshold,
} from '../utils/parallaxMath';

const INTERACTIVE_TOUCH_TARGET_SELECTOR =
  'button, a, input, textarea, select, label, [role="button"], [role="dialog"], [data-no-parallax-drag]';

export type ParallaxCameraStage = 'splash' | 'revealed' | 'diving';

const DEFAULT_REVEAL_PROGRESS = 0.07;
const DEFAULT_REVEAL_DURATION_SEC = 1.35;
const DEFAULT_REVEAL_DELAY_MS = 60;
const DEFAULT_REVEAL_EASE = 'cubic-bezier(0.22, 0.61, 0.36, 1)';
const DEFAULT_DIVE_DURATION_SEC = 0.86;
const DEFAULT_DIVE_EASE = 'cubic-bezier(0.32, 0.04, 0.22, 1)';
const DEFAULT_DIVE_ORIGIN = '50% 50%';

const IDENTITY_TRANSFORM_CSS = 'translate3d(0%, 0%, 0) scale(1)';

interface DollyPlaneFrameProps {
  depth: number;
  config?: ParallaxDollyLayerConfig;
  cameraStage: ParallaxCameraStage;
  animateRevealOnMount: boolean;
  revealProgress: number;
  revealDurationSec: number;
  revealDelayMs: number;
  revealEase: string;
  diveDurationSec: number;
  diveEase: string;
  diveOrigin: string;
  baseOpacity?: number;
  reducedMotion: boolean;
  children: React.ReactNode;
}

function DollyPlaneFrame({
  depth,
  config,
  cameraStage,
  animateRevealOnMount,
  revealProgress,
  revealDurationSec,
  revealDelayMs,
  revealEase,
  diveDurationSec,
  diveEase,
  diveOrigin,
  baseOpacity = 1,
  reducedMotion,
  children,
}: DollyPlaneFrameProps) {
  const frameRef = useRef<HTMLDivElement | null>(null);
  const prevStageRef = useRef<ParallaxCameraStage | null>(null);
  const activeAnimsRef = useRef<Animation[]>([]);
  const clampedOpacity = clamp(baseOpacity, 0, 1);

  useEffect(() => {
    const el = frameRef.current;
    return () => {
      for (const anim of activeAnimsRef.current) {
        anim.cancel();
      }
      activeAnimsRef.current = [];
      prevStageRef.current = null;
      if (el) {
        el.style.transform = '';
      }
    };
  }, []);

  useEffect(() => {
    const el = frameRef.current;
    if (!el) return;

    const computedTransform =
      typeof window !== 'undefined' ? window.getComputedStyle(el).transform : '';
    const currentTransform =
      computedTransform && computedTransform !== 'none'
        ? computedTransform
        : el.style.transform || IDENTITY_TRANSFORM_CSS;

    for (const anim of activeAnimsRef.current) {
      anim.cancel();
    }
    activeAnimsRef.current = [];

    const prevStage = prevStageRef.current;
    prevStageRef.current = cameraStage;

    if (reducedMotion || cameraStage === 'splash') {
      el.style.transform = '';
      el.style.opacity = String(clampedOpacity);
      return;
    }

    if (cameraStage === 'revealed') {
      const revealConfig = config ? { zoomDelta: config.zoomDelta } : undefined;
      const restTransform = formatDollyTransformCss(
        computeDollyLayerTransform(revealProgress, depth, revealConfig, clampedOpacity)
      );
      el.style.opacity = String(clampedOpacity);

      const shouldAnimateReveal =
        prevStage === 'splash' || (prevStage === null && animateRevealOnMount);

      if (shouldAnimateReveal && typeof el.animate === 'function') {
        el.style.transform = currentTransform;
        const anim = el.animate(
          [{ transform: currentTransform }, { transform: restTransform }],
          {
            delay: Math.max(0, Math.round(revealDelayMs)),
            duration: Math.max(1, Math.round(revealDurationSec * 1000)),
            easing: revealEase,
            fill: 'both',
          }
        );
        // Keep fill: 'both' active so Chromium holds the compositor layer at restTransform
        // without a 1-frame re-tiling flash from cancelling the animation on finish.
        activeAnimsRef.current = [anim];
      } else {
        el.style.transform = restTransform;
      }
      return;
    }

    // cameraStage === 'diving'
    const endTransform = formatDollyTransformCss(
      computeDollyLayerTransform(1, depth, config, clampedOpacity)
    );
    const durationMs = Math.max(1, Math.round(diveDurationSec * 1000));

    if (typeof el.animate === 'function') {
      el.style.transform = currentTransform;
      const animations: Animation[] = [
        el.animate(
          [{ transform: currentTransform }, { transform: endTransform }],
          {
            duration: durationMs,
            easing: diveEase,
            fill: 'forwards',
          }
        ),
      ];

      const fade = computeDollyFadeTiming(config, durationMs);
      if (fade) {
        animations.push(
          el.animate(
            [{ opacity: clampedOpacity }, { opacity: 0 }],
            {
              delay: fade.delayMs,
              duration: fade.durationMs,
              easing: 'ease-in-out',
              fill: 'forwards',
            }
          )
        );
      }

      activeAnimsRef.current = animations;
    } else {
      el.style.transform = endTransform;
    }
  }, [
    cameraStage,
    animateRevealOnMount,
    reducedMotion,
    depth,
    config,
    clampedOpacity,
    revealProgress,
    revealDurationSec,
    revealDelayMs,
    revealEase,
    diveDurationSec,
    diveEase,
  ]);

  return (
    <div
      ref={frameRef}
      aria-hidden="true"
      style={{
        transformOrigin: diveOrigin,
        opacity: clampedOpacity,
      }}
      className="absolute inset-0 pointer-events-none select-none"
    >
      {children}
    </div>
  );
}

interface ParallaxPlaneProps {
  layer: ParallaxLayer;
  smoothX: MotionValue<number>;
  smoothY: MotionValue<number>;
  maxShiftX: number;
  maxShiftY: number;
  reducedMotion: boolean;
  fetchPriority?: 'high' | 'low' | 'auto';
  onLayerReady?: (layerId: string) => void;
  onLayerError: (layerId: string) => void;
}

function ParallaxPlane({
  layer,
  smoothX,
  smoothY,
  maxShiftX,
  maxShiftY,
  reducedMotion,
  fetchPriority = 'auto',
  onLayerReady,
  onLayerError,
}: ParallaxPlaneProps) {
  const imgRef = useRef<HTMLImageElement | null>(null);
  const x = useTransform(smoothX, (nx) =>
    reducedMotion ? 0 : computeLayerOffset(nx, maxShiftX, layer.depth)
  );
  const y = useTransform(smoothY, (ny) =>
    reducedMotion ? 0 : computeLayerOffset(ny, maxShiftY, layer.depth)
  );
  const transform = useTransform(
    [x, y],
    ([lx, ly]: number[]) => `translate3d(${lx}px, ${ly}px, 0)`
  );

  const safeScale = reducedMotion
    ? 1
    : computeSafeLayerScale(Math.max(maxShiftX, maxShiftY), layer.depth, 720, layer.scale);
  const overscanPct = safeScale * 100;
  const offsetPct = -((safeScale - 1) * 50);

  const notifyDecoded = (img: HTMLImageElement | null) => {
    if (!onLayerReady) return;
    if (img && typeof img.decode === 'function') {
      img
        .decode()
        .catch(() => {})
        .finally(() => onLayerReady(layer.id));
    } else {
      onLayerReady(layer.id);
    }
  };

  useEffect(() => {
    const img = imgRef.current;
    if (img && img.complete && img.naturalWidth > 0) {
      notifyDecoded(img);
    }
  }, [layer.id, layer.src]);

  return (
    <motion.img
      ref={imgRef}
      src={layer.src}
      alt=""
      aria-hidden="true"
      draggable={false}
      decoding="sync"
      fetchPriority={fetchPriority}
      onLoad={(e) => notifyDecoded(e.currentTarget)}
      onError={() => onLayerError(layer.id)}
      style={{
        transform,
        backfaceVisibility: 'hidden',
        width: `${overscanPct}%`,
        height: `${overscanPct}%`,
        left: `${offsetPct}%`,
        top: `${offsetPct}%`,
        maxWidth: 'none',
      }}
      className={`absolute object-cover object-center pointer-events-none select-none ${layer.className ?? ''}`}
    />
  );
}

interface DepthLockedSlotProps {
  depth: number;
  explicitScale?: number;
  smoothX: MotionValue<number>;
  smoothY: MotionValue<number>;
  maxShiftX: number;
  maxShiftY: number;
  reducedMotion: boolean;
  children: React.ReactNode;
}

function DepthLockedSlot({
  depth,
  explicitScale,
  smoothX,
  smoothY,
  maxShiftX,
  maxShiftY,
  reducedMotion,
  children,
}: DepthLockedSlotProps) {
  const x = useTransform(smoothX, (nx) =>
    reducedMotion ? 0 : computeLayerOffset(nx, maxShiftX, depth)
  );
  const y = useTransform(smoothY, (ny) =>
    reducedMotion ? 0 : computeLayerOffset(ny, maxShiftY, depth)
  );
  const transform = useTransform(
    [x, y],
    ([lx, ly]: number[]) => `translate3d(${lx}px, ${ly}px, 0)`
  );
  const safeScale = reducedMotion
    ? 1
    : computeSafeLayerScale(Math.max(maxShiftX, maxShiftY), depth, 720, explicitScale);
  const overscanPct = safeScale * 100;
  const offsetPct = -((safeScale - 1) * 50);

  return (
    <motion.div
      aria-hidden="true"
      style={{
        transform,
        backfaceVisibility: 'hidden',
        width: `${overscanPct}%`,
        height: `${overscanPct}%`,
        left: `${offsetPct}%`,
        top: `${offsetPct}%`,
      }}
      className="absolute pointer-events-none select-none"
    >
      {children}
    </motion.div>
  );
}

export interface ParallaxBackdrop25DProps {
  layers: ParallaxLayer[];
  fallbackSrc: string;
  maxShiftX?: number;
  maxShiftY?: number;
  /** Active une dérive caméra sinusoïdale douce qui se combine au mouvement du curseur */
  ambientDrift?: boolean;
  ambientAmplitudeX?: number;
  ambientAmplitudeY?: number;
  /** Index de calque avant lequel injecter beforeLayersSlot (ex: 2 = juste derrière HYDRA pour la fumée des cheminées) */
  beforeLayerIndex?: number;
  beforeLayersSlot?: React.ReactNode;
  /** Index de calque après lequel injecter betweenLayersSlot (ex: 2 = entre HYDRA et le fleuve) */
  betweenLayerIndex?: number;
  betweenLayersSlot?: React.ReactNode;
  /** Permet de différer le montage des 5 plans HD le temps que le composite d'accueil peigne en priorité */
  mountLayers?: boolean;
  /** Priorité réseau appliquée aux plans de parallaxe */
  layerFetchPriority?: 'high' | 'low' | 'auto';
  /** État caméra multiplan : splash (repos initial), revealed (premier zoom défloutage), diving (plongée) */
  cameraStage?: ParallaxCameraStage;
  /** Joue le premier zoom de défloutage dès le montage en état 'revealed' (ex: quand mountLayers passe false -> true) */
  animateRevealOnMount?: boolean;
  /** Progression cible [0..1] atteinte après le défloutage */
  revealProgress?: number;
  /** Durée du premier zoom de défloutage en secondes */
  revealDurationSec?: number;
  /** Délai (ms) avant le démarrage du premier zoom de défloutage */
  revealDelayMs?: number;
  /** Courbe CSS easing du premier zoom de défloutage */
  revealEase?: string;
  /** Durée de la plongée en secondes */
  diveDurationSec?: number;
  /** Courbe CSS easing de la plongée WAAPI */
  diveEase?: string;
  /** Point de fuite CSS transform-origin de la caméra multiplan */
  diveOrigin?: string;
  /** Appelé une fois que tous les plans montés sont chargés et décodés */
  onLayersReady?: () => void;
  onFallbackError?: () => void;
  className?: string;
  children?: React.ReactNode;
}

export default function ParallaxBackdrop25D({
  layers,
  fallbackSrc,
  maxShiftX = 18,
  maxShiftY = 10,
  ambientDrift = false,
  ambientAmplitudeX = 0.14,
  ambientAmplitudeY = 0.09,
  beforeLayerIndex,
  beforeLayersSlot,
  betweenLayerIndex,
  betweenLayersSlot,
  mountLayers = true,
  layerFetchPriority = 'auto',
  cameraStage = 'splash',
  animateRevealOnMount = false,
  revealProgress = DEFAULT_REVEAL_PROGRESS,
  revealDurationSec = DEFAULT_REVEAL_DURATION_SEC,
  revealDelayMs = DEFAULT_REVEAL_DELAY_MS,
  revealEase = DEFAULT_REVEAL_EASE,
  diveDurationSec = DEFAULT_DIVE_DURATION_SEC,
  diveEase = DEFAULT_DIVE_EASE,
  diveOrigin = DEFAULT_DIVE_ORIGIN,
  onLayersReady,
  onFallbackError,
  className = '',
  children,
}: ParallaxBackdrop25DProps) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const [hasLayerError, setHasLayerError] = useState(false);
  const isDiving = cameraStage === 'diving';
  const onLayersReadyRef = useRef(onLayersReady);
  onLayersReadyRef.current = onLayersReady;
  const readyLayersRef = useRef<Set<string>>(new Set());
  const reportedReadyRef = useRef(false);

  useEffect(() => {
    readyLayersRef.current.clear();
    reportedReadyRef.current = false;
  }, [mountLayers, layers.length]);

  const markLayerSettled = (layerId: string) => {
    if (reportedReadyRef.current) return;
    readyLayersRef.current.add(layerId);
    if (readyLayersRef.current.size >= layers.length) {
      reportedReadyRef.current = true;
      onLayersReadyRef.current?.();
    }
  };

  const rawPointerRef = useRef({ x: 0, y: 0 });
  const targetX = useMotionValue(0);
  const targetY = useMotionValue(0);

  const smoothX = useSpring(targetX, { stiffness: 95, damping: 24, mass: 0.75 });
  const smoothY = useSpring(targetY, { stiffness: 95, damping: 24, mass: 0.75 });

  useEffect(() => {
    if (!mountLayers || prefersReducedMotion || hasLayerError || layers.length === 0) {
      rawPointerRef.current = { x: 0, y: 0 };
      targetX.set(0);
      targetY.set(0);
      return;
    }

    if (isDiving) {
      return;
    }

    let driftX = 0;
    let driftY = 0;
    let touchReturnTimer: ReturnType<typeof setTimeout> | null = null;
    let touchDrag: {
      pointerId: number;
      startClientX: number;
      startClientY: number;
      startNormX: number;
      startNormY: number;
      isDragging: boolean;
    } | null = null;

    const clearTouchReturnTimer = () => {
      if (touchReturnTimer !== null) {
        clearTimeout(touchReturnTimer);
        touchReturnTimer = null;
      }
    };

    const syncTarget = () => {
      targetX.set(combineParallaxInput(rawPointerRef.current.x, driftX));
      targetY.set(combineParallaxInput(rawPointerRef.current.y, driftY));
    };

    const resetPointer = () => {
      clearTouchReturnTimer();
      touchDrag = null;
      rawPointerRef.current = { x: 0, y: 0 };
      syncTarget();
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.pointerType !== 'touch' || !e.isPrimary || touchDrag !== null) return;
      if (
        e.target instanceof Element &&
        e.target.closest(INTERACTIVE_TOUCH_TARGET_SELECTOR)
      ) {
        return;
      }
      clearTouchReturnTimer();
      touchDrag = {
        pointerId: e.pointerId,
        startClientX: e.clientX,
        startClientY: e.clientY,
        startNormX: rawPointerRef.current.x,
        startNormY: rawPointerRef.current.y,
        isDragging: false,
      };
    };

    const onPointerMove = (e: PointerEvent) => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      if (vw <= 0 || vh <= 0) return;
      if (e.pointerType === 'touch') {
        if (!touchDrag || touchDrag.pointerId !== e.pointerId) return;
        const dx = e.clientX - touchDrag.startClientX;
        const dy = e.clientY - touchDrag.startClientY;
        if (!touchDrag.isDragging) {
          if (!hasExceededDragThreshold(dx, dy)) return;
          touchDrag.isDragging = true;
        }
        rawPointerRef.current = computeTouchDragParallax(
          dx,
          dy,
          vw,
          vh,
          touchDrag.startNormX,
          touchDrag.startNormY
        );
        syncTarget();
        return;
      }
      clearTouchReturnTimer();
      rawPointerRef.current = {
        x: clamp(e.clientX / vw - 0.5, -0.5, 0.5),
        y: clamp(e.clientY / vh - 0.5, -0.5, 0.5),
      };
      syncTarget();
    };

    const onPointerEnd = (e: PointerEvent) => {
      if (e.pointerType !== 'touch') return;
      if (!touchDrag || touchDrag.pointerId !== e.pointerId) return;
      const wasDragging = touchDrag.isDragging;
      touchDrag = null;
      if (wasDragging) {
        clearTouchReturnTimer();
        touchReturnTimer = setTimeout(() => {
          touchReturnTimer = null;
          rawPointerRef.current = { x: 0, y: 0 };
          syncTarget();
        }, TOUCH_PARALLAX_RETURN_DELAY_MS);
      }
    };

    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerup', onPointerEnd, { passive: true });
    window.addEventListener('pointercancel', onPointerEnd, { passive: true });
    document.addEventListener('mouseleave', resetPointer);
    window.addEventListener('blur', resetPointer);

    let rafId = 0;
    let startMs: number | null = null;
    let lastDriftTickMs = 0;

    const isCoarsePointer =
      typeof window !== 'undefined' &&
      Boolean(window.matchMedia?.('(pointer: coarse)').matches);
    const driftScale = isCoarsePointer ? 0.75 : 1;
    const minDriftIntervalMs = isCoarsePointer ? 32 : 0;

    const tickAmbient = (nowMs: number) => {
      if (startMs === null) startMs = nowMs;
      if (!document.hidden && nowMs - lastDriftTickMs >= minDriftIntervalMs) {
        lastDriftTickMs = nowMs;
        const elapsedSec = (nowMs - startMs) / 1000;
        const drift = computeAmbientDrift(
          elapsedSec,
          ambientAmplitudeX * driftScale,
          ambientAmplitudeY * driftScale
        );
        driftX = drift.x;
        driftY = drift.y;
        syncTarget();
      }
      rafId = window.requestAnimationFrame(tickAmbient);
    };

    if (ambientDrift) {
      rafId = window.requestAnimationFrame(tickAmbient);
    }

    return () => {
      clearTouchReturnTimer();
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerEnd);
      window.removeEventListener('pointercancel', onPointerEnd);
      document.removeEventListener('mouseleave', resetPointer);
      window.removeEventListener('blur', resetPointer);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [
    mountLayers,
    prefersReducedMotion,
    hasLayerError,
    layers.length,
    ambientDrift,
    ambientAmplitudeX,
    ambientAmplitudeY,
    isDiving,
    targetX,
    targetY,
  ]);

  const useFallback = hasLayerError || layers.length === 0;

  return (
    <div className={className}>
      {useFallback ? (
        <img
          src={fallbackSrc}
          alt=""
          aria-hidden="true"
          draggable={false}
          decoding="async"
          fetchPriority="high"
          onError={onFallbackError}
          className="w-full h-full object-cover object-center"
        />
      ) : mountLayers ? (
        layers.map((layer, index) => (
          <DollyPlaneFrame
            key={layer.id}
            depth={layer.depth}
            config={layer.dolly}
            cameraStage={cameraStage}
            animateRevealOnMount={animateRevealOnMount}
            revealProgress={revealProgress}
            revealDurationSec={revealDurationSec}
            revealDelayMs={revealDelayMs}
            revealEase={revealEase}
            diveDurationSec={diveDurationSec}
            diveEase={diveEase}
            diveOrigin={diveOrigin}
            baseOpacity={layer.opacity ?? 1}
            reducedMotion={prefersReducedMotion}
          >
            {beforeLayersSlot && beforeLayerIndex === index && (
              <DepthLockedSlot
                depth={layer.depth}
                explicitScale={layer.scale}
                smoothX={smoothX}
                smoothY={smoothY}
                maxShiftX={maxShiftX}
                maxShiftY={maxShiftY}
                reducedMotion={prefersReducedMotion}
              >
                {beforeLayersSlot}
              </DepthLockedSlot>
            )}
            <ParallaxPlane
              layer={layer}
              smoothX={smoothX}
              smoothY={smoothY}
              maxShiftX={maxShiftX}
              maxShiftY={maxShiftY}
              reducedMotion={prefersReducedMotion}
              fetchPriority={layerFetchPriority}
              onLayerReady={markLayerSettled}
              onLayerError={(id) => {
                setHasLayerError(true);
                markLayerSettled(id);
              }}
            />
            {betweenLayersSlot && betweenLayerIndex === index && (
              <DepthLockedSlot
                depth={layer.depth}
                explicitScale={layer.scale}
                smoothX={smoothX}
                smoothY={smoothY}
                maxShiftX={maxShiftX}
                maxShiftY={maxShiftY}
                reducedMotion={prefersReducedMotion}
              >
                {betweenLayersSlot}
              </DepthLockedSlot>
            )}
          </DollyPlaneFrame>
        ))
      ) : null}
      {children}
    </div>
  );
}

