import { useEffect, useMemo, useRef, useState } from 'react';
import { motion, useTransform, type MotionValue } from 'motion/react';
import type { DepthLayerId } from '../types';
import { computeLayerOffset } from '../utils/parallaxMath';
import {
  buildRoomDustMotes,
  evaluateRoomDustMoteFrame,
  type RoomDustStyle,
  type RoomDustZoneConfig,
} from '../utils/roomDustMath';
import {
  LAYER_Z_INDEX,
  MULTI_PLANE_MAX_SHIFT_X,
  MULTI_PLANE_MAX_SHIFT_Y,
} from './sceneStage/SceneStageHotspots';

export interface RoomDustLayerProps {
  planeId: DepthLayerId;
  zones: readonly RoomDustZoneConfig[];
  isStabilized: boolean;
  reducedMotion?: boolean;
  paused?: boolean;
}

const FRAME_INTERVAL_MS = 33; // ~30 fps cap to spare tablet GPU bandwidth
const MAX_CANVAS_DPR = 1.5;
const SPRITE_SIZE_PX = 24;

const dustSpriteCache = new Map<string, HTMLCanvasElement>();

function getDustSprite(style: RoomDustStyle, color: string): HTMLCanvasElement {
  const key = `${style}:${color}`;
  const cached = dustSpriteCache.get(key);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = SPRITE_SIZE_PX;
  canvas.height = SPRITE_SIZE_PX;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const half = SPRITE_SIZE_PX / 2;
    const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
    if (style === 'crisp') {
      grad.addColorStop(0, color);
      grad.addColorStop(0.34, color);
      ctx.globalAlpha = 1;
      grad.addColorStop(0.64, hexToRgba(color, 0.38));
      grad.addColorStop(1, hexToRgba(color, 0));
    } else {
      grad.addColorStop(0, hexToRgba(color, 0.88));
      grad.addColorStop(0.46, hexToRgba(color, 0.34));
      grad.addColorStop(1, hexToRgba(color, 0));
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, SPRITE_SIZE_PX, SPRITE_SIZE_PX);
  }

  dustSpriteCache.set(key, canvas);
  return canvas;
}

function hexToRgba(color: string, alpha: number): string {
  const trimmed = color.trim();
  const hexMatch = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(trimmed);
  if (!hexMatch) return trimmed;
  const raw = hexMatch[1];
  const full =
    raw.length === 3
      ? raw[0] + raw[0] + raw[1] + raw[1] + raw[2] + raw[2]
      : raw;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/**
 * Single tightly-managed 30fps <canvas> rendering suspended dust motes welded to
 * a 2.5D depth plane. Replaces 52 CSS-animated GPU layers inside mix-blend-screen.
 */
export default function RoomDustLayer({
  planeId,
  zones,
  isStabilized,
  reducedMotion = false,
  paused = false,
}: RoomDustLayerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const motes = useMemo(() => buildRoomDustMotes(zones), [zones]);

  const [size, setSize] = useState({ width: 0, height: 0 });
  const isStabilizedRef = useRef(isStabilized);
  isStabilizedRef.current = isStabilized;
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const elapsedSecRef = useRef(0);
  const redrawRef = useRef<(() => void) | null>(null);
  const resumeRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (reducedMotion || motes.length === 0) return;
    const el = containerRef.current;
    if (!el) return;

    const updateSize = () => {
      const width = el.clientWidth;
      const height = el.clientHeight;
      if (width <= 0 || height <= 0) return;
      setSize((prev) =>
        Math.abs(prev.width - width) < 0.5 && Math.abs(prev.height - height) < 0.5
          ? prev
          : { width, height }
      );
    };

    updateSize();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(updateSize) : null;
    ro?.observe(el);
    return () => ro?.disconnect();
  }, [reducedMotion, motes.length]);

  useEffect(() => {
    if (reducedMotion || motes.length === 0) return;
    const canvas = canvasRef.current;
    if (!canvas || size.width <= 0 || size.height <= 0) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(
      typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1,
      MAX_CANVAS_DPR
    );
    const backingW = Math.max(1, Math.round(size.width * dpr));
    const backingH = Math.max(1, Math.round(size.height * dpr));
    if (canvas.width !== backingW || canvas.height !== backingH) {
      canvas.width = backingW;
      canvas.height = backingH;
    }

    let disposed = false;
    let rafId: number | null = null;
    let lastNowMs = performance.now();
    let lastDrawMs = -Infinity;

    const drawFrame = (elapsedSec: number) => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, size.width, size.height);
      const stabilized = isStabilizedRef.current;

      for (let i = 0; i < motes.length; i++) {
        const frame = evaluateRoomDustMoteFrame(
          motes[i],
          size.width,
          size.height,
          elapsedSec,
          stabilized
        );
        if (frame.opacity <= 0.005 || frame.radiusXPx <= 0.1 || frame.radiusYPx <= 0.1) {
          continue;
        }
        const sprite = getDustSprite(frame.style, frame.color);
        ctx.globalAlpha = frame.opacity;
        ctx.drawImage(
          sprite,
          frame.xPx - frame.radiusXPx,
          frame.yPx - frame.radiusYPx,
          frame.radiusXPx * 2,
          frame.radiusYPx * 2
        );
      }
      ctx.globalAlpha = 1;
    };

    redrawRef.current = () => {
      if (!disposed) drawFrame(elapsedSecRef.current);
    };

    const tick = (nowMs: number) => {
      if (disposed || pausedRef.current) {
        rafId = null;
        return;
      }
      rafId = window.requestAnimationFrame(tick);
      if (document.hidden) {
        lastNowMs = nowMs;
        return;
      }
      if (nowMs - lastDrawMs >= FRAME_INTERVAL_MS) {
        const dtSec = Math.min(0.1, Math.max(0, (nowMs - lastNowMs) / 1000));
        lastNowMs = nowMs;
        lastDrawMs = nowMs;
        elapsedSecRef.current += dtSec;
        drawFrame(elapsedSecRef.current);
      }
    };

    const startLoop = () => {
      if (disposed || pausedRef.current || rafId !== null) return;
      lastNowMs = performance.now();
      lastDrawMs = -Infinity;
      rafId = window.requestAnimationFrame(tick);
    };

    resumeRef.current = startLoop;

    // Immediate frame so motes are visible right away without waiting for RAF
    drawFrame(elapsedSecRef.current);
    if (!pausedRef.current) {
      startLoop();
    }

    return () => {
      disposed = true;
      redrawRef.current = null;
      resumeRef.current = null;
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
    };
  }, [reducedMotion, motes, size.width, size.height]);

  useEffect(() => {
    redrawRef.current?.();
  }, [isStabilized]);

  useEffect(() => {
    if (!paused) {
      resumeRef.current?.();
    }
  }, [paused]);

  if (reducedMotion || motes.length === 0) return null;

  return (
    <div
      ref={containerRef}
      data-testid={`room-dust-layer-${planeId}`}
      data-dust-stabilized={isStabilized ? 'true' : 'false'}
      aria-hidden="true"
      className="absolute inset-0 pointer-events-none select-none overflow-hidden z-[16]"
    >
      <canvas
        ref={canvasRef}
        className="w-full h-full pointer-events-none select-none"
      />
    </div>
  );
}

export interface ParallaxDustPlaneProps {
  planeId: DepthLayerId;
  zones: readonly RoomDustZoneConfig[];
  depth: number;
  smoothX: MotionValue<number>;
  smoothY: MotionValue<number>;
  parallaxDisabled: boolean;
  isStabilized: boolean;
  reducedMotion?: boolean;
  paused?: boolean;
}

/**
 * Dedicated dust-only parallax plane (e.g. close foreground bokeh motes floating
 * in front of the `near` plane) without requiring a backdrop image or altering
 * the room's uniform overscan scale.
 */
export function ParallaxDustPlane({
  planeId,
  zones,
  depth,
  smoothX,
  smoothY,
  parallaxDisabled,
  isStabilized,
  reducedMotion = false,
  paused = false,
}: ParallaxDustPlaneProps) {
  const x = useTransform(smoothX, (nx) =>
    parallaxDisabled ? 0 : computeLayerOffset(nx, MULTI_PLANE_MAX_SHIFT_X, depth)
  );
  const y = useTransform(smoothY, (ny) =>
    parallaxDisabled ? 0 : computeLayerOffset(ny, MULTI_PLANE_MAX_SHIFT_Y, depth)
  );
  const transform = useTransform(
    [x, y],
    ([lx, ly]: number[]) => `translate3d(${lx}px, ${ly}px, 0)`
  );

  if (reducedMotion || zones.length === 0) return null;

  return (
    <motion.div
      data-parallax-layer={`dust-${planeId}`}
      data-depth={depth}
      style={{
        transform,
        backfaceVisibility: 'hidden',
        width: '108%',
        height: '108%',
        left: '-4%',
        top: '-4%',
      }}
      className={`absolute pointer-events-none ${LAYER_Z_INDEX[planeId]}`}
    >
      <RoomDustLayer
        planeId={planeId}
        zones={zones}
        isStabilized={isStabilized}
        reducedMotion={reducedMotion}
        paused={paused}
      />
    </motion.div>
  );
}
