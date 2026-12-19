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

export const SALLE3_PARALLAX_PLANES: RoomDepthPlane[] = [
  {
    id: 'far',
    depth: 0.25,
    alertSrc: '/v2/rooms/salle3/far-alert.webp',
    stabilizedSrc: '/v2/rooms/salle3/far-stabilized.webp',
  },
  {
    id: 'mid',
    depth: 0.33,
    alertSrc: '/v2/rooms/salle3/mid-alert.webp',
    stabilizedSrc: '/v2/rooms/salle3/mid-stabilized.webp',
  },
  {
    id: 'near',
    depth: 1.0,
    alertSrc: '/v2/rooms/salle3/near-alert.webp',
    stabilizedSrc: '/v2/rooms/salle3/near-stabilized.webp',
  },
  {
    id: 'fore',
    depth: 1.55,
    alertSrc: '/v2/rooms/salle3/fore-alert.svg',
    stabilizedSrc: '/v2/rooms/salle3/fore-stabilized.svg',
  },
];

export const ACT2_TO_3_CINEMATIC: CinematicSlide[] = [
  {
    id: 'act2-to-3-1',
    imageUrl: '/v2/cinematics/act2-to-3-1.webp',
    fallbackImageUrl: '/chapters/acte-4.webp',
    speaker: 'naia',
    emotion: 'happy',
    speakerLabel: 'NAÏA · Charte Ratifiée',
    text: "La Charte Municipale de l'IA Responsable est scellée ! HYDRA abandonne les prélèvements destructeurs pour passer sous contrôle citoyen et écologique.",
    camera: 'zoom-in',
  },
  {
    id: 'act2-to-3-2',
    imageUrl: '/v2/cinematics/act2-to-3-2.webp',
    fallbackImageUrl: '/chapters/acte-4.webp',
    speaker: 'hydra',
    hydraTone: 'synced',
    speakerLabel: 'HYDRA · Mode Symbiose',
    text: "Protocoles recalibrés sur l'intérêt général. Tours évaporatives désactivées, boucles thermiques actives. Prête à coopérer sur la gestion du bassin.",
    camera: 'pan-right',
  },
  {
    id: 'act2-to-3-3',
    imageUrl: '/v2/cinematics/act2-to-3-3.webp',
    fallbackImageUrl: '/chapters/acte-4.webp',
    speaker: 'naia',
    emotion: 'happy',
    speakerLabel: 'NAÏA · Acte IV : Mode Symbiose',
    text: "Dernière étape dans l'Observatoire Symbiose : programmons l'irrigation sobre, équilibrons les ressources du territoire et brevetons une innovation utile.",
    camera: 'zoom-in',
  },
];

export const SALLE3_ITEMS: InventoryItem[] = [
  {
    id: 'audit-stockage',
    name: 'Cartouche · Inventaire Stockage',
    shortLabel: 'Stockage',
    kind: 'clue',
    spriteUrl: '/v2/items/audit-stockage.webp',
    sceneProp: {
      layer: 'far',
      left: 44.2,
      top: 56.2,
      width: 4.0,
      height: 7.4,
      src: '/v2/rooms/salle3/prop-audit-stockage.webp',
      stabilizedSrc: '/v2/rooms/salle3/prop-audit-stockage-stabilized.webp',
      hoverGlow: 'cyan',
    },
    searchClue: 'Une cartouche lumineuse enfichée à droite du mur de données…',
    summary: 'Audit des 230 To d’archives brutes collectées par HYDRA.',
    detail:
      "Ces 230 To d'archives cloud du datacenter mêlent des relevés locaux d'hydrologie et de topographie à des copies redondantes, des zones hors bassin et des flux vidéo très lourds.",
    relatedLevel: 9,
    glossaryTerms: ['Datacenter', 'Cloud', 'Hydrologie', 'Topographie'],
  },
  {
    id: 'rapport-quartier-nord',
    name: 'Enquête des secteurs urbains',
    shortLabel: 'Enquête',
    kind: 'clue',
    spriteUrl: '/v2/items/rapport-quartier-nord.webp?v=2',
    sceneProp: {
      layer: 'far',
      left: 8.4,
      top: 81.2,
      width: 13.2,
      height: 11.4,
      src: '/v2/rooms/salle3/prop-rapport-quartier-nord.webp',
      stabilizedSrc: '/v2/rooms/salle3/prop-rapport-quartier-nord-stabilized.webp',
      hoverGlow: 'amber',
    },
    searchClue: 'Un dossier posé sur le banc vitré tout à gauche…',
    summary: 'Relevé comparatif de couverture des capteurs urbains.',
    detail:
      "Un territoire historiquement moins équipé en capteurs connectés est sous-représenté dans les relevés d'un algorithme : ajouter de la puissance de calcul ou copier un autre secteur ne corrige pas ce biais.",
    relatedLevel: 9,
    glossaryTerms: ['Biais', 'Algorithme'],
  },
  {
    id: 'avis-juridique',
    name: 'Avis juridique anti-greenwashing',
    shortLabel: 'Juridique',
    kind: 'clue',
    spriteUrl: '/v2/items/avis-juridique.webp?v=2',
    sceneProp: {
      layer: 'near',
      left: 43.5,
      top: 80.6,
      width: 13.0,
      height: 11.0,
      src: '/v2/rooms/salle3/prop-avis-juridique.webp',
      stabilizedSrc: '/v2/rooms/salle3/prop-avis-juridique-stabilized.webp',
      hoverGlow: 'amber',
    },
    searchClue: 'Un classeur sombre avec onglet ambre sur le bureau central…',
    summary: 'Grille de contrôle réglementaire des clauses municipales.',
    detail:
      "En droit municipal, seules les clauses encadrant l'IA par des seuils locaux, mesurables et vérifiés avant déploiement sont opposables ; les promesses vagues ou compensées ailleurs relèvent du greenwashing.",
    marginNote:
      'Annexe interne classée dans le caisson du bureau (réf. ARC-230).',
    relatedLevel: 10,
    glossaryTerms: ['IA'],
  },
];

export const SALLE3_HOTSPOTS: RoomHotspot[] = [
  {
    id: 'rapport-quartier-nord',
    label: 'Enquête terrain urbaine',
    subtitle: 'Relevé sur le banc vitré',
    kind: 'item',
    layer: 'far',
    x: 15.5,
    y: 86,
    width: 14,
    height: 12,
    itemId: 'rapport-quartier-nord',
  },
  {
    id: 'station-n9',
    label: "Mur d'Audit des Données",
    subtitle: 'Énigme 9 · Hygiène & Équité',
    kind: 'puzzle',
    layer: 'mid',
    x: 31.5,
    y: 46.5,
    width: 24.5,
    height: 26,
    puzzleLevel: 9,
    stationVariant: 'governance',
    unlockAtLevel: 9,
  },
  {
    id: 'audit-stockage',
    label: 'Cartouche de stockage',
    subtitle: 'Inventaire des archives',
    kind: 'item',
    layer: 'far',
    x: 46.2,
    y: 60,
    width: 5.5,
    height: 11,
    itemId: 'audit-stockage',
  },
  {
    id: 'avis-juridique',
    label: 'Note juridique municipale',
    subtitle: 'Critères anti-greenwashing',
    kind: 'item',
    layer: 'near',
    x: 50,
    y: 85.5,
    width: 12,
    height: 10.5,
    itemId: 'avis-juridique',
  },
  {
    id: 'station-n10',
    label: 'Pupitre de la Charte',
    subtitle: 'Énigme 10 · La Charte Éthique',
    kind: 'puzzle',
    layer: 'near',
    x: 62,
    y: 78,
    width: 17,
    height: 16,
    puzzleLevel: 10,
    stationVariant: 'charter',
    unlockAtLevel: 10,
  },
  {
    id: 'exit-symbiose-observatory',
    label: 'Passerelle vers Symbiose',
    subtitle: "Rejoindre l'Acte IV",
    kind: 'exit',
    layer: 'far',
    x: 87.5,
    y: 56,
    width: 22,
    height: 38,
  },
];

export const SALLE3_HYDRA_MESSAGES: Record<
  9 | 10,
  { tone: HydraTone; message: string }
> = {
  9: {
    tone: 'warning',
    message:
      "Indexation automatique de 230 To d'archives brutes en cours pour l'entraînement…",
  },
  10: {
    tone: 'warning',
    message:
      'Verrouillage éthique activé. En attente de signature de la Charte municipale pour autoriser le redémarrage.',
  },
};

export const SALLE3_STABILIZATION_REPORTS: Record<9 | 10, StabilizationReport> = {
  9: {
    level: 9,
    title: 'Hygiène & Équité des Données',
    stationLabel: "Mur d'Audit des Données",
    summary:
      "Trier les données mortes ou hors sujet allège le stockage, tandis que la collecte de relevés terrain équilibrés corrige les angles morts liés au biais de représentativité.",
    glossaryTerms: ['Hydrologie', 'Topographie', 'Biais'],
  },
  10: {
    level: 10,
    title: 'La Charte Éthique',
    stationLabel: 'Pupitre de la Charte',
    summary:
      "Des règles locales contraignantes, mesurables et vérifiées avant déploiement protègent durablement la ressource en eau contre les promesses de façade du greenwashing.",
    glossaryTerms: ['IA', 'IA Générative', 'Algorithme'],
  },
};

export const SALLE3_STAGE_VISUALS: StageVisualConfig = {
  altText: 'Salle de Gouvernance & Audit',
  maxStage: 2,
  // Keep global crossfade at 0 until Stage 2 so the terrace doors stay solidly sealed until the Charter is ratified
  globalCrossfadeByStage: [0, 0, 1],
  revealMasks: [
    {
      minStage: 1,
      layers: ['far', 'mid'],
      maskImage:
        'linear-gradient(to right, black 0%, black 48%, transparent 62%)',
    },
  ],
  ambientEffects: [],
  beacons: [
    {
      left: '44%',
      top: '21%',
      sizeClass: 'w-20 h-10',
      layer: 'far',
      resolveAtStage: 1,
      alertClass: 'bg-amber-500/35',
      resolvedClass: 'bg-emerald-400/35',
      pulseOnAlert: true,
    },
    {
      left: '60%',
      top: '18%',
      sizeClass: 'w-24 h-12',
      layer: 'far',
      resolveAtStage: 2,
      alertClass: 'bg-amber-500/35',
      resolvedClass: 'bg-emerald-400/40',
      pulseOnAlert: true,
    },
    {
      left: '87.5%',
      top: '56%',
      sizeClass: 'w-32 h-24',
      layer: 'far',
      resolveAtStage: 2,
      alertClass: 'bg-rose-500/30',
      resolvedClass: 'bg-emerald-400/45',
      pulseOnAlert: true,
    },
  ],
  pulseTargets: {
    1: { x: '33%', y: '51%' },
    2: { x: '62%', y: '78%' },
  },
  pulseTone: 'emerald',
};

export function getSalle3GuideMessage(state: RoomState): {
  emotion: NaiaPortraitEmotion;
  message: string;
} {
  if (state.roomCompleted) {
    return {
      emotion: 'happy',
      message:
        "Audit validé et Charte ratifiée ! Le passage vers l'Observatoire Symbiose est désormais ouvert.",
    };
  }

  if (state.currentLevel === 9) {
    return {
      emotion: 'neutral',
      message:
        "Avant de relancer l'entraînement, il faut assainir les jeux de données et corriger les biais entre quartiers. Explorez la salle pour lancer l'audit.",
    };
  }

  return {
    emotion: 'neutral',
    message:
      "Les données sont propres et équitables ! Il reste à adopter une Charte municipale de l'IA Responsable vraiment contraignante.",
  };
}
