import { lazy, memo, Suspense, useCallback, useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import type { Evaluation } from '../../constants';
import type { BonusMissionId } from '../../components/BonusMissions';
import PointAndClickRoom from '../components/PointAndClickRoom';
import { ROOM_CONFIGS } from '../data/roomRegistry';
import type { PlayableLevel, RoomId } from '../types';

export const ROOM_LEVEL_LOADERS = {
  1: () => import('../../levels/Level1'),
  2: () => import('../../levels/Level2'),
  3: () => import('../../levels/Level3'),
  4: () => import('../../levels/Level4'),
  5: () => import('../../levels/Level5'),
  6: () => import('../../levels/Level6'),
  7: () => import('../../levels/Level7'),
  8: () => import('../../levels/Level8'),
  9: () => import('../../levels/Level9'),
  10: () => import('../../levels/Level10'),
  11: () => import('../../levels/Level11'),
  12: () => import('../../levels/Level12'),
  13: () => import('../../levels/Level13'),
} as const;

export function preloadRoomLevel(target: number) {
  const loader = ROOM_LEVEL_LOADERS[target as keyof typeof ROOM_LEVEL_LOADERS];
  if (loader) {
    loader().catch(() => {});
  }
}

function lazyWithRetry<T extends { default: React.ComponentType<any> }>(
  loader: () => Promise<T>,
  retries = 2
) {
  return lazy(async () => {
    let lastError: unknown;
    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        return await loader();
      } catch (err) {
        lastError = err;
        if (attempt < retries) {
          await new Promise((resolve) => setTimeout(resolve, 350 * (attempt + 1)));
        }
      }
    }
    throw lastError;
  });
}

const Level1 = lazyWithRetry(ROOM_LEVEL_LOADERS[1]);
const Level2 = lazyWithRetry(ROOM_LEVEL_LOADERS[2]);
const Level3 = lazyWithRetry(ROOM_LEVEL_LOADERS[3]);
const Level4 = lazyWithRetry(ROOM_LEVEL_LOADERS[4]);
const Level5 = lazyWithRetry(ROOM_LEVEL_LOADERS[5]);
const Level6 = lazyWithRetry(ROOM_LEVEL_LOADERS[6]);
const Level7 = lazyWithRetry(ROOM_LEVEL_LOADERS[7]);
const Level8 = lazyWithRetry(ROOM_LEVEL_LOADERS[8]);
const Level9 = lazyWithRetry(ROOM_LEVEL_LOADERS[9]);
const Level10 = lazyWithRetry(ROOM_LEVEL_LOADERS[10]);
const Level11 = lazyWithRetry(ROOM_LEVEL_LOADERS[11]);
const Level12 = lazyWithRetry(ROOM_LEVEL_LOADERS[12]);
const Level13 = lazyWithRetry(ROOM_LEVEL_LOADERS[13]);

function DiegeticLoadingFallback({ isSolved = false }: { isSolved?: boolean }) {
  const prefersReducedMotion = Boolean(useReducedMotion());
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const timer = window.setTimeout(() => setVisible(true), 150);
    return () => window.clearTimeout(timer);
  }, []);

  const accentBorder = isSolved ? 'border-emerald-400/25 bg-emerald-500/[0.05]' : 'border-cyan-400/25 bg-cyan-500/[0.05]';
  const accentGlow = isSolved
    ? 'bg-[radial-gradient(circle,rgba(16,185,129,0.16)_0%,transparent_70%)]'
    : 'bg-[radial-gradient(circle,rgba(34,211,238,0.14)_0%,transparent_70%)]';
  const accentReticle = isSolved ? 'rgba(52,211,153,0.45)' : 'rgba(34,211,238,0.42)';
  const accentRing = isSolved
    ? 'border-emerald-500/25 border-t-emerald-300'
    : 'border-cyan-500/25 border-t-cyan-400';
  const accentCore = isSolved ? 'bg-emerald-300/75' : 'bg-cyan-300/75';
  const accentLabel = isSolved ? 'text-emerald-200/80' : 'text-slate-300/85';

  return (
    <div
      role="status"
      aria-live="polite"
      className="flex-1 min-h-[320px] w-full flex flex-col items-center justify-center text-center select-none"
    >
      {visible && (
        <motion.div
          initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.97 }}
          animate={prefersReducedMotion ? { opacity: 1 } : { opacity: 1, scale: 1 }}
          transition={{ duration: prefersReducedMotion ? 0.12 : 0.22, ease: 'easeOut' }}
          className="relative flex flex-col items-center justify-center gap-3.5 px-6 py-4"
        >
          {/* Ambient radial glow matching station terminal tone */}
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute -inset-10 rounded-full ${accentGlow}`}
          />

          {/* Compact diegetic optical reticle housing the dual-ring loader */}
          <div className="relative w-16 h-16 flex items-center justify-center">
            <div
              aria-hidden="true"
              className={`absolute inset-0 rounded-2xl border ${accentBorder}`}
            />
            <svg
              aria-hidden="true"
              viewBox="0 0 64 64"
              className="pointer-events-none absolute inset-1 w-[calc(100%-0.5rem)] h-[calc(100%-0.5rem)]"
            >
              <path
                d="M6 16 V6 H16 M48 6 H58 V16 M58 48 V58 H48 M16 58 H6 V48"
                fill="none"
                stroke={accentReticle}
                strokeWidth="1.75"
                strokeLinecap="round"
              />
            </svg>

            <div
              aria-hidden="true"
              className={`w-7 h-7 rounded-full border-2 ${accentRing} ${
                prefersReducedMotion ? '' : 'animate-spin motion-reduce:animate-none'
              }`}
            />
            <span
              aria-hidden="true"
              className={`absolute w-1.5 h-1.5 rounded-full ${accentCore}`}
            />
          </div>

          <span className={`relative font-mono text-xs uppercase tracking-[0.18em] ${accentLabel}`}>
            Initialisation du poste…
          </span>
        </motion.div>
      )}
    </div>
  );
}

interface MissionRoom25DProps {
  roomId: RoomId;
  currentLevel: PlayableLevel;
  roomDone: boolean;
  visitMode?: boolean;
  levelAttemptKey: number;
  collectedItems: string[];
  usedItemIds?: string[];
  scannedItemIds?: string[];
  score?: number;
  lives?: number;
  roomScanCount?: number;
  midActHealCueKey?: number;
  unlockedSecretIds?: BonusMissionId[];
  completedSecretIds?: BonusMissionId[];
  onUnlockSecret?: (id: BonusMissionId) => void;
  onCompleteSecret?: (id: BonusMissionId) => void;
  onCollectItem: (itemId: string) => void;
  onUseItem?: (itemId: string) => void;
  onScanItem?: (itemId: string) => void;
  onRoomScan?: (costPoints: number) => void;
  onPuzzleScore: (points: number, water: number) => void;
  onPuzzleMistake: () => void;
  onPuzzleComplete: (solvedLevel: PlayableLevel) => void;
  onExitRoom: () => void;
  onReturnToActiveMission?: () => void;
  isDevMode: boolean;
  isMuted: boolean;
  isTabHidden?: boolean;
  // Level 13 Innovation Lab props
  nickname: string;
  finalEvaluation: Evaluation | null;
  finalImageUrl: string | null;
  finalLabWaterMl: number | null;
  onFinalizeLab: (
    evaluation: Evaluation | null,
    imageUrl: string | null,
    labWaterMl?: number | null
  ) => void;
}

const MissionRoom25D = memo(function MissionRoom25D({
  roomId,
  currentLevel,
  roomDone,
  visitMode = false,
  levelAttemptKey,
  collectedItems,
  usedItemIds = [],
  scannedItemIds = [],
  score = 0,
  lives = 3,
  roomScanCount = 0,
  midActHealCueKey = 0,
  unlockedSecretIds = [],
  completedSecretIds = [],
  onUnlockSecret,
  onCompleteSecret,
  onCollectItem,
  onUseItem,
  onScanItem,
  onRoomScan,
  onPuzzleScore,
  onPuzzleMistake,
  onPuzzleComplete,
  onExitRoom,
  onReturnToActiveMission,
  isDevMode,
  isMuted,
  isTabHidden = false,
  nickname,
  finalEvaluation,
  finalImageUrl,
  finalLabWaterMl,
  onFinalizeLab,
}: MissionRoom25DProps) {
  const room = ROOM_CONFIGS[roomId];

  // Précharge immédiatement le poste actif puis silencieusement les autres postes de la salle
  useEffect(() => {
    preloadRoomLevel(currentLevel);
    const timer = window.setTimeout(() => {
      for (let lvl = room.startLevel; lvl <= room.endLevel; lvl += 1) {
        if (lvl !== currentLevel) {
          preloadRoomLevel(lvl);
        }
      }
    }, 300);
    return () => window.clearTimeout(timer);
  }, [room.startLevel, room.endLevel, currentLevel]);

  const renderPuzzle = useCallback(
    ({
      level,
      onSolvedStateChange,
      onComplete,
    }: {
      level: PlayableLevel;
      onSolvedStateChange: (solved: boolean) => void;
      onComplete: () => void;
    }) => {
      const commonProps = {
        diegeticMode: true,
        onSolvedStateChange,
        onComplete,
        onScoreUpdate: onPuzzleScore,
        onMistake: onPuzzleMistake,
      };
      const isStationSolved = roomDone || level < currentLevel;

      return (
        <Suspense fallback={<DiegeticLoadingFallback isSolved={isStationSolved} />}>
          {level === 1 && <Level1 key={`diegetic-l1-${levelAttemptKey}`} {...commonProps} />}
          {level === 2 && <Level2 key={`diegetic-l2-${levelAttemptKey}`} {...commonProps} />}
          {level === 3 && <Level3 key={`diegetic-l3-${levelAttemptKey}`} {...commonProps} />}
          {level === 4 && <Level4 key={`diegetic-l4-${levelAttemptKey}`} {...commonProps} />}
          {level === 5 && <Level5 key={`diegetic-l5-${levelAttemptKey}`} {...commonProps} />}
          {level === 6 && <Level6 key={`diegetic-l6-${levelAttemptKey}`} {...commonProps} />}
          {level === 7 && <Level7 key={`diegetic-l7-${levelAttemptKey}`} {...commonProps} />}
          {level === 8 && <Level8 key={`diegetic-l8-${levelAttemptKey}`} {...commonProps} />}
          {level === 9 && <Level9 key={`diegetic-l9-${levelAttemptKey}`} {...commonProps} />}
          {level === 10 && <Level10 key={`diegetic-l10-${levelAttemptKey}`} {...commonProps} />}
          {level === 11 && <Level11 key={`diegetic-l11-${levelAttemptKey}`} {...commonProps} />}
          {level === 12 && <Level12 key={`diegetic-l12-${levelAttemptKey}`} {...commonProps} />}
          {level === 13 && (
            <Level13
              key={`diegetic-l13-${levelAttemptKey}`}
              diegeticMode
              onSolvedStateChange={onSolvedStateChange}
              onComplete={onComplete}
              onScoreUpdate={onPuzzleScore}
              nickname={nickname}
              initialEvaluation={finalEvaluation}
              initialImageUrl={finalImageUrl}
              initialLabWaterMl={finalLabWaterMl}
              onFinalize={onFinalizeLab}
              isDevMode={isDevMode}
            />
          )}
        </Suspense>
      );
    },
    [
      levelAttemptKey,
      roomDone,
      currentLevel,
      onPuzzleScore,
      onPuzzleMistake,
      nickname,
      finalEvaluation,
      finalImageUrl,
      finalLabWaterMl,
      onFinalizeLab,
      isDevMode,
    ]
  );

  return (
    <PointAndClickRoom
      room={room}
      currentLevel={currentLevel}
      roomDone={roomDone}
      visitMode={visitMode}
      levelAttemptKey={levelAttemptKey}
      collectedItems={collectedItems}
      usedItemIds={usedItemIds}
      scannedItemIds={scannedItemIds}
      score={score}
      lives={lives}
      roomScanCount={roomScanCount}
      midActHealCueKey={midActHealCueKey}
      unlockedSecretIds={unlockedSecretIds}
      completedSecretIds={completedSecretIds}
      onUnlockSecret={onUnlockSecret}
      onCompleteSecret={onCompleteSecret}
      onSecretMistake={onPuzzleMistake}
      onCollectItem={onCollectItem}
      onUseItem={onUseItem}
      onScanItem={onScanItem}
      onRoomScan={onRoomScan}
      onPuzzleComplete={onPuzzleComplete}
      onExitRoom={onExitRoom}
      onReturnToActiveMission={onReturnToActiveMission}
      isDevMode={isDevMode}
      isMuted={isMuted}
      isTabHidden={isTabHidden}
      renderPuzzle={renderPuzzle}
    />
  );
});

export default MissionRoom25D;
