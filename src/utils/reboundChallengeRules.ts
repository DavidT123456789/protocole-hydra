// Règles pures et déterministes pour le Dossier #3 (Salle 3) :
// Effet rebond (Paradoxe de Jevons) — Pupitre d'audit prospectif HYDRA.

export type ReboundChipMode = 'legacy' | 'new_5x';

export type ReboundRuleId = 'auto_everywhere' | 'volume_quotas' | 'drift_alerts' | 'hide_water_cost';

export interface ReboundRuleDef {
  id: ReboundRuleId;
  label: string;
  shortDesc: string;
  /** État initial sur la projection HYDRA non régulée */
  initialEnabled: boolean;
  /** État requis pour bloquer durablement l'effet rebond */
  targetEnabled: boolean;
}

export interface ReboundConsoleState {
  chipMode: ReboundChipMode;
  rules: Record<ReboundRuleId, boolean>;
}

export interface ReboundSpec {
  legacyMlPerRequest: number;
  legacyMonthlyMillions: number;
  legacyMonthlyLiters: number;
  newChipMlPerRequest: number;
  maxMonthlyLiters: number;
}

export const REBOUND_SPEC: ReboundSpec = {
  legacyMlPerRequest: 12,
  legacyMonthlyMillions: 1.0,
  legacyMonthlyLiters: 12000,
  newChipMlPerRequest: 2.4,
  maxMonthlyLiters: 6000,
};

export const REBOUND_RULES: readonly ReboundRuleDef[] = [
  {
    id: 'auto_everywhere',
    label: 'Génération auto (pages & e-mails)',
    shortDesc: 'Déclenche une image IA par défaut sans demande utilisateur.',
    initialEnabled: true,
    targetEnabled: false,
  },
  {
    id: 'volume_quotas',
    label: 'Plafonds de volume (quotas)',
    shortDesc: 'Fixe un quota mensuel maximal par service municipal.',
    initialEnabled: false,
    targetEnabled: true,
  },
  {
    id: 'drift_alerts',
    label: 'Compteur eau & alertes de dérive',
    shortDesc: 'Mesure la consommation en continu et alerte avant dépassement.',
    initialEnabled: false,
    targetEnabled: true,
  },
  {
    id: 'hide_water_cost',
    label: 'Masquer le coût eau aux agents',
    shortDesc: 'Cache les compteurs pour éviter de freiner l’adoption.',
    initialEnabled: false,
    targetEnabled: false,
  },
];

export const INITIAL_REBOUND_STATE: ReboundConsoleState = {
  chipMode: 'new_5x',
  rules: {
    auto_everywhere: true,
    volume_quotas: false,
    drift_alerts: false,
    hide_water_cost: false,
  },
};

export interface ReboundMetrics {
  mlPerRequest: number;
  monthlyMillions: number;
  monthlyLiters: number;
  /** Variation en % par rapport à l'ancienne puce (12 000 L/mois) */
  deltaVsLegacyPct: number;
  isWithinCeiling: boolean;
  hasTransparencyConflict: boolean;
}

/**
 * Calcule la projection mensuelle d'eau selon la puce sélectionnée et les garde-fous actifs.
 * - Puce actuelle (référence historique) : 12 mL × 1,0 M = 12 000 L/mois.
 * - Nouvelle puce ×5 (2,4 mL/image) sans garde-fou : 10,0 M × 2,4 mL = 24 000 L/mois (+100 % -> paradoxe de Jevons).
 * - Nouvelle puce ×5 avec déclenchement sur demande + quotas + alertes (sans opacité) :
 *   1,5 M × 2,4 mL = 3 600 L/mois (-70 % vs référence).
 */
export function computeReboundMetrics(state: ReboundConsoleState): ReboundMetrics {
  if (state.chipMode === 'legacy') {
    return {
      mlPerRequest: REBOUND_SPEC.legacyMlPerRequest,
      monthlyMillions: REBOUND_SPEC.legacyMonthlyMillions,
      monthlyLiters: REBOUND_SPEC.legacyMonthlyLiters,
      deltaVsLegacyPct: 0,
      isWithinCeiling: false,
      hasTransparencyConflict: false,
    };
  }

  let millions = 5.0; // Hausse naturelle de volume dès qu'un service devient 5× plus rapide/économique
  if (state.rules.auto_everywhere) {
    millions += 5.0; // Génération automatique partout -> 10,0 M appels/mois (×10)
  }
  if (state.rules.volume_quotas) {
    millions -= 2.0; // Quotas mensuels par service
  }
  const hasTransparencyConflict = state.rules.hide_water_cost;
  if (state.rules.drift_alerts && !state.rules.hide_water_cost) {
    millions -= 1.5; // Mesure continue et alertes visibles
  }
  if (state.rules.hide_water_cost) {
    millions += 2.5; // Opacité -> dérive non détectée
  }

  const clampedMillions = Math.max(0.5, Math.round(millions * 10) / 10);
  const monthlyLiters = Math.round(clampedMillions * 1000 * REBOUND_SPEC.newChipMlPerRequest);
  const deltaVsLegacyPct = Math.round(
    ((monthlyLiters - REBOUND_SPEC.legacyMonthlyLiters) / REBOUND_SPEC.legacyMonthlyLiters) * 100
  );

  return {
    mlPerRequest: REBOUND_SPEC.newChipMlPerRequest,
    monthlyMillions: clampedMillions,
    monthlyLiters,
    deltaVsLegacyPct,
    isWithinCeiling: monthlyLiters <= REBOUND_SPEC.maxMonthlyLiters,
    hasTransparencyConflict,
  };
}

export type ReboundIssueCode =
  | 'legacy_chip_selected'
  | 'auto_trigger_active'
  | 'opacity_enabled'
  | 'missing_quotas'
  | 'missing_alerts';

export interface ReboundEvaluation {
  isValid: boolean;
  metrics: ReboundMetrics;
  issues: ReboundIssueCode[];
  feedback: string;
}

export function evaluateReboundDeployment(state: ReboundConsoleState): ReboundEvaluation {
  const metrics = computeReboundMetrics(state);
  const issues: ReboundIssueCode[] = [];

  if (state.chipMode !== 'new_5x') {
    issues.push('legacy_chip_selected');
  }
  if (state.rules.auto_everywhere) {
    issues.push('auto_trigger_active');
  }
  if (state.rules.hide_water_cost) {
    issues.push('opacity_enabled');
  }
  if (!state.rules.volume_quotas) {
    issues.push('missing_quotas');
  }
  if (!state.rules.drift_alerts) {
    issues.push('missing_alerts');
  }

  if (issues.length === 0 && metrics.isWithinCeiling) {
    return {
      isValid: true,
      metrics,
      issues: [],
      feedback:
        'Effet rebond bloqué ! En couplant la puce ×5 à un déclenchement sur demande, des quotas mensuels et des alertes visibles, la consommation chute à 3 600 L/mois (-70 % par rapport aux 12 000 L d’avant, au lieu d’exploser à 24 000 L).',
    };
  }

  if (issues.includes('legacy_chip_selected')) {
    return {
      isValid: false,
      metrics,
      issues,
      feedback:
        'Vous êtes resté sur l’ancienne puce (12 000 L/mois). Basculez sur la « Nouvelle puce ×5 » puis réglez les garde-fous pour passer sous les 6 000 L/mois sans effet rebond.',
    };
  }

  if (issues.includes('auto_trigger_active')) {
    return {
      isValid: false,
      metrics,
      issues,
      feedback: `Effet rebond actif (${metrics.monthlyLiters.toLocaleString('fr-FR')} L/mois) ! La génération automatique par défaut sur chaque page et e-mail multiplie les appels inutiles : coupez-la pour passer à un usage sur demande.`,
    };
  }

  if (issues.includes('opacity_enabled')) {
    return {
      isValid: false,
      metrics,
      issues,
      feedback: `Dérive non maîtrisée (${metrics.monthlyLiters.toLocaleString('fr-FR')} L/mois) : masquer le coût en eau aux agents empêche toute prise de conscience et annule les alertes. La transparence est indispensable.`,
    };
  }

  if (issues.includes('missing_quotas') && issues.includes('missing_alerts')) {
    return {
      isValid: false,
      metrics,
      issues,
      feedback: `Projection à ${metrics.monthlyLiters.toLocaleString('fr-FR')} L/mois (plafond ≤ 6 000 L) : couper la génération auto ne suffit pas. Ajoutez des quotas de volume et des alertes de dérive pour verrouiller les gains de la puce ×5.`,
    };
  }

  if (issues.includes('missing_quotas')) {
    return {
      isValid: false,
      metrics,
      issues,
      feedback: `Projection à ${metrics.monthlyLiters.toLocaleString('fr-FR')} L/mois (plafond ≤ 6 000 L) : sans plafonds de volume (quotas), l’augmentation progressive des usages finit par annuler le gain d’efficacité.`,
    };
  }

  return {
    isValid: false,
    metrics,
    issues,
    feedback: `Projection à ${metrics.monthlyLiters.toLocaleString('fr-FR')} L/mois (plafond ≤ 6 000 L) : activez le compteur eau et les alertes de dérive pour repérer et stopper toute envolée des usages.`,
  };
}
