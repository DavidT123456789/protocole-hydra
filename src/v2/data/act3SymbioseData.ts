import type {
  HydraTone,
  InventoryItem,
  NaiaPortraitEmotion,
  RoomDepthPlane,
  RoomHotspot,
  RoomState,
  StabilizationReport,
  StageVisualConfig,
} from '../types';

export const SALLE4_PARALLAX_PLANES: RoomDepthPlane[] = [
  {
    id: 'far',
    depth: 0.25,
    alertSrc: '/v2/rooms/salle4/far-alert.webp',
    stabilizedSrc: '/v2/rooms/salle4/far-stabilized.webp',
  },
  {
    id: 'mid',
    depth: 0.33,
    alertSrc: '/v2/rooms/salle4/mid-alert.webp',
    stabilizedSrc: '/v2/rooms/salle4/mid-stabilized.webp',
  },
  {
    id: 'near',
    depth: 0.88,
    alertSrc: '/v2/rooms/salle4/near-alert.webp',
    stabilizedSrc: '/v2/rooms/salle4/near-stabilized.webp',
  },
  {
    id: 'fore',
    depth: 1.55,
    alertSrc: '/v2/rooms/salle4/fore-alert.svg',
    stabilizedSrc: '/v2/rooms/salle4/fore-stabilized.svg',
  },
];

export const SALLE4_ITEMS: InventoryItem[] = [
  {
    id: 'carnet-agro',
    name: "Carnet d'Agronomie · Irrigation",
    shortLabel: 'Agronomie',
    kind: 'clue',
    spriteUrl: '/v2/items/carnet-agro.webp?v=2',
    sceneProp: {
      layer: 'near',
      left: 17.0,
      top: 85.2,
      width: 16.2,
      height: 12.6,
      src: '/v2/rooms/salle4/prop-carnet-agro.webp',
      stabilizedSrc: '/v2/rooms/salle4/prop-carnet-agro-stabilized.webp',
      hoverGlow: 'amber',
    },
    searchClue: 'Un carnet ouvert sur le rebord bois parmi les plantes à gauche…',
    summary: 'Notes de terrain sur la programmation des capteurs agricoles.',
    detail:
      "En hydrologie agricole, arroser un sol déjà humide ou avant la pluie entraîne du ruissellement, et un algorithme qui déclenche l'arrosage en plein midi perd une grande part de l'eau par évaporation.",
    relatedLevel: 11,
    glossaryTerms: ['Algorithme', 'Hydrologie'],
  },
  {
    id: 'compteur-mw',
    name: 'Relevé du Répartiteur Énergie',
    shortLabel: 'Réseau MW',
    kind: 'clue',
    spriteUrl: '/v2/items/compteur-mw.webp',
    searchClue: 'Un petit écran incliné sur le rebord avant de la table centrale…',
    summary: 'Coût électrique comparé des usages numériques du territoire.',
    detail:
      "Sur le datacenter, à eau égale, les calculs d'IA publicitaire tirent plus de 3 fois plus de puissance électrique (MW) que les réseaux d'eau vitaux.",
    relatedLevel: 12,
    glossaryTerms: ['IA', 'Datacenter'],
  },
  {
    id: 'guide-prompt-sobre',
    name: 'Mémento · Prompt Sobre',
    shortLabel: 'Prompt',
    kind: 'clue',
    spriteUrl: '/v2/items/guide-prompt-sobre.webp?v=2',
    sceneProp: {
      layer: 'far',
      left: 72.0,
      top: 62.6,
      width: 4.0,
      height: 3.2,
      src: '/v2/rooms/salle4/prop-guide-prompt-sobre.webp',
      stabilizedSrc: '/v2/rooms/salle4/prop-guide-prompt-sobre-stabilized.webp',
      hoverGlow: 'cyan',
    },
    searchClue: "Une fiche technique posée à droite sur l'établi du Lab…",
    summary: 'Bonnes pratiques de sobriété pour concevoir votre brevet.',
    detail:
      "Une recherche factuelle simple ne nécessite pas d'IA générative ; lorsqu'un LLM est justifié, structurer problème, contexte, contraintes et format dans un seul prompt limite les relances et l'eau virtuelle consommée.",
    relatedLevel: 13,
    glossaryTerms: ['Prompt', 'IA Générative', 'LLM', 'Eau virtuelle'],
  },
];

export const SALLE4_HOTSPOTS: RoomHotspot[] = [
  {
    id: 'carnet-agro',
    label: "Carnet d'agronomie",
    subtitle: 'Notes sur les capteurs',
    kind: 'item',
    layer: 'near',
    x: 25.1,
    y: 91.5,
    width: 15,
    height: 11.5,
    itemId: 'carnet-agro',
  },
  {
    id: 'station-n11',
    label: 'Station Agritech',
    subtitle: "Énigme 11 · Algorithme d'Arrosage",
    kind: 'puzzle',
    layer: 'near',
    x: 15,
    y: 67,
    width: 26,
    height: 22,
    puzzleLevel: 11,
    stationVariant: 'agritech',
    unlockAtLevel: 11,
  },
  {
    id: 'station-n12',
    label: 'Répartiteur Maître',
    subtitle: "Énigme 12 · L'Équilibre Global",
    kind: 'puzzle',
    layer: 'mid',
    x: 51,
    y: 58.5,
    width: 20,
    height: 17,
    puzzleLevel: 12,
    stationVariant: 'symbiose',
    unlockAtLevel: 12,
  },
  {
    id: 'compteur-mw',
    label: 'Télémétrie électrique',
    subtitle: 'Coût MW par secteur',
    kind: 'item',
    layer: 'far',
    x: 42.3,
    y: 74,
    width: 7,
    height: 8,
    itemId: 'compteur-mw',
  },
  {
    id: 'station-n13',
    label: 'Banc Innovation Lab',
    subtitle: "Énigme 13 · L'Innovation Lab",
    kind: 'puzzle',
    layer: 'far',
    x: 66.5,
    y: 56,
    width: 11,
    height: 20,
    puzzleLevel: 13,
    stationVariant: 'lab',
    unlockAtLevel: 13,
  },
  {
    id: 'guide-prompt-sobre',
    label: 'Mémento prompt sobre',
    subtitle: 'Bonnes pratiques IA',
    kind: 'item',
    layer: 'far',
    x: 74.0,
    y: 64.2,
    width: 5.5,
    height: 5.5,
    itemId: 'guide-prompt-sobre',
  },
  {
    id: 'exit-mission-outro',
    label: 'Terrasse Symbiose',
    subtitle: 'Dossier final & Certificat',
    kind: 'exit',
    layer: 'far',
    x: 90,
    y: 53,
    width: 14,
    height: 42,
  },
];

export const SALLE4_HYDRA_MESSAGES: Record<
  11 | 12 | 13,
  { tone: HydraTone; message: string }
> = {
  11: {
    tone: 'synced',
    message:
      "Mode Symbiose actif. Module agricole AQUA-FARM prêt pour la calibration logique.",
  },
  12: {
    tone: 'synced',
    message:
      "Module AQUA-FARM intégré. Répartiteur maître ouvert pour l'arbitrage Eau / Énergie / Utilité.",
  },
  13: {
    tone: 'synced',
    message:
      'Réseau territorial stabilisé. Banc Innovation Lab prêt pour évaluer votre brevet éco-numérique.',
  },
};

export const SALLE4_STABILIZATION_REPORTS: Record<
  11 | 12 | 13,
  StabilizationReport
> = {
  11: {
    level: 11,
    title: "L'Algorithme d'Arrosage",
    stationLabel: 'Station Agritech',
    summary:
      "Croiser les mesures d'humidité du sol et les prévisions météorologiques permet de piloter un arrosage sobre au moment où l'évaporation est la plus faible.",
    glossaryTerms: ['Algorithme', 'Hydrologie', 'IA'],
  },
  12: {
    level: 12,
    title: "L'Équilibre Global",
    stationLabel: 'Répartiteur Maître',
    summary:
      "Arbitrer les allocations entre eau, puissance électrique et utilité sociale permet de garantir les services essentiels et la transition écologique sans surcharger le réseau.",
    glossaryTerms: ['IA', 'Datacenter', 'Serveur'],
  },
  13: {
    level: 13,
    title: "L'Innovation Lab",
    stationLabel: 'Banc Innovation Lab',
    summary:
      "Concevoir un projet sobre s'appuie sur le juste recours aux outils numériques, des requêtes structurées dès le départ et une restitution visuelle adaptée à l'empreinte hydrique.",
    glossaryTerms: ['Prompt', 'IA Générative', 'LLM', 'Eau virtuelle'],
  },
};

export const SALLE4_STAGE_VISUALS: StageVisualConfig = {
  altText: 'Observatoire Symbiose & Innovation Lab',
  maxStage: 3,
  // Keep global crossfade at 0 until Stage 3 so the arched terrace door stays solidly closed until all 3 systems are stabilized
  globalCrossfadeByStage: [0, 0, 0, 1],
  revealMasks: [
    {
      minStage: 1,
      layers: ['near'],
      maskImage:
        'radial-gradient(ellipse 36% 46% at 17% 72%, black 42%, transparent 82%)',
    },
    {
      minStage: 2,
      layers: ['far', 'mid'],
      maskImage:
        'radial-gradient(ellipse 36% 36% at 51% 63%, black 44%, transparent 82%)',
    },
  ],
  ambientEffects: [
    {
      left: '37%',
      top: '36%',
      sizeClass: 'w-32 h-32',
      delay: '0s',
      duration: '4.5s',
      kind: 'sunray',
      layer: 'far',
      fadeInAtStage: 2,
    },
    {
      left: '67%',
      top: '38%',
      sizeClass: 'w-36 h-36',
      delay: '1.2s',
      duration: '5.2s',
      kind: 'sunray',
      layer: 'far',
      fadeInAtStage: 3,
    },
  ],
  beacons: [
    {
      left: '51%',
      top: '62%',
      sizeClass: 'w-40 h-20',
      layer: 'mid',
      resolveAtStage: 2,
      alertClass: 'bg-amber-400/20',
      resolvedClass: 'bg-emerald-400/25',
      pulseOnAlert: false,
    },
    {
      left: '67.5%',
      top: '52%',
      sizeClass: 'w-28 h-24',
      layer: 'mid',
      resolveAtStage: 3,
      alertClass: 'bg-cyan-400/15',
      resolvedClass: 'bg-emerald-300/35',
      pulseOnAlert: false,
    },
    {
      left: '93.5%',
      top: '55%',
      sizeClass: 'w-14 h-20',
      layer: 'far',
      resolveAtStage: 3,
      alertClass: 'bg-amber-400/45',
      resolvedClass: 'bg-emerald-400/60',
      pulseOnAlert: true,
    },
  ],
  pulseTargets: {
    1: { x: '15%', y: '67%' },
    2: { x: '51%', y: '65%' },
    3: { x: '67.5%', y: '57%' },
  },
  pulseTone: 'emerald',
};

export function getSalle4GuideMessage(state: RoomState): {
  emotion: NaiaPortraitEmotion;
  message: string;
} {
  if (state.roomCompleted) {
    return {
      emotion: 'happy',
      message:
        'Territoire en pleine Symbiose ! La sortie vers la terrasse panoramique est ouverte pour récupérer votre dossier final.',
    };
  }

  if (state.currentLevel === 11) {
    return {
      emotion: 'neutral',
      message:
        "Bienvenue dans l'Observatoire Symbiose ! Commencez par repérer le poste dédié à l'algorithme d'arrosage intelligent.",
    };
  }

  if (state.currentLevel === 12) {
    return {
      emotion: 'neutral',
      message:
        "L'irrigation est calibrée ! Trouvez maintenant comment arbitrer l'équilibre global entre eau, énergie et utilité citoyenne.",
    };
  }

  return {
    emotion: 'neutral',
    message:
      "Dernière étape : rejoignez l'espace de conception pour imaginer et déposer votre propre brevet éco-numérique !",
  };
}
