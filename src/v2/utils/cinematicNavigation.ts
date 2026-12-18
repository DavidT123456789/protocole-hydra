export type CinematicStepAction = 'next' | 'prev' | 'goto';

export interface CinematicStepResult {
  nextIndex: number;
  shouldComplete: boolean;
  changed: boolean;
}

/**
 * Clamps any slide index strictly within valid bounds [0, slideCount - 1].
 * Returns -1 only when the slide list is empty.
 */
export function clampSlideIndex(index: number, slideCount: number): number {
  if (!Number.isFinite(slideCount) || slideCount <= 0) {
    return -1;
  }
  const maxIndex = Math.floor(slideCount) - 1;
  if (!Number.isFinite(index)) {
    return 0;
  }
  const normalized = Math.trunc(index);
  if (normalized < 0) return 0;
  if (normalized > maxIndex) return maxIndex;
  return normalized;
}

/**
 * Pure state-transition resolver for CinematicPlayer navigation.
 * Prevents out-of-bounds indices during rapid clicking or keyboard repeats.
 */
export function resolveCinematicStep(
  currentIndex: number,
  slideCount: number,
  action: CinematicStepAction,
  targetIndex?: number
): CinematicStepResult {
  const safeCurrent = clampSlideIndex(currentIndex, slideCount);
  if (safeCurrent < 0) {
    return {
      nextIndex: -1,
      shouldComplete: action === 'next',
      changed: false,
    };
  }

  const maxIndex = Math.floor(slideCount) - 1;

  if (action === 'next') {
    if (safeCurrent >= maxIndex) {
      return {
        nextIndex: maxIndex,
        shouldComplete: true,
        changed: false,
      };
    }
    return {
      nextIndex: safeCurrent + 1,
      shouldComplete: false,
      changed: true,
    };
  }

  if (action === 'prev') {
    if (safeCurrent <= 0) {
      return {
        nextIndex: 0,
        shouldComplete: false,
        changed: false,
      };
    }
    return {
      nextIndex: safeCurrent - 1,
      shouldComplete: false,
      changed: true,
    };
  }

  const clampedTarget = clampSlideIndex(targetIndex ?? safeCurrent, slideCount);
  return {
    nextIndex: clampedTarget,
    shouldComplete: false,
    changed: clampedTarget !== safeCurrent,
  };
}

export interface CinematicSlideStack {
  /** Base slide kept fully opaque underneath during transitions so the backdrop never flashes through */
  baseSlideId: string;
  /** Incoming slide fading in on top once its image is decoded, or null when settled */
  incomingSlideId: string | null;
}

/**
 * Updates the two-slot cinematic slide stack when navigating to `targetSlideId`.
 * Keeps `baseSlideId` intact and opaque underneath until the incoming slide finishes fading in.
 */
export function resolveCinematicStackTarget(
  stack: CinematicSlideStack | null,
  targetSlideId: string | null,
  validSlideIds?: ReadonlySet<string>
): CinematicSlideStack | null {
  if (!targetSlideId) return null;
  if (!stack || (validSlideIds && !validSlideIds.has(stack.baseSlideId))) {
    return { baseSlideId: targetSlideId, incomingSlideId: null };
  }
  if (stack.baseSlideId === targetSlideId) {
    return { baseSlideId: targetSlideId, incomingSlideId: null };
  }
  if (stack.incomingSlideId === targetSlideId) {
    return stack;
  }
  return { baseSlideId: stack.baseSlideId, incomingSlideId: targetSlideId };
}

/**
 * Promotes `settledSlideId` to the opaque base layer once its fade-in completes.
 * Ignores stale completion events from superseded slides during rapid clicking.
 */
export function settleCinematicStack(
  stack: CinematicSlideStack | null,
  settledSlideId: string
): CinematicSlideStack | null {
  if (!stack) return null;
  if (stack.incomingSlideId === settledSlideId) {
    return { baseSlideId: settledSlideId, incomingSlideId: null };
  }
  return stack;
}
