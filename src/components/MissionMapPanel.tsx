import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { ArrowLeft, Check, ChevronRight, KeyRound, Lock } from 'lucide-react';
import { formatActRoman, TOTAL_PLAYABLE_LEVELS } from '../constants';
import { ROOM_CONFIGS, ROOM_ORDER, type RoomConfig } from '../v2/data/roomRegistry';
import { getRoomAssetUrls, preloadImageUrls } from '../v2/utils/assetPreloader';
import {
  getMissionMapSecretVisibility,
  getSecretVaultsForRoom,
} from '../v2/utils/secretVaultRules';
import type { BonusMissionId } from './BonusMissions';
import type { RoomId } from '../v2/types';
import { UI_SURFACES } from '../utils/uiTheme';
import StepProgressSegments from './StepProgressSegments';

export interface MissionMapProps {
  level: number;
  completedCount: number;
  unlockedSecrets?: BonusMissionId[];
  completedBonus?: BonusMissionId[];
  currentRoom: RoomConfig | null;
  visitingRoom: RoomId | null;
  isDevMode: boolean;
  onVisitRoom?: (roomId: RoomId) => void;
  onExitVisitMode?: () => void;
  onClose: () => void;
}

export function MissionMapContent({
  level,
  completedCount,
  unlockedSecrets = [],
  completedBonus = [],
  currentRoom,
  visitingRoom,
  onVisitRoom,
  onExitVisitMode,
  onClose,
}: MissionMapProps) {
  const secretVisibility = getMissionMapSecretVisibility(
    unlockedSecrets,
    completedBonus
  );
  return (
    <>
      <div className="flex items-center justify-between px-2.5 pt-1.5 pb-2.5 mb-1 border-b border-white/[0.07]">
        <span className="text-[11px] font-medium tracking-wide text-slate-400">
          Carte de mission
        </span>
        <span className="text-[11px] font-mono tabular-nums text-slate-500">
          <span className="text-slate-100 font-semibold">{completedCount}</span>/{TOTAL_PLAYABLE_LEVELS} étapes
        </span>
      </div>

      <div className="flex flex-col gap-0.5">
        {ROOM_ORDER.map((rId) => {
          const cfg = ROOM_CONFIGS[rId];
          const roman = formatActRoman(cfg.actId);
          const roomCount = cfg.endLevel - cfg.startLevel + 1;
          const roomDoneCount = Math.max(
            0,
            Math.min(roomCount, completedCount - cfg.startLevel + 1)
          );
          const isRoomUnlocked = level >= cfg.startLevel;
          const isRoomCompleted = completedCount >= cfg.endLevel;
          const isMissionRoom = currentRoom?.id === cfg.id;
          const isBeingVisited = visitingRoom === cfg.id;
          const isHighlighted =
            visitingRoom !== null ? isBeingVisited : isMissionRoom;
          const roomVault = getSecretVaultsForRoom(cfg.id)[0] ?? null;
          const isRoomVaultDiscovered = Boolean(
            roomVault && secretVisibility.discoveredIds.has(roomVault.id)
          );
          const isRoomVaultDone = Boolean(
            roomVault && completedBonus.includes(roomVault.id)
          );
          const canVisit =
            Boolean(onVisitRoom) &&
            visitingRoom !== cfg.id &&
            level > cfg.endLevel;
          const canResumeHere =
            visitingRoom !== null && isMissionRoom && Boolean(onExitVisitMode);
          const isInteractive = canVisit || canResumeHere;

          const rowSurfaceClass = isHighlighted
            ? isBeingVisited && isRoomCompleted
              ? 'bg-emerald-400/[0.08] ring-1 ring-inset ring-emerald-400/20'
              : 'bg-cyan-400/[0.08] ring-1 ring-inset ring-cyan-400/20'
            : isInteractive
            ? 'hover:bg-white/[0.05] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-cyan-300/60 cursor-pointer'
            : 'opacity-75';

          const rowContent = (
            <>
              <span
                className={`w-6 shrink-0 font-mono text-[11px] font-semibold tabular-nums ${
                  isHighlighted
                    ? isBeingVisited && isRoomCompleted
                      ? 'text-emerald-300'
                      : 'text-cyan-300'
                    : isRoomCompleted
                    ? 'text-emerald-400/75'
                    : 'text-slate-500'
                }`}
              >
                {roman}
              </span>

              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2">
                  <div
                    className={`text-[13px] leading-snug truncate transition-colors ${
                      isHighlighted
                        ? 'font-semibold text-white'
                        : isRoomCompleted
                        ? 'font-medium text-slate-200 group-hover:text-white'
                        : isRoomUnlocked
                        ? 'font-medium text-slate-300 group-hover:text-white'
                        : 'font-medium text-slate-500'
                    }`}
                  >
                    {cfg.mapTitle}
                  </div>

                  {roomVault && isRoomVaultDiscovered && (
                    <span
                      title={
                        isRoomVaultDone
                          ? `Archive validée : ${roomVault.badgeTitle}`
                          : 'Archive confidentielle déverrouillée dans cette salle'
                      }
                      className={`inline-flex items-center gap-1 text-[10px] font-mono whitespace-nowrap shrink-0 ${
                        isRoomVaultDone ? 'text-emerald-300/90' : 'text-amber-300/85'
                      }`}
                    >
                      <KeyRound className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
                      <span>{isRoomVaultDone ? 'Archive ✓' : 'Archive'}</span>
                    </span>
                  )}
                </div>

                <div className="mt-1.5 flex items-center gap-2.5">
                  <StepProgressSegments
                    startLevel={cfg.startLevel}
                    endLevel={cfg.endLevel}
                    completedCount={completedCount}
                    activeLevel={level}
                    variant="uniform"
                  />

                  {isBeingVisited ? (
                    <span className="text-[11px] text-emerald-300/90 whitespace-nowrap">
                      En visite
                    </span>
                  ) : isMissionRoom && !isRoomCompleted ? (
                    <span className="text-[11px] text-cyan-300/90 whitespace-nowrap">
                      En cours
                    </span>
                  ) : null}
                </div>
              </div>

              <div className="shrink-0 flex items-center gap-2">
                <span
                  className={`flex items-center justify-end gap-1.5 min-w-[44px] text-[11px] font-mono tabular-nums ${
                    isHighlighted ? 'text-slate-200' : 'text-slate-400'
                  }`}
                >
                  {isRoomCompleted ? (
                    <Check className="w-3.5 h-3.5 text-emerald-400/90 shrink-0" aria-hidden="true" />
                  ) : !isRoomUnlocked ? (
                    <Lock className="w-3 h-3 text-slate-600 shrink-0" aria-hidden="true" />
                  ) : null}
                  <span>
                    {roomDoneCount}/{roomCount}
                  </span>
                </span>

                <span className="w-3.5 flex items-center justify-center shrink-0" aria-hidden="true">
                  {isInteractive ? (
                    <ChevronRight className="w-3.5 h-3.5 text-slate-500 group-hover:text-slate-100 group-hover:translate-x-0.5 transition-all duration-150" />
                  ) : null}
                </span>
              </div>
            </>
          );

          if (isInteractive) {
            return (
              <button
                key={cfg.id}
                type="button"
                aria-label={
                  canResumeHere
                    ? `Reprendre la mission : Acte ${roman} — ${cfg.mapTitle}`
                    : `Visiter l'Acte ${roman} — ${cfg.mapTitle}`
                }
                onMouseEnter={() => {
                  if (canVisit) {
                    preloadImageUrls(getRoomAssetUrls(cfg, 'stabilized'), 'normal');
                  }
                }}
                onFocus={() => {
                  if (canVisit) {
                    preloadImageUrls(getRoomAssetUrls(cfg, 'stabilized'), 'normal');
                  }
                }}
                onClick={() => {
                  onClose();
                  if (canResumeHere && onExitVisitMode) {
                    onExitVisitMode();
                  } else if (canVisit && onVisitRoom) {
                    onVisitRoom(cfg.id);
                  }
                }}
                className={`group w-full flex items-center gap-3 px-2.5 py-2.5 rounded-xl text-left transition-colors duration-150 ${rowSurfaceClass}`}
              >
                {rowContent}
              </button>
            );
          }

          return (
            <div
              key={cfg.id}
              aria-current={isHighlighted ? 'step' : undefined}
              className={`w-full flex items-center gap-3 px-2.5 py-2.5 rounded-xl text-left ${rowSurfaceClass}`}
            >
              {rowContent}
            </div>
          );
        })}
      </div>

      {secretVisibility.showFooterCounter && (
        <div className="mt-1.5 pt-2 px-2.5 pb-1 border-t border-white/[0.07] flex items-center justify-between text-[11px]">
          <span className="inline-flex items-center gap-1.5 text-slate-400">
            <KeyRound className="w-3 h-3 text-amber-300/85 shrink-0" aria-hidden="true" />
            <span>Archives secrètes</span>
          </span>
          <span
            className={`font-mono font-semibold tabular-nums ${
              secretVisibility.completedCount >= secretVisibility.totalCount
                ? 'text-emerald-300'
                : 'text-amber-200'
            }`}
          >
            {secretVisibility.completedCount}/{secretVisibility.totalCount}
          </span>
        </div>
      )}

      {visitingRoom !== null && onExitVisitMode && (
        <div className="mt-1.5 pt-1.5 border-t border-white/[0.07]">
          <button
            type="button"
            onClick={() => {
              onClose();
              onExitVisitMode();
            }}
            className="w-full flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-cyan-500/12 hover:bg-cyan-500/20 text-cyan-200 text-xs font-medium transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5 shrink-0" />
            <span>Reprendre la mission · Niv. {level}</span>
          </button>
        </div>
      )}
    </>
  );
}

interface MissionMapDropdownProps extends MissionMapProps {
  isOpen: boolean;
}

export function MissionMapDropdown({ isOpen, ...props }: MissionMapDropdownProps) {
  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0, y: 4, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 4, scale: 0.98 }}
          transition={{ duration: 0.14 }}
          className={`absolute top-full left-0 mt-2 w-[336px] sm:w-[376px] rounded-2xl ${UI_SURFACES.popover} p-2 z-[120]`}
        >
          <MissionMapContent {...props} />
        </motion.div>
      )}
    </AnimatePresence>
  );
}
