import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clampDoserMl,
  computeDialAngleDeg,
  computeFlowGaugeFillPct,
  computeFlowmeterState,
  computePipetteFillPct,
  computeQuarterTurnProgress,
  computeThresholdPositionPct,
  computeWaterColumnFillPct,
  consumeRotaryDragDelta,
  evaluateLevel1Calibration,
  getFlowmeterInspectionCopy,
  getWaterVolumeEquivalent,
  isLevel1ConversionValid,
  isPipetteOverflow,
  LEVEL1_DIRECT_COOLING_LITERS,
  LEVEL1_DIRECT_COOLING_PCT,
  LEVEL1_ELECTRICITY_LITERS,
  LEVEL1_ELECTRICITY_PCT,
  LEVEL1_SESSION_LITERS,
} from './instrumentMath';

test('computeWaterColumnFillPct returns 0 when idle or non-positive', () => {
  assert.equal(computeWaterColumnFillPct(null, 2000), 0);
  assert.equal(computeWaterColumnFillPct(0, 2000), 0);
  assert.equal(computeWaterColumnFillPct(-50, 2000), 0);
});

test('computeWaterColumnFillPct keeps small positive readings visibly legible above base', () => {
  // 12 L on a 2 000 L column = 0.6% raw -> clamped up to minVisiblePct (4%)
  assert.equal(computeWaterColumnFillPct(12, 2000), 4);
  // 1 780 L on 2 000 L = 89%
  assert.equal(computeWaterColumnFillPct(1780, 2000), 89);
  // Overflow clamped cleanly inside top rim
  assert.equal(computeWaterColumnFillPct(3000, 2000), 97);
});

test('computeThresholdPositionPct places 500 L on 2 000 L at 25% and 6 000 L on 25 000 L at 24%', () => {
  assert.equal(computeThresholdPositionPct(500, 2000), 25);
  assert.equal(computeThresholdPositionPct(6000, 25000), 24);
  assert.equal(computeThresholdPositionPct(12000, 25000), 48);
});

test('computeFlowmeterState resolves idle, under, ok, and over accurately', () => {
  assert.equal(computeFlowmeterState(null, 135), 'idle');
  assert.equal(computeFlowmeterState(110, 135), 'under');
  assert.equal(computeFlowmeterState(135, 135), 'ok');
  assert.equal(computeFlowmeterState(210, 135), 'over');
});

test('computeFlowGaugeFillPct maps 135 / 225 to exact 60%', () => {
  assert.equal(computeFlowGaugeFillPct(null, 225), 0);
  assert.equal(computeFlowGaugeFillPct(135, 225), 60);
  assert.equal(computeFlowGaugeFillPct(225, 225), 100);
  assert.equal(computeFlowGaugeFillPct(300, 225), 100);
});

test('getFlowmeterInspectionCopy explains standby and live test states concisely', () => {
  const idle = getFlowmeterInspectionCopy(null, 135);
  assert.equal(idle.tone, 'idle');
  assert.match(idle.statusLabel, /Sortie fermée · 0 L\/s/);
  assert.match(idle.detail, /ne circule pas/i);
  assert.match(idle.detail, /levier/i);

  const over = getFlowmeterInspectionCopy(150, 135);
  assert.equal(over.tone, 'over');
  assert.match(over.statusLabel, /150 L\/s/);

  const under = getFlowmeterInspectionCopy(110, 135);
  assert.equal(under.tone, 'under');
  assert.match(under.statusLabel, /110 L\/s/);

  const ok = getFlowmeterInspectionCopy(135, 135);
  assert.equal(ok.tone, 'ok');
  assert.match(ok.statusLabel, /135 L\/s/);
});

test('computeQuarterTurnProgress maps vertical UP to 0, 45deg to 0.5, and horizontal RIGHT to 1', () => {
  assert.equal(computeQuarterTurnProgress(0, -100), 0);
  assert.equal(computeQuarterTurnProgress(100, -100), 0.5);
  assert.equal(computeQuarterTurnProgress(100, 0), 1);
  // Clamps outside [0°, 90°] quadrant
  assert.equal(computeQuarterTurnProgress(-50, -100), 0);
  assert.equal(computeQuarterTurnProgress(100, 60), 1);
});

test('clampDoserMl & computePipetteFillPct calibrate 0..30 mL scale and overflow cleanly', () => {
  assert.equal(clampDoserMl(-4), 0);
  assert.equal(clampDoserMl(12.4), 12);
  assert.equal(clampDoserMl(1500), 999);

  assert.equal(computePipetteFillPct(0), 0);
  assert.equal(computePipetteFillPct(1), 6);
  assert.equal(computePipetteFillPct(12), 40);
  assert.equal(computePipetteFillPct(30), 100);
  assert.equal(computePipetteFillPct(120), 100);
  assert.equal(isPipetteOverflow(30), false);
  assert.equal(isPipetteOverflow(31), true);
});

test('computeDialAngleDeg & consumeRotaryDragDelta unwrap across +-180 degrees smoothly', () => {
  assert.equal(computeDialAngleDeg(0), 0);
  assert.equal(computeDialAngleDeg(12), 180);

  // Crossing +175° -> -170° is +15° clockwise => +1 step with +1° residual
  const cw = consumeRotaryDragDelta(175, -170, 0, 14);
  assert.equal(cw.steps, 1);
  assert.equal(cw.nextAccumulatedDeg, 1);

  // Crossing -175° -> +170° is -15° counter-clockwise => -1 step with -1° residual
  const ccw = consumeRotaryDragDelta(-175, 170, 0, 14);
  assert.equal(ccw.steps, -1);
  assert.equal(ccw.nextAccumulatedDeg, -1);
});

test('evaluateLevel1Calibration accepts 12 mL and returns physical over/under diagnostics without spoiling or duplicating method hints', () => {
  assert.deepEqual(evaluateLevel1Calibration(12), {
    isCorrect: true,
    status: 'ok',
    projectedLiters: 18,
    errorMessage: null,
  });

  const over = evaluateLevel1Calibration(18);
  assert.equal(over.isCorrect, false);
  assert.equal(over.status, 'over');
  assert.equal(over.projectedLiters, 27);
  assert.ok(over.errorMessage);
  assert.doesNotMatch(over.errorMessage!, /\b12\s*mL\b/i);
  assert.doesNotMatch(over.errorMessage!, /convertissez|divisez/i);

  const under = evaluateLevel1Calibration(5);
  assert.equal(under.isCorrect, false);
  assert.equal(under.status, 'under');
  assert.equal(under.projectedLiters, 7.5);
  assert.ok(under.errorMessage);
  assert.doesNotMatch(under.errorMessage!, /\b12\s*mL\b/i);
  assert.doesNotMatch(under.errorMessage!, /cuve/i);
  assert.doesNotMatch(under.errorMessage!, /convertissez|divisez/i);
});

test('getWaterVolumeEquivalent covers the full mL input spectrum without spoiling a narrow range', () => {
  assert.equal(getWaterVolumeEquivalent(0), null);
  assert.equal(getWaterVolumeEquivalent(-3), null);
  assert.equal(getWaterVolumeEquivalent(1)?.id, 'drops');
  assert.equal(getWaterVolumeEquivalent(5)?.id, 'teaspoon');
  assert.equal(getWaterVolumeEquivalent(12)?.id, 'dessert-spoon');
  assert.equal(getWaterVolumeEquivalent(15)?.id, 'tablespoon');
  assert.equal(getWaterVolumeEquivalent(30)?.id, 'sip');
  assert.equal(getWaterVolumeEquivalent(100)?.id, 'half-glass');
  assert.equal(getWaterVolumeEquivalent(200)?.id, 'glass');
  assert.equal(getWaterVolumeEquivalent(500)?.id, 'small-bottle');
  assert.equal(getWaterVolumeEquivalent(900)?.id, 'carafe');
});

test('Level 1 telemetry breakdown and conversion parser are scientifically consistent', () => {
  assert.equal(LEVEL1_DIRECT_COOLING_PCT + LEVEL1_ELECTRICITY_PCT, 100);
  assert.equal(
    Math.round((LEVEL1_DIRECT_COOLING_LITERS + LEVEL1_ELECTRICITY_LITERS) * 10) / 10,
    LEVEL1_SESSION_LITERS
  );
  assert.equal(
    Math.round(((LEVEL1_DIRECT_COOLING_PCT / 100) * LEVEL1_SESSION_LITERS) * 100) / 100,
    LEVEL1_DIRECT_COOLING_LITERS
  );
  assert.equal(
    Math.round(((LEVEL1_ELECTRICITY_PCT / 100) * LEVEL1_SESSION_LITERS) * 100) / 100,
    LEVEL1_ELECTRICITY_LITERS
  );
  assert.equal(isLevel1ConversionValid('18000'), true);
  assert.equal(isLevel1ConversionValid('18 000'), true);
  assert.equal(isLevel1ConversionValid('18\u202F000'), true);
  assert.equal(isLevel1ConversionValid('1800'), false);
  assert.equal(isLevel1ConversionValid(''), false);
});
