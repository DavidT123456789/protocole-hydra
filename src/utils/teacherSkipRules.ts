import { OUTRO_LEVEL, TOTAL_PLAYABLE_LEVELS } from '../constants';
import type { RoomId } from '../v2/types';

export interface TeacherStepContext {
  level: number;
  activeRoomId: RoomId | null;
  activeRoomEndLevel: number | null;
  roomReadyToExit: RoomId | null;
  visitingRoom: RoomId | null;
  activeCinematic: string | null;
}

export type TeacherNextStepAction =
  | { kind: 'none'; label: string; ariaLabel: string }
  | { kind: 'start-mission'; label: string; ariaLabel: string }
  | { kind: 'stabilize-room'; roomId: RoomId; label: string; ariaLabel: string }
  | { kind: 'jump-level'; targetLevel: number; label: string; ariaLabel: string }
  | { kind: 'finish-outro'; label: string; ariaLabel: string };

export type TeacherPrevStepAction =
  | { kind: 'none' }
  | { kind: 'un-stabilize-room'; roomId: RoomId }
  | { kind: 'jump-level'; targetLevel: number };

/**
 * Resolves the next step for the Teacher Floating Panel ("Menu enseignant").
 * At the final puzzle of each 2.5D room (levels 3, 8, 10, 13), the first click
 * stabilizes the room to 100% and unlocks its exit door—matching the exact
 * student state—so the teacher can either click the exit door (triggering the
 * transition cinematic) or click again to jump straight to the next room.
 */
export function resolveTeacherNextStep(ctx: TeacherStepContext): TeacherNextStepAction {
  const {
    level,
    activeRoomId,
    activeRoomEndLevel,
    roomReadyToExit,
    visitingRoom,
    activeCinematic,
  } = ctx;

  if (level >= OUTRO_LEVEL) {
    return {
      kind: 'none',
      label: 'Niveau suivant',
      ariaLabel: 'Passer au niveau suivant',
    };
  }

  if (level === 0) {
    return {
      kind: 'start-mission',
      label: 'Niveau suivant',
      ariaLabel: 'Passer au niveau suivant',
    };
  }

  const isInActiveRoom =
    activeRoomId !== null && visitingRoom === null && activeCinematic === null;
  const isAtRoomEnd =
    isInActiveRoom && activeRoomEndLevel !== null && level === activeRoomEndLevel;

  if (isAtRoomEnd && roomReadyToExit !== activeRoomId) {
    return {
      kind: 'stabilize-room',
      roomId: activeRoomId,
      label: 'Stabiliser la salle',
      ariaLabel: "Valider l'étape et stabiliser la salle",
    };
  }

  if (level === TOTAL_PLAYABLE_LEVELS) {
    return {
      kind: 'finish-outro',
      label: roomReadyToExit === activeRoomId ? 'Écran final' : 'Niveau suivant',
      ariaLabel:
        roomReadyToExit === activeRoomId
          ? "Passer à l'écran final"
          : 'Passer au niveau suivant',
    };
  }

  if (isAtRoomEnd && roomReadyToExit === activeRoomId) {
    return {
      kind: 'jump-level',
      targetLevel: level + 1,
      label: 'Salle suivante',
      ariaLabel: 'Passer à la salle suivante',
    };
  }

  return {
    kind: 'jump-level',
    targetLevel: level + 1,
    label: 'Niveau suivant',
    ariaLabel: 'Passer au niveau suivant',
  };
}

/**
 * Resolves the previous step for the Teacher Floating Panel so stepping back
 * from a stabilized room returns to its final puzzle before moving earlier.
 */
export function resolveTeacherPrevStep(ctx: TeacherStepContext): TeacherPrevStepAction {
  const { level, activeRoomId, roomReadyToExit, visitingRoom, activeCinematic } = ctx;

  if (
    activeRoomId !== null &&
    roomReadyToExit === activeRoomId &&
    visitingRoom === null &&
    activeCinematic === null
  ) {
    return {
      kind: 'un-stabilize-room',
      roomId: activeRoomId,
    };
  }

  if (level <= 0) {
    return { kind: 'none' };
  }

  return {
    kind: 'jump-level',
    targetLevel: Math.max(0, level - 1),
  };
}
