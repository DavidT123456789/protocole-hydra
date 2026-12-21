export type FlowMeterState = 'idle' | 'under' | 'ok' | 'over';

export type WaterColumnTone = 'idle' | 'testing' | 'ok' | 'alert';

/**
 * Computes the calibrated fill percentage (0..100) for a vertical water column gauge.
 * Returns 0 when idle/unmeasured, clamps positive values cleanly so tiny non-zero volumes
 * (like 12 L on a 2 000 L scale) remain visibly legible above the base rim.
 */
export function computeWaterColumnFillPct(
  valueLiters: number | null,
  maxLiters: number,
  options?: { minVisiblePct?: number; maxClampPct?: number }
): number {
  if (valueLiters === null || !Number.isFinite(valueLiters) || valueLiters <= 0 || maxLiters <= 0) {
    return 0;
  }
  const minVisiblePct = options?.minVisiblePct ?? 4;
  const maxClampPct = options?.maxClampPct ?? 97;
  const rawPct = (valueLiters / maxLiters) * 100;
  return Math.max(minVisiblePct, Math.min(maxClampPct, Math.round(rawPct * 10) / 10));
}

/**
 * Computes the exact vertical position (0..100 from bottom) for a reference or ceiling tick
 * inside the graduated glass chamber.
 */
export function computeThresholdPositionPct(thresholdValue: number, maxValue: number): number {
  if (maxValue <= 0 || !Number.isFinite(thresholdValue)) return 0;
  return Math.max(0, Math.min(100, (thresholdValue / maxValue) * 100));
}

/**
 * Resolves the flowmeter status from a measured flow value vs exact target flow.
 */
export function computeFlowmeterState(
  measuredFlow: number | null,
  targetFlow: number
): FlowMeterState {
  if (measuredFlow === null) return 'idle';
  if (measuredFlow > targetFlow) return 'over';
  if (measuredFlow === targetFlow) return 'ok';
  return 'under';
}

/**
 * Computes the horizontal progress bar fill percentage (0..100) for the inline flowmeter.
 */
export function computeFlowGaugeFillPct(
  measuredFlow: number | null,
  maxFlow: number
): number {
  if (measuredFlow === null || maxFlow <= 0 || measuredFlow <= 0) return 0;
  return Math.max(0, Math.min(100, (measuredFlow / maxFlow) * 100));
}

export interface FlowmeterInspectionCopy {
  tone: FlowMeterState;
  statusLabel: string;
  detail: string;
}

/**
 * Returns concise, non-spoiling diegetic inspection copy for the inline flowmeter
 * hover/focus tooltip so players understand why `---` is shown between valve adjustments.
 */
export function getFlowmeterInspectionCopy(
  measuredFlow: number | null,
  targetFlow: number,
  unit = 'L/s'
): FlowmeterInspectionCopy {
  const tone = computeFlowmeterState(measuredFlow, targetFlow);
  if (measuredFlow === null || tone === 'idle') {
    return {
      tone: 'idle',
      statusLabel: `Sortie fermée · 0 ${unit}`,
      detail:
        "Circuit en charge mais immobile : tant que la vanne de sortie est fermée, l'eau ne circule pas, donc le débit vaut 0. Réglez les volants puis basculez le levier pour mesurer le débit.",
    };
  }
  if (tone === 'over') {
    return {
      tone: 'over',
      statusLabel: `Surpression · ${measuredFlow} ${unit}`,
      detail: `Débit supérieur à la cible (${targetFlow} ${unit}). Fermez des vannes puis rouvrez le levier.`,
    };
  }
  if (tone === 'under') {
    return {
      tone: 'under',
      statusLabel: `Sous-débit · ${measuredFlow} ${unit}`,
      detail: `Débit inférieur à la cible (${targetFlow} ${unit}). Rouvrez une vanne puis testez le levier.`,
    };
  }
  return {
    tone: 'ok',
    statusLabel: `Débit stabilisé · ${measuredFlow} ${unit}`,
    detail: 'Vanne verrouillée : débit nominal acheminé vers les serveurs HYDRA.',
  };
}

/**
 * Computes normalized quarter-turn lever progress (0 = vertical closed, 1 = +90° horizontal open)
 * from a pointer position relative to the valve pivot center.
 */
export function computeQuarterTurnProgress(
  dxFromPivot: number,
  dyFromPivot: number
): number {
  // Angle in degrees where 0° = straight UP (0, -1) and +90° = straight RIGHT (+1, 0)
  const angleRad = Math.atan2(dxFromPivot, -dyFromPivot);
  const angleDeg = (angleRad * 180) / Math.PI;
  if (angleDeg <= 0) return 0;
  if (angleDeg >= 90) return 1;
  return Math.round((angleDeg / 90) * 1000) / 1000;
}

export const LEVEL1_SESSION_IMAGES = 1500;
export const LEVEL1_SESSION_LITERS = 18;
export const LEVEL1_SESSION_ML = LEVEL1_SESSION_LITERS * 1000;
export const LEVEL1_DIRECT_COOLING_PCT = 60;
export const LEVEL1_DIRECT_COOLING_LITERS = 10.8;
export const LEVEL1_ELECTRICITY_PCT = 40;
export const LEVEL1_ELECTRICITY_LITERS = 7.2;
export const LEVEL1_TANK_CAPACITY_LITERS = 20;
export const LEVEL1_TARGET_ML = 12;
export const LEVEL1_PIPETTE_SCALE_MAX_ML = 30;
export const LEVEL1_SLIDER_MAX_ML = 30;
export const LEVEL1_MAX_INPUT_ML = 999;

export interface Level1WaterBenchmark {
  id: string;
  label: string;
  approxMl: number;
}

export const LEVEL1_WATER_BENCHMARKS: readonly Level1WaterBenchmark[] = [
  { id: 'dessert-spoon', label: '1 cuillère à dessert', approxMl: 10 },
  { id: 'tablespoon', label: '1 cuillère à soupe', approxMl: 15 },
  { id: 'sip', label: '1 petite gorgée', approxMl: 30 },
];

export interface WaterVolumeEquivalent {
  id: string;
  label: string;
  referenceMl?: number;
}

/**
 * Translates any positive millilitre setting (1..999 mL) into a concrete everyday
 * water benchmark across the entire input range so learners get intuitive scale feedback
 * right next to the graduated vial without narrowing or spoiling the target answer.
 */
export function getWaterVolumeEquivalent(valueMl: number): WaterVolumeEquivalent | null {
  if (!Number.isFinite(valueMl) || valueMl <= 0) return null;
  const ml = Math.round(valueMl);
  if (ml <= 2) {
    return { id: 'drops', label: ml === 1 ? '≈ 20 gouttes' : '≈ quelques gouttes' };
  }
  if (ml <= 7) {
    return { id: 'teaspoon', label: '≈ 1 cuillère à café', referenceMl: 5 };
  }
  if (ml <= 12) {
    return { id: 'dessert-spoon', label: '≈ 1 cuillère à dessert', referenceMl: 10 };
  }
  if (ml <= 20) {
    return { id: 'tablespoon', label: '≈ 1 cuillère à soupe', referenceMl: 15 };
  }
  if (ml <= 45) {
    return { id: 'sip', label: '≈ 1 petite gorgée', referenceMl: 30 };
  }
  if (ml <= 125) {
    return { id: 'half-glass', label: "≈ ½ verre d'eau", referenceMl: 100 };
  }
  if (ml <= 275) {
    return { id: 'glass', label: "≈ 1 verre d'eau", referenceMl: 200 };
  }
  if (ml <= 600) {
    return { id: 'small-bottle', label: '≈ 1 petite bouteille', referenceMl: 500 };
  }
  return { id: 'carafe', label: "≈ 1 carafe d'eau", referenceMl: 1000 };
}

/**
 * Checks whether the learner's conversion draft matches 18 L in millilitres (18 000 mL),
 * accepting spaces or narrow no-break spaces between digits.
 */
export function isLevel1ConversionValid(rawDraft: string): boolean {
  const cleaned = rawDraft.replace(/[\s\u00A0\u202F]+/g, '');
  if (!/^\d+$/.test(cleaned)) return false;
  return Number.parseInt(cleaned, 10) === LEVEL1_SESSION_ML;
}

export type DoserTone = 'idle' | 'ready' | 'ok' | 'error';

/**
 * Clamps a numeric volumetric doser setting to a safe integer within [min, max].
 */
export function clampDoserMl(
  value: number,
  min = 0,
  max = LEVEL1_MAX_INPUT_ML
): number {
  if (!Number.isFinite(value)) return min;
  return Math.max(min, Math.min(max, Math.round(value)));
}

/**
 * Computes the calibrated fill percentage (0..100) for the vertical mL laboratory pipette.
 * Keeps tiny positive readings (e.g. 1 mL) visibly legible above the bottom steel collar
 * and clamps values above the visible scale (default 30 mL) cleanly to 100%.
 */
export function computePipetteFillPct(
  valueMl: number,
  visibleMaxMl = LEVEL1_PIPETTE_SCALE_MAX_ML
): number {
  if (!Number.isFinite(valueMl) || valueMl <= 0 || visibleMaxMl <= 0) return 0;
  if (valueMl >= visibleMaxMl) return 100;
  const rawPct = (valueMl / visibleMaxMl) * 100;
  return Math.max(6, Math.min(100, Math.round(rawPct * 10) / 10));
}

/**
 * Returns true when the entered mL value exceeds the visible pipette cylinder scale.
 */
export function isPipetteOverflow(
  valueMl: number,
  visibleMaxMl = LEVEL1_PIPETTE_SCALE_MAX_ML
): boolean {
  return Number.isFinite(valueMl) && valueMl > visibleMaxMl;
}

/**
 * Maps a volumetric reading in mL to a smooth rotary dial angle in degrees
 * (15° per mL = 24 tactile detents per revolution).
 */
export function computeDialAngleDeg(valueMl: number, degreesPerUnit = 15): number {
  if (!Number.isFinite(valueMl) || valueMl <= 0) return 0;
  return Math.round(valueMl * degreesPerUnit * 10) / 10;
}

/**
 * Unwraps an angular delta across the -180°/+180° boundary and converts accumulated
 * rotation into discrete integer detent steps plus leftover residual degrees.
 */
export function consumeRotaryDragDelta(
  prevAngleDeg: number,
  nextAngleDeg: number,
  accumulatedDeg: number,
  degreesPerStep = 14
): { steps: number; nextAccumulatedDeg: number } {
  let delta = nextAngleDeg - prevAngleDeg;
  while (delta > 180) delta -= 360;
  while (delta < -180) delta += 360;
  const total = accumulatedDeg + delta;
  const steps = total >= 0 ? Math.floor(total / degreesPerStep) : Math.ceil(total / degreesPerStep);
  const nextAccumulatedDeg = Math.round((total - steps * degreesPerStep) * 1000) / 1000;
  return { steps, nextAccumulatedDeg };
}

export type Level1CalibrationVerdict = {
  isCorrect: boolean;
  status: 'ok' | 'over' | 'under';
  projectedLiters: number;
  errorMessage: string | null;
};

/**
 * Evaluates a submitted Level 1 water-footprint calculation against the 18 L / 1 500-image
 * session telemetry log without revealing the target answer or duplicating method hints.
 */
export function evaluateLevel1Calibration(valueMl: number): Level1CalibrationVerdict {
  const safeMl = Math.max(0, Math.round(Number.isFinite(valueMl) ? valueMl : 0));
  const projectedLiters = Math.round(((safeMl * LEVEL1_SESSION_IMAGES) / 1000) * 10) / 10;

  if (safeMl === LEVEL1_TARGET_ML) {
    return {
      isCorrect: true,
      status: 'ok',
      projectedLiters: LEVEL1_SESSION_LITERS,
      errorMessage: null,
    };
  }

  const formattedProjected = projectedLiters.toLocaleString('fr-FR', {
    maximumFractionDigits: 1,
  });

  if (safeMl > LEVEL1_TARGET_ML) {
    return {
      isCorrect: false,
      status: 'over',
      projectedLiters,
      errorMessage: `Estimation trop élevée : à ${safeMl} mL par image, 1 500 images consommeraient ${formattedProjected} L au lieu des 18 L relevés.`,
    };
  }

  return {
    isCorrect: false,
    status: 'under',
    projectedLiters,
    errorMessage: `Estimation trop faible : à ${safeMl} mL par image, 1 500 images ne consommeraient que ${formattedProjected} L au lieu des 18 L relevés.`,
  };
}

