import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import { Gauge, Server, ArrowRight, ArrowDown, Droplets } from 'lucide-react';
import NaiaDialogue from '../components/NaiaDialogue';
import TechTerm from '../components/TechTerm';
import LevelHeader from '../components/LevelHeader';
import LevelShell from '../components/LevelShell';
import MissionWorkspace from '../components/MissionWorkspace';
import LevelSuccessCard from '../components/LevelSuccessCard';
import InlineFlowmeter from '../components/instruments/InlineFlowmeter';
import OutletQuarterTurnValve from '../components/instruments/OutletQuarterTurnValve';
import HydraulicFluidCanvas from '../components/instruments/HydraulicFluidCanvas';
import { soundManager } from '../utils/soundManager';
import { useErrorFeedback } from '../utils/useErrorFeedback';
import { computeFlowmeterState } from '../utils/instrumentMath';
import type { FluidTone, HydraulicSegmentSpec } from '../utils/hydraulicFluidMath';

const PIPE_ENDCAP_SRC = '/v2/instruments/pipe-endcap.webp';
/** Durée de l'onde de pression visible dans une conduite quand on manœuvre son volant (sortie fermée) */
const VALVE_SURGE_MS = 600;
const PIPE_ELBOW_SRC = '/v2/instruments/pipe-elbow.webp';
const PIPE_TEE_SRC = '/v2/instruments/pipe-tee.webp';
const PIPE_GLASS_H_SRC = '/v2/instruments/pipe-glass-h.webp';
const PIPE_GLASS_V_SRC = '/v2/instruments/pipe-glass-v.webp';
const VALVE_WHEEL_SRC = '/v2/instruments/valve-wheel.webp';

const VALVES = [
  { id: 1, flow: 65, pipeClass: 'w-3.5 sm:w-4 md:w-[18px]', topFlangeScale: 0.96 },
  { id: 2, flow: 45, pipeClass: 'w-3 sm:w-3.5 md:w-4', topFlangeScale: 0.9 },
  { id: 3, flow: 75, pipeClass: 'w-4 sm:w-[18px] md:w-5', topFlangeScale: 1.04 },
  { id: 4, flow: 25, pipeClass: 'w-2.5 sm:w-3 md:w-3.5', topFlangeScale: 0.82 },
  { id: 5, flow: 15, pipeClass: 'w-2 sm:w-2.5 md:w-3', topFlangeScale: 0.74 },
];

const TARGET_FLOW = 135;
const MAX_FLOW = VALVES.reduce((acc, v) => acc + v.flow, 0); // 225 L/s

const FLUID_STREAM_X =
  'repeating-linear-gradient(90deg, transparent 0px, rgba(165,243,252,0.05) 36px, rgba(186,230,253,0.20) 76px, rgba(224,242,254,0.26) 92px, rgba(165,243,252,0.08) 118px, transparent 144px)';
const FLUID_STREAM_Y =
  'repeating-linear-gradient(180deg, transparent 0px, rgba(165,243,252,0.05) 16px, rgba(186,230,253,0.20) 34px, rgba(224,242,254,0.28) 42px, rgba(165,243,252,0.08) 54px, transparent 64px)';

export default function Level2({
  onComplete,
  onScoreUpdate,
  onMistake,
  diegeticMode = false,
  onSolvedStateChange,
}: {
  onComplete: () => void;
  onScoreUpdate: (points: number, water: number) => void;
  onMistake?: () => void;
  diegeticMode?: boolean;
  onSolvedStateChange?: (solved: boolean) => void;
  key?: string;
}) {
  // Phase 1 : le circuit démarre en surrégime réel (5 vannes + levier principal ouverts à 225 L/s).
  // L'élève doit d'abord fermer le levier de sortie pour isoler le circuit et débloquer les volants.
  const [activeValves, setActiveValves] = useState<number[]>(() => VALVES.map((v) => v.id));
  const [isInitialOverdrive, setIsInitialOverdrive] = useState(true);
  const [measuredFlow, setMeasuredFlow] = useState<number | null>(MAX_FLOW);
  const [isOutletOpen, setIsOutletOpen] = useState(true);
  const { errorMsg, isErrorFlash: showError, triggerError, clearError } = useErrorFeedback();
  const [overdriveNotice, setOverdriveNotice] = useState<string | null>(null);
  const [blockedValveId, setBlockedValveId] = useState<number | null>(null);
  const blockedValveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [isSuccess, setIsSuccess] = useState(false);
  const [hasScored, setHasScored] = useState(false);
  const [isFluidWebGLReady, setIsFluidWebGLReady] = useState(false);
  // Onde de pression transitoire sur la conduite dont on vient de manœuvrer le volant
  const [surgeValveId, setSurgeValveId] = useState<number | null>(null);
  const surgeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const prefersReducedMotion = Boolean(useReducedMotion());
  const benchRef = useRef<HTMLDivElement | null>(null);
  const boreElementsRef = useRef<Record<string, HTMLElement | null>>({});

  const setBoreRef = useCallback(
    (id: string) => (el: HTMLElement | null) => {
      boreElementsRef.current[id] = el;
    },
    []
  );

  useEffect(() => {
    return () => {
      if (surgeTimerRef.current) clearTimeout(surgeTimerRef.current);
      if (blockedValveTimerRef.current) clearTimeout(blockedValveTimerRef.current);
    };
  }, []);

  useEffect(() => {
    onSolvedStateChange?.(isSuccess);
  }, [isSuccess, onSolvedStateChange]);

  const currentFlow = activeValves.reduce((acc, id) => {
    const valve = VALVES.find((v) => v.id === id);
    return acc + (valve ? valve.flow : 0);
  }, 0);

  const toggleValve = (id: number) => {
    if (isSuccess) return;
    if (isInitialOverdrive) {
      soundManager.playClick();
      if (blockedValveTimerRef.current) clearTimeout(blockedValveTimerRef.current);
      setBlockedValveId(id);
      blockedValveTimerRef.current = setTimeout(() => {
        blockedValveTimerRef.current = null;
        setBlockedValveId(null);
      }, 450);
      setOverdriveNotice(
        "Circuit sous surpression (225 L/s) : fermez d'abord le levier de sortie à droite avant de régler les volants."
      );
      return;
    }
    soundManager.playClick();
    clearError();
    setOverdriveNotice(null);
    setMeasuredFlow(null);
    setActiveValves((prev) =>
      prev.includes(id) ? prev.filter((v) => v !== id) : [...prev, id]
    );
    if (surgeTimerRef.current) clearTimeout(surgeTimerRef.current);
    setSurgeValveId(id);
    surgeTimerRef.current = setTimeout(() => {
      surgeTimerRef.current = null;
      setSurgeValveId(null);
    }, VALVE_SURGE_MS);
  };

  const handleCloseInitialOverdrive = () => {
    soundManager.playClick();
    if (blockedValveTimerRef.current) {
      clearTimeout(blockedValveTimerRef.current);
      blockedValveTimerRef.current = null;
    }
    setIsInitialOverdrive(false);
    setOverdriveNotice(null);
    setBlockedValveId(null);
    setIsOutletOpen(false);
    setMeasuredFlow(null);
  };

  const dismissNaiaReaction = () => {
    clearError();
    setOverdriveNotice(null);
  };

  const handleValidate = () => {
    setMeasuredFlow(currentFlow);
    if (currentFlow === TARGET_FLOW) {
      setIsSuccess(true);
      clearError();
      soundManager.playSuccess();
      if (!hasScored) {
        setHasScored(true);
        onScoreUpdate(100, 28);
      }
    } else {
      triggerError(
        currentFlow > TARGET_FLOW
          ? 'Surpression détectée : le débit reste trop élevé pour le circuit de refroidissement.'
          : "Débit insuffisant : les serveurs ne reçoivent pas assez d'eau pour dissiper la chaleur."
      );
      onMistake?.();
    }
  };

  const meterState = computeFlowmeterState(measuredFlow, TARGET_FLOW);
  // Physique : tant que la vanne de sortie est fermée, le circuit est en cul-de-sac.
  // Il reste en charge (tuyaux pleins, sous pression) mais l'eau NE CIRCULE PAS : débit nul partout.
  // C'est l'ouverture du levier qui met toute la colonne d'eau en mouvement.
  const isDownstreamFlowing = (isOutletOpen || isSuccess) && currentFlow > 0;
  const isCircuitFlowing = isDownstreamFlowing;
  const collectorTone: FluidTone =
    meterState === 'over'
      ? 'over'
      : meterState === 'ok'
      ? 'ok'
      : meterState === 'under'
      ? 'under'
      : 'default';

  const fluidSegments = useMemo<HydraulicSegmentSpec[]>(() => {
    // Sortie fermée = circuit en charge mais immobile (pression statique, débit nul)
    const isPressurized = isCircuitFlowing || measuredFlow !== null;
    const circuitFlow = isCircuitFlowing ? currentFlow : 0;
    // Collecteur inférieur : l'eau converge de droite à gauche vers la descente de gauche,
    // puis traverse le débitmètre et le levier vers la sortie à droite (VERS HYDRA →).
    // Le tronçon du collecteur situé à droite de la dernière vanne ouverte reste un cul-de-sac.
    const rightmostOpenValve =
      [...VALVES].reverse().find((v) => activeValves.includes(v.id)) ?? null;
    const hasWaterDownstream = currentFlow > 0;
    const isStabilized = meterState === 'ok';

    const segments: HydraulicSegmentSpec[] = [];

    VALVES.forEach((valve, idx) => {
      const isActive = activeValves.includes(valve.id);
      const isSurging = surgeValveId === valve.id && !isCircuitFlowing;
      const branchFlow = isActive && isCircuitFlowing ? valve.flow : 0;
      const seedBase = 3.2 + idx * 2.47;

      segments.push({
        id: `branch-up-${valve.id}`,
        orientation: 'vertical',
        direction: 1,
        // Coup de b\u00e9lier bref quand on man\u0153uvre le volant, m\u00eame sortie ferm\u00e9e
        flowRate: isSurging ? valve.flow : branchFlow,
        maxFlowRate: 75,
        isFilled: true,
        isPressurized: isPressurized || isSurging,
        tone: 'default',
        phaseSeed: seedBase,
        calmFactor: isStabilized ? 0.5 : 1,
      });

      segments.push({
        id: `branch-down-${valve.id}`,
        orientation: 'vertical',
        direction: 1,
        flowRate: isSurging && isActive ? valve.flow : branchFlow,
        maxFlowRate: 75,
        isFilled: isActive,
        isPressurized: isPressurized || isSurging,
        tone: collectorTone,
        phaseSeed: seedBase + 1.13,
      });
    });

    segments.push(
      {
        id: 'bottom-collector',
        orientation: 'horizontal',
        direction: -1,
        flowRate: circuitFlow,
        maxFlowRate: MAX_FLOW,
        isFilled: hasWaterDownstream,
        isPressurized,
        tone: collectorTone,
        phaseSeed: 17.4,
        flowStartAnchorId: rightmostOpenValve ? `branch-down-${rightmostOpenValve.id}` : undefined,
      },
      {
        id: 'drop-riser',
        orientation: 'vertical',
        direction: 1,
        flowRate: circuitFlow,
        maxFlowRate: MAX_FLOW,
        isFilled: hasWaterDownstream,
        isPressurized,
        tone: collectorTone,
        phaseSeed: 21.8,
      },
      {
        id: 'outlet-upstream',
        orientation: 'horizontal',
        direction: 1,
        flowRate: circuitFlow,
        maxFlowRate: MAX_FLOW,
        isFilled: hasWaterDownstream,
        isPressurized,
        tone: collectorTone,
        phaseSeed: 26.3,
      },
      {
        id: 'outlet-downstream',
        orientation: 'horizontal',
        direction: 1,
        flowRate: circuitFlow,
        maxFlowRate: MAX_FLOW,
        isFilled: isCircuitFlowing,
        isPressurized: isCircuitFlowing,
        tone: collectorTone,
        phaseSeed: 31.7,
      }
    );

    return segments;
  }, [
    activeValves,
    collectorTone,
    currentFlow,
    isCircuitFlowing,
    measuredFlow,
    meterState,
    surgeValveId,
  ]);

  // Par conservation du débit (Q = v × S), la vitesse globale suit le débit réellement en circulation
  const flowingFlow = isCircuitFlowing ? currentFlow : 0;
  const manifoldDuration =
    flowingFlow > 0 ? Math.min(4.8, Math.max(0.55, 135 / flowingFlow)) : 0;
  const manifoldStreamOpacity = 0.25 + (flowingFlow / MAX_FLOW) * 0.5;

  const collectorFluidGradient =
    meterState === 'over'
      ? 'bg-gradient-to-b from-[#0b273a] via-[#1b6e99] to-[#081c2b]'
      : meterState === 'ok'
      ? 'bg-gradient-to-b from-[#0c3142] via-[#1e7894] to-[#092330]'
      : meterState === 'under'
      ? 'bg-gradient-to-b from-slate-800/90 via-sky-600/75 to-slate-900/90'
      : 'bg-gradient-to-b from-[#0b273a] via-[#13547a] to-[#081c2b]';

  const naiaBriefingMessage = isInitialOverdrive ? (
    <>
      HYDRA tourne en surrégime : toutes les vannes et la sortie de ses{' '}
      <TechTerm term="Serveur">serveurs</TechTerm> sont grandes ouvertes à{' '}
      <strong className="tabular-nums text-rose-300">{MAX_FLOW}&nbsp;L/s</strong> ! Fermez
      d&apos;abord le levier de sortie pour isoler le circuit avant de régler les volants.
    </>
  ) : (
    <>
      Circuit isolé : l&apos;eau est sous pression mais ne circule plus, donc le débitmètre affiche
      0. Fermez les vannes en trop pour atteindre{' '}
      <strong className="tabular-nums text-white">{TARGET_FLOW}&nbsp;L/s</strong>, puis rouvrez le
      levier de sortie.
    </>
  );

  const naiaReaction = errorMsg
    ? { message: errorMsg, emotion: 'alert' as const }
    : overdriveNotice
    ? { message: overdriveNotice, emotion: 'alert' as const }
    : null;

  const content = (
    <>
      {!diegeticMode && <LevelHeader level={2} icon={Gauge} />}

      {diegeticMode ? (
        <NaiaDialogue
          key={isInitialOverdrive ? 'overdrive' : 'adjust'}
          variant="minimal"
          message={naiaBriefingMessage}
          reaction={naiaReaction}
          successFeedback={
            isSuccess
              ? {
                  title: 'DÉBIT OPTIMAL ATTEINT',
                  message: (
                    <>
                      Le <TechTerm term="Refroidissement" /> est stabilisé : passer de{' '}
                      <strong className="tabular-nums text-white">{MAX_FLOW}&nbsp;L/s</strong> à{' '}
                      <strong className="tabular-nums text-emerald-300">
                        {TARGET_FLOW}&nbsp;L/s
                      </strong>{' '}
                      économise{' '}
                      <strong className="tabular-nums text-emerald-300">
                        {MAX_FLOW - TARGET_FLOW}&nbsp;L/s (−40&nbsp;%)
                      </strong>{' '}
                      d&apos;eau sur le <TechTerm term="Datacenter" /> sans impacter{' '}
                      <span className="whitespace-nowrap">
                        l&apos;<TechTerm term="IA" />.
                      </span>
                    </>
                  ),
                }
              : null
          }
          onDismissReaction={dismissNaiaReaction}
          emotion={isSuccess ? 'happy' : isInitialOverdrive ? 'alert' : 'neutral'}
        />
      ) : (
        <div className="mb-3.5 sm:mb-4">
          <NaiaDialogue
            key={isInitialOverdrive ? 'overdrive' : 'adjust'}
            variant="default"
            message={naiaBriefingMessage}
            reaction={naiaReaction}
            onDismissReaction={dismissNaiaReaction}
            emotion={isSuccess ? 'happy' : isInitialOverdrive ? 'alert' : 'neutral'}
          />
        </div>
      )}

      <MissionWorkspace
        compact={diegeticMode}
        minimal={diegeticMode}
        solved={diegeticMode && isSuccess}
        className={diegeticMode ? 'flex-1 flex flex-col min-h-0' : ''}
        bodyClassName={diegeticMode ? 'flex-1 flex flex-col min-h-0' : ''}
        objectivePosition={diegeticMode ? 'bottom' : 'top'}
        solvedObjective={
          diegeticMode ? (
            <>
              Circuit stabilisé ·{' '}
              <strong className="tabular-nums text-emerald-300">
                {MAX_FLOW} → {TARGET_FLOW}&nbsp;L/s
              </strong>{' '}
              <span className="text-emerald-200/85">
                (−{MAX_FLOW - TARGET_FLOW}&nbsp;L/s économisés, −40&nbsp;% d&apos;eau prélevée)
              </span>
              .
            </>
          ) : undefined
        }
        hydra={
          diegeticMode
            ? null
            : {
                status: 'hostile',
                message: 'Charge maximale détectée. Ouverture forcée de toutes les vannes à 100 %.',
              }
        }
        objective={
          isInitialOverdrive ? (
            <>
              Fermez d&apos;abord le levier de sortie pour couper la surpression (
              <strong className="tabular-nums text-rose-300">{MAX_FLOW}&nbsp;L/s</strong>) et
              débloquer le réglage des vannes.
            </>
          ) : (
            <>
              Calculez et fermez les vannes en trop pour obtenir exactement{' '}
              <strong className="tabular-nums text-white">{TARGET_FLOW}&nbsp;L/s</strong> sur le
              débitmètre de sortie.
            </>
          )
        }
      >
        <div
          className={
            diegeticMode
              ? 'flex-1 flex flex-col min-h-0 text-slate-300'
              : 'space-y-3 text-slate-300'
          }
        >
          {/* Unified Physical Hydraulic Bench (Manifold + Inline Pipe Sensor + Command Lever) */}
          <div
            ref={benchRef}
            className={`relative transition-colors duration-300 ${
              diegeticMode
                ? 'flex-1 flex flex-col min-h-0 overflow-hidden'
                : `overflow-hidden rounded-2xl border px-4 pb-4 pt-0 sm:px-5 sm:pb-5 sm:pt-0 shadow-[inset_0_1px_0_rgba(255,255,255,0.05),0_14px_34px_rgba(0,0,0,0.45)] ${
                    meterState === 'ok'
                      ? 'bg-gradient-to-b from-[#081515] to-[#050a0e] border-emerald-500/35'
                      : meterState === 'over'
                      ? 'bg-gradient-to-b from-[#160b10] to-[#070910] border-rose-500/35'
                      : 'bg-gradient-to-b from-[#0b111d] to-[#060911] border-white/[0.1]'
                  }`
            }`}
          >
            {/* Subtle recessed chamber vignette (behind WebGL fluid canvas) */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 z-0"
              style={{
                background:
                  'radial-gradient(ellipse 76% 64% at 48% 42%, rgba(30,52,74,0.22) 0%, rgba(10,16,24,0.10) 56%, rgba(3,6,11,0.52) 100%)',
              }}
            />

            {/* Top header recess shadow so the 5 intake stems emerge directly from the upper frame */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute top-0 inset-x-0 h-5 z-40"
              style={{
                background:
                  'linear-gradient(180deg, rgba(2,5,10,0.82) 0%, rgba(2,5,10,0.34) 45%, transparent 100%)',
              }}
            />

            <HydraulicFluidCanvas
              benchRef={benchRef}
              segments={fluidSegments}
              boreElementsRef={boreElementsRef}
              reducedMotion={prefersReducedMotion}
              onReadyChange={setIsFluidWebGLReady}
            />

            <div
              className={
                diegeticMode
                  ? 'relative flex-1 flex flex-col min-h-0 px-3.5 sm:px-[18px] md:px-5 lg:pb-3'
                  : 'relative flex flex-col'
              }
            >
            {/* UPPER HYDRAULIC MANIFOLD + 5 PHYSICAL HANDWHEEL VALVES */}
            <div className={`relative flex flex-col ${diegeticMode ? 'flex-1 min-h-0' : ''}`}>
              {/* Stenciled source marking painted onto the chamber wall (2 compact lines on sm+) */}
              <div
                data-testid="intake-pipe-label"
                className="flex items-center gap-1.5 pt-2 pb-1 sm:p-0 sm:flex-col sm:items-start sm:gap-0.5 sm:absolute sm:top-3 sm:left-1 md:left-1.5 z-20 text-[9.5px] md:text-[10px] font-mono font-semibold uppercase tracking-[0.11em] text-sky-300/80 select-none pointer-events-none leading-tight"
              >
                <span className="inline-flex items-center gap-1.5">
                  <Droplets className="w-3 h-3 text-sky-400/85 shrink-0" aria-hidden="true" />
                  <span>Réseau</span>
                </span>
                <span className="inline-flex items-center gap-1 sm:pl-[18px]">
                  <span>municipal</span>
                  <ArrowDown className="w-3 h-3 text-sky-400/75 shrink-0" aria-hidden="true" />
                </span>
              </div>

              {/* 5 Parallel Valved Branches emerging directly beneath the top chassis bezel into the bottom collector */}
              <div className={`relative ${diegeticMode ? 'flex-1 flex flex-col min-h-0' : ''}`}>
                {/* Discreet horizontal wall mounting rail #1 (behind WebGL fluid canvas) */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 -translate-y-1/2 -inset-x-3.5 sm:-inset-x-[18px] md:-inset-x-5 h-2.5 bg-gradient-to-b from-white/[0.035] via-black/35 to-white/[0.02] border-y border-white/[0.04] z-0"
                />
                <div
                  className={`relative z-30 grid grid-cols-5 items-stretch gap-1 sm:gap-2 px-3 sm:pl-16 sm:pr-8 md:pl-20 md:pr-10 ${
                    diegeticMode
                      ? 'h-[176px] sm:h-[200px] md:h-[216px] lg:h-auto lg:flex-1 lg:min-h-[214px]'
                      : 'h-[168px] sm:h-[192px] md:h-[210px]'
                  }`}
                >
                {VALVES.map((valve) => {
                  const isActive = activeValves.includes(valve.id);
                  const isPressurized = measuredFlow !== null;
                  const baseDuration = Math.max(0.65, 1.85 - valve.flow / 75);
                  const flowDuration = isPressurized
                    ? baseDuration * 0.72
                    : baseDuration * 1.15;

                  return (
                    <div key={valve.id} className="relative flex flex-col items-center min-w-0 h-full">
                      {/* Ceiling drop fitting: only the flanged stem of the stainless tee is shown
                          (cropped); scaleX matches each branch diameter while keeping all flange rings level */}
                      <div
                        aria-hidden="true"
                        style={{
                          transform: `translateX(-50%) scaleX(${valve.topFlangeScale})`,
                          transformOrigin: 'top center',
                        }}
                        className="pointer-events-none select-none absolute left-1/2 top-0 h-[18px] sm:h-[23px] md:h-[28px] w-[34px] sm:w-[44px] md:w-[52px] overflow-hidden z-30 drop-shadow-[0_2px_3px_rgba(0,0,0,0.6)]"
                      >
                        <img
                          src={PIPE_TEE_SRC}
                          alt=""
                          referrerPolicy="no-referrer"
                          className="absolute left-1/2 bottom-0 -translate-x-1/2 h-[44px] sm:h-[56px] md:h-[67px] w-auto max-w-none"
                        />
                      </div>

                      {/* Continuous Vertical Reinforced Glass Pipe running BEHIND the open-spoke handwheel */}
                      <div
                        className={`absolute top-[6px] bottom-[10px] left-1/2 -translate-x-1/2 ${valve.pipeClass} overflow-hidden z-10 pointer-events-none`}
                      >
                        <div
                          className={`absolute inset-y-0 inset-x-[11%] flex flex-col overflow-hidden ${
                            isFluidWebGLReady ? 'bg-transparent' : 'bg-[#071019]'
                          }`}
                        >
                          {/* Upstream Bore (Top T -> Valve Center Hub): always pressurized up to the valve gate */}
                          <div
                            ref={setBoreRef(`branch-up-${valve.id}`)}
                            className={`h-1/2 w-full relative overflow-hidden ${
                              isFluidWebGLReady ? 'bg-transparent' : 'bg-[#081520]'
                            }`}
                          >
                            {!isFluidWebGLReady && (
                              <>
                                <div className="absolute inset-0 bg-gradient-to-r from-[#0c2d44] via-[#1a6b94] to-[#082032]" />
                                {isActive && isCircuitFlowing && (
                                  <div
                                    className={`absolute inset-x-0 top-0 h-[calc(100%+64px)] animate-fluid-y transition-opacity duration-300 ${
                                      isPressurized ? 'opacity-90' : 'opacity-65'
                                    }`}
                                    style={{
                                      backgroundImage: FLUID_STREAM_Y,
                                      animationDuration: `${flowDuration.toFixed(2)}s`,
                                    }}
                                  />
                                )}
                              </>
                            )}
                          </div>

                          {/* Downstream Bore (Valve Center Hub -> Bottom T): fills when open, empties when closed */}
                          <div
                            ref={setBoreRef(`branch-down-${valve.id}`)}
                            className={`flex-1 w-full relative overflow-hidden ${
                              isFluidWebGLReady ? 'bg-transparent' : 'bg-[#071019]'
                            }`}
                          >
                            {!isFluidWebGLReady && (
                              <AnimatePresence>
                                {isActive && (
                                  <motion.div
                                    className={`w-full h-full relative overflow-hidden bg-gradient-to-r transition-colors duration-300 ${
                                      meterState === 'over'
                                        ? 'from-[#0b273a] via-[#1b6e99] to-[#081c2b]'
                                        : meterState === 'ok'
                                        ? 'from-[#0c3142] via-[#1e7894] to-[#092330]'
                                        : isPressurized
                                        ? 'from-[#0d334c] via-[#1c759e] to-[#082032]'
                                        : 'from-[#0b273a] via-[#15587c] to-[#081c2b]'
                                    }`}
                                    initial={{ scaleY: 0, originY: 0 }}
                                    animate={{ scaleY: 1 }}
                                    exit={{ scaleY: 0 }}
                                    transition={{ duration: 0.2, ease: 'easeOut' }}
                                  >
                                    {isCircuitFlowing && (
                                      <div
                                        className={`absolute inset-x-0 top-0 h-[calc(100%+64px)] animate-fluid-y transition-opacity duration-300 ${
                                          isPressurized ? 'opacity-90' : 'opacity-65'
                                        }`}
                                        style={{
                                          backgroundImage: FLUID_STREAM_Y,
                                          animationDuration: `${flowDuration.toFixed(2)}s`,
                                        }}
                                      />
                                    )}
                                  </motion.div>
                                )}
                              </AnimatePresence>
                            )}
                          </div>
                        </div>

                        {/* Continuous vertical borosilicate glass overlay */}
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0 z-10"
                          style={{
                            backgroundImage: `url(${PIPE_GLASS_V_SRC})`,
                            backgroundSize: '100% 100%',
                            backgroundRepeat: 'no-repeat',
                            backgroundPosition: 'center',
                          }}
                        />
                      </div>

                      {/* Physical Rotating Cast-Iron Handwheel Valve mounted IN FRONT of the pipe (Concentric Hub 50%/50%) */}
                      <motion.button
                        type="button"
                        disabled={isSuccess}
                        onClick={() => toggleValve(valve.id)}
                        aria-pressed={isActive}
                        aria-label={`Vanne ${valve.id}, débit ${valve.flow} litres par seconde. ${
                          isInitialOverdrive
                            ? "Circuit sous surpression, fermez d'abord le levier de sortie."
                            : isActive
                            ? 'Actuellement ouverte'
                            : 'Actuellement fermée'
                        }`}
                        animate={
                          blockedValveId === valve.id
                            ? { x: [0, -4, 4, -3, 3, 0] }
                            : { x: 0 }
                        }
                        transition={{ duration: 0.35 }}
                        style={{ translate: '-50% -50%' }}
                        className={`absolute left-1/2 top-1/2 w-full max-w-[64px] sm:max-w-[82px] md:max-w-[90px] lg:max-w-[94px] xl:max-w-[100px] aspect-square rounded-full flex items-center justify-center group z-20 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300/80 transition-transform duration-150 ${
                          isSuccess
                            ? 'cursor-default'
                            : isInitialOverdrive
                            ? 'cursor-not-allowed'
                            : 'cursor-pointer hover:scale-[1.04] active:scale-95'
                        }`}
                      >
                        {/* Rotating Cast-Iron Handwheel (0 deg open -> 45 deg closed, kept opaque so metal spokes occlude pipe) */}
                        <motion.img
                          src={VALVE_WHEEL_SRC}
                          alt=""
                          aria-hidden="true"
                          referrerPolicy="no-referrer"
                          initial={false}
                          animate={{ rotate: isActive ? 0 : 45 }}
                          transition={{ type: 'spring', stiffness: 240, damping: 20 }}
                          className={`relative z-10 w-full h-full object-contain pointer-events-none select-none drop-shadow-[0_3px_5px_rgba(0,0,0,0.85)] transition-[filter] duration-200 ${
                            isActive ? 'brightness-100 saturate-100' : 'brightness-[0.68] saturate-[0.75]'
                          }`}
                        />

                        {/* Fixed Horizontal Central Nameplate (100% opaque & centered on wheel hub, hiding the valve gate split) */}
                        <span
                          className={`absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-20 w-[54%] h-[54%] rounded-full border overflow-hidden ring-1 ring-inset ring-white/[0.10] flex flex-col items-center justify-center shadow-[inset_0_2px_6px_rgba(0,0,0,0.85),0_2px_6px_rgba(0,0,0,0.7)] transition-colors duration-200 ${
                            isActive
                              ? 'bg-[#081421] border-cyan-400/75 text-white'
                              : 'bg-[#121015] border-rose-500/55 text-slate-300'
                          }`}
                        >
                          <span
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-0 rounded-full bg-[linear-gradient(135deg,rgba(255,255,255,0.13)_0%,rgba(255,255,255,0.03)_38%,transparent_56%)]"
                          />
                          <span
                            className={`font-mono font-black tabular-nums text-[12px] sm:text-[15px] md:text-[17px] leading-none ${
                              isActive ? 'text-cyan-100' : 'text-slate-300'
                            }`}
                          >
                            {valve.flow}
                          </span>
                          <span className="text-[6.5px] sm:text-[8px] md:text-[8.5px] font-mono text-slate-400 leading-none mt-0.5">
                            L/s
                          </span>
                          <span
                            className={`text-[6.5px] sm:text-[8px] md:text-[8.5px] font-mono font-bold uppercase tracking-wider leading-none mt-0.5 ${
                              isActive ? 'text-cyan-300' : 'text-rose-400'
                            }`}
                          >
                            {isActive ? 'OUV' : 'FER'}
                          </span>
                        </span>
                      </motion.button>

                      {/* Bottom Stainless T-Junction flipped upward to wrap collector pipe */}
                      <img
                        src={PIPE_TEE_SRC}
                        alt=""
                        aria-hidden="true"
                        referrerPolicy="no-referrer"
                        style={{ transform: 'translate(-50%, 33.31%) scaleY(-1)' }}
                        className="pointer-events-none select-none absolute left-1/2 -bottom-[8px] sm:-bottom-[12px] md:-bottom-[13px] h-[44px] sm:h-[67px] md:h-[72px] w-auto max-w-none z-30 drop-shadow-[0_2px_3px_rgba(0,0,0,0.6)]"
                      />
                    </div>
                  );
                })}
                </div>
              </div>

              {/* Bottom Collector Pipe (Collects all 5 branches -> water flows RIGHT-TO-LEFT toward the left drop riser) */}
              <div className="relative flex items-center h-4 sm:h-6 md:h-[26px] z-20">
                <img
                  src={PIPE_ENDCAP_SRC}
                  alt=""
                  aria-hidden="true"
                  referrerPolicy="no-referrer"
                  className="sm:hidden h-[25px] w-auto object-contain shrink-0 -mr-[2px] relative z-20 pointer-events-none select-none"
                />
                {/* Top-Left 90° Elbow (┌) turning collector down into output riser on sm+ */}
                <img
                  src={PIPE_ELBOW_SRC}
                  alt=""
                  aria-hidden="true"
                  referrerPolicy="no-referrer"
                  style={{ transform: 'translate(-30.63%, -30.89%) scaleY(-1)' }}
                  className="pointer-events-none select-none hidden sm:block absolute sm:left-[34px] md:left-[42px] top-1/2 sm:w-[56px] md:w-[62px] lg:w-[64px] h-auto object-contain z-30"
                />
                <div className="h-full flex-1 sm:ml-[46px] md:ml-[56px] relative overflow-hidden">
                  <div
                    ref={setBoreRef('bottom-collector')}
                    className={`absolute inset-x-0 inset-y-[11%] overflow-hidden ${
                      isFluidWebGLReady ? 'bg-transparent' : 'bg-[#081520]'
                    }`}
                  >
                    {!isFluidWebGLReady && currentFlow > 0 && (
                      <div
                        className={`absolute inset-0 transition-colors duration-300 ${collectorFluidGradient}`}
                      >
                        {isCircuitFlowing && (
                          <div
                            className="absolute inset-y-0 left-0 w-[calc(100%+144px)] animate-fluid-x transition-opacity duration-300"
                            style={{
                              backgroundImage: FLUID_STREAM_X,
                              opacity: manifoldStreamOpacity,
                              animationDuration: `${manifoldDuration.toFixed(2)}s`,
                              animationDirection: 'reverse',
                            }}
                          />
                        )}
                      </div>
                    )}
                  </div>
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 z-10"
                    style={{
                      backgroundImage: `url(${PIPE_GLASS_H_SRC})`,
                      backgroundSize: '100% 100%',
                      backgroundRepeat: 'no-repeat',
                      backgroundPosition: 'center',
                    }}
                  />
                </div>
                {/* Closed dead-end cap on the far right (stagnant stub downstream of the rightmost open line) */}
                <img
                  src={PIPE_ENDCAP_SRC}
                  alt=""
                  aria-hidden="true"
                  referrerPolicy="no-referrer"
                  className="h-[25px] sm:h-[37px] md:h-[40px] w-auto object-contain shrink-0 -ml-[2px] -scale-x-100 relative z-20 pointer-events-none select-none"
                />
              </div>
            </div>

            {/* LOWER BENCH: UNIFIED FULL-WIDTH OUTPUT TRUNK (FLOWMETER -> QUARTER-TURN OUTLET VALVE -> HYDRA BULKHEAD) */}
            {(() => {
              const isOutletDisabled =
                !isSuccess &&
                !isInitialOverdrive &&
                (activeValves.length === 0 || activeValves.length === VALVES.length);
              const outletValveLabel = isSuccess
                ? 'Vanne de sortie verrouillée ouverte'
                : isInitialOverdrive
                ? 'Fermer le levier de sortie pour couper la surpression'
                : activeValves.length === VALVES.length
                ? 'Fermez au moins une vanne avant d’ouvrir la sortie'
                : activeValves.length === 0
                ? 'Ouvrez au moins une vanne avant d’ouvrir la sortie'
                : showError
                ? 'Sécurité activée — débit hors cible'
                : 'Ouvrir la vanne de sortie vers les serveurs HYDRA';

              const outletCueText = isSuccess
                ? null
                : isInitialOverdrive
                ? '1. Fermer le levier de sortie'
                : activeValves.length === VALVES.length
                ? 'Fermez des vannes avant d’ouvrir la sortie'
                : activeValves.length === 0
                ? 'Ouvrez des vannes avant d’ouvrir la sortie'
                : showError
                ? 'Sécurité déclenchée — vanne refermée'
                : 'Basculer le levier de sortie';

              return (
                <div className="relative pt-1.5 sm:pt-0">
                  {/* SINGLE RESPONSIVE OUTPUT TRUNK: stacked on < sm, unified continuous horizontal pipe on sm+ */}
                  <div className="relative w-full flex flex-col items-center gap-3 sm:block sm:h-[148px] md:h-[164px] lg:h-[180px] xl:h-[196px]">
                    {/* Vertical drop riser pipe between Top-Left Elbow (┌) and Bottom-Left Elbow (└) */}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none hidden sm:block absolute sm:left-[34px] md:left-[42px] -translate-x-1/2 top-[16px] bottom-[calc(33.5%+30px)] md:bottom-[calc(33.5%+34px)] lg:bottom-[calc(33.5%+36px)] w-6 md:w-[27px] lg:w-[28px] overflow-hidden z-10"
                    >
                      <div
                        ref={setBoreRef('drop-riser')}
                        className={`absolute inset-y-0 inset-x-[11%] overflow-hidden ${
                          isFluidWebGLReady ? 'bg-transparent' : 'bg-[#081520]'
                        }`}
                      >
                        {!isFluidWebGLReady && currentFlow > 0 && (
                          <div
                            className={`absolute inset-0 transition-colors duration-300 ${
                              meterState === 'over'
                                ? 'bg-gradient-to-r from-[#0b273a] via-[#1b6e99] to-[#081c2b]'
                                : meterState === 'ok'
                                ? 'bg-gradient-to-r from-[#0c3142] via-[#1e7894] to-[#092330]'
                                : meterState === 'under'
                                ? 'bg-gradient-to-r from-slate-800/90 via-sky-600/75 to-slate-900/90'
                                : 'bg-gradient-to-r from-[#0b273a] via-[#155a7e] to-[#081d2c]'
                            }`}
                          >
                            {isCircuitFlowing && (
                              <div
                                className="absolute inset-x-0 top-0 h-[calc(100%+64px)] animate-fluid-y transition-opacity duration-300"
                                style={{
                                  backgroundImage: FLUID_STREAM_Y,
                                  opacity: manifoldStreamOpacity,
                                  animationDuration: `${manifoldDuration.toFixed(2)}s`,
                                }}
                              />
                            )}
                          </div>
                        )}
                      </div>
                      <div
                        className="pointer-events-none absolute inset-0 z-10"
                        style={{
                          backgroundImage: `url(${PIPE_GLASS_V_SRC})`,
                          backgroundSize: '100% 100%',
                          backgroundRepeat: 'no-repeat',
                          backgroundPosition: 'center',
                        }}
                      />
                    </div>

                    {/* UPSTREAM horizontal glass pipe (Left Elbow -> Flowmeter -> Outlet Valve housing), flowing LEFT-TO-RIGHT */}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none hidden sm:block absolute sm:left-[64px] md:left-[76px] right-[26%] top-[66.5%] -translate-y-1/2 h-6 md:h-[27px] lg:h-[28px] overflow-hidden z-10"
                    >
                      <div
                        ref={setBoreRef('outlet-upstream')}
                        className={`absolute inset-x-0 inset-y-[11%] overflow-hidden ${
                          isFluidWebGLReady ? 'bg-transparent' : 'bg-[#081520]'
                        }`}
                      >
                        {!isFluidWebGLReady && currentFlow > 0 && (
                          <div
                            className={`absolute inset-0 transition-colors duration-300 ${collectorFluidGradient}`}
                          >
                            {isCircuitFlowing && (
                              <div
                                className="absolute inset-y-0 left-0 w-[calc(100%+144px)] animate-fluid-x transition-opacity duration-300"
                                style={{
                                  backgroundImage: FLUID_STREAM_X,
                                  opacity: Math.min(0.95, manifoldStreamOpacity + 0.18),
                                  animationDuration: `${(manifoldDuration * 0.8).toFixed(2)}s`,
                                }}
                              />
                            )}
                          </div>
                        )}
                      </div>
                      <div
                        className="pointer-events-none absolute inset-0 z-10"
                        style={{
                          backgroundImage: `url(${PIPE_GLASS_H_SRC})`,
                          backgroundSize: '100% 100%',
                          backgroundRepeat: 'no-repeat',
                          backgroundPosition: 'center',
                        }}
                      />
                      {/* Curved cylindrical housing-contact shadow (preserves upper glass specular highlight) */}
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-y-0 right-0 w-7 z-20"
                        style={{
                          background:
                            'radial-gradient(ellipse 100% 85% at 100% 62%, rgba(2,6,12,0.58) 0%, rgba(2,6,12,0.22) 52%, transparent 100%)',
                        }}
                      />
                    </div>

                    {/* DOWNSTREAM horizontal glass sight-pipe (Outlet Valve -> Right Cabinet Wall toward HYDRA): EMPTY while valve closed! */}
                    <div
                      aria-hidden="true"
                      data-testid="downstream-outlet-pipe"
                      className={`pointer-events-none hidden sm:block absolute sm:left-[74%] top-[66.5%] -translate-y-1/2 h-6 md:h-[27px] lg:h-[28px] overflow-hidden z-10 ${
                        diegeticMode ? '-right-3.5 sm:-right-[18px] md:-right-5' : '-right-4 sm:-right-5'
                      }`}
                    >
                      <div
                        ref={setBoreRef('outlet-downstream')}
                        className={`absolute inset-x-0 inset-y-[11%] overflow-hidden ${
                          isFluidWebGLReady ? 'bg-transparent' : 'bg-[#050b12]'
                        }`}
                      >
                        {isFluidWebGLReady ? (
                          isDownstreamFlowing && (
                            <div
                              data-testid="downstream-outlet-fluid"
                              className="absolute inset-0 bg-transparent"
                            />
                          )
                        ) : (
                          <AnimatePresence>
                            {isDownstreamFlowing && (
                              <motion.div
                                key="downstream-fluid"
                                data-testid="downstream-outlet-fluid"
                                initial={{ scaleX: 0 }}
                                animate={{ scaleX: 1 }}
                                exit={{ scaleX: 0, opacity: 0 }}
                                transition={{ duration: 0.22, ease: 'easeOut' }}
                                style={{ transformOrigin: 'left center' }}
                                className={`absolute inset-0 transition-colors duration-300 ${collectorFluidGradient}`}
                              >
                                <div
                                  className="absolute inset-y-0 left-0 w-[calc(100%+144px)] animate-fluid-x"
                                  style={{
                                    backgroundImage: FLUID_STREAM_X,
                                    opacity: Math.min(0.95, manifoldStreamOpacity + 0.2),
                                    animationDuration: `${(manifoldDuration * 0.78).toFixed(2)}s`,
                                  }}
                                />
                              </motion.div>
                            )}
                          </AnimatePresence>
                        )}
                      </div>
                      <div
                        className="pointer-events-none absolute inset-0 z-10"
                        style={{
                          backgroundImage: `url(${PIPE_GLASS_H_SRC})`,
                          backgroundSize: '100% 100%',
                          backgroundRepeat: 'no-repeat',
                          backgroundPosition: 'center',
                        }}
                      />
                      {/* Curved cylindrical wall-exit shadow on the RIGHT cabinet wall (preserves upper glass specular highlight) */}
                      <div
                        aria-hidden="true"
                        className="pointer-events-none absolute inset-y-0 right-0 w-7 z-20"
                        style={{
                          background:
                            'radial-gradient(ellipse 100% 85% at 100% 62%, rgba(2,6,12,0.58) 0%, rgba(2,6,12,0.22) 52%, transparent 100%)',
                        }}
                      />
                    </div>

                    {/* Physical Cast-Iron 90° Elbow (└) locked onto axis intersection */}
                    <img
                      src={PIPE_ELBOW_SRC}
                      alt=""
                      aria-hidden="true"
                      referrerPolicy="no-referrer"
                      style={{ transform: 'translate(-30.63%, -69.11%)' }}
                      className="pointer-events-none select-none hidden sm:block absolute sm:left-[34px] md:left-[42px] top-[66.5%] sm:w-[56px] md:w-[62px] lg:w-[64px] h-auto object-contain z-20"
                    />

                    {/* Physical Inline Flowmeter — pipe centerline (67.36%) aligned strictly with top-[66.5%] */}
                    <div className="relative w-full max-w-[290px] sm:max-w-none sm:w-auto sm:absolute sm:left-[39%] sm:top-[66.5%] sm:-translate-x-1/2 sm:-translate-y-[67.36%] sm:h-[116px] md:h-[126px] lg:h-[138px] xl:h-[144px] aspect-[2026/1031] z-20">
                      <InlineFlowmeter
                        measuredFlow={measuredFlow}
                        targetFlow={TARGET_FLOW}
                        maxFlow={MAX_FLOW}
                        meterState={meterState}
                        idleReadout="0"
                        className="relative z-20 w-full h-full"
                      />
                    </div>

                    {/* Physical Inline Quarter-Turn Outlet Valve — single mount right after Flowmeter (downstream = toward the right) */}
                    <div className="relative w-[185px] mt-10 mb-2 sm:my-0 sm:absolute sm:left-[74%] sm:-translate-x-1/2 sm:top-[66.5%] sm:-translate-y-1/2 sm:w-[148px] md:w-[164px] lg:w-[176px] xl:w-[184px] z-20">
                      <OutletQuarterTurnValve
                        disabled={isOutletDisabled}
                        isError={showError}
                        isLocked={isSuccess}
                        isInitialOpen={isInitialOverdrive}
                        label={outletValveLabel}
                        onTrigger={handleValidate}
                        onClose={handleCloseInitialOverdrive}
                        onOpenStateChange={setIsOutletOpen}
                        hotkeyEnter={!isSuccess}
                        className="w-full"
                      />
                    </div>

                    {/* Minimalist Stenciled Destination Marking directly above Downstream Sight-Pipe & Exit Bulkhead */}
                    <div
                      data-testid="outlet-pipe-label"
                      className={`hidden sm:inline-flex items-center gap-1.5 absolute right-0.5 bottom-[calc(33.5%+26px)] z-20 text-[10px] font-mono font-semibold uppercase tracking-[0.11em] whitespace-nowrap select-none pointer-events-none transition-colors duration-300 ${
                        meterState === 'ok'
                          ? 'text-emerald-300/95'
                          : meterState === 'over'
                          ? 'text-rose-300/95'
                          : isDownstreamFlowing
                          ? 'text-cyan-200/95'
                          : 'text-slate-400/85'
                      }`}
                    >
                      <Server
                        className={`w-3 h-3 shrink-0 transition-colors duration-300 ${
                          meterState === 'ok'
                            ? 'text-emerald-400'
                            : meterState === 'over'
                            ? 'text-rose-400'
                            : isDownstreamFlowing
                            ? 'text-cyan-400'
                            : 'text-slate-500'
                        }`}
                        aria-hidden="true"
                      />
                      <span>Vers HYDRA</span>
                      <ArrowRight
                        className={`w-3 h-3 shrink-0 transition-colors duration-300 ${
                          meterState === 'ok'
                            ? 'text-emerald-400'
                            : meterState === 'over'
                            ? 'text-rose-400'
                            : isDownstreamFlowing
                            ? 'text-cyan-400'
                            : 'text-slate-500'
                        }`}
                        aria-hidden="true"
                      />
                    </div>

                    {/* Subtle Lever Guidance Caption anchored directly underneath the Quarter-Turn Outlet Valve */}
                    {outletCueText && (
                      <div
                        data-testid="outlet-lever-cue"
                        className={`text-[9.5px] md:text-[10px] font-mono tracking-wide text-center leading-tight pointer-events-none select-none mt-1 sm:mt-0 sm:absolute sm:left-[74%] sm:-translate-x-1/2 sm:top-[calc(66.5%+35px)] md:top-[calc(66.5%+39px)] lg:top-[calc(66.5%+42px)] xl:top-[calc(66.5%+44px)] sm:max-w-[265px] lg:max-w-none lg:whitespace-nowrap z-20 transition-colors duration-200 ${
                          showError
                            ? 'text-rose-300/95'
                            : isInitialOverdrive
                            ? 'text-amber-300 font-semibold'
                            : isOutletDisabled
                            ? 'text-slate-400/85'
                            : 'text-amber-200/85'
                        }`}
                      >
                        {outletCueText}
                      </div>
                    )}

                    {/* Mobile-only destination cue when horizontal pipes are stacked */}
                    <span
                      className={`inline-flex sm:hidden items-center gap-1.5 text-[10px] font-mono font-semibold uppercase tracking-[0.1em] whitespace-nowrap transition-colors duration-300 ${
                        meterState === 'ok'
                          ? 'text-emerald-300'
                          : meterState === 'over'
                          ? 'text-rose-300'
                          : isDownstreamFlowing
                          ? 'text-cyan-200'
                          : 'text-slate-400'
                      }`}
                    >
                      <Server className="w-3 h-3 shrink-0" aria-hidden="true" />
                      <span>Vers HYDRA</span>
                      <ArrowRight className="w-3 h-3 shrink-0" aria-hidden="true" />
                    </span>
                  </div>
                </div>
              );
            })()}
            </div>
          </div>

          <AnimatePresence>
            {!diegeticMode && isSuccess && (
              <LevelSuccessCard
                title="DÉBIT OPTIMAL ATTEINT"
                description={
                  <>
                    Le <TechTerm term="Refroidissement" /> est stabilisé : passer de{' '}
                    <strong className="tabular-nums text-white">{MAX_FLOW}&nbsp;L/s</strong> à{' '}
                    <strong className="tabular-nums text-emerald-300">
                      {TARGET_FLOW}&nbsp;L/s
                    </strong>{' '}
                    économise{' '}
                    <strong className="tabular-nums text-emerald-300">
                      {MAX_FLOW - TARGET_FLOW}&nbsp;L/s (−40&nbsp;%)
                    </strong>{' '}
                    d&apos;eau sur le <TechTerm term="Datacenter" /> sans impacter les performances
                    de l&apos;<TechTerm term="IA" />.
                  </>
                }
                buttonLabel="PASSER AU NIVEAU SUIVANT"
                onContinue={onComplete}
              />
            )}
          </AnimatePresence>
        </div>
      </MissionWorkspace>
    </>
  );

  return diegeticMode ? (
    <div className="flex-1 flex flex-col min-h-0">{content}</div>
  ) : (
    <LevelShell wide>{content}</LevelShell>
  );
}
