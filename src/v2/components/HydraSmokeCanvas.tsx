import { useEffect, useMemo, useRef, useState } from 'react';
import {
  HYDRA_SCENE_HEIGHT,
  HYDRA_SCENE_WIDTH,
  SMOKE_PUFF_URLS,
  buildSmokePuffDescriptors,
  computeObjectCoverRect,
  computeSmokeCanvasCropRect,
  evaluateSmokePuffFrame,
  getEmittersForPass,
  type CoverRect,
  type SmokePass,
} from '../utils/smokePlumeMath';

export interface HydraSmokeCanvasProps {
  pass: SmokePass;
  reducedMotion?: boolean;
  /** Pauses canvas animation when occluded (e.g., behind splash screen) */
  paused?: boolean;
  /** Draws Frame 0 statically without running the 30fps loop (e.g., during reveal zoom) */
  freezeAnimation?: boolean;
}

const FRAME_INTERVAL_MS = 33; // ~30 fps cap to save tablet GPU bandwidth
const MAX_CANVAS_DPR = 1.5;

const spriteCache = new Map<string, HTMLImageElement>();

function loadSmokeSprite(url: string, onReady: () => void): HTMLImageElement {
  const cached = spriteCache.get(url);
  if (cached) {
    if (!cached.complete) {
      cached.addEventListener('load', onReady, { once: true });
    }
    return cached;
  }

  const img = new Image();
  img.decoding = 'async';
  img.addEventListener('load', onReady, { once: true });
  img.src = url;
  spriteCache.set(url, img);
  return img;
}

/**
 * Single tightly-cropped GPU-friendly <canvas> rendering painted smoke plumes
 * locked to the exact `object-cover object-center` rect of hd-layer-3-hydra.webp (3840x2160).
 * Replaces 128 CSS-animated <img> nodes and 4 full-viewport mask-image render passes
 * that can exhaust mobile/tablet Chromium compositor tile memory.
 */
export default function HydraSmokeCanvas({
  pass,
  reducedMotion = false,
  paused = false,
  freezeAnimation = false,
}: HydraSmokeCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [layout, setLayout] = useState<{
    cover: CoverRect;
    crop: { left: number; top: number; width: number; height: number };
  }>({
    cover: { offsetX: 0, offsetY: 0, drawWidth: 0, drawHeight: 0 },
    crop: { left: 0, top: 0, width: 0, height: 0 },
  });

  const emitters = useMemo(() => getEmittersForPass(pass), [pass]);
  const puffsByEmitter = useMemo(() => {
    const all = buildSmokePuffDescriptors(pass);
    const grouped = new Map<string, typeof all>();
    for (const p of all) {
      const list = grouped.get(p.emitterId);
      if (list) list.push(p);
      else grouped.set(p.emitterId, [p]);
    }
    return grouped;
  }, [pass]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateRect = () => {
      const width = el.clientWidth;
      const height = el.clientHeight;
      if (width <= 0 || height <= 0) return;
      const nextCover = computeObjectCoverRect(
        width,
        height,
        HYDRA_SCENE_WIDTH,
        HYDRA_SCENE_HEIGHT
      );
      const nextCrop = computeSmokeCanvasCropRect(emitters, nextCover, width, height);

      setLayout((prev) =>
        Math.abs(prev.cover.drawWidth - nextCover.drawWidth) < 0.5 &&
        Math.abs(prev.cover.drawHeight - nextCover.drawHeight) < 0.5 &&
        Math.abs(prev.cover.offsetX - nextCover.offsetX) < 0.5 &&
        Math.abs(prev.cover.offsetY - nextCover.offsetY) < 0.5 &&
        Math.abs(prev.crop.left - nextCrop.left) < 0.5 &&
        Math.abs(prev.crop.top - nextCrop.top) < 0.5 &&
        Math.abs(prev.crop.width - nextCrop.width) < 0.5 &&
        Math.abs(prev.crop.height - nextCrop.height) < 0.5
          ? prev
          : { cover: nextCover, crop: nextCrop }
      );
    };

    updateRect();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(updateRect) : null;
    ro?.observe(el);
    return () => ro?.disconnect();
  }, [emitters]);

  const { cover, crop } = layout;
  const isReady = cover.drawWidth > 0 && cover.drawHeight > 0 && crop.width > 0 && crop.height > 0;

  useEffect(() => {
    if (!isReady) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, MAX_CANVAS_DPR);
    const backingW = Math.max(1, Math.round(crop.width * dpr));
    const backingH = Math.max(1, Math.round(crop.height * dpr));
    if (canvas.width !== backingW || canvas.height !== backingH) {
      canvas.width = backingW;
      canvas.height = backingH;
    }

    let disposed = false;
    let rafId = 0;
    let startMs: number | null = null;
    let lastDrawMs = -Infinity;
    let elapsedAtPauseSec = 0;

    const drawFrame = (elapsedSec: number) => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, crop.width, crop.height);

      const relOffsetX = cover.offsetX - crop.left;
      const relOffsetY = cover.offsetY - crop.top;

      for (const emitter of emitters) {
        const emitterPuffs = puffsByEmitter.get(emitter.id);
        if (!emitterPuffs || emitterPuffs.length === 0) continue;

        const mouthClipY = relOffsetY + emitter.y * cover.drawHeight;
        if (mouthClipY <= 0) continue;

        const spawnYPx =
          emitter.startSize * 0.40 * cover.drawWidth + cover.drawWidth * 0.0015;

        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, crop.width, mouthClipY);
        ctx.clip();

        for (const p of emitterPuffs) {
          const sprite = spriteCache.get(p.spriteUrl);
          if (!sprite || !sprite.complete || sprite.naturalWidth === 0) continue;

          const frame = evaluateSmokePuffFrame(
            p,
            spawnYPx,
            cover.drawWidth,
            cover.drawHeight,
            elapsedSec
          );
          if (frame.opacity <= 0.003 || frame.sizePx <= 0.5) continue;

          const drawX = relOffsetX + frame.x;
          const drawY = relOffsetY + frame.y;
          const half = frame.sizePx * 0.5;

          // Skip puffs completely outside the visible crop rect
          if (
            drawX + half < 0 ||
            drawX - half > crop.width ||
            drawY + half < 0 ||
            drawY - half > mouthClipY
          ) {
            continue;
          }

          ctx.save();
          ctx.globalAlpha = frame.opacity;
          ctx.translate(drawX, drawY);
          if (frame.rotationRad !== 0) {
            ctx.rotate(frame.rotationRad);
          }
          if (p.flipX === -1) {
            ctx.scale(-1, 1);
          }
          ctx.drawImage(sprite, -half, -half, frame.sizePx, frame.sizePx);
          ctx.restore();
        }

        ctx.restore();
      }
    };

    const handleSpriteReady = () => {
      if (disposed) return;
      if (paused || reducedMotion || freezeAnimation) {
        if (!paused) drawFrame(elapsedAtPauseSec);
      } else {
        lastDrawMs = -Infinity;
      }
    };

    for (const url of SMOKE_PUFF_URLS) {
      loadSmokeSprite(url, handleSpriteReady);
    }

    if (paused) {
      return () => {
        disposed = true;
      };
    }

    if (reducedMotion || freezeAnimation) {
      drawFrame(0);
      return () => {
        disposed = true;
      };
    }

    // Immediate frame 0 so plumes are visible without waiting for the next 33ms tick
    drawFrame(0);

    const tick = (nowMs: number) => {
      if (disposed) return;
      if (startMs === null) startMs = nowMs;
      if (!document.hidden && nowMs - lastDrawMs >= FRAME_INTERVAL_MS) {
        lastDrawMs = nowMs;
        elapsedAtPauseSec = (nowMs - startMs) / 1000;
        drawFrame(elapsedAtPauseSec);
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      disposed = true;
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [isReady, cover, crop, emitters, puffsByEmitter, paused, reducedMotion, freezeAnimation]);

  return (
    <div
      ref={containerRef}
      data-testid={`hydra-smoke-layer-${pass}`}
      data-smoke-pass={pass}
      data-smoke-ready={isReady ? 'true' : 'false'}
      aria-hidden="true"
      className="absolute inset-0 pointer-events-none select-none overflow-hidden"
    >
      {isReady && (
        <canvas
          ref={canvasRef}
          style={{
            left: `${crop.left}px`,
            top: `${crop.top}px`,
            width: `${crop.width}px`,
            height: `${crop.height}px`,
          }}
          className="absolute pointer-events-none select-none"
        />
      )}
    </div>
  );
}
