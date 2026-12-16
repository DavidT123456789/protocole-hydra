export function formatMissionClock(elapsedSeconds: number): string {
  const safeSeconds = Math.max(0, Math.floor(elapsedSeconds));
  const m = Math.floor(safeSeconds / 60);
  const s = safeSeconds % 60;
  return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
}

export const MAX_LIVES = 3;
export const HEART_COST_POINTS = 150;
export const SCANNER_COST_POINTS = 25;
export const LAB_REOPEN_PENALTY_POINTS = 50;
export const TERM_DISCOVERY_DELAY_MS = 2500; // 2,5 s de lecture avant validation dans le glossaire
export const TERM_DISCOVERY_POINTS = 15;
export const LOCKOUT_RESTORE_LIVES = 2; // Reprise avec 2 vies sur 3 pour maintenir la tension

export type ActId = 1 | 2 | 3 | 4;

const ACT_ROMAN: Record<ActId, string> = {
  1: 'I',
  2: 'II',
  3: 'III',
  4: 'IV',
};

export function formatActRoman(actId: ActId): string {
  return ACT_ROMAN[actId];
}

export interface ActCheckpoint {
  actId: ActId;
  level: number;
  score: number;
  baseNetworkWater: number;
  elapsedSeconds: number;
}

export interface Evaluation {
  title: string;
  description: string;
  impact: string;
  feasibility: string;
  precision: string;
  originality: string;
  score: number;
  waterSaved: string;
  feedback: string;
}

export const HINTS: Record<number, string | Record<number, string>> = {
  1: "Une fois les 18 L exprimés en millilitres, simplifiez les deux nombres par 100 (deux zéros de moins de chaque côté) : la division se fait alors facilement de tête !",
  2: "Plutôt que d'additionner les vannes ouvertes, soustrayez la cible au total (225 − 135 = 90 L/s) et cherchez 2 vannes dont la somme fait 90 !",
  3: "Comparez chaque secteur au repos (~4,3 bar et ~5 L/min) : un usage nocturne prévu élève le débit seul, alors qu'une vraie fuite provoque en plus une chute de pression.",
  4: "Procédez par élimination : écartez d'emblée le site dont la latence dépasse 40 ms, puis comparez les 3 systèmes de refroidissement sur les sites restants pour respecter à la fois le seuil d'eau et le PUE.",
  5: "Cherchez sur la courbe le creux suffisamment large sous la ligne pointillée, bien avant la remontée du pic matinal.",
  6: "Calculez l'ordre de grandeur : à 2,5 Wh par requête, le grand LLM (175B) dépasse seul le plafond de 50 kWh/jour dès 20 000 requêtes ! Réservez-le uniquement aux tâches rares et complexes.",
  7: {
    1: "Inspectez les journaux système de chaque composant : cherchez celui qui enregistre des erreurs EDAC non corrigibles plutôt que de vous arrêter à la température.",
    2: "Principe de réparabilité : fabriquer ou remplacer un serveur entier mobilise beaucoup plus d'eau virtuelle que de n'intervenir que sur le composant défectueux.",
    3: "Une pièce hors service ne doit ni dormir dans une armoire ni transmettre la panne à quelqu'un d'autre : cherchez la filière capable d'en récupérer proprement les matières premières.",
  },
  8: {
    1: "Comparez le principe et la sortie de chaque option : cherchez un circuit étanche où l'eau ne se perd pas et où la chaleur des serveurs devient utile à l'extérieur.",
    2: "Partez de la source de chaleur (les serveurs) et alternez toujours entre un échangeur (qui transfère la chaleur) et une conduite (qui transporte l'eau), jusqu'au retour refroidi.",
  },
  9: {
    1: "Pour passer sous 75 To, passez chaque jeu au crible de 3 questions : concerne-t-il bien notre bassin local ? Est-il déjà couvert par un autre jeu ? Son format est-il vraiment adapté à des calculs ?",
    2: "Observez l'encadré d'audit du Quartier Nord : demandez-vous si l'angle mort vient d'un manque de puissance de calcul ou d'un déficit de mesures terrain sur ce territoire.",
  },
  10: "Il y a exactement 4 articles réellement contraignants à retenir : écartez les promesses floues, symboliques, différées ou sans contrôle indépendant.",
  11: "Dans le bloc if, une seule condition vraie suffit à couper la pompe (opérateur logique OU) ; dans le else, calculez d'abord le besoin puis choisissez le créneau où l'évaporation est la plus faible.",
  12: "Commencez par couper la Publicité (très gourmande en MW), calez Citoyens dans sa fourchette, puis répartissez le reste entre Climat et Réseaux en surveillant la jauge MW.",
};

export function getLevelHint(level: number, step?: number): string | null {
  const entry = HINTS[level];
  if (!entry) return null;
  if (typeof entry === 'string') return entry;
  return step !== undefined ? entry[step] ?? null : null;
}

export const FACTS: Record<number, string> = {
  2: "Une requête IA consomme peu d'eau prise isolément (quelques gouttes directement pour refroidir les serveurs, et jusqu'à quelques millilitres en comptant l'eau nécessaire à la production d'électricité). C'est l'effet volume, avec des milliards de requêtes par jour, qui pèse sur les ressources !",
  3: "Dans les datacenters classiques à tours évaporatives, une grande partie de l'eau de refroidissement s'évapore définitivement dans l'atmosphère pour évacuer la chaleur des puces. Réguler précisément le débit des vannes évite de sur-pomper de l'eau potable inutilement !",
  4: "En France, environ 20 % de l'eau potable produite est perdue à cause des fuites dans les réseaux de distribution (données SISPEA / Office français de la biodiversité). C'est 1 litre sur 5 qui n'arrive jamais au robinet !",
  5: "Le « Free Cooling » consiste à utiliser l'air extérieur (souvent dans les régions très froides) pour refroidir les serveurs, évitant ainsi de consommer de l'eau ou de faire tourner de puissantes climatisations.",
  6: "L'intensité carbone représente la quantité de CO₂ émise pour produire l'électricité. Planifier les gros calculs d'IA la nuit permet souvent de profiter d'une électricité plus décarbonée.",
  7: "Entraîner un grand Modèle de Langage (LLM) émet des dizaines à des centaines de tonnes de CO₂ selon sa taille. Un « Petit Modèle Spécialisé » (SLM) est souvent tout aussi performant sur une tâche précise, pour un coût écologique infime.",
  8: "Selon l'ADEME et l'Arcep, la fabrication représente 60 à 80 % de l'empreinte carbone de nos appareils (smartphones, PC) et une part majeure pour les serveurs alimentés par une électricité décarbonée. Réparer plutôt que jeter est le premier geste de sobriété.",
  9: "La « chaleur fatale » (ou chaleur perdue) générée par les serveurs informatiques peut être récupérée ! Plusieurs villes l'utilisent déjà pour chauffer des éco-quartiers ou des piscines municipales.",
  10: "Trier les « données mortes » (doublons, vidéos inutiles) allège les serveurs, mais ce n'est pas tout : si un jeu de données oublie un territoire moins connecté, l'IA reproduit cet angle mort. C'est le biais de représentativité !",
  11: "L'empreinte carbone du secteur numérique mondial représente environ 3,5 à 4 % des émissions globales de gaz à effet de serre (~4,4 % en France selon l'ADEME/Arcep), dépassant celle de l'aviation civile. D'où l'importance de règles éthiques contraignantes.",
  12: "L'IA et le code peuvent aussi aider la planète : des algorithmes d'irrigation intelligente connectés à des capteurs d'humidité permettent de réduire la consommation d'eau agricole jusqu'à 50 % !",
  13: "La sobriété numérique ne consiste pas à renoncer au progrès, mais à arbitrer entre eau, électricité et utilité sociale : préserver les services essentiels tout en coupant les calculs publicitaires superflus !"
};

export interface MissionAct {
  id: ActId;
  label: string;
  title: string;
  subtitle: string;
  startLevel: number;
  endLevel: number;
}

export const MISSION_ACTS: MissionAct[] = [
  {
    id: 1,
    label: 'ACTE I',
    title: 'Urgence Hydrique',
    subtitle: "Mesurer la soif d'HYDRA et stopper les pertes immédiates",
    startLevel: 1,
    endLevel: 3,
  },
  {
    id: 2,
    label: 'ACTE II',
    title: 'Infrastructure Sobre',
    subtitle: "Optimiser l'implantation, l'énergie, les algorithmes et la thermique",
    startLevel: 4,
    endLevel: 8,
  },
  {
    id: 3,
    label: 'ACTE III',
    title: 'Gouvernance & Éthique',
    subtitle: "Assainir les données, corriger les biais et encadrer HYDRA",
    startLevel: 9,
    endLevel: 10,
  },
  {
    id: 4,
    label: 'ACTE IV',
    title: 'Mode Symbiose',
    subtitle: "Mettre l'IA sobre au service de l'eau et de l'éco-innovation",
    startLevel: 11,
    endLevel: 13,
  },
];

export const TOTAL_PLAYABLE_LEVELS = MISSION_ACTS[MISSION_ACTS.length - 1].endLevel;
export const OUTRO_LEVEL = TOTAL_PLAYABLE_LEVELS + 1;

export function getActById(actId: ActId): MissionAct {
  const act = MISSION_ACTS.find((item) => item.id === actId);
  if (!act) {
    throw new Error(`Unknown ActId: ${actId}`);
  }
  return act;
}

export function getActForLevel(level: number): MissionAct | undefined {
  return MISSION_ACTS.find((act) => level >= act.startLevel && level <= act.endLevel);
}

export const LEVEL_NAMES: Record<number, string> = {
  0: "Intro",
  1: "Le Coût Caché",
  2: "Refroidissement",
  3: "Détection de Fuites",
  4: "Stratégie d'Implantation",
  5: "Optimisation Temporelle",
  6: "Sobriété Algorithmique",
  7: "Cycle de Vie du Matériel",
  8: "Valorisation Thermique",
  9: "Hygiène & Équité des Données",
  10: "La Charte Éthique",
  11: "L'Algorithme d'Arrosage",
  12: "L'Équilibre Global",
  13: "L'Innovation Lab",
  14: "Fin"
};
