import { useMemo, type CSSProperties } from 'react';
import type { DepthLayerId } from '../types';
import {
  buildRoomVfxSprites,
  computeVfxVisibilityOpacity,
  type RoomVfxEmitterConfig,
} from '../utils/roomVfxMath';

export interface RoomVfxLayerProps {
  planeId: DepthLayerId;
  emitters: readonly RoomVfxEmitterConfig[];
  stage: number;
  reducedMotion?: boolean;
  paused?: boolean;
}

/**
 * Pure GPU/CSS compositor-driven painted VFX sprites (pressurized steam jets,
 * vapor plumes, water spray leaks, and floor splashes) welded directly to a
 * 2.5D room depth plane with zero requestAnimationFrame overhead.
 */
export default function RoomVfxLayer({
  planeId,
  emitters,
  stage,
  reducedMotion = false,
  paused = false,
}: RoomVfxLayerProps) {
  const groups = useMemo(
    () =>
      emitters.map((emitter) => ({
        emitter,
        sprites: buildRoomVfxSprites([emitter]),
      })),
    [emitters]
  );

  if (groups.length === 0) return null;

  return (
    <div
      data-testid={`room-vfx-layer-${planeId}`}
      aria-hidden="true"
      className="absolute inset-0 pointer-events-none select-none overflow-hidden z-[14]"
    >
      {groups.map(({ emitter, sprites }) => {
        const groupOpacity = computeVfxVisibilityOpacity(
          stage,
          emitter.fadeOutAtStage,
          emitter.fadeInAtStage
        );
        const isActive = groupOpacity > 0;
        const playState = reducedMotion || paused || !isActive ? 'paused' : 'running';

        return (
          <div
            key={emitter.id}
            data-vfx-emitter={emitter.id}
            data-vfx-kind={emitter.kind}
            data-vfx-active={isActive ? 'true' : 'false'}
            style={{
              opacity: groupOpacity,
              clipPath: emitter.clipPath,
              WebkitClipPath: emitter.clipPath,
            }}
            className="absolute inset-0 transition-opacity duration-1000 ease-out pointer-events-none"
          >
            {sprites.map((s) => {
              const style = {
                left: `${s.xPct}%`,
                top: `${s.yPct}%`,
                width: `${s.widthPct}%`,
                transformOrigin: `${s.anchorX}% ${s.anchorY}%`,
                animationDuration: `${s.durationSec}s`,
                animationDelay: `${s.delaySec}s`,
                animationPlayState: playState,
                '--ax': `${-s.anchorX}%`,
                '--ay': `${-s.anchorY}%`,
                '--dx': `${s.driftXSelfPct}%`,
                '--dy': `${s.driftYSelfPct}%`,
                '--r0': `${s.angleDeg}deg`,
                '--dr': `${s.deltaRotDeg}deg`,
                '--s0': String(s.startScale),
                '--s1': String(s.midScale),
                '--s2': String(s.endScale),
                '--fx': String(s.flipX),
                '--op': String(s.opacity),
              } as CSSProperties;

              return (
                <img
                  key={s.key}
                  src={s.spriteUrl}
                  alt=""
                  aria-hidden="true"
                  draggable={false}
                  decoding="async"
                  style={style}
                  className={`room-vfx-sprite room-vfx-${s.kind}`}
                />
              );
            })}
          </div>
        );
      })}
    </div>
  );
}
