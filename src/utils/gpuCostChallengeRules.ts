export type Case1OptionId = 'gpu_dedicated' | 'llm_cloud' | 'cpu_existing';

export type Case1CriterionId = 'accuracy' | 'upw_budget' | 'model_fit';

export interface Case1Spec {
  sensorCount: number;
  sensorSummary: string;
  minAccuracyPct: number;
  maxUpwLiters: number;
  existingCpuLoadPct: number;
  foundryNote: string;
}

export interface Case1Option {
  id: Case1OptionId;
  letter: 'A' | 'B' | 'C';
  title: string;
  detail: string;
  accuracyPct: number;
  upwLiters: number;
  annualUsageLiters: number;
  waterSummaryLabel: string;
  isCorrect: boolean;
  violatedCriteria: Case1CriterionId[];
  feedback: string;
}

export interface Case1Evaluation {
  optionId: Case1OptionId;
  isValid: boolean;
  violatedCriteria: Case1CriterionId[];
  feedback: string;
}

export const GPU_CASE1_SPEC: Case1Spec = {
  sensorCount: 50,
  sensorSummary: '50 capteurs de débit · 1 relevé/min',
  minAccuracyPct: 94,
  maxUpwLiters: 500,
  existingCpuLoadPct: 35,
  foundryNote:
    'Graver les puces (GPU et mémoire) d’un serveur IA neuf consomme 1 200 à 2 500 L d’eau ultra-pure (rinçage des plaquettes de silicium). Un LLM cloud sollicite en plus le refroidissement des serveurs toute l’année (> 1 500 L/an).',
};

export const GPU_CASE1_OPTIONS: readonly Case1Option[] = [
  {
    id: 'gpu_dedicated',
    letter: 'A',
    title: 'Acheter 1 mini-serveur GPU neuf dédié',
    detail: 'Modèle profond calibré sur mesure · 98 % de précision · hébergé en local.',
    accuracyPct: 98,
    upwLiters: 1600,
    annualUsageLiters: 180,
    waterSummaryLabel: '1 780 L (1 600 L usine)',
    isCorrect: false,
    violatedCriteria: ['upw_budget'],
    feedback:
      'Hors plafond eau : 98 % de précision dépassent inutilement l’exigence (≥ 94 %), mais ce serveur GPU neuf consomme 1 780 L la 1re année (1 600 L d’eau ultra-pure pour graver ses puces + 180 L/an en usage, pour un plafond de 500 L).',
  },
  {
    id: 'llm_cloud',
    letter: 'B',
    title: 'Analyser les flux via un LLM sur GPU cloud 24h/24',
    detail: 'Aucun achat matériel par la ville · 95 % de précision · facturation à l’usage.',
    accuracyPct: 95,
    upwLiters: 0,
    annualUsageLiters: 1850,
    waterSummaryLabel: '1 850 L/an (cloud GPU)',
    isCorrect: false,
    violatedCriteria: ['model_fit'],
    feedback:
      'Piège du « zéro achat » : solliciter un LLM sur GPU cloud 24h/24 pour lire 50 valeurs numériques déplace l’impact vers environ 1 850 L d’eau par an (refroidissement des baies + amortissement des puces, plafond : 500 L).',
  },
  {
    id: 'cpu_existing',
    letter: 'C',
    title: 'Déployer un modèle statistique léger sur les CPU existants',
    detail: 'Installé sur les serveurs municipaux en place (+8 % de charge) · 96 % de précision.',
    accuracyPct: 96,
    upwLiters: 0,
    annualUsageLiters: 12,
    waterSummaryLabel: '12 L/an · 0 L usine',
    isCorrect: true,
    violatedCriteria: [],
    feedback:
      'Arbitrage conforme ! 96 % de précision couvrent le besoin (≥ 94 %) avec 0 L d’eau ultra-pure de fabrication et seulement 12 L d’eau sur la 1re année, en exploitant la marge disponible des CPU existants (charge portée à 43 %).',
  },
] as const;

export function getCase1Year1WaterLiters(option: Pick<Case1Option, 'upwLiters' | 'annualUsageLiters'>): number {
  return option.upwLiters + option.annualUsageLiters;
}

export function getCase1Option(optionId: Case1OptionId): Case1Option {
  const found = GPU_CASE1_OPTIONS.find((opt) => opt.id === optionId);
  if (!found) {
    throw new Error(`Option Cas 1 inconnue : ${optionId}`);
  }
  return found;
}

export function evaluateCase1Choice(optionId: Case1OptionId): Case1Evaluation {
  const opt = getCase1Option(optionId);
  return {
    optionId: opt.id,
    isValid: opt.isCorrect,
    violatedCriteria: [...opt.violatedCriteria],
    feedback: opt.feedback,
  };
}

// ============================================================================
// Cas 2 (Dossier #2 · Salle 2) : Mutualisation & planning nocturne (00h -> 08h)
// ============================================================================

export type InfraChoiceId = 'three_dedicated' | 'shared_one';
export type ServiceId = 'piscine' | 'lycee' | 'mairie';
export type SlotIndex = 0 | 1 | 2 | 3;

export interface NightSlotDef {
  index: SlotIndex;
  label: string;
  startHour: number;
  endHour: number;
}

export interface MunicipalServiceDef {
  id: ServiceId;
  name: string;
  shortName: string;
  taskLabel: string;
  durationHours: number;
  deadlineHour: number;
  deadlineLabel: string;
}

export interface InfraOptionDef {
  id: InfraChoiceId;
  label: string;
  shortLabel: string;
  detail: string;
  newServersCount: number;
  upwLiters: number;
  utilizationPerServerPct: number;
  isShared: boolean;
}

export interface Case2State {
  infraChoice: InfraChoiceId;
  slotByService: Record<ServiceId, SlotIndex>;
}

export interface Case2Metrics {
  newServersCount: number;
  upwLiters: number;
  utilizationPct: number;
  utilizationLabel: string;
  isShared: boolean;
  conflictingSlotIndices: SlotIndex[];
  conflictCount: number;
  lateServiceIds: ServiceId[];
  onTimeCount: number;
  totalServices: number;
}

export type Case2IssueCode = 'deadline_missed' | 'slot_conflict' | 'dedicated_waste';

export interface Case2Evaluation {
  isValid: boolean;
  issues: Case2IssueCode[];
  feedback: string;
  metrics: Case2Metrics;
}

export const GPU_CASE2_SLOTS: readonly NightSlotDef[] = [
  { index: 0, label: '00h–02h', startHour: 0, endHour: 2 },
  { index: 1, label: '02h–04h', startHour: 2, endHour: 4 },
  { index: 2, label: '04h–06h', startHour: 4, endHour: 6 },
  { index: 3, label: '06h–08h', startHour: 6, endHour: 8 },
] as const;

export const GPU_CASE2_SERVICES: readonly MunicipalServiceDef[] = [
  {
    id: 'piscine',
    name: 'Piscine municipale',
    shortName: 'Piscine',
    taskLabel: 'Prévision pompes & bassins (2 h)',
    durationHours: 2,
    deadlineHour: 4,
    deadlineLabel: 'Prêt avant 04h00',
  },
  {
    id: 'lycee',
    name: 'Lycée municipal',
    shortName: 'Lycée',
    taskLabel: 'Prévision chauffage classes (2 h)',
    durationHours: 2,
    deadlineHour: 6,
    deadlineLabel: 'Prêt avant 06h00',
  },
  {
    id: 'mairie',
    name: 'Hôtel de Ville',
    shortName: 'Mairie',
    taskLabel: 'Prévision chauffage bureaux (2 h)',
    durationHours: 2,
    deadlineHour: 8,
    deadlineLabel: 'Prêt avant 08h00',
  },
] as const;

export const GPU_CASE2_INFRA_OPTIONS: readonly InfraOptionDef[] = [
  {
    id: 'three_dedicated',
    label: '3 serveurs isolés',
    shortLabel: '3 serveurs isolés',
    detail: '1 serveur dédié par bâtiment (inactif 92 % du temps)',
    newServersCount: 3,
    upwLiters: 3600,
    utilizationPerServerPct: 8,
    isShared: false,
  },
  {
    id: 'shared_one',
    label: '1 serveur partagé',
    shortLabel: '1 serveur partagé',
    detail: '1 seul serveur mutualisé entre les 3 bâtiments en créneaux décalés',
    newServersCount: 1,
    upwLiters: 1200,
    utilizationPerServerPct: 25,
    isShared: true,
  },
] as const;

/**
 * État initial volontairement imparfait :
 * - Infrastructure suréquipée (3 serveurs isolés à 8 % d'usage chacun)
 * - Et créneaux contenant 1 conflit (Piscine + Mairie sur 02h–04h) + 1 retard (Lycée sur 06h–08h > 06h00)
 *   afin que le passage en serveur mutualisé demande un véritable arbitrage horaire.
 */
export const INITIAL_CASE2_STATE: Case2State = {
  infraChoice: 'three_dedicated',
  slotByService: {
    piscine: 1,
    lycee: 3,
    mairie: 1,
  },
};

export function getInfraOption(id: InfraChoiceId): InfraOptionDef {
  const found = GPU_CASE2_INFRA_OPTIONS.find((opt) => opt.id === id);
  if (!found) {
    throw new Error(`Infrastructure Cas 2 inconnue : ${id}`);
  }
  return found;
}

export function computeCase2Metrics(state: Case2State): Case2Metrics {
  const infra = getInfraOption(state.infraChoice);

  const lateServiceIds: ServiceId[] = [];
  for (const service of GPU_CASE2_SERVICES) {
    const slotIdx = state.slotByService[service.id];
    const slot = GPU_CASE2_SLOTS[slotIdx];
    if (slot.endHour > service.deadlineHour) {
      lateServiceIds.push(service.id);
    }
  }

  const slotCounts: Record<SlotIndex, number> = { 0: 0, 1: 0, 2: 0, 3: 0 };
  for (const service of GPU_CASE2_SERVICES) {
    const slotIdx = state.slotByService[service.id];
    slotCounts[slotIdx] += 1;
  }

  const conflictingSlotIndices: SlotIndex[] = [];
  if (infra.isShared) {
    for (const slot of GPU_CASE2_SLOTS) {
      if (slotCounts[slot.index] > 1) {
        conflictingSlotIndices.push(slot.index);
      }
    }
  }

  const utilizationLabel = infra.isShared
    ? `Actif 6 h/24 h (${infra.utilizationPerServerPct} %)`
    : `Actif 2 h/24 h (${infra.utilizationPerServerPct} %)`;

  return {
    newServersCount: infra.newServersCount,
    upwLiters: infra.upwLiters,
    utilizationPct: infra.utilizationPerServerPct,
    utilizationLabel,
    isShared: infra.isShared,
    conflictingSlotIndices,
    conflictCount: conflictingSlotIndices.length,
    lateServiceIds,
    onTimeCount: GPU_CASE2_SERVICES.length - lateServiceIds.length,
    totalServices: GPU_CASE2_SERVICES.length,
  };
}

export function evaluateCase2Deployment(state: Case2State): Case2Evaluation {
  const metrics = computeCase2Metrics(state);
  const issues: Case2IssueCode[] = [];

  if (state.infraChoice === 'three_dedicated') {
    issues.push('dedicated_waste');
  }

  if (metrics.conflictCount > 0) {
    issues.push('slot_conflict');
  }

  if (metrics.lateServiceIds.length > 0) {
    issues.push('deadline_missed');
  }

  if (issues.length === 0) {
    return {
      isValid: true,
      issues: [],
      metrics,
      feedback:
        'Mutualisation validée ! Partager un seul serveur en créneaux décalés triple son taux d’utilisation réel (25 % contre 8 % sur machines isolées), respecte les 3 échéances et économise 2 400 L d’eau ultra-pure de fabrication (2 serveurs évités).',
    };
  }

  if (state.infraChoice === 'three_dedicated') {
    const lateSuffix =
      metrics.lateServiceIds.length > 0
        ? ' De plus, au moins un bâtiment termine après son heure limite.'
        : '';
    return {
      isValid: false,
      issues,
      metrics,
      feedback: `Gaspillage matériel : 3 serveurs isolés immobilisent 3 600 L d’eau ultra-pure pour ne tourner chacun que 2 h/24 h (8 % d’activité). Passez sur 1 serveur partagé et décalez les créneaux.${lateSuffix}`,
    };
  }

  if (metrics.conflictCount > 0 && metrics.lateServiceIds.length > 0) {
    return {
      isValid: false,
      issues,
      metrics,
      feedback:
        'Planning invalide : deux bâtiments se chevauchent sur le même créneau et au moins une prévision termine après son heure limite. Placez chaque bâtiment sur une tranche libre avant son échéance.',
    };
  }

  if (metrics.conflictCount > 0) {
    const conflictLabels = metrics.conflictingSlotIndices
      .map((idx) => GPU_CASE2_SLOTS[idx].label)
      .join(', ');
    return {
      isValid: false,
      issues,
      metrics,
      feedback: `Conflit sur le serveur partagé (${conflictLabels}) : deux calculs ne peuvent pas tourner en même temps sur la même machine. Attribuez un créneau distinct à chaque bâtiment.`,
    };
  }

  const lateNames = metrics.lateServiceIds
    .map((id) => {
      const s = GPU_CASE2_SERVICES.find((svc) => svc.id === id)!;
      return `${s.shortName} (limite ${String(s.deadlineHour).padStart(2, '0')}h00)`;
    })
    .join(', ');
  return {
    isValid: false,
    issues,
    metrics,
    feedback: `Échéance dépassée pour ${lateNames}. Déplacez ce calcul plus tôt dans la nuit pour que les bâtiments soient prêts à l’ouverture.`,
  };
}
