import test from 'node:test';
import assert from 'node:assert/strict';
import {
  combineParallaxInput,
  computeAmbientDrift,
  computeDollyFadeTiming,
  computeDollyLayerTransform,
  computeLayerOffset,
  computeRoomEntryDollyStartScale,
  computeSafeLayerScale,
  computeViewportOverscanScale,
  formatDollyTransformCss,
} from './parallaxMath.ts';

test('computeLayerOffset clamps normalized pointer to [-0.5, 0.5]', () => {
  assert.equal(computeLayerOffset(0, 20, 1.5), 0);
  assert.equal(computeLayerOffset(0.5, 20, 1), -10);
  assert.equal(computeLayerOffset(-0.5, 20, 1), 10);
  assert.equal(computeLayerOffset(2.5, 20, 1), -10);
  assert.equal(computeLayerOffset(-4, 20, 1.5), 15);
});

test('computeLayerOffset keeps depth 0 stationary', () => {
  assert.equal(computeLayerOffset(0.4, 24, 0), 0);
  assert.equal(computeLayerOffset(-0.4, 24, 0), 0);
});

test('computeSafeLayerScale covers true [-0.5, 0.5] overscan travel and respects explicitScale', () => {
  const autoScale = computeSafeLayerScale(18, 1.25, 720);
  // maxTravelEachSide = 18 * 1.25 * 0.5 = 11.25 -> 22.5 / 720 + 0.006 = 0.03725 -> 1.0373
  assert.ok(autoScale >= 1.035 && autoScale <= 1.045, `unexpected autoScale=${autoScale}`);

  // Margin per side on 720px axis must strictly exceed max pixel shift (11.25px)
  const marginPerSide = (720 * (autoScale - 1)) / 2;
  assert.ok(marginPerSide > 11.25, `marginPerSide=${marginPerSide} must exceed 11.25`);

  const overridden = computeSafeLayerScale(18, 0.35, 720, 1.05);
  assert.equal(overridden, 1.05);

  const clampedMax = computeSafeLayerScale(500, 2, 720, 1.5);
  assert.equal(clampedMax, 1.25);
});

test('computeViewportOverscanScale minimizes edge crop on wide stages while preventing empty edges', () => {
  const hdScale = computeViewportOverscanScale(28, 14, 1, 1440, 810);
  assert.ok(hdScale < 1.035, `expected tight desktop overscan, got ${hdScale}`);
  assert.ok((1440 * (hdScale - 1)) / 2 > 14, 'horizontal margin must exceed 14px max shift');
  assert.ok((810 * (hdScale - 1)) / 2 > 7, 'vertical margin must exceed 7px max shift');

  const compactScale = computeViewportOverscanScale(28, 14, 1, 640, 360);
  assert.ok((640 * (compactScale - 1)) / 2 > 14, 'compact horizontal margin must exceed 14px');
  assert.ok((360 * (compactScale - 1)) / 2 > 7, 'compact vertical margin must exceed 7px');
});

test('computeAmbientDrift stays within configured amplitudes and varies smoothly', () => {
  const atZero = computeAmbientDrift(0, 0.15, 0.1);
  assert.equal(atZero.x, 0);
  assert.ok(Math.abs(atZero.y - 0.1) < 1e-9);

  for (let t = 0; t <= 25; t += 0.5) {
    const sample = computeAmbientDrift(t, 0.15, 0.1);
    assert.ok(Math.abs(sample.x) <= 0.15 + 1e-9);
    assert.ok(Math.abs(sample.y) <= 0.1 + 1e-9);
  }
});

test('combineParallaxInput clamps combined pointer and ambient drift to [-0.5, 0.5]', () => {
  assert.equal(combineParallaxInput(0.45, 0.15), 0.5);
  assert.equal(combineParallaxInput(-0.45, -0.15), -0.5);
  assert.ok(Math.abs(combineParallaxInput(0.2, -0.05) - 0.15) < 1e-9);
  assert.equal(combineParallaxInput(Number.NaN, 0.1), 0.1);
});

test('computeDollyLayerTransform returns identity at progress 0 and target values at progress 1', () => {
  const cfg = {
    zoomDelta: 0.92,
    shiftXPct: -1.5,
    shiftYPct: 13.5,
    fadeOutStart: 0.5,
    fadeOutEnd: 1.0,
  };

  const atStart = computeDollyLayerTransform(0, 0.68, cfg, 0.8);
  assert.deepEqual(atStart, { scale: 1, shiftXPct: 0, shiftYPct: 0, opacity: 0.8 });

  const atEnd = computeDollyLayerTransform(1, 0.68, cfg, 0.8);
  assert.deepEqual(atEnd, { scale: 1.92, shiftXPct: -1.5, shiftYPct: 13.5, opacity: 0 });
});

test('computeDollyLayerTransform clamps out-of-range progress, negative zoomDelta, and NaN', () => {
  const cfg = { zoomDelta: -0.5, shiftXPct: 4, shiftYPct: -2 };
  const neg = computeDollyLayerTransform(-1, 0.5, cfg);
  assert.deepEqual(neg, { scale: 1, shiftXPct: 0, shiftYPct: 0, opacity: 1 });

  const over = computeDollyLayerTransform(2.5, 0.5, cfg);
  assert.equal(over.scale, 1);
  assert.equal(over.shiftXPct, 4);
  assert.equal(over.shiftYPct, -2);
  assert.equal(over.opacity, 1);

  const nan = computeDollyLayerTransform(Number.NaN, 0.5, { zoomDelta: 0.4 });
  assert.deepEqual(nan, { scale: 1, shiftXPct: 0, shiftYPct: 0, opacity: 1 });
});

test('computeDollyLayerTransform applies smoothstep fadeOut between thresholds', () => {
  const cfg = { zoomDelta: 1.0, fadeOutStart: 0.2, fadeOutEnd: 0.6 };

  assert.equal(computeDollyLayerTransform(0.2, 1, cfg).opacity, 1);
  assert.ok(Math.abs(computeDollyLayerTransform(0.4, 1, cfg).opacity - 0.5) < 1e-9);
  const atQuarter = computeDollyLayerTransform(0.3, 1, cfg).opacity;
  // t = 0.25 -> smoothstep = 0.0625 * 2.5 = 0.15625 -> opacity = 0.84375
  assert.ok(Math.abs(atQuarter - 0.84375) < 1e-9);
  assert.equal(computeDollyLayerTransform(0.6, 1, cfg).opacity, 0);
  assert.equal(computeDollyLayerTransform(0.9, 1, cfg).opacity, 0);
});

test('computeDollyLayerTransform falls back to depth-scaled zoom when config is omitted', () => {
  const low = computeDollyLayerTransform(1, 0.01);
  assert.ok(Math.abs(low.scale - 1.04) < 1e-9);

  const mid = computeDollyLayerTransform(1, 0.5);
  assert.ok(Math.abs(mid.scale - 1.35) < 1e-9);

  const high = computeDollyLayerTransform(1, 5);
  assert.ok(Math.abs(high.scale - 2.4) < 1e-9);
});

test('computeDollyFadeTiming converts normalized fade thresholds to WAAPI ms timings', () => {
  assert.equal(computeDollyFadeTiming(undefined, 1000), null);
  assert.equal(computeDollyFadeTiming({ zoomDelta: 0.5 }, 1000), null);
  assert.equal(
    computeDollyFadeTiming({ zoomDelta: 0.5, fadeOutStart: 0.6, fadeOutEnd: 0.4 }, 1000),
    null
  );
  assert.equal(
    computeDollyFadeTiming({ zoomDelta: 0.5, fadeOutStart: 0.2, fadeOutEnd: 0.5 }, 0),
    null
  );
  assert.equal(
    computeDollyFadeTiming({ zoomDelta: 0.5, fadeOutStart: 0.2, fadeOutEnd: 0.5 }, Number.NaN),
    null
  );
  assert.equal(
    computeDollyFadeTiming({ zoomDelta: 0.5, fadeOutStart: 1.2, fadeOutEnd: 1.5 }, 1000),
    null
  );

  assert.deepEqual(
    computeDollyFadeTiming({ zoomDelta: 1.25, fadeOutStart: 0.2, fadeOutEnd: 0.54 }, 980),
    { delayMs: 196, durationMs: 333 }
  );
  assert.deepEqual(
    computeDollyFadeTiming({ zoomDelta: 0.6, fadeOutStart: -0.2, fadeOutEnd: 1.4 }, 1000),
    { delayMs: 0, durationMs: 1000 }
  );
});

test('formatDollyTransformCss formats GPU translate3d/scale string across reveal and dive stages', () => {
  const cfg = { zoomDelta: 0.5, shiftXPct: 0, shiftYPct: 0 };
  assert.equal(
    formatDollyTransformCss(computeDollyLayerTransform(0, 0.68, cfg)),
    'translate3d(0%, 0%, 0) scale(1)'
  );
  assert.equal(
    formatDollyTransformCss(computeDollyLayerTransform(0.09, 0.68, cfg)),
    'translate3d(0%, 0%, 0) scale(1.045)'
  );
  assert.equal(
    formatDollyTransformCss(computeDollyLayerTransform(1, 0.68, cfg)),
    'translate3d(0%, 0%, 0) scale(1.5)'
  );
});

test('computeRoomEntryDollyStartScale decreases with depth and protects overscan edges', () => {
  const far = computeRoomEntryDollyStartScale(0.25, 1.07);
  const mid = computeRoomEntryDollyStartScale(0.52, 1.07);
  const near = computeRoomEntryDollyStartScale(1.0, 1.07);
  const fore = computeRoomEntryDollyStartScale(1.55, 1.07);

  assert.ok(far > mid && mid > near && near > fore, `expected far>mid>near>fore, got ${far}, ${mid}, ${near}, ${fore}`);
  assert.ok(1.07 * far >= 1.002);
  assert.ok(1.07 * mid >= 1.002);
  assert.ok(1.07 * near >= 1.002);
  assert.ok(1.07 * fore >= 1.002);

  // Without overscan, no pullback is allowed (prevents black borders)
  assert.equal(computeRoomEntryDollyStartScale(1.0, 1), 1);
  assert.equal(computeRoomEntryDollyStartScale(1.0, 0.8), 1);
  assert.equal(computeRoomEntryDollyStartScale(1.0, Number.NaN), 1);

  // NaN depth falls back safely to minimal pullback clamped by overscan
  const nanDepth = computeRoomEntryDollyStartScale(Number.NaN, 1.07);
  assert.ok(nanDepth < 1 && nanDepth >= 0.98);
  assert.ok(1.07 * nanDepth >= 1.002);
});

