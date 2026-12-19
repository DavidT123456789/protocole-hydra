import test from 'node:test';
import assert from 'node:assert/strict';
import {
  SECRET_VAULTS,
  SECRET_VAULT_REWARD_POINTS,
  computeMissionWaterSaved,
  getMissionMapSecretVisibility,
  getSecretVaultById,
  getSecretVaultsForRoom,
  resolveMistakeWithShield,
  resolveSecretVaultReward,
  sanitizeVaultCodeInput,
  selectRoomSecretSonarTarget,
  validateVaultCode,
} from './secretVaultRules';

import { ACT1_ITEMS } from '../data/act1Data';
import { SALLE2_ITEMS } from '../data/act2CoreData';
import { SALLE3_ITEMS } from '../data/act2GovData';

test('secret vaults are mapped to Salle 1 (gpu_cost), Salle 2 (mutualization), and Salle 3 (rebound)', () => {
  assert.equal(SECRET_VAULTS.length, 3);
  assert.deepEqual(
    getSecretVaultsForRoom('salle1').map((v) => v.id),
    ['gpu_cost']
  );
  assert.deepEqual(
    getSecretVaultsForRoom('salle2').map((v) => v.id),
    ['mutualization']
  );
  assert.deepEqual(
    getSecretVaultsForRoom('salle3').map((v) => v.id),
    ['rebound']
  );
  assert.equal(getSecretVaultsForRoom('salle4').length, 0);
});

test('digicode sanitization, validation, and embedded room document codes stay synchronized', () => {
  assert.equal(sanitizeVaultCodeInput('4a1-89'), '418');
  assert.deepEqual(validateVaultCode('gpu_cost', '418'), {
    valid: true,
    sanitized: '418',
  });
  assert.deepEqual(validateVaultCode('gpu_cost', '410'), {
    valid: false,
    sanitized: '410',
  });
  assert.deepEqual(validateVaultCode('mutualization', '624'), {
    valid: true,
    sanitized: '624',
  });
  assert.deepEqual(validateVaultCode('mutualization', '620'), {
    valid: false,
    sanitized: '620',
  });
  assert.deepEqual(validateVaultCode('rebound', '230'), {
    valid: true,
    sanitized: '230',
  });
  assert.deepEqual(validateVaultCode('rebound', '23'), {
    valid: false,
    sanitized: '23',
  });

  const plansBassin = ACT1_ITEMS.find((i) => i.id === 'rapport-bassin');
  const rapportBaie = SALLE2_ITEMS.find((i) => i.id === 'journal-baie');
  const noteJuridique = SALLE3_ITEMS.find((i) => i.id === 'avis-juridique');
  const gpuCode = getSecretVaultById('gpu_cost')!.code;
  const mutualizationCode = getSecretVaultById('mutualization')!.code;
  const reboundCode = getSecretVaultById('rebound')!.code;
  assert.ok(plansBassin?.marginNote?.includes(gpuCode));
  assert.ok(rapportBaie?.marginNote?.includes(mutualizationCode));
  assert.ok(noteJuridique?.marginNote?.includes(reboundCode));
  assert.equal(plansBassin?.detail.includes(gpuCode), false);
  assert.equal(rapportBaie?.detail.includes(mutualizationCode), false);
  assert.equal(noteJuridique?.detail.includes(reboundCode), false);
  assert.ok(getSecretVaultById('gpu_cost')?.closedSrc.endsWith('.webp'));
  assert.ok(getSecretVaultById('mutualization')?.closedSrc.endsWith('.webp'));
  assert.ok(getSecretVaultById('rebound')?.openSrc.endsWith('.webp'));
});

test('Sonde sonar target selects uncompleted secret vault in room and returns null once completed', () => {
  const salle1Vaults = getSecretVaultsForRoom('salle1');
  assert.equal(selectRoomSecretSonarTarget(salle1Vaults, [])?.id, 'gpu_cost');
  assert.equal(selectRoomSecretSonarTarget(salle1Vaults, ['gpu_cost']), null);

  const salle2Vaults = getSecretVaultsForRoom('salle2');
  assert.equal(selectRoomSecretSonarTarget(salle2Vaults, [])?.id, 'mutualization');
  assert.equal(selectRoomSecretSonarTarget(salle2Vaults, ['mutualization']), null);

  assert.equal(selectRoomSecretSonarTarget([], []), null);
});

test('Mission Map hides secret archives until at least one is discovered', () => {
  const hidden = getMissionMapSecretVisibility([], []);
  assert.equal(hidden.showFooterCounter, false);
  assert.equal(hidden.discoveredIds.size, 0);

  const unlockedOnly = getMissionMapSecretVisibility(['gpu_cost'], []);
  assert.equal(unlockedOnly.showFooterCounter, true);
  assert.equal(unlockedOnly.discoveredIds.has('gpu_cost'), true);
  assert.equal(unlockedOnly.completedCount, 0);

  const completedOne = getMissionMapSecretVisibility(['gpu_cost'], ['gpu_cost']);
  assert.equal(completedOne.showFooterCounter, true);
  assert.equal(completedOne.completedCount, 1);
  assert.equal(completedOne.totalCount, 3);
});

test('secret vault reward always restores all missing lives and grants +1 consumable golden bonus heart', () => {
  const fullRefill = resolveSecretVaultReward({ lives: 1, currentShields: 0 });
  assert.deepEqual(fullRefill, {
    restoredLives: 2,
    nextLives: 3,
    nextShields: 1,
    pointsDelta: SECRET_VAULT_REWARD_POINTS,
  });

  const alreadyFull = resolveSecretVaultReward({ lives: 3, currentShields: 0 });
  assert.deepEqual(alreadyFull, {
    restoredLives: 0,
    nextLives: 3,
    nextShields: 1,
    pointsDelta: SECRET_VAULT_REWARD_POINTS,
  });

  const stackedBonus = resolveSecretVaultReward({ lives: 2, currentShields: 1 });
  assert.deepEqual(stackedBonus, {
    restoredLives: 1,
    nextLives: 3,
    nextShields: 2,
    pointsDelta: SECRET_VAULT_REWARD_POINTS,
  });

  const stackedThree = resolveSecretVaultReward({ lives: 3, currentShields: 2 });
  assert.equal(stackedThree.nextShields, 3);

  const cappedBonus = resolveSecretVaultReward({ lives: 3, currentShields: 3 });
  assert.equal(cappedBonus.nextShields, 3);
});

test('anti-error shield absorbs a mistake without losing a life', () => {
  const absorbed = resolveMistakeWithShield({ lives: 3, bonusShields: 1 });
  assert.deepEqual(absorbed, {
    absorbedByShield: true,
    nextLives: 3,
    nextShields: 0,
    countsAsMistake: false,
  });

  const normalHit = resolveMistakeWithShield({ lives: 3, bonusShields: 0 });
  assert.deepEqual(normalHit, {
    absorbedByShield: false,
    nextLives: 2,
    nextShields: 0,
    countsAsMistake: true,
  });
});

test('main campaign water reaches 100% without requiring secret vaults', () => {
  assert.equal(
    computeMissionWaterSaved({ baseNetworkWater: 0, labScore: null }),
    0
  );
  assert.equal(
    computeMissionWaterSaved({ baseNetworkWater: 88, labScore: 100 }),
    100
  );
  assert.equal(
    computeMissionWaterSaved({ baseNetworkWater: 88, labScore: 50 }),
    94
  );
  assert.equal(
    computeMissionWaterSaved({ baseNetworkWater: 88, labScore: null, devWaterBonus: true }),
    100
  );
});
