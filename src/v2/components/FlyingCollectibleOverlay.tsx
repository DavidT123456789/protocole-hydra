import { memo, useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { animate, motion, AnimatePresence } from 'motion/react';
import type { InventoryItemKind } from '../types';
import { EASE_OUT_EXPO } from '../../utils/motion';
import { resolveItemSemanticTone } from '../utils/itemVisualTone';
import {
  DEFAULT_FLIGHT_BOX_SIZE,
  computeStowDuration,
  sampleStowFrame,
} from '../utils/pickupChoreography';

export interface OriginPickupRipple {
  rippleKey: number;
  x: number;
  y: number;
  kind: InventoryItemKind;
}

export interface FlyingCollectible {
  flightKey: number;
  itemId: string;
  spriteUrl: string;
  kind: InventoryItemKind;
  startX: number;
  startY: number;
  midX: number;
  midY: number;
  endX: number;
  endY: number;
  /** Starting scale matching the floating showcase hero sprite size */
  startScale?: number;
  /** Ending scale matching the inventory dock thumbnail size */
  endScale?: number;
}

interface FlyingCollectibleOverlayProps {
  ripples?: OriginPickupRipple[];
  flights: FlyingCollectible[];
  onRippleDone?: (rippleKey: number) => void;
  onLand: (flightKey: number, itemId: string) => void;
}

const FLIGHT_BOX_SIZE = DEFAULT_FLIGHT_BOX_SIZE;
const FLIGHT_HALF = FLIGHT_BOX_SIZE / 2;

/**
 * Single continuous modern easing (no mid-flight stall, smooth immediate departure,
 * silky magnetic settle straight into the inventory slot).
 */
const STOW_FLIGHT_EASE = [0.32, 0.72, 0, 1] as const;

interface StowFlightSpriteProps {
  flight: FlyingCollectible;
  onLand: (flightKey: number, itemId: string) => void;
}

const StowFlightSprite = memo(function StowFlightSprite({
  flight,
  onLand,
}: StowFlightSpriteProps) {
  const nodeRef = useRef<HTMLDivElement | null>(null);
  const onLandRef = useRef(onLand);
  onLandRef.current = onLand;

  const isGold = resolveItemSemanticTone(flight.kind) === 'gold';
  const haloClass = isGold
    ? 'bg-[radial-gradient(circle,rgba(251,191,36,0.34)_0%,rgba(251,191,36,0.08)_50%,transparent_72%)]'
    : 'bg-[radial-gradient(circle,rgba(241,245,249,0.28)_0%,rgba(226,232,240,0.07)_50%,transparent_72%)]';

  const startScale = flight.startScale ?? 1.15;
  const endScale = flight.endScale ?? 0.28;

  useLayoutEffect(() => {
    const el = nodeRef.current;
    if (!el) return;

    const applyPose = (t: number) => {
      const pose = sampleStowFrame(flight, startScale, endScale, t);
      el.style.transform = `translate3d(${pose.x - FLIGHT_HALF}px, ${pose.y - FLIGHT_HALF}px, 0) scale(${pose.scale}) rotate(${pose.rotateDeg.toFixed(2)}deg)`;
    };

    // Paint exact handoff pose before the first frame so there is zero jump
    applyPose(0);

    let cancelled = false;
    let landed = false;
    const duration = computeStowDuration(flight);

    const controls = animate(0, 1, {
      duration,
      ease: STOW_FLIGHT_EASE,
      onUpdate: (latest) => {
        if (!cancelled) {
          applyPose(latest);
        }
      },
      onComplete: () => {
        if (cancelled || landed) return;
        landed = true;
        applyPose(1);
        onLandRef.current(flight.flightKey, flight.itemId);
      },
    });

    return () => {
      cancelled = true;
      controls.stop();
    };
  }, [
    flight.flightKey,
    flight.itemId,
    flight.startX,
    flight.startY,
    flight.midX,
    flight.midY,
    flight.endX,
    flight.endY,
    startScale,
    endScale,
  ]);

  // Transform is managed imperatively in useLayoutEffect so parent re-renders
  // mid-flight never overwrite the live GPU transform back to t = 0.
  return (
    <div
      ref={nodeRef}
      data-testid={`flying-collectible-${flight.itemId}`}
      style={{
        width: FLIGHT_BOX_SIZE,
        height: FLIGHT_BOX_SIZE,
      }}
      className="fixed top-0 left-0 flex items-center justify-center will-change-transform"
    >
      <span
        className={`absolute -inset-4 rounded-full blur-lg ${haloClass}`}
      />
      <img
        src={flight.spriteUrl}
        alt=""
        draggable={false}
        className="relative w-full h-full object-contain drop-shadow-[0_14px_24px_rgba(0,0,0,0.7)] select-none"
      />
    </div>
  );
});

export default function FlyingCollectibleOverlay({
  ripples = [],
  flights,
  onRippleDone,
  onLand,
}: FlyingCollectibleOverlayProps) {
  if (typeof document === 'undefined' || (flights.length === 0 && ripples.length === 0)) {
    return null;
  }

  return createPortal(
    <div
      className="fixed inset-0 z-[115] pointer-events-none overflow-hidden"
      aria-hidden="true"
    >
      {/* Subtle tactile pickup ring at clicked room prop position */}
      <AnimatePresence>
        {ripples.map((ripple) => {
          const isGold = resolveItemSemanticTone(ripple.kind) === 'gold';
          const ringClass = isGold
            ? 'border-amber-300/75 shadow-[0_0_18px_rgba(251,191,36,0.45)]'
            : 'border-white/70 shadow-[0_0_16px_rgba(241,245,249,0.35)]';

          return (
            <motion.div
              key={`ripple-${ripple.rippleKey}`}
              initial={{
                x: ripple.x - 26,
                y: ripple.y - 26,
                scale: 0.45,
                opacity: 0.75,
              }}
              animate={{
                x: ripple.x - 26,
                y: ripple.y - 26,
                scale: 1.85,
                opacity: 0,
              }}
              transition={{ duration: 0.36, ease: EASE_OUT_EXPO }}
              onAnimationComplete={() => onRippleDone?.(ripple.rippleKey)}
              className={`fixed top-0 left-0 w-[52px] h-[52px] rounded-full border ${ringClass}`}
            />
          );
        })}
      </AnimatePresence>

      {/* Single Continuous Quadratic Bézier Stow Flights into Inventory Dock Slot */}
      {flights.map((flight) => (
        <StowFlightSprite
          key={`flight-${flight.flightKey}`}
          flight={flight}
          onLand={onLand}
        />
      ))}
    </div>,
    document.body
  );
}
