import React, { useState, useMemo, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  AlertTriangle,
  ChevronRight,
  Play,
  ShieldCheck,
} from 'lucide-react';
import ActionButton from './ActionButton';
import Collapsible from './Collapsible';
import Case1HardwareBench from './gpuChallenge/Case1HardwareBench';
import Case2NightSim from './gpuChallenge/Case2NightSim';
import { soundManager } from '../utils/soundManager';
import { STEP_PANEL_MOTION } from '../utils/motion';
import {
  INITIAL_CASE2_STATE,
  computeCase2Metrics,
  evaluateCase1Choice,
  evaluateCase2Deployment,
  type Case1Evaluation,
  type Case1OptionId,
  type Case2Evaluation,
  type Case2State,
  type InfraChoiceId,
  type ServiceId,
  type SlotIndex,
} from '../utils/gpuCostChallengeRules';

export type GpuChallengeMode = 'gpu_cost' | 'mutualization';

export interface GpuCostChallengeProps {
  /** Dossier ciblé : arbitrage matériel (Salle 1) ou mutualisation nocturne (Salle 2) */
  mode?: GpuChallengeMode;
  /** 'modal' pour SecretVaultModal (Salle 1 / Salle 2) ou 'panel' pour BonusMissions (écran final) */
  variant: 'modal' | 'panel';
  /** Illustration affichée en en-tête si nécessaire */
  headerImageSrc?: string;
  headerImageAlt?: string;
  /** Libellé du bouton de finalisation une fois le défi validé */
  completionButtonLabel: string;
  /** Appelé à chaque validation erronée (peut retirer un cœur / bouclier en salle) */
  onMistake?: () => void;
  /** Appelé lorsque le défi est validé et que le joueur clique sur le bouton final */
  onComplete: () => void;
  /** Optionnel : bouton Fermer dans la variante 'panel' */
  onClosePanel?: () => void;
}

function prefersReducedMotion(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export default function GpuCostChallenge({
  mode = 'gpu_cost',
  variant,
  completionButtonLabel,
  onMistake,
  onComplete,
  onClosePanel,
}: GpuCostChallengeProps) {
  // Cas 1 state (Arbitrage matériel & eau ultra-pure)
  const [draftOptionId, setDraftOptionId] = useState<Case1OptionId | null>(null);
  const [case1Evaluation, setCase1Evaluation] = useState<Case1Evaluation | null>(null);
  const [revealedCase1Ids, setRevealedCase1Ids] = useState<Case1OptionId[]>([]);
  const [case1Simulating, setCase1Simulating] = useState(false);
  const [case1Validated, setCase1Validated] = useState(false);

  // Cas 2 state (Mutualisation serveur & planning nocturne)
  const [case2State, setCase2State] = useState<Case2State>(() => ({
    infraChoice: INITIAL_CASE2_STATE.infraChoice,
    slotByService: { ...INITIAL_CASE2_STATE.slotByService },
  }));
  const [activeSweepSlot, setActiveSweepSlot] = useState<SlotIndex | null>(null);
  const [case2Evaluation, setCase2Evaluation] = useState<Case2Evaluation | null>(null);
  const [case2Validated, setCase2Validated] = useState(false);

  const feedbackRef = useRef<HTMLDivElement | null>(null);
  const timersRef = useRef<number[]>([]);

  const case2Metrics = useMemo(() => computeCase2Metrics(case2State), [case2State]);

  const clearScheduledTimers = () => {
    for (const id of timersRef.current) {
      window.clearTimeout(id);
    }
    timersRef.current = [];
  };

  useEffect(() => {
    return () => clearScheduledTimers();
  }, []);

  useEffect(() => {
    if (case1Evaluation || case2Evaluation) {
      const id = window.requestAnimationFrame(() => {
        feedbackRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      });
      return () => window.cancelAnimationFrame(id);
    }
  }, [case1Evaluation, case2Evaluation]);

  const handleSelectCase1Option = (id: Case1OptionId) => {
    if (case1Validated || case1Simulating) return;
    soundManager.playClick();
    setDraftOptionId(id);
    if (case1Evaluation && case1Evaluation.optionId !== id) {
      setCase1Evaluation(null);
    }
  };

  const commitCase1Evaluation = (optionId: Case1OptionId) => {
    const evaluation = evaluateCase1Choice(optionId);
    setCase1Simulating(false);
    setCase1Evaluation(evaluation);
    setRevealedCase1Ids((prev) =>
      prev.includes(optionId) ? prev : [...prev, optionId]
    );

    if (evaluation.isValid) {
      soundManager.playDoorUnlock();
      setCase1Validated(true);
    } else {
      soundManager.playError();
      onMistake?.();
    }
  };

  const handleValidateCase1 = () => {
    if (!draftOptionId || case1Validated || case1Simulating) return;
    clearScheduledTimers();
    soundManager.playDrawerSlide(true);

    if (prefersReducedMotion()) {
      commitCase1Evaluation(draftOptionId);
      return;
    }

    setCase1Simulating(true);
    setCase1Evaluation(null);

    // Subtle rising hydraulic pressurization cues synced with the rolling UPW counter
    const pulse1 = window.setTimeout(() => {
      soundManager.playTone(260, 'triangle', 0.08, 0.06, 340);
    }, 140);
    const pulse2 = window.setTimeout(() => {
      soundManager.playTone(350, 'triangle', 0.09, 0.065, 440);
    }, 360);
    const tid = window.setTimeout(() => {
      commitCase1Evaluation(draftOptionId);
    }, 720);
    timersRef.current.push(pulse1, pulse2, tid);
  };

  const handleSelectInfra = (infraId: InfraChoiceId) => {
    if (case2Validated || activeSweepSlot !== null) return;
    setCase2State((prev) => ({
      ...prev,
      infraChoice: infraId,
    }));
    setCase2Evaluation(null);
  };

  const handleAssignSlot = (serviceId: ServiceId, slotIndex: SlotIndex) => {
    if (case2Validated || activeSweepSlot !== null) return;
    setCase2State((prev) => ({
      ...prev,
      slotByService: {
        ...prev.slotByService,
        [serviceId]: slotIndex,
      },
    }));
    setCase2Evaluation(null);
  };

  const commitCase2Evaluation = (snapshot: Case2State) => {
    const evaluation = evaluateCase2Deployment(snapshot);
    setActiveSweepSlot(null);
    setCase2Evaluation(evaluation);
    if (evaluation.isValid) {
      soundManager.playDoorUnlock();
      setCase2Validated(true);
    } else {
      soundManager.playError();
      onMistake?.();
    }
  };

  const handleValidateCase2 = () => {
    if (case2Validated || activeSweepSlot !== null) return;
    clearScheduledTimers();
    soundManager.playDrawerSlide(true);
    const snapshot: Case2State = {
      infraChoice: case2State.infraChoice,
      slotByService: { ...case2State.slotByService },
    };

    if (prefersReducedMotion()) {
      commitCase2Evaluation(snapshot);
      return;
    }

    setCase2Evaluation(null);
    const slots: SlotIndex[] = [0, 1, 2, 3];
    slots.forEach((slotIdx, step) => {
      const tid = window.setTimeout(() => {
        setActiveSweepSlot(slotIdx);
        soundManager.playTone(420 + step * 75, 'triangle', 0.055, 0.08);
      }, step * 220);
      timersRef.current.push(tid);
    });

    const doneId = window.setTimeout(() => {
      commitCase2Evaluation(snapshot);
    }, slots.length * 220 + 80);
    timersRef.current.push(doneId);
  };

  const handleFinish = () => {
    clearScheduledTimers();
    soundManager.playBadgeUnlock();
    onComplete();
  };

  const stepHeading =
    mode === 'gpu_cost'
      ? 'Arbitrage matériel · Eau ultra-pure & usage'
      : 'Mutualisation serveur · Planning nocturne';

  const containerPadding =
    variant === 'modal'
      ? 'px-5 py-4 sm:px-7 sm:py-5'
      : 'p-4 sm:p-5 bg-slate-900/90 border border-cyan-500/30 rounded-xl';

  const isSweeping = activeSweepSlot !== null;

  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={`gpu-challenge-${mode}`}
        {...STEP_PANEL_MOTION}
        className={`${containerPadding} space-y-3.5 font-sans`}
        data-testid={`gpu-challenge-${mode}`}
      >
        {/* Minimal Single-Line Kicker Strip */}
        <div className="flex items-center justify-between gap-3">
          <span className="text-xs font-mono font-medium text-emerald-300/95">
            {stepHeading}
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

        {/* MODE 1: HARDWARE ARBITRAGE (SALLE 1) */}
        {mode === 'gpu_cost' && (
          <div className="space-y-3">
            <Case1HardwareBench
              draftOptionId={draftOptionId}
              evaluation={case1Evaluation}
              revealedIds={revealedCase1Ids}
              isSimulating={case1Simulating}
              isValidated={case1Validated}
              onSelectOption={handleSelectCase1Option}
            />

            <div ref={feedbackRef}>
              <Collapsible isOpen={Boolean(case1Evaluation)}>
                {case1Evaluation && (
                  <div
                    role="status"
                    className={`pt-2.5 border-t border-white/[0.08] text-xs leading-relaxed flex items-start gap-2.5 ${
                      case1Evaluation.isValid ? 'text-emerald-200' : 'text-rose-200'
                    }`}
                  >
                    {case1Evaluation.isValid ? (
                      <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                    )}
                    <span>{case1Evaluation.feedback}</span>
                  </div>
                )}
              </Collapsible>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-0.5">
              <span className="text-xs text-slate-400">
                {case1Simulating
                  ? 'Calcul du bilan eau du serveur (usine + 1re année)…'
                  : case1Validated
                  ? 'Arbitrage conforme au cahier des charges.'
                  : draftOptionId
                  ? 'Comparez A, B et C et la Note d’usine, puis validez votre choix.'
                  : 'Glissez ou cliquez une cartouche A, B ou C pour l’examiner.'}
              </span>
              {case1Validated ? (
                <ActionButton onClick={handleFinish} size="md">
                  {completionButtonLabel}
                  <ChevronRight className="w-4 h-4" />
                </ActionButton>
              ) : (
                <ActionButton
                  onClick={handleValidateCase1}
                  disabled={!draftOptionId || case1Simulating}
                  size="md"
                >
                  <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                  {case1Simulating ? 'Vérification…' : 'Valider ce serveur'}
                </ActionButton>
              )}
            </div>
          </div>
        )}

        {/* MODE 2: SERVER MUTUALIZATION & NIGHT SCHEDULE (SALLE 2) */}
        {mode === 'mutualization' && (
          <div className="space-y-3">
            <Case2NightSim
              state={case2State}
              metrics={case2Metrics}
              activeSweepSlot={activeSweepSlot}
              isValidated={case2Validated}
              onSelectInfra={handleSelectInfra}
              onAssignSlot={handleAssignSlot}
            />

            <div ref={feedbackRef}>
              <Collapsible isOpen={Boolean(case2Evaluation)}>
                {case2Evaluation && (
                  <div
                    role="status"
                    className={`pt-2.5 border-t border-white/[0.08] text-xs leading-relaxed flex items-start gap-2.5 ${
                      case2Evaluation.isValid ? 'text-emerald-200' : 'text-rose-200'
                    }`}
                  >
                    {case2Evaluation.isValid ? (
                      <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                    )}
                    <span>{case2Evaluation.feedback}</span>
                  </div>
                )}
              </Collapsible>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-0.5">
              <span className="text-xs text-slate-400">
                {isSweeping
                  ? 'Balayage nocturne 00h → 08h en cours…'
                  : case2Validated
                  ? 'Mutualisation nocturne validée sans conflit.'
                  : 'Choisissez l’infrastructure et placez chaque bâtiment avant son heure limite, puis simulez la nuit.'}
              </span>
              {case2Validated ? (
                <ActionButton onClick={handleFinish} size="md">
                  {completionButtonLabel}
                  <ChevronRight className="w-4 h-4" />
                </ActionButton>
              ) : (
                <ActionButton
                  onClick={handleValidateCase2}
                  disabled={isSweeping}
                  size="md"
                >
                  <Play className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  {isSweeping ? 'Simulation nocturne…' : 'Simuler la nuit'}
                </ActionButton>
              )}
            </div>
          </div>
        )}
      </motion.div>
    </AnimatePresence>
  );
}
