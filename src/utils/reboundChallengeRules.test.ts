import test from 'node:test';
import assert from 'node:assert/strict';
import {
  INITIAL_REBOUND_STATE,
  REBOUND_RULES,
  REBOUND_SPEC,
  computeReboundMetrics,
  evaluateReboundDeployment,
} from './reboundChallengeRules';

test('Rebound initial state demonstrates Jevons Paradox (2.4 mL × 10 M = 24 000 L = ×2 legacy)', () => {
  assert.equal(REBOUND_RULES.length, 4);
  const metrics = computeReboundMetrics(INITIAL_REBOUND_STATE);
  assert.equal(metrics.mlPerRequest, 2.4);
  assert.equal(metrics.monthlyMillions, 10.0);
  assert.equal(metrics.monthlyLiters, 24000);
  assert.equal(metrics.deltaVsLegacyPct, 100);
  assert.equal(metrics.isWithinCeiling, false);

  const evalInitial = evaluateReboundDeployment(INITIAL_REBOUND_STATE);
  assert.equal(evalInitial.isValid, false);
  assert.ok(evalInitial.issues.includes('auto_trigger_active'));
});

test('Legacy chip mode shows historical 12 000 L/mois reference and cannot pass the 6 000 L target', () => {
  const legacyEval = evaluateReboundDeployment({
    chipMode: 'legacy',
    rules: {
      auto_everywhere: false,
      volume_quotas: true,
      drift_alerts: true,
      hide_water_cost: false,
    },
  });
  assert.equal(legacyEval.metrics.monthlyLiters, REBOUND_SPEC.legacyMonthlyLiters);
  assert.equal(legacyEval.isValid, false);
  assert.ok(legacyEval.issues.includes('legacy_chip_selected'));
});

test('Blindly enabling all 4 toggles fails (auto trigger + opacity trap)', () => {
  const blindAllOn = evaluateReboundDeployment({
    chipMode: 'new_5x',
    rules: {
      auto_everywhere: true,
      volume_quotas: true,
      drift_alerts: true,
      hide_water_cost: true,
    },
  });
  assert.equal(blindAllOn.isValid, false);
  assert.ok(blindAllOn.metrics.monthlyLiters > REBOUND_SPEC.maxMonthlyLiters);
  assert.ok(blindAllOn.issues.includes('auto_trigger_active'));
  assert.ok(blindAllOn.issues.includes('opacity_enabled'));
});

test('Partial safeguards remain above the 6 000 L/mois ceiling', () => {
  const onlyCutAuto = evaluateReboundDeployment({
    chipMode: 'new_5x',
    rules: {
      auto_everywhere: false,
      volume_quotas: false,
      drift_alerts: false,
      hide_water_cost: false,
    },
  });
  assert.equal(onlyCutAuto.metrics.monthlyLiters, 12000);
  assert.equal(onlyCutAuto.isValid, false);

  const missingAlerts = evaluateReboundDeployment({
    chipMode: 'new_5x',
    rules: {
      auto_everywhere: false,
      volume_quotas: true,
      drift_alerts: false,
      hide_water_cost: false,
    },
  });
  assert.equal(missingAlerts.metrics.monthlyLiters, 7200);
  assert.equal(missingAlerts.isValid, false);
  assert.deepEqual(missingAlerts.issues, ['missing_alerts']);

  const missingQuotas = evaluateReboundDeployment({
    chipMode: 'new_5x',
    rules: {
      auto_everywhere: false,
      volume_quotas: false,
      drift_alerts: true,
      hide_water_cost: false,
    },
  });
  assert.equal(missingQuotas.metrics.monthlyLiters, 8400);
  assert.equal(missingQuotas.isValid, false);
  assert.deepEqual(missingQuotas.issues, ['missing_quotas']);
});

test('Exact safeguard combination blocks Jevons rebound (3 600 L/mois, -70 % vs legacy)', () => {
  const solved = evaluateReboundDeployment({
    chipMode: 'new_5x',
    rules: {
      auto_everywhere: false,
      volume_quotas: true,
      drift_alerts: true,
      hide_water_cost: false,
    },
  });
  assert.equal(solved.isValid, true);
  assert.equal(solved.metrics.monthlyMillions, 1.5);
  assert.equal(solved.metrics.monthlyLiters, 3600);
  assert.equal(solved.metrics.deltaVsLegacyPct, -70);
  assert.equal(solved.metrics.isWithinCeiling, true);
});
