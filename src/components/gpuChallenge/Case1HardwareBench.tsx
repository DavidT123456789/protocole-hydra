import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  AlertTriangle,
  Check,
  Cpu,
  FileText,
  ShieldCheck,
} from 'lucide-react';
import TechTerm from '../TechTerm';
import InlineFlowmeter from '../instruments/InlineFlowmeter';
import WaterColumnGauge, { type WaterColumnTick } from '../instruments/WaterColumnGauge';
import { EASE_OUT_EXPO } from '../../utils/motion';
import { soundManager } from '../../utils/soundManager';
import {
  GPU_CASE1_OPTIONS,
  GPU_CASE1_SPEC,
  getCase1Option,
  getCase1Year1WaterLiters,
  type Case1Evaluation,
  type Case1OptionId,
} from '../../utils/gpuCostChallengeRules';

const CASE1_WATER_TICKS: readonly WaterColumnTick[] = [
  { value: 2000, label: '2 000 L' },
  { value: 1000, label: '1 000', variant: 'baseline' },
  { value: 500, label: '500 L', variant: 'ceiling' },
  { value: 0, label: '0 L' },
];

interface SpecimenClue {
  label: string;
  note: string;
}

interface Case1Specimen {
  src: string;
  alt: string;
  shortTitle: string;
  trayTitle: string;
  trayTag: string;
  waterBreakdown: string;
  clues: readonly [SpecimenClue, SpecimenClue];
}

const SPECIMENS: Record<Case1OptionId, Case1Specimen> = {
  gpu_dedicated: {
    src: '/v2/gpu-challenge/hw-gpu-miniserver.webp',
    alt: 'Mini-serveur GPU neuf dédié',
    shortTitle: 'Mini-serveur GPU neuf',
    trayTitle: 'Mini-serveur GPU neuf',
    trayTag: 'Fabrication neuve',
    waterBreakdown: '1 600 L usine + 180 L/an',
    clues: [
      {
        label: 'Fabrication',
        note: 'puces GPU et mémoire neuves gravées en salle blanche.',
      },
      {
        label: 'Dimensionnement',
        note: 'calcul IA lourd pour lire seulement 50 chiffres/min.',
      },
    ],
  },
  llm_cloud: {
    src: '/v2/gpu-challenge/hw-llm-cloud.webp',
    alt: 'Baie cloud GPU avec refroidissement liquide',
    shortTitle: 'LLM sur GPU cloud 24h/24',
    trayTitle: 'LLM sur GPU cloud',
    trayTag: 'Usage continu 24h/24',
    waterBreakdown: 'Refroidissement cloud/an',
    clues: [
      {
        label: 'Hébergement',
        note: 'aucun boîtier acheté sur place, calcul sur baies GPU distantes.',
      },
      {
        label: 'Régime continu',
        note: 'grand modèle sollicité 24h/24, refroidi toute l’année.',
      },
    ],
  },
  cpu_existing: {
    src: '/v2/gpu-challenge/hw-cpu-municipal.webp',
    alt: 'Serveur CPU municipal déjà installé',
    shortTitle: 'Modèle léger sur CPU existant',
    trayTitle: 'CPU municipal existant',
    trayTag: 'Réemploi existant',
    waterBreakdown: '0 L usine · réemploi',
    clues: [
      {
        label: 'Réemploi',
        note: 'serveur déjà en service à la mairie, aucune nouvelle puce à graver.',
      },
      {
        label: 'Charge calcul',
        note: 'modèle statistique léger (+8 % de charge, soit 43 % du parc).',
      },
    ],
  },
};

const VALID_OPTION_IDS: readonly Case1OptionId[] = [
  'gpu_dedicated',
  'llm_cloud',
  'cpu_existing',
];

function isValidOptionId(value: string): value is Case1OptionId {
  return (VALID_OPTION_IDS as readonly string[]).includes(value);
}

export interface Case1HardwareBenchProps {
  draftOptionId: Case1OptionId | null;
  evaluation: Case1Evaluation | null;
  revealedIds: Case1OptionId[];
  isSimulating: boolean;
  isValidated: boolean;
  onSelectOption: (id: Case1OptionId) => void;
}

export default function Case1HardwareBench({
  draftOptionId,
  evaluation,
  revealedIds,
  isSimulating,
  isValidated,
  onSelectOption,
}: Case1HardwareBenchProps) {
  const [showDossierNote, setShowDossierNote] = useState(false);
  const [hasOpenedNote, setHasOpenedNote] = useState(false);
  const [isDragOverBay, setIsDragOverBay] = useState(false);
  const [draggingOptionId, setDraggingOptionId] = useState<Case1OptionId | null>(null);
  const [simReadoutLiters, setSimReadoutLiters] = useState<number>(0);

  const activeOption = draftOptionId ? getCase1Option(draftOptionId) : null;
  const activeSpecimen = draftOptionId ? SPECIMENS[draftOptionId] : null;
  const isEvaluatedCurrent = Boolean(
    evaluation && draftOptionId && evaluation.optionId === draftOptionId
  );

  const activeYear1Liters = activeOption ? getCase1Year1WaterLiters(activeOption) : 0;

  // Smooth rolling liter counter during server water footprint verification
  useEffect(() => {
    if (!isSimulating || !activeOption) {
      setSimReadoutLiters(0);
      return;
    }

    const target = activeYear1Liters;
    const startTime = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const progress = Math.min(1, (now - startTime) / 680);
      const eased = 1 - Math.pow(1 - progress, 3);
      setSimReadoutLiters(Math.round(target * eased));
      if (progress < 1) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [isSimulating, activeOption, activeYear1Liters]);

  // Water gauge strictly hidden until user validates their choice
  const tankStatus: 'idle' | 'testing' | 'ok' | 'overflow' | 'cloud_drain' = isSimulating
    ? 'testing'
    : !isEvaluatedCurrent || !activeOption
    ? 'idle'
    : evaluation!.isValid
    ? 'ok'
    : activeOption.id === 'gpu_dedicated'
    ? 'overflow'
    : 'cloud_drain';

  const isFailureState = tankStatus === 'overflow' || tankStatus === 'cloud_drain';

  const waterColumnTone =
    tankStatus === 'testing'
      ? 'testing'
      : tankStatus === 'ok'
      ? 'ok'
      : isFailureState
      ? 'alert'
      : 'idle';

  const waterColumnValueLiters =
    tankStatus === 'testing'
      ? simReadoutLiters
      : tankStatus === 'overflow' || tankStatus === 'cloud_drain' || tankStatus === 'ok'
      ? activeYear1Liters
      : null;

  const handleSelectSpecimen = (id: Case1OptionId) => {
    if (isValidated || isSimulating || draftOptionId === id) return;
    soundManager.playItemStow();
    onSelectOption(id);
  };

  const handleToggleNote = () => {
    const next = !showDossierNote;
    if (next) {
      soundManager.playInspect();
      setHasOpenedNote(true);
    } else {
      soundManager.playDrawerSlide(false);
    }
    setShowDossierNote(next);
  };

  const handleDragStart = (e: React.DragEvent, id: Case1OptionId) => {
    if (isValidated || isSimulating) {
      e.preventDefault();
      return;
    }
    e.dataTransfer.setData('text/plain', id);
    e.dataTransfer.effectAllowed = 'move';
    setDraggingOptionId(id);
    soundManager.playClick();
  };

  const handleDragEnd = () => {
    setDraggingOptionId(null);
    setIsDragOverBay(false);
  };

  const handleBayDragOver = (e: React.DragEvent) => {
    if (isValidated || isSimulating) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (!isDragOverBay) setIsDragOverBay(true);
  };

  const handleBayDragLeave = (e: React.DragEvent) => {
    if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
      setIsDragOverBay(false);
    }
  };

  const handleBayDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOverBay(false);
    setDraggingOptionId(null);
    if (isValidated || isSimulating) return;
    const rawId = e.dataTransfer.getData('text/plain');
    if (isValidOptionId(rawId)) {
      handleSelectSpecimen(rawId);
    }
  };

  const waterDisplayText =
    tankStatus === 'testing'
      ? `${simReadoutLiters.toLocaleString('fr-FR')} L`
      : tankStatus === 'overflow' || tankStatus === 'cloud_drain' || tankStatus === 'ok'
      ? `${activeYear1Liters.toLocaleString('fr-FR')} L`
      : '— L';

  // Reliability bar fill (scale 85% -> 100%, so 94% sits at 60%)
  const reliabilityFillPct = activeOption
    ? Math.max(6, Math.min(100, Math.round(((activeOption.accuracyPct - 85) / 15) * 100)))
    : 0;

  return (
    <div className="space-y-2.5">
      {/* 1. COMPACT MISSION BRIEF + ARCHIVAL FACTORY NOTE TOGGLE */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-white/[0.08]">
        <div className="min-w-0 space-y-0.5">
          <h3 className="text-sm sm:text-[15px] font-semibold text-white tracking-tight leading-snug text-balance">
            Quel serveur choisir pour détecter les fuites d’eau de la ville ?
          </h3>
          <p className="text-xs text-slate-300 leading-relaxed">
            Objectifs :{' '}
            <span className="tabular-nums text-emerald-300 font-semibold">
              ≥{'\u202F'}
              {GPU_CASE1_SPEC.minAccuracyPct}
              {'\u202F'}%
            </span>{' '}
            fiabilité ·{' '}
            <span className="tabular-nums text-cyan-300 font-semibold">
              ≤{'\u202F'}
              {GPU_CASE1_SPEC.maxUpwLiters}
              {'\u202F'}L
            </span>{' '}
            (<TechTerm term="Eau ultra-pure">eau ultra-pure</TechTerm> + usage, an 1) · Parc{' '}
            <TechTerm term="CPU">CPU</TechTerm> utilisé à{' '}
            <span className="tabular-nums text-white font-semibold">
              {GPU_CASE1_SPEC.existingCpuLoadPct}
              {'\u202F'}%
            </span>
          </p>
        </div>

        <button
          type="button"
          onClick={handleToggleNote}
          aria-expanded={showDossierNote}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 self-start sm:self-center ${
            showDossierNote
              ? 'bg-amber-950/55 border-amber-300/55 text-amber-200'
              : !hasOpenedNote
              ? 'bg-amber-500/[0.08] border-amber-300/40 text-amber-200 hover:bg-amber-500/[0.14] hover:border-amber-300/65'
              : 'bg-white/[0.03] border-white/[0.12] text-slate-300 hover:border-amber-300/40 hover:text-amber-200'
          }`}
        >
          <FileText className="w-3.5 h-3.5 shrink-0" />
          <span>{showDossierNote ? 'Masquer note' : 'Note d’usine'}</span>
        </button>
      </div>

      {/* Collapsible Archival Factory Slip (Resident Evil field note) */}
      <AnimatePresence initial={false}>
        {showDossierNote && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{
              opacity: 1,
              height: 'auto',
              transition: { duration: 0.2, ease: EASE_OUT_EXPO },
            }}
            exit={{ opacity: 0, height: 0, transition: { duration: 0.14 } }}
            className="overflow-hidden"
          >
            <div className="py-2 px-3.5 rounded-xl bg-[#16120c] border border-amber-300/25 text-xs text-amber-100/90 leading-relaxed">
              <span className="font-semibold text-amber-300 mr-1.5">
                Archive fonderie :
              </span>
              graver les puces (<TechTerm term="GPU">GPU</TechTerm> et mémoire) d’un serveur IA
              neuf consomme{' '}
              <span className="tabular-nums text-white font-semibold">
                1{'\u202F'}200 à 2{'\u202F'}500{'\u202F'}L
              </span>{' '}
              d’<TechTerm term="Eau ultra-pure">eau ultra-pure</TechTerm> (rinçage des plaquettes
              de silicium). Un <TechTerm term="LLM">LLM</TechTerm> cloud sollicite en plus le
              refroidissement des baies toute l’année (
              <span className="tabular-nums text-white font-semibold">&gt; 1{'\u202F'}500{'\u202F'}L/an</span>
              ).
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 2. BALANCED 2-COLUMN PHYSICAL TEST BENCH (Hardware Bay + UPW Glass Column) */}
      <motion.div
        animate={
          isFailureState
            ? { x: [0, -5, 5, -3, 3, 0], transition: { duration: 0.36 } }
            : { x: 0 }
        }
        onDragOver={handleBayDragOver}
        onDragLeave={handleBayDragLeave}
        onDrop={handleBayDrop}
        className={`relative rounded-2xl overflow-hidden transition-colors duration-200 border ${
          isDragOverBay
            ? 'bg-gradient-to-b from-[#0f1b2d] to-[#070c16] border-amber-300/80 shadow-[inset_0_0_24px_rgba(251,191,36,0.12)]'
            : tankStatus === 'ok'
            ? 'bg-gradient-to-b from-[#081614] to-[#050b0d] border-emerald-400/40'
            : isFailureState
            ? 'bg-gradient-to-b from-[#17090f] to-[#08070d] border-rose-400/40'
            : 'bg-gradient-to-b from-[#0c1220] to-[#060911] border-white/[0.1]'
        }`}
        data-testid="case1-test-bench"
      >
        {/* Subtle studio spotlight */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 transition-opacity duration-300 ${
            tankStatus === 'ok'
              ? 'bg-[radial-gradient(circle_at_42%_50%,rgba(52,211,153,0.11),transparent_60%)]'
              : isFailureState
              ? 'bg-[radial-gradient(circle_at_42%_50%,rgba(251,113,133,0.12),transparent_60%)]'
              : 'bg-[radial-gradient(circle_at_42%_50%,rgba(226,232,240,0.05),transparent_60%)]'
          }`}
        />

        <div className="relative z-10 grid grid-cols-1 md:grid-cols-[1fr_212px] items-stretch">
          {/* LEFT / MAIN: Sensor Conduit Strip + Recessed Hardware Bay & Inspection */}
          <div className="p-3.5 sm:p-4 flex flex-col justify-center gap-3">
            {/* One Continuous Physical Glass Conduit: ===[50×]========> Active Server */}
            <div className="pb-2 border-b border-white/[0.06] space-y-1">
              <div className="relative flex items-center gap-2.5">
                {/* Continuous Glass Pipe running cleanly behind the inline flowmeter all the way to the right label */}
                <div className="relative flex-1 flex items-center">
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute left-0 right-0 top-[67.36%] -translate-y-1/2 h-3.5 overflow-hidden"
                  >
                    <div className="absolute inset-x-0 inset-y-[12%] bg-[#081520] overflow-hidden">
                      {activeOption && (
                        <div
                          className={`absolute inset-0 transition-colors duration-300 ${
                            tankStatus === 'ok'
                              ? 'bg-gradient-to-r from-emerald-800/80 via-emerald-500/80 to-emerald-700/80'
                              : isFailureState
                              ? 'bg-gradient-to-r from-rose-800/80 via-rose-500/80 to-rose-700/80'
                              : 'bg-gradient-to-r from-[#0c2d42] via-[#1b709c] to-[#0c2d42]'
                          }`}
                        >
                          <div
                            className={`absolute inset-y-0 left-0 w-[calc(100%+144px)] animate-fluid-x ${
                              isSimulating ? 'opacity-90' : 'opacity-65'
                            }`}
                            style={{
                              backgroundImage:
                                'repeating-linear-gradient(90deg, transparent 0px, rgba(165,243,252,0.06) 36px, rgba(224,242,254,0.28) 76px, rgba(165,243,252,0.08) 110px, transparent 144px)',
                              animationDuration: isSimulating ? '0.45s' : '1.35s',
                            }}
                          />
                        </div>
                      )}
                    </div>
                    <div
                      className="pointer-events-none absolute inset-0 z-10"
                      style={{
                        backgroundImage: 'url(/v2/instruments/pipe-glass-h.webp)',
                        backgroundSize: '100% 100%',
                        backgroundRepeat: 'no-repeat',
                        backgroundPosition: 'center',
                      }}
                    />
                  </div>

                  {/* Mounted Inline 50× Sensor directly on the continuous conduit */}
                  <InlineFlowmeter
                    variant="conduit"
                    measuredFlow={null}
                    targetFlow={1}
                    maxFlow={1}
                    meterState="idle"
                    conduitReadout="50×"
                    conduitTone={
                      tankStatus === 'ok'
                        ? 'ok'
                        : isFailureState
                        ? 'alert'
                        : activeOption
                        ? 'active'
                        : 'idle'
                    }
                    className="relative z-10 w-[86px] sm:w-[94px] ml-2"
                  />
                </div>

                <span
                  className={`text-[11px] font-mono whitespace-nowrap shrink-0 self-end pb-1 ${
                    tankStatus === 'ok'
                      ? 'text-emerald-300 font-semibold'
                      : isFailureState
                      ? 'text-rose-300 font-semibold'
                      : activeOption
                      ? 'text-amber-300 font-semibold'
                      : 'text-slate-500'
                  }`}
                >
                  {activeOption ? `Traiter · Module ${activeOption.letter}` : 'Traiter · En attente'}
                </span>
              </div>

              <div className="flex items-center justify-between text-[10.5px] font-mono text-slate-400 px-0.5">
                <span className="text-cyan-300/90">
                  Acquérir · 50 capteurs{' '}
                  <span className="text-slate-400">(1 relevé/min)</span>
                </span>
                <span className="text-slate-500 hidden sm:inline">Flux de relevés continu</span>
              </div>
            </div>

            {/* Frameless Hardware Specimen + On-Object Inspection (Zero Box-in-Box) */}
            <div className="flex flex-col sm:flex-row items-center gap-4">
              {/* Open Stage Specimen Area with Subtle Corner Reticles (no nested box when slotted) */}
              <div
                className={`relative w-44 h-36 shrink-0 flex items-center justify-center transition-colors ${
                  isDragOverBay
                    ? 'rounded-xl bg-amber-400/10 border border-dashed border-amber-300/75'
                    : activeOption
                    ? ''
                    : 'rounded-xl bg-white/[0.015] border border-dashed border-white/[0.14]'
                }`}
              >
                {/* 4 Delicate Mechanical Corner Reticles */}
                {(['tl', 'tr', 'bl', 'br'] as const).map((corner) => {
                  const posClass =
                    corner === 'tl'
                      ? 'top-1 left-1 border-t border-l'
                      : corner === 'tr'
                      ? 'top-1 right-1 border-t border-r'
                      : corner === 'bl'
                      ? 'bottom-1 left-1 border-b border-l'
                      : 'bottom-1 right-1 border-b border-r';
                  const offsetX = activeOption ? 0 : corner.includes('l') ? -2 : 2;
                  const offsetY = activeOption ? 0 : corner.includes('t') ? -2 : 2;
                  return (
                    <motion.span
                      key={corner}
                      aria-hidden="true"
                      animate={{ x: offsetX, y: offsetY }}
                      transition={{ duration: 0.22, ease: EASE_OUT_EXPO }}
                      className={`pointer-events-none absolute w-2.5 h-2.5 transition-colors ${posClass} ${
                        tankStatus === 'ok'
                          ? 'border-emerald-400/75'
                          : isFailureState
                          ? 'border-rose-400/75'
                          : activeOption
                          ? 'border-amber-300/55'
                          : 'border-slate-600/50'
                      }`}
                    />
                  );
                })}

                <AnimatePresence mode="wait">
                  {activeOption && activeSpecimen ? (
                    <motion.div
                      key={activeOption.id}
                      initial={{ opacity: 0, y: -10, scale: 0.93 }}
                      animate={{
                        opacity: 1,
                        y: 0,
                        scale: isSimulating ? 1.04 : 1,
                        transition: { duration: 0.22, ease: EASE_OUT_EXPO },
                      }}
                      exit={{ opacity: 0, y: 6, scale: 0.95, transition: { duration: 0.14 } }}
                      className="relative w-full h-full px-1.5 py-1 flex items-center justify-center"
                    >
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute bottom-1 w-28 h-3.5 rounded-full bg-black/80 blur-md"
                      />
                      <img
                        src={activeSpecimen.src}
                        alt={activeSpecimen.alt}
                        referrerPolicy="no-referrer"
                        className="relative z-10 max-h-full max-w-full object-contain drop-shadow-[0_14px_18px_rgba(0,0,0,0.85)] select-none pointer-events-none"
                      />

                      {/* Brief One-Shot Diagnostic Scan Line on Slot-In */}
                      <motion.div
                        key={`scan-${activeOption.id}`}
                        aria-hidden="true"
                        initial={{ y: '-55%', opacity: 0 }}
                        animate={{ y: ['-55%', '55%'], opacity: [0, 0.75, 0] }}
                        transition={{ duration: 0.42, ease: EASE_OUT_EXPO }}
                        className="pointer-events-none absolute inset-x-2 top-1/2 z-20 h-0.5 bg-gradient-to-r from-transparent via-cyan-300/90 to-transparent shadow-[0_0_10px_rgba(34,211,238,0.8)]"
                      />
                    </motion.div>
                  ) : (
                    <motion.div
                      key="empty-bay"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="flex flex-col items-center justify-center gap-1.5 text-center px-3"
                    >
                      <Cpu
                        className={`w-6 h-6 ${
                          isDragOverBay ? 'text-amber-300' : 'text-slate-500'
                        }`}
                        aria-hidden="true"
                      />
                      <span
                        className={`text-[11px] font-mono ${
                          isDragOverBay ? 'text-amber-200 font-semibold' : 'text-slate-400'
                        }`}
                      >
                        {isDragOverBay ? 'Déposer ici' : 'Socle A · B · C'}
                      </span>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Clean Direct Readout (No Spoil) + Compact Reliability Precision Bar */}
              <div className="min-w-0 flex-1 w-full">
                <AnimatePresence mode="wait">
                  {activeOption && activeSpecimen ? (
                    <motion.div
                      key={`inspect-${activeOption.id}`}
                      initial={{ opacity: 0, y: 4 }}
                      animate={{
                        opacity: 1,
                        y: 0,
                        transition: { duration: 0.18, ease: EASE_OUT_EXPO },
                      }}
                      exit={{ opacity: 0, y: -4, transition: { duration: 0.12 } }}
                      className="space-y-2"
                    >
                      <h4 className="text-[15px] font-semibold text-white tracking-tight leading-snug">
                        {activeSpecimen.shortTitle}
                      </h4>

                      <ul className="space-y-1.5 text-xs text-slate-300 leading-relaxed">
                        {activeSpecimen.clues.map((clue) => (
                          <li key={clue.label}>
                            <span className="font-semibold text-amber-200/95">
                              {clue.label} :
                            </span>{' '}
                            {clue.note}
                          </li>
                        ))}
                      </ul>

                      {/* Crisp Precision Reliability Bar (Threshold 94% clearly notched at 60%) */}
                      <div className="pt-0.5 space-y-1">
                        <div className="flex items-center justify-between text-[11px] font-mono tabular-nums">
                          <span className="text-slate-400">
                            Fiabilité fuites{' '}
                            <span className="text-slate-500">
                              (seuil ≥ {GPU_CASE1_SPEC.minAccuracyPct} %)
                            </span>
                          </span>
                          <span className="inline-flex items-center gap-1 text-emerald-300 font-semibold">
                            <Check className="w-3 h-3" />
                            {activeOption.accuracyPct} %
                          </span>
                        </div>
                        <div className="relative h-1.5 rounded-full bg-white/[0.08] overflow-visible">
                          <motion.div
                            initial={false}
                            animate={{ width: `${reliabilityFillPct}%` }}
                            transition={{ duration: 0.3, ease: EASE_OUT_EXPO }}
                            className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-emerald-400"
                          />
                          {/* 94% threshold tick mark (at 60% of 85..100 scale) */}
                          <span
                            aria-hidden="true"
                            title="Seuil 94 %"
                            className="absolute top-1/2 left-[60%] -translate-y-1/2 -translate-x-1/2 w-0.5 h-3 bg-amber-300 rounded-full"
                          />
                        </div>
                      </div>
                    </motion.div>
                  ) : (
                    <motion.div
                      key="inspect-empty"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="space-y-1.5"
                    >
                      <h4 className="text-sm sm:text-[15px] font-semibold text-slate-200 tracking-tight">
                        Inspectez un serveur avant de choisir
                      </h4>
                      <p className="text-xs text-slate-400 leading-relaxed">
                        <strong className="text-slate-200 font-medium">Glissez-déposez</strong> ou{' '}
                        <strong className="text-slate-200 font-medium">cliquez</strong> une
                        cartouche <span className="font-mono text-slate-200">A, B ou C</span>{' '}
                        ci-dessous pour comparer ses repères, puis consultez la{' '}
                        <strong className="text-amber-200/90 font-medium">Note d’usine</strong>{' '}
                        avant de valider.
                      </p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </div>

          {/* RIGHT: Unified Physical Glass Server Water Footprint Column */}
          <div className="border-t md:border-t-0 md:border-l border-white/[0.08] px-3.5 py-3 flex items-center justify-center bg-black/25">
            <WaterColumnGauge
              title="Empreinte eau serveur"
              readoutText={waterDisplayText}
              valueLiters={waterColumnValueLiters}
              maxLiters={2000}
              ceilingLiters={GPU_CASE1_SPEC.maxUpwLiters}
              baselineLiters={1000}
              ticks={CASE1_WATER_TICKS}
              tone={waterColumnTone}
              isAnimatingFast={isSimulating}
              footerText={
                tankStatus === 'ok' || isFailureState
                  ? activeSpecimen?.waterBreakdown ?? 'Plafond ≤ 500 L (an 1)'
                  : 'Plafond ≤ 500 L (an 1)'
              }
              compact
            />
          </div>
        </div>
      </motion.div>

      {/* 3. COMPACT DRAGGABLE INVENTORY TRAY (Cartridges A / B / C — Zero Truncation) */}
      <div
        role="radiogroup"
        aria-label="Cartouches matérielles à tester sur le banc"
        className="grid grid-cols-1 sm:grid-cols-3 gap-2.5"
      >
        {GPU_CASE1_OPTIONS.map((opt) => {
          const spec = SPECIMENS[opt.id];
          const isSelected = draftOptionId === opt.id;
          const isDraggingThis = draggingOptionId === opt.id;
          const isEvaluatedThis = evaluation?.optionId === opt.id;
          const showGood = isEvaluatedThis && evaluation.isValid;
          const showBad = isEvaluatedThis && !evaluation.isValid;
          const showWaterCost = isValidated || revealedIds.includes(opt.id);
          const canInteract = !isValidated && !isSimulating;

          return (
            <button
              key={opt.id}
              type="button"
              role="radio"
              aria-checked={isSelected}
              disabled={!canInteract}
              draggable={canInteract}
              onDragStart={(e) => handleDragStart(e, opt.id)}
              onDragEnd={handleDragEnd}
              onClick={() => handleSelectSpecimen(opt.id)}
              className={`group relative rounded-xl border px-3 py-2 text-left transition-all duration-150 flex items-center gap-2.5 active:scale-[0.99] ${
                canInteract ? 'cursor-grab active:cursor-grabbing hover:-translate-y-0.5' : ''
              } ${
                isDraggingThis
                  ? 'opacity-50 border-amber-300/60 bg-white/[0.04]'
                  : showGood
                  ? 'bg-emerald-500/12 border-emerald-400/70 text-emerald-50'
                  : showBad
                  ? 'bg-rose-500/10 border-rose-400/65 text-rose-50'
                  : isSelected
                  ? 'bg-white/[0.07] border-amber-300/70 text-white shadow-[0_8px_22px_rgba(0,0,0,0.4)]'
                  : 'bg-white/[0.02] border-white/[0.08] hover:border-white/[0.22] hover:bg-white/[0.04] text-slate-200'
              } ${isValidated && !opt.isCorrect ? 'opacity-55' : ''}`}
            >
              {/* Floating Transparent Silhouette Thumbnail */}
              <div className="relative w-12 h-12 shrink-0 flex items-center justify-center">
                <img
                  src={spec.src}
                  alt={spec.alt}
                  referrerPolicy="no-referrer"
                  className="max-h-full max-w-full object-contain drop-shadow-[0_8px_10px_rgba(0,0,0,0.8)] transition-transform duration-200 group-hover:scale-105 pointer-events-none"
                />
                <span
                  aria-hidden="true"
                  className={`absolute -top-1 -left-1 w-4 h-4 rounded text-[10px] font-mono font-bold flex items-center justify-center ${
                    showGood
                      ? 'bg-emerald-500 text-slate-950'
                      : showBad
                      ? 'bg-rose-500 text-white'
                      : isSelected
                      ? 'bg-amber-300 text-slate-950'
                      : 'bg-slate-800 text-slate-200'
                  }`}
                >
                  {showGood ? <Check className="w-2.5 h-2.5" /> : opt.letter}
                </span>
              </div>

              {/* Clean Minimal Copy */}
              <div className="min-w-0 flex-1">
                <span className="block text-xs font-semibold leading-snug whitespace-nowrap truncate">
                  {spec.trayTitle}
                </span>
                <span className="block text-[11px] text-slate-400 mt-0.5 whitespace-nowrap truncate">
                  {spec.trayTag}
                </span>
                {showWaterCost && (
                  <span
                    className={`mt-0.5 text-[11px] font-mono tabular-nums font-semibold inline-flex items-center gap-1 truncate ${
                      opt.isCorrect ? 'text-emerald-300' : 'text-rose-300'
                    }`}
                  >
                    {opt.isCorrect ? (
                      <ShieldCheck className="w-3 h-3 shrink-0" />
                    ) : (
                      <AlertTriangle className="w-3 h-3 shrink-0" />
                    )}
                    <span className="truncate">{opt.waterSummaryLabel}</span>
                  </span>
                )}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
