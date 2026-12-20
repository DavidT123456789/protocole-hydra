import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCoverAlignedDeskReflection,
  buildCoverAlignedSvgQuad,
  buildRoomVfxSprites,
  computeVfxVisibilityOpacity,
  resolveHoloAnimationMode,
  resolveInteractiveScreenState,
  resolveScreenHoverTone,
  ROOM_VFX_ANCHORS,
  type RoomVfxEmitterConfig,
} from './roomVfxMath';

const SAMPLE_EMITTERS: RoomVfxEmitterConfig[] = [
  {
    id: 'pipe-1-jet',
    kind: 'steam-jet',
    layer: 'far',
    spriteUrl: '/v2/rooms/salle1/vfx-steam-jet.webp',
    x: 19.6,
    y: 51.0,
    widthPct: 7.5,
    count: 3,
    periodSec: 1.8,
    angleDeg: 0,
    driftXSelfPct: 18,
    driftYSelfPct: -22,
    startScale: 0.32,
    endScale: 1.15,
    maxOpacity: 0.85,
    fadeOutAtStage: 2,
    seed: 11,
  },
  {
    id: 'floor-splash',
    kind: 'water-splash',
    layer: 'far',
    spriteUrl: '/v2/rooms/salle1/vfx-water-splash.webp',
    x: 49.0,
    y: 73.5,
    widthPct: 6.0,
    count: 2,
    periodSec: 1.1,
    angleDeg: 0,
    driftXSelfPct: 0,
    driftYSelfPct: 0,
    startScale: 0.45,
    endScale: 1.05,
    maxOpacity: 0.9,
    fadeOutAtStage: 2,
    seed: 29,
  },
];

test('computeVfxVisibilityOpacity fades out cleanly at fadeOutAtStage', () => {
  assert.equal(computeVfxVisibilityOpacity(0, 2, undefined), 1);
  assert.equal(computeVfxVisibilityOpacity(1, 2, undefined), 1);
  assert.equal(computeVfxVisibilityOpacity(2, 2, undefined), 0);
  assert.equal(computeVfxVisibilityOpacity(3, 2, undefined), 0);
});

test('computeVfxVisibilityOpacity handles fadeInAtStage and always-on emitters', () => {
  assert.equal(computeVfxVisibilityOpacity(0, undefined, 2), 0);
  assert.equal(computeVfxVisibilityOpacity(1, undefined, 2), 0);
  assert.equal(computeVfxVisibilityOpacity(2, undefined, 2), 1);
  assert.equal(computeVfxVisibilityOpacity(0, undefined, undefined), 1);
});

test('buildRoomVfxSprites creates deterministic staggered negative-delay descriptors', () => {
  const first = buildRoomVfxSprites(SAMPLE_EMITTERS);
  const second = buildRoomVfxSprites(SAMPLE_EMITTERS);

  assert.deepEqual(first, second);
  assert.equal(first.length, 5);

  const jetSprites = first.filter((s) => s.emitterId === 'pipe-1-jet');
  assert.equal(jetSprites.length, 3);
  for (const s of jetSprites) {
    assert.equal(s.anchorX, ROOM_VFX_ANCHORS['steam-jet'].originX);
    assert.equal(s.anchorY, ROOM_VFX_ANCHORS['steam-jet'].originY);
    assert.ok(s.delaySec <= 0 && s.delaySec > -s.durationSec);
    assert.ok(s.opacity > 0 && s.opacity <= 1);
    assert.ok(s.endScale > s.startScale);
  }
});

test('buildRoomVfxSprites keeps flat floor surfaces (puddle & ripple) locked to exact perspective angle', () => {
  const flat = buildRoomVfxSprites([
    {
      id: 'puddle',
      kind: 'water-puddle',
      layer: 'far',
      spriteUrl: '/v2/rooms/salle1/vfx-water-puddle.webp',
      x: 52.3,
      y: 73.1,
      widthPct: 8.8,
      count: 1,
      periodSec: 4.4,
      angleDeg: 0,
      driftXSelfPct: 0,
      driftYSelfPct: 0,
      startScale: 0.992,
      endScale: 1.01,
      maxOpacity: 0.88,
      seed: 71,
    },
    {
      id: 'ripple',
      kind: 'water-ripple',
      layer: 'far',
      spriteUrl: '/v2/rooms/salle1/vfx-water-ripple.webp',
      x: 51.6,
      y: 72.7,
      widthPct: 6.2,
      count: 3,
      periodSec: 1.55,
      angleDeg: 0,
      driftXSelfPct: 0,
      driftYSelfPct: 0,
      startScale: 0.26,
      endScale: 1.04,
      maxOpacity: 0.78,
      seed: 97,
    },
  ]);

  assert.equal(flat.length, 4);
  for (const s of flat) {
    assert.equal(s.anchorX, 50);
    assert.equal(s.anchorY, 50);
    assert.equal(s.angleDeg, 0);
    assert.equal(s.deltaRotDeg, 0);
  }
});

test('buildRoomVfxSprites locks delaySec and drift when syncPhase is true for drop + impact ripple pairs', () => {
  const pair = buildRoomVfxSprites([
    {
      id: 'collector-drop',
      kind: 'water-drop',
      layer: 'far',
      spriteUrl: '/v2/rooms/salle1/vfx-water-drop.webp',
      x: 35.5,
      y: 71.3,
      widthPct: 0.82,
      count: 1,
      periodSec: 1.75,
      angleDeg: 0,
      driftXSelfPct: 0,
      driftYSelfPct: 121,
      startScale: 0.28,
      endScale: 1.0,
      maxOpacity: 0.95,
      seed: 19,
      syncPhase: true,
    },
    {
      id: 'collector-drip-ripple',
      kind: 'water-drip-ripple',
      layer: 'far',
      spriteUrl: '/v2/rooms/salle1/vfx-water-ripple.webp',
      x: 35.5,
      y: 75.9,
      widthPct: 3.4,
      count: 1,
      periodSec: 1.75,
      angleDeg: 0,
      driftXSelfPct: 0,
      driftYSelfPct: 0,
      startScale: 0.18,
      endScale: 1.0,
      maxOpacity: 0.82,
      seed: 37,
      syncPhase: true,
    },
  ]);

  assert.equal(pair.length, 2);
  const [drop, ripple] = pair;
  assert.equal(drop.delaySec, 0);
  assert.equal(ripple.delaySec, 0);
  assert.equal(drop.durationSec, ripple.durationSec);
  assert.equal(drop.driftYSelfPct, 121);
  assert.equal(ripple.angleDeg, 0);
  assert.equal(ripple.deltaRotDeg, 0);

  const [offsetDrop] = buildRoomVfxSprites([
    {
      id: 'upper-drop',
      kind: 'water-drop',
      layer: 'far',
      spriteUrl: '/v2/rooms/salle1/vfx-water-drop.webp',
      x: 22.35,
      y: 40.5,
      widthPct: 0.72,
      count: 1,
      periodSec: 3.0,
      angleDeg: 0,
      driftXSelfPct: 0,
      driftYSelfPct: 1095,
      startScale: 0.28,
      endScale: 1.0,
      maxOpacity: 0.92,
      seed: 41,
      syncPhase: true,
      phaseOffset: 0.5,
    },
  ]);
  assert.equal(offsetDrop.delaySec, -1.5);
  assert.equal(offsetDrop.driftYSelfPct, 1095);
});

test('resolveHoloAnimationMode disables glitches on stabilized rooms and respects reduced motion', () => {
  assert.equal(resolveHoloAnimationMode('holo-float', false, false), 'alert');
  assert.equal(resolveHoloAnimationMode('holo-float', true, false), 'calm');
  assert.equal(resolveHoloAnimationMode('holo-float', false, true), 'none');
  assert.equal(resolveHoloAnimationMode('holo-float', true, true), 'none');
  assert.equal(resolveHoloAnimationMode(undefined, false, false), 'none');
});

test('resolveScreenHoverTone maps locked, active, and completed statuses accurately', () => {
  assert.equal(resolveScreenHoverTone('locked'), 'locked');
  assert.equal(resolveScreenHoverTone('active-objective'), 'active');
  assert.equal(resolveScreenHoverTone('available'), 'active');
  assert.equal(resolveScreenHoverTone('completed'), 'completed');
  assert.equal(resolveScreenHoverTone('collected'), 'completed');
});

test('resolveInteractiveScreenState wakes locked screens into alert on hover and locks tactical display once completed', () => {
  assert.equal(resolveInteractiveScreenState('locked', false), 'off');
  assert.equal(resolveInteractiveScreenState('locked', true), 'alert');
  assert.equal(resolveInteractiveScreenState('active-objective', false), 'active');
  assert.equal(resolveInteractiveScreenState('active-objective', true), 'active');
  assert.equal(resolveInteractiveScreenState('available', false), 'active');
  assert.equal(resolveInteractiveScreenState('completed', false), 'completed');
  assert.equal(resolveInteractiveScreenState('completed', true), 'completed');
});

test('buildCoverAlignedSvgQuad mirrors object-cover slicing when sourceAspectRatio is provided', () => {
  const rawPoints = '2.79,75.34 12.16,73.65 13.94,84.88 4.55,88.36';

  const fallback = buildCoverAlignedSvgQuad(rawPoints);
  assert.equal(fallback.viewBox, '0 0 100 100');
  assert.equal(fallback.preserveAspectRatio, 'none');
  assert.equal(fallback.points, rawPoints);
  assert.equal(fallback.scaleY, 1);
  assert.ok(fallback.pathD.startsWith('M '));
  assert.ok(fallback.pathD.endsWith(' Z'));
  assert.equal(fallback.pathD.includes(' Q '), false);

  const aligned = buildCoverAlignedSvgQuad(rawPoints, 2684 / 1536);
  assert.equal(aligned.preserveAspectRatio, 'xMidYMid slice');
  assert.equal(aligned.viewBox, '0 0 100 57.228');
  assert.ok(Math.abs(aligned.scaleY - 1536 / 2684) < 1e-6);
  const firstPair = aligned.points.split(' ')[0].split(',').map(Number);
  assert.equal(firstPair[0], 2.79);
  assert.ok(Math.abs(firstPair[1] - 75.34 * (1536 / 2684)) < 0.002);
  assert.equal(aligned.pathD.includes(' Q '), false);

  const rounded = buildCoverAlignedSvgQuad(rawPoints, 2684 / 1536, 0.34);
  assert.ok(rounded.pathD.startsWith('M '));
  assert.ok(rounded.pathD.endsWith(' Z'));
  assert.equal((rounded.pathD.match(/ Q /g) ?? []).length, 4);
  const coordMatches = [...rounded.pathD.matchAll(/(-?\d+(?:\.\d+)?)\s+(-?\d+(?:\.\d+)?)/g)];
  const minX = 2.79;
  const maxX = 13.94;
  const minY = 73.65 * (1536 / 2684);
  const maxY = 88.36 * (1536 / 2684);
  for (const match of coordMatches) {
    const x = Number(match[1]);
    const y = Number(match[2]);
    assert.ok(x >= minX - 1e-3 && x <= maxX + 1e-3);
    assert.ok(y >= minY - 1e-3 && y <= maxY + 1e-3);
  }
});

test('buildCoverAlignedDeskReflection projects affine matrix, clip polygon, and fade line for 16:9 sprites', () => {
  const config = {
    sourceTriangle: [
      [7.27, 88.5],
      [18.6, 84.01],
      [4.22, 70.68],
    ] as [[number, number], [number, number], [number, number]],
    targetTriangle: [
      [7.22, 91.09],
      [18.36, 86.44],
      [5.28, 101.58],
    ] as [[number, number], [number, number], [number, number]],
    clipPolygonPoints: '3.2,91.29 7.0,90.63 18.85,85.76',
    fadeStart: [11.8, 87.82] as [number, number],
    fadeEnd: [13.2, 96.89] as [number, number],
    sourceAspectRatio: 16 / 9,
  };

  const result = buildCoverAlignedDeskReflection(config);
  assert.ok(result);
  assert.equal(result.viewBox, '0 0 100 56.25');
  assert.equal(result.viewBoxHeight, 56.25);
  assert.equal(result.preserveAspectRatio, 'xMidYMid slice');

  const matMatch = result.matrixTransform.match(/^matrix\(([^)]+)\)$/);
  assert.ok(matMatch);
  const [a, b, c, d, e, f] = matMatch[1].split(/\s+/).map(Number);
  const scaleY = 9 / 16;

  for (let i = 0; i < 3; i++) {
    const sx = config.sourceTriangle[i][0];
    const sy = config.sourceTriangle[i][1] * scaleY;
    const tx = config.targetTriangle[i][0];
    const ty = config.targetTriangle[i][1] * scaleY;
    const mx = a * sx + c * sy + e;
    const my = b * sx + d * sy + f;
    assert.ok(Math.abs(mx - tx) < 1e-3, `corner ${i} x mismatch: ${mx} vs ${tx}`);
    assert.ok(Math.abs(my - ty) < 1e-3, `corner ${i} y mismatch: ${my} vs ${ty}`);
  }

  const clipPairs = result.clipPolygonPoints.split(' ').map((p) => p.split(',').map(Number));
  assert.equal(clipPairs.length, 3);
  assert.ok(Math.abs(clipPairs[0][0] - 3.2) < 1e-3);
  assert.ok(Math.abs(clipPairs[0][1] - 91.29 * scaleY) < 1e-3);

  assert.ok(Math.abs(result.fadeLine.x1 - 11.8) < 1e-3);
  assert.ok(Math.abs(result.fadeLine.y1 - 87.82 * scaleY) < 1e-3);
  assert.ok(Math.abs(result.fadeLine.x2 - 13.2) < 1e-3);
  assert.ok(Math.abs(result.fadeLine.y2 - 96.89 * scaleY) < 1e-3);

  assert.ok(result.filterBounds.x >= 0 && result.filterBounds.y >= 0);
  assert.ok(result.filterBounds.x + result.filterBounds.width <= 100);
  assert.ok(result.filterBounds.y + result.filterBounds.height <= 56.25);
  assert.ok(result.filterBounds.width > 0 && result.filterBounds.width < 30, `expected tight width < 30, got ${result.filterBounds.width}`);
  assert.ok(result.filterBounds.height > 0 && result.filterBounds.height < 25, `expected tight height < 25, got ${result.filterBounds.height}`);

  // Degenerate collinear source triangle returns null
  const degenerate = buildCoverAlignedDeskReflection({
    ...config,
    sourceTriangle: [
      [10, 10],
      [20, 20],
      [30, 30],
    ],
  });
  assert.equal(degenerate, null);
});


