export type LeakSensorId = 'A' | 'B' | 'C' | 'D' | 'E';

export type LeakRepairPhase = 'idle' | 'detecting' | 'repairing' | 'done';

export type LeakTimeMode = 'day' | 'night';

export interface LeakSensorSpec {
  id: LeakSensorId;
  location: string;
  /** Field context note at 03h00 (night) */
  note: string;
  /** Field context note at 14h00 (daytime peak) */
  dayNote: string;
  /** Pressure at 03h00 (bar) */
  pressureBar: number;
  /** Flow at 03h00 (L/min) */
  nightFlowLpm: number;
  /** Pressure at 14h00 (bar) — busy daytime baseline where leak is masked */
  dayPressureBar: number;
  /** Flow at 14h00 (L/min) — normal daytime consumption across all sectors */
  dayFlowLpm: number;
  /** Percentage coordinates aligned to the visual hubs on /v2/instruments/holo-city-map.webp */
  xPct: number;
  yPct: number;
  /** Preferred side for the compact telemetry callout so callouts never collide */
  calloutSide: 'left' | 'right' | 'top';
}

export interface LeakSensorReading {
  pressureBar: number;
  flowLpm: number;
  note: string;
}

export interface LeakConduitSpec {
  id: string;
  from: LeakSensorId;
  to: LeakSensorId;
  /** SVG quadratic control point in 0..100 viewBox space */
  cx: number;
  cy: number;
  isLeakTrunk?: boolean;
}

export const LEVEL3_LEAK_SENSOR_ID: LeakSensorId = 'C';
export const LEVEL3_FALSE_POSITIVE_ID: LeakSensorId = 'B';
export const LEVEL3_NOMINAL_PRESSURE_BAR = 4.0;
export const LEVEL3_PRESSURE_MAX_BAR = 5.0;
export const LEVEL3_FLOW_MAX_LPM = 80;
export const LEVEL3_HOLO_MAP_SRC = '/v2/instruments/holo-city-map.webp';

export const LEVEL3_SENSORS: readonly LeakSensorSpec[] = [
  {
    id: 'A',
    location: 'Quartier Nord',
    note: 'Consommation domestique minimale',
    dayNote: 'Logements & écoles en activité',
    pressureBar: 4.4,
    nightFlowLpm: 5,
    dayPressureBar: 4.1,
    dayFlowLpm: 34,
    xPct: 38.5,
    yPct: 25.5,
    calloutSide: 'right',
  },
  {
    id: 'B',
    location: 'Centre-Ville',
    note: 'Débit nocturne actif · Voir journal municipal',
    dayNote: 'Pic de journée : commerces, bureaux & hôpital',
    pressureBar: 4.3,
    nightFlowLpm: 52,
    dayPressureBar: 3.8,
    dayFlowLpm: 74,
    xPct: 44.2,
    yPct: 48.2,
    calloutSide: 'left',
  },
  {
    id: 'C',
    location: 'Zone Industrielle',
    note: 'Débit continu relevé · Activité nocturne à vérifier',
    dayNote: 'Usines en production active',
    pressureBar: 3.7,
    nightFlowLpm: 38,
    dayPressureBar: 4.0,
    dayFlowLpm: 62,
    xPct: 64.5,
    yPct: 77.0,
    calloutSide: 'right',
  },
  {
    id: 'D',
    location: 'Quartier Sud',
    note: 'Quartier résidentiel (nuit)',
    dayNote: 'Quartier résidentiel (journée)',
    pressureBar: 4.5,
    nightFlowLpm: 4,
    dayPressureBar: 4.2,
    dayFlowLpm: 29,
    xPct: 23.0,
    yPct: 79.5,
    calloutSide: 'right',
  },
  {
    id: 'E',
    location: 'Banlieue Est',
    note: 'Commerces & bureaux fermés',
    dayNote: 'Commerces & bureaux ouverts',
    pressureBar: 4.2,
    nightFlowLpm: 6,
    dayPressureBar: 4.1,
    dayFlowLpm: 36,
    xPct: 73.1,
    yPct: 54.8,
    calloutSide: 'top',
  },
];

export const LEVEL3_NETWORK_CONDUITS: readonly LeakConduitSpec[] = [
  { id: 'B-A', from: 'B', to: 'A', cx: 41.2, cy: 36.5 },
  { id: 'B-D', from: 'B', to: 'D', cx: 33.5, cy: 64.5 },
  { id: 'B-E', from: 'B', to: 'E', cx: 59.5, cy: 52.0 },
  { id: 'B-C', from: 'B', to: 'C', cx: 55.5, cy: 62.0, isLeakTrunk: true },
];

export interface LeakIsolationVerdict {
  isCorrect: boolean;
  isFalsePositive: boolean;
  errorMessage: string | null;
}

/**
 * Returns the telemetry reading for a sensor at the selected time of day (14h00 vs 03h00).
 */
export function getSensorReading(
  sensor: LeakSensorSpec,
  timeMode: LeakTimeMode
): LeakSensorReading {
  if (timeMode === 'day') {
    return {
      pressureBar: sensor.dayPressureBar,
      flowLpm: sensor.dayFlowLpm,
      note: sensor.dayNote,
    };
  }
  return {
    pressureBar: sensor.pressureBar,
    flowLpm: sensor.nightFlowLpm,
    note: sensor.note,
  };
}

/**
 * Evaluates a learner's leak isolation choice without spoiling the real leaking sector.
 */
export function evaluateLeakIsolation(sensorId: LeakSensorId): LeakIsolationVerdict {
  if (sensorId === LEVEL3_LEAK_SENSOR_ID) {
    return {
      isCorrect: true,
      isFalsePositive: false,
      errorMessage: null,
    };
  }

  if (sensorId === LEVEL3_FALSE_POSITIVE_ID) {
    return {
      isCorrect: false,
      isFalsePositive: true,
      errorMessage:
        "Faux positif : le débit nocturne (52 L/min) provient du nettoyage programmé, mais la pression du secteur reste stable à 4,3 bar.",
    };
  }

  return {
    isCorrect: false,
    isFalsePositive: false,
    errorMessage:
      "Aucune anomalie détectée : ce secteur présente un débit nocturne et une pression stables.",
  };
}

/**
 * Normalizes a pressure measurement in bars to a 0..100% gauge bar width.
 */
export function computePressureFillPct(
  pressureBar: number,
  maxBar = LEVEL3_PRESSURE_MAX_BAR
): number {
  if (!Number.isFinite(pressureBar) || pressureBar <= 0 || maxBar <= 0) return 0;
  return Math.max(0, Math.min(100, Math.round((pressureBar / maxBar) * 1000) / 10));
}

/**
 * Normalizes a flow measurement in L/min to a 0..100% gauge bar width.
 */
export function computeNightFlowFillPct(
  flowLpm: number,
  maxLpm = LEVEL3_FLOW_MAX_LPM
): number {
  if (!Number.isFinite(flowLpm) || flowLpm <= 0 || maxLpm <= 0) return 0;
  return Math.max(0, Math.min(100, Math.round((flowLpm / maxLpm) * 1000) / 10));
}

export function formatPressureBar(pressureBar: number): string {
  return `${pressureBar.toFixed(1).replace('.', ',')} bar`;
}

export function formatNightFlowLpm(flowLpm: number): string {
  return `${Math.round(flowLpm)} L/min`;
}

export function getSensorById(id: LeakSensorId | null): LeakSensorSpec | null {
  if (!id) return null;
  return LEVEL3_SENSORS.find((sensor) => sensor.id === id) ?? null;
}
