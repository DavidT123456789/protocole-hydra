import { getActById, type ActId } from '../../constants';
import type {
  HydraTone,
  InventoryItem,
  NaiaPortraitEmotion,
  PlayableLevel,
  RoomAmbienceMode,
  RoomDepthPlane,
  RoomHotspot,
  RoomId,
  RoomInteractiveContainer,
  RoomState,
  StabilizationReport,
  StageVisualConfig,
} from '../types';
import {
  ACT1_HOTSPOTS,
  ACT1_INTERACTIVE_CONTAINERS,
  ACT1_ITEMS,
  ACT1_PARALLAX_PLANES,
  ACT1_STABILIZATION_REPORTS,
  ACT1_STAGE_VISUALS,
} from './act1Data';
import { getAct1RoomGuideMessage } from './act1RoomRules';
import {
  SALLE2_HOTSPOTS,
  SALLE2_HYDRA_MESSAGES,
  SALLE2_ITEMS,
  SALLE2_PARALLAX_PLANES,
  SALLE2_STABILIZATION_REPORTS,
  SALLE2_STAGE_VISUALS,
  getSalle2GuideMessage,
} from './act2CoreData';
import {
  SALLE3_HOTSPOTS,
  SALLE3_HYDRA_MESSAGES,
  SALLE3_ITEMS,
  SALLE3_PARALLAX_PLANES,
  SALLE3_STABILIZATION_REPORTS,
  SALLE3_STAGE_VISUALS,
  getSalle3GuideMessage,
} from './act2GovData';
import {
  SALLE4_HOTSPOTS,
  SALLE4_HYDRA_MESSAGES,
  SALLE4_ITEMS,
  SALLE4_PARALLAX_PLANES,
  SALLE4_STABILIZATION_REPORTS,
  SALLE4_STAGE_VISUALS,
  getSalle4GuideMessage,
} from './act3SymbioseData';

export interface RoomConfig {
  id: RoomId;
  actId: ActId;
  hudLabel: string;
  mapTitle: string;
  startLevel: PlayableLevel;
  endLevel: PlayableLevel;
  alertImageUrl: string;
  stabilizedImageUrl: string;
  parallaxPlanes?: RoomDepthPlane[];
  interactiveContainers?: RoomInteractiveContainer[];
  entryDolly?: boolean;
  ambienceMode: RoomAmbienceMode;
  items: InventoryItem[];
  hotspots: RoomHotspot[];
  reports: Partial<Record<PlayableLevel, StabilizationReport>>;
  stageVisuals: StageVisualConfig;
  hydraMessages: Partial<Record<PlayableLevel, { tone: HydraTone; message: string }>>;
  keyItemForLevel?: Partial<Record<PlayableLevel, string>>;
  dockPosition: 'bottom-right' | 'top-right';
  exitLockedMessage: string;
  visitMessage: string;
  getGuideMessage: (state: RoomState) => {
    emotion: NaiaPortraitEmotion;
    message: string;
  };
}

function getRoomLevelRange(actId: ActId): {
  startLevel: PlayableLevel;
  endLevel: PlayableLevel;
} {
  const { startLevel, endLevel } = getActById(actId);
  return {
    startLevel: startLevel as PlayableLevel,
    endLevel: endLevel as PlayableLevel,
  };
}

export const ROOM_CONFIGS: Record<RoomId, RoomConfig> = {
  salle1: {
    id: 'salle1',
    actId: 1,
    hudLabel: 'Acte I · Station de Pompage',
    mapTitle: 'Station de Pompage',
    ...getRoomLevelRange(1),
    alertImageUrl: '/v2/rooms/salle1/far-alert.webp?v=5',
    stabilizedImageUrl: '/v2/rooms/salle1/far-stabilized.webp?v=5',
    parallaxPlanes: ACT1_PARALLAX_PLANES,
    interactiveContainers: ACT1_INTERACTIVE_CONTAINERS,
    entryDolly: true,
    ambienceMode: 'pumping',
    items: ACT1_ITEMS,
    hotspots: ACT1_HOTSPOTS,
    reports: ACT1_STABILIZATION_REPORTS,
    stageVisuals: ACT1_STAGE_VISUALS,
    hydraMessages: {
      1: {
        tone: 'hostile',
        message:
          'Génération HD en continu : 1 500 images/session. Pompage prioritaire de 18 L sur le réseau potable.',
      },
      2: {
        tone: 'hostile',
        message:
          'Charge maximale détectée. Ouverture forcée de toutes les vannes à 100 %.',
      },
      3: {
        tone: 'hostile',
        message:
          'Chute de pression détectée sur le réseau municipal. Pompage compensatoire maintenu pour sécuriser les serveurs.',
      },
    },
    keyItemForLevel: { 1: 'badge-clara' },
    dockPosition: 'bottom-right',
    exitLockedMessage:
      'Le sas blindé vers HYDRA reste verrouillé tant que les 3 systèmes de la station ne sont pas stabilisés.',
    visitMessage:
      'Vous revisitez la Station de Pompage (100 % stabilisée). Consultez vos rapports ou cliquez sur le sas blindé pour reprendre votre mission.',
    getGuideMessage: (state) =>
      getAct1RoomGuideMessage({
        currentLevel: Math.min(3, Math.max(1, state.currentLevel)) as 1 | 2 | 3,
        act1Completed: state.roomCompleted,
        collectedItems: state.collectedItems,
        isDevMode: state.isDevMode,
      }),
  },
  salle2: {
    id: 'salle2',
    actId: 2,
    hudLabel: 'Acte II · Cœur HYDRA',
    mapTitle: 'Cœur du Datacenter',
    ...getRoomLevelRange(2),
    alertImageUrl: '/v2/rooms/salle2/far-alert.webp',
    stabilizedImageUrl: '/v2/rooms/salle2/far-stabilized.webp',
    parallaxPlanes: SALLE2_PARALLAX_PLANES,
    entryDolly: true,
    ambienceMode: 'datacenter',
    items: SALLE2_ITEMS,
    hotspots: SALLE2_HOTSPOTS,
    reports: SALLE2_STABILIZATION_REPORTS,
    stageVisuals: SALLE2_STAGE_VISUALS,
    hydraMessages: SALLE2_HYDRA_MESSAGES,
    dockPosition: 'top-right',
    exitLockedMessage:
      "L'ascenseur vers la Salle de Gouvernance reste verrouillé tant que les 5 systèmes du Cœur HYDRA ne sont pas stabilisés.",
    visitMessage:
      'Vous revisitez le Cœur du Datacenter HYDRA (100 % assaini). Consultez vos rapports ou cliquez sur l’ascenseur panoramique pour reprendre votre mission.',
    getGuideMessage: getSalle2GuideMessage,
  },
  salle3: {
    id: 'salle3',
    actId: 3,
    hudLabel: 'Acte III · Gouvernance & Audit',
    mapTitle: 'Gouvernance & Audit',
    ...getRoomLevelRange(3),
    alertImageUrl: '/v2/rooms/salle3/far-alert.webp',
    stabilizedImageUrl: '/v2/rooms/salle3/far-stabilized.webp',
    parallaxPlanes: SALLE3_PARALLAX_PLANES,
    entryDolly: true,
    ambienceMode: 'governance',
    items: SALLE3_ITEMS,
    hotspots: SALLE3_HOTSPOTS,
    reports: SALLE3_STABILIZATION_REPORTS,
    stageVisuals: SALLE3_STAGE_VISUALS,
    hydraMessages: SALLE3_HYDRA_MESSAGES,
    dockPosition: 'bottom-right',
    exitLockedMessage:
      'Les portes vitrées vers le mode Symbiose restent scellées tant que les données ne sont pas auditées et la Charte ratifiée.',
    visitMessage:
      'Vous revisitez la Salle de Gouvernance & Audit (100 % validée). Consultez vos rapports ou cliquez sur la passerelle vitrée pour reprendre votre mission.',
    getGuideMessage: getSalle3GuideMessage,
  },
  salle4: {
    id: 'salle4',
    actId: 4,
    hudLabel: 'Acte IV · Observatoire Symbiose',
    mapTitle: 'Observatoire Symbiose',
    ...getRoomLevelRange(4),
    alertImageUrl: '/v2/rooms/salle4/far-alert.webp',
    stabilizedImageUrl: '/v2/rooms/salle4/far-stabilized.webp',
    parallaxPlanes: SALLE4_PARALLAX_PLANES,
    entryDolly: true,
    ambienceMode: 'symbiose',
    items: SALLE4_ITEMS,
    hotspots: SALLE4_HOTSPOTS,
    reports: SALLE4_STABILIZATION_REPORTS,
    stageVisuals: SALLE4_STAGE_VISUALS,
    hydraMessages: SALLE4_HYDRA_MESSAGES,
    dockPosition: 'bottom-right',
    exitLockedMessage:
      "La terrasse finale reste fermée tant que l'arrosage, l'équilibre global et votre brevet de l'Innovation Lab ne sont pas validés.",
    visitMessage:
      "Vous revisitez l'Observatoire Symbiose. Consultez vos rapports ou passez par la terrasse pour reprendre votre mission.",
    getGuideMessage: getSalle4GuideMessage,
  },
};

export const ROOM_ORDER: RoomId[] = ['salle1', 'salle2', 'salle3', 'salle4'];

export function getRoomForLevel(level: number): RoomConfig | null {
  for (const id of ROOM_ORDER) {
    const cfg = ROOM_CONFIGS[id];
    if (level >= cfg.startLevel && level <= cfg.endLevel) {
      return cfg;
    }
  }
  return null;
}
