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
