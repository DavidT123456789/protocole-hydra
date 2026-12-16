import test from 'node:test';
import assert from 'node:assert/strict';
import {
  GPU_CASE1_OPTIONS,
  GPU_CASE1_SPEC,
  INITIAL_CASE2_STATE,
  computeCase2Metrics,
  evaluateCase1Choice,
  evaluateCase2Deployment,
  getCase1Option,
  getCase1Year1WaterLiters,
  type SlotIndex,
} from './gpuCostChallengeRules';

test('Cas 1 : le cahier des charges et les 3 options A/B/C sont cohérents et la bonne réponse n’est pas en position centrale', () => {
  assert.equal(GPU_CASE1_OPTIONS.length, 3);
  assert.deepEqual(
    GPU_CASE1_OPTIONS.map((o) => o.letter),
    ['A', 'B', 'C']
  );

  const correctOptions = GPU_CASE1_OPTIONS.filter((o) => o.isCorrect);
  assert.equal(correctOptions.length, 1);
  assert.equal(correctOptions[0].id, 'cpu_existing');
  assert.notEqual(GPU_CASE1_OPTIONS[1].isCorrect, true);
  assert.ok(correctOptions[0].accuracyPct >= GPU_CASE1_SPEC.minAccuracyPct);
  assert.ok(correctOptions[0].upwLiters <= GPU_CASE1_SPEC.maxUpwLiters);
  assert.ok(getCase1Year1WaterLiters(correctOptions[0]) <= GPU_CASE1_SPEC.maxUpwLiters);
});

test('Cas 1 : le bilan eau 1re année (fabrication + usage) distingue clairement les options A, B et C', () => {
  assert.equal(getCase1Year1WaterLiters(getCase1Option('gpu_dedicated')), 1780);
  assert.equal(getCase1Year1WaterLiters(getCase1Option('llm_cloud')), 1850);
  assert.equal(getCase1Year1WaterLiters(getCase1Option('cpu_existing')), 12);

  assert.ok(getCase1Year1WaterLiters(getCase1Option('gpu_dedicated')) > GPU_CASE1_SPEC.maxUpwLiters);
  assert.ok(getCase1Year1WaterLiters(getCase1Option('llm_cloud')) > GPU_CASE1_SPEC.maxUpwLiters);
  assert.ok(getCase1Year1WaterLiters(getCase1Option('cpu_existing')) <= GPU_CASE1_SPEC.maxUpwLiters);
});

test('Cas 1 : rejette le piège GPU neuf dédié (dépassement plafond eau ultra-pure) et le piège LLM cloud', () => {
  const gpuRes = evaluateCase1Choice('gpu_dedicated');
  assert.equal(gpuRes.isValid, false);
  assert.deepEqual(gpuRes.violatedCriteria, ['upw_budget']);

  const llmRes = evaluateCase1Choice('llm_cloud');
  assert.equal(llmRes.isValid, false);
  assert.deepEqual(llmRes.violatedCriteria, ['model_fit']);

  const cpuRes = evaluateCase1Choice('cpu_existing');
  assert.equal(cpuRes.isValid, true);
  assert.deepEqual(cpuRes.violatedCriteria, []);
});

test('Cas 2 : état initial expose clairement le gaspillage 3×8 % (3 600 L) et un retard horaire', () => {
  const metrics = computeCase2Metrics(INITIAL_CASE2_STATE);
  assert.equal(metrics.newServersCount, 3);
  assert.equal(metrics.upwLiters, 3600);
  assert.equal(metrics.utilizationPct, 8);
  assert.equal(metrics.utilizationLabel, 'Actif 2 h/24 h (8 %)');
  assert.equal(metrics.isShared, false);
  assert.equal(metrics.conflictCount, 0);
  assert.deepEqual(metrics.lateServiceIds, ['lycee']);

  const evalRes = evaluateCase2Deployment(INITIAL_CASE2_STATE);
  assert.equal(evalRes.isValid, false);
  assert.ok(evalRes.issues.includes('dedicated_waste'));
});

test('Cas 2 : détecte les conflits horaires sur serveur mutualisé', () => {
  const res = evaluateCase2Deployment({
    infraChoice: 'shared_one',
    slotByService: {
      piscine: 0,
      lycee: 0,
      mairie: 2,
    },
  });
  assert.equal(res.isValid, false);
  assert.deepEqual(res.metrics.conflictingSlotIndices, [0]);
  assert.deepEqual(res.issues, ['slot_conflict']);
});

test('Cas 2 : détecte les dépassements d’échéance pour Piscine (> 04h) et Lycée (> 06h)', () => {
  const latePiscine = evaluateCase2Deployment({
    infraChoice: 'shared_one',
    slotByService: {
      piscine: 2, // 04h-06h > 04h
      lycee: 1,
      mairie: 3,
    },
  });
  assert.equal(latePiscine.isValid, false);
  assert.deepEqual(latePiscine.metrics.lateServiceIds, ['piscine']);
  assert.deepEqual(latePiscine.issues, ['deadline_missed']);

  const lateLycee = evaluateCase2Deployment({
    infraChoice: 'shared_one',
    slotByService: {
      piscine: 0,
      lycee: 3, // 06h-08h > 06h
      mairie: 2,
    },
  });
  assert.equal(lateLycee.isValid, false);
  assert.deepEqual(lateLycee.metrics.lateServiceIds, ['lycee']);
});

test('Cas 2 : accepte les 8 permutations valides sur 1 serveur mutualisé (1 200 L vs 3 600 L)', () => {
  const slots: SlotIndex[] = [0, 1, 2, 3];
  let validCount = 0;

  for (const piscine of slots) {
    for (const lycee of slots) {
      for (const mairie of slots) {
        const res = evaluateCase2Deployment({
          infraChoice: 'shared_one',
          slotByService: { piscine, lycee, mairie },
        });
        const expectedValid =
          piscine !== lycee &&
          piscine !== mairie &&
          lycee !== mairie &&
          piscine <= 1 &&
          lycee <= 2;

        assert.equal(res.isValid, expectedValid);
        if (res.isValid) {
          validCount += 1;
          assert.equal(res.metrics.upwLiters, 1200);
          assert.equal(res.metrics.utilizationPct, 25);
          assert.equal(res.metrics.utilizationLabel, 'Actif 6 h/24 h (25 %)');
          assert.equal(res.metrics.onTimeCount, 3);
          assert.equal(res.metrics.conflictCount, 0);
        }
      }
    }
  }

  assert.equal(validCount, 8);
});
