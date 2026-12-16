import test from 'node:test';
import assert from 'node:assert/strict';
import { clampSlideIndex, resolveCinematicStep } from './cinematicNavigation';

test('clampSlideIndex stays within [0, slideCount - 1] and handles empty or invalid inputs', () => {
  assert.equal(clampSlideIndex(0, 4), 0);
  assert.equal(clampSlideIndex(3, 4), 3);
  assert.equal(clampSlideIndex(4, 4), 3);
  assert.equal(clampSlideIndex(99, 4), 3);
  assert.equal(clampSlideIndex(-1, 4), 0);
  assert.equal(clampSlideIndex(-10, 4), 0);
  assert.equal(clampSlideIndex(Number.NaN, 4), 0);
  assert.equal(clampSlideIndex(0, 0), -1);
  assert.equal(clampSlideIndex(2, -3), -1);
});

test('resolveCinematicStep advances cleanly through a 4-slide prologue and completes on the last slide', () => {
  let index = 0;
  let completedCount = 0;

  // Rapidly spam "next" 8 times (simulating rapid clicks beyond slideCount)
  for (let click = 0; click < 8; click++) {
    const step = resolveCinematicStep(index, 4, 'next');
    if (step.shouldComplete) {
      completedCount += 1;
      break;
    }
    index = step.nextIndex;
  }

  assert.equal(index, 3);
  assert.equal(completedCount, 1);
});

test('resolveCinematicStep never goes out of bounds even if called from penultimate or last slide repeatedly', () => {
  // Penultimate slide -> last slide
  const toLast = resolveCinematicStep(2, 4, 'next');
  assert.deepEqual(toLast, { nextIndex: 3, shouldComplete: false, changed: true });

  // Last slide -> completes, stays clamped at 3 (never becomes 4)
  const complete = resolveCinematicStep(3, 4, 'next');
  assert.deepEqual(complete, { nextIndex: 3, shouldComplete: true, changed: false });

  // Even if someone somehow passed an out-of-bounds index, it recovers safely
  const recovered = resolveCinematicStep(5, 4, 'next');
  assert.deepEqual(recovered, { nextIndex: 3, shouldComplete: true, changed: false });
});

test('resolveCinematicStep prevents going below 0 on rapid previous clicks', () => {
  const fromOne = resolveCinematicStep(1, 4, 'prev');
  assert.deepEqual(fromOne, { nextIndex: 0, shouldComplete: false, changed: true });

  const fromZero = resolveCinematicStep(0, 4, 'prev');
  assert.deepEqual(fromZero, { nextIndex: 0, shouldComplete: false, changed: false });

  const fromNegative = resolveCinematicStep(-2, 4, 'prev');
  assert.deepEqual(fromNegative, { nextIndex: 0, shouldComplete: false, changed: false });
});

test('resolveCinematicStep clamps goto targets and handles single-slide cinematics', () => {
  assert.deepEqual(resolveCinematicStep(0, 4, 'goto', 10), {
    nextIndex: 3,
    shouldComplete: false,
    changed: true,
  });
  assert.deepEqual(resolveCinematicStep(2, 4, 'goto', -3), {
    nextIndex: 0,
    shouldComplete: false,
    changed: true,
  });
  assert.deepEqual(resolveCinematicStep(2, 4, 'goto', 2), {
    nextIndex: 2,
    shouldComplete: false,
    changed: false,
  });
  assert.deepEqual(resolveCinematicStep(0, 1, 'next'), {
    nextIndex: 0,
    shouldComplete: true,
    changed: false,
  });
});
