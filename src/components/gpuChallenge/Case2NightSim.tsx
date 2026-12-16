import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertTriangle,
  Check,
  Clock,
  Droplets,
  Gauge,
  GripVertical,
} from 'lucide-react';
import TechTerm from '../TechTerm';
import { EASE_OUT_EXPO } from '../../utils/motion';
import { soundManager } from '../../utils/soundManager';
import {
  GPU_CASE2_INFRA_OPTIONS,
  GPU_CASE2_SERVICES,
  GPU_CASE2_SLOTS,
  type Case2Metrics,
  type Case2State,
  type InfraChoiceId,
  type ServiceId,
  type SlotIndex,
} from '../../utils/gpuCostChallengeRules';

const HW_GPU_SRC = '/v2/gpu-challenge/hw-gpu-miniserver.webp';
const HW_CPU_SRC = '/v2/gpu-challenge/hw-cpu-municipal.webp';

const BUILDING_VISUALS: Record<
  ServiceId,
  {
    src: string;
    alt: string;
    cableStroke: string;
    accentText: string;
    tokenBg: string;
    tokenBorder: string;
    tokenText: string;
    activeGlow: string;
  }
> = {
  piscine: {
    src: '/v2/gpu-challenge/bldg-piscine.webp',
    alt: 'Piscine municipale de nuit',
    cableStroke: '#22d3ee',
    accentText: 'text-cyan-300',
    tokenBg: 'bg-cyan-500/20',
    tokenBorder: 'border-cyan-300/75',
    tokenText: 'text-cyan-100',
    activeGlow: 'drop-shadow-[0_0_20px_rgba(34,211,238,0.45)]',
  },
  lycee: {
    src: '/v2/gpu-challenge/bldg-lycee.webp',
    alt: 'Lycée municipal de nuit',
    cableStroke: '#fbbf24',
    accentText: 'text-amber-300',
    tokenBg: 'bg-amber-500/20',
    tokenBorder: 'border-amber-300/75',
    tokenText: 'text-amber-100',
    activeGlow: 'drop-shadow-[0_0_20px_rgba(251,191,36,0.45)]',
  },
  mairie: {
    src: '/v2/gpu-challenge/bldg-mairie.webp',
    alt: 'Hôtel de Ville de nuit',
    cableStroke: '#34d399',
    accentText: 'text-emerald-300',
    tokenBg: 'bg-emerald-500/20',
    tokenBorder: 'border-emerald-300/75',
    tokenText: 'text-emerald-100',
    activeGlow: 'drop-shadow-[0_0_20px_rgba(52,211,153,0.45)]',
  },
};

const INFRA_COMPACT_LABELS: Record<InfraChoiceId, string> = {
  three_dedicated: '3 serveurs isolés',
  shared_one: '1 serveur partagé',
};

export interface Case2NightSimProps {
  state: Case2State;
  metrics: Case2Metrics;
  /** Index de créneau actif (0..3) pendant le balayage nocturne animé, ou null au repos */
  activeSweepSlot: SlotIndex | null;
  isValidated: boolean;
  onSelectInfra: (id: InfraChoiceId) => void;
  onAssignSlot: (serviceId: ServiceId, slot: SlotIndex) => void;
}

export default function Case2NightSim({
  state,
  metrics,
  activeSweepSlot,
  isValidated,
  onSelectInfra,
  onAssignSlot,
}: Case2NightSimProps) {
  const isSweeping = activeSweepSlot !== null;
  const [draggingServiceId, setDraggingServiceId] = useState<ServiceId | null>(null);
  const [dragOverCell, setDragOverCell] = useState<{
    serviceId: ServiceId;
    slotIdx: SlotIndex;
  } | null>(null);

  const handleInfraSwitch = (id: InfraChoiceId) => {
    if (isValidated || isSweeping || state.infraChoice === id) return;
    soundManager.playDrawerSlide(true);
    onSelectInfra(id);
  };

  const handleSlotSnap = (serviceId: ServiceId, slotIdx: SlotIndex) => {
    if (isValidated || isSweeping || state.slotByService[serviceId] === slotIdx) return;
    soundManager.playItemStow();
    onAssignSlot(serviceId, slotIdx);
  };

  const handleJumperDragStart = (e: React.DragEvent, serviceId: ServiceId) => {
    if (isValidated || isSweeping) {
      e.preventDefault();
      return;
    }
    e.dataTransfer.setData('text/plain', serviceId);
    e.dataTransfer.effectAllowed = 'move';
    setDraggingServiceId(serviceId);
    soundManager.playClick();
  };

  const handleJumperDragEnd = () => {
    setDraggingServiceId(null);
    setDragOverCell(null);
  };

  const handleSlotDragOver = (
    e: React.DragEvent,
    serviceId: ServiceId,
    slotIdx: SlotIndex
  ) => {
    if (isValidated || isSweeping || draggingServiceId !== serviceId) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (
      !dragOverCell ||
      dragOverCell.serviceId !== serviceId ||
      dragOverCell.slotIdx !== slotIdx
    ) {
      setDragOverCell({ serviceId, slotIdx });
    }
  };

  const handleSlotDrop = (
    e: React.DragEvent,
    serviceId: ServiceId,
    slotIdx: SlotIndex
  ) => {
    e.preventDefault();
    const droppedService = e.dataTransfer.getData('text/plain') || draggingServiceId;
    setDraggingServiceId(null);
    setDragOverCell(null);
    if (isValidated || isSweeping || droppedService !== serviceId) return;
    handleSlotSnap(serviceId, slotIdx);
  };

  const sweepTint =
    activeSweepSlot === 3
      ? 'from-amber-400/10 via-transparent to-transparent'
      : activeSweepSlot === 2
      ? 'from-indigo-400/10 via-transparent to-transparent'
      : activeSweepSlot === 1
      ? 'from-cyan-400/8 via-transparent to-transparent'
      : 'from-slate-800/10 via-transparent to-transparent';

  // Needle horizontal position across the 4-slot matrix (12.5%, 37.5%, 62.5%, 87.5%)
  const needleLeftPct =
    activeSweepSlot !== null ? activeSweepSlot * 25 + 12.5 : 0;

  return (
    <div className="space-y-2.5">
      {/* 0. Crisp One-Sentence Mission Brief */}
      <p className="text-xs text-slate-300 leading-relaxed">
        <strong className="text-white font-semibold">
          Prévoir le chauffage et les pompes avant l’ouverture :
        </strong>{' '}
        chaque bâtiment a besoin d’un calcul de{' '}
        <span className="font-mono text-white">2 h</span> la nuit (un serveur partagé ne traite
        qu’un bâtiment à la fois). Choisissez l’infrastructure puis placez chaque bâtiment sur un
        créneau avant son heure limite.
      </p>

      {/* 1. Sleek Top Control Strip: Segmented Server Selector + Live Tabular Metrics */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="radiogroup"
          aria-label="Stratégie d'infrastructure serveur"
          className="inline-flex items-center gap-1 p-1 rounded-xl bg-white/[0.03] border border-white/[0.08]"
        >
          {GPU_CASE2_INFRA_OPTIONS.map((infra) => {
            const isActive = state.infraChoice === infra.id;
            const iconSrc = infra.id === 'shared_one' ? HW_CPU_SRC : HW_GPU_SRC;
            return (
              <button
                key={infra.id}
                type="button"
                role="radio"
                aria-checked={isActive}
                disabled={isValidated || isSweeping}
                onClick={() => handleInfraSwitch(infra.id)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all duration-150 inline-flex items-center gap-2 whitespace-nowrap ${
                  isActive
                    ? isValidated
                      ? 'bg-emerald-500/20 text-emerald-100 ring-1 ring-emerald-400/55'
                      : 'bg-white/[0.1] text-white ring-1 ring-amber-300/45 shadow-sm'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-white/[0.04]'
                }`}
              >
                <img
                  src={iconSrc}
                  alt=""
                  aria-hidden="true"
                  referrerPolicy="no-referrer"
                  className="w-5 h-5 object-contain shrink-0 drop-shadow-[0_2px_4px_rgba(0,0,0,0.75)]"
                />
                <span>{INFRA_COMPACT_LABELS[infra.id]}</span>
              </button>
            );
          })}
        </div>

        {/* Quiet Tabular Readout (Neutral before validation so colors do not spoil the choice) */}
        <div className="flex items-center gap-3.5 text-xs font-mono tabular-nums">
          <span
            className={`inline-flex items-center gap-1.5 font-semibold whitespace-nowrap ${
              isValidated ? 'text-emerald-300' : 'text-slate-200'
            }`}
          >
            <Droplets
              className={`w-3.5 h-3.5 shrink-0 ${
                isValidated ? 'text-emerald-300' : 'text-cyan-300/80'
              }`}
            />
            <span>
              {metrics.upwLiters.toLocaleString('fr-FR')} L{' '}
              <TechTerm term="Eau ultra-pure">eau ultra-pure</TechTerm>
            </span>
          </span>
          <span aria-hidden="true" className="text-slate-700">
            ·
          </span>
          <span
            className={`inline-flex items-center gap-1.5 whitespace-nowrap ${
              isValidated ? 'text-emerald-300 font-semibold' : 'text-slate-300'
            }`}
          >
            <Gauge
              className={`w-3.5 h-3.5 shrink-0 ${
                isValidated ? 'text-emerald-300' : 'text-slate-400'
              }`}
            />
            {metrics.utilizationLabel}
          </span>
        </div>
      </div>

      {/* 2. Single Unified Nocturnal Diorama & Tactile Patchboard Stage */}
      <div className="relative rounded-2xl border border-white/[0.08] bg-gradient-to-b from-[#0b101e] to-[#060911] overflow-hidden">
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 bg-gradient-to-b transition-all duration-300 ${sweepTint}`}
        />

        {/* Upper Half: Open Nocturnal Horizon with 3 Frameless Transparent Buildings */}
        <div className="relative z-10 px-4 pt-2.5 pb-1.5">
          <div className="grid grid-cols-3 gap-2 sm:gap-5 items-end">
            {GPU_CASE2_SERVICES.map((svc) => {
              const visual = BUILDING_VISUALS[svc.id];
              const currentSlotIdx = state.slotByService[svc.id];
              const currentSlot = GPU_CASE2_SLOTS[currentSlotIdx];
              const isLate = currentSlot.endHour > svc.deadlineHour;
              const isConflicting =
                metrics.isShared && metrics.conflictingSlotIndices.includes(currentSlotIdx);
              const isLitBySweep = isSweeping && activeSweepSlot === currentSlotIdx;
              const isDoneInSweep =
                isSweeping && activeSweepSlot! > currentSlotIdx && !isLate && !isConflicting;

              return (
                <motion.div
                  key={svc.id}
                  animate={
                    isLitBySweep
                      ? { y: -4, scale: 1.03, transition: { duration: 0.18, ease: EASE_OUT_EXPO } }
                      : { y: 0, scale: 1, transition: { duration: 0.18 } }
                  }
                  className="flex flex-col items-center text-center"
                >
                  {/* Minimal dual-coded status above building */}
                  <div className="h-4 flex items-center justify-center mb-1">
                    {isConflicting ? (
                      <span className="text-[10px] font-mono font-semibold text-rose-300 inline-flex items-center gap-1 whitespace-nowrap">
                        <AlertTriangle className="w-3 h-3 shrink-0" />
                        Conflit
                      </span>
                    ) : isLate ? (
                      <span className="text-[10px] font-mono font-semibold text-amber-300 inline-flex items-center gap-1 whitespace-nowrap">
                        <AlertTriangle className="w-3 h-3 shrink-0" />
                        Retard
                      </span>
                    ) : isLitBySweep ? (
                      <span className="text-[10px] font-mono font-semibold text-cyan-200 inline-flex items-center gap-1 whitespace-nowrap">
                        <Clock className="w-3 h-3 shrink-0" />
                        Calcul actif
                      </span>
                    ) : isDoneInSweep || isValidated ? (
                      <span className="text-[10px] font-mono font-semibold text-emerald-300 inline-flex items-center gap-1 whitespace-nowrap">
                        <Check className="w-3 h-3 shrink-0" />
                        Prêt
                      </span>
                    ) : null}
                  </div>

                  {/* Frameless Transparent Building */}
                  <div className="relative w-full h-[72px] sm:h-20 flex items-center justify-center">
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute bottom-1 w-24 h-3.5 rounded-full bg-black/75 blur-md"
                    />
                    <img
                      src={visual.src}
                      alt={visual.alt}
                      referrerPolicy="no-referrer"
                      className={`relative z-10 max-h-full max-w-full object-contain transition-all duration-200 ${
                        isLitBySweep
                          ? `brightness-125 ${visual.activeGlow}`
                          : isConflicting
                          ? 'brightness-90 drop-shadow-[0_10px_14px_rgba(244,63,94,0.35)]'
                          : 'drop-shadow-[0_14px_18px_rgba(0,0,0,0.85)]'
                      }`}
                    />
                  </div>

                  <span className={`text-xs font-semibold mt-0.5 ${visual.accentText}`}>
                    {svc.shortName}
                  </span>
                </motion.div>
              );
            })}
          </div>

          {/* Architectural Conduit Bus (3 isolated vs 1 converged hub) */}
          <div className="relative h-5 w-full pointer-events-none mt-0.5" aria-hidden="true">
            <svg viewBox="0 0 600 28" className="w-full h-full" preserveAspectRatio="none">
              {metrics.isShared ? (
                <>
                  {GPU_CASE2_SERVICES.map((svc, idx) => {
                    const startX = idx === 0 ? 100 : idx === 1 ? 300 : 500;
                    const slotIdx = state.slotByService[svc.id];
                    const isConflict = metrics.conflictingSlotIndices.includes(slotIdx);
                    const isActive = isSweeping && activeSweepSlot === slotIdx;
                    const stroke = isConflict
                      ? '#fb7185'
                      : isActive
                      ? BUILDING_VISUALS[svc.id].cableStroke
                      : 'rgba(148,163,184,0.25)';
                    const pathD =
                      idx === 1
                        ? 'M 300 0 L 300 23'
                        : `M ${startX} 0 L ${startX} 14 L 300 14 L 300 23`;

                    return (
                      <path
                        key={svc.id}
                        d={pathD}
                        fill="none"
                        stroke={stroke}
                        strokeWidth={isActive || isConflict ? '2.2' : '1.25'}
                        strokeDasharray={isActive || isConflict ? '6 6' : undefined}
                        className={
                          isActive || isConflict ? 'animate-[pipeFlow_0.6s_linear_infinite]' : ''
                        }
                      />
                    );
                  })}
                  <circle
                    cx="300"
                    cy="23"
                    r="3.5"
                    fill={
                      metrics.conflictCount > 0
                        ? '#fb7185'
                        : isValidated
                        ? '#34d399'
                        : '#fbbf24'
                    }
                  />
                </>
              ) : (
                [100, 300, 500].map((x, idx) => (
                  <g key={idx}>
                    <line
                      x1={x}
                      y1="0"
                      x2={x}
                      y2="22"
                      stroke="rgba(251,191,36,0.35)"
                      strokeWidth="1.5"
                      strokeDasharray="3 4"
                    />
                    <circle cx={x} cy="22" r="3" fill="#f59e0b" opacity="0.8" />
                  </g>
                ))
              )}
            </svg>
          </div>
        </div>

        {/* Lower Half: Tactile Night Patchboard Matrix + Mechanical Sweep Needle */}
        <div
          className="relative z-10 border-t border-white/[0.07] bg-black/30 px-4 py-2.5 space-y-1.5"
          aria-label="Planification nocturne entre 00h et 08h"
        >
          {/* Time Column Headers + Sliding Clock Readhead Rail */}
          <div className="grid grid-cols-[92px_repeat(4,minmax(0,1fr))] sm:grid-cols-[124px_repeat(4,minmax(0,1fr))] gap-1.5 items-center">
            <span className="text-[11px] text-slate-400">
              {metrics.isShared ? '1 serveur partagé' : '3 serveurs isolés'}
            </span>
            {GPU_CASE2_SLOTS.map((slot) => {
              const assigned = GPU_CASE2_SERVICES.filter(
                (s) => state.slotByService[s.id] === slot.index
              );
              const hasConflict = metrics.isShared && assigned.length > 1;
              const isSwept = activeSweepSlot === slot.index;

              return (
                <div
                  key={slot.index}
                  data-testid={`shared-slot-${slot.index}`}
                  className={`text-center py-0.5 rounded-md transition-colors ${
                    isSwept
                      ? 'bg-cyan-500/22 text-white ring-1 ring-cyan-300/45'
                      : hasConflict
                      ? 'bg-rose-500/15 text-rose-200'
                      : 'text-slate-400'
                  }`}
                >
                  <span className="text-[11px] font-mono tabular-nums font-semibold whitespace-nowrap">
                    {slot.label}
                  </span>
                  {hasConflict && (
                    <span className="ml-1.5 text-[10px] font-mono text-rose-300 font-semibold">
                      · Conflit
                    </span>
                  )}
                </div>
              );
            })}
          </div>

          {/* 3 Service Rows with Mechanical Sweep Needle Overlay */}
          <div className="relative space-y-1.5">
            {/* Mechanical Sweep Readhead Needle across the 4 slot columns */}
            {isSweeping && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-y-0 left-[98px] sm:left-[130px] right-0 z-20"
              >
                <motion.div
                  initial={false}
                  animate={{ left: `${needleLeftPct}%` }}
                  transition={{ duration: 0.2, ease: EASE_OUT_EXPO }}
                  className="absolute top-0 bottom-0 w-0.5 -translate-x-1/2 bg-gradient-to-b from-cyan-300 via-cyan-200/80 to-cyan-400/20 shadow-[0_0_12px_rgba(34,211,238,0.85)]"
                >
                  <span className="absolute -top-1.5 left-1/2 -translate-x-1/2 w-2.5 h-2.5 rotate-45 bg-cyan-300 rounded-[1px]" />
                </motion.div>
              </div>
            )}

            {GPU_CASE2_SERVICES.map((svc) => {
              const visual = BUILDING_VISUALS[svc.id];
              const currentSlotIdx = state.slotByService[svc.id];
              const isRowLate = GPU_CASE2_SLOTS[currentSlotIdx].endHour > svc.deadlineHour;
              const isRowConflicting =
                metrics.isShared && metrics.conflictingSlotIndices.includes(currentSlotIdx);
              const canEdit = !isValidated && !isSweeping;

              return (
                <div
                  key={svc.id}
                  role="group"
                  aria-label={`Créneau horaire pour ${svc.name}`}
                  className="grid grid-cols-[92px_repeat(4,minmax(0,1fr))] sm:grid-cols-[124px_repeat(4,minmax(0,1fr))] gap-1.5 items-center"
                >
                  <div className="min-w-0 pr-1">
                    <span className="block text-xs font-medium text-slate-200 truncate">
                      {svc.shortName}
                    </span>
                    <span
                      className={`block text-[10px] font-mono tabular-nums ${
                        isRowLate ? 'text-amber-300 font-semibold' : 'text-slate-400'
                      }`}
                    >
                      ≤ {String(svc.deadlineHour).padStart(2, '0')}h00
                    </span>
                  </div>

                  {GPU_CASE2_SLOTS.map((slot) => {
                    const isSelected = currentSlotIdx === slot.index;
                    const isPastDeadline = slot.endHour > svc.deadlineHour;
                    const isSweptCell = activeSweepSlot === slot.index;
                    const isDropTarget =
                      dragOverCell?.serviceId === svc.id &&
                      dragOverCell?.slotIdx === slot.index;

                    return (
                      <button
                        key={slot.index}
                        type="button"
                        disabled={!canEdit}
                        draggable={canEdit && isSelected}
                        onDragStart={(e) => {
                          if (isSelected) handleJumperDragStart(e, svc.id);
                        }}
                        onDragEnd={handleJumperDragEnd}
                        onDragOver={(e) => handleSlotDragOver(e, svc.id, slot.index)}
                        onDragLeave={() => {
                          if (isDropTarget) setDragOverCell(null);
                        }}
                        onDrop={(e) => handleSlotDrop(e, svc.id, slot.index)}
                        aria-pressed={isSelected}
                        aria-label={`${svc.name} : créneau ${slot.label}${
                          isPastDeadline ? ' (après échéance)' : ''
                        }`}
                        onClick={() => handleSlotSnap(svc.id, slot.index)}
                        className={`relative min-h-[36px] rounded-lg border transition-colors duration-150 flex items-center justify-center overflow-hidden ${
                          isSelected && canEdit ? 'cursor-grab active:cursor-grabbing' : ''
                        } ${
                          isDropTarget
                            ? 'border-amber-300 bg-amber-400/15 ring-1 ring-amber-300/60'
                            : isSelected
                            ? isPastDeadline
                              ? 'border-amber-400/80 bg-amber-500/20 shadow-[inset_0_1px_0_rgba(255,255,255,0.16)]'
                              : isRowConflicting
                              ? 'border-rose-400/85 bg-rose-500/20 shadow-[inset_0_1px_0_rgba(255,255,255,0.14)]'
                              : `${visual.tokenBorder} ${visual.tokenBg} shadow-[inset_0_1px_0_rgba(255,255,255,0.18)]`
                            : isPastDeadline
                            ? 'border-white/[0.05] bg-white/[0.01] hover:border-amber-400/30'
                            : isSweptCell
                            ? 'border-cyan-400/40 bg-cyan-500/12'
                            : 'border-white/[0.08] bg-white/[0.02] hover:border-white/[0.22] hover:bg-white/[0.05]'
                        }`}
                      >
                        {isPastDeadline && !isSelected && (
                          <span
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-0 opacity-20"
                            style={{
                              backgroundImage:
                                'repeating-linear-gradient(-45deg, rgba(251,191,36,0.35), rgba(251,191,36,0.35) 3px, transparent 3px, transparent 9px)',
                            }}
                          />
                        )}

                        {isSelected ? (
                          <motion.span
                            layoutId={`night-relay-${svc.id}`}
                            transition={{ duration: 0.22, ease: EASE_OUT_EXPO }}
                            className={`relative z-10 inline-flex items-center gap-1 text-[11px] font-mono tabular-nums font-semibold whitespace-nowrap ${
                              isPastDeadline
                                ? 'text-amber-100'
                                : isRowConflicting
                                ? 'text-rose-100'
                                : visual.tokenText
                            }`}
                          >
                            {canEdit && (
                              <GripVertical
                                aria-hidden="true"
                                className="w-3 h-3 opacity-60 shrink-0 -ml-0.5"
                              />
                            )}
                            {isRowConflicting || isPastDeadline ? (
                              <AlertTriangle className="w-3 h-3 shrink-0" />
                            ) : (
                              <Check className="w-3 h-3 shrink-0" />
                            )}
                            <span>2 h</span>
                          </motion.span>
                        ) : (
                          <span className="relative z-10 text-[10px] font-mono text-slate-500">
                            {isDropTarget
                              ? 'Enficher'
                              : isPastDeadline
                              ? 'Hors délai'
                              : '○'}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
