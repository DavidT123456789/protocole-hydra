import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseSavedMissionSummary,
  parseSavedMissionPayload,
  resolveLegacyElapsedSeconds,
} from './missionPersistence';

test('resolveLegacyElapsedSeconds handles modern elapsedSeconds and legacy timeLeft', () => {
  assert.equal(resolveLegacyElapsedSeconds({ elapsedSeconds: 95.8 }), 95);
  assert.equal(
    resolveLegacyElapsedSeconds({ timeLeft: 2300, extraTimeBought: 0 }),
    100
  );
  assert.equal(resolveLegacyElapsedSeconds({}), 0);
});

test('parseSavedMissionSummary rejects invalid JSON and permanent Act 1 game over', () => {
  assert.equal(parseSavedMissionSummary('{not-json'), null);
  assert.equal(
    parseSavedMissionSummary(
      JSON.stringify({ level: 2, lives: 0, secondChanceUsed: true })
    ),
    null
  );
  const act2Recoverable = parseSavedMissionSummary(
    JSON.stringify({ level: 5, score: 320, lives: 0, secondChanceUsed: true })
  );
  assert.ok(act2Recoverable);
  assert.equal(act2Recoverable.isActCheckpointOver, true);
});

test('parseSavedMissionPayload sanitizes terms, scan counts, and ready room flags', () => {
  const payload = parseSavedMissionPayload(
    JSON.stringify({
      level: 3,
      score: 450,
      lives: 2,
      elapsedSeconds: 180,
      nickname: 'Clara',
      discoveredTerms: ['GPU', 'INVALID_TERM'],
      collectedItems: ['badge-clara', 42],
      roomScanCounts: { salle1: 2.9, unknown: 5, salle2: -1 },
      roomReadyToExit: 'salle1',
      bonusShields: 5,
    }),
    { GPU: true },
    { salle1: 3, salle2: 8, salle3: 10, salle4: 13 }
  );
  assert.ok(payload);
  assert.deepEqual(payload.discoveredTerms, ['GPU']);
  assert.deepEqual(payload.collectedItems, ['badge-clara']);
  assert.deepEqual(payload.roomScanCounts, { salle1: 2 });
  assert.equal(payload.roomReadyToExit, 'salle1');
  assert.equal(payload.bonusShields, 3);
});
