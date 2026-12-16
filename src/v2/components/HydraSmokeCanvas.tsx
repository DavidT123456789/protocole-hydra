import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import {
  HYDRA_SCENE_HEIGHT,
  HYDRA_SCENE_WIDTH,
  buildSmokePuffDescriptors,
  computeObjectCoverRect,
  type CoverRect,
  type SmokePass,
} from '../utils/smokePlumeMath';

export interface HydraSmokeCanvasProps {
  pass: SmokePass;
  reducedMotion?: boolean;
  /** Pauses CSS animation when occluded (e.g., behind splash screen) */
  paused?: boolean;
}

/**
 * Pure GPU/compositor-driven painted smoke plumes locked to the exact
 * `object-cover object-center` rect of hd-layer-3-hydra.webp (2805x1440).
 * Zero requestAnimationFrame loop and zero canvas re-rasterization per frame.
 */
export default function HydraSmokeCanvas({
  pass,
  reducedMotion = false,
  paused = false,
}: HydraSmokeCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [cover, setCover] = useState<CoverRect>({
    offsetX: 0,
    offsetY: 0,
    drawWidth: 0,
    drawHeight: 0,
  });

  const puffs = useMemo(() => buildSmokePuffDescriptors(pass), [pass]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateRect = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const next = computeObjectCoverRect(
        rect.width,
        rect.height,
        HYDRA_SCENE_WIDTH,
        HYDRA_SCENE_HEIGHT
      );
      setCover((prev) =>
        Math.abs(prev.drawWidth - next.drawWidth) < 0.5 &&
        Math.abs(prev.drawHeight - next.drawHeight) < 0.5 &&
        Math.abs(prev.offsetX - next.offsetX) < 0.5 &&
        Math.abs(prev.offsetY - next.offsetY) < 0.5
          ? prev
          : next
      );
    };

    updateRect();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(updateRect) : null;
    ro?.observe(el);
    return () => ro?.disconnect();
  }, []);

  const isReady = cover.drawWidth > 0 && cover.drawHeight > 0;
  const playState = reducedMotion || paused ? 'paused' : 'running';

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
        <div
          style={{
            left: `${cover.offsetX}px`,
            top: `${cover.offsetY}px`,
            width: `${cover.drawWidth}px`,
            height: `${cover.drawHeight}px`,
          }}
          className="absolute pointer-events-none select-none"
        >
          {puffs.map((p) => {
            const dxPx = (p.driftXFrac * cover.drawWidth).toFixed(1);
            const dyPx = (p.driftYFrac * cover.drawHeight).toFixed(1);
            const swayPx = (p.swayFrac * cover.drawWidth).toFixed(1);
            const s0 = p.startScale.toFixed(3);
            const s1 = (p.startScale + (p.endScale - p.startScale) * 0.04).toFixed(3);
            const s2 = (p.startScale + (p.endScale - p.startScale) * 0.34).toFixed(3);
            const s3 = (p.startScale + (p.endScale - p.startScale) * 0.68).toFixed(3);
            const s4 = (p.startScale + (p.endScale - p.startScale) * 0.90).toFixed(3);
            const s5 = p.endScale.toFixed(3);

            const style = {
              left: `${(p.originX * 100).toFixed(3)}%`,
              top: `${(p.originY * 100).toFixed(3)}%`,
              width: `${(p.boxWidthFrac * 100).toFixed(3)}%`,
              animationDuration: `${p.durationSec}s`,
              animationDelay: `${p.delaySec}s`,
              animationPlayState: playState,
              '--dx': `${dxPx}px`,
              '--dy': `${dyPx}px`,
              '--sway': `${swayPx}px`,
              '--s0': s0,
              '--s1': s1,
              '--s2': s2,
              '--s3': s3,
              '--s4': s4,
              '--s5': s5,
              '--r0': `${p.startRotDeg}deg`,
              '--dr': `${p.deltaRotDeg}deg`,
              '--fx': String(p.flipX),
              '--op': String(p.opacity),
            } as CSSProperties;

            return (
              <img
                key={p.key}
                src={p.spriteUrl}
                alt=""
                aria-hidden="true"
                draggable={false}
                decoding="async"
                style={style}
                className="hydra-smoke-puff"
              />
            );
          })}
        </div>
      )}
    </div>
  );
}
