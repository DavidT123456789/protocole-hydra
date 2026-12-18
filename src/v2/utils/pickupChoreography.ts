export const DEFAULT_FLIGHT_BOX_SIZE = 128;

export interface Point2D {
  x: number;
  y: number;
}

export interface RectBounds {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface ViewportSize {
  width: number;
  height: number;
}

export interface ArcTrajectory {
  startX: number;
  startY: number;
  midX: number;
  midY: number;
  endX: number;
  endY: number;
}

export interface StowFramePose {
  x: number;
  y: number;
  scale: number;
  rotateDeg: number;
}

/**
 * Returns the center point of a clicked hotspot/prop in viewport pixels,
 * falling back to an upper-center stage anchor if the rect is unavailable.
 */
export function computePickupOrigin(
  sourceRect: RectBounds | null | undefined,
  viewport: ViewportSize
): Point2D {
  if (sourceRect && sourceRect.width > 0 && sourceRect.height > 0) {
    return {
      x: sourceRect.left + sourceRect.width / 2,
      y: sourceRect.top + sourceRect.height / 2,
    };
  }
  return {
    x: viewport.width / 2,
    y: viewport.height * 0.44,
  };
}

/**
 * Computes a gentle, viewport-safe quadratic Bézier trajectory from the
 * showcase hero position into the target inventory dock slot.
 * The control point bows softly above the straight chord without ever
 * overshooting above the top viewport edge (e.g. top-right docks).
 */
export function computeStowTrajectory(
  startRect: RectBounds,
  targetSlotRect: RectBounds,
  minControlY = 36
): ArcTrajectory {
  const startX = startRect.left + startRect.width / 2;
  const startY = startRect.top + startRect.height / 2;
  const endX = targetSlotRect.left + targetSlotRect.width / 2;
  const endY = targetSlotRect.top + targetSlotRect.height / 2;

  const dx = endX - startX;
  const dy = endY - startY;
  const dist = Math.hypot(dx, dy);

  // Subtle natural bow above the direct chord (a quadratic Bézier peaks at ~half the control lift)
  const chordMidX = startX + dx * 0.48;
  const chordMidY = (startY + endY) / 2;
  const bowLift = Math.max(24, Math.min(76, dist * 0.14));
  const rawControlY = chordMidY - bowLift;
  const safeMinY = Math.min(minControlY, startY, endY);
  const midY = Math.max(safeMinY, rawControlY);

  return {
    startX,
    startY,
    midX: chordMidX,
    midY,
    endX,
    endY,
  };
}

/**
 * Computes a crisp, distance-aware flight duration (seconds) so short hops
 * feel snappy and long diagonal travels remain smooth and readable.
 */
export function computeStowDuration(trajectory: ArcTrajectory): number {
  const dist = Math.hypot(
    trajectory.endX - trajectory.startX,
    trajectory.endY - trajectory.startY
  );
  // 0.34s for short flights up to 0.46s for wide desktop diagonals
  const scaled = 0.31 + dist / 4800;
  return Math.max(0.34, Math.min(0.46, Number(scaled.toFixed(3))));
}

/**
 * Evaluates a single continuous point along a quadratic Bézier curve for t in [0, 1].
 * Because a single monotonic easing drives t from 0 -> 1, velocity never drops
 * to zero mid-flight (eliminating any two-beat / waypoint stall).
 */
export function sampleQuadraticBezier(
  trajectory: ArcTrajectory,
  t: number
): Point2D {
  const u = Math.max(0, Math.min(1, t));
  const inv = 1 - u;
  return {
    x: inv * inv * trajectory.startX + 2 * inv * u * trajectory.midX + u * u * trajectory.endX,
    y: inv * inv * trajectory.startY + 2 * inv * u * trajectory.midY + u * u * trajectory.endY,
  };
}

/**
 * Samples the full visual pose (center position, scale, subtle directional tilt,
 * and opacity) of a flying collectible at eased progress t in [0, 1].
 */
export function sampleStowFrame(
  trajectory: ArcTrajectory,
  startScale: number,
  endScale: number,
  t: number
): StowFramePose {
  const u = Math.max(0, Math.min(1, t));
  const { x, y } = sampleQuadraticBezier(trajectory, u);
  const scale = startScale + (endScale - startScale) * u;

  // Subtle aerodynamic lean aligned with horizontal travel, returning smoothly to 0° on arrival
  const dx = trajectory.endX - trajectory.startX;
  const direction = Math.abs(dx) < 8 ? 0 : Math.sign(dx);
  const maxTilt = direction * Math.min(6, Math.abs(dx) * 0.012);
  const rotateDeg = Math.sin(Math.PI * u) * maxTilt;

  return {
    x,
    y,
    scale,
    rotateDeg,
  };
}

/**
 * Computes the starting scale of the FlyingCollectibleOverlay sprite container
 * so handoff from the showcase hero sprite happens with zero visual size jump.
 */
export function computeStowStartScale(
  startRect: RectBounds,
  flightContainerSize = DEFAULT_FLIGHT_BOX_SIZE
): number {
  if (flightContainerSize <= 0) return 1;
  const referenceSize = Math.max(startRect.width, startRect.height);
  if (referenceSize <= 0) return 1;
  return Math.max(0.45, Math.min(2.5, referenceSize / flightContainerSize));
}

/**
 * Computes the end scale so the flying sprite shrinks accurately into the
 * target inventory slot's inner thumbnail (~36px).
 */
export function computeStowEndScale(
  targetSlotRect: RectBounds,
  flightContainerSize = DEFAULT_FLIGHT_BOX_SIZE
): number {
  if (flightContainerSize <= 0) return 0.3;
  const innerThumb = Math.max(24, Math.min(targetSlotRect.width, targetSlotRect.height) * 0.72);
  return Math.max(0.2, Math.min(0.55, innerThumb / flightContainerSize));
}

/**
 * Items that should already be treated as lifted/removed from the 2.5D room stage:
 * already collected items, the item currently being inspected on first discovery,
 * and any items currently flying toward the inventory dock.
 */
export function getWorldHiddenItemIds(
  collectedItems: string[],
  activeDiscoveryItemId: string | null,
  inFlightItemIds: string[]
): string[] {
  const set = new Set<string>(collectedItems);
  if (activeDiscoveryItemId) {
    set.add(activeDiscoveryItemId);
  }
  for (const id of inFlightItemIds) {
    set.add(id);
  }
  return Array.from(set);
}

export type DiscoveryCloseOutcome = 'stow-flight' | 'commit-immediately';

/**
 * Decides whether closing a first-time discovery showcase should launch a
 * visual stow-to-slot flight or commit the item immediately to inventory.
 */
export function resolveDiscoveryCloseAction(params: {
  hasSpriteUrl: boolean;
  prefersReducedMotion: boolean;
  hasTargetSlotRect: boolean;
}): DiscoveryCloseOutcome {
  if (
    params.hasSpriteUrl &&
    !params.prefersReducedMotion &&
    params.hasTargetSlotRect
  ) {
    return 'stow-flight';
  }
  return 'commit-immediately';
}
