import type { Act1RoomState, HotspotStatus, NaiaPortraitEmotion, RoomHotspot } from '../types';
import {
  getRoomHotspotStatus,
  getRoomStabilizationRatio,
} from './roomRules';

/**
 * Retourne le ratio de stabilisation visuelle et sonore de la Salle 1 (0 -> 1).
 */
export function getAct1StabilizationRatio(
  currentLevel: 1 | 2 | 3,
  act1Completed: boolean
): number {
  if (act1Completed) return 1;
  if (currentLevel === 1) return 0;
  if (currentLevel === 2) return 0.34;
  if (currentLevel === 3) return 0.68;
  return getRoomStabilizationRatio(currentLevel, 1, 3, act1Completed);
}

/**
 * Calcule l'état interactif d'un hotspot de la Salle 1 selon l'avancée et l'inventaire.
 * Le comportement est identique en mode élève et en mode enseignant.
 */
export function getHotspotStatus(
  hotspot: RoomHotspot,
  state: Act1RoomState
): HotspotStatus {
  return getRoomHotspotStatus(
    hotspot,
    {
      currentLevel: state.currentLevel,
      roomCompleted: state.act1Completed,
      collectedItems: state.collectedItems,
      isDevMode: state.isDevMode,
    },
    {
      keyItemForLevel: { 1: 'badge-clara' },
    }
  );
}

/**
 * Retourne le texte d'orientation contextuel de NAÏA dans la Salle 1.
 */
export function getAct1RoomGuideMessage(state: Act1RoomState): {
  emotion: NaiaPortraitEmotion;
  message: string;
} {
  if (state.act1Completed) {
    return {
      emotion: 'happy',
      message:
        "Station de pompage 100 % stabilisée ! La porte blindée à droite est déverrouillée : cliquez dessus pour rejoindre le cœur du datacenter HYDRA.",
    };
  }

  if (state.currentLevel === 1) {
    if (!state.collectedItems.includes('badge-clara')) {
      return {
        emotion: 'neutral',
        message:
          "Commencez par fouiller le bureau à gauche : ouvrez le tiroir pour récupérer le badge d'accès de Clara et déverrouiller la tablette.",
      };
    }
    return {
      emotion: 'neutral',
      message:
        "Badge validé ! Cliquez sur la tablette de relevé sur le bureau pour calculer l'empreinte en eau par image d'HYDRA.",
    };
  }

  if (state.currentLevel === 2) {
    return {
      emotion: 'neutral',
      message:
        "Les calculs sont clairs, mais les conduites vibrent encore ! Inspectez le panneau des 5 vannes sur le mur de gauche (pensez à consulter la note d'atelier).",
    };
  }

  return {
    emotion: 'neutral',
    message:
      "Le refroidissement est régulé, mais une fuite souterraine vide encore le réseau municipal. Ouvrez la table holographique au centre-droit pour localiser le secteur touché.",
  };
}
