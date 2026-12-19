import type {
  CinematicSlide,
  HydraTone,
  InventoryItem,
  NaiaPortraitEmotion,
  RoomDepthPlane,
  RoomHotspot,
  RoomState,
  StabilizationReport,
  StageVisualConfig,
} from '../types';

export const SALLE2_PARALLAX_PLANES: RoomDepthPlane[] = [
  {
    id: 'far',
    depth: 0.25,
    alertSrc: '/v2/rooms/salle2/far-alert.webp',
    stabilizedSrc: '/v2/rooms/salle2/far-stabilized.webp',
  },
  {
    id: 'mid',
    depth: 0.52,
    alertSrc: '/v2/rooms/salle2/mid-alert.webp',
    stabilizedSrc: '/v2/rooms/salle2/mid-stabilized.webp',
  },
  {
    id: 'near',
    depth: 1.0,
    alertSrc: '/v2/rooms/salle2/near-alert.webp',
    stabilizedSrc: '/v2/rooms/salle2/near-stabilized.webp',
  },
  {
    id: 'fore',
    depth: 1.55,
    alertSrc: '/v2/rooms/salle2/fore-alert.svg',
    stabilizedSrc: '/v2/rooms/salle2/fore-stabilized.svg',
  },
];

export const ACT2A_TO_2B_CINEMATIC: CinematicSlide[] = [
  {
    id: 'act2a-to-2b-1',
    imageUrl: '/v2/cinematics/act2a-to-2b-1.webp',
    fallbackImageUrl: '/chapters/acte-2.webp',
    speaker: 'naia',
    emotion: 'happy',
    speakerLabel: 'NAÏA · Cœur HYDRA Assaini',
    text: "L'infrastructure technique d'HYDRA respire enfin : les calculs lourds migrent vers le froid nordique et la chaleur fatale des serveurs est récupérée en boucle fermée pour le chauffage urbain.",
    camera: 'zoom-in',
  },
  {
    id: 'act2a-to-2b-2',
    imageUrl: '/v2/cinematics/act2a-to-2b-2.webp',
    fallbackImageUrl: '/chapters/acte-3.webp',
    speaker: 'hydra',
    hydraTone: 'hostile',
    speakerLabel: 'HYDRA · Acte III : Gouvernance',
    text: "Redémarrage demandé. Mais 230 To d'archives brutes et l'absence de charte municipale bloquent encore la mise en conformité.",
    camera: 'pan-left',
  },
  {
    id: 'act2a-to-2b-3',
    imageUrl: '/v2/cinematics/act2a-to-2b-3.webp',
    fallbackImageUrl: '/chapters/acte-3.webp',
    speaker: 'naia',
    emotion: 'thinking',
    speakerLabel: 'NAÏA · Acte III : Gouvernance',
    text: "Réparer la machine ne suffit pas : qui décide des données qu'HYDRA utilise et des règles qu'elle doit respecter ? Entrons auditer ses archives et sceller une charte citoyenne exigeante.",
    camera: 'zoom-in',
  },
];

export const SALLE2_ITEMS: InventoryItem[] = [
  {
    id: 'dossier-climat',
    name: 'Tube des Plans Climatiques',
    shortLabel: 'Climat',
    kind: 'clue',
    spriteUrl: '/v2/items/dossier-climat.webp?v=2',
    sceneProp: {
      layer: 'far',
      left: 15.6,
      top: 85.6,
      width: 16.4,
      height: 13.2,
      src: '/v2/rooms/salle2/prop-dossier-climat.webp',
      stabilizedSrc: '/v2/rooms/salle2/prop-dossier-climat-stabilized.webp',
      hoverGlow: 'cyan',
    },
    searchClue: 'Un tube de plans bleus roulé sous la console cartographique…',
    summary: "Étude d'implantation et de latence réseau européenne.",
    detail:
      "La latence fibre dépend uniquement de la distance géographique à l'Europe, tandis que le refroidissement par air extérieur (Free Cooling) n'atteint un PUE bas sans évaporation que sous climat froid.",
    relatedLevel: 4,
    glossaryTerms: ['Latence', 'PUE', 'Refroidissement'],
  },
  {
    id: 'rapport-mix-electrique',
    name: 'Carte du Mix Électrique',
    shortLabel: 'Mix 24h',
    kind: 'clue',
    spriteUrl: '/v2/items/rapport-mix-electrique.webp',
    sceneProp: {
      layer: 'far',
      left: 17.0,
      top: 58.0,
      width: 5.6,
      height: 6.8,
      src: '/v2/rooms/salle2/prop-rapport-mix-electrique.webp',
      stabilizedSrc: '/v2/rooms/salle2/prop-rapport-mix-electrique-stabilized.webp',
      hoverGlow: 'cyan',
    },
    searchClue: 'Une carte lumineuse posée sur le rebord de la console gauche…',
    summary: 'Relevé horaire des moyens de production électrique.',
    detail:
      "Pour un entraînement cloud de machine learning, la production solaire crée un bref creux à midi mais seul le régime éolien nocturne maintient une électricité bas-carbone durable avant le pic matinal.",
    relatedLevel: 5,
    glossaryTerms: ['Cloud', 'Machine Learning'],
  },
  {
    id: 'journal-baie',
    name: 'Rapport de Baie · Nœud Local',
    shortLabel: 'Journaux',
    kind: 'clue',
    spriteUrl: '/v2/items/journal-baie.webp?v=2',
    sceneProp: {
      layer: 'near',
      left: 71.4,
      top: 83.4,
      width: 12.6,
      height: 13.0,
      src: '/v2/rooms/salle2/prop-journal-baie.webp',
      stabilizedSrc: '/v2/rooms/salle2/prop-journal-baie-stabilized.webp',
      hoverGlow: 'amber',
    },
    searchClue: "Un presse-papiers posé à droite sur l'établi de maintenance…",
    summary: 'Guide de lecture des journaux matériels (EDAC / SMART).',
    detail:
      "En pleine charge IA, un GPU dépasse couramment 80 °C sans être en panne : ce sont les compteurs d'erreurs matérielles non corrigibles (CPU, RAM) qui signalent une défaillance réelle avant recyclage DEEE.",
    marginNote:
      "Note d'exploitation : Baie auxiliaire de mutualisation scellée à gauche du cœur neural (code B-624).",
    relatedLevel: 7,
    glossaryTerms: ['CPU', 'GPU', 'RAM', 'DEEE'],
  },
  {
    id: 'schema-chaleur',
    name: 'Schéma de Boucle Thermique',
    shortLabel: 'Thermique',
    kind: 'lore',
    spriteUrl: '/v2/items/schema-chaleur.webp',
    sceneProp: {
      layer: 'far',
      left: 74.8,
      top: 50.6,
      width: 5.2,
      height: 10.8,
      src: '/v2/rooms/salle2/prop-schema-chaleur.webp',
      stabilizedSrc: '/v2/rooms/salle2/prop-schema-chaleur-stabilized.webp',
      hoverGlow: 'amber',
    },
    searchClue: "Un schéma accroché sur le pilier près de l'échangeur…",
    summary: 'Principe de récupération de la chaleur fatale en circuit étanche.',
    detail:
      "Une boucle thermique étanche transfère la chaleur fatale des serveurs vers un réseau de chaleur voisin sans évaporation d'eau à l'air libre.",
    relatedLevel: 8,
    glossaryTerms: ['Serveur', 'Chaleur fatale'],
  },
];

export const SALLE2_HOTSPOTS: RoomHotspot[] = [
  {
    id: 'station-n4',
    label: 'Console Géostratégique',
    subtitle: "Énigme 4 · Stratégie d'Implantation",
    kind: 'puzzle',
    layer: 'far',
    x: 20,
    y: 77,
    width: 24,
    height: 18,
    puzzleLevel: 4,
    stationVariant: 'datacenter',
    unlockAtLevel: 4,
  },
  {
    id: 'dossier-climat',
    label: 'Tube des plans climatiques',
    subtitle: 'Critères eau, PUE & latence',
    kind: 'item',
    layer: 'far',
    x: 23.5,
    y: 91.5,
    width: 14,
    height: 8,
    itemId: 'dossier-climat',
  },
  {
    id: 'station-n5',
    label: 'Mur de Télémétrie Réseau',
    subtitle: 'Énigme 5 · Optimisation Temporelle',
    kind: 'puzzle',
    layer: 'far',
    x: 18,
    y: 51,
    width: 25,
    height: 22,
    puzzleLevel: 5,
    stationVariant: 'datacenter',
    unlockAtLevel: 5,
  },
  {
    id: 'rapport-mix-electrique',
    label: 'Carte du mix électrique',
    subtitle: 'Note sur les créneaux 6h',
    kind: 'item',
    layer: 'far',
    x: 19.5,
    y: 61,
    width: 6,
    height: 7,
    itemId: 'rapport-mix-electrique',
  },
  {
    id: 'station-n6',
    label: 'Cœur de Routage IA',
    subtitle: 'Énigme 6 · Sobriété Algorithmique',
    kind: 'puzzle',
    layer: 'far',
    x: 50,
    y: 46,
    width: 16,
    height: 50,
    puzzleLevel: 6,
    stationVariant: 'datacenter',
    unlockAtLevel: 6,
  },
  {
    id: 'station-n7',
    label: 'Établi Matériel',
    subtitle: 'Énigme 7 · Cycle de Vie',
    kind: 'puzzle',
    layer: 'near',
    x: 63,
    y: 85,
    width: 19,
    height: 18,
    puzzleLevel: 7,
    stationVariant: 'workbench',
    unlockAtLevel: 7,
  },
  {
    id: 'journal-baie',
    label: 'Rapport de baie serveur',
    subtitle: 'Note diagnostic & DEEE',
    kind: 'item',
    layer: 'near',
    x: 78,
    y: 89,
    width: 11,
    height: 11,
    itemId: 'journal-baie',
  },
  {
    id: 'station-n8',
    label: 'Échangeur Thermique',
    subtitle: 'Énigme 8 · Valorisation Thermique',
    kind: 'puzzle',
    layer: 'far',
    x: 68.5,
    y: 54,
    width: 14,
    height: 30,
    puzzleLevel: 8,
    stationVariant: 'thermal',
    unlockAtLevel: 8,
  },
  {
    id: 'schema-chaleur',
    label: 'Schéma de boucle fermée',
    subtitle: 'Archive échangeur',
    kind: 'item',
    layer: 'far',
    x: 77.3,
    y: 56,
    width: 5.5,
    height: 10,
    itemId: 'schema-chaleur',
  },
  {
    id: 'exit-governance-hall',
    label: 'Ascenseur vers Gouvernance',
    subtitle: "Rejoindre l'Acte III",
    kind: 'exit',
    layer: 'far',
    x: 89.5,
    y: 57,
    width: 15,
    height: 35,
  },
];

export const SALLE2_HYDRA_MESSAGES: Record<
  4 | 5 | 6 | 7 | 8,
  { tone: HydraTone; message: string }
> = {
  4: {
    tone: 'hostile',
    message:
      'Implantation prioritaire pré-sélectionnée en désert chaud (foncier faible coût, tours évaporatives).',
  },
  5: {
    tone: 'hostile',
    message:
      "Entraînement de 500 kWh programmé à 12h00 sans prise en compte de l'intensité carbone du réseau électrique.",
  },
  6: {
    tone: 'hostile',
    message:
      'Routage par défaut actif : 100 % des requêtes dirigées vers le modèle généraliste 175B.',
  },
  7: {
    tone: 'warning',
    message:
      "Erreur matérielle sur nœud local. Commande automatique d'un serveur neuf initiée…",
  },
  8: {
    tone: 'warning',
    message:
      'Dissipation thermique urbaine à 65 °C : rejet direct par évaporation actif en attente de raccordement.',
  },
};

export const SALLE2_STABILIZATION_REPORTS: Record<
  4 | 5 | 6 | 7 | 8,
  StabilizationReport
> = {
  4: {
    level: 4,
    title: "Stratégie d'Implantation",
    stationLabel: 'Console Géostratégique',
    summary:
      "Le choix d'implantation croise climat naturel, mix électrique bas-carbone et contrainte de latence afin de refroidir les baies sans évaporation d'eau potable.",
    glossaryTerms: ['Datacenter', 'Refroidissement', 'PUE', 'Latence'],
  },
  5: {
    level: 5,
    title: 'Optimisation Temporelle',
    stationLabel: 'Mur de Télémétrie Réseau',
    summary:
      "Décaler les entraînements énergivores vers une plage horaire durablement peu carbonée réduit fortement les émissions de CO₂ pour un même calcul.",
    glossaryTerms: ['Cloud', 'Machine Learning', 'Télémétrie'],
  },
  6: {
    level: 6,
    title: 'Sobriété Algorithmique',
    stationLabel: 'Cœur de Routage IA',
    summary:
      "Adapter l'outil à chaque tâche (règles simples, modèle spécialisé ou grand modèle réservé aux synthèses complexes) divise la facture énergétique sans sacrifier la précision.",
    glossaryTerms: ['LLM', 'Algorithme', 'IA', 'Requête'],
  },
  7: {
    level: 7,
    title: 'Cycle de Vie du Matériel',
    stationLabel: 'Établi Matériel',
    summary:
      "Identifier le composant réellement en panne via les journaux d'erreurs et recycler la pièce hors service évite la fabrication inutile d'un serveur neuf et économise l'eau virtuelle ainsi que l'eau ultra-pure.",
    glossaryTerms: ['CPU', 'GPU', 'RAM', 'Eau virtuelle', 'Eau ultra-pure', 'DEEE'],
  },
  8: {
    level: 8,
    title: 'Valorisation Thermique',
    stationLabel: 'Échangeur Thermique',
    summary:
      "Un circuit hydraulique étanche en boucle fermée supprime l'évaporation tout en valorisant la chaleur fatale des serveurs vers les besoins de chauffage urbains.",
    glossaryTerms: ['Serveur', 'Refroidissement', 'Chaleur fatale', 'Datacenter'],
  },
};

export const SALLE2_STAGE_VISUALS: StageVisualConfig = {
  altText: 'Cœur du Datacenter HYDRA',
  maxStage: 5,
  // Keep global crossfade at 0 until Stage 5 so the elevator doors stay solidly closed until all 5 systems are stabilized
  globalCrossfadeByStage: [0, 0, 0, 0, 0, 1],
  revealMasks: [
    {
      minStage: 1,
      layers: ['far'],
      maskImage:
        'radial-gradient(ellipse 30% 34% at 20% 78%, black 42%, transparent 82%)',
    },
    {
      minStage: 2,
      layers: ['far'],
      maskImage:
        'linear-gradient(to right, black 0%, black 34%, transparent 46%)',
    },
    {
      minStage: 3,
      layers: ['far'],
      maskImage:
        'radial-gradient(ellipse 26% 52% at 50% 46%, black 45%, transparent 82%)',
    },
    {
      minStage: 4,
      layers: ['near'],
      maskImage:
        'radial-gradient(ellipse 32% 34% at 64% 84%, black 44%, transparent 82%)',
    },
  ],
  ambientEffects: [
    {
      left: '64.5%',
      top: '44%',
      sizeClass: 'w-14 h-14',
      delay: '0s',
      duration: '3.2s',
      kind: 'steam',
      layer: 'far',
      fadeOutAtStage: 5,
    },
    {
      left: '69%',
      top: '39%',
      sizeClass: 'w-16 h-16',
      delay: '0.8s',
      duration: '3.6s',
      kind: 'steam',
      layer: 'far',
      fadeOutAtStage: 5,
    },
    {
      left: '73%',
      top: '52%',
      sizeClass: 'w-14 h-14',
      delay: '1.5s',
      duration: '3.1s',
      kind: 'steam',
      layer: 'far',
      fadeOutAtStage: 5,
    },
  ],
  beacons: [
    {
      left: '20%',
      top: '77%',
      sizeClass: 'w-32 h-20',
      layer: 'far',
      resolveAtStage: 1,
      alertClass: 'bg-rose-500/20',
      resolvedClass: 'bg-cyan-400/25',
      pulseOnAlert: false,
    },
    {
      left: '18%',
      top: '51%',
      sizeClass: 'w-32 h-20',
      layer: 'far',
      resolveAtStage: 2,
      alertClass: 'bg-amber-500/20',
      resolvedClass: 'bg-cyan-400/20',
      pulseOnAlert: false,
    },
    {
      left: '50%',
      top: '46%',
      sizeClass: 'w-24 h-44',
      layer: 'far',
      resolveAtStage: 3,
      alertClass: 'bg-rose-500/35',
      resolvedClass: 'bg-cyan-400/30',
      pulseOnAlert: true,
    },
    {
      left: '60%',
      top: '81%',
      sizeClass: 'w-14 h-14',
      layer: 'near',
      resolveAtStage: 4,
      alertClass: 'bg-rose-500/40',
      resolvedClass: 'bg-emerald-400/35',
      pulseOnAlert: true,
    },
    {
      left: '89.5%',
      top: '42%',
      sizeClass: 'w-16 h-12',
      layer: 'far',
      resolveAtStage: 5,
      alertClass: 'bg-rose-500/50',
      resolvedClass: 'bg-emerald-400/60',
      pulseOnAlert: true,
    },
  ],
  pulseTargets: {
    1: { x: '20%', y: '77%' },
    2: { x: '18%', y: '51%' },
    3: { x: '50%', y: '46%' },
    4: { x: '63%', y: '85%' },
    5: { x: '72%', y: '54%' },
  },
  pulseTone: 'cyan',
};

export function getSalle2GuideMessage(state: RoomState): {
  emotion: NaiaPortraitEmotion;
  message: string;
} {
  if (state.roomCompleted) {
    return {
      emotion: 'happy',
      message:
        "Cœur du datacenter 100 % assaini ! L'accès vers la Salle de Gouvernance est désormais déverrouillé.",
    };
  }

  switch (state.currentLevel) {
    case 4:
      return {
        emotion: 'neutral',
        message:
          "Il faut d'abord relocaliser les gros entraînements d'HYDRA vers un site sobre et réactif. Repérez le poste dédié à l'implantation géographique.",
      };
    case 5:
      return {
        emotion: 'neutral',
        message:
          "Les serveurs secondaires tournent encore en pleine pointe carbonée ! Trouvez la console permettant de replanifier l'entraînement sur un créneau plus propre.",
      };
    case 6:
      return {
        emotion: 'neutral',
        message:
          "HYDRA dirige toutes ses requêtes vers un LLM géant ! Repérez le poste de routage pour équilibrer les architectures selon les tâches.",
      };
    case 7:
      return {
        emotion: 'neutral',
        message:
          "Un nœud local signale une panne et HYDRA veut commander un serveur neuf ! Trouvez où diagnostiquer le matériel défaillant.",
      };
    default:
      return {
        emotion: 'neutral',
        message:
          "Dernier point chaud ici : de la vapeur s'échappe encore du circuit thermique. Repérez comment raccorder la chaleur perdue en boucle fermée.",
      };
  }
}
