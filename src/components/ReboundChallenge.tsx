import React, { useMemo, useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  AlertTriangle,
  ChevronRight,
  Cpu,
  FileText,
  Play,
  ShieldCheck,
  TrendingUp,
} from 'lucide-react';
import ActionButton from './ActionButton';
import Collapsible from './Collapsible';
import TechTerm from './TechTerm';
import WaterColumnGauge, { type WaterColumnTick } from './instruments/WaterColumnGauge';
import { soundManager } from '../utils/soundManager';
import { EASE_OUT_EXPO, STEP_PANEL_MOTION } from '../utils/motion';
import {
  INITIAL_REBOUND_STATE,
  REBOUND_RULES,
  REBOUND_SPEC,
  computeReboundMetrics,
  evaluateReboundDeployment,
  type ReboundChipMode,
  type ReboundConsoleState,
  type ReboundEvaluation,
  type ReboundRuleId,
} from '../utils/reboundChallengeRules';

const REBOUND_WATER_TICKS: readonly WaterColumnTick[] = [
  { value: 25000, label: '25 000 L' },
  { value: 12000, label: '12 000', variant: 'baseline' },
  { value: 6000, label: '6 000 L', variant: 'ceiling' },
  { value: 0, label: '0 L' },
];

export interface ReboundChallengeProps {
  variant: 'modal' | 'panel';
  completionButtonLabel: string;
  onMistake?: () => void;
  onComplete: () => void;
  onClosePanel?: () => void;
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function formatMl(val: number): string {
  return val.toLocaleString('fr-FR', { maximumFractionDigits: 1 });
}

function formatMillions(val: number): string {
  return val.toLocaleString('fr-FR', { maximumFractionDigits: 1 });
}

export default function ReboundChallenge({
  variant,
  completionButtonLabel,
  onMistake,
  onComplete,
  onClosePanel,
}: ReboundChallengeProps) {
  const [state, setState] = useState<ReboundConsoleState>(() => ({
    chipMode: INITIAL_REBOUND_STATE.chipMode,
    rules: { ...INITIAL_REBOUND_STATE.rules },
  }));
  const [showAuditNote, setShowAuditNote] = useState(false);
  const [hasOpenedNote, setHasOpenedNote] = useState(false);
  const [isSimulating, setIsSimulating] = useState(false);
  const [evaluation, setEvaluation] = useState<ReboundEvaluation | null>(null);
  const [isValidated, setIsValidated] = useState(false);

  const feedbackRef = useRef<HTMLDivElement | null>(null);
  const timerRef = useRef<number | null>(null);

  const metrics = useMemo(() => computeReboundMetrics(state), [state]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    };
  }, []);

  useEffect(() => {
    if (evaluation) {
      const id = window.requestAnimationFrame(() => {
        feedbackRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      });
      return () => window.cancelAnimationFrame(id);
    }
  }, [evaluation]);

  const handleChipSwitch = (mode: ReboundChipMode) => {
    if (isValidated || isSimulating || state.chipMode === mode) return;
    soundManager.playDrawerSlide(true);
    setState((prev) => ({ ...prev, chipMode: mode }));
    setEvaluation(null);
  };

  const handleToggleRule = (id: ReboundRuleId) => {
    if (isValidated || isSimulating) return;
    soundManager.playItemStow();
    setState((prev) => ({
      ...prev,
      rules: {
        ...prev.rules,
        [id]: !prev.rules[id],
      },
    }));
    setEvaluation(null);
  };

  const handleToggleNote = () => {
    const next = !showAuditNote;
    if (next) {
      soundManager.playInspect();
      setHasOpenedNote(true);
    } else {
      soundManager.playDrawerSlide(false);
    }
    setShowAuditNote(next);
  };

  const commitEvaluation = (snapshot: ReboundConsoleState) => {
    const result = evaluateReboundDeployment(snapshot);
    setIsSimulating(false);
    setEvaluation(result);
    if (result.isValid) {
      soundManager.playDoorUnlock();
      setIsValidated(true);
    } else {
      soundManager.playError();
      onMistake?.();
    }
  };

  const handleSimulate = () => {
    if (isValidated || isSimulating) return;
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    soundManager.playDrawerSlide(true);
    const snapshot: ReboundConsoleState = {
      chipMode: state.chipMode,
      rules: { ...state.rules },
    };

    if (prefersReducedMotion()) {
      commitEvaluation(snapshot);
      return;
    }

    setIsSimulating(true);
    setEvaluation(null);
    timerRef.current = window.setTimeout(() => {
      commitEvaluation(snapshot);
    }, 520);
  };

  const handleFinish = () => {
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    soundManager.playBadgeUnlock();
    onComplete();
  };

  const isEvaluatedFailure = Boolean(evaluation && !evaluation.isValid);
  const reboundColumnTone = isValidated
    ? 'ok'
    : isEvaluatedFailure
    ? 'alert'
    : 'testing';

  const containerPadding =
    variant === 'modal'
      ? 'px-5 py-4 sm:px-7 sm:py-5'
      : 'p-4 sm:p-5 bg-slate-900/90 border border-cyan-500/30 rounded-xl';

  return (
    <motion.div
      key="rebound-console"
      {...STEP_PANEL_MOTION}
      className={`${containerPadding} space-y-3 font-sans`}
      data-testid="rebound-challenge-console"
    >
      {/* Minimal Kicker Strip */}
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs font-mono font-medium text-cyan-300/95">
          Audit prospectif · Paradoxe de Jevons (effet rebond)
        </span>
        {variant === 'panel' && onClosePanel && (
          <button
            type="button"
            onClick={onClosePanel}
            className="text-xs text-slate-400 hover:text-white px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700 transition-colors"
          >
            Fermer
          </button>
        )}
      </div>

      {/* 1. Compact Mission Brief + Archival Audit Note */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-white/[0.08]">
        <div className="min-w-0 space-y-0.5">
          <h3 className="text-sm sm:text-[15px] font-semibold text-white tracking-tight leading-snug text-balance">
            Pourquoi une puce 5× plus sobre peut-elle doubler la facture d’eau ?
          </h3>
          <p className="text-xs text-slate-300 leading-relaxed">
            La nouvelle puce <TechTerm term="IA">IA</TechTerm> passe de{' '}
            <span className="font-mono text-slate-200">12 mL</span> à{' '}
            <span className="font-mono text-cyan-300 font-semibold">2,4 mL/image</span>, mais les
            usages explosent (<span className="font-mono text-white">×10</span>). Réglez les
            disjoncteurs de gouvernance pour ramener la projection sous{' '}
            <span className="font-mono text-emerald-300 font-semibold">
              ≤{'\u202F'}6{'\u202F'}000{'\u202F'}L/mois
            </span>
            .
          </p>
        </div>

        <button
          type="button"
          onClick={handleToggleNote}
          aria-expanded={showAuditNote}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 self-start sm:self-center ${
            showAuditNote
              ? 'bg-amber-950/55 border-amber-300/55 text-amber-200'
              : !hasOpenedNote
              ? 'bg-amber-500/[0.08] border-amber-300/40 text-amber-200 hover:bg-amber-500/[0.14] hover:border-amber-300/65'
              : 'bg-white/[0.03] border-white/[0.12] text-slate-300 hover:border-amber-300/40 hover:text-amber-200'
          }`}
        >
          <FileText className="w-3.5 h-3.5 shrink-0" />
          <span>{showAuditNote ? 'Masquer relevé' : 'Relevé 6 mois'}</span>
        </button>
      </div>

      {/* Collapsible Field Audit Slip */}
      <AnimatePresence initial={false}>
        {showAuditNote && (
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
                Relevé d’audit :
              </span>
              coût unitaire divisé par <strong className="text-white">5</strong> (12 mL → 2,4 mL),
              mais volume mensuel multiplié par <strong className="text-white">10</strong> (1 M →
              10 M images/mois) car HYDRA génère désormais une image par défaut sur chaque page et
              e-mail :{' '}
              <span className="font-mono text-white font-semibold">
                2,4 × 10 = 24 000 L &gt; 12 × 1 = 12 000 L
              </span>
              . C’est l’<strong className="text-amber-200">effet rebond</strong> (paradoxe de
              Jevons).
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 2. Unified 2-Column Physical Governance Console + Live Monthly Water Cylinder */}
      <motion.div
        animate={
          isEvaluatedFailure
            ? { x: [0, -5, 5, -3, 3, 0], transition: { duration: 0.36 } }
            : { x: 0 }
        }
        className={`relative rounded-2xl overflow-hidden border transition-colors duration-200 ${
          isValidated
            ? 'bg-gradient-to-b from-[#081614] to-[#050b0d] border-emerald-400/40'
            : isEvaluatedFailure
            ? 'bg-gradient-to-b from-[#17090f] to-[#08070d] border-rose-400/40'
            : 'bg-gradient-to-b from-[#0c1220] to-[#060911] border-white/[0.1]'
        }`}
      >
        <div className="relative z-10 grid grid-cols-1 md:grid-cols-[1fr_224px] items-stretch">
          {/* LEFT: Chip Comparator Switch + 4 Physical Governance Breakers */}
          <div className="p-3.5 sm:p-4 flex flex-col justify-between gap-3">
            {/* Top Bar: Chip Switcher + Live Equation Strip */}
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-white/[0.07]">
              <div
                role="radiogroup"
                aria-label="Génération de puce IA simulée"
                className="inline-flex items-center gap-1 p-1 rounded-xl bg-white/[0.03] border border-white/[0.08]"
              >
                {(
                  [
                    { id: 'legacy' as const, label: 'Ancienne puce (12 mL)' },
                    { id: 'new_5x' as const, label: 'Nouvelle puce ×5 (2,4 mL)' },
                  ] as const
                ).map((chip) => {
                  const isActive = state.chipMode === chip.id;
                  return (
                    <button
                      key={chip.id}
                      type="button"
                      role="radio"
                      aria-checked={isActive}
                      disabled={isValidated || isSimulating}
                      onClick={() => handleChipSwitch(chip.id)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-medium transition-all inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
                        isActive
                          ? isValidated
                            ? 'bg-emerald-500/20 text-emerald-100 ring-1 ring-emerald-400/55'
                            : 'bg-white/[0.1] text-white ring-1 ring-cyan-300/45 shadow-sm'
                          : 'text-slate-400 hover:text-slate-200 hover:bg-white/[0.04]'
                      }`}
                    >
                      <Cpu className="w-3.5 h-3.5 shrink-0 opacity-80" aria-hidden="true" />
                      <span>{chip.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Neutral Live Formula Readout */}
              <div className="text-xs font-mono tabular-nums text-slate-300 flex items-center gap-1.5">
                <TrendingUp className="w-3.5 h-3.5 text-cyan-300/80 shrink-0" aria-hidden="true" />
                <span>
                  {formatMl(metrics.mlPerRequest)} mL ×{' '}
                  <strong className="text-white">{formatMillions(metrics.monthlyMillions)} M</strong>
                </span>
              </div>
            </div>

            {/* 4 Physical Breaker Switches (2×2 tactile console grid) */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-[11px] font-mono text-slate-400">
                <span>DISJONCTEURS DE GOUVERNANCE HYDRA</span>
                <span className="text-slate-500">
                  {state.chipMode === 'legacy'
                    ? 'Mode référence (lecture seule)'
                    : 'Cliquez pour basculer ON / OFF'}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {REBOUND_RULES.map((rule) => {
                  const isOn = state.rules[rule.id];
                  const isDisabled = isValidated || isSimulating || state.chipMode === 'legacy';
                  const isChanged = isOn !== rule.initialEnabled;

                  return (
                    <button
                      key={rule.id}
                      type="button"
                      role="switch"
                      aria-checked={isOn}
                      disabled={isDisabled}
                      onClick={() => handleToggleRule(rule.id)}
                      className={`group relative rounded-xl border px-3 py-2.5 text-left transition-all duration-150 flex items-start justify-between gap-2.5 ${
                        isDisabled
                          ? 'opacity-65 cursor-default'
                          : 'cursor-pointer active:scale-[0.99]'
                      } ${
                        isValidated
                          ? isOn
                            ? 'bg-emerald-500/12 border-emerald-400/55 text-emerald-50'
                            : 'bg-white/[0.02] border-white/[0.08] text-slate-400'
                          : isOn
                          ? 'bg-white/[0.07] border-amber-300/55 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]'
                          : isChanged
                          ? 'bg-white/[0.03] border-cyan-300/40 text-slate-200'
                          : 'bg-white/[0.02] border-white/[0.08] hover:border-white/[0.22] hover:bg-white/[0.04] text-slate-300'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <span className="block text-xs font-semibold leading-snug text-white">
                          {rule.label}
                        </span>
                        <span className="block text-[11px] text-slate-400 mt-0.5 leading-snug">
                          {rule.shortDesc}
                        </span>
                      </div>

                      {/* Physical Industrial Circuit Breaker Housing (Recessed Slot + Ridged Metal Lever + Bezel LED) */}
                      <div className="shrink-0 flex flex-col items-end gap-1.5 pt-0.5">
                        <div className="flex items-center gap-2">
                          {/* Recessed Bezel Status LED matching Flowmeter Housing */}
                          <span
                            aria-hidden="true"
                            className={`w-2.5 h-2.5 rounded-full border border-[#141714] ring-1 ring-[#666b5e]/70 transition-all duration-200 ${
                              isValidated && isOn
                                ? 'bg-emerald-400 shadow-[0_0_8px_2px_rgba(52,211,153,0.85)]'
                                : isOn
                                ? 'bg-amber-400 shadow-[0_0_8px_2px_rgba(251,191,36,0.8)]'
                                : 'bg-[#1a1f24] shadow-[inset_0_1px_2px_rgba(0,0,0,0.9)]'
                            }`}
                          />

                          {/* Cast-Iron Breaker Track & Ridged Sliding Lever */}
                          <span
                            aria-hidden="true"
                            className={`relative w-12 h-6 rounded-[5px] border-2 border-[#4d5247] bg-[#080b0f] shadow-[inset_0_2px_6px_rgba(0,0,0,0.95)] flex items-center px-[3px] transition-colors ${
                              isValidated && isOn
                                ? 'ring-1 ring-emerald-400/45'
                                : isOn
                                ? 'ring-1 ring-amber-300/40'
                                : 'ring-1 ring-black/60'
                            }`}
                          >
                            {/* Engraved track markers (0 / I) */}
                            <span className="pointer-events-none absolute left-1.5 text-[7px] font-mono font-bold text-slate-600 select-none">
                              I
                            </span>
                            <span className="pointer-events-none absolute right-1.5 text-[7px] font-mono font-bold text-slate-600 select-none">
                              0
                            </span>

                            {/* Physical Sliding Metallic Breaker Handle with Tactile Grip Ridges */}
                            <motion.span
                              layout
                              transition={{ type: 'spring', stiffness: 420, damping: 28 }}
                              className={`relative z-10 w-5 h-4 rounded-[3px] border flex items-center justify-center gap-[2px] shadow-[0_2px_4px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(255,255,255,0.35)] ${
                                isValidated && isOn
                                  ? 'ml-auto bg-gradient-to-b from-emerald-300 via-emerald-500 to-emerald-700 border-emerald-950'
                                  : isOn
                                  ? 'ml-auto bg-gradient-to-b from-[#e4cb86] via-[#b7984e] to-[#7a632c] border-[#261f10]'
                                  : 'mr-auto bg-gradient-to-b from-[#7a7f74] via-[#54584e] to-[#343730] border-[#151713]'
                              }`}
                            >
                              <span className="w-[1.5px] h-2.5 rounded-full bg-black/40" />
                              <span className="w-[1.5px] h-2.5 rounded-full bg-black/40" />
                              <span className="w-[1.5px] h-2.5 rounded-full bg-black/40" />
                            </motion.span>
                          </span>
                        </div>

                        <span
                          className={`text-[9.5px] font-mono font-bold tracking-wider uppercase ${
                            isValidated && isOn
                              ? 'text-emerald-300'
                              : isOn
                              ? 'text-amber-200'
                              : 'text-slate-500'
                          }`}
                        >
                          {isOn ? 'ENCLENCHÉ' : 'COUPÉ'}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* RIGHT: Unified Physical Glass Water Projection Column */}
          <div className="border-t md:border-t-0 md:border-l border-white/[0.08] px-3.5 py-3 flex items-center justify-center bg-black/25">
            <WaterColumnGauge
              title="Facture eau projetée"
              readoutText={`${metrics.monthlyLiters.toLocaleString('fr-FR')} L/mois`}
              readoutSubtext={
                metrics.deltaVsLegacyPct === 0
                  ? 'Référence initiale'
                  : metrics.deltaVsLegacyPct > 0
                  ? `+${metrics.deltaVsLegacyPct} % vs avant`
                  : `${metrics.deltaVsLegacyPct} % vs avant`
              }
              readoutTestId="rebound-monthly-liters"
              valueLiters={metrics.monthlyLiters}
              maxLiters={25000}
              ceilingLiters={REBOUND_SPEC.maxMonthlyLiters}
              baselineLiters={12000}
              ticks={REBOUND_WATER_TICKS}
              tone={reboundColumnTone}
              neutralReadout
              footerText={
                isValidated
                  ? 'Plafond respecté'
                  : isEvaluatedFailure
                  ? 'Effet rebond actif'
                  : `Plafond ≤ ${REBOUND_SPEC.maxMonthlyLiters.toLocaleString('fr-FR')} L`
              }
            />
          </div>
        </div>
      </motion.div>

      {/* Evaluation Feedback */}
      <div ref={feedbackRef}>
        <Collapsible isOpen={Boolean(evaluation)}>
          {evaluation && (
            <div
              role="status"
              className={`pt-2.5 border-t border-white/[0.08] text-xs leading-relaxed flex items-start gap-2.5 ${
                evaluation.isValid ? 'text-emerald-200' : 'text-rose-200'
              }`}
            >
              {evaluation.isValid ? (
                <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              )}
              <span>{evaluation.feedback}</span>
            </div>
          )}
        </Collapsible>
      </div>

      {/* Action Footer */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-0.5">
        <span className="text-xs text-slate-400">
          {isSimulating
            ? 'Projection sur 6 mois en cours…'
            : isValidated
            ? 'Garde-fous anti-rebond validés sur HYDRA.'
            : 'Ajustez les disjoncteurs puis testez la projection à 6 mois.'}
        </span>
        {isValidated ? (
          <ActionButton onClick={handleFinish} size="md">
            {completionButtonLabel}
            <ChevronRight className="w-4 h-4" />
          </ActionButton>
        ) : (
          <ActionButton
            onClick={handleSimulate}
            disabled={isSimulating}
            size="md"
          >
            <Play className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            {isSimulating ? 'Projection…' : 'Tester la projection'}
          </ActionButton>
        )}
      </div>
    </motion.div>
  );
}
