import test from 'node:test';
import assert from 'node:assert/strict';
import {
  LEVEL3_LEAK_SENSOR_ID,
  LEVEL3_NETWORK_CONDUITS,
  LEVEL3_NOMINAL_PRESSURE_BAR,
  LEVEL3_SENSORS,
  computeNightFlowFillPct,
  computePressureFillPct,
  evaluateLeakIsolation,
  formatNightFlowLpm,
  formatPressureBar,
  getSensorById,
  getSensorReading,
} from './leakDetectionRules';

test('LEVEL3_SENSORS defines 5 unique sectors with valid map coordinates and unique anomaly signature', () => {
  assert.equal(LEVEL3_SENSORS.length, 5);
  const ids = new Set(LEVEL3_SENSORS.map((s) => s.id));
  assert.equal(ids.size, 5);

  for (const sensor of LEVEL3_SENSORS) {
    assert.ok(sensor.xPct >= 10 && sensor.xPct <= 90, `xPct out of safe bounds for ${sensor.id}`);
    assert.ok(sensor.yPct >= 10 && sensor.yPct <= 90, `yPct out of safe bounds for ${sensor.id}`);
    assert.ok(sensor.dayFlowLpm > sensor.nightFlowLpm, `day flow should exceed night flow for ${sensor.id}`);
  }

  // Exactly one sensor drops below the nominal 4.0 bar reference at 03h00
  const lowPressureSensors = LEVEL3_SENSORS.filter(
    (s) => s.pressureBar < LEVEL3_NOMINAL_PRESSURE_BAR
  );
  assert.equal(lowPressureSensors.length, 1);
  assert.equal(lowPressureSensors[0].id, LEVEL3_LEAK_SENSOR_ID);

  // False positive B must exceed leak C in raw night flow while keeping nominal pressure
  const sensorB = getSensorById('B')!;
  const sensorC = getSensorById('C')!;
  assert.ok(sensorB.nightFlowLpm > sensorC.nightFlowLpm);
  assert.ok(sensorB.pressureBar >= LEVEL3_NOMINAL_PRESSURE_BAR);
});

test('LEVEL3_NETWORK_CONDUITS connects valid sensor ids with exactly one leak trunk', () => {
  const validIds = new Set(LEVEL3_SENSORS.map((s) => s.id));
  let leakTrunks = 0;
  for (const conduit of LEVEL3_NETWORK_CONDUITS) {
    assert.ok(validIds.has(conduit.from));
    assert.ok(validIds.has(conduit.to));
    if (conduit.isLeakTrunk) leakTrunks += 1;
  }
  assert.equal(leakTrunks, 1);
});

test('evaluateLeakIsolation distinguishes leak C, false positive B, and nominal sectors without spoiling', () => {
  assert.deepEqual(evaluateLeakIsolation('C'), {
    isCorrect: true,
    isFalsePositive: false,
    errorMessage: null,
  });

  const fp = evaluateLeakIsolation('B');
  assert.equal(fp.isCorrect, false);
  assert.equal(fp.isFalsePositive, true);
  assert.ok(fp.errorMessage);
  assert.doesNotMatch(fp.errorMessage!, /Zone Industrielle|capteur C/i);

  for (const id of ['A', 'D', 'E'] as const) {
    const res = evaluateLeakIsolation(id);
    assert.equal(res.isCorrect, false);
    assert.equal(res.isFalsePositive, false);
    assert.ok(res.errorMessage);
    assert.doesNotMatch(res.errorMessage!, /Zone Industrielle|capteur C/i);
  }
});

test('getSensorReading switches cleanly between noisy daytime (14h00) and diagnostic nighttime (03h00) telemetry', () => {
  const sensorC = getSensorById('C')!;
  const dayC = getSensorReading(sensorC, 'day');
  const nightC = getSensorReading(sensorC, 'night');

  assert.equal(dayC.flowLpm, sensorC.dayFlowLpm);
  assert.equal(nightC.flowLpm, 38);
  assert.equal(nightC.pressureBar, 3.7);
  assert.notEqual(dayC.note, nightC.note);
});

test('gauge normalization and French telemetry formatters produce exact expected values', () => {
  assert.equal(computePressureFillPct(4.0, 5.0), 80);
  assert.equal(computePressureFillPct(3.7, 5.0), 74);
  assert.equal(computePressureFillPct(-1, 5.0), 0);
  assert.equal(computePressureFillPct(8, 5.0), 100);

  assert.equal(computeNightFlowFillPct(0, 75), 0);
  assert.equal(computeNightFlowFillPct(75, 75), 100);
  assert.ok(computeNightFlowFillPct(52, 80) > computeNightFlowFillPct(38, 80));

  assert.equal(formatPressureBar(3.7), '3,7 bar');
  assert.equal(formatNightFlowLpm(38), '38 L/min');
  assert.equal(getSensorById('C')?.location, 'Zone Industrielle');
  assert.equal(getSensorById(null), null);
});
