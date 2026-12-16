import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  resolveTeacherNextStep,
  resolveTeacherPrevStep,
} from './teacherSkipRules.ts';

describe('teacherSkipRules', () => {
  it('starts mission from Intro and advances linearly inside a room before its end level', () => {
    const fromIntro = resolveTeacherNextStep({
      level: 0,
      activeRoomId: null,
      activeRoomEndLevel: null,
      roomReadyToExit: null,
      visitingRoom: null,
      activeCinematic: null,
    });
    assert.equal(fromIntro.kind, 'start-mission');
    assert.equal(fromIntro.label, 'Niveau suivant');

    const fromL1 = resolveTeacherNextStep({
      level: 1,
      activeRoomId: 'salle1',
      activeRoomEndLevel: 3,
      roomReadyToExit: null,
      visitingRoom: null,
      activeCinematic: null,
    });
    assert.deepEqual(fromL1, {
      kind: 'jump-level',
      targetLevel: 2,
      label: 'Niveau suivant',
      ariaLabel: 'Passer au niveau suivant',
    });

    const fromL2 = resolveTeacherNextStep({
      level: 2,
      activeRoomId: 'salle1',
      activeRoomEndLevel: 3,
      roomReadyToExit: null,
      visitingRoom: null,
      activeCinematic: null,
    });
    assert.equal(fromL2.kind, 'jump-level');
    if (fromL2.kind === 'jump-level') assert.equal(fromL2.targetLevel, 3);
  });

  it('stabilizes the room first on the final level of Salle 1/2/3, then advances to the next room on second click', () => {
    const atL3Unstabilized = resolveTeacherNextStep({
      level: 3,
      activeRoomId: 'salle1',
      activeRoomEndLevel: 3,
      roomReadyToExit: null,
      visitingRoom: null,
      activeCinematic: null,
    });
    assert.deepEqual(atL3Unstabilized, {
      kind: 'stabilize-room',
      roomId: 'salle1',
      label: 'Stabiliser la salle',
      ariaLabel: "Valider l'étape et stabiliser la salle",
    });

    const atL3Stabilized = resolveTeacherNextStep({
      level: 3,
      activeRoomId: 'salle1',
      activeRoomEndLevel: 3,
      roomReadyToExit: 'salle1',
      visitingRoom: null,
      activeCinematic: null,
    });
    assert.deepEqual(atL3Stabilized, {
      kind: 'jump-level',
      targetLevel: 4,
      label: 'Salle suivante',
      ariaLabel: 'Passer à la salle suivante',
    });

    // If a cinematic is already playing at level 3, skip directly to level 4
    const duringCinematic = resolveTeacherNextStep({
      level: 3,
      activeRoomId: 'salle1',
      activeRoomEndLevel: 3,
      roomReadyToExit: 'salle1',
      visitingRoom: null,
      activeCinematic: 'act1-to-2',
    });
    assert.equal(duringCinematic.kind, 'jump-level');
    if (duringCinematic.kind === 'jump-level') {
      assert.equal(duringCinematic.targetLevel, 4);
    }
  });

  it('stabilizes Salle 4 on level 13 first, then enters Outro on second click', () => {
    const atL13Unstabilized = resolveTeacherNextStep({
      level: 13,
      activeRoomId: 'salle4',
      activeRoomEndLevel: 13,
      roomReadyToExit: null,
      visitingRoom: null,
      activeCinematic: null,
    });
    assert.equal(atL13Unstabilized.kind, 'stabilize-room');
    assert.equal(atL13Unstabilized.label, 'Stabiliser la salle');

    const atL13Stabilized = resolveTeacherNextStep({
      level: 13,
      activeRoomId: 'salle4',
      activeRoomEndLevel: 13,
      roomReadyToExit: 'salle4',
      visitingRoom: null,
      activeCinematic: null,
    });
    assert.equal(atL13Stabilized.kind, 'finish-outro');
    assert.equal(atL13Stabilized.label, 'Écran final');
  });

  it('steps back symmetrically from a stabilized room to its active final puzzle', () => {
    const prevFromStabilized = resolveTeacherPrevStep({
      level: 3,
      activeRoomId: 'salle1',
      activeRoomEndLevel: 3,
      roomReadyToExit: 'salle1',
      visitingRoom: null,
      activeCinematic: null,
    });
    assert.deepEqual(prevFromStabilized, {
      kind: 'un-stabilize-room',
      roomId: 'salle1',
    });

    const prevFromActiveL3 = resolveTeacherPrevStep({
      level: 3,
      activeRoomId: 'salle1',
      activeRoomEndLevel: 3,
      roomReadyToExit: null,
      visitingRoom: null,
      activeCinematic: null,
    });
    assert.deepEqual(prevFromActiveL3, {
      kind: 'jump-level',
      targetLevel: 2,
    });
  });
});
