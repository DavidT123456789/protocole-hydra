import { useMemo, type CSSProperties } from 'react';
import { motion, useTransform, type MotionValue } from 'motion/react';
import type { DepthLayerId } from '../types';
import { computeLayerOffset } from '../utils/parallaxMath';
import {
  buildRoomDustMotes,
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
}

/**
 * Pure GPU/CSS compositor-driven floating dust motes welded to a 2.5D depth plane
 * with zero requestAnimationFrame overhead and zero per-mote blur filters.
 */
export default function RoomDustLayer({
  planeId,
  zones,
  isStabilized,
  reducedMotion = false,
}: RoomDustLayerProps) {
  const motes = useMemo(() => buildRoomDustMotes(zones), [zones]);

  if (reducedMotion || motes.length === 0) return null;

  return (
    <div
      data-testid={`room-dust-layer-${planeId}`}
      data-dust-stabilized={isStabilized ? 'true' : 'false'}
      aria-hidden="true"
      className="room-dust-layer absolute inset-0 pointer-events-none select-none overflow-hidden mix-blend-screen z-[16]"
    >
      {motes.map((m) => {
        const style = {
          left: `${m.xPct}%`,
          top: `${m.yPct}%`,
          width: `clamp(${m.minPx}px, ${m.sizeCqw}cqw, ${m.maxPx}px)`,
          height: `clamp(${m.minHeightPx}px, ${m.heightCqw}cqw, ${m.maxHeightPx}px)`,
          color: isStabilized ? m.stabilizedColor : m.alertColor,
          animationDuration: `${m.durationSec}s`,
          animationDelay: `${m.delaySec}s`,
          '--op': String(isStabilized ? m.stabilizedOpacity : m.opacity),
          '--tw1': String(m.twinkle1),
          '--tw2': String(m.twinkle2),
          '--r0': `${m.startRotDeg}deg`,
          '--dr': `${m.deltaRotDeg}deg`,
          '--s0': String(m.startScale),
          '--s1': String(m.midScale),
          '--s2': String(m.peakScale),
          '--dx1': `${m.dx1Cqw}cqw`,
          '--dy1': `${m.dy1Cqh}cqh`,
          '--dx2': `${m.dx2Cqw}cqw`,
          '--dy2': `${m.dy2Cqh}cqh`,
          '--dx3': `${m.dx3Cqw}cqw`,
          '--dy3': `${m.dy3Cqh}cqh`,
          '--dx4': `${m.dx4Cqw}cqw`,
          '--dy4': `${m.dy4Cqh}cqh`,
        } as CSSProperties;

        return (
          <span
            key={m.key}
            className={`room-dust-mote room-dust-mote-${m.style}`}
            style={style}
          />
        );
      })}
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
}: ParallaxDustPlaneProps) {
  const x = useTransform(smoothX, (nx) =>
    parallaxDisabled ? 0 : computeLayerOffset(nx, MULTI_PLANE_MAX_SHIFT_X, depth)
  );
  const y = useTransform(smoothY, (ny) =>
    parallaxDisabled ? 0 : computeLayerOffset(ny, MULTI_PLANE_MAX_SHIFT_Y, depth)
  );

  if (reducedMotion || zones.length === 0) return null;

  return (
    <motion.div
      data-parallax-layer={`dust-${planeId}`}
      data-depth={depth}
      style={{
        x,
        y,
        width: '108%',
        height: '108%',
        left: '-4%',
        top: '-4%',
        willChange: parallaxDisabled ? undefined : 'transform',
      }}
      className={`absolute pointer-events-none ${LAYER_Z_INDEX[planeId]}`}
    >
      <RoomDustLayer
        planeId={planeId}
        zones={zones}
        isStabilized={isStabilized}
        reducedMotion={reducedMotion}
      />
    </motion.div>
  );
}
