import React, { useEffect, useRef, useState } from 'react';
import {
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
  type MotionValue,
} from 'motion/react';
import type { ParallaxLayer } from '../types';
import {
  clamp,
  combineParallaxInput,
  computeAmbientDrift,
  computeLayerOffset,
  computeSafeLayerScale,
} from '../utils/parallaxMath';

interface ParallaxPlaneProps {
  layer: ParallaxLayer;
  smoothX: MotionValue<number>;
  smoothY: MotionValue<number>;
  maxShiftX: number;
  maxShiftY: number;
  reducedMotion: boolean;
  fetchPriority?: 'high' | 'low' | 'auto';
  onLayerError: () => void;
}

function ParallaxPlane({
  layer,
  smoothX,
  smoothY,
  maxShiftX,
  maxShiftY,
  reducedMotion,
  fetchPriority = 'auto',
  onLayerError,
}: ParallaxPlaneProps) {
  const x = useTransform(smoothX, (nx) =>
    reducedMotion ? 0 : computeLayerOffset(nx, maxShiftX, layer.depth)
  );
  const y = useTransform(smoothY, (ny) =>
    reducedMotion ? 0 : computeLayerOffset(ny, maxShiftY, layer.depth)
  );

  const safeScale = reducedMotion
    ? 1
    : computeSafeLayerScale(Math.max(maxShiftX, maxShiftY), layer.depth, 720, layer.scale);
  const overscanPct = safeScale * 100;
  const offsetPct = -((safeScale - 1) * 50);

  return (
    <motion.img
      src={layer.src}
      alt=""
      aria-hidden="true"
      draggable={false}
      decoding="async"
      fetchPriority={fetchPriority}
      onError={onLayerError}
      style={{
        x,
        y,
        width: `${overscanPct}%`,
        height: `${overscanPct}%`,
        left: `${offsetPct}%`,
        top: `${offsetPct}%`,
        maxWidth: 'none',
        opacity: layer.opacity ?? 1,
        willChange: reducedMotion ? undefined : 'transform',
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
  const safeScale = reducedMotion
    ? 1
    : computeSafeLayerScale(Math.max(maxShiftX, maxShiftY), depth, 720, explicitScale);
  const overscanPct = safeScale * 100;
  const offsetPct = -((safeScale - 1) * 50);

  return (
    <motion.div
      aria-hidden="true"
      style={{
        x,
        y,
        width: `${overscanPct}%`,
        height: `${overscanPct}%`,
        left: `${offsetPct}%`,
        top: `${offsetPct}%`,
        willChange: reducedMotion ? undefined : 'transform',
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
  onFallbackError,
  className = '',
  children,
}: ParallaxBackdrop25DProps) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const [hasLayerError, setHasLayerError] = useState(false);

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

    let driftX = 0;
    let driftY = 0;

    const syncTarget = () => {
      targetX.set(combineParallaxInput(rawPointerRef.current.x, driftX));
      targetY.set(combineParallaxInput(rawPointerRef.current.y, driftY));
    };

    const resetPointer = () => {
      rawPointerRef.current = { x: 0, y: 0 };
      syncTarget();
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      if (vw <= 0 || vh <= 0) return;
      rawPointerRef.current = {
        x: clamp(e.clientX / vw - 0.5, -0.5, 0.5),
        y: clamp(e.clientY / vh - 0.5, -0.5, 0.5),
      };
      syncTarget();
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('mouseleave', resetPointer);
    window.addEventListener('blur', resetPointer);

    let rafId = 0;
    let startMs: number | null = null;

    const tickAmbient = (nowMs: number) => {
      if (startMs === null) startMs = nowMs;
      if (!document.hidden) {
        const elapsedSec = (nowMs - startMs) / 1000;
        const drift = computeAmbientDrift(elapsedSec, ambientAmplitudeX, ambientAmplitudeY);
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
      window.removeEventListener('pointermove', onPointerMove);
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
          <React.Fragment key={layer.id}>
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
              onLayerError={() => setHasLayerError(true)}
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
          </React.Fragment>
        ))
      ) : null}
      {children}
    </div>
  );
}

