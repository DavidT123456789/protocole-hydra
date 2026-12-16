import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import { Gauge, Server, ArrowRight, Droplets } from 'lucide-react';
import NaiaDialogue from '../components/NaiaDialogue';
import { useStationNaiaDock } from '../components/NaiaContext';
import TechTerm from '../components/TechTerm';
import LevelHeader from '../components/LevelHeader';
import LevelShell from '../components/LevelShell';
import MissionWorkspace from '../components/MissionWorkspace';
import LevelSuccessCard from '../components/LevelSuccessCard';
import InlineFlowmeter from '../components/instruments/InlineFlowmeter';
import OutletQuarterTurnValve from '../components/instruments/OutletQuarterTurnValve';
import StationCommandButton from '../v2/components/StationCommandButton';
import { soundManager } from '../utils/soundManager';
import { useErrorFeedback } from '../utils/useErrorFeedback';
import { computeFlowmeterState } from '../utils/instrumentMath';

const PIPE_ENDCAP_SRC = '/v2/instruments/pipe-endcap.webp';
const PIPE_FLANGE_SRC = '/v2/instruments/pipe-flange.webp';
const PIPE_ELBOW_SRC = '/v2/instruments/pipe-elbow.webp';
const PIPE_GLASS_H_SRC = '/v2/instruments/pipe-glass-h.webp';
const PIPE_GLASS_V_SRC = '/v2/instruments/pipe-glass-v.webp';
const VALVE_WHEEL_SRC = '/v2/instruments/valve-wheel.webp';

const VALVES = [
  { id: 1, flow: 65, pipeClass: 'w-4 sm:w-4.5' },
  { id: 2, flow: 45, pipeClass: 'w-3.5 sm:w-4' },
  { id: 3, flow: 75, pipeClass: 'w-4.5 sm:w-5' },
  { id: 4, flow: 25, pipeClass: 'w-3 sm:w-3.5' },
  { id: 5, flow: 15, pipeClass: 'w-2.5 sm:w-3' },
];

const TARGET_FLOW = 135;
const MAX_FLOW = VALVES.reduce((acc, v) => acc + v.flow, 0); // 225 L/s

const FLUID_STREAM_X =
  'repeating-linear-gradient(90deg, transparent 0px, rgba(165,243,252,0.06) 14px, rgba(165,243,252,0.22) 26px, rgba(224,242,254,0.34) 32px, rgba(165,243,252,0.12) 38px, transparent 44px, transparent 48px)';
const FLUID_STREAM_Y =
  'repeating-linear-gradient(180deg, transparent 0px, rgba(165,243,252,0.06) 8px, rgba(165,243,252,0.22) 18px, rgba(224,242,254,0.36) 22px, rgba(165,243,252,0.12) 26px, transparent 30px, transparent 32px)';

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
  // Toutes les vannes démarrent ouvertes, conformément au briefing de NAÏA
  const [activeValves, setActiveValves] = useState<number[]>(() => VALVES.map((v) => v.id));
  const [measuredFlow, setMeasuredFlow] = useState<number | null>(null);
  const [isOutletOpen, setIsOutletOpen] = useState(false);
  const { errorMsg, isErrorFlash: showError, triggerError, clearError } = useErrorFeedback();
  const [isSuccess, setIsSuccess] = useState(false);
  const [showExitCta, setShowExitCta] = useState(false);
  const [hasScored, setHasScored] = useState(false);
  const stationDock = useStationNaiaDock();

  useEffect(() => {
    onSolvedStateChange?.(isSuccess);
  }, [isSuccess, onSolvedStateChange]);

  useEffect(() => {
    if (!diegeticMode || !isSuccess) {
      setShowExitCta(false);
      return;
    }
    const timer = setTimeout(() => {
      setShowExitCta(true);
    }, 520);
    return () => clearTimeout(timer);
  }, [diegeticMode, isSuccess]);

  const currentFlow = activeValves.reduce((acc, id) => {
    const valve = VALVES.find((v) => v.id === id);
    return acc + (valve ? valve.flow : 0);
  }, 0);

  const toggleValve = (id: number) => {
    if (isSuccess) return;
    soundManager.playClick();
    clearError();
    setMeasuredFlow(null);
    setActiveValves((prev) =>
      prev.includes(id) ? prev.filter((v) => v !== id) : [...prev, id]
    );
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

  // Par conservation du débit (Q = v × S), la vitesse globale suit currentFlow
  const manifoldDuration =
    currentFlow > 0 ? Math.min(4.8, Math.max(0.55, 135 / currentFlow)) : 0;
  const manifoldStreamOpacity = 0.25 + (currentFlow / MAX_FLOW) * 0.5;

  const collectorFluidGradient =
    meterState === 'over'
      ? 'bg-gradient-to-b from-rose-900/90 via-rose-500/80 to-rose-950/90'
      : meterState === 'ok'
      ? 'bg-gradient-to-b from-emerald-900/90 via-emerald-500/80 to-emerald-950/90'
      : meterState === 'under'
      ? 'bg-gradient-to-b from-slate-800/90 via-sky-600/75 to-slate-900/90'
      : 'bg-gradient-to-b from-[#0b273a] via-[#13547a] to-[#081c2b]';

  const content = (
    <>
      {!diegeticMode && <LevelHeader level={2} icon={Gauge} />}

      {diegeticMode ? (
        <NaiaDialogue
          variant="minimal"
          message={
            <>
              HYDRA tourne en surrégime et a ouvert toutes les vannes de ses{' '}
              <TechTerm term="Serveur">serveurs</TechTerm> au maximum ! Le débitmètre reste en
              veille tant que la vanne de sortie vers les serveurs reste fermée.
            </>
          }
          reaction={errorMsg ? { message: errorMsg, emotion: 'alert' } : null}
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
                      d&apos;eau sur le <TechTerm term="Datacenter" /> sans impacter l&apos;
                      <TechTerm term="IA" />.
                    </>
                  ),
                }
              : null
          }
          onDismissReaction={clearError}
          emotion={isSuccess ? 'happy' : 'neutral'}
        />
      ) : (
        <div className="mb-3.5 sm:mb-4">
          <NaiaDialogue
            variant="default"
            message={
              <>
                HYDRA tourne en surrégime et a ouvert toutes les vannes de ses{' '}
                <TechTerm term="Serveur">serveurs</TechTerm> au maximum ! Le débitmètre reste en
                veille tant que la vanne de sortie vers les serveurs reste fermée.
              </>
            }
            reaction={errorMsg ? { message: errorMsg, emotion: 'alert' } : null}
            onDismissReaction={clearError}
            emotion={isSuccess ? 'happy' : 'neutral'}
          />
        </div>
      )}

      <MissionWorkspace
        compact={diegeticMode}
        minimal={diegeticMode}
        solved={diegeticMode && isSuccess}
        hydra={
          diegeticMode
            ? null
            : {
                status: 'hostile',
                message: 'Charge maximale détectée. Ouverture forcée de toutes les vannes à 100 %.',
              }
        }
        objective={
          <>
            Calculez et fermez les vannes en trop pour obtenir exactement{' '}
            <strong className="tabular-nums text-white">{TARGET_FLOW}&nbsp;L/s</strong> sur le
            débitmètre de sortie.
          </>
        }
      >
        <div className="space-y-3 text-slate-300">
          {/* Unified Physical Hydraulic Bench (Manifold + Inline Pipe Sensor + Command Lever) */}
          <div
            className={`relative transition-colors duration-300 ${
              diegeticMode
                ? 'px-0.5 sm:px-1 pt-0.5'
                : `rounded-2xl border p-4 sm:p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.05),0_14px_34px_rgba(0,0,0,0.45)] ${
                    meterState === 'ok'
                      ? 'bg-gradient-to-b from-[#081515] to-[#050a0e] border-emerald-500/35'
                      : meterState === 'over'
                      ? 'bg-gradient-to-b from-[#160b10] to-[#070910] border-rose-500/35'
                      : 'bg-gradient-to-b from-[#0b111d] to-[#060911] border-white/[0.1]'
                  }`
            }`}
          >
            {/* UPPER HYDRAULIC MANIFOLD + 5 PHYSICAL HANDWHEEL VALVES */}
            <div className="relative flex flex-col">
              {/* Minimalist Stenciled Water Source Marking above Top-Left Intake Bulkhead */}
              <div
                data-testid="intake-pipe-label"
                className="flex items-center gap-1.5 mb-3 sm:mb-3.5 pl-0.5 text-[10px] font-mono font-semibold uppercase tracking-[0.12em] text-sky-300/80 select-none"
              >
                <Droplets className="w-3 h-3 text-sky-400/85 shrink-0" aria-hidden="true" />
                <span>Réseau municipal</span>
                <ArrowRight className="w-3 h-3 text-sky-400/75 shrink-0" aria-hidden="true" />
              </div>

              {/* Top Supply Manifold Pipe (Open Intake Bulkhead Left -> Borosilicate Glass Pipe -> Closed Endcap Right) */}
              <div className="relative flex items-center z-20">
                <img
                  src={PIPE_FLANGE_SRC}
                  alt=""
                  aria-hidden="true"
                  referrerPolicy="no-referrer"
                  style={{ clipPath: 'inset(32% 0 0 0)' }}
                  className="pointer-events-none select-none absolute -left-[6px] sm:-left-[7px] top-1/2 -translate-y-1/2 h-6 sm:h-6.5 w-auto object-contain rotate-90 z-30"
                />
                <div className="h-5 sm:h-6 flex-1 ml-[14px] sm:ml-[16px] relative overflow-hidden">
                  {/* Animated pressurized liquid strictly inside glass bore */}
                  <div className="absolute inset-x-0 inset-y-[11%] bg-[#081520] overflow-hidden">
                    <div className="absolute inset-0 bg-gradient-to-b from-[#0d344e] via-[#1b6e99] to-[#082032]" />
                    {currentFlow > 0 && (
                      <div
                        className="absolute inset-y-0 left-0 w-[calc(100%+48px)] animate-fluid-x transition-opacity duration-300"
                        style={{
                          backgroundImage: FLUID_STREAM_X,
                          opacity: manifoldStreamOpacity,
                          animationDuration: `${manifoldDuration.toFixed(2)}s`,
                        }}
                      />
                    )}
                  </div>
                  {/* Transparent hand-painted glass tube with riveted cast-iron rails */}
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 z-10"
                    style={{
                      backgroundImage: `url(${PIPE_GLASS_H_SRC})`,
                      backgroundSize: 'auto 100%',
                      backgroundRepeat: 'repeat-x',
                      backgroundPosition: 'left center',
                    }}
                  />
                  {/* Subtle left bulkhead socket insertion shadow */}
                  <div className="pointer-events-none absolute inset-0 z-20 shadow-[inset_10px_0_10px_-4px_rgba(0,0,0,0.68)]" />
                </div>
                <img
                  src={PIPE_ENDCAP_SRC}
                  alt=""
                  aria-hidden="true"
                  referrerPolicy="no-referrer"
                  className="h-6 sm:h-7 w-auto object-contain shrink-0 -ml-1.5 -scale-x-100 relative z-20 pointer-events-none select-none"
                />
              </div>

              {/* 5 Parallel Valved Branches — uniform height & uniform flange collars seated flush */}
              <div className="grid grid-cols-5 items-stretch gap-1 sm:gap-2 px-4 sm:px-8 h-[132px] sm:h-[142px]">
                {VALVES.map((valve) => {
                  const isActive = activeValves.includes(valve.id);
                  const isPressurized = measuredFlow !== null;
                  const baseDuration = Math.max(0.65, 1.85 - valve.flow / 75);
                  const flowDuration = isPressurized
                    ? baseDuration * 0.72
                    : baseDuration * 1.15;

                  return (
                    <div key={valve.id} className="relative flex flex-col items-center min-w-0 h-full">
                      {/* Top Bolted Pipe Flange (uniform height so all 5 seat on the exact same datum) */}
                      <img
                        src={PIPE_FLANGE_SRC}
                        alt=""
                        aria-hidden="true"
                        referrerPolicy="no-referrer"
                        className="h-5.5 sm:h-6.5 w-auto object-contain rotate-180 -mt-1 relative z-30 shrink-0 pointer-events-none select-none"
                      />

                      {/* Continuous Vertical Reinforced Glass Pipe running BEHIND the open-spoke handwheel */}
                      <div
                        className={`absolute top-3 bottom-3 sm:top-4 sm:bottom-4 left-1/2 -translate-x-1/2 ${valve.pipeClass} overflow-hidden z-10 pointer-events-none`}
                      >
                        <div className="absolute inset-y-0 inset-x-[11%] bg-[#071019] flex flex-col overflow-hidden">
                          {/* Upstream Bore (Top Flange -> Valve Center Hub): always pressurized up to the valve gate */}
                          <div className="h-1/2 w-full relative overflow-hidden bg-[#081520]">
                            <div className="absolute inset-0 bg-gradient-to-r from-[#0c2d44] via-[#1a6b94] to-[#082032]" />
                            {isActive && (
                              <div
                                className={`absolute inset-x-0 top-0 h-[calc(100%+32px)] animate-fluid-y transition-opacity duration-300 ${
                                  isPressurized ? 'opacity-90' : 'opacity-65'
                                }`}
                                style={{
                                  backgroundImage: FLUID_STREAM_Y,
                                  animationDuration: `${flowDuration.toFixed(2)}s`,
                                }}
                              />
                            )}
                          </div>

                          {/* Downstream Bore (Valve Center Hub -> Bottom Collector Flange): fills when open, empties when closed */}
                          <div className="flex-1 w-full relative overflow-hidden bg-[#071019]">
                            <AnimatePresence>
                              {isActive && (
                                <motion.div
                                  className={`w-full h-full relative overflow-hidden bg-gradient-to-r transition-colors duration-300 ${
                                    meterState === 'over'
                                      ? 'from-rose-900/90 via-rose-500/80 to-rose-950/90'
                                      : meterState === 'ok'
                                      ? 'from-emerald-900/90 via-emerald-500/80 to-emerald-950/90'
                                      : isPressurized
                                      ? 'from-[#0d334c] via-[#1c759e] to-[#082032]'
                                      : 'from-[#0b273a] via-[#15587c] to-[#081c2b]'
                                  }`}
                                  initial={{ scaleY: 0, originY: 0 }}
                                  animate={{ scaleY: 1 }}
                                  exit={{ scaleY: 0 }}
                                  transition={{ duration: 0.2, ease: 'easeOut' }}
                                >
                                  <div
                                    className={`absolute inset-x-0 top-0 h-[calc(100%+32px)] animate-fluid-y transition-opacity duration-300 ${
                                      isPressurized ? 'opacity-90' : 'opacity-65'
                                    }`}
                                    style={{
                                      backgroundImage: FLUID_STREAM_Y,
                                      animationDuration: `${flowDuration.toFixed(2)}s`,
                                    }}
                                  />
                                </motion.div>
                              )}
                            </AnimatePresence>
                          </div>
                        </div>

                        {/* Continuous glass tube & cast-iron rails overlay from top flange to bottom flange */}
                        <div
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0 z-10"
                          style={{
                            backgroundImage: `url(${PIPE_GLASS_V_SRC})`,
                            backgroundSize: '100% auto',
                            backgroundRepeat: 'repeat-y',
                            backgroundPosition: 'center top',
                          }}
                        />
                      </div>

                      {/* Physical Rotating Cast-Iron Handwheel Valve mounted IN FRONT of the pipe (Concentric Hub 50%/50%) */}
                      <button
                        type="button"
                        disabled={isSuccess}
                        onClick={() => toggleValve(valve.id)}
                        aria-pressed={isActive}
                        aria-label={`Vanne ${valve.id}, débit ${valve.flow} litres par seconde. ${
                          isActive ? 'Actuellement ouverte' : 'Actuellement fermée'
                        }`}
                        className={`absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-[60px] sm:max-w-[78px] aspect-square rounded-full flex items-center justify-center group z-20 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300/80 transition-transform duration-150 ${
                          isSuccess
                            ? 'cursor-default'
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
                          className={`absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-20 w-[54%] h-[54%] rounded-full border flex flex-col items-center justify-center shadow-[inset_0_2px_6px_rgba(0,0,0,0.85),0_2px_6px_rgba(0,0,0,0.7)] transition-colors duration-200 ${
                            isActive
                              ? 'bg-[#081421] border-cyan-400/75 text-white'
                              : 'bg-[#121015] border-rose-500/55 text-slate-300'
                          }`}
                        >
                          <span
                            className={`font-mono font-black tabular-nums text-[12px] sm:text-[15px] leading-none ${
                              isActive ? 'text-cyan-100' : 'text-slate-300'
                            }`}
                          >
                            {valve.flow}
                          </span>
                          <span className="text-[6.5px] sm:text-[8px] font-mono text-slate-400 leading-none mt-0.5">
                            L/s
                          </span>
                          <span
                            className={`text-[6.5px] sm:text-[8px] font-mono font-bold uppercase tracking-wider leading-none mt-0.5 ${
                              isActive ? 'text-cyan-300' : 'text-rose-400'
                            }`}
                          >
                            {isActive ? 'OUV' : 'FER'}
                          </span>
                        </span>
                      </button>

                      {/* Bottom Bolted Pipe Flange seated flush onto Lower Collector */}
                      <img
                        src={PIPE_FLANGE_SRC}
                        alt=""
                        aria-hidden="true"
                        referrerPolicy="no-referrer"
                        className="h-5.5 sm:h-6.5 w-auto object-contain mt-auto -mb-1 relative z-30 shrink-0 pointer-events-none select-none"
                      />
                    </div>
                  );
                })}
              </div>

              {/* Bottom Collector Pipe (Collects all 5 branches -> water flows RIGHT-TO-LEFT toward left exit riser) */}
              <div className="relative flex items-center z-20">
                <img
                  src={PIPE_ENDCAP_SRC}
                  alt=""
                  aria-hidden="true"
                  referrerPolicy="no-referrer"
                  className="h-6 sm:h-7 w-auto object-contain shrink-0 -mr-1.5 relative z-20 pointer-events-none select-none"
                />
                <div className="h-5 sm:h-6 flex-1 relative overflow-hidden">
                  <div className="absolute inset-x-0 inset-y-[11%] bg-[#081520] overflow-hidden">
                    {currentFlow > 0 && (
                      <div
                        className={`absolute inset-0 transition-colors duration-300 ${collectorFluidGradient}`}
                      >
                        <div
                          className="absolute inset-y-0 left-0 w-[calc(100%+48px)] animate-fluid-x transition-opacity duration-300"
                          style={{
                            backgroundImage: FLUID_STREAM_X,
                            opacity: manifoldStreamOpacity,
                            animationDuration: `${manifoldDuration.toFixed(2)}s`,
                            animationDirection: 'reverse',
                          }}
                        />
                      </div>
                    )}
                  </div>
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 z-10"
                    style={{
                      backgroundImage: `url(${PIPE_GLASS_H_SRC})`,
                      backgroundSize: 'auto 100%',
                      backgroundRepeat: 'repeat-x',
                      backgroundPosition: 'left center',
                    }}
                  />
                </div>
                <img
                  src={PIPE_ENDCAP_SRC}
                  alt=""
                  aria-hidden="true"
                  referrerPolicy="no-referrer"
                  className="h-6 sm:h-7 w-auto object-contain shrink-0 -ml-1.5 -scale-x-100 relative z-20 pointer-events-none select-none"
                />
              </div>
            </div>

            {/* LOWER BENCH: UNIFIED FULL-WIDTH OUTPUT TRUNK (FLOWMETER -> QUARTER-TURN OUTLET VALVE -> HYDRA BULKHEAD) */}
            {(() => {
              const isOutletDisabled =
                !isSuccess &&
                (activeValves.length === 0 || activeValves.length === VALVES.length);
              const isDownstreamFlowing = (isOutletOpen || isSuccess) && currentFlow > 0;
              const outletValveLabel = isSuccess
                ? 'Vanne de sortie verrouillée ouverte'
                : activeValves.length === VALVES.length
                ? 'Fermez au moins une vanne avant d’ouvrir la sortie'
                : activeValves.length === 0
                ? 'Ouvrez au moins une vanne avant d’ouvrir la sortie'
                : showError
                ? 'Sécurité activée — débit hors cible'
                : 'Ouvrir la vanne de sortie vers les serveurs HYDRA';

              const outletCueText = isSuccess
                ? null
                : activeValves.length === VALVES.length
                ? 'Fermez des vannes avant d’ouvrir la sortie'
                : activeValves.length === 0
                ? 'Ouvrez des vannes avant d’ouvrir la sortie'
                : showError
                ? 'Sécurité déclenchée — vanne refermée'
                : 'Basculer le levier de sortie';

              return (
                <div className="relative pt-1.5 sm:pt-2">
                  {/* SINGLE RESPONSIVE OUTPUT TRUNK: stacked on < sm, unified continuous horizontal pipe on sm+ */}
                  <div className="relative w-full flex flex-col items-center gap-3 sm:block sm:h-[126px] md:h-[158px] lg:h-[166px]">
                    {/* Vertical drop riser pipe centered at left-[76px], terminating strictly inside elbow's top brass collar */}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none hidden sm:flex flex-col items-center absolute left-[76px] -translate-x-1/2 -top-2.5 bottom-[calc(33.5%+36px)] z-10"
                    >
                      <img
                        src={PIPE_FLANGE_SRC}
                        alt=""
                        referrerPolicy="no-referrer"
                        className="h-5 sm:h-6 w-auto object-contain rotate-180 -mb-1 relative z-30 shrink-0"
                      />
                      <div className="w-5 sm:w-6 flex-1 relative overflow-hidden">
                        <div className="absolute inset-y-0 inset-x-[11%] bg-[#081520] overflow-hidden">
                          {currentFlow > 0 && (
                            <div
                              className={`absolute inset-0 transition-colors duration-300 ${
                                meterState === 'over'
                                  ? 'bg-gradient-to-r from-rose-900/90 via-rose-500/80 to-rose-950/90'
                                  : meterState === 'ok'
                                  ? 'bg-gradient-to-r from-emerald-900/90 via-emerald-500/80 to-emerald-950/90'
                                  : meterState === 'under'
                                  ? 'bg-gradient-to-r from-slate-800/90 via-sky-600/75 to-slate-900/90'
                                  : 'bg-gradient-to-r from-[#0b273a] via-[#155a7e] to-[#081d2c]'
                              }`}
                            >
                              <div
                                className="absolute inset-x-0 top-0 h-[calc(100%+32px)] animate-fluid-y transition-opacity duration-300"
                                style={{
                                  backgroundImage: FLUID_STREAM_Y,
                                  opacity: manifoldStreamOpacity,
                                  animationDuration: `${manifoldDuration.toFixed(2)}s`,
                                }}
                              />
                            </div>
                          )}
                        </div>
                        <div
                          className="pointer-events-none absolute inset-0 z-10"
                          style={{
                            backgroundImage: `url(${PIPE_GLASS_V_SRC})`,
                            backgroundSize: '100% auto',
                            backgroundRepeat: 'repeat-y',
                            backgroundPosition: 'center top',
                          }}
                        />
                      </div>
                    </div>

                    {/* UPSTREAM horizontal glass pipe (Elbow -> Flowmeter -> Outlet Valve housing) */}
                    <div
                      aria-hidden="true"
                      className="pointer-events-none hidden sm:block absolute left-[108px] right-[27%] top-[66.5%] -translate-y-1/2 h-5 sm:h-6 overflow-hidden z-10"
                    >
                      <div className="absolute inset-x-0 inset-y-[11%] bg-[#081520] overflow-hidden">
                        {currentFlow > 0 && (
                          <div
                            className={`absolute inset-0 transition-colors duration-300 ${collectorFluidGradient}`}
                          >
                            <div
                              className="absolute inset-y-0 left-0 w-[calc(100%+48px)] animate-fluid-x transition-opacity duration-300"
                              style={{
                                backgroundImage: FLUID_STREAM_X,
                                opacity: isDownstreamFlowing
                                  ? Math.min(0.95, manifoldStreamOpacity + 0.18)
                                  : manifoldStreamOpacity,
                                animationDuration: `${(
                                  isDownstreamFlowing ? manifoldDuration * 0.8 : manifoldDuration
                                ).toFixed(2)}s`,
                              }}
                            />
                          </div>
                        )}
                      </div>
                      <div
                        className="pointer-events-none absolute inset-0 z-10"
                        style={{
                          backgroundImage: `url(${PIPE_GLASS_H_SRC})`,
                          backgroundSize: 'auto 100%',
                          backgroundRepeat: 'repeat-x',
                          backgroundPosition: 'left center',
                        }}
                      />
                      <div className="pointer-events-none absolute inset-0 z-20 shadow-[inset_10px_0_10px_-4px_rgba(0,0,0,0.68),inset_-10px_0_10px_-4px_rgba(0,0,0,0.68)]" />
                    </div>

                    {/* DOWNSTREAM horizontal glass sight-pipe (Outlet Valve -> HYDRA Bulkhead): EMPTY while valve closed! */}
                    <div
                      aria-hidden="true"
                      data-testid="downstream-outlet-pipe"
                      className="pointer-events-none hidden sm:block absolute left-[73%] right-[16px] top-[66.5%] -translate-y-1/2 h-5 sm:h-6 overflow-hidden z-10"
                    >
                      <div className="absolute inset-x-0 inset-y-[11%] bg-[#050b12] overflow-hidden">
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
                                className="absolute inset-y-0 left-0 w-[calc(100%+48px)] animate-fluid-x"
                                style={{
                                  backgroundImage: FLUID_STREAM_X,
                                  opacity: Math.min(0.95, manifoldStreamOpacity + 0.2),
                                  animationDuration: `${(manifoldDuration * 0.78).toFixed(2)}s`,
                                }}
                              />
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                      <div
                        className="pointer-events-none absolute inset-0 z-10"
                        style={{
                          backgroundImage: `url(${PIPE_GLASS_H_SRC})`,
                          backgroundSize: 'auto 100%',
                          backgroundRepeat: 'repeat-x',
                          backgroundPosition: 'left center',
                        }}
                      />
                      <div className="pointer-events-none absolute inset-0 z-20 shadow-[inset_10px_0_10px_-4px_rgba(0,0,0,0.72),inset_-10px_0_10px_-4px_rgba(0,0,0,0.68)]" />
                    </div>

                    {/* Physical Cast-Iron 90° Elbow PNG locked onto intersection (76px, 66.5%) */}
                    <img
                      src={PIPE_ELBOW_SRC}
                      alt=""
                      aria-hidden="true"
                      referrerPolicy="no-referrer"
                      style={{ transform: 'translate(-29.9%, -70.4%)' }}
                      className="pointer-events-none select-none hidden sm:block absolute left-[76px] top-[66.5%] w-[58px] h-auto object-contain z-20"
                    />

                    {/* Physical Inline Flowmeter — single mount, 66.5% centerline aligns strictly with top-[66.5%] on sm+ */}
                    <div className="relative w-full max-w-[290px] sm:max-w-none sm:w-auto sm:absolute sm:left-[37%] sm:-translate-x-1/2 sm:top-0 sm:h-full aspect-[960/486] z-20">
                      <span
                        aria-hidden="true"
                        className="pointer-events-none hidden sm:block absolute -left-2.5 top-[66.5%] -translate-y-1/2 w-3.5 h-6 bg-gradient-to-r from-transparent to-black/75 z-10"
                      />
                      <span
                        aria-hidden="true"
                        className="pointer-events-none hidden sm:block absolute -right-2.5 top-[66.5%] -translate-y-1/2 w-3.5 h-6 bg-gradient-to-l from-transparent to-black/75 z-10"
                      />
                      <InlineFlowmeter
                        measuredFlow={measuredFlow}
                        targetFlow={TARGET_FLOW}
                        maxFlow={MAX_FLOW}
                        meterState={meterState}
                        className="relative z-20 w-full h-full"
                      />
                    </div>

                    {/* Physical Inline Quarter-Turn Outlet Valve — single mount right after Flowmeter */}
                    <div className="relative w-[185px] mt-10 mb-2 sm:my-0 sm:absolute sm:left-[73%] sm:-translate-x-1/2 sm:top-[66.5%] sm:-translate-y-1/2 sm:w-[170px] md:w-[196px] lg:w-[215px] z-20">
                      <OutletQuarterTurnValve
                        disabled={isOutletDisabled}
                        isError={showError}
                        isLocked={isSuccess}
                        label={outletValveLabel}
                        onTrigger={handleValidate}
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

                    {/* Open Bolted Bulkhead Outlet Flange (flush right toward HYDRA server bay) */}
                    <img
                      src={PIPE_FLANGE_SRC}
                      alt=""
                      aria-hidden="true"
                      referrerPolicy="no-referrer"
                      style={{ clipPath: 'inset(32% 0 0 0)' }}
                      className="pointer-events-none select-none hidden sm:block absolute -right-[7px] top-[66.5%] -translate-y-1/2 h-6.5 w-auto object-contain -rotate-90 z-20"
                    />

                    {/* Subtle Lever Guidance Caption anchored directly underneath the Quarter-Turn Outlet Valve */}
                    {outletCueText && (
                      <div
                        data-testid="outlet-lever-cue"
                        className={`text-[10.5px] font-mono tracking-wide text-center leading-tight pointer-events-none select-none mt-1 sm:mt-0 sm:absolute sm:left-[73%] sm:-translate-x-1/2 sm:top-[calc(66.5%+39px)] sm:max-w-[235px] lg:max-w-none lg:whitespace-nowrap z-20 transition-colors duration-200 ${
                          showError
                            ? 'text-rose-300/95'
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

                  {/* Dynamic Return-to-Room CTA portaled cleanly into the modal header (saves an entire bottom row) */}
                  {diegeticMode &&
                    showExitCta &&
                    (() => {
                      const headerBtn = (
                        <motion.div
                          key="exit-room-cta"
                          initial={{ opacity: 0, x: 6 }}
                          animate={{ opacity: 1, x: 0, transition: { duration: 0.2 } }}
                          exit={{ opacity: 0 }}
                        >
                          <StationCommandButton
                            onClick={onComplete}
                            tone="emerald"
                            label="Revenir dans la salle"
                            icon={<ArrowRight className="w-3.5 h-3.5" />}
                            iconPosition="right"
                            className="!w-auto !h-7 sm:!h-7.5 !px-3 !text-xs !rounded-xl"
                            hotkeyEnter
                          />
                        </motion.div>
                      );
                      return stationDock?.headerActionContainer ? (
                        createPortal(headerBtn, stationDock.headerActionContainer)
                      ) : (
                        <div className="mt-2 flex justify-end">{headerBtn}</div>
                      );
                    })()}
                </div>
              );
            })()}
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
    <div>{content}</div>
  ) : (
    <LevelShell wide>{content}</LevelShell>
  );
}
