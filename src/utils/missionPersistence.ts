import { safeSetItem, safeRemoveItem } from './safeStorage';
import {
  TOTAL_PLAYABLE_LEVELS,
  OUTRO_LEVEL,
  getActForLevel,
  type ActCheckpoint,
} from '../constants';

export const FINAL_IMAGE_STORAGE_KEY = 'hydrosave_final_image';
let finalImageSaveGeneration = 0;

// Courbe lissée de stabilisation du réseau hydrique (N1 = diagnostic pur à 0 %, puis paliers réguliers ~8 % jusqu'à 88 %, +12 % au Labo = 100 %)
export const NETWORK_WATER_BY_LEVEL: Record<number, number> = {
  1: 0,
  2: 8,
  3: 16,
  4: 24,
  5: 32,
  6: 40,
  7: 48,
  8: 56,
  9: 64,
  10: 72,
  11: 80,
  12: 88,
  13: 88,
};

export interface SavedGameInfo {
  level: number;
  score: number;
  elapsedSeconds: number;
  nickname?: string;
  isLockedOut?: boolean;
  isActCheckpointOver?: boolean;
  actCheckpointLabel?: string;
  actCheckpointLevel?: number;
  actCheckpointScore?: number;
}

const LEGACY_MISSION_DURATION_SECONDS = 40 * 60;

export function resolveLegacyElapsedSeconds(raw: {
  elapsedSeconds?: unknown;
  timeLeft?: unknown;
  extraTimeBought?: unknown;
}): number {
  if (typeof raw.elapsedSeconds === 'number' && Number.isFinite(raw.elapsedSeconds)) {
    return Math.max(0, Math.floor(raw.elapsedSeconds));
  }
  if (typeof raw.timeLeft === 'number' && Number.isFinite(raw.timeLeft)) {
    const extra =
      typeof raw.extraTimeBought === 'number' && Number.isFinite(raw.extraTimeBought)
        ? Math.max(0, raw.extraTimeBought)
        : 0;
    return Math.max(0, Math.floor(LEGACY_MISSION_DURATION_SECONDS + extra - raw.timeLeft));
  }
  return 0;
}

export function parseActCheckpoint(raw: unknown): ActCheckpoint | null {
  if (!raw || typeof raw !== 'object') return null;
  const candidate = raw as Partial<ActCheckpoint> & {
    timeLeft?: unknown;
    extraTimeBought?: unknown;
  };
  if (
    candidate.actId !== 1 &&
    candidate.actId !== 2 &&
    candidate.actId !== 3 &&
    candidate.actId !== 4
  ) {
    return null;
  }
  if (
    typeof candidate.level !== 'number' ||
    candidate.level < 1 ||
    candidate.level > TOTAL_PLAYABLE_LEVELS
  ) {
    return null;
  }
  const matchedAct = getActForLevel(candidate.level);
  if (!matchedAct) return null;
  return {
    actId: matchedAct.id,
    level: candidate.level,
    score: typeof candidate.score === 'number' ? Math.max(0, candidate.score) : 0,
    baseNetworkWater:
      typeof candidate.baseNetworkWater === 'number'
        ? Math.max(0, Math.min(88, candidate.baseNetworkWater))
        : NETWORK_WATER_BY_LEVEL[candidate.level - 1] ?? 0,
    elapsedSeconds: resolveLegacyElapsedSeconds(candidate),
  };
}

export function buildSavedGameInfo(data: {
  level: number;
  score: number;
  elapsedSeconds: number;
  lives: number;
  secondChanceUsed: boolean;
  nickname?: string;
  actCheckpoint?: ActCheckpoint | null;
}): SavedGameInfo {
  const isPermanentFail =
    data.level < OUTRO_LEVEL && data.lives <= 0 && data.secondChanceUsed;
  const currentAct = getActForLevel(data.level);
  const isActCheckpointOver = Boolean(
    isPermanentFail && currentAct && currentAct.id > 1
  );
  const cp =
    data.actCheckpoint && currentAct && data.actCheckpoint.actId === currentAct.id
      ? data.actCheckpoint
      : null;

  return {
    level: data.level,
    score: data.score,
    elapsedSeconds: data.elapsedSeconds,
    nickname: data.nickname || '',
    isLockedOut: data.level < OUTRO_LEVEL && data.lives <= 0 && !data.secondChanceUsed,
    isActCheckpointOver,
    actCheckpointLabel: isActCheckpointOver ? currentAct?.label : undefined,
    actCheckpointLevel: isActCheckpointOver
      ? cp?.level ?? currentAct?.startLevel
      : undefined,
    actCheckpointScore: isActCheckpointOver ? cp?.score ?? data.score : undefined,
  };
}

export function saveFinalImageSafely(imgUrl: string | null) {
  const currentGeneration = ++finalImageSaveGeneration;
  if (!imgUrl) {
    safeRemoveItem(FINAL_IMAGE_STORAGE_KEY);
    return;
  }
  if (safeSetItem(FINAL_IMAGE_STORAGE_KEY, imgUrl)) {
    return;
  }
  // Si l'image Base64 dépasse le quota localStorage, compresser en JPEG sur un canvas hors écran
  if (!imgUrl.startsWith('data:image/')) return;
  const img = new Image();
  img.onload = () => {
    if (currentGeneration !== finalImageSaveGeneration) return;
    try {
      const maxDim = 720;
      const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const compressed = canvas.toDataURL('image/jpeg', 0.8);
      if (currentGeneration !== finalImageSaveGeneration) return;
      safeSetItem(FINAL_IMAGE_STORAGE_KEY, compressed);
    } catch {
      // Ignore si le stockage reste saturé ; l'évaluation texte reste sauvegardée
    }
  };
  img.src = imgUrl;
}

export interface ParsedSavedMission {
  level: number;
  score: number;
  baseNetworkWater: number;
  mistakeCount: number;
  devWaterBonus: boolean;
  nickname: string;
  discoveredTerms: string[];
  collectedItems: string[];
  usedItemIds: string[];
  scannedItemIds: string[];
  roomScanCounts: Record<string, number>;
  roomReadyToExit: string | null;
  finalEvaluation: unknown;
  finalLabWaterMl: number | null;
  completedBonus: string[];
  unlockedSecrets: string[];
  bonusShields: number;
  leaderboardRecorded: boolean;
  lives: number;
  elapsedSeconds: number;
  secondChanceUsed: boolean;
  actCheckpoint: ActCheckpoint | null;
  isPermanentFail: boolean;
}

export function parseSavedMissionSummary(rawJson: string): SavedGameInfo | null {
  try {
    const parsed = JSON.parse(rawJson);
    const parsedLevel =
      typeof parsed?.pendingLevel === 'number' &&
      parsed.pendingLevel > 0 &&
      parsed.pendingLevel <= 14
        ? parsed.pendingLevel
        : parsed?.level;
    const parsedLives = typeof parsed?.lives === 'number' ? parsed.lives : 3;
    const parsedElapsedSeconds = resolveLegacyElapsedSeconds(parsed ?? {});
    const parsedSecondChanceUsed = Boolean(parsed?.secondChanceUsed);
    const parsedCheckpoint = parseActCheckpoint(parsed?.actCheckpoint);
    const isPermanentFail = parsedLives <= 0 && parsedSecondChanceUsed;
    const hasRecoverableActCheckpoint =
      typeof parsedLevel === 'number' &&
      parsedLevel >= 4 &&
      parsedLevel < 14 &&
      isPermanentFail;
    const isValidInProgress =
      typeof parsedLevel === 'number' &&
      parsedLevel > 0 &&
      parsedLevel < 14 &&
      (!isPermanentFail || hasRecoverableActCheckpoint);
    const isValidFinalDossier = parsedLevel === 14;

    if (!isValidInProgress && !isValidFinalDossier) return null;

    return buildSavedGameInfo({
      level: parsedLevel,
      score: parsed.score ?? 0,
      elapsedSeconds: parsedElapsedSeconds,
      lives: parsedLives,
      secondChanceUsed: parsedSecondChanceUsed,
      nickname: parsed.nickname || '',
      actCheckpoint: parsedCheckpoint,
    });
  } catch {
    return null;
  }
}

export function parseSavedMissionPayload(
  rawJson: string,
  validTermKeys: Record<string, unknown>,
  validRoomEndLevels: Record<string, number>
): ParsedSavedMission | null {
  try {
    const state = JSON.parse(rawJson);
    const loadedLevel =
      typeof state?.pendingLevel === 'number' &&
      state.pendingLevel > 0 &&
      state.pendingLevel <= 14
        ? state.pendingLevel
        : state?.level;
    if (typeof loadedLevel !== 'number' || loadedLevel <= 0 || loadedLevel > 14) {
      return null;
    }

    const discoveredTerms = (
      Array.isArray(state.discoveredTerms) ? state.discoveredTerms : []
    ).filter((t: unknown): t is string => typeof t === 'string' && t in validTermKeys);

    const collectedItems = (
      Array.isArray(state.collectedItems) ? state.collectedItems : []
    ).filter((item: unknown): item is string => typeof item === 'string');

    const usedItemIds = (
      Array.isArray(state.usedItemIds) ? state.usedItemIds : []
    ).filter((item: unknown): item is string => typeof item === 'string');

    const scannedItemIds = (
      Array.isArray(state.scannedItemIds) ? state.scannedItemIds : []
    ).filter((item: unknown): item is string => typeof item === 'string');

    const roomScanCounts: Record<string, number> = {};
    if (state.roomScanCounts && typeof state.roomScanCounts === 'object') {
      for (const [key, val] of Object.entries(
        state.roomScanCounts as Record<string, unknown>
      )) {
        if (
          key in validRoomEndLevels &&
          typeof val === 'number' &&
          Number.isFinite(val) &&
          val > 0
        ) {
          roomScanCounts[key] = Math.floor(val);
        }
      }
    }

    const savedReadyRoom =
      state.roomReadyToExit && state.roomReadyToExit in validRoomEndLevels
        ? (state.roomReadyToExit as string)
        : state.act1ReadyToExit && loadedLevel === 3
        ? 'salle1'
        : null;
    const roomReadyToExit =
      savedReadyRoom && loadedLevel === validRoomEndLevels[savedReadyRoom]
        ? savedReadyRoom
        : null;

    const completedBonus = Array.isArray(state.completedBonus)
      ? state.completedBonus.filter((id: unknown): id is string => typeof id === 'string')
      : [];
    const unlockedSecrets = Array.isArray(state.unlockedSecrets)
      ? state.unlockedSecrets.filter((id: unknown): id is string => typeof id === 'string')
      : completedBonus;
    const bonusShields =
      typeof state.bonusShields === 'number' && Number.isFinite(state.bonusShields)
        ? Math.max(0, Math.min(3, Math.floor(state.bonusShields)))
        : 0;

    const lives =
      typeof state.lives === 'number' ? Math.max(0, Math.min(3, state.lives)) : 3;
    const elapsedSeconds = resolveLegacyElapsedSeconds(state);
    const secondChanceUsed = Boolean(state.secondChanceUsed);
    const actCheckpoint = parseActCheckpoint(state.actCheckpoint);
    const isPermanentFail = loadedLevel < 14 && lives <= 0 && secondChanceUsed;
    const score = typeof state.score === 'number' ? state.score : 0;
    const baseNetworkWater =
      typeof state.baseNetworkWater === 'number'
        ? Math.min(88, state.baseNetworkWater)
        : Math.min(88, state.waterSaved ?? 0);

    return {
      level: loadedLevel,
      score,
      baseNetworkWater,
      mistakeCount: state.mistakeCount ?? 0,
      devWaterBonus: Boolean(state.devWaterBonus),
      nickname: state.nickname || '',
      discoveredTerms,
      collectedItems,
      usedItemIds,
      scannedItemIds,
      roomScanCounts,
      roomReadyToExit,
      finalEvaluation: state.finalEvaluation ?? null,
      finalLabWaterMl:
        typeof state.finalLabWaterMl === 'number' ? state.finalLabWaterMl : null,
      completedBonus,
      unlockedSecrets,
      bonusShields,
      leaderboardRecorded: Boolean(state.leaderboardRecorded || loadedLevel === 14),
      lives,
      elapsedSeconds,
      secondChanceUsed,
      actCheckpoint,
      isPermanentFail,
    };
  } catch {
    return null;
  }
}
