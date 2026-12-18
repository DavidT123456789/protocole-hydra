import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_SHADER_TUBES,
  computeWaterFlowBounds,
  computeWaterFlowCanvasBox,
  packTubesForShader,
  resolveTargetStabilizedMix,
  stepStabilizedMix,
  type PipeGlassTubeConfig,
} from './pipeWaterFlowMath';

const SAMPLE_TUBES: PipeGlassTubeConfig[] = [
  {
    id: 'tube-1',
    xLeftTop: 0.21,
    xRightTop: 0.24,
    xLeftBottom: 0.212,
    xRightBottom: 0.242,
    yTop: 0.41,
    yBottom: 0.56,
    topArch: 0.004,
    bottomArch: 0.003,
    meniscusY: 0.84,
    speed: 1.0,
    phase: 0.2,
    turbulence: 1.0,
  },
  {
    id: 'tube-2',
    xLeftTop: 0.4,
    xRightTop: 0.425,
    xLeftBottom: 0.402,
    xRightBottom: 0.426,
    yTop: 0.45,
    yBottom: 0.58,
    topArch: -0.003,
    bottomArch: 0.002,
    meniscusY: 0.78,
    speed: 0.92,
    phase: 1.7,
    turbulence: 0.88,
  },
];

test('computeWaterFlowBounds encloses all tubes with padding and clamps to [0..1]', () => {
  const empty = computeWaterFlowBounds([]);
  assert.deepEqual(empty, { minX: 0, minY: 0, maxX: 0, maxY: 0, width: 0, height: 0 });

  const bounds = computeWaterFlowBounds(SAMPLE_TUBES, 0.01, 0.02);
  assert.ok(Math.abs(bounds.minX - 0.2) < 1e-6);
  assert.ok(Math.abs(bounds.maxX - 0.436) < 1e-6);
  // tube-2 has yTop=0.45, topArch=-0.003 (min 0.447); tube-1 has yTop=0.41 -> minY = 0.39
  assert.ok(Math.abs(bounds.minY - 0.39) < 1e-6);
  // tube-2 has yBottom=0.58, bottomArch=0.002 -> maxY = 0.602
  assert.ok(Math.abs(bounds.maxY - 0.602) < 1e-6);
  assert.ok(Math.abs(bounds.width - (bounds.maxX - bounds.minX)) < 1e-6);
  assert.ok(Math.abs(bounds.height - (bounds.maxY - bounds.minY)) < 1e-6);

  const clamped = computeWaterFlowBounds(
    [{ ...SAMPLE_TUBES[0], xLeftTop: 0.002, xRightTop: 0.998, yTop: 0.001, yBottom: 0.999 }],
    0.05,
    0.05
  );
  assert.equal(clamped.minX, 0);
  assert.equal(clamped.maxX, 1);
  assert.equal(clamped.minY, 0);
  assert.equal(clamped.maxY, 1);
});

test('computeWaterFlowCanvasBox aligns strictly to CSS object-cover object-center across aspect ratios', () => {
  const bounds = { minX: 0.2, minY: 0.4, maxX: 0.45, maxY: 0.6, width: 0.25, height: 0.2 };

  // Exact 16:9 viewport
  const exact = computeWaterFlowCanvasBox(1920, 1080, 3840, 2160, bounds);
  assert.ok(Math.abs(exact.left - 384) < 1e-4);
  assert.ok(Math.abs(exact.top - 432) < 1e-4);
  assert.ok(Math.abs(exact.width - 480) < 1e-4);
  assert.ok(Math.abs(exact.height - 216) < 1e-4);

  // Ultrawide viewport (2560x1080 -> drawWidth=2560, drawHeight=1440, offsetY=-180)
  const wide = computeWaterFlowCanvasBox(2560, 1080, 3840, 2160, bounds);
  assert.ok(Math.abs(wide.left - 512) < 1e-4);
  assert.ok(Math.abs(wide.top - (-180 + 0.4 * 1440)) < 1e-4);
  assert.ok(Math.abs(wide.width - 640) < 1e-4);
  assert.ok(Math.abs(wide.height - 288) < 1e-4);

  // Tall viewport (800x900 -> drawHeight=900, drawWidth=1600, offsetX=-400)
  const tall = computeWaterFlowCanvasBox(800, 900, 3840, 2160, bounds);
  assert.ok(Math.abs(tall.left - (-400 + 0.2 * 1600)) < 1e-4);
  assert.ok(Math.abs(tall.top - 360) < 1e-4);
  assert.ok(Math.abs(tall.width - 400) < 1e-4);
  assert.ok(Math.abs(tall.height - 180) < 1e-4);

  // Zero-size container
  assert.deepEqual(computeWaterFlowCanvasBox(0, 1080, 3840, 2160, bounds), {
    left: 0,
    top: 0,
    width: 0,
    height: 0,
  });
});

test('resolveTargetStabilizedMix and stepStabilizedMix transition smoothly and clamp', () => {
  assert.equal(resolveTargetStabilizedMix(0, 2), 0);
  assert.equal(resolveTargetStabilizedMix(1, 2), 0);
  assert.equal(resolveTargetStabilizedMix(2, 2), 1);
  assert.equal(resolveTargetStabilizedMix(3, 2), 1);

  assert.equal(stepStabilizedMix(0, 1, 0, 1.0), 0);
  assert.ok(Math.abs(stepStabilizedMix(0, 1, 0.25, 1.0) - 0.25) < 1e-6);
  assert.equal(stepStabilizedMix(0.9, 1, 0.5, 1.0), 1);
  assert.ok(Math.abs(stepStabilizedMix(1, 0, 0.5, 2.0) - 0.75) < 1e-6);
  assert.equal(stepStabilizedMix(0.1, 0, 0.5, 1.0), 0);
});

test('packTubesForShader converts tube coords to crop-local UV and caps at MAX_SHADER_TUBES', () => {
  const bounds = { minX: 0.2, minY: 0.4, maxX: 0.45, maxY: 0.6, width: 0.25, height: 0.2 };
  const packed = packTubesForShader(SAMPLE_TUBES, bounds);

  assert.equal(packed.count, 2);
  assert.equal(packed.xRects.length, MAX_SHADER_TUBES * 4);
  assert.equal(packed.yGeom.length, MAX_SHADER_TUBES * 4);
  assert.equal(packed.params.length, MAX_SHADER_TUBES * 4);

  // tube-1 xLeftTop = (0.21 - 0.2) / 0.25 = 0.04
  assert.ok(Math.abs(packed.xRects[0] - 0.04) < 1e-5);
  assert.ok(Math.abs(packed.xRects[1] - 0.16) < 1e-5);
  // tube-1 yTop = (0.41 - 0.4) / 0.2 = 0.05
  assert.ok(Math.abs(packed.yGeom[0] - 0.05) < 1e-5);
  assert.ok(Math.abs(packed.yGeom[1] - 0.8) < 1e-5);
  assert.ok(Math.abs(packed.yGeom[2] - 0.02) < 1e-5);
  assert.ok(Math.abs(packed.yGeom[3] - 0.015) < 1e-5);
  assert.ok(Math.abs(packed.params[0] - 0.84) < 1e-5);
  assert.ok(Math.abs(packed.params[1] - 1.0) < 1e-5);
  assert.ok(Math.abs(packed.params[2] - 0.2) < 1e-5);
  assert.ok(Math.abs(packed.params[3] - 1.0) < 1e-5);

  const manyTubes = Array.from({ length: 12 }, (_, idx) => ({
    ...SAMPLE_TUBES[0],
    id: `tube-${idx}`,
  }));
  const capped = packTubesForShader(manyTubes, bounds);
  assert.equal(capped.count, MAX_SHADER_TUBES);
});
