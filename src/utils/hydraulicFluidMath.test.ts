import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_FLUID_SEGMENTS,
  computeBenchCanvasFrame,
  computeSegmentActiveBounds,
  computeTargetFluidKinematics,
  createInitialSegmentState,
  packFluidUniforms,
  stepSegmentRuntimeState,
  type HydraulicSegmentSpec,
  type MeasuredSegmentBox,
} from './hydraulicFluidMath';

const BASE_SPEC: HydraulicSegmentSpec = {
  id: 'top-header',
  orientation: 'horizontal',
  direction: 1,
  flowRate: 135,
  maxFlowRate: 225,
  isFilled: true,
  isPressurized: false,
  tone: 'default',
  phaseSeed: 1.7,
};

test('computeTargetFluidKinematics distinguishes empty, stagnant, flowing, ok, and over states', () => {
  const empty = computeTargetFluidKinematics({ ...BASE_SPEC, isFilled: false, flowRate: 0 });
  assert.equal(empty.targetFill, 0);
  assert.equal(empty.targetSpeed, 0);
  assert.equal(empty.targetTurbulence, 0);

  const stagnant = computeTargetFluidKinematics({ ...BASE_SPEC, isFilled: true, flowRate: 0 });
  assert.equal(stagnant.targetFill, 1);
  assert.equal(stagnant.targetSpeed, 0);
  assert.equal(stagnant.targetTurbulence, 0);

  const highDefault = computeTargetFluidKinematics({ ...BASE_SPEC, flowRate: 225, tone: 'default' });
  const ok = computeTargetFluidKinematics({ ...BASE_SPEC, flowRate: 135, tone: 'ok' });
  const over = computeTargetFluidKinematics({ ...BASE_SPEC, flowRate: 210, tone: 'over' });

  assert.ok(highDefault.targetSpeed > ok.targetSpeed);
  assert.ok(highDefault.targetTurbulence > 0.7);
  assert.ok(ok.targetTurbulence >= 0.12 && ok.targetTurbulence <= 0.32);
  assert.equal(ok.targetOkMix, 1);
  assert.equal(over.targetOverMix, 1);
  assert.ok(over.targetTurbulence > ok.targetTurbulence);
  assert.ok(over.targetSpeed > ok.targetSpeed);
});

test('stepSegmentRuntimeState ramps fill, converges tone mixes, and wraps phase safely', () => {
  const emptySpec: HydraulicSegmentSpec = { ...BASE_SPEC, isFilled: false, flowRate: 0, tone: 'default' };
  const okSpec: HydraulicSegmentSpec = { ...BASE_SPEC, isFilled: true, flowRate: 135, tone: 'ok' };

  let state = createInitialSegmentState(emptySpec);
  assert.equal(state.fill, 0);
  assert.equal(state.speed, 0);

  // Ramp up toward filled + ok state
  let prevPhase = state.phase;
  for (let i = 0; i < 40; i++) {
    state = stepSegmentRuntimeState(state, okSpec, 0.02);
    assert.ok(state.phase >= prevPhase, 'phase should increase monotonically before wrap');
    prevPhase = state.phase;
  }
  assert.equal(state.fill, 1);
  assert.equal(state.okMix, 1);
  assert.ok(state.speed > 50);
  assert.ok(state.turbulence > 0.1 && state.turbulence <= 0.32);

  // Ramp back down to empty
  for (let i = 0; i < 20; i++) {
    state = stepSegmentRuntimeState(state, emptySpec, 0.02);
  }
  assert.equal(state.fill, 0);

  // Ensure phase wraps cleanly below 10000
  const nearWrap = { ...createInitialSegmentState(BASE_SPEC), phase: 9999.5, speed: 200 };
  const wrapped = stepSegmentRuntimeState(nearWrap, BASE_SPEC, 0.02);
  assert.ok(wrapped.phase >= 0 && wrapped.phase < 10000);
});

test('computeBenchCanvasFrame skips null boxes and preserves negative offsets', () => {
  const emptyFrame = computeBenchCanvasFrame([null, null]);
  assert.deepEqual(emptyFrame, { left: 0, top: 0, width: 0, height: 0 });

  const boxes: (MeasuredSegmentBox | null)[] = [
    { left: -20, top: 10, width: 200, height: 24 },
    null,
    { left: 100, top: 180, width: 320, height: 28 },
  ];
  const frame = computeBenchCanvasFrame(boxes, 2);
  assert.equal(frame.left, -22);
  assert.equal(frame.top, 8);
  assert.equal(frame.width, 444); // maxX = 420 + 2 - (-22)
  assert.equal(frame.height, 202); // maxY = 208 + 2 - 8
});

test('packFluidUniforms encodes directions, skips null boxes, and caps at MAX_FLUID_SEGMENTS', () => {
  const specs: HydraulicSegmentSpec[] = [
    { ...BASE_SPEC, id: 'h-fwd', orientation: 'horizontal', direction: 1, phaseSeed: 1.1 },
    { ...BASE_SPEC, id: 'hidden-mobile', orientation: 'vertical', direction: 1, phaseSeed: 2.2 },
    { ...BASE_SPEC, id: 'h-rev', orientation: 'horizontal', direction: -1, phaseSeed: 3.3 },
    { ...BASE_SPEC, id: 'v-down', orientation: 'vertical', direction: 1, phaseSeed: 4.4 },
    { ...BASE_SPEC, id: 'v-up', orientation: 'vertical', direction: -1, phaseSeed: 5.5 },
  ];
  const boxes: (MeasuredSegmentBox | null)[] = [
    { left: -10, top: 0, width: 100, height: 20 },
    null,
    { left: 10, top: 40, width: 80, height: 20 },
    { left: 30, top: 20, width: 16, height: 60 },
    { left: 60, top: 20, width: 16, height: 60 },
  ];
  const states = specs.map((s) => createInitialSegmentState(s));
  const frame = computeBenchCanvasFrame(boxes, 0);
  const packed = packFluidUniforms(specs, boxes, states, frame);

  assert.equal(packed.count, 4);
  assert.equal(packed.rects.length, MAX_FLUID_SEGMENTS * 4);
  assert.equal(packed.motion.length, MAX_FLUID_SEGMENTS * 4);
  assert.equal(packed.visual.length, MAX_FLUID_SEGMENTS * 4);
  assert.equal(packed.tone.length, MAX_FLUID_SEGMENTS * 4);

  // h-fwd
  assert.equal(packed.rects[0], 0);
  assert.equal(packed.motion[0], 1);
  assert.equal(packed.motion[1], 0);
  // h-rev (index 1 because null was skipped)
  assert.equal(packed.motion[4], -1);
  assert.equal(packed.motion[5], 0);
  // v-down (index 2)
  assert.equal(packed.motion[8], 0);
  assert.equal(packed.motion[9], 1);
  // v-up (index 3)
  assert.equal(packed.motion[12], 0);
  assert.equal(packed.motion[13], -1);

  const manySpecs = Array.from({ length: 20 }, (_, idx) => ({ ...BASE_SPEC, id: `s-${idx}` }));
  const manyBoxes = manySpecs.map(() => ({ left: 0, top: 0, width: 20, height: 20 }));
  const manyStates = manySpecs.map((s) => createInitialSegmentState(s));
  const capped = packFluidUniforms(manySpecs, manyBoxes, manyStates, frame);
  assert.equal(capped.count, MAX_FLUID_SEGMENTS);
});

test('calmFactor reduces turbulence and speed on default municipal intake', () => {
  const normal = computeTargetFluidKinematics({ ...BASE_SPEC, tone: 'default', calmFactor: 1 });
  const calmed = computeTargetFluidKinematics({ ...BASE_SPEC, tone: 'default', calmFactor: 0.45 });
  const clampedLow = computeTargetFluidKinematics({ ...BASE_SPEC, tone: 'default', calmFactor: 0.05 });

  assert.ok(calmed.targetTurbulence < normal.targetTurbulence);
  assert.ok(calmed.targetSpeed < normal.targetSpeed);
  assert.ok(clampedLow.targetTurbulence >= 0.3 * (normal.targetTurbulence - 1e-6));

  // ok / over tones ignore calmFactor
  const okNormal = computeTargetFluidKinematics({ ...BASE_SPEC, tone: 'ok', calmFactor: 1 });
  const okCalm = computeTargetFluidKinematics({ ...BASE_SPEC, tone: 'ok', calmFactor: 0.3 });
  assert.equal(okNormal.targetTurbulence, okCalm.targetTurbulence);
});

test('computeSegmentActiveBounds maps anchor centers respecting flow direction and packs into .w slots', () => {
  const headerBox: MeasuredSegmentBox = { left: 0, top: 10, width: 500, height: 20 };
  const collectorBox: MeasuredSegmentBox = { left: 0, top: 200, width: 500, height: 20 };
  const valve4Box: MeasuredSegmentBox = { left: 390, top: 20, width: 20, height: 180 }; // center x = 400
  const boxById = new Map<string, MeasuredSegmentBox>([
    ['top-header', headerBox],
    ['bottom-collector', collectorBox],
    ['branch-up-4', valve4Box],
    ['branch-down-4', valve4Box],
  ]);

  const headerSpec: HydraulicSegmentSpec = {
    ...BASE_SPEC,
    id: 'top-header',
    direction: 1,
    flowEndAnchorId: 'branch-up-4',
  };
  const collectorSpec: HydraulicSegmentSpec = {
    ...BASE_SPEC,
    id: 'bottom-collector',
    direction: -1,
    flowStartAnchorId: 'branch-down-4',
  };

  // Left->right header: anchor center 400 / 500 = 0.8
  const headerBounds = computeSegmentActiveBounds(headerSpec, headerBox, boxById);
  assert.equal(headerBounds.activeStart, 0);
  assert.ok(Math.abs(headerBounds.activeEnd - 0.8) < 1e-6);

  // Right->left collector: (500 - 400) / 500 = 0.2
  const collectorBounds = computeSegmentActiveBounds(collectorSpec, collectorBox, boxById);
  assert.ok(Math.abs(collectorBounds.activeStart - 0.2) < 1e-6);
  assert.equal(collectorBounds.activeEnd, 1);

  // Missing anchor falls back to [0, 1]
  const fallbackBounds = computeSegmentActiveBounds(
    { ...BASE_SPEC, flowStartAnchorId: 'missing' },
    collectorBox,
    boxById
  );
  assert.deepEqual(fallbackBounds, { activeStart: 0, activeEnd: 1 });

  // Packed into visual[base + 3] and tone[base + 3]
  const states = [
    createInitialSegmentState(headerSpec, headerBounds),
    createInitialSegmentState(collectorSpec, collectorBounds),
  ];
  const frame = computeBenchCanvasFrame([headerBox, collectorBox], 0);
  const packed = packFluidUniforms([headerSpec, collectorSpec], [headerBox, collectorBox], states, frame);
  assert.equal(packed.visual[3], 0);
  assert.ok(Math.abs(packed.tone[3] - 0.8) < 1e-6);
  assert.ok(Math.abs(packed.visual[7] - 0.2) < 1e-6);
  assert.equal(packed.tone[7], 1);
});
