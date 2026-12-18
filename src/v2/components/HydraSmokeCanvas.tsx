import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import {
  HYDRA_SCENE_HEIGHT,
  HYDRA_SCENE_WIDTH,
  buildSmokePuffDescriptors,
  computeObjectCoverRect,
  getEmittersForPass,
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
 * `object-cover object-center` rect of hd-layer-3-hydra.webp (3840x2160).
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
      const next = computeObjectCoverRect(
        width,
        height,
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
          {emitters.map((emitter) => {
            const emitterPuffs = puffsByEmitter.get(emitter.id) ?? [];
            // Feathered vertical mask matching the dark oval chimney mouth:
            // completely hidden below the front lip, softly emerging across the mouth opening
            const maskBottomPct = Math.max(0, (1 - (emitter.y + 0.0025)) * 100).toFixed(3);
            const maskTopPct = Math.max(0, (1 - (emitter.y - 0.0020)) * 100).toFixed(3);
            const mouthMask = `linear-gradient(to top, transparent 0%, transparent ${maskBottomPct}%, black ${maskTopPct}%, black 100%)`;
            // Spawn each puff completely below the mask lip (proportionally scaled) so wraparound is never visible
            const spawnYPx = (emitter.startSize * 0.40 * cover.drawWidth + cover.drawWidth * 0.0015).toFixed(1);
            return (
              <div
                key={emitter.id}
                style={{
                  maskImage: mouthMask,
                  WebkitMaskImage: mouthMask,
                }}
                className="absolute inset-0 pointer-events-none select-none"
              >
                {emitterPuffs.map((p) => {
                  const dxPx = (p.driftXFrac * cover.drawWidth).toFixed(1);
                  const dyPx = (p.driftYFrac * cover.drawHeight).toFixed(1);
                  const swayPx = (p.swayFrac * cover.drawWidth).toFixed(1);
                  const s0 = p.startScale.toFixed(3);
                  const s1 = (p.startScale + (p.endScale - p.startScale) * 0.07).toFixed(3);
                  const s2 = (p.startScale + (p.endScale - p.startScale) * 0.28).toFixed(3);
                  const s3 = (p.startScale + (p.endScale - p.startScale) * 0.60).toFixed(3);
                  const s4 = (p.startScale + (p.endScale - p.startScale) * 0.86).toFixed(3);
                  const s5 = p.endScale.toFixed(3);

                  const style = {
                    left: `${(p.originX * 100).toFixed(3)}%`,
                    top: `${(p.originY * 100).toFixed(3)}%`,
                    width: `${(p.boxWidthFrac * 100).toFixed(3)}%`,
                    animationDuration: `${p.durationSec}s`,
                    animationDelay: `${p.delaySec}s`,
                    animationPlayState: playState,
                    '--spawn-y': `${spawnYPx}px`,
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
            );
          })}
        </div>
      )}
    </div>
  );
}
